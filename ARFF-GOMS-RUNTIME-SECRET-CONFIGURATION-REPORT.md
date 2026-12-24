# LAPORAN & RANCANGAN KONFIGURASI RUNTIME SECRET — ARFF-GOMS CGK
## Gate 2 (Revisi Review): Inventaris Secret & Konstanta Admin, Fail-Fast Produksi & Anti-Race Bootstrap

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Tanggal Revisi Review:** 23 Desember 2026 *(Pembaruan pasca-Review Independen: `IND-02`, `IND-03`)*
- **Status Dokumen:** **REVISI RANCANGAN (`APPROVED WITH CONDITIONS` untuk penyempurnaan dokumen saja — BELUM DIIMPLEMENTASIKAN)**
- **Keamanan:** **Tidak ada nilai secret, token, password, ataupun private key** yang dibuat, ditampilkan, atau disimpan dalam dokumen ini.
- **Status Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

> **Batas Kewenangan:** Dokumen ini tidak mengubah kode sumber (`server/security/tokens.ts`, `server/services/authService.ts`, `.env.example`, dll.), tidak membuat/mengubah secret, dan tidak melakukan deployment.

---

## 1. Inventaris Lengkap Variabel Lingkungan & Konstanta Konfigurasi Identitas Admin

Hasil pemindaian aktual terhadap `process.env`, `import.meta.env`, dan konstanta identitas admin di `server/`, `server.ts`, `src/`, `shared/`, `firestore.rules`, `vite.config.ts`, dan `.env.example`:

### 1.1 Variabel Lingkungan (`process.env` / `import.meta.env`)

| Nama Variabel | Status Runtime (Presence-Only) | Klasifikasi | Referensi Aktual | Lingkungan |
|---|---|---|---|---|
| `SESSION_SECRET` | `MISSING` | **REQUIRED — Fail-Fast di Produksi (Target)** | `server/security/tokens.ts:5` | Backend saja |
| `NODE_ENV` | `PRESENT` | **REQUIRED** | `server/security/tokens.ts:9`, `server.ts:32` | Backend saja |
| `APP_URL` | `PRESENT` | **REQUIRED** *(Produksi & Staging)* | `server/security/cookies.ts:82`, `server/middleware/requestContext.ts:32` | Backend saja |
| `PORT` | `PRESENT` | **OPTIONAL** *(Default: `3000`)* | `server.ts:10` | Backend saja |
| `ARFF_ADMIN_EMAIL` | `MISSING` | **OPTIONAL — Tidak dipakai login permanen** | `server/services/authService.ts:91` | Backend saja *(khusus rancangan break-glass)* |
| `ARFF_ADMIN_PASSWORD` | `MISSING` | **OPTIONAL — Tidak dipakai login permanen** | `server/services/authService.ts:81,89`, `server.ts:56` | Backend saja *(khusus rancangan break-glass)* |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` / `SMTP_PASS`, `SMTP_FROM` | `MISSING` | **NOT USED** | Tidak ada referensi di source code (`smtpDeliveryEnabled: false`) | — |
| `GEMINI_API_KEY` | `PRESENT` | **NOT USED** *(AI Provider `BLOCKED`)* | Hanya di `.env.example:2` | — |
| `FIREBASE_PROJECT_ID` | `MISSING` | **NOT USED** *(baca `firebase-applet-config.json`)* | Hanya di `.env.example:15` | — |
| `GOOGLE_APPLICATION_CREDENTIALS` | `MISSING` | **NOT USED** *(memakai ADC)* | Tidak ada referensi di source code | — |
| `DISABLE_HMR` | *(Platform)* | **OPTIONAL** *(Dev platform)* | `vite.config.ts:45,47` | Dev saja |
| `VITE_*` berisi secret | `NONE` | **TERLARANG** | Tidak ditemukan | — |

### 1.2 Konstanta Identitas Administrator yang Dipakai Source Code (**Tambahan Review `G2-REV-01`**)

| Nama Konstanta | Bukan Env Var — Sumber Nilai Aktual | Lokasi Pemakaian Aktual | Risiko & Pengelolaan Target |
|---|---|---|---|
| **`BOOTSTRAPPED_ADMIN_EMAIL`** | **Hardcoded literal** string email pemilik akun (bukan dibaca dari `process.env`) pada **3 file berbeda**. | 1. `server/firebase/admin.ts:17` *(dipakai `server/services/authService.ts:14,271` **dan jalur kedua `line 658-682`**)*<br>2. `src/firebase/config.ts:84` *(dipakai `src/firebase/dataService.ts:55,466`)*<br>3. `firestore.rules:28-30` *(dipakai `firestore.rules:421,675`)* | **Risiko:** (a) *Configuration drift* bila satu file diubah namun dua lainnya tertinggal; (b) **auto-provisioning kedua** di luar `/api/auth/bootstrap` (lihat `IND-02` pada Bagian 3.1); (c) tidak mudah diganti saat pergantian pejabat pemilik / pemisahan lingkungan.<br>**Rekomendasi Desain (belum diimplementasikan):** (1) Sumber kebenaran backend membaca `process.env.BOOTSTRAPPED_ADMIN_EMAIL` (divalidasi format email & hanya digunakan saat `system_bootstrap/CGK` belum terkunci); (2) Frontend **tidak** menentukan hak admin dari konstanta hardcoded — membaca status bootstrap & profil terotorisasi dari server/Firestore; (3) Pada `firestore.rules`, sinkronkan lewat *release checklist* dan **kunci baris `421` terhadap keberadaan `system_bootstrap/CGK`**; (4) Setiap pergantian pemilik email wajib melalui *Change Request* formal dan `audit_logs`. |

*(Catatan: nilai email pemilik sengaja tidak diduplikasi ke dalam tabel kebijakan konfigurasi selain referensi keberadaan konstanta di 3 file sumber yang sudah diketahui.)*

---

## 2. Kebijakan `SESSION_SECRET` — **Fail-Fast pada Produksi** (**Revisi Review `G2-REV-02`**)

### 2.1 Gap pada Kondisi Kode Saat Ini
Saat ini (`server/security/tokens.ts:9-14`), apabila `SESSION_SECRET` belum disetel atau `< 16` karakter saat `NODE_ENV === 'production'`, server hanya mencetak `console.warn(...)` lalu membuat kunci acak sementara (`crypto.randomBytes(32).toString('hex')`).
- **Dampak keamanan & operasional:** (a) mencegah crash rollout awal, **tetapi** menyebabkan sesi gugur setiap container restart; (b) pada skala > 1 replika Cloud Run, cookie yang ditandatangani replika A akan **ditolak** replika B; (c) menyembunyikan salah konfigurasi secret pada lingkungan produksi.

### 2.2 Rekomendasi Produksi Final: **FAIL-FAST** & Presisi Entropi 256-Bit (`G2-REV-02`, `IND-03` — Belum Diimplementasikan)
Pada lingkungan **`NODE_ENV === 'production'`**:
1. **Wajib gagal saat startup (*fail-fast*)** apabila `SESSION_SECRET`:
   - Tidak disetel / kosong / hanya spasi.
   - **Tidak memenuhi entropi 256-bit** *(koreksi `IND-03`: 32 karakter hex hanya **16 byte = 128-bit** entropi, **bukan** 256-bit)*:
     - **Format base64 / base64url:** minimal **43 karakter** (hasil `32` byte acak kriptografis, mis. dihasilkan administrator di terminal aman dengan `openssl rand -base64 32` — **tidak pernah** dicetak ke log/chat/repo).
     - **Format heksadesimal:** minimal **64 karakter** (hasil `32` byte acak kriptografis, mis. `openssl rand -hex 32`).
   - Menggunakan nilai *placeholder* yang diketahui (`change-me`, `secret`, `default`, dsb.) atau memiliki entropi rendah (mis. karakter berulang/pola berurutan).
2. **Jangan pernah** menggunakan fallback acak sementara (`randomBytes`) pada `NODE_ENV === 'production'`. Fallback acak sementara **hanya** boleh aktif pada `development` / `test` lokal.
3. **Rotasi aman:** Simpan di **Google Cloud Secret Manager** sebagai referensi secret Cloud Run. Perubahan secret direncanakan pada jendela pemeliharaan karena menginvalidasi seluruh sesi lama (kecuali kelak ditambahkan dukungan `SESSION_SECRET_PREVIOUS` khusus verifikasi masa transisi).
4. **Kerahasiaan:** Nilai `SESSION_SECRET` tidak boleh dikirim ke frontend, dicetak ke log, dimasukkan ke error message, ataupun ditulis ke repositori.

> **Koordinasi Deployment:** Sebelum mode *fail-fast* diaktifkan kembali pada kode, administrator lingkungan **wajib** memastikan secret `SESSION_SECRET` sudah terpasang pada revisi Cloud Run target agar tidak mengulang kegagalan `DEPLOYMENT_ROLLOUT`.

---

## 3. Penguncian Bootstrap & Pencegahan *Race Condition* (**Tambahan Review `G2-REV-03`**)

### 3.1 Celah *Race Condition* (TOCTOU) & Jalur Auto-Provisioning Kedua (`G2-REV-03`, `IND-02`)
Ada **tiga** jalur pembuatan admin awal yang wajib dikunci bersama:
1. **`POST /api/auth/bootstrap` (`server/services/authService.ts:219-339`):** Pemeriksaan `if (!this.isBootstrapRequired())` (`line 219`) dilakukan **sebelum** `await this.verifyIdToken(idToken)` (`line 229`) dan `await hashPassword(...)` (`line 291`), sementara penulisan user baru baru terjadi di `line 315` → celah **TOCTOU** intra-instance, lintas replika Cloud Run, serta *reuse* saat restart `in-memory`.
2. **`loginWithFirebaseIdToken()` (`server/services/authService.ts:658-682` — `IND-02`):** Ketika `!user && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()`, fungsi ini **membuat ulang akun `system_administrator` secara otomatis** di luar `/api/auth/bootstrap`!
3. **`firestore.rules:421` (`IND-02`):** Aturan `(isBootstrappedAdmin() && incoming().uid == request.auth.uid && incoming().role == 'system_administrator')` mengizinkan pembuatan dokumen user admin secara permanen **tanpa** memeriksa apakah bootstrap sudah terkunci.

### 3.2 Desain Penguncian Permanen & Anti-Race pada Ketiga Jalur (Belum Diimplementasikan)
1. **Dokumen Sentinel Permanen di Firestore (`system_bootstrap/CGK`):**
   - Simpan flag penguncian permanen dengan field: `locked: true`, `bootstrappedUid`, `bootstrappedAt` (server timestamp), `airportCode: 'CGK'`, `lockReason: 'initial_owner_verified'`.
   - Aturan `firestore.rules`: `allow read, write: if false;` untuk seluruh klien (server-only via Admin SDK; pengecualian baca terbatas hanya via `exists()` pada rule `create` baris `421` bila diperlukan).
2. **Transaksi Atomik Firestore (`db.runTransaction`) pada `/api/auth/bootstrap`:**
   - Setelah token Firebase pemilik terverifikasi secara kriptografis, jalankan **1 transaksi Firestore atomik** yang membaca `system_bootstrap/CGK` **dan** memeriksa keberadaan admin.
   - Jika `system_bootstrap/CGK` sudah ada (`exists == true`), lempar **`409 BOOTSTRAP_LOCKED`** dan catat percobaan ke `audit_logs`.
   - Jika belum ada, tulis secara atomik **dalam transaksi yang sama**: (a) `users/{decoded.uid}` (`role: 'system_administrator'`), (b) `system_bootstrap/CGK` (`locked: true`), dan (c) event `audit_logs` wajib (`auth.bootstrap`).
3. **Penutupan Jalur Kedua & Ketiga (`IND-02`):**
   - Pada `loginWithFirebaseIdToken()` (`authService.ts:658-682`): **hapus auto-provisioning permanen** atau wajibkan pengecekan transaksi `system_bootstrap/CGK` belum terkunci — setelah terkunci, jika profil user pemilik tidak ditemukan (mis. ditangguhkan/dihapus), tolak login dengan `403 ACCOUNT_NOT_PROVISIONED` dan catat audit.
   - Pada `firestore.rules:421`: tambahkan guard `!exists(/databases/$(database)/documents/system_bootstrap/CGK)` (atau nonaktifkan create admin dari klien seluruhnya dan arahkan 100% bootstrap ke backend Admin SDK).
4. **Mutex In-Process Tambahan:** Pasang kunci mutex lokal pada awal `bootstrapWithFirebaseToken()` untuk mencegah pemborosan verifikasi paralel pada 1 instance.
5. **Penutupan Permanen Pasca-Bootstrap:** Setelah `system_bootstrap/CGK` terkunci, perubahan/penambahan `system_administrator` hanya boleh dilakukan melalui Manajemen Pengguna oleh admin aktif sesuai prosedur perubahan RBAC formal — **tidak pernah** melalui `/api/auth/bootstrap` maupun *auto-provisioning* login.

---

## 4. Autentikasi Utama, Akun Darurat (*Break-Glass*) & Reset Password

- **Autentikasi Utama (Disetujui Project Owner):** **Google SSO** pemilik akun terverifikasi tetap menjadi mekanisme login utama.
- **`ARFF_ADMIN_EMAIL` & `ARFF_ADMIN_PASSWORD`:** **Tidak digunakan** sebagai login permanen.
- **Akun Darurat (*Break-Glass*) — Nonaktif Secara Default (`G2-REV-04`):**
  1. **Default:** `BREAK_GLASS_ENABLED=false` (atau variabel tidak disetel = **NONAKTIF**). Endpoint `POST /api/auth/login` untuk akun env lokal **wajib menolak** permintaan dengan HTTP `403 BREAK_GLASS_DISABLED` saat mode produksi normal.
  2. **Aktivasi Darurat:** Hanya diaktifkan sementara saat SSO eksternal mengalami gangguan total dengan persetujuan tertulis pimpinan ARFF + InfoSec, durasi terbatas (*time-boxed*), disimpan di Secret Manager terpisah, wajib dirotasi segera setelah selesai, dan tercatat penuh di `audit_logs`.
  3. **Perlindungan CSRF:** `POST /api/auth/login` wajib menerapkan `isSafeCookieMutation(req)` (menutup celah audit sebelumnya).
- **Reset Password (Disetujui Project Owner):** Tetap mode **`manual_admin_only`**, **tanpa SMTP** pada tahap awal (`smtpDeliveryEnabled: false`). Permintaan reset dicatat aman dan ditangani manual oleh System Administrator terverifikasi.

---

## 5. Daftar Pengecualian Publik Eksplisit pada `/api/auth` (Desain Gate Implementasi)

| Endpoint `/api/auth` | Status Akses Target | Kontrol Keamanan Wajib |
|---|---|---|
| `GET /api/auth/status` | **Publik (Eksplisit)** | Hanya metadata non-sensitif; tanpa secret, UID, atau jumlah pengguna. |
| `POST /api/auth/bootstrap` | **Publik Terbatas (1× & Terkunci Transaksional)** | Rate limit, CSRF + `Sec-Fetch-Site`, Zod `.strict()`, token Firebase pemilik terverifikasi, **transaksi atomik `system_bootstrap/CGK`**, *write-before-commit*. |
| `POST /api/auth/firebase-session` & `/session` | **Publik (Pertukaran Token)** | Rate limit, CSRF + `Sec-Fetch-Site`, Zod `.strict()`, verifikasi token baru *sebelum* cabut cookie lama, *write-before-commit* `server_sessions`. |
| `POST /api/auth/login` | **Nonaktif Default di Produksi (*Break-Glass*)** | Hanya aktif jika `BREAK_GLASS_ENABLED=true`; rate limit, lockout, **wajib `isSafeCookieMutation(req)`**. |
| `POST /api/auth/password-reset-request` | **Publik Terbatas** | Rate limit, respons seragam anti-enumerasi email, `manual_admin_only`. |
| `POST /api/auth/logout` | **Terautentikasi / Clear Cookie** | CSRF check bila cookie ada, *write-before-commit* pencabutan `server_sessions` + hapus cookie `HttpOnly`. |
| `GET /api/auth/me` | **Wajib Terautentikasi (`authenticate`)** | Cookie `arff_session` valid, `active`, `allowlisted: true`, cakupan `CGK`. |

---

## 6. Prosedur Pengelolaan Secret & Pembaruan `.env.example`

> **DILARANG** mengirim nilai secret lewat chat, email biasa, prompt, repositori, atau Google AI Studio.

1. **Development Lokal:** `.env` lokal yang diabaikan `.gitignore` (secret dev terpisah dari staging/prod).
2. **Staging & Production:** **Google Cloud Secret Manager** pada proyek terpisah; binding `roles/secretmanager.secretAccessor` **hanya** untuk secret spesifik ke dedicated Cloud Run service account.
3. **Pembaruan `.env.example` (menunggu persetujuan implementasi):** Tambahkan `SESSION_SECRET=` (wajib ≥ 32 byte produksi), `BOOTSTRAPPED_ADMIN_EMAIL=` (sumber terkelola backend), `BREAK_GLASS_ENABLED=false` (nonaktif default); hapus komentar formulir klaim admin lama; tandai `GEMINI_API_KEY` & `FIREBASE_PROJECT_ID` sebagai `NOT USED`.

---

## 7. Kriteria Lulus Gate 2

1. `SESSION_SECRET` unik memenuhi **256-bit entropi** (`>= 43` char base64/base64url **atau** `>= 64` char hex) terpasang di Secret Manager **sebelum** mode *fail-fast* produksi diaktifkan di kode.
2. Kebijakan *fail-fast* produksi untuk `SESSION_SECRET` disetujui dan lulus uji unit/startup negatif (kosong, `< 43` base64 / `< 64` hex, placeholder → exit non-zero).
3. `BOOTSTRAPPED_ADMIN_EMAIL` dikelola dari satu sumber kebenaran yang terdokumentasi tanpa *drift* 3 file.
4. Desain penguncian bootstrap atomik (`system_bootstrap/CGK`) mencakup **ketiga jalur** (`/api/auth/bootstrap`, `loginWithFirebaseIdToken()`, dan `firestore.rules:421`) serta lulus uji konkurensi (2+ request paralel → tepat 1 sukses, sisanya `409 BOOTSTRAP_LOCKED`) dan tidak terbuka ulang pasca-restart.
5. Mode *break-glass* terbukti nonaktif secara default (`403 BREAK_GLASS_DISABLED`); Google SSO utama & reset `manual_admin_only` (tanpa SMTP) aktif.
