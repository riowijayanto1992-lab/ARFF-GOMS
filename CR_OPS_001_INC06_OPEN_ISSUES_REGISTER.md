# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 06 — OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 06 — ARFF Category & Operational Readiness`** |
| **Tanggal** | `2026-12-31` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Isu Baru / Spesifik Increment 06

| ID | Keparahan | Status | Deskripsi & Tindak Lanjut |
|---|---|---|---|
| `OPS-INC06-01` | Tinggi | `OPEN` | Seluruh referensi kategori ARFF masih berstatus `PENDING_REGULATORY_BASELINE` dengan seluruh ambang minimum bernilai `null`. Penilaian regulasi wajib tetap `INDETERMINATE` sampai verifikasi sumber & klausul `PR-DJPU 06/2026`, `ICAO Annex 14`, dan `Doc 9137 Part 1` selesai melalui CR terpisah (`REG-SYNC-01`). |
| `OPS-INC06-02` | Sedang | `OPEN` | Port eksternal **`REG_SYNC_01_VERIFICATION_PORT`**, **`DGCA_READINESS_REPORTING_PORT`**, **`AODB_CATEGORY_DISPLAY_PORT`**, dan batas **`CR_AEP_001_READINESS_PORT`** tetap pasif (`CONTRACT_DEFINED_NOT_INTEGRATED`, `networkCallsAllowed: false`). |
| `OPS-INC06-03` | Rendah | `OPEN` | Adaptor `InMemoryOpsReadinessRepository` bersifat in-memory sintetis; router `/api/ops-readiness` dan preview diisolasi (tidak dipasang ke `server/app.ts` / `src/App.tsx`). |
| `OPS-INC06-04` | Rendah | `OPEN` | Preview `OpsReadinessPreview.tsx` belum menjalani **Visual UAT** manual di browser (`QA-VIS-01`). |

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
| `DEP-AUDIT-01` | Dependency | `OPEN` | Diperbarui per audit `2026-12-31`: `3 moderate` (`minimatch` & `@isaacs/nonrecursive-glob-match`, CVSS `5.9`, dev-tooling only). |
| `PERF-ENV-01` | Performa | `OPEN` | Pengukuran performa lapangan di lingkungan produksi belum dilakukan. |
| `UX-AAR-01/02` | UX | `OPEN` | Penyempurnaan modul AAR (`CR-AEP-001`) tetap terbuka. |
| `OPS-INC01-01..04` | Stage 04 Inc. 01 | `OPEN` | Seluruh isu terbuka Increment 01 tetap dipertahankan. |
| `OPS-INC02-01..06` | Stage 04 Inc. 02 | `OPEN` | Seluruh isu terbuka Increment 02 tetap dipertahankan. |
| `OPS-INC03-01..04` | Stage 04 Inc. 03 | `OPEN` | Seluruh isu terbuka Increment 03 tetap dipertahankan. |
| `OPS-INC04-01..04` | Stage 04 Inc. 04 | `OPEN` | Seluruh isu terbuka Increment 04 tetap dipertahankan. |
| `OPS-INC05-01..04` | Stage 04 Inc. 05 | `OPEN` | Seluruh isu terbuka Increment 05 tetap dipertahankan. |

---

**Increment 07–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
