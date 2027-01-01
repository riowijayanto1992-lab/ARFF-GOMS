# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 07 — TEST REPORT
### Operational Activity & Daily Reporting (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 07 — Operational Activity & Daily Reporting`** |
| **Tanggal** | `2026-12-31` |
| **Hasil Gabungan Pengujian** | **`882/882 PASS`** (`0 FAIL`) |
| **Visual UAT** | **`NOT TESTED`** (`QA-VIS-01`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Suite / Pemeriksaan | Hasil | Detail |
|---|---|---|
| Baseline Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **`819/819 PASS`** | `26 suites`, `0 fail`, `144,728.21 ms` |
| Inc. 01–06 (`tests/crOps001.inc0{1..6}.*.test.ts`) | **`54/54 PASS`** | `9/9` per increment (`6 suites`) |
| **Inc. 07 Baru (`tests/crOps001.inc07.opsReporting.test.ts`)** | **`9/9 PASS`** | `237.36 ms` (gabungan Inc. 01–07: `63/63 PASS`, `7 suites`, `12,349.56 ms`) |
| **Total Gabungan** | **`882/882 PASS`** | **`0 fail · 0 skipped · 0 cancelled`** |
| TypeScript (`tsc --noEmit` / `lint_applet`) | **`PASS`** | `0 errors` |
| Compile (`compile_applet`) | **`PASS`** | Applet terkompilasi bersih |
| Production Build (`NODE_ENV=production npm run build`) | **`PASS`** | `1.24 s` |
| Eager Bundle JS+CSS (termasuk `modulepreload`) | **`445,013 B` (`445.01 kB`)** | JS `376,464 B` (gz `116,574 B`) + CSS `68,549 B` (gz `12,973 B`) · **Total gz `129,547 B`** · Delta dari Inc. 06: **`+114 B`** · `< 500 kB`: **`TRUE`** · `lazyDataInBoot`: **`false`** |
| Dependency Audit (`bun audit --json`) | **`3 moderate` (`2 packages`)** | `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`) & `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`), seluruhnya dev-tooling (`DEP-AUDIT-01`) |

---

## 2. Cakupan 9 Pengujian Baru Increment 07

1. Integrasi read-only Inc. 01–06 tanpa memutasi sumbernya serta pewarisan status **`INDETERMINATE — PENDING_REGULATORY_BASELINE`** (`canOverrideReadinessStatus: false`, `defectRegisterDuplicated: false`).
2. Pemblokiran keras upaya mengubah `INDETERMINATE` menjadi `READY` pada laporan maupun handover (`INDETERMINATE_OVERRIDE_FORBIDDEN`) serta pemblokiran klaim data resmi CGK (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`).
3. Tidak ada proxy **`documents.delete`** di seluruh `OPS_REPORTING_RBAC_MATRIX`, penegakan RBAC berlapis, isolasi `airportScope` fail-closed (`AIRPORT_SCOPE_DENIED`), dan kerahasiaan `L3_RESTRICTED`.
4. Pembuatan snapshot laporan **harian, bulanan, dan tahunan** lengkap dengan jejak sumber logbook dan metrik anti-double-counting dari Inc. 04/06.
5. Siklus hidup laporan: maker-checker SoD (`SOD_VIOLATION`), immutability laporan disahkan (`RECORD_IMMUTABLE`), koreksi melalui revisi `v+1`, rollback non-destruktif (`v3` mengembalikan `v1`), dan deteksi tamper SHA-256.
6. Penegakan SoD dan immutability (segel SHA-256) pada **serah terima shift (Handover & Takeover)**.
7. Penegakan SoD pada verifikasi penutupan **deviasi operasional**.
8. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`) serta seluruh port eksternal tetap pasif (`networkCallsAllowed: false`).
9. Pengujian HTTP router terisolasi `/api/ops-reporting` (`401` unauthenticated, `400` strict Zod menolak field tak dikenal, `200` tampilan cetak `/printable` mewarisi `INDETERMINATE`, `200` ekspor CSV aman dengan `X-Content-Type-Options: nosniff` dan penyaringan `L3_RESTRICTED`).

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
| `CR_OPS_001_INC06_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |

---

**Increment 08–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
