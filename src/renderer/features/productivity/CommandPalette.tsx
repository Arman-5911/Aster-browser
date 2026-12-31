import { useMemo, useState } from 'react';
import type { Snapshot } from '../../../shared/types';
import type { Command } from '../../../shared/schema';
import { WORKSPACE_PRESETS, type WorkspacePreset } from '../../../shared/presets';
import { displayDomain } from '../../../shared/format';
import { send } from '../../store';
import { IconButton } from '../../components/Controls';
import { resolveCustomSearchInput, useBrowserPrefs } from '../settings/browserPrefs';

interface PaletteEntry {
  key: string;
  group: string;
  label: string;
  meta?: string;
  run: () => Promise<void> | void;
}

export function CommandPalette({ state }: { state: Snapshot }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [prefs, updatePrefs] = useBrowserPrefs();

  const applyPreset = async (preset: WorkspacePreset) => {
    await send({ type: 'panel', value: 'none' });
    if (preset.id === 'custom') {
      updatePrefs({ activePresetId: 'custom' });
      return;
    }
    const ok = await send({
      type: 'settings-patch',
      value: { ...preset.settings, studio: { ...state.settings.studio, ...preset.studio } },
    });
    if (ok) {
      updatePrefs({
        activePresetId: preset.id,
        ...(preset.prefs?.showBookmarksBar !== undefined
          ? { showBookmarksBar: preset.prefs.showBookmarksBar }
          : {}),
      });
    }
  };

  const runCommand = async (command: Command) => {
    await send({ type: 'panel', value: 'none' });
    await send(command);
  };

  const entries = useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      { key: 'act-new-tab', group: 'Action', label: 'New tab', meta: 'Ctrl+T', run: () => runCommand({ type: 'new-tab' }) },
      { key: 'act-private', group: 'Action', label: 'New private container', run: () => runCommand({ type: 'private-window' }) },
      { key: 'act-restore', group: 'Action', label: 'Restore closed tab', meta: 'Ctrl+Shift+T', run: () => runCommand({ type: 'restore-tab' }) },
      { key: 'act-split', group: 'Action', label: 'Toggle split view', meta: 'Ctrl+Shift+S', run: () => runCommand({ type: 'split-set', mode: state.workspaces.find(w => w.id === state.activeWorkspaceId)?.split.mode === 'off' ? 'columns' : 'off' }) },
      { key: 'act-dev', group: 'Developer', label: 'Open Developer Control Center', meta: 'API · JSON · CSS · HTTP', run: () => runCommand({ type: 'panel', value: 'developer' }) },
      { key: 'act-devtools', group: 'Developer', label: 'Inspect with DevTools', meta: 'F12', run: () => runCommand({ type: 'devtools' }) },
      { key: 'act-settings', group: 'Panel', label: 'Settings & control center', run: () => runCommand({ type: 'panel', value: 'settings' }) },
      { key: 'act-studio', group: 'Panel', label: 'Theme Studio', run: () => runCommand({ type: 'panel', value: 'studio' }) },
      { key: 'act-privacy', group: 'Panel', label: 'Privacy & permissions', run: () => runCommand({ type: 'panel', value: 'privacy' }) },
      { key: 'act-vault', group: 'Panel', label: 'Password vault', run: () => runCommand({ type: 'panel', value: 'vault' }) },
      { key: 'act-vault-lock', group: 'Action', label: 'Lock password vault', run: () => runCommand({ type: 'vault-lock' }) },
      { key: 'act-extensions', group: 'Panel', label: 'Extensions', run: () => runCommand({ type: 'panel', value: 'extensions' }) },
      { key: 'act-perf', group: 'Panel', label: 'Performance monitor', run: () => runCommand({ type: 'panel', value: 'performance' }) },
      { key: 'act-ai', group: 'Learning', label: 'AI assistant', run: () => runCommand({ type: 'panel', value: 'ai' }) },
      { key: 'act-research', group: 'Learning', label: 'Research mode', run: () => runCommand({ type: 'panel', value: 'research' }) },
      { key: 'act-study', group: 'Learning', label: 'Study mode', run: () => runCommand({ type: 'panel', value: 'study' }) },
      { key: 'act-notes', group: 'Panel', label: 'Notes', run: () => runCommand({ type: 'panel', value: 'notes' }) },
      { key: 'act-reading', group: 'Panel', label: 'Reading list', run: () => runCommand({ type: 'panel', value: 'reading' }) },
      { key: 'act-reader', group: 'Panel', label: 'Reading mode', meta: 'F9', run: () => runCommand({ type: 'panel', value: 'reader' }) },
      { key: 'act-reading-add', group: 'Action', label: 'Save current page to reading list', run: () => runCommand({ type: 'reading-add' }) },
      { key: 'act-bm-bar', group: 'Action', label: prefs.showBookmarksBar ? 'Hide bookmarks toolbar' : 'Show bookmarks toolbar', run: async () => { updatePrefs({ showBookmarksBar: !prefs.showBookmarksBar }); await send({ type: 'panel', value: 'none' }); } },
      { key: 'act-theme-toggle', group: 'Action', label: `Switch to ${state.settings.theme === 'dark' ? 'light' : 'dark'} theme`, run: () => runCommand({ type: 'settings-patch', value: { theme: state.settings.theme === 'dark' ? 'light' : 'dark' } }) },
      { key: 'act-tab-layout', group: 'Action', label: `Switch to ${state.settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical'} tabs`, run: () => runCommand({ type: 'settings-patch', value: { tabLayout: state.settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical' } }) },
      { key: 'act-bookmarks', group: 'Panel', label: 'Bookmarks', run: () => runCommand({ type: 'panel', value: 'bookmarks' }) },
      { key: 'act-history', group: 'Panel', label: 'History', run: () => runCommand({ type: 'panel', value: 'history' }) },
      { key: 'act-downloads', group: 'Panel', label: 'Downloads', run: () => runCommand({ type: 'panel', value: 'downloads' }) },
      { key: 'act-organize', group: 'Panel', label: 'Workspaces & groups', run: () => runCommand({ type: 'panel', value: 'organize' }) },
      { key: 'act-sessions', group: 'Panel', label: 'Saved sessions', run: () => runCommand({ type: 'panel', value: 'sessions' }) },
    ];

    for (const preset of WORKSPACE_PRESETS.filter(p => p.id !== 'custom')) {
      actions.push({
        key: `preset-${preset.id}`,
        group: 'Preset',
        label: `Apply ${preset.name}`,
        meta: preset.highlights.slice(0, 2).join(' · '),
        run: () => applyPreset(preset),
      });
    }

    for (const tab of state.tabs) {
      actions.push({
        key: `tab-${tab.id}`,
        group: 'Tab',
        label: tab.title,
        meta: tab.url === 'aster://newtab' ? 'New Tab' : displayDomain(tab.url),
        run: () => runCommand({ type: 'select-tab', id: tab.id }),
      });
    }

    for (const ws of state.workspaces) {
      actions.push({
        key: `ws-${ws.id}`,
        group: 'Workspace',
        label: ws.name,
        meta: `${ws.tabCount} tabs`,
        run: () => runCommand({ type: 'workspace-switch', id: ws.id }),
      });
    }

    for (const bm of state.bookmarks.slice(0, 60)) {
      actions.push({
        key: `bm-${bm.id}`,
        group: 'Bookmark',
        label: bm.title,
        meta: displayDomain(bm.url),
        run: () => runCommand({ type: 'navigate', input: bm.url }),
      });
    }

    for (const h of state.history.slice(0, 40)) {
      actions.push({
        key: `hist-${h.id}`,
        group: 'History',
        label: h.title,
        meta: displayDomain(h.url),
        run: () => runCommand({ type: 'navigate', input: h.url }),
      });
    }

    return actions;
  }, [state, prefs.showBookmarksBar]);

  const trimmed = query.trim();
  const q = trimmed.toLowerCase();
  const results = useMemo(() => {
    const filtered = entries
      .filter(item => !q || `${item.group} ${item.label} ${item.meta ?? ''}`.toLowerCase().includes(q))
      .slice(0, 28);
    if (trimmed) {
      const customUrl = resolveCustomSearchInput(trimmed, prefs.customSearchEngines);
      if (customUrl) {
        filtered.unshift({
          key: 'custom-search',
          group: 'Search',
          label: `Search: ${trimmed}`,
          meta: displayDomain(customUrl),
          run: () => runCommand({ type: 'navigate', input: customUrl }),
        });
      }
      filtered.push({
        key: 'nav-query',
        group: 'Open',
        label: trimmed,
        meta: 'Navigate or search',
        run: () => runCommand({ type: 'navigate', input: trimmed }),
      });
    }
    return filtered;
  }, [entries, q, trimmed, prefs.customSearchEngines]);

  const index = Math.min(selected, Math.max(0, results.length - 1));

  return (
    <div className="command-palette">
      <div className="cp-head">
        <div>
          <h1>Command palette</h1>
          <p className="page-subtitle">
            Jump to tabs, workspaces, bookmarks, presets, developer tools, or run @mdn / @gh / @npm searches.
          </p>
        </div>
        <IconButton
          icon="close"
          label="Close command palette"
          onClick={() => void send({ type: 'panel', value: 'none' })}
        />
      </div>
      <div className="cp-search-wrap">
        <input
          autoFocus
          aria-label="Command search"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-results"
          aria-activedescendant={`command-${index}`}
          value={query}
          placeholder="Type a command, URL, tab, or @mdn query..."
          onChange={e => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!results.length) return;
              setSelected((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
            }
            if (e.key === 'Enter' && results[index]) {
              e.preventDefault();
              void results[index].run();
            }
          }}
        />
        {query && (
          <IconButton
            type="button"
            icon="close"
            label="Clear command search"
            className="cp-clear-btn"
            onClick={() => {
              setQuery('');
              setSelected(0);
            }}
          />
        )}
      </div>
      <div id="command-results" role="listbox">
        {results.map((item, i) => (
          <button
            id={`command-${i}`}
            role="option"
            aria-selected={index === i}
            key={item.key}
            className="cp-row"
            onMouseEnter={() => setSelected(i)}
            onClick={() => void item.run()}
          >
            <span className="cp-row-main">
              <strong>{item.label}</strong>
              {item.meta && <small>{item.meta}</small>}
            </span>
            <span className="cp-row-group">{item.group}</span>
          </button>
        ))}
        {!results.length && <p className="sc-empty-nav">No matching commands.</p>}
      </div>
    </div>
  );
}
