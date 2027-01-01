# ARFF SAGE — Final Brand Identity Specification (Baseline V1.0)

**Change Request:** `CR-BRAND-001`  
**Phase:** `INC-04 — Final Verification & Brand Identity Freeze`  
**Status:** `FROZEN WITH CONDITIONS — PENDING FINAL OWNER APPROVAL`  
**Biaya:** `USD 0`  
**Organisasi:** PT Angkasa Pura Indonesia / InJourney Airports — Soekarno-Hatta International Airport (`CGK / WIII`)

---

## 1. Identitas Merek Resmi

| Atribut | Nilai Resmi |
| --- | --- |
| **Nama Merek Aktif** | **ARFF SAGE** *(sebelumnya: ARFF CORE)* |
| **Kepanjangan / Pilar** | **Standards • Analysis • Guidance • Expertise** |
| **Descriptor Platform** | AI-Powered Knowledge & Document Intelligence Platform *(hanya pada copy/metadata, **tidak** pada logo)* |
| **Tagline Pembelajaran** | From Scrolling to Learning |
| **Alur Pilar** | READ • LEARN • ASK • ANALYZE • GENERATE |
| **Identitas Korps** | Logo resmi korps ARFF dipertahankan **terpisah** (`src/components/ARFFLogo.tsx` & `public/assets/branding/arff-*.{webp,png,jpeg}`) |
| **Technical Legacy ID** | `metadata.json` (`"name": "ARFF CORE"`), historical project IDs, DB schema, dan frozen records **dipertahankan** (`OIS-BRAND-001`) |

---

## 2. Master Visual & Asset System (31 Final Assets)

- **Master Logo Disetujui Owner:** `public/assets/aistudio/Logo_ARFF_SAGE_Modern_Multigradas_87b82beb.png` (`1254 × 1254`, `500,281 B`, SHA-256: `87b82beb1a213421af02a08514c73f24874c584160abfc55cadef833ca9fd5ba`).
- **Pembersihan Teknis (`INC-01`):** 61.579 piksel alfa samar (`<4%`) dibersihkan tanpa mengubah bentuk, proporsi, tipografi, atau gradasi warna. Hairline 1 px di samping mark (`arff-sage-mark-transparent.png`, `246 × 128`) dibersihkan sehingga menyisakan tepat dua garis miring bersih (teal & oranye).
- **Larangan Mutlak:** Descriptor *"AI-Powered Knowledge & Document Intelligence Platform"* **tidak disematkan** pada aset logo SVG/PNG/WebP maupun komponen `ArffSageLogo.tsx`.
- **Jumlah Aset Final:** **31 berkas** di `public/assets/branding/arff-sage/` (seluruhnya valid, non-kosong, SVG tertutup rapi, nol placeholder tersisa):
  - **Horizontal (Light / Dark / Transparent):** `.svg`, `.png`, `.webp` (`9` berkas)
  - **Square 1:1 (Light / Dark / Transparent):** `.svg`, `.png`, `.webp` (`9` berkas)
  - **Mark Transparent:** `.png`, `.webp` (`2` berkas)
  - **Favicon:** `.svg`, `.ico`, `-32x32.png`, `-48x48.png` (`4` berkas)
  - **Apple Touch Icon:** `-180x180.png` (`1` berkas)
  - **PWA Icons (`any` & `maskable`):** `192×192` dan `512×512` dalam `.svg`, `.png`, `.webp` (`6` berkas)
- **Logo Korps ARFF Resmi (Terpisah & Tidak Diubah):**
  - `public/assets/branding/arff-transparent.webp` (`913d53d2a3bae3b17ec2aceb09601f9a3354070fba63d5a5e7fcf2f8e791b7d2`)
  - `public/assets/branding/arff-transparent.png` (`b8de9009eb122dac71c94162156e89f33604e5068eab593190eeb93025fe1b22`)
  - `public/assets/branding/arff-official.jpeg` (`bb1c97df821ce65165e615586d13040403e70f491c1973511850aa49866d274a`)

> Catatan format (`OIS-BRAND-004`): Berkas `.svg` pada varian penuh adalah *lossless raster-embedded SVG wrapper* untuk mempertahankan kesetiaan gradasi multi-stop dari master PNG tanpa distorsi vektor ulang.

---

## 3. Centralized Design & Corporate Teal Theme Tokens (`src/index.css`)

Ditetapkan melalui `INC-02 ADDENDUM-01` dan difinalisasi pada `INC-03`:

| Token CSS | Nilai | Peran |
| --- | --- | --- |
| `--color-brand-primary` | `#006573` | Corporate Teal utama (header, login overlay, hero overlay, tombol utama, fokus) |
| `--color-brand-primary-hover` | `#004E59` | Status *hover* tombol utama & kontrol header |
| `--color-brand-primary-surface` | `#005561` | Permukaan kontrol sekunder di atas header teal |
| `--color-brand-primary-deep` | `#003F48` | Gradient gelap awal pada hero banner & login overlay |
| `--color-brand-primary-soft` | `#E6F4F5` | Latar ikon KPI lembut & aksen seleksi halus |
| `--color-brand-accent-light` | `#B2F5EA` | Teks aksen kontras tinggi di atas `#006573` (jam WIB header, eyebrow hero) |
| `--color-surface-main` | `#F5F7FA` | Latar kanvas utama (light gray — dipertahankan) |
| `--color-surface-sidebar` | `#FFFFFF` | Latar sidebar navigasi (putih — dipertahankan) |
| Brand Legacy Accent | `#0B1F3A`, `#008B8B`, `#00C8C8` | Palet identitas merek sekunder & PWA `theme_color` (`#0B1F3A`) |

---

## 4. Tipografi, Clear Space, Ukuran Minimum & Responsivitas

- **Display / Judul:** `Plus Jakarta Sans` (`500–800`)
- **UI / Body:** `Public Sans` (`400–600`)
- **Monospace / Kode / Jam:** `IBM Plex Mono` (`400–600`, `tabular-nums`)
- **Clear Space Minimum Logo:** Minimal `0.25×` tinggi logo di seluruh sisi; pada header teal, `ArffSageLogo` menggunakan varian `header-plate` putih (`rounded-lg bg-white shadow-sm`) agar gradasi dan teks tetap tajam.
- **Ukuran Tinggi Logo Terimplementasi (`AppShell.tsx`):**
  - Smartphone (`<640px`): Logo ARFF `36 px` | Logo ARFF SAGE `30 px`
  - Tablet (`≥640px`): Logo ARFF `46 px` | Logo ARFF SAGE `38 px`
  - Desktop (`≥1024px` / `≥1280px`): Logo ARFF `56–60 px` | Logo ARFF SAGE `48–52 px`
- **Ukuran Minimum Rekomendasi:** Horizontal ≥ `28 px` tinggi (digital); Square ≥ `32 × 32 px`; Favicon `16–48 px`.

---

## 5. Verifikasi Kontras WCAG 2.1 AA (Programmatic)

| Foreground | Background | Rasio | Status |
| --- | --- | --- | --- |
| `#FFFFFF` | `#006573` | `6.75:1` | PASS (AA Normal / AAA Large) |
| `#FFFFFF` | `#004E59` | `9.40:1` | PASS (AAA) |
| `#FFFFFF` | `#005561` | `8.50:1` | PASS (AAA) |
| `#FFFFFF` | `#003F48` | `11.64:1` | PASS (AAA) |
| `#006573` | `#FFFFFF` | `6.75:1` | PASS (AA) |
| `#006573` | `#F5F7FA` | `6.29:1` | PASS (AA) |
| `#006573` | `#E6F4F5` | `5.99:1` | PASS (AA) |
| `#B2F5EA` | `#006573` | `5.51:1` | PASS (AA) |
| `#CBD5E1` | `#003F48` | `7.84:1` | PASS (AAA) |
| `#CBD5E1` | `#006573` | `4.55:1` | PASS (AA) |
| `#101828` | `#FFFFFF` | `17.75:1` | PASS (AAA) |
| `#475467` | `#FFFFFF` | `7.69:1` | PASS (AAA) |

*(Validasi visual lintas browser/perangkat fisik dicatat terpisah sebagai `Visual UAT: NOT TESTED` — lihat `QA-VIS-01`.)*

---

## 6. Tata Letak Hero Dashboard (`INC-03 ADDENDUM-02`)

- **Dihapus:** Jam digital besar (`HH:mm:ss`), label `WAKTU LOKAL`, dan label `WIB` pada sisi kanan hero banner (`src/pages/DashboardPage.tsx`).
- **Dipertahankan:** Jam & tanggal WIB pada header kanan atas (`AppShell.tsx`), sapaan dinamis zona `Asia/Jakarta` (`Selamat Pagi/Siang/Sore/Malam`), nama pengguna, role, tanggal lokal WIB, foto hero ARFF Foam Tender, overlay Corporate Teal (`#006573`), serta lima domain dashboard.
- **Tata Letak Bersih:** Ruang kosong sisi kanan dibiarkan terbuka agar foto hero bernapas tanpa menambahkan elemen baru apa pun.

---

## 7. Lima Domain Dashboard Resmi (Dipertahankan)

1. Manajemen Latihan Darurat (`/modules/exercise-management`)
2. Keselamatan & Manajemen Risiko (`/modules/safety-risk-management`)
3. Regulasi & Pustaka Pengetahuan (`/modules/regulatory-knowledge`)
4. Anggaran & Perencanaan Operasional (`/modules/budget-planning`)
5. Audit Kesiapsiagaan & Kepatuhan (`/modules/readiness-compliance`)

---

## 8. Metadata, Favicon & PWA Identity

- **`index.html`:** `<title>ARFF SAGE | Soekarno-Hatta International Airport</title>`, `og:*` & `twitter:*` tersinkronisasi, link `manifest.webmanifest`, favicon `.svg`/`.ico`/`32`/`48`/`192`/`512`, dan `apple-touch-icon` `180×180`.
- **`public/manifest.webmanifest`:** `name` diawali `ARFF SAGE`, `short_name: "ARFF SAGE"`, `theme_color: "#0B1F3A"`, ikon `192×192` & `512×512` (`any` + `maskable`), **tanpa** service worker baru (`public/sw.js` tidak ada).
