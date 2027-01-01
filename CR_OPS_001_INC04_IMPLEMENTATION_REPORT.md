# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 04 — IMPLEMENTATION REPORT
### Equipment & Extinguishing Agent Management (`LOCAL SYNTHETIC ONLY`)

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 04 — Equipment & Extinguishing Agent Management`** |
| **Keputusan Project Owner** | `Increment 03: ACCEPTED WITH CONDITIONS` · `Increment 04: APPROVED` |
| **Tanggal** | `2026-12-30` |
| **Lingkungan** | **`LOCAL SYNTHETIC ONLY`** |
| **Biaya Tambahan** | **`USD 0`** |
| **Dependency Baru** | **`0`** |
| **Mutasi Database Live / Frozen Files** | **`0`** |
| **Status Kepatuhan Regulasi** | **`PENDING_REGULATORY_BASELINE`** (`isActualCompliance: false`) |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Audit Anti-Duplikasi

Pemeriksaan read-only atas `shared/`, `server/services/`, `server/routes/`, dan `src/` memastikan tidak ada duplikasi fungsi dengan modul existing:

- **`CR-AEP-001` (`aep.exercise_resource`)** — `equipment_synthetic` tetap khusus simulasi latihan.
- **`DocumentService` (`documents.equipment_manual`)** — repositori PDF manual teknis tetap tidak digandakan.
- **`Inc. 01` (`OpsMasterDataService`)** — dibaca secara read-only untuk `station`, `equipment_class`, `agent_type`, dan `serviceability_code`.
- **`Inc. 02` (`OpsPersonnelService`)** — dibaca secara read-only untuk penugasan APD/peralatan ke profil personel sintetis.
- **`Inc. 03` (`OpsFleetService`)** — dibaca secara read-only untuk keterpasangan peralatan pada armada dan **pemisahan bucket kapasitas tangki** agar tidak terjadi double-counting. Adaptor read-only `createInc04AttachmentPortAdapter` kompatibel dengan kontrak beku `Inc04EquipmentAttachmentPort` tanpa mengubah `shared/opsFleet.ts`.

---

## 2. Arsitektur & Berkas Baru Terisolasi (9 Berkas)

1. `shared/opsEquipmentAgent.ts` — kontrak browser-safe, `OPS_EQUIPMENT_RBAC_MATRIX` (tanpa proxy `documents.delete`), helper anti-double-counting (`isAgentBatchCountedInReserveReadiness`), helper eksklusi kesiapan (`isEquipmentReadyForDeployment`, `isAgentBatchExpiredByDate`), dan daftar port pasif (`WHMS`, `AVIS`, `Inc. 03`, `Inc. 06`).
2. `server/services/ops/opsEquipmentAgentSeed.ts` — seed sintetis deterministik mencakup SCBA, APD, peralatan karantina akibat defek kritis, item `L3_RESTRICTED`, batch aktif/expiring/expired/bulk air, serta satu batch `on_vehicle_mirror_readonly` untuk demonstrasi anti-double-counting.
3. `server/services/ops/opsEquipmentAgentRepository.ts` — adaptor in-memory terisolasi dengan `createSnapshot()` / `restoreSnapshot()` atomik.
4. `server/services/ops/opsEquipmentAgentService.ts` — layanan bisnis terisolasi dengan integrasi read-only Inc. 01–03, anti-double-counting, blokir stok negatif & item kedaluwarsa/karantina, maker-checker SoD pada persetujuan peralatan/penyesuaian stok/pelepasan karantina, immutability + versioning `v+1` + rollback non-destruktif + deteksi tamper SHA-256, audit wajib atomik, dan ekspor CSV aman (`escapeCsvCell`).
5. `server/routes/opsEquipmentAgentRoutes.ts` — Express router terisolasi (tidak dipasang ke `server/app.ts`) dengan autentikasi wajib, skema Zod `.strict()`, dan header `X-Content-Type-Options: nosniff` pada CSV.
6. `ops-equipment-agent-preview.html` — entry HTML preview terisolasi.
7. `src/pages/ops/opsEquipmentAgentPreviewMain.tsx` — mount React preview terisolasi.
8. `src/pages/ops/OpsEquipmentAgentPreview.tsx` — antarmuka responsif 5 tab (`Dashboard`, `Peralatan`, `Bahan Pemadam`, `Defek & Karantina`, `Tata Kelola`) tanpa dipasang ke `src/App.tsx`, tanpa inline style, tanpa Node imports, dan tanpa pertumbuhan eager CSS (`+0 B`).
9. `tests/crOps001.inc04.opsEquipmentAgent.test.ts` — 9 pengujian unit, keamanan, integrasi read-only, anti-double-counting, eksklusi kesiapan, SoD, audit rollback, dan router HTTP.

---

## 3. Pengendalian Anti-Double-Counting & Eksklusi Kesiapan

- **Anti-Double-Counting:** `OpsAgentBatchRecord.stockLocationClass` membedakan secara eksplisit `'bulk_reserve_storage'` dari `'on_vehicle_mirror_readonly'`. Total cadangan di dashboard hanya menjumlahkan `'bulk_reserve_storage'`; mirror tangki armada Inc. 03 dicatat terpisah pada `doubleCountingPreventedCount` dan ditolak dari mutasi ledger cadangan (`409 VEHICLE_MIRROR_READONLY_NO_DOUBLE_COUNT`). `vehicleCapacityBucketReadOnly.summedIntoReserveInventory` selalu `false`.
- **Eksklusi Kesiapan:** Peralatan `unserviceable`, `quarantined`, atau lewat jatuh tempo uji/kalibrasi/hidrostatis dikecualikan dari `readyEquipmentCount`. Batch agen `expired`, `quarantined`, `depleted`, atau gagal uji kualitas dikecualikan dari total cadangan dan diblokir dari pengeluaran operasional (`409 AGENT_BATCH_EXPIRED` / `409 ITEM_QUARANTINED_OR_UNSERVICEABLE`).
- **Kejujuran Data:** Seluruh `minimumReserveTarget` bernilai `null` (`PENDING_REGULATORY_BASELINE`). Tidak ada jumlah, kapasitas, stok minimum, atau standar resmi CGK yang dikarang.

---

## 4. Verifikasi Keamanan & Pengendalian

- **Pemisahan Tugas & Akses:** RBAC berlapis tanpa proxy `documents.delete`, isolasi `airportScope` fail-closed, pembatasan kerahasiaan `L1–L4`, serta larangan self-approval pada persetujuan peralatan, penyesuaian stok (`adjustment`), dan pelepasan karantina/defek.
- **Integritas & Jejak Audit:** Snapshot konfigurasi yang disetujui/diarsipkan bersifat immutable dengan hash SHA-256 terverifikasi serta rollback atomik repositori apabila pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`).
- **Batas Integrasi Pasif:** Seluruh port eksternal (`WHMS`, `AVIS`, `Inc. 06`) tetap `CONTRACT_DEFINED_NOT_INTEGRATED` dengan `networkCallsAllowed: false`.

---

**Increment 05–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
