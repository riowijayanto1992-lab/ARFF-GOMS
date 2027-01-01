/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Isolated Mobile-First Knowledge Feed & Dashboard Preview (Light / Dark Mode).
 *
 * - Optimized for 360–430 px mobile (bottom nav + thumb-friendly >= 44px controls), tablet & desktop.
 * - Preserves corporate visual identity (#0B1F3A, #008B8B, #00C8C8) and 5 existing dashboard domains.
 * - Vertical finite feed (NO infinite scroll, NO likes, NO followers, NO formal certification).
 * - Unboxed editorial metadata (typographic separators), zero pill soup.
 * - Actions: Baca Selengkapnya, Simpan, Lihat Referensi (active); Tanya AI & Buat PPTX (COMING SOON).
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero live DB/network calls.
 * - Intentionally NOT mounted on src/App.tsx.
 */
import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Compass,
  ExternalLink,
  Layers,
  Moon,
  Presentation,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  SDR_FEED_CATEGORIES,
  SDR_FEED_CATEGORY_LABELS,
  SDR_FEED_GOVERNANCE_NOTICE,
  SDR_FEED_SYNTHETIC_BANNER,
  SDR_FIVE_DASHBOARD_DOMAINS,
  hasSdrFeedCapability,
  type SdrFeedCategory,
} from '../../../shared/sdrKnowledgeFeed.ts';

type NavView = 'feed' | 'categories' | 'bookmarks' | 'domains';

interface PreviewFeedCard {
  id: string;
  category: SdrFeedCategory;
  title: string;
  summary: string;
  fullText: string;
  sourceLabel: string;
  sourceUrl: string;
  publishedDate: string;
  verificationLabel: string;
  readMinutes: number;
  isFeatured: boolean;
  relatedIds: string[];
  confidentialityLevel: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_RESTRICTED';
  airportCode: string;
  traceRef: string;
}

const PREVIEW_ITEMS: readonly PreviewFeedCard[] = [
  {
    id: 'f1',
    category: 'regulation_update',
    title: 'Ringkasan Pembaruan Regulasi Nasional PKP-PK (Placeholder SDR-02)',
    summary:
      'Contoh kartu Regulation Update hasil handover terverifikasi dari SDR-02. Bukan kutipan pasal resmi PR-DJPU 06/2026.',
    fullText:
      'Teks placeholder ini menunjukkan alur baca lengkap yang tenang dan terstruktur saat standby. Seluruh rujukan hukum resmi tetap menunggu sinkronisasi sumber resmi melalui REG-SYNC-01.',
    sourceLabel: 'DJPU Kemenhub (Placeholder SDR-02)',
    sourceUrl: 'https://hubud.dephub.go.id/',
    publishedDate: '2026-12-30',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 3,
    isFeatured: true,
    relatedIds: ['f2', 'f10'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_nat_pr06 · SDR-02: sdrupd_pr06_active',
  },
  {
    id: 'f2',
    category: 'regulation_explained',
    title: 'Memahami Hierarki Regulasi 5-Tier di ARFF CORE',
    summary:
      'Panduan ringkas membedakan hukum mengikat, standar wajib, guidance material, dan referensi teknis.',
    fullText:
      'Arsitektur SDR-01 memisahkan International References, National Regulations, Corporate Governance, Airport Documentation (dokumen internal CGK tetap BLOCKED), dan Technical References.',
    sourceLabel: 'ARFF CORE SDR-01 (Synthetic)',
    sourceUrl: 'https://www.icao.int/safety/pages/annexes.aspx',
    publishedDate: '2026-12-29',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 2,
    isFeatured: false,
    relatedIds: ['f1', 'f9'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_int_annex14',
  },
  {
    id: 'f3',
    category: 'daily_knowledge',
    title: 'Checklist Mental Komunikasi Radio Saat Standby',
    summary:
      'Bacaan 2 menit mengenai kejelasan pesan singkat, urutan panggil unit, dan konfirmasi ulang.',
    fullText:
      'Placeholder belajar mandiri non-SOP. Biasakan menyampaikan fakta inti secara tenang dan meminta pembacaan ulang agar tidak terjadi miskomunikasi.',
    sourceLabel: 'Technical Guidance Placeholder',
    sourceUrl: 'https://example.invalid/arff-daily-knowledge',
    publishedDate: '2026-12-28',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 2,
    isFeatured: false,
    relatedIds: ['f6', 'f8'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_tec_01',
  },
  {
    id: 'f4',
    category: 'did_you_know',
    title: 'Mengapa Status INDETERMINATE Tidak Boleh Diubah ke READY',
    summary:
      'Prinsip fail-closed menjaga transparansi saat bukti regulasi atau kesiapan belum terverifikasi.',
    fullText:
      'Data yang belum lengkap tidak pernah diasumsikan aman. Status INDETERMINATE tetap tampil jujur sampai verifikasi independen selesai.',
    sourceLabel: 'ARFF CORE Governance Charter (Synthetic)',
    sourceUrl: 'https://example.invalid/arff-governance',
    publishedDate: '2026-12-27',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 1,
    isFeatured: false,
    relatedIds: ['f2'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_cor_01',
  },
  {
    id: 'f5',
    category: 'technical_insight',
    title: 'Pemisahan Stok Bahan Pemadam Laik Pakai dan Kedaluwarsa',
    summary:
      'Gambaran umum alasan batch kedaluwarsa dan karantina diblokir dari perhitungan kesiapan.',
    fullText:
      'Konten konseptual non-aktual tanpa menyebutkan kapasitas atau merek resmi bandara. Pemisahan fisik dan status sistem mencegah kesalahan pelaporan kesiapan.',
    sourceLabel: 'Technical References Placeholder',
    sourceUrl: 'https://example.invalid/arff-technical-insight',
    publishedDate: '2026-12-26',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 3,
    isFeatured: false,
    relatedIds: ['f3'],
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_tec_01',
  },
  {
    id: 'f6',
    category: 'aviation_safety',
    title: 'Kesadaran Situasional Airside Saat Pergantian Shift',
    summary:
      'Pengingat keselamatan umum terkait briefing serah terima dan verifikasi status peralatan.',
    fullText:
      'Bukan laporan kejadian aktual. Pastikan personel masuk shift memahami catatan defek terbuka dan deviasi yang masih menunggu tindak lanjut.',
    sourceLabel: 'Aviation Safety Guidance Placeholder',
    sourceUrl: 'https://www.icao.int/publications/pages/default.aspx',
    publishedDate: '2026-12-25',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 2,
    isFeatured: false,
    relatedIds: ['f7'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-01: sdr_reg_int_doc9137',
  },
  {
    id: 'f7',
    category: 'lessons_learned',
    title: 'Intisari Simulasi Tabletop: Konsistensi Kronologi Waktu',
    summary:
      'Pelajaran sintetis mengenai pemisahan timestamp kejadian dan timestamp verifikasi dalam AAR.',
    fullText:
      'Studi kasus fiktif hasil latihan tabletop untuk melatih keakuratan pencatatan tanpa mengarang fakta operasional.',
    sourceLabel: 'Synthetic Exercise AAR Digest',
    sourceUrl: 'https://example.invalid/arff-lessons-learned',
    publishedDate: '2026-12-24',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 3,
    isFeatured: false,
    relatedIds: ['f8', 'f6'],
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    traceRef: 'Synthetic Exercise Reference (Non-Actual)',
  },
  {
    id: 'f8',
    category: 'emergency_scenario',
    title: 'Diskusi Skenario: Koordinasi Awal Alarm Latihan',
    summary:
      'Pemantik diskusi 4 menit saat standby untuk meninjau komunikasi lintas unit secara konseptual.',
    fullText:
      'Skenario fiktif non-AEP CGK. Tidak memuat detail area sensitif bandara maupun prosedur internal terbatas.',
    sourceLabel: 'Synthetic Scenario Prompt (Non-AEP)',
    sourceUrl: 'https://example.invalid/arff-emergency-scenario',
    publishedDate: '2026-12-23',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 4,
    isFeatured: false,
    relatedIds: ['f3', 'f7'],
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    traceRef: 'Non-AEP Discussion Prompt',
  },
  {
    id: 'f9',
    category: 'recommended_reading',
    title: 'Rekomendasi Bacaan: Indeks Guidance Material ICAO & DJPU',
    summary:
      'Tautan katalog resmi untuk dibaca langsung pada portal penerbit tanpa automated scraping.',
    fullText:
      'Selalu rujuk edisi terbaru langsung melalui portal resmi penerbit (ICAO, JDIH Kemenhub, dan DJPU).',
    sourceLabel: 'Official Catalog Directory (Passive)',
    sourceUrl: 'https://jdih.dephub.go.id/',
    publishedDate: '2026-12-22',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 2,
    isFeatured: false,
    relatedIds: ['f2'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-02: src_jdih_kemenhub',
  },
  {
    id: 'f10',
    category: 'weekly_knowledge_digest',
    title: 'Weekly Knowledge Digest — Rekap Minggu Ini',
    summary:
      'Ringkasan mingguan sintetis: 1 pembaruan aktif siap handover, 2 menunggu verifikasi, dan 5 sumber belum diperiksa.',
    fullText:
      'Sumber berstatus NOT_CHECKED selalu ditampilkan terbuka agar personel tidak menganggap portal telah diverifikasi bila belum diperiksa manual.',
    sourceLabel: 'SDR-02 Update Digest (Synthetic)',
    sourceUrl: 'https://hubud.dephub.go.id/',
    publishedDate: '2026-12-30',
    verificationLabel: 'Placeholder Sintetis',
    readMinutes: 3,
    isFeatured: false,
    relatedIds: ['f1', 'f9'],
    confidentialityLevel: 'L1_PUBLIC',
    airportCode: 'CGK',
    traceRef: 'SDR-02: Weekly Digest Handover',
  },
];

const SIM_ACTORS: { uid: string; label: string; role: RoleCode; scope: string[] }[] = [
  { uid: 'u1', label: 'Department Head (CGK)', role: 'department_head', scope: ['CGK'] },
  { uid: 'u2', label: 'Operational Officer (CGK)', role: 'operational_officer', scope: ['CGK'] },
  { uid: 'u3', label: 'Auditor (Read-Only)', role: 'auditor', scope: ['CGK'] },
  { uid: 'u4', label: 'Viewer (SUB Scope)', role: 'management_viewer', scope: ['SUB'] },
];

export function SdrKnowledgeFeedPreview() {
  const [darkMode, setDarkMode] = useState(false);
  const [view, setView] = useState<NavView>('feed');
  const [category, setCategory] = useState<'ALL' | SdrFeedCategory>('ALL');
  const [query, setQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(['f1']);
  const [actorUid, setActorUid] = useState('u2');
  const [readingItem, setReadingItem] = useState<PreviewFeedCard | null>(null);
  const [refItem, setRefItem] = useState<PreviewFeedCard | null>(null);
  const [comingSoonNotice, setComingSoonNotice] = useState<string | null>(null);

  const actor = useMemo(
    () => SIM_ACTORS.find((a) => a.uid === actorUid) ?? SIM_ACTORS[0],
    [actorUid]
  );
  const canRestricted = useMemo(
    () =>
      hasSdrFeedCapability(
        { role: actor.role, permissions: getRolePermissions(actor.role) },
        'sdr.feed.restricted_read'
      ),
    [actor.role]
  );

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PREVIEW_ITEMS.filter((i) => actor.scope.includes(i.airportCode))
      .filter((i) => (i.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true))
      .filter((i) => (view === 'bookmarks' ? bookmarks.includes(i.id) : true))
      .filter((i) => (category === 'ALL' ? true : i.category === category))
      .filter((i) => {
        if (!q) return true;
        return (
          i.title.toLowerCase().includes(q) ||
          i.summary.toLowerCase().includes(q) ||
          i.sourceLabel.toLowerCase().includes(q) ||
          SDR_FEED_CATEGORY_LABELS[i.category].toLowerCase().includes(q)
        );
      });
  }, [actor.scope, canRestricted, view, bookmarks, category, query]);

  const featured = view === 'feed' && category === 'ALL' && !query.trim()
    ? visibleItems.find((i) => i.isFeatured) ?? null
    : null;
  const feedList = featured ? visibleItems.filter((i) => i.id !== featured.id) : visibleItems;

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Explicit Light / Dark surface classes (WCAG AA contrast)
  const pageBg = darkMode ? 'bg-[#071426] text-slate-100' : 'bg-[#F5F7FA] text-[#101828]';
  const surface = darkMode ? 'bg-[#0E223D] border-[#1E3A5F]' : 'bg-white border-[#E2E8F0]';
  const subtleSurface = darkMode ? 'bg-[#0B1B31] border-[#1E3A5F]' : 'bg-[#F8FAFC] border-[#E2E8F0]';
  const mutedText = darkMode ? 'text-slate-300' : 'text-[#475467]';
  const quietText = darkMode ? 'text-slate-400' : 'text-[#667085]';
  const divider = darkMode ? 'border-[#1E3A5F]' : 'border-[#E2E8F0]';

  return (
    <div className={`min-h-screen pb-20 md:pb-10 ${pageBg}`}>
      {/* Synthetic Safety Banner */}
      <div className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
        {SDR_FEED_SYNTHETIC_BANNER}
      </div>

      {/* Corporate Header */}
      <header className="sticky top-0 z-30 border-b border-[#164E78] bg-[#0B1F3A] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-widest text-[#00C8C8]">
              ARFF CORE · Knowledge Feed
            </p>
            <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">
              From Scrolling to Learning
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Pilih peran simulasi"
              value={actorUid}
              onChange={(e) => setActorUid(e.target.value)}
              className="hidden rounded-lg border border-[#164E78] bg-[#102A43] px-2.5 py-2 text-xs font-medium text-white focus:border-[#00C8C8] focus:outline-none sm:block"
            >
              {SIM_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#164E78] bg-[#102A43] text-[#00C8C8] hover:bg-[#164E78]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Desktop clean typographic nav */}
        <nav className="hidden border-t border-[#164E78] bg-[#102A43] md:block">
          <div className="mx-auto flex max-w-6xl items-center gap-6 px-4">
            {(
              [
                ['feed', 'Knowledge Feed'],
                ['categories', '10 Kategori'],
                ['bookmarks', `Tersimpan (${bookmarks.length})`],
                ['domains', '5 Domain ARFF CORE'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`border-b-2 py-2.5 text-xs font-semibold transition ${
                  view === key
                    ? 'border-[#00C8C8] text-[#00C8C8]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Responsive Layout */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-5 lg:grid-cols-12">
        <main className="space-y-5 lg:col-span-8">
          {/* Mobile role selector + governance caption */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className={`text-xs leading-relaxed ${mutedText}`}>{SDR_FEED_GOVERNANCE_NOTICE}</p>
            <select
              aria-label="Pilih peran simulasi mobile"
              value={actorUid}
              onChange={(e) => setActorUid(e.target.value)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium sm:hidden ${surface}`}
            >
              {SIM_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          {/* Search bar + Horizontal category filter (for feed & bookmarks views) */}
          {(view === 'feed' || view === 'bookmarks') && (
            <div className="space-y-3">
              <div className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${surface}`}>
                <Search className={`h-4 w-4 shrink-0 ${quietText}`} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari regulasi, topik standby, atau sumber..."
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Bersihkan pencarian"
                    className={`p-1 ${quietText}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Interactive horizontal category filter bar */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategory('ALL')}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    category === 'ALL'
                      ? 'bg-[#008B8B] text-white'
                      : darkMode
                        ? 'bg-[#0E223D] text-slate-300 hover:text-white'
                        : 'bg-white text-[#475467] hover:text-[#101828]'
                  }`}
                >
                  Semua
                </button>
                {SDR_FEED_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setCategory(cat.key)}
                    className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      category === cat.key
                        ? 'bg-[#008B8B] text-white'
                        : darkMode
                          ? 'bg-[#0E223D] text-slate-300 hover:text-white'
                          : 'bg-white text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Coming Soon Notice */}
          {comingSoonNotice && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <span>{comingSoonNotice}</span>
              <button
                type="button"
                onClick={() => setComingSoonNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="shrink-0 p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* FEED & BOOKMARKS VIEWS */}
          {(view === 'feed' || view === 'bookmarks') && (
            <>
              {/* Featured Content */}
              {featured && (
                <article className="rounded-2xl bg-[#0B1F3A] p-5 text-white shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#00C8C8]">
                    <span>Pilihan Utama</span>
                    <span aria-hidden="true">·</span>
                    <span>{SDR_FEED_CATEGORY_LABELS[featured.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{featured.readMinutes} menit baca</span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold leading-snug sm:text-xl">
                    {featured.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">{featured.summary}</p>
                  <p className="mt-3 text-xs text-slate-300">
                    {featured.sourceLabel} · {featured.publishedDate} · {featured.verificationLabel}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReadingItem(featured)}
                      className="rounded-lg bg-[#00C8C8] px-4 py-2 text-xs font-bold text-[#0B1F3A] hover:bg-[#33d6d6]"
                    >
                      Baca Selengkapnya
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(featured.id)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#1E4B7A] bg-[#102A43] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#164E78]"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {bookmarks.includes(featured.id) ? 'Tersimpan' : 'Simpan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefItem(featured)}
                      className="rounded-lg border border-[#1E4B7A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-[#164E78]"
                    >
                      Lihat Referensi
                    </button>
                  </div>
                </article>
              )}

              {/* Vertical Finite Feed */}
              {feedList.length === 0 && !featured ? (
                <div className={`rounded-xl border p-6 text-center text-sm ${surface} ${mutedText}`}>
                  {view === 'bookmarks'
                    ? 'Belum ada bacaan yang disimpan pada daftar Tersimpan Anda.'
                    : `Tidak ada materi yang sesuai dengan pencarian atau cakupan bandara ${actor.scope.join(', ')}.`}
                </div>
              ) : (
                <div className={`divide-y rounded-xl border ${surface} ${divider}`}>
                  {feedList.map((item) => {
                    const saved = bookmarks.includes(item.id);
                    return (
                      <article key={item.id} className="p-4 sm:p-5">
                        {/* Unboxed quiet editorial metadata */}
                        <div className={`flex flex-wrap items-center gap-2 text-xs ${quietText}`}>
                          <span className="font-semibold text-[#008B8B]">
                            {SDR_FEED_CATEGORY_LABELS[item.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.publishedDate}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.readMinutes} menit baca</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.verificationLabel}</span>
                        </div>

                        <h3 className="mt-1.5 text-base font-bold leading-snug">{item.title}</h3>
                        <p className={`mt-1.5 text-sm leading-relaxed ${mutedText}`}>
                          {item.summary}
                        </p>
                        <p className={`mt-2 text-xs ${quietText}`}>Sumber: {item.sourceLabel}</p>

                        {/* Actions row — clean labels + explicit COMING SOON */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReadingItem(item)}
                            className="rounded-lg bg-[#008B8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#006f6f]"
                          >
                            Baca Selengkapnya
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(item.id)}
                            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${subtleSurface}`}
                          >
                            <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-[#008B8B] text-[#008B8B]' : ''}`} />
                            {saved ? 'Tersimpan' : 'Simpan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRefItem(item)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${subtleSurface}`}
                          >
                            Lihat Referensi
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setComingSoonNotice(
                                'Tanya AI berstatus COMING SOON — menunggu otorisasi RAG / Generative AI pada fase berikutnya (SDR-04–14).'
                              )
                            }
                            className={`flex items-center gap-1 rounded-lg border border-dashed px-3 py-2 text-xs font-medium ${quietText} ${divider}`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Tanya AI (COMING SOON)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setComingSoonNotice(
                                'Buat PPTX berstatus COMING SOON — menunggu persetujuan dependency & fase Document Studio (SDR-04–14).'
                              )
                            }
                            className={`flex items-center gap-1 rounded-lg border border-dashed px-3 py-2 text-xs font-medium ${quietText} ${divider}`}
                          >
                            <Presentation className="h-3.5 w-3.5" />
                            Buat PPTX (COMING SOON)
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Calm End-of-Feed Reminder (anti addictive infinite scroll) */}
              <div className={`rounded-xl border p-4 text-center text-xs ${subtleSurface} ${quietText}`}>
                Akhir daftar bacaan standby hari ini — feed sengaja dibatasi tanpa infinite scroll, likes, maupun followers.
              </div>
            </>
          )}

          {/* 10 CATEGORIES DIRECTORY VIEW */}
          {view === 'categories' && (
            <section className={`divide-y rounded-xl border ${surface} ${divider}`}>
              {SDR_FEED_CATEGORIES.map((cat) => {
                const count = PREVIEW_ITEMS.filter((i) => i.category === cat.key && actor.scope.includes(i.airportCode)).length;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      setCategory(cat.key);
                      setView('feed');
                    }}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-[#008B8B]/5"
                  >
                    <div>
                      <h2 className="text-sm font-bold">{cat.label}</h2>
                      <p className={`mt-0.5 text-xs ${mutedText}`}>{cat.description}</p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#008B8B]">
                      {count} materi
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {/* 5 CANONICAL DASHBOARD DOMAINS VIEW */}
          {view === 'domains' && (
            <section className={`divide-y rounded-xl border ${surface} ${divider}`}>
              {SDR_FIVE_DASHBOARD_DOMAINS.map((dom) => (
                <div key={dom.id} className="p-4">
                  <div className={`flex flex-wrap items-center gap-2 text-xs ${quietText}`}>
                    <span className="font-mono">{dom.route}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dom.statusLabel}</span>
                  </div>
                  <h2 className="mt-1 text-sm font-bold">{dom.label}</h2>
                  <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>{dom.summary}</p>
                </div>
              ))}
            </section>
          )}
        </main>

        {/* Desktop Sidebar preserving 5 Existing Dashboard Domains */}
        <aside className="hidden space-y-4 lg:col-span-4 lg:block">
          <div className={`rounded-xl border p-4 ${surface}`}>
            <h2 className="text-sm font-bold">Lima Domain ARFF CORE</h2>
            <p className={`mt-1 text-xs ${quietText}`}>
              Tetap dipertahankan utuh (read-only).
            </p>
            <div className={`mt-3 divide-y ${divider}`}>
              {SDR_FIVE_DASHBOARD_DOMAINS.map((dom) => (
                <div key={dom.id} className="py-2.5 text-xs">
                  <p className="font-semibold">{dom.label}</p>
                  <p className={`mt-0.5 ${quietText}`}>{dom.statusLabel}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={`rounded-xl border p-4 text-xs ${surface}`}>
            <h2 className="text-sm font-bold">Prinsip Anti-Distraksi</h2>
            <ul className={`mt-2 space-y-1.5 leading-relaxed ${mutedText}`}>
              <li>• Tanpa likes, followers, atau komentar sosial</li>
              <li>• Tanpa addictive infinite scrolling</li>
              <li>• Bukan LMS atau sertifikasi formal</li>
              <li>• Konten internal CGK tetap diblokir</li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Mobile-First Fixed Bottom Navigation (< md) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className={`fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t md:hidden ${surface} ${divider}`}
      >
        {(
          [
            ['feed', 'Feed', BookOpen],
            ['categories', 'Kategori', Compass],
            ['bookmarks', 'Simpan', Bookmark],
            ['domains', '5 Domain', Layers],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = view === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                active ? 'text-[#008B8B]' : quietText
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Reader Modal (Baca Selengkapnya) */}
      {readingItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
        >
          <div className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border p-5 sm:rounded-2xl ${surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className={`text-xs ${quietText}`}>
                {SDR_FEED_CATEGORY_LABELS[readingItem.category]} · {readingItem.readMinutes} menit baca · {readingItem.publishedDate}
              </div>
              <button
                type="button"
                onClick={() => setReadingItem(null)}
                aria-label="Tutup bacaan"
                className="rounded-lg p-1 hover:bg-slate-200/30"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <h2 className="mt-2 text-lg font-bold leading-snug">{readingItem.title}</h2>
            <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{readingItem.summary}</p>
            <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{readingItem.fullText}</p>
            <p className={`mt-4 border-t pt-3 text-xs ${divider} ${quietText}`}>
              Sumber: {readingItem.sourceLabel} ({readingItem.verificationLabel})
            </p>
            {readingItem.relatedIds.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-bold">Bacaan Terkait</p>
                <div className="mt-2 space-y-1.5">
                  {readingItem.relatedIds.map((rid) => {
                    const rel = PREVIEW_ITEMS.find((p) => p.id === rid);
                    if (!rel) return null;
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => setReadingItem(rel)}
                        className={`block w-full rounded-lg border px-3 py-2 text-left text-xs font-medium hover:border-[#008B8B] ${subtleSurface}`}
                      >
                        {rel.title} · {rel.readMinutes} menit
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reference Modal (Lihat Referensi) */}
      {refItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
        >
          <div className={`w-full max-w-md rounded-t-2xl border p-5 sm:rounded-2xl ${surface}`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-bold">Referensi Sumber (Read-Only Traceability)</h2>
              <button
                type="button"
                onClick={() => setRefItem(null)}
                aria-label="Tutup referensi"
                className="rounded-lg p-1 hover:bg-slate-200/30"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div>
                <dt className={quietText}>Label Sumber</dt>
                <dd className="font-semibold">{refItem.sourceLabel}</dd>
              </div>
              <div>
                <dt className={quietText}>Jejak SDR-01 / SDR-02</dt>
                <dd className="font-mono">{refItem.traceRef}</dd>
              </div>
              <div>
                <dt className={quietText}>URL Portal Resmi (Passive Metadata Only)</dt>
                <dd className="flex items-center gap-1 break-all font-mono text-[#008B8B]">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span>{refItem.sourceUrl}</span>
                </dd>
              </div>
              <div>
                <dt className={quietText}>Status Verifikasi</dt>
                <dd>{refItem.verificationLabel} · Tanggal: {refItem.publishedDate}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
