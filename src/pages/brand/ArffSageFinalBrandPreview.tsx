import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Sun,
  Moon,
  ShieldCheck,
  Ruler,
  Palette,
  Type,
  Layers,
  AlertTriangle,
  ExternalLink,
  Smartphone,
  LayoutGrid,
} from 'lucide-react';
import {
  ARFF_SAGE_FINAL_BRAND,
  ARFF_SAGE_COLOR_TOKENS,
  ARFF_SAGE_TYPOGRAPHY,
  ARFF_SAGE_SIZE_AND_CLEARSPACE,
  ARFF_SAGE_FINAL_SLOTS,
  ARFF_SAGE_SUPPLEMENTAL_ASSETS,
  ARFF_SAGE_FINAL_LOGO_DONTS,
  ARFF_SAGE_PRESERVED_DOMAINS,
} from '../../../shared/brandSageFinalTokens.ts';

export function ArffSageFinalBrandPreview() {
  const [darkMode, setDarkMode] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [maskShape, setMaskShape] = useState<'square' | 'circle' | 'rounded'>('circle');

  const handleCopyHex = (hex: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(hex).catch(() => undefined);
    }
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1600);
  };

  const pageShellClass = darkMode
    ? 'min-h-screen bg-[#0B1F3A] text-slate-100 transition-colors'
    : 'min-h-screen bg-[#F5F7FA] text-[#101828] transition-colors';

  const cardClass = darkMode
    ? 'rounded-xl border border-slate-700/80 bg-[#102A43] shadow-sm'
    : 'rounded-xl border border-[#E2E8F0] bg-white shadow-sm';

  const subtleTextClass = darkMode ? 'text-slate-300' : 'text-[#475467]';
  const mutedTextClass = darkMode ? 'text-slate-400' : 'text-slate-500';
  const borderClass = darkMode ? 'border-slate-700/80' : 'border-[#E2E8F0]';
  const chipClass = darkMode
    ? 'inline-flex items-center gap-1 rounded-md border border-slate-600 bg-[#0B1F3A] px-2 py-0.5 text-[11px] font-mono text-[#00C8C8] hover:border-[#00C8C8]'
    : 'inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F5F7FA] px-2 py-0.5 text-[11px] font-mono text-[#006B6B] hover:border-[#008B8B]';

  const maskClass =
    maskShape === 'circle'
      ? 'rounded-full overflow-hidden'
      : maskShape === 'rounded'
        ? 'rounded-3xl overflow-hidden'
        : 'rounded-none overflow-hidden';

  return (
    <div className={pageShellClass}>
      {/* Sticky isolated preview header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1F3A]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/branding/arff-sage/arff-sage-favicon.svg"
              alt="ARFF SAGE Favicon"
              className="h-9 w-9 rounded-lg border border-white/15 bg-[#0B1F3A]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-['Plus_Jakarta_Sans'] text-sm font-extrabold tracking-wider text-white">
                  {ARFF_SAGE_FINAL_BRAND.prefix}{' '}
                  <span className="text-[#00C8C8]">{ARFF_SAGE_FINAL_BRAND.suffix}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Approved Final
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                CR-BRAND-001 · INC-01 Finalization · Isolated Preview · USD 0
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#102A43] px-3 py-1.5 text-xs font-medium text-white hover:border-[#00C8C8] focus:outline-none focus:ring-2 focus:ring-[#00C8C8]"
          >
            {darkMode ? <Sun className="h-4 w-4 text-[#00C8C8]" /> : <Moon className="h-4 w-4 text-[#00C8C8]" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
        {/* Hero: Approved Master Logo vs Separate Official ARFF Corps Crest */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className={`${cardClass} p-6 lg:col-span-2`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#008B8B]">
                  Master Visual Disetujui Owner
                </p>
                <h1 className="font-['Plus_Jakarta_Sans'] text-xl font-extrabold sm:text-2xl">
                  Logo Final {ARFF_SAGE_FINAL_BRAND.name}
                </h1>
              </div>
              <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                8/8 Slot Placeholder Diganti
              </span>
            </div>

            <div
              className={
                darkMode
                  ? 'flex min-h-[220px] items-center justify-center rounded-xl border border-slate-600/80 bg-[#0B1F3A] p-6'
                  : 'flex min-h-[220px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-6'
              }
            >
              <img
                src={
                  darkMode
                    ? '/assets/branding/arff-sage/arff-sage-horizontal-dark.webp'
                    : '/assets/branding/arff-sage/arff-sage-horizontal-light.webp'
                }
                alt="Logo Final ARFF SAGE"
                className="max-h-48 w-auto object-contain"
              />
            </div>

            <div className={`mt-4 grid gap-3 border-t pt-4 text-xs sm:grid-cols-2 ${borderClass}`}>
              <div>
                <p className={mutedTextClass}>Akronim &amp; Motto</p>
                <p className="mt-0.5 font-semibold">{ARFF_SAGE_FINAL_BRAND.acronym}</p>
                <p className={`mt-0.5 ${subtleTextClass}`}>{ARFF_SAGE_FINAL_BRAND.motto}</p>
              </div>
              <div>
                <p className={mutedTextClass}>Catatan Tata Kelola Visual</p>
                <p className={`mt-0.5 ${subtleTextClass}`}>
                  Kalimat descriptor tidak dimasukkan ke dalam file logo. File Dark Mode menggunakan
                  plate <span className="font-mono">#FFFFFF</span> agar gradasi asli tetap utuh.
                </p>
              </div>
            </div>
          </div>

          {/* Separate untouched official ARFF corps crest */}
          <div className={`${cardClass} flex flex-col justify-between p-6`}>
            <div>
              <div className="mb-3 flex items-center gap-2 text-[#008B8B]">
                <ShieldCheck className="h-5 w-5" />
                <span className="text-[11px] font-semibold uppercase tracking-widest">
                  Terpisah &amp; Utuh 100%
                </span>
              </div>
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                Logo Resmi Korps ARFF
              </h2>
              <p className={`mt-1 text-xs ${subtleTextClass}`}>
                Emblem resmi <span className="font-medium">Pati Hagni Kapti Rahayu</span> dipertahankan
                terpisah tanpa modifikasi bentuk maupun warna.
              </p>
            </div>

            <div
              className={
                darkMode
                  ? 'my-5 flex items-center justify-center rounded-xl border border-slate-600/80 bg-[#0B1F3A] p-6'
                  : 'my-5 flex items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-6'
              }
            >
              <img
                src={ARFF_SAGE_FINAL_BRAND.officialCrestPath}
                alt={ARFF_SAGE_FINAL_BRAND.officialCrestAlt}
                className="h-32 w-auto object-contain"
              />
            </div>

            <div className={`border-t pt-3 text-[11px] font-mono ${borderClass} ${mutedTextClass}`}>
              {ARFF_SAGE_FINAL_BRAND.organization} · {ARFF_SAGE_FINAL_BRAND.airport}
            </div>
          </div>
        </section>

        {/* All 8 canonical placeholder slots replaced with final approved assets */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-[#008B8B]">
                <Layers className="h-4 w-4" />
                <span className="text-[11px] font-semibold uppercase tracking-widest">
                  Penggantian 8/8 Placeholder
                </span>
              </div>
              <h2 className="font-['Plus_Jakarta_Sans'] text-xl font-bold">
                Matriks Aset Brand Final ({ARFF_SAGE_FINAL_SLOTS.length} Slot Kanonis)
              </h2>
            </div>
            <p className={`text-xs ${mutedTextClass}`}>
              Format `.svg` membungkus raster PNG lossless agar gradasi asli tidak berubah.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {ARFF_SAGE_FINAL_SLOTS.map((slot) => {
              const stageBg =
                slot.theme === 'dark'
                  ? 'bg-[#0B1F3A] border-slate-700'
                  : slot.theme === 'transparent'
                    ? 'border-[#CBD5E1] bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]'
                    : 'bg-white border-[#E2E8F0]';

              return (
                <article key={slot.slotId} className={`${cardClass} flex flex-col overflow-hidden`}>
                  <div className={`flex h-44 items-center justify-center border-b p-4 ${stageBg}`}>
                    <img
                      src={slot.primaryPath}
                      alt={slot.label}
                      className="max-h-36 max-w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold">{slot.label}</h3>
                      <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        FINAL
                      </span>
                    </div>
                    <p className={`mt-1 text-[11px] font-mono ${mutedTextClass}`}>
                      {slot.dimensions} · Rekomendasi: {slot.recommendedWebFormat}
                    </p>
                    <p className={`mt-2 flex-1 text-xs leading-relaxed ${subtleTextClass}`}>
                      {slot.usage}
                    </p>
                    <div className={`mt-3 border-t pt-2.5 text-[11px] ${borderClass}`}>
                      <p className={`mb-1.5 truncate font-mono text-[10px] ${mutedTextClass}`}>
                        Menggantikan: {slot.replacesPlaceholderId}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {slot.webpPath && (
                          <a href={slot.webpPath} target="_blank" rel="noreferrer" className={chipClass}>
                            WebP <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                        <a href={slot.pngPath} target="_blank" rel="noreferrer" className={chipClass}>
                          PNG <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        {slot.svgPath && (
                          <a href={slot.svgPath} target="_blank" rel="noreferrer" className={chipClass}>
                            SVG <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                        {slot.icoPath && (
                          <a href={slot.icoPath} target="_blank" rel="noreferrer" className={chipClass}>
                            ICO <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* PWA Maskable Simulation & Supplemental Assets */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className={`${cardClass} p-6`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#008B8B]" />
                <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                  Simulasi Masker PWA &amp; Favicon
                </h2>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] p-0.5 dark:border-slate-700">
                {(['circle', 'rounded', 'square'] as const).map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => setMaskShape(shape)}
                    className={
                      maskShape === shape
                        ? 'rounded-md bg-[#0B1F3A] px-2.5 py-1 text-[11px] font-semibold text-[#00C8C8]'
                        : `rounded-md px-2.5 py-1 text-[11px] font-medium ${subtleTextClass}`
                    }
                  >
                    {shape === 'circle' ? 'Lingkaran' : shape === 'rounded' ? 'Squircle' : 'Penuh'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-around gap-6 rounded-xl border border-slate-700 bg-[#0B1F3A] p-6">
              <div className="text-center">
                <div className={`mx-auto h-28 w-28 border border-dashed border-[#00C8C8]/60 ${maskClass}`}>
                  <img
                    src="/assets/branding/arff-sage/arff-sage-pwa-512x512.png"
                    alt="PWA 512 Preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-300">PWA 512×512</p>
              </div>
              <div className="text-center">
                <div className={`mx-auto h-20 w-20 border border-dashed border-[#00C8C8]/60 ${maskClass}`}>
                  <img
                    src="/assets/branding/arff-sage/arff-sage-pwa-192x192.png"
                    alt="PWA 192 Preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-300">PWA 192×192</p>
              </div>
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 bg-white/10">
                  <img
                    src="/assets/branding/arff-sage/arff-sage-favicon-32x32.png"
                    alt="Favicon 32 Preview"
                    className="h-8 w-8"
                  />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-300">Tab 32 px</p>
              </div>
            </div>
            <p className={`mt-3 text-xs ${subtleTextClass}`}>
              Aksen dua bilah miring (`//`) bersih dari residu piksel huruf A dan berada penuh di
              dalam safe zone 80% untuk seluruh masker OS seluler.
            </p>
          </div>

          <div className={`${cardClass} p-6`}>
            <h2 className="mb-3 font-['Plus_Jakarta_Sans'] text-lg font-bold">
              Aset Tambahan Tersedia ({ARFF_SAGE_SUPPLEMENTAL_ASSETS.length})
            </h2>
            <div className={`divide-y ${borderClass}`}>
              {ARFF_SAGE_SUPPLEMENTAL_ASSETS.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold">{item.label}</p>
                    <p className={`text-[11px] ${mutedTextClass}`}>{item.note}</p>
                  </div>
                  <a href={item.path} target="_blank" rel="noreferrer" className={chipClass}>
                    {item.dimensions} · {item.format}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Color Tokens */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 text-[#008B8B]">
            <Palette className="h-4 w-4" />
            <h2 className="font-['Plus_Jakarta_Sans'] text-xl font-bold text-current">
              <span className={darkMode ? 'text-white' : 'text-[#101828]'}>
                Palet Resmi &amp; Brand Tokens
              </span>
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ARFF_SAGE_COLOR_TOKENS.filter((t) => t.group === 'core' || t.group === 'supporting').map(
              (token) => (
                <div key={token.id} className={`${cardClass} overflow-hidden`}>
                  <div
                    className={`h-14 border-b ${borderClass} ${
                      token.hex === '#0B1F3A'
                        ? 'bg-[#0B1F3A]'
                        : token.hex === '#008B8B'
                          ? 'bg-[#008B8B]'
                          : token.hex === '#00C8C8'
                            ? 'bg-[#00C8C8]'
                            : token.hex === '#102A43'
                              ? 'bg-[#102A43]'
                              : token.hex === '#164E78'
                                ? 'bg-[#164E78]'
                                : token.hex === '#006B6B'
                                  ? 'bg-[#006B6B]'
                                  : 'bg-[#E6F8F7]'
                    }`}
                  />
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{token.label}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyHex(token.hex)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] hover:bg-slate-500/10"
                      >
                        {copiedHex === token.hex ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-70" />
                        )}
                        {token.hex}
                      </button>
                    </div>
                    <p className={`mt-1 text-[11px] ${subtleTextClass}`}>{token.contrastNote}</p>
                  </div>
                </div>
              ),
            )}
          </div>
        </section>

        {/* Typography & Clear Space */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className={`${cardClass} p-6`}>
            <div className="mb-4 flex items-center gap-2 text-[#008B8B]">
              <Type className="h-4 w-4" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                <span className={darkMode ? 'text-white' : 'text-[#101828]'}>Sistem Tipografi</span>
              </h2>
            </div>
            <div className={`divide-y ${borderClass}`}>
              {ARFF_SAGE_TYPOGRAPHY.map((item) => (
                <div key={item.role} className="py-3">
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
                    {item.role} · {item.family} ({item.weights})
                  </p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      item.family === 'IBM Plex Mono'
                        ? 'font-mono tabular-nums'
                        : item.family === 'Plus Jakarta Sans'
                          ? "font-['Plus_Jakarta_Sans']"
                          : "font-['Public_Sans']"
                    }`}
                  >
                    {item.sample}
                  </p>
                  <p className={`mt-0.5 text-xs ${subtleTextClass}`}>{item.usage}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={`${cardClass} p-6`}>
            <div className="mb-4 flex items-center gap-2 text-[#008B8B]">
              <Ruler className="h-4 w-4" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                <span className={darkMode ? 'text-white' : 'text-[#101828]'}>
                  Clear Space &amp; Ukuran Minimum
                </span>
              </h2>
            </div>
            <div className={`divide-y text-xs ${borderClass}`}>
              {ARFF_SAGE_SIZE_AND_CLEARSPACE.map((rule) => (
                <div key={rule.context} className="py-2.5">
                  <div className="flex flex-wrap justify-between gap-1 font-semibold">
                    <span>{rule.context}</span>
                    <span className="font-mono text-[#008B8B]">{rule.minWidthOrSize}</span>
                  </div>
                  <p className={`mt-0.5 ${subtleTextClass}`}>{rule.clearSpaceRule}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Do's & Don'ts + Preserved 5 Dashboard Domains */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className={`${cardClass} p-6`}>
            <div className="mb-3 flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                <span className={darkMode ? 'text-white' : 'text-[#101828]'}>
                  Larangan Penggunaan Logo
                </span>
              </h2>
            </div>
            <ul className={`space-y-2 text-xs leading-relaxed ${subtleTextClass}`}>
              {ARFF_SAGE_FINAL_LOGO_DONTS.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-0.5 font-bold text-amber-600 dark:text-amber-400">×</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={`${cardClass} p-6`}>
            <div className="mb-3 flex items-center gap-2 text-[#008B8B]">
              <LayoutGrid className="h-4 w-4" />
              <h2 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                <span className={darkMode ? 'text-white' : 'text-[#101828]'}>
                  Lima Domain Dashboard Dipertahankan
                </span>
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ARFF_SAGE_PRESERVED_DOMAINS.map((domain) => (
                <div
                  key={domain}
                  className={
                    darkMode
                      ? 'rounded-lg border border-slate-600 bg-[#0B1F3A] px-3 py-2 text-center text-xs font-semibold text-slate-200'
                      : 'rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-2 text-center text-xs font-semibold text-[#0B1F3A]'
                  }
                >
                  {domain}
                </div>
              ))}
            </div>
            <p className={`mt-4 text-xs leading-relaxed ${subtleTextClass}`}>
              Preview ini terisolasi dan belum menggantikan UI aktif (`src/App.tsx`, `LoginPage.tsx`,
              `AppShell.tsx`, `index.html`, atau `metadata.json`). Arsip `INC-01` dipertahankan
              read-only untuk menjaga 0 drift pada seluruh 21 frozen manifest (343 entri).
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
