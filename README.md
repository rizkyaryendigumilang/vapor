# Vapor Launcher

<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Vapor Launcher Icon" width="96" />
</p>

<p align="center">
  <strong>100% Native Rust + Tauri v2 Offline Desktop Game Launcher</strong><br/>
  Kelola koleksi game lokal, standalone, Steam, dan RecompLauncher dengan antarmuka Windows 11 Fluent — mendukung <strong>Windows, Linux, dan macOS</strong>.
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
| **Windows x64** | `vapor-launcher-v1.4.0-windows-x64-portable.zip` | Portable | Ekstrak & jalankan dari folder/USB mana saja (menyertakan `portable.flag` → simpan data di `./data/`) |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.deb` | Full Install | Paket Debian / Ubuntu / Linux Mint / Pop!_OS |
| **Linux x64** | `vapor-launcher-v1.4.0-linux-x64.tar.gz` | Portable / User Install | Universal tarball + `install.sh` untuk Arch / Fedora / SteamOS |
| **macOS Universal** | `vapor-launcher-v1.4.0-macos-universal.dmg` | Full Install | Binary Universal Apple Silicon (M1–M4) & Intel x64 |
| **Checksum** | `SHA256SUMS.txt` | Verifikasi | Hash SHA-256 untuk memvalidasi keaslian berkas |

---

## Fitur Utama

- **Backend Native Rust + Tauri v2 (Zero-Shell Security):** Menjalankan semua operasi OS (peluncuran game, scan direktori, dialog file, snapshot save, cache cover, update checker) lewat command Rust tervalidasi tanpa eksekusi shell bebas.
- **Skema Ganda Full Install vs Portable:**
  - **Full Install:** Menyimpan database, cache cover, dan snapshot save di `%APPDATA%\VaporLauncher` (Windows), `~/.local/share/vapor-launcher` (Linux), atau `~/Library/Application Support/VaporLauncher` (macOS).
  - **Portable Mode:** Letakkan berkas `portable.flag` (atau `vapor.portable`) di sebelah `Vapor.exe` agar seluruh data terisolasi di `./data/`.
- **Smart Directory Scanner:** Membersihkan tag repack (`[FitGirl]`, `[DODI]`, `CODEX`, `RUNE`, `FLT`), menyaring biner pembantu (`unins000.exe`, `vcredist`, `dxsetup`, `UnityCrashHandler`), membaca `steam_appid.txt`, dan mendukung judul **RecompLauncher** (Switch / N64 / konsol).
- **Offline Cover Disk Cache:** Menyimpan poster dan hero banner dari Steam CDN / Recomp di folder `covers/` agar cepat dibuka offline tanpa memenuhi `localStorage`.
- **Save Backup & Restore Nyata:** Menyalin folder save game beserta manifest JSON ke disk dan memulihkannya dalam satu klik.
- **System Tray & Playtime Tracker:** Menyembunyikan launcher ke System Tray saat game berjalan (`minimizeOnLaunch`) atau saat ditutup (`closeToTray` termasuk `Alt+F4`), lalu memulihkan jendela dan mencatat total waktu bermain ketika game berakhir.
- **In-App Update Checker:** Memeriksa rilis terbaru dari GitHub Releases (`rizkyaryendigumilang/vapor`) lewat **Settings → Updates**.
- **Navigasi Keyboard, Command Palette & Gamepad:** Pencarian cepat (`Ctrl+K`), kustomisasi shortcut di Settings, navigasi grid 2D dengan panah keyboard, dan dukungan Web Gamepad API (Xbox / DualSense / DualShock 4 / Switch Pro).
- **Tema & Mode Keamanan PIN (RBAC):** Mendukung Dark/Light Mode, 4 aksen warna, 28 bahasa, serta mode `User Luar` (Guest) dengan PIN Admin (default `1234`).

---

## Tutorial Instalasi & Pemakaian (Pengguna Akhir)

### 1. Pasang Aplikasi

#### Windows (Full Install — Direkomendasikan)
1. Unduh `vapor-launcher-v1.4.0-windows-x64-setup.exe` dari halaman [Releases](https://github.com/rizkyaryendigumilang/vapor/releases/latest).
2. Jalankan installer tersebut (berjalan di hak user biasa tanpa prompt UAC Administrator).
3. Buka **Vapor Launcher** dari Desktop atau Start Menu; installer menyimpan executable di `%LOCALAPPDATA%\VaporLauncher` dan data di `%APPDATA%\VaporLauncher`.

#### Windows (Mode Portable)
1. Unduh dan ekstrak `vapor-launcher-v1.4.0-windows-x64-portable.zip` ke folder atau flashdisk pilihan Anda.
2. Jalankan `Vapor.exe`; keberadaan berkas `portable.flag` mengarahkan database, cache cover, dan snapshot save ke `./data/`.
3. Hapus `portable.flag` jika Anda ingin beralih memakai lokasi data standar `%APPDATA%\VaporLauncher`.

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
3. Jika macOS menampilkan peringatan aplikasi *unidentified developer* (karena build memakai ad-hoc signing), jalankan sekali di Terminal:
```bash
xattr -cr "/Applications/Vapor Launcher.app"
```

#### Verifikasi Integritas Berkas (Opsional)
```powershell
# Windows (PowerShell)
Get-FileHash .\vapor-launcher-v1.4.0-windows-x64-setup.exe -Algorithm SHA256
```
```bash
# Linux / macOS
sha256sum -c SHA256SUMS.txt
```

### 2. Gunakan Launcher
1. **Pindai Folder Game:** Klik **+ Add Game** → pilih direktori library Anda (misal `D:\Games`). Vapor mendeteksi executable utama, `steam_appid.txt`, dan mengunduh artwork resmi otomatis.
2. **Ubah Poster / Cover:** Buka detail game → klik **Edit Artwork** → cari cover dari **Steam** / **Recomp**, atau pilih file gambar lokal (`.png`, `.jpg`, `.webp`, `.gif`).
3. **Cadangkan Save Game:** Buka tab **Save Backups** pada detail game → klik **Create Snapshot** untuk membuat salinan folder save ke disk, atau klik **Restore** untuk mengembalikan snapshot.
4. **Ekspor / Impor Library:** Buka **Settings → Backup** untuk mengekspor atau mengimpor berkas konfigurasi JSON (`games`, `settings`, `controllerProfiles`, dan `macroSchemes`).
5. **Kustomisasi Tema & Shortcut:** Tekan `Ctrl+,` untuk membuka **Settings**, ubah Dark/Light Mode (`Ctrl+D`), atur argumen launch global, atau sesuaikan pintasan di tab **Shortcuts**.

### 3. Pintasan Keyboard & Gamepad

| Pintasan (Default) | Fungsi |
| :--- | :--- |
| `Ctrl + K` / `Alt + Space` | Buka Wox Command Palette |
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
Pastikan seluruh alat berikut tersedia dan cek versinya di terminal sebelum membangun aplikasi dari source:

- **Node.js `>= 20.0.0`** — cek dengan `node -v`
- **Rust stable toolchain + Cargo** — cek dengan `rustc --version` dan `cargo --version`
- **Windows:** **Microsoft Edge WebView2 Runtime** (bawaan Windows 10/11 modern) dan **Inno Setup 6** (opsional, hanya untuk mengompilasi `.iss` ke `Setup.exe`)
- **Linux (Debian/Ubuntu 24.04+):**
  ```bash
  sudo apt update
  sudo apt install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config
  ```
- **macOS:** Xcode Command Line Tools — pasang dengan `xcode-select --install`

### Perintah Pengembangan & Pengujian
```bash
# Jalankan 112 unit test JavaScript
npm test

# Jalankan 12 unit test Rust
npm run test:rust

# Jalankan aplikasi desktop native pada mode dev
npm start

# Bangun binary release teroptimasi
npm run build
```

### Struktur Direktori
```text
├── .github/workflows/release.yml   # Pipeline CI/CD Multi-OS (Windows, Linux, macOS)
├── src-tauri/src/                  # Backend Rust + Tauri v2 (storage, scanner, launcher, metadata, performance)
├── resources/                      # Frontend Vanilla JS / HTML / CSS (Windows 11 Fluent)
├── installer/                      # Script Inno Setup (.iss), Linux (.deb/.tar.gz) & macOS (.dmg)
├── scripts/release.mjs             # Otomatisasi SemVer bump (5 berkas) + Git Tag + push
├── docs/screenshots/               # Screenshot antarmuka resmi
└── tests/                          # Suite unit test JS (Node.js built-in test runner)
```

### Alur GitHub Releases Otomatis
Setiap komit ke `main`, tag `v*`, atau eksekusi manual Actions menjalankan 4 job di [`.github/workflows/release.yml`](.github/workflows/release.yml):

```text
Push ke main / Tag v* / Run workflow
   ├──► build-windows  → Setup (.exe) + Portable (.zip + portable.flag)
   ├──► build-linux    → Debian (.deb) + Universal (.tar.gz) [ubuntu-24.04]
   ├──► build-macos    → Universal (.dmg arm64 + x64)
   └──► publish-release → SHA256SUMS.txt + Auto-Changelog + Link Unduhan Langsung
```

Gunakan salah satu dari 3 pemicu berikut:

1. **Terminal (Otomatis Bump Versi + Tag):**
   ```bash
   # Perbaikan bug (v1.4.0 -> v1.4.1)
   npm run release:patch

   # Fitur baru (v1.4.0 -> v1.5.0)
   npm run release:minor

   # Perubahan mayor (v1.4.0 -> v2.0.0)
   npm run release:major
   ```
   Script [`scripts/release.mjs`](scripts/release.mjs) menyinkronkan versi di `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `installer/vapor-setup.iss`, dan `resources/js/services/storage.js`, lalu melakukan commit, tag `vX.Y.Z`, dan `git push origin main --follow-tags`.
2. **Manual di GitHub Actions (Catatan Rilis Kustom):** Buka tab **Actions** → **Build & Release Desktop Apps (Windows, Linux, macOS)** → **Run workflow**, lalu isi *Tag Versi* dan *Catatan Kustom*.
3. **Otomatis saat `git push` ke `main`:** Push kode baru ke `main` otomatis membangun ulang ke-3 OS dan memperbarui aset rilis terbaru.

---

## Troubleshooting

| Gejala / Pesan Error | Penyebab | Solusi |
| :--- | :--- | :--- |
| **`Resource not accessible by integration` (HTTP 403) saat job `Publish GitHub Release`** | Izin `GITHUB_TOKEN` di repository masih Read-only. | Buka repository di GitHub → **Settings → Actions → General → Workflow permissions** → pilih **Read and write permissions** → klik **Save**, lalu jalankan ulang job. |
| **Library lama tidak muncul setelah memakai versi Portable (atau sebaliknya)** | Versi Portable membaca `./data/` karena ada `portable.flag`, sedangkan Full Install membaca `%APPDATA%\VaporLauncher`. | Salin isi `storage/`, `covers/`, dan `backups/` ke lokasi aktif, atau hapus `portable.flag` jika ingin menggunakan `%APPDATA%\VaporLauncher`. |
| **macOS menolak membuka app (*"Vapor Launcher is damaged / can't be opened"*)** | Binary macOS memakai ad-hoc code signing tanpa Apple Developer notarization. | Jalankan `xattr -cr "/Applications/Vapor Launcher.app"` sekali di Terminal macOS, lalu buka ulang aplikasi. |
| **Error compile Windows `windres: ... No such file or directory` karena spasi folder** | MinGW `windres` gagal memproses path target Cargo yang mengandung spasi (mis. `Game Crack Launcer`). | Buat berkas lokal `.cargo/config.toml` (sudah masuk `.gitignore`) berisi `target-dir = "C:/cache/vapor-launcher-target"` tanpa spasi. |
| **Error compile Linux `Package webkit2gtk-4.1 was not found`** | Paket development GTK/WebKitGTK belum terpasang di distro Linux. | Jalankan `sudo apt install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev pkg-config` (butuh Ubuntu 24.04+). |

---

## Lisensi

Proyek ini menggunakan lisensi [MIT](LICENSE).
