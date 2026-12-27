# CR-002E Increment 3 — Automated Test Matrix (`DOCX-001`..`DOCX-036`)

**Suite:** `tests/cr002e.docxAdapter.test.ts` · **Fixtures:** `tests/fixtures/syntheticDocxBuilder.ts`  
**Standalone Run:** **`36 / 36 PASS`** (`934.08 ms`, `0 fail`)

| ID | Description | Status |
| :--- | :--- | :---: |
| `DOCX-001` | Parser initialization & capability check (`supportsPageLocator: false`) | **PASS** |
| `DOCX-002` | Valid OOXML package & incomplete package rejection | **PASS** |
| `DOCX-003` | Paragraph extraction in source order | **PASS** |
| `DOCX-004` | Heading hierarchy from `styles.xml` | **PASS** |
| `DOCX-005` | Section structure across `w:sectPr` boundaries | **PASS** |
| `DOCX-006` | Ordered list extraction (`numFmt`) | **PASS** |
| `DOCX-007` | Unordered bullet list extraction (`numFmt`) | **PASS** |
| `DOCX-008` | Strictly increasing content block sequence order | **PASS** |
| `DOCX-009` | `TABLE` and `TABLE_CELL` extraction | **PASS** |
| `DOCX-010` | Row/col/table indices & `parentBlockId` binding | **PASS** |
| `DOCX-011` | Merged cells (`gridSpan` / `vMerge`) without text duplication (`PARTIAL`) | **PASS** |
| `DOCX-012` | Header extraction (`part: 'header'`) | **PASS** |
| `DOCX-013` | Footer extraction (`part: 'footer'`) | **PASS** |
| `DOCX-014` | Embedded `core.xml` / `app.xml` metadata (`pageCount: null`) | **PASS** |
| `DOCX-015` | Governance metadata protected + discrepancy reported | **PASS** |
| `DOCX-016` | Paragraph locator with `headingHierarchy` | **PASS** |
| `DOCX-017` | Section locator (`sectionIndex`) | **PASS** |
| `DOCX-018` | Table locator & structured content validation | **PASS** |
| `DOCX-019` | `documentId` and `versionId` binding | **PASS** |
| `DOCX-020` | SHA-256 binding & mismatch rejection | **PASS** |
| `DOCX-021` | Fictitious `pageNumber`/`physicalPageIndex` & `0.92` score absence | **PASS** |
| `DOCX-022` | Corrupted ZIP & invalid header rejection | **PASS** |
| `DOCX-023` | Archive entry count limit | **PASS** |
| `DOCX-024` | Streamed total decompressed byte limit | **PASS** |
| `DOCX-025` | Streamed compression ratio limit | **PASS** |
| `DOCX-026` | Path traversal rejection (`ZIP_PATH_TRAVERSAL`) | **PASS** |
| `DOCX-027` | Duplicate entry name rejection | **PASS** |
| `DOCX-028` | Malformed XML rejection | **PASS** |
| `DOCX-029` | DTD, `DOCTYPE`, and `ENTITY` rejection | **PASS** |
| `DOCX-030` | External relationship blocked (`fetchCalls === 0`) | **PASS** |
| `DOCX-031` | XML depth, byte size, and node count limits | **PASS** |
| `DOCX-032` | Macro-enabled content rejection (`vbaProject.bin`, `macroEnabled` ContentType) | **PASS** |
| `DOCX-033` | Embedded executable, nested archive & encrypted entry rejection | **PASS** |
| `DOCX-034` | Sanitized parser error (no token/URL/XML leak) | **PASS** |
| `DOCX-035` | Actual document processing blocked & PPTX upload disabled | **PASS** |
| `DOCX-036` | Extracted DOCX content not auto-published as knowledge | **PASS** |
