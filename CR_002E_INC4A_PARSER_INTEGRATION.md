# CR-002E Increment 4A — Parser Integration

## Integrated Adapters (Unmodified Source Files)

| Format | Adapter | Subprocess Status | Notes |
|---|---|---|---|
| **PDF** | `PDFExtractionAdapter` (`pdfjs-dist@6.5.438`) | **INTEGRATED (Synthetic Only)** | Runs inside `parserIsolationWorker.ts`; preserves physical page index and displayed page labels (`ISO-035`, `ISO-037`). PDF table extraction remains `DEFERRED`. |
| **DOCX** | `DOCXExtractionAdapter` (`yauzl@3.4.0` + `fast-xml-parser@5.12.2`) | **INTEGRATED (Synthetic Only)** | Runs inside `parserIsolationWorker.ts`; preserves structural locators without fake page numbers (`ISO-036`, `ISO-038`). Merged/nested table limitations remain open. |
| **PPTX** | None (Interface ready only) | **DISABLED / REFUSED** | Orchestrator rejects with `PPTX_UPLOAD_AND_PROCESSING_DISABLED`; worker also refuses with `PPTX_PARSER_NOT_IMPLEMENTED` (`ISO-039`). `shared/storagePolicy.ts` remains `uploadEnabled: false`, `processingSupported: false`. |

## Preserved Adapter Boundaries

- Neither `server/services/pdfExtractionAdapter.ts` nor `server/services/docxExtractionAdapter.ts` was modified in Increment 4A.
- `server/services/knowledgeService.ts` was not modified (`ISS-EXT-002` hardcoded `extractionQualityScore: 0.92` remains open).
- Synthetic isolated execution cannot authorize actual corporate documents or enable PPTX upload (`ISO-039`, `ISO-040`).

## Observed End-to-End Subprocess Execution Timing

- PDF synthetic extraction (spawn + ESM load + parse + IPC + cleanup): ~`2.65–2.95 s` (`peakRssBytes ~508–512 MB`).
- DOCX synthetic extraction (spawn + ESM load + parse + IPC + cleanup): ~`0.34–0.41 s` (`peakRssBytes ~163–168 MB`).
