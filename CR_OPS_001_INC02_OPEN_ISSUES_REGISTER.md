# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 02 — OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 02 — Personnel & Shift Management`** |
| **Tanggal** | `2026-12-30` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Isu Baru / Spesifik Increment 02

| ID | Keparahan | Status | Deskripsi & Tindak Lanjut |
|---|---|---|---|
| `OPS-INC02-01` | Sedang | `OPEN` | Standar minimum personel per shift/posisi dan persyaratan kompetensi belum ditetapkan (`requiredPerShift: null`, `INCOMPLETE_NO_BASELINE`). Menunggu verifikasi regulasi melalui **`REG-SYNC-01`** dan dokumen resmi CGK. |
| `OPS-INC02-02` | Sedang | `OPEN` | Integrasi ke **`ARFF ACADEMY`** masih berupa kontrak pasif (`CONTRACT_DEFINED_NOT_INTEGRATED`). Status kualifikasi dikembalikan sebagai `STATUS_UNAVAILABLE` sampai otorisasi API & keamanan disahkan. |
| `OPS-INC02-03` | Rendah | `OPEN` | Penyimpanan `OpsPersonnelRepository` menggunakan adaptor in-memory sintetis; belum terhubung ke Firestore atau di-mount ke `server/app.ts` / `src/App.tsx` (isolasi sesuai keputusan Owner). |
| `OPS-INC02-04` | Rendah | `OPEN` | Pemindaian otomatis Tailwind v4 terhadap `OpsPersonnelPreview.tsx` menambah eager CSS sebesar `+1,068 B` (`66.21 kB → 67.28 kB`; total eager JS+CSS `443.74 kB < 500 kB`). Dapat diisolasi melalui konfigurasi CSS terpisah jika dibutuhkan pada tahap integrasi penuh. |
| `OPS-INC02-05` | Rendah | `OPEN` | Preview `OpsPersonnelPreview.tsx` belum menjalani **Visual UAT** interaktif di browser (`QA-VIS-01`). |
| `OPS-INC02-06` | Rendah | `OPEN` | Permintaan tukar shift tertunda (`requestSwap`) memperbarui field metadata swap pada catatan yang disetujui beserta hash-nya; pemindahan personel aktual tetap menciptakan versi `v+1` baru. Di tahap produksi disarankan memisahkan entitas `ops_swap_requests` dari catatan roster immutable. |

---

## 2. Isu & Blocker Existing yang Tetap Dipertahankan (Unchanged — NOT CLOSED)

| ID | Kategori | Status | Catatan |
|---|---|---|---|
| `INFRA-MALWARE-01` | Keamanan / Infrastruktur | `BLOCKED` | Malware scanner produksi belum tersedia. |
| `INFRA-SANDBOX-01` | Keamanan / Infrastruktur | `BLOCKED` | OS sandbox parser dokumen produksi belum aktif. |
| `STORAGE-RULES-01` | Keamanan / Cloud | `BLOCKED` | Validasi aturan storage produksi belum selesai. |
| `AEP-ACCESS-01` | Regulasi / Sumber | `BLOCKED_SOURCE_ACCESS` | Akses dokumen sumber `CGK-AEP-2025-REV00` masih terblokir (`SOURCE_RECEIVED — PENDING_VALIDATION`). |
| `REG-GAP-01..09` | Regulasi | `OPEN` | Kesenjangan regulasi hasil harmonisasi Increment 06A tetap terbuka. |
| `REG-SYNC-01` | Regulasi | `OPEN` | Sinkronisasi regulasi (`PR-DJPU 06/2026`, `ICAO Annex 14`, `Doc 9137 Part 1`) wajib melalui CR terpisah. |
| `QA-VIS-01` | QA / UI | `NOT TESTED` | Visual UAT manual belum dijalankan. |
| `SEC-CSP-01/02` | Keamanan | `OPEN` | Pengetatan header CSP produksi tetap terbuka. |
| `DEP-AUDIT-01` | Dependency | `OPEN` | `1 moderate` (`minimatch@11.0.21`, `GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev-tooling only via `eslint@10.17.0`). |
| `PERF-ENV-01` | Performa | `OPEN` | Pengukuran performa lapangan di lingkungan produksi belum dilakukan. |
| `UX-AAR-01/02` | UX | `OPEN` | Penyempurnaan modul AAR (`CR-AEP-001`) tetap terbuka. |
| `OPS-INC01-01..04` | Stage 04 Inc. 01 | `OPEN` | Seluruh isu terbuka Increment 01 tetap dipertahankan. |

---

**Increment 03–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
