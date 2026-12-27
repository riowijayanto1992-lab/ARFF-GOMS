# CR-002E Increment 4 — PPTX Adapter Implementation

**File:** `server/services/pptxExtractionAdapter.ts`  
**Adapter ID:** `pptx-ooxml-adapter`  
**Version:** `yauzl-3.4.0+fxp-5.12.2-cr002e-inc4`  
**Canonical Schema:** `cr-002e-v1.0` (unchanged)

## Canonical Contract Compliance

Implements `DocumentExtractionAdapter` from `shared/extractionContract.ts` with:
- `extract(request)` and `extractWithDiagnostics(request)`
- `capabilities`:
  - `supportedFormats: ['pptx']`
  - `supportsPageLocator: false` (uses `slideNumber` via `PptxSourceLocator`)
  - `supportsHeadingHierarchy: false`
  - `supportsTableExtraction: true`
  - `supportsSpeakerNotes: true`
  - `supportsOcrDetection: false`
  - `maxFileSizeBytes: 20 MB`

## Extraction Capabilities Implemented

- Presentation & slide count strictly from `ppt/presentation.xml` + `ppt/_rels/presentation.xml.rels` (never alphabetical filename sort).
- Slide titles (`SLIDE_TITLE`) strictly from `<p:ph type="title|ctrTitle"/>` (never fabricated).
- Visible slide text boxes (`SLIDE_TEXT`), bullet lists (`LIST`, `ordered: false`), and numbered lists (`LIST`, `ordered: true`).
- Basic tables (`TABLE` + child `TABLE_CELL`), empty cell handling, merged/nested cell detection (`PARTIAL` + warning).
- Speaker notes (`SPEAKER_NOTE`) via verified internal `notesSlide` relationships, excluding master noise placeholders (`sldNum`, `dt`, `hdr`, `ftr`, `sldImg`).
- Image placeholders (`IMAGE_PLACEHOLDER`) using embedded `descr`/`title` only (never inventing visual descriptions).
- Embedded metadata (`docProps/core.xml`, `docProps/app.xml`) strictly separated from governance metadata via `detectMetadataDiscrepancies()`.
- Passive reporting of unsupported charts, SmartArt diagrams, math objects, grouped shapes, transitions, animations, audio, and video without executing or loading them.
- Sanitized error messages (`ExtractionError`) and factual quality diagnostics (zero hardcoded confidence scores, no `extractionQualityScore: 0.92`).

## Preserved Policies

- `shared/storagePolicy.ts` untouched: `uploadEnabled: false`, `processingSupported: false`, `publishable: false`, `aiSourceEligible: false`.
- Not wired into upload endpoints, active HTTP routes, production provider registry, or `knowledgeService.ts`.
