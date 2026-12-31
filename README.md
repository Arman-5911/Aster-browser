# ✦ Aster — A Browser That Feels Like Yours

<p align="center">

**A calmer way to browse. A more personal way to work.**

A local-first Chromium desktop browser built around thoughtful design, privacy-conscious browsing, customization, and productivity.

[Features](#-features) · [Installation](#-getting-started) · [Architecture](#-architecture) · [Security](#-privacy--security) · [Roadmap](#-development-status)

</p>

---

## ◈ Introduction

Aster is a modern Chromium-based desktop browser designed to make everyday browsing feel more personal, focused, and effortless.

It combines a refined iOS-inspired interface with powerful desktop browsing capabilities, customizable workspaces, advanced tab management, split-screen browsing, privacy controls, developer utilities, and optional AI-powered productivity tools.

Built with Electron, Chromium, and a local-first architecture, Aster prioritizes user control, thoughtful interactions, and a clean browsing experience.

**Aster isn't about adding more to your browser. It's about making everything work together beautifully.**

### Product philosophy

- **Personal by design** — Customize the browser around your preferences.
- **Local-first by default** — Keep browser records and personalization on your device.
- **Focused productivity** — Organize browsing into workspaces, sessions, and layouts.
- **Privacy-conscious** — Provide meaningful controls over browsing data and website permissions.
- **Thoughtful engineering** — Keep security boundaries explicit and functionality testable.

---

## ✨ Features

### 01. Modern Interface & Theme Studio

<sup>Make the browser feel like your own.</sup>

Aster introduces an iOS-inspired interface with carefully designed light and dark appearances.

- Modern and Classic interface presets.
- Original Aster application icon.
- Liquid Glass-inspired visual styling.
- Adaptive accent colors.
- Full-window wallpapers.
- Local video and rotating wallpapers.
- Movable widgets.
- Customizable toolbar ordering and visibility.
- Adjustable sidebar dimensions.
- Workspace-specific appearance.
- Immersive browser chrome.
- Exact-origin website appearance profiles.
- Live theme previews.
- Undo and redo.
- Safe `.theme.json` import and export.

**Explore:** [iOS Redesign](docs/IOS-REDESIGN.md) · [Theme Studio](docs/THEME-STUDIO.md)

### 02. Advanced Tab Management

<sup>Stay organized without losing context.</sup>

- Multiple browsing tabs.
- Drag-and-drop tab reordering.
- Pinned and unpinned tab regions.
- Tab duplication.
- Tab muting.
- Recently closed tab restoration.
- Vertical tab navigation.
- Sidebar tab search.
- Named tab groups with colors.
- Independent workspaces.
- Floating website windows.
- Always-on-top floating windows.
- Keyboard-driven tab navigation.

### 03. Workspaces & Split View

<sup>Separate your browsing. Connect your workflow.</sup>

Aster provides workspace-based browsing with separate website storage and organization.

**Workspaces**
- Create named workspaces.
- Organize tabs into color-coded groups.
- Isolate cookies, bookmarks, and history between workspaces.
- Restore workspace sessions.
- Search tabs from the sidebar.

**Split View**

Choose from:
- Two-column layout.
- Two-row layout.
- Three-pane layout.
- Grid layout.
- Adjustable split dividers.
- Independent tab selection per pane.

**Floating Windows**

Move website tabs into separate floating windows and dock the same live page back into the browser.

### 04. Privacy & Browsing Protection

<sup>Meaningful controls. Transparent behavior.</sup>

- Standard, Strict, and Off filtering modes.
- Bundled EasyList and EasyPrivacy rules.
- Tracker and matching advertising request blocking.
- Targeted YouTube player protection.
- Per-site filtering controls.
- Website permission management.
- Cookie metadata inspection.
- Cookie metadata clearing.
- Private browsing windows.
- Temporary memory-only containers.

Temporary containers clear their website storage when their last tab closes. Downloaded files remain on disk.

### 05. Productivity & Reading Experience

<sup>Everything you need to stay focused.</sup>

- Notes.
- Reading List.
- Reading Mode.
- Customizable start page.
- Saved browsing sessions.
- Session recovery after unexpected exits.
- Command Palette.
- Native address-bar suggestions.
- Local tab, bookmark, and history suggestions.
- Configurable search provider.
- Custom home page.

**Quick access**

| Feature | Shortcut |
|---|---|
| Command Palette | `Ctrl + K` |
| Reading Mode | `F9` |
| New Tab | `Ctrl + T` |
| New Private Window | `Ctrl + Shift + N` |
| Split View | `Ctrl + Shift + S` |

### 06. Developer Tools

<sup>Built-in utilities for development workflows.</sup>

Available through Browser Menu → Developer Tools:

- Opt-in API request inspector.
- Chromium DevTools.
- Local JSON formatting.
- Viewport screenshot capture.
- PNG save and copy.
- Responsive CSS viewport previews.

### 07. AI Assistant, Research & Study

<sup>Optional intelligence. User-controlled execution.</sup>

Aster integrates optional AI capabilities without requiring a default cloud AI provider.

Available features:

- Compatible chat API configuration.
- Local Ollama model support.
- Page text capture.
- Selected text capture.
- Editable prompt context.
- Full request preview before transmission.
- Research excerpts.
- Research annotations.
- Flashcard creation.
- Focus sessions.

AI requests require explicit user action and transmission consent.

### 08. Extensions

<sup>Controlled extension support.</sup>

The Extensions page provides:

- Reviewed unpacked extension installation.
- Per-workspace enable and disable controls.
- Extension popup pages.
- Extension options pages.
- Extension removal.

Chrome Web Store and CRX installation are not currently supported. Full Chrome extension compatibility is not guaranteed.

### 09. Password Vault

<sup>Additional protection for sensitive credentials.</sup>

An optional password vault provides:

- Separate encrypted storage file.
- Master password protection.
- Optional OS account unlock.
- Explicit HTTPS autofill.
- Timed clipboard clearing.

The password vault has not undergone an independent security audit.

### 10. Downloads & File Management

- Native download save dialogs.
- Download progress management.
- Pause and resume where supported by the server.
- Download cancellation.
- Open completed download folders.
- PDF and file handling.
- Downloads remain under user control.

Downloaded files are never automatically launched.

---

## 🚀 Getting Started

### Requirements

| Requirement | Version |
|---|---|
| Operating System | Windows |
| Node.js | 22.12+ |
| npm | Included with Node.js |
| Internet | Required for initial Electron runtime download if unavailable |

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/Arman-5911/Aster-browser.git
```

**2. Enter the project directory**

```bash
cd Aster-browser
```

**3. Install dependencies**

```bash
npm install
```

**4. Launch Aster**

```bash
npm start
```

The first launch may download the Electron runtime.

Aster builds its trusted local UI, main process, and preload before opening a desktop window.

Ordinary startup does not enable a development server or debugging port.

### Development

```bash
npm run dev
```

The current development command uses the same build-and-launch workflow. Restart Aster after source changes.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + T` | New tab |
| `Ctrl + W` | Close tab |
| `Ctrl + Shift + T` | Restore closed tab |
| `Ctrl + Tab` | Next tab |
| `Ctrl + L` | Focus address bar |
| `Ctrl + R` | Reload page |
| `Ctrl + D` | Bookmark page |
| `Ctrl + H` | Open history |
| `Ctrl + J` | Open downloads |
| `Ctrl + F` | Find on page |
| `Ctrl + P` | Print page |
| `Ctrl + B` | Toggle sidebar |
| `Ctrl + K` | Command Palette |
| `Ctrl + Shift + S` | Split View |
| `Ctrl + Shift + N` | Private window |
| `Alt + Left` | Navigate backward |
| `Alt + Right` | Navigate forward |
| `F9` | Reading Mode |
| `F11` | Fullscreen |
| `F12` | Page DevTools |

---

## 🏗 Architecture

Aster uses Electron with Chromium for desktop browsing and a separate trusted application interface.

### Core architecture

| Layer | Responsibility |
|---|---|
| Application UI | Browser interface and user interactions |
| Electron Main | Window lifecycle and privileged operations |
| Preload | Restricted application bridge |
| IPC | Validated communication between trusted processes |
| Chromium | Website rendering and browsing |
| SQLite | Local application records |
| Browser Storage | Persistent website data |
| Security Layer | Sender, origin, and payload validation |

### Security boundaries

- Internal application UI uses a separate session.
- `aster://app` uses a constrained local asset handler.
- Remote websites do not receive the application preload bridge.
- Remote websites have no direct Node.js APIs.
- Main-process IPC validates sender identity, frame origin, and command payloads.
- Persistent browser storage is separated from application records.

For the complete technical design, see [Architecture Documentation](docs/ARCHITECTURE.md).

---

## 🔐 Privacy & Security

Aster follows a local-first approach.

### Data storage

Application records are stored in:

```text
%APPDATA%/Aster/aster.sqlite
```

Chromium website data is maintained in a separate persistent browsing partition.

### Privacy commitments

- No analytics configured by default.
- No default AI provider.
- No default cloud synchronization.
- AI transmission is opt-in.
- Search queries are sent to the selected search provider only when submitted.
- Temporary containers use memory-only website storage.
- Private browsing omits browsing history, restorable sessions, and download records from the database.

### Important limitations

Aster is an evolving prototype and has not undergone an independent security audit.

It does not currently guarantee:

- Phishing detection.
- Fingerprinting protection.
- Cosmetic ad hiding.
- Full Chrome extension compatibility.
- DRM compatibility.
- Automatic security updates.
- Encrypted storage for ordinary history, bookmarks, sessions, and downloads.

The optional password vault uses separate encrypted storage but has also not been independently audited.

**Security recommendation:** Keep Electron updated and avoid treating the current prototype as an independently verified secure browser.

Read:
- [Phase 3 Security Status](docs/PHASE-3.md)
- [Phase 6 Security Review](docs/SECURITY-REVIEW-PHASE-6.md)
- [Phase 6 Password Vault](docs/PHASE-6.md)

---

## 🧪 Testing & Quality Assurance

Aster includes unit and Electron integration tests.

### Run verification

```bash
npm run check
```

```bash
npm test
```

```bash
npm run test:e2e
```

### Testing coverage

**Unit testing**
- URL safety.
- IPC contracts.
- Schema migrations.
- SQL persistence.
- Session validation.
- Partition policies.
- Split geometry.

**Electron integration testing**
- Actual browser navigation.
- Workspace management.
- Tab groups.
- Split resizing.
- Floating windows.
- Saved sessions.
- Crash recovery.
- Tracker blocking.
- Permission prompts.
- Cookie metadata.
- Private-session cleanup and persistence.

Test screenshots are generated in:

```text
test-results/
```

Electron integration tests require a graphical desktop environment.

### Build packages

Create an unpacked Windows application:

```bash
npm run pack
```

Create unsigned development installers and portable packages:

```bash
npm run dist:win
```

Installer signing and verified updates are not yet implemented.

---

## 📦 Release Information

<badge>v0.7.3</badge> **Current stability build**

The current stability build includes fixes for:

- Late database access during shutdown.
- Startup input timing.
- Stuck extension audio capture requests.

Download the development installer from:

```text
release/Aster Setup 0.7.3.exe
```

After installation, verify the version under About.

See [Release Notes](release/RELEASE-NOTES.md).

Unsigned development packages should not be treated as public production releases.

---

## 🛠 Development Status

Aster follows an eight-phase development roadmap.

| Phase | Scope | Status |
|---|---|---|
| Phase 1 | Browser foundation | Implemented |
| Phase 2 | Core browsing capabilities | Implemented |
| Phase 3 | Privacy and security foundation | Implemented |
| Phase 4 | Productivity and reading | Implemented |
| Phase 5 | Developer tools | Implemented |
| Phase 6 | Password vault | Implemented |
| Phase 7 | AI, Research, Study and extensions | Implemented |
| Phase 8 | Performance and advanced browser improvements | In progress |

*Implemented means prototype-level implementation, not production certification.*

### Phase 8 — Performance

The first performance development slice includes:

- Performance settings.
- Opt-in Memory Saver.
- Keyboard tab navigation.

Open:

```text
aster://performance
```

Sleeping pages reload when reactivated. Pin pages containing important unsaved work.

Further improvements are documented in [Phase 8 Roadmap](docs/PHASE-8.md).

---

## 📚 Documentation

| Document | Description |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Technical architecture and system design |
| [iOS Redesign](docs/IOS-REDESIGN.md) | Interface design and SVG assets |
| [Theme Studio](docs/THEME-STUDIO.md) | Theme customization and layout controls |
| [Phase 1](docs/PHASE-1.md) | Original milestone |
| [Phase 3](docs/PHASE-3.md) | Privacy and security status |
| [Phase 4](docs/PHASE-4.md) | Productivity features |
| [Phase 5](docs/PHASE-5.md) | Developer utilities |
| [Phase 6](docs/PHASE-6.md) | Password vault |
| [Phase 7](docs/PHASE-7.md) | AI, Research and Study |
| [Phase 8](docs/PHASE-8.md) | Performance roadmap |
| [Extensions](docs/EXTENSIONS.md) | Extension support and limitations |
| [Files & Downloads](docs/FILES-AND-DOWNLOADS.md) | File handling and compatibility |
| [Security Review](docs/SECURITY-REVIEW-PHASE-6.md) | Internal password vault review |
| [Release Notes](release/RELEASE-NOTES.md) | Version history |

---

## 🗺 Future Direction

Aster is being developed incrementally, with the next stage focused on making the browser more reliable, efficient, and ready for broader distribution.

Long-term engineering priorities include:

- Performance optimization and resource management.
- More robust session recovery.
- Improved extension compatibility.
- Installer signing.
- Verified application updates.
- Further security hardening.
- Expanded cross-platform support.

These are development priorities, not claims of currently implemented functionality.

---

## 🤝 Contributing

Contributions, bug reports, and engineering suggestions are welcome.

Before submitting a change:

1. Understand the existing architecture.
2. Identify the root cause or actual requirement.
3. Keep changes focused.
4. Preserve security boundaries.
5. Run the relevant checks and tests.
6. Document meaningful behavior changes.

For significant changes, open an issue before submitting a pull request.

---

## 📄 License

See the repository's license file for applicable licensing terms.

---

<p align="center">

# ✦ ASTER

**Browse freely. Stay focused. Make it yours.**

*A quieter, more personal browsing experience.*

[GitHub Repository](https://github.com/Arman-5911/Aster-browser)

</p>
