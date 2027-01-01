# ARFF CORE — CR-OPS-001
## INCREMENT 08 — TEST & VERIFICATION REPORT
**Resource & Budget Planning (LOCAL SYNTHETIC ONLY — USD 0)**

- **Tanggal:** 2026-12-31
- **Hasil Keseluruhan:** `892/892 PASS` (`0 fail · 0 skipped · 0 cancelled`)

---

## 1. Hasil Pengujian Unit, Integrasi & Regresi

| Kelompok Suite | Hasil | Durasi |
| --- | --- | --- |
| Baseline Batch 1 (`stage1..authFreezeV1`, 12 file) | **176/176 PASS** | 67,372 ms |
| Baseline Batch 2 (`cr002d..cr002f`, 12 file) | **346/346 PASS** | 119,825 ms |
| Baseline Batch 3 (`crAep001..crStab001`, 16 file) | **297/297 PASS** | 56,787 ms |
| **Subtotal Baseline Regresi** | **819/819 PASS** | — |
| CR-OPS-001 Inc. 01–07 (`7 suite`) | **63/63 PASS** | — |
| CR-OPS-001 Inc. 08 (`tests/crOps001.inc08.opsBudget.test.ts`) | **10/10 PASS** | 222.08 ms (standalone 411.71 ms) |
| **Subtotal CR-OPS-001 Inc. 01–08** | **73/73 PASS** | 7,987 ms |
| **TOTAL GABUNGAN** | **892/892 PASS** | — |

## 2. Cakupan 10 Test Baru Increment 08

1. RBAC matrix bebas proxy `documents.delete` & 4 port eksternal tetap pasif/offline.
2. Isolasi cakupan bandara (`CGK` vs `SUB`) & gerbang kerahasiaan `L1–L4` (`L3_RESTRICTED`).
3. Integrasi read-only Inc. 01–07 mempertahankan `INDETERMINATE` tanpa baseline terverifikasi.
4. Pemblokiran transaksi keuangan aktual, pengadaan aktual, klaim resmi CGK, dan override baseline.
5. Deteksi anti-double-counting menolak duplikasi klaim aktif pada sumber & tahun anggaran sama.
6. Pemisahan tegas tahap `estimate_draft` (140), `proposed` (500), `approved_rka` (100), dan `realized_synthetic` (40; varians 60; 40%) serta rollup `CAPEX`/`OPEX`.
7. SoD pengesahan RKA, immutability, revisi `v+1`, rollback non-destruktif, dan deteksi tamper SHA-256.
8. Realisasi wajib mengacu ke `approved_rka` dan wajib diverifikasi secara independen (SoD).
9. Rollback atomik saat penulisan audit wajib gagal.
10. Ekspor CSV netral formula-injection (`'=CMD|...`) & endpoint router HTTP terisolasi (`X-Content-Type-Options: nosniff`).

## 3. Build, Typecheck, Audit & Frozen Manifests

- **Typecheck / Lint (`tsc --noEmit`):** `PASS` (`0 errors`).
- **Compile Applet:** `PASS`.
- **Production Build (`NODE_ENV=production npm run build`):** `PASS` (`1.20 s`).
  - Eager JS raw: `376,464 B` (gzip `116,575 B`)
  - Eager CSS raw: `69,058 B` (gzip `13,065 B`)
  - **Total Eager JS+CSS:** **`445,522 B` (`445.52 kB`, gzip `129,640 B`)** — **`< 500 kB`** (delta `+509 B` dari Inc. 07).
- **Dependency Audit (`bun audit --json`):** `3 moderate` pada `2` paket dev-tooling (`minimatch`: `GHSA-p9q2-3w37-w9wr` & `GHSA-69rp-mmxg-f33g`; `@isaacs/nonrecursive-glob-match`: `GHSA-69rp-mmxg-f33g`) — tidak ada temuan baru (dipertahankan pada `DEP-AUDIT-01`).
- **Frozen Manifest Verification:**
  - `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`: `unchangedCoreFiles 23/23 MATCH`, `allStabDocsSha256 42/42 MATCH`, seluruh sub-manifest `drift: 0`.
  - `CR_OPS_001_INC01..INC07_CHECKSUM_MANIFEST.json`: masing-masing **`12/12 MATCH, drift: 0`**.
- **Visual UAT:** `NOT TESTED` (dipertahankan pada `QA-VIS-01`).
