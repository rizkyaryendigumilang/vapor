/**
 * Vapor UI - Windows 11 Fluent ContentDialog & Modals Component
 * (Inspired by bdlukaa/fluent_ui ContentDialog)
 * Manages modal dialogs for Directory Scanning, Game Management, Artwork Customization, and Settings.
 */

import { storageService, APP_VERSION, DEFAULT_HOTKEYS, DEFAULT_SETTINGS } from '../services/storage.js';
import { scannerService } from '../services/scanner.js';
import { metadataService } from '../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../services/auth.js';
import { i18n, AVAILABLE_LANGUAGES } from '../services/i18n.js';
import { themeService } from '../services/theme.js';
import { controllerService } from '../services/controller.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../services/performance.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

import { renderAddGameModal, runFolderScan, renderEditArtworkModal, renderManageGameModal } from './modals/game-modals.js';
import { renderSettingsModal } from './modals/settings-modal.js';
import { renderRoleSwitchModal } from './modals/account-modals.js';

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
    if (storageService.getSettings()?.notifications?.chime !== false && typeof window !== 'undefined') {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, ctx.currentTime);
          gain.gain.setValueAtTime(0.03, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.13);
          setTimeout(() => ctx.close?.().catch(() => {}), 200);
        }
      } catch {}
    }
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


  showAddGameModal() { renderAddGameModal(this); }
  async runScanOnFolder(rootPath) { return runFolderScan(this, rootPath); }
  showEditArtworkModal(game) { renderEditArtworkModal(this, game); }
  showManageGameModal(game) { renderManageGameModal(this, game); }
  showSettingsModal(initialTab = 'appearance') { renderSettingsModal(this, initialTab); }
  showRoleSwitchModal() { renderRoleSwitchModal(this); }
  showShortcutsModal() { this.showSettingsModal('shortcuts'); }
}
