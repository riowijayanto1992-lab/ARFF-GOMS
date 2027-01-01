# ARFF CORE — CR-STAB-001 Bundle Optimization & Performance Plan

**Baseline Terukur (`CSA-001`):**
- `dist/assets/index-CiT5nYuB.js`: **`1,559.26 kB`** (`gzip: 413.38 kB`) — melampaui peringatan 500 kB Vite.
- `dist/assets/index-wVTvedto.css`: **`65.00 kB`** (`gzip: 12.50 kB`).
- Build time: **`1.44 s`**.
- Kategori Pekerjaan: **100% Lokal — USD 0** (tanpa dependency baru; belum diubah pada Inc. 00).

---

## 1. Rencana Optimasi Bertahap (Tanpa Dependency Baru)

| Tahap | Pekerjaan | Target Teknis | Estimasi Risiko |
|---|---|---|---|
| **P1 — Route-Level Code Splitting** | Gunakan `React.lazy()` + `<Suspense>` di `src/App.tsx` untuk halaman berat (`KnowledgePlatformPage`, `ExerciseManagementPage`, `DocumentManagementPage`, `DashboardPage`, `UserManagementPage`, `AuditTrailPage`). | Turunkan *initial entry chunk* jauh di bawah **`500 kB`** (minified) / `<180 kB` gzip. | Rendah |
| **P2 — Vendor Chunk Splitting** | Konfigurasi `build.rolldownOptions.output.codeSplitting` (atau `manualChunks` sesuai Vite 8) memisahkan `react`/`react-dom`, `firebase`, dan `lucide-react`. | Meningkatkan efisiensi caching browser lintas rilis. | Rendah |
| **P3 — Modularisasi 4 Halaman Monolitik** | Pecah bertahap (terkait `UX-11`): `KnowledgePlatformPage.tsx` (`2,143` baris), `ExerciseManagementPage.tsx` (`1,750` baris), `DocumentManagementPage.tsx` (`1,352` baris), `DashboardPage.tsx` (`1,229` baris). | File halaman lebih mudah dirawat & diuji (<400–600 baris per modul). | Sedang (jangan dilakukan bersamaan dengan patch keamanan) |
| **P4 — Hygiene `package.json`** | Pindahkan build/dev/lint tools (`vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `eslint`, `@firebase/eslint-plugin-security-rules`, `@types/multer`) ke `devDependencies`. Evaluasi status `@google/genai` (saat ini unconfigured/tidak aktif). | Mengurangi jejak instalasi produksi tanpa mengubah fungsionalitas. | Rendah (wajib verifikasi build & lockfile) |
| **P5 — Validasi `start` Script & Multi-Page Preview** | Verifikasi runtime target container untuk `"start": "node server.ts"` (atau tambahkan build step server JS). Tentukan apakah `11` berkas `aep-*-preview.html` tetap *dev-only* atau masuk multi-page input `vite.config.ts`. | Hilangkan risiko gagal boot di container produksi. | Rendah |

## 2. Target Uji Performa (Tahap Berikutnya)
- Jalankan **Lighthouse / Web Vitals** (LCP, INP, CLS) setelah `QA-VIS-01` tersedia di browser nyata.
- Lakukan **load test ringan** di staging sebelum go-live produksi (`NOT TESTED` saat ini).

**Catatan:** Optimasi ini **tidak** mengubah logika bisnis maupun baseline beku pada Increment 00.
