/**
 * Storage Service - Manages games library and application settings.
 * Transparently supports Neutralino storage API, browser localStorage, and in-memory fallback.
 */

import { Game } from '../models/game.js';

const STORAGE_KEYS = {
  GAMES: 'vapor_games',
  SETTINGS: 'vapor_settings'
};

const DEFAULT_SETTINGS = {
  libraryFolders: [],
  autoScanOnStartup: true,
  minimizeOnLaunch: false,
  preferredView: 'grid', // 'grid' | 'list'
  sortOrder: 'name' // 'name' | 'playtime' | 'lastPlayed'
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

export class StorageService {
  constructor() {
    this.games = new Map();
    this.settings = { ...DEFAULT_SETTINGS };
    this.isNeutralinoReady = false;
  }

  async init() {
    this.isNeutralinoReady = typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined';
    await this.loadSettings();
    await this.loadGames();
  }

  // --- Settings Management ---

  async loadSettings() {
    try {
      let raw = null;
      if (this.isNeutralinoReady) {
        try {
          raw = await window.Neutralino.storage.getData(STORAGE_KEYS.SETTINGS);
        } catch {
          raw = null;
        }
      } else if (hasLocalStorage()) {
        raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      } else {
        raw = memoryStore.get(STORAGE_KEYS.SETTINGS);
      }

      if (raw) {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        this.settings = { ...DEFAULT_SETTINGS, ...parsed };
      } else {
        this.settings = { ...DEFAULT_SETTINGS };
      }
    } catch (err) {
      console.warn('Failed to load settings, using defaults:', err);
      this.settings = { ...DEFAULT_SETTINGS };
    }
    return this.settings;
  }

  async saveSettings(newSettings = {}) {
    this.settings = { ...this.settings, ...newSettings };
    const serialized = JSON.stringify(this.settings, null, 2);

    if (this.isNeutralinoReady) {
      try {
        await window.Neutralino.storage.setData(STORAGE_KEYS.SETTINGS, serialized);
      } catch (err) {
        console.error('Neutralino storage.setData settings failed:', err);
      }
    } else if (hasLocalStorage()) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, serialized);
    } else {
      memoryStore.set(STORAGE_KEYS.SETTINGS, serialized);
    }
    return this.settings;
  }

  getSettings() {
    return { ...this.settings };
  }

  async addLibraryFolder(folderPath) {
    if (!folderPath) return false;
    const normalized = folderPath.trim();
    if (!this.settings.libraryFolders.includes(normalized)) {
      this.settings.libraryFolders.push(normalized);
      await this.saveSettings();
      return true;
    }
    return false;
  }

  async removeLibraryFolder(folderPath) {
    const index = this.settings.libraryFolders.indexOf(folderPath);
    if (index !== -1) {
      this.settings.libraryFolders.splice(index, 1);
      await this.saveSettings();
      return true;
    }
    return false;
  }

  // --- Games Library Management ---

  async loadGames() {
    this.games.clear();
    try {
      let raw = null;
      if (this.isNeutralinoReady) {
        try {
          raw = await window.Neutralino.storage.getData(STORAGE_KEYS.GAMES);
        } catch {
          raw = null;
        }
      } else if (hasLocalStorage()) {
        raw = localStorage.getItem(STORAGE_KEYS.GAMES);
      } else {
        raw = memoryStore.get(STORAGE_KEYS.GAMES);
      }

      if (raw) {
        const list = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(list)) {
          for (const item of list) {
            const game = new Game(item);
            this.games.set(game.id, game);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load games database:', err);
    }
    return this.getAllGames();
  }

  async saveGames() {
    const list = Array.from(this.games.values()).map(g => g.toJSON());
    const serialized = JSON.stringify(list, null, 2);

    if (this.isNeutralinoReady) {
      try {
        await window.Neutralino.storage.setData(STORAGE_KEYS.GAMES, serialized);
      } catch (err) {
        console.error('Neutralino storage.setData games failed:', err);
      }
    } else if (hasLocalStorage()) {
      localStorage.setItem(STORAGE_KEYS.GAMES, serialized);
    } else {
      memoryStore.set(STORAGE_KEYS.GAMES, serialized);
    }
  }

  getAllGames() {
    return Array.from(this.games.values());
  }

  getGameById(id) {
    return this.games.get(id) || null;
  }

  getGameByFolder(folderPath) {
    const target = folderPath.toLowerCase().replace(/\\/g, '/');
    for (const game of this.games.values()) {
      if (game.folderPath.toLowerCase().replace(/\\/g, '/') === target) {
        return game;
      }
    }
    return null;
  }

  async saveGame(gameData, persist = true) {
    let game;
    if (gameData instanceof Game) {
      game = gameData;
    } else if (gameData.id && this.games.has(gameData.id)) {
      const existing = this.games.get(gameData.id);
      Object.assign(existing, gameData);
      game = existing;
    } else {
      game = new Game(gameData);
    }

    this.games.set(game.id, game);
    if (persist) {
      await this.saveGames();
    }
    return game;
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
        coverUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg',
        logoUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png',
        description: 'THE NEW FANTASY ACTION RPG. Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.',
        developer: 'FromSoftware Inc.',
        genres: ['Action', 'RPG', 'Open World', 'Souls-like'],
        playtimeSeconds: 15420, // ~4.3 hours
        lastPlayed: new Date(Date.now() - 3600000 * 2).toISOString(),
        isFavorite: true
      },
      {
        id: 'sample_cyberpunk',
        title: 'Cyberpunk 2077',
        cleanTitle: 'Cyberpunk 2077',
        folderPath: 'D:\\Games\\Cyberpunk 2077',
        executablePath: 'D:\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe',
        appId: 1091500,
        coverUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1091500/library_hero.jpg',
        logoUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1091500/logo.png',
        description: 'Cyberpunk 2077 is an open-world, action-adventure RPG set in the megalopolis of Night City, where you play as a cyberpunk mercenary wrapped up in a do-or-die fight for survival.',
        developer: 'CD PROJEKT RED',
        genres: ['Cyberpunk', 'Open World', 'RPG', 'Action'],
        playtimeSeconds: 43200, // 12 hours
        lastPlayed: new Date(Date.now() - 86400000).toISOString(),
        isFavorite: true
      },
      {
        id: 'sample_gow',
        title: 'God of War Ragnarök',
        cleanTitle: 'God of War Ragnarok',
        folderPath: 'D:\\Games\\God of War Ragnarok',
        executablePath: 'D:\\Games\\God of War Ragnarok\\GoWR.exe',
        appId: 2322010,
        coverUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/2322010/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/2322010/library_hero.jpg',
        logoUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/2322010/logo.png',
        description: 'Kratos and Atreus embark on a mythic journey for answers before Ragnarök arrives in this acclaimed epic from Santa Monica Studio.',
        developer: 'Santa Monica Studio',
        genres: ['Action', 'Adventure', 'Mythology', 'Hack and Slash'],
        playtimeSeconds: 28800, // 8 hours
        lastPlayed: new Date(Date.now() - 86400000 * 3).toISOString(),
        isFavorite: false
      },
      {
        id: 'sample_hades2',
        title: 'Hades II',
        cleanTitle: 'Hades II',
        folderPath: 'D:\\Games\\Hades II',
        executablePath: 'D:\\Games\\Hades II\\Hades2.exe',
        appId: 1145350,
        coverUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1145350/library_600x900_2x.jpg',
        bannerUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1145350/library_hero.jpg',
        logoUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1145350/logo.png',
        description: 'Battle beyond the Underworld using dark sorcery to take on the Titan of Time in this bewitching sequel to the award-winning rogue-like dungeon crawler.',
        developer: 'Supergiant Games',
        genres: ['Rogue-like', 'Action', 'Indie', 'Mythology'],
        playtimeSeconds: 7200, // 2 hours
        lastPlayed: new Date(Date.now() - 86400000 * 5).toISOString(),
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
