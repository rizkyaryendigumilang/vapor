/**
 * Vapor UI - Hardware Acceleration & Cracked-Game Optimizer Menu
 * Centralizes discrete GPU forcing (DirectX UserGpuPreferences), FSO/DPI bypass,
 * engine/DLL inspection, and launcher background GPU/RAM trimming.
 */

import { storageService } from '../services/storage.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../services/performance.js';
import { themeService } from '../services/theme.js';
import { i18n } from '../services/i18n.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class OptimizerViewComponent {
  constructor({ containerId, onOpenGameTuning, showToast }) {
    this.container = document.getElementById(containerId);
    this.onOpenGameTuning = onOpenGameTuning;
    this.showToast = showToast || (() => {});
    this.gfxByGameId = new Map();
  }

  async inspectLibraryGraphics() {
    const games = storageService.getAllGames();
    for (const game of games) {
      if (!game?.id || !game.executablePath) continue;
      const info = await performanceService.inspectGameGraphics(game);
      this.gfxByGameId.set(game.id, info);
      if (info.engine && game.performanceProfile?.detectedEngine !== info.engine) {
        await performanceService.saveGameProfile(game.id, { detectedEngine: info.engine });
      }
    }
    this.render();
  }

  render() {
    const host = this.container || document.getElementById('main-content');
    if (!host) return;

    const specs = performanceService.hardwareSpecs || FALLBACK_HARDWARE_SPECS;
    const settings = storageService.getSettings();
    const hw = settings.hardwareAccelOptimizer || {};
    const games = storageService.getAllGames();

    const gpuVendor = escapeHtml(specs.gpu?.vendor || 'GPU');
    const gpuName = escapeHtml(specs.gpu?.name || 'Desktop Graphics Adapter');
    const vramGb = Math.max(1, Math.round((specs.gpu?.vramMb || 4096) / 1024));

    host.innerHTML = `
      <section class="win11-page-container" aria-label="GPU and Hardware Acceleration Optimizer">
        <header class="win11-page-header">
          <div>
            <h1 class="win11-page-title">${escapeHtml(i18n.t('opt_title'))}</h1>
            <p class="win11-page-subtitle">${escapeHtml(i18n.t('opt_subtitle'))}</p>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="win11-btn-standard" id="btn-opt-scan-engines">${escapeHtml(i18n.t('opt_btn_scan'))}</button>
            <button type="button" class="win11-btn-standard" id="btn-opt-reset-all">${escapeHtml(i18n.t('opt_btn_reset_all'))}</button>
            <button type="button" class="win11-btn-primary" id="btn-opt-all-games">${escapeHtml(i18n.t('opt_btn_optimize_all'))}</button>
          </div>
        </header>

        <!-- Host Hardware & Launcher Overhead Controls -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; margin-bottom: 18px;">
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">${escapeHtml(i18n.t('opt_card_gpu'))}</h3>
            <div class="win11-info-row">
              <span class="win11-info-label">${escapeHtml(i18n.t('opt_label_primary_gpu'))}</span>
              <span class="win11-info-val">${gpuName}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">${escapeHtml(i18n.t('opt_label_vram_driver'))}</span>
              <span class="win11-info-val">${vramGb} GB &bull; ${gpuVendor} &bull; ${escapeHtml(specs.gpu?.driverVersion || 'Standard')}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">${escapeHtml(i18n.t('opt_label_cpu'))}</span>
              <span class="win11-info-val">${specs.cpu?.physicalCores || 8} Cores (${specs.cpu?.isHybrid ? 'Hybrid P+E' : 'Homogeneous'})</span>
            </div>
            <div style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="win11-btn-standard" id="btn-trim-launcher-now">${escapeHtml(i18n.t('opt_btn_trim_ram'))}</button>
            </div>
          </div>

          <div class="win11-panel-card">
            <h3 class="win11-panel-title">${escapeHtml(i18n.t('opt_card_defaults'))}</h3>
            <div style="display: flex; flex-direction: column; gap: 9px; font-size: 12.5px; color: var(--win11-text-secondary);">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="checkbox" id="opt-global-dgpu" ${hw.preferDiscreteGpu !== false ? 'checked' : ''} />
                <span>${escapeHtml(i18n.t('opt_toggle_dgpu'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="checkbox" id="opt-global-fso" ${hw.disableFullscreenOptimizations !== false ? 'checked' : ''} />
                <span>${escapeHtml(i18n.t('opt_toggle_fso'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="checkbox" id="opt-global-lowgpu" ${hw.reduceLauncherCompositingOnPlay !== false ? 'checked' : ''} />
                <span>${escapeHtml(i18n.t('opt_toggle_lowgpu'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="checkbox" id="opt-global-trim" ${hw.trimLauncherOnLaunch !== false ? 'checked' : ''} />
                <span>${escapeHtml(i18n.t('opt_toggle_trim'))}</span>
              </label>
            </div>
          </div>
        </div>

        <!-- Per-Game Acceleration Matrix -->
        <div class="win11-panel-card">
          <h3 class="win11-panel-title">${escapeHtml(i18n.t('opt_matrix_title'))} (${games.length})</h3>
          ${games.length === 0 ? `
            <div style="font-size: 12.5px; color: var(--win11-text-tertiary); padding: 14px 0;">
              ${escapeHtml(i18n.t('opt_empty_library'))}
            </div>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${games.map(g => {
                const prof = performanceService.getGameProfile(g);
                const gfx = this.gfxByGameId.get(g.id);
                const engine = escapeHtml(gfx?.engine || prof.detectedEngine || 'Not scanned');
                const gpuMode = (gfx?.gpuPreference || prof.gpuPreference || 'default');
                const isHighPerf = gpuMode === 'high_performance';
                const fsoOff = Boolean(gfx?.disableFullscreenOptimizations ?? prof.disableFullscreenOptimizations);
                const tags = [
                  gfx?.hasDxvkDlls ? 'DXVK DLL' : '',
                  gfx?.hasWrappers && !gfx?.hasDxvkDlls ? 'Wrapper/Hook DLL' : '',
                  gfx?.hasVulkan ? 'Vulkan' : '',
                  gfx?.hasDlss ? 'DLSS' : '',
                  gfx?.hasFsr ? 'FSR' : '',
                  gfx?.targetBinaryCount > 1 ? `+${gfx.targetBinaryCount - 1} Target EXE` : ''
                ].filter(Boolean).join(' • ');

                return `
                  <div class="win11-dir-card" style="padding: 10px 14px; align-items: center;">
                    <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
                      <img class="win11-list-cover" src="${safeUrl(g.coverUrl, '/icons/fluent_logo.png')}" data-fallback="/icons/fluent_logo.png" alt="${escapeHtml(g.title)}" />
                      <div style="min-width: 0;">
                        <div style="font-size: 13px; font-weight: 700; color: var(--win11-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(g.title)}</div>
                        <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">
                          Engine: <strong>${engine}</strong> &bull; GPU: <strong style="color: ${isHighPerf ? '#54b054' : 'var(--win11-text-primary)'};">${isHighPerf ? 'High-Perf dGPU' : escapeHtml(gpuMode)}</strong> &bull; FSO Bypass: <strong>${fsoOff ? 'On' : 'Off'}</strong>${tags ? ` &bull; ${escapeHtml(tags)}` : ''}
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; gap: 8px; flex-shrink: 0;">
                      <button type="button" class="win11-btn-standard btn-open-game-tuning" data-id="${escapeHtml(g.id)}">${escapeHtml(i18n.t('opt_btn_tuning_hub'))}</button>
                      <button type="button" class="win11-btn-standard btn-reset-game-gpu" data-id="${escapeHtml(g.id)}">${escapeHtml(i18n.t('opt_btn_reset_gpu'))}</button>
                      <button type="button" class="win11-btn-primary btn-opt-game-gpu" data-id="${escapeHtml(g.id)}">${escapeHtml(i18n.t('opt_btn_optimize_gpu'))}</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      </section>
    `;

    this.bindEvents(host);
  }

  bindEvents(host) {
    document.getElementById('btn-opt-scan-engines')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = i18n.t('opt_scanning');
      try {
        await this.inspectLibraryGraphics();
        this.showToast('Engine Inspection Complete', 'Detected engines, graphics DLLs, and GPU registry flags.');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('btn-opt-all-games')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = i18n.t('opt_optimizing');
      try {
        const games = storageService.getAllGames();
        for (const g of games) {
          await performanceService.applySmartOptimizations(g);
        }
        await this.inspectLibraryGraphics();
        this.showToast('All Games Optimized', `Applied discrete GPU, FSO bypass, shader cache, and CPU tuning to ${games.length} game(s).`);
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('btn-opt-reset-all')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = i18n.t('opt_resetting');
      try {
        const games = storageService.getAllGames();
        for (const g of games) {
          await performanceService.resetHardwareAccelerationProfile(g);
        }
        await this.inspectLibraryGraphics();
        this.showToast('GPU Flags Reset', `Cleared Windows GPU and AppCompat tweaks for ${games.length} game(s).`);
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('btn-trim-launcher-now')?.addEventListener('click', async () => {
      themeService.setGamingLowGpuMode(storageService.getSettings()?.hardwareAccelOptimizer?.reduceLauncherCompositingOnPlay !== false);
      const res = await performanceService.trimLauncherResources();
      if (res.trimmed) {
        this.showToast('Launcher Trimmed', `Working set reduced from ${res.beforeMb} MB to ${res.afterMb} MB.`);
      } else {
        this.showToast('Launcher Resource Trim', 'Memory trim completed (OS managed).');
      }
    });

    const toggleMap = [
      ['opt-global-dgpu', 'preferDiscreteGpu'],
      ['opt-global-fso', 'disableFullscreenOptimizations'],
      ['opt-global-lowgpu', 'reduceLauncherCompositingOnPlay'],
      ['opt-global-trim', 'trimLauncherOnLaunch']
    ];
    for (const [id, key] of toggleMap) {
      document.getElementById(id)?.addEventListener('change', async (e) => {
        const cur = storageService.getSettings()?.hardwareAccelOptimizer || {};
        await storageService.saveSettings({
          hardwareAccelOptimizer: { ...cur, [key]: Boolean(e.target.checked) }
        });
      });
    }

    host.querySelectorAll('.btn-opt-game-gpu').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const targetBtn = e.currentTarget;
        const game = storageService.getGameById(targetBtn.dataset.id);
        if (!game) return;
        targetBtn.disabled = true;
        try {
          await performanceService.applySmartOptimizations(game);
          const info = await performanceService.inspectGameGraphics(game);
          this.gfxByGameId.set(game.id, info);
          this.showToast('GPU Optimized', `${game.title} configured for High-Performance GPU & low-latency rendering.`);
          this.render();
        } finally {
          targetBtn.disabled = false;
        }
      });
    });

    host.querySelectorAll('.btn-reset-game-gpu').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const targetBtn = e.currentTarget;
        const game = storageService.getGameById(targetBtn.dataset.id);
        if (!game) return;
        targetBtn.disabled = true;
        try {
          await performanceService.resetHardwareAccelerationProfile(game);
          const info = await performanceService.inspectGameGraphics(game);
          this.gfxByGameId.set(game.id, info);
          this.showToast('GPU Profile Reset', `${game.title} reverted to system default GPU & AppCompat settings.`);
          this.render();
        } finally {
          targetBtn.disabled = false;
        }
      });
    });

    host.querySelectorAll('.btn-open-game-tuning').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const game = storageService.getGameById(e.currentTarget.dataset.id);
        if (game) this.onOpenGameTuning?.(game);
      });
    });
  }
}
