# CR-BRAND-001 — INC-03 OPEN ISSUES REGISTER

**Status Produksi:** `PRODUCTION READINESS — BLOCKED`  
**Prinsip:** Seluruh open issues sebelumnya tetap dipertahankan (termasuk `OIS-BRAND-001`).

---

## 1. Status Open Issues Terkini

| ID | Severity | Area | Status | Deskripsi & Tindak Lanjut |
| :--- | :--- | :--- | :--- | :--- |
| `OIS-BRAND-001` | Low | `metadata.json` / `CR001-05` | **OPEN (PRESERVED)** | `metadata.json` tetap menyimpan `name: "ARFF CORE"` sesuai aturan platform AI Studio dan kontrak tes `CR001-05`. Menunggu keputusan Owner bila kelak akan diubah melalui CR khusus. |
| `OIS-BRAND-002` | Info | Preview Terisolasi & Backend Strings | **OPEN (INC-04)** | Modul preview terisolasi (`src/pages/sdr/*`, `ops/*`, `aep/*`) dan string backend legacy (`firebase/dataService.ts` yang diuji `CR001-04`) tetap menyimpan nama `ARFF CORE` dan tidak diaktifkan/diubah di `INC-03`. |
| `OIS-BRAND-003` | Info | Light/Dark Mode Aplikasi Aktif | **OPEN (INC-04)** | Aplikasi aktif mempertahankan tema Corporate Teal header + canvas light gray existing; token Dark Mode Midnight Navy tetap tersedia di `src/index.css` untuk kebutuhan lanjutan. |
| `OIS-BRAND-004` | Info | Format Vektor Logo SVG | **OPEN** | Aset `.svg` final `INC-01` berupa pembungkus SVG lossless raster-embedded; tracing Bézier murni opsional untuk cetak format sangat besar. |
| `DEP-AUDIT-01` | Moderate | Dev/Lint Tooling | **OPEN** | `bun audit --json` mencatat 3 temuan *moderate* (0 high, 0 critical) pada `minimatch` dan `@isaacs/nonrecursive-glob-match` (dev/lint only). Tidak diubah karena freeze `package.json`/`bun.lock`. |
| `QA-VIS-01` | Medium | Visual UAT / PWA | **OPEN** | Visual UAT perangkat fisik (360–430 px, tablet, desktop), Lighthouse, Core Web Vitals, dan instalasi PWA nyata **NOT TESTED** pada sesi headless. |
| `PERF-ENV-01` | Low | CI/CD Build | **OPEN** | Pipeline CI/CD wajib menggunakan `NODE_ENV=production` agar eager bundle tetap `451,62 kB` (`< 500 kB`). |
| `PKG-HYGIENE-01` | Low | Aset Duplikat | **OPEN** | Duplikat gambar branding historis dipertahankan demi integritas manifest historis. |
| `TS-UNUSED-01` | Low | Kebersihan Kode | **OPEN** | Simbol tidak terpakai pada file lama dipertahankan read-only. |
| `CR-OPS / CR-SDR` | Mixed | Modul Non-Aktif | **OPEN** | Seluruh catatan terbuka terdahulu dari `CR-OPS-001` dan `CR-SDR-001` (SDR-01–04) tetap dipertahankan. |

---

`SDR-05–14: ON HOLD.`  
`INC-04: NOT AUTHORIZED.`  
`PRODUCTION READINESS — BLOCKED.`  
`STOP AFTER INC-03 — WAIT FOR PROJECT OWNER APPROVAL.`
