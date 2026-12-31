import type { Panel, Snapshot, Tab } from '../../shared/types';
import { send } from '../store';
import { Icon } from './Controls';
import { useBrowserPrefs } from '../features/settings/browserPrefs';

export function StatusStrip({
  state,
  tab,
  openPanel,
}: {
  state: Snapshot;
  tab: Tab;
  openPanel: (panel: Panel) => void;
}) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  if (!prefs.showStatusBar) return null;

  return (
    <footer className="status-strip" aria-label="Browser status bar">
      <div className="status-strip-group">
        <span>{state.workspaces.find(w => w.id === state.activeWorkspaceId)?.name ?? 'Workspace'}</span>
        <span aria-hidden="true">·</span>
        <span>{state.tabs.length} {state.tabs.length === 1 ? 'tab' : 'tabs'}</span>
        <span aria-hidden="true">·</span>
        <span>Protection: {state.settings.protection}</span>
        <span aria-hidden="true">·</span>
        <span className="status-strip-num">{Math.round(tab.zoom * 100)}%</span>
      </div>
      <div className="status-strip-group">
        <button
          type="button"
          className={prefs.zenMode ? 'active' : ''}
          onClick={() => updatePrefs({ zenMode: !prefs.zenMode })}
        >
          {prefs.zenMode ? 'Exit Zen' : 'Zen mode'}
        </button>
        <button
          type="button"
          onClick={() => void send({ type: 'zoom', delta: 0 })}
        >
          Reset zoom
        </button>
        <button
          type="button"
          onClick={() => openPanel('developer')}
        >
          Dev hub
        </button>
        <button
          type="button"
          onClick={() => openPanel('palette')}
        >
          Commands
        </button>
        <button
          type="button"
          className="bar-close-btn"
          aria-label="Hide status strip"
          title="Hide status strip"
          onClick={() => updatePrefs({ showStatusBar: false })}
        >
          <Icon name="close" size={12} />
        </button>
      </div>
    </footer>
  );
}
