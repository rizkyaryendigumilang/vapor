# ADR-001: Full-Fidelity WinUI 3 Fluent & Reference Architecture

**Status:** Accepted  
**Date:** 2026-11-26  
**Deciders:** Core Engineering Team  

## Context
Initial design iterations imposed a <50MB RAM ceiling and minimal visual flair. The product direction has been explicitly revised to remove hardware constraints, enabling maximum visual immersion, fluid motion, authentic WinUI 3 Fluent 2 Mica glass materials, and feature-complete integration of all reference systems (WinUI Fluent Gallery, Collapse Launcher, RecompLauncher, LastWave Desktop, and Wox Launcher).

## Decision
1. **Material & Surface Fidelity:**
   - Implement authentic Fluent 2 Acrylic and Mica materials with hardware-accelerated `backdrop-filter: blur(24px) saturate(140%)`, subtle 1px specular borders, and dynamic ambient background crossfades.
2. **Collapse Launcher Cinematic Showcase:**
   - Dynamically crossfade the full-window ambient background to match the selected or hovered game.
   - Provide an expandable left quick-switch strip with live running indicators.
3. **RecompLauncher Technical Transparency & Tooling:**
   - Add save snapshot management (Backup & Restore to `.zip` or timestamped directory).
   - Add launch option presets (DirectX 11, DirectX 12, Vulkan, Borderless, High Priority).
   - Add PE binary and emulator inspection (Goldberg, CODEX, RUNE, FLT detection).
4. **Wox Spotlight Action Commands:**
   - Expand `Ctrl + K` palette with prefix commands (`>play`, `>saves`, `>folder`, `>rescan`, `>stats`).
5. **LastWave Live Hub:**
   - Elevate the bottom floating dock with live session audio/activity visualizer waves and process inspector.

## Consequences
- Rich, desktop-grade gaming client experience rivaling modern Steam and custom launcher ecosystems.
- Zero feature compromises while maintaining sub-second native responsiveness via Microsoft Edge WebView2.
