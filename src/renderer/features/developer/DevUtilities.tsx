import { useMemo, useState, type ReactNode } from 'react';
import {
  convertHexColor,
  decodeBase64Utf8,
  decodeJwt,
  encodeBase64Utf8,
  formatHtmlMarkup,
  formatJsCode,
  parseMarkdownBlocks,
  parseTimestamp,
  testRegex,
} from '../../../shared/devTools';
import { send } from '../../store';

type UtilityId = 'url' | 'base64' | 'jwt' | 'timestamp' | 'regex' | 'color' | 'format' | 'markdown';

const UTILITY_LABELS: { id: UtilityId; label: string }[] = [
  { id: 'url', label: 'URL' },
  { id: 'base64', label: 'Base64' },
  { id: 'jwt', label: 'JWT' },
  { id: 'timestamp', label: 'Timestamp' },
  { id: 'regex', label: 'Regex' },
  { id: 'color', label: 'Color' },
  { id: 'format', label: 'HTML / JS' },
  { id: 'markdown', label: 'Markdown' },
];

const LOCALHOST_PRESETS = [
  { port: 3000, label: 'Node / Next.js / Aster' },
  { port: 5173, label: 'Vite dev server' },
  { port: 8000, label: 'Python / FastAPI' },
  { port: 8080, label: 'HTTP / Spring / Go' },
  { port: 4000, label: 'GraphQL / Express' },
  { port: 8888, label: 'Jupyter Notebook' },
];

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith('`')) parts.push(<code key={key++}>{token.slice(1, -1)}</code>);
    else if (token.startsWith('**')) parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    else parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function DevUtilities() {
  const [tool, setTool] = useState<UtilityId>('url');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  const [flags, setFlags] = useState('g');
  const [regexSample, setRegexSample] = useState('Aster v0.7.3 — http://localhost:3000 & https://example.com');
  const [colorHex, setColorHex] = useState('#4d8b74');
  const [codeLang, setCodeLang] = useState<'html' | 'js'>('html');
  const [markdown, setMarkdown] = useState('# Aster Notes\n\nPaste **Markdown** to preview safely with `React` elements.\n\n- Zero HTML injection\n- Supports code blocks, lists & quotes');

  const regexResult = useMemo(() => {
    if (tool !== 'regex' || !input) return { matches: [], err: '' };
    try {
      return { matches: testRegex(input, flags, regexSample), err: '' };
    } catch (e) {
      return { matches: [], err: e instanceof Error ? e.message : 'Invalid regular expression.' };
    }
  }, [tool, input, flags, regexSample]);

  const colorInfo = useMemo(() => {
    try {
      return { info: convertHexColor(colorHex), err: '' };
    } catch (e) {
      return { info: null, err: e instanceof Error ? e.message : 'Invalid color.' };
    }
  }, [colorHex]);

  const mdBlocks = useMemo(() => (tool === 'markdown' ? parseMarkdownBlocks(markdown) : []), [tool, markdown]);

  const switchTool = (next: UtilityId) => {
    setTool(next);
    setError('');
    setOutput('');
  };

  const run = (fn: () => string) => {
    try {
      setOutput(fn());
      setError('');
    } catch (e) {
      setOutput('');
      setError(e instanceof Error ? e.message : 'Operation failed.');
    }
  };

  return (
    <section className="dev-utilities">
      <div className="productivity-toolbar dev-subtabs">
        {UTILITY_LABELS.map(item => (
          <button key={item.id} aria-pressed={tool === item.id} onClick={() => switchTool(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {tool === 'url' && (
        <>
          <h3>URL Encode / Decode</h3>
          <textarea className="json-editor dev-editor-compact" aria-label="URL input" placeholder="Paste text or URL parameter..." value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
          <div className="productivity-toolbar">
            <button onClick={() => run(() => encodeURIComponent(input))}>Encode component</button>
            <button onClick={() => run(() => decodeURIComponent(input))}>Decode component</button>
            <button onClick={() => run(() => encodeURI(input))}>Encode full URI</button>
            <button disabled={!output} onClick={() => void send({ type: 'json-copy', text: output })}>Copy output</button>
          </div>
          {error && <p role="alert" className="dev-error">{error}</p>}
          <textarea className="json-editor dev-editor-compact" aria-label="URL output" readOnly value={output} spellCheck={false} />
        </>
      )}

      {tool === 'base64' && (
        <>
          <h3>Base64 Encode / Decode (UTF-8)</h3>
          <textarea className="json-editor dev-editor-compact" aria-label="Base64 input" placeholder="Enter text or Base64 string..." value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
          <div className="productivity-toolbar">
            <button onClick={() => run(() => encodeBase64Utf8(input))}>Encode Base64</button>
            <button onClick={() => run(() => decodeBase64Utf8(input))}>Decode Base64</button>
            <button disabled={!output} onClick={() => void send({ type: 'json-copy', text: output })}>Copy output</button>
          </div>
          {error && <p role="alert" className="dev-error">{error}</p>}
          <textarea className="json-editor dev-editor-compact" aria-label="Base64 output" readOnly value={output} spellCheck={false} />
        </>
      )}

      {tool === 'jwt' && (
        <>
          <h3>JWT Decoder (Local Only)</h3>
          <p className="page-subtitle">Inspects header and payload JSON locally in memory. Signature verification is intentionally not performed in the browser—never paste production secrets.</p>
          <textarea className="json-editor dev-editor-compact" aria-label="JWT token" placeholder="header.payload.signature" value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
          <div className="productivity-toolbar">
            <button
              onClick={() =>
                run(() => {
                  const decoded = decodeJwt(input);
                  return JSON.stringify(
                    {
                      header: decoded.header,
                      payload: decoded.payload,
                      signatureStatus: decoded.signaturePresent ? 'Present (not verified)' : 'Missing',
                      ...(decoded.expiresAt ? { expiresAt: decoded.expiresAt, expired: decoded.expired } : {}),
                    },
                    null,
                    2,
                  );
                })
              }
            >
              Decode token
            </button>
            <button onClick={() => { setInput(''); setOutput(''); setError(''); }}>Clear</button>
            <button disabled={!output} onClick={() => void send({ type: 'json-copy', text: output })}>Copy decoded JSON</button>
          </div>
          {error && <p role="alert" className="dev-error">{error}</p>}
          <textarea className="json-editor" aria-label="Decoded JWT JSON" readOnly value={output} spellCheck={false} />
        </>
      )}

      {tool === 'timestamp' && (
        <>
          <h3>Timestamp Converter</h3>
          <div className="productivity-toolbar">
            <input aria-label="Timestamp or ISO string" placeholder="e.g. 1767225600 or 2026-01-01T00:00:00Z" value={input} onChange={e => setInput(e.target.value)} />
            <button onClick={() => run(() => JSON.stringify(parseTimestamp(input), null, 2))}>Convert</button>
            <button onClick={() => { const now = String(Date.now()); setInput(now); run(() => JSON.stringify(parseTimestamp(now), null, 2)); }}>Now</button>
          </div>
          {error && <p role="alert" className="dev-error">{error}</p>}
          {output && (
            <pre className="dev-code-output">{output}</pre>
          )}
        </>
      )}

      {tool === 'regex' && (
        <>
          <h3>Regex Tester</h3>
          <div className="productivity-toolbar">
            <input aria-label="Regex pattern" placeholder="Pattern, e.g. https?://\\S+" value={input} onChange={e => setInput(e.target.value)} />
            <input className="dev-flags-input" aria-label="Regex flags" placeholder="Flags" value={flags} maxLength={7} onChange={e => setFlags(e.target.value)} />
          </div>
          <textarea className="json-editor dev-editor-compact" aria-label="Regex test text" value={regexSample} onChange={e => setRegexSample(e.target.value)} spellCheck={false} />
          {regexResult.err && <p role="alert" className="dev-error">{regexResult.err}</p>}
          <p role="status">{regexResult.matches.length} match{regexResult.matches.length === 1 ? '' : 'es'} found (capped at 200)</p>
          {regexResult.matches.length > 0 && (
            <div className="request-table">
              <table>
                <thead><tr><th>#</th><th>Index</th><th>Match</th><th>Capture Groups</th></tr></thead>
                <tbody>
                  {regexResult.matches.map((m, idx) => (
                    <tr key={`${m.index}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>{m.index}</td>
                      <td><code>{m.value}</code></td>
                      <td>{m.groups.length ? m.groups.join(', ') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tool === 'color' && (
        <>
          <h3>Color Picker & CSS Preview</h3>
          <div className="productivity-toolbar">
            <input type="color" aria-label="Pick color" value={colorInfo.info?.hex ?? '#4d8b74'} onChange={e => setColorHex(e.target.value)} />
            <input aria-label="Hex color" value={colorHex} onChange={e => setColorHex(e.target.value)} placeholder="#4d8b74" />
          </div>
          {colorInfo.err && <p role="alert" className="dev-error">{colorInfo.err}</p>}
          {colorInfo.info && (
            <div className="dev-color-grid">
              <div className="dev-color-swatch" style={{ backgroundColor: colorInfo.info.hex }} aria-label={`Color preview ${colorInfo.info.hex}`} />
              <div className="dev-color-values">
                <div><strong>HEX:</strong> <code>{colorInfo.info.hex}</code> <button onClick={() => void send({ type: 'json-copy', text: colorInfo.info!.hex })}>Copy</button></div>
                <div><strong>RGB:</strong> <code>{colorInfo.info.rgb}</code> <button onClick={() => void send({ type: 'json-copy', text: colorInfo.info!.rgb })}>Copy</button></div>
                <div><strong>HSL:</strong> <code>{colorInfo.info.hsl}</code> <button onClick={() => void send({ type: 'json-copy', text: colorInfo.info!.hsl })}>Copy</button></div>
              </div>
            </div>
          )}
        </>
      )}

      {tool === 'format' && (
        <>
          <h3>HTML & JavaScript Formatter</h3>
          <div className="productivity-toolbar">
            <button aria-pressed={codeLang === 'html'} onClick={() => setCodeLang('html')}>HTML</button>
            <button aria-pressed={codeLang === 'js'} onClick={() => setCodeLang('js')}>JavaScript</button>
            <button onClick={() => run(() => (codeLang === 'html' ? formatHtmlMarkup(input) : formatJsCode(input)))}>Format</button>
            <button disabled={!output} onClick={() => void send({ type: 'json-copy', text: output })}>Copy output</button>
          </div>
          <textarea className="json-editor dev-editor-compact" aria-label="Code input" placeholder={codeLang === 'html' ? '<div><p>Hello</p></div>' : 'const x=1;if(x){console.log(x);}'} value={input} onChange={e => setInput(e.target.value)} spellCheck={false} />
          {error && <p role="alert" className="dev-error">{error}</p>}
          <textarea className="json-editor dev-editor-compact" aria-label="Formatted code output" readOnly value={output} spellCheck={false} />
        </>
      )}

      {tool === 'markdown' && (
        <>
          <h3>Safe Markdown Preview</h3>
          <div className="dev-md-grid">
            <textarea className="json-editor" aria-label="Markdown source" value={markdown} onChange={e => setMarkdown(e.target.value)} spellCheck={false} />
            <div className="dev-md-preview" aria-label="Markdown preview">
              {mdBlocks.map((block, idx) => {
                if (block.type === 'hr') return <hr key={idx} />;
                if (block.type === 'code') return <pre key={idx} className="dev-code-output"><code>{block.code}</code></pre>;
                if (block.type === 'blockquote') return <blockquote key={idx}>{renderInlineMarkdown(block.text)}</blockquote>;
                if (block.type === 'list') {
                  return block.ordered
                    ? <ol key={idx}>{block.items.map((item, j) => <li key={j}>{renderInlineMarkdown(item)}</li>)}</ol>
                    : <ul key={idx}>{block.items.map((item, j) => <li key={j}>{renderInlineMarkdown(item)}</li>)}</ul>;
                }
                if (block.type === 'heading') {
                  const content = renderInlineMarkdown(block.text);
                  if (block.level === 1) return <h1 key={idx}>{content}</h1>;
                  if (block.level === 2) return <h2 key={idx}>{content}</h2>;
                  if (block.level === 3) return <h3 key={idx}>{content}</h3>;
                  return <h4 key={idx}>{content}</h4>;
                }
                return <p key={idx}>{renderInlineMarkdown(block.text)}</p>;
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function LocalhostHub() {
  const [port, setPort] = useState('3000');
  const [err, setErr] = useState('');

  const openPort = (raw: string | number) => {
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > 65535) {
      setErr('Enter a valid port between 1 and 65535.');
      return;
    }
    setErr('');
    void send({ type: 'new-tab', url: `http://localhost:${num}` });
  };

  return (
    <section>
      <h2>Localhost Quick Launch</h2>
      <p className="page-subtitle">Open local development servers in a new Aster tab.</p>
      <form
        className="productivity-toolbar"
        onSubmit={e => {
          e.preventDefault();
          openPort(port);
        }}
      >
        <label>
          Port{' '}
          <input
            type="number"
            min={1}
            max={65535}
            aria-label="Localhost port"
            value={port}
            onChange={e => setPort(e.target.value)}
          />
        </label>
        <button type="submit">Open http://localhost:{port || '…'}</button>
      </form>
      {err && <p role="alert" className="dev-error">{err}</p>}
      <div className="dev-localhost-grid">
        {LOCALHOST_PRESETS.map(item => (
          <button key={item.port} className="dev-localhost-card" onClick={() => openPort(item.port)}>
            <strong>:{item.port}</strong>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
