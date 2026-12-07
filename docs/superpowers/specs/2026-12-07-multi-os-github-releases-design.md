# Multi-OS Automated GitHub Releases Design (Vapor Launcher)

## Intent & Why
Automate multi-OS desktop releases (Windows, Linux, macOS) on GitHub Releases so every code update pushed to `main`, every version tag (`npm run release:*`), or manual Actions trigger produces verified, ready-to-download installers, `SHA256SUMS.txt`, structured auto-changelog, and clear installation steps—keeping the GitHub Releases page always populated and synchronized with the in-app Update Checker.

## Scope & Size
**Small change** — refines `.github/workflows/release.yml`, `.gitignore`, `resources/js/services/storage.js`, `resources/js/components/modals.js`, rewrites `README.md` with screenshots, version badges, tutorials, and multi-OS download/release guides, then connects and pushes the repository to `https://github.com/rizkyaryendigumilang/vapor.git`.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Support all 3 release triggers seamlessly:
    1. Terminal one-liners (`npm run release:patch`, `release:minor`, `release:major`) bumping versions across `package.json`, `Cargo.toml`, `tauri.conf.json`, `vapor-setup.iss`, and `storage.js`, creating a `vX.Y.Z` tag, and pushing to GitHub.
    2. Manual GitHub Actions (`workflow_dispatch`) with optional `version_tag` and custom Markdown `release_notes`.
    3. Automatic build & release update on every `push` to `main`.
  - Fix the 4 CI blockers found during recon:
    1. Fix Inno Setup CLI flag (`/F"vapor-launcher-v..."`, no `=`) and locate `ISCC.exe` reliably on `windows-latest`.
    2. Switch Linux runner to `ubuntu-24.04` so `libwebkit2gtk-4.1-dev` installs cleanly.
    3. Ignore local `.cargo/config.toml` in `.gitignore` and bundle `portable.flag` inside `vapor-launcher-vX.Y.Z-windows-x64-portable.zip` so extracted portable builds stay isolated in `./data/`.
    4. Render direct clickable GitHub download links (`[Download ...](https://github.com/${GITHUB_REPOSITORY}/releases/download/${TAG}/...)`) in the Release Notes table alongside file sizes and `SHA256SUMS.txt`.
  - Connect the local repository to GitHub `origin`, commit current changes cleanly, and trigger the first live release (`v1.4.0`) once verified.
- **Non-Goals:**
  - Mobile builds (Android APK / iOS IPA).
  - VPS deployment / sync.
  - Paid Apple Developer notarization or Windows EV code-signing certificates (keep ad-hoc macOS sign + `xattr -cr` instructions).
- **Anti-Goals:**
  - Publishing broken/untested installers (every OS job must pass `npm test` + `cargo test` before packaging).
  - Leaking local machine paths (`.cargo/config.toml` or `dist/` build artifacts) into Git history.

## Constraints
- Must run cleanly on GitHub-hosted runners (`windows-latest`, `ubuntu-24.04`, `macos-latest`) with zero manual secrets required (`GITHUB_TOKEN` with `contents: write` is sufficient).
- Must stay compatible with Vapor Launcher's in-app Update Checker (`check_for_updates` reads `/repos/<owner>/<repo>/releases/latest` and compares SemVer `tag_name`).

## Approaches Considered
1. **Separate Daily CI from Releases (Tag + Manual only):** `push` to `main` runs tests only; full 3-OS release runs only on `v*` tags or `workflow_dispatch`. Saves GitHub Actions minutes (especially macOS 10x multiplier), but requires an explicit tag/click to refresh Releases.
2. **All 3 Triggers Including Auto-Release on `push` to `main` (Selected):** Matches the user's preferred `wedding-planner` workflow—every `push` to `main` automatically builds all 3 OS targets and updates the current version's GitHub Release, while `npm run release:*` and `workflow_dispatch` create new versioned releases with optional custom notes. Chosen because the user wants every development commit pushed to `main` to automatically produce fresh builds on GitHub Releases.

## Decisions & Builder Calls
- **User decided:** Desktop multi-OS only (Windows + Linux + macOS), Approach 2 (auto-build & release on `push` to `main`, `v*` tag, and manual `workflow_dispatch`), GitHub repository `https://github.com/rizkyaryendigumilang/vapor.git` (`rizkyaryendigumilang/vapor`), and comprehensive `README.md` with screenshots, version info, and tutorials.
- **Builder calls:**
  - Sync `DEFAULT_SETTINGS.githubRepo` in `resources/js/services/storage.js` and fallback in `resources/js/components/modals.js` to `rizkyaryendigumilang/vapor` so the in-app Update Checker points to the live repo.
  - Keep `concurrency.cancel-in-progress: true` per ref so rapid consecutive pushes to `main` cancel stale runs instead of piling up parallel macOS/Windows builds.
  - Use `softprops/action-gh-release@v2` with `make_latest: true` so updating the same tag on `push` to `main` cleanly replaces assets in-place without duplicate releases.
  - Ignore `.cargo/config.toml` and `.scratch/` in `.gitignore` before committing and pushing to `origin/main`.

## Output Artifacts per Release (`vX.Y.Z`)
- `vapor-launcher-vX.Y.Z-windows-x64-setup.exe` (Windows Full Installer, no UAC)
- `vapor-launcher-vX.Y.Z-windows-x64-portable.zip` (Windows Portable with `portable.flag`)
- `vapor-launcher-vX.Y.Z-linux-x64.deb` (Debian / Ubuntu)
- `vapor-launcher-vX.Y.Z-linux-x64.tar.gz` (Universal Linux + `install.sh`)
- `vapor-launcher-vX.Y.Z-macos-universal.dmg` (Apple Silicon + Intel)
- `SHA256SUMS.txt` (SHA-256 verification checksums)
