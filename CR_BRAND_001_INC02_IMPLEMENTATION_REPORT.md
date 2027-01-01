# CR-BRAND-001 — INC-02 IMPLEMENTATION REPORT
## LOGIN PAGE & APPLICATION SHELL

**Proyek:** ARFF SAGE (sebelumnya ARFF CORE) — PT Angkasa Pura Indonesia / InJourney Airports  
**Lokasi:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Status:** `COMPLETED — READY FOR OWNER REVIEW`  
**Mode:** `LOCAL · USD 0 · ZERO NEW DEPENDENCIES · ZERO SERVICE WORKER · PRODUCTION READINESS: BLOCKED`

---

## 1. Ringkasan Implementasi

1. **Komponen Logo Final (`src/components/ArffSageLogo.tsx`):**
   - Komponen baru reusable tanpa dependensi yang merender aset final `INC-01` (`/assets/branding/arff-sage/arff-sage-horizontal-light.webp` & `dark.webp`) lengkap dengan fallback `.png` otomatis saat `onError`.
   - Varian `header-plate` menampilkan logo final di atas plate `#FFFFFF` bersudut bulat di dalam header `#0B1F3A` sehingga warna dan gradasi asli tetap tajam tanpa border gelap ganda.
   - Tidak menyematkan maupun menampilkan kalimat *descriptor* `"AI-Powered Knowledge & Document Intelligence Platform"` pada logo.

2. **Login Page (`src/pages/LoginPage.tsx`):**
   - Mempertahankan panel latar belakang stasiun ARFF CGK (`arff_cgk_station_hero_1797937528603.webp`/`.jpg`), emblem resmi korps ARFF (`<ARFFLogo />` terpisah & utuh), alert `backendSessionError`, serta alur Google SSO 100% tidak berubah.
   - Mengganti heading `ARFF CORE` dengan `<h1 className="sr-only">ARFF SAGE</h1>` dan `<ArffSageLogo variant="light" eager className="h-[68px] sm:h-[78px] lg:h-[84px]" />` (responsif smartphone, tablet, dan desktop).

3. **Application Shell (`src/components/AppShell.tsx`) & Splash (`src/App.tsx`):**
   - Header `#0B1F3A` menampilkan logo resmi korps ARFF (`h-[36px] sm:h-[46px] lg:h-[56px] xl:h-[60px]`) berdampingan terpisah dengan `<ArffSageLogo variant="header-plate" className="h-[30px] sm:h-[38px] lg:h-[48px] xl:h-[52px]" />`.
   - Drawer sidebar mobile menampilkan `<ARFFLogo />` + `<ArffSageLogo variant="light" className="h-[34px]" />` + `CGK / WIII`.
   - Footer menampilkan `<ArffSageLogo variant="light" className="h-9 sm:h-10" />` dan motto `"From Scrolling to Learning"`.
   - Judul fallback `pageTitle` diperbarui dari `'ARFF CORE'` ke `'ARFF SAGE'`. Seluruh lima domain dashboard, navigasi, jam WIB, pusat notifikasi, menu akun, dan breadcrumb bandara dipertahankan utuh.
   - Layar splash `initializing` di `src/App.tsx` diperbarui ke `<ArffSageLogo />` + `"Memuat konfigurasi ARFF SAGE..."` tanpa mengubah routing maupun autentikasi.

4. **Browser Title, Favicon, Metadata & PWA Identity (`index.html`, `public/manifest.webmanifest`):**
   - `<title>`, `<meta name="description">`, `og:title`, `og:description`, `twitter:title`, `twitter:description`, dan `<meta name="theme-color" content="#0B1F3A" />` diperbarui ke **ARFF SAGE**.
   - Favicon `.svg`/`.ico`/`32`/`48`, ikon `192`/`512`, dan `apple-touch-icon` `180` mengarah langsung ke aset final `INC-01` di `/assets/branding/arff-sage/`.
   - Ditambahkan `public/manifest.webmanifest` (identitas PWA statis **ARFF SAGE**, ikon `any` & `maskable`, **tanpa service worker baru**).

---

## 2. Controlled Deviations (Frozen Files — Manifest Historis Tidak Ditimpa)

Seluruh **22 manifest historis** dibiarkan utuh tanpa overwrite. Perubahan terkendali hanya dilakukan pada 3 berkas yang tercakup dalam manifest terdahulu:

| Berkas | Manifest Terkait | Baseline SHA-256 | Alasan Perubahan |
| :--- | :--- | :--- | :--- |
| `src/components/AppShell.tsx` | `CR_STAB_001_BASELINE_FREEZE_V1`, `CR_STAB_001_INC04` | `0ffb715978f684652224515e9f527d8bcf7313093c886fbd2736fed786dcd01c` | Penerapan logo & teks ARFF SAGE pada header, sidebar mobile, footer, dan default `pageTitle`. |
| `src/pages/LoginPage.tsx` | `CR_STAB_001_INC04` (`inc04ModifiedAndCreatedFiles`) | `841568e77535b1a647afc48c6ea5dd505bf725a682761635ecd66740c103f3aa` | Penerapan `<ArffSageLogo />` responsif pada halaman login tanpa mengubah SSO/latar. |
| `src/App.tsx` | `CR_STAB_001_INC04` (`inc04ModifiedAndCreatedFiles`) | `c5121bc1b08337a6db4dac73a63eb373a7abd2fdd259dc5ef83ec1e857567d89` | Pembaruan layar splash loading ke identitas ARFF SAGE (0 perubahan routing/auth). |

**Unauthorized drift di seluruh 22 manifest (451 asersi file):** **`0`**.

### Catatan `metadata.json` (Platform & Legacy Identifier)
`metadata.json` dipertahankan utuh (`name: "ARFF CORE"`) untuk mematuhi aturan platform AI Studio (*never rename metadata.json*) sekaligus menjaga kompatibilitas penuh tes baseline `CR001-05` (`934/934 PASS`). Seluruh identitas yang dilihat pengguna di browser tab, OpenGraph/Twitter card, dan PWA manifest telah menggunakan **ARFF SAGE**. Lihat `OIS-BRAND-001` pada Open Issues Register.

---

## 3. Batasan & Kepatuhan

- Autentikasi, RBAC, Firestore/database, business logic, dependensi (`package.json` & `bun.lock` identik dengan `CR_STAB_001 V1`), service worker, billing, dan deployment: **tidak diubah**.
- Logo resmi korps ARFF (`src/components/ARFFLogo.tsx` & `public/assets/branding/arff-*`): **utuh 100%**.
- `INC-03` (dashboard/halaman dalam/preview modul) & `INC-04` (final cleanup/rebranding penuh): **tidak dikerjakan**.

---

`SDR-05–14: ON HOLD.`  
`INC-03–04: NOT AUTHORIZED.`  
`PRODUCTION READINESS — BLOCKED.`  
`STOP AFTER INC-02 — WAIT FOR PROJECT OWNER APPROVAL.`
