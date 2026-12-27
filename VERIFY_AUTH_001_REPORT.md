# LAPORAN VERIFIKASI KESIAPAN OPERASIONAL
## VERIFY-AUTH-001 — Google SSO Operational Readiness, Administrator Provisioning & Visual Acceptance

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandar Udara:** Bandara Internasional Soekarno-Hatta (`CGK / WIII`)
- **Aplikasi:** ARFF CORE
- **Change Request:** `VERIFY-AUTH-001`
- **Baseline:** Post `CR-AUTH-001` (`IMPLEMENTED — PENDING PROJECT OWNER ACCEPTANCE`)
- **Lingkungan:** **NON-PRODUCTION ONLY**
- **Mode Eksekusi:** Verifikasi & Dokumentasi (tanpa perubahan source code aplikasi, tanpa perubahan Firebase Console, tanpa publikasi Rules)
- **URL Preview Non-Production:**
  - Dev URL: `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
  - Shared URL: `https://ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`

---

## 1. Executive Summary

Verifikasi operasional menyeluruh terhadap baseline **Post `CR-AUTH-001`** telah selesai dilakukan tanpa mengubah satu baris pun source code aplikasi. Seluruh fondasi pengujian otomatis, kompilasi, typecheck, dan matriks RBAC `10 × 18` berada dalam kondisi baik (`139 / 139 PASS`, `vite build` PASS, `tsc --noEmit` 0 error).

Namun, pemeriksaan mendalam terhadap **kode aktual dan server live non-production** menemukan **dua temuan kritis (`BLOCKED` / `PARTIALLY VERIFIED`) yang wajib diselesaikan sebelum Project Owner dapat login pertama kali sebagai Administrator Sistem** melalui antarmuka web:

1. **`BOOT-UI-01` (BLOCKER — Deadlock Provisioning Pertama di UI):** Fungsi `bootstrap()` tersedia di `AuthContext.tsx` dan rute `POST /api/auth/bootstrap` berfungsi di backend, tetapi **tidak ada satu pun halaman UI (`LoginPage.tsx` maupun `App.tsx`) yang memanggil `bootstrap()`**. Saat Project Owner menekan **"Masuk dengan Google"**, aplikasi selalu memanggil `POST /api/auth/firebase-session`, yang menolak akun belum terdaftar dengan `403 NOT_ALLOWLISTED` dan langsung memanggil `signOut(auth)`.
2. **`PERSIST-01` (BLOCKER — Adaptor Memori & Env Belum Aktif di Server Live):** Hasil pemeriksaan live `GET /api/auth/status` dan `GET /api/system/health` menunjukkan `persistenceMode: "in-memory-local-adapter"`, `initialAdminProvisioningConfigured: false`, dan `sessionSecretConfigured: false`. Artinya, *pre-seed* Firestore dari Console **tidak terbaca server** sampai izin IAM server-side (`roles/datastore.user`) aktif, dan sesi/pengguna yang dibuat di memori akan hilang saat server restart.
3. **`RBK-01` (Temuan Sedang — Rekonsiliasi Backup Rollback Tidak Lengkap):** Dari **25** file eksisting yang dimodifikasi pada `CR-AUTH-001` (17 file runtime/rules/config + 8 file pengujian), snapshot `docs/archive/pre-cr-auth-001-snapshot/` hanya menyimpan **16** file `.bak`. **9 file belum memiliki cadangan** (`server/middleware/authenticate.ts` dan 8 file `tests/*.test.ts`), sementara repository belum menggunakan `.git` (`NO_GIT_REPO`).
4. **`VIS-01` (NOT TESTED — Browser Tidak Tersedia):** Lingkungan eksekusi tidak memiliki Chromium/Playwright, sehingga pengujian visual aktual di 6 viewport (`320`–`1920 px`) dan popup Google OAuth riil dilaporkan jujur sebagai **`NOT TESTED`**.

**Kesimpulan Kesiapan Saat Ini:**
- **Baseline Otomatis & RBAC:** **`VERIFIED`**
- **Rekonsiliasi Rollback:** **`PARTIALLY VERIFIED`**
- **Google SSO Aktual (End-to-End Live):** **`NOT TESTED` / `BLOCKED`**
- **Initial Administrator Self-Service Provisioning via UI:** **`BLOCKED`**
- **Visual Acceptance Multi-Viewport Aktual:** **`NOT TESTED`**
- **Production Deployment:** **`NOT AUTHORIZED`** (`NOT READY`)

---

## 2. Baseline Verification

| Pemeriksaan | Hasil Aktual | Status |
|---|---|---|
| Automated test suite (`NODE_ENV=test npm test -- --test-reporter=spec`) | **`139 / 139 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, `20.62s`) | `VERIFIED` |
| TypeScript type checking (`tsc --noEmit` / `lint_applet`) | Lulus dengan **0 error** | `VERIFIED` |
| Production frontend build (`vite build` / `compile_applet`) | Build berhasil (`dist/` terbentuk, termasuk `dist/assets/branding/arff-transparent.{webp,png}` dan `dist/src/assets/images/arff_cgk_station_hero_1797937528603.jpg`) | `VERIFIED` |
| Matriks RBAC `shared/rbac.ts` | **`10 Roles × 18 Permissions`**, seluruh peran bertanda `isDraftGovernance: true` (`PENDING FORMAL SIGN-OFF`), tidak berubah | `VERIFIED` |
| Status live server `GET /api/auth/status` | `authMethod: "google_sso"`, `bootstrapRequired: true`, `initialAdminProvisioningConfigured: false`, `persistenceMode: "in-memory-local-adapter"`, `smtpDeliveryEnabled: false` | `VERIFIED` |
| Status live server `GET /api/system/health` | `status: "ok"`, `airportCode: "CGK"`, `serviceAvailable: true`, `sessionSecretConfigured: false`, `persistenceStatus: "in-memory-local-adapter"` | `VERIFIED` |
| Environment runtime (nama variabel saja) | Hanya `NODE_ENV` terdeteksi aktif; `INITIAL_ADMIN_UID`, `SESSION_SECRET`, `STRICT_SECRET_FAIL_FAST`, `ARFF_ADMIN_EMAIL`, `ARFF_ADMIN_PASSWORD`, `FIREBASE_PROJECT_ID`, `BREAK_GLASS_ENABLED` tidak terpasang | `VERIFIED` |

---

## 3. Rollback Completeness

**Status Git Repository:** `NO_GIT_REPO` (direktori `.git` tidak tersedia).  
**Lokasi Snapshot:** `docs/archive/pre-cr-auth-001-snapshot/` (**16 file `.bak`**).

### A. Berkas yang MEMILIKI Cadangan `.bak` (16 File)
1. `.env.example` → `.env.example.bak`
2. `firestore.rules` → `firestore.rules.bak`
3. `package.json` → `package.json.bak`
4. `server.ts` → `server.ts.bak`
5. `server/app.ts` → `server_app.ts.bak`
6. `server/firebase/admin.ts` → `server_firebase_admin.ts.bak`
7. `server/routes/authRoutes.ts` → `server_routes_authRoutes.ts.bak`
8. `server/routes/userRoutes.ts` → `server_routes_userRoutes.ts.bak`
9. `server/services/authService.ts` → `server_services_authService.ts.bak`
10. `server/services/userService.ts` → `server_services_userService.ts.bak`
11. `src/api/client.ts` → `src_api_client.ts.bak`
12. `src/context/AuthContext.tsx` → `src_context_AuthContext.tsx.bak`
13. `src/firebase/config.ts` → `src_firebase_config.ts.bak`
14. `src/firebase/dataService.ts` → `src_firebase_dataService.ts.bak`
15. `src/pages/LoginPage.tsx` → `src_pages_LoginPage.tsx.bak`
16. `src/pages/UserManagementPage.tsx` → `src_pages_UserManagementPage.tsx.bak`

### B. Berkas yang Dimodifikasi pada CR-AUTH-001 tetapi BELUM Memiliki Cadangan `.bak` (9 File)
| File | Kategori | Dampak Jika Rollback |
|---|---|---|
| `server/middleware/authenticate.ts` | Runtime | **Tinggi** — perubahan validasi `isValidRole` fail-closed ditambahkan tanpa salinan `.bak` |
| `tests/stage1.acceptance.test.ts` | Pengujian | Sedang — dimigrasikan dari password login ke SSO verifier tanpa `.bak` |
| `tests/stage2.acceptance.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO verifier tanpa `.bak` |
| `tests/remediation.security.test.ts` | Pengujian | Sedang — dimigrasikan dari `BOOTSTRAPPED_ADMIN_EMAIL` ke `INITIAL_ADMIN_UID` tanpa `.bak` |
| `tests/waveA.security.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO-only & `INITIAL_ADMIN_UID` tanpa `.bak` |
| `tests/cr001.acceptance.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO verifier tanpa `.bak` |
| `tests/cr002a.alignment.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO verifier tanpa `.bak` |
| `tests/cr002b.taxonomy.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO verifier tanpa `.bak` |
| `tests/cr002c.lifecycle.test.ts` | Pengujian | Sedang — dimigrasikan ke SSO verifier tanpa `.bak` |

**Berkas Baru pada `CR-AUTH-001` (rollback = hapus):** `tests/helpers/testSsoVerifier.ts`, `tests/crAuth001.sso.test.ts`, `CR_AUTH_001_IMPLEMENTATION_REPORT.md`.

**Penilaian Rekonsiliasi Rollback:** **`PARTIALLY VERIFIED`**. Untuk rollback bersih ke Post `CR-002C`, perlu penyesuaian manual tambahan pada `server/middleware/authenticate.ts` dan 8 file pengujian karena belum ada cadangan `.bak` untuk 9 berkas tersebut.

---

## 4. Google SSO Readiness

Pemisahan hasil pemeriksaan secara tegas: **Pemeriksaan Statis**, **Pengujian Otomatis (Mock)**, dan **Pengujian Aktual (Live Cloud/Browser)**.

| Komponen | Pemeriksaan Statis | Uji Otomatis (Mock) | Uji Aktual (Live) | Status Akhir |
|---|---|---|---|---|
| Konfigurasi Firebase Client (`firebase-applet-config.json` & `src/firebase/config.ts`) | `projectId: gen-lang-client-0975147263`, `authDomain: gen-lang-client-0975147263.firebaseapp.com`, `firestoreDatabaseId: ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`, `oAuthClientId` terpasang, `googleProvider.setCustomParameters({ prompt: 'select_account' })` | N/A | **`NOT TESTED`** | `PARTIALLY VERIFIED` |
| Google Sign-In Provider di Firebase Console | Menggunakan `GoogleAuthProvider` + `signInWithPopup` | N/A | **`BLOCKED`** (tidak ada akses baca/ubah Firebase Console pada tahap ini) | `BLOCKED` |
| Authorized Domains di Firebase Console | Domain preview teridentifikasi: `ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` dan `ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` | N/A | **`NOT TESTED`** (wajib dipastikan terdaftar di Firebase Console → Authentication → Settings → Authorized domains) | `NOT TESTED` |
| Google Authentication Popup (`signInWithPopup`) | Terimplementasi dengan lock ganda (`submitLockRef`), indikator loading, dan mapping error popup diblokir / ditutup pengguna | N/A | **`NOT TESTED`** (browser riil belum diuji) | `NOT TESTED` |
| Backend Session Exchange (`POST /api/auth/firebase-session`) | CSRF guard (`Origin` / `X-Requested-With`), `verifyFirebaseIdToken()`, 7 gate validasi fail-closed, cookie `HttpOnly; SameSite=None; Partitioned; Secure` | **`VERIFIED`** (`SSO-001`–`SSO-008`, `G2-REV-04`, `AUTH-001..010`) | **`NOT TESTED`** (menunggu ID token Google riil) | `PARTIALLY VERIFIED` |
| Session Persistence (`GET /api/auth/me` & refresh) | Cookie `arff_session` diperiksa di server; jika `in-memory-local-adapter`, sesi hilang saat restart server | **`VERIFIED`** (`AUTH-T10`, `DB-001..010` dengan FakeFirestoreDb) | **`NOT TESTED`** | `PARTIALLY VERIFIED` |
| Logout Functionality (`POST /api/auth/logout` + `signOut(auth)`) | Mencabut sesi di server (`Max-Age=0`), membersihkan cookie dan sesi Firebase client, tersedia di Sidebar & Menu Akun | **`VERIFIED`** (`SSO-011`, `AUTH-T06`, `AUTH-T10`) | **`NOT TESTED`** | `PARTIALLY VERIFIED` |
| Authentication Error Handling | Mapping pesan Bahasa Indonesia ramah pengguna untuk semua kode error auth & jaringan | **`VERIFIED`** (`SSO-002`–`SSO-008`, `CR001-04`) | **`NOT TESTED`** | `PARTIALLY VERIFIED` |
| Session Expiration Handling | `unauthorizedHandler` pada `401` otomatis memanggil `signOut(auth)`, membersihkan state, dan menampilkan toast *"Sesi Anda telah berakhir. Silakan masuk kembali."* | **`VERIFIED`** (`AUTH-005`, `AUTH-T07`) | **`NOT TESTED`** | `PARTIALLY VERIFIED` |
| Token Revocation Check (`checkRevoked: true`) | Belum aktif pada `server/firebase/admin.ts` (`verifyIdToken(idToken)`) karena memerlukan IAM `roles/firebaseauth.viewer` | N/A | **`BLOCKED`** | `BLOCKED` |

*Catatan tambahan:* Pada `AuthContext.tsx` baris 198–203 (`onAuthStateChanged`), kegagalan penukaran sesi saat refresh/auto-restore membersihkan sesi secara fail-closed tanpa menampilkan pesan error ke pengguna (berbeda dengan `loginWithGoogle()` yang menampilkan pesan di kotak alert). Tidak membahayakan keamanan, namun dicatat sebagai peluang penyempurnaan UX.

---

## 5. Administrator Provisioning Readiness

### Temuan Kritis Hasil Audit Kode Aktual

| Temuan | Bukti pada Kode | Dampak | Status |
|---|---|---|---|
| **Deadlock UI untuk Admin Pertama** | `AuthContext.tsx` mengekspor `bootstrap()`, tetapi hasil pencarian seluruh `src/` membuktikan **hanya `AuthContext.tsx` dan `api/client.ts` yang mereferensikan `bootstrap`** (`LoginPage.tsx` dan `App.tsx` **tidak memanggilnya**). | Project Owner **TIDAK DAPAT** menyelesaikan bootstrap dari tombol **"Masuk dengan Google"** di `LoginPage.tsx`. Percobaan pertama akan memicu `POST /api/auth/firebase-session` → **`403 NOT_ALLOWLISTED`** → auto `signOut(auth)`. | **`BLOCKED`** |
| **`INITIAL_ADMIN_UID` Belum Terpasang** | Hasil live `GET /api/auth/status`: `"initialAdminProvisioningConfigured": false` | Bahkan jika `POST /api/auth/bootstrap` dipanggil langsung, backend akan menolak dengan `403 BOOTSTRAP_FORBIDDEN`. | **`BLOCKED`** |
| **Firestore Server-Side IAM Belum Aktif** | Hasil live `GET /api/system/health`: `"persistenceStatus": "in-memory-local-adapter"`. `stage2FirestoreSync.fetchUserProfile()` mengembalikan `null` bila `!this.active \|\| !this.db`. | *Pre-seed* manual `/users/{uid}` dan `/admins/{uid}` di Firebase Console **tidak akan terbaca oleh backend Express** selama server berjalan di mode `in-memory-local-adapter`. | **`BLOCKED`** |
| **Tidak Ada Tampilan UID Sebelum Ditolak** | `AuthContext.tsx` langsung memanggil `signOut(auth)` ketika backend menolak sesi. | Project Owner tidak dapat melihat Firebase UID sendiri melalui antarmuka ARFF CORE; UID harus dilihat melalui Firebase Console → Authentication → Users. | **`PARTIALLY VERIFIED`** |

### Prosedur Resmi 8 Langkah (Berdasarkan Arsitektur & Kondisi Kode Aktual)

> **Peringatan:** Langkah 3–6 **memerlukan** salah satu dari dua prasyarat terlebih dahulu (disetujui PO pada CR perbaikan ringan atau `CR-AUTH-002`):
> (a) menyambungkan alur `bootstrap()` secara terkontrol pada `LoginPage.tsx` ketika `bootstrapRequired && initialAdminProvisioningConfigured`, **atau**
> (b) menjalankan pemanggilan `POST /api/auth/bootstrap` terotorisasi dengan `idToken` Firebase riil setelah `INITIAL_ADMIN_UID` ditetapkan.

1. **Google Sign-In Pertama:** Project Owner membuka URL preview dan menekan **"Masuk dengan Google"** sekali menggunakan akun Google resmi. *(Catatan aktual: setelah otentikasi Google berhasil di Firebase Auth, ARFF CORE saat ini akan menolak masuk dengan pesan belum memiliki akses karena belum terdaftar — ini perilaku fail-closed yang disengaja, tetapi identitas akun Google tetap tercatat di Firebase Authentication.)*
2. **Menemukan Firebase UID Sendiri:** Buka **Firebase Console** → pilih project `gen-lang-client-0975147263` → **Authentication** → tab **Users** → cari email Google Project Owner → salin nilai kolom **User UID** (string alfanumerik, bukan alamat email).
3. **Menetapkan `INITIAL_ADMIN_UID`:** Administrator lingkungan / operator server menetapkan environment variable server-side:
   `INITIAL_ADMIN_UID=<FIREBASE_UID_PROJECT_OWNER>`
   lalu restart server non-production. Verifikasi melalui `GET /api/auth/status` harus menampilkan `"initialAdminProvisioningConfigured": true` dan `"bootstrapRequired": true`.
4. **Melakukan Provisioning Resmi (One-Time Controlled Bootstrap):**
   - *Via API (yang tersedia saat ini tanpa ubah kode):* Kirim `POST /api/auth/bootstrap` dengan header `Authorization: Bearer <FIREBASE_ID_TOKEN>`, `X-Requested-With: ARFF-GOMS-Web`, dan body `{ "displayName": "<Nama Lengkap>", "position": "System Administrator" }`.
   - *Via UI (rekomendasi CR berikutnya):* Setelah tombol/alur bootstrap terkontrol diaktifkan saat `bootstrapRequired && initialAdminProvisioningConfigured`, Project Owner cukup menekan **"Masuk dengan Google"** pada `LoginPage.tsx`.
5. **Memastikan Provisioning Berhasil:**
   - Respons `POST /api/auth/bootstrap` mengembalikan **HTTP `201`** dengan cookie `HttpOnly` (`arff_session`) tanpa mengekspos token mentah.
   - `GET /api/auth/status` berubah menjadi `"bootstrapRequired": false`.
   - Tercatat event audit `auth.bootstrap` (`result: "SUCCESS"`, `provider: "firebase-controlled-uid-bootstrap"`).
   - *Catatan persistensi:* Jika server masih berjalan dalam mode `in-memory-local-adapter`, kunci `system_bootstrap/CGK` dan profil admin hanya bertahan selama proses server berjalan. Untuk persistensi permanen, IAM `roles/datastore.user` wajib aktif terlebih dahulu.
6. **Memastikan Role `system_administrator`:**
   - Panggil `GET /api/auth/me` (atau buka halaman **Profil Saya** setelah login) dan pastikan `user.role === "system_administrator"`, `user.roleName === "Administrator Sistem"`, `user.airportScope === ["CGK"]`, `user.allowlisted === true`, dan `user.accountStatus === "active"`.
   - Menu **Manajemen Pengguna**, **Audit Trail**, dan **Pengaturan Sistem** harus tampil di sidebar.
7. **Menghapus Konfigurasi Bootstrap Setelah Admin Ditetapkan:**
   - Hapus `INITIAL_ADMIN_UID` dari environment server dan restart server.
   - Pastikan `GET /api/auth/status` menampilkan `"initialAdminProvisioningConfigured": false` dan `"bootstrapRequired": false`.
   - Setiap percobaan ulang ke `POST /api/auth/bootstrap` wajib ditolak **`409 BOOTSTRAP_LOCKED`** (bila kunci permanen di Firestore aktif).
8. **Prosedur Pemulihan Akses Administrator:**
   - **Kasus A — Admin masih punya akses lain (`system_administrator` kedua):** Administrator kedua memulihkan status `active` / `allowlisted: true` dan UID pada menu **Manajemen Pengguna**.
   - **Kasus B — Hanya ada 1 admin & terkunci/terhapus di Firestore:** Dilakukan *out-of-band* oleh pemilik project GCP/Firebase Console yang berwenang dengan memperbarui dokumen `/users/{uid}` (`accountStatus: "active"`, `allowlisted: true`, `role: "system_administrator"`, `airportScope: ["CGK"]`) dan `/admins/{uid}` sesuai skema `firestore.rules`. Tidak ada *backdoor* password lokal maupun *auto-reprovisioning* di aplikasi.
   - **Kasus C — Kompromi akun Google admin:** Segera nonaktifkan akun di Google Workspace / Firebase Auth (`Disabled`), set `accountStatus: "suspended"` & `allowlisted: false` di `/users/{uid}`, hapus `/admins/{uid}`, dan catat insiden pada audit.

---

## 6. Login Page Visual Assessment

Fasilitas browser headless (Chromium/Playwright) **tidak tersedia** pada container ini, sehingga **screenshot aktual tidak dapat dihasilkan** dan pengujian visual lintas viewport dilaporkan sebagai **`NOT TESTED`**. Berikut hasil pemeriksaan **kode statis (`LoginPage.tsx`, `ARFFLogo.tsx`, `index.html`, `dist/`)**:

| Kriteria | Hasil Pemeriksaan Statis | Uji Visual Aktual | Status |
|---|---|---|---|
| Logo resmi ARFF proporsional | `ARFFLogo` menggunakan `/assets/branding/arff-transparent.webp` (+ fallback PNG), `h-24 sm:h-28 w-auto object-contain`, file ada di `dist/assets/branding/` | `NOT TESTED` | `PARTIALLY VERIFIED` |
| Identitas ARFF CORE terbaca jelas | `<h1>` `ARFF CORE` (`font-display text-3xl font-extrabold text-[#0B1F3A]` + aksen `#008B8B`), subjudul `Aircraft Rescue and Fire Fighting` & `Soekarno-Hatta International Airport` | `NOT TESTED` | `PARTIALLY VERIFIED` |
| Background Fire Station tetap profesional | Gambar `arff_cgk_station_hero_1797937528603.jpg` terverifikasi ada di `dist/src/assets/images/` (789 KB), overlay Midnight Navy gradient `from-[#0B1F3A]/95 via-[#0B1F3A]/60 to-[#0B1F3A]/45`, fallback warna solid `#0B1F3A` bila gambar gagal dimuat | `NOT TESTED` | `PARTIALLY VERIFIED` |
| Tombol *"Masuk dengan Google"* mudah ditemukan | Satu tombol utama `min-h-[48px] w-full`, ikon Google SVG standar, fokus kontras jelas (`focus-visible:outline-[#0B1F3A]`) | `NOT TESTED` | `PARTIALLY VERIFIED` |
| Tidak terdapat formulir password lokal | Terverifikasi 0 `<input>`, 0 form username/password, 0 tautan lupa password, 0 divider *"atau"* | `VERIFIED` (statis) | `VERIFIED` |
| Loading indicator berfungsi | Menampilkan spinner `Loader2 animate-spin` + teks *"Memverifikasi akun Google..."*, `disabled={busy}`, `aria-busy={busy}`, double-submit lock `submitLockRef` | `NOT TESTED` (interaktif) | `PARTIALLY VERIFIED` |
| Pesan kesalahan mudah dipahami | Box alert `role="alert" aria-live="assertive"` dengan teks Bahasa Indonesia ramah pengguna (tanpa kode teknis mentah) | `NOT TESTED` (interaktif) | `PARTIALLY VERIFIED` |
| Tidak ada horizontal overflow / teks terpotong | Container memakai `grid-cols-1`, `px-6`, `max-w-sm`, teks membungkus wajar tanpa `whitespace-nowrap` yang mengunci lebar | `NOT TESTED` | `PARTIALLY VERIFIED` |

---

## 7. Mobile Responsiveness

| Viewport | Analisis Layout Statis (`LoginPage.tsx`) | Screenshot Aktual | Status |
|---|---|---|---|
| **320 px** | Panel gambar tersembunyi (`hidden lg:block`), form 1 kolom penuh dengan `px-6` (area efektif `272 px`); tombol `w-full min-h-[48px]`, logo `h-24` (`96 px` tinggi, aman di `272 px`). Periksa apakah `ARFF CORE` `text-3xl` tetap 1 baris di UAT manual. | Tidak tersedia | **`NOT TESTED`** |
| **375 px** | Area efektif `327 px`; proporsional, ruang sentuh tombol ≥48 px. | Tidak tersedia | **`NOT TESTED`** |
| **390 px** | Area efektif `342 px`; sangat nyaman untuk smartphone standar. | Tidak tersedia | **`NOT TESTED`** |
| **768 px** | Masih 1 kolom bersih (`lg:grid-cols-12` aktif pada ≥1024 px); `sm:px-12`, logo `sm:h-28`, terpusat vertikal dan horizontal. | Tidak tersedia | **`NOT TESTED`** |
| **1366 px** | Split-screen 50/50 (`lg:col-span-6` / `lg:col-span-6`); hero Fire Station terlihat penuh di kiri, panel SSO di kanan. | Tidak tersedia | **`NOT TESTED`** |
| **1920 px** | Split-screen proporsional `xl:col-span-7` (hero) / `xl:col-span-5` (panel SSO); form tetap dibatasi `max-w-sm` agar tidak terlalu lebar. | Tidak tersedia | **`NOT TESTED`** |

---

## 8. User Experience Assessment

| Aspek | Penilaian | Status |
|---|---|---|
| Konsistensi Bahasa Indonesia | Seluruh tombol, navigasi, pesan error, loading, toast, dan notifikasi memakai Bahasa Indonesia formal yang jelas. Subjudul *"Aircraft Rescue and Fire Fighting"* dan *"Soekarno-Hatta International Airport"* menggunakan istilah resmi korporat/penerbangan (konsisten dengan baseline sebelumnya). | `VERIFIED` |
| Kejelasan tombol dan navigasi | `AppShell.tsx` mengelompokkan menu secara rapi (Menu Utama, Regulasi & Pengetahuan, Operasional & Perencanaan, Manajemen Sistem) dengan label deskriptif dan pembatasan RBAC. | `VERIFIED` |
| Informasi status login | Header menampilkan inisial, nama, jabatan/role, cakupan bandara (`CGK`), serta waktu WIB aktual (`tabular-nums`). | `VERIFIED` |
| Kejelasan alasan akses ditolak | Pesan penolakan jelas, tidak menampilkan stack trace/kode teknis, dan mengarahkan pengguna menghubungi administrator. *Catatan minor:* saat refresh halaman (`onAuthStateChanged`) gagal menukar sesi backend, pengguna dikembalikan ke layar login tanpa banner alasan. | `PARTIALLY VERIFIED` |
| Petunjuk menghubungi administrator | Tercantum eksplisit pada pesan error `MSG_NO_ACCESS` & `MSG_ACCOUNT_DISABLED` serta catatan kaki layar login. | `VERIFIED` |
| Tampilan saat koneksi bermasalah | Error jaringan dipetakan ke *"Koneksi internet terganggu. Silakan coba kembali."* dan notifikasi sistem menyediakan tombol *"Coba kembali"*. | `PARTIALLY VERIFIED` |
| Kemudahan logout | Tombol **Keluar** tersedia di **dua lokasi yang mudah ditemukan**: bagian bawah sidebar (desktop & drawer mobile) serta dropdown akun di kanan atas. | `VERIFIED` |
| Konsistensi identitas visual | Palet korporat Midnight Navy (`#0B1F3A`), Corporate Blue (`#164E78`), dan Turquoise (`#008B8B`/`#00C8C8`) konsisten di seluruh `LoginPage`, `AppRouter`, `AppShell`, dan `index.css`. | `VERIFIED` |

---

## 9. Manual UAT Checklist (Project Owner)

**URL Preview Non-Production:**
- Dev URL: `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`
- Shared URL: `https://ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`

> *Catatan sebelum memulai UAT-004 s.d. UAT-010:* Selesaikan prasyarat pada Bagian 11 (Domain Authorized di Firebase Console, perbaikan alur UI bootstrap / provisioning awal, dan `INITIAL_ADMIN_UID`).

| ID | Skenario | Langkah Pengujian | Hasil yang Diharapkan | Status |
|---|---|---|---|---|
| **UAT-001** | Membuka halaman login | Buka URL preview di browser | Logo ARFF resmi, judul `ARFF CORE`, satu tombol **Masuk dengan Google**, tanpa formulir password lokal | `NOT TESTED` |
| **UAT-002** | Menekan Masuk dengan Google | Klik tombol **Masuk dengan Google** | Tombol menampilkan indikator loading *"Memverifikasi akun Google..."* dan popup Google muncul | `NOT TESTED` |
| **UAT-003** | Memilih akun Google | Pilih akun Google pada popup | Popup menutup tanpa error popup terblokir; bila dibatalkan muncul pesan Bahasa Indonesia yang jelas | `NOT TESTED` |
| **UAT-004** | Verifikasi akun terdaftar | Coba login dengan akun Google yang **belum** terdaftar | Akses ditolak dengan pesan *"Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator."* dan sesi tidak terbuka | `NOT TESTED` |
| **UAT-005** | Login administrator | Setelah provisioning awal selesai, login dengan akun Google administrator | Berhasil masuk tanpa password lokal | `NOT TESTED` |
| **UAT-006** | Membuka dashboard | Pastikan halaman **Dasbor Utama** termuat | Header Midnight Navy, jam WIB, dan panel dasbor tampil rapi | `NOT TESTED` |
| **UAT-007** | Memeriksa menu sesuai role | Periksa sidebar sebagai `system_administrator` (dan role lain bila tersedia) | Menu Manajemen Pengguna, Audit Trail, dan Pengaturan Sistem tampil untuk admin dan disembunyikan untuk role tanpa izin | `NOT TESTED` |
| **UAT-008** | Refresh halaman | Tekan F5 / muat ulang browser | Sesi cookie `HttpOnly` bertahan dan tetap berada di dalam aplikasi *(Catatan: mode `in-memory` hanya bertahan selama server tidak restart)* | `NOT TESTED` |
| **UAT-009** | Logout | Klik **Keluar** di sidebar atau menu akun | Kembali ke halaman login dan sesi server/Firebase dibersihkan | `NOT TESTED` |
| **UAT-010** | Login kembali | Tekan **Masuk dengan Google** kembali | Pemilihan akun Google muncul (`prompt: select_account`) dan berhasil masuk kembali | `NOT TESTED` |
| **UAT-011** | Tampilan smartphone | Buka pada ukuran `320 px`, `375 px`, `390 px` | Tidak ada scroll horizontal, teks tidak terpotong, tombol ≥48 px nyaman ditekan, drawer menu mobile berfungsi | `NOT TESTED` |
| **UAT-012** | Tampilan desktop | Buka pada ukuran `768 px`, `1366 px`, `1920 px` | Split-screen hero Fire Station proporsional pada desktop (≥1024 px), kontras tajam, identitas ARFF CORE jelas | `NOT TESTED` |

---

## 10. Outstanding Issues

| ID | Temuan | Prioritas | Status |
|---|---|---|---|
| **`BOOT-UI-01`** | `LoginPage.tsx` tidak memanggil `bootstrap()` saat `bootstrapRequired && initialAdminProvisioningConfigured` — menyebabkan deadlock login pertama dari UI | **Tinggi (Blocker)** | `BLOCKED` |
| **`PERSIST-01`** | Server live berjalan pada `in-memory-local-adapter` (IAM `roles/datastore.user` belum aktif) dan `SESSION_SECRET` belum diset | **Tinggi (Blocker)** | `BLOCKED` |
| **`RBK-01`** | 9 file yang diubah pada `CR-AUTH-001` (`server/middleware/authenticate.ts` + 8 file `tests/*.test.ts`) belum memiliki cadangan `.bak` dan tidak ada `.git` (`NO_GIT_REPO`) | Sedang | `PARTIALLY VERIFIED` |
| **`RULES-01`** | `firestore.rules` lokal telah menghapus email admin hardcoded tetapi belum diselaraskan penuh & belum dipublikasikan ke cloud | Tinggi | `PENDING APPROVAL` |
| **`IAM-01`** | `checkRevoked: true` pada `verifyIdToken` belum diaktifkan (menunggu `roles/firebaseauth.viewer`) | Sedang | `BLOCKED` |
| **`DOM-01`** | Daftar *Authorized Domains* di Firebase Console belum diverifikasi terhadap dua URL preview Run.app | Sedang | `NOT TESTED` |
| **`VIS-01`** | Pengujian visual 6 viewport dan Google OAuth popup riil di browser belum dijalankan | Sedang | `NOT TESTED` |
| **`UX-01`** | Kegagalan auto-restore sesi di `onAuthStateChanged` tidak menampilkan banner pesan ke pengguna | Rendah | `PARTIALLY VERIFIED` |
| **`CLEAN-01`** | File legacy `server/security/password.ts` masih ada meski tidak diimpor | Rendah | `PARTIALLY VERIFIED` |

---

## 11. Required Project Owner Actions

1. **Verifikasi Firebase Console (tanpa ubah billing/IAM):**
   - Pastikan provider **Google** aktif pada *Authentication → Sign-in method*.
   - Pastikan kedua domain preview (`ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app` dan `ais-pre-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`) terdaftar pada *Authentication → Settings → Authorized domains*.
2. **Keputusan untuk `BOOT-UI-01` (Deadlock Provisioning Pertama):** Setujui apakah akan diberikan izin **patch kecil terkontrol** untuk menghubungkan alur `bootstrap()` pada `LoginPage.tsx` saat `bootstrapRequired && initialAdminProvisioningConfigured` (atau apakah provisioning awal dilakukan lewat API `POST /api/auth/bootstrap`).
3. **Pelaksanaan UAT Visual & Smartphone Manual (`UAT-001`–`UAT-004`, `UAT-011`, `UAT-012`):** Dapat langsung dijalankan di URL preview sekarang juga, termasuk untuk mencatat Firebase UID milik Project Owner dari Firebase Console.
4. **Persetujuan Formal:**
   - Keputusan penerimaan `CR-AUTH-001` & `VERIFY-AUTH-001`.
   - Formal sign-off matriks **RBAC `10 Roles × 18 Permissions`**.
   - Otorisasi untuk memulai **`CR-AUTH-002`**.

---

## 12. Recommended Next Change Request

1. **Perbaikan Kecil Terfokus (bila ingin self-service bootstrap dari UI sebelum `CR-AUTH-002`):**
   **`CR-AUTH-001B` — Controlled First-Admin Bootstrap Wiring & Incomplete Snapshot Reconciliation** (menghubungkan `bootstrap()` secara aman di `LoginPage.tsx` ketika `bootstrapRequired && initialAdminProvisioningConfigured`, serta menampilkan banner pesan ketika `onAuthStateChanged` gagal).
2. **Tahap Utama Berikutnya:**
   **`CR-AUTH-002` — Firestore & Storage Security Rules Alignment, IAM Persistence / Revocation Readiness & Legacy Auth Cleanup** (NON-PRODUCTION; menunggu otorisasi eksplisit Project Owner).

---

---

## Addendum — Perbaikan `CR-AUTH-001B` (Selesai di Non-Production)

Atas persetujuan Project Owner (*"Perbaiki"*), dua temuan kode dari laporan ini telah diperbaiki secara terbatas tanpa mengubah RBAC `10 × 18`, Security Rules, IAM, maupun billing:

1. **`BOOT-UI-01` — `IMPLEMENTED` / `VERIFIED` (otomatis & statis):** `src/context/AuthContext.tsx` kini otomatis mencoba `api.auth.bootstrap()` **hanya** apabila `POST /api/auth/firebase-session` menolak dengan `NOT_ALLOWLISTED` **dan** status server terbaru melaporkan `bootstrapRequired === true && initialAdminProvisioningConfigured === true`. Validasi `decoded.uid === INITIAL_ADMIN_UID`, `email_verified === true`, dan kunci atomik `system_bootstrap/CGK` tetap ditegakkan penuh di server.
2. **`UX-01` — `IMPLEMENTED` / `VERIFIED` (statis):** Kegagalan *auto-restore* sesi pada `onAuthStateChanged` kini menyimpan pesan ramah berbahasa Indonesia ke `backendSessionError` dan menampilkannya pada kotak alert `src/pages/LoginPage.tsx`.
3. **Cadangan Rollback `CR-AUTH-001B`:** Snapshot pra-perubahan disimpan di `docs/archive/pre-cr-auth-001b-snapshot/` (`src_context_AuthContext.tsx.bak`, `src_pages_LoginPage.tsx.bak`, `tests_crAuth001.sso.test.ts.bak`).
4. **Pengujian & Build:** Ditambahkan `SSO-016` dan `SSO-017` pada `tests/crAuth001.sso.test.ts`. Hasil akhir: **`141 / 141 PASS`** (`0 fail`, `0 skipped`, `21.86s`), `tsc --noEmit` **0 error**, `vite build` **PASS**.
5. **Yang Tetap Memerlukan Tindakan di Luar Kode (`BLOCKED` / `NOT TESTED`):**
   - `PERSIST-01`: Penetapan `INITIAL_ADMIN_UID`, `SESSION_SECRET`, dan aktivasi IAM `roles/datastore.user` untuk persistensi Firestore server-side.
   - `DOM-01`: Verifikasi provider Google & Authorized Domains di Firebase Console.
   - `VIS-01`: UAT manual & pengujian visual lintas viewport di browser.
   - `RBK-01`: Kekurangan snapshot historis `CR-AUTH-001` (9 file pra-`CR-AUTH-001`) tetap tercatat karena tidak ada `.git` (`NO_GIT_REPO`).
   - `RULES-01` / `IAM-01` / `CLEAN-01`: Tetap dijadwalkan ke `CR-AUTH-002`.

*Seluruh status pada laporan ini mencerminkan hasil verifikasi aktual per `2026-12-25`. Tidak ada klaim keberhasilan Google SSO live maupun deployment produksi.*
