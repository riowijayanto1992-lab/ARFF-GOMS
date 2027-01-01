# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 04 — OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 04 — Equipment & Extinguishing Agent Management`** |
| **Tanggal** | `2026-12-30` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Isu Baru / Spesifik Increment 04

| ID | Keparahan | Status | Deskripsi & Tindak Lanjut |
|---|---|---|---|
| `OPS-INC04-01` | Sedang | `OPEN` | Seluruh target stok minimum (`minimumReserveTarget`) bernilai `null` / `PENDING_REGULATORY_BASELINE`. Kuantitas dan tanggal uji/kedaluwarsa yang ada bersifat sintetis lokal dan tidak mewakili stok/standar aktual CGK (`REG-SYNC-01`). |
| `OPS-INC04-02` | Sedang | `OPEN` | Port eksternal **`WHMS_INVENTORY_SYNC`**, **`AVIS_EQUIPMENT_INSPECTION`**, serta kontrak masa depan **`Inc. 06`** (`INC06_INSPECTION_WORK_ORDER`) tetap pasif (`CONTRACT_DEFINED_NOT_INTEGRATED`, `networkCallsAllowed: false`). |
| `OPS-INC04-03` | Rendah | `OPEN` | Adaptor `OpsEquipmentAgentRepository` bersifat in-memory sintetis; router dan preview diisolasi (tidak dipasang ke `server/app.ts` / `src/App.tsx`). |
| `OPS-INC04-04` | Rendah | `OPEN` | Preview `OpsEquipmentAgentPreview.tsx` belum menjalani **Visual UAT** manual di browser (`QA-VIS-01`). |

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
| `OPS-INC02-01..06` | Stage 04 Inc. 02 | `OPEN` | Seluruh isu terbuka Increment 02 tetap dipertahankan. |
| `OPS-INC03-01..04` | Stage 04 Inc. 03 | `OPEN` | Seluruh isu terbuka Increment 03 tetap dipertahankan. |

---

**Increment 05–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
