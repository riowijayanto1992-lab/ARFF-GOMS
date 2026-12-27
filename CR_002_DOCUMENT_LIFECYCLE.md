# CR_002_DOCUMENT_LIFECYCLE.md
## Evaluasi Siklus Hidup Dokumen & Tata Kelola Karantina

| Atribut | Nilai |
| --- | --- |
| Status Dokumen | **RANCANGAN EVALUASI — PHASE ZERO** |
| Sumber Aktual | `shared/types.ts`, `shared/knowledgeTypes.ts`, `server/services/documentService.ts`, `regulatoryService.ts`, `sopService.ts`, `knowledgeService.ts` |

---

## 1. Pemetaan 11 Tahapan Siklus Hidup Usulan vs Implementasi Eksisting

| No | Status Usulan (CR-002) | Stage 1 (`DocumentRecord.status`) | Stage 2 Regulatory (`status`) | Stage 2 SOP (`status`) | Processing Pipeline (`ProcessingJob.status`) | Catatan Gap |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | **Draft** | — *(tidak ada)* | `DRAFT` | `DRAFT` | — | Stage 1 langsung `active` saat unggah |
| 2 | **Uploaded** | `active` *(langsung aktif)* | — *(registrasi = `DRAFT`)* | — | `UPLOADED` | Perlu status awal eksplisit sebelum lolos scan |
| 3 | **Quarantined** | — *(belum ada)* | `malwareScanStatus: PENDING_INTEGRATION` | — | **`QUARANTINED`** *(default jika scanner mati)* | **Gap penting:** upload Stage 1 `/api/documents` belum melalui Gate 1 karantina |
| 4 | **Pending Validation** | — | `SUBMITTED` + `validationStatus: PENDING` | `SUBMITTED` | `READY_FOR_VALIDATION` | Belum ada di Stage 1 |
| 5 | **Under Review** | — | `UNDER_REVIEW` | `UNDER_REVIEW` | `QUALITY_REVIEW` | Tersedia di Stage 2 |
| 6 | **Approved** | — | `APPROVED` | `APPROVED` *(SoD: larang self-approval)* | `APPROVED_FOR_KNOWLEDGE_BASE` | Tersedia di Stage 2 |
| 7 | **Published** | — | `PUBLISHED` | `PUBLISHED` | `PUBLISHED` | Tersedia di Stage 2 |
| 8 | **Active** | `active` | Tercermin pada `PUBLISHED` | Tercermin pada `PUBLISHED` | — | Nama status berbeda (`active` vs `PUBLISHED`) |
| 9 | **Superseded** | — | `SUPERSEDED` | `SUPERSEDED` | — | Tersedia di Stage 2 |
| 10 | **Revoked** | — | `REVOKED` | `WITHDRAWN` | — | Istilah berbeda (`REVOKED` vs `WITHDRAWN`) |
| 11 | **Archived** | `archived` *(via approval hapus)* | `ARCHIVED` | — | — | SOP belum memiliki status `ARCHIVED` terpisah |

---

## 2. Pemisahan 5 Dimensi Status (Target Tata Kelola CR-002C)
Agar dokumen yang **baru diunggah tidak otomatis menjadi sumber pengetahuan AI**, lima dimensi status harus dipisahkan secara tegas:

| Dimensi Status | Contoh Nilai Baku | Fungsi Utama |
| --- | --- | --- |
| 1. **Status Berkas (File Security)** | `UPLOADED`, `SCANNING`, `QUARANTINED`, `CLEAN`, `INFECTED`, `SCAN_FAILED` | Menentukan apakah file aman disimpan/diunduh |
| 2. **Status Pemrosesan (Pipeline)** | `PENDING`, `EXTRACTING`, `OCR_REQUIRED`, `PARSING`, `QUALITY_REVIEW`, `READY_FOR_VALIDATION`, `FAILED` | Mengatur kesiapan teks terstruktur & chunking |
| 3. **Status Persetujuan (Governance)** | `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `RETURNED_FOR_REVISION`, `APPROVED`, `REJECTED` | Menegakkan review manusia & *Separation of Duties* (SoD) |
| 4. **Status Keberlakuan Regulasi (Legal)** | `NOT_YET_EFFECTIVE`, `ACTIVE`, `SUPERSEDED`, `REVOKED`, `ARCHIVED` | Mengatur validitas hukum/operasional berdasarkan tanggal berlaku & relasi |
| 5. **Status Publikasi Pengetahuan (KB/AI)** | `NOT_ELIGIBLE`, `ELIGIBLE`, `PUBLISHED_TO_KB`, `WITHDRAWN_FROM_KB` | Mengunci syarat bahwa **hanya dokumen bersih + tervalidasi + disetujui** yang masuk indeks pencarian AI |

---

## 3. Prinsip Keamanan Alur Karantina & Jejak Audit
- **Default Fail-Closed**: bila pemindaian malware belum aktif (`malwareScanningEnabled: false`), dokumen berada di `QUARANTINED` dan **dilarang masuk ke Knowledge Base / AI** (`IND-04` memblokir bypass di produksi).
- **Perbaikan yang Direncanakan pada `CR-002C`**: sambungkan konsep karantina & `fileSecurityStatus` juga pada unggahan biner Stage 1 (`/api/documents`) tanpa merusak test kompatibilitas `DOC-T01..T11`.
- **Immutability & Audit Trail**: setiap transisi status lintas dimensi, unggahan versi baru, penolakan karantina, maupun persetujuan/penolakan hapus tetap dicatat permanen pada `audit_logs` tanpa menghapus file historis.
- **Sumber AI Terkendali**: dokumen `DRAFT`, `QUARANTINED`, `OCR_REQUIRED`, `REJECTED`, dan `CONFIDENTIAL` (sesuai usulan kerahasiaan) **tidak boleh** dipakai sebagai sumber jawaban AI tanpa status `PUBLISHED_TO_KB`.
