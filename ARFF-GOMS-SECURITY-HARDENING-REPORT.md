# LAPORAN PENGUATAN KEAMANAN — ARFF-GOMS CGK (POST STAGE 2)

**Sistem:** ARFF Governance & Operational Management System (ARFF-GOMS)  
**Bandar Udara:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Tanggal Laporan:** 2026-12-23  
**Cakupan:** Fase 1 (Unified Session), Fase 2 (Bootstrap Security), Fase 4 (Access Control Hardening)

---

## 1. Penyatuan Sesi Autentikasi (Fase 1)

| Kontrol Keamanan | Status | Bukti Implementasi |
| :--- | :--- | :--- |
| Satu cookie sesi `HttpOnly` (`arff_session`) | **LULUS** | Atribut `HttpOnly; Secure; SameSite=None; Partitioned` di `server/security/cookies.ts`. |
| Tidak ada raw token sesi di JSON respons | **LULUS** | `POST /api/auth/login`, `/bootstrap`, `/firebase-session`, `/session` tidak mengembalikan properti `token`. |
| Penghapusan bypass `Authorization: Bearer` | **LULUS** | `server/middleware/authenticate.ts` menolak permintaan API terlindungi tanpa cookie `arff_session` (teruji di `AUTH-002` -> HTTP 401). |
| Verifikasi server-side Firebase ID Token | **LULUS** | `server/services/authService.ts` memakai `verifyFirebaseIdToken()` melalui Firebase Admin SDK (teruji dengan verifier injeksi pada `AUTH-001..010`). |
| Pengikatan identitas ke Firebase UID | **LULUS** | Sesi diterbitkan untuk `decoded.uid` terverifikasi; bukan dari body/query/header klien. |
| Perlindungan CSRF & `Sec-Fetch-Site` | **LULUS** | `Sec-Fetch-Site: cross-site` selalu ditolak dengan HTTP 403 `CSRF_REJECTED`, termasuk jika header kustom disertakan (`AUTH-003`). |
| Pencabutan sesi lama saat ganti akun | **LULUS** | `handleFirebaseSessionExchange` mencabut cookie sesi lama sebelum menerbitkan sesi baru (`AUTH-004`). |
| Masa berlaku & invalidasi logout | **LULUS** | Sesi kedaluwarsa ditolak & dibersihkan (`AUTH-005`), logout membatalkan sesi server & menghapus cookie (`AUTH-006`). |
| Frontend Stage 2 terbuka untuk sesi terpadu | **LULUS** | `KnowledgePlatformPage.tsx` tidak lagi memblokir `sessionMode === 'firebase'` dan menggunakan `backendSessionReady` + tombol sambungkan ulang. |

---

## 2. Pengamanan `POST /api/auth/bootstrap` (Fase 2)

| Skenario Uji | Kode/Hasil Aktual | Status |
| :--- | :--- | :--- |
| Bootstrap tanpa token Firebase | HTTP `401 FIREBASE_TOKEN_REQUIRED` (teruji unit & curl live) | **LULUS** |
| Bootstrap dengan token tidak valid | HTTP `401 INVALID_FIREBASE_TOKEN` (tidak membocorkan detail internal) | **LULUS** |
| Bootstrap dengan token kedaluwarsa | HTTP `401 INVALID_FIREBASE_TOKEN` (pesan seragam aman) | **LULUS** |
| Manipulasi `uid`, `role`, `airportScope`, `isAdmin` | HTTP `400 VALIDATION_ERROR` oleh Zod `.strict()` (teruji unit & curl live) | **LULUS** |
| Bootstrap tanpa validasi asal / CSRF | HTTP `403 CSRF_REJECTED` | **LULUS** |
| Bootstrap oleh email bukan pemilik terotorisasi | HTTP `403 BOOTSTRAP_FORBIDDEN` | **LULUS** |
| Bootstrap oleh pemilik terverifikasi | HTTP `201`, UID terikat ke Firebase UID, tanpa raw token di JSON | **LULUS** |
| Bootstrap berulang setelah akun admin ada | HTTP `409 BOOTSTRAP_LOCKED` | **LULUS** |
| Permintaan bootstrap berlebihan | HTTP `429` dari rate limiter (maks. 10 / 15 menit) | **LULUS** |

Selain perbaikan backend, formulir klaim email/peran lokal di `src/pages/LoginPage.tsx` dihapus dan diganti panduan agar pemilik melakukan inisialisasi melalui akun Google terverifikasi atau konfigurasi variabel lingkungan `ARFF_ADMIN_PASSWORD`.

---

## 3. Penguatan Kontrol Akses (Fase 4)

| Celah Audit Awal | Perbaikan | Verifikasi |
| :--- | :--- | :--- |
| Kebocoran jumlah dokumen/job/chunk `isRestricted` di dasbor | `getDashboardStats()` menyaring dokumen regulasi, job pemrosesan, dan chunk KB terbatas bila pengguna tidak memiliki `documents.update`. | `ACL-002`: admin melihat 2/2/2, viewer melihat 1/1/1. |
| `processDocument()` dapat memproses regulasi `isRestricted` oleh pihak tidak berwenang | Menambahkan guard `DOCUMENT_RESTRICTED` (HTTP 403) sebelum pemrosesan. | `ACL-004` LULUS. |
| `regulatoryService.getById()` menampilkan relasi menuju dokumen terbatas | Menyaring relasi yang berujung pada dokumen `isRestricted` bila pemanggil tidak memiliki `documents.update`. | `ACL-003`: viewer melihat 0 relasi ke dokumen terbatas. |
| `regulatoryService.register()` menerima `isRestricted: true` dari pemanggil tanpa `documents.update` | Menolak dengan HTTP 403 `DOCUMENT_RESTRICTED`. | `ACL-001` LULUS. |
| `regulatoryService.addRelationship()`, `createVersion()`, `transition()` tanpa guard `isRestricted` | Menambahkan pemeriksaan `DOCUMENT_RESTRICTED` di tingkat service (melengkapi RBAC route). | `ACL-005` LULUS (route `403 FORBIDDEN` & service `403 DOCUMENT_RESTRICTED`). |
| `comparisonService.review()` tanpa guard `isRestricted` | Menambahkan pemeriksaan `referencesRestrictedDoc()` di tingkat service. | `ACL-006` LULUS (route `403 FORBIDDEN` & service `403 DOCUMENT_RESTRICTED`). |
| `sopService.createRevision()` mengaburkan versi `PUBLISHED` sebelumnya | Menyimpan `publishedVersion` dan `publishedVersionId` pada `SopDocument` saat terbit dan mempertahankannya selama revisi `DRAFT`. | `SOP-001..008` LULUS. |
| Ketidakselarasan peran pada draf `storage.rules` | Menghapus `arff_commander` & `document_controller`, menambahkan `safety_risk_officer`, `evaluator`, `planning_budget_officer` agar identik dengan `firestore.rules`. | Validasi kode selesai; **deploy manual Console tetap BLOCKED**. |

---

## 4. Pemeriksaan Dependensi & Rules

- `bun audit`: **0 kerentanan** ditemukan (497 paket diperiksa).
- `npx eslint firestore.rules`: **LULUS** (exit code 0).
- `shared/rbac.ts`: **tidak diubah** (18 kode izin tetap utuh).

---

## 5. Catatan Residual & Risiko yang Masih Terbuka

1. **Verifikasi Token Firebase Live & Persistensi IAM:** Pengujian backend menggunakan verifier token injeksi karena peran IAM Firestore server (`roles/datastore.user`) belum diberikan ke service account preview.
2. **Variabel Lingkungan Produksi/Berbagi:** `ARFF_ADMIN_PASSWORD` dan `SESSION_SECRET` wajib dikonfigurasi sebelum aplikasi dibagikan atau dideploy di luar mode dev.
3. **Empat Komponen Eksternal Tetap `BLOCKED`:** AI Provider, Malware Scanner, OCR Engine, dan aktivasi manual Firebase Storage Rules di Console.
