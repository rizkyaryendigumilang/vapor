/**
 * Vapor UI - Wox Command Palette Component
 * (Inspired by Wox-launcher/Wox & Raycast Spotlight)
 * Features floating spotlight input, fuzzy game matching, split preview panel,
 * and keyboard-first action shortcuts.
 * Strictly unslopped: authentic SVGs, zero emoji.
 */

import { storageService } from '../services/storage.js';
import { launcherService } from '../services/launcher.js';

export class CommandPaletteComponent {
  constructor({ containerId, onSelectGame, onLaunchGame }) {
    this.container = document.getElementById(containerId);
    this.onSelectGame = onSelectGame;
    this.onLaunchGame = onLaunchGame;

    this.isOpen = false;
    this.selectedIndex = 0;
    this.filteredGames = [];
    this.searchQuery = '';
  }

  open() {
    this.isOpen = true;
    this.selectedIndex = 0;
    this.searchQuery = '';
    this.filteredGames = storageService.getAllGames();
    this.render();
    
    setTimeout(() => {
      const input = document.getElementById('wox-search-input');
      if (input) {
        input.focus();
        input.select();
      }
    }, 50);
  }

  close() {
    this.isOpen = false;
    if (this.container) {
      this.container.innerHTML = '';
    }
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  render() {
    if (!this.container || !this.isOpen) return;

    const selectedGame = this.filteredGames[this.selectedIndex] || null;
    const isRunning = selectedGame ? launcherService.isGameRunning(selectedGame.id) : false;

    this.container.innerHTML = `
      <div class="wox-backdrop" id="wox-backdrop">
        <div class="wox-palette" id="wox-palette">
          <!-- Spotlight Search Header -->
          <div class="wox-header">
            <svg class="wox-search-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
            </svg>
            <input 
              type="text" 
              id="wox-search-input" 
              class="wox-input" 
              placeholder="Search library or press arrow keys to navigate..." 
              value="${this.searchQuery}"
              autocomplete="off"
              spellcheck="false"
            />
            <span class="wox-esc-badge" id="wox-esc-btn">ESC</span>
          </div>

          <!-- Split Results & Live Preview -->
          <div class="wox-body">
            <!-- Results List -->
            <div class="wox-results" id="wox-results-list">
              ${this.filteredGames.length === 0 ? `
                <div class="wox-empty">
                  <span>No games found matching "${this.searchQuery}"</span>
                </div>
              ` : this.filteredGames.map((game, idx) => {
                const active = idx === this.selectedIndex;
                const gameRunning = launcherService.isGameRunning(game.id);
                return `
                  <div class="wox-item ${active ? 'active' : ''}" data-index="${idx}">
                    <img class="wox-item-icon" src="${game.coverUrl}" onerror="this.src='/icons/fluent_logo.png'" alt="" />
                    <div class="wox-item-info">
                      <div class="wox-item-title">${game.title}</div>
                      <div class="wox-item-sub">${game.executablePath.replace(/^.*[\\\/]/, '')} &bull; ${game.formattedPlaytime}</div>
                    </div>
                    ${gameRunning ? '<span class="wox-item-badge running">Running</span>' : '<span class="wox-item-badge">x64</span>'}
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Wox Live Action & Preview Pane -->
            <div class="wox-preview">
              ${selectedGame ? `
                <div class="wox-preview-cover-wrapper">
                  <img class="wox-preview-cover" src="${selectedGame.coverUrl}" onerror="this.src='/icons/fluent_logo.png'" alt="" />
                </div>

                <div class="wox-preview-content">
                  <h3 class="wox-preview-title">${selectedGame.title}</h3>
                  <div class="wox-preview-developer">${selectedGame.developer || 'Standalone PC Game'}</div>
                  
                  <div class="wox-preview-tags">
                    ${(selectedGame.genres || []).slice(0, 3).map(g => `<span class="wox-preview-tag">${g}</span>`).join('')}
                    <span class="wox-preview-tag" style="color: var(--win11-accent);">Native x64</span>
                  </div>

                  <div class="wox-preview-stats">
                    <div class="wox-stat-item">
                      <span class="stat-lbl">Play Time</span>
                      <span class="stat-val">${selectedGame.formattedPlaytime}</span>
                    </div>
                    <div class="wox-stat-item">
                      <span class="stat-lbl">Status</span>
                      <span class="stat-val" style="color: ${isRunning ? 'var(--win11-status-green)' : 'inherit'};">
                        ${isRunning ? 'Playing' : 'Ready'}
                      </span>
                    </div>
                  </div>

                  <div class="wox-preview-actions">
                    <button class="win11-btn-primary wox-action-launch" id="btn-wox-launch">
                      <span>${isRunning ? 'Stop process' : 'Launch game (↵)'}</span>
                    </button>
                    <button class="win11-btn-standard wox-action-folder" id="btn-wox-folder">
                      <svg class="win11-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"/>
                      </svg>
                      <span>Open Folder</span>
                    </button>
                  </div>
                </div>
              ` : `
                <div class="wox-preview-empty">
                  <span>Select a game to view details and launch</span>
                </div>
              `}
            </div>
          </div>

          <!-- Bottom Shortcut Bar -->
          <div class="wox-footer">
            <div class="wox-shortcuts">
              <span class="shortcut-pill"><kbd>↵</kbd> Launch</span>
              <span class="shortcut-pill"><kbd>Tab</kbd> View Hub</span>
              <span class="shortcut-pill"><kbd>Alt+O</kbd> Folder</span>
              <span class="shortcut-pill"><kbd>Alt+S</kbd> Saves</span>
              <span class="shortcut-pill"><kbd>↑↓</kbd> Navigate</span>
              <span class="shortcut-pill"><kbd>Esc</kbd> Close</span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const backdrop = document.getElementById('wox-backdrop');
    const input = document.getElementById('wox-search-input');
    const escBtn = document.getElementById('wox-esc-btn');
    const resultsContainer = document.getElementById('wox-results-list');

    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });

    escBtn?.addEventListener('click', () => this.close());

    let woxDebounce = null;
    input?.addEventListener('input', (e) => {
      clearTimeout(woxDebounce);
      woxDebounce = setTimeout(() => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        const all = storageService.getAllGames();
        
        if (!this.searchQuery) {
          this.filteredGames = all;
        } else {
          this.filteredGames = all.filter(g =>
            g.title.toLowerCase().includes(this.searchQuery) ||
            (g.cleanTitle && g.cleanTitle.toLowerCase().includes(this.searchQuery)) ||
            g.executablePath.toLowerCase().includes(this.searchQuery)
          );
        }
        this.selectedIndex = 0;
        this.updateSelection();
      }, 50);
    });

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.filteredGames.length > 0) {
          this.selectedIndex = (this.selectedIndex + 1) % this.filteredGames.length;
          this.updateSelection();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.filteredGames.length > 0) {
          this.selectedIndex = (this.selectedIndex - 1 + this.filteredGames.length) % this.filteredGames.length;
          this.updateSelection();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const selected = this.filteredGames[this.selectedIndex];
        if (selected) {
          this.close();
          if (typeof this.onLaunchGame === 'function') {
            this.onLaunchGame(selected);
          }
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const selected = this.filteredGames[this.selectedIndex];
        if (selected) {
          this.close();
          if (typeof this.onSelectGame === 'function') {
            this.onSelectGame(selected);
          }
        }
      } else if (e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        const selected = this.filteredGames[this.selectedIndex];
        if (selected) {
          launcherService.openGameFolder(selected.folderPath);
        }
      } else if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const selected = this.filteredGames[this.selectedIndex];
        if (selected) {
          launcherService.openSaveDirectory(selected);
        }
      } else if (e.key === 'Escape') {
        this.close();
      }
    });

    resultsContainer?.querySelectorAll('.wox-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index, 10);
        this.selectedIndex = idx;
        this.updateSelection();
      });
      item.addEventListener('dblclick', () => {
        const selected = this.filteredGames[this.selectedIndex];
        if (selected) {
          this.close();
          if (typeof this.onLaunchGame === 'function') this.onLaunchGame(selected);
        }
      });
    });

    document.getElementById('btn-wox-launch')?.addEventListener('click', () => {
      const selected = this.filteredGames[this.selectedIndex];
      if (selected) {
        this.close();
        if (typeof this.onLaunchGame === 'function') this.onLaunchGame(selected);
      }
    });

    document.getElementById('btn-wox-folder')?.addEventListener('click', () => {
      const selected = this.filteredGames[this.selectedIndex];
      if (selected) {
        launcherService.openGameFolder(selected.folderPath);
      }
    });
  }

  updateSelection() {
    this.render();
    const input = document.getElementById('wox-search-input');
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}
