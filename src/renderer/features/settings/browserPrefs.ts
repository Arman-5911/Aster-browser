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
export type NewTabBgStyle = 'theme' | 'midnight' | 'dusk' | 'nord' | 'grid' | 'amber';
export type NewTabGreetingMode = 'custom' | 'time';
export type NewTabOrnament = 'asterisk' | 'spark' | 'diamond' | 'prism' | 'ring' | 'none';
export type NewTabSearchStyle = 'rounded' | 'square' | 'minimal';
export type NewTabSearchWidth = 'compact' | 'normal' | 'wide';
export type NewTabShortcutSize = 'sm' | 'md' | 'lg';
export type NewTabShortcutLayout = 'grid' | 'cards';
export type NewTabClockStyle = 'classic' | 'digital' | 'minimal';

export interface NewTabPrefs {
  ntLayout: NewTabLayout;
  ntAlign: NewTabAlign;
  ntWidth: NewTabWidth;
  ntCardStyle: NewTabCardStyle;
  ntBgStyle: NewTabBgStyle;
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
  ntSearchPlaceholder: string;
  ntShowShortcuts: boolean;
  ntShortcutSize: NewTabShortcutSize;
  ntShortcutLayout: NewTabShortcutLayout;
  ntShowShortcutLabels: boolean;
  ntClockStyle: NewTabClockStyle;
  ntShowSnippets: boolean;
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

export const DEFAULT_NEW_TAB_PREFS: NewTabPrefs = {
  ntLayout: 'balanced',
  ntAlign: 'center',
  ntWidth: 'standard',
  ntCardStyle: 'solid',
  ntBgStyle: 'theme',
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
  ntSearchPlaceholder: 'Search the web or enter a URL',
  ntShowShortcuts: true,
  ntShortcutSize: 'md',
  ntShortcutLayout: 'grid',
  ntShowShortcutLabels: true,
  ntClockStyle: 'classic',
  ntShowSnippets: false,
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

export function loadBrowserPrefs(): BrowserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_BROWSER_PREFS;
    const parsed = JSON.parse(raw) as Partial<BrowserPrefs>;
    const allIds = SIDEBAR_MODULES.map(m => m.id);
    const savedOrder = Array.isArray(parsed.sidebarModuleOrder)
      ? parsed.sidebarModuleOrder.filter((id): id is Panel => allIds.includes(id))
      : allIds;
    for (const id of allIds) {
      if (!savedOrder.includes(id)) savedOrder.push(id);
    }
    return {
      ...DEFAULT_BROWSER_PREFS,
      ...parsed,
      hiddenSidebarModules: Array.isArray(parsed.hiddenSidebarModules) ? parsed.hiddenSidebarModules : [],
      pinnedSidebarModules: Array.isArray(parsed.pinnedSidebarModules) ? parsed.pinnedSidebarModules : DEFAULT_BROWSER_PREFS.pinnedSidebarModules,
      sidebarModuleOrder: savedOrder,
      customSearchEngines: Array.isArray(parsed.customSearchEngines) ? parsed.customSearchEngines : DEFAULT_BROWSER_PREFS.customSearchEngines,
      customShortcuts: parsed.customShortcuts && typeof parsed.customShortcuts === 'object' ? parsed.customShortcuts : {},
      snippets: Array.isArray(parsed.snippets) ? parsed.snippets : DEFAULT_BROWSER_PREFS.snippets,
      uiScale: typeof parsed.uiScale === 'number' ? Math.max(90, Math.min(115, parsed.uiScale)) : 100,
      focusMinutes: typeof parsed.focusMinutes === 'number' ? Math.max(5, Math.min(90, parsed.focusMinutes)) : 25,
      ntWallpaperBlur: typeof parsed.ntWallpaperBlur === 'number' ? Math.max(0, Math.min(28, parsed.ntWallpaperBlur)) : 0,
      ntWallpaperDim: typeof parsed.ntWallpaperDim === 'number' ? Math.max(0, Math.min(85, parsed.ntWallpaperDim)) : 45,
      ntWallpaperDataUrl: typeof parsed.ntWallpaperDataUrl === 'string' && parsed.ntWallpaperDataUrl.startsWith('data:image/') ? parsed.ntWallpaperDataUrl : null,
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
