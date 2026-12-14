# Vapor Launcher

<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Vapor Launcher Icon" width="96" />
</p>

<p align="center">
  <strong>100% Native Rust + Tauri v2 Offline Desktop Game Launcher &amp; Hardware Optimizer</strong><br/>
  Manage standalone, local PC, Steam, and RecompLauncher libraries with a Windows 11 Fluent interface across <strong>Windows, Linux, and macOS</strong>.
</p>

<p align="center">
  <a href="README.md">Bahasa Indonesia</a> | <strong>English</strong>
</p>

<p align="center">
  <a href="https://github.com/rizkyaryendigumilang/vapor/releases/latest">
    <img src="https://img.shields.io/github/v/release/rizkyaryendigumilang/vapor?style=for-the-badge&label=Release&color=0078d4" alt="Latest GitHub Release" />
  </a>
  <a href="https://github.com/rizkyaryendigumilang/vapor/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/rizkyaryendigumilang/vapor/release.yml?style=for-the-badge&label=Multi-OS%20Build" alt="Multi-OS Build" />
  </a>
  <img src="https://img.shields.io/badge/Runtime-Rust%20%2B%20Tauri%20v2-orange?style=for-the-badge&logo=rust" alt="Rust + Tauri v2" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-107c10?style=for-the-badge" alt="Multi-OS" />
  <img src="https://img.shields.io/badge/License-MIT-6c757d?style=for-the-badge" alt="MIT License" />
</p>

> **Disclaimer:** Vapor Launcher is strictly a local game library manager and system tuning utility. This repository does **not** host, distribute, or provide copyrighted games, cracks, or third-party emulators.

---

## Screenshots

### Library & Hero Spotlight
![Vapor Launcher Library & Hero Spotlight](docs/screenshots/library-hero.png)

### Activity Hub & Poster Grid
![Vapor Launcher Activity & Poster Grid](docs/screenshots/activity-grid.jpg)

---

## Download Official Releases (`v1.4.0`)

Download installers from **[GitHub Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest)**:

| Platform | Asset | Mode | Notes |
| :--- | :--- | :--- | :--- |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-setup.exe` | Full Install | Native per-user installer (`%LOCALAPPDATA%\VaporLauncher`), no UAC admin prompt |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-portable.zip` | Portable | Extract & run anywhere (`portable.flag` stores data inside `./data/`) |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.deb` | Full Install | Debian / Ubuntu / Linux Mint / Pop!_OS package |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.tar.gz` | Portable / User Install | Universal tarball + `install.sh` for Arch / Fedora / SteamOS |
| **macOS Universal** | `vapor-launcher-v1.4.0-macos-universal.dmg` | Full Install | Universal Apple Silicon (M1–M4) & Intel x64 bundle |
| **Checksums** | `SHA256SUMS.txt` | Verification | SHA-256 digests for all release assets |

---

## Key Features

- **GPU & Hardware Acceleration Optimizer (`GPU Optimizer` / `>optimizer`):**
  - Registers executables (including nested `*-Win64-Shipping.exe` Unreal binaries) in Windows DirectX `UserGpuPreferences` (`GpuPreference=2;` High Performance) and `AppCompatFlags\Layers` (Fullscreen Optimizations & High-DPI bypass), with 1-click **Reset**.
  - Inspects game engines and graphics DLLs (`Unreal Engine`, `Unity`, `Godot`, `DXVK`, `Vulkan`, `DLSS`, `FSR`), toggles `1ms` Windows timer resolution (`timeBeginPeriod(1)`), switches power plans during gameplay, and trims launcher working-set RAM and WebView compositing while playing.
- **Native Rust + Tauri v2 Security Architecture:**
  - Typed Rust IPC commands with zero arbitrary shell execution, strict WebView CSP (`default-src 'self'`), SSRF-protected `https://` metadata/cover caching with streaming byte caps (10 MB cover / 8 MB JSON), `512 KB` config read cap, and mutex-serialized crash-safe `.bak` storage writes.
- **Auto-Copy Save Game Backups & Snapshots (`Saves & Snapshots`):**
  - Automatically copies detected save folders into `Backups/<game_id>/AutoSaveCopy` (with single-slot `AutoSaveCopy_prev` rotation) on session exit (configurable in **Settings → Backup & Sync**), alongside manual snapshots and 1-click restore.
- **Child Process & Shipping Binary Tracking:**
  - Monitors child processes and binaries running inside the game's install directory when root stub launchers exit early, keeping playtime and session tuning restoration accurate.
- **Smart Directory Scanner & Offline Cover Cache:**
  - Strips scene/repack tags, filters redist/crash helpers, avoids indexing parent collection folders or `bin/` subdirectories as phantom games, parses `steam_appid.txt`, and caches covers locally on disk.
- **31 Languages, Themes, Gamepad & Guest RBAC Mode:**
  - Command Palette (`Ctrl+K`), Dark/Light themes + 4 accents, 31-language `i18n`, DS4Windows path configuration + Web Gamepad API navigation, and PIN-locked Guest (`User Luar`) mode.

---

## Developer Guide & Automated Releases (CI/CD)

### Prerequisites
- **Node.js `>= 20.0.0`** and **Rust stable toolchain + Cargo**
- **Windows:** Microsoft Edge WebView2 Runtime (+ Inno Setup 6 optional for `.iss`)
- **Linux (Ubuntu 24.04+):** `libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config`
- **macOS:** Xcode Command Line Tools (`xcode-select --install`)

### Development & Test Commands
```bash
# Run 126 JavaScript unit & contract tests (24 suites)
npm test

# Run 24 Rust unit tests
npm run test:rust

# Run native Tauri desktop app in dev mode
npm start
```

### Automated Multi-OS Releases
[`.github/workflows/release.yml`](.github/workflows/release.yml) runs tests and builds installers for Windows, Linux, and macOS. Tagged pushes (`v*` via `npm run release:patch|minor|major`) or manual `workflow_dispatch` runs publish the release to GitHub Releases without duplicate builds.

---

## Documentation & License

- [Changelog](CHANGELOG.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- Licensed under the [MIT License](LICENSE)
