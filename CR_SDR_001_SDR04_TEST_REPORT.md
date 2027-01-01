# CR-SDR-001 — SDR-04 Test & Verification Report
## Central AI Engine & Verified Extractive RAG

**Tanggal:** `2026-12-31`
**Hasil Keseluruhan:** `PASS — 934/934 Tests (922/922 Baseline + 12/12 SDR-04)`

---

### 1. Hasil Regression & Test Baru (Live Execution)

| Batch | Ruang Lingkup | Pass | Fail | Skipped | Durasi |
|---|---|---:|---:|---:|---:|
| Batch A | `authFreezeV1`, `cr001`, `cr002a..f` (17 file) | 399 | 0 | 0 | 150.1 s |
| Batch B | `crAep001.inc01..inc12` (13 file) | 268 | 0 | 0 | 58.2 s |
| Batch C | `crAuth001..002c`, `crStab001..03`, `remediation`, `stage1`, `stage2`, `waveA` (10 file) | 152 | 0 | 0 | 76.1 s |
| Batch D | `crOps001.inc01..08`, `crSdr001.sdr01..04` (12 file) | 115 | 0 | 0 | 53.6 s |
| **Total** | **52 file test** | **934** | **0** | **0** | — |

### 2. Rincian 12 Test Baru `tests/crSdr001.sdr04.aiEngineRag.test.ts`

1. 5 task type, metadata adapter Generative AI non-aktif (`USD 0`), tanpa proxy `documents.delete` — **PASS**
2. Reuse read-only korpus `SDR-01/02/03` & blokir ketat dokumen internal CGK — **PASS**
3. Extractive RAG grounded dengan sitasi level klausul ber-SHA-256 64-hex — **PASS**
4. Retrieval sinonim dwibahasa ARFF (ID ↔ EN) — **PASS**
5. Pemblokiran prompt-injection ID/EN & pencatatan audit `DENIED` — **PASS**
6. Hard policy guards (`useExternalAiApi`, `sendRestrictedToExternal`, `isInternalCgkDocument`, `enableAutoScrape`) — **PASS**
7. Uncertainty detection: `INSUFFICIENT_EVIDENCE`, `INDETERMINATE` (`PR-DJPU 06/2026` / `CGK`), `HISTORICAL_DISCLOSURE`, `CONFLICT_DETECTED` — **PASS**
8. Layered RBAC, isolasi airport scope, & scoping riwayat kueri per peran — **PASS**
9. Probe adapter Generative AI → `BLOCKED_PROVIDER_APPROVAL_REQUIRED`, `actualAiApiCalled: false`, `estimatedCostUsd: 0` — **PASS**
10. Deteksi tamper SHA-256 jawaban & netralisasi formula CSV injection — **PASS**
11. Atomic rollback repository saat penulisan audit wajib gagal — **PASS**
12. Endpoint HTTP terisolasi (`/meta`, `/adapter/status`, `/query`, `/history`, `/history/:id/verify`, `/export.csv` dengan `X-Content-Type-Options: nosniff`) — **PASS**

### 3. Build, Typecheck, Eager Bundle & Audit

- **Typecheck (`tsc --noEmit` / `lint_applet`):** `0 errors` — **PASS**
- **Compile (`compile_applet`):** `Build succeeded` — **PASS**
- **Production Build (`NODE_ENV=production npm run build`):** `built in 1.59s` — **PASS**
- **Eager JS + CSS Bundle (`dist/index.html`):**
  - JS raw: `376,464 B`
  - CSS raw: `72,700 B`
  - **Total raw: `449,164 B` (`449.16 kB`, gzip `130,262 B`)** — **PASS (`< 500 kB`)**
- **Dependency Audit (`bun audit --json`):** Tidak ada advisory baru; `3 moderate` dev-tooling pre-existing tetap tercatat pada `DEP-AUDIT-01` (`@isaacs/nonrecursive-glob-match` `GHSA-69rp-mmxg-f33g`, `minimatch` `GHSA-p9q2-3w37-w9wr` & `GHSA-69rp-mmxg-f33g`).

### 4. Verifikasi Frozen Manifests (Drift Check)

- `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`: `78 checked`, **`drift: 0`**
- `CR_STAB_001_INC01..INC07` manifests: **`drift: 0`**
- `CR_OPS_001_INC01..INC08` manifests: **`drift: 0`**
- `CR_SDR_001_SDR01..SDR03` manifests: **`drift: 0`**
- Catatan historis: manifest pra-`CR_STAB_001` (`CR_002E`, `CR_002F`, `CR_AEP_001` baseline/inc10..12) tetap memperlihatkan drift historis pra-freeze pada `package.json`, `knowledgeService.ts`, `regulatoryRoutes.ts`, dsb. yang sudah disupervisi oleh `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` — tidak ada perubahan baru akibat `SDR-04`.
