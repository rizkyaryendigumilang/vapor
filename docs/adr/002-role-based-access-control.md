# ADR 002: Role-Based Access Control (RBAC) Architecture

## Status
Accepted

## Context
When Vapor Launcher is used on shared machines, guest players, family members, or external users ("user luar") may launch games. Allowing full unrestricted access created risks:
- Accidental removal of game entries or deletion of scanned directory paths.
- Alteration of sensitive executable paths or command line flags.
- Accidental restoration or overwriting of game save files.

## Decision
We implemented a strict client-side Role-Based Access Control (RBAC) service (`resources/js/services/auth.js`) supporting two operational roles:

1. **Owner (`admin`)**:
   - Privileges: `PLAY_GAME`, `VIEW_LIBRARY`, `TOGGLE_FAVORITE`, `CREATE_SNAPSHOT`, `RESTORE_SNAPSHOT`, `MANAGE_GAME`, `MANAGE_DIRECTORIES`, `CONFIGURE_SETTINGS`.
   - Security: Protected by an Admin PIN (default `1234`, customizable).

2. **User Luar (`guest`)**:
   - Privileges: `PLAY_GAME`, `VIEW_LIBRARY`, `TOGGLE_FAVORITE`, `CREATE_SNAPSHOT`.
   - Prohibited Actions: Deleting games, adding/removing library folders, modifying executable configurations, restoring/overwriting snapshots, and modifying settings.

## Consequences
- Clean separation between player experience and administrative maintenance.
- Instant 1-click toggle to "User Luar" mode for public/guest play sessions.
- Safe PIN protection required to return to Owner/Admin privileges.
- Dynamic UI gating: admin controls automatically hide or disable when in guest mode.
