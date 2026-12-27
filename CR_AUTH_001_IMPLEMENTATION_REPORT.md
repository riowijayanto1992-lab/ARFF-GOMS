# LAPORAN IMPLEMENTASI CR-AUTH-001
## Google SSO & RBAC Authentication Migration — ARFF CORE (CGK / WIII)

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)
- **Aplikasi:** ARFF CORE
- **Change Request:** `CR-AUTH-001`
- **Lingkungan Eksekusi:** NON-PRODUCTION ONLY
- **Baseline Sebelumnya:** Post `CR-002C` (`124 / 124 PASS`, `33.52s`)
- **Status Build & Pengujian:** `vite build` PASS · `tsc --noEmit` 0 error · `139 / 139 PASS` (`0 fail`, `0 skipped`, `22.33s`)
- **Production Deployment:** **NOT AUTHORIZED**
- **Keputusan Rules Cloud / Billing / IAM:** **TIDAK DIPUBLIKASIKAN / TIDAK DIAKTIFKAN**

---

## 1. Executive Summary

`CR-AUTH-001` telah selesai diimplementasikan di lingkungan **NON-PRODUCTION** untuk memigrasikan mekanisme autentikasi ARFF CORE menjadi **Google Single Sign-On (SSO) melalui Firebase Authentication** sebagai satu-satunya jalur masuk, dipadukan dengan otorisasi **Role-Based Access Control (RBAC) 10 × 18** yang tetap utuh tanpa perubahan.

Seluruh ketergantungan pada email administrator statis yang di-hardcode, variabel `ARFF_ADMIN_EMAIL` / `ARFF_ADMIN_PASSWORD`, endpoint login/reset password lokal, serta mekanisme *auto-provisioning* pengguna pertama telah dihilangkan. Pengujian otomatis meningkat dari `124 / 124 PASS` menjadi **`139 / 139 PASS`** (`0 fail`, `0 skipped`, `0 cancelled`) termasuk 15 skenario baru `SSO-001` s.d. `SSO-015`.

Status verifikasi yang bersifat jujur dan faktual:
- Migrasi kode backend, frontend, `.env.example`, dan aturan lokal `firestore.rules`: **`IMPLEMENTED`** & **`VERIFIED`** (automated / static)
- Pengujian otomatis berbasis mock verifier & in-memory / fake Firestore: **`VERIFIED`** (`139 / 139 PASS`)
- Verifikasi visual manual di browser (Google SSO popup riil): **`NOT TESTED`**
- Pengujian langsung terhadap Firebase Auth/Firestore/Storage cloud produksi & `checkRevoked: true` (IAM): **`BLOCKED`** (menunggu `CR-AUTH-002` dan otorisasi IAM/Console)
- Penyelarasan penuh Firestore/Storage Security Rules & publikasi rules: **`PENDING APPROVAL`** (dijadwalkan ke `CR-AUTH-002`)

---

## 2. Baseline Verification

| Item | Hasil | Status |
|---|---|---|
| Baseline automated test Post `CR-002C` | `124 / 124 PASS` (`33.52s`) | `VERIFIED` |
| Snapshot rollback lokal (`NO_GIT_REPO`) | `docs/archive/pre-cr-auth-001-snapshot/` (`16` file `.bak`) | `VERIFIED` |
| Pemeriksaan env runtime | `ARFF_ADMIN_EMAIL`, `ARFF_ADMIN_PASSWORD`, `FIREBASE_PROJECT_ID`, `SESSION_SECRET`, `STRICT_SECRET_FAIL_FAST`, `BREAK_GLASS_ENABLED` tidak diset (`MISSING`) | `VERIFIED` |
| RBAC Baseline `shared/rbac.ts` | `10 Roles × 18 Permissions` (`PENDING FORMAL SIGN-OFF`) | `VERIFIED` |

---

## 3. Implementation Summary

| Area | Ringkasan Perubahan | Status |
|---|---|---|
| Pembersihan Environment & Startup | Menghapus `ARFF_ADMIN_EMAIL`, `ARFF_ADMIN_PASSWORD`, `FIREBASE_PROJECT_ID` tidak terpakai dari `.env.example`; mendokumentasikan `SESSION_SECRET`, `STRICT_SECRET_FAIL_FAST`, dan `INITIAL_ADMIN_UID`. Menghapus pemanggilan `ensureEnvAdmin()` dari `server.ts`. | `IMPLEMENTED` / `VERIFIED` |
| Controlled Initial Admin Provisioning | Menghapus email admin hardcoded dan *Path 2 auto-reprovisioning*. Bootstrap satu kali kini mewajibkan Firebase ID token terverifikasi + `email_verified === true` + `decoded.uid === process.env.INITIAL_ADMIN_UID` + kunci atomik `system_bootstrap/CGK`. Pengguna pertama tidak pernah otomatis menjadi admin. | `IMPLEMENTED` / `VERIFIED` |
| Backend Auth SSO-Only & Fail-Closed | Menghapus `POST /api/auth/login` dan `POST /api/auth/password-reset-request`. Memperkuat `loginWithFirebaseIdToken()` dan middleware `authenticate` dengan pemeriksaan fail-closed: token valid, email terverifikasi, keanggotaan terdaftar, `allowlisted === true`, `accountStatus === 'active'`, `isValidRole(user.role)`, dan `airportScope` mencakup `CGK`. | `IMPLEMENTED` / `VERIFIED` |
| Manajemen Pengguna Tanpa Password | Menghapus `password` dan `POST /api/users/:uid/reset-password`. Menambahkan dukungan opsional `uid` Firebase dan nilai default aman (`accountStatus: 'pending'`, `emailVerified: false`, `allowlisted: false`). | `IMPLEMENTED` / `VERIFIED` |
| Aturan Keamanan Lokal (Draft) | Menghapus literal email admin `isBootstrappedAdmin()` dari `firestore.rules` lokal. **Tidak dipublikasikan ke cloud.** | `IMPLEMENTED` / `PARTIALLY VERIFIED` |
| Antarmuka Login & User Management | `LoginPage.tsx` disederhanakan menjadi antarmuka Google SSO satu tombol berbahasa Indonesia (*"Masuk dengan Google"*). `AuthContext.tsx` bersifat fail-closed (`signOut(auth)` otomatis bila backend menolak sesi). `UserManagementPage.tsx` menghapus seluruh input/reset password lokal dan selalu menampilkan kolom Firebase UID. | `IMPLEMENTED` / `PARTIALLY VERIFIED` |
| Migrasi Pengujian & Uji Baru | Memigrasikan seluruh suite tes lama ke verifier SSO terisolasi dan menambahkan `tests/crAuth001.sso.test.ts` (`SSO-001`–`SSO-015`). | `IMPLEMENTED` / `VERIFIED` |

---

## 4. Files Created and Modified

### File Baru
- `tests/helpers/testSsoVerifier.ts` — Verifier token Firebase ID terisolasi khusus pengujian (tidak pernah diimpor kode runtime)
- `tests/crAuth001.sso.test.ts` — 15 skenario uji penerimaan Google SSO & RBAC (`SSO-001`–`SSO-015`)
- `docs/archive/pre-cr-auth-001-snapshot/*.bak` — 16 file snapshot cadangan pra-perubahan
- `CR_AUTH_001_IMPLEMENTATION_REPORT.md` — Laporan ini

### File Dimodifikasi (Runtime & Konfigurasi)
- `.env.example`
- `server.ts`
- `server/app.ts`
- `server/firebase/admin.ts`
- `server/middleware/authenticate.ts`
- `server/services/authService.ts`
- `server/routes/authRoutes.ts`
- `server/services/userService.ts`
- `server/routes/userRoutes.ts`
- `src/firebase/config.ts`
- `src/firebase/dataService.ts`
- `src/api/client.ts`
- `src/context/AuthContext.tsx`
- `src/pages/LoginPage.tsx`
- `src/pages/UserManagementPage.tsx`
- `firestore.rules` (lokal saja, **belum dipublikasikan**)
- `package.json` (menambahkan `tests/crAuth001.sso.test.ts` ke skrip `test`)

### File Dimodifikasi (Suite Pengujian)
- `tests/stage1.acceptance.test.ts`
- `tests/stage2.acceptance.test.ts`
- `tests/remediation.security.test.ts`
- `tests/waveA.security.test.ts`
- `tests/cr001.acceptance.test.ts`
- `tests/cr002a.alignment.test.ts`
- `tests/cr002b.taxonomy.test.ts`
- `tests/cr002c.lifecycle.test.ts`

*Catatan:* `server/security/password.ts` masih ada sebagai artefak historis namun **tidak lagi diimpor** oleh kode runtime maupun pengujian (terverifikasi grep = 0 referensi). Penghapusan fisik dapat dilakukan bersama pembersihan lanjutan di `CR-AUTH-002`.

---

## 5. Authentication Architecture

1. Pengguna menekan **"Masuk dengan Google"** pada `LoginPage.tsx`.
2. Firebase Authentication client melakukan Google Sign-In popup dan memverifikasi `emailVerified === true`.
3. Client mengirim Firebase ID token ke `POST /api/auth/firebase-session` (dengan proteksi CSRF `X-Requested-With` / `Origin`).
4. Server memverifikasi token (`verifyIdToken`) dan menjalankan **deny-by-default fail-closed validation**:
   - Token valid & belum kedaluwarsa (`401 INVALID_FIREBASE_TOKEN`)
   - `email_verified === true` (`403 EMAIL_NOT_VERIFIED`)
   - Terdaftar pada direktori pengguna (`403 NOT_ALLOWLISTED`) — tanpa *auto-provisioning*
   - `allowlisted === true` (`403 NOT_ALLOWLISTED`)
   - `accountStatus === 'active'` (`403 ACCOUNT_SUSPENDED` / `403 ACCOUNT_INACTIVE`)
   - `isValidRole(user.role)` (`403 INVALID_ROLE`)
   - `airportScope` memuat `CGK` (`403 AIRPORT_SCOPE_DENIED`)
5. Bila valid, server menerbitkan cookie sesi `HttpOnly; SameSite=None; Partitioned; Secure` (`arff_session`) tanpa mengekspos token mentah di JSON body, dan mencatat audit `auth.login` (`provider: 'firebase-google-sso'`).
6. Bila backend menolak di tahap mana pun, `AuthContext.tsx` otomatis memanggil `signOut(auth)` dan membersihkan seluruh state client.
7. Pada seluruh rute terproteksi, middleware `authenticate` kembali memvalidasi status sesi, allowlist, status akun, validitas peran, dan cakupan bandara secara fail-closed.

---

## 6. Administrator Provisioning Procedure

1. Personel yang ditunjuk sebagai Administrator Sistem awal melakukan login Google sekali pada Firebase Authentication untuk memperoleh **Firebase UID** resminya (tanpa memperoleh hak akses ARFF CORE).
2. Operator berwenang menetapkan **Firebase UID** tersebut pada environment server `INITIAL_ADMIN_UID=<firebase-uid>` (atau melakukan *pre-seed* dokumen `/admins/{uid}` dan `/users/{uid}` dengan `role: 'system_administrator'`, `accountStatus: 'active'`, `allowlisted: true`, `airportScope: ['CGK']`).
3. Administrator awal melakukan **"Masuk dengan Google"** / `POST /api/auth/bootstrap` satu kali. Server memvalidasi kecocokan `decoded.uid === INITIAL_ADMIN_UID` dan mengunci `system_bootstrap/CGK` secara atomik melalui transaksi Firestore.
4. Setelah kunci aktif, hapus `INITIAL_ADMIN_UID` dari konfigurasi runtime apabila tidak lagi diperlukan. Seluruh penambahan personel berikutnya dilakukan melalui menu Manajemen Pengguna tanpa password lokal.

---

## 7. Environment Variable Cleanup

| Variabel | Status Sebelum | Status Sesudah | Keterangan |
|---|---|---|---|
| `ARFF_ADMIN_EMAIL` | Terdokumentasi | **Dihapus** | Tidak ada referensi di kode aktif |
| `ARFF_ADMIN_PASSWORD` | Terdokumentasi | **Dihapus** | Tidak ada referensi di kode aktif |
| `FIREBASE_PROJECT_ID` | Terdokumentasi (tidak terpakai) | **Dihapus** | Konfigurasi project mengikuti `firebase-applet-config.json` |
| `INITIAL_ADMIN_UID` | Belum ada | **Ditambahkan** (opsional/terdokumentasi) | Hanya dipakai saat controlled bootstrap satu kali |
| `SESSION_SECRET` | Terdokumentasi | **Dipertahankan** | Wajib ≥256-bit CSPRNG pada produksi |
| `STRICT_SECRET_FAIL_FAST` | Belum terdokumentasi eksplisit | **Didokumentasikan** (`false` non-prod) | Untuk fail-fast produksi |

Verifikasi grep lintas `src/`, `server/`, `server.ts`, `firestore.rules`, `storage.rules`, dan `.env.example` untuk pola `ARFF_ADMIN|BOOTSTRAPPED_ADMIN|riowijayanto1992|envAdminConfigured|resetPassword|requestPasswordReset|/api/auth/login|isBreakGlassEnabled|ensureEnvAdmin|bootstrapAdmin`: **0 temuan**.

---

## 8. RBAC Preservation Report

- File `shared/rbac.ts`: **TIDAK DIUBAH (0 baris perubahan)**.
- Matriks peran & hak akses: **`10 Roles × 18 Permissions`** utuh dan terverifikasi pada `CR001-01`, `CR001-02`, dan `SSO-010`.
- Status tata kelola matriks RBAC: tetap **`PENDING FORMAL SIGN-OFF`** dari Project Owner.

---

## 9. UI/UX Verification

| Aspek | Status | Catatan |
|---|---|---|
| `LoginPage.tsx` satu tombol *"Masuk dengan Google"* | `IMPLEMENTED` / `PARTIALLY VERIFIED` | Terverifikasi kompilasi TypeScript & Vite build; belum diverifikasi visual manual di browser |
| Penghapusan input username/password, lupa sandi, pemisah *"atau"* | `IMPLEMENTED` / `VERIFIED` | Terverifikasi kode sumber & build |
| Pemeliharaan panel hero Fire Station & Midnight Navy overlay tanpa duplikasi identitas | `IMPLEMENTED` / `PARTIALLY VERIFIED` | Belum diverifikasi tangkapan layar browser manual |
| Pesan kesalahan berbahasa Indonesia ramah pengguna | `IMPLEMENTED` / `VERIFIED` | Terverifikasi pada `authService.ts`, `AuthContext.tsx`, `SSO-002` |
| `UserManagementPage.tsx` bebas input/reset password, kolom Firebase UID selalu tampil | `IMPLEMENTED` / `VERIFIED` | Terverifikasi kode sumber & build |
| Pengujian popup Google OAuth riil di browser | `NOT TESTED` | Memerlukan pengujian manual oleh Project Owner di preview URL |

---

## 10. Automated Test Results

**Perintah:** `NODE_ENV=test npm test -- --test-reporter=spec`  
**Build & Typecheck:** `vite build` (**PASS**) · `tsc --noEmit` (**0 error**)

| Suite | Jumlah Uji | Lingkungan Eksekusi | Hasil |
|---|---:|---|---|
| `tests/crAuth001.sso.test.ts` (`SSO-001`–`SSO-015`) | 15 | Mock verifier + MemoryStore | **15 PASS** |
| **Subtotal Uji Baru CR-AUTH-001** | **15** | | **15 PASS / 0 FAIL** |

Daftar cakupan `SSO-001`–`SSO-015`:
- `SSO-001` Login Google SSO valid menerbitkan cookie HttpOnly & mencatat audit (`provider: 'firebase-google-sso'`)
- `SSO-002` Akun Google tidak terdaftar ditolak `403 NOT_ALLOWLISTED` tanpa auto-provisioning
- `SSO-003` Akun `pending` ditolak `403 ACCOUNT_INACTIVE`
- `SSO-004` Akun `suspended` ditolak `403 ACCOUNT_SUSPENDED` & sesi aktif dicabut
- `SSO-005` Email belum terverifikasi ditolak `403 EMAIL_NOT_VERIFIED`
- `SSO-006` Cakupan bandara di luar `CGK` ditolak `403 AIRPORT_SCOPE_DENIED`
- `SSO-007` Pengguna Google pertama tidak pernah otomatis menjadi admin
- `SSO-008` Endpoint sesi fail-closed (`CSRF_REJECTED`, `FIREBASE_TOKEN_REQUIRED`, `INVALID_FIREBASE_TOKEN`, `INVALID_ROLE`)
- `SSO-009` Rute legacy `/api/auth/login`, `/api/auth/password-reset-request`, dan `/api/users/:uid/reset-password` menghasilkan `404`
- `SSO-010` Matriks RBAC `10 × 18` utuh tanpa perubahan
- `SSO-011` Logout mencabut sesi di server & membersihkan cookie (`Max-Age=0`)
- `SSO-012` `POST /api/users` tanpa password menghasilkan default aman (`pending`, `emailVerified: false`, `allowlisted: false`)
- `SSO-013` Pemindaian kode sumber & rules bebas hardcoded admin email dan `ARFF_ADMIN_*`
- `SSO-014` `GET /api/auth/status` melaporkan `authMethod: 'google_sso'` tanpa `ARFF_ADMIN_*`
- `SSO-015` Karantina dokumen & fail-closed scanner `CR-002C` tetap aktif

---

## 11. Regression Test Results

| Suite Regresi | Jumlah Uji | Lingkungan Eksekusi | Hasil |
|---|---:|---|---|
| `tests/stage1.acceptance.test.ts` | 51 | Mock SSO verifier + MemoryStore + TestOnlyMalwareScanner | **51 PASS** |
| `tests/stage2.acceptance.test.ts` | 8 | Mock SSO verifier + MemoryStore | **8 PASS** |
| `tests/remediation.security.test.ts` | 4 | Mock verifier + FakeFirestoreDb | **4 PASS** |
| `tests/waveA.security.test.ts` | 13 | Mock verifier + TransactionalFakeFirestoreDb | **13 PASS** |
| `tests/cr001.acceptance.test.ts` | 8 | Mock SSO verifier + MemoryStore | **8 PASS** |
| `tests/cr002a.alignment.test.ts` | 5 | Mock SSO verifier + MemoryStore + TestOnlyMalwareScanner | **5 PASS** |
| `tests/cr002b.taxonomy.test.ts` | 7 | Mock SSO verifier + MemoryStore | **7 PASS** |
| `tests/cr002c.lifecycle.test.ts` | 28 | Mock SSO verifier + MemoryStore + TestOnlyMalwareScanner | **28 PASS** |
| **Total Keseluruhan (termasuk CR-AUTH-001)** | **139** | **Automated Non-Production** | **139 PASS / 0 FAIL / 0 SKIPPED (`22.33s`)** |

*Klarifikasi lingkungan uji:* Seluruh 139 pengujian dijalankan terhadap **mock Firebase ID token verifier**, **MemoryStore**, dan **FakeFirestoreDb / TransactionalFakeFirestoreDb**. Belum ada pengujian terhadap Firebase Auth/Firestore/Storage Emulator maupun layanan cloud produksi.

---

## 12. Outstanding Risks

| ID | Risiko | Tingkat | Mitigasi / Tindak Lanjut |
|---|---|---|---|
| `RSK-01` | `firestore.rules` lokal telah menghapus email admin hardcoded, tetapi **rules di cloud belum disinkronkan / dipublikasikan** | Tinggi | Ditangani pada `CR-AUTH-002` dengan uji Emulator & persetujuan PO |
| `RSK-02` | `checkRevoked: true` pada `verifyIdToken` belum diaktifkan karena memerlukan IAM `roles/firebaseauth.viewer` | Sedang | Jadwalkan konfigurasi IAM GCP pada pra-produksi (`CR-AUTH-002`) |
| `RSK-03` | Field `employeeId` / NIP belum ditambahkan ke `UserRecord` karena aturan `hasOnly([...])` ketat di `firestore.rules` | Rendah | Evaluasi skema di `CR-AUTH-002` tanpa migrasi destruktif |
| `RSK-04` | Verifikasi visual manual & Google Sign-In popup riil di browser belum dilakukan | Sedang | Lakukan UAT manual non-production pada preview URL |
| `RSK-05` | File `server/security/password.ts` masih tersisa di repository meski tidak lagi digunakan | Rendah | Bersihkan secara terkontrol pada `CR-AUTH-002` |
| `RSK-06` | Repository belum memiliki `.git` (`NO_GIT_REPO`) | Sedang | Gunakan snapshot lokal `docs/archive/pre-cr-auth-001-snapshot/` & jadwalkan inisialisasi VCS resmi |

---

## 13. Rollback Procedure

Karena lingkungan belum menggunakan `.git` (`NO_GIT_REPO`), rollback lokal dilakukan dari snapshot pra-perubahan:
1. Hentikan proses perubahan baru di lingkungan non-production.
2. Pulihkan 16 file cadangan dari `docs/archive/pre-cr-auth-001-snapshot/*.bak` ke lokasi asalnya (`server.ts`, `.env.example`, `firestore.rules`, `package.json`, serta file di `server/` dan `src/`).
3. Hapus file baru `tests/crAuth001.sso.test.ts` dan `tests/helpers/testSsoVerifier.ts` (atau sesuaikan skrip `test` di `package.json`).
4. Jalankan `npm run lint`, `npm run build`, dan `NODE_ENV=test npm test -- --test-reporter=spec` untuk mengonfirmasi kembali ke baseline `124 / 124 PASS`.

---

## 14. Production Readiness Assessment

- **Status Kesiapan Produksi:** **NOT READY**
- **Otorisasi Deployment Produksi:** **NOT AUTHORIZED**
- **Alasan utama:** Penyelarasan penuh dan uji emulator/cloud untuk Firestore & Storage Security Rules belum dilakukan (`CR-AUTH-002`), `checkRevoked: true` menunggu IAM, scanner malware produksi belum aktif, `SESSION_SECRET` produksi belum diprovisikan, dan verifikasi visual/UAT Google SSO riil belum dilakukan.

---

## 15. Pending Project Owner Decisions

1. Menjadwalkan UAT manual Google SSO pada preview non-production (login akun terdaftar, akun belum terdaftar, akun ditangguhkan, tampilan `LoginPage` & `UserManagementPage`).
2. Otorisasi dimulainya **`CR-AUTH-002`** (penyelarasan penuh Firestore/Storage Rules, penghapusan file legacy `server/security/password.ts`, evaluasi dukungan `employeeId`/NIP, dan kesiapan IAM untuk `checkRevoked: true`).
3. Formal sign-off terhadap matriks **RBAC `10 Roles × 18 Permissions`**.
4. Penetapan `INITIAL_ADMIN_UID` resmi untuk provisioning terkontrol pada lingkungan target.

---

## 16. Recommended Next Change Request

**`CR-AUTH-002` — Firestore & Storage Security Rules Alignment, Revocation Check Readiness & Legacy Auth Cleanup**  
(Tetap **NON-PRODUCTION**; tidak dijalankan sebelum ada otorisasi eksplisit dari Project Owner.)
