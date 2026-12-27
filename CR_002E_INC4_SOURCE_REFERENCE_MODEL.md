# CR-002E Increment 4 — Source Reference Model

## Canonical `PptxSourceLocator` (`shared/extractionContract.ts`)

```ts
export interface PptxSourceLocator {
  readonly format: 'pptx';
  readonly slideNumber: number;         // 1-based verified presentation order
  readonly shapeRef: string;            // e.g. 'sp-2', 'sp-4', 'gf-idx-0'
  readonly textBlockIndex: number;      // 0-based within shape/table
  readonly speakerNotesRef?: string | null; // null on visible slide content; 'ppt/notesSlides/notesSlide1.xml#sp-3' on SPEAKER_NOTE
}
```

## Traceability Binding

Every `SourceReference` binds:
- `referenceId`
- `documentId`
- `versionId`
- `sourceFileSha256` (actual SHA-256 of PPTX bytes)
- `blockId`
- `locator` (`PptxSourceLocator`)

## Verified Guarantees

- `PPTX-021`: Every `slideNumber` is a valid integer in `[1, totalSlideCount]`, strictly matching `presentation.xml` order.
- `PPTX-022`: Every locator carries non-empty `shapeRef` and integer `textBlockIndex >= 0`.
- `PPTX-023` & `PPTX-015`: `speakerNotesRef` is populated **exclusively** on `SPEAKER_NOTE` blocks (`/^ppt\/notesSlides\/notesSlide\d+\.xml#sp-\d+$/`) and strictly `null` on all visible slide blocks.
- `PPTX-024` & `PPTX-025`: `documentId`, `versionId`, and `sourceFileSha256` verified by `validateStructuredContent()` and `ParserOutputValidator`.
- No fabricated page numbers (`documentMetadata.pageCount === null`).
- No orphan `sourceRefId` values allowed.
