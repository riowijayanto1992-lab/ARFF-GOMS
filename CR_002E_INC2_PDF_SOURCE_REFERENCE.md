# CR-002E Increment 2 — PDF Source Reference Integrity

Every extracted content block emitted by `PDFExtractionAdapter` is bound to a validated `SourceReference` carrying a `PdfSourceLocator`.

## 1. Required Reference Fields

| Field | Format / Rule |
| :--- | :--- |
| `referenceId` | `ref-{blockId}` (unique per block) |
| `documentId` | Bound to `ExtractionRequest.documentId` |
| `versionId` | Bound to `ExtractionRequest.versionId` |
| `sourceFileSha256` | Verified SHA-256 hex digest of actual `pdfBytes` |
| `blockId` | `pdf-{docId}-v{verId}-p{physicalPage}-{kind}{index}` |
| `locator.format` | `'pdf'` |
| `locator.physicalPageIndex` | 1-based physical page index (`1..numPages`) |
| `locator.displayedPageLabel` | Exact string from PDF `/PageLabels` or `null` (never fabricated) |
| `locator.blockIndex` | 0-based sequential index on the physical page |
| `sequenceOrder` | Strictly increasing global integer (`0..N-1`) |

## 2. Cover / Roman / Arabic Verification (`PDF-008`)

Tested against `buildPageLabelPdf()` with `/PageLabels << /Nums [0 << /P (Cover) >> 1 << /S /r >> 3 << /S /D /St 1 >>] >>`:

| Physical Index | Displayed Page Label |
| :---: | :---: |
| `1` | `Cover` |
| `2` | `i` |
| `3` | `ii` |
| `4` | `1` |
| `5` | `2` |

When `/PageLabels` is absent, `displayedPageLabel` stays `null` so downstream citations must reference the physical page index transparently without fabricating printed page numbers.

## 3. Integrity Enforcement

- Full output is verified with `validateStructuredContent()` before returning (`PDF-006`, `PDF-009`, `PDF-010`).
- Checksum mismatch throws `ExtractionError('CHECKSUM_MISMATCH', ..., 'INTEGRITY')` (`PDF-012`).
- Document/version mismatch throws `ExtractionError('DOCUMENT_VERSION_MISMATCH', ..., 'INTEGRITY')` (`PDF-011`).
