# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 06 — TEST REPORT
### ARFF Category & Operational Readiness (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 06 — ARFF Category & Operational Readiness`** |
| **Tanggal** | `2026-12-31` |
| **Hasil Gabungan Pengujian** | **`873/873 PASS`** (`0 FAIL`) |
| **Visual UAT** | **`NOT TESTED`** (`QA-VIS-01`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Suite / Pemeriksaan | Hasil | Detail |
|---|---|---|
| Baseline Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **`819/819 PASS`** | `26 suites`, `0 fail`, `132,359.52 ms` |
| Inc. 01–05 (`tests/crOps001.inc0{1..5}.*.test.ts`) | **`45/45 PASS`** | `9/9` per increment (`5 suites`) |
| **Inc. 06 Baru (`tests/crOps001.inc06.opsReadiness.test.ts`)** | **`9/9 PASS`** | `212.97 ms` (gabungan Inc. 01–06: `54/54 PASS`, `6 suites`, `6,170.56 ms`) |
| **Total Gabungan** | **`873/873 PASS`** | **`0 fail · 0 skipped · 0 cancelled`** |
| TypeScript (`tsc --noEmit` / `lint_applet`) | **`PASS`** | `0 errors` |
| Compile (`compile_applet`) | **`PASS`** | Applet terkompilasi bersih |
| Production Build (`NODE_ENV=production npm run build`) | **`PASS`** | `1.25 s` |
| Eager Bundle JS+CSS (termasuk `modulepreload`) | **`444,899 B` (`444.90 kB`)** | JS `376,464 B` (gz `116,573 B`) + CSS `68,435 B` (gz `12,952 B`) · **Total gz `129,525 B`** · Delta dari Inc. 05: **`+1,158 B`** · `< 500 kB`: **`TRUE`** · `lazyDataInBoot`: **`false`** |
| Dependency Audit (`bun audit --json`) | **`3 moderate` (`2 packages`)** | `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`) & `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`), seluruhnya dev-tooling (bukan runtime aplikasi) |

---

## 2. Cakupan 9 Pengujian Baru Increment 06

1. Integrasi read-only Inc. 01–05 tanpa memutasi sumbernya dan default **`INDETERMINATE — PENDING_REGULATORY_BASELINE`** (`isOfficialCategoryDeclaration: false`, `autoChangesAirportCategory: false`, `isActualCompliance: false`, `sourceRecordsDuplicated: false`).
2. Mesin deterministik membedakan secara tegas **`READY`**, **`DEGRADED`** (armada `limited` maupun aset `held_pending_rts`), **`NOT_READY`** (kekurangan air bulk ketika mirror armada 10.000 L dan busa kedaluwarsa dikecualikan), dan **`INDETERMINATE`** (mode regulasi atas referensi belum terverifikasi).
3. Fail-closed ke **`INDETERMINATE`** (`UNVERIFIED_LICENSES_FAIL_CLOSED`) dalam mode regulasi jika personel eligible memiliki lisensi `STATUS_UNAVAILABLE`.
4. Tidak ada proxy **`documents.delete`** di seluruh `OPS_READINESS_RBAC_MATRIX`, penegakan RBAC berlapis, isolasi `airportScope` fail-closed (`AIRPORT_SCOPE_DENIED`), dan kerahasiaan `L3_RESTRICTED`.
5. Validasi klausul wajib untuk `VERIFIED_CLAUSE_REF` (`VERIFIED_CLAUSE_REQUIRED`), pemblokiran klaim data resmi CGK (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`), dan pemblokiran otomasi kategori resmi bandara (`AUTO_CATEGORY_CHANGE_FORBIDDEN`).
6. Siklus hidup Referensi Kategori ARFF: maker-checker SoD (`SOD_VIOLATION`), immutability catatan disetujui (`RECORD_IMMUTABLE`), revisi `v+1`, rollback non-destruktif (`v3` memulihkan `v1`), dan deteksi tamper SHA-256.
7. Penegakan maker-checker SoD independen saat meninjau snapshot penilaian readiness yang tersimpan.
8. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`) serta seluruh port eksternal tetap pasif (`networkCallsAllowed: false`).
9. Pengujian HTTP router terisolasi `/api/ops-readiness` (`401` unauthenticated, `400` strict Zod menolak field tak dikenal, `201` evaluasi mengembalikan `INDETERMINATE`, `200` ekspor CSV aman dengan `X-Content-Type-Options: nosniff` dan penyaringan `L3_RESTRICTED`).

---

## 3. Verifikasi Preservasi Frozen Manifests

| Manifest | Hasil | Drift |
|---|---|---|
| `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` | **`MATCH`** (manifest SHA-256 utuh) | `0` |
| `CR_OPS_001_INC01_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC02_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC03_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC04_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC05_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |

---

**Increment 07–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
