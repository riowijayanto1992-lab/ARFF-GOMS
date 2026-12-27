# ARFF CORE — `CR-002E` Knowledge Indexing Readiness

**Prinsip Utama:** **`EXTRACTED CONTENT IS NOT AUTOMATICALLY VERIFIED KNOWLEDGE.`**  
**Tidak ada vector database, embedding, atau AI Provider yang diaktifkan pada `CR-002E`.**

---

## 1. Kesiapan Konsumsi Output `CR-002E`
Output `ExtractionResult` terstruktur dirancang agar langsung dapat dikonsumsi tahap lanjutan:
- **Full-text search** (`knowledgeService.ts`): mengindeks `contentBlocks` per `documentId` + `versionId`.
- **Section-based & page-based indexing:** memanfaatkan `headingHierarchy` (DOCX), `physicalPageIndex` (PDF), dan `slideNumber` (PPTX).
- **Regulatory clause references:** menautkan nomor pasal/bab yang terdeteksi ke `SourceReference` deterministik.
- **Document citation & regulatory change analysis:** mengikat setiap *chunk* ke `sourceFileSha256` dan `outputChecksum`.
- **Knowledge chunking, semantic retrieval & RAG (masa depan):** menggunakan `ExtractedContentBlock` sebagai sumber *chunking* stabil tanpa mengubah dokumen asli.

## 2. Gerbang Wajib Sebelum Publikasi Pengetahuan (`evaluateKnowledgeSourceEligibility`)
Konten hasil ekstraksi tetap **tidak layak tampil di pencarian aktif / Asisten Pengetahuan** sebelum seluruh syarat berikut terpenuhi (`AND`):
1. Real malware scanner clearance **`CLEAN`** (bukan hasil sintetis untuk dokumen aktual).
2. Validasi hasil ekstraksi selesai (`PROCESSED`, tanpa `OCR_REQUIRED` terbuka untuk bagian utama).
3. Persetujuan dokumen (`approvalStatus === 'APPROVED'`).
4. Keberlakuan regulasi (`validityStatus === 'ACTIVE'`, atau akses historis eksplisit).
5. Otorisasi publikasi (`publicationStatus === 'PUBLISHED'`).
6. Klasifikasi kerahasiaan `L1–L4` & `isRestricted` terpenuhi.
7. RBAC & isolasi bandara `CGK`.
