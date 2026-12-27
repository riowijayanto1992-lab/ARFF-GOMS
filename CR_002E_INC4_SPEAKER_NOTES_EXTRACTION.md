# CR-002E Increment 4 — Speaker Notes Extraction

## Extraction Path

1. Reads `ppt/slides/_rels/<slide>.xml.rels`.
2. Selects **only** internal relationships whose `Type` ends with `/notesSlide` (`TargetMode !== 'External'`).
3. Resolves internal path safely inside package root (`resolveInternalRelationshipTarget()`).
4. Checks `ppt/notesSlides/_rels/<notes>.xml.rels` for external targets without following them.
5. Filters out non-content master placeholders (`sldNum`, `dt`, `hdr`, `ftr`, `sldImg`) so noise like slide numbers or dates is excluded (`PPTX-014`).
6. Emits canonical **`SPEAKER_NOTE`** blocks with `slideNumber` and `locator.speakerNotesRef = "<notesPart>#<shapeRef>"`.

## Separation & Governance Controls

| Control | Actual Behavior | Evidence |
|---|---|---|
| Visible slide text vs speaker notes | Strictly separated by `blockType` (`SPEAKER_NOTE` vs `SLIDE_TEXT`/`SLIDE_TITLE`) and `speakerNotesRef` (`non-null` vs `null`) | `PPTX-015` PASS |
| Confidentiality inheritance | Inherits request/governance `confidentialityLevel` (`notesConfidentialityInherited: true`) | `PPTX-014`, `PPTX-017` PASS |
| Auto-publication | Forbidden (`notesAutoPublishForbidden: true`, `publishable: false`) | `PPTX-014`, `PPTX-040` PASS |
| Transmission to AI Provider / live index | Forbidden (`notesAiTransmissionForbidden: true`, `aiSourceEligible: false`) | `PPTX-014`, `PPTX-040` PASS |
| Missing notes target | Emits `NOTES_RELATIONSHIP_TARGET_MISSING_S<n>` warning and marks `PARTIAL` | `pptxExtractionAdapter.ts` |
