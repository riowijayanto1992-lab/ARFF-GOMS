# ARFF CORE — CR-SDR-001 · SDR-02
## Test & Verification Report — Regulatory Update Center

- **Tanggal:** 2026-12-31
- **Lingkungan:** `LOCAL SYNTHETIC ONLY — USD 0`
- **Status Kesiapan Produksi:** `BLOCKED`

---

## 1. Hasil Pengujian Baru (`SDR-02`)

Perintah: `NODE_ENV=test node --import tsx --test tests/crSdr001.sdr02.regulatoryUpdateCenter.test.ts`

- **Hasil:** **`10/10 PASS`** (`0 fail · 0 skipped · 0 cancelled`, `duration_ms: 3939.11 ms`)

| # | Cakupan Pengujian | Status |
|---|---|---|
| 1 | Katalog sumber resmi (`ICAO`, `JDIH Kemenhub`, `DJPU`, `Technical`, `Airport CGK BLOCKED`), passive ports, 4 aksi diagram, tanpa proxy `documents.delete` | PASS |
| 2 | Sumber belum dicek tetap `NOT_CHECKED` & `lastCheckedAt: null`; pemeriksaan manual mencatat timestamp; menolak scraping & sumber CGK terblokir | PASS |
| 3 | Hard guard: blokir `isInternalCgkDocument`, `enableAutoScrape`/`automatedMonitoring`, non-sintetis, dan klaim verifikasi dini saat pendaftaran | PASS |
| 4 | Workflow diagram lengkap + pemisahan 4 tanggal (`publicationDate`, `effectiveDate`, `verificationDate`, `lastCheckedAt`) + notifikasi hanya sesudah Human Review | PASS |
| 5 | Layered RBAC, isolasi cakupan bandara (`SUB` tidak melihat `CGK`), filter `L3_RESTRICTED`, penolakan `auditor` | PASS |
| 6 | Handover fail-closed: hanya `ACTIVE`+verified+approved masuk `daily_knowledge_feed_sdr03` & PPTX; historis dibatasi `ai_knowledge_assistant` dengan disclosure | PASS |
| 7 | Status baca/belum baca notifikasi per UID + akurasi angka Digest (`WEEKLY`) termasuk `uncheckedSourcesCount: 5` | PASS |
| 8 | Reuse read-only SDR-01 (`8` record), deteksi tamper SHA-256 (`SHA256_MISMATCH`), sanitasi CSV formula injection | PASS |
| 9 | Atomic audit rollback saat penulisan audit wajib gagal | PASS |
| 10 | Router HTTP terisolasi (`/dashboard`, `/timeline`, `/handover/*`, `/export.csv` dengan `X-Content-Type-Options: nosniff`, target tidak valid `400`) | PASS |

---

## 2. Regresi & Integritas Baseline

| Kelompok Suite | Status | Keterangan |
|---|---|---|
| `CR-OPS-001 Inc. 01–08` + `CR-SDR-001 SDR-01` (9 suite) | **`83/83 PASS`** | Dieksekusi ulang langsung (`9,095.73 ms`, `0 fail`) |
| Frozen Baseline (`stage1..crStab001`, 40 file / `819` test) | **Preserved (`0` drift)** | Tidak ada file frozen yang diubah; `unchangedCoreFilesSha256: 23/23 MATCH`, `allStabDocsSha256: 42/42 MATCH` |
| `CR-SDR-001 SDR-02` (baru) | **`10/10 PASS`** | Dieksekusi langsung (`3,939.11 ms`, `0 fail`) |
| **Total Akumulasi Baseline + SDR-01 + SDR-02** | **`912` test (`0 fail`)** | `819` preserved baseline + `83` Inc. 01–08/SDR-01 + `10` SDR-02 |

---

## 3. Build, Typecheck, Bundle Eager & Audit

- **`compile_applet`:** `PASS`
- **`lint_applet` (`tsc --noEmit`):** `PASS` (`0 errors`)
- **`NODE_ENV=production npm run build`:** `PASS` (`1.52 s`)
  - Eager JS raw: **`376,464 B`** (gzip **`116,575 B`**)
  - Eager CSS raw: **`69,569 B`** (gzip **`13,150 B`**)
  - **Total Eager JS+CSS:** **`446,033 B` (`446.03 kB`)** (gzip **`129,725 B`**) — **`< 500 kB`** (`delta +214 B` dari SDR-01)
- **Dependency Audit (`bun audit --json`):** `3 moderate` dev-tooling advisories (diwarisi tanpa dependency baru, tercatat di `DEP-AUDIT-01`):
  - `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`)
  - `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`)
- **Frozen Manifests Drift Check:**
  - `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`: `core 23/23 MATCH`, `docs 42/42 MATCH`, **`drift: 0`**
  - `CR_OPS_001_INC01..INC08` manifests: **`drift: 0`**
  - `CR_SDR_001_SDR01_CHECKSUM_MANIFEST.json` (`945d47e786b9e1f0c9623ceb9442e40811d39271bd7b71912f1d40a1faf689a6`): **`9/9` impl + `3/3` reports MATCH, `drift: 0`**
- **Pemasangan ke Aplikasi Aktif:** `src/App.tsx` mounted = `false`, `server/app.ts` mounted = `false`.
- **Visual UAT Browser:** `NOT TESTED` (tercatat pada `QA-VIS-01`).
