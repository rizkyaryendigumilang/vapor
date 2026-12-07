# ADR 003: Steam-like Settings Architecture & DS4Windows Nexus Controller Integration

## Context
As Vapor Launcher matures into an offline gaming desktop client, users require:
1. A structured, modular Settings experience matching desktop industry standards (specifically Steam client architecture) with dedicated categories (Account, Appearance, General, Notifications, Launcher, Library, Shortcuts & Macros, Controller, Privacy & Security, Updates, Backup & Sync, About).
2. Physical gamepad management and remapping, specifically integrating with the user's DS4Windows Nexus build (`E:\Data_Rizky\Installers_dan_Desain\DS4Windows-Nexus-x64\DS4Windows Nexus x64`).
3. A customizable keyboard and controller macro engine that allows creating custom input sequence schemes that automatically apply when games launch.

## Decision
1. **Steam-like 2-Column Settings UI**:
   - Modern tabbed sidebar with 12 distinct category views.
   - Dynamic view swapping without modal reload.
   - Preserves Windows 11 Fluent dark/light design system while mimicking Steam's information architecture.

2. **Controller & DS4Windows Nexus Service**:
   - `ControllerService` provides:
     - HTML5 Gamepad API polling for real-time gamepad detection (DualShock 4, DualSense, Xbox, Switch Pro).
     - DS4Windows Nexus file bridge (`E:\Data_Rizky\Installers_dan_Desain\DS4Windows-Nexus-x64\DS4Windows Nexus x64\DS4Windows.exe`) with auto-start, minimize-to-tray, and process status detection.
     - Profile storage (Default, FPS Competitive, Racing, RPG Macro) including lightbar hex colors, vibration strength, deadzones, and virtual output type (Xbox 360 vs DS4).
   - Replicates the clean DS4Windows Nexus UI in the launcher.

3. **Per-Game Macro Scheme & Automatic Application**:
   - Keyboard macros are defined as sequences of key codes, hold durations, and delays.
   - Each game can store a `controllerProfileId` and `macroSchemeId` in its metadata.
   - On game launch via `LauncherService.launchGame(game)`, the launcher automatically applies the corresponding controller profile and keyboard macro scheme, and starts/signals DS4Windows if needed.

## Consequences
- Clean separation between input orchestration, settings navigation, and process management.
- Games automatically benefit from tailored controller setups without manual reconfiguration between game launches.
