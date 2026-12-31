import { useMemo, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import { formatJson } from '../../../shared/developer';
import { diffJson, requestsToCsv } from '../../../shared/devTools';
import { downloadTextFile } from '../../../shared/format';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { send } from '../../store';
import { DevUtilities, LocalhostHub } from './DevUtilities';
import { CssInspector, DevDocsWorkspace, RequestSandbox } from './DevWorkspacePanels';
import './developer.css';

type DevSection = 'network' | 'client' | 'json' | 'css' | 'utilities' | 'docs' | 'localhost' | 'screenshot' | 'responsive';
type JsonMode = 'format' | 'tree' | 'diff';

const VIEWPORT_PRESETS = [
  { name: 'Phone', width: 390, height: 844 },
  { name: 'Phone Landscape', width: 844, height: 390 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Laptop', width: 1440, height: 900 },
  { name: 'Desktop FHD', width: 1920, height: 1080 },
];

function JsonTreeNode({ label, value, depth = 0 }: { label?: string; value: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  if (value === null || typeof value !== 'object') {
    const kind = value === null ? 'null' : typeof value;
    return (
      <div className="dev-tree-leaf" style={{ paddingLeft: depth * 14 }}>
        {label !== undefined && <span className="dev-tree-key">{label}: </span>}
        <span className={`dev-tree-val dev-tree-${kind}`}>{JSON.stringify(value)}</span>
      </div>
    );
  }
  const isArray = Array.isArray(value);
  const entries = isArray
    ? value.map((item, idx) => [String(idx), item] as const)
    : Object.entries(value as Record<string, unknown>);
  if (depth >= 12) {
    return (
      <div className="dev-tree-leaf" style={{ paddingLeft: depth * 14 }}>
        {label !== undefined && <span className="dev-tree-key">{label}: </span>}
        <span className="dev-tree-muted">{isArray ? `[Array(${entries.length})]` : `{Object(${entries.length})}`}</span>
      </div>
    );
  }
  return (
    <div className="dev-tree-branch">
      <button
        type="button"
        className="dev-tree-toggle"
        style={{ paddingLeft: depth * 14 }}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        <span className="dev-tree-caret">{open ? '▾' : '▸'}</span>
        {label !== undefined && <span className="dev-tree-key">{label}: </span>}
        <span className="dev-tree-muted">
          {isArray ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open && entries.map(([k, v]) => <JsonTreeNode key={k} label={k} value={v} depth={depth + 1} />)}
    </div>
  );
}

function statusClass(row: Snapshot['developer']['requests'][number]) {
  if (row.error) return 'dev-status-err';
  if (row.status === undefined) return 'dev-status-pending';
  if (row.status >= 400) return 'dev-status-err';
  if (row.status >= 300) return 'dev-status-warn';
  return 'dev-status-ok';
}

export function DeveloperPage({ state }: { state: Snapshot }) {
  const [section, setSection] = useState<DevSection>('network');
  const [query, setQuery] = useState('');
  const [apiOnly, setApiOnly] = useState(true);

  const [jsonMode, setJsonMode] = useState<JsonMode>('format');
  const [input, setInput] = useState('');
  const [compareInput, setCompareInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  const [width, setWidth] = useState(390);
  const [height, setHeight] = useState(844);
  const [dpr, setDpr] = useState(2);

  const dev = state.developer;
  const tab = state.tabs.find(t => t.id === state.activeId)!;
  const website = /^https?:/.test(tab.url);

  const debouncedQuery = useDebouncedValue(query, 150);
  const rows = useMemo(
    () =>
      dev.requests.filter(
        row =>
          (!apiOnly || ['xhr', 'fetch'].includes(row.type)) &&
          `${row.url} ${row.method} ${row.status ?? ''} ${row.error ?? ''}`.toLowerCase().includes(debouncedQuery.toLowerCase()),
      ),
    [dev.requests, apiOnly, debouncedQuery],
  );

  const stats = useMemo(() => {
    const ok = rows.filter(r => !r.error && typeof r.status === 'number' && r.status < 400).length;
    const failed = rows.filter(r => Boolean(r.error) || (typeof r.status === 'number' && r.status >= 400)).length;
    const timed = rows.filter(r => typeof r.elapsed === 'number');
    const avgMs = timed.length ? Math.round(timed.reduce((sum, r) => sum + (r.elapsed ?? 0), 0) / timed.length) : 0;
    return { total: rows.length, ok, failed, avgMs };
  }, [rows]);

  const parsedTree = useMemo(() => {
    if (jsonMode !== 'tree' || !input.trim()) return { value: undefined, err: '' };
    try {
      return { value: JSON.parse(input) as unknown, err: '' };
    } catch (e) {
      return { value: undefined, err: e instanceof Error ? e.message : 'Invalid JSON' };
    }
  }, [jsonMode, input]);

  const diffResults = useMemo(() => {
    if (jsonMode !== 'diff' || !input.trim() || !compareInput.trim()) return { entries: [], err: '' };
    try {
      const left = JSON.parse(input) as unknown;
      const right = JSON.parse(compareInput) as unknown;
      return { entries: diffJson(left, right), err: '' };
    } catch (e) {
      return { entries: [], err: e instanceof Error ? e.message : 'Both inputs must be valid JSON.' };
    }
  }, [jsonMode, input, compareInput]);

  const runJsonFormat = (minify: boolean) => {
    try {
      setOutput(formatJson(input, minify));
      setError('');
    } catch (e) {
      setOutput('');
      setError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  };

  return (
    <>
      <h1>Developer workspace.</h1>
      <p className="page-subtitle">Tools for the active tab. Inspector records, JSON tools, and utilities run locally in memory.</p>
      <div className="productivity-toolbar">
        <button disabled={!website} onClick={() => void send({ type: 'devtools' })}>Open Chromium DevTools (F12)</button>
        {(
          [
            ['network', 'API Inspector'],
            ['client', 'HTTP Client'],
            ['json', 'JSON tools'],
            ['css', 'CSS & Contrast'],
            ['utilities', 'Utilities'],
            ['docs', 'Docs & Bookmarks'],
            ['localhost', 'Localhost'],
            ['screenshot', 'Screenshots'],
            ['responsive', 'Responsive preview'],
          ] as [DevSection, string][]
        ).map(([name, label]) => (
          <button key={name} aria-pressed={section === name} onClick={() => setSection(name)}>
            {label}
          </button>
        ))}
      </div>

      {section === 'network' && (
        <>
          <h2>API Inspector</h2>
          <p className="page-subtitle">Opt-in metadata for the latest 200 requests in this tab. Query strings, fragments, headers, and bodies are omitted for privacy.</p>
          <div className="productivity-toolbar">
            <button disabled={!website} onClick={() => void send({ type: 'inspector-record', enabled: !dev.recording })}>
              {dev.recording ? 'Stop recording' : 'Start recording'}
            </button>
            <button onClick={() => void send({ type: 'inspector-clear' })}>Clear requests</button>
            <button
              disabled={!rows.length}
              onClick={() => downloadTextFile('aster-requests.json', JSON.stringify(rows, null, 2), 'application/json')}
            >
              Export JSON
            </button>
            <button
              disabled={!rows.length}
              onClick={() => downloadTextFile('aster-requests.csv', requestsToCsv(rows), 'text/csv;charset=utf-8')}
            >
              Export CSV
            </button>
            <input
              aria-label="Filter requests"
              placeholder="Filter URL, method or status"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <label>
              <input type="checkbox" checked={apiOnly} onChange={e => setApiOnly(e.target.checked)} /> API requests only
            </label>
          </div>
          <div className="dev-stats-row" role="status">
            <span>{dev.recording ? 'Recording' : 'Stopped'}</span>
            <span>{stats.total} shown</span>
            <span className="dev-status-ok">{stats.ok} ok</span>
            <span className={stats.failed ? 'dev-status-err' : ''}>{stats.failed} failed</span>
            <span>{stats.avgMs} ms avg</span>
          </div>
          <div className="request-table">
            <table>
              <thead>
                <tr><th>Method</th><th>URL (query omitted)</th><th>Status</th><th>Type</th><th>Time</th></tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={`${row.id}-${i}`}>
                    <td><code>{row.method}</code></td>
                    <td>{row.url}</td>
                    <td className={statusClass(row)}>{row.error ?? row.status ?? row.result}</td>
                    <td>{row.type}</td>
                    <td>{row.elapsed === undefined ? 'Pending' : `${row.elapsed} ms`}</td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={5} className="dev-empty-cell">No requests recorded yet. Start recording on a website tab to inspect traffic.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'json' && (
        <>
          <h2>JSON tools</h2>
          <p className="page-subtitle">Validate, format, inspect as a collapsible tree, or compare two JSON documents locally (up to 500,000 characters).</p>
          <div className="productivity-toolbar dev-subtabs">
            {([['format', 'Format & Validate'], ['tree', 'Tree Viewer'], ['diff', 'Compare / Diff']] as [JsonMode, string][]).map(([m, label]) => (
              <button key={m} aria-pressed={jsonMode === m} onClick={() => { setJsonMode(m); setError(''); }}>
                {label}
              </button>
            ))}
          </div>

          {jsonMode === 'format' && (
            <>
              <textarea className="json-editor" aria-label="JSON input" maxLength={500000} value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
              <div className="productivity-toolbar">
                <button onClick={() => runJsonFormat(false)}>Validate & format</button>
                <button onClick={() => runJsonFormat(true)}>Minify JSON</button>
                <button onClick={() => { setInput(''); setOutput(''); setError(''); }}>Clear JSON</button>
                <button disabled={!output} onClick={() => void send({ type: 'json-copy', text: output })}>Copy JSON output</button>
                <button disabled={!output} onClick={() => downloadTextFile('aster-formatted.json', output, 'application/json')}>Download .json</button>
              </div>
              {error && <p role="alert" className="dev-error">{error}</p>}
              <textarea className="json-editor" aria-label="JSON output" readOnly value={output} spellCheck={false} />
            </>
          )}

          {jsonMode === 'tree' && (
            <>
              <textarea className="json-editor dev-editor-compact" aria-label="JSON tree input" maxLength={500000} placeholder='{"aster":{"version":"0.7.3","features":["tabs","vault"]}}' value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
              {parsedTree.err && <p role="alert" className="dev-error">{parsedTree.err}</p>}
              {parsedTree.value !== undefined && (
                <div className="dev-tree-view" aria-label="JSON tree">
                  <JsonTreeNode value={parsedTree.value} />
                </div>
              )}
            </>
          )}

          {jsonMode === 'diff' && (
            <>
              <div className="dev-md-grid">
                <div>
                  <label className="dev-field-label">Before (JSON A)</label>
                  <textarea className="json-editor dev-editor-compact" aria-label="JSON A" maxLength={500000} value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
                </div>
                <div>
                  <label className="dev-field-label">After (JSON B)</label>
                  <textarea className="json-editor dev-editor-compact" aria-label="JSON B" maxLength={500000} value={compareInput} onChange={e => setCompareInput(e.target.value)} spellCheck={false} />
                </div>
              </div>
              {diffResults.err && <p role="alert" className="dev-error">{diffResults.err}</p>}
              {!diffResults.err && input.trim() && compareInput.trim() && (
                <div className="request-table">
                  <table>
                    <thead><tr><th>Change</th><th>Path</th><th>Before</th><th>After</th></tr></thead>
                    <tbody>
                      {diffResults.entries.map((entry, idx) => (
                        <tr key={`${entry.path}-${idx}`}>
                          <td className={`dev-diff-${entry.kind}`}>{entry.kind}</td>
                          <td><code>{entry.path}</code></td>
                          <td><code>{entry.before === undefined ? '—' : JSON.stringify(entry.before)}</code></td>
                          <td><code>{entry.after === undefined ? '—' : JSON.stringify(entry.after)}</code></td>
                        </tr>
                      ))}
                      {!diffResults.entries.length && (
                        <tr><td colSpan={4} className="dev-empty-cell">No differences — both JSON documents match.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}

      {section === 'client' && <RequestSandbox />}
      {section === 'css' && <CssInspector />}
      {section === 'utilities' && <DevUtilities />}
      {section === 'docs' && <DevDocsWorkspace />}
      {section === 'localhost' && <LocalhostHub />}

      {section === 'screenshot' && (
        <>
          <h2>Viewport screenshots</h2>
          <p className="page-subtitle">Capture the active website viewport without browser controls. Save a PNG through the system dialog or copy the image.</p>
          <div className="productivity-toolbar">
            <button disabled={!website} onClick={() => void send({ type: 'screenshot', action: 'save' })}>Save viewport PNG</button>
            <button disabled={!website} onClick={() => void send({ type: 'screenshot', action: 'copy' })}>Copy viewport image</button>
          </div>
        </>
      )}

      {section === 'responsive' && (
        <>
          <h2>Responsive preview</h2>
          <p className="page-subtitle">Preview CSS viewport dimensions fitted to the available window. Exit split view and dock floating tabs first.</p>
          <div className="productivity-toolbar">
            {VIEWPORT_PRESETS.map(size => (
              <button
                key={size.name}
                aria-pressed={width === size.width && height === size.height}
                onClick={() => { setWidth(size.width); setHeight(size.height); }}
              >
                {size.name} ({size.width}×{size.height})
              </button>
            ))}
          </div>
          <form
            className="productivity-toolbar"
            onSubmit={e => {
              e.preventDefault();
              void send({ type: 'responsive', size: { width, height } });
            }}
          >
            <label>Width <input aria-label="Viewport width" type="number" min={240} max={2560} required value={width} onChange={e => setWidth(Number(e.target.value))} /></label>
            <label>Height <input aria-label="Viewport height" type="number" min={200} max={2560} required value={height} onChange={e => setHeight(Number(e.target.value))} /></label>
            <label>
              DPR{' '}
              <select aria-label="Device pixel ratio" value={dpr} onChange={e => setDpr(Number(e.target.value))}>
                <option value={1}>1x</option>
                <option value={2}>2x (Retina)</option>
                <option value={3}>3x</option>
              </select>
            </label>
            <button disabled={!website}>Apply viewport</button>
            <button type="button" onClick={() => { setWidth(height); setHeight(width); }}>Rotate dimensions</button>
          </form>
          <p className="page-subtitle">Physical target reference: {width * dpr} × {height * dpr} px at {dpr}x DPR (Apply viewport resizes CSS width/height).</p>
        </>
      )}

      {dev.message && <p role="status">{dev.message}</p>}
    </>
  );
}

export function ResponsiveBar({ state }: { state: Snapshot }) {
  const size = state.developer.responsive;
  if (!size) return null;
  return (
    <div className="responsive-bar">
      <strong>Responsive preview · {size.width} × {size.height}</strong>
      <button onClick={() => void send({ type: 'panel', value: 'developer' })}>Preview settings</button>
      <button onClick={() => void send({ type: 'responsive', size: null })}>Exit responsive preview</button>
    </div>
  );
}
