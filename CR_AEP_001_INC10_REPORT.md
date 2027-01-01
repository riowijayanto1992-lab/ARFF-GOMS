# ARFF CORE — CR-AEP-001 Increment 10 Report
## Regulatory Compliance Mapping

- **Program:** ARFF CORE (`CGK / WIII`) — Stage 2
- **Mode:** `NON-PRODUCTION SYNTHETIC ONLY`
- **Additional Budget:** `USD 0`
- **Date:** `2026-12-29`
- **Production Readiness:** **BLOCKED**
- **Increment 11:** **NOT AUTHORIZED**

## 1. Ringkasan Eksekusi
Modul **Regulatory Compliance Mapping** telah diimplementasikan secara terisolasi tanpa memodifikasi `server/app.ts`, `server/routes/regulatoryRoutes.ts`, `shared/rbac.ts`, `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`, `bun.lock`, `parserIsolationService.ts`, maupun artefak Increment 01–09.

Komponen baru:
- `shared/aepCompliance.ts` — Kontrak data, register sumber primer terverifikasi, validator deterministik, kalkulator ringkasan dashboard (`actualCompliantCount` selalu `0` pada mode sintetis), state machine, seed sintetis, serta RBAC granular `aep.compliance.*`.
- `server/services/aep/aepComplianceService.ts` — Layanan pemetaan terisolasi dengan integrasi *read-only* Inc. 01–09, pewarisan klasifikasi kerahasiaan `L3/L4`, impor otomatis *evidence traces* berlabel `SYNTHETIC` non-aktual, proteksi keras (*hard-block*) terhadap klaim kepatuhan aktual dan regulasi dicabut, SoD, *executive approval gate*, versioning *immutable*, *audit rollback*, dan ekspor CSV tahan *formula-injection*.
- `server/routes/aepComplianceRoutes.ts` — Router Express terisolasi (belum di-*mount* pada `server/app.ts`).
- `aep-compliance-preview.html`, `src/pages/aep/compliancePreviewMain.tsx`, `src/pages/aep/AepCompliancePreview.tsx` — Pratinjau interaktif 5 tab terisolasi (Dashboard & Ringkasan, Register Regulasi, Matriks Kepatuhan, Tinjauan & Persetujuan, Audit & Gap).
- `tests/crAep001.inc10.compliance.test.ts` — 22 pengujian penerimaan & keamanan (`AEP10-001..AEP10-022`).

## 2. Sumber Primer Regulasi Terverifikasi (2026-12-29)

| ID | Instrumen | Edisi / Amandemen | Status Keberlakuan | Verifikasi |
|---|---|---|---|---|
| `REG-ICAO-A14-91` | ICAO Annex 14, Vol I (Sec. 9.1 AEP) | 9th Ed. (Jul 2022); Amdt 17 & Amdt 18 (efektif 4 Agu 2025, umum 27 Nov 2025) | `in_force` | `VERIFIED_PUBLIC_SOURCE` |
| `REG-ICAO-A14-92` | ICAO Annex 14, Vol I (Sec. 9.2 RFF) | 9th Ed. (Jul 2022); Amdt 17 & Amdt 18 | `in_force` | `VERIFIED_PUBLIC_SOURCE` |
| `REG-ICAO-9137-P7` | ICAO Doc 9137-AN/898, Part 7 | Second Edition (1991) | `in_force` | `VERIFIED_PUBLIC_SOURCE` |
| `REG-ID-UU-1-2009` | UU No. 1 Tahun 2009 tentang Penerbangan | Diubah sebagian oleh UU 6/2023 & UU 21/2025 | `in_force_amended` | `VERIFIED_PUBLIC_SOURCE` (pasal: `PENDING_VERIFICATION`) |
| `REG-ID-PM-95-2021` | PM 95 Tahun 2021 (CASR Part 139) | Berlaku 28 Des 2021 (mencabut PM 83/2017) | `in_force` | `VERIFIED_PUBLIC_SOURCE` (klausul: `PENDING_VERIFICATION`) |
| `REG-ID-PM-83-2017` | PM 83 Tahun 2017 (CASR Part 139) | Dicabut 28 Des 2021 oleh PM 95/2021 | `revoked` | `VERIFIED_PUBLIC_SOURCE` (deteksi sitasi usang saja) |
| `REG-DJPU-KP-172-2017` | KP 172 Tahun 2017 (DJPU AEP & PKP-PK) | Ditetapkan 18 Jul 2017 (catatan KP 321/2018) | `in_force_amended` | `VERIFIED_PUBLIC_SOURCE` (klausul: `PENDING_VERIFICATION`) |
| `REG-CGK-AEP-INTERNAL` | AEP Resmi CGK / WIII | `PENDING_INTERNAL_CGK_SOURCE` | `pending_internal_source` | `PENDING_INTERNAL_CGK_SOURCE` |
| `REG-CGK-SOP-PKPPK` | SOP Internal PKP-PK / ARFF CGK | `PENDING_INTERNAL_CGK_SOURCE` | `pending_internal_source` | `PENDING_INTERNAL_CGK_SOURCE` |

## 3. Hasil Verifikasi & Integritas
- **Rollback Snapshot:** `docs/archive/pre-cr-aep-001-inc10-snapshot/` (`7` file `.bak` + `SNAPSHOT_SHA256.txt`).
- **Frozen Baseline (`CR_002F_BASELINE_FREEZE_V1_MANIFEST.json`):** `19/20 MATCH` (deviasi terkendali hanya `package.json` baris 13 `scripts.test`).
- **Prior Increment (`CR_AEP_001_INC09_DEVIATION_MANIFEST.json`):** `7/7 MATCH`, `diff: []`.
- **Dependencies:** `19` runtime / `9` dev (tidak berubah); `bun.lock` tetap identik.
- **Targeted Tests (Inc. 10):** `22/22 PASS`.
- **Full Sequential Regression (`--test-concurrency=1`):** `752/752 PASS` (`21 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `120975.20 ms`).
- **TypeScript (`tsc --noEmit`):** PASS (`0` error).
- **Production Build (`vite build`):** PASS.
- **Dependency Audit (`bun audit --json`):** `{}` (`0` temuan).

## 4. Kepatuhan Kejujuran Data & Open Issues
- Tidak ada regulasi, klausul, kewajiban, atau data resmi CGK yang dikarang.
- `compliant_actual`, `isActualComplianceClaim`, `isOfficialCgkData`, dan bukti `SYNTHETIC` yang ditandai sebagai bukti kepatuhan aktual diblokir secara keras (*hard-block*).
- Regulasi dicabut (`PM 83 Tahun 2017`) ditolak jika digunakan sebagai dasar kepatuhan aktif.
- Seluruh isu terbuka tetap berlaku: `SEC-BYPASS-01..05`, `ISS-EXT-003`, *scanner* & *OS sandbox* `PENDING IT/SOC`, `productionSandboxReady = false`, verifikasi visual `NOT TESTED`, pemrosesan dokumen `BLOCKED`, `PPTX DISABLED`, `UX-06..11 DEFERRED`, AEP/SOP CGK `PENDING_INTERNAL_CGK_SOURCE`, dan Increment 11 `NOT AUTHORIZED`.

**PRODUCTION READINESS — BLOCKED.**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
