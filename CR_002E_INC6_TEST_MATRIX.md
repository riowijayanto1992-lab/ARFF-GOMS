# ARFF CORE — CR-002E Increment 6: Test Matrix (`PERS-OCR-001..PERS-OCR-040`)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Test File:** `tests/cr002e.persistenceOcr.test.ts`  
**SHA-256:** `8cd17e9254c2fbd41e7f040d2c7e7bc2feb70454b6f38c71e9b217f7336c3db2`  
**Command:** `NODE_ENV=test npx tsx --test --test-reporter=spec tests/cr002e.persistenceOcr.test.ts`  
**Actual Result:** **`40 / 40 PASS`** (`0 fail`, `0 skipped`, `0 cancelled`, `0.70 s` duration)

| ID | Category | Verified Behavior | Result | Duration |
|---|---|---|---|---|
| `PERS-OCR-001` | Metadata | Persists bounded metadata record without embedding full content body | PASS | 4.88 ms |
| `PERS-OCR-002` | Metadata | Rejects metadata write that attempts to embed full structuredContent | PASS | 1.50 ms |
| `PERS-OCR-003` | Storage | Serializes full structured content JSON into private object storage with SHA-256 | PASS | 1.08 ms |
| `PERS-OCR-004` | Integrity | Enforces SHA-256 content checksum mismatch rejection on storage write | PASS | 0.30 ms |
| `PERS-OCR-005` | Binding | Enforces strict documentId, versionId, and sourceFileSha256 binding | PASS | 0.27 ms |
| `PERS-OCR-006` | Path Security | Rejects path traversal, arbitrary paths, and public/signed URL patterns | PASS | 0.27 ms |
| `PERS-OCR-007` | Size Cap | Rejects oversized extracted JSON payloads | PASS | 0.47 ms |
| `PERS-OCR-008` | Storage | Rejects empty payload on direct storage putContent | PASS | 0.32 ms |
| `PERS-OCR-009` | Idempotency | Guarantees idempotent re-execution without duplicate records | PASS | 1.26 ms |
| `PERS-OCR-010` | Duplicate | Prevents duplicate extractionId conflict with different input hash | PASS | 1.36 ms |
| `PERS-OCR-011` | Retry | Handles transient storage failure with controlled retry and succeeds | PASS | 1.10 ms |
| `PERS-OCR-012` | Partial Fail | Handles partial persistence failure (metadata write fails) and tracks orphan | PASS | 1.04 ms |
| `PERS-OCR-013` | Recovery | Reconciles orphan objects by quarantining without permanent deletion | PASS | 2.38 ms |
| `PERS-OCR-014` | Recovery | Detects dangling metadata when backing storage object is missing | PASS | 0.99 ms |
| `PERS-OCR-015` | Integrity | Detects tampered object bytes on authorized read-back verification | PASS | 0.98 ms |
| `PERS-OCR-016` | State Guard | Rejects retrieval of uncommitted extraction state | PASS | 0.69 ms |
| `PERS-OCR-017` | Access | Authorizes valid CGK actor read-back with verified integrity | PASS | 0.69 ms |
| `PERS-OCR-018` | Access | Denies unauthorized missing actor on metadata and content retrieval | PASS | 0.80 ms |
| `PERS-OCR-019` | Scope | Rejects cross-airport content retrieval (SUB actor accessing CGK record) | PASS | 0.67 ms |
| `PERS-OCR-020` | Confidentiality | Enforces confidentiality inheritance (null & L3/L4 blocked without clearance) | PASS | 1.46 ms |
| `PERS-OCR-021` | Security | Rejects persisting or retrieving QUARANTINED / BLOCKED documents | PASS | 0.74 ms |
| `PERS-OCR-022` | Versioning | New version never overwrites prior version and marks prior SUPERSEDED | PASS | 1.38 ms |
| `PERS-OCR-023` | Historical | Enforces historical access opt-in on superseded versions | PASS | 1.74 ms |
| `PERS-OCR-024` | Historical | Superseded extraction is never eligible for active knowledge indexing | PASS | 2.08 ms |
| `PERS-OCR-025` | Binding | Detects version mismatch between storageRef and metadata record | PASS | 1.05 ms |
| `PERS-OCR-026` | OCR Handover | Generates HIGH-priority OCR handover for image-only PDF page | PASS | 1.05 ms |
| `PERS-OCR-027` | OCR Handover | Generates OCR handover for mixed text/image pages | PASS | 1.27 ms |
| `PERS-OCR-028` | OCR Handover | Emits NEEDS_REVIEW for image placeholders and unsupported visuals | PASS | 0.39 ms |
| `PERS-OCR-029` | OCR Handover | Emits UNKNOWN status when OCR evidence is insufficient | PASS | 0.32 ms |
| `PERS-OCR-030` | OCR Security | OCR handover never grants security clearance and blocks quarantined/restricted docs | PASS | 0.34 ms |
| `PERS-OCR-031` | Indexing | Persistence success NEVER auto-activates knowledge indexing | PASS | 0.86 ms |
| `PERS-OCR-032` | Indexing | Indexing handover separates approval, validity, publication, and format policy | PASS | 0.81 ms |
| `PERS-OCR-033` | Notes | Blocks speaker notes from knowledge indexing handover | PASS | 1.04 ms |
| `PERS-OCR-034` | Scope/Conf | Blocks indexing handover for cross-airport and restricted confidentiality | PASS | 0.80 ms |
| `PERS-OCR-035` | Quality | Computes factual quality indicators without hardcoded score or accuracy percentage | PASS | 0.50 ms |
| `PERS-OCR-036` | Quality | Flags integrity failure when source reference is mismatched in quality report | PASS | 0.23 ms |
| `PERS-OCR-037` | ISS-EXT-002 | Confirms active knowledgeService.ts:559 was NOT modified (ISS-EXT-002 remains OPEN) | PASS | 0.61 ms |
| `PERS-OCR-038` | Governance | Blocks actual corporate document persistence unconditionally | PASS | 0.30 ms |
| `PERS-OCR-039` | Governance | Rejects synthetic production fallback when allowSyntheticInIsolatedTest is false | PASS | 0.22 ms |
| `PERS-OCR-040` | Policy | Confirms PPTX upload remains disabled in policy and rejected without double gate | PASS | 3.66 ms |
