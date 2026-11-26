import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGameTitle,
  isBlacklistedExecutable,
  scoreExecutable,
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
