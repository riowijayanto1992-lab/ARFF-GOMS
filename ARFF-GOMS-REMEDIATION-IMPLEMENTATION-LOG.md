# LOG IMPLEMENTASI REMEDIASI P0/P1 — ARFF-GOMS CGK (POST STAGE 2)

**Sistem:** ARFF Governance & Operational Management System (ARFF-GOMS)  
**Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK  
**Bandar Udara Pilot:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Proyek Firebase:** `gen-lang-client-0975147263`  
**Database Firestore:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`  
**Tanggal Implementasi:** 2026-12-23  
**Acuan Rencana:** `ARFF-GOMS-REMEDIATION-PLAN.md` (Gate 0 disetujui Project Owner: *"Setuju lanjutkan"*)

---

## 1. Ringkasan Pelaksanaan per Fase

| Fase | Lingkup | Status Implementasi | Status Operasional Live |
| :--- | :--- | :--- | :--- |
| **Fase 0** | Baseline, pemetaan audit, `ARFF-GOMS-REMEDIATION-PLAN.md`, Gate 0 | **SELESAI** | Disetujui Project Owner |
| **Fase 1** | Penyatuan sesi backend ke satu cookie `HttpOnly` (`arff_session`) berbasis Firebase UID | **SELESAI** | Verifikasi token live menunggu Admin IAM/token Google |
| **Fase 2** | Pengamanan `POST /api/auth/bootstrap` (wajib token Firebase owner, Zod `.strict()`, CSRF, rate limit) | **SELESAI** | Terverifikasi live HTTP 401/400 tanpa token/manipulasi |
| **Fase 3** | Persistensi Firestore Tahap 2 + `server_sessions` + awaited write & HTTP 503 error eksplisit + batch atomik latihan/audit | **SELESAI (Kode & Uji Terisolasi)** | **BLOCKED (Live IAM)** — menunggu peran `roles/datastore.user` |
| **Fase 4** | Penutupan celah `isRestricted`, agregat dasbor, relasi, review analisis, metadata edisi terbit SOP, sinkronisasi peran `storage.rules` | **SELESAI** | Deploy `storage.rules` tetap **BLOCKED** (manual Console) |
| **Fase 5** | Migrasi uji Tahap 1 & 2 ke cookie `HttpOnly`, penambahan `tests/remediation.security.test.ts`, verifikasi & laporan | **SELESAI** | 63/63 uji otomatis LULUS |

---

## 2. Daftar Perubahan File

### Backend & Keamanan
- `server/security/cookies.ts` — Menolak `Sec-Fetch-Site: cross-site` meskipun ada header kustom; atribut `HttpOnly; Secure; SameSite=None; Partitioned` dipertahankan.
- `server/middleware/authenticate.ts` — Menghapus jalur bypass `Authorization: Bearer`; autentikasi endpoint terlindungi hanya dari cookie `HttpOnly` `arff_session` disertai validasi CSRF pada mutasi.
- `server/security/tokens.ts` — Menghubungkan penerbitan, pembersihan kedaluwarsa, dan pencabutan sesi ke hook persistensi `server_sessions`.
- `server/services/authService.ts` — Opsi injeksi `verifyIdToken` untuk pengujian terisolasi dan metode `bootstrapWithFirebaseToken()` (wajib email pemilik terverifikasi, terikat UID Firebase, rollback bila audit wajib gagal).
- `server/routes/authRoutes.ts` — Zod `.strict()` pada `/bootstrap`, `/login`, `/firebase-session`, dan `/session`; CSRF pada pertukaran token & bootstrap; pencabutan sesi lama saat pergantian akun; penghapusan `token` mentah dari body respons JSON.
- `server/app.ts` — Penambahan opsi `verifyIdToken`, middleware `flushStage2Writes` pada rute mutasi `/api/regulatory`, `/api/sop`, `/api/knowledge`, dan penanganan error `PersistenceWriteError` ke HTTP `503 PERSISTENCE_WRITE_FAILED`.
- `server/store/stage2FirestoreSync.ts` — Antarmuka `FirestoreLikeDb` yang dapat diuji, persistensi & hidrasi `server_sessions` (hanya sesi aktif belum kedaluwarsa), pelacakan `pendingWrites`, dan pelaporan error eksplisit melalui `flushPendingWrites()`.
- `server/services/knowledgeService.ts` — Penyaringan dokumen/job/chunk `isRestricted` dari `getDashboardStats()` dan blokir `processDocument()` bagi pengguna tanpa izin `documents.update`.
- `server/services/regulatoryService.ts` — Penyaringan relasi ke dokumen terbatas pada `getById()`; pembatasan flag `isRestricted: true` pada `register()`; pemeriksaan `isRestricted` pada `createVersion()`, `transition()`, dan `addRelationship()`.
- `server/services/comparisonService.ts` — Pemeriksaan `referencesRestrictedDoc()` pada `review()`.
- `server/services/sopService.ts` — Menyimpan `publishedVersion` dan `publishedVersionId` saat `publish()` dan mempertahankannya ketika `createRevision()` membuka draf revisi baru.

### Frontend & Kontrak Data
- `shared/knowledgeTypes.ts` — Penambahan properti opsional `publishedVersion` dan `publishedVersionId` pada `SopDocument`.
- `src/api/client.ts` — Menghapus penyimpanan/pengiriman `Authorization: Bearer` sesi; pengiriman token hanya untuk pertukaran Firebase ID token di `/api/auth/bootstrap` dan `/api/auth/firebase-session`; menghapus tipe `token` dari respons `login`/`bootstrap`.
- `src/api/knowledgeClient.ts` — Menghapus header `Authorization: Bearer`; murni mengandalkan cookie `HttpOnly` dan `X-Requested-With: ARFF-GOMS-Web`.
- `src/context/AuthContext.tsx` — Menambahkan status `backendSessionReady`, `backendSessionError`, dan helper `syncBackendSession()`; menghentikan penelanan error diam-diam saat pertukaran sesi backend; mencabut cookie backend lama saat pergantian akun.
- `src/pages/LoginPage.tsx` — Menghapus formulir klaim email/role bootstrap lokal yang tidak terverifikasi dan menampilkan panduan jelas agar pemilik masuk via Google Firebase atau menyetel `ARFF_ADMIN_PASSWORD`.
- `src/pages/KnowledgePlatformPage.tsx` — Membuka blokir `sessionMode === 'firebase'` dan menggantinya dengan pengecekan `backendSessionReady` dilengkapi tombol **Coba Sambungkan Ulang**.
- `src/firebase/dataService.ts` — Menyatukan penulisan `audit_logs` secara atomik melalui `writeBatch` / `runTransaction` pada `createExercise`, `updateExercise`, `recordAttendance`, dan `updateAttendance` (`INC2-005`).

### Konfigurasi, Skema, Rules & Pengujian
- `firebase-blueprint.json` — Menambahkan koleksi server-only `/server_sessions/{tokenHash}`.
- `storage.rules` — Menyelaraskan daftar peran `canUploadCgkDocuments()` dengan `shared/rbac.ts` dan `firestore.rules` (menghapus `arff_commander` dan `document_controller`, menambahkan `safety_risk_officer`, `evaluator`, `planning_budget_officer`). **Status deploy: tetap BLOCKED (manual Console).**
- `tests/stage1.acceptance.test.ts` — Migrasi harness dari Bearer token ke cookie `HttpOnly` + header CSRF.
- `tests/stage2.acceptance.test.ts` — Migrasi harness dari Bearer token ke cookie `HttpOnly` + header CSRF.
- `tests/remediation.security.test.ts` — Pengujian remediasi baru untuk `AUTH-001..010`, `BOOT-001..008`, `DB-001..010`, dan `ACL-001..010`.
- `package.json` — Menambahkan `tests/remediation.security.test.ts` ke skrip `npm test`.

---

## 3. Batasan yang Dipatuhi

- File `shared/rbac.ts` **tidak diubah** (18 izin terverifikasi tetap utuh: 15 dasar + 3 `exercises.*`).
- Tidak ada fitur Tahap 1 maupun riwayat dokumen/audit yang dihapus.
- Tidak ada layanan berbayar, billing, atau deployment produksi yang diaktifkan.
- Keempat komponen eksternal (**AI Provider**, **Malware Scanner**, **OCR Engine**, **Firebase Storage Rules**) tetap berstatus **BLOCKED**.
- Item lanjutan `INC2-003` (entitas evaluasi pasca-latihan/AAR) tetap berada di antrean sesuai rencana.
- **Tahap 3 (Safety & Risk Management) belum dimulai.**
