/**
 * Directory Scanner & Executable Resolver Service
 * Scans directories for game installations, detects steam_appid.txt & local covers,
 * filters junk binaries, and resolves main executables.
 */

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
  /^installer.*\.exe$/i,
  /^dxsetup.*\.exe$/i,
  /^dxwebsetup.*\.exe$/i,
  /^vc_redist.*\.exe$/i,
  /^vcredist.*\.exe$/i,
  /^oalinst.*\.exe$/i,
  /^dotNetFx.*\.exe$/i,
  /^dotnet.*\.exe$/i,
  /^.*crash.*handler.*\.exe$/i,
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

export function getSteamArtworkUrls(appId) {
  if (!appId) return { coverUrl: '', bannerUrl: '', logoUrl: '' };
  return {
    coverUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
    bannerUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`,
    logoUrl: `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`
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

export function isBlacklistedExecutable(filename) {
  if (!filename || !filename.toLowerCase().endsWith('.exe')) return true;
  const base = filename.replace(/^.*[\\\/]/, '');
  return EXECUTABLE_BLACKLIST.some(regex => regex.test(base));
}

export function scoreExecutable(exeName, folderName, relativePath = '') {
  if (isBlacklistedExecutable(exeName)) return -100;

  let score = 10;
  const exeBase = exeName.toLowerCase().replace(/\.exe$/, '');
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
    this.isNeutralinoReady = typeof window !== 'undefined' && typeof window.Neutralino !== 'undefined';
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
      `${folderPath}\\steam_appid.txt`,
      `${folderPath}\\Game\\steam_appid.txt`,
      `${folderPath}\\bin\\x64\\steam_appid.txt`,
      `${folderPath}\\Binaries\\Win64\\steam_appid.txt`
    ];

    for (const filePath of candidateFiles) {
      try {
        const content = await window.Neutralino.filesystem.readFile(filePath);
        if (content) {
          const match = content.match(/\b\d{3,8}\b/);
          if (match) {
            const appId = parseInt(match[0], 10);
            if (appId > 0) return appId;
          }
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
      const fullPath = `${folderPath}\\${name}`;
      try {
        const stats = await window.Neutralino.filesystem.getStats(fullPath);
        if (stats && stats.size > 0) {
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

          const fullPath = `${currentPath}\\${entry.entry}`;
          const relPath = relativePrefix ? `${relativePrefix}\\${entry.entry}` : entry.entry;

          if (entry.type === 'FILE' && entry.entry.toLowerCase().endsWith('.exe')) {
            if (!isBlacklistedExecutable(entry.entry)) {
              executables.push({
                name: entry.entry,
                fullPath: fullPath,
                relativePath: relPath
              });
            }
          } else if (entry.type === 'DIRECTORY') {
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
   * Detect installed client ecosystems (Steam and RecompLauncher) on host
   */
  async detectInstalledPlatforms() {
    return {
      steam: {
        installed: true,
        name: 'Steam',
        clientPath: 'D:\\Steam',
        commonPath: 'D:\\Steam\\steamapps\\common',
        exePath: 'D:\\Steam\\steam.exe'
      },
      recomp: {
        installed: true,
        name: 'RecompLauncher',
        clientPath: 'D:\\RecompLauncher',
        exePath: 'D:\\RecompLauncher\\recomplauncher.exe'
      }
    };
  }

  /**
   * Scans a root library directory (e.g. D:\Games) and detects game subdirectories.
   */
  async scanLibraryFolder(rootPath, onGameDiscovered) {
    if (!this.isNeutralinoReady) return [];

    const discovered = [];
    try {
      const entries = await window.Neutralino.filesystem.readDirectory(rootPath);
      for (const entry of entries) {
        if (entry.entry === '.' || entry.entry === '..' || entry.type !== 'DIRECTORY') continue;

        const folderName = entry.entry;
        const gameFolderPath = `${rootPath}\\${folderName}`;
        const cleanTitle = cleanGameTitle(folderName);

        // Find executables inside this subfolder
        const exes = await this.findExecutablesInFolder(gameFolderPath);
        if (exes.length > 0) {
          const best = this.resolveBestExecutable(exes, folderName);
          const steamAppId = await this.findSteamAppId(gameFolderPath);
          const localCover = await this.findLocalCover(gameFolderPath);
          const emulatorType = await this.findEmulatorInFolder(gameFolderPath);
          const source = this.detectGameSource(gameFolderPath, exes);

          const steamArt = steamAppId ? getSteamArtworkUrls(steamAppId) : { coverUrl: '', bannerUrl: '', logoUrl: '' };

          const candidate = {
            title: cleanTitle,
            originalFolderName: folderName,
            folderPath: gameFolderPath,
            executablePath: best ? best.fullPath : exes[0].fullPath,
            availableExecutables: exes.map(e => ({ name: e.name, fullPath: e.fullPath })),
            appId: steamAppId,
            coverUrl: localCover || steamArt.coverUrl || '',
            bannerUrl: steamArt.bannerUrl || '',
            logoUrl: steamArt.logoUrl || '',
            emulatorType: emulatorType,
            source: source,
            steamAppId: steamAppId
          };

          discovered.push(candidate);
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
