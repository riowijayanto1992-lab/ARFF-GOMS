# ARFF CORE — CR-SDR-001
## SDR-01 — TEST & VERIFICATION REPORT
**Regulatory Knowledge Architecture (LOCAL SYNTHETIC ONLY — USD 0)**

- **Tanggal:** 2026-12-31
- **Total Pengujian:** **`902/902 PASS`** (`0 fail · 0 skipped · 0 cancelled`)

---

## 1. Hasil Pengujian & Regresi

| Kelompok Suite | Hasil | Durasi |
| --- | --- | --- |
| Baseline Batch 1 (`stage1..authFreezeV1`, 12 file) | **176/176 PASS** | 72,977 ms |
| Baseline Batch 2 (`cr002d..cr002f`, 12 file) | **346/346 PASS** | 126,032 ms |
| Baseline Batch 3 (`crAep001..crStab001`, 16 file) | **297/297 PASS** | 61,580 ms |
| `CR-OPS-001 Inc. 01–08` (`8 suite`) | **73/73 PASS** | 9,336 ms |
| **Subtotal Baseline Dipelihara** | **892/892 PASS** | — |
| **Baru: `CR-SDR-001 SDR-01`** (`tests/crSdr001.sdr01.regulatoryArchitecture.test.ts`) | **10/10 PASS** | 298.65 ms (standalone 3,718.86 ms) |
| **TOTAL GABUNGAN** | **902/902 PASS** | — |

## 2. Cakupan 10 Pengujian Baru `SDR-01`

1. Exact 5 tier, prioritas Studio `PPTX→DOCX→XLSX→PDF`, port pasif-extensible (zero scraping/network), rekonsiliasi roadmap 15 fase (`SDR-00..14`), & RBAC bebas proxy `documents.delete`.
2. Pembedaan `BINDING_LAW`, `MANDATORY_STANDARD`, `GUIDANCE_MATERIAL`, dan `TECHNICAL_REFERENCE`.
3. Hard guard blokir dokumen internal CGK (`OD-SDR-07`) & blokir scraping otomatis (`OD-SDR-03`), termasuk blokir publikasi placeholder internal CGK.
4. RBAC layered, isolasi cakupan bandara (`CGK` vs `SUB`), & gerbang kerahasiaan `L1–L4` (`L3_RESTRICTED`).
5. Semua 5 relasi (`IMPLEMENTS`, `REFERENCES`, `AMENDS`, `SUPERSEDES`, `REVOKES`), relasi invers otomatis, & kaskade status `REVOKED`.
6. *Clause-level traceability*: blokir internal CGK, pengecualian klausul historis dari *Daily Knowledge Feed* & *Document Studio*, pengungkapan historis eksplisit di RAG, dan prioritas format `PPTX`.
7. Maker-checker SoD, immutability dokumen disahkan/terbit, revisi `v+1`, rollback non-destruktif, & deteksi tamper SHA-256.
8. Reuse jumlah `MemoryStore.regulatoryDocuments` secara read-only tanpa mutasi.
9. Rollback atomik saat kegagalan penulisan audit wajib.
10. Ekspor CSV netral formula-injection (`'=HYPERLINK(...)`) & endpoint router HTTP terisolasi (`X-Content-Type-Options: nosniff`).

## 3. Build, Typecheck, Audit & Frozen Manifests

- **Compile Applet & Typecheck (`tsc --noEmit`):** `PASS` (`0 errors`).
- **Production Build (`NODE_ENV=production npm run build`):** `PASS` (`1.93 s`).
  - Eager JS raw: `376,464 B` (gzip `116,580 B`)
  - Eager CSS raw: `69,355 B` (gzip `13,115 B`)
  - **Total Eager JS+CSS:** **`445,819 B` (`445.82 kB`, gzip `129,695 B`)** — **`< 500 kB`** (delta `+297 B` dari `CR-OPS-001 Inc. 08`).
- **Dependency Audit (`bun audit --json`):** `3 moderate` pada `2` paket dev-tooling (`minimatch`: `GHSA-p9q2-3w37-w9wr` & `GHSA-69rp-mmxg-f33g`; `@isaacs/nonrecursive-glob-match`: `GHSA-69rp-mmxg-f33g`) — tidak ada temuan baru (`DEP-AUDIT-01` dipertahankan).
- **Frozen Manifest Verification:** `CR_STAB_001` utuh (`9276b297...`) dan seluruh `CR_OPS_001_INC01..INC08` **`12/12 MATCH, drift: 0`**.
- **Visual UAT:** `NOT TESTED` (`QA-VIS-01`).
