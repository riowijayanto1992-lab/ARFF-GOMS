# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 01 — TEST & SECURITY AUDIT REPORT

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001` Increment 01** |
| **Tanggal Verifikasi** | `2026-12-30` |
| **Baseline Regresi (`819/819`)** | **`819/819 PASS`** (`26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `129,045.51 ms`) |
| **Pengujian Baru (`CR-OPS-001 Inc. 01`)** | **`9/9 PASS`** (`1 suite`, `0 fail`, `0 cancelled`, `0 skipped`, `1,949.60 ms`) |
| **Total Gabungan Terverifikasi** | **`828/828 PASS`** |
| **TypeScript (`tsc --noEmit`) & `lint_applet`** | **`PASS`** (`0` error) |
| **Build Produksi (`NODE_ENV=production npm run build`)** | **`PASS`** (`1.21s`, `0` warnings; Eager JS `376.46 kB` + CSS `66.21 kB` = **`442.67 kB < 500 kB`**; `firebase-data` & `dataService` 100% lazy) |
| **`compile_applet`** | **`PASS`** |
| **Audit Dependensi (`bun audit --json`)** | **`1 moderate`** (`minimatch@11.0.21`, `GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev-tooling only via `eslint@10.17.0` — tidak diubah) |
| **Integritas Frozen Baseline** | **`34/34 MATCH`** (`drift: 0`) |
| **Visual UAT (Browser Aktual)** | **`NOT TESTED`** (`NO_BROWSER_BINARIES` / `NO_HEADLESS_PACKAGES`) |

---

## 1. Rincian 9 Pengujian Baru (`tests/crOps001.inc01.opsMasterData.test.ts`)

| # | Skenario Pengujian | Hasil | Durasi |
|---|---|---|---|
| 1 | Anti-duplikasi 10 domain `CR-AEP-001` (`DUPLICATE_AEP_DOMAIN_FORBIDDEN`) & 4 port integrasi pasif (`CONTRACT_DEFINED_NOT_INTEGRATED`) | **`PASS`** | `5.01 ms` |
| 2 | Tidak ada penggunaan `documents.delete` sebagai *permission proxy* di seluruh `OPS_MASTER_RBAC_MATRIX` | **`PASS`** | `0.94 ms` |
| 3 | Pemblokiran `dataOrigin !== 'SYNTHETIC'` & `isOfficialCgkData: true` (`403 OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`) | **`PASS`** | `5.61 ms` |
| 4 | Isolasi `airportScope` (`CGK` vs `SUB`) & pembatasan kerahasiaan `L3_RESTRICTED` (`403 CONFIDENTIALITY_ACCESS_DENIED`) | **`PASS`** | `5.10 ms` |
| 5 | Pembatasan domain `planning_budget_officer` khusus pada `cost_center` (`403 OPS_DOMAIN_ROLE_DENIED` untuk domain lain) | **`PASS`** | `7.97 ms` |
| 6 | Duplicate code (`409`), maker-checker SoD (`403 SOD_VIOLATION`), immutability `approved` (`409 RECORD_IMMUTABLE`), revisi `v2` (hash `v1` tetap utuh), & rollback non-destruktif `v3` | **`PASS`** | `39.92 ms` |
| 7 | Deteksi manipulasi SHA-256 (`tamperDetected: true`) & rollback atomik repository saat `AUDIT_WRITE_FAILED` | **`PASS`** | `6.16 ms` |
| 8 | Netralisasi *formula injection* ekspor CSV (`'=CMD|...`) & validasi ketat skema Zod `.strict()` | **`PASS`** | `11.08 ms` |
| 9 | Uji integrasi HTTP router terisolasi (401 unauth, `/meta`, `/export.csv` `nosniff` + penyembunyian `L3`, `/verify` SHA-256) | **`PASS`** | `116.05 ms` |

---

## 2. Pengukuran Payload Produksi (`NODE_ENV=production`)

- `dist/index.html` eager JS (`index`, `rolldown-runtime`, `react-vendor`, `firebase-core`, `firebase-auth`, `icons-vendor`): **`376,464 B` (`376.46 kB`, gz `116,577 B`)**
- `dist/index.html` eager CSS (`index-BsA4QL_W.css`): **`66,209 B` (`66.21 kB`, gz `12,574 B`)** *(naik `983 B` dari `65.23 kB` karena Tailwind v4 memindai kelas utilitas di `OpsMasterDataPreview.tsx`)*
- **Total Eager JS + CSS:** **`442,673 B` (`442.67 kB`, gz `129,151 B`)** — **`< 500 kB` PASS**
- `firebase-data` / `dataService` di *boot payload*: **`false`** (100% lazy)

---

## 3. Catatan Audit Keamanan Statis (Inc. 01)

- **0** kredensial/secret di-hardcode.
- **0** penggunaan `dangerouslySetInnerHTML`, `innerHTML`, `eval`, atau inline `style={{}}` pada berkas baru.
- **0** pemanggilan `fetch()`/jaringan keluar pada service, repository, atau router `CR-OPS-001`.
- **0** mutasi pada `server/app.ts`, `src/App.tsx`, `shared/rbac.ts`, `shared/aepCompliance.ts`, `package.json`, maupun `bun.lock`.

**Increment 02–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
