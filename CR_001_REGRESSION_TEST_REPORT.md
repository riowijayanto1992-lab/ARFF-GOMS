# CR_001_REGRESSION_TEST_REPORT.md
## Laporan Pengujian Regresi & QA — CR-001 (ARFF CORE)

| Atribut | Nilai |
| --- | --- |
| Tanggal Pengujian | 24 Desember 2026 |
| Perintah Build | `compile_applet` (`vite build`) |
| Perintah Type Check | `lint_applet` (`tsc --noEmit`) |
| Perintah Pengujian | `npm test -- --test-reporter=spec` |
| Lingkungan | Non-Production (`MemoryStore` + fake token verifier untuk pengujian otomatis terisolasi) |

---

## 1. Ringkasan Hasil Otomatis

| Pemeriksaan | Hasil | Detail |
| --- | :---: | --- |
| TypeScript (`tsc --noEmit`) | **PASS** | `0` error |
| Production Build (`vite build`) | **PASS** | CSS `71,776 B` · JS `2,649,172 B` · Total `dist/` `6.3 MB` |
| Baseline Tests (Stage 1 + Stage 2 + Remediation + Wave A) | **PASS** | **76 / 76 PASS**, `0 fail` |
| CR-001 Acceptance Tests (`tests/cr001.acceptance.test.ts`) | **PASS** | **8 / 8 PASS**, `0 fail` |
| **Total Otomatis** | **PASS** | **84 / 84 PASS**, `0 fail`, `0 skipped`, durasi **`19,983.56 ms`** |
| Live Browser Responsive Verification (`320px–1920px`) | **`NOT TESTED`** | Memerlukan peninjauan visual manual oleh Project Owner melalui URL Preview |
| Screen Reader & `axe-core` Accessibility Audit | **`NOT TESTED`** | Direncanakan pada iterasi QA berikutnya |

---

## 2. Rincian 8 Test Case Baru (`tests/cr001.acceptance.test.ts`)

| No | Test Case | Cakupan CR | Hasil |
| --- | --- | --- | :---: |
| 1 | Local login allowlist rejection uses `ARFF CORE` branding and preserves `403 NOT_ALLOWLISTED` | `CR001-04` | **PASS** |
| 2 | Google/Firebase allowlist rejection uses `ARFF CORE` branding and preserves `403 NOT_ALLOWLISTED` (unregistered & unallowlisted) | `CR001-04` | **PASS** |
| 3 | Audit CSV export filename uses `arff-core-cgk-audit-` prefix (`GET /api/audit/export`) | `CR001-04` | **PASS** |
| 4 | `GET /api/rbac/roles` returns `10` roles × `18` permissions for `roles.read`, denies unauthorized role (`403`), and confirms `POST /api/rbac/roles` returns `404` (read-only boundary) | `CR001-01` | **PASS** |
| 5 | Centralized RBAC matrix matches `10` roles × `18` permissions and `settings.read` / `roles.read` role gating | `CR001-02`, `CR001-07` | **PASS** |
| 6 | `metadata.json` displays `ARFF CORE` and preserves `requestFramePermissions` + `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` | `CR001-05` | **PASS** |
| 7 | Static assets optimization keeps JPEG hero master & official logo, adds smaller WebP hero (`70,194 B` < `674,024 B`), and archives unused PNG out of `public/assets/aistudio/` | `CR001-06` | **PASS** |
| 8 | Frontend wiring check: `/profile` & `/roles` routes, Account Dropdown `Profil Saya`, `allowed: canReadSettings`, and `<picture>` WebP hero source | `CR001-01..03`, `CR001-06` | **PASS** |

---

## 3. Catatan Koreksi Uji Selama Pelaksanaan
- Pada eksekusi perdana `tests/cr001.acceptance.test.ts`, 2 kasus uji sempat gagal karena kesalahan fixture test (bukan bug aplikasi): token sintetis terlalu pendek (`< 20` karakter sehingga ditolak validasi `400`), dan path ekspor audit yang digunakan di test tertulis `/api/audit-events/export` alih-alih `/api/audit/export`. Setelah fixture diperbaiki, **seluruh 84/84 test lulus tanpa kegagalan**.
- Tidak ada kode produksi atau mekanisme keamanan yang diubah untuk meloloskan pengujian.

---

## 4. Pemeriksaan Keamanan Statis Grep Branding
- Pencarian `ARFF-GOMS|arff-goms-cgk-audit` pada `src/`, `server/`, `metadata.json`, dan `index.html` mengonfirmasi **tidak ada string tampilan pengguna `ARFF-GOMS` tersisa**.
- Pengidentifikasi teknis yang tetap dipertahankan sesuai kebijakan: header CSRF `X-Requested-With: ARFF-GOMS-Web` dan komentar internal di `server/services/aiProvider.ts`.
