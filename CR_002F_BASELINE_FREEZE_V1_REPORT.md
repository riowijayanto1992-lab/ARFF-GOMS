# ARFF CORE — CR-002F Baseline Freeze V1.0 Report

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Tahap:** Stage 2 — Non-Production Synthetic Only
- **Tanggal Freeze:** 2026-12-27
- **Anggaran Tambahan:** `USD 0`
- **Status Baseline:** **`CR-002F BASELINE V1.0 — FROZEN WITH CONDITIONS`**
- **Status Produksi:** **`PRODUCTION READINESS — BLOCKED`**
- **Status Phase 4:** **`ON HOLD / NOT AUTHORIZED`**

---

## 1. Keputusan Project Owner

- CR-002F Phase 1–3: **ACCEPTED WITH CONDITIONS**.
- UX-01 s/d UX-05: **ACCEPTED WITH CONDITIONS**.
- CR-002F Baseline V1.0: **APPROVED FOR NON-PRODUCTION FREEZE**.
- Phase 4: **ON HOLD**.
- Perubahan source code, dependency, database, cloud, billing, dan deployment: **TIDAK ADA (0)**.

---

## 2. Verifikasi Checksum & Baseline Pengujian

- **Verifikasi `CR_002F_PHASE3_CHECKSUM_MANIFEST.json`:** **`20/20 MATCH`, `0 MISMATCH`** (seluruh SHA-256 identik byte-per-byte; lihat `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`).
- **Baseline regresi otomatis (tidak diulang karena checksum 20/20 identik):** **`522 / 522 PASS`** (`10 suites`, `24 files`, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `103580.132711 ms`).
- **TypeScript (`tsc --noEmit`):** **PASS (`0 errors`)** (terverifikasi pada SHA-256 identik).
- **Production build (`vite build`):** **PASS** (terverifikasi pada SHA-256 identik).
- **Dependency audit (`bun audit --json`):** **`{}`** (`dependencies: 19`, `devDependencies: 9`, `0` dependensi baru).
- **Verifikasi visual desktop/mobile:** **`NOT TESTED`** (`NO_BROWSER_SCREENSHOT_TOOL`).

---

## 3. Baseline Terlindung yang Dipertahankan

| Baseline | Hasil Pengujian | Status |
| :--- | :---: | :---: |
| AUTH-FREEZE V1.0 | `176 / 176 PASS` | FROZEN |
| CR-002D (Malware Foundation) | `206 / 206 PASS` | FROZEN |
| CR-002E Baseline V1.0 (Inc. 0–7, termasuk 4A) | `462 / 462 PASS` | FROZEN |
| CR-002F Phase 1 (ISS-EXT-001/002 closed) | `472 / 472 PASS` | ACCEPTED WITH CONDITIONS |
| CR-002F Phase 2 (Document Intelligence Adapters) | `492 / 492 PASS` | ACCEPTED WITH CONDITIONS |
| CR-002F Phase 3 Option A (Advanced Synthetic Integration) | `512 / 512 PASS` | ACCEPTED WITH CONDITIONS |
| CR-002F Phase 3 UX Remediation (`UX-01..UX-05`) | **`522 / 522 PASS`** | **FROZEN WITH CONDITIONS** |

---

## 4. Pembatasan Keamanan & Kondisi Freeze

1. **`SEC-BYPASS-01` & `SEC-BYPASS-02` (Non-Prod Direct API & Audit Trail):** Tetap tercatat sebagai **kondisi terbuka wajib diselesaikan** sebelum otorisasi scanner nyata atau Phase 4. Mode `NODE_ENV=production` dan gerbang retrieval (`search`, `query`, `dashboard`, `citations`) tetap terverifikasi memblokir bypass.
2. **`SEC-BYPASS-03` (Laten saat `malwareScanningEnabled = true`):** Wajib diperbaiki sebelum koneksi scanner malware nyata diaktifkan.
3. **`ISS-EXT-003`:** `OPEN` (`ISS-EXT-001` & `ISS-EXT-002`: `CLOSED`, `CLEAN_NO_092`).
4. **Corporate Malware Scanner & Production OS Sandbox:** `PENDING IT/SOC`.
5. **Actual Document Processing:** `BLOCKED`.
6. **PPTX Upload:** `DISABLED` (`NO_PPTX_IN_ACCEPT`).
7. **UX-06 s/d UX-11:** `DEFERRED`.
8. **OCR nyata, AI generatif/vector indexing aktif, `CR-AEP-001`, publikasi Storage Rules, Phase 4, & Production Deployment:** `NOT AUTHORIZED`.

---

## 5. Snapshot Rollback

- `docs/archive/cr-002e-baseline-freeze-v1-snapshot/`
- `docs/archive/pre-cr-002f-phase1-snapshot/`
- `docs/archive/pre-cr-002f-phase2-snapshot/`
- `docs/archive/pre-cr-002f-phase3-snapshot/`
- `docs/archive/pre-cr-002f-ux-remediation-snapshot/` (`MANIFEST.json` + `.bak`)
