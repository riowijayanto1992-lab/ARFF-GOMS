# ARFF CORE — CR-STAB-001
## INCREMENT 05 — MANUAL VISUAL UAT CHECKLIST

> **Status:** `READY FOR MANUAL EXECUTION` (Browser automation tool tidak tersedia di container runtime).
> **Aturan:** Jangan tandai `PASS` sebelum diuji langsung oleh penguji pada browser aktual dan bukti screenshot/log console dicatat.
> **Lingkungan:** `NON-PRODUCTION ONLY` (Synthetic data only).
> **URL Dev:** `https://ais-dev-nnqozf5bnsnpg3yb73ruyg-1035726574869.asia-northeast1.run.app`

---

## Informasi Sesi Pengujian

| Kolom | Isi Penguji |
|---|---|
| Nama / Peran Penguji | |
| Tanggal & Waktu (WIB) | |
| Browser & Versi (mis. Chrome/Edge/Safari) | |
| Mode Jaringan DevTools | `No throttling` / `Fast 3G` |
| Viewport Diuji | `1440×900` · `1280×720` · `768×1024` · `390×844` |

---

## A. Login, Google SSO & Payload Awal (`Lazy Loading`)

- [ ] **UAT-01 (Login Unauth Initial View):** Buka halaman login dalam mode incognito. Pastikan logo ARFF CORE, judul `ARFF CORE`, identitas Bandara Soekarno-Hatta, dan tombol **Masuk dengan Google** tampil proporsional di `1440×900`, `768×1024`, dan `390×844`.
- [ ] **UAT-02 (Hero Image WebP):** Pada DevTools → Network → Img, pastikan `arff_cgk_station_hero_1797937528603.webp` (`~87 kB`) dimuat (bukan `.jpg` `771 kB`) pada viewport `≥ 1024px`.
- [ ] **UAT-03 (Lazy Loading Before Auth):** Pada DevTools → Network → JS (sebelum login), pastikan **tidak ada** request ke chunk `firebase-data-*.js`, `dataService-*.js`, `DashboardPage-*.js`, maupun `KnowledgePlatformPage-*.js`.
- [ ] **UAT-04 (Google SSO Error & Busy State):** Klik **Masuk dengan Google**; pastikan state tombol berubah menjadi spinner `Memverifikasi akun Google...` (`disabled`), dan jika popup ditutup/akun ditolak tampil kotak error merah (`role="alert"`) tanpa membuka dasbor.
- [ ] **UAT-05 (Google SSO Login Sukses):** Login dengan akun allowlist non-production. Pastikan chunk `AppShell-*.js`, `DashboardPage-*.js`, `firebase-data-*.js`, dan `dataService-*.js` baru terunduh setelah autentikasi berhasil, dengan fallback loading halus tanpa layar putih berkedip.

---

## B. Dashboard, Hero Banner, Sapaan & Jam WIB

- [ ] **UAT-06 (Sapaan Dinamis):** Pastikan sapaan sesuai zona waktu `Asia/Jakarta` (04:00–10:59 `Selamat Pagi`, 11:00–14:59 `Selamat Siang`, 15:00–17:59 `Selamat Sore`, 18:00–03:59 `Selamat Malam`) diikuti nama profil pengguna yang login.
- [ ] **UAT-07 (Jam Real-Time WIB):** Amati jam `HH:mm:ss WIB` di Hero Banner selama ≥ 10 detik: berubah setiap detik tanpa layout jitter (`tabular-nums`), warna teal `#00C8C8`, dan tanggal Indonesia akurat.
- [ ] **UAT-08 (Sinkronisasi Jam Header vs Hero — `UX-CLK-01`):** Bandingkan jam header (`xl ≥ 1280px`, `HH:mm WIB`, refresh 15 detik) dengan jam Hero (`HH:mm:ss WIB`, refresh 1 detik) saat pergantian menit. Catat apakah terdapat jeda keterlambatan hingga 15 detik.
- [ ] **UAT-09 (Gambar Hero Dashboard & Kontras Teks):** Pastikan teks putih/teal di atas scrim Hero terbaca jelas di desktop dan mobile, tidak terpotong, dan gambar `.webp` terpakai.
- [ ] **UAT-10 (KPI Cards, Grafik SVG & Panel Pencarian):** Uji hover & navigasi keyboard (`Tab`) pada donut chart & bar chart SVG; pastikan tooltip/nilai tengah aktif dan kontras terbaca. Jika backend regulasi belum terhubung, nilai tampil `—` (bukan `0`).

---

## C. Header, Sidebar, Footer & Responsive Layout

- [ ] **UAT-11 (Header Desktop & Mobile):** Verifikasi logo, identitas, pusat notifikasi, dan menu akun tidak bertumpuk atau memotong teks pada `1440×900`, `1280×720`, `768×1024`, dan `390×844`.
- [ ] **UAT-12 (Sidebar Collapse Desktop):** Klik tombol ciutkan/perluas sidebar di `≥ 1024px`. Pastikan ikon terpusat, tooltip `title` muncul saat collapsed, dan konten utama melebar rapi tanpa overflow horizontal.
- [ ] **UAT-13 (Mobile Drawer):** Di `390×844` dan `768×1024`, buka menu hamburger, tekan `Escape` dan uji klik backdrop — pastikan drawer menutup mulus.
- [ ] **UAT-14 (Popovers):** Buka Pusat Notifikasi dan Menu Akun, lalu uji klik di luar area dan tombol `Escape` — pastikan tertutup otomatis.
- [ ] **UAT-15 (Footer & Zero Horizontal Scroll):** Gulir ke bawah di seluruh halaman (`Dashboard`, `Regulasi`, `Latihan Darurat`, `Dokumen`, `Pengguna`, `Audit Trail`, `Profil`, `Peran`, `Pengaturan`). Pastikan **tidak ada horizontal scrollbar pada body halaman** di `390×844`.

---

## D. Navigasi, Tabel, Form, Dialog & States

- [ ] **UAT-16 (Tabel Overflow Mobile):** Di `390×844`, geser horizontal tabel di `Dashboard`, `DocumentManagement`, `UserManagement`, `AuditTrail`, `ExerciseManagement`, dan `KnowledgePlatform`. Pastikan scroll terjadi di dalam wrapper tabel (bukan halaman).
- [ ] **UAT-17 (Access-Denied & Empty States):** Dengan akun non-admin (atau izin terbatas), pastikan menu tersembunyi/akses langsung menampilkan `AccessDenied` rapi dan data kosong menampilkan `EmptyState` informatif.
- [ ] **UAT-18 (Loading & Error States):** Pada DevTools → Network → `Fast 3G`, pindah antar rute lazy dan pastikan skeleton/fallback tampil wajar. Simulasikan offline sesaat untuk memverifikasi `ErrorBanner` dan tombol **Coba Lagi**.
- [ ] **UAT-19 (ConfirmDialog Keyboard UX — `UX-DLG-01`):** Buka dialog konfirmasi (mis. di Manajemen Dokumen/Pengguna). Catat apakah tombol `Escape` dan klik backdrop belum menutup dialog (temuan diketahui).
- [ ] **UAT-20 (Forms & Focus Ring):** Navigasi tombol/input dengan keyboard `Tab`; pastikan focus ring teal `#008B8B` terlihat jelas dan validasi form menampilkan pesan bahasa Indonesia yang mudah dipahami.

---

## E. AAR Print-Ready A4 (`AepAarPreview`)

- [ ] **UAT-21 (Tab Pratinjau A4 — Mobile `UX-AAR-02`):** Buka tab **Pratinjau A4** pada `390×844`. Periksa apakah 3 tabel laporan (baris 966, 990, 1036) menyebabkan overflow horizontal karena belum dibungkus `overflow-x-auto`.
- [ ] **UAT-22 (Dialog Cetak Browser / Export PDF A4 — `UX-AAR-01`):** Klik **Cetak A4** (`window.print()`) dengan ukuran kertas **A4 Portrait**. Verifikasi:
  - Header/tab/toolbar tersembunyi (`print:hidden`).
  - Margin, lebar konten (`210mm`), dan footer tanda tangan rapi.
  - Catat bagian mana yang terpotong lintas halaman (karena `print-break-avoid` belum terdefinisi di CSS).
- [ ] **UAT-23 (Banner Sintetis AAR):** Pastikan disclaimer/banner `SYNTHETIC — EXERCISE ONLY` terlihat pada pratinjau maupun hasil cetak PDF.

---

## F. Evaluasi CSP HTML Enforcing (DevTools Console)

- [ ] **UAT-24 (Header CSP Report-Only):** Pada DevTools → Network → pilih dokumen HTML utama → Headers. Konfirmasi keberadaan `Content-Security-Policy-Report-Only`.
- [ ] **UAT-25 (Pantau Pelanggaran CSP Console):** Navigasi penuh ke Login → Google SSO popup → Dashboard → Upload/Preview Dokumen → Regulasi & Pustaka → Latihan Darurat. Catat **semua** pesan `Content Security Policy` pada tab Console:
  - Pelanggaran `script-src`: `______________________`
  - Pelanggaran `style-src` (inline `style={{}}`): `______________________`
  - Pelanggaran `font-src` (Google Fonts): `______________________`
  - Pelanggaran `img-src` / avatar Google: `______________________`
  - Pelanggaran `connect-src` (Firebase/Firestore/Storage): `______________________`
  - Pelanggaran `frame-src` (Google SSO iframe): `______________________`
- [ ] **UAT-26 (Keputusan Promosi CSP):** Tandai `READY` hanya jika **0 pelanggaran kritis** muncul di seluruh alur auth & operasional, serta keputusan `style-src 'unsafe-inline'` dan `frame-ancestors` (preview iframe vs produksi) telah disetujui Project Owner.

---

## Keputusan Hasil Visual UAT

- Total item `PASS`: `___ / 26`
- Total item `FAIL` / `BLOCKED`: `___ / 26`
- Catatan / Screenshot referensi: `________________________________________`
- Rekomendasi Project Owner: `[ ] ACCEPTED` · `[ ] ACCEPTED WITH CONDITIONS` · `[ ] REJECTED`
