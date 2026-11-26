/**
 * Steam Metadata & Artwork Provider Service
 * Searches Steam for App IDs and retrieves official posters, hero banners, and metadata.
 * Supports multiple cover search for in-app artwork selector and CORS-free fallback.
 */

export class MetadataService {
  constructor() {
    this.cache = new Map();
    this.isNeutralinoReady = false;
  }

  init() {
    this.isNeutralinoReady = typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined';
  }

  /**
   * Safe HTTP GET request supporting standard fetch and native Neutralino OS fallback (CORS-free).
   */
  async safeFetchJson(url) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fetch failed, try native command if Neutralino is available
      if (this.isNeutralinoReady) {
        try {
          const safeUrl = url.replace(/'/g, "''");
          const psCommand = `powershell.exe -NoProfile -Command "(Invoke-RestMethod -Uri '${safeUrl}' -Method Get | ConvertTo-Json -Depth 5)"`;
          const res = await window.Neutralino.os.execCommand(psCommand);
          if (res && res.output) {
            return JSON.parse(res.output);
          }
        } catch {
          // Native fallback also failed
        }
      }
    }
    return null;
  }

  /**
   * Search Steam Store for an App ID matching the query.
   */
  async searchSteam(query) {
    if (!query || typeof query !== 'string') return null;
    const cleanQuery = query.trim();

    if (this.cache.has(cleanQuery)) {
      return this.cache.get(cleanQuery);
    }

    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(cleanQuery)}&l=english&cc=US`;
    const data = await this.safeFetchJson(url);

    if (data && data.items && data.items.length > 0) {
      const topResult = data.items[0];
      const result = {
        appId: topResult.id,
        name: topResult.name,
        iconUrl: topResult.tiny_image
      };
      this.cache.set(cleanQuery, result);
      return result;
    }

    return null;
  }

  /**
   * Search multiple covers for in-app cover art selection dialog.
   */
  async searchMultipleCovers(query) {
    if (!query) return [];
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`;
    const data = await this.safeFetchJson(url);

    if (data && data.items && Array.isArray(data.items)) {
      return data.items.slice(0, 8).map(item => ({
        appId: item.id,
        name: item.name,
        coverUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_600x900_2x.jpg`,
        bannerUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_hero.jpg`,
        logoUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${item.id}/logo.png`
      }));
    }
    return [];
  }

  /**
   * Get official Steam CDN artwork URLs for a given App ID.
   */
  getSteamArtwork(appId) {
    if (!appId) return null;
    return {
      coverUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
      bannerUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`,
      headerUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
      logoUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`,
      iconUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/capsule_sm_120.jpg`
    };
  }

  /**
   * Fetch extended game details (genres, developer, release date, description, screenshots).
   */
  async fetchGameDetails(appId) {
    if (!appId) return null;

    const url = `https://store.steampowered.com/api/appdetails?appids=${appId}`;
    const json = await this.safeFetchJson(url);

    if (json && json[appId] && json[appId].success) {
      const d = json[appId].data;
      return {
        title: d.name,
        description: d.short_description || '',
        developer: Array.isArray(d.developers) ? d.developers.join(', ') : 'Unknown',
        publisher: Array.isArray(d.publishers) ? d.publishers.join(', ') : '',
        genres: Array.isArray(d.genres) ? d.genres.map(g => g.description) : [],
        releaseDate: d.release_date ? d.release_date.date : '',
        screenshots: Array.isArray(d.screenshots) ? d.screenshots.map(s => s.path_full) : []
      };
    }

    return null;
  }

  /**
   * Generates a sleek, collectible-card style SVG fallback poster for games without official cover.
   */
  generateFallbackCover(title) {
    const safeTitle = (title || 'Unknown Game')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Derive deterministic accent color from title hash
    let hash = 0;
    for (let i = 0; i < safeTitle.length; i++) {
      hash = safeTitle.charCodeAt(i) + ((hash << 5) - hash);
    }
    const initial = (safeTitle.charAt(0) || 'G').toUpperCase();

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450">
        <rect width="300" height="450" fill="#18181b" />
        <rect x="12" y="12" width="276" height="426" rx="4" fill="none" stroke="#27272a" stroke-width="1.5" />
        <rect x="110" y="150" width="80" height="80" rx="8" fill="#202023" stroke="#3f3f46" stroke-width="1.5" />
        <text x="150" y="206" fill="#f4f4f5" font-size="40" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', sans-serif" text-anchor="middle">
          ${initial}
        </text>
        <text x="150" y="270" fill="#f4f4f5" font-size="16" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', sans-serif" text-anchor="middle">
          ${safeTitle}
        </text>
        <text x="150" y="295" fill="#a1a1aa" font-size="11" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', sans-serif" text-anchor="middle">
          Local Game
        </text>
      </svg>
    `.trim();

    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  /**
   * Enrich a game model with metadata & artwork.
   */
  async enrichGame(game) {
    if (!game) return game;

    let appId = game.appId;

    // If appId not known, search online
    if (!appId) {
      const query = game.cleanTitle || game.title;
      const searchResult = await this.searchSteam(query);
      if (searchResult && searchResult.appId) {
        appId = searchResult.appId;
        game.appId = appId;
      }
    }

    if (appId) {
      const artwork = this.getSteamArtwork(appId);
      // Keep local cover if user or folder provided one, otherwise use Steam CDN
      if (!game.coverUrl) {
        game.coverUrl = artwork.coverUrl;
      }
      if (!game.bannerUrl) {
        game.bannerUrl = artwork.bannerUrl;
      }
      if (!game.logoUrl) {
        game.logoUrl = artwork.logoUrl;
      }
      if (!game.iconUrl) {
        game.iconUrl = artwork.iconUrl;
      }

      // Fetch extended details (genres, developer, release date, description)
      const details = await this.fetchGameDetails(appId);
      if (details) {
        game.description = details.description || game.description;
        game.developer = details.developer || game.developer;
        game.genres = details.genres || game.genres;
        game.releaseDate = details.releaseDate || game.releaseDate;
        game.screenshots = details.screenshots || game.screenshots;
      }
    }

    // Fallbacks if still missing
    if (!game.coverUrl) {
      game.coverUrl = this.generateFallbackCover(game.title);
    }
    if (!game.bannerUrl) {
      game.bannerUrl = game.coverUrl;
    }
    if (!game.description) {
      game.description = `Installed locally at ${game.folderPath}. Ready to launch.`;
    }

    return game;
  }
}

export const metadataService = new MetadataService();
