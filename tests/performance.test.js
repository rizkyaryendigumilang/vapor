import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { performanceService, DEFAULT_PERFORMANCE_PROFILE } from '../resources/js/services/performance.js';
import { storageService } from '../resources/js/services/storage.js';
import { Game } from '../resources/js/models/game.js';
import { DetailViewComponent } from '../resources/js/components/detail-view.js';
import { OptimizerViewComponent } from '../resources/js/components/optimizer-view.js';
import { themeService } from '../resources/js/services/theme.js';

describe('Performance Diagnostics, Smart Optimization & Frametime Analyzer', () => {
  beforeEach(async () => {
    // Clear storage cache for clean test isolation
    storageService.games = new Map();
    storageService.settings = { libraryFolders: [] };
  });

  it('should detect baseline hardware specifications with CPU, GPU, memory, and storage', async () => {
    const specs = await performanceService.detectHardwareSpecs(true);
    assert.ok(specs, 'specs must exist');
    assert.ok(specs.cpu && specs.cpu.model, 'cpu model must exist');
    assert.ok(specs.cpu.physicalCores > 0, 'physical cores must be positive');
    assert.ok(specs.cpu.logicalProcessors >= specs.cpu.physicalCores, 'threads >= cores');
    assert.ok(specs.gpu && specs.gpu.name, 'gpu name must exist');
    assert.ok(specs.gpu.vramMb > 0, 'vramMb must be positive');
    assert.ok(specs.memory && specs.memory.totalMb > 0, 'total ram must be positive');
    assert.ok(specs.storage && specs.storage.defaultType, 'storage type must exist');
  });

  it('should identify drive media types for asset streaming', async () => {
    const ssdType = await performanceService.getDriveMediaType('C:\\Games\\Cyberpunk');
    assert.ok(ssdType.includes('SSD'), 'C: drive should default or resolve to SSD');
  });

  it('should diagnose potential bottlenecks and compute stutter risk score', async () => {
    const mockGame = new Game({
      title: 'Elden Ring',
      folderPath: 'D:\\Games\\Elden Ring',
      executablePath: 'D:\\Games\\Elden Ring\\Game\\eldenring.exe',
      emulatorType: 'Goldberg Steam Emulator'
    });

    const diag = await performanceService.diagnoseGame(mockGame);
    assert.ok(diag.bottlenecks.length >= 4, 'must analyze CPU, GPU, RAM, and Storage');
    assert.ok(typeof diag.stutterScore === 'number', 'stutterScore must be a number');
    assert.ok(['low', 'medium', 'high'].includes(diag.stutterRisk), 'stutterRisk must be valid category');
    assert.ok(['optimal', 'moderate', 'bottlenecked'].includes(diag.overallHealth), 'overallHealth must be valid category');
  });

  it('should formulate smart optimization recommendations for cracked games and hybrid CPUs', async () => {
    const mockGame = new Game({
      title: 'Spider-Man Remastered',
      folderPath: 'D:\\Games\\Spider-Man Remastered',
      executablePath: 'D:\\Games\\Spider-Man Remastered\\Spider-Man.exe',
      emulatorType: 'CODEX Steam Emulator'
    });

    const { recommendations } = await performanceService.getSmartRecommendations(mockGame);
    assert.ok(recommendations.length >= 3, 'should generate multiple smart recommendations');

    const recIds = recommendations.map(r => r.id);
    assert.ok(recIds.includes('dxvk_async'), 'must recommend DXVK Async shader pre-compilation');
    assert.ok(recIds.includes('high_priority'), 'must recommend High Process Priority');
    assert.ok(recIds.includes('timer_resolution'), 'must recommend 0.5ms Timer Resolution');
  });

  it('should manage and persist per-game performance profiles', async () => {
    const game = new Game({
      id: 'game_forza_perf',
      title: 'Forza Horizon 5',
      folderPath: 'D:\\Games\\Forza Horizon 5',
      executablePath: 'D:\\Games\\Forza Horizon 5\\ForzaHorizon5.exe'
    });
    await storageService.saveGame(game);

    const initialProfile = performanceService.getGameProfile(game);
    assert.equal(initialProfile.renderer, 'default');
    assert.equal(initialProfile.processPriority, 'normal');

    // Save profile patch
    const updated = await performanceService.saveGameProfile(game.id, {
      renderer: 'vulkan_dxvk',
      processPriority: 'high',
      cpuAffinity: 'p_cores_only',
      enableDxvkAsync: true,
      timerResolution: true
    });

    assert.equal(updated.renderer, 'vulkan_dxvk');
    assert.equal(updated.processPriority, 'high');
    assert.equal(updated.enableDxvkAsync, true);

    const reloaded = storageService.getGameById(game.id);
    assert.equal(reloaded.performanceProfile.renderer, 'vulkan_dxvk');
    assert.equal(reloaded.performanceProfile.cpuAffinity, 'p_cores_only');
  });

  it('should apply all smart recommendations with 1-click applySmartOptimizations', async () => {
    const game = new Game({
      id: 'game_cyberpunk_perf',
      title: 'Cyberpunk 2077',
      folderPath: 'D:\\Games\\Cyberpunk 2077',
      executablePath: 'D:\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe',
      emulatorType: 'Goldberg Steam Emulator'
    });
    await storageService.saveGame(game);

    const applied = await performanceService.applySmartOptimizations(game);
    assert.ok(applied, 'applied profile must exist');
    assert.equal(applied.enableDxvkAsync, true, 'DXVK Async should be auto-enabled');
    assert.equal(applied.processPriority, 'high', 'Process priority should be elevated to High');
    assert.equal(applied.timerResolution, true, '0.5ms timer resolution should be enabled');
  });

  it('should build launch parameters with DXVK environment variables, priority, and affinity masks', async () => {
    const game = new Game({
      id: 'game_tuned_launch',
      title: 'Alan Wake 2',
      folderPath: 'D:\\Games\\Alan Wake 2',
      executablePath: 'D:\\Games\\Alan Wake 2\\AlanWake2.exe',
      performanceProfile: {
        renderer: 'vulkan_dxvk',
        processPriority: 'high',
        cpuAffinity: 'p_cores_only',
        enableDxvkAsync: true,
        timerResolution: true
      }
    });

    const params = performanceService.buildLaunchParameters(game);
    assert.equal(params.envVars['DXVK_ASYNC'], '1', 'DXVK_ASYNC must be 1');
    assert.equal(params.envVars['DXVK_STATE_CACHE'], '1', 'DXVK_STATE_CACHE must be 1');
    assert.ok(params.extraArgs.includes('-force-vulkan'), 'must force Vulkan renderer');
    assert.equal(params.priorityClass, 'High', 'Priority must be High');
    assert.equal(params.affinityMask, '0xFFFF', 'P-Core affinity mask must restrict to first 16 threads');
    assert.equal(params.timerResolution, true);
  });

  it('should record session telemetry and compute frametime comparison statistics', async () => {
    const game = new Game({
      id: 'game_telemetry_test',
      title: 'Black Myth Wukong',
      folderPath: 'D:\\Games\\Black Myth Wukong',
      executablePath: 'D:\\Games\\Black Myth Wukong\\b1.exe'
    });
    await storageService.saveGame(game);

    // Initial unoptimized baseline run
    await performanceService.recordSessionTelemetry(game.id, { durationSeconds: 300, avgCpuPct: 35, peakRamMb: 4800 });

    // Enable optimizations
    await performanceService.saveGameProfile(game.id, { enableDxvkAsync: true, processPriority: 'high', cpuAffinity: 'p_cores_only' });

    // Optimized run
    await performanceService.recordSessionTelemetry(game.id, { durationSeconds: 600, avgCpuPct: 22, peakRamMb: 3900 });

    const updatedGame = storageService.getGameById(game.id);
    assert.equal(updatedGame.performanceLogs.length, 2, 'must have 2 telemetry records');

    const comparison = performanceService.getPerformanceComparison(updatedGame);
    assert.equal(comparison.hasData, true);
    assert.ok(comparison.optimizedScore >= comparison.baselineScore, 'optimized stability score >= baseline');
    assert.ok(comparison.stutterReductionPct >= 0, 'stutter reduction % should be positive');
  });

  it('should NOT fabricate random CPU/RAM/stutter numbers when recording non-simulated real session logs', async () => {
    const game = new Game({
      id: 'game_real_session_test',
      title: 'Real Session Game',
      folderPath: 'D:\\Games\\Real',
      executablePath: 'D:\\Games\\Real\\real.exe'
    });
    await storageService.saveGame(game);

    const entry = await performanceService.recordSessionTelemetry(game.id, { durationSeconds: 240, simulated: false });
    assert.equal(entry.durationSeconds, 240);
    assert.equal(entry.simulated, false);
    assert.equal(entry.avgCpuPct, null);
    assert.equal(entry.peakRamMb, null);
    assert.equal(entry.stabilityScore, null);
    assert.equal(entry.stutterEvents, null);
  });

  it('should render Performance & Tuning tab with bottleneck radar and profile manager in DetailViewComponent', () => {
    const mockContainer = {
      innerHTML: '',
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {}
    };

    global.document = {
      getElementById: (id) => {
        if (id === 'perf-test-container') return mockContainer;
        return {
          addEventListener: () => {},
          style: {},
          textContent: ''
        };
      }
    };

    const component = new DetailViewComponent({ containerId: 'perf-test-container' });
    const game = new Game({
      id: 'game_detail_perf',
      title: 'Resident Evil 4 Remake',
      folderPath: 'D:\\Games\\Resident Evil 4 Remake',
      executablePath: 'D:\\Games\\Resident Evil 4 Remake\\re4.exe'
    });

    component.render(game);
    const html = mockContainer.innerHTML;

    assert.ok(html.includes('data-tab="tuning"'), 'must contain Performance & Tuning tab button');
    assert.ok(html.includes('id="tab-pane-tuning"'), 'must contain tab-pane-tuning pane');
    assert.ok(html.includes('Performance Diagnostics & Bottleneck Radar'), 'must render bottleneck radar header');
    assert.ok(html.includes('id="btn-apply-smart-optimizations"'), 'must render 1-click smart optimization button');
    assert.ok(html.includes('id="btn-save-perf-profile"'), 'must render save profile button');
    assert.ok(html.includes('id="perf-gpu-pref-select"'), 'must render Windows GPU adapter selector');
    assert.ok(html.includes('id="perf-check-fso"'), 'must render Fullscreen Optimizations bypass checkbox');
    assert.ok(html.includes('id="btn-inspect-game-gfx"'), 'must render engine & graphics DLL inspect button');
    assert.ok(html.includes('FPS & Frametime Stability Analyzer'), 'must render frametime analyzer section');
  });

  it('should render dedicated GPU Optimizer menu, emit engine-aware flags, and toggle low-GPU gaming mode', async () => {
    const mockContainer = {
      innerHTML: '',
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {}
    };
    const mockBody = { className: '' };
    const mockDocEl = { style: {} };
    global.document = {
      body: mockBody,
      documentElement: mockDocEl,
      getElementById: (id) => (id === 'opt-test-container' ? mockContainer : null),
      querySelector: () => null,
      querySelectorAll: () => []
    };

    const ueGame = new Game({
      id: 'game_ue_vulkan',
      title: 'Black Myth Wukong',
      folderPath: 'D:\\Games\\Black Myth Wukong',
      executablePath: 'D:\\Games\\Black Myth Wukong\\b1\\Binaries\\Win64\\b1-Win64-Shipping.exe',
      performanceProfile: {
        renderer: 'vulkan_dxvk',
        enableDxvkAsync: true,
        shaderCacheBoost: true,
        gpuPreference: 'high_performance',
        disableFullscreenOptimizations: true,
        highDpiAware: true,
        detectedEngine: 'Unreal Engine'
      }
    });
    await storageService.saveGame(ueGame);

    const launchParams = performanceService.buildLaunchParameters(ueGame);
    assert.equal(launchParams.extraArgs, '-vulkan', 'Unreal Engine should receive -vulkan instead of -force-vulkan');
    assert.equal(launchParams.gpuPreference, 'high_performance');
    assert.equal(launchParams.disableFullscreenOptimizations, true);
    assert.equal(launchParams.envVars['__GL_SHADER_DISK_CACHE'], '1');

    themeService.init({ themeMode: 'dark', gpuAcceleration: true });
    themeService.setGamingLowGpuMode(true);
    assert.ok(mockBody.className.includes('gpu-accel-off'));
    assert.ok(mockBody.className.includes('gaming-low-gpu'));
    themeService.setGamingLowGpuMode(false);
    assert.equal(mockBody.className.includes('gaming-low-gpu'), false);

    const optView = new OptimizerViewComponent({ containerId: 'opt-test-container' });
    optView.render();
    assert.ok(mockContainer.innerHTML.includes('GPU &amp; Hardware Optimizer'));
    assert.ok(mockContainer.innerHTML.includes('id="btn-opt-all-games"'));
    assert.ok(mockContainer.innerHTML.includes('id="btn-opt-reset-all"'));
    assert.ok(mockContainer.innerHTML.includes('id="opt-global-dgpu"'));
    assert.ok(mockContainer.innerHTML.includes('btn-reset-game-gpu'));
    assert.ok(mockContainer.innerHTML.includes('Black Myth Wukong'));

    let resetCalledExe = null;
    const prevWin = globalThis.window;
    globalThis.window = {
      VaporNative: {
        resetWindowsGpuProfile: async (exe) => {
          resetCalledExe = exe;
          return { gpuPreference: 'default', disableFullscreenOptimizations: false, highDpiAware: false };
        }
      }
    };
    try {
      const reverted = await performanceService.resetHardwareAccelerationProfile(ueGame);
      assert.equal(resetCalledExe, ueGame.executablePath);
      assert.equal(reverted.gpuPreference, 'default');
      assert.equal(reverted.disableFullscreenOptimizations, false);
    } finally {
      globalThis.window = prevWin;
    }
  });
});
