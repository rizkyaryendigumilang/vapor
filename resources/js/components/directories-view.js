/**
 * Vapor UI - Directories View Component
 * Manages configured game library folders, platform quick-discovery, and per-folder rescanning.
 */

import { storageService } from '../services/storage.js';
import { scannerService } from '../services/scanner.js';
import { launcherService } from '../services/launcher.js';
import { metadataService } from '../services/metadata.js';
import { authService, PERMISSIONS } from '../services/auth.js';
import { i18n } from '../services/i18n.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class DirectoriesViewComponent {
  constructor({ containerId, onAddFolder, onOpenGame, onRescanAll, onAuthBlocked, onConfirm, showToast }) {
    this.container = document.getElementById(containerId);
    this.onAddFolder = onAddFolder;
    this.onOpenGame = onOpenGame;
    this.onRescanAll = onRescanAll;
    this.onAuthBlocked = onAuthBlocked;
    this.onConfirm = onConfirm;
    this.showToast = showToast || (() => {});
  }

  _requireDirPermission() {
    if (!authService.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES)) {
      this.showToast(i18n.t('rbac_restricted_title'), i18n.t('rbac_restricted_dirs'));
      this.onAuthBlocked?.();
      return false;
    }
    return true;
  }

  render() {
    const mainContent = this.container || document.getElementById('main-content');
    if (!mainContent) return;

    const settings = storageService.getSettings();
    const allGames = storageService.getAllGames();

    const folderStats = (settings.libraryFolders || []).map(folder => {
      const normalized = folder.toLowerCase().replace(/\\/g, '/');
      const folderGames = allGames.filter(g => g.folderPath && g.folderPath.toLowerCase().replace(/\\/g, '/').startsWith(normalized));
      return { path: folder, count: folderGames.length, games: folderGames };
    });

    mainContent.innerHTML = `
      <section class="win11-page-container" aria-label="Configured Game Directories">
        <header class="win11-page-header">
          <div>
            <h1 class="win11-page-title">${escapeHtml(i18n.t('dirs_title'))}</h1>
            <p class="win11-page-subtitle">${escapeHtml(i18n.t('dirs_subtitle'))}</p>
          </div>
          <button type="button" class="win11-btn-primary" id="btn-dirs-add-folder">
            ${escapeHtml(i18n.t('dirs_add_btn'))}
          </button>
        </header>

        <!-- Dynamic Platform Quick-Discovery -->
        <div class="win11-preset-row">
          <button type="button" class="win11-btn-standard win11-btn-preset-steam" id="btn-quickadd-steam">
            <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2a10 10 0 0 0-10 10c0 4.7 3.25 8.65 7.64 9.69l3.52-5.1a3 3 0 0 1-.16-1.09c0-.44.09-.85.25-1.22l-2.6-3.77a4 4 0 1 1 5.67-4.14l3.77 2.6c.37-.16.78-.25 1.22-.25a3.5 3.5 0 1 1-3.5 3.5c0-.12.01-.24.03-.36l-5.11-3.53a3 3 0 0 1-1.07.2c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3c0 .12-.01.24-.03.36l5.11 3.53c.27-.12.56-.2.88-.23z"/>
            </svg>
            <span>+ Auto-Detect Steam Library</span>
          </button>
          <button type="button" class="win11-btn-standard win11-btn-preset-accent" id="btn-quickadd-recomp">
            <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/>
            </svg>
            <span>+ Auto-Detect Recomp Folder</span>
          </button>
        </div>

        <div class="win11-dirs-list">
          ${folderStats.length === 0 ? `
            <div class="empty-state">
              <div class="empty-text">${escapeHtml(i18n.t('dirs_empty_title'))}</div>
              <div class="empty-subtext">${escapeHtml(i18n.t('dirs_empty_desc'))}</div>
              <button type="button" class="win11-btn-primary win11-mt-10" id="btn-dirs-empty-add">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                </svg>
                <span>${escapeHtml(i18n.t('dirs_empty_btn'))}</span>
              </button>
            </div>
          ` : folderStats.map((f, idx) => `
            <article class="win11-dir-card" style="--item-idx: ${Math.min(idx, 8)};">
              <div class="win11-dir-info">
                <div class="win11-dir-path">${escapeHtml(f.path)}</div>
                <div class="win11-dir-badge">
                  <span class="win11-dot-online"></span>
                  <span class="tabular-num">${f.count} Games Indexed</span>
                </div>
              </div>
              ${f.games && f.games.length > 0 ? `
                <div class="win11-dir-games-preview">
                  ${f.games.map(g => {
                    const safeTitle = escapeHtml(g.title);
                    const metaLabel = g.appId ? `Steam AppID ${escapeHtml(g.appId)}` : (g.recompAppId ? `Recomp • ${escapeHtml(g.recompAppId)}` : 'Standalone x64');
                    return `
                      <div class="dir-game-item" data-id="${escapeHtml(g.id)}">
                        <img class="dir-game-thumb" src="${safeUrl(g.coverUrl, '/icons/fluent_logo.png')}" data-fallback="/icons/fluent_logo.png" alt="${safeTitle} cover" />
                        <div class="dir-game-info">
                          <div class="dir-game-title">${safeTitle}</div>
                          <div class="dir-game-meta">${metaLabel}</div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
              <div class="win11-dir-actions">
                <button type="button" class="win11-btn-standard btn-open-dir" data-path="${escapeHtml(f.path)}">${escapeHtml(i18n.t('dirs_btn_browse'))}</button>
                <button type="button" class="win11-btn-standard btn-rescan-dir" data-path="${escapeHtml(f.path)}">${escapeHtml(i18n.t('dirs_btn_rescan'))}</button>
                <button type="button" class="win11-btn-standard btn-remove-dir win11-text-danger" data-path="${escapeHtml(f.path)}">${escapeHtml(i18n.t('dirs_btn_remove'))}</button>
              </div>
            </article>
          `).join('')}
        </div>
      </section>
    `;

    document.getElementById('btn-dirs-add-folder')?.addEventListener('click', () => {
      if (this._requireDirPermission()) this.onAddFolder?.();
    });
    document.getElementById('btn-dirs-empty-add')?.addEventListener('click', () => {
      if (this._requireDirPermission()) this.onAddFolder?.();
    });

    document.getElementById('btn-quickadd-steam')?.addEventListener('click', async () => {
      if (!this._requireDirPermission()) return;
      const detected = await scannerService.detectInstalledPlatforms();
      if (!detected.steam?.installed) {
        this.showToast('Steam Not Detected', `No Steam installation found at ${detected.steam?.clientPath || 'standard paths'}.`);
        return;
      }
      await storageService.addLibraryFolder(detected.steam.commonPath);
      this.render();
      await this.onRescanAll?.(true);
    });

    document.getElementById('btn-quickadd-recomp')?.addEventListener('click', async () => {
      if (!this._requireDirPermission()) return;
      const detected = await scannerService.detectInstalledPlatforms();
      if (!detected.recomp?.installed) {
        this.showToast('RecompLauncher Not Detected', `No RecompLauncher installation found at ${detected.recomp?.clientPath || 'standard paths'}.`);
        return;
      }
      await storageService.addLibraryFolder(detected.recomp.clientPath);
      this.render();
      await this.onRescanAll?.(true);
    });

    mainContent.querySelectorAll('.btn-open-dir').forEach(btn => {
      btn.addEventListener('click', (e) => {
        launcherService.openGameFolder(e.currentTarget.dataset.path);
      });
    });

    mainContent.querySelectorAll('.btn-rescan-dir').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const folderPath = e.currentTarget.dataset.path;
        this.showToast('Scanning', `Rescanning ${folderPath}...`);
        await scannerService.scanLibraryFolder(folderPath, async (candidate) => {
          let enriched = candidate;
          try { enriched = await metadataService.enrichGame(candidate); } catch {}
          await storageService.saveGame(enriched, false);
        });
        await storageService.saveGames();
        this.render();
        this.showToast('Complete', 'Folder rescan finished.');
      });
    });

    mainContent.querySelectorAll('.btn-remove-dir').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        if (!this._requireDirPermission()) return;
        const folderPath = e.currentTarget.dataset.path;
        const confirmed = await this.onConfirm?.({
          title: 'Remove Directory',
          message: `Remove "${folderPath}" from scanned directories?`,
          subtext: 'Games already indexed from this folder will remain in your library unless removed manually.',
          confirmText: 'Remove Folder',
          cancelText: 'Cancel',
          isDestructive: true
        });
        if (confirmed) {
          await storageService.removeLibraryFolder(folderPath);
          this.render();
          this.showToast('Directory Removed', `Folder "${folderPath}" has been removed.`);
        }
      });
    });

    mainContent.querySelectorAll('.dir-game-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const game = storageService.getGameById(e.currentTarget.dataset.id);
        if (game) this.onOpenGame?.(game);
      });
    });
  }
}
