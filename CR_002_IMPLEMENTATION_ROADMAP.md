# CR_002_IMPLEMENTATION_ROADMAP.md
## Peta Jalan Implementasi Bertahap CR-002A – CR-002F

> **Status Saat Ini:** Hanya **Phase Zero (Planning)** yang disetujui. **Belum ada otorisasi** untuk memulai `CR-002A` s.d. `CR-002F` sampai Project Owner menandatangani keputusan.

---

## CR-002A — Storage Readiness & Configuration Planning
- **Tujuan:** Menyelaraskan konfigurasi penyimpanan & rules agar siap diaktivasi secara manual di Firebase Console tanpa konflik path/ukuran/format.
- **Ruang Lingkup:**
  - Samakan pola path & huruf besar `moduleCode` antara `server/security/fileValidation.ts` dan `storage.rules` / `src/firebase/dataService.ts`.
  - Samakan batas ukuran unggahan (`10 MB` vs `25 MB` vs `50 MB` sesuai keputusan PO) di `storage.rules`, `firestore.rules`, `server/config.ts`, `configService.ts`, dan `dataService.ts`.
  - Tambahkan dukungan `.pptx` (opsional, bila disetujui PO).
  - Susun panduan langkah aktivasi manual & uji `firestore.get()` named DB ID di Rules Playground.
- **Ketergantungan:** Keputusan PO terkait batas ukuran, format `.pptx`, region bucket, dan pemisahan dev/prod.
- **File / Komponen Terdampak:** `storage.rules`, `firestore.rules` (jika ubah max size), `server/config.ts`, `server/security/fileValidation.ts`, `src/firebase/dataService.ts`.
- **Risiko:** Salah path memecah tautan unduh file lama; cross-service `firestore.get()` named DB mungkin perlu penyesuaian di Console.
- **Kompleksitas:** **Rendah–Sedang** · **Potensi Biaya:** **$0** (kode/config) + sesuai region bucket bila produksi aktif.
- **Kebutuhan Persetujuan:** **Wajib** (region, max upload size, format `.pptx`, aktivasi manual Console).
- **Acceptance Criteria:** Path/size/MIME konsisten di seluruh lapisan; uji Rules Playground lulus (`PASS`); `npm test` lulus penuh.
- **Rollback Plan:** Kembalikan berkas rules & config ke snapshot sebelumnya (`NO_GIT_REPO` → wajib sync Git dulu).

---

## CR-002B — Document Classification & Metadata Alignment
- **Tujuan:** Menerapkan taksonomi 7 kelompok klasifikasi, atribut metadata kunci yang kurang (`subCategory`, `jurisdiction`, `amendmentNumber`, `documentGroup`), dan fondasi field kerahasiaan (setelah disetujui) secara *backward-compatible*.
- **Ruang Lingkup:** Perluasan opsional tipe `shared/types.ts` & `shared/knowledgeTypes.ts`, pemetaan UI filter & form unggah tanpa merusak enum lama.
- **Ketergantungan:** Persetujuan PO atas `CR_002_DOCUMENT_CLASSIFICATION.md` dan usulan klasifikasi kerahasiaan.
- **File / Komponen Terdampak:** `shared/types.ts`, `shared/knowledgeTypes.ts`, `server/services/regulatoryService.ts`, `documentService.ts`, `DocumentManagementPage.tsx`, `KnowledgePlatformPage.tsx`.
- **Risiko:** Validasi ketat `firestore.rules` (`hasOnly`) perlu diselaraskan bersamaan agar penulisan dokumen baru tidak ditolak.
- **Kompleksitas:** **Sedang** · **Potensi Biaya:** **$0**.
- **Kebutuhan Persetujuan:** **Wajib** (taksonomi & kebijakan kerahasiaan).
- **Acceptance Criteria:** Seluruh dokumen lama tetap terbaca; field baru tersimpan & terfilter; `firestore.rules` & test lulus.
- **Rollback Plan:** Field bersifat opsional; rollback UI/validasi tidak merusak record lama.

---

## CR-002C — Document Lifecycle & Quarantine Governance
- **Tujuan:** Memisahkan 5 dimensi status (`fileSecurityStatus`, `processingStatus`, `approvalStatus`, `legalStatus`, `kbPublicationStatus`) dan menghubungkan gerbang karantina fail-closed ke unggahan Stage 1.
- **Ruang Lingkup:** Penyempurnaan state machine, larangan dokumen non-`PUBLISHED_TO_KB` masuk indeks AI, dan tampilan badge status yang jelas di UI.
- **Ketergantungan:** `CR-002B`, keputusan SOP transisi validasi & penanganan karantina sementara.
- **File / Komponen Terdampak:** `server/services/documentService.ts`, `knowledgeService.ts`, `regulatoryService.ts`, `sopService.ts`, `firestore.rules`.
- **Risiko:** Perubahan status awal upload Stage 1 dapat memengaruhi asumsi test `DOC-T01..T11` jika tidak ditangani *backward-compatible*.
- **Kompleksitas:** **Sedang–Tinggi** · **Potensi Biaya:** **$0**.
- **Kebutuhan Persetujuan:** **Wajib** (SOP tata kelola karantina & SoD).
- **Acceptance Criteria:** Dokumen baru tidak pernah langsung masuk KB/AI sebelum scan bersih + validasi + approval; audit trail mencatat setiap transisi.
- **Rollback Plan:** Feature flag mode transisi + revert file service.

---

## CR-002D — Approved Document Scanning Integration (`ISS-INT-02`)
- **Tujuan:** Mengintegrasikan pemindaian malware otomatis (SOC korporat **atau** ClamAV self-hosted terisolasi di `asia-southeast2`).
- **Ruang Lingkup:** Worker karantina asinkron, pemindahan `quarantine/` → `documents/`, penyimpanan hasil scan & versi signature, alert infeksi, penonaktifan blokir bila `CLEAN`.
- **Ketergantungan:** Persetujuan tertulis InfoSec & PO terkait pilihan provider/compute, IAM service account, dan anggaran.
- **File / Komponen Terdampak:** Adapter scanning baru (`server/services/malwareScanner.ts`), `knowledgeService.ts`, `documentService.ts`, `storage.rules` (prefix karantina), infrastruktur Cloud Run/VM.
- **Risiko:** *False positive*, latency pemindaian file besar, biaya compute idle.
- **Kompleksitas:** **Tinggi** · **Potensi Biaya:** **Ada** (compute VM/Cloud Run untuk ClamAV **atau** kontrak komersial).
- **Kebutuhan Persetujuan:** **Wajib** (InfoSec + Infra + PO + Budget).
- **Acceptance Criteria:** File uji EICAR terdeteksi & tertahan (`INFECTED`); file bersih berpindah status ke `CLEAN`; audit mencatat event & versi signature.
- **Rollback Plan:** Set `malwareScanningEnabled: false` → kembali ke mode fail-closed `QUARANTINED`.

---

## CR-002E — Document Processing Readiness (Non-OCR)
- **Tujuan:** Menyiapkan ekstraksi teks biner untuk format berbasis teks (PDF text, DOCX, XLSX, PPTX opsional) tanpa OCR.
- **Ruang Lingkup:** Evaluasi & penambahan parser lokal ringan (pasca izin dependency), ekstraksi `pageCount` otomatis, deteksi akurat `PDF text` vs `PDF scan (OCR_REQUIRED)`.
- **Ketergantungan:** `CR-002A`, `CR-002C`, `CR-002D`, serta persetujuan penambahan dependensi parser.
- **File / Komponen Terdampak:** `package.json`, service ekstraksi dokumen baru, `knowledgeService.ts`.
- **Risiko:** PDF kompleks/terkunci password, ukuran bundle/memori server.
- **Kompleksitas:** **Sedang** · **Potensi Biaya:** **$0** (library open-source lokal).
- **Kebutuhan Persetujuan:** **Wajib** untuk penambahan npm dependency baru.
- **Acceptance Criteria:** PDF teks/DOCX/XLSX teruji mengekstrak teks & metadata dasar; PDF pindaian terdeteksi jujur sebagai `OCR_REQUIRED` (ditangani pada **CR-003**).
- **Rollback Plan:** Lepas adapter parser & dependensi; kembali ke mode input `contentText`.

---

## CR-002F — Integration Testing & Acceptance
- **Tujuan:** Pengujian menyeluruh end-to-end seluruh rantai upload → karantina → scan → validasi → approval → KB (serta uji live browser `320px–1920px`).
- **Ruang Lingkup:** Suite test integrasi baru, uji negatif keamanan (`EICAR`, bypass karantina prod, cross-airport scope, unauthorized confidentiality), uji visual manual Preview & dokumentasi penerimaan.
- **Ketergantungan:** Selesainya `CR-002A` s.d. `CR-002E` + tersedianya sample dokumen resmi non-rahasia CGK.
- **File / Komponen Terdampak:** `tests/`, laporan QA & acceptance.
- **Risiko:** Temuan minor dari browser fisik atau Rules Playground.
- **Kompleksitas:** **Sedang** · **Potensi Biaya:** **$0** (non-prod).
- **Kebutuhan Persetujuan:** Sign-off Project Owner sebelum meninjau kesiapan produksi.
- **Acceptance Criteria:** `tsc --noEmit` PASS, `vite build` PASS, 100% automated tests PASS (termasuk baseline 84+), uji EICAR & Rules Playground PASS, tinjauan visual manual selesai.
- **Rollback Plan:** Freeze rilis ke baseline pasca-CR-001.
