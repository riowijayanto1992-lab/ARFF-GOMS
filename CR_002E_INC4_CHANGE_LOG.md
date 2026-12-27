# CR-002E Increment 4 — Change Log

**Change Request:** CR-002E Increment 4 — PPTX Parser Integration  
**Environment:** Non-Production · **Budget Used:** `USD 0` · **New npm Dependencies:** `0`

## Added & Modified Files (Exact Verified SHA-256)

| File | Action | SHA-256 Checksum |
|---|---|---|
| `server/services/pptxExtractionAdapter.ts` | Added | `cbe3f3dcde1380351c74a0cbf8ba274844fd2ea212164e78785aa933b98aa5dc` |
| `tests/fixtures/syntheticPptxBuilder.ts` | Added | `a0aed686fb7b72c5eee4162ae3f70d1e2a15aa2401dae57cf3c3f195eae79db7` |
| `tests/cr002e.pptxAdapter.test.ts` | Added | `af5af5053900d66d70bdfb3783419d178d0b6c778f0b388e2c66459fa4ae85c0` |
| `server/services/parserIsolationContracts.ts` | Modified (added `allowSyntheticPptxInIsolatedTest?: boolean`) | `bc3020c0e664425553f0823bedd938f172336ba41a8e8035ee5a4cd1c310167c` |
| `server/services/parserIsolationService.ts` | Modified (double-gated synthetic PPTX dispatch; production/general disabled) | `cf419b5e03b6191f26f9ede4e070bfaa646ff65b8922b02c300e28546a1585cf` |
| `server/services/parserIsolationWorker.ts` | Modified (synthetic-only PPTX worker dispatch) | `35f9ebd41e135952715cef2f67f87e8d2a598ee0e226aa8e7280040403143f81` |
| `package.json` | Modified (`"test"` script only — appended `tests/cr002e.pptxAdapter.test.ts`) | `fbfdbfd2429437c3e74b2d554429c8ac9946424a6edfdff4b8e2e1cfc52ea02f` |
| `ARFF_CORE_NEXT_DEVELOPMENT_ROADMAP.md` | Modified (registered `CR-AEP-001` as `PROPOSED — NOT AUTHORIZED`) | `ad834cb6dca0f93f4a9b3d77671ce5cc7d5098e9cf3f9402020d58a38f822bed` |
| `bun.lock` | **Unchanged** | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` |

## Snapshot Reference

`docs/archive/pre-cr-002e-inc4-snapshot/` (with `MANIFEST.json` and `.bak` files for every modified pre-existing file).

## Explicitly Unchanged Systems

- `AUTH-FREEZE V1.0`, Google SSO, Persistent Firestore, RBAC, Airport Scope, Audit Trail
- `shared/storagePolicy.ts` (`.pptx` stays `uploadEnabled: false`, `processingSupported: false`, `publishable: false`, `aiSourceEligible: false`)
- `shared/extractionContract.ts` (`cr-002e-v1.0`)
- `server/services/pdfExtractionAdapter.ts`, `server/services/docxExtractionAdapter.ts`
- `server/services/knowledgeService.ts` (`ISS-EXT-002` open)
- `tests/cr002e.parserIsolation.test.ts` (`ISO-001..040` untouched)
- Existing UI / Latihan Darurat menu / AI Provider (no changes)
