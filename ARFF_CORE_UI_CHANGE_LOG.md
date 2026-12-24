# ARFF_CORE_UI_CHANGE_LOG.md
## Log Perubahan Visual — Increment 1

| Tanggal | Increment | Status | Catatan Git |
| --- | --- | --- | --- |
| 24 Desember 2026 | Increment 1 — Design System & Branding | **COMPLETED** (menunggu persetujuan Project Owner untuk Increment 2) | Direktori `.git` tidak tersedia pada container; rollback dilakukan secara manual per berkas berdasarkan ringkasan di bawah |

---

## Daftar File yang Dimodifikasi

| No | File | Ringkasan Perubahan | Dampak Backend / DB / Keamanan |
| --- | --- | --- | --- |
| 1 | `index.html` | Menambah bobot font `Plus Jakarta Sans` `800`; menyelaraskan kelas `<body>` ke `bg-[#F5F7FA] text-[#101828]` | Tidak ada |
| 2 | `src/index.css` | Menambahkan token warna ARFF CORE di `@theme`, memperbarui base `html`, focus ring `#008B8B`, aturan `prefers-reduced-motion`, dan kelas `.arff-card` | Tidak ada |
| 3 | `src/components/AppShell.tsx` | Menerapkan Top Header Midnight Navy `#0B1F3A` (`92px` desktop) dengan wordmark **ARFF** putih / **CORE** turquoise, akronim, tagline, jam & tanggal aktual WIB (`Asia/Jakarta`), Notification Center (lazy-loaded dari API/Firebase eksisting, dibersihkan saat ganti akun/sesi), account dropdown (avatar inisial aktual, email, peran, bandara, `Pengaturan Sistem`, `Keluar`); sidebar putih (`252px`/`72px`) dengan collapse/expand, menu aktif Soft Turquoise `#E6F8F7` / ikon Deep Teal `#008B8B`, mobile drawer; breadcrumb kontekstual; footer minimalis tahun aktual | Tidak ada (seluruh route & filter RBAC `can(...)` tetap sama) |
| 4 | `src/components/StatusText.tsx` | Menambah tone opsional `'info'` (`#1D4ED8`) dan menyelaraskan warna semantik WCAG 2.2 AA (`#047857`, `#B45309`, `#B91C1C`, `#475467`) | Tidak ada |
| 5 | `src/components/EmptyState.tsx` | Penyelarasan border dashed `#CBD5E1`, radius `rounded-xl`, dan warna teks `#101828` / `#475467` | Tidak ada |
| 6 | `src/components/ErrorBanner.tsx` | Penyelarasan radius `rounded-xl`, ikon kritis `#DC2626`, tombol retry `rounded-lg` | Tidak ada |
| 7 | `src/components/ConfirmDialog.tsx` | Penyelarasan radius `rounded-2xl`, border `#E2E8F0`, tombol utama `#0B1F3A` hover `#164E78`, tombol bahaya `#DC2626` | Tidak ada |
| 8 | `src/components/LoadingSkeleton.tsx` | Penyelarasan radius `rounded-xl`, border `#E2E8F0`, header `#F5F7FA`, soft shadow | Tidak ada |
| 9 | `src/App.tsx` | Penyelarasan warna layar muat (`#F5F7FA`, `ARFF` `#0B1F3A`, `CORE` `#008B8B`, spinner `#008B8B`) | Tidak ada (routing & RBAC tidak diubah) |
| 10 | `src/pages/LoginPage.tsx` | Penyelarasan warna wordmark (`ARFF` putih / `CORE` `#00C8C8` pada hero gelap, `#0B1F3A`/`#008B8B` pada header mobile terang) dan tint overlay `#0B1F3A` | Tidak ada (autentikasi & Google SSO tidak diubah) |

## File Dokumentasi Baru
- `ARFF_CORE_DESIGN_SYSTEM.md`
- `ARFF_CORE_UI_CHANGE_LOG.md`

## File Terproteksi (Dipastikan TIDAK Diubah)
- `src/components/BrandMark.tsx` (logo resmi ARFF 100% utuh)
- `public/favicon.svg`
- `shared/rbac.ts`, `shared/types.ts`, `shared/knowledgeTypes.ts`
- `server/*` (seluruh backend, routes, middleware, security, store, services)
- `src/api/*`, `src/firebase/*`, `src/context/*`
- `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`
- `tests/*`, `.env`, `.env.example`, `metadata.json`, `vite.config.ts`, `package.json`

## Rencana Rollback Visual Increment 1
1. Kembalikan `index.html` body class ke `bg-slate-50 text-slate-900` dan hapus bobot `800`.
2. Kembalikan `src/index.css` ke konfigurasi `@theme` awal (hanya 3 font + `focus-visible` `#b91c1c`).
3. Kembalikan `src/components/AppShell.tsx` ke layout sidebar gelap `bg-slate-900` + top bar putih `h-16`.
4. Kembalikan warna/radius pada `StatusText.tsx`, `EmptyState.tsx`, `ErrorBanner.tsx`, `ConfirmDialog.tsx`, `LoadingSkeleton.tsx`, `App.tsx`, dan `LoginPage.tsx`.
5. Jalankan `npm run lint`, `npm run build`, dan `npm test` untuk memverifikasi kondisi semula.

---

## Log Perubahan Visual — Increment 2

| Tanggal | Increment | Status | Catatan Git |
| --- | --- | --- | --- |
| 24 Desember 2026 | Increment 2 — Dashboard Visual | **COMPLETED** (menunggu review preview hero & persetujuan Project Owner untuk Increment 3) | Direktori `.git` tidak tersedia pada container; rollback dilakukan secara manual per berkas berdasarkan ringkasan di bawah |

### Aset Visual Baru (Increment 2)
- `src/assets/images/arff_core_hero_landscape_1798102197335.jpg` — Foto landscape 16:9 ARFF Foam Tender merah di sisi kanan, menara pengawas & pesawat komersial di sisi kanan-tengah, area negatif gelap di sisi kiri untuk teks dasbor, nuansa golden hour Bandara Internasional Soekarno-Hatta, tanpa teks permanen, tanpa logo tiruan, dan tanpa watermark. Disalin otomatis ke `dist/src/assets/images/` oleh plugin Vite `copy-unbundled-src-assets`.
- Foto potret eksisting `src/assets/images/arff_cgk_station_hero_1797937528603.jpg` **tetap utuh dan tidak dihapus**.
- **Catatan**: Preview visual akhir hero pada browser live menunggu peninjauan Project Owner sebelum melangkah ke Increment 3.

### Daftar File yang Dibuat / Dimodifikasi (Increment 2)

| No | File | Jenis | Ringkasan Perubahan | Dampak Backend / DB / Keamanan |
| --- | --- | --- | --- | --- |
| 1 | `src/assets/images/arff_core_hero_landscape_1798102197335.jpg` | Baru | Aset landscape ARFF Foam Tender golden hour untuk Hero Banner dasbor | Tidak ada |
| 2 | `src/components/DashboardCharts.tsx` | Baru | Komponen visualisasi SVG murni & aksesibel: `DocumentStatusDonutChart` (Aktif/Terbit, Menunggu Validasi, Digantikan, Dicabut) dan `DocumentCategoryBarChart` (top 6 kategori regulasi aktual tanpa hitung ganda). Line chart historis ditangguhkan hingga endpoint agregasi historis tersedia | Tidak ada (tanpa dependensi baru) |
| 3 | `src/components/LoadingSkeleton.tsx` | Modifikasi | Menambah komponen ekspor `KpiGridSkeleton({ count = 5 })` untuk state loading grid KPI | Tidak ada |
| 4 | `src/pages/KnowledgePlatformPage.tsx` | Modifikasi | Mengekspor tipe `KnowledgeTabKey`, allowlist `VALID_KNOWLEDGE_TABS`, helper `resolveSafeTab()`, serta menerima prop opsional `initialTab` dan `initialSearchQuery` (diinisialisasi ke state `tab` dan `searchQ` tanpa memicu API ganda otomatis) | Tidak ada |
| 5 | `src/App.tsx` | Modifikasi | Menambah state `knowledgeInitialTab` & `knowledgeSearchQuery`, memperluas `navigate(nextRoute, options)` dengan pengecekan ketat `can('documents.read')`, dan meneruskan `key`, `initialTab`, serta `initialSearchQuery` ke `KnowledgePlatformPage` | Tidak ada (tidak menambah/mengubah route) |
| 6 | `src/pages/DashboardPage.tsx` | Modifikasi | Implementasi penuh Dashboard Visual ARFF CORE: Hero Banner landscape dengan CSS gradient scrim Midnight Navy & fallback CSS, Panel Pencarian Pengetahuan & pintasan cepat, 10 kartu KPI Tata Kelola Regulasi & Pengetahuan (2×5) dengan 5 state data jujur (`ready`, `unavailable`, `loading`, `error`, `unauthorized`; **tidak menampilkan nol palsu**), grafik donat & batang SVG murni, tabel Dokumen Terbaru (6 terbaru), antrean Memerlukan Tindak Lanjut aktual, linimasa vertikal Aktivitas Terbaru (gated `audit.read`), Akses Cepat sesuai RBAC, dan Ringkasan Fondasi Sistem (Stage 1). Panggilan API Stage 2 dibatasi ketat hanya saat `backendSessionReady === true && can('documents.read')` dan seluruh state dibersihkan saat ganti user/sesi | Tidak ada (tanpa endpoint baru, tanpa query Firestore langsung, tanpa data dummy) |

### File Terproteksi (Dipastikan TIDAK Diubah)
- `src/components/BrandMark.tsx` & `public/favicon.svg`
- `src/assets/images/arff_cgk_station_hero_1797937528603.jpg`
- `shared/*`, `server/*`, `src/api/*`, `src/firebase/*`, `src/context/*`
- `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`
- `tests/*`, `.env`, `.env.example`, `metadata.json`, `vite.config.ts`, `package.json`

### Rencana Rollback Visual Increment 2
1. Hapus `src/components/DashboardCharts.tsx` dan `src/assets/images/arff_core_hero_landscape_1798102197335.jpg`.
2. Hapus `KpiGridSkeleton` dari `src/components/LoadingSkeleton.tsx`.
3. Kembalikan `src/pages/KnowledgePlatformPage.tsx` (`tab` default `'dashboard'`, `searchQ` default `''`, tanpa prop opsional).
4. Kembalikan `src/App.tsx` ke `navigate(nextRoute)` tanpa state `knowledgeInitialTab` / `knowledgeSearchQuery`.
5. Kembalikan `src/pages/DashboardPage.tsx` ke versi Stage 1 sebelum Increment 2.
6. Jalankan `npm run lint`, `npm run build`, dan `npm test` untuk memverifikasi kondisi semula.

---

## Log Perubahan Visual — Increment 3

| Tanggal | Increment | Status | Catatan Git |
| --- | --- | --- | --- |
| 24 Desember 2026 | Increment 3 — Knowledge Experience | **COMPLETED** (menunggu persetujuan Project Owner untuk Increment 4) | Direktori `.git` tidak tersedia pada container; rollback dilakukan secara manual per berkas berdasarkan ringkasan di bawah |

### Daftar File yang Dimodifikasi (Increment 3)

| No | File | Ringkasan Perubahan | Dampak Backend / DB / Keamanan |
| --- | --- | --- | --- |
| 1 | `src/pages/knowledge/KnowledgeAssistantTab.tsx` | Penyelarasan penuh palet ARFF CORE (`#0B1F3A`, `#008B8B`, `#006B6B`, `#E6F8F7`, `#F5F7FA`, `#E2E8F0`), mengganti garis kiri tebal `border-l-4` dengan kartu tinted hairline 4-tier yang jelas & kontras AA (`KETENTUAN SUMBER` emerald, `ANALISIS AI` corporate blue, `REKOMENDASI` deep teal, `BELUM TERVERIFIKASI` amber) beserta ikon & legenda ringkas, sidebar riwayat aktif Soft Turquoise, kartu referensi & panel inspeksi sitasi, serta tombol umpan balik `rounded-lg` | Tidak ada (status `BLOCKED` penyedia AI, logika sitasi, dan API eksisting dipertahankan utuh) |
| 2 | `src/pages/knowledge/RegulatoryComparisonTab.tsx` | Penyelarasan palet ARFF CORE, penambahan lencana semantik jenis perubahan (`ADDED`, `MODIFIED`, `DELETED`, `RETAINED`, `RELOCATED`, `UNCLEAR`), indikator status `StatusText` pada tabel riwayat dan header matriks, strip ringkasan 6 angka (`tabular-nums`), dan penguatan tombol aksi tinjauan manusia | Tidak ada (disclaimer ketentuan peralihan, RBAC, dan API eksisting dipertahankan utuh) |
| 3 | `src/pages/KnowledgePlatformPage.tsx` | Penyelarasan header, tab aktif (`border-[#008B8B]`, teks `#0B1F3A`), 8 kartu KPI tab ringkasan, filter bar & tabel **Pustaka Regulasi**, **Manajemen SOP**, **Monitor Pemrosesan**, kartu hasil **Pencarian Cerdas** (pemisahan visual jelas antara Skor Relevansi dan Status Hukum), serta backdrop/radius/tombol pada modal Registrasi Regulasi, Buat SOP, dan drawer detail | Tidak ada (seluruh handler, validasi, Separation of Duties, dan RBAC dipertahankan utuh) |

### File Terproteksi (Dipastikan TIDAK Diubah)
- `src/components/BrandMark.tsx`, `public/favicon.svg`, kedua aset foto hero (`arff_core_hero_landscape_1798102197335.jpg` & `arff_cgk_station_hero_1797937528603.jpg`)
- `shared/*`, `server/*`, `src/api/*`, `src/firebase/*`, `src/context/*`
- `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`
- `tests/*`, `.env`, `.env.example`, `metadata.json`, `vite.config.ts`, `package.json`

### Rencana Rollback Visual Increment 3
1. Kembalikan gaya lama (`slate-*` / `red-700` / `border-l-4`) pada `KnowledgeAssistantTab.tsx`, `RegulatoryComparisonTab.tsx`, dan `KnowledgePlatformPage.tsx`.
2. Hapus helper visual `tierMeta`, `analysisStatusTone`, dan `changeTypeBadgeClass`.
3. Jalankan `npm run lint`, `npm run build`, dan `npm test` untuk memverifikasi kondisi semula.

---

## Log Verifikasi & Penutupan — Increment 4

| Tanggal | Increment | Status | Catatan Git |
| --- | --- | --- | --- |
| 24 Desember 2026 | Increment 4 — Responsive & Quality Assurance | **COMPLETED** (menunggu sign-off visual manual Project Owner) | Direktori `.git` tidak tersedia pada container |

### Dokumen Laporan QA Baru
- `ARFF_CORE_RESPONSIVE_TEST_REPORT.md`
- `ARFF_CORE_REGRESSION_TEST_REPORT.md`
- `ARFF_CORE_VISUAL_ACCEPTANCE_REPORT.md`

### Ringkasan Hasil Verifikasi Akhir
- `tsc --noEmit` (`lint_applet`): **PASS** (0 error)
- `vite build` (`compile_applet`): **PASS** (CSS `52K`, JS `1.2M`, aset hero tersalin ke `dist/src/assets/images/`)
- `npm test -- --test-reporter=spec`: **76/76 PASS** (`fail: 0`, `18542.56 ms`)
- Dependensi `package.json`: **0 tambahan** (`16` runtime, `9` dev)
- Tangkapan layar visual live desktop/tablet/mobile: **NOT TESTED** (alat browser tidak tersedia di lingkungan container)
- Seluruh perubahan kode pada Increment 4: **Tidak ada perubahan kode aplikasi** (hanya audit, verifikasi, dan dokumentasi QA)

---

## Log Perubahan Visual — Increment 5

| Tanggal | Increment | Status | Catatan Git |
| --- | --- | --- | --- |
| 24 Desember 2026 | Increment 5 — Final Visual Refinement | **COMPLETED** (menunggu Final Visual Sign-Off Project Owner) | Direktori `.git` tidak tersedia pada container; rollback manual per berkas |

### Ringkasan File yang Dimodifikasi (Increment 5)
1. `src/index.css` — kelas scrollbar tipis `.arff-sidebar-scroll`.
2. `src/pages/LoginPage.tsx` — hilangkan duplikasi identitas panel kiri, perbarui narasi & label tombol, hapus istilah teknis internal dari UI.
3. `src/components/AppShell.tsx` — menu sidebar maks. 2 baris, tinggi otomatis, ikon rata atas, tooltip saat collapse, lebar `272px`, grup `Operasional & Perencanaan`, `.arff-sidebar-scroll`, `min-w-0` pada `<main>`.
4. `src/pages/DashboardPage.tsx` — kalibrasi responsif hero banner, placeholder pencarian compact `<640px`, perbaikan akar overflow mobile (`min-w-0`, `break-words`), pembersihan istilah `Stage 1/2`, `Cookie HttpOnly`, `Muat ulang metrik`.
5. `src/pages/KnowledgePlatformPage.tsx` — 8 kartu statistik berikon outline `lucide-react` tinggi seragam, rename `Tambah Regulasi` & `Basis Pengetahuan`, `Status Integrasi Layanan` (`Terhambat`), hapus `Tahap 2`/`Cookie HttpOnly`, tambah `flex-wrap`/`min-w-0`.
6. `src/pages/knowledge/KnowledgeAssistantTab.tsx` — `BLOCKED` → `Terhambat`, tambah `min-w-0` pada kolom grid.
7. `src/pages/OperationalModulePage.tsx` — `Status Ketersediaan Modul`, hapus referensi `ARFF-GOMS-SRS-FRS-001` & `Tahap 1`.
8. `src/pages/SystemSettingsPage.tsx` — label `Server Lokal`, hapus `ARFF-GOMS-SRS-FRS-001 Tahap 1`, tambah `min-w-0` pada grid.
9. `src/pages/UserManagementPage.tsx` — lunakkan penyebutan `Cloud Firestore` menjadi `sistem` pada notifikasi & teks peran.

### Verifikasi Akhir Increment 5
- `tsc --noEmit` (`lint_applet`): **PASS** (0 error)
- `vite build` (`compile_applet`): **PASS** (aset hero tersalin ke `dist/src/assets/images/`)
- `npm test -- --test-reporter=spec`: **76/76 PASS** (`fail: 0`, `18249.48 ms`)
- Tangkapan layar visual live `320px–1920px`: **NOT TESTED**
- Laporan lengkap: `ARFF_CORE_INCREMENT_5_VISUAL_REFINEMENT.md`
