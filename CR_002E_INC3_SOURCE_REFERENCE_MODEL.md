# CR-002E Increment 3 — DOCX Source Reference Model

Every content block emitted by `DOCXExtractionAdapter` carries a validated `SourceReference` with a `DocxSourceLocator` (schema `cr-002e-v1.0`).

| Field | Rule |
| :--- | :--- |
| `documentId`, `versionId`, `sourceFileSha256` | Strictly bound to request & verified SHA-256 bytes (`DOCX-019`, `DOCX-020`) |
| `locator.format` | `'docx'` |
| `locator.sectionIndex` | 0-based section index incremented on `w:sectPr` (`DOCX-017`) |
| `locator.headingHierarchy` | Active heading path from `styles.xml` (`DOCX-016`) |
| `locator.paragraphIndex` | 0-based structural paragraph counter |
| `locator.tableIndex`, `rowIndex`, `colIndex` | Present on `TABLE` / `TABLE_CELL` blocks (`DOCX-010`, `DOCX-018`) |
| `locator.part` | `'body' \| 'header' \| 'footer'` (`DOCX-012`, `DOCX-013`) |
| `pageNumber` / `physicalPageIndex` | **STRICTLY ABSENT / FORBIDDEN** (`DOCX-021`) |

DOCX citations reference document structure only—never fabricated pagination, clauses, or guessed regulation numbers.
