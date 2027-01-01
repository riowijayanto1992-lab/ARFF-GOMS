# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 00 — FUNCTIONAL ARCHITECTURE, DATA MODEL, RBAC, WORKFLOW & INTEGRATION MAP

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 00 — Project Charter & Architecture`** |
| **Status Dokumen** | **`PLANNING DRAFT — NO IMPLEMENTATION`** |
| **Tanggal** | `2026-12-30` |
| **Perubahan Kode / DB / Dependency** | **`0`** |

---

## 1. Arsitektur Fungsional (`CR-OPS-001`)

Mengikuti pola arsitektur **`CR-STAB-001`** (`React.lazy()`, chunk splitting `< 500 kB`, backend Express fail-closed, `shared/*` murni *browser-safe*), modul `CR-OPS-001` disusun dalam **4 lapisan terisolasi**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ PRESENTATION LAYER (Lazy-Loaded SPA Routes — Isolated from Initial Boot)│
│  • Operational Master Data   • Personnel & Roster   • Fleet & Equipment │
│  • Extinguishing Agents      • Inspections & CMMS   • RFF Category View │
│  • Ops Reports & Budget (/modules/budget-planning)                      │
│  • Compliance & Readiness Dashboard (/modules/readiness-compliance)     │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ REST JSON / Strict Zod / Auth Cookie
┌────────────────────────────────────▼────────────────────────────────────┐
│ API & SECURITY BOUNDARY (Express — Fail-Closed Server-Side AuthZ)       │
│  • /api/ops/* (diisolasi; tidak dipasang ke server/app.ts sebelum izin) │
│  • authenticate + hasOpsCapability() + airportScope + SoD + L1–L4 Gate  │
│  • Audit Trail Immutable (ops.*) + Correlation ID + CSV Sanitization    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ Domain Ports (Zero Hard External Deps)
┌────────────────────────────────────▼────────────────────────────────────┐
│ DOMAIN SERVICES & DETERMINISTIC ENGINES (No AI API)                     │
│  • OpsMasterService    • OpsPersonnelRosterService  • OpsAssetService   │
│  • OpsAgentService     • OpsInspectionCmmsService   • OpsCategoryEngine │
│  • OpsReportService    • OpsBudgetService           • OpsReadinessAgg   │
│  • Reused Existing: AuditService, DocumentService, ConfigService        │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ Anti-Corruption Layer (Read-Only Ports)
┌────────────────────────────────────▼────────────────────────────────────┐
│ PERSISTENCE & EXTERNAL BOUNDARIES (Decoupled — No Direct Coupling)      │
│  • Active Mode: In-Memory / Synthetic Adapter (Non-Production Only)     │
│  • Future Cloud Adapter: Firestore Collections (ops_*) — NOT ACTIVE     │
│  • Passive Ports: CR-AEP-001 | ARFF ACADEMY | WHMS | AVIS (Contractual) │
└─────────────────────────────────────────────────────────────────────────┘
```

**Catatan Performa:** Seluruh halaman dan kontrak `CR-OPS-001` wajib di-load secara **`React.lazy()`** agar tidak menaikkan *initial eager JS+CSS payload* (`441.69 kB` per `CR-STAB-001 Inc. 04`, batas `< 500 kB`).

---

## 2. Desain Model Data Konseptual (Target — Belum Dibuat di Database)

Seluruh entitas operasional **wajib** mewarisi *envelope* tata kelola standar **`OpsAuditEnvelope`**:
- `recordId`, `code`, `airportCode` (isolasi multi-bandara; `CGK` hanya untuk placeholder lingkungan)
- `confidentialityLevel`: `'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_RESTRICTED' | 'L4_CONFIDENTIAL'`
- `dataOrigin`: `'SYNTHETIC' | 'ACTUAL'` *(terkunci ke `'SYNTHETIC'` sampai data aktual diotorisasi)*
- `isOfficialCgkData`: `false` *(hard-coded `false` pada mode sintetis)*
- `sourceVerificationStatus`: `'SYNTHETIC_PLACEHOLDER' | 'VERIFIED_OFFICIAL_SOURCE' | 'PENDING_INTERNAL_CGK_SOURCE'`
- `approvalStatus`, `version`, `snapshotSha256`, `createdByUid`, `reviewedByUid`, `createdAt`, `updatedAt`

### Entitas Inti per Domain

| Koleksi Konseptual (`ops_*`) | Atribut Kunci (Ringkas — Tanpa Nilai Aktual CGK) | Relasi |
|---|---|---|
| `ops_stations` | `stationId`, `name`, `zoneType`, `status`, `notes` | 1..N ke `vehicles`, `roster_entries`, `agent_tanks` |
| `ops_master_refs` | `domain` (`vehicle_type`, `equipment_class`, `agent_type`, `service_code`, `cost_center`), `code`, `label`, `active` | Referensi seluruh domain `ops_*` |
| `ops_personnel_profiles` | `personnelId`, `linkedUserUid?`, `employeeCode`, `unitCode`, `operationalRole`, `stationId`, `qualificationSummaryRef?` *(read-only stub dari `ARFF ACADEMY`)*, `availabilityStatus` | Relasi ke `UserRecord` (opsional, **tanpa duplikasi akun**) |
| `ops_shift_templates` & `ops_roster_entries` | `rosterId`, `shiftDate`, `shiftCode`, `stationId`, `personnelId`, `assignedPost`, `attendanceStatus`, `swapRequestId?`, `approvedByUid?` | Referensi `ops_personnel_profiles` & `ops_stations` |
| `ops_vehicles` | `vehicleId`, `callSign`, `vehicleClass`, `stationId`, `serviceabilityStatus` (`serviceable` / `limited` / `unserviceable` / `out_of_service`), `meterReading`, `manualDocumentIds[]`, `extAssetRefAvis?` | Tautan opsional ke `documents` (manual `TEC`) & referensi pasif `AVIS` |
| `ops_equipment` | `equipmentId`, `assetTag`, `equipmentClass`, `assignedVehicleId?`, `stationId`, `serviceabilityStatus`, `calibrationDueDate?`, `extAssetRefAvis?` | Dapat terpasang pada kendaraan atau stasiun |
| `ops_extinguishing_agents` & `ops_agent_transactions` | `batchId`, `agentCategory` (`water` / `principal_foam` / `complementary`), `locationRef`, `unitMeasure`, `quantityRecorded`, `reserveStatus`, `expiryDate?`, `qualityTestStatus`, `txType` (`receipt` / `issue` / `drill_use` / `incident_use` / `adjustment` / `disposal`), `whmsItemRef?` | *Append-only ledger* untuk audit stok; referensi pasif ke `WHMS` |
| `ops_inspection_templates` & `ops_inspections` | `inspectionId`, `templateCode`, `targetType` (`vehicle` / `equipment` / `agent` / `station`), `targetId`, `frequency` (`daily`/`shift`/`weekly`/`monthly`), `checklistItems[]`, `overallOutcome`, `evidenceDocumentIds[]`, `defectIds[]` | Memicu `ops_defects` → dapat membuka `ops_work_orders` |
| `ops_defects` & `ops_work_orders` | `workOrderId`, `type` (`preventive`/`corrective`), `priority`, `assetType`, `assetId`, `defectId?`, `assignedUnit`, `downtimeStartAt?`, `downtimeEndAt?`, `partsRefWhms[]`, `status`, `verifiedByUid?` | SoD: pelaksana ≠ verifikator *Return-to-Service* |
| `ops_rff_category_snapshots` | `snapshotId`, `ruleSetVersionRef` *(wajib merujuk klausul terverifikasi)*, `computedCategory`, `declaredOperationalCategory`, `agentSufficiencyStatus`, `remissionFlag`, `dataCompleteness` (`complete` / `incomplete_no_data`), `isActualCompliance: false` | *Snapshot* deterministik baca-saja dari `vehicles`, `agents`, `roster` |
| `ops_budget_plans` | `budgetId`, `fiscalYear`, `costCenter`, `category` (`maintenance`/`agent`/`equipment`/`training_support`/`other`), `plannedAmount`, `currency` (`IDR`/`USD`), `justificationRef`, `linkedWorkOrderIds[]`, `status` | Mengaktifkan `/modules/budget-planning` (tanpa eksekusi ERP/pembayaran) |
| `ops_operational_reports` | `reportId`, `reportType` (`daily_shift`/`fleet_readiness`/`agent_ledger`/`maintenance_summary`/`compliance_digest`), `periodStart`, `periodEnd`, `payloadHash`, `generatedByUid` | Ekspor CSV aman + cetak A4 |
| `ops_compliance_records` | Mengadopsi kontrak `shared/aepCompliance.ts` (`requirementId`, `effectiveStatus`, `evidenceTraceIds[]`, `gapSeverity`, `humanReviewed`) | Memblokir regulasi `revoked` & klaim `compliant_actual` saat `SYNTHETIC` |

---

## 3. Rancangan RBAC Berlapis (*Zero Mutation* pada `shared/rbac.ts`)

Mengikuti pola **`CR-AEP-001` (`hasAepCapability`)**, `CR-OPS-001` menambahkan lapisan otorisasi **`OPS_GRANULAR_RBAC_MATRIX`** (`hasOpsCapability(principal, capability)`) yang memverifikasi **tiga hal sekaligus** (*defense in depth*):
1. `principal.permissions` mengandung *base frozen permission* (`shared/rbac.ts`).
2. Definisi kanonik peran (`getRolePermissions(role)`) juga mengandung *base permission* tersebut.
3. Peran tercantum dalam `allowedRoles` khusus kapabilitas + lolos cek `airportScope` + lolos cek `L1–L4` + lolos SoD (`maker !== checker`).

| Kelompok Kapabilitas (`ops.*`) | Base Frozen Permission | Peran yang Diizinkan (Rancangan Awal — `isDraftGovernance: true`) | Catatan SoD / Kerahasiaan |
|---|---|---|---|
| `ops.read` | `dashboard.read` | Seluruh 10 peran (`CGK` sesuai `airportScope`) | Hanya `L1–L2`; `L3–L4` wajib `ops.restricted_read` |
| `ops.restricted_read` | `documents.update` | `system_administrator`, `department_head`, `arff_supervisor`, `safety_risk_officer`, `planning_budget_officer` | Diperlukan untuk data sensitif `L3–L4` |
| `ops.master.manage` / `submit` | `settings.update` / `documents.update` | `system_administrator`, `department_head`, `arff_supervisor` | `ops.master.approve`: `system_administrator`, `department_head` (`maker !== checker`) |
| `ops.roster.manage` | `exercises.manage` *(draf sementara; lihat `OD-OPS-02`)* | `system_administrator`, `department_head`, `arff_supervisor` | Pertukaran shift wajib disetujui penyelia berbeda |
| `ops.asset.manage` | `documents.update` *(draf; lihat `OD-OPS-02`)* | `system_administrator`, `department_head`, `arff_supervisor` | Perubahan status `out_of_service` wajib tercatat di audit trail |
| `ops.agent.tx` | `documents.upload` | `system_administrator`, `department_head`, `arff_supervisor`, `operational_officer` | Koreksi/adjustment stok (`ops.agent.adjust_approve`) wajib SoD |
| `ops.inspection.submit` | `documents.upload` | `system_administrator`, `department_head`, `arff_supervisor`, `operational_officer` | Defek kritis otomatis memunculkan peringatan ke penyelia |
| `ops.maintenance.manage` | `documents.update` | `system_administrator`, `department_head`, `arff_supervisor` | `ops.maintenance.verify_rts` (*Return-to-Service*): wajib **`maker !== checker`** |
| `ops.category.override_ack` | `documents.delete` *(JANGAN dipakai sebagai proxy — wajib `requireGovernanceAction()`!)* | `department_head`, `safety_risk_officer`, `system_administrator` | Mengikuti pelajaran **`CR-STAB-001 Inc. 01/02`** (anti proxy `documents.delete`) |
| `ops.budget.manage` / `approve` | `documents.update` (kelola) / *governance action* (setuju) | Kelola: `planning_budget_officer`, `department_head`; Setuju: `department_head`, `system_administrator` | `maker !== checker` |
| `ops.compliance.review` | `exercises.manage` | `safety_risk_officer`, `department_head`, `system_administrator` | Data `SYNTHETIC` dilarang ditandai `compliant_actual` |
| `ops.export` | `audit.export` / `dashboard.read` | `auditor`, `management_viewer`, `department_head`, `system_administrator`, `safety_risk_officer`, `planning_budget_officer` | CSV *formula-injection neutralized* |

> **Pelajaran `CR-STAB-001` (Wajib):** `CR-OPS-001` **dilarang** memakai `documents.delete` sebagai *permission proxy* untuk persetujuan operasional. Jika Project Owner menyetujui perluasan `shared/rbac.ts` (`OD-OPS-02`), *permission* operasional eksplisit (`ops.*`) akan ditambahkan pada CR terpisah.

---

## 4. Alur Kerja Kunci (*Core Workflows*)

1. **Siklus Inspeksi → Defek → Maintenance → Return-to-Service (RTS):**
   `Checklist Shift (Officer)` → `[Pass]` *(status tetap Serviceable)* | `[Fail/Defect]` → `ops_defects` (`open`) → `[Jika kritis]` otomatis usulan penurunan status armada (`limited`/`unserviceable`) & evaluasi ulang `ops_rff_category_snapshots` → `Work Order CM` → `Perbaikan Selesai (pending_verification)` → **Verifikasi Independen Penyelia (`maker !== checker`)** → `RTS` → status kembali `Serviceable`.
2. **Siklus Ledger Bahan Pemadam (Append-Only):**
   `Penerimaan / Uji Mutu / Pemakaian` → validasi kuantitas (`≥ 0`, anti-negatif), *batch/expiry* → catat `ops_agent_transactions` (immutable) → hitung ulang saldo deterministik. Penyesuaian (*stock opname*) wajib melalui antrean `pending_approval` → SoD.
3. **Siklus Pergantian Shift / Roster:**
   `Jadwal Draf (Supervisor)` → `Publikasi` → `[Permintaan Tukar Shift]` → `Verifikasi Kesiapan Kompetensi (read-only)` → `Persetujuan Penyelia (SoD)` → `Snapshot Shift Harian`.
4. **Siklus Evaluasi Kategori PKP-PK (Strict `NO DATA`):**
   Ambil *snapshot* `vehicles (serviceable)` + `agents (valid & non-expired)` + `roster (on_duty)` → jika salah satu input **`NULL`/belum diverifikasi** atau **rule set belum terverifikasi**, hasil wajib **`NO DATA / INCOMPLETE`** *(bukan asumsi kategori)*.

---

## 5. Peta Integrasi & Batas Eksternal (*Decoupled — Zero Direct Dependency*)

| Sistem Terkait | Arah Data | Kontrak / Pola Integrasi | Aturan Batas (Tanpa Ketergantungan Langsung) |
|---|---|---|---|
| **`CR-AEP-001`** *(Internal, Frozen)* | `CR-OPS-001` → `CR-AEP-001` (**Read-Only Snapshot**) | `OpsReadinessSnapshotPort` (mengirim ringkasan anonim/agregat status kelaikan jika diaktifkan di masa depan) | `CR-OPS-001` **tidak memutasi** data latihan `CR-AEP-001`; *exercise CAPA* tetap terpisah dari *ops work orders*. |
| **`ARFF ACADEMY`** *(Eksternal / Masa Depan)* | `ARFF ACADEMY` → `CR-OPS-001` (**Optional Import Port**) | `QualificationStatusPort` (`employeeCode`, `competencyCode`, `validityStatus`: `valid`/`expiring`/`expired`/`unknown`, `expiresAt`) | **`ARFF ACADEMY` adalah *System of Record* pelatihan, sertifikasi, & lisensi.** Jika port tidak tersedia/offline, `CR-OPS-001` menampilkan `STATUS_UNAVAILABLE` (fail-closed untuk klaim kualifikasi) dan tetap beroperasi untuk manajemen aset/stok. |
| **`WHMS`** *(Warehouse Management System — Eksternal)* | Dua arah **melalui event/referensi pasif** | `MaterialStockReferencePort` (`whmsItemRef`, `requestRef`, `receiptRef`) | **`WHMS` adalah *System of Record* pergudangan umum & pengadaan/PO.** `CR-OPS-001` hanya melacak **persediaan siap operasi di pos PKP-PK** (*operational readiness stock* bahan pemadam & suku cadang terpasang) tanpa sinkronisasi ERP real-time. |
| **`AVIS`** *(Airport Vehicle/Asset Inspection System — Eksternal)* | Dua arah **melalui referensi ID pasif** | `ExternalAssetInspectionPort` (`extAssetRefAvis`, `lastSyncTimestamp`, `inspectionSummaryRef`) | **`AVIS` (jika aktif di lingkungan bandara) tetap mengelola inspeksi/telemetri vendor eksternal.** `CR-OPS-001` tidak bergantung pada ketersediaan API `AVIS` dan menandai status eksternal sebagai `NOT_INTEGRATED` sampai kontrak API resmi & otorisasi IT/SOC disahkan. |
| **Modul Internal Existing (`documents`, `regulatory-knowledge`, `audit-trail`)** | Internal langsung (Reused) | `DocumentService`, `RegulatoryService`, `AuditService` | Tetap menghormati gate keamanan (`INFRA-MALWARE-01`, `INFRA-SANDBOX-01`, `STORAGE-RULES-01`), `L1–L4`, dan *immutable audit*. |

> **Status Seluruh Port Eksternal (`ARFF ACADEMY`, `WHMS`, `AVIS`):** **`CONTRACT DEFINED — NOT INTEGRATED`** (nol panggilan jaringan keluar, nol API key, nol biaya tambahan).

---

**Increment 01–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
