# ARFF CORE — CR-002F Phase 1 Change Log & Rollback

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Rollback Snapshot:** `docs/archive/pre-cr-002f-phase1-snapshot/`  
**Frozen Baseline Preserved:** `docs/archive/cr-002e-baseline-freeze-v1-snapshot/` (untouched)  
**Additional Cost:** **`USD 0`** · **New npm Dependencies:** **`0`**

---

## 1. Files Modified / Added in CR-002F Phase 1

| Path | Action | Post-Phase 1 SHA-256 | Reason |
|---|---|---|---|
| `tests/crAuth002b.persistence.test.ts` | MODIFIED | `01e86a0618be5ae561073e20a4a210b97179881b3d6c71dadec5eff55ecfe9e0` | Deterministic `failUid` targeting in `PERSIST-019` (`ISS-EXT-001`) |
| `shared/knowledgeTypes.ts` | MODIFIED | `94ee3968b35677b8ac7f38141d2bca61a2dccf2d3e01b7833b7ec5ab5a960154` | Nullable `extractionQualityScore: number | null` + optional factual quality fields (`ISS-EXT-002`) |
| `server/services/factualQualityEvaluator.ts` | MODIFIED | `6bc855cce95923b0bb629c97e6425132d13427672983c7ea942f452b32991ce3` | Added `evaluateStructuredTextFactualSummary()` helper (`ISS-EXT-002`) |
| `server/services/knowledgeService.ts` | MODIFIED | `213cad120f0b53e644667094b34f90b2c628eb211f3464e9c5d241feabc15132` | Replaced hardcoded `extractionQualityScore: 0.92` with factual summary (`ISS-EXT-002`) |
| `tests/cr002e.persistenceOcr.test.ts` | MODIFIED | `9ed94f3d1a4c4182ab247b5894df782b3fa80bfdfc10c138099f38252be37138` | Updated `PERS-OCR-037` assertion to verify `0.92` is removed |
| `tests/cr002f.phase1.e2e.test.ts` | NEW | `5db945e4f1fc264de73f8bf77c9c2b5c315ec95f39081975c58d612fe0be53a3` | `E2E-F1-001..010` synthetic end-to-end integration tests |
| `package.json` | MODIFIED (`test` script only) | `36e2994ca6bd6c03de6ebf66abf1215f667fb67c890b249bde9feac2e47ef021` | Registered `tests/cr002f.phase1.e2e.test.ts` (`21` files total) |

## 2. Preserved Unchanged Key Files

- `bun.lock`: `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`
- `shared/storagePolicy.ts`: `93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6` (`.pptx` upload remains `false`)
- `shared/extractionContract.ts`: `6fbfc384087ea4516d0982f9c7bfe6e518df4c30bc3bd8965d2756d5b12f220f`
- `shared/rbac.ts`: `217bec49974f713b42149b475c503dbfe36d9a4b5033013ca229c40efed9827d`

## 3. Rollback Procedure

Restore all `.bak` files from `docs/archive/pre-cr-002f-phase1-snapshot/` (`package.json.bak`, `knowledgeService.ts.bak`, `knowledgeTypes.ts.bak`, `crAuth002b.persistence.test.ts.bak`), remove `tests/cr002f.phase1.e2e.test.ts`, and re-run `npm test -- --test-concurrency=1` to return cleanly to the `462/462` CR-002E Baseline V1.0. Zero live Firestore/Storage/Auth rollback is needed.
