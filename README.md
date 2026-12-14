# Vapor Launcher

<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Vapor Launcher Icon" width="96" />
</p>

<p align="center">
  <strong>100% Native Rust + Tauri v2 Offline Desktop Game Launcher &amp; Hardware Optimizer</strong><br/>
  Kelola koleksi game lokal, standalone, Steam, dan RecompLauncher dengan antarmuka Windows 11 Fluent — mendukung <strong>Windows, Linux, dan macOS</strong>.
</p>

<p align="center">
  <strong>Bahasa Indonesia</strong> | <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/rizkyaryendigumilang/vapor/releases/latest">
    <img src="https://img.shields.io/github/v/release/rizkyaryendigumilang/vapor?style=for-the-badge&label=Release&color=0078d4" alt="Latest GitHub Release" />
  </a>
  <a href="https://github.com/rizkyaryendigumilang/vapor/actions/workflows/release.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/rizkyaryendigumilang/vapor/release.yml?style=for-the-badge&label=Multi-OS%20Build" alt="Multi-OS Build" />
  </a>
  <img src="https://img.shields.io/badge/Runtime-Rust%20%2B%20Tauri%20v2-orange?style=for-the-badge&logo=rust" alt="Rust + Tauri v2" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-107c10?style=for-the-badge" alt="Multi-OS" />
  <img src="https://img.shields.io/badge/License-MIT-6c757d?style=for-the-badge" alt="MIT License" />
</p>

> **Disclaimer:** Vapor Launcher adalah manajer library game lokal dan utilitas optimasi sistem (*launcher*). Repositori ini **tidak** menyediakan, menyimpan, maupun mendistribusikan file game berhak cipta, crack, atau emulator pihak ketiga apa pun.

---

## Tangkapan Layar

### Library & Hero Spotlight
![Vapor Launcher Library & Hero Spotlight](docs/screenshots/library-hero.png)

### Activity Hub & Poster Grid
![Vapor Launcher Activity & Poster Grid](docs/screenshots/activity-grid.jpg)

---

## Unduh Rilis Resmi (`v1.4.0`)

Unduh installer sesuai sistem operasi Anda di halaman **[GitHub Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest)**:

| Platform | Berkas Rilis | Mode | Keterangan |
| :--- | :--- | :--- | :--- |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-setup.exe` | Full Install | Installer native tanpa UAC Admin (`%LOCALAPPDATA%\VaporLauncher`) + shortcut Desktop & Start Menu |
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-portable.zip` | Portable | Ekstrak & jalankan dari folder/USB mana saja (`portable.flag` → simpan data di `./data/`) |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.deb` | Full Install | Paket Debian / Ubuntu / Linux Mint / Pop!_OS |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.tar.gz` | Portable / User Install | Universal tarball + `install.sh` untuk Arch / Fedora / SteamOS |
| **macOS Universal** | `vapor-launcher-v1.4.0-macos-universal.dmg` | Full Install | Binary Universal Apple Silicon (M1–M4) & Intel x64 |
| **Checksum** | `SHA256SUMS.txt` | Verifikasi | Hash SHA-256 untuk memvalidasi keaslian berkas |

---

## Fitur Utama

- **GPU & Hardware Acceleration Optimizer (`GPU Optimizer` / `>optimizer`):**
  - Menulis preferensi DirectX GPU per-executable (`UserGpuPreferences`: High-Performance dGPU) serta flag `AppCompatFlags\Layers` (*Disable Fullscreen Optimizations* & *High-DPI Aware*) — termasuk untuk binary `*-Win64-Shipping.exe` pada game Unreal Engine — lengkap dengan tombol **Reset**.
  - Mendeteksi engine & DLL grafis (`Unreal Engine`, `Unity`, `Godot`, `DXVK`, `Vulkan`, `DLSS`, `FSR`), mengatur resolusi timer `1ms` (`timeBeginPeriod(1)`), beralih ke skema daya *High Performance* saat bermain dan mengembalikannya saat keluar, serta memangkas working set RAM dan efek kompositing WebView Vapor selama game berjalan.
- **Backend Native Rust + Tauri v2 & Keamanan WebView:**
  - Seluruh operasi OS berjalan melalui command Rust tervalidasi tanpa eksekusi shell bebas, lengkap dengan CSP ketat (`default-src 'self'`), proteksi SSRF + batas stream cover cache (`https://`, maks 10 MB), batas baca metadata teks (`512 KB`), serta penulisan storage JSON ber-mutex dengan rollback `.bak`.
- **Auto-Copy Save Game & Snapshot Restore:**
  - Menyalin otomatis folder save game ke `Backups/<game_id>/AutoSaveCopy` (dengan 1 cadangan rotasi aman `AutoSaveCopy_prev`) setiap kali sesi game selesai (dapat diatur di **Settings → Backup & Sync**), serta mendukung **Saves & Snapshots** manual dan pemulihan 1 klik.
- **Pelacakan Child Process & Playtime Akurat:**
  - Jika game memakai launcher/stub `.exe` yang memanggil binary utama (misal Unreal Shipping `.exe`) lalu keluar, Vapor melacak child process atau binary aktif di folder instalasi agar timer bermain dan Session Tuning tetap sinkron.
- **Smart Directory Scanner & Metadata Cache:**
  - Membersihkan tag repack (`[FitGirl]`, `[DODI]`, `CODEX`, `RUNE`, `FLT`), menyaring biner pembantu (`unins000.exe`, `vcredist`, `dxsetup`), mencegah folder koleksi terindeks sebagai game hantu, membaca `steam_appid.txt`, dan menyimpan cache artwork offline di folder `covers/`.
- **Skema Ganda Full Install vs Portable:**
  - **Full Install:** Data disimpan di `%APPDATA%\VaporLauncher` (Windows), `~/.local/share/vapor-launcher` (Linux), atau `~/Library/Application Support/VaporLauncher` (macOS).
  - **Portable Mode:** Letakkan berkas `portable.flag` (atau `vapor.portable`) di sebelah executable agar seluruh data terisolasi di `./data/`.
- **Navigasi Keyboard, Gamepad, 31 Bahasa & Mode Guest (RBAC):**
  - Command Palette (`Ctrl+K`), tema Dark/Light + 4 aksen warna, dukungan **31 bahasa**, kontroler DS4Windows path editor + Web Gamepad API, serta mode `User Luar` (Guest) dengan kunci PIN Admin (default `1234`).

---

## Tutorial Instalasi & Pemakaian (Pengguna Akhir)

### 1. Pasang Aplikasi

#### Windows (Full Install — Direkomendasikan)
1. Unduh `vapor-launcher-v1.4.0-windows-x64-setup.exe` dari halaman [Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest).
2. Jalankan installer tersebut (berjalan di hak user biasa tanpa prompt UAC Administrator).
3. Buka **Vapor Launcher** dari Desktop atau Start Menu (`%LOCALAPPDATA%\VaporLauncher`, data di `%APPDATA%\VaporLauncher`).

#### Windows (Mode Portable)
1. Unduh dan ekstrak `vapor-launcher-v1.4.0-windows-x64-portable.zip` ke folder atau flashdisk pilihan Anda.
2. Jalankan `Vapor.exe`; keberadaan berkas `portable.flag` mengarahkan database, cache cover, dan backup save ke `./data/`.

#### Linux (Ubuntu / Debian / Mint / Pop!_OS)
```bash
sudo apt update
sudo apt install ./vapor-launcher-v1.4.0-linux-x64.deb
vapor-launcher
```

#### Linux (Arch / Fedora / SteamOS — Universal Tarball)
```bash
tar -xzf vapor-launcher-v1.4.0-linux-x64.tar.gz
cd vapor-launcher-v1.4.0-linux-x64
./install.sh
```

#### macOS (Apple Silicon M1–M4 & Intel)
1. Unduh dan buka `vapor-launcher-v1.4.0-macos-universal.dmg`.
2. Seret **Vapor Launcher** ke folder **Applications**.
3. Jika muncul peringatan *unidentified developer* (ad-hoc signing), jalankan sekali di Terminal:
```bash
xattr -cr "/Applications/Vapor Launcher.app"
```

### 2. Gunakan Launcher
1. **Pindai Folder Game:** Klik **+ Add Game** → pilih direktori library Anda (misal `D:\Games`). Vapor mendeteksi executable utama, `steam_appid.txt`, dan mengunduh artwork resmi otomatis.
2. **Optimalkan GPU & Performa Game:** Buka menu **GPU Optimizer** di sidebar kiri (atau ketik `>optimizer` di `Ctrl+K`) untuk memindai engine/DLL seluruh library dan menerapkan preferensi dGPU + FSO/DPI bypass secara massal, atau buka tab **Performance & Tuning** pada detail game.
3. **Cadangkan Save Game:** Buka tab **Saves & Snapshots** pada detail game → klik **Create Snapshot** atau **Restore**. Salinan otomatis saat keluar game (`AutoSaveCopy`) juga dapat diatur di **Settings → Backup & Sync**.
4. **Ekspor / Impor Library:** Buka **Settings → Backup & Sync** untuk mengekspor atau mengimpor cadangan JSON konfigurasi launcher.
5. **Kustomisasi Tema, Bahasa & Pintasan:** Tekan `Ctrl+,` untuk membuka **Settings**, atur bahasa (31 bahasa), mode Dark/Light (`Ctrl+D`), path DS4Windows, atau custom keybindings di tab **Shortcuts & Macros**.

### 3. Pintasan Keyboard & Gamepad

| Pintasan (Default) | Fungsi |
| :--- | :--- |
| `Ctrl + K` / `Alt + Space` | Buka Wox Command Palette (`>optimizer`, `>play`, `>saves`) |
| `Ctrl + F` / `/` | Fokus ke kolom pencarian Library |
| `Ctrl + B` | Ciutkan / bentangkan Sidebar kiri |
| `Ctrl + D` | Ganti Dark Mode / Light Mode |
| `Ctrl + ,` | Buka jendela Settings |
| `F5` / `Ctrl + R` | Pindai ulang seluruh folder library (Rescan) |
| `?` / `F1` | Buka tab Shortcuts di Settings |
| `Arrow Keys` / `D-Pad` | Navigasi grid poster 2D |
| `Esc` | Tutup dialog atau kembali ke Library |

---

## Panduan Developer & Otomatisasi Rilis (CI/CD)

### Prasyarat Lingkungan Lokal
- **Node.js `>= 20.0.0`** — cek dengan `node -v`
- **Rust stable toolchain + Cargo** — cek dengan `rustc --version` dan `cargo --version`
- **Windows:** **Microsoft Edge WebView2 Runtime** dan **Inno Setup 6** (opsional untuk `.iss`)
- **Linux (Debian/Ubuntu 24.04+):**
  ```bash
  sudo apt update
  sudo apt install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config
  ```
- **macOS:** Xcode Command Line Tools (`xcode-select --install`)

### Perintah Pengembangan & Pengujian
```bash
# Jalankan 126 unit & contract test JavaScript (24 suite)
npm test

# Jalankan 24 unit test Rust
npm run test:rust

# Jalankan aplikasi desktop native pada mode dev
npm start

# Bangun binary release teroptimasi
npm run build
```

### Struktur Direktori
```text
├── .github/
│   ├── ISSUE_TEMPLATE/             # Template Bug Report & Feature Request
│   ├── PULL_REQUEST_TEMPLATE.md    # Checklist Pull Request
│   ├── FUNDING.yml                 # Sponsor links
│   └── workflows/release.yml       # Pipeline CI/CD Multi-OS (Windows, Linux, macOS)
├── src-tauri/src/                  # Backend Rust + Tauri v2 (storage, scanner, launcher, metadata, performance)
├── resources/
│   ├── js/components/detail/       # Tab modular Detail View (tuning-tab, saves-tab)
│   ├── js/components/modals/       # Dialog modular (game-modals, settings-modal, account-modals)
│   ├── js/components/optimizer-view.js # Menu GPU & Hardware Optimizer
│   └── styles/                     # CSS modular (base-fluent, steam-detail, light-activity, motion-settings)
├── installer/                      # Script Inno Setup (.iss), Linux (.deb/.tar.gz) & macOS (.dmg)
├── scripts/release.mjs             # Otomatisasi SemVer bump + Git Tag + push
└── tests/                          # Suite unit & contract test JS
```

### Alur GitHub Releases Otomatis
Pipeline di [`.github/workflows/release.yml`](.github/workflows/release.yml) menjalankan test + build pada 3 OS (`build-windows`, `build-linux`, `build-macos`), lalu memublikasikan GitHub Release otomatis **ketika tag `v*` didorong atau dipicu manual (`workflow_dispatch`)**:

```bash
# Bump versi otomatis (sinkron 7 berkas), commit, buat tag vX.Y.Z, dan push ke GitHub Releases:
npm run release:patch   # v1.4.0 -> v1.4.1
npm run release:minor   # v1.4.0 -> v1.5.0
npm run release:major   # v1.4.0 -> v2.0.0
```

Push biasa ke branch `main` otomatis membangun & memverifikasi test seluruh platform di GitHub Actions tanpa menerbitkan rilis duplikat.

---

## Troubleshooting

| Gejala / Pesan Error | Penyebab | Solusi |
| :--- | :--- | :--- |
| **`Resource not accessible by integration` (HTTP 403) saat `Publish GitHub Release`** | Izin `GITHUB_TOKEN` di repository masih Read-only. | **Settings → Actions → General → Workflow permissions** → pilih **Read and write permissions** → **Save**. |
| **Library lama tidak muncul di mode Portable (atau sebaliknya)** | Portable membaca `./data/` (`portable.flag`), Full Install membaca AppData/XDG. | Salin isi `storage/`, `covers/`, dan `Backups/` ke lokasi aktif atau hapus `portable.flag`. |
| **macOS menolak membuka app (*"damaged / can't be opened"*)** | Ad-hoc signing tanpa Apple notarization. | Jalankan `xattr -cr "/Applications/Vapor Launcher.app"` sekali di Terminal macOS. |
| **Error compile Windows `windres: ... No such file or directory`** | Path workspace mengandung spasi (`Game Crack Launcer`). | Buat `.cargo/config.toml` lokal (git-ignored) dengan `target-dir` bebas spasi. |

---

## Dokumentasi Terkait & Lisensi

- [Changelog (CHANGELOG.md)](CHANGELOG.md)
- [Panduan Kontribusi (CONTRIBUTING.md)](CONTRIBUTING.md)
- [Kebijakan Keamanan (SECURITY.md)](SECURITY.md)
- Lisensi [MIT](LICENSE)
