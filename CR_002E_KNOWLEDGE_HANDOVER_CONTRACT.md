# ARFF CORE — `CR-002E` Knowledge Indexing Handover Contract

**Sumber Implementasi:** `KnowledgeIndexingHandoverRecord` & `evaluateExtractionKnowledgeEligibility()` (`shared/extractionContract.ts`).  
**Prinsip:** **`EXTRACTED CONTENT IS NOT AUTOMATICALLY VERIFIED KNOWLEDGE.`** (Tanpa vector DB, embedding, atau AI Provider.)

## Syarat Wajib Kelayakan (`AND`)
- `extractionStatus === 'EXTRACTED'`
- `fileSecurityStatus === 'CLEAN'`
- `approvalStatus === 'APPROVED'`
- `validityStatus === 'ACTIVE'`
- `publicationStatus === 'PUBLISHED'`
- `sourceFileSha256` & `extractionOutputChecksum` valid (64-hex SHA-256)
- `validateSourceReference()` lulus untuk `documentId`, `versionId`, dan `sourceFileSha256`.

Hasil ekstraksi berstatus `DRAFT` / `NOT_VERIFIED` / `NOT_PUBLISHED` **ditolak** dari publikasi pengetahuan (`EXTC-030`).
