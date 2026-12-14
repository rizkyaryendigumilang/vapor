import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { CommandPaletteComponent } from '../resources/js/components/command-palette.js';
import { GridViewComponent } from '../resources/js/components/grid-view.js';
import { ModalsComponent } from '../resources/js/components/modals.js';
import { DetailViewComponent } from '../resources/js/components/detail-view.js';
import { DirectoriesViewComponent } from '../resources/js/components/directories-view.js';
import { storageService } from '../resources/js/services/storage.js';
import { authService, ROLES } from '../resources/js/services/auth.js';
import { themeService } from '../resources/js/services/theme.js';

function createMockElement(id = '', tag = 'div') {
  return {
    id,
    tagName: tag.toUpperCase(),
    style: {
      setProperty(k, v) { this[k] = v; }
    },
    classList: {
      _classes: new Set(),
      add(cls) { this._classes.add(cls); },
      remove(cls) { this._classes.delete(cls); },
      toggle(cls) { if (this._classes.has(cls)) this._classes.delete(cls); else this._classes.add(cls); },
      contains(cls) { return this._classes.has(cls); }
    },
    dataset: {},
    innerHTML: '',
    textContent: '',
    value: '',
    children: [],
    listeners: {},
    addEventListener(event, fn) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(fn);
    },
    dispatchEvent(event) {
      const fns = this.listeners[event.type || event] || [];
      for (const fn of fns) fn(event);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    setAttribute(k, v) { this[k] = v; },
    getAttribute(k) { return this[k]; },
    appendChild(child) { this.children.push(child); return child; },
    remove() {},
    focus() {},
    select() {}
  };
}

describe('UI Components Integration & Render Tests', () => {
  let mockContainer;
  let mockElements;

  beforeEach(async () => {
    mockElements = new Map();
    mockContainer = createMockElement('test-container');
    mockElements.set('test-container', mockContainer);

    const mockBody = createMockElement('body');
    mockBody.className = '';
    const mockDocEl = createMockElement('html');
    mockDocEl.style = {};

    global.document = {
      body: mockBody,
      documentElement: mockDocEl,
      getElementById: (id) => {
        if (!mockElements.has(id)) {
          mockElements.set(id, createMockElement(id));
        }
        return mockElements.get(id);
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => createMockElement('', tag),
      createDocumentFragment: () => ({
        children: [],
        appendChild(child) { this.children.push(child); }
      })
    };

    await storageService.init();
    for (const g of storageService.getAllGames()) {
      await storageService.deleteGame(g.id);
    }
  });

  describe('CommandPaletteComponent', () => {
    it('should open, close, and render search input and action shortcuts', async () => {
      await storageService.saveGame({
        id: 'game_wukong',
        title: 'Black Myth Wukong',
        folderPath: 'D:\\Games\\Wukong',
        executablePath: 'D:\\Games\\Wukong\\b1.exe'
      });

      const palette = new CommandPaletteComponent({ containerId: 'test-container' });
      assert.equal(palette.isOpen, false);

      palette.open();
      assert.equal(palette.isOpen, true);
      assert.ok(mockContainer.innerHTML.includes('wox-palette'), 'palette DOM must be rendered');
      assert.ok(mockContainer.innerHTML.includes('wox-search-input'), 'search input must exist');
      assert.ok(mockContainer.innerHTML.includes('Black Myth Wukong'), 'indexed games must appear');

      // Test action command mode
      palette.searchQuery = '>play';
      palette.render();
      assert.equal(palette.isActionCommandMode, true);
      assert.ok(mockContainer.innerHTML.includes('Wox Action Command'), 'action mode view rendered');

      palette.close();
      assert.equal(palette.isOpen, false);
      assert.equal(mockContainer.innerHTML, '');
    });
  });

  describe('GridViewComponent', () => {
    it('should render empty state when no games exist', () => {
      const grid = new GridViewComponent({ containerId: 'test-container' });
      grid.render([]);
      assert.ok(mockContainer.innerHTML.includes('empty-state'));
      assert.ok(mockContainer.innerHTML.includes('No Games Detected'));
    });

    it('should render game cards with poster, badge, and hover play button', () => {
      const grid = new GridViewComponent({ containerId: 'test-container' });
      const games = [
        {
          id: 'game_elden',
          title: 'Elden Ring',
          coverUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg',
          formattedPlaytime: '12 hours',
          genres: ['Action', 'RPG']
        }
      ];

      grid.render(games);
      assert.ok(mockContainer.innerHTML.includes('win11-hero-card'), 'hero card should render spotlight');
      assert.ok(mockContainer.innerHTML.includes('Elden Ring'));
    });

    it('should support dynamic carousel rotation and controls across multiple games in library', () => {
      const grid = new GridViewComponent({ containerId: 'test-container' });
      const games = [
        { id: 'game_1', title: 'Cyberpunk 2077', coverUrl: 'cp.jpg', formattedPlaytime: '12 hours' },
        { id: 'game_2', title: 'Elden Ring', coverUrl: 'er.jpg', formattedPlaytime: '5 hours' }
      ];

      grid.render(games);
      assert.ok(mockContainer.innerHTML.includes('win11-hero-nav-btn'), 'carousel nav buttons rendered');
      assert.ok(mockContainer.innerHTML.includes('hero-indicator-dot'), 'carousel indicator dots rendered');
      assert.ok(mockContainer.innerHTML.includes('Cyberpunk 2077'), 'first game initially featured');

      grid.clearSpotlightTimer();
    });

    it('should toggle view mode between grid and list', () => {
      const grid = new GridViewComponent({ containerId: 'test-container' });
      const games = [
        { id: 'game_1', title: 'Test Game', coverUrl: '', formattedPlaytime: '1 hour' }
      ];

      // Default grid mode
      grid.render(games);
      assert.ok(mockContainer.innerHTML.includes('win11-view-toggle-group'), 'compact view toggle group must be rendered');
      assert.ok(mockContainer.innerHTML.includes('btn-view-mode-list'), 'list button must be rendered');
      assert.ok(mockContainer.innerHTML.includes('btn-view-mode-grid'), 'grid button must be rendered');
      assert.ok(mockContainer.innerHTML.includes('game-grid-container'), 'grid container should render in grid mode');

      // Switch to list mode
      grid.setViewMode('list');
      grid.render(games);
      assert.ok(mockContainer.innerHTML.includes('game-list-view-container'), 'list container should render in list mode');
      assert.ok(mockContainer.innerHTML.includes('win11-view-toggle-group'), 'view toggle must also be present in list mode');
    });

    it('should support renderGameCards and clear spotlight timer in list view', () => {
      const grid = new GridViewComponent({ containerId: 'test-container' });
      const games = [
        { id: 'game_1', title: 'Test 1', coverUrl: 't1.jpg', formattedPlaytime: '1h' },
        { id: 'game_2', title: 'Test 2', coverUrl: 't2.jpg', formattedPlaytime: '2h' }
      ];

      grid.render(games);
      assert.ok(grid.spotlightTimer !== null, 'timer should be running in grid view');

      grid.setViewMode('list');
      grid.renderGameCards(games);
      assert.equal(grid.spotlightTimer, null, 'timer should be cleared in list view');
      assert.ok(mockContainer.innerHTML.includes('game-list-view-container'), 'list view container rendered');

      grid.setViewMode('grid');
      grid.renderGameCards(games);
      assert.ok(mockContainer.innerHTML.includes('game-grid-container'), 'grid view container rendered');
      grid.clearSpotlightTimer();
    });
  });

  describe('XSS Escaping Across Views', () => {
    it('should escape HTML payloads in CommandPalette search query and DetailView metadata', () => {
      const palette = new CommandPaletteComponent({ containerId: 'test-container' });
      palette.isOpen = true;
      palette.searchQuery = '"><img src=x onerror=alert(1)>';
      palette.filteredGames = [];
      palette.render();
      assert.ok(!mockContainer.innerHTML.includes('<img src=x onerror=alert(1)>'));
      assert.ok(mockContainer.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));
      palette.close();

      const detail = new DetailViewComponent({ containerId: 'test-container' });
      detail.render({
        id: 'g_xss',
        title: 'Test<script>evil()</script>',
        description: '<img src=x onerror=alert(2)>',
        developer: '<b>Dev</b>',
        folderPath: '/home/user/"bad"'
      });
      assert.ok(!mockContainer.innerHTML.includes('<script>evil()</script>'));
      assert.ok(!mockContainer.innerHTML.includes('<img src=x onerror=alert(2)>'));
      assert.ok(mockContainer.innerHTML.includes('&lt;script&gt;evil()&lt;/script&gt;'));
    });
  });

  describe('ModalsComponent', () => {
    it('should render manage game modal with correct values', () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      const sample = {
        id: 'game_sample',
        title: 'Sample Game',
        executablePath: 'D:\\Games\\sample.exe',
        availableExecutables: [{ name: 'sample.exe', fullPath: 'D:\\Games\\sample.exe' }],
        launchArgs: '-dx11',
        runAsAdmin: true
      };

      modals.showManageGameModal(sample);
      assert.ok(mockContainer.innerHTML.includes('Settings: Sample Game'), 'manage dialog title rendered');
      assert.ok(mockContainer.innerHTML.includes('D:\\Games\\sample.exe'), 'executable options rendered');
      assert.ok(mockContainer.innerHTML.includes('-dx11'), 'launch args rendered');

      modals.close();
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should render standard Windows 11 Fluent ContentDialog for confirmations', async () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });

      const promise = modals.showConfirmDialog({
        title: 'Hapus dari Pustaka',
        message: 'Hapus "Data Rizky" dari pustaka Vapor?',
        subtext: 'File game di disk tidak akan dihapus.',
        confirmText: 'Hapus Game',
        cancelText: 'Batal',
        isDestructive: true
      });

      assert.ok(mockContainer.innerHTML.includes('win11-dialog-confirm'));
      assert.ok(mockContainer.innerHTML.includes('Hapus dari Pustaka'));
      assert.ok(mockContainer.innerHTML.includes('Hapus &quot;Data Rizky&quot; dari pustaka Vapor?') || mockContainer.innerHTML.includes('Data Rizky'));
      assert.ok(mockContainer.innerHTML.includes('win11-btn-danger'));

      // Click accept
      const okBtn = document.getElementById('modal-confirm-ok-btn');
      okBtn.dispatchEvent({ type: 'click' });

      const result = await promise;
      assert.equal(result, true);
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should render theme mode and accent selectors in settings modal', () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      modals.showSettingsModal();

      assert.ok(mockContainer.innerHTML.includes('settings-mode-select'), 'mode selector rendered');
      assert.ok(mockContainer.innerHTML.includes('settings-theme-segmented'), 'segmented mode picker rendered');
      assert.ok(mockContainer.innerHTML.includes('theme-mode-option'), 'theme mode option buttons exist');
      assert.ok(mockContainer.innerHTML.includes('settings-accent-select'), 'accent selector rendered');
      assert.ok(mockContainer.innerHTML.includes('value="dark"'), 'dark mode option exists');
      assert.ok(mockContainer.innerHTML.includes('value="light"'), 'light mode option exists');
      assert.ok(mockContainer.innerHTML.includes('value="system"'), 'system mode option exists');

      modals.close();
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should render Steam-like 12-category settings modal with DS4Windows and Macro panels', () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      modals.showSettingsModal('controller');

      assert.ok(mockContainer.innerHTML.includes('steam-settings-dialog'), 'dialog has steam structure');
      assert.ok(mockContainer.innerHTML.includes('steam-settings-sidebar'), 'left category sidebar rendered');
      assert.ok(mockContainer.innerHTML.includes('steam-settings-content'), 'content pane rendered');
      assert.ok(mockContainer.innerHTML.includes('data-tab="account"'), 'account tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="appearance"'), 'appearance tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="general"'), 'general tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="notifications"'), 'notifications tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="launcher"'), 'launcher tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="library"'), 'library tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="shortcuts"'), 'shortcuts tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="controller"'), 'controller tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="privacy"'), 'privacy tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="updates"'), 'updates tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="backup"'), 'backup tab exists');
      assert.ok(mockContainer.innerHTML.includes('data-tab="about"'), 'about tab exists');

      // Check DS4Windows Nexus elements
      assert.ok(mockContainer.innerHTML.includes('btn-launch-ds4windows'), 'launch DS4 button rendered');
      assert.ok(mockContainer.innerHTML.includes('DS4Windows Nexus Bridge'), 'DS4Windows section rendered');
      assert.ok(mockContainer.innerHTML.includes('ds4-profile-select'), 'profile selector rendered');
      assert.ok(mockContainer.innerHTML.includes('ds4-lightbar-color'), 'lightbar color picker rendered');

      // Check Macro elements
      assert.ok(mockContainer.innerHTML.includes('macro-table'), 'macro table rendered');
      assert.ok(mockContainer.innerHTML.includes('Turbo Attack'), 'default macro scheme rendered');
      assert.ok(mockContainer.innerHTML.includes('btn-add-macro-scheme'), 'add macro button rendered');

      // Check Adjustable Shortcuts & Hotkeys
      assert.ok(mockContainer.innerHTML.includes('hotkey-command-palette'), 'adjustable hotkey command palette input rendered');
      assert.ok(mockContainer.innerHTML.includes('btn-save-hotkeys'), 'save hotkeys button rendered');
      assert.ok(mockContainer.innerHTML.includes('btn-reset-hotkeys'), 'reset hotkeys button rendered');

      modals.close();
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should route showShortcutsModal directly to Settings Shortcuts tab', () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      modals.showShortcutsModal();

      assert.ok(mockContainer.innerHTML.includes('steam-settings-dialog'), 'dialog opens as steam settings');
      assert.ok(mockContainer.innerHTML.includes('data-tab="shortcuts"'), 'shortcuts tab is present');
      assert.ok(mockContainer.innerHTML.includes('tab-pane-shortcuts'), 'shortcuts tab pane is present');
      assert.ok(mockContainer.innerHTML.includes('hotkey-command-palette'), 'adjustable keybindings are rendered');

      modals.close();
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should render controller and macro profile selector in manage game modal', () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      const sample = {
        id: 'game_cyberpunk',
        title: 'Cyberpunk 2077',
        executablePath: 'D:\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe',
        availableExecutables: [{ name: 'Cyberpunk2077.exe', fullPath: 'D:\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe' }],
        controllerProfileId: 'fps',
        macroSchemeId: 'burst_fire',
        autoApplyControls: true
      };

      modals.showManageGameModal(sample);
      assert.ok(mockContainer.innerHTML.includes('edit-controller-profile'), 'controller profile selector rendered');
      assert.ok(mockContainer.innerHTML.includes('edit-macro-scheme'), 'macro scheme selector rendered');
      assert.ok(mockContainer.innerHTML.includes('edit-auto-apply-controls'), 'auto-apply toggle rendered');
      assert.ok(mockContainer.innerHTML.includes('edit-save-path'), 'custom save directory input rendered');

      modals.close();
      assert.equal(mockContainer.innerHTML, '');
    });

    it('should import JSON backups with games without calling non-existent storage methods', async () => {
      const modals = new ModalsComponent({ containerId: 'test-container' });
      modals.showToast = () => {};
      modals.showSettingsModal('backup');

      const importEl = document.getElementById('input-import-backup');
      const payload = {
        games: [
          {
            id: 'imported_1',
            title: 'Celeste',
            folderPath: '/home/rizky/Games/Celeste',
            executablePath: '/home/rizky/Games/Celeste/Celeste.AppImage'
          }
        ],
        settings: { uiScale: 110 }
      };

      importEl.dispatchEvent({
        type: 'change',
        target: {
          files: [{ text: async () => JSON.stringify(payload) }],
          value: 'backup.json'
        }
      });
      await new Promise((r) => setTimeout(r, 25));

      const restored = storageService.getGameById('imported_1');
      assert.ok(restored, 'imported game must be saved into storageService');
      assert.equal(restored.title, 'Celeste');
      assert.equal(storageService.getSettings().uiScale, 110);

      await storageService.saveSettings({ uiScale: 100 });
      modals.close();
    });
  });

  describe('ThemeService Color Mode & Theme Accents', () => {
    it('should initialize with dark mode and cyan accent by default', () => {
      themeService.init({ themeMode: 'dark', themeAccent: 'cyan' });
      assert.equal(themeService.currentMode, 'dark');
      assert.equal(themeService.isLight(), false);
      assert.equal(global.document.body.className, 'mode-dark');
      assert.equal(global.document.documentElement.style.colorScheme, 'dark');
    });

    it('should switch to light mode and update document body classes', () => {
      themeService.setMode('light');
      assert.equal(themeService.isLight(), true);
      assert.equal(global.document.body.className, 'mode-light');
      assert.equal(global.document.documentElement.style.colorScheme, 'light');
    });

    it('should toggle between dark and light mode via toggleMode()', () => {
      themeService.setMode('dark');
      const toggled1 = themeService.toggleMode();
      assert.equal(toggled1, 'light');
      assert.equal(themeService.isLight(), true);

      const toggled2 = themeService.toggleMode();
      assert.equal(toggled2, 'dark');
      assert.equal(themeService.isLight(), false);
    });

    it('should preserve theme accents alongside color mode', () => {
      themeService.setMode('light');
      themeService.setAccent('blue');
      assert.equal(global.document.body.className, 'mode-light theme-blue');

      themeService.setMode('dark');
      assert.equal(global.document.body.className, 'mode-dark theme-blue');
    });

    it('should apply UI scale, layout density, and GPU acceleration body/root styles', () => {
      themeService.init({ themeMode: 'dark', themeAccent: 'cyan', uiScale: 110, layoutDensity: 'compact', gpuAcceleration: false });
      assert.equal(global.document.documentElement.style.zoom, '1.1');
      assert.ok(global.document.body.className.includes('density-compact'));
      assert.ok(global.document.body.className.includes('gpu-accel-off'));

      themeService.setUiScale(100);
      themeService.setLayoutDensity('comfortable');
      themeService.setGpuAcceleration(true);
      assert.equal(global.document.documentElement.style.zoom, '');
      assert.equal(global.document.body.className.includes('density-compact'), false);
      assert.equal(global.document.body.className.includes('gpu-accel-off'), false);
    });
  });

  describe('Audited Fixes & RBAC Guards', () => {
    it('should render DS4 path controls, 1ms timer copy, and omit dead lowBattery toggle in Settings', () => {
      const mockContainer = createMockElement('test-container');
      global.document = {
        getElementById: (id) => (id === 'test-container' ? mockContainer : null),
        querySelectorAll: () => []
      };
      const modals = new ModalsComponent({ containerId: 'test-container' });
      modals.showSettingsModal('controller');
      assert.ok(mockContainer.innerHTML.includes('id="input-ds4-path"'));
      assert.ok(mockContainer.innerHTML.includes('id="btn-save-ds4-path"'));
      assert.equal(mockContainer.innerHTML.includes('check-notif-battery'), false);
      assert.equal(mockContainer.innerHTML.includes('0.5ms Timer Resolution'), false);
      assert.ok(mockContainer.innerHTML.includes('1ms Timer Resolution'));
    });

    it('should block directory additions and removals in Guest mode', async () => {
      await storageService.init();
      await authService.init(storageService);
      await authService.switchRole(ROLES.GUEST);
      await storageService.addLibraryFolder('D:\\ProtectedGames');

      const mockContainer = createMockElement('dirs-container');
      const listeners = {};
      const btn = { addEventListener: (ev, cb) => { listeners[ev] = cb; }, dataset: { path: 'D:\\ProtectedGames' } };
      mockContainer.querySelectorAll = (sel) => (sel === '.btn-remove-dir' ? [btn] : []);
      global.document = {
        getElementById: (id) => (id === 'dirs-container' ? mockContainer : null)
      };

      let blockedTriggered = false;
      const dirsView = new DirectoriesViewComponent({
        containerId: 'dirs-container',
        onAddFolder: () => { throw new Error('Should not add in Guest mode'); },
        onAuthBlocked: () => { blockedTriggered = true; }
      });
      dirsView.render();
      await listeners.click?.({ currentTarget: btn });
      assert.equal(blockedTriggered, true);
      assert.ok(storageService.getSettings().libraryFolders.includes('D:\\ProtectedGames'));

      await authService.switchRole(ROLES.ADMIN, '1234');
    });
  });
});
