/**
 * Vapor UI - Windows 11 Fluent ContentDialog & Modals Component
 * (Inspired by bdlukaa/fluent_ui ContentDialog)
 * Manages modal dialogs for Directory Scanning, Game Management, Artwork Customization, and Settings.
 */

import { storageService } from '../services/storage.js';
import { scannerService } from '../services/scanner.js';
import { metadataService } from '../services/metadata.js';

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

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop" id="modal-backdrop">
        <div class="win11-dialog">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Scan Game Directories</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 4px 8px; font-size: 14px;">✕</button>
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
        const line = document.createElement('div');
        line.textContent = `+ Added: ${candidate.title} (${candidate.executablePath.replace(/^.*[\\\/]/, '')})`;
        scanLog.appendChild(line);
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
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 4px 8px; font-size: 14px;">✕</button>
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

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Settings: ${game.title}</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 4px 8px; font-size: 14px;">✕</button>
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

    const settings = storageService.getSettings();

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Launcher Settings</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 4px 8px; font-size: 14px;">✕</button>
          </div>
          <div class="win11-dialog-body">
            <h4 style="font-size: 12px; color: var(--win11-text-tertiary); text-transform: uppercase;">
              Configured Game Folders
            </h4>
            <div id="settings-folders-list" style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">
              ${settings.libraryFolders.length === 0 ? `
                <div style="color: var(--win11-text-tertiary); font-size: 12.5px;">No game folders added yet.</div>
              ` : settings.libraryFolders.map(folder => `
                <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(0,0,0,0.3); padding: 10px 14px; border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
                  <span style="font-size: 12.5px; color: var(--win11-text-primary);">${folder}</span>
                  <button class="win11-btn-standard btn-remove-folder" data-folder="${folder}" style="padding: 3px 8px; font-size: 11px; color: #ff99a4;">Remove</button>
                </div>
              `).join('')}
            </div>

            <div style="margin-top: 14px;">
              <button class="win11-btn-primary" id="btn-settings-add-dir" style="width: 100%;">+ Add Directory</button>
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

    document.getElementById('btn-settings-add-dir').addEventListener('click', async () => {
      this.close();
      this.showAddGameModal();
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
}
