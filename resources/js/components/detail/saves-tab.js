import { launcherService } from '../../services/launcher.js';
import { storageService } from '../../services/storage.js';
import { authService, PERMISSIONS } from '../../services/auth.js';
import { escapeHtml } from '../../utils/sanitize.js';

export function renderSavesAndIntegrityHtml({ activeTab, game, emulatorType, emulatorClass }) {
  return `
        <div class="win11-tab-pane ${activeTab === 'saves' ? 'active' : ''}" id="tab-pane-saves">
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
        <div class="win11-tab-pane ${activeTab === 'integrity' ? 'active' : ''}" id="tab-pane-integrity">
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
}

export function bindSavesTabEvents(view) {
    // 11. Create Save Snapshot (Recomp)
    const createSnapshotBtn = document.getElementById('btn-create-snapshot');
    if (createSnapshotBtn) {
      createSnapshotBtn.addEventListener('click', async () => {
        if (!view.currentGame) return;
        createSnapshotBtn.disabled = true;
        createSnapshotBtn.textContent = 'Backing up...';
        try {
          const snapshot = await launcherService.createSaveSnapshot(view.currentGame);
          if (snapshot) {
            view.currentGame = storageService.getGameById(view.currentGame.id);
            view.showToast('Snapshot Created', 'Save game snapshot backed up successfully.');
            view.render(view.currentGame);
            // Switch back to saves tab
            const tabBtn = view.container.querySelector('.win11-tab-btn[data-tab="saves"]');
            if (tabBtn) tabBtn.click();
          }
        } catch (err) {
          view.showToast('Snapshot Failed', err.message);
        } finally {
          createSnapshotBtn.disabled = false;
        }
      });
    }

    // 12. Restore Save Snapshot
    const restoreBtns = view.container.querySelectorAll('.btn-restore-snap');
    restoreBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const snapId = e.currentTarget.dataset.snap;
        if (!view.currentGame || !snapId) return;

        let confirmed = false;
        if (typeof view.onConfirm === 'function') {
          confirmed = await view.onConfirm({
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
          const success = await launcherService.restoreSaveSnapshot(view.currentGame, snapId);
          if (success) {
            view.showToast('Snapshot Restored', 'Save game snapshot restored successfully.');
          } else {
            view.showToast('Restore Failed', 'Could not restore save snapshot.');
          }
        }
      });
    });

}
