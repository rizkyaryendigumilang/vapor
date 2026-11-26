/**
 * Native Process Launcher & Playtime Monitor Service
 * Executes games with correct working directories, tracks playtime, and monitors process states.
 */

import { storageService } from './storage.js';

export class LauncherService {
  constructor() {
    this.runningGames = new Map(); // gameId -> { pid, startTime, timerId, game }
    this.isNeutralinoReady = false;
    this.listeners = new Set();
  }

  init() {
    this.isNeutralinoReady = typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined';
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

    const exePath = game.executablePath;
    const workingDir = exePath.substring(0, Math.max(exePath.lastIndexOf('\\'), exePath.lastIndexOf('/')));
    const args = game.launchArgs ? game.launchArgs.trim() : '';

    console.log(`Launching ${game.title}...`);
    console.log(`Executable: ${exePath}`);
    console.log(`Working Directory: ${workingDir}`);

    let pid = null;

    if (this.isNeutralinoReady) {
      try {
        // Execute using PowerShell Start-Process to ensure correct WorkingDirectory and capture PID
        const safeExe = exePath.replace(/'/g, "''");
        const safeWd = workingDir.replace(/'/g, "''");
        const safeArgs = args ? `-ArgumentList '${args.replace(/'/g, "''")}'` : '';
        const verb = game.runAsAdmin ? `-Verb RunAs` : '';

        const psCommand = `powershell.exe -NoProfile -Command "(Start-Process -FilePath '${safeExe}' -WorkingDirectory '${safeWd}' ${safeArgs} ${verb} -PassThru).Id"`;
        const res = await window.Neutralino.os.execCommand(psCommand);
        
        if (res && res.output) {
          pid = parseInt(res.output.trim(), 10);
        }
      } catch (err) {
        console.error('Failed to spawn game process via Neutralino:', err);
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
      startTime: Date.now(),
      sessionSeconds: 0,
      tickCount: 0
    };

    // 1-second interval for smooth UI session counter; process check throttled to every 4s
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
    if (session.tickCount % 4 === 0) {
      await this.checkProcess(gameId);
    }
  }

  /**
   * Periodically check if the game process is still alive.
   */
  async checkProcess(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session) return;

    if (this.isNeutralinoReady && session.pid) {
      try {
        // Query tasklist or PowerShell for PID existence
        const checkCmd = `tasklist /FI "PID eq ${session.pid}" /NH`;
        const res = await window.Neutralino.os.execCommand(checkCmd);
        const isStillAlive = res && res.output && res.output.includes(String(session.pid));

        if (!isStillAlive) {
          await this.handleGameExited(gameId);
        }
      } catch (err) {
        console.warn(`Process check error for PID ${session.pid}:`, err);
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

    // Persist playtime and last played date
    const updatedGame = await storageService.updatePlaytime(gameId, elapsedSeconds);

    console.log(`Game ${session.gameTitle} exited. Played for ${elapsedSeconds} seconds.`);
    this.notify('stopped', { gameId, elapsedSeconds, game: updatedGame });
  }

  /**
   * Force stop / terminate the running game process.
   */
  async stopGame(gameId) {
    const session = this.runningGames.get(gameId);
    if (!session) return;

    if (this.isNeutralinoReady && session.pid) {
      try {
        await window.Neutralino.os.execCommand(`taskkill /F /T /PID ${session.pid}`);
      } catch (err) {
        console.warn(`Could not kill PID ${session.pid}:`, err);
      }
    }

    await this.handleGameExited(gameId);
  }

  /**
   * Open the game's directory in Windows File Explorer.
   */
  async openGameFolder(folderPath) {
    if (!folderPath) return;
    if (this.isNeutralinoReady) {
      try {
        await window.Neutralino.os.execCommand(`explorer.exe "${folderPath}"`);
      } catch (err) {
        console.error('Failed to open game folder in Explorer:', err);
      }
    } else {
      console.log(`[Simulated] Opening folder: ${folderPath}`);
    }
  }

  /**
   * Select and highlight the specific game executable in Windows Explorer.
   */
  async highlightExecutable(exePath) {
    if (!exePath) return;
    if (this.isNeutralinoReady) {
      try {
        await window.Neutralino.os.execCommand(`explorer.exe /select,"${exePath}"`);
      } catch (err) {
        console.error('Failed to highlight executable:', err);
      }
    } else {
      console.log(`[Simulated] Highlighting executable: ${exePath}`);
    }
  }

  /**
   * Open save game / AppData directory (RecompLauncher & Collapse feature).
   */
  async openSaveDirectory(game) {
    if (this.isNeutralinoReady) {
      try {
        // Open %APPDATA% directory where Goldberg emulators and cracked saves reside
        await window.Neutralino.os.execCommand(`powershell.exe -NoProfile -Command "Start-Process $env:APPDATA"`);
      } catch (err) {
        console.error('Failed to open save directory:', err);
      }
    } else {
      console.log('[Simulated] Opening %APPDATA% save directory');
    }
  }
}

export const launcherService = new LauncherService();
