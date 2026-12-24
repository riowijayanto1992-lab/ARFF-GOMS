# RENCANA REMEDIASI BLOCKER PRODUKSI — ARFF-GOMS CGK
## Gate 0: Baseline, Analisis Dependensi & Change Control

- **Organisasi:** PT Angkasa Pura Indonesia — Divisi ARFF / PKP-PK
- **Bandar Udara:** Bandar Udara Internasional Soekarno-Hatta (`CGK/WIII`)
- **Sistem:** ARFF Governance & Operational Management System (`ARFF-GOMS CGK`)
- **Proyek Firebase / GCP:** `gen-lang-client-0975147263`
- **Database Firestore:** `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3`
- **Storage Bucket:** `gen-lang-client-0975147263.firebasestorage.app`
- **Tanggal Audit Gate 0:** 23 Desember 2026
- **Mode Pemeriksaan:** *Read-Only* (0 perubahan source code, RBAC, IAM, secret, database, rules, maupun deployment pada Gate 0)
- **Status Terakhir:** `READY WITH CONDITIONS` untuk pengujian internal terbatas (`71,45 / 100`) · **`NOT READY`** untuk *go-live* produksi
- **Status Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI**

> **Catatan Konteks Deployment Terbaru:** Sebelum Gate 0 ini dijalankan, telah dilakukan perbaikan *startup crash* Cloud Run pada `server/security/tokens.ts` (penggantian *fatal throw* menjadi *warning* + kunci acak CSPRNG sementara bila `SESSION_SECRET` belum disetel pada `NODE_ENV=production`), `server.ts` (`process.env.PORT || 3000` + `try/catch` saat `connectAndHydrate`), dan `server/firebase/admin.ts` (*timeout* probe 5 detik). Rencana ini memetakan kondisi **aktual terkini** per 23 Desember 2026 tanpa mengasumsikan laporan lama masih berlaku otomatis.

---

## 1. Inventaris Dokumen Sumber

Seluruh 9 dokumen wajib/pendukung terverifikasi **TERSEDIA** di root repositori:

| No | Dokumen | Status |
|---:|---|---|
| 1 | `ARFF-GOMS-FINAL-VERIFICATION-REPORT.md` | Tersedia & Ditinjau |
| 2 | `ARFF-GOMS-PRODUCTION-READINESS-SCORECARD.md` | Tersedia & Ditinjau |
| 3 | `ARFF-GOMS-LIVE-FIRESTORE-READINESS.md` | Tersedia & Ditinjau |
| 4 | `ARFF-GOMS-EXTERNAL-DEPENDENCY-STATUS.md` | Tersedia & Ditinjau |
| 5 | `ARFF-GOMS-REMEDIATION-IMPLEMENTATION-LOG.md` | Tersedia & Ditinjau |
| 6 | `ARFF-GOMS-SECURITY-HARDENING-REPORT.md` | Tersedia & Ditinjau |
| 7 | `ARFF-GOMS-FIRESTORE-PERSISTENCE-REPORT.md` | Tersedia & Ditinjau |
| 8 | `ARFF-GOMS-REGRESSION-TEST-REPORT.md` | Tersedia & Ditinjau |
| 9 | `ARFF-GOMS-POST-REMEDIATION-RTM.md` | Tersedia & Ditinjau |

*(Dokumen pendukung tambahan yang juga tersedia: `ARFF-GOMS-REMEDIATION-PLAN.md`, `ARFF-GOMS-POST-STAGE-2-INTEGRATION-AUDIT.md`, `ARFF-GOMS-POST-STAGE-2-RTM.md`, `ARFF-GOMS-INTEGRATION-ARCHITECTURE.md`, `ARFF-GOMS-OPERATIONAL-READINESS.md`.)*

---

## 2. Matriks Blocker Utama (Hasil Pemeriksaan Aktual Gate 0)

| ID | Blocker | Kondisi Aktual | Bukti Faktual | Penyebab Akar | Tindakan yang Direncanakan (Gate 1–5) |
|---|---|---|---|---|---|
| **BLK-001** | **Firestore IAM Live** | Backend Admin SDK **belum terhubung** ke Cloud Firestore (`mode: "in-memory-local-adapter"`). | Probe live `probeAdminFirestoreAccess()` mengembalikan `{"connected":false,"projectId":"gen-lang-client-0975147263","databaseId":"ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3","reason":"iam_permission_denied"}`. Service account metadata container: `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`. | Peran IAM `roles/datastore.user` belum diberikan kepada service account runtime preview pada proyek `gen-lang-client-0975147263`. Selain itu, `Stage2FirestoreSync` belum memiliki *rollback* state RAM saat tulis gagal (`503`) dan `/api/auth` belum dibungkus `flushStage2Writes`. | **Gate 1:** Verifikasi service account terpisah untuk preview vs. produksi; siapkan panduan pemberian IAM manual *least privilege* (`roles/datastore.user`; opsional `roles/firebaseauth.viewer` bila `checkRevoked=true` disetujui); uji koneksi & persistensi lintas restart terisolasi; tutup celah *rollback* & larang fallback diam-diam di produksi (*setelah persetujuan*). |
| **BLK-002** | **Runtime Secrets** | `SESSION_SECRET`, `ARFF_ADMIN_EMAIL`, `ARFF_ADMIN_PASSWORD`, dan seluruh `SMTP_*` berstatus **`MISSING`**. File `.env` lokal tidak ada. | Pemeriksaan *presence-only* env runtime: `NODE_ENV: PRESENT`, `PORT: PRESENT`, `APP_URL: PRESENT`, `GEMINI_API_KEY: PRESENT` *(tidak digunakan)*, `SESSION_SECRET: MISSING`, `ARFF_ADMIN_EMAIL: MISSING`, `ARFF_ADMIN_PASSWORD: MISSING`, `FIREBASE_PROJECT_ID: MISSING`, `GOOGLE_APPLICATION_CREDENTIALS: MISSING`, `SMTP_*: MISSING`, `VITE_SECRET_KEYS: NONE`. | Secret belum dikonfigurasi pada secret manager / environment deployment. Pada kode aktual, `SESSION_SECRET` kini memiliki *fallback* CSPRNG sementara agar Cloud Run tidak crash, sehingga sesi akan gugur saat restart/beda replika sampai `SESSION_SECRET` disetel. `SMTP_*` ternyata **tidak dipakai** di source code. | **Gate 2:** Berikan panduan konfigurasi `SESSION_SECRET` (≥ 32 byte acak, wajib produksi) dan `ARFF_ADMIN_EMAIL`/`ARFF_ADMIN_PASSWORD` (opsional sesuai strategi bootstrap) melalui secret manager lingkungan; pisahkan env dev/staging/prod; perbarui `.env.example` (*setelah persetujuan*). |
| **BLK-003** | **RBAC Governance** | Seluruh **10 role × 18 izin** di `shared/rbac.ts` berstatus **`isDraftGovernance: true`**. | `shared/rbac.ts:33,59,80,98,105,120,135,142,149,165` dan `shared/types.ts:99`. Dikembalikan oleh `GET /api/rbac/roles` (`server/routes/rbacRoutes.ts:12-14`). Belum ada penanda persetujuan formal di repositori. | Matriks RBAC Tahap 1 & perluasan 3 izin `exercises.*` belum memperoleh tanda tangan pengesahan tertulis dari pemilik kewenangan ARFF / Project Owner. | **Gate 3:** Susun `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md` lengkap tanpa mengubah role/permission apa pun; rancang mekanisme perubahan status `isDraftGovernance` yang berjejak audit setelah tanda tangan resmi diterima. |
| **BLK-004** | **External Components (4 Komponen)** | Keempat komponen tetap **`BLOCKED`** dan tidak diaktifkan otomatis. | (1) AI Provider: `UnconfiguredAiProvider` (`server/app.ts:67`, `server/services/aiProvider.ts:30-50`); (2) Malware Scanner: `malwareScanningEnabled: false` (`memoryStore.ts:74`, status karantina); (3) OCR Engine: `ocrEngineStatus: 'BLOCKED_NOT_INSTALLED'` (`knowledgeService.ts:160`); (4) Storage Rules: `/storage.rules` (77 baris) belum dideploy manual di Console dan `allow read` (`54-58`) belum memeriksa `isRestricted`. | Prasyarat residensi data, keamanan informasi, biaya/kontrak, integrasi teknis, dan aktivasi manual Firebase Console belum disetujui/dipenuhi. | **Gate 4:** Susun `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` (tujuan, kebutuhan teknis, risiko, biaya, kontrol sementara aman, kriteria penerimaan, persetujuan, rollback) — seluruh komponen tetap `BLOCKED` sampai persetujuan terpisah. |

---

## 3. Analisis Detail Read-Only per Domain

### 3.1 Arsitektur Inisialisasi Firebase & Pemisahan Lingkungan (`BLK-001`)

| Aspek | Temuan Aktual | File / Bukti |
|---|---|---|
| Konfigurasi Firebase | Statis dari `firebase-applet-config.json`: `projectId: "gen-lang-client-0975147263"`, `firestoreDatabaseId: "ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3"`, `storageBucket: "gen-lang-client-0975147263.firebasestorage.app"`. | `firebase-applet-config.json:1-12` |
| Inisialisasi Admin SDK | Menggunakan *Application Default Credentials* (ADC) tanpa file service account key — **aman**. Terlindung singleton `getApps().length ? getApp() : initializeApp({ projectId })`. Memanggil `getFirestore(app, config.firestoreDatabaseId)` secara eksplisit (bukan `(default)`). | `server/firebase/admin.ts:47-71` |
| Verifikasi Token ID | Memanggil `getAuth(app).verifyIdToken(idToken)` tanpa IAM. Tidak memanggil `checkRevoked=true` (butuh `roles/firebaseauth.viewer`). | `server/firebase/admin.ts:77-83` |
| Service Account Preview | `ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com` *(terverifikasi live dari server metadata container)*. **Peringatan Penting:** akun ini dipakai bersama oleh seluruh aplikasi preview AI Studio milik pemilik proyek, dan grant level proyek berlaku bagi semua database Firestore pada proyek tersebut. | Metadata server (`computeMetadata/v1/instance/service-accounts/default/email`) |
| Service Account Produksi | **Belum diverifikasi** — Cloud Run produksi/published app dapat berjalan memakai service account default/khusus yang **berbeda** dari service account preview. Wajib diverifikasi terpisah sebelum *go-live* produksi. | Panduan `admin-sdk.md` Step 2b |
| Pemilihan Adaptor | `Stage2FirestoreSync.connectAndHydrate()` memanggil `probeAdminFirestoreAccess()` (batas timeout 5 detik). Bila `connected: false`, `this.active = false` dan `store.config.persistenceMode = 'in-memory-local-adapter'`. **Perbedaan dari target produksi:** saat ini fallback ke `in-memory-local-adapter` juga terjadi ketika `NODE_ENV === 'production'`. | `server/store/stage2FirestoreSync.ts:192-215`, `server.ts:16-30` |
| Konsistensi Tulis/Rollback | `flushStage2Writes` hanya membungkus `/api/regulatory`, `/api/sop`, `/api/knowledge` (bukan `/api/auth` untuk `server_sessions`). Bila tulis gagal, respons HTTP `503` dikirim tetapi mutasi `MemoryStore` belum di-rollback. | `server/app.ts:87-129`, `server/store/stage2FirestoreSync.ts:424-434` |
| Pemisahan Env Dev/Prod | Belum ada pemisahan konfigurasi Firebase project / database ID antara *development*, *staging*, dan *production* (seluruh lingkungan membaca satu file `firebase-applet-config.json`). | `server/firebase/admin.ts:15`, `src/firebase/config.ts` |

**Evaluasi Peran IAM Minimum (Least Privilege):**
- **`roles/datastore.user`** (*Cloud Datastore User*): **TEPAT & MINIMUM** untuk kebutuhan baca/tulis/query/hapus dokumen (`server_sessions` kedaluwarsa, `knowledge_chunks`, seluruh koleksi Tahap 2, serta `audit_logs` append-only yang dijaga kode server). Tidak memberikan izin manajemen IAM, billing, ataupun konfigurasi proyek. **DILARANG** memakai `roles/owner` atau `roles/editor`.
- **`roles/firebaseauth.viewer`** *(Opsional)*: hanya diperlukan jika `verifyIdToken(token, true)` (*revocation check*) disetujui untuk diaktifkan pada fase penguatan berikutnya.
- **Catatan Keamanan Kritis:** Admin SDK mem-bypass `firestore.rules`; oleh karena itu seluruh penegakan RBAC, `airportScope: ['CGK']`, `isRestricted`, CSRF, dan *append-only* audit di server wajib tetap aktif dan tidak boleh dilonggarkan.

### 3.2 Klasifikasi Lengkap Seluruh Variabel Environment (`BLK-002`)

Seluruh referensi `process.env` dan `import.meta.env` di `server/`, `server.ts`, `src/`, `shared/`, `vite.config.ts`, serta `.env.example` telah dipindai:

| Variabel | Status Runtime | Klasifikasi | Lokasi Referensi Aktual | Temuan & Risiko |
|---|---|---|---|---|
| `SESSION_SECRET` | `MISSING` | **REQUIRED** *(Produksi / multi-instance)* | `server/security/tokens.ts:5` | Hanya dibaca backend (tidak terekspos ke frontend). **Catatan risiko:** saat ini bila kosong pada `NODE_ENV=production`, server mencetak `PERINGATAN` dan memakai kunci acak sementara per instance (aman dari crash & tanpa secret hardcoded, **tetapi** sesi tidak bertahan saat restart/beda replika). Wajib disetel ≥ 32 byte CSPRNG di lingkungan produksi/staging. |
| `NODE_ENV` | `PRESENT` | **REQUIRED** *(Deployment)* | `server/security/tokens.ts:9`, `server.ts:32` | Menentukan mode sajian `dist/` vs Vite middleware dan peringatan `SESSION_SECRET`. |
| `PORT` | `PRESENT` | **OPTIONAL** *(Default: `3000`)* | `server.ts:10` | `Number(process.env.PORT) \|\| 3000`; siap untuk Cloud Run. |
| `APP_URL` | `PRESENT` | **REQUIRED** *(Produksi)* | `server/security/cookies.ts:82`, `server/middleware/requestContext.ts:32` | Digunakan untuk validasi CORS & CSRF *same-origin* di balik proxy. |
| `ARFF_ADMIN_PASSWORD` | `MISSING` | **OPTIONAL** *(Tergantung alur bootstrap)* | `server/services/authService.ts:81,89`, `server.ts:56` | Hanya diperlukan bila organisasi memakai akun admin lokal berbasis env; jika memakai SSO Google pemilik (`riowijayanto1992@gmail.com`) yang dikunci `BOOTSTRAPPED_ADMIN_EMAIL`, variabel ini dapat dikosongkan. Jika disetel, tidak boleh memakai password default/lemah dan harus ≥ kebijakan password. |
| `ARFF_ADMIN_EMAIL` | `MISSING` | **OPTIONAL** *(Default: `admin@cgk.arff.id`)* | `server/services/authService.ts:91` | Hanya dibaca bila `ARFF_ADMIN_PASSWORD` disetel. Tidak memengaruhi akun SSO pemilik (`BOOTSTRAPPED_ADMIN_EMAIL`). |
| `GEMINI_API_KEY` | `PRESENT` | **NOT USED** *(AI Provider `BLOCKED`)* | `.env.example:2` *(tidak dirujuk di `server/`/`src/`)* | Tidak dihubungkan ke aplikasi; `UnconfiguredAiProvider` tetap aktif. |
| `FIREBASE_PROJECT_ID` | `MISSING` | **NOT USED** | `.env.example:15` *(tidak dirujuk di `server/`/`src/`)* | Tidak dipakai karena Admin SDK membaca `firebase-applet-config.json`. |
| `GOOGLE_APPLICATION_CREDENTIALS` | `MISSING` | **NOT USED** *(Memakai ADC)* | Tidak dirujuk di kode | Runtime menggunakan ADC standar tanpa file key JSON (sesuai praktik terbaik keamanan). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` / `SMTP_PASS`, `SMTP_FROM` | `MISSING` | **NOT USED** *(Fitur SMTP belum diimplementasi)* | Tidak ada referensi `SMTP_*` di source code; `smtpDeliveryEnabled: false` hardcoded di `server/store/memoryStore.ts:75` dan `src/firebase/dataService.ts:527,1433` | Pengiriman email reset password berjalan pada mode `manual_admin_only`. Tidak perlu menyiapkan secret SMTP sampai fitur email dirancang dan disetujui. |
| `DISABLE_HMR` | — | **OPTIONAL** *(Dev platform)* | `vite.config.ts:45,47` | Pengaturan dev server AI Studio. |
| `VITE_*` berisi secret | `NONE` | — | Tidak ditemukan | Tidak ada secret backend bocor ke bundle frontend. |

**Temuan Ketidakkonsistenan `.env.example`:**
- Belum mencantumkan `SESSION_SECRET`.
- Komentar baris 10–11 masih menyebut formulir klaim admin interaktif lama yang telah dihapus pada Remediasi Fase 2.
- Mencantumkan `GEMINI_API_KEY` dan `FIREBASE_PROJECT_ID` yang saat ini belum digunakan.

### 3.3 Kondisi Aktual Tata Kelola RBAC (`BLK-003`)

- **Lokasi flag:** `shared/types.ts:99` (`isDraftGovernance: boolean`) dan `shared/rbac.ts` (seluruh 10 role: `system_administrator`, `department_head`, `arff_supervisor`, `operational_officer`, `safety_risk_officer`, `exercise_controller`, `evaluator`, `planning_budget_officer`, `auditor`, `management_viewer` bernilai `true`).
- **Jumlah izin:** **18 kode izin** (`15` dasar Tahap 1 + `3` izin `exercises.*`).
- **Catatan UI/API:** `GET /api/rbac/roles` mengembalikan `isDraftGovernance` ke klien, namun **belum ada** penanda visual/verifikasi persetujuan formal berjejak audit (saat ini nilai masih statis di source code).
- **Kepatuhan Gate 0:** **0 perubahan** dilakukan pada role, permission, maupun flag `isDraftGovernance`.

### 3.4 Ringkasan Empat Komponen Eksternal (`BLK-004`)

Seluruh 4 komponen tetap berstatus **`BLOCKED`**:
1. **AI Provider (RAG Generatif):** `UnconfiguredAiProvider` aktif (mode kutipan deterministik, 0 biaya API, tidak mengirim dokumen ke eksternal).
2. **Malware Scanner:** `malwareScanningEnabled: false`, setiap unggahan dikarantina (`QUARANTINED`, `PENDING_INTEGRATION`).
3. **OCR Engine:** `ocrEngineStatus: 'BLOCKED_NOT_INSTALLED'`, dokumen pindai diberi status jujur `OCR_REQUIRED` (tanpa teks palsu).
4. **Firebase Storage Rules:** Draf `/storage.rules` telah menyelaraskan 8 peran unggah & batas `10 MB`, namun **belum dideploy** di Firebase Console dan `allow read` (`storage.rules:54-58`) belum memeriksa atribut `isRestricted`.

---

## 4. Peta Eksekusi & Change Approval Gates

Seluruh perubahan infrastruktur, kode, atau aktivasi **dihentikan di Gate 0** sampai persetujuan eksplisit Project Owner diterima:

| Gate | Cakupan | Dokumen Keluaran | Tindakan Memerlukan Otorisasi | Status |
|---|---|---|---|---|
| **Gate 0** | Audit read-only & rencana remediasi blocker | `ARFF-GOMS-PRODUCTION-BLOCKER-REMEDIATION-PLAN.md` *(dokumen ini)* | Tidak ada (read-only) | **SELESAI — Menunggu Persetujuan** |
| **Gate 1** | Panduan IAM manual `roles/datastore.user`, pemisahan service account preview vs. produksi, pengujian Firestore terisolasi, & rekomendasi penutupan fallback diam-diam/rollback `503` | `ARFF-GOMS-FIRESTORE-LIVE-ACTIVATION-REPORT.md` | Grant IAM manual oleh Project Owner/GCP Admin; persetujuan uji tulis terisolasi & perbaikan kode adaptor | Menunggu Gate 0 |
| **Gate 2** | Panduan konfigurasi `SESSION_SECRET`, `ARFF_ADMIN_EMAIL`/`ARFF_ADMIN_PASSWORD`, status SMTP (`NOT USED`), dan pembaruan `.env.example` | `ARFF-GOMS-RUNTIME-SECRET-CONFIGURATION-REPORT.md` | Penyetelan secret oleh administrator lingkungan pada secret manager | Menunggu Gate 0/1 |
| **Gate 3** | Paket pengesahan formal matriks RBAC 10×18 & rekomendasi mekanisme pengesahan `isDraftGovernance` | `ARFF-GOMS-RBAC-FORMAL-APPROVAL-PACKAGE.md` | Tanda tangan tertulis Project Owner / pejabat berwenang ARFF | Menunggu Gate 0 |
| **Gate 4** | Rencana aktivasi bertahap, biaya, kontrol keamanan, & rollback untuk 4 komponen eksternal (`BLOCKED`) | `ARFF-GOMS-EXTERNAL-COMPONENT-ACTIVATION-PLAN.md` | Keputusan terpisah per komponen (InfoSec/Legal/Arff/Owner) | Menunggu Gate 0 |
| **Gate 5** | Validasi operasional internal terbatas (termasuk 63+ uji regresi, persistensi live pasca-IAM, dan keputusan akhir kesiapan) | `ARFF-GOMS-INTERNAL-OPERATIONAL-VALIDATION-REPORT.md` | Persetujuan jadwal uji internal & akun/data uji non-sensitif | Menunggu Gate 1–3 |

---

## 5. Daftar Keputusan yang Diminta dari Project Owner (Sebelum Gate 1)

1. **Konfirmasi Cakupan Gate 1–4:** Apakah Anda menyetujui rencana ini untuk melanjutkan penyusunan dokumen **Gate 1** (panduan IAM & uji Firestore), **Gate 2** (panduan konfigurasi secret), **Gate 3** (paket pengesahan RBAC), dan **Gate 4** (rencana 4 komponen eksternal) secara bertahap?
2. **Konfirmasi Service Account Preview vs. Produksi:** Apakah pemberian `roles/datastore.user` akan dilakukan **terlebih dahulu** pada service account preview (`ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com`) untuk pengujian internal terbatas di `gen-lang-client-0975147263`, dan apakah Anda berencana memakai proyek Firebase/database terpisah untuk produksi?
3. **Konfirmasi Strategi Admin Awal:** Apakah login administrator awal cukup menggunakan akun SSO Google pemilik (`riowijayanto1992@gmail.com`), atau Anda juga memerlukan akun lokal berbasis `ARFF_ADMIN_EMAIL` / `ARFF_ADMIN_PASSWORD`?
4. **Konfirmasi Kebijakan Fallback Produksi:** Apakah Anda menyetujui rencana perbaikan kode (pada fase implementasi yang disetujui nanti) agar `NODE_ENV=production` menolak berjalan dengan `in-memory-local-adapter` diam-diam, mewajibkan `SESSION_SECRET`, melakukan *rollback* RAM saat tulis Firestore gagal (`503`), dan membungkus `/api/auth` ke `flushStage2Writes`?
5. **Konfirmasi Status SMTP & `checkRevoked`:** Apakah mode reset password tetap `manual_admin_only` (tanpa SMTP untuk saat ini), dan apakah `roles/firebaseauth.viewer` (`checkRevoked=true`) ingin diaktifkan atau ditunda?

---

## 6. Kepatuhan & Batasan

- **Perubahan pada Gate 0:** **0** file source code, **0** aturan RBAC, **0** rules Firestore/Storage, **0** peran IAM, **0** nilai secret, dan **0** deployment diubah.
- **Keamanan Secret:** Tidak ada nilai secret, token, atau private key yang dibaca, dicetak, atau ditulis dalam dokumen ini.
- **Tahap 3 (*Safety & Risk Management*):** **BELUM DIMULAI** dan tidak akan dimulai sebelum seluruh prasyarat wajib diselesaikan dan disetujui.
