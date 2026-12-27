# ARFF CORE — `CR-002E` Extraction Architecture (Vendor-Neutral)

**Status:** Rancangan (`Increment 0` — belum diimplementasikan)  
**Prinsip:** *Vendor-Neutral*, *Security-Gated*, *Fail-Closed*, *Deterministic*, *Version-Aware*, *Source-Traceable*, *Zero Original Mutation*.

---

## 1. Kontrak Netral-Vendor yang Diusulkan
| Komponen | Peran |
| --- | --- |
| `DocumentExtractionAdapter` | Antarmuka utama: `adapterId`, `version`, `capabilities`, `supportsFormat()`, `extract(request)` |
| `PdfExtractionAdapter` | Implementasi khusus `.pdf` (teks per halaman, label, metadata, deteksi *image-only* / OCR) |
| `DocxExtractionAdapter` | Implementasi khusus `.docx` (section, heading hierarchy, paragraph index, tabel, header/footer, metadata) |
| `PptxExtractionAdapter` | Implementasi khusus `.pptx` (slide, judul, shape, *speaker notes*, tabel — *upload tetap nonaktif*) |
| `ExtractionProviderRegistry` | Pemilih adaptor deterministik berdasarkan format & *magic bytes* (bukan hanya ekstensi) |
| `ExtractionRequest` | `documentId`, `versionId`, `airportCode`, `sourceFileSha256`, `format`, `mimeType`, `fileSize`, `buffer`, `securityClearanceRef`, `limits`, `auditCorrelationId` |
| `ExtractionResult` | Output terstruktur penuh (lihat `CR_002E_STRUCTURED_CONTENT_MODEL.md`) |
| `ExtractionError` | Error tersanitasi (`code`, `sanitizedMessage`, `retryable`, `category`) |
| `ExtractedContentBlock` | Unit konten atomik (heading, paragraph, table, note, header, footer) |
| `SourceReference` | Locator terverifikasi (lihat `CR_002E_SOURCE_CITATION_ARCHITECTURE.md`) |
| `DocumentMetadata` | Metadata hasil ekstraksi yang dipisahkan tegas dari metadata input pengguna |
| `ExtractionCapabilities` | Deklarasi dukungan: `supportsPageLocator`, `supportsTableExtraction`, `supportsNotes`, `supportsOcrDetection`, `maxFileSizeBytes` |

## 2. Alur Orkestrasi *Security-Gated*
```text
ExtractionRequest
   │
   ▼
[1] RBAC & Airport Scope Gate (CGK)
   │
   ▼
[2] Real Security Clearance Gate (CR-002C/D)
    • fileSecurityStatus === 'CLEAN'
    • provenance === 'REAL_SCANNER' (tolak SYNTHETIC_TEST untuk dokumen aktual!)
    • docId + versionId + SHA-256 cocok & signature segar
   │
   ▼
[3] Resource & Archive Pre-Check
    • Ukuran file ≤ 50 MB, magic bytes cocok, OOXML zip/entry/ratio/XML guard
   │
   ▼
[4] Isolated Extraction Adapter (timeout, no network, no macro/script exec)
   │
   ▼
[5] Post-Extraction Integrity & Security Recheck
    • Re-verify SHA-256 & fileSecurityStatus masih CLEAN (batalkan jika berubah!)
   │
   ▼
[6] OCR Requirement Evaluation + Output Checksum + Mandatory Audit
   │
   ▼
ExtractionResult (status: PROCESSED | OCR_REQUIRED | EXTRACTION_FAILED)
   (TIDAK otomatis menjadi APPROVED atau PUBLISHED!)
```

## 3. Batasan Keamanan Mutlak
- Apabila pemindai nyata belum tersedia → **`EXTRACTION MUST REMAIN BLOCKED`**.
- Apabila checksum tidak cocok atau berubah saat ekstraksi → **hasil dibatalkan secara aman** (`EXTRACTION_INVALIDATED`).
- Parser **dilarang** mengeksekusi macro/script/executable atau mengakses URL eksternal.
