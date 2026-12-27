# CR_001_IMPLEMENTATION_REPORT.md
## Laporan Pelaksanaan Change Request CR-001 — ARFF CORE

| Atribut | Nilai |
| --- | --- |
| Change Request | **CR-001 — Stage 1 Foundation Completion, Branding Consistency & Functional Refinement** |
| Organisasi | PT Angkasa Pura Indonesia |
| Bandar Udara | Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| Lingkungan Eksekusi | Non-Production (Preview / Modular Monolith) |
| Deployment Produksi | **`NOT AUTHORIZED`** |
| Baseline Rujukan | Post Increment 6 & Official ARFF Logo |
| Tanggal Penyelesaian | 24 Desember 2026 |

---

## 1. Ringkasan Eksekusi Item CR-001

| ID | Pekerjaan | Status | Keterangan Implementasi |
| --- | --- | :---: | --- |
| `CR001-01` | Navigasi & halaman `/roles` | **PASS (Read-Only)** | Rute `/roles` ditambahkan di `src/App.tsx` (digated `can('roles.read')`) dan `ROUTE_TITLES` di `src/components/AppShell.tsx`. Komponen `RbacMatrixSection.tsx` diekstrak dari `SystemSettingsPage.tsx` dan digunakan ulang pada `RoleManagementPage.tsx` (daftar 10 peran + matriks 10×18 izin + tautan ke `/users` bila `can('users.read')`). **Catatan jujur:** backend hanya menyediakan `GET /api/rbac/roles`; **CRUD definisi peran penuh tetap `BLOCKED`/tidak tersedia** di luar lingkup CR-001. |
| `CR001-02` | Penyelarasan akses cepat Pengaturan Sistem | **PASS** | `src/pages/DashboardPage.tsx` kini memakai `const canReadSettings = can('settings.read')` pada kartu akses cepat `settings` (sebelumnya `allowed: true`), selaras dengan route guard `/settings` di `App.tsx`. |
| `CR001-03` | Halaman Profil Saya (`/profile`, baca-saja) | **PASS** | `src/pages/ProfilePage.tsx` dibuat sebagai tampilan baca-saja yang menyajikan seluruh data akun `AuthenticatedPrincipal` dalam Bahasa Indonesia formal. Terhubung dari menu dropdown akun di `AppShell.tsx`, `ROUTE_TITLES`, dan `App.tsx`. |
| `CR001-04` | Konsistensi branding backend & ekspor CSV | **PASS** | Tiga pesan penolakan allowlist di `server/services/authService.ts` (`lines 597, 982, 991`) diperbarui dari `ARFF-GOMS CGK.` ke `ARFF CORE.` tanpa mengubah kode `NOT_ALLOWLISTED` atau HTTP `403`. Nama file ekspor audit CSV di `server/routes/auditRoutes.ts` (`line 47`) diperbarui ke `arff-core-cgk-audit-YYYY-MM-DD.csv`. Header CSRF `X-Requested-With: ARFF-GOMS-Web` dan DB ID tetap dipertahankan utuh. |
| `CR001-05` | Pembaruan `metadata.json` | **PASS** | `"name"` diubah ke `"ARFF CORE"` dan `"description"` ke `"Integrated Governance & Operational Management Platform for Aircraft Rescue and Fire Fighting at Soekarno-Hatta International Airport."` sambil menjaga `requestFramePermissions` dan `majorCapabilities`. **Catatan eksternal:** nama workspace/project pada UI Google AI Studio mungkin tetap memerlukan pembaruan manual oleh Project Owner bila di-cache di luar repositori. |
| `CR001-06` | Optimasi aset statis | **PASS** | PNG mockup tak terpakai (`Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png`, `1,576,014 B`) dipindahkan dari `public/assets/aistudio/` ke `docs/archive/reference-assets/`. Derivatif hero WebP (`arff_core_hero_landscape_1798102197335.webp`, `70,194 B`) dibuat dari JPEG master (`674,024 B`, **hemat `603,830 B` / -89,6%**) dan dipasang melalui `<picture>` di `DashboardPage.tsx`. Master JPEG & seluruh aset logo resmi ARFF dipertahankan utuh. |
| `CR001-07` | Dokumentasi matriks peran & izin | **PASS** | `ARFF_CORE_ROLE_PERMISSION_MATRIX.md` dibuat langsung dari `shared/rbac.ts` (**10 peran × 18 izin**), berstatus `DRAFT — PENDING PROJECT OWNER REVIEW`. |
| `CR001-08` | Regresi, QA & uji penerimaan CR-001 | **PASS** | `tsc --noEmit` PASS, `vite build` PASS, `npm test`: **84/84 PASS** (`76` baseline + `8` test CR-001 baru di `tests/cr001.acceptance.test.ts`). **Uji browser visual langsung (`320px–1920px`) tetap `NOT TESTED`.** |

---

## 2. Kepatuhan Batasan Perubahan
- Tidak ada penambahan dependensi npm (`package.json` hanya menambahkan `tests/cr001.acceptance.test.ts` pada script `"test"`).
- Tidak ada perubahan skema Firestore, `firestore.rules`, `storage.rules`, autentikasi, logika sesi, definisi RBAC, atau deployment produksi.
- Tidak ada aktivasi layanan eksternal berbayar (AI Provider, Malware Scanner, OCR, SMTP).
- Pengidentifikasi teknis yang dilindungi (`X-Requested-With: ARFF-GOMS-Web`, `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`) dipertahankan tanpa perubahan.

---

## 3. Pengukuran Optimasi Aset (`CR001-06`)
| Aset | Sebelum | Sesudah | Perubahan |
| --- | :---: | :---: | :---: |
| `public/assets/aistudio/` (mockup PNG) | `1,576,014 B` (terbawa ke `dist/`) | Diarsipkan ke `docs/archive/reference-assets/` | **`-1,576,014 B`** dari bundle publik/`dist/` |
| Hero Banner Landscape | `674,024 B` (`.jpg` saja) | `70,194 B` (`.webp`) + fallback `.jpg` | **`-603,830 B` (-89,6%)** transfer browser modern |
| `dist/assets/aistudio/` | `~1.9 MB` | `311 KB` | **`~-1.58 MB`** |
| `dist/assets/index-*.css` | `69,698 B` (Increment 6) | `71,776 B` | `+2,078 B` (kelas halaman Profil & Peran) |
| `dist/assets/index-*.js` | `2,634,885 B` (Increment 6) | `2,649,172 B` | `+14,287 B` (modul Profil, Peran & komponen matriks bersama) |
| Total `dist/` | `5.6 MB` *(pra-aset logo transparan)* | **`6.3 MB`** | Mencakup aset logo resmi transparan (`~1.7 MB`) + ikon PWA (`~240 KB`) pasca-Increment 6 |
