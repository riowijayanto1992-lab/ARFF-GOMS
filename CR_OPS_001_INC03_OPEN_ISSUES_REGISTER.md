# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 03 — OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 03 — Vehicle & Fleet Management`** |
| **Tanggal** | `2026-12-30` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Isu Baru / Spesifik Increment 03

| ID | Keparahan | Status | Deskripsi & Tindak Lanjut |
|---|---|---|---|
| `OPS-INC03-01` | Sedang | `OPEN` | Seluruh kapasitas tangki air/busa/serbuk kering dan spesifikasi teknis berstatus `null` / `PENDING_INTERNAL_CGK_SOURCE`. Pemetaan kategori PKP-PK menunggu verifikasi regulasi (`REG-SYNC-01`) dan sumber resmi CGK. |
| `OPS-INC03-02` | Sedang | `OPEN` | Port eksternal **`AVIS` / `WHMS`** dan kontrak antarmuka **`Increment 04–06`** (`Inc04EquipmentAttachmentPort`, `Inc05AgentTankLedgerPort`, `Inc06InspectionWorkOrderPort`) bersifat pasif / belum diimplementasikan. |
| `OPS-INC03-03` | Rendah | `OPEN` | Penyimpanan `OpsFleetRepository` menggunakan adaptor in-memory sintetis; router & preview diisolasi (tidak dipasang ke `server/app.ts` / `src/App.tsx`). |
| `OPS-INC03-04` | Rendah | `OPEN` | Preview `OpsFleetPreview.tsx` belum menjalani **Visual UAT** manual di browser (`QA-VIS-01`). |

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

---

**Increment 04–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
