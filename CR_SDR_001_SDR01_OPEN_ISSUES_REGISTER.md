# ARFF CORE — CR-SDR-001
## SDR-01 — OPEN ISSUES REGISTER
**Regulatory Knowledge Architecture (LOCAL SYNTHETIC ONLY — USD 0)**

- **Tanggal:** 2026-12-31
- **Status Produksi:** `PRODUCTION READINESS — BLOCKED`

---

## 1. Isu Baru `SDR-01` (`SDR-01-01..04`)

| ID | Status | Ringkasan | Tindak Lanjut |
| --- | --- | --- | --- |
| `SDR-01-01` | OPEN | Isi pasal regulasi aktual (`ICAO`, `PR-DJPU 06/2026`, dll.) & dokumen internal `CGK` belum boleh dimuat (`OD-SDR-07`). | Gunakan placeholder sintetis sampai `REG-SYNC-01` & otorisasi data internal diterbitkan. |
| `SDR-01-02` | OPEN | Adaptor *automated regulatory feed* (`AUTOMATED_REGULATORY_FEED_PORT`) baru berupa kontrak pasif extensible (`OD-SDR-03`). | Aktivasi hanya melalui CR terpisah dengan izin hukum & keamanan jaringan. |
| `SDR-01-03` | OPEN | Generative AI & renderer editable `PPTX → DOCX → XLSX → PDF` masih berupa kontrak port; dependency baru memerlukan approval terpisah (`OD-SDR-04`, `OD-SDR-05`). | Dijadwalkan bertahap pada `SDR-06`–`SDR-10` setelah otorisasi Owner. |
| `SDR-01-04` | OPEN | Router `/server/routes/sdrRegulatoryRoutes.ts` & preview `/sdr-regulatory-preview.html` sengaja terisolasi (belum dipasang pada `server/app.ts` / `src/App.tsx`). | Integrasi ke shell utama dijadwalkan pada `SDR-02` / `SDR-14`. |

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
- `OPS-INC01-01..04` s.d. `OPS-INC08-01..04` (`CR-OPS-001 Inc. 09–11: ON HOLD`)
