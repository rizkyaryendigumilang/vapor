/**
 * Vapor UI - Windows 11 Fluent Game Detail View Component
 * (Inspired by Collapse Launcher & RecompLauncher)
 * Strictly unslopped: solid accents, authentic SVG icons, zero emoji.
 */

import { launcherService } from '../services/launcher.js';
import { storageService } from '../services/storage.js';

export class DetailViewComponent {
  constructor({ containerId, onBack, onManageGame, onEditArtwork }) {
    this.container = document.getElementById(containerId);
    this.onBack = onBack;
    this.onManageGame = onManageGame;
    this.onEditArtwork = onEditArtwork;
    this.currentGame = null;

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

        <!-- Hero Cinematic Banner -->
        <div class="win11-detail-hero" style="background-image: url('${heroBg}');">
          <div class="win11-detail-overlay"></div>
          <div class="win11-detail-hero-content">
            <div class="win11-detail-game-info">
              ${game.logoUrl ? `<img class="win11-hero-logo" src="${game.logoUrl}" onerror="this.style.display='none'" alt="${game.title}" />` : ''}
              <h1 class="win11-hero-title">${game.title}</h1>
              ${game.genres && game.genres.length > 0 ? `
                <div class="win11-tags">
                  ${game.genres.map(genre => `<span class="win11-tag-badge">${genre}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- Collapse Launcher Style Action Bar -->
        <div class="win11-detail-action-bar">
          <div class="win11-action-bar-left">
            <button class="win11-play-btn ${isRunning ? 'running' : ''}" id="btn-play-game">
              <svg style="width: 18px; height: 18px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true">
                ${isRunning ? '<path d="M6 6h12v12H6z"/>' : '<path d="M8 5v14l11-7z"/>'}
              </svg>
              <div>
                <div id="play-btn-text" style="font-size: 14px; font-weight: 600; line-height: 1.1;">
                  ${isRunning ? 'Stop process' : 'Launch game'}
                </div>
                <div id="play-btn-sub" style="font-size: 10px; font-weight: 500; opacity: 0.85;">
                  ${isRunning ? 'Running process' : 'Ready to play &bull; x64'}
                </div>
              </div>
            </button>

            <div class="win11-play-stat">
              <span class="win11-stat-label">Play Time</span>
              <span class="win11-stat-value" id="detail-playtime">${game.formattedPlaytime}</span>
            </div>

            <div class="win11-play-stat">
              <span class="win11-stat-label">Last Played</span>
              <span class="win11-stat-value" id="detail-lastplayed">${game.formattedLastPlayed}</span>
            </div>
          </div>

          <div class="win11-action-bar-right">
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

            <button class="win11-btn-standard" id="btn-edit-artwork" title="Customize Artwork and Description">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3c-4.97 0-9 4.03-9 9 0 2.12.74 4.07 1.97 5.61L4.35 19.4c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l1.9-1.9C9.22 19.59 10.56 20 12 20c4.97 0 9-4.03 9-9s-4.03-9-9-9zm0 15c-1.38 0-2.63-.47-3.64-1.26l2.93-2.93c.39-.39.39-1.02 0-1.41-.39-.39-1.02-.39-1.41 0l-2.93 2.93C6.16 14.32 5.7 13.21 5.7 12c0-3.48 2.82-6.3 6.3-6.3s6.3 2.82 6.3 6.3-2.82 6.3-6.3 6.3z"/>
              </svg>
              <span>Artwork</span>
            </button>

            <button class="win11-btn-standard" id="btn-manage-game" title="Manage Executable & Arguments">
              <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
              </svg>
              <span>Settings</span>
            </button>
          </div>
        </div>

        <!-- Detail Content Panels -->
        <div class="win11-detail-content">
          <!-- Overview -->
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Overview</h3>
            <div class="win11-game-description">
              ${game.description ? game.description : 'No synopsis available. Click Artwork above to fetch details from Steam or enter custom notes.'}
            </div>
          </div>

          <!-- RecompLauncher Technical Specs -->
          <div class="win11-panel-card">
            <h3 class="win11-panel-title">Technical Configuration</h3>
            
            <div class="win11-info-row">
              <span class="win11-info-label">Platform</span>
              <span class="win11-info-val" style="color: var(--win11-accent);">Windows Native Standalone (x64)</span>
            </div>

            <div class="win11-info-row">
              <span class="win11-info-label">Executable</span>
              <span class="win11-info-val" title="${game.executablePath}">${exeName}</span>
            </div>

            <div class="win11-info-row">
              <span class="win11-info-label">Privileges</span>
              <span class="win11-info-val">${game.runAsAdmin ? 'Administrator (Elevated)' : 'Standard User'}</span>
            </div>

            ${game.launchArgs ? `
              <div class="win11-info-row">
                <span class="win11-info-label">Arguments</span>
                <span class="win11-info-val">${game.launchArgs}</span>
              </div>
            ` : ''}

            <div class="win11-info-row">
              <span class="win11-info-label">Working Directory</span>
              <span class="win11-info-val" title="${game.folderPath}">${game.folderPath}</span>
            </div>

            <div style="margin-top: 8px;">
              <button class="win11-btn-standard" id="btn-highlight-exe" style="width: 100%; justify-content: center;">
                <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
                <span>Locate Executable</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const backBtn = document.getElementById('btn-detail-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (typeof this.onBack === 'function') {
          this.onBack();
        }
      });
    }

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

    const favBtn = document.getElementById('btn-toggle-favorite');
    if (favBtn) {
      favBtn.addEventListener('click', async () => {
        if (!this.currentGame) return;
        await storageService.toggleFavorite(this.currentGame.id);
        this.render(storageService.getGameById(this.currentGame.id));
      });
    }

    const folderBtn = document.getElementById('btn-open-folder');
    if (folderBtn) {
      folderBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        launcherService.openGameFolder(this.currentGame.folderPath);
      });
    }

    const savesBtn = document.getElementById('btn-open-saves');
    if (savesBtn) {
      savesBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        launcherService.openSaveDirectory(this.currentGame);
      });
    }

    const highlightBtn = document.getElementById('btn-highlight-exe');
    if (highlightBtn) {
      highlightBtn.addEventListener('click', () => {
        if (!this.currentGame || !this.currentGame.executablePath) return;
        launcherService.highlightExecutable(this.currentGame.executablePath);
      });
    }

    const editArtworkBtn = document.getElementById('btn-edit-artwork');
    if (editArtworkBtn) {
      editArtworkBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        if (typeof this.onEditArtwork === 'function') {
          this.onEditArtwork(this.currentGame);
        }
      });
    }

    const manageBtn = document.getElementById('btn-manage-game');
    if (manageBtn) {
      manageBtn.addEventListener('click', () => {
        if (!this.currentGame) return;
        if (typeof this.onManageGame === 'function') {
          this.onManageGame(this.currentGame);
        }
      });
    }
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
        playBtn.className = 'win11-play-btn running';
        playBtnText.textContent = 'STOP PROCESS';
        if (playBtnSub) playBtnSub.textContent = 'Running Process';
      } else {
        playBtn.className = 'win11-play-btn';
        playBtnText.textContent = 'LAUNCH GAME';
        if (playBtnSub) playBtnSub.textContent = 'Ready to Play • x64';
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
