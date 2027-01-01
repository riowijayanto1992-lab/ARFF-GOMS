/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Isolated Responsive Preview — Resource & Budget Planning (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated CGK prices or budgets
 * - Uses non-monetary `SYNTH_UNIT` placeholders only
 * - Strictly separates estimate_draft, proposed, approved_rka, and realized_synthetic
 * - Shows INDETERMINATE status without verified baseline
 * - Safe formula-neutralized CSV export · Zero inline styles · Zero dangerouslySetInnerHTML
 * - Intentionally NOT mounted on src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  OPS_BUDGET_APPROVAL_LABELS,
  OPS_BUDGET_CATEGORY_LABELS,
  OPS_BUDGET_DISCLAIMER,
  OPS_BUDGET_EXCLUDED_EXISTING_MODULES,
  OPS_BUDGET_PASSIVE_PORTS,
  OPS_BUDGET_PRIORITY_LABELS,
  OPS_BUDGET_SYNTHETIC_BANNER,
  OPS_BUDGET_UNIT_LABEL,
  OPS_FINANCIAL_STAGE_LABELS,
  OPS_REALIZATION_STATUS_LABELS,
  hasOpsBudgetCapability,
  type OpsBudgetClass,
  type OpsBudgetPlanCategory,
  type OpsBudgetPriorityTier,
  type OpsFinancialStage,
} from '../../../shared/opsBudget.ts';

type PreviewTab = 'dashboard' | 'priorities' | 'capex_opex' | 'realization' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'usr_synth_planner', label: 'Planning & Budget Officer (Maker · CGK)', role: 'planning_budget_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_depthead', label: 'Department Head (Checker · CGK)', role: 'department_head', airportScope: ['CGK'] },
  { uid: 'usr_synth_safety', label: 'Safety/Risk Officer (Verifier · CGK)', role: 'safety_risk_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_sup', label: 'ARFF Supervisor (Read-Only · CGK)', role: 'arff_supervisor', airportScope: ['CGK'] },
  { uid: 'usr_synth_auditor', label: 'Auditor (Read-Only · CGK)', role: 'auditor', airportScope: ['CGK'] },
  { uid: 'usr_synth_sub', label: 'Planner (SUB Scope Only)', role: 'planning_budget_officer', airportScope: ['SUB'] },
];

interface SamplePlan {
  recordId: string;
  planCode: string;
  fiscalYear: string;
  airportCode: string;
  confidentialityLevel: 'L2_INTERNAL' | 'L3_RESTRICTED';
  title: string;
  budgetClass: OpsBudgetClass;
  planCategory: OpsBudgetPlanCategory;
  financialStage: Exclude<OpsFinancialStage, 'realized_synthetic'>;
  approvalStatus: 'draft' | 'in_review' | 'approved';
  priorityTier: OpsBudgetPriorityTier;
  priorityScore: number;
  estimatedUnits: number;
  proposedUnits: number | null;
  approvedRkaUnits: number | null;
  sourceModule: string;
  sourceRecordId: string;
}

const SAMPLE_PLANS: readonly SamplePlan[] = [
  {
    recordId: 'bgt_synth_maint_01',
    planCode: 'BGT-SYN-2027-001',
    fiscalYear: '2027',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    title: 'Placeholder Anggaran Pemeliharaan Korektif (WO Sintetis)',
    budgetClass: 'OPEX',
    planCategory: 'maintenance_budget',
    financialStage: 'approved_rka',
    approvalStatus: 'approved',
    priorityTier: 'P1_CRITICAL_SAFETY',
    priorityScore: 90,
    estimatedUnits: 100,
    proposedUnits: 100,
    approvedRkaUnits: 100,
    sourceModule: 'INC05_MAINTENANCE',
    sourceRecordId: 'wo_synth_01',
  },
  {
    recordId: 'bgt_synth_veh_01',
    planCode: 'BGT-SYN-2027-002',
    fiscalYear: '2027',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    title: 'Placeholder Usulan Penggantian Armada (CAPEX Sintetis)',
    budgetClass: 'CAPEX',
    planCategory: 'vehicle_replacement',
    financialStage: 'proposed',
    approvalStatus: 'in_review',
    priorityTier: 'P1_CRITICAL_SAFETY',
    priorityScore: 90,
    estimatedUnits: 500,
    proposedUnits: 500,
    approvedRkaUnits: null,
    sourceModule: 'INC03_FLEET',
    sourceRecordId: 'veh_synth_02',
  },
  {
    recordId: 'bgt_synth_agt_01',
    planCode: 'BGT-SYN-2027-003',
    fiscalYear: '2027',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    title: 'Placeholder Kebutuhan Bahan Pemadam (OPEX Sintetis)',
    budgetClass: 'OPEX',
    planCategory: 'extinguishing_agent',
    financialStage: 'estimate_draft',
    approvalStatus: 'draft',
    priorityTier: 'P2_COMPLIANCE_GAP',
    priorityScore: 75,
    estimatedUnits: 80,
    proposedUnits: null,
    approvedRkaUnits: null,
    sourceModule: 'INC04_EQUIPMENT_AGENT',
    sourceRecordId: 'batch_synth_foam_exp',
  },
  {
    recordId: 'bgt_synth_per_01',
    planCode: 'BGT-SYN-2027-004',
    fiscalYear: '2027',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    title: 'Placeholder Perencanaan Kebutuhan Personel Tahunan',
    budgetClass: 'OPEX',
    planCategory: 'personnel_requirement',
    financialStage: 'estimate_draft',
    approvalStatus: 'draft',
    priorityTier: 'P2_COMPLIANCE_GAP',
    priorityScore: 75,
    estimatedUnits: 0,
    proposedUnits: null,
    approvedRkaUnits: null,
    sourceModule: 'INC02_PERSONNEL',
    sourceRecordId: 'per_group_synth_cgk',
  },
  {
    recordId: 'bgt_synth_eqp_l3',
    planCode: 'BGT-SYN-2027-L3',
    fiscalYear: '2027',
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    title: 'Placeholder Penggantian Peralatan Khusus (Terbatas L3)',
    budgetClass: 'CAPEX',
    planCategory: 'equipment_replacement',
    financialStage: 'estimate_draft',
    approvalStatus: 'draft',
    priorityTier: 'P3_LIFECYCLE_REPLACEMENT',
    priorityScore: 55,
    estimatedUnits: 60,
    proposedUnits: null,
    approvedRkaUnits: null,
    sourceModule: 'INC04_EQUIPMENT_AGENT',
    sourceRecordId: 'eqp_synth_01',
  },
];

const SAMPLE_REALIZATIONS = [
  {
    realizationId: 'rlz_synth_01',
    realizationCode: 'RLZ-SYN-2027-001',
    planCode: 'BGT-SYN-2027-001',
    airportCode: 'CGK',
    budgetClass: 'OPEX' as const,
    realizedUnits: 40,
    recordedDate: '2026-12-30',
    verificationStatus: 'verified' as const,
    note: 'Simulasi realisasi sintetis (bukan transaksi atau pengadaan aktual).',
  },
];

function safeCsvCell(value: string): string {
  const s = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function OpsBudgetPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [classFilter, setClassFilter] = useState<'ALL' | OpsBudgetClass>('ALL');
  const [notice, setNotice] = useState<string>('');

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const canRead = hasOpsBudgetCapability(principal, 'ops.budget.read');
  const canRestricted = hasOpsBudgetCapability(principal, 'ops.budget.restricted_read');
  const canManage = hasOpsBudgetCapability(principal, 'ops.budget.plan_manage');
  const canApprove = hasOpsBudgetCapability(principal, 'ops.budget.plan_approve');
  const canVerifyRlz = hasOpsBudgetCapability(principal, 'ops.budget.realization_verify');
  const canExport = hasOpsBudgetCapability(principal, 'ops.budget.export');

  const visiblePlans = useMemo(
    () =>
      SAMPLE_PLANS.filter((p) => actor.airportScope.includes(p.airportCode))
        .filter((p) => (p.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true))
        .filter((p) => (classFilter === 'ALL' ? true : p.budgetClass === classFilter))
        .sort((a, b) => b.priorityScore - a.priorityScore),
    [actor.airportScope, canRestricted, classFilter]
  );

  const visibleRealizations = useMemo(
    () => SAMPLE_REALIZATIONS.filter((r) => actor.airportScope.includes(r.airportCode)),
    [actor.airportScope]
  );

  const stageTotals = useMemo(() => {
    const estimate = visiblePlans
      .filter((p) => p.financialStage === 'estimate_draft')
      .reduce((s, p) => s + p.estimatedUnits, 0);
    const proposed = visiblePlans
      .filter((p) => p.financialStage === 'proposed')
      .reduce((s, p) => s + (p.proposedUnits ?? 0), 0);
    const approvedRka = visiblePlans
      .filter((p) => p.financialStage === 'approved_rka')
      .reduce((s, p) => s + (p.approvedRkaUnits ?? 0), 0);
    const realized = visibleRealizations
      .filter((r) => r.verificationStatus === 'verified')
      .reduce((s, r) => s + r.realizedUnits, 0);
    const variance = approvedRka - realized;
    const ratePct = approvedRka > 0 ? Math.round((realized / approvedRka) * 10000) / 100 : null;
    return { estimate, proposed, approvedRka, realized, variance, ratePct };
  }, [visiblePlans, visibleRealizations]);

  const handleExportCsv = () => {
    if (!canExport) return;
    const header = ['PLAN_CODE', 'CLASS', 'CATEGORY', 'STAGE', 'PRIORITY', 'UNIT', 'VALUE', 'SOURCE'].join(',');
    const rows = visiblePlans.map((p) =>
      [
        p.planCode,
        p.budgetClass,
        p.planCategory,
        p.financialStage,
        `${p.priorityTier} (${p.priorityScore})`,
        OPS_BUDGET_UNIT_LABEL,
        String(p.approvedRkaUnits ?? p.proposedUnits ?? p.estimatedUnits),
        `${p.sourceModule}:${p.sourceRecordId}`,
      ]
        .map(safeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arff-ops-budget-synthetic-preview.csv';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('CSV aman (formula-neutralized, non-moneter SYNTH_UNIT) berhasil diunduh.');
  };

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'priorities', label: 'Rencana & Prioritas' },
    { id: 'capex_opex', label: 'CAPEX / OPEX' },
    { id: 'realization', label: 'RKA vs Realisasi' },
    { id: 'governance', label: 'Tata Kelola' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Synthetic Safety Banner */}
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold tracking-wide text-amber-900">
        {OPS_BUDGET_SYNTHETIC_BANNER}
      </div>

      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-[#0B3D91]">
              ARFF CORE · CR-OPS-001 · Increment 08
            </p>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Resource &amp; Budget Planning
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">{OPS_BUDGET_DISCLAIMER}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="actor-select" className="text-xs font-medium text-slate-600">
              Simulasi Peran:
            </label>
            <select
              id="actor-select"
              value={actorUid}
              onChange={(e) => {
                setActorUid(e.target.value);
                setNotice('');
              }}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#0B3D91] focus:outline-none"
            >
              {SIMULATED_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!canExport}
              className="rounded-md border border-[#0B3D91] bg-[#0B3D91] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#082D6B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Ekspor CSV Aman
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Menu Increment 08">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0B3D91] text-[#0B3D91]'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {notice && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            {notice}
          </div>
        )}

        {!canRead ? (
          <section className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-900">
            Akses ditolak oleh RBAC layered untuk peran <strong>{actor.role}</strong>.
          </section>
        ) : visiblePlans.length === 0 ? (
          <section className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-700">
            Tidak ada rencana anggaran yang terlihat dalam cakupan bandara{' '}
            <span className="font-mono font-semibold">{actor.airportScope.join(', ')}</span> (fail-closed scope isolation).
          </section>
        ) : (
          <>
            {/* Stage Separation KPI Strip */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Status Kebutuhan
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-amber-700">INDETERMINATE</p>
                <p className="mt-1 text-[11px] text-slate-500">Menunggu baseline terverifikasi</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Estimasi Draf
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {stageTotals.estimate} <span className="text-xs font-medium text-slate-500">{OPS_BUDGET_UNIT_LABEL}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Terpisah dari usulan/RKA</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Usulan RKA
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-[#0B3D91]">
                  {stageTotals.proposed} <span className="text-xs font-medium text-slate-500">{OPS_BUDGET_UNIT_LABEL}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Menunggu pengesahan SoD</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  RKA Disetujui
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-emerald-700">
                  {stageTotals.approvedRka} <span className="text-xs font-medium text-slate-500">{OPS_BUDGET_UNIT_LABEL}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Immutable + SHA-256</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Realisasi Sintetis
                </p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {stageTotals.realized} <span className="text-xs font-medium text-slate-500">{OPS_BUDGET_UNIT_LABEL}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {stageTotals.ratePct !== null ? `${stageTotals.ratePct}% dari RKA (non-transaksi)` : 'N/A'}
                </p>
              </div>
            </section>

            {/* Tab Views */}
            {activeTab === 'dashboard' && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Pemisahan Tahap Anggaran (Anti-Konflasi)
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Estimasi, usulan, RKA disetujui, dan realisasi sintetis tidak pernah dijumlahkan ke dalam satu total tunggal.
                  </p>
                  <div className="mt-4 divide-y divide-slate-100 text-xs">
                    <div className="flex justify-between py-2">
                      <span>{OPS_FINANCIAL_STAGE_LABELS.estimate_draft}</span>
                      <span className="font-mono font-semibold">{stageTotals.estimate} {OPS_BUDGET_UNIT_LABEL}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span>{OPS_FINANCIAL_STAGE_LABELS.proposed}</span>
                      <span className="font-mono font-semibold">{stageTotals.proposed} {OPS_BUDGET_UNIT_LABEL}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span>{OPS_FINANCIAL_STAGE_LABELS.approved_rka}</span>
                      <span className="font-mono font-semibold text-emerald-700">{stageTotals.approvedRka} {OPS_BUDGET_UNIT_LABEL}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span>{OPS_FINANCIAL_STAGE_LABELS.realized_synthetic}</span>
                      <span className="font-mono font-semibold">{stageTotals.realized} {OPS_BUDGET_UNIT_LABEL}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Kontrol Peran &amp; Kerahasiaan Aktif
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Aktor saat ini: <strong>{actor.label}</strong> ({actor.role})
                  </p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded border border-slate-100 bg-slate-50 p-2.5">
                      <dt className="text-slate-500">Akses L3/L4</dt>
                      <dd className="mt-0.5 font-semibold">{canRestricted ? 'Diizinkan' : 'Dibatasi'}</dd>
                    </div>
                    <div className="rounded border border-slate-100 bg-slate-50 p-2.5">
                      <dt className="text-slate-500">Kelola Draf</dt>
                      <dd className="mt-0.5 font-semibold">{canManage ? 'Diizinkan' : 'Read-Only'}</dd>
                    </div>
                    <div className="rounded border border-slate-100 bg-slate-50 p-2.5">
                      <dt className="text-slate-500">Sahkan RKA (SoD)</dt>
                      <dd className="mt-0.5 font-semibold">{canApprove ? 'Diizinkan' : 'Dibatasi'}</dd>
                    </div>
                    <div className="rounded border border-slate-100 bg-slate-50 p-2.5">
                      <dt className="text-slate-500">Verifikasi Realisasi</dt>
                      <dd className="mt-0.5 font-semibold">{canVerifyRlz ? 'Diizinkan' : 'Dibatasi'}</dd>
                    </div>
                  </dl>
                </div>
              </section>
            )}

            {(activeTab === 'priorities' || activeTab === 'capex_opex') && (
              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
                  <h2 className="text-sm font-bold text-slate-900">
                    {activeTab === 'priorities' ? 'Antrean Prioritas & Traceability Inc. 01–07' : 'Rincian Klasifikasi CAPEX / OPEX'}
                  </h2>
                  <div className="flex items-center gap-2 text-xs">
                    <span>Filter:</span>
                    {(['ALL', 'CAPEX', 'OPEX'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setClassFilter(f)}
                        className={`rounded border px-2.5 py-1 font-semibold ${
                          classFilter === f
                            ? 'border-[#0B3D91] bg-[#0B3D91] text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {f === 'ALL' ? 'Semua' : f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Kode</th>
                        <th className="px-4 py-2.5">Judul &amp; Kategori</th>
                        <th className="px-4 py-2.5">Kelas</th>
                        <th className="px-4 py-2.5">Prioritas</th>
                        <th className="px-4 py-2.5">Tahap</th>
                        <th className="px-4 py-2.5">Nilai ({OPS_BUDGET_UNIT_LABEL})</th>
                        <th className="px-4 py-2.5">Sumber (Read-Only)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visiblePlans.map((p) => (
                        <tr key={p.recordId} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                            {p.planCode}
                            {p.confidentialityLevel === 'L3_RESTRICTED' && (
                              <span className="ml-1.5 rounded bg-red-100 px-1 py-0.5 text-[10px] font-bold text-red-800">
                                L3
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{p.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {OPS_BUDGET_CATEGORY_LABELS[p.planCategory]} · {OPS_BUDGET_APPROVAL_LABELS[p.approvalStatus]}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold">
                            {p.budgetClass}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="font-semibold">{OPS_BUDGET_PRIORITY_LABELS[p.priorityTier]}</span>
                            <span className="ml-1 font-mono text-slate-500">({p.priorityScore})</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {OPS_FINANCIAL_STAGE_LABELS[p.financialStage]}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold">
                            {p.approvedRkaUnits ?? p.proposedUnits ?? p.estimatedUnits}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">
                            {p.sourceModule} / {p.sourceRecordId}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'realization' && (
              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-5 py-3">
                  <h2 className="text-sm font-bold text-slate-900">
                    Monitoring RKA vs Realisasi Sintetis (Non-Transaksi)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Sisa RKA terverifikasi: <strong className="font-mono">{stageTotals.variance} {OPS_BUDGET_UNIT_LABEL}</strong> · Tingkat realisasi: <strong className="font-mono">{stageTotals.ratePct !== null ? `${stageTotals.ratePct}%` : 'N/A'}</strong>
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Kode Realisasi</th>
                        <th className="px-4 py-2.5">Rencana RKA</th>
                        <th className="px-4 py-2.5">Tanggal</th>
                        <th className="px-4 py-2.5">Kelas</th>
                        <th className="px-4 py-2.5">Realisasi ({OPS_BUDGET_UNIT_LABEL})</th>
                        <th className="px-4 py-2.5">Status Verifikasi</th>
                        <th className="px-4 py-2.5">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleRealizations.map((r) => (
                        <tr key={r.realizationId}>
                          <td className="px-4 py-3 font-mono font-semibold">{r.realizationCode}</td>
                          <td className="px-4 py-3 font-mono">{r.planCode}</td>
                          <td className="px-4 py-3 font-mono">{r.recordedDate}</td>
                          <td className="px-4 py-3 font-mono">{r.budgetClass}</td>
                          <td className="px-4 py-3 font-mono font-semibold">{r.realizedUnits}</td>
                          <td className="px-4 py-3">{OPS_REALIZATION_STATUS_LABELS[r.verificationStatus]}</td>
                          <td className="px-4 py-3 text-slate-600">{r.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'governance' && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Modul Existing &amp; Integrasi Read-Only (Anti-Duplikasi)
                  </h2>
                  <ul className="mt-3 space-y-2 text-xs text-slate-700">
                    {OPS_BUDGET_EXCLUDED_EXISTING_MODULES.map((m) => (
                      <li key={m} className="rounded border border-slate-100 bg-slate-50 px-3 py-1.5 font-mono text-[11px]">
                        {m}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Port Integrasi Eksternal Pasif (Tanpa Koneksi Jaringan)
                  </h2>
                  <div className="mt-3 space-y-2 text-xs">
                    {OPS_BUDGET_PASSIVE_PORTS.map((port) => (
                      <div key={port.portName} className="rounded border border-slate-200 p-3">
                        <p className="font-mono font-semibold text-slate-900">{port.portName}</p>
                        <p className="mt-0.5 text-slate-600">{port.targetSystem}</p>
                        <p className="mt-1 font-mono text-[10px] text-amber-800">
                          {port.status} · networkCallsAllowed: false
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
