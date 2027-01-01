/**
 * ARFF SAGE — CR-BRAND-001 (INC-01)
 * Browser-safe Brand Asset Tokens, Typography, Clear Space & Minimum Size Contract.
 *
 * GOVERNANCE NOTICE:
 * - Zero final ARFF SAGE logo has been approved yet. All SVG assets referenced here
 *   are strictly marked PLACEHOLDER_PENDING_OWNER_APPROVAL.
 * - Official ARFF corps crest (`public/assets/branding/arff-transparent.webp`) is
 *   preserved 100% untouched.
 * - Active UI (`src/App.tsx`, `AppShell.tsx`, `LoginPage.tsx`, `index.html`, `metadata.json`)
 *   is NOT modified in INC-01.
 *
 * LOCAL ONLY · USD 0 · ZERO NEW DEPENDENCIES.
 */

export const ARFF_SAGE_BRAND = {
  approvalStatus: 'PLACEHOLDER_PENDING_OWNER_APPROVAL' as const,
  name: 'ARFF SAGE',
  prefix: 'ARFF',
  suffix: 'SAGE',
  previousName: 'ARFF CORE',
  acronym: 'Standards • Analysis • Guidance • Expertise',
  descriptor: 'AI-Powered Knowledge & Document Intelligence Platform',
  motto: 'From Scrolling to Learning',
  pillars: 'READ • LEARN • ASK • ANALYZE • GENERATE',
  organization: 'PT Angkasa Pura Indonesia',
  brandGroup: 'InJourney Airports',
  airport: 'Soekarno-Hatta International Airport (CGK / WIII)',
  officialCrestPath: '/assets/branding/arff-transparent.webp',
  officialCrestFallback: '/assets/branding/arff-transparent.png',
  officialCrestAlt: 'Logo ARFF – Pati Hagni Kapti Rahayu',
} as const;

export interface BrandColorToken {
  readonly id: string;
  readonly tokenName: string;
  readonly label: string;
  readonly hex: string;
  readonly usage: string;
  readonly contrastNote: string;
  readonly group: 'core' | 'supporting' | 'neutral' | 'semantic';
}

export const ARFF_SAGE_COLOR_TOKENS: readonly BrandColorToken[] = [
  {
    id: 'navy-midnight',
    tokenName: '--color-navy-midnight',
    label: 'Midnight Navy',
    hex: '#0B1F3A',
    usage: 'Header utama, hero scrim, latar Dark Mode, tombol konfirmasi utama.',
    contrastNote: 'White di atas #0B1F3A ≈ 16.6:1 (AAA)',
    group: 'core',
  },
  {
    id: 'teal-deep',
    tokenName: '--color-teal-deep',
    label: 'Deep Teal',
    hex: '#008B8B',
    usage: 'Wordmark SAGE besar di atas terang, ikon aktif, focus ring global.',
    contrastNote: 'UI / large text di atas #FFFFFF ≈ 4.2:1 (AA Large)',
    group: 'core',
  },
  {
    id: 'turquoise',
    tokenName: '--color-turquoise',
    label: 'Turquoise Accent',
    hex: '#00C8C8',
    usage: 'Wordmark SAGE di atas gelap, jam WIB, focus ring di header gelap.',
    contrastNote: '#00C8C8 di atas #0B1F3A ≈ 8.0:1 (AAA)',
    group: 'core',
  },
  {
    id: 'navy-deep',
    tokenName: '--color-navy-deep',
    label: 'Deep Navy',
    hex: '#102A43',
    usage: 'Permukaan kontrol & panel sekunder di atas Midnight Navy.',
    contrastNote: 'White di atas #102A43 ≈ 14.3:1 (AAA)',
    group: 'supporting',
  },
  {
    id: 'corporate-blue',
    tokenName: '--color-corporate-blue',
    label: 'Corporate Blue',
    hex: '#164E78',
    usage: 'Hover tombol utama, border aksen header, label institusi.',
    contrastNote: 'White di atas #164E78 ≈ 8.5:1 (AAA)',
    group: 'supporting',
  },
  {
    id: 'teal-text',
    tokenName: '--color-teal-text',
    label: 'Teal Text (AA)',
    hex: '#006B6B',
    usage: 'Teks aktif ukuran normal di atas putih / #E6F8F7.',
    contrastNote: '#006B6B di atas #E6F8F7 ≈ 5.9:1 (AA)',
    group: 'supporting',
  },
  {
    id: 'turquoise-soft',
    tokenName: '--color-turquoise-soft',
    label: 'Soft Turquoise Tint',
    hex: '#E6F8F7',
    usage: 'Latar menu aktif sidebar dan highlight lembut.',
    contrastNote: 'Pasangan teks wajib #006B6B atau #0B1F3A',
    group: 'supporting',
  },
  {
    id: 'surface-main',
    tokenName: '--color-surface-main',
    label: 'Canvas Light',
    hex: '#F5F7FA',
    usage: 'Latar utama aplikasi Light Mode.',
    contrastNote: 'Teks utama #101828 ≈ 16.4:1 (AAA)',
    group: 'neutral',
  },
  {
    id: 'surface-card',
    tokenName: '--color-surface-card',
    label: 'Card White',
    hex: '#FFFFFF',
    usage: 'Permukaan kartu, dialog, footer, sidebar.',
    contrastNote: 'Teks sekunder #475467 ≈ 7.5:1 (AAA)',
    group: 'neutral',
  },
  {
    id: 'border-default',
    tokenName: '--color-border-default',
    label: 'Border Slate',
    hex: '#E2E8F0',
    usage: 'Garis pemisah halus antar blok & kartu.',
    contrastNote: 'Hairline struktural non-teks',
    group: 'neutral',
  },
  {
    id: 'text-primary',
    tokenName: '--color-text-primary',
    label: 'Primary Ink',
    hex: '#101828',
    usage: 'Judul, isi utama, angka metrik.',
    contrastNote: 'Di atas #FFFFFF ≈ 17.7:1 (AAA)',
    group: 'neutral',
  },
  {
    id: 'status-success',
    tokenName: '--color-status-success',
    label: 'Success',
    hex: '#059669',
    usage: 'Status terverifikasi / tersedia.',
    contrastNote: 'Gunakan #047857 untuk teks normal',
    group: 'semantic',
  },
  {
    id: 'status-warning',
    tokenName: '--color-status-warning',
    label: 'Warning',
    hex: '#D97706',
    usage: 'Status menunggu / placeholder / peringatan.',
    contrastNote: 'Gunakan #B45309 untuk teks normal',
    group: 'semantic',
  },
  {
    id: 'status-critical',
    tokenName: '--color-status-critical',
    label: 'Critical',
    hex: '#DC2626',
    usage: 'Khusus error kritis / ditolak / dicabut (bukan aksen dekoratif).',
    contrastNote: 'Gunakan #B91C1C untuk teks normal',
    group: 'semantic',
  },
] as const;

export interface BrandTypographySpec {
  readonly role: string;
  readonly family: string;
  readonly weights: string;
  readonly sample: string;
  readonly usage: string;
}

export const ARFF_SAGE_TYPOGRAPHY: readonly BrandTypographySpec[] = [
  {
    role: 'Display / Wordmark',
    family: 'Plus Jakarta Sans',
    weights: '500, 600, 700, 800',
    sample: 'ARFF SAGE — Standards • Analysis • Guidance • Expertise',
    usage: 'Wordmark (800, tracking 0.06em), judul halaman, heading kartu utama.',
  },
  {
    role: 'Body / UI',
    family: 'Public Sans',
    weights: '400, 500, 600',
    sample: 'From Scrolling to Learning — membantu personel PKP-PK belajar mandiri saat standby.',
    usage: 'Teks bacaan Knowledge Feed, form, tabel, dan deskripsi navigasi.',
  },
  {
    role: 'Monospace / Data',
    family: 'IBM Plex Mono',
    weights: '400, 500, 600',
    sample: 'CGK / WIII · 04:47:08 WIB · SHA-256 · USD 0',
    usage: 'Kode bandara, jam WIB, nomor regulasi, checksum, dan angka tabular-nums.',
  },
] as const;

export interface BrandSizeGuideline {
  readonly context: string;
  readonly minWidthOrSize: string;
  readonly clearSpaceRule: string;
  readonly note: string;
}

export const ARFF_SAGE_SIZE_AND_CLEARSPACE: readonly BrandSizeGuideline[] = [
  {
    context: 'Favicon Browser',
    minWidthOrSize: '16×16 px (disarankan 32×32 px / SVG)',
    clearSpaceRule: 'Safe padding internal 10% (1.6 px pada 16 px)',
    note: 'Gunakan monogram/simbol saja tanpa wordmark.',
  },
  {
    context: 'PWA App Icon (Home Screen)',
    minWidthOrSize: '192×192 px & 512×512 px',
    clearSpaceRule: 'Safe zone maskable: 80% area tengah (padding minimal 10% tiap sisi)',
    note: 'Latar solid #0B1F3A agar tetap terbaca pada masker bulat/squircle Android & iOS.',
  },
  {
    context: 'Mobile Top Header (360–430 px)',
    minWidthOrSize: 'Crest tinggi 36 px + Wordmark 18 px',
    clearSpaceRule: 'Minimal 0.5× tinggi logo (X = 0.5H) di semua sisi',
    note: 'Sembunyikan akronim & descriptor agar bebas truncation.',
  },
  {
    context: 'Desktop Top Header (1024 px+)',
    minWidthOrSize: 'Crest tinggi 56–68 px + Lockup horizontal min 220 px',
    clearSpaceRule: 'Minimal 0.5× tinggi logo (X = 0.5H) terhadap batas & kontrol kanan',
    note: 'Tampilkan akronim dan descriptor secara berjenjang.',
  },
  {
    context: 'Panel Login / Splash',
    minWidthOrSize: 'Crest tinggi 96–112 px',
    clearSpaceRule: 'Minimal 1× unit tinggi emblem antar logo dan wordmark',
    note: 'Logo resmi ARFF diposisikan terpusat di atas wordmark ARFF SAGE.',
  },
  {
    context: 'Media Cetak / Deck PPTX',
    minWidthOrSize: 'Horizontal lockup min 45 mm · Mark 1:1 min 12 mm',
    clearSpaceRule: 'Clear space 1× X (tinggi huruf "A" pada wordmark)',
    note: 'Jangan distorsi rasio, putar, atau mengubah warna resmi korps ARFF.',
  },
] as const;

export interface BrandPlaceholderAsset {
  readonly id: string;
  readonly label: string;
  readonly variant: 'square-1x1' | 'horizontal' | 'transparent' | 'favicon' | 'pwa';
  readonly theme: 'dark' | 'light' | 'transparent';
  readonly dimensions: string;
  readonly path: string;
  readonly status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL';
}

export const ARFF_SAGE_PLACEHOLDER_ASSETS: readonly BrandPlaceholderAsset[] = [
  {
    id: 'mark-dark',
    label: 'Square 1:1 Mark (Dark)',
    variant: 'square-1x1',
    theme: 'dark',
    dimensions: '256×256 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-mark-placeholder-dark.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'mark-light',
    label: 'Square 1:1 Mark (Light)',
    variant: 'square-1x1',
    theme: 'light',
    dimensions: '256×256 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-mark-placeholder-light.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'mark-transparent',
    label: 'Square 1:1 Mark (Transparent)',
    variant: 'transparent',
    theme: 'transparent',
    dimensions: '256×256 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-mark-placeholder-transparent.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'lockup-dark',
    label: 'Horizontal Lockup (Dark)',
    variant: 'horizontal',
    theme: 'dark',
    dimensions: '640×160 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-lockup-horizontal-dark.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'lockup-light',
    label: 'Horizontal Lockup (Light)',
    variant: 'horizontal',
    theme: 'light',
    dimensions: '640×160 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-lockup-horizontal-light.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'favicon',
    label: 'Favicon Placeholder',
    variant: 'favicon',
    theme: 'dark',
    dimensions: '48×48 SVG (16–48 px)',
    path: '/assets/branding/sage-placeholders/arff-sage-favicon-placeholder.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'pwa-192',
    label: 'PWA Icon 192×192 (Maskable Safe)',
    variant: 'pwa',
    theme: 'dark',
    dimensions: '192×192 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-pwa-192-placeholder.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
  {
    id: 'pwa-512',
    label: 'PWA Icon 512×512 (Maskable Safe)',
    variant: 'pwa',
    theme: 'dark',
    dimensions: '512×512 SVG',
    path: '/assets/branding/sage-placeholders/arff-sage-pwa-512-placeholder.svg',
    status: 'PLACEHOLDER_PENDING_OWNER_APPROVAL',
  },
] as const;

export const ARFF_SAGE_LOGO_DONTS: readonly string[] = [
  'Jangan menetapkan placeholder geometris ini sebagai logo final sebelum Owner Approval.',
  'Jangan memodifikasi, memotong, atau mengubah warna logo resmi korps ARFF (Pati Hagni Kapti Rahayu).',
  'Jangan menarik proporsi (stretch/skew) atau menambahkan efek glow/drop-shadow berat.',
  'Jangan menempatkan wordmark SAGE berwarna #00C8C8 langsung di atas latar putih (kontras rendah).',
  'Jangan menggunakan warna merah #DC2626 sebagai aksen merek utama (khusus status kritis/peringatan).',
] as const;
