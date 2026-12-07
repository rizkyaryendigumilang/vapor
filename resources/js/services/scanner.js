/**
 * Directory Scanner & Executable Resolver Service
 * Scans directories for game installations, detects steam_appid.txt & local covers,
 * filters junk binaries, and resolves main executables.
 */

import { metadataService } from './metadata.js';
import { storageService } from './storage.js';

// Common game abbreviations & aliases to canonical Steam titles
const GAME_ALIASES = {
  'gta v': 'Grand Theft Auto V',
  'gta 5': 'Grand Theft Auto V',
  'gta iv': 'Grand Theft Auto IV',
  'gta 4': 'Grand Theft Auto IV',
  'gta sa': 'Grand Theft Auto: San Andreas',
  'rdr2': 'Red Dead Redemption 2',
  'rdr 2': 'Red Dead Redemption 2',
  'gow': 'God of War',
  'gow ragnarok': 'God of War Ragnarok',
  're2': 'Resident Evil 2',
  're3': 'Resident Evil 3',
  're4': 'Resident Evil 4',
  're7': 'Resident Evil 7 Biohazard',
  're8': 'Resident Evil Village',
  'ac valhalla': "Assassin's Creed Valhalla",
  'ac odyssey': "Assassin's Creed Odyssey",
  'ac origins': "Assassin's Creed Origins",
  'ac mirage': "Assassin's Creed Mirage",
  'cp2077': 'Cyberpunk 2077',
  'nfs unbound': 'Need for Speed Unbound',
  'nfs heat': 'Need for Speed Heat',
  'pes 2021': 'eFootball PES 2021',
  'fifa 23': 'EA SPORTS FIFA 23',
  'fc 24': 'EA SPORTS FC 24',
  'forza 5': 'Forza Horizon 5',
  'fh5': 'Forza Horizon 5'
};

// Scene groups, repackers, and junk tags to remove from game titles
const RELEASE_TAGS_REGEX = [
  /\[(FitGirl|DODI|Chimecho|KaOs|ElAmigos|TinyRepack|Gnarly|Xatab|rg-mechanics)[^\]]*\]/gi,
  /\b(FitGirl|DODI|ElAmigos|KaOs|Xatab)\s*Repack\b/gi,
  /\b(CODEX|RUNE|EMPRESS|CPY|SKIDROW|PLAZA|FLT|TENOKE|GOG|PROPHET|RELOADED|Razor1911|DEVIANCE|FAIRLIGHT|DARKSiDERS|TiNYiSO|HOODLUM|SiMPLEX)\b/gi,
  /\bv\d+(\.\d+)+[a-z0-9_.-]*/gi,
  /\bBuild[._]\d+[a-z0-9_.-]*/gi,
  /\bUpdate[._\s]*v?\d+[a-z0-9_.-]*/gi,
  /\b(MULTi\d*|MULTi-ENG|MULTi-12|MULTi-18|ENG|RUS|JPN)\b/gi,
  /\b(Deluxe|Digital Deluxe|Ultimate|Gold|Standard|Complete|GOTY|Game of the Year|Special)\s*Edition\b/gi,
  /\b(Early Access|Portable|Direct Play|Cracked|Repack|Pre-Installed|Uncut)\b/gi
];

// Binaries that should NEVER be considered game launch targets
const EXECUTABLE_BLACKLIST = [
  /^unins.*\.exe$/i,
  /^uninstall.*\.exe$/i,
  /^setup.*\.exe$/i,
  /^.*setup.*\.exe$/i,
  /^installer.*\.exe$/i,
  /^.*prereq.*\.exe$/i,
  /^dxsetup.*\.exe$/i,
  /^dxwebsetup.*\.exe$/i,
  /^vc_redist.*\.exe$/i,
  /^vcredist.*\.exe$/i,
  /^oalinst.*\.exe$/i,
  /^dotNetFx.*\.exe$/i,
  /^dotnet.*\.exe$/i,
  /^.*crash.*\.exe$/i,
  /^.*sysinfo.*\.exe$/i,
  /^UnityCrashHandler.*\.exe$/i,
  /^EpicWebHelper.*\.exe$/i,
  /^EpicGamesLauncher.*\.exe$/i,
  /^EasyAntiCheat.*\.exe$/i,
  /^BEService.*\.exe$/i,
  /^steam\.exe$/i,
  /^steamerrorreporter.*\.exe$/i,
  /^goggame-.*\.exe$/i,
  /^language_setup.*\.exe$/i,
  /^config.*\.exe$/i,
  /^launch.*settings.*\.exe$/i
];

const LOCAL_COVER_FILENAMES = [
  'cover.jpg', 'cover.png', 'cover.jpeg',
  'poster.jpg', 'poster.png', 'poster.jpeg',
  'folder.jpg', 'folder.png',
  'header.jpg', 'header.png',
  'banner.jpg', 'banner.png'
];

export function parseAppIdFromContent(content) {
  if (!content || typeof content !== 'string') return null;
  // Match ini format: AppId = 123456, TargetAppId = 123456, SteamAppId = 123456
  const iniMatch = content.match(/(?:AppId|TargetAppId|SteamAppId|appid)\s*=\s*(\d{3,8})/i);
  if (iniMatch) {
    const id = parseInt(iniMatch[1], 10);
    if (id > 0) return id;
  }
  // Match JSON format: "appid": 123456
  const jsonMatch = content.match(/"(?:appid|AppId|steam_appid)":\s*(\d{3,8})/i);
  if (jsonMatch) {
    const id = parseInt(jsonMatch[1], 10);
    if (id > 0) return id;
  }
  // Match standalone number on line (steam_appid.txt)
  const plainMatch = content.match(/^\s*(\d{3,8})\s*$/m) || content.match(/\b\d{3,8}\b/);
  if (plainMatch) {
    const id = parseInt(plainMatch[1] || plainMatch[0], 10);
    if (id > 0) return id;
  }
  return null;
}

export function getSteamArtworkUrls(appId) {
  if (!appId) return { coverUrl: '', bannerUrl: '', logoUrl: '' };
  return {
    coverUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
    bannerUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`,
    logoUrl: `https://shared.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`
  };
}

export function cleanGameTitle(rawName) {
  if (!rawName || typeof rawName !== 'string') return '';

  let cleaned = rawName;

  // 1. Strip known release tags & version numbers FIRST before replacing dots
  for (const regex of RELEASE_TAGS_REGEX) {
    cleaned = cleaned.replace(regex, ' ');
  }

  // 2. Replace dots, underscores, and dashes surrounded by spaces or at word boundaries
  cleaned = cleaned.replace(/[._]/g, ' ');

  // 2b. If the string is kebab-cased (3+ words joined by hyphens, e.g. Legend-of-Zelda-Ocarina-of-Time), convert hyphens to spaces
  if (/^[A-Za-z0-9]+(-[A-Za-z0-9]+){2,}$/.test(cleaned.trim())) {
    cleaned = cleaned.replace(/-/g, ' ');
  }

  // 3. Remove leftover brackets or parentheses
  cleaned = cleaned.replace(/[\[\(\{][\s]*[\]\)\}]/g, ' ');

  // 4. Remove leading/trailing dashes and symbols
  cleaned = cleaned.replace(/^[\s-–—:]+|[\s-–—:]+$/g, '');

  // 5. Normalize multi-spaces
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 6. Check common aliases (e.g. "GTA V" -> "Grand Theft Auto V")
  const lower = cleaned.toLowerCase();
  if (GAME_ALIASES[lower]) {
    return GAME_ALIASES[lower];
  }

  return cleaned || rawName.trim();
}

const GAME_BINARY_EXT_REGEX = /\.(exe|appimage|x86_64|x86|app|sh)$/i;

export function joinNativePath(basePath, ...parts) {
  const base = String(basePath || '');
  const usePosix = base.startsWith('/') || (!/^[a-zA-Z]:/.test(base) && base.includes('/'));
  const sep = usePosix ? '/' : '\\';
  let result = base === '/' ? '/' : base.replace(/[\\\/]+$/, '');
  for (const raw of parts) {
    if (!raw) continue;
    const cleaned = String(raw).replace(/^[\\\/]+|[\\\/]+$/g, '').replace(/[\\\/]+/g, sep);
    if (!cleaned) continue;
    if (!result || result === '/') {
      result = result === '/' ? `/${cleaned}` : cleaned;
    } else {
      result = `${result}${sep}${cleaned}`;
    }
  }
  return result;
}

export function isSupportedGameBinary(filename) {
  return Boolean(filename && GAME_BINARY_EXT_REGEX.test(filename));
}

export function isBlacklistedExecutable(filename) {
  if (!isSupportedGameBinary(filename)) return true;
  const base = filename.replace(/^.*[\\\/]/, '');
  const normalizedBase = base.replace(GAME_BINARY_EXT_REGEX, '.exe');
  return EXECUTABLE_BLACKLIST.some(regex => regex.test(normalizedBase));
}

export function scoreExecutable(exeName, folderName, relativePath = '') {
  if (isBlacklistedExecutable(exeName)) return -100;

  let score = 10;
  const exeBase = exeName.toLowerCase().replace(GAME_BINARY_EXT_REGEX, '');
  const cleanFolder = cleanGameTitle(folderName).toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanExe = exeBase.replace(/[^a-z0-9]/g, '');

  // Exact or high match with sanitized title
  if (cleanExe === cleanFolder && cleanFolder.length > 0) {
    score += 150;
  } else if (cleanExe.includes(cleanFolder) || (cleanFolder.length > 3 && cleanFolder.includes(cleanExe))) {
    score += 80;
  }

  // Keywords that often designate primary game binaries
  if (/shipping\.exe$/i.test(exeName)) score += 60;
  if (/game\.exe$/i.test(exeName)) score += 50;
  if (/launcher\.exe$/i.test(exeName)) score += 35;
  if (/^start.*\.exe$/i.test(exeName)) score += 30;

  // Prefer root or standard binary paths (Binaries/Win64)
  const normRel = relativePath.toLowerCase().replace(/\\/g, '/');
  if (!normRel.includes('/')) {
    // Located in root folder
    score += 25;
  } else if (normRel.includes('binaries/win64') || normRel.includes('bin/x64')) {
    score += 45;
  } else if (normRel.includes('redist') || normRel.includes('support') || normRel.includes('commonredist')) {
    score -= 80;
  }

  // Demote 32-bit if 64-bit exists
  if (/x86\.exe$/i.test(exeName) || /win32\.exe$/i.test(exeName)) score -= 15;
  if (/x64\.exe$/i.test(exeName) || /win64\.exe$/i.test(exeName)) score += 20;

  return score;
}

export function detectEmulator(entries = []) {
  if (!Array.isArray(entries)) return 'Native Standalone Executable';
  const names = entries.map(e => (typeof e === 'string' ? e : e.entry || '').toLowerCase());
  if (names.some(n => n.includes('steam_settings'))) return 'Goldberg Steam Emulator';
  if (names.some(n => n === 'steam_emu.ini' || n === 'codex.ini' || n === 'rune.ini')) return 'CODEX / RUNE Emulator';
  if (names.some(n => n === 'flt.ini' || n.includes('fairlight'))) return 'FLT Emulator';
  if (names.some(n => n === 'steam_api64.dll' || n === 'steam_api.dll')) return 'Steam API Wrapper';
  return 'Native Standalone Executable';
}

export function detectGameSource(folderPath = '', executables = []) {
  const normalized = (folderPath || '').toLowerCase().replace(/\\/g, '/');
  if (normalized.includes('steamapps') || normalized.includes('/steam/')) {
    return 'steam';
  }
  if (normalized.includes('recomp') || executables.some(e => (e.name || '').toLowerCase().includes('recomp'))) {
    return 'recomp';
  }
  return 'standalone';
}

export class ScannerService {
  constructor() {
    this.isNeutralinoReady = false;
  }

  init() {
    this.isNeutralinoReady = typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined' && Boolean(window.NL_PORT) && Boolean(window.NL_TOKEN);
  }

  async findEmulatorInFolder(folderPath) {
    if (!this.isNeutralinoReady) return 'Native Standalone Executable';
    try {
      const entries = await window.Neutralino.filesystem.readDirectory(folderPath);
      return detectEmulator(entries);
    } catch {
      return 'Native Standalone Executable';
    }
  }

  /**
   * Check for steam_appid.txt or emulator .ini files to get exact Steam App ID.
   * Almost all cracked games include this file.
   */
  async findSteamAppId(folderPath) {
    if (!this.isNeutralinoReady) return null;

    const candidateFiles = [
      joinNativePath(folderPath, 'steam_appid.txt'),
      joinNativePath(folderPath, 'Game', 'steam_appid.txt'),
      joinNativePath(folderPath, 'bin', 'x64', 'steam_appid.txt'),
      joinNativePath(folderPath, 'Binaries', 'Win64', 'steam_appid.txt'),
      joinNativePath(folderPath, 'steam_settings', 'steam_appid.txt'),
      joinNativePath(folderPath, 'steam_emu.ini'),
      joinNativePath(folderPath, 'Game', 'steam_emu.ini'),
      joinNativePath(folderPath, 'bin', 'x64', 'steam_emu.ini'),
      joinNativePath(folderPath, 'Binaries', 'Win64', 'steam_emu.ini'),
      joinNativePath(folderPath, 'flt.ini'),
      joinNativePath(folderPath, 'codex.ini'),
      joinNativePath(folderPath, 'rune.ini')
    ];

    for (const filePath of candidateFiles) {
      try {
        const content = await window.Neutralino.filesystem.readFile(filePath);
        if (content) {
          const appId = parseAppIdFromContent(content);
          if (appId) return appId;
        }
      } catch {
        // File doesn't exist at this candidate path, check next
      }
    }

    return null;
  }

  /**
   * Check if a local cover image exists inside the game directory.
   */
  async findLocalCover(folderPath) {
    if (!this.isNeutralinoReady) return null;

    for (const name of LOCAL_COVER_FILENAMES) {
      const fullPath = joinNativePath(folderPath, name);
      try {
        const stats = await window.Neutralino.filesystem.getStats(fullPath);
        if (stats && stats.size > 0) {
          if (typeof window !== 'undefined' && window.VaporNative?.readImageDataUri) {
            try {
              const dataUri = await window.VaporNative.readImageDataUri(fullPath);
              if (dataUri) return dataUri;
            } catch {}
          }
          return fullPath;
        }
      } catch {
        // Not present
      }
    }
    return null;
  }

  /**
   * Find candidate executables inside a game directory recursively (up to 3 levels).
   */
  async findExecutablesInFolder(folderPath, maxDepth = 3) {
    if (typeof window !== 'undefined' && window.VaporNative?.scanExecutables) {
      try {
        const nativeExes = await window.VaporNative.scanExecutables(folderPath, maxDepth);
        if (Array.isArray(nativeExes)) {
          return nativeExes;
        }
      } catch (err) {
        console.warn('Rust executable scan failed, falling back:', err);
      }
    }

    const executables = [];

    if (!this.isNeutralinoReady) {
      return executables;
    }

    const traverse = async (currentPath, currentDepth, relativePrefix = '') => {
      if (currentDepth > maxDepth) return;
      try {
        const entries = await window.Neutralino.filesystem.readDirectory(currentPath);
        for (const entry of entries) {
          if (entry.entry === '.' || entry.entry === '..') continue;

          const fullPath = joinNativePath(currentPath, entry.entry);
          const relPath = relativePrefix ? joinNativePath(relativePrefix, entry.entry) : entry.entry;

          const entryType = String(entry.type || '').toUpperCase();
          if (
            (entryType === 'FILE' && isSupportedGameBinary(entry.entry)) ||
            (entryType === 'DIRECTORY' && entry.entry.toLowerCase().endsWith('.app'))
          ) {
            if (!isBlacklistedExecutable(entry.entry)) {
              executables.push({
                name: entry.entry,
                fullPath: fullPath,
                relativePath: relPath
              });
            }
          } else if (entryType === 'DIRECTORY') {
            const dirName = entry.entry.toLowerCase();
            if (['$recycle.bin', 'system volume information', '_redist', 'commonredist', 'directx', 'support'].includes(dirName)) {
              continue;
            }
            await traverse(fullPath, currentDepth + 1, relPath);
          }
        }
      } catch (err) {
        console.warn(`Could not read directory ${currentPath}:`, err);
      }
    };

    await traverse(folderPath, 1);
    return executables;
  }

  /**
   * Pick the best executable for a game folder based on heuristics.
   */
  resolveBestExecutable(executables, folderName) {
    if (!executables || executables.length === 0) return null;

    let bestExe = null;
    let highestScore = -Infinity;

    for (const exe of executables) {
      const score = scoreExecutable(exe.name, folderName, exe.relativePath);
      if (score > highestScore) {
        highestScore = score;
        bestExe = exe;
      }
    }

    return bestExe;
  }

  /**
   * Determine the platform source of a game ('steam' | 'recomp' | 'standalone')
   */
  detectGameSource(folderPath = '', executables = []) {
    const normalized = (folderPath || '').toLowerCase().replace(/\\/g, '/');
    if (normalized.includes('steamapps') || normalized.includes('/steam/')) {
      return 'steam';
    }
    if (normalized.includes('recomp') || executables.some(e => (e.name || '').toLowerCase().includes('recomp'))) {
      return 'recomp';
    }
    return 'standalone';
  }

  /**
   * Detect installed client ecosystems (Steam and RecompLauncher) on host dynamically.
   */
  async detectInstalledPlatforms() {
    const steamCandidates = ['C:\\Program Files (x86)\\Steam', 'D:\\Steam'];
    const recompCandidates = ['C:\\RecompLauncher', 'D:\\RecompLauncher'];

    let steamPath = steamCandidates[0];
    let recompPath = recompCandidates[0];
    let steamInstalled = false;
    let recompInstalled = false;

    if (this.isNeutralinoReady && window.Neutralino?.filesystem?.getStats) {
      for (const candidate of steamCandidates) {
        try {
          await window.Neutralino.filesystem.getStats(`${candidate}\\steam.exe`);
          steamPath = candidate;
          steamInstalled = true;
          break;
        } catch {}
      }
      for (const candidate of recompCandidates) {
        try {
          await window.Neutralino.filesystem.getStats(`${candidate}\\recomplauncher.exe`);
          recompPath = candidate;
          recompInstalled = true;
          break;
        } catch {}
      }
    }

    return {
      steam: {
        installed: steamInstalled,
        name: 'Steam',
        clientPath: steamPath,
        commonPath: `${steamPath}\\steamapps\\common`,
        exePath: `${steamPath}\\steam.exe`
      },
      recomp: {
        installed: recompInstalled,
        name: 'RecompLauncher',
        clientPath: recompPath,
        exePath: `${recompPath}\\recomplauncher.exe`
      }
    };
  }

  /**
   * Scans a root library directory (e.g. D:\Games) or single game folder and detects game executables.
   */
  async scanLibraryFolder(rootPath, onGameDiscovered) {
    if (!rootPath || typeof rootPath !== 'string') return [];

    let cleanRoot = rootPath.trim();
    // If user passed a direct path to an executable, use its parent folder
    if (isSupportedGameBinary(cleanRoot)) {
      cleanRoot = cleanRoot.replace(/[\\\/][^\\\/]+$/, '');
    }
    if (cleanRoot !== '/') {
      cleanRoot = cleanRoot.replace(/[\\\/]+$/, '');
    }
    if (/^[a-zA-Z]:$/.test(cleanRoot)) {
      cleanRoot += '\\';
    }

    const discovered = [];
    const seenPaths = new Set();

    // Fallback for browser/simulated test environments
    if (!this.isNeutralinoReady) {
      const folderName = cleanRoot.replace(/[\\\/]+$/, '').split(/[\\\/]/).pop() || 'Imported Game';
      const cleanTitle = cleanGameTitle(folderName);
      const exeExt = cleanRoot.startsWith('/') ? '.AppImage' : '.exe';
      const exeName = `${folderName.replace(/\s+/g, '')}${exeExt}`;
      const mockGame = {
        title: cleanTitle,
        originalFolderName: folderName,
        folderPath: cleanRoot,
        executablePath: joinNativePath(cleanRoot, exeName),
        availableExecutables: [{ name: `${folderName}${exeExt}`, fullPath: joinNativePath(cleanRoot, `${folderName}${exeExt}`) }],
        appId: null,
        coverUrl: '',
        bannerUrl: '',
        logoUrl: '',
        emulatorType: 'Standalone PC Game',
        source: this.detectGameSource(cleanRoot, []),
        steamAppId: null
      };
      discovered.push(mockGame);
      if (typeof onGameDiscovered === 'function') {
        await onGameDiscovered(mockGame);
      }
      return discovered;
    }

    try {
      // 1. Check if cleanRoot itself is a single game directory
      const baseName = cleanRoot.replace(/[\\\/]+$/, '').split(/[\\\/]/).pop() || '';
      const isGenericLib = ['common', 'games', 'steam', 'steamapps', 'recomp', 'recomplauncher'].includes(baseName.toLowerCase()) || cleanRoot.length <= 3;

      if (!isGenericLib) {
        const rootExes = await this.findExecutablesInFolder(cleanRoot, 2);
        if (rootExes.length > 0) {
          const best = this.resolveBestExecutable(rootExes, baseName);
          let steamAppId = await this.findSteamAppId(cleanRoot);
          const cleanTitle = cleanGameTitle(baseName);

          const allowAutoFetch = storageService.getSettings()?.autoFetchCovers !== false;
          const localCover = await this.findLocalCover(cleanRoot);
          const emulatorType = await this.findEmulatorInFolder(cleanRoot);
          const source = this.detectGameSource(cleanRoot, rootExes);
          const preferRecomp = !steamAppId && metadataService.isLikelyConsoleOrRecompGame({ title: cleanTitle, folderPath: cleanRoot, source });
          let recompMatch = null;

          if (allowAutoFetch && preferRecomp && cleanTitle) {
            try { recompMatch = await metadataService.searchRecomp(cleanTitle); } catch {}
          }

          if (allowAutoFetch && !recompMatch && !steamAppId && cleanTitle) {
            try {
              const searchRes = await metadataService.searchSteam(cleanTitle);
              if (searchRes && searchRes.appId) steamAppId = searchRes.appId;
            } catch {}
          }

          if (allowAutoFetch && !recompMatch && !steamAppId && cleanTitle) {
            try { recompMatch = await metadataService.searchRecomp(cleanTitle); } catch {}
          }

          const steamArt = (allowAutoFetch && steamAppId) ? getSteamArtworkUrls(steamAppId) : { coverUrl: '', bannerUrl: '', logoUrl: '' };

          const candidate = {
            title: cleanTitle,
            originalFolderName: baseName,
            folderPath: cleanRoot,
            executablePath: best ? best.fullPath : rootExes[0].fullPath,
            availableExecutables: rootExes.map(e => ({ name: e.name, fullPath: e.fullPath })),
            appId: steamAppId,
            recompAppId: recompMatch ? recompMatch.recompAppId : null,
            coverUrl: localCover || steamArt.coverUrl || (recompMatch ? recompMatch.coverUrl : '') || '',
            bannerUrl: steamArt.bannerUrl || (recompMatch ? recompMatch.bannerUrl : '') || '',
            logoUrl: steamArt.logoUrl || (recompMatch ? recompMatch.logoUrl : '') || '',
            iconUrl: recompMatch ? recompMatch.iconUrl : '',
            developer: recompMatch?.developer || undefined,
            genres: recompMatch?.genres || undefined,
            description: recompMatch?.description || undefined,
            releaseDate: recompMatch?.releaseDate || undefined,
            emulatorType: emulatorType,
            source: source,
            steamAppId: steamAppId
          };

          discovered.push(candidate);
          seenPaths.add(cleanRoot.toLowerCase());
          if (typeof onGameDiscovered === 'function') {
            await onGameDiscovered(candidate);
          }
        }
      }

      // 2. Scan child subdirectories for game folders
      const entries = await window.Neutralino.filesystem.readDirectory(cleanRoot);
      for (const entry of entries) {
        if (entry.entry === '.' || entry.entry === '..') continue;
        const entryType = String(entry.type || '').toUpperCase();
        if (entryType !== 'DIRECTORY') continue;

        const folderName = entry.entry;
        const lowerFolder = folderName.toLowerCase();
        const skipFolders = new Set([
          '$recycle.bin', 'system volume information', 'msocache', 'perflogs', 'recovery',
          '$windows.~bt', 'windows', 'program files', 'program files (x86)', 'programdata',
          'windowsapps', 'users', '_redist', 'commonredist', 'steam', 'steamapps',
          'epic games', 'recomplauncher', 'recomp', 'recomp library', 'ubisoft',
          'ubisoft game launcher', 'origin', 'ea games', 'ea app', 'riot games',
          'gog galaxy', 'battle.net', 'xboxgames', 'downloads', 'documents', 'desktop',
          'temp', 'tmp', 'backup', 'backups', 'drivers', 'installers'
        ]);
        const isPersonalOrSystemRoot = cleanRoot.length <= 3 && /^(data[_\s-]|backup[_\s-]|installer|document|download|music|video|photo|picture)/i.test(lowerFolder);
        if (skipFolders.has(lowerFolder) || lowerFolder.startsWith('$') || lowerFolder.startsWith('.') || isPersonalOrSystemRoot) {
          continue;
        }

        const gameFolderPath = joinNativePath(cleanRoot, folderName);

        if (seenPaths.has(gameFolderPath.toLowerCase())) continue;

        const exes = await this.findExecutablesInFolder(gameFolderPath);
        if (exes.length > 0) {
          const best = this.resolveBestExecutable(exes, folderName);
          let steamAppId = await this.findSteamAppId(gameFolderPath);
          const cleanTitle = cleanGameTitle(folderName);

          const allowAutoFetch = storageService.getSettings()?.autoFetchCovers !== false;
          const localCover = await this.findLocalCover(gameFolderPath);
          const emulatorType = await this.findEmulatorInFolder(gameFolderPath);
          const source = this.detectGameSource(gameFolderPath, exes);
          const preferRecomp = !steamAppId && metadataService.isLikelyConsoleOrRecompGame({ title: cleanTitle, folderPath: gameFolderPath, source });
          let recompMatch = null;

          if (allowAutoFetch && preferRecomp && cleanTitle) {
            try { recompMatch = await metadataService.searchRecomp(cleanTitle); } catch {}
          }

          if (allowAutoFetch && !recompMatch && !steamAppId && cleanTitle) {
            try {
              const searchRes = await metadataService.searchSteam(cleanTitle);
              if (searchRes && searchRes.appId) steamAppId = searchRes.appId;
            } catch {}
          }

          if (allowAutoFetch && !recompMatch && !steamAppId && cleanTitle) {
            try { recompMatch = await metadataService.searchRecomp(cleanTitle); } catch {}
          }

          const steamArt = (allowAutoFetch && steamAppId) ? getSteamArtworkUrls(steamAppId) : { coverUrl: '', bannerUrl: '', logoUrl: '' };

          const candidate = {
            title: cleanTitle,
            originalFolderName: folderName,
            folderPath: gameFolderPath,
            executablePath: best ? best.fullPath : exes[0].fullPath,
            availableExecutables: exes.map(e => ({ name: e.name, fullPath: e.fullPath })),
            appId: steamAppId,
            recompAppId: recompMatch ? recompMatch.recompAppId : null,
            coverUrl: localCover || steamArt.coverUrl || (recompMatch ? recompMatch.coverUrl : '') || '',
            bannerUrl: steamArt.bannerUrl || (recompMatch ? recompMatch.bannerUrl : '') || '',
            logoUrl: steamArt.logoUrl || (recompMatch ? recompMatch.logoUrl : '') || '',
            iconUrl: recompMatch ? recompMatch.iconUrl : '',
            developer: recompMatch?.developer || undefined,
            genres: recompMatch?.genres || undefined,
            description: recompMatch?.description || undefined,
            releaseDate: recompMatch?.releaseDate || undefined,
            emulatorType: emulatorType,
            source: source,
            steamAppId: steamAppId
          };

          discovered.push(candidate);
          seenPaths.add(gameFolderPath.toLowerCase());
          if (typeof onGameDiscovered === 'function') {
            await onGameDiscovered(candidate);
          }
        }
      }
    } catch (err) {
      console.error(`Failed to scan root library folder ${rootPath}:`, err);
    }

    return discovered;
  }
}

export const scannerService = new ScannerService();
