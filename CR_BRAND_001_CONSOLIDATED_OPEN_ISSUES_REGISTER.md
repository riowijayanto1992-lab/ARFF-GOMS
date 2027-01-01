# CR-BRAND-001 — Consolidated Open Issues Register (Baseline V1.0)

**Status:** `ACTIVE — ALL PRIOR OPEN ISSUES PRESERVED`  
**Scope:** Konsolidasi seluruh open issues lintas `CR-BRAND-001 (INC-00 s.d. INC-04)` dan referensi open issues sebelumnya (`CR-STAB`, `CR-OPS`, `CR-SDR`).

| Issue ID | Severity | Kategori | Ringkasan | Status | Rencana / Pemilik |
| --- | --- | --- | --- | --- | --- |
| **OIS-BRAND-001** | Low | Metadata / Platform | `metadata.json` tetap `"name": "ARFF CORE"` sesuai aturan platform & `CR001-05` agar historical project ID dan metadata lingkungan tidak berubah. | **OPEN (Accepted Risk)** | Tinjau ulang hanya pada *cutover* produksi formal dengan izin Owner. |
| **OIS-BRAND-002** | Low | Isolated / Backend Copy | String `ARFF CORE` masih tersisa pada modul preview **terisolasi** (`src/pages/sdr/*` 4 file, `src/pages/aep/*` 11 file, `src/pages/ops/*` 7 file), komentar `src/utils/sourceLocator.ts`, dan 5 string backend/auth frozen di `src/firebase/dataService.ts` (`systemName` + 4 pesan error akses). | **OPEN (Deferred)** | Rebrand bersamaan saat masing-masing modul diaktifkan / CR backend terpisah. |
| **OIS-BRAND-003** | Low | Theme / Dark Mode | Shell aktif menggunakan tema Corporate Teal (`#006573`) + sidebar putih + kanvas terang. Token & aset logo *Dark Mode* sudah siap (`arff-sage-*-dark.*`), namun toggle/aktivasi Dark Mode global runtime belum diterapkan pada shell aktif. | **OPEN (Deferred)** | CR UX terpisah jika Owner meminta toggle Dark Mode global. |
| **OIS-BRAND-004** | Info | Brand Asset Format | Berkas `.svg` penuh (horizontal/square/PWA) merupakan *lossless raster-embedded SVG wrappers* untuk menjaga gradasi asli master PNG tanpa distorsi. | **OPEN (Accepted)** | Ganti ke vektor murni hanya jika desainer menyediakan file sumber AI/EPS/Figma. |
| **DEP-AUDIT-01** | Moderate | Supply Chain / Tooling | `bun audit --json` melaporkan 3 advisory *moderate* (0 high, 0 critical) terbatas pada dev/lint tooling: `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`) dan `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`). | **OPEN (Frozen Lockfile)** | Jadwalkan pembaruan lockfile terkontrol setelah freeze berakhir. |
| **QA-VIS-01** | Medium | Quality Assurance | **Visual UAT, Lighthouse, pengujian responsivitas browser nyata (desktop/tablet/smartphone), dan installability PWA: `NOT TESTED`** (lingkungan headless tanpa browser interaktif). | **OPEN (Pre-Prod Gate)** | Wajib dilaksanakan oleh Owner/QA di browser nyata sebelum *go-live*. |
| **PERF-ENV-01** | Info | Build Configuration | Build default `compile_applet` memakai `NODE_ENV=development` (~1 MB unminified). Pengukuran produksi wajib menggunakan `NODE_ENV=production npm run build` (`451.21 KiB` < `500 kB`). | **OPEN (Operational Note)** | Pastikan pipeline CI/CD produksi selalu menetapkan `NODE_ENV=production`. |
| **PKG-HYGIENE-01** | Info | Package Hygiene | `package.json` & `bun.lock` dibekukan identik `CR_STAB_001 V1`; perapian paket dev/script opsional ditunda. | **OPEN (Deferred)** | Ditangani bersamaan dengan `DEP-AUDIT-01`. |
| **TS-UNUSED-01** | Low | Code Hygiene | Peringatan non-blocking variabel/import tidak terpakai pada beberapa modul historis yang tidak disentuh untuk menghindari *unnecessary diff*. | **OPEN (Deferred)** | Pembersihan lint terjadwal pada CR pemeliharaan. |

## Open Issues Historis Lintas CR (Dipertahankan Tanpa Perubahan)

Seluruh open issues yang tercatat pada register `CR-OPS-001`, `CR-AEP-001`, `CR-STAB-001`, dan `CR-SDR-001` (`SDR-01` s.d. `SDR-04`, termasuk status `SDR-05–14: ON HOLD` dan `PRODUCTION READINESS — BLOCKED`) tetap berlaku dan tidak ditutup oleh `CR-BRAND-001`.

## Catatan Penutup

- `OIS-BRAND-001` s.d. `OIS-BRAND-004` bersifat non-blocking terhadap *Brand Identity Freeze V1.0*, namun `QA-VIS-01` dan `DEP-AUDIT-01` tetap menjadi syarat wajib sebelum status `PRODUCTION READINESS` dapat dibuka.
