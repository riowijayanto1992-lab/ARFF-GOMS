# CR-002E Increment 3 — DOCX Table Extraction

## 1. Structural Representation

- Emits a parent `TABLE` block (`tableId`, `rowCount`, `columnCount`) and child `TABLE_CELL` blocks linked via `parentBlockId` (`DOCX-009`, `DOCX-010`).
- Each `TABLE_CELL` carries `tableIndex`, `rowIndex`, and logical `colIndex` in its `DocxSourceLocator`.

## 2. Complex Structure Handling (`DOCX-011`)

| Feature | Behavior |
| :--- | :--- |
| Basic rectangular tables | Extracted faithfully in row/cell order |
| Horizontal merge (`w:gridSpan`) | Logical column cursor advances by span; text is **NOT** duplicated; warning `MERGED_CELL_HORIZONTAL_*` emitted; status becomes `PARTIAL` |
| Vertical merge (`w:vMerge`) | Cell text retained only on defining row; warning `MERGED_CELL_VERTICAL_*` emitted; status becomes `PARTIAL` |
| Nested tables (`w:tbl` inside `w:tc`) | Warning `NESTED_TABLE_DETECTED_*` + `unsupportedContentIndicators`; status becomes `PARTIAL` |
| Empty cells | Preserved as `TABLE_CELL` with `content: ''` |
| Header row semantics & accuracy % | Not guessed; no percentage accuracy claimed without ground truth |
