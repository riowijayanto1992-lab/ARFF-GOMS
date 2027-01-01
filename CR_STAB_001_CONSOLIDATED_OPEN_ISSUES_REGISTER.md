# ARFF CORE — CR-STAB-001
## CONSOLIDATED OPEN ISSUES REGISTER (FINAL INC. 07)

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 07 Final Audit |
| **Tanggal** | `2026-12-30` |
| **Aturan Penutupan** | Tidak ada blocker atau isu yang ditutup tanpa bukti aktual terverifikasi. |
| **Production Readiness** | **`BLOCKED`** |

---

## Daftar Isu Terbuka Terkonsolidasi

| ID | Domain | Severity | Status | Asal | Ringkasan Isu | Pemilik / Dependensi |
|---|---|---|---|---|---|---|
| `INFRA-MALWARE-01` | Security / Infra | **CRITICAL** | **BLOCKED** | Inc. 03 | Malware scanner produksi belum aktif (scanner sintetis dilarang untuk produksi). | IT/SOC |
| `INFRA-SANDBOX-01` | Security / Infra | **CRITICAL** | **BLOCKED** | Inc. 03 | OS Sandbox isolasi parser belum tersedia (`productionSandboxReady: false`). | IT/SOC / Infra |
| `STORAGE-RULES-01` | Storage Security | **CRITICAL** | **BLOCKED** | Inc. 03 | Draf `storage.rules` diperkeras lokal namun **belum dipublikasikan**. | Firebase Admin / IT/SOC |
| `AEP-ACCESS-01` | Source / Security | **CRITICAL** | **`BLOCKED_SOURCE_ACCESS`** | Inc. 06A | Berkas fisik `CGK-AEP-2025-REV00` (474 hlm, `L3`) belum tersedia & gate `L3` belum aktif (`SOURCE_RECEIVED — PENDING_VALIDATION`). | Document Control / IT/SOC / Owner |
| `REG-GAP-01..09` | Regulatory | **CRITICAL / HIGH** | **OPEN / BLOCKED** | Inc. 06 | SOP/RFF/Salvage CGK `PENDING_INTERNAL_SOURCE`; klausul penuh `NOT VERIFIED`; `REG-SYNC-01` (`PR-DJPU 06/2026` mencabut `PR 30/2022`) belum disinkronkan ke `shared/aepCompliance.ts`. | Legal / Compliance / ARFF CGK / Dev |
| `AEP-TEMP-01` | Regulatory Currency | **HIGH** | **OPEN** | Inc. 06A | Pengesahan AEP `4 Agu 2025` mendahului `PR-DJPU 06/2026` (`1 Jul 2026`), `UU 21/2025` (`24 Des 2025`), & `ICAO Annex 14 Amdt 18` (`27 Nov 2025`, `26 Nov 2026`). | ARFF CGK / Legal |
| `AEP-CLASS-01` | Confidentiality | **HIGH** | **PENDING_OWNER_CONFIRMATION** | Inc. 06A | Pemisahan klasifikasi `L3` vs `L4` pada 9 BAB / 13 Appendix AEP belum disahkan. | Document Control / Security |
| `AEP-SIGN-01` | Integrity | **HIGH** | **NOT VERIFIED** | Inc. 06A | Pengesahan asli, nomor SK, kelengkapan 474 hlm & SHA-256 berkas asli belum diverifikasi. | Document Control CGK |
| `QA-VIS-01` | Visual & Perf UAT | **HIGH** | **`NOT TESTED`** | Inc. 05 | Visual UAT desktop/tablet/mobile, Lighthouse, CWV, & browser load times belum dijalankan (checklist 26 butir tersedia). | QA / Project Owner |
| `SEC-CSP-01` | Web Security | **HIGH** | **OPEN / BLOCKED** | Inc. 02/05 | CSP HTML masih `Report-Only`; belum diuji di browser aktual. | Security / QA |
| `SEC-CSP-02` | Web Security | **MEDIUM** | **OPEN** | Inc. 05 | `80+` inline `style={{}}` di 13 file `.tsx` masih memerlukan `style-src 'unsafe-inline'`. | Dev / Security |
| `DEP-AUDIT-01` | Dependency Audit | **MODERATE** | **OPEN** | Inc. 04/05 | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev/lint tooling only via `eslint@10.17.0`). Tidak diubah karena frozen `package.json`/`bun.lock`. | Dev / Maintenance Window |
| `PERF-ENV-01` | Build Pipeline | **MEDIUM** | **OPEN** | Inc. 04 | Shell container mengekspor `NODE_ENV=development`; CI/CD produksi wajib menetapkan `NODE_ENV=production` (`+207.05 kB` overhead bila terlewat). | DevOps / Infra |
| `UX-AAR-01` | Print A4 | **MEDIUM** | **OPEN** | Inc. 05 | Kelas `print-break-avoid` dipakai 7× di `AepAarPreview.tsx` tetapi tidak terdefinisi di CSS; belum ada `@page { size: A4; }`. | Dev (non-breaking UI CR) |
| `UX-AAR-02` | Mobile UX | **LOW** | **OPEN** | Inc. 05 | 3 tabel cetak pada tab `Pratinjau A4` (`AepAarPreview.tsx`) tanpa `overflow-x-auto`. | Dev (non-breaking UI CR) |
| `UX-CLK-01` | UI Consistency | **LOW** | **OPEN** | Inc. 05 | Jam Header (`15s`, `HH:mm`, `hidden xl:flex`) belum berbagi state dengan jam Hero (`1s`, `HH:mm:ss`). | Dev (perlu izin file beku) |
| `UX-DLG-01` | Accessibility | **LOW** | **OPEN** | Inc. 05 | `ConfirmDialog.tsx` belum memiliki `Escape`, klik backdrop, atau focus trap. | Dev (perlu izin file beku) |
| `UX-ERR-01` | Error UX | **LOW** | **OPEN** | Inc. 05 | `ErrorBoundary.tsx` menampilkan raw `error.message` dalam `<pre>` & warna tombol `bg-slate-900`. | Dev |
| `PKG-HYGIENE-01` | Asset Hygiene | **LOW** | **OPEN** | Inc. 04 | Duplikat gambar branding tak direferensikan (`arff-official.jpeg` & `LOGO_ARFF_bb1c97df.jpeg`, `290,628 B`). | Project Owner |
| `TS-UNUSED-01` | Code Hygiene | **LOW** | **OPEN** | Inc. 04 | Simbol tidak terpakai dipertahankan pada file beku/server/test. | Dev |

**Stage 04: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
