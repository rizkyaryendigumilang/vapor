import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DetailViewComponent } from '../resources/js/components/detail-view.js';

describe('Steam Desktop Classic Detail View Component', () => {
  it('should instantiate and define render contract', () => {
    assert.equal(typeof DetailViewComponent, 'function');
  });

  it('should render dual cover layout with vertical capsule, hero backdrop, and play button', () => {
    // Mock minimal DOM container
    const mockContainer = {
      innerHTML: '',
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {}
    };

    // Create a mock document object for getElementById
    global.document = {
      getElementById: (id) => {
        if (id === 'test-container') return mockContainer;
        return {
          addEventListener: () => {},
          style: {},
          textContent: ''
        };
      }
    };

    const component = new DetailViewComponent({ containerId: 'test-container' });

    const sampleGame = {
      id: 'game_elden_ring',
      title: 'Elden Ring',
      folderPath: 'D:\\Games\\Elden Ring',
      executablePath: 'D:\\Games\\Elden Ring\\Game\\eldenring.exe',
      appId: 1245620,
      coverUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg',
      bannerUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg',
      logoUrl: 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/1245620/logo.png',
      formattedPlaytime: '14.2 hours',
      formattedLastPlayed: 'Today',
      genres: ['Action', 'RPG', 'Open World'],
      screenshots: []
    };

    component.render(sampleGame);

    const html = mockContainer.innerHTML;
    assert.ok(html.includes('steam-detail-hero'), 'must contain steam-detail-hero');
    assert.ok(html.includes('steam-cover-capsule'), 'must contain steam-cover-capsule');
    assert.ok(html.includes('steam-poster-img'), 'must contain steam-poster-img');
    assert.ok(html.includes('steam-btn-play'), 'must contain steam-btn-play');
    assert.ok(html.includes('1245620/library_600x900_2x.jpg'), 'must bind vertical cover url');
  });
});
