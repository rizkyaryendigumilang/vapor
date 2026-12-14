import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGameTitle,
  isSupportedGameBinary,
  isBlacklistedExecutable,
  joinNativePath,
  scoreExecutable,
  detectEmulator,
  detectGameSource,
  getSteamArtworkUrls,
  parseAppIdFromContent,
  ScannerService
} from '../resources/js/services/scanner.js';

describe('Scanner Title Sanitation', () => {
  it('should clean scene tags and repackers', () => {
    assert.equal(cleanGameTitle('Cyberpunk.2077.v2.12.MULTI18-GOG'), 'Cyberpunk 2077');
    assert.equal(cleanGameTitle('Black Myth Wukong [FitGirl Repack]'), 'Black Myth Wukong');
    assert.equal(cleanGameTitle('Hogwarts Legacy Deluxe Edition [DODI Repack]'), 'Hogwarts Legacy');
    assert.equal(cleanGameTitle('Elden Ring Deluxe Edition-CODEX'), 'Elden Ring');
    assert.equal(cleanGameTitle('God.of.War.Ragnarok.Build.15423142.MULTi14-RUNE'), 'God of War Ragnarok');
    assert.equal(cleanGameTitle('Spider-Man 2 v1.5.0 Portable'), 'Spider-Man 2');
    assert.equal(cleanGameTitle('Resident Evil 4 Remake - EMPRESS'), 'Resident Evil 4 Remake');
    assert.equal(cleanGameTitle('Legend-of-Zelda-Ocarina-of-Time'), 'Legend of Zelda Ocarina of Time');
    assert.equal(cleanGameTitle('Mario-Kart-World-Switch-2'), 'Mario Kart World Switch 2');
  });

  it('should handle clean titles without mangling them', () => {
    assert.equal(cleanGameTitle('Hollow Knight'), 'Hollow Knight');
    assert.equal(cleanGameTitle('Celeste'), 'Celeste');
    assert.equal(cleanGameTitle('Portal 2'), 'Portal 2');
  });
});

describe('Executable Filtering & Scoring', () => {
  it('should identify blacklisted binaries', () => {
    assert.equal(isBlacklistedExecutable('unins000.exe'), true);
    assert.equal(isBlacklistedExecutable('uninstall.exe'), true);
    assert.equal(isBlacklistedExecutable('setup.exe'), true);
    assert.equal(isBlacklistedExecutable('dxwebsetup.exe'), true);
    assert.equal(isBlacklistedExecutable('vcredist_x64.exe'), true);
    assert.equal(isBlacklistedExecutable('UnityCrashHandler64.exe'), true);
    assert.equal(isBlacklistedExecutable('EpicWebHelper.exe'), true);
    assert.equal(isBlacklistedExecutable('config.exe'), true);

    // Legitimate executables
    assert.equal(isBlacklistedExecutable('EldenRing.exe'), false);
    assert.equal(isBlacklistedExecutable('Hades2.exe'), false);
    assert.equal(isBlacklistedExecutable('Cyberpunk2077.exe'), false);
    assert.equal(isBlacklistedExecutable('launcher.exe'), false);
  });

  it('should score game binary higher than launcher or secondary executables', () => {
    const gameScore = scoreExecutable('EldenRing.exe', 'Elden Ring', 'EldenRing.exe');
    const genericScore = scoreExecutable('launcher.exe', 'Elden Ring', 'launcher.exe');
    const blacklistedScore = scoreExecutable('unins000.exe', 'Elden Ring', 'unins000.exe');

    assert.ok(gameScore > genericScore);
    assert.ok(genericScore > blacklistedScore);
    assert.equal(blacklistedScore, -100);
  });

  it('should resolve best executable from a list of files', () => {
    const scanner = new ScannerService();
    const candidateExes = [
      { name: 'unins000.exe', fullPath: 'D:\\Games\\Elden Ring\\unins000.exe', relativePath: 'unins000.exe' },
      { name: 'launcher.exe', fullPath: 'D:\\Games\\Elden Ring\\launcher.exe', relativePath: 'launcher.exe' },
      { name: 'eldenring.exe', fullPath: 'D:\\Games\\Elden Ring\\Game\\eldenring.exe', relativePath: 'Game\\eldenring.exe' },
      { name: 'dxsetup.exe', fullPath: 'D:\\Games\\Elden Ring\\_redist\\dxsetup.exe', relativePath: '_redist\\dxsetup.exe' }
    ];

    const best = scanner.resolveBestExecutable(candidateExes, 'Elden Ring [FitGirl Repack]');
    assert.ok(best);
    assert.equal(best.name, 'eldenring.exe');
  });
});

describe('REA Emulator Detection', () => {
  it('should detect Goldberg Steam Emulator', () => {
    const entries = [{ entry: 'steam_settings', type: 'DIRECTORY' }, { entry: 'game.exe', type: 'FILE' }];
    assert.equal(detectEmulator(entries), 'Goldberg Steam Emulator');
  });

  it('should detect CODEX or RUNE Emulator', () => {
    const entries = [{ entry: 'steam_emu.ini', type: 'FILE' }];
    assert.equal(detectEmulator(entries), 'CODEX / RUNE Emulator');
  });

  it('should detect FLT Emulator', () => {
    const entries = [{ entry: 'flt.ini', type: 'FILE' }];
    assert.equal(detectEmulator(entries), 'FLT Emulator');
  });

  it('should detect Steam API Wrapper DLL', () => {
    const entries = [{ entry: 'steam_api64.dll', type: 'FILE' }];
    assert.equal(detectEmulator(entries), 'Steam API Wrapper');
  });

  it('should detect DRM-Free / Native when no wrapper is found', () => {
    const entries = [{ entry: 'game.exe', type: 'FILE' }];
    assert.equal(detectEmulator(entries), 'Native Standalone Executable');
  });

  it('should detect game source platform (Steam, Recomp, Standalone)', () => {
    assert.equal(detectGameSource('D:\\Steam\\steamapps\\common\\EA Sports FC 24'), 'steam');
    assert.equal(detectGameSource('D:\\Games\\Recomp-Zelda', [{ name: 'zelda_recomp.exe' }]), 'recomp');
    assert.equal(detectGameSource('D:\\Black Myth Wukong'), 'standalone');
  });

  it('should resolve official Steam artwork URLs from App ID', () => {
    const art = getSteamArtworkUrls(1245620);
    assert.equal(art.coverUrl, 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg');
    assert.equal(art.bannerUrl, 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg');
    assert.equal(art.logoUrl, 'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png');
  });

  it('should parse Steam App ID from various emulator and text files', () => {
    // 1. Plain steam_appid.txt
    assert.equal(parseAppIdFromContent('1245620'), 1245620);
    assert.equal(parseAppIdFromContent('  2215430 \n'), 2215430);

    // 2. CODEX / RUNE steam_emu.ini
    const steamEmuIni = `
      [Settings]
      AppId = 1888930
      API = 4.25.0
      PlayerName = Player
    `;
    assert.equal(parseAppIdFromContent(steamEmuIni), 1888930);

    // 3. FLT flt.ini
    const fltIni = `
      [Game]
      AppId=2358720
      UserName=FLT
    `;
    assert.equal(parseAppIdFromContent(fltIni), 2358720);

    // 4. JSON format
    assert.equal(parseAppIdFromContent('{"appid": 448510}'), 448510);
  });

  it('should scan library folder and discover candidate game via scanLibraryFolder', async () => {
    const scanner = new ScannerService();
    const discovered = [];
    const games = await scanner.scanLibraryFolder('D:\\Games\\Elden Ring [FitGirl Repack]', (g) => {
      discovered.push(g);
    });

    assert.ok(games.length > 0);
    assert.equal(discovered.length, 1);
    assert.equal(discovered[0].title, 'Elden Ring');
    assert.equal(discovered[0].folderPath, 'D:\\Games\\Elden Ring [FitGirl Repack]');
  });

  it('should support multi-OS binary extensions and native path joining', async () => {
    assert.equal(isSupportedGameBinary('Hades.AppImage'), true);
    assert.equal(isSupportedGameBinary('Celeste.app'), true);
    assert.equal(isSupportedGameBinary('HollowKnight.x86_64'), true);
    assert.equal(isSupportedGameBinary('launch.sh'), true);
    assert.equal(isBlacklistedExecutable('Hades.AppImage'), false);
    assert.equal(isBlacklistedExecutable('readme.txt'), true);

    assert.equal(joinNativePath('/home/rizky/Games', 'Hades II', 'Hades2.AppImage'), '/home/rizky/Games/Hades II/Hades2.AppImage');
    assert.equal(joinNativePath('D:\\Games\\', 'Elden Ring', 'Game'), 'D:\\Games\\Elden Ring\\Game');

    const scanner = new ScannerService();
    const posixGames = await scanner.scanLibraryFolder('/home/rizky/Games/Hollow Knight');
    assert.equal(posixGames[0].folderPath, '/home/rizky/Games/Hollow Knight');
    assert.equal(posixGames[0].executablePath, '/home/rizky/Games/Hollow Knight/HollowKnight.AppImage');
  });

  it('should NOT misindex a non-standard parent collection folder as a phantom game and should skip bin subfolders', async () => {
    const prevWindow = globalThis.window;
    const mockFs = {
      'D:\\Koleksi': [
        { entry: 'Elden Ring', type: 'DIRECTORY' },
        { entry: 'Hollow Knight', type: 'DIRECTORY' }
      ],
      'D:\\Koleksi\\Elden Ring': [{ entry: 'EldenRing.exe', type: 'FILE' }],
      'D:\\Koleksi\\Hollow Knight': [{ entry: 'HollowKnight.exe', type: 'FILE' }],
      'D:\\Games\\Cyberpunk 2077': [
        { entry: 'bin', type: 'DIRECTORY' }
      ],
      'D:\\Games\\Cyberpunk 2077\\bin': [
        { entry: 'x64', type: 'DIRECTORY' }
      ],
      'D:\\Games\\Cyberpunk 2077\\bin\\x64': [
        { entry: 'Cyberpunk2077.exe', type: 'FILE' }
      ]
    };
    const scanTree = (root) => {
      const out = [];
      for (const item of (mockFs[root] || [])) {
        const full = `${root}\\${item.entry}`;
        if (item.type === 'FILE') out.push({ name: item.entry, fullPath: full, relativePath: item.entry });
        else if (item.type === 'DIRECTORY') {
          for (const sub of scanTree(full)) {
            out.push({ ...sub, relativePath: `${item.entry}\\${sub.relativePath}` });
          }
        }
      }
      return out;
    };
    globalThis.window = {
      NL_PORT: 'tauri',
      NL_TOKEN: 'tauri-native',
      Neutralino: {
        filesystem: {
          readDirectory: async (p) => mockFs[p] || [],
          readFile: async () => '',
          getStats: async () => { throw new Error('nope'); }
        }
      },
      VaporNative: {
        scanExecutables: async (root) => scanTree(root)
      }
    };
    try {
      const scanner = new ScannerService();
      scanner.init();
      const collectionRes = await scanner.scanLibraryFolder('D:\\Koleksi');
      assert.deepEqual(collectionRes.map((g) => g.title), ['Elden Ring', 'Hollow Knight']);

      const singleGameRes = await scanner.scanLibraryFolder('D:\\Games\\Cyberpunk 2077');
      assert.equal(singleGameRes.length, 1);
      assert.equal(singleGameRes[0].title, 'Cyberpunk 2077');
    } finally {
      globalThis.window = prevWindow;
    }
  });
});
