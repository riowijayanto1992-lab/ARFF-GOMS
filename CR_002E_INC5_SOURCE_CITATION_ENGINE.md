# ARFF CORE — CR-002E Increment 5: Source Citation Engine

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Environment:** Non-Production Synthetic Only  
**Module:** `server/services/sourceCitationEngine.ts`  
**SHA-256:** `060452cbb4f2a19dad11bda137394ce7308be5518f153611486c9554a8aeab24`

---

## 1. Five-Stage Strict Separation

`evaluateCitationAndKnowledgeEligibility()` explicitly outputs five independent booleans:

1. `extracted` — `extractionStatus === 'EXTRACTED' || 'PARTIAL'`
2. `sourceReferenceValid` — output of `validateCitationAgainstExtraction()`
3. `citationEligible` — extracted + valid ref + authorized actor + airport scope + confidentiality allowed + `fileSecurityStatus === 'CLEAN'` + `approvalStatus === 'APPROVED'` + not speaker note + not revoked/expired + not historical (unless `allowHistoricalAccess === true`)
4. `knowledgePublicationEligible` — `EXTRACTED` (strict, not `PARTIAL`) + valid ref + `CLEAN` + `APPROVED` + `PUBLISHED` + `ACTIVE` + latest version + not speaker note + `L1_PUBLIC | L2_INTERNAL` + `storagePolicy.publishable === true`
5. `aiSourceEligible` — `knowledgePublicationEligible && storagePolicy.aiSourceEligible === true`

Under current `shared/storagePolicy.ts` (SHA-256 `93f1875036bd210777777f79b8d54426c3047467edaf52ecbdebb5343d5572a6`), `.pdf`, `.docx`, and `.pptx` all have `publishable: false` and `aiSourceEligible: false`. Therefore, even a clean approved published synthetic citation has `citationEligible: true`, `knowledgePublicationEligible: false`, and `aiSourceEligible: false` (`SEC-CIT-038`).

## 2. Anti-Fabrication Validation (`validateCitationAgainstExtraction`)

- Required fields present (`citationId`, `documentId`, `versionId`, `blockId`).
- Valid SHA-256 hex matching `extraction.identity.sourceFileSha256`.
- Exact match on `extractionSchemaVersion` (`cr-002e-v1.0`), `extractionId`, `extractorIdentity`, `extractorVersion`, `documentId`, `versionId`, and `airportCode`.
- Canonical `validateSourceReference()` check from `shared/extractionContract.ts`.
- Block existence check (`CITATION_BLOCK_NOT_FOUND_IN_EXTRACTION`) and `block.sourceRefId === citation.sourceReference.referenceId`.
- Strict speaker-note flag parity (`CITATION_SPEAKER_NOTE_MISCLASSIFIED` / `CITATION_VISIBLE_BLOCK_MARKED_AS_NOTE`).
- Normalized substring verification: supplied `quoteText` must actually appear inside the referenced block (`CITATION_QUOTE_NOT_IN_SOURCE`).

## 3. Format-Specific Verification

| Format | Enforced Constraints | Failure Codes | Verified Tests |
|---|---|---|---|
| **PDF** | `physicalPageIndex <= documentMetadata.pageCount` | `PDF_FICTITIOUS_PAGE_NUMBER` | `SEC-CIT-021`, `SEC-CIT-022` |
| **DOCX** | Rejects fabricated `pageNumber`/`physicalPageIndex` (via `validateSourceReference`); validates `tableIndex`, `rowIndex < rowCount`, `colIndex < columnCount` | `DOCX_FICTITIOUS_TABLE_INDEX`, `DOCX_FICTITIOUS_ROW_INDEX`, `DOCX_FICTITIOUS_COL_INDEX` | `SEC-CIT-023`, `SEC-CIT-024` |
| **PPTX** | `slideNumber <= documentMetadata.slideCount`; `speakerNotesRef` matches `/^ppt\/notesSlides\/[^/]+\.xml#.+$/i` **only** on `SPEAKER_NOTE` blocks; visible blocks must have null/undefined `speakerNotesRef` | `PPTX_FICTITIOUS_SLIDE_NUMBER`, `PPTX_SPEAKER_NOTE_REF_MISSING_OR_INVALID`, `PPTX_VISIBLE_CONTENT_HAS_NOTES_REF` | `SEC-CIT-025`, `SEC-CIT-026` |

## 4. Historical vs Active Versions

`SUPERSEDED`, `ARCHIVED`, or non-latest versions are never silently treated as active:
- Without `allowHistoricalAccess: true`, `citationEligible` is `false` (`HISTORICAL_OR_SUPERSEDED_VERSION`) and `authorizeCitationAccess()` returns `[HISTORICAL_VERSION_RESTRICTED]`.
- With `allowHistoricalAccess: true`, `historicalOnly: true` is returned along with `historicalBadge: "HISTORIS (<validityStatus>)"` (`SEC-CIT-031`).
- `REVOKED` and `EXPIRED` are never eligible (`VALIDITY_NOT_ELIGIBLE:<status>`).
