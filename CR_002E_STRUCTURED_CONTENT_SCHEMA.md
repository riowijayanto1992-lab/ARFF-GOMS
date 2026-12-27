# ARFF CORE — `CR-002E` Structured Content Schema

**Sumber Implementasi:** `shared/extractionContract.ts` · **Versi Skema:** `cr-002e-v1.0`

## Empat Bagian Model
1. **`ExtractionIdentity`:** `extractionId`, `documentId`, `versionId`, `airportCode`, `sourceFileSha256`, `sourceFileFormat`, `sourceFileSize`, `sourceObjectGeneration`.
2. **`ExtractionProvenance`:** `extractorIdentity`, `extractorVersion`, `extractionSchemaVersion`, `extractionStartedAt`, `extractionCompletedAt`, `extractionDurationMs`, `extractionStatus`, `auditCorrelationId`, `outputChecksum`.
3. **`StructuredDocumentContent`:** `documentTitle`, `documentMetadata` (`ExtractedDocumentMetadata`), `sections`, `headings`, `paragraphs`, `tables`, `contentBlocks`, `sourceReferences`.
4. **`ExtractionQualityReport`:** metrik faktual (`extractedCharacterCount`, `extractedWordCount`, `extractedBlockCount`, `extractionWarnings`, `missingContentIndicators`, `ocrRequired`, `ocrRequiredLocations`) — **tanpa confidence score fiktif**.

## Discriminated Union `ExtractedContentBlock` (14 Tipe)
`TITLE`, `HEADING`, `PARAGRAPH`, `LIST`, `TABLE`, `TABLE_CELL`, `HEADER`, `FOOTER`, `CAPTION`, `SLIDE_TITLE`, `SLIDE_TEXT`, `SPEAKER_NOTE`, `IMAGE_PLACEHOLDER`, `OCR_REQUIRED_BLOCK`.

## Pemisahan Metadata
`GovernanceDocumentMetadata` dan `ExtractedDocumentMetadata` dipisahkan tegas. `detectMetadataDiscrepancies()` hanya mengembalikan indikator perbedaan read-only tanpa pernah menimpa metadata tata kelola.
