import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LauncherService, getPresetArgs } from '../resources/js/services/launcher.js';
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

  it('should support platform launcher triggers for Steam and Recomp', async () => {
    // Should resolve without errors in test/simulated environment
    await assert.doesNotReject(async () => {
      await launcher.launchSteamClient();
      await launcher.launchSteamApp(1091500); // Cyberpunk 2077 steam appid
      await launcher.launchRecompClient();
    });
  });

  it('should create and restore save game snapshots', async () => {
    const snapshot = await launcher.createSaveSnapshot(game);
    assert.ok(snapshot);
    assert.ok(snapshot.id.startsWith('snap_'));
    assert.ok(snapshot.timestamp);

    const reloaded = storageService.getGameById(game.id);
    assert.equal(reloaded.saveSnapshots.length, 1);
    assert.equal(reloaded.saveSnapshots[0].id, snapshot.id);

    const restored = await launcher.restoreSaveSnapshot(reloaded, snapshot.id);
    assert.equal(restored, true);

    const invalidRestore = await launcher.restoreSaveSnapshot(reloaded, 'non_existent_id');
    assert.equal(invalidRestore, false);
  });

  it('should resolve intelligent save directories without throwing', async () => {
    await assert.doesNotReject(async () => {
      await launcher.openSaveDirectory(game);
      await launcher.openSaveDirectory({ title: 'Goldberg Game', appId: 1245620 });
      await launcher.openGameFolder(game.folderPath);
      await launcher.highlightExecutable(game.executablePath);
    });
  });

  it('should reject zero-file or failing native snapshot creation instead of saving phantom snapshot', async () => {
    const beforeCount = (storageService.getGameById(game.id)?.saveSnapshots || []).length;
    const prevWindow = globalThis.window;
    globalThis.window = {
      VaporNative: {
        createSaveSnapshot: async () => ({ path: 'C:\\Backups\\empty', sourcePath: '', fileCount: 0, totalBytes: 0 })
      }
    };
    try {
      await assert.rejects(() => launcher.createSaveSnapshot(game), /No save files found/);
      const reloaded = storageService.getGameById(game.id);
      assert.equal(reloaded.saveSnapshots.length, beforeCount);
    } finally {
      globalThis.window = prevWindow;
    }
  });

  it('should switch tracked PID to child Shipping process via checkGameSessionPid and auto-copy saves on exit', async () => {
    const saveGame = await storageService.saveGame({
      title: 'Unreal AutoSave Game',
      folderPath: 'D:\\Games\\UEGame',
      executablePath: 'D:\\Games\\UEGame\\Stub.exe',
      savePath: 'D:\\Saves\\UEGame'
    });
    const backupCalls = [];
    const prevWindow = globalThis.window;
    globalThis.window = {
      VaporNative: {
        launchGame: async () => ({ pid: 1001, previousPowerScheme: null, timerApplied: false }),
        checkGameSessionPid: async () => 5555,
        backupGameSavesCopy: async (gameId, appId, customSavePath) => {
          backupCalls.push({ gameId, appId, customSavePath });
          return {
            path: `C:\\AppData\\Vapor\\Backups\\${gameId}\\AutoSaveCopy`,
            sourcePath: customSavePath,
            fileCount: 2,
            totalBytes: 2048
          };
        },
        killProcess: async () => {},
        endSessionTuning: async () => {}
      }
    };
    try {
      const session = await launcher.launchGame(saveGame);
      assert.equal(session.pid, 1001);
      await launcher.checkProcess(saveGame.id);
      assert.equal(launcher.getRunningGame(saveGame.id).pid, 5555, 'should update tracked PID to active child process');

      await launcher.handleGameExited(saveGame.id);
      assert.equal(backupCalls.length, 1);
      assert.equal(backupCalls[0].customSavePath, 'D:\\Saves\\UEGame');

      const reloaded = storageService.getGameById(saveGame.id);
      assert.equal(reloaded.saveSnapshots[0].id, 'auto_save_copy');
      assert.equal(reloaded.saveSnapshots[0].isAutoCopy, true);
    } finally {
      globalThis.window = prevWindow;
    }
  });
});

describe('RecompLauncher Presets', () => {
  it('should return correct CLI arguments for graphics and performance presets', () => {
    assert.equal(getPresetArgs('dx11'), '-dx11 -d3d11');
    assert.equal(getPresetArgs('dx12'), '-dx12 -d3d12');
    assert.equal(getPresetArgs('vulkan'), '-vulkan -force-vulkan');
    assert.equal(getPresetArgs('borderless'), '-popupwindow -borderless');
    assert.equal(getPresetArgs('no_intro'), '-novid -nointro');
    assert.equal(getPresetArgs('high_priority'), '-high');
    assert.equal(getPresetArgs('default'), '');
    assert.equal(getPresetArgs(null), '');
  });
});
