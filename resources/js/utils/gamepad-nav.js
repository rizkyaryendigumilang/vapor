/**
 * Lightweight Web Gamepad API Navigator for Vapor Launcher.
 * Zero idle overhead: only runs requestAnimationFrame while a physical controller is connected.
 * Supports D-Pad & Left Stick navigation across Library Grid cards, A to open, X to quick-launch, B to go back.
 */
export class GamepadNavigator {
  constructor() {
    this.rafId = null;
    this.lastMoveAt = 0;
    this.lastButtonState = new Map();
    this.connectedCount = 0;
  }

  init() {
    if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return;
    }

    window.addEventListener('gamepadconnected', () => {
      this.connectedCount += 1;
      this.start();
    });

    window.addEventListener('gamepaddisconnected', () => {
      this.connectedCount = Math.max(0, this.connectedCount - 1);
      if (this.connectedCount === 0) {
        this.stop();
      }
    });

    // Check if a controller is already connected at startup
    try {
      const pads = Array.from(navigator.getGamepads() || []).filter(Boolean);
      if (pads.length > 0) {
        this.connectedCount = pads.length;
        this.start();
      }
    } catch {}
  }

  start() {
    if (this.rafId !== null) return;
    const loop = (now) => {
      this.poll(now);
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastButtonState.clear();
  }

  dispatchKey(key) {
    const active = document.activeElement;
    const grid = document.getElementById('game-grid-container');
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key) &&
      grid &&
      (!active || !active.closest('#game-grid-container'))
    ) {
      const firstCard = grid.querySelector('.win11-card');
      if (firstCard) {
        firstCard.focus();
        return;
      }
    }

    const target = active && active !== document.body ? active : document;
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  }

  poll(now) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads || []).find((p) => p && p.connected);
    if (!pad) return;

    // Directional navigation with 175ms repeat debounce
    const axesX = pad.axes?.[0] || 0;
    const axesY = pad.axes?.[1] || 0;
    const up = pad.buttons?.[12]?.pressed || axesY < -0.55;
    const down = pad.buttons?.[13]?.pressed || axesY > 0.55;
    const left = pad.buttons?.[14]?.pressed || axesX < -0.55;
    const right = pad.buttons?.[15]?.pressed || axesX > 0.55;

    if (now - this.lastMoveAt > 175) {
      if (right) {
        this.dispatchKey('ArrowRight');
        this.lastMoveAt = now;
      } else if (left) {
        this.dispatchKey('ArrowLeft');
        this.lastMoveAt = now;
      } else if (down) {
        this.dispatchKey('ArrowDown');
        this.lastMoveAt = now;
      } else if (up) {
        this.dispatchKey('ArrowUp');
        this.lastMoveAt = now;
      }
    }

    // Edge-triggered face buttons: A (0) = Enter, B (1) = Escape/Back, X (2) = Space (Quick Launch)
    const faceMap = [
      [0, 'Enter'],
      [1, 'Escape'],
      [2, ' ']
    ];
    for (const [idx, key] of faceMap) {
      const pressed = Boolean(pad.buttons?.[idx]?.pressed);
      const wasPressed = Boolean(this.lastButtonState.get(idx));
      this.lastButtonState.set(idx, pressed);
      if (pressed && !wasPressed) {
        if (key === 'Escape') {
          const backBtn = document.getElementById('btn-detail-back');
          if (backBtn) {
            backBtn.click();
            continue;
          }
        }
        this.dispatchKey(key);
      }
    }
  }
}

export const gamepadNavigator = new GamepadNavigator();
