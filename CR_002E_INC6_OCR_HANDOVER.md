# ARFF CORE — CR-002E Increment 6: OCR Handover Contract

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `generateOcrHandoverRecords()` (`server/services/ocrAndIndexingHandover.ts`)  
**SHA-256:** `9219a60ee593cba1fe8c4592c41330f2b982c9d51c30d668268ab48b9653bffb`  
**Actual OCR Execution:** **`DEFERRED — NOT AUTHORIZED`** (zero Tesseract, OCR SDK, or OCR API installed)

---

## 1. Supported Candidate Reasons

Reuses canonical `OcrRequiredReason` (`IMAGE_ONLY_PDF`, `SCANNED_PAGE`, `MIXED_CONTENT_PAGE`, `EMPTY_EXTRACTION`) and extends handover classification for Increment 6:
- `IMAGE_PLACEHOLDER` → `NEEDS_REVIEW`, priority `LOW`
- `UNSUPPORTED_VISUAL_CONTENT` (charts, diagrams, SmartArt) → `NEEDS_REVIEW`, priority `NEEDS_REVIEW`
- `MANUAL_VERIFICATION_REQUIRED` → `NEEDS_REVIEW`, priority `MEDIUM`
- `UNKNOWN` (insufficient evidence to confirm OCR need) → `UNKNOWN`, priority `NEEDS_REVIEW`

## 2. Handover Record Fields (`OcrHandoverRecord`)

Each record binds: `handoverId`, `documentId`, `versionId`, `sourceFileSha256`, `sourceLocator`, `ocrCandidateReason`, `ocrStatus`, `priorityProposal`, `processingEligibility`, `confidentialityLevel`, `airportCode`, `grantsSecurityClearance: false`, `ocrExecuted: false`, `auditCorrelationId`, `notes`, `createdAt`.

## 3. Eligibility & Security Enforcement

| Condition | `processingEligibility` | `grantsSecurityClearance` | Test ID |
|---|---|---|---|
| `fileSecurityStatus !== 'CLEAN'` | `BLOCKED_SECURITY_CLEARANCE` | `false` | `PERS-OCR-030` |
| `isActualDocument === true` | `BLOCKED_ACTUAL_DOCUMENT` | `false` | — |
| `confidentialityLevel === null` or `L3_RESTRICTED` / `L4_CONFIDENTIAL` | `BLOCKED_CONFIDENTIALITY` | `false` | `PERS-OCR-030` |
| `ocrStatus === 'UNKNOWN' | 'NEEDS_REVIEW'` | `NEEDS_REVIEW` | `false` | `PERS-OCR-028`, `029` |
| Clean synthetic `L1`/`L2` `OCR_REQUIRED` | `ELIGIBLE_DEFERRED_NO_ENGINE` | `false` | `PERS-OCR-026`, `027` |

**Invariant:** Generating an OCR handover record **never** executes OCR (`ocrExecuted: false`) and **never** grants security clearance (`grantsSecurityClearance: false`).
