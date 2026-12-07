# Plan 003: Fluent Context Menu & Card Interactions

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step.
>
> **Drift check (run first)**: `git diff --stat e8533ce..HEAD -- resources/js/components/grid-view.js resources/js/main.js`

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/002-native-window-controls-and-drag.md
- **Category**: desktop | ui
- **Planned at**: commit `e8533ce`, 2026-11-26

## Why this matters

In desktop launchers (Steam, Collapse Launcher, RecompLauncher), right-clicking a game poster card is the primary way power users access actions like Open Folder, Save Snapshots, Steam Run, and Manage. Implementing this turns Vapor from feeling like a web-page into a rich Windows 11 desktop software application.

## Current state

- File: `resources/js/components/grid-view.js` (attaches click, hover, keydown to cards, but misses `contextmenu`)
- File: `resources/js/main.js` (orchestrates components and modals)
- File: `resources/index.html` (has `<div id="context-menu-container"></div>`)
- File: `resources/styles/steam-theme.css` (has `.win11-context-menu`, `.win11-context-item`, `.win11-context-divider`)

## Implementation Steps

1. In `resources/js/components/grid-view.js`:
   - Add `onGameContextMenu` callback to constructor parameters.
   - In event delegation, listen to `contextmenu`:
     ```javascript
     gridContainer.addEventListener('contextmenu', (e) => {
       const card = e.target.closest('.win11-card');
       if (!card) return;
       e.preventDefault();
       const game = this.gamesMap?.get(card.dataset.id);
       if (game && typeof this.onGameContextMenu === 'function') {
         this.onGameContextMenu(game, e.clientX, e.clientY);
       }
     });
     ```
2. In `resources/js/main.js`:
   - Pass `onGameContextMenu: (game, x, y) => this.showContextMenu(game, x, y)` to `new GridViewComponent(...)`.
   - Implement `showContextMenu(game, x, y)`:
     Render acrylic context menu into `#context-menu-container` with bounds clamping (prevent off-screen positioning):
     - `▷ Launch Game` (or `■ Stop Process` if running)
     - If `game.appId` or `game.source === 'steam'`: `⚡ Steam Protocol Run`
     - If `game.source === 'recomp'`: `⚙ RecompLauncher Configuration`
     - Divider
     - `📁 Open Game Folder`
     - `💾 Create Save Snapshot`
     - `📂 Open AppData Saves`
     - Divider
     - `⭐ ${game.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}`
     - `🎨 Edit Artwork & Details`
   - Attach global `click` and `keydown (Escape)` listeners to close the context menu.
3. Run `npm test`.

## STOP conditions
- If context menu fails to close on outside click or causes duplicate menus.
