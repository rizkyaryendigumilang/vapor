/**
 * Vapor Launcher - Windows 11 WinUI 3 Main Application Bootstrap
 * (Incorporating Wox Spotlight Palette & LastWave Floating Hub)
 * Ultra-lightweight native offline launcher with zero dead buttons.
 */

import { storageService } from './services/storage.js';
import { scannerService } from './services/scanner.js';
import { launcherService } from './services/launcher.js';
import { metadataService } from './services/metadata.js';

import { GridViewComponent } from './components/grid-view.js';
import { DetailViewComponent } from './components/detail-view.js';
import { ModalsComponent } from './components/modals.js';
import { CommandPaletteComponent } from './components/command-palette.js';

class VaporApp {
  constructor() {
    this.currentView = 'library'; // 'library' | 'detail' | 'directories' | 'stats'
    this.selectedGame = null;
    this.currentFilter = 'all'; // 'all' | 'favorites' | 'recent'
    this.viewMode = 'grid'; // 'grid' | 'list'
    this.searchQuery = '';
    this.activeRunningGame = null;
  }

  async init() {
    console.log('Initializing Vapor Launcher (Wox & LastWave Systems)...');

    // Initialize Neutralino native engine if running under Neutralino runtime
    if (typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined') {
      try {
        window.Neutralino.init();
        window.Neutralino.events.on('windowClose', () => {
          window.Neutralino.app.exit();
        });
        console.log('Neutralino native bridge initialized.');
      } catch (err) {
        console.warn('Neutralino.init failed:', err);
      }
    }

    // Initialize Core Services
    await storageService.init();
    scannerService.init();
    launcherService.init();
    metadataService.init();

    // Initialize UI Components
    this.modals = new ModalsComponent({
      containerId: 'modal-container',
      onLibraryUpdated: (updatedGame) => {
        this.renderQuickGameStrip();
        if (updatedGame && this.currentView === 'detail') {
          this.showGameDetail(updatedGame);
        } else {
          this.renderCurrentView();
        }
      }
    });

    this.commandPalette = new CommandPaletteComponent({
      containerId: 'wox-palette-container',
      onSelectGame: (game) => this.showGameDetail(game),
      onLaunchGame: async (game) => {
        if (launcherService.isGameRunning(game.id)) {
          await launcherService.stopGame(game.id);
        } else {
          await launcherService.launchGame(game);
        }
      }
    });

    this.gridView = new GridViewComponent({
      containerId: 'main-content',
      onGameClick: (game) => this.showGameDetail(game),
      onAddGameClick: () => this.modals.showAddGameModal(),
      onLaunchGame: async (game) => {
        if (launcherService.isGameRunning(game.id)) {
          await launcherService.stopGame(game.id);
        } else {
          await launcherService.launchGame(game);
        }
      }
    });

    this.detailView = new DetailViewComponent({
      containerId: 'main-content',
      onBack: () => this.showLibraryGrid(),
      onManageGame: (game) => this.modals.showManageGameModal(game),
      onEditArtwork: (game) => this.modals.showEditArtworkModal(game)
    });

    // Listen to game process changes to refresh UI & LastWave floating bar
    launcherService.onStateChange((event, data) => {
      this.renderQuickGameStrip();
      this.updateLastWaveBar(event, data);

      if (this.currentView === 'library') {
        this.showLibraryGrid();
      }
    });

    this.bindEvents();

    // Initial render
    this.renderQuickGameStrip();
    this.showLibraryGrid();

    // Auto-scan on startup if enabled
    const settings = storageService.getSettings();
    if (settings.autoScanOnStartup && settings.libraryFolders && settings.libraryFolders.length > 0) {
      this.rescanAllDirectories(false);
    }
  }

  bindEvents() {
    // 1. Titlebar Brand & Navigation Pane Items
    const brandHome = document.getElementById('brand-home');
    const navLibrary = document.getElementById('nav-pane-library');
    const navDirectories = document.getElementById('nav-pane-directories');
    const navStats = document.getElementById('nav-pane-stats');
    const navSettings = document.getElementById('nav-pane-settings-btn');

    if (brandHome) brandHome.addEventListener('click', () => this.showLibraryGrid());
    if (navLibrary) navLibrary.addEventListener('click', () => this.showLibraryGrid());
    if (navDirectories) navDirectories.addEventListener('click', () => this.showDirectoriesView());
    if (navStats) navStats.addEventListener('click', () => this.showStatsView());
    if (navSettings) navSettings.addEventListener('click', () => this.modals.showSettingsModal());

    // 2. Titlebar Top Actions & Wox Search Trigger
    const btnTopAdd = document.getElementById('btn-top-add');
    const btnSettings = document.getElementById('btn-settings');
    const searchBox = document.getElementById('titlebar-search-box');
    const searchInput = document.getElementById('game-search');

    if (btnTopAdd) btnTopAdd.addEventListener('click', () => this.modals.showAddGameModal());
    if (btnSettings) btnSettings.addEventListener('click', () => this.modals.showSettingsModal());

    if (searchBox) {
      searchBox.addEventListener('click', (e) => {
        // Open Wox Command Palette on search box click
        this.commandPalette.open();
      });
    }

    if (searchInput) {
      let searchDebounce = null;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
          this.searchQuery = e.target.value.toLowerCase().trim();
          if (this.currentView !== 'library') {
            this.currentView = 'library';
            this.setActiveNav('nav-pane-library');
          }
          this.showLibraryGrid();
        }, 120);
      });
    }

    // Global Keybindings (Wox, LastWave & REA Interaction Standards)
    window.addEventListener('keydown', (e) => {
      const isInputActive = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);

      // Ctrl+K or Ctrl+Space or Alt+Space triggers Wox Command Palette
      if ((e.ctrlKey && e.key.toLowerCase() === 'k') || 
          (e.ctrlKey && e.code === 'Space') || 
          (e.altKey && e.code === 'Space')) {
        e.preventDefault();
        this.commandPalette.toggle();
        return;
      }

      if ((e.ctrlKey && e.key.toLowerCase() === 'f') || (e.key === '/' && !isInputActive)) {
        if (!this.commandPalette.isOpen) {
          e.preventDefault();
          this.commandPalette.open();
        }
      } else if (e.key === 'Escape') {
        if (this.commandPalette.isOpen) {
          this.commandPalette.close();
        } else {
          const modal = document.getElementById('modal-container');
          if (modal && modal.children.length > 0) {
            this.modals.close();
          } else if (this.currentView === 'detail') {
            this.showLibraryGrid();
          }
        }
      } else if (e.key === ' ' && !isInputActive && !this.commandPalette.isOpen && this.currentView === 'detail' && this.selectedGame) {
        e.preventDefault();
        if (launcherService.isGameRunning(this.selectedGame.id)) {
          launcherService.stopGame(this.selectedGame.id);
        } else {
          launcherService.launchGame(this.selectedGame);
        }
      }
    });

    // 3. CommandBar Pivots (All Titles, Favorites, Recent Activity)
    const pivotAll = document.getElementById('pivot-all');
    const pivotFav = document.getElementById('pivot-favorites');
    const pivotRec = document.getElementById('pivot-recent');

    const setFilter = (filter, activePivot) => {
      this.currentFilter = filter;
      [pivotAll, pivotFav, pivotRec].forEach(p => p && p.classList.remove('active'));
      if (activePivot) activePivot.classList.add('active');
      this.showLibraryGrid();
    };

    if (pivotAll) pivotAll.addEventListener('click', () => setFilter('all', pivotAll));
    if (pivotFav) pivotFav.addEventListener('click', () => setFilter('favorites', pivotFav));
    if (pivotRec) pivotRec.addEventListener('click', () => setFilter('recent', pivotRec));

    // 4. CommandBar Actions (Rescan & View Mode Toggle)
    const btnQuickRescan = document.getElementById('btn-quick-rescan');
    if (btnQuickRescan) {
      btnQuickRescan.addEventListener('click', () => {
        const settings = storageService.getSettings();
        if (settings.libraryFolders && settings.libraryFolders.length > 0) {
          this.rescanAllDirectories(true);
        } else {
          this.modals.showAddGameModal();
        }
      });
    }

    const btnToggleView = document.getElementById('btn-toggle-view');
    const viewToggleLabel = document.getElementById('view-toggle-label');
    if (btnToggleView) {
      btnToggleView.addEventListener('click', () => {
        if (this.viewMode === 'grid') {
          this.viewMode = 'list';
          if (viewToggleLabel) viewToggleLabel.textContent = '☰ List';
        } else {
          this.viewMode = 'grid';
          if (viewToggleLabel) viewToggleLabel.textContent = '⊞ Cards';
        }
        this.gridView.setViewMode(this.viewMode);
        this.showLibraryGrid();
      });
    }

    // 5. LastWave Floating Bottom Status Bar Actions
    const lastwaveStopBtn = document.getElementById('lastwave-stop-btn');
    const lastwaveFolderBtn = document.getElementById('lastwave-folder-btn');
    const lastwaveHubBtn = document.getElementById('lastwave-hub-btn');

    lastwaveStopBtn?.addEventListener('click', async () => {
      if (this.activeRunningGame) {
        await launcherService.stopGame(this.activeRunningGame.id);
      }
    });

    lastwaveFolderBtn?.addEventListener('click', () => {
      if (this.activeRunningGame) {
        launcherService.openGameFolder(this.activeRunningGame.folderPath);
      }
    });

    lastwaveHubBtn?.addEventListener('click', () => {
      if (this.activeRunningGame) {
        this.showGameDetail(this.activeRunningGame);
      }
    });
  }

  setDynamicBackdrop(imageUrl) {
    const backdrop = document.getElementById('app-dynamic-backdrop');
    if (!backdrop) return;

    if (imageUrl) {
      backdrop.style.backgroundImage = `url('${imageUrl}')`;
      backdrop.style.opacity = '0.38';
    } else {
      backdrop.style.opacity = '0';
    }
  }

  updateLastWaveBar(event, data) {
    const bar = document.getElementById('lastwave-floating-bar');
    const poster = document.getElementById('lastwave-poster');
    const title = document.getElementById('lastwave-title');
    const timer = document.getElementById('lastwave-timer');
    if (!bar) return;

    // Check if any game is running
    const runningIds = Array.from(launcherService.runningGames.keys());
    if (runningIds.length === 0) {
      bar.style.display = 'none';
      this.activeRunningGame = null;
      return;
    }

    const firstId = runningIds[0];
    const session = launcherService.getRunningGame(firstId);
    const game = storageService.getGameById(firstId);
    if (!game || !session) {
      bar.style.display = 'none';
      return;
    }

    this.activeRunningGame = game;
    bar.style.display = 'flex';

    if (poster) poster.src = game.coverUrl || '/icons/fluent_logo.png';
    if (title) title.textContent = game.title;

    const seconds = session.sessionSeconds || 0;
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    if (timer) timer.textContent = `Running [PID: ${session.pid || 'Active'}] • ${mins}:${secs}`;
  }

  renderQuickGameStrip() {
    const quickGamesContainer = document.getElementById('nav-quick-games');
    const header = document.getElementById('nav-games-header');
    if (!quickGamesContainer) return;

    const allGames = storageService.getAllGames();
    if (allGames.length === 0) {
      if (header) header.style.display = 'none';
      quickGamesContainer.innerHTML = '';
      return;
    }

    if (header) header.style.display = 'block';

    const recentOrFav = allGames.slice(0, 6);
    quickGamesContainer.innerHTML = recentOrFav.map(g => {
      const isSelected = this.selectedGame && this.selectedGame.id === g.id;
      const isRunning = launcherService.isGameRunning(g.id);
      return `
        <div class="win11-quick-game-item ${isSelected ? 'active' : ''}" data-id="${g.id}" title="${g.title}">
          <img class="quick-game-poster" src="${g.coverUrl}" onerror="this.src='/icons/fluent_logo.png'" alt="${g.title}" />
          <span class="quick-game-title">${g.title}</span>
          ${isRunning ? '<span class="quick-game-pulse"></span>' : ''}
        </div>
      `;
    }).join('');

    quickGamesContainer.querySelectorAll('.win11-quick-game-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const gameId = e.currentTarget.dataset.id;
        const target = storageService.getGameById(gameId);
        if (target) {
          this.showGameDetail(target);
        }
      });
    });
  }

  setActiveNav(activeId) {
    const paneItems = ['nav-pane-library', 'nav-pane-directories', 'nav-pane-stats'];
    paneItems.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (id === activeId) el.classList.add('active');
        else el.classList.remove('active');
      }
    });
  }

  renderCurrentView() {
    if (this.currentView === 'library') {
      this.showLibraryGrid();
    } else if (this.currentView === 'directories') {
      this.showDirectoriesView();
    } else if (this.currentView === 'stats') {
      this.showStatsView();
    }
  }

  showLibraryGrid() {
    this.currentView = 'library';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-library');
    this.renderQuickGameStrip();

    // Show CommandBar
    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'flex';

    let games = storageService.getAllGames();

    // Pivot Filtering
    if (this.currentFilter === 'favorites') {
      games = games.filter(g => g.isFavorite);
    } else if (this.currentFilter === 'recent') {
      games = games.filter(g => g.lastPlayed).sort((a, b) => new Date(b.lastPlayed) - new Date(a.lastPlayed));
    } else {
      games = games.sort((a, b) => a.title.localeCompare(b.title));
    }

    // Search Filtering
    if (this.searchQuery) {
      games = games.filter(g =>
        g.title.toLowerCase().includes(this.searchQuery) ||
        (g.cleanTitle && g.cleanTitle.toLowerCase().includes(this.searchQuery)) ||
        (g.genres && g.genres.some(gen => gen.toLowerCase().includes(this.searchQuery)))
      );
    }

    const spotlight = games.find(g => (g.playtimeSeconds || 0) > 0) || games[0];
    this.setDynamicBackdrop(spotlight ? (spotlight.bannerUrl || spotlight.coverUrl) : null);

    this.gridView.render(games);
  }

  showGameDetail(game) {
    if (!game) return;
    this.currentView = 'detail';
    this.selectedGame = game;
    this.setActiveNav(null); // Deselect general menu
    this.renderQuickGameStrip();

    // Collapse dynamic full backdrop
    this.setDynamicBackdrop(game.bannerUrl || game.coverUrl);

    // Hide CommandBar in Detail View for cinematic immersion
    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    this.detailView.render(game);
  }

  showDirectoriesView() {
    this.currentView = 'directories';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-directories');
    this.setDynamicBackdrop(null);
    this.renderQuickGameStrip();

    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    const settings = storageService.getSettings();
    const allGames = storageService.getAllGames();
    const mainContent = document.getElementById('main-content');

    const folderStats = settings.libraryFolders.map(folder => {
      const normalized = folder.toLowerCase().replace(/\\/g, '/');
      const count = allGames.filter(g => g.folderPath.toLowerCase().replace(/\\/g, '/').startsWith(normalized)).length;
      return { path: folder, count };
    });

    mainContent.innerHTML = `
      <div class="win11-page-container">
        <div class="win11-page-header">
          <div>
            <h1 class="win11-page-title">Configured Game Folders</h1>
            <p class="win11-page-subtitle">Folders scanned for standalone and cracked game executables.</p>
          </div>
          <button class="win11-btn-primary" id="btn-dirs-add-folder">
            + Add Directory
          </button>
        </div>

        <div class="win11-dirs-list">
          ${folderStats.length === 0 ? `
            <div class="empty-state">
              <div class="empty-text">No Directories Configured</div>
              <div class="empty-subtext">Add a folder containing games to automatically index and play them.</div>
              <button class="win11-btn-primary" id="btn-dirs-empty-add" style="margin-top: 10px;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                </svg>
                <span>Choose Games Folder...</span>
              </button>
            </div>
          ` : folderStats.map(f => `
            <div class="win11-dir-card">
              <div class="win11-dir-info">
                <div class="win11-dir-path">${f.path}</div>
                <div class="win11-dir-badge">
                  <span class="win11-dot-online"></span>
                  <span>${f.count} Games Installed</span>
                </div>
              </div>
              <div class="win11-dir-actions">
                <button class="win11-btn-standard btn-open-dir" data-path="${f.path}">Browse Files</button>
                <button class="win11-btn-standard btn-rescan-dir" data-path="${f.path}">Rescan</button>
                <button class="win11-btn-standard btn-remove-dir" data-path="${f.path}" style="color: #ff99a4;">Remove</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('btn-dirs-add-folder')?.addEventListener('click', () => {
      this.modals.showAddGameModal();
    });

    document.getElementById('btn-dirs-empty-add')?.addEventListener('click', () => {
      this.modals.showAddGameModal();
    });

    mainContent.querySelectorAll('.btn-open-dir').forEach(btn => {
      btn.addEventListener('click', (e) => {
        launcherService.openGameFolder(e.currentTarget.dataset.path);
      });
    });

    mainContent.querySelectorAll('.btn-rescan-dir').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const path = e.currentTarget.dataset.path;
        this.modals.showToast('Scanning', `Rescanning ${path}...`);
        await scannerService.scanLibraryFolder(path, async (candidate) => {
          const enriched = await metadataService.enrichGame(candidate);
          await storageService.saveGame(enriched);
        });
        this.showDirectoriesView();
        this.modals.showToast('Complete', `Folder rescan finished.`);
      });
    });

    mainContent.querySelectorAll('.btn-remove-dir').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const path = e.currentTarget.dataset.path;
        if (confirm(`Remove directory "${path}" from scan list?`)) {
          await storageService.removeLibraryFolder(path);
          this.showDirectoriesView();
        }
      });
    });
  }

  showStatsView() {
    this.currentView = 'stats';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-stats');
    this.setDynamicBackdrop(null);
    this.renderQuickGameStrip();

    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    const allGames = storageService.getAllGames();
    const mainContent = document.getElementById('main-content');

    const totalSeconds = allGames.reduce((acc, g) => acc + (g.playtimeSeconds || 0), 0);
    const totalHours = (totalSeconds / 3600).toFixed(1);
    const favoritesCount = allGames.filter(g => g.isFavorite).length;

    let mostPlayed = null;
    let maxSeconds = 0;
    for (const g of allGames) {
      if ((g.playtimeSeconds || 0) > maxSeconds) {
        maxSeconds = g.playtimeSeconds;
        mostPlayed = g;
      }
    }

    mainContent.innerHTML = `
      <div class="win11-page-container">
        <div class="win11-page-header">
          <div>
            <h1 class="win11-page-title">Gaming Activity & Metrics</h1>
            <p class="win11-page-subtitle">Track your offline playtime, library size, and most played titles.</p>
          </div>
        </div>

        <div class="win11-stats-grid">
          <div class="win11-stat-card">
            <span class="win11-stat-card-title">TOTAL GAMES</span>
            <span class="win11-stat-card-number">${allGames.length}</span>
            <span class="win11-stat-card-sub">In local offline library</span>
          </div>

          <div class="win11-stat-card">
            <span class="win11-stat-card-title">HOURS LOGGED</span>
            <span class="win11-stat-card-number">${totalHours} hrs</span>
            <span class="win11-stat-card-sub">Time tracked by Vapor</span>
          </div>

          <div class="win11-stat-card">
            <span class="win11-stat-card-title">FAVORITE TITLES</span>
            <span class="win11-stat-card-number">${favoritesCount}</span>
            <span class="win11-stat-card-sub">Starred in your library</span>
          </div>

          <div class="win11-stat-card">
            <span class="win11-stat-card-title">MOST PLAYED</span>
            <span class="win11-stat-card-number" style="font-size: 20px; line-height: 1.25;">${mostPlayed ? mostPlayed.title : 'None yet'}</span>
            <span class="win11-stat-card-sub">${mostPlayed ? mostPlayed.formattedPlaytime : '0 hrs'}</span>
          </div>
        </div>
      </div>
    `;
  }

  async rescanAllDirectories(showToasts = true) {
    const settings = storageService.getSettings();
    if (!settings.libraryFolders || settings.libraryFolders.length === 0) return;

    const rescanSpinIcon = document.getElementById('rescan-spin-icon');
    if (rescanSpinIcon) rescanSpinIcon.style.animation = 'spin 1s linear infinite';

    if (showToasts) {
      this.modals.showToast('Scanning Library', 'Checking folders for game installations...');
    }

    let newlyAdded = 0;
    for (const folder of settings.libraryFolders) {
      await scannerService.scanLibraryFolder(folder, async (candidate) => {
        const existing = storageService.getGameByFolder(candidate.folderPath);
        if (!existing) {
          const enriched = await metadataService.enrichGame(candidate);
          await storageService.saveGame(enriched);
          newlyAdded++;
        }
      });
    }

    if (rescanSpinIcon) rescanSpinIcon.style.animation = '';

    this.renderQuickGameStrip();
    this.renderCurrentView();

    if (showToasts) {
      this.modals.showToast(
        'Scan Finished',
        newlyAdded > 0 ? `Imported ${newlyAdded} new game(s).` : 'All games are up to date.'
      );
    }
  }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new VaporApp();
  app.init();
});
