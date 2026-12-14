# Changelog

All notable changes to **Vapor Launcher** are documented in this file.

## [1.4.0] - 2026-12-14

### Added
- **GPU & Hardware Optimizer Suite:** Dedicated **GPU Optimizer** view (`>optimizer`), Windows DirectX `UserGpuPreferences` (discrete high-performance GPU forcing), AppCompat Fullscreen Optimizations & High-DPI bypass, game engine & graphics DLL inspection (Unreal Engine, Unity, Godot, DXVK, Vulkan, DLSS, FSR), 1ms timer resolution (`timeBeginPeriod`), Windows power scheme switching, and WebView RAM/GPU overhead reduction while gaming.
- **Per-Game Tuning & Reset Controls:** Expanded `Performance & Tuning` tab and `Settings → Launcher` defaults, plus 1-click **Reset Windows GPU Flags** per-game and globally.
- **Auto-Copy Game Saves on Exit:** Automatically maintains a clean `AutoSaveCopy` (with `AutoSaveCopy_prev` rotation) inside `Backups/<game_id>/` when sessions end.
- **Hardened WebView Security & Modular UI:** Explicit Tauri CSP policy, delegated image fallback handling, and modularized `modals/` (`game-modals`, `settings-modal`, `account-modals`), `detail/` (`tuning-tab`, `saves-tab`), and split CSS cascades.
- **Comprehensive Test Coverage:** Expanded to **126 JS tests** (24 suites) and **24 Rust unit tests**, including JS↔Rust IPC contract checks.

### Fixed
- **Child Process & Shipping Binary Tracking:** `check_game_session_pid` tracks child/in-folder processes (e.g. `*-Win64-Shipping.exe`) when root launcher stubs exit early.
- **Crash-Safe Storage Writes:** Added `STORAGE_WRITE_LOCK` mutex, unique temp files, and `.bak` rollback/recovery in `src-tauri/src/storage.rs`.
- **SSRF & Memory Caps:** Restricted `cache_cover_image` to `https://` non-local/non-private hosts with streaming 10 MB size cap, and capped `fs_read_file` to 512 KB.
- **Scanner & RBAC Fixes:** Prevented parent collection folders and `bin/` subfolders from being misindexed as phantom games, enforced `MANAGE_DIRECTORIES` RBAC checks in Directories view, wired Web Audio notification chimes, and added DS4Windows path editing/detection.
- **Multi-OS CI & Installers:** Eliminated duplicate release builds on version tagging, fixed Linux `.desktop` typos and added `libayatana-appindicator3-1` dependency, and aligned Inno Setup output filenames.

## [1.3.x] and Earlier
- Initial Rust + Tauri v2 migration from Neutralinojs, multi-OS packaging (`.exe`, `.zip` portable, `.deb`, `.tar.gz`, universal `.dmg`), Steam & RecompLauncher metadata/artwork caching, 31-language i18n, and RBAC Guest/Owner mode.
