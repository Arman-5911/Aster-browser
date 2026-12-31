import type { Settings } from './schema';
import { studioDefaults, type Studio } from './studio';
import type { Panel } from './types';

export type PresetId =
  | 'developer'
  | 'minimal'
  | 'productivity'
  | 'research'
  | 'privacy'
  | 'compact'
  | 'custom';

export interface WorkspacePreset {
  id: PresetId;
  name: string;
  tagline: string;
  highlights: string[];
  settings: Partial<Settings>;
  studio: Partial<Studio>;
  prefs?: {
    showBookmarksBar?: boolean;
    defaultDevSection?: string;
  };
}

export const WORKSPACE_PRESETS: WorkspacePreset[] = [
  {
    id: 'developer',
    name: 'Developer Workspace',
    tagline: 'Graphite chrome, vertical tabs, compact spacing, and developer actions front and center.',
    highlights: ['Dark graphite', 'Vertical tabs', 'Compact density', 'Dev toolbar'],
    settings: {
      theme: 'dark',
      accent: 'slate',
      density: 'compact',
      tabLayout: 'vertical',
      tabStyle: 'classic',
      tabClose: 'hover',
      tabFontSize: 11,
      motion: 'calm',
      sidebarVisible: true,
      showBookmarks: true,
      showRecent: true,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'graphite',
      spacing: 'compact',
      toolbarHeight: 48,
      sidebarWidth: 248,
      radius: 8,
      shadow: 'minimal',
      addressMode: 'full',
      toolbar: ['back', 'forward', 'reload', 'address', 'developer', 'split', 'screenshot', 'notes', 'downloads', 'extensions', 'menu'],
    },
    prefs: { showBookmarksBar: true, defaultDevSection: 'network' },
  },
  {
    id: 'minimal',
    name: 'Minimal Workspace',
    tagline: 'Only essential controls and a quiet start page so pages stay in focus.',
    highlights: ['Clean start', 'Essential toolbar', 'Motion off', 'Horizontal tabs'],
    settings: {
      theme: 'light',
      accent: 'forest',
      density: 'comfortable',
      tabLayout: 'horizontal',
      tabStyle: 'soft',
      tabClose: 'hover',
      motion: 'off',
      sidebarVisible: false,
      showBookmarks: false,
      showRecent: false,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'inherit',
      cleanStart: true,
      spacing: 'comfortable',
      toolbarHeight: 50,
      radius: 10,
      shadow: 'none',
      addressMode: 'centered',
      addressWidth: 560,
      toolbar: ['back', 'forward', 'address', 'menu'],
    },
    prefs: { showBookmarksBar: false },
  },
  {
    id: 'productivity',
    name: 'Productivity Workspace',
    tagline: 'Balanced layout with vertical tabs, split view, notes, reading list, and downloads within reach.',
    highlights: ['Split view ready', 'Notes & reading', 'Balanced spacing', 'Vertical tabs'],
    settings: {
      theme: 'dark',
      accent: 'forest',
      density: 'comfortable',
      tabLayout: 'vertical',
      tabStyle: 'soft',
      tabClose: 'always',
      motion: 'calm',
      sidebarVisible: true,
      showBookmarks: true,
      showRecent: true,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'graphite',
      spacing: 'balanced',
      toolbarHeight: 52,
      sidebarWidth: 256,
      radius: 10,
      shadow: 'soft',
      addressMode: 'full',
      toolbar: ['back', 'forward', 'reload', 'home', 'address', 'workspace', 'split', 'notes', 'reading', 'downloads', 'menu'],
    },
    prefs: { showBookmarksBar: true },
  },
  {
    id: 'research',
    name: 'Research Workspace',
    tagline: 'Warm paper palette, serif reader sizing, bookmarks bar, and quick access to history and notes.',
    highlights: ['Paper light', 'Serif reader', 'History & notes', 'Bookmarks bar'],
    settings: {
      theme: 'light',
      accent: 'clay',
      density: 'comfortable',
      tabLayout: 'horizontal',
      tabStyle: 'classic',
      tabClose: 'always',
      readerFont: 'serif',
      readerSize: 21,
      readerWidth: 'narrow',
      motion: 'calm',
      showBookmarks: true,
      showRecent: true,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'paper',
      font: 'humanist',
      spacing: 'comfortable',
      toolbarHeight: 52,
      radius: 9,
      shadow: 'minimal',
      addressMode: 'full',
      toolbar: ['back', 'forward', 'reload', 'address', 'reading', 'notes', 'history', 'split', 'menu'],
    },
    prefs: { showBookmarksBar: true },
  },
  {
    id: 'privacy',
    name: 'Privacy Workspace',
    tagline: 'Strict tracking protection, history paused by default, reduced motion, and vault controls pinned.',
    highlights: ['Strict protection', 'History off', 'Vault pinned', 'No animation'],
    settings: {
      theme: 'dark',
      accent: 'slate',
      density: 'compact',
      protection: 'strict',
      recordHistory: false,
      aiSiteCompatibility: false,
      tabLayout: 'horizontal',
      tabStyle: 'classic',
      motion: 'off',
      autoSleep: true,
      sleepMinutes: 10,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'midnight',
      spacing: 'compact',
      toolbarHeight: 48,
      radius: 6,
      shadow: 'none',
      addressMode: 'full',
      toolbar: ['back', 'forward', 'reload', 'address', 'privacy', 'split', 'downloads', 'menu'],
    },
    prefs: { showBookmarksBar: false },
  },
  {
    id: 'compact',
    name: 'Compact Workspace',
    tagline: 'Maximum viewport height with tight row spacing, slim toolbar, and hover tab close controls.',
    highlights: ['48px toolbar', 'Compact lists', 'Slim radius', 'Hover close'],
    settings: {
      theme: 'dark',
      accent: 'slate',
      density: 'compact',
      tabLayout: 'horizontal',
      tabStyle: 'classic',
      tabWidth: 168,
      tabFontSize: 10,
      tabClose: 'hover',
      motion: 'off',
      sidebarVisible: false,
    },
    studio: {
      ...studioDefaults(),
      interfaceStyle: 'modern',
      palette: 'graphite',
      spacing: 'compact',
      toolbarHeight: 48,
      radius: 6,
      addressMode: 'compact',
      addressWidth: 420,
      addressRadius: 5,
      tabRadius: 5,
      tabGap: 2,
      shadow: 'none',
      toolbar: ['back', 'forward', 'reload', 'address', 'tabs', 'split', 'developer', 'menu'],
    },
    prefs: { showBookmarksBar: false },
  },
  {
    id: 'custom',
    name: 'Custom Workspace',
    tagline: 'Keep your own tailored layout, theme tokens, toolbar order, and module preferences.',
    highlights: ['Manual tuning', 'Full control', 'Exportable JSON'],
    settings: {},
    studio: {},
  },
];

export interface ShortcutDefinition {
  id: string;
  label: string;
  category: 'Navigation' | 'Tabs' | 'Panels' | 'Developer';
  defaultBinding: string;
}

export const SHORTCUT_CATALOG: ShortcutDefinition[] = [
  { id: 'address', label: 'Focus address bar', category: 'Navigation', defaultBinding: 'Ctrl+L' },
  { id: 'reload', label: 'Reload current page', category: 'Navigation', defaultBinding: 'Ctrl+R' },
  { id: 'back', label: 'Navigate back', category: 'Navigation', defaultBinding: 'Alt+ArrowLeft' },
  { id: 'forward', label: 'Navigate forward', category: 'Navigation', defaultBinding: 'Alt+ArrowRight' },
  { id: 'find', label: 'Find in page', category: 'Navigation', defaultBinding: 'Ctrl+F' },
  { id: 'bookmark', label: 'Bookmark current page', category: 'Navigation', defaultBinding: 'Ctrl+D' },
  { id: 'new-tab', label: 'Open new tab', category: 'Tabs', defaultBinding: 'Ctrl+T' },
  { id: 'close-tab', label: 'Close current tab', category: 'Tabs', defaultBinding: 'Ctrl+W' },
  { id: 'restore-tab', label: 'Restore closed tab', category: 'Tabs', defaultBinding: 'Ctrl+Shift+T' },
  { id: 'split', label: 'Toggle split view', category: 'Tabs', defaultBinding: 'Ctrl+Shift+S' },
  { id: 'palette', label: 'Open command palette', category: 'Panels', defaultBinding: 'Ctrl+K' },
  { id: 'reader', label: 'Toggle reading mode', category: 'Panels', defaultBinding: 'F9' },
  { id: 'fullscreen', label: 'Toggle fullscreen', category: 'Panels', defaultBinding: 'F11' },
  { id: 'devtools', label: 'Open developer tools', category: 'Developer', defaultBinding: 'F12' },
];

export function detectShortcutConflicts(bindings: Record<string, string>): Record<string, string[]> {
  const byCombo = new Map<string, string[]>();
  for (const def of SHORTCUT_CATALOG) {
    const combo = (bindings[def.id] ?? def.defaultBinding).trim().toLowerCase();
    if (!combo) continue;
    const list = byCombo.get(combo) ?? [];
    list.push(def.id);
    byCombo.set(combo, list);
  }
  const conflicts: Record<string, string[]> = {};
  for (const ids of byCombo.values()) {
    if (ids.length > 1) {
      for (const id of ids) {
        conflicts[id] = ids.filter(other => other !== id);
      }
    }
  }
  return conflicts;
}

export interface SidebarModuleDef {
  id: Panel;
  label: string;
  group: 'browse' | 'organize' | 'developer' | 'learning' | 'system';
  desktopOnly?: boolean;
}

export const SIDEBAR_MODULES: SidebarModuleDef[] = [
  { id: 'bookmarks', label: 'Bookmarks', group: 'browse' },
  { id: 'history', label: 'History', group: 'browse' },
  { id: 'downloads', label: 'Downloads', group: 'browse' },
  { id: 'reading', label: 'Reading list', group: 'browse' },
  { id: 'organize', label: 'Workspaces', group: 'organize' },
  { id: 'sessions', label: 'Sessions', group: 'organize' },
  { id: 'notes', label: 'Notes', group: 'organize' },
  { id: 'dashboard', label: 'Widgets', group: 'organize' },
  { id: 'developer', label: 'Developer hub', group: 'developer' },
  { id: 'ai', label: 'AI assistant', group: 'learning' },
  { id: 'research', label: 'Research', group: 'learning' },
  { id: 'study', label: 'Study', group: 'learning' },
  { id: 'studio', label: 'Theme Studio', group: 'system' },
  { id: 'privacy', label: 'Privacy & security', group: 'system' },
  { id: 'vault', label: 'Password vault', group: 'system' },
  { id: 'performance', label: 'Performance', group: 'system' },
  { id: 'extensions', label: 'Extensions', group: 'system', desktopOnly: true },
  { id: 'settings', label: 'Settings', group: 'system' },
];
