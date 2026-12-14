/**
 * Theme Service for Vapor Launcher
 * Manages Color Mode (Dark / Light / System) and Theme Accent (Cyan / Blue / Green / Amber).
 * Adheres to Modern Web Guidance for color-scheme and prefers-color-scheme.
 */

export class ThemeService {
  constructor() {
    this.currentMode = 'dark';
    this.currentAccent = 'cyan';
    this.uiScale = 100;
    this.layoutDensity = 'comfortable';
    this.gpuAcceleration = true;
    this.gamingLowGpu = false;
    this._mediaQuery = null;
    this._mediaListener = null;
  }

  init(settings = {}) {
    this.currentMode = settings.themeMode || 'dark';
    this.currentAccent = settings.themeAccent || 'cyan';
    this.uiScale = Number(settings.uiScale) || 100;
    this.layoutDensity = settings.layoutDensity || 'comfortable';
    this.gpuAcceleration = settings.gpuAcceleration !== false;
    this.apply();

    // Listen for OS system theme changes if in 'system' mode
    if (typeof window !== 'undefined' && window.matchMedia) {
      this._mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this._mediaListener = () => {
        if (this.currentMode === 'system') {
          this.apply();
        }
      };
      if (this._mediaQuery.addEventListener) {
        this._mediaQuery.addEventListener('change', this._mediaListener);
      } else if (this._mediaQuery.addListener) {
        this._mediaQuery.addListener(this._mediaListener);
      }
    }
  }

  isLight() {
    if (this.currentMode === 'light') return true;
    if (this.currentMode === 'system') {
      if (typeof window !== 'undefined' && window.matchMedia) {
        return !window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      return false;
    }
    return false;
  }

  setMode(mode) {
    this.currentMode = mode;
    this.apply();
  }

  setAccent(accent) {
    this.currentAccent = accent;
    this.apply();
  }

  setUiScale(scale) {
    this.uiScale = Number(scale) || 100;
    this.apply();
  }

  setLayoutDensity(density) {
    this.layoutDensity = density === 'compact' ? 'compact' : 'comfortable';
    this.apply();
  }

  setGpuAcceleration(enabled) {
    this.gpuAcceleration = Boolean(enabled);
    this.apply();
  }

  setGamingLowGpuMode(enabled) {
    this.gamingLowGpu = Boolean(enabled);
    this.apply();
  }

  toggleMode() {
    const nextMode = this.isLight() ? 'dark' : 'light';
    this.setMode(nextMode);
    return nextMode;
  }

  apply() {
    if (typeof document === 'undefined') return;

    const isLight = this.isLight();
    const classList = [];
    if (isLight) {
      classList.push('mode-light');
    } else {
      classList.push('mode-dark');
    }

    if (this.currentAccent && this.currentAccent !== 'cyan') {
      classList.push(`theme-${this.currentAccent}`);
    }

    if (this.layoutDensity === 'compact') {
      classList.push('density-compact');
    }

    if (!this.gpuAcceleration || this.gamingLowGpu) {
      classList.push('gpu-accel-off');
    }
    if (this.gamingLowGpu) {
      classList.push('gaming-low-gpu');
    }

    if (document.body) {
      document.body.className = classList.join(' ');
    }

    if (document.documentElement) {
      document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
      document.documentElement.style.zoom =
        this.uiScale && this.uiScale !== 100 ? String(this.uiScale / 100) : '';
    }

    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = this.currentMode === 'system' ? 'light dark' : (isLight ? 'light' : 'dark');
    }

    // Update toggle button icon and tooltip if present in titlebar
    const toggleBtn = document.getElementById('btn-theme-toggle');
    if (toggleBtn) {
      toggleBtn.title = isLight ? 'Switch to Dark Mode (Ctrl + D)' : 'Switch to Light Mode (Ctrl + D)';
      if (typeof toggleBtn.setAttribute === 'function') {
        toggleBtn.setAttribute('aria-label', toggleBtn.title);
      }
      toggleBtn.innerHTML = isLight
        ? `<svg style="width: 15px; height: 15px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z"/></svg>`
        : `<svg style="width: 15px; height: 15px; fill: currentColor;" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/></svg>`;
    }
  }
}

export const themeService = new ThemeService();
