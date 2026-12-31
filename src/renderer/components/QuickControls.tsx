import type { Panel, Snapshot } from '../../shared/types';
import type { Settings } from '../../shared/schema';
import { send } from '../store';
import { Icon } from './Controls';
import { useBrowserPrefs } from '../features/settings/browserPrefs';

export function QuickControls({
  state,
  onClose,
  openPanel,
}: {
  state: Snapshot;
  onClose: () => void;
  openPanel: (panel: Panel) => void;
}) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  const patch = (value: Partial<Settings>) => void send({ type: 'settings-patch', value });
  const workspace = state.workspaces.find(w => w.id === state.activeWorkspaceId);

  return (
    <div className="qc-popover" role="dialog" aria-label="Quick controls">
      <div className="qc-header">
        <strong>Quick controls</strong>
        <button type="button" className="qc-close" aria-label="Close quick controls" onClick={onClose}>
          <Icon name="close" size={14} />
        </button>
      </div>

      <div className="qc-section">
        <span className="qc-label">Theme</span>
        <div className="qc-segmented">
          {(['dark', 'light', 'system'] as const).map(theme => (
            <button
              key={theme}
              type="button"
              aria-pressed={state.settings.theme === theme}
              className={state.settings.theme === theme ? 'active' : ''}
              onClick={() => patch({ theme })}
            >
              {theme[0].toUpperCase() + theme.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="qc-section">
        <span className="qc-label">Tracking protection</span>
        <div className="qc-segmented">
          {(['off', 'standard', 'strict'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              aria-pressed={state.settings.protection === mode}
              className={state.settings.protection === mode ? 'active' : ''}
              onClick={() => patch({ protection: mode })}
            >
              {mode[0].toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="qc-toggles">
        <button
          type="button"
          className={state.settings.tabLayout === 'vertical' ? 'active' : ''}
          onClick={() =>
            patch({ tabLayout: state.settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical' })
          }
        >
          <span>Vertical tabs</span>
          <small>{state.settings.tabLayout === 'vertical' ? 'On' : 'Off'}</small>
        </button>
        <button
          type="button"
          className={prefs.showBookmarksBar ? 'active' : ''}
          onClick={() => updatePrefs({ showBookmarksBar: !prefs.showBookmarksBar })}
        >
          <span>Bookmarks bar</span>
          <small>{prefs.showBookmarksBar ? 'Shown' : 'Hidden'}</small>
        </button>
        <button
          type="button"
          className={state.settings.density === 'compact' ? 'active' : ''}
          onClick={() =>
            patch({ density: state.settings.density === 'compact' ? 'comfortable' : 'compact' })
          }
        >
          <span>Compact density</span>
          <small>{state.settings.density === 'compact' ? 'On' : 'Off'}</small>
        </button>
        <button
          type="button"
          className={workspace?.split.mode !== 'off' ? 'active' : ''}
          onClick={() => {
            void send({ type: 'split-set', mode: workspace?.split.mode === 'off' ? 'columns' : 'off' });
            onClose();
          }}
        >
          <span>Split view</span>
          <small>{workspace?.split.mode !== 'off' ? 'On' : 'Off'}</small>
        </button>
        <button
          type="button"
          className={prefs.zenMode ? 'active' : ''}
          onClick={() => updatePrefs({ zenMode: !prefs.zenMode })}
        >
          <span>Zen mode</span>
          <small>{prefs.zenMode ? 'On' : 'Off'}</small>
        </button>
        <button
          type="button"
          className={prefs.showStatusBar ? 'active' : ''}
          onClick={() => updatePrefs({ showStatusBar: !prefs.showStatusBar })}
        >
          <span>Status strip</span>
          <small>{prefs.showStatusBar ? 'Shown' : 'Hidden'}</small>
        </button>
      </div>

      <div className="qc-section">
        <span className="qc-label">Page zoom</span>
        <div className="qc-zoom-row">
          <button type="button" aria-label="Zoom out" onClick={() => void send({ type: 'zoom', delta: -0.1 })}>−</button>
          <button type="button" aria-label="Reset zoom" onClick={() => void send({ type: 'zoom', delta: 0 })}>
            {Math.round((state.tabs.find(t => t.id === state.activeId)?.zoom ?? 1) * 100)}%
          </button>
          <button type="button" aria-label="Zoom in" onClick={() => void send({ type: 'zoom', delta: 0.1 })}>+</button>
        </div>
      </div>

      <div className="qc-links">
        <button type="button" onClick={() => { openPanel('bookmarks'); onClose(); }}>
          Bookmarks
        </button>
        <button type="button" onClick={() => { openPanel('history'); onClose(); }}>
          History
        </button>
        <button type="button" onClick={() => { openPanel('downloads'); onClose(); }}>
          Downloads
        </button>
        <button type="button" onClick={() => { openPanel('palette'); onClose(); }}>
          Commands (Ctrl+K)
        </button>
        <button type="button" onClick={() => { void send({ type: 'private-window' }); onClose(); }}>
          New private window
        </button>
        <button type="button" onClick={() => { void send({ type: 'print' }); onClose(); }}>
          Print page (Ctrl+P)
        </button>
        <button type="button" onClick={() => { openPanel('settings'); onClose(); }}>
          Settings
        </button>
      </div>
    </div>
  );
}
