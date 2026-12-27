# ARFF CORE — CR-002E Increment 6: Persistence Orchestrator

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `ExtractionPersistenceOrchestrator` (`server/services/extractionPersistenceOrchestrator.ts`)  
**SHA-256:** `2177c9ef7aec027846328166dd812e6cfa51c342f1f85be0b4f94bec99e2e58e`

---

## 1. Staged Persistence Workflow

1. **Pre-flight Validation:** Rejects `isActualDocument: true`, missing `allowSyntheticInIsolatedTest`, disabled `.pptx` without double gate, non-`CLEAN` security status, missing identity fields, invalid SHA-256, schema mismatch, or invalid structured content (`PERS-OCR-005`, `021`, `038`, `039`, `040`).
2. **Idempotency & Duplicate Check:** Deterministic SHA-256 key over `documentId|versionId|sourceFileSha256|extractorIdentity|extractorVersion|extractionSchemaVersion`. Existing match returns `duplicateSkipped: true` (`PERS-OCR-009`). Conflicting `extractionId` with a different hash fails with `DUPLICATE_EXTRACTION_ID_CONFLICT` (`PERS-OCR-010`).
3. **Factual Quality Evaluation:** Computes `FactualQualityReport` via `evaluateFactualExtractionQuality()` (zero hardcoded score).
4. **Deterministic Serialization & Size Guard:** Serializes `StoredExtractionContentPayload`, computes outer SHA-256, enforces `maxContentBytes`.
5. **Stage 1 — Private Storage Write:** Writes JSON with controlled retry (`maxRetryAttempts` bounded `1..3`), auditing every retry (`PERS-OCR-011`).
6. **Stage 2 — Pre-Commit Read-Back Check:** Re-reads staged JSON and verifies SHA-256 before writing metadata. Failure quarantines the object and returns `FAILED_CHECKSUM`.
7. **Stage 3 — Metadata Commit:** Writes bounded `HybridExtractionMetadataRecord` with controlled retry. Failure records the orphan path and returns `FAILED_PARTIAL` (`publishable: false`, `PERS-OCR-012`).
8. **Stage 4 — Final Read-Back Verification:** Confirms both metadata and object exist with matching SHA-256. Marks prior versions `SUPERSEDED` (preserving historical records) and transitions new record to `READ_BACK_VERIFIED` (`PERS-OCR-022`).

## 2. Guarantees

- `distributedAtomicTransactionClaimed: false` always.
- `publishable: false` always.
- Persistence success never sets `indexed: true` or auto-activates indexing (`PERS-OCR-031`).
- Every allow, deny, retry, and reconciliation event emits an audit trail entry linked by `auditCorrelationId`.
