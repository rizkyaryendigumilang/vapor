/**
 * Storage Service - Manages games library and application settings.
 * Transparently supports Neutralino storage API, browser localStorage, and in-memory fallback.
 */

import { Game } from '../models/game.js';

const SCHEMA_VERSION = 2;

export const APP_VERSION = '1.4.0';

export const DEFAULT_HOTKEYS = {
  commandPalette: 'Ctrl+K',
  spotlight: 'Alt+Space',
  toggleSidebar: 'Ctrl+B',
  focusSearch: 'Ctrl+F',
  rescan: 'F5',
  fullscreen: 'F11',
  toggleTheme: 'Ctrl+D'
};

const MODIFIER_TOKENS = new Set(['ctrl', 'control', 'alt', 'shift', 'meta', 'cmd', 'win']);

export function matchesHotkey(event, combo) {
  if (!event || !combo || typeof combo !== 'string') return false;
  const parts = combo.split('+').map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (parts.length === 0) return false;
  const keyToken = parts.find((p) => !MODIFIER_TOKENS.has(p));
  if (!keyToken) return false;
  const needCtrl = parts.includes('ctrl') || parts.includes('control');
  const needAlt = parts.includes('alt');
  const needShift = parts.includes('shift');
  const needMeta = parts.includes('meta') || parts.includes('cmd') || parts.includes('win');
  if (
    Boolean(event.ctrlKey) !== needCtrl ||
    Boolean(event.altKey) !== needAlt ||
    Boolean(event.shiftKey) !== needShift ||
    Boolean(event.metaKey) !== needMeta
  ) {
    return false;
  }
  if (keyToken === 'space') return event.code === 'Space' || event.key === ' ';
  return String(event.key || '').toLowerCase() === keyToken;
}

const STORAGE_KEYS = {
  GAMES: 'vapor_games',
  SETTINGS: 'vapor_settings'
};

export const DEFAULT_SETTINGS = {
  schemaVersion: SCHEMA_VERSION,
  libraryFolders: [],
  autoScanOnStartup: true,
  autoFetchCovers: true,
  autoStartDs4: true,
  autoBackupSavesOnExit: true,
  gpuAcceleration: true,
  hardwareAccelOptimizer: {
    preferDiscreteGpu: true,
    disableFullscreenOptimizations: true,
    highDpiAware: true,
    trimLauncherOnLaunch: true,
    reduceLauncherCompositingOnPlay: true,
    defaultPowerPlan: 'high_performance',
    autoTimerResolution: false
  },
  globalLaunchArgs: '',
  defaultPriority: 'Normal',
  notifications: {
    launchBanner: true,
    playtimeMilestones: true,
    lowBattery: true,
    chime: true
  },
  minimizeOnLaunch: false,
  closeToTray: true,
  githubRepo: 'rizkyaryendigumilang/vapor',
  preferredView: 'grid', // 'grid' | 'list'
  sortOrder: 'name', // 'name' | 'playtime' | 'lastPlayed'
  currentUserRole: 'admin', // 'admin' | 'guest'
  adminPin: 'vapor_pin_v1:s_7ee8211c917b8aac584263a92401f96b', // hashed default '1234'
  recompPath: '',
  steamPath: '',
  language: 'en', // 'en' | 'id'
  themeMode: 'dark', // 'dark' | 'light' | 'system'
  themeAccent: 'cyan', // 'cyan' | 'blue' | 'green' | 'amber'
  uiScale: 100, // 90 | 100 | 110 | 125
  layoutDensity: 'comfortable', // 'comfortable' | 'compact'
  hotkeys: { ...DEFAULT_HOTKEYS }
};

const memoryStore = new Map();

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' &&
           typeof localStorage.getItem === 'function' &&
           typeof localStorage.setItem === 'function';
  } catch {
    return false;
  }
}

export function isNativeRuntimeActive() {
  return typeof window !== 'undefined' &&
         (Boolean(window.VaporNative?.isTauri) ||
           (typeof window.Neutralino !== 'undefined' &&
             Boolean(window.NL_PORT) &&
             Boolean(window.NL_TOKEN)));
}
export const isNeutralinoActive = isNativeRuntimeActive;

function isRasterDataUri(url) {
  return typeof url === 'string' && url.startsWith('data:image/') && !url.startsWith('data:image/svg+xml');
}

function mergeSettings(base, patch = {}) {
  const merged = { ...base, ...patch };
  merged.hotkeys = { ...DEFAULT_HOTKEYS, ...(base?.hotkeys || {}), ...(patch?.hotkeys || {}) };
  merged.notifications = { ...DEFAULT_SETTINGS.notifications, ...(base?.notifications || {}), ...(patch?.notifications || {}) };
  merged.hardwareAccelOptimizer = {
    ...DEFAULT_SETTINGS.hardwareAccelOptimizer,
    ...(base?.hardwareAccelOptimizer || {}),
    ...(patch?.hardwareAccelOptimizer || {})
  };
  return merged;
}

function sanitizeGameForPersistence(rawGame) {
  const out = { ...rawGame };
  if (isRasterDataUri(out.coverUrl)) {
    out.coverUrl = out.remoteCoverUrl || '';
  }
  if (isRasterDataUri(out.bannerUrl)) {
    out.bannerUrl = out.remoteBannerUrl || '';
  }
  return out;
}

export async function withTimeout(promise, ms = 2000, fallback = null) {
  let timer;
  const timeoutPromise = new Promise((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([
    promise.catch(err => {
      console.warn('Native storage operation failed:', err);
      return fallback;
    }),
    timeoutPromise
  ]).finally(() => clearTimeout(timer));
}

export class StorageService {
  constructor() {
    this.games = new Map();
    this.settings = mergeSettings(DEFAULT_SETTINGS);
    this.isNativeReady = false;
    this.isNeutralinoReady = false;
    this.onStorageError = null;
  }

  async init() {
    this.isNativeReady = isNativeRuntimeActive();
    this.isNeutralinoReady = this.isNativeReady;
    await this.loadSettings();
    await this.loadGames();
    if (this.games.size === 0) {
      await this.loadSampleGames();
    }
  }

  // --- Settings Management ---

  async loadSettings() {
    try {
      let raw = null;
      if (this.isNeutralinoReady) {
        try {
          raw = await withTimeout(window.Neutralino.storage.getData(STORAGE_KEYS.SETTINGS), 1500, null);
        } catch {
          raw = null;
        }
      }
      if (!raw) {
        if (hasLocalStorage()) {
          raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        } else {
          raw = memoryStore.get(STORAGE_KEYS.SETTINGS);
        }
      }

      if (raw) {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        this.settings = mergeSettings(DEFAULT_SETTINGS, parsed);
      } else {
        this.settings = mergeSettings(DEFAULT_SETTINGS);
      }

      // Deduplicate and normalize library folders (e.g. 'D:' and 'D:\' -> 'D:\')
      if (Array.isArray(this.settings.libraryFolders)) {
        this.settings.libraryFolders = this.deduplicateFolders(this.settings.libraryFolders);
      }

      // Forward-migrate schemaVersion to v2
      if (!this.settings.schemaVersion || this.settings.schemaVersion < SCHEMA_VERSION) {
        this.settings.schemaVersion = SCHEMA_VERSION;
      }
    } catch (err) {
      console.warn('Failed to load settings, using defaults:', err);
      this.settings = { ...DEFAULT_SETTINGS };
    }
    return this.settings;
  }

  /**
   * Unified key-value persistence adapter (Neutralino .neustorage + localStorage + memoryStore).
   * Used by AuthService, ControllerService, and UI view preferences so portable state stays unified.
   */
  async getItem(key, fallback = null) {
    let raw = null;
    if (this.isNeutralinoReady) {
      raw = await withTimeout(window.Neutralino.storage.getData(key), 1500, null);
    }
    if (!raw) {
      if (hasLocalStorage()) {
        raw = localStorage.getItem(key);
      } else {
        raw = memoryStore.get(key) ?? null;
      }
    }
    if (raw === null || raw === undefined) return fallback;
    try {
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return raw;
    }
  }

  async setItem(key, value) {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    if (hasLocalStorage()) {
      try { localStorage.setItem(key, serialized); } catch {}
    } else {
      memoryStore.set(key, serialized);
    }
    if (this.isNeutralinoReady) {
      await withTimeout(window.Neutralino.storage.setData(key, serialized), 2000, null);
    }
  }

  isPosixPath(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') return false;
    const t = rawPath.trim();
    return t.startsWith('/') || (!/^[a-zA-Z]:/.test(t) && t.includes('/'));
  }

  getParentPathKey(rawPath) {
    const norm = this.normalizePath(rawPath);
    if (!norm) return '';
    const idx = norm.lastIndexOf('/');
    return idx > 0 ? norm.slice(0, idx) : '';
  }

  normalizeFolderDisplay(folderPath, stripTrailingSep = true) {
    if (!folderPath || typeof folderPath !== 'string') return '';
    const trimmed = folderPath.trim();
    if (!trimmed) return '';

    if (this.isPosixPath(trimmed)) {
      let p = trimmed.replace(/\/+/g, '/');
      if (stripTrailingSep && p.length > 1) {
        p = p.replace(/\/+$/, '');
      }
      return p;
    }

    let p = trimmed.replace(/[\\\/]+/g, '\\');
    // Ensure bare Windows drive letter like 'D:' becomes 'D:\'
    if (/^[a-zA-Z]:$/.test(p)) {
      p = `${p}\\`;
    } else if (stripTrailingSep && !/^[a-zA-Z]:\\$/.test(p) && p.length > 3) {
      p = p.replace(/\\+$/, '');
    }
    return p;
  }

  deduplicateFolders(folders) {
    const seen = new Set();
    const result = [];
    for (const f of folders) {
      const display = this.normalizeFolderDisplay(f);
      const key = this.normalizePath(display);
      if (key && !seen.has(key)) {
        seen.add(key);
        result.push(display);
      }
    }
    return result;
  }

  async saveSettings(newSettings = {}) {
    this.settings = mergeSettings(this.settings, newSettings);
    if (Array.isArray(this.settings.libraryFolders)) {
      this.settings.libraryFolders = this.deduplicateFolders(this.settings.libraryFolders);
    }
    const serialized = JSON.stringify(this.settings, null, 2);

    if (hasLocalStorage()) {
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, serialized);
      } catch (err) {
        console.warn('localStorage settings write skipped:', err);
      }
    } else {
      memoryStore.set(STORAGE_KEYS.SETTINGS, serialized);
    }

    let nativeWriteOk = true;
    if ((this.isNativeReady || this.isNeutralinoReady) && typeof window !== 'undefined' && window.Neutralino?.storage?.setData) {
      const sentinel = Symbol('storage_write_failed');
      const res = await withTimeout(window.Neutralino.storage.setData(STORAGE_KEYS.SETTINGS, serialized), 2000, sentinel);
      if (res === sentinel) {
        nativeWriteOk = false;
        console.error('Native storage.setData settings failed or timed out');
        this.onStorageError?.('Failed persisting settings to disk.');
      }
    }
    return this.settings;
  }

  getSettings() {
    return { ...this.settings };
  }

  async addLibraryFolder(folderPath) {
    if (!folderPath) return false;
    const display = this.normalizeFolderDisplay(folderPath);
    const targetKey = this.normalizePath(display);
    const exists = this.settings.libraryFolders.some(f => this.normalizePath(f) === targetKey);
    if (targetKey && !exists) {
      this.settings.libraryFolders.push(display);
      await this.saveSettings();
      return true;
    }
    return false;
  }

  async removeLibraryFolder(folderPath) {
    const targetKey = this.normalizePath(folderPath);
    const index = this.settings.libraryFolders.findIndex(f => this.normalizePath(f) === targetKey);
    if (index !== -1) {
      this.settings.libraryFolders.splice(index, 1);
      await this.saveSettings();
      return true;
    }
    return false;
  }

  // --- Games Library Management ---

  normalizePath(p) {
    if (!p || typeof p !== 'string') return '';
    return p.trim().replace(/[\\\/]+/g, '/').replace(/\/+$/, '').toLowerCase();
  }

  normalizeTitleKey(title) {
    if (!title || typeof title !== 'string') return '';
    return title.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  mergeDuplicateGame(existing, incoming, preferIncomingPath = false) {
    if (preferIncomingPath && incoming.folderPath) {
      existing.folderPath = incoming.folderPath;
      if (incoming.executablePath) existing.executablePath = incoming.executablePath;
      if (Array.isArray(incoming.availableExecutables) && incoming.availableExecutables.length > 0) {
        existing.availableExecutables = incoming.availableExecutables;
      }
      if (incoming.addedAt) existing.addedAt = incoming.addedAt;
    }
    if (!existing.appId && incoming.appId) existing.appId = incoming.appId;
    if (!existing.recompAppId && incoming.recompAppId) existing.recompAppId = incoming.recompAppId;

    const existingHasArt = existing.coverUrl && !existing.coverUrl.startsWith('data:image/svg+xml');
    const incomingHasArt = incoming.coverUrl && !incoming.coverUrl.startsWith('data:image/svg+xml');
    if (!existingHasArt && incomingHasArt) {
      existing.coverUrl = incoming.coverUrl;
      existing.bannerUrl = incoming.bannerUrl || existing.bannerUrl;
      existing.logoUrl = incoming.logoUrl || existing.logoUrl;
      existing.iconUrl = incoming.iconUrl || existing.iconUrl;
    }
    if (!existing.bannerUrl && incoming.bannerUrl) existing.bannerUrl = incoming.bannerUrl;
    if (!existing.logoUrl && incoming.logoUrl) existing.logoUrl = incoming.logoUrl;

    if ((incoming.playtimeSeconds || 0) > (existing.playtimeSeconds || 0)) {
      existing.playtimeSeconds = incoming.playtimeSeconds;
      existing.lastPlayed = incoming.lastPlayed;
    }
    if (incoming.isFavorite) existing.isFavorite = true;
    if ((incoming.userRating || 0) > (existing.userRating || 0)) {
      existing.userRating = incoming.userRating;
    }
    if ((!existing.description || existing.description.startsWith('Installed locally at')) && incoming.description) {
      existing.description = incoming.description;
    }
    if ((!existing.developer || existing.developer === 'Unknown Developer') && incoming.developer) {
      existing.developer = incoming.developer;
    }
    if ((!existing.genres || existing.genres.length === 0) && Array.isArray(incoming.genres) && incoming.genres.length > 0) {
      existing.genres = incoming.genres;
    }
    return existing;
  }

  async loadGames() {
    this.games.clear();
    let deduplicatedCount = 0;
    try {
      let raw = null;
      if (this.isNeutralinoReady) {
        try {
          raw = await withTimeout(window.Neutralino.storage.getData(STORAGE_KEYS.GAMES), 2000, null);
        } catch {
          raw = null;
        }
      }
      if (!raw) {
        if (hasLocalStorage()) {
          raw = localStorage.getItem(STORAGE_KEYS.GAMES);
        } else {
          raw = memoryStore.get(STORAGE_KEYS.GAMES);
        }
      }

      if (raw) {
        const list = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(list)) {
          const seenFolders = new Map();
          const seenTitles = new Map();
          for (const item of list) {
            const game = new Game(item);

            // Preserve POSIX vs Windows path separators accurately
            if (game.folderPath) {
              game.folderPath = this.normalizeFolderDisplay(game.folderPath, true);
            }
            if (game.executablePath) {
              game.executablePath = this.normalizeFolderDisplay(game.executablePath, false);
            }

            // Auto-heal: If game has appId and its cover is fallback SVG, update to official Steam artwork
            if (game.appId && (!game.coverUrl || game.coverUrl.startsWith('data:image/svg+xml') || game.coverUrl.includes('shared.cloudflare.steamstatic.com'))) {
              game.coverUrl = `https://shared.steamstatic.com/store_item_assets/steam/apps/${game.appId}/library_600x900_2x.jpg`;
              game.bannerUrl = `https://shared.steamstatic.com/store_item_assets/steam/apps/${game.appId}/library_hero.jpg`;
              game.logoUrl = `https://shared.steamstatic.com/store_item_assets/steam/apps/${game.appId}/logo.png`;
            }

            const folderKey = this.normalizePath(game.folderPath);
            const titleKey = this.normalizeTitleKey(game.cleanTitle || game.title);
            const existingByFolder = folderKey ? seenFolders.get(folderKey) : null;
            const existingByTitle = titleKey ? seenTitles.get(titleKey) : null;
            const sameParentRename = existingByTitle &&
              (!folderKey || !existingByTitle.folderPath ||
               this.getParentPathKey(game.folderPath) === this.getParentPathKey(existingByTitle.folderPath));
            const duplicate = existingByFolder || (sameParentRename ? existingByTitle : null);

            if (duplicate) {
              // Duplicate found (same folder or same canonical title from renamed/moved folder)
              const preferNewer = new Date(game.addedAt || 0).getTime() >= new Date(duplicate.addedAt || 0).getTime();
              this.mergeDuplicateGame(duplicate, game, !existingByFolder && preferNewer);
              if (folderKey && !seenFolders.has(folderKey)) seenFolders.set(folderKey, duplicate);
              deduplicatedCount++;
            } else {
              if (folderKey) seenFolders.set(folderKey, game);
              if (titleKey) seenTitles.set(titleKey, game);
              this.games.set(game.id, game);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load games database:', err);
    }

    // Persist cleaned database automatically if duplicates were collapsed
    if (deduplicatedCount > 0) {
      await this.saveGames();
    }
    await this.hydrateOfflineCovers();
    return this.getAllGames();
  }

  /**
   * Re-attach locally cached cover/banner data URIs from Rust disk cache in memory only
   * so vapor_games.json and localStorage stay tiny (zero base64 bloat).
   */
  async hydrateOfflineCovers() {
    if (typeof window === 'undefined' || !window.VaporNative) return;
    for (const game of this.games.values()) {
      try {
        if (game.localCoverPath && window.VaporNative.readImageDataUri) {
          const localUri = await window.VaporNative.readImageDataUri(game.localCoverPath);
          if (localUri) game.coverUrl = localUri;
        } else if (window.VaporNative.getCachedCover) {
          const cachedCover = await window.VaporNative.getCachedCover(`${game.id}_cover`);
          if (cachedCover) {
            if (game.coverUrl && /^https?:\/\//i.test(game.coverUrl)) game.remoteCoverUrl = game.remoteCoverUrl || game.coverUrl;
            game.coverUrl = cachedCover;
          }
        }
        if (window.VaporNative.getCachedCover) {
          const cachedBanner = await window.VaporNative.getCachedCover(`${game.id}_banner`);
          if (cachedBanner) {
            if (game.bannerUrl && /^https?:\/\//i.test(game.bannerUrl)) game.remoteBannerUrl = game.remoteBannerUrl || game.bannerUrl;
            game.bannerUrl = cachedBanner;
          }
        }
      } catch {
        // Disk cache miss is safe; remote URL remains intact
      }
    }
  }

  async saveGames() {
    const list = Array.from(this.games.values()).map(g => sanitizeGameForPersistence(g.toJSON()));
    const serialized = JSON.stringify(list, null, 2);

    if (hasLocalStorage()) {
      try {
        localStorage.setItem(STORAGE_KEYS.GAMES, serialized);
      } catch (err) {
        console.warn('localStorage games write skipped (quota/private mode):', err);
      }
    } else {
      memoryStore.set(STORAGE_KEYS.GAMES, serialized);
    }

    if ((this.isNativeReady || this.isNeutralinoReady) && typeof window !== 'undefined' && window.Neutralino?.storage?.setData) {
      const sentinel = Symbol('storage_write_failed');
      const res = await withTimeout(window.Neutralino.storage.setData(STORAGE_KEYS.GAMES, serialized), 2000, sentinel);
      if (res === sentinel) {
        console.error('Native storage.setData games failed or timed out');
        this.onStorageError?.('Failed persisting game catalog to disk.');
        return false;
      }
    }
    return true;
  }

  getAllGames() {
    return Array.from(this.games.values());
  }

  getGameById(id) {
    return this.games.get(id) || null;
  }

  getGameByFolder(folderPath) {
    const target = this.normalizePath(folderPath);
    if (!target) return null;
    for (const game of this.games.values()) {
      if (this.normalizePath(game.folderPath) === target) {
        return game;
      }
    }
    return null;
  }

  getGameByTitle(title) {
    const target = this.normalizeTitleKey(title);
    if (!target) return null;
    for (const game of this.games.values()) {
      if (this.normalizeTitleKey(game.cleanTitle || game.title) === target) {
        return game;
      }
    }
    return null;
  }

  async saveGame(gameData, persist = true) {
    let game;
    const targetFolder = this.normalizePath(gameData.folderPath);
    const targetTitle = this.normalizeTitleKey(gameData.cleanTitle || gameData.title);
    let existing = null;

    if (gameData.id && this.games.has(gameData.id)) {
      existing = this.games.get(gameData.id);
    } else if (targetFolder) {
      existing = this.getGameByFolder(targetFolder);
    }
    if (!existing && targetTitle) {
      const titleMatch = this.getGameByTitle(targetTitle);
      if (
        titleMatch &&
        (!targetFolder || !titleMatch.folderPath ||
         this.getParentPathKey(gameData.folderPath) === this.getParentPathKey(titleMatch.folderPath))
      ) {
        existing = titleMatch;
      }
    }

    if (existing) {
      const updates = gameData instanceof Game ? gameData.toJSON() : gameData;
      const keepId = existing.id;
      Object.assign(existing, updates);
      existing.id = keepId;
      game = existing;
    } else {
      game = gameData instanceof Game ? gameData : new Game(gameData);
    }

    this.games.set(game.id, game);
    if (persist) {
      await this.saveGames();
    }
    return game;
  }

  /**
   * Remove stale game entries whose installation folders no longer exist on disk (Neutralino runtime only).
   */
  async pruneMissingGames() {
    if (!this.isNeutralinoReady || !window.Neutralino?.filesystem?.getStats) return 0;
    let removed = 0;
    for (const [id, game] of Array.from(this.games.entries())) {
      if (!game.folderPath || String(id).startsWith('sample_')) continue;
      try {
        const stats = await Promise.race([
          window.Neutralino.filesystem.getStats(game.folderPath),
          new Promise((resolve) => setTimeout(() => resolve('timeout'), 1200))
        ]);
        if (stats === null) {
          this.games.delete(id);
          removed++;
        }
      } catch (err) {
        const msg = String(err?.message || err || '');
        if (/not found|no such file|cannot find|os error [23]\b|enoent/i.test(msg)) {
          this.games.delete(id);
          removed++;
        } else {
          console.warn(`Skipping prune for ${game.folderPath} due to transient error:`, msg);
        }
      }
    }
    if (removed > 0) {
      await this.saveGames();
    }
    return removed;
  }

  async deleteGame(id) {
    if (this.games.has(id)) {
      this.games.delete(id);
      await this.saveGames();
      return true;
    }
    return false;
  }

  async updatePlaytime(id, elapsedSeconds) {
    const game = this.getGameById(id);
    if (!game) return null;
    game.playtimeSeconds = (game.playtimeSeconds || 0) + elapsedSeconds;
    game.lastPlayed = new Date().toISOString();
    await this.saveGames();
    return game;
  }

  async toggleFavorite(id) {
    const game = this.getGameById(id);
    if (!game) return null;
    game.isFavorite = !game.isFavorite;
    await this.saveGames();
    return game;
  }

  async updateRating(id, rating) {
    const game = this.getGameById(id);
    if (!game) return null;
    game.userRating = Math.max(0, Math.min(5, Number(rating) || 0));
    await this.saveGames();
    return game;
  }

  /**
   * Pre-load popular sample games so the user can immediately experience
   * the full visual potential of Vapor with official art, hero banners, and playtime stats.
   */
  async loadSampleGames() {
    const samples = [
      {
        id: 'sample_elden_ring',
        title: 'Elden Ring',
        cleanTitle: 'Elden Ring',
        folderPath: 'D:\\Games\\Elden Ring',
        executablePath: 'D:\\Games\\Elden Ring\\Game\\eldenring.exe',
        appId: 1245620,
        coverUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg',
        logoUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png',
        description: 'THE NEW FANTASY ACTION RPG. Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.',
        developer: 'FromSoftware Inc.',
        genres: ['Action', 'RPG', 'Open World', 'Souls-like'],
        playtimeSeconds: 0,
        lastPlayed: null,
        userRating: 0,
        isFavorite: true
      },
      {
        id: 'sample_cyberpunk',
        title: 'Cyberpunk 2077',
        cleanTitle: 'Cyberpunk 2077',
        folderPath: 'D:\\Games\\Cyberpunk 2077',
        executablePath: 'D:\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe',
        appId: 1091500,
        coverUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1091500/library_hero.jpg',
        logoUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1091500/logo.png',
        description: 'Cyberpunk 2077 is an open-world, action-adventure RPG set in the megalopolis of Night City, where you play as a cyberpunk mercenary wrapped up in a do-or-die fight for survival.',
        developer: 'CD PROJEKT RED',
        genres: ['Cyberpunk', 'Open World', 'RPG', 'Action'],
        playtimeSeconds: 0,
        lastPlayed: null,
        userRating: 0,
        isFavorite: true
      },
      {
        id: 'sample_gow',
        title: 'God of War Ragnarök',
        cleanTitle: 'God of War Ragnarok',
        folderPath: 'D:\\Games\\God of War Ragnarok',
        executablePath: 'D:\\Games\\God of War Ragnarok\\GoWR.exe',
        appId: 2322010,
        coverUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/2322010/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/2322010/library_hero.jpg',
        logoUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/2322010/logo.png',
        description: 'Kratos and Atreus embark on a mythic journey for answers before Ragnarök arrives in this acclaimed epic from Santa Monica Studio.',
        developer: 'Santa Monica Studio',
        genres: ['Action', 'Adventure', 'Mythology', 'Hack and Slash'],
        playtimeSeconds: 0,
        lastPlayed: null,
        userRating: 0,
        isFavorite: false
      },
      {
        id: 'sample_hades2',
        title: 'Hades II',
        cleanTitle: 'Hades II',
        folderPath: 'D:\\Games\\Hades II',
        executablePath: 'D:\\Games\\Hades II\\Hades2.exe',
        appId: 1145350,
        coverUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1145350/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1145350/library_hero.jpg',
        logoUrl: 'https://shared.steamstatic.com/store_item_assets/steam/apps/1145350/logo.png',
        description: 'Battle beyond the Underworld using dark sorcery to take on the Titan of Time in this bewitching sequel to the award-winning rogue-like dungeon crawler.',
        developer: 'Supergiant Games',
        genres: ['Rogue-like', 'Action', 'Indie', 'Mythology'],
        playtimeSeconds: 0,
        lastPlayed: null,
        userRating: 0,
        isFavorite: true
      }
    ];

    for (const item of samples) {
      await this.saveGame(item);
    }
    return this.getAllGames();
  }

  async clearSampleGames() {
    for (const [id, game] of this.games.entries()) {
      if (id.startsWith('sample_')) {
        this.games.delete(id);
      }
    }
    await this.saveGames();
    return this.getAllGames();
  }
}

export const storageService = new StorageService();
