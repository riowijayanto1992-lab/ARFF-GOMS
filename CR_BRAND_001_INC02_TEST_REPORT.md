# CR-BRAND-001 — INC-02 TEST REPORT

**Mode Uji:** `NODE_ENV=test` (lokal, sintetis, USD 0, tanpa jaringan eksternal / AI API aktual)  
**Total Pengujian:** **`943 / 943 PASS`** (`934` baseline + `9` tes branding INC-02) · **`0 fail`** · **`0 skipped`**

---

## 1. Ringkasan Eksekusi Regresi Penuh

| Batch / Suite | Berkas | Jumlah Tes | Lulus | Gagal |
| :--- | ---: | ---: | ---: | ---: |
| Batch A (`authFreezeV1`, `cr001`, `cr002a–f`) | 17 | 399 | 399 | 0 |
| Batch B (`crAep001` Inc. 01–12, `crAuth*`) | 16 | 315 | 315 | 0 |
| Batch C (`crOps001` Inc. 01–08, `crSdr001` SDR-01–04, `crStab001` Inc. 01–03, `remediation`, `stage1`, `stage2`, `waveA`) | 19 | 220 | 220 | 0 |
| **Subtotal Baseline** | **52** | **934** | **934** | **0** |
| **Baru: `tests/crBrand001.inc02.loginShell.test.ts`** | **1** | **9** | **9** | **0** |
| **GRAND TOTAL** | **53** | **943** | **943** | **0** |

*Catatan Lingkungan:* Pemanggilan awal Batch A tanpa `NODE_ENV=test` memicu proteksi keamanan fail-closed `TEST_SCANNER_FORBIDDEN_IN_PRODUCTION` (perilaku yang benar karena lingkungan kontainer tidak menyetel `NODE_ENV=test`). Setelah dijalankan dengan `NODE_ENV=test`, seluruh **399/399** tes Batch A lulus bersih.

---

## 2. Detail Tes Branding Baru (`tests/crBrand001.inc02.loginShell.test.ts`)

1. `INC02-01` — `ArffSageLogo` memakai aset final `INC-01` (WebP + fallback PNG) dan tidak merender *descriptor* pada markup logo. **PASS**
2. `INC02-02` — Komponen `ARFFLogo.tsx` dan 3 file crest resmi korps ARFF tetap utuh. **PASS**
3. `INC02-03` — `LoginPage` memakai `ArffSageLogo` responsif (`68/78/84 px`), mempertahankan hero background WebP/JPG, crest resmi, dan alert `backendSessionError`. **PASS**
4. `INC02-04` — `AppShell` menerapkan `ArffSageLogo` pada header (`header-plate` responsif `30/38/48/52 px`), sidebar mobile, footer, dan default `pageTitle` sambil menjaga seluruh rute, breadcrumb dinamis, dan lima domain. **PASS**
5. `INC02-05` — Layar splash `src/App.tsx` menggunakan `ArffSageLogo` tanpa mengubah routing/auth. **PASS**
6. `INC02-06` — `index.html` memuat `<title>`, `theme-color`, `og:title`, `twitter:title`, favicons/PWA icons `INC-01`, link `manifest.webmanifest`, dan bebas registrasi service worker. **PASS**
7. `INC02-07` — `public/manifest.webmanifest` mendefinisikan identitas PWA `ARFF SAGE` (`#0B1F3A`, ikon `192`/`512` `any` + `maskable`, tanpa `sw.js`/`service-worker.js`). **PASS**
8. `INC02-08` — `metadata.json` tetap menjaga identifier legacy `ARFF CORE` untuk kompatibilitas `CR001-05`. **PASS**
9. `INC02-09` — Tidak ada referensi ke arsip placeholder `sage-placeholders/*` maupun registrasi service worker baru pada file shell aktif. **PASS**

---

## 3. Verifikasi Build, Typecheck, Bundle & Audit Dependensi

| Pemeriksaan | Hasil |
| :--- | :--- |
| `compile_applet` | **PASS** |
| `lint_applet` (`tsc --noEmit`) | **PASS (0 error)** |
| `NODE_ENV=production npm run build` | **PASS** |
| Eager Bundle (`dist/index.html`) | **`444.83 kB`** (`< 500 kB` — **PASS**; `+1.18 kB` vs `443.65 kB`) |
| `package.json` SHA-256 | `0d861cb40ae2139b9a6913f695799f0435886d935f80f97b5414f11220b9512d` (**IDENTIK**) |
| `bun.lock` SHA-256 | `569707cb46ef15676a24ed38990ab8993e2e0fa9fa53830a07da726d923e0290` (**IDENTIK**) |
| `bun audit --json` | **3 moderate** (0 high, 0 critical — dev/lint tooling: `minimatch`, `@isaacs/nonrecursive-glob-match`) |
| Verifikasi 22 Manifest Historis | **451 asersi · 3 deviasi terkendali · `0` drift tidak sah** |

*Belum Diuji (Dipertahankan Transparan):* Visual UAT lintas perangkat fisik (smartphone 360–430 px, tablet, desktop), Lighthouse, Core Web Vitals, dan uji installability PWA di browser nyata dicatat pada `QA-VIS-01`.

---

`SDR-05–14: ON HOLD.`  
`INC-03–04: NOT AUTHORIZED.`  
`PRODUCTION READINESS — BLOCKED.`  
`STOP AFTER INC-02 — WAIT FOR PROJECT OWNER APPROVAL.`
