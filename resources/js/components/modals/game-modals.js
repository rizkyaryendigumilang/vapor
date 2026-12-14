import { storageService, APP_VERSION, DEFAULT_HOTKEYS, DEFAULT_SETTINGS } from '../../services/storage.js';
import { scannerService } from '../../services/scanner.js';
import { metadataService } from '../../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../../services/auth.js';
import { i18n, AVAILABLE_LANGUAGES } from '../../services/i18n.js';
import { themeService } from '../../services/theme.js';
import { controllerService } from '../../services/controller.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../../services/performance.js';
import { escapeHtml, safeUrl } from '../../utils/sanitize.js';

export function renderAddGameModal(modal) {
  if (!modal.container) return;
  if (!authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES)) {
    modal.showToast(i18n.t('rbac_restricted_title'), i18n.t('rbac_restricted_dirs'));
    modal.showRoleSwitchModal();
    return;
  }

  modal.container.innerHTML = `
    <div class="win11-dialog-backdrop" id="modal-backdrop">
      <div class="win11-dialog">
        <div class="win11-dialog-header">
          <h2 class="win11-dialog-title">${escapeHtml(i18n.t('scan_dirs_title'))}</h2>
          <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
        </div>
        <div class="win11-dialog-body">
          <p style="font-size: 13px; color: var(--win11-text-secondary); line-height: 1.5;">
            Select the directory containing your standalone, cracked, or repacked games (e.g., <code>D:\\Games</code>).
            Vapor will automatically scan all game folders, check for <code>steam_appid.txt</code> or local covers, and index them.
          </p>

          <div style="display: flex; gap: 10px; margin-top: 4px;">
            <button class="win11-btn-primary" id="btn-browse-directory" style="flex: 1; padding: 12px; font-size: 13.5px;">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
              </svg>
              <span>Choose Directory on PC...</span>
            </button>
          </div>

          <!-- Quick Preset Discovery -->
          <div style="display: flex; gap: 8px; margin-top: 10px;">
            <button class="win11-btn-standard" id="btn-modal-preset-steam" style="flex: 1; font-size: 11.5px; padding: 6px 10px; border-color: rgba(27, 140, 252, 0.35);">
              <span style="color: #64b5f6;">+ Auto-Detect Steam Library</span>
            </button>
            <button class="win11-btn-standard" id="btn-modal-preset-d" style="flex: 1; font-size: 11.5px; padding: 6px 10px; border-color: rgba(52, 242, 232, 0.35);">
              <span style="color: #34F2E8;">+ Auto-Detect Recomp Library</span>
            </button>
          </div>

          <div style="margin-top: 10px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
            <div class="win11-form-label">Or Enter Folder Path Manually:</div>
            <div style="display: flex; gap: 8px; margin-top: 6px;">
              <input type="text" id="manual-folder-input" class="win11-form-input" style="flex: 1;" placeholder="C:\\Games\\YourGameFolder" />
              <button class="win11-btn-standard" id="btn-manual-add">Scan</button>
            </div>
          </div>

          <!-- Scan Progress Section -->
          <div id="scan-progress-box" style="display: none; margin-top: 14px; background: rgba(0, 0, 0, 0.4); padding: 14px; border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
            <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 8px;">
              <span id="scan-status-text" style="color: var(--win11-accent); font-weight: 700;">Scanning...</span>
              <span id="scan-count-text" style="color: var(--win11-text-secondary);">0 found</span>
            </div>
            <div id="scan-log" style="max-height: 130px; overflow-y: auto; font-size: 11px; color: var(--win11-text-tertiary); display: flex; flex-direction: column; gap: 4px;"></div>
          </div>
        </div>
        <div class="win11-dialog-footer">
          <button class="win11-btn-standard" id="modal-cancel-btn">${escapeHtml(i18n.t('close'))}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel-btn')?.addEventListener('click', () => modal.close());

  // Directory Browser
  document.getElementById('btn-browse-directory')?.addEventListener('click', async () => {
    let selectedFolder = null;
    if (typeof window !== 'undefined' && window.Neutralino && window.Neutralino.os && window.NL_PORT && window.NL_TOKEN) {
      try {
        selectedFolder = await window.Neutralino.os.showFolderDialog('Select Games Directory');
      } catch (e) {
        console.warn('Folder dialog cancelled or failed:', e);
      }
    } else {
      const manualInput = document.getElementById('manual-folder-input');
      manualInput?.focus();
      modal.showToast('Enter Folder Path', 'Type or paste your game directory path below, then click Scan.');
      return;
    }

    if (selectedFolder) {
      await modal.runScanOnFolder(selectedFolder);
    }
  });

  document.getElementById('btn-modal-preset-steam')?.addEventListener('click', async () => {
    const detected = await scannerService.detectInstalledPlatforms();
    if (!detected.steam?.installed) {
      modal.showToast('Steam Not Detected', `No Steam installation found at ${detected.steam?.clientPath || 'standard paths'}.`);
      return;
    }
    await modal.runScanOnFolder(detected.steam.commonPath);
  });

  document.getElementById('btn-modal-preset-d')?.addEventListener('click', async () => {
    const detected = await scannerService.detectInstalledPlatforms();
    if (!detected.recomp?.installed) {
      modal.showToast('RecompLauncher Not Detected', `No RecompLauncher installation found at ${detected.recomp?.clientPath || 'standard paths'}.`);
      return;
    }
    await modal.runScanOnFolder(detected.recomp.clientPath);
  });

  // Manual Folder Input
  document.getElementById('btn-manual-add')?.addEventListener('click', async () => {
    const input = document.getElementById('manual-folder-input');
    const folderPath = input?.value.trim() || '';
    if (!folderPath) return;

    await modal.runScanOnFolder(folderPath);
  });
}

export async function runFolderScan(modal, rootPath) {
  await storageService.addLibraryFolder(rootPath);

  const progressBox = document.getElementById('scan-progress-box');
  const statusText = document.getElementById('scan-status-text');
  const countText = document.getElementById('scan-count-text');
  const scanLog = document.getElementById('scan-log');

  if (progressBox) progressBox.style.display = 'block';

  let foundCount = 0;

  await scannerService.scanLibraryFolder(rootPath, async (candidate) => {
    foundCount++;
    if (countText) countText.textContent = `${foundCount} found`;
    if (statusText) statusText.textContent = `Resolving: ${candidate.title}...`;

    if (scanLog) {
      const item = document.createElement('div');
      item.style.cssText = 'display: flex; align-items: center; gap: 10px; padding: 6px 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.06); border-radius: 4px; margin-bottom: 4px;';
      const coverSrc = candidate.coverUrl || (candidate.appId ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${candidate.appId}/library_600x900_2x.jpg` : '');
      item.innerHTML = `
        ${coverSrc ? `<img src="${safeUrl(coverSrc, '/icons/appIcon.png')}" data-fallback="hide" style="width: 26px; height: 38px; object-fit: cover; border-radius: 2px; box-shadow: 0 2px 6px rgba(0,0,0,0.4);" alt="${escapeHtml(candidate.title)} cover" />` : ''}
        <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          <div style="font-weight: 600; color: var(--win11-text-primary); font-size: 12px;">${escapeHtml(candidate.title)}</div>
          <div style="font-size: 10.5px; color: var(--win11-text-tertiary);">${candidate.appId ? 'Steam AppID: ' + escapeHtml(candidate.appId) : escapeHtml(candidate.executablePath.replace(/^.*[\\\/]/, ''))}</div>
        </div>
        <span style="font-size: 10.5px; color: #34c759; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
          <svg viewBox="0 0 24 24" style="width: 12px; height: 12px; fill: currentColor;" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
          Indexed
        </span>
      `;
      scanLog.appendChild(item);
      scanLog.scrollTop = scanLog.scrollHeight;
    }

    // Enrich with Steam API artwork & details with safe error boundary
    let enrichedGame = candidate;
    try {
      enrichedGame = await metadataService.enrichGame(candidate);
    } catch (err) {
      console.warn('Enrichment failed for candidate, saving baseline metadata:', err);
    }
    await storageService.saveGame(enrichedGame, false);
  });

  // Persist all scanned games to disk once in batch
  await storageService.saveGames();
  if (typeof modal.onLibraryUpdated === 'function') {
    modal.onLibraryUpdated();
  }

  if (statusText) {
    statusText.textContent = foundCount > 0
      ? `Scan selesai. Ditemukan ${foundCount} game.`
      : 'Scan selesai. Tidak ditemukan file executable game di folder ini.';
  }
  modal.showToast('Scan Selesai', foundCount > 0
    ? `Berhasil menambahkan ${foundCount} game ke pustaka.`
    : 'Tidak ada game baru yang terdeteksi di direktori ini.');
}

// --------------------------------------------------------------------------
// Edit Artwork & Description Modal
// --------------------------------------------------------------------------
export function renderEditArtworkModal(modal, game) {
  if (!modal.container || !game) return;

  const defaultSource = metadataService.isLikelyConsoleOrRecompGame(game) ? 'recomp' : 'all';

  modal.container.innerHTML = `
    <div class="win11-dialog-backdrop">
      <div class="win11-dialog" style="width: 720px;">
        <div class="win11-dialog-header">
          <h2 class="win11-dialog-title">Edit Artwork & Info: ${escapeHtml(game.title)}</h2>
          <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
        </div>
        <div class="win11-dialog-body">
          <!-- Search Online Covers Section -->
          <div class="win11-form-group">
            <label class="win11-form-label">Search Online Covers (Steam & Recomp Switch / Console)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="cover-search-query" class="win11-form-input" style="flex: 1;" value="${escapeHtml(game.cleanTitle || game.title)}" placeholder="e.g. Legend of Zelda, Super Mario Odyssey, Elden Ring..." />
              <select id="cover-search-source" class="win11-form-input" style="width: 185px; flex: none;">
                <option value="all" ${defaultSource === 'all' ? 'selected' : ''}>All (Steam + Recomp)</option>
                <option value="recomp" ${defaultSource === 'recomp' ? 'selected' : ''}>Recomp (Switch / Console)</option>
                <option value="steam" ${defaultSource === 'steam' ? 'selected' : ''}>Steam Only</option>
              </select>
              <button class="win11-btn-primary" id="btn-search-covers">Search</button>
            </div>
          </div>

          <!-- Online Cover Results Grid -->
          <div id="cover-results-container" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; max-height: 220px; overflow-y: auto; padding: 6px; background: rgba(0, 0, 0, 0.35); border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
            <div style="grid-column: span 4; text-align: center; color: var(--win11-text-tertiary); font-size: 12px; padding: 14px;">
              Click "Search" above to fetch official high-res covers from Steam or Recomp (Nintendo Switch / Console).
            </div>
          </div>

          <!-- Custom Cover URL or Local Image -->
          <div class="win11-form-group" style="margin-top: 8px;">
            <label class="win11-form-label">Or Custom Poster Image (URL or Local File)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="custom-cover-input" class="win11-form-input" style="flex: 1;" value="${escapeHtml(game.coverUrl || '')}" placeholder="https://... or /path/to/image.jpg" />
              <button class="win11-btn-standard" id="btn-browse-local-cover">Browse File...</button>
            </div>
          </div>

          <!-- Description -->
          <div class="win11-form-group" style="margin-top: 8px;">
            <label class="win11-form-label">Game Description / Notes</label>
            <textarea id="edit-description" class="win11-form-input" rows="3" style="resize: vertical;">${escapeHtml(game.description || '')}</textarea>
          </div>
        </div>
        <div class="win11-dialog-footer">
          <button class="win11-btn-standard" id="modal-cancel-btn">Cancel</button>
          <button class="win11-btn-primary" id="btn-save-artwork">Save Artwork</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel-btn')?.addEventListener('click', () => modal.close());

  // Online Cover Search Button
  const searchBtn = document.getElementById('btn-search-covers');
  const searchInput = document.getElementById('cover-search-query');
  const sourceSelect = document.getElementById('cover-search-source');
  const resultsContainer = document.getElementById('cover-results-container');
  const customCoverInput = document.getElementById('custom-cover-input');
  const descTextarea = document.getElementById('edit-description');
  let selectedResult = null;

  const executeCoverSearch = async () => {
    const q = searchInput.value.trim();
    const source = sourceSelect ? sourceSelect.value : 'all';
    if (!q) return;

    const sourceName = source === 'recomp' ? 'Recomp (Switch / Console)' : (source === 'steam' ? 'Steam' : 'Steam & Recomp');
    resultsContainer.innerHTML = `
      <div style="grid-column: span 4; text-align: center; color: var(--win11-accent); font-size: 12px; padding: 16px;">
        Searching ${sourceName} for "${q}"...
      </div>
    `;

    const results = await metadataService.searchMultipleCovers(q, source);
    if (results.length === 0) {
      resultsContainer.innerHTML = `
        <div style="grid-column: span 4; text-align: center; color: var(--win11-text-tertiary); font-size: 12px; padding: 16px;">
          No covers found for "${q}" in ${sourceName}. Try switching source or adjusting the title.
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = '';
    for (const res of results) {
      const item = document.createElement('div');
      item.style.cursor = 'pointer';
      item.style.borderRadius = 'var(--win11-radius-small)';
      item.style.overflow = 'hidden';
      item.style.border = '2px solid transparent';
      item.style.position = 'relative';
      const isRecomp = res.source === 'recomp';
      const badgeBg = isRecomp ? 'rgba(136, 84, 208, 0.92)' : 'rgba(0, 120, 212, 0.9)';
      const badgeLabel = res.sourceLabel || (isRecomp ? 'RECOMP' : 'STEAM');
      item.innerHTML = `
        <span style="position: absolute; top: 4px; left: 4px; z-index: 2; font-size: 9px; font-weight: 700; letter-spacing: 0.3px; color: #fff; background: ${badgeBg}; padding: 2px 5px; border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.5);">${escapeHtml(badgeLabel)}</span>
        <img src="${safeUrl(res.coverUrl, '/icons/appIcon.png')}" alt="${escapeHtml(res.name)} cover" style="width: 100%; aspect-ratio: 2/3; object-fit: cover; display: block;" data-fallback="/icons/appIcon.png" />
        <div style="font-size: 10px; color: #fff; padding: 4px; background: rgba(0,0,0,0.82); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(res.name)}">
          ${escapeHtml(res.name)}
        </div>
      `;

      item.addEventListener('click', () => {
        // Highlight selected
        Array.from(resultsContainer.children).forEach(c => c.style.borderColor = 'transparent');
        item.style.borderColor = 'var(--win11-accent)';
        selectedResult = res;
        customCoverInput.value = res.coverUrl;
        if (res.description && (!descTextarea.value.trim() || descTextarea.value.trim().startsWith('Installed locally at'))) {
          descTextarea.value = res.description;
        }
      });

      resultsContainer.appendChild(item);
    }
  };

  searchBtn.addEventListener('click', executeCoverSearch);
  sourceSelect?.addEventListener('change', executeCoverSearch);
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      executeCoverSearch();
    }
  });

  // Browse Local Cover File
  document.getElementById('btn-browse-local-cover')?.addEventListener('click', async () => {
    if (typeof window !== 'undefined' && window.Neutralino && window.Neutralino.os) {
      try {
        const files = await window.Neutralino.os.showOpenDialog('Select Game Cover Image', {
          filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
        });
        if (files && files.length > 0) {
          selectedResult = null;
          customCoverInput.value = files[0];
        }
      } catch {
        // Cancelled
      }
    }
  });

  // Save Artwork & Info
  document.getElementById('btn-save-artwork')?.addEventListener('click', async () => {
    const coverUrl = customCoverInput.value.trim();
    const desc = descTextarea.value.trim();

    if (selectedResult && coverUrl === selectedResult.coverUrl) {
      game.coverUrl = selectedResult.coverUrl;
      game.remoteCoverUrl = selectedResult.coverUrl;
      game.bannerUrl = selectedResult.bannerUrl || selectedResult.coverUrl;
      game.remoteBannerUrl = game.bannerUrl;
      game.localCoverPath = '';
      game.logoUrl = selectedResult.logoUrl || '';
      if (selectedResult.iconUrl) game.iconUrl = selectedResult.iconUrl;

      if (selectedResult.source === 'recomp') {
        game.recompAppId = selectedResult.recompAppId || null;
        game.appId = null;
        game.steamAppId = null;
        if ((!game.developer || game.developer === 'Unknown Developer') && selectedResult.developer) {
          game.developer = selectedResult.developer;
        }
        if ((!game.genres || game.genres.length === 0) && Array.isArray(selectedResult.genres)) {
          game.genres = selectedResult.genres;
        }
        if (!game.releaseDate && selectedResult.releaseDate) {
          game.releaseDate = selectedResult.releaseDate;
        }
      } else {
        game.appId = selectedResult.appId || null;
        game.steamAppId = game.appId;
      }
    } else if (coverUrl) {
      let resolvedCover = coverUrl;
      const isLocalPath = !/^https?:\/\//i.test(coverUrl) && !coverUrl.startsWith('data:') && !coverUrl.startsWith('/');
      if (isLocalPath && typeof window !== 'undefined' && window.VaporNative?.readImageDataUri) {
        try {
          resolvedCover = await window.VaporNative.readImageDataUri(coverUrl);
          game.localCoverPath = coverUrl;
        } catch (err) {
          modal.showToast('Cover Load Error', `Could not read local image: ${err?.message || err}`);
          return;
        }
      } else if (/^https?:\/\//i.test(coverUrl)) {
        game.remoteCoverUrl = coverUrl;
        game.localCoverPath = '';
      }
      game.coverUrl = resolvedCover;
    }

    game.description = desc;

    await storageService.saveGame(game);
    modal.showToast('Artwork Updated', `Cover and details saved for ${game.title}.`);
    modal.close();

    if (typeof modal.onLibraryUpdated === 'function') {
      modal.onLibraryUpdated(game);
    }
  });

  // Trigger auto search if query present
  executeCoverSearch();
}

// --------------------------------------------------------------------------
// Manage Game Executable Modal
// --------------------------------------------------------------------------
export function renderManageGameModal(modal, game) {
  if (!modal.container || !game) return;
  if (!authService.hasPermission(PERMISSIONS.MANAGE_GAME)) {
    modal.showToast('Akses Dibatasi', 'Hanya Owner yang dapat mengelola game ini.');
    return;
  }

  modal.container.innerHTML = `
    <div class="win11-dialog-backdrop">
      <div class="win11-dialog">
        <div class="win11-dialog-header">
          <h2 class="win11-dialog-title">Settings: ${game.title}</h2>
          <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
        </div>
        <div class="win11-dialog-body">
          <div class="win11-form-group">
            <label class="win11-form-label">Game Title</label>
            <input type="text" id="edit-game-title" class="win11-form-input" value="${escapeHtml(game.title)}" />
          </div>

          <div class="win11-form-group">
            <label class="win11-form-label">Primary Executable</label>
            <select id="select-executable" class="win11-form-select">
              ${(game.availableExecutables || []).map(exe => `
                <option value="${escapeHtml(exe.fullPath)}" ${exe.fullPath === game.executablePath ? 'selected' : ''}>
                  ${escapeHtml(exe.name)} (${escapeHtml(exe.fullPath)})
                </option>
              `).join('')}
            </select>
          </div>

          <div class="win11-form-group">
            <label class="win11-form-label">Custom Launch Arguments</label>
            <input type="text" id="edit-launch-args" class="win11-form-input" placeholder="-dx11 -windowed" value="${escapeHtml(game.launchArgs || '')}" />
          </div>

          <div class="win11-form-group">
            <label class="win11-form-label">Custom Save Directory (Optional)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="edit-save-path" class="win11-form-input" style="flex: 1;" placeholder="Auto-detect Goldberg / CODEX / RUNE saves or pick custom folder" value="${escapeHtml(game.savePath || '')}" />
              <button type="button" class="win11-btn-standard" id="btn-browse-save-path">Browse...</button>
            </div>
          </div>

          <!-- Controller & Macro Integration (DS4Windows Nexus) -->
          <div style="background: rgba(0, 0, 0, 0.22); border: 1px solid var(--win11-subtle-stroke); border-radius: var(--win11-radius-control); padding: 12px; margin-top: 10px;">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--win11-accent); margin-bottom: 8px;">
              Controller & Macro Profile (Auto-Apply)
            </div>
            <div class="win11-form-group" style="margin-bottom: 8px;">
              <label class="win11-form-label" style="font-size: 11.5px;">DS4Windows Controller Profile</label>
              <select id="edit-controller-profile" class="win11-form-select">
                ${controllerService.getProfiles().map(p => `
                  <option value="${p.id}" ${p.id === (game.controllerProfileId || 'default') ? 'selected' : ''}>
                    ${p.name} (${p.outputType})
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="win11-form-group" style="margin-bottom: 8px;">
              <label class="win11-form-label" style="font-size: 11.5px;">Keyboard Macro Scheme</label>
              <select id="edit-macro-scheme" class="win11-form-select">
                ${controllerService.getMacroSchemes().map(m => `
                  <option value="${m.id}" ${m.id === (game.macroSchemeId || 'turbo_attack') ? 'selected' : ''}>
                    ${m.name} [Trigger: ${m.triggerKey}]
                  </option>
                `).join('')}
              </select>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <input type="checkbox" id="edit-auto-apply-controls" ${game.autoApplyControls !== false ? 'checked' : ''} />
              <label for="edit-auto-apply-controls" style="font-size: 11.5px; color: var(--win11-text-secondary); cursor: pointer;">
                Automatic Apply: Auto-load these controller and macro bindings on game launch
              </label>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 8px; margin-top: 10px;">
            <input type="checkbox" id="edit-run-admin" ${game.runAsAdmin ? 'checked' : ''} />
            <label for="edit-run-admin" style="font-size: 12.5px; color: var(--win11-text-secondary); cursor: pointer;">
              Run as Administrator (note: UAC blocks parent env injection unless Vapor itself runs elevated)
            </label>
          </div>

          <div style="margin-top: 14px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
            <button class="win11-btn-standard" id="btn-delete-game" style="color: #ff99a4; border-color: rgba(255, 153, 164, 0.3);">
              Remove from Library
            </button>
          </div>
        </div>
        <div class="win11-dialog-footer">
          <button class="win11-btn-standard" id="modal-cancel-btn">Cancel</button>
          <button class="win11-btn-primary" id="btn-save-game-changes">Save Changes</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel-btn')?.addEventListener('click', () => modal.close());

  document.getElementById('btn-browse-save-path')?.addEventListener('click', async () => {
    try {
      const picked = await window.Neutralino?.os?.showFolderDialog?.('Select Game Save Directory');
      if (picked) {
        const input = document.getElementById('edit-save-path');
        if (input) input.value = picked;
      }
    } catch (err) {
      console.warn('Save directory picker canceled or failed:', err);
    }
  });

  document.getElementById('btn-save-game-changes')?.addEventListener('click', async () => {
    const title = document.getElementById('edit-game-title')?.value.trim() || '';
    const exeSelect = document.getElementById('select-executable');
    const exePath = exeSelect ? exeSelect.value : game.executablePath;
    const launchArgs = document.getElementById('edit-launch-args')?.value.trim() || '';
    const savePath = document.getElementById('edit-save-path')?.value.trim() || '';
    const runAsAdmin = Boolean(document.getElementById('edit-run-admin')?.checked);
    const controllerProfileId = document.getElementById('edit-controller-profile')?.value || 'default';
    const macroSchemeId = document.getElementById('edit-macro-scheme')?.value || 'turbo_attack';
    const autoApplyControls = document.getElementById('edit-auto-apply-controls')?.checked !== false;

    game.title = title || game.title;
    game.executablePath = exePath || game.executablePath;
    game.launchArgs = launchArgs;
    game.savePath = savePath;
    game.runAsAdmin = runAsAdmin;
    game.controllerProfileId = controllerProfileId;
    game.macroSchemeId = macroSchemeId;
    game.autoApplyControls = autoApplyControls;

    await storageService.saveGame(game);
    modal.showToast('Game Updated', `${game.title} settings saved.`);
    modal.close();

    if (typeof modal.onLibraryUpdated === 'function') {
      modal.onLibraryUpdated(game);
    }
  });

  document.getElementById('btn-delete-game')?.addEventListener('click', async () => {
    const confirmed = await modal.showConfirmDialog({
      title: 'Remove from Library',
      message: `Remove "${game.title}" from your Vapor library?`,
      subtext: 'Game files on your disk will NOT be deleted. You can re-add this title anytime.',
      confirmText: 'Remove Game',
      cancelText: 'Cancel',
      isDestructive: true
    });
    if (confirmed) {
      await storageService.deleteGame(game.id);
      modal.showToast('Game Removed', `${game.title} was removed from your library.`);
      modal.close();
      if (typeof modal.onLibraryUpdated === 'function') {
        modal.onLibraryUpdated(null);
      }
    }
  });
}

