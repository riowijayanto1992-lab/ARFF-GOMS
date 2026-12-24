# ARFF_CORE_UI_VISUAL_AUDIT.md
## Audit Antarmuka Eksisting — Increment 0 (Phase Zero)

| Atribut | Nilai Faktual |
| --- | --- |
| **Aplikasi** | ARFF CORE (*COMMAND • OPERATIONS • RESPONSE • EMERGENCY*) |
| **Organisasi / Lokasi** | PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| **Dokumen Referensi** | `ARFF-GOMS-SRS-FRS-002` Version 1.0 & `ARFF-GOMS-SRS-FRS-001` Version 1.0 |
| **Tahap Saat Ini** | Increment 0 — UI Audit (**COMPLETED**; menunggu persetujuan Project Owner untuk Increment 1) |
| **Perubahan Source Code** | **TIDAK ADA (0 file source code dimodifikasi)** |
| **Tanggal Audit** | 24 Desember 2026 |
| **Status Repository Git** | Direktori `.git` tidak tersedia pada container saat ini (baseline diverifikasi langsung dari berkas workspace aktif) |

---

## 1. Identitas Repository & Teknologi Eksisting

- **Package**: `react-example` v`0.0.0` (`type: "module"`, React modular monolith).
- **Entry Point & Server**: `server.ts` (Express 4.21.2 dengan `vite.middlewares` pada mode dev), `index.html`, `src/main.tsx`.
- **Frontend Stack**: React `19.0.1`, React DOM `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`).
- **Icon Library**: `lucide-react` `0.546.0` (sudah terinstal dan digunakan konsisten).
- **Chart Library**: **Tidak tersedia** (`recharts`, `chart.js`, `echarts`, `d3`, dsb. tidak ada di `package.json`).
- **Auth & Persistence**: Firebase `13.5.1` (Auth + Firestore + Storage), Firebase Admin `14.7.0`, cookie sesi `HttpOnly`, CSRF header `X-Requested-With: ARFF-GOMS-Web`.
- **Database Firestore**: `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`.
- **Catatan `metadata.json`**: Masih menyimpan nama lama `"ARFF-GOMS CGK"` untuk menjaga stabilitas identitas aplikasi platform (tidak diubah tanpa persetujuan). `index.html` dan `public/favicon.svg` sudah menggunakan identitas **ARFF CORE**.

---

## 2. Struktur Frontend Aktual

### Konfigurasi & Global
- `index.html` — memuat Google Fonts (`Plus Jakarta Sans:wght@500;600;700`, `Public Sans:wght@400;500;600`, `IBM Plex Mono:wght@400;500;600`), favicon `/favicon.svg`, dan metadata OpenGraph ARFF CORE.
- `src/index.css` — Tailwind CSS v4 (`@import "tailwindcss";`), token `--font-display`, `--font-sans`, `--font-mono`, warna dasar slate, dan focus ring `#b91c1c`.
- `src/main.tsx` & `src/App.tsx` — routing berbasis state internal (`useState('/dashboard')`) tanpa react-router, plus layar muat berbranding ARFF CORE.
- `vite.config.ts` — memiliki plugin `copy-unbundled-src-assets` yang menyalin `src/assets/` ke `dist/src/assets/`.

### Komponen Reusable (`src/components/`) — 8 Berkas
| Komponen | Peran Eksisting | Dapat Digunakan Kembali |
| --- | --- | --- |
| `AppShell.tsx` | Layout sidebar (`w-68`, dark slate-900) + top header putih (`h-16`) + mobile drawer | Ya — sasaran utama pembaruan visual Header Midnight Navy, Sidebar putih + collapse/expand, Footer |
| `BrandMark.tsx` | SVG resmi logo ARFF (`viewBox="0 0 36 36"`, `#B91C1C`, perisai & api putih) | Ya — **WAJIB dipertahankan utuh 100%** |
| `ConfirmDialog.tsx` | Modal konfirmasi aksesibel (`role="dialog"`, `aria-modal`) | Ya |
| `EmptyState.tsx` | Placeholder state kosong profesional | Ya |
| `ErrorBanner.tsx` | Alert kesalahan (`role="alert"`) dengan tombol `Coba Lagi` | Ya |
| `ErrorBoundary.tsx` | Penangkap error React tingkat aplikasi | Ya |
| `LoadingSkeleton.tsx` | `TableSkeleton` dengan animasi `animate-pulse` | Ya (perlu dilengkapi varian kartu KPI pada Increment 2) |
| `StatusText.tsx` | Label status semantik tanpa kapsul + helper label Bahasa Indonesia | Ya (dapat diperluas token warna badge status sesuai Section 12) |

### Halaman (`src/pages/`) — 9 Berkas + 2 Tab Knowledge
- `LoginPage.tsx` — halaman login split-screen dengan hero foto ARFF, Google SSO, dan form lokal.
- `DashboardPage.tsx` — dasbor utama saat ini (identitas ARFF CORE, 4 KPI Stage 1, tabel modul, notifikasi sistem, tabel 8 entri audit terbaru).
- `KnowledgePlatformPage.tsx` — platform Stage 2 (7 tab: Dasbor Regulasi, Pustaka Regulasi, Manajemen SOP, Monitor Pemrosesan, Asisten Pengetahuan, Perbandingan Regulasi, Pencarian Cerdas).
- `knowledge/KnowledgeAssistantTab.tsx` — UI tanya-jawab deterministik berbasis sitasi terverifikasi (pemisahan visual 4 tier: `KETENTUAN_SUMBER`, `ANALISIS_AI`, `REKOMENDASI`, `BELUM_TERVERIFIKASI`).
- `knowledge/RegulatoryComparisonTab.tsx` — perbandingan versi/dokumen regulasi dengan disclaimer ketentuan peralihan dan alur tinjauan manusia.
- `DocumentManagementPage.tsx` — manajemen dokumen Stage 1 (multi-versi, permintaan & persetujuan hapus).
- `ExerciseManagementPage.tsx` — manajemen latihan darurat AEP, jadwal PKP-PK, kehadiran personel.
- `UserManagementPage.tsx` — direktori pengguna, allowlist, penetapan peran, status akun.
- `AuditTrailPage.tsx` — jejak audit permanen, filter lengkap, inspeksi snapshot, ekspor CSV.
- `SystemSettingsPage.tsx` — profil sistem/CGK, kebijakan unggah/sesi, matriks RBAC `10 role × 18 permission`.
- `OperationalModulePage.tsx` — halaman placeholder jujur untuk modul `Planned` / `In Development`.

### Context, API, & Utilitas
- `src/context/AuthContext.tsx` — dual-mode (`firebase` & `server-cookie`), `backendSessionReady`, `syncBackendSession()`, helper `can(permission)`.
- `src/context/ToastContext.tsx` — notifikasi toast.
- `src/api/client.ts` — klien API Stage 1 (`/api/auth/*`, `/api/system/*`, `/api/users/*`, `/api/documents/*`, `/api/audit/*`, `/api/exercises/*`).
- `src/api/knowledgeClient.ts` — klien API Stage 2 (`/api/knowledge/*`, `/api/regulatory/*`, `/api/sop/*`).
- `src/firebase/config.ts` & `src/firebase/dataService.ts` — integrasi Firebase Auth/Firestore/Storage untuk mode Firebase.
- `src/utils/format.ts` — `formatDateTime`, `formatBytes`, `triggerBlobDownload`.

---

## 3. Kondisi Visual Dashboard Saat Ini vs. Target Desain

| Aspek | Kondisi Saat Ini | Target Master Prompt |
| --- | --- | --- |
| **Header** | Top bar putih `h-16`, breadcrumb `ARFF CORE · CGK / {pageTitle}`, nama/peran, tombol `Keluar` | Horizontal **Midnight Navy `#0B1F3A`**, tinggi `88–104 px`, kiri: logo resmi ARFF + **ARFF** (putih) **CORE** (turquoise `#00C8C8`) + akronim + tagline; kanan: tanggal & jam aktual **WIB (`Asia/Jakarta`)**, Notification Center (data aktual), avatar/nama/peran, dropdown akun |
| **Sidebar** | Gelap `bg-slate-900`, lebar tetap `w-68` (272 px), tanpa collapse/expand | Putih `#FFFFFF`, lebar `240–260 px`, **collapse/expand**, menu aktif `Soft Turquoise #E6F8F7` dengan ikon `Deep Teal #008B8B`, divider kelompok, mobile drawer |
| **Palet Warna** | Slate + merah `#B91C1C` | Midnight Navy `#0B1F3A`, Deep Navy `#102A43`, Corporate Blue `#164E78`, Turquoise `#00C8C8`, Deep Teal `#008B8B`, Soft Turquoise `#E6F8F7`, Main BG `#F5F7FA`, Border `#E2E8F0` |
| **Hero Banner** | Tidak ada; hanya kartu putih polos dengan identitas + ringkasan | Banner horizontal `200–240 px`, radius `16 px`, foto ARFF + menara + pesawat, dark navy gradient kiri-ke-kanan, `Selamat Datang, [Nama Pengguna]`, `Pusat Tata Kelola Regulasi dan Pengetahuan ARFF`, tanggal aktual |
| **Summary Cards** | 4 KPI Stage 1 (Pengguna, Dokumen, Audit, Bandara CGK) | 10 indikator tata kelola regulasi & pengetahuan (2 baris × 5 kartu) **hanya dari data aktual** + pembedaan 5 status data (nilai 0, belum tersedia, memuat, gagal, tanpa akses) |
| **Analytics/Charts** | Belum ada | Donut Status Dokumen & Horizontal Bar Distribusi (tanpa dependency baru via SVG bersih bila disetujui); Line Chart ditunda karena endpoint time-series belum tersedia |
| **Monitoring & Aktivitas** | Tabel Modul Operasional + Notifikasi + tabel 8 Audit Terbaru | 2 kolom: Dokumen Terbaru + Memerlukan Tindak Lanjut; Aktivitas Terbaru bergaya **vertical timeline** dari `recentAudit` aktual |
| **Footer** | Belum ada footer utama di dalam `AppShell` | Footer minimalis `ARFF CORE`, `Integrated Governance & Operational Management Platform`, PT Angkasa Pura Indonesia, `© 2026 PT Angkasa Pura Indonesia` (tanpa versi fiktif) |
| **Tipografi** | `Plus Jakarta Sans` (500, 600, 700), `Public Sans`, `IBM Plex Mono` | Prioritaskan `Plus Jakarta Sans` (+ opsi weight `800`), radius `12–16 px`, focus state WCAG 2.2 AA (`#008B8B` / `#164E78`) |

---

## 4. Ketersediaan Aset Visual

| Aset | Lokasi | Spesifikasi Aktual | Catatan Audit |
| --- | --- | --- | --- |
| Logo resmi ARFF | `src/components/BrandMark.tsx` | SVG `36×36`, `#B91C1C`, perisai & api putih | **TERSEDIA — wajib dipertahankan 100% utuh** |
| Favicon | `public/favicon.svg` (`dist/favicon.svg`) | SVG 411 byte (salinan persis `BrandMark.tsx`) | **TERSEDIA** |
| Foto hero ARFF eksisting | `src/assets/images/arff_cgk_station_hero_1797937528603.jpg` | **896 × 1200 px (potret 3:4)**, 771 KB (789.407 byte) | **TERSEDIA** & disalin ke `dist/src/assets/` oleh Vite plugin. Karena orientasi **potret**, penggunaan pada banner horizontal `200–240 px` akan memerlukan `object-cover object-[50%_72%]` atau persetujuan Project Owner untuk aset *landscape* baru (WebP/JPG) pada Increment 2 |
| Mockup referensi user | `public/assets/aistudio/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png` | PNG 1,6 MB | **Hanya referensi estetika/tata letak** — **TIDAK BOLEH** disematkan ke aplikasi dan **TIDAK BOLEH** menyalin indikator operasionalnya (`Pleton Bravo`, `Personel Bertugas`, `Kendaraan Siap`, `Kesiapan Fire Station`, `DATA SIMULASI`, kotak logo kosong) |

---

## 5. Ketersediaan Sumber Data Aktual (Tanpa Query Firestore Baru)

### A. `GET /api/system/dashboard` (Stage 1 — `dashboard.read`)
Tersedia baik pada mode server cookie maupun padanan `firebaseData.getDashboard(user)`:
- `airport` (nama sistem, tagline, organisasi, kode CGK/WIII, tahap)
- `persistenceMode`
- `counts`: `totalUsers`, `activeUsers`, `suspendedUsers`, `totalDocuments`, `pendingDeletionRequests`, `totalAuditEvents` (bernilai `null` bila user tidak punya permission terkait)
- `modules` (10 modul dengan status `Available` / `In Development` / `Planned`)
- `notifications` (notifikasi sistem aktual sesuai principal)
- `recentAudit` (maks. 8 entri terbaru bila punya `audit.read`)

### B. `GET /api/knowledge/dashboard` (Stage 2 — `documents.read` + `backendSessionReady`)
Mengembalikan `KnowledgeDashboardStats` aktual untuk 10 kartu Section 10:
1. `totalRegisteredRegulatory` → **Total Dokumen Terdaftar**
2. `activePublishedRegulatory` → **Dokumen Aktif**
3. `awaitingValidationRegulatory` → **Menunggu Validasi**
4. `supersededRegulatory` → **Dokumen Digantikan**
5. `revokedRegulatory` → **Dokumen Dicabut**
6. `sopUnderReview` → **SOP Dalam Review**
7. `sopAwaitingApproval` → **SOP Menunggu Persetujuan**
8. `totalProcessingJobs` → **Pemrosesan Dokumen**
9. `failedOrQuarantinedJobs` → **Gagal Diproses** (termasuk karantina)
10. `publishedChunksCount` (+ `sopPublished`) → **Status Publikasi Pengetahuan**
- Plus status integrasi faktual: `aiProviderStatus` (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`), `malwareScannerStatus` (`BLOCKED_NOT_INTEGRATED`), `ocrEngineStatus` (`BLOCKED_NOT_INSTALLED`), `storageRulesStatus` (`MANUAL_CONSOLE_ACTIVATION_REQUIRED`).

### C. Endpoint Daftar Stage 2 Eksisting (untuk Monitoring & Grafik — `documents.read` + `backendSessionReady`)
- `GET /api/regulatory` → daftar regulasi aktual (untuk tabel **Dokumen Terbaru**, **Donut Chart Status**, dan **Horizontal Bar Distribusi Kategori**).
- `GET /api/sop` → daftar SOP aktual (untuk daftar **Memerlukan Tindak Lanjut**).
- `GET /api/knowledge/jobs` → riwayat job pemrosesan aktual (untuk item gagal/karantina).
- `GET /api/knowledge/search` → pencarian sumber terindeks.

### D. Keterbatasan Sumber Data
- Pada sesi **Firebase-only** ketika `backendSessionReady === false`, API Stage 2 (`/api/knowledge/*`, `/api/regulatory`, `/api/sop`) belum bisa diakses → antarmuka harus menampilkan status **"Data belum tersedia (sesi backend belum tersambung)"** dan **bukan angka `0`**.
- **Line Chart (Panel C — Aktivitas Dokumen historis)**: belum ada endpoint time-series agregat. Tidak akan dibuat sebelum ada persetujuan Project Owner (menghindari tren fiktif).
- **Profil Saya**: belum ada route `/profile` tersendiri (akan tetap menggunakan dropdown info akun eksisting di header).
- **Label "Menunggu Validasi" vs `SUBMITTED`/`UNDER_REVIEW`**: definisi status backend dipertahankan persis tanpa perubahan.

---

## 6. Inventaris Fitur Stage 1 & Stage 2 yang Sudah Tersedia

- **Stage 1 (Tersedia & Teruji)**: Autentikasi Google Firebase + sesi cookie `HttpOnly` + CSRF, RBAC terpusat `10 role × 18 permission`, isolasi bandara `CGK`, Manajemen Pengguna & Allowlist, Manajemen Dokumen multi-versi & persetujuan hapus, Jejak Audit permanen + ekspor CSV, Pengaturan Sistem, Manajemen Latihan Darurat (`AEP`, jadwal, kehadiran).
- **Stage 2 (Tersedia pada route `/modules/regulatory-knowledge` dengan backend session)**: Dasbor Regulasi, Pustaka Regulasi (registrasi, versi immutable, SHA-256 checksum, relasi), Manajemen SOP (draft → submit → review → approve SoD → publish), Monitor Pemrosesan (karantina default, flag OCR/malware jujur), Pencarian Cerdas multi-faset, Perbandingan Regulasi (diff + tinjauan manusia), Asisten Pengetahuan (mode deterministik berbasis sitasi terverifikasi; LLM eksternal tetap `BLOCKED_PROVIDER_APPROVAL_REQUIRED`).
- **Belum Tersedia / Direncanakan**: Keselamatan & Manajemen Risiko (`Planned`), Anggaran & Perencanaan (`In Development`), Audit Kesiapsiagaan & Kepatuhan (`Planned`), penyedia AI generatif live (`BLOCKED`), malware scanner (`BLOCKED`), OCR engine (`BLOCKED`).

---

## 7. Daftar Indikator & Komponen yang Dapat vs. Belum Dapat Diterapkan

### Dapat Diterapkan (Menggunakan Data & Route Eksisting)
- Top Navigation Header Midnight Navy + jam/tanggal aktual `Asia/Jakarta` (WIB) + Notification Center dari `notifications` aktual + menu akun dari `user` aktual.
- Sidebar putih `240–260 px` + collapse/expand + active `Soft Turquoise` / `Deep Teal` + mobile drawer, **mempertahankan seluruh route eksisting dan gating RBAC**.
- Hero Banner horizontal (dengan fallback navy elegan atau foto eksisting `arff_cgk_station_hero_1797937528603.jpg` ber-overlay gradient).
- 10 Kartu Ringkasan Document & Knowledge Governance (saat `documents.read` dan `backendSessionReady` aktif; tampilkan state status data secara jujur bila tidak tersedia) + kartu ringkasan Stage 1 (`Pengguna`, `Dokumen`, `Audit`).
- Donut Chart Status Dokumen & Horizontal Bar Chart Distribusi Kategori (via **SVG ringan tanpa menambah dependency baru**).
- Panel **Dokumen Terbaru** (dari `GET /api/regulatory`) dan **Memerlukan Tindak Lanjut** (dari regulasi `SUBMITTED`/`UNDER_REVIEW`, SOP `SUBMITTED`/`UNDER_REVIEW`, job `QUARANTINED`/`PROCESSING_FAILED`/`OCR_REQUIRED`, dan `deletion_requested`).
- Panel **Aktivitas Terbaru** dengan desain **vertical timeline** (dari `recentAudit` aktual, hanya tampil bila `can('audit.read')`).
- Panel **Pencarian Pengetahuan** di bawah hero banner yang mengarahkan ke tab Pencarian Cerdas eksisting pada `/modules/regulatory-knowledge` (bila diizinkan).
- Panel **Akses Cepat** hanya untuk route aktif yang sesuai permission pengguna.
- Footer minimalis dengan tahun aktual `new Date().getFullYear()` (tanpa nomor versi fiktif).

### Belum Dapat Diterapkan Tanpa Persetujuan/Perubahan Terpisah
- Indikator operasional lapangan (`Personel Bertugas`, `Kendaraan Siap`, `Kesiapan Fire Station`, `Response Time`, `Pleton`) — **dilarang oleh Section 4**.
- Badge `DATA SIMULASI` atau angka/tren fiktif — **dilarang oleh Section 10 & 19**.
- Menu baru tanpa route eksisting (`/regulatory/mapping`, `/approvals`, `/profile`, dll.) — **dilarang oleh Section 7** (sebagai gantinya seluruh kapabilitas Stage 2 tetap dibuka melalui route eksisting `/modules/regulatory-knowledge` atau tab yang disinkronkan via props/state bila disetujui).
- Line Chart tren historis aktivitas dokumen (memerlukan agregasi backend atau izin agregasi client-side).
- AI generatif live / layanan berbayar (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`).
- Library chart pihak ketiga (tidak diinstal tanpa persetujuan).

---

## 8. Rencana File yang Akan Dimodifikasi (Per Increment)

| Increment | File Target | Ringkasan Perubahan |
| --- | --- | --- |
| **Increment 1** | `index.html`, `src/index.css`, `src/components/AppShell.tsx`, `src/components/StatusText.tsx` | Token warna Design System (`#0B1F3A`, `#00C8C8`, `#008B8B`, `#E6F8F7`, `#F5F7FA`, `#E2E8F0`), weight font `800` bila diperlukan, header Midnight Navy + jam WIB + Notification Center + dropdown akun, sidebar putih collapse/expand, footer minimalis |
| **Increment 2** | `src/pages/DashboardPage.tsx`, `src/components/LoadingSkeleton.tsx` (+ komponen visual internal opsional seperti `src/components/DashboardCharts.tsx` tanpa dependency baru) | Hero banner, panel pencarian cepat, 10 KPI governance (5-state handling), grafik Donut & Horizontal Bar SVG ringan, tabel Dokumen Terbaru, panel Memerlukan Tindak Lanjut, vertical timeline Aktivitas Terbaru, Quick Access RBAC-aware |
| **Increment 3** | `src/pages/KnowledgePlatformPage.tsx`, `src/pages/knowledge/KnowledgeAssistantTab.tsx`, `src/pages/knowledge/RegulatoryComparisonTab.tsx`, `src/App.tsx` (hanya bila perlu meneruskan tab awal dari quick link dasbor tanpa mengubah route) | Penyelarasan palet & visualisasi 4-tier sitasi AI (`KETENTUAN SUMBER`, `ANALISIS AI`, `REKOMENDASI`, `BELUM TERVERIFIKASI`), tampilan kartu pencarian & perbandingan regulasi |
| **Increment 4** | Pengujian & dokumentasi QA (`ARFF_CORE_DESIGN_SYSTEM.md`, `ARFF_CORE_UI_CHANGE_LOG.md`, `ARFF_CORE_RESPONSIVE_TEST_REPORT.md`, `ARFF_CORE_REGRESSION_TEST_REPORT.md`, `ARFF_CORE_VISUAL_ACCEPTANCE_REPORT.md`) | Verifikasi responsif (320 px s.d. 1920 px), kontras WCAG 2.2 AA, keyboard/focus, TypeScript check, production build, regression test |

**File yang DILARANG & TIDAK AKAN disentuh**: `src/components/BrandMark.tsx`, `shared/rbac.ts`, `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`, `server/*`, `src/api/*`, `src/firebase/*`, `tests/*`, `.env`, `.env.example`, `metadata.json`, `vite.config.ts`.

---

## 9. Hasil Verifikasi Baseline Pengujian Aktual

Dijalankan langsung pada 24 Desember 2026 sebelum perubahan kode apa pun:

| Perintah / Suite | Jumlah Uji | Hasil Aktual | Catatan |
| --- | --- | --- | --- |
| `tests/stage1.acceptance.test.ts` | 51 | **PASS** | Sesuai klaim baseline Stage 1 (51 uji) |
| `tests/stage2.acceptance.test.ts` | 8 | **PASS** | Seluruh pengujian Stage 2 lulus |
| `tests/remediation.security.test.ts` | 4 | **PASS** | Seluruh pengujian remediasi keamanan lulus |
| `tests/waveA.security.test.ts` | 13 | **PASS** | Seluruh pengujian Wave A lulus |
| **Total `npm test`** | **76** | **76 PASS / 0 FAIL** | Durasi aktual: `18.072 ms` |
| `tsc --noEmit` (`lint_applet`) | — | **PASS** | 0 error |
| `vite build` (`compile_applet`) | — | **PASS** | `dist/favicon.svg` (411 B), `dist/assets/index-*.css` (49 KB), `dist/assets/index-*.js` (2,55 MB) |

---

## 10. Risiko Perubahan & Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| `AppShell.tsx` mengubah lebar sidebar & header pada layar kecil | Teks terpotong atau overflow horizontal di 320–390 px | Mobile drawer tetap dipakai, flex-wrap/truncate terukur, uji semua breakpoint pada Increment 4 |
| Foto hero potret (`896 × 1200`) di-crop pada banner horizontal `200–240 px` | Objek kendaraan ARFF terpotong | Atur `object-cover` dengan posisi vertikal optimal (`object-[50%_72%]`) + opsi gambar *landscape* bila disetujui Project Owner |
| Pemanggilan `knowledgeApi.*` dari `DashboardPage` gagal saat `backendSessionReady === false` | Error banner mengganggu atau tampil angka `0` palsu | Cek `can('documents.read') && backendSessionReady` sebelum memanggil API Stage 2 dan tampilkan status *"Data belum tersedia"* yang eksplisit |
| Penambahan chart/icon baru membengkakkan bundle atau melanggar aturan dependency | Perubahan `package.json` tanpa izin | Gunakan SVG murni ringan + `lucide-react` yang sudah terinstal (0 dependency baru) |
| Direktori `.git` tidak ada pada container | Tidak bisa rollback otomatis via `git checkout` | Catat setiap perubahan file di `ARFF_CORE_UI_CHANGE_LOG.md` dan lakukan edit minimal/terukur per increment |

---

## 11. Rencana Implementasi Bertahap & Keputusan yang Diperlukan

Urutan pelaksanaan:
1. **Increment 0 — UI Audit**: **COMPLETED** (dokumen ini). **STOP & tunggu persetujuan.**
2. **Increment 1 — Design System & Branding** (`index.css`, `index.html`, Header Midnight Navy + jam WIB, Sidebar putih collapse/expand, Footer minimalis, StatusText).
3. **Increment 2 — Dashboard Visual** (Hero Banner, pencarian cepat, 10 KPI governance, Donut & Horizontal Bar SVG, monitoring 2 kolom, timeline Aktivitas Terbaru, Quick Access).
4. **Increment 3 — Knowledge Experience** (penyelarasan visual tab Pencarian, Asisten Pengetahuan 4-tier sitasi, Perbandingan Regulasi).
5. **Increment 4 — Responsive & Quality Assurance** (pengujian responsif, aksesibilitas, TypeScript check, build, regression test, laporan akhir).

### Tindakan yang Memerlukan Persetujuan Project Owner Sebelum Increment 1 Dimulai
1. **Persetujuan memulai Increment 1** (Design System, palet `#0B1F3A` / `#00C8C8`, Header Midnight Navy `88–104 px`, Sidebar putih collapse/expand, Footer minimalis).
2. **Konfirmasi aset foto Hero Banner (untuk Increment 2)**: gunakan foto eksisting `arff_cgk_station_hero_1797937528603.jpg` (`896×1200` potret, di-crop proporsional) **atau** izinkan pembuatan/penyediaan satu foto *landscape* baru (rasio `16:5` / `16:9` golden hour ARFF Foam Tender).
3. **Konfirmasi sumber data Dashboard Utama (untuk Increment 2)**: setujui pemanggilan API Stage 2 **yang sudah ada** (`knowledgeApi.dashboard()`, `knowledgeApi.regulatory.list()`, `knowledgeApi.sop.list()`, `knowledgeApi.processing.listJobs()`) dari `DashboardPage.tsx` khusus bagi pengguna berizin `documents.read` dengan `backendSessionReady === true` (tanpa endpoint baru & tanpa query Firestore baru).
4. **Konfirmasi navigasi pintas dari Dashboard/Sidebar ke sub-tab Stage 2**: setujui mekanisme penerusan `initialTab` di `App.tsx` ke `KnowledgePlatformPage` (tanpa mengubah atau menambah route baru).
5. **Konfirmasi visualisasi grafik (untuk Increment 2)**: gunakan **SVG murni ringan (0 dependency baru)** untuk Donut Status Dokumen & Horizontal Bar Distribusi Kategori, dan tunda Line Chart tren historis hingga endpoint agregasi tersedia.
