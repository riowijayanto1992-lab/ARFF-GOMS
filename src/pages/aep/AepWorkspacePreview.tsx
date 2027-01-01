import { useEffect, useMemo, useState } from 'react';

interface WorkspaceItem {
  readonly id: string;
  readonly increment: string;
  readonly label: string;
  readonly description: string;
  readonly previewPath: string | null;
  readonly group: 'existing' | 'synthetic';
}

const WORKSPACE_ITEMS: readonly WorkspaceItem[] = [
  {
    id: 'overview',
    increment: 'Workspace',
    label: 'Ringkasan Terpadu',
    description: 'Peta integrasi penuh Jadwal Latihan existing dan modul CR-AEP-001 Increment 01–11.',
    previewPath: null,
    group: 'existing',
  },
  {
    id: 'legacy_schedules',
    increment: 'Existing',
    label: 'Jadwal Latihan PKP-PK',
    description: 'Dipertahankan utuh di aplikasi utama (src/pages/ExerciseManagementPage.tsx).',
    previewPath: null,
    group: 'existing',
  },
  {
    id: 'legacy_scenarios',
    increment: 'Existing',
    label: 'Skenario AEP',
    description: 'Dipertahankan utuh di aplikasi utama (src/pages/ExerciseManagementPage.tsx).',
    previewPath: null,
    group: 'existing',
  },
  {
    id: 'legacy_attendance',
    increment: 'Existing',
    label: 'Kehadiran Personel',
    description: 'Dipertahankan utuh di aplikasi utama (src/pages/ExerciseManagementPage.tsx).',
    previewPath: null,
    group: 'existing',
  },
  {
    id: 'inc02',
    increment: 'Inc. 01–02',
    label: 'Scenario Builder',
    description: 'Pengelolaan skenario latihan terintegrasi dengan Master Data sintetis.',
    previewPath: '/aep-scenario-builder-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc03',
    increment: 'Inc. 03',
    label: 'Scenario Generator',
    description: 'Generator draf skenario deterministik (tanpa AI API aktif).',
    previewPath: '/aep-scenario-generator-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc04',
    increment: 'Inc. 04',
    label: 'MSEL Builder',
    description: 'Master Scenario Events List dengan timeline, inject, dan ketergantungan.',
    previewPath: '/aep-msel-builder-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc05',
    increment: 'Inc. 05',
    label: 'Tabletop Simulation',
    description: 'Simulasi meja diskusi dengan jam latihan, inject, dan log keputusan.',
    previewPath: '/aep-tabletop-sim-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc06',
    increment: 'Inc. 06',
    label: 'Resource & Agency',
    description: 'Struktur komando, RACI, komunikasi, dan identifikasi gap sumber daya.',
    previewPath: '/aep-coordination-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc07',
    increment: 'Inc. 07',
    label: 'Exercise Evaluation',
    description: 'Penilaian berbasis bukti dan evaluator manusia (tanpa skor otomatis).',
    previewPath: '/aep-evaluation-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc08',
    increment: 'Inc. 08',
    label: 'After Action Report (AAR)',
    description: 'Laporan purnalatihan dengan pratinjau cetak A4 dan traceability bukti.',
    previewPath: '/aep-aar-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc09',
    increment: 'Inc. 09',
    label: 'CAPA Monitoring',
    description: 'Pemantauan tindakan korektif, RCA, overdue, dan verifikasi independen.',
    previewPath: '/aep-capa-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc10',
    increment: 'Inc. 10',
    label: 'Regulatory Compliance',
    description: 'Register sumber primer ICAO/DJPU/Nasional; AEP/SOP CGK PENDING_INTERNAL_CGK_SOURCE.',
    previewPath: '/aep-compliance-preview.html',
    group: 'synthetic',
  },
  {
    id: 'inc11',
    increment: 'Inc. 11',
    label: 'Intelligence Dashboard',
    description: 'Agregasi read-only Inc. 01–10 dengan grafik SVG murni dan semantik NO DATA.',
    previewPath: '/aep-intelligence-preview.html',
    group: 'synthetic',
  },
];

function getWibSnapshot(date: Date): { greeting: string; clock: string; dateLabel: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '00';
  const rawHour = Number(pick('hour'));
  const h = Number.isFinite(rawHour) ? rawHour % 24 : 0;
  const greeting =
    h >= 4 && h <= 10
      ? 'Selamat Pagi'
      : h >= 11 && h <= 14
      ? 'Selamat Siang'
      : h >= 15 && h <= 17
      ? 'Selamat Sore'
      : 'Selamat Malam';
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return {
    greeting,
    clock: `${String(h).padStart(2, '0')}:${pick('minute').padStart(2, '0')}:${pick('second').padStart(2, '0')}`,
    dateLabel,
  };
}

export function AepWorkspacePreview() {
  const [selectedId, setSelectedId] = useState<string>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let intervalId: number | undefined;
    const msToNextSec = 1000 - (Date.now() % 1000);
    const timeoutId = window.setTimeout(() => {
      setNow(new Date());
      intervalId = window.setInterval(() => setNow(new Date()), 1000);
    }, msToNextSec);
    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  const wib = useMemo(() => getWibSnapshot(now), [now]);
  const active = WORKSPACE_ITEMS.find((i) => i.id === selectedId) ?? WORKSPACE_ITEMS[0];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]" style={{ fontFamily: "'Public Sans', sans-serif" }}>
      {/* Top 3-zone bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-[#0B1F3A] px-4 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="border border-white/25 px-2.5 py-1 text-xs font-semibold lg:hidden"
            aria-label="Toggle navigasi modul"
          >
            Menu
          </button>
          <span
            className="whitespace-nowrap text-sm font-extrabold tracking-tight"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            ARFF CORE
          </span>
        </div>

        <div className="hidden truncate text-xs font-medium text-slate-200 md:block">
          Workspace Manajemen Latihan Darurat · {active.increment} — {active.label}
        </div>

        <div className="whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-[#00C8C8]">
          {wib.clock} WIB
        </div>
      </header>

      {/* Non-production safety strip */}
      <div className="border-b border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-1.5 text-[11px] font-semibold text-[#78350F]">
        NON-PRODUCTION · SYNTHETIC — EXERCISE ONLY · TIDAK DIAKTIFKAN PADA PRODUCTION · PRODUCTION READINESS — BLOCKED
      </div>

      <div className="flex min-h-[calc(100vh-5.5rem)]">
        {/* Sidebar */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-14 left-0 z-20 block w-64 shadow-lg' : 'hidden'
          } shrink-0 overflow-y-auto border-r border-[#E2E8F0] bg-white lg:static lg:block lg:w-64 lg:shadow-none`}
        >
          <div className="space-y-5 p-4 text-xs">
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#64748B]">
                Workspace & Existing
              </div>
              <nav className="space-y-0.5">
                {WORKSPACE_ITEMS.filter((i) => i.group === 'existing').map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center justify-between px-2.5 py-2 text-left transition-colors ${
                      selectedId === item.id
                        ? 'bg-[#0B1F3A] font-semibold text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="border-t border-[#E2E8F0] pt-4">
              <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#64748B]">
                CR-AEP-001 · Inc. 01–11 (Sintetis)
              </div>
              <nav className="space-y-0.5">
                {WORKSPACE_ITEMS.filter((i) => i.group === 'synthetic').map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors ${
                      selectedId === item.id
                        ? 'bg-[#0B1F3A] font-semibold text-white'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    <span
                      className={`shrink-0 font-mono text-[10px] ${
                        selectedId === item.id ? 'text-[#00C8C8]' : 'text-[#64748B]'
                      }`}
                    >
                      {item.increment}
                    </span>
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 p-4 md:p-6">
          {active.previewPath ? (
            <div className="flex h-[calc(100vh-9rem)] flex-col border border-[#E2E8F0] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#0B1F3A]">{active.increment}</span>
                  <span className="mx-2 text-[#94A3B8]">·</span>
                  <span className="font-semibold text-[#1E293B]">{active.label}</span>
                </div>
                <a
                  href={active.previewPath}
                  target="_blank"
                  rel="noreferrer"
                  className="border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC]"
                >
                  Buka Tab Terpisah
                </a>
              </div>
              <iframe
                key={active.previewPath}
                title={active.label}
                src={active.previewPath}
                className="w-full flex-1 bg-[#F5F7FA]"
              />
            </div>
          ) : (
            <div className="space-y-5">
              <section className="flex flex-col justify-between gap-4 border border-[#E2E8F0] bg-[#0B1F3A] p-6 text-white lg:flex-row lg:items-center">
                <div>
                  <div className="font-mono text-[11px] font-semibold tracking-wider text-[#00C8C8] uppercase">
                    CGK / WIII · Integrated Exercise Workspace · Non-Production
                  </div>
                  <h1 className="mt-1.5 text-2xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {wib.greeting} — Workspace Manajemen Latihan Darurat
                  </h1>
                  <p className="mt-1 text-xs text-slate-200">{wib.dateLabel} · Mode SYNTHETIC — EXERCISE ONLY</p>
                </div>
                <div className="shrink-0 font-mono tabular-nums lg:text-right">
                  <div className="text-[11px] text-slate-300 uppercase">Waktu Lokal · WIB</div>
                  <div className="text-2xl font-semibold text-[#00C8C8]">{wib.clock} WIB</div>
                </div>
              </section>

              {active.group === 'existing' && active.id !== 'overview' ? (
                <section className="border border-[#E2E8F0] bg-white p-6">
                  <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    {active.label} (Dipertahankan Utuh)
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    {active.description} Tidak ada perubahan schema, API, maupun komponen pada halaman utama tersebut sehingga fungsi existing tetap terisolasi dari modul sintetis CR-AEP-001.
                  </p>
                </section>
              ) : (
                <section className="border border-[#E2E8F0] bg-white">
                  <div className="border-b border-[#E2E8F0] px-5 py-3">
                    <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      Peta Modul Terintegrasi (Existing + CR-AEP-001 Inc. 01–11)
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                        <tr>
                          <th className="px-4 py-2.5">Tahap</th>
                          <th className="px-4 py-2.5">Modul</th>
                          <th className="px-4 py-2.5">Status Mode</th>
                          <th className="px-4 py-2.5">Keterangan</th>
                          <th className="px-4 py-2.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {WORKSPACE_ITEMS.filter((i) => i.id !== 'overview').map((item) => (
                          <tr key={item.id}>
                            <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#0B1F3A]">
                              {item.increment}
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-[#1E293B]">{item.label}</td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">
                              {item.group === 'existing' ? 'EXISTING_PRESERVED' : 'SYNTHETIC_ONLY'}
                            </td>
                            <td className="px-4 py-2.5 text-[#475569]">{item.description}</td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleSelect(item.id)}
                                className="border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC]"
                              >
                                Buka
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
