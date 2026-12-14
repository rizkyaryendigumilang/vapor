import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../resources/js/models/game.js';
import { StorageService, matchesHotkey } from '../resources/js/services/storage.js';

describe('Game Model', () => {
  it('should initialize with defaults and generate an id', () => {
    const game = new Game({ title: 'Elden Ring' });
    assert.ok(game.id.startsWith('game_'));
    assert.equal(game.title, 'Elden Ring');
    assert.equal(game.playtimeSeconds, 0);
    assert.equal(game.formattedPlaytime, 'Never played');
    assert.equal(game.formattedLastPlayed, 'Never');
  });

  it('should format playtime correctly', () => {
    const game = new Game({ title: 'Cyberpunk 2077', playtimeSeconds: 7200 });
    assert.equal(game.formattedPlaytime, '2.0 hours');

    game.playtimeSeconds = 1800;
    assert.equal(game.formattedPlaytime, '30 minutes');

    game.playtimeSeconds = 30;
    assert.equal(game.formattedPlaytime, '< 1 minute');
  });

  it('should serialize to JSON cleanly', () => {
    const game = new Game({
      title: 'Hades II',
      folderPath: 'D:\\Games\\Hades II',
      executablePath: 'D:\\Games\\Hades II\\Hades2.exe',
      source: 'steam',
      steamAppId: 1145350
    });
    const json = game.toJSON();
    assert.equal(json.title, 'Hades II');
    assert.equal(json.executablePath, 'D:\\Games\\Hades II\\Hades2.exe');
    assert.equal(json.source, 'steam');
    assert.equal(json.steamAppId, 1145350);
  });
});

describe('StorageService', () => {
  let storage;

  beforeEach(async () => {
    storage = new StorageService();
    await storage.init();
    for (const g of storage.getAllGames()) {
      await storage.deleteGame(g.id);
    }
  });

  it('should add, retrieve, and delete games', async () => {
    const game = await storage.saveGame({
      title: 'God of War Ragnarok',
      folderPath: 'D:\\Games\\GOW',
      executablePath: 'D:\\Games\\GOW\\GoW.exe'
    });

    assert.ok(game.id);
    assert.equal(storage.getAllGames().length, 1);

    const retrieved = storage.getGameById(game.id);
    assert.equal(retrieved.title, 'God of War Ragnarok');

    const byFolder = storage.getGameByFolder('d:\\games\\gow');
    assert.equal(byFolder.id, game.id);

    await storage.deleteGame(game.id);
    assert.equal(storage.getAllGames().length, 0);
  });

  it('should update playtime and toggle favorite', async () => {
    const game = await storage.saveGame({ title: 'Silksong' });
    assert.equal(game.isFavorite, false);

    await storage.toggleFavorite(game.id);
    assert.equal(storage.getGameById(game.id).isFavorite, true);

    await storage.updatePlaytime(game.id, 3600);
    assert.equal(storage.getGameById(game.id).playtimeSeconds, 3600);
    assert.ok(storage.getGameById(game.id).lastPlayed);
  });

  it('should manage library scan directories', async () => {
    await storage.addLibraryFolder('D:\\Games');
    await storage.addLibraryFolder('E:\\Repacks');
    assert.deepEqual(storage.getSettings().libraryFolders, ['D:\\Games', 'E:\\Repacks']);

    // Prevent duplicates
    await storage.addLibraryFolder('D:\\Games');
    assert.equal(storage.getSettings().libraryFolders.length, 2);

    await storage.removeLibraryFolder('D:\\Games');
    assert.deepEqual(storage.getSettings().libraryFolders, ['E:\\Repacks']);
  });

  it('should deduplicate games saved with trailing or double slashes', async () => {
    const game1 = await storage.saveGame({
      title: 'Black Myth Wukong',
      folderPath: 'D:\\Black Myth Wukong',
      executablePath: 'D:\\Black Myth Wukong\\b1.exe'
    });
    assert.equal(storage.getAllGames().length, 1);

    // Save same game with double backslash or trailing slash
    const game2 = await storage.saveGame({
      title: 'Black Myth Wukong',
      folderPath: 'D:\\\\Black Myth Wukong\\',
      executablePath: 'D:\\\\Black Myth Wukong\\\\b1.exe',
      appId: 2358720
    });

    assert.equal(storage.getAllGames().length, 1);
    assert.equal(game2.id, game1.id);
    assert.equal(storage.getGameById(game1.id).appId, 2358720);
  });

  it('should deduplicate drive root folders like D: and D:\\ and renamed game folders by canonical title', async () => {
    await storage.saveSettings({ libraryFolders: [] });
    await storage.addLibraryFolder('D:');
    await storage.addLibraryFolder('D:\\');
    await storage.addLibraryFolder('d:/');
    assert.deepEqual(storage.getSettings().libraryFolders, ['D:\\']);

    const zeldaOld = await storage.saveGame({
      title: 'Legend of Zelda Ocarina of Time',
      folderPath: 'E:\\Legend-of-Zelda-Ocarina-of-Time',
      executablePath: 'E:\\Legend-of-Zelda-Ocarina-of-Time\\old.exe'
    });
    const zeldaNew = await storage.saveGame({
      title: 'Legend of Zelda Ocarina of Time',
      folderPath: 'E:\\Legend of Zelda Ocarina of Time',
      executablePath: 'E:\\Legend of Zelda Ocarina of Time\\lichii.exe',
      recompAppId: 'nx2navi'
    });

    assert.equal(storage.getAllGames().length, 1);
    assert.equal(zeldaNew.id, zeldaOld.id);
    assert.equal(storage.getGameById(zeldaOld.id).folderPath, 'E:\\Legend of Zelda Ocarina of Time');
    assert.equal(storage.getGameById(zeldaOld.id).recompAppId, 'nx2navi');
  });

  it('should persist global launcher args, priority, and notification preferences', async () => {
    await storage.saveSettings({
      globalLaunchArgs: '-novid -nointro',
      defaultPriority: 'High',
      notifications: { launchBanner: false, playtimeMilestones: true, lowBattery: true, chime: false }
    });
    const s = storage.getSettings();
    assert.equal(s.globalLaunchArgs, '-novid -nointro');
    assert.equal(s.defaultPriority, 'High');
    assert.equal(s.notifications.launchBanner, false);
    assert.equal(s.notifications.chime, false);
  });

  it('should match custom keyboard shortcut combos accurately via matchesHotkey', () => {
    assert.equal(matchesHotkey({ ctrlKey: true, key: 'k' }, 'Ctrl+K'), true);
    assert.equal(matchesHotkey({ ctrlKey: true, shiftKey: true, key: 'k' }, 'Ctrl+K'), false);
    assert.equal(matchesHotkey({ altKey: true, code: 'Space', key: ' ' }, 'Alt+Space'), true);
    assert.equal(matchesHotkey({ key: 'F5' }, 'F5'), true);
    assert.equal(matchesHotkey({ ctrlKey: true, key: 'F5' }, 'F5'), false);
  });

  it('should strip raster base64 covers on persist, sync Game fields, and deep-merge partial settings', async () => {
    const hugeLogs = Array.from({ length: 70 }, (_, i) => ({ id: `log_${i}` }));
    const g = await storage.saveGame({
      title: 'Schema Hardened Game',
      folderPath: 'D:\\Games\\Hardened',
      executablePath: 'D:\\Games\\Hardened\\game.exe',
      steamAppId: 1245620,
      sourcePlatform: 'steam',
      remoteCoverUrl: 'https://shared.steamstatic.com/cover.jpg',
      coverUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      localCoverPath: 'D:\\Games\\Hardened\\cover.jpg',
      savePath: 'C:\\Saves\\Hardened',
      performanceLogs: hugeLogs
    });

    assert.equal(g.appId, 1245620);
    assert.equal(g.steamAppId, 1245620);
    assert.equal(g.source, 'steam');
    assert.equal(g.sourcePlatform, 'steam');
    assert.equal(g.savePath, 'C:\\Saves\\Hardened');
    assert.equal(g.performanceLogs.length, 50);

    // Reload into a fresh StorageService instance and verify zero base64 was persisted
    const fresh = new StorageService();
    await fresh.loadGames();
    const reloaded = fresh.getGameById(g.id);
    assert.equal(reloaded.coverUrl, 'https://shared.steamstatic.com/cover.jpg');
    assert.equal(reloaded.localCoverPath, 'D:\\Games\\Hardened\\cover.jpg');
    assert.equal(reloaded.savePath, 'C:\\Saves\\Hardened');

    // Deep-merge partial nested settings without losing other defaults
    await storage.saveSettings({ notifications: { launchBanner: true }, hotkeys: { rescan: 'F6' } });
    await storage.saveSettings({ notifications: { chime: false } });
    const s = storage.getSettings();
    assert.equal(s.hotkeys.rescan, 'F6');
    assert.equal(s.hotkeys.commandPalette, 'Ctrl+K');
    assert.equal(s.notifications.chime, false);
    assert.equal(s.notifications.launchBanner, true);
  });

  it('should preserve POSIX paths on load/save, keep distinct-folder same-title games separate, and survive transient prune errors', async () => {
    await storage.saveSettings({ libraryFolders: [] });
    await storage.addLibraryFolder('/home/rizky/Games/');
    assert.deepEqual(storage.getSettings().libraryFolders, ['/home/rizky/Games']);

    const gameLinux = await storage.saveGame({
      title: 'Doom',
      folderPath: '/home/rizky/Games/Doom1993',
      executablePath: '/home/rizky/Games/Doom1993/doom.x86_64'
    });
    const gameSecondRoot = await storage.saveGame({
      title: 'Doom',
      folderPath: '/mnt/ssd/Archive/Doom',
      executablePath: '/mnt/ssd/Archive/Doom/doom.AppImage'
    });

    assert.notEqual(gameLinux.id, gameSecondRoot.id);
    assert.equal(storage.getAllGames().length, 2);

    const fresh = new StorageService();
    await fresh.loadGames();
    assert.equal(fresh.getGameById(gameLinux.id).folderPath, '/home/rizky/Games/Doom1993');
    assert.equal(fresh.getGameById(gameLinux.id).executablePath, '/home/rizky/Games/Doom1993/doom.x86_64');

    // Transient filesystem errors should NOT prune games
    const prevWin = globalThis.window;
    globalThis.window = {
      Neutralino: {
        storage: {
          setData: async () => true
        },
        filesystem: {
          getStats: async (p) => {
            if (p.includes('Doom1993')) throw new Error('Permission denied');
            throw new Error('No such file or directory');
          }
        }
      }
    };
    fresh.isNeutralinoReady = true;
    try {
      const removed = await fresh.pruneMissingGames();
      assert.equal(removed, 1);
      assert.ok(fresh.getGameById(gameLinux.id), 'transient permission error must preserve game');
      assert.equal(fresh.getGameById(gameSecondRoot.id), null, 'missing folder should be pruned');
    } finally {
      globalThis.window = prevWin;
    }
  });
});
