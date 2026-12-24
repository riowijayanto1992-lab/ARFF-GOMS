# STATUS KESIAPAN LIVE CLOUD FIRESTORE — ARFF-GOMS CGK

- **Proyek Firebase:** `gen-lang-client-0975147263`
- **Database Firestore:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`
- **Storage Bucket:** `gen-lang-client-0975147263.firebasestorage.app`
- **Service Account Preview (terverifikasi dari metadata container):** `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`
- **Tanggal Pemeriksaan Live:** 23 Desember 2026
- **Mode Pemeriksaan:** *Read-Only* (tanpa penulisan data maupun perubahan IAM/Rules)

---

## 1. Hasil Probe Live Aktual

| Komponen / Jalur | Hasil Pemeriksaan | Status |
|---|---|---|
| **Server-Side Admin SDK (`probeAdminFirestoreAccess()`)** | `connected: false`, `reason: "iam_permission_denied"`, pesan: *"Izin IAM Firestore (roles/datastore.user) belum diberikan pada akun layanan pratinjau."* | **BLOCKED** |
| **Runtime Mode Server (`GET /api/auth/status`)** | `persistenceMode: "in-memory-local-adapter"`, `envAdminConfigured: false`, `bootstrapRequired: false` *(in-memory proses saat ini)*. | **BLOCKED** *(mode live Firestore)* |
| **Client-Side Firebase SDK (Tahap 1 & Latihan Darurat)** | Terkonfigurasi ke `projectId` & `firestoreDatabaseId` bernama secara eksplisit; mutasi jadwal & kehadiran menggunakan `writeBatch` / `runTransaction` atomik dengan `audit_logs` (`src/firebase/dataService.ts:1698-2000`). | **PARTIALLY VERIFIED** *(kode & rules siap; uji tulis interaktif akun Google produksi tidak dieksekusi di audit read-only)* |
| **Validasi ESLint `firestore.rules`** | `npx eslint firestore.rules` → exit code `0` (`ESLINT_RULES_OK`). | **VERIFIED** |
| **Global Default-Deny Koleksi Tahap 2 & `server_sessions`** | Koleksi Tahap 2 dan `/server_sessions/{tokenHash}` tercantum di `firebase-blueprint.json:399-446` dan otomatis ditolak bagi akses klien langsung oleh aturan `match /{document=**} { allow read, write: if false; }` (`firestore.rules:6-9`). | **VERIFIED** |

---

## 2. Audit Keamanan `firestore.rules` (Baris per Baris)

| Kontrol | Lokasi | Status | Catatan |
|---|---|---|---|
| Default deny global | `firestore.rules:6-9` | **VERIFIED** | Seluruh path yang tidak disebut eksplisit (termasuk koleksi Tahap 2 & `server_sessions`) ditolak untuk klien. |
| Bootstrap Admin email | `firestore.rules:28-30` | **VERIFIED** | Cocok dengan `BOOTSTRAPPED_ADMIN_EMAIL` di `server/firebase/admin.ts:17` (`riowijayanto1992@gmail.com`). |
| Syarat `deletion_requested` untuk arsip/penolakan dokumen (`INC1-002`) | `firestore.rules:496-519` | **VERIFIED** | Berlaku untuk `canRequestDeletion()` maupun `isAdmin()`; menolak perubahan status langsung. |
| Imutabilitas riwayat versi dokumen | `firestore.rules:538` | **VERIFIED** | `allow update, delete: if false;` |
| Imutabilitas `audit_logs` | `firestore.rules:677` | **VERIFIED** | `allow update, delete: if false;`, wajib `actorUid == request.auth.uid` & `timestamp == request.time`. |
| State machine status latihan (`INC2-002`) | `firestore.rules:598-609` | **PARTIALLY VERIFIED** | Mengunci transisi `terjadwal → berlangsung\|dibatalkan`, `berlangsung → selesai\|dibatalkan`, tanpa kembali dari terminal state. Belum ada syarat persetujuan *non-self*. |
| Integritas agregat kehadiran (`INC2-001`) | `firestore.rules:610-621,639-659` | **PARTIALLY VERIFIED** | Delta `totalPresent`/`totalExcused`/`totalAbsent` dibatasi ±1 per update. `attendance` `create` memverifikasi `existsAfter` induk, tetapi `update` belum mensyaratkan hal yang sama. |
| Batas ukuran file dokumen (`INC5-006`) | `firestore.rules:202,237,284` | **PARTIALLY VERIFIED** | Masih mengizinkan hingga `50 MB` (`52428800`), sedangkan `server/config.ts:17`, `src/firebase/dataService.ts:1064`, dan `storage.rules:63` memakai `10 MB`. |

---

## 3. Catatan Kritis Keterbatasan & Tata Kelola IAM

1. **Verifikasi Token vs. Firestore Admin SDK:** Verifikasi signature ID token (`verifyIdToken(token)`) tidak memerlukan IAM, tetapi pembacaan/penulisan Firestore server-side memerlukan **`roles/datastore.user`** (dan pengecekan pencabutan token `checkRevoked=true` memerlukan **`roles/firebaseauth.viewer`**).
2. **Proyek Berbayar / Kepemilikan:** Grant IAM hanya dapat diberikan pada proyek Google Cloud/Firebase milik sendiri (*user-owned*). Jangan gunakan akun `Owner` atau `Editor`, dan jangan membuat/menyimpan file service account key di repositori.
3. **Cakupan Grant Preview:** Akun layanan `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` dipakai bersama oleh pratinjau AI Studio milik pemilik proyek, dan grant level proyek mencakup semua database Firestore di proyek tersebut. Untuk aplikasi yang dipublikasikan, periksa kembali service account produksi terpisah.
4. **Celah Konsistensi Adaptor yang Harus Ditutup:** Sebelum bergantung penuh pada mode live `firebase`, tambahkan rollback memori ketika `flushPendingWrites()` gagal serta bungkus `/api/auth` dalam menunggu persistensi `server_sessions`.

---

## 4. Langkah Aktivasi Manual oleh Project Owner (Saat Siap)

1. Buka Google Cloud Console → **IAM & Admin** pada proyek `gen-lang-client-0975147263`.
2. Berikan peran **`roles/datastore.user`** (*Cloud Datastore User*) kepada `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`. *(Opsional jika `checkRevoked=true` akan diaktifkan: `roles/firebaseauth.viewer`.)*
3. Restart server aplikasi.
4. Verifikasi melalui akun admin ke `GET /api/system/persistence-status`: pastikan `firestoreConnected: true` dan `mode: "firebase"`.
5. Jalankan satu siklus uji terisolasi (buat → restart server → baca ulang) untuk memastikan persistensi lintas restart pada data Tahap 2 dan `server_sessions`.
