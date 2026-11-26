/**
 * Vapor UI - Windows 11 WinUI 3 Shelf View Component
 * (Inspired by bdlukaa/fluent_ui, Collapse Launcher & RecompLauncher)
 * Strictly unslopped: quiet chrome, authentic SVG icons, zero emoji.
 */

import { launcherService } from '../services/launcher.js';
import { storageService } from '../services/storage.js';

export class GridViewComponent {
  constructor({ containerId, onGameClick, onAddGameClick, onLaunchGame }) {
    this.container = document.getElementById(containerId);
    this.onGameClick = onGameClick;
    this.onAddGameClick = onAddGameClick;
    this.onLaunchGame = onLaunchGame;
    this.viewMode = 'grid'; // 'grid' | 'list'
  }

  setViewMode(mode) {
    this.viewMode = mode;
  }

  render(games = []) {
    if (!this.container) return;

    if (games.length === 0) {
      this.container.innerHTML = `
        <div class="empty-state">
          <div class="empty-radar">
            <svg class="empty-gamepad-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4-3c-.83 0-1.5-.67-1.5-1.5S18.67 9 19.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/>
            </svg>
          </div>
          <div class="empty-text">No Games Detected</div>
          <div class="empty-subtext">
            Add a directory containing your standalone PC games, or load sample titles to explore the interface.
          </div>
          <div style="display: flex; gap: 10px; margin-top: 8px;">
            <button class="win11-btn-primary" id="btn-empty-scan" style="padding: 9px 20px;">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
              </svg>
              <span>Add Directory...</span>
            </button>
            <button class="win11-btn-standard" id="btn-empty-demo" style="padding: 9px 18px;">
              <span>Load Sample Titles</span>
            </button>
          </div>
        </div>
      `;

      document.getElementById('btn-empty-scan')?.addEventListener('click', () => {
        if (typeof this.onAddGameClick === 'function') this.onAddGameClick();
      });

      document.getElementById('btn-empty-demo')?.addEventListener('click', async () => {
        await storageService.loadSampleGames();
        window.location.reload();
      });

      return;
    }

    if (this.viewMode === 'list') {
      this.renderListView(games);
    } else {
      this.renderGridView(games);
    }
  }

  renderGridView(games) {
    const spotlightGame = games.find(g => (g.playtimeSeconds || 0) > 0) || games[0];
    const isSpotlightRunning = spotlightGame ? launcherService.isGameRunning(spotlightGame.id) : false;

    this.container.innerHTML = `
      <div class="win11-shelf">
        ${spotlightGame ? `
          <!-- Windows 11 / Collapse Spotlight Hero Card -->
          <div class="win11-hero-card" style="background-image: url('${spotlightGame.bannerUrl || spotlightGame.coverUrl}');">
            <div class="win11-hero-overlay"></div>
            <div class="win11-hero-content">
              <div class="win11-badge">Featured</div>
              ${spotlightGame.logoUrl ? `
                <img class="win11-hero-logo" src="${spotlightGame.logoUrl}" onerror="this.style.display='none'" alt="" />
              ` : ''}
              <h1 class="win11-hero-title">${spotlightGame.title}</h1>
              <div class="win11-hero-meta">
                <span>${spotlightGame.formattedPlaytime} logged</span>
                <span>&bull;</span>
                <span>${spotlightGame.genres.slice(0, 3).join(', ')}</span>
                <span>&bull;</span>
                <span style="color: var(--win11-accent); font-size: 11.5px;">x64 Standalone</span>
              </div>
              <div class="win11-hero-actions">
                <button class="win11-play-btn ${isSpotlightRunning ? 'running' : ''}" id="btn-spotlight-play">
                  <svg style="width: 14px; height: 14px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
                    ${isSpotlightRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
                  </svg>
                  <span>${isSpotlightRunning ? 'Stop process' : 'Play now'}</span>
                </button>
                <button class="win11-btn-standard" id="btn-spotlight-details" style="padding: 9px 18px;">
                  <span>Hub & Details</span>
                </button>
              </div>
            </div>
          </div>
        ` : ''}

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
          <div style="font-size: 15px; font-weight: 750; color: #fff; display: flex; align-items: center; gap: 8px;">
            <span>Installed Titles</span>
            <span style="font-size: 11px; font-weight: 700; color: var(--win11-accent); background: rgba(0, 120, 212, 0.16); padding: 1px 7px; border-radius: 999px;">${games.length}</span>
          </div>
          <span style="font-size: 11.5px; color: var(--win11-text-tertiary);">Hover to quick launch &bull; Click for hub</span>
        </div>

        <div class="game-grid-win11" id="game-grid-container"></div>
      </div>
    `;

    // Spotlight handlers
    if (spotlightGame) {
      document.getElementById('btn-spotlight-play')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (typeof this.onLaunchGame === 'function') {
          this.onLaunchGame(spotlightGame);
        } else {
          if (launcherService.isGameRunning(spotlightGame.id)) {
            await launcherService.stopGame(spotlightGame.id);
          } else {
            await launcherService.launchGame(spotlightGame);
          }
        }
      });

      document.getElementById('btn-spotlight-details')?.addEventListener('click', () => {
        if (typeof this.onGameClick === 'function') {
          this.onGameClick(spotlightGame);
        }
      });
    }

    // Grid Cards
    const gridContainer = document.getElementById('game-grid-container');
    const fragment = document.createDocumentFragment();
    this.gamesMap = new Map(games.map(g => [g.id, g]));

    games.forEach((game) => {
      const isRunning = launcherService.isGameRunning(game.id);
      const card = document.createElement('div');
      card.className = 'win11-card';
      card.dataset.id = game.id;
      card.tabIndex = 0;

      card.innerHTML = `
        <img class="win11-poster" src="${game.coverUrl}" loading="lazy" decoding="async" onerror="this.src='/icons/fluent_logo.png'" alt="${game.title}" />
        <span class="win11-card-arch">x64 Native</span>
        ${isRunning ? '<span class="win11-badge-running">Running</span>' : ''}
        
        <!-- RecompLauncher Hover Quick Play Button -->
        <button class="win11-card-quickplay ${isRunning ? 'running' : ''}" data-action="quickplay" title="${isRunning ? 'Stop Game' : 'Quick Launch'}">
          <svg viewBox="0 0 24 24" style="width: 12px; height: 12px; fill: currentColor;" aria-hidden="true">
            ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
          </svg>
          <span>${isRunning ? 'Stop' : 'Play'}</span>
        </button>

        <div class="win11-card-overlay">
          <div class="win11-card-name">${game.title}</div>
          <div class="win11-card-sub">${game.formattedPlaytime}</div>
        </div>
      `;

      fragment.appendChild(card);
    });

    gridContainer.appendChild(fragment);

    // Event Delegation: single listener for all cards to maximize memory efficiency
    if (!this._isDelegated) {
      gridContainer.addEventListener('click', async (e) => {
        const quickPlayBtn = e.target.closest('.win11-card-quickplay');
        const card = e.target.closest('.win11-card');
        if (!card) return;

        const game = this.gamesMap?.get(card.dataset.id);
        if (!game) return;

        if (quickPlayBtn) {
          e.stopPropagation();
          if (typeof this.onLaunchGame === 'function') {
            this.onLaunchGame(game);
          } else {
            if (launcherService.isGameRunning(game.id)) {
              await launcherService.stopGame(game.id);
            } else {
              await launcherService.launchGame(game);
            }
          }
          return;
        }

        if (typeof this.onGameClick === 'function') {
          this.onGameClick(game);
        }
      });

      gridContainer.addEventListener('keydown', (e) => {
        const card = e.target.closest('.win11-card');
        if (!card) return;
        const game = this.gamesMap?.get(card.dataset.id);
        if (!game) return;

        if (e.key === 'Enter') {
          if (typeof this.onGameClick === 'function') this.onGameClick(game);
        } else if (e.key === ' ') {
          e.preventDefault();
          if (typeof this.onLaunchGame === 'function') this.onLaunchGame(game);
        }
      });

      this._isDelegated = true;
    }

    gridContainer.appendChild(fragment);
  }

  renderListView(games) {
    this.container.innerHTML = `
      <div class="win11-shelf">
        <div style="font-size: 15px; font-weight: 750; color: #fff; margin-bottom: 6px;">
          <span>Installed Titles (${games.length})</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;" id="game-list-view-container"></div>
      </div>
    `;

    const listContainer = document.getElementById('game-list-view-container');
    const fragment = document.createDocumentFragment();

    games.forEach((game) => {
      const isRunning = launcherService.isGameRunning(game.id);
      const row = document.createElement('div');
      row.className = 'win11-dir-card';
      row.style.cursor = 'pointer';

      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 14px; flex: 1;">
          <img style="width: 40px; height: 54px; object-fit: cover; border-radius: var(--win11-radius-small); border: 1px solid var(--win11-stroke);" src="${game.coverUrl}" onerror="this.src='/icons/fluent_logo.png'" alt="" />
          <div>
            <div style="font-size: 13.5px; font-weight: 700; color: #fff;">${game.title}</div>
            <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">
              ${game.developer || 'Standalone'} &bull; <span style="color: var(--win11-text-tertiary);">${game.executablePath.replace(/^.*[\\\/]/, '')}</span>
            </div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 16px;">
          <span style="font-size: 12px; color: var(--win11-text-secondary);">${game.formattedPlaytime}</span>
          <button class="win11-btn-primary btn-list-launch" style="padding: 6px 16px; font-size: 12px;">
            ${isRunning ? 'STOP' : 'PLAY'}
          </button>
        </div>
      `;

      row.querySelector('.btn-list-launch')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (typeof this.onLaunchGame === 'function') {
          this.onLaunchGame(game);
        } else {
          if (launcherService.isGameRunning(game.id)) {
            await launcherService.stopGame(game.id);
          } else {
            await launcherService.launchGame(game);
          }
        }
      });

      row.addEventListener('click', () => {
        if (typeof this.onGameClick === 'function') {
          this.onGameClick(game);
        }
      });

      fragment.appendChild(row);
    });

    listContainer.appendChild(fragment);
  }
}
