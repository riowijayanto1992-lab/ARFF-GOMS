# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 03 — TEST & VERIFICATION REPORT

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 03 — Vehicle & Fleet Management`** |
| **Tanggal** | `2026-12-30` |
| **Status Keseluruhan** | **`PASS (LOCAL SYNTHETIC ONLY)`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Kategori Pengujian | Perintah / Metode | Hasil | Durasi |
|---|---|---|---|
| **Baseline Regression (`CR-STAB-001`)** | `NODE_ENV=test npm test -- --test-concurrency=1` | **`819/819 PASS`** (26 suites, 0 fail, 0 skipped) | `129,752.95 ms` |
| **`CR-OPS-001 Inc. 01` Suite** | `NODE_ENV=test node --import tsx --test tests/crOps001.inc01.opsMasterData.test.ts` | **`9/9 PASS`** (1 suite, 0 fail) | `485.89 ms` |
| **`CR-OPS-001 Inc. 02` Suite** | `NODE_ENV=test node --import tsx --test tests/crOps001.inc02.opsPersonnel.test.ts` | **`9/9 PASS`** (1 suite, 0 fail) | `385.93 ms` |
| **`CR-OPS-001 Inc. 03` Suite (Baru)** | `NODE_ENV=test node --import tsx --test tests/crOps001.inc03.opsFleet.test.ts` | **`9/9 PASS`** (1 suite, 0 fail) | `164.53 ms` |
| **Total Gabungan Terverifikasi** | Baseline + Inc. 01 + Inc. 02 + Inc. 03 | **`846/846 PASS`** | — |
| **TypeScript & Lint** | `lint_applet` (`tsc --noEmit`) | **`PASS`** (`0` errors) | — |
| **Build Compile Check** | `compile_applet` | **`PASS`** | — |
| **Dependency Security Audit** | `bun audit --json` | **`1 moderate`** (`minimatch@11.0.21`, dev-tooling only; tidak berubah) | — |
| **Visual UAT (Manual Browser)** | — | **`NOT TESTED`** (`QA-VIS-01`) | — |

---

## 2. Rincian 9 Pengujian Baru (`tests/crOps001.inc03.opsFleet.test.ts`)

1. Integrasi read-only ke `Inc. 01` (`station`, `vehicle_type`, `serviceability_code`) dan `Inc. 02` (`personnelProfiles`) tanpa mutasi hash; referensi tak valid ditolak.
2. Tidak ada penggunaan proxy `documents.delete`; RBAC berlapis, isolasi `airportScope`, dan penyembunyian unit `L3_RESTRICTED` (`veh_synth_04`) dari `operational_officer`.
3. Penjaga `SYNTHETIC`-only menolak `isOfficialCgkData: true`; deteksi konflik penempatan slot pos memblokir duplikasi `STA-SYNTH-MAIN / BAY-SYN-01` (`409 STATION_SLOT_CONFLICT`).
4. Validasi monotonik menolak regresi odometer/engine hours (`400 USAGE_METER_REGRESSION`) dan menolak `operational_run` pada armada `unserviceable` (`409 VEHICLE_UNAVAILABLE_FOR_USAGE`), sambil menjaga hash konfigurasi tetap valid.
5. Defek `critical` otomatis menurunkan status armada ke `unserviceable` (`triggersCategoryReview: true`); penutupan defek mewajibkan verifikasi independen SoD (`403 SOD_VIOLATION` bila pelapor memverifikasi sendiri).
6. *Maker-checker* SoD pada persetujuan armada, immutability catatan `approved`, revisi `v2` menjaga hash `v1`, rollback non-destruktif `v3`, dan deteksi manipulasi langsung (*tamper detection*).
7. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`).
8. Kontrak antarmuka masa depan `Inc. 04–06` terverifikasi `CONTRACT_ONLY_NOT_IMPLEMENTED`, port eksternal `networkCallsAllowed: false`, dan dashboard tidak pernah mengklaim kepatuhan kategori PKP-PK (`PENDING_REGULATORY_BASELINE`, `isActualCompliance: false`).
9. Router HTTP Express terisolasi: `401` tanpa autentikasi, `400` penolakan field tak dikenal (Zod `.strict()`), serta ekspor CSV ber-header `X-Content-Type-Options: nosniff` yang menyaring armada `L3` dari `auditor`.

---

## 3. Pengukuran Bundle Produksi (`NODE_ENV=production npm run build`)

| Metrik (termasuk `<link rel="modulepreload">` pada `dist/index.html`) | Increment 02 | Increment 03 | Batas |
|---|---|---|---|
| **Eager JS (Raw / Gzip)** | `376,464 B` / `116,576 B` | **`376,464 B` / `116,576 B`** (`+0 B`) | — |
| **Eager CSS (Raw / Gzip)** | `67,277 B` / `12,723 B` | **`67,277 B` / `12,723 B`** (`+0 B`) | — |
| **Total Eager JS+CSS (Raw / Gzip)** | `443,741 B` / `129,299 B` | **`443,741 B` / `129,299 B`** | **`< 500 kB`** (`PASS`) |
| **Lazy Seed Data di Boot Bundle** | `false` | **`false`** | `false` |

---

## 4. Verifikasi Integritas Manifest Sebelumnya

| Manifest | Hasil Verifikasi | Drift |
|---|---|---|
| `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` | **`36/36 MATCH`** (subset **`34/34 MATCH`**) | **`0`** |
| `CR_OPS_001_INC01_CHECKSUM_MANIFEST.json` (`Inc. 00 + 01`) | **`18/18 MATCH`** | **`0`** |
| `CR_OPS_001_INC02_CHECKSUM_MANIFEST.json` (`Inc. 02`) | **`12/12 MATCH`** | **`0`** |

---

**Increment 04–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
