/**
 * Controller & Input Macro Service
 * Manages physical controllers (DualShock 4, DualSense, Switch Pro, Joy-Con, Xbox),
 * DS4Windows Nexus bridge, and keyboard macro schemes with per-game automatic application.
 */

import { storageService } from './storage.js';
import { sanitizeWinPath } from '../utils/sanitize.js';

export const DS4WINDOWS_DEFAULT_PATH = '%ProgramFiles%\\DS4Windows\\DS4Windows.exe';

export const DEFAULT_CONTROLLER_PROFILES = [
  {
    id: 'default',
    name: 'Default DS4 (Standard)',
    outputType: 'Xbox 360',
    lightbarColor: '#0078d4',
    rumbleIntensity: 80,
    deadzoneLeft: 8,
    deadzoneRight: 8,
    gyroAiming: false,
    touchpadAsMouse: true
  },
  {
    id: 'fps',
    name: 'FPS Competitive',
    outputType: 'Xbox 360',
    lightbarColor: '#e81123',
    rumbleIntensity: 40,
    deadzoneLeft: 3,
    deadzoneRight: 3,
    gyroAiming: true,
    touchpadAsMouse: true
  },
  {
    id: 'racing',
    name: 'Racing Simulation',
    outputType: 'Xbox 360',
    lightbarColor: '#107c10',
    rumbleIntensity: 100,
    deadzoneLeft: 12,
    deadzoneRight: 12,
    gyroAiming: false,
    touchpadAsMouse: false
  },
  {
    id: 'rpg',
    name: 'RPG Action & Macro',
    outputType: 'DualShock 4',
    lightbarColor: '#881798',
    rumbleIntensity: 70,
    deadzoneLeft: 6,
    deadzoneRight: 6,
    gyroAiming: false,
    touchpadAsMouse: true
  }
];

export const DEFAULT_MACRO_SCHEMES = [
  {
    id: 'turbo_attack',
    name: 'Turbo Attack (Auto-Spam E)',
    triggerKey: 'Alt+E',
    targetKeys: ['E'],
    repeatCount: 5,
    delayMs: 40,
    description: 'Rapidly triggers the interact/attack key with 40ms interval'
  },
  {
    id: 'dodge_roll',
    name: 'Quick Dodge-Roll (Shift+Space)',
    triggerKey: 'Q',
    targetKeys: ['Shift', 'Space'],
    repeatCount: 1,
    delayMs: 20,
    description: 'Chains sprint and jump keystrokes for evasive dodge rolls'
  },
  {
    id: 'burst_fire',
    name: 'Triple Burst Fire',
    triggerKey: 'MiddleClick',
    targetKeys: ['MouseLeft'],
    repeatCount: 3,
    delayMs: 65,
    description: 'Fires 3 rapid primary shots for tactical semi-auto weapons'
  },
  {
    id: 'instant_heal',
    name: 'Instant Quick-Heal',
    triggerKey: 'X',
    targetKeys: ['1'],
    repeatCount: 1,
    delayMs: 15,
    description: 'Activates hotbar health slot instantly on key tap'
  }
];

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' &&
           typeof localStorage.getItem === 'function' &&
           typeof localStorage.setItem === 'function';
  } catch {
    return false;
  }
}

export class ControllerService {
  constructor() {
    this.profiles = [...DEFAULT_CONTROLLER_PROFILES];
    this.macroSchemes = [...DEFAULT_MACRO_SCHEMES];
    this.activeProfileId = 'default';
    this.activeMacroId = 'turbo_attack';
    this.ds4WindowsPath = DS4WINDOWS_DEFAULT_PATH;
    this.isDS4Running = false;
    this.isDS4Installed = null;
    this.connectedControllers = [];
    this.listeners = new Set();
  }

  init() {
    this.loadState();
    this.setupGamepadListeners();
    this.pollConnectedGamepads();
  }

  loadState() {
    try {
      if (hasLocalStorage()) {
        const storedProfiles = localStorage.getItem('vapor_controller_profiles');
        if (storedProfiles) this.profiles = JSON.parse(storedProfiles);
        const storedMacros = localStorage.getItem('vapor_macro_schemes');
        if (storedMacros) this.macroSchemes = JSON.parse(storedMacros);
        const activeProfile = localStorage.getItem('vapor_active_controller_profile');
        if (activeProfile) this.activeProfileId = activeProfile;
        const activeMacro = localStorage.getItem('vapor_active_macro_scheme');
        if (activeMacro) this.activeMacroId = activeMacro;
        const customPath = localStorage.getItem('vapor_ds4windows_path');
        if (customPath) this.ds4WindowsPath = customPath;
      }
    } catch (err) {
      console.warn('Error loading controller state:', err);
    }
    // Hydrate from unified native disk storage when available (prevents split-brain on portable/new PC)
    this.hydrateFromStorage();
  }

  async hydrateFromStorage() {
    if (!storageService?.getItem || !(storageService.isNativeReady || storageService.isNeutralinoReady)) return;
    try {
      const [profiles, macros, activeProfile, activeMacro, customPath] = await Promise.all([
        storageService.getItem('vapor_controller_profiles', null),
        storageService.getItem('vapor_macro_schemes', null),
        storageService.getItem('vapor_active_controller_profile', null),
        storageService.getItem('vapor_active_macro_scheme', null),
        storageService.getItem('vapor_ds4windows_path', null)
      ]);
      if (Array.isArray(profiles) && profiles.length > 0) this.profiles = profiles;
      if (Array.isArray(macros) && macros.length > 0) this.macroSchemes = macros;
      if (typeof activeProfile === 'string' && activeProfile) this.activeProfileId = activeProfile;
      if (typeof activeMacro === 'string' && activeMacro) this.activeMacroId = activeMacro;
      if (typeof customPath === 'string' && customPath) this.ds4WindowsPath = customPath;
    } catch (err) {
      console.warn('Error hydrating controller state from native storage:', err);
    }
  }

  saveState() {
    try {
      storageService.setItem('vapor_controller_profiles', this.profiles);
      storageService.setItem('vapor_macro_schemes', this.macroSchemes);
      storageService.setItem('vapor_active_controller_profile', this.activeProfileId);
      storageService.setItem('vapor_active_macro_scheme', this.activeMacroId);
      storageService.setItem('vapor_ds4windows_path', this.ds4WindowsPath);
    } catch (err) {
      console.warn('Error saving controller state:', err);
    }
  }

  setupGamepadListeners() {
    if (typeof window !== 'undefined' && 'addEventListener' in window) {
      window.addEventListener('gamepadconnected', (e) => {
        console.log('Gamepad connected:', e.gamepad.id);
        this.pollConnectedGamepads();
        this.notify('connected', e.gamepad);
      });
      window.addEventListener('gamepaddisconnected', (e) => {
        console.log('Gamepad disconnected:', e.gamepad.id);
        this.pollConnectedGamepads();
        this.notify('disconnected', e.gamepad);
      });
    }
  }

  pollConnectedGamepads() {
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const rawPads = navigator.getGamepads() || [];
      const pads = [];
      for (let i = 0; i < rawPads.length; i++) {
        const pad = rawPads[i];
        if (pad) {
          pads.push(this.normalizeGamepad(pad, i));
        }
      }
      this.connectedControllers = pads;
    }
    return this.connectedControllers;
  }

  normalizeGamepad(pad, index) {
    const rawId = pad.id || `Controller ${index + 1}`;
    let type = 'Generic Gamepad';
    let brand = 'Generic';
    let isWireless = false;

    const lowerId = rawId.toLowerCase();
    if (lowerId.includes('dualsense') || lowerId.includes('0df2') || lowerId.includes('0ce6')) {
      type = 'Sony DualSense (PS5)';
      brand = 'Sony';
    } else if (lowerId.includes('054c') || lowerId.includes('sony') || lowerId.includes('dualshock') || lowerId.includes('ps4')) {
      type = 'Sony DualShock 4';
      brand = 'Sony';
    } else if (lowerId.includes('057e') || lowerId.includes('nintendo') || lowerId.includes('switch pro')) {
      type = 'Nintendo Switch Pro';
      brand = 'Nintendo';
    } else if (lowerId.includes('joy-con')) {
      type = 'Nintendo Joy-Con';
      brand = 'Nintendo';
    } else if (lowerId.includes('xbox') || lowerId.includes('xinput')) {
      type = 'Xbox Wireless / 360';
      brand = 'Microsoft';
    }

    if (lowerId.includes('bluetooth') || lowerId.includes('wireless') || lowerId.includes('ble')) {
      isWireless = true;
    }

    return {
      index,
      id: rawId,
      name: type,
      brand,
      isWireless,
      connected: pad.connected,
      battery: null, // Web Gamepad API does not expose real battery telemetry
      batteryEstimated: true,
      profileId: this.activeProfileId,
      outputType: this.getActiveProfile()?.outputType || 'Xbox 360'
    };
  }

  /**
   * Return currently connected physical gamepads from Web Gamepad API
   */
  getConnectedControllers() {
    this.connectedControllers = [];
    this.pollConnectedGamepads();
    return this.connectedControllers;
  }

  // --- Profile Management ---

  getProfiles() {
    return this.profiles;
  }

  getProfileById(id) {
    return this.profiles.find(p => p.id === id) || this.profiles[0];
  }

  getActiveProfile() {
    return this.getProfileById(this.activeProfileId);
  }

  setActiveProfile(id) {
    if (this.profiles.some(p => p.id === id)) {
      this.activeProfileId = id;
      this.saveState();
      this.notify('profileChanged', this.getActiveProfile());
    }
  }

  saveProfile(profile) {
    const idx = this.profiles.findIndex(p => p.id === profile.id);
    if (idx >= 0) {
      this.profiles[idx] = { ...this.profiles[idx], ...profile };
    } else {
      this.profiles.push(profile);
    }
    this.saveState();
    this.notify('profilesUpdated', this.profiles);
  }

  deleteProfile(id) {
    if (id === 'default') return; // Cannot delete base profile
    this.profiles = this.profiles.filter(p => p.id !== id);
    if (this.activeProfileId === id) {
      this.activeProfileId = 'default';
    }
    this.saveState();
    this.notify('profilesUpdated', this.profiles);
  }

  // --- Macro Scheme Management ---

  getMacroSchemes() {
    return this.macroSchemes;
  }

  getMacroSchemeById(id) {
    return this.macroSchemes.find(m => m.id === id) || this.macroSchemes[0];
  }

  getActiveMacroScheme() {
    return this.getMacroSchemeById(this.activeMacroId);
  }

  setActiveMacroScheme(id) {
    if (this.macroSchemes.some(m => m.id === id)) {
      this.activeMacroId = id;
      this.saveState();
      this.notify('macroChanged', this.getActiveMacroScheme());
    }
  }

  saveMacroScheme(scheme) {
    const idx = this.macroSchemes.findIndex(m => m.id === scheme.id);
    if (idx >= 0) {
      this.macroSchemes[idx] = { ...this.macroSchemes[idx], ...scheme };
    } else {
      this.macroSchemes.push(scheme);
    }
    this.saveState();
    this.notify('macrosUpdated', this.macroSchemes);
  }

  deleteMacroScheme(id) {
    if (id === 'turbo_attack') return;
    this.macroSchemes = this.macroSchemes.filter(m => m.id !== id);
    if (this.activeMacroId === id) {
      this.activeMacroId = 'turbo_attack';
    }
    this.saveState();
    this.notify('macrosUpdated', this.macroSchemes);
  }

  // --- DS4Windows Nexus Bridge ---

  getDS4WindowsPath() {
    return this.ds4WindowsPath;
  }

  setDS4WindowsPath(newPath) {
    const clean = sanitizeWinPath(String(newPath || '').trim());
    if (clean) {
      this.ds4WindowsPath = clean;
      this.isDS4Installed = null;
      this.saveState();
    }
  }

  async probeDS4Availability() {
    if (typeof window === 'undefined' || !window.Neutralino?.filesystem?.getStats) {
      this.isDS4Installed = null;
      return null;
    }
    try {
      let resolved = this.ds4WindowsPath || DS4WINDOWS_DEFAULT_PATH;
      const envMatch = resolved.match(/^%([^%]+)%(.*)$/);
      if (envMatch && window.Neutralino?.os?.getEnv) {
        const val = await window.Neutralino.os.getEnv(envMatch[1]);
        if (val) resolved = `${val}${envMatch[2]}`;
      }
      const stats = await window.Neutralino.filesystem.getStats(resolved);
      this.isDS4Installed = Boolean(stats && stats.isFile);
    } catch {
      this.isDS4Installed = false;
    }
    return this.isDS4Installed;
  }

  resetDefaults() {
    this.profiles = [...DEFAULT_CONTROLLER_PROFILES];
    this.macroSchemes = [...DEFAULT_MACRO_SCHEMES];
    this.activeProfileId = 'default';
    this.activeMacroId = 'turbo_attack';
    this.ds4WindowsPath = DS4WINDOWS_DEFAULT_PATH;
    this.saveState();
    this.notify('profilesUpdated', this.profiles);
    this.notify('macrosUpdated', this.macroSchemes);
  }

  async launchDS4Windows() {
    const cleanPath = sanitizeWinPath(this.ds4WindowsPath);
    console.log(`[ControllerService] Launching DS4Windows Nexus: ${cleanPath}`);

    if (typeof window !== 'undefined' && window.VaporNative?.launchExternalTool) {
      await window.VaporNative.launchExternalTool(cleanPath);
      this.isDS4Running = true;
      this.notify('ds4Launched', { path: cleanPath });
      return { success: true };
    }

    console.log('[Simulated] Launched DS4Windows Nexus WPF process');
    this.isDS4Running = true;
    return { success: true, simulated: true };
  }

  /**
   * Automatically apply game-specific controller profile and keyboard macro scheme
   * Called automatically by LauncherService during game launch.
   */
  async applyGameProfile(game) {
    if (!game) return null;

    const assignedProfileId = game.controllerProfileId || 'default';
    const assignedMacroId = game.macroSchemeId || 'turbo_attack';
    const autoApply = game.autoApplyControls !== false;

    if (!autoApply) {
      return { applied: false, reason: 'Disabled for this game' };
    }

    const profile = this.getProfileById(assignedProfileId);
    const macro = this.getMacroSchemeById(assignedMacroId);

    this.activeProfileId = profile.id;
    this.activeMacroId = macro.id;

    console.log(`[ControllerService] Auto-applied profile "${profile.name}" (${profile.outputType}) and macro "${macro.name}" for game: ${game.title}`);

    // Auto-start DS4Windows if per-game flag or global setting (with a physical controller connected) is enabled
    const globalAutoStart = Boolean(storageService.getSettings()?.autoStartDs4);
    if (game.autoStartDS4Windows || (globalAutoStart && this.connectedControllers.length > 0)) {
      try {
        await this.launchDS4Windows();
      } catch (e) {
        console.warn('Could not auto-start DS4Windows:', e);
      }
    }

    this.notify('gameProfileApplied', { game, profile, macro });
    return {
      applied: true,
      gameTitle: game.title,
      profile,
      macro
    };
  }

  // --- Subscriptions ---

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(event, data) {
    for (const listener of this.listeners) {
      try {
        listener(event, data);
      } catch (err) {
        console.error('ControllerService listener error:', err);
      }
    }
  }
}

export const controllerService = new ControllerService();
