# ARFF CORE — `CR-002E` OCR Handover Design (`CR-003` Readiness)

**Status:** Desain Kontrak (`Increment 0`) · **Tesseract / Cloud OCR:** **TIDAK diinstal dan TIDAK diaktifkan**

---

## 1. Kondisi Eksisting
`server/services/knowledgeService.ts:413–468` saat ini sudah mendeteksi teks kosong/minim (`contentText.trim().length < 15`) dan menetapkan `processingStatus: 'OCR_REQUIRED'` dengan catatan jujur bahwa engine OCR belum terinstal.

## 2. Aturan Deteksi OCR pada `CR-002E`
- **Image-only PDF:** Jumlah teks per halaman = `0` (atau hanya spasi) sementara objek gambar hadir → seluruh halaman masuk `ocrRequiredLocations`.
- **Scanned PDF:** Seluruh halaman terdeteksi berbasis gambar tanpa *embedded text layer* → `extractionStatus: 'OCR_REQUIRED'`.
- **Mixed text/image PDF:** Sebagian halaman berisi teks asli dan sebagian berisi gambar tanpa teks → `extractionStatus: 'PARTIAL_OCR_REQUIRED'`, hanya halaman kosong yang didaftarkan ke `ocrRequiredLocations`.
- **Empty extraction result:** Output teks keseluruhan kosong setelah parsing sah → tandai `OCR_REQUIRED` (jangan pernah dianggap `PROCESSED`).

## 3. Kontrak Handover ke `CR-003` (`OcrHandoverRequest`)
| Bidang | Keterangan |
| --- | --- |
| `documentId` | ID dokumen induk |
| `versionId` | Versi dokumen yang diverifikasi `CLEAN` |
| `sourceFileSha256` | Hash SHA-256 wajib cocok sebelum OCR dimulai |
| `airportCode` | `'CGK'` |
| `pageReferences` | Daftar `physicalPageIndex` spesifik yang memerlukan OCR |
| `ocrRequiredReason` | `IMAGE_ONLY_PDF` / `SCANNED_PAGE` / `MIXED_CONTENT_PAGE` / `EMPTY_EXTRACTION` |
| `languageConfig` | Konfigurasi bahasa (default kandidat: `['ind', 'eng']` untuk regulasi ARFF Indonesia/ICAO) |
| `processingStatus` | `'OCR_REQUIRED'` |
| `confidentialityLevel` | Mewarisi `L1–L4` (dokumen `L3–L4` **dilarang** dikirim ke layanan OCR publik) |
| `auditCorrelationId` | Menghubungkan jejak ekstraksi ke job OCR |

**Batasan:** Tidak ada pengiriman dokumen ke API OCR eksternal, tidak ada instalasi Tesseract, dan tidak ada implementasi OCR pada `CR-002E`.
