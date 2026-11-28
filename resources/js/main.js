/**
 * Vapor Launcher - Windows 11 WinUI 3 Main Application Bootstrap
 * (Incorporating Wox Spotlight Palette & LastWave Floating Hub)
 * Ultra-lightweight native offline launcher with zero dead buttons.
 */

import { storageService } from './services/storage.js';
import { scannerService } from './services/scanner.js';
import { launcherService } from './services/launcher.js';
import { metadataService } from './services/metadata.js';
import { authService, ROLES, PERMISSIONS } from './services/auth.js';
import { i18n } from './services/i18n.js';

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
    this.cardSize = 'medium'; // 'small' | 'medium' | 'large'
    this.sortBy = 'title_asc'; // 'title_asc' | 'title_desc' | 'playtime_desc' | 'recent_desc' | 'release_desc'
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
    await authService.init(storageService);
    scannerService.init();
    launcherService.init();
    metadataService.init();

    const settings = storageService.getSettings();
    i18n.init(settings.language || 'en');
    if (settings.themeAccent && settings.themeAccent !== 'cyan') {
      document.body.className = `theme-${settings.themeAccent}`;
    }
    i18n.onChange(() => {
      this.updateStaticTexts();
    });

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
      },
      onTriggerAction: async (actionId) => {
        if (actionId === 'play') {
          const games = storageService.getAllGames();
          const target = this.selectedGame || games[0];
          if (target) {
            if (launcherService.isGameRunning(target.id)) await launcherService.stopGame(target.id);
            else await launcherService.launchGame(target);
          }
        } else if (actionId === 'steam') {
          await launcherService.launchSteamClient();
        } else if (actionId === 'recomp') {
          await launcherService.launchRecompClient();
        } else if (actionId === 'scan-steam') {
          await storageService.addLibraryFolder('D:\\Steam\\steamapps\\common');
          await this.rescanAllDirectories(true);
        } else if (actionId === 'scan-d') {
          await storageService.addLibraryFolder('D:\\');
          await this.rescanAllDirectories(true);
        } else if (actionId === 'saves') {
          const games = storageService.getAllGames();
          const target = this.selectedGame || games[0];
          if (target) launcherService.openSaveDirectory(target);
        } else if (actionId === 'folder') {
          const games = storageService.getAllGames();
          const target = this.selectedGame || games[0];
          if (target) launcherService.openGameFolder(target.folderPath);
        } else if (actionId === 'rescan') {
          await this.rescanAllDirectories(true);
        } else if (actionId === 'stats') {
          this.showStatsView();
        } else if (actionId === 'add') {
          this.modals.showAddGameModal();
        } else if (actionId === 'profile') {
          this.modals.showRoleSwitchModal();
        } else if (actionId === 'settings') {
          this.modals.showSettingsModal();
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
      },
      onGameHover: (game) => {
        if (this.currentView === 'library') {
          this.setDynamicBackdrop(game ? (game.bannerUrl || game.coverUrl) : null);
        }
      },
      onContextMenu: (game, x, y) => this.showContextMenu(game, x, y)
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

    // Listen to RBAC role changes
    authService.onRoleChanged((role) => {
      this.applyRole(role);
      this.renderCurrentView();
    });

    this.bindEvents();
    this.applyRole(authService.getCurrentRole());
    this.updateStaticTexts();

    // Initial render
    this.renderQuickGameStrip();
    this.showLibraryGrid();

    // Auto-scan on startup if enabled
    if (settings.autoScanOnStartup && settings.libraryFolders && settings.libraryFolders.length > 0) {
      this.rescanAllDirectories(false);
    }
  }

  bindEvents() {
    // Windows 11 Native Window Caption Controls
    const btnWinMin = document.getElementById('btn-win-minimize');
    const btnWinMax = document.getElementById('btn-win-maximize');
    const btnWinClose = document.getElementById('btn-win-close');

    btnWinMin?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.Neutralino?.window) {
        try { await window.Neutralino.window.minimize(); } catch (err) { console.warn(err); }
      }
    });

    btnWinMax?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.Neutralino?.window) {
        try {
          const isMax = await window.Neutralino.window.isMaximized();
          if (isMax) await window.Neutralino.window.unmaximize();
          else await window.Neutralino.window.maximize();
        } catch (err) { console.warn(err); }
      }
    });

    btnWinClose?.addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.Neutralino?.app) {
        try { await window.Neutralino.app.exit(); } catch { window.close(); }
      } else {
        window.close();
      }
    });

    // Double click titlebar to toggle maximize/unmaximize
    const winTitlebar = document.querySelector('.win11-titlebar');
    winTitlebar?.addEventListener('dblclick', async (e) => {
      if (e.target.closest('button, input, .win11-search-box, .win11-platform-chip, .win11-profile-badge')) return;
      if (typeof window !== 'undefined' && window.Neutralino?.window) {
        try {
          const isMax = await window.Neutralino.window.isMaximized();
          if (isMax) await window.Neutralino.window.unmaximize();
          else await window.Neutralino.window.maximize();
        } catch (err) { console.warn(err); }
      }
    });

    // Profile Switcher Capsule
    const btnProfileSwitch = document.getElementById('btn-profile-switch');
    btnProfileSwitch?.addEventListener('click', () => {
      this.modals.showRoleSwitchModal();
    });

    // 1. Navigation Pane Toggle (Hamburger & Keybinding)
    const btnToggleNav = document.getElementById('btn-toggle-nav');
    const navPane = document.querySelector('.win11-nav-pane');
    if (btnToggleNav && navPane) {
      btnToggleNav.addEventListener('click', () => {
        navPane.classList.toggle('collapsed');
      });
    }

    // Titlebar Brand & Navigation Pane Items
    const brandHome = document.getElementById('brand-home');
    const navLibrary = document.getElementById('nav-pane-library');
    const navDirectories = document.getElementById('nav-pane-directories');
    const navStats = document.getElementById('nav-pane-stats');
    const navSettings = document.getElementById('nav-pane-settings-btn');
    const navShortcuts = document.getElementById('nav-pane-shortcuts-btn');

    if (brandHome) brandHome.addEventListener('click', () => this.showLibraryGrid());
    if (navLibrary) navLibrary.addEventListener('click', () => this.showLibraryGrid());
    if (navDirectories) navDirectories.addEventListener('click', () => this.showDirectoriesView());
    if (navStats) navStats.addEventListener('click', () => this.showStatsView());
    if (navSettings) navSettings.addEventListener('click', () => this.modals.showSettingsModal());
    if (navShortcuts) navShortcuts.addEventListener('click', () => this.modals.showShortcutsModal());

    // 2. Titlebar Top Actions & Platform Ecosystem Chips
    const btnChipSteam = document.getElementById('btn-chip-steam');
    const btnChipRecomp = document.getElementById('btn-chip-recomp');
    btnChipSteam?.addEventListener('click', async () => {
      await launcherService.launchSteamClient();
    });
    btnChipRecomp?.addEventListener('click', async () => {
      await launcherService.launchRecompClient();
    });

    const btnTopAdd = document.getElementById('btn-top-add');
    const btnSettings = document.getElementById('btn-settings');
    const searchBox = document.getElementById('titlebar-search-box');
    const searchInput = document.getElementById('game-search');

    if (btnTopAdd) btnTopAdd.addEventListener('click', () => this.modals.showAddGameModal());
    if (btnSettings) btnSettings.addEventListener('click', () => this.modals.showSettingsModal());

    const searchClearBtn = document.getElementById('btn-search-clear');
    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (searchInput) searchInput.value = '';
        this.searchQuery = '';
        searchClearBtn.style.display = 'none';
        this.showLibraryGrid();
      });
    }

    if (searchBox) {
      searchBox.addEventListener('click', (e) => {
        if (e.target.closest('#btn-search-clear')) return;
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
          if (searchClearBtn) {
            searchClearBtn.style.display = this.searchQuery ? 'flex' : 'none';
          }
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

      // Ctrl+B toggles Navigation Pane collapse
      if (e.ctrlKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const nav = document.querySelector('.win11-nav-pane');
        if (nav) nav.classList.toggle('collapsed');
        return;
      }

      // Ctrl+K or Ctrl+Space or Alt+Space triggers Wox Command Palette
      if ((e.ctrlKey && e.key.toLowerCase() === 'k') || 
          (e.ctrlKey && e.code === 'Space') || 
          (e.altKey && e.code === 'Space')) {
        e.preventDefault();
        this.commandPalette.toggle();
        return;
      }

      // F5 or Ctrl+R triggers rescan
      if (e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) {
        e.preventDefault();
        this.rescanAllDirectories(true);
        return;
      }

      // ? or F1 triggers shortcuts modal
      if ((e.key === '?' && !isInputActive) || e.key === 'F1') {
        e.preventDefault();
        this.modals.showShortcutsModal();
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

    // 3. CommandBar Pivots (All Titles, Favorites, Recent Activity, Steam, Recomp, Standalone)
    const pivotAll = document.getElementById('pivot-all');
    const pivotFav = document.getElementById('pivot-favorites');
    const pivotRec = document.getElementById('pivot-recent');
    const pivotSteam = document.getElementById('pivot-steam');
    const pivotRecomp = document.getElementById('pivot-recomp');
    const pivotStandalone = document.getElementById('pivot-standalone');

    const pivots = [pivotAll, pivotFav, pivotRec, pivotSteam, pivotRecomp, pivotStandalone];

    const setFilter = (filter, activePivot) => {
      this.currentFilter = filter;
      pivots.forEach(p => p && p.classList.remove('active'));
      if (activePivot) activePivot.classList.add('active');
      this.showLibraryGrid();
    };

    if (pivotAll) pivotAll.addEventListener('click', () => setFilter('all', pivotAll));
    if (pivotFav) pivotFav.addEventListener('click', () => setFilter('favorites', pivotFav));
    if (pivotRec) pivotRec.addEventListener('click', () => setFilter('recent', pivotRec));
    if (pivotSteam) pivotSteam.addEventListener('click', () => setFilter('steam', pivotSteam));
    if (pivotRecomp) pivotRecomp.addEventListener('click', () => setFilter('recomp', pivotRecomp));
    if (pivotStandalone) pivotStandalone.addEventListener('click', () => setFilter('standalone', pivotStandalone));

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
    const viewToggleIcon = document.getElementById('view-toggle-icon');
    if (btnToggleView) {
      btnToggleView.addEventListener('click', () => {
        if (this.viewMode === 'grid') {
          this.viewMode = 'list';
          if (viewToggleLabel) viewToggleLabel.textContent = 'List';
          if (viewToggleIcon) {
            viewToggleIcon.innerHTML = '<path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/>';
          }
        } else {
          this.viewMode = 'grid';
          if (viewToggleLabel) viewToggleLabel.textContent = 'Cards';
          if (viewToggleIcon) {
            viewToggleIcon.innerHTML = '<path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm6 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-6v6h5V5h-5z"/>';
          }
        }
        this.gridView.setViewMode(this.viewMode);
        this.showLibraryGrid();
      });
    }

    // Sort Selector
    const selectSort = document.getElementById('select-sort-by');
    if (selectSort) {
      selectSort.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        this.showLibraryGrid();
      });
    }

    // Card Density Sizing Toggle (Small / Medium / Large)
    const btnCardSize = document.getElementById('btn-card-size');
    const cardSizeLabel = document.getElementById('card-size-label');
    if (btnCardSize) {
      btnCardSize.addEventListener('click', () => {
        const sizes = ['small', 'medium', 'large'];
        const labels = { small: 'S', medium: 'M', large: 'L' };
        const titles = { small: 'Small', medium: 'Medium', large: 'Large' };
        const nextIdx = (sizes.indexOf(this.cardSize) + 1) % sizes.length;
        this.cardSize = sizes[nextIdx];
        if (cardSizeLabel) cardSizeLabel.textContent = labels[this.cardSize];
        btnCardSize.title = `Card Density: ${titles[this.cardSize]} (Click to toggle Small / Medium / Large)`;
        this.gridView.setCardSize(this.cardSize);
      });
    }

    // Shortcuts Cheatsheet Button
    const btnShortcuts = document.getElementById('btn-shortcuts-help');
    btnShortcuts?.addEventListener('click', () => {
      this.modals.showShortcutsModal();
    });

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
      games = games.filter(g => g.lastPlayed);
    } else if (this.currentFilter === 'steam') {
      games = games.filter(g => g.source === 'steam' || (g.folderPath && g.folderPath.toLowerCase().includes('steamapps')));
    } else if (this.currentFilter === 'recomp') {
      games = games.filter(g => g.source === 'recomp' || (g.folderPath && g.folderPath.toLowerCase().includes('recomp')));
    } else if (this.currentFilter === 'standalone') {
      games = games.filter(g => (!g.source || g.source === 'standalone') && !(g.folderPath && (g.folderPath.toLowerCase().includes('steamapps') || g.folderPath.toLowerCase().includes('recomp'))));
    }

    // Dynamic Sorting (A-Z, Z-A, Most Played, Recently Played, Release Date)
    if (this.sortBy === 'title_asc') {
      games.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (this.sortBy === 'title_desc') {
      games.sort((a, b) => (b.title || '').localeCompare(a.title || ''));
    } else if (this.sortBy === 'playtime_desc') {
      games.sort((a, b) => (b.playtimeSeconds || 0) - (a.playtimeSeconds || 0));
    } else if (this.sortBy === 'recent_desc' || this.currentFilter === 'recent') {
      games.sort((a, b) => new Date(b.lastPlayed || 0) - new Date(a.lastPlayed || 0));
    } else if (this.sortBy === 'release_desc') {
      games.sort((a, b) => new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0));
    } else {
      games.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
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

    const allGames = storageService.getAllGames();
    this.gridView.render(games, {
      totalGames: allGames.length,
      searchQuery: this.searchQuery,
      currentFilter: this.currentFilter,
      onClearFilter: () => {
        this.searchQuery = '';
        const searchInput = document.getElementById('game-search');
        if (searchInput) searchInput.value = '';
        const clearBtn = document.getElementById('btn-search-clear');
        if (clearBtn) clearBtn.style.display = 'none';
        this.currentFilter = 'all';
        document.querySelectorAll('.win11-pivot-button').forEach(p => p.classList.remove('active'));
        document.getElementById('pivot-all')?.classList.add('active');
        this.showLibraryGrid();
      }
    });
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
      const folderGames = allGames.filter(g => g.folderPath && g.folderPath.toLowerCase().replace(/\\/g, '/').startsWith(normalized));
      return { path: folder, count: folderGames.length, games: folderGames };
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

        <!-- Quick 1-Click Common Presets for Steam & Host Drives -->
        <div style="display: flex; gap: 8px; margin-bottom: 14px;">
          <button class="win11-btn-standard" id="btn-quickadd-steam" style="padding: 6px 12px; font-size: 11.5px; border-color: rgba(27, 140, 252, 0.35);">
            <svg class="win11-btn-icon" viewBox="0 0 24 24" style="fill: #64b5f6;" aria-hidden="true">
              <path d="M12 2a10 10 0 0 0-10 10c0 4.7 3.25 8.65 7.64 9.69l3.52-5.1a3 3 0 0 1-.16-1.09c0-.44.09-.85.25-1.22l-2.6-3.77a4 4 0 1 1 5.67-4.14l3.77 2.6c.37-.16.78-.25 1.22-.25a3.5 3.5 0 1 1-3.5 3.5c0-.12.01-.24.03-.36l-5.11-3.53a3 3 0 0 1-1.07.2c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3c0 .12-.01.24-.03.36l5.11 3.53c.27-.12.56-.2.88-.23z"/>
            </svg>
            <span>+ Steam Common (D:\\Steam\\steamapps\\common)</span>
          </button>
          <button class="win11-btn-standard" id="btn-quickadd-d" style="padding: 6px 12px; font-size: 11.5px; border-color: rgba(52, 242, 232, 0.35);">
            <svg class="win11-btn-icon" viewBox="0 0 24 24" style="fill: #34F2E8;" aria-hidden="true">
              <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/>
            </svg>
            <span>+ Root Games (D:\\)</span>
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
                  <span>${f.count} Games Indexed</span>
                </div>
              </div>
              ${f.games && f.games.length > 0 ? `
                <div class="win11-dir-games-preview">
                  ${f.games.map(g => `
                    <div class="dir-game-item" data-id="${g.id}">
                      <img class="dir-game-thumb" src="${g.coverUrl || '/icons/fluent_logo.png'}" onerror="this.src='/icons/fluent_logo.png'" alt="${g.title}" />
                      <div class="dir-game-info">
                        <div class="dir-game-title">${g.title}</div>
                        <div class="dir-game-meta">${g.appId ? 'Steam AppID ' + g.appId : 'Standalone x64'}</div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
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

    document.getElementById('btn-quickadd-steam')?.addEventListener('click', async () => {
      await storageService.addLibraryFolder('D:\\Steam\\steamapps\\common');
      this.showDirectoriesView();
      await this.rescanAllDirectories(true);
    });

    document.getElementById('btn-quickadd-d')?.addEventListener('click', async () => {
      await storageService.addLibraryFolder('D:\\');
      this.showDirectoriesView();
      await this.rescanAllDirectories(true);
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

  updateStaticTexts() {
    const navLib = document.querySelector('#nav-pane-library span');
    if (navLib) navLib.textContent = i18n.t('nav_library');

    const navDir = document.querySelector('#nav-pane-directories span');
    if (navDir) navDir.textContent = i18n.t('nav_directories');

    const navStat = document.querySelector('#nav-pane-stats span');
    if (navStat) navStat.textContent = i18n.t('nav_activity');

    const navSet = document.querySelector('#nav-pane-settings-btn span');
    if (navSet) navSet.textContent = i18n.t('nav_preferences');

    const navShort = document.querySelector('#nav-pane-shortcuts-btn span');
    if (navShort) navShort.textContent = i18n.t('nav_shortcuts');

    const btnTopAdd = document.querySelector('#btn-top-add span');
    if (btnTopAdd) btnTopAdd.textContent = i18n.t('btn_add_game');

    const pivotAll = document.getElementById('pivot-all');
    if (pivotAll) pivotAll.textContent = i18n.t('pivot_all');

    const pivotFav = document.getElementById('pivot-favorites');
    if (pivotFav) pivotFav.textContent = i18n.t('pivot_favorites');

    const pivotRec = document.getElementById('pivot-recent');
    if (pivotRec) pivotRec.textContent = i18n.t('pivot_recent');

    const btnRescan = document.querySelector('#btn-quick-rescan span');
    if (btnRescan) btnRescan.textContent = i18n.t('btn_rescan');

    const searchInput = document.getElementById('game-search');
    if (searchInput) searchInput.placeholder = i18n.t('search_placeholder');

    const selectSort = document.getElementById('select-sort-by');
    if (selectSort) {
      const optMap = {
        title_asc: i18n.t('sort_title_asc'),
        title_desc: i18n.t('sort_title_desc'),
        playtime_desc: i18n.t('sort_playtime'),
        recent_desc: i18n.t('sort_recent'),
        release_desc: i18n.t('sort_release')
      };
      Array.from(selectSort.options).forEach(opt => {
        if (optMap[opt.value]) opt.textContent = optMap[opt.value];
      });
    }

    this.applyRole(authService.getCurrentRole());
    this.renderCurrentView();
  }

  async rescanAllDirectories(showToasts = true) {
    const settings = storageService.getSettings();
    if (!settings.libraryFolders || settings.libraryFolders.length === 0) return;

    if (this.currentView === 'library') {
      this.gridView.renderSkeleton(8);
    }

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

  // --------------------------------------------------------------------------
  // RBAC Access Control Enforcement
  // --------------------------------------------------------------------------
  applyRole(role) {
    const isAdmin = authService.isAdmin();
    const profileBadge = document.getElementById('btn-profile-switch');
    const profileRoleText = document.getElementById('profile-role-text');
    const profileRoleDot = document.getElementById('profile-role-dot');

    if (profileBadge) {
      profileBadge.className = `win11-profile-badge ${isAdmin ? 'admin' : 'guest'}`;
      profileBadge.title = `Profil: ${authService.getRoleDisplayName()} (Klik untuk ganti mode)`;
    }
    if (profileRoleText) {
      profileRoleText.textContent = authService.getRoleDisplayName();
    }
    if (profileRoleDot) {
      profileRoleDot.className = `profile-role-dot ${isAdmin ? 'admin' : 'guest'}`;
    }

    // Adjust RBAC-restricted UI elements
    const btnTopAdd = document.getElementById('btn-top-add');
    const navDirectories = document.getElementById('nav-pane-directories');
    const btnQuickRescan = document.getElementById('btn-quick-rescan');

    if (btnTopAdd) {
      btnTopAdd.style.display = authService.hasPermission(PERMISSIONS.MANAGE_GAME) ? 'inline-flex' : 'none';
    }
    if (navDirectories) {
      navDirectories.style.display = authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES) ? 'flex' : 'none';
    }
    if (btnQuickRescan) {
      btnQuickRescan.style.display = authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES) ? 'inline-flex' : 'none';
    }

    // If currently on directories view and switched to guest, redirect to library
    if (!authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES) && this.currentView === 'directories') {
      this.showLibraryGrid();
    }
  }

  // --------------------------------------------------------------------------
  // Windows 11 Fluent Context Menu
  // --------------------------------------------------------------------------
  showContextMenu(game, x, y) {
    const existingMenu = document.getElementById('win11-context-menu');
    if (existingMenu) existingMenu.remove();

    const isRunning = launcherService.isGameRunning(game.id);
    const canManage = authService.hasPermission(PERMISSIONS.MANAGE_GAME);

    const menu = document.createElement('div');
    menu.id = 'win11-context-menu';
    menu.className = 'win11-context-menu';

    menu.innerHTML = `
      <div class="win11-context-item" data-action="play">
        <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="${isRunning ? 'M6 6h12v12H6z' : 'M8 5v14l11-7z'}"/></svg>
        <span>${isRunning ? 'Hentikan Game' : 'Mainkan Sekarang'}</span>
      </div>
      <div class="win11-context-item" data-action="hub">
        <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
        <span>Lihat Hub & Detail</span>
      </div>
      <div class="win11-context-item" data-action="folder">
        <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/></svg>
        <span>Buka Folder Instalasi</span>
      </div>
      <div class="win11-context-item" data-action="favorite">
        <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
        <span>${game.isFavorite ? 'Hapus dari Favorit' : 'Jadikan Favorit'}</span>
      </div>
      ${canManage ? `
        <div class="win11-context-divider"></div>
        <div class="win11-context-item" data-action="artwork">
          <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
          <span>Ubah Artwork Cover</span>
        </div>
        <div class="win11-context-item danger" data-action="delete">
          <svg class="win11-context-icon" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          <span>Hapus dari Pustaka</span>
        </div>
      ` : ''}
    `;

    document.body.appendChild(menu);

    // Clamp coordinates so menu stays inside viewport
    const menuWidth = 220;
    const menuHeight = canManage ? 230 : 160;
    const posX = Math.min(x, window.innerWidth - menuWidth - 10);
    const posY = Math.min(y, window.innerHeight - menuHeight - 10);
    menu.style.left = `${Math.max(10, posX)}px`;
    menu.style.top = `${Math.max(10, posY)}px`;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };

    const closeMenu = () => {
      menu.remove();
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('contextmenu', closeMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };

    setTimeout(() => {
      window.addEventListener('click', closeMenu);
      window.addEventListener('contextmenu', closeMenu);
      window.addEventListener('keydown', handleKeyDown);
    }, 10);

    menu.addEventListener('click', async (e) => {
      const item = e.target.closest('.win11-context-item');
      if (!item) return;
      const action = item.dataset.action;

      if (action === 'play') {
        if (launcherService.isGameRunning(game.id)) await launcherService.stopGame(game.id);
        else await launcherService.launchGame(game);
      } else if (action === 'hub') {
        this.showGameDetail(game);
      } else if (action === 'folder') {
        launcherService.openGameFolder(game.folderPath);
      } else if (action === 'favorite') {
        await storageService.toggleFavorite(game.id);
        this.showLibraryGrid();
      } else if (action === 'artwork') {
        this.modals.showEditArtworkModal(game);
      } else if (action === 'delete') {
        if (confirm(`Hapus "${game.title}" dari pustaka Vapor?`)) {
          await storageService.deleteGame(game.id);
          this.showLibraryGrid();
        }
      }
    });
  }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new VaporApp();
  app.init();
});
