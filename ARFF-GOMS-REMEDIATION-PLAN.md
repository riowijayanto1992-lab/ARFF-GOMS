# RENCANA REMEDIASI P0/P1 (FASE 0 — BASELINE & CHANGE CONTROL)
## ARFF-GOMS CGK — Pasca Tahap 2

- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Tanggal Dokumen:** 23 Desember 2026
- **Status Dokumen:** **MENUNGGU PERSETUJUAN PROJECT OWNER (GATE 0)**
- **Perubahan Source Code pada Fase 0:** **0 baris** (hanya pembacaan, pemetaan bukti, dan penyusunan rencana ini).

> **Acuan Utama (4 Dokumen Audit Akhir):**
> 1. `ARFF-GOMS-POST-STAGE-2-INTEGRATION-AUDIT.md`
> 2. `ARFF-GOMS-POST-STAGE-2-RTM.md`
> 3. `ARFF-GOMS-INTEGRATION-ARCHITECTURE.md`
> 4. `ARFF-GOMS-OPERATIONAL-READINESS.md`

---

## 1. Perbedaan antara Ringkasan Master Prompt, Dokumen Audit, dan Kondisi Aktual Repositori

Sebelum eksekusi Fase 1–5 dimulai, Project Owner dimohon meninjau dan memutuskan tujuh perbedaan berikut yang terverifikasi langsung pada repositori per 23 Desember 2026:

| No | Area | Tertulis di Dokumen Audit / Prompt | Kondisi Aktual Repositori Saat Ini | Keputusan yang Dibutuhkan di Gate 0 |
|---|---|---|---|---|
| 1 | Endpoint pertukaran sesi Firebase | `ARFF-GOMS-INTEGRATION-ARCHITECTURE.md:67` menulis `POST /api/auth/session` (`Authorization: Bearer <Firebase ID Token>`). | Repositori sudah memiliki `POST /api/auth/firebase-session` (`server/routes/authRoutes.ts:91-108`) yang menerima `{ idToken }` di JSON body. | Tetap gunakan `/api/auth/firebase-session` (dengan opsi header Bearer Firebase ID Token) atau tambah alias `/api/auth/session`? |
| 2 | Token mentah di JSON body `/login` & `/bootstrap` | `INC4-001` mewajibkan penghapusan raw session token dari JSON body dan penutupan jalur `Authorization: Bearer` yang melewati cek CSRF cookie. | `AuthContext.tsx` sudah berhenti menyimpan token di JS, namun server masih mengembalikan `token` di JSON body dan menerima `Bearer` karena `tests/stage1.acceptance.test.ts` & `tests/stage2.acceptance.test.ts` masih membaca `res.json.token`. | Izinkan migrasi seluruh 59 tes ke *cookie jar* (`Set-Cookie` + `X-Requested-With: ARFF-GOMS-Web`) sehingga raw token dapat dihapus penuh dari JSON body & jalur `Bearer` dapat dinonaktifkan di produksi? |
| 3 | Status & model keamanan `/api/auth/bootstrap` | Audit melaporkan `bootstrapRequired: true` (`INC1-001`); Fase 2 meminta identitas bootstrap **wajib** berasal dari Firebase ID Token terverifikasi. | Probe live `GET /api/auth/status` menunjukkan `bootstrapRequired: false`, `envAdminConfigured: false` (karena admin tersimpan di memori sementara dan akan **kembali `true` setelah restart**). Endpoint `POST /api/auth/bootstrap` masih menerima `email` & `password` dari body tanpa Firebase ID Token. | Tetapkan apakah `/api/auth/bootstrap` diwajibkan memverifikasi Firebase ID Token (khusus owner `riowijayanto1992@gmail.com`) atau dinonaktifkan penuh bila `ARFF_ADMIN_PASSWORD` / Firebase Auth digunakan. |
| 4 | Celah baru pada `isRestricted` & **data agregat** | `INC3-001` menyebut `GET /api/regulatory/analyses` & `/:analysisId`. Master Prompt menambahkan pemeriksaan **data agregat** secara eksplisit. | Pemeriksaan aktual menemukan **4 titik tambahan belum tertutup**: (a) `getDashboardStats()` (`knowledgeService.ts:99-158`) menghitung dokumen/job/chunk terbatas untuk semua user; (b) `processDocument()` (`knowledgeService.ts:183-203`) tidak mengecek `isRestricted`; (c) `getById()` (`regulatoryService.ts:138-140`) & `addRelationship()` (`regulatoryService.ts:448`) tidak menyaring relasi ke dokumen terbatas; (d) `comparisonService.review()` (`comparisonService.ts:307`) tidak mengecek `isRestricted`. | Konfirmasi seluruh 4 titik tambahan ini masuk ke Fase 4 (direkomendasikan: **Ya**). |
| 5 | Sinkronisasi peran `storage.rules` | Audit (`INC5-001`) menyebut aturan terlalu longgar. | Draf `/storage.rules:42-50` sudah diperkeras sebagian (10 MB, regex, allowlist), **namun** mencantumkan 2 role fiktif (`arff_commander`, `document_controller`) dan melewatkan 3 role sah (`safety_risk_officer`, `evaluator`, `planning_budget_officer`) dibandingkan `shared/rbac.ts` & `firestore.rules:69-79`. | Setujui perbaikan draf lokal `/storage.rules` agar 100% selaras `shared/rbac.ts` (deployment manual Console tetap `BLOCKED`). |
| 6 | Persistensi Firestore `write-through` & `/sessions` | Fase 3 meminta persistensi seluruh entitas Tahap 2 **termasuk** penanganan kegagalan eksplisit (kegagalan tulis tidak dilaporkan sebagai sukses) dan pemulihan sesi. | `server/store/stage2FirestoreSync.ts` sudah memiliki adaptor *hydrate + write-through*, **tetapi**: (a) penulisan memakai `safeWrite()` (*fire-and-forget*, tidak di-*await*); (b) `store.sessions` belum dipersistensikan ke Firestore; (c) IAM `roles/datastore.user` belum aktif (`persistenceMode: "in-memory-local-adapter"`). | Setujui perubahan ke penulisan ter-*await* saat IAM aktif + persistensi koleksi `/sessions` (catatan: pemberian peran IAM di Google Cloud tetap dilakukan manual oleh Project Owner). |
| 7 | Entitas pasca-latihan (`INC2-003`) & P2 | `OPERATIONAL-READINESS.md` menempatkan AAR/temuan/evaluasi/rekomendasi latihan di P1. | Belum masuk dalam 4 fokus utama ringkasan prompt. | Konfirmasi apakah `INC2-003` tetap diantrekan setelah Fase 5 atau dimasukkan ke gelombang remediasi ini. |

---

## 2. Kondisi Baseline Aktual Sistem (Per 23 Desember 2026)

1. **Repository & Build Baseline:**
   - Stack: React 19 + TypeScript + Vite 8 + Express 4 + Firebase JS SDK 13 + `firebase-admin` (terpasang).
   - Hasil verifikasi terakhir (sebelum Fase 0): `vite build` lulus, `tsc --noEmit` lulus, `npx eslint firestore.rules` lulus, `bun audit` 0 kerentanan (497 paket), `npm test` **59/59 lulus**.
   - Catatan live server (`http://127.0.0.1:3000`):
     - `GET /api/system/health` → `200 OK` (`{"status":"ok","airportCode":"CGK","stage":"stage-1"}`).
     - `GET /api/auth/status` → `200 OK` (`bootstrapRequired: false`, `envAdminConfigured: false`, `persistenceMode: "in-memory-local-adapter"`, `smtpDeliveryEnabled: false`).
     - `POST /api/auth/firebase-session` (token tidak valid) → `401 INVALID_FIREBASE_TOKEN`.
     - `GET /api/system/persistence-status` (tanpa sesi) → `401 UNAUTHENTICATED`.
2. **Matriks RBAC (`shared/rbac.ts`):**
   - 10 peran (`system_administrator`, `department_head`, `arff_supervisor`, `operational_officer`, `safety_risk_officer`, `exercise_controller`, `evaluator`, `planning_budget_officer`, `auditor`, `management_viewer`).
   - 15 izin baseline Tahap 1 + 3 izin Modul Latihan Darurat (`exercises.read`, `exercises.manage`, `exercises.attendance`).
   - Status terhadap baseline dokumen: **0 drift — TIDAK AKAN DIUBAH.**
3. **Firebase Authentication & Sesi Backend:**
   - Client menggunakan Google Sign-In (`signInWithPopup`) dan memanggil `POST /api/auth/firebase-session` di `AuthContext.tsx:83,120`.
   - **Celah kritis yang masih terbuka:** `src/pages/KnowledgePlatformPage.tsx:191-228` masih mengunci akses dengan `if (sessionMode === 'firebase')` sehingga pengguna SSO Google tetap diblokir dari 7 tab Regulasi & Pustaka!
   - `server/security/tokens.ts` masih menyimpan sesi di `MemoryStore` (RAM) sehingga sesi hilang saat restart.
   - `server/security/cookies.ts:69-72` memeriksa `X-Requested-With === 'ARFF-GOMS-Web'` **atau** `Origin`, namun belum memvalidasi konsistensi `Origin` ketika `Sec-Fetch-Site: cross-site`.
   - `server/routes/authRoutes.ts:70-86` masih mengembalikan raw `token` di JSON body dan `server/middleware/authenticate.ts:17-25` masih menerima `Authorization: Bearer`.
4. **Koleksi Firestore & Rules:**
   - Proyek: `gen-lang-client-0975147263`, Database ID: `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`, Bucket: `gen-lang-client-0975147263.firebasestorage.app`.
   - `firestore.rules` (sudah diperketat & di-deploy pada gelombang awal): menutup `INC1-002` (syarat `deletion_requested`), `INC2-001` (delta ±1 untuk agregat kehadiran), `INC2-002` (transisi status latihan valid). Koleksi Tahap 2 tertutup (*default-deny*) bagi akses langsung browser dan didokumentasikan di `firebase-blueprint.json`.
   - Akses IAM server-side (`roles/datastore.user` untuk `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`) **belum aktif** sehingga `persistenceMode` masih `"in-memory-local-adapter"`.
   - `/storage.rules` masih berstatus draf **`BLOCKED`** dan memiliki ketidaksesuaian daftar role.
5. **Pengujian Otomatis Saat Ini:**
   - 51 skenario Tahap 1 (`tests/stage1.acceptance.test.ts`) + 8 suite Latihan Darurat & Tahap 2 (`tests/stage2.acceptance.test.ts`) = **59/59 lulus**.
   - Belum ada suite terdedikasi untuk `AUTH-001..010` (SSO Firebase exchange), `BOOT-001..008`, `DB-001..010` (restart/retry/failure), dan `ACL-001..010` (kebocoran agregat & `isRestricted` di `processDocument`/`review`/`relationships`).
6. **Empat Komponen Eksternal (`BLOCKED` — Tidak Diaktifkan Tanpa Persetujuan Terpisah):**
   - AI Provider (`server/services/aiProvider.ts` → mode deterministik aman).
   - Malware Scanner (karantina aktif).
   - OCR Engine (status `OCR_REQUIRED` jujur + audit trail).
   - Firebase Storage Rules (draf lokal diperbaiki; publikasi Console manual `BLOCKED`).

---

## 3. Pemetaan Lengkap Temuan Audit P0/P1 terhadap Kondisi Kode Aktual

> Legenda Status Aktual:
> - **OPEN** — celah masih ada di kode aktual, wajib ditutup di Fase 1–4.
> - **PARTIAL** — sebagian sudah diperbaiki sebelumnya, masih perlu penyempurnaan/verifikasi penuh.
> - **FIXED (PRE-VERIFY)** — perbaikan sudah masuk kode pada putaran awal, wajib diverifikasi ulang dengan skenario uji Fase 5.
> - **BLOCKED** — menunggu izin IAM / aktivasi manual / persetujuan penyedia eksternal.

| ID Temuan | Prioritas | Sumber Audit | Status Aktual | Akar Masalah & Bukti File/Baris | Fase Remediasi | Test ID |
|---|---|---|---|---|---|---|
| **INC0-001 / INC3-003 / INC4-007** | **P0** | Audit §3.1, §3.4, §3.5 | **PARTIAL** | `POST /api/auth/firebase-session` sudah ada (`authRoutes.ts:91`), namun **`KnowledgePlatformPage.tsx:191-228` masih memblokir `sessionMode === 'firebase'`**, dan `AuthContext.tsx:83,120` menelan error `.catch(() => undefined)` sehingga kegagalan exchange sesi tidak terlihat pengguna. Format UID `usr_<uuid>` masih dipakai di login lokal (`authService.ts:90,141`). | Fase 1 | `AUTH-001..004`, `AUTH-009` |
| **INC4-001** | **P0** | Audit §3.5 | **PARTIAL** | Browser (`AuthContext.tsx`) tidak lagi menyimpan `inMemoryToken`, tetapi `authRoutes.ts:64,82` masih mengembalikan `token` di JSON body dan `authenticate.ts:17-25` masih menerima `Authorization: Bearer` (melewati CSRF check). | Fase 1 | `AUTH-005`, `AUTH-006`, `AUTH-010` |
| **INC4-002** | **P0** | Audit §3.5 | **PARTIAL** | `tokens.ts:9-11` sudah fail-fast di produksi jika `SESSION_SECRET < 16`, tetapi `store.sessions` masih murni di RAM (`MemoryStore:88`) sehingga sesi hilang saat restart. | Fase 1 & 3 | `AUTH-007`, `AUTH-008`, `DB-007` |
| **INC4-004 / INC4-005** | **P0** | Audit §3.5 | **PARTIAL** | `cookies.ts:70` sudah memperketat `X-Requested-With === 'ARFF-GOMS-Web'`, namun belum menolak `Sec-Fetch-Site: cross-site` dan atribut `Secure` masih hardcode untuk HTTP loopback lokal. | Fase 1 | `AUTH-005`, `AUTH-006` |
| **INC4-006** | **P1** | Audit §3.5 | **FIXED (PRE-VERIFY)** | `knowledgeClient.ts:54` sudah memanggil `triggerUnauthorized()`, `AuthContext.tsx:58` tidak memutus sesi `firebase` pada 401, `refreshUser()` memakai `{ recordLoginEvent: false }`, dan `/logout` selalu memanggil `clearSessionCookie(res)`. Perlu verifikasi pergantian akun lintas UID. | Fase 1 & 5 | `AUTH-008`, `AUTH-009`, `AUTH-010` |
| **INC1-001 / INC4-003** | **P0** | Audit §3.2, §3.5 | **PARTIAL** | Rate limiting (`rateLimit.ts`) & lockout 5x/15m sudah terpasang, **tetapi** `POST /api/auth/bootstrap` (`authRoutes.ts:59`, `authService.ts:122-188`) masih mengizinkan klaim admin memakai `email`/`password` dari body tanpa verifikasi Firebase ID Token & tanpa validasi origin eksplisit saat unauthenticated; `envAdminConfigured` masih `false`. | Fase 2 | `BOOT-001..008` |
| **INC3-003 (Persistensi)** | **P0/P1** | Audit §3.4 | **PARTIAL / BLOCKED (IAM)** | `stage2FirestoreSync.ts` sudah memetakan 15 koleksi/subkoleksi Tahap 2 + `audit_logs`, namun: (a) tulis masih *fire-and-forget* (`safeWrite`), bukan *await* dengan error eksplisit; (b) `/sessions` belum disimpan di Firestore; (c) IAM `roles/datastore.user` belum aktif. | Fase 3 | `DB-001..010` |
| **INC3-001 (dan gap baru)** | **P0** | Audit §3.4 + Prompt §4 | **OPEN** | `comparisonService.ts:75,274,291` sudah mengecek `isRestricted`, **namun masih terbuka di 4 lokasi:** (1) `knowledgeService.ts:99-158` (`getDashboardStats` membocorkan agregat dokumen/job/chunk terbatas); (2) `knowledgeService.ts:183-203` (`processDocument`); (3) `regulatoryService.ts:138-140,448` (relasi di `getById` & `addRelationship`); (4) `comparisonService.ts:307` (`review`). | Fase 4 | `ACL-001`, `ACL-002`, `ACL-005..008` |
| **INC3-002** | **P0** | Audit §3.4 | **FIXED (PRE-VERIFY)** | `regulatoryRoutes.ts:272-280` sudah mewajibkan `documents.delete` untuk `SUPERSEDES`/`REVOKES`, dan `regulatoryService.ts:467-476` sudah memeriksa `ALLOWED_TRANSITIONS` + rollback audit gagal. | Fase 4 & 5 | `ACL-003`, `ACL-004` |
| **INC3-004** | **P0** | Audit §3.4 | **FIXED (PRE-VERIFY)** | `knowledgeService.ts:480` sudah mengunci `if (!chunk.publishedToKb) continue;` untuk `?status=DRAFT`. Perlu uji regresi otomatis eksplisit. | Fase 4 & 5 | `ACL-006`, `ACL-007` |
| **INC1-002** | **P0** | Audit §3.2 | **FIXED (PRE-VERIFY)** | `firestore.rules:508-519` sudah mensyaratkan `existing().status == 'deletion_requested'` dan kecocokan `deletionDecision`. | Fase 4 & 5 | `ACL-003`, `ACL-004` |
| **INC2-001 / INC2-002** | **P0** | Audit §3.3 | **PARTIAL** | `firestore.rules:598-622` dan `exerciseService.ts:33-38` sudah mengunci transisi status & delta ±1 untuk agregat kehadiran (transaksi di `dataService.ts`). Belum ada persetujuan terpisah (*non-self*) untuk penyelesaian `selesai` dan validasi integritas agregat sisi server. | Fase 4 | `ACL-004`, `ACL-008`, `EX-03`, `EX-04` |
| **INC3-005..010** | **P1** | Audit §3.4 | **PARTIAL** | SoD review/approval SOP (cek pembuat revisi aktif), `sourceType`, duplikasi lintas versi, *self-review* comparison, kepemilikan `messageId` feedback, regex *prompt injection* `question`, dan double-fetch sudah ditangani. **Masih terbuka:** `sopService.ts:394` menimpa `sop.status = 'DRAFT'` saat revisi baru dibuat (berpotensi menyamarkan status versi `PUBLISHED` sebelumnya bila disinkronkan ke KB). | Fase 4 | `ACL-004`, `ST2-03` |
| **INC2-004 / INC2-005 / INC5-005** | **P1** | Audit §3.3, §3.6 | **PARTIAL** | Audit ekspor CSV latihan & cabang `OCR_REQUIRED` sudah ditambahkan; penulisan data latihan + `recordAuditLog` di jalur Firebase klien masih dua langkah terpisah (perlu batch/transaksi atau kompensasi yang jelas). | Fase 3 & 4 | `DB-010`, `EX-06` |
| **INC5-001 / INC5-002 / INC5-006** | **P0/BLOCKED** | Audit §3.6 | **OPEN (Draf) / BLOCKED (Console)** | Validasi klien 10 MB + *magic bytes* sudah ada di `dataService.ts`. **Namun draf `/storage.rules:42-50` memiliki 2 role tidak valid (`arff_commander`, `document_controller`) dan melewatkan 3 role sah (`safety_risk_officer`, `evaluator`, `planning_budget_officer`)**, serta belum memblokir pembacaan lampiran `isRestricted`. Publikasi Console tetap `BLOCKED`. | Fase 4 | `ACL-001`, `EXT-04` |
| **INC2-003** | **P1 (Antrean)** | Audit §3.3 | **OPEN** | Entitas pasca-latihan (dokumen latihan, log pelaksanaan, AAR, temuan, evaluasi, rekomendasi) belum ada. Menunggu konfirmasi cakupan Project Owner di Gate 0. | Di luar Fase 1–4 *(kecuali disetujui)* | `EX-05` |
| **INC6-002 / INC6-003 / INC6-005** | **P1/P2** | Audit §3.7 | **FIXED (PRE-VERIFY)** | HSTS HTTPS, *graceful shutdown* (`SIGTERM`/`SIGINT`), dan `bun audit` (0 kerentanan) sudah selesai. Header CSP kompatibel masih bisa ditambahkan di gelombang P2. | Fase 5 (verifikasi) | `NFR-02`, `NFR-06`, `NFR-07` |

---

## 4. Rencana Perubahan Terperinci per Fase

### Fase 1 — Unified Authentication Session (`AUTH-001..010`)
- **File terdampak:**
  - `src/pages/KnowledgePlatformPage.tsx` (hapus blokir `if (sessionMode === 'firebase')` dan arahkan pemuatan ke sesi cookie `HttpOnly` terpadu; tampilkan banner instruktif bila cookie backend gagal diterbitkan).
  - `src/context/AuthContext.tsx` (tangani error `/api/auth/firebase-session` secara eksplisit tanpa menelan diam-diam; pastikan pergantian akun membersihkan cookie backend lama sebelum menukar token akun baru; tambah deteksi `backendSessionReady`).
  - `server/routes/authRoutes.ts` (selaraskan opsi penerimaan Firebase ID Token via header `Authorization: Bearer` atau body `{ idToken }`; hapus raw `token` dari respons JSON browser sesuai keputusan Gate 0 #2; tambah alias `/api/auth/session` bila disetujui Gate 0 #1).
  - `server/middleware/authenticate.ts` (nonaktifkan fallback `Authorization: Bearer` di lingkungan produksi/browser bila Gate 0 #2 disetujui, sehingga seluruh endpoint wajib melewati cookie `HttpOnly` + validasi CSRF).
  - `server/security/cookies.ts` (tambahkan pemeriksaan `Sec-Fetch-Site` untuk menolak permintaan `cross-site` dan validasi `Origin` ketat; pastikan flag `Secure` adaptif hanya untuk HTTPS tanpa mengorbankan iframe `SameSite=None; Secure; Partitioned`).
  - `server/services/authService.ts` (bind `uid` Firebase konsisten dan catat event audit pergantian akun/kegagalan verifikasi tanpa token/secret).
- **Risiko perubahan:** Modifikasi penghapusan raw `token` / penonaktifan `Bearer` akan memutus test runner lama jika `tests/*.acceptance.test.ts` tidak sekaligus diperbarui ke *cookie jar*.
- **Mitigasi & Rollback:** Migrasi harness pengujian ke `Cookie` + `X-Requested-With: ARFF-GOMS-Web` dalam perubahan atomik; rollback melalui pengembalian patch per-file (tidak ada perubahan skema DB maupun RBAC).
- **Kriteria penerimaan:** `AUTH-001..010` lulus; pengguna Google SSO langsung membuka 7 tab *Regulasi & Pustaka*; tidak ada token sesi di `window`, `localStorage`, maupun JSON body respons login; logout & pergantian akun membatalkan sesi lama.

### Fase 2 — Pengamanan `/api/auth/bootstrap` (`BOOT-001..008`)
- **File terdampak:**
  - `server/routes/authRoutes.ts` (wajibkan verifikasi `Origin` / CSRF header pada `POST /api/auth/bootstrap`, pertahankan `bootstrapLimiter`, dan tolak body dengan field manipulatif seperti `uid`, `role`, `airportScope`, `accountStatus`, `isAdmin` menggunakan Zod `.strict()`).
  - `server/services/authService.ts` (sesuai keputusan Gate 0 #3: wajibkan Firebase ID Token terverifikasi server-side milik owner yang sah untuk bootstrap awal, jangan pernah mempercayai `email`/`uid`/`role`/`airportScope` dari body klien, pastikan pesan error tidak membocorkan status internal/secret, catat event audit `auth.bootstrap` atau `auth.access_denied` tanpa token/secret).
- **Risiko perubahan:** Jika `/bootstrap` dikunci dengan Firebase ID Token, test awal Tahap 1 yang memakai `POST /api/auth/bootstrap` lokal harus disesuaikan dengan `ARFF_ADMIN_PASSWORD` / harness test.
- **Mitigasi & Rollback:** Simpan keputusan konfigurasi di satu fungsi kebijakan `isBootstrapAllowed()`; rollback mengembalikan hanya validasi bootstrap tanpa menyentuh matriks RBAC.
- **Kriteria penerimaan:** `BOOT-001..008` lulus; semua permintaan tanpa token, token tidak valid/kedaluwarsa, UID/role/scope manipulatif, origin tidak sah, dan rate limit berlebih ditolak (`400`/`401`/`403`/`429`) dan tercatat di audit trail.

### Fase 3 — Firestore Persistence untuk Tahap 2 & Sesi (`DB-001..010`)
- **File terdampak:**
  - `server/store/stage2FirestoreSync.ts` (ubah penulisan penting dari *fire-and-forget* `safeWrite()` menjadi metode `async` yang di-*await* atau mengembalikan status tulis eksplisit sehingga kegagalan Firestore **tidak** pernah dilaporkan sebagai `200/201` sukses; tambahkan koleksi `server_sessions` untuk menyimpan hash token sesi agar tahan restart; tambahkan *idempotency key* / `set(..., { merge: false })` agar retry tidak menduplikasi data).
  - `server/security/tokens.ts` (integrasikan penyimpanan & pencabutan sesi ke `store.persistence` saat Firestore aktif).
  - `server/services/regulatoryService.ts`, `sopService.ts`, `knowledgeService.ts`, `comparisonService.ts`, `server/routes/*.ts` (ubah handler tulis ke `async` agar kegagalan persistensi Firestore terpropagasi dengan rollback memori + HTTP `503/500` yang jelas).
  - `firebase-blueprint.json` (tambahkan definisi koleksi server-only `server_sessions`).
  - `src/firebase/dataService.ts` (untuk `INC2-005`: gunakan transaksi/batch atomik saat menulis mutasi latihan bersama `audit_logs` agar audit tidak tertinggal).
- **Rencana Migrasi Data:**
  - Seluruh data di `MemoryStore` saat ini berstatus data uji/sementara (belum ada data produksi di Tahap 2 RAM). **Tidak ada penghapusan data lama.**
  - Setelah IAM `roles/datastore.user` aktif pada akun layanan pratinjau, jalankan hidrasi awal satu kali (*read-first, idempotent upsert*). Jumlah dokumen sebelum/sesudah dibandingkan melalui `GET /api/system/persistence-status`.
  - **Jangan menjalankan migrasi produksi tanpa persetujuan terpisah Project Owner.**
- **Risiko perubahan:** Mengubah operasi tulis menjadi `async` membutuhkan penyesuaian di seluruh caller route Express dan test harness.
- **Mitigasi & Rollback:** Ketika IAM belum aktif (`persistenceMode === 'in-memory-local-adapter'`), layanan tetap berjalan dengan penandaan status transparan (tidak mengklaim persisten ke Firestore); rollback cukup mengembalikan metode sync ke patch sebelumnya.
- **Kriteria penerimaan:** `DB-001..010` lulus; setelah IAM aktif, seluruh regulasi, versi, relasi, SOP, approval, processing jobs, chunks, publikasi, percakapan, sitasi, analisis, feedback, sesi, dan audit tetap ada setelah server restart dan login ulang; kegagalan Firestore mengembalikan error eksplisit dan tidak meninggalkan data setengah jadi.

### Fase 4 — Access Control Hardening (`isRestricted`, `status`, Data Agregat & `storage.rules`) (`ACL-001..010`)
- **File terdampak:**
  - `server/services/knowledgeService.ts`:
    - Perbaiki `getDashboardStats()` (`:99-158`) agar menyaring dokumen regulasi, `processingJobs`, dan `knowledgeChunks` berdasarkan `isRestricted` (serta `publishedToKb` untuk chunk aktif) sesuai izin pemanggil (`documents.update`).
    - Tambahkan cek `isRestricted` di `processDocument()` (`:183-203`) sehingga role tanpa `documents.update` ditolak (`403 DOCUMENT_RESTRICTED`).
    - Pastikan `query()` / konteks AI tidak pernah memasukkan chunk `isRestricted` atau chunk `QUARANTINED`/`DRAFT` bagi pengguna tidak berwenang.
  - `server/services/regulatoryService.ts`:
    - Saring `relationships` di `getById()` (`:138-140`) agar tidak membocorkan ID/relasi dokumen terbatas ke pemanggil tanpa `documents.update`.
    - Tambahkan cek `isRestricted` di `addRelationship()` (`:448`).
    - Tolak manipulasi field `isRestricted` oleh pemanggil tanpa `documents.update` saat registrasi (`.register()`).
  - `server/services/comparisonService.ts`:
    - Tambahkan cek `this.referencesRestrictedDoc(analysis)` di `review()` (`:307`).
  - `server/services/sopService.ts`:
    - Evaluasi dan perbaiki `createRevision()` (`:394`) agar status versi `PUBLISHED` yang sedang berlaku tetap terlacak dan terpisah dari status draf revisi baru (`activePublishedVersionId` / metadata revisi), tanpa menimpa status berlaku dokumen lama.
  - `storage.rules` (draf lokal saja — **tanpa deployment Console**):
    - Selaraskan daftar role di `canUploadCgkDocuments()` dengan `shared/rbac.ts` & `firestore.rules:69-79` (hapus `arff_commander` & `document_controller`; tambahkan `safety_risk_officer`, `evaluator`, `planning_budget_officer`).
    - Tambahkan catatan & cek `isRestricted` lintas koleksi Firestore untuk diverifikasi di Rules Playground sebelum aktivasi manual.
- **Risiko perubahan:** Perubahan angka statistik dashboard bagi role *read-only* adalah perilaku yang **diharapkan** (mencegah kebocoran agregat dokumen terbatas).
- **Mitigasi & Rollback:** Tidak mengubah `shared/rbac.ts`; semua pembatasan ditambahkan lewat helper tunggal `canAccessRestricted(principal)` dan dapat di-rollback per-file.
- **Kriteria penerimaan:** `ACL-001..010` lulus; uji dua identitas berbeda (`system_administrator` vs `management_viewer`/`auditor`) membuktikan nol kebocoran dokumen, metadata, relasi, chunk, konteks AI, maupun angka agregat; tidak ada manipulasi `isRestricted` atau `status` di luar workflow.

### Fase 5 — Regression, Security & Integration Testing
- **File terdampak:**
  - `tests/stage1.acceptance.test.ts` & `tests/stage2.acceptance.test.ts` (pertahankan seluruh 59 skenario lama; perbarui helper auth ke *cookie jar* jika raw token dihapus di Fase 1).
  - `tests/remediation.security.test.ts` (file pengujian baru khusus `AUTH-001..010`, `BOOT-001..008`, `DB-001..010` menggunakan *fake/mock Firestore adapter* untuk menguji restart/failure/idempotensi + probe live bila IAM aktif, serta `ACL-001..010` uji dua identitas).
- **Verifikasi Wajib:** `tsc --noEmit`, `vite build`, `npx eslint firestore.rules`, `bun audit`, seluruh uji lama (59+) + suite remediasi baru, serta pemeriksaan kesehatan server live.
- **Dokumen Keluaran Fase 1–5:**
  1. `ARFF-GOMS-REMEDIATION-IMPLEMENTATION-LOG.md`
  2. `ARFF-GOMS-SECURITY-HARDENING-REPORT.md`
  3. `ARFF-GOMS-FIRESTORE-PERSISTENCE-REPORT.md`
  4. `ARFF-GOMS-REGRESSION-TEST-REPORT.md`
  5. `ARFF-GOMS-POST-REMEDIATION-RTM.md`

---

## 5. Status Empat Komponen Eksternal (`BLOCKED`)

Seluruh komponen berikut **tetap `BLOCKED`** selama program remediasi Fase 1–5 kecuali ada persetujuan tertulis terpisah:
1. **AI Provider:** Tetap menggunakan mode kutipan deterministik tanpa biaya API dan fallback aman.
2. **Malware Scanner:** Tetap mengkarantina dokumen yang belum dipindai (`QUARANTINED`) dan melarang masuk ke Knowledge Base aktif.
3. **OCR Engine:** Tetap menandai dokumen hasil pindai sebagai `OCR_REQUIRED` (tanpa fabrikasi teks) dengan pencatatan audit trail.
4. **Firebase Storage Rules:** Draf lokal `/storage.rules` diselaraskan di Fase 4, **tidak di-deploy otomatis**; panduan uji Rules Playground & aktivasi manual disediakan untuk Project Owner.

---

## 6. Rencana Rollback Umum

1. Setiap fase dikerjakan dalam perubahan kecil dan terpisah sehingga dapat dibatalkan per-fase tanpa memengaruhi fase lain.
2. **Matriks RBAC (`shared/rbac.ts`), riwayat versi dokumen, dan `audit_logs` bersifat tidak boleh disentuh/dihapus** pada seluruh fase.
3. Jika terjadi kegagalan pada verifikasi `tsc --noEmit`, `vite build`, `eslint firestore.rules`, atau salah satu dari 59 tes regresi baseline, fase dihentikan dan perubahan fase tersebut segera dikembalikan.
4. Bila akses IAM Firestore dicabut atau mengalami gangguan, server tetap menampilkan status `in-memory-local-adapter` secara transparan di `/api/system/persistence-status` (tidak memalsukan status `firebase`).

---

## 7. GATE 0 — Persetujuan Project Owner (Wajib Sebelum Fase 1)

Mohon keputusan tertulis Project Owner untuk melanjutkan dari **Fase 0** ke **Fase 1**:

- [ ] **Setujui ruang lingkup Fase 1–5** sesuai rencana di atas (termasuk 4 titik tambahan `isRestricted`/agregat dan perbaikan draf role `/storage.rules`).
- [ ] **Keputusan Perbedaan #1:** Endpoint pertukaran sesi — tetap `/api/auth/firebase-session` atau tambah alias `/api/auth/session`?
- [ ] **Keputusan Perbedaan #2:** Hapus raw `token` dari JSON body `/login` & nonaktifkan `Authorization: Bearer` (dengan memigrasi seluruh 59 tes ke *cookie jar*)?
- [ ] **Keputusan Perbedaan #3:** Wajibkan Firebase ID Token terverifikasi milik owner pada `POST /api/auth/bootstrap` (dan setel `ARFF_ADMIN_PASSWORD` di environment server)?
- [ ] **Keputusan Perbedaan #6:** Status pemberian peran `roles/datastore.user` pada akun layanan pratinjau (`ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`) untuk pengujian persistensi Firestore live di Fase 3.
- [ ] **Keputusan Perbedaan #7:** Entitas pasca-latihan AAR (`INC2-003`) dikerjakan setelah Fase 5 atau masuk ke gelombang ini?

**Tidak ada baris source code yang diubah sampai Project Owner menyetujui Gate 0.**
