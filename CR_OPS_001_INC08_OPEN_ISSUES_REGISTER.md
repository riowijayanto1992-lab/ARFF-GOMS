# ARFF CORE — CR-OPS-001
## INCREMENT 08 — OPEN ISSUES REGISTER
**Resource & Budget Planning (LOCAL SYNTHETIC ONLY — USD 0)**

- **Tanggal:** 2026-12-31
- **Status Produksi:** `PRODUCTION READINESS — BLOCKED`

---

## 1. Isu Baru Increment 08 (`OPS-INC08-01..04`)

| ID | Status | Ringkasan | Tindak Lanjut |
| --- | --- | --- | --- |
| `OPS-INC08-01` | OPEN | Harga satuan, nilai RKA, dan realisasi aktual CGK belum tersedia (`SYNTH_UNIT` non-moneter saja). | Tunggu otorisasi data finansial resmi dari Project Owner & divisi Keuangan. |
| `OPS-INC08-02` | OPEN | Baseline regulasi & teknis perencanaan kebutuhan sumber daya belum terverifikasi (`REG-SYNC-01`). | Seluruh kebutuhan tetap `INDETERMINATE` sampai CR regulasi terpisah disetujui. |
| `OPS-INC08-03` | OPEN | Integrasi ERP/GL, E-Procurement, Corporate RKAP, dan Fixed Asset masih berupa kontrak pasif offline. | Aktivasi hanya melalui CR integrasi terotorisasi dengan keamanan & persetujuan biaya. |
| `OPS-INC08-04` | OPEN | Router `/server/routes/opsBudgetRoutes.ts` dan preview `/ops-budget-preview.html` sengaja terisolasi (belum dipasang pada `server/app.ts` / `src/App.tsx`). | Integrasi shell utama dilakukan pada increment integrasi yang diotorisasi Project Owner. |

## 2. Isu Terbuka Sebelumnya yang Dipertahankan (100% Utuh)

- `INFRA-MALWARE-01`
- `INFRA-SANDBOX-01`
- `STORAGE-RULES-01`
- `AEP-ACCESS-01`
- `REG-GAP-01..09`
- `REG-SYNC-01`
- `QA-VIS-01` (Visual UAT: `NOT TESTED`)
- `SEC-CSP-01/02`
- `DEP-AUDIT-01` (`3 moderate`, `2` dev-tooling packages: `minimatch` `GHSA-p9q2-3w37-w9wr` & `GHSA-69rp-mmxg-f33g`, `@isaacs/nonrecursive-glob-match` `GHSA-69rp-mmxg-f33g`)
- `PERF-ENV-01`
- `UX-AAR-01/02`
- `OPS-INC01-01..04`
- `OPS-INC02-01..06`
- `OPS-INC03-01..04`
- `OPS-INC04-01..04`
- `OPS-INC05-01..04`
- `OPS-INC06-01..04`
- `OPS-INC07-01..04`
