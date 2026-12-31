import { useMemo, useState } from 'react';
import { convertHexColor } from '../../../shared/devTools';
import { isHttpUrl } from '../../../shared/format';
import { send } from '../../store';

type RequestHistoryItem = {
  id: string;
  method: string;
  url: string;
  status: number;
  elapsedMs: number;
};

type DevDocItem = {
  name: string;
  category: string;
  url: string;
  summary: string;
};

const DEV_DOCS: DevDocItem[] = [
  { name: 'MDN Web Docs', category: 'Web', url: 'https://developer.mozilla.org/', summary: 'HTML, CSS, DOM, and Web APIs reference.' },
  { name: 'React', category: 'Frontend', url: 'https://react.dev/reference/react', summary: 'Hooks, components, and rendering guides.' },
  { name: 'TypeScript', category: 'Language', url: 'https://www.typescriptlang.org/docs/', summary: 'Handbook, compiler options, and type utilities.' },
  { name: 'Vite', category: 'Build', url: 'https://vite.dev/guide/', summary: 'Dev server, bundling, and plugin documentation.' },
  { name: 'Electron', category: 'Desktop', url: 'https://www.electronjs.org/docs/latest/', summary: 'Main process, IPC, security, and packaging.' },
  { name: 'Node.js', category: 'Runtime', url: 'https://nodejs.org/docs/latest/api/', summary: 'Built-in modules, sqlite, fs, and http APIs.' },
  { name: 'Vitest', category: 'Testing', url: 'https://vitest.dev/guide/', summary: 'Fast unit and integration test runner.' },
  { name: 'Zod', category: 'Validation', url: 'https://zod.dev/', summary: 'Schema validation and TypeScript inference.' },
  { name: 'SQLite', category: 'Database', url: 'https://www.sqlite.org/docs.html', summary: 'SQL syntax, PRAGMAs, WAL, and indexing.' },
  { name: 'Web.dev', category: 'Performance', url: 'https://web.dev/learn', summary: 'Accessibility, Core Web Vitals, and CSS.' },
];

const SCRATCHPAD_KEY = 'aster-dev-docs-scratchpad';

function relativeLuminance(hex: string): number {
  const { r, g, b } = convertHexColor(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function RequestSandbox() {
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('GET');
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [headersRaw, setHeadersRaw] = useState('{\n  "Accept": "application/json"\n}');
  const [bodyRaw, setBodyRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [respHeaders, setRespHeaders] = useState<string[]>([]);
  const [respBody, setRespBody] = useState('');
  const [history, setHistory] = useState<RequestHistoryItem[]>([]);

  const execute = async () => {
    const trimmed = url.trim();
    if (!isHttpUrl(trimmed)) {
      setError('Enter an HTTP or HTTPS URL.');
      return;
    }
    let headers: Record<string, string> = {};
    if (headersRaw.trim()) {
      try {
        const parsed = JSON.parse(headersRaw) as unknown;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Headers must be a JSON object.');
        }
        headers = Object.fromEntries(
          Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Invalid headers JSON.');
        return;
      }
    }

    setBusy(true);
    setError('');
    setStatus(null);
    setElapsedMs(null);
    setRespHeaders([]);
    setRespBody('');
    const started = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const hasBody = !['GET', 'DELETE'].includes(method) && bodyRaw.trim().length > 0;
      const res = await fetch(trimmed, {
        method,
        headers,
        body: hasBody ? bodyRaw : undefined,
        credentials: 'omit',
        signal: controller.signal,
      });
      const reader = res.body?.getReader();
      let text = '';
      if (reader) {
        const chunks: Uint8Array[] = [];
        let total = 0;
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            total += value.length;
            if (total > 256_000) {
              await reader.cancel();
              throw new Error('Response exceeded the 256 KB preview limit.');
            }
            chunks.push(value);
          }
        } finally {
          reader.releaseLock();
        }
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
        text = new TextDecoder().decode(merged);
      }
      const duration = Math.round(performance.now() - started);
      setStatus(res.status);
      setElapsedMs(duration);
      setRespHeaders(Array.from(res.headers.entries()).map(([k, v]) => `${k}: ${v}`));
      try {
        setRespBody(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setRespBody(text);
      }
      setHistory(prev =>
        [{ id: `${Date.now()}`, method, url: trimmed, status: res.status, elapsedMs: duration }, ...prev].slice(0, 12),
      );
    } catch (e) {
      setError(
        controller.signal.aborted
          ? 'Request timed out after 15 seconds.'
          : `${e instanceof Error ? e.message : 'Request failed.'} (Browser CORS policies may block cross-origin responses.)`,
      );
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  };

  return (
    <section>
      <h2>HTTP Request / Response Client</h2>
      <p className="page-subtitle">Send direct HTTP requests with `credentials: omit`, a 15s timeout, and a 256 KB response preview cap. Cross-origin sites must allow CORS.</p>
      <form
        className="productivity-toolbar"
        onSubmit={e => {
          e.preventDefault();
          void execute();
        }}
      >
        <select aria-label="HTTP method" value={method} onChange={e => setMethod(e.target.value as typeof method)}>
          {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map(m => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <input className="dev-url-input" aria-label="Request URL" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://api.example.com/v1/status" />
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
      <div className="dev-md-grid">
        <div>
          <label className="dev-field-label">Headers (JSON)</label>
          <textarea className="json-editor dev-editor-compact" aria-label="Request headers JSON" value={headersRaw} onChange={e => setHeadersRaw(e.target.value)} spellCheck={false} />
        </div>
        <div>
          <label className="dev-field-label">Body (optional)</label>
          <textarea className="json-editor dev-editor-compact" aria-label="Request body" disabled={method === 'GET' || method === 'DELETE'} value={bodyRaw} onChange={e => setBodyRaw(e.target.value)} placeholder='{"hello":"aster"}' spellCheck={false} />
        </div>
      </div>
      {error && <p role="alert" className="dev-error">{error}</p>}
      {status !== null && (
        <div className="dev-stats-row" role="status">
          <span className={status < 400 ? 'dev-status-ok' : 'dev-status-err'}>HTTP {status}</span>
          <span>{elapsedMs} ms</span>
          <span>{respHeaders.length} response headers</span>
        </div>
      )}
      {respHeaders.length > 0 && (
        <details className="dev-headers-details">
          <summary>Response headers ({respHeaders.length})</summary>
          <pre className="dev-code-output">{respHeaders.join('\n')}</pre>
        </details>
      )}
      {respBody && (
        <textarea className="json-editor" aria-label="Response body" readOnly value={respBody} spellCheck={false} />
      )}
      {history.length > 0 && (
        <div className="request-table">
          <table>
            <thead><tr><th>Method</th><th>URL</th><th>Status</th><th>Time</th></tr></thead>
            <tbody>
              {history.map(item => (
                <tr key={item.id}>
                  <td><code>{item.method}</code></td>
                  <td>{item.url}</td>
                  <td className={item.status < 400 ? 'dev-status-ok' : 'dev-status-err'}>{item.status}</td>
                  <td>{item.elapsedMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CssInspector() {
  const [fg, setFg] = useState('#1d2a24');
  const [bg, setBg] = useState('#f7f8f6');
  const [radius, setRadius] = useState(12);
  const [blur, setBlur] = useState(18);
  const [spread, setSpread] = useState(0);
  const [alpha, setAlpha] = useState(0.14);

  const contrast = useMemo(() => {
    try {
      return { ratio: contrastRatio(fg, bg), err: '' };
    } catch (e) {
      return { ratio: null, err: e instanceof Error ? e.message : 'Enter valid hex colors.' };
    }
  }, [fg, bg]);

  const cssSnippet = `border-radius: ${radius}px;\nbox-shadow: 0 8px ${blur}px ${spread}px rgba(0, 0, 0, ${alpha.toFixed(2)});`;

  return (
    <section>
      <h2>CSS & Contrast Inspector</h2>
      <p className="page-subtitle">Check WCAG 2.1 text contrast ratios and preview elevation/radius CSS snippets.</p>
      <div className="productivity-toolbar">
        <label>Foreground <input type="color" aria-label="Foreground color picker" value={fg} onChange={e => setFg(e.target.value)} /></label>
        <input className="dev-hex-input" aria-label="Foreground hex" value={fg} onChange={e => setFg(e.target.value)} />
        <label>Background <input type="color" aria-label="Background color picker" value={bg} onChange={e => setBg(e.target.value)} /></label>
        <input className="dev-hex-input" aria-label="Background hex" value={bg} onChange={e => setBg(e.target.value)} />
      </div>
      {contrast.err && <p role="alert" className="dev-error">{contrast.err}</p>}
      {contrast.ratio !== null && (
        <div
          className="dev-contrast-preview"
          style={{
            color: fg,
            backgroundColor: bg,
            borderRadius: `${radius}px`,
            boxShadow: `0 8px ${blur}px ${spread}px rgba(0, 0, 0, ${alpha})`,
          }}
        >
          <strong>Contrast ratio: {contrast.ratio.toFixed(2)}:1</strong>
          <span>Aa Bb Cc — Sample editorial UI copy inside Aster.</span>
          <div className="dev-stats-row">
            <span className={contrast.ratio >= 4.5 ? 'dev-status-ok' : 'dev-status-err'}>
              AA Normal: {contrast.ratio >= 4.5 ? 'Pass' : 'Fail'}
            </span>
            <span className={contrast.ratio >= 3 ? 'dev-status-ok' : 'dev-status-err'}>
              AA Large: {contrast.ratio >= 3 ? 'Pass' : 'Fail'}
            </span>
            <span className={contrast.ratio >= 7 ? 'dev-status-ok' : 'dev-status-warn'}>
              AAA Normal: {contrast.ratio >= 7 ? 'Pass' : 'Fail'}
            </span>
          </div>
        </div>
      )}
      <div className="dev-slider-grid">
        <label>Border radius: {radius}px <input type="range" min={0} max={32} value={radius} onChange={e => setRadius(Number(e.target.value))} /></label>
        <label>Shadow blur: {blur}px <input type="range" min={0} max={48} value={blur} onChange={e => setBlur(Number(e.target.value))} /></label>
        <label>Shadow spread: {spread}px <input type="range" min={-12} max={24} value={spread} onChange={e => setSpread(Number(e.target.value))} /></label>
        <label>Shadow opacity: {alpha.toFixed(2)} <input type="range" min={0} max={0.5} step={0.02} value={alpha} onChange={e => setAlpha(Number(e.target.value))} /></label>
      </div>
      <pre className="dev-code-output">{cssSnippet}</pre>
      <div className="productivity-toolbar">
        <button onClick={() => void send({ type: 'json-copy', text: cssSnippet })}>Copy CSS snippet</button>
      </div>
    </section>
  );
}

export function DevDocsWorkspace() {
  const [filter, setFilter] = useState('');
  const [scratchpad, setScratchpad] = useState(() => {
    try {
      return localStorage.getItem(SCRATCHPAD_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const docs = useMemo(
    () =>
      DEV_DOCS.filter(d =>
        `${d.name} ${d.category} ${d.summary}`.toLowerCase().includes(filter.toLowerCase()),
      ),
    [filter],
  );

  const updateScratchpad = (value: string) => {
    setScratchpad(value);
    try {
      localStorage.setItem(SCRATCHPAD_KEY, value);
    } catch {
      /* ignore storage quota failures */
    }
  };

  return (
    <section>
      <h2>Documentation Workspace & Dev Bookmarks</h2>
      <p className="page-subtitle">Quick-open core engineering docs and keep local reference notes.</p>
      <div className="productivity-toolbar">
        <input aria-label="Filter docs" placeholder="Filter docs (e.g. React, SQLite, Electron)…" value={filter} onChange={e => setFilter(e.target.value)} />
      </div>
      <div className="dev-localhost-grid">
        {docs.map(doc => (
          <button key={doc.url} className="dev-localhost-card" onClick={() => void send({ type: 'new-tab', url: doc.url })}>
            <strong>{doc.name}</strong>
            <span>{doc.category} · {doc.summary}</span>
          </button>
        ))}
      </div>
      <label className="dev-field-label dev-scratchpad-label">Local Developer Scratchpad (saved in this browser)</label>
      <textarea
        className="json-editor dev-editor-compact"
        aria-label="Developer scratchpad"
        placeholder="Jot down endpoints, commands, migration notes, or snippets…"
        value={scratchpad}
        onChange={e => updateScratchpad(e.target.value)}
        spellCheck={false}
      />
    </section>
  );
}
