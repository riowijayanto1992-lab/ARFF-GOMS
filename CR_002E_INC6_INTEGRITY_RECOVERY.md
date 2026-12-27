# ARFF CORE — CR-002E Increment 6: Integrity, Partial Failure & Recovery

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only

---

## 1. Failure Modes & Verified Recovery Controls

| Scenario | State / Response | Recovery Behavior | Test ID |
|---|---|---|---|
| Transient storage write failure | Controlled retry (`1..3` attempts) | Audits `RETRY`; succeeds on subsequent attempt without duplicate | `PERS-OCR-011` |
| Metadata commit fails after storage write | `FAILED_PARTIAL`, `publishable: false` | Orphan storage path recorded in `orphanDetectedPaths` and audit trail; never exposes partial record | `PERS-OCR-012` |
| Orphan object detected during reconciliation | `reconcileOrphans()` | Quarantines orphan object (`quarantined: true`) — **never** permanently auto-deletes | `PERS-OCR-013` |
| Dangling metadata (missing storage object) | `danglingMetadataIds` populated | Reported in `ReconciliationReport` for manual governance investigation | `PERS-OCR-014` |
| Tampered object bytes after commit | `READ_BACK_CHECKSUM_MISMATCH` | `retrieveAuthorizedContent()` fails closed (`allowed: false`, `integrityVerified: false`) | `PERS-OCR-015` |
| Uncommitted state access (`CONTENT_STAGED`) | `UNCOMMITTED_OR_UNAVAILABLE_STATE` | Access denied prior to reading content bytes | `PERS-OCR-016` |
| StorageRef/metadata version mismatch | `STORAGE_REF_METADATA_BINDING_MISMATCH` | Access denied prior to reading content bytes | `PERS-OCR-025` |
| Duplicate execution (same key) | `duplicateSkipped: true` | Returns existing record without duplicating metadata or storage object | `PERS-OCR-009` |
| Duplicate `extractionId` (different hash) | `DUPLICATE_EXTRACTION_ID_CONFLICT` | Rejected without overwriting committed record | `PERS-OCR-010` |

## 2. Retention Policy Status

`PROVISIONAL_NO_AUTO_DELETE`: Quarantined orphans, invalidated records, and superseded historical versions are preserved until PT Angkasa Pura Indonesia ratifies an official retention schedule.

## 3. Non-Production Recovery Boundary

Reconciliation runs strictly against the isolated synthetic repositories. Live Firestore/Storage recovery jobs, TTL policies, and automated cleanup cron tasks remain **NOT AUTHORIZED**.
