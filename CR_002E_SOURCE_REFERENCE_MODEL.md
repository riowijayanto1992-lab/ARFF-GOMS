# ARFF CORE — `CR-002E` Source Reference Model

**Sumber Implementasi:** `shared/extractionContract.ts` (`validateSourceReference`).

| Format | Locator Spesifik | Validasi Ketat |
| --- | --- | --- |
| **PDF** | `physicalPageIndex` (≥1), `displayedPageLabel`, `blockIndex` (≥0), `charOffsetStart/End` | Tolak index halaman `< 1` atau offset terbalik |
| **DOCX** | `sectionIndex`, `headingHierarchy[]`, `paragraphIndex`, opsional `tableIndex/rowIndex/colIndex`, `part` | **Tolak keras** `pageNumber` / `physicalPageIndex` fiktif (`DOCX_FABRICATED_PAGE_NUMBER_FORBIDDEN`) |
| **PPTX** | `slideNumber` (≥1), `shapeRef`, `textBlockIndex`, opsional `speakerNotesRef` | Tolak slide `< 1` atau `shapeRef` kosong |

Setiap `SourceReference` wajib terikat pada `documentId`, `versionId`, `sourceFileSha256` (64-hex), dan `blockId`.
