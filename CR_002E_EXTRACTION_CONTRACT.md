# ARFF CORE — `CR-002E` Extraction Contract

**Sumber Implementasi:** `shared/extractionContract.ts` · **Status:** **`PASS`** (murni kontrak TypeScript & validator, tanpa parser biner).

## Komponen Utama
- `DocumentExtractionAdapter` (`adapterId`, `version`, `capabilities`, `supportsFormat()`, `extract()`).
- `ExtractionProviderRegistry` (resolusi deterministik untuk `pdf`, `docx`, `pptx`; menolak format tak didukung).
- `ExtractionRequest` & `ExtractionResult` (`identity`, `provenance`, `content`, `quality`, `governanceDiscrepancies`).
- `ExtractionStatus` (`NOT_REQUESTED`, `PENDING`, `EXTRACTING`, `EXTRACTED`, `PARTIAL`, `OCR_REQUIRED`, `FAILED`, `BLOCKED`, `INVALIDATED`) dengan mapping `mapExtractionStatusToCanonicalProcessing()` ke `DocumentProcessingStatus` (`CR-002C`).
- `ExtractionError` (kode tersanitasi, kategori `FORMAT/SECURITY/INTEGRITY/RESOURCE/PARSER/PERSISTENCE`, flag `retryable`).
- `ExtractionCapabilities`, `validateExtractionRequest()`, `isSupportedExtractionFormat()`.

*(Dukungan kontrak `'pptx'` **tidak** mengaktifkan unggahan `.pptx` di `shared/storagePolicy.ts`.)*
