# ARFF CORE — CR-STAB-001
## INCREMENT 05 — CONSOLIDATED OPEN ISSUES REGISTER

| Atribut | Nilai |
|---|---|
| **Program / Change Request** | `CR-STAB-001` — Increment 05 (UI/UX & Visual UAT) |
| **Tanggal** | `2026-12-30` |
| **Status Lingkungan** | `NON-PRODUCTION ONLY` |
| **Production Readiness** | **`BLOCKED`** |

---

## 1. Temuan Baru & Aktif pada Increment 05 (UI/UX, Print, CSP, Dependency)

| ID | Kategori | Severity | Lokasi / Artefak | Deskripsi Temuan Aktual | Status | Tindakan Lanjut |
|---|---|---|---|---|---|---|
| `DEP-AUDIT-01` | Dependency Security | **MODERATE** | `bun.lock` (`minimatch@11.0.21`) | `bun audit --json` melaporkan **`GHSA-p9q2-3w37-w9wr`** (CVSS `5.9`, CWE-407, rentang rentan `>=11.0.0 <11.0.25`): Superlinear Compile-Time CPU DoS in `mergeRows`. Rantai dependency: **hanya dev/lint tooling** (`eslint@10.17.0`, `@eslint/config-array@0.23.7`, `@typescript-eslint/typescript-estree@8.77.0`) — tidak dibundel ke client maupun server runtime. | **OPEN** | Tidak diubah pada Inc. 05 (pembatasan zero dependency change / frozen `package.json` & `bun.lock`). Jadwalkan update terkontrol di maintenance window terotorisasi. |
| `UX-AAR-01` | Print / A4 Layout | **MEDIUM** | `src/pages/aep/AepAarPreview.tsx` (baris 943, 949, 964, 988, 1012, 1034, 1058), `src/index.css` | Kelas `print-break-avoid` dipakai **7×** tetapi **tidak terdefinisi** di CSS maupun Tailwind v4 (utilitas standar: `break-inside-avoid`). Belum ada aturan `@page { size: A4; }` di `src/index.css`. | **OPEN** | Perbaiki pada increment perbaikan UI yang disetujui (gunakan `break-inside-avoid` + `@page { size: A4; }`). |
| `UX-AAR-02` | Responsive Mobile | **LOW** | `src/pages/aep/AepAarPreview.tsx` (baris 966, 990, 1036) | 3 tabel pada tab **Pratinjau A4** belum dibungkus `overflow-x-auto`, berpotensi memicu overflow horizontal pada layar mobile sempit. (37/40 tabel lain di seluruh repo sudah terbungkus.) | **OPEN** | Bungkus dengan `<div className="overflow-x-auto">` saat perbaikan UI AAR disetujui. |
| `SEC-CSP-01` | Security / CSP | **HIGH** | `server/middleware/requestContext.ts:32` | Respons HTML SPA masih memakai `Content-Security-Policy-Report-Only` (belum enforcing). Belum dapat diuji di browser aktual karena browser tool tidak tersedia. | **OPEN / BLOCKED** | Laksanakan UAT-24–26 di browser aktual sebelum promosi ke enforcing `Content-Security-Policy`. |
| `SEC-CSP-02` | Security / CSP | **MEDIUM** | 13 file `.tsx` (`80+` `style={{}}`) | `style-src` masih membutuhkan `'unsafe-inline'` karena atribut inline `style={{}}` (terbanyak di `AepAarPreview.tsx` 17, `AepIntelligencePreview.tsx` 12, `AepCapaPreview.tsx` 10, `AepCompliancePreview.tsx` 10, `DashboardCharts.tsx` 3). | **OPEN** | Evaluasi apakah `'unsafe-inline'` diterima sementara atau direfaktor bertahap pasca-UAT. |
| `UX-CLK-01` | UI Consistency | **LOW** | `src/components/AppShell.tsx:135` vs `src/pages/DashboardPage.tsx:255` | Jam header (`15s` interval, `HH:mm WIB`, `hidden xl:flex`) belum berbagi hook/state dengan jam Hero (`1s` interval, `HH:mm:ss WIB`). Cleanup timer keduanya sudah benar. | **OPEN** | Pertimbangkan shared clock context/hook jika Project Owner menyetujui deviasi terkontrol pada file beku `AppShell.tsx`/`DashboardPage.tsx`. |
| `UX-DLG-01` | Accessibility / UX | **LOW** | `src/components/ConfirmDialog.tsx` | Dialog konfirmasi belum menangani penutupan via tombol `Escape`, klik backdrop, atau focus trap. | **OPEN** | Jadwalkan peningkatan a11y terkontrol (file beku `CR_002F`). |
| `UX-ERR-01` | Error UX / Branding | **LOW** | `src/components/ErrorBoundary.tsx` | Menampilkan raw `error.message` dalam `<pre>` dan memakai tombol `bg-slate-900` (bukan `#0B1F3A`). | **OPEN** | Sembunyikan pesan teknis mentah pada mode produksi dan selaraskan warna tombol ARFF CORE. |
| `QA-VIS-01` | Visual & Perf UAT | **HIGH** | Seluruh modul Stage 01–03 | Visual UAT desktop/tablet/mobile, Lighthouse score, Core Web Vitals (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`), dan evaluasi CSP browser aktual belum dapat dijalankan (tidak ada binary browser). | **`NOT TESTED`** | Eksekusi manual via `CR_STAB_001_INC05_MANUAL_VISUAL_UAT_CHECKLIST.md`. |
| `PERF-ENV-01` | Build Pipeline | **MEDIUM** | Environment build CI/CD | Shell container mengekspor `NODE_ENV=development`; tanpa `NODE_ENV=production`, Vite men-bundle React dev runtime (`+207.05 kB`). | **OPEN** | Wajib tetapkan `NODE_ENV=production` di pipeline build produksi. |
| `PKG-HYGIENE-01` | Asset Hygiene | **LOW** | `public/assets/branding/arff-official.jpeg`, `public/assets/aistudio/LOGO_ARFF_bb1c97df.jpeg` | Dua file identik (`290,628 B` masing-masing) tidak direferensikan oleh `src/`. | **OPEN** | Evaluasi penghapusan aman oleh Project Owner. |
| `TS-UNUSED-01` | Code Hygiene | **LOW** | File beku / server / test | Beberapa simbol tidak terpakai dipertahankan demi stabilitas baseline beku. | **OPEN** | Prioritas rendah. |

---

## 2. Blocker Produksi & Kepatuhan yang Tetap OPEN / BLOCKED (Dipertahankan)

Seluruh blocker sebelumnya **tidak ditutup** dan tetap berlaku penuh:

1. **Malware Scanner Produksi:** Belum terintegrasi (IT/SOC). Scanner sintetis dilarang untuk produksi.
2. **OS Sandbox Isolasi Parser:** `productionSandboxReady: false` (membutuhkan infrastruktur kontainer/sandbox terisolasi).
3. **Publikasi `storage.rules`:** Draf diperkeras lokal di Inc. 03, **belum dipublikasikan**.
4. **CSP HTML Enforcing & HSTS Produksi:** Menunggu uji browser aktual dan konfigurasi hosting/reverse proxy.
5. **Gap Regulasi & Dokumen Aktual CGK:** Data operasional aktual CGK belum diotorisasi (`SYNTHETIC — EXERCISE ONLY`).
6. **AI API, Billing, Deployment & Stage 04:** **`NOT AUTHORIZED`**.

---

## 3. Gerbang Persetujuan

- **Increment 06 dan Stage 04:** **`NOT AUTHORIZED`**
- **Production Readiness:** **`BLOCKED`**

**STOP — WAIT FOR PROJECT OWNER APPROVAL.**
