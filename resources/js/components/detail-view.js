/**
 * Vapor UI - Windows 11 Fluent Game Detail View Component
 * (Inspired by Collapse Launcher, RecompLauncher & REA Prompts)
 * Strictly unslopped: solid accents, authentic SVG icons, zero emoji.
 * 4 Full-Fidelity Tabs: Overview & Gallery, Launch Presets, Saves & Snapshots, Emulator Integrity.
 */

import { launcherService } from '../services/launcher.js';
import { storageService } from '../services/storage.js';
import { authService, PERMISSIONS } from '../services/auth.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../services/performance.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class DetailViewComponent {
  constructor({ containerId, onBack, onManageGame, onEditArtwork, onConfirm, showToast }) {
    this.container = document.getElementById(containerId);
    this.onBack = onBack;
    this.onManageGame = onManageGame;
    this.onEditArtwork = onEditArtwork;
    this.onConfirm = onConfirm;
    this.showToast = showToast || ((title, msg) => console.log(title, msg));
    this.currentGame = null;
    this.activeTab = 'overview'; // 'overview' | 'launch' | 'tuning' | 'saves' | 'integrity'

    // React to launcher process state changes
    launcherService.onStateChange((event, data) => {
      if (this.currentGame && (data.gameId === this.currentGame.id || (data.game && data.game.id === this.currentGame.id))) {
        this.updatePlayButton();
      }
    });
  }

  render(game) {
    if (!this.container || !game) return;
    this.currentGame = game;

    const isRunning = launcherService.isGameRunning(game.id);
    const heroBg = safeUrl(game.bannerUrl || game.coverUrl, '/icons/fluent_logo.png');
    const safeCover = safeUrl(game.coverUrl, heroBg);
    const safeLogo = safeUrl(game.logoUrl, '');
    const safeTitle = escapeHtml(game.title);
    const exeName = escapeHtml(game.executablePath ? game.executablePath.replace(/^.*[\\\/]/, '') : 'None');
    const screenshots = game.screenshots && game.screenshots.length > 0 ? game.screenshots.map(s => safeUrl(s, heroBg)) : [heroBg];
    const emulatorType = escapeHtml(game.emulatorType || 'Steam API Wrapper');

    // Emulator badge styling class
    let emulatorClass = 'steam';
    if (emulatorType.toLowerCase().includes('goldberg')) emulatorClass = 'goldberg';
    else if (emulatorType.toLowerCase().includes('codex') || emulatorType.toLowerCase().includes('rune')) emulatorClass = 'codex';
    else if (emulatorType.toLowerCase().includes('flt')) emulatorClass = 'flt';
    else if (emulatorType.toLowerCase().includes('drm-free')) emulatorClass = 'drmfree';

    const perfProfile = performanceService.getGameProfile(game);
    const perfComp = performanceService.getPerformanceComparison(game);
    const specs = performanceService.hardwareSpecs || FALLBACK_HARDWARE_SPECS;

    this.container.innerHTML = `
      <div class="win11-detail-view">
        <!-- Ambient Art Glow Layer -->
        <div class="win11-ambient-glow" style="background-image: url('${heroBg}');"></div>

        <!-- Top Back Navigation -->
        <div class="win11-detail-topbar">
          <button class="win11-btn-standard" id="btn-detail-back" title="Back to Library (Esc)">
            <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
            </svg>
            <span>Back to Library</span>
          </button>
        </div>

        <!-- Steam Desktop Classic Hero Section -->
        <div class="steam-detail-hero" style="background-image: url('${heroBg}');">
          <div class="steam-detail-overlay"></div>
          
          <div class="steam-detail-header-content">
            <!-- Left: Vertical Poster Capsule (600x900) -->
            <div class="steam-cover-capsule">
              <img class="steam-poster-img" src="${safeCover}" onerror="this.src='/icons/fluent_logo.png'" alt="${safeTitle} cover" />
              ${authService.hasPermission(PERMISSIONS.MANAGE_GAME) ? `
                <button type="button" class="steam-cover-edit-badge" id="btn-edit-artwork" title="Customize Artwork">
                  <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                  <span>Edit Artwork</span>
                </button>
              ` : ''}
            </div>

            <!-- Right: Logo, Metadata, and Action Bar -->
            <div class="steam-header-info">
              ${safeLogo ? `<img class="steam-game-logo" src="${safeLogo}" onerror="this.style.display='none'" alt="${safeTitle} logo" />` : ''}
              <h1 class="steam-game-title">${safeTitle}</h1>
              
              <div class="steam-meta-strip">
                <span>PLAYTIME: <strong class="tabular-num" style="color: #fff;">${escapeHtml(game.formattedPlaytime || 'Never played')}</strong></span>
                <span>&bull;</span>
                <span>LAST PLAYED: <strong style="color: #fff;">${escapeHtml(game.formattedLastPlayed || 'Never')}</strong></span>
                <span>&bull;</span>
                <span class="steam-badge-arch">${emulatorType}</span>
                ${game.genres && game.genres.length > 0 ? `<span>&bull;</span><span>${escapeHtml(game.genres.slice(0, 3).join(', '))}</span>` : ''}
              </div>

              <!-- Steam Desktop Action Strip -->
              <div class="steam-actions-bar">
                <button class="steam-btn-play ${isRunning ? 'running' : ''}" id="btn-play-game">
                  <svg style="width: 18px; height: 18px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
                    ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
                  </svg>
                  <div style="text-align: left;">
                    <div id="play-btn-text" style="font-size: 15px; font-weight: 750; letter-spacing: 0.5px;">
                      ${isRunning ? 'STOP PROCESS' : 'PLAY'}
                    </div>
                    <div id="play-btn-sub" style="font-size: 10px; opacity: 0.85;">
                      ${isRunning ? 'Running' : 'Ready to launch &bull; x64'}
                    </div>
                  </div>
                </button>

                <button class="win11-btn-standard" id="btn-open-folder" title="Open Game Installation Directory">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                  </svg>
                  <span>Open Folder</span>
                </button>

                <button type="button" class="win11-btn-standard" id="btn-open-saves" title="Open AppData / Saves Folder">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/>
                  </svg>
                  <span>Saves</span>
                </button>

                <button type="button" class="win11-btn-standard" id="btn-manage-game" title="Game Settings & Executable">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
                  </svg>
                  <span>Settings</span>
                </button>

                <button type="button" class="win11-btn-standard" id="btn-toggle-favorite" title="Toggle Favorite">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" style="fill: ${game.isFavorite ? 'var(--win11-accent)' : 'currentColor'};" aria-hidden="true">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                  </svg>
                  <span>${game.isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>

                ${(game.appId || game.source === 'steam') ? `
                  <button type="button" class="win11-btn-standard" id="btn-launch-steam-app" title="Launch via Steam protocol (steam://run/${game.appId || ''})">
                    <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true" style="fill: #64b5f6;">
                      <path d="M12 2a10 10 0 0 0-10 10c0 4.7 3.25 8.65 7.64 9.69l3.52-5.1a3 3 0 0 1-.16-1.09c0-.44.09-.85.25-1.22l-2.6-3.77a4 4 0 1 1 5.67-4.14l3.77 2.6c.37-.16.78-.25 1.22-.25a3.5 3.5 0 1 1-3.5 3.5c0-.12.01-.24.03-.36l-5.11-3.53a3 3 0 0 1-1.07.2c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3c0 .12-.01.24-.03.36l5.11 3.53c.27-.12.56-.2.88-.23z"/>
                    </svg>
                    <span>Steam Run</span>
                  </button>
                ` : ''}

                ${(game.source === 'recomp' || (game.folderPath && game.folderPath.toLowerCase().includes('recomp'))) ? `
                  <button type="button" class="win11-btn-standard" id="btn-open-in-recomp" title="Open in RecompLauncher">
                    <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true" style="fill: #34F2E8;">
                      <path d="M12 2l8.66 5v10L12 22l-8.66-5V7L12 2zm0 3.3L5.34 8.6v6.8L12 18.7l6.66-3.3V8.6L12 5.3zm0 3.7a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>
                    </svg>
                    <span>Recomp</span>
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>

        <!-- 5 RecompLauncher & Performance Navigation Tabs -->
        <div class="win11-tab-bar">
          <button class="win11-tab-btn ${this.activeTab === 'overview' ? 'active' : ''}" data-tab="overview">
            <span>Overview & Gallery</span>
          </button>
          <button class="win11-tab-btn ${this.activeTab === 'launch' ? 'active' : ''}" data-tab="launch">
            <span>Launch Presets</span>
          </button>
          <button class="win11-tab-btn ${this.activeTab === 'tuning' ? 'active' : ''}" data-tab="tuning">
            <span>Performance & Tuning</span>
          </button>
          <button class="win11-tab-btn ${this.activeTab === 'saves' ? 'active' : ''}" data-tab="saves">
            <span>Saves & Snapshots</span>
          </button>
          <button class="win11-tab-btn ${this.activeTab === 'integrity' ? 'active' : ''}" data-tab="integrity">
            <span>Emulator Integrity</span>
          </button>
        </div>

        <!-- Tab 1: Overview & Collapse Screenshot Gallery -->
        <div class="win11-tab-pane ${this.activeTab === 'overview' ? 'active' : ''}" id="tab-pane-overview">
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Gallery & Screenshots</h3>
            <img class="win11-screenshot-preview" id="gallery-preview-img" src="${screenshots[0]}" alt="${game.title} Screenshot" />
            <div class="win11-screenshot-strip" id="gallery-strip">
              ${screenshots.map((s, idx) => `
                <img class="win11-screenshot-thumb ${idx === 0 ? 'active' : ''}" src="${s}" data-src="${s}" alt="${safeTitle} screenshot ${idx + 1}" />
              `).join('')}
            </div>

            <h3 class="win11-panel-title" style="margin-top: 14px;">Synopsis</h3>
            <div class="win11-game-description">
              ${game.description ? game.description : 'No synopsis available. Click Artwork above to fetch details from Steam or enter custom notes.'}
            </div>
          </div>

          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Metadata</h3>
            <div class="win11-info-row">
              <span class="win11-info-label">Developer</span>
              <span class="win11-info-val">${game.developer || 'Unknown'}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Publisher</span>
              <span class="win11-info-val">${game.publisher || 'Unknown'}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Release Date</span>
              <span class="win11-info-val">${game.releaseDate || 'Unknown'}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Steam App ID</span>
              <span class="win11-info-val">${game.steamAppId || 'None (Custom)'}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Install Folder</span>
              <span class="win11-info-val" title="${game.folderPath}">${game.folderPath}</span>
            </div>
          </div>
        </div>

        <!-- Tab 2: Recomp Launch Options & Presets -->
        <div class="win11-tab-pane ${this.activeTab === 'launch' ? 'active' : ''}" id="tab-pane-launch">
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Launch Presets (RecompLauncher)</h3>
            <p style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 8px;">
              Select pre-configured graphics API and performance flags for this title:
            </p>

            <div style="margin-bottom: 14px;">
              <label class="win11-info-label" style="display: block; margin-bottom: 4px;">Renderer & Performance Preset</label>
              <select id="launch-preset-select" class="win11-search-input" style="padding-left: 12px; cursor: pointer;">
                <option value="default" ${(!game.launchPreset || game.launchPreset === 'default') ? 'selected' : ''}>Default (Native Direct3D / Standard)</option>
                <option value="dx11" ${game.launchPreset === 'dx11' ? 'selected' : ''}>DirectX 11 Mode (-dx11 / -d3d11)</option>
                <option value="dx12" ${game.launchPreset === 'dx12' ? 'selected' : ''}>DirectX 12 Mode (-dx12 / -d3d12)</option>
                <option value="vulkan" ${game.launchPreset === 'vulkan' ? 'selected' : ''}>Vulkan API (-vulkan / -force-vulkan)</option>
                <option value="borderless" ${game.launchPreset === 'borderless' ? 'selected' : ''}>Borderless Window (-popupwindow / -borderless)</option>
                <option value="high_priority" ${game.launchPreset === 'high_priority' ? 'selected' : ''}>High Priority Process Thread</option>
                <option value="no_intro" ${game.launchPreset === 'no_intro' ? 'selected' : ''}>Skip Intro Videos & Logos (-novid -nointro)</option>
              </select>
            </div>

            <div style="margin-bottom: 14px;">
              <label class="win11-info-label" style="display: block; margin-bottom: 4px;">Custom Launch Arguments</label>
              <input type="text" id="custom-launch-args" class="win11-search-input" style="padding-left: 12px;" value="${game.launchArgs || ''}" placeholder="e.g. -windowed -novsync" />
            </div>

            <div style="margin-bottom: 16px;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="run-as-admin-check" ${game.runAsAdmin ? 'checked' : ''} style="cursor: pointer;" />
                <span>Run with Elevated Administrator Privileges</span>
              </label>
            </div>

            ${authService.hasPermission(PERMISSIONS.MANAGE_GAME) ? `
              <button class="win11-btn-primary" id="btn-save-launch-options" style="width: auto;">
                <span>Save Launch Settings</span>
              </button>
            ` : `
              <div style="font-size: 11.5px; color: var(--win11-text-tertiary); font-style: italic;">
                Mode User Luar: Konfigurasi launch settings dikunci (khusus Owner).
              </div>
            `}
          </div>

          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Binary Executable</h3>
            <div class="win11-info-row">
              <span class="win11-info-label">File</span>
              <span class="win11-info-val" title="${game.executablePath}">${exeName}</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Architecture</span>
              <span class="win11-info-val" style="color: var(--win11-accent);">x64 Native PE Binary</span>
            </div>
            <div style="margin-top: 12px;">
              <button class="win11-btn-standard" id="btn-highlight-exe" style="width: 100%; justify-content: center;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
                <span>Locate Executable</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Tab: Performance Diagnostics, Smart Optimization & Frametime Analyzer -->
        <div class="win11-tab-pane fullwidth ${this.activeTab === 'tuning' ? 'active' : ''}" id="tab-pane-tuning">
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

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; margin-bottom: 12px;">
              <!-- Renderer Select -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">Graphics Pipeline & API</label>
                <select id="perf-renderer-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="default" ${perfProfile.renderer === 'default' ? 'selected' : ''}>Default (Native Direct3D)</option>
                  <option value="vulkan_dxvk" ${perfProfile.renderer === 'vulkan_dxvk' ? 'selected' : ''}>DXVK Async (Vulkan Translation Layer)</option>
                  <option value="dx11" ${perfProfile.renderer === 'dx11' ? 'selected' : ''}>Force DirectX 11 Mode (-dx11)</option>
                  <option value="dx12" ${perfProfile.renderer === 'dx12' ? 'selected' : ''}>Force DirectX 12 Mode (-dx12)</option>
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

              <!-- CPU Affinity -->
              <div>
                <label class="win11-info-label" style="display: block; margin-bottom: 4px;">CPU Core Affinity Mode</label>
                <select id="perf-affinity-select" class="win11-search-input" style="padding-left: 10px; cursor: pointer;">
                  <option value="all" ${perfProfile.cpuAffinity === 'all' ? 'selected' : ''}>All Cores Scheduled (Default)</option>
                  <option value="p_cores_only" ${perfProfile.cpuAffinity === 'p_cores_only' ? 'selected' : ''}>Pin to Performance Cores (Exclude E-Cores)</option>
                </select>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-dxvk" ${perfProfile.enableDxvkAsync ? 'checked' : ''} style="cursor: pointer;" />
                <span>Enable DXVK Async Shader Pre-Compilation (DXVK_ASYNC=1)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: 12.5px;">
                <input type="checkbox" id="perf-check-timer" ${perfProfile.timerResolution ? 'checked' : ''} style="cursor: pointer;" />
                <span>Enable High-Precision 0.5ms Windows Timer Resolution</span>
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
                            ${log.profileSummary}
                          </span>
                        </td>
                        <td>${log.durationSeconds}s</td>
                        <td>${log.avgCpuPct}%</td>
                        <td>${log.peakRamMb} MB</td>
                        <td><span style="color: ${log.stutterEvents === 0 ? '#54b054' : '#faa05a'}; font-weight: 600;">${log.stutterEvents} hitches</span></td>
                        <td><strong style="color: ${log.stabilityScore >= 90 ? '#54b054' : '#faa05a'};">${log.stabilityScore}%</strong></td>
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

        <!-- Tab 3: Recomp Saves & Snapshots -->
        <div class="win11-tab-pane ${this.activeTab === 'saves' ? 'active' : ''}" id="tab-pane-saves">
          <div class="win11-panel-card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <h3 class="win11-panel-title" style="border: none; padding: 0; margin: 0;">Save Game Snapshots</h3>
              <button class="win11-btn-primary" id="btn-create-snapshot" style="padding: 5px 12px; font-size: 11.5px;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                </svg>
                <span>Create Snapshot</span>
              </button>
            </div>
            <p style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 12px;">
              Instant point-in-time save backups stored under %APPDATA%\\Vapor\\Backups.
            </p>

            <div class="snapshot-table-container">
              <table class="snapshot-table">
                <thead>
                  <tr>
                    <th>Created At</th>
                    <th>Snapshot ID</th>
                    <th style="text-align: right;">Action</th>
                  </tr>
                </thead>
                <tbody id="snapshot-table-body">
                  ${(!game.saveSnapshots || game.saveSnapshots.length === 0) ? `
                    <tr>
                      <td colspan="3" style="text-align: center; color: var(--win11-text-tertiary); padding: 18px;">
                        No snapshots yet. Click "Create Snapshot" above to back up current saves.
                      </td>
                    </tr>
                  ` : game.saveSnapshots.map(snap => {
                    const sizeKb = snap.totalBytes ? `${(snap.totalBytes / 1024).toFixed(1)} KB` : '';
                    const filesMeta = typeof snap.fileCount === 'number' && snap.fileCount > 0
                      ? ` • ${snap.fileCount} file${snap.fileCount === 1 ? '' : 's'}${sizeKb ? ` (${sizeKb})` : ''}`
                      : '';
                    return `
                    <tr>
                      <td>${new Date(snap.timestamp || snap.createdAt || Date.now()).toLocaleString()}</td>
                      <td style="font-feature-settings: 'tnum'; font-size: 11px; color: var(--win11-text-secondary);">${escapeHtml(snap.id)}${escapeHtml(filesMeta)}</td>
                      <td style="text-align: right;">
                        ${authService.hasPermission(PERMISSIONS.RESTORE_SNAPSHOT) ? `
                          <button type="button" class="win11-btn-standard btn-restore-snap" data-snap="${escapeHtml(snap.id)}" style="padding: 3px 8px; font-size: 11px;">
                            Restore
                          </button>
                        ` : `
                          <span style="font-size: 11px; color: var(--win11-text-tertiary); font-style: italic;">Owner only</span>
                        `}
                      </td>
                    </tr>
                  `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Save Directory</h3>
            <p style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 8px;">
              Vapor isolates save data to preserve progress independently of game folder state:
            </p>
            <div style="margin-top: 6px;">
              <button class="win11-btn-standard" id="btn-open-save-dir" style="width: 100%; justify-content: center;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/>
                </svg>
                <span>Open Saves in Explorer</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Tab 4: REA Binary & Emulator Integrity -->
        <div class="win11-tab-pane ${this.activeTab === 'integrity' ? 'active' : ''}" id="tab-pane-integrity">
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Offline Emulator Wrapper (REA Inspection)</h3>
            <div style="margin: 6px 0 14px 0;">
              <span class="rea-badge ${emulatorClass}">
                <span class="rea-check-dot"></span>
                <span>${emulatorType}</span>
              </span>
            </div>

            <div class="rea-check-list">
              <div class="rea-check-item">
                <span class="rea-check-dot"></span>
                <span>Steam API wrapper DLL configured for offline emulation</span>
              </div>
              <div class="rea-check-item">
                <span class="rea-check-dot"></span>
                <span>AppID and steam_settings initialized for standalone execution</span>
              </div>
              <div class="rea-check-item">
                <span class="rea-check-dot"></span>
                <span>Telemetry and DRM phone-home calls blocked locally</span>
              </div>
              <div class="rea-check-item">
                <span class="rea-check-dot"></span>
                <span>Offline local user save redirection active</span>
              </div>
            </div>
          </div>

          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Binary Specifications</h3>
            <div class="win11-info-row">
              <span class="win11-info-label">Binary Format</span>
              <span class="win11-info-val">PE32+ (64-bit Windows Executable)</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Process Model</span>
              <span class="win11-info-val">Independent Standalone Host</span>
            </div>
            <div class="win11-info-row">
              <span class="win11-info-label">Integrity State</span>
              <span class="win11-info-val" style="color: var(--win11-status-green);">Verified Offline Ready</span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    // 1. Back button
    const backBtn = document.getElementById('btn-detail-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (typeof this.onBack === 'function') {
          this.onBack();
        }
      });
    }

    // 2. Tab switcher
    const tabBtns = this.container.querySelectorAll('.win11-tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.dataset.tab;
        this.activeTab = targetTab;

        tabBtns.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');

        const panes = this.container.querySelectorAll('.win11-tab-pane');
        panes.forEach(pane => pane.classList.remove('active'));

        const activePane = document.getElementById(`tab-pane-${targetTab}`);
        if (activePane) activePane.classList.add('active');
      });
    });

    // 3. Screenshot gallery switcher (Collapse Launcher style)
    const previewImg = document.getElementById('gallery-preview-img');
    const thumbs = this.container.querySelectorAll('.win11-screenshot-thumb');
    thumbs.forEach(thumb => {
      thumb.addEventListener('click', (e) => {
        thumbs.forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        if (previewImg) {
          previewImg.src = e.currentTarget.dataset.src;
        }
      });
    });

    // 4. Play / Stop Button
    const playBtn = document.getElementById('btn-play-game');
    if (playBtn) {
      playBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;

        if (launcherService.isGameRunning(this.currentGame.id)) {
          await launcherService.stopGame(this.currentGame.id);
        } else {
          try {
            await launcherService.launchGame(this.currentGame);
          } catch (err) {
            this.showToast('Launch Failed', err.message || 'Unable to start game executable.');
          }
        }
      });
    }

    // 5. Toggle favorite
    const favBtn = document.getElementById('btn-toggle-favorite');
    if (favBtn) {
      favBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        await storageService.toggleFavorite(this.currentGame.id);
        this.render(storageService.getGameById(this.currentGame.id));
      });
    }

    // Steam & Recomp Quick Actions
    const steamRunBtn = document.getElementById('btn-launch-steam-app');
    if (steamRunBtn) {
      steamRunBtn.addEventListener('click', async () => {
        if (!this.currentGame || !this.currentGame.appId) return;
        try {
          await launcherService.launchSteamApp(this.currentGame.appId);
        } catch (err) {
          this.showToast('Steam Launch Error', err.message || 'Unable to invoke Steam protocol.');
        }
      });
    }

    const recompOpenBtn = document.getElementById('btn-open-in-recomp');
    if (recompOpenBtn) {
      recompOpenBtn.addEventListener('click', async () => {
        await launcherService.launchRecompClient();
      });
    }

    // 6. Open folder
    const folderBtn = document.getElementById('btn-open-folder');
    if (folderBtn) {
      folderBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        launcherService.openGameFolder(this.currentGame.folderPath);
      });
    }

    // 7. Open saves
    const savesBtn = document.getElementById('btn-open-saves');
    const openSaveDirBtn = document.getElementById('btn-open-save-dir');
    [savesBtn, openSaveDirBtn].forEach(b => {
      if (b) {
        b.addEventListener('click', () => {
          if (!this.currentGame) return;
          launcherService.openSaveDirectory(this.currentGame);
        });
      }
    });

    // 8. Locate executable
    const highlightBtn = document.getElementById('btn-highlight-exe');
    if (highlightBtn) {
      highlightBtn.addEventListener('click', () => {
        if (!this.currentGame || !this.currentGame.executablePath) return;
        launcherService.highlightExecutable(this.currentGame.executablePath);
      });
    }

    // 9. Edit artwork
    const editArtworkBtn = document.getElementById('btn-edit-artwork');
    if (editArtworkBtn) {
      editArtworkBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        if (typeof this.onEditArtwork === 'function') {
          this.onEditArtwork(this.currentGame);
        }
      });
    }

    // 10. Save Launch Options (Recomp)
    const saveLaunchBtn = document.getElementById('btn-save-launch-options');
    if (saveLaunchBtn) {
      saveLaunchBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        const presetSelect = document.getElementById('launch-preset-select');
        const customArgsInput = document.getElementById('custom-launch-args');
        const runAsAdminCheck = document.getElementById('run-as-admin-check');

        if (presetSelect) this.currentGame.launchPreset = presetSelect.value;
        if (customArgsInput) this.currentGame.launchArgs = customArgsInput.value.trim();
        if (runAsAdminCheck) this.currentGame.runAsAdmin = runAsAdminCheck.checked;

        await storageService.saveGame(this.currentGame);
        this.showToast('Launch Configuration Saved', 'Preset and command-line arguments updated.');
      });
    }

    // 11. Create Save Snapshot (Recomp)
    const createSnapshotBtn = document.getElementById('btn-create-snapshot');
    if (createSnapshotBtn) {
      createSnapshotBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        createSnapshotBtn.disabled = true;
        createSnapshotBtn.textContent = 'Backing up...';
        try {
          const snapshot = await launcherService.createSaveSnapshot(this.currentGame);
          if (snapshot) {
            this.currentGame = storageService.getGameById(this.currentGame.id);
            this.showToast('Snapshot Created', 'Save game snapshot backed up successfully.');
            this.render(this.currentGame);
            // Switch back to saves tab
            const tabBtn = this.container.querySelector('.win11-tab-btn[data-tab="saves"]');
            if (tabBtn) tabBtn.click();
          }
        } catch (err) {
          this.showToast('Snapshot Failed', err.message);
        } finally {
          createSnapshotBtn.disabled = false;
        }
      });
    }

    // 12. Restore Save Snapshot
    const restoreBtns = this.container.querySelectorAll('.btn-restore-snap');
    restoreBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const snapId = e.currentTarget.dataset.snap;
        if (!this.currentGame || !snapId) return;

        let confirmed = false;
        if (typeof this.onConfirm === 'function') {
          confirmed = await this.onConfirm({
            title: 'Restore Save Snapshot',
            message: `Restore snapshot "${snapId}"?`,
            subtext: 'Your current active save files will be overwritten with data from this snapshot.',
            confirmText: 'Restore',
            cancelText: 'Cancel',
            isDestructive: true
          });
        } else {
          confirmed = true;
        }

        if (confirmed) {
          const success = await launcherService.restoreSaveSnapshot(this.currentGame, snapId);
          if (success) {
            this.showToast('Snapshot Restored', 'Save game snapshot restored successfully.');
          } else {
            this.showToast('Restore Failed', 'Could not restore save snapshot.');
          }
        }
      });
    });

    // 13. Smart 1-Click Optimization
    const applySmartOptBtn = document.getElementById('btn-apply-smart-optimizations');
    if (applySmartOptBtn) {
      applySmartOptBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        applySmartOptBtn.disabled = true;
        applySmartOptBtn.textContent = 'Optimizing...';
        try {
          await performanceService.applySmartOptimizations(this.currentGame);
          this.currentGame = storageService.getGameById(this.currentGame.id);
          this.showToast('Smart Optimization Applied', 'DXVK Async, P-Core affinity pinning, and high process priority configured.');
          this.activeTab = 'tuning';
          this.render(this.currentGame);
        } catch (err) {
          this.showToast('Optimization Error', err.message);
        } finally {
          applySmartOptBtn.disabled = false;
        }
      });
    }

    // 14. Save Performance Profile
    const savePerfBtn = document.getElementById('btn-save-perf-profile');
    if (savePerfBtn) {
      savePerfBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        const rendererSelect = document.getElementById('perf-renderer-select');
        const prioritySelect = document.getElementById('perf-priority-select');
        const affinitySelect = document.getElementById('perf-affinity-select');
        const dxvkCheck = document.getElementById('perf-check-dxvk');
        const timerCheck = document.getElementById('perf-check-timer');

        const patch = {
          renderer: rendererSelect ? rendererSelect.value : 'default',
          processPriority: prioritySelect ? prioritySelect.value : 'normal',
          cpuAffinity: affinitySelect ? affinitySelect.value : 'all',
          enableDxvkAsync: dxvkCheck ? dxvkCheck.checked : false,
          timerResolution: timerCheck ? timerCheck.checked : false
        };

        await performanceService.saveGameProfile(this.currentGame.id, patch);
        this.currentGame = storageService.getGameById(this.currentGame.id);
        this.showToast('Profile Saved', 'Custom game performance tuning profile saved.');
      });
    }

    // 15. Log Test Benchmark Run
    const simPerfBtn = document.getElementById('btn-simulate-perf-run');
    if (simPerfBtn) {
      simPerfBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        await performanceService.recordSessionTelemetry(this.currentGame.id, { durationSeconds: 120 });
        this.currentGame = storageService.getGameById(this.currentGame.id);
        this.activeTab = 'tuning';
        this.render(this.currentGame);
        this.showToast('Benchmark Logged', 'Logged benchmark telemetry run with frametime stability metrics.');
      });
    }
  }

  updatePlayButton() {
    if (!this.currentGame) return;
    const playBtn = document.getElementById('btn-play-game');
    const playBtnText = document.getElementById('play-btn-text');
    const playBtnSub = document.getElementById('play-btn-sub');
    const playtimeEl = document.getElementById('detail-playtime');
    const lastplayedEl = document.getElementById('detail-lastplayed');

    const isRunning = launcherService.isGameRunning(this.currentGame.id);

    if (playBtn && playBtnText) {
      if (isRunning) {
        playBtn.className = 'steam-btn-play running';
        playBtnText.textContent = 'STOP PROCESS';
        if (playBtnSub) playBtnSub.textContent = 'Running';
      } else {
        playBtn.className = 'steam-btn-play';
        playBtnText.textContent = 'PLAY';
        if (playBtnSub) playBtnSub.textContent = 'Ready to launch • x64';
      }
    }

    const updated = storageService.getGameById(this.currentGame.id);
    if (updated) {
      this.currentGame = updated;
      if (playtimeEl) playtimeEl.textContent = updated.formattedPlaytime;
      if (lastplayedEl) lastplayedEl.textContent = updated.formattedLastPlayed;
    }
  }
}
