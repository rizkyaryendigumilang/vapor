/**
 * Vapor Launcher - Tauri v2 Native Rust Bridge
 * Connects the Vanilla JS UI directly to compiled Rust commands
 * without exposing any arbitrary shell execution surface.
 */
(function initVaporTauriBridge() {
  if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__) {
    return;
  }

  const invoke = (cmd, args = {}) => window.__TAURI_INTERNALS__.invoke(cmd, args);

  // Direct high-performance Rust native API (zero shell / PowerShell spawning)
  window.VaporNative = {
    isTauri: true,
    invoke,
    hideWindow: () => invoke('window_hide'),
    showWindow: () => invoke('window_show_and_focus'),
    launchGame: (req) => invoke('launch_game', { req }),
    isProcessAlive: (pid) => invoke('is_process_alive', { pid }),
    checkGameSessionPid: (pid, installDir = '') => invoke('check_game_session_pid', { pid, installDir }),
    killProcess: (pid) => invoke('kill_process', { pid }),
    openPath: (path) => invoke('open_path', { path }),
    highlightFile: (path) => invoke('highlight_file', { path }),
    openUri: (uri) => invoke('open_uri', { uri }),
    launchSteamClient: () => invoke('launch_steam_client'),
    launchRecompClient: (customPath = '') => invoke('launch_recomp_client', { customPath }),
    launchExternalTool: (toolPath) => invoke('launch_external_tool', { toolPath }),
    createSaveSnapshot: (gameId, snapshotName, appId = '', customSavePath = '') =>
      invoke('create_save_snapshot', { gameId, snapshotName, appId, customSavePath }),
    backupGameSavesCopy: (gameId, appId = '', customSavePath = '') =>
      invoke('backup_game_saves_copy', { gameId, appId, customSavePath }),
    restoreSaveSnapshot: (snapshotPath, appId = '', customSavePath = '') =>
      invoke('restore_save_snapshot', { snapshotPath, appId, customSavePath }),
    openSaveDirectory: (appId = '', customSavePath = '') =>
      invoke('open_save_directory', { appId, customSavePath }),
    detectHardwareSpecs: () => invoke('detect_hardware_specs'),
    getDriveMediaType: (folderPath) => invoke('get_drive_media_type', { folderPath }),
    inspectGameGraphics: (executablePath) => invoke('inspect_game_graphics', { executablePath }),
    applyWindowsGpuProfile: (executablePath, gpuPreference = 'high_performance', disableFso = true, highDpiAware = true) =>
      invoke('apply_windows_gpu_profile', { executablePath, gpuPreference, disableFso, highDpiAware }),
    resetWindowsGpuProfile: (executablePath) =>
      invoke('reset_windows_gpu_profile', { executablePath }),
    trimLauncherResources: () => invoke('trim_launcher_resources'),
    endSessionTuning: (timerApplied = false, previousPowerScheme = null) =>
      invoke('end_session_tuning', { timerApplied, previousPowerScheme }),
    scanExecutables: (folderPath, maxDepth = 3) => invoke('scan_executables', { folderPath, maxDepth }),
    readImageDataUri: (path) => invoke('read_image_data_uri', { path }),
    getCachedCover: (cacheKey) => invoke('get_cached_cover', { cacheKey }),
    cacheCoverImage: (cacheKey, url) => invoke('cache_cover_image', { cacheKey, url }),
    getCoverCacheStats: () => invoke('get_cover_cache_stats'),
    clearCoverCache: () => invoke('clear_cover_cache'),
    checkForUpdates: (repo) => invoke('check_for_updates', { repo })
  };

  // Compatibility bridge for existing services & tests (no execCommand exposed)
  window.NL_PORT = 'tauri';
  window.NL_TOKEN = 'tauri-native';
  window.Neutralino = {
    init() {},
    events: {
      on() {}
    },
    app: {
      exit: () => invoke('app_exit')
    },
    window: {
      minimize: () => invoke('window_minimize'),
      maximize: () => invoke('window_maximize'),
      unmaximize: () => invoke('window_unmaximize'),
      isMaximized: () => invoke('window_is_maximized')
    },
    storage: {
      getData: async (key) => {
        const res = await invoke('storage_get', { key });
        return res ?? null;
      },
      setData: (key, value) => invoke('storage_set', { key, value: String(value) })
    },
    filesystem: {
      readDirectory: (path) => invoke('fs_read_dir', { path }),
      readFile: (path) => invoke('fs_read_file', { path }),
      getStats: (path) => invoke('fs_get_stats', { path })
    },
    net: {
      get: (url) => invoke('net_get', { url })
    },
    os: {
      getEnv: (name) => invoke('get_env', { name }),
      getPath: (kind) => {
        const map = { data: 'APPDATA', config: 'APPDATA', cache: 'LOCALAPPDATA', temp: 'TEMP' };
        return invoke('get_env', { name: map[kind] || 'APPDATA' });
      },
      showFolderDialog: async (title = 'Select Directory') => {
        const picked = await invoke('dialog_pick_folder', { title });
        return picked || '';
      },
      showOpenDialog: async (title = 'Select File', options = {}) => {
        let filterName = 'Files';
        let extensions = [];
        if (Array.isArray(options?.filters) && options.filters.length > 0) {
          filterName = options.filters[0].name || 'Files';
          extensions = (options.filters[0].extensions || [])
            .map((e) => String(e).replace(/^\*\./, '').replace(/^\./, ''))
            .filter(Boolean);
        }
        const picked = await invoke('dialog_pick_file', {
          title,
          filterName,
          extensions
        });
        return picked ? [picked] : [];
      }
    }
  };

  // Native frameless Windows 11 titlebar drag support
  window.addEventListener('DOMContentLoaded', () => {
    const titlebar = document.querySelector('.win11-titlebar');
    if (!titlebar) return;
    titlebar.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.detail >= 2) return;
      if (e.target.closest('button, input, select, textarea, a, .win11-search-box, .win11-caption-buttons, .win11-brand')) {
        return;
      }
      invoke('window_start_dragging').catch(() => {});
    });
  });

  console.log('[Vapor] Rust/Tauri v2 native bridge active (zero-shell mode).');
})();
