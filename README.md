# Vapor Launcher

<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Vapor Launcher Icon" width="96" />
</p>

<p align="center">
  <strong>Ultra-lightweight, 100% Native Rust + Tauri v2 Offline Desktop Game Launcher</strong><br/>
  Manajer pustaka game lokal, standalone, Steam, dan RecompLauncher bergaya Windows 11 Fluent — lintas platform untuk <strong>Windows, Linux, dan macOS</strong>.
</p>

<p align="center">
  <a href="https://github.com/rizkyaryendigumilang/vapor/releases/latest">
    <img src="https://img.shields.io/badge/Version-v1.4.0-0078d4?style=for-the-badge" alt="Version v1.4.0" />
  </a>
  <a href="https://github.com/rizkyaryendigumilang/vapor/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/rizkyaryendigumilang/vapor/release.yml?style=for-the-badge&label=Multi-OS%20Build" alt="Multi-OS Build" />
  </a>
  <img src="https://img.shields.io/badge/Runtime-Rust%20%2B%20Tauri%20v2-orange?style=for-the-badge&logo=rust" alt="Rust + Tauri v2" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-107c10?style=for-the-badge" alt="Multi-OS" />
  <img src="https://img.shields.io/badge/License-MIT-6c757d?style=for-the-badge" alt="MIT License" />
</p>

---

## Tangkapan Layar (Screenshots)

### Library & Hero Spotlight
![Vapor Launcher Library & Hero Spotlight](docs/screenshots/library-hero.png)

### Activity Hub & Poster Grid
![Vapor Launcher Activity & Poster Grid](docs/screenshots/activity-grid.jpg)

---

## Unduh Rilis Resmi (v1.4.0)

Unduh installer terbaru langsung dari halaman **[GitHub Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest)**:

| Platform | Berkas Rilis | Mode | Keterangan |
| :--- | :--- | :--- | :--- |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-setup.exe` | Full Install | Installer native tanpa UAC Admin (`%LOCALAPPDATA%\VaporLauncher`) + shortcut Desktop & Start Menu |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-portable.zip` | Portable | Ekstrak & jalankan dari folder/USB mana saja (termasuk `portable.flag` → data tersimpan di `./data/`) |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.deb` | Full Install | Paket Debian / Ubuntu / Linux Mint / Pop!_OS |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.tar.gz` | Portable / User Install | Universal tarball + `install.sh` untuk Arch / Fedora / SteamOS |
| **macOS Universal** | `vapor-launcher-v1.4.0-macos-universal.dmg` | Full Install | Binary Universal Apple Silicon (M1–M4) & Intel x64 |
| **Checksum** | `SHA256SUMS.txt` | Verifikasi | Hash SHA-256 untuk memastikan integritas semua berkas rilis |

---

## Fitur Utama

- **100% Native Rust + Tauri v2 (Zero-Shell Security):** Tanpa permukaan eksekusi shell bebas; semua perintah OS (launch game, scan direktori, dialog file, backup save, cache cover, update checker) dijalankan lewat command Rust tervalidasi.
- **Skema Ganda: Full Install vs Portable Mode:**
  - **Full Install:** Data library, cover cache, dan backup save disimpan rapi di `%APPDATA%\VaporLauncher` (Windows), `~/.local/share/vapor-launcher` (Linux), atau `~/Library/Application Support/VaporLauncher` (macOS).
  - **Portable Mode:** Cukup taruh berkas kosong `portable.flag` (atau `vapor.portable`) di sebelah `Vapor.exe`, maka seluruh data otomatis terisolasi ke `./data/` — aman dibawa di flashdisk atau pindah PC tanpa bentrok.
- **Smart Directory Scanner & Emulator Detection:** Membersihkan tag repack (`[FitGirl]`, `[DODI]`, `CODEX`, `RUNE`, `FLT`, dll.), memfilter biner sampah (`unins000.exe`, `vcredist`, `dxsetup`, `UnityCrashHandler`), mendeteksi `steam_appid.txt` / emulator Goldberg, dan mendukung **RecompLauncher** (Switch / N64 / console recomp).
- **Offline Cover Image Disk Cache:** Poster & hero banner dari Steam CDN / Recomp otomatis di-cache ke disk (`covers/`), dan cover lokal dibaca via Rust data URI tanpa membebani `localStorage` atau `vapor_games.json`.
- **Real Save Game Backup & Restore:** Membuat snapshot folder save game nyata secara rekursif beserta manifest JSON, dan bisa di-restore kapan saja dengan satu klik.
- **Native System Tray & Playtime Tracker:** Minimize ke System Tray saat game berjalan (`minimizeOnLaunch`), tutup jendela ke tray (`closeToTray` termasuk `Alt+F4`), otomatis muncul kembali saat game selesai, dan mencatat total playtime secara akurat.
- **In-App Update Checker:** Mengecek versi terbaru langsung ke GitHub Releases (`rizkyaryendigumilang/vapor`) dari menu **Settings → Updates**.
- **Navigasi Keyboard, Command Palette & Gamepad:** Pencarian cepat (`Ctrl+K`), kustomisasi shortcut global di Settings, navigasi grid 2D dengan tombol panah, dan dukungan **Web Gamepad API** (Xbox / DualSense / DualShock 4 / Switch Pro).
- **Dark Mode, Light Mode & 4 Aksen Warna:** Fluent Cyan, Steam Blue, Xbox Green, Cyberpunk Amber + 28 bahasa antarmuka.
- **Guest / Owner Mode (RBAC PIN):** Mode aman untuk peminjaman PC (`User Luar`) yang mengunci penghapusan game, pengeditan path, dan pengaturan sistem dengan PIN Admin (default: `1234`).

---

## Tutorial Instalasi

### Windows (Full Install — Direkomendasikan)
1. Unduh `vapor-launcher-vX.X.X-windows-x64-setup.exe` dari halaman [Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest).
2. Jalankan file `.exe` — tidak membutuhkan hak Administrator (UAC).
3. Aplikasi terpasang ke `%LOCALAPPDATA%\VaporLauncher` lengkap dengan shortcut Desktop, Start Menu, dan Uninstaller resmi Windows.

### Windows (Mode Portable)
1. Unduh `vapor-launcher-vX.X.X-windows-x64-portable.zip`.
2. Ekstrak ke folder atau drive eksternal pilihan Anda.
3. Jalankan `Vapor.exe`. Karena ada berkas `portable.flag`, seluruh database, cache cover, dan backup save disimpan langsung di folder `./data/`.
4. *(Opsional)* Hapus `portable.flag` jika ingin memakai lokasi standar `%APPDATA%\VaporLauncher`.

### Linux (Ubuntu / Debian / Mint / Pop!_OS)
```bash
sudo apt install ./vapor-launcher-v1.4.0-linux-x64.deb
vapor-launcher
```

### Linux (Arch / Fedora / SteamOS — Universal Tarball)
```bash
tar -xzf vapor-launcher-v1.4.0-linux-x64.tar.gz
cd vapor-launcher-v1.4.0-linux-x64
./install.sh
```

### macOS (Apple Silicon M1–M4 & Intel)
1. Unduh dan buka `vapor-launcher-v1.4.0-macos-universal.dmg`.
2. Seret **Vapor Launcher** ke folder **Applications**.
3. Karena build macOS belum dinotarisasi Apple Developer berbayar (*ad-hoc signed*), jalankan perintah berikut sekali di Terminal jika muncul peringatan keamanan Gatekeeper:
```bash
xattr -cr "/Applications/Vapor Launcher.app"
```

### Verifikasi Integritas Berkas (SHA-256)
**Windows (PowerShell):**
```powershell
Get-FileHash .\vapor-launcher-v1.4.0-windows-x64-setup.exe -Algorithm SHA256
```
**Linux / macOS:**
```bash
sha256sum -c SHA256SUMS.txt
```

---

## Tutorial Pemakaian Singkat

1. **Tambahkan Folder Game:** Klik tombol **+ Add Game** di pojok kanan atas → pilih folder game Anda (misal `D:\Games`) → Vapor otomatis memindai `.exe` utama, mendeteksi AppID, dan mengunduh poster/banner resmi.
2. **Atur Cover & Info Game:** Buka halaman detail game → klik **Edit Artwork** untuk mencari cover dari **Steam** / **Recomp** atau memilih file gambar lokal (`.jpg`, `.png`, `.webp`).
3. **Backup & Restore Save Game:** Buka tab **Save Backups** di detail game → klik **Create Snapshot** untuk mencadangkan folder save asli ke disk, dan klik **Restore** kapan saja jika save corrupt.
4. **Backup & Pindah Konfigurasi:** Buka **Settings → Backup** untuk **Export / Import Backup File (JSON)** (mencakup daftar game, pengaturan, profil controller, dan skema makro).
5. **Ubah Shortcut & Tema:** Buka **Settings (`Ctrl+,`)** → atur tema Dark/Light (`Ctrl+D`), aksen warna, argumen launch global, prioritas proses, atau ubah kombinasi shortcut global di tab **Shortcuts**.

### Pintasan Keyboard & Navigasi

| Pintasan (Default) | Fungsi |
| :--- | :--- |
| `Ctrl + K` / `Alt + Space` | Buka Wox Command Palette (cari & jalankan game cepat) |
| `Ctrl + F` / `/` | Fokus ke kolom pencarian Library |
| `Ctrl + B` | Ciutkan / bentangkan Sidebar kiri |
| `Ctrl + D` | Ganti Dark Mode / Light Mode |
| `Ctrl + ,` | Buka jendela Settings |
| `F5` / `Ctrl + R` | Pindai ulang semua folder library (Rescan) |
| `?` / `F1` | Buka tab Shortcuts di Settings |
| `Arrow Keys` / `D-Pad` | Navigasi 2D antar kartu poster game |
| `Esc` | Tutup dialog / kembali ke tampilan Library |

---

## Otomatisasi GitHub Releases (Multi-OS)

Repository ini dilengkapi pipeline CI/CD otomatis di [`.github/workflows/release.yml`](.github/workflows/release.yml):

```text
Komit Kode / Tag Baru (v*) / Manual Run
        │
        ├──► Job 1: Build Windows (Setup .exe + Portable .zip + portable.flag)
        ├──► Job 2: Build Linux (.deb + .tar.gz) [ubuntu-24.04]
        ├──► Job 3: Build macOS Universal (.dmg arm64 + x64)
        │
        └──► Job 4: Publish GitHub Release (Otomatis)
                 ├── vapor-launcher-vX.X.X-windows-x64-setup.exe
                 ├── vapor-launcher-vX.X.X-windows-x64-portable.zip
                 ├── vapor-launcher-vX.X.X-linux-x64.deb
                 ├── vapor-launcher-vX.X.X-linux-x64.tar.gz
                 ├── vapor-launcher-vX.X.X-macos-universal.dmg
                 ├── SHA256SUMS.txt
                 └── Tabel unduhan langsung + Auto-Changelog + Panduan Instalasi
```

### 3 Cara Memicu Rilis Otomatis

#### Cara 1: Perintah Singkat di Terminal (Paling Praktis)
```powershell
# Rilis perbaikan bug kecil (misal: v1.4.0 -> v1.4.1)
npm run release:patch

# Rilis fitur baru (misal: v1.4.0 -> v1.5.0)
npm run release:minor

# Rilis versi mayor (misal: v1.4.0 -> v2.0.0)
npm run release:major
```
Script [`scripts/release.mjs`](scripts/release.mjs) otomatis menyinkronkan versi di 5 berkas (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `installer/vapor-setup.iss`, `resources/js/services/storage.js`), membuat commit & Git Tag `vX.Y.Z`, lalu melakukan `git push origin main --follow-tags`.

#### Cara 2: Manual via GitHub Actions (Dengan Catatan Kustom)
1. Buka tab **Actions** di GitHub repository → pilih **Build & Release Desktop Apps (Windows, Linux, macOS)**.
2. Klik **Run workflow**.
3. Isi **Tag Versi** (opsional, misal `v1.4.1`) dan **Catatan Kustom / Perbaikan Bug** (Markdown), lalu klik **Run workflow**.

#### Cara 3: Otomatis saat Push ke `main`
Setiap kali kode baru di-commit dan di-push ke branch `main`, GitHub Actions otomatis menjalankan seluruh tes (JS + Rust), membangun ulang paket Windows, Linux, dan macOS, lalu memperbarui halaman GitHub Releases secara otomatis.

---

## Struktur Proyek & Pengembangan Lokal

```text
├── .github/workflows/release.yml   # Pipeline CI/CD Multi-OS (Windows, Linux, macOS)
├── src-tauri/                      # Backend 100% Native Rust + Tauri v2
│   └── src/
│       ├── lib.rs                  # Tauri setup, System Tray, CloseRequested tray hook
│       ├── storage.rs              # Portable vs Full Install resolver & atomic JSON storage
│       ├── scanner.rs              # Native recursive executable scanner
│       ├── launcher.rs             # Safe process spawner, priority/affinity & real save snapshots
│       ├── metadata.rs             # Offline cover disk cache, local image data URI & update checker
│       └── performance.rs          # Native hardware specs & drive media detection
├── resources/                      # Frontend Vanilla JS / HTML / CSS (Windows 11 Fluent)
├── installer/                      # Inno Setup (.iss), Linux (.deb/.tar.gz) & macOS (.dmg) scripts
├── scripts/release.mjs             # Automated multi-file SemVer bump & tag trigger
├── docs/screenshots/               # Screenshot resmi untuk dokumentasi
└── tests/                          # 112 JS unit tests (Node built-in test runner)
```

### Prasyarat & Perintah Pengembangan
- **Rust** (stable toolchain) & **Node.js 20+**
- **Linux:** `sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config`

```bash
# Jalankan seluruh unit test JS (112 tes)
npm test

# Jalankan seluruh unit test Rust (12 tes)
npm run test:rust

# Jalankan aplikasi native di mode dev
npm start

# Kompilasi binary release optimal
npm run build
```

---

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE).
