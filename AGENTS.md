# Vapor Launcher — Agent System Configuration

## Verification & Release Gates
- Run `npm test` (JavaScript) and `npm run test:rust` (`cargo test --manifest-path src-tauri/Cargo.toml`) after every code change, before claiming completion.
- Bump versions exclusively through `node scripts/release.mjs <patch|minor|major|X.Y.Z>` so `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `installer/vapor-setup.iss`, and `resources/js/services/storage.js` stay synchronized.

## Windows Toolchain Gotcha
- Keep `.cargo/config.toml` untracked (`.gitignore`) with a space-free `target-dir` (e.g., `C:/Users/<user>/.cache/vapor-launcher-target`); MinGW `windres` fails on workspace paths containing spaces.
- Stop any running `Vapor.exe` before overwriting `dist/Vapor-Launcher-Rust-Win64/Vapor.exe` or compiling `installer/vapor-setup.iss`.

## Disclosed References (Read When Relevant)
- **Before modifying features, planning tasks, or logging finished work**: read `docs/agents/issue-tracker.md` (tracks `.scratch/backlog/`, `.scratch/active/`, `.scratch/done/` — git-ignored locally).
- **When introducing new entities, altering `Game` / `Settings` schemas, or recording architectural decisions**: read `docs/agents/domain.md` (`GLOSSARY.md` + `docs/adr/`).
