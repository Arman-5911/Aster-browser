import { useState, type FormEvent } from 'react';
import {
  useBrowserPrefs,
  type DevSnippet,
  type UiFontChoice,
  type UiRadiusChoice,
} from './browserPrefs';

const CURATED_ACCENTS: { name: string; hex: string }[] = [
  { name: 'Cobalt Dev', hex: '#5b8ef4' },
  { name: 'Emerald Mint', hex: '#3da87e' },
  { name: 'Amber Studio', hex: '#d4943a' },
  { name: 'Rosewood', hex: '#c86a7c' },
  { name: 'Graphite Ice', hex: '#7c93ad' },
  { name: 'Plum Dusk', hex: '#8e74c9' },
];

function MiniSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={`toggle ${checked ? 'on' : ''}`}
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function SpecialFeaturesPanel({ notify }: { notify: (message: string) => void }) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  const [snippetTitle, setSnippetTitle] = useState('');
  const [snippetContent, setSnippetContent] = useState('');
  const [snippetSearch, setSnippetSearch] = useState('');

  const addSnippet = (e: FormEvent) => {
    e.preventDefault();
    const title = snippetTitle.trim();
    const content = snippetContent.trim();
    if (!title || !content) return;
    const next: DevSnippet[] = [
      { id: crypto.randomUUID(), title, content, createdAt: Date.now() },
      ...prefs.snippets,
    ].slice(0, 50);
    updatePrefs({ snippets: next });
    setSnippetTitle('');
    setSnippetContent('');
    notify('Snippet saved');
  };

  const copySnippet = async (snippet: DevSnippet) => {
    try {
      await navigator.clipboard.writeText(snippet.content);
      notify(`Copied "${snippet.title}"`);
    } catch {
      notify('Could not access clipboard');
    }
  };

  const visibleSnippets = prefs.snippets.filter(s =>
    `${s.title} ${s.content}`.toLowerCase().includes(snippetSearch.trim().toLowerCase()),
  );

  return (
    <>
      <section className="settings-section">
        <h2>Custom color, type & shape</h2>
        <div className="setting-row">
          <div>
            <strong>Custom accent color</strong>
            <p>Pick any hex accent color. Text contrast adjusts automatically.</p>
          </div>
          <div className="sc-btn-row">
            <input
              type="color"
              aria-label="Custom accent color"
              className="sc-color-input"
              value={prefs.customAccentHex ?? '#5b8ef4'}
              onChange={e => updatePrefs({ customAccentHex: e.target.value })}
            />
            {prefs.customAccentHex && (
              <button
                type="button"
                onClick={() => {
                  updatePrefs({ customAccentHex: null });
                  notify('Custom accent cleared');
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="setting-row">
          <div>
            <strong>Curated accents</strong>
            <p>One-click accent palettes calibrated for light and dark themes.</p>
          </div>
          <div className="sc-accent-grid">
            {CURATED_ACCENTS.map(item => (
              <button
                key={item.hex}
                type="button"
                aria-label={item.name}
                aria-pressed={prefs.customAccentHex === item.hex}
                className={`sc-accent-chip ${prefs.customAccentHex === item.hex ? 'active' : ''}`}
                onClick={() => updatePrefs({ customAccentHex: item.hex })}
              >
                <span className="sc-accent-dot" style={{ backgroundColor: item.hex }} />
                {item.name}
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <div>
            <strong>Interface font family</strong>
            <p>Change the UI typography across menus, settings, and panels.</p>
          </div>
          <select
            aria-label="Interface font family"
            value={prefs.uiFontFamily}
            onChange={e => updatePrefs({ uiFontFamily: e.target.value as UiFontChoice })}
          >
            <option value="sans">System Sans</option>
            <option value="display">Geometric Display</option>
            <option value="humanist">Humanist</option>
            <option value="mono">Developer Mono</option>
          </select>
        </div>
        <div className="setting-row">
          <div>
            <strong>Corner radius style</strong>
            <p>Adjust sharpness across buttons, inputs, and panels.</p>
          </div>
          <select
            aria-label="Corner radius style"
            value={prefs.uiRadius}
            onChange={e => updatePrefs({ uiRadius: e.target.value as UiRadiusChoice })}
          >
            <option value="sharp">Sharp</option>
            <option value="crisp">Crisp</option>
            <option value="soft">Soft</option>
            <option value="rounded">Rounded</option>
          </select>
        </div>
        <div className="setting-row">
          <div>
            <strong>Interface scale ({prefs.uiScale}%)</strong>
            <p>Fine-tune UI sizing without changing webpage zoom.</p>
          </div>
          <input
            type="range"
            min={90}
            max={115}
            step={5}
            aria-label="Interface scale"
            value={prefs.uiScale}
            onChange={e => updatePrefs({ uiScale: Number(e.target.value) })}
          />
        </div>
      </section>

      <section className="settings-section">
        <h2>Special modes & start widgets</h2>
        <div className="setting-row">
          <div>
            <strong>Zen mode</strong>
            <p>Dim secondary chrome elements and hide the bookmarks bar for focused reading.</p>
          </div>
          <MiniSwitch
            label="Zen mode"
            checked={prefs.zenMode}
            onChange={zenMode => updatePrefs({ zenMode })}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>Bottom status strip</strong>
            <p>Show a slim footer with workspace name, tab count, protection level, zoom, and quick actions.</p>
          </div>
          <MiniSwitch
            label="Bottom status strip"
            checked={prefs.showStatusBar}
            onChange={showStatusBar => updatePrefs({ showStatusBar })}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>Start page clock & daily focus</strong>
            <p>Show the live clock and editable daily focus goal on new tabs.</p>
          </div>
          <MiniSwitch
            label="Start page clock"
            checked={prefs.showStartClock}
            onChange={showStartClock => updatePrefs({ showStartClock })}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>24-hour clock format</strong>
            <p>Display times as 14:30 instead of 2:30 PM.</p>
          </div>
          <MiniSwitch
            label="24-hour clock"
            checked={prefs.clock24h}
            onChange={clock24h => updatePrefs({ clock24h })}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>Start page Focus timer</strong>
            <p>Built-in Pomodoro countdown widget on new tabs.</p>
          </div>
          <MiniSwitch
            label="Start page Focus timer"
            checked={prefs.showStartFocus}
            onChange={showStartFocus => updatePrefs({ showStartFocus })}
          />
        </div>
        <div className="setting-row">
          <div>
            <strong>Start page scratchpad</strong>
            <p>Keep an auto-saved quick note area directly on new tabs.</p>
          </div>
          <MiniSwitch
            label="Start page scratchpad"
            checked={prefs.showStartScratchpad}
            onChange={showStartScratchpad => updatePrefs({ showStartScratchpad })}
          />
        </div>
      </section>

      <section className="settings-section">
        <h2>Clipboard snippet shelf</h2>
        <p className="sc-desc">
          Save commands, URLs, or code snippets locally for instant one-click copying (up to 50 items).
        </p>
        <input
          className="sc-snippet-search"
          aria-label="Filter snippets"
          placeholder="Filter saved snippets..."
          value={snippetSearch}
          onChange={e => setSnippetSearch(e.target.value)}
        />
        <form className="sc-snippet-form" onSubmit={addSnippet}>
          <input
            aria-label="Snippet title"
            placeholder="Title (e.g. Run build)"
            maxLength={60}
            value={snippetTitle}
            onChange={e => setSnippetTitle(e.target.value)}
          />
          <textarea
            aria-label="Snippet content"
            placeholder="Command, text, or code..."
            maxLength={4000}
            value={snippetContent}
            onChange={e => setSnippetContent(e.target.value)}
          />
          <button type="submit" className="primary">Save snippet</button>
        </form>
        <div className="sc-table-list">
          {visibleSnippets.map(snippet => (
            <div className="sc-list-row" key={snippet.id}>
              <div>
                <strong>{snippet.title}</strong>
                <small className="sc-snippet-code">{snippet.content}</small>
              </div>
              <div className="sc-btn-row">
                <button type="button" onClick={() => void copySnippet(snippet)}>Copy</button>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({ snippets: prefs.snippets.filter(item => item.id !== snippet.id) })
                  }
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!visibleSnippets.length && (
            <p className="sc-empty-nav">No saved snippets yet.</p>
          )}
        </div>
      </section>
    </>
  );
}
