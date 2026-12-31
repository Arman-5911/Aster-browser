import { useEffect, useState } from 'react';
import { SIDEBAR_MODULES, type PresetId } from '../../../shared/presets';
import type { Panel } from '../../../shared/types';

export interface CustomSearchEngine {
  id: string;
  name: string;
  shortcut: string;
  urlTemplate: string;
}

export interface DevSnippet {
  id: string;
  title: string;
  content: string;
  createdAt: number;
}

export type UiFontChoice = 'sans' | 'display' | 'humanist' | 'mono';
export type UiRadiusChoice = 'sharp' | 'crisp' | 'soft' | 'rounded';

export type NewTabLayout = 'balanced' | 'focus' | 'dashboard' | 'minimal';
export type NewTabAlign = 'center' | 'left';
export type NewTabWidth = 'compact' | 'standard' | 'wide';
export type NewTabCardStyle = 'solid' | 'soft' | 'outline' | 'elevated';
export type NewTabBgStyle =
  | 'theme'
  | 'midnight'
  | 'dusk'
  | 'nord'
  | 'amber'
  | 'forest'
  | 'ocean'
  | 'rose'
  | 'graphite'
  | 'grid'
  | 'dots'
  | 'mesh'
  | 'custom-gradient';
export type NewTabBgPattern = 'none' | 'dots' | 'grid' | 'diagonal';
export type NewTabBgPosition = 'center' | 'top' | 'bottom';
export type NewTabBgFit = 'cover' | 'contain';
export type NewTabGreetingMode = 'custom' | 'time';
export type NewTabOrnament = 'asterisk' | 'spark' | 'diamond' | 'prism' | 'ring' | 'none';
export type NewTabSearchStyle = 'rounded' | 'square' | 'minimal';
export type NewTabSearchWidth = 'compact' | 'normal' | 'wide';
export type NewTabShortcutSize = 'sm' | 'md' | 'lg';
export type NewTabShortcutLayout = 'grid' | 'cards';
export type NewTabClockStyle = 'classic' | 'digital' | 'minimal';
export type NewTabWidgetId =
  | 'clock'
  | 'focus'
  | 'scratchpad'
  | 'snippets'
  | 'checklist'
  | 'worldclock'
  | 'stats'
  | 'reading'
  | 'quote';
export type NewTabSectionId = 'hero' | 'widgets' | 'collections' | 'modes';
export type NewTabWidgetColumns = 'auto' | '1' | '2' | '3';
export type NewTabWidgetGap = 'compact' | 'normal' | 'relaxed';

export interface NewTabChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export const ALL_NEW_TAB_WIDGETS: NewTabWidgetId[] = [
  'clock',
  'focus',
  'scratchpad',
  'snippets',
  'checklist',
  'worldclock',
  'stats',
  'reading',
  'quote',
];

export const ALL_NEW_TAB_SECTIONS: NewTabSectionId[] = [
  'hero',
  'widgets',
  'collections',
  'modes',
];

export const DEFAULT_WORLD_CLOCKS: string[] = [
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Kolkata',
];

export const DEFAULT_CHECKLIST: NewTabChecklistItem[] = [
  { id: 'chk-1', text: 'Review open pull requests', done: false },
  { id: 'chk-2', text: 'Organize workspace tabs', done: true },
];

export interface NewTabWidgetSize {
  colSpan?: number;
  minHeight?: number;
}

export interface NewTabSectionSize {
  maxWidthPx?: number;
  minHeight?: number;
}

export interface NewTabPrefs {
  ntLayout: NewTabLayout;
  ntAlign: NewTabAlign;
  ntWidth: NewTabWidth;
  ntCardStyle: NewTabCardStyle;
  ntBgStyle: NewTabBgStyle;
  ntBgColorA: string;
  ntBgColorB: string;
  ntBgAngle: number;
  ntBgPattern: NewTabBgPattern;
  ntBgPosition: NewTabBgPosition;
  ntBgFit: NewTabBgFit;
  ntBgBrightness: number;
  ntBgSaturation: number;
  ntBgVignette: number;
  ntWallpaperDataUrl: string | null;
  ntWallpaperBlur: number;
  ntWallpaperDim: number;
  ntShowTopBar: boolean;
  ntShowHero: boolean;
  ntShowOrnament: boolean;
  ntOrnament: NewTabOrnament;
  ntGreetingMode: NewTabGreetingMode;
  ntSubtitle: string;
  ntShowSearch: boolean;
  ntSearchStyle: NewTabSearchStyle;
  ntSearchWidth: NewTabSearchWidth;
  ntSearchCustomWidth: number | null;
  ntSearchPlaceholder: string;
  ntShowShortcuts: boolean;
  ntShortcutSize: NewTabShortcutSize;
  ntShortcutLayout: NewTabShortcutLayout;
  ntShowShortcutLabels: boolean;
  ntHeroScale: number;
  ntShortcutsScale: number;
  ntClockStyle: NewTabClockStyle;
  ntShowSnippets: boolean;
  ntShowChecklist: boolean;
  ntShowWorldClock: boolean;
  ntShowStats: boolean;
  ntShowReading: boolean;
  ntShowQuote: boolean;
  ntChecklist: NewTabChecklistItem[];
  ntWorldClocks: string[];
  ntWidgetOrder: NewTabWidgetId[];
  ntWidgetColumns: NewTabWidgetColumns;
  ntWidgetGap: NewTabWidgetGap;
  ntWidgetSizes: Record<string, NewTabWidgetSize>;
  ntSectionOrder: NewTabSectionId[];
  ntHiddenSections: NewTabSectionId[];
  ntSectionSizes: Record<string, NewTabSectionSize>;
  ntShowFooter: boolean;
}

export interface BrowserPrefs extends NewTabPrefs {
  activePresetId: PresetId;
  showBookmarksBar: boolean;
  hiddenSidebarModules: Panel[];
  pinnedSidebarModules: Panel[];
  sidebarModuleOrder: Panel[];
  customSearchEngines: CustomSearchEngine[];
  activeCustomEngineId: string | null;
  customShortcuts: Record<string, string>;
  language: string;
  dateFormat: 'system' | 'iso' | 'us' | 'eu';
  downloadFolderLabel: string;
  askDownloadLocation: boolean;
  downloadNotifications: boolean;
  devWrapLines: boolean;
  devEditorFontSize: number;
  devExperimental: boolean;
  autoSuspendEnabled: boolean;
  customCssNotes: string;
  // Special & deep customization features
  customAccentHex: string | null;
  uiFontFamily: UiFontChoice;
  uiScale: number;
  uiRadius: UiRadiusChoice;
  zenMode: boolean;
  showStartClock: boolean;
  clock24h: boolean;
  showStartFocus: boolean;
  showStartScratchpad: boolean;
  startScratchpad: string;
  dailyFocus: string;
  focusMinutes: number;
  showStatusBar: boolean;
  snippets: DevSnippet[];
  // Chrome-equivalent accessibility & editing prefs
  highContrast: boolean;
  underlineLinks: boolean;
  strongFocusRings: boolean;
  spellcheckEnabled: boolean;
}

const PREFS_KEY = 'aster-browser-prefs-v2';

export function sanitizeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

export function moveOrderItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || index >= list.length || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

function mergeOrderedIds<T extends string>(raw: unknown, allowed: readonly T[]): T[] {
  const valid = new Set<string>(allowed);
  const result: T[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && valid.has(item) && !result.includes(item as T)) {
        result.push(item as T);
      }
    }
  }
  for (const id of allowed) {
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

export function widgetTogglePatch(id: NewTabWidgetId, enabled: boolean): Partial<BrowserPrefs> {
  switch (id) {
    case 'clock':
      return { showStartClock: enabled };
    case 'focus':
      return { showStartFocus: enabled };
    case 'scratchpad':
      return { showStartScratchpad: enabled };
    case 'snippets':
      return { ntShowSnippets: enabled };
    case 'checklist':
      return { ntShowChecklist: enabled };
    case 'worldclock':
      return { ntShowWorldClock: enabled };
    case 'stats':
      return { ntShowStats: enabled };
    case 'reading':
      return { ntShowReading: enabled };
    case 'quote':
      return { ntShowQuote: enabled };
  }
}

export const DEFAULT_NEW_TAB_PREFS: NewTabPrefs = {
  ntLayout: 'balanced',
  ntAlign: 'center',
  ntWidth: 'standard',
  ntCardStyle: 'solid',
  ntBgStyle: 'theme',
  ntBgColorA: '#182235',
  ntBgColorB: '#2d1f3d',
  ntBgAngle: 135,
  ntBgPattern: 'none',
  ntBgPosition: 'center',
  ntBgFit: 'cover',
  ntBgBrightness: 100,
  ntBgSaturation: 100,
  ntBgVignette: 0,
  ntWallpaperDataUrl: null,
  ntWallpaperBlur: 0,
  ntWallpaperDim: 45,
  ntShowTopBar: true,
  ntShowHero: true,
  ntShowOrnament: true,
  ntOrnament: 'asterisk',
  ntGreetingMode: 'custom',
  ntSubtitle: 'Make room for your next idea.',
  ntShowSearch: true,
  ntSearchStyle: 'rounded',
  ntSearchWidth: 'normal',
  ntSearchCustomWidth: null,
  ntSearchPlaceholder: 'Search the web or enter a URL',
  ntShowShortcuts: true,
  ntShortcutSize: 'md',
  ntShortcutLayout: 'grid',
  ntShowShortcutLabels: true,
  ntHeroScale: 100,
  ntShortcutsScale: 100,
  ntClockStyle: 'classic',
  ntShowSnippets: false,
  ntShowChecklist: false,
  ntShowWorldClock: false,
  ntShowStats: false,
  ntShowReading: false,
  ntShowQuote: false,
  ntChecklist: DEFAULT_CHECKLIST,
  ntWorldClocks: DEFAULT_WORLD_CLOCKS,
  ntWidgetOrder: ALL_NEW_TAB_WIDGETS,
  ntWidgetColumns: 'auto',
  ntWidgetGap: 'normal',
  ntWidgetSizes: {},
  ntSectionOrder: ALL_NEW_TAB_SECTIONS,
  ntHiddenSections: [],
  ntSectionSizes: {},
  ntShowFooter: true,
};

export const DEFAULT_BROWSER_PREFS: BrowserPrefs = {
  ...DEFAULT_NEW_TAB_PREFS,
  activePresetId: 'developer',
  showBookmarksBar: false,
  hiddenSidebarModules: [],
  pinnedSidebarModules: ['bookmarks', 'developer', 'settings'],
  sidebarModuleOrder: SIDEBAR_MODULES.map(m => m.id),
  customSearchEngines: [
    { id: 'mdn', name: 'MDN Web Docs', shortcut: '@mdn', urlTemplate: 'https://developer.mozilla.org/en-US/search?q=%s' },
    { id: 'github', name: 'GitHub Code', shortcut: '@gh', urlTemplate: 'https://github.com/search?q=%s' },
    { id: 'npm', name: 'npm Packages', shortcut: '@npm', urlTemplate: 'https://www.npmjs.com/search?q=%s' },
  ],
  activeCustomEngineId: null,
  customShortcuts: {},
  language: 'English (US)',
  dateFormat: 'system',
  downloadFolderLabel: 'System Downloads',
  askDownloadLocation: false,
  downloadNotifications: true,
  devWrapLines: true,
  devEditorFontSize: 13,
  devExperimental: false,
  autoSuspendEnabled: true,
  customCssNotes: '',
  customAccentHex: null,
  uiFontFamily: 'sans',
  uiScale: 100,
  uiRadius: 'soft',
  zenMode: false,
  showStartClock: true,
  clock24h: false,
  showStartFocus: true,
  showStartScratchpad: false,
  startScratchpad: '',
  dailyFocus: '',
  focusMinutes: 25,
  showStatusBar: false,
  snippets: [
    {
      id: 'snip-git-status',
      title: 'Git short status',
      content: 'git status -sb && git log -n 5 --oneline',
      createdAt: Date.now(),
    },
    {
      id: 'snip-fetch-json',
      title: 'Fetch JSON helper',
      content: 'const data = await fetch(url).then(r => { if (!r.ok) throw new Error(r.statusText); return r.json(); });',
      createdAt: Date.now(),
    },
  ],
  highContrast: false,
  underlineLinks: false,
  strongFocusRings: false,
  spellcheckEnabled: true,
};

const listeners = new Set<(next: BrowserPrefs) => void>();

function sanitizeWidgetSizes(raw: unknown): Record<string, NewTabWidgetSize> {
  if (!raw || typeof raw !== 'object') return {};
  const allowed = new Set<string>(ALL_NEW_TAB_WIDGETS);
  const out: Record<string, NewTabWidgetSize> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowed.has(key) || !val || typeof val !== 'object') continue;
    const entry = val as { colSpan?: unknown; minHeight?: unknown };
    const clean: NewTabWidgetSize = {};
    if (typeof entry.colSpan === 'number' && Number.isFinite(entry.colSpan)) {
      clean.colSpan = Math.max(1, Math.min(3, Math.round(entry.colSpan)));
    }
    if (typeof entry.minHeight === 'number' && Number.isFinite(entry.minHeight)) {
      clean.minHeight = Math.max(110, Math.min(560, Math.round(entry.minHeight)));
    }
    if (clean.colSpan !== undefined || clean.minHeight !== undefined) out[key] = clean;
  }
  return out;
}

function sanitizeSectionSizes(raw: unknown): Record<string, NewTabSectionSize> {
  if (!raw || typeof raw !== 'object') return {};
  const allowed = new Set<string>(ALL_NEW_TAB_SECTIONS);
  const out: Record<string, NewTabSectionSize> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowed.has(key) || !val || typeof val !== 'object') continue;
    const entry = val as { maxWidthPx?: unknown; minHeight?: unknown };
    const clean: NewTabSectionSize = {};
    if (typeof entry.maxWidthPx === 'number' && Number.isFinite(entry.maxWidthPx)) {
      clean.maxWidthPx = Math.max(320, Math.min(1280, Math.round(entry.maxWidthPx)));
    }
    if (typeof entry.minHeight === 'number' && Number.isFinite(entry.minHeight)) {
      clean.minHeight = Math.max(48, Math.min(560, Math.round(entry.minHeight)));
    }
    if (clean.maxWidthPx !== undefined || clean.minHeight !== undefined) out[key] = clean;
  }
  return out;
}

export function loadBrowserPrefs(): BrowserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_BROWSER_PREFS;
    const parsed = JSON.parse(raw) as Partial<BrowserPrefs>;
    const allIds = SIDEBAR_MODULES.map(m => m.id);
    const savedOrder = mergeOrderedIds(parsed.sidebarModuleOrder, allIds);
    const checklist = Array.isArray(parsed.ntChecklist)
      ? parsed.ntChecklist
          .filter(
            (item): item is NewTabChecklistItem =>
              !!item && typeof item.id === 'string' && typeof item.text === 'string' && typeof item.done === 'boolean',
          )
          .slice(0, 30)
      : DEFAULT_CHECKLIST;
    const worldClocks = Array.isArray(parsed.ntWorldClocks)
      ? parsed.ntWorldClocks.filter((tz): tz is string => typeof tz === 'string' && tz.length > 0 && tz.length < 64).slice(0, 6)
      : DEFAULT_WORLD_CLOCKS;
    const sectionSet = new Set<string>(ALL_NEW_TAB_SECTIONS);
    const hiddenSections = Array.isArray(parsed.ntHiddenSections)
      ? parsed.ntHiddenSections.filter((s): s is NewTabSectionId => typeof s === 'string' && sectionSet.has(s))
      : [];
    return {
      ...DEFAULT_BROWSER_PREFS,
      ...parsed,
      hiddenSidebarModules: Array.isArray(parsed.hiddenSidebarModules) ? parsed.hiddenSidebarModules : [],
      pinnedSidebarModules: Array.isArray(parsed.pinnedSidebarModules) ? parsed.pinnedSidebarModules : DEFAULT_BROWSER_PREFS.pinnedSidebarModules,
      sidebarModuleOrder: savedOrder,
      customSearchEngines: Array.isArray(parsed.customSearchEngines) ? parsed.customSearchEngines : DEFAULT_BROWSER_PREFS.customSearchEngines,
      customShortcuts: parsed.customShortcuts && typeof parsed.customShortcuts === 'object' ? parsed.customShortcuts : {},
      snippets: Array.isArray(parsed.snippets) ? parsed.snippets : DEFAULT_BROWSER_PREFS.snippets,
      uiScale: clampNumber(parsed.uiScale, 90, 115, 100),
      focusMinutes: clampNumber(parsed.focusMinutes, 5, 90, 25),
      ntBgColorA: sanitizeHex(parsed.ntBgColorA, DEFAULT_NEW_TAB_PREFS.ntBgColorA),
      ntBgColorB: sanitizeHex(parsed.ntBgColorB, DEFAULT_NEW_TAB_PREFS.ntBgColorB),
      ntBgAngle: clampNumber(parsed.ntBgAngle, 0, 360, DEFAULT_NEW_TAB_PREFS.ntBgAngle),
      ntBgBrightness: clampNumber(parsed.ntBgBrightness, 40, 140, 100),
      ntBgSaturation: clampNumber(parsed.ntBgSaturation, 0, 180, 100),
      ntBgVignette: clampNumber(parsed.ntBgVignette, 0, 80, 0),
      ntSearchCustomWidth:
        typeof parsed.ntSearchCustomWidth === 'number' && Number.isFinite(parsed.ntSearchCustomWidth)
          ? Math.max(260, Math.min(960, Math.round(parsed.ntSearchCustomWidth)))
          : null,
      ntHeroScale: clampNumber(parsed.ntHeroScale, 75, 145, 100),
      ntShortcutsScale: clampNumber(parsed.ntShortcutsScale, 75, 140, 100),
      ntWallpaperBlur: clampNumber(parsed.ntWallpaperBlur, 0, 28, 0),
      ntWallpaperDim: clampNumber(parsed.ntWallpaperDim, 0, 85, 45),
      ntWallpaperDataUrl: typeof parsed.ntWallpaperDataUrl === 'string' && parsed.ntWallpaperDataUrl.startsWith('data:image/') ? parsed.ntWallpaperDataUrl : null,
      ntChecklist: checklist,
      ntWorldClocks: worldClocks.length ? worldClocks : DEFAULT_WORLD_CLOCKS,
      ntWidgetOrder: mergeOrderedIds(parsed.ntWidgetOrder, ALL_NEW_TAB_WIDGETS),
      ntWidgetSizes: sanitizeWidgetSizes(parsed.ntWidgetSizes),
      ntSectionOrder: mergeOrderedIds(parsed.ntSectionOrder, ALL_NEW_TAB_SECTIONS),
      ntHiddenSections: hiddenSections,
      ntSectionSizes: sanitizeSectionSizes(parsed.ntSectionSizes),
    };
  } catch {
    return DEFAULT_BROWSER_PREFS;
  }
}

let cachedPrefs: BrowserPrefs = typeof window !== 'undefined' ? loadBrowserPrefs() : DEFAULT_BROWSER_PREFS;

export function updateBrowserPrefs(patch: Partial<BrowserPrefs>): BrowserPrefs {
  cachedPrefs = { ...cachedPrefs, ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(cachedPrefs));
  } catch {
    // Ignore storage quota errors
  }
  for (const listener of listeners) listener(cachedPrefs);
  return cachedPrefs;
}

export function resetBrowserPrefs(): BrowserPrefs {
  cachedPrefs = { ...DEFAULT_BROWSER_PREFS };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(cachedPrefs));
  } catch {
    // Ignore storage quota errors
  }
  for (const listener of listeners) listener(cachedPrefs);
  return cachedPrefs;
}

export function resetNewTabPrefs(): BrowserPrefs {
  return updateBrowserPrefs({
    ...DEFAULT_NEW_TAB_PREFS,
    // Keep user-authored checklist & scratchpad text intact on layout reset
    ntChecklist: cachedPrefs.ntChecklist,
    showStartClock: true,
    clock24h: false,
    showStartFocus: true,
    showStartScratchpad: false,
  });
}

export function useBrowserPrefs(): [BrowserPrefs, (patch: Partial<BrowserPrefs>) => void] {
  const [prefs, setPrefs] = useState<BrowserPrefs>(cachedPrefs);
  useEffect(() => {
    listeners.add(setPrefs);
    return () => {
      listeners.delete(setPrefs);
    };
  }, []);
  return [prefs, updateBrowserPrefs];
}

export function resolveCustomSearchInput(input: string, engines: CustomSearchEngine[]): string | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith('@')) return null;
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) return null;
  const shortcut = trimmed.slice(0, spaceIdx).toLowerCase();
  const query = trimmed.slice(spaceIdx + 1).trim();
  if (!query) return null;
  const engine = engines.find(e => e.shortcut.toLowerCase() === shortcut);
  if (!engine || !engine.urlTemplate.includes('%s')) return null;
  const candidate = engine.urlTemplate.replace('%s', encodeURIComponent(query));
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export async function copySnippetText(title: string, content: string, notify: (message: string) => void): Promise<void> {
  try {
    await navigator.clipboard.writeText(content);
    notify(`Copied "${title}"`);
  } catch {
    notify('Could not access clipboard');
  }
}
