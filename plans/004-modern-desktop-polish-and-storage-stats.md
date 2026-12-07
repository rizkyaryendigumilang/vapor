# Plan 004: Modern Desktop Polish & Storage Stats

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step.
>
> **Drift check (run first)**: `git diff --stat e8533ce..HEAD -- resources/styles/steam-theme.css resources/index.html`

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/003-fluent-context-menu-and-interactions.md
- **Category**: desktop | ui
- **Planned at**: commit `e8533ce`, 2026-11-26

## Why this matters

Modern Windows 11 desktop launchers (RecompLauncher & Collapse) display tactile feedback on all controls and provide persistent host environment status in the sidebar (such as indexed game count and storage drive ready state).

## Current state

- File: `resources/index.html` (sidebar navigation footer)
- File: `resources/styles/steam-theme.css` (button active states)

## Implementation Steps

1. In `resources/styles/steam-theme.css`:
   - Ensure all clickable interactive controls (`.win11-platform-chip`, `.win11-pivot-button`, `.win11-icon-btn`, `.win11-nav-item`) have tactile active compression:
     ```css
     .win11-platform-chip:active,
     .win11-pivot-button:active,
     .win11-icon-btn:active,
     .win11-nav-item:active {
       transform: scale(0.97);
     }
     ```
2. In `resources/index.html` (sidebar footer, above System/Preferences):
   Add a quiet, clean system storage badge:
   ```html
   <div class="nav-system-status">
     <div class="nav-status-dot"></div>
     <span id="nav-system-status-text">Host Library Ready (D:\)</span>
   </div>
   ```
3. Run `npm test`.

## STOP conditions
- If layout breaks on collapsed navigation state.
