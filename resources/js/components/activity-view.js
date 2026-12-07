/**
 * Vapor UI - Gaming Activity & Metrics Hub Component
 * Calibrated single-accent telemetry dashboard with zero dummy data, tabular numerals,
 * GPU-composited bar scale transforms, and interactive star rating delegation.
 */

import { storageService } from '../services/storage.js';
import { launcherService } from '../services/launcher.js';
import { escapeHtml, safeUrl } from '../utils/sanitize.js';

export class ActivityViewComponent {
  constructor({ containerId, onOpenGame }) {
    this.container = document.getElementById(containerId);
    this.onOpenGame = onOpenGame;
    this.ledgerView = 'table'; // 'table' | 'grid'
  }

  renderStars(rating, gameId) {
    const safeId = escapeHtml(gameId);
    let starsHtml = '';
    for (let i = 1; i <= 5; i++) {
      const isFilled = i <= rating ? 'filled' : '';
      starsHtml += `
        <svg class="activity-star-icon ${isFilled}" data-star-idx="${i}" data-game-id="${safeId}" viewBox="0 0 24 24" aria-hidden="true" title="Rate ${i} star${i > 1 ? 's' : ''}">
          <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
        </svg>
      `;
    }
    return starsHtml;
  }

  render() {
    const mainContent = this.container || document.getElementById('main-content');
    if (!mainContent) return;

    const allGames = storageService.getAllGames();
    const totalSeconds = allGames.reduce((acc, g) => acc + (g.playtimeSeconds || 0), 0);
    const totalHours = (totalSeconds / 3600).toFixed(1);
    const favoritesCount = allGames.filter(g => g.isFavorite).length;
    const playedGames = allGames.filter(g => (g.playtimeSeconds || 0) > 0);
    const unplayedCount = allGames.length - playedGames.length;
    const avgPlaytimeHours = allGames.length > 0 ? (totalSeconds / allGames.length / 3600).toFixed(1) : '0.0';

    const steamGames = allGames.filter(g => (g.sourcePlatform || g.source || '').toLowerCase() === 'steam');
    const recompGames = allGames.filter(g => (g.sourcePlatform || g.source || '').toLowerCase() === 'recomp' || Boolean(g.recompAppId));
    const standaloneCount = Math.max(0, allGames.length - steamGames.length - recompGames.length);
    const goldbergGames = allGames.filter(g => (g.emulatorType || '').toLowerCase().includes('goldberg') || (g.emulatorType || '').toLowerCase().includes('emulator'));

    const steamCount = steamGames.length;
    const recompCount = recompGames.length;
    const goldbergCount = goldbergGames.length;

    const sumSec = (arr) => arr.reduce((acc, g) => acc + (g.playtimeSeconds || 0), 0);
    const steamHours = (sumSec(steamGames) / 3600).toFixed(1);
    const recompHours = (sumSec(recompGames) / 3600).toFixed(1);
    const standaloneHours = (Math.max(0, totalSeconds - sumSec(steamGames) - sumSec(recompGames)) / 3600).toFixed(1);
    const goldbergHours = (sumSec(goldbergGames) / 3600).toFixed(1);

    const sumSnaps = (arr) => arr.reduce((acc, g) => acc + (g.saveSnapshots ? g.saveSnapshots.length : 0), 0);
    const steamSnapshots = sumSnaps(steamGames);
    const recompSnapshots = sumSnaps(recompGames);
    const standaloneSnapshots = sumSnaps(allGames.filter(g => (g.sourcePlatform || g.source || 'standalone').toLowerCase() === 'standalone'));
    const goldbergSnapshots = sumSnaps(goldbergGames);
    const totalSnapshots = steamSnapshots + recompSnapshots + standaloneSnapshots;

    // GPU scaleY ratios (0..1) — zero height layout animation thrashing
    const ratio = (val, maxVal) => (maxVal > 0 && val > 0 ? Math.max(0.08, Math.min(1, val / maxVal)).toFixed(3) : '0');
    const maxCount = Math.max(0, steamCount, recompCount, standaloneCount, goldbergCount);
    const maxHours = Math.max(0, parseFloat(steamHours), parseFloat(recompHours), parseFloat(standaloneHours), parseFloat(goldbergHours));
    const maxSnaps = Math.max(0, steamSnapshots, recompSnapshots, standaloneSnapshots, goldbergSnapshots);

    const sortedByPlaytime = [...allGames].sort((a, b) => (b.playtimeSeconds || 0) - (a.playtimeSeconds || 0));
    const mostPlayed = sortedByPlaytime.length > 0 && sortedByPlaytime[0].playtimeSeconds > 0 ? sortedByPlaytime[0] : null;
    const topPlayed = sortedByPlaytime.filter(g => (g.playtimeSeconds || 0) > 0).slice(0, 5);
    const maxPlaytimeSeconds = Math.max(1, topPlayed[0]?.playtimeSeconds || 1);

    const spotlightPlayed = [...allGames]
      .filter(g => (g.playtimeSeconds || 0) > 0)
      .sort((a, b) => new Date(b.lastPlayed || 0) - new Date(a.lastPlayed || 0))
      .slice(0, 3);
    const spotlightDiscoveries = [...allGames].slice(0, 6);

    const getStarRating = (g) => (typeof g.userRating === 'number' && g.userRating > 0 ? g.userRating : 0);
    const getCompletionPct = (g) => {
      if (typeof g.completionPct === 'number') return g.completionPct;
      if (typeof g.achievementsPct === 'number') return g.achievementsPct;
      return 0;
    };

    mainContent.innerHTML = `
      <section class="win11-page-container" aria-label="Gaming Activity and Metrics">
        <header class="win11-page-header">
          <div>
            <h1 class="win11-page-title">Gaming Activity &amp; Metrics</h1>
            <p class="win11-page-subtitle">Track offline playtime, library ecosystem breakdown, save milestones, and your catalog ledger.</p>
          </div>
        </header>

        <!-- 6 KPI Metric Cards Grid (Tabular Numerals) -->
        <div class="win11-stats-grid win11-stats-grid-auto">
          <div class="win11-stat-card" style="--item-idx: 0;">
            <span class="win11-stat-card-title">Total Games</span>
            <span class="win11-stat-card-number tabular-num">${allGames.length}</span>
            <span class="win11-stat-card-sub">In local offline library</span>
          </div>
          <div class="win11-stat-card" style="--item-idx: 1;">
            <span class="win11-stat-card-title">Hours Logged</span>
            <span class="win11-stat-card-number tabular-num">${totalHours} hrs</span>
            <span class="win11-stat-card-sub">Time tracked by Vapor</span>
          </div>
          <div class="win11-stat-card" style="--item-idx: 2;">
            <span class="win11-stat-card-title">Favorite Titles</span>
            <span class="win11-stat-card-number tabular-num">${favoritesCount}</span>
            <span class="win11-stat-card-sub">Starred in your library</span>
          </div>
          <div class="win11-stat-card" style="--item-idx: 3;">
            <span class="win11-stat-card-title">Most Played</span>
            <span class="win11-stat-card-number win11-stat-title-truncate" title="${escapeHtml(mostPlayed ? mostPlayed.title : 'None yet')}">${escapeHtml(mostPlayed ? mostPlayed.title : 'None yet')}</span>
            <span class="win11-stat-card-sub tabular-num">${escapeHtml(mostPlayed ? mostPlayed.formattedPlaytime : '0 hrs')}</span>
          </div>
          <div class="win11-stat-card" style="--item-idx: 4;">
            <span class="win11-stat-card-title">Active Titles</span>
            <span class="win11-stat-card-number tabular-num">${playedGames.length} <span class="win11-stat-denom">/ ${allGames.length}</span></span>
            <span class="win11-stat-card-sub tabular-num">${allGames.length > 0 ? Math.round((playedGames.length / allGames.length) * 100) : 0}% library played</span>
          </div>
          <div class="win11-stat-card" style="--item-idx: 5;">
            <span class="win11-stat-card-title">Avg Playtime</span>
            <span class="win11-stat-card-number tabular-num">${avgPlaytimeHours} hrs</span>
            <span class="win11-stat-card-sub">Per installed title</span>
          </div>
        </div>

        <!-- 1. Spotlight Row -->
        <div class="activity-spotlight-section">
          <div class="activity-spotlight-group activity-spotlight-played">
            <div class="activity-spotlight-label">
              <span>Recently Played</span>
              <span class="activity-label-accent">Active Titles</span>
            </div>
            <div class="activity-spotlight-cards">
              ${spotlightPlayed.length === 0 ? `
                <div class="activity-empty-hint">No games played recently (0 hrs logged).</div>
              ` : spotlightPlayed.map(g => {
                const safeTitle = escapeHtml(g.title);
                const cover = safeUrl(g.coverUrl || g.verticalCoverUrl, '/icons/fluent_logo.png');
                const plat = escapeHtml((g.sourcePlatform || g.source || 'standalone').toUpperCase());
                return `
                  <div class="activity-spotlight-card" data-game-id="${escapeHtml(g.id)}" title="${safeTitle}">
                    <div class="activity-spotlight-poster-wrap">
                      <img class="activity-spotlight-poster" src="${cover}" alt="${safeTitle} cover" onerror="this.src='/icons/fluent_logo.png'" />
                      <span class="activity-spotlight-badge tabular-num">${escapeHtml(g.playtimeSeconds > 0 ? g.formattedPlaytime : '0h')}</span>
                    </div>
                    <div class="activity-spotlight-info">
                      <div class="activity-spotlight-title">${safeTitle}</div>
                      <div class="activity-spotlight-sub">
                        <span>${plat}</span>
                        <span class="tabular-num">${g.playtimeSeconds > 0 ? ((g.playtimeSeconds || 0) / 3600).toFixed(0) + 'h' : '0h'}</span>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="activity-spotlight-group activity-spotlight-catalog">
            <div class="activity-spotlight-label">
              <span>Library Catalog Highlights</span>
              <span class="activity-label-muted tabular-num">${allGames.length} titles available</span>
            </div>
            <div class="activity-spotlight-cards">
              ${spotlightDiscoveries.length === 0 ? `
                <div class="activity-empty-hint">No games in library yet.</div>
              ` : spotlightDiscoveries.map(g => {
                const safeTitle = escapeHtml(g.title);
                const cover = safeUrl(g.coverUrl || g.verticalCoverUrl, '/icons/fluent_logo.png');
                const plat = escapeHtml((g.recompAppId ? 'RECOMP' : (g.sourcePlatform || g.source || 'standalone')).toUpperCase());
                return `
                  <div class="activity-spotlight-card" data-game-id="${escapeHtml(g.id)}" title="${safeTitle}">
                    <div class="activity-spotlight-poster-wrap">
                      <img class="activity-spotlight-poster" src="${cover}" alt="${safeTitle} cover" onerror="this.src='/icons/fluent_logo.png'" />
                      <span class="activity-spotlight-badge tabular-num">${escapeHtml(g.playtimeSeconds > 0 ? g.formattedPlaytime : '0h')}</span>
                    </div>
                    <div class="activity-spotlight-info">
                      <div class="activity-spotlight-title">${safeTitle}</div>
                      <div class="activity-spotlight-sub">
                        <span>${plat}</span>
                        <span class="activity-status-ok">Installed</span>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- 2. Calibrated Single-Accent Distribution Bar Charts (GPU scaleY) -->
        <div class="activity-barchart-grid">
          <div class="activity-barchart-card">
            <div class="barchart-header">
              <div class="barchart-metric-title">
                <span class="barchart-metric-accent primary tabular-num">+${allGames.length} games indexed</span>
                <span class="barchart-metric-total tabular-num">(${allGames.length} total)</span>
              </div>
            </div>
            <div class="barchart-bars-row">
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${steamCount}</span>
                <div class="barchart-track"><div class="barchart-fill primary" style="--bar-scale: ${ratio(steamCount, maxCount)};"></div></div>
                <span class="barchart-col-label">Steam</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${recompCount}</span>
                <div class="barchart-track"><div class="barchart-fill primary" style="--bar-scale: ${ratio(recompCount, maxCount)};"></div></div>
                <span class="barchart-col-label">Recomp</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${standaloneCount}</span>
                <div class="barchart-track"><div class="barchart-fill primary" style="--bar-scale: ${ratio(standaloneCount, maxCount)};"></div></div>
                <span class="barchart-col-label">Native</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${goldbergCount}</span>
                <div class="barchart-track"><div class="barchart-fill primary" style="--bar-scale: ${ratio(goldbergCount, maxCount)};"></div></div>
                <span class="barchart-col-label">Emulator</span>
              </div>
            </div>
          </div>

          <div class="activity-barchart-card">
            <div class="barchart-header">
              <div class="barchart-metric-title">
                <span class="barchart-metric-accent green tabular-num">+${totalSnapshots} milestones</span>
                <span class="barchart-metric-total tabular-num">(${totalSnapshots} total)</span>
              </div>
            </div>
            <div class="barchart-bars-row">
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${steamSnapshots}</span>
                <div class="barchart-track"><div class="barchart-fill green" style="--bar-scale: ${ratio(steamSnapshots, maxSnaps)};"></div></div>
                <span class="barchart-col-label">Steam</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${recompSnapshots}</span>
                <div class="barchart-track"><div class="barchart-fill green" style="--bar-scale: ${ratio(recompSnapshots, maxSnaps)};"></div></div>
                <span class="barchart-col-label">Recomp</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${standaloneSnapshots}</span>
                <div class="barchart-track"><div class="barchart-fill green" style="--bar-scale: ${ratio(standaloneSnapshots, maxSnaps)};"></div></div>
                <span class="barchart-col-label">Native</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${goldbergSnapshots}</span>
                <div class="barchart-track"><div class="barchart-fill green" style="--bar-scale: ${ratio(goldbergSnapshots, maxSnaps)};"></div></div>
                <span class="barchart-col-label">Emulator</span>
              </div>
            </div>
          </div>

          <div class="activity-barchart-card">
            <div class="barchart-header">
              <div class="barchart-metric-title">
                <span class="barchart-metric-accent neutral tabular-num">+${totalHours} hours played</span>
                <span class="barchart-metric-total tabular-num">(${totalHours} total)</span>
              </div>
            </div>
            <div class="barchart-bars-row">
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${Math.round(parseFloat(steamHours) || 0)}</span>
                <div class="barchart-track"><div class="barchart-fill neutral" style="--bar-scale: ${ratio(parseFloat(steamHours), maxHours)};"></div></div>
                <span class="barchart-col-label">Steam</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${Math.round(parseFloat(recompHours) || 0)}</span>
                <div class="barchart-track"><div class="barchart-fill neutral" style="--bar-scale: ${ratio(parseFloat(recompHours), maxHours)};"></div></div>
                <span class="barchart-col-label">Recomp</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${Math.round(parseFloat(standaloneHours) || 0)}</span>
                <div class="barchart-track"><div class="barchart-fill neutral" style="--bar-scale: ${ratio(parseFloat(standaloneHours), maxHours)};"></div></div>
                <span class="barchart-col-label">Native</span>
              </div>
              <div class="barchart-bar-col">
                <span class="barchart-col-count tabular-num">${Math.round(parseFloat(goldbergHours) || 0)}</span>
                <div class="barchart-track"><div class="barchart-fill neutral" style="--bar-scale: ${ratio(parseFloat(goldbergHours), maxHours)};"></div></div>
                <span class="barchart-col-label">Emulator</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. Catalog Ledger Table & Poster Grid -->
        <div class="activity-ledger-card">
          <div class="activity-ledger-toolbar">
            <div class="activity-ledger-title-group">
              <svg class="activity-toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/>
              </svg>
              <div>
                <span class="activity-ledger-title">Recent Activity &amp; Library Ledger</span>
                <span class="activity-ledger-subtitle tabular-num"> &bull; ${allGames.length} imported games</span>
              </div>
            </div>

            <div class="activity-view-toggle">
              <button type="button" class="activity-view-toggle-btn ${this.ledgerView === 'table' ? 'active' : ''}" id="btn-toggle-activity-table" title="View as Ledger Table">
                <svg class="activity-btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/></svg>
                <span>Ledger Table</span>
              </button>
              <button type="button" class="activity-view-toggle-btn ${this.ledgerView === 'grid' ? 'active' : ''}" id="btn-toggle-activity-grid" title="View as Poster Grid">
                <svg class="activity-btn-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z"/></svg>
                <span>Poster Grid</span>
              </button>
            </div>
          </div>

          <div id="activity-ledger-table-container" class="activity-table-scroll ${this.ledgerView === 'table' ? '' : 'is-hidden'}">
            <table class="activity-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Progress</th>
                  <th>Playtime</th>
                  <th>My Rating</th>
                  <th>My Tags</th>
                  <th>Status</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${allGames.length === 0 ? `
                  <tr><td colspan="7" class="activity-empty-cell">No games imported in library yet.</td></tr>
                ` : allGames.map(g => {
                  const safeTitle = escapeHtml(g.title);
                  const safeDev = escapeHtml(g.developer || 'Offline Game');
                  const safeId = escapeHtml(g.id);
                  const cover = safeUrl(g.coverUrl || g.verticalCoverUrl, '/icons/fluent_logo.png');
                  const rating = getStarRating(g);
                  const completionPct = getCompletionPct(g);
                  const platformTag = escapeHtml((g.recompAppId ? 'RECOMP' : (g.sourcePlatform || g.source || 'standalone')).toUpperCase());
                  const isRunning = launcherService.isGameRunning(g.id);

                  return `
                    <tr data-game-id="${safeId}">
                      <td>
                        <div class="activity-title-cell" data-game-id="${safeId}" title="Open Game Hub for ${safeTitle}">
                          <img class="activity-mini-cover" src="${cover}" alt="${safeTitle} cover" onerror="this.src='/icons/fluent_logo.png'" />
                          <div>
                            <div class="activity-title-name">${safeTitle}</div>
                            <div class="activity-title-dev">${safeDev}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div class="activity-progress-bar-wrap">
                          <div class="activity-progress-bar-track">
                            <div class="activity-progress-bar-fill" style="--progress-scale: ${(completionPct / 100).toFixed(3)};"></div>
                          </div>
                          <span class="activity-progress-pct tabular-num">${completionPct}%</span>
                        </div>
                      </td>
                      <td>
                        <span class="activity-hours-cell tabular-num">${g.playtimeSeconds > 0 ? ((g.playtimeSeconds || 0) / 3600).toFixed(0) + 'h' : '0h'}</span>
                      </td>
                      <td>
                        <div class="activity-stars-cell" data-game-id="${safeId}">
                          ${this.renderStars(rating, g.id)}
                        </div>
                      </td>
                      <td>
                        <div class="activity-tags-cell">
                          ${g.playtimeSeconds > 0 ? '<span class="tag-badge now-playing">Now playing</span>' : '<span class="tag-badge next-to-play">Next to play</span>'}
                          ${g.isFavorite ? '<span class="tag-badge favorite">Favorites</span>' : ''}
                          <span class="tag-badge platform">${platformTag}</span>
                        </div>
                      </td>
                      <td>
                        <span class="status-installed-badge"><span class="status-dot"></span>Installed</span>
                      </td>
                      <td class="text-right">
                        <button type="button" class="action-play-btn" data-action="play" data-game-id="${safeId}" title="Launch ${safeTitle}">
                          <svg class="action-play-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
                          <span>${isRunning ? 'Running' : 'Play'}</span>
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div id="activity-ledger-grid-container" class="activity-grid-pad ${this.ledgerView === 'grid' ? '' : 'is-hidden'}">
            <div class="activity-catalog-grid">
              ${allGames.map(g => {
                const safeTitle = escapeHtml(g.title);
                const cover = safeUrl(g.coverUrl || g.verticalCoverUrl, '/icons/fluent_logo.png');
                const plat = escapeHtml((g.recompAppId ? 'RECOMP' : (g.sourcePlatform || g.source || 'standalone')).toUpperCase());
                return `
                  <div class="activity-catalog-card" data-game-id="${escapeHtml(g.id)}" title="${safeTitle}">
                    <img class="activity-catalog-cover" src="${cover}" alt="${safeTitle} cover" onerror="this.src='/icons/fluent_logo.png'" />
                    <div class="activity-catalog-title">${safeTitle}</div>
                    <div class="activity-catalog-meta">
                      <span class="win11-platform-chip small ${escapeHtml((g.sourcePlatform || 'standalone').toLowerCase())}">${plat}</span>
                      <span class="activity-catalog-time tabular-num">${escapeHtml(g.playtimeSeconds > 0 ? g.formattedPlaytime : 'Unplayed')}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- 4. Playtime Leaderboard & Library Ecosystem -->
        <div class="activity-dashboard-layout">
          <div class="activity-dashboard-columns">
            <div class="activity-card">
              <div class="activity-card-header">
                <div class="activity-card-title">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>
                  <span>Playtime Leaderboard</span>
                </div>
                <span class="activity-card-subtitle">Top games by hours logged</span>
              </div>

              <div class="activity-leaderboard-list">
                ${topPlayed.length === 0 ? `
                  <div class="activity-empty-hint center">No games played yet. Launch games to build your leaderboard.</div>
                ` : topPlayed.map((g, idx) => {
                  const pctScale = Math.max(0.04, (g.playtimeSeconds || 0) / maxPlaytimeSeconds).toFixed(3);
                  const rankClass = idx === 0 ? 'rank-1' : (idx === 1 ? 'rank-2' : (idx === 2 ? 'rank-3' : ''));
                  const safeTitle = escapeHtml(g.title);
                  const cover = safeUrl(g.coverUrl || g.verticalCoverUrl, '/icons/fluent_logo.png');
                  return `
                    <div class="activity-rank-row" data-game-id="${escapeHtml(g.id)}" title="Click to view ${safeTitle}">
                      <div class="activity-rank-badge ${rankClass} tabular-num">#${idx + 1}</div>
                      <img class="activity-rank-poster" src="${cover}" alt="${safeTitle} poster" onerror="this.src='/icons/fluent_logo.png'" />
                      <div class="activity-rank-info">
                        <div class="activity-rank-title-row">
                          <span class="activity-rank-title">${safeTitle}</span>
                          <span class="win11-platform-chip small ${escapeHtml((g.sourcePlatform || 'standalone').toLowerCase())}">
                            ${escapeHtml((g.sourcePlatform || 'STANDALONE').toUpperCase())}
                          </span>
                        </div>
                        <div class="activity-rank-bar-bg">
                          <div class="activity-rank-bar-fill" style="--progress-scale: ${pctScale};"></div>
                        </div>
                      </div>
                      <div class="activity-rank-hours">
                        <span class="activity-rank-hours-val tabular-num">${escapeHtml(g.formattedPlaytime || '0m')}</span>
                        <span class="activity-rank-hours-sub tabular-num">${((g.playtimeSeconds || 0) / 3600).toFixed(1)} hrs</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="activity-card">
              <div class="activity-card-header">
                <div class="activity-card-title">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
                  <span>Library Ecosystem</span>
                </div>
                <span class="activity-card-subtitle">Source breakdown</span>
              </div>

              <div class="activity-metric-pill-row">
                <div class="activity-metric-item">
                  <span class="activity-metric-item-label"><span class="eco-dot eco-steam"></span>Steam Library</span>
                  <span class="activity-metric-item-val tabular-num">${steamCount} titles (${allGames.length > 0 ? Math.round((steamCount / allGames.length) * 100) : 0}%)</span>
                </div>
                <div class="activity-metric-item">
                  <span class="activity-metric-item-label"><span class="eco-dot eco-recomp"></span>Recomp / Switch</span>
                  <span class="activity-metric-item-val tabular-num">${recompCount} titles (${allGames.length > 0 ? Math.round((recompCount / allGames.length) * 100) : 0}%)</span>
                </div>
                <div class="activity-metric-item">
                  <span class="activity-metric-item-label"><span class="eco-dot eco-native"></span>Standalone / Native</span>
                  <span class="activity-metric-item-val tabular-num">${standaloneCount} titles (${allGames.length > 0 ? Math.round((standaloneCount / allGames.length) * 100) : 0}%)</span>
                </div>
                <div class="activity-metric-item">
                  <span class="activity-metric-item-label"><span class="eco-dot eco-unplayed"></span>Unplayed Backlog</span>
                  <span class="activity-metric-item-val tabular-num">${unplayedCount} titles</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    // Wire game navigation clicks
    mainContent.querySelectorAll('.activity-spotlight-card, .activity-rank-row, .activity-catalog-card, .activity-title-cell').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.closest('.action-play-btn') || e.target.closest('.activity-star-icon')) return;
        const game = storageService.getGameById(item.dataset.gameId);
        if (game) this.onOpenGame?.(game);
      });
    });

    // Wire Table / Grid switcher
    const btnTable = document.getElementById('btn-toggle-activity-table');
    const btnGrid = document.getElementById('btn-toggle-activity-grid');
    const tableContainer = document.getElementById('activity-ledger-table-container');
    const gridContainer = document.getElementById('activity-ledger-grid-container');

    if (btnTable && btnGrid && tableContainer && gridContainer) {
      btnTable.addEventListener('click', () => {
        this.ledgerView = 'table';
        btnTable.classList.add('active');
        btnGrid.classList.remove('active');
        tableContainer.classList.remove('is-hidden');
        gridContainer.classList.add('is-hidden');
      });
      btnGrid.addEventListener('click', () => {
        this.ledgerView = 'grid';
        btnGrid.classList.add('active');
        btnTable.classList.remove('active');
        tableContainer.classList.add('is-hidden');
        gridContainer.classList.remove('is-hidden');
      });
    }

    // Wire Play buttons
    mainContent.querySelectorAll('.action-play-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const game = storageService.getGameById(btn.dataset.gameId);
        if (!game) return;
        if (launcherService.isGameRunning(game.id)) {
          await launcherService.stopGame(game.id);
          btn.querySelector('span').textContent = 'Play';
        } else {
          await launcherService.launchGame(game);
          btn.querySelector('span').textContent = 'Running';
        }
      });
    });

    // Wire Interactive Star Ratings via clean event delegation (supports unlimited re-clicks)
    mainContent.querySelectorAll('.activity-stars-cell').forEach(cell => {
      cell.addEventListener('click', async (e) => {
        const starEl = e.target.closest('.activity-star-icon');
        if (!starEl) return;
        e.stopPropagation();
        const starIdx = Number(starEl.dataset.starIdx) || 0;
        const gameId = starEl.dataset.gameId;
        if (gameId && starIdx > 0) {
          await storageService.updateRating(gameId, starIdx);
          cell.innerHTML = this.renderStars(starIdx, gameId);
        }
      });
    });
  }
}
