# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 05 — TEST REPORT
### Inspection & Maintenance Management (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 05 — Inspection & Maintenance Management`** |
| **Tanggal** | `2026-12-30` |
| **Hasil Gabungan Pengujian** | **`864/864 PASS`** (`0 FAIL`) |
| **Visual UAT** | **`NOT TESTED`** (`QA-VIS-01`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Suite / Pemeriksaan | Hasil | Detail |
|---|---|---|
| Baseline Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **`819/819 PASS`** | `26 suites`, `0 fail`, `132,696.96 ms` |
| Inc. 01–04 (`tests/crOps001.inc0{1..4}.*.test.ts`) | **`36/36 PASS`** | `9/9` per increment (`4 suites`) |
| **Inc. 05 Baru (`tests/crOps001.inc05.opsMaintenance.test.ts`)** | **`9/9 PASS`** | `196.07 ms` (gabungan Inc. 01–05: `45/45 PASS`, `5 suites`, `10,223.24 ms`) |
| **Total Gabungan** | **`864/864 PASS`** | **`0 fail · 0 skipped · 0 cancelled`** |
| TypeScript (`tsc --noEmit` / `lint_applet`) | **`PASS`** | `0 errors` |
| Compile (`compile_applet`) | **`PASS`** | Applet terkompilasi bersih |
| Production Build (`NODE_ENV=production npm run build`) | **`PASS`** | `2.10 s` |
| Eager Bundle JS+CSS (termasuk `modulepreload`) | **`443,741 B` (`443.74 kB`)** | JS `376,464 B` (gz `116,576 B`) + CSS `67,277 B` (gz `12,723 B`) · **Total gz `129,299 B`** · Delta dari Inc. 04: **`+0 B`** · `< 500 kB`: **`TRUE`** · `lazyDataInBoot`: **`false`** |
| Dependency Audit (`bun audit --json`) | **`1 moderate`** | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev-tooling only via `eslint@10.17.0`) |

---

## 2. Cakupan 9 Pengujian Baru Increment 05

1. Federasi read-only defek Inc. 03 (`def_synth_01`) dan Inc. 04 (`edf_synth_01`) tanpa duplikasi (`defectRegisterDuplicated: false`) dan tanpa memutasi register sumber.
2. Tidak ada proxy **`documents.delete`** di seluruh `OPS_MAINTENANCE_RBAC_MATRIX`, penegakan RBAC berlapis, isolasi `airportScope` fail-closed (`AIRPORT_SCOPE_DENIED`), dan kerahasiaan `L3_RESTRICTED`.
3. Perhitungan satu sumber status aset konsisten yang menahan aset pada `held_pending_rts` / `quarantined_blocked` serta membalikkan status aset ke `in_maintenance_oos` saat inspeksi harian gagal (`fail_blocks_service`).
4. Gerbang **Return-to-Service (RTS)**: aset tidak pernah kembali ke `serviceable` sebelum verifikasi independen, menolak self-approval (`SOD_VIOLATION`), memblokir persetujuan saat defek kritis terbuka masih ada (`RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST`), dan membuka kembali aset ke `serviceable` hanya setelah RTS bersih disetujui independen.
5. Pemblokiran persetujuan RTS apabila masih terdapat uji fungsi/kalibrasi gagal (`RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST`) pada aset terkait.
6. Siklus hidup jadwal pemeliharaan: maker-checker SoD, immutability jadwal disetujui (`RECORD_IMMUTABLE`), revisi `v+1`, rollback non-destruktif (`v3` mengembalikan judul `v1`), dan deteksi tamper SHA-256.
7. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`) serta verifikasi seluruh port eksternal tetap pasif (`networkCallsAllowed: false`) dan `rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE'`.
8. Penolakan klaim data resmi non-sintetis (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`) dan penolakan angka interval resmi rekaan pada `officialIntervalDays` (`ZodError`).
9. Pengujian HTTP router terisolasi `/api/ops-maintenance` (`401` unauthenticated, `400` strict Zod menolak field tak dikenal, `200` ekspor CSV aman dengan header `X-Content-Type-Options: nosniff` dan penyaringan item `L3_RESTRICTED`).

---

## 3. Verifikasi Preservasi Frozen Manifests

| Manifest | Hasil | Drift |
|---|---|---|
| `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` | **`53/53 MATCH`** | `0` |
| `CR_OPS_001_INC01_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC02_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC03_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC04_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |

---

**Increment 06–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
