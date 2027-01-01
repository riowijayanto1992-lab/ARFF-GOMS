# ARFF CORE — CR-OPS-001
## INCREMENT 08 — IMPLEMENTATION REPORT
**Resource & Budget Planning (LOCAL SYNTHETIC ONLY — USD 0)**

- **Tanggal:** 2026-12-31
- **Status Keputusan Owner:** Increment 07 `ACCEPTED WITH CONDITIONS` · Increment 08 `APPROVED`
- **Lingkungan:** `LOCAL SYNTHETIC ONLY` · Tambahan biaya `USD 0` · Dependency baru `0` · Mutasi database live `0` · Modifikasi frozen baseline `0`
- **Otorisasi Lanjutan:** Increment 09–11 `NOT AUTHORIZED` · Production Readiness `BLOCKED`

---

## 1. Audit Modul Existing & Anti-Duplikasi

Pencarian lintas `shared/`, `server/`, dan `src/` memastikan belum terdapat modul perencanaan sumber daya, RKA, CAPEX/OPEX, penggantian armada/peralatan, atau monitoring realisasi anggaran. Artefak terkait yang digunakan ulang secara **read-only**:
- `shared/rbac.ts`: peran `planning_budget_officer` (tanpa mutasi file frozen).
- Increment 01 (`ops.master_data`): referensi `cost_center` & stasiun.
- Increment 02 (`ops.personnel`): profil personel & status kompetensi.
- Increment 03 (`ops.fleet`): register armada & defek kanonis.
- Increment 04 (`ops.equipment_agent`): register peralatan, batch bahan pemadam & karantina.
- Increment 05 (`ops.maintenance`): work order, RTS & downtime.
- Increment 06 (`ops.readiness`): status kesiapan (`INDETERMINATE`) & trace.
- Increment 07 (`ops.reporting`): laporan operasional disahkan.

## 2. File Baru Terisolasi (9 File — Tanpa Menyentuh `server/app.ts` / `src/App.tsx`)

1. `shared/opsBudget.ts` — kontrak browser-safe (`cr-ops-budget-v1.0`), satuan non-moneter `SYNTH_UNIT`, pemisahan tahap finansial, evaluasi status `INDETERMINATE`, kunci fingerprint anti-double-counting, RBAC layered (tanpa proxy `documents.delete`), dan 4 port eksternal pasif.
2. `server/services/ops/opsBudgetSeed.ts` — seed sintetis deterministik FY `2027` (`bgt_synth_maint_01` `approved_rka` `100 SYNTH_UNIT`, `rlz_synth_01` `40 SYNTH_UNIT`, `bgt_synth_veh_01` `proposed` CAPEX, `bgt_synth_agt_01`, `bgt_synth_per_01`, `bgt_synth_eqp_l3` `L3_RESTRICTED`).
3. `server/services/ops/opsBudgetRepository.ts` — repositori in-memory terisolasi dengan `createSnapshot()`/`restoreSnapshot()`.
4. `server/services/ops/opsBudgetService.ts` — integrasi read-only Inc. 01–07, hard guards anti-transaksi keuangan/pengadaan/klaim resmi CGK, anti-double-counting (`409 BUDGET_DOUBLE_COUNT_CONFLICT`), immutability + revisi `v+1` + rollback non-destruktif + SHA-256 tamper check, SoD maker-checker, audit atomik, dan ekspor CSV aman.
5. `server/routes/opsBudgetRoutes.ts` — Express router terisolasi (tidak dipasang pada `server/app.ts`) dengan Zod `.strict()` dan header `X-Content-Type-Options: nosniff`.
6. `ops-budget-preview.html` — entry HTML preview terisolasi.
7. `src/pages/ops/opsBudgetPreviewMain.tsx` — bootstrap React terisolasi.
8. `src/pages/ops/OpsBudgetPreview.tsx` — preview responsif 5 tab (`Dashboard`, `Rencana & Prioritas`, `CAPEX / OPEX`, `RKA vs Realisasi`, `Tata Kelola`) dengan simulator peran/bandara, filter CAPEX/OPEX, dan unduh CSV aman.
9. `tests/crOps001.inc08.opsBudget.test.ts` — 10 pengujian terpadu (unit, keamanan, integrasi read-only, router HTTP).

## 3. Kontrol Tata Kelola & Pembatasan

- **Tanpa fabrikasi harga/anggaran/realisasi CGK:** seluruh nominal menggunakan satuan non-moneter `SYNTH_UNIT` dengan `isVerifiedPrice: false`, `isOfficialCgkData: false`, `isActualFinancialTransaction: false`, `isActualProcurement: false`.
- **INDETERMINATE tanpa baseline:** setiap kebutuhan tanpa baseline regulasi & harga resmi terverifikasi tetap berstatus `INDETERMINATE`.
- **Anti-konflasi tahap anggaran:** `estimate_draft`, `proposed`, `approved_rka`, dan `realized_synthetic` disimpan dan diagregasi secara terpisah.
- **Anti-double-counting:** fingerprint kanonis per `(fiscalYear, sourceModule, sourceRecordId, budgetClass, planCategory)` menolak duplikasi aktif.
- **Segregation of Duties (SoD):** pembuat/pengaju usulan dilarang mengesahkan RKA; pencatat realisasi dilarang memverifikasi catatannya sendiri.
- **Port eksternal pasif:** `ERP_FINANCE_GL_PORT`, `E_PROCUREMENT_PORT`, `CORPORATE_RKAP_PORT`, dan `ASSET_DEPRECIATION_PORT` berstatus `CONTRACT_DEFINED_NOT_INTEGRATED` (`networkCallsAllowed: false`).
