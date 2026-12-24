# ARSITEKTUR INTEGRASI AKTUAL & TARGET — ARFF-GOMS CGK

- **Proyek:** ARFF-GOMS CGK — PT Angkasa Pura Indonesia (`CGK/WIII`)
- **Acuan Audit:** `ARFF-GOMS-POST-STAGE-2-INTEGRATION-AUDIT.md`
- **Tujuan:** Mendokumentasikan arsitektur integrasi *as-is* (aktual) yang menyebabkan keterputusan lintas modul serta rancangan target minimal yang aman sebelum memulai Tahap 3.

---

## 1. Arsitektur Aktual (*As-Is*) — Pola *Split-Brain Auth & Persistence*

Sistem saat ini menjalankan **dua jalur terpisah** yang tidak saling terhubung:

```text
+-------------------------------------------------------------------------+
|                           BROWSER (React SPA)                           |
|  AuthContext.tsx (sessionMode: 'firebase' | 'server-cookie' | null)     |
+--------------------+----------------------------------+-----------------+
                     |                                  |
     [Mode A: Google Sign-In]             [Mode B: Email/Password Lokal]
                     |                                  |
                     v                                  v
  signInWithPopup(auth, googleProvider)      POST /api/auth/login | /bootstrap
                     |                                  |
                     v                                  v
  syncFirebasePrincipal()                    Express authService.ts
  (src/firebase/dataService.ts:416-555)      - Lookup: MemoryStore (RAM)
                     |                       - Password: scrypt
                     |                       - UID: usr_<uuid>
                     v                                  |
  Firestore SDK Langsung                                v
  - /users/{firebase_uid}                    Token arff.<32B>.<sig> (HMAC)
  - Guarded by firestore.rules               - Disimpan ter-hash di store.sessions
  - TIDAK memanggil /api/auth/*              - Set-Cookie: arff_session (HttpOnly;
  - TIDAK mendapat cookie arff_session         Secure; SameSite=None; Partitioned)
                     |                       - JUGA dikembalikan di JSON body
                     v                                  |
  [Tahap 1 & Latihan Darurat]                           v
  -> BERJALAN via Firebase SDK               client.ts & knowledgeClient.ts
                                             - Simpan token di inMemoryToken (JS)
  [Tahap 2: Regulasi & Pustaka]              - Kirim Authorization: Bearer + Cookie
  -> TERBLOKIR (KnowledgePlatformPage:       - authenticate.ts: Bearer melewati
     198-228 butuh backend session)            pengecekan CSRF cookie
                                                        |
                                                        v
                                             [API Express Tahap 1 & Tahap 2]
                                             - Data di MemoryStore (hilang restart)
```

### Risiko Struktural Utama (*As-Is*)
1. **Identitas Ganda:** Email yang sama memiliki UID, role, dan status berbeda antara Firestore (`/users/{firebase_uid}`) dan Express `MemoryStore` (`usr_<uuid>`).
2. **Penguncian Modul Tahap 2:** Pengguna Google SSO tidak memiliki cookie backend sehingga tidak dapat mengakses 7 tab *Regulasi & Pustaka*.
3. **Volatilitas Data Tahap 2 & Sesi:** `MemoryStore` + `SESSION_SECRET` *ephemeral* menghapus sesi dan data Tahap 2 setiap server restart.
4. **Ketidaksinkronan Jalur Upload:** Express (`fileValidation.ts`) memvalidasi *magic bytes*/MIME/10 MB; Firebase (`dataService.ts:1019-1045`) mengunggah langsung ke bucket dengan `/storage.rules` belum aktif dan batas `50 MB`.

---

## 2. Arsitektur Target Minimal & Aman (*To-Be*)

Prinsip desain: **pertahankan matriks RBAC Tahap 1 (0 drift), cookie `HttpOnly`, proteksi CSRF, dan isolasi bandara `CGK`** dengan perubahan arsitektur seminimal mungkin.

```text
+-------------------------------------------------------------------------+
|                           BROWSER (React SPA)                           |
|  Login Google (Firebase Auth) -> peroleh Firebase ID Token (sementara)  |
+------------------------------------+------------------------------------+
                                     |
                         POST /api/auth/session
                         (Authorization: Bearer <Firebase ID Token>)
                                     |
                                     v
+-------------------------------------------------------------------------+
|                          EXPRESS BACKEND API                            |
|  1. Verifikasi ID Token via Firebase Admin SDK (verifyIdToken)          |
|  2. Cek /users/{firebase_uid} di Cloud Firestore:                       |
|     allowlisted == true, accountStatus == 'active', airportScope == CGK |
|  3. Evaluasi RBAC Tahap 1 (shared/rbac.ts — tidak diubah)               |
|  4. Terbitkan cookie arff_session HttpOnly saja (tanpa token di JSON)   |
|  5. Validasi CSRF ketat: X-Requested-With == 'ARFF-GOMS-Web' + Origin   |
+------------------------------------+------------------------------------+
                                     |
          +--------------------------+--------------------------+
          |                          |                          |
          v                          v                          v
+-------------------+    +-----------------------+    +-------------------+
| Cloud Firestore   |    | Firebase Storage      |    | Layanan Eksternal |
| (Single Source    |    | (Hardened Rules +     |    | (Opt-in Approval) |
|  of Truth)        |    |  Pre-scan Quarantine) |    | - AI Provider     |
| - /users/{uid}    |    | - Max 10 MB selaras   |    | - Malware Scanner |
| - /documents      |    | - Path terstandar     |    | - OCR Engine      |
| - /exercises +    |    | - Cek allowlist/role/ |    | - SMTP            |
|   sub-entitas AAR |    |   status/CGK/restrict |    +-------------------+
| - /regulatory     |    | - Imutabel (no del)   |
| - /sops & /kb     |    +-----------------------+
| - /sessions       |
| - /audit_logs     |
+-------------------+
```

---

## 3. Keputusan Integrasi Kunci (Tanpa Menurunkan Keamanan)

| Area | Kondisi *As-Is* | Target *To-Be* |
|---|---|---|
| **Single Identity** | Firebase UID & `usr_<uuid>` paralel | **Firebase UID tunggal** untuk klien dan server |
| **Session Cookie** | Token di cookie **dan** JSON body (`Bearer`) | **Cookie `HttpOnly` murni** untuk browser; hapus token mentah dari JSON body |
| **CSRF** | `X-Requested-With` menerima nilai sembarang | Validasi nilai tetap (`ARFF-GOMS-Web`) + `Origin === APP_URL` / `Sec-Fetch-Site` |
| **Bootstrap & Secrets** | `/bootstrap` terbuka; secret random saat kosong | Wajibkan `SESSION_SECRET` kuat (fail-fast saat produksi); nonaktifkan `/bootstrap` setelah inisialisasi awal |
| **Rate Limiting** | Tidak ada | Rate limiter + lockout sementara pada `/auth/*` |
| **Persistensi Tahap 2** | `MemoryStore` (RAM) | Cloud Firestore (termasuk `/sessions`, regulasi, SOP, processing jobs, dan KB chunks) |
| **Integritas Upload** | Express ketat, Firebase tanpa validasi biner | Samakan validasi ukuran (`10 MB`), ekstensi, MIME, *magic bytes*, dan struktur path + gate malware scanner |
| **Integritas Latihan Darurat** | Agregat & status bebas diubah | Agregat dihitung server/Cloud Function atau transaksi terkunci; transisi status berbasis state machine + persetujuan |
| **Audit Trail** | Non-atomik di Firebase; beberapa celah | Gunakan transaksi/batch atomik untuk mutasi + audit; tambahkan audit pada ekspor CSV & cabang `OCR_REQUIRED` |

---

## 4. Kontrak Integrasi Lintas Modul untuk Tahap 3 (*Safety & Risk Management*)

Sebelum modul **Safety & Risk Management** dibangun, prasyarat arsitektur berikut harus dipenuhi agar Tahap 3 tidak mewarisi utang teknis:
1. Seluruh modul Tahap 1, Latihan Darurat, Tahap 2, dan Tahap 3 memakai **middleware autentikasi tunggal** (cookie `arff_session` hasil pertukaran Firebase ID Token).
2. Semua relasi dokumen lintas modul (mis. insiden/bahaya HIRA → regulasi/SOP → skenario latihan → temuan AAR) mereferensikan **ID persisten Firestore** yang konsisten.
3. Setiap perubahan status kritis pada Tahap 3 menggunakan *state machine* sisi server/rules dengan pencatatan audit atomik dan larangan *self-approval*.
4. Akses dokumen/lampiran `isRestricted` disaring seragam pada API, pencarian, perbandingan, job monitor, dan `storage.rules`.
