# CR-BRAND-001 — INC-02 OPEN ISSUES REGISTER

**Status Produksi:** `PRODUCTION READINESS — BLOCKED`  
**Prinsip:** Seluruh open issues sebelumnya tetap dipertahankan (tidak ditutup sepihak).

---

## 1. Issue Baru / Spesifik INC-02

| ID | Severity | Area | Status | Deskripsi & Tindak Lanjut |
| :--- | :--- | :--- | :--- | :--- |
| `OIS-BRAND-001` | Low | `metadata.json` / `CR001-05` | **OPEN** | `metadata.json` tetap menyimpan `name: "ARFF CORE"` sesuai aturan platform AI Studio dan kontrak tes baseline `CR001-05`. Identitas browser tab, OpenGraph/Twitter card, dan `manifest.webmanifest` seluruhnya telah menggunakan **ARFF SAGE**. Memerlukan keputusan Owner bila kelak akan diperbarui pada CR terpisah. |
| `OIS-BRAND-002` | Info | Halaman Internal & Preview | **OPEN (INC-03/04)** | Referensi teks `ARFF CORE` masih berada di halaman dalam (`DashboardPage`, `ProfilePage`, `RoleManagementPage`, `UserManagementPage`, `SystemSettingsPage`, `LoadingSkeleton`, `firebase/dataService.ts`) dan preview `ops`/`aep`/`sdr` karena berada di luar cakupan `INC-02`. |
| `OIS-BRAND-003` | Info | Light/Dark Mode Aplikasi Aktif | **OPEN (INC-03/04)** | Aplikasi aktif saat ini mempertahankan tema korporat existing (header Midnight Navy `#0B1F3A` + canvas `#F5F7FA`). Pengaturan toggle Dark Mode global berada di luar cakupan `INC-02`. |
| `OIS-BRAND-004` | Info | Format Vektor Logo SVG | **OPEN** | Aset `.svg` final `INC-01` masih berupa pembungkus SVG lossless raster-embedded untuk menjaga presisi gradasi pada `USD 0`. Tracing vektor Bézier murni bersifat opsional jika dibutuhkan cetak format sangat besar. |

---

## 2. Open Issues Historis yang Dipertahankan

| ID | Severity | Area | Status | Ringkasan |
| :--- | :--- | :--- | :--- | :--- |
| `DEP-AUDIT-01` | Moderate | Dev/Lint Tooling | **OPEN** | `bun audit --json` melaporkan 3 temuan *moderate* (0 high, 0 critical): `minimatch` (`GHSA-p9q2-3w37-w9wr`, `GHSA-69rp-mmxg-f33g`) dan `@isaacs/nonrecursive-glob-match` (`GHSA-69rp-mmxg-f33g`). Tidak diubah karena larangan dependensi baru dan freeze `package.json`/`bun.lock`. |
| `QA-VIS-01` | Medium | Visual UAT / PWA | **OPEN** | Pengujian visual pada browser desktop/tablet/smartphone fisik (360–430 px), Lighthouse, Core Web Vitals, dan instalasi PWA nyata **NOT TESTED** pada sesi headless. |
| `PERF-ENV-01` | Low | CI/CD Build | **OPEN** | Pipeline build wajib menyetel `NODE_ENV=production` agar eager bundle tetap `444.83 kB` (`< 500 kB`), bukan bundle development (`> 1 MB`). |
| `PKG-HYGIENE-01` | Low | Aset Duplikat | **OPEN** | Duplikat gambar branding historis `arff-official.jpeg` / `LOGO_ARFF_bb1c97df.jpeg` dipertahankan utuh demi stabilitas manifest historis. |
| `TS-UNUSED-01` | Low | Kebersihan Kode | **OPEN** | Simbol tidak terpakai pada file server/test lama dipertahankan read-only agar tidak memicu drift baseline. |
| `CR-OPS / CR-SDR` | Mixed | Modul Non-Aktif | **OPEN** | Seluruh catatan terbuka dari `CR-OPS-001`, `CR-SDR-001` (SDR-01–04), dan `CR-BRAND-001` (INC-00/01) tetap dipertahankan utuh. |

---

`SDR-05–14: ON HOLD.`  
`INC-03–04: NOT AUTHORIZED.`  
`PRODUCTION READINESS — BLOCKED.`  
`STOP AFTER INC-02 — WAIT FOR PROJECT OWNER APPROVAL.`
