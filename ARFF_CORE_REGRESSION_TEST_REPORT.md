# ARFF_CORE_REGRESSION_TEST_REPORT.md
## Laporan Pengujian Regresi, Build & Integritas — Increment 4

| Atribut | Detail |
| --- | --- |
| **Aplikasi** | ARFF CORE (*COMMAND • OPERATIONS • RESPONSE • EMERGENCY*) |
| **Tanggal Eksekusi** | 24 Desember 2026 |
| **Basis Perbandingan** | Baseline Increment 0 (`76/76 PASS`, `tsc --noEmit`: PASS, `vite build`: PASS) |

---

## 1. Hasil Eksekusi Verifikasi Akhir

| Pemeriksaan | Perintah / Tool | Hasil Aktual | Catatan |
| --- | --- | --- | --- |
| **TypeScript Static Check** | `tsc --noEmit` (`lint_applet`) | **PASS** | 0 error tipe / sintaks / impor |
| **Production Build** | `vite build` (`compile_applet`) | **PASS** | `dist/assets/index-BaQZ37eE.css` (`52K`), `dist/assets/index-BYvxBGkj.js` (`1.2M`) |
| **Regression Test Suite** | `npm test -- --test-reporter=spec` | **76/76 PASS** | `fail: 0`, `cancelled: 0`, `skipped: 0`, `todo: 0`, durasi `18542.56 ms` |
| **Dependensi Baru** | Cek `package.json` | **0 tambahan** | `dependencies: 16`, `devDependencies: 9` (tetap sama) |
| **Aset Gambar di Hasil Build** | `ls -lh dist/src/assets/images/` | **PASS** | `arff_core_hero_landscape_1798102197335.jpg` (`659K`) & `arff_cgk_station_hero_1797937528603.jpg` (`771K`) tersedia |

---

## 2. Pemeriksaan Cakupan Suite Pengujian Regresi

Seluruh suite eksisting lulus 100% tanpa modifikasi pada berkas `tests/*`:
- **Stage 1** (`DOC-T01..T11`, `EX-T01..T07`, autentikasi, RBAC, audit): **PASS**
- **Stage 2** (`REG-001..009`, `SOP-001..008`, `SRC-001..007`, `AI-001..010`, `CMP-001..009`, `SEC-201..204`): **PASS**
- **Remediation & Wave A** (`G2-REV-02..04`, `G1-REV-02`, `IND-02..04`, `WA-REV-01 CONC-01..05`, `WA-REV-02`, `WA-REV-07`): **PASS**

---

## 3. Verifikasi Integritas Berkas Terproteksi & Guardrail Keamanan

| Pemeriksaan | Hasil | Status |
| --- | --- | --- |
| Logo resmi `src/components/BrandMark.tsx` & `public/favicon.svg` | Tidak dimodifikasi sejak Increment 0 / rebranding (`634 B` & `411 B`) | **PASS** |
| Foto potret eksisting `arff_cgk_station_hero_1797937528603.jpg` | Utuh (`771K`), tidak dihapus | **PASS** |
| Pembatasan API Stage 2 di `DashboardPage.tsx` | Terverifikasi: dibatasi ketat `user && canReadDocs && backendSessionReady === true`, state direset saat `user?.uid`, `sessionMode`, atau `backendSessionReady` berubah | **PASS** |
| Allowlist `initialTab` di `KnowledgePlatformPage.tsx` | Terverifikasi: divalidasi melalui `VALID_KNOWLEDGE_TABS` & `resolveSafeTab()`, tanpa menambah/mengubah route | **PASS** |
| Larangan copy operasional fiktif (`DATA SIMULASI`, `Personel Bertugas`, `Kendaraan Siap`, `Kesiapan Fire Station`, `Pleton Bravo`, `Response Time`) | **0 temuan** di seluruh `src/` | **PASS** |
| Larangan garis tebal `border-l-4` | **0 temuan** di seluruh `src/` | **PASS** |
| Berkas backend, database, rules (`server/*`, `shared/*`, `src/api/*`, `src/firebase/*`, `src/context/*`, `firestore.rules`, `storage.rules`, `firebase-applet-config.json`, `firebase-blueprint.json`, `tests/*`, `.env*`, `metadata.json`, `vite.config.ts`) | Tidak disentuh sepanjang Increment 1–4 | **PASS** |
| Catatan Git | Direktori `.git` tidak tersedia pada container; jejak perubahan dan langkah rollback tercatat per berkas di `ARFF_CORE_UI_CHANGE_LOG.md` | **INFO** |
