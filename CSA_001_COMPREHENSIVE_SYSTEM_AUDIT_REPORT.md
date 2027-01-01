# ARFF CORE — CSA-001 Comprehensive System Audit Report

**Program:** ARFF CORE — Comprehensive System Audit (`CSA-001`)  
**Airport / Organization:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)  
**Audit Date:** `2026-12-29`  
**Mode:** **READ-ONLY AUDIT** (`USD 0`, 0 modifikasi kode/database/config/auth/frozen baseline)  
**Basis Bukti:** Inspeksi statis kode, `firestore.rules`, `storage.rules`, `server/app.ts`, `server/middleware/requestContext.ts`, `server/services/knowledgeService.ts`, `src/App.tsx`, `vite.config.ts`, `package.json`, hasil `bun audit --json`, `tsc --noEmit`, `vite build`, regresi `790/790 PASS`, serta verifikasi SHA-256.

---

## Domain 1 — System Architecture & Module Integration (`PASS` — Non-Production Isolated)
- **Struktur Monorepo:** `81` berkas `server/`, `61` berkas `src/`, `22` berkas `shared/`, `42` berkas `tests/`.
- **Boundary Backend:** `server/app.ts` memasang `10` router inti (`/api/auth`, `/api/users`, `/api/rbac`, `/api/audit`, `/api/documents`, `/api/exercises`, `/api/regulatory`, `/api/sop`, `/api/knowledge`, `/api/system`) dan **tidak** memasang satu pun rute sintetis `CR-AEP-001` (`aepWorkspaceRoutes.ts` hanya hidup secara terisolasi dengan fail-closed guard `403 SYNTHETIC_MODULE_BLOCKED_IN_PRODUCTION`).
- **Build Target Gap (`NOT VERIFIED` untuk static deploy preview):** `vite.config.ts` hanya mendefinisikan default entry `index.html`; `11` berkas `aep-*-preview.html` tidak dikonfigurasi sebagai multi-page Rollup input, sehingga hanya tersedia melalui dev/preview server dan bukan output `dist/`.
- **Kualitas Pola Penanganan Error:** Centralized error handler di `server/app.ts:254-324` menormalisasi `PersistenceWriteError` (`503`), `AppError`, `ZodError` (`400`), `MulterError` (`400`), dan fallback `500` tanpa membocorkan stack trace.

## Domain 2 — Authentication, RBAC & Security (`BLOCKED`)
- **Kontrol Positif Terverifikasi:**
  - `server/app.ts:71-72,95`: `trust proxy = 1`, `x-powered-by` nonaktif, batas payload JSON `1mb`.
  - `server/app.ts:124-134`: Fail-closed `SESSION_SECRET_NOT_CONFIGURED` (`503`) di produksi.
  - `server/middleware/requestContext.ts`: `X-Correlation-Id` ber-regex, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Strict-Transport-Security` (HTTPS), serta CORS strict same-origin / `APP_URL` (bukan wildcard `*`).
  - `firestore.rules`: Default-deny global (`allow read, write: if false;`), kewajiban `email_verified == true`, `allowlisted == true`, `accountStatus == 'active'`, `'CGK' in airportScope`, immutable `admins/{uid}`, append-only `audit_logs`, dan validasi skema `hasOnly(...)`.
  - Pencarian pola berbahaya (`dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `rejectUnauthorized: false`) di `server/`, `src/`, `shared/`: **`0` temuan**.
- **Gap & Blocker Terverifikasi:**
  - **`SEC-BYPASS-01` (P0 Pre-Prod):** Bypass non-prod `allowQuarantineBypassForVerifiedText=true` masih perlu penutupan desain keamanan pra-produksi.
  - **`SEC-BYPASS-02` (P0 Pre-Prod):** Pencatatan metadata audit bypass belum lengkap (`metadata: {}`).
  - **`SEC-BYPASS-03` (P1 Latent — terkonfirmasi di kode):** `server/services/knowledgeService.ts:566` mengekspresikan `malwareScanStatus: versionCleanVerified || this.store.config.malwareScanningEnabled ? 'CLEAN' : 'SKIPPED_TEST_TEXT'`, sehingga dokumen tanpa `versionCleanVerified` dapat tercap `CLEAN` saat flag `malwareScanningEnabled` aktif.
  - **`SEC-BYPASS-04` (P2):** Skema `SopDocument` belum memiliki `confidentialityLevel`/`isRestricted`.
  - **`SEC-BYPASS-05` (P2):** Otoritas bypass memakai izin proxy `documents.delete`.
  - **Missing Global CSP Header:** Belum ada header `Content-Security-Policy` global pada `server/middleware/requestContext.ts`.
  - **Runtime Security Pending IT/SOC:** Corporate malware scanner nyata dan OS sandbox isolasi parser belum tersedia (`productionSandboxReady = false`); `PPTX` tetap `DISABLED`.

## Domain 3 — Database, Persistence & Data Integrity (`BLOCKED`)
- **Kontrol Positif:** `Stage2FirestoreSync` menerapkan `requireStrictPersistence` (`503 PERSISTENCE_UNAVAILABLE`) dan `runInWriteBatchWithRollback` (`flushStage2Writes`) dengan rollback delta terukur.
- **Gap Produksi:**
  - Seluruh modul `CR-AEP-001` (Inc. 01–12) masih **in-memory / sintetis** dan belum memiliki persistensi database produksi maupun Firestore rules.
  - `storage.rules` secara eksplisit berstatus **`BLOCKED — MANUAL CONSOLE ACTIVATION REQUIRED (NOT PUBLISHED)`**; dukungan lintas-layanan `firestore.get()` terhadap named DB ID `ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3` wajib diuji di Firebase Rules Playground.
  - Backup/restore drill otomatis dan verifikasi SLA retensi produksi: **`NOT TESTED`**.

## Domain 4 — Functional Coverage & Navigation (`PASS` — Core; Modules Partial)
- **Rute Aktif di `src/App.tsx`:** `/dashboard`, `/users`, `/audit-trail`, `/documents`, `/profile`, `/roles`, `/settings`, `/modules/exercise-management`, `/modules/regulatory-knowledge` (masing-masing dilindungi `can(...)` + `AccessDenied` fallback).
- **Modul Placeholder (`Planned` / `In Development`):**
  - `/modules/safety-risk-management` (`Planned`)
  - `/modules/budget-planning` (`In Development`)
  - `/modules/readiness-compliance` (`Planned`)
- **Gap Navigasi:** Routing memakai React state lokal (`useState<string>('/dashboard')`), belum tersinkronisasi dengan URL browser (`history`/deep-linking, masuk backlog `UX-10`).

## Domain 5 — UI/UX Desktop & Mobile (`NOT TESTED`)
- Pengujian visual aktual di browser desktop maupun mobile (sidebar, mobile drawer, responsivitas tabel/modal, grafik pure SVG Intelligence, cetak `A4` AAR, dan tampilan visual sapaan WIB + jam digital teal `#00C8C8`): **`NOT TESTED — NO LIVE BROWSER TOOL`**.
- Logika zona waktu `Asia/Jakarta` (Pagi/Siang/Sore/Malam), format `HH:mm:ss WIB`, dan timer cleanup pada `DashboardPage.tsx` terverifikasi via unit & static test (`AEP12-013`, `AEP12-016`: `PASS`).
- Backlog `UX-06..UX-11` (`DEFERRED`) tetap tercatat.

## Domain 6 — Regulatory Compliance & Knowledge Governance (`BLOCKED`)
- Referensi primer terverifikasi pada Inc. 10: `ICAO Annex 14 Vol I (9th Ed., Amdt 17 & 18)`, `Doc 9137 Part 7 (2nd Ed. 1991)`, `UU 1/2009` (diubah `UU 6/2023` & `UU 21/2025`), `PM 95/2021` (berlaku), `PM 83/2017` (`revoked`, digantikan `PM 95/2021`), dan `KP 172/2017` (catatan `KP 321/2018`).
- Prinsip kejujuran data **`NO DATA`** ditegakkan (tidak ada skor akurasi palsu; `ISS-EXT-002` tertutup di kode, `extractionQualityScore` = `null` saat tidak terukur).
- **Gap:** AEP & SOP internal CGK tetap **`PENDING_INTERNAL_CGK_SOURCE`**; verifikasi teks klausul rinci `UU 1/2009`, `PM 95/2021`, dan `KP 172/2017` tetap **`PENDING_VERIFICATION`**.

## Domain 7 — Performance & Dependency Security (`PASS` w/ Observations)
- **Dependency Audit (`bun audit --json`):** **`{}` (`0` kerentanan)**.
- **Package Hygiene (`PASS` w/ Note):** `19` dependencies, `9` devDependencies. Catatan: `@google/genai`, `eslint`, `@firebase/eslint-plugin-security-rules`, `@types/multer`, `vite`, `@vitejs/plugin-react`, dan `@tailwindcss/vite` berada di `dependencies` alih-alih `devDependencies` (memperbesar jejak instalasi produksi bila menggunakan `npm/bun install --prod`).
- **Bundle Size (`vite build`):** **`dist/assets/index-CiT5nYuB.js` = `1,559.26 kB` (`gzip: 413.38 kB`)** — melampaui peringatan 500 kB Vite karena belum ada dynamic `import()` / code-splitting per halaman. CSS: `65.00 kB` (`gzip: 12.50 kB`). Build time: `1.44 s`.
- **Load / Stress Testing:** **`NOT TESTED`**.

## Domain 8 — Frozen Baseline & Checksum Integrity (`PASS`)
- `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json` (`91697f0f6b6a6abd822b3b957a3581ebc2aeca06a05e2974a7ed66406f37584b`):
  - `priorManifests`: **`12/12 MATCH`**
  - `isolatedPreviews`: **`11/11 MATCH`**
  - `preservedCore`: **`8/8 MATCH`**
- `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`: **`19/20 MATCH`** (deviasi terkendali tunggal `package.json` baris 13 `scripts.test`).
- `CR_AEP_001_INC11_DEVIATION_MANIFEST.json`: **`7/7 MATCH`**.
- `CR_AEP_001_INC12_CHECKSUM_MANIFEST.json`: **`20/20 MATCH`**.
- Regresi penuh terbaru: **`790/790 PASS`** (`23 suites`, `0 fail`, `0 skipped`).

## Domain 9 — Technical Debt & Open Issues (`HIGH DEBT` — Managed)
- **Ukuran Berkas Monolitik (UI):** `KnowledgePlatformPage.tsx` (`2,143` baris), `ExerciseManagementPage.tsx` (`1,750` baris), `DocumentManagementPage.tsx` (`1,352` baris), `DashboardPage.tsx` (`1,229` baris) — perlu modularisasi terencana (termasuk `UX-11`).
- **Komentar Usang:** `server/services/factualQualityEvaluator.ts:8` masih menyebut `ISS-EXT-002` terbuka di `knowledgeService.ts:559` padahal kode telah memakai `factualSummary.extractionQualityScore`.
- **Runtime Start Script (`NOT VERIFIED` di container prod):** `package.json` memakai `"start": "node server.ts"` (memerlukan Node dengan type-stripping aktif atau langkah kompilasi ke JS sebelum deployment produksi).

## Domain 10 — Production Readiness & Development Roadmap (`BLOCKED`)
- Aplikasi berstatus **`CR-AEP-001: DEVELOPMENT COMPLETED — NON-PRODUCTION ONLY`**.
- **`PRODUCTION READINESS — BLOCKED.`**
- **`STAGE 04: NOT AUTHORIZED.`**
- Detail prasyarat, remediasi, dan usulan peta jalan 2027 dirinci pada dokumen pendamping `CSA_001_SECURITY_REMEDIATION_ROADMAP.md`, `CSA_001_PROPOSED_STAGE_04_07_MASTER_ROADMAP_2027.md`, dan `CSA_001_PRIORITIZED_OWNER_DECISION_REGISTER.md`.
