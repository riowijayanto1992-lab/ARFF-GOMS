# LAPORAN PENGUJIAN REGRESI & KEAMANAN — ARFF-GOMS CGK

**Tanggal Eksekusi:** 2026-12-23  
**Perintah Uji:** `npm test -- --test-reporter=spec`  
**Cakupan:** `tests/stage1.acceptance.test.ts`, `tests/stage2.acceptance.test.ts`, `tests/remediation.security.test.ts`

---

## 1. Ringkasan Hasil Pengujian Otomatis

| Suite / Pemeriksaan | Hasil | Keterangan |
| :--- | :--- | :--- |
| `tests/stage1.acceptance.test.ts` (Tahap 1) | **51 / 51 LULUS** | Seluruh skenario autentikasi, RBAC, audit, scope CGK, dan manajemen dokumen berjalan penuh memakai **cookie `HttpOnly` + header CSRF**. |
| `tests/stage2.acceptance.test.ts` (Latihan + Tahap 2) | **8 / 8 LULUS** | Latihan darurat (`EX-T01..T07`), regulasi (`REG-001..009`), SOP (`SOP-001..008`), pencarian/AI (`SRC/AI`), perbandingan (`CMP-001..009`), dan `SEC-201..204`. |
| `tests/remediation.security.test.ts` (Baru — P0/P1) | **4 / 4 grup skenario LULUS** | `AUTH-001..010`, `BOOT-001..008`, `DB-001..010`, dan `ACL-001..010`. |
| **Total Test Case Otomatis** | **63 / 63 LULUS (0 gagal, 0 dilewati)** | Durasi eksekusi: ~18,96 detik. |
| Kompilasi Build (`vite build`) | **LULUS** | Berhasil tanpa error. |
| Type Checking (`tsc --noEmit`) | **LULUS** | 0 error TypeScript. |
| Linting Firestore Rules (`npx eslint firestore.rules`) | **LULUS** | Exit code 0. |
| Audit Dependensi (`bun audit`) | **LULUS** | 0 kerentanan pada 497 paket. |

---

## 2. Rincian Uji Remediasi Baru (`tests/remediation.security.test.ts`)

1. **`AUTH-001..010` — LULUS**
   - Pertukaran Firebase ID token via `/api/auth/session` dan `/api/auth/firebase-session` menghasilkan cookie `arff_session` dengan flag `HttpOnly; Secure` dan **tanpa** raw token di JSON body.
   - Penggunaan `Authorization: Bearer` pada endpoint terlindungi ditolak (HTTP `401 UNAUTHENTICATED`).
   - Permintaan mutasi dengan `Sec-Fetch-Site: cross-site` ditolak (HTTP `403 CSRF_REJECTED`) meskipun membawa header kustom.
   - Pergantian akun mencabut cookie sesi akun sebelumnya seketika.
   - Sesi kedaluwarsa ditolak & dibersihkan dari store; logout membatalkan sesi aktif.

2. **`BOOT-001..008` — LULUS**
   - Tanpa token (`401 FIREBASE_TOKEN_REQUIRED`), token tidak valid (`401 INVALID_FIREBASE_TOKEN`), token kedaluwarsa (`401 INVALID_FIREBASE_TOKEN` seragam).
   - Payload manipulatif (`uid`, `role`, `airportScope`, `isAdmin`) ditolak (HTTP `400 VALIDATION_ERROR` via Zod `.strict()`).
   - Tanpa header CSRF ditolak (HTTP `403 CSRF_REJECTED`).
   - Email non-pemilik ditolak (HTTP `403 BOOTSTRAP_FORBIDDEN`).
   - Token pemilik terverifikasi berhasil tepat satu kali (`201`, terikat UID Firebase) lalu terkunci permanen (`409 BOOTSTRAP_LOCKED`).
   - Permintaan berulang berlebihan memicu rate limiter (`429`).

3. **`DB-001..010` — LULUS (via `FakeFirestoreDb` terisolasi)**
   - Menyimpan regulasi, versi, SOP, persetujuan SOP, processing job, knowledge chunk, publication, dan **`server_sessions`**.
   - Injeksi kegagalan penulisan memicu HTTP **`503 PERSISTENCE_WRITE_FAILED`** (tidak pernah mengembalikan sukses palsu).
   - Restart simulasi dengan `MemoryStore` + Express baru memulihkan dokumen, riwayat versi, persetujuan SOP, indeks pencarian, dan sesi cookie aktif.
   - *(Catatan: verifikasi terhadap Cloud Firestore live tetap **BLOCKED** sampai IAM `roles/datastore.user` aktif.)*

4. **`ACL-001..010` — LULUS**
   - `operational_officer` ditolak menandai `isRestricted: true` saat registrasi regulasi (`403 DOCUMENT_RESTRICTED`).
   - `getDashboardStats()` menyembunyikan hitungan dokumen, job, dan chunk terbatas bagi `management_viewer` (`1/1/1` vs admin `2/2/2`).
   - `getById()` menyaring relasi menuju dokumen terbatas untuk viewer (`0` relasi bocor).
   - `processDocument()` menolak pemrosesan dokumen terbatas tanpa `documents.update` (`403 DOCUMENT_RESTRICTED`).
   - `addRelationship()` dan `comparisonService.review()` terverifikasi menolak akses di lapisan route (`403 FORBIDDEN`) **dan** lapisan service (`403 DOCUMENT_RESTRICTED`).

---

## 3. Uji Asap Live Server (Port 3000 Setelah Restart)

| Endpoint | Permintaan | Respons Aktual |
| :--- | :--- | :--- |
| `GET /api/system/health` | Tanpa sesi | **HTTP 200** `{"status":"ok","airportCode":"CGK","stage":"stage-1"}` |
| `GET /api/auth/status` | Tanpa sesi | **HTTP 200** `persistenceMode: "in-memory-local-adapter"` *(jujur)* |
| `GET /api/system/persistence-status` | Tanpa sesi | **HTTP 401** `UNAUTHENTICATED` |
| `POST /api/auth/bootstrap` | Tanpa token | **HTTP 401** `FIREBASE_TOKEN_REQUIRED` |
| `POST /api/auth/bootstrap` | Body `{"uid":"spoof","role":"system_administrator"}` | **HTTP 400** `VALIDATION_ERROR` |
| `POST /api/auth/firebase-session` | Token tidak valid | **HTTP 401** `INVALID_FIREBASE_TOKEN` |
