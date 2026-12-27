# LAPORAN KESIAPAN INTEGRASI FIREBASE & AUTENTIKASI PERSISTEN
## CR-AUTH-002A — Firebase Integration & Persistent Authentication Readiness

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)
- **Aplikasi:** ARFF CORE
- **Change Request:** `CR-AUTH-002A`
- **Baseline:** Post `CR-AUTH-001B` (`141 / 141 PASS`, `20.60s`)
- **Lingkungan:** **NON-PRODUCTION ONLY**
- **Mode Eksekusi:** Assessment & Planning (tanpa ubah source code, tanpa ubah Firebase Console/IAM/billing, tanpa publikasi Security Rules, tanpa provisioning akun aktual)
- **URL Preview Non-Production:**
  - Dev: `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
  - Shared: `https://ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`

---

## 1. Executive Summary

Pemeriksaan *read-only* terhadap konfigurasi Firebase, adapter persistensi backend, alur provisioning admin (`CR-AUTH-001B`), variabel environment, kebutuhan IAM minimum, serta baseline `141 / 141 PASS` telah selesai dilakukan **tanpa menampilkan kredensial/secret** dan **tanpa mengubah kode maupun layanan cloud**.

### Temuan Utama
1. **Penyebab `in-memory-local-adapter` (`BLOCKED`):** Probe langsung server-side `probeAdminFirestoreAccess()` mengembalikan **`iam_permission_denied`** (*"Izin IAM Firestore (`roles/datastore.user`) belum diberikan pada akun layanan pratinjau."*). Akibatnya server otomatis turun ke mode `in-memory-local-adapter` pada non-production (pada mode `production`, fallback diam-diam sudah diblokir dengan `HTTP 503 PERSISTENCE_UNAVAILABLE`).
2. **Kepemilikan Proyek Firebase Belum Dikonfirmasi (`PENDING APPROVAL`):** Proyek `gen-lang-client-0975147263` **perlu dikonfirmasi** oleh Project Owner apakah merupakan proyek **Google-hosted (Starter Tier)** yang dikelola otomatis atau proyek **standar milik organisasi/Project Owner** yang dapat mengatur Cloud Billing & IAM. Operasi Admin SDK yang membutuhkan IAM (`roles/datastore.user`, `roles/firebaseauth.viewer`) **tidak tersedia** pada Starter Tier tanpa upgrade ke proyek GCP standar.
3. **Celah Hidrasi Firestore di Kode Backend (`PARTIALLY VERIFIED`):** `stage2FirestoreSync.ts` sudah menyinkronkan dan menghidrasi data Stage 2, `server_sessions`, serta `system_bootstrap/CGK`, **tetapi belum menghidrasi** koleksi `users`, `audit_logs`, `system_config`, serta metadata dokumen Stage 1 (`documents`/`document_versions`) saat server restart. Hal ini dapat menyebabkan sesi cookie yang ter-hidrasi mengembalikan `401 USER_NOT_FOUND` setelah restart sampai pengguna login SSO ulang. Perbaikan hidrasi ini masuk ke rencana `CR-AUTH-002B`.
4. **Kesiapan `CR-AUTH-001B` (`VERIFIED` otomatis / `NOT TESTED` live):** Deadlock UI admin pertama sudah teratasi di kode (`141 / 141 PASS`), tinggal menunggu konfigurasi `INITIAL_ADMIN_UID`, `SESSION_SECRET`, dan verifikasi Google Sign-In/Authorized Domains di Firebase Console.
5. **Pengalaman Pengguna Akhir (`VERIFIED` statis):** Pengguna umum tetap hanya melalui 4 langkah sederhana: **Buka aplikasi → Klik "Masuk dengan Google" → Pilih akun → Akses dashboard sesuai role**.

---

## 2. Firebase Configuration Matrix

*(Seluruh nilai secret seperti API key dan OAuth client identifier sengaja **tidak ditampilkan**.)*

| Komponen | Nilai / Konfigurasi Non-Secret | Pemeriksaan Aktual | Status |
|---|---|---|---|
| **Firebase Project ID** | `gen-lang-client-0975147263` | Terbaca dari `firebase-applet-config.json` (bukan placeholder remix) | `VERIFIED` |
| **Firebase Auth Domain** | `gen-lang-client-0975147263.firebaseapp.com` | Terbaca dari `firebase-applet-config.json` | `VERIFIED` |
| **Firebase Authentication (Client SDK)** | `getAuth(app)` + `GoogleAuthProvider` (`prompt: 'select_account'`, `signInWithPopup`) | Terkonfigurasi di `src/firebase/config.ts` | `VERIFIED` |
| **Google Sign-In Provider (Console)** | Provider Google diperlukan | Belum dapat diverifikasi langsung dari backend tanpa akses Console | `NOT TESTED` |
| **Authorized Domains (Console)** | Wajib mencakup `ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` dan `ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` | Belum dapat diverifikasi tanpa akses Console | `NOT TESTED` |
| **Firestore Database ID** | `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` | Dipasang eksplisit pada client (`src/firebase/config.ts`) dan Admin SDK (`server/firebase/admin.ts`) | `VERIFIED` |
| **Firestore Region** | Tidak tercatat dalam `firebase-applet-config.json` | Perlu dicek manual di Firebase Console → Firestore Database | `NOT TESTED` |
| **Cloud Storage Bucket** | `gen-lang-client-0975147263.firebasestorage.app` | Terbaca dari `firebase-applet-config.json` (draft `storage.rules` belum dipublikasikan) | `PARTIALLY VERIFIED` |
| **Firebase Admin SDK (`verifyIdToken`)** | `initializeApp({ projectId })` + `verifyIdToken(idToken)` | Tidak memerlukan IAM; siap dipakai pada proyek mana pun | `VERIFIED` |
| **Firebase Admin SDK (Revocation Check)** | `verifyIdToken(idToken, true)` | Belum aktif — membutuhkan IAM `roles/firebaseauth.viewer` | `BLOCKED` |
| **Backend Persistence Adapter** | Saat ini: `in-memory-local-adapter` | Probe langsung mengembalikan `iam_permission_denied` | `BLOCKED` |
| **Session Configuration** | Cookie `HttpOnly; SameSite=None; Partitioned; Secure` (`arff_session`), TTL `480` menit (8 jam) | `SESSION_SECRET` belum terpasang (`sessionSecretConfigured: false`) | `PARTIALLY VERIFIED` |
| **Jenis Proyek (Starter Tier vs User-Owned)** | Belum terkonfirmasi dari Project Owner | Wajib dikonfirmasi sebelum menentukan jalur IAM vs Client SDK | `PENDING APPROVAL` |

---

## 3. Persistent Storage Assessment

### A. Penyebab Backend Menggunakan `in-memory-local-adapter`
Hasil probe langsung `probeAdminFirestoreAccess()`:
- `connected`: `false`
- `reason`: **`iam_permission_denied`**
- `message`: *"Izin IAM Firestore (`roles/datastore.user`) belum diberikan pada akun layanan pratinjau."*

Pada `server/store/stage2FirestoreSync.ts` (`connectAndHydrate()`), ketika probe gagal di mode non-production, backend secara eksplisit mengembalikan `persistenceMode = 'in-memory-local-adapter'`. Pada mode `production` (`NODE_ENV=production`), **fallback in-memory diam-diam sudah dilarang secara keras** (`ALLOW_IN_MEMORY_ADAPTER` diabaikan dan endpoint mengembalikan **`HTTP 503 PERSISTENCE_UNAVAILABLE`** — terverifikasi oleh `G1-REV-02` dan `WA-REV-02`).

### B. Audit Kesenjangan Persistensi & Hidrasi Lintas Restart

| Entitas Data | Write-Through Server ke Firestore? | Hidrasi Saat Server Restart? | Dampak Saat Restart/Redeploy | Status |
|---|---|---|---|---|
| **Data Pengguna (`users`)** | Ya (via `saveUser` + `claimBootstrapLockAtomic`) | **Sebagian** (hanya `fetchUserProfile(uid)` saat login SSO, **bukan** saat startup) | Setelah restart, cookie sesi aktif bisa gagal `401 USER_NOT_FOUND` sampai user login SSO ulang | `PARTIALLY VERIFIED` |
| **Bootstrap Lock (`system_bootstrap/CGK`)** | Ya (transaksi atomik) | **Ya** | Kunci permanen bertahan lintas restart & multi-instance | `VERIFIED` |
| **Session Lifecycle (`server_sessions`)** | Ya (set/delete hash token) | **Ya** | Sesi bertahan lintas restart (dengan syarat `SESSION_SECRET` tetap sama & `users` terhidrasi!) | `PARTIALLY VERIFIED` |
| **Audit Log (`audit_logs`)** | Ya (`saveAuditEvent`) | **Tidak** (belum dihidrasi ke `store.auditEvents` saat startup) | Riwayat audit tetap ada di Firestore, tetapi tidak tampil pada endpoint API setelah restart sampai hidrasi ditambahkan | `PARTIALLY VERIFIED` |
| **Role & Permission (`shared/rbac.ts`)** | Statis di kode (`10 × 18`) | Ya (dari kode) | Konsisten lintas restart | `VERIFIED` |
| **Account Status & Airport Scope** | Bagian dari dokumen `users` | Mengikuti `users` | Mengikuti status hidrasi `users` | `PARTIALLY VERIFIED` |
| **Document Metadata Stage 1 (`documents`, `document_versions`)** | Client SDK (`dataService.ts`) saja | **Tidak** di server | Metadata dokumen Stage 1 di backend Express belum tersinkronisasi penuh dengan Firestore | `PARTIALLY VERIFIED` |
| **System Config & Latihan (`system_config`, `aep_scenarios`, `exercises`)** | Sebagian (client/memory) | **Tidak** di server | Pengaturan & latihan pada backend memori hilang saat restart | `PARTIALLY VERIFIED` |
| **Stage 2 (`regulatory_*`, `sop_*`, `processing_jobs`, `knowledge_*`, `ai_*`)** | Ya | **Ya** | Terverifikasi bertahan lintas restart pada `DB-001..010` (FakeFirestoreDb) | `VERIFIED` |

### C. Dua Opsi Arsitektur Penyimpanan Persisten

| Opsi | Gambaran | Kelebihan | Konsekuensi |
|---|---|---|---|
| **Opsi A — Proyek Standar User-Owned + IAM Minimal (Direkomendasikan untuk Produksi)** | Mengonfirmasi/meng-upgrade proyek ke GCP standar milik organisasi, memberikan `roles/datastore.user` (+ opsional `roles/firebaseauth.viewer`), dan melengkapi hidrasi `users`, `audit_logs`, `documents`, `system_config`, `exercises` di `stage2FirestoreSync.ts` | Backend Express menjadi *single source of truth* yang kuat, sesi & kunci bootstrap atomik lintas instance, audit immutable di server | Memerlukan aktivasi Cloud Billing (pay-as-you-go dengan kuota gratis) & persetujuan IAM |
| **Opsi B — Tetap di Starter Tier (Tanpa Billing / Tanpa IAM)** | Menggunakan Client Firebase SDK + `firestore.rules` yang diperketat sebagai penyimpanan utama tanpa Admin SDK Firestore | Tidak memerlukan billing maupun IAM saat tahap eksplorasi awal | Rute Express server-side (`server.ts`) tidak dapat menyimpan/menghidrasi `users`, `server_sessions`, `system_bootstrap`, maupun `audit_logs` secara persisten |

---

## 4. Administrator Provisioning Guide (Bahasa Indonesia — Sederhana)

Panduan ini memanfaatkan alur **`CR-AUTH-001B`** yang sudah siap di kode (tanpa password lokal, tanpa email hardcoded, tanpa mengirim secret melalui chat):

1. **Login Google Pertama (untuk mendaftarkan identitas Anda di Firebase Auth):**
   - Buka URL preview aplikasi di browser.
   - Tekan tombol **Masuk dengan Google** dan pilih akun Google resmi Anda.
   - *Catatan:* Apabila `INITIAL_ADMIN_UID` belum disetel, aplikasi akan menolak akses dengan pesan ramah berbahasa Indonesia (*"Akun Anda belum memiliki akses ke ARFF CORE."*). Ini normal dan aman — identitas Google Anda sudah tercatat di Firebase Authentication.
2. **Menemukan Firebase User UID Anda:**
   - Buka **Firebase Console** (`https://console.firebase.google.com`).
   - Pilih project **`gen-lang-client-0975147263`**.
   - Pada menu sebelah kiri, buka **Build → Authentication** (atau **Authentication**), lalu klik tab **Users**.
   - Cari alamat email Google Anda, lalu salin nilai pada kolom **User UID** (kode huruf & angka acak, bukan alamat email).
3. **Mengatur `INITIAL_ADMIN_UID`:**
   - Pada **Google AI Studio** → buka panel **Settings / Environment Variables (Secrets)** milik aplikasi ini *(atau konfigurasi environment server non-production)* — **jangan kirimkan nilainya di chat**.
   - Tambahkan variabel: `INITIAL_ADMIN_UID` = *(paste User UID dari langkah 2)*.
4. **Mengatur `SESSION_SECRET` Secara Aman:**
   - Buat string acak 32 byte (contoh perintah di terminal lokal Anda sendiri: `openssl rand -base64 32` atau `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`).
   - Simpan hasilnya ke environment variable **`SESSION_SECRET`** di panel **Settings / Environment Variables (Secrets)** — **JANGAN pernah mengirimkan nilai `SESSION_SECRET` melalui chat, email, atau tangkapan layar**.
   - Restart server non-production.
5. **Menyelesaikan Provisioning Administrator:**
   - Buka kembali URL preview ARFF CORE.
   - Tekan tombol **Masuk dengan Google** dan pilih akun Google yang sama.
   - Sistem otomatis mendeteksi bootstrap terbuka + `INITIAL_ADMIN_UID` terpasang, lalu memverifikasi kecocokan UID Anda di server melalui `POST /api/auth/bootstrap` dan mengunci bootstrap secara atomik.
6. **Memverifikasi Hak Akses Administrator:**
   - Pastikan Anda masuk ke **Dasbor Utama**.
   - Klik menu **Profil Saya** (atau dropdown akun kanan atas) dan pastikan peran tertulis **Administrator Sistem** (`system_administrator`) dengan cakupan **CGK**.
   - Pastikan menu **Manajemen Pengguna**, **Audit Trail**, dan **Pengaturan Sistem** tampil di sidebar.
7. **Mengunci & Membersihkan Konfigurasi Bootstrap:**
   - Setelah berhasil masuk, hapus variabel **`INITIAL_ADMIN_UID`** dari panel environment server dan restart server.
   - Kunci bootstrap (`system_bootstrap/CGK`) mencegah provisioning pertama dijalankan ulang (`409 BOOTSTRAP_LOCKED`).
   - Seluruh penambahan pengguna berikutnya dilakukan melalui menu **Manajemen Pengguna** tanpa password lokal.
8. **Memastikan Data Bertahan Setelah Restart:**
   - *(Memerlukan persistensi Firestore server-side aktif — Opsi A pada Bagian 3.)*
   - Setelah server restart, buka kembali aplikasi tanpa menghapus cookie browser dan pastikan akun serta menu admin tetap bertahan, lalu periksa dokumen `system_bootstrap/CGK`, `users/{uid}`, dan `audit_logs` di **Firebase Console → Firestore Database**.

---

## 5. Environment Variable Matrix

| Variable Name | Purpose | Required / Optional | Development | Staging | Production | Current Status | Required Action |
|---|---|---|---|---|---|---|---|
| `INITIAL_ADMIN_UID` | Firebase UID resmi untuk provisioning satu kali admin pertama (bukan email, bukan secret) | Required **hanya saat bootstrap awal** | Opsional setelah admin dibuat | Wajib saat bootstrap awal, lalu hapus | Wajib saat bootstrap awal, lalu hapus | `MISSING` (`VERIFIED`) | Set sementara saat provisioning awal, lalu hapus setelah terkunci |
| `SESSION_SECRET` | Kunci penandatangan HMAC-SHA256 untuk cookie sesi `HttpOnly` (wajib 32 byte CSPRNG: ≥64 hex atau ≥43 base64url) | **Required** (Wajib di Staging/Prod) | Opsional (fallback CSPRNG sementara per restart) | **Required** | **Required** | `MISSING` (`VERIFIED`) | Buat secara lokal via CSPRNG & simpan di Secret Manager / Env panel (jangan di chat) |
| `STRICT_SECRET_FAIL_FAST` | Jika `true` dan `NODE_ENV=production`, hentikan startup server jika `SESSION_SECRET` tidak valid | Optional (Direkomendasikan `true` di Prod) | `false` | `false` atau `true` | **`true`** | `MISSING` (`VERIFIED`) | Set `true` saat target produksi siap dengan `SESSION_SECRET` valid |
| `NODE_ENV` | Mengatur mode keamanan ketat (`production` memblokir fallback memori & bypass karantina) | **Required** | `development` / `test` | `production` | `production` | `PRESENT` (`VERIFIED`) | Pastikan `production` di Staging/Prod setelah persistensi Firestore aktif |
| `ALLOW_IN_MEMORY_ADAPTER` | Flag lama (diabaikan mutlak pada `NODE_ENV=production`) | Deprecated / Optional | Tidak perlu diset | **Jangan diset** | **Jangan diset** | `MISSING` (`VERIFIED`) | Biarkan kosong |
| `ARFF_ADMIN_EMAIL` / `ARFF_ADMIN_PASSWORD` | Kredensial admin statis lama | **DIHAPUS** | — | — | — | Dihapus (`VERIFIED`) | **Jangan diaktifkan kembali** |

---

## 6. Minimum IAM Requirements

*(Prinsip Least Privilege — **jangan gunakan `roles/owner` atau `roles/editor`**.)*

| Kebutuhan Fungsi | Role IAM Minimum | Wajib / Opsional | Catatan Penting |
|---|---|---|---|
| **Verifikasi Firebase ID Token** (`verifyIdToken(token)`) | *Tidak perlu IAM role* | Sudah berfungsi | Bekerja di semua jenis proyek (Starter Tier maupun User-Owned) |
| **Persistensi Cloud Firestore Server-Side** (read/write `users`, `server_sessions`, `system_bootstrap`, `audit_logs`, Stage 2) | **`roles/datastore.user`** | **Wajib** (untuk Opsi A) | Memberikan akses baca/tulis pada database Firestore di proyek. Peringatan: mencakup seluruh database Firestore dalam proyek tersebut dan service account preview dibagi lintas aplikasi preview AI Studio. |
| **Pengecekan Pencabutan Token** (`verifyIdToken(token, true)`) | **`roles/firebaseauth.viewer`** | Opsional (Direkomendasikan Prod) | Diperlukan hanya jika mengaktifkan `checkRevoked: true` pada verifikasi token. Tidak tercakup oleh `roles/datastore.user`. |
| **Audit Logging Server-Side ke Firestore (`audit_logs`)** | Tercakup oleh **`roles/datastore.user`** | Wajib (untuk Opsi A) | Tidak memerlukan role tambahan terpisah. |

**Catatan Khusus Keamanan & Infrastruktur (untuk Administrator Cloud):**
- Tidak perlu mengunduh/menaruh file **service account key JSON** — gunakan **Application Default Credentials (ADC)**.
- Role yang diberikan kepada service account *preview* hanya berlaku pada lingkungan preview; aplikasi yang sudah dipublikasikan (*Cloud Run production*) dapat menggunakan service account terpisah sehingga harus diverifikasi ulang saat deployment nanti.
- Jangan mengaktifkan `roles/firebaseauth.admin` kecuali aplikasi benar-benar membutuhkan manajemen user Auth dari backend (saat ini **tidak diperlukan**).

---

## 7. Outstanding Risks

| ID | Risiko | Tingkat | Mitigasi |
|---|---|---|---|
| `R-01` | Proyek `gen-lang-client-0975147263` belum dikonfirmasi sebagai Starter Tier vs User-Owned | Tinggi | Konfirmasi kepemilikan proyek sebelum perubahan IAM/billing |
| `R-02` | `in-memory-local-adapter` menyebabkan seluruh data pengguna/sesi/kunci bootstrap backend hilang saat restart | Tinggi | Aktifkan persistensi Firestore server-side (`roles/datastore.user`) pada proyek standar + lengkapi hidrasi di `CR-AUTH-002B` |
| `R-03` | `users`, `audit_logs`, `system_config`, dan metadata dokumen Stage 1 belum dihidrasi penuh pada `stage2FirestoreSync.ts` | Tinggi | Implementasi hidrasi selektif & aman pada `CR-AUTH-002B` |
| `R-04` | `SESSION_SECRET` belum dikonfigurasi → restart mengubah kunci HMAC dan menggugurkan semua cookie sesi | Sedang | Provision `SESSION_SECRET` 256-bit di panel environment/secret manager |
| `R-05` | `checkRevoked: true` belum aktif (menunggu `roles/firebaseauth.viewer`) | Sedang | Aktifkan di `CR-AUTH-002B`/pra-produksi setelah IAM tersedia |
| `R-06` | `firestore.rules` lokal telah menghapus email admin hardcoded, tetapi **belum diselaraskan penuh & belum dipublikasikan ke cloud** | Tinggi | Audit Eight Pillars + uji Emulator + deploy rules di `CR-AUTH-002C` (dengan persetujuan PO) |
| `R-07` | Authorized Domains & provider Google di Firebase Console belum diverifikasi langsung | Sedang | Pemeriksaan manual Project Owner di Firebase Console |
| `R-08` | Kekurangan backup historis pra-`CR-AUTH-001` pada 9 file & `NO_GIT_REPO` | Sedang | Inisialisasi Git resmi & pertahankan snapshot pra-perubahan setiap CR |
| `R-09` | File legacy `server/security/password.ts` masih ada (tidak digunakan) | Rendah | Bersihkan pada `CR-AUTH-002B` |

---

## 8. Estimated Cost Impact

*(Estimasi konservatif untuk fase non-production & pilot CGK — **tidak ada billing yang diaktifkan pada tahap ini**.)*

| Komponen | Kuota Gratis (Tier Standar / Enterprise) | Estimasi Pemakaian Non-Prod / Pilot ARFF CGK | Perkiraan Biaya |
|---|---|---|---|
| **Firebase Authentication (Google SSO)** | Gratis untuk puluhan ribu MAU pertama (Google Sign-In standar) | Puluhan s.d. ratusan personel ARFF CGK | **$0 / bulan** |
| **Cloud Firestore** | Free tier harian (sekitar 50k reads, 40k writes, 50k real-time updates per hari pada Enterprise; reset tengah malam Pacific) | Rendah–sedang pada pilot CGK; *perhatikan* pembacaan hidrasi saat startup agar tetap dibatasi (`limit`/delta) | **$0 / bulan** selama di dalam kuota gratis; pay-as-you-go jika melewati kuota setelah upgrade |
| **Cloud Storage** | Termasuk kuota dasar gratis; berbayar sesuai GB penyimpanan & egress | Tergantung volume PDF/lampiran SOP (maks 50 MB/file) | Rendah (mengikuti pemakaian) |
| **IAM Roles (`datastore.user`, `firebaseauth.viewer`)** | Tidak dikenakan biaya lisensi role | Konfigurasi kontrol akses | **$0 / bulan** |
| **Upgrade Starter Tier → Standard GCP Project** | Memerlukan penautan Cloud Billing Account | Hanya diperlukan jika memilih **Opsi A** pada proyek Starter Tier | $0 selama pemakaian di dalam *free tier*; wajib dipasang **Budget Alert** sebelum aktivasi |

---

## 9. Implementation Plan (`CR-AUTH-002B` & Selanjutnya)

*(Belum dieksekusi — menunggu persetujuan Project Owner.)*

1. **Tahap 1 — Konfirmasi Proyek & Aktivasi Infrastruktur (Project Owner / Infra):**
   - Konfirmasi apakah `gen-lang-client-0975147263` adalah Starter Tier atau User-Owned.
   - Verifikasi provider **Google**, **Authorized Domains**, dan region **Firestore Database** di Firebase Console.
   - Bila memilih **Opsi A**: aktifkan akses IAM minimal **`roles/datastore.user`** (+ opsional **`roles/firebaseauth.viewer`**) untuk akun layanan server.
2. **Tahap 2 — `CR-AUTH-002B` (Hardening Backend Persistensi & Hidrasi):**
   - Tambahkan hidrasi startup untuk `users` (wajib agar sesi cookie ter-hidrasi valid lintas restart), `audit_logs` (terbatas/bounded), `system_config`, serta rencana penyatuan metadata dokumen.
   - Opsional: aktifkan `checkRevoked: true` melalui feature flag yang aman saat `roles/firebaseauth.viewer` tersedia.
   - Hapus artefak mati `server/security/password.ts` (dengan backup pra-hapus).
   - Verifikasi dengan uji otomatis *restart simulation* (user, bootstrap lock, sesi, audit bertahan lintas restart) dan pastikan mode produksi tetap menolak fallback memori (`503`).
3. **Tahap 3 — `CR-AUTH-002C` (Penyelarasan & Audit Security Rules):**
   - Audit & selaraskan penuh `firestore.rules` dan `storage.rules` (Eight Pillars + ESLint security rules + dukungan `employeeId`/NIP bila disetujui).
   - Publikasi rules hanya setelah persetujuan eksplisit Project Owner.
4. **Tahap 4 — UAT Live End-to-End Non-Production:**
   - Provisioning admin pertama menggunakan panduan Bagian 4.
   - Jalankan **`UAT-001`–`UAT-012`** + uji *restart server* untuk membuktikan persistensi aktual.

---

## 10. Project Owner Manual Actions

Silakan lakukan pemeriksaan singkat berikut (**tanpa mengubah billing atau rules dulu**, dan **jangan kirim secret ke chat**):

1. **Buka Firebase Console** (`https://console.firebase.google.com`) → pilih project **`gen-lang-client-0975147263`**:
   - Buka **Authentication → Sign-in method** → pastikan **Google** berstatus **Enabled**.
   - Buka **Authentication → Settings → Authorized domains** → pastikan kedua domain berikut terdaftar:
     - `ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
     - `ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
   - Buka **Firestore Database** → catat **Region/Location** database `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`.
2. **Konfirmasikan jenis proyek Firebase kepada kami:**
   - Apakah `gen-lang-client-0975147263` adalah proyek **Starter Tier buatan AI Studio** (tanpa Cloud Billing) atau **proyek Google Cloud/Firebase milik Anda/organisasi** yang dapat mengelola IAM?
3. **Pilih jalur persistensi:**
   - **Opsi A** (proyek GCP standar + IAM minimal `roles/datastore.user` untuk persistensi server-side penuh — direkomendasikan) **atau**
   - **Opsi B** (tetap tanpa billing/IAM di Starter Tier dengan Client SDK + Rules).
4. **Tetapkan `SESSION_SECRET` & `INITIAL_ADMIN_UID`** melalui panel **Google AI Studio → Settings / Environment Variables (Secrets)** *(bukan di chat)* saat siap melakukan UAT provisioning pertama.
5. **Konfirmasi persetujuan** untuk memulai **`CR-AUTH-002B`** (perbaikan hidrasi persistensi lintas restart & pembersihan legacy `password.ts`).

---

## 11. Acceptance Criteria

- [ ] Jenis proyek Firebase & pilihan arsitektur (**Opsi A** / **Opsi B**) dikonfirmasi oleh Project Owner.
- [ ] Provider Google dan kedua domain preview terverifikasi aktif di Firebase Console.
- [ ] `probeAdminFirestoreAccess()` mengembalikan `connected: true` (`persistenceMode: "firebase"`) apabila memilih Opsi A.
- [ ] Setelah server restart/redeploy, akun admin, `system_bootstrap/CGK`, `server_sessions`, dan `audit_logs` tetap utuh dan pengguna dapat mengakses `/api/auth/me` tanpa `401 USER_NOT_FOUND`.
- [ ] `SESSION_SECRET` 256-bit terpasang aman tanpa pernah ditulis ke kode atau chat.
- [ ] `INITIAL_ADMIN_UID` hanya digunakan saat bootstrap awal dan dihapus setelah `system_bootstrap/CGK` terkunci.
- [ ] Mode `production` tetap menolak fallback in-memory (`503 PERSISTENCE_UNAVAILABLE`).
- [ ] Seluruh pengujian regresi lulus (`>= 141 / 141 PASS`, `0 fail`, `0 skipped`), `tsc --noEmit` 0 error, `vite build` PASS.
- [ ] RBAC `10 × 18`, `CR-001`, `CR-002A/B/C`, `CR-AUTH-001`, dan `CR-AUTH-001B` tetap utuh.
- [ ] UAT manual `UAT-001`–`UAT-012` lulus pada preview non-production.

---

## 12. Recommended Next Step

1. Project Owner menjawab **konfirmasi jenis proyek Firebase** (Starter Tier vs User-Owned) dan memilih **Opsi A atau Opsi B**.
2. Setelah dikonfirmasi, lanjutkan ke **`CR-AUTH-002B` — Backend Firestore Hydration Hardening & Legacy Auth Cleanup** *(tetap NON-PRODUCTION)* sebelum melakukan penyelarasan & publikasi Security Rules (`CR-AUTH-002C`).

---

*Baseline otomatis diverifikasi ulang pada tahap ini: **`141 / 141 PASS` (`20.60s`)**. Tidak ada kode sumber, IAM, billing, maupun Firebase Console yang diubah.*
