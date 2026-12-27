# VERIFY-AUTH-003 — Diagnosis Login Administrator Awal & Kesiapan Akses Operasional

**Organisasi:** PT Angkasa Pura Indonesia  
**Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)  
**Aplikasi:** ARFF CORE  
**Baseline:** POST `CR-AUTH-002B` (`161/161 PASS`)  
**Lingkungan Pemeriksaan:** Non-Produksi (Read-Only Diagnosis — tanpa perubahan kode, IAM, Firebase Console, *billing*, atau Security Rules)  
**Tanggal Diagnosis:** 25 Desember 2026  

---

## Ringkasan Eksekutif (9 Poin Wajib)

| No | Area | Status / Kesimpulan Utama |
|---|---|---|
| 1 | **Actual Login Issue** | Setelah menekan tombol **Masuk dengan Google**, aplikasi menampilkan pesan: *"Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator."* Dashboard belum dapat diakses. |
| 2 | **Root Cause** | **CONFIRMED (dari kode & kondisi runtime aktual):** **`INITIAL_ADMIN_UID` belum dikonfigurasi (`UNSET`)**, sehingga prosedur *bootstrap* administrator awal terkontrol tidak dijalankan. Selain itu, backend berjalan pada mode **`DEVELOPMENT_MEMORY`** (`iam_permission_denied` saat probe Firestore), sehingga memori pengguna kosong (`users = 0`). Kombinasi ini menyebabkan setiap akun Google yang masuk ditolak pada **Gate 3 (Registered Membership / `NOT_ALLOWLISTED`)**. Catatan: bila ada kegagalan verifikasi email di sisi akun Google pengguna, log peramban belum dilampirkan (`NOT VERIFIED` untuk sesi spesifik tersebut). |
| 3 | **Authentication Flow Status** | Alur terhenti pada **Gate 3 (`NOT_ALLOWLISTED`)** di `server/services/authService.ts` dan blok fallback *bootstrap* di `src/context/AuthContext.tsx` (karena `initialAdminProvisioningConfigured: false`). |
| 4 | **Missing Configuration** | `INITIAL_ADMIN_UID` (`NOT CONFIGURED`), `SESSION_SECRET` (`NOT CONFIGURED`), `STRICT_SECRET_FAIL_FAST` (`NOT CONFIGURED`), Izin IAM Firestore `roles/datastore.user` pada akun layanan pratinjau (`BLOCKED` / `iam_permission_denied`), berkas `.env` lokal (`NOT CONFIGURED` — hanya `.env.example` yang tersedia). |
| 5 | **Administrator Readiness** | **IMPLEMENTED, BLOCKED BY CONFIGURATION.** Prosedur resmi *one-time controlled UID bootstrap* sudah tersedia dan aman (menggunakan `INITIAL_ADMIN_UID` dan kunci atomik `system_bootstrap/CGK`), tetapi belum dapat digunakan karena `INITIAL_ADMIN_UID` belum disetel dan persistensi Firestore belum aktif. |
| 6 | **Persistence Readiness** | **`DEVELOPMENT_MEMORY` (`in-memory-local-adapter`).** Akun admin, kunci *bootstrap*, sesi, dan *audit log* hanya hidup sementara di RAM server dan **akan hilang setiap kali server restart**. |
| 7 | **Required Project Owner Actions** | (1) Verifikasi kepemilikan/tier proyek Firebase `gen-lang-client-0975147263`; (2) Ambil **Firebase User UID** dari Firebase Console → Authentication → Users; (3) Konfigurasikan `INITIAL_ADMIN_UID` dan `SESSION_SECRET` pada *environment/secrets* runtime server (**bukan di chat**); (4) Tentukan tindak lanjut persistensi Firestore (izin IAM pada proyek milik organisasi, atau keputusan arsitektur Option A); (5) Lakukan login ulang resmi dan verifikasi dashboard serta persistensi. |
| 8 | **Recommended Corrective Action** | Jangan mengubah kode autentikasi, jangan menambahkan *bypass*, dan jangan membuat akun admin alternatif. Selesaikan konfigurasi `INITIAL_ADMIN_UID`, `SESSION_SECRET`, dan prasyarat akses Firestore, lalu lakukan uji login terkontrol. Setelah akses normal, pertimbangkan penyempurnaan pesan kesalahan UI agar lebih informatif tanpa membocorkan detail keamanan internal (pada CR terpisah). |
| 9 | **Outstanding Risks** | (1) Risiko kehilangan akun admin/data/sesi pada restart selama masih di `DEVELOPMENT_MEMORY`; (2) Pada `NODE_ENV=production`, login akan ditolak `HTTP 503` jika `SESSION_SECRET` 256-bit belum disetel; (3) Status kepemilikan/edisi proyek Firebase masih `UNVERIFIED` (proyek Google-hosted Starter Tier tidak mendukung IAM untuk Admin SDK server-side); (4) Tampilan visual screenshot aktual belum dapat diverifikasi (`NOT VERIFIED`) karena gambar tidak terlampir pada permintaan ini. |

---

## A. Bukti Runtime Aktual (Read-Only)

Pemeriksaan langsung terhadap server non-produksi yang sedang berjalan di lingkungan ini (tanpa menampilkan nilai rahasia):

1. **`GET /api/system/health`**
   - `status`: `"ok"`
   - `airportCode`: `"CGK"`
   - `serviceAvailable`: `true`
   - `sessionSecretConfigured`: `false`
   - `persistenceStatus`: `"in-memory-local-adapter"`
   - `persistenceState`: `"DEVELOPMENT_MEMORY"`

2. **`GET /api/auth/status`**
   - `authMethod`: `"google_sso"`
   - `bootstrapRequired`: `true`
   - `initialAdminProvisioningConfigured`: `false`
   - `persistenceMode`: `"in-memory-local-adapter"`

3. **Probe Baca-Saja Firestore Admin SDK (`probeAdminFirestoreAccess`)**
   - `connected`: `false`
   - `usingEmulator`: `false`
   - `projectId`: `"gen-lang-client-0975147263"`
   - `databaseId`: `"ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3"`
   - `reason`: `"iam_permission_denied"`
   - `message`: *"Izin IAM Firestore (roles/datastore.user) belum diberikan pada akun layanan pratinjau."*

4. **Kehadiran Berkas Konfigurasi Lokal**
   - Hanya `.env.example` yang tersedia di root proyek; berkas `.env` tidak ada.

---

## B. Tinjauan Alur Autentikasi (`Authentication Flow Review`)

| Tahap | Komponen Utama | Status | Bukti / Catatan Teknis |
|---|---|---|---|
| 1. Google Sign-In Popup | `src/context/AuthContext.tsx` (`signInWithPopup`) & `src/firebase/config.ts` | `NOT VERIFIED` (sisi browser) | Konfigurasi client Firebase (`authDomain`, `oAuthClientId`) tersedia di `firebase-applet-config.json`. Jika popup gagal/diblokir/dibatalkan, aplikasi menampilkan pesan berbeda — fakta bahwa pesan `MSG_NO_ACCESS` yang muncul menunjukkan proses melewati popup Google (atau berhenti di pemeriksaan email/backend). |
| 2. Firebase Authentication | Firebase Auth (`gen-lang-client-0975147263`) | `NOT VERIFIED` (Console) | Provider Google Sign-In dan daftar *Authorized domains* (termasuk URL `ais-dev-...` / `ais-pre-...`) tidak dapat diperiksa langsung dari lingkungan read-only ini. |
| 3. Firebase UID Verification | `server/firebase/admin.ts` (`verifyIdToken`) | `VERIFIED` (desain kode) | `verifyIdToken` tidak memerlukan izin IAM dan memverifikasi tanda tangan/klaim token Google. Jika token tidak valid, pesan yang muncul seharusnya *"Sesi Anda telah berakhir. Silakan masuk kembali."* (`INVALID_FIREBASE_TOKEN`), bukan pesan `MSG_NO_ACCESS`. |
| 4. Email Verification | `AuthContext.tsx` & `authService.ts` (`email_verified`) | `NOT VERIFIED` (sesi user) | Kedua sisi mewajibkan `email_verified === true`. Jika gagal, keduanya juga menampilkan `MSG_NO_ACCESS`. Umumnya akun Google reguler sudah terverifikasi, namun log percobaan login tidak dilampirkan. |
| 5. Administrator Provisioning (`bootstrap`) | `AuthContext.tsx` (baris 254–278) & `POST /api/auth/bootstrap` | **STOP / BLOCKED** | Client hanya memanggil `/api/auth/bootstrap` apabila **`bootstrapRequired === true` DAN `initialAdminProvisioningConfigured === true`**. Data live `/api/auth/status` menunjukkan `bootstrapRequired: true`, tetapi **`initialAdminProvisioningConfigured: false`** karena `INITIAL_ADMIN_UID` belum disetel. |
| 6. Registered Membership (Gate 3) | `server/services/authService.ts` (baris 378–426) | **STOP / CONFIRMED** | Backend tidak memiliki data pengguna di RAM (`DEVELOPMENT_MEMORY`) dan tidak dapat membaca Firestore (`iam_permission_denied`). Tidak ada akun `usr_*` pra-registrasi yang cocok. Backend mengembalikan HTTP `403 NOT_ALLOWLISTED` dengan pesan *"Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator."* |
| 7. Allowlist & Account Status (Gate 4–5) | `authService.ts` (baris 429–478) | Tidak tercapai | Terlewati hanya setelah profil pengguna ditemukan di Gate 3. |
| 8. Airport Scope `CGK` (Gate 7) | `authService.ts` (baris 499–516) | Tidak tercapai | *Bootstrap* resmi otomatis menetapkan `airportScope: ['CGK']`. |
| 9. RBAC Authorization (`10 × 18`) | `authService.ts` (baris 481–496) & `authenticate.ts` | Tidak tercapai | *Bootstrap* resmi otomatis menetapkan peran `system_administrator`. Matriks `10 × 18` tidak diubah. |
| 10. Backend Session Creation | `server/security/tokens.ts` & `POST /api/auth/firebase-session` | Tidak tercapai | Pada `NODE_ENV=development`, server memakai kunci acak sementara per restart sehingga sesi tetap bisa dibuat sementara, namun akan hilang saat restart. Pada `NODE_ENV=production`, tanpa `SESSION_SECRET` 256-bit, endpoint mengembalikan HTTP `503`. |
| 11. Dashboard Navigation | `src/App.tsx` (`if (!user) return <LoginPage />`) | Tidak tercapai | Karena `AuthContext` menerapkan *fail-closed* (menjalankan `signOut(auth)` dan mengosongkan `user`), pengguna tetap berada di halaman login. |

**Kesimpulan Akar Masalah (`CONFIRMED` untuk kondisi sistem saat ini):**
Bahkan jika Project Owner berhasil menyelesaikan Google Sign-In dengan email terverifikasi, **tidak ada mekanisme yang dapat meloloskan login saat ini** karena:
1. `INITIAL_ADMIN_UID` belum disetel (`initialAdminProvisioningConfigured: false`), sehingga prosedur *one-time bootstrap* tidak aktif.
2. Penyimpanan backend belum terhubung ke Firestore (`DEVELOPMENT_MEMORY` akibat `iam_permission_denied`), sehingga tidak ada data administrator tersimpan yang dapat dimuat.

---

## C. Status Konfigurasi Runtime

*Catatan keamanan: tidak ada nilai rahasia, token, kunci API, atau UID yang ditampilkan.*

| Variabel / Komponen | Status | Keterangan Faktual |
|---|---|---|
| `INITIAL_ADMIN_UID` | **`NOT CONFIGURED`** | Belum disetel (`UNSET`) pada proses runtime saat ini. |
| `SESSION_SECRET` | **`NOT CONFIGURED`** | Belum disetel (`UNSET`). `/api/system/health` melaporkan `sessionSecretConfigured: false`. |
| `STRICT_SECRET_FAIL_FAST` | **`NOT CONFIGURED`** | Belum disetel (`unset`). |
| `NODE_ENV` | **`CONFIGURED`** | Bernilai `development` (mode non-produksi). |
| `FIREBASE_PROJECT_ID` (env) | **`NOT CONFIGURED`** | Env var `UNSET`; aplikasi membaca `projectId` (`gen-lang-client-0975147263`) dari `firebase-applet-config.json`. |
| `FIRESTORE_DATABASE_ID` (env) | **`NOT CONFIGURED`** | Env var `UNSET`; aplikasi membaca `firestoreDatabaseId` (`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`) dari `firebase-applet-config.json`. |
| `FIRESTORE_EMULATOR_HOST` | **`NOT CONFIGURED`** | Belum disetel (`UNSET`). Emulator juga belum dapat berjalan lokal karena Java runtime belum tersedia. |
| `GOOGLE_APPLICATION_CREDENTIALS` | **`NOT CONFIGURED`** | Belum disetel (`UNSET`). |
| **Firebase Authentication readiness** | **`NOT VERIFIED`** | Config web client tersedia dan `verifyIdToken` siap secara kode; status aktif Google Sign-In provider dan *Authorized domains* di Firebase Console belum diverifikasi langsung. |
| **Firestore persistence mode** | **`BLOCKED`** | Probe Admin SDK mengembalikan `iam_permission_denied` (`roles/datastore.user` belum tersedia). Mode aktual: **`DEVELOPMENT_MEMORY`**. |
| **Administrator provisioning readiness** | **`BLOCKED`** | Mekanisme kode `POST /api/auth/bootstrap` sudah `VERIFIED` di tes otomatis (`161/161`), tetapi `BLOCKED` di runtime karena `INITIAL_ADMIN_UID` belum disetel dan persistensi Firestore belum aktif. |
| **Bootstrap lock status** | **`CONFIGURED` (terbuka di RAM)** | `/api/auth/status` melaporkan `bootstrapRequired: true` (kunci `system_bootstrap/CGK` kosong di RAM). Status kunci aktual di Cloud Firestore: **`NOT VERIFIED`** (karena akses baca server-side ditolak IAM). |

---

## D. Kesiapan Administrator Awal (`Administrator Readiness`)

- **Mekanisme resmi yang sudah diimplementasikan (`VERIFIED` secara desain & tes):**
  - Wajib melalui token Google Firebase Auth terverifikasi (`email_verified === true`).
  - Wajib mencocokkan `decoded.uid === process.env.INITIAL_ADMIN_UID` (bukan email, bukan *hardcoded*).
  - Wajib menggunakan kunci atomik `system_bootstrap/CGK` (transaksi Firestore pada mode produksi/persisten, *mutex* + *lock record* pada mode memori).
  - Otomatis menetapkan: `role: 'system_administrator'`, `airportScope: ['CGK']`, `accountStatus: 'active'`, `allowlisted: true`.
  - Otomatis mencatat *audit log* wajib `auth.bootstrap`.
  - **Tidak ada** pemberian akses admin otomatis ke pengguna pertama.
  - **Tidak ada** akun admin alternatif, *backdoor*, maupun *bypass* autentikasi.
- **Apakah bisa dipakai saat ini?**
  - **Belum bisa** selama `INITIAL_ADMIN_UID` masih `NOT CONFIGURED`.
  - Jika `INITIAL_ADMIN_UID` disetel sementara backend masih `DEVELOPMENT_MEMORY`, login pertama **bisa berhasil sementara** selama server berjalan di `development`, tetapi **akan kembali hilang dan terbuka ulang setelah server restart**.

---

## E. Kesiapan Persistensi (`Persistence Readiness`)

**Mode aktif saat ini:** **`DEVELOPMENT_MEMORY`** (`in-memory-local-adapter`).

*(Bukan Persistent Firestore, bukan Local Emulator, dan bukan Persistence Unavailable — karena pada `NODE_ENV=development` kegagalan probe Firestore turun ke mode memori lokal alih-alih menolak trafik.)*

**Dampak nyata kondisi `DEVELOPMENT_MEMORY`:**
1. **Provisioning Administrator:** Data akun administrator awal dan kunci `system_bootstrap/CGK` hanya tersimpan di RAM proses server. **Setelah server restart, akun admin hilang** dan aplikasi kembali menganggap belum pernah ada administrator (`bootstrapRequired: true`).
2. **Sesi Pengguna:** Sesi backend dan kunci tanda tangan sementara (`SESSION_SECRET` ephemereal di mode `development`) ikut hilang setiap restart, sehingga semua pengguna otomatis keluar.
3. **Audit Log & Data Operasional:** Seluruh catatan audit, pengguna tambahan, dokumen metadata, dan konfigurasi yang diubah dari aplikasi tidak bertahan melewati restart server.
4. **Kesiapan Produksi:** Tidak memenuhi standar **Persistent and Reliable** (`Option A`).

*Catatan penting terkait proyek Firebase:*  
Berdasarkan ketentuan integrasi Firebase Admin SDK, akses Firestore server-side yang membutuhkan peran IAM (`roles/datastore.user`) **tidak tersedia pada proyek Google-hosted (Starter Tier)**. Karena kepemilikan dan edisi proyek `gen-lang-client-0975147263` masih **`UNVERIFIED`**, Project Owner perlu memastikan di Google Cloud / Firebase Console apakah proyek tersebut adalah proyek milik organisasi yang mengizinkan pemberian IAM atau proyek Starter Tier yang memerlukan proyek terpisah.

---

## F. Panduan Praktis Project Owner (Bahasa Indonesia — Non-Teknis)

*Jangan pernah menempelkan nilai rahasia (`SESSION_SECRET`, password, atau token) ke dalam percakapan.*

### 1. Menu yang Harus Dibuka di Firebase Console
1. Buka **Firebase Console** (`https://console.firebase.google.com/`).
2. Pilih proyek **`gen-lang-client-0975147263`**.
3. Periksa dua menu utama:
   - **Authentication → Sign-in method**: pastikan penyedia **Google** dalam status **Enabled**.
   - **Authentication → Settings → Authorized domains**: pastikan domain pratinjau berikut terdaftar:
     - `ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
     - `ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
   - **Firestore Database**: pastikan database **`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`** terlihat (bukan hanya `(default)`).

### 2. Cara Menemukan Firebase User UID
1. Di Firebase Console, buka **Authentication → Users**.
2. Karena Anda sudah sempat menekan **Masuk dengan Google**, periksa apakah akun Google Anda sudah muncul di daftar pengguna. *(Jika belum muncul, coba klik Masuk dengan Google sekali lagi agar Firebase Authentication mencatat akun Anda — tidak apa-apa bila aplikasi ARFF CORE masih menolak masuk.)*
3. Di kolom **User UID** sejajar email Google Anda, salin kode unik tersebut (serangkaian huruf & angka acak, **bukan alamat email**).

### 3. Lokasi Konfigurasi `INITIAL_ADMIN_UID`
- Atur pada **Environment Variables / Secrets** di pengaturan layanan hosting aplikasi (atau pada lingkungan runtime non-produksi tempat server dijalankan):
  - Nama variabel: `INITIAL_ADMIN_UID`
  - Nilai: **Firebase User UID** dari langkah 2.
- **Jangan** menaruh UID ini di kode sumber frontend atau repository publik.

### 4. Lokasi Konfigurasi `SESSION_SECRET`
- Di tempat pengaturan **Environment Variables / Secrets** yang sama dengan langkah 3:
  - Nama variabel: `SESSION_SECRET`
  - Nilai: kunci acak kuat 256-bit (minimal 43 karakter base64url atau 64 karakter heksadesimal).
- Pengelola teknis dapat membuatnya secara lokal di komputer tepercaya dengan perintah standar `openssl rand -base64 32` lalu memasukkannya langsung ke menu **Secrets / Environment Variables** (bukan ke chat dan bukan ke file `.env` yang disimpan di repository).

### 5. Persyaratan Konfigurasi yang Belum Tersedia
Sebelum akses benar-benar permanen (*persistent*):
- **`INITIAL_ADMIN_UID`**: wajib agar tombol **Masuk dengan Google** dapat melakukan *provisioning* administrator awal satu kali.
- **`SESSION_SECRET`**: wajib sebelum server dijalankan pada mode produksi (`NODE_ENV=production`) agar sesi pengguna aman dan tidak berubah tiap restart.
- **Izin Akses Firestore Server-Side (`roles/datastore.user`)** pada proyek Firebase/GCP (serta verifikasi apakah proyek `gen-lang-client-0975147263` mendukung IAM atau masih Starter Tier). Tanpa ini, aplikasi tetap berada di **`DEVELOPMENT_MEMORY`** dan akun admin akan hilang saat server restart.
- **Catatan Penting:** `STRICT_SECRET_FAIL_FAST=true` cukup diaktifkan saat deployment produksi target yang sudah memiliki `SESSION_SECRET` valid.

### 6. Cara Menjalankan Provisioning Resmi
1. Setelah `INITIAL_ADMIN_UID` (dan `SESSION_SECRET`) terpasang di pengaturan runtime, **restart / muat ulang server aplikasi**.
2. Buka halaman login ARFF CORE di peramban.
3. Klik tombol **Masuk dengan Google** menggunakan akun Google yang memiliki UID sesuai `INITIAL_ADMIN_UID`.
4. Secara otomatis di balik layar, sistem akan:
   - Memverifikasi token Google Anda;
   - Mengenali bahwa sistem belum memiliki administrator (`bootstrapRequired: true`) dan `INITIAL_ADMIN_UID` telah terpasang;
   - Menjalankan `POST /api/auth/bootstrap` secara terkontrol;
   - Mengunci proses *bootstrap* (`system_bootstrap/CGK`), membuat profil **System Administrator** dengan ruang lingkup **CGK**, mencatat *audit log*, lalu membuat sesi login aman.

### 7. Cara Memastikan Provisioning Berhasil
- Tidak muncul pesan penolakan di halaman login.
- Anda langsung diarahkan ke **Dasbor ARFF CORE**.
- Pada endpoint status publik (`/api/auth/status`), nilai **`bootstrapRequired`** berubah dari `true` menjadi **`false`** (tanda bahwa kunci administrator awal sudah aktif dan tidak bisa diklaim ulang oleh akun lain).
- Di menu **Audit Trail**, tercatat aktivitas *bootstrap* administrator awal (`auth.bootstrap`) dengan hasil **SUCCESS**.

### 8. Cara Melakukan Login Kembali
1. Klik **Keluar** (Logout) dari aplikasi.
2. Di halaman login, klik kembali **Masuk dengan Google** dengan akun Google yang sama.
3. Sistem kini memverifikasi Anda melalui jalur login normal (Gate 3–7: terdaftar, *allowlisted*, aktif, peran valid, ruang lingkup `CGK`) tanpa menjalankan *bootstrap* ulang.

### 9. Cara Memastikan Dashboard Dapat Dibuka
- Pastikan halaman **Dasbor** memuat identitas **Bandar Udara Internasional Soekarno-Hatta (CGK / WIII)**.
- Pastikan menu khusus Administrator Sistem tampil (misalnya **Manajemen Pengguna**, **Peran & Akses**, **Audit Trail**, dan **Pengaturan Sistem**).
- Pastikan seluruh halaman dapat dibuka tanpa kembali ke layar login atau memunculkan pesan *"Akses halaman ditolak"*.

### 10. Cara Memverifikasi Persistensi Administrator
*(Hanya berlaku penuh setelah akses Firestore server-side aktif — bukan selama masih `DEVELOPMENT_MEMORY`.)*
1. Di Firebase Console → **Firestore Database** (`ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`), periksa keberadaan:
   - Koleksi **`system_bootstrap`**, dokumen **`CGK`** (`locked: true`);
   - Koleksi **`users`**, dokumen dengan ID = Firebase User UID Anda (`role: system_administrator`, `airportScope: ['CGK']`, `accountStatus: active`, `allowlisted: true`);
   - Koleksi **`audit_logs`**, catatan peristiwa `auth.bootstrap`.
2. Restart server aplikasi.
3. Periksa kembali `/api/system/health` (`persistenceState` harus **`PERSISTENT_FIRESTORE`**, bukan `DEVELOPMENT_MEMORY`) dan `/api/auth/status` (`bootstrapRequired` harus tetap **`false`**).
4. Login kembali melalui **Masuk dengan Google** — dashboard harus tetap terbuka dengan akun dan riwayat audit yang utuh.

---

## G. Tinjauan UI/UX Halaman Login

> **Catatan Kejujuran:** Tidak ada gambar *screenshot* yang terlampir pada permintaan ini, sehingga **verifikasi visual piksel/tampilan aktual berstatus `NOT VERIFIED`**. Tinjauan berikut dilakukan berdasarkan kode sumber aktual `src/pages/LoginPage.tsx` dan `src/context/AuthContext.tsx`.

**Hal yang sudah baik dan wajib dipertahankan:**
- Logo resmi **ARFF (`ARFFLogo`)** tampil jelas di bagian atas panel login.
- Identitas **ARFF CORE**, subjudul *Aircraft Rescue and Fire Fighting*, dan *Soekarno-Hatta International Airport* konsisten dan profesional.
- Satu tombol utama **Masuk dengan Google** yang sederhana, kontras baik, memiliki status memuat (*"Memverifikasi akun Google..."*), dan mudah digunakan di layar desktop maupun ponsel.
- Seluruh pesan pengguna menggunakan Bahasa Indonesia yang bersih dan tidak menampilkan kode error teknis, stack trace, UID, atau variabel lingkungan internal.

**Temuan & Rekomendasi Perbaikan Pesan Kesalahan (untuk CR terpisah — tidak diubah pada diagnosis ini):**
Saat ini `src/context/AuthContext.tsx` menyatukan 6 kode error berbeda (`NOT_ALLOWLISTED`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `AIRPORT_SCOPE_DENIED`, `INVALID_ROLE`, `BOOTSTRAP_FORBIDDEN`) menjadi **satu pesan yang sama**: *"Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator."* Akibatnya, saat sistem sebenarnya masih menunggu konfigurasi awal (`INITIAL_ADMIN_UID`), Project Owner tetap menerima pesan yang seolah-olah akunnya belum diizinkan administrator.

Rekomendasi pesan aman (tanpa membocorkan detail keamanan internal):
1. **Akun belum terdaftar / ruang lingkup tidak sesuai (`NOT_ALLOWLISTED`, `AIRPORT_SCOPE_DENIED`, `INVALID_ROLE`, `BOOTSTRAP_FORBIDDEN`):**  
   *"Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator."*
2. **Email Google belum terverifikasi (`EMAIL_NOT_VERIFIED`):**  
   *"Email akun Google Anda belum terverifikasi. Silakan verifikasi email Anda lalu coba kembali."*
3. **Akun belum aktif (`ACCOUNT_INACTIVE`):**  
   *"Akun Anda sudah terdaftar namun belum diaktifkan. Silakan hubungi administrator."*
4. **Sistem belum selesai dikonfigurasi / persistensi tidak tersedia (`PERSISTENCE_UNAVAILABLE`, `SESSION_SECRET_NOT_CONFIGURED`):**  
   *"Layanan akses ARFF CORE belum siap digunakan. Silakan hubungi pengelola sistem."*
5. **Pengguna umum tetap tidak melihat** informasi internal seperti nama variabel lingkungan (`INITIAL_ADMIN_UID`, `SESSION_SECRET`), ID proyek, status IAM, maupun *correlationId* mentah kecuali sebagai kode rujukan singkat opsional bila diminta di masa depan.

---

## H. Pernyataan Kepatuhan Pembatasan (`VERIFY-AUTH-003`)

- Tidak ada modifikasi kode sumber, UI, RBAC `10 × 18`, maupun konfigurasi aplikasi.
- Tidak ada *provisioning* administrator otomatis atau *bypass* autentikasi.
- Tidak ada perubahan Firebase Console, IAM, *billing*, atau publikasi Security Rules.
- Tidak ada nilai rahasia/token/kunci API yang ditampilkan atau diminta melalui percakapan.
- Tidak memulai implementasi `CR-AUTH-002C` maupun `CR-002D`.

**Status Akhir: `DIAGNOSIS COMPLETE — STOP AND REPORT`. Menunggu keputusan dan tindakan konfigurasi Project Owner.**
