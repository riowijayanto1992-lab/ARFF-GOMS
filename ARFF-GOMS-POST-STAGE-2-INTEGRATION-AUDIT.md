# AUDIT INTEGRASI DAN KESIAPAN OPERASIONAL — ARFF-GOMS CGK (PASCA TAHAP 2)

- **Sistem:** ARFF-GOMS CGK (*ARFF Governance & Operational Management System*)
- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Mode Pelaksanaan:** *Audit-Only Mode* (tidak ada perubahan source code, RBAC, database, security rules, secrets, maupun konfigurasi produksi)
- **Status Akhir Dokumen:** Selesai (Increment 0 s.d. Increment 6)
- **Tanggal Laporan:** 22 Desember 2026

> **Taksonomi Status Wajib:**
> - `VERIFIED` — dibuktikan melalui pemeriksaan langsung atau pengujian yang dapat diulang.
> - `PARTIALLY VERIFIED` — sebagian fungsi terbukti, tetapi masih terdapat keterbatasan.
> - `NOT VERIFIED` — bukti belum cukup.
> - `FAILED` — ditemukan kegagalan fungsi atau keamanan.
> - `BLOCKED` — tidak dapat diuji/diaktifkan karena ketergantungan eksternal atau persetujuan belum tersedia.

---

## 1. Ringkasan Eksekutif & Pencapaian 6 Tujuan Audit

| No | Tujuan Audit | Status | Ringkasan Bukti |
|---|---|---|---|
| 1 | Integritas & kesinambungan Tahap 1 | **PARTIALLY VERIFIED** | 59/59 tes lulus (51 Tahap 1 + 8 Latihan/Tahap 2), `tsc --noEmit` bersih, `vite build` lulus, `eslint firestore.rules` lulus, matriks RBAC 10 role × 15 izin baseline **0 drift**. Namun `POST /api/auth/bootstrap` masih terbuka (`bootstrapRequired: true`, `envAdminConfigured: false`), dan `firestore.rules:508-512` mengizinkan admin mengubah status dokumen tanpa syarat `deletion_requested`. |
| 2 | Integrasi Modul Manajemen Latihan Darurat | **PARTIALLY VERIFIED** | Pembuatan skenario AEP, jadwal PKP-PK, dan kehadiran dasar tersedia pada kedua backend/client. Ditemukan celah integritas agregat Firestore (`INC2-001`), transisi status bebas tanpa workflow persetujuan (`INC2-002`), dan belum adanya entitas pasca-latihan seperti AAR, temuan, evaluasi, dan rekomendasi (`INC2-003`). |
| 3 | Integrasi Tahap 2 (Regulasi & Pustaka — 7 tab) | **FAILED** | Antarmuka 7 tab dan pengujian dasar tersedia, tetapi data Tahap 2 hanya hidup di `MemoryStore` (RAM), pengguna Google SSO terkunci dari UI Tahap 2, serta ditemukan celah kebocoran `isRestricted` (`INC3-001`), bypass transisi status (`INC3-002`), dan kebocoran chunk `DRAFT` (`INC3-004`). |
| 4 | Konsistensi Autentikasi, Sesi, Cookie & Firebase | **FAILED** | Terjadi *split-brain auth* antara Mode A (`firebase`) dan Mode B (`server-cookie`) dengan direktori/UID berbeda (`INC4-007`), token sesi mentah dikembalikan di JSON body (`INC4-001`), `SESSION_SECRET` *ephemeral* (`INC4-002`), dan belum ada rate limiting (`INC4-003`). |
| 5 | Kesiapan 4 Komponen Eksternal `BLOCKED` | **BLOCKED** | AI Provider, Malware Scanner, OCR Engine, dan Firebase Storage Rules seluruhnya tetap berstatus `BLOCKED`. Aturan lokal `/storage.rules` juga wajib diperkeras sebelum aktivasi (`INC5-001`). |
| 6 | Kelayakan Memasuki Tahap 3 (*Safety & Risk Management*) | **NOT READY** | Wajib menyelesaikan remediasi P0/P1 terlebih dahulu sebelum membangun Tahap 3 di atas fondasi saat ini (lihat `ARFF-GOMS-OPERATIONAL-READINESS.md`). |

---

## 2. Verifikasi Regresi Tahap 1 & Pengujian Ulang

Hasil eksekusi pengujian dan probe langsung:
- `npm test -- --test-reporter=spec` → **59/59 PASS** (`51` pengujian Tahap 1 + `8` suite Latihan Darurat & Tahap 2).
- `npx tsc --noEmit` → **PASS** (0 galat tipe).
- `vite build` (`compile_applet`) → **PASS** (`dist/assets/index-DTWtq9XT.js` = 2.53 MB, `dist/assets/index-CU8Qifx2.css` = 48 KB).
- `npx eslint firestore.rules` → **PASS**.
- Probe lokal `http://127.0.0.1:3000`:
  - `GET /api/system/health` → `200 OK` (`1.43 ms` – `2.41 ms`).
  - `GET /api/auth/status` → `200 OK` (`3.13 ms`, `bootstrapRequired: true`, `envAdminConfigured: false`, `persistenceMode: "in-memory-local-adapter"`, `smtpDeliveryEnabled: false`).
  - `GET /api/users` → `401 Unauthorized`.
  - `GET /api/documents` → `401 Unauthorized`.
- **Perbandingan Matriks RBAC Tahap 1 (`shared/rbac.ts` vs `docs/03-database-and-rbac.md`):**
  - 10 role × 15 izin baseline Tahap 1: **IDENTIK (0 drift)**.
  - 3 izin tambahan Modul Latihan Darurat (`exercises.read`, `exercises.manage`, `exercises.attendance`) selaras dengan `firestore.rules`.

---

## 3. Konsolidasi Temuan Audit (Increment 0 – Increment 6)

### 3.1 Temuan Increment 0 — Repositori & Arsitektur

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC0-001** | **HIGH** | `src/context/AuthContext.tsx`, `src/pages/KnowledgePlatformPage.tsx:198-228` | Dua jalur autentikasi dan persistensi paralel belum terintegrasi (*split-brain*): login Google Firebase tidak memperoleh cookie `arff_session`, sehingga mengunci UI Tahap 2. | **FAILED** |
| **INC0-003** | **HIGH** | `/storage.rules:9-17` | Aturan Storage lokal hanya memeriksa `request.auth != null && email_verified == true` tanpa allowlist, status, `CGK`, role, maupun `isRestricted`. Aktivasi Console belum terverifikasi. | **BLOCKED** |
| **INC0-004** | **MEDIUM** | `DRAFT_firestore.rules`, `firebase/*.draft`, `server/config.ts:51`, `src/firebase/dataService.ts:73` | Duplikasi file draft rules dan konstanta `SYSTEM_MODULES`. | **PARTIALLY VERIFIED** |
| **INC0-008** | **LOW** | `package.json:17`, `metadata.json`, `server/config.ts:11` | Dependensi `@google/genai` tidak terpakai; label tahap pada `metadata.json` dan `server/config.ts` masih tertulis `"Stage 1" / "Tahap 1"`. | **PARTIALLY VERIFIED** |

### 3.2 Temuan Increment 1 — Regresi Tahap 1

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC1-001** | **HIGH** | `server/services/authService.ts:86-121`, `GET /api/auth/status` | `bootstrapRequired: true` dan `envAdminConfigured: false` terkonfirmasi live — endpoint `POST /api/auth/bootstrap` terbuka bagi pemanggil pertama bila `ARFF_ADMIN_PASSWORD` tidak disetel. | **FAILED** |
| **INC1-002** | **MEDIUM** | `firestore.rules:508-512` | `isAdmin()` dapat mengubah field `status` dokumen secara langsung tanpa syarat `existing().status == 'deletion_requested'`. | **PARTIALLY VERIFIED** |

### 3.3 Temuan Increment 2 — Modul Manajemen Latihan Darurat

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC2-001** | **HIGH** | `firestore.rules:599-603`, `src/firebase/dataService.ts:1738-1778,1819-1866` | `canRecordAttendance()` dapat menulis nilai `totalPresent`/`totalExcused`/`totalAbsent` sembarang (`0–2000`) langsung ke Firestore; operasi memakai `getDoc` + `writeBatch` non-transaksional. | **FAILED** |
| **INC2-002** | **HIGH** | `server/services/exerciseService.ts:429`, `src/firebase/dataService.ts:1671`, `src/pages/ExerciseManagementPage.tsx:838-870` | Status latihan dapat berpindah bebas di backend/Firestore (validasi hanya di UI); belum ada alur persetujuan berwenang untuk status `selesai`. | **FAILED** |
| **INC2-003** | **MEDIUM** | Modul Latihan Darurat | Entitas pasca-latihan belum tersedia: dokumen latihan, log pelaksanaan, *after-action report* (AAR), temuan, evaluasi, dan rekomendasi tindak lanjut. | **NOT VERIFIED** |
| **INC2-004** | **MEDIUM** | `src/firebase/dataService.ts` (CSV export) | Ekspor CSV kehadiran latihan tidak mencatat event audit. | **PARTIALLY VERIFIED** |
| **INC2-005** | **MEDIUM** | `src/firebase/dataService.ts` | Penulisan data latihan di Firestore terjadi sebelum `recordAuditLog` (non-atomik). | **PARTIALLY VERIFIED** |
| **INC2-006** | **LOW** | `server/services/exerciseService.ts`, `src/firebase/dataService.ts`, `src/pages/ExerciseManagementPage.tsx:1438` | Validasi `endTime <= startTime` belum konsisten; modal edit menghilangkan skenario yang telah diarsipkan. | **PARTIALLY VERIFIED** |
| **INC2-007** | **LOW** | `src/firebase/dataService.ts`, `tests/stage2.acceptance.test.ts` | Query menggunakan `limit(200/500)` tanpa pagination; pengujian `EX-T01..T07` hanya menguji `MemoryStore`, bukan Firestore. | **PARTIALLY VERIFIED** |

### 3.4 Temuan Increment 3 — Tahap 2: Regulasi & Pustaka Pengetahuan

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC3-001** | **HIGH** | `server/routes/regulatoryRoutes.ts:124,133`, `server/services/comparisonService.ts:265-285` | `GET /api/regulatory/analyses` dan `/:analysisId` tidak memeriksa `isRestricted`, membocorkan teks regulasi terbatas kepada role *read-only*. | **FAILED** |
| **INC3-002** | **HIGH** | `server/routes/regulatoryRoutes.ts:272`, `server/services/regulatoryService.ts:484-493` | `POST /api/regulatory/:id/relationships` hanya mensyaratkan `documents.update`, namun langsung mengubah status dokumen target ke `SUPERSEDED`/`REVOKED` (melewati `documents.delete` & `ALLOWED_TRANSITIONS`). | **FAILED** |
| **INC3-003** | **HIGH** | `src/pages/KnowledgePlatformPage.tsx:198-228` | Modul Tahap 2 hanya tersimpan di `MemoryStore` dan tidak dapat diakses oleh pengguna login Google Firebase. | **FAILED** |
| **INC3-004** | **HIGH** | `server/services/knowledgeService.ts:456` | Kondisi `if (!chunk.publishedToKb && !input.status) continue;` memungkinkan query `?status=DRAFT` membocorkan chunk yang belum diterbitkan. | **FAILED** |
| **INC3-005..010** | **MEDIUM/LOW** | `sopService.ts`, `knowledgeRoutes.ts:45`, `comparisonService.ts`, `knowledgeService.ts`, `KnowledgeAssistantTab.tsx:55-69` | Validasi *self-approval* SOP hanya cek `createdByUid` (bukan pembuat revisi aktif) & tanpa *self-review block*; `createRevision` menyembunyikan v1.0 dari KB; `listJobs`/`getJob` membocorkan metadata dokumen terbatas; `sourceType` tidak valid default ke `'regulatory'`; deteksi duplikat hanya memeriksa `currentVersion`; `review()` perbandingan tanpa validasi state/self; `submitFeedback` tidak memeriksa kepemilikan `messageId`; regex *prompt injection* hanya pada chunk (bukan `question`); double-fetch & un-debounced `loadAll()`. | **PARTIALLY VERIFIED** |

### 3.5 Temuan Increment 4 — Autentikasi & Sesi

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC4-001** | **HIGH** | `server/routes/authRoutes.ts:48,66`, `src/api/client.ts:28,73-75`, `src/api/knowledgeClient.ts:29-31`, `server/middleware/authenticate.ts:17-25` | Raw token sesi dikembalikan di JSON body dan dikirim ulang sebagai `Authorization: Bearer` (mengungguli cookie dan melewati CSRF check). Mengurangi isolasi `HttpOnly` bila terjadi XSS. | **FAILED** |
| **INC4-002** | **HIGH** | `server/security/tokens.ts:4-7` | `signingSecret` *ephemeral* jika `SESSION_SECRET` kosong/`< 16` karakter; sesi di `MemoryStore` hilang saat server restart. | **FAILED** |
| **INC4-003** | **HIGH** | `server/routes/authRoutes.ts:43-52,54,82`, `server/services/authService.ts:86-121` | `POST /api/auth/bootstrap` terbuka tanpa secret/pembatasan IP; tidak ada rate limiting atau account lockout pada `/bootstrap`, `/login`, `/password-reset-request`. | **FAILED** |
| **INC4-004** | **MEDIUM** | `server/security/cookies.ts:69-72,79,86` | `isSafeCookieMutation` menerima sembarang nilai non-kosong untuk `X-Requested-With`. Komentar baris 79 tidak sesuai perilaku aktual fail-closed. | **PARTIALLY VERIFIED** |
| **INC4-005** | **MEDIUM** | `server/security/cookies.ts:37-40,51-54` | Flag `Secure; SameSite=None; Partitioned` di-hardcode sehingga berpotensi gagal pada akses HTTP lokal (`http://127.0.0.1:3000`). | **PARTIALLY VERIFIED** |
| **INC4-006** | **MEDIUM** | `src/context/AuthContext.tsx:50-55,65-100,108-113,133-157`, `src/api/knowledgeClient.ts:42-54`, `server/routes/authRoutes.ts:72-76` | Sesi cookie lama tidak dibersihkan saat login/logout Firebase; `401` di `client.ts` mereset mode `firebase`, sedangkan `knowledgeClient.ts` tidak memanggil `unauthorizedHandler`; `refreshUser()` mencatat `auth.login`; `/logout` tidak menghapus cookie kedaluwarsa saat `401`. | **PARTIALLY VERIFIED** |
| **INC4-007** | **MEDIUM** | `server/services/authService.ts:54,105`, `src/firebase/dataService.ts:416-555` | Dua direktori pengguna dengan format UID berbeda (`firebase_uid` vs `usr_<uuid>`). | **FAILED** |
| **INC4-008** | **LOW** | `server/services/authService.ts:175-189,392-414` | Cabang *user not found* saat login tidak menjalankan *dummy* `scrypt` (*minor timing side-channel*); `password-reset-request` berjalan `manual_admin_only` (`smtpDeliveryEnabled: false`). | **PARTIALLY VERIFIED** |

### 3.6 Temuan Increment 5 — Empat Komponen Eksternal `BLOCKED`

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC5-001** | **HIGH** | `/storage.rules:9-17` | Aturan Storage lokal terlalu longgar (hanya `email_verified == true`); aktivasi di Firebase Console belum terverifikasi. | **BLOCKED** |
| **INC5-002** | **HIGH** | `src/firebase/dataService.ts:1019-1045` | Upload jalur Firebase tidak melakukan validasi *magic bytes*, ekstensi, atau batas ukuran `10 MB`. | **FAILED** |
| **INC5-003** | **MEDIUM** | `server/services/aiProvider.ts:30-50`, `package.json:17`, `STAGE_2_AI_PROVIDER_ASSESSMENT.md` | `@google/genai` terpasang namun belum dihubungkan/disetujui; mode deterministik berjalan aman. | **BLOCKED** |
| **INC5-004** | **MEDIUM** | `server/store/memoryStore.ts:73`, `server/services/knowledgeService.ts:151,233-270` | Pemindaian malware belum terintegrasi; validasi statis bukan pengganti antivirus. | **BLOCKED** |
| **INC5-005** | **MEDIUM** | `server/services/knowledgeService.ts:152,273-298` | Mesin OCR belum terinstal; cabang `OCR_REQUIRED` tidak mencatat audit trail. | **BLOCKED** |
| **INC5-006** | **LOW** | `/storage.rules:14`, `server/config.ts:17`, `src/firebase/dataService.ts:1035`, `server/security/fileValidation.ts:65-87` | Ketidakkonsistenan batas ukuran (`50 MB` vs `10 MB`) dan format `storagePath` antara Express dan Firebase. | **PARTIALLY VERIFIED** |

### 3.7 Temuan Increment 6 — Kinerja, Keandalan & OWASP Top 10

| ID | Severity | Lokasi | Ringkasan Temuan | Status |
|---|---|---|---|---|
| **INC6-001** | **MEDIUM** | `dist/assets/index-DTWtq9XT.js`, `dist/src/assets/images/` | Bundle JS tunggal **2.53 MB** tanpa *code splitting*; gambar hero login **789 KB** *(terkonfirmasi tetap tersedia di `dist/src/assets/images/`)*. | **PARTIALLY VERIFIED** |
| **INC6-002** | **MEDIUM** | `server/middleware/requestContext.ts:21-25` | Belum ada header `Strict-Transport-Security` (HSTS) dan `Content-Security-Policy` (CSP); refleksi CORS memakai `x-forwarded-host`. | **PARTIALLY VERIFIED** |
| **INC6-003** | **MEDIUM** | `server.ts:38-46`, `package.json:8` | Tidak ada *graceful shutdown* (`SIGTERM`/`SIGINT`); `"start": "node server.ts"` perlu verifikasi runtime produksi. | **PARTIALLY VERIFIED** |
| **INC6-004** | **LOW** | `server/security/sanitize.ts:57`, `src/firebase/dataService.ts:365` | Duplikasi helper `escapeCsvCell` di backend dan frontend. | **PARTIALLY VERIFIED** |
| **INC6-005** | **LOW** | `package.json` | Audit kerentanan dependensi (`npm audit`/SBOM) belum dijalankan. | **NOT VERIFIED** |
| **INC6-006** | **LOW** | `server.ts:39` | `console.log` minimal saat startup saja (tidak ada kebocoran secret/PII). | **VERIFIED** |

---

## 4. Ringkasan OWASP Top 10 (2021)

| Kategori | Status | Catatan Utama |
|---|---|---|
| A01 — Broken Access Control | **FAILED** | `INC1-002`, `INC2-001`, `INC2-002`, `INC3-001`, `INC3-002`, `INC3-004`, `INC5-001` |
| A02 — Cryptographic Failures | **PARTIALLY VERIFIED** | `scrypt` & HMAC-SHA256 `timingSafeEqual` baik; `SESSION_SECRET` *ephemeral* (`INC4-002`), tanpa HSTS (`INC6-002`) |
| A03 — Injection | **PARTIALLY VERIFIED** | Tidak ada DOM XSS sink; CSV injection terlindungi; *prompt injection* belum cek input `question` (`INC3-010`) |
| A04 — Insecure Design | **FAILED** | *Split-brain auth* (`INC0-001`/`INC4-007`), artefak pasca-latihan belum ada (`INC2-003`) |
| A05 — Security Misconfiguration | **FAILED** | `/bootstrap` terbuka (`INC1-001`), `storage.rules` belum aktif (`INC5-001`), tanpa CSP/HSTS (`INC6-002`) |
| A06 — Vulnerable & Outdated Components | **NOT VERIFIED** | `npm audit`/SBOM belum dijalankan (`INC6-005`); `@google/genai` tidak terpakai |
| A07 — Identification & Auth Failures | **FAILED** | Token di JSON body (`INC4-001`), tanpa rate limit (`INC4-003`), CSRF header longgar (`INC4-004`), `401` tidak konsisten (`INC4-006`) |
| A08 — Software & Data Integrity Failures | **FAILED** | Upload Firebase tanpa validasi *magic bytes*/ukuran (`INC5-002`), tanpa malware scanner (`INC5-004`), audit non-atomik (`INC2-005`) |
| A09 — Security Logging & Monitoring | **PARTIALLY VERIFIED** | `auditService` append-only baik; ekspor CSV & cabang `OCR_REQUIRED` belum diaudit (`INC2-004`, `INC5-005`), `refreshUser()` mencatat `auth.login` palsu (`INC4-006`) |
| A10 — SSRF | **VERIFIED** *(risiko rendah)* | Tidak ada panggilan HTTP keluar berbasis input URL pengguna saat ini |

---

## 5. Kesimpulan

ARFF-GOMS CGK memiliki fondasi Tahap 1, disiplin RBAC, dan kontrol keamanan dasar yang kuat (`scrypt`, HMAC, sanitasi audit, deteksi *magic bytes* di Express, penolakan spoofing `airportCode`, dan transparansi status `BLOCKED`). Namun, sebelum memulai **Tahap 3 — Safety & Risk Management**, organisasi wajib menyelesaikan remediasi P0/P1 terkait penyatuan sesi autentikasi, persistensi Tahap 2, penutupan celah akses/status pada Regulasi, Latihan Darurat, dan Storage Rules, serta pengamanan endpoint `/bootstrap`.
