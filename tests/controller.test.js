import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ControllerService, DS4WINDOWS_DEFAULT_PATH } from '../resources/js/services/controller.js';

describe('ControllerService & DS4Windows Nexus Integration', () => {
  let controller;

  beforeEach(() => {
    controller = new ControllerService();
    controller.init();
  });

  it('should initialize with default DS4Windows path and built-in profiles', () => {
    assert.equal(controller.getDS4WindowsPath(), DS4WINDOWS_DEFAULT_PATH);
    const profiles = controller.getProfiles();
    assert.ok(profiles.length >= 4, 'should have at least 4 default profiles');
    assert.ok(profiles.some(p => p.id === 'default'));
    assert.ok(profiles.some(p => p.id === 'fps'));
    assert.ok(profiles.some(p => p.id === 'racing'));
    assert.ok(profiles.some(p => p.id === 'rpg'));
  });

  it('should return active profile and allow switching active profile', () => {
    const active = controller.getActiveProfile();
    assert.equal(active.id, 'default');
    assert.equal(active.outputType, 'Xbox 360');

    controller.setActiveProfile('fps');
    assert.equal(controller.getActiveProfile().id, 'fps');
    assert.equal(controller.getActiveProfile().name, 'FPS Competitive');
    assert.equal(controller.getActiveProfile().gyroAiming, true);
  });

  it('should save and delete custom controller profiles', () => {
    const custom = {
      id: 'custom_stealth',
      name: 'Stealth Infiltration',
      outputType: 'DualShock 4',
      lightbarColor: '#2b5797',
      rumbleIntensity: 25,
      deadzoneLeft: 5,
      deadzoneRight: 5
    };

    controller.saveProfile(custom);
    assert.equal(controller.getProfileById('custom_stealth').name, 'Stealth Infiltration');

    controller.deleteProfile('custom_stealth');
    assert.equal(controller.getProfileById('custom_stealth').id, 'default', 'should fallback to default when deleted');
  });

  it('should manage keyboard macro schemes', () => {
    const macros = controller.getMacroSchemes();
    assert.ok(macros.length >= 4, 'should have default macros');
    assert.ok(macros.some(m => m.id === 'turbo_attack'));

    const newMacro = {
      id: 'custom_combo',
      name: 'Fatal Combo',
      triggerKey: 'Ctrl+1',
      targetKeys: ['1', '2', '3'],
      repeatCount: 1,
      delayMs: 30
    };

    controller.saveMacroScheme(newMacro);
    assert.equal(controller.getMacroSchemeById('custom_combo').name, 'Fatal Combo');

    controller.deleteMacroScheme('custom_combo');
    assert.equal(controller.getMacroSchemeById('custom_combo').id, 'turbo_attack');
  });

  it('should detect and normalize connected gamepads or provide fallback status', () => {
    const controllers = controller.getConnectedControllers();
    assert.ok(Array.isArray(controllers));
    assert.ok(controllers.length > 0);
    assert.ok(controllers[0].name.includes('DualShock'));
    assert.ok(controllers[0].battery > 0);
  });

  it('should normalize Sony DualSense and Nintendo Switch Pro controllers correctly', () => {
    const mockPadSony = { id: 'Wireless Controller (054C:0CE6 DualSense)', connected: true };
    const normalizedSony = controller.normalizeGamepad(mockPadSony, 0);
    assert.equal(normalizedSony.brand, 'Sony');
    assert.equal(normalizedSony.name, 'Sony DualSense (PS5)');

    const mockPadSwitch = { id: 'Nintendo Switch Pro Controller (057E:2009)', connected: true };
    const normalizedSwitch = controller.normalizeGamepad(mockPadSwitch, 1);
    assert.equal(normalizedSwitch.brand, 'Nintendo');
    assert.equal(normalizedSwitch.name, 'Nintendo Switch Pro');
  });

  it('should auto-apply game profile and macro scheme when game launches', async () => {
    const game = {
      id: 'game_racing_sim',
      title: 'Forza Motorsport',
      controllerProfileId: 'racing',
      macroSchemeId: 'burst_fire',
      autoApplyControls: true
    };

    const res = await controller.applyGameProfile(game);
    assert.equal(res.applied, true);
    assert.equal(res.profile.id, 'racing');
    assert.equal(res.macro.id, 'burst_fire');
    assert.equal(controller.getActiveProfile().id, 'racing');
    assert.equal(controller.getActiveMacroScheme().id, 'burst_fire');
  });

  it('should respect autoApplyControls false when disabled for a game', async () => {
    const game = {
      id: 'game_no_controls',
      title: 'Text Adventure',
      autoApplyControls: false
    };

    const res = await controller.applyGameProfile(game);
    assert.equal(res.applied, false);
  });

  it('should support simulated DS4Windows launch in test environment', async () => {
    const result = await controller.launchDS4Windows();
    assert.equal(result.success, true);
    assert.equal(controller.isDS4Running, true);
  });
});
