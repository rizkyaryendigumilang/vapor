/**
 * Metadata & Artwork Provider Service
 * Retrieves official posters, hero banners, logos, and metadata from:
 * 1. Steam Store API (PC / Steam titles)
 * 2. Recomp Catalog (RecompLauncher local cache + recompstore.com for Nintendo Switch / Switch 2 / Console titles
 *    such as Super Mario, The Legend of Zelda, Metroid, Smash Bros, etc.)
 * Supports multi-source cover search for the in-app artwork selector and CORS-free fallback.
 */

import { withTimeout, isNativeRuntimeActive } from './storage.js';

const RECOMP_CATALOG_URLS = [
  'https://recompstore.com/pc-catalog.json',
  'https://recomplauncher.com/pc-catalog.json'
];

const RECOMP_ABBREVIATIONS = {
  botw: 'breath of the wild',
  totk: 'tears of the kingdom',
  oot: 'ocarina of time',
  wwhd: 'wind waker hd',
  tphd: 'twilight princess hd',
  ssh: 'skyward sword hd',
  sm64: 'super mario 64',
  smw: 'super mario world',
  smb: 'super mario bros',
  smm2: 'super mario maker 2',
  smo: 'super mario odyssey',
  mk8: 'mario kart 8',
  mk8d: 'mario kart 8 deluxe',
  mkw: 'mario kart world',
  mk64: 'mario kart 64',
  ssbu: 'super smash bros ultimate',
  dkc: 'donkey kong country',
  dk64: 'donkey kong 64',
  fe3h: 'fire emblem three houses',
  xcx: 'xenoblade chronicles x',
  mhgu: 'monster hunter generations ultimate'
};

const PLATFORM_HINT_PATTERNS = [
  { regex: /\bswitch\s*2\b/i, origin: 'switch2' },
  { regex: /\b(?:nintendo\s*)?switch\b/i, origin: 'switch' },
  { regex: /\bwii\s*u\b/i, origin: 'wiiu' },
  { regex: /\bwii\b/i, origin: 'wii' },
  { regex: /\b(?:n64|nintendo\s*64)\b/i, origin: 'n64' },
  { regex: /\b(?:gamecube|gc)\b/i, origin: 'gc' },
  { regex: /\b3ds\b/i, origin: '3ds' },
  { regex: /\b(?:nds|ds)\b/i, origin: 'ds' },
  { regex: /\bsnes\b/i, origin: 'snes' },
  { regex: /\bgba\b/i, origin: 'gba' },
  { regex: /\bnes\b/i, origin: 'nes' },
  { regex: /\bps5\b/i, origin: 'ps5' },
  { regex: /\bps4\b/i, origin: 'ps4' },
  { regex: /\bps3\b/i, origin: 'ps3' },
  { regex: /\bps2\b/i, origin: 'ps2' },
  { regex: /\bps1\b/i, origin: 'ps1' },
  { regex: /\bpsp\b/i, origin: 'psp' },
  { regex: /\b(?:x360|xbox\s*360)\b/i, origin: 'x360' }
];

const CONSOLE_FRANCHISE_HINT = /\b(mario|zelda|hyrule|metroid|kirby|donkey\s*kong|pokemon|pok[eé]mon|fire\s*emblem|xenoblade|splatoon|animal\s*crossing|smash\s*bros|pikmin|luigi|yoshi|wario|star\s*fox|f-zero|switch|recomp|n64|wii\s*u|wiiu|gamecube|3ds|eden|yuzu|ryujinx|suyu|citron)\b/i;

export class MetadataService {
  constructor() {
    this.cache = new Map();
    this.recompCache = new Map();
    this.recompCatalog = null;
    this.recompCatalogPromise = null;
    this.isNeutralinoReady = false;
  }

  init() {
    this.isNativeReady = isNativeRuntimeActive();
    this.isNeutralinoReady = this.isNativeReady;
  }

  /**
   * Manually inject a Recomp catalog (useful for testing or preloaded caches).
   */
  setRecompCatalog(apps) {
    this.recompCatalog = this.normalizeRecompCatalog(apps);
    this.recompCache.clear();
  }

  /**
   * Safe HTTP GET request supporting standard fetch and native Neutralino OS fallback (CORS-free).
   */
  async safeFetchJson(url, timeoutMs = 8000) {
    // 1. Try native Neutralino C++ net.get (CORS-free, fast)
    if (this.isNeutralinoReady && typeof window !== 'undefined' && window.Neutralino && window.Neutralino.net) {
      try {
        const netRes = await withTimeout(window.Neutralino.net.get(url), timeoutMs, null);
        if (netRes) {
          const body = typeof netRes === 'string' ? netRes : (netRes.data || netRes.body || netRes);
          return typeof body === 'string' ? JSON.parse(body) : body;
        }
      } catch {
        // Fall through to next options
      }
    }

    // 2. Try standard fetch (works in browser/test environments)
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (response && response.ok) {
          return await response.json();
        }
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch {
      // Fetch failed (e.g. CORS block or timeout)
    }

    return null;
  }

  /**
   * Slim and normalize raw Recomp catalog entries into a lightweight searchable index.
   */
  normalizeRecompCatalog(raw) {
    const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.apps) ? raw.apps : []);
    const normalized = [];

    for (const app of list) {
      if (!app || typeof app !== 'object') continue;
      const coverUrl = app.cover || app.coverUrl || '';
      const bannerUrl = app.hero || app.bannerUrl || coverUrl || '';
      if (!coverUrl && !bannerUrl) continue;

      const about = app.about || {};
      const genres = Array.isArray(about.genres)
        ? about.genres
        : (Array.isArray(app.genres) ? app.genres : (app.genre ? [app.genre] : []));

      normalized.push({
        id: String(app.id || ''),
        name: String(app.name || ''),
        game: String(app.game || about.name || app.name || ''),
        aboutName: String(about.name || ''),
        titleSlug: String(app.title || ''),
        series: String(about.series || app.series || ''),
        origin: String(app.origin || '').toLowerCase(),
        platforms: Array.isArray(about.platforms) ? about.platforms : (Array.isArray(app.platforms) ? app.platforms : []),
        coverUrl: coverUrl || bannerUrl,
        bannerUrl: bannerUrl || coverUrl,
        logoUrl: app.logo || app.logoUrl || '',
        iconUrl: app.icon || app.iconUrl || '',
        developer: String(about.developer || app.developer || app.author || ''),
        publisher: String(about.publisher || app.publisher || ''),
        genres,
        releaseDate: String(about.released || app.releaseDate || app.released || ''),
        description: String(about.summary || app.description || app.blurb || ''),
        stars: Number(app.stars) || 0,
        downloads: Number(app.downloads) || 0
      });
    }

    return normalized;
  }

  /**
   * Load Recomp catalog from local RecompLauncher cache first (instant & offline),
   * falling back to recompstore.com / recomplauncher.com online catalog.
   */
  async loadRecompCatalog(forceRefresh = false) {
    if (this.recompCatalog && !forceRefresh) {
      return this.recompCatalog;
    }
    if (this.recompCatalogPromise && !forceRefresh) {
      return this.recompCatalogPromise;
    }

    this.recompCatalogPromise = (async () => {
      // 1. Try local RecompLauncher cache (%APPDATA%\com.recomplauncher.app\cache\pc-catalog.json)
      if (this.isNeutralinoReady && typeof window !== 'undefined' && window.Neutralino?.filesystem?.readFile) {
        try {
          let appData = '';
          if (window.Neutralino.os?.getEnv) {
            appData = await withTimeout(window.Neutralino.os.getEnv('APPDATA'), 1500, '');
          }
          if (!appData && window.Neutralino.os?.getPath) {
            appData = await withTimeout(window.Neutralino.os.getPath('data'), 1500, '');
          }
          if (appData) {
            const cleanBase = String(appData).replace(/[\\\/]+$/, '');
            const localCatalogPath = `${cleanBase}\\com.recomplauncher.app\\cache\\pc-catalog.json`;
            const rawText = await withTimeout(window.Neutralino.filesystem.readFile(localCatalogPath), 3000, null);
            if (rawText && typeof rawText === 'string') {
              const parsed = JSON.parse(rawText);
              const items = this.normalizeRecompCatalog(parsed);
              if (items.length > 0) {
                this.recompCatalog = items;
                return this.recompCatalog;
              }
            }
          }
        } catch {
          // Local Recomp cache unavailable; fall back to online catalog
        }
      }

      // 2. Online RecompStore / RecompLauncher catalog fallback
      for (const url of RECOMP_CATALOG_URLS) {
        try {
          const parsed = await this.safeFetchJson(url, 8000);
          const items = this.normalizeRecompCatalog(parsed);
          if (items.length > 0) {
            this.recompCatalog = items;
            return this.recompCatalog;
          }
        } catch {
          // Try next mirror
        }
      }

      return [];
    })();

    try {
      return await this.recompCatalogPromise;
    } finally {
      this.recompCatalogPromise = null;
    }
  }

  /**
   * Normalize a game title for comparison and matching.
   */
  normalizeTitle(str) {
    return (str || '')
      .toLowerCase()
      .replace(/[®™©'"!?:;.,\-_\\/()[\]{}#+]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Clean a query specifically for Recomp / console title lookup,
   * extracting any console/platform hint (e.g. "Switch", "Switch 2", "N64")
   * and expanding common abbreviations (BotW, TotK, OoT, MK8, etc.).
   */
  cleanRecompQuery(query) {
    let platformHint = '';
    for (const p of PLATFORM_HINT_PATTERNS) {
      if (p.regex.test(query)) {
        platformHint = p.origin;
        break;
      }
    }

    let cleaned = this.normalizeTitle(query)
      .replace(/\b(?:nintendo\s*)?switch\s*2\b/gi, ' ')
      .replace(/\b(?:nintendo\s*)?switch\b/gi, ' ')
      .replace(/\b(?:recompiled|recomp|pc\s*port|native\s*pc|wii\s*u|wiiu|n64|nintendo\s*64|gamecube|3ds|nds|snes|gba|ps5|ps4|ps3|ps2|ps1|psp|x360|xbox\s*360)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // Expand known abbreviations
    const tokens = cleaned.split(' ').filter(Boolean).map(t => RECOMP_ABBREVIATIONS[t] || t);
    cleaned = tokens.join(' ').replace(/\s+/g, ' ').trim();

    return {
      cleaned: cleaned || this.normalizeTitle(query),
      platformHint
    };
  }

  /**
   * Determine if a game is likely a Recomp / Nintendo Switch / Console title.
   */
  isLikelyConsoleOrRecompGame(game) {
    if (!game) return false;
    if (game.recompAppId) return true;
    const src = String(game.source || game.sourcePlatform || '').toLowerCase();
    if (src === 'recomp') return true;
    const combined = `${game.title || ''} ${game.cleanTitle || ''} ${game.folderPath || ''}`;
    return CONSOLE_FRANCHISE_HINT.test(combined);
  }

  /**
   * Determine if a title or query is a generic system/folder name rather than a game title.
   */
  isGenericTitle(title) {
    if (!title || typeof title !== 'string') return true;
    const norm = this.normalizeTitle(title);
    if (!norm || norm.length < 2) return true;

    const genericTerms = new Set([
      'data', 'game', 'games', 'setup', 'crack', 'cracked', 'new folder', 'downloads',
      'temp', 'backup', 'installer', 'install', 'steam', 'epic', 'epic games',
      'ubisoft', 'origin', 'riot', 'riot games', 'windows', 'system32', 'program files',
      'repack', 'portable', 'standalone', 'switch', 'tools', 'bin', 'emulator', 'local game',
      'recomp', 'recomplauncher', 'recomp launcher', 'launcher', 'gog galaxy', 'ea app'
    ]);

    if (genericTerms.has(norm)) return true;

    const tokens = norm.split(' ').filter(Boolean);
    if (tokens.length > 0 && tokens.every(t => genericTerms.has(t) || t.length <= 1)) {
      return true;
    }
    return false;
  }

  /**
   * Calculate similarity score (0.0 to 1.0) between a search query and a candidate result name.
   */
  calculateTitleSimilarity(query, target) {
    const normQ = this.normalizeTitle(query);
    const normT = this.normalizeTitle(target);
    if (!normQ || !normT) return 0;
    if (normQ === normT) return 1.0;

    const qTokens = normQ.split(' ').filter(t => t.length > 1);
    const tTokens = normT.split(' ').filter(t => t.length > 1);
    if (qTokens.length === 0 || tTokens.length === 0) return 0;

    // Filter common filler/stop words
    const stopWords = new Set(['of', 'the', 'and', 'in', 'a', 'an', 'to', 'for', 'on', 'with', 'by', 'part', 'edition', 'remastered']);
    const sigQ = qTokens.filter(t => !stopWords.has(t));
    const sigT = tTokens.filter(t => !stopWords.has(t));
    const queryTokensToCheck = sigQ.length > 0 ? sigQ : qTokens;

    let matched = 0;
    for (const qt of queryTokensToCheck) {
      if (tTokens.some(tt => tt === qt || (qt.length >= 4 && tt.startsWith(qt)) || (tt.length >= 4 && qt.startsWith(tt)))) {
        matched++;
      }
    }

    const tokenRatio = matched / queryTokensToCheck.length;

    // Distinctive keyword guard: if query contains distinctive words (length >= 4),
    // at least one distinctive word MUST be present in target
    const distinctiveWords = queryTokensToCheck.filter(t => t.length >= 4);
    if (distinctiveWords.length > 0) {
      const hasDistinctiveMatch = distinctiveWords.some(dw =>
        tTokens.some(tt => tt === dw || tt.startsWith(dw) || dw.startsWith(tt))
      );
      if (!hasDistinctiveMatch) {
        return 0.15; // Hard penalty: missing key distinctive keyword (e.g. Zelda, Mario, Wukong)
      }
    }

    // Dice bigram similarity on continuous normalized strings
    const getBigrams = (s) => {
      const bg = new Set();
      for (let i = 0; i < s.length - 1; i++) bg.add(s.slice(i, i + 2));
      return bg;
    };
    const b1 = getBigrams(normQ.replace(/\s+/g, ''));
    const b2 = getBigrams(normT.replace(/\s+/g, ''));
    let intersection = 0;
    for (const b of b1) if (b2.has(b)) intersection++;
    const dice = (2 * intersection) / (b1.size + b2.size || 1);

    // Return combined score: tokenRatio is primary, dice is secondary
    return Math.max(tokenRatio, dice);
  }

  /**
   * Score how well a Recomp catalog entry matches a query.
   * Returns { baseScore, totalScore }.
   */
  scoreRecompEntry(rawQuery, cleanedQuery, platformHint, entry) {
    const normRaw = this.normalizeTitle(rawQuery);
    const compactRaw = normRaw.replace(/\s+/g, '');
    const compactId = this.normalizeTitle(entry.id).replace(/\s+/g, '');
    const normSlug = this.normalizeTitle(entry.titleSlug);

    // Direct Recomp ID / slug match (e.g. "savagewindrecomp", "zelda64recomp", "spaghettikart")
    let baseScore = 0;
    let exactBonus = 0;
    if (compactRaw && compactId && compactRaw === compactId) {
      baseScore = 1.0;
      exactBonus = 0.25;
    } else if (normRaw && normSlug && (normRaw === normSlug || cleanedQuery === normSlug)) {
      baseScore = 1.0;
      exactBonus = 0.2;
    } else {
      const candidates = [entry.game, entry.aboutName, entry.name].filter(Boolean);
      for (const cand of candidates) {
        const normCand = this.normalizeTitle(cand);
        if (normCand && (normCand === cleanedQuery || normCand === normRaw)) {
          baseScore = 1.0;
          exactBonus = Math.max(exactBonus, 0.12);
          continue;
        }
        const s1 = this.calculateTitleSimilarity(cleanedQuery, cand);
        const s2 = cleanedQuery !== normRaw ? this.calculateTitleSimilarity(rawQuery, cand) : 0;
        const best = Math.max(s1, s2);
        if (best > baseScore) baseScore = best;
      }

      // Penalty if entry title is much longer or shorter with mismatched numbers (e.g. Mario Kart 64 vs Mario Kart 8)
      const qNums = (cleanedQuery.match(/\b\d+\b/g) || []);
      if (qNums.length > 0 && baseScore >= 0.5) {
        const entryText = `${entry.game} ${entry.name}`.toLowerCase();
        const allNumsMatch = qNums.every(n => new RegExp(`\\b${n}\\b`).test(entryText));
        if (!allNumsMatch) {
          baseScore *= 0.72;
        }
      }
    }

    let tieBreaker = exactBonus;
    if (baseScore >= 0.5) {
      if (platformHint && entry.origin === platformHint) tieBreaker += 0.05;
      else if (!platformHint && (entry.origin === 'switch' || entry.origin === 'switch2')) tieBreaker += 0.015;
      if (entry.coverUrl && entry.bannerUrl && entry.bannerUrl !== entry.coverUrl) tieBreaker += 0.015;
      if (entry.logoUrl) tieBreaker += 0.01;
      tieBreaker += Math.min(0.01, (entry.stars || 0) / 1000000);
    }

    return {
      baseScore,
      totalScore: baseScore + tieBreaker
    };
  }

  /**
   * Search Recomp catalog for the best matching Switch / Console / Recomp title.
   * Enforces strict similarity (>= 0.68) to prevent mismatched artwork.
   */
  async searchRecomp(query) {
    if (!query || typeof query !== 'string') return null;
    const cleanInput = query.trim();
    if (this.isGenericTitle(cleanInput)) return null;

    const cacheKey = cleanInput.toLowerCase();
    if (this.recompCache.has(cacheKey)) {
      return this.recompCache.get(cacheKey);
    }

    const catalog = await this.loadRecompCatalog();
    if (!catalog || catalog.length === 0) return null;

    const { cleaned, platformHint } = this.cleanRecompQuery(cleanInput);
    if (this.isGenericTitle(cleaned)) return null;

    let bestEntry = null;
    let bestBase = 0;
    let bestTotal = 0;

    for (const entry of catalog) {
      const { baseScore, totalScore } = this.scoreRecompEntry(cleanInput, cleaned, platformHint, entry);
      if (baseScore >= 0.68 && totalScore > bestTotal) {
        bestEntry = entry;
        bestBase = baseScore;
        bestTotal = totalScore;
      }
    }

    if (!bestEntry) {
      this.recompCache.set(cacheKey, null);
      return null;
    }

    const result = {
      recompAppId: bestEntry.id,
      name: bestEntry.game || bestEntry.name,
      recompName: bestEntry.name,
      origin: bestEntry.origin,
      coverUrl: bestEntry.coverUrl,
      bannerUrl: bestEntry.bannerUrl,
      logoUrl: bestEntry.logoUrl,
      iconUrl: bestEntry.iconUrl,
      developer: bestEntry.developer,
      publisher: bestEntry.publisher,
      genres: bestEntry.genres,
      releaseDate: bestEntry.releaseDate,
      description: bestEntry.description,
      similarity: bestBase,
      source: 'recomp'
    };

    this.recompCache.set(cacheKey, result);
    return result;
  }

  /**
   * Search Recomp catalog for multiple matching covers (used in Edit Artwork modal).
   */
  async searchRecompCovers(query, limit = 10) {
    if (!query || typeof query !== 'string') return [];
    const cleanInput = query.trim();
    if (!cleanInput) return [];

    const catalog = await this.loadRecompCatalog();
    if (!catalog || catalog.length === 0) return [];

    const { cleaned, platformHint } = this.cleanRecompQuery(cleanInput);
    const normQuery = this.normalizeTitle(cleaned || cleanInput);
    const queryWords = normQuery.split(' ').filter(w => w.length >= 2);
    const scored = [];

    for (const entry of catalog) {
      const { baseScore, totalScore } = this.scoreRecompEntry(cleanInput, cleaned, platformHint, entry);
      const haystack = this.normalizeTitle(`${entry.game} ${entry.aboutName} ${entry.name} ${entry.series} ${entry.id} ${entry.origin}`);
      const isSubstring = normQuery.length >= 3 && haystack.includes(normQuery);
      const allWordsPresent = queryWords.length > 0 && queryWords.every(w => haystack.includes(w));

      let effectiveScore = totalScore;
      if (baseScore < 0.42) {
        if (allWordsPresent) effectiveScore = Math.max(effectiveScore, 0.58 + (platformHint && entry.origin === platformHint ? 0.05 : 0));
        else if (isSubstring) effectiveScore = Math.max(effectiveScore, 0.50);
        else continue;
      }

      scored.push({ entry, score: effectiveScore });
    }

    scored.sort((a, b) => b.score - a.score);

    // Deduplicate by coverUrl and by canonical game title so users see distinct games (not 5 copies of the same title)
    const results = [];
    const seenUrls = new Set();
    const seenTitles = new Set();

    for (const { entry, score } of scored) {
      const urlKey = (entry.coverUrl || '').toLowerCase();
      const titleKey = this.normalizeTitle(entry.game || entry.name);
      if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) continue;

      seenUrls.add(urlKey);
      if (titleKey) seenTitles.add(titleKey);

      const originBadge = entry.origin ? entry.origin.toUpperCase() : 'CONSOLE';
      results.push({
        appId: null,
        recompAppId: entry.id,
        source: 'recomp',
        sourceLabel: `RECOMP • ${originBadge}`,
        origin: entry.origin,
        name: entry.game || entry.name,
        coverUrl: entry.coverUrl,
        bannerUrl: entry.bannerUrl,
        logoUrl: entry.logoUrl,
        iconUrl: entry.iconUrl,
        description: entry.description,
        developer: entry.developer,
        genres: entry.genres,
        releaseDate: entry.releaseDate,
        score
      });

      if (results.length >= limit) break;
    }

    return results;
  }

  /**
   * Search Steam Store for an App ID matching the query.
   * Enforces strict title similarity (threshold >= 0.68) to prevent mismatched game covers.
   */
  async searchSteam(query) {
    if (!query || typeof query !== 'string') return null;
    const cleanQuery = query.trim();

    if (this.isGenericTitle(cleanQuery)) {
      return null;
    }

    if (this.cache.has(cleanQuery)) {
      return this.cache.get(cleanQuery);
    }

    const trySearch = async (term) => {
      if (this.isGenericTitle(term)) return null;
      const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&l=english&cc=US`;
      const data = await this.safeFetchJson(url);
      if (data && data.items && Array.isArray(data.items) && data.items.length > 0) {
        let bestItem = null;
        let highestSim = 0;

        for (const item of data.items) {
          const sim = this.calculateTitleSimilarity(cleanQuery, item.name);
          if (sim > highestSim) {
            highestSim = sim;
            bestItem = item;
          }
        }

        // Enforce strict similarity threshold (>= 0.68)
        if (bestItem && highestSim >= 0.68) {
          return {
            appId: bestItem.id,
            name: bestItem.name,
            iconUrl: bestItem.tiny_image,
            similarity: highestSim
          };
        }
      }
      return null;
    };

    // 1. Direct query
    let result = await trySearch(cleanQuery);

    // 2. Fallback: split camelCase/PascalCase words (e.g. SpiderMan -> Spider Man)
    if (!result && /([a-z])([A-Z])/.test(cleanQuery)) {
      const spaced = cleanQuery.replace(/([a-z])([A-Z])/g, '$1 $2');
      result = await trySearch(spaced);
    }

    // 3. Fallback: strip scene apostrophes or plural 's' (e.g. Marvels -> Marvel)
    if (!result && /s\b/i.test(cleanQuery)) {
      const deS = cleanQuery.replace(/\b(\w{4,})s\b/gi, '$1');
      result = await trySearch(deS);
    }

    if (result) {
      this.cache.set(cleanQuery, result);
    }

    return result;
  }

  /**
   * Search Steam covers specifically.
   */
  async searchSteamCovers(query, limit = 8) {
    if (!query) return [];
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`;
    const data = await this.safeFetchJson(url);

    if (data && data.items && Array.isArray(data.items)) {
      return data.items.slice(0, limit).map(item => ({
        appId: item.id,
        recompAppId: null,
        source: 'steam',
        sourceLabel: 'STEAM',
        name: item.name,
        coverUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_600x900_2x.jpg`,
        bannerUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${item.id}/library_hero.jpg`,
        logoUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${item.id}/logo.png`,
        iconUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${item.id}/capsule_sm_120.jpg`,
        score: this.calculateTitleSimilarity(query, item.name)
      }));
    }
    return [];
  }

  /**
   * Search multiple covers for in-app cover art selection dialog.
   * Supports source: 'all' (Steam + Recomp), 'recomp' (Switch/Console via Recomp), or 'steam'.
   */
  async searchMultipleCovers(query, source = 'all') {
    if (!query || typeof query !== 'string') return [];
    const trimmed = query.trim();
    if (!trimmed) return [];

    if (source === 'recomp') {
      return await this.searchRecompCovers(trimmed, 12);
    }
    if (source === 'steam') {
      return await this.searchSteamCovers(trimmed, 8);
    }

    // 'all': Search Recomp and Steam in parallel and merge by relevance
    const [recompResults, steamResults] = await Promise.all([
      this.searchRecompCovers(trimmed, 8).catch(() => []),
      this.searchSteamCovers(trimmed, 8).catch(() => [])
    ]);

    const preferRecomp = CONSOLE_FRANCHISE_HINT.test(trimmed);
    const merged = [
      ...recompResults.map(r => ({ ...r, _sortScore: (r.score || 0.5) + (preferRecomp ? 0.25 : 0) })),
      ...steamResults.map(s => ({ ...s, _sortScore: (s.score || 0.5) + (preferRecomp ? 0 : 0.05) }))
    ];

    merged.sort((a, b) => b._sortScore - a._sortScore);
    return merged.slice(0, 12).map(({ _sortScore, ...rest }) => rest);
  }

  /**
   * Get official Steam CDN artwork URLs for a given App ID.
   */
  getSteamArtwork(appId) {
    if (!appId) return null;
    return {
      coverUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
      bannerUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`,
      headerUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
      logoUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`,
      iconUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/capsule_sm_120.jpg`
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
   * Apply a Recomp catalog match onto a game model.
   */
  applyRecompMetadata(game, recompMatch) {
    if (!game || !recompMatch) return game;

    game.recompAppId = recompMatch.recompAppId || game.recompAppId;

    const needsCover = !game.coverUrl || game.coverUrl.startsWith('data:image/svg+xml') || game.coverUrl.includes('shared.cloudflare.steamstatic.com');
    if (needsCover && recompMatch.coverUrl) {
      game.coverUrl = recompMatch.coverUrl;
    }

    const needsBanner = !game.bannerUrl || game.bannerUrl.startsWith('data:image/svg+xml') || game.bannerUrl.includes('shared.cloudflare.steamstatic.com');
    if (needsBanner && recompMatch.bannerUrl) {
      game.bannerUrl = recompMatch.bannerUrl;
    }

    if (!game.logoUrl && recompMatch.logoUrl) {
      game.logoUrl = recompMatch.logoUrl;
    }
    if (!game.iconUrl && recompMatch.iconUrl) {
      game.iconUrl = recompMatch.iconUrl;
    }
    if ((!game.description || game.description.startsWith('Installed locally at')) && recompMatch.description) {
      game.description = recompMatch.description;
    }
    if ((!game.developer || game.developer === 'Unknown Developer' || game.developer === 'Unknown') && recompMatch.developer) {
      game.developer = recompMatch.developer;
    }
    if ((!game.genres || game.genres.length === 0) && Array.isArray(recompMatch.genres) && recompMatch.genres.length > 0) {
      game.genres = recompMatch.genres;
    }
    if (!game.releaseDate && recompMatch.releaseDate) {
      game.releaseDate = recompMatch.releaseDate;
    }

    return game;
  }

  /**
   * Enrich a game model with metadata & artwork from Steam and/or Recomp catalog.
   */
  async enrichGame(game) {
    if (!game) return game;

    const query = game.cleanTitle || game.title;
    let appId = game.appId;
    let recompMatch = null;

    const preferRecomp = !appId && this.isLikelyConsoleOrRecompGame(game);

    if (preferRecomp) {
      // Try Recomp catalog FIRST for Switch / Nintendo / Console / Recomp titles
      recompMatch = await this.searchRecomp(game.recompAppId || query);
      if (recompMatch) {
        this.applyRecompMetadata(game, recompMatch);
      }
    }

    // If not matched via Recomp yet and no Steam appId, search Steam
    if (!recompMatch && !appId) {
      const searchResult = await this.searchSteam(query);
      if (searchResult && searchResult.appId) {
        appId = searchResult.appId;
        game.appId = appId;
      }
    }

    if (appId) {
      const artwork = this.getSteamArtwork(appId);
      // Replace if missing, inline SVG fallback, or outdated CDN domain
      const needsCover = !game.coverUrl || game.coverUrl.startsWith('data:image/svg+xml') || game.coverUrl.includes('shared.cloudflare.steamstatic.com');
      if (needsCover && artwork.coverUrl) {
        game.coverUrl = artwork.coverUrl;
      }
      const needsBanner = !game.bannerUrl || game.bannerUrl.startsWith('data:image/svg+xml') || game.bannerUrl.includes('shared.cloudflare.steamstatic.com');
      if (needsBanner && artwork.bannerUrl) {
        game.bannerUrl = artwork.bannerUrl;
      }
      if (!game.logoUrl || game.logoUrl.includes('shared.cloudflare.steamstatic.com')) {
        game.logoUrl = artwork.logoUrl;
      }
      if (!game.iconUrl || game.iconUrl.includes('shared.cloudflare.steamstatic.com')) {
        game.iconUrl = artwork.iconUrl;
      }

      // Fetch extended details (genres, developer, release date, description)
      const details = await this.fetchGameDetails(appId);
      if (details) {
        game.description = details.description || game.description;
        game.developer = details.developer || game.developer;
        game.genres = details.genres || game.genres;
        game.releaseDate = details.releaseDate || game.releaseDate;
        game.screenshots = details.screenshots && details.screenshots.length > 0 ? details.screenshots : game.screenshots;
      }

      if (!game.screenshots || game.screenshots.length === 0) {
        game.screenshots = [1, 2, 3, 4].map(n => `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/ss_${n}.jpg`);
      }
    } else if (!recompMatch) {
      // Steam had no match — automatically fallback to Recomp catalog (covers non-Steam console titles)
      recompMatch = await this.searchRecomp(query);
      if (recompMatch) {
        this.applyRecompMetadata(game, recompMatch);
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

    await this.cacheGameCoverOffline(game);

    return game;
  }

  /**
   * Cache remote cover & banner artwork on local disk via Rust backend so the
   * library loads instantaneously and remains 100% visible offline.
   */
  async cacheGameCoverOffline(game) {
    if (!game || !game.id || typeof window === 'undefined' || !window.VaporNative?.cacheCoverImage) {
      return false;
    }

    let updated = false;
    try {
      for (const [suffix, field, remoteField] of [['cover', 'coverUrl', 'remoteCoverUrl'], ['banner', 'bannerUrl', 'remoteBannerUrl']]) {
        const key = `${game.id}_${suffix}`;
        if (game[field] && /^https?:\/\//i.test(game[field])) {
          const cached = await window.VaporNative.cacheCoverImage(key, game[field]);
          if (cached?.startsWith('data:image/')) {
            game[remoteField] = game[remoteField] || game[field];
            game[field] = cached;
            updated = true;
          }
        } else if (suffix === 'cover' && !game[field] && window.VaporNative.getCachedCover) {
          const existing = await window.VaporNative.getCachedCover(key);
          if (existing) {
            game[field] = existing;
            updated = true;
          }
        }
      }
    } catch (err) {
      console.warn(`Offline cover cache skipped for ${game.title}:`, err);
    }

    return updated;
  }
}

export const metadataService = new MetadataService();
