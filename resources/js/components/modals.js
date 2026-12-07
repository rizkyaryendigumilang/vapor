/**
 * Vapor UI - Windows 11 Fluent ContentDialog & Modals Component
 * (Inspired by bdlukaa/fluent_ui ContentDialog)
 * Manages modal dialogs for Directory Scanning, Game Management, Artwork Customization, and Settings.
 */

import { storageService, APP_VERSION, DEFAULT_HOTKEYS } from '../services/storage.js';
import { scannerService } from '../services/scanner.js';
import { metadataService } from '../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../services/auth.js';
import { i18n, AVAILABLE_LANGUAGES } from '../services/i18n.js';
import { themeService } from '../services/theme.js';
import { controllerService } from '../services/controller.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../services/performance.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

const SETTINGS_NAV_CORE = [
  ['general', 'settings_nav_general', 'M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.3-.61-.22l-2.49 1c-.52-.4-1.08-.73-1.69-.98l-.38-2.65C14.46 2.18 14.25 2 14 2h-4c-.25 0-.46.18-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1c-.23-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64l2.11 1.65c-.04.32-.07.65-.07.98s.03.66.07.98l-2.11 1.65c-.19.15-.24.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1c.23.09.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.65zM12 15.5c-1.93 0-3.5-1.57-3.5-3.5s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5z'],
  ['appearance', 'settings_nav_appearance', 'M12 3c-4.97 0-9 4.03-9 9 0 2.12.74 4.07 1.97 5.61L4.35 19.4c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l1.9-1.9C9.22 19.64 10.57 20 12 20c4.97 0 9-4.03 9-9s-4.03-9-9-9zm0 15c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z'],
  ['library', 'settings_nav_library', 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z'],
  ['shortcuts', 'settings_nav_shortcuts', 'M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z'],
  ['controller', 'settings_nav_controller', 'M15 7.5V2H9v5.5l3 3 3-3zM7.5 9H2v6h5.5l3-3-3-3zM9 16.5V22h6v-5.5l-3-3-3 3zM16.5 9l-3 3 3 3H22V9h-5.5z'],
  ['updates', 'settings_nav_updates', 'M21 10.12h-6.78l2.74-2.82c-2.73-2.7-7.15-2.8-9.88-.1-2.73 2.71-2.73 7.08 0 9.79 2.73 2.71 7.15 2.71 9.88 0C18.32 15.65 19 14.08 19 12.1h2c0 1.98-.88 4.35-2.66 6.14-3.51 3.5-9.2 3.5-12.71 0-3.51-3.5-3.51-9.19 0-12.69 3.51-3.5 9.2-3.5 12.71 0l2.66-2.76v7.33z']
];
const SETTINGS_NAV_ADVANCED = [
  ['account', 'settings_nav_account', 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'],
  ['backup', 'settings_nav_backup', 'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z'],
  ['diagnostics', null, 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-4-4 1.41-1.41L12 14.17l5.59-5.59L19 10l-7 7z', 'Diagnostics & Hardware'],
  ['launcher', 'settings_nav_launcher', 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z'],
  ['notifications', 'settings_nav_notifications', 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z'],
  ['privacy', 'settings_nav_privacy', 'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z'],
  ['about', 'settings_nav_about', 'M11 17h2v-6h-2v6zm1-15C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM11 9h2V7h-2v2z']
];
const ADVANCED_TAB_IDS = new Set(SETTINGS_NAV_ADVANCED.map(([id]) => id));
const THEME_MODES = [
  ['dark', 'mode_dark', 'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z'],
  ['light', 'mode_light', 'M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z'],
  ['system', 'mode_system', 'M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z']
];
const HOTKEY_FIELDS = [
  ['commandPalette', 'hotkey-command-palette', 'Spotlight / Search', 'Pencarian cepat game'],
  ['spotlight', 'hotkey-spotlight', 'Command Palette', 'Perintah sistem'],
  ['toggleSidebar', 'hotkey-sidebar', 'Toggle Sidebar', 'Ciutkan menu kiri'],
  ['rescan', 'hotkey-rescan', 'Pindai Library (Rescan)', 'Scan folder disk'],
  ['focusSearch', 'hotkey-search', 'Focus Search', 'Jump to library search bar'],
  ['toggleTheme', 'hotkey-theme', 'Toggle Theme', 'Switch Dark / Light mode'],
  ['fullscreen', 'hotkey-fullscreen', 'Fullscreen', 'Fullscreen toggle']
];
const CHEATSHEET_ROWS = [
  ['Jalankan / Hentikan Game Aktif:', 'Space'],
  ['Kembali / Tutup Dialog:', 'Esc'],
  ['Buka Pengaturan (Settings):', 'Ctrl + ,'],
  ['Bantuan Pintasan:', '? / F1']
];
const DS4_SWATCHES = [
  ['#0078d4', 'PlayStation Blue'],
  ['#e81123', 'Aggressive Red'],
  ['#107c10', 'Xbox Green'],
  ['#881798', 'Neon Purple'],
  ['#34f2e8', 'Fluent Cyan']
];
const renderSettingCheck = (id, checked, text) => `
  <label style="display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--win11-text-secondary); cursor: pointer;">
    <input type="checkbox" id="${id}" ${checked ? 'checked' : ''} />
    <span>${text}</span>
  </label>`;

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
        <div style="font-size: 13px; font-weight: 700; color: var(--win11-text-primary);">${escapeHtml(title)}</div>
        <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">${escapeHtml(message)}</div>
      </div>
    `;

    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = 'opacity 0.25s';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 4000);
  }

  /**
   * Windows 11 Fluent ContentDialog for Confirmations
   * Returns a Promise<boolean> resolving to true on confirm, false on cancel.
   */
  showConfirmDialog({
    title = 'Confirm Action',
    message = 'Are you sure you want to continue?',
    subtext = '',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDestructive = false
  } = {}) {
    return new Promise((resolve) => {
      if (!this.container) {
        resolve(false);
        return;
      }

      this.container.innerHTML = `
        <div class="win11-dialog-backdrop" id="modal-confirm-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-confirm-title">
          <div class="win11-dialog win11-dialog-confirm" style="max-width: 440px; border-radius: var(--win11-radius-card);">
            <div class="win11-dialog-header">
              <div style="display: flex; align-items: center; gap: 10px;">
                ${isDestructive ? `
                  <svg style="width: 18px; height: 18px; fill: #ff99a4;" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                  </svg>
                ` : `
                  <svg style="width: 18px; height: 18px; fill: var(--win11-accent);" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M11 17h2v-6h-2v6zm1-15C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM11 9h2V7h-2v2z"/>
                  </svg>
                `}
                <h2 class="win11-dialog-title" id="modal-confirm-title" style="margin: 0; font-size: 15px;">${escapeHtml(title)}</h2>
              </div>
              <button type="button" class="win11-btn-standard" id="modal-confirm-close-btn" style="padding: 4px 7px;" title="Close (Esc)" aria-label="Close dialog">
                <svg viewBox="0 0 10 10" style="width: 9px; height: 9px; fill: none; stroke: currentColor; stroke-width: 1.2;" aria-hidden="true"><path d="M1 1l8 8m0-8L1 9"/></svg>
              </button>
            </div>
            <div class="win11-dialog-body" style="padding: 18px 20px 22px 20px;">
              <div style="font-size: 13.5px; color: var(--win11-text-primary); line-height: 1.5; font-weight: 550; white-space: pre-line;">
                ${escapeHtml(message)}
              </div>
              ${subtext ? `
                <div style="font-size: 11.5px; color: var(--win11-text-tertiary); line-height: 1.45; margin-top: 6px;">
                  ${escapeHtml(subtext)}
                </div>
              ` : ''}
            </div>
            <div class="win11-dialog-footer" style="padding: 12px 20px; gap: 10px;">
              <button type="button" class="win11-btn-standard" id="modal-confirm-cancel-btn">${escapeHtml(cancelText)}</button>
              <button type="button" class="${isDestructive ? 'win11-btn-danger' : 'win11-btn-primary'}" id="modal-confirm-ok-btn">
                ${escapeHtml(confirmText)}
              </button>
            </div>
          </div>
        </div>
      `;

      let resolved = false;
      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup(false);
        } else if (e.key === 'Enter' && !isDestructive) {
          e.preventDefault();
          cleanup(true);
        }
      };

      const cleanup = (val) => {
        if (resolved) return;
        resolved = true;
        if (typeof document !== 'undefined' && document.removeEventListener) {
          document.removeEventListener('keydown', onKeyDown);
        }
        this.close();
        resolve(val);
      };

      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('keydown', onKeyDown);
      }

      const okBtn = document.getElementById('modal-confirm-ok-btn');
      const cancelBtn = document.getElementById('modal-confirm-cancel-btn');
      okBtn?.addEventListener('click', () => cleanup(true));
      cancelBtn?.addEventListener('click', () => cleanup(false));
      document.getElementById('modal-confirm-close-btn')?.addEventListener('click', () => cleanup(false));
      document.getElementById('modal-confirm-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-confirm-backdrop') cleanup(false);
      });

      // Focus safe default: Cancel on destructive actions, Confirm otherwise
      setTimeout(() => {
        const focusTarget = isDestructive ? cancelBtn : okBtn;
        focusTarget?.focus?.();
      }, 20);
    });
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
            <button class="win11-btn-standard" id="modal-cancel-btn">Close</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn')?.addEventListener('click', () => this.close());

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
        this.showToast('Enter Folder Path', 'Type or paste your game directory path below, then click Scan.');
        return;
      }

      if (selectedFolder) {
        await this.runScanOnFolder(selectedFolder);
      }
    });

    document.getElementById('btn-modal-preset-steam')?.addEventListener('click', async () => {
      const detected = await scannerService.detectInstalledPlatforms();
      await this.runScanOnFolder(detected.steam.commonPath);
    });

    document.getElementById('btn-modal-preset-d')?.addEventListener('click', async () => {
      const detected = await scannerService.detectInstalledPlatforms();
      await this.runScanOnFolder(detected.recomp.clientPath);
    });

    // Manual Folder Input
    document.getElementById('btn-manual-add')?.addEventListener('click', async () => {
      const input = document.getElementById('manual-folder-input');
      const folderPath = input?.value.trim() || '';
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
        const coverSrc = candidate.coverUrl || (candidate.appId ? `https://shared.steamstatic.com/store_item_assets/steam/apps/${candidate.appId}/library_600x900_2x.jpg` : '');
        item.innerHTML = `
          ${coverSrc ? `<img src="${safeUrl(coverSrc, '/icons/appIcon.png')}" onerror="this.style.display='none'" style="width: 26px; height: 38px; object-fit: cover; border-radius: 2px; box-shadow: 0 2px 6px rgba(0,0,0,0.4);" alt="${escapeHtml(candidate.title)} cover" />` : ''}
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
    if (typeof this.onLibraryUpdated === 'function') {
      this.onLibraryUpdated();
    }

    if (statusText) {
      statusText.textContent = foundCount > 0
        ? `Scan selesai. Ditemukan ${foundCount} game.`
        : 'Scan selesai. Tidak ditemukan file game .exe di folder ini.';
    }
    this.showToast('Scan Selesai', foundCount > 0
      ? `Berhasil menambahkan ${foundCount} game ke pustaka.`
      : 'Tidak ada game baru yang terdeteksi di direktori ini.');
  }

  // --------------------------------------------------------------------------
  // Edit Artwork & Description Modal
  // --------------------------------------------------------------------------
  showEditArtworkModal(game) {
    if (!this.container || !game) return;

    const defaultSource = metadataService.isLikelyConsoleOrRecompGame(game) ? 'recomp' : 'all';

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog" style="width: 720px;">
          <div class="win11-dialog-header">
            <h2 class="win11-dialog-title">Edit Artwork & Info: ${game.title}</h2>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
          </div>
          <div class="win11-dialog-body">
            <!-- Search Online Covers Section -->
            <div class="win11-form-group">
              <label class="win11-form-label">Search Online Covers (Steam & Recomp Switch / Console)</label>
              <div style="display: flex; gap: 8px;">
                <input type="text" id="cover-search-query" class="win11-form-input" style="flex: 1;" value="${game.cleanTitle || game.title}" placeholder="e.g. Legend of Zelda, Super Mario Odyssey, Elden Ring..." />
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

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn')?.addEventListener('click', () => this.close());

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
          <img src="${safeUrl(res.coverUrl, '/icons/appIcon.png')}" alt="${escapeHtml(res.name)} cover" style="width: 100%; aspect-ratio: 2/3; object-fit: cover; display: block;" onerror="this.src='/icons/appIcon.png'" />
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
            this.showToast('Cover Load Error', `Could not read local image: ${err?.message || err}`);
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

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn')?.addEventListener('click', () => this.close());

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
      this.showToast('Game Updated', `${game.title} settings saved.`);
      this.close();

      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated(game);
      }
    });

    document.getElementById('btn-delete-game')?.addEventListener('click', async () => {
      const confirmed = await this.showConfirmDialog({
        title: 'Remove from Library',
        message: `Remove "${game.title}" from your Vapor library?`,
        subtext: 'Game files on your disk will NOT be deleted. You can re-add this title anytime.',
        confirmText: 'Remove Game',
        cancelText: 'Cancel',
        isDestructive: true
      });
      if (confirmed) {
        await storageService.deleteGame(game.id);
        this.showToast('Game Removed', `${game.title} was removed from your library.`);
        this.close();
        if (typeof this.onLibraryUpdated === 'function') {
          this.onLibraryUpdated(null);
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // Steam-Style Settings Modal with DS4Windows & Keyboard Macros
  // --------------------------------------------------------------------------
  showSettingsModal(initialTab = 'appearance') {
    if (!this.container) return;

    if (!authService.hasPermission(PERMISSIONS.CONFIGURE_SETTINGS)) {
      this.showToast('Akses Dibatasi', 'Pengaturan sistem dikunci untuk User Luar. Buka kunci dengan PIN Owner.');
      this.showRoleSwitchModal();
      return;
    }

    const settings = storageService.getSettings();
    const currentHotkeys = { ...DEFAULT_HOTKEYS, ...(settings.hotkeys || {}) };
    const isAdmin = authService.isAdmin();
    const currentUser = authService.getCurrentUser();
    const allUsers = authService.getAllUsers();
    const connectedControllers = controllerService.getConnectedControllers();
    const activeProfile = controllerService.getActiveProfile();
    const macroSchemes = controllerService.getMacroSchemes();
    const specs = performanceService.hardwareSpecs || FALLBACK_HARDWARE_SPECS;

    this.container.innerHTML = `
      <div class="win11-dialog-backdrop">
        <div class="win11-dialog steam-settings-dialog">
          <!-- Steam Settings Titlebar Header -->
          <div class="steam-settings-header">
            <div style="display: flex; align-items: center; gap: 10px;">
              <svg viewBox="0 0 24 24" style="width: 18px; height: 18px; fill: var(--win11-accent);">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
              <h2 class="win11-dialog-title" style="margin: 0; font-size: 15px;">Settings</h2>
            </div>
            <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="Close (Esc)">
              <svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg>
            </button>
          </div>

          <!-- Main 2-Column Steam Layout -->
          <div class="steam-settings-main">
            <!-- Left Navigation Sidebar -->
            <div class="steam-settings-sidebar">
              <div style="padding: 0 6px 8px;">
                <input type="text" id="settings-nav-search" class="win11-form-input" placeholder="Filter settings..." aria-label="Filter settings categories" style="font-size: 11.5px; padding: 6px 9px;" />
              </div>
              <div class="settings-nav-group-label" style="font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: var(--win11-text-tertiary); padding: 4px 10px 6px;">
                Core
              </div>
              ${SETTINGS_NAV_CORE.map(([id, key, d]) => `
                <button type="button" class="steam-settings-nav-item ${initialTab === id ? 'active' : ''}" data-tab="${id}">
                  <svg viewBox="0 0 24 24"><path d="${d}"/></svg>
                  <span>${i18n.t(key)}</span>
                </button>`).join('')}

              <button type="button" id="btn-toggle-advanced-settings" style="background: transparent; border: none; color: var(--win11-text-tertiary); font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; padding: 12px 10px 6px; text-align: left; cursor: pointer; display: flex; align-items: center; justify-content: space-between; width: 100%;">
                <span>Advanced & System</span>
                <span id="advanced-settings-chevron">${ADVANCED_TAB_IDS.has(initialTab) ? '▾' : '▸'}</span>
              </button>
              <div id="settings-advanced-group" style="display: ${ADVANCED_TAB_IDS.has(initialTab) ? 'flex' : 'none'}; flex-direction: column; gap: 2px;">
                ${SETTINGS_NAV_ADVANCED.map(([id, key, d, fallback]) => `
                  <button type="button" class="steam-settings-nav-item ${initialTab === id ? 'active' : ''}" data-tab="${id}">
                    <svg viewBox="0 0 24 24"><path d="${d}"/></svg>
                    <span>${key ? i18n.t(key) : fallback}</span>
                  </button>`).join('')}
              </div>
            </div>

            <!-- Right Content Container -->
            <div class="steam-settings-content" id="steam-settings-content">
              <!-- TAB 1: ACCOUNT -->
              <div id="tab-pane-account" class="steam-tab-pane" style="display: ${initialTab === 'account' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Account & Access Control (RBAC)</h3>
                  <div class="steam-section-desc">Decoupled identity authentication (GitHub OAuth) and application permission management.</div>
                </div>

                <!-- Profile Card -->
                <div class="steam-card">
                  <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 14px;">
                      ${currentUser.avatarUrl ? `
                        <img src="${safeUrl(currentUser.avatarUrl, '/icons/appIcon.png')}" alt="${escapeHtml(currentUser.displayName || currentUser.username || 'User')} avatar" style="width: 50px; height: 50px; border-radius: 50%; object-fit: cover; border: 2px solid var(--win11-accent);" />
                      ` : `
                        <div style="width: 50px; height: 50px; border-radius: 50%; background: linear-gradient(135deg, var(--win11-accent), #0f6cbd); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; color: #fff;">
                          ${(currentUser.username || 'U')[0].toUpperCase()}
                        </div>
                      `}
                      <div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                          <div style="font-size: 15px; font-weight: 700; color: var(--win11-text-primary);">${escapeHtml(currentUser.displayName || currentUser.username)}</div>
                          <span class="win11-profile-badge ${isAdmin ? 'admin' : 'guest'}" style="font-size: 10.5px; padding: 2px 7px;">
                            ${authService.getRoleDisplayName(currentUser.role)}
                          </span>
                        </div>
                        <div style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 3px;">
                          ${currentUser.provider === 'github' ? `GitHub Identity: @${escapeHtml(currentUser.username)} (${escapeHtml(currentUser.email || '')})` : 'Local Offline Identity &bull; Administrator PIN Protected'}
                        </div>
                      </div>
                    </div>
                    <div style="display: flex; gap: 8px; align-items: center;">
                      ${currentUser.provider === 'github' ? `
                        <button class="win11-btn-standard" id="btn-github-logout" style="font-size: 12px; padding: 6px 12px; color: #ff99a4;">
                          Sign Out GitHub
                        </button>
                      ` : `
                        <button class="win11-btn-primary" id="btn-github-login" style="font-size: 12px; padding: 6px 12px; display: flex; align-items: center; gap: 6px;">
                          <svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor;"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
                          <span>Preview GitHub Sign-In (Offline Demo)</span>
                        </button>
                      `}
                      <button class="win11-btn-standard" id="btn-open-rbac-switch" style="font-size: 12px; padding: 6px 12px;">
                        ${i18n.t('change_profile')}
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Provisioned Users & Role Mapping Table -->
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">Provisioned Accounts & Role Mapping</div>
                  <div style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 2px;">
                    GitHub verifies identity; application RBAC authorizes permissions. New external logins receive default safe roles.
                  </div>
                  <table class="macro-table" style="margin-top: 8px;">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Provider</th>
                        <th>Role</th>
                        <th>Permissions Summary</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${allUsers.map(u => `
                        <tr>
                          <td><strong>${escapeHtml(u.displayName || u.username)}</strong></td>
                          <td><span class="macro-badge">${u.provider === 'github' ? 'GitHub OAuth' : 'Local System'}</span></td>
                          <td>
                            <span class="win11-profile-badge ${u.role === 'admin' ? 'admin' : 'guest'}" style="font-size: 11px;">
                              ${authService.getRoleDisplayName(u.role)}
                            </span>
                          </td>
                          <td style="font-size: 11.5px; color: var(--win11-text-secondary);">
                            ${u.role === 'admin' ? 'Root (All Permissions & User Admin)' : (u.role === 'maintainer' ? 'Editor (Games, Folders & Snapshots)' : 'Player (Launch & Favorites Only)')}
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>

                <!-- Security PIN Card -->
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 4px;">Security PIN Configuration</div>
                  <div style="font-size: 12px; color: var(--win11-text-secondary); line-height: 1.45;">
                    The 4-digit PIN prevents guests and shared users from deleting games, editing executables, or modifying library folders.
                  </div>
                  <div style="display: flex; align-items: center; gap: 10px; margin-top: 8px;">
                    <span class="win11-profile-badge ${isAdmin ? 'admin' : 'guest'}">
                      <span class="profile-role-dot"></span>
                      <span>${i18n.t('pin_active')}: ****</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- TAB 2: APPEARANCE -->
              <div id="tab-pane-appearance" class="steam-tab-pane" style="display: ${initialTab === 'appearance' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">${i18n.t('settings_nav_appearance')}</h3>
                  <div class="steam-section-desc">Customize theme modes, color accents, UI scaling, and layout density.</div>
                </div>

                <!-- Color Mode -->
                <div class="win11-form-group">
                  <label class="win11-form-label">${i18n.t('theme_mode_label')}</label>
                  <div class="win11-theme-mode-segmented" id="settings-theme-segmented" role="radiogroup" aria-label="Theme Mode">
                    ${THEME_MODES.map(([mode, key, d]) => `
                      <button type="button" class="theme-mode-option ${(settings.themeMode || 'dark') === mode ? 'selected' : ''}" data-mode="${mode}">
                        <svg viewBox="0 0 24 24" class="theme-mode-icon"><path d="${d}"/></svg>
                        <span>${i18n.t(key)}</span>
                      </button>`).join('')}
                  </div>
                  <select id="settings-mode-select" class="win11-form-select" style="display: none;">
                    ${THEME_MODES.map(([mode, key]) => `<option value="${mode}" ${settings.themeMode === mode ? 'selected' : ''}>${i18n.t(key)}</option>`).join('')}
                  </select>
                </div>

                <!-- Theme Accent -->
                <div class="win11-form-group">
                  <label class="win11-form-label">${i18n.t('theme_accent_label')}</label>
                  <select id="settings-accent-select" class="win11-form-select">
                    ${['cyan', 'blue', 'green', 'amber'].map(a => `<option value="${a}" ${settings.themeAccent === a ? 'selected' : ''}>${i18n.t(`accent_${a}`)}</option>`).join('')}
                  </select>
                </div>

                <!-- UI Scale & Density -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                  <div class="win11-form-group">
                    <label class="win11-form-label">UI Scaling</label>
                    <select class="win11-form-select" id="settings-ui-scale">
                      <option value="100" ${Number(settings.uiScale || 100) === 100 ? 'selected' : ''}>100% (Default Standard)</option>
                      <option value="110" ${Number(settings.uiScale) === 110 ? 'selected' : ''}>110% (Comfortable Large)</option>
                      <option value="125" ${Number(settings.uiScale) === 125 ? 'selected' : ''}>125% (High DPI Display)</option>
                      <option value="90" ${Number(settings.uiScale) === 90 ? 'selected' : ''}>90% (Compact Density)</option>
                    </select>
                  </div>
                  <div class="win11-form-group">
                    <label class="win11-form-label">Layout Spacing</label>
                    <select class="win11-form-select" id="settings-layout-density">
                      <option value="comfortable" ${(settings.layoutDensity || 'comfortable') === 'comfortable' ? 'selected' : ''}>Comfortable (Spacious Fluent)</option>
                      <option value="compact" ${settings.layoutDensity === 'compact' ? 'selected' : ''}>Compact (Dense Grid)</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- TAB 3: GENERAL -->
              <div id="tab-pane-general" class="steam-tab-pane" style="display: ${initialTab === 'general' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">General Preferences</h3>
                  <div class="steam-section-desc">Manage startup behavior, system tray minimize actions, and language.</div>
                </div>
                <div class="win11-form-group">
                  <label class="win11-form-label">${i18n.t('language_label')}</label>
                  <select id="settings-language-select" class="win11-form-select">
                    ${AVAILABLE_LANGUAGES.map(lang => `
                      <option value="${lang.code}" ${settings.language === lang.code ? 'selected' : ''}>
                        ${lang.nativeName}
                      </option>
                    `).join('')}
                  </select>
                </div>
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">System Tray & Launch Behavior</div>
                  <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 6px;">
                    ${renderSettingCheck('check-minimize-on-launch', Boolean(settings.minimizeOnLaunch), 'Minimize Vapor to System Tray when a game launches (auto-restores on exit)')}
                    ${renderSettingCheck('check-close-to-tray', settings.closeToTray !== false, 'Closing the window minimizes Vapor to the System Tray')}
                    ${renderSettingCheck('check-autoscan-startup', settings.autoScanOnStartup !== false, 'Auto-scan configured game folders on startup')}
                  </div>
                </div>
              </div>

              <!-- TAB 4: NOTIFICATIONS -->
              <div id="tab-pane-notifications" class="steam-tab-pane" style="display: ${initialTab === 'notifications' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Notifications & Audio</h3>
                  <div class="steam-section-desc">Configure in-game notifications, playtime milestones, and battery alerts.</div>
                </div>
                <div class="steam-card">
                  <div style="display: flex; flex-direction: column; gap: 12px;">
                    ${renderSettingCheck('check-notif-launch', settings.notifications?.launchBanner !== false, 'Show desktop banner when a game starts')}
                    ${renderSettingCheck('check-notif-milestones', settings.notifications?.playtimeMilestones !== false, 'Playtime milestones (notify after every 1 hour played)')}
                    ${renderSettingCheck('check-notif-battery', settings.notifications?.lowBattery !== false, 'Controller low-battery warning alert (&lt; 15%)')}
                    ${renderSettingCheck('check-notif-chime', settings.notifications?.chime !== false, 'Play subtle Windows 11 notification chime')}
                  </div>
                </div>
              </div>

              <!-- TAB 5: LAUNCHER -->
              <div id="tab-pane-launcher" class="steam-tab-pane" style="display: ${initialTab === 'launcher' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Launcher & Execution Engine</h3>
                  <div class="steam-section-desc">Hardware acceleration, default launch arguments, and process prioritization.</div>
                </div>
                <div class="steam-card">
                  ${renderSettingCheck('check-gpu-accel', settings.gpuAcceleration !== false, 'GPU Hardware Acceleration (Enables 60fps animations & smooth carousels)')}
                  <div class="win11-form-group" style="margin-top: 8px;">
                    <label class="win11-form-label" for="settings-global-launch-args">Global Default Launch Arguments</label>
                    <input type="text" id="settings-global-launch-args" class="win11-form-input" placeholder="-novid -nointro -high" value="${escapeHtml(settings.globalLaunchArgs || '')}" />
                  </div>
                  <div class="win11-form-group">
                    <label class="win11-form-label" for="settings-default-priority">Process Execution Priority</label>
                    <select id="settings-default-priority" class="win11-form-select">
                      <option value="Normal" ${(settings.defaultPriority || 'Normal') === 'Normal' ? 'selected' : ''}>Normal Priority (Default)</option>
                      <option value="AboveNormal" ${settings.defaultPriority === 'AboveNormal' ? 'selected' : ''}>Above Normal (Enhance game responsiveness)</option>
                      <option value="High" ${settings.defaultPriority === 'High' ? 'selected' : ''}>High Priority</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- TAB 6: LIBRARY -->
              <div id="tab-pane-library" class="steam-tab-pane" style="display: ${initialTab === 'library' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Library & Directory Management</h3>
                  <div class="steam-section-desc">Manage game scan directories and automatic poster synchronization.</div>
                </div>
                <div class="steam-card">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary);">${i18n.t('configured_folders')}</div>
                    <button class="win11-btn-primary" id="btn-settings-add-dir" style="font-size: 11.5px; padding: 4px 10px;">+ ${i18n.t('add_directory')}</button>
                  </div>
                  <div id="settings-folders-list" style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">
                    ${settings.libraryFolders.length === 0 ? `
                      <div style="color: var(--win11-text-tertiary); font-size: 12.5px;">${i18n.t('no_folders_added')}</div>
                    ` : settings.libraryFolders.map(folder => `
                      <div style="display: flex; justify-content: space-between; align-items: center; background: var(--win11-bg-layer); padding: 10px 14px; border-radius: var(--win11-radius-control); border: 1px solid var(--win11-subtle-stroke);">
                        <span style="font-size: 12.5px; color: var(--win11-text-primary);">${escapeHtml(folder)}</span>
                        <button class="win11-btn-standard btn-remove-folder" data-folder="${escapeHtml(folder)}" style="padding: 3px 8px; font-size: 11px; color: #ff99a4;">Remove</button>
                      </div>
                    `).join('')}
                  </div>
                </div>
                <div class="steam-card">
                  ${renderSettingCheck('check-library-autoscan', settings.autoScanOnStartup !== false, 'Automatically scan folders for newly added games on launch')}
                  ${renderSettingCheck('check-library-autofetch', settings.autoFetchCovers !== false, 'Auto-fetch official high-res Steam box arts and hero banners')}
                </div>
              </div>

              <!-- TAB 7: SHORTCUTS & KEYBOARD MACROS -->
              <div id="tab-pane-shortcuts" class="steam-tab-pane" style="display: ${initialTab === 'shortcuts' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">${i18n.t('settings_nav_shortcuts') || 'Shortcuts & Keyboard Macro Engine'}</h3>
                  <div class="steam-section-desc">Atur dan sesuaikan kombinasi tombol pintasan global, navigasi launcher, serta skema makro keyboard.</div>
                </div>

                <!-- Adjustable Global Hotkeys Card -->
                <div class="steam-card">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
                    <div>
                      <div style="font-size: 13.5px; font-weight: 700; color: var(--win11-text-primary);">Custom Keybindings</div>
                      <div style="font-size: 11.5px; color: var(--win11-text-secondary);">Customize global launcher shortcuts to match your workflow:</div>
                    </div>
                    <div style="display: flex; gap: 8px;">
                      <button type="button" class="win11-btn-standard" id="btn-reset-hotkeys" style="padding: 4px 10px; font-size: 11px;">Reset Defaults</button>
                      <button type="button" class="win11-btn-primary" id="btn-save-hotkeys" style="padding: 4px 12px; font-size: 11px;">Save Shortcuts</button>
                    </div>
                  </div>

                  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;">
                    ${HOTKEY_FIELDS.map(([key, id, label, desc]) => `
                      <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--win11-subtle-stroke); border-radius: 6px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                          <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary);">${label}</div>
                          <div style="font-size: 10.5px; color: var(--win11-text-tertiary);">${desc}</div>
                        </div>
                        <input type="text" id="${id}" class="win11-form-input" style="width: 90px; text-align: center; font-weight: 600; font-family: monospace;" value="${escapeHtml(currentHotkeys[key] || DEFAULT_HOTKEYS[key])}" />
                      </div>`).join('')}
                  </div>
                </div>

                <!-- In-Game & Navigation Cheatsheet Card -->
                <div class="steam-card">
                  <div style="font-size: 13px; font-weight: 700; color: var(--win11-text-primary); margin-bottom: 8px;">Pintasan Cepat Keyboard & Navigasi</div>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px;">
                    ${CHEATSHEET_ROWS.map(([label, kbd]) => `
                      <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--win11-bg-layer); border-radius: 4px;">
                        <span style="color: var(--win11-text-secondary);">${label}</span>
                        <kbd class="shortcut-kbd">${kbd}</kbd>
                      </div>`).join('')}
                  </div>
                </div>

                <!-- Macro Keyboard Schemes Scheme -->
                <div class="steam-card">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                      <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary);">Keyboard Macro Schemes</div>
                      <div style="font-size: 11.5px; color: var(--win11-text-secondary);">Schemes can be linked to games in game settings for automatic execution.</div>
                    </div>
                  </div>

                  <table class="macro-table">
                    <thead>
                      <tr>
                        <th>Macro Name</th>
                        <th>Trigger</th>
                        <th>Keys / Sequence</th>
                        <th>Burst</th>
                        <th>Delay</th>
                      </tr>
                    </thead>
                    <tbody id="macro-table-body">
                      ${macroSchemes.map(m => `
                        <tr>
                          <td><strong>${escapeHtml(m.name)}</strong></td>
                          <td><span class="macro-badge">${escapeHtml(m.triggerKey)}</span></td>
                          <td>${escapeHtml(m.targetKeys.join(' + '))}</td>
                          <td>${m.repeatCount}x</td>
                          <td>${m.delayMs}ms</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>

                  <!-- Add Custom Macro -->
                  <div style="background: var(--win11-bg-layer); border: 1px dashed var(--win11-subtle-stroke); border-radius: 6px; padding: 12px; margin-top: 10px;">
                    <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 8px;">+ Create New Keyboard Macro Scheme</div>
                    <div style="display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 8px;">
                      <input type="text" id="new-macro-name" class="win11-form-input" placeholder="Macro Name (e.g. Rapid Jump)" />
                      <input type="text" id="new-macro-trigger" class="win11-form-input" placeholder="Trigger (e.g. Z)" />
                      <input type="text" id="new-macro-keys" class="win11-form-input" placeholder="Keys (e.g. Space)" />
                      <button class="win11-btn-primary" id="btn-add-macro-scheme" style="font-size: 12px;">Add</button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- TAB 8: CONTROLLER (DS4WINDOWS NEXUS) -->
              <div id="tab-pane-controller" class="steam-tab-pane" style="display: ${initialTab === 'controller' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">${i18n.t('settings_nav_controller')}</h3>
                  <div class="steam-section-desc">Physical gamepad management, DS4Windows Nexus bridge, and virtual controller mappings.</div>
                </div>

                <!-- DS4Windows Nexus Integration Status Card -->
                <div class="steam-card" style="border-left: 3px solid var(--win11-accent);">
                  <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div>
                      <div style="display: flex; align-items: center; gap: 8px;">
                        <span style="font-size: 14px; font-weight: 700; color: var(--win11-text-primary);">DS4Windows Nexus Bridge</span>
                        <span class="ds4-status-pill">Nexus VIIPER Active</span>
                      </div>
                      <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 4px; word-break: break-all;">
                        Executable: <code>${escapeHtml(controllerService.getDS4WindowsPath())}</code>
                      </div>
                    </div>
                    <button class="win11-btn-primary" id="btn-launch-ds4windows" style="font-size: 12px; padding: 6px 12px; display: flex; align-items: center; gap: 6px;">
                      <svg viewBox="0 0 24 24" style="width: 14px; height: 14px; fill: currentColor;"><path d="M8 5v14l11-7z"/></svg>
                      <span>Launch DS4Windows</span>
                    </button>
                  </div>
                  <label style="display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--win11-text-secondary); cursor: pointer; margin-top: 8px;">
                    <input type="checkbox" id="check-auto-ds4" ${settings.autoStartDs4 !== false ? 'checked' : ''} />
                    <span>Auto-start DS4Windows when launching any controller-enabled game</span>
                  </label>
                </div>

                <!-- Connected Controllers List -->
                <div class="steam-card">
                  <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 8px;">Connected Controllers</div>
                  ${connectedControllers.map(ctrl => `
                    <div class="ds4-device-box">
                      <div style="display: flex; align-items: center; gap: 12px;">
                        <svg viewBox="0 0 24 24" style="width: 28px; height: 28px; fill: var(--win11-accent);"><path d="M15 7.5V2H9v5.5l3 3 3-3zM7.5 9H2v6h5.5l3-3-3-3zM9 16.5V22h6v-5.5l-3-3-3 3zM16.5 9l-3 3 3 3H22V9h-5.5z"/></svg>
                        <div>
                          <div style="font-size: 13.5px; font-weight: 700; color: var(--win11-text-primary);">${escapeHtml(ctrl.name)}</div>
                          <div style="font-size: 11.5px; color: var(--win11-text-secondary); margin-top: 2px;">
                            Output: Virtual ${escapeHtml(ctrl.outputType)} &bull; ID: ${escapeHtml(ctrl.id)}
                          </div>
                        </div>
                      </div>
                      <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="ds4-status-pill ${ctrl.isWireless ? 'bluetooth' : ''}">
                          ${ctrl.isWireless ? 'Bluetooth Wireless' : 'USB Wired'}
                        </span>
                        <div style="text-align: right;" title="Estimated (Web Gamepad API does not expose hardware battery)">
                          <div style="font-size: 11px; font-weight: 700; color: #4caf50;">${ctrl.batteryEstimated ? '~' : ''}${ctrl.battery}%</div>
                          <div style="width: 44px; height: 5px; background: rgba(255,255,255,0.15); border-radius: 3px; overflow: hidden; margin-top: 2px;">
                            <div style="width: ${ctrl.battery}%; height: 100%; background: #4caf50;"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  `).join('')}
                </div>

                <!-- Profile Customization & Tuning -->
                <div class="steam-card">
                  <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary);">Controller Profile Tuning</div>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 4px;">
                    <div class="win11-form-group">
                      <label class="win11-form-label">Active Controller Profile</label>
                      <select id="ds4-profile-select" class="win11-form-select">
                        ${controllerService.getProfiles().map(p => `
                          <option value="${p.id}" ${p.id === activeProfile.id ? 'selected' : ''}>
                            ${p.name} (${p.outputType})
                          </option>
                        `).join('')}
                      </select>
                    </div>
                    <div class="win11-form-group">
                      <label class="win11-form-label">Virtual Output Type</label>
                      <select id="ds4-output-select" class="win11-form-select">
                        <option value="Xbox 360" ${activeProfile.outputType === 'Xbox 360' ? 'selected' : ''}>Xbox 360 (Highest PC Game Compatibility)</option>
                        <option value="DualShock 4" ${activeProfile.outputType === 'DualShock 4' ? 'selected' : ''}>DualShock 4 (PlayStation Prompts & Gyro)</option>
                      </select>
                    </div>
                  </div>

                  <!-- Lightbar RGB Color -->
                  <div class="win11-form-group" style="margin-top: 6px;">
                    <label class="win11-form-label">Lightbar RGB Color</label>
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <input type="color" id="ds4-lightbar-color" value="${activeProfile.lightbarColor || '#0078d4'}" style="width: 40px; height: 32px; border: none; border-radius: 4px; cursor: pointer; background: transparent;" />
                      <div style="display: flex; gap: 8px;">
                        ${DS4_SWATCHES.map(([hex, title]) => `<span class="ds4-color-swatch" data-color="${hex}" style="background: ${hex};" title="${title}"></span>`).join('')}
                      </div>
                    </div>
                  </div>

                  <!-- Rumble & Deadzones -->
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 6px;">
                    <div class="win11-form-group">
                      <label class="win11-form-label">Vibration Intensity: <span id="label-rumble">${activeProfile.rumbleIntensity}%</span></label>
                      <input type="range" id="ds4-rumble-slider" min="0" max="100" value="${activeProfile.rumbleIntensity}" style="width: 100%; accent-color: var(--win11-accent);" />
                    </div>
                    <div class="win11-form-group">
                      <label class="win11-form-label">Stick Deadzone: <span id="label-deadzone">${activeProfile.deadzoneLeft}%</span></label>
                      <input type="range" id="ds4-deadzone-slider" min="0" max="25" value="${activeProfile.deadzoneLeft}" style="width: 100%; accent-color: var(--win11-accent);" />
                    </div>
                  </div>
                </div>
              </div>

              <!-- TAB 9: PRIVACY & SECURITY -->
              <div id="tab-pane-privacy" class="steam-tab-pane" style="display: ${initialTab === 'privacy' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Privacy & Offline Security</h3>
                  <div class="steam-section-desc">Local data encryption, permissions, and zero cloud tracking policy.</div>
                </div>
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">100% Offline Promise</div>
                  <p style="font-size: 12px; color: var(--win11-text-secondary); line-height: 1.5; margin: 4px 0 0 0;">
                    Vapor Launcher runs completely offline. Your library folders, game paths, play history, and save snapshots never leave your PC. Online access is restricted solely to fetching official box artwork from the Steam CDN.
                  </p>
                </div>
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">Artwork Cache</div>
                  <p style="font-size: 12px; color: var(--win11-text-secondary); margin: 2px 0 8px 0;">Clear cached covers to force re-fetch from official Steam sources.</p>
                  <div>
                    <button type="button" class="win11-btn-standard" id="btn-purge-privacy-cache" style="font-size: 11.5px;">Purge Image Cache</button>
                  </div>
                </div>
              </div>

              <!-- TAB 10: UPDATES -->
              <div id="tab-pane-updates" class="steam-tab-pane" style="display: ${initialTab === 'updates' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Software Updates</h3>
                  <div class="steam-section-desc">Review installed client version and release channels.</div>
                </div>
                <div class="steam-card">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                      <div style="font-size: 14px; font-weight: 700; color: var(--win11-text-primary);">Vapor Launcher v${APP_VERSION}</div>
                      <div id="update-status-text" style="font-size: 12px; color: #6ccb5f; margin-top: 2px;">&bull; Ready to check GitHub Releases</div>
                    </div>
                    <div style="display: flex; gap: 8px;">
                      <button type="button" class="win11-btn-standard is-hidden" id="btn-open-release-url" style="font-size: 12px; padding: 6px 12px;">Download Release</button>
                      <button type="button" class="win11-btn-primary" id="btn-check-updates" style="font-size: 12px; padding: 6px 12px;">Check for Updates</button>
                    </div>
                  </div>
                </div>
                <div class="win11-form-group">
                  <label class="win11-form-label" for="settings-github-repo">GitHub Releases Repository (owner/repo)</label>
                  <input type="text" id="settings-github-repo" class="win11-form-input" value="${escapeHtml(settings.githubRepo || 'rizkyaryendigumilang/vapor')}" placeholder="owner/repo" />
                </div>
              </div>

              <!-- TAB 11: BACKUP & SYNC -->
              <div id="tab-pane-backup" class="steam-tab-pane" style="display: ${initialTab === 'backup' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Backup, Offline Cache & Restore</h3>
                  <div class="steam-section-desc">Manage local offline cover cache and export your library catalog.</div>
                </div>
                <div class="steam-card">
                  <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                    <div>
                      <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">Offline Cover Image Cache</div>
                      <div id="cover-cache-stats" style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 2px;">Stores Steam & Recomp artwork locally on disk for instant offline loading.</div>
                    </div>
                    <button type="button" class="win11-btn-standard" id="btn-clear-cache" style="font-size: 12px; flex-shrink: 0;">Clear Cover Cache</button>
                  </div>
                </div>
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">Export &amp; Import Configuration</div>
                  <div style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 8px;">Save or restore a JSON backup of your indexed games, playtime records, and launcher settings.</div>
                  <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button type="button" class="win11-btn-standard" id="btn-export-backup" style="font-size: 12px;">Export Backup File (JSON)</button>
                    <button type="button" class="win11-btn-standard" id="btn-import-backup" style="font-size: 12px;">Import Backup File (JSON)</button>
                    <input type="file" id="input-import-backup" accept=".json,application/json" style="display: none;" />
                  </div>
                </div>
                <div class="steam-card" style="border-color: rgba(255, 153, 164, 0.3);">
                  <div style="font-size: 13.5px; font-weight: 600; color: #ff99a4;">Factory Reset</div>
                  <div style="font-size: 12px; color: var(--win11-text-secondary); margin-bottom: 8px;">Reset all launcher settings, configured folders, and controller profiles to original defaults.</div>
                  <button type="button" class="win11-btn-standard" id="btn-reset-defaults" style="color: #ff99a4; font-size: 12px; align-self: flex-start;">Reset to Defaults...</button>
                </div>
              </div>

              <!-- TAB 12: ABOUT -->
              <div id="tab-pane-about" class="steam-tab-pane" style="display: ${initialTab === 'about' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div style="text-align: center; padding: 14px 0; display: flex; flex-direction: column; align-items: center; gap: 6px;">
                  <div style="width: 56px; height: 56px; border-radius: 14px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25); display: flex; align-items: center; justify-content: center; margin-bottom: 4px;">
                    <img src="/icons/appIcon.png" alt="Vapor Logo" style="width: 40px; height: 40px; object-fit: contain;" />
                  </div>
                  <div style="font-size: 26px; font-weight: 900; letter-spacing: 2px; color: var(--win11-text-primary);">VAPOR</div>
                  <div style="font-size: 12.5px; color: #f59e0b; font-weight: 600; margin-top: 2px;">Native Offline Gaming Desktop Client</div>
                  <div style="font-size: 11.5px; color: var(--win11-text-tertiary); margin-top: 4px;">Version ${APP_VERSION} &bull; Powered by Rust &amp; Tauri v2</div>
                </div>
                <div class="steam-card">
                  <div style="font-size: 13px; font-weight: 600; color: var(--win11-text-primary);">Core Integrations & Architecture</div>
                  <ul style="font-size: 12px; color: var(--win11-text-secondary); line-height: 1.6; margin: 6px 0 0 16px; padding: 0;">
                    <li><strong>DS4Windows Nexus:</strong> DualShock 4, DualSense & Switch Pro physical input bridge</li>
                    <li><strong>Keyboard Macro Engine:</strong> Custom burst keystroke schemas with per-game auto-apply</li>
                    <li><strong>Steam CDN Grid:</strong> Official high-resolution 2:3 vertical posters and hero banners</li>
                    <li><strong>Goldberg & Emulator Detection:</strong> Automatic offline emulator and AppID recognition</li>
                    <li><strong>RecompLauncher:</strong> Native static recompilation ecosystem bridge</li>
                  </ul>
                </div>
              </div>

              <!-- TAB 13: HARDWARE & DIAGNOSTICS -->
              <div id="tab-pane-diagnostics" class="steam-tab-pane" style="display: ${initialTab === 'diagnostics' ? 'flex' : 'none'}; flex-direction: column; gap: 16px;">
                <div>
                  <h3 class="steam-section-title">Performance Diagnostics & Hardware Topology</h3>
                  <div class="steam-section-desc">Hardware inspection assessing CPU cores, GPU video memory, RAM pressure, and storage streaming latency.</div>
                </div>

                <!-- Hardware Specs Card -->
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 8px;">System Baseline Specifications</div>
                  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
                    <div class="macro-cell">
                      <div class="macro-title">CPU Processor</div>
                      <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary);">${escapeHtml(specs.cpu.model)}</div>
                      <div style="font-size: 11px; color: var(--win11-text-tertiary); margin-top: 2px;">${specs.cpu.physicalCores} Cores / ${specs.cpu.logicalProcessors} Threads &bull; ${specs.cpu.isHybrid ? 'Heterogeneous (P+E)' : 'Homogeneous'}</div>
                    </div>
                    <div class="macro-cell">
                      <div class="macro-title">Graphics Processing Unit</div>
                      <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary);">${escapeHtml(specs.gpu.name)}</div>
                      <div style="font-size: 11px; color: var(--win11-text-tertiary); margin-top: 2px;">${Math.round(specs.gpu.vramMb / 1024)}GB VRAM &bull; Driver ${escapeHtml(specs.gpu.driverVersion)}</div>
                    </div>
                    <div class="macro-cell">
                      <div class="macro-title">System Memory (RAM)</div>
                      <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary);">${Math.round(specs.memory.totalMb / 1024)}GB Total</div>
                      <div style="font-size: 11px; color: var(--win11-text-tertiary); margin-top: 2px;">${Math.round(specs.memory.freeMb / 1024)}GB Free (${specs.memory.usedPct}% Used)</div>
                    </div>
                    <div class="macro-cell">
                      <div class="macro-title">Primary Storage</div>
                      <div style="font-size: 12px; font-weight: 600; color: var(--win11-text-primary);">${escapeHtml(specs.storage.defaultType)}</div>
                      <div style="font-size: 11px; color: #54b054; font-weight: 600; margin-top: 2px;">High-Speed Realtime Streaming</div>
                    </div>
                  </div>
                </div>

                <!-- Optimization Engine Overview Card -->
                <div class="steam-card">
                  <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary); margin-bottom: 6px;">Vapor Smart Optimization Features</div>
                  <div style="font-size: 12px; color: var(--win11-text-secondary); line-height: 1.6;">
                    <ul style="margin: 0; padding-left: 18px;">
                      <li><strong>DXVK Async Shader Compilation:</strong> Replaces Direct3D pipeline stalls with asynchronous Vulkan worker threads, curing standalone game stutter.</li>
                      <li><strong>P-Core Affinity Pinning:</strong> Prevents Windows from scheduling game render threads onto low-clocked Intel/AMD Efficiency cores.</li>
                      <li><strong>0.5ms Timer Resolution:</strong> Lowers internal Windows timer interrupt from 15.6ms to 0.5ms for micro-stutter-free frametimes.</li>
                      <li><strong>Process Priority Scheduling:</strong> Elevates game executable to High priority over background OS telemetry.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Dialog Footer -->
          <div class="win11-dialog-footer" style="padding: 10px 20px;">
            <button class="win11-btn-standard" id="modal-cancel-btn">Close</button>
          </div>
        </div>
      </div>
    `;

    // Hook Close & Cancel buttons
    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.close());
    document.getElementById('modal-cancel-btn')?.addEventListener('click', () => this.close());

    // Sidebar Tab Navigation
    const navItems = this.container.querySelectorAll('.steam-settings-nav-item');
    const tabPanes = this.container.querySelectorAll('.steam-tab-pane');

    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const tabId = e.currentTarget.dataset.tab;
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        tabPanes.forEach(pane => {
          pane.style.display = 'none';
        });

        const activePane = document.getElementById(`tab-pane-${tabId}`);
        if (activePane) {
          activePane.style.display = 'flex';
        }
      });
    });

    // RBAC Profile Switch Button
    document.getElementById('btn-open-rbac-switch')?.addEventListener('click', () => {
      this.close();
      this.showRoleSwitchModal();
    });

    // GitHub OAuth Login Button
    document.getElementById('btn-github-login')?.addEventListener('click', async () => {
      const res = await authService.loginWithGitHub();
      if (res.success) {
        this.showToast('GitHub Connected', `Authenticated as @${res.user.username} (${authService.getRoleDisplayName(res.user.role)}).`);
        this.showSettingsModal('account');
        if (typeof this.onLibraryUpdated === 'function') {
          this.onLibraryUpdated();
        }
      } else {
        this.showToast('OAuth Error', res.error || 'Failed to authenticate with GitHub.');
      }
    });

    // GitHub Sign Out Button
    document.getElementById('btn-github-logout')?.addEventListener('click', () => {
      authService.logout();
      this.showToast('Signed Out', 'Reverted to local guest profile.');
      this.showSettingsModal('account');
      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated();
      }
    });

    // Add Directory Button
    document.getElementById('btn-settings-add-dir')?.addEventListener('click', async () => {
      this.close();
      this.showAddGameModal();
    });

    // Language Selector
    const langSelect = document.getElementById('settings-language-select');
    langSelect?.addEventListener('change', async (e) => {
      const newLang = e.target.value;
      await storageService.saveSettings({ language: newLang });
      i18n.setLanguage(newLang);
      const matched = AVAILABLE_LANGUAGES.find(l => l.code === newLang);
      const langName = matched ? matched.nativeName : newLang;
      this.showToast(i18n.t('language_label'), `${langName} activated.`);
      this.showSettingsModal('general');
      if (typeof this.onLibraryUpdated === 'function') {
        this.onLibraryUpdated();
      }
    });

    // Theme Mode Selector
    const modeSelect = document.getElementById('settings-mode-select');
    const modeOptions = document.querySelectorAll('.theme-mode-option');

    const applyThemeModeChange = async (newMode) => {
      modeOptions.forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.mode === newMode);
      });
      if (modeSelect) modeSelect.value = newMode;
      await storageService.saveSettings({ themeMode: newMode });
      themeService.setMode(newMode);
      window.vaporApp?.updateThemeNavUi?.(newMode);
      const modeLabel = newMode === 'light' ? 'Light Mode' : (newMode === 'dark' ? 'Dark Mode' : 'Follow Windows System');
      this.showToast('Color Mode', `${modeLabel} activated.`);
    };

    modeOptions.forEach(opt => {
      opt.addEventListener('click', (e) => {
        const targetMode = e.currentTarget.dataset.mode;
        applyThemeModeChange(targetMode);
      });
    });

    modeSelect?.addEventListener('change', async (e) => {
      applyThemeModeChange(e.target.value);
    });

    // Theme Accent Selector
    const accentSelect = document.getElementById('settings-accent-select');
    accentSelect?.addEventListener('change', async (e) => {
      const newAccent = e.target.value;
      await storageService.saveSettings({ themeAccent: newAccent });
      themeService.setAccent(newAccent);
      this.showToast('Theme Accent', `Accent color updated to ${newAccent}.`);
    });

    // UI Scale & Layout Density
    document.getElementById('settings-ui-scale')?.addEventListener('change', async (e) => {
      const uiScale = parseInt(e.target.value, 10) || 100;
      await storageService.saveSettings({ uiScale });
      themeService.setUiScale(uiScale);
      this.showToast('UI Scaling', `Interface scaling set to ${uiScale}%.`);
    });

    document.getElementById('settings-layout-density')?.addEventListener('change', async (e) => {
      const layoutDensity = e.target.value === 'compact' ? 'compact' : 'comfortable';
      await storageService.saveSettings({ layoutDensity });
      themeService.setLayoutDensity(layoutDensity);
      this.showToast('Layout Spacing', `Layout spacing set to ${layoutDensity}.`);
    });

    // Folder Remove Buttons
    const removeBtns = document.querySelectorAll('.btn-remove-folder');
    removeBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const folder = e.currentTarget.dataset.folder;
        await storageService.removeLibraryFolder(folder);
        this.showSettingsModal('library');
      });
    });

    // DS4Windows Nexus Launcher Button
    document.getElementById('btn-launch-ds4windows')?.addEventListener('click', async () => {
      try {
        await controllerService.launchDS4Windows();
        this.showToast('DS4Windows Nexus', 'DS4Windows executable started.');
      } catch (err) {
        this.showToast('DS4Windows Error', 'Failed to launch DS4Windows. Check path.');
      }
    });

    // Controller Profile Select
    document.getElementById('ds4-profile-select')?.addEventListener('change', (e) => {
      controllerService.setActiveProfile(e.target.value);
      const p = controllerService.getActiveProfile();
      const outputSel = document.getElementById('ds4-output-select');
      const colorInput = document.getElementById('ds4-lightbar-color');
      const rumbleSliderEl = document.getElementById('ds4-rumble-slider');
      const rumbleLabelEl = document.getElementById('label-rumble');
      const deadzoneSliderEl = document.getElementById('ds4-deadzone-slider');
      const deadzoneLabelEl = document.getElementById('label-deadzone');
      if (outputSel) outputSel.value = p.outputType || 'Xbox 360';
      if (colorInput) colorInput.value = p.lightbarColor || '#0078d4';
      if (rumbleSliderEl) rumbleSliderEl.value = p.rumbleIntensity ?? 80;
      if (rumbleLabelEl) rumbleLabelEl.textContent = `${p.rumbleIntensity ?? 80}%`;
      if (deadzoneSliderEl) deadzoneSliderEl.value = p.deadzoneLeft ?? 8;
      if (deadzoneLabelEl) deadzoneLabelEl.textContent = `${p.deadzoneLeft ?? 8}%`;
      this.showToast('Controller Profile', `Active profile set to ${p.name}.`);
    });

    // DS4 Virtual Output Type Select
    document.getElementById('ds4-output-select')?.addEventListener('change', (e) => {
      const curProfile = controllerService.getActiveProfile();
      curProfile.outputType = e.target.value;
      controllerService.saveProfile(curProfile);
      const profileSel = document.getElementById('ds4-profile-select');
      if (profileSel) {
        const selectedOpt = profileSel.options[profileSel.selectedIndex];
        if (selectedOpt) selectedOpt.textContent = `${curProfile.name} (${curProfile.outputType})`;
      }
      this.showToast('Virtual Output', `${curProfile.name} mapped as virtual ${curProfile.outputType}.`);
    });

    // Lightbar Swatches
    document.querySelectorAll('.ds4-color-swatch')?.forEach(swatch => {
      swatch.addEventListener('click', (e) => {
        const color = e.currentTarget.dataset.color;
        const colorInput = document.getElementById('ds4-lightbar-color');
        if (colorInput) colorInput.value = color;
        const curProfile = controllerService.getActiveProfile();
        curProfile.lightbarColor = color;
        controllerService.saveProfile(curProfile);
        this.showToast('Lightbar Color', `Controller lightbar color set to ${color}.`);
      });
    });

    // Rumble Slider
    const rumbleSlider = document.getElementById('ds4-rumble-slider');
    const rumbleLabel = document.getElementById('label-rumble');
    rumbleSlider?.addEventListener('input', (e) => {
      if (rumbleLabel) rumbleLabel.textContent = `${e.target.value}%`;
      const curProfile = controllerService.getActiveProfile();
      curProfile.rumbleIntensity = parseInt(e.target.value, 10);
      controllerService.saveProfile(curProfile);
    });

    // Deadzone Slider
    const deadzoneSlider = document.getElementById('ds4-deadzone-slider');
    const deadzoneLabel = document.getElementById('label-deadzone');
    deadzoneSlider?.addEventListener('input', (e) => {
      if (deadzoneLabel) deadzoneLabel.textContent = `${e.target.value}%`;
      const curProfile = controllerService.getActiveProfile();
      curProfile.deadzoneLeft = parseInt(e.target.value, 10);
      curProfile.deadzoneRight = parseInt(e.target.value, 10);
      controllerService.saveProfile(curProfile);
    });

    // Add Macro Scheme Button
    document.getElementById('btn-add-macro-scheme')?.addEventListener('click', () => {
      const name = document.getElementById('new-macro-name')?.value.trim();
      const trigger = document.getElementById('new-macro-trigger')?.value.trim();
      const keysStr = document.getElementById('new-macro-keys')?.value.trim();

      if (!name || !trigger) {
        this.showToast('Macro Error', 'Please specify a Macro Name and Trigger Key.');
        return;
      }

      const newScheme = {
        id: `macro_${Date.now()}`,
        name,
        triggerKey: trigger,
        targetKeys: keysStr ? keysStr.split('+').map(k => k.trim()) : [trigger],
        repeatCount: 1,
        delayMs: 25,
        description: `Custom macro triggered by ${trigger}`
      };

      controllerService.saveMacroScheme(newScheme);
      this.showToast('Macro Created', `Macro "${name}" added to available schemes.`);
      this.showSettingsModal('shortcuts');
    });

    // Save & Reset Keybinding Adjustments (reuses HOTKEY_FIELDS & DEFAULT_HOTKEYS)
    document.getElementById('btn-save-hotkeys')?.addEventListener('click', async () => {
      const updatedHotkeys = Object.fromEntries(
        HOTKEY_FIELDS.map(([key, id]) => [key, document.getElementById(id)?.value || DEFAULT_HOTKEYS[key]])
      );
      await storageService.saveSettings({ hotkeys: updatedHotkeys });
      this.showToast('Shortcuts Saved', 'Custom keybindings applied.');
    });

    document.getElementById('btn-reset-hotkeys')?.addEventListener('click', async () => {
      await storageService.saveSettings({ hotkeys: { ...DEFAULT_HOTKEYS } });
      this.showToast('Shortcuts Reset', 'Default keybindings restored.');
      this.showSettingsModal('shortcuts');
    });

    // Collapsible Advanced Settings Group + Live Sidebar Search Filter
    const advGroup = document.getElementById('settings-advanced-group');
    const advChevron = document.getElementById('advanced-settings-chevron');
    document.getElementById('btn-toggle-advanced-settings')?.addEventListener('click', () => {
      if (!advGroup) return;
      const isOpen = advGroup.style.display !== 'none';
      advGroup.style.display = isOpen ? 'none' : 'flex';
      if (advChevron) advChevron.textContent = isOpen ? '▸' : '▾';
    });

    document.getElementById('settings-nav-search')?.addEventListener('input', (e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      if (q && advGroup) {
        advGroup.style.display = 'flex';
        if (advChevron) advChevron.textContent = '▾';
      }
      navItems.forEach((btn) => {
        const label = (btn.textContent || '').toLowerCase();
        const tabKey = (btn.dataset.tab || '').toLowerCase();
        btn.style.display = !q || label.includes(q) || tabKey.includes(q) ? '' : 'none';
      });
    });

    // General Tray, Startup, Launcher, Library, Controller & Notification Toggles
    document.getElementById('check-minimize-on-launch')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ minimizeOnLaunch: Boolean(e.target.checked) });
      this.showToast('Tray Preference', e.target.checked ? 'Vapor will minimize to tray on game launch.' : 'Minimize on launch disabled.');
    });
    document.getElementById('check-close-to-tray')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ closeToTray: Boolean(e.target.checked) });
    });
    const syncAutoScan = async (checked) => {
      await storageService.saveSettings({ autoScanOnStartup: Boolean(checked) });
      const a = document.getElementById('check-autoscan-startup');
      const b = document.getElementById('check-library-autoscan');
      if (a) a.checked = Boolean(checked);
      if (b) b.checked = Boolean(checked);
    };
    document.getElementById('check-autoscan-startup')?.addEventListener('change', (e) => syncAutoScan(e.target.checked));
    document.getElementById('check-library-autoscan')?.addEventListener('change', (e) => syncAutoScan(e.target.checked));
    document.getElementById('check-library-autofetch')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ autoFetchCovers: Boolean(e.target.checked) });
    });
    document.getElementById('check-gpu-accel')?.addEventListener('change', async (e) => {
      const enabled = Boolean(e.target.checked);
      await storageService.saveSettings({ gpuAcceleration: enabled });
      themeService.setGpuAcceleration(enabled);
      this.showToast('Graphics Compositing', enabled ? 'Visual transitions & blur effects enabled.' : 'Reduced visual effects active.');
    });
    document.getElementById('check-auto-ds4')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ autoStartDs4: Boolean(e.target.checked) });
    });
    document.getElementById('settings-global-launch-args')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ globalLaunchArgs: (e.target.value || '').trim() });
      this.showToast('Launcher Settings', 'Global default launch arguments saved.');
    });
    document.getElementById('settings-default-priority')?.addEventListener('change', async (e) => {
      await storageService.saveSettings({ defaultPriority: e.target.value || 'Normal' });
      this.showToast('Launcher Settings', `Default process priority set to ${e.target.value}.`);
    });
    const notifMap = {
      'check-notif-launch': 'launchBanner',
      'check-notif-milestones': 'playtimeMilestones',
      'check-notif-battery': 'lowBattery',
      'check-notif-chime': 'chime'
    };
    for (const [id, key] of Object.entries(notifMap)) {
      document.getElementById(id)?.addEventListener('change', async (e) => {
        const cur = storageService.getSettings()?.notifications || {};
        await storageService.saveSettings({ notifications: { ...cur, [key]: Boolean(e.target.checked) } });
      });
    }

    // Check updates via GitHub Releases API (Rust reqwest)
    let latestReleaseUrl = '';
    const updateStatusEl = document.getElementById('update-status-text');
    const openReleaseBtn = document.getElementById('btn-open-release-url');
    const repoInput = document.getElementById('settings-github-repo');

    repoInput?.addEventListener('change', async (e) => {
      const clean = (e.target.value || '').trim();
      if (clean) await storageService.saveSettings({ githubRepo: clean });
    });

    openReleaseBtn?.addEventListener('click', async () => {
      if (!latestReleaseUrl) return;
      if (window.VaporNative?.openUri) {
        await window.VaporNative.openUri(latestReleaseUrl);
      } else {
        window.open(latestReleaseUrl, '_blank', 'noopener');
      }
    });

    document.getElementById('btn-check-updates')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const repo = (repoInput?.value || storageService.getSettings()?.githubRepo || 'rizkyaryendigumilang/vapor').trim();
      await storageService.saveSettings({ githubRepo: repo });

      btn.disabled = true;
      btn.textContent = 'Checking...';
      if (updateStatusEl) {
        updateStatusEl.style.color = 'var(--win11-text-secondary)';
        updateStatusEl.textContent = `• Checking GitHub Releases (${repo})...`;
      }

      try {
        let info = null;
        if (window.VaporNative?.checkForUpdates) {
          info = await window.VaporNative.checkForUpdates(repo);
        } else {
          const resp = await fetch(`https://api.github.com/repos/${repo}/releases/latest`);
          if (resp.ok) {
            const json = await resp.json();
            const latest = String(json.tag_name || APP_VERSION).replace(/^v/i, '');
            info = {
              currentVersion: APP_VERSION,
              latestVersion: latest,
              updateAvailable: latest !== APP_VERSION,
              releaseUrl: json.html_url || `https://github.com/${repo}/releases`
            };
          }
        }

        if (info && info.updateAvailable) {
          latestReleaseUrl = info.releaseUrl;
          if (updateStatusEl) {
            updateStatusEl.style.color = '#f59e0b';
            updateStatusEl.textContent = `• New version available: v${info.latestVersion} (installed: v${info.currentVersion})`;
          }
          openReleaseBtn?.classList.remove('is-hidden');
          this.showToast('Update Available', `Vapor Launcher v${info.latestVersion} is ready to download.`);
        } else if (info) {
          if (updateStatusEl) {
            updateStatusEl.style.color = '#6ccb5f';
            updateStatusEl.textContent = `• Up to date (v${info.currentVersion})`;
          }
          openReleaseBtn?.classList.add('is-hidden');
          this.showToast('Up to Date', `You are running the latest version (v${info.currentVersion}).`);
        } else {
          if (updateStatusEl) {
            updateStatusEl.style.color = 'var(--win11-text-secondary)';
            updateStatusEl.textContent = '• No published GitHub releases found yet.';
          }
          this.showToast('Updates', 'No published releases found on GitHub yet.');
        }
      } catch (err) {
        if (updateStatusEl) {
          updateStatusEl.style.color = '#ff99a4';
          updateStatusEl.textContent = `• Update check failed: ${err?.message || err}`;
        }
        this.showToast('Update Check Failed', String(err?.message || err));
      } finally {
        btn.disabled = false;
        btn.textContent = 'Check for Updates';
      }
    });

    // Offline Cover Cache stats & Clear Cache
    const refreshCoverStats = async () => {
      const statsEl = document.getElementById('cover-cache-stats');
      if (!statsEl || typeof window === 'undefined' || !window.VaporNative?.getCoverCacheStats) return;
      try {
        const stats = await window.VaporNative.getCoverCacheStats();
        const mb = ((stats.totalBytes || 0) / (1024 * 1024)).toFixed(2);
        statsEl.textContent = `${stats.fileCount || 0} cached cover images (${mb} MB on disk)`;
      } catch {}
    };
    refreshCoverStats();

    const handleClearCoverCache = async () => {
      let removed = 0;
      if (typeof window !== 'undefined' && window.VaporNative?.clearCoverCache) {
        try { removed = await window.VaporNative.clearCoverCache(); } catch {}
      }
      await refreshCoverStats();
      this.showToast('Cache Purged', `Removed ${removed} cached cover image(s) from disk.`);
    };
    document.getElementById('btn-clear-cache')?.addEventListener('click', handleClearCoverCache);
    document.getElementById('btn-purge-privacy-cache')?.addEventListener('click', handleClearCoverCache);

    // Export Backup
    document.getElementById('btn-export-backup')?.addEventListener('click', () => {
      const backupData = {
        games: Array.from(storageService.games.values()),
        settings: storageService.getSettings(),
        controllerProfiles: controllerService.getProfiles(),
        macroSchemes: controllerService.getMacroSchemes(),
        exportedAt: new Date().toISOString()
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vapor-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('Backup Exported', 'Configuration saved to JSON file.');
    });

    // Import Backup (JSON)
    const importInput = document.getElementById('input-import-backup');
    document.getElementById('btn-import-backup')?.addEventListener('click', () => importInput?.click());
    importInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.games) && !parsed.settings)) {
          throw new Error('Invalid Vapor backup format.');
        }
        let importedGames = 0;
        if (Array.isArray(parsed.games)) {
          for (const g of parsed.games) {
            if (g && typeof g === 'object' && g.title && g.executablePath) {
              await storageService.addOrUpdateGame(g, false);
              importedGames++;
            }
          }
          if (importedGames > 0) await storageService.saveGames();
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          const { adminPin, currentUserRole, ...safeSettings } = parsed.settings;
          await storageService.saveSettings(safeSettings);
        }
        if (Array.isArray(parsed.controllerProfiles)) {
          for (const p of parsed.controllerProfiles) {
            if (p && typeof p === 'object' && p.id && p.name) controllerService.saveProfile(p);
          }
        }
        if (Array.isArray(parsed.macroSchemes)) {
          for (const m of parsed.macroSchemes) {
            if (m && typeof m === 'object' && m.id && m.name) controllerService.saveMacroScheme(m);
          }
        }
        this.showToast('Backup Imported', `Restored ${importedGames} game(s), settings, and controller profiles.`);
        if (typeof this.onLibraryUpdated === 'function') this.onLibraryUpdated();
        this.showSettingsModal('backup');
      } catch (err) {
        this.showToast('Import Failed', String(err?.message || err));
      } finally {
        e.target.value = '';
      }
    });

    // Reset Defaults
    document.getElementById('btn-reset-defaults')?.addEventListener('click', async () => {
      const confirmed = await this.showConfirmDialog({
        title: 'Reset to Factory Defaults',
        message: 'Are you sure you want to reset all settings to defaults?',
        subtext: 'Your indexed games and controller setups will be returned to initial installation state.',
        confirmText: 'Reset Everything',
        cancelText: 'Cancel',
        isDestructive: true
      });
      if (confirmed) {
        await storageService.saveSettings({
          libraryFolders: [],
          themeMode: 'dark',
          themeAccent: 'cyan',
          language: 'en'
        });
        this.showToast('Reset Complete', 'Settings reset to factory defaults.');
        this.close();
        if (typeof this.onLibraryUpdated === 'function') {
          this.onLibraryUpdated();
        }
      }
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
            <div style="background: var(--win11-bg-layer); border: 1px solid var(--win11-subtle-stroke); border-radius: var(--win11-radius-control); padding: 14px; margin-bottom: 16px;">
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <div>
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--win11-text-tertiary);">Profil Aktif Saat Ini</div>
                  <div style="font-size: 16px; font-weight: 750; color: var(--win11-text-primary); margin-top: 2px;">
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
                <div style="font-size: 12px; font-weight: 650; color: var(--win11-text-primary); margin-bottom: 8px;">Ubah PIN Pengaman Admin (Default: 1234)</div>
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
        const oldPinEl = document.getElementById('input-old-pin');
        const newPinEl = document.getElementById('input-new-pin');
        const statusEl = document.getElementById('pin-change-status');
        const res = await authService.updateAdminPin(oldPinEl?.value, newPinEl?.value);
        if (statusEl) {
          statusEl.style.display = 'block';
          if (res.success) {
            statusEl.style.color = '#34f2a3';
            statusEl.textContent = 'PIN Admin berhasil diperbarui!';
            if (oldPinEl) oldPinEl.value = '';
            if (newPinEl) newPinEl.value = '';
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
  // Keyboard Shortcuts Modal (Routes directly to Settings > Shortcuts Tab)
  // --------------------------------------------------------------------------
  showShortcutsModal() {
    this.showSettingsModal('shortcuts');
  }
}
