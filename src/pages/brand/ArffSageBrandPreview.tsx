/**
 * ARFF SAGE — CR-BRAND-001 (INC-01)
 * Isolated Brand Identity & Visual Asset System Preview (Light / Dark Mode).
 *
 * - Strictly isolated: NOT mounted on src/App.tsx; active UI untouched.
 * - All ARFF SAGE emblems/lockups are PLACEHOLDER_PENDING_OWNER_APPROVAL.
 * - Official ARFF corps crest (`arff-transparent.webp`) preserved 100% untouched.
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero DB/network/API calls.
 */
import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Grid,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Type,
} from 'lucide-react';
import {
  ARFF_SAGE_BRAND,
  ARFF_SAGE_COLOR_TOKENS,
  ARFF_SAGE_LOGO_DONTS,
  ARFF_SAGE_PLACEHOLDER_ASSETS,
  ARFF_SAGE_SIZE_AND_CLEARSPACE,
  ARFF_SAGE_TYPOGRAPHY,
} from '../../../shared/brandSageTokens.ts';

type BrandTab = 'overview' | 'assets' | 'palette' | 'type' | 'rules';

const SWATCH_CLASS: Record<string, string> = {
  'navy-midnight': 'bg-[#0B1F3A]',
  'teal-deep': 'bg-[#008B8B]',
  turquoise: 'bg-[#00C8C8]',
  'navy-deep': 'bg-[#102A43]',
  'corporate-blue': 'bg-[#164E78]',
  'teal-text': 'bg-[#006B6B]',
  'turquoise-soft': 'bg-[#E6F8F7] border border-[#CBD5E1]',
  'surface-main': 'bg-[#F5F7FA] border border-[#CBD5E1]',
  'surface-card': 'bg-[#FFFFFF] border border-[#CBD5E1]',
  'border-default': 'bg-[#E2E8F0] border border-[#CBD5E1]',
  'text-primary': 'bg-[#101828]',
  'status-success': 'bg-[#059669]',
  'status-warning': 'bg-[#D97706]',
  'status-critical': 'bg-[#DC2626]',
};

const FONT_CLASS: Record<string, string> = {
  'Display / Wordmark': 'font-display font-bold',
  'Body / UI': 'font-sans',
  'Monospace / Data': 'font-mono tabular-nums',
};

const FIVE_DOMAINS = [
  'Regulasi & Pustaka Pengetahuan',
  'Manajemen Latihan Darurat',
  'Keselamatan & Manajemen Risiko',
  'Anggaran & Perencanaan Operasional',
  'Audit Kesiapsiagaan & Kepatuhan',
] as const;

export function ArffSageBrandPreview() {
  const [darkMode, setDarkMode] = useState(false);
  const [tab, setTab] = useState<BrandTab>('overview');
  const [showClearSpace, setShowClearSpace] = useState(true);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopy = (hex: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(hex);
    }
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1500);
  };

  const pageBg = darkMode ? 'bg-[#071426] text-slate-100' : 'bg-[#F5F7FA] text-[#101828]';
  const surface = darkMode ? 'bg-[#0E223D] border-[#1E3A5F]' : 'bg-white border-[#E2E8F0]';
  const subtleSurface = darkMode ? 'bg-[#0B1B31] border-[#1E3A5F]' : 'bg-[#F8FAFC] border-[#E2E8F0]';
  const mutedText = darkMode ? 'text-slate-300' : 'text-[#475467]';
  const quietText = darkMode ? 'text-slate-400' : 'text-[#667085]';
  const divider = darkMode ? 'border-[#1E3A5F]' : 'border-[#E2E8F0]';

  const coreColors = ARFF_SAGE_COLOR_TOKENS.filter((c) => c.group === 'core');
  const otherColors = ARFF_SAGE_COLOR_TOKENS.filter((c) => c.group !== 'core');

  return (
    <div className={`min-h-screen pb-16 ${pageBg}`}>
      {/* Governance Banner */}
      <div className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
        PLACEHOLDER BRAND PREVIEW — PENDING OWNER APPROVAL (CR-BRAND-001 INC-01 · USD 0 · UI AKTIF TIDAK DIUBAH)
      </div>

      {/* Corporate Header */}
      <header className="sticky top-0 z-30 border-b border-[#164E78] bg-[#0B1F3A] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={ARFF_SAGE_BRAND.officialCrestPath}
              alt={ARFF_SAGE_BRAND.officialCrestAlt}
              className="h-10 w-auto shrink-0 object-contain sm:h-12"
            />
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold leading-none tracking-[0.06em] sm:text-lg">
                {ARFF_SAGE_BRAND.prefix}{' '}
                <span className="text-[#00C8C8]">{ARFF_SAGE_BRAND.suffix}</span>
              </p>
              <p className="mt-1 hidden truncate text-[10px] font-semibold tracking-[0.14em] text-slate-200 sm:block">
                {ARFF_SAGE_BRAND.acronym.toUpperCase()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#164E78] bg-[#102A43] px-3 text-xs font-semibold text-[#00C8C8] hover:bg-[#164E78]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        <nav className="border-t border-[#164E78] bg-[#102A43] overflow-x-auto">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4">
            {(
              [
                ['overview', 'Ringkasan', Eye],
                ['assets', 'Aset Placeholder (8)', Grid],
                ['palette', 'Palet Warna', Palette],
                ['type', 'Tipografi', Type],
                ['rules', 'Clear Space & Ukuran', ShieldCheck],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition ${
                  tab === key
                    ? 'border-[#00C8C8] text-[#00C8C8]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {tab === 'overview' && (
          <>
            {/* Hero Brand Identity Statement */}
            <section className="rounded-2xl bg-[#0B1F3A] p-6 text-white sm:p-8">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00C8C8]">
                {ARFF_SAGE_BRAND.brandGroup} · {ARFF_SAGE_BRAND.organization} · {ARFF_SAGE_BRAND.airport}
              </p>
              <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-center">
                <img
                  src={ARFF_SAGE_BRAND.officialCrestPath}
                  alt={ARFF_SAGE_BRAND.officialCrestAlt}
                  className="h-24 w-auto shrink-0 self-start object-contain sm:h-28"
                />
                <div className="space-y-2">
                  <h1 className="font-display text-3xl font-extrabold tracking-[0.06em] sm:text-4xl">
                    {ARFF_SAGE_BRAND.prefix}{' '}
                    <span className="text-[#00C8C8]">{ARFF_SAGE_BRAND.suffix}</span>
                  </h1>
                  <p className="text-xs font-semibold tracking-[0.14em] text-slate-200 uppercase">
                    {ARFF_SAGE_BRAND.acronym}
                  </p>
                  <p className="text-sm text-slate-200">{ARFF_SAGE_BRAND.descriptor}</p>
                  <p className="pt-1 font-mono text-xs text-[#00C8C8]">
                    {ARFF_SAGE_BRAND.motto} · {ARFF_SAGE_BRAND.pillars}
                  </p>
                </div>
              </div>
              <p className="mt-6 border-t border-white/15 pt-4 text-xs text-slate-300">
                Status Logo ARFF SAGE: <strong className="text-amber-300">PLACEHOLDER — PENDING OWNER APPROVAL</strong>. Logo resmi korps ARFF di samping kiri dipertahankan 100% utuh.
              </p>
            </section>

            {/* Side-by-side Dark vs Light Lockup */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#164E78] bg-[#0B1F3A] p-6 text-white">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#00C8C8]">
                  Lockup Gelap · Surface #0B1F3A
                </p>
                <img
                  src="/assets/branding/sage-placeholders/arff-sage-lockup-horizontal-dark.svg"
                  alt="ARFF SAGE horizontal dark lockup placeholder"
                  className="mt-4 w-full max-w-md"
                />
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-[#101828]">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#006B6B]">
                  Lockup Terang · Surface #FFFFFF
                </p>
                <img
                  src="/assets/branding/sage-placeholders/arff-sage-lockup-horizontal-light.svg"
                  alt="ARFF SAGE horizontal light lockup placeholder"
                  className="mt-4 w-full max-w-md"
                />
              </div>
            </section>

            {/* Core 3 Palette & 5 Preserved Domains */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className={`rounded-xl border p-5 lg:col-span-7 ${surface}`}>
                <h2 className="text-sm font-bold">Palet Inti (InJourney Airports Nuance)</h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {coreColors.map((c) => (
                    <div key={c.id} className={`overflow-hidden rounded-xl border ${divider}`}>
                      <div className={`h-20 ${SWATCH_CLASS[c.id]}`} />
                      <div className="space-y-1 p-3 text-xs">
                        <p className="font-bold">{c.label}</p>
                        <p className="font-mono text-[11px] font-semibold text-[#008B8B]">
                          {c.hex}
                        </p>
                        <p className={`text-[11px] ${quietText}`}>{c.contrastNote}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`rounded-xl border p-5 lg:col-span-5 ${surface}`}>
                <h2 className="text-sm font-bold">Lima Domain Dashboard (Utuh)</h2>
                <p className={`mt-1 text-xs ${quietText}`}>
                  Rebranding tidak mengubah rute maupun fungsi operasional.
                </p>
                <ul className={`mt-3 divide-y text-xs ${divider}`}>
                  {FIVE_DOMAINS.map((name, idx) => (
                    <li key={name} className="flex items-center gap-2.5 py-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#008B8B]">
                        0{idx + 1}
                      </span>
                      <span className="font-medium">{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </>
        )}

        {tab === 'assets' && (
          <section className="space-y-4">
            <div className={`rounded-xl border p-4 text-xs ${surface} ${mutedText}`}>
              Seluruh 8 file SVG di bawah berada di{' '}
              <code className="font-mono font-semibold">public/assets/branding/sage-placeholders/</code>{' '}
              dan berstatus <strong>PLACEHOLDER_PENDING_OWNER_APPROVAL</strong>. File aktif{' '}
              <code className="font-mono">public/favicon.*</code>,{' '}
              <code className="font-mono">public/icon-*.png</code>, dan{' '}
              <code className="font-mono">arff-transparent.webp</code> tidak ditimpa.
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ARFF_SAGE_PLACEHOLDER_ASSETS.map((asset) => (
                <article key={asset.id} className={`flex flex-col overflow-hidden rounded-xl border ${surface}`}>
                  <div
                    className={`flex min-h-[168px] items-center justify-center p-6 ${
                      asset.theme === 'dark'
                        ? 'bg-[#0B1F3A]'
                        : asset.theme === 'light'
                          ? 'bg-[#F5F7FA]'
                          : 'bg-[#E2E8F0]'
                    }`}
                  >
                    <img
                      src={asset.path}
                      alt={`${asset.label} placeholder`}
                      className={
                        asset.variant === 'favicon'
                          ? 'h-12 w-12'
                          : asset.variant === 'horizontal'
                            ? 'max-h-24 w-full object-contain'
                            : 'h-28 w-28 object-contain'
                      }
                    />
                  </div>
                  <div className="flex-1 space-y-1 p-4 text-xs">
                    <p className="font-bold">{asset.label}</p>
                    <p className={`font-mono text-[11px] ${quietText}`}>
                      {asset.dimensions} · {asset.variant}
                    </p>
                    <p className="font-mono text-[10px] text-amber-700">
                      PLACEHOLDER · PENDING APPROVAL
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {/* Favicon size simulation */}
            <div className={`rounded-xl border p-5 ${surface}`}>
              <h2 className="text-sm font-bold">Simulasi Skala Favicon &amp; PWA</h2>
              <div className="mt-4 flex flex-wrap items-end gap-6">
                {[
                  ['16 px', 'h-4 w-4'],
                  ['32 px', 'h-8 w-8'],
                  ['48 px', 'h-12 w-12'],
                  ['96 px', 'h-24 w-24'],
                ].map(([lbl, cls]) => (
                  <div key={lbl} className="flex flex-col items-center gap-2">
                    <img
                      src="/assets/branding/sage-placeholders/arff-sage-favicon-placeholder.svg"
                      alt={`Favicon ${lbl}`}
                      className={cls}
                    />
                    <span className={`font-mono text-[11px] ${quietText}`}>{lbl}</span>
                  </div>
                ))}
                <div className="flex flex-col items-center gap-2">
                  <img
                    src="/assets/branding/sage-placeholders/arff-sage-pwa-192-placeholder.svg"
                    alt="PWA maskable circle preview"
                    className="h-24 w-24 rounded-full object-cover"
                  />
                  <span className={`font-mono text-[11px] ${quietText}`}>Maskable Circle</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'palette' && (
          <section className="space-y-4">
            <div className={`rounded-xl border p-4 text-xs ${surface} ${mutedText}`}>
              Seluruh warna inti (<code className="font-mono">#0B1F3A</code>,{' '}
              <code className="font-mono">#008B8B</code>,{' '}
              <code className="font-mono">#00C8C8</code>) mempertahankan nuansa korporat InJourney Airports dan memenuhi kontras WCAG 2.2 AA/AAA. Klik kode hex untuk menyalin.
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...coreColors, ...otherColors].map((tok) => (
                <article key={tok.id} className={`overflow-hidden rounded-xl border ${surface}`}>
                  <div className={`h-16 ${SWATCH_CLASS[tok.id]}`} />
                  <div className="space-y-1.5 p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{tok.label}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(tok.hex)}
                        className="flex items-center gap-1 rounded border border-[#E2E8F0] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#008B8B] hover:bg-[#E6F8F7]"
                      >
                        {copiedHex === tok.hex ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{tok.hex}</span>
                      </button>
                    </div>
                    <p className={`font-mono text-[10.5px] ${quietText}`}>{tok.tokenName}</p>
                    <p className={mutedText}>{tok.usage}</p>
                    <p className="text-[11px] font-medium text-[#006B6B]">{tok.contrastNote}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === 'type' && (
          <section className={`divide-y rounded-xl border ${surface} ${divider}`}>
            {ARFF_SAGE_TYPOGRAPHY.map((t) => (
              <div key={t.role} className="space-y-2 p-5">
                <div className={`flex flex-wrap items-center gap-2 text-xs ${quietText}`}>
                  <span className="font-semibold text-[#008B8B]">{t.role}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{t.family}</span>
                  <span aria-hidden="true">·</span>
                  <span>Weights: {t.weights}</span>
                </div>
                <p className={`text-xl leading-snug sm:text-2xl ${FONT_CLASS[t.role] ?? 'font-sans'}`}>
                  {t.sample}
                </p>
                <p className={`text-xs ${mutedText}`}>{t.usage}</p>
              </div>
            ))}
          </section>
        )}

        {tab === 'rules' && (
          <section className="space-y-5">
            {/* Interactive Clear Space Visualizer */}
            <div className={`rounded-xl border p-5 ${surface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">Visualizer Clear Space (X = 0.5H)</h2>
                  <p className={`mt-0.5 text-xs ${quietText}`}>
                    Ruang bebas minimum di sekitar logo resmi korps ARFF &amp; wordmark ARFF SAGE.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClearSpace((v) => !v)}
                  className="rounded-lg bg-[#008B8B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#006f6f]"
                >
                  {showClearSpace ? 'Sembunyikan Grid' : 'Tampilkan Grid'}
                </button>
              </div>

              <div className="mt-5 flex items-center justify-center rounded-xl bg-[#0B1F3A] p-8">
                <div
                  className={`relative p-8 ${
                    showClearSpace ? 'border-2 border-dashed border-[#00C8C8]/70 bg-[#102A43]/60' : ''
                  }`}
                >
                  {showClearSpace && (
                    <span className="absolute top-1 left-2 font-mono text-[10px] text-[#00C8C8]">
                      X ≥ 0.5H
                    </span>
                  )}
                  <div className="flex items-center gap-4 text-white">
                    <img
                      src={ARFF_SAGE_BRAND.officialCrestPath}
                      alt={ARFF_SAGE_BRAND.officialCrestAlt}
                      className="h-14 w-auto object-contain"
                    />
                    <div>
                      <p className="font-display text-2xl font-extrabold leading-none tracking-[0.06em]">
                        ARFF <span className="text-[#00C8C8]">SAGE</span>
                      </p>
                      <p className="mt-1 text-[10px] tracking-[0.14em] text-slate-200">
                        STANDARDS • ANALYSIS • GUIDANCE • EXPERTISE
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Minimum Size Table */}
            <div className={`divide-y rounded-xl border ${surface} ${divider}`}>
              <div className="p-4">
                <h2 className="text-sm font-bold">Panduan Minimum Size &amp; Clear Space</h2>
              </div>
              {ARFF_SAGE_SIZE_AND_CLEARSPACE.map((row) => (
                <div key={row.context} className="grid grid-cols-1 gap-1 p-4 text-xs sm:grid-cols-12 sm:gap-4">
                  <div className="font-bold sm:col-span-3">{row.context}</div>
                  <div className="font-mono text-[#008B8B] sm:col-span-3">{row.minWidthOrSize}</div>
                  <div className={`sm:col-span-3 ${mutedText}`}>{row.clearSpaceRule}</div>
                  <div className={`sm:col-span-3 ${quietText}`}>{row.note}</div>
                </div>
              ))}
            </div>

            {/* Logo Don'ts */}
            <div className={`rounded-xl border p-5 ${subtleSurface}`}>
              <h2 className="text-sm font-bold">Aturan Penggunaan (Do Not)</h2>
              <ul className={`mt-2.5 space-y-1.5 text-xs leading-relaxed ${mutedText}`}>
                {ARFF_SAGE_LOGO_DONTS.map((rule) => (
                  <li key={rule}>• {rule}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
