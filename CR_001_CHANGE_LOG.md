# CR_001_CHANGE_LOG.md
## Log Perubahan Berkas & Panduan Rollback Manual — CR-001

| Atribut | Nilai |
| --- | --- |
| Change Request | `CR-001` |
| Tanggal | 24 Desember 2026 |
| Status Git Container | `NO_GIT_REPO` (direktori `.git` tidak tersedia; rollback dilakukan per berkas sesuai tabel di bawah) |

---

## 1. Berkas Baru yang Ditambahkan

| Berkas | Tujuan | CR ID |
| --- | --- | :---: |
| `src/components/RbacMatrixSection.tsx` | Komponen tabel matriks RBAC baca-saja (`10 peran × 18 izin`) yang digunakan bersama oleh `SystemSettingsPage` dan `RoleManagementPage` | `CR001-01` |
| `src/pages/RoleManagementPage.tsx` | Halaman `/roles` baca-saja dengan kartu ringkasan 10 peran, matriks RBAC, tautan ke `/users` bila `can('users.read')`, dan pemberitahuan jujur bahwa CRUD definisi peran tidak tersedia | `CR001-01` |
| `src/pages/ProfilePage.tsx` | Halaman `/profile` baca-saja yang menampilkan profil `AuthenticatedPrincipal` dalam Bahasa Indonesia formal | `CR001-03` |
| `src/assets/images/arff_core_hero_landscape_1798102197335.webp` | Derivatif WebP non-generatif dari hero JPEG master (`70,194 B` vs `674,024 B`, hemat 89,6%) | `CR001-06` |
| `docs/archive/reference-assets/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png` | Arsip PNG mockup referensi lama (`1,576,014 B`) yang dipindahkan dari `public/assets/aistudio/` | `CR001-06` |
| `tests/cr001.acceptance.test.ts` | 8 test otomatis penerimaan CR-001 | `CR001-08` |
| `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` | Dokumentasi resmi draf matriks RBAC (`10 peran × 18 izin`) | `CR001-07` |
| `CR_001_IMPLEMENTATION_REPORT.md` | Laporan pelaksanaan CR-001 | `CR001-08` |
| `CR_001_REGRESSION_TEST_REPORT.md` | Laporan uji regresi & QA CR-001 | `CR001-08` |
| `CR_001_CHANGE_LOG.md` | Dokumen log perubahan ini | `CR001-08` |

---

## 2. Berkas yang Dimodifikasi

| Berkas | Ringkasan Perubahan | CR ID | Instruksi Rollback Manual |
| --- | --- | :---: | --- |
| `src/App.tsx` | Impor `ProfilePage` & `RoleManagementPage`; tambahkan rute `/profile` (semua user login) dan `/roles` (`can('roles.read')`) | `CR001-01`, `CR001-03` | Hapus impor dan dua cabang rute `/profile` & `/roles` |
| `src/components/AppShell.tsx` | Impor ikon `User`, tambah `ROUTE_TITLES` untuk `/roles` & `/profile`, tambah tombol **"Profil Saya"** pada dropdown akun | `CR001-01`, `CR001-03` | Hapus ikon `User`, dua entri `ROUTE_TITLES`, dan menuitem `Profil Saya` |
| `src/pages/SystemSettingsPage.tsx` | Ganti JSX tabel matriks RBAC inline dengan `<RbacMatrixSection />` dan hapus impor `Check` yang tidak terpakai | `CR001-01` | Kembalikan JSX tabel matriks inline beserta impor `Check` |
| `src/pages/DashboardPage.tsx` | Tambah `canReadSettings = can('settings.read')` untuk kartu akses cepat `settings`; tambah `HERO_IMAGE_WEBP_SRC` dan bungkus `<img>` hero dengan `<picture>` | `CR001-02`, `CR001-06` | Kembalikan `allowed: true` dan hapus wrapper `<picture>` / konstanta WebP |
| `server/services/authService.ts` | Ubah 3 string error allowlist (`lines 597, 982, 991`) dari `ARFF-GOMS CGK.` ke `ARFF CORE.` | `CR001-04` | Kembalikan 3 string ke `ARFF-GOMS CGK.` |
| `server/routes/auditRoutes.ts` | Ubah prefix nama file ekspor CSV (`line 47`) dari `arff-goms-cgk-audit-` ke `arff-core-cgk-audit-` | `CR001-04` | Kembalikan prefix ke `arff-goms-cgk-audit-` |
| `metadata.json` | Perbarui `"name"` ke `"ARFF CORE"` dan `"description"` ke deskripsi platform terintegrasi | `CR001-05` | Kembalikan `"name"` dan `"description"` ke nilai sebelumnya |
| `package.json` | Tambahkan `tests/cr001.acceptance.test.ts` pada script `"test"` (tanpa mengubah dependensi) | `CR001-08` | Hapus path `tests/cr001.acceptance.test.ts` dari script `"test"` |
| `ARFF_CORE_KNOWN_ISSUES_REGISTER.md` | Perbarui status `ISS-VIS-01..03`, `ISS-FUNC-01..03`, `ISS-PERF-02..03`, `ISS-DOC-02` | `CR001-08` | Kembalikan status issue ke `OPEN` (pra-CR-001) |
| `ARFF_CORE_STAGE_1_FUNCTIONAL_STATUS.md` | Perbarui status fungsi #7, #13, #15 & basis test `84/84` | `CR001-08` | Kembalikan ringkasan ke status Increment 6 |
| `ARFF_CORE_BASELINE_RELEASE_CANDIDATE.md` | Perbarui atribut metadata, daftar modul `/roles` & `/profile`, ukuran `dist/`, dan hasil test `84/84` | `CR001-08` | Kembalikan angka baseline ke laporan Increment 6 |

---

## 3. Berkas yang Dipindahkan

| Dari | Ke | Ukuran |
| --- | --- | :---: |
| `public/assets/aistudio/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png` | `docs/archive/reference-assets/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png` | `1,576,014 B` |

---

## 4. Aset & Konfigurasi yang TIDAK Diubah
- Seluruh logo resmi ARFF (`public/assets/branding/*`, `public/assets/aistudio/LOGO_ARFF_bb1c97df.jpeg`, `favicon*`, `icon-*`, `apple-touch-icon.png`).
- Master JPEG hero banner (`src/assets/images/arff_core_hero_landscape_1798102197335.jpg`) dan foto stasiun (`arff_cgk_station_hero_1797937528603.jpg`).
- Header CSRF `X-Requested-With: ARFF-GOMS-Web`, `firestoreDatabaseId`, `firestore.rules`, `storage.rules`, dan seluruh dependensi `package.json`.
