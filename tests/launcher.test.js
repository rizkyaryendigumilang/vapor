import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LauncherService } from '../resources/js/services/launcher.js';
import { storageService } from '../resources/js/services/storage.js';
import { Game } from '../resources/js/models/game.js';

describe('LauncherService Game Execution & Playtime', () => {
  let launcher;
  let game;

  beforeEach(async () => {
    launcher = new LauncherService();
    launcher.init();
    await storageService.init();

    game = await storageService.saveGame({
      title: 'Dark Souls III',
      folderPath: 'D:\\Games\\Dark Souls III',
      executablePath: 'D:\\Games\\Dark Souls III\\Game\\DarkSoulsIII.exe',
      playtimeSeconds: 0
    });
  });

  it('should launch a game and track running state', async () => {
    let startedEvent = null;
    launcher.onStateChange((event, data) => {
      if (event === 'started') startedEvent = data;
    });

    const session = await launcher.launchGame(game);
    assert.ok(session);
    assert.ok(session.pid);
    assert.equal(launcher.isGameRunning(game.id), true);
    assert.ok(startedEvent);
    assert.equal(startedEvent.game.title, 'Dark Souls III');

    // Clean up
    await launcher.stopGame(game.id);
    assert.equal(launcher.isGameRunning(game.id), false);
  });

  it('should accumulate playtime when game terminates', async () => {
    let stoppedEvent = null;
    launcher.onStateChange((event, data) => {
      if (event === 'stopped') stoppedEvent = data;
    });

    await launcher.launchGame(game);
    await launcher.stopGame(game.id);

    assert.ok(stoppedEvent);
    assert.equal(stoppedEvent.gameId, game.id);
    assert.ok(stoppedEvent.elapsedSeconds >= 1);

    const updated = storageService.getGameById(game.id);
    assert.ok(updated.playtimeSeconds >= 1);
    assert.ok(updated.lastPlayed);
  });
});
