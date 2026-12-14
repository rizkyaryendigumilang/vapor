import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bridgeCode = fs.readFileSync(new URL('../resources/js/tauri-bridge.js', import.meta.url), 'utf8');

describe('Tauri v2 Rust Bridge (Zero-Shell Security Mode)', () => {
  it('should stay inactive when __TAURI_INTERNALS__ is absent', () => {
    const sandbox = { window: {}, console };
    vm.runInNewContext(bridgeCode, sandbox);
    assert.equal(sandbox.window.VaporNative, undefined);
    assert.equal(sandbox.window.Neutralino, undefined);
  });

  it('should expose safe VaporNative commands without exposing arbitrary execCommand', async () => {
    const calls = [];
    const sandbox = {
      console,
      window: {
        addEventListener() {},
        __TAURI_INTERNALS__: {
          invoke: async (cmd, args) => {
            calls.push({ cmd, args });
            if (cmd === 'storage_get') return '{"ok":true}';
            if (cmd === 'dialog_pick_folder') return 'D:\\Games';
            if (cmd === 'launch_game') return { pid: 4242 };
            if (cmd === 'is_process_alive') return true;
            if (cmd === 'create_save_snapshot') return { path: 'C:\\Backups\\s1', fileCount: 3, totalBytes: 1024 };
            if (cmd === 'restore_save_snapshot') return { restoredFiles: 3, targetPath: 'C:\\Saves' };
            if (cmd === 'cache_cover_image') return 'data:image/jpeg;base64,AAAA';
            if (cmd === 'read_image_data_uri') return 'data:image/png;base64,BBBB';
            if (cmd === 'check_for_updates') return { currentVersion: '1.4.0', latestVersion: '1.5.0', updateAvailable: true };
            return null;
          }
        }
      }
    };

    vm.runInNewContext(bridgeCode, sandbox);

    assert.equal(sandbox.window.VaporNative.isTauri, true);
    assert.equal(sandbox.window.NL_PORT, 'tauri');
    // Verify arbitrary shell execution surface is closed
    assert.equal(sandbox.window.Neutralino.os.execCommand, undefined);

    const stored = await sandbox.window.Neutralino.storage.getData('vapor_games');
    assert.equal(stored, '{"ok":true}');

    const folder = await sandbox.window.Neutralino.os.showFolderDialog('Pick Games');
    assert.equal(folder, 'D:\\Games');

    const launchRes = await sandbox.window.VaporNative.launchGame({ executablePath: 'D:\\Games\\Game.exe' });
    assert.equal(launchRes.pid, 4242);

    const alive = await sandbox.window.VaporNative.isProcessAlive(4242);
    assert.equal(alive, true);

    const snap = await sandbox.window.VaporNative.createSaveSnapshot('g1', 'Snap1', '1234', '');
    assert.equal(snap.fileCount, 3);

    const restored = await sandbox.window.VaporNative.restoreSaveSnapshot(snap.path, '1234', '');
    assert.equal(restored.restoredFiles, 3);

    const cached = await sandbox.window.VaporNative.cacheCoverImage('g1_cover', 'https://example.com/c.jpg');
    assert.equal(cached.startsWith('data:image/'), true);

    const localImg = await sandbox.window.VaporNative.readImageDataUri('C:\\Games\\cover.png');
    assert.equal(localImg.startsWith('data:image/png;base64,'), true);

    const upd = await sandbox.window.VaporNative.checkForUpdates('owner/repo');
    assert.equal(upd.updateAvailable, true);

    await sandbox.window.VaporNative.inspectGameGraphics('D:\\Games\\Game.exe');
    await sandbox.window.VaporNative.applyWindowsGpuProfile('D:\\Games\\Game.exe', 'high_performance', true, true);
    await sandbox.window.VaporNative.resetWindowsGpuProfile('D:\\Games\\Game.exe');
    await sandbox.window.VaporNative.trimLauncherResources();
    await sandbox.window.VaporNative.endSessionTuning(true, null);
    await sandbox.window.VaporNative.checkGameSessionPid(4242, 'D:\\Games');
    await sandbox.window.VaporNative.backupGameSavesCopy('g1', '1234', '');

    assert.deepEqual(calls.map((c) => c.cmd), [
      'storage_get',
      'dialog_pick_folder',
      'launch_game',
      'is_process_alive',
      'create_save_snapshot',
      'restore_save_snapshot',
      'cache_cover_image',
      'read_image_data_uri',
      'check_for_updates',
      'inspect_game_graphics',
      'apply_windows_gpu_profile',
      'reset_windows_gpu_profile',
      'trim_launcher_resources',
      'end_session_tuning',
      'check_game_session_pid',
      'backup_game_saves_copy'
    ]);
  });

  it('should match every invoked Tauri command in tauri-bridge.js to src-tauri/src/lib.rs', () => {
    const libRs = fs.readFileSync(new URL('../src-tauri/src/lib.rs', import.meta.url), 'utf8');
    const invokedCmds = [...bridgeCode.matchAll(/invoke\('([a-z0-9_]+)'/g)].map((m) => m[1]);
    assert.ok(invokedCmds.length >= 25);
    for (const cmd of new Set(invokedCmds)) {
      assert.ok(libRs.includes(cmd), `Bridge command '${cmd}' missing from src-tauri/src/lib.rs handler list`);
    }
  });
});
