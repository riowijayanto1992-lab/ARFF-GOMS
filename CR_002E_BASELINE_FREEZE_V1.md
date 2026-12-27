# ARFF CORE — CR-002E Document Extraction Baseline Freeze V1.0

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Freeze Date:** `2026-12-27`  
**Status:** **`CR-002E — COMPLETED WITH CONDITIONS.`**  
**Baseline Tag:** **`DOCUMENT EXTRACTION BASELINE V1.0 — FROZEN, NON-PRODUCTION SYNTHETIC ONLY.`**  
**Production Readiness:** **`BLOCKED`**  
**Additional Budget:** **`USD 0`**

---

## 1. Frozen Components (Do Not Modify Without New Authorized CR)

1. **Canonical Contracts:** `shared/extractionContract.ts` (`cr-002e-v1.0`), `shared/scannerContract.ts`, `shared/documentLifecycle.ts`, `shared/documentTaxonomy.ts`, `shared/storagePolicy.ts`, `shared/rbac.ts`.
2. **Document Parser Adapters (Synthetic Only):** `pdfExtractionAdapter.ts` (`pdfjs-dist@6.5.438`), `docxExtractionAdapter.ts` (`yauzl@3.4.0`, `fast-xml-parser@5.12.2`), `pptxExtractionAdapter.ts` (double-gated synthetic only; `.pptx` upload `DISABLED`).
3. **Parser Isolation Layer (Inc. 4A):** `parserIsolationContracts.ts`, `parserIsolationService.ts`, `parserIsolationWorker.ts`.
4. **Security Gate, Citation & Lifecycle (Inc. 5):** `unifiedSecurityGate.ts`, `sourceCitationEngine.ts`, `extractionLifecycleAdapter.ts`.
5. **Hybrid Persistence, Handover & Factual Quality (Inc. 6):** `factualQualityEvaluator.ts`, `extractionPersistenceContracts.ts`, `extractionPersistenceRepositories.ts`, `extractionPersistenceOrchestrator.ts`, `ocrAndIndexingHandover.ts`.
6. **Automated Regression Suite:** `20` test files (`462 / 462 PASS`), including `7` CR-002E test suites (`256` unique CR-002E tests).
7. **Dependencies & Lockfile:** `bun.lock` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`), `bun audit --json` = `{}`.

Exact SHA-256 digests for all frozen artifacts are recorded in `CR_002E_BASELINE_MANIFEST.json`.

## 2. Change Control Rules Under Freeze V1.0

- Any modification to frozen CR-002E files requires a formal Change Request (e.g., `CR-002F`) approved by the Project Owner.
- `AUTH-FREEZE V1.0`, `shared/rbac.ts`, `shared/storagePolicy.ts`, active `server/services/knowledgeService.ts`, and UI/UX remain strictly protected.
- Production deployment, live corporate document processing, `.pptx` upload, real malware scanning, OS sandbox provisioning, OCR execution, embeddings/vector DB, AI API activation, and Storage Rules publication remain **`BLOCKED` / `DEFERRED` / `NOT AUTHORIZED`**.
- `CR-AEP-001` remains **`PROPOSED ONLY`**.

## 3. Rollback Snapshot

Frozen snapshot stored at `docs/archive/cr-002e-baseline-freeze-v1-snapshot/` (`package.json.bak`, `bun.lock.bak`, `MANIFEST.json`).
