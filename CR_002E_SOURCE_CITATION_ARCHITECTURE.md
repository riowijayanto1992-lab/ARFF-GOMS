# ARFF CORE — `CR-002E` Source Reference & Citation Architecture

**Tujuan:** Menjamin setiap hasil pencarian, perbandingan regulasi, dan jawaban Asisten Pengetahuan AI di masa depan dapat **ditelusuri secara deterministik** kembali ke dokumen, versi, checksum, dan lokasi sumber yang benar.

---

## 1. Pengikatan Wajib Setiap `SourceReference`
Setiap entri `SourceReference` wajib memuat:
- `referenceId`: string unik
- `documentId`: string
- `versionId`: string
- `sourceFileSha256`: string (64 char hex)
- `contentBlockId`: string
- `format`: `'pdf' | 'docx' | 'pptx'`
- `locator`: union terstruktur spesifik format (tidak boleh mengarang nilai yang tidak ada!)

## 2. Skema Locator Spesifik Format

| Format | Atribut Locator Terverifikasi | Larangan |
| --- | --- | --- |
| **PDF** | `physicalPageIndex` (1-based), `displayedPageLabel` (`string \| null`), `blockIndex`, `charOffsetStart` / `charOffsetEnd` (opsional bila terverifikasi) | Jangan memakai nomor halaman tercetak sebagai index fisik |
| **DOCX** | `sectionIndex`, `headingHierarchy` (array path heading), `paragraphIndex`, `tableId` / `rowIndex` / `colIndex` (bila tabel), `part` (`body \| header \| footer`) | **Dilarang mengarang nomor halaman DOCX** (halaman DOCX bergantung renderer) |
| **PPTX** | `slideNumber` (1-based), `shapeId` / `shapeName`, `tableId` / `rowIndex` / `colIndex` (bila tabel), `part` (`slide \| speaker_notes`) | Jangan mencampur nomor slide dengan index shape |

## 3. Verifikasi Integritas Sitasi
- Apabila `documentId`, `versionId`, atau `sourceFileSha256` pada `SourceReference` tidak lagi cocok dengan versi dokumen aktif/historis yang diminta, sitasi **ditolak** (`KNOWLEDGE_SOURCE_INELIGIBLE`).
- Sitasi lintas versi ditandai eksplisit sebagai **konteks historis** bila dokumen berstatus `SUPERSEDED`, `REVOKED`, `EXPIRED`, atau `ARCHIVED`.
