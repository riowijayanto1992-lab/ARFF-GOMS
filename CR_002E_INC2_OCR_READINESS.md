# CR-002E Increment 2 — OCR Readiness

**OCR Execution Status:** **DEFERRED** (no Tesseract installed, no OCR API activated, USD 0).

## 1. Factual Page Classification Rules

`PDFExtractionAdapter` inspects both `getTextContent()` and `getOperatorList()` (image drawing operators: `paintImageXObject`, `paintInlineImageXObject`, `paintImageMaskXObject`, `paintImageXObjectRepeat`, `paintImageMaskXObjectRepeat`):

| Condition | Classification | `ocrCandidate` | `ocrReason` | `reviewStatus` | Extraction Status Effect |
| :--- | :--- | :---: | :--- | :--- | :--- |
| Text > 0, Images = 0 | `NATIVE_TEXT` | `false` | `null` | `OK` | `EXTRACTED` (if all pages) |
| Text > 0, Images > 0 | `MIXED_TEXT_IMAGE` | `true` | `MIXED_CONTENT_PAGE` | `OCR_CANDIDATE` | `PARTIAL` |
| Text = 0, Images > 0 | `IMAGE_ONLY` | `true` | `IMAGE_ONLY_PDF` | `OCR_CANDIDATE` | `OCR_REQUIRED` (if all) / `PARTIAL` |
| Text = 0, Images = 0 | `EMPTY_PAGE_NEEDS_REVIEW` | `false` | `null` | `NEEDS_REVIEW` | `PARTIAL` |

## 2. Guardrail Against False Scanned Claims

Blank pages with **no image operators** are intentionally **NOT** labeled as scanned PDFs (`PDF-017`). Instead, they are recorded as `EMPTY_PAGE_NEEDS_REVIEW` with factual indicator `PAGE_{n}_EMPTY_TEXT_NEEDS_REVIEW`.

## 3. OCR Handover Records (`PDF-020`)

For each `OCR_CANDIDATE` page, the adapter emits an `OcrHandoverRequest` validated via `validateOcrHandoverRequest()` containing `documentId`, `versionId`, `sourceFileSha256`, `sourceReference`, `ocrRequiredLocation`, `ocrRequiredReason`, `requestedLanguages` (default `['ind', 'eng']`), `processingStatus: 'OCR_REQUIRED'`, `securityClearanceReference`, and `confidentialityLevel`. No OCR job is executed.
