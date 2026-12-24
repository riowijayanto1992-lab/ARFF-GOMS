# ARFF_CORE_DESIGN_SYSTEM.md
## Design System Resmi — ARFF CORE (Increment 1)

| Atribut | Detail |
| --- | --- |
| **Aplikasi** | ARFF CORE |
| **Kepanjangan** | COMMAND • OPERATIONS • RESPONSE • EMERGENCY |
| **Tagline** | Integrated Governance & Operational Management Platform |
| **Organisasi / Bandara** | PT Angkasa Pura Indonesia — Bandara Internasional Soekarno-Hatta (`CGK / WIII`) |
| **Sumber Implementasi** | `src/index.css`, `index.html`, `src/components/AppShell.tsx`, `src/components/StatusText.tsx` |
| **Status** | Increment 1 — Implemented |

---

## 1. Identitas Merek (Brand Lockup)

- **Logo Resmi**: `src/components/BrandMark.tsx` (SVG `36×36`, warna `#B91C1C`, perisai & api putih) — **dipertahankan 100% utuh** tanpa perubahan bentuk, warna, atau proporsi.
- **Favicon**: `public/favicon.svg` (salinan identik `BrandMark.tsx`).
- **Wordmark**:
  - Pada permukaan gelap (`#0B1F3A` / hero login): **`ARFF`** berwarna putih (`#FFFFFF`) dan **`CORE`** berwarna Turquoise (`#00C8C8`).
  - Pada permukaan terang (`#FFFFFF` / `#F5F7FA`): **`ARFF`** berwarna Midnight Navy (`#0B1F3A`) dan **`CORE`** berwarna Deep Teal (`#008B8B`).
- **Hierarki Vertikal**: Nama Utama (`ARFF CORE`) → Akronim (`COMMAND • OPERATIONS • RESPONSE • EMERGENCY`) → Tagline (`Integrated Governance & Operational Management Platform`).

---

## 2. Palet Warna & Verifikasi Kontras (WCAG 2.2 AA)

### Warna Primer & Aksen
| Token Tailwind (`src/index.css`) | Nilai Hex | Peruntukan |
| --- | --- | --- |
| `--color-navy-midnight` | `#0B1F3A` | Top Navigation Header, tombol konfirmasi utama, overlay hero |
| `--color-navy-deep` | `#102A43` | Permukaan kontrol interaktif di dalam Header Midnight Navy |
| `--color-corporate-blue` | `#164E78` | Hover tombol utama, avatar ring, aksen sekunder |
| `--color-turquoise` | `#00C8C8` | Teks `CORE` pada permukaan gelap, jam WIB, focus ring di header gelap |
| `--color-teal-deep` | `#008B8B` | Ikon aktif sidebar, spinner, focus ring global pada permukaan terang |
| `--color-teal-text` | `#006B6B` | Teks menu aktif di atas `#E6F8F7` (kontras AA teks normal) |
| `--color-turquoise-soft` | `#E6F8F7` | Background menu aktif sidebar |

### Permukaan, Border, Tipografi, & Status
| Token Tailwind | Nilai Hex | Peruntukan |
| --- | --- | --- |
| `--color-surface-main` | `#F5F7FA` | Background utama aplikasi |
| `--color-surface-card` | `#FFFFFF` | Background kartu, tabel, dialog, footer, breadcrumb |
| `--color-surface-sidebar` | `#FFFFFF` | Background sidebar navigasi |
| `--color-border-default` | `#E2E8F0` | Hairline border kartu, divider sidebar/header/footer |
| `--color-text-primary` | `#101828` | Judul, teks utama |
| `--color-text-secondary` | `#475467` | Label sekunder, item navigasi nonaktif |
| `--color-text-muted` | `#667085` | Metadata, label grup sidebar, copyright |
| `--color-status-success` | `#059669` (`#047857` teks) | Aktif / Berhasil / Tersedia |
| `--color-status-warning` | `#D97706` (`#B45309` teks) | Perhatian / Menunggu / Dalam Pengembangan |
| `--color-status-critical` | `#DC2626` (`#B91C1C` teks) | Kritis / Ditolak / Dicabut |
| `--color-status-info` | `#2563EB` (`#1D4ED8` teks) | Informasi / Dalam Review |
| `--color-status-inactive` | `#64748B` | Nonaktif / Digantikan / Rencana |

### Pasangan Kontras Utama
- `#FFFFFF` di atas `#0B1F3A`: ~**16.6:1** (AAA)
- `#00C8C8` di atas `#0B1F3A`: ~**8.0:1** (AAA)
- `#101828` di atas `#FFFFFF`: ~**17.7:1** (AAA)
- `#475467` di atas `#FFFFFF`: ~**7.5:1** (AAA)
- `#667085` di atas `#FFFFFF`: ~**4.9:1** (AA)
- `#006B6B` di atas `#E6F8F7`: ~**5.9:1** (AA)
- `#008B8B` (ikon non-teks) di atas `#E6F8F7`: ~**3.9:1** (AA UI component ≥ 3:1)

---

## 3. Tipografi & Skala Komponen

- **Display / Headings / Brand**: `Plus Jakarta Sans` (`500`, `600`, `700`, `800`).
- **Body**: `Public Sans` (`400`, `500`, `600`).
- **Monospace / Kode / Jam / Angka**: `IBM Plex Mono` (`400`, `500`, `600`) + `tabular-nums`.
- **Border Radius**: `8px` (`rounded-lg`) tombol & item nav, `12px` (`rounded-xl`) kartu & panel/popover, `16px` (`rounded-2xl`) modal dialog.
- **Elevasi**: Soft shadow halus (`shadow-[0_1px_2px_rgba(16,24,40,0.04)]` untuk kartu; `shadow-xl` hanya untuk popover/modal).
- **Transisi**: `150ms` untuk hover/fokus, menghormati `@media (prefers-reduced-motion: reduce)`.
- **Focus Indicator**: Outline `2px solid #008B8B` (offset `2px`) pada permukaan terang, dan `#00C8C8` pada Header Midnight Navy.

---

## 4. Layout Shell (Increment 1)

- **Top Header**: Full-width Midnight Navy `#0B1F3A`, tinggi `64px` (mobile) / `92px` (desktop `lg+`), sticky top. Memuat logo ARFF utuh + wordmark + akronim + tagline di kiri, serta tanggal/jam aktual `Asia/Jakarta` (WIB), Pusat Notifikasi (data aktual lazy-loaded), dan dropdown menu akun pengguna di kanan.
- **Sidebar Navigasi**: Putih `#FFFFFF`, lebar `252px` (expanded) / `72px` (collapsed) pada desktop dengan tombol collapse/expand & tooltip judul; mobile menggunakan slide-over drawer. Seluruh route & pengecekan RBAC eksisting dipertahankan.
- **Breadcrumb Kontekstual**: Baris tenang di atas `<main>` menampilkan `CGK / {pageTitle}` + slot `{headerAction}`.
- **Footer Minimalis**: `ARFF CORE` + tagline + `PT Angkasa Pura Indonesia · Bandara Internasional Soekarno-Hatta` + copyright tahun aktual (`new Date().getFullYear()`). Tidak memuat nomor versi fiktif.
