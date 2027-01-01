# ARFF CORE — CR-AEP-001 Increment 02 Report
## Exercise Scenario Builder (Non-Production Synthetic Only)

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Organisasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Increment:** **Increment 02 — Exercise Scenario Builder**
- **Status Increment 01:** `ACCEPTED WITH CONDITIONS`
- **Anggaran Tambahan:** **`USD 0`**
- **Mode Lingkungan:** `NON-PRODUCTION SYNTHETIC ONLY`
- **AI API:** **`DISABLED`** (`DISABLED_SYNTHETIC_MANUAL`)
- **Production Readiness:** **`BLOCKED`**
- **Increment 03:** **`NOT AUTHORIZED`**

---

## 1. Controlled Deviation (`package.json`) & Integritas Baseline Beku

- **Dokumen Deviasi:** `CR_AEP_001_PACKAGE_JSON_DEVIATION.md`
- **Manifest Beku:** `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` **tidak ditimpa / tidak diubah**.
- **Verifikasi `diff -u`:** Perubahan pada `package.json` hanya menambahkan nama berkas pengujian terisolasi pada baris `scripts.test` (baris 13):
  - Pra-Inc. 02: `... tests/crAep001.inc01.masterData.test.ts`
  - Pasca-Inc. 02: `... tests/crAep001.inc01.masterData.test.ts tests/crAep001.inc02.scenarioBuilder.test.ts`
- **Checksum Baseline Beku (`CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`):** **`19/20 IDENTIK`**, hanya `package.json` berubah sebagai *controlled deviation*. `bun.lock` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`) **identik** (`19` runtime deps, `9` devDeps, **0** dependensi baru).
- **Checksum Increment 01 (`shared/aepMasterData.ts`, `server/services/aep/aepMasterDataService.ts`):** **100% identik** (tidak dimodifikasi).

---

## 2. Deliverable Implementasi (Seluruhnya Aditif & Terisolasi)

| Berkas | SHA-256 | Peran |
| :--- | :--- | :--- |
| `shared/aepScenarioBuilder.ts` | `529802ea884780198f1dceaafa7aecba728095f7bd4b72b325e3545d3fa9c26e` | Kontrak 6 bagian skenario, *versioning*, *lifecycle state machine*, RBAC granular *backward-compatible*, validasi kronologi & sanitasi CSV (*browser-safe*). |
| `shared/aepSyntheticFixtures.ts` | `ba7a72346550a1c231dab6e85136b2d40d6bb690bcc43257b73d9afa79162b38` | Katalog referensi sintetis selaras 1:1 dengan kode Increment 01 & 2 seed skenario sintetis (`L2_INTERNAL` `approved` + `L3_RESTRICTED` `in_review`). |
| `server/services/aep/aepScenarioBuilderService.ts` | `22874671360235620d2c6fb8031ec8a2a73c662d6fe640f86735705410ceac35` | Service in-memory terintegrasi read-only dengan `AepMasterDataService` (Inc. 01): validasi referensi & blokir arsip, pewarisan kerahasiaan, *compatibility check*, *auto-supersede* versi baru, SoD, *executive approval gate*, SHA-256 snapshot, audit wajib + rollback, & ekspor CSV aman. |
| `server/routes/aepScenarioBuilderRoutes.ts` | `251d538b69737580bb0f23d344f91f5e82fb4cdf6e5101729a7318a5cddacf3d` | Router Express terisolasi (**tidak dipasang** pada `server/app.ts` beku). |
| `src/pages/aep/AepScenarioBuilderPreview.tsx` | `c00e2ee9d9d753ad9507476dbde0f68def24a968cba99b9454b585a0bff7d31b` | Pratinjau interaktif React 19 terisolasi (memori lokal sintetis) mencakup 6 bagian builder, timeline kronologi interaktif, switcher peran simulasi (RBAC/SoD/kerahasiaan), riwayat versi, audit lokal, dan unduhan CSV aman. |
| `src/pages/aep/previewMain.tsx` | `ebc76cce561130c4e0424b5c7bd54f8bf75f5c15042ecb1661b7274e64bc2489` | Entry point React terisolasi untuk pratinjau (tanpa mengubah `src/main.tsx` atau `src/App.tsx`). |
| `aep-scenario-builder-preview.html` | `67a60a28c89a1b4c23926c8414438794922bce1908558e6bbbae123ab9cefba6` | Halaman HTML Vite standalone (`/aep-scenario-builder-preview.html`, tanpa mengubah `index.html`). |
| `tests/crAep001.inc02.scenarioBuilder.test.ts` | `21549e0c2118170384cca1248b0f210c65301b40192ca4c220e2cb3a4d3c11cf` | Suite penerimaan & keamanan `AEP2-001` s/d `AEP2-022` (22 pengujian). |

---

## 3. Pemenuhan Acceptance Criteria

| Kriteria | Status | Bukti Aktual |
| :--- | :---: | :--- |
| 6 bagian Exercise Scenario Builder lengkap | **PASS** | `AEP2-001`, `AEP2-002` (identitas/tujuan, darurat/pesawat, lokasi/waktu/cuaca/kondisi awal, kronologi, instansi/personel/sumber daya, durasi/kompleksitas/evaluasi). |
| Integrasi master data Increment 01 (tanpa arsip/invalid) | **PASS** | `AEP2-006`, `AEP2-007`, `AEP2-008` (`INVALID_MASTER_REF`, `MASTER_REF_ARCHIVED`, `INCOMPATIBLE_EXERCISE_TYPE`). |
| Versioning, draft revision, reject/reopen, & auto-supersede | **PASS** | `AEP2-013`, `AEP2-014`, `AEP2-018` (`draft -> in_review -> approved -> superseded/archived`). |
| RBAC granular backward-compatible & SoD | **PASS** | `AEP2-011`, `AEP2-012`, `AEP2-015`, `AEP2-016` (10 peran, blokir *forged permissions*, *maker/submitter !== checker*, *executive approval gate*). |
| Kerahasiaan, scope bandara, data sintetis & AI disabled | **PASS** | `AEP2-004`, `AEP2-005`, `AEP2-009`, `AEP2-017` (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`, `AI_API_DISABLED`, `CONFIDENTIALITY_DOWNGRADE_DENIED`, `DOCUMENT_RESTRICTED`, `AIRPORT_SCOPE_DENIED`). |
| Audit trail wajib, rollback, SHA-256 & CSV injection guard | **PASS** | `AEP2-019`, `AEP2-020`, `AEP2-021`. |
| Kontrak HTTP router terisolasi | **PASS** | `AEP2-022` (GET/POST/submit/403 RBAC/409 SoD/200 approve/export CSV). |
| Isolated interactive preview (data sintetis) | **PASS (Compile/Build)** / **`NOT TESTED` (Visual)** | Kompilasi TS & Vite bersih; tangkapan layar aktual `NOT TESTED` karena tidak ada binary browser/Playwright di lingkungan container (`NO_BROWSER_SCREENSHOT_TOOL`). |

---

## 4. Hasil Pengujian & Audit Aktual

- **Increment 02 Targeted (`tests/crAep001.inc02.scenarioBuilder.test.ts`):** **`22 / 22 PASS`** (`0 fail`, `0 skipped`, `2705.63 ms`)
- **Regresi Penuh Berurutan (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`564 / 564 PASS`** (`12 suites`, `26` berkas, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `107640.70 ms`)
- **TypeScript (`tsc --noEmit`):** **`PASS` (`0 errors`)**
- **Build (`vite build`):** **`PASS` (`Build succeeded`)**
- **Audit Dependensi (`bun audit --json`):** **`{}`** (`0` kerentanan; `19` runtime deps, `9` devDeps, **0** dependensi baru)

---

## 5. Rollback Snapshot

- **Lokasi:** `docs/archive/pre-cr-aep-001-inc2-snapshot/MANIFEST.json`
- **Cadangan:** `package.json.bak`, `bun.lock.bak`, `aepMasterData.ts.bak`, `aepMasterDataService.ts.bak`.
- **Prosedur:** Pulihkan `package.json` dari `package.json.bak`, hapus berkas aditif Increment 02, verifikasi checksum terhadap `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`, lalu jalankan ulang pengujian, lint, dan build.

---

## 6. Remaining Blockers & Pembatasan Aktif

- `SEC-BYPASS-01/02/03` & `ISS-EXT-003`: **`OPEN`** (tidak disentuh pada Increment 02).
- `SEC-BYPASS-04` & `SEC-BYPASS-05`: **`OPEN`**.
- Data operasional resmi CGK (AEP CGK/WIII, SOP PKP-PK, armada, kategori RFF, kontak, grid map): **`PENDING_INTERNAL_CGK_SOURCE`**.
- Corporate malware scanner & Production OS Sandbox: **`PENDING IT/SOC`**.
- Visual desktop/mobile & screenshot aktual: **`NOT TESTED` (`NO_BROWSER_SCREENSHOT_TOOL`)**.
- Actual document processing: **`BLOCKED`** · PPTX upload: **`DISABLED`**.
- AI API aktif, dependensi baru, mutasi database aktif, cloud resource, billing, deployment, & **Increment 03**: **`NOT AUTHORIZED`**.
- **Production Readiness: `BLOCKED`.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
