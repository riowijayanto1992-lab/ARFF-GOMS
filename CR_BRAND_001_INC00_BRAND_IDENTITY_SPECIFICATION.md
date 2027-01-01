# CR-BRAND-001 — INC-00: Brand Identity Specification
## Spesifikasi Resmi Identitas Merek — ARFF SAGE

**Status:** `PROPOSAL SPECIFICATION (READ-ONLY — USD 0)`
**Tanggal:** `2026-12-31`
**Owner Decision:** `ARFF CORE → ARFF SAGE`
**Status Persetujuan:** Menunggu persetujuan Project Owner sebelum implementasi `INC-01`.

---

### 1. Identitas Inti Merek (Brand Architecture)

| Elemen | Nilai Lama (`ARFF CORE`) | Nilai Baru Resmi (`ARFF SAGE`) |
|---|---|---|
| **Nama Aplikasi** | `ARFF CORE` | **`ARFF SAGE`** |
| **Akronim** | `COMMAND • OPERATIONS • RESPONSE • EMERGENCY` | **`Standards • Analysis • Guidance • Expertise`** |
| **Descriptor Platform** | `Integrated Governance & Operational Management Platform` | **`AI-Powered Knowledge & Document Intelligence Platform`** |
| **Motto Pembelajaran** | *(belum terdefinisi pada shell utama)* | **`From Scrolling to Learning`** |
| **Pilar Aktivitas** | *(belum terdefinisi)* | **`READ • LEARN • ASK • ANALYZE • GENERATE`** |
| **Organisasi Induk** | PT Angkasa Pura Indonesia (InJourney Airports) | **PT Angkasa Pura Indonesia (InJourney Airports)** *(tetap)* |
| **Bandara Percontohan** | Soekarno-Hatta International Airport (`CGK / WIII`) | **Soekarno-Hatta International Airport (`CGK / WIII`)** *(tetap)* |
| **Logo Korps ARFF** | `public/assets/branding/arff-transparent.webp` (alt: *Pati Hagni Kapti Rahayu*) | **Dipertahankan 100% utuh** tanpa modifikasi bentuk/proporsi/warna |

---

### 2. Aturan Wordmark & Brand Lockup

1. **Lockup Permukaan Gelap (Top Header `#0B1F3A`, Hero Banner, Dark Mode):**
   - `ARFF` — warna **White `#FFFFFF`**, font `Plus Jakarta Sans` ExtraBold (`800`), tracking `0.06em`.
   - `SAGE` — warna **Turquoise `#00C8C8`** (rasio kontras ~**8.0:1** AAA di atas `#0B1F3A`).
   - Baris 2 (Akronim): `STANDARDS • ANALYSIS • GUIDANCE • EXPERTISE` (`10–10.5px`, `tracking-[0.14em]`, putih/slate-200).
   - Baris 3 (Descriptor, tampil `lg+`): `AI-Powered Knowledge & Document Intelligence Platform` (`11px`, `text-slate-200/90`).

2. **Lockup Permukaan Terang (Login Panel, Loading Screen, Footer, Light Mode):**
   - `ARFF` — warna **Midnight Navy `#0B1F3A`** (kontras ~**16.6:1** AAA di atas `#FFFFFF`).
   - `SAGE` — warna **Deep Teal `#008B8B`** (aksen wordmark besar `>= 24px` AA UI/large text ~**4.2:1**) atau **`#006B6B`** untuk teks ukuran normal `< 18px` (~**6.1:1** AA).
   - Baris 2 (Login / Loading): `AI-Powered Knowledge & Document Intelligence Platform` (`text-[#164E78]`).
   - Baris 3 (Login, tenang & fokus): `From Scrolling to Learning` · `READ • LEARN • ASK • ANALYZE • GENERATE` (tipografi editorial tenang tanpa badge/pill berlebihan).

3. **Hierarki Minimum per Viewport:**
   - **Mobile (`360–430 px`):** Logo ARFF (`36–40px`) + Wordmark `ARFF SAGE`. Sembunyikan baris akronim/descriptor di header atas agar bebas truncation & sesak.
   - **Tablet (`768 px`):** Logo + `ARFF SAGE` + Akronim.
   - **Desktop (`1024 px+`):** Logo + `ARFF SAGE` + Akronim + Descriptor.

4. **Coexistence Rule (Identitas Historis):**
   - Pada dokumen arsip, riwayat audit, atau referensi Change Request lama (`CR-STAB-001`, `CR-OPS-001`, `CR-AEP-001`, `ARFF-GOMS`, `ARFF CORE`), boleh dicantumkan keterangan *"sebelumnya dikenal sebagai ARFF CORE"* hanya pada dokumen transisi baru — **bukan** dengan mengedit rekaman historis.

---

### 3. Palet Warna Korporat (Nuansa InJourney Airports — Dipertahankan)

Seluruh token di `src/index.css` **dipertahankan persis** untuk menjaga kontinuitas visual korporat InJourney Airports dan kepatuhan WCAG 2.2 AA/AAA:

| Peran | Token | Hex | Catatan Kontras |
|---|---|---|---|
| Primary Dark | `--color-navy-midnight` | `#0B1F3A` | Header utama, scrim hero, tombol konfirmasi utama |
| Secondary Dark | `--color-navy-deep` | `#102A43` | Kontrol interaktif di atas header gelap |
| Corporate Blue | `--color-corporate-blue` | `#164E78` | Hover tombol utama, aksen teks institusi |
| Bright Accent | `--color-turquoise` | `#00C8C8` | Wordmark `SAGE` di atas gelap, jam WIB, focus ring gelap (~8.0:1 AAA) |
| Teal Accent | `--color-teal-deep` | `#008B8B` | Ikon aktif, wordmark besar `SAGE` di atas terang, focus ring global |
| Teal Text (AA) | `--color-teal-text` | `#006B6B` | Teks aktif di atas `#E6F8F7` (~5.9:1 AA) |
| Soft Tint | `--color-turquoise-soft` | `#E6F8F7` | Latar menu navigasi aktif |
| Neutral Surfaces | `--color-surface-main` / `card` | `#F5F7FA` / `#FFFFFF` | Latar utama & kartu bersih |
| Borders | `--color-border-default` | `#E2E8F0` | Hairline divider |
| Typography | `--color-text-primary` / `secondary` / `muted` | `#101828` / `#475467` / `#667085` | Hierarki baca editorial (17.7:1 / 7.5:1 / 4.9:1) |
| Semantic Status | Success / Warning / Critical / Info / Inactive | `#059669` / `#D97706` / `#DC2626` / `#2563EB` / `#64748B` | Khusus makna status — **jangan** campur dengan aksen dekoratif |

> Catatan penyelarasan `SystemSettingsPage.tsx:119`: akronim lama menggunakan `text-red-700` — pada `INC-01` wajib diselaraskan ke `#164E78` / `#006B6B` (sesuai nuansa InJourney Airports) karena merah dicadangkan untuk status kritis.

---

### 4. Tipografi & Prinsip Visual

- **Display / Brand:** `Plus Jakarta Sans` (`500`, `600`, `700`, `800`).
- **Body & UI:** `Public Sans` (`400`, `500`, `600`).
- **Monospace / Kode / Jam / Metrik:** `IBM Plex Mono` (`400`, `500`, `600`) + `tabular-nums`.
- **Gaya Editorial:** Tenang, bersih, unboxed metadata (pemisah titik tengah `·`), mobile-first (`360–430 px` nyaman ibu jari `>= 44px`), tanpa pill-soup, tanpa animasi berlebihan (`prefers-reduced-motion`).

---

### 5. Arah Favicon & PWA Manifest (Rencana `INC-03` — Belum Dieksekusi)

- **Favicon SVG (`public/favicon.svg`):** Menyelaraskan dari perisai merah `#B91C1C` menjadi ikon sederhana bernuansa `#0B1F3A` + `#00C8C8` (atau derivatif logo resmi ARFF berlatar Navy bulat) yang selaras dengan InJourney Airports.
- **PWA Web App Manifest (`public/manifest.webmanifest` — diusulkan pada `INC-03`):**
  - `name`: `"ARFF SAGE — AI-Powered Knowledge & Document Intelligence Platform"`
  - `short_name`: `"ARFF SAGE"`
  - `theme_color`: `"#0B1F3A"`
  - `background_color`: `"#F5F7FA"`
  - `display`: `"standalone"`
  - `icons`: memanfaatkan `icon-192x192.png` dan `icon-512x512.png` existing (audit maskable icon pada `INC-03`).
- **Service Worker:** Tidak diaktifkan sembarangan untuk data sensitif/auth (`HttpOnly` cookie session); apabila diaktifkan pada fase terpisah wajib **network-only** untuk `/api/*`.

---

### 6. Pedoman Suara & Copywriting (Anti-Overclaim)

- **Gaya bahasa:** Profesional, ringkas, mudah dibaca personel PKP-PK saat standby, Bahasa Indonesia formal yang hangat + istilah teknis aviasi standar.
- **Pilar komunikasi:** *"From Scrolling to Learning"* — **`READ • LEARN • ASK • ANALYZE • GENERATE`**.
- **Aturan kejujuran & keselamatan:**
  - Jangan menyebut kemampuan Generative AI aktif sebelum `OD-SDR-04` diotorisasi (tetap cantumkan label *Extractive RAG Interim — USD 0* / *COMING SOON* secara jujur).
  - Jangan menyebut sistem sebagai pengganti SOP resmi, sistem sertifikasi formal, atau sumber tunggal keputusan darurat.
  - Jangan mengklaim kepemilikan merek resmi di luar mandat PT Angkasa Pura Indonesia / Divisi ARFF CGK.

---

### 7. Preservasi Lima Domain Utama Dashboard

Rebranding `ARFF CORE → ARFF SAGE` **tidak mengubah, menghapus, maupun menggabungkan** lima domain dashboard existing:
1. Regulasi & Pustaka Pengetahuan
2. Manajemen Latihan Darurat
3. Keselamatan & Manajemen Risiko
4. Anggaran & Perencanaan Operasional
5. Audit Kesiapsiagaan & Kepatuhan
