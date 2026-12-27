# ARFF CORE — CR-002E Rollback Plan

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Frozen Baseline Snapshot:** `docs/archive/cr-002e-baseline-freeze-v1-snapshot/`  
**Prior Incremental Snapshots:** `docs/archive/pre-cr-002e-inc4-snapshot/`, `docs/archive/pre-cr-002e-inc5-snapshot/`, `docs/archive/pre-cr-002e-inc6-snapshot/`

---

## 1. Snapshot Checksums (Baseline Freeze V1.0)

- `package.json.bak`: `a5b075d1cbf47bd0a6bfad455dcebb76663e6303c9e52f09cdcf32e4bb8c4f2a`
- `bun.lock.bak`: `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`
- Full 30-file checksum manifest: `CR_002E_BASELINE_MANIFEST.json`

## 2. Targeted Rollback Procedures

| Rollback Target | Steps | Expected Regression Baseline |
|---|---|---|
| **Back to Inc. 6 (undo Inc. 7 docs only)** | Remove the 7 Inc. 7 deliverables and `docs/archive/cr-002e-baseline-freeze-v1-snapshot/`. Zero code changes needed. | `462 / 462 PASS` (`20` files) |
| **Back to Inc. 5 (undo Inc. 6)** | Restore `docs/archive/pre-cr-002e-inc6-snapshot/package.json.bak` and remove the 6 Inc. 6 code/test files (`factualQualityEvaluator.ts`, `extractionPersistenceContracts.ts`, `extractionPersistenceRepositories.ts`, `extractionPersistenceOrchestrator.ts`, `ocrAndIndexingHandover.ts`, `tests/cr002e.persistenceOcr.test.ts`). | `422` tests (`19` files) |
| **Back to Inc. 4 (undo Inc. 5–6)** | Restore `docs/archive/pre-cr-002e-inc5-snapshot/package.json.bak` and remove Inc. 5 & Inc. 6 code/test files. | `382` tests (`18` files) |

## 3. Data & Infrastructure Safety

Because CR-002E operated exclusively on **isolated in-memory synthetic fixtures**, rolling back any increment requires **zero** Firestore restoration, **zero** Storage object recovery, **zero** Auth/RBAC rollback, and **zero** dependency changes.
