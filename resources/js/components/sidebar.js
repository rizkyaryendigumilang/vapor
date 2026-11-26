/**
 * Steam UI - Sidebar Component
 * Manages game list, search filtering, category sorting, and selection.
 */

import { storageService } from '../services/storage.js';
import { launcherService } from '../services/launcher.js';

export class SidebarComponent {
  constructor({ containerId, onSelectGame, onAddGameClick }) {
    this.container = document.getElementById(containerId);
    this.searchInput = document.getElementById('game-search');
    this.categorySelect = document.getElementById('filter-category');
    this.gameCountEl = document.getElementById('sidebar-game-count');
    this.addGameBtn = document.getElementById('btn-add-game-modal');

    this.onSelectGame = onSelectGame;
    this.onAddGameClick = onAddGameClick;

    this.selectedGameId = null;
    this.searchQuery = '';
    this.categoryFilter = 'all';

    this.initEvents();
  }

  initEvents() {
    if (this.searchInput) {
      this.searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.render();
      });
    }

    if (this.categorySelect) {
      this.categorySelect.addEventListener('change', (e) => {
        this.categoryFilter = e.target.value;
        this.render();
      });
    }

    if (this.addGameBtn) {
      this.addGameBtn.addEventListener('click', () => {
        if (typeof this.onAddGameClick === 'function') {
          this.onAddGameClick();
        }
      });
    }

    // React to game launch / stop events
    launcherService.onStateChange(() => {
      this.render();
    });
  }

  setSelected(gameId) {
    this.selectedGameId = gameId;
    this.render();
  }

  getFilteredGames() {
    let games = storageService.getAllGames();

    // Category filter
    if (this.categoryFilter === 'favorites') {
      games = games.filter(g => g.isFavorite);
    } else if (this.categoryFilter === 'recent') {
      games = games.filter(g => g.lastPlayed).sort((a, b) => new Date(b.lastPlayed) - new Date(a.lastPlayed));
    } else {
      // Default alphabetical sort
      games = games.sort((a, b) => a.title.localeCompare(b.title));
    }

    // Search query filter
    if (this.searchQuery) {
      games = games.filter(g =>
        g.title.toLowerCase().includes(this.searchQuery) ||
        (g.cleanTitle && g.cleanTitle.toLowerCase().includes(this.searchQuery))
      );
    }

    return games;
  }

  render() {
    if (!this.container) return;

    const games = this.getFilteredGames();
    if (this.gameCountEl) {
      this.gameCountEl.textContent = `${games.length} GAMES`;
    }

    if (games.length === 0) {
      this.container.innerHTML = `
        <div style="padding: 24px 16px; text-align: center; color: var(--steam-text-muted); font-size: 11px;">
          ${this.searchQuery ? 'No matching games found.' : 'No games in library.<br>Click "Add a Game" below.'}
        </div>
      `;
      return;
    }

    this.container.innerHTML = '';
    const fragment = document.createDocumentFragment();

    for (const game of games) {
      const isRunning = launcherService.isGameRunning(game.id);
      const isSelected = this.selectedGameId === game.id;

      const item = document.createElement('div');
      item.className = `game-list-item ${isSelected ? 'active' : ''} ${isRunning ? 'running' : ''}`;
      item.dataset.id = game.id;

      // Icon: use cover thumbnail or default
      const iconSrc = game.iconUrl || game.coverUrl || '/resources/icons/appIcon.png';

      item.innerHTML = `
        <img class="game-list-icon" src="${iconSrc}" onerror="this.src='/resources/icons/appIcon.png'" alt="" />
        <span class="game-list-title" title="${game.title}">${game.title}</span>
        ${game.isFavorite ? '<span style="color: var(--steam-gold); font-size: 11px;">★</span>' : ''}
        <span class="game-list-status ${isRunning ? 'running' : ''}"></span>
      `;

      item.addEventListener('click', () => {
        this.selectedGameId = game.id;
        this.render();
        if (typeof this.onSelectGame === 'function') {
          this.onSelectGame(game);
        }
      });

      fragment.appendChild(item);
    }

    this.container.appendChild(fragment);
  }
}
