import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MetadataService } from '../resources/js/services/metadata.js';
import { Game } from '../resources/js/models/game.js';

describe('MetadataService Artwork & URLs', () => {
  const service = new MetadataService();

  it('should construct correct high-res Steam artwork URLs', () => {
    const artwork = service.getSteamArtwork(1245620); // Elden Ring App ID
    assert.ok(artwork);
    assert.equal(
      artwork.coverUrl,
      'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg'
    );
    assert.equal(
      artwork.bannerUrl,
      'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg'
    );
    assert.equal(
      artwork.logoUrl,
      'https://shared.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png'
    );
  });

  it('should generate an SVG fallback poster when game is unknown or offline', () => {
    const fallback = service.generateFallbackCover('Custom Indie Game');
    assert.ok(fallback.startsWith('data:image/svg+xml;utf8,'));
    assert.ok(fallback.includes('Custom%20Indie%20Game'));
  });

  it('should identify generic folder names and reject them from online search', () => {
    assert.equal(service.isGenericTitle('Data'), true);
    assert.equal(service.isGenericTitle('Games'), true);
    assert.equal(service.isGenericTitle('Setup'), true);
    assert.equal(service.isGenericTitle('New Folder'), true);
    assert.equal(service.isGenericTitle('Downloads'), true);
    assert.equal(service.isGenericTitle('Epic Games'), true);
    assert.equal(service.isGenericTitle('Crack'), true);

    // Legitimate game titles must not be generic
    assert.equal(service.isGenericTitle('Black Myth Wukong'), false);
    assert.equal(service.isGenericTitle('Ghost of Tsushima'), false);
    assert.equal(service.isGenericTitle('Spider-Man'), false);
    assert.equal(service.isGenericTitle('Overcooked 2'), false);
  });

  it('should accurately calculate title similarity and accept matching titles', () => {
    assert.ok(service.calculateTitleSimilarity('Black Myth Wukong', 'Black Myth: Wukong') >= 0.7);
    assert.ok(service.calculateTitleSimilarity('Ghost of Tsushima', "Ghost of Tsushima DIRECTOR'S CUT") >= 0.7);
    assert.ok(service.calculateTitleSimilarity('Marvels SpiderMan Remastered', "Marvel's Spider-Man Remastered") >= 0.7);
    assert.ok(service.calculateTitleSimilarity('The Last of Us Part I', 'The Last of Us™ Part I') >= 0.7);
    assert.ok(service.calculateTitleSimilarity('Overcooked 2', 'Overcooked! 2') >= 0.7);
  });

  it('should reject mismatched game titles to prevent wrong game covers', () => {
    // Zelda is not on Steam; Steam storesearch would loosely return Apex Legends
    assert.ok(service.calculateTitleSimilarity('Legend of Zelda Ocarina of Time', 'Apex Legends™') < 0.68);
    // Mario Kart is not on Steam; storesearch returns unrelated kart games
    assert.ok(service.calculateTitleSimilarity('Mario Kart World Switch 2', 'Kart Racing Pro') < 0.68);
    // Generic folder matching unrelated game
    assert.ok(service.calculateTitleSimilarity('Data Rizky', 'Data Thief') < 0.68);
    assert.ok(service.calculateTitleSimilarity('The Legend of Zelda Tears of the Kingdom', 'Tiny Legends: Heroes') < 0.68);
  });

  it('should enrich game with fallback artwork if search fails', async () => {
    const isolated = new MetadataService();
    isolated.setRecompCatalog([]);
    const game = new Game({ title: 'NonExistentGameXYZ123456789' });
    await isolated.enrichGame(game);
    assert.ok(game.coverUrl);
    assert.ok(game.coverUrl.startsWith('data:image/svg+xml;utf8,'));
  });
});

describe('MetadataService Recomp Switch & Console Artwork Provider', () => {
  const sampleRecompCatalog = [
    {
      id: 'savagewindrecomp',
      name: 'Savage Wind Recomp',
      game: 'The Legend of Zelda: Breath of the Wild',
      origin: 'switch',
      cover: 'https://recompstore.com/media/pc-savagewindrecomp-cover-8fd580f8.jpg',
      hero: 'https://recompstore.com/media/pc-savagewindrecomp-hero_web-b1161c40.jpg',
      logo: 'https://recompstore.com/media/pc-savagewindrecomp-logo-1234.png',
      icon: 'https://recompstore.com/media/pc-savagewindrecomp-icon-1234.png',
      about: {
        name: 'The Legend of Zelda: Breath of the Wild',
        developer: 'Nintendo EPD',
        genres: ['Adventure', 'Action'],
        released: '2017-03-03',
        series: 'The Legend of Zelda',
        summary: 'Step into a world of discovery, exploration, and adventure in Hyrule.'
      }
    },
    {
      id: 'totk-pc-recomp',
      name: 'TotK Recomp',
      game: 'The Legend of Zelda: Tears of the Kingdom',
      origin: 'switch',
      cover: 'https://recompstore.com/media/pc-totk-pc-recomp-cover-6974b84d.jpg',
      hero: 'https://recompstore.com/media/pc-totk-pc-recomp-hero_web-cfa777a7.jpg',
      logo: 'https://recompstore.com/media/pc-totk-pc-recomp-logo.png',
      about: {
        name: 'The Legend of Zelda: Tears of the Kingdom',
        developer: 'Nintendo EPD',
        genres: ['Adventure'],
        series: 'The Legend of Zelda'
      }
    },
    {
      id: 'smo-recomp',
      name: 'Super Mario Odyssey Recomp',
      game: 'Super Mario Odyssey',
      origin: 'switch',
      cover: 'https://recompstore.com/media/pc-smo-recomp-cover.jpg',
      hero: 'https://recompstore.com/media/pc-smo-recomp-hero_web.jpg',
      logo: 'https://recompstore.com/media/pc-smo-recomp-logo.png',
      about: {
        name: 'Super Mario Odyssey',
        developer: 'Nintendo EPD',
        genres: ['Platform'],
        series: 'Super Mario'
      }
    },
    {
      id: 'mkw-recomp',
      name: 'MKW Recomp',
      game: 'Mario Kart World',
      origin: 'switch2',
      cover: 'https://recompstore.com/media/pc-mkw-recomp-cover-d309da51.jpg',
      hero: 'https://recompstore.com/media/pc-mkw-recomp-hero_web.jpg',
      about: {
        name: 'Mario Kart World',
        developer: 'Nintendo EPD',
        genres: ['Racing'],
        series: 'Mario Kart'
      }
    },
    {
      id: 'mk8-recomp',
      name: 'Mario Kart 8 Recomp',
      game: 'Mario Kart 8 Deluxe',
      origin: 'switch',
      cover: 'https://recompstore.com/media/pc-mk8-recomp-cover-c0146c18.jpg',
      hero: 'https://recompstore.com/media/pc-mk8-recomp-hero_web.jpg',
      about: {
        name: 'Mario Kart 8 Deluxe',
        developer: 'Nintendo EPD',
        genres: ['Racing'],
        series: 'Mario Kart'
      }
    },
    {
      id: 'zelda64recomp',
      name: 'Zelda 64: Recompiled',
      game: "The Legend of Zelda: Majora's Mask",
      origin: 'n64',
      cover: 'https://recompstore.com/media/pc-zelda64recomp-cover-3c1c37be.jpg',
      hero: 'https://recompstore.com/media/pc-zelda64recomp-hero_web-3ffc0b23.jpg',
      about: {
        name: "The Legend of Zelda: Majora's Mask",
        developer: 'Nintendo EAD',
        genres: ['Adventure', 'Puzzle'],
        series: 'The Legend of Zelda'
      }
    }
  ];

  it('should detect Switch/Nintendo titles and clean console platform suffixes', () => {
    const svc = new MetadataService();
    assert.equal(svc.isLikelyConsoleOrRecompGame({ title: 'Super Mario Odyssey' }), true);
    assert.equal(svc.isLikelyConsoleOrRecompGame({ title: 'The Legend of Zelda Tears of the Kingdom' }), true);
    assert.equal(svc.isLikelyConsoleOrRecompGame({ title: 'Cyberpunk 2077', folderPath: 'D:\\Games\\Cyberpunk 2077' }), false);

    const parsed = svc.cleanRecompQuery('Mario Kart World Switch 2');
    assert.equal(parsed.cleaned, 'mario kart world');
    assert.equal(parsed.platformHint, 'switch2');

    const abbr = svc.cleanRecompQuery('Zelda BotW Switch');
    assert.equal(abbr.cleaned, 'zelda breath of the wild');
    assert.equal(abbr.platformHint, 'switch');
  });

  it('should resolve Mario and Legend of Zelda Switch covers and metadata from Recomp catalog', async () => {
    const svc = new MetadataService();
    svc.setRecompCatalog(sampleRecompCatalog);

    const zelda = await svc.searchRecomp('The Legend of Zelda: Breath of the Wild');
    assert.ok(zelda);
    assert.equal(zelda.recompAppId, 'savagewindrecomp');
    assert.equal(zelda.coverUrl, 'https://recompstore.com/media/pc-savagewindrecomp-cover-8fd580f8.jpg');
    assert.equal(zelda.bannerUrl, 'https://recompstore.com/media/pc-savagewindrecomp-hero_web-b1161c40.jpg');
    assert.equal(zelda.origin, 'switch');

    const mario = await svc.searchRecomp('Super Mario Odyssey Switch');
    assert.ok(mario);
    assert.equal(mario.recompAppId, 'smo-recomp');
    assert.equal(mario.coverUrl, 'https://recompstore.com/media/pc-smo-recomp-cover.jpg');

    const mkw = await svc.searchRecomp('Mario Kart World Switch 2');
    assert.ok(mkw);
    assert.equal(mkw.recompAppId, 'mkw-recomp');
    assert.equal(mkw.origin, 'switch2');

    const byId = await svc.searchRecomp('zelda64recomp');
    assert.ok(byId);
    assert.equal(byId.recompAppId, 'zelda64recomp');
  });

  it('should enrich Switch/Nintendo Game models with Recomp artwork automatically', async () => {
    const svc = new MetadataService();
    svc.setRecompCatalog(sampleRecompCatalog);

    const game = new Game({
      title: 'The Legend of Zelda Tears of the Kingdom',
      folderPath: 'D:\\Games\\Switch\\The Legend of Zelda Tears of the Kingdom'
    });
    await svc.enrichGame(game);

    assert.equal(game.recompAppId, 'totk-pc-recomp');
    assert.equal(game.coverUrl, 'https://recompstore.com/media/pc-totk-pc-recomp-cover-6974b84d.jpg');
    assert.equal(game.bannerUrl, 'https://recompstore.com/media/pc-totk-pc-recomp-hero_web-cfa777a7.jpg');
    assert.equal(game.developer, 'Nintendo EPD');
  });

  it('should return Recomp Switch/Console results with source badges in searchMultipleCovers', async () => {
    const svc = new MetadataService();
    svc.setRecompCatalog(sampleRecompCatalog);

    const zeldaCovers = await svc.searchMultipleCovers('zelda', 'recomp');
    assert.ok(zeldaCovers.length >= 3);
    assert.ok(zeldaCovers.every(c => c.source === 'recomp'));
    assert.ok(zeldaCovers.some(c => c.sourceLabel === 'RECOMP • SWITCH'));
    assert.ok(zeldaCovers.some(c => c.sourceLabel === 'RECOMP • N64'));

    const marioCovers = await svc.searchMultipleCovers('mario', 'recomp');
    assert.ok(marioCovers.length >= 3);
    assert.ok(marioCovers.some(c => c.name === 'Super Mario Odyssey'));
    assert.ok(marioCovers.some(c => c.name === 'Mario Kart 8 Deluxe'));
  });
});
