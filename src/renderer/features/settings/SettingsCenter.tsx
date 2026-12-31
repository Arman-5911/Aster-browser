import { lazy, Suspense, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Snapshot } from '../../../shared/types';
import type { Settings } from '../../../shared/schema';
import {
  SHORTCUT_CATALOG,
  SIDEBAR_MODULES,
  WORKSPACE_PRESETS,
  detectShortcutConflicts,
  type WorkspacePreset,
} from '../../../shared/presets';
import { downloadTextFile } from '../../../shared/format';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { send } from '../../store';
import { Icon, type IconName } from '../../components/Controls';
import { StartSettings } from '../productivity/StartSettings';
import {
  resetBrowserPrefs,
  useBrowserPrefs,
  type CustomSearchEngine,
} from './browserPrefs';
import { SpecialFeaturesPanel } from './SpecialFeaturesPanel';
import './settings.css';

const ThemeStudio = lazy(() =>
  import('../appearance/ThemeStudio').then(m => ({ default: m.ThemeStudio })),
);

type CategoryId =
  | 'general'
  | 'appearance'
  | 'special'
  | 'behavior'
  | 'accessibility'
  | 'privacy'
  | 'performance'
  | 'downloads'
  | 'search'
  | 'developer'
  | 'ai'
  | 'workspaces'
  | 'shortcuts'
  | 'advanced';

interface CategoryMeta {
  id: CategoryId;
  label: string;
  icon: IconName;
  keywords: string;
}

const CATEGORIES: CategoryMeta[] = [
  { id: 'general', label: 'General', icon: 'home', keywords: 'startup homepage language date format bookmarks bar' },
  { id: 'appearance', label: 'Appearance', icon: 'sun', keywords: 'theme dark light system accent density tab style motion font radius studio' },
  { id: 'special', label: 'Special & customize', icon: 'star', keywords: 'custom color hex palette font scale radius zen mode clock focus timer pomodoro scratchpad snippet status bar' },
  { id: 'behavior', label: 'Browser behavior', icon: 'globe', keywords: 'tabs close restore history sleep links start page sidebar' },
  { id: 'accessibility', label: 'Accessibility', icon: 'check', keywords: 'contrast underline links focus rings zoom text size spellcheck reduced motion' },
  { id: 'privacy', label: 'Privacy & security', icon: 'shield', keywords: 'tracking protection strict cookies cache permissions vault https' },
  { id: 'performance', label: 'Performance', icon: 'maximize', keywords: 'memory sleep suspension cache hardware acceleration motion' },
  { id: 'downloads', label: 'Downloads', icon: 'download', keywords: 'folder save prompt notifications location' },
  { id: 'search', label: 'Search engines', icon: 'search', keywords: 'duckduckgo google bing custom shortcut mdn github npm' },
  { id: 'developer', label: 'Developer', icon: 'external', keywords: 'devtools api inspector localhost responsive font wrap experimental' },
  { id: 'ai', label: 'AI settings', icon: 'globe', keywords: 'assistant provider compatibility model privacy' },
  { id: 'workspaces', label: 'Workspaces & presets', icon: 'folder', keywords: 'preset developer minimal productivity research privacy compact sidebar modules' },
  { id: 'shortcuts', label: 'Keyboard shortcuts', icon: 'copy', keywords: 'keys bindings conflict reset ctrl alt' },
  { id: 'advanced', label: 'Advanced', icon: 'settings', keywords: 'export import config diagnostics reset about version database' },
];

function Switch({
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

export function SettingsCenter({
  state,
  notify,
  clear,
}: {
  state: Snapshot;
  notify: (message: string) => void;
  clear: (kind: 'clear-history' | 'clear-cookies') => void;
}) {
  const settings = state.settings;
  const [prefs, updatePrefs] = useBrowserPrefs();
  const [category, setCategory] = useState<CategoryId>('general');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 140);
  const [homeDraft, setHomeDraft] = useState(settings.home);
  const [engineDraft, setEngineDraft] = useState({ name: '', shortcut: '', urlTemplate: '' });
  const [engineError, setEngineError] = useState('');
  const [resetConfirm, setResetConfirm] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const patchSettings = async (patch: Partial<Settings>, message = 'Preferences saved') => {
    const ok = await send({ type: 'settings-patch', value: patch });
    if (ok) notify(message);
  };

  const applyPreset = async (preset: WorkspacePreset) => {
    if (preset.id === 'custom') {
      updatePrefs({ activePresetId: 'custom' });
      notify('Custom preset active');
      return;
    }
    const ok = await send({
      type: 'settings-patch',
      value: {
        ...preset.settings,
        studio: { ...settings.studio, ...preset.studio },
      },
    });
    if (ok) {
      updatePrefs({
        activePresetId: preset.id,
        ...(preset.prefs?.showBookmarksBar !== undefined
          ? { showBookmarksBar: preset.prefs.showBookmarksBar }
          : {}),
      });
      notify(`${preset.name} applied`);
    }
  };

  const visibleCategories = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.filter(c => `${c.label} ${c.keywords}`.toLowerCase().includes(q));
  }, [debouncedSearch]);

  const activeCategory: CategoryId = visibleCategories.some(c => c.id === category)
    ? category
    : (visibleCategories[0]?.id ?? 'general');

  const conflicts = useMemo(
    () => detectShortcutConflicts(prefs.customShortcuts),
    [prefs.customShortcuts],
  );

  const addCustomEngine = (e: FormEvent) => {
    e.preventDefault();
    const name = engineDraft.name.trim();
    const rawShortcut = engineDraft.shortcut.trim().toLowerCase();
    const shortcut = rawShortcut.startsWith('@') ? rawShortcut : `@${rawShortcut}`;
    const urlTemplate = engineDraft.urlTemplate.trim();
    if (!name || shortcut.length < 2) {
      setEngineError('Enter a name and @shortcut.');
      return;
    }
    if (!urlTemplate.includes('%s')) {
      setEngineError('URL template must include %s where your search term goes.');
      return;
    }
    try {
      const test = new URL(urlTemplate.replace('%s', 'test'));
      if (!['http:', 'https:'].includes(test.protocol)) throw new Error();
    } catch {
      setEngineError('Use a valid HTTP or HTTPS URL template.');
      return;
    }
    const next: CustomSearchEngine[] = [
      ...prefs.customSearchEngines.filter(item => item.shortcut.toLowerCase() !== shortcut),
      { id: crypto.randomUUID(), name, shortcut, urlTemplate },
    ];
    updatePrefs({ customSearchEngines: next });
    setEngineDraft({ name: '', shortcut: '', urlTemplate: '' });
    setEngineError('');
    notify(`Added ${name} (${shortcut})`);
  };

  const exportConfig = () => {
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings,
        prefs,
      },
      null,
      2,
    );
    downloadTextFile('aster-config.json', payload, 'application/json');
    notify('Configuration exported');
  };

  const importConfig = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 256_000) throw new Error('Config file is too large.');
      const parsed = JSON.parse(await file.text()) as { settings?: Partial<Settings>; prefs?: Record<string, unknown> };
      if (parsed.settings) {
        const ok = await send({ type: 'settings-patch', value: parsed.settings });
        if (!ok) return;
      }
      if (parsed.prefs && typeof parsed.prefs === 'object') {
        updatePrefs(parsed.prefs);
      }
      notify('Configuration imported');
    } catch {
      notify('Invalid Aster configuration file');
    }
  };

  const toggleSidebarModule = (id: (typeof SIDEBAR_MODULES)[number]['id']) => {
    const hidden = prefs.hiddenSidebarModules.includes(id)
      ? prefs.hiddenSidebarModules.filter(item => item !== id)
      : [...prefs.hiddenSidebarModules, id];
    updatePrefs({ hiddenSidebarModules: hidden });
  };

  const togglePinnedModule = (id: (typeof SIDEBAR_MODULES)[number]['id']) => {
    const pinned = prefs.pinnedSidebarModules.includes(id)
      ? prefs.pinnedSidebarModules.filter(item => item !== id)
      : [...prefs.pinnedSidebarModules, id];
    updatePrefs({ pinnedSidebarModules: pinned });
  };

  const moveSidebarModule = (id: (typeof SIDEBAR_MODULES)[number]['id'], delta: -1 | 1) => {
    const order = [...prefs.sidebarModuleOrder];
    const idx = order.indexOf(id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    updatePrefs({ sidebarModuleOrder: order });
  };

  const resetAll = async () => {
    setResetConfirm(false);
    resetBrowserPrefs();
    await patchSettings(
      {
        theme: 'dark',
        accent: 'slate',
        density: 'comfortable',
        searchEngine: 'duckduckgo',
        home: 'aster://newtab',
        tabLayout: 'horizontal',
        tabStyle: 'soft',
        tabClose: 'always',
        motion: 'calm',
        autoSleep: false,
        recordHistory: true,
        showBookmarks: true,
        showRecent: true,
        protection: 'standard',
      },
      'Settings reset to defaults',
    );
  };

  return (
    <div className="sc-shell">
      <div className="sc-header">
        <div>
          <h1>Settings & control center</h1>
          <p className="page-subtitle">
            Configure appearance, accessibility, privacy, search engines, shortcuts, and developer preferences in one place.
          </p>
        </div>
      </div>

      <label className="filter-input sc-search">
        <Icon name="search" size={16} />
        <input
          aria-label="Search settings"
          placeholder="Search settings, shortcuts, privacy, developer..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <button type="button" className="input-clear-btn" aria-label="Clear settings search" onClick={() => setSearch('')}>
            <Icon name="close" size={14} />
          </button>
        )}
      </label>

      <div className="sc-layout">
        <nav className="sc-nav" aria-label="Settings categories">
          {visibleCategories.map(item => (
            <button
              key={item.id}
              type="button"
              className={activeCategory === item.id ? 'active' : ''}
              aria-current={activeCategory === item.id ? 'page' : undefined}
              onClick={() => setCategory(item.id)}
            >
              <Icon name={item.icon} size={15} />
              <span>{item.label}</span>
            </button>
          ))}
          {!visibleCategories.length && (
            <p className="sc-empty-nav">No matching categories.</p>
          )}
        </nav>

        <div className="sc-body">
          {activeCategory === 'general' && (
            <section className="settings-section">
              <h2>General</h2>
              <div className="setting-row">
                <div>
                  <strong>Home page</strong>
                  <p>Address opened when clicking Home. Use aster://newtab or an HTTP/HTTPS URL.</p>
                </div>
                <form
                  className="home-setting"
                  onSubmit={e => {
                    e.preventDefault();
                    void patchSettings({ home: homeDraft });
                  }}
                >
                  <input
                    aria-label="Home page"
                    value={homeDraft}
                    onChange={e => setHomeDraft(e.target.value)}
                  />
                  <button type="submit">Save</button>
                </form>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Restore previous session on startup</strong>
                  <p>Reopen workspaces and tabs when launching Aster again.</p>
                </div>
                <Switch
                  label="Restore previous session on startup"
                  checked={settings.restoreOnStartup}
                  onChange={restoreOnStartup => void patchSettings({ restoreOnStartup })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Show bookmarks toolbar</strong>
                  <p>Pin a slim horizontal bar of saved bookmarks right beneath the address toolbar.</p>
                </div>
                <Switch
                  label="Show bookmarks toolbar"
                  checked={prefs.showBookmarksBar}
                  onChange={showBookmarksBar => {
                    updatePrefs({ showBookmarksBar });
                    notify(showBookmarksBar ? 'Bookmarks toolbar shown' : 'Bookmarks toolbar hidden');
                  }}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Bookmarks on new tabs</strong>
                  <p>Display saved bookmarks on the start page.</p>
                </div>
                <Switch
                  label="Bookmarks on new tabs"
                  checked={settings.showBookmarks}
                  onChange={showBookmarks => void patchSettings({ showBookmarks })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Interface language</strong>
                  <p>Preferred UI language preference stored locally.</p>
                </div>
                <select
                  aria-label="Interface language"
                  value={prefs.language}
                  onChange={e => {
                    updatePrefs({ language: e.target.value });
                    notify('Language preference saved');
                  }}
                >
                  <option>English (US)</option>
                  <option>English (UK)</option>
                  <option>Hindi</option>
                  <option>German</option>
                  <option>French</option>
                  <option>Japanese</option>
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Date and time format</strong>
                  <p>Used for timestamps inside history, downloads, and developer tables.</p>
                </div>
                <select
                  aria-label="Date format"
                  value={prefs.dateFormat}
                  onChange={e => {
                    updatePrefs({ dateFormat: e.target.value as typeof prefs.dateFormat });
                    notify('Date format saved');
                  }}
                >
                  <option value="system">System default</option>
                  <option value="iso">ISO 8601 (YYYY-MM-DD)</option>
                  <option value="us">US (MM/DD/YYYY)</option>
                  <option value="eu">European (DD/MM/YYYY)</option>
                </select>
              </div>
            </section>
          )}

          {activeCategory === 'appearance' && (
            <>
              <section className="settings-section">
                <h2>Appearance</h2>
                <div className="setting-row">
                  <div>
                    <strong>Color theme</strong>
                    <p>Switch between deep graphite dark, crisp light, or follow your OS.</p>
                  </div>
                  <div className="segmented">
                    {(['dark', 'light', 'system'] as const).map(theme => (
                      <button
                        key={theme}
                        type="button"
                        aria-pressed={settings.theme === theme}
                        className={settings.theme === theme ? 'chosen' : ''}
                        onClick={() => void patchSettings({ theme })}
                      >
                        <Icon name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'globe'} size={14} />
                        {theme[0].toUpperCase() + theme.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Accent color</strong>
                    <p>Applied sparingly to primary actions, active tabs, and focus rings.</p>
                  </div>
                  <div className="color-options">
                    {(['slate', 'forest', 'clay'] as const).map(accent => (
                      <button
                        key={accent}
                        type="button"
                        className={`swatch ${accent}`}
                        aria-label={`${accent} accent`}
                        aria-pressed={settings.accent === accent}
                        onClick={() => void patchSettings({ accent })}
                      >
                        {settings.accent === accent && <Icon name="check" size={14} />}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Interface density</strong>
                    <p>Tighten row heights and control padding for high-density workflows.</p>
                  </div>
                  <select
                    aria-label="Interface density"
                    value={settings.density}
                    onChange={e => void patchSettings({ density: e.target.value as Settings['density'] })}
                  >
                    <option value="comfortable">Comfortable</option>
                    <option value="compact">Compact</option>
                  </select>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Tab placement</strong>
                    <p>Use classic horizontal top tabs or a vertical workspace sidebar.</p>
                  </div>
                  <select
                    aria-label="Tab placement"
                    value={settings.tabLayout}
                    onChange={e => void patchSettings({ tabLayout: e.target.value as Settings['tabLayout'] })}
                  >
                    <option value="horizontal">Horizontal top strip</option>
                    <option value="vertical">Vertical sidebar</option>
                  </select>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Animation preference</strong>
                    <p>System reduced-motion preferences always take priority.</p>
                  </div>
                  <select
                    aria-label="Animation preference"
                    value={settings.motion}
                    onChange={e => void patchSettings({ motion: e.target.value as Settings['motion'] })}
                  >
                    <option value="off">Off</option>
                    <option value="calm">Balanced</option>
                    <option value="expressive">Smooth</option>
                  </select>
                </div>
              </section>
              <Suspense fallback={<div className="panel-loading">Loading customization controls…</div>}>
                <ThemeStudio settings={settings} />
              </Suspense>
            </>
          )}

          {activeCategory === 'special' && <SpecialFeaturesPanel notify={notify} />}

          {activeCategory === 'behavior' && (
            <>
              <section className="settings-section">
                <h2>Browser behavior</h2>
                <div className="setting-row">
                  <div>
                    <strong>Remember browsing history</strong>
                    <p>Save visited URLs locally per workspace. Turning off keeps existing entries.</p>
                  </div>
                  <Switch
                    label="Remember browsing history"
                    checked={settings.recordHistory}
                    onChange={recordHistory => void patchSettings({ recordHistory })}
                  />
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Recent visits on start page</strong>
                    <p>Show your latest three visited sites on new tabs.</p>
                  </div>
                  <Switch
                    label="Recent visits on start page"
                    checked={settings.showRecent}
                    onChange={showRecent => void patchSettings({ showRecent })}
                  />
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Tab close button visibility</strong>
                    <p>Show the close icon on every tab or only when hovering.</p>
                  </div>
                  <select
                    aria-label="Tab close visibility"
                    value={settings.tabClose}
                    onChange={e => void patchSettings({ tabClose: e.target.value as Settings['tabClose'] })}
                  >
                    <option value="always">Always visible</option>
                    <option value="hover">On hover</option>
                  </select>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Tab sidebar visible by default</strong>
                    <p>Keep the workspace sidebar open alongside browser pages.</p>
                  </div>
                  <Switch
                    label="Tab sidebar visible"
                    checked={settings.sidebarVisible}
                    onChange={sidebarVisible => void patchSettings({ sidebarVisible })}
                  />
                </div>
              </section>
              <StartSettings settings={settings} />
            </>
          )}

          {activeCategory === 'accessibility' && (
            <section className="settings-section">
              <h2>Accessibility</h2>
              <div className="setting-row">
                <div>
                  <strong>Interface text size</strong>
                  <p>Scale labels, menus, and settings text comfortably without zooming websites.</p>
                </div>
                <select
                  aria-label="Interface text size"
                  value={prefs.uiScale}
                  onChange={e => updatePrefs({ uiScale: Number(e.target.value) })}
                >
                  <option value={95}>Small (95%)</option>
                  <option value={100}>Default (100%)</option>
                  <option value={105}>Medium (105%)</option>
                  <option value={110}>Large (110%)</option>
                  <option value={115}>Extra large (115%)</option>
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>High contrast borders</strong>
                  <p>Increase border and divider contrast across panels and toolbars.</p>
                </div>
                <Switch
                  label="High contrast borders"
                  checked={prefs.highContrast}
                  onChange={highContrast => updatePrefs({ highContrast })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Underline links</strong>
                  <p>Always underline clickable text links for easier scanning.</p>
                </div>
                <Switch
                  label="Underline links"
                  checked={prefs.underlineLinks}
                  onChange={underlineLinks => updatePrefs({ underlineLinks })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Strong keyboard focus rings</strong>
                  <p>Highlight the focused control with a bold accent outline when navigating by keyboard.</p>
                </div>
                <Switch
                  label="Strong keyboard focus rings"
                  checked={prefs.strongFocusRings}
                  onChange={strongFocusRings => updatePrefs({ strongFocusRings })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Spell check in input fields</strong>
                  <p>Enable browser spell checking while typing in notes, search boxes, and editors.</p>
                </div>
                <Switch
                  label="Spell check in input fields"
                  checked={prefs.spellcheckEnabled}
                  onChange={spellcheckEnabled => updatePrefs({ spellcheckEnabled })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Reduce interface animations</strong>
                  <p>Minimize transitions and movement across tabs and panels.</p>
                </div>
                <Switch
                  label="Reduce interface animations"
                  checked={settings.motion === 'off'}
                  onChange={off => void patchSettings({ motion: off ? 'off' : 'calm' })}
                />
              </div>
            </section>
          )}

          {activeCategory === 'privacy' && (
            <section className="settings-section">
              <h2>Privacy & security</h2>
              <div className="setting-row">
                <div>
                  <strong>Tracking & ad protection</strong>
                  <p>Standard blocks ads/trackers and includes player protection. Strict adds third-party cookie header filtering.</p>
                </div>
                <div className="segmented">
                  {(['off', 'standard', 'strict'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={settings.protection === mode}
                      className={settings.protection === mode ? 'chosen' : ''}
                      onClick={() => void patchSettings({ protection: mode })}
                    >
                      {mode[0].toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Vault auto-lock timeout</strong>
                  <p>Automatically lock encrypted credentials after inactivity.</p>
                </div>
                <select
                  aria-label="Vault lock timeout"
                  value={settings.vaultLockMinutes}
                  onChange={e => void patchSettings({ vaultLockMinutes: Number(e.target.value) })}
                >
                  {[1, 5, 10, 15, 30].map(m => (
                    <option key={m} value={m}>{m} min</option>
                  ))}
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Sensitive clipboard auto-clear</strong>
                  <p>Clear copied vault passwords after a short delay (desktop app).</p>
                </div>
                <select
                  aria-label="Clipboard auto-clear"
                  value={settings.secretClipboardSeconds}
                  onChange={e => void patchSettings({ secretClipboardSeconds: Number(e.target.value) })}
                >
                  <option value={0}>Disabled</option>
                  <option value={15}>15 seconds</option>
                  <option value={30}>30 seconds</option>
                  <option value={60}>60 seconds</option>
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Site permissions & exceptions</strong>
                  <p>Control camera, microphone, location, clipboard, pop-ups, and per-site rules.</p>
                </div>
                <button type="button" onClick={() => void send({ type: 'panel', value: 'privacy' })}>
                  Open Privacy & permissions
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Delete browsing data</strong>
                  <p>Clear history, cookies, site data, or cached files for the current workspace.</p>
                </div>
                <button type="button" onClick={() => clear('clear-history')}>
                  Delete browsing data…
                </button>
              </div>
            </section>
          )}

          {activeCategory === 'performance' && (
            <section className="settings-section">
              <h2>Performance</h2>
              <div className="setting-row">
                <div>
                  <strong>Automatically sleep idle tabs</strong>
                  <p>Release memory held by inactive background tabs after a period of inactivity.</p>
                </div>
                <Switch
                  label="Automatically sleep idle tabs"
                  checked={settings.autoSleep}
                  onChange={autoSleep => void patchSettings({ autoSleep })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Idle suspension timer</strong>
                  <p>Minutes of inactivity before an eligible tab can sleep.</p>
                </div>
                <select
                  aria-label="Idle suspension timer"
                  value={settings.sleepMinutes}
                  disabled={!settings.autoSleep}
                  onChange={e => void patchSettings({ sleepMinutes: Number(e.target.value) })}
                >
                  {[5, 10, 15, 30, 60, 120].map(m => (
                    <option key={m} value={m}>{m} minutes</option>
                  ))}
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Clear cached website resources</strong>
                  <p>Reclaim disk space used by cached scripts, styles, and media.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void send({ type: 'clear-cache' }).then(ok => ok && notify('Cache cleared'))}
                >
                  Clear cache
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Process & memory monitor</strong>
                  <p>Inspect current memory usage, active tab count, and sleep controls.</p>
                </div>
                <button type="button" onClick={() => void send({ type: 'panel', value: 'performance' })}>
                  Open Performance monitor
                </button>
              </div>
            </section>
          )}

          {activeCategory === 'downloads' && (
            <section className="settings-section">
              <h2>Downloads</h2>
              <div className="setting-row">
                <div>
                  <strong>Default download destination</strong>
                  <p>Desktop builds save directly to your OS Downloads folder.</p>
                </div>
                <span className="sc-meta-text">{prefs.downloadFolderLabel}</span>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Ask where to save each file</strong>
                  <p>Prompt before starting a download (stored preference for desktop integration).</p>
                </div>
                <Switch
                  label="Ask where to save each file"
                  checked={prefs.askDownloadLocation}
                  onChange={askDownloadLocation => updatePrefs({ askDownloadLocation })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Download completion notifications</strong>
                  <p>Show a non-intrusive toast when a download finishes.</p>
                </div>
                <Switch
                  label="Download completion notifications"
                  checked={prefs.downloadNotifications}
                  onChange={downloadNotifications => updatePrefs({ downloadNotifications })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Manage saved files</strong>
                  <p>View completed, paused, or cancelled downloads for this workspace.</p>
                </div>
                <button type="button" onClick={() => void send({ type: 'panel', value: 'downloads' })}>
                  Open Downloads
                </button>
              </div>
            </section>
          )}

          {activeCategory === 'search' && (
            <section className="settings-section">
              <h2>Search engines</h2>
              <div className="setting-row">
                <div>
                  <strong>Default search provider</strong>
                  <p>Used whenever you type a search phrase in the address bar or new tab.</p>
                </div>
                <select
                  aria-label="Default search engine"
                  value={settings.searchEngine}
                  onChange={e => void patchSettings({ searchEngine: e.target.value as Settings['searchEngine'] })}
                >
                  <option value="duckduckgo">DuckDuckGo</option>
                  <option value="google">Google</option>
                  <option value="bing">Bing</option>
                </select>
              </div>
              <div className="sc-subsection">
                <h3>Custom search shortcuts</h3>
                <p className="sc-desc">
                  Type a shortcut followed by your query in the address bar, such as <code>@mdn grid</code> or <code>@npm zustand</code>.
                </p>
                <div className="sc-table-list">
                  {prefs.customSearchEngines.map(engine => (
                    <div className="sc-list-row" key={engine.id}>
                      <div>
                        <strong>{engine.name}</strong>
                        <small>{engine.shortcut} · {engine.urlTemplate}</small>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs({
                            customSearchEngines: prefs.customSearchEngines.filter(item => item.id !== engine.id),
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <form className="sc-inline-form" onSubmit={addCustomEngine}>
                  <input
                    aria-label="Search engine name"
                    placeholder="Name (e.g. Stack Overflow)"
                    value={engineDraft.name}
                    onChange={e => setEngineDraft({ ...engineDraft, name: e.target.value })}
                  />
                  <input
                    aria-label="Search shortcut"
                    placeholder="@so"
                    value={engineDraft.shortcut}
                    onChange={e => setEngineDraft({ ...engineDraft, shortcut: e.target.value })}
                  />
                  <input
                    aria-label="Search URL template"
                    placeholder="https://stackoverflow.com/search?q=%s"
                    value={engineDraft.urlTemplate}
                    onChange={e => setEngineDraft({ ...engineDraft, urlTemplate: e.target.value })}
                  />
                  <button type="submit" className="primary">Add</button>
                </form>
                {engineError && <p role="alert" className="dev-error">{engineError}</p>}
              </div>
            </section>
          )}

          {activeCategory === 'developer' && (
            <section className="settings-section">
              <h2>Developer settings</h2>
              <div className="setting-row">
                <div>
                  <strong>Developer Control Center</strong>
                  <p>API Inspector, HTTP client, JSON Studio, CSS contrast tools, Regex, JWT, and localhost launcher.</p>
                </div>
                <button type="button" onClick={() => void send({ type: 'panel', value: 'developer' })}>
                  Open Developer hub
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Code editor font size</strong>
                  <p>Applies to JSON, request body, and utility editors.</p>
                </div>
                <select
                  aria-label="Developer editor font size"
                  value={prefs.devEditorFontSize}
                  onChange={e => updatePrefs({ devEditorFontSize: Number(e.target.value) })}
                >
                  {[12, 13, 14, 15, 16].map(sz => (
                    <option key={sz} value={sz}>{sz}px</option>
                  ))}
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Wrap long lines in editors</strong>
                  <p>Avoid horizontal scrolling inside JSON and response preview areas.</p>
                </div>
                <Switch
                  label="Wrap long lines"
                  checked={prefs.devWrapLines}
                  onChange={devWrapLines => updatePrefs({ devWrapLines })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Experimental developer utilities</strong>
                  <p>Enable early diagnostics controls in local workspaces.</p>
                </div>
                <Switch
                  label="Experimental developer utilities"
                  checked={prefs.devExperimental}
                  onChange={devExperimental => updatePrefs({ devExperimental })}
                />
              </div>
            </section>
          )}

          {activeCategory === 'ai' && (
            <section className="settings-section">
              <h2>AI settings</h2>
              <div className="setting-row">
                <div>
                  <strong>AI site compatibility helpers</strong>
                  <p>Keep safe compatibility rules enabled for modern web applications.</p>
                </div>
                <Switch
                  label="AI site compatibility"
                  checked={settings.aiSiteCompatibility}
                  onChange={aiSiteCompatibility => void patchSettings({ aiSiteCompatibility })}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>Assistant, research & local models</strong>
                  <p>Configure your built-in server AI or connect a custom endpoint / local Ollama instance inside the AI workspace.</p>
                </div>
                <button type="button" onClick={() => void send({ type: 'panel', value: 'ai' })}>
                  Open AI assistant
                </button>
              </div>
            </section>
          )}

          {activeCategory === 'workspaces' && (
            <>
              <section className="settings-section">
                <h2>Functional workspace presets</h2>
                <p className="sc-desc">
                  Each preset reconfigures theme, layout, toolbar widgets, density, and privacy behavior together.
                </p>
                <div className="sc-preset-grid">
                  {WORKSPACE_PRESETS.map(preset => {
                    const active = prefs.activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`sc-preset-card ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => void applyPreset(preset)}
                      >
                        <div className="sc-preset-top">
                          <strong>{preset.name}</strong>
                          {active && <span className="sc-active-text">Active</span>}
                        </div>
                        <p>{preset.tagline}</p>
                        <small>{preset.highlights.join(' · ')}</small>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="settings-section">
                <h2>Sidebar modules</h2>
                <p className="sc-desc">Show, hide, pin, or reorder modules displayed in Aster’s internal navigation sidebar.</p>
                <div className="sc-table-list">
                  {prefs.sidebarModuleOrder.map((modId, index) => {
                    const def = SIDEBAR_MODULES.find(m => m.id === modId);
                    if (!def) return null;
                    const visible = !prefs.hiddenSidebarModules.includes(modId);
                    const pinned = prefs.pinnedSidebarModules.includes(modId);
                    return (
                      <div className="sc-list-row" key={modId}>
                        <div>
                          <strong>{def.label}</strong>
                          <small>{def.group}{def.desktopOnly ? ' · Desktop app' : ''}</small>
                        </div>
                        <div className="sc-btn-row">
                          <button type="button" disabled={index === 0} aria-label={`Move ${def.label} up`} onClick={() => moveSidebarModule(modId, -1)}>↑</button>
                          <button type="button" disabled={index === prefs.sidebarModuleOrder.length - 1} aria-label={`Move ${def.label} down`} onClick={() => moveSidebarModule(modId, 1)}>↓</button>
                          <button type="button" aria-pressed={pinned} onClick={() => togglePinnedModule(modId)}>{pinned ? 'Pinned' : 'Pin'}</button>
                          <Switch label={`Show ${def.label}`} checked={visible} onChange={() => toggleSidebarModule(modId)} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeCategory === 'shortcuts' && (
            <section className="settings-section">
              <div className="sc-row-heading">
                <div>
                  <h2>Keyboard shortcuts</h2>
                  <p className="sc-desc">Customize shortcut labels and catch duplicate bindings instantly.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updatePrefs({ customShortcuts: {} });
                    notify('Shortcuts restored to defaults');
                  }}
                >
                  Restore defaults
                </button>
              </div>
              <div className="sc-table-list">
                {SHORTCUT_CATALOG.map(item => {
                  const value = prefs.customShortcuts[item.id] ?? item.defaultBinding;
                  const conflictList = conflicts[item.id];
                  return (
                    <div className="sc-list-row" key={item.id}>
                      <div>
                        <strong>{item.label}</strong>
                        <small>
                          {item.category}
                          {conflictList?.length ? ` · Conflict with ${conflictList.join(', ')}` : ''}
                        </small>
                      </div>
                      <input
                        className={`sc-shortcut-input ${conflictList?.length ? 'conflict' : ''}`}
                        aria-label={`Shortcut for ${item.label}`}
                        value={value}
                        onChange={e =>
                          updatePrefs({
                            customShortcuts: { ...prefs.customShortcuts, [item.id]: e.target.value },
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeCategory === 'advanced' && (
            <section className="settings-section">
              <h2>Advanced & diagnostics</h2>
              <div className="sc-diagnostics">
                <div><span>Version</span><strong>0.7.3</strong></div>
                <div><span>Runtime</span><strong>{state.platform}</strong></div>
                <div><span>Workspaces</span><strong>{state.workspaces.length}</strong></div>
                <div><span>Open tabs</span><strong>{state.tabs.length}</strong></div>
                <div><span>Saved bookmarks</span><strong>{state.bookmarks.length}</strong></div>
                <div><span>History entries</span><strong>{state.history.length}</strong></div>
                <div><span>Notes</span><strong>{state.notes.length}</strong></div>
                <div><span>Memory (est.)</span><strong>{state.performance.memoryMB} MB</strong></div>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Configuration backup</strong>
                  <p>Export or restore settings, custom search engines, shortcuts, and module layout as JSON.</p>
                </div>
                <div className="sc-btn-row">
                  <button type="button" onClick={exportConfig}>Export JSON</button>
                  <button type="button" onClick={() => importRef.current?.click()}>Import JSON</button>
                  <input
                    ref={importRef}
                    hidden
                    type="file"
                    accept=".json,application/json"
                    onChange={e => {
                      void importConfig(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Reset all preferences</strong>
                  <p>Restores Aster settings and customization defaults. Bookmarks, notes, and password vault remain intact.</p>
                </div>
                {resetConfirm ? (
                  <div className="sc-btn-row">
                    <button type="button" onClick={() => setResetConfirm(false)}>Cancel</button>
                    <button type="button" className="sc-danger-btn" onClick={() => void resetAll()}>
                      Confirm reset
                    </button>
                  </div>
                ) : (
                  <button type="button" className="sc-danger-btn" onClick={() => setResetConfirm(true)}>
                    Reset settings
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
