/**
 * Game Data Model
 */
export class Game {
  constructor(data = {}) {
    const normalizeUrl = (url) => {
      if (!url || typeof url !== 'string') return '';
      return url.replace('shared.cloudflare.steamstatic.com', 'shared.steamstatic.com');
    };

    this.id = data.id || `game_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    this.title = data.title || 'Untitled Game';
    this.cleanTitle = data.cleanTitle || this.title;
    this.folderPath = data.folderPath || '';
    this.executablePath = data.executablePath || '';
    this.availableExecutables = data.availableExecutables || [];
    this.appId = data.appId || data.steamAppId || null;
    this.coverUrl = normalizeUrl(data.coverUrl);
    this.bannerUrl = normalizeUrl(data.bannerUrl);
    this.remoteCoverUrl = normalizeUrl(data.remoteCoverUrl);
    this.remoteBannerUrl = normalizeUrl(data.remoteBannerUrl);
    this.localCoverPath = data.localCoverPath || '';
    this.logoUrl = normalizeUrl(data.logoUrl);
    this.iconUrl = normalizeUrl(data.iconUrl);
    this.description = data.description || '';
    this.genres = data.genres || [];
    this.developer = data.developer || 'Unknown Developer';
    this.releaseDate = data.releaseDate || '';
    this.screenshots = data.screenshots || [];
    this.playtimeSeconds = data.playtimeSeconds || 0;
    this.lastPlayed = data.lastPlayed || null; // ISO string
    this.isFavorite = Boolean(data.isFavorite);
    this.launchArgs = data.launchArgs || '';
    this.launchPreset = data.launchPreset || 'default';
    this.runAsAdmin = Boolean(data.runAsAdmin);
    this.emulatorType = data.emulatorType || 'Native Standalone Executable';
    this.source = data.source || data.sourcePlatform || 'standalone'; // 'standalone' | 'steam' | 'recomp'
    this.sourcePlatform = this.source;
    this.steamAppId = this.appId;
    this.recompAppId = data.recompAppId || null;
    this.controllerProfileId = data.controllerProfileId || 'default';
    this.macroSchemeId = data.macroSchemeId || 'turbo_attack';
    this.autoApplyControls = data.autoApplyControls !== false;
    this.savePath = data.savePath || '';
    this.saveSnapshots = data.saveSnapshots || [];
    this.userRating = Number(data.userRating) || 0;
    this.userTags = Array.isArray(data.userTags) ? data.userTags : [];
    this.performanceProfile = data.performanceProfile || null;
    this.performanceLogs = Array.isArray(data.performanceLogs) ? data.performanceLogs.slice(0, 50) : [];
    this.addedAt = data.addedAt || new Date().toISOString();
  }

  get formattedPlaytime() {
    if (!this.playtimeSeconds || this.playtimeSeconds < 60) {
      return this.playtimeSeconds > 0 ? '< 1 minute' : 'Never played';
    }
    const minutes = Math.floor(this.playtimeSeconds / 60);
    if (minutes < 60) {
      return `${minutes} minutes`;
    }
    const hours = (this.playtimeSeconds / 3600).toFixed(1);
    return `${hours} hours`;
  }

  get formattedLastPlayed() {
    if (!this.lastPlayed) return 'Never';
    const date = new Date(this.lastPlayed);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      cleanTitle: this.cleanTitle,
      folderPath: this.folderPath,
      executablePath: this.executablePath,
      availableExecutables: this.availableExecutables,
      appId: this.appId,
      coverUrl: this.coverUrl,
      bannerUrl: this.bannerUrl,
      remoteCoverUrl: this.remoteCoverUrl,
      remoteBannerUrl: this.remoteBannerUrl,
      localCoverPath: this.localCoverPath,
      logoUrl: this.logoUrl,
      iconUrl: this.iconUrl,
      description: this.description,
      genres: this.genres,
      developer: this.developer,
      releaseDate: this.releaseDate,
      screenshots: this.screenshots,
      playtimeSeconds: this.playtimeSeconds,
      lastPlayed: this.lastPlayed,
      isFavorite: this.isFavorite,
      launchArgs: this.launchArgs,
      launchPreset: this.launchPreset,
      runAsAdmin: this.runAsAdmin,
      emulatorType: this.emulatorType,
      source: this.source,
      sourcePlatform: this.source,
      steamAppId: this.appId,
      recompAppId: this.recompAppId,
      controllerProfileId: this.controllerProfileId,
      macroSchemeId: this.macroSchemeId,
      autoApplyControls: this.autoApplyControls,
      savePath: this.savePath,
      saveSnapshots: this.saveSnapshots,
      userRating: this.userRating,
      userTags: this.userTags,
      performanceProfile: this.performanceProfile,
      performanceLogs: this.performanceLogs.slice(0, 50),
      addedAt: this.addedAt
    };
  }
}
