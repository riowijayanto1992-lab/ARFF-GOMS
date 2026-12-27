# ARFF CORE — CR-002E Increment 6: Metadata Repository

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `SyntheticFirestoreMetadataRepository` (`server/services/extractionPersistenceRepositories.ts`)  
**SHA-256:** `2f69e36170cbaf45a36b00f9a132879f56d33d3dc5d1414dfdf6a903d79ca2b2`

---

## 1. Persisted Metadata Fields (`HybridExtractionMetadataRecord`)

- Identity & Binding: `extractionId`, `documentId`, `versionId`, `airportCode`, `sourceFileSha256`, `format`, `idempotencyKey`.
- Schema & Parser: `metadataSchemaVersion` (`cr-002e-inc6-persist-v1`), `extractionSchemaVersion` (`cr-002e-v1.0`), `extractionStatus`, `parserIdentity`, `parserVersion`, `extractionTimestamp`.
- Security & Confidentiality: `confidentialityLevel` (`L1_PUBLIC | L2_INTERNAL | L3_RESTRICTED | L4_CONFIDENTIAL | null`), `fileSecurityStatus`.
- Storage Pointer & Integrity: `contentChecksumSha256`, `contentStorageRef` (`PRIVATE_OBJECT_STORAGE`, validated path, generation, size, digest).
- Factual Quality Summary: `scoreBasis: 'FACTUAL_INDICATORS_ONLY'`, `accuracyPercentage: null`, `hardcodedQualityScore: null`, unit/block/ref/unsupported/missing/warning/OCR counts, `integrityValidationPassed`, `needsManualReview`.
- Handover & Governance Flags: `ocrHandoverStatus`, `indexingHandoverStatus`, `persistenceState`, `isActiveVersion`, `isHistorical`, `publishable: false`, `indexed: false`, `retentionPolicyStatus: 'PROVISIONAL_NO_AUTO_DELETE'`.
- Traceability: `attemptCount`, `auditCorrelationId`, `createdAt`, `updatedAt`, `invalidatedAt`, `invalidationReason`.

## 2. Guardrails Verified

- Rejects embedding full `structuredContent` (`METADATA_MUST_NOT_EMBED_FULL_CONTENT`, `PERS-OCR-002`).
- Validates `contentStorageRef.storagePath` against `airportCode` before storing.
- Deep-clones records on write and read (`structuredClone`) to prevent reference mutation leaks.
- `getAuthorizedMetadata()` enforces default-DENY actor/RBAC (`documents.read`), airport scope, `fileSecurityStatus === 'CLEAN'`, confidentiality (`null`/`L3`/`L4`), historical opt-in, and invalidation checks (`PERS-OCR-018`).
- Prior versions are marked `SUPERSEDED` (`isActiveVersion: false`, `isHistorical: true`) without overwriting or deleting historical records (`PERS-OCR-022`).
- Zero live Firestore writes or collections created.
