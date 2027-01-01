# ARFF CORE — CR-STAB-001
## INCREMENT 06A — UPDATED OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 06A |
| **Tanggal** | `2026-12-30` |
| **Status Lingkungan** | `NON-PRODUCTION ONLY` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Isu Baru Increment 06A (`CGK-AEP-2025-REV00`)

| ID | Kategori | Severity | Status | Deskripsi | Pemilik |
|---|---|---|---|---|---|
| `AEP-ACCESS-01` | Source Access / Security | **CRITICAL** | **`BLOCKED_SOURCE_ACCESS`** | Berkas fisik `CGK-AEP-2025-REV00` (474 hlm, 9 BAB, 13 Appendix) tidak tersedia di workspace dan prasyarat keamanan pengolahan `L3 — RESTRICTED` (scanner produksi, OS sandbox, `storage.rules`) belum aktif. | Project Owner / IT/SOC / Document Control |
| `AEP-TEMP-01` | Regulatory Currency | **HIGH** | **OPEN** | Tanggal pengesahan tercantum `4 Agu 2025` mendahului `PR-DJPU 06/2026` (`1 Jul 2026`), `UU 21/2025` (`24 Des 2025`), dan tahap berlaku `ICAO Annex 14 Amdt 18` (`27 Nov 2025`, `26 Nov 2026`). Konfirmasi keberadaan Revisi 01 / Addendum wajib. | ARFF CGK / Legal & Compliance |
| `AEP-CLASS-01` | Confidentiality | **HIGH** | **PENDING_OWNER_CONFIRMATION** | Usulan `L3 — RESTRICTED` belum memisahkan elemen Appendix yang berpotensi `L4 — CONFIDENTIAL` (peta grid, kontak kritis, keamanan, *salvage*). | Document Control / Security Officer |
| `AEP-SIGN-01` | Document Integrity | **HIGH** | **NOT VERIFIED** | Pengesahan asli, nomor SK, kelengkapan 474 halaman, dan SHA-256 berkas asli belum terverifikasi. | Document Control CGK |

---

## 2. Isu & Blocker Terdahulu yang Tetap Aktif (Dipertahankan Tanpa Penutupan Sepihak)

| ID | Asal | Severity | Status | Ringkasan |
|---|---|---|---|---|
| `REG-GAP-01..09` | Inc. 06 | **CRITICAL / HIGH** | **OPEN / BLOCKED** | `REG-GAP-01` berubah status sumber menjadi `SOURCE_RECEIVED — PENDING_VALIDATION` (tetap `OPEN` karena `BLOCKED_SOURCE_ACCESS`). `REG-SYNC-01` (`PR-DJPU 06/2026`), `REG-CLAUSE-01..03`, `REG-ICAO-TEXT-01`, SOP/RFF/Salvage CGK tetap terbuka. |
| `DEP-AUDIT-01` | Inc. 04/05 | **MODERATE** | **OPEN** | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev/lint tooling only via `eslint@10.17.0`). Tidak diubah karena pembekuan `package.json`/`bun.lock`. |
| `QA-VIS-01` | Inc. 05 | **HIGH** | **`NOT TESTED`** | Visual UAT desktop/tablet/mobile, Lighthouse, CWV, dan evaluasi CSP live browser (checklist 26 butir tersedia). |
| `SEC-CSP-01` / `SEC-CSP-02` | Inc. 05 | **HIGH / MEDIUM** | **OPEN / BLOCKED** | CSP HTML masih `Report-Only`; `80+` inline `style={{}}` memerlukan evaluasi sebelum `style-src` ketat. |
| `UX-AAR-01` / `UX-AAR-02` | Inc. 05 | **MEDIUM / LOW** | **OPEN** | Kelas `print-break-avoid` tidak terdefinisi (7×) & tidak ada `@page { size: A4; }`; 3 tabel cetak AAR tanpa `overflow-x-auto`. |
| `UX-CLK-01` / `UX-DLG-01` / `UX-ERR-01` | Inc. 05 | **LOW** | **OPEN** | Sinkronisasi jam Header/Hero; `ConfirmDialog` Escape/backdrop/focus trap; `ErrorBoundary` raw message & warna tombol. |
| `PERF-ENV-01` / `PKG-HYGIENE-01` / `TS-UNUSED-01` | Inc. 04/05 | **MEDIUM / LOW** | **OPEN** | Pipeline wajib `NODE_ENV=production`; 2 duplikat gambar branding; beberapa simbol tidak terpakai pada file beku/server/test. |
| `INFRA-MALWARE-01` / `INFRA-SANDBOX-01` / `STORAGE-RULES-01` | Inc. 03 | **CRITICAL** | **BLOCKED (IT/SOC)** | Malware scanner produksi, OS sandbox (`productionSandboxReady: false`), dan publikasi `storage.rules` belum aktif. |

**INCREMENT 07 DAN STAGE 04: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
