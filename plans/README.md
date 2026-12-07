# Vapor Launcher — Senior Advisor Improvement & Motion Roadmap

This roadmap compiles the results of the comprehensive codebase audit conducted under `/improve` and `/improve-animations`, measured against the user's 5 core desktop references:
1. **WinUI 3 / Fluent UI** (`bdlukaa/fluent_ui`)
2. **Collapse Launcher** (`CollapseLauncher/Collapse`)
3. **RecompLauncher** (`recomplauncher.com`)
4. **Wox Launcher** (`Wox-launcher/Wox`)
5. **LastWave Desktop** (`Clash-Projects/LastWave-Desktop`)

---

## Vetted Findings Table (Ranked by Leverage)

| # | Severity | Category | Location | Finding | Fix Summary |
|---|---|---|---|---|---|
| 01 | **HIGH** | Motion Perf | `resources/styles/steam-theme.css` | 15 occurrences of `transition: all` triggering off-GPU style recalculations and layout thrash | Replace with explicit composite-only transitions (`transform`, `opacity`, `background`, `border-color`) |
| 02 | **HIGH** | Accessibility | `resources/styles/steam-theme.css` | Missing `@media (prefers-reduced-motion: reduce)` compliance | Add reduced-motion override keeping opacity/state transitions and suppressing aggressive translates |
| 03 | **HIGH** | Native Desktop | `resources/js/main.js`, `index.html` | Window caption buttons (minimize, maximize, close) added to DOM but need full Neutralino window bridge wiring | Attach event listeners calling `Neutralino.window.minimize()`, `maximize()`, and `Neutralino.app.exit()` |
| 04 | **HIGH** | Native Desktop | `resources/js/components/grid-view.js` | Missing native desktop right-click Context Menu on game cards | Implement WinUI 3 acrylic context menu (`contextmenu` event) with actions: Launch, Steam Run, Folder, Snapshot, Favorite, Artwork |
| 05 | **MED** | Motion / Physicality | `resources/styles/steam-theme.css` | Missing `:active` tactile compression scale on chips, buttons, and list rows | Add `transform: scale(0.97)` on `:active` with 120ms ease-out |
| 06 | **MED** | Desktop Polish | `resources/index.html`, `main.js` | Left Navigation pane lacks desktop drive capacity indicator | Add dynamic host drive status in sidebar footer (`D:\ Games Library Ready`) |

---

## Execution Order & Dependency Graph

```mermaid
flowchart TD
  P1["001: Motion Performance & Reduced Motion"] --> P2["002: Native Window Controls & Drag Region"]
  P2 --> P3["003: Fluent Context Menu & Interactions"]
  P3 --> P4["004: Modern Desktop Polish & Storage Stats"]
```

## Plans Index

| Plan | Priority | Effort | Risk | Status | Description |
|---|---|---|---|---|---|
| [001-motion-performance-and-reduced-motion.md](001-motion-performance-and-reduced-motion.md) | P1 | S | LOW | Pending | Eliminate `transition: all`, add reduced motion, optimize easing tokens |
| [002-native-window-controls-and-drag.md](002-native-window-controls-and-drag.md) | P1 | S | LOW | Pending | Wire native window minimize/maximize/close and secure drag regions |
| [003-fluent-context-menu-and-interactions.md](003-fluent-context-menu-and-interactions.md) | P1 | M | LOW | Pending | WinUI 3 Fluent acrylic right-click context menu on game cards |
| [004-modern-desktop-polish-and-storage-stats.md](004-modern-desktop-polish-and-storage-stats.md) | P2 | S | LOW | Pending | Add disk space/library indicator and tactile active-press feedback |
