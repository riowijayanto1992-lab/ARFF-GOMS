# ARFF CORE — PROJECT STATUS

**Last Updated:** `2026-12-30`  
**Organization / Airport:** PT Angkasa Pura Indonesia — Soekarno-Hatta International Airport (`CGK / WIII`)  
**Current Change Request:** `CR-STAB-001` *(melanjutkan `CR-AEP-001` & `CR-002F`)*  
**Status:** **`CR-STAB-001: COMPLETED & FROZEN WITH CONDITIONS`**  
**Baseline Freeze V1.0:** **`APPROVED WITH CONDITIONS — NON-PRODUCTION ONLY`** (`CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`)  
**Development Roadmap:** **`8/8 COMPLETED`** (`Inc. 00` – `Inc. 07`; `Inc. 06A`: `DOCUMENTATION COMPLETED — SOURCE ACCESS BLOCKED`)  
**Prior Program (`CR-AEP-001`):** `DEVELOPMENT COMPLETED — NON-PRODUCTION ONLY` (`13/13 COMPLETED`)  
**Additional Budget:** **`USD 0`**

---

## Ringkasan Verifikasi Terakhir (`2026-12-30`)

- **Regresi Penuh (Sequential):** **`819/819 PASS`** (`26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `138,702.82 ms`)
- **TypeScript (`tsc --noEmit`):** **`PASS`** (`0` error; nol perubahan kode pasca-Inc. 07)
- **Production Build (`NODE_ENV=production npm run build`):** **`PASS`** (`27` JS chunks, `0` warnings; entry `35.23 kB`, eager JS `376.46 kB`, eager CSS `65.23 kB`, **total eager JS+CSS `441.69 kB` < `500 kB`**; `firebase-data` & `dataService` 100% lazy)
- **Audit Dependensi (`bun audit --json`):** **`1 moderate`** (`minimatch@11.0.21`, `GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev/lint tooling only via `eslint@10.17.0`; tidak diubah)
- **Rekonsiliasi Frozen Baseline `CR_002F`:** **`16/20 MATCH`** + `4` deviasi terotorisasi (`INC01`–`INC03`) = **`20/20` terekonsiliasi** (`0` deviasi tak terotorisasi)
- **Rekonsiliasi Frozen Baseline `CR_AEP_001`:** **`30/31 MATCH`** (`12/12` manifest lama, `11/11` preview pages, `7/8` core) + `1` deviasi terotorisasi (`server/routes/regulatoryRoutes.ts`, `INC02`) = **`31/31` terekonsiliasi**
- **Manifest Lama (`CR_002F`, `CR_AEP_001`, `INC01`–`INC05`, `INC07`, `CANDIDATE`):** **`9/9 PRESERVED UNCHANGED`**
- **Visual UAT & Live Browser CSP:** **`NOT TESTED`** (`NO_BROWSER_BINARIES` / `NO_HEADLESS_PACKAGES`; checklist 26 butir tersedia)
- **Laporan & Manifest Final:** `CR_STAB_001_FINAL_FREEZE_REPORT.md` & `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json`

---

## Status Otorisasi

- **Authorized:** Mode pratinjau sintetis terisolasi (`NON-PRODUCTION SYNTHETIC ONLY`).
- **NOT AUTHORIZED:** **`Stage 04`**, **`AI API`**, **`actual CGK data`**, **`billing`**, dan **`deployment`**.
- **Production Readiness:** **`PRODUCTION READINESS — BLOCKED.`**

---

## Open Blockers & Gaps (Tetap Aktif)

- `INFRA-MALWARE-01` (**CRITICAL / BLOCKED**): Malware scanner produksi belum aktif (`PENDING IT/SOC`).
- `INFRA-SANDBOX-01` (**CRITICAL / BLOCKED**): OS sandbox isolasi parser belum tersedia (`productionSandboxReady: false`).
- `STORAGE-RULES-01` (**CRITICAL / BLOCKED**): Draf `storage.rules` diperkeras lokal namun **belum dipublikasikan**.
- `AEP-ACCESS-01` (**CRITICAL / `BLOCKED_SOURCE_ACCESS`**): `CGK-AEP-2025-REV00` berstatus **`SOURCE_RECEIVED — PENDING_VALIDATION`** dengan akses isi terblokir; risiko kronologis `AEP-TEMP-01`, `AEP-CLASS-01`, `AEP-SIGN-01`.
- `REG-GAP-01..09` (**CRITICAL / HIGH — OPEN / BLOCKED**): Dokumen internal CGK pending, teks klausul penuh regulasi primer `NOT VERIFIED`, `REG-SYNC-01` (`PR-DJPU 06/2026` vs `shared/aepCompliance.ts`) belum disinkronkan.
- `QA-VIS-01` (**HIGH / `NOT TESTED`**): Visual UAT desktop/tablet/mobile, Lighthouse, CWV & browser load times belum dijalankan.
- `SEC-CSP-01` (**HIGH / OPEN**) & `SEC-CSP-02` (**MEDIUM / OPEN**): CSP HTML masih `Report-Only`; `80+` inline `style={{}}` di 13 file `.tsx`.
- `DEP-AUDIT-01` (**MODERATE / OPEN**): `minimatch@11.0.21` (dev-tooling only).
- `PERF-ENV-01` (**MEDIUM / OPEN**): CI/CD wajib menetapkan `NODE_ENV=production`.
- `UX-AAR-01`, `UX-AAR-02`, `UX-CLK-01`, `UX-DLG-01`, `UX-ERR-01`, `PKG-HYGIENE-01`, `TS-UNUSED-01` (**OPEN**).

**`STOP — WAIT FOR PROJECT OWNER APPROVAL.`**
