# STAGE 2 TARGET ARCHITECTURE — ARFF-GOMS CGK

**Model Arsitektur:** Modular Monolith Continuation (mempertahankan Stage 1 React + TypeScript + Vite + Express + Firebase)  
**Dokumen Acuan:** `ARFF-GOMS-SRS-FRS-002 Version 1.0`

---

## 1. Arsitektur Frontend
- SPA React 19 + TypeScript + Tailwind CSS (Bahasa Indonesia konsisten).
- Halaman terintegrasi: `src/pages/KnowledgePlatformPage.tsx` pada rute `/modules/regulatory-knowledge`, mencakup:
  1. Dasbor Regulasi (statistik nyata dari backend, tanpa data simulasi).
  2. Pustaka Regulasi (registrasi, 12 kategori, lifecycle 9-status, versi, checksum SHA-256, relasi).
  3. Manajemen SOP (draf, submit, review, approval dengan Separation of Duties, publish, revisi).
  4. Monitor Pemrosesan (pipeline 14-status, gerbang karantina malware, status OCR).
  5. Asisten Pengetahuan ARFF (RAG berlandaskan sumber, struktur 4-lapis `KETENTUAN SUMBER` / `ANALISIS AI` / `REKOMENDASI` / `BELUM TERVERIFIKASI`, panel sitasi terverifikasi, riwayat percakapan & umpan balik).
  6. Perbandingan Regulasi (matriks perubahan `ADDED`, `MODIFIED`, `DELETED`, `RETAINED`, `RELOCATED`, `UNCLEAR` + workflow review manusia).
  7. Pencarian Cerdas (pencarian nomor, judul, otoritas, tahun, pasal, kategori, status, versi, keyword/skor relevansi yang dipisahkan dari otoritas hukum).
- Seluruh kontrol UI mengikuti izin dari `useAuth().can(...)`, namun keamanan utama tetap di backend Express dan `firestore.rules`.

## 2. Arsitektur Backend (Express Modular Monolith)
Layanan baru di `server/services/`:
- `regulatoryService.ts`: registrasi, deteksi duplikat (nomor + versi / SHA-256), lifecycle state machine, multi-versi immutable, relasi regulasi.
- `sopService.ts`: registrasi SOP, workflow `DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED → PUBLISHED` (serta `RETURNED_FOR_REVISION`, `REJECTED`, `WITHDRAWN`, `SUPERSEDED`), Separation of Duties (creator ≠ approver).
- `knowledgeService.ts`: pipeline pemrosesan dokumen (ekstraksi teks UTF-8, deteksi `OCR_REQUIRED`, gerbang karantina malware), chunking idempoten per pasal/bagian/halaman, pencarian cerdas, orkestrasi RAG, verifikasi sitasi ketat, proteksi prompt injection, percakapan & umpan balik.
- `comparisonService.ts`: perbandingan struktural berbasis pasal/bagian antar versi dokumen nyata + workflow review manusia.
- `aiProvider.ts`: abstraksi penyedia AI (`AiProvider` interface). Implementasi default `UnconfiguredAiProvider` mengembalikan status `PROVIDER_APPROVAL_REQUIRED` sehingga tidak ada panggilan LLM berbayar tanpa persetujuan.

Router baru di `server/routes/`:
- `regulatoryRoutes.ts` (`/api/regulatory/*`)
- `sopRoutes.ts` (`/api/sop/*`)
- `knowledgeRoutes.ts` (`/api/knowledge/*`)

Seluruh router menggunakan middleware Stage 1 eksisting (`authenticate`, CSRF cookie guard, airport scope `CGK`, `requirePermission`, centralized error handler, `AuditService`).

## 3. Arsitektur Data Firestore (Usulan Target Persisten)
Sesuai aturan *no duplicate collections*, koleksi Stage 1 (`/admins`, `/users`, `/documents`, `/audit_logs`, `/system_config`, `/aep_scenarios`, `/exercises`) tetap utuh. Koleksi logis Stage 2 (diimplementasikan di `MemoryStore` adapter untuk verifikasi & pengujian; migrasi ke Firestore persisten menunggu persetujuan skema & RBAC CR):
- `regulatory_documents`, `regulatory_versions`, `regulatory_relationships`
- `sop_documents`, `sop_versions`, `sop_approvals`
- `knowledge_processing_jobs`, `knowledge_chunks`, `knowledge_publications`
- `ai_conversations`, `ai_messages`, `ai_citations`, `knowledge_feedback`
- `regulatory_analyses`, `regulatory_change_items`

Prinsip integritas: ID stabil, timestamp server, validasi referensial, penulisan transaksional/rollback jika audit gagal, job idempoten, dan tidak ada overwrite file/versi historis.

## 4. Integrasi Firebase Storage
- Menggunakan pola path terisolasi `/airports/CGK/documents/{moduleCode}/{documentId}/{versionId}_{fileName}`.
- **Status Produksi:** `BLOCKED` hingga `storage.rules` diterbitkan manual di Firebase Console dan diperkuat untuk memeriksa role/allowlist.

## 5. Pipeline Pemrosesan Dokumen & OCR
`UPLOADED → VALIDATING → (QUARANTINED | SCANNING → SCAN_FAILED) → (EXTRACTING | OCR_REQUIRED) → PARSING → QUALITY_REVIEW → INDEXING → READY_FOR_VALIDATION → APPROVED_FOR_KNOWLEDGE_BASE → PUBLISHED` (atau `PROCESSING_FAILED`).
- File biner/PDF tanpa OCR engine otomatis ditandai `OCR_REQUIRED` dan tidak dipublikasikan sebagai sumber AI terverifikasi.
- Dokumen yang belum melewati malware scanning ditandai `QUARANTINED` (atau `scanStatus: 'PENDING_INTEGRATION'`) dan tidak masuk ke indeks Knowledge Base terverifikasi.

## 6. Arsitektur Pencarian, Embedding & RAG
- **Tahap saat ini (tanpa dependensi berbayar):** Pencarian metadata + keyword terstruktur + pemeringkatan BM25/TF-IDF sederhana di memori dengan pembatasan scope `CGK` dan status kelayakan sumber (`PUBLISHED` / `APPROVED_FOR_KNOWLEDGE_BASE`, serta pengungkapan eksplisit untuk sumber historis/revoked jika diminta).
- **Tahap produksi lanjutan (menunggu persetujuan):** Integrasi embedding & vector store (lihat `STAGE_2_AI_PROVIDER_ASSESSMENT.md`).

## 7. Arsitektur Verifikasi Sitasi & Perlindungan Prompt Injection
- **Pra-retrieval Authorization:** Filter hak akses, `airportCode == 'CGK'`, dan status kelayakan dokumen dijalankan **sebelum** konten masuk ke konteks jawaban.
- **Data Untrusted Framing:** Teks dokumen dibungkus sebagai data pasif dan tidak dapat mengubah instruksi sistem atau izin pengguna. Pola injeksi prompt eksplisit ditandai dan dinetralisasi.
- **Verifikasi Sitasi:** Setiap sitasi wajib cocok dengan `documentId`, `versionId`, `chunkId`, `page`, dan `section` yang benar-benar ada di store. Sitasi yang gagal diverifikasi **ditolak** dan tidak ditampilkan sebagai terverifikasi.

## 8. Arsitektur Perbandingan Regulasi
- Memecah teks versi lama & versi baru berdasarkan penanda `BAB`/`Pasal`/`Bagian`/`Ayat`/paragraf.
- Mengklasifikasikan secara deterministik: `ADDED`, `MODIFIED`, `DELETED`, `RETAINED`, `RELOCATED`, atau `UNCLEAR`.
- Menyertakan peringatan ketentuan peralihan (*transition provision*) dan larangan menyimpulkan pencabutan hanya karena suatu pasal tidak ditemukan.

## 9. Batasan Keamanan, Audit & Penanganan Kegagalan
- Kegagalan penyedia AI ditangani secara terkendali (`AI_PROVIDER_UNAVAILABLE` / `PROVIDER_APPROVAL_REQUIRED`) tanpa membocorkan kredensial atau mengarang jawaban regulasi.
- Seluruh aksi penting mencatat audit event melalui `AuditService` eksisting (redaksi otomatis secret/token/password, rollback jika audit wajib gagal).
- Seluruh kredensial AI/search disimpan **hanya** di environment server (bukan `VITE_*`).
