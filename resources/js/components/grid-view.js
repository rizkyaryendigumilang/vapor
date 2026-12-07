/**
 * Vapor UI - Windows 11 WinUI 3 Shelf View Component
 * (Inspired by bdlukaa/fluent_ui, Collapse Launcher & RecompLauncher)
 * Strictly unslopped: quiet chrome, authentic SVG icons, zero emoji.
 */

import { launcherService } from '../services/launcher.js';
import { storageService } from '../services/storage.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class GridViewComponent {
  constructor({ containerId, onGameClick, onAddGameClick, onLaunchGame, onGameHover, onContextMenu }) {
    this.container = document.getElementById(containerId);
    this.onGameClick = onGameClick;
    this.onAddGameClick = onAddGameClick;
    this.onLaunchGame = onLaunchGame;
    this.onGameHover = onGameHover;
    this.onContextMenu = onContextMenu;
    try {
      this.viewMode = (typeof localStorage !== 'undefined' && localStorage.getItem('vapor_view_mode')) || 'grid';
      this.cardSize = (typeof localStorage !== 'undefined' && localStorage.getItem('vapor_card_size')) || 'medium';
    } catch {
      this.viewMode = 'grid'; // 'grid' | 'list'
      this.cardSize = 'medium'; // 'small' | 'medium' | 'large'
    }
    this.isHeroCollapsed = false;
    this.spotlightIndex = 0;
    this.spotlightTimer = null;
    this.heroGames = [];
  }

  setCardSize(size) {
    this.cardSize = size;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('vapor_card_size', size);
      }
    } catch {}
    const gridContainer = document.getElementById('game-grid-container');
    if (gridContainer) {
      gridContainer.classList.remove('size-small', 'size-medium', 'size-large');
      gridContainer.classList.add(`size-${this.cardSize}`);
    }
    document.querySelectorAll('.win11-density-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.size === size);
    });
  }

  setViewMode(mode) {
    this.viewMode = mode;
    try {
      storageService.saveSettings({ preferredView: mode });
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('vapor_view_mode', mode);
      }
    } catch {}
    if (typeof window !== 'undefined' && window.vaporApp) {
      window.vaporApp.viewMode = mode;
      const viewToggleLabel = document.getElementById('view-toggle-label');
      const viewToggleIcon = document.getElementById('view-toggle-icon');
      if (viewToggleLabel) viewToggleLabel.textContent = mode === 'list' ? 'List' : 'Cards';
      if (viewToggleIcon) {
        viewToggleIcon.innerHTML = mode === 'list'
          ? '<path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/>'
          : '<path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm6 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-6v6h5V5h-5z"/>';
      }
    }
  }

  renderGameCards(games) {
    const targetGames = games || this.lastGames || [];
    if (this.viewMode === 'list') {
      this.clearSpotlightTimer();
      this.renderListView(targetGames);
    } else {
      this.renderGridView(targetGames);
    }
  }

  renderSkeleton(count = 8) {
    this.clearSpotlightTimer();
    if (!this.container) return;
    const skeletonCards = Array.from({ length: count }, () => `
      <div class="win11-card skeleton">
        <div class="win11-card-overlay" style="background: none; padding: 14px 12px;">
          <div class="skeleton-shimmer-bar" style="width: 72%; height: 12px; background: rgba(255,255,255,0.08); border-radius: 4px; margin-bottom: 6px;"></div>
          <div class="skeleton-shimmer-bar" style="width: 42%; height: 10px; background: rgba(255,255,255,0.05); border-radius: 4px;"></div>
        </div>
      </div>
    `).join('');

    this.container.innerHTML = `
      <div class="win11-shelf">
        <div class="game-grid-win11 size-${this.cardSize}" id="game-grid-container">
          ${skeletonCards}
        </div>
      </div>
    `;
  }

  render(games = [], meta = {}) {
    if (!this.container) return;
    this.lastGames = games;
    this.lastMeta = meta;
    this.isSearching = Boolean(meta.searchQuery);

    if (games.length === 0) {
      const isFiltered = (meta.totalGames || 0) > 0;
      if (isFiltered) {
        this.container.innerHTML = `
          <div class="empty-state">
            <div class="empty-radar">
              <svg class="empty-gamepad-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
              </svg>
            </div>
            <div class="empty-text">No Matching Titles</div>
            <div class="empty-subtext">
              No games found matching your active filter or search query. Try searching with different keywords or reset your filters.
            </div>
            <div style="display: flex; gap: 10px; margin-top: 10px;">
              <button class="win11-btn-primary" id="btn-empty-clear-filter" style="padding: 8px 22px;">
                <span>Clear Filters</span>
              </button>
            </div>
          </div>
        `;

        document.getElementById('btn-empty-clear-filter')?.addEventListener('click', () => {
          if (typeof meta.onClearFilter === 'function') meta.onClearFilter();
        });
        return;
      }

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
      this.clearSpotlightTimer();
      this.renderListView(games);
    } else {
      this.renderGridView(games);
    }
  }

  startSpotlightTimer() {
    this.clearSpotlightTimer();
    if (!this.heroGames || this.heroGames.length <= 1 || this.isHeroCollapsed) return;
    this.spotlightTimer = setInterval(() => {
      this.switchSpotlight(this.spotlightIndex + 1);
    }, 8000);
  }

  clearSpotlightTimer() {
    if (this.spotlightTimer) {
      clearInterval(this.spotlightTimer);
      this.spotlightTimer = null;
    }
  }

  switchSpotlight(newIdx) {
    if (!this.heroGames || this.heroGames.length <= 1) return;
    const heroCard = document.getElementById('hero-card');
    if (!heroCard) return;

    this.spotlightIndex = (newIdx + this.heroGames.length) % this.heroGames.length;
    const game = this.heroGames[this.spotlightIndex];
    if (!game) return;

    const isRunning = launcherService.isGameRunning(game.id);

    // Smooth backdrop transition
    heroCard.style.backgroundImage = `url('${game.bannerUrl || game.coverUrl || '/icons/fluent_logo.png'}')`;

    // Trigger subtle content fade animation
    const heroContent = document.getElementById('hero-content');
    if (heroContent) {
      heroContent.classList.remove('fade-in');
      void heroContent.offsetWidth; // trigger reflow
      heroContent.classList.add('fade-in');
    }

    // Update logo or fallback to title
    const heroLogo = document.getElementById('hero-logo');
    if (heroLogo) {
      if (game.logoUrl) {
        heroLogo.src = game.logoUrl;
        heroLogo.style.display = 'block';
      } else {
        heroLogo.style.display = 'none';
      }
    }

    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) {
      heroTitle.textContent = game.title;
    }

    const heroMeta = document.getElementById('hero-meta');
    if (heroMeta) {
      const genres = (game.genres && game.genres.length > 0) ? `<span>&bull;</span><span>${game.genres.slice(0, 2).join(', ')}</span>` : '';
      heroMeta.innerHTML = `<span>${game.formattedPlaytime} logged</span>${genres}`;
    }

    // Update play button state and label
    const playBtn = document.getElementById('btn-spotlight-play');
    if (playBtn) {
      playBtn.className = `win11-play-btn ${isRunning ? 'running' : ''}`;
      playBtn.innerHTML = `
        <svg style="width: 14px; height: 14px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
          ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
        </svg>
        <span>${isRunning ? 'Stop process' : 'Play now'}</span>
      `;
    }

    // Update carousel indicator dots
    const dots = document.querySelectorAll('.hero-indicator-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === this.spotlightIndex);
    });
  }

  renderGridView(games) {
    this.clearSpotlightTimer();
    this.heroGames = games;

    if (this.spotlightIndex >= this.heroGames.length) {
      this.spotlightIndex = 0;
    }

    const spotlightGame = this.heroGames[this.spotlightIndex] || games[0];
    const isSpotlightRunning = spotlightGame ? launcherService.isGameRunning(spotlightGame.id) : false;
    const totalHeroGames = this.heroGames.length;

    this.container.innerHTML = `
      <div class="win11-shelf ${this.isSearching ? 'is-searching' : ''}">
        ${(spotlightGame && !this.isHeroCollapsed) ? `
          <!-- Windows 11 / Minimalist Spotlight Hero Card with Dynamic Carousel -->
          <div class="win11-hero-container" id="hero-container" style="position: relative;">
            <div class="win11-hero-card" id="hero-card" style="background-image: url('${spotlightGame.bannerUrl || spotlightGame.coverUrl || '/icons/fluent_logo.png'}');">
              
              <!-- Previous & Next Navigation Controls (Shown on hover if > 1 game) -->
              ${totalHeroGames > 1 ? `
                <button type="button" class="win11-hero-nav-btn prev" id="btn-hero-prev" title="Previous game" aria-label="Previous featured game">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
                </button>
                <button type="button" class="win11-hero-nav-btn next" id="btn-hero-next" title="Next game" aria-label="Next featured game">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                </button>
              ` : ''}

              <!-- Collapse Button -->
              <button type="button" class="win11-icon-btn btn-collapse-hero" id="btn-collapse-hero" title="Hide featured banner" aria-label="Hide featured banner" style="position: absolute; top: 14px; right: 16px; z-index: 5; background: rgba(16, 18, 24, 0.72); border: 1px solid rgba(255, 255, 255, 0.14); width: 32px; height: 32px; border-radius: 8px;">
                <svg style="width: 14px; height: 14px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
              </button>

              <!-- Indicators (Dots / Counter) -->
              ${totalHeroGames > 1 ? `
                <div class="win11-hero-indicators" id="hero-indicators">
                  ${this.heroGames.slice(0, 8).map((_, i) => `
                    <div class="hero-indicator-dot ${i === this.spotlightIndex ? 'active' : ''}" data-idx="${i}" title="View slide ${i + 1}"></div>
                  `).join('')}
                  ${totalHeroGames > 8 ? `
                    <span style="font-size: 10px; color: rgba(255,255,255,0.7); margin-left: 2px;">+${totalHeroGames - 8}</span>
                  ` : ''}
                </div>
              ` : ''}

              <div class="win11-hero-overlay"></div>
              <div class="win11-hero-content" id="hero-content">
                ${spotlightGame.logoUrl ? `
                  <img class="win11-hero-logo" id="hero-logo" src="${safeUrl(spotlightGame.logoUrl, '')}" onerror="this.style.display='none'" alt="${escapeHtml(spotlightGame.title)} logo" />
                ` : '<div id="hero-logo" style="display: none;"></div>'}
                <h1 class="win11-hero-title" id="hero-title">${escapeHtml(spotlightGame.title)}</h1>
                <div class="win11-hero-meta" id="hero-meta">
                  <span>${spotlightGame.formattedPlaytime} logged</span>
                  ${(spotlightGame.genres && spotlightGame.genres.length > 0) ? `<span>&bull;</span><span>${spotlightGame.genres.slice(0, 2).join(', ')}</span>` : ''}
                </div>
                <div class="win11-hero-actions" id="hero-actions">
                  <button class="win11-play-btn ${isSpotlightRunning ? 'running' : ''}" id="btn-spotlight-play">
                    <svg style="width: 14px; height: 14px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
                      ${isSpotlightRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
                    </svg>
                    <span>${isSpotlightRunning ? 'Stop process' : 'Play now'}</span>
                  </button>
                  <button class="win11-btn-standard" id="btn-spotlight-details" style="padding: 9px 20px; font-size: 13.5px;">
                    <span>Hub & Details</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
          <div style="font-size: 14px; font-weight: 700; color: var(--win11-text-primary); display: flex; align-items: center; gap: 8px;">
            <span>Installed Titles</span>
            <span class="tabular-num" style="font-size: 11px; font-weight: 700; color: var(--win11-accent); background: rgba(0, 120, 212, 0.12); padding: 2px 7px; border-radius: 6px;">${games.length}</span>
            ${(this.isHeroCollapsed && spotlightGame) ? `
              <button type="button" class="win11-btn-standard" id="btn-expand-hero" style="padding: 2px 8px; font-size: 11px; margin-left: 6px;">Show Featured</button>
            ` : ''}
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <!-- Card Density Switcher: S / M / L -->
            <div class="win11-density-group" role="group" aria-label="Card size">
              <button type="button" class="win11-density-btn ${this.cardSize === 'small' ? 'active' : ''}" data-size="small" title="Compact cards">S</button>
              <button type="button" class="win11-density-btn ${this.cardSize === 'medium' ? 'active' : ''}" data-size="medium" title="Standard cards">M</button>
              <button type="button" class="win11-density-btn ${this.cardSize === 'large' ? 'active' : ''}" data-size="large" title="Large cards">L</button>
            </div>
            <!-- View Mode Switcher: List vs Grid -->
            <div class="win11-view-toggle-group" id="view-mode-toggle" title="Switch View Mode">
              <button type="button" class="win11-view-toggle-btn ${this.viewMode === 'list' ? 'active' : ''}" id="btn-view-mode-list" title="List View" aria-label="List View">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h2.5v2H4zm0 5h2.5v2H4zm0 5h2.5v2H4zm5-10h11v2H9zm0 5h11v2H9zm0 5h11v2H9z"/></svg>
              </button>
              <button type="button" class="win11-view-toggle-btn ${this.viewMode === 'grid' ? 'active' : ''}" id="btn-view-mode-grid" title="Grid View" aria-label="Grid View">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>
              </button>
            </div>
          </div>
        </div>

        <div class="game-grid-win11 size-${this.cardSize}" id="game-grid-container"></div>
      </div>
    `;

    // Spotlight handlers
    if (spotlightGame && !this.isHeroCollapsed) {
      document.getElementById('btn-collapse-hero')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.clearSpotlightTimer();
        this.isHeroCollapsed = true;
        this.renderGridView(games);
      });

      document.getElementById('btn-spotlight-play')?.addEventListener('click', async (e) => {
        e.stopPropagation();
        const currentGame = this.heroGames[this.spotlightIndex] || spotlightGame;
        if (!currentGame) return;

        if (typeof this.onLaunchGame === 'function') {
          this.onLaunchGame(currentGame);
        } else {
          if (launcherService.isGameRunning(currentGame.id)) {
            await launcherService.stopGame(currentGame.id);
          } else {
            await launcherService.launchGame(currentGame);
          }
        }
        this.switchSpotlight(this.spotlightIndex);
      });

      document.getElementById('btn-spotlight-details')?.addEventListener('click', () => {
        const currentGame = this.heroGames[this.spotlightIndex] || spotlightGame;
        if (currentGame && typeof this.onGameClick === 'function') {
          this.onGameClick(currentGame);
        }
      });

      // Carousel Prev & Next Controls
      document.getElementById('btn-hero-prev')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.switchSpotlight(this.spotlightIndex - 1);
        this.startSpotlightTimer();
      });

      document.getElementById('btn-hero-next')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.switchSpotlight(this.spotlightIndex + 1);
        this.startSpotlightTimer();
      });

      // Indicator Dots Direct Navigation
      document.querySelectorAll('.hero-indicator-dot').forEach(dot => {
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          const targetIdx = parseInt(e.currentTarget.dataset.idx, 10);
          if (!isNaN(targetIdx)) {
            this.switchSpotlight(targetIdx);
            this.startSpotlightTimer();
          }
        });
      });

      // Pause auto-rotation whenever the user hovers anywhere over the hero card
      const heroCardEl = document.getElementById('hero-card');
      if (heroCardEl) {
        heroCardEl.addEventListener('mouseenter', () => this.clearSpotlightTimer());
        heroCardEl.addEventListener('mouseleave', () => this.startSpotlightTimer());
      }

      this.startSpotlightTimer();
    }

    if (this.isHeroCollapsed) {
      document.getElementById('btn-expand-hero')?.addEventListener('click', () => {
        this.isHeroCollapsed = false;
        this.renderGridView(games);
      });
    }

    // Card Density Switcher Handlers
    document.querySelectorAll('.win11-density-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextSize = e.currentTarget.dataset.size;
        if (nextSize) this.setCardSize(nextSize);
      });
    });

    // View Mode Switcher Handlers
    document.getElementById('btn-view-mode-list')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setViewMode('list');
      this.renderGameCards(games);
    });
    document.getElementById('btn-view-mode-grid')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setViewMode('grid');
      this.renderGameCards(games);
    });

    // Grid Cards
    const gridContainer = document.getElementById('game-grid-container');
    const fragment = document.createDocumentFragment();
    this.gamesMap = new Map(games.map(g => [g.id, g]));

    games.forEach((game, idx) => {
      const isRunning = launcherService.isGameRunning(game.id);
      const card = document.createElement('div');
      card.className = 'win11-card';
      if (card.style?.setProperty) {
        card.style.setProperty('--card-idx', Math.min(idx, 8));
      } else if (card.style) {
        card.style['--card-idx'] = Math.min(idx, 8);
      }
      card.dataset.id = game.id;
      card.tabIndex = 0;

      // Platform badge resolution: Silence redundant 'x64 Standalone' to eliminate visual clutter
      let archBadge = null;
      let archClass = '';
      if (game.source === 'steam' || (game.folderPath && game.folderPath.toLowerCase().includes('steamapps'))) {
        archBadge = 'Steam';
        archClass = 'steam';
      } else if (game.source === 'recomp' || (game.folderPath && game.folderPath.toLowerCase().includes('recomp'))) {
        archBadge = 'Recomp';
        archClass = 'recomp';
      } else if (game.emulatorType && !game.emulatorType.includes('Native') && !game.emulatorType.includes('Standalone')) {
        archBadge = game.emulatorType.replace(' Emulator', '').replace(' Executable', '');
        archClass = 'emulator';
      }

      card.innerHTML = `
        <img class="win11-poster" src="${safeUrl(game.coverUrl, '/icons/fluent_logo.png')}" loading="lazy" decoding="async" onerror="this.src='/icons/fluent_logo.png'" alt="${escapeHtml(game.title)}" />
        ${archBadge ? `<span class="win11-card-arch ${archClass}">${escapeHtml(archBadge)}</span>` : ''}
        ${isRunning ? '<span class="win11-badge-running">Running</span>' : ''}
        
        <!-- Hover Quick Play Button -->
        <button type="button" class="win11-card-quickplay ${isRunning ? 'running' : ''}" data-action="quickplay" title="${isRunning ? 'Stop Game' : 'Quick Launch'}">
          <svg viewBox="0 0 24 24" style="width: 12px; height: 12px; fill: currentColor;" aria-hidden="true">
            ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
          </svg>
          <span>${isRunning ? 'Stop' : 'Play'}</span>
        </button>

        <div class="win11-card-overlay">
          <div class="win11-card-name">${escapeHtml(game.title)}</div>
          <div class="win11-card-sub">${escapeHtml(game.formattedPlaytime || 'Never played')}</div>
        </div>
      `;

      fragment.appendChild(card);
    });

    gridContainer.appendChild(fragment);

    // Attach event delegation directly to the grid container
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
      } else if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const cards = Array.from(gridContainer.querySelectorAll('.win11-card'));
        const idx = cards.indexOf(card);
        if (idx === -1 || cards.length === 0) return;

        let cols = 1;
        try {
          const tpl = window.getComputedStyle?.(gridContainer)?.gridTemplateColumns || '';
          const tracks = tpl.trim().split(/\s+/).filter(Boolean);
          if (tracks.length > 0) cols = tracks.length;
        } catch {}

        let nextIdx = idx;
        if (e.key === 'ArrowRight') nextIdx = Math.min(cards.length - 1, idx + 1);
        else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
        else if (e.key === 'ArrowDown') nextIdx = Math.min(cards.length - 1, idx + cols);
        else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - cols);
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = cards.length - 1;

        const targetCard = cards[nextIdx];
        if (targetCard && targetCard !== card) {
          targetCard.focus();
          targetCard.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
        }
      }
    });

    gridContainer.addEventListener('contextmenu', (e) => {
      const card = e.target.closest('.win11-card');
      if (!card) return;
      e.preventDefault();
      const game = this.gamesMap?.get(card.dataset.id);
      if (game && typeof this.onContextMenu === 'function') {
        this.onContextMenu(game, e.clientX, e.clientY);
      }
    });

    gridContainer.addEventListener('mouseover', (e) => {
      const card = e.target.closest('.win11-card');
      if (!card) return;
      const game = this.gamesMap?.get(card.dataset.id);
      if (game && typeof this.onGameHover === 'function') {
        this.onGameHover(game);
      }
    });
  }

  renderListView(games) {
    this.clearSpotlightTimer();
    this.lastGames = games;
    if (!this.container) return;
    this.container.innerHTML = `
      <div class="win11-shelf ${this.isSearching ? 'is-searching' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <div style="font-size: 14px; font-weight: 700; color: var(--win11-text-primary); display: flex; align-items: center; gap: 8px;">
            <span>Installed Titles</span>
            <span class="tabular-num" style="font-size: 11px; font-weight: 700; color: var(--win11-accent); background: rgba(0, 120, 212, 0.12); padding: 2px 7px; border-radius: 6px;">${games.length}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <!-- View Mode Switcher: List vs Grid -->
            <div class="win11-view-toggle-group" id="view-mode-toggle" title="Switch View Mode">
              <button type="button" class="win11-view-toggle-btn ${this.viewMode === 'list' ? 'active' : ''}" id="btn-view-mode-list" title="List View" aria-label="List View">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h2.5v2H4zm0 5h2.5v2H4zm0 5h2.5v2H4zm5-10h11v2H9zm0 5h11v2H9zm0 5h11v2H9z"/></svg>
              </button>
              <button type="button" class="win11-view-toggle-btn ${this.viewMode === 'grid' ? 'active' : ''}" id="btn-view-mode-grid" title="Grid View" aria-label="Grid View">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>
              </button>
            </div>
          </div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;" id="game-list-view-container"></div>
      </div>
    `;

    // View Mode Switcher Handlers in List View
    document.getElementById('btn-view-mode-list')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setViewMode('list');
      this.renderGameCards(games);
    });
    document.getElementById('btn-view-mode-grid')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setViewMode('grid');
      this.renderGameCards(games);
    });

    const listContainer = document.getElementById('game-list-view-container');
    const fragment = document.createDocumentFragment();

    games.forEach((game, idx) => {
      const isRunning = launcherService.isGameRunning(game.id);
      const row = document.createElement('div');
      row.className = 'win11-dir-card';
      row.style.cursor = 'pointer';
      if (row.style?.setProperty) {
        row.style.setProperty('--item-idx', Math.min(idx, 8));
      } else if (row.style) {
        row.style['--item-idx'] = Math.min(idx, 8);
      }

      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0;">
          <img class="win11-list-cover" src="${safeUrl(game.coverUrl, '/icons/fluent_logo.png')}" onerror="this.src='/icons/fluent_logo.png'" alt="${escapeHtml(game.title)} cover" />
          <div style="min-width: 0;">
            <div style="font-size: 13.5px; font-weight: 700; color: var(--win11-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(game.title)}</div>
            <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">
              ${escapeHtml(game.developer || 'Standalone')} &bull; <span style="color: var(--win11-text-tertiary);">${escapeHtml((game.executablePath || '').replace(/^.*[\\\/]/, '') || 'Executable not set')}</span>
            </div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 16px; flex-shrink: 0;">
          <span class="tabular-num" style="font-size: 12px; color: var(--win11-text-secondary);">${escapeHtml(game.formattedPlaytime || 'Never played')}</span>
          <button type="button" class="${isRunning ? 'win11-btn-danger' : 'win11-btn-primary'} btn-list-launch" style="padding: 6px 16px; font-size: 12px;">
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

      row.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (typeof this.onContextMenu === 'function') {
          this.onContextMenu(game, e.clientX, e.clientY);
        }
      });

      fragment.appendChild(row);
    });

    listContainer.appendChild(fragment);
  }
}
