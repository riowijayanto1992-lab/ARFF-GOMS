# STAGE 2 REQUIREMENT TRACEABILITY MATRIX — ARFF-GOMS CGK

**Spesifikasi:** `ARFF-GOMS-SRS-FRS-002 Version 1.0`  
**Prinsip RBAC:** Tidak memodifikasi matriks 10 peran Stage 1 untuk Stage 2 tanpa persetujuan formal Project Owner. Seluruh endpoint Stage 2 dipetakan ke izin eksisting di `shared/rbac.ts`, dengan kolom *Usulan Izin Stage 2 (Change Request)* sebagai dokumentasi tata kelola.

---

## Matriks Penelusuran Persyaratan (RTM)

| Req ID | Modul | Komponen Frontend | Layanan Backend | Endpoint API | Entitas / Koleksi | Izin Eksisting (Aktif) | Usulan Izin Stage 2 (CR) | Audit Event | Uji Penerimaan | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| **REG-M2.1-01** | 2.1 Regulatory Library | `KnowledgePlatformPage` (Tab Pustaka Regulasi) | `RegulatoryService` | `POST /api/regulatory`, `GET /api/regulatory`, `GET /api/regulatory/:id` | `regulatory_documents` | `documents.upload` / `documents.read` | `regulatory.create` / `regulatory.read` | `regulatory.register` | `REG-001`, `REG-002`, `REG-003` | `IMPLEMENTED` (in-memory adapter) |
| **REG-M2.1-02** | 2.1 Klasifikasi 12 Kategori | `KnowledgePlatformPage` (Filter & form kategori) | `RegulatoryService` | `GET /api/regulatory?category=...` | `regulatory_documents` | `documents.read` | `regulatory.read` | — | `REG-001` | `IMPLEMENTED` |
| **REG-M2.1-03** | 2.1 Lifecycle 9 Status & Transisi | `KnowledgePlatformPage` (Aksi status) | `RegulatoryService` | `POST /api/regulatory/:id/transition`, `POST /api/regulatory/:id/validate`, `POST /api/regulatory/:id/publish` | `regulatory_documents` | `documents.update` / `documents.delete` (publish/revoke/archive) | `regulatory.validate` / `regulatory.publish` / `regulatory.archive` | `regulatory.transition`, `regulatory.validate`, `regulatory.publish`, `regulatory.revoke` | `REG-006`, `REG-008` | `IMPLEMENTED` |
| **REG-M2.1-04** | 2.1 Versioning & SHA-256 | `KnowledgePlatformPage` (Riwayat versi) | `RegulatoryService` | `GET /api/regulatory/:id/versions`, `POST /api/regulatory/:id/versions` | `regulatory_versions` | `documents.read` / `documents.upload` | `regulatory.read` / `regulatory.update` | `regulatory.version_create` | `REG-004`, `REG-005`, `REG-009` | `IMPLEMENTED` |
| **REG-M2.1-05** | 2.1 Relasi Regulasi | `KnowledgePlatformPage` (Panel relasi) | `RegulatoryService` | `POST /api/regulatory/:id/relationships`, `GET /api/regulatory/:id` | `regulatory_relationships` | `documents.update` / `documents.read` | `regulatory.update` / `regulatory.read` | `regulatory.relationship_create` | `REG-007` | `IMPLEMENTED` |
| **SOP-M2.2-01** | 2.2 SOP Registration | `KnowledgePlatformPage` (Tab SOP) | `SopService` | `GET /api/sop`, `POST /api/sop`, `PATCH /api/sop/:id` | `sop_documents` | `documents.read` / `documents.upload` / `documents.update` | `sop.read` / `sop.create` | `sop.create`, `sop.update` | `SOP-001` | `IMPLEMENTED` |
| **SOP-M2.2-02** | 2.2 SOP Workflow & SoD | `KnowledgePlatformPage` (Alur review/approve/publish) | `SopService` | `POST /api/sop/:id/submit`, `POST /api/sop/:id/review`, `POST /api/sop/:id/approve`, `POST /api/sop/:id/publish` | `sop_documents`, `sop_approvals` | `documents.upload` (submit), `documents.update` (review), `documents.delete` (approve/publish) | `sop.submit` / `sop.review` / `sop.approve` / `sop.publish` | `sop.submit`, `sop.review`, `sop.approve`, `sop.publish` | `SOP-002`, `SOP-003`, `SOP-004`, `SOP-005`, `SOP-008` | `IMPLEMENTED` |
| **SOP-M2.2-03** | 2.2 SOP Revisi Multi-Versi | `KnowledgePlatformPage` (Riwayat versi SOP) | `SopService` | `GET /api/sop/:id/versions`, `POST /api/sop/:id/versions` | `sop_versions` | `documents.read` / `documents.upload` | `sop.read` / `sop.create` | `sop.version_create` | `SOP-006`, `SOP-007` | `IMPLEMENTED` |
| **PROC-M2.3-01** | Document Processing Pipeline | `KnowledgePlatformPage` (Tab Monitor Pemrosesan) | `ProcessingService` | `POST /api/knowledge/process/:docType/:id`, `GET /api/knowledge/jobs`, `GET /api/knowledge/jobs/:id` | `knowledge_processing_jobs`, `knowledge_chunks`, `knowledge_publications` | `documents.upload` / `documents.read` / `documents.update` | `knowledge.governance` | `knowledge.process`, `knowledge.publish` | `REG-009`, `AI-001` | `IMPLEMENTED` (teks UTF-8; OCR & malware gated) |
| **PROC-M2.3-02** | Malware Scanning | Banner status pemrosesan | `ProcessingService` | Gate otomatis saat upload/process | `knowledge_processing_jobs` | — | `knowledge.governance` | `knowledge.process` | — | **BLOCKED** — layanan antivirus belum terintegrasi |
| **PROC-M2.3-03** | OCR Hasil Pindai PDF | Banner status pemrosesan | `ProcessingService` | Status `OCR_REQUIRED` | `knowledge_processing_jobs` | — | `knowledge.governance` | — | — | **BLOCKED** — mesin OCR belum terinstal |
| **AI-M2.3-01** | 2.3 ARFF Knowledge Assistant (RAG) | `KnowledgePlatformPage` (Tab Asisten Pengetahuan) | `KnowledgeService`, `AiProvider` | `POST /api/knowledge/query`, `GET /api/knowledge/conversations`, `POST /api/knowledge/feedback` | `ai_conversations`, `ai_messages`, `ai_citations`, `knowledge_feedback` | `documents.read` | `knowledge.ask` | `knowledge.query` | `AI-001..AI-010` | `PARTIAL` — pipeline RAG & verifikasi sitasi aktif; **Live LLM BLOCKED (Menunggu Persetujuan Penyedia AI)** |
| **AI-M2.3-02** | 2.3 Verifikasi Sitasi | Panel sitasi & buka sumber | `KnowledgeService` | `GET /api/knowledge/citations/:id` | `ai_citations`, `knowledge_chunks` | `documents.read` | `knowledge.ask` | — | `AI-004`, `AI-009`, `SRC-007` | `IMPLEMENTED` |
| **AI-M2.3-03** | 2.3 Prompt Injection & Auth Pre-Filter | — | `KnowledgeService` | `POST /api/knowledge/query` | `knowledge_chunks` | `documents.read` | `knowledge.ask` | `knowledge.query` | `AI-007`, `AI-008` | `IMPLEMENTED` |
| **CMP-M2.4-01** | 2.4 Regulatory Change Analysis | `KnowledgePlatformPage` (Tab Perbandingan Regulasi) | `ComparisonService` | `POST /api/regulatory/compare`, `GET /api/regulatory/analyses`, `GET /api/regulatory/analyses/:id` | `regulatory_analyses`, `regulatory_change_items` | `documents.read` / `documents.update` | `regulatory.compare` | `comparison.create` | `CMP-001..CMP-007` | `IMPLEMENTED` |
| **CMP-M2.4-02** | 2.4 Human Review Analisis | Panel tinjauan perubahan | `ComparisonService` | `POST /api/regulatory/analyses/:id/review` | `regulatory_analyses` | `documents.delete` (otoritas validasi) | `regulatory.analysis.approve` | `comparison.review` | `CMP-008`, `CMP-009` | `IMPLEMENTED` |
| **SRC-M2.5-01** | 2.5 Intelligent Search & Citation | `KnowledgePlatformPage` (Tab Pencarian Cerdas) | `KnowledgeService` | `POST /api/knowledge/search` | `regulatory_documents`, `sop_documents`, `knowledge_chunks` | `documents.read` | `knowledge.search` | — | `SRC-001..SRC-007` | `IMPLEMENTED` (keyword + lexical hybrid; vector embedding eksternal **BLOCKED**) |
| **SEC-201..204** | Keamanan & Storage | — | Middleware Stage 1 + `storage.rules` | Seluruh endpoint `/api/regulatory`, `/api/sop`, `/api/knowledge` | — | Terpusat | — | `auth.access_denied` | `SEC-201..SEC-204` | `IMPLEMENTED` (API); Storage production **BLOCKED** sampai `storage.rules` diterbitkan manual |

---

## Usulan Permintaan Perubahan RBAC (Change Request — Belum Diaktifkan)

Untuk tahap produksi penuh setelah disetujui oleh PT Angkasa Pura Indonesia:

| Izin Baru yang Diusulkan | Pemetaan Peran Awal yang Disarankan |
|---|---|
| `regulatory.read`, `sop.read`, `knowledge.search`, `knowledge.ask` | Seluruh 10 peran (dengan pembatasan dokumen terbatas sesuai `airportScope` & klasifikasi) |
| `regulatory.create`, `regulatory.update`, `sop.create`, `sop.submit` | `system_administrator`, `department_head`, `arff_supervisor`, `safety_risk_officer`, `exercise_controller` |
| `regulatory.validate`, `sop.review`, `regulatory.compare` | `department_head`, `safety_risk_officer`, `auditor` |
| `regulatory.publish`, `regulatory.archive`, `sop.approve`, `sop.publish`, `regulatory.analysis.approve` | `system_administrator`, `department_head` (dengan Separation of Duties: tidak boleh menyetujui draf sendiri) |
| `knowledge.review`, `knowledge.governance` | `system_administrator`, `department_head`, `safety_risk_officer` |
