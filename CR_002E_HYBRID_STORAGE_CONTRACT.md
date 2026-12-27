# ARFF CORE — `CR-002E` Hybrid Storage Contract

**Sumber Implementasi:** `shared/extractionContract.ts` (kontrak & validator murni — **tanpa membuat bucket/collection/resource baru**).

## 1. Lapisan Arsitektur Disetujui (Design Baseline)
- **Firestore Metadata Layer (`ExtractionMetadataRecord`):** ID, versi, status, `sourceFileSha256`, `outputChecksum`, versi skema/extractor, statistik konten, `ocrRequired`, `confidentialityLevel`, `privateObjectRef`, `auditCorrelationId`, `processedAt`, status invalidasi.
- **Private Object Storage Content Layer (`PrivateObjectReference`):** `bucketType: 'PRIVATE_OBJECT_STORAGE'`, `objectPath` relatif privat, `generation`, `contentType: 'application/json'`, `sizeBytes`, `checksumSha256`. `validatePrivateObjectReference()` **menolak keras** URL (`://`), query string (`?`), `token=`, `alt=media`, `public`, dan `..`.
- **Alternatif Subcollection Terpaginasi:** Tetap dipertimbangkan bila kelak dibutuhkan lookup parsial terkontrol (trade-off: kuota baca/tulis Firestore vs latensi baca JSON objek privat).

## 2. Kontrak `ExtractionRepositoryContract`
`saveExtractionMetadata()`, `saveStructuredContent()`, `getExtractionMetadata()`, `getStructuredContent()`, `getExtractionByVersion()`, `invalidateExtraction()`. Mendukung idempotency, pengikatan versi & checksum, pewarisan `L1–L4`, isolasi bandara, dan invalidasi aman.
