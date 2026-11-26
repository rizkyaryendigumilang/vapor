import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../resources/js/models/game.js';
import { StorageService } from '../resources/js/services/storage.js';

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
      executablePath: 'D:\\Games\\Hades II\\Hades2.exe'
    });
    const json = game.toJSON();
    assert.equal(json.title, 'Hades II');
    assert.equal(json.executablePath, 'D:\\Games\\Hades II\\Hades2.exe');
  });
});

describe('StorageService', () => {
  let storage;

  beforeEach(async () => {
    storage = new StorageService();
    await storage.init();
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
});
