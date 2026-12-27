# ARFF CORE — CR-002E Increment 5: Lifecycle Integration (CR-002C)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only (In-Memory Adapter — Not Connected to Live Firestore/Storage)  
**Module:** `server/services/extractionLifecycleAdapter.ts`  
**SHA-256:** `4111dce39da59ddc29410cd10ee180aacf7a06c438af784eb127ea380daeb4ca`  
**Canonical Contract:** `shared/documentLifecycle.ts` (SHA-256: `1e05fb54d69f40d3c5c0736bf0a120ad339e3fa7232760fbd55388f6d4c532e9`)

---

## 1. Five-Dimension Status Preservation

`SyntheticExtractionLifecycleAdapter` preserves strict independence of the five canonical CR-002C dimensions:

1. `fileSecurityStatus` (default: `QUARANTINED`)
2. `processingStatus` (default: `NOT_STARTED`)
3. `approvalStatus` (default: `DRAFT`)
4. `validityStatus` (default: `NOT_VERIFIED`)
5. `publicationStatus` (default: `NOT_PUBLISHED`)

## 2. Guarded Operations

| Operation | Canonical Rule Reused | Guarantee | Verification |
|---|---|---|---|
| `transitionSecurity(docId, target)` | `canTransitionSecurity()` | Rejects illegal transitions; fails closed if audit write unavailable | `SEC-CIT-037` |
| `recordExtractionOutcome(...)` | `mapExtractionStatusToCanonicalProcessing()`, `ALLOWED_PROCESSING_TRANSITIONS` | Updates `processingStatus` **only**; never modifies `approvalStatus`, `validityStatus`, or `publicationStatus`; `publishable` hardcoded `false` | `SEC-CIT-033`, `SEC-CIT-034` |
| Duplicate `extractionId` guard | In-memory `extractions` map | Returns `DUPLICATE_EXTRACTION_REJECTED` without mutating state | `SEC-CIT-035` |
| Late-result rejection | `activeTimedOutExecutions` set | Rejects results arriving after `markExecutionTimedOut(executionId)` (`LATE_RESULT_REJECTED`) | `SEC-CIT-035` |
| `replaceVersion(docId, newVersionId)` | Full clearance reset | Marks all prior extraction records `activeForCitation = false`; resets status to `QUARANTINED / NOT_STARTED / DRAFT / NOT_VERIFIED / NOT_PUBLISHED` | `SEC-CIT-036` |
| Audit write failure | `writeAudit()` returns `false` | Returns `AUDIT_WRITE_FAILED_FAIL_CLOSED` with **zero** state mutation | `SEC-CIT-037` |

## 3. Isolation Notice

`SyntheticExtractionLifecycleAdapter` is an isolated non-production adapter for automated verification only. It does **not** touch live Firestore collections, `server/services/knowledgeService.ts`, live Storage buckets, or active document upload endpoints.
