# ARFF CORE — `CR-002E` Structured Document Content Model

**Status:** Rancangan (`Increment 0`) · **Aturan Utama:** Tidak ada *confidence score* fiktif (menghapus angka statis `0.92` di `knowledgeService.ts:559` pada tahap integrasi) dan **metadata ekstraksi tidak pernah menimpa metadata resmi input pengguna**.

---

## 1. Struktur `ExtractionResult`

### A. Document Identity
- `extractionId`: string unik (`ext_<uuid>`)
- `documentId`: string
- `versionId`: string
- `airportCode`: `'CGK'`
- `sourceFileSha256`: string hex SHA-256 (64 char)
- `sourceFileFormat`: `'pdf' | 'docx' | 'pptx'`
- `sourceFileSize`: number (bytes)
- `sourceObjectGeneration`: `string | null` *(bila object storage mendukung generation)*

### B. Extraction Provenance
- `extractorIdentity`: string (ID adaptor)
- `extractorVersion`: string (versi adaptor + parser)
- `extractionStartedAt`: ISO-8601
- `extractionCompletedAt`: ISO-8601
- `extractionDurationMs`: number
- `extractionStatus`: `'EXTRACTED' | 'OCR_REQUIRED' | 'PARTIAL_OCR_REQUIRED' | 'FAILED' | 'ENCRYPTED' | 'PASSWORD_PROTECTED' | 'UNSUPPORTED'`
- `auditCorrelationId`: string
- `outputChecksum`: string SHA-256 dari payload konten terstruktur kanonik

### C. Structured Content
- `extractedDocumentTitle`: `string | null` *(terpisah dari `documentName` input pengguna)*
- `extractedMetadata`: `DocumentMetadata` (`author`, `createdAt`, `modifiedAt`, `subject`, `keywords`, `producer`, `pageOrSlideCount` — sumber `'EXTRACTED_FROM_FILE'`)
- `sections`: array hierarki bagian
- `headings`: array `{ level, text, sourceRefId }`
- `paragraphs`: array `{ text, sourceRefId }`
- `tables`: array `{ tableId, rowCount, columnCount, cells, sourceRefId }`
- `contentBlocks`: array terurut `ExtractedContentBlock`
- `sourceReferences`: array `SourceReference` (lihat `CR_002E_SOURCE_CITATION_ARCHITECTURE.md`)

### D. Extraction Quality *(Metrik Faktual Terukur — Tanpa Skor Fiktif)*
- `extractedCharacterCount`: number
- `extractedWordCount`: number
- `extractedBlockCount`: number
- `extractionWarnings`: string[] *(sanitized)*
- `missingContentIndicators`: string[] *(mis. `EMPTY_PAGE`, `EMBEDDED_IMAGE_NO_TEXT`, `SKIPPED_EMBEDDED_OBJECT`)*
- `ocrRequired`: boolean
- `ocrRequiredLocations`: array locator halaman/bagian yang memerlukan OCR
