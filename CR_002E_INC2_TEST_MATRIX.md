# CR-002E Increment 2 — Automated Test Matrix (`PDF-001`..`PDF-030`)

**Suite File:** `tests/cr002e.pdfAdapter.test.ts` · **Fixtures:** `tests/fixtures/syntheticPdfBuilder.ts`  
**Standalone Run:** `30 / 30 PASS` (`2753.85 ms`, `0 fail`)

| Test ID | Description | Fixture / Input | Result |
| :--- | :--- | :--- | :---: |
| `PDF-001` | Parser initialization (`pdfjs-dist@6.5.438` legacy module & verified config) | Module load | **PASS** |
| `PDF-002` | Single-page native text extraction | `buildSinglePageNativeTextPdf()` | **PASS** |
| `PDF-003` | Multi-page native text extraction preserving page order | `buildMultiPageNativeTextPdf(3)` | **PASS** |
| `PDF-004` | Physical page count validation | `buildMultiPageNativeTextPdf(4)` | **PASS** |
| `PDF-005` | Content block generation (no fake headings/tables) | `buildSinglePageNativeTextPdf()` | **PASS** |
| `PDF-006` | Structured content validation (`validateStructuredContent`) | `buildMultiPageNativeTextPdf(2)` | **PASS** |
| `PDF-007` | Accurate 1-based `physicalPageIndex` | `buildMultiPageNativeTextPdf(3)` | **PASS** |
| `PDF-008` | Displayed page label (`Cover`, `i`, `ii`, `1`, `2`) | `buildPageLabelPdf()` | **PASS** |
| `PDF-009` | Strictly increasing content block sequence order | `buildMultiPageNativeTextPdf(3)` | **PASS** |
| `PDF-010` | Every content block maps to a valid source reference | `buildPageLabelPdf()` | **PASS** |
| `PDF-011` | Document ID and version ID binding | `doc-ver-99` / `v4` | **PASS** |
| `PDF-012` | SHA-256 binding and mismatch rejection | Wrong SHA-256 | **PASS** |
| `PDF-013` | Embedded metadata extraction (`Title`, `Author`, `Subject`, `Keywords`, dates, `Creator`, `Producer`) | `buildMetadataPdf()` | **PASS** |
| `PDF-014` | Missing metadata kept strictly `null`/`[]` | `buildSinglePageNativeTextPdf()` | **PASS** |
| `PDF-015` | Governance metadata protected from overwrite + discrepancy detection | `buildMetadataPdf()` | **PASS** |
| `PDF-016` | Factual quality counters (no hardcoded `0.92` or confidence score) | `buildSinglePageNativeTextPdf()` | **PASS** |
| `PDF-017` | Empty page marked `NEEDS_REVIEW` (not mislabeled as scanned) | `buildEmptyPagePdf()` | **PASS** |
| `PDF-018` | Image-only page indication (`OCR_REQUIRED`) | `buildImageOnlyPdf()` | **PASS** |
| `PDF-019` | Mixed text/image page detection (`MIXED_CONTENT_PAGE`) | `buildMixedTextImagePdf()` | **PASS** |
| `PDF-020` | Valid OCR handover request generation (`ind`, `eng`) | `buildImageOnlyPdf()` | **PASS** |
| `PDF-021` | Corrupted PDF rejection (`PDF_CORRUPTED_OR_INVALID`) | `buildCorruptedPdf()` | **PASS** |
| `PDF-022` | Password-protected/encrypted PDF rejection (`PDF_PASSWORD_PROTECTED`) | `buildPasswordProtectedPdf()` | **PASS** |
| `PDF-023` | Empty file, non-PDF header, and unsupported format rejection | Empty / text / `docx` | **PASS** |
| `PDF-024` | `maxPages`, `maxFileSizeBytes`, `maxExtractedChars`, `maxContentBlocks` limits | `buildMultiPageNativeTextPdf(6)` | **PASS** |
| `PDF-025` | Parser timeout and `AbortSignal` cancellation with cleanup | Delay hook + `AbortController` | **PASS** |
| `PDF-026` | Sanitized parser error (no URL/token/content leak) | Synthetic token URL garbage | **PASS** |
| `PDF-027` | External resource fetching prevention (`fetchCalls === 0`) | `buildExternalResourcePdf()` | **PASS** |
| `PDF-028` | Embedded `OpenAction` JS execution prevention | `buildEmbeddedJsPdf()` | **PASS** |
| `PDF-029` | Actual document processing blocked & PPTX upload disabled | `isActualDocument: true` + `storagePolicy` | **PASS** |
| `PDF-030` | Extracted content not auto-published as verified knowledge | `evaluateExtractionKnowledgeEligibility()` | **PASS** |

*Note: Table extraction (`supportsTableExtraction: false`), OS-level subprocess CPU isolation, DOCX parsing, PPTX parsing, OCR execution, and live document processing remain `DEFERRED` / `BLOCKED` / `NOT TESTED`.*
