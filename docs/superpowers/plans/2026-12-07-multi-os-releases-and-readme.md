# Multi-OS GitHub Releases & Comprehensive README Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all CI blockers in `.github/workflows/release.yml`, sync the in-app Update Checker to `rizkyaryendigumilang/vapor`, write a complete illustrated `README.md` with screenshots and tutorials, and push the repository to `https://github.com/rizkyaryendigumilang/vapor.git` so Multi-OS GitHub Releases run automatically.

**Architecture:** Use a single 4-job GitHub Actions workflow (`prepare` -> parallel `build-windows`, `build-linux`, `build-macos` -> `publish-release`) triggered on `push` to `main`, `v*` tags (`npm run release:*`), and `workflow_dispatch`. Pair it with `.gitignore` hygiene (excluding local `.cargo/config.toml` and `.scratch/`), repo slug synchronization (`rizkyaryendigumilang/vapor`), and a complete `README.md` backed by real screenshots in `docs/screenshots/`.

**Tech Stack:** GitHub Actions, Rust + Tauri v2, Inno Setup 6 (`ISCC.exe`), Debian `dpkg-deb`, macOS `lipo` + `hdiutil`, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-07-multi-os-github-releases-design.md`

## Global Constraints

- Target GitHub repository is `rizkyaryendigumilang/vapor` (`https://github.com/rizkyaryendigumilang/vapor.git`).
- Desktop multi-OS only: Windows x64 (`setup.exe` + `portable.zip` containing `portable.flag`), Linux x64 (`.deb` + `.tar.gz`), macOS Universal (`.dmg`), plus `SHA256SUMS.txt`.
- Every OS CI job must pass `npm test` and `cargo test` before packaging.
- Never commit local machine paths (`.cargo/config.toml`) or compiled binaries (`dist/`).
- Preserve all existing passing tests (`112` JS + `12` Rust).

## Review Focus

- `ISCC.exe` path and `/F` syntax on `windows-latest`: passing `/F=name` produces a leading `=` in the filename and breaks artifact upload; must use `/F"name"` and resolve `ISCC.exe` from Program Files if not on PATH.
- `ubuntu-24.04` for `libwebkit2gtk-4.1-dev`: `ubuntu-22.04` lacks 4.1 in default apt repos; must use `ubuntu-24.04`.
- `portable.flag` isolation: Portable `.zip` must include `portable.flag`, while Setup `.exe` (`installer/vapor-setup.iss`) must NOT install `portable.flag`.
- Direct download links in Release Notes: must resolve dynamically from `GITHUB_REPOSITORY` (`https://github.com/${repo}/releases/download/${tag}/${file}`) so forks/renames stay valid.
- Clean `git push` without leaking `.cargo/config.toml` or `.scratch/` scratch logs.

---

### Task 1: Sync GitHub Repo Slug & Fix `.gitignore`

**Files:**
- Modify: `resources/js/services/storage.js` (`DEFAULT_SETTINGS.githubRepo`)
- Modify: `resources/js/components/modals.js` (fallback repo in `#btn-check-updates` & `#settings-github-repo`)
- Modify: `.gitignore`

**Interfaces:**
- Produces: `DEFAULT_SETTINGS.githubRepo === 'rizkyaryendigumilang/vapor'` and clean `.gitignore` excluding `.cargo/config.toml` and `.scratch/`.

- [ ] **Step 1: Update `DEFAULT_SETTINGS.githubRepo` in `resources/js/services/storage.js` and fallbacks in `resources/js/components/modals.js`**
  Replace `'rizkyaryendigumilang/vapor-launcher'` with `'rizkyaryendigumilang/vapor'`.
- [ ] **Step 2: Update `.gitignore` to ignore `.cargo/config.toml` and `.scratch/`**
  Keep `/dist`, `/src-tauri/target`, `/src-tauri/gen`, `node_modules`, `.storage`, `*.log`, and add `.cargo/config.toml` and `.scratch/`.
- [ ] **Step 3: Verify tests pass**
  Run: `npm test`
  Expected: `112/112` pass (`0 fail`).

---

### Task 2: Harden `.github/workflows/release.yml` for Multi-OS Auto-Release

**Files:**
- Modify: `.github/workflows/release.yml`

**Interfaces:**
- Consumes: `package.json`, `installer/vapor-setup.iss`, `installer/build-linux-deb.sh`, `installer/build-macos-dmg.sh`.
- Produces: Valid YAML workflow publishing all 5 OS artifacts + `SHA256SUMS.txt` + auto-changelog with direct download links on `push` to `main`, `v*` tag, and `workflow_dispatch`.

- [ ] **Step 1: Fix `build-windows` step in `.github/workflows/release.yml`**
  Resolve `ISCC.exe` (`Get-Command iscc` fallback to `C:\Program Files (x86)\Inno Setup 6\ISCC.exe`), invoke with `"/DMyAppVersion=$ver"` and `"/Fvapor-launcher-v$ver-windows-x64-setup"` (no `=`), write `portable.flag` into `$stage` **after** compiling Setup.exe, then compress `$stage\*` into `dist\vapor-launcher-v$ver-windows-x64-portable.zip`.
- [ ] **Step 2: Switch `build-linux` runner to `ubuntu-24.04`**
  Ensure `libwebkit2gtk-4.1-dev` installs reliably on GitHub Actions.
- [ ] **Step 3: Enhance `publish-release` Release Notes generator**
  Pass `REPO: ${{ github.repository }}` into the Node script and render clickable `[Download ...](https://github.com/${repo}/releases/download/${tag}/${file})` links in the release table alongside sizes, auto-changelog (`Bug Fixes`, `Fitur Baru`, `Perubahan Lainnya`), custom notes, and OS install instructions.
- [ ] **Step 4: Validate workflow YAML syntax and asset-name consistency**
  Run: quick Node check verifying `.github/workflows/release.yml` has no `/F=`, uses `ubuntu-24.04`, writes `portable.flag` after `iscc`, and references `GITHUB_REPOSITORY`.

---

### Task 3: Add Real Screenshots & Rewrite `README.md`

**Files:**
- Create: `docs/screenshots/library-hero.png` (copied from verified Vapor Launcher screenshot `hero_enlarged_preview.png`)
- Create: `docs/screenshots/library-catalog.jpg` (copied from verified Vapor Launcher screenshot if suitable)
- Modify: `README.md`

**Interfaces:**
- Produces: Complete, GitHub-ready `README.md` with version badges, screenshots, feature highlights, direct download table (`https://github.com/rizkyaryendigumilang/vapor/releases/latest`), step-by-step installation & usage tutorial (Windows Full Install vs Portable, Linux `.deb`/`.tar.gz`, macOS `.dmg`), keyboard/gamepad shortcuts, local dev & test commands, and the 3 automated GitHub Release triggers.

- [ ] **Step 1: Copy verified Vapor Launcher screenshots into `docs/screenshots/`**
- [ ] **Step 2: Rewrite `README.md`**
  Include: badges (Version `v1.4.0`, Rust + Tauri v2, License MIT, GitHub Releases), screenshots embedded via `docs/screenshots/...`, complete installation tutorials for Windows/Linux/macOS, Portable vs Full Install explanation (`portable.flag`), quick-start usage guide (Scan Folder, Offline Covers, Save Snapshots, Shortcuts, System Tray, RBAC PIN), Automated Releases guide (3 trigger methods matching `release.yml`), and developer build/test commands (`npm test`, `npm run test:rust`).
- [ ] **Step 3: Verify all relative image links in `README.md` exist on disk**

---

### Task 4: Full Verification, Git Commit, Remote Setup & Push to GitHub

**Files:**
- Git repository (`main` branch, `origin` -> `https://github.com/rizkyaryendigumilang/vapor.git`)

- [ ] **Step 1: Run full JS and Rust test suites**
  Run: `npm test` and `cargo test --manifest-path src-tauri/Cargo.toml`
  Expected: `112/112` JS pass, `12/12` Rust pass.
- [ ] **Step 2: Rebuild Windows `Vapor.exe` & `Setup.exe` with updated default `githubRepo` (`rizkyaryendigumilang/vapor`)**
- [ ] **Step 3: Verify `git status` does not stage `.cargo/config.toml`, `dist/`, or `.scratch/`**
- [ ] **Step 4: Stage, commit, ensure branch `main`, configure `origin` to `https://github.com/rizkyaryendigumilang/vapor.git`, and push (`git push -u origin main`)**
  Note: If push fails due to missing GitHub auth or non-empty remote README, report clearly without force-pushing.
