# Design Spec: Steam Cover Experience & Detail Hub

- **Date:** 2026-11-28
- **Status:** Proposed (Approved in Brainstorming)
- **Author:** Antigravity AI & User
- **Topic:** Steam Cover Experience pada Pemilihan Folder dan Halaman Detail Game

---

## 1. Intent & The Why
Pengguna menginginkan pengalaman visual game yang otentik seperti Steam Client:
1. Saat memindai atau memilih direktori folder game (termasuk game bajakan/cracked), launcher langsung menampilkan poster cover resmi Steam (thumbnail 600×900) di samping nama game.
2. Saat game dibuka (masuk ke halaman detail), tampilan mengadopsi layout **Steam Desktop Classic (Dual Cover)**: poster vertikal 2:3 di sebelah kiri, *hero banner* sinematik di latar belakang, logo transparan, tombol **PLAY** hijau besar, serta status waktu bermain.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Live Folder Cover Preview:** Di halaman direktori (`directories view`), setiap game yang terdeteksi menampilkan thumbnail poster vertikal resmi dari Steam Cloudflare CDN atau cache lokal.
- **Steam Desktop Detail View:** Memperbarui `detail-view.js` dan CSS untuk mengimplementasikan:
  - Hero banner 16:9 di latar belakang dengan gradien overlay gelap (vignette).
  - Vertical cover capsule 2:3 di sisi kiri dengan bayangan Fluent 2 (`--shadow28`).
  - Logo transparan game mengambang di atas tombol aksi.
  - Tombol **PLAY** hijau besar khas Steam (`#47b23b` → `#3da032`) dengan indikator waktu bermain dan status proses.
  - Tombol sekunder: *Buka Folder* (`explorer.exe`), *Pengaturan Game*, dan *Favorit*.
- **Pembersihan Judul & Deteksi `steam_appid.txt`:** Memastikan game dari scene repack (FitGirl, DODI, RUNE, CODEX, Goldberg) terdeteksi cover-nya secara otomatis tanpa perlu intervensi manual.
- **Offline Resilience:** Menyimpan URL cover dan metadata di penyimpanan lokal (`localStorage`/file) sehingga tetap tampil saat tidak ada koneksi internet.

### Non-Goals
- Tidak membangun toko digital (Steam Store purchasing).
- Tidak mengunduh game installer baru dari internet (hanya meluncurkan game lokal).

### Anti-Goals
- Tidak membebani performa aplikasi dengan download aset berulang tanpa cache.
- Tidak merusak kompatibilitas token Fluent 2 yang telah diterapkan.

---

## 3. Approaches Considered

1. **Pendekatan 1 (Dipilih): Full Steam Cover Pipeline**
   - Mengintegrasikan pengambilan cover Steam CDN langsung ke dalam callback scan direktori.
   - Merombak halaman detail game menjadi arsitektur Dual Cover (Vertical Poster + Hero Banner + Logo + Steam Play Button).
   - *Alasan dipilih:* Memenuhi kedua kebutuhan pengguna secara utuh dan memberikan nuansa Steam paling otentik.

2. **Pendekatan 2: Minimalist Banner-Only Detail**
   - Hanya menampilkan hero banner tanpa poster vertikal di halaman detail.
   - *Alasan ditolak:* Kurang otentik dan tidak memenuhi ekspektasi pengguna yang menginginkan poster fisik di halaman detail.

---

## 4. Technical Architecture & Decisions

### 4.1 Pemilihan / Pemindaian Folder (`resources/js/main.js` & `resources/js/services/scanner.js`)
- Saat folder discan (`scanLibraryFolder`), jika game memiliki `appId` atau nama bersih yang cocok di Steam, sistem langsung mengisi `coverUrl` resmi (`https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/<appId>/library_600x900_2x.jpg`).
- Tampilan kartu folder pada tab Direktori diperkaya dengan thumbnail poster `44×66px`, nama game tebal, path eksekusi, serta badge `AppID` dan status verifikasi poster.

### 4.2 Halaman Detail Game (`resources/js/components/detail-view.js`)
- Menggantikan layout lama dengan struktur baru:
  ```html
  <div class="steam-detail-hero" style="background-image: url('bannerUrl');">
    <div class="steam-detail-overlay"></div>
    <div class="steam-detail-header-content">
      <div class="steam-cover-capsule">
        <img class="steam-poster-img" src="coverUrl" />
      </div>
      <div class="steam-header-info">
        <img class="steam-game-logo" src="logoUrl" />
        <div class="steam-meta-strip">
          <span>WAKTU BERMAIN: 14.2 jam</span> • <span>TERAKHIR DIMAINKAN: Hari Ini</span>
        </div>
        <div class="steam-actions-bar">
          <button class="steam-btn-play">▶ MAINKAN</button>
          <button class="steam-btn-secondary">⚙ Pengaturan</button>
          <button class="steam-btn-secondary">📁 Buka Folder</button>
        </div>
      </div>
    </div>
  </div>
  ```

### 4.3 Styling & Desain Token (`resources/styles/steam-theme.css`)
- Memanfaatkan token Fluent 2 yang sudah ada (`--colorNeutralBackground*`, `--colorBrand*`, `--shadow28`, `--borderRadiusLarge`).
- Menambahkan kelas styling khusus: `.steam-detail-hero`, `.steam-cover-capsule`, `.steam-btn-play`, dan responsive layout.

---

## 5. Verification Plan
1. **Unit Tests:** Jalankan `npm test` untuk memastikan 35 pengujian tetap lolos 100%.
2. **Scan Directory Test:** Verifikasi folder lokal dan sampel game mendapatkan cover resmi Steam saat discan.
3. **Detail View Test:** Klik game dari grid/shelf dan verifikasi tampilan dual cover, hero banner, logo, dan tombol play berjalan mulus.
4. **Smoke Test:** Jalankan `neu build --release` dan uji `Vapor.exe` di Windows.
