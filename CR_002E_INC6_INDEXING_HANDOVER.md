# ARFF CORE — CR-002E Increment 6: Knowledge Indexing Handover

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `evaluateKnowledgeIndexingHandover()` (`server/services/ocrAndIndexingHandover.ts`)  
**SHA-256:** `9219a60ee593cba1fe8c4592c41330f2b982c9d51c30d668268ab48b9653bffb`  
**Active Indexing / Embeddings / Vector DB / AI API:** **`DEFERRED — NOT AUTHORIZED`**

---

## 1. Strict Gate Checks Before Indexing Eligibility

1. `persistenceState === 'READ_BACK_VERIFIED'` (persisting alone never auto-activates indexing, `PERS-OCR-031`).
2. `factualQuality.integrityValidationPassed === true` and `extractionStatus === 'EXTRACTED'`.
3. Valid SHA-256 digests (`sourceFileSha256`, `contentChecksumSha256`).
4. Validated `SourceReference` bound to `documentId`, `versionId`, and `sourceFileSha256`.
5. Active non-historical version (`isActiveVersion === true && !isHistorical`, `PERS-OCR-024`).
6. Canonical lifecycle separation: `fileSecurityStatus === 'CLEAN'`, `approvalStatus === 'APPROVED'`, `validityStatus === 'ACTIVE'`, `publicationStatus === 'PUBLISHED'` (`PERS-OCR-032`).
7. Airport scope match (`allowedAirportScope.includes(airportCode)`).
8. Confidentiality: `null` rejected; `L3_RESTRICTED` / `L4_CONFIDENTIAL` require `hasRestrictedDocumentClearance` (`PERS-OCR-034`).
9. Speaker notes blocked unless `speakerNotesAuthorized === true` (`PERS-OCR-033`).
10. Format policy (`shared/storagePolicy.ts`): `.pdf`, `.docx`, and `.pptx` currently have `publishable: false` and `aiSourceEligible: false`, resulting in `DEFERRED_POLICY_BLOCKED` even when all other checks pass (`PERS-OCR-032`).

## 2. Hardcoded Non-Activation Invariants

Every `IndexingHandoverEvaluation` returns:
- `vectorCreated: false`
- `embeddingCreated: false`
- `aiProviderCalled: false`
