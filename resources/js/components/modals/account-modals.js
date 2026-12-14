import { storageService, APP_VERSION, DEFAULT_HOTKEYS, DEFAULT_SETTINGS } from '../../services/storage.js';
import { scannerService } from '../../services/scanner.js';
import { metadataService } from '../../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../../services/auth.js';
import { i18n, AVAILABLE_LANGUAGES } from '../../services/i18n.js';
import { themeService } from '../../services/theme.js';
import { controllerService } from '../../services/controller.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../../services/performance.js';
import { escapeHtml, safeUrl } from '../../utils/sanitize.js';

export function renderRoleSwitchModal(modal) {
  if (!modal.container) return;

  const currentRole = authService.getCurrentRole();
  const isAdmin = authService.isAdmin();

  modal.container.innerHTML = `
    <div class="win11-dialog-backdrop" id="modal-backdrop">
      <div class="win11-dialog" style="max-width: 460px;">
        <div class="win11-dialog-header">
          <h2 class="win11-dialog-title">${escapeHtml(i18n.t('rbac_modal_title'))}</h2>
          <button class="win11-btn-standard" id="modal-close-btn" style="padding: 5px 8px;" title="${escapeHtml(i18n.t('close'))} (Esc)"><svg viewBox="0 0 10 10" style="width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.2;"><path d="M1 1l8 8m0-8L1 9"/></svg></button>
        </div>
        <div class="win11-dialog-body">
          <!-- Active Profile Card -->
          <div style="background: var(--win11-bg-layer); border: 1px solid var(--win11-subtle-stroke); border-radius: var(--win11-radius-control); padding: 14px; margin-bottom: 16px;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--win11-text-tertiary);">${escapeHtml(i18n.t('rbac_active_profile'))}</div>
                <div style="font-size: 16px; font-weight: 750; color: var(--win11-text-primary); margin-top: 2px;">
                  ${isAdmin ? 'Owner (Administrator)' : 'User Luar (Guest / Player)'}
                </div>
              </div>
              <span class="win11-profile-badge ${isAdmin ? 'admin' : 'guest'}" style="cursor: default;">
                <span class="profile-role-dot"></span>
                <span>${escapeHtml(authService.getRoleDisplayName())}</span>
              </span>
            </div>
            <p style="font-size: 12px; color: var(--win11-text-secondary); margin-top: 10px; line-height: 1.45;">
              ${escapeHtml(isAdmin ? i18n.t('rbac_owner_desc') : i18n.t('rbac_guest_desc'))}
            </p>
          </div>

          <!-- Role Action Switch Section -->
          ${isAdmin ? `
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <button class="win11-btn-standard" id="btn-switch-to-guest" style="padding: 11px 16px; justify-content: center; font-weight: 600;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
                <span>${escapeHtml(i18n.t('rbac_switch_guest'))}</span>
              </button>
            </div>

            <!-- Collapsible Change PIN Section -->
            <div style="margin-top: 16px; border-top: 1px solid var(--win11-subtle-stroke); padding-top: 14px;">
              <div style="font-size: 12px; font-weight: 650; color: var(--win11-text-primary); margin-bottom: 8px;">${escapeHtml(i18n.t('rbac_change_pin_title'))}</div>
              <div style="display: flex; gap: 8px; margin-bottom: 8px;">
                <input type="password" id="input-old-pin" class="win11-search-input" placeholder="PIN Lama..." style="flex: 1;" maxlength="8" />
                <input type="password" id="input-new-pin" class="win11-search-input" placeholder="PIN Baru (min 4 digit)..." style="flex: 1;" maxlength="8" />
              </div>
              <button class="win11-btn-standard" id="btn-save-pin" style="width: 100%; justify-content: center;">
                <span>${escapeHtml(i18n.t('rbac_update_pin_btn'))}</span>
              </button>
              <div id="pin-change-status" style="font-size: 11.5px; margin-top: 6px; display: none;"></div>
            </div>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <label style="font-size: 12px; color: var(--win11-text-secondary);">${escapeHtml(i18n.t('rbac_enter_pin_label'))}</label>
              <input type="password" id="input-admin-pin" class="win11-search-input" placeholder="PIN (default: 1234)..." maxlength="8" autofocus />
              <div id="role-switch-error" style="font-size: 12px; color: #ff99a4; display: none;"></div>
              <button class="win11-btn-primary" id="btn-switch-to-admin" style="padding: 11px 16px; justify-content: center; font-weight: 600;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>
                </svg>
                <span>${escapeHtml(i18n.t('rbac_open_owner'))}</span>
              </button>
            </div>
          `}
        </div>
        <div class="win11-dialog-footer">
          <button class="win11-btn-standard" id="modal-cancel-btn">${escapeHtml(i18n.t('close'))}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel-btn')?.addEventListener('click', () => modal.close());

  if (isAdmin) {
    document.getElementById('btn-switch-to-guest')?.addEventListener('click', async () => {
      await authService.switchRole(ROLES.GUEST);
      modal.showToast('Mode User Luar Aktif', 'Pustaka game kini dalam mode aman untuk user luar.');
      modal.close();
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
        modal.showToast('Selamat Datang Owner', 'Akses penuh dan pengaturan telah dibuka.');
        modal.close();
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

