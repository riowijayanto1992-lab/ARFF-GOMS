# ARFF CORE — CR-002E Increment 6: Factual Quality Evaluator (`ISS-EXT-002`)

**Organization:** PT Angkasa Pura Indonesia  
**Airport:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Implementation:** `evaluateFactualExtractionQuality()` (`server/services/factualQualityEvaluator.ts`)  
**SHA-256:** `b9f718d6d60d7182c2efa73258d720b3d9da8b558f38d1fb9ab0e7f9f64f72b9`  
**`ISS-EXT-002` Status:** **`OPEN`** (active `server/services/knowledgeService.ts:559` **NOT modified**, verified SHA-256 `2899e3f7f44f5527b301e43ae43b3895b62cfbc2eec9b5f84a6638105fec8a75`)

---

## 1. Zero Hardcoded Confidence / Accuracy Guarantee

- `scoreBasis: 'FACTUAL_INDICATORS_ONLY'`
- `hardcodedQualityScore: null` (never emits `0.92` or any synthetic constant)
- `accuracyPercentage: null` (no accuracy % claimed without human-annotated ground truth)

## 2. Measured Factual Indicators

| Indicator | Source |
|---|---|
| `processedSourceUnitCount` | PDF `pageCount`, PPTX `slideCount`, DOCX `sections.length`, else `null` |
| `extractedBlockCount`, `extractedCharacterCount`, `extractedWordCount` | Exact counts from `ExtractionResult` |
| `validSourceReferenceCount` / `invalidSourceReferenceCount` | Re-validated via canonical `validateSourceReference()` |
| `imagePlaceholderCount`, `ocrRequiredBlockCount` | Block-type scan over `content.contentBlocks` |
| `unsupportedContentIndicatorCount` | Unsupported/visual/chart/SmartArt/merged warning count + image placeholders |
| `missingContentIndicatorCount`, `warningCount` | Exact lengths from `quality.missingContentIndicators` / `quality.extractionWarnings` |
| `ocrCandidateCount` | Caller-supplied handover count or `quality.ocrRequiredLocations.length` |
| `integrityValidationPassed`, `integrityFailureReason` | Canonical `validateStructuredContent()` |
| `needsManualReview`, `reviewReasons` | Explicit boolean derived from any integrity failure, invalid ref, empty extraction, OCR candidate, unsupported/missing indicator, or `PARTIAL`/`OCR_REQUIRED` status |

Verified by `PERS-OCR-035`, `PERS-OCR-036`, and `PERS-OCR-037` (`PASS`).

## 3. Why `ISS-EXT-002` Remains `OPEN`

Integration into active `server/services/knowledgeService.ts:559` (currently literal `extractionQualityScore: 0.92`) requires separate Project Owner authorization and was explicitly prohibited in Increment 6.
