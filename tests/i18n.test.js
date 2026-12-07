import test from 'node:test';
import assert from 'node:assert/strict';
import { I18nService, AVAILABLE_LANGUAGES } from '../resources/js/services/i18n.js';

test('i18n Service & Localization', async (t) => {
  const i18n = new I18nService();

  await t.test('should default to English language', () => {
    assert.equal(i18n.getLanguage(), 'en');
    assert.equal(i18n.t('nav_library'), 'Library');
    assert.equal(i18n.t('btn_add_game'), 'Add Game');
  });

  await t.test('should provide comprehensive list of 30+ world languages', () => {
    const list = i18n.getAvailableLanguages();
    assert.ok(Array.isArray(list));
    assert.ok(list.length >= 30, 'should have at least 30 world languages');
    assert.ok(list.some(l => l.code === 'en'));
    assert.ok(list.some(l => l.code === 'id'));
    assert.ok(list.some(l => l.code === 'ja'));
    assert.ok(list.some(l => l.code === 'zh-CN'));
    assert.ok(list.some(l => l.code === 'ko'));
    assert.ok(list.some(l => l.code === 'es'));
    assert.ok(list.some(l => l.code === 'fr'));
    assert.ok(list.some(l => l.code === 'de'));
    assert.ok(list.some(l => l.code === 'ru'));
    assert.ok(list.some(l => l.code === 'ar'));
  });

  await t.test('should switch to Indonesian language', () => {
    let fired = false;
    const unsub = i18n.onChange((lang) => {
      fired = true;
      assert.equal(lang, 'id');
    });

    i18n.setLanguage('id');
    assert.equal(i18n.getLanguage(), 'id');
    assert.equal(fired, true);
    assert.equal(i18n.t('nav_library'), 'Koleksi');
    assert.equal(i18n.t('btn_add_game'), 'Tambah Game');

    if (unsub) unsub();
  });

  await t.test('should switch across world languages with authentic localized translations', () => {
    // Japanese
    i18n.setLanguage('ja');
    assert.equal(i18n.getLanguage(), 'ja');
    assert.equal(i18n.t('nav_library'), 'ライブラリ');
    assert.equal(i18n.t('play_now'), 'プレイ');

    // German
    i18n.setLanguage('de');
    assert.equal(i18n.getLanguage(), 'de');
    assert.equal(i18n.t('nav_library'), 'Bibliothek');
    assert.equal(i18n.t('play_now'), 'Spielen');

    // Spanish
    i18n.setLanguage('es');
    assert.equal(i18n.getLanguage(), 'es');
    assert.equal(i18n.t('nav_library'), 'Biblioteca');
    assert.equal(i18n.t('play_now'), 'Jugar');

    // French
    i18n.setLanguage('fr');
    assert.equal(i18n.getLanguage(), 'fr');
    assert.equal(i18n.t('nav_library'), 'Bibliothèque');
    assert.equal(i18n.t('play_now'), 'Lancer');

    // Russian
    i18n.setLanguage('ru');
    assert.equal(i18n.getLanguage(), 'ru');
    assert.equal(i18n.t('nav_library'), 'Библиотека');
    assert.equal(i18n.t('play_now'), 'Играть');

    // Simplified Chinese
    i18n.setLanguage('zh-CN');
    assert.equal(i18n.getLanguage(), 'zh-CN');
    assert.equal(i18n.t('nav_library'), '游戏库');
  });

  await t.test('should fallback to English or key when translation is missing', () => {
    i18n.setLanguage('en');
    assert.equal(i18n.t('non_existent_key_xyz'), 'non_existent_key_xyz');
  });

  await t.test('should ignore unsupported languages', () => {
    i18n.setLanguage('unsupported_fake_lang');
    assert.equal(i18n.getLanguage(), 'en'); // remains 'en'
  });
});
