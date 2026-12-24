# REQUIREMENTS TRACEABILITY MATRIX (RTM) — ARFF-GOMS CGK (PASCA TAHAP 2)

- **Proyek:** ARFF-GOMS CGK — PT Angkasa Pura Indonesia (`CGK/WIII`)
- **Acuan Audit:** `ARFF-GOMS-POST-STAGE-2-INTEGRATION-AUDIT.md`
- **Mode:** *Audit-Only Mode* (diverifikasi terhadap repositori aktual dan eksekusi pengujian tanggal 22 Desember 2026)

---

## 1. Regresi Tahap 1 (`REG-001` s.d. `REG-015`)

| ID | Kebutuhan / Pengujian | Komponen / Bukti Aktual | Hasil Tes / Verifikasi | Status | Temuan Terkait |
|---|---|---|---|---|---|
| **REG-001** | Firebase Authentication | `src/context/AuthContext.tsx`, `src/firebase/dataService.ts:416-555` | Implementasi `signInWithPopup` & `syncFirebasePrincipal` terverifikasi; login interaktif Google prod tidak dieksekusi di audit mode | **PARTIALLY VERIFIED** | `INC4-006` |
| **REG-002** | Backend Session | `server/routes/authRoutes.ts`, `server/services/authService.ts`, `server/security/tokens.ts` | Sesi backend berjalan di `MemoryStore` dengan secret *ephemeral* jika `SESSION_SECRET` tidak disetel; hilang saat restart | **PARTIALLY VERIFIED** | `INC4-002` |
| **REG-003** | HttpOnly Cookie | `server/security/cookies.ts:30-43` | Flag `HttpOnly` aktif, namun raw token **juga** dikembalikan di JSON body & dikirim via `Authorization: Bearer` | **FAILED** | `INC4-001`, `INC4-005` |
| **REG-004** | CSRF Protection | `server/middleware/authenticate.ts:17-25`, `server/security/cookies.ts:69-86` | Fail-closed bila `Origin` kosong, tetapi menerima sembarang `X-Requested-With` non-kosong & dilewati saat header Bearer dikirim | **PARTIALLY VERIFIED** | `INC4-001`, `INC4-004` |
| **REG-005** | RBAC Baseline Tahap 1 | `shared/rbac.ts` vs `docs/03-database-and-rbac.md` | 10 role × 15 izin baseline identik (**0 drift**); 3 izin latihan tambahan selaras `firestore.rules` | **VERIFIED** | — |
| **REG-006** | UID Binding | `server/services/authService.ts:54,105`, `src/firebase/dataService.ts:416-555` | Konsisten di dalam masing-masing store, namun **berbeda lintas store** (`firebase_uid` vs `usr_<uuid>`) | **PARTIALLY VERIFIED** | `INC4-007` |
| **REG-007** | Airport Scope (`CGK`) | `server/middleware/authenticate.ts:138-162`, `firestore.rules` | Spoofing `x-airport-code` / `?airportCode=` ditolak | **VERIFIED** | — |
| **REG-008** | Audit Trail | `server/services/auditService.ts`, `src/firebase/dataService.ts` | Event utama tercatat & disanitasi; celah pada ekspor CSV latihan, `OCR_REQUIRED`, dan `refreshUser()` | **PARTIALLY VERIFIED** | `INC2-004`, `INC4-006`, `INC5-005` |
| **REG-009** | Audit Integrity | `server/services/auditService.ts`, `firestore.rules` | Append-only di Express & Firestore rules; penulisan audit Firebase setelah operasi data (non-atomik) | **PARTIALLY VERIFIED** | `INC2-005` |
| **REG-010** | Document Management | `server/services/documentService.ts`, `src/firebase/dataService.ts:1019-1045` | Express memvalidasi *magic bytes*/MIME/10 MB; jalur Firebase belum memvalidasi & `storage.rules` belum aktif | **PARTIALLY VERIFIED** | `INC5-001`, `INC5-002`, `INC5-006` |
| **REG-011** | Document Versioning | `server/services/documentService.ts:259-368`, `storage.rules:18` | Riwayat versi tidak ditimpa; `storage.rules` memblokir `update, delete` | **VERIFIED** | — |
| **REG-012** | Delete Approval | `server/services/documentService.ts:506-624`, `firestore.rules:508-512` | Alur persetujuan berjalan di Express, namun `firestore.rules` membolehkan `isAdmin()` mengubah status dokumen tanpa `deletion_requested` | **PARTIALLY VERIFIED** | `INC1-002` |
| **REG-013** | Admin Security | `server/services/authService.ts:86-121`, `GET /api/auth/status` | Live status menunjukkan `bootstrapRequired: true`, `envAdminConfigured: false` — endpoint `/bootstrap` terbuka | **FAILED** | `INC1-001`, `INC4-003` |
| **REG-014** | Build Regression | `vite build` (`compile_applet`) | Lulus; bundle JS 2.53 MB, CSS 48 KB, hero JPG 789 KB ada di `dist/` | **VERIFIED** | `INC6-001` |
| **REG-015** | TypeScript Regression | `npx tsc --noEmit` | Lulus (0 galat tipe) | **VERIFIED** | — |

---

## 2. Modul Manajemen Latihan Darurat (`EX-RTM`)

| ID | Kebutuhan Fungsional / Keamanan | Lokasi Implementasi | Status | Temuan Terkait |
|---|---|---|---|---|
| **EX-01** | Struktur data & skenario AEP | `server/services/exerciseService.ts`, `src/firebase/dataService.ts`, `firebase-blueprint.json` | **VERIFIED** | `INC2-006` |
| **EX-02** | Penjadwalan latihan PKP-PK | `server/services/exerciseService.ts`, `src/pages/ExerciseManagementPage.tsx` | **PARTIALLY VERIFIED** | `INC2-006` |
| **EX-03** | Pencatatan kehadiran & integritas agregat | `firestore.rules:599-603`, `src/firebase/dataService.ts:1738-1866` | **FAILED** | `INC2-001` |
| **EX-04** | Workflow status & persetujuan penyelesaian (`selesai`) | `server/services/exerciseService.ts:429`, `src/firebase/dataService.ts:1671`, `ExerciseManagementPage.tsx:838-870` | **FAILED** | `INC2-002` |
| **EX-05** | Dokumen, log pelaksanaan, AAR, temuan, evaluasi & rekomendasi | Belum tersedia pada schema/service | **NOT VERIFIED** | `INC2-003` |
| **EX-06** | Audit trail & ekspor CSV kehadiran | `src/firebase/dataService.ts:1914-1925` | **PARTIALLY VERIFIED** | `INC2-004`, `INC2-005` |
| **EX-07** | Isolasi `CGK` & RBAC `exercises.*` | `shared/rbac.ts`, `firestore.rules`, `server/routes/exerciseRoutes.ts` | **VERIFIED** | — |
| **EX-08** | Cakupan pengujian otomatis Firestore | `tests/stage2.acceptance.test.ts` (`EX-T01..T07`) | **PARTIALLY VERIFIED** | `INC2-007` |

---

## 3. Tahap 2 — Regulasi & Pustaka Pengetahuan (`ST2-RTM`)

| ID | Tab / Kebutuhan | Lokasi Implementasi | Status | Temuan Terkait |
|---|---|---|---|---|
| **ST2-01** | Tab 1: Dasbor Regulasi (statistik & status) | `server/services/knowledgeService.ts:140-155`, `KnowledgePlatformPage.tsx` | **PARTIALLY VERIFIED** | `INC3-003` (data RAM) |
| **ST2-02** | Tab 2: Pustaka Regulasi & SHA-256 duplikasi | `server/services/regulatoryService.ts`, `server/routes/regulatoryRoutes.ts` | **PARTIALLY VERIFIED** | `INC3-002` (bypass status), cek duplikat hanya `currentVersion` |
| **ST2-03** | Tab 3: Manajemen SOP & larangan *self-approval* | `server/services/sopService.ts` | **PARTIALLY VERIFIED** | `INC3-005..010` |
| **ST2-04** | Tab 4: Monitor Pemrosesan (gate malware & OCR) | `server/services/knowledgeService.ts:161-380`, `knowledgeRoutes.ts:40-81` | **PARTIALLY VERIFIED** | `INC5-004`, `INC5-005`, kebocoran metadata `listJobs` |
| **ST2-05** | Tab 5: Asisten Pengetahuan (sitasi & mode deterministik) | `server/services/aiProvider.ts`, `knowledgeService.ts`, `KnowledgeAssistantTab.tsx` | **PARTIALLY VERIFIED** | `INC3-010`, `INC5-003` (AI `BLOCKED`), double-fetch |
| **ST2-06** | Tab 6: Perbandingan Regulasi & kontrol `isRestricted` | `server/routes/regulatoryRoutes.ts:124,133`, `comparisonService.ts:265-285`, `RegulatoryComparisonTab.tsx` | **FAILED** | `INC3-001` |
| **ST2-07** | Tab 7: Pencarian Cerdas & isolasi chunk `DRAFT` | `server/services/knowledgeService.ts:456` | **FAILED** | `INC3-004` |
| **ST2-08** | Akses lintas autentikasi (Google Firebase SSO → Tahap 2) | `src/pages/KnowledgePlatformPage.tsx:198-228` | **FAILED** | `INC0-001`, `INC3-003`, `INC4-007` |

---

## 4. Komponen Eksternal & Kepatuhan Operasional (`EXT-RTM`)

| ID | Komponen | Bukti | Status |
|---|---|---|---|
| **EXT-01** | AI Provider (`@google/genai` / Vertex AI / Azure / Self-Hosted) | `server/services/aiProvider.ts:30-50`, `STAGE_2_AI_PROVIDER_ASSESSMENT.md` | **BLOCKED** |
| **EXT-02** | Malware Scanner (Antivirus terintegrasi) | `server/store/memoryStore.ts:73`, `knowledgeService.ts:151,233-270` | **BLOCKED** |
| **EXT-03** | OCR Engine (PDF pindai Bahasa Indonesia) | `knowledgeService.ts:152,273-298`, `package.json` | **BLOCKED** |
| **EXT-04** | Firebase Storage Rules (Console deploy & hardening) | `/storage.rules:1-26`, `firebase-applet-config.json:7` | **BLOCKED** |
| **EXT-05** | SMTP / Pengiriman Email Reset Password | `GET /api/auth/status` (`smtpDeliveryEnabled: false`) | **BLOCKED** |
| **EXT-06** | Pengesahan Resmi Matriks RBAC oleh Project Owner | `docs/06-stage1-completion-report.md:7` | **BLOCKED** |

---

## 5. Kesiapan Non-Fungsional & Keamanan (`NFR-RTM`)

| ID | Aspek | Bukti Aktual | Status | Temuan Terkait |
|---|---|---|---|---|
| **NFR-01** | Baseline Latensi API Lokal | `/api/system/health` `1.43–2.41 ms`; `/api/auth/status` `3.13 ms` | **VERIFIED** *(lokal)* | — |
| **NFR-02** | Header Keamanan HTTP | `nosniff`, `no-referrer`, `Permissions-Policy`, tanpa `x-powered-by`; minus HSTS & CSP | **PARTIALLY VERIFIED** | `INC6-002` |
| **NFR-03** | Sanitasi Error & Audit | Error handler terpusat (`server/app.ts:108-166`), `sanitizeForAudit()`, `escapeCsvCell()` | **VERIFIED** | `INC6-004` |
| **NFR-04** | Ukuran Bundle & Aset Produksi | JS tunggal `2.53 MB`, CSS `48 KB`, hero JPG `789 KB` | **PARTIALLY VERIFIED** | `INC6-001` |
| **NFR-05** | Rate Limiting & Brute-Force Protection | Tidak ada pada `/bootstrap`, `/login`, `/password-reset-request` | **FAILED** | `INC4-003` |
| **NFR-06** | Restart Resilience & Graceful Shutdown | `MemoryStore` volatil; `server.ts` tanpa `SIGTERM`/`SIGINT` | **FAILED** | `INC4-002`, `INC6-003` |
| **NFR-07** | Audit Kerentanan Dependensi (SBOM/`npm audit`) | Belum dijalankan | **NOT VERIFIED** | `INC6-005` |
