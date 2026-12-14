import { storageService, APP_VERSION, DEFAULT_HOTKEYS, DEFAULT_SETTINGS } from '../../services/storage.js';
import { scannerService } from '../../services/scanner.js';
import { metadataService } from '../../services/metadata.js';
import { authService, ROLES, PERMISSIONS } from '../../services/auth.js';
import { i18n, AVAILABLE_LANGUAGES } from '../../services/i18n.js';
import { themeService } from '../../services/theme.js';
import { controllerService } from '../../services/controller.js';
import { performanceService, FALLBACK_HARDWARE_SPECS } from '../../services/performance.js';
import { escapeHtml, safeUrl } from '../../utils/sanitize.js';
import { SETTINGS_NAV_CORE, SETTINGS_NAV_ADVANCED, ADVANCED_TAB_IDS, THEME_MODES, HOTKEY_FIELDS, CHEATSHEET_ROWS, DS4_SWATCHES, renderSettingCheck } from './constants.js';

export function renderSettingsModal(modal, initialTab = 'appearance') {
  if (!modal.container) return;

  if (!authService.hasPermission(PERMISSIONS.CONFIGURE_SETTINGS)) {
    modal.showToast('Akses Dibatasi', 'Pengaturan sistem dikunci untuk User Luar. Buka kunci dengan PIN Owner.');
    modal.showRoleSwitchModal();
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

  modal.container.innerHTML = `
    <div class="win11-dialog-backdrop">
      <div class="win11-dialog steam-settings-dialog">
        <!-- Steam Settings Titlebar Header -->
        <div class="steam-settings-header">
          <div style="display: flex; align-items: center; gap: 10px;">
            <svg viewBox="0 0 24 24" style="width: 18px; height: 18px; fill: var(--win11-accent);">
              <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
            </svg>
            <h2 class="win11-dialog-title" style="margin: 0; font-size: 15px;">${escapeHtml(i18n.t('settings_title'))}</h2>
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
                <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--win11-subtle-stroke);">
                  <div style="font-size: 12.5px; font-weight: 600; color: var(--win11-text-primary);">${escapeHtml(i18n.t('hw_opt_section_title'))}</div>
                  ${renderSettingCheck('check-hw-dgpu', settings.hardwareAccelOptimizer?.preferDiscreteGpu !== false, escapeHtml(i18n.t('hw_opt_dgpu')))}
                  ${renderSettingCheck('check-hw-fso', settings.hardwareAccelOptimizer?.disableFullscreenOptimizations !== false, escapeHtml(i18n.t('hw_opt_fso')))}
                  ${renderSettingCheck('check-hw-lowgpu', settings.hardwareAccelOptimizer?.reduceLauncherCompositingOnPlay !== false, escapeHtml(i18n.t('hw_opt_lowgpu')))}
                  ${renderSettingCheck('check-hw-trim', settings.hardwareAccelOptimizer?.trimLauncherOnLaunch !== false, escapeHtml(i18n.t('hw_opt_trim')))}
                </div>
                <div class="win11-form-group" style="margin-top: 10px;">
                  <label class="win11-form-label" for="settings-default-powerplan">${escapeHtml(i18n.t('hw_opt_powerplan_label'))}</label>
                  <select id="settings-default-powerplan" class="win11-form-select">
                    <option value="high_performance" ${(settings.hardwareAccelOptimizer?.defaultPowerPlan || 'high_performance') === 'high_performance' ? 'selected' : ''}>High Performance (Restored on Game Exit)</option>
                    <option value="balanced" ${settings.hardwareAccelOptimizer?.defaultPowerPlan === 'balanced' ? 'selected' : ''}>Balanced</option>
                    <option value="unchanged" ${settings.hardwareAccelOptimizer?.defaultPowerPlan === 'unchanged' ? 'selected' : ''}>Do Not Change Power Plan</option>
                  </select>
                </div>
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
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
                  <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span style="font-size: 14px; font-weight: 700; color: var(--win11-text-primary);">DS4Windows Nexus Bridge</span>
                      <span class="ds4-status-pill" id="ds4-status-pill">${controllerService.isDS4Running ? 'Running' : (controllerService.isDS4Installed === true ? 'Installed' : (controllerService.isDS4Installed === false ? 'Not Found' : 'Executable Configured'))}</span>
                    </div>
                    <div style="display: flex; gap: 6px; margin-top: 8px; align-items: center;">
                      <input type="text" id="input-ds4-path" class="win11-form-input" style="flex: 1; font-size: 11.5px; padding: 5px 8px;" value="${escapeHtml(controllerService.getDS4WindowsPath())}" placeholder="%ProgramFiles%\\DS4Windows\\DS4Windows.exe" />
                      <button type="button" class="win11-btn-standard" id="btn-save-ds4-path" style="font-size: 11.5px; padding: 5px 10px;">Save Path</button>
                    </div>
                    <div style="font-size: 11px; color: var(--win11-text-tertiary); margin-top: 4px;">
                      Macros &amp; profile presets are stored per-game inside Vapor and auto-selected on launch.
                    </div>
                  </div>
                  <button class="win11-btn-primary" id="btn-launch-ds4windows" style="font-size: 12px; padding: 6px 12px; display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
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
                ${connectedControllers.length === 0 ? `
                  <div style="font-size: 12px; color: var(--win11-text-tertiary); padding: 8px 0;">
                    No physical gamepad detected. Connect a DualShock 4, DualSense, Switch Pro, or Xbox controller to view live hardware status.
                  </div>
                ` : connectedControllers.map(ctrl => `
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
                      <div style="text-align: right;" title="Web Gamepad API does not expose hardware battery percentage">
                        <div style="font-size: 11px; font-weight: 600; color: var(--win11-text-secondary);">${ctrl.battery !== null && ctrl.battery !== undefined ? `${ctrl.battery}%` : 'OS Managed'}</div>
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
                <div style="font-size: 13.5px; font-weight: 600; color: var(--win11-text-primary);">${escapeHtml(i18n.t('backup_auto_save_title'))}</div>
                <div style="font-size: 12px; color: var(--win11-text-secondary); margin: 4px 0 8px;">${escapeHtml(i18n.t('backup_auto_save_desc'))}</div>
                ${renderSettingCheck('check-auto-backup-saves', settings.autoBackupSavesOnExit !== false, escapeHtml(i18n.t('backup_auto_save_toggle')))}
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
                    <li><strong>1ms Timer Resolution:</strong> Lowers internal Windows timer interrupt from 15.6ms to 1ms via <code>timeBeginPeriod(1)</code> for smoother frame pacing.</li>
                    <li><strong>Process Priority Scheduling:</strong> Elevates game executable to High priority over background OS telemetry.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Dialog Footer -->
        <div class="win11-dialog-footer" style="padding: 10px 20px;">
          <button class="win11-btn-standard" id="modal-cancel-btn">${escapeHtml(i18n.t('close'))}</button>
        </div>
      </div>
    </div>
  `;

  // Hook Close & Cancel buttons
  document.getElementById('modal-close-btn')?.addEventListener('click', () => modal.close());
  document.getElementById('modal-cancel-btn')?.addEventListener('click', () => modal.close());

  // Sidebar Tab Navigation
  const navItems = modal.container.querySelectorAll('.steam-settings-nav-item');
  const tabPanes = modal.container.querySelectorAll('.steam-tab-pane');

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
    modal.close();
    modal.showRoleSwitchModal();
  });

  // GitHub OAuth Login Button
  document.getElementById('btn-github-login')?.addEventListener('click', async () => {
    const res = await authService.loginWithGitHub();
    if (res.success) {
      modal.showToast('GitHub Connected', `Authenticated as @${res.user.username} (${authService.getRoleDisplayName(res.user.role)}).`);
      modal.showSettingsModal('account');
      if (typeof modal.onLibraryUpdated === 'function') {
        modal.onLibraryUpdated();
      }
    } else {
      modal.showToast('OAuth Error', res.error || 'Failed to authenticate with GitHub.');
    }
  });

  // GitHub Sign Out Button
  document.getElementById('btn-github-logout')?.addEventListener('click', () => {
    authService.logout();
    modal.showToast('Signed Out', 'Reverted to local guest profile.');
    modal.showSettingsModal('account');
    if (typeof modal.onLibraryUpdated === 'function') {
      modal.onLibraryUpdated();
    }
  });

  // Add Directory Button
  document.getElementById('btn-settings-add-dir')?.addEventListener('click', async () => {
    modal.close();
    modal.showAddGameModal();
  });

  // Language Selector
  const langSelect = document.getElementById('settings-language-select');
  langSelect?.addEventListener('change', async (e) => {
    const newLang = e.target.value;
    await storageService.saveSettings({ language: newLang });
    i18n.setLanguage(newLang);
    const matched = AVAILABLE_LANGUAGES.find(l => l.code === newLang);
    const langName = matched ? matched.nativeName : newLang;
    modal.showToast(i18n.t('language_label'), `${langName} activated.`);
    modal.showSettingsModal('general');
    if (typeof modal.onLibraryUpdated === 'function') {
      modal.onLibraryUpdated();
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
    modal.showToast('Color Mode', `${modeLabel} activated.`);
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
    modal.showToast('Theme Accent', `Accent color updated to ${newAccent}.`);
  });

  // UI Scale & Layout Density
  document.getElementById('settings-ui-scale')?.addEventListener('change', async (e) => {
    const uiScale = parseInt(e.target.value, 10) || 100;
    await storageService.saveSettings({ uiScale });
    themeService.setUiScale(uiScale);
    modal.showToast('UI Scaling', `Interface scaling set to ${uiScale}%.`);
  });

  document.getElementById('settings-layout-density')?.addEventListener('change', async (e) => {
    const layoutDensity = e.target.value === 'compact' ? 'compact' : 'comfortable';
    await storageService.saveSettings({ layoutDensity });
    themeService.setLayoutDensity(layoutDensity);
    modal.showToast('Layout Spacing', `Layout spacing set to ${layoutDensity}.`);
  });

  // Folder Remove Buttons
  const removeBtns = document.querySelectorAll('.btn-remove-folder');
  removeBtns.forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const folder = e.currentTarget.dataset.folder;
      await storageService.removeLibraryFolder(folder);
      modal.showSettingsModal('library');
    });
  });

  // Probe DS4Windows executable existence lazily
  controllerService.probeDS4Availability?.().then((installed) => {
    const pill = document.getElementById('ds4-status-pill');
    if (pill && !controllerService.isDS4Running && installed !== null) {
      pill.textContent = installed ? 'Installed' : 'Not Found';
    }
  }).catch(() => {});

  // Save custom DS4Windows Path
  document.getElementById('btn-save-ds4-path')?.addEventListener('click', async () => {
    const input = document.getElementById('input-ds4-path');
    const nextPath = input?.value?.trim();
    if (!nextPath) return;
    controllerService.setDS4WindowsPath(nextPath);
    const installed = await controllerService.probeDS4Availability?.();
    const pill = document.getElementById('ds4-status-pill');
    if (pill && !controllerService.isDS4Running && installed !== null) {
      pill.textContent = installed ? 'Installed' : 'Not Found';
    }
    modal.showToast('DS4Windows Path Saved', nextPath);
  });

  // DS4Windows Nexus Launcher Button
  document.getElementById('btn-launch-ds4windows')?.addEventListener('click', async () => {
    try {
      await controllerService.launchDS4Windows();
      modal.showToast('DS4Windows Nexus', 'DS4Windows executable started.');
    } catch (err) {
      modal.showToast('DS4Windows Error', 'Failed to launch DS4Windows. Check path.');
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
    modal.showToast('Controller Profile', `Active profile set to ${p.name}.`);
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
    modal.showToast('Virtual Output', `${curProfile.name} mapped as virtual ${curProfile.outputType}.`);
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
      modal.showToast('Lightbar Color', `Controller lightbar color set to ${color}.`);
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
      modal.showToast('Macro Error', 'Please specify a Macro Name and Trigger Key.');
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
    modal.showToast('Macro Created', `Macro "${name}" added to available schemes.`);
    modal.showSettingsModal('shortcuts');
  });

  // Save & Reset Keybinding Adjustments (reuses HOTKEY_FIELDS & DEFAULT_HOTKEYS)
  document.getElementById('btn-save-hotkeys')?.addEventListener('click', async () => {
    const updatedHotkeys = Object.fromEntries(
      HOTKEY_FIELDS.map(([key, id]) => [key, document.getElementById(id)?.value || DEFAULT_HOTKEYS[key]])
    );
    await storageService.saveSettings({ hotkeys: updatedHotkeys });
    modal.showToast('Shortcuts Saved', 'Custom keybindings applied.');
  });

  document.getElementById('btn-reset-hotkeys')?.addEventListener('click', async () => {
    await storageService.saveSettings({ hotkeys: { ...DEFAULT_HOTKEYS } });
    modal.showToast('Shortcuts Reset', 'Default keybindings restored.');
    modal.showSettingsModal('shortcuts');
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
    modal.showToast('Tray Preference', e.target.checked ? 'Vapor will minimize to tray on game launch.' : 'Minimize on launch disabled.');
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
    modal.showToast('Graphics Compositing', enabled ? 'Visual transitions & blur effects enabled.' : 'Reduced visual effects active.');
  });
  const hwToggleMap = [
    ['check-hw-dgpu', 'preferDiscreteGpu'],
    ['check-hw-fso', 'disableFullscreenOptimizations'],
    ['check-hw-lowgpu', 'reduceLauncherCompositingOnPlay'],
    ['check-hw-trim', 'trimLauncherOnLaunch']
  ];
  for (const [id, key] of hwToggleMap) {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      const cur = storageService.getSettings()?.hardwareAccelOptimizer || {};
      await storageService.saveSettings({ hardwareAccelOptimizer: { ...cur, [key]: Boolean(e.target.checked) } });
    });
  }
  document.getElementById('settings-default-powerplan')?.addEventListener('change', async (e) => {
    const cur = storageService.getSettings()?.hardwareAccelOptimizer || {};
    await storageService.saveSettings({ hardwareAccelOptimizer: { ...cur, defaultPowerPlan: e.target.value || 'high_performance' } });
    modal.showToast('Power Scheme', `Default gameplay power scheme set to ${e.target.value}.`);
  });
  document.getElementById('check-auto-ds4')?.addEventListener('change', async (e) => {
    await storageService.saveSettings({ autoStartDs4: Boolean(e.target.checked) });
  });
  document.getElementById('check-auto-backup-saves')?.addEventListener('change', async (e) => {
    await storageService.saveSettings({ autoBackupSavesOnExit: Boolean(e.target.checked) });
    modal.showToast('Save Game Backup', e.target.checked ? 'Auto-copy save game folder on exit enabled.' : 'Auto-copy save backup disabled.');
  });
  document.getElementById('settings-global-launch-args')?.addEventListener('change', async (e) => {
    await storageService.saveSettings({ globalLaunchArgs: (e.target.value || '').trim() });
    modal.showToast('Launcher Settings', 'Global default launch arguments saved.');
  });
  document.getElementById('settings-default-priority')?.addEventListener('change', async (e) => {
    await storageService.saveSettings({ defaultPriority: e.target.value || 'Normal' });
    modal.showToast('Launcher Settings', `Default process priority set to ${e.target.value}.`);
  });
  const notifMap = {
    'check-notif-launch': 'launchBanner',
    'check-notif-milestones': 'playtimeMilestones',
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
        modal.showToast('Update Available', `Vapor Launcher v${info.latestVersion} is ready to download.`);
      } else if (info) {
        if (updateStatusEl) {
          updateStatusEl.style.color = '#6ccb5f';
          updateStatusEl.textContent = `• Up to date (v${info.currentVersion})`;
        }
        openReleaseBtn?.classList.add('is-hidden');
        modal.showToast('Up to Date', `You are running the latest version (v${info.currentVersion}).`);
      } else {
        if (updateStatusEl) {
          updateStatusEl.style.color = 'var(--win11-text-secondary)';
          updateStatusEl.textContent = '• No published GitHub releases found yet.';
        }
        modal.showToast('Updates', 'No published releases found on GitHub yet.');
      }
    } catch (err) {
      if (updateStatusEl) {
        updateStatusEl.style.color = '#ff99a4';
        updateStatusEl.textContent = `• Update check failed: ${err?.message || err}`;
      }
      modal.showToast('Update Check Failed', String(err?.message || err));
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
    modal.showToast('Cache Purged', `Removed ${removed} cached cover image(s) from disk.`);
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
    modal.showToast('Backup Exported', 'Configuration saved to JSON file.');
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
            await storageService.saveGame(g, false);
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
      modal.showToast('Backup Imported', `Restored ${importedGames} game(s), settings, and controller profiles.`);
      if (typeof modal.onLibraryUpdated === 'function') modal.onLibraryUpdated();
      modal.showSettingsModal('backup');
    } catch (err) {
      modal.showToast('Import Failed', String(err?.message || err));
    } finally {
      e.target.value = '';
    }
  });

  // Reset Defaults
  document.getElementById('btn-reset-defaults')?.addEventListener('click', async () => {
    const confirmed = await modal.showConfirmDialog({
      title: 'Reset to Factory Defaults',
      message: 'Are you sure you want to reset all settings to defaults?',
      subtext: 'Your indexed games and controller setups will be returned to initial installation state.',
      confirmText: 'Reset Everything',
      cancelText: 'Cancel',
      isDestructive: true
    });
    if (confirmed) {
      storageService.games.clear();
      await storageService.saveGames();
      await storageService.saveSettings({
        ...DEFAULT_SETTINGS,
        hotkeys: { ...DEFAULT_HOTKEYS },
        notifications: { ...DEFAULT_SETTINGS.notifications },
        libraryFolders: []
      });
      controllerService.resetDefaults();
      themeService.init(storageService.getSettings());
      modal.showToast('Reset Complete', 'Games library, controller profiles, and settings reset to defaults.');
      modal.close();
      if (typeof modal.onLibraryUpdated === 'function') {
        modal.onLibraryUpdated();
      }
    }
  });
}

