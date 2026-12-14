/**
 * Native Process Launcher & Playtime Monitor Service
 * Executes games with correct working directories, tracks playtime, and monitors process states.
 */

import { storageService, isNativeRuntimeActive } from './storage.js';
import { controllerService } from './controller.js';
import { performanceService } from './performance.js';
import {
  sanitizeWinPath,
  sanitizePriorityClass,
  sanitizeAffinityMask
} from '../utils/sanitize.js';

/**
 * Resolve launch arguments presets (RecompLauncher standard)
 */
export function getPresetArgs(preset = 'default') {
  switch (preset) {
    case 'dx11': return '-dx11 -d3d11';
    case 'dx12': return '-dx12 -d3d12';
    case 'vulkan': return '-vulkan -force-vulkan';
    case 'borderless': return '-popupwindow -borderless';
    case 'high_priority':
    case 'high': return '-high';
    case 'no_intro':
    case 'novid': return '-novid -nointro';
    default: return '';
  }
}

export class LauncherService {
  constructor() {
    this.runningGames = new Map(); // gameId -> { pid, startTime, timerId, game }
    this.isNeutralinoReady = false;
    this.listeners = new Set();
  }

  init() {
    this.isNativeReady = isNativeRuntimeActive();
    this.isNeutralinoReady = this.isNativeReady;
  }

  /**
   * Subscribe to launcher events ('started', 'stopped', 'tick')
   */
  onStateChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify(event, data) {
    for (const listener of this.listeners) {
      try {
        listener(event, data);
      } catch (err) {
        console.error('Launcher listener error:', err);
      }
    }
  }

  isGameRunning(gameId) {
    return this.runningGames.has(gameId);
  }

  getRunningGame(gameId) {
    return this.runningGames.get(gameId) || null;
  }

  /**
   * Launch Steam Client (Windows protocol or absolute path)
   */
  async launchSteamClient() {
    console.log('Launching Steam Client...');
    if (typeof window !== 'undefined' && window.VaporNative?.launchSteamClient) {
      await window.VaporNative.launchSteamClient();
    } else {
      console.log('[Simulated] Launched Steam client');
    }
  }

  /**
   * Launch Steam game via Steam protocol (steam://run/<appId>)
   */
  async launchSteamApp(appId) {
    const cleanId = String(appId || '').trim();
    if (!/^\d+$/.test(cleanId)) throw new Error('Valid numeric Steam AppID is required.');
    console.log(`Launching Steam App ${cleanId}...`);
    if (typeof window !== 'undefined' && window.VaporNative?.openUri) {
      await window.VaporNative.openUri(`steam://run/${cleanId}`);
    } else {
      console.log(`[Simulated] Launched steam://run/${cleanId}`);
    }
  }

  /**
   * Launch RecompLauncher client (auto-discovers executable from configured or standard install paths)
   */
  async launchRecompClient() {
    console.log('Launching RecompLauncher...');
    const configuredPath = sanitizeWinPath(storageService.getSettings()?.recompPath || '');
    if (typeof window !== 'undefined' && window.VaporNative?.launchRecompClient) {
      await window.VaporNative.launchRecompClient(configuredPath);
    } else {
      console.log('[Simulated] Launched RecompLauncher');
    }
  }


  /**
   * Launch a game executable on Windows.
   */
  async launchGame(game) {
    if (!game || !game.executablePath) {
      throw new Error('Game executable path is missing.');
    }

    if (this.isGameRunning(game.id)) {
      console.warn(`Game ${game.title} is already running.`);
      return;
    }

    const settings = storageService.getSettings() || {};
    const globalArgs = (settings.globalLaunchArgs || '').trim();
    const presetArg = this.getPresetArgs(game.launchPreset);
    let combinedArgs = [globalArgs, presetArg, game.launchArgs ? game.launchArgs.trim() : ''].filter(Boolean).join(' ');

    // Performance Profile & Launch Parameters (Priority, Affinity, DXVK Async)
    const perfParams = performanceService.buildLaunchParameters(game);
    if (perfParams.extraArgs) {
      combinedArgs = [combinedArgs, perfParams.extraArgs].filter(Boolean).join(' ');
    }
    const effectivePriority =
      perfParams.priorityClass && perfParams.priorityClass !== 'Normal'
        ? perfParams.priorityClass
        : (settings.defaultPriority || 'Normal');

    const exePath = game.executablePath;
    const workingDir = exePath.substring(0, Math.max(exePath.lastIndexOf('\\'), exePath.lastIndexOf('/')));
    const args = combinedArgs;

    console.log(`Launching ${game.title}...`);
    console.log(`Executable: ${exePath}`);
    console.log(`Working Directory: ${workingDir}`);

    // Auto-apply game-specific controller profile & keyboard macro scheme
    try {
      await controllerService.applyGameProfile(game);
    } catch (err) {
      console.warn('Failed to auto-apply game controller profile:', err);
    }

    let pid = null;
    let previousPowerScheme = null;
    let timerApplied = false;

    if (typeof window !== 'undefined' && window.VaporNative?.launchGame) {
      try {
        const res = await window.VaporNative.launchGame({
          executablePath: sanitizeWinPath(exePath),
          workingDir: sanitizeWinPath(workingDir),
          args,
          runAsAdmin: Boolean(game.runAsAdmin),
          envVars: perfParams.envVars || {},
          priorityClass: sanitizePriorityClass(effectivePriority),
          affinityMask: sanitizeAffinityMask(perfParams.affinityMask),
          timerResolution: Boolean(perfParams.timerResolution),
          powerPlan: perfParams.powerPlan || 'unchanged',
          gpuPreference: perfParams.gpuPreference || 'default',
          disableFullscreenOptimizations: Boolean(perfParams.disableFullscreenOptimizations),
          highDpiAware: Boolean(perfParams.highDpiAware),
          trimLauncherOnLaunch: Boolean(perfParams.trimLauncherOnLaunch)
        });
        pid = res?.pid ? Number(res.pid) : null;
        previousPowerScheme = res?.previousPowerScheme || null;
        timerApplied = Boolean(res?.timerApplied);
        if (!pid || isNaN(pid)) {
          if (typeof this.onLaunchError === 'function') {
            await this.onLaunchError(game, exePath, new Error(`File not found: ${exePath}`));
            return null;
          }
        }
      } catch (err) {
        console.error('Failed to spawn game process via Rust native backend:', err);
        if (typeof this.onLaunchError === 'function') {
          await this.onLaunchError(game, exePath, err);
          return null;
        }
        throw err;
      }
    } else {
      // Mock PID for browser / test environments
      pid = Math.floor(1000 + Math.random() * 9000);
      console.log(`[Simulated Environment] Launched game with mock PID: ${pid}`);
    }

    const session = {
      gameId: game.id,
      gameTitle: game.title,
      pid: pid,
      installDir: workingDir,
      previousPowerScheme,
      timerApplied,
      startTime: Date.now(),
      sessionSeconds: 0,
      tickCount: 0
    };

    // 1-second interval for smooth UI session counter; process check throttled to every 4s
    session.timerId = setInterval(() => this.tickSession(game.id), 1000);
    this.runningGames.set(game.id, session);

    // Minimize/hide launcher to system tray when minimizeOnLaunch is enabled
    if (storageService.getSettings()?.minimizeOnLaunch && typeof window !== 'undefined') {
      try {
        if (window.VaporNative?.hideWindow) {
          await window.VaporNative.hideWindow();
        } else if (window.Neutralino?.window?.minimize) {
          await window.Neutralino.window.minimize();
        }
      } catch (err) {
        console.warn('Could not minimize launcher on game launch:', err);
      }
    }

    this.notify('started', { game, session });
    return session;
  }

  /**
   * Launch a simulated test session for verification and feature testing
   * when game executables are not physically present on disk.
   */
  launchSimulatedSession(game) {
    if (!game) return null;
    if (this.isGameRunning(game.id)) {
      this.stopGame(game.id);
      return null;
    }

    const pid = Math.floor(1000 + Math.random() * 9000);
    const session = {
      gameId: game.id,
      gameTitle: game.title,
      pid: pid,
      startTime: Date.now(),
      sessionSeconds: 0,
      tickCount: 0,
      isSimulated: true
    };

    session.timerId = setInterval(() => this.tickSession(game.id), 1000);
    this.runningGames.set(game.id, session);
    this.notify('started', { game, session });
    return session;
  }

  async tickSession(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session) return;

    session.sessionSeconds = Math.max(1, Math.floor((Date.now() - session.startTime) / 1000));
    this.notify('tick', { gameId, sessionSeconds: session.sessionSeconds });

    session.tickCount = (session.tickCount || 0) + 1;
    // Check OS process status every 4 seconds to minimize CPU process spawning overhead
    if (!session.isSimulated && session.tickCount % 4 === 0) {
      await this.checkProcess(gameId);
    }
  }

  /**
   * Periodically check if the game process is still alive.
   */
  async checkProcess(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session || session.isSimulated || !session.pid) return;

    if (typeof window !== 'undefined' && window.VaporNative?.checkGameSessionPid) {
      try {
        const activePid = await window.VaporNative.checkGameSessionPid(session.pid, session.installDir || '');
        if (activePid) {
          session.pid = Number(activePid);
        } else {
          await this.handleGameExited(gameId);
        }
      } catch (err) {
        console.warn(`Native session process check error for PID ${session.pid}:`, err);
      }
    } else if (typeof window !== 'undefined' && window.VaporNative?.isProcessAlive) {
      try {
        const alive = await window.VaporNative.isProcessAlive(session.pid);
        if (!alive) await this.handleGameExited(gameId);
      } catch (err) {
        console.warn(`Native process check error for PID ${session.pid}:`, err);
      }
    }
  }

  /**
   * Called when the game process terminates.
   */
  async handleGameExited(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session) return;

    clearInterval(session.timerId);
    const elapsedSeconds = Math.max(1, Math.floor((Date.now() - session.startTime) / 1000));
    this.runningGames.delete(gameId);

    if ((session.timerApplied || session.previousPowerScheme) && typeof window !== 'undefined' && window.VaporNative?.endSessionTuning) {
      try {
        await window.VaporNative.endSessionTuning(Boolean(session.timerApplied), session.previousPowerScheme || null);
      } catch (err) {
        console.warn('Could not restore system session tuning:', err);
      }
    }

    // Persist playtime and last played date
    const updatedGame = await storageService.updatePlaytime(gameId, elapsedSeconds);

    // Record session duration & active profile without fabricating fake CPU/RAM metrics
    try {
      await performanceService.recordSessionTelemetry(gameId, { durationSeconds: elapsedSeconds, simulated: false });
    } catch (perfErr) {
      console.warn('Failed to record session performance telemetry:', perfErr);
    }

    // Automatically create a safe backup copy of save game folder if enabled and save path is resolvable
    const activeGame = storageService.getGameById(gameId);
    if (
      storageService.getSettings()?.autoBackupSavesOnExit !== false &&
      activeGame &&
      (activeGame.savePath || activeGame.appId || activeGame.steamAppId)
    ) {
      try {
        await this.createAutoSaveCopy(activeGame);
      } catch (backupErr) {
        console.debug?.('Auto-copy save skipped:', backupErr?.message || backupErr);
      }
    }

    console.log(`Game ${session.gameTitle} exited. Played for ${elapsedSeconds} seconds.`);

    // Automatically restore Vapor window from tray if minimizeOnLaunch was active
    if (storageService.getSettings()?.minimizeOnLaunch && typeof window !== 'undefined' && window.VaporNative?.showWindow) {
      try {
        await window.VaporNative.showWindow();
      } catch {}
    }

    this.notify('stopped', { gameId, elapsedSeconds, game: updatedGame });
  }

  /**
   * Force stop / terminate the running game process.
   */
  async stopGame(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session) return;

    if (typeof window !== 'undefined' && window.VaporNative?.killProcess && session.pid) {
      try {
        await window.VaporNative.killProcess(session.pid);
      } catch (err) {
        console.warn(`Could not kill PID ${session.pid} natively:`, err);
      }
    }

    await this.handleGameExited(gameId);
  }

  /**
   * Open the game's directory in Windows File Explorer.
   */
  async openGameFolder(folderPath) {
    const cleanPath = sanitizeWinPath(folderPath);
    if (!cleanPath) return;
    if (typeof window !== 'undefined' && window.VaporNative?.openPath) {
      try {
        await window.VaporNative.openPath(cleanPath);
      } catch (err) {
        console.error('Failed to open game folder natively:', err);
      }
    } else {
      console.log(`[Simulated] Opening folder: ${cleanPath}`);
    }
  }

  /**
   * Select and highlight the specific game executable in Windows Explorer.
   */
  async highlightExecutable(exePath) {
    const cleanExe = sanitizeWinPath(exePath);
    if (!cleanExe) return;
    if (typeof window !== 'undefined' && window.VaporNative?.highlightFile) {
      try {
        await window.VaporNative.highlightFile(cleanExe);
      } catch (err) {
        console.error('Failed to highlight executable natively:', err);
      }
    } else {
      console.log(`[Simulated] Highlighting executable: ${cleanExe}`);
    }
  }

  /**
   * Resolve launch arguments presets (RecompLauncher standard)
   */
  getPresetArgs(preset = 'default') {
    return getPresetArgs(preset);
  }

  async createAutoSaveCopy(game) {
    if (!game) return null;
    const appId = String(game.appId || game.steamAppId || '').replace(/[^\d]/g, '');
    const customSavePath = String(game.savePath || '');
    if (!customSavePath && !appId) return null;

    const copyEntry = {
      id: 'auto_save_copy',
      name: 'AutoSaveCopy (Latest)',
      timestamp: new Date().toISOString(),
      path: '',
      sourcePath: '',
      fileCount: 0,
      totalBytes: 0,
      isAutoCopy: true
    };

    if (typeof window !== 'undefined' && window.VaporNative?.backupGameSavesCopy) {
      const res = await window.VaporNative.backupGameSavesCopy(
        String(game.id || ''),
        appId,
        customSavePath
      );
      if (!res || Number(res.fileCount) <= 0 || !res.path) return null;
      copyEntry.path = res.path;
      copyEntry.sourcePath = res.sourcePath || '';
      copyEntry.fileCount = Number(res.fileCount) || 0;
      copyEntry.totalBytes = Number(res.totalBytes) || 0;
    } else {
      copyEntry.path = `C:\\AppData\\Vapor\\Backups\\${game.id}\\AutoSaveCopy`;
      copyEntry.sourcePath = customSavePath;
      copyEntry.fileCount = 1;
    }

    const existing = Array.isArray(game.saveSnapshots)
      ? game.saveSnapshots.filter((s) => s.id !== 'auto_save_copy')
      : [];
    game.saveSnapshots = [copyEntry, ...existing];
    await storageService.saveGame(game);
    return copyEntry;
  }

  /**
   * Create a timestamped backup snapshot of game save files.
   */
  async createSaveSnapshot(game) {
    if (!game) throw new Error('Game required');
    const snapshotName = `Snapshot_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
    const appId = String(game.appId || game.steamAppId || '').replace(/[^\d]/g, '');
    const snapshot = {
      id: `snap_${Date.now()}`,
      name: snapshotName,
      timestamp: new Date().toISOString(),
      path: '',
      sourcePath: '',
      fileCount: 0,
      totalBytes: 0
    };

    if (typeof window !== 'undefined' && window.VaporNative?.createSaveSnapshot) {
      const res = await window.VaporNative.createSaveSnapshot(
        String(game.id || ''),
        snapshotName,
        appId,
        String(game.savePath || '')
      );
      if (typeof res === 'string') {
        snapshot.path = res;
      } else if (res && typeof res === 'object') {
        snapshot.path = res.path || '';
        snapshot.sourcePath = res.sourcePath || '';
        snapshot.fileCount = Number(res.fileCount) || 0;
        snapshot.totalBytes = Number(res.totalBytes) || 0;
      }
      if (!snapshot.path || snapshot.fileCount <= 0) {
        throw new Error('No save files found. Set Custom Save Path in Manage Game before creating a snapshot.');
      }
    } else {
      snapshot.path = `C:\\AppData\\Vapor\\Backups\\${game.id}\\${snapshotName}`;
    }

    game.saveSnapshots = game.saveSnapshots || [];
    game.saveSnapshots.unshift(snapshot);
    await storageService.saveGame(game);
    return snapshot;
  }

  /**
   * Open save game / AppData directory (RecompLauncher & Collapse feature).
   * Intelligent path resolution for Goldberg, CODEX/RUNE, and local emulator saves.
   */
  async openSaveDirectory(game) {
    const rawAppId = game ? (game.appId || game.steamAppId || '') : '';
    const appId = /^\d+$/.test(String(rawAppId)) ? String(rawAppId) : '';
    const customSavePath = game ? String(game.savePath || '') : '';
    console.log(`Opening save directory for game ${game?.title || 'Unknown'} (AppId: ${appId})...`);

    if (typeof window !== 'undefined' && window.VaporNative?.openSaveDirectory) {
      try {
        await window.VaporNative.openSaveDirectory(appId, customSavePath);
      } catch (err) {
        console.error('Failed to open save directory natively:', err);
      }
    } else {
      console.log(`[Simulated] Opening save directory for ${game?.title || 'game'}`);
    }
  }

  /**
   * Restore a save game snapshot
   */
  async restoreSaveSnapshot(game, snapId) {
    if (!game || !snapId) return false;
    const snapshots = game.saveSnapshots || [];
    const targetSnap = snapshots.find(s => s.id === snapId);
    if (!targetSnap) return false;

    const appId = String(game.appId || game.steamAppId || '').replace(/[^\d]/g, '');
    console.log(`Restoring save snapshot ${snapId} for game ${game.title}...`);

    if (typeof window !== 'undefined' && window.VaporNative?.restoreSaveSnapshot && targetSnap.path) {
      try {
        const res = await window.VaporNative.restoreSaveSnapshot(
          targetSnap.path,
          appId,
          String(game.savePath || '')
        );
        return Boolean(res && Number(res.restoredFiles) > 0);
      } catch (e) {
        console.warn('Failed to restore save snapshot natively:', e);
        return false;
      }
    }
    return true;
  }
}

export const launcherService = new LauncherService();
