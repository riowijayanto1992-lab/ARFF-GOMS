# ARFF CORE — `CR-002E` Proposed Implementation Plan

**Status Otorisasi Saat Ini:** **HANYA `INCREMENT 0` (Architecture & Design Proposal).**  
Setiap increment berikutnya membutuhkan **persetujuan tertulis terpisah Project Owner**. **Pemrosesan dokumen aktual tetap `BLOCKED` sampai real malware scanner (`CR-002D`) & storage security gate siap.**

| Increment | Fokus | Dependency Baru? | Biaya | Status |
| --- | --- | --- | --- | --- |
| **`INCREMENT 0`** | Architecture & Design Proposal (`12` dokumen `CR_002E_*.md`) | Tidak | `USD 0` | **SELESAI** |
| **`INCREMENT 1`** | Extraction Contract & Structured Content Model (tanpa parser biner, ganti skor fiktif `0.92` ke metrik faktual) | Tidak | `USD 0` | `PENDING PO APPROVAL` |
| **`INCREMENT 2`** | PDF Parser Integration (`pdfjs-dist` legacy) — **Synthetic Only** | **Ya** *(perlu izin)* | `USD 0` lisensi | `PENDING PO APPROVAL` |
| **`INCREMENT 3`** | DOCX Parser Integration (Safe OOXML + XXE/ZIP-bomb/macro guard) — **Synthetic Only** | **Ya** *(perlu izin)* | `USD 0` lisensi | `PENDING PO APPROVAL` |
| **`INCREMENT 4`** | PPTX Parser Integration (berbagi OOXML guard) — **Synthetic Only, Upload Tetap DISABLED** | Tidak/Shared | `USD 0` lisensi | `PENDING PO APPROVAL` |
| **`INCREMENT 5`** | Security Gate & Source Citation Integration — **Isolated Testing** | Tidak | `USD 0` | `PENDING PO APPROVAL` |
| **`INCREMENT 6`** | Extraction Persistence Design & OCR Handover (`CR-003`) — **Isolated Testing** | Tidak | `USD 0` | `PENDING PO APPROVAL` |
| **`INCREMENT 7`** | Regression Testing (`EXT-001..030` + baseline `206+`) & Conditional Acceptance | Tidak | `USD 0` | `PENDING PO APPROVAL` |

## Keputusan yang Dibutuhkan Sebelum Increment 1–4
1. Persetujuan memulai **Increment 1** (kontrak & model terstruktur murni, `0` dependency baru, `USD 0`).
2. Persetujuan tertulis penambahan paket open-source (**`pdfjs-dist`** untuk PDF; library ZIP streaming & XML parser tanpa XXE untuk DOCX/PPTX) sebelum **Increment 2–4**.
3. Konfirmasi mempertahankan **`.pptx` upload DISABLED** dan **real-document extraction BLOCKED** sampai `CR-002D` real scanner & `storage.rules` siap.
4. Konfirmasi strategi penyimpanan konten ekstraksi besar (Object Storage JSON privat vs subcollection terpaginasi).
