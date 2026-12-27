# CR-002E Increment 4 — Presentation Structure

## Selective OOXML Parts Read (In-Memory Streaming Only)

| Part Pattern | Read? | Purpose |
|---|---|---|
| `[Content_Types].xml` | YES (required) | Rejects macro/ActiveX/OLE content types; verifies presentation main type |
| `_rels/.rels` | YES (required) | Relationship validation; blocks external targets |
| `ppt/presentation.xml` | YES (required) | Authoritative `<p:sldIdLst>` slide sequence |
| `ppt/_rels/presentation.xml.rels` | YES (required) | Maps `r:id` → internal slide part path |
| `ppt/slides/*.xml` | YES (selective) | Slide shapes, titles, text, lists, tables, placeholders |
| `ppt/slides/_rels/*.xml.rels` | YES (selective) | Resolves `notesSlide` links; blocks external hyperlinks |
| `ppt/notesSlides/*.xml` | YES (selective) | Speaker notes extraction |
| `ppt/notesSlides/_rels/*.xml.rels` | YES (selective) | Checks external targets in notes without following them |
| `docProps/core.xml` | YES (optional) | Embedded core metadata |
| `docProps/app.xml` | YES (optional) | Application name metadata |
| `ppt/media/*`, `ppt/charts/*`, `ppt/diagrams/*` | **NO (passive indicator only)** | Never read or executed; recorded in `unsupportedContentIndicators` |

## Verified Slide Ordering Logic

1. Parse `ppt/_rels/presentation.xml.rels` into `rId → target` (rejecting external URLs, `TargetMode="External"`, and path traversal).
2. Walk `ppt/presentation.xml` `<p:sldIdLst><p:sldId r:id="..."/></p:sldIdLst>` in exact document order.
3. Resolve each target relative to `ppt/` and verify the part exists inside the archive (`PPTX_INVALID_PRESENTATION_RELATIONSHIP` otherwise).
4. Assign 1-based `slideNumber` strictly from resolved presentation order.

Verified by `PPTX-005` & `PPTX-006`:
- `slide10.xml` (`rId10`) → **Slide 1**
- `slide2.xml` (`rId2`) → **Slide 2**
- `slide7.xml` (`rId7`) → **Slide 3**

## Structural Order Limitation

Reading order inside a slide follows XML DOM order of `<p:spTree>`. Grouped shapes (`<p:grpSp>`) emit `GROUPED_SHAPE_STRUCTURAL_ORDER_S<n>` because visual z-order/layout order cannot be guaranteed from XML sequence alone.
