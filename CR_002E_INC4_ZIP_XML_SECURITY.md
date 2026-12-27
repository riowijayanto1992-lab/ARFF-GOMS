# CR-002E Increment 4 — ZIP & XML Security

## ZIP Security Controls (Reused Baseline from Increment 3)

| Control | Configured Limit / Behavior | Test Evidence |
|---|---|---|
| Maximum compressed input | `20 MB` (capped by `MAX_UPLOAD_FILE_BYTES`) | Policy |
| Maximum archive entries | `500` | `PPTX-028` PASS |
| Maximum individual entry | `10 MB` (actual streamed bytes) | Streaming check |
| Maximum decompressed total | `50 MB` (actual streamed bytes) | `PPTX-027` PASS |
| Maximum compression ratio | `100:1` (checked when `entryActualBytes > 1024`) | Actual stream check |
| ZIP magic bytes & corruption | Rejects non-PK header & invalid ZIP structure | `PPTX-026` PASS |
| Path traversal | Rejects `..`, `\`, `\0`, leading `/`, drive letters | `PPTX-029` PASS |
| Duplicate entries | Case-insensitive duplicate check (`ZIP_DUPLICATE_ENTRY`) | `PPTX-030` PASS |
| Encryption & compression | Rejects encrypted entries; allows only `STORE (0)` and `DEFLATE (8)` | `pptxExtractionAdapter.ts` |
| Filesystem extraction | **NEVER** writes extracted entries to disk (pure in-memory streaming) | `yauzl.fromBuffer` |

## XML Security Controls (Baseline + Pre-Parse Complexity Scan)

| Control | Configured Limit / Behavior | Test Evidence |
|---|---|---|
| Maximum XML part size | `5 MB` | `pptxExtractionAdapter.ts` |
| Maximum XML depth | `64` (checked **pre-parse** AND **post-parse**) | `preCheckXmlComplexity()` |
| Maximum XML node count | `50,000` (checked **pre-parse** AND **post-parse**) | `preCheckXmlComplexity()` |
| Numeric entity reference limit | `500` | `pptxExtractionAdapter.ts` |
| `processEntities` | `false` (no entity expansion) | `XMLParser` options |
| DTD / DOCTYPE / ENTITY / ELEMENT / ATTLIST / NOTATION | Rejected **pre-parse** (`XML_DTD_OR_ENTITY_FORBIDDEN`) | `PPTX-032` PASS |
| Malformed XML | Rejected via `XMLValidator.validate(..., { allowBooleanAttributes: false })` | `PPTX-031` PASS |

## Defense-in-Depth Note

Pre-parse checks stop DTD/XXE/depth/node bombs before AST allocation, and the subprocess wrapper (Increment 4A) provides an additional process-level containment layer. Full OS-level sandboxing remains deferred and mandatory before live document processing.
