# ARFF CORE — CR-STAB-001
## INCREMENT 05 — UI/UX & VISUAL UAT AUDIT REPORT

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 05 (UI/UX & Visual UAT) |
| **Status Lingkungan** | `NON-PRODUCTION ONLY` (Synthetic Data Only) |
| **Anggaran Tambahan** | `USD 0` |
| **Tanggal** | `2026-12-30` |
| **Ketersediaan Browser Tool** | **TIDAK TERSEDIA** (`NO_BROWSER_BINARIES`, `NO_HEADLESS_PACKAGES`) |
| **Status Visual UAT Aktual (Browser)** | **`NOT TESTED`** — Wajib dijalankan manual via checklist |
| **Status Evaluasi CSP Live Browser** | **`NOT TESTED`** — Analisis statis selesai; uji konsol browser menunggu Visual UAT manual |
| **Perubahan Source Code pada Inc. 05** | **`0` file** (`0` deviasi baru terhadap frozen baseline) |
| **Increment 06 & Stage 04** | **`NOT AUTHORIZED`** |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Ringkasan Eksekutif

Audit UI/UX menyeluruh telah dilakukan secara statis terhadap kode sumber seluruh modul Stage 01–03, artefak build produksi (`NODE_ENV=production`), konfigurasi header keamanan/CSP, serta kesiapan cetak AAR A4. Tidak ditemukan alat otomasi browser (`chromium`, `chrome`, `firefox`, `playwright`, `puppeteer`) pada container runtime, sehingga sesuai instruksi Project Owner:

- **Visual UAT di browser aktual:** **`NOT TESTED`** (bukan `PASS`).
- **Evaluasi CSP HTML Enforcing di browser aktual:** **`NOT TESTED`**.
- **Manual Visual UAT Checklist** lengkap telah diterbitkan pada `CR_STAB_001_INC05_MANUAL_VISUAL_UAT_CHECKLIST.md`.
- Identitas visual ARFF CORE (Midnight Navy `#0B1F3A`, Deep Navy `#102A43`, Corporate Blue `#164E78`, Teal `#008B8B`/`#00C8C8`, Surface `#F5F7FA`, tipografi `Plus Jakarta Sans` / `Public Sans` / `IBM Plex Mono`) tetap utuh **100%** tanpa redesign.

---

## 2. Hasil Audit UI/UX per Area Modul (Static Code Review)

| Area Audit | Bukti Sumber | Status Statis | Status Browser UAT | Temuan Kunci |
|---|---|---|---|---|
| **Login & Google SSO** | `src/pages/LoginPage.tsx` | **PASS (Static)** | `NOT TESTED` | Single-action Google SSO fail-closed (`role="alert"`, `aria-live="assertive"`, `aria-busy`, submit lock), gambar hero `<picture>` WebP (`87K`) + JPG fallback (`771K`), `decoding="async"`, `fetchPriority="high"`, panel visual disembunyikan di mobile (`hidden lg:block`). |
| **Dashboard, Hero Banner, Sapaan & Jam WIB** | `src/pages/DashboardPage.tsx` | **PASS w/ Note** | `NOT TESTED` | Sapaan dinamis `Asia/Jakarta` (Pagi 04–10, Siang 11–14, Sore 15–17, Malam 18–03), nama dari authenticated profile, jam real-time `HH:mm:ss WIB` dengan `tabular-nums` dan cleanup `clearTimeout`/`clearInterval`. **Catatan (`UX-CLK-01`):** interval header (`15s`, `HH:mm`) belum berbagi state dengan Hero (`1s`, `HH:mm:ss`). |
| **Header, Sidebar & Footer** | `src/components/AppShell.tsx` | **PASS (Static)** | `NOT TESTED` | Header sticky navy `#0B1F3A`, sidebar collapsible desktop (`w-[272px]`/`w-[72px]`), mobile drawer (`role="dialog"`, `aria-modal="true"`, backdrop + `Escape`), breadcrumb bandara dinamis, pusat notifikasi & dropdown akun dengan click-outside + `Escape`, footer korporat. Jam header disembunyikan di `< xl` (`hidden xl:flex`). |
| **Responsive Desktop / Tablet / Mobile** | `src/pages/**/*.tsx` | **PASS w/ Note** | `NOT TESTED` | Breakpoint Tailwind (`sm:`, `md:`, `lg:`, `xl:`) konsisten di seluruh halaman utama & modul AEP. **37/40** tabel memiliki wrapper `overflow-x-auto`/`overflow-auto`. **Pengecualian (`UX-AAR-02`):** 3 tabel cetak di `AepAarPreview.tsx` (baris 966, 990, 1036) belum dibungkus `overflow-x-auto`. |
| **Navigation, Tables, Forms, Dialogs & SVG Charts** | `src/App.tsx`, `src/components/DashboardCharts.tsx`, `src/components/ConfirmDialog.tsx` | **PASS w/ Note** | `NOT TESTED` | Route guard RBAC fail-closed (`AccessDenied`). Pure accessible SVG charts (`role="img"`, `aria-label`, `<title>`, `tabIndex={0}` focus/hover, zero chart library bloat). **Catatan (`UX-DLG-01`):** `ConfirmDialog.tsx` belum memiliki penutupan tombol `Escape`, klik backdrop, dan focus trap. |
| **Loading, Error, Empty & Access-Denied States** | `src/components/LoadingSkeleton.tsx`, `ErrorBanner.tsx`, `ErrorBoundary.tsx`, `EmptyState.tsx`, `App.tsx` | **PASS w/ Note** | `NOT TESTED` | Fallback `<Suspense>` responsif (`ShellLoadingFallback`, `RoutePageFallback`, `aria-busy="true"`), `KpiGridSkeleton`, `TableSkeleton`, `ErrorBanner` (`role="alert"` + tombol retry), `EmptyState`, dan `AccessDenied`. **Catatan (`UX-ERR-01`):** `ErrorBoundary.tsx` menampilkan raw `error.message` dalam `<pre>` dan memakai tombol `bg-slate-900` (belum diselaraskan ke `#0B1F3A`). |
| **AAR Print-Ready A4** | `src/pages/aep/AepAarPreview.tsx`, `src/index.css` | **PARTIAL (Static)** | `NOT TESTED` | Tombol `window.print()`, `print:hidden` pada header/toolbar/tab, kanvas `max-w-[210mm] min-h-[297mm]`. **Temuan (`UX-AAR-01`):** kelas `print-break-avoid` dipakai **7×** di `AepAarPreview.tsx` tetapi **tidak terdefinisi** di `src/index.css` maupun Tailwind v4 (yang benar: `break-inside-avoid`), dan belum ada `@page { size: A4; }` di `src/index.css`. |
| **Aksesibilitas & Reduced Motion** | `src/index.css`, komponen inti | **PASS (Static)** | `NOT TESTED` | `:focus-visible` outline `#008B8B`, `@media (prefers-reduced-motion: reduce)` aktif, `aria-label`/`aria-current`/`aria-expanded` konsisten. Zero `dangerouslySetInnerHTML`/`innerHTML`/`eval()`. |

---

## 3. Verifikasi Lazy Loading & Payload Produksi (`NODE_ENV=production`)

Hasil eksekusi aktual `NODE_ENV=production npm run build` (`vite v8.4.5`, `1.27s`, `0` chunk warning):

| Metrik | Hasil Aktual | Target | Status |
|---|---:|---:|---|
| Main entry (`index-zx8OTPXt.js`) | `35.23 kB` (gz `11.37 kB` Node / `11.40 kB` Vite) | `< 500 kB` | **PASS** |
| Total eager JS (`<script>` + `modulepreload`, 6 file) | **`376.46 kB`** (gz `116.58 kB`) | `< 500 kB` | **PASS** |
| Total eager JS + CSS (7 file) | **`441.65 kB`** (gz `129.01 kB`) | `< 500 kB` | **PASS** |
| Total seluruh JS (27 chunk, eager + lazy) | `1,222.29 kB` (gz `351.42 kB`) | Informational | **PASS** |
| `firebase-data` (`343.41 kB`) & `dataService` (`190.97 kB`) di `dist/index.html` | **`false`** (100% lazy) | Deferred post-auth | **PASS** |

Rincian `modulepreload` eager: `rolldown-runtime` (`0.59 kB`), `react-vendor` (`217.83 kB`), `firebase-core` (`30.42 kB`), `firebase-auth` (`78.95 kB`), `icons-vendor` (`13.44 kB`).

---

## 4. Evaluasi CSP HTML Enforcing

### 4.1 Konfigurasi Aktual (`server/middleware/requestContext.ts`)
- **Route `/api/*`:** **Enforcing** `Content-Security-Policy`:
  `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
- **Route HTML / SPA (`non-/api`):** **Masih `Content-Security-Policy-Report-Only`** (belum enforcing):
  `default-src 'self'; script-src 'self' https://apis.google.com https://www.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://accounts.google.com; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self'`
- **Header pendukung:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security` (ketika HTTPS / `x-forwarded-proto: https`).

### 4.2 Analisis Kompatibilitas Statis sebelum Enforcing
1. **Inline Styles (`SEC-CSP-02`):** Ditemukan **80+ atribut `style={{ ... }}`** pada 13 file `.tsx` (terbanyak: `AepAarPreview.tsx` 17, `AepIntelligencePreview.tsx` 12, `AepCapaPreview.tsx` 10, `AepCompliancePreview.tsx` 10, `DashboardCharts.tsx` 3, `LoadingSkeleton.tsx` 1, `DashboardPage.tsx` 1, `KnowledgePlatformPage.tsx` 1). Oleh sebab itu, `style-src` **masih membutuhkan `'unsafe-inline'`** jika CSP dipromosikan ke enforcing sebelum inline style tersebut direfaktor.
2. **Inline Script / Eval:** **0** `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, maupun `new Function` pada `src/`.
3. **Google Fonts & Firebase Auth:** `fonts.googleapis.com`, `fonts.gstatic.com`, `apis.google.com`, `www.gstatic.com`, `*.googleapis.com`, `*.firebaseapp.com`, dan `accounts.google.com` sudah tercakup pada kebijakan Report-Only.
4. **Directive Belum Terpasang pada HTML CSP:** `frame-ancestors` belum ditentukan pada respons HTML (catatan: preview iframe AI Studio tidak kompatibel dengan `frame-ancestors 'none'`).
5. **Pengujian Browser Aktual:** **`NOT TESTED`** — **Jangan mempromosikan `Content-Security-Policy-Report-Only` ke `Content-Security-Policy` enforcing sebelum uji DevTools Console bersih di browser aktual.**

---

## 5. Bukti Verifikasi Build, Regresi, TypeScript, Dependency & Baseline

| Pemeriksaan | Hasil Aktual |
|---|---|
| Baseline & Final Regression (`NODE_ENV=test npm test -- --test-concurrency=1`) | **PASS** (`819/819 PASS`, `26 suites`, `0 fail`, `0 cancelled`, `0 skipped`, `132.99s`) |
| `compile_applet` | **PASS** (`Build succeeded - the applet is compiled`) |
| `lint_applet` (`tsc --noEmit`) | **PASS** (`0` error) |
| `NODE_ENV=production npm run build` | **PASS** (`1.27s`, `0` chunk warning, eager JS+CSS `441.65 kB`) |
| `bun audit --json` | **`1 moderate`** (`minimatch@11.0.21`, `GHSA-p9q2-3w37-w9wr`, CVSS `5.9`, dev/lint tooling only via `eslint@10.17.0`) — tercatat di `CR_STAB_001_INC05_OPEN_ISSUES_REGISTER.md` tanpa mengubah dependency |
| Rollback Snapshot | `docs/archive/pre-cr-stab-001-inc05-snapshot/` (`SNAPSHOT_SHA256.txt`: `efc1ce8f0de896cb4347c92ef6d6a73aadba9b9f73cb18dce7e5a6c85dc8c7f4`) |
| Prior Manifests (`CR_002F`, `CR_AEP_001`, `INC01`–`INC04`) | **100% UNCHANGED** (`0` deviasi baru) |

---

## 6. Status Akhir

- **Visual UAT (Desktop / Tablet / Mobile):** **`NOT TESTED`**
- **CSP HTML Enforcing (Live Browser):** **`NOT TESTED`**
- **Increment 06 dan Stage 04:** **`NOT AUTHORIZED`**
- **Production Readiness:** **`BLOCKED`**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
