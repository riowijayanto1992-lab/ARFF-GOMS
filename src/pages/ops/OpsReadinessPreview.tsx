/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Isolated Responsive Preview — ARFF Category & Operational Readiness (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated CGK standards
 * - Runs browser-safe deterministic evaluateDeterministicReadiness() live
 * - Default mode is REGULATORY_FAIL_CLOSED → always INDETERMINATE — PENDING_REGULATORY_BASELINE
 * - Synthetic statuses never declare official readiness or alter airport category automatically
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Intentionally NOT mounted on src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  EMPTY_CATEGORY_THRESHOLDS,
  OPS_BASELINE_STATE_LABELS,
  OPS_CATEGORY_APPROVAL_LABELS,
  OPS_READINESS_EXCLUDED_EXISTING_MODULES,
  OPS_READINESS_NO_AUTOMATION_NOTE,
  OPS_READINESS_PASSIVE_PORTS,
  OPS_READINESS_REGULATORY_DISCLAIMER,
  OPS_READINESS_STATUS_LABELS,
  OPS_READINESS_SYNTHETIC_BANNER,
  evaluateDeterministicReadiness,
  hasOpsReadinessCapability,
  type OpsOperationalReadinessStatus,
  type OpsReadinessAssessmentMode,
} from '../../../shared/opsReadiness.ts';

type PreviewTab = 'dashboard' | 'pillars' | 'gaps' | 'references' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'usr_synth_maker', label: 'Supervisor (Maker · CGK)', role: 'arff_supervisor', airportScope: ['CGK'] },
  { uid: 'usr_synth_checker', label: 'Department Head (Checker · CGK)', role: 'department_head', airportScope: ['CGK'] },
  { uid: 'usr_synth_safety', label: 'Safety/Risk Officer (Review · CGK)', role: 'safety_risk_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_officer', label: 'Operational Officer (CGK)', role: 'operational_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_auditor', label: 'Auditor (Read-Only · CGK)', role: 'auditor', airportScope: ['CGK'] },
  { uid: 'usr_synth_sub', label: 'Supervisor (SUB Scope Only)', role: 'arff_supervisor', airportScope: ['SUB'] },
];

const REFERENCE_DATE = '2026-12-30';

// Synthetic read-only mirrors matching Inc. 01–05 seeded records (zero CGK real data)
const SAMPLE_PERSONNEL = [
  { recordId: 'per_01', employeeCode: 'SYN-PER-001', approvalStatus: 'approved' as const, availabilityStatus: 'on_duty' as const },
  { recordId: 'per_02', employeeCode: 'SYN-PER-002', approvalStatus: 'approved' as const, availabilityStatus: 'available' as const },
  { recordId: 'per_03', employeeCode: 'SYN-PER-003', approvalStatus: 'approved' as const, availabilityStatus: 'leave_placeholder' as const },
  { recordId: 'per_04', employeeCode: 'SYN-PER-004', approvalStatus: 'approved' as const, availabilityStatus: 'available' as const },
];
const SAMPLE_LICENSES = [
  { personnelId: 'per_01', validityStatus: 'valid' as const },
  { personnelId: 'per_02', validityStatus: 'STATUS_UNAVAILABLE' as const },
  { personnelId: 'per_03', validityStatus: 'valid' as const },
  { personnelId: 'per_04', validityStatus: 'expired' as const },
];
const SAMPLE_VEHICLES = [
  { recordId: 'veh_synth_01', callSign: 'SYN-FLT-01', approvalStatus: 'approved' as const, operationalStatus: 'serviceable' as const },
  { recordId: 'veh_synth_02', callSign: 'SYN-FLT-02', approvalStatus: 'approved' as const, operationalStatus: 'unserviceable' as const },
];
const SAMPLE_EQUIPMENT = [
  {
    recordId: 'eqp_synth_01',
    assetTag: 'EQP-SYN-SCBA-01',
    approvalStatus: 'approved' as const,
    serviceabilityStatus: 'serviceable' as const,
    inspectionDueDate: '2027-06-01',
    calibrationDueDate: null,
    hydrostaticTestDueDate: '2028-01-01',
  },
  {
    recordId: 'eqp_synth_03',
    assetTag: 'EQP-SYN-RSC-01',
    approvalStatus: 'approved' as const,
    serviceabilityStatus: 'quarantined' as const,
    inspectionDueDate: '2026-10-01',
    calibrationDueDate: null,
    hydrostaticTestDueDate: null,
  },
];
const SAMPLE_BATCHES = [
  {
    batchId: 'bth_water',
    batchCode: 'BTH-SYN-WTR-01',
    agentCategory: 'water' as const,
    stockLocationClass: 'bulk_reserve_storage' as const,
    batchStatus: 'active' as const,
    expiryDate: null,
    quantityOnHand: 5000,
    qualityTestStatus: 'passed_placeholder' as const,
  },
  {
    batchId: 'bth_foam_ok',
    batchCode: 'BTH-SYN-FOM-01',
    agentCategory: 'principal_foam' as const,
    stockLocationClass: 'bulk_reserve_storage' as const,
    batchStatus: 'active' as const,
    expiryDate: '2027-12-01',
    quantityOnHand: 400,
    qualityTestStatus: 'passed_placeholder' as const,
  },
  {
    batchId: 'bth_foam_exp',
    batchCode: 'BTH-SYN-FOM-EXP',
    agentCategory: 'principal_foam' as const,
    stockLocationClass: 'bulk_reserve_storage' as const,
    batchStatus: 'expired' as const,
    expiryDate: '2026-01-15',
    quantityOnHand: 300,
    qualityTestStatus: 'passed_placeholder' as const,
  },
  {
    batchId: 'bth_mirror',
    batchCode: 'BTH-MIRROR-FLT01',
    agentCategory: 'water' as const,
    stockLocationClass: 'on_vehicle_mirror_readonly' as const,
    batchStatus: 'active' as const,
    expiryDate: null,
    quantityOnHand: 1000,
    qualityTestStatus: 'passed_placeholder' as const,
  },
];
const SAMPLE_UNIFIED = [
  { assetKind: 'vehicle' as const, assetRecordId: 'veh_synth_01', assetLabel: 'SYN-FLT-01', unifiedState: 'serviceable' as const, readyForOperationalDeployment: true },
  { assetKind: 'vehicle' as const, assetRecordId: 'veh_synth_02', assetLabel: 'SYN-FLT-02', unifiedState: 'held_pending_rts' as const, readyForOperationalDeployment: false },
  { assetKind: 'equipment' as const, assetRecordId: 'eqp_synth_01', assetLabel: 'EQP-SYN-SCBA-01', unifiedState: 'serviceable' as const, readyForOperationalDeployment: true },
  { assetKind: 'equipment' as const, assetRecordId: 'eqp_synth_03', assetLabel: 'EQP-SYN-RSC-01', unifiedState: 'quarantined_blocked' as const, readyForOperationalDeployment: false },
];
const SAMPLE_DEFECTS = [
  { sourceModule: 'INC03_FLEET' as const, sourceDefectId: 'def_synth_01', severity: 'critical' as const, sourceStatus: 'open' as const, quarantineOrCategoryTrigger: true },
  { sourceModule: 'INC04_EQUIPMENT' as const, sourceDefectId: 'edf_synth_01', severity: 'critical' as const, sourceStatus: 'open' as const, quarantineOrCategoryTrigger: true },
];
const SAMPLE_RTS = [{ rtsId: 'rts_synth_01', decision: 'pending_independent_review' as const }];

const CATEGORY_REFS = [
  {
    recordId: 'cat_synth_pending_01',
    categoryRefCode: 'REF-ARFF-CAT-PENDING',
    title: 'Referensi Kategori PKP-PK (Menunggu Baseline Regulasi)',
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    approvalStatus: 'approved' as const,
    version: 1,
    verificationState: 'PENDING_REGULATORY_BASELINE' as const,
    sourceDocumentRef: null,
    verifiedClauseRef: null,
  },
  {
    recordId: 'cat_synth_l3_01',
    categoryRefCode: 'REF-ARFF-L3-CONTINGENCY',
    title: 'Draf Referensi Remisi Terbatas (L3 Sintetis)',
    confidentialityLevel: 'L3_RESTRICTED',
    airportCode: 'CGK',
    approvalStatus: 'draft' as const,
    version: 1,
    verificationState: 'PENDING_REGULATORY_BASELINE' as const,
    sourceDocumentRef: null,
    verifiedClauseRef: null,
  },
];

function statusStyle(status: OpsOperationalReadinessStatus): string {
  switch (status) {
    case 'READY':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'DEGRADED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'NOT_READY':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

export function OpsReadinessPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorIdx, setActorIdx] = useState(1);
  const [mode, setMode] = useState<OpsReadinessAssessmentMode>('REGULATORY_FAIL_CLOSED');
  const [simMinPersonnel, setSimMinPersonnel] = useState(2);
  const [simMinVehicles, setSimMinVehicles] = useState(1);
  const [simMinWater, setSimMinWater] = useState(4000);
  const [simMaxCriticalDefects, setSimMaxCriticalDefects] = useState(0);

  const actor = SIMULATED_ACTORS[actorIdx];
  const principal = useMemo(
    () => ({
      role: actor.role,
      permissions: getRolePermissions(actor.role),
    }),
    [actor]
  );

  const inCgkScope = actor.airportScope.includes('CGK');
  const canViewRestricted = hasOpsReadinessCapability(principal, 'ops.readiness.restricted_read');
  const canAssess = hasOpsReadinessCapability(principal, 'ops.readiness.assess');
  const canApprove = hasOpsReadinessCapability(principal, 'ops.readiness.category_approve');

  const evaluation = useMemo(
    () =>
      evaluateDeterministicReadiness({
        referenceDate: REFERENCE_DATE,
        assessmentMode: mode,
        categoryRef:
          mode === 'REGULATORY_FAIL_CLOSED'
            ? {
                recordId: 'cat_synth_pending_01',
                categoryRefCode: 'REF-ARFF-CAT-PENDING',
                version: 1,
                approvalStatus: 'approved',
                verificationState: 'PENDING_REGULATORY_BASELINE',
                sourceDocumentRef: null,
                verifiedClauseRef: null,
                thresholds: EMPTY_CATEGORY_THRESHOLDS,
              }
            : {
                recordId: 'cat_synth_sandbox',
                categoryRefCode: 'SANDBOX-SYN-ONLY',
                version: 1,
                approvalStatus: 'draft',
                verificationState: 'SYNTHETIC_SCENARIO_ONLY',
                sourceDocumentRef: null,
                verifiedClauseRef: null,
                thresholds: {
                  minEligiblePersonnel: simMinPersonnel,
                  minReadyVehicles: simMinVehicles,
                  minReadyEquipment: 1,
                  minBulkWaterLiters: simMinWater,
                  minBulkFoamLiters: 400,
                  minBulkDryChemicalKg: 0,
                  maxOpenCriticalDefects: simMaxCriticalDefects,
                  maxFailedFunctionalTests: 0,
                },
              },
        personnelProfiles: inCgkScope ? SAMPLE_PERSONNEL : [],
        licenseSummaries: inCgkScope ? SAMPLE_LICENSES : [],
        vehicles: inCgkScope ? SAMPLE_VEHICLES : [],
        equipment: inCgkScope ? SAMPLE_EQUIPMENT : [],
        agentBatches: inCgkScope ? SAMPLE_BATCHES : [],
        unifiedAssetStatuses: inCgkScope ? SAMPLE_UNIFIED : [],
        federatedDefects: inCgkScope ? SAMPLE_DEFECTS : [],
        inspections: [],
        functionalTests: [],
        rtsVerifications: inCgkScope ? SAMPLE_RTS : [],
      }),
    [inCgkScope, mode, simMaxCriticalDefects, simMinPersonnel, simMinVehicles, simMinWater]
  );

  const visibleRefs = CATEGORY_REFS.filter(
    (r) =>
      actor.airportScope.includes(r.airportCode) &&
      (r.confidentialityLevel !== 'L3_RESTRICTED' || canViewRestricted)
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950">
        {OPS_READINESS_SYNTHETIC_BANNER}
      </div>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              ARFF CORE · STAGE 04 · CR-OPS-001 · INCREMENT 06
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              ARFF Category &amp; Operational Readiness
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {OPS_READINESS_NO_AUTOMATION_NOTE}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="text-xs font-medium text-slate-600" htmlFor="actor-select">
              Simulasi Aktor
            </label>
            <select
              id="actor-select"
              value={actorIdx}
              onChange={(e) => setActorIdx(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {SIMULATED_ACTORS.map((a, idx) => (
                <option key={a.uid} value={idx}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {(
            [
              ['dashboard', 'Dashboard'],
              ['pillars', 'Readiness 5 Pilar'],
              ['gaps', 'Gap & Degradasi'],
              ['references', 'Referensi Kategori'],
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
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Mode Evaluasi Deterministik
            </p>
            <p className="mt-1 text-sm text-slate-700">
              Default wajib <span className="font-mono">REGULATORY_FAIL_CLOSED</span> (menghasilkan{' '}
              <span className="font-mono font-semibold">INDETERMINATE</span> tanpa baseline regulasi terverifikasi).
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('REGULATORY_FAIL_CLOSED')}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                mode === 'REGULATORY_FAIL_CLOSED'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              Regulatory (Fail-Closed)
            </button>
            <button
              type="button"
              onClick={() => setMode('SYNTHETIC_SCENARIO_ONLY')}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                mode === 'SYNTHETIC_SCENARIO_ONLY'
                  ? 'border-indigo-700 bg-indigo-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              Simulasi Skenario Sintetis
            </button>
          </div>
        </section>

        {mode === 'SYNTHETIC_SCENARIO_ONLY' && (
          <section className="grid grid-cols-1 gap-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 sm:grid-cols-4">
            <label className="block text-xs font-medium text-slate-700">
              Min Personel (Simulasi)
              <input
                type="number"
                min={0}
                value={simMinPersonnel}
                onChange={(e) => setSimMinPersonnel(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Min Armada Laik (Simulasi)
              <input
                type="number"
                min={0}
                value={simMinVehicles}
                onChange={(e) => setSimMinVehicles(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Min Bulk Air L (Simulasi)
              <input
                type="number"
                min={0}
                step={500}
                value={simMinWater}
                onChange={(e) => setSimMinWater(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Maks Defek Kritis (Simulasi)
              <input
                type="number"
                min={0}
                value={simMaxCriticalDefects}
                onChange={(e) => setSimMaxCriticalDefects(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm"
              />
            </label>
          </section>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <section className={`rounded-xl border p-5 ${statusStyle(evaluation.overallStatus)}`}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider opacity-80">
                    Status Evaluasi Keseluruhan · {evaluation.declarationStatus}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold">
                    {OPS_READINESS_STATUS_LABELS[evaluation.overallStatus]}
                  </h2>
                </div>
                <span className="font-mono text-xs font-semibold">
                  {evaluation.overallReasonCode}
                </span>
              </div>
              <p className="mt-2 text-sm">{evaluation.overallSummary}</p>
            </section>

            <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Mirror Armada Dikecualikan</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {evaluation.doubleCountingPreventedCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">Anti double-counting</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Personel Dikecualikan</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {evaluation.ineligiblePersonnelCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {evaluation.unverifiedLicenseCount} lisensi belum terverifikasi
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Armada / Alat Dikecualikan</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {evaluation.excludedVehiclesCount + evaluation.excludedEquipmentCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">OOS, karantina, pending RTS</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Batch Agen Dikecualikan</p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {evaluation.excludedAgentBatchesCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">Kedaluwarsa / mirror / gagal uji</p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Peringatan Regulasi &amp; Non-Otomasi
              </h3>
              <p className="mt-2 text-sm text-slate-600">{OPS_READINESS_REGULATORY_DISCLAIMER}</p>
            </section>
          </div>
        )}

        {activeTab === 'pillars' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {evaluation.pillars.map((p) => (
              <div key={p.pillar} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono uppercase text-slate-500">{p.reasonCode}</p>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{p.label}</h3>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold ${statusStyle(
                      p.status
                    )}`}
                  >
                    {p.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{p.summary}</p>
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {p.traces.map((t) => (
                    <p key={t.entityType} className="font-mono">
                      {t.sourceModule}: dihitung={t.countedIds.length}, dikecualikan={t.excludedIds.length}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'gaps' && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Indikator</th>
                  <th className="px-4 py-3">Tersedia</th>
                  <th className="px-4 py-3">Ambang</th>
                  <th className="px-4 py-3">Gap</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Jejak Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evaluation.gaps.map((g) => (
                  <tr key={g.gapId}>
                    <td className="px-4 py-3 font-medium text-slate-900">{g.metricLabel}</td>
                    <td className="px-4 py-3 font-mono">
                      {g.availableValue} {g.unit}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {g.requiredValue === null ? 'PENDING' : `${g.requiredValue} ${g.unit}`}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {g.gapValue === null ? '—' : g.gapValue}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold ${statusStyle(
                          g.status
                        )}`}
                      >
                        {g.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {g.sourceTraceSummary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'references' && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Judul</th>
                    <th className="px-4 py-3">Kerahasiaan</th>
                    <th className="px-4 py-3">Verifikasi</th>
                    <th className="px-4 py-3">Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRefs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        Tidak ada referensi kategori dalam cakupan bandara aktor.
                      </td>
                    </tr>
                  ) : (
                    visibleRefs.map((r) => (
                      <tr key={r.recordId}>
                        <td className="px-4 py-3 font-mono font-medium">{r.categoryRefCode}</td>
                        <td className="px-4 py-3">{r.title}</td>
                        <td className="px-4 py-3 font-mono text-xs">{r.confidentialityLevel}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {OPS_BASELINE_STATE_LABELS[r.verificationState]}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {OPS_CATEGORY_APPROVAL_LABELS[r.approvalStatus]} (v{r.version})
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">
              Izin aktor aktif — Assess: <span className="font-mono">{String(canAssess)}</span> · Approve/Review:{' '}
              <span className="font-mono">{String(canApprove)}</span> · Restricted L3/L4:{' '}
              <span className="font-mono">{String(canViewRestricted)}</span>
            </p>
          </div>
        )}

        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Batas Anti-Duplikasi (Read-Only Inc. 01–05)
              </h3>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                {OPS_READINESS_EXCLUDED_EXISTING_MODULES.map((m) => (
                  <li key={m} className="font-mono">
                    • {m}
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Port Eksternal Pasif</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                {OPS_READINESS_PASSIVE_PORTS.map((p) => (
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
