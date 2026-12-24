# ARFF_CORE_INCREMENT_5_VISUAL_REFINEMENT.md
## Laporan Penyempurnaan Visual Akhir — Increment 5

| Atribut | Nilai |
| --- | --- |
| Sistem | **ARFF CORE** — *COMMAND • OPERATIONS • RESPONSE • EMERGENCY* |
| Tagline | *Integrated Governance & Operational Management Platform* |
| Lokasi Pilot | Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| Tanggal | 24 Desember 2026 |
| Status Increment 5 | **COMPLETED — AWAITING FINAL VISUAL SIGN-OFF** |
| Status Deployment Produksi | **NOT AUTHORIZED** (dihentikan setelah Increment 5 sesuai arahan Project Owner) |

---

## 1. Ringkasan Temuan & Tindakan Perbaikan (7 Area)

### 1.1 Login Page Refinement (`src/pages/LoginPage.tsx`)
- **Temuan**: Pengulangan identitas `ARFF CORE` di bagian bawah panel kiri, tombol masuk memuat istilah teknis (`(Firebase)`), terdapat narasi teknis internal (`Firebase Authentication`, `Cloud Firestore`, `Firebase Storage`, `HttpOnly`, `Fondasi Tahap 1`, `ARFF-GOMS-SRS-FRS-001`), serta penjelasan perbedaan metode masuk belum berbahasa sederhana.
- **Perbaikan**:
  - Menghapus duplikasi lockup `ARFF CORE` di panel kiri; mempertahankan satu identitas utama proporsional di bagian atas beserta narasi yang diminta (`Pusat Tata Kelola Regulasi dan Pengetahuan ARFF` dan paragraf penjelas).
  - Mempertahankan foto Fire Station & kendaraan ARFF eksisting, overlay Midnight Navy, split screen layout, logo resmi ARFF (`BrandMark.tsx`), dan seluruh mekanisme autentikasi.
  - Memperbarui panel kanan: judul `Masuk ke Sistem`, deskripsi `Silakan masuk menggunakan akun yang telah terdaftar untuk mengakses layanan ARFF CORE.`, tombol `Masuk dengan Google` dan `Masuk dengan Email dan Kata Sandi`, serta penjelasan bahasa sederhana tentang perbedaan akses akun Google dan akun lokal.
  - Menghapus seluruh narasi teknis internal dari tampilan login (tidak menghapus dokumentasi teknis atau mengubah autentikasi).

### 1.2 Sidebar Navigation Refinement (`src/components/AppShell.tsx`, `src/index.css`)
- **Temuan**: Nama menu panjang berpotensi terpotong (`truncate`), jarak kelompok navigasi belum rapat, scrollbar bawaan kurang halus, dan label status modul menggunakan istilah `Rencana` / `Bangun`.
- **Perbaikan**:
  - Menghapus `truncate` pada label menu sidebar; mengizinkan maksimal **2 baris** (`line-clamp-2 leading-snug`) dengan tinggi otomatis dan alignment ikon rata atas (`items-start`, `mt-0.5`).
  - Mempertahankan tooltip `title={collapsed ? item.label : undefined}` saat sidebar diciutkan.
  - Menyesuaikan lebar sidebar desktop saat dibuka (`w-[252px]` → `w-[272px]`), merapikan jarak antarkelompok (`space-y-4`, `pt-3.5`), dan menerapkan scrollbar tipis halus `.arff-sidebar-scroll` (`6px`, `#CBD5E1`).
  - Memperbarui label status modul menjadi `Direncanakan` dan `Dalam Pengembangan` pada baris terpisah di bawah nama menu (`src/components/StatusText.tsx` & `src/components/AppShell.tsx`) serta mengubah judul grup `Operasional & Rencana` menjadi `Operasional & Perencanaan`.

### 1.3 Hero Banner Refinement (`src/pages/DashboardPage.tsx`)
- **Temuan**: Framing kendaraan ARFF Foam Tender dan kontras scrim di layar kecil perlu dikalibrasi agar teks selalu jelas terbaca tanpa mengganti aset gambar.
- **Perbaikan**:
  - Mempertahankan aset lokal eksisting `src/assets/images/arff_core_hero_landscape_1798102197335.jpg` (dan foto potret `arff_cgk_station_hero_1797937528603.jpg` tetap utuh).
  - Menyesuaikan tinggi desktop ke `lg:h-[252px] xl:h-[268px]`.
  - Mengkalibrasi `object-position` responsif: `object-[82%_55%] sm:object-[76%_50%] lg:object-[68%_48%] xl:object-[center_46%]`.
  - Memperkuat gradient scrim pada layar mobile (`from-[#0B1F3A]/95 via-[#0B1F3A]/80 to-[#0B1F3A]/35 sm:via-[#0B1F3A]/72 sm:to-[#0B1F3A]/15`).
  - Menambahkan `break-words` dan penyesuaian tracking mobile (`tracking-[0.1em] sm:tracking-[0.14em]`) pada eyebrow bandara.

### 1.4 Regulatory Dashboard Summary Cards (`src/pages/KnowledgePlatformPage.tsx`)
- **Temuan**: 8 kartu ringkasan pada Tab `Dasbor Regulasi` belum memiliki ikon semantik di dalam wadah lembut, serta masih menggunakan garis tipis aksen dan label `Potongan KB Aktif`.
- **Perbaikan**:
  - Menambahkan ikon outline `lucide-react` (`20px` di dalam wadah `42×42px` `rounded-xl` berlatar lembut) dengan tinggi kartu seragam (`flex h-full flex-col justify-between`) pada grid `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`:
    1. `Total Regulasi` — `Files` (`#0B1F3A` / `#EEF2F6`)
    2. `Menunggu Validasi` — `Clock` (`#D97706` / `#FFFBEB`)
    3. `Regulasi Aktif` — `FileCheck` (`#059669` / `#ECFDF5`)
    4. `Digantikan atau Dicabut` — `FileX` (`#DC2626` / `#FEF2F2`)
    5. `SOP Dalam Tinjauan` — `ClipboardList` (`#2563EB` / `#EFF6FF`)
    6. `SOP Menunggu Persetujuan` — `ClipboardCheck` (`#D97706` / `#FFFBEB`)
    7. `SOP Terbit` — `BookOpen` (`#059669` / `#ECFDF5`)
    8. `Basis Pengetahuan` — `Database` (`#008B8B` / `#E6F8F7`), subtitle `Segmen basis pengetahuan aktif`
  - Tidak ada data simulasi atau perubahan sumber API.

### 1.5 Penyempurnaan Bahasa UI (Bahasa Indonesia Non-Teknis)
| Sebelum | Sesudah | Lokasi |
| --- | --- | --- |
| `Masuk dengan Google (Firebase)` | `Masuk dengan Google` | `LoginPage.tsx` |
| `Akun server lokal` | `Akun lokal` | `LoginPage.tsx` |
| `Rencana` / `Bangun` | `Direncanakan` / `Dalam Pengembangan` | `StatusText.tsx`, `AppShell.tsx` |
| `Operasional & Rencana` | `Operasional & Perencanaan` | `AppShell.tsx` |
| `Muat ulang metrik` | `Perbarui Data` | `DashboardPage.tsx` |
| `Sesi backend Stage 2 belum aktif...` | `Sesi layanan belum aktif...` | `DashboardPage.tsx` |
| `Dokumen Stage 1` | `Dokumen Arsip` | `DashboardPage.tsx` |
| `Ringkasan Fondasi Sistem (Stage 1)` | `Ringkasan Layanan Sistem` | `DashboardPage.tsx` |
| `Firebase (Firestore & Storage)` / `Server Lokal (Cookie HttpOnly)` | `Penyimpanan Terintegrasi` / `Server Lokal` | `DashboardPage.tsx`, `SystemSettingsPage.tsx` |
| `Regulasi & Pustaka Pengetahuan (Tahap 2)` | `Regulasi & Pustaka Pengetahuan` | `KnowledgePlatformPage.tsx` |
| `Sesi Backend Terpadu (Cookie HttpOnly) Belum Siap` | `Sesi Layanan Belum Siap` | `KnowledgePlatformPage.tsx` |
| `Daftar Regulasi` | `Tambah Regulasi` | `KnowledgePlatformPage.tsx` |
| `Potongan KB Aktif` | `Basis Pengetahuan` (`Segmen basis pengetahuan aktif`) | `KnowledgePlatformPage.tsx` |
| `Kesiapan Integrasi Eksternal (Status Faktual)` | `Status Integrasi Layanan` | `KnowledgePlatformPage.tsx` |
| `BLOCKED — ...` | `Terhambat — ...` | `KnowledgePlatformPage.tsx`, `KnowledgeAssistantTab.tsx` |
| `Aktivasi Firebase Storage Rules` | `Pengaturan Akses Penyimpanan Berkas` | `KnowledgePlatformPage.tsx` |
| `Status Implementasi Tahap 1` / `ARFF-GOMS-SRS-FRS-001` | `Status Ketersediaan Modul` / narasi tata kelola umum | `OperationalModulePage.tsx` |
| `ARFF-GOMS-SRS-FRS-001 Tahap 1` | `ARFF CORE` | `SystemSettingsPage.tsx` |
| `Cloud Firestore` (toast & teks peran) | `sistem` | `UserManagementPage.tsx` |

> **Catatan Kejujuran**: Header teknis internal (`X-Requested-With: ARFF-GOMS-Web`), identifier enum/database, audit trail, instruksi admin `storage.rules` di `SystemSettingsPage.tsx`, dan label input `UID Firebase Authentication` pada form pendaftaran admin di `UserManagementPage.tsx` **dipertahankan utuh** agar fungsi administratif dan keamanan tidak terganggu.

### 1.6 Perbaikan Akar Penyebab Overflow Horizontal Mobile
- **Akar Masalah yang Ditemukan**:
  1. Anak grid `lg:col-span-7` dan `lg:col-span-5` di `DashboardPage.tsx`, `KnowledgeAssistantTab.tsx`, dan `SystemSettingsPage.tsx` tidak memiliki `min-w-0`, sehingga default CSS Grid `min-width: auto` membiarkan tabel `min-w-[680px]` dan teks panjang `font-mono` melebar melampaui `100vw` di layar 320–430px.
  2. Elemen `<main>` di `AppShell.tsx` dan wrapper flex input pencarian di `DashboardPage.tsx` belum memiliki `min-w-0`.
  3. Linimasa vertikal audit di `DashboardPage.tsx` belum memiliki `break-words` / `break-all` untuk `ev.action`, `ev.actorEmail`, dan `ev.resourceId`.
  4. Baris status integrasi dan kartu pemicu pemrosesan di `KnowledgePlatformPage.tsx` belum menggunakan `flex-wrap`.
  5. Placeholder input pencarian dasbor terlalu panjang pada layar `<640px`.
- **Perbaikan**:
  - Menambahkan `min-w-0` pada `<main>`, root wrapper halaman, seluruh sel grid (`lg:col-span-*`, `dl` summary cells, `KpiCard`), dan input wrapper pencarian.
  - Menambahkan `break-words` / `break-all sm:break-normal` pada linimasa aktivitas, eyebrow hero, metadata hasil pencarian, dan nilai `airportScope`.
  - Menyesuaikan offset garis vertikal timeline mobile (`before:left-[56px] sm:before:left-[62px]`, `gap-3 sm:gap-4`, `w-11 sm:w-12`).
  - Menambahkan `flex-wrap gap-2` pada baris `Status Integrasi Layanan` dan kartu `Picu Pemrosesan Dokumen`.
  - Menambahkan placeholder pencarian responsif via `window.matchMedia('(max-width: 639px)')`: `'Cari regulasi, SOP, atau dokumen...'` pada mobile, placeholder lengkap pada desktop.

### 1.7 Konsistensi Branding **ARFF CORE**
| Titik Sentuh | Status |
| --- | --- |
| `<title>` & meta OpenGraph (`index.html`) | **ARFF CORE — PT Angkasa Pura Indonesia** |
| Favicon & Apple Touch Icon (`public/favicon.svg`) | Ikon resmi ARFF utuh |
| Loading screen (`src/App.tsx`) | **ARFF CORE** + akronim + tagline |
| Login page (`src/pages/LoginPage.tsx`) | 1 lockup proporsional **ARFF CORE** + akronim + tagline |
| Top Header (`src/components/AppShell.tsx`) | **ARFF CORE** + akronim + tagline |
| Dashboard Hero (`src/pages/DashboardPage.tsx`) | Konsisten **ARFF CORE** |
| Profil sistem (`src/pages/SystemSettingsPage.tsx`) | Menggunakan `config.pilotAirport.systemName` + akronim + tagline |
| Logo resmi (`src/components/BrandMark.tsx`) | **TIDAK DIUBAH** |
| `metadata.json` | **Dilaporkan terpisah — TIDAK diubah** (`"name": "ARFF-GOMS CGK"`, deskripsi memuat `"Stage 1: System Foundation & Security."`) |

---

## 2. Daftar File yang Dimodifikasi (Increment 5)

| No | File | Ringkasan Perubahan | Dampak Backend / DB / Auth / RBAC |
| --- | --- | --- | --- |
| 1 | `src/index.css` | Menambah kelas `.arff-sidebar-scroll` (scrollbar tipis `#CBD5E1`) | Tidak ada |
| 2 | `src/pages/LoginPage.tsx` | Menghapus duplikasi identitas panel kiri, menyempurnakan narasi & label tombol, menghapus istilah teknis internal dari UI | Tidak ada |
| 3 | `src/components/AppShell.tsx` | Menu sidebar maks. 2 baris, tinggi otomatis, ikon rata atas, tooltip saat collapse, lebar `272px`, jarak grup rapi, label `Operasional & Perencanaan`, `min-w-0` pada `<main>`, `.arff-sidebar-scroll` | Tidak ada |
| 4 | `src/pages/DashboardPage.tsx` | Hero `object-position` & scrim responsif, placeholder pencarian compact `<640px`, perbaikan `min-w-0` & `break-words`, penyempurnaan bahasa UI tanpa label `Stage 1/2` / `Cookie HttpOnly` / `Muat ulang metrik` | Tidak ada |
| 5 | `src/pages/KnowledgePlatformPage.tsx` | Ikon outline `lucide-react` pada 8 kartu statistik tinggi seragam, label `Tambah Regulasi` & `Basis Pengetahuan`, `Status Integrasi Layanan` (`Terhambat`), hapus `Tahap 2`/`Cookie HttpOnly`, `flex-wrap` & `min-w-0` | Tidak ada |
| 6 | `src/pages/knowledge/KnowledgeAssistantTab.tsx` | `Status Penyedia AI: Terhambat — Menunggu Persetujuan Pemilik Sistem`, `min-w-0` pada `<aside>` & area utama | Tidak ada |
| 7 | `src/pages/OperationalModulePage.tsx` | `Status Ketersediaan Modul`, hapus referensi `ARFF-GOMS-SRS-FRS-001` & `Tahap 1` dari copy pengguna | Tidak ada |
| 8 | `src/pages/SystemSettingsPage.tsx` | Label `Server Lokal`, hapus `ARFF-GOMS-SRS-FRS-001 Tahap 1` pada deskripsi matriks RBAC, `min-w-0` pada grid | Tidak ada |
| 9 | `src/pages/UserManagementPage.tsx` | Melunakkan penyebutan `Cloud Firestore` menjadi `sistem` pada notifikasi & deskripsi penetapan peran | Tidak ada |

---

## 3. Hasil Verifikasi Teknis & Static Audit

| Pemeriksaan | Perintah / Metode | Hasil |
| --- | --- | --- |
| TypeScript check | `lint_applet` (`tsc --noEmit`) | **PASS** (0 error) |
| Production build | `compile_applet` (`vite build`) | **PASS** (`Build succeeded - the applet is compiled`) |
| Aset hero di hasil build | `ls -la dist/src/assets/images/` | **PASS** (`arff_core_hero_landscape_1798102197335.jpg` `674 KB` & `arff_cgk_station_hero_1797937528603.jpg` `789 KB`) |
| Regression test suite | `npm test -- --test-reporter=spec` | **PASS — 76/76 PASS, 0 fail** (`18249.48 ms`; baseline 76 terjaga) |
| Static grep teks internal di UI | `grep` `src/pages src/components index.html` | **PASS** (0 kecocokan user-facing; tersisa 4 komentar kode internal di `DashboardPage.tsx`) |
| Dependensi baru | `package.json` | **0 tambahan** (tidak diubah) |

---

## 4. Matriks Verifikasi Responsif (Status Jujur)

| Lebar Viewport | Pemeriksaan Statis Kode (`min-w-0`, wrap, scrim, grid) | Pengujian Screenshot Browser Live |
| --- | --- | --- |
| `320px` | PASS (grid 1 kolom kartu, `min-w-0`, `flex-wrap`, `break-words`, placeholder compact) | **NOT TESTED** |
| `360px` | PASS | **NOT TESTED** |
| `390px` | PASS | **NOT TESTED** |
| `430px` | PASS | **NOT TESTED** |
| `768px` | PASS (grid 2 kolom kartu, sidebar drawer, scrim sedang) | **NOT TESTED** |
| `1024px` | PASS (sidebar `272px` / collapsed `72px`, grid 12 kolom desktop) | **NOT TESTED** |
| `1366px` | PASS (hero `252px`, framing `68%_48%`) | **NOT TESTED** |
| `1920px` | PASS (hero `268px`, framing `center_46%`) | **NOT TESTED** |

> Lingkungan container tidak menyediakan alat browser headless sehingga tangkapan layar aktual pada tiap ukuran layar **tidak diklaim PASS** dan menunggu pemeriksaan langsung Project Owner melalui Preview.

---

## 5. Known Issues & Outstanding Items (Di Luar Ruang Lingkup Increment 5)

1. **`metadata.json` masih memuat `"name": "ARFF-GOMS CGK"`** dan deskripsi `"Stage 1: System Foundation & Security."` — sengaja **tidak diubah** sesuai batasan; dilaporkan untuk keputusan terpisah Project Owner.
2. **Routing eksisting (`/roles` & `settings.read`)** — temuan read-only sebelumnya tetap dicatat dan tidak diubah karena larangan mengubah routing/RBAC pada Increment 5:
   - Tautan cepat `/roles` di `DashboardPage.tsx` belum memiliki route terpisah di `src/App.tsx` (matriks RBAC berada di `/settings`).
   - Kartu akses cepat `settings` di `DashboardPage.tsx` selalu tampil (`allowed: true`), sedangkan `src/App.tsx` membatasi `/settings` dengan `can('settings.read')`.
   - Tidak ada halaman terpisah `/approvals` atau `/profile` (persetujuan berada di `/documents` dan tab SOP; profil berada pada dropdown akun).
3. **Direktori `.git` tidak tersedia** pada container sehingga rollback dilakukan manual per file.
4. **Verifikasi visual live** pada 8 lebar layar (`320px–1920px`) berstatus **NOT TESTED** dan menunggu konfirmasi Project Owner.

---

## 6. Rencana Rollback Increment 5

1. Kembalikan 9 berkas UI pada tabel Bagian 2 ke versi sebelum Increment 5 (rincian tersedia pada `ARFF_CORE_UI_CHANGE_LOG.md`).
2. Tidak ada migrasi database, perubahan backend, perubahan Firestore/Storage Rules, maupun perubahan dependensi yang perlu dibatalkan.
3. Jalankan `tsc --noEmit`, `npm run build`, dan `npm test` setelah rollback untuk memastikan baseline `76/76 PASS` tetap utuh.
