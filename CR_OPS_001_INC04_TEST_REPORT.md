# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 04 — TEST REPORT
### Equipment & Extinguishing Agent Management (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 04 — Equipment & Extinguishing Agent Management`** |
| **Tanggal** | `2026-12-30` |
| **Hasil Gabungan Pengujian** | **`855/855 PASS`** (`0 FAIL`) |
| **Visual UAT** | **`NOT TESTED`** (`QA-VIS-01`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Suite / Pemeriksaan | Hasil | Detail |
|---|---|---|
| Baseline Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **`819/819 PASS`** | `26 suites`, `0 fail`, `134,193.51 ms` |
| Inc. 01 (`tests/crOps001.inc01.opsMasterData.test.ts`) | **`9/9 PASS`** | `432.08 ms` |
| Inc. 02 (`tests/crOps001.inc02.opsPersonnel.test.ts`) | **`9/9 PASS`** | `402.50 ms` |
| Inc. 03 (`tests/crOps001.inc03.opsFleet.test.ts`) | **`9/9 PASS`** | `181.21 ms` |
| **Inc. 04 Baru (`tests/crOps001.inc04.opsEquipmentAgent.test.ts`)** | **`9/9 PASS`** | `215.87 ms` |
| **Total Gabungan** | **`855/855 PASS`** | **`0 fail · 0 skipped · 0 cancelled`** |
| TypeScript (`tsc --noEmit` / `lint_applet`) | **`PASS`** | `0 errors` |
| Compile (`compile_applet`) | **`PASS`** | Applet terkompilasi bersih |
| Production Build (`NODE_ENV=production npm run build`) | **`PASS`** | `1.54 s` |
| Eager Bundle JS+CSS (termasuk `modulepreload`) | **`443,741 B` (`443.74 kB`)** | JS `376,464 B` (gz `116,576 B`) + CSS `67,277 B` (gz `12,723 B`) · **Total gz `129,299 B`** · Delta dari Inc. 03: **`+0 B`** · `< 500 kB`: **`TRUE`** · `lazyDataInBoot`: **`false`** |
| Dependency Audit (`bun audit --json`) | **`1 moderate`** | `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev-tooling only via `eslint@10.17.0`) |

---

## 2. Cakupan 9 Pengujian Baru Increment 04

1. Integrasi read-only dengan **Inc. 01–03** tanpa mutasi snapshot SHA-256, kompatibilitas adaptor `Inc04EquipmentAttachmentPort`, dan penolakan referensi armada tidak valid (`INVALID_VEHICLE_REFERENCE`).
2. Tidak ada proxy **`documents.delete`** di seluruh `OPS_EQUIPMENT_RBAC_MATRIX`, penegakan RBAC berlapis, isolasi `airportScope` fail-closed, dan kerahasiaan `L3_RESTRICTED`.
3. Pencegahan **double-counting** antara mirror tangki armada Inc. 03 (`on_vehicle_mirror_readonly`) dan total cadangan bulk (`bulk_reserve_storage`), serta penolakan mutasi ledger cadangan atas batch mirror (`409 VEHICLE_MIRROR_READONLY_NO_DOUBLE_COUNT`).
4. Eksklusi peralatan `quarantined`/`unserviceable`/overdue dan batch `expired`/gagal uji dari perhitungan kesiapan serta blokir pengeluaran operasional (`409 AGENT_BATCH_EXPIRED`).
5. Pencegahan saldo stok negatif (`400 INSUFFICIENT_STOCK`) dan penegakan **SoD** pada persetujuan penyesuaian stok (`adjustment` tidak mengubah saldo sebelum disetujui checker berbeda).
6. Auto-karantina pada defek kritis dan penegakan **SoD** pada verifikasi pelepasan karantina.
7. Siklus hidup peralatan: maker-checker SoD, immutability catatan disetujui, revisi `v+1`, rollback non-destruktif `v+1`, dan deteksi tamper SHA-256.
8. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`) serta verifikasi seluruh port eksternal tetap pasif (`networkCallsAllowed: false`) dan `PENDING_REGULATORY_BASELINE`.
9. Penolakan klaim data non-sintetis (`OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`) serta uji HTTP router terisolasi (`401` unauthenticated, `400` strict Zod rejecting unexpected field, `200` CSV aman dengan `X-Content-Type-Options: nosniff` dan filter `L3`).

---

## 3. Verifikasi Preservasi Frozen Manifests

| Manifest | Hasil | Drift |
|---|---|---|
| `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` | **`53/53 MATCH`** | `0` |
| `CR_OPS_001_INC01_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC02_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |
| `CR_OPS_001_INC03_CHECKSUM_MANIFEST.json` | **`12/12 MATCH`** | `0` |

---

**Increment 05–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
