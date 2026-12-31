import type { Panel, Snapshot } from '../../shared/types';
import { Icon, SiteMark } from './Controls';
import { updateBrowserPrefs } from '../features/settings/browserPrefs';

export function BookmarksBar({
  state,
  navigate,
  openPanel,
}: {
  state: Snapshot;
  navigate: (url: string) => void;
  openPanel: (panel: Panel) => void;
}) {
  const items = state.bookmarks.length
    ? state.bookmarks.slice(0, 10).map(b => ({ key: b.id, title: b.title, url: b.url }))
    : state.settings.quickLinks.slice(0, 8).map((q, i) => ({ key: `${q.url}-${i}`, title: q.name, url: q.url }));

  return (
    <nav className="bookmarks-bar" aria-label="Bookmarks toolbar">
      <div className="bookmarks-bar-items">
        {items.map(item => (
          <button
            key={item.key}
            type="button"
            className="bookmarks-bar-item"
            title={item.url}
            onClick={() => navigate(item.url)}
          >
            <SiteMark url={item.url} />
            <span>{item.title}</span>
          </button>
        ))}
      </div>
      <div className="bookmarks-bar-actions">
        <button
          type="button"
          className="bookmarks-bar-more"
          onClick={() => openPanel('bookmarks')}
        >
          <Icon name="star" size={12} />
          <span>All bookmarks</span>
        </button>
        <button
          type="button"
          className="bar-close-btn"
          aria-label="Hide bookmarks bar"
          title="Hide bookmarks bar"
          onClick={() => updateBrowserPrefs({ showBookmarksBar: false })}
        >
          <Icon name="close" size={13} />
        </button>
      </div>
    </nav>
  );
}
