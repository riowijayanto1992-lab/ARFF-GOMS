# ARFF CORE — CR-SDR-001 · SDR-03
## Test & Verification Report — Knowledge Feed & Mobile Experience

- **Tanggal:** 2026-12-31
- **Lingkungan:** `LOCAL SYNTHETIC ONLY — USD 0`
- **Status Kesiapan Produksi:** `BLOCKED`

---

## 1. Eksekusi Penuh Baseline `912/912` + Test Baru `SDR-03` (`10/10`)

Seluruh **922 test** dieksekusi langsung pada turn ini dengan hasil **`922/922 PASS` (`0 fail · 0 skipped · 0 cancelled`)**.

| Kelompok Suite | File / Suite | Hasil | Durasi |
|---|---|---|---|
| Baseline Batch 1 (`stage1..authFreezeV1`) | 12 file | **`176/176 PASS`** | `68,248.18 ms` |
| Baseline Batch 2 (`cr002d..cr002f`) | 12 file | **`346/346 PASS`** | `121,461.10 ms` |
| Baseline Batch 3 (`crAep001..crStab001`) | 16 file | **`297/297 PASS`** | `58,295.13 ms` |
| `CR-OPS-001 Inc. 01–08` + `SDR-01` + `SDR-02` | 10 suite | **`93/93 PASS`** | `12,612.13 ms` |
| **Subtotal Baseline** | **50 suite/file** | **`912/912 PASS`** | **`0 fail`** |
| **Baru: `CR-SDR-001 SDR-03`** | 1 suite | **`10/10 PASS`** | `3,838.63 ms` |
| **Grand Total** | **51 suite/file** | **`922/922 PASS`** | **`0 fail`** |

---

## 2. Cakupan 10 Test Baru `SDR-03`

1. Exact 10 kategori, exact 5 domain dashboard, status aksi (`AVAILABLE` vs `COMING_SOON`), dan tanpa proxy `documents.delete`.
2. Kelengkapan metadata wajib (judul, ringkasan, sumber, tanggal, verification status, estimasi waktu baca, related content) dan larangan metrik sosial/sertifikasi.
3. Hard guard: blokir `enableLikes`, `enableFollowers`, `isFormalCertification`, `isInternalCgkDocument`, `enableAutoScrape`, dan non-sintetis.
4. Finite feed cap (`SDR_FEED_MAX_ITEMS_PER_PAGE`), search, filter kategori, dan resolusi related content.
5. Isolasi bookmark per pengguna dan blokir bookmark item draft/diblokir.
6. Content lifecycle (`DRAFT → SUBMITTED → APPROVED → PUBLISHED`) & maker-checker SoD (`403 SOD_VIOLATION`).
7. Layered RBAC, isolasi cakupan bandara (`SUB` = 0 item `CGK`), dan filter `L1–L4`.
8. Reuse read-only `SDR-01` (`8` record) & `SDR-02` (`1` handover siap), deteksi tamper SHA-256, dan sanitasi CSV formula injection.
9. Atomic audit rollback saat penulisan audit wajib gagal.
10. Router HTTP terisolasi (`/dashboard`, `/items/:id/bookmark`, `/export.csv` dengan `X-Content-Type-Options: nosniff`).

---

## 3. Build, Typecheck, Bundle Eager, Audit & Frozen Manifests

- **`compile_applet`:** `PASS`
- **`lint_applet` (`tsc --noEmit`):** `PASS` (`0 errors`)
- **`NODE_ENV=production npm run build`:** `PASS` (`2.52 s`)
  - Eager JS raw: **`376,464 B`** (gzip **`116,578 B`**)
  - Eager CSS raw: **`71,173 B`** (gzip **`13,422 B`**)
  - **Total Eager JS+CSS:** **`447,637 B` (`447.64 kB`)** (gzip **`130,000 B`**) — **`< 500 kB`** (`delta +1,604 B` dari SDR-02)
- **Dependency Audit (`bun audit --json`):** `3 moderate` dev-tooling advisories (diwarisi tanpa dependency baru, tercatat di `DEP-AUDIT-01`):
  - `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`)
  - `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`)
- **Frozen Manifests Drift Check:**
  - `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`: `core 23/23 MATCH`, `docs 42/42 MATCH`, **`drift: 0`**
  - `CR_OPS_001_INC01..INC08` manifests: **`drift: 0`**
  - `CR_SDR_001_SDR01_CHECKSUM_MANIFEST.json`: **`drift: 0`**
  - `CR_SDR_001_SDR02_CHECKSUM_MANIFEST.json`: **`drift: 0`**
- **Pemasangan ke Aplikasi Aktif:** `src/App.tsx` mounted = `false`, `server/app.ts` mounted = `false`.
- **Visual UAT Browser:** `NOT TESTED` (`QA-VIS-01`).
