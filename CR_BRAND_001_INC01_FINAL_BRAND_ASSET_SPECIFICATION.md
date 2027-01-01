# CR-BRAND-001 — FINAL BRAND ASSET SPECIFICATION (INC-01 FINALIZATION)

**Proyek:** ARFF SAGE (sebelumnya ARFF CORE) — PT Angkasa Pura Indonesia / InJourney Airports  
**Lokasi:** Soekarno-Hatta International Airport (`CGK / WIII`)  
**Status Logo:** `APPROVED_FINAL` (Disetujui oleh Project Owner pada `CR-BRAND-001 — FINAL LOGO APPROVAL`)  
**Biaya:** `USD 0` · **Dependensi Baru:** `0` · **Perubahan UI Aktif / DB / Auth / RBAC:** `0`

---

## 1. Master Visual Disetujui

- **File Master:** `/public/assets/aistudio/Logo_ARFF_SAGE_Modern_Multigradas_87b82beb.png`
- **Dimensi Asli:** `1254 × 1254` px, 8-bit sRGB RGBA PNG
- **SHA-256 Master:** `87b82beb1a213421af02a08514c73f24874c584160abfc55cadef833ca9fd5ba`
- **Pembersihan Artefak Non-Destruktif:**
  - Menghapus `61.579` piksel artefak alpha tipis (`0 < alpha < 4%`) di sekitar latar belakang tanpa mengubah bentuk, proporsi, tipografi, maupun gradasi warna asli.
  - Trim batas karya horizontal presisi dengan padding transparan seragam (`1251 × 544` px).
  - Isolasi aksen dua bilah miring (`//`) membersihkan residu diagonal 1 piksel dari tepi kiri huruf **A** (komponen terpisah area `491 px` di sudut kanan bawah) sehingga hanya menyisakan **2 komponen bersih** (`7.748 px` teal + `6.875 px` oranye, dimensi `246 × 128` px).
- **Kepatuhan Teks Logo:** Kalimat *"AI-Powered Knowledge & Document Intelligence Platform"* **tidak ditambahkan** ke dalam file logo mana pun.

---

## 2. Penggantian 8/8 Slot Placeholder Kanonis

Seluruh 8 slot placeholder `INC-01` kini dipetakan ke aset `APPROVED_FINAL` di `/public/assets/branding/arff-sage/` melalui `/shared/brandSageFinalTokens.ts`.

| Slot | Menggantikan Placeholder Arsip | Aset Utama (Rekomendasi Web) | Format Tersedia | Dimensi | Catatan Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `mark-dark` | `arff-sage-mark-placeholder-dark.svg` | `arff-sage-square-dark.webp` | WebP, PNG, SVG | `1024×1024` | Plate `#FFFFFF` di atas `#0B1F3A` |
| `mark-light` | `arff-sage-mark-placeholder-light.svg` | `arff-sage-square-light.webp` | WebP, PNG, SVG | `1024×1024` | Latar solid `#FFFFFF` |
| `mark-transparent` | `arff-sage-mark-placeholder-transparent.svg` | `arff-sage-square-transparent.webp` | WebP, PNG, SVG | `1024×1024` | Alpha transparan bersih |
| `lockup-dark` | `arff-sage-lockup-horizontal-dark.svg` | `arff-sage-horizontal-dark.webp` | WebP, PNG, SVG | `1600×680` | Plate `#FFFFFF` di atas `#0B1F3A` |
| `lockup-light` | `arff-sage-lockup-horizontal-light.svg` | `arff-sage-horizontal-light.webp` | WebP, PNG, SVG | `1600×680` | Latar solid `#FFFFFF` |
| `favicon` | `arff-sage-favicon-placeholder.svg` | `arff-sage-favicon.svg` | SVG, ICO, PNG (`32`, `48`) | `16/32/48 px` | Simbol `//` pada badge `#0B1F3A` |
| `pwa-192` | `arff-sage-pwa-192-placeholder.svg` | `arff-sage-pwa-192x192.png` | PNG, WebP, SVG | `192×192` | Safe zone maskable 80% di atas `#0B1F3A` |
| `pwa-512` | `arff-sage-pwa-512-placeholder.svg` | `arff-sage-pwa-512x512.png` | PNG, WebP, SVG | `512×512` | Safe zone maskable 80% di atas `#0B1F3A` |

### Aset Tambahan Final (`public/assets/branding/arff-sage/`)

- `arff-sage-horizontal-transparent.{png,webp,svg}` — `1251 × 544` (PNG lossless, WebP lossless, SVG raster-embedded)
- `arff-sage-mark-transparent.{png,webp}` — `246 × 128` (aksen `//` terisolasi bersih)
- `arff-sage-apple-touch-icon-180x180.png` — `180 × 180` (iOS Home Screen, latar solid `#0B1F3A`)
- `arff-sage-favicon-32x32.png` — `32 × 32`
- `arff-sage-favicon-48x48.png` — `48 × 48`
- `arff-sage-favicon.ico` — multi-size `48×48`, `32×32`, `16×16`

Total berkas aset final: **31 berkas** (0 berkas sementara/debug, 0 tag line descriptor tersemat, seluruh SVG valid).

---

## 3. Catatan Teknis Format SVG & Varian Dark Mode

- **Format `.svg` (Transparansi Teknis):** Seluruh file `.svg` menggunakan pembungkus `<image href="data:image/png;base64,...">` yang menanamkan PNG lossless hasil pembersihan untuk mempertahankan kurva, tipografi, dan gradasi multi-warna yang disetujui Owner secara eksak 100% pada `USD 0`. Tracing vektor Bézier murni hanya direkomendasikan di masa mendatang apabila dibutuhkan untuk cetak billboard format sangat besar.
- **Varian Dark Mode:** Wordmark `ARFF`, sisi kiri huruf `S`, serta baris `STANDARDS • ANALYSIS • GUIDANCE • EXPERTISE` berwarna Midnight Navy (`#0B1F3A`). Untuk menjaga keterbacaan penuh tanpa mengubah warna logo yang telah disetujui, varian Dark menempatkan logo asli di atas plate `#FFFFFF` bersudut bulat di atas latar `#0B1F3A`.
- **Rekomendasi Performa Web:** Untuk halaman web aktif (di `INC-02+`), utamakan varian `.webp` (`horizontal-dark.webp`: `44,6 kB`, `horizontal-light.webp`: `48,6 kB`, `square-dark.webp`: `31,9 kB`, `square-light.webp`: `34,0 kB`).

---

## 4. Logo Resmi Korps ARFF (Terpisah & Tidak Diubah)

Emblem resmi korps ARFF (*Pati Hagni Kapti Rahayu*) tetap disimpan terpisah dan utuh 100%:

- `public/assets/branding/arff-transparent.webp` — SHA-256 `913d53d2a3bae3b17ec2aceb09601f9a3354070fba63d5a5e7fcf2f8e791b7d2`
- `public/assets/branding/arff-transparent.png` — SHA-256 `b8de9009eb122dac71c94162156e89f33604e5068eab593190eeb93025fe1b22`
- `public/assets/branding/arff-official.jpeg` — SHA-256 `bb1c97df821ce65165e615586d13040403e70f491c1973511850aa49866d274a`

---

## 5. Palet, Tipografi, Clear Space & Ukuran Minimum

- **Palet Inti:** Midnight Navy `#0B1F3A`, Deep Teal `#008B8B`, Turquoise Accent `#00C8C8` (seluruh token pendukung/netral/semantik diwariskan dari `ARFF_SAGE_COLOR_TOKENS`).
- **Tipografi:** `Plus Jakarta Sans` (Display/Wordmark), `Public Sans` (Body/UI), `IBM Plex Mono` (Data/Monospace).
- **Clear Space & Ukuran Minimum:**
  - Favicon browser: min `16×16 px` (disarankan `32×32 px` / SVG), padding internal `10%`.
  - PWA Icon: `192×192` & `512×512`, safe zone maskable `80%` di tengah.
  - Header seluler (`360–430 px`): crest tinggi `36 px` + wordmark `18 px`, clear space `X ≥ 0.5H`.
  - Header desktop (`1024 px+`): crest tinggi `56–68 px` + lockup horizontal min `220 px`, clear space `X ≥ 0.5H`.
  - Media cetak / PPTX: horizontal lockup min `45 mm`, mark `1:1` min `12 mm`.

---

## 6. Kebijakan Arsip Placeholder (`0 Drift`)

File placeholder `INC-01` (`shared/brandSageTokens.ts`, `public/assets/branding/sage-placeholders/*`, `brand-sage-preview.html`, `ArffSageBrandPreview.tsx`) dipertahankan **read-only sebagai arsip historis yang telah digantikan (`SUPERSEDED`)**, semata-mata untuk menjaga integritas **21 frozen manifests (`0 drift`)**. Preview final terisolasi tersedia di:

- `/brand-sage-final-preview.html`
- `/src/pages/brand/arffSageFinalBrandPreviewMain.tsx`
- `/src/pages/brand/ArffSageFinalBrandPreview.tsx`
- `/shared/brandSageFinalTokens.ts`

---

`SDR-05–14: ON HOLD.`  
`INC-02–04: NOT AUTHORIZED.`  
`STOP AFTER INC-01 FINALIZATION — WAIT FOR PROJECT OWNER APPROVAL.`
