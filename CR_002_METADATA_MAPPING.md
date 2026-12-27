# CR_002_METADATA_MAPPING.md
## Evaluasi Ketersediaan Metadata & Usulan Klasifikasi Kerahasiaan

| Atribut | Nilai |
| --- | --- |
| Sumber Aktual | `shared/types.ts` (`DocumentRecord`, `DocumentVersion`), `shared/knowledgeTypes.ts` (`RegulatoryDocument`, `RegulatoryVersion`, `RegulatoryRelationship`, `SopDocument`, `ProcessingJob`, `KnowledgeChunk`) |
| Perubahan Schema pada Phase Zero | **Tidak ada** |

---

## 1. Matriks Evaluasi 31 Atribut Metadata

Legenda status:
- **`AVAILABLE`** — tersedia eksplisit dan terstruktur pada model data saat ini.
- **`PARTIALLY AVAILABLE`** — hanya ada pada sebagian modul (mis. hanya Stage 2 `RegulatoryDocument`), atau digabung/berupa teks bebas.
- **`NOT AVAILABLE`** — belum tersedia pada model data saat ini.
- **`NOT APPLICABLE`** — tidak berlaku untuk tipe tertentu.

| No | Atribut Metadata CR-002 | Stage 1 (`DocumentRecord`) | Stage 2 (`RegulatoryDocument` / `SopDocument`) | Status Keseluruhan | Keterangan / Field Aktual |
| :---: | --- | --- | --- | :---: | --- |
| 1 | Document ID | `documentId` | `documentId` / `sopId` | **AVAILABLE** | Primary key unik |
| 2 | Nomor dokumen | Tidak ada | `documentNumber` / `sopNumber` | **PARTIALLY AVAILABLE** | Belum ada di Stage 1 `/documents` |
| 3 | Judul dokumen | `documentName` | `documentTitle` / `sopTitle` | **AVAILABLE** | Penamaan field berbeda antar modul |
| 4 | Kategori | `documentType` (bebas) | `regulatoryCategory` (12 enum) | **PARTIALLY AVAILABLE** | Belum ada di `SopDocument` |
| 5 | Subkategori | Tidak ada | Tidak ada | **NOT AVAILABLE** | Direkomendasikan pada `CR-002B` |
| 6 | Instansi penerbit | Tidak ada | `issuingAuthority` (Regulatory saja) | **PARTIALLY AVAILABLE** | Tidak ada di Stage 1 & SOP |
| 7 | Negara atau yurisdiksi | Tidak ada | Tidak ada | **NOT AVAILABLE** | Penting untuk beda ICAO vs Nasional vs Lokal |
| 8 | Bahasa | Tidak ada | `language` (`id`/`en`/`bilingual`) | **PARTIALLY AVAILABLE** | Hanya di `RegulatoryDocument` |
| 9 | Tahun penerbitan | Tidak ada | Turunan dari `publicationDate` | **PARTIALLY AVAILABLE** | Tidak disimpan eksplisit kecuali di `KnowledgeChunk.publicationYear` |
| 10 | Tanggal penetapan | Tidak ada | `publicationDate` / `revisionDate` | **PARTIALLY AVAILABLE** | Belum ada field `enactmentDate` terpisah |
| 11 | Tanggal berlaku | Tidak ada | `effectiveDate` | **PARTIALLY AVAILABLE** | Belum ada di Stage 1 `/documents` |
| 12 | Tanggal berakhir | Tidak ada | `expirationDate` / `reviewDate` | **PARTIALLY AVAILABLE** | Opsional (`null`) di Regulatory |
| 13 | Nomor revisi | `version` (gabung) | Tidak terpisah dari `currentVersionNumber` | **PARTIALLY AVAILABLE** | Belum memisahkan `versionNumber` & `revisionNumber` |
| 14 | Nomor amendemen | Tidak ada | Tidak ada | **NOT AVAILABLE** | Penting untuk ICAO Annex Amendments |
| 15 | Versi dokumen | `version`, `currentVersionId`, `versionCount` | `currentVersionNumber`, `currentVersionId`, `versionCount` | **AVAILABLE** | Didukung subkoleksi/array versi immutable |
| 16 | Status keberlakuan | `status` (`active`/`deletion_requested`/`archived`) | `status` (9 enum Regulatory / 9 enum SOP) | **AVAILABLE** | Perlu pemisahan dimensi (lihat `CR_002_DOCUMENT_LIFECYCLE.md`) |
| 17 | Klasifikasi kerahasiaan | Tidak ada | `isRestricted: boolean` (Regulatory & Chunk) | **PARTIALLY AVAILABLE** | Belum 4 tingkat (`PUBLIC`/`INTERNAL`/`RESTRICTED`/`CONFIDENTIAL`) |
| 18 | Pemilik dokumen | `ownerUid`, `ownerName` | `processOwner` (SOP saja) | **PARTIALLY AVAILABLE** | Regulatory tidak memisahkan pemilik unit dari pengunggah |
| 19 | Penanggung jawab dokumen | Tidak ada | `approvalAuthority` (SOP saja) | **PARTIALLY AVAILABLE** | Tidak ada di Stage 1 & Regulatory |
| 20 | Status validasi | Tidak ada | `validationStatus` (`PENDING`/`VALIDATED`/`REJECTED`) | **PARTIALLY AVAILABLE** | Hanya di `RegulatoryDocument` |
| 21 | Tanggal unggah | `createdAt` | `uploadTimestamp` / `createdAt` | **AVAILABLE** | ISO timestamp |
| 22 | Personel pengunggah | `ownerUid` / `DocumentVersion.uploadedByUid` | `uploadedByUid`, `uploadedByName` | **AVAILABLE** | Tercatat pada audit trail |
| 23 | Dokumen yang digantikan | Tidak ada | `RegulatoryRelationship` (`SUPERSEDES`) | **PARTIALLY AVAILABLE** | Tidak ada field langsung di Stage 1 & SOP |
| 24 | Dokumen pengganti | Tidak ada | `supersededById` + `SUPERSEDED_BY` | **PARTIALLY AVAILABLE** | Hanya di `RegulatoryDocument` |
| 25 | Referensi dokumen terkait | Tidak ada | `RegulatoryRelationship` + `SopDocument.relatedRegulationIds` | **PARTIALLY AVAILABLE** | Belum seragam di Stage 1 |
| 26 | Sumber resmi | Tidak ada | `sourceReference` (Regulatory saja) | **PARTIALLY AVAILABLE** | Tidak ada di Stage 1 & SOP |
| 27 | Jumlah halaman | Tidak ada | Tidak ada (hanya `page` per chunk) | **NOT AVAILABLE** | Menunggu parser PDF / OCR |
| 28 | Ukuran berkas | `fileSize` | `RegulatoryVersion.fileSize` (tidak di SOP) | **PARTIALLY AVAILABLE** | `SopVersion` berbasis teks tanpa file biner |
| 29 | Format berkas | `mimeType`, `originalFileName` | `RegulatoryVersion.mimeType` (tidak di SOP) | **PARTIALLY AVAILABLE** | Perlu dukungan `.pptx` bila disetujui |
| 30 | Status pemrosesan | Tidak ada | `ProcessingJob.status` (14 enum) | **PARTIALLY AVAILABLE** | Belum terhubung ke `DocumentRecord` Stage 1 |
| 31 | Status publikasi pengetahuan | Tidak ada | `KnowledgePublication` & `KnowledgeChunk.publishedToKb` | **PARTIALLY AVAILABLE** | Belum diringkas sebagai field di dokumen induk |

### Rekapitulasi (31 Atribut)
- **`AVAILABLE`**: **6** atribut (`1, 3, 15, 16, 21, 22`)
- **`PARTIALLY AVAILABLE`**: **21** atribut (`2, 4, 6, 8, 9, 10, 11, 12, 13, 17, 18, 19, 20, 23, 24, 25, 26, 28, 29, 30, 31`)
- **`NOT AVAILABLE`**: **4** atribut (`5 Subkategori, 7 Negara/Yurisdiksi, 14 Nomor Amendemen, 27 Jumlah Halaman`)
- **`NOT APPLICABLE`**: **0**

---

## 2. Usulan Klasifikasi Kerahasiaan (DRAFT — Menunggu Persetujuan Perusahaan)

> **Peringatan Tata Kelola:** Klasifikasi 4 tingkat di bawah adalah **usulan rancangan awal**, **bukan** kebijakan resmi perusahaan, dan **tidak mengubah RBAC aktual** saat ini (`isRestricted: boolean`).

| Tingkat Usulan | Deskripsi Kerja | Simpan | Baca | Unduh | Publikasi | OCR | Pencarian | Sumber AI | Versi | Arsip |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`PUBLIC`** | Regulasi publik (UU, PP, PM, ICAO Annex ringkasan non-berhak-cipta, materi umum) | Ya | Semua user CGK aktif | Semua user CGK aktif | Ya (pasca validasi) | Ya (sesuai izin) | Ya | Ya (pasca terbit KB) | Immutable | Ya |
| **`INTERNAL`** | SOP umum, IK, materi pelatihan internal, buletin teknis | Ya | User CGK terotorisasi | User CGK sesuai RBAC | Ya (pasca approval) | Ya (lokal/disetujui) | Ya | Ya (pasca terbit KB) | Immutable | Ya |
| **`RESTRICTED`** | AEP rinci, taktis keamanan, audit internal, dokumen operasional sensitif | Ya (terenkripsi) | Peran tertentu + izin khusus | Terbatas & teraudit penuh | Terbatas | Wajib infra terisolasi/disetujui | Tersaring per izin (`SEC-201`) | **Hanya jika disetujui & RBAC-filtered** | Immutable | Ya |
| **`CONFIDENTIAL`** | Investigasi insiden aktif, dokumen hukum/direksi terbatas, keamanan kritis | Ya (terenkripsi + akses minimal) | Named role / owner saja | Wajib persetujuan/watermark | **Tidak untuk KB umum** | **Tidak dikirim ke cloud publik** | Terkunci khusus pemilik izin | **DILARANG** (kecuali kebijakan tertulis khusus) | Immutable | Ya (retensi ketat) |
