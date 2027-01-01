# ARFF CORE — Controlled Deviation Record (`package.json`)

- **Program:** `CR-AEP-001` (Increment 01 & Increment 02)
- **Status Baseline Beku:** `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` **TIDAK DITIMPA / TIDAK DIUBAH**
- **Status Deviasi:** **CONTROLLED DEVIATION — TEST SCRIPT REGISTRATION ONLY**
- **Tanggal Verifikasi:** `2026-12-28`
- **Anggaran Tambahan:** **`USD 0`**

## 1. Bukti Verifikasi `package.json` (Increment 01 vs `CR-002F Baseline V1.0`)

| Berkas | SHA-256 (`CR-002F Baseline V1.0`) | SHA-256 (Pra-Increment 02) | Status |
| :--- | :--- | :--- | :---: |
| `package.json` | `b6d5194e8eef0b912f1133cc9e2a83ad052aac5ab989dcadca8e9b4c03a2966c` | `c98809118d21197d8facfb6ca83f0766136d26db843a2029ca7ebae5b2612cb6` | **Controlled Deviation (line 13 only)** |
| `bun.lock` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` | **IDENTIK (`0` dependency baru)** |

## 2. Diff Aktual (`diff -u`)

```diff
--- docs/archive/pre-cr-aep-001-inc1-snapshot/package.json.bak
+++ package.json
@@ -10,7 +10,7 @@
     "preview": "vite preview",
     "clean": "rm -rf dist server.js",
     "lint": "tsc --noEmit",
-    "test": "tsx --test ... tests/cr002f.uxRemediation.test.ts"
+    "test": "tsx --test ... tests/cr002f.uxRemediation.test.ts tests/crAep001.inc01.masterData.test.ts"
   },
```

- **Perubahan:** Hanya menambahkan berkas pengujian terisolasi `tests/crAep001.inc01.masterData.test.ts` pada baris `scripts.test` (baris 13).
- **Yang TIDAK berubah:** `name`, `version`, `type`, `scripts.dev`, `scripts.start`, `scripts.build`, `scripts.preview`, `scripts.clean`, `scripts.lint`, `dependencies` (`19`), `devDependencies` (`9`), serta `bun.lock`.

## 3. Penambahan Terkendali pada Increment 02

Pada Increment 02, hanya satu berkas pengujian baru (`tests/crAep001.inc02.scenarioBuilder.test.ts`) yang ditambahkan ke baris `scripts.test` yang sama. `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` tetap dipertahankan utuh sebagai rekaman historis `CR-002F Baseline V1.0`.
