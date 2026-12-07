# ADR 004: Decoupled GitHub OAuth Authentication & RBAC Authorization Architecture

## Context
Applications frequently conflate authentication (*who the user is*) with authorization (*what the user is permitted to do*). For Vapor Launcher, we need:
1. Support for GitHub identity authentication (OAuth 2.0 / Device authorization flow).
2. Strict internal Role-Based Access Control (RBAC) stored in the application database so external identity providers do not dictate or bypass local permissions.
3. User provisioning with default least-privilege roles (`viewer`/guest) and protection against client-side privilege escalation.
4. Defense against CSRF attacks using cryptographically random `state` parameters.

## Decision
1. **Separation of Concerns**:
   - **GitHub OAuth**: Responsible strictly for authentication. Obtains `github_id`, `username`, `email`, and `avatar_url`.
   - **Local RBAC Engine**: Responsible strictly for authorization. Maps users to roles (`admin`, `maintainer`, `guest`/`viewer`) with explicit permission sets (`role_permissions`).
2. **User Provisioning & Role Mapping**:
   - When a user logs in via GitHub, the backend/auth service checks if the `github_id` exists in the local user registry.
   - If not found, a new user record is created with the default safe role (`guest`).
   - If found, the user's persisted role is applied to the session.
3. **Server/Service Enforcement**:
   - UI elements are hidden or disabled for restricted roles for UX, but all sensitive operations (adding directories, deleting games, changing settings, promoting roles) execute through `authService.enforce(permission, callback)` or `authService.hasPermission(permission)`.
   - Changing user roles is restricted strictly to users with `MANAGE_USERS` permission (Admins only).

## Consequences
- High security: GitHub identity cannot inject or escalate roles.
- Offline and local workflows remain fully functional without requiring GitHub connectivity (local Admin PIN fallback is preserved).
- Team and multi-user environments can cleanly audit who performed actions.
