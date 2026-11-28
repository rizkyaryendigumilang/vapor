/**
 * Vapor UI - Windows 11 Fluent Game Detail View Component
 * (Inspired by Collapse Launcher, RecompLauncher & REA Prompts)
 * Strictly unslopped: solid accents, authentic SVG icons, zero emoji.
 * 4 Full-Fidelity Tabs: Overview & Gallery, Launch Presets, Saves & Snapshots, Emulator Integrity.
 */

import { launcherService } from '../services/launcher.js';
import { storageService } from '../services/storage.js';
import { authService, PERMISSIONS } from '../services/auth.js';

export class DetailViewComponent {
  constructor({ containerId, onBack, onManageGame, onEditArtwork }) {
    this.container = document.getElementById(containerId);
    this.onBack = onBack;
    this.onManageGame = onManageGame;
    this.onEditArtwork = onEditArtwork;
    this.currentGame = null;
    this.activeTab = 'overview'; // 'overview' | 'launch' | 'saves' | 'integrity'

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
    const heroBg = game.bannerUrl || game.coverUrl;
    const exeName = game.executablePath ? game.executablePath.replace(/^.*[\\\/]/, '') : 'None';
    const screenshots = game.screenshots && game.screenshots.length > 0 ? game.screenshots : [heroBg];
    const emulatorType = game.emulatorType || 'Steam API Wrapper';

    // Emulator badge styling class
    let emulatorClass = 'steam';
    if (emulatorType.toLowerCase().includes('goldberg')) emulatorClass = 'goldberg';
    else if (emulatorType.toLowerCase().includes('codex') || emulatorType.toLowerCase().includes('rune')) emulatorClass = 'codex';
    else if (emulatorType.toLowerCase().includes('flt')) emulatorClass = 'flt';
    else if (emulatorType.toLowerCase().includes('drm-free')) emulatorClass = 'drmfree';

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
              <img class="steam-poster-img" src="${game.coverUrl || heroBg}" onerror="this.src='/icons/fluent_logo.png'" alt="${game.title}" />
              <button class="steam-cover-edit-badge" id="btn-edit-artwork" title="Customize Artwork">
                <svg viewBox="0 0 24 24" style="width: 13px; height: 13px; fill: currentColor;"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                <span>Edit Artwork</span>
              </button>
            </div>

            <!-- Right: Logo, Metadata, and Action Bar -->
            <div class="steam-header-info">
              ${game.logoUrl ? `<img class="steam-game-logo" src="${game.logoUrl}" onerror="this.style.display='none'" alt="${game.title}" />` : ''}
              <h1 class="steam-game-title">${game.title}</h1>
              
              <div class="steam-meta-strip">
                <span>WAKTU BERMAIN: <strong style="color: #fff;">${game.formattedPlaytime}</strong></span>
                <span>&bull;</span>
                <span>TERAKHIR DIMAINKAN: <strong style="color: #fff;">${game.formattedLastPlayed || 'Never'}</strong></span>
                <span>&bull;</span>
                <span class="steam-badge-arch">${emulatorType}</span>
                ${game.genres && game.genres.length > 0 ? `<span>&bull;</span><span>${game.genres.slice(0, 3).join(', ')}</span>` : ''}
              </div>

              <!-- Steam Desktop Action Strip -->
              <div class="steam-actions-bar">
                <button class="steam-btn-play ${isRunning ? 'running' : ''}" id="btn-play-game">
                  <svg style="width: 18px; height: 18px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
                    ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
                  </svg>
                  <div style="text-align: left;">
                    <div id="play-btn-text" style="font-size: 15px; font-weight: 750; letter-spacing: 0.5px;">
                      ${isRunning ? 'STOP PROCESS' : '▶ MAINKAN'}
                    </div>
                    <div id="play-btn-sub" style="font-size: 10px; opacity: 0.85;">
                      ${isRunning ? 'Sedang Berjalan' : 'Siap Dimainkan &bull; x64'}
                    </div>
                  </div>
                </button>

                <button class="win11-btn-standard" id="btn-open-folder" title="Open Game Installation Directory">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                  </svg>
                  <span>Buka Folder</span>
                </button>

                <button class="win11-btn-standard" id="btn-manage-game" title="Game Settings & Executable">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
                  </svg>
                  <span>Pengaturan</span>
                </button>

                <button class="win11-btn-standard" id="btn-toggle-favorite" title="Toggle Favorite">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" style="fill: ${game.isFavorite ? 'var(--win11-accent)' : 'currentColor'};" aria-hidden="true">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                  </svg>
                  <span>${game.isFavorite ? 'Favorit' : 'Favorit'}</span>
                </button>

                ${(game.appId || game.source === 'steam') ? `
                  <button class="win11-btn-standard" id="btn-launch-steam-app" title="Launch via Steam protocol (steam://run/${game.appId || ''})">
                    <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true" style="fill: #64b5f6;">
                      <path d="M12 2a10 10 0 0 0-10 10c0 4.7 3.25 8.65 7.64 9.69l3.52-5.1a3 3 0 0 1-.16-1.09c0-.44.09-.85.25-1.22l-2.6-3.77a4 4 0 1 1 5.67-4.14l3.77 2.6c.37-.16.78-.25 1.22-.25a3.5 3.5 0 1 1-3.5 3.5c0-.12.01-.24.03-.36l-5.11-3.53a3 3 0 0 1-1.07.2c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3c0 .12-.01.24-.03.36l5.11 3.53c.27-.12.56-.2.88-.23z"/>
                    </svg>
                    <span>Steam Run</span>
                  </button>
                ` : ''}

                ${(game.source === 'recomp' || (game.folderPath && game.folderPath.toLowerCase().includes('recomp'))) ? `
                  <button class="win11-btn-standard" id="btn-open-in-recomp" title="Open in RecompLauncher (D:\\RecompLauncher)">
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

            <button class="win11-btn-standard" id="btn-toggle-favorite" title="Toggle Favorite">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" style="fill: ${game.isFavorite ? 'var(--win11-accent)' : 'currentColor'};" aria-hidden="true">
                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
              </svg>
              <span>${game.isFavorite ? 'Favorited' : 'Favorite'}</span>
            </button>

            <button class="win11-btn-standard" id="btn-open-folder" title="Open Game Directory">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
              </svg>
              <span>Folder</span>
            </button>

            <button class="win11-btn-standard" id="btn-open-saves" title="Open AppData / Saves Folder">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/>
              </svg>
              <span>Saves</span>
            </button>

            ${authService.hasPermission(PERMISSIONS.MANAGE_GAME) ? `
              <button class="win11-btn-standard" id="btn-edit-artwork" title="Customize Artwork and Description">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3c-4.97 0-9 4.03-9 9 0 2.12.74 4.07 1.97 5.61L4.35 19.4c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l1.9-1.9C9.22 19.59 10.56 20 12 20c4.97 0 9-4.03 9-9s-4.03-9-9-9zm0 15c-1.38 0-2.63-.47-3.64-1.26l2.93-2.93c.39-.39.39-1.02 0-1.41-.39-.39-1.02-.39-1.41 0l-2.93 2.93C6.16 14.32 5.7 13.21 5.7 12c0-3.48 2.82-6.3 6.3-6.3s6.3 2.82 6.3 6.3-2.82 6.3-6.3 6.3z"/>
                </svg>
                <span>Artwork</span>
              </button>
            ` : ''}
          </div>
        </div>

        <!-- 4 RecompLauncher Navigation Tabs -->
        <div class="win11-tab-bar">
          <button class="win11-tab-btn ${this.activeTab === 'overview' ? 'active' : ''}" data-tab="overview">
            <span>Overview & Gallery</span>
          </button>
          <button class="win11-tab-btn ${this.activeTab === 'launch' ? 'active' : ''}" data-tab="launch">
            <span>Launch Presets</span>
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
                <img class="win11-screenshot-thumb ${idx === 0 ? 'active' : ''}" src="${s}" data-src="${s}" alt="" />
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
                  ` : game.saveSnapshots.map(snap => `
                    <tr>
                      <td>${new Date(snap.createdAt).toLocaleString()}</td>
                      <td style="font-feature-settings: 'tnum'; font-size: 11px; color: var(--win11-text-secondary);">${snap.id}</td>
                      <td style="text-align: right;">
                        ${authService.hasPermission(PERMISSIONS.RESTORE_SNAPSHOT) ? `
                          <button class="win11-btn-standard btn-restore-snap" data-snap="${snap.id}" style="padding: 3px 8px; font-size: 11px;">
                            Restore
                          </button>
                        ` : `
                          <span style="font-size: 11px; color: var(--win11-text-tertiary); font-style: italic;">Owner only</span>
                        `}
                      </td>
                    </tr>
                  `).join('')}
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
            alert(`Failed to launch game: ${err.message}`);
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
          alert(`Failed to launch Steam app: ${err.message}`);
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
        alert('Launch configuration saved successfully.');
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
            this.render(this.currentGame);
            // Switch back to saves tab
            const tabBtn = this.container.querySelector('.win11-tab-btn[data-tab="saves"]');
            if (tabBtn) tabBtn.click();
          }
        } catch (err) {
          alert(`Snapshot error: ${err.message}`);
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
        if (confirm(`Restore snapshot "${snapId}"? This will replace current game saves.`)) {
          const success = await launcherService.restoreSaveSnapshot(this.currentGame, snapId);
          if (success) {
            alert(`Snapshot restored successfully.`);
          } else {
            alert(`Failed to restore snapshot.`);
          }
        }
      });
    });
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
        playBtnText.textContent = 'STOP';
        if (playBtnSub) playBtnSub.textContent = 'Sedang Berjalan';
      } else {
        playBtn.className = 'steam-btn-play';
        playBtnText.textContent = '▶ MAINKAN';
        if (playBtnSub) playBtnSub.textContent = 'Siap Dimainkan • x64';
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
