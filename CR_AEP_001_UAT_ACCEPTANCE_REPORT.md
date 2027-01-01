# ARFF CORE — CR-AEP-001 UAT & Acceptance Report

**Program:** ARFF CORE — Emergency Exercise Management (`CR-AEP-001`)  
**Increment:** Increment 12 — Integration, UAT & Baseline Freeze  
**Mode:** `NON-PRODUCTION SYNTHETIC ONLY`  
**Additional Budget:** `USD 0`  
**Environment:** Automated Node/TSX test harness & static source verification (tanpa live browser)

---

## 1. Ringkasan Hasil UAT

| Kategori UAT | Cakupan | Status | Bukti |
|---|---|---|---|
| **Fungsional End-to-End (API & Service)** | Manifest 14 modul, lineage Inc. 01–11, integritas SHA-256, evidence traceability | **PASS** | `AEP12-001`, `AEP12-004` (`790/790 PASS`) |
| **Keamanan & Isolasi Produksi** | Fail-closed prod 403, auth 401, `server/app.ts` tidak di-mount | **PASS** | `AEP12-002`, `AEP12-003`, `AEP12-014` |
| **RBAC, SoD & Kerahasiaan** | Propagasi `L3_RESTRICTED`, filtering non-privileged, SoD Compliance/CAPA, executive gate, `airportScope` 403 | **PASS** | `AEP12-005`, `AEP12-006`, `AEP12-007`, `AEP12-010` |
| **Audit Trail & Ekspor Aman** | Logging `SUCCESS` & `DENIED`, header `nosniff` CSV pada CAPA/Compliance/Intelligence | **PASS** | `AEP12-011`, `AEP12-012` |
| **Kejujuran Data & Regulasi** | Status `NO DATA` ketat, `PM 83/2017` ditandai dicabut, CGK AEP/SOP `PENDING_INTERNAL_CGK_SOURCE` | **PASS** | `AEP12-008`, `AEP12-009` |
| **Pelestarian Fungsi Eksisting** | `Jadwal Latihan PKP-PK`, `Skenario AEP`, `Kehadiran Personel` utuh | **PASS (Static + Hash)** | `AEP12-015`, hash `ExerciseManagementPage.tsx` |
| **Logika Sapaan Dinamis & Jam WIB** | Batas waktu `Asia/Jakarta` (Pagi/Siang/Sore/Malam), format `HH:mm:ss WIB`, timer cleanup | **PASS (Unit + Static)** | `AEP12-013`, `AEP12-016` |
| **UAT Visual Desktop (Layout, Navigasi, Sidebar)** | Rendering aktual browser desktop | **`NOT TESTED — NO LIVE BROWSER TOOL`** | Tidak ada tool browser interaktif |
| **UAT Visual Mobile (Drawer & Responsivitas)** | Rendering aktual viewport mobile | **`NOT TESTED — NO LIVE BROWSER TOOL`** | Tidak ada tool browser interaktif |
| **UAT Visual Grafik Pure SVG** | Rendering & kontras grafik Intelligence Dashboard | **`NOT TESTED — NO LIVE BROWSER TOOL`** | Tidak ada tool browser interaktif |
| **UAT Visual AAR Cetak A4** | Print preview & page-break A4 aktual di browser | **`NOT TESTED — NO LIVE BROWSER TOOL`** | Tidak ada tool browser interaktif |
| **UAT Visual Hero Banner (Sapaan & Jam Teal `#00C8C8`)** | Tampilan aktual, font tabular, kontras di atas background | **`NOT TESTED — NO LIVE BROWSER TOOL`** | Tidak ada tool browser interaktif |

> **Pernyataan Kejujuran Verifikasi:** Seluruh skenario visual dan interaksi browser langsung wajib dijalankan manual oleh tim QA/Project Owner pada browser desktop & mobile sebelum penerimaan visual akhir. Tidak ada klaim `PASS` visual pada laporan ini.

---

## 2. Daftar Kasus Uji Otomatis Increment 12 (`AEP12-001` – `AEP12-016`)

| Test ID | Deskripsi | Hasil | Durasi |
|---|---|---|---|
| `AEP12-001` | Manifest workspace mencakup 3 modul eksisting + seluruh 11 modul `CR-AEP-001` | `PASS` | `54.48 ms` |
| `AEP12-002` | Fail-closed production guard memblokir akses sintetis (`403`) saat production | `PASS` | `13.14 ms` |
| `AEP12-003` | Request tanpa autentikasi ke unified workspace ditolak (`401`) | `PASS` | `11.98 ms` |
| `AEP12-004` | Rantai end-to-end sintetis penuh dengan integritas SHA-256 & traceability | `PASS` | `94.85 ms` |
| `AEP12-005` | Propagasi `L3_RESTRICTED` & penyaringan role non-privileged end-to-end | `PASS` | `13.51 ms` |
| `AEP12-006` | Penegakan SoD end-to-end pada review Compliance & verifikasi CAPA | `PASS` | `23.61 ms` |
| `AEP12-007` | Penegakan executive approval gate untuk `L3_RESTRICTED` pada Compliance | `PASS` | `15.59 ms` |
| `AEP12-008` | Kejujuran `NO DATA` ketat pada snapshot Intelligence terintegrasi | `PASS` | `17.61 ms` |
| `AEP12-009` | `PM 83/2017` tetap dicabut & AEP/SOP CGK tetap `PENDING_INTERNAL_CGK_SOURCE` | `PASS` | `12.54 ms` |
| `AEP12-010` | Isolasi `airportScope` (`403`) lintas rute HTTP terpadu | `PASS` | `12.48 ms` |
| `AEP12-011` | Audit trail mencatat event `SUCCESS` & `DENIED` di seluruh rantai E2E | `PASS` | `7.60 ms` |
| `AEP12-012` | Ekspor CSV menggunakan header `X-Content-Type-Options: nosniff` | `PASS` | `26.12 ms` |
| `AEP12-013` | Batas sapaan dinamis `Asia/Jakarta` (WIB) & format `HH:mm:ss` | `PASS` | `15.97 ms` |
| `AEP12-014` | `server/app.ts` beku tidak me-mount rute sintetis `CR-AEP-001` | `PASS` | `0.48 ms` |
| `AEP12-015` | `ExerciseManagementPage.tsx` mempertahankan 3 modul eksisting | `PASS` | `0.83 ms` |
| `AEP12-016` | `DashboardPage.tsx` memiliki sapaan WIB, jam teal `#00C8C8`, & cleanup timer | `PASS` | `0.70 ms` |

---

## 3. Regresi Penuh, Build, Type Check & Audit Dependensi

- **Full sequential test suite (`NODE_ENV=test npm test -- --test-concurrency=1`):** **`790/790 PASS`**, `23 suites`, `0 fail`, `0 cancelled`, `0 skipped` (`121530.88 ms`).
- **TypeScript (`tsc --noEmit`):** **`PASS`**.
- **Production build (`vite build`):** **`PASS`**.
- **Dependency audit (`bun audit --json`):** **`{}` (`0` kerentanan)**.

---

## 4. Checklist UAT Manual (Wajib Dilaksanakan Sebelum Sign-Off Visual)

1. Buka `/aep-workspace-preview.html` pada browser desktop (≥1280px) dan mobile (≤430px): periksa sidebar, drawer mobile, label `SYNTHETIC — EXERCISE ONLY`, dan navigasi iframe ke 10 pratinjau Inc. 02–11.
2. Buka `/aep-intelligence-preview.html`: periksa rendering grafik pure SVG, filter periode, dan badge `NO DATA`.
3. Buka `/aep-aar-preview.html`: uji Print Preview `A4` untuk margin, header/footer watermark sintetis, dan pemotongan halaman.
4. Buka halaman Dashboard utama: verifikasi sapaan sesuai jam WIB aktual, warna jam `#00C8C8` tabular monospace, sinkronisasi tanggal saat pergantian hari, dan tidak ada overflow pada layar mobile.

---

## 5. Rekomendasi Penerimaan

- **Automated Functional / Security / Regression Acceptance:** **`PASS`** (siap sebagai bukti Increment 12).
- **Visual / Browser UAT:** **`NOT TESTED — NO LIVE BROWSER TOOL`**.
- **Final Baseline Freeze V1.0:** Menunggu persetujuan akhir Project Owner.
- **Production Go-Live:** **`PRODUCTION READINESS — BLOCKED.`**
