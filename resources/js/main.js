/**
 * Vapor Launcher - Windows 11 WinUI 3 Main Application Bootstrap
 * (Incorporating Wox Spotlight Palette & LastWave Floating Hub)
 * Ultra-lightweight native offline launcher with zero dead buttons.
 */

import { storageService, DEFAULT_HOTKEYS, matchesHotkey } from './services/storage.js';
import { scannerService } from './services/scanner.js';
import { launcherService } from './services/launcher.js';
import { metadataService } from './services/metadata.js';
import { authService, ROLES, PERMISSIONS } from './services/auth.js';
import { i18n } from './services/i18n.js';
import { themeService } from './services/theme.js';
import { performanceService } from './services/performance.js';

import { GridViewComponent } from './components/grid-view.js';
import { DetailViewComponent } from './components/detail-view.js';
import { ModalsComponent } from './components/modals.js';
import { CommandPaletteComponent } from './components/command-palette.js';
import { DirectoriesViewComponent } from './components/directories-view.js';
import { ActivityViewComponent } from './components/activity-view.js';
import { OptimizerViewComponent } from './components/optimizer-view.js';
import { gamepadNavigator } from './utils/gamepad-nav.js';
import { escapeHtml, safeUrl } from './utils/sanitize.js';

class VaporApp {
  constructor() {
    this.currentView = 'library'; // 'library' | 'detail' | 'directories' | 'stats'
    this.selectedGame = null;
    this.currentFilter = 'all'; // 'all' | 'favorites' | 'recent'
    this.platformFilter = 'all'; // 'all' | 'steam' | 'recomp' | 'standalone'
    this.viewMode = 'grid'; // 'grid' | 'list' (synced from storage settings on init)
    this.cardSize = 'medium'; // 'small' | 'medium' | 'large'
    this.sortBy = 'title_asc'; // 'title_asc' | 'title_desc' | 'playtime_desc' | 'recent_desc' | 'release_desc'
    this.searchQuery = '';
    this.activeRunningGame = null;
    this.storageService = storageService;
    this.launcherService = launcherService;
    this.scannerService = scannerService;
    this.authService = authService;
    this.performanceService = performanceService;
  }

  async init() {
    console.log('Initializing Vapor Launcher (Wox & LastWave Systems)...');
    if (typeof document !== 'undefined' && !this._imgErrorDelegated) {
      this._imgErrorDelegated = true;
      document.addEventListener('error', (e) => {
        const img = e?.target;
        if (!img || img.tagName !== 'IMG') return;
        const fallback = img.dataset?.fallback;
        if (fallback === 'hide') {
          img.style.display = 'none';
        } else if (fallback && img.getAttribute('src') !== fallback) {
          img.src = fallback;
        }
      }, true);
    }

    // Initialize Neutralino native engine if running under active Neutralino runtime
    if (typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined' && Boolean(window.NL_PORT) && Boolean(window.NL_TOKEN)) {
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
    performanceService.init();
    gamepadNavigator.init();

    const settings = storageService.getSettings();
    const sortMap = {
      name: 'title_asc',
      playtime: 'playtime_desc',
      lastPlayed: 'recent_desc'
    };
    const resolvedSort = sortMap[settings.sortOrder] || settings.sortOrder || 'title_asc';
    this.sortBy = resolvedSort;
    this.viewMode = settings.preferredView === 'list' ? 'list' : 'grid';
    storageService.onStorageError = (msg) => {
      this.modals?.showToast?.('Storage Warning', msg);
    };
    i18n.init(settings.language || 'en');
    themeService.init(settings);
    this.updateThemeNavUi(themeService.currentMode);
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

    // Provide friendly fallback when attempting to launch titles not physically present
    launcherService.onLaunchError = async (game, exePath, err) => {
      const choice = await this.modals.showConfirmDialog({
        title: 'Game Executable Not Found',
        message: `The executable for "${game.title}" was not found at:\n${exePath}`,
        subtext: 'Choose "Simulate Session" to test playtime tracking and the LastWave bar, or "Manage Game" to point to the correct executable.',
        confirmText: 'Simulate Session',
        cancelText: 'Manage Game',
        isDestructive: false
      });
      if (choice) {
        launcherService.launchSimulatedSession(game);
      } else {
        this.modals.showManageGameModal(game);
      }
    };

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
          const detected = await scannerService.detectInstalledPlatforms();
          if (detected.steam?.installed) {
            await storageService.addLibraryFolder(detected.steam.commonPath);
            await this.rescanAllDirectories(true);
          } else {
            this.modals.showToast('Steam Not Detected', 'Steam client directory was not found on this machine.');
          }
        } else if (actionId === 'scan-d') {
          this.modals.showAddGameModal();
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
        } else if (actionId === 'theme') {
          const nextMode = themeService.toggleMode();
          await storageService.saveSettings({ themeMode: nextMode });
          this.updateThemeNavUi(nextMode);
          this.modals.showToast('Color Mode', nextMode === 'light' ? 'Switched to Light Mode.' : 'Switched to Dark Mode.');
        } else if (actionId === 'perf') {
          const games = storageService.getAllGames();
          const target = this.selectedGame || games[0];
          if (target) {
            this.detailView.activeTab = 'tuning';
            this.showGameDetail(target);
          } else {
            this.showOptimizerView();
          }
        } else if (actionId === 'optimizer') {
          this.showOptimizerView();
        } else if (actionId === 'diagnostics') {
          this.modals.showSettingsModal('diagnostics');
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
    this.gridView.viewMode = this.viewMode;

    this.detailView = new DetailViewComponent({
      containerId: 'main-content',
      onBack: () => this.showLibraryGrid(),
      onManageGame: (game) => this.modals.showManageGameModal(game),
      onEditArtwork: (game) => this.modals.showEditArtworkModal(game),
      onConfirm: (options) => this.modals.showConfirmDialog(options),
      showToast: (title, msg) => this.modals.showToast(title, msg)
    });

    this.directoriesView = new DirectoriesViewComponent({
      containerId: 'main-content',
      onAddFolder: () => this.modals.showAddGameModal(),
      onOpenGame: (game) => this.showGameDetail(game),
      onRescanAll: (showToasts) => this.rescanAllDirectories(showToasts),
      onAuthBlocked: () => this.modals.showRoleSwitchModal(),
      onConfirm: (options) => this.modals.showConfirmDialog(options),
      showToast: (title, msg) => this.modals.showToast(title, msg)
    });

    this.activityView = new ActivityViewComponent({
      containerId: 'main-content',
      onOpenGame: (game) => this.showGameDetail(game)
    });

    this.optimizerView = new OptimizerViewComponent({
      containerId: 'main-content',
      onOpenGameTuning: (game) => {
        this.detailView.activeTab = 'tuning';
        this.showGameDetail(game);
      },
      showToast: (title, msg) => this.modals.showToast(title, msg)
    });

    // Listen to game process changes to refresh UI, LastWave bar, & low-GPU gaming mode
    launcherService.onStateChange((event, data) => {
      this.renderQuickGameStrip();
      this.updateLastWaveBar(event, data);

      const curSettings = storageService.getSettings() || {};
      const reduceOnPlay = curSettings.hardwareAccelOptimizer?.reduceLauncherCompositingOnPlay !== false;
      if (reduceOnPlay) {
        if (event === 'started') {
          themeService.setGamingLowGpuMode(true);
        } else if (event === 'stopped' && launcherService.runningGames.size === 0) {
          themeService.setGamingLowGpuMode(false);
        }
      }

      const notif = curSettings.notifications || {};
      if (event === 'started' && notif.launchBanner !== false && data?.game?.title) {
        this.modals?.showToast?.('Game Launched', `${data.game.title} session started.`);
      } else if (
        event === 'tick' &&
        notif.playtimeMilestones !== false &&
        data?.sessionSeconds > 0 &&
        data.sessionSeconds % 3600 === 0
      ) {
        const hrs = data.sessionSeconds / 3600;
        this.modals?.showToast?.('Playtime Milestone', `You have played ${hrs} hour${hrs > 1 ? 's' : ''} this session.`);
      }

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
    setTimeout(() => {
      this.updateNavIndicator(document.getElementById('nav-pane-library'));
    }, 60);

    // Background auto-enrichment for any titles missing official Steam artwork
    this.enrichMissingArtworkInBackground();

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
      const closeToTray = storageService.getSettings()?.closeToTray !== false;
      if (closeToTray && typeof window !== 'undefined' && window.VaporNative?.hideWindow) {
        try {
          await window.VaporNative.hideWindow();
          return;
        } catch {}
      }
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

    // Theme Mode Toggle (Bottom Nav Rail and Titlebar fallback)
    const triggerThemeToggle = async () => {
      const nextMode = themeService.toggleMode();
      await storageService.saveSettings({ themeMode: nextMode });
      this.updateThemeNavUi(nextMode);
      this.modals.showToast('Color Mode', nextMode === 'light' ? 'Switched to Light Mode.' : 'Switched to Dark Mode.');
    };

    const navThemeBtn = document.getElementById('nav-pane-theme-btn');
    navThemeBtn?.addEventListener('click', triggerThemeToggle);

    const btnThemeToggle = document.getElementById('btn-theme-toggle');
    btnThemeToggle?.addEventListener('click', triggerThemeToggle);
    this._triggerThemeToggle = triggerThemeToggle;

    // 1. Navigation Pane Toggle (Hamburger & Keybinding)
    const btnToggleNav = document.getElementById('btn-toggle-nav');
    const navPane = document.querySelector('.win11-nav-pane');
    if (btnToggleNav && navPane) {
      btnToggleNav.addEventListener('click', () => {
        navPane.classList.toggle('collapsed');
        setTimeout(() => {
          this.updateNavIndicator(document.querySelector('.win11-nav-item.active'));
        }, 120);
      });
    }

    window.addEventListener('resize', () => {
      this.updateNavIndicator(document.querySelector('.win11-nav-item.active'));
    });

    // Titlebar Brand & Navigation Pane Items
    const brandHome = document.getElementById('brand-home');
    const navLibrary = document.getElementById('nav-pane-library');
    const navDirectories = document.getElementById('nav-pane-directories');
    const navStats = document.getElementById('nav-pane-stats');
    const navOptimizer = document.getElementById('nav-pane-optimizer');
    const navSettings = document.getElementById('nav-pane-settings-btn');
    const navShortcuts = document.getElementById('nav-pane-shortcuts-btn');

    if (brandHome) brandHome.addEventListener('click', () => this.showLibraryGrid());
    if (navLibrary) navLibrary.addEventListener('click', () => this.showLibraryGrid());
    if (navDirectories) navDirectories.addEventListener('click', () => this.showDirectoriesView());
    if (navStats) navStats.addEventListener('click', () => this.showStatsView());
    if (navOptimizer) navOptimizer.addEventListener('click', () => this.showOptimizerView());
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

    // Global Keybindings (respects custom Settings -> Shortcuts with defaults)
    window.addEventListener('keydown', (e) => {
      const isInputActive = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      const hotkeys = { ...DEFAULT_HOTKEYS, ...(storageService.getSettings()?.hotkeys || {}) };
      const hasModifier = e.ctrlKey || e.altKey || e.metaKey || /^F\d{1,2}$/i.test(e.key || '');
      const canTrigger = !isInputActive || hasModifier;

      if (canTrigger && matchesHotkey(e, hotkeys.toggleSidebar)) {
        e.preventDefault();
        const nav = document.querySelector('.win11-nav-pane');
        if (nav) nav.classList.toggle('collapsed');
        return;
      }

      if (canTrigger && matchesHotkey(e, hotkeys.toggleTheme)) {
        e.preventDefault();
        if (this._triggerThemeToggle) {
          this._triggerThemeToggle();
        } else {
          const nextMode = themeService.toggleMode();
          storageService.saveSettings({ themeMode: nextMode });
          this.updateThemeNavUi(nextMode);
          this.modals.showToast('Color Mode', nextMode === 'light' ? 'Switched to Light Mode.' : 'Switched to Dark Mode.');
        }
        return;
      }

      if (
        canTrigger &&
        (matchesHotkey(e, hotkeys.commandPalette) ||
          matchesHotkey(e, hotkeys.spotlight) ||
          (e.ctrlKey && e.code === 'Space'))
      ) {
        e.preventDefault();
        this.commandPalette.toggle();
        return;
      }

      if (canTrigger && (matchesHotkey(e, hotkeys.rescan) || (e.ctrlKey && e.key.toLowerCase() === 'r'))) {
        e.preventDefault();
        this.rescanAllDirectories(true);
        return;
      }

      if (canTrigger && matchesHotkey(e, hotkeys.fullscreen)) {
        e.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        } else if (document.documentElement?.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else if (window.Neutralino?.window) {
          window.Neutralino.window.isMaximized()
            .then((max) => (max ? window.Neutralino.window.unmaximize() : window.Neutralino.window.maximize()))
            .catch(() => {});
        }
        return;
      }

      // ? or F1 triggers shortcuts tab in Settings modal
      if ((e.key === '?' && !isInputActive) || e.key === 'F1') {
        e.preventDefault();
        this.modals.showSettingsModal('shortcuts');
        return;
      }

      // Ctrl+, opens Settings modal
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault();
        this.modals.showSettingsModal();
        return;
      }

      if ((canTrigger && matchesHotkey(e, hotkeys.focusSearch)) || (e.key === '/' && !isInputActive)) {
        e.preventDefault();
        const searchEl = document.getElementById('game-search');
        if (searchEl && !this.commandPalette.isOpen) {
          searchEl.focus();
          searchEl.select?.();
        } else if (!this.commandPalette.isOpen) {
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

    // 3. CommandBar Minimalist Pivots (All Titles, Favorites, Recent Activity)
    const pivotAll = document.getElementById('pivot-all');
    const pivotFav = document.getElementById('pivot-favorites');
    const pivotRec = document.getElementById('pivot-recent');

    const pivots = [pivotAll, pivotFav, pivotRec];

    const setFilter = (filter, activePivot) => {
      this.currentFilter = filter;
      pivots.forEach(p => p && p.classList.remove('active'));
      if (activePivot) activePivot.classList.add('active');
      this.showLibraryGrid();
    };

    if (pivotAll) pivotAll.addEventListener('click', () => setFilter('all', pivotAll));
    if (pivotFav) pivotFav.addEventListener('click', () => setFilter('favorites', pivotFav));
    if (pivotRec) pivotRec.addEventListener('click', () => setFilter('recent', pivotRec));

    // Platform Filter Selector
    const selectPlatform = document.getElementById('select-platform-filter');
    if (selectPlatform) {
      selectPlatform.addEventListener('change', (e) => {
        this.platformFilter = e.target.value;
        this.showLibraryGrid();
      });
    }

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

    // Sort Selector
    const selectSort = document.getElementById('select-sort-by');
    if (selectSort) {
      selectSort.value = this.sortBy;
      selectSort.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        storageService.saveSettings({ sortOrder: this.sortBy });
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
      backdrop.style.backgroundImage = `url('${safeUrl(imageUrl, '/icons/fluent_logo.png')}')`;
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
      const safeTitle = escapeHtml(g.title);
      return `
        <div class="win11-quick-game-item ${isSelected ? 'active' : ''}" data-id="${escapeHtml(g.id)}" title="${safeTitle}">
          <img class="quick-game-poster" src="${safeUrl(g.coverUrl, '/icons/fluent_logo.png')}" data-fallback="/icons/fluent_logo.png" alt="${safeTitle}" />
          <span class="quick-game-title">${safeTitle}</span>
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
    const paneItems = ['nav-pane-library', 'nav-pane-directories', 'nav-pane-stats', 'nav-pane-optimizer'];
    let targetEl = null;
    paneItems.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        if (id === activeId) {
          el.classList.add('active');
          el.setAttribute('aria-current', 'page');
          targetEl = el;
        } else {
          el.classList.remove('active');
          el.removeAttribute('aria-current');
        }
      }
    });
    this.updateNavIndicator(targetEl);
  }

  updateNavIndicator(targetEl) {
    const indicator = document.getElementById('nav-selection-indicator');
    if (!indicator) return;

    if (!targetEl) {
      indicator.style.opacity = '0';
      indicator.style.transform = `${indicator.style.transform || 'translateY(0)'} scaleY(0.4)`;
      return;
    }

    const itemTop = targetEl.offsetTop || 0;
    const itemHeight = targetEl.offsetHeight || 36;
    const targetY = itemTop + Math.max(0, (itemHeight - 16) / 2);

    indicator.style.opacity = '1';
    indicator.style.transform = `translateY(${targetY}px) scaleY(1)`;
  }

  renderCurrentView() {
    if (this.currentView === 'library') {
      this.showLibraryGrid();
    } else if (this.currentView === 'directories') {
      this.showDirectoriesView();
    } else if (this.currentView === 'stats') {
      this.showStatsView();
    } else if (this.currentView === 'optimizer') {
      this.showOptimizerView();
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
    }

    // Platform Filtering
    if (this.platformFilter === 'steam') {
      games = games.filter(g => g.source === 'steam' || (g.folderPath && g.folderPath.toLowerCase().includes('steamapps')));
    } else if (this.platformFilter === 'recomp') {
      games = games.filter(g => g.source === 'recomp' || (g.folderPath && g.folderPath.toLowerCase().includes('recomp')));
    } else if (this.platformFilter === 'standalone') {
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
    this.gridView?.clearSpotlightTimer();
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
    this.gridView?.clearSpotlightTimer();
    this.currentView = 'directories';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-directories');
    this.setDynamicBackdrop(null);
    this.renderQuickGameStrip();

    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    this.directoriesView?.render();
  }

  showStatsView() {
    this.gridView?.clearSpotlightTimer();
    this.currentView = 'stats';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-stats');
    this.setDynamicBackdrop(null);
    this.renderQuickGameStrip();

    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    this.activityView?.render();
  }

  showOptimizerView() {
    this.gridView?.clearSpotlightTimer();
    this.currentView = 'optimizer';
    this.selectedGame = null;
    this.setActiveNav('nav-pane-optimizer');
    this.setDynamicBackdrop(null);
    this.renderQuickGameStrip();

    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) commandBar.style.display = 'none';

    this.optimizerView?.render();
  }

  updateThemeNavUi(mode) {
    const isLight = mode === 'light';
    const label = document.getElementById('nav-pane-theme-label');
    const icon = document.getElementById('nav-pane-theme-icon');
    if (label) {
      label.textContent = isLight ? 'Light Mode' : 'Dark Mode';
    }
    if (icon) {
      if (isLight) {
        // Sun icon
        icon.innerHTML = `<path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/>`;
      } else {
        // Moon icon
        icon.innerHTML = `<path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z"/>`;
      }
    }
  }

  updateStaticTexts() {
    const navLib = document.querySelector('#nav-pane-library span');
    if (navLib) navLib.textContent = i18n.t('nav_library');

    const navDir = document.querySelector('#nav-pane-directories span');
    if (navDir) navDir.textContent = i18n.t('nav_directories');

    const navStat = document.querySelector('#nav-pane-stats span');
    if (navStat) navStat.textContent = i18n.t('nav_activity');

    const navOpt = document.querySelector('#nav-pane-optimizer span');
    if (navOpt) navOpt.textContent = i18n.t('nav_optimizer');

    const navTheme = document.getElementById('nav-pane-theme-label');
    if (navTheme) {
      navTheme.textContent = themeService.isLight() ? 'Light Mode' : 'Dark Mode';
    }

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
    try {
      // Remove stale ghost entries whose folders were deleted or renamed before rescanning
      await storageService.pruneMissingGames();

      for (const folder of settings.libraryFolders) {
        await scannerService.scanLibraryFolder(folder, async (candidate) => {
          try {
            const existing = storageService.getGameByFolder(candidate.folderPath) || storageService.getGameByTitle(candidate.title);
            if (!existing) {
              let enriched = candidate;
              if (settings.autoFetchCovers !== false) {
                try {
                  enriched = await metadataService.enrichGame(candidate);
                } catch (err) {
                  console.warn('Enrichment error during rescan:', err);
                }
              }
              await storageService.saveGame(enriched, false);
              newlyAdded++;
            } else {
              // Update path if folder was renamed/moved
              if (candidate.folderPath) existing.folderPath = candidate.folderPath;
              if (candidate.executablePath) existing.executablePath = candidate.executablePath;
              // If existing game has no Steam/Recomp ID or had fallback SVG cover, enrich it now!
              const hasFallbackCover = !existing.coverUrl || existing.coverUrl.startsWith('data:image/svg+xml') || existing.coverUrl.includes('shared.cloudflare.steamstatic.com');
              if (hasFallbackCover || (!existing.appId && !existing.recompAppId) || !existing.bannerUrl) {
                if (candidate.appId && !existing.appId) existing.appId = candidate.appId;
                if (candidate.recompAppId && !existing.recompAppId) existing.recompAppId = candidate.recompAppId;
                let enriched = existing;
                try {
                  enriched = await metadataService.enrichGame(existing);
                } catch (err) {
                  console.warn('Enrichment error for existing game:', err);
                }
                await storageService.saveGame(enriched, false);
                newlyAdded++;
              }
            }
          } catch (err) {
            console.warn('Error saving rescan candidate:', err);
          }
        });
      }
      await storageService.saveGames();
    } finally {
      if (rescanSpinIcon) rescanSpinIcon.style.animation = '';
    }

    this.renderQuickGameStrip();
    this.renderCurrentView();

    if (showToasts) {
      this.modals.showToast(
        'Scan Finished',
        newlyAdded > 0 ? `Imported ${newlyAdded} new game(s).` : 'All games are up to date.'
      );
    }
  }

  async enrichMissingArtworkInBackground() {
    if (storageService.getSettings()?.autoFetchCovers === false) return;
    const allGames = storageService.getAllGames();
    const needsEnrichment = allGames.filter(g =>
      !g.coverUrl ||
      g.coverUrl.startsWith('data:image/svg+xml') ||
      g.coverUrl.includes('shared.cloudflare.steamstatic.com') ||
      (!g.appId && !g.recompAppId) ||
      !g.bannerUrl
    );
    const needsOfflineCache = allGames.filter(g =>
      (g.coverUrl && /^https?:\/\//i.test(g.coverUrl)) ||
      (g.bannerUrl && /^https?:\/\//i.test(g.bannerUrl))
    );

    if (needsEnrichment.length === 0 && needsOfflineCache.length === 0) return;

    // Process asynchronously in background without freezing UI
    setTimeout(async () => {
      let updatedCount = 0;
      for (const game of needsEnrichment) {
        try {
          const prevCover = game.coverUrl;
          const prevBanner = game.bannerUrl;
          const enriched = await metadataService.enrichGame(game);
          const coverChanged = enriched && enriched.coverUrl && enriched.coverUrl !== prevCover && !enriched.coverUrl.startsWith('data:image/svg+xml');
          const bannerChanged = enriched && enriched.bannerUrl && enriched.bannerUrl !== prevBanner && !enriched.bannerUrl.startsWith('data:image/svg+xml');
          if (coverChanged || bannerChanged) {
            await storageService.saveGame(enriched);
            updatedCount++;
          }
        } catch {
          // ignore transient offline errors
        }
      }

      for (const game of needsOfflineCache) {
        try {
          const cached = await metadataService.cacheGameCoverOffline(game);
          if (cached) {
            await storageService.saveGame(game);
            updatedCount++;
          }
        } catch {
          // ignore offline cache errors
        }
      }

      if (updatedCount > 0) {
        this.renderQuickGameStrip();
        if (this.currentView === 'library') {
          this.showLibraryGrid();
        } else if (this.currentView === 'detail' && this.selectedGame) {
          const fresh = storageService.getGameById(this.selectedGame.id);
          if (fresh) this.showGameDetail(fresh);
        }
      }
    }, 600);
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
        <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${isRunning ? 'M6 6h12v12H6z' : 'M8 5v14l11-7z'}"/></svg>
        <span>${isRunning ? 'Stop Process' : 'Play Now'}</span>
      </div>
      <div class="win11-context-item" data-action="hub">
        <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
        <span>View Hub & Details</span>
      </div>
      <div class="win11-context-item" data-action="folder">
        <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/></svg>
        <span>Open Install Folder</span>
      </div>
      <div class="win11-context-item" data-action="favorite">
        <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
        <span>${game.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
      </div>
      ${canManage ? `
        <div class="win11-context-divider"></div>
        <div class="win11-context-item" data-action="artwork">
          <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
          <span>Edit Cover Artwork</span>
        </div>
        <div class="win11-context-item danger" data-action="delete">
          <svg class="win11-context-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          <span>Remove from Library</span>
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
        const confirmed = await this.modals.showConfirmDialog({
          title: 'Remove from Library',
          message: `Remove "${game.title}" from your Vapor library?`,
          subtext: 'Game files on your disk will NOT be deleted. You can re-add this title anytime.',
          confirmText: 'Remove Game',
          cancelText: 'Cancel',
          isDestructive: true
        });
        if (confirmed) {
          await storageService.deleteGame(game.id);
          this.showLibraryGrid();
          this.modals.showToast('Game Removed', `"${game.title}" was removed from your library.`);
        }
      }
    });
  }
}

// Bootstrap on DOM ready with immediate execution fallback
function bootstrapVapor() {
  if (window._vaporBootstrapped) return;
  window._vaporBootstrapped = true;

  const app = new VaporApp();
  window.vaporApp = app;

  // Defensive override: Prevent any browser native alert or confirm from showing
  window.confirm = (msg) => {
    console.warn('[Vapor Guard] Native confirm called unexpectedly:', msg);
    return false;
  };
  window.alert = (msg) => {
    if (app.modals) {
      app.modals.showToast('Pemberitahuan', msg);
    } else {
      console.log('[Vapor Notification]:', msg);
    }
  };

  app.init().catch(err => {
    console.error('[Vapor Bootstrap Error]:', err);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapVapor);
} else {
  bootstrapVapor();
}
