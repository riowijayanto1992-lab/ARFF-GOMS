# ARFF CORE — STAGE 04 (`CR-OPS-001`)
## INCREMENT 02 — TEST & VERIFICATION REPORT

| Atribut | Nilai |
|---|---|
| **Stage / Change Request** | **Stage 04 — `CR-OPS-001`** |
| **Increment** | **`Increment 02 — Personnel & Shift Management`** |
| **Tanggal** | `2026-12-30` |
| **Status Keseluruhan** | **`PASS (LOCAL SYNTHETIC ONLY)`** |

---

## 1. Ringkasan Eksekusi Pengujian

| Kategori Pengujian | Perintah / Metode | Hasil | Durasi |
|---|---|---|---|
| **Baseline Regression (`CR-STAB-001`)** | `NODE_ENV=test npm test -- --test-concurrency=1` | **`819/819 PASS`** (26 suites, 0 fail, 0 skipped) | `130,509.99 ms` |
| **`CR-OPS-001 Inc. 01` Suite** | `NODE_ENV=test node --import tsx --test tests/crOps001.inc01.opsMasterData.test.ts` | **`9/9 PASS`** (1 suite, 0 fail) | `412.89 ms` |
| **`CR-OPS-001 Inc. 02` Suite (Baru)** | `NODE_ENV=test node --import tsx --test tests/crOps001.inc02.opsPersonnel.test.ts` | **`9/9 PASS`** (1 suite, 0 fail) | `306.13 ms` |
| **Total Gabungan Terverifikasi** | Baseline + Inc. 01 + Inc. 02 | **`837/837 PASS`** | — |
| **TypeScript & Lint** | `lint_applet` (`tsc --noEmit`) | **`PASS`** (`0` errors) | — |
| **Build Compile Check** | `compile_applet` | **`PASS`** | — |
| **Dependency Security Audit** | `bun audit --json` | **`1 moderate`** (`minimatch@11.0.21`, dev-tooling only; tidak berubah) | — |
| **Visual UAT (Manual Browser)** | — | **`NOT TESTED`** (tetap terbuka: `QA-VIS-01`) | — |

---

## 2. Rincian 9 Pengujian Baru (`tests/crOps001.inc02.opsPersonnel.test.ts`)

1. Integrasi baca-saja ke stasiun Increment 01 (`STA-SYNTH-MAIN`, `STA-SYNTH-CMD`) tanpa mutasi hash; stasiun tak dikenal ditolak (`INVALID_STATION_REFERENCE`).
2. Tidak ada penggunaan proxy `documents.delete`; RBAC berlapis, isolasi `airportScope`, dan penyembunyian `L3_RESTRICTED` dari `operational_officer` terverifikasi.
3. Validasi anti-PII menolak pola email/NIK dan penjaga `SYNTHETIC`-only menolak `dataOrigin: 'OFFICIAL_CGK'`.
4. Deteksi benturan jadwal deterministik memblokir tumpang tindih hari yang sama dan lintas tengah malam (`22:00–06:00` vs `04:00–12:00`), serta mengizinkan transisi tepi berurutan (`06:00` → `06:00`).
5. *Maker-checker* SoD pada persetujuan roster (`403 SOD_VIOLATION`), immutability catatan `approved` (`409 RECORD_IMMUTABLE`), revisi `v2` menjaga hash `v1`, rollback non-destruktif `v3`, dan deteksi manipulasi langsung di repositori (*tamper detection*).
6. SoD dan validasi benturan jadwal pada persetujuan tukar shift (*shift swap*).
7. Rollback atomik repositori saat pencatatan audit wajib gagal (`AUDIT_WRITE_FAILED`).
8. Port pasif `ARFF_ACADEMY_QUALIFICATION` mengembalikan `STATUS_UNAVAILABLE` tanpa panggilan jaringan, dan evaluasi kesiapan jujur mengembalikan `INCOMPLETE_NO_BASELINE` (`requiredCount: null`, `gapCount: null`, `isActualCompliance: false`).
9. Router HTTP Express terisolasi: `401` tanpa autentikasi, `201` pencatatan kehadiran operasional, `400` penolakan field tak dikenal (Zod `.strict()`), serta ekspor CSV ber-header `X-Content-Type-Options: nosniff` yang menyaring data `L3` dari `auditor`.

---

## 3. Pengukuran Bundle Produksi (`NODE_ENV=production npm run build`)

| Metrik (termasuk `<link rel="modulepreload">` pada `dist/index.html`) | Increment 01 | Increment 02 | Batas |
|---|---|---|---|
| **Eager JS (Raw / Gzip)** | `376,464 B` / `116,577 B` | `376,464 B` / `116,576 B` | — |
| **Eager CSS (Raw / Gzip)** | `66,209 B` / `12,574 B` | `67,277 B` / `12,723 B` | — |
| **Total Eager JS+CSS (Raw / Gzip)** | `442,673 B` / `129,151 B` | **`443,741 B` / `129,299 B`** | **`< 500 kB`** (`PASS`) |
| **Lazy Seed Data di Boot Bundle** | `false` | **`false`** | `false` |

> Selisih CSS `+1,068 B` disebabkan pemindaian otomatis Tailwind v4 terhadap komponen preview baru yang tidak dipasang di `src/App.tsx`; total eager JS+CSS tetap **`56.26 kB` di bawah batas `500 kB`**.

---

## 4. Verifikasi Integritas Baseline Beku

| Manifest | Hasil Verifikasi | Drift |
|---|---|---|
| `CR_STAB_001_BASELINE_FREEZE_V1_MANIFEST.json` | **`36/36 MATCH`** (subset inti **`34/34 MATCH`** + 2 berkas metadata freeze) | **`0`** |
| `CR_OPS_001_INC01_CHECKSUM_MANIFEST.json` (Inc. 00 + Inc. 01) | **`18/18 MATCH`** | **`0`** |

---

**Increment 03–11: NOT AUTHORIZED.**  
**PRODUCTION READINESS — BLOCKED.**
