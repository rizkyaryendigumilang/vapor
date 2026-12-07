# Steam Cover Experience & Detail Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengimplementasikan pengalaman cover game otentik ala Steam pada Vapor Launcher: live cover poster preview saat scan direktori folder dan layout Steam Desktop Classic (Dual Cover: poster vertikal 2:3 + hero banner lebar + logo transparan + tombol Play hijau besar) pada halaman detail saat game dibuka.

**Architecture:** Memanfaatkan `MetadataService` untuk secara otomatis memetakan `steam_appid.txt` dan nama game bersih ke Cloudflare Steam Static CDN (`library_600x900_2x.jpg`, `library_hero.jpg`, `logo.png`). Memperkaya UI direktori scanner di `main.js` dengan live thumbnail cover kartu, dan merombak `detail-view.js` serta `steam-theme.css` menggunakan token Fluent 2 yang sudah terpasang.

**Tech Stack:** Vanilla JavaScript (ES Modules), HTML5, CSS3 Fluent 2 Design Tokens, Neutralino.js C++ runtime, Node.js Test Runner.

**Spec:** `docs/superpowers/specs/2026-11-28-steam-cover-experience-design.md`

## Global Constraints

- Wajib mempertahankan kompatibilitas 100% dengan token Fluent 2 (`--colorNeutralBackground*`, `--colorBrand*`, `--shadow28`, dll.).
- DevTools inspector harus tetap nonaktif (`"enableInspector": false`).
- Seluruh unit tests (minimal 35 test suites) harus tetap lulus 100%.
- Game bajakan/cracked dengan tag scene (`FitGirl`, `DODI`, `RUNE`, `CODEX`) harus otomatis dibersihkan judulnya dan mendeteksi `steam_appid.txt` tanpa intervensi pengguna.

## Review Focus

1. **Folder game tanpa koneksi internet / offline:** Tetap menampilkan fallback card elegan tanpa merusak tata letak antarmuka.
2. **Game tanpa logo transparan resmi di Steam:** Menampilkan judul teks tebal berkualitas tinggi sebagai pengganti logo tanpa error gambar patah.
3. **Ukuran poster bervariasi:** Memastikan rasio aspek 2:3 (`aspect-ratio: 2 / 3`) terjaga dengan `object-fit: cover`.
4. **Game sedang berjalan:** Tombol play berubah menjadi tombol stop merah menyala dengan status "Sedang Berjalan" secara real-time.
5. **Kesesuaian DPI / Scaling layar:** Layout detail tetap responsif pada layar sempit maupun resolusi tinggi 1080p+.

---

### Task 1: Live Steam Artwork Resolver & Scanner Directory UI Enhancement

**Files:**
- Modify: `resources/js/services/scanner.js:370-398`
- Modify: `resources/js/main.js:730-805`
- Test: `tests/scanner.test.js`

**Interfaces:**
- Consumes: `scannerService.scanLibraryFolder(rootPath, onGameDiscovered)`, `metadataService.getSteamArtwork(appId)`
- Produces: `candidate.coverUrl`, `candidate.bannerUrl`, `candidate.logoUrl` pada setiap game yang ditemukan saat scan direktori.

- [ ] **Step 1: Write test for scanner live cover resolution**
Update `tests/scanner.test.js` to assert that discovered candidates preserve official Steam cover URLs when `steam_appid.txt` is present.

- [ ] **Step 2: Run test to verify current behavior**
Run: `node --test tests/scanner.test.js`
Expected: PASS existing, identify candidate structure.

- [ ] **Step 3: Enhance scanner candidate enrichment and directory view**
In `resources/js/services/scanner.js`, resolve official artwork URL when `steamAppId` is detected.
In `resources/js/main.js`, update `renderDirectoryList` to display a 44x66px poster thumbnail, bold title, path, and verified App ID badge for each game in scanned folders.

- [ ] **Step 4: Run tests to verify scanner changes**
Run: `npm test`
Expected: PASS (all 35+ tests pass).

- [ ] **Step 5: Commit**
```bash
git add resources/js/services/scanner.js resources/js/main.js tests/scanner.test.js
git commit -m "feat: add live steam cover preview in scanner directory view"
```

---

### Task 2: Steam Desktop Classic Detail View Component Overhaul

**Files:**
- Modify: `resources/js/components/detail-view.js:1-350`
- Create/Modify: `tests/detail-view.test.js`

**Interfaces:**
- Consumes: `game.coverUrl`, `game.bannerUrl`, `game.logoUrl`, `game.formattedPlaytime`, `launcherService.isGameRunning(id)`
- Produces: `DetailViewComponent.render(game)` with Dual Cover architecture (vertical poster capsule on left + wide cinematic hero backdrop + transparent game logo + big Steam green play button).

- [ ] **Step 1: Write unit tests for detail view DOM output**
Create `tests/detail-view.test.js` to verify that `DetailViewComponent` renders the vertical poster capsule, hero banner backdrop, logo image/title fallback, and play button.

- [ ] **Step 2: Run test to verify failure**
Run: `node --test tests/detail-view.test.js`
Expected: FAIL (new DOM classes like `.steam-cover-capsule` not yet rendered).

- [ ] **Step 3: Implement Steam Desktop Classic layout in `detail-view.js`**
Update `DetailViewComponent.render(game)`:
- Add `.steam-detail-hero` with inline `background-image: url('${game.bannerUrl || game.coverUrl}')`.
- Add `.steam-cover-capsule` holding `game.coverUrl` (600x900 poster).
- Add `.steam-header-info` holding `game.logoUrl` (with graceful fallback to text), meta strip (playtime, last played, developer), and `.steam-actions-bar`.
- Add `.steam-btn-play` with Steam green theme (`#47b23b`) or running stop state (`#d13438`).
- Maintain secondary buttons (*Open Folder*, *Executable Settings*, *Toggle Favorite*).

- [ ] **Step 4: Run test to verify it passes**
Run: `node --test tests/detail-view.test.js`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add resources/js/components/detail-view.js tests/detail-view.test.js
git commit -m "feat: implement steam desktop classic dual cover detail view"
```

---

### Task 3: Fluent 2 & Steam Desktop Hybrid CSS Styling

**Files:**
- Modify: `resources/styles/steam-theme.css:1200-1400`

**Interfaces:**
- Consumes: CSS variables `--colorNeutralBackground*`, `--shadow28`, `--borderRadiusLarge`, `--colorBrandBackground`
- Produces: CSS classes `.steam-detail-hero`, `.steam-cover-capsule`, `.steam-poster-img`, `.steam-game-logo`, `.steam-btn-play`, `.dir-game-item`, `.dir-game-thumb`.

- [ ] **Step 1: Add Steam Desktop styles to `steam-theme.css`**
- Style `.steam-detail-hero` with dark vignette gradients, aspect ratio, min-height, and backdrop filter.
- Style `.steam-cover-capsule` with 2:3 aspect ratio, border radius (6px), `--shadow28`, and subtle white stroke.
- Style `.steam-btn-play` with Steam gradient `#47b23b` → `#3da032`, hover glow, active scale, and running state.
- Style directory scanned game items (`.dir-game-item`, `.dir-game-thumb`) for clean folder preview cards.

- [ ] **Step 2: Validate CSS syntax and run all tests**
Run: `npm test`
Expected: PASS 100%

- [ ] **Step 3: Commit**
```bash
git add resources/styles/steam-theme.css
git commit -m "style: add fluent2-steam hybrid styles for detail hub and directory covers"
```

---

### Task 4: Release Build, Neutralino Packaging & Smoke Verification

**Files:**
- Bundle: `dist/vapor-launcher/resources.neu`
- Bundle: `dist/Vapor-Launcher-Win64/resources.neu`
- Bundle: `dist/Vapor-Launcher-Win64/Vapor.exe`

- [ ] **Step 1: Run full test suite**
Run: `npm test`
Expected: All tests passing (36+ tests).

- [ ] **Step 2: Build release package**
Run: `npx @neutralinojs/neu build --release`
Expected: Success bundling `resources.neu`.

- [ ] **Step 3: Sync to distribution folder**
Copy release `resources.neu` and executable to `dist/Vapor-Launcher-Win64/`.

- [ ] **Step 4: Execute smoke test on `Vapor.exe`**
Launch `Vapor.exe` in background, verify PID, responding state, memory usage, and graceful termination.
