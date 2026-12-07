# GLOSSARY: Vapor Launcher Domain Model

## Core Ubiquitous Language

### Game (Entity)
A standalone PC gaming title indexed by the launcher. Contains properties: `id`, `title`, `cleanTitle`, `folderPath`, `executablePath`, `appId`, `bannerUrl`, `coverUrl`, `logoUrl`, `description`, `genres`, `playtimeSeconds`, `lastPlayed`, `isFavorite`, `launchArgs`, `runAsAdmin`, and `emulatorType`.

### Standalone / Cracked Game
A PC game distributed without a mandatory digital store client (DRM-free or using an emulator DLL). Requires launch execution with `cwd` (current working directory) strictly set to its folder so local dynamic link libraries (`steam_api64.dll`, etc.) resolve properly.

### Steam Grid Artwork
Vertical posters (2:3 aspect ratio, 600x900), horizontal hero banners (1920x620), and transparent logos fetched from the official Steam CDN via the matched `appId`.

### Crack Emulator / Wrapper
A local drop-in DLL replacement simulating Steam, Epic, or Origin API calls. Known variants:
- **Goldberg**: Uses `steam_settings/` directory and offline accounts.
- **CODEX / RUNE**: Uses `steam_emu.ini`.
- **FLT (Fairlight)**: Uses `flt.ini`.
- **EMPRESS**: Uses custom hook DLLs.

### Save Directory
The directory where Windows games store progress files, typically located in `%APPDATA%`, `%LOCALAPPDATA%`, or `%USERPROFILE%\Saved Games`.

### Ambient Backdrop (Collapse Launcher pattern)
A full-window dynamic backdrop canvas that renders blurred and color-graded artwork corresponding to the active or hovered game title.

### Spotlight Command Palette (Wox Launcher pattern)
A keyboard-first overlay (`Ctrl + K`, `Alt + Space`) offering fuzzy game filtering, quick action commands (`>play`, `>saves`, `>folder`, `>rescan`), and live split preview.

### Floating Hub Bar (LastWave pattern)
A persistent bottom dock that appears whenever a game is running, displaying process state, audio/activity waves, live runtime stopwatch, and one-click task termination.

### Steam Client & Library Ecosystem
Games indexed directly from Steam library paths (such as `D:\Steam\steamapps\common`) or launched via Steam protocol commands (`steam://run/<appId>`). Identified with a dedicated Steam platform chip and origin badge.

### Recomp Port (RecompLauncher Ecosystem)
Statically recompiled titles (such as N64/legacy recompilations) tracked by RecompLauncher (`recomplauncher.exe` and `%APPDATA%\com.recomplauncher.app\library.json`). Identified with a cyan Recomp badge and direct launcher bridge.

### Role-Based Access Control (RBAC)
A security and profile permission model separating launcher privileges into distinct roles:
- **Owner (Admin)**: Root authority with unrestricted permissions to add/remove library folders, delete titles, modify executable paths and launch presets, alter game artwork, configure system settings, and manage user roles. Protected by an Admin PIN (default `1234`) or authenticated GitHub Owner account.
- **Maintainer (Editor)**: Operational privileges to edit game metadata, rescan directories, and manage save snapshots without permission to alter system security or change other users' roles.
- **User Luar (Guest / Viewer / Player)**: Safe consumer mode enabling full playability (launching games, viewing hubs, searching, logging playtime, marking favorites, creating backup save snapshots) while protecting the system from accidental directory deletions, library destruction, or setting tampering.

### GitHub OAuth Authentication
Third-party identity authentication protocol separating identity verification (`github_id`, `username`, `email`, `avatar_url`) from application authorization (local RBAC role mapping). Utilizes secure state validation and token exchange to provision local users while enforcing permissions through internal guards.

### DS4Windows Nexus Bridge
Integration with DS4Windows Nexus (configurable executable path, defaulting to `%ProgramFiles%\DS4Windows\DS4Windows.exe`). Bridges physical gamepads (DualShock 4 v1/v2, DualSense, DualSense Edge, Nintendo Switch Pro, Joy-Con pairs, and DS3 via DsHidMini) to virtual Xbox 360 or DualShock 4 outputs with lightbar customization, battery monitoring, vibration control, and deadzone adjustment.

### Keyboard & Gamepad Macro Scheme
A configurable keybind and macro system defining key combo sequences, delay buffers (ms), repeat bursts, and custom rebindings. Can be assigned globally or linked to specific game profiles.

### Per-Game Control Profile
Game-specific input mappings combining a selected DS4 controller profile and keyboard macro scheme that are automatically applied when the game is launched.

### Performance Diagnostics Engine
A system telemetry analysis tool that evaluates local hardware capabilities (CPU model, physical vs logical core counts, GPU dedicated VRAM, system RAM, and storage medium SSD vs HDD) against running games to identify hardware bottlenecks and shader compilation stutter risks.

### Smart Optimization Engine
An automated tuning advisor recommending platform-specific tweaks for standalone and cracked games: DXVK Async translation layers for DirectX 11/12 stutter reduction, CPU core affinity locks (e.g. isolating P-cores to eliminate Intel Hybrid E-core micro-stutter), High process priority, 0.5ms Windows Timer Resolution, and Game Mode power states.

### Game Performance Profile
A persisted configuration entity stored on the `Game` model (`game.performanceProfile`) defining custom renderer overrides, process priority, CPU affinity mask, DXVK Async flags, and launch environment variables applied dynamically at runtime.

### Frametime & Session Analyzer
A telemetry log and benchmarking tracker (`game.performanceLogs`) that records playtime resource footprints, calculates frametime stability and stutter risk ratings, and compares performance metrics before and after applying optimizations.



