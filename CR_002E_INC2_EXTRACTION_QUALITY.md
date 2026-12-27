# CR-002E Increment 2 — Extraction Quality Indicators

**Policy:** Factual counters only. Zero hardcoded confidence scores, zero percentage accuracy claims without ground truth.

## 1. Canonical & Diagnostic Indicators

| Indicator | Location | Type / Basis |
| :--- | :--- | :--- |
| `totalPageCount` | `diagnostics` | Physical pages reported by `pdfDocument.numPages` |
| `successfullyProcessedPageCount` | `diagnostics` | Pages completed inside extraction loop |
| `extractedCharacterCount` | `quality` | Exact count of characters across extracted text lines |
| `extractedWordCount` | `quality` | Whitespace-delimited token count across extracted text lines |
| `extractedBlockCount` | `quality` | Total `contentBlocks` emitted (`PARAGRAPH` + placeholders + OCR blocks) |
| `emptyTextPageCount` | `diagnostics` | Pages with 0 extracted text characters |
| `imageOnlyPageCount` | `diagnostics` | Pages with 0 text chars and `>= 1` image operators |
| `mixedTextImagePageCount` | `diagnostics` | Pages with `>= 1` text chars and `>= 1` image operators |
| `ocrCandidatePageCount` | `diagnostics` | Sum of `imageOnlyPageCount + mixedTextImagePageCount` |
| `extractionWarningCount` | `diagnostics` | Exact length of `quality.extractionWarnings` |
| `missingContentIndicators` | `quality` | Explicit per-page markers for image-only or empty pages |
| `sourceReferenceIntegrityValid` | `diagnostics` | Result of `validateStructuredContent()` |

## 2. Outstanding Issue `ISS-EXT-002`

- Existing legacy code at `server/services/knowledgeService.ts:559` still contains hardcoded `extractionQualityScore: 0.92` for manual `contentText` chunking.
- **Status:** **OPEN — DEFERRED TO INCREMENT 5/6** (untouched in Increment 2 per scope restriction).
- `PDFExtractionAdapter` does **NOT** emit `extractionQualityScore` or `confidenceScore` (verified by `PDF-016`).
