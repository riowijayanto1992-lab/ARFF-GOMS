# ARFF CORE — CR-AEP-001 Increment 03 Report
## AI Scenario Generator (Non-Production Synthetic Only)

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Organisasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Increment:** **Increment 03 — AI Scenario Generator**
- **Status Increment 02:** `ACCEPTED WITH CONDITIONS`
- **Anggaran Tambahan:** **`USD 0`**
- **Default Provider:** **`UnconfiguredAiProvider`** (`BLOCKED_PROVIDER_APPROVAL_REQUIRED` / `BLOCKED_NO_APPROVED_PROVIDER`)
- **Mode Aktif Non-Produksi:** `DeterministicSyntheticProvider` (opt-in, template deterministik tanpa LLM)
- **Production Readiness:** **`BLOCKED`**
- **Increment 04:** **`NOT AUTHORIZED`**

---

## 1. Klarifikasi `SEC-BYPASS-04` dan `SEC-BYPASS-05` (Sesuai Bukti Kode Aktual)

Seluruh *open issues* `CR-002F` tetap **`OPEN`** dan tidak diubah pada Increment 03:

| ID | Severitas | Status | Lokasi Kode Aktual | Klarifikasi Faktual & Dampak terhadap Increment 03 |
| :--- | :---: | :---: | :--- | :--- |
| **SEC-BYPASS-04** | P2 | **OPEN** | `shared/knowledgeTypes.ts`, `server/services/knowledgeService.ts:241-267` | Entitas `SopDocument` belum memiliki field `confidentialityLevel` / `isRestricted`, sehingga jalur pemrosesan SOP tidak membawa klasifikasi kerahasiaan di skema backend (UI `UX-05` sudah *fail-closed* menampilkan `Belum Diklasifikasikan`). **Isolasi di Inc. 03:** Scenario Generator **tidak** membaca `SopDocument`; hanya mengonsumsi Master Data Increment 01 yang memiliki `confidentialityLevel` eksplisit dan memblokir *downgrade*. |
| **SEC-BYPASS-05** | P2 | **OPEN** | `server/routes/knowledgeRoutes.ts:67` | Otoritas *quarantine bypass* non-produksi menggunakan izin *proxy* `documents.delete` (`req.principal!.permissions.includes('documents.delete')`), bukan izin keamanan khusus. **Isolasi di Inc. 03:** Scenario Generator **tidak** memakai `documents.delete` maupun mekanisme *quarantine bypass* apa pun. |

---

## 2. Integritas Baseline Beku & Controlled Deviation

- **Manifest Beku:** `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` **tidak ditimpa / tidak diubah** (`19/20` SHA-256 identik).
- **Controlled Deviation (`package.json`):** Hanya menambahkan `tests/crAep001.inc03.scenarioGenerator.test.ts` pada baris `scripts.test` (baris 13). `bun.lock` (`569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290`) **identik** (`19` runtime deps, `9` devDeps, **0** dependensi baru).
- **Checksum Increment 01 & 02:**
  - `shared/aepMasterData.ts`: `177ef0723d621505543771f81f70c113f8ec0ada1e760297dbd5a03579f3a3d3` (**IDENTIK**)
  - `shared/aepScenarioBuilder.ts`: `529802ea884780198f1dceaafa7aecba728095f7bd4b72b325e3545d3fa9c26e` (**IDENTIK**)
  - `server/services/aep/aepScenarioBuilderService.ts`: `22874671360235620d2c6fb8031ec8a2a73c662d6fe640f86735705410ceac35` (**IDENTIK**)

---

## 3. Deliverable Implementasi (Aditif & Terisolasi)

| Berkas | SHA-256 | Peran |
| :--- | :--- | :--- |
| `shared/aepScenarioGenerator.ts` | `12fd00c06ab276ee32fddd5eb4734f10f73dc93e417b9221399bcc0ed2355538` | Kontrak generator, watermark AI, *prompt-injection guard*, RBAC granular *backward-compatible*, & engine template sintetis deterministik (*browser-safe*). |
| `server/services/aep/aepScenarioProviders.ts` | `482e8e8cccaa0342be38ec9d2e071d4c17dd594f1f8535d541aeee9b75ca73e5` | `UnconfiguredAiProvider` (**DEFAULT**) & `DeterministicSyntheticProvider` (opt-in, non-LLM). |
| `server/services/aep/aepScenarioGeneratorService.ts` | `141aac097dec3fe61c1c3b81470512204f948973da5d24cb61cf31444017afc5` | Service terintegrasi dengan Inc. 01 (`AepMasterDataService`) & Inc. 02 (`AepScenarioBuilderService`): validasi referensi/arsip, pewarisan kerahasiaan, SoD, *executive approval gate*, promosi draf, SHA-256 digest, & audit wajib + rollback. |
| `server/routes/aepScenarioGeneratorRoutes.ts` | `8ebb7f208b734298ac3e3c38d3a48e87ef566b81f20b6e55d719d3945c633e9d` | Router Express terisolasi (**tidak dipasang** pada `server/app.ts` beku). |
| `src/pages/aep/AepScenarioGeneratorPreview.tsx` | `1fa6d05d756a01f2ce5a154acd19c6e5096bdcd5c03cd4023094c0f68b921b46` | Pratinjau interaktif React 19 terisolasi (default `UnconfiguredAiProvider`, opt-in `DeterministicSyntheticProvider`, *switcher* peran RBAC/SoD, tab draf/kronologi/inject/objectives/audit). |
| `src/pages/aep/generatorPreviewMain.tsx` | `73977263f8866897473ec279e9c21948c74cd29fd939fcd22f2b34c21b05f302` | Entry point React terisolasi untuk pratinjau. |
| `aep-scenario-generator-preview.html` | `fbbe68776bceed9311038827e93c4193bc66250353d635ea903a2d043f6052d7` | Halaman HTML Vite standalone (`/aep-scenario-generator-preview.html`). |
| `tests/crAep001.inc03.scenarioGenerator.test.ts` | `6cdc4afa743eeaa130cd9fb7ab17b486af7611e4d2b11f80af83e5a321c4a476` | Suite pengujian `AEP3-001` s/d `AEP3-020`. |

---

## 4. Pemenuhan Acceptance Criteria

| Kriteria | Status | Bukti Aktual |
| :--- | :---: | :--- |
| `UnconfiguredAiProvider` sebagai **default** (`BLOCKED_PROVIDER_APPROVAL_REQUIRED`) | **PASS** | `AEP3-001`, `AEP3-002`, `AEP3-020` (HTTP `503`). |
| `DeterministicSyntheticProvider` menghasilkan draf, kronologi, usulan inject, *objectives*, & kriteria evaluasi | **PASS** | `AEP3-003`, `AEP3-004`, `AEP3-013` (deterministik, 0 panggilan API AI eksternal, SHA-256 identik). |
| Integrasi Master Data Inc. 01 & Scenario Builder Inc. 02 | **PASS** | `AEP3-007`, `AEP3-008`, `AEP3-010`, `AEP3-012` (menolak kode hilang/arsip/tidak kompatibel; *approved* mempromosikan draf ke Scenario Builder sebagai `draft`). |
| *Human approval*, RBAC granular, SoD, *executive gate*, & audit wajib + rollback | **PASS** | `AEP3-010`, `AEP3-011`, `AEP3-014`, `AEP3-015`, `AEP3-017`, `AEP3-018`. |
| Label `SYNTHETIC`, watermark AI, blokir data resmi CGK, *prompt-injection guard*, & isolasi `L3`/bandara | **PASS** | `AEP3-005`, `AEP3-006`, `AEP3-009`, `AEP3-016`. |
| Kontrak router Express terisolasi | **PASS** | `AEP3-020` (`/providers`, `503` default, `201` sintetis, `/submit`, `409` SoD, `200` approve & promote). |
| Pratinjau interaktif terisolasi | **PASS (Compile/Build)** / **`NOT TESTED` (Visual)** | Kompilasi TS & Vite bersih; screenshot visual `NOT TESTED` (`NO_BROWSER_SCREENSHOT_TOOL`). |

---

## 5. Hasil Pengujian & Audit Aktual

- **Increment 03 Targeted (`tests/crAep001.inc03.scenarioGenerator.test.ts`):** **`20 / 20 PASS`** (`0 fail`, `0 skipped`, `375.41 ms` suite / `3674.39 ms` runner).
- **Regresi Penuh Berurutan (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`582 / 584 PASS`**, **`2 FAIL`** (`13 suites`, `27` berkas, `88038.98 ms`).
  - **Penjelasan Transparan 2 Kegagalan Lingkungan (Bukan Regresi Increment 03):** Kedua kegagalan terjadi pada berkas beku `tests/cr002e.parserIsolation.test.ts` (`ISO-026` dan `ISO-027`). Kernel container host berubah dari `4.19.0-gvisor` menjadi **`Linux 6.18.62`** (teramati dengan `/sys/fs/cgroup/memory` dan `/sys/fs/cgroup/cpu,cpuacct` terpasang aktif), sehingga `probeRuntimeIsolationCapabilities()` mengembalikan `osCgroupMemoryLimit: 'SUPPORTED'` dan `osCgroupCpuQuota: 'SUPPORTED'`, sementara asersi beku mengharapkan `'UNSUPPORTED'`. Berkas pengujian beku **tidak dimodifikasi** untuk menjaga integritas baseline.
- **TypeScript (`tsc --noEmit`):** **`PASS` (`0 errors`)**
- **Build (`vite build`):** **`PASS` (`Build succeeded`)**
- **Audit Dependensi (`bun audit --json`):** **`{}`** (`19` runtime deps, `9` devDeps, **0** dependensi baru)

---

## 6. Rollback Snapshot

- **Lokasi:** `docs/archive/pre-cr-aep-001-inc3-snapshot/MANIFEST.json`
- **Cadangan:** `package.json.bak`, `bun.lock.bak`, `aepMasterData.ts.bak`, `aepScenarioBuilder.ts.bak`, `aepScenarioBuilderService.ts.bak`.

---

## 7. Remaining Blockers & Pembatasan

- `SEC-BYPASS-01/02/03/04/05` & `ISS-EXT-003`: **`OPEN`**.
- `ISO-026` / `ISO-027` (lingkungan host `Linux 6.18.62` mengekspos cgroup v1 memory/cpu): perlu tinjauan terpisah tanpa mengubah baseline beku secara sepihak.
- Data operasional resmi CGK (AEP CGK/WIII, SOP PKP-PK, armada, kategori RFF, kontak, grid map): **`PENDING_INTERNAL_CGK_SOURCE`**.
- Corporate malware scanner & Production OS Sandbox: **`PENDING IT/SOC`**.
- Visual desktop/mobile & screenshot aktual: **`NOT TESTED` (`NO_BROWSER_SCREENSHOT_TOOL`)**.
- Actual document processing: **`BLOCKED`** · PPTX upload: **`DISABLED`**.
- AI API aktif, dependensi baru, mutasi database aktif, cloud, billing, deployment, & **Increment 04**: **`NOT AUTHORIZED`**.
- **Production Readiness: `BLOCKED`.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
