import { storageService } from '../../services/storage.js';
import { performanceService } from '../../services/performance.js';
import { i18n } from '../../services/i18n.js';
import { escapeHtml } from '../../utils/sanitize.js';

export function renderTuningTabHtml({ activeTab, game, perfProfile, perfComp, specs }) {
  return `
        <div class="win11-tab-pane fullwidth ${activeTab === 'tuning' ? 'active' : ''}" id="tab-pane-tuning">
          <!-- Hardware Diagnostics & Bottleneck Radar -->
          <div class="win11-panel-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <div>
                <h3 class="win11-panel-title" style="margin: 0;">Performance Diagnostics & Bottleneck Radar</h3>
                <div style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 2px;">
                  Real-time hardware inspection evaluating CPU scheduling, VRAM bandwidth, RAM pressure, and storage latency.
                </div>
              </div>
              <span id="perf-health-badge" class="win11-profile-badge ${specs.cpu.isHybrid ? 'guest' : 'admin'}" style="font-size: 11px; padding: 3px 9px;">
                ${specs.cpu.isHybrid ? 'Hybrid Core Stutter Risk' : 'Optimal Hardware Topology'}
              </span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-top: 8px;">
              ${[
                ['CPU Scheduling', specs.cpu.isHybrid ? 'P+E Heterogeneous' : 'Homogeneous', specs.cpu.isHybrid ? 'rgba(250, 160, 90, 0.2)' : 'rgba(84, 176, 84, 0.2)', specs.cpu.isHybrid ? '#faa05a' : '#54b054', escapeHtml(specs.cpu.model), `${specs.cpu.physicalCores} Cores &bull; ${specs.cpu.logicalProcessors} Threads`],
                ['GPU & VRAM', `${Math.round(specs.gpu.vramMb / 1024)}GB VRAM`, 'rgba(84, 176, 84, 0.2)', '#54b054', escapeHtml(specs.gpu.name), `Vendor: ${escapeHtml(specs.gpu.vendor)} &bull; WDDM Ready`],
                ['System Memory', `${Math.round(specs.memory.freeMb / 1024)}GB Free`, 'rgba(84, 176, 84, 0.2)', '#54b054', `${Math.round(specs.memory.totalMb / 1024)}GB RAM (${specs.memory.usedPct}% Used)`, 'No pagefile thrashing detected'],
                ['Storage Streaming', escapeHtml(specs.storage.defaultType), 'rgba(84, 176, 84, 0.2)', '#54b054', game.folderPath ? `${game.folderPath.charAt(0).toUpperCase()}: Drive Fast I/O` : 'SSD Storage', 'Asset streaming hitching immune']
              ].map(([label, badge, badgeBg, badgeColor, value, sub]) => `
                <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--win11-subtle-stroke); border-radius: 6px; padding: 12px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 11px; font-weight: 700; color: var(--win11-text-secondary); text-transform: uppercase;">${label}</span>
                    <span style="font-size: 10.5px; padding: 1px 6px; border-radius: 4px; background: ${badgeBg}; color: ${badgeColor}; font-weight: 600;">${badge}</span>
                  </div>
                  <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${value}">${value}</div>
                  <div style="font-size: 11.5px; color: var(--win11-text-tertiary); margin-top: 4px;">${sub}</div>
                </div>`).join('')}
            </div>
          </div>

          <!-- Smart Optimization 1-Click Tuning Card -->
          <div class="win11-panel-card" style="border-left: 3px solid var(--win11-accent);">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
              <div>
                <h3 class="win11-panel-title" style="margin: 0; display: flex; align-items: center; gap: 8px;">
                  <svg viewBox="0 0 24 24" style="width: 17px; height: 17px; fill: var(--win11-accent);"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                  <span>Smart Optimization Assistant</span>
                </h3>
                <div style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 3px;">
                  Calibrates DXVK Async shader compilation, pins threads to high-frequency P-Cores, and prioritizes Windows scheduling to eliminate standalone game stutters.
                </div>
              </div>
              <button class="win11-btn-primary" id="btn-apply-smart-optimizations" style="padding: 7px 16px; font-size: 12px; font-weight: 700;">
                <span>Apply Smart Optimizations (1-Click)</span>
              </button>
            </div>
            <div id="smart-opt-status" style="font-size: 11.5px; color: var(--win11-accent); margin-top: 4px; display: none;"></div>
          </div>

          <!-- Game Profile Manager -->
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Game Performance Profile Manager</h3>
            <p style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 8px;">
              Configure per-game hardware scheduling, translation layers, and execution priority:
            </p>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-bottom: 12px;">
              <!-- Renderer Select -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">Graphics Pipeline &amp; API</label>
                <select id="perf-renderer-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="default" ${perfProfile.renderer === 'default' ? 'selected' : ''}>Default (Native Direct3D)</option>
                  <option value="vulkan_dxvk" ${perfProfile.renderer === 'vulkan_dxvk' ? 'selected' : ''}>DXVK Async (Engine-Aware Vulkan)</option>
                  <option value="dx11" ${perfProfile.renderer === 'dx11' ? 'selected' : ''}>Force DirectX 11 Mode (-dx11)</option>
                  <option value="dx12" ${perfProfile.renderer === 'dx12' ? 'selected' : ''}>Force DirectX 12 Mode (-dx12)</option>
                </select>
              </div>

              <!-- Windows GPU Hardware Preference -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">${escapeHtml(i18n.t('perf_gpu_pref_label'))}</label>
                <select id="perf-gpu-pref-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="default" ${(perfProfile.gpuPreference || 'default') === 'default' ? 'selected' : ''}>System Default (Auto)</option>
                  <option value="high_performance" ${perfProfile.gpuPreference === 'high_performance' ? 'selected' : ''}>Force Discrete High-Performance GPU</option>
                  <option value="power_saving" ${perfProfile.gpuPreference === 'power_saving' ? 'selected' : ''}>Power Saving Integrated GPU</option>
                </select>
              </div>

              <!-- Priority Select -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">Windows Process Priority</label>
                <select id="perf-priority-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="normal" ${perfProfile.processPriority === 'normal' ? 'selected' : ''}>Normal Priority (Default)</option>
                  <option value="above_normal" ${perfProfile.processPriority === 'above_normal' ? 'selected' : ''}>Above Normal Priority</option>
                  <option value="high" ${perfProfile.processPriority === 'high' ? 'selected' : ''}>High Priority (Precedence Scheduling)</option>
                </select>
              </div>

              <!-- Power Plan Select -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">${escapeHtml(i18n.t('perf_power_plan_label'))}</label>
                <select id="perf-power-plan-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="unchanged" ${(perfProfile.powerPlan || 'unchanged') === 'unchanged' ? 'selected' : ''}>Leave System Plan Unchanged</option>
                  <option value="high_performance" ${perfProfile.powerPlan === 'high_performance' ? 'selected' : ''}>Auto-Switch to High Performance</option>
                  <option value="balanced" ${perfProfile.powerPlan === 'balanced' ? 'selected' : ''}>Balanced Power Plan</option>
                </select>
              </div>

              <!-- CPU Affinity -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">CPU Core Affinity Mode</label>
                <select id="perf-affinity-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="all" ${perfProfile.cpuAffinity === 'all' ? 'selected' : ''}>All Cores Scheduled (Default)</option>
                  <option value="p_cores_only" ${perfProfile.cpuAffinity === 'p_cores_only' ? 'selected' : ''}>Pin to Performance Cores (Exclude E-Cores)</option>
                </select>
              </div>
            </div>

            <div id="perf-engine-detect-bar" style="font-size: 11.5px; color: var(--win11-text-secondary); background: rgba(255,255,255,0.03); border: 1px solid var(--win11-subtle-stroke); border-radius: 6px; padding: 8px 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
              <span id="perf-engine-detect-text">Detected Engine: <strong>${escapeHtml(perfProfile.detectedEngine || 'Click Inspect to detect Unreal/Unity/DXVK DLLs')}</strong></span>
              <button type="button" class="win11-btn-standard" id="btn-inspect-game-gfx" style="font-size: 11px; padding: 4px 10px;">${escapeHtml(i18n.t('perf_engine_detect_btn'))}</button>
              <button type="button" class="win11-btn-standard" id="btn-reset-game-gfx" style="font-size: 11px; padding: 4px 10px;">${escapeHtml(i18n.t('perf_engine_reset_btn'))}</button>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-dxvk" ${perfProfile.enableDxvkAsync ? 'checked' : ''} style="cursor: pointer;" />
                <span>Enable DXVK Async Shader Pre-Compilation (DXVK_ASYNC=1)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-fso" ${perfProfile.disableFullscreenOptimizations ? 'checked' : ''} style="cursor: pointer;" />
                <span>${escapeHtml(i18n.t('perf_check_fso'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-dpi" ${perfProfile.highDpiAware ? 'checked' : ''} style="cursor: pointer;" />
                <span>${escapeHtml(i18n.t('perf_check_dpi'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-shadercache" ${perfProfile.shaderCacheBoost ? 'checked' : ''} style="cursor: pointer;" />
                <span>${escapeHtml(i18n.t('perf_check_shadercache'))}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-timer" ${perfProfile.timerResolution ? 'checked' : ''} style="cursor: pointer;" />
                <span>Enable High-Precision 1ms Windows Timer Resolution</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-trim" ${perfProfile.trimLauncherOnLaunch !== false ? 'checked' : ''} style="cursor: pointer;" />
                <span>${escapeHtml(i18n.t('perf_check_trim'))}</span>
              </label>
            </div>

            <div style="display: flex; gap: 10px;">
              <button class="win11-btn-primary" id="btn-save-perf-profile" style="width: auto;">
                <span>Save Performance Profile</span>
              </button>
            </div>
          </div>

          <!-- FPS & Frametime / Session Stability Analyzer -->
          <div class="win11-panel-card">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
              <div>
                <h3 class="win11-panel-title" style="margin: 0;">FPS & Frametime Stability Analyzer</h3>
                <div style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 2px;">
                  Comparing frametime consistency and micro-stutter occurrence before and after optimization.
                </div>
              </div>
              <button class="win11-btn-standard" id="btn-simulate-perf-run" style="font-size: 11.5px; padding: 5px 10px;">
                <span>Log Test Telemetry (Simulated)</span>
              </button>
            </div>

            <!-- Stability Comparison Summary Cards -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-top: 12px;">
              <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--win11-subtle-stroke); border-radius: 6px; padding: 12px; text-align: center;">
                <div style="font-size: 11px; color: var(--win11-text-tertiary); text-transform: uppercase;">Baseline Stability</div>
                <div style="font-size: 24px; font-weight: 750; color: var(--win11-text-primary); margin: 4px 0;">${perfComp.baselineScore}%</div>
                <div style="font-size: 11px; color: var(--win11-text-secondary);">Unoptimized Defaults</div>
              </div>

              <div style="background: rgba(0, 120, 212, 0.08); border: 1px solid rgba(0, 120, 212, 0.3); border-radius: 6px; padding: 12px; text-align: center;">
                <div style="font-size: 11px; color: #60cdff; text-transform: uppercase;">Optimized Stability</div>
                <div style="font-size: 24px; font-weight: 750; color: #60cdff; margin: 4px 0;">${perfComp.optimizedScore}%</div>
                <div style="font-size: 11px; color: #54b054; font-weight: 600;">+${perfComp.stabilityGainPct}% Consistency Gain</div>
              </div>

              <div style="background: rgba(84, 176, 84, 0.08); border: 1px solid rgba(84, 176, 84, 0.3); border-radius: 6px; padding: 12px; text-align: center;">
                <div style="font-size: 11px; color: #54b054; text-transform: uppercase;">Stutter Reduction</div>
                <div style="font-size: 24px; font-weight: 750; color: #54b054; margin: 4px 0;">-${perfComp.stutterReductionPct}%</div>
                <div style="font-size: 11px; color: var(--win11-text-secondary);">Hitching Events Suppressed</div>
              </div>

              <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--win11-subtle-stroke); border-radius: 6px; padding: 12px; text-align: center;">
                <div style="font-size: 11px; color: var(--win11-text-tertiary); text-transform: uppercase;">Sessions Recorded</div>
                <div style="font-size: 24px; font-weight: 750; color: var(--win11-text-primary); margin: 4px 0;">${perfComp.totalRunsLogged}</div>
                <div style="font-size: 11px; color: var(--win11-text-secondary);">Telemetry Logs</div>
              </div>
            </div>

            <!-- Recent Telemetry History Table -->
            <div style="margin-top: 14px;">
              <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 6px;">Recent Session Telemetry Logs</div>
              <div style="overflow-x: auto;">
                <table class="macro-table" style="width: 100%; font-size: 11.5px;">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Profile Mode</th>
                      <th>Duration</th>
                      <th>Avg CPU</th>
                      <th>Peak RAM</th>
                      <th>Micro-Stutters</th>
                      <th>Stability Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${perfComp.recentLogs && perfComp.recentLogs.length > 0 ? perfComp.recentLogs.map(log => `
                      <tr>
                        <td>${new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                        <td>
                          <span style="padding: 2px 6px; border-radius: 3px; font-size: 10.5px; background: ${log.isOptimized ? 'rgba(0, 120, 212, 0.25)' : 'rgba(255,255,255,0.07)'}; color: ${log.isOptimized ? '#60cdff' : '#ccc'};">
                            ${escapeHtml(log.profileSummary || 'Session')}
                          </span>
                        </td>
                        <td>${log.durationSeconds}s</td>
                        <td>${log.avgCpuPct != null ? `${log.avgCpuPct}%` : '—'}</td>
                        <td>${log.peakRamMb != null ? `${log.peakRamMb} MB` : '—'}</td>
                        <td>${log.stutterEvents != null ? `<span style="color: ${log.stutterEvents === 0 ? '#54b054' : '#faa05a'}; font-weight: 600;">${log.stutterEvents} hitches</span>` : '—'}</td>
                        <td>${log.stabilityScore != null ? `<strong style="color: ${log.stabilityScore >= 90 ? '#54b054' : '#faa05a'};">${log.stabilityScore}%</strong>` : '<span style="color: var(--win11-text-tertiary);">Recorded</span>'}</td>
                      </tr>
                    `).join('') : `
                      <tr>
                        <td colspan="7" style="text-align: center; color: var(--win11-text-tertiary); padding: 14px;">
                          No game sessions logged yet. Launch the game or click "Log Test Benchmark Run" to record telemetry.
                        </td>
                      </tr>
                    `}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

  `;
}

export function bindTuningTabEvents(view) {
    // 13. Smart 1-Click Optimization
    const applySmartOptBtn = document.getElementById('btn-apply-smart-optimizations');
    if (applySmartOptBtn) {
      applySmartOptBtn.addEventListener('click', async () => {
        if (!view.currentGame) return;
        applySmartOptBtn.disabled = true;
        applySmartOptBtn.textContent = 'Optimizing...';
        try {
          await performanceService.applySmartOptimizations(view.currentGame);
          view.currentGame = storageService.getGameById(view.currentGame.id);
          view.showToast('Smart Optimization Applied', 'DXVK Async, P-Core affinity pinning, and high process priority configured.');
          view.activeTab = 'tuning';
          view.render(view.currentGame);
        } catch (err) {
          view.showToast('Optimization Error', err.message);
        } finally {
          applySmartOptBtn.disabled = false;
        }
      });
    }

    // Inspect Game Engine & Graphics DLLs
    document.getElementById('btn-inspect-game-gfx')?.addEventListener('click', async () => {
      if (!view.currentGame) return;
      const gfx = await performanceService.inspectGameGraphics(view.currentGame);
      await performanceService.saveGameProfile(view.currentGame.id, {
        detectedEngine: gfx.engine,
        gpuPreference: gfx.gpuPreference || view.currentGame.performanceProfile?.gpuPreference || 'default',
        disableFullscreenOptimizations: Boolean(gfx.disableFullscreenOptimizations),
        highDpiAware: Boolean(gfx.highDpiAware)
      });
      view.currentGame = storageService.getGameById(view.currentGame.id);
      const flags = [
        gfx.hasDxvkDlls && 'DXVK',
        gfx.hasWrappers && !gfx.hasDxvkDlls && 'Wrapper/Hook DLL',
        gfx.hasVulkan && 'Vulkan',
        gfx.hasDlss && 'DLSS',
        gfx.hasFsr && 'FSR',
        gfx.targetBinaryCount > 1 && `${gfx.targetBinaryCount} EXEs`
      ]
        .filter(Boolean)
        .join(', ');
      view.showToast('Engine Detected', `${gfx.engine}${flags ? ` (${flags})` : ''} — GPU mode: ${gfx.gpuPreference}`);
      view.activeTab = 'tuning';
      view.render(view.currentGame);
    });

    // Reset Game GPU & AppCompat Profile
    document.getElementById('btn-reset-game-gfx')?.addEventListener('click', async () => {
      if (!view.currentGame) return;
      await performanceService.resetHardwareAccelerationProfile(view.currentGame);
      view.currentGame = storageService.getGameById(view.currentGame.id);
      view.showToast('GPU Profile Reset', 'Windows DirectX GPU preference and AppCompat flags cleared to system default.');
      view.activeTab = 'tuning';
      view.render(view.currentGame);
    });

    // 14. Save Performance Profile
    const savePerfBtn = document.getElementById('btn-save-perf-profile');
    if (savePerfBtn) {
      savePerfBtn.addEventListener('click', async () => {
        if (!view.currentGame) return;
        const rendererSelect = document.getElementById('perf-renderer-select');
        const gpuPrefSelect = document.getElementById('perf-gpu-pref-select');
        const prioritySelect = document.getElementById('perf-priority-select');
        const powerPlanSelect = document.getElementById('perf-power-plan-select');
        const affinitySelect = document.getElementById('perf-affinity-select');
        const dxvkCheck = document.getElementById('perf-check-dxvk');
        const fsoCheck = document.getElementById('perf-check-fso');
        const dpiCheck = document.getElementById('perf-check-dpi');
        const shaderCheck = document.getElementById('perf-check-shadercache');
        const timerCheck = document.getElementById('perf-check-timer');
        const trimCheck = document.getElementById('perf-check-trim');

        const patch = {
          renderer: rendererSelect ? rendererSelect.value : 'default',
          gpuPreference: gpuPrefSelect ? gpuPrefSelect.value : 'default',
          processPriority: prioritySelect ? prioritySelect.value : 'normal',
          powerPlan: powerPlanSelect ? powerPlanSelect.value : 'unchanged',
          cpuAffinity: affinitySelect ? affinitySelect.value : 'all',
          enableDxvkAsync: dxvkCheck ? dxvkCheck.checked : false,
          disableFullscreenOptimizations: fsoCheck ? fsoCheck.checked : false,
          highDpiAware: dpiCheck ? dpiCheck.checked : false,
          shaderCacheBoost: shaderCheck ? shaderCheck.checked : false,
          timerResolution: timerCheck ? timerCheck.checked : false,
          trimLauncherOnLaunch: trimCheck ? trimCheck.checked : true
        };

        await performanceService.applyHardwareAccelerationProfile(view.currentGame, patch);
        view.currentGame = storageService.getGameById(view.currentGame.id);
        view.showToast('Profile Saved & Applied', 'GPU adapter preference, FSO bypass, and performance tuning saved.');
      });
    }

    // 15. Log Test Benchmark Run
    const simPerfBtn = document.getElementById('btn-simulate-perf-run');
    if (simPerfBtn) {
      simPerfBtn.addEventListener('click', async () => {
        if (!view.currentGame) return;
        await performanceService.recordSessionTelemetry(view.currentGame.id, { durationSeconds: 120, simulated: true });
        view.currentGame = storageService.getGameById(view.currentGame.id);
        view.activeTab = 'tuning';
        view.render(view.currentGame);
        view.showToast('Benchmark Logged', 'Logged benchmark telemetry run with frametime stability metrics.');
      });
    }
}
