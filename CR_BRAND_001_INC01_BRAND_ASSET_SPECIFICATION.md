# CR-BRAND-001 — INC-01: Brand Asset Specification
## ARFF SAGE — Visual Identity, Tokens, Typography, Clear Space & Minimum Size

**Status:** `PLACEHOLDER ASSET SYSTEM — PENDING OWNER APPROVAL (USD 0)`
**Tanggal:** `2026-12-31`
**Owner Decision:** `INC-00: ACCEPTED WITH CONDITIONS` · `INC-01: APPROVED`
**Catatan Penting:** Belum ada logo final ARFF SAGE yang dilampirkan/ditetapkan Owner. Seluruh emblem & lockup baru berstatus **`PLACEHOLDER_PENDING_OWNER_APPROVAL`**. Logo resmi korps ARFF (`public/assets/branding/arff-transparent.webp`) tetap **100% utuh dan tidak dimodifikasi**.

---

### 1. Identitas & Hierarchy Merek

- **Nama:** `ARFF SAGE` (`ARFF` + `SAGE`)
- **Akronim:** `Standards • Analysis • Guidance • Expertise`
- **Descriptor:** `AI-Powered Knowledge & Document Intelligence Platform`
- **Motto:** `From Scrolling to Learning`
- **Pilar:** `READ • LEARN • ASK • ANALYZE • GENERATE`
- **Organisasi / Lokasi:** `PT Angkasa Pura Indonesia (InJourney Airports)` · `Soekarno-Hatta International Airport (CGK / WIII)`

---

### 2. Palet Warna Resmi (InJourney Airports Nuance)

| Peran | Token | Hex | Catatan Penggunaan & Kontras |
|---|---|---|---|
| Core Primary | `--color-navy-midnight` | `#0B1F3A` | Header gelap, scrim hero, latar Dark Mode (`White` ≈ 16.6:1 AAA) |
| Core Accent (Light Surface) | `--color-teal-deep` | `#008B8B` | Wordmark besar `SAGE` di atas putih, ikon aktif, focus ring (AA Large ≈ 4.2:1) |
| Core Accent (Dark Surface) | `--color-turquoise` | `#00C8C8` | Wordmark `SAGE` di atas `#0B1F3A`, jam WIB, focus ring gelap (≈ 8.0:1 AAA) |
| Supporting Navy | `--color-navy-deep` | `#102A43` | Kontrol & permukaan sekunder pada Dark Mode |
| Supporting Corporate | `--color-corporate-blue` | `#164E78` | Hover tombol utama, aksen institusi |
| Accessible Teal Text | `--color-teal-text` | `#006B6B` | Teks aktif ukuran normal di atas `#FFFFFF` / `#E6F8F7` (≈ 5.9:1 AA) |
| Soft Tint | `--color-turquoise-soft` | `#E6F8F7` | Latar menu navigasi aktif |
| Neutral Canvas / Card / Ink | `--color-surface-main` / `card` / `text-primary` | `#F5F7FA` / `#FFFFFF` / `#101828` | Permukaan baca bersih (kontras teks utama ≈ 17.7:1 AAA) |
| Semantic Status | Success / Warning / Critical | `#059669` / `#D97706` / `#DC2626` | Khusus makna status — **jangan** dipakai sebagai aksen dekoratif |

---

### 3. Tipografi Resmi

- **Display / Wordmark:** `Plus Jakarta Sans` (`500, 600, 700, 800`), tracking `0.06em` untuk `ARFF SAGE`.
- **Body / UI:** `Public Sans` (`400, 500, 600`) untuk kenyamanan baca Knowledge Feed & form.
- **Monospace / Data:** `IBM Plex Mono` (`400, 500, 600`) + `tabular-nums` untuk kode bandara, jam WIB, nomor regulasi, dan SHA-256.

---

### 4. Clear Space & Minimum Size

| Konteks | Ukuran Minimum | Aturan Clear Space |
|---|---|---|
| Favicon Browser | `16×16 px` (disarankan `32×32` / SVG) | Safe padding internal `10%` |
| PWA Icon (Android/iOS) | `192×192 px` & `512×512 px` | Maskable safe zone `80%` tengah (padding ≥ `10%` tiap sisi) |
| Mobile Header (`360–430 px`) | Crest `36 px` + Wordmark `18 px` | `X ≥ 0.5H` semua sisi; sembunyikan akronim & descriptor |
| Desktop Header (`1024 px+`) | Crest `56–68 px` + Lockup min `220 px` | `X ≥ 0.5H` terhadap kontrol kanan & batas |
| Panel Login / Splash | Crest `96–112 px` | `≥ 1×` tinggi emblem antar logo & wordmark |
| Cetak / PPTX | Lockup min `45 mm` · Mark `1:1` min `12 mm` | `1× X` (tinggi huruf `"A"` wordmark) |

---

### 5. Inventori Asset Placeholder (`public/assets/branding/sage-placeholders/`)

1. `arff-sage-mark-placeholder-dark.svg` — Square 1:1 (Dark)
2. `arff-sage-mark-placeholder-light.svg` — Square 1:1 (Light)
3. `arff-sage-mark-placeholder-transparent.svg` — Square 1:1 (Transparent)
4. `arff-sage-lockup-horizontal-dark.svg` — Horizontal Lockup (Dark)
5. `arff-sage-lockup-horizontal-light.svg` — Horizontal Lockup (Light)
6. `arff-sage-favicon-placeholder.svg` — Favicon 48×48 SVG
7. `arff-sage-pwa-192-placeholder.svg` — PWA Icon 192×192 (Maskable Safe)
8. `arff-sage-pwa-512-placeholder.svg` — PWA Icon 512×512 (Maskable Safe)

> **Tindak Lanjut Owner untuk Logo Final:** Lampirkan file vektor SVG/PNG transparan resolusi tinggi logo final ARFF SAGE untuk mengganti kedelapan placeholder di atas sebelum `INC-02`/`INC-03` diotorisasi.
