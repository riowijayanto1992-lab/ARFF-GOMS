# ARFF CORE — `CR-002E` OCR Handover Contract (`CR-003` Readiness)

**Sumber Implementasi:** `OcrHandoverRequest` & `validateOcrHandoverRequest()` (`shared/extractionContract.ts`).  
**Status OCR:** **Tidak diimplementasikan** (tanpa Tesseract, tanpa OCR API, tanpa request jaringan eksternal).

## Bidang Wajib
`documentId`, `versionId`, `sourceFileSha256`, `sourceReference` (divalidasi cocok dengan identitas & SHA-256), `ocrRequiredLocation`, `ocrRequiredReason` (`IMAGE_ONLY_PDF | SCANNED_PAGE | MIXED_CONTENT_PAGE | EMPTY_EXTRACTION`), `requestedLanguages` (wajib non-kosong), `processingStatus: 'OCR_REQUIRED'`, `securityClearanceReference`, dan `confidentialityLevel` (`L1–L4`).
