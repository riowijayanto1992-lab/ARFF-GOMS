# CR-002E Increment 4 — Test Matrix (`PPTX-001`..`PPTX-040`)

**File:** `tests/cr002e.pptxAdapter.test.ts`  
**Fixture Builder:** `tests/fixtures/syntheticPptxBuilder.ts` (reuses `buildZipBuffer`, zero new deps)  
**Actual Result:** **`40 / 40 PASS`**, `0 FAIL`, `0 SKIPPED`, `duration_ms: 3494.43 ms` (`3.49 s`).

| Test ID | Test Description | Status | Duration (ms) |
|---|---|---|---|
| PPTX-001 | Initializes adapter with canonical capabilities and no fake page locator | PASS | 1.55 |
| PPTX-002 | Parses valid OOXML presentation with schema `cr-002e-v1.0` | PASS | 47.65 |
| PPTX-003 | Extracts single-slide presentation accurately | PASS | 6.02 |
| PPTX-004 | Extracts multi-slide presentation across all slides | PASS | 8.61 |
| PPTX-005 | Verifies slide order strictly follows `presentation.xml` and relationships | PASS | 8.08 |
| PPTX-006 | Handles non-sequential slide filenames (`slide10.xml` before `slide2.xml`) | PASS | 11.09 |
| PPTX-007 | Extracts slide titles without fabricating missing titles | PASS | 6.26 |
| PPTX-008 | Extracts visible slide text as `SLIDE_TEXT` blocks | PASS | 7.86 |
| PPTX-009 | Extracts multiple distinct text boxes on same slide | PASS | 8.71 |
| PPTX-010 | Extracts bullet and numbered lists using canonical `LIST` block | PASS | 9.81 |
| PPTX-011 | Extracts basic table structure, rows, cells, and empty cells | PASS | 11.47 |
| PPTX-012 | Binds table cells to parent `tableBlockId` and valid source references | PASS | 8.80 |
| PPTX-013 | Detects merged cells and flags `PARTIAL` with extraction warning | PASS | 5.31 |
| PPTX-014 | Extracts speaker notes via relationship and skips placeholder noise | PASS | 8.11 |
| PPTX-015 | Strictly separates visible slide content from speaker notes | PASS | 8.68 |
| PPTX-016 | Extracts embedded core and app metadata faithfully | PASS | 39.87 |
| PPTX-017 | Preserves governance metadata without auto-overwriting on discrepancy | PASS | 11.20 |
| PPTX-018 | Identifies image placeholders without fabricating visual descriptions | PASS | 6.11 |
| PPTX-019 | Reports charts, SmartArt, groups, audio/video as unsupported without executing | PASS | 3.76 |
| PPTX-020 | Emits factual extraction quality indicators and no hardcoded `0.92` score | PASS | 5.74 |
| PPTX-021 | Validates canonical `PptxSourceLocator` `slideNumber` values | PASS | 3.80 |
| PPTX-022 | Includes traceable `shapeRef` and `textBlockIndex` on every locator | PASS | 3.93 |
| PPTX-023 | Binds `speakerNotesRef` strictly on speaker note locators | PASS | 4.66 |
| PPTX-024 | Preserves `documentId` and `versionId` across all blocks and references | PASS | 8.96 |
| PPTX-025 | Rejects SHA-256 mismatch before parsing | PASS | 3.53 |
| PPTX-026 | Rejects corrupted or non-ZIP PPTX input | PASS | 2.18 |
| PPTX-027 | Rejects ZIP exceeding decompressed size limit | PASS | 7.04 |
| PPTX-028 | Rejects ZIP exceeding archive entry count limit | PASS | 2.68 |
| PPTX-029 | Rejects path traversal entries inside archive | PASS | 2.50 |
| PPTX-030 | Rejects duplicate archive entries (case-insensitive) | PASS | 2.10 |
| PPTX-031 | Rejects malformed XML inside slide part | PASS | 3.32 |
| PPTX-032 | Rejects DTD and ENTITY declarations (XXE defense) | PASS | 5.35 |
| PPTX-033 | Blocks external relationships without following them and marks `PARTIAL` | PASS | 22.69 |
| PPTX-034 | Rejects macro-enabled content (`vbaProject.bin` and `macroEnabled` content type) | PASS | 2.28 |
| PPTX-035 | Rejects embedded executable and OLE object entries | PASS | 2.46 |
| PPTX-036 | Runs synthetic PPTX extraction through shared Inc. 4A OS subprocess | PASS | 693.28 |
| PPTX-037 | Enforces subprocess timeout & termination on hanging PPTX execution | PASS | 1212.49 |
| PPTX-038 | Rejects tampered PPTX subprocess `outputChecksum` via `ParserOutputValidator` | PASS | 365.43 |
| PPTX-039 | Rejects actual corporate PPTX document processing in adapter and subprocess | PASS | 1.30 |
| PPTX-040 | Keeps PPTX upload, processing, publishable, and AI source policies strictly disabled | PASS | 0.53 |
