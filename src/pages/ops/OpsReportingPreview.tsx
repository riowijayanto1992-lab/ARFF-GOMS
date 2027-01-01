/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Isolated Responsive Preview — Operational Activity & Daily Reporting (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated CGK statistics
 * - Preserves INDETERMINATE verbatim from Inc. 06 (never upgrades to READY)
 * - Printable view via browser print() · Safe formula-neutralized CSV export
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Intentionally NOT mounted on src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  OPS_DEVIATION_STATUS_LABELS,
  OPS_HANDOVER_STATUS_LABELS,
  OPS_LOGBOOK_CATEGORY_LABELS,
  OPS_REPORTING_EXCLUDED_EXISTING_MODULES,
  OPS_REPORTING_NON_OVERRIDE_DISCLAIMER,
  OPS_REPORTING_PASSIVE_PORTS,
  OPS_REPORTING_SYNTHETIC_BANNER,
  OPS_REPORT_APPROVAL_LABELS,
  OPS_REPORT_KIND_LABELS,
  OPS_REPORT_PERIOD_LABELS,
  hasOpsReportingCapability,
  type OpsReportPeriodType,
} from '../../../shared/opsReporting.ts';

type PreviewTab = 'dashboard' | 'logbook' | 'handover' | 'reports' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'usr_synth_maker', label: 'Supervisor (Maker · CGK)', role: 'arff_supervisor', airportScope: ['CGK'] },
  { uid: 'usr_synth_checker', label: 'Department Head (Checker · CGK)', role: 'department_head', airportScope: ['CGK'] },
  { uid: 'usr_synth_safety', label: 'Safety/Risk Officer (CGK)', role: 'safety_risk_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_officer', label: 'Operational Officer (CGK)', role: 'operational_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_auditor', label: 'Auditor (Read-Only · CGK)', role: 'auditor', airportScope: ['CGK'] },
  { uid: 'usr_synth_sub', label: 'Supervisor (SUB Scope Only)', role: 'arff_supervisor', airportScope: ['SUB'] },
];

const SAMPLE_LOGBOOK = [
  {
    entryId: 'log_synth_01',
    entryCode: 'LOG-SYN-001',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    logDate: '2026-12-30',
    logTime: '06:00',
    stationCode: 'STA-SYNTH-MAIN',
    shiftCode: 'PAGI',
    category: 'standby_check' as const,
    summary: 'Simulasi pencatatan pemeriksaan siaga awal shift (bukan aktivitas aktual CGK).',
  },
  {
    entryId: 'log_synth_02',
    entryCode: 'LOG-SYN-002',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    logDate: '2026-12-30',
    logTime: '07:15',
    stationCode: 'STA-SYNTH-MAIN',
    shiftCode: 'PAGI',
    category: 'comms_check' as const,
    summary: 'Simulasi uji fungsi radio komunikasi stasiun (placeholder sintetis).',
  },
  {
    entryId: 'log_synth_l3',
    entryCode: 'LOG-SYN-L3',
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    logDate: '2026-12-30',
    logTime: '08:00',
    stationCode: 'STA-SYNTH-MAIN',
    shiftCode: 'PAGI',
    category: 'deviation_note' as const,
    summary: 'Catatan koordinasi terbatas sintetis (hanya untuk peran restricted_read).',
  },
];

const SAMPLE_DEVIATIONS = [
  {
    deviationId: 'dev_synth_01',
    deviationCode: 'DEV-SYN-001',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-MAIN',
    severity: 'critical',
    status: 'open' as const,
    linkedSource: 'INC03_FLEET / def_synth_01',
    summary: 'Referensi deviasi sintetis atas defek kanonis armada Inc. 03 (tanpa duplikasi register).',
  },
];

const SAMPLE_HANDOVERS = [
  {
    handoverId: 'hnd_synth_01',
    handoverCode: 'HND-SYN-001',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-MAIN',
    outgoingShiftCode: 'PAGI',
    incomingShiftCode: 'SIANG',
    handedOverByUid: 'usr_synth_maker',
    inheritedReadinessStatus: 'INDETERMINATE' as const,
    openDeviationsCount: 1,
    pendingRtsCount: 1,
    status: 'pending_takeover' as const,
    outgoingSummary: 'Meneruskan status INDETERMINATE dan 1 deviasi sintetis terbuka.',
  },
];

const SAMPLE_REPORTS = [
  {
    recordId: 'rpt_synth_daily_01',
    reportCode: 'RPT-SYN-D-001',
    title: 'Laporan Operasional Harian Sintetis (Placeholder)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    reportPeriodType: 'daily' as const,
    reportKind: 'consolidated_period' as const,
    periodKey: '2026-12-30',
    version: 1,
    approvalStatus: 'approved' as const,
    readinessStatusCarriedOver: 'INDETERMINATE' as const,
    bulkWaterLiters: 5000,
    bulkFoamLiters: 400,
    doubleCountingPrevented: 1,
  },
];

function safeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function OpsReportingPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorIdx, setActorIdx] = useState(1);
  const [periodFilter, setPeriodFilter] = useState<OpsReportPeriodType | 'all'>('all');
  const [notice, setNotice] = useState('');

  const actor = SIMULATED_ACTORS[actorIdx];
  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor]
  );

  const canViewRestricted = hasOpsReportingCapability(principal, 'ops.reporting.restricted_read');
  const canExport = hasOpsReportingCapability(principal, 'ops.reporting.export');
  const canApprove = hasOpsReportingCapability(principal, 'ops.reporting.report_approve');
  const canAcceptHandover = hasOpsReportingCapability(principal, 'ops.reporting.handover_accept');

  const visibleLogs = SAMPLE_LOGBOOK.filter(
    (l) =>
      actor.airportScope.includes(l.airportCode) &&
      (l.confidentialityLevel !== 'L3_RESTRICTED' || canViewRestricted)
  );
  const visibleDevs = SAMPLE_DEVIATIONS.filter((d) => actor.airportScope.includes(d.airportCode));
  const visibleHandovers = SAMPLE_HANDOVERS.filter((h) => actor.airportScope.includes(h.airportCode));
  const visibleReports = SAMPLE_REPORTS.filter(
    (r) =>
      actor.airportScope.includes(r.airportCode) &&
      (periodFilter === 'all' || r.reportPeriodType === periodFilter)
  );

  function handleExportCsv() {
    if (!canExport) {
      setNotice('Akses ekspor CSV ditolak untuk peran aktif.');
      return;
    }
    const header = 'type,code,periodOrDate,airport,status,readiness,summary';
    const rows = [
      ...visibleReports.map((r) =>
        ['REPORT', r.reportCode, r.periodKey, r.airportCode, r.approvalStatus, r.readinessStatusCarriedOver, r.title]
          .map(safeCsvCell)
          .join(',')
      ),
      ...visibleLogs.map((l) =>
        ['LOGBOOK', l.entryCode, `${l.logDate} ${l.logTime}`, l.airportCode, l.category, 'N/A', l.summary]
          .map(safeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`${header}\n${rows.join('\n')}\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'arff-ops-reporting-synthetic.csv';
    link.click();
    URL.revokeObjectURL(url);
    setNotice('CSV sintetis aman (formula-injection neutralized) berhasil dibuat.');
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950">
        {OPS_REPORTING_SYNTHETIC_BANNER}
      </div>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              ARFF CORE · STAGE 04 · CR-OPS-001 · INCREMENT 07
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Operational Activity &amp; Daily Reporting
            </h1>
            <p className="mt-1 text-sm text-slate-600">{OPS_REPORTING_NON_OVERRIDE_DISCLAIMER}</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center print:hidden">
            <select
              aria-label="Simulasi Aktor"
              value={actorIdx}
              onChange={(e) => {
                setActorIdx(Number(e.target.value));
                setNotice('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {SIMULATED_ACTORS.map((a, idx) => (
                <option key={a.uid} value={idx}>
                  {a.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cetak Laporan
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-lg border border-indigo-700 bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              Ekspor CSV Aman
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 print:hidden">
          {(
            [
              ['dashboard', 'Dashboard'],
              ['logbook', 'Logbook & Deviasi'],
              ['handover', 'Handover Shift'],
              ['reports', 'Laporan Periode'],
              ['governance', 'Tata Kelola'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                activeTab === id
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {notice && (
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700">
            {notice}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-300 bg-slate-100 p-5 text-slate-800">
              <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
                Status Kesiapan Diwariskan Read-Only dari Increment 06
              </p>
              <h2 className="mt-1 text-2xl font-bold">INDETERMINATE</h2>
              <p className="mt-1 font-mono text-xs">
                PENDING_REGULATORY_BASELINE · Pelaporan tidak pernah mengubah status ini menjadi READY.
              </p>
            </section>

            <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Entri Logbook Terlihat</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{visibleLogs.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Deviasi Terbuka</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{visibleDevs.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Handover Menunggu</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{visibleHandovers.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Laporan Disahkan (Immutable)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{visibleReports.length}</p>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'logbook' && (
          <div className="space-y-6">
            <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Daily Operational Logbook</h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Kerahasiaan</th>
                    <th className="px-4 py-3">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        Tidak ada entri logbook dalam cakupan bandara aktor.
                      </td>
                    </tr>
                  ) : (
                    visibleLogs.map((l) => (
                      <tr key={l.entryId}>
                        <td className="px-4 py-3 font-mono font-medium">{l.entryCode}</td>
                        <td className="px-4 py-3 font-mono text-xs">{l.logDate} {l.logTime}</td>
                        <td className="px-4 py-3 text-xs">{OPS_LOGBOOK_CATEGORY_LABELS[l.category]}</td>
                        <td className="px-4 py-3 font-mono text-xs">{l.confidentialityLevel}</td>
                        <td className="px-4 py-3">{l.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">Operational Deviation Register</h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Sumber Kanonis</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ringkasan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleDevs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                        Tidak ada deviasi dalam cakupan bandara aktor.
                      </td>
                    </tr>
                  ) : (
                    visibleDevs.map((d) => (
                      <tr key={d.deviationId}>
                        <td className="px-4 py-3 font-mono font-medium">{d.deviationCode}</td>
                        <td className="px-4 py-3 font-mono text-xs">{d.linkedSource}</td>
                        <td className="px-4 py-3 text-xs">{OPS_DEVIATION_STATUS_LABELS[d.status]}</td>
                        <td className="px-4 py-3">{d.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {activeTab === 'handover' && (
          <div className="space-y-4">
            {visibleHandovers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                Tidak ada serah terima shift dalam cakupan bandara aktor.
              </div>
            ) : (
              visibleHandovers.map((h) => {
                const blockedSod = h.handedOverByUid === actor.uid;
                return (
                  <section key={h.handoverId} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-mono text-xs text-slate-500">
                          {h.handoverCode} · {h.outgoingShiftCode} → {h.incomingShiftCode}
                        </p>
                        <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                          {OPS_HANDOVER_STATUS_LABELS[h.status]}
                        </h3>
                      </div>
                      <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {h.inheritedReadinessStatus}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{h.outgoingSummary}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      SoD Check: {!canAcceptHandover
                        ? 'Peran aktif tidak memiliki izin handover_accept.'
                        : blockedSod
                          ? 'Diblokir — penyerah shift tidak dapat menerima serah terima sendiri.'
                          : 'Aktor independen diizinkan menerima serah terima.'}
                    </p>
                  </section>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="flex gap-2 print:hidden">
              {(['all', 'daily', 'monthly', 'annual'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriodFilter(p)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    periodFilter === p
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {p === 'all' ? 'Semua Periode' : OPS_REPORT_PERIOD_LABELS[p]}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Judul &amp; Jenis</th>
                    <th className="px-4 py-3">Periode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Readiness (Locked)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleReports.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        Belum ada laporan untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    visibleReports.map((r) => (
                      <tr key={r.recordId}>
                        <td className="px-4 py-3 font-mono font-medium">{r.reportCode} (v{r.version})</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{r.title}</p>
                          <p className="text-xs text-slate-500">{OPS_REPORT_KIND_LABELS[r.reportKind]}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{r.periodKey}</td>
                        <td className="px-4 py-3 text-xs">{OPS_REPORT_APPROVAL_LABELS[r.approvalStatus]}</td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                          {r.readinessStatusCarriedOver}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Izin Pengesahan Laporan: <span className="font-mono">{String(canApprove)}</span> · Koreksi laporan yang sudah disahkan wajib melalui revisi versi baru (v+1).
            </p>
          </div>
        )}

        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Batas Anti-Duplikasi (Read-Only)</h3>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                {OPS_REPORTING_EXCLUDED_EXISTING_MODULES.map((m) => (
                  <li key={m} className="font-mono">• {m}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Port Eksternal Pasif</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                {OPS_REPORTING_PASSIVE_PORTS.map((p) => (
                  <li key={p.portName} className="border-b border-slate-100 pb-2 last:border-0">
                    <p className="font-mono font-semibold text-slate-800">{p.portName}</p>
                    <p>{p.status} · networkCallsAllowed={String(p.networkCallsAllowed)}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
