import { useMemo, useState } from 'react';
import {
  AEP_INTEL_DISCLAIMER,
  AEP_INTEL_HONESTY_NOTICE,
  NO_DATA_LABEL,
  computeIntelligenceSnapshot,
  hasAepIntelCapability,
  isRestrictedIntelConfidentiality,
  type AepIntelDrilldownItem,
  type AepIntelMonthlyPoint,
  type AepIntelPeriodFilter,
  type AepIntelSourceBundle,
} from '../../../shared/aepIntelligence.ts';
import { buildSyntheticSeedCoordPayload, type AepCoordPlanRecord } from '../../../shared/aepCoordination.ts';
import { buildSyntheticSeedEvalPayload, type AepEvalRecord } from '../../../shared/aepEvaluation.ts';
import { buildSyntheticSeedAarPayload, type AepAarRecord } from '../../../shared/aepAar.ts';
import { buildSyntheticSeedCapaPayload, type AepCapaRecord } from '../../../shared/aepCapa.ts';
import { buildSyntheticSeedCompliancePayload, type AepCompRecord } from '../../../shared/aepCompliance.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../../../shared/types.ts';

type TabKey = 'overview' | 'planning' | 'readiness' | 'capa_comp' | 'trends';
type PeriodPreset = 'ALL' | '2026_Q4' | '2027_Q1' | 'EMPTY_WINDOW';

type PreviewActor = Pick<
  AuthenticatedPrincipal,
  'uid' | 'email' | 'displayName' | 'role' | 'permissions' | 'airportScope' | 'activeAirportCode'
> & { readonly label: string };

function makeActor(uid: string, displayName: string, role: RoleCode, label: string): PreviewActor {
  return {
    uid,
    email: `${uid}@synthetic.local`,
    displayName,
    role,
    permissions: getRolePermissions(role),
    airportScope: ['CGK'],
    activeAirportCode: 'CGK',
    label,
  };
}

const PREVIEW_ACTORS: readonly PreviewActor[] = [
  makeActor('u_head_01', 'Hendra Wijaya (Dept. Head)', 'department_head', 'Eksekutif / Akses Penuh'),
  makeActor('u_sro_01', 'Rina Hartati (SRO)', 'safety_risk_officer', 'Safety & Risk Officer'),
  makeActor('u_eval_01', 'Budi Santoso (Evaluator)', 'evaluator', 'Evaluator (Non-L3/L4)'),
  makeActor('u_aud_01', 'Sari Puspita (Auditor)', 'auditor', 'Auditor (Non-L3/L4)'),
  makeActor('u_ops_01', 'Dedi Pratama (Ops Officer)', 'operational_officer', 'Operational (Non-L3/L4)'),
];

const PERIOD_PRESETS: Record<PeriodPreset, AepIntelPeriodFilter> = {
  ALL: { fromDate: null, toDate: null, label: 'Seluruh Periode' },
  '2026_Q4': { fromDate: '2026-10-01', toDate: '2026-12-31', label: '2026 Q4' },
  '2027_Q1': { fromDate: '2027-01-01', toDate: '2027-03-31', label: '2027 Q1' },
  EMPTY_WINDOW: { fromDate: '2025-01-01', toDate: '2025-03-31', label: 'Periode Kosong (Uji NO DATA)' },
};

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildSyntheticPreviewBundle(): AepIntelSourceBundle {
  const coordSeed = buildSyntheticSeedCoordPayload();
  const evalSeed = buildSyntheticSeedEvalPayload();
  const aarSeed = buildSyntheticSeedAarPayload();
  const capaSeed = buildSyntheticSeedCapaPayload();
  const compSeed = buildSyntheticSeedCompliancePayload();

  const coordPlan: AepCoordPlanRecord = {
    planId: 'coord_synth_01',
    planCode: coordSeed.planCode,
    schemaVersion: 'cr-aep-coord-v1.0',
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    requiresExecutiveApproval: true,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    liveDispatchConnected: false,
    realMobilizationEnabled: false,
    externalCommsConnected: false,
    officialCgkCapacityClaimed: false,
    syntheticBanner: 'SYNTHETIC — EXERCISE ONLY',
    disclaimer: 'SYNTHETIC — EXERCISE ONLY',
    dataHonestyNotice: 'SYNTHETIC — EXERCISE ONLY',
    status: 'approved',
    payload: coordSeed,
    coordinationLog: [],
    detectedGaps: [],
    snapshotSha256: 'preview',
    createdByUid: 'u_sro_01',
    createdByName: 'Rina Hartati (SRO)',
    submittedByUid: 'u_sro_01',
    submittedAt: '2026-11-12T08:00:00Z',
    reviewedByUid: 'u_head_01',
    reviewedByName: 'Hendra Wijaya',
    reviewedAt: '2026-11-14T09:00:00Z',
    reviewComment: 'Preview synthetic.',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: '2026-11-12T08:00:00Z',
    updatedAt: '2026-11-14T09:00:00Z',
  };

  const evalRec: AepEvalRecord = {
    evaluationId: 'eval_synth_01',
    evaluationCode: evalSeed.evaluationCode,
    schemaVersion: 'cr-aep-eval-v1.0',
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    autoScoringEnabled: false,
    weightedRubricEnabled: false,
    humanAssessmentOnly: true,
    syntheticBanner: 'SYNTHETIC — EXERCISE ONLY',
    disclaimer: 'SYNTHETIC — EXERCISE ONLY',
    noScoreNotice: 'SYNTHETIC — EXERCISE ONLY',
    status: 'approved',
    payload: evalSeed,
    snapshotSha256: 'preview',
    createdByUid: 'u_eval_01',
    createdByName: 'Budi Santoso',
    submittedByUid: 'u_eval_01',
    submittedAt: '2026-11-28T08:00:00Z',
    reviewedByUid: 'u_head_01',
    reviewedByName: 'Hendra Wijaya',
    reviewedAt: '2026-11-29T10:00:00Z',
    reviewComment: 'Preview synthetic.',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: '2026-11-28T08:00:00Z',
    updatedAt: '2026-11-29T10:00:00Z',
  };

  const aarRec: AepAarRecord = {
    aarId: 'aar_synth_01',
    aarCode: aarSeed.aarCode,
    schemaVersion: 'cr-aep-aar-v1.0',
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    autoScoringEnabled: false,
    weightedRubricEnabled: false,
    autoNarrativeGenerated: false,
    humanApprovalRequired: true,
    isFinalized: true,
    syntheticBanner: 'SYNTHETIC — EXERCISE ONLY',
    disclaimer: 'SYNTHETIC — EXERCISE ONLY',
    noScoreNotice: 'SYNTHETIC — EXERCISE ONLY',
    status: 'approved',
    payload: aarSeed,
    snapshotSha256: 'preview',
    createdByUid: 'u_eval_01',
    createdByName: 'Budi Santoso',
    submittedByUid: 'u_eval_01',
    submittedAt: '2026-12-08T08:00:00Z',
    reviewedByUid: 'u_head_01',
    reviewedByName: 'Hendra Wijaya',
    reviewedAt: '2026-12-10T10:00:00Z',
    reviewComment: 'Preview synthetic.',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: '2026-12-08T08:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  };

  const capaRec: AepCapaRecord = {
    capaId: 'capa_synth_01',
    capaCode: capaSeed.capaCode,
    schemaVersion: 'cr-aep-capa-v1.0',
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    isOperationalMandate: false,
    independentVerificationRequired: true,
    syntheticBanner: 'SYNTHETIC — EXERCISE ONLY',
    disclaimer: 'SYNTHETIC — EXERCISE ONLY',
    honestyNotice: 'SYNTHETIC — EXERCISE ONLY',
    status: 'in_progress',
    payload: {
      ...capaSeed,
      targetDueDate: '2026-12-20',
      progressPercent: 45,
      progressUpdates: [],
      completionEvidence: [],
      effectivenessVerification: null,
    },
    snapshotSha256: 'preview',
    createdByUid: 'u_eval_01',
    createdByName: 'Budi Santoso',
    closedByUid: null,
    closedByName: null,
    closedAt: null,
    closureComment: '',
    reopenReason: '',
    cancelledReason: '',
    createdAt: '2026-12-12T08:00:00Z',
    updatedAt: '2026-12-15T08:00:00Z',
  };

  const compRec: AepCompRecord = {
    mappingId: 'comp_synth_01',
    mappingCode: compSeed.mappingCode,
    schemaVersion: 'cr-aep-compliance-v1.0',
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    requiresExecutiveApproval: true,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    isActualComplianceRecord: false,
    humanApprovalRequired: true,
    syntheticBanner: 'SYNTHETIC — EXERCISE ONLY',
    disclaimer: 'SYNTHETIC — EXERCISE ONLY',
    honestyNotice: 'SYNTHETIC — EXERCISE ONLY',
    status: 'approved',
    payload: compSeed,
    snapshotSha256: 'preview',
    createdByUid: 'u_sro_01',
    createdByName: 'Rina Hartati',
    submittedByUid: 'u_sro_01',
    submittedAt: '2026-12-27T08:00:00Z',
    reviewedByUid: 'u_head_01',
    reviewedByName: 'Hendra Wijaya',
    reviewedAt: '2026-12-28T09:00:00Z',
    reviewComment: 'Preview synthetic (non-aktual).',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: '2026-12-27T08:00:00Z',
    updatedAt: '2026-12-28T09:00:00Z',
  };

  const partialScenarios = [
    {
      scenarioId: 'scn_synth_01',
      scenarioCode: 'SCN-SYNTH-TTX-01',
      title: 'Latihan Tabletop Notifikasi Awal [SYNTHETIC]',
      status: 'approved',
      confidentialityLevel: 'L2_INTERNAL',
      airportCode: 'CGK',
      createdAt: '2026-10-18T08:00:00Z',
    },
    {
      scenarioId: 'scn_synth_02',
      scenarioCode: 'SCN-SYNTH-TTX-02',
      title: 'Draf Simulasi Komunikasi Lanjutan [SYNTHETIC]',
      status: 'draft',
      confidentialityLevel: 'L3_RESTRICTED',
      airportCode: 'CGK',
      createdAt: '2027-01-10T08:00:00Z',
    },
  ] as unknown as AepIntelSourceBundle['scenarios'];

  const partialMsels = [
    {
      mselId: 'msel_synth_01',
      mselCode: 'MSEL-SYNTH-TTX-01',
      status: 'approved',
      confidentialityLevel: 'L2_INTERNAL',
      airportCode: 'CGK',
      createdAt: '2026-10-25T08:00:00Z',
      payload: { title: 'MSEL Tabletop Sintetis v1' },
    },
  ] as unknown as AepIntelSourceBundle['msels'];

  const partialTtx = [
    {
      sessionId: 'ttx_synth_01',
      sessionCode: 'TTX-SYNTH-2026-01',
      title: 'Sesi Tabletop Sintetis #1',
      status: 'completed',
      confidentialityLevel: 'L2_INTERNAL',
      airportCode: 'CGK',
      createdAt: '2026-11-05T08:00:00Z',
    },
  ] as unknown as AepIntelSourceBundle['ttxSessions'];

  return {
    masterRecords: [],
    scenarios: partialScenarios,
    generatorDrafts: [],
    msels: partialMsels,
    ttxSessions: partialTtx,
    coordPlans: [coordPlan],
    evaluations: [evalRec],
    aars: [aarRec],
    capas: [capaRec],
    complianceMappings: [compRec],
  };
}

const RAW_SYNTHETIC_BUNDLE = buildSyntheticPreviewBundle();

export function AepIntelligencePreview() {
  const [tab, setTab] = useState<TabKey>('overview');
  const [preset, setPreset] = useState<PeriodPreset>('ALL');
  const [actorUid, setActorUid] = useState<string>('u_head_01');
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');
  const [selectedTrace, setSelectedTrace] = useState<AepIntelDrilldownItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const actor = useMemo(
    () => PREVIEW_ACTORS.find((a) => a.uid === actorUid) ?? PREVIEW_ACTORS[0],
    [actorUid]
  );

  const canRestricted = hasAepIntelCapability(actor, 'aep.intelligence.restricted_read');

  const snapshot = useMemo(() => {
    const filterList = <T extends { confidentialityLevel: Parameters<typeof isRestrictedIntelConfidentiality>[0] }>(
      items: readonly T[]
    ): { visible: T[]; hidden: number } => {
      if (canRestricted) return { visible: [...items], hidden: 0 };
      const visible = items.filter((i) => !isRestrictedIntelConfidentiality(i.confidentialityLevel));
      return { visible, hidden: items.length - visible.length };
    };

    const s = filterList(RAW_SYNTHETIC_BUNDLE.scenarios);
    const m = filterList(RAW_SYNTHETIC_BUNDLE.msels);
    const t = filterList(RAW_SYNTHETIC_BUNDLE.ttxSessions);
    const cp = filterList(RAW_SYNTHETIC_BUNDLE.coordPlans);
    const ev = filterList(RAW_SYNTHETIC_BUNDLE.evaluations);
    const ar = filterList(RAW_SYNTHETIC_BUNDLE.aars);
    const ca = filterList(RAW_SYNTHETIC_BUNDLE.capas);
    const cm = filterList(RAW_SYNTHETIC_BUNDLE.complianceMappings);

    return computeIntelligenceSnapshot(
      {
        masterRecords: [],
        scenarios: s.visible,
        generatorDrafts: [],
        msels: m.visible,
        ttxSessions: t.visible,
        coordPlans: cp.visible,
        evaluations: ev.visible,
        aars: ar.visible,
        capas: ca.visible,
        complianceMappings: cm.visible,
      },
      {
        airportCode: 'CGK',
        periodFilter: PERIOD_PRESETS[preset],
        nowIso: '2026-12-29T04:00:00Z',
        restrictedRecordsFiltered: !canRestricted,
        hiddenCounts: {
          inc02_scenario_builder: s.hidden,
          inc04_msel: m.hidden,
          inc05_tabletop_sim: t.hidden,
          inc06_coordination: cp.hidden,
          inc07_evaluation: ev.hidden,
          inc08_aar: ar.hidden,
          inc09_capa: ca.hidden,
          inc10_compliance: cm.hidden,
        },
      }
    );
  }, [canRestricted, preset]);

  const filteredDrilldown = useMemo(() => {
    if (moduleFilter === 'ALL') return snapshot.drilldown;
    return snapshot.drilldown.filter((d) => d.module === moduleFilter);
  }, [snapshot.drilldown, moduleFilter]);

  const moduleOptions = useMemo(
    () => [...new Set(snapshot.drilldown.map((d) => d.module))].sort(),
    [snapshot.drilldown]
  );

  const handleExportCsv = () => {
    if (!hasAepIntelCapability(actor, 'aep.intelligence.export')) {
      setFeedback(`Peran ${actor.role} tidak memiliki izin aep.intelligence.export.`);
      return;
    }
    const lines = [
      'trace_id,module,code,title,status,confidentiality,recorded_date,data_origin',
      ...snapshot.drilldown.map((d) =>
        [
          csvSafeCell(d.traceId),
          csvSafeCell(d.module),
          csvSafeCell(d.code),
          csvSafeCell(d.title),
          csvSafeCell(d.status),
          csvSafeCell(d.confidentialityLevel),
          csvSafeCell(d.recordedDate),
          csvSafeCell(d.dataOrigin),
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arff-exercise-intelligence-${preset.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(`CSV aman diekspor (${snapshot.drilldown.length} rekaman sumber, formula-injection dinetralkan).`);
  };

  const tabs: readonly { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Ringkasan' },
    { key: 'planning', label: 'Perencanaan' },
    { key: 'readiness', label: 'Kesiapan & Objektif' },
    { key: 'capa_comp', label: 'CAPA & Kepatuhan' },
    { key: 'trends', label: 'Tren & Traceability' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]" style={{ fontFamily: "'Public Sans', sans-serif" }}>
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-6">
          <span
            className="whitespace-nowrap shrink-0 text-sm font-extrabold tracking-tight text-[#0B1F3A]"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            ARFF CORE
          </span>

          <nav className="flex h-full items-center gap-1 overflow-x-auto">
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`h-full whitespace-nowrap shrink-0 border-b-2 px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#0B1F3A] text-[#0B1F3A]'
                      : 'border-transparent text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleExportCsv}
            className="whitespace-nowrap shrink-0 border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC]"
          >
            Unduh CSV
          </button>
        </div>
      </header>

      {/* Honesty banner */}
      <div className="border-b border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-2 md:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-[#78350F]">
          <span className="font-semibold">{AEP_INTEL_DISCLAIMER}</span>
          <span className="font-mono text-[11px]">
            CGK / WIII · {snapshot.periodFilter.label} · {canRestricted ? 'L2–L4 Terlihat' : 'L3/L4 Disaring'}
          </span>
        </div>
      </div>

      {/* Toolbar: Period filter & RBAC simulation */}
      <div className="border-b border-[#E2E8F0] bg-white px-4 py-2.5 md:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#475569]">Periode:</span>
            {(['ALL', '2026_Q4', '2027_Q1', 'EMPTY_WINDOW'] as PeriodPreset[]).map((k) => (
              <button
                key={k}
                onClick={() => {
                  setPreset(k);
                  setSelectedTrace(null);
                }}
                className={`whitespace-nowrap border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  preset === k
                    ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {PERIOD_PRESETS[k].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="intel-actor" className="text-[#475569]">Aktor RBAC:</label>
            <select
              id="intel-actor"
              value={actorUid}
              onChange={(e) => {
                setActorUid(e.target.value);
                setSelectedTrace(null);
              }}
              className="border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs text-[#0B1F3A]"
            >
              {PREVIEW_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.displayName} — {a.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
        {feedback && (
          <div className="flex items-center justify-between border border-[#CBD5E1] bg-white px-4 py-2 text-xs text-[#0B1F3A]">
            <span>{feedback}</span>
            <button onClick={() => setFeedback(null)} className="ml-4 underline">Tutup</button>
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-5">
            <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiBox label="Latihan Terencana" value={snapshot.overview.totalExercisesPlanned.displayValue} note="Skenario Inc. 02" />
              <KpiBox label="Sesi Tabletop Selesai" value={snapshot.overview.completedSessions.displayValue} note="Sesi Inc. 05" />
              <KpiBox label="Observasi Objektif" value={snapshot.overview.objectiveObservationRate.displayValue} note="Non-pending Inc. 07" />
              <KpiBox label="AAR Disetujui" value={snapshot.overview.approvedAarCount.displayValue} note="Final Inc. 08" />
              <KpiBox label="CAPA Aktif" value={snapshot.overview.openCapaCount.displayValue} note="Inc. 09" />
              <KpiBox label="CAPA Melewati Tenggat" value={snapshot.overview.overdueCapaCount.displayValue} note="Jam deterministik" tone="warn" />
              <KpiBox label="Skor Kesiapan Resmi" value={snapshot.overview.readinessScore.displayValue} note="Tidak dikarang" tone="muted" />
              <KpiBox label="Kepatuhan Aktual" value={snapshot.overview.actualComplianceRate.displayValue} note="PENDING_INTERNAL_CGK_SOURCE" tone="muted" />
            </section>

            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Aktivitas Latihan per Bulan (Pure SVG)
                  </h2>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {snapshot.trends.length > 0 ? `${snapshot.trends.length} periode` : NO_DATA_LABEL}
                  </span>
                </div>
                <div className="mt-4">
                  <MonthlyActivitySvg points={snapshot.trends} />
                </div>
              </div>

              <div className="border border-[#E2E8F0] bg-white p-5">
                <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Cakupan Modul (Inc. 01–10)
                </h2>
                <p className="mt-1 text-[11px] text-[#64748B]">{AEP_INTEL_HONESTY_NOTICE}</p>
                <div className="mt-3 divide-y divide-[#E2E8F0] text-xs">
                  {snapshot.moduleCoverage.map((m) => (
                    <div key={m.moduleKey} className="flex items-center justify-between py-2">
                      <span className="text-[#334155]">{m.label}</span>
                      <span className="font-mono text-[11px] text-[#0B1F3A]">
                        {m.state === 'NO_DATA' ? NO_DATA_LABEL : m.recordCount}
                        {m.restrictedHiddenCount > 0 ? ` (${m.restrictedHiddenCount} L3/L4 disembunyikan)` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {tab === 'planning' && (
          <section className="border border-[#E2E8F0] bg-white">
            <div className="border-b border-[#E2E8F0] px-5 py-3">
              <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Annual Exercise Planning & Realization
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Target tahunan resmi CGK berstatus <span className="font-mono">{snapshot.annualPlanning.targetStatus}</span> dan tidak dikarang.
              </p>
            </div>
            {snapshot.annualPlanning.rows.length === 0 ? (
              <div className="p-8 text-center font-mono text-xs text-[#64748B]">
                {NO_DATA_LABEL} — Tidak ada rekaman perencanaan atau realisasi dalam periode {snapshot.periodFilter.label}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2.5">Kuartal</th>
                      <th className="px-4 py-2.5 text-right">Skenario Terencana</th>
                      <th className="px-4 py-2.5 text-right">Skenario Disetujui</th>
                      <th className="px-4 py-2.5 text-right">MSEL Disetujui</th>
                      <th className="px-4 py-2.5 text-right">Sesi Selesai</th>
                      <th className="px-4 py-2.5 text-right">AAR Disetujui</th>
                      <th className="px-4 py-2.5">Target Resmi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {snapshot.annualPlanning.rows.map((r) => (
                      <tr key={r.period}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1F3A]">{r.period}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.scenariosPlanned}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.scenariosApproved}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.mselsApproved}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.sessionsCompleted}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.aarsApproved}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#92400E]">{r.annualTargetLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === 'readiness' && (
          <div className="space-y-5">
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="border border-[#E2E8F0] bg-white p-5">
                <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Distribusi Ketersediaan Sumber Daya (Simulasi)
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Skor kesiapan resmi: <span className="font-mono">{NO_DATA_LABEL}</span> · Gap koordinasi: <span className="font-mono">{snapshot.readiness.totalCoordinationGaps}</span> ({snapshot.readiness.blockingGaps} pemblokir)
                </p>
                <div className="mt-4">
                  <HorizontalStackedSvg
                    segments={[
                      { label: 'Tersedia (Sim)', value: snapshot.readiness.availableSim, color: '#16A34A' },
                      { label: 'Terbatas (Sim)', value: snapshot.readiness.limitedSim, color: '#D97706' },
                      { label: 'Tidak Tersedia (Sim)', value: snapshot.readiness.unavailableSim, color: '#DC2626' },
                      { label: 'Menunggu Verifikasi', value: snapshot.readiness.pendingVerificationSim, color: '#64748B' },
                    ]}
                  />
                </div>
              </div>

              <div className="border border-[#E2E8F0] bg-white p-5">
                <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Evaluasi & Tingkat Keparahan Temuan
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Evaluasi: <span className="font-mono">{snapshot.evaluations.totalEvaluations}</span> · Total item: <span className="font-mono">{snapshot.evaluations.totalFindings}</span> (Strength: {snapshot.evaluations.strengths}, Finding: {snapshot.evaluations.findings}, AFI: {snapshot.evaluations.areasForImprovement})
                </p>
                <div className="mt-4">
                  <HorizontalStackedSvg
                    segments={[
                      { label: 'Informasional', value: snapshot.evaluations.severityCounts.informational, color: '#0B1F3A' },
                      { label: 'Minor', value: snapshot.evaluations.severityCounts.minor, color: '#2563EB' },
                      { label: 'Mayor', value: snapshot.evaluations.severityCounts.major, color: '#D97706' },
                      { label: 'Kritis', value: snapshot.evaluations.severityCounts.critical, color: '#DC2626' },
                    ]}
                  />
                </div>
              </div>
            </section>

            <section className="border border-[#E2E8F0] bg-white">
              <div className="border-b border-[#E2E8F0] px-5 py-3">
                <h3 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Pencapaian Objektif Latihan (Berdasarkan Bukti Manusia)
                </h3>
              </div>
              {snapshot.objectives.rows.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#64748B]">
                  {NO_DATA_LABEL} — Belum ada penilaian objektif pada periode terpilih.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                      <tr>
                        <th className="px-4 py-2.5">Kode</th>
                        <th className="px-4 py-2.5">Objektif</th>
                        <th className="px-4 py-2.5 text-right">Teramati</th>
                        <th className="px-4 py-2.5 text-right">Sebagian</th>
                        <th className="px-4 py-2.5 text-right">Belum Teramati</th>
                        <th className="px-4 py-2.5 text-right">Pending</th>
                        <th className="px-4 py-2.5 text-right">Rasio Teramati</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {snapshot.objectives.rows.map((o) => (
                        <tr key={o.objectiveCode}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1F3A]">{o.objectiveCode}</td>
                          <td className="px-4 py-2.5 text-[#334155]">{o.objectiveLabel}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{o.demonstratedObserved}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{o.partiallyObserved}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{o.notObserved}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{o.pendingVerification}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-[11px] text-[#0B1F3A]">{o.observationRateLabel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'capa_comp' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="border border-[#E2E8F0] bg-white p-5">
              <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                CAPA Progress & Overdue Monitoring
              </h2>
              <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
                <MiniStat label="Total CAPA" value={snapshot.capa.total === 0 ? NO_DATA_LABEL : String(snapshot.capa.total)} />
                <MiniStat label="Overdue" value={snapshot.capa.total === 0 ? NO_DATA_LABEL : String(snapshot.capa.overdue)} />
                <MiniStat label="Rata-rata Progres" value={snapshot.capa.averageProgressLabel} />
              </div>
              <div className="mt-4">
                <HorizontalStackedSvg
                  segments={[
                    { label: 'Open', value: snapshot.capa.open, color: '#64748B' },
                    { label: 'In Progress', value: snapshot.capa.inProgress, color: '#2563EB' },
                    { label: 'Pending Verify', value: snapshot.capa.pendingVerification, color: '#D97706' },
                    { label: 'Closed', value: snapshot.capa.closed, color: '#16A34A' },
                    { label: 'Reopened', value: snapshot.capa.reopened, color: '#DC2626' },
                  ]}
                />
              </div>
            </section>

            <section className="border border-[#E2E8F0] bg-white p-5">
              <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Regulatory Compliance Overview
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <MiniStat label="Persentase Kepatuhan Aktual" value={snapshot.compliance.actualCompliancePercentLabel} />
                <MiniStat label="Jumlah Patuh Aktual" value={String(snapshot.compliance.actualCompliantCount)} />
                <MiniStat label="Pemetaan Disetujui (Sintetis)" value={snapshot.compliance.totalMappings === 0 ? NO_DATA_LABEL : `${snapshot.compliance.approvedMappings} / ${snapshot.compliance.totalMappings}`} />
                <MiniStat label="Regulasi Dicabut (Terdeteksi)" value={snapshot.compliance.totalMappings === 0 ? NO_DATA_LABEL : String(snapshot.compliance.revokedCount)} />
                <MiniStat label="Gap Kritis Regulasi" value={snapshot.compliance.totalMappings === 0 ? NO_DATA_LABEL : String(snapshot.compliance.criticalGapCount)} />
                <MiniStat label="CGK Internal Pending" value={snapshot.compliance.totalMappings === 0 ? NO_DATA_LABEL : String(snapshot.compliance.pendingInternalSourceCount)} />
              </div>
              <p className="mt-4 border-t border-[#E2E8F0] pt-3 text-[11px] text-[#78350F]">
                Mode SYNTHETIC — kepatuhan aktual tidak pernah dihitung sebagai persentase 0% atau 100%; AEP/SOP CGK tetap PENDING_INTERNAL_CGK_SOURCE.
              </p>
            </section>
          </div>
        )}

        {tab === 'trends' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="border border-[#E2E8F0] bg-white lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3">
                <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Evidence Traceability Drill-down
                </h2>
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs"
                >
                  <option value="ALL">Semua Modul</option>
                  {moduleOptions.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              {filteredDrilldown.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#64748B]">
                  {NO_DATA_LABEL} — Tidak ada rekaman yang dapat ditelusuri untuk filter ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                      <tr>
                        <th className="px-4 py-2.5">Tanggal</th>
                        <th className="px-4 py-2.5">Modul</th>
                        <th className="px-4 py-2.5">Kode</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Klasifikasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {filteredDrilldown.map((d) => (
                        <tr
                          key={`${d.module}-${d.traceId}`}
                          onClick={() => setSelectedTrace(d)}
                          className={`cursor-pointer transition-colors hover:bg-[#F8FAFC] ${
                            selectedTrace?.traceId === d.traceId ? 'bg-[#EFF6FF]' : ''
                          }`}
                        >
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">{d.recordedDate}</td>
                          <td className="px-4 py-2.5 text-[#334155]">{d.module}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1F3A]">{d.code}</td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">{d.status}</td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">{d.confidentialityLevel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="border border-[#E2E8F0] bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Detail Jejak Bukti
              </h3>
              {!selectedTrace ? (
                <p className="mt-3 text-xs text-[#64748B]">Pilih salah satu baris pada tabel untuk melihat detail traceability sumber.</p>
              ) : (
                <dl className="mt-3 space-y-2.5 text-xs">
                  <DetailRow label="Trace ID" value={selectedTrace.traceId} mono />
                  <DetailRow label="Modul" value={selectedTrace.module} />
                  <DetailRow label="Kode" value={selectedTrace.code} mono />
                  <DetailRow label="Judul" value={selectedTrace.title} />
                  <DetailRow label="Status" value={selectedTrace.status} mono />
                  <DetailRow label="Klasifikasi" value={selectedTrace.confidentialityLevel} mono />
                  <DetailRow label="Tanggal Rekam" value={selectedTrace.recordedDate} mono />
                  <DetailRow label="Asal Data" value={selectedTrace.dataOrigin} mono />
                </dl>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

function KpiBox({
  label,
  value,
  note,
  tone = 'default',
}: {
  label: string;
  value: string;
  note: string;
  tone?: 'default' | 'warn' | 'muted';
}) {
  const valClass =
    value === NO_DATA_LABEL
      ? 'text-[#64748B]'
      : tone === 'warn'
      ? 'text-[#B45309]'
      : tone === 'muted'
      ? 'text-[#475569]'
      : 'text-[#0B1F3A]';
  return (
    <div className="border border-[#E2E8F0] bg-white p-4">
      <div className="text-[11px] font-semibold text-[#64748B]">{label}</div>
      <div className={`mt-1.5 font-mono text-lg font-semibold tabular-nums md:text-xl ${valClass}`}>
        {value}
      </div>
      <div className="mt-1 text-[11px] text-[#64748B]">{note}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-3">
      <div className="text-[11px] text-[#64748B]">{label}</div>
      <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0B1F3A]">{value}</div>
    </div>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] text-[#64748B]">{label}</dt>
      <dd className={`mt-0.5 text-[#0B1F3A] break-all ${mono ? 'font-mono text-[11px]' : 'font-medium'}`}>{value}</dd>
    </div>
  );
}

function MonthlyActivitySvg({ points }: { points: readonly AepIntelMonthlyPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center border border-dashed border-[#CBD5E1] bg-[#F8FAFC] font-mono text-xs text-[#64748B]">
        {NO_DATA_LABEL} — Tidak ada data tren bulanan pada periode ini.
      </div>
    );
  }
  const totals = points.map(
    (p) => p.scenarios + p.msels + p.ttxSessions + p.evaluations + p.aars + p.capas + p.complianceMappings
  );
  const maxVal = Math.max(...totals, 1);
  const width = 640;
  const height = 200;
  const padL = 36;
  const padB = 34;
  const padT = 18;
  const plotW = width - padL - 16;
  const plotH = height - padT - padB;
  const slotW = plotW / points.length;
  const barW = Math.min(48, slotW * 0.55);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Grafik aktivitas latihan bulanan">
      <line x1={padL} y1={padT + plotH} x2={width - 16} y2={padT + plotH} stroke="#CBD5E1" strokeWidth="1" />
      {[0, Math.ceil(maxVal / 2), maxVal].map((tick) => {
        const y = padT + plotH - (tick / maxVal) * plotH;
        return (
          <g key={tick}>
            <line x1={padL} y1={y} x2={width - 16} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
              {tick}
            </text>
          </g>
        );
      })}
      {points.map((p, idx) => {
        const total = totals[idx];
        const barH = (total / maxVal) * plotH;
        const x = padL + idx * slotW + (slotW - barW) / 2;
        const y = padT + plotH - barH;
        return (
          <g key={p.period}>
            <rect x={x} y={y} width={barW} height={barH} fill="#0B1F3A" />
            <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="10" fill="#0B1F3A" fontFamily="IBM Plex Mono, monospace">
              {total}
            </text>
            <text x={x + barW / 2} y={height - 12} textAnchor="middle" fontSize="10" fill="#475569" fontFamily="IBM Plex Mono, monospace">
              {p.period}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function HorizontalStackedSvg({
  segments,
}: {
  segments: readonly { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  if (total === 0) {
    return (
      <div className="flex h-20 items-center justify-center border border-dashed border-[#CBD5E1] bg-[#F8FAFC] font-mono text-xs text-[#64748B]">
        {NO_DATA_LABEL}
      </div>
    );
  }
  const width = 460;
  const barH = 22;
  let offset = 0;

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${width} ${barH}`} className="h-6 w-full" role="img" aria-label="Distribusi data simulasi">
        {segments.map((s) => {
          if (s.value <= 0) return null;
          const w = (s.value / total) * width;
          const x = offset;
          offset += w;
          return <rect key={s.label} x={x} y={0} width={w} height={barH} fill={s.color} />;
        })}
      </svg>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[#475569]">
              <span className="inline-block h-2.5 w-2.5 shrink-0" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-mono tabular-nums text-[#0B1F3A]">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
