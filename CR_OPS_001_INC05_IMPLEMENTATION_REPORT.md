# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 05 — IMPLEMENTATION REPORT
### Inspection & Maintenance Management (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 05 — Inspection & Maintenance Management`** |
| **Keputusan Project Owner** | `Increment 04: ACCEPTED WITH CONDITIONS` · `Increment 05: APPROVED` |
| **Tanggal** | `2026-12-30` |
| **Lingkungan** | **`LOCAL SYNTHETIC ONLY`** |
| **Biaya Tambahan** | **`USD 0`** |
| **Dependency Baru** | **`0`** |
| **Mutasi Database Live / Frozen Files** | **`0`** |
| **Status Kepatuhan Regulasi** | **`PENDING_REGULATORY_BASELINE`** (`isActualCompliance: false`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Audit Anti-Duplikasi

Pemeriksaan read-only atas `shared/`, `server/services/`, `server/routes/`, dan `src/` memastikan belum ada modul inspeksi harian/periodik, jadwal pemeliharaan, Work Order, uji fungsi/kalibrasi, log downtime, ataupun verifikasi Return-to-Service (RTS) yang dapat terduplikasi. Integrasi read-only dirancang terhadap modul existing tanpa memodifikasi kontrak beku:

- **`Inc. 01` (`OpsMasterDataService`)** — referensi read-only stasiun, kelas aset, kode kelaikan, dan cost center.
- **`Inc. 02` (`OpsPersonnelService`)** — referensi read-only profil teknisi/verifikator sintetis.
- **`Inc. 03` (`OpsFleetService`)** — register defek armada kanonis (`OpsVehicleDefect`) diproyeksikan read-only tanpa tabel defek duplikat.
- **`Inc. 04` (`OpsEquipmentAgentService`)** — register defek & karantina peralatan kanonis (`OpsEquipmentDefectQuarantine`) diproyeksikan read-only tanpa tabel defek duplikat.
- **`DocumentService` (`documents.technical_manual`)** — repositori PDF manual teknis tidak digandakan.
- **`CR-AEP-001` (`aep.exercise_resource`)** — sumber daya latihan tetap terpisah dari pemeliharaan operasional.

---

## 2. Arsitektur & Berkas Baru Terisolasi (9 Berkas)

1. `shared/opsMaintenance.ts` — kontrak browser-safe (tanpa import Node), `OPS_MAINTENANCE_RBAC_MATRIX` (tanpa proxy `documents.delete`), `UnifiedDefectViewItem`, `UnifiedAssetStatusRow`, `OpsMaintenanceDashboardSummary`, state machine jadwal & Work Order, serta daftar port pasif (`AVIS_WORK_ORDER_SYNC`, `WHMS_SPARE_PARTS_REF`, `INC03_FLEET_DEFECT_FEDERATION`, `INC04_EQUIPMENT_DEFECT_FEDERATION`).
2. `server/services/ops/opsMaintenanceSeed.ts` — seed sintetis deterministik dengan `officialIntervalDays: null`, `checklistOrigin: 'SYNTHETIC_PLACEHOLDER'`, dan tautan referensi ke defek kanonis Inc. 03 (`def_synth_01`) & Inc. 04 (`edf_synth_01`) tanpa menggandakan catatan defek.
3. `server/services/ops/opsMaintenanceRepository.ts` — adaptor in-memory terisolasi dengan `createSnapshot()` / `restoreSnapshot()` atomik dan **tanpa tabel penyimpanan defek**.
4. `server/services/ops/opsMaintenanceService.ts` — layanan bisnis terisolasi mencakup federasi defek read-only (`listFederatedDefects`), rekonsiliasi satu sumber status aset konsisten (`getUnifiedAssetStatuses`), inspeksi harian/periodik, Work Order preventif/korektif, uji fungsi & kalibrasi, log downtime, gerbang verifikasi Return-to-Service independen (`decideRtsVerification`), lifecycle jadwal immutable/versioning/rollback/SHA-256, rollback audit atomik (`AUDIT_WRITE_FAILED`), dan ekspor CSV aman (`escapeCsvCell`).
5. `server/routes/opsMaintenanceRoutes.ts` — Express router terisolasi (tidak dipasang ke `server/app.ts`) dengan autentikasi wajib, skema Zod `.strict()`, dan header `X-Content-Type-Options: nosniff` pada ekspor CSV.
6. `ops-maintenance-preview.html` — entry HTML preview terisolasi.
7. `src/pages/ops/opsMaintenancePreviewMain.tsx` — mount React preview terisolasi.
8. `src/pages/ops/OpsMaintenancePreview.tsx` — antarmuka responsif 5 tab (`Dashboard`, `Work Order`, `Defek Terfederasi`, `Verifikasi RTS`, `Tata Kelola`) dengan simulator peran/bandara, tidak dipasang ke `src/App.tsx`, tanpa inline style, tanpa Node imports, dan tanpa pertumbuhan eager CSS (`+0 B`).
9. `tests/crOps001.inc05.opsMaintenance.test.ts` — 9 pengujian komprehensif unit, keamanan, federasi read-only, rekonsiliasi status tunggal, SoD & pemblokiran RTS, lifecycle jadwal, audit rollback, validasi data sintetis, dan HTTP router terisolasi.

---

## 3. Pengendalian Status Aset Tunggal & Gerbang Return-to-Service

- **Federasi Defek Tanpa Duplikasi:** `listFederatedDefects` hanya memproyeksikan catatan kanonis dari Inc. 03 dan Inc. 04 secara read-only (`defectRegisterDuplicated: false`) tanpa mengubah sumbernya.
- **Satu Sumber Status Aset Konsisten:** `getUnifiedAssetStatuses` menerapkan prioritas fail-closed: `quarantined_blocked` → `held_pending_rts` → `in_maintenance_oos` → `unserviceable` → `limited` → `serviceable`. Kegagalan inspeksi harian langsung menahan aset di `in_maintenance_oos`.
- **Workflow Defek → Karantina → Perbaikan → Verifikasi Independen → RTS:** Penyelesaian Work Order tidak pernah langsung mengembalikan aset ke `serviceable`, melainkan memindahkannya ke `held_pending_rts`. Persetujuan RTS (`approved_rts`) menolak aktor yang sama dengan pembuat WO, pelaksana perbaikan, pengaju RTS, maupun pelapor defek (`SOD_VIOLATION`), serta memblokir persetujuan apabila masih terdapat defek kritis terbuka atau uji fungsi/kalibrasi gagal (`RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST`).
- **Kejujuran Data & Interval:** `officialIntervalDays` dikunci secara ketat bernilai `null` (Zod menolak angka dengan `400 VALIDATION_ERROR`), `checklistOrigin: 'SYNTHETIC_PLACEHOLDER'`, `intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE'`, dan `rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE'`.

---

## 4. Verifikasi Keamanan & Pengendalian

- **Pemisahan Tugas & Akses:** RBAC berlapis tanpa proxy `documents.delete`, isolasi `airportScope` fail-closed, pembatasan kerahasiaan `L1–L4` (termasuk filter `L3_RESTRICTED` pada ekspor CSV), serta maker-checker SoD pada persetujuan jadwal dan RTS.
- **Integritas & Jejak Audit:** Jadwal yang disetujui/diarsipkan bersifat immutable dengan hash SHA-256 terverifikasi, revisi `v+1`, rollback non-destruktif, serta rollback atomik repositori apabila pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`).
- **Batas Integrasi Pasif:** Seluruh port eksternal (`AVIS_WORK_ORDER_SYNC`, `WHMS_SPARE_PARTS_REF`, `INC03_FLEET_DEFECT_FEDERATION`, `INC04_EQUIPMENT_DEFECT_FEDERATION`) tetap `CONTRACT_DEFINED_NOT_INTEGRATED` dengan `networkCallsAllowed: false`.

---

**Increment 06–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
