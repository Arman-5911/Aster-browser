import { commandSchema, settingsSchema, type Command, type Settings } from '../shared/schema';
import { resolveInput, settingsPanel } from '../shared/navigation';
import {
  emptySplit,
  splitCount,
  type Group,
  type Split,
  type WorkspaceInfo,
} from '../shared/workspace';
import {
  emptyStats,
  permissionDefaults,
  type PermissionValue,
  type SitePermission,
} from '../shared/privacy';
import { buildAIMessages, type AISource, type Learning } from '../shared/ai';
import type { Credential } from '../shared/vault';
import type { Bridge, Panel, Snapshot, Tab, Bookmark, HistoryEntry, Download } from '../shared/types';
import type { Note, ReadingItem } from '../shared/productivity';
import type { ExtensionInfo } from '../shared/extensions';
import type { RequestRecord } from '../shared/developer';
import type { WallpaperAsset } from '../shared/studioAdvanced';
import { LruCache } from '../shared/cache';
import { isHttpUrl } from '../shared/format';

const STORAGE_KEY = 'aster-browser-web-v1';
const VAULT_KEY = 'aster-browser-vault-v1';

const wallpaperDataUrls = new Map<string, string>();
const legacyWallpaperUrls = new Map<string, string>();
let webModeActive = false;

export function isWebMode(): boolean {
  return webModeActive;
}

export function resolveWallpaperSrc(id: string | null | undefined, kind: 'legacy' | 'asset' = 'legacy'): string | null {
  if (!id) return null;
  if (kind === 'legacy') {
    return legacyWallpaperUrls.get(id) ?? null;
  }
  return wallpaperDataUrls.get(id) ?? null;
}

interface StoredWorkspace {
  id: string;
  name: string;
  color: WorkspaceInfo['color'];
  theme: WorkspaceInfo['theme'];
  recordHistory: boolean;
  temporary: boolean;
  activeId: string;
  groups: Group[];
  tabs: (Tab & { history: string[]; historyIndex: number })[];
  closedTabs: (Tab & { history: string[]; historyIndex: number })[];
  split: Split;
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  downloads: Download[];
  notes: Note[];
  readingList: ReadingItem[];
  learning: Learning;
  exceptions: string[];
  permissions: Record<string, Partial<Record<SitePermission, PermissionValue>>>;
}

interface StoredSession {
  id: string;
  name: string;
  updated_at: number;
  workspaces: StoredWorkspace[];
}

interface VaultRecord {
  salt: string;
  iv: string;
  ciphertext: string;
}

interface PersistedState {
  settings: Settings;
  activeWorkspaceId: string;
  workspaces: StoredWorkspace[];
  sessions: StoredSession[];
  legacyWallpaperData?: Record<string, string>;
}

const uuid = () => crypto.randomUUID();
const isHttp = isHttpUrl;
const originOf = (url: string) => {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.origin : '';
  } catch {
    return '';
  }
};
const titleForUrl = (url: string) => {
  if (url === 'aster://newtab') return 'New Tab';
  const sp = settingsPanel(url);
  if (sp) return `Aster ${sp[0].toUpperCase()}${sp.slice(1)}`;
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '') || url;
  } catch {
    return url;
  }
};

function makeTab(workspaceId: string, url = 'aster://newtab', groupId: string | null = null): Tab & { history: string[]; historyIndex: number } {
  return {
    id: uuid(),
    title: titleForUrl(url),
    url,
    loading: false,
    canGoBack: false,
    canGoForward: false,
    pinned: false,
    muted: false,
    zoom: 1,
    workspaceId,
    groupId,
    floating: false,
    alwaysOnTop: false,
    history: [url],
    historyIndex: 0,
  };
}

function makeWorkspace(name: string, color: WorkspaceInfo['color'], id: string = uuid(), temporary = false): StoredWorkspace {
  const tab = makeTab(id);
  return {
    id,
    name,
    color,
    theme: 'inherit',
    recordHistory: !temporary,
    temporary,
    activeId: tab.id,
    groups: [],
    tabs: [tab],
    closedTabs: [],
    split: emptySplit(),
    bookmarks: [],
    history: [],
    downloads: [],
    notes: [],
    readingList: [],
    learning: { sources: [], cards: [], sessions: [] },
    exceptions: [],
    permissions: {},
  };
}

function defaultPersistedState(): PersistedState {
  const personal = makeWorkspace('Personal', 'forest', 'default', false);
  return {
    settings: settingsSchema.parse({}),
    activeWorkspaceId: personal.id,
    workspaces: [personal],
    sessions: [],
    legacyWallpaperData: {},
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const settings = settingsSchema.parse(parsed.settings ?? {});
    const workspaces = Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0
      ? parsed.workspaces.filter(w => !w.temporary)
      : defaultPersistedState().workspaces;
    if (workspaces.length === 0) return defaultPersistedState();
    const activeWorkspaceId = workspaces.some(w => w.id === parsed.activeWorkspaceId)
      ? parsed.activeWorkspaceId!
      : workspaces[0].id;
    if (parsed.legacyWallpaperData) {
      for (const [k, v] of Object.entries(parsed.legacyWallpaperData)) {
        legacyWallpaperUrls.set(k, v);
      }
    }
    return {
      settings,
      activeWorkspaceId,
      workspaces: workspaces.map(w => ({
        ...w,
        closedTabs: w.closedTabs ?? [],
        notes: w.notes ?? [],
        readingList: w.readingList ?? [],
        downloads: w.downloads ?? [],
        bookmarks: w.bookmarks ?? [],
        history: w.history ?? [],
        learning: w.learning ?? { sources: [], cards: [], sessions: [] },
        exceptions: w.exceptions ?? [],
        permissions: w.permissions ?? {},
        split: w.split ?? emptySplit(),
        groups: w.groups ?? [],
        tabs: (w.tabs?.length ? w.tabs : [makeTab(w.id)]).map(t => ({
          ...t,
          history: t.history?.length ? t.history : [t.url],
          historyIndex: typeof t.historyIndex === 'number' ? t.historyIndex : 0,
        })),
      })),
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      legacyWallpaperData: parsed.legacyWallpaperData ?? {},
    };
  } catch {
    return defaultPersistedState();
  }
}

function saveState(state: PersistedState) {
  try {
    const persistent: PersistedState = {
      settings: state.settings,
      activeWorkspaceId: state.workspaces.some(w => !w.temporary && w.id === state.activeWorkspaceId)
        ? state.activeWorkspaceId
        : (state.workspaces.find(w => !w.temporary)?.id ?? 'default'),
      workspaces: state.workspaces.filter(w => !w.temporary),
      sessions: state.sessions,
      legacyWallpaperData: state.legacyWallpaperData,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistent));
  } catch {
    // Ignore quota errors (e.g., very large wallpapers)
  }
}

function b64encode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64decode(text: string): Uint8Array {
  const bin = atob(text);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deriveKey(master: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(master), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptVault(master: string, entries: Credential[]): Promise<VaultRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(master, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(entries));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
  return { salt: b64encode(salt), iv: b64encode(iv), ciphertext: b64encode(encrypted) };
}

async function decryptVault(master: string, record: VaultRecord): Promise<Credential[]> {
  const salt = b64decode(record.salt);
  const iv = b64decode(record.iv);
  const ciphertext = b64decode(record.ciphertext);
  const key = await deriveKey(master, salt);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ciphertext as BufferSource);
  return JSON.parse(new TextDecoder().decode(decrypted)) as Credential[];
}

function loadVaultRecord(): VaultRecord | null {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    return raw ? (JSON.parse(raw) as VaultRecord) : null;
  } catch {
    return null;
  }
}

function saveVaultRecord(record: VaultRecord) {
  localStorage.setItem(VAULT_KEY, JSON.stringify(record));
}

function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    };
    input.oncancel = () => {
      resolve(null);
      input.remove();
    };
    document.body.appendChild(input);
    input.click();
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function installWebBridge(): Bridge {
  webModeActive = true;
  const data = loadState();
  let panel: Panel = 'none';
  let chromeHidden = false;
  let sidebarCollapsed = false;
  let vaultEntries: Credential[] | null = null;
  let vaultMaster: string | null = null;
  let vaultInvalid = false;
  let extensions: ExtensionInfo[] = [];
  let aiConfig: Snapshot['ai']['config'] = { provider: 'disabled', endpoint: '', model: '', maxTokens: 1024 };
  let aiKey = '';
  let aiSources: AISource[] = [];
  let aiPreview: Snapshot['ai']['preview'] = undefined;
  let aiBusy = false;
  let aiAnswer = '';
  let aiAnswerSources: AISource[] = [];
  let aiError = '';
  let aiCached = false;
  let aiHistory: Snapshot['ai']['history'] = [];
  const aiCache = new LruCache<string, string>(20);
  let aiAbort: AbortController | null = null;
  let focus: Snapshot['ai']['focus'] = undefined;
  let devRecording = false;
  let devRequests: RequestRecord[] = [];
  let devResponsive: Snapshot['developer']['responsive'] = undefined;
  let devMessage = '';
  let requestSeq = 1;
  let currentArticle: Snapshot['article'] = undefined;

  const listeners = new Set<(state: Snapshot) => void>();
  const shortcutListeners = new Set<(action: string) => void>();

  const activeWorkspace = () =>
    data.workspaces.find(w => w.id === data.activeWorkspaceId) ?? data.workspaces[0];

  const activeTab = () => {
    const ws = activeWorkspace();
    return ws.tabs.find(t => t.id === ws.activeId) ?? ws.tabs[0];
  };

  const toSnapshot = (): Snapshot => {
    const ws = activeWorkspace();
    const tab = activeTab();
    const origin = originOf(tab.url);
    const wsPermissions = ws.permissions[origin] ?? {};
    const permissions = { ...permissionDefaults, ...wsPermissions };
    const perfMem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const memoryMB = perfMem ? Math.round(perfMem.usedJSHeapSize / 1048576) : Math.max(48, ws.tabs.length * 18 + 34);
    const vaultRecord = loadVaultRecord();

    return {
      performance: {
        processes: Math.max(2, ws.tabs.filter(t => !t.sleeping).length + 1),
        memoryMB,
        cpu: 0,
        sampledAt: Date.now(),
      },
      extensions: {
        items: extensions,
        busy: false,
        error: '',
      },
      ai: {
        config: aiConfig,
        keySet: !!aiKey,
        answerSources: aiAnswerSources,
        sources: aiSources,
        preview: aiPreview,
        busy: aiBusy,
        answer: aiAnswer,
        error: aiError,
        cached: aiCached,
        history: aiHistory,
        cacheCount: aiCache.size,
        learning: ws.learning,
        focus,
      },
      chromeHidden,
      sidebarCollapsed,
      system: {
        onBattery: false,
        memoryTotal: 8 * 1024 ** 3,
        memoryFree: 4 * 1024 ** 3,
        cpuCount: navigator.hardwareConcurrency || 4,
      },
      tabs: ws.tabs.map(({ history: _h, historyIndex: _hi, ...rest }) => rest),
      activeId: tab.id,
      panel,
      settings: data.settings,
      bookmarks: ws.bookmarks,
      history: ws.history,
      downloads: ws.downloads,
      platform: navigator.platform || 'web',
      workspaces: data.workspaces.map(({ id, name, color, theme, recordHistory, activeId, groups, split, tabs, temporary }) => ({
        id,
        name,
        color,
        theme,
        recordHistory,
        activeId,
        groups,
        split,
        tabCount: tabs.length,
        temporary,
      })),
      activeWorkspaceId: ws.id,
      sessions: data.sessions.map(({ id, name, updated_at }) => ({ id, name, updated_at })),
      recoveryPending: false,
      privacy: {
        origin,
        mode: data.settings.protection,
        exception: ws.exceptions.includes(origin),
        automaticCompatibility: data.settings.aiSiteCompatibility,
        temporary: ws.temporary,
        stats: emptyStats(),
        permissions,
        filters: { ready: true, retrievedAt: new Date().toISOString() },
        cookies: [],
        cookiesLoaded: true,
      },
      permissionPrompts: [],
      notes: ws.notes,
      readingList: ws.readingList,
      article: currentArticle,
      developer: {
        recording: devRecording,
        requests: devRequests,
        responsive: devResponsive,
        message: devMessage,
      },
      vault: {
        exists: !!vaultRecord,
        locked: vaultEntries === null,
        deviceAvailable: false,
        deviceEnabled: false,
        invalid: vaultInvalid,
        entries: (vaultEntries ?? []).map(({ password: _pw, ...rest }) => rest),
      },
    };
  };

  const emit = () => {
    saveState(data);
    const snap = toSnapshot();
    for (const listener of listeners) listener(snap);
  };

  const recordVisit = (ws: StoredWorkspace, url: string, title: string) => {
    if (ws.temporary || !data.settings.recordHistory || !ws.recordHistory || !isHttp(url)) return;
    ws.history = [{ id: uuid(), title, url, visited_at: Date.now() }, ...ws.history].slice(0, 300);
  };

  const syncTabFlags = (tab: StoredWorkspace['tabs'][number]) => {
    tab.canGoBack = tab.historyIndex > 0;
    tab.canGoForward = tab.historyIndex < tab.history.length - 1;
    tab.title = titleForUrl(tab.url);
  };

  const ensureSplitValid = (ws: StoredWorkspace) => {
    const needed = splitCount(ws.split.mode);
    if (needed === 0) {
      ws.split = { ...ws.split, tabs: [] };
      return;
    }
    const existing = ws.split.tabs.filter(id => ws.tabs.some(t => t.id === id));
    while (existing.length < needed) {
      const candidate = ws.tabs.find(t => !existing.includes(t.id));
      if (candidate) {
        existing.push(candidate.id);
      } else {
        const extra = makeTab(ws.id);
        ws.tabs.push(extra);
        existing.push(extra.id);
      }
    }
    ws.split = { ...ws.split, tabs: existing.slice(0, needed) };
  };

  const navigateTab = (ws: StoredWorkspace, tab: StoredWorkspace['tabs'][number], rawInput: string) => {
    const url = resolveInput(rawInput, data.settings.searchEngine);
    const internalPanel = settingsPanel(url);
    tab.history = tab.history.slice(0, tab.historyIndex + 1);
    tab.history.push(url);
    tab.historyIndex = tab.history.length - 1;
    tab.url = url;
    tab.error = undefined;
    tab.sleeping = false;
    tab.loading = false;
    syncTabFlags(tab);
    panel = internalPanel ?? 'none';
    if (isHttp(url)) {
      recordVisit(ws, url, tab.title);
      if (devRecording) {
        devRequests = [
          {
            id: requestSeq++,
            url,
            method: 'GET',
            type: 'document',
            status: 200,
            elapsed: 120,
            result: 'ok',
            started: Date.now(),
          },
          ...devRequests,
        ].slice(0, 200);
      }
    }
  };

  const handleCommand = async (raw: Command): Promise<{ ok: boolean; error?: string }> => {
    const parsed = commandSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid command.' };
    const cmd = parsed.data;
    const ws = activeWorkspace();
    const tab = activeTab();

    try {
      switch (cmd.type) {
        case 'startup-ready':
          return { ok: true };

        case 'new-tab': {
          const url = cmd.url ? resolveInput(cmd.url, data.settings.searchEngine) : 'aster://newtab';
          const created = makeTab(ws.id, url);
          ws.tabs.push(created);
          ws.activeId = created.id;
          panel = settingsPanel(url) ?? 'none';
          if (isHttp(url)) recordVisit(ws, url, created.title);
          emit();
          return { ok: true };
        }

        case 'select-tab': {
          const next = ws.tabs.find(t => t.id === cmd.id);
          if (!next) return { ok: false, error: 'Tab not found.' };
          ws.activeId = next.id;
          next.sleeping = false;
          panel = settingsPanel(next.url) ?? 'none';
          emit();
          return { ok: true };
        }

        case 'close-tab': {
          const idx = ws.tabs.findIndex(t => t.id === cmd.id);
          if (idx === -1) return { ok: false, error: 'Tab not found.' };
          const [removed] = ws.tabs.splice(idx, 1);
          ws.closedTabs = [removed, ...ws.closedTabs].slice(0, 20);
          if (ws.tabs.length === 0) {
            const replacement = makeTab(ws.id);
            ws.tabs.push(replacement);
            ws.activeId = replacement.id;
          } else if (ws.activeId === cmd.id) {
            ws.activeId = ws.tabs[Math.min(idx, ws.tabs.length - 1)].id;
          }
          ensureSplitValid(ws);
          const nextActive = activeTab();
          panel = settingsPanel(nextActive.url) ?? 'none';
          emit();
          return { ok: true };
        }

        case 'duplicate-tab': {
          const src = ws.tabs.find(t => t.id === cmd.id);
          if (!src) return { ok: false, error: 'Tab not found.' };
          const copy = { ...src, id: uuid(), history: [...src.history] };
          ws.tabs.push(copy);
          ws.activeId = copy.id;
          emit();
          return { ok: true };
        }

        case 'pin-tab': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (!target) return { ok: false, error: 'Tab not found.' };
          target.pinned = !target.pinned;
          emit();
          return { ok: true };
        }

        case 'mute-tab': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (!target) return { ok: false, error: 'Tab not found.' };
          target.muted = !target.muted;
          emit();
          return { ok: true };
        }

        case 'sleep-tab': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (!target || target.id === ws.activeId || target.pinned || target.floating || ws.temporary) {
            return { ok: false, error: 'This tab cannot be put to sleep right now.' };
          }
          target.sleeping = true;
          emit();
          return { ok: true };
        }

        case 'reorder-tab': {
          const from = ws.tabs.findIndex(t => t.id === cmd.id);
          const to = ws.tabs.findIndex(t => t.id === cmd.target);
          if (from === -1 || to === -1) return { ok: false };
          const [moved] = ws.tabs.splice(from, 1);
          ws.tabs.splice(to, 0, moved);
          emit();
          return { ok: true };
        }

        case 'restore-tab': {
          const restored = ws.closedTabs.shift();
          if (!restored) return { ok: false, error: 'No closed tabs to restore.' };
          ws.tabs.push(restored);
          ws.activeId = restored.id;
          panel = settingsPanel(restored.url) ?? 'none';
          emit();
          return { ok: true };
        }

        case 'navigate': {
          if (focus && Date.now() < focus.ends) {
            try {
              const targetUrl = resolveInput(cmd.input, data.settings.searchEngine);
              const origin = originOf(targetUrl);
              if (origin && focus.blocked.includes(origin)) {
                return { ok: false, error: 'This site is blocked during your focus session.' };
              }
            } catch {
              // handled below
            }
          }
          navigateTab(ws, tab, cmd.input);
          emit();
          return { ok: true };
        }

        case 'back': {
          if (tab.historyIndex > 0) {
            tab.historyIndex--;
            tab.url = tab.history[tab.historyIndex];
            syncTabFlags(tab);
            panel = settingsPanel(tab.url) ?? 'none';
            emit();
          }
          return { ok: true };
        }

        case 'forward': {
          if (tab.historyIndex < tab.history.length - 1) {
            tab.historyIndex++;
            tab.url = tab.history[tab.historyIndex];
            syncTabFlags(tab);
            panel = settingsPanel(tab.url) ?? 'none';
            emit();
          }
          return { ok: true };
        }

        case 'reload': {
          tab.loading = true;
          emit();
          setTimeout(() => {
            tab.loading = false;
            emit();
          }, 220);
          return { ok: true };
        }

        case 'stop': {
          tab.loading = false;
          emit();
          return { ok: true };
        }

        case 'home': {
          navigateTab(ws, tab, data.settings.home);
          emit();
          return { ok: true };
        }

        case 'bookmark': {
          if (!isHttp(tab.url) || ws.temporary) return { ok: false, error: 'Only web pages in persistent workspaces can be bookmarked.' };
          if (!ws.bookmarks.some(b => b.url === tab.url)) {
            ws.bookmarks = [{ id: uuid(), title: tab.title, url: tab.url, created_at: Date.now() }, ...ws.bookmarks].slice(0, 500);
          }
          emit();
          return { ok: true };
        }

        case 'bookmarks-import': {
          if (ws.temporary) return { ok: false, error: 'Private workspaces cannot import bookmarks.' };
          const seen = new Set(ws.bookmarks.map(b => b.url));
          const added = cmd.items
            .filter(item => isHttp(item.url) && !seen.has(item.url) && (seen.add(item.url), true))
            .map(item => ({ id: uuid(), title: item.title, url: item.url, created_at: Date.now() }));
          if (added.length) ws.bookmarks = [...added, ...ws.bookmarks].slice(0, 500);
          emit();
          return { ok: true };
        }

        case 'remove-bookmark': {
          ws.bookmarks = ws.bookmarks.filter(b => b.id !== cmd.id);
          emit();
          return { ok: true };
        }

        case 'clear-history': {
          ws.history = [];
          emit();
          return { ok: true };
        }

        case 'clear-cookies':
        case 'clear-cache':
        case 'site-data-clear':
        case 'cookies-refresh':
          emit();
          return { ok: true };

        case 'settings': {
          data.settings = cmd.value;
          emit();
          return { ok: true };
        }

        case 'settings-patch': {
          data.settings = settingsSchema.parse({ ...data.settings, ...cmd.value });
          emit();
          return { ok: true };
        }

        case 'panel': {
          panel = cmd.value;
          if (cmd.value === 'reader' && !currentArticle && isHttp(tab.url)) {
            currentArticle = {
              tabId: tab.id,
              title: tab.title,
              byline: originOf(tab.url),
              url: tab.url,
              text: `Reader view is available for pages loaded inside Aster.\n\nBecause browsers restrict cross-origin frame access in web mode, open ${tab.url} directly or paste excerpts into AI Assistant / Research to read and annotate them cleanly.`,
            };
          }
          emit();
          return { ok: true };
        }

        case 'chrome-state': {
          if (typeof cmd.toolbar === 'boolean') chromeHidden = cmd.toolbar;
          if (typeof cmd.sidebar === 'boolean') sidebarCollapsed = cmd.sidebar;
          emit();
          return { ok: true };
        }

        case 'zoom': {
          tab.zoom = cmd.delta === 0 ? 1 : Math.max(0.5, Math.min(2.5, Number((tab.zoom + cmd.delta).toFixed(2))));
          emit();
          return { ok: true };
        }

        case 'fullscreen': {
          if (document.fullscreenElement) {
            await document.exitFullscreen().catch(() => {});
          } else {
            await document.documentElement.requestFullscreen().catch(() => {});
          }
          return { ok: true };
        }

        case 'print': {
          window.print();
          return { ok: true };
        }

        case 'save-page': {
          triggerDownload(`${titleForUrl(tab.url).replace(/[^a-z0-9-_]+/gi, '-')}.txt`, tab.url);
          ws.downloads = [
            { id: uuid(), filename: `${titleForUrl(tab.url)}.txt`, url: tab.url, path: '', received: tab.url.length, total: tab.url.length, state: 'completed', started_at: Date.now() },
            ...ws.downloads,
          ];
          emit();
          return { ok: true };
        }

        case 'open-file': {
          const file = await pickFile('*/*');
          if (!file) return { ok: true };
          const url = URL.createObjectURL(file);
          const created = makeTab(ws.id, url);
          created.title = file.name;
          ws.tabs.push(created);
          ws.activeId = created.id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'devtools': {
          panel = 'developer';
          emit();
          return { ok: true };
        }

        case 'new-window': {
          const next = makeTab(ws.id);
          ws.tabs.push(next);
          ws.activeId = next.id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'minimize':
        case 'maximize':
        case 'close-window':
          return { ok: true };

        case 'find':
          return { ok: true };

        case 'download-action': {
          const dl = ws.downloads.find(d => d.id === cmd.id);
          if (!dl) return { ok: false };
          if (cmd.action === 'cancel') dl.state = 'cancelled';
          if (cmd.action === 'pause') dl.state = 'paused';
          if (cmd.action === 'resume') dl.state = 'progressing';
          if (cmd.action === 'open' && isHttp(dl.url)) window.open(dl.url, '_blank', 'noopener,noreferrer');
          emit();
          return { ok: true };
        }

        case 'workspace-create': {
          if (data.workspaces.length >= 20) return { ok: false, error: 'Maximum of 20 workspaces reached.' };
          const created = makeWorkspace(cmd.name, cmd.color);
          data.workspaces.push(created);
          data.activeWorkspaceId = created.id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'workspace-update': {
          const target = data.workspaces.find(w => w.id === cmd.id);
          if (!target) return { ok: false };
          target.name = cmd.name;
          target.color = cmd.color;
          target.theme = cmd.theme;
          target.recordHistory = target.temporary ? false : cmd.recordHistory;
          emit();
          return { ok: true };
        }

        case 'workspace-switch': {
          if (!data.workspaces.some(w => w.id === cmd.id)) return { ok: false };
          data.activeWorkspaceId = cmd.id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'workspace-delete': {
          const idx = data.workspaces.findIndex(w => w.id === cmd.id);
          if (idx === -1) return { ok: false };
          const target = data.workspaces[idx];
          if (!target.temporary && data.workspaces.filter(w => !w.temporary).length <= 1) {
            return { ok: false, error: 'Keep at least one persistent workspace.' };
          }
          data.workspaces.splice(idx, 1);
          if (data.activeWorkspaceId === cmd.id) {
            data.activeWorkspaceId = data.workspaces[0].id;
          }
          emit();
          return { ok: true };
        }

        case 'temporary-create':
        case 'private-window': {
          if (data.workspaces.length >= 20) return { ok: false, error: 'Maximum of 20 workspaces reached.' };
          const temp = makeWorkspace('Private container', 'lavender', uuid(), true);
          data.workspaces.push(temp);
          data.activeWorkspaceId = temp.id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'tab-move': {
          const dest = data.workspaces.find(w => w.id === cmd.workspaceId);
          if (!dest || dest.id === ws.id) return { ok: true };
          const idx = ws.tabs.findIndex(t => t.id === cmd.id);
          if (idx === -1) return { ok: false };
          const [moved] = ws.tabs.splice(idx, 1);
          moved.workspaceId = dest.id;
          moved.groupId = null;
          dest.tabs.push(moved);
          if (ws.tabs.length === 0) {
            const replacement = makeTab(ws.id);
            ws.tabs.push(replacement);
            ws.activeId = replacement.id;
          } else if (ws.activeId === moved.id) {
            ws.activeId = ws.tabs[0].id;
          }
          ensureSplitValid(ws);
          emit();
          return { ok: true };
        }

        case 'group-create': {
          const group: Group = { id: uuid(), name: cmd.name, color: cmd.color, icon: cmd.icon, collapsed: false };
          ws.groups.push(group);
          tab.groupId = group.id;
          emit();
          return { ok: true };
        }

        case 'group-update': {
          ws.groups = ws.groups.map(g => (g.id === cmd.value.id ? cmd.value : g));
          emit();
          return { ok: true };
        }

        case 'group-toggle': {
          ws.groups = ws.groups.map(g => (g.id === cmd.id ? { ...g, collapsed: !g.collapsed } : g));
          emit();
          return { ok: true };
        }

        case 'group-delete': {
          ws.groups = ws.groups.filter(g => g.id !== cmd.id);
          ws.tabs = ws.tabs.map(t => (t.groupId === cmd.id ? { ...t, groupId: null } : t));
          emit();
          return { ok: true };
        }

        case 'group-move': {
          const dest = data.workspaces.find(w => w.id === cmd.workspaceId);
          if (!dest || dest.id === ws.id) return { ok: true };
          const group = ws.groups.find(g => g.id === cmd.id);
          if (!group) return { ok: false };
          ws.groups = ws.groups.filter(g => g.id !== cmd.id);
          dest.groups.push(group);
          const groupTabs = ws.tabs.filter(t => t.groupId === cmd.id);
          ws.tabs = ws.tabs.filter(t => t.groupId !== cmd.id);
          for (const gt of groupTabs) {
            gt.workspaceId = dest.id;
            dest.tabs.push(gt);
          }
          if (ws.tabs.length === 0) {
            const replacement = makeTab(ws.id);
            ws.tabs.push(replacement);
            ws.activeId = replacement.id;
          }
          emit();
          return { ok: true };
        }

        case 'tab-group': {
          ws.tabs = ws.tabs.map(t => (t.id === cmd.id ? { ...t, groupId: cmd.groupId } : t));
          emit();
          return { ok: true };
        }

        case 'split-set': {
          ws.split = { ...ws.split, mode: cmd.mode };
          ensureSplitValid(ws);
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'split-tab': {
          if (!ws.tabs.some(t => t.id === cmd.id)) return { ok: false };
          const tabs = [...ws.split.tabs];
          tabs[cmd.index] = cmd.id;
          ws.split = { ...ws.split, tabs };
          emit();
          return { ok: true };
        }

        case 'split-resize': {
          ws.split = { ...ws.split, x: cmd.x, y: cmd.y };
          emit();
          return { ok: true };
        }

        case 'split-drag':
          return { ok: true };

        case 'float-tab': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (target) target.floating = true;
          emit();
          return { ok: true };
        }

        case 'dock-tab': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (target) target.floating = false;
          emit();
          return { ok: true };
        }

        case 'float-top': {
          const target = ws.tabs.find(t => t.id === cmd.id);
          if (target) target.alwaysOnTop = cmd.value;
          emit();
          return { ok: true };
        }

        case 'session-save': {
          if (ws.temporary) return { ok: false, error: 'Switch to a persistent workspace to save sessions.' };
          const clone = JSON.parse(JSON.stringify(data.workspaces.filter(w => !w.temporary))) as StoredWorkspace[];
          data.sessions = [{ id: uuid(), name: cmd.name, updated_at: Date.now(), workspaces: clone }, ...data.sessions];
          emit();
          return { ok: true };
        }

        case 'session-restore': {
          const session = data.sessions.find(s => s.id === cmd.id);
          if (!session) return { ok: false };
          const restored = (JSON.parse(JSON.stringify(session.workspaces)) as StoredWorkspace[]).map(w => ({
            ...w,
            id: uuid(),
          }));
          data.workspaces.push(...restored);
          if (restored[0]) data.activeWorkspaceId = restored[0].id;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'session-delete': {
          data.sessions = data.sessions.filter(s => s.id !== cmd.id);
          emit();
          return { ok: true };
        }

        case 'recovery':
          return { ok: true };

        case 'permission-set': {
          const origin = originOf(tab.url);
          if (!origin) return { ok: false, error: 'Open a website to edit site permissions.' };
          ws.permissions[origin] = { ...(ws.permissions[origin] ?? {}), [cmd.permission]: cmd.value };
          emit();
          return { ok: true };
        }

        case 'permission-reset': {
          const origin = originOf(tab.url);
          if (origin) delete ws.permissions[origin];
          emit();
          return { ok: true };
        }

        case 'permission-answer':
          return { ok: true };

        case 'site-exception': {
          const origin = originOf(tab.url);
          if (!origin) return { ok: false };
          ws.exceptions = cmd.disabled
            ? [...new Set([...ws.exceptions, origin])]
            : ws.exceptions.filter(o => o !== origin);
          emit();
          return { ok: true };
        }

        case 'cookie-remove':
          return { ok: true };

        case 'note-save': {
          if (ws.temporary) return { ok: false, error: 'Notes are disabled in temporary containers.' };
          const now = Date.now();
          if (cmd.id) {
            ws.notes = ws.notes.map(n => (n.id === cmd.id ? { ...n, title: cmd.title, body: cmd.body, updated_at: now } : n));
          } else {
            ws.notes = [{ id: uuid(), title: cmd.title, body: cmd.body, updated_at: now }, ...ws.notes];
          }
          emit();
          return { ok: true };
        }

        case 'note-delete': {
          ws.notes = ws.notes.filter(n => n.id !== cmd.id);
          emit();
          return { ok: true };
        }

        case 'reading-add': {
          if (ws.temporary || !isHttp(tab.url)) return { ok: false };
          if (!ws.readingList.some(r => r.url === tab.url)) {
            ws.readingList = [{ id: uuid(), title: tab.title, url: tab.url, is_read: 0, created_at: Date.now() }, ...ws.readingList];
          }
          emit();
          return { ok: true };
        }

        case 'reading-mark': {
          ws.readingList = ws.readingList.map(r => (r.id === cmd.id ? { ...r, is_read: cmd.read ? 1 : 0 } : r));
          emit();
          return { ok: true };
        }

        case 'reading-delete': {
          ws.readingList = ws.readingList.filter(r => r.id !== cmd.id);
          emit();
          return { ok: true };
        }

        case 'wallpaper-import': {
          const file = await pickFile('image/png,image/jpeg,image/webp');
          if (!file) return { ok: true };
          const dataUrl = await fileToDataUrl(file);
          const id = uuid();
          legacyWallpaperUrls.set(id, dataUrl);
          data.legacyWallpaperData = { ...(data.legacyWallpaperData ?? {}), [id]: dataUrl };
          data.settings = settingsSchema.parse({ ...data.settings, wallpaper: id });
          emit();
          return { ok: true };
        }

        case 'wallpaper-remove': {
          data.settings = settingsSchema.parse({ ...data.settings, wallpaper: null });
          emit();
          return { ok: true };
        }

        case 'wallpaper-asset-import': {
          const accept = cmd.kind === 'video' ? 'video/mp4,video/webm' : 'image/png,image/jpeg,image/webp';
          const file = await pickFile(accept);
          if (!file) return { ok: true };
          const id = uuid();
          const url = cmd.kind === 'video' ? URL.createObjectURL(file) : await fileToDataUrl(file);
          wallpaperDataUrls.set(id, url);
          const asset: WallpaperAsset = {
            id,
            kind: cmd.kind,
            format: cmd.kind === 'video' ? (file.type === 'video/webm' ? 'webm' : 'mp4') : 'jpg',
            name: file.name.slice(0, 80),
            brightness: 0.5,
            color: '#6b7f78',
          };
          data.settings = settingsSchema.parse({
            ...data.settings,
            wallpaperAssets: [...data.settings.wallpaperAssets, asset].slice(0, 8),
          });
          emit();
          return { ok: true };
        }

        case 'wallpaper-asset-remove': {
          wallpaperDataUrls.delete(cmd.id);
          data.settings = settingsSchema.parse({
            ...data.settings,
            wallpaperAssets: data.settings.wallpaperAssets.filter(a => a.id !== cmd.id),
          });
          emit();
          return { ok: true };
        }

        case 'theme-export': {
          triggerDownload(`${cmd.value.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'aster-theme'}.json`, JSON.stringify(cmd.value, null, 2), 'application/json');
          return { ok: true };
        }

        case 'inspector-record': {
          devRecording = cmd.enabled;
          devMessage = cmd.enabled ? 'Recording tab navigation metadata.' : 'Inspector stopped.';
          emit();
          return { ok: true };
        }

        case 'inspector-clear': {
          devRequests = [];
          devMessage = 'Requests cleared.';
          emit();
          return { ok: true };
        }

        case 'responsive': {
          devResponsive = cmd.size ?? undefined;
          panel = 'none';
          emit();
          return { ok: true };
        }

        case 'screenshot': {
          devMessage = 'Use your browser or OS screenshot tool in the web preview.';
          emit();
          return { ok: true };
        }

        case 'json-copy': {
          await navigator.clipboard.writeText(cmd.text);
          devMessage = 'Copied JSON output to clipboard.';
          emit();
          return { ok: true };
        }

        case 'vault-create': {
          const encrypted = await encryptVault(cmd.master, []);
          saveVaultRecord(encrypted);
          vaultMaster = cmd.master;
          vaultEntries = [];
          vaultInvalid = false;
          emit();
          return { ok: true };
        }

        case 'vault-unlock': {
          const record = loadVaultRecord();
          if (!record) return { ok: false, error: 'No vault exists yet.' };
          try {
            vaultEntries = await decryptVault(cmd.master, record);
            vaultMaster = cmd.master;
            vaultInvalid = false;
            emit();
            return { ok: true };
          } catch {
            return { ok: false, error: 'Incorrect master password.' };
          }
        }

        case 'vault-lock': {
          vaultEntries = null;
          vaultMaster = null;
          emit();
          return { ok: true };
        }

        case 'vault-save': {
          if (!vaultEntries || !vaultMaster) return { ok: false, error: 'Unlock the vault first.' };
          const idx = vaultEntries.findIndex(e => e.id === cmd.entry.id);
          if (idx >= 0) vaultEntries[idx] = cmd.entry;
          else vaultEntries.push(cmd.entry);
          saveVaultRecord(await encryptVault(vaultMaster, vaultEntries));
          emit();
          return { ok: true };
        }

        case 'vault-delete': {
          if (!vaultEntries || !vaultMaster) return { ok: false, error: 'Unlock the vault first.' };
          vaultEntries = vaultEntries.filter(e => e.id !== cmd.id);
          saveVaultRecord(await encryptVault(vaultMaster, vaultEntries));
          emit();
          return { ok: true };
        }

        case 'vault-copy': {
          const entry = vaultEntries?.find(e => e.id === cmd.id);
          if (!entry) return { ok: false, error: 'Entry not found.' };
          await navigator.clipboard.writeText(entry.password);
          return { ok: true };
        }

        case 'vault-fill':
          return { ok: false, error: 'Automatic form filling is only available in the desktop app.' };

        case 'vault-change-master': {
          if (!vaultEntries) return { ok: false, error: 'Unlock the vault first.' };
          saveVaultRecord(await encryptVault(cmd.master, vaultEntries));
          vaultMaster = cmd.master;
          emit();
          return { ok: true };
        }

        case 'vault-export': {
          const record = loadVaultRecord();
          if (!record) return { ok: false, error: 'No vault to export.' };
          triggerDownload('aster-vault-backup.json', JSON.stringify(record, null, 2), 'application/json');
          return { ok: true };
        }

        case 'vault-import': {
          const file = await pickFile('application/json,.json');
          if (!file) return { ok: true };
          const record = JSON.parse(await file.text()) as VaultRecord;
          try {
            vaultEntries = await decryptVault(cmd.master, record);
            vaultMaster = cmd.master;
            saveVaultRecord(record);
            vaultInvalid = false;
            emit();
            return { ok: true };
          } catch {
            return { ok: false, error: 'Could not decrypt backup with that master password.' };
          }
        }

        case 'vault-device':
        case 'vault-device-unlock':
          return { ok: false, error: 'OS account unlock is unavailable in the web preview.' };

        case 'ai-configure': {
          aiConfig = cmd.value;
          if (cmd.key !== undefined) aiKey = cmd.key;
          aiError = '';
          emit();
          return { ok: true };
        }

        case 'ai-capture': {
          if (!isHttp(tab.url)) {
            aiError = 'Open a web page or paste source text in Research to capture.';
            emit();
            return { ok: false, error: aiError };
          }
          const src: AISource = {
            id: uuid(),
            title: tab.title,
            url: tab.url,
            text: `Captured reference from ${tab.url}. In the web preview, cross-origin page text cannot be scraped automatically—paste your excerpt directly into this box before previewing your request.`,
            captured: Date.now(),
            annotation: '',
          };
          aiSources = [...aiSources.slice(0, 4), src];
          aiError = '';
          emit();
          return { ok: true };
        }

        case 'ai-source-edit': {
          aiSources = aiSources.map(s => (s.id === cmd.id ? { ...s, text: cmd.text } : s));
          emit();
          return { ok: true };
        }

        case 'ai-source-remove': {
          aiSources = aiSources.filter(s => s.id !== cmd.id);
          emit();
          return { ok: true };
        }

        case 'ai-preview': {
          const selected = aiSources.filter(s => cmd.sources.includes(s.id));
          if (!selected.length) return { ok: false, error: 'Select at least one source.' };
          const messages = buildAIMessages(cmd.action, cmd.prompt, selected, aiHistory);
          aiPreview = {
            id: uuid(),
            action: cmd.action,
            destination: aiConfig.endpoint,
            model: aiConfig.model,
            messages,
            characters: messages.reduce((sum, m) => sum + m.content.length, 0),
            sources: selected,
          };
          aiError = '';
          emit();
          return { ok: true };
        }

        case 'ai-send': {
          if (!aiPreview || aiPreview.id !== cmd.id) return { ok: false, error: 'Preview expired.' };
          const cacheKey = JSON.stringify({ model: aiPreview.model, messages: aiPreview.messages });
          if (cmd.cache && aiCache.has(cacheKey)) {
            aiAnswer = aiCache.get(cacheKey)!;
            aiAnswerSources = aiPreview.sources;
            aiCached = true;
            aiPreview = undefined;
            emit();
            return { ok: true };
          }
          aiBusy = true;
          aiError = '';
          aiCached = false;
          const sending = aiPreview;
          aiPreview = undefined;
          emit();
          aiAbort = new AbortController();
          const timeoutId = setTimeout(() => aiAbort?.abort(), 60_000);
          try {
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (aiKey) headers.Authorization = `Bearer ${aiKey}`;
            const body = aiConfig.provider === 'ollama'
              ? { model: sending.model, messages: sending.messages, stream: false }
              : { model: sending.model, messages: sending.messages, max_tokens: aiConfig.maxTokens };
            const res = await fetch(aiConfig.endpoint, {
              method: 'POST',
              redirect: 'error',
              credentials: 'omit',
              headers,
              body: JSON.stringify(body),
              signal: aiAbort.signal,
            });
            if (!res.ok) {
              await res.body?.cancel();
              throw new Error(`Provider returned HTTP ${res.status}.`);
            }
            const reader = res.body?.getReader();
            if (!reader) throw new Error('Provider returned an empty response.');
            const chunks: Uint8Array[] = [];
            let totalBytes = 0;
            try {
              while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                totalBytes += value.length;
                if (totalBytes > 256_000) {
                  await reader.cancel();
                  throw new Error('AI response exceeded the 256 KB limit.');
                }
                chunks.push(value);
              }
            } finally {
              reader.releaseLock();
            }
            const merged = new Uint8Array(totalBytes);
            let offset = 0;
            for (const chunk of chunks) {
              merged.set(chunk, offset);
              offset += chunk.length;
            }
            const json = JSON.parse(new TextDecoder().decode(merged)) as {
              message?: { content?: string };
              choices?: { message?: { content?: string } }[];
            };
            const text = json.message?.content ?? json.choices?.[0]?.message?.content ?? '';
            aiAnswer = text.slice(0, 60_000) || '(Empty response)';
            aiAnswerSources = sending.sources;
            aiHistory = [...aiHistory, { role: 'assistant' as const, content: aiAnswer }].slice(-8);
            if (cmd.cache) aiCache.set(cacheKey, aiAnswer);
          } catch (err) {
            aiError = aiAbort?.signal.aborted
              ? 'AI request canceled or timed out.'
              : err instanceof Error ? err.message : 'Request failed.';
          } finally {
            clearTimeout(timeoutId);
            aiBusy = false;
            aiAbort = null;
            emit();
          }
          return { ok: !aiError, error: aiError || undefined };
        }

        case 'ai-cancel': {
          aiAbort?.abort();
          aiAbort = null;
          aiBusy = false;
          aiPreview = undefined;
          emit();
          return { ok: true };
        }

        case 'ai-clear': {
          aiSources = [];
          aiAnswer = '';
          aiAnswerSources = [];
          aiHistory = [];
          aiPreview = undefined;
          emit();
          return { ok: true };
        }

        case 'ai-cache-clear': {
          aiCache.clear();
          emit();
          return { ok: true };
        }

        case 'ai-save-note': {
          if (!aiAnswer || ws.temporary) return { ok: false };
          ws.notes = [{ id: uuid(), title: 'AI reading note', body: aiAnswer, updated_at: Date.now() }, ...ws.notes];
          emit();
          return { ok: true };
        }

        case 'research-source': {
          if (cmd.action === 'save') {
            const src = aiSources.find(s => s.id === cmd.id);
            if (src && !ws.learning.sources.some(s => s.id === src.id)) {
              ws.learning.sources = [...ws.learning.sources, src];
            }
          } else if (cmd.action === 'load') {
            const src = ws.learning.sources.find(s => s.id === cmd.id);
            if (src && !aiSources.some(s => s.id === src.id)) {
              aiSources = [...aiSources.slice(0, 4), src];
            }
            panel = 'ai';
          } else if (cmd.action === 'delete') {
            ws.learning.sources = ws.learning.sources.filter(s => s.id !== cmd.id);
          }
          emit();
          return { ok: true };
        }

        case 'research-annotate': {
          ws.learning.sources = ws.learning.sources.map(s => (s.id === cmd.id ? { ...s, annotation: cmd.text } : s));
          emit();
          return { ok: true };
        }

        case 'research-export': {
          const md = [
            `# ${ws.name} — Research export`,
            '',
            ...ws.learning.sources.flatMap(s => [`## ${s.title}`, s.url, '', s.text, '', s.annotation ? `> ${s.annotation}` : '', '']),
            ...ws.notes.flatMap(n => [`## Note: ${n.title}`, '', n.body, '']),
          ].join('\n');
          triggerDownload(`${ws.name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}-research.md`, md, 'text/markdown');
          return { ok: true };
        }

        case 'study-card-save': {
          const idx = ws.learning.cards.findIndex(c => c.id === cmd.card.id);
          if (idx >= 0) ws.learning.cards[idx] = cmd.card;
          else ws.learning.cards.push(cmd.card);
          emit();
          return { ok: true };
        }

        case 'study-card': {
          if (cmd.action === 'delete') {
            ws.learning.cards = ws.learning.cards.filter(c => c.id !== cmd.id);
          } else {
            ws.learning.cards = ws.learning.cards.map(c => (c.id === cmd.id ? { ...c, reviews: c.reviews + 1 } : c));
          }
          emit();
          return { ok: true };
        }

        case 'study-focus': {
          if (cmd.minutes === 0) {
            if (focus) {
              const seconds = Math.min(10800, Math.round((Date.now() - focus.started) / 1000));
              ws.learning.sessions.push({ started: focus.started, seconds, completed: Date.now() >= focus.ends });
            }
            focus = undefined;
          } else {
            const started = Date.now();
            focus = { started, ends: started + cmd.minutes * 60000, blocked: cmd.blocked };
          }
          emit();
          return { ok: true };
        }

        case 'learning-workspace': {
          const created = makeWorkspace(cmd.kind === 'research' ? 'Research' : 'Study', cmd.kind === 'research' ? 'slate' : 'lavender');
          data.workspaces.push(created);
          data.activeWorkspaceId = created.id;
          panel = cmd.kind;
          emit();
          return { ok: true };
        }

        case 'extension-choose':
        case 'extension-cancel':
        case 'extension-install':
        case 'extension-change':
        case 'extension-open':
        case 'extension-reload-pages':
        case 'extension-toolbar':
          return { ok: false, error: 'Unpacked Chrome extensions require the desktop Electron runtime.' };

        default:
          return { ok: true };
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Action failed.' };
    }
  };

  window.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === 'l') {
      e.preventDefault();
      for (const listener of shortcutListeners) listener('address');
    } else if (key === 'f') {
      e.preventDefault();
      for (const listener of shortcutListeners) listener('find');
    } else if (key === 'k') {
      e.preventDefault();
      void handleCommand({ type: 'panel', value: panel === 'palette' ? 'none' : 'palette' });
    } else if (key === 't' && !e.shiftKey) {
      e.preventDefault();
      void handleCommand({ type: 'new-tab' });
    } else if (key === 't' && e.shiftKey) {
      e.preventDefault();
      void handleCommand({ type: 'restore-tab' });
    } else if (key === 'w') {
      e.preventDefault();
      void handleCommand({ type: 'close-tab', id: activeTab().id });
    }
  });

  const bridge: Bridge = {
    snapshot: async () => toSnapshot(),
    command: handleCommand,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onShortcut: listener => {
      shortcutListeners.add(listener);
      return () => {
        shortcutListeners.delete(listener);
      };
    },
  };

  window.aster = bridge;
  return bridge;
}
