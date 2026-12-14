import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AuthService, ROLES, PERMISSIONS } from '../resources/js/services/auth.js';
import { StorageService } from '../resources/js/services/storage.js';

describe('AuthService & RBAC System', () => {
  let storage;
  let auth;

  beforeEach(async () => {
    storage = new StorageService();
    await storage.init();
    await storage.saveSettings({ currentUserRole: 'admin', adminPin: '1234' });
    auth = new AuthService(storage);
    await auth.init();
  });

  it('should initialize with default ADMIN role and full privileges', () => {
    assert.equal(auth.getCurrentRole(), ROLES.ADMIN);
    assert.equal(auth.isAdmin(), true);
    assert.equal(auth.isGuest(), false);
    assert.equal(auth.getRoleDisplayName(), 'Owner');

    // Admin should have all permissions
    Object.values(PERMISSIONS).forEach(perm => {
      assert.equal(auth.hasPermission(perm), true, `Admin should have permission: ${perm}`);
    });
  });

  it('should switch to GUEST (User Luar) without requiring PIN', async () => {
    const res = await auth.switchRole(ROLES.GUEST);
    assert.equal(res.success, true);
    assert.equal(auth.getCurrentRole(), ROLES.GUEST);
    assert.equal(auth.isAdmin(), false);
    assert.equal(auth.isGuest(), true);
    assert.equal(auth.getRoleDisplayName(), 'User Luar');

    // Guest should have safe gaming privileges
    assert.equal(auth.hasPermission(PERMISSIONS.PLAY_GAME), true);
    assert.equal(auth.hasPermission(PERMISSIONS.VIEW_LIBRARY), true);
    assert.equal(auth.hasPermission(PERMISSIONS.TOGGLE_FAVORITE), true);
    assert.equal(auth.hasPermission(PERMISSIONS.CREATE_SNAPSHOT), true);

    // Guest should NOT have admin privileges
    assert.equal(auth.hasPermission(PERMISSIONS.RESTORE_SNAPSHOT), false);
    assert.equal(auth.hasPermission(PERMISSIONS.MANAGE_GAME), false);
    assert.equal(auth.hasPermission(PERMISSIONS.MANAGE_DIRECTORIES), false);
    assert.equal(auth.hasPermission(PERMISSIONS.CONFIGURE_SETTINGS), false);
  });

  it('should reject switching from GUEST to ADMIN with invalid PIN', async () => {
    await auth.switchRole(ROLES.GUEST);
    assert.equal(auth.isGuest(), true);

    const res = await auth.switchRole(ROLES.ADMIN, 'wrongpin');
    assert.equal(res.success, false);
    assert.ok(res.error);
    assert.equal(auth.getCurrentRole(), ROLES.GUEST); // still guest
  });

  it('should permit switching from GUEST to ADMIN with correct PIN (default 1234)', async () => {
    await auth.switchRole(ROLES.GUEST);
    assert.equal(auth.isGuest(), true);

    const res = await auth.switchRole(ROLES.ADMIN, '1234');
    assert.equal(res.success, true);
    assert.equal(auth.getCurrentRole(), ROLES.ADMIN);
    assert.equal(auth.isAdmin(), true);
  });

  it('should support updating admin PIN', async () => {
    // Attempt update with wrong current PIN
    const failRes = await auth.updateAdminPin('0000', '9876');
    assert.equal(failRes.success, false);

    // Attempt update with PIN that is too short
    const shortRes = await auth.updateAdminPin('1234', '12');
    assert.equal(shortRes.success, false);

    // Update with valid credentials
    const successRes = await auth.updateAdminPin('1234', '5678');
    assert.equal(successRes.success, true);

    // Switch to guest and verify new PIN is required
    await auth.switchRole(ROLES.GUEST);
    const oldPinRes = await auth.switchRole(ROLES.ADMIN, '1234');
    assert.equal(oldPinRes.success, false);

    const newPinRes = await auth.switchRole(ROLES.ADMIN, '5678');
    assert.equal(newPinRes.success, true);
    assert.equal(auth.isAdmin(), true);
  });

  it('should fire onRoleChanged callback when role switches', async () => {
    const rolesObserved = [];
    const unsubscribe = auth.onRoleChanged((role) => {
      rolesObserved.push(role);
    });

    await auth.switchRole(ROLES.GUEST);
    await auth.switchRole(ROLES.ADMIN, '1234');
    unsubscribe();
    await auth.switchRole(ROLES.GUEST);

    assert.deepEqual(rolesObserved, [ROLES.GUEST, ROLES.ADMIN]);
  });

  describe('GitHub OAuth & Decoupled RBAC Integration', () => {
    it('should generate secure OAuth state and validate against CSRF tampering', async () => {
      const state = auth.generateOAuthState();
      assert.ok(state);
      assert.equal(typeof state, 'string');
      assert.equal(state.length, 32);

      // Attempt login with tampered state
      const tamperedRes = await auth.loginWithGitHub({ githubId: '999', username: 'attacker' }, 'invalid_state');
      assert.equal(tamperedRes.success, false);
      assert.ok(tamperedRes.error.includes('CSRF'));
    });

    it('should provision new GitHub user with default least-privilege GUEST role', async () => {
      // Create second user via GitHub OAuth
      const ghPayload = {
        githubId: '888123',
        username: 'contributor_jane',
        displayName: 'Jane Doe',
        email: 'jane@example.com',
        avatarUrl: 'https://avatars.githubusercontent.com/u/888123'
      };

      const res = await auth.loginWithGitHub(ghPayload);
      assert.equal(res.success, true);
      assert.equal(res.user.githubId, '888123');
      assert.equal(res.user.username, 'contributor_jane');
      assert.equal(res.user.provider, 'github');
      assert.equal(auth.getCurrentRole(), ROLES.GUEST, 'new user must receive default safe role');
      assert.equal(auth.hasPermission(PERMISSIONS.PLAY_GAME), true);
      assert.equal(auth.hasPermission(PERMISSIONS.CONFIGURE_SETTINGS), false);
    });

    it('should prevent client-side privilege escalation from malicious payload', async () => {
      // Attacker attempts to pass role: 'admin' inside OAuth payload
      const maliciousPayload = {
        githubId: '777444',
        username: 'sneaky_user',
        email: 'sneaky@bad.com',
        role: 'admin' // Attempting privilege escalation
      };

      const res = await auth.loginWithGitHub(maliciousPayload);
      assert.equal(res.success, true);
      // System MUST ignore client-provided role and assign default guest role
      assert.equal(res.user.role, ROLES.GUEST);
      assert.equal(auth.getCurrentRole(), ROLES.GUEST);
      assert.equal(auth.isAdmin(), false);
    });

    it('should allow Admin to update user roles and enforce MANAGE_USERS permission', async () => {
      // 1. Register a user as guest
      const userPayload = { githubId: '555111', username: 'team_member', email: 'member@team.com' };
      const regRes = await auth.loginWithGitHub(userPayload);
      const memberId = regRes.user.id;
      assert.equal(auth.getCurrentRole(), ROLES.GUEST);

      // 2. Guest attempts to promote someone -> rejected
      const guestUpdateRes = await auth.updateUserRole(memberId, ROLES.ADMIN);
      assert.equal(guestUpdateRes.success, false);
      assert.ok(guestUpdateRes.error.includes('Akses Ditolak'));

      // 3. Switch to Admin via PIN
      await auth.switchRole(ROLES.ADMIN, '1234');
      assert.equal(auth.isAdmin(), true);

      // 4. Admin promotes user to Maintainer
      const adminUpdateRes = await auth.updateUserRole(memberId, ROLES.MAINTAINER);
      assert.equal(adminUpdateRes.success, true);
      assert.equal(adminUpdateRes.user.role, ROLES.MAINTAINER);
    });

    it('should enforce permissions on sensitive actions and block unauthorized execution', async () => {
      await auth.switchRole(ROLES.GUEST);

      let executed = false;
      const sensitiveAction = async () => {
        executed = true;
        return 'DELETED_DIRECTORY';
      };

      // Guest trying to execute MANAGE_DIRECTORIES should throw
      await assert.rejects(
        async () => {
          await auth.enforce(PERMISSIONS.MANAGE_DIRECTORIES, sensitiveAction);
        },
        (err) => {
          assert.equal(err.code, 'UNAUTHORIZED');
          assert.equal(err.permission, PERMISSIONS.MANAGE_DIRECTORIES);
          return true;
        }
      );
      assert.equal(executed, false, 'action must not have executed');

      // Admin trying to execute MANAGE_DIRECTORIES should succeed
      await auth.switchRole(ROLES.ADMIN, '1234');
      const result = await auth.enforce(PERMISSIONS.MANAGE_DIRECTORIES, sensitiveAction);
      assert.equal(result, 'DELETED_DIRECTORY');
      assert.equal(executed, true);
    });

    it('should issue session token without throwing when global Buffer is absent (browser/WebView runtime)', async () => {
      const prevBuffer = globalThis.Buffer;
      globalThis.Buffer = undefined;
      try {
        const res = await auth.loginWithGitHub({ githubId: '998877', username: 'webview_user' });
        assert.equal(res.success, true);
        assert.ok(res.sessionToken.startsWith('vpr_'));
      } finally {
        globalThis.Buffer = prevBuffer;
      }
    });
  });
});
