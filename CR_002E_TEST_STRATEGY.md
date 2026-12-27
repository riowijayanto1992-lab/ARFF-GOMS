# ARFF CORE — `CR-002E` Synthetic Test Strategy (`EXT-001` – `EXT-030`)

**Status:** Rencana Pengujian (`Increment 0` — **BELUM DIJALANKAN / `NOT TESTED`**).  
**Seluruh uji masa depan** menggunakan dokumen sintetis kecil bebas informasi perusahaan & tanpa malware nyata.

| ID | Skenario | Target Increment | Status Saat Ini |
| --- | --- | --- | --- |
| `EXT-001` | Valid PDF text extraction | Inc. 2 | `NOT TESTED` |
| `EXT-002` | PDF page references (`physicalPageIndex`, `displayedPageLabel`) | Inc. 2 | `NOT TESTED` |
| `EXT-003` | Image-only PDF detection (`OCR_REQUIRED`) | Inc. 2 / Inc. 6 | `NOT TESTED` |
| `EXT-004` | Mixed PDF OCR requirement (`PARTIAL_OCR_REQUIRED`) | Inc. 2 / Inc. 6 | `NOT TESTED` |
| `EXT-005` | Valid DOCX extraction | Inc. 3 | `NOT TESTED` |
| `EXT-006` | DOCX heading hierarchy (tanpa nomor halaman fiktif) | Inc. 3 | `NOT TESTED` |
| `EXT-007` | DOCX table extraction & cell locators | Inc. 3 | `NOT TESTED` |
| `EXT-008` | Valid PPTX extraction *(upload tetap DISABLED)* | Inc. 4 | `NOT TESTED` |
| `EXT-009` | PPTX slide & speaker notes references | Inc. 4 | `NOT TESTED` |
| `EXT-010` | Unsupported format rejection | Inc. 1 / Inc. 5 | `NOT TESTED` |
| `EXT-011` | Corrupted document rejection | Inc. 2–4 | `NOT TESTED` |
| `EXT-012` | Encrypted document handling (`ENCRYPTED`) | Inc. 2–4 | `NOT TESTED` |
| `EXT-013` | Password-protected document handling (`PASSWORD_PROTECTED`) | Inc. 2–4 | `NOT TESTED` |
| `EXT-014` | ZIP bomb protection (batas rasio & ukuran dekompresi) | Inc. 3–4 | `NOT TESTED` |
| `EXT-015` | XML external entity (XXE) & DTD rejection | Inc. 3–4 | `NOT TESTED` |
| `EXT-016` | Parser timeout & worker termination | Inc. 5 | `NOT TESTED` |
| `EXT-017` | Resource exhaustion protection (XML nesting / memory guard) | Inc. 5 | `NOT TESTED` |
| `EXT-018` | Invalid security clearance rejection | Inc. 5 | `NOT TESTED` |
| `EXT-019` | Synthetic clearance rejection for actual document | Inc. 5 | `NOT TESTED` |
| `EXT-020` | SHA-256 mismatch rejection | Inc. 5 | `NOT TESTED` |
| `EXT-021` | Document version mismatch rejection | Inc. 5 | `NOT TESTED` |
| `EXT-022` | Duplicate extraction prevention (idempotency key) | Inc. 6 | `NOT TESTED` |
| `EXT-023` | Concurrent extraction handling | Inc. 5–6 | `NOT TESTED` |
| `EXT-024` | Unauthorized extraction rejection (RBAC) | Inc. 5 | `NOT TESTED` |
| `EXT-025` | Cross-airport access rejection | Inc. 5 | `NOT TESTED` |
| `EXT-026` | Audit persistence failure handling | Inc. 5–6 | `NOT TESTED` |
| `EXT-027` | Sanitized parser error (tanpa isi file / path / stack trace) | Inc. 1–5 | `NOT TESTED` |
| `EXT-028` | Source reference integrity (`docId` + `versionId` + `sha256`) | Inc. 5 | `NOT TESTED` |
| `EXT-029` | Extraction output invalidation saat file/status berubah | Inc. 5–6 | `NOT TESTED` |
| `EXT-030` | Knowledge publication gate enforcement | Inc. 5–6 | `NOT TESTED` |
