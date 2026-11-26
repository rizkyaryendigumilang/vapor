# Design Specification: Vapor Launcher (Steam-Style Cracked Game Launcher)

## 1. Vision & Goals
Vapor Launcher is a lightweight, native Windows desktop application designed to provide the premium Steam desktop client experience for standalone, cracked, and DRM-free games.

### Core Goals:
- **Steam Look & Feel:** Deliver the modern Steam desktop dark UI (library sidebar, vertical 2:3 cover grid, cinematic hero banner, large Play button, playtime tracker, and game metadata).
- **Zero-Friction Library Management:** Allow users to either pick a root directory (e.g., `D:\Games`) for automatic scanning of subfolders and games, or add individual game folders/executables manually.
- **Ultra-Lightweight Footprint:** Run with < 50 MB RAM and 0% idle CPU on Windows, launching instantly.
- **Reliable Game Execution:** Launch game executables with correct working directory context (vital for cracked games with emulator DLLs like Goldberg/CODEX/RUNE) and track active playtime.
- **Automatic Metadata & Artwork:** Automatically query Steam's public APIs using cleaned game folder names to download high-resolution posters, hero banners, logos, and descriptions.
- **Native Windows Executable:** Standalone `.exe` application installable on PC.

### Anti-Goals:
- Not an Electron-based heavyweight browser app.
- Not a DRM cracker or torrent downloader itself; it focuses strictly on library management, visual presentation, and launching installed games.

---

## 2. Architecture & Tech Stack

### Framework & Runtime:
- **Backend/Platform:** Neutralinojs (v5+) - Native Windows desktop framework using Microsoft Edge WebView2.
- **Frontend:** Modern Web Stack (HTML5, Tailwind CSS / Custom CSS, Vanilla ES Modules). No heavy frontend framework runtime overhead to keep memory under 45 MB.
- **Local Storage:** Fast JSON/indexedDB state persistence under local app data (`library.json`, `settings.json`).
- **Packaging:** Neutralino native build (`neu build --release`) generating `vapor-launcher-win_x64.exe` paired with an automated Inno Setup / NSIS installer script for standard PC installation.

---

## 3. Key Components & Subsystems

### 3.1 Scanner & Executable Resolver (`scanner.js`)
- Recursively scans configured library directories.
- Ignores blacklisted executables: `unins*.exe`, `uninstall*.exe`, `*crash*handler*.exe`, `*redist*.exe`, `dxwebsetup.exe`, `UnityCrashHandler*.exe`, `*setup*.exe`.
- Heuristic scoring to pick the primary game executable (e.g., matching directory name, size, keywords like `shipping`, `game.exe`, or highest file size).
- Allows user override to select any executable if multiple exist (e.g., DX11 vs DX12, x64 vs x86).

### 3.2 Metadata & Artwork Engine (`metadata.js`)
- Normalizes folder names (strips scene tags like `[DODI-Repack]`, `[FitGirl Repack]`, `v1.0.4`, `CODEX`, `RUNE`, `MULTi12`).
- Queries Steam Store Search API (`https://store.steampowered.com/api/storesearch/?term=<query>&l=english&cc=US`).
- Retrieves Steam App ID and downloads:
  - Vertical Poster: `library_600x900_2x.jpg`
  - Hero Banner: `library_hero.jpg`
  - Logo: `logo.png`
  - Store details: summary, genres, developer, release year.
- Offline Fallback: Generates sleek dynamic typography posters for games not found or when offline.

### 3.3 Game Execution & Playtime Tracker (`launcher.js`)
- Executes game via native OS process spawn with `cwd` set strictly to the game's executable directory.
- Polls or listens for process completion via PID or PowerShell / WMI monitoring.
- Accumulates elapsed session seconds to `totalPlaytime` and stamps `lastPlayed`.
- Supports custom launch arguments and run-as-admin flags.

### 3.4 Steam UI Experience (`ui.js` / `index.html`)
- **Left Sidebar:** Search bar, collection filters (All, Installed, Favorites), scrollable game list with icons and status.
- **Grid View:** Steam shelf layout with responsive vertical cards, zoom animations, badges.
- **Game Detail Page:**
  - Hero banner with parallax/fade.
  - Action bar: Large green/blue Play button, status text ("Ready to play" / "Running"), Playtime, Last Played, Settings button.
  - Tabs: Overview (About, Screenshots, System Info), Manage (Change Executable, Open Folder, Rename, Delete from library).
- **Settings Modal:** Add/remove library scan folders, toggle auto-scan on startup, UI preferences.
