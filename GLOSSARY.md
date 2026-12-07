# GLOSSARY: Vapor Launcher Domain Model

## Core Ubiquitous Language

### Game (Entity)
Indexed desktop title managed by the launcher. Canonical schema fields live in `resources/js/models/game.js` (`Game` class + `sanitizeGameForPersistence` in `resources/js/services/storage.js`, which strips raster `data:image/*` blobs before disk/localStorage writes).

### Portable Mode vs Full Install
Dual storage scheme resolved in `src-tauri/src/storage.rs` (`resolve_portable_dir` / `resolve_app_dir`):
- **Portable Mode**: Activated by placing `portable.flag` (or `vapor.portable`) next to the executable, or setting `VAPOR_PORTABLE=1`. Stores `storage/`, `covers/`, and `backups/` under `./data/` beside the binary.
- **Full Install**: Default OS paths (`%APPDATA%\VaporLauncher` on Windows, `~/.local/share/vapor-launcher` on Linux, `~/Library/Application Support/VaporLauncher` on macOS).

### Rust / Tauri v2 Native Bridge (`VaporNative`)
Zero-shell IPC layer (`src-tauri/src/lib.rs` + `resources/js/tauri-bridge.js`) replacing legacy Neutralino APIs. Exposes typed Rust commands (`launch_game`, `scan_executables`, `create_save_snapshot`, `restore_save_snapshot`, `cache_cover_image`, `read_image_data_uri`, `check_for_updates`, `detect_hardware_specs`) with no arbitrary shell execution surface.

### Standalone / Cracked Game
PC game distributed without a mandatory store client (DRM-free or using an emulator DLL). Launches with working directory (`cwd`) set to the executable's folder so local DLLs resolve properly.

### Steam Grid Artwork & Offline Cover Cache
Vertical posters (2:3, 600x900), horizontal hero banners (1920x620), and transparent logos fetched from Steam CDN or Recomp Catalog, cached on disk under `covers/` via Rust (`cache_cover_image`) and hydrated into memory at startup (`hydrateOfflineCovers`). Local cover files convert via `read_image_data_uri` (10 MB cap) for WebView rendering.

### Crack Emulator / Wrapper
Local drop-in DLL replacement simulating store API calls:
- **Goldberg**: `steam_settings/` and offline account config.
- **CODEX / RUNE**: `steam_emu.ini` / `codex.ini` / `rune.ini`.
- **FLT (Fairlight)**: `flt.ini`.
- **EMPRESS**: Custom hook DLLs.

### Save Snapshot & Restore
Real recursive filesystem backup of a game's save directory under `backups/<game_id>/<timestamp>_<label>/` with a `vapor_snapshot.json` manifest (`src-tauri/src/launcher.rs`).

### Spotlight Command Palette (Wox Pattern)
Keyboard-first overlay (`Ctrl + K` / `Alt + Space` by default, customizable in Settings) offering fuzzy search and quick actions (`>play`, `>saves`, `>folder`, `>rescan`).

### Floating Hub Bar (LastWave Pattern)
Persistent bottom dock displayed while a game process runs, showing runtime status, elapsed stopwatch, and one-click termination.

### Recomp Port (RecompLauncher Ecosystem)
Statically recompiled console titles (e.g., N64 / Switch) integrated via Recomp catalog matching and `recompAppId` / `launch_recomp_client`.

### Role-Based Access Control (RBAC)
Local profile permission guard (`resources/js/services/auth.js`) separating roles:
- **Owner (`admin`)**: Full library, folder, settings, and restore access (protected by hashed PIN, default `1234`).
- **Maintainer (`maintainer`)**: Game metadata, directory scanning, and snapshot management.
- **User Luar (`guest`)**: Safe player mode (launch games, search, favorites, create save snapshots; destructive actions locked).

### GitHub OAuth (Offline Demo Preview)
Decoupled identity preview in `resources/js/services/auth.js` mapping external user payloads to least-privilege local `guest` RBAC roles; desktop distribution uses no OAuth server or live token exchange.

### DS4Windows Nexus & Controller Integration
Gamepad detection via browser Web Gamepad API (`resources/js/services/controller.js`, battery readout is estimated `~85%` as the browser API omits hardware battery) paired with configurable profiles, macro definitions, and launching external `DS4Windows.exe`.

### Performance Diagnostics, Tuning & Frametime Logs
Hardware detection (`src-tauri/src/performance.rs`), launch tuning (`DXVK_ASYNC`, CPU affinity masks, Windows priority classes in `src-tauri/src/launcher.rs`), and session telemetry logs (capped at 50 entries on `Game.performanceLogs`).
