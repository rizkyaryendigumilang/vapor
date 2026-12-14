/**
 * Authentication and Role-Based Access Control (RBAC) Service.
 * Decouples Authentication (GitHub OAuth / Local Credentials) from Authorization (RBAC).
 *
 * Implements:
 * 1. Identity Authentication:
 *    - GitHub OAuth (github_id, username, email, avatar_url)
 *    - CSRF state parameter validation
 *    - Local offline authentication fallback
 * 2. Role-Based Access Control (RBAC):
 *    - 'admin' (Owner): full administrative access over games, directories, snapshots, settings, and user roles.
 *    - 'maintainer' (Editor): operational access to games, directories, and artwork, without user management.
 *    - 'guest' / 'viewer' (User Luar / Player): restricted player access capable of launching games,
 *       viewing library, and creating snapshots, while locking out modifications and settings.
 * 3. Security Guard & Enforcement:
 *    - Backend/service validation before performing sensitive actions.
 *    - Defense against client-side privilege escalation.
 */

import { hashPinSync, isHashedPin } from '../utils/sanitize.js';

export const ROLES = {
  ADMIN: 'admin',
  MAINTAINER: 'maintainer',
  GUEST: 'guest'
};

export const PERMISSIONS = {
  PLAY_GAME: 'play_game',
  VIEW_LIBRARY: 'view_library',
  TOGGLE_FAVORITE: 'toggle_favorite',
  CREATE_SNAPSHOT: 'create_snapshot',
  RESTORE_SNAPSHOT: 'restore_snapshot',
  MANAGE_GAME: 'manage_game',
  MANAGE_DIRECTORIES: 'manage_directories',
  CONFIGURE_SETTINGS: 'configure_settings',
  MANAGE_USERS: 'manage_users'
};

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    PERMISSIONS.PLAY_GAME,
    PERMISSIONS.VIEW_LIBRARY,
    PERMISSIONS.TOGGLE_FAVORITE,
    PERMISSIONS.CREATE_SNAPSHOT,
    PERMISSIONS.RESTORE_SNAPSHOT,
    PERMISSIONS.MANAGE_GAME,
    PERMISSIONS.MANAGE_DIRECTORIES,
    PERMISSIONS.CONFIGURE_SETTINGS,
    PERMISSIONS.MANAGE_USERS
  ],
  [ROLES.MAINTAINER]: [
    PERMISSIONS.PLAY_GAME,
    PERMISSIONS.VIEW_LIBRARY,
    PERMISSIONS.TOGGLE_FAVORITE,
    PERMISSIONS.CREATE_SNAPSHOT,
    PERMISSIONS.RESTORE_SNAPSHOT,
    PERMISSIONS.MANAGE_GAME,
    PERMISSIONS.MANAGE_DIRECTORIES
  ],
  [ROLES.GUEST]: [
    PERMISSIONS.PLAY_GAME,
    PERMISSIONS.VIEW_LIBRARY,
    PERMISSIONS.TOGGLE_FAVORITE,
    PERMISSIONS.CREATE_SNAPSHOT
  ]
};

const DEFAULT_LOCAL_USER = {
  id: 'user_local_owner',
  githubId: null,
  username: 'Owner',
  displayName: 'Local Administrator',
  email: 'owner@local.vapor',
  avatarUrl: '',
  role: ROLES.ADMIN,
  provider: 'local',
  createdAt: '2026-11-26T00:00:00.000Z'
};

function hasLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' &&
           typeof localStorage.getItem === 'function' &&
           typeof localStorage.setItem === 'function';
  } catch {
    return false;
  }
}

export class AuthService {
  constructor(storageService = null) {
    this.storage = storageService;
    this.currentRole = ROLES.ADMIN;
    this.currentUser = { ...DEFAULT_LOCAL_USER };
    this.users = new Map();
    this.users.set(DEFAULT_LOCAL_USER.id, { ...DEFAULT_LOCAL_USER });
    this.pendingOAuthState = null;
    this.listeners = new Set();
  }

  setStorage(storageService) {
    this.storage = storageService;
  }

  async init(storageService = null) {
    if (storageService) {
      this.storage = storageService;
    }

    await this._loadUsersFromStorage();

    if (this.storage) {
      const settings = typeof this.storage.getSettings === 'function'
        ? this.storage.getSettings()
        : this.storage.settings;
      if (settings?.currentUserRole && Object.values(ROLES).includes(settings.currentUserRole)) {
        this.currentRole = settings.currentUserRole;
        if (this.currentUser) {
          this.currentUser.role = this.currentRole;
        }
      }
      if (settings?.adminPin && !isHashedPin(settings.adminPin) && typeof this.storage.saveSettings === 'function') {
        await this.storage.saveSettings({ adminPin: hashPinSync(settings.adminPin) });
      }
    }
    return this.currentRole;
  }

  async _loadUsersFromStorage() {
    try {
      let list = null;
      let activeUser = null;
      if (this.storage && typeof this.storage.getItem === 'function') {
        list = await this.storage.getItem('vapor_auth_users', null);
        activeUser = await this.storage.getItem('vapor_active_user', null);
      } else if (hasLocalStorage()) {
        const raw = localStorage.getItem('vapor_auth_users');
        if (raw) list = JSON.parse(raw);
        const activeRaw = localStorage.getItem('vapor_active_user');
        if (activeRaw) activeUser = JSON.parse(activeRaw);
      }
      if (Array.isArray(list)) {
        list.forEach(u => this.users.set(u.id, u));
      }
      if (activeUser && typeof activeUser === 'object') {
        this.currentUser = activeUser;
        if (this.currentUser?.role) {
          this.currentRole = this.currentUser.role;
        }
      }
    } catch (e) {
      console.warn('Failed to parse stored auth users:', e);
    }
  }

  _saveUsersToStorage() {
    const list = Array.from(this.users.values());
    if (this.storage && typeof this.storage.setItem === 'function') {
      this.storage.setItem('vapor_auth_users', list);
      if (this.currentUser) {
        this.storage.setItem('vapor_active_user', this.currentUser);
      }
      return;
    }
    if (hasLocalStorage()) {
      try {
        localStorage.setItem('vapor_auth_users', JSON.stringify(list));
        if (this.currentUser) {
          localStorage.setItem('vapor_active_user', JSON.stringify(this.currentUser));
        }
      } catch (e) {
        console.warn('Failed to save auth users:', e);
      }
    }
  }

  // --- Identity & State Getters ---

  getCurrentUser() {
    return this.currentUser;
  }

  getCurrentRole() {
    return this.currentRole;
  }

  getRoleDisplayName(role = this.currentRole) {
    switch (role) {
      case ROLES.ADMIN: return 'Owner';
      case ROLES.MAINTAINER: return 'Maintainer';
      case ROLES.GUEST: return 'User Luar';
      default: return 'User Luar';
    }
  }

  isAdmin() {
    return this.currentRole === ROLES.ADMIN;
  }

  isMaintainer() {
    return this.currentRole === ROLES.MAINTAINER;
  }

  isGuest() {
    return this.currentRole === ROLES.GUEST;
  }

  hasPermission(permission) {
    const allowed = ROLE_PERMISSIONS[this.currentRole] || [];
    return allowed.includes(permission);
  }

  /**
   * Action guard: Enforces permission before executing action.
   */
  async enforce(permission, actionCallback) {
    if (!this.hasPermission(permission)) {
      const err = new Error(`Akses Ditolak: Anda tidak memiliki izin [${permission}].`);
      err.code = 'UNAUTHORIZED';
      err.permission = permission;
      throw err;
    }
    return await actionCallback();
  }

  getAdminPin() {
    const settings = typeof this.storage?.getSettings === 'function'
      ? this.storage.getSettings()
      : this.storage?.settings;
    return settings?.adminPin || hashPinSync('1234');
  }

  verifyAdminPin(pin) {
    if (!pin) return false;
    const candidate = String(pin).trim();
    const stored = String(this.getAdminPin()).trim();
    if (isHashedPin(stored)) {
      return hashPinSync(candidate) === stored;
    }
    return candidate === stored;
  }

  // --- Role Switching & RBAC Management ---

  async switchRole(targetRole, pin = null) {
    if (!Object.values(ROLES).includes(targetRole)) {
      return { success: false, error: `Role "${targetRole}" tidak valid.` };
    }

    if (targetRole === this.currentRole) {
      return { success: true, role: this.currentRole };
    }

    if (targetRole === ROLES.ADMIN) {
      if (!this.verifyAdminPin(pin)) {
        return { success: false, error: 'PIN Admin salah atau tidak sesuai.' };
      }
    }

    this.currentRole = targetRole;
    if (this.currentUser) {
      this.currentUser.role = targetRole;
    }

    if (this.storage && typeof this.storage.saveSettings === 'function') {
      await this.storage.saveSettings({ currentUserRole: this.currentRole });
    }

    this._saveUsersToStorage();
    this._notifyRoleChanged(this.currentRole);
    return { success: true, role: this.currentRole };
  }

  async updateAdminPin(currentPin, newPin) {
    if (!this.verifyAdminPin(currentPin)) {
      return { success: false, error: 'PIN lama salah.' };
    }

    const cleanNewPin = String(newPin || '').trim();
    if (cleanNewPin.length < 4) {
      return { success: false, error: 'PIN baru minimal harus 4 karakter/digit.' };
    }

    if (this.storage && typeof this.storage.saveSettings === 'function') {
      await this.storage.saveSettings({ adminPin: hashPinSync(cleanNewPin) });
    }

    return { success: true };
  }

  // --- GitHub OAuth Flow (Decoupled Authentication) ---

  /**
   * Generate cryptographically random state parameter for CSRF mitigation
   */
  generateOAuthState() {
    const array = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(array);
    } else {
      for (let i = 0; i < 16; i++) array[i] = Math.floor(Math.random() * 256);
    }
    const state = Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    this.pendingOAuthState = state;
    return state;
  }

  getGitHubAuthUrl(clientId = 'vapor_desktop_client') {
    const state = this.generateOAuthState();
    return `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=read:user,user:email&state=${state}`;
  }

  /**
   * Handle GitHub OAuth Login and User Provisioning
   * Prevents privilege escalation: Role is strictly controlled by local database, never taken from GitHub payload.
   */
  async loginWithGitHub(profilePayload = null, state = null) {
    // 1. Verify CSRF state if provided
    if (state && this.pendingOAuthState && state !== this.pendingOAuthState) {
      return { success: false, error: 'OAuth CSRF State Mismatch. Authentication aborted.' };
    }
    this.pendingOAuthState = null;

    // 2. Resolve Profile Data
    const rawProfile = profilePayload || {
      githubId: '583231',
      username: 'octocat',
      displayName: 'The Octocat',
      email: 'octocat@github.com',
      avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4'
    };

    const githubId = String(rawProfile.githubId || rawProfile.id || '').trim();
    if (!githubId) {
      return { success: false, error: 'Invalid GitHub profile: Missing GitHub ID.' };
    }

    // 3. User Provisioning & Role Lookup
    let user = Array.from(this.users.values()).find(u => u.githubId === githubId);

    if (user) {
      // Existing user: use previously persisted authorization role (Defense against privilege escalation)
      console.log(`[AuthService] GitHub user recognized: ${user.username} (Role: ${user.role})`);
    } else {
      // New user: auto-provision with default least-privilege role (GUEST / Viewer)
      const initialRole = ROLES.GUEST;

      user = {
        id: `user_gh_${githubId}`,
        githubId,
        username: rawProfile.username || rawProfile.login || `gh_user_${githubId}`,
        displayName: rawProfile.displayName || rawProfile.name || rawProfile.username || 'GitHub Gamer',
        email: rawProfile.email || `${rawProfile.username}@users.noreply.github.com`,
        avatarUrl: rawProfile.avatarUrl || rawProfile.avatar_url || '',
        role: initialRole, // Default safe role assigned by system
        provider: 'github',
        createdAt: new Date().toISOString()
      };

      this.users.set(user.id, user);
      console.log(`[AuthService] New GitHub user provisioned: ${user.username} with role: ${user.role}`);
    }

    // 4. Update Session and Role
    this.currentUser = { ...user };
    this.currentRole = user.role;

    if (this.storage && typeof this.storage.saveSettings === 'function') {
      await this.storage.saveSettings({ currentUserRole: this.currentRole });
    }

    this._saveUsersToStorage();
    this._notifyRoleChanged(this.currentRole);

    return {
      success: true,
      user: this.currentUser,
      sessionToken: this._issueSessionToken(user)
    };
  }

  logout() {
    this.currentUser = { ...DEFAULT_LOCAL_USER, role: ROLES.GUEST };
    this.currentRole = ROLES.GUEST;
    this._saveUsersToStorage();
    this._notifyRoleChanged(this.currentRole);
    return { success: true };
  }

  _issueSessionToken(user) {
    const payload = {
      sub: user.id,
      name: user.username,
      role: user.role,
      provider: user.provider,
      iat: Date.now(),
      exp: Date.now() + (7 * 24 * 60 * 60 * 1000)
    };
    const jsonStr = JSON.stringify(payload);
    let encoded;
    if (typeof Buffer !== 'undefined') {
      encoded = Buffer.from(jsonStr, 'utf8').toString('base64');
    } else if (typeof btoa === 'function') {
      const bytes = new TextEncoder().encode(jsonStr);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      encoded = btoa(bin);
    } else {
      encoded = encodeURIComponent(jsonStr);
    }
    return `vpr_${encoded}`;
  }

  // --- Admin User Management (Role assignment) ---

  getAllUsers() {
    return Array.from(this.users.values());
  }

  async updateUserRole(targetUserId, newRole) {
    // Only administrators with MANAGE_USERS permission can assign roles
    if (!this.hasPermission(PERMISSIONS.MANAGE_USERS)) {
      return { success: false, error: 'Akses Ditolak: Hanya Admin yang dapat mengubah role user.' };
    }

    if (!Object.values(ROLES).includes(newRole)) {
      return { success: false, error: `Role "${newRole}" tidak valid.` };
    }

    const targetUser = this.users.get(targetUserId);
    if (!targetUser) {
      return { success: false, error: 'User tidak ditemukan.' };
    }

    targetUser.role = newRole;
    this.users.set(targetUserId, targetUser);

    if (this.currentUser?.id === targetUserId) {
      this.currentRole = newRole;
      this.currentUser.role = newRole;
      this._notifyRoleChanged(this.currentRole);
    }

    this._saveUsersToStorage();
    return { success: true, user: targetUser };
  }

  onRoleChanged(callback) {
    if (typeof callback === 'function') {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    }
    return () => {};
  }

  _notifyRoleChanged(role) {
    for (const listener of this.listeners) {
      try {
        listener(role, this);
      } catch (err) {
        console.error('Error in onRoleChanged listener:', err);
      }
    }
  }
}

export const authService = new AuthService();
