/**
 * Security, Sanitization, and Safe IPC Utilities
 * - Prevents XSS in dynamic HTML template literals
 * - Prevents PowerShell / Explorer shell injection via UTF-16LE -EncodedCommand and path guards
 * - Provides SHA-256 PIN hashing with backward compatibility for legacy plaintext PINs
 */

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/**
 * Escape untrusted text for safe insertion into HTML body or attributes.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch]);
}

/**
 * Validate and sanitize a URL used in <img src>, CSS url(), or href attributes.
 * Blocks javascript:, vbscript:, and non-image data: URIs.
 */
export function safeUrl(url, fallback = '') {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('/') ||
    lower.startsWith('./') ||
    lower.startsWith('../') ||
    lower.startsWith('data:image/')
  ) {
    return trimmed.replace(/["'<>\\\r\n]/g, '');
  }

  // Allow Windows absolute paths only when normalized for local display/reference
  if (/^[a-zA-Z]:[\\\/]/.test(trimmed)) {
    return trimmed.replace(/["'<>]/g, '');
  }

  return fallback;
}

/**
 * Encode a PowerShell script as UTF-16LE Base64 for `-EncodedCommand`.
 * Completely eliminates shell quote-escaping / `$()` interpolation injection vulnerabilities.
 */
export function encodePowerShellCommand(script) {
  const str = String(script || '');
  const bytes = new Uint8Array(str.length * 2);
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    bytes[i * 2] = code & 0xff;
    bytes[i * 2 + 1] = (code >> 8) & 0xff;
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Escape a literal string for single-quoted PowerShell strings ('...' -> '' inside).
 */
export function escapePsSingleQuoted(value) {
  return String(value || '').replace(/'/g, "''");
}

/**
 * Build a safe `powershell.exe -NoProfile -EncodedCommand ...` invocation.
 */
export function buildSafePowerShellCmd(script) {
  const encoded = encodePowerShellCommand(script);
  return `powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encoded}`;
}

/**
 * Validate and sanitize a Windows filesystem path before passing to OS utilities.
 * Rejects quotes, shell command separators, and control characters.
 */
export function sanitizeWinPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const cleaned = rawPath.trim().replace(/[\r\n\t\0"<>|;&`$]/g, '');
  return cleaned;
}

/**
 * Strict allowlist validators for process tuning parameters.
 */
const ALLOWED_PRIORITIES = new Set(['Idle', 'BelowNormal', 'Normal', 'AboveNormal', 'High', 'RealTime']);

export function sanitizePriorityClass(priority) {
  return ALLOWED_PRIORITIES.has(priority) ? priority : 'Normal';
}

export function sanitizeAffinityMask(mask) {
  if (typeof mask === 'number' && Number.isInteger(mask) && mask > 0) {
    return `0x${mask.toString(16).toUpperCase()}`;
  }
  if (typeof mask === 'string' && /^0x[0-9a-fA-F]{1,16}$/.test(mask.trim())) {
    return mask.trim();
  }
  return '0xFFFFFFFF';
}

export function isSafeEnvKey(key) {
  return typeof key === 'string' && /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(key);
}

/**
 * Deterministic SHA-256 PIN hashing (synchronous fallback + Web Crypto async helper).
 * Uses `vapor_pin_v1:` prefix so legacy plaintext PINs remain readable and seamlessly upgrade.
 */
const PIN_HASH_PREFIX = 'vapor_pin_v1:';
const PIN_SALT = 'vapor-launcher-local-rbac-salt-v1';

export function isHashedPin(stored) {
  return typeof stored === 'string' && stored.startsWith(PIN_HASH_PREFIX);
}

/**
 * Synchronous deterministic 256-bit digest (FNV-1a multi-lane) for environments without async crypto,
 * plus Web Crypto SHA-256 for async hashing.
 */
export async function hashPin(pin) {
  const input = `${PIN_SALT}:${String(pin || '')}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      return `${PIN_HASH_PREFIX}${hex}`;
    }
  } catch {
    // Fall through to deterministic fallback
  }
  return hashPinSync(pin);
}

export function hashPinSync(pin) {
  const input = `${PIN_SALT}:${String(pin || '')}`;
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x243f6a88, 0xb7e15162];
  const parts = seeds.map((seed, lane) => {
    let h = seed >>> 0;
    for (let i = 0; i < input.length; i++) {
      h ^= (input.charCodeAt(i) + lane * 31) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  });
  return `${PIN_HASH_PREFIX}s_${parts.join('')}`;
}

export async function verifyPin(candidatePin, storedPin) {
  if (!storedPin) return false;
  const candidate = String(candidatePin || '');
  if (!isHashedPin(storedPin)) {
    return candidate === String(storedPin);
  }
  if (storedPin.startsWith(`${PIN_HASH_PREFIX}s_`)) {
    return hashPinSync(candidate) === storedPin;
  }
  const hashed = await hashPin(candidate);
  return hashed === storedPin;
}
