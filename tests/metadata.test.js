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
      'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg'
    );
    assert.equal(
      artwork.bannerUrl,
      'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg'
    );
    assert.equal(
      artwork.logoUrl,
      'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png'
    );
  });

  it('should generate an SVG fallback poster when game is unknown or offline', () => {
    const fallback = service.generateFallbackCover('Custom Indie Game');
    assert.ok(fallback.startsWith('data:image/svg+xml;utf8,'));
    assert.ok(fallback.includes('Custom%20Indie%20Game'));
  });

  it('should enrich game with fallback artwork if search fails', async () => {
    const game = new Game({ title: 'NonExistentGameXYZ123456789' });
    await service.enrichGame(game);
    assert.ok(game.coverUrl);
    assert.ok(game.coverUrl.startsWith('data:image/svg+xml;utf8,'));
  });
});
