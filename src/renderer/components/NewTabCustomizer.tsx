import { useRef, useState, type ChangeEvent } from 'react';
import type { Panel, Snapshot } from '../../shared/types';
import type { Settings } from '../../shared/schema';
import { send } from '../store';
import { Icon } from './Controls';
import {
  NEW_TAB_WIDGET_META,
  WORLD_CLOCK_ZONES,
  isWidgetEnabled,
} from './FocusTimerCard';
import {
  moveOrderItem,
  resetNewTabPrefs,
  useBrowserPrefs,
  widgetTogglePatch,
  type NewTabAlign,
  type NewTabBgFit,
  type NewTabBgPattern,
  type NewTabBgPosition,
  type NewTabBgStyle,
  type NewTabCardStyle,
  type NewTabClockStyle,
  type NewTabGreetingMode,
  type NewTabLayout,
  type NewTabOrnament,
  type NewTabSearchStyle,
  type NewTabSearchWidth,
  type NewTabSectionId,
  type NewTabShortcutLayout,
  type NewTabShortcutSize,
  type NewTabWidgetColumns,
  type NewTabWidgetGap,
  type NewTabWidth,
} from '../features/settings/browserPrefs';

type DrawerTab = 'layout' | 'background' | 'content' | 'widgets' | 'arrange';

const BG_PRESETS: { id: NewTabBgStyle; label: string; swatch: string }[] = [
  { id: 'theme', label: 'Theme', swatch: 'linear-gradient(135deg, var(--bg-primary), var(--surface-hover))' },
  { id: 'midnight', label: 'Midnight', swatch: 'linear-gradient(145deg, #0d1321, #1d2d44 55%, #162238)' },
  { id: 'dusk', label: 'Dusk', swatch: 'linear-gradient(145deg, #1d1a2f, #392c4d 55%, #23203a)' },
  { id: 'nord', label: 'Nord', swatch: 'linear-gradient(145deg, #1f2937, #2b3f52 55%, #243b4a)' },
  { id: 'amber', label: 'Amber', swatch: 'linear-gradient(145deg, #271f1a, #4a3525 55%, #2b211a)' },
  { id: 'forest', label: 'Forest', swatch: 'linear-gradient(145deg, #11211b, #1f3d31 55%, #142820)' },
  { id: 'ocean', label: 'Ocean', swatch: 'linear-gradient(145deg, #0f1f2b, #1b4358 55%, #122a38)' },
  { id: 'rose', label: 'Rose', swatch: 'linear-gradient(145deg, #2a1822, #4a2838 55%, #23151d)' },
  { id: 'graphite', label: 'Graphite', swatch: 'linear-gradient(145deg, #16181c, #272b32 55%, #1b1e23)' },
  { id: 'grid', label: 'Grid', swatch: 'repeating-linear-gradient(0deg, transparent 0 9px, rgba(120,130,145,.2) 9px 10px), repeating-linear-gradient(90deg, transparent 0 9px, rgba(120,130,145,.2) 9px 10px), var(--bg-primary)' },
  { id: 'dots', label: 'Dots', swatch: 'radial-gradient(rgba(120,130,145,.38) 1px, transparent 1.2px) 0 0 / 8px 8px, var(--bg-primary)' },
  { id: 'mesh', label: 'Mesh', swatch: 'radial-gradient(circle at 20% 25%, #2b4c6f 0%, transparent 55%), radial-gradient(circle at 80% 70%, #4b315d 0%, transparent 55%), #141922' },
  { id: 'custom-gradient', label: 'Custom', swatch: 'linear-gradient(135deg, #2563eb, #7c3aed)' },
];

const START_BACKGROUNDS: { id: Settings['startBackground']; label: string }[] = [
  { id: 'plain', label: 'Plain' },
  { id: 'sage', label: 'Sage' },
  { id: 'sand', label: 'Sand' },
  { id: 'aurora', label: 'Aurora' },
];

const ORNAMENTS: { id: NewTabOrnament; char: string; label: string }[] = [
  { id: 'asterisk', char: '✳', label: 'Aster' },
  { id: 'spark', char: '✦', label: 'Spark' },
  { id: 'diamond', char: '◇', label: 'Diamond' },
  { id: 'prism', char: '◈', label: 'Prism' },
  { id: 'ring', char: '○', label: 'Ring' },
  { id: 'none', char: '—', label: 'None' },
];

const SECTION_META: Record<NewTabSectionId, { label: string; hint: string }> = {
  hero: { label: 'Hero & Search', hint: 'Greeting, search box, and shortcuts' },
  widgets: { label: 'Widgets grid', hint: 'Clock, timer, checklist, world clock, etc.' },
  collections: { label: 'Bookmarks & History', hint: 'Pinned bookmarks and recent pages' },
  modes: { label: 'Mode links', hint: 'Quick links to Research and Focus' },
};

export const ORNAMENT_CHAR: Record<NewTabOrnament, string> = {
  asterisk: '✳',
  spark: '✦',
  diamond: '◇',
  prism: '◈',
  ring: '○',
  none: '',
};

function DrawerSwitch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="ntc-row">
      <div>
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </div>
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
    </div>
  );
}

export function NewTabCustomizer({
  state,
  onClose,
  notify,
  openPanel,
  onEditShortcuts,
  mouseEdit = false,
  onStartMouseEdit,
}: {
  state: Snapshot;
  onClose: () => void;
  notify: (message: string) => void;
  openPanel: (panel: Panel) => void;
  onEditShortcuts: () => void;
  mouseEdit?: boolean;
  onStartMouseEdit?: () => void;
}) {
  const [prefs, updatePrefs] = useBrowserPrefs();
  const [tab, setTab] = useState<DrawerTab>('layout');
  const [greetingDraft, setGreetingDraft] = useState(state.settings.startTitle);
  const fileRef = useRef<HTMLInputElement>(null);

  const patchSettings = (value: Partial<Settings>, msg?: string) => {
    void send({ type: 'settings-patch', value }).then(ok => {
      if (ok && msg) notify(msg);
    });
  };

  const handleWallpaperUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select an image file');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      notify('Image must be under 2.5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        try {
          updatePrefs({ ntWallpaperDataUrl: reader.result });
          notify('Wallpaper applied');
        } catch {
          notify('Could not save wallpaper (storage full)');
        }
      }
    };
    reader.onerror = () => notify('Could not read image');
    reader.readAsDataURL(file);
  };

  const toggleWorldClock = (tz: string) => {
    const exists = prefs.ntWorldClocks.includes(tz);
    if (exists) {
      if (prefs.ntWorldClocks.length <= 1) {
        notify('Keep at least one time zone');
        return;
      }
      updatePrefs({ ntWorldClocks: prefs.ntWorldClocks.filter(z => z !== tz) });
    } else {
      if (prefs.ntWorldClocks.length >= 6) {
        notify('Maximum 6 world clocks');
        return;
      }
      updatePrefs({ ntWorldClocks: [...prefs.ntWorldClocks, tz] });
    }
  };

  const toggleSection = (id: NewTabSectionId) => {
    const isHidden = prefs.ntHiddenSections.includes(id);
    updatePrefs({
      ntHiddenSections: isHidden
        ? prefs.ntHiddenSections.filter(s => s !== id)
        : [...prefs.ntHiddenSections, id],
    });
  };

  const handleReset = () => {
    resetNewTabPrefs();
    patchSettings(
      {
        startTitle: 'A little space to explore.',
        startBackground: 'plain',
        showBookmarks: true,
        showRecent: true,
      },
      'New Tab reset to default',
    );
    setGreetingDraft('A little space to explore.');
  };

  return (
    <aside className="ntc-drawer" role="dialog" aria-label="Customize New Tab">
      <header className="ntc-head">
        <div>
          <h2>Customize New Tab</h2>
          <p>Changes apply live and save automatically.</p>
        </div>
        <button type="button" className="icon-button" aria-label="Close customizer" onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </header>

      <div className="ntc-tabs ntc-tabs-5" role="tablist" aria-label="Customization sections">
        {(
          [
            ['layout', 'Layout'],
            ['background', 'Backdrop'],
            ['content', 'Hero'],
            ['widgets', 'Widgets'],
            ['arrange', 'Arrange'],
          ] as [DrawerTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ntc-body">
        {tab === 'layout' && (
          <>
            <div className="ntc-group">
              <span className="ntc-label">Layout preset</span>
              <div className="ntc-preset-grid">
                {(
                  [
                    ['balanced', 'Balanced', 'Hero, search, shortcuts & lists'],
                    ['focus', 'Focus', 'Clean clock & centered search'],
                    ['dashboard', 'Dashboard', 'Widgets up front above links'],
                    ['minimal', 'Minimal', 'Only search bar & shortcuts'],
                  ] as [NewTabLayout, string, string][]
                ).map(([id, name, desc]) => (
                  <button
                    key={id}
                    type="button"
                    className={`ntc-preset-card ${prefs.ntLayout === id ? 'active' : ''}`}
                    onClick={() => updatePrefs({ ntLayout: id })}
                  >
                    <strong>{name}</strong>
                    <small>{desc}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Alignment</span>
              <div className="ntc-seg ntc-seg-2">
                {(['center', 'left'] as NewTabAlign[]).map(id => (
                  <button
                    key={id}
                    type="button"
                    className={prefs.ntAlign === id ? 'active' : ''}
                    onClick={() => updatePrefs({ ntAlign: id })}
                  >
                    {id === 'center' ? 'Centered' : 'Left aligned'}
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Content width</span>
              <div className="ntc-seg">
                {(['compact', 'standard', 'wide'] as NewTabWidth[]).map(id => (
                  <button
                    key={id}
                    type="button"
                    className={prefs.ntWidth === id ? 'active' : ''}
                    onClick={() => updatePrefs({ ntWidth: id })}
                  >
                    {id[0].toUpperCase() + id.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Card surface style</span>
              <div className="ntc-seg ntc-seg-4">
                {(['solid', 'soft', 'outline', 'elevated'] as NewTabCardStyle[]).map(id => (
                  <button
                    key={id}
                    type="button"
                    className={prefs.ntCardStyle === id ? 'active' : ''}
                    onClick={() => updatePrefs({ ntCardStyle: id })}
                  >
                    {id[0].toUpperCase() + id.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <DrawerSwitch
              label="Top eyebrow & date bar"
              checked={prefs.ntShowTopBar}
              onChange={ntShowTopBar => updatePrefs({ ntShowTopBar })}
            />
            <DrawerSwitch
              label="Bottom footer bar"
              checked={prefs.ntShowFooter}
              onChange={ntShowFooter => updatePrefs({ ntShowFooter })}
            />
          </>
        )}

        {tab === 'background' && (
          <>
            <div className="ntc-group">
              <span className="ntc-label">Atmospheric backdrop</span>
              <div className="ntc-bg-grid">
                {BG_PRESETS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ntc-bg-chip ${prefs.ntBgStyle === item.id ? 'active' : ''}`}
                    onClick={() => updatePrefs({ ntBgStyle: item.id })}
                  >
                    <span
                      className="ntc-bg-swatch"
                      style={{
                        background:
                          item.id === 'custom-gradient'
                            ? `linear-gradient(${prefs.ntBgAngle}deg, ${prefs.ntBgColorA}, ${prefs.ntBgColorB})`
                            : item.swatch,
                      }}
                    />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {prefs.ntBgStyle === 'custom-gradient' && (
              <div className="ntc-group ntc-panel-box">
                <span className="ntc-label">Custom gradient colors</span>
                <div className="ntc-color-row">
                  <label className="ntc-color-field">
                    <span>Start</span>
                    <input
                      type="color"
                      aria-label="Gradient start color"
                      value={prefs.ntBgColorA}
                      onChange={e => updatePrefs({ ntBgColorA: e.target.value })}
                    />
                  </label>
                  <label className="ntc-color-field">
                    <span>End</span>
                    <input
                      type="color"
                      aria-label="Gradient end color"
                      value={prefs.ntBgColorB}
                      onChange={e => updatePrefs({ ntBgColorB: e.target.value })}
                    />
                  </label>
                </div>
                <div className="ntc-slider-head">
                  <span className="ntc-label">Angle</span>
                  <span className="ntc-val">{prefs.ntBgAngle}°</span>
                </div>
                <input
                  type="range"
                  aria-label="Gradient angle"
                  min={0}
                  max={360}
                  value={prefs.ntBgAngle}
                  onChange={e => updatePrefs({ ntBgAngle: Number(e.target.value) })}
                />
              </div>
            )}

            {prefs.ntBgStyle === 'theme' && (
              <div className="ntc-group">
                <span className="ntc-label">Theme background tone</span>
                <div className="ntc-seg ntc-seg-4">
                  {START_BACKGROUNDS.map(bg => (
                    <button
                      key={bg.id}
                      type="button"
                      className={state.settings.startBackground === bg.id ? 'active' : ''}
                      onClick={() => patchSettings({ startBackground: bg.id })}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ntc-group">
              <span className="ntc-label">Texture pattern overlay</span>
              <div className="ntc-seg ntc-seg-4">
                {(['none', 'dots', 'grid', 'diagonal'] as NewTabBgPattern[]).map(pattern => (
                  <button
                    key={pattern}
                    type="button"
                    className={prefs.ntBgPattern === pattern ? 'active' : ''}
                    onClick={() => updatePrefs({ ntBgPattern: pattern })}
                  >
                    {pattern === 'diagonal' ? 'Lines' : pattern[0].toUpperCase() + pattern.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <div className="ntc-slider-head">
                <span className="ntc-label">Edge vignette</span>
                <span className="ntc-val">{prefs.ntBgVignette}%</span>
              </div>
              <input
                type="range"
                aria-label="Edge vignette"
                min={0}
                max={80}
                value={prefs.ntBgVignette}
                onChange={e => updatePrefs({ ntBgVignette: Number(e.target.value) })}
              />
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Custom wallpaper image</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleWallpaperUpload}
              />
              <div className="ntc-btn-row">
                <button type="button" className="primary" onClick={() => fileRef.current?.click()}>
                  Upload image
                </button>
                {prefs.ntWallpaperDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updatePrefs({ ntWallpaperDataUrl: null });
                      notify('Wallpaper removed');
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              <small className="ntc-hint">Local image up to 2.5 MB. Never uploaded anywhere.</small>
            </div>

            {prefs.ntWallpaperDataUrl && (
              <div className="ntc-group ntc-panel-box">
                <div className="ntc-group">
                  <span className="ntc-label">Image fit</span>
                  <div className="ntc-seg ntc-seg-2">
                    {(['cover', 'contain'] as NewTabBgFit[]).map(fit => (
                      <button
                        key={fit}
                        type="button"
                        className={prefs.ntBgFit === fit ? 'active' : ''}
                        onClick={() => updatePrefs({ ntBgFit: fit })}
                      >
                        {fit[0].toUpperCase() + fit.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ntc-group">
                  <span className="ntc-label">Focus position</span>
                  <div className="ntc-seg">
                    {(['top', 'center', 'bottom'] as NewTabBgPosition[]).map(pos => (
                      <button
                        key={pos}
                        type="button"
                        className={prefs.ntBgPosition === pos ? 'active' : ''}
                        onClick={() => updatePrefs({ ntBgPosition: pos })}
                      >
                        {pos[0].toUpperCase() + pos.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ntc-group">
                  <div className="ntc-slider-head">
                    <span className="ntc-label">Wallpaper blur</span>
                    <span className="ntc-val">{prefs.ntWallpaperBlur}px</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Wallpaper blur"
                    min={0}
                    max={28}
                    value={prefs.ntWallpaperBlur}
                    onChange={e => updatePrefs({ ntWallpaperBlur: Number(e.target.value) })}
                  />
                </div>
                <div className="ntc-group">
                  <div className="ntc-slider-head">
                    <span className="ntc-label">Overlay dim</span>
                    <span className="ntc-val">{prefs.ntWallpaperDim}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Overlay dim"
                    min={0}
                    max={85}
                    value={prefs.ntWallpaperDim}
                    onChange={e => updatePrefs({ ntWallpaperDim: Number(e.target.value) })}
                  />
                </div>
                <div className="ntc-group">
                  <div className="ntc-slider-head">
                    <span className="ntc-label">Brightness</span>
                    <span className="ntc-val">{prefs.ntBgBrightness}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Wallpaper brightness"
                    min={40}
                    max={140}
                    value={prefs.ntBgBrightness}
                    onChange={e => updatePrefs({ ntBgBrightness: Number(e.target.value) })}
                  />
                </div>
                <div className="ntc-group">
                  <div className="ntc-slider-head">
                    <span className="ntc-label">Saturation</span>
                    <span className="ntc-val">{prefs.ntBgSaturation}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Wallpaper saturation"
                    min={0}
                    max={180}
                    value={prefs.ntBgSaturation}
                    onChange={e => updatePrefs({ ntBgSaturation: Number(e.target.value) })}
                  />
                </div>
              </div>
            )}

            <div className="ntc-group">
              <span className="ntc-label">App theme mode</span>
              <div className="ntc-seg">
                {(['system', 'light', 'dark'] as Settings['theme'][]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    className={state.settings.theme === mode ? 'active' : ''}
                    onClick={() => patchSettings({ theme: mode })}
                  >
                    {mode[0].toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'content' && (
          <>
            <DrawerSwitch
              label="Show hero greeting"
              checked={prefs.ntShowHero}
              onChange={ntShowHero => updatePrefs({ ntShowHero })}
            />

            {prefs.ntShowHero && (
              <>
                <div className="ntc-group">
                  <span className="ntc-label">Greeting mode</span>
                  <div className="ntc-seg ntc-seg-2">
                    {(['custom', 'time'] as NewTabGreetingMode[]).map(mode => (
                      <button
                        key={mode}
                        type="button"
                        className={prefs.ntGreetingMode === mode ? 'active' : ''}
                        onClick={() => updatePrefs({ ntGreetingMode: mode })}
                      >
                        {mode === 'custom' ? 'Custom text' : 'Time of day'}
                      </button>
                    ))}
                  </div>
                </div>

                {prefs.ntGreetingMode === 'custom' && (
                  <form
                    className="ntc-group"
                    onSubmit={e => {
                      e.preventDefault();
                      const clean = greetingDraft.trim() || 'A little space to explore.';
                      patchSettings({ startTitle: clean }, 'Greeting updated');
                    }}
                  >
                    <label className="ntc-label" htmlFor="ntc-greeting">Heading text</label>
                    <div className="ntc-inline-input">
                      <input
                        id="ntc-greeting"
                        maxLength={80}
                        value={greetingDraft}
                        onChange={e => setGreetingDraft(e.target.value)}
                      />
                      <button type="submit">Save</button>
                    </div>
                  </form>
                )}

                <div className="ntc-group">
                  <label className="ntc-label" htmlFor="ntc-subtitle">Subtitle</label>
                  <input
                    id="ntc-subtitle"
                    className="ntc-text-input"
                    maxLength={120}
                    placeholder="Optional subtitle line..."
                    value={prefs.ntSubtitle}
                    onChange={e => updatePrefs({ ntSubtitle: e.target.value })}
                  />
                </div>

                <div className="ntc-group">
                  <span className="ntc-label">Hero symbol</span>
                  <div className="ntc-ornament-row">
                    {ORNAMENTS.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        className={
                          prefs.ntOrnament === item.id && (item.id === 'none' || prefs.ntShowOrnament)
                            ? 'active'
                            : ''
                        }
                        onClick={() =>
                          updatePrefs({
                            ntOrnament: item.id,
                            ntShowOrnament: item.id !== 'none',
                          })
                        }
                      >
                        {item.char}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <DrawerSwitch
              label="Show search bar"
              checked={prefs.ntShowSearch}
              onChange={ntShowSearch => updatePrefs({ ntShowSearch })}
            />

            {prefs.ntShowSearch && (
              <>
                <div className="ntc-group">
                  <span className="ntc-label">Search bar style</span>
                  <div className="ntc-seg">
                    {(['rounded', 'square', 'minimal'] as NewTabSearchStyle[]).map(s => (
                      <button
                        key={s}
                        type="button"
                        className={prefs.ntSearchStyle === s ? 'active' : ''}
                        onClick={() => updatePrefs({ ntSearchStyle: s })}
                      >
                        {s[0].toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ntc-group">
                  <span className="ntc-label">Search bar width</span>
                  <div className="ntc-seg">
                    {(['compact', 'normal', 'wide'] as NewTabSearchWidth[]).map(w => (
                      <button
                        key={w}
                        type="button"
                        className={prefs.ntSearchWidth === w ? 'active' : ''}
                        onClick={() => updatePrefs({ ntSearchWidth: w })}
                      >
                        {w[0].toUpperCase() + w.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ntc-group">
                  <label className="ntc-label" htmlFor="ntc-placeholder">Search placeholder</label>
                  <input
                    id="ntc-placeholder"
                    className="ntc-text-input"
                    maxLength={80}
                    value={prefs.ntSearchPlaceholder}
                    onChange={e => updatePrefs({ ntSearchPlaceholder: e.target.value })}
                  />
                </div>
              </>
            )}

            <DrawerSwitch
              label="Show shortcuts"
              checked={prefs.ntShowShortcuts}
              onChange={ntShowShortcuts => updatePrefs({ ntShowShortcuts })}
            />

            {prefs.ntShowShortcuts && (
              <>
                <div className="ntc-group">
                  <span className="ntc-label">Shortcuts style</span>
                  <div className="ntc-seg ntc-seg-2">
                    {(['grid', 'cards'] as NewTabShortcutLayout[]).map(l => (
                      <button
                        key={l}
                        type="button"
                        className={prefs.ntShortcutLayout === l ? 'active' : ''}
                        onClick={() => updatePrefs({ ntShortcutLayout: l })}
                      >
                        {l === 'grid' ? 'Icon tiles' : 'Compact cards'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ntc-group">
                  <span className="ntc-label">Shortcut size</span>
                  <div className="ntc-seg">
                    {(['sm', 'md', 'lg'] as NewTabShortcutSize[]).map(sz => (
                      <button
                        key={sz}
                        type="button"
                        className={prefs.ntShortcutSize === sz ? 'active' : ''}
                        onClick={() => updatePrefs({ ntShortcutSize: sz })}
                      >
                        {sz === 'sm' ? 'Small' : sz === 'md' ? 'Medium' : 'Large'}
                      </button>
                    ))}
                  </div>
                </div>
                <DrawerSwitch
                  label="Show shortcut labels"
                  checked={prefs.ntShowShortcutLabels}
                  onChange={ntShowShortcutLabels => updatePrefs({ ntShowShortcutLabels })}
                />
                <div className="ntc-group">
                  <button
                    type="button"
                    onClick={() => {
                      onEditShortcuts();
                      onClose();
                    }}
                  >
                    Manage shortcuts on page
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {tab === 'widgets' && (
          <>
            <DrawerSwitch
              label="Clock & daily focus"
              hint={NEW_TAB_WIDGET_META.clock.hint}
              checked={prefs.showStartClock}
              onChange={showStartClock => updatePrefs({ showStartClock })}
            />
            {prefs.showStartClock && (
              <>
                <DrawerSwitch
                  label="24-hour clock format"
                  checked={prefs.clock24h}
                  onChange={clock24h => updatePrefs({ clock24h })}
                />
                <div className="ntc-group">
                  <span className="ntc-label">Clock typography</span>
                  <div className="ntc-seg">
                    {(['classic', 'digital', 'minimal'] as NewTabClockStyle[]).map(s => (
                      <button
                        key={s}
                        type="button"
                        className={prefs.ntClockStyle === s ? 'active' : ''}
                        onClick={() => updatePrefs({ ntClockStyle: s })}
                      >
                        {s[0].toUpperCase() + s.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <DrawerSwitch
              label="Pomodoro Focus timer"
              hint={NEW_TAB_WIDGET_META.focus.hint}
              checked={prefs.showStartFocus}
              onChange={showStartFocus => updatePrefs({ showStartFocus })}
            />
            <DrawerSwitch
              label="Quick scratchpad"
              hint={NEW_TAB_WIDGET_META.scratchpad.hint}
              checked={prefs.showStartScratchpad}
              onChange={showStartScratchpad => updatePrefs({ showStartScratchpad })}
            />
            <DrawerSwitch
              label="Clipboard snippets"
              hint={NEW_TAB_WIDGET_META.snippets.hint}
              checked={prefs.ntShowSnippets}
              onChange={ntShowSnippets => updatePrefs({ ntShowSnippets })}
            />
            <DrawerSwitch
              label="Quick checklist"
              hint={NEW_TAB_WIDGET_META.checklist.hint}
              checked={prefs.ntShowChecklist}
              onChange={ntShowChecklist => updatePrefs({ ntShowChecklist })}
            />
            <DrawerSwitch
              label="World clock"
              hint={NEW_TAB_WIDGET_META.worldclock.hint}
              checked={prefs.ntShowWorldClock}
              onChange={ntShowWorldClock => updatePrefs({ ntShowWorldClock })}
            />
            {prefs.ntShowWorldClock && (
              <div className="ntc-group ntc-panel-box">
                <span className="ntc-label">Pinned time zones ({prefs.ntWorldClocks.length}/6)</span>
                <div className="ntc-zone-chips">
                  {WORLD_CLOCK_ZONES.map(zone => {
                    const active = prefs.ntWorldClocks.includes(zone.tz);
                    return (
                      <button
                        key={zone.tz}
                        type="button"
                        className={`ntc-zone-chip ${active ? 'active' : ''}`}
                        onClick={() => toggleWorldClock(zone.tz)}
                      >
                        {zone.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <DrawerSwitch
              label="Workspace snapshot"
              hint={NEW_TAB_WIDGET_META.stats.hint}
              checked={prefs.ntShowStats}
              onChange={ntShowStats => updatePrefs({ ntShowStats })}
            />
            <DrawerSwitch
              label="Reading list peek"
              hint={NEW_TAB_WIDGET_META.reading.hint}
              checked={prefs.ntShowReading}
              onChange={ntShowReading => updatePrefs({ ntShowReading })}
            />
            <DrawerSwitch
              label="Daily focus prompt"
              hint={NEW_TAB_WIDGET_META.quote.hint}
              checked={prefs.ntShowQuote}
              onChange={ntShowQuote => updatePrefs({ ntShowQuote })}
            />

            <hr className="ntc-divider" />

            <DrawerSwitch
              label="Pinned bookmarks list"
              checked={state.settings.showBookmarks}
              onChange={showBookmarks => patchSettings({ showBookmarks })}
            />
            <DrawerSwitch
              label="Recent history list"
              checked={state.settings.showRecent}
              onChange={showRecent => patchSettings({ showRecent })}
            />
            <DrawerSwitch
              label="Zen mode (dim browser chrome)"
              checked={prefs.zenMode}
              onChange={zenMode => updatePrefs({ zenMode })}
            />
          </>
        )}

        {tab === 'arrange' && (
          <>
            {onStartMouseEdit && (
              <div className="ntc-group ntc-panel-box">
                <span className="ntc-label">Direct mouse edit (M-Edit)</span>
                <small className="ntc-hint">
                  Cut any section, widget, bar, or card with ×, drag corner handles to resize anything, and drag widget cards to reorder.
                </small>
                <div className="ntc-btn-row">
                  <button
                    type="button"
                    className={mouseEdit ? '' : 'primary'}
                    onClick={() => {
                      onStartMouseEdit();
                      onClose();
                    }}
                  >
                    {mouseEdit ? 'Exit M-Edit' : 'Start M-Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updatePrefs({
                        ntWidgetSizes: {},
                        ntSectionSizes: {},
                        ntSearchCustomWidth: null,
                        ntHeroScale: 100,
                        ntShortcutsScale: 100,
                      });
                      notify('Custom sizes reset');
                    }}
                  >
                    Reset sizes
                  </button>
                </div>
              </div>
            )}

            <div className="ntc-group">
              <span className="ntc-label">Page sections order</span>
              <small className="ntc-hint">Reorder or hide major blocks on your New Tab page.</small>
              <div className="ntc-order-list">
                {prefs.ntSectionOrder.map((id, idx) => {
                  const visible = !prefs.ntHiddenSections.includes(id);
                  return (
                    <div key={id} className={`ntc-order-row ${visible ? '' : 'dim'}`}>
                      <div className="ntc-order-arrows">
                        <button
                          type="button"
                          aria-label={`Move ${SECTION_META[id].label} up`}
                          disabled={idx === 0}
                          onClick={() =>
                            updatePrefs({ ntSectionOrder: moveOrderItem(prefs.ntSectionOrder, idx, -1) })
                          }
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${SECTION_META[id].label} down`}
                          disabled={idx === prefs.ntSectionOrder.length - 1}
                          onClick={() =>
                            updatePrefs({ ntSectionOrder: moveOrderItem(prefs.ntSectionOrder, idx, 1) })
                          }
                        >
                          ↓
                        </button>
                      </div>
                      <div className="ntc-order-label">
                        <strong>{SECTION_META[id].label}</strong>
                        <small>{SECTION_META[id].hint}</small>
                      </div>
                      <button
                        type="button"
                        className={`toggle ${visible ? 'on' : ''}`}
                        role="switch"
                        aria-label={`Show ${SECTION_META[id].label}`}
                        aria-checked={visible}
                        onClick={() => toggleSection(id)}
                      >
                        <span />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Widget grid columns</span>
              <div className="ntc-seg ntc-seg-4">
                {(['auto', '1', '2', '3'] as NewTabWidgetColumns[]).map(cols => (
                  <button
                    key={cols}
                    type="button"
                    className={prefs.ntWidgetColumns === cols ? 'active' : ''}
                    onClick={() => updatePrefs({ ntWidgetColumns: cols })}
                  >
                    {cols === 'auto' ? 'Auto' : `${cols} col`}
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Widget spacing</span>
              <div className="ntc-seg">
                {(['compact', 'normal', 'relaxed'] as NewTabWidgetGap[]).map(gap => (
                  <button
                    key={gap}
                    type="button"
                    className={prefs.ntWidgetGap === gap ? 'active' : ''}
                    onClick={() => updatePrefs({ ntWidgetGap: gap })}
                  >
                    {gap[0].toUpperCase() + gap.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="ntc-group">
              <span className="ntc-label">Widget order &amp; visibility</span>
              <div className="ntc-order-list">
                {prefs.ntWidgetOrder.map((id, idx) => {
                  const enabled = isWidgetEnabled(id, prefs);
                  return (
                    <div key={id} className={`ntc-order-row ${enabled ? '' : 'dim'}`}>
                      <div className="ntc-order-arrows">
                        <button
                          type="button"
                          aria-label={`Move ${NEW_TAB_WIDGET_META[id].label} up`}
                          disabled={idx === 0}
                          onClick={() =>
                            updatePrefs({ ntWidgetOrder: moveOrderItem(prefs.ntWidgetOrder, idx, -1) })
                          }
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${NEW_TAB_WIDGET_META[id].label} down`}
                          disabled={idx === prefs.ntWidgetOrder.length - 1}
                          onClick={() =>
                            updatePrefs({ ntWidgetOrder: moveOrderItem(prefs.ntWidgetOrder, idx, 1) })
                          }
                        >
                          ↓
                        </button>
                      </div>
                      <div className="ntc-order-label">
                        <strong>{NEW_TAB_WIDGET_META[id].label}</strong>
                      </div>
                      <button
                        type="button"
                        className={`toggle ${enabled ? 'on' : ''}`}
                        role="switch"
                        aria-label={`Show ${NEW_TAB_WIDGET_META[id].label}`}
                        aria-checked={enabled}
                        onClick={() => updatePrefs(widgetTogglePatch(id, !enabled))}
                      >
                        <span />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <footer className="ntc-foot">
        <button type="button" onClick={handleReset}>Reset New Tab</button>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            onClose();
            openPanel('settings');
          }}
        >
          All settings
        </button>
      </footer>
    </aside>
  );
}
