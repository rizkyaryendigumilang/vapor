# Vapor Launcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a native, ultra-lightweight Windows desktop game launcher (.exe) with a Steam-style UI tailored for cracked and local games, supporting automatic directory scanning, metadata fetching, and playtime tracking.

**Architecture:** Neutralinojs desktop application utilizing native Windows Edge WebView2 (< 50MB RAM). Vanilla modular frontend with Tailwind-inspired Steam dark theme UI. Modular services for directory scanning, metadata extraction from Steam API, and native process execution with playtime tracking.

**Tech Stack:** Neutralinojs v5+, Vanilla JavaScript (ES Modules), HTML5, CSS3 (Steam theme), Windows WebView2, PowerShell helper for process tracking.

**Spec:** `docs/superpowers/specs/2026-11-25-game-crack-launcher-design.md`

## Global Constraints
- Target OS: Windows 10 & 11 (64-bit).
- Packaging: Standalone `.exe` output with installer option.
- Memory budget: Under 60 MB RAM in idle state.
- Offline resilience: Must function cleanly offline without crashing if internet or Steam API is unavailable.
- Execution safety: Game processes must always launch with their parent directory as `cwd` to ensure emulator DLLs (`steam_api64.dll`, etc.) load correctly.

## Review Focus
1. Folder name sanitation: Clean tags like `[DODI-Repack]`, `FitGirl`, `v1.0.0`, `MULTi`, `CODEX` so Steam search API finds the exact game title.
2. Executable collision: Folder contains multiple `.exe` files (uninstaller, setup, launcher, directx). Scanner must pick the right game binary and allow manual user override.
3. Process lifetime & playtime tracking: Handles game launchers that spawn a child game process and immediately exit.
4. Broken / moved directories: Graceful handling if game folder or drive letter changes (e.g. external drive disconnected).
5. Character encoding / spaces in paths: Correctly handles paths with spaces, unicode characters, and symbols when spawning.

---

### Task 1: Neutralinojs Project Setup & Configuration
**Files:**
- Create: `neutralino.config.json`
- Create: `package.json`
- Create: `resources/index.html`
- Create: `resources/styles/steam-theme.css`
- Create: `resources/js/main.js`

- [ ] Initialize Neutralinojs project with native Windows configuration and necessary permissions (`filesystem`, `os`, `window`, `storage`).
- [ ] Configure window properties (frameless/custom titlebar or native Steam-style dark title bar, initial size 1280x768, min size 960x600).
- [ ] Set up styling foundations using authentic Steam colors, fonts, and dark scrollbars.
- [ ] Verify neutralino app boots and displays initial container without errors.

---

### Task 2: Core Data Storage & Settings Manager
**Files:**
- Create: `resources/js/services/storage.js`
- Create: `resources/js/models/game.js`
- Test: `tests/storage.test.js`

- [ ] Create data models for Game entity (`id`, `title`, `folderPath`, `executablePath`, `appId`, `bannerUrl`, `coverUrl`, `playtimeSeconds`, `lastPlayed`, `isFavorite`, `tags`).
- [ ] Implement persistent JSON store for user settings (`libraryFolders`, `minimizeToTray`, `sortOrder`, `theme`) and game database.
- [ ] Implement CRUD operations for games and library directories.
- [ ] Verify reading and writing persist across app restarts.

---

### Task 3: Directory Scanner & Executable Resolver
**Files:**
- Create: `resources/js/services/scanner.js`
- Test: `tests/scanner.test.js`

- [ ] Implement title cleaner regex to strip scene release tags (`[FitGirl]`, `DODI`, `v1.*`, `Build.*`, `CODEX`, `RUNE`, `GOG`, `Portable`, etc.).
- [ ] Implement directory crawler that inspects game folders.
- [ ] Implement executable blacklist filter (`unins*.exe`, `*crash*handler*.exe`, `*redist*.exe`, `dxwebsetup.exe`, `UnityCrashHandler*.exe`, `*setup*.exe`).
- [ ] Implement executable heuristic scorer (scoring by file size, folder name match, `*Game*.exe`, `*Shipping.exe`).
- [ ] Provide fallback list of all detected executables for user manual selection.

---

### Task 4: Steam Metadata & Artwork Provider
**Files:**
- Create: `resources/js/services/metadata.js`
- Test: `tests/metadata.test.js`

- [ ] Implement Steam Store search query using cleaned game titles.
- [ ] Construct high-resolution Steam asset URLs:
  - Vertical Library Poster: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`
  - Hero Header: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`
  - Store Capsule: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`
  - Logo: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`
- [ ] Fetch game synopsis, genres, developer, and release year from Steam store appdetails API.
- [ ] Implement offline / unknown game fallback artwork generator (modern gradient canvas with game title).

---

### Task 5: Native Process Launcher & Playtime Monitor
**Files:**
- Create: `resources/js/services/launcher.js`
- Create: `resources/js/services/process-monitor.js`

- [ ] Implement native game execution with proper working directory (`cwd`) using Neutralino OS spawn / exec.
- [ ] Implement background process tracking to detect when the game process starts and terminates.
- [ ] Implement session playtime accumulation and update `lastPlayed` timestamp.
- [ ] Add support for custom launch arguments (e.g. `-dx11`, `-windowed`) and "Run as Administrator" option.
- [ ] Add "Open Game Folder" shortcut to launch Windows File Explorer directly to the game's directory.

---

### Task 6: Steam UI - Sidebar & Navigation
**Files:**
- Create: `resources/js/components/sidebar.js`
- Modify: `resources/index.html`
- Modify: `resources/styles/steam-theme.css`

- [ ] Implement top Steam header: Store, Library, Community, Profile tabs, and Window control buttons (minimize, maximize, close).
- [ ] Implement left library navigation bar:
  - Search input with live filtering.
  - Category filters: All Games, Favorites, Recently Played.
  - Scrollable game list items with mini status indicators (running, installed, favorite star).
  - Bottom "+ Add Game" button with options ("Add Library Folder", "Add Single Game").

---

### Task 7: Steam UI - Library Grid View & Game Detail Page
**Files:**
- Create: `resources/js/components/grid-view.js`
- Create: `resources/js/components/detail-view.js`
- Create: `resources/js/components/modals.js`
- Modify: `resources/styles/steam-theme.css`

- [ ] Build Library Grid shelf view:
  - 2:3 vertical cover cards with Steam hover highlight effects and playtime badges.
  - Sorting controls (By Name, By Playtime, By Last Played).
- [ ] Build Cinematic Game Detail page:
  - High-res hero banner with darkened gradient overlay and game logo.
  - Primary Action Bar: Big vibrant Green/Blue `PLAY` button (or glowing `RUNNING` button), Playtime counter ("12.5 hrs on record"), Last Played date.
  - Settings / Manage button (Change Executable, Set Launch Options, Open Folder, Delete from Library).
  - Overview section: Game summary, developer, release date, tags, and screenshot gallery.
- [ ] Build "Add / Scan Games" modal dialog for folder selection and scan progress.
- [ ] Build "Edit Game / Manage Executable" modal dialog to pick custom `.exe` if needed.

---

### Task 8: Windows Native Packaging & Installer
**Files:**
- Create: `scripts/build-windows.bat`
- Create: `installer/setup.iss` (Inno Setup script for installer)
- Modify: `neutralino.config.json`

- [ ] Configure `neu build --release` producing optimized standalone Windows 64-bit `.exe`.
- [ ] Write Inno Setup compilation script to package the binary into a clean setup wizard installer (`VaporLauncherSetup.exe`).
- [ ] Test the built executable on Windows to ensure it runs completely standalone with zero prerequisites.
