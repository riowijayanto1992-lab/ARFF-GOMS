# CR-002E Increment 4 — Embedded Content Protection

## Active / Dangerous Content (Security Rejection)

| Content Type | Detection Mechanism | Outcome | Evidence |
|---|---|---|---|
| VBA project / macros / ActiveX / `customUI` | Entry regex `MACRO_OR_ACTIVE_REGEX` + `[Content_Types].xml` check (`/macroEnabled\|vbaProject\|activeX\|oleObject/i`) | **REJECTED** (`PPTX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN`) | `PPTX-034` PASS |
| Embedded executables, scripts, nested archives | `FORBIDDEN_EXT_REGEX` (`.exe`, `.dll`, `.bat`, `.ps1`, `.js`, `.sh`, `.jar`, `.zip`, `.docm`, `.xlsm`, `.pptm`, `.bin`, etc.) | **REJECTED** (`PPTX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN`) | `PPTX-035` PASS |
| OLE embedded objects | Entry path `/(^|\/)embeddings(\/|$)/i` + content type check | **REJECTED** (`PPTX_EMBEDDED_OLE_OBJECT_FORBIDDEN`) | `PPTX-035` PASS |
| External relationships / hyperlinks / remote media | `TargetMode="External"` or `http(s)://`, `ftp://`, `file://` in `.rels` files | **BLOCKED & IGNORED** (never fetched), extraction marked `PARTIAL` | `PPTX-033` PASS |

## Passive Unsupported Visual & Multimedia Content (Reported, Never Executed)

| Content Type | Handling | Evidence |
|---|---|---|
| Images (`ppt/media/*.png/jpg/...`) | Not loaded/decoded; `<p:pic>` emits `IMAGE_PLACEHOLDER` with `altText` or `null` (zero fabricated descriptions) | `PPTX-018` PASS |
| Audio (`ppt/media/*.mp3/wav/...`) | Skipped passively; emits `UNSUPPORTED_AUDIO_MEDIA:<path>`; extraction `PARTIAL` | `PPTX-019` PASS |
| Video (`ppt/media/*.mp4/avi/...`) | Skipped passively; emits `UNSUPPORTED_VIDEO_MEDIA:<path>`; extraction `PARTIAL` | `PPTX-019` PASS |
| Charts (`ppt/charts/*`, chart URI) | Skipped; emits `UNSUPPORTED_CHART_DEFERRED`; extraction `PARTIAL` | `PPTX-019` PASS |
| SmartArt / Diagrams (`ppt/diagrams/*`, diagram URI) | Skipped; emits `UNSUPPORTED_SMARTART_DEFERRED`; extraction `PARTIAL` | `PPTX-019` PASS |
| Grouped shapes (`p:grpSp`) | Walks children; warns `GROUPED_SHAPE_STRUCTURAL_ORDER` | `PPTX-019` PASS |
| Math objects (`m:oMath` / `m:oMathPara`) | Skipped; warns `MATH_OBJECT_SKIPPED` | `pptxExtractionAdapter.ts` |
| Transitions / Animations (`p:transition` / `p:timing`) | Recorded in `unsupportedContentIndicators` (never executed) | `PPTX-019` PASS |

Zero AI Vision, zero OCR execution, zero remote media fetch, zero macro execution.
