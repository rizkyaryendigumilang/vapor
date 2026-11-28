/**
 * Vapor UI - Windows 11 Fluent ContentDialog & Modals Component
 * (Inspired by bdlukaa/fluent_ui ContentDialog)
 * Manages modal dialogs for Directory Scanning, Game Management, Artwork Customization, and Settings.
 */

import { storageService } from '../services/storage.js';
import { scannerService } from '../services/scanner.js';
import { metadataService } from '../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../services/auth.js';
import { i18n } from '../services/i18n.js';

export class ModalsComponent {
  constructor({ containerId, onLibraryUpdated }) {
    this.container = document.getElementById(containerId);
    this.onLibraryUpdated = onLibraryUpdated;
  }

  close() {
    if (this.container) {
      this.container.innerHTML = '';
    }
  }

  showToast(title, message) {
    const toastContainer = document.getElementById('toast-container');
    if (!toastContainer) return;

    const toast = document.createElement('div');
    toast.className = 'win11-toast';
    toast.innerHTML = `
      <div style="flex: 1;">
        <div style="font-size: 13px; font-weight: 700; color: #fff;">${title}</div>
        <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">${message}</div>
      </div>
    `;

    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = 'opacity 0.25s';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 4000);
  }

  // --------------------------------------------------------------------------
  // Add & Scan Games Modal (ContentDialog)
  // --------------------------------------------------------------------------
  showAddGameModal() {
    if (!this.container) return;
    if (!authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES)) {
      this.showToast('Akses Dibatasi', 'Menambah direktori game hanya dapat dilakukan oleh Owner.');
      this.showRoleSwitchModal();
      return;
    }

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop" id="modal-backdrop">
        <div class="win11-dialog">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Scan Game Directories</h2>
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
                <span style="color: #64b5f6;">+ Steam Common (D:\\Steam)</span>
              </button>
              <button class="win11-btn-standard" id="btn-modal-preset-d" style="flex: 1; font-size: 11.5px; padding: 6px 10px; border-color: rgba(52, 242, 232, 0.35);">
                <span style="color: #34F2E8;">+ Root Drive (D:\\)</span>
              </button>
            </div>

            <div style="margin-top: 10px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
              <div class="win11-form-label">Or Enter Folder Path Manually:</div>
              <div style="display: flex; gap: 8px; margin-top: 6px;">
                <input type="text" id="manual-folder-input" class="win11-form-input" style="flex: 1;" placeholder="D:\\Games\\Elden Ring" />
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
            <button class="win11-btn-standard" id="modal-cancel-btn">Close</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn').addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn').addEventListener('click', () => this.close());

    // Directory Browser
    document.getElementById('btn-browse-directory').addEventListener('click', async () => {
      let selectedFolder = null;
      if (typeof window !== 'undefined' && window.Neutralino && window.Neutralino.os) {
        try {
          selectedFolder = await window.Neutralino.os.showFolderDialog('Select Games Directory');
        } catch (e) {
          console.warn('Folder dialog cancelled or failed:', e);
        }
      } else {
        selectedFolder = prompt('Enter games folder path (e.g. D:\\Games):', 'D:\\Games');
      }

      if (selectedFolder) {
        await this.runScanOnFolder(selectedFolder);
      }
    });

    document.getElementById('btn-modal-preset-steam')?.addEventListener('click', async () => {
      await this.runScanOnFolder('D:\\Steam\\steamapps\\common');
    });

    document.getElementById('btn-modal-preset-d')?.addEventListener('click', async () => {
      await this.runScanOnFolder('D:\\');
    });

    // Manual Folder Input
    document.getElementById('btn-manual-add').addEventListener('click', async () => {
      const input = document.getElementById('manual-folder-input');
      const folderPath = input.value.trim();
      if (!folderPath) return;

      await this.runScanOnFolder(folderPath);
    });
  }

  async runScanOnFolder(rootPath) {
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
        const coverSrc = candidate.coverUrl || (candidate.appId ? `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${candidate.appId}/library_600x900_2x.jpg` : '');
        item.innerHTML = `
          ${coverSrc ? `<img src="${coverSrc}" onerror="this.style.display='none'" style="width: 26px; height: 38px; object-fit: cover; border-radius: 2px; box-shadow: 0 2px 6px rgba(0,0,0,0.4);" alt="" />` : ''}
          <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            <div style="font-weight: 600; color: #fff; font-size: 12px;">${candidate.title}</div>
            <div style="font-size: 10.5px; color: var(--win11-text-tertiary);">${candidate.appId ? 'Steam AppID: ' + candidate.appId : candidate.executablePath.replace(/^.*[\\\/]/, '')}</div>
          </div>
          <span style="font-size: 10.5px; color: #34c759; font-weight: 600;">✓ Indexed</span>
        `;
        scanLog.appendChild(item);
        scanLog.scrollTop = scanLog.scrollHeight;
      }

      // Enrich with Steam API artwork & details
      const enrichedGame = await metadataService.enrichGame(candidate);
      await storageService.saveGame(enrichedGame, false);
    });

    // Persist all scanned games to disk once in batch
    await storageService.saveGames();
    if (typeof this.onLibraryUpdated === 'function') {
      this.onLibraryUpdated();
    }

    if (statusText) statusText.textContent = `Scan complete. Added ${foundCount} games.`;
    this.showToast('Scan Complete', `Successfully added ${foundCount} games to your library.`);
  }

  // --------------------------------------------------------------------------
  // Edit Artwork & Description Modal
  // --------------------------------------------------------------------------
  showEditArtworkModal(game) {
    if (!this.container || !game) return;

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog" style="width: 680px;">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Edit Artwork & Info: ${game.title}</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
          </div>
          <div class="win11-dialog-body">
            <!-- Search Online Covers Section -->
            <div class="win11-form-group">
              <label class="win11-form-label">Search Online Covers</label>
              <div style="display: flex; gap: 8px;">
                <input type="text" id="cover-search-query" class="win11-form-input" style="flex: 1;" value="${game.cleanTitle || game.title}" />
                <button class="win11-btn-primary" id="btn-search-covers">Search</button>
              </div>
            </div>

            <!-- Online Cover Results Grid -->
            <div id="cover-results-container" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; max-height: 180px; overflow-y: auto; padding: 6px; background: rgba(0, 0, 0, 0.35); border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
              <div style="grid-column: span 4; text-align: center; color: var(--win11-text-tertiary); font-size: 12px; padding: 14px;">
                Click "Search" above to fetch official high-res covers from Steam.
              </div>
            </div>

            <!-- Custom Cover URL or Local Image -->
            <div class="win11-form-group" style="margin-top: 8px;">
              <label class="win11-form-label">Or Custom Poster Image (URL or Local File)</label>
              <div style="display: flex; gap: 8px;">
                <input type="text" id="custom-cover-input" class="win11-form-input" style="flex: 1;" value="${game.coverUrl || ''}" placeholder="https://... or C:\\path\\to\\image.jpg" />
                <button class="win11-btn-standard" id="btn-browse-local-cover">Browse File...</button>
              </div>
            </div>

            <!-- Description -->
            <div class="win11-form-group" style="margin-top: 8px;">
              <label class="win11-form-label">Game Description / Notes</label>
              <textarea id="edit-description" class="win11-form-input" rows="3" style="resize: vertical;">${game.description || ''}</textarea>
            </div>
          </div>
          <div class="win11-dialog-footer">
            <button class="win11-btn-standard" id="modal-cancel-btn">Cancel</button>
            <button class="win11-btn-primary" id="btn-save-artwork">Save Artwork</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn').addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn').addEventListener('click', () => this.close());

    // Online Cover Search Button
    const searchBtn = document.getElementById('btn-search-covers');
    const resultsContainer = document.getElementById('cover-results-container');
    const customCoverInput = document.getElementById('custom-cover-input');

    const executeCoverSearch = async () => {
      const q = document.getElementById('cover-search-query').value.trim();
      if (!q) return;

      resultsContainer.innerHTML = `
        <div style="grid-column: span 4; text-align: center; color: var(--win11-accent); font-size: 12px; padding: 16px;">
          Searching Steam for "${q}"...
        </div>
      `;

      const results = await metadataService.searchMultipleCovers(q);
      if (results.length === 0) {
        resultsContainer.innerHTML = `
          <div style="grid-column: span 4; text-align: center; color: var(--win11-text-tertiary); font-size: 12px; padding: 16px;">
            No covers found for "${q}". Try another title query.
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
        item.innerHTML = `
          <img src="${res.coverUrl}" style="width: 100%; aspect-ratio: 2/3; object-fit: cover; display: block;" onerror="this.src='/icons/appIcon.png'" />
          <div style="font-size: 10px; color: #fff; padding: 4px; background: rgba(0,0,0,0.8); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${res.name}
          </div>
        `;

        item.addEventListener('click', () => {
          // Highlight selected
          Array.from(resultsContainer.children).forEach(c => c.style.borderColor = 'transparent');
          item.style.borderColor = 'var(--win11-accent)';
          customCoverInput.value = res.coverUrl;
          game.appId = res.appId;
          game.bannerUrl = res.bannerUrl;
          game.logoUrl = res.logoUrl;
        });

        resultsContainer.appendChild(item);
      }
    };

    searchBtn.addEventListener('click', executeCoverSearch);

    // Browse Local Cover File
    document.getElementById('btn-browse-local-cover').addEventListener('click', async () => {
      if (typeof window !== 'undefined' && window.Neutralino && window.Neutralino.os) {
        try {
          const files = await window.Neutralino.os.showOpenDialog('Select Game Cover Image', {
            filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
          });
          if (files && files.length > 0) {
            customCoverInput.value = files[0];
          }
        } catch {
          // Cancelled
        }
      }
    });

    // Save Artwork & Info
    document.getElementById('btn-save-artwork').addEventListener('click', async () => {
      const coverUrl = customCoverInput.value.trim();
      const desc = document.getElementById('edit-description').value.trim();

      if (coverUrl) game.coverUrl = coverUrl;
      game.description = desc;

      await storageService.saveGame(game);
      this.showToast('Artwork Updated', `Cover and details saved for ${game.title}.`);
      this.close();

      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated(game);
      }
    });

    // Trigger auto search if query present
    executeCoverSearch();
  }

  // --------------------------------------------------------------------------
  // Manage Game Executable Modal
  // --------------------------------------------------------------------------
  showManageGameModal(game) {
    if (!this.container || !game) return;
    if (!authService.hasPermission(PERMISSIONS.MANAGE_GAME)) {
      this.showToast('Akses Dibatasi', 'Hanya Owner yang dapat mengelola game ini.');
      return;
    }

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Settings: ${game.title}</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
          </div>
          <div class="win11-dialog-body">
            <div class="win11-form-group">
              <label class="win11-form-label">Game Title</label>
              <input type="text" id="edit-game-title" class="win11-form-input" value="${game.title}" />
            </div>

            <div class="win11-form-group">
              <label class="win11-form-label">Primary Executable (.exe)</label>
              <select id="select-executable" class="win11-form-select">
                ${(game.availableExecutables || []).map(exe => `
                  <option value="${exe.fullPath}" ${exe.fullPath === game.executablePath ? 'selected' : ''}>
                    ${exe.name} (${exe.fullPath})
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="win11-form-group">
              <label class="win11-form-label">Custom Launch Arguments</label>
              <input type="text" id="edit-launch-args" class="win11-form-input" placeholder="-dx11 -windowed" value="${game.launchArgs || ''}" />
            </div>

            <div style="display: flex; align-items: center; gap: 8px; margin-top: 6px;">
              <input type="checkbox" id="edit-run-admin" ${game.runAsAdmin ? 'checked' : ''} />
              <label for="edit-run-admin" style="font-size: 12.5px; color: var(--win11-text-secondary); cursor: pointer;">
                Run as Administrator (required for some cracked games)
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

    document.getElementById('modal-close-btn').addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn').addEventListener('click', () => this.close());

    document.getElementById('btn-save-game-changes').addEventListener('click', async () => {
      const title = document.getElementById('edit-game-title').value.trim();
      const exeSelect = document.getElementById('select-executable');
      const exePath = exeSelect ? exeSelect.value : game.executablePath;
      const launchArgs = document.getElementById('edit-launch-args').value.trim();
      const runAsAdmin = document.getElementById('edit-run-admin').checked;

      game.title = title || game.title;
      game.executablePath = exePath || game.executablePath;
      game.launchArgs = launchArgs;
      game.runAsAdmin = runAsAdmin;

      await storageService.saveGame(game);
      this.showToast('Game Updated', `${game.title} settings saved.`);
      this.close();

      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated(game);
      }
    });

    document.getElementById('btn-delete-game').addEventListener('click', async () => {
      if (confirm(`Remove "${game.title}" from library? (Your game files on disk will NOT be deleted)`)) {
        await storageService.deleteGame(game.id);
        this.showToast('Game Removed', `${game.title} removed from library.`);
        this.close();
        if (typeof this.onLibraryUpdated === 'function') {
          this.onLibraryUpdated(null);
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // Settings Modal
  // --------------------------------------------------------------------------
  showSettingsModal() {
    if (!this.container) return;

    if (!authService.hasPermission(PERMISSIONS.CONFIGURE_SETTINGS)) {
      this.showToast('Akses Dibatasi', 'Pengaturan sistem dikunci untuk User Luar. Buka kunci dengan PIN Owner.');
      this.showRoleSwitchModal();
      return;
    }

    const settings = storageService.getSettings();

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog" style="max-width: 500px;">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">${i18n.t('settings_title')}</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
          </div>
          <div class="win11-dialog-body">
            <!-- Full Localization / Language Selector -->
            <div class="win11-form-group" style="margin-bottom: 14px;">
              <label class="win11-form-label">${i18n.t('language_label')}</label>
              <select id="settings-language-select" class="win11-form-select">
                <option value="en" ${settings.language === 'en' ? 'selected' : ''}>English (US)</option>
                <option value="id" ${settings.language === 'id' ? 'selected' : ''}>Bahasa Indonesia</option>
              </select>
            </div>

            <!-- Custom Theme Accent Color Palette -->
            <div class="win11-form-group" style="margin-bottom: 16px;">
              <label class="win11-form-label">${i18n.t('theme_accent_label')}</label>
              <select id="settings-accent-select" class="win11-form-select">
                <option value="cyan" ${settings.themeAccent === 'cyan' ? 'selected' : ''}>${i18n.t('accent_cyan')}</option>
                <option value="blue" ${settings.themeAccent === 'blue' ? 'selected' : ''}>${i18n.t('accent_blue')}</option>
                <option value="green" ${settings.themeAccent === 'green' ? 'selected' : ''}>${i18n.t('accent_green')}</option>
                <option value="amber" ${settings.themeAccent === 'amber' ? 'selected' : ''}>${i18n.t('accent_amber')}</option>
              </select>
            </div>

            <div style="margin-bottom: 16px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
              <h4 style="font-size: 12px; color: var(--win11-text-tertiary); text-transform: uppercase;">
                ${i18n.t('configured_folders')}
              </h4>
              <div id="settings-folders-list" style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">
                ${settings.libraryFolders.length === 0 ? `
                  <div style="color: var(--win11-text-tertiary); font-size: 12.5px;">${i18n.t('no_folders_added')}</div>
                ` : settings.libraryFolders.map(folder => `
                  <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3); padding: 10px 14px; border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
                    <span style="font-size: 12.5px; color: var(--win11-text-primary);">${folder}</span>
                    <button class="win11-btn-standard btn-remove-folder" data-folder="${folder}" style="padding: 3px 8px; font-size: 11px; color: #ff99a4;">Remove</button>
                  </div>
                `).join('')}
              </div>

              <div style="margin-top: 10px;">
                <button class="win11-btn-primary" id="btn-settings-add-dir" style="width: 100%;">+ ${i18n.t('add_directory')}</button>
              </div>
            </div>

            <!-- RBAC & Profile Management Section -->
            <div style="border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px; margin-top: 16px;">
              <h4 style="font-size: 12px; color: var(--win11-text-tertiary); text-transform: uppercase; margin-bottom: 8px;">
                ${i18n.t('rbac_title')}
              </h4>
              <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.2); padding: 10px 12px; border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke); margin-bottom: 10px;">
                <div>
                  <div style="font-size: 12.5px; font-weight: 600; color: #fff;">${i18n.t('status_owner')}</div>
                  <div style="font-size: 11.5px; color: var(--win11-text-secondary);">${i18n.t('pin_active')}: ****</div>
                </div>
                <button class="win11-btn-standard" id="btn-open-rbac-switch" style="font-size: 11.5px; padding: 5px 10px;">
                  ${i18n.t('change_profile')}
                </button>
              </div>
            </div>
          </div>
          <div class="win11-dialog-footer">
            <button class="win11-btn-standard" id="modal-cancel-btn">Close</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn').addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn').addEventListener('click', () => this.close());

    document.getElementById('btn-open-rbac-switch')?.addEventListener('click', () => {
      this.close();
      this.showRoleSwitchModal();
    });

    document.getElementById('btn-settings-add-dir').addEventListener('click', async () => {
      this.close();
      this.showAddGameModal();
    });

    const langSelect = document.getElementById('settings-language-select');
    langSelect?.addEventListener('change', async (e) => {
      const newLang = e.target.value;
      await storageService.saveSettings({ language: newLang });
      i18n.setLanguage(newLang);
      this.showToast(newLang === 'id' ? 'Bahasa Diubah' : 'Language Changed', newLang === 'id' ? 'Bahasa antarmuka diatur ke Bahasa Indonesia.' : 'Interface language updated to English.');
      this.showSettingsModal();
      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated();
      }
    });

    const accentSelect = document.getElementById('settings-accent-select');
    accentSelect?.addEventListener('change', async (e) => {
      const newAccent = e.target.value;
      await storageService.saveSettings({ themeAccent: newAccent });
      document.body.className = newAccent === 'cyan' ? '' : `theme-${newAccent}`;
      this.showToast('Theme Accent', `Accent color updated to ${newAccent}.`);
    });

    const removeBtns = document.querySelectorAll('.btn-remove-folder');
    removeBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const folder = e.currentTarget.dataset.folder;
        await storageService.removeLibraryFolder(folder);
        this.showSettingsModal();
      });
    });
  }

  // --------------------------------------------------------------------------
  // RBAC Profile Switcher Modal (ContentDialog)
  // --------------------------------------------------------------------------
  showRoleSwitchModal() {
    if (!this.container) return;

    const currentRole = authService.getCurrentRole();
    const isAdmin = authService.isAdmin();

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop" id="modal-backdrop">
        <div class="win11-dialog" style="max-width: 460px;">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Manajemen Profil & Akses RBAC</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
          </div>
          <div class="win11-dialog-body">
            <!-- Active Profile Card -->
            <div style="background: rgba(0, 0, 0, 0.28); border: 1px solid var(--win11-subtle-stroke); border-radius: var(--win11-radius-control); padding: 14px; margin-bottom: 16px;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <div>
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--win11-text-tertiary);">Profil Aktif Saat Ini</div>
                  <div style="font-size: 16px; font-weight: 750; color: #fff; margin-top: 2px;">
                    ${isAdmin ? 'Owner (Administrator)' : 'User Luar (Guest / Player)'}
                  </div>
                </div>
                <span class="win11-profile-badge ${isAdmin ? 'admin' : 'guest'}" style="cursor: default;">
                  <span class="profile-role-dot"></span>
                  <span>${isAdmin ? 'Owner' : 'User Luar'}</span>
                </span>
              </div>
              <p style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 10px; line-height: 1.45;">
                ${isAdmin
                  ? 'Sebagai Owner, Anda memiliki akses penuh ke pengaturan sistem, pemindaian folder, edit/hapus game, dan restore save data.'
                  : 'Sebagai User Luar, Anda dapat memainkan seluruh game dan membuat backup save, tanpa risiko mengubah konfigurasi folder atau menghapus pustaka game.'}
              </p>
            </div>

            <!-- Role Action Switch Section -->
            ${isAdmin ? `
              <div style="display: flex; flex-direction: column; gap: 10px;">
                <button class="win11-btn-standard" id="btn-switch-to-guest" style="padding: 11px 16px; justify-content: center; font-weight: 600;">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                  </svg>
                  <span>Beralih ke Mode "User Luar" (Guest)</span>
                </button>
              </div>

              <!-- Collapsible Change PIN Section -->
              <div style="margin-top: 16px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
                <div style="font-size: 12px; font-weight: 650; color: #fff; margin-bottom: 8px;">Ubah PIN Pengaman Admin (Default: 1234)</div>
                <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                  <input type="password" id="input-old-pin" class="win11-search-input" placeholder="PIN Lama..." style="flex: 1;" maxlength="8" />
                  <input type="password" id="input-new-pin" class="win11-search-input" placeholder="PIN Baru (min 4 digit)..." style="flex: 1;" maxlength="8" />
                </div>
                <button class="win11-btn-standard" id="btn-save-pin" style="width: 100%; justify-content: center;">
                  <span>Perbarui PIN Admin</span>
                </button>
                <div id="pin-change-status" style="font-size: 11.5px; margin-top: 6px; display: none;"></div>
              </div>
            ` : `
              <div style="display: flex; flex-direction: column; gap: 10px;">
                <label style="font-size: 12px; color: var(--win11-text-secondary);">Masukkan PIN Admin untuk beralih kembali ke mode Owner:</label>
                <input type="password" id="input-admin-pin" class="win11-search-input" placeholder="Ketik PIN Admin (default: 1234)..." maxlength="8" autofocus />
                <div id="role-switch-error" style="font-size: 12px; color: #ff99a4; display: none;"></div>
                <button class="win11-btn-primary" id="btn-switch-to-admin" style="padding: 11px 16px; justify-content: center; font-weight: 600;">
                  <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                  </svg>
                  <span>Buka Akses Owner</span>
                </button>
              </div>
            `}
          </div>
          <div class="win11-dialog-footer">
            <button class="win11-btn-standard" id="modal-cancel-btn">Tutup</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn')?.addEventListener('click', () => this.close());

    if (isAdmin) {
      document.getElementById('btn-switch-to-guest')?.addEventListener('click', async () => {
        await authService.switchRole(ROLES.GUEST);
        this.showToast('Mode User Luar Aktif', 'Pustaka game kini dalam mode aman untuk user luar.');
        this.close();
      });

      document.getElementById('btn-save-pin')?.addEventListener('click', async () => {
        const oldPin = document.getElementById('input-old-pin')?.value;
        const newPin = document.getElementById('input-new-pin')?.value;
        const statusEl = document.getElementById('pin-change-status');
        const res = await authService.updateAdminPin(oldPin, newPin);
        if (statusEl) {
          statusEl.style.display = 'block';
          if (res.success) {
            statusEl.style.color = '#34f2a3';
            statusEl.textContent = 'PIN Admin berhasil diperbarui!';
            document.getElementById('input-old-pin').value = '';
            document.getElementById('input-new-pin').value = '';
          } else {
            statusEl.style.color = '#ff99a4';
            statusEl.textContent = res.error;
          }
        }
      });
    } else {
      const pinInput = document.getElementById('input-admin-pin');
      const switchBtn = document.getElementById('btn-switch-to-admin');
      const errorEl = document.getElementById('role-switch-error');

      const attemptSwitch = async () => {
        const pin = pinInput?.value;
        const res = await authService.switchRole(ROLES.ADMIN, pin);
        if (res.success) {
          this.showToast('Selamat Datang Owner', 'Akses penuh dan pengaturan telah dibuka.');
          this.close();
        } else {
          if (errorEl) {
            errorEl.style.display = 'block';
            errorEl.textContent = res.error || 'PIN Admin salah.';
          }
        }
      };

      switchBtn?.addEventListener('click', attemptSwitch);
      pinInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') attemptSwitch();
      });
    }
  }

  // --------------------------------------------------------------------------
  // Keyboard Shortcuts Cheatsheet Modal (ContentDialog)
  // --------------------------------------------------------------------------
  showShortcutsModal() {
    if (!this.container) return;

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop" id="modal-backdrop">
        <div class="win11-dialog" style="max-width: 580px;">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Keyboard Shortcuts & Navigation</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)">
              <svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;">
                <path d="M1 1l8 8m0-8L1 9"/>
              </svg>
            </button>
          </div>
          <div class="win11-dialog-body" style="padding: 16px 20px;">
            <p style="font-size: 12.5px; color: var(--win11-text-secondary); margin-bottom: 12px;">
              Vapor Launcher dirancang dengan navigasi keyboard-first untuk kecepatan akses:
            </p>

            <table class="win11-shortcut-table">
              <tbody>
                <tr>
                  <td><kbd class="shortcut-kbd">Ctrl</kbd> + <kbd class="shortcut-kbd">K</kbd> / <kbd class="shortcut-kbd">P</kbd></td>
                  <td>Buka Wox Spotlight Command Palette</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">Ctrl</kbd> + <kbd class="shortcut-kbd">B</kbd></td>
                  <td>Ciutkan / Buka Navigation Pane (Sidebar)</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">/</kbd> atau <kbd class="shortcut-kbd">Ctrl</kbd> + <kbd class="shortcut-kbd">F</kbd></td>
                  <td>Fokus ke Kotak Pencarian Judul</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">F5</kbd> atau <kbd class="shortcut-kbd">Ctrl</kbd> + <kbd class="shortcut-kbd">R</kbd></td>
                  <td>Pindai Ulang Direktori Library (Rescan)</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">?</kbd> atau <kbd class="shortcut-kbd">F1</kbd></td>
                  <td>Buka Bantuan Pintasan Keyboard ini</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">Esc</kbd></td>
                  <td>Tutup Modal / Command Palette / Kembali ke Library</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">Space</kbd> <em>(Detail View)</em></td>
                  <td>Jalankan / Hentikan Game Aktif</td>
                </tr>
                <tr>
                  <td><kbd class="shortcut-kbd">&gt;</kbd> <em>(Command Palette)</em></td>
                  <td>Filter Mode Perintah Sistem (&gt;play, &gt;saves, &gt;folder, dll.)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="win11-dialog-footer">
            <button class="win11-btn-primary" id="modal-ok-btn" style="min-width: 80px;">Tutup</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-ok-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') this.close();
    });
  }
}
