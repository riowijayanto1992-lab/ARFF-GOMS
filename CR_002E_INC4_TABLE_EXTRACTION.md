# CR-002E Increment 4 — Table Extraction

## Implemented Representation

- Parent **`TABLE`** content block (`tableId`, `rowCount`, `columnCount`, `sourceRefId`)
- Child **`TABLE_CELL`** content blocks (`parentBlockId` pointing to parent `TABLE`, `tableId`, `rowIndex`, `colIndex`, `content`, `sourceRefId`)
- Canonical `StructuredTable` entry referencing `cellBlockIds` and parent `sourceRefId`
- Empty cells preserved deterministically (empty string `""`) without dropping column alignment

## Edge-Case Detection & Limitations

| Case | Behavior | Extraction Status |
|---|---|---|
| Basic rectangular table | Extracts all rows, cells, and empty cells (`PPTX-011`, `PPTX-012`) | `EXTRACTED` |
| Horizontal merge (`gridSpan > 1` or `hMerge="1"`) | Emits `TABLE_MERGED_CELLS_PARTIAL_S<n>_T<t>` warning (`PPTX-013`) | `PARTIAL` |
| Vertical merge (`rowSpan > 1` or `vMerge="1"`) | Emits `TABLE_MERGED_CELLS_PARTIAL_S<n>_T<t>` warning (`PPTX-013`) | `PARTIAL` |
| Nested table (`a:tbl` inside `a:tc`) | Emits `TABLE_NESTED_STRUCTURE_UNSUPPORTED_S<n>_T<t>` warning | `PARTIAL` |
| Complex table formatting / styling | Not interpreted (plain text extraction only) | Limitation documented |

## Honest Caveat

Table extraction is verified only on synthetic fixtures (`PPTX-011`..`PPTX-013`). Perfect accuracy on complex real-world presentations is **NOT** claimed without ground-truth evaluation.
