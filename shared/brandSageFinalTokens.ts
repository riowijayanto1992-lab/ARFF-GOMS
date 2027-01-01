/**
 * ARFF SAGE — CR-BRAND-001 (INC-01 FINALIZATION)
 * Final Approved Brand Asset Tokens & Placeholder Replacement Mapping.
 *
 * GOVERNANCE NOTICE:
 * - Master visual approved by Project Owner:
 *   `/assets/aistudio/Logo_ARFF_SAGE_Modern_Multigradas_87b82beb.png`
 * - All 8 canonical INC-01 placeholder slots are mapped exclusively to
 *   `APPROVED_FINAL` assets under `/assets/branding/arff-sage/`.
 * - The phrase "AI-Powered Knowledge & Document Intelligence Platform" is NOT
 *   baked into any logo asset (used only as separate UI/document descriptor copy).
 * - Official ARFF corps crest (`public/assets/branding/arff-transparent.webp`) is
 *   preserved separately and 100% untouched.
 * - Superseded INC-01 placeholder files (`shared/brandSageTokens.ts` and
 *   `public/assets/branding/sage-placeholders/*`) remain archived read-only on
 *   disk solely to preserve 0 drift across all 21 frozen manifests (343 entries).
 * - Active UI (`src/App.tsx`, `LoginPage.tsx`, `AppShell.tsx`, `DashboardPage.tsx`,
 *   `index.html`, `index.css`, `metadata.json`) is NOT modified in INC-01.
 *
 * SVG FORMAT NOTE:
 * - Exported `.svg` assets embed the cleaned lossless PNG artwork inside an
 *   `<image href="data:image/png;base64,...">` wrapper to preserve exact approved
 *   shapes, typography, and multi-stop gradients at USD 0 without altering design.
 *   Pure Bézier path vector tracing is recommended only if large-format billboard
 *   print production requires resolution-independent paths in a future phase.
 *
 * LOCAL ONLY · USD 0 · ZERO NEW DEPENDENCIES.
 */

import {
  ARFF_SAGE_COLOR_TOKENS,
  ARFF_SAGE_TYPOGRAPHY,
  ARFF_SAGE_SIZE_AND_CLEARSPACE,
  type BrandColorToken,
  type BrandTypographySpec,
  type BrandSizeGuideline,
} from './brandSageTokens.ts';

export type { BrandColorToken, BrandTypographySpec, BrandSizeGuideline };
export {
  ARFF_SAGE_COLOR_TOKENS,
  ARFF_SAGE_TYPOGRAPHY,
  ARFF_SAGE_SIZE_AND_CLEARSPACE,
};

export const ARFF_SAGE_FINAL_BRAND = {
  approvalStatus: 'APPROVED_FINAL' as const,
  approvalReference: 'CR-BRAND-001 — FINAL LOGO APPROVAL (INC-01 Finalization)',
  masterSourcePath: '/assets/aistudio/Logo_ARFF_SAGE_Modern_Multigradas_87b82beb.png',
  masterSourceDimensions: '1254×1254 RGBA PNG',
  svgFormatNote: 'raster-embedded lossless SVG wrapper (preserves exact approved multi-gradient artwork at USD 0)',
  name: 'ARFF SAGE',
  prefix: 'ARFF',
  suffix: 'SAGE',
  previousName: 'ARFF CORE',
  acronym: 'Standards • Analysis • Guidance • Expertise',
  /** Descriptor text is intentionally excluded from all logo artwork assets. */
  descriptor: 'AI-Powered Knowledge & Document Intelligence Platform',
  motto: 'From Scrolling to Learning',
  pillars: 'READ • LEARN • ASK • ANALYZE • GENERATE',
  organization: 'PT Angkasa Pura Indonesia',
  brandGroup: 'InJourney Airports',
  airport: 'Soekarno-Hatta International Airport (CGK / WIII)',
  officialCrestPath: '/assets/branding/arff-transparent.webp',
  officialCrestFallback: '/assets/branding/arff-transparent.png',
  officialCrestOriginal: '/assets/branding/arff-official.jpeg',
  officialCrestAlt: 'Logo ARFF – Pati Hagni Kapti Rahayu',
  darkVariantNote:
    'Dark variants place the untouched-color master logo on a crisp rounded #FFFFFF plate over #0B1F3A so Midnight Navy wordmarks and tagline stay legible without altering approved logo colors.',
} as const;

export interface BrandFinalAssetSlot {
  readonly slotId: string;
  readonly replacesPlaceholderId: string;
  readonly label: string;
  readonly variant: 'square-1x1' | 'horizontal' | 'transparent' | 'favicon' | 'pwa';
  readonly theme: 'dark' | 'light' | 'transparent';
  readonly primaryPath: string;
  readonly webpPath?: string;
  readonly pngPath: string;
  readonly svgPath?: string;
  readonly icoPath?: string;
  readonly dimensions: string;
  readonly recommendedWebFormat: 'WEBP' | 'PNG' | 'SVG' | 'ICO';
  readonly usage: string;
  readonly status: 'APPROVED_FINAL';
}

/** Canonical replacement for all 8 INC-01 placeholder slots. */
export const ARFF_SAGE_FINAL_SLOTS: readonly BrandFinalAssetSlot[] = [
  {
    slotId: 'mark-dark',
    replacesPlaceholderId: 'arff-sage-mark-placeholder-dark.svg',
    label: 'Square 1:1 Logo (Dark)',
    variant: 'square-1x1',
    theme: 'dark',
    primaryPath: '/assets/branding/arff-sage/arff-sage-square-dark.webp',
    webpPath: '/assets/branding/arff-sage/arff-sage-square-dark.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-square-dark.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-square-dark.svg',
    dimensions: '1024×1024',
    recommendedWebFormat: 'WEBP',
    usage: 'Avatar profil, kartu gelap, splash screen Dark Mode (plate #FFFFFF di atas #0B1F3A).',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'mark-light',
    replacesPlaceholderId: 'arff-sage-mark-placeholder-light.svg',
    label: 'Square 1:1 Logo (Light)',
    variant: 'square-1x1',
    theme: 'light',
    primaryPath: '/assets/branding/arff-sage/arff-sage-square-light.webp',
    webpPath: '/assets/branding/arff-sage/arff-sage-square-light.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-square-light.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-square-light.svg',
    dimensions: '1024×1024',
    recommendedWebFormat: 'WEBP',
    usage: 'Avatar sosial, cover laporan, media cetak terang.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'mark-transparent',
    replacesPlaceholderId: 'arff-sage-mark-placeholder-transparent.svg',
    label: 'Square 1:1 Logo (Transparent)',
    variant: 'transparent',
    theme: 'transparent',
    primaryPath: '/assets/branding/arff-sage/arff-sage-square-transparent.webp',
    webpPath: '/assets/branding/arff-sage/arff-sage-square-transparent.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-square-transparent.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-square-transparent.svg',
    dimensions: '1024×1024',
    recommendedWebFormat: 'WEBP',
    usage: 'Overlay presentasi, komposisi grafis, watermark dokumen terang.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'lockup-dark',
    replacesPlaceholderId: 'arff-sage-lockup-horizontal-dark.svg',
    label: 'Horizontal Lockup (Dark)',
    variant: 'horizontal',
    theme: 'dark',
    primaryPath: '/assets/branding/arff-sage/arff-sage-horizontal-dark.webp',
    webpPath: '/assets/branding/arff-sage/arff-sage-horizontal-dark.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-horizontal-dark.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-horizontal-dark.svg',
    dimensions: '1600×680',
    recommendedWebFormat: 'WEBP',
    usage: 'Header Dark Mode, banner login gelap, deck presentasi Midnight Navy.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'lockup-light',
    replacesPlaceholderId: 'arff-sage-lockup-horizontal-light.svg',
    label: 'Horizontal Lockup (Light)',
    variant: 'horizontal',
    theme: 'light',
    primaryPath: '/assets/branding/arff-sage/arff-sage-horizontal-light.webp',
    webpPath: '/assets/branding/arff-sage/arff-sage-horizontal-light.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-horizontal-light.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-horizontal-light.svg',
    dimensions: '1600×680',
    recommendedWebFormat: 'WEBP',
    usage: 'Kop laporan, header terang, dokumen SOP, media cetak.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'favicon',
    replacesPlaceholderId: 'arff-sage-favicon-placeholder.svg',
    label: 'Favicon Browser (Multi-size)',
    variant: 'favicon',
    theme: 'dark',
    primaryPath: '/assets/branding/arff-sage/arff-sage-favicon.svg',
    pngPath: '/assets/branding/arff-sage/arff-sage-favicon-48x48.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-favicon.svg',
    icoPath: '/assets/branding/arff-sage/arff-sage-favicon.ico',
    dimensions: '16/32/48 px (ICO, PNG, SVG)',
    recommendedWebFormat: 'SVG',
    usage: 'Ikon tab browser menggunakan simbol aksen // teal-oranye tanpa teks agar tajam pada 16 px.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'pwa-192',
    replacesPlaceholderId: 'arff-sage-pwa-192-placeholder.svg',
    label: 'PWA Icon 192×192 (Maskable Safe)',
    variant: 'pwa',
    theme: 'dark',
    primaryPath: '/assets/branding/arff-sage/arff-sage-pwa-192x192.png',
    webpPath: '/assets/branding/arff-sage/arff-sage-pwa-192x192.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-pwa-192x192.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-pwa-192x192.svg',
    dimensions: '192×192',
    recommendedWebFormat: 'PNG',
    usage: 'Manifest PWA Android/desktop dengan safe zone maskable 80% di atas #0B1F3A.',
    status: 'APPROVED_FINAL',
  },
  {
    slotId: 'pwa-512',
    replacesPlaceholderId: 'arff-sage-pwa-512-placeholder.svg',
    label: 'PWA Icon 512×512 (Maskable Safe)',
    variant: 'pwa',
    theme: 'dark',
    primaryPath: '/assets/branding/arff-sage/arff-sage-pwa-512x512.png',
    webpPath: '/assets/branding/arff-sage/arff-sage-pwa-512x512.webp',
    pngPath: '/assets/branding/arff-sage/arff-sage-pwa-512x512.png',
    svgPath: '/assets/branding/arff-sage/arff-sage-pwa-512x512.svg',
    dimensions: '512×512',
    recommendedWebFormat: 'PNG',
    usage: 'Splash screen & instalasi PWA resolusi tinggi dengan safe zone maskable 80%.',
    status: 'APPROVED_FINAL',
  },
] as const;

export interface BrandSupplementalAsset {
  readonly id: string;
  readonly label: string;
  readonly path: string;
  readonly dimensions: string;
  readonly format: string;
  readonly note: string;
}

export const ARFF_SAGE_SUPPLEMENTAL_ASSETS: readonly BrandSupplementalAsset[] = [
  {
    id: 'horizontal-transparent-png',
    label: 'Horizontal Transparent (PNG)',
    path: '/assets/branding/arff-sage/arff-sage-horizontal-transparent.png',
    dimensions: '1251×544',
    format: 'PNG',
    note: 'Trim ketat, bebas 61.579 piksel artefak alpha tipis, padding 40 px.',
  },
  {
    id: 'horizontal-transparent-webp',
    label: 'Horizontal Transparent (WebP)',
    path: '/assets/branding/arff-sage/arff-sage-horizontal-transparent.webp',
    dimensions: '1251×544',
    format: 'WebP (Lossless)',
    note: 'Alternatif ringan tanpa kehilangan ketajaman untuk web.',
  },
  {
    id: 'horizontal-transparent-svg',
    label: 'Horizontal Transparent (SVG)',
    path: '/assets/branding/arff-sage/arff-sage-horizontal-transparent.svg',
    dimensions: '1251×544 viewBox',
    format: 'SVG (Raster-Embedded)',
    note: 'Pembungkus SVG lossless yang mempertahankan gradasi asli 100%.',
  },
  {
    id: 'mark-transparent-png',
    label: 'Isolated // Accent Mark (PNG)',
    path: '/assets/branding/arff-sage/arff-sage-mark-transparent.png',
    dimensions: '246×128',
    format: 'PNG',
    note: 'Dua bilah miring teal-oranye bersih tanpa residu tepi huruf A.',
  },
  {
    id: 'mark-transparent-webp',
    label: 'Isolated // Accent Mark (WebP)',
    path: '/assets/branding/arff-sage/arff-sage-mark-transparent.webp',
    dimensions: '246×128',
    format: 'WebP (Lossless)',
    note: 'Dipakai sebagai sumber ikon kecil, favicon, dan PWA.',
  },
  {
    id: 'apple-touch-180',
    label: 'Apple Touch Icon 180×180',
    path: '/assets/branding/arff-sage/arff-sage-apple-touch-icon-180x180.png',
    dimensions: '180×180',
    format: 'PNG',
    note: 'Ikon layar utama iOS di atas latar solid #0B1F3A.',
  },
  {
    id: 'favicon-32',
    label: 'Favicon 32×32 PNG',
    path: '/assets/branding/arff-sage/arff-sage-favicon-32x32.png',
    dimensions: '32×32',
    format: 'PNG',
    note: 'Raster cadangan untuk browser resolusi standar.',
  },
] as const;

export const ARFF_SAGE_FINAL_LOGO_DONTS: readonly string[] = [
  'Jangan menambahkan kalimat "AI-Powered Knowledge & Document Intelligence Platform" ke dalam file logo.',
  'Jangan memodifikasi, memotong, menumpuk, atau mengubah warna logo resmi korps ARFF (Pati Hagni Kapti Rahayu).',
  'Jangan menempatkan wordmark ARFF SAGE langsung di atas latar gelap #0B1F3A tanpa plate #FFFFFF resmi.',
  'Jangan menarik proporsi (stretch/skew), memutar, atau mengubah gradasi teal–oranye–navy yang sudah disetujui.',
  'Jangan menggunakan file placeholder arsip INC-01 (`sage-placeholders/*`) untuk implementasi aktif di INC-02+.',
] as const;

export const ARFF_SAGE_PRESERVED_DOMAINS: readonly string[] = [
  'Overview',
  'SDM & Personel',
  'Aset & Armada',
  'Logistik & Stok',
  'Kesiapan & Laporan',
] as const;
