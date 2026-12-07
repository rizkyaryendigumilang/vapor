import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../resources/js/models/game.js';
import { storageService } from '../resources/js/services/storage.js';

describe('GOG Galaxy 2.0-Style Activity & Overview Hub', () => {
  beforeEach(async () => {
    await storageService.init();
    // Clear games
    const games = storageService.getAllGames();
    for (const g of games) {
      await storageService.deleteGame(g.id);
    }
  });

  it('should initialize Game model with userRating and userTags', () => {
    const game = new Game({
      title: 'Hades',
      userRating: 5,
      userTags: ['Roguelike', 'Now playing']
    });

    assert.equal(game.title, 'Hades');
    assert.equal(game.userRating, 5);
    assert.deepEqual(game.userTags, ['Roguelike', 'Now playing']);

    const json = game.toJSON();
    assert.equal(json.userRating, 5);
    assert.deepEqual(json.userTags, ['Roguelike', 'Now playing']);
  });

  it('should update and persist user star ratings via storageService', async () => {
    const game = await storageService.saveGame({
      title: 'Dead Cells',
      folderPath: 'D:\\Games\\Dead Cells',
      playtimeSeconds: 7200,
      sourcePlatform: 'steam'
    });

    assert.equal(game.userRating, 0);

    // Update rating to 4 stars
    const updated = await storageService.updateRating(game.id, 4);
    assert.equal(updated.userRating, 4);

    // Verify persisted
    const fetched = storageService.getGameById(game.id);
    assert.equal(fetched.userRating, 4);

    // Clamp rating within [0, 5]
    await storageService.updateRating(game.id, 99);
    assert.equal(storageService.getGameById(game.id).userRating, 5);
  });

  it('should calculate accurate 3-metric ecosystem distribution stats', async () => {
    // Add sample multi-platform games
    await storageService.saveGame({
      title: 'Cyberpunk 2077',
      folderPath: 'D:\\Games\\Cyberpunk 2077',
      sourcePlatform: 'steam',
      playtimeSeconds: 43200 // 12 hours
    });

    await storageService.saveGame({
      title: 'The Legend of Zelda Recompiled',
      folderPath: 'D:\\Games\\Zelda Recomp',
      sourcePlatform: 'recomp',
      playtimeSeconds: 14400 // 4 hours
    });

    await storageService.saveGame({
      title: 'Dark Souls Remastered',
      folderPath: 'D:\\Games\\Dark Souls',
      sourcePlatform: 'standalone',
      emulatorType: 'Goldberg Steam Emulator',
      playtimeSeconds: 21600 // 6 hours
    });

    const allGames = storageService.getAllGames();
    assert.equal(allGames.length, 3);

    // Platform count distribution
    const steamCount = allGames.filter(g => (g.sourcePlatform || '').toLowerCase() === 'steam').length;
    const recompCount = allGames.filter(g => (g.sourcePlatform || '').toLowerCase() === 'recomp').length;
    const standaloneCount = allGames.length - steamCount - recompCount;

    assert.equal(steamCount, 1);
    assert.equal(recompCount, 1);
    assert.equal(standaloneCount, 1);

    // Hours distribution
    const steamHours = (allGames.filter(g => (g.sourcePlatform || '').toLowerCase() === 'steam').reduce((acc, g) => acc + g.playtimeSeconds, 0) / 3600).toFixed(1);
    const recompHours = (allGames.filter(g => (g.sourcePlatform || '').toLowerCase() === 'recomp').reduce((acc, g) => acc + g.playtimeSeconds, 0) / 3600).toFixed(1);
    const standaloneHours = (allGames.filter(g => (g.sourcePlatform || '').toLowerCase() === 'standalone').reduce((acc, g) => acc + g.playtimeSeconds, 0) / 3600).toFixed(1);

    assert.equal(steamHours, '12.0');
    assert.equal(recompHours, '4.0');
    assert.equal(standaloneHours, '6.0');

    const totalHours = ((43200 + 14400 + 21600) / 3600).toFixed(1);
    assert.equal(totalHours, '22.0');
  });

  it('should format tags and completion status accurately', () => {
    const playedGame = new Game({
      title: 'Hollow Knight',
      playtimeSeconds: 18000,
      isFavorite: true,
      sourcePlatform: 'steam'
    });

    const unplayedGame = new Game({
      title: 'Celeste',
      playtimeSeconds: 0,
      isFavorite: false,
      sourcePlatform: 'standalone'
    });

    // Played game tags
    const playedTags = [];
    if (playedGame.playtimeSeconds > 0) playedTags.push('Now playing');
    if (playedGame.isFavorite) playedTags.push('Favorites');
    playedTags.push(playedGame.sourcePlatform.toUpperCase());

    assert.deepEqual(playedTags, ['Now playing', 'Favorites', 'STEAM']);

    // Unplayed game tags
    const unplayedTags = [];
    if (unplayedGame.playtimeSeconds === 0) unplayedTags.push('Next to play');
    unplayedTags.push(unplayedGame.sourcePlatform.toUpperCase());

    assert.deepEqual(unplayedTags, ['Next to play', 'STANDALONE']);
  });

  it('should default star ratings and completion percentages strictly to 0 without dummy data', () => {
    const favoriteGame = new Game({ title: 'Gris', isFavorite: true, playtimeSeconds: 7200 });
    const veteranGame = new Game({ title: 'Darksiders', playtimeSeconds: 3600 * 12 });
    const noviceGame = new Game({ title: 'System Shock', playtimeSeconds: 3600 * 2 });
    const unplayedGame = new Game({ title: 'Tropico 6', playtimeSeconds: 0 });

    const getStarRating = (game) => {
      if (typeof game.userRating === 'number' && game.userRating > 0) return game.userRating;
      return 0;
    };

    const getCompletionPct = (game) => {
      if (typeof game.completionPct === 'number') return game.completionPct;
      if (typeof game.achievementsPct === 'number') return game.achievementsPct;
      return 0;
    };

    // All unrated games must default to 0 stars (no dummy fallbacks)
    assert.equal(getStarRating(favoriteGame), 0);
    assert.equal(getStarRating(veteranGame), 0);
    assert.equal(getStarRating(noviceGame), 0);
    assert.equal(getStarRating(unplayedGame), 0);

    // Completion percentage defaults strictly to 0%
    assert.equal(getCompletionPct(favoriteGame), 0);
    assert.equal(getCompletionPct(unplayedGame), 0);

    // User explicit rating is respected
    veteranGame.userRating = 4;
    assert.equal(getStarRating(veteranGame), 4);
  });
});
