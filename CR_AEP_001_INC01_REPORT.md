# ARFF CORE — CR-AEP-001 Increment 01 Report
## Emergency Exercise Master Data (`NON-PRODUCTION SYNTHETIC ONLY`)

- **Organisasi:** PT Angkasa Pura Indonesia
- **Bandara:** Soekarno-Hatta International Airport (`CGK / WIII`)
- **Keputusan Project Owner:** Increment 00 `ACCEPTED WITH CONDITIONS`; Increment 01 `APPROVED — NON-PRODUCTION SYNTHETIC ONLY`
- **RBAC:** Granular & backward-compatible (tanpa mengubah `shared/rbac.ts` `10 × 18` beku)
- **AI:** Deterministic Synthetic Only (`0` panggilan LLM API aktif)
- **Anggaran Tambahan:** `USD 0` | **Dependency Baru:** `0` (`deps: 19`, `devDeps: 9`)
- **Production Readiness:** **`BLOCKED`** | **Increment 02:** **`NOT AUTHORIZED`**

---

## 1. Implementasi Master Data (Aditif & Terisolasi)

| File Baru / Diubah | Cakupan | SHA-256 |
| :--- | :--- | :--- |
| `shared/aepMasterData.ts` | 10 domain master data (mencakup 5 kelompok wajib: jenis latihan & kategori darurat, aircraft reference & lokasi latihan, instansi/peran/sumber daya, training objectives & evaluation criteria, scenario classification & exercise lifecycle), RBAC granular backward-compatible (`AEP_GRANULAR_RBAC_MATRIX`, `hasAepCapability`), state machine master & exercise lifecycle, serta konstanta `AEP_SYNTHETIC_BANNER`. | `177ef0723d621505543771f81f70c113f8ec0ada1e760297dbd5a03579f3a3d3` |
| `server/services/aep/aepMasterDataSeed.ts` | Dataset seed sintetis deterministik dengan penanda eksplisit `dataOrigin: 'SYNTHETIC'`, `isOfficialCgkData: false`, dan label `PENDING_INTERNAL_CGK_SOURCE` untuk informasi internal CGK yang belum tersedia. Referensi publik yang dipakai hanya sumber terverifikasi (`ICAO Annex 14 Vol I` 9.1.13, 9.2.27–9.2.28; `ICAO Doc 9137 Part 7`; `PM 95 Tahun 2021`). | `c4112839e2c17751e04b42c12f460a7096e4eb883e0a9909cd6cc35aa8442054` |
| `server/services/aep/aepMasterDataService.ts` | Service in-memory terisolasi dengan validasi Zod, deteksi duplikat kode, pemblokiran klaim `OFFICIAL_CGK` (`403`), isolasi bandara (`403`), isolasi kerahasiaan `L3_RESTRICTED`/`L4_CONFIDENTIAL` (`403`), SoD maker-checker (`409 SOD_VIOLATION`), immutability arsip (`409`), audit wajib (`mandatory: true`) dengan rollback otomatis, dan hash SHA-256 snapshot pada status `approved`. | `100a695d296707cfa11a0becdbfd3605f3666cf0cb9c23571d9a37d6e59eb2fb` |
| `server/routes/aepMasterDataRoutes.ts` | Router Express terisolasi untuk master data (belum dipasang ke `server/app.ts` agar permukaan runtime `CR-002F Baseline V1.0` tetap utuh). | `d173bf1f98369760598de2f9c16e4c2e36ac3dbe8d7a37dc7897825b93fdbc50` |
| `tests/crAep001.inc01.masterData.test.ts` | Suite pengujian `AEP1-001..AEP1-020` (unit + RBAC 10 peran + SoD + confidentiality + audit rollback + HTTP router). | `59e46c78cf08d3a6293ab08f85df6e005c33643f4248767a2abd5a2db24e7590` |
| `package.json` | Hanya baris `"test"` (menambahkan `tests/crAep001.inc01.masterData.test.ts` → `25` file test). | `c98809118d21197d8facfb6ca83f0766136d26db843a2029ca7ebae5b2612cb6` |

---

## 2. Verifikasi & Acceptance Criteria

| Pemeriksaan | Hasil Aktual |
| :--- | :--- |
| Unit & HTTP test Increment 01 (`AEP1-001..020`) | **`20 / 20 PASS`** (`0 fail`, `0 skipped`, `1192.623105 ms`) |
| Regresi sekuensial penuh (`25` file, `11 suites`) | **`542 / 542 PASS`** (`0 fail`, `0 cancelled`, `0 skipped`, `0 todo`, `110049.471717 ms`) |
| TypeScript (`tsc --noEmit`) | **`PASS`** (`0 errors`) |
| Production build (`vite build`) | **`PASS`** |
| Dependency audit (`bun audit --json`) | **`{}`** (`0` vulnerability, `0` dependency baru) |
| Integritas baseline `CR-002F V1.0` | **`19/20` SHA-256 IDENTIK** (hanya `package.json` baris `"test"` berubah; `bun.lock` & seluruh file `shared/`/`server/`/`src/` beku tidak disentuh) |

Seluruh kriteria penerimaan Increment 01 terpenuhi:
- 5 kelompok master data (10 domain) terimplementasi dengan penanda `SYNTHETIC`.
- Validasi Zod, RBAC granular backward-compatible, SoD (`maker !== checker`), kerahasiaan `L3`/`L4`, isolasi bandara, SHA-256 snapshot, dan audit wajib dengan rollback terverifikasi.
- Tidak ada fabrikasi data operasional resmi CGK atau referensi regulasi yang belum terverifikasi.

---

## 3. Rollback Procedure

1. Salin kembali `docs/archive/pre-cr-aep-001-inc1-snapshot/package.json.bak` ke `package.json` (SHA-256: `b6d5194e8eef0b912f1133cc9e2a83ad052aac5ab989dcadca8e9b4c03a2966c`).
2. Hapus `shared/aepMasterData.ts`, `server/services/aep/`, `server/routes/aepMasterDataRoutes.ts`, dan `tests/crAep001.inc01.masterData.test.ts`.
3. Jalankan ulang `NODE_ENV=test npm test -- --test-concurrency=1` (target kembali `522/522 PASS`), `tsc --noEmit`, dan `vite build`.

---

## 4. Remaining Blockers

- **`SEC-BYPASS-01/02/03`** (`CR-002F`): `OPEN` (jalur remediasi terpisah).
- **`ISS-EXT-003`**: `OPEN`.
- **Sumber primer internal CGK** (AEP CGK/WIII, SOP PKP-PK CGK, amandemen teknis DJPU, kategori/armada RFF): `PENDING_INTERNAL_CGK_SOURCE`.
- **Corporate Malware Scanner & Production OS Sandbox**: `PENDING IT/SOC`.
- **Verifikasi visual desktop/mobile**: `NOT TESTED` (`NO_BROWSER_SCREENSHOT_TOOL`).
- **Actual document processing**: `BLOCKED` | **PPTX upload**: `DISABLED`.
- **AI API aktif, dependency baru, mutasi database aktif, cloud, billing, deployment, & Increment 02**: `NOT AUTHORIZED`.
- **Production Readiness**: **`BLOCKED`**.
