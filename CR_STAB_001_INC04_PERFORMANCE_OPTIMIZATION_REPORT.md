# ARFF CORE — CR-STAB-001
## INCREMENT 04 — PERFORMANCE & BUNDLE OPTIMIZATION REPORT

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 04 (Performance & Bundle Optimization) |
| **Status Lingkungan** | `NON-PRODUCTION ONLY` (Synthetic Data Only) |
| **Anggaran Tambahan** | `USD 0` |
| **Tanggal** | `2026-12-30` |
| **Status Dependency Baru** | `0` (Tidak ada perubahan `package.json` atau `bun.lock`) |
| **Target Initial Main Bundle** | `< 500 kB` — **PASS** (`35.23 kB` entry; `376.46 kB` total eager JS; `441.65 kB` total eager JS+CSS pada `NODE_ENV=production`) |
| **Browser Metrics (Lighthouse / CWV / Load Time)** | **`NOT TESTED`** (menunggu Visual UAT `QA-VIS-01` di browser aktual) |
| **Increment 05 & Stage 04** | **`NOT AUTHORIZED`** |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekutif

Optimasi performa dan *code splitting* selesai diterapkan tanpa menambahkan dependency baru, tanpa mengubah autentikasi Google SSO/RBAC/audit/data layer, tanpa menyentuh file `src/` yang dibekukan, dan tanpa mengubah manifest freeze sebelumnya.

Dengan memisahkan client Firebase Auth ringan (`src/firebase/authClient.ts`), menerapkan `React.lazy()` + `<Suspense>` untuk `AppShell` dan seluruh 10 halaman rute terautentikasi, mengonfigurasi *vendor chunk splitting* Vite 8 (Rolldown) sehingga `firebase-core` berada di atas `firebase-data` (tanpa *recursive dependency capture* pada `firebase-data`), menghapus *unused imports* pada file non-beku, serta menambahkan varian WebP untuk hero login, **Firestore dan Storage SDK (`firebase-data` + `dataService`) sepenuhnya dikeluarkan dari payload awal tidak terautentikasi**.

### Temuan Kritis Lingkungan Build (`PERF-ENV-01`)
Shell container saat ini mengekspor `NODE_ENV=development`. Ketika `npm run build` (`vite build`) dijalankan tanpa override `NODE_ENV=production`, React men-bundle runtime development (`424.88 kB` vs `217.83 kB` produksi — overhead `+207.05 kB`). Oleh karena itu, laporan ini menyajikan **kedua hasil pengukuran secara transparan** (default container env dan `NODE_ENV=production`), dan merekomendasikan pipeline CI/CD produksi wajib menetapkan `NODE_ENV=production`.

---

## 2. Perbandingan Bundle Sebelum vs Sesudah

### 2.1 Ringkasan Utama (Raw & Gzip)

| Metrik | Baseline (Inc. 03, `npm run build`) | Inc. 04 (Default Env `NODE_ENV=development`) | Inc. 04 (`NODE_ENV=production npm run build`) | Perubahan vs Baseline (Prod) |
|---|---:|---:|---:|---:|
| **Main Entry Chunk (`index-*.js`)** | `1,559.26 kB` (gz `413.38 kB` Vite / `411.03 kB` Node) | `42.50 kB` (gz `12.35 kB` Vite / `12.34 kB` Node) | **`35.23 kB`** (gz `11.40 kB` Vite / `11.37 kB` Node) | **-97.7%** raw / **-97.2%** gzip |
| **Total Eager JS (`<script>` + `modulepreload`)** | `1,559.26 kB` (gz `411.03 kB` Node) | `590.79 kB` (gz `178.28 kB` Node) | **`376.46 kB`** (gz `116.58 kB` Node) | **-75.9%** raw / **-71.6%** gzip |
| **Total Eager JS + CSS** | `1,624.26 kB` (gz `423.44 kB` Node) | `655.97 kB` (gz `190.72 kB` Node) | **`441.65 kB`** (gz `129.01 kB` Node) | **-72.8%** raw / **-69.5%** gzip |
| **Jumlah Chunk JS** | `1` chunk monolitik | `27` chunks | **`27` chunks** | Route + vendor split |
| **Total Seluruh JS (Eager + Lazy)** | `1,559.26 kB` (gz `411.03 kB` Node) | `1,570.63 kB` (approx., incl. runtime split) | **`1,222.29 kB`** (gz `351.42 kB` Node) | **-21.6%** raw / **-14.5%** gzip |
| **CSS (`index-*.css`)** | `65.00 kB` (gz `12.50 kB` Vite) | `65.18 kB` (gz `12.53 kB` Vite) | `65.18 kB` (gz `12.53 kB` Vite) | `+0.18 kB` (fallback skeleton classes) |
| **Firestore/Storage di `dist/index.html`** | **YA** (monolit) | **TIDAK (`false`)** | **TIDAK (`false`)** | Terisolasi lazy |
| **Vite Chunk Warning (>500 kB)** | **YA** (`1,559.26 kB`) | Tidak (per chunk max `424.88 kB`) | **TIDAK (`0` warning)** | **PASS** |

> **Catatan Kejujuran Teknis:** Target `< 500 kB` tercapai **baik pada level entry chunk (`35.23 kB`) maupun total seluruh payload JS+CSS eager (`441.65 kB`)** tanpa memindahkan beban secara semu ke `modulepreload`. Beban `firebase-data` (`343.41 kB`) dan `dataService` (`190.97 kB`) benar-benar lazy dan baru diunduh setelah pengguna lolos autentikasi.

### 2.2 Rincian Eager Initial Payload (`NODE_ENV=production`)

| Tipe | File | Raw (Bytes) | Raw (kB) | Gzip Node (Bytes) | Gzip Node (kB) |
|---|---|---:|---:|---:|---:|
| `SCRIPT` | `/assets/index-zx8OTPXt.js` | `35,233` | `35.23 kB` | `11,365` | `11.37 kB` |
| `PRELOAD` | `/assets/rolldown-runtime-Dl_DZoUm.js` | `590` | `0.59 kB` | `356` | `0.36 kB` |
| `PRELOAD` | `/assets/react-vendor-CnznKD2T.js` | `217,834` | `217.83 kB` | `67,169` | `67.17 kB` |
| `PRELOAD` | `/assets/firebase-core-KU-Ccy-y.js` | `30,424` | `30.42 kB` | `10,047` | `10.05 kB` |
| `PRELOAD` | `/assets/firebase-auth-ZbVjWDqv.js` | `78,946` | `78.95 kB` | `23,104` | `23.10 kB` |
| `PRELOAD` | `/assets/icons-vendor-qCpo2BGT.js` | `13,437` | `13.44 kB` | `4,535` | `4.54 kB` |
| **Subtotal Eager JS** | **6 file** | **`376,464`** | **`376.46 kB`** | **`116,576`** | **`116.58 kB`** |
| `CSS` | `/assets/index-D40G2o9j.css` | `65,187` | `65.19 kB` | `12,437` | `12.44 kB` |
| **Total Eager JS + CSS** | **7 file** | **`441,651`** | **`441.65 kB`** | **`129,013`** | **`129.01 kB`** |

### 2.3 Verifikasi Graf Import Statis (Zero Leakage ke Firestore/Storage)

Hasil inspeksi import statis pada artefak build:
- `index-*.js` → `rolldown-runtime`, `react-vendor`, `firebase-auth`, `firebase-core`, `icons-vendor`
- `firebase-core-*.js` → `[]`
- `firebase-auth-*.js` → `firebase-core`
- `react-vendor-*.js` → `rolldown-runtime`
- `icons-vendor-*.js` → `rolldown-runtime`, `react-vendor`
- `firebase-data` dan `dataService` → **tidak diimpor secara statis** oleh entry atau vendor eager mana pun.

### 2.4 Rincian Lazy Chunks (`NODE_ENV=production`, Vite Reporter)

| Chunk Lazy | Raw (kB) | Gzip (kB) |
|---|---:|---:|
| `firebase-data-PkJhXcS5.js` | `343.41 kB` | `102.98 kB` |
| `dataService-B8Ilhn4f.js` | `190.97 kB` | `57.88 kB` |
| `KnowledgePlatformPage-BHlWkQFB.js` | `101.74 kB` | `20.34 kB` |
| `ExerciseManagementPage-Cw96v5nQ.js` | `42.40 kB` | `7.82 kB` |
| `DashboardPage-BoOO_nyd.js` | `36.89 kB` | `9.71 kB` |
| `DocumentManagementPage-JGaB4pmx.js` | `32.40 kB` | `7.64 kB` |
| `UserManagementPage-DV5LUF3R.js` | `21.25 kB` | `5.14 kB` |
| `AppShell-BqEo6Q_X.js` | `18.47 kB` | `5.00 kB` |
| `AuditTrailPage-iVQll4gU.js` | `14.07 kB` | `3.81 kB` |
| `sourceLocator-Dx0Y4ycG.js` | `9.81 kB` | `2.96 kB` |
| `SystemSettingsPage-BVxkNfAL.js` | `8.93 kB` | `2.70 kB` |
| `knowledgeClient-BueVgtuF.js` | `5.38 kB` | `2.08 kB` |
| `ProfilePage-Dawu5Is1.js` | `4.45 kB` | `1.75 kB` |
| `documentLifecycle-DBqrr87C.js` | `4.00 kB` | `1.25 kB` |
| `RoleManagementPage-B3HLki6N.js` | `2.73 kB` | `1.19 kB` |
| `OperationalModulePage-BEH4dLNC.js` | `2.05 kB` | `0.84 kB` |
| `StatusText-BwmJp35v.js` | `1.94 kB` | `0.82 kB` |
| `RbacMatrixSection-tt70h3zT.js` | `1.77 kB` | `0.81 kB` |
| `ConfirmDialog-DbnMYWd3.js` | `1.48 kB` | `0.71 kB` |
| `ErrorBanner-DIPWV4Xl.js` | `0.94 kB` | `0.53 kB` |
| `format-B7wXKIDE.js` | `0.67 kB` | `0.44 kB` |

*(Serta chunk `firebase-core`, `firebase-auth`, `react-vendor`, `icons-vendor`, `rolldown-runtime`, dan `index` pada tabel 2.2 — total 27 JS chunks.)*

---

## 3. Rincian Perubahan Implementasi

1. **Pemisahan Firebase Auth Ringan (`src/firebase/authClient.ts` [baru], `src/firebase/config.ts`, `src/context/AuthContext.tsx`):**
   - `authClient.ts` hanya menginisialisasi Firebase App, Auth, dan `GoogleAuthProvider`.
   - `AuthContext.tsx` mengimpor `{ auth, googleProvider }` dari `authClient.ts` sehingga tidak menarik `firebase/firestore` atau `firebase/storage` ke bundle awal.
   - `config.ts` tetap meng-re-export `auth`, `firebaseApp`, dan `googleProvider` demi kompatibilitas penuh bagi seluruh caller existing.
2. **Route-Based Code Splitting, Lazy Loading & Responsive Fallback (`src/App.tsx`, `src/components/LoadingSkeleton.tsx`):**
   - `AppShell` dan seluruh 10 halaman rute terautentikasi dimuat melalui `React.lazy()` + dua `<Suspense>` boundary (`ShellLoadingFallback` dan `RoutePageFallback`, `aria-busy="true"`).
   - `navigate` dan `openUserAudit` dibungkus `useCallback` untuk mengurangi re-render yang tidak perlu.
   - `KnowledgeTabKey` tetap diimpor sebagai *type-only import*.
3. **Konfigurasi Vendor Chunk Splitting Vite 8 / Rolldown (`vite.config.ts`):**
   - Mengganti `__dirname` ke `import.meta.dirname`.
   - Menambahkan `build.rolldownOptions.output.codeSplitting.groups` dengan urutan prioritas: `react-vendor` (30), `icons-vendor` (25), `firebase-core` (22), `firebase-auth` (20, `includeDependenciesRecursively: false`), `firebase-data` (15, `includeDependenciesRecursively: false`).
   - Fix penting saat verifikasi: pemisahan `firebase-core` (`@firebase/app|util|logger|component`) di atas `firebase-data` mencegah Rolldown menyerap helper bersama ke `firebase-data` dan memaksa `firebase-auth` mengimpor `firebase-data` secara statis.
4. **Optimasi Gambar & Asset (`src/assets/images/arff_cgk_station_hero_1797937528603.webp` [baru], `src/pages/LoginPage.tsx`):**
   - Konversi WebP (`convert -strip -quality 82 -define webp:method=6`): `789,407 B` (`771K` JPG) → **`88,822 B`** (`87K` WebP) (**-88.7%**).
   - `LoginPage.tsx` menggunakan `<picture>` dengan `<source type="image/webp" />`, fallback JPG tetap utuh, `decoding="async"`, dan `fetchPriority="high"`.
5. **Pembersihan Unused Import pada File Non-Beku (`src/pages/LoginPage.tsx`, `src/pages/SystemSettingsPage.tsx`):**
   - Menghapus default import `React` yang tidak terpakai di `LoginPage.tsx`.
   - Menghapus import `ALL_PERMISSIONS` dan `ROLE_LIST` yang tidak terpakai di `SystemSettingsPage.tsx`.

---

## 4. Temuan Hygiene & Catatan Teknis (Tidak Diubah pada Inc. 04)

| ID | Kategori | Temuan | Status |
|---|---|---|---|
| `PERF-ENV-01` | Build Pipeline | Container shell mengekspor `NODE_ENV=development`, menambah `+207.05 kB` overhead React dev runtime jika `npm run build` dijalankan tanpa `NODE_ENV=production`. | **OPEN** — Wajib ditegakkan di CI/CD produksi. |
| `PKG-HYGIENE-01` | Asset Duplikat | `public/assets/branding/arff-official.jpeg` (`290,628 B`) dan `public/assets/aistudio/LOGO_ARFF_bb1c97df.jpeg` (`290,628 B`) identik secara ukuran dan tidak direferensikan `src/`. Tidak dihapus agar aman terhadap aset branding eksternal. | **OPEN** — Evaluasi pemilik proyek. |
| `TS-UNUSED-01` | Code Hygiene | Masih ada beberapa simbol tidak terpakai pada file beku/server/test (`src/pages/KnowledgePlatformPage.tsx` [beku], `server/services/comparisonService.ts`, `src/pages/aep/AepCapaPreview.tsx`, `tests/*`). Sengaja dibiarkan agar tidak memicu deviasi file beku atau regresi. | **OPEN** — Prioritas rendah. |
| `DEP-AUDIT-01` | Dependency Audit | `bun audit --json` melaporkan 1 advisory **moderate**: `minimatch@11.0.21` (`GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, `>=11.0.0 <11.0.25`, CWE-407). Rantai dependency: **hanya dev/lint tooling** (`eslint@10.17.0`, `@eslint/config-array`, `@typescript-eslint/typescript-estree`) — tidak dibundel ke client maupun server runtime. | **OPEN** — Tidak diubah karena larangan mutasi dependency / frozen `package.json` & `bun.lock`. |
| `QA-VIS-01` | Visual & Perf UAT | Lighthouse score, Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`), dan waktu muat aktual di desktop/mobile **belum diuji di browser**. | **`NOT TESTED`** — Menunggu Increment Visual UAT yang disetujui. |

---

## 5. Bukti Verifikasi & Integritas Baseline

| Pengujian / Pemeriksaan | Hasil Aktual |
|---|---|
| `compile_applet` (Vite build check) | **PASS** (`Build succeeded - the applet is compiled`) |
| `lint_applet` (`tsc --noEmit`) | **PASS** (`0` error) |
| `NODE_ENV=production npm run build` | **PASS** (`1.34s`, `0` chunk warning, `27` JS chunks) |
| `NODE_ENV=test npm test -- --test-concurrency=1` | **PASS** (`819/819 PASS`, `26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `133.78s`) |
| `bun audit --json` | **`1 moderate` (`minimatch@11.0.21`, dev-tooling only via `eslint@10.17.0`)** — dilaporkan jujur di `DEP-AUDIT-01` |
| `CR_002F_BASELINE_FREEZE_V1_MANIFEST.json` | **UNCHANGED** (`9cadcbeb477bb093d04ed45798cfc8d140a92ff3af208e8a730e352d362f0818`), isi **`16/20 MATCH`** (4 deviasi terdahulu: `package.json`, `server/routes/knowledgeRoutes.ts`, `server/services/knowledgeService.ts`, `shared/knowledgeTypes.ts`) |
| `CR_AEP_001_BASELINE_FREEZE_V1_MANIFEST.json` | **UNCHANGED** (`91697f0f6b6a6abd822b3b957a3581ebc2aeca06a05e2974a7ed66406f37584b`), isi **`30/31 MATCH`** (1 deviasi terdahulu: `server/routes/regulatoryRoutes.ts`) |
| `CR_STAB_001_INC01/02/03_DEVIATION_MANIFEST.json` | **UNCHANGED** |
| Frozen `src/` files (`AppShell`, `DashboardPage`, `ExerciseManagementPage`, `DocumentManagementPage`, `KnowledgePlatformPage`, `KnowledgeAssistantTab`, `ConfirmDialog`, `sourceLocator`) | **0 deviasi baru** (`100% MATCH`) |
| Rollback Snapshot | `docs/archive/pre-cr-stab-001-inc04-snapshot/` (`SNAPSHOT_SHA256.txt`: `b93f8efdb6258619730c5f610481f32d28d42b336b48a4abb185d76bb9bc5dfd`) |

---

## 6. Blocker Terbuka & Status Otorisasi

Seluruh open security blockers (malware scanner produksi, OS sandbox isolasi parser, publikasi `storage.rules`, CSP/HSTS infrastruktur, dan gap regulasi CGK) tetap **OPEN / BLOCKED** tanpa penutupan sepihak.

- **Visual UAT / Lighthouse / Core Web Vitals:** `NOT TESTED`
- **Increment 05 dan Stage 04:** **`NOT AUTHORIZED`**
- **Production Readiness:** **`BLOCKED`**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
