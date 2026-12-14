/**
 * Vapor UI - Wox Command Palette Component
 * (Inspired by Wox-launcher/Wox & Raycast Spotlight)
 * Features floating spotlight input, fuzzy game matching, split preview panel,
 * prefix action commands (>play, >saves, >folder, >rescan, >stats, >add, >settings),
 * and keyboard-first action shortcuts.
 * Strictly unslopped: authentic SVGs, zero emoji.
 */

import { storageService } from '../services/storage.js';
import { launcherService } from '../services/launcher.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class CommandPaletteComponent {
  constructor({ containerId, onSelectGame, onLaunchGame, onTriggerAction }) {
    this.container = document.getElementById(containerId);
    this.onSelectGame = onSelectGame;
    this.onLaunchGame = onLaunchGame;
    this.onTriggerAction = onTriggerAction;

    this.isOpen = false;
    this.selectedIndex = 0;
    this.filteredGames = [];
    this.searchQuery = '';
    this.isActionCommandMode = false;
    this.actionCommands = [
      { id: 'play', title: '>play', desc: 'Launch or toggle the highlighted game process' },
      { id: 'steam', title: '>steam', desc: 'Launch installed Steam desktop client' },
      { id: 'recomp', title: '>recomp', desc: 'Launch installed RecompLauncher desktop client' },
      { id: 'scan-steam', title: '>scan-steam', desc: 'Auto-detect and scan Steam library folders' },
      { id: 'scan-d', title: '>scan-d', desc: 'Open folder scanner for standalone game drives' },
      { id: 'saves', title: '>saves', desc: 'Open save backup snapshots and AppData directory' },
      { id: 'folder', title: '>folder', desc: 'Open game installation folder in Explorer' },
      { id: 'rescan', title: '>rescan', desc: 'Rescan all configured library folders' },
      { id: 'stats', title: '>stats', desc: 'View gaming activity metrics and play time' },
      { id: 'add', title: '>add', desc: 'Add new game or library directory' },
      { id: 'perf', title: '>perf', desc: 'Hardware diagnostics, bottleneck radar & game optimizer' },
      { id: 'optimizer', title: '>optimizer', desc: 'Open GPU & Hardware Acceleration Optimizer menu' },
      { id: 'diagnostics', title: '>diagnostics', desc: 'Inspect system CPU, GPU, VRAM, and storage health' },
      { id: 'profile', title: '>profile', desc: 'Switch security profile role (Owner / User Luar)' },
      { id: 'theme', title: '>theme', desc: 'Toggle Light / Dark mode color scheme (Ctrl + D)' },
      { id: 'settings', title: '>settings', desc: 'Open Vapor preferences and configurations' }
    ];
    this.filteredActions = [];
  }

  open() {
    this.isOpen = true;
    this._isRendered = false;
    this.selectedIndex = 0;
    this.searchQuery = '';
    this.isActionCommandMode = false;
    this.filteredGames = storageService.getAllGames();
    this.filteredActions = this.actionCommands;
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
    this._isRendered = false;
    if (this.container) {
      this.container.innerHTML = '';
    }
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  getResultsHtml() {
    if (this.isActionCommandMode) {
      if (this.filteredActions.length === 0) {
        return `
          <div class="wox-empty">
            <span>No action matching "${escapeHtml(this.searchQuery)}"</span>
          </div>
        `;
      }
      return this.filteredActions.map((act, idx) => {
        const active = idx === this.selectedIndex;
        return `
          <div class="wox-item ${active ? 'active' : ''}" data-type="action" data-index="${idx}">
            <div class="wox-item-info">
              <div class="wox-item-title" style="color: var(--win11-accent); font-weight: 600;">${act.title}</div>
              <div class="wox-item-sub">${act.desc}</div>
            </div>
            <span class="wox-item-badge">Action</span>
          </div>
        `;
      }).join('');
    }

    if (this.filteredGames.length === 0) {
      return `
        <div class="wox-empty">
          <span>No games found matching "${escapeHtml(this.searchQuery)}"</span>
        </div>
      `;
    }

    return this.filteredGames.map((game, idx) => {
      const active = idx === this.selectedIndex;
      const gameRunning = launcherService.isGameRunning(game.id);
      return `
        <div class="wox-item ${active ? 'active' : ''}" data-type="game" data-index="${idx}">
          <img class="wox-item-icon" src="${safeUrl(game.coverUrl, '/icons/fluent_logo.png')}" data-fallback="/icons/fluent_logo.png" alt="${escapeHtml(game.title)} cover" />
          <div class="wox-item-info">
            <div class="wox-item-title">${escapeHtml(game.title)}</div>
            <div class="wox-item-sub">${escapeHtml((game.executablePath || '').replace(/^.*[\\\/]/, ''))} &bull; ${escapeHtml(game.formattedPlaytime || '')}</div>
          </div>
          ${gameRunning ? '<span class="wox-item-badge running">Running</span>' : '<span class="wox-item-badge">x64</span>'}
        </div>
      `;
    }).join('');
  }

  getPreviewHtml(selectedGame, isRunning) {
    if (this.isActionCommandMode) {
      return `
        <div class="wox-preview-content" style="padding: 24px;">
          <h3 class="wox-preview-title">Wox Action Command</h3>
          <div class="wox-preview-developer">Execute launcher routines instantly</div>
          <div style="margin-top: 14px; font-size: 12px; color: var(--win11-text-secondary); line-height: 1.6;">
            Press <kbd style="background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 4px;">↵ Enter</kbd> to execute the selected command.
          </div>
        </div>
      `;
    }

    if (!selectedGame) {
      return `
        <div class="wox-preview-empty">
          <span>Select a game to view details and launch</span>
        </div>
      `;
    }

    return `
      <div class="wox-preview-cover-wrapper">
        <img class="wox-preview-cover" src="${safeUrl(selectedGame.coverUrl, '/icons/fluent_logo.png')}" data-fallback="/icons/fluent_logo.png" alt="${escapeHtml(selectedGame.title)} cover preview" />
      </div>

      <div class="wox-preview-content">
        <h3 class="wox-preview-title">${escapeHtml(selectedGame.title)}</h3>
        <div class="wox-preview-developer">${escapeHtml(selectedGame.developer || 'Standalone PC Game')}</div>
        
        <div class="wox-preview-tags">
          ${(selectedGame.genres || []).slice(0, 3).map(g => `<span class="wox-preview-tag">${escapeHtml(g)}</span>`).join('')}
          <span class="wox-preview-tag wox-tag-accent">Native x64</span>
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
    `;
  }

  render() {
    if (!this.container || !this.isOpen) return;

    this.isActionCommandMode = this.searchQuery.startsWith('>');
    const selectedGame = (!this.isActionCommandMode && this.filteredGames.length > 0) ? this.filteredGames[this.selectedIndex] : null;
    const isRunning = selectedGame ? launcherService.isGameRunning(selectedGame.id) : false;

    this.container.innerHTML = `
      <div class="wox-backdrop" id="wox-backdrop">
        <div class="wox-palette" id="wox-palette">
          <!-- Spotlight Search Header -->
          <div class="wox-header">
            <img class="wox-logo-badge" src="/icons/wox_logo.png" alt="Wox" />
            <input 
              type="text" 
              id="wox-search-input" 
              class="wox-input" 
              placeholder="Search library or type > for actions (>play, >saves, >folder, >rescan)..." 
              value="${escapeHtml(this.searchQuery)}"
              autocomplete="off"
              spellcheck="false"
            />
            <span class="wox-esc-badge" id="wox-esc-btn">ESC</span>
          </div>

          <!-- Split Results & Live Preview -->
          <div class="wox-body">
            <div class="wox-results" id="wox-results-list">
              ${this.getResultsHtml()}
            </div>
            <div class="wox-preview" id="wox-preview-pane">
              ${this.getPreviewHtml(selectedGame, isRunning)}
            </div>
          </div>

          <!-- Bottom Shortcut Bar -->
          <div class="wox-footer">
            <div class="wox-shortcuts">
              <span class="shortcut-pill"><kbd>↵</kbd> Launch / Execute</span>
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

  updateResultsAndPreview(selectedGame, isRunning) {
    const resultsContainer = document.getElementById('wox-results-list');
    const previewContainer = document.getElementById('wox-preview-pane') || this.container?.querySelector('.wox-preview');

    if (resultsContainer) {
      resultsContainer.innerHTML = this.getResultsHtml();
      this.bindResultEvents(resultsContainer);
    }

    if (previewContainer) {
      previewContainer.innerHTML = this.getPreviewHtml(selectedGame, isRunning);
      this.bindPreviewEvents();
    }
  }

  bindResultEvents(resultsContainer) {
    resultsContainer?.querySelectorAll('.wox-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index, 10);
        this.selectedIndex = idx;
        this.updateSelection();
      });
      item.addEventListener('dblclick', () => {
        if (this.isActionCommandMode) {
          const act = this.filteredActions[this.selectedIndex];
          if (act) {
            this.close();
            if (typeof this.onTriggerAction === 'function') this.onTriggerAction(act.id);
          }
        } else {
          const selected = this.filteredGames[this.selectedIndex];
          if (selected) {
            this.close();
            if (typeof this.onLaunchGame === 'function') this.onLaunchGame(selected);
          }
        }
      });
    });
  }

  bindPreviewEvents() {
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
        
        if (this.searchQuery.startsWith('>')) {
          this.isActionCommandMode = true;
          const cmdTerm = this.searchQuery.replace(/^>/, '').trim();
          if (!cmdTerm) {
            this.filteredActions = this.actionCommands;
          } else {
            this.filteredActions = this.actionCommands.filter(a => a.id.includes(cmdTerm) || a.title.includes(cmdTerm));
          }
        } else {
          this.isActionCommandMode = false;
          const all = storageService.getAllGames();
          if (!this.searchQuery) {
            this.filteredGames = all;
          } else {
            this.filteredGames = all.filter(g =>
              (g.title || '').toLowerCase().includes(this.searchQuery) ||
              (g.cleanTitle && g.cleanTitle.toLowerCase().includes(this.searchQuery)) ||
              (g.executablePath && g.executablePath.toLowerCase().includes(this.searchQuery))
            );
          }
        }
        this.selectedIndex = 0;
        this.updateSelection();
      }, 50);
    });

    input?.addEventListener('keydown', (e) => {
      const listLength = this.isActionCommandMode ? this.filteredActions.length : this.filteredGames.length;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (listLength > 0) {
          this.selectedIndex = (this.selectedIndex + 1) % listLength;
          this.updateSelection();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (listLength > 0) {
          this.selectedIndex = (this.selectedIndex - 1 + listLength) % listLength;
          this.updateSelection();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (this.isActionCommandMode) {
          const act = this.filteredActions[this.selectedIndex];
          if (act) {
            this.close();
            if (typeof this.onTriggerAction === 'function') {
              this.onTriggerAction(act.id);
            }
          }
        } else {
          const selected = this.filteredGames[this.selectedIndex];
          if (selected) {
            this.close();
            if (typeof this.onLaunchGame === 'function') {
              this.onLaunchGame(selected);
            }
          }
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (!this.isActionCommandMode) {
          const selected = this.filteredGames[this.selectedIndex];
          if (selected) {
            this.close();
            if (typeof this.onSelectGame === 'function') {
              this.onSelectGame(selected);
            }
          }
        }
      } else if (e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        if (!this.isActionCommandMode) {
          const selected = this.filteredGames[this.selectedIndex];
          if (selected) launcherService.openGameFolder(selected.folderPath);
        }
      } else if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!this.isActionCommandMode) {
          const selected = this.filteredGames[this.selectedIndex];
          if (selected) launcherService.openSaveDirectory(selected);
        }
      } else if (e.key === 'Escape') {
        this.close();
      }
    });

    this.bindResultEvents(resultsContainer);
    this.bindPreviewEvents();
  }

  updateSelection() {
    const input = document.getElementById('wox-search-input');
    const start = input ? input.selectionStart : null;
    const end = input ? input.selectionEnd : null;
    this.render();
    const newInput = document.getElementById('wox-search-input');
    if (newInput) {
      newInput.focus?.();
      if (typeof start === 'number' && typeof end === 'number' && typeof newInput.setSelectionRange === 'function') {
        newInput.setSelectionRange(start, end);
      }
    }
    const activeItem = this.container?.querySelector('.wox-item.active');
    if (activeItem && typeof activeItem.scrollIntoView === 'function') {
      activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}
