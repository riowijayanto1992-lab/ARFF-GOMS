# ARFF CORE — CR-AEP-001 Open Issues Register

**Program:** ARFF CORE — Emergency Exercise Management (`CR-AEP-001`)  
**As Of:** Increment 12 (`2026-12-29`)  
**Mode:** `NON-PRODUCTION SYNTHETIC ONLY`  
**Production Readiness:** **`PRODUCTION READINESS — BLOCKED`**

Seluruh isu terbuka dari baseline `CR-002F` dan Increment 01–11 dipertahankan secara utuh dan tidak ditutup tanpa bukti penyelesaian resmi.

| Issue ID | Kategori | Status | Dampak / Keterangan | Pemilik |
|---|---|---|---|---|
| `SEC-BYPASS-01` | Security Blocker | `OPEN — BLOCKED` | Isu bypass keamanan baseline terdahulu tetap aktif sebagai blocker produksi. | IT/SOC & Engineering |
| `SEC-BYPASS-02` | Security Blocker | `OPEN — BLOCKED` | Isu bypass keamanan baseline terdahulu tetap aktif sebagai blocker produksi. | IT/SOC & Engineering |
| `SEC-BYPASS-03` | Security Blocker | `OPEN — BLOCKED` | Isu bypass keamanan baseline terdahulu tetap aktif sebagai blocker produksi. | IT/SOC & Engineering |
| `SEC-BYPASS-04` | Security Blocker | `OPEN — BLOCKED` | Isu bypass keamanan baseline terdahulu tetap aktif sebagai blocker produksi. | IT/SOC & Engineering |
| `SEC-BYPASS-05` | Security Blocker | `OPEN — BLOCKED` | Isu bypass keamanan baseline terdahulu tetap aktif sebagai blocker produksi. | IT/SOC & Engineering |
| `ISS-EXT-003` | External Dependency | `OPEN — BLOCKED` | Dependensi/integrasi eksternal belum diaktifkan pada lingkungan produksi. | IT Infrastructure / Owner |
| `SEC-SANDBOX-01` | Runtime Isolation | `PENDING IT/SOC` | Penegakan antivirus/malware scanner dan OS sandbox (`productionSandboxReady = false`). | IT/SOC |
| `DOC-PROC-01` | Document Processing | `BLOCKED` | Pemrosesan dokumen produksi tetap diblokir sampai scanner & sandbox aktif. | IT/SOC & Engineering |
| `DOC-PPTX-01` | Parser Scope | `DISABLED` | Adapter ekstraksi `PPTX` tetap dinonaktifkan (`PPTX DISABLED`). | Engineering |
| `UAT-VIS-01` | Visual Browser UAT | `NOT TESTED — NO LIVE BROWSER TOOL` | Verifikasi visual desktop/mobile, drawer responsif, grafik pure SVG Intelligence, layout cetak `A4` AAR, serta tampilan sapaan & jam digital teal `#00C8C8` belum diuji di browser langsung. | QA / Project Owner |
| `UX-06..11` | UI/UX Backlog | `DEFERRED` | Penyempurnaan UX lanjutan yang ditunda dari fase `CR-002F`. | Product / UI |
| `REG-CGK-01` | Sumber Internal | `PENDING_INTERNAL_CGK_SOURCE` | Dokumen AEP dan SOP internal CGK belum tersedia/terverifikasi sebagai sumber primer. | ARFF CGK / Document Control |
| `REG-CLAUSE-01` | Verifikasi Regulasi | `PENDING_VERIFICATION` | Verifikasi teks klausul rinci untuk `UU 1/2009` (diubah `UU 6/2023` & `UU 21/2025`), `PM 95/2021`, dan `KP 172/2017` (catatan `KP 321/2018`). | Legal / Compliance |
| `DEV-PKG-01` | Controlled Deviation | `CONTROLLED — DOCUMENTED` | Satu-satunya deviasi terhadap manifest beku `CR_002F`: `package.json` baris 13 (`scripts.test`) menambahkan skrip uji Increment 01–12 (`0` perubahan dependensi, `bun.lock` utuh). | Release Engineering |
| `PROD-MNT-01` | Production Isolation | `INTENTIONAL — ACTIVE GUARD` | Router `server/routes/aepWorkspaceRoutes.ts` tidak di-mount pada `server/app.ts` dan memiliki fail-closed guard `403 SYNTHETIC_MODULE_BLOCKED_IN_PRODUCTION`. | Project Owner / IT |

---

## Ringkasan Pengendalian

- **Total isu keamanan/produksi penghambat go-live:** Aktif — seluruh item `OPEN — BLOCKED`, `PENDING IT/SOC`, dan `PENDING_INTERNAL_CGK_SOURCE` wajib ditutup dengan bukti terverifikasi sebelum perubahan status kesiapan produksi.
- **Tidak ada isu baru kritis dari Increment 12:** Uji otomatis `790/790 PASS`, `tsc --noEmit` bersih, `vite build` sukses, `bun audit --json` `0` temuan.
