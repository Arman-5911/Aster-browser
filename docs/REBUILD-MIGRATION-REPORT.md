# Aster Browser — Clean-Slate Architecture & Migration Report

## 1. Architecture Boundaries

```text
src/
  main/          Privileged Electron main process (BrowserController, Repository, Privacy, Vault, Extensions, AI)
  preload/       Minimal isolated contextBridge scripts (index, content, extensionVolume, youtube)
  shared/        Pure, framework-agnostic contracts & utilities (schema, types, cache, format, aiAssistant, devTools, workspace, privacy, studio)
  renderer/
    components/  Shared UI primitives (Controls, SearchInput, ErrorBoundary, StartupReveal)
    hooks/       Shared React hooks (useDebouncedValue)
    features/    Lazy-loaded feature slices (appearance, developer, extensions, learning, organization, privacy, productivity, splitView, vault)
    webBridge.ts Browser-mode compatibility bridge backed by localStorage + Web Crypto
server.ts        Full-stack Express + Vite dev/production server (uses shared cache & aiAssistant)
api/             Vercel serverless adapters (health.ts, ai/generate.ts)
tests/           Vitest unit/integration tests + Playwright Electron e2e specs
```

## 2. Asset Evaluation & Migration Matrix

### A. REUSE (Solid, secure, kept intact)
- `src/main/browser.ts` — Strong `webPreferences` isolation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `webviewTag: false`), document policy enforcement, tab sleep protection, and split view layout.
- `src/main/vaultStore.ts`, `src/main/vaultCrypto.ts`, `src/main/secureClipboard.ts`, `src/main/autofill.ts` — Atomic `0o600` encrypted vault storage, zeroization, backoff lockout, and isolated-world autofill.
- `src/main/privacyService.ts`, `src/main/privacyPolicy.ts`, `src/main/requestRecorder.ts`, `src/main/documentPolicy.ts` — Per-origin permissions, tracker/ad filtering, AI compatibility toggle, and bounded request metadata recording.
- `src/main/extensionService.ts`, `src/main/extensionFiles.ts`, `src/main/volumeAdapter.ts` — Digest-verified extension loading with `allowFileAccess: false`.
- `src/main/sessionCoordinator.ts`, `src/main/wallpaper.ts`, `src/main/wallpaperAssets.ts`, `src/main/imageBounds.ts`, `src/main/security.ts` — Single-checkpoint crash recovery, magic-byte media validation, and strict sender checks.
- `src/preload/*.ts` — Minimal isolated preload bridges.
- `src/shared/{schema,types,workspace,privacy,studio,studioAdvanced,ai,vault,extensions,developer,navigation,layout,productivity,reader,calculator,contentProtection,searchSuggestions}.ts` — Validated Zod schemas and pure domain logic.

### B. REFACTOR (Improved structure, reliability, and lifecycle)
- `src/main/database.ts` — Atomic `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` migration runner (`v1`–`v6`), `PRAGMA busy_timeout=5000`, `PRAGMA synchronous=NORMAL`, `v6` indexes, `SELECT COUNT(*)` limit checks, wildcard-escaped `LIKE` queries, idempotent `close()`, plus `integrityCheck()`, `stats()`, and `backup()` (`VACUUM INTO ?`).
- `src/main/aiService.ts` — Added `abortAll()` for clean shutdown cancellation.
- `src/main/index.ts` — Hoisted `aiProvider` and `powerMonitor` handlers for deterministic cleanup on quit.
- `src/renderer/App.tsx` — Collapsible sidebar groups, CSS Custom Highlight Find-in-page (`Ctrl+F`), inline Start Page Quick Links editor, live `SecurityPage`, `ErrorBoundary` per panel, `React.lazy` + `Suspense` skeleton loaders, and debounced library filtering.
- `src/renderer/features/organization/TabNavigation.tsx` & `organization.css` — Added subtle fade transition on tab switching via Web Animations API + CSS transitions respecting `prefers-reduced-motion`, `motion: off`, and `autoLow`.
- `src/renderer/features/developer/DeveloperPage.tsx` & `developer.css` — Expanded into a full developer workspace with API Inspector stats & JSON/CSV exports, JSON Tree Viewer, JSON Diff, DPR responsive testing, and debounced request filtering.
- `src/renderer/features/privacy/PrivacyPage.tsx` — Re-exports extracted `PermissionDialog` so Vite cleanly code-splits `PrivacyPage` into its own chunk (resolved `[INEFFECTIVE_DYNAMIC_IMPORT]`).
- `src/renderer/webBridge.ts` — Hardened custom AI fetch (`redirect: 'error'`, `credentials: 'omit'`, `60s` timeout, `256 KB` streaming cap) and migrated to shared `LruCache` and `isHttpUrl`.
- `vite.config.ts` & `vercel.json` — Added Vercel output directory (`dist/renderer`), SPA fallback rewrite excluding `/api/*`, security headers, and `base: process.env.VERCEL ? '/' : './'`.

### C. CONSOLIDATE (Eliminated duplicate implementations)
- `src/shared/aiAssistant.ts` — Consolidated AI request schema, prompt builder, flashcard JSON format, timeout helper, and sanitized error mapper shared by `server.ts` and `api/ai/generate.ts`.
- `src/shared/cache.ts` — Replaced ad-hoc `Map` eviction loops in `server.ts` (rate limiter) and `webBridge.ts` (AI cache) with a single generic bounded `LruCache<K, V>` with TTL and stats.
- `src/shared/format.ts` — Consolidated `formatBytes`, `displayDomain`, `isHttpUrl`, `escapeLikePattern`, and `downloadTextFile` across `App.tsx`, `DeveloperPage.tsx`, `database.ts`, and `webBridge.ts`.
- `src/renderer/features/privacy/PermissionDialog.tsx` — Extracted from `PrivacyPage.tsx` to decouple modal rendering from lazy panel bundling.

### D. REBUILD (Replaced broken/incompatible runtime glue)
- `server.ts` — Replaced Electron-only dev startup with Express + Vite middleware serving `/api/health`, rate-limited `/api/ai/generate` (via `@google/genai` Interactions API), security headers, and structured JSON error handling.
- `api/health.ts` & `api/ai/generate.ts` — Added Vercel serverless functions mirroring `server.ts` without duplicating business logic.

### E. CREATE NEW (Added missing engineering capabilities)
- `src/shared/devTools.ts` — Pure helpers for JSON diff, UTF-8 Base64, local-only JWT decode, timestamp parsing, bounded regex matching, HEX/RGB/HSL conversion, HTML/JS formatting, formula-safe CSV export, and structured Markdown AST parsing.
- `src/renderer/features/developer/DevUtilities.tsx` — URL, Base64, JWT, Timestamp, Regex, Color, HTML/JS formatter, safe React Markdown preview, and Localhost quick launcher.
- `src/renderer/features/developer/DevWorkspacePanels.tsx` — HTTP Request/Response Client (`credentials: omit`, `15s` timeout, `256 KB` cap, history), CSS & WCAG 2.1 Contrast Inspector + shadow/radius builder, and Documentation Workspace + local scratchpad.
- `src/renderer/components/ErrorBoundary.tsx` — Reusable crash recovery UI around root app and panels.
- `src/renderer/hooks/useDebouncedValue.ts` — Shared input debounce hook.
- `tests/devTools.test.ts` & `tests/architecture.test.ts` — Unit tests for developer tools, `LruCache`, `format.ts`, `aiAssistant.ts`, and SQLite health/backup/idempotent close.

## 3. Obsolete Code Removed
- Removed duplicate `escapeLike` helper from `src/main/database.ts`.
- Removed duplicate `domain` and `bytes` helpers from `src/renderer/App.tsx`.
- Removed duplicate `downloadTextFile` helper from `src/renderer/features/developer/DeveloperPage.tsx`.
- Removed duplicate `isHttp` helper and inline `Map` eviction logic from `src/renderer/webBridge.ts`.
- Removed duplicate AI schema, prompt builder, timeout, and error mapping from `server.ts` and `api/ai/generate.ts`.
- Removed inline `PermissionDialog` body from `src/renderer/features/privacy/PrivacyPage.tsx`.
- Removed inline ad-hoc `Map` rate-limit eviction from `server.ts`.

## 4. Remaining Limitations
- End-to-end Electron Playwright tests (`npm run test:e2e`) and desktop packaging (`electron-builder`) require a GUI display and signing certificates outside this headless Linux container.
- The built-in AI assistant requires `GEMINI_API_KEY` in the runtime environment (or Vercel Environment Variables).
- Direct HTTP Client requests in browser/web mode remain subject to target websites' CORS policies.
