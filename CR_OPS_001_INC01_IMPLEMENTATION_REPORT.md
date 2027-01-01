# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 01 — IMPLEMENTATION REPORT: OPERATIONAL MASTER DATA

| Atribut | Nilai |
|---|---|
| **Program / Stage / CR** | **ARFF CORE** — Stage 04 — **`CR-OPS-001` Increment 01** |
| **Judul Deliverable** | **Operational Master Data** (*Isolated Mode*) |
| **Tanggal** | `2026-12-30` |
| **Keputusan Owner** | `OD-OPS-01/02/03/06`: `APPROVED` · `OD-OPS-04/05/07/08`: `APPROVED WITH CONDITIONS` · `Inc. 01`: `APPROVED` |
| **Lingkungan** | **`LOCAL SYNTHETIC ONLY`** |
| **Anggaran Tambahan** | **`USD 0`** |
| **Perubahan Frozen Baseline / `shared/aepCompliance.ts`** | **`0`** (`34/34 MATCH`, `drift: 0`) |
| **Dependency Baru / AI API / DB Aktif / Deployment** | **`0`** |
| **Increment 02–11** | **`NOT AUTHORIZED`** |
| **Production Readiness** | **`PRODUCTION READINESS — BLOCKED.`** |

---

## 1. Berkas Baru yang Diimplementasikan (100% Terisolasi)

| Berkas | Fungsi / Peran Arsitektur | Catatan Isolasi |
|---|---|---|
| `shared/opsMasterData.ts` | Kontrak 6 domain operasional, `OpsAuditEnvelope`, state machine lifecycle, layered RBAC (`hasOpsMasterCapability`), port integrasi pasif, dan daftar eksklusi 10 domain `CR-AEP-001`. | *Browser-safe* (0 import Node); 0 mutasi `shared/rbac.ts` / `shared/types.ts` / `shared/aepCompliance.ts`. |
| `server/services/ops/opsMasterDataSeed.ts` | Seed deterministik `SYNTHETIC` lintas 6 domain operasional (termasuk 1 rekaman `L3_RESTRICTED`, 1 `draft`, 1 `in_review`, dan beberapa `approved`). | Tanpa jumlah armada, kapasitas tangki, laju pancar, atau angka personel CGK aktual. |
| `server/services/ops/opsMasterDataRepository.ts` | Interface `OpsMasterDataRepository` + `InMemoryOpsMasterDataRepository` dengan `createSnapshot()` / `restoreSnapshot()` untuk rollback atomik. | 0 koneksi Firestore / 0 mutasi database aktif. |
| `server/services/ops/opsMasterDataService.ts` | Validasi Zod `.strict()`, guard anti-duplikasi & anti-non-`SYNTHETIC`, RBAC berlapis, scoping domain (`planning_budget_officer` → `cost_center`), `airportScope`, `L1–L4`, maker-checker SoD, immutability, versioning (`v+1`), non-destructive rollback, kanonik SHA-256, mandatory audit + rollback, dan ekspor CSV aman. | 0 pemanggilan `documents.delete` proxy; 0 panggilan jaringan eksternal. |
| `server/routes/opsMasterDataRoutes.ts` | Express router terisolasi (`/meta`, `/`, `/export.csv`, `/:recordId`, `/versions`, `/verify`, `POST /:domain`, `PATCH /:recordId`, `/submit`, `/review`, `/reopen`, `/revise`, `/rollback`, `/archive`). | **TIDAK dipasang** di `server/app.ts` (sesuai `OD-OPS-01` Opsi A). |
| `ops-master-data-preview.html` · `src/pages/ops/opsMasterDataPreviewMain.tsx` · `src/pages/ops/OpsMasterDataPreview.tsx` | Pratinjau responsif terisolasi (desktop/tablet/mobile) dengan identitas visual ARFF CORE (Midnight Navy `#0B1F3A`, Teal `#008B8B`/`#00C8C8`, `#F5F7FA`). | 0 inline `style={{}}`, 0 `dangerouslySetInnerHTML`, **TIDAK dipasang** di `src/App.tsx`. |
| `tests/crOps001.inc01.opsMasterData.test.ts` | 9 pengujian unit, keamanan, RBAC, SoD, immutability, versioning, rollback, SHA-256 tamper detection, audit rollback, CSV neutralization, dan HTTP router terisolasi. | Dijalankan mandiri tanpa memodifikasi `package.json`. |

---

## 2. Kontrol Keamanan & Tata Kelola yang Diterapkan

1. **Anti-Duplikasi Domain:** 6 domain operasional baru (`station`, `vehicle_type`, `equipment_class`, `agent_type`, `serviceability_code`, `cost_center`) sepenuhnya terpisah dari 10 domain latihan `CR-AEP-001` (`DUPLICATE_AEP_DOMAIN_FORBIDDEN`).
2. **Layered RBAC Tanpa Proxy `documents.delete`:** `hasOpsMasterCapability()` memeriksa *canonical frozen role permissions*, *principal permissions*, `allowedRoles`, dan aturan domain khusus (`planning_budget_officer` terbatas pada `cost_center`).
3. **Isolasi `airportScope` & Kerahasiaan `L1–L4`:** Rekaman `L3_RESTRICTED` / `L4_CONFIDENTIAL` disembunyikan dari daftar/CSV dan ditolak `403` untuk peran tanpa `ops.master.restricted_read`.
4. **Strict `SYNTHETIC` Guardrail:** Upaya mengirim `dataOrigin !== 'SYNTHETIC'` atau `isOfficialCgkData: true` ditolak `403 OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE`.
5. **Maker-Checker SoD:** Pembuat maupun pengaju ditolak `403 SOD_VIOLATION` saat mencoba menyetujui/menolak catatannya sendiri.
6. **Immutable Approved Records, Versioning & Non-Destructive Rollback:** `PATCH` terhadap catatan `approved`/`archived` ditolak `409 RECORD_IMMUTABLE`. Perubahan dilakukan melalui `revise` (`v+1`), dan `rollback` memulihkan payload historis sebagai **versi draf baru (`v+1`)** tanpa menghapus riwayat.
7. **SHA-256 Integrity Verification:** Hash kanonik mengecualikan pointer indeks volatil (`snapshotSha256`, `updatedAt`, `isLatestVersion`) sehingga hash rekaman `approved` tetap stabil permanen, sementara modifikasi 1 byte pada data langsung terdeteksi oleh `/verify` (`tamperDetected: true`).
8. **Mandatory Audit Trail & Atomic Rollback:** Kegagalan penulisan audit (`AUDIT_WRITE_FAILED`) mengembalikan snapshot repository secara atomik (`0` perubahan tersisa).
9. **Eksternal Port Pasif:** `CR_AEP_001_READONLY_SNAPSHOT`, `ARFF_ACADEMY_QUALIFICATION`, `WHMS_MATERIAL_REFERENCE`, dan `AVIS_ASSET_INSPECTION` tetap **`CONTRACT_DEFINED_NOT_INTEGRATED`** (`networkCallsAllowed: false`).

---

## 3. Batasan yang Tetap Terjaga

- `REG-SYNC-01` **tidak dilakukan** pada Increment 01 (`shared/aepCompliance.ts` tetap beku; dijadwalkan melalui CR terpisah setelah verifikasi regulasi).
- Seluruh 34 cek manifest beku (`CR_002F`, `CR_AEP_001`, `CR_STAB_001`) **`MATCH` (`drift: 0`)**.
- Pratinjau visual di browser aktual belum dilakukan (`Visual UAT: NOT TESTED`).

**Increment 02–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**  
**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
