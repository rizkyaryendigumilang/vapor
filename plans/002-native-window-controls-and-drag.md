# Plan 002: Native Window Controls & Drag Region Integration

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step.
>
> **Drift check (run first)**: `git diff --stat e8533ce..HEAD -- resources/js/main.js resources/index.html`

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/001-motion-performance-and-reduced-motion.md
- **Category**: desktop | dx
- **Planned at**: commit `e8533ce`, 2026-11-26

## Why this matters

A desktop game launcher should feel completely native. The titlebar needs `-webkit-app-region: drag` so users can seamlessly grab and move the window across multiple monitors, while interactive buttons have `-webkit-app-region: no-drag`. Furthermore, the native minimize, maximize, and close caption buttons in `#btn-win-minimize`, `#btn-win-maximize`, and `#btn-win-close` must be wired to Neutralino's window API with defensive fallbacks.

## Current state

- File: `resources/index.html` (contains `#btn-win-minimize`, `#btn-win-maximize`, `#btn-win-close`)
- File: `resources/js/main.js` (initializes event listeners in `bindEvents()`)

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run Tests | `npm test` | 24 tests pass, exit code 0 |

## Implementation Steps

1. In `resources/js/main.js` under `bindEvents()`:
   ```javascript
   // Native Window Caption Controls
   const btnWinMin = document.getElementById('btn-win-minimize');
   const btnWinMax = document.getElementById('btn-win-maximize');
   const btnWinClose = document.getElementById('btn-win-close');

   btnWinMin?.addEventListener('click', async () => {
     if (typeof window !== 'undefined' && window.Neutralino?.window) {
       await window.Neutralino.window.minimize();
     }
   });

   btnWinMax?.addEventListener('click', async () => {
     if (typeof window !== 'undefined' && window.Neutralino?.window) {
       const isMax = await window.Neutralino.window.isMaximized();
       if (isMax) await window.Neutralino.window.unmaximize();
       else await window.Neutralino.window.maximize();
     }
   });

   btnWinClose?.addEventListener('click', () => {
     if (typeof window !== 'undefined' && window.Neutralino?.app) {
       window.Neutralino.app.exit();
     }
   });
   ```
2. Verify that `resources/styles/steam-theme.css` has `-webkit-app-region: drag` on `.win11-titlebar` and `-webkit-app-region: no-drag` on controls.
3. Run `npm test`.

## STOP conditions
- If any window API call throws unhandled exceptions during execution.
