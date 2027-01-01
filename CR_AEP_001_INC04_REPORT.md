# ARFF CORE — CR-AEP-001 Increment 04
## Master Scenario Events List (MSEL) Report

- **Program:** `CR-AEP-001` — AI Emergency Exercise Planning, Simulation & Evaluation System
- **Organisasi / Lokasi:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)
- **Keputusan Project Owner:** Inc. 03–03B (`ACCEPTED WITH CONDITIONS`) · Inc. 04 (`APPROVED`) · Inc. 05 (`NOT AUTHORIZED`)
- **Mode:** Non-Production Synthetic Only · **Additional Budget:** **`USD 0`**
- **Tanggal:** `2026-12-28`
- **Production Readiness:** **`BLOCKED`**

---

## 1. Ringkasan Implementasi

Seluruh modul dibangun terisolasi dan aditif (**tidak** dipasang pada `server/app.ts` beku, **tidak** mengubah `shared/rbac.ts`, `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`, maupun modul Increment 01–03B):

1. **Kontrak, Validator DAG & Helper Konversi (`shared/aepMsel.ts`):**
   - Pengelolaan `eventId`, timeline (`offsetMinutes` / `T+mm`), `phase`, `eventKind` (`primary_inject`, `contingency_inject`, `decision_point`, `escalation`, `recovery_termination`), trigger (`time_based`, `condition_based`, `event_dependent`, `manual_controller`), kanal simulasi, controller, peran peserta, instansi terkait, `expectedActions`, `objectiveCodes`, `evaluationCriteriaCodes`, dan `dependsOnEventIds`.
   - Validator `validateMselEventGraph()`: mendeteksi duplikasi ID/sequence, event di luar durasi, missing expected action/agency/role, unknown objective/criteria ref, kontingensi tanpa target atau kondisi aktivasi, self-dependency, missing dependency, konflik kausalitas timeline, serta **siklus dependensi (Kahn topological sort)**.
   - Integrasi murni: `buildMselPayloadFromScenario()` (Scenario Builder Inc. 02) dan `buildMselPayloadFromGeneratedDraft()` (Scenario Generator Inc. 03), lengkap dengan baseline contingency inject sintetis dan disclaimer **`MSEL SIMULASI / HANYA UNTUK LATIHAN — BUKAN INSTRUKSI OPERASIONAL DARURAT`**.
   - RBAC granular & *backward-compatible* (`AEP_MSEL_RBAC_MATRIX`, `hasAepMselCapability`).
2. **Service Terintegrasi (`server/services/aep/aepMselService.ts`):**
   - Terintegrasi dengan `AepMasterDataService` (Inc. 01), `AepScenarioBuilderService` (Inc. 02), dan `AepScenarioGeneratorService` (Inc. 03).
   - Validasi seluruh kode referensi Master Data non-arsip, pewarisan klasifikasi kerahasiaan (`L3_RESTRICTED` / `L4_CONFIDENTIAL`) + larangan downgrade + isolasi baca.
   - Proteksi `SYNTHETIC` ketat (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`), penyaringan prompt-injection/skrip (`PROMPT_INJECTION_DETECTED`).
   - Versioning *immutable* (`v1 approved -> v2 draft`), alur tinjauan manusia dengan **SoD wajib** (`SOD_VIOLATION`), gerbang persetujuan pimpinan (*executive approval*), reopen draf ditolak, arsip *immutable*, integritas snapshot SHA-256, audit wajib dengan rollback saat gagal, serta ekspor CSV aman (*formula-injection neutralized*).
3. **Router Express Terisolasi (`server/routes/aepMselRoutes.ts`):** tidak dipasang pada `server/app.ts` beku.
4. **Isolated Interactive Preview (`/aep-msel-builder-preview.html` + `src/pages/aep/AepMselBuilderPreview.tsx`):**
   - Data sintetis dengan banner `SYNTHETIC` & disclaimer latihan yang jelas.
   - Pengalih aktor simulasi (memperagakan RBAC, isolasi kerahasiaan, dan SoD secara langsung), impor dari Generator sintetis atau draf manual, filter & pencarian timeline, form tambah/hapus event (termasuk kontingensi & dependensi), panel validasi graf topologis, kontrol versi & persetujuan, ekspor CSV aman, dan jejak audit.
5. **Test Suite (`tests/crAep001.inc04.msel.test.ts`):** `AEP4-001` s/d `AEP4-022`.

---

## 2. Acceptance Criteria

| Kriteria | Status | Bukti |
| :--- | :---: | :--- |
| Baseline `596/596` terverifikasi & rollback snapshot dibuat | **PASS** | `CR_002F` `19/20`, `Inc. 03B` `3/3`, snapshot `docs/archive/pre-cr-aep-001-inc4-snapshot/` |
| Integrasi Scenario Builder (Inc. 02) & Scenario Generator (Inc. 03) | **PASS** | `AEP4-002`, `AEP4-003` |
| Event ID, timeline, trigger, controller, peserta, instansi, expected actions, objectives, criteria | **PASS** | `AEP4-001`, `AEP4-004`, `AEP4-008`, `AEP4-022` |
| Sequencing, dependency DAG, deteksi siklus & kontingensi | **PASS** | `AEP4-004` s/d `AEP4-007` |
| Versioning, human approval, RBAC, SoD, executive gate, confidentiality & audit rollback | **PASS** | `AEP4-012` s/d `AEP4-018`, `AEP4-020` |
| Guard `SYNTHETIC`, prompt-injection, CSV formula neutralization & HTTP router | **PASS** | `AEP4-010`, `AEP4-011`, `AEP4-019`, `AEP4-021` |
| Isolated interactive preview (desktop/mobile layout) | **IMPLEMENTED (Visual NOT TESTED)** | `/aep-msel-builder-preview.html` |

---

## 3. Hasil Pengujian, Build, Audit & Checksum

- **Full Sequential Regression (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`618 / 618 PASS`** (`15` suites, `0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `84123.38 ms`).
- **Inc. 04 Targeted Post-Patch (`tests/crAep001.inc04.msel.test.ts`):** **`22 / 22 PASS`** (`0 fail`, `1180.64 ms`). *(Verifikasi akhir pasca penyesuaian tipe `Record<string, string[]>` pada `AppError` details.)*
- **TypeScript (`tsc --noEmit`):** **`PASS`** (`0` error).
- **Production Build (`vite build`):** **`PASS`**.
- **Dependency Audit (`bun audit --json`):** **`{}`** (`0` kerentanan, **`0` dependency baru**, `deps: 19`, `devDeps: 9`, `bun.lock` identik).
- **Integritas Baseline:** `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` (`9cadcbeb...`) **tidak ditimpa** (`19/20 MATCH`, hanya `package.json` baris `scripts.test` — tercatat di `CR_AEP_001_INC04_DEVIATION_MANIFEST.json`). `server/services/parserIsolationService.ts` dan `tests/cr002e.parserIsolation.test.ts` tidak berubah.

---

## 4. Rollback Snapshot

- **Direktori:** `docs/archive/pre-cr-aep-001-inc4-snapshot/`
- **Checksum:** `docs/archive/pre-cr-aep-001-inc4-snapshot/SNAPSHOT_SHA256.txt`
- **Prosedur:** hapus berkas baru Inc. 04 (`shared/aepMsel.ts`, `server/services/aep/aepMselService.ts`, `server/routes/aepMselRoutes.ts`, `aep-msel-builder-preview.html`, `src/pages/aep/mselPreviewMain.tsx`, `src/pages/aep/AepMselBuilderPreview.tsx`, `tests/crAep001.inc04.msel.test.ts`) dan pulihkan `package.json.bak` ke `package.json`.

---

## 5. Remaining Blockers & Open Issues

- **SEC-BYPASS-01 / 02 / 03 / 04 / 05:** `OPEN`
- **ISS-EXT-003:** `OPEN`
- **Corporate Malware Scanner & Production OS Sandbox:** `PENDING IT/SOC` (`productionSandboxReady: false`)
- **Visual Desktop/Mobile Verification:** `NOT TESTED`
- **Actual Document Processing:** `BLOCKED` · **PPTX Upload:** `DISABLED`
- **UX-06 s/d UX-11:** `DEFERRED`
- **Increment 05, Live AI API, OCR, Vector Indexing, Active DB Mutation, Storage Rules Publication, Cloud/Billing, Deployment:** **`NOT AUTHORIZED`**

---

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
