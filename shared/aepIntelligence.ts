/**
 * ARFF CORE — CR-AEP-001 Increment 11
 * Exercise Intelligence Dashboard Contracts, Pure Read-Only Aggregator
 * (Inc. 01–10), Strict NO DATA Discipline & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · USD 0.
 *
 * STRICT DATA HONESTY RULE:
 * - Every KPI is computed strictly from real input records (ZERO hardcoded KPIs).
 * - When source records or denominators are empty, metrics MUST report 'NO DATA'
 *   (NEVER '0%' or '100%').
 * - Zero fabricated annual targets, readiness scores, or actual compliance percentages.
 * - Actual compliance percentage in synthetic mode is ALWAYS 'NO DATA' (actual count = 0).
 * - Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–10 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepMasterRecord,
} from './aepMasterData.ts';
import type { AepScenarioVersionRecord } from './aepScenarioBuilder.ts';
import type { AepGeneratedDraftRecord } from './aepScenarioGenerator.ts';
import type { AepMselRecord } from './aepMsel.ts';
import type { AepTtxSessionRecord } from './aepTabletopSim.ts';
import {
  identifyCoordinationGaps,
  type AepCoordPlanRecord,
} from './aepCoordination.ts';
import type { AepEvalRecord } from './aepEvaluation.ts';
import type { AepAarRecord } from './aepAar.ts';
import {
  computeCapaOverdueState,
  type AepCapaRecord,
} from './aepCapa.ts';
import type { AepCompRecord } from './aepCompliance.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_INTEL_SCHEMA_VERSION = 'cr-aep-intelligence-v1.0';

export const AEP_INTEL_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · INTELIJEN LATIHAN — BUKAN SKOR KESIAPAN ATAU KEPATUHAN AKTUAL (PENDING_INTERNAL_CGK_SOURCE)';

export const AEP_INTEL_HONESTY_NOTICE =
  'Seluruh KPI dihitung langsung dari rekaman sumber Inc. 01–10 yang berizin. Data kosong ditampilkan sebagai NO DATA (bukan 0% atau 100%). Target tahunan resmi, skor kesiapan aktual, dan persentase kepatuhan aktual tidak dikarang.';

export const NO_DATA_LABEL = 'NO DATA';

export type AepIntelDataState = 'HAS_DATA' | 'NO_DATA';

export interface AepIntelMetric {
  readonly state: AepIntelDataState;
  readonly count: number | null;
  readonly denominator: number | null;
  readonly displayValue: string;
  readonly note: string;
}

export interface AepIntelPeriodFilter {
  readonly fromDate: string | null; // YYYY-MM-DD inclusive
  readonly toDate: string | null; // YYYY-MM-DD inclusive
  readonly label: string;
}

export interface AepIntelSourceBundle {
  readonly masterRecords: readonly AepMasterRecord[];
  readonly scenarios: readonly AepScenarioVersionRecord[];
  readonly generatorDrafts: readonly AepGeneratedDraftRecord[];
  readonly msels: readonly AepMselRecord[];
  readonly ttxSessions: readonly AepTtxSessionRecord[];
  readonly coordPlans: readonly AepCoordPlanRecord[];
  readonly evaluations: readonly AepEvalRecord[];
  readonly aars: readonly AepAarRecord[];
  readonly capas: readonly AepCapaRecord[];
  readonly complianceMappings: readonly AepCompRecord[];
}

export interface AepIntelModuleCoverage {
  readonly moduleKey: string;
  readonly label: string;
  readonly recordCount: number;
  readonly state: AepIntelDataState;
  readonly restrictedHiddenCount: number;
}

export interface AepIntelMonthlyPoint {
  readonly period: string; // YYYY-MM
  readonly scenarios: number;
  readonly msels: number;
  readonly ttxSessions: number;
  readonly evaluations: number;
  readonly aars: number;
  readonly capas: number;
  readonly complianceMappings: number;
}

export interface AepIntelPlanningRow {
  readonly period: string; // YYYY-Q#
  readonly scenariosPlanned: number;
  readonly scenariosApproved: number;
  readonly mselsApproved: number;
  readonly sessionsCompleted: number;
  readonly aarsApproved: number;
  readonly annualTargetLabel: string; // Always PENDING_INTERNAL_CGK_SOURCE
}

export interface AepIntelObjectiveStat {
  readonly objectiveCode: string;
  readonly objectiveLabel: string;
  readonly totalAssessed: number;
  readonly demonstratedObserved: number;
  readonly partiallyObserved: number;
  readonly notObserved: number;
  readonly pendingVerification: number;
  readonly observationRateLabel: string; // 'NO DATA' if denominator = 0 (excluding pending_verification)
}

export interface AepIntelAgencyStat {
  readonly agencyCode: string;
  readonly agencyLabel: string;
  readonly availableSim: number;
  readonly limitedSim: number;
  readonly unavailableSim: number;
  readonly pendingVerificationSim: number;
  readonly officialReadinessScoreLabel: string; // Always 'NO DATA' (no fabricated readiness scores)
}

export interface AepIntelDrilldownItem {
  readonly traceId: string;
  readonly module: string;
  readonly code: string;
  readonly title: string;
  readonly status: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly recordedDate: string;
  readonly dataOrigin: 'SYNTHETIC';
}

export interface AepIntelSnapshot {
  readonly schemaVersion: typeof AEP_INTEL_SCHEMA_VERSION;
  readonly generatedAt: string;
  readonly airportCode: string;
  readonly dataOrigin: 'SYNTHETIC';
  readonly isOfficialCgkData: false;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly honestyNotice: string;
  readonly periodFilter: AepIntelPeriodFilter;
  readonly restrictedRecordsFiltered: boolean;
  readonly totalSourceRecords: number;
  readonly moduleCoverage: readonly AepIntelModuleCoverage[];
  readonly overview: {
    readonly totalExercisesPlanned: AepIntelMetric;
    readonly completedSessions: AepIntelMetric;
    readonly objectiveObservationRate: AepIntelMetric;
    readonly openCapaCount: AepIntelMetric;
    readonly overdueCapaCount: AepIntelMetric;
    readonly actualComplianceRate: AepIntelMetric; // Always NO DATA in synthetic mode
    readonly readinessScore: AepIntelMetric; // Always NO DATA (zero fabricated scores)
    readonly approvedAarCount: AepIntelMetric;
  };
  readonly annualPlanning: {
    readonly targetStatus: 'PENDING_INTERNAL_CGK_SOURCE';
    readonly rows: readonly AepIntelPlanningRow[];
  };
  readonly objectives: {
    readonly totalAssessments: number;
    readonly rows: readonly AepIntelObjectiveStat[];
  };
  readonly readiness: {
    readonly totalResourceAssignments: number;
    readonly availableSim: number;
    readonly limitedSim: number;
    readonly unavailableSim: number;
    readonly pendingVerificationSim: number;
    readonly totalCoordinationGaps: number;
    readonly blockingGaps: number;
    readonly agencies: readonly AepIntelAgencyStat[];
  };
  readonly evaluations: {
    readonly totalEvaluations: number;
    readonly totalFindings: number;
    readonly strengths: number;
    readonly findings: number;
    readonly areasForImprovement: number;
    readonly severityCounts: {
      readonly informational: number;
      readonly minor: number;
      readonly major: number;
      readonly critical: number;
    };
  };
  readonly capa: {
    readonly total: number;
    readonly open: number;
    readonly inProgress: number;
    readonly pendingVerification: number;
    readonly closed: number;
    readonly reopened: number;
    readonly cancelled: number;
    readonly overdue: number;
    readonly dueSoon: number;
    readonly averageProgressLabel: string; // 'NO DATA' when active CAPA count = 0
  };
  readonly compliance: {
    readonly totalMappings: number;
    readonly approvedMappings: number;
    readonly totalRequirements: number;
    readonly inForceCount: number;
    readonly revokedCount: number;
    readonly pendingInternalSourceCount: number;
    readonly syntheticMappedCount: number;
    readonly gapIdentifiedCount: number;
    readonly criticalGapCount: number;
    readonly actualCompliantCount: number; // Always 0 in synthetic mode
    readonly actualCompliancePercentLabel: string; // Always 'NO DATA' in synthetic mode
  };
  readonly trends: readonly AepIntelMonthlyPoint[];
  readonly drilldown: readonly AepIntelDrilldownItem[];
}

export function isRestrictedIntelConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

function datePart(iso: string | null | undefined): string {
  if (!iso || iso.length < 10) return '';
  return iso.slice(0, 10);
}

function inPeriod(iso: string | null | undefined, filter: AepIntelPeriodFilter): boolean {
  if (!filter.fromDate && !filter.toDate) return true;
  const d = datePart(iso);
  if (!d) return false;
  if (filter.fromDate && d < filter.fromDate) return false;
  if (filter.toDate && d > filter.toDate) return false;
  return true;
}

function toMonth(iso: string): string {
  return iso.length >= 7 ? iso.slice(0, 7) : 'UNKNOWN';
}

function toQuarter(iso: string): string {
  if (iso.length < 7) return 'UNKNOWN';
  const year = iso.slice(0, 4);
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) return 'UNKNOWN';
  return `${year}-Q${Math.ceil(month / 3)}`;
}

function noDataMetric(note: string): AepIntelMetric {
  return {
    state: 'NO_DATA',
    count: null,
    denominator: null,
    displayValue: NO_DATA_LABEL,
    note,
  };
}

function countMetric(count: number, denominator: number | null, totalPresent: boolean, note: string): AepIntelMetric {
  if (!totalPresent) return noDataMetric(note);
  return {
    state: 'HAS_DATA',
    count,
    denominator,
    displayValue: denominator !== null ? `${count} / ${denominator}` : String(count),
    note,
  };
}

function percentMetric(num: number, den: number, note: string): AepIntelMetric {
  if (den <= 0) return noDataMetric(note);
  const pct = ((num / den) * 100).toFixed(1);
  return {
    state: 'HAS_DATA',
    count: num,
    denominator: den,
    displayValue: `${pct}% (${num}/${den})`,
    note,
  };
}

export function computeIntelligenceSnapshot(
  bundle: AepIntelSourceBundle,
  opts: {
    airportCode: string;
    periodFilter: AepIntelPeriodFilter;
    nowIso: string;
    restrictedRecordsFiltered: boolean;
    hiddenCounts?: Partial<Record<string, number>>;
  }
): AepIntelSnapshot {
  const filter = opts.periodFilter;
  const hidden = opts.hiddenCounts ?? {};

  const scenarios = bundle.scenarios.filter((r) => inPeriod(r.createdAt, filter));
  const drafts = bundle.generatorDrafts.filter((r) => inPeriod(r.createdAt, filter));
  const msels = bundle.msels.filter((r) => inPeriod(r.createdAt, filter));
  const ttxSessions = bundle.ttxSessions.filter((r) => inPeriod(r.createdAt, filter));
  const coordPlans = bundle.coordPlans.filter((r) => inPeriod(r.createdAt, filter));
  const evaluations = bundle.evaluations.filter((r) => inPeriod(r.createdAt, filter));
  const aars = bundle.aars.filter((r) => inPeriod(r.createdAt, filter));
  const capas = bundle.capas.filter((r) => inPeriod(r.createdAt, filter));
  const comps = bundle.complianceMappings.filter((r) => inPeriod(r.createdAt, filter));
  const masters = bundle.masterRecords.filter((r) => inPeriod(r.createdAt, filter));

  const moduleCoverage: AepIntelModuleCoverage[] = [
    { moduleKey: 'inc01_master_data', label: 'Master Data', recordCount: masters.length, state: masters.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc01_master_data ?? 0 },
    { moduleKey: 'inc02_scenario_builder', label: 'Scenario Builder', recordCount: scenarios.length, state: scenarios.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc02_scenario_builder ?? 0 },
    { moduleKey: 'inc03_scenario_generator', label: 'Scenario Generator', recordCount: drafts.length, state: drafts.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc03_scenario_generator ?? 0 },
    { moduleKey: 'inc04_msel', label: 'MSEL', recordCount: msels.length, state: msels.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc04_msel ?? 0 },
    { moduleKey: 'inc05_tabletop_sim', label: 'Tabletop Sim', recordCount: ttxSessions.length, state: ttxSessions.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc05_tabletop_sim ?? 0 },
    { moduleKey: 'inc06_coordination', label: 'Resource & Agency', recordCount: coordPlans.length, state: coordPlans.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc06_coordination ?? 0 },
    { moduleKey: 'inc07_evaluation', label: 'Exercise Evaluation', recordCount: evaluations.length, state: evaluations.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc07_evaluation ?? 0 },
    { moduleKey: 'inc08_aar', label: 'After Action Report', recordCount: aars.length, state: aars.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc08_aar ?? 0 },
    { moduleKey: 'inc09_capa', label: 'CAPA Monitoring', recordCount: capas.length, state: capas.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc09_capa ?? 0 },
    { moduleKey: 'inc10_compliance', label: 'Regulatory Compliance', recordCount: comps.length, state: comps.length > 0 ? 'HAS_DATA' : 'NO_DATA', restrictedHiddenCount: hidden.inc10_compliance ?? 0 },
  ];

  const totalSourceRecords =
    masters.length +
    scenarios.length +
    drafts.length +
    msels.length +
    ttxSessions.length +
    coordPlans.length +
    evaluations.length +
    aars.length +
    capas.length +
    comps.length;

  // Annual Exercise Planning & Realization (grouped by quarter)
  const qMap = new Map<string, { scenariosPlanned: number; scenariosApproved: number; mselsApproved: number; sessionsCompleted: number; aarsApproved: number }>();
  const ensureQ = (iso: string) => {
    const q = toQuarter(iso);
    let bucket = qMap.get(q);
    if (!bucket) {
      bucket = { scenariosPlanned: 0, scenariosApproved: 0, mselsApproved: 0, sessionsCompleted: 0, aarsApproved: 0 };
      qMap.set(q, bucket);
    }
    return bucket;
  };
  for (const s of scenarios) {
    const b = ensureQ(s.createdAt);
    b.scenariosPlanned++;
    if (s.status === 'approved') b.scenariosApproved++;
  }
  for (const m of msels) {
    const b = ensureQ(m.createdAt);
    if (m.status === 'approved') b.mselsApproved++;
  }
  for (const t of ttxSessions) {
    const b = ensureQ(t.createdAt);
    if (t.status === 'completed') b.sessionsCompleted++;
  }
  for (const a of aars) {
    const b = ensureQ(a.createdAt);
    if (a.status === 'approved') b.aarsApproved++;
  }
  const annualRows: AepIntelPlanningRow[] = [...qMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, v]) => ({
      period,
      ...v,
      annualTargetLabel: 'PENDING_INTERNAL_CGK_SOURCE',
    }));

  // Objectives Achievement (from Inc. 07 Evaluation records)
  const objMap = new Map<string, { label: string; total: number; demonstrated: number; partial: number; notObs: number; pending: number }>();
  let objTotalAll = 0;
  let objDenomObserved = 0;
  let objDemoAll = 0;
  for (const ev of evaluations) {
    for (const o of ev.payload.objectiveAssessments) {
      objTotalAll++;
      let bucket = objMap.get(o.objectiveCode);
      if (!bucket) {
        bucket = { label: o.objectiveLabel, total: 0, demonstrated: 0, partial: 0, notObs: 0, pending: 0 };
        objMap.set(o.objectiveCode, bucket);
      }
      bucket.total++;
      if (o.qualitativeRating === 'demonstrated_observed') {
        bucket.demonstrated++;
        objDemoAll++;
        objDenomObserved++;
      } else if (o.qualitativeRating === 'partially_observed') {
        bucket.partial++;
        objDenomObserved++;
      } else if (o.qualitativeRating === 'not_observed') {
        bucket.notObs++;
        objDenomObserved++;
      } else {
        bucket.pending++;
      }
    }
  }
  const objectiveRows: AepIntelObjectiveStat[] = [...objMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, b]) => {
      const den = b.demonstrated + b.partial + b.notObs;
      return {
        objectiveCode: code,
        objectiveLabel: b.label,
        totalAssessed: b.total,
        demonstratedObserved: b.demonstrated,
        partiallyObserved: b.partial,
        notObserved: b.notObs,
        pendingVerification: b.pending,
        observationRateLabel: den > 0 ? `${((b.demonstrated / den) * 100).toFixed(1)}% (${b.demonstrated}/${den})` : NO_DATA_LABEL,
      };
    });

  // Agency & Resource Readiness (from Inc. 06 Coordination plans — NO fabricated readiness score)
  const agencyMap = new Map<string, { label: string; avail: number; limited: number; unavail: number; pending: number }>();
  let availSim = 0;
  let limitedSim = 0;
  let unavailSim = 0;
  let pendingSim = 0;
  let totalGaps = 0;
  let blockingGaps = 0;
  for (const cp of coordPlans) {
    for (const ag of cp.payload.agencyAssignments) {
      if (!agencyMap.has(ag.agencyCode)) {
        agencyMap.set(ag.agencyCode, { label: ag.agencyLabel, avail: 0, limited: 0, unavail: 0, pending: 0 });
      }
    }
    for (const res of cp.payload.resourceAssignments) {
      let b = agencyMap.get(res.agencyCode);
      if (!b) {
        b = { label: res.agencyCode, avail: 0, limited: 0, unavail: 0, pending: 0 };
        agencyMap.set(res.agencyCode, b);
      }
      if (res.availabilityStatus === 'available_sim') { availSim++; b.avail++; }
      else if (res.availabilityStatus === 'limited_sim') { limitedSim++; b.limited++; }
      else if (res.availabilityStatus === 'unavailable_sim') { unavailSim++; b.unavail++; }
      else { pendingSim++; b.pending++; }
    }
    const gaps = identifyCoordinationGaps(cp.payload);
    totalGaps += gaps.length;
    blockingGaps += gaps.filter((g) => g.severity === 'blocking').length;
  }
  const agencyRows: AepIntelAgencyStat[] = [...agencyMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, b]) => ({
      agencyCode: code,
      agencyLabel: b.label,
      availableSim: b.avail,
      limitedSim: b.limited,
      unavailableSim: b.unavail,
      pendingVerificationSim: b.pending,
      officialReadinessScoreLabel: NO_DATA_LABEL,
    }));

  // Evaluations & Findings Analytics
  let totalFindings = 0;
  let strengths = 0;
  let findings = 0;
  let afis = 0;
  const sev = { informational: 0, minor: 0, major: 0, critical: 0 };
  for (const ev of evaluations) {
    for (const f of ev.payload.findings) {
      totalFindings++;
      if (f.category === 'strength') strengths++;
      else if (f.category === 'finding') findings++;
      else if (f.category === 'area_for_improvement') afis++;
      if (f.severity === 'informational') sev.informational++;
      else if (f.severity === 'minor') sev.minor++;
      else if (f.severity === 'major') sev.major++;
      else if (f.severity === 'critical_safety_concern') sev.critical++;
    }
  }

  // CAPA Progress & Overdue Monitoring
  const capaCounts = { open: 0, inProgress: 0, pendingVerification: 0, closed: 0, reopened: 0, cancelled: 0, overdue: 0, dueSoon: 0 };
  let activeProgressSum = 0;
  let activeProgressCount = 0;
  for (const c of capas) {
    if (c.status === 'open') capaCounts.open++;
    else if (c.status === 'in_progress') capaCounts.inProgress++;
    else if (c.status === 'pending_verification') capaCounts.pendingVerification++;
    else if (c.status === 'closed') capaCounts.closed++;
    else if (c.status === 'reopened') capaCounts.reopened++;
    else if (c.status === 'cancelled') capaCounts.cancelled++;
    const od = computeCapaOverdueState(c, opts.nowIso);
    if (od === 'overdue') capaCounts.overdue++;
    else if (od === 'due_soon') capaCounts.dueSoon++;
    if (c.status !== 'cancelled') {
      activeProgressSum += c.payload.progressPercent;
      activeProgressCount++;
    }
  }
  const avgProgressLabel =
    activeProgressCount > 0 ? `${(activeProgressSum / activeProgressCount).toFixed(1)}%` : NO_DATA_LABEL;

  // Regulatory Compliance Overview (actual compliance ALWAYS 0 / NO DATA in synthetic mode)
  let approvedMappings = 0;
  let totalReqs = 0;
  let inForceCount = 0;
  let revokedCount = 0;
  let pendingInternalSourceCount = 0;
  let syntheticMappedCount = 0;
  let gapIdentifiedCount = 0;
  let criticalGapCount = 0;
  for (const cm of comps) {
    if (cm.status === 'approved') approvedMappings++;
    for (const r of cm.payload.requirements) {
      totalReqs++;
      if (r.effectiveStatus === 'in_force' || r.effectiveStatus === 'in_force_amended') inForceCount++;
      else if (r.effectiveStatus === 'revoked') revokedCount++;
      else if (r.effectiveStatus === 'pending_internal_source') pendingInternalSourceCount++;
    }
    for (const row of cm.payload.matrixRows) {
      if (row.complianceStatus === 'synthetic_exercise_mapped') syntheticMappedCount++;
      else if (row.complianceStatus === 'gap_identified') gapIdentifiedCount++;
      if (row.gapSeverity === 'critical_regulatory_gap') criticalGapCount++;
    }
  }

  // Monthly Historical Trends
  const mMap = new Map<string, { scenarios: number; msels: number; ttxSessions: number; evaluations: number; aars: number; capas: number; complianceMappings: number }>();
  const bump = (iso: string, key: keyof Omit<AepIntelMonthlyPoint, 'period'>) => {
    const p = toMonth(iso);
    let b = mMap.get(p);
    if (!b) {
      b = { scenarios: 0, msels: 0, ttxSessions: 0, evaluations: 0, aars: 0, capas: 0, complianceMappings: 0 };
      mMap.set(p, b);
    }
    b[key]++;
  };
  for (const r of scenarios) bump(r.createdAt, 'scenarios');
  for (const r of msels) bump(r.createdAt, 'msels');
  for (const r of ttxSessions) bump(r.createdAt, 'ttxSessions');
  for (const r of evaluations) bump(r.createdAt, 'evaluations');
  for (const r of aars) bump(r.createdAt, 'aars');
  for (const r of capas) bump(r.createdAt, 'capas');
  for (const r of comps) bump(r.createdAt, 'complianceMappings');
  const trends: AepIntelMonthlyPoint[] = [...mMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, v]) => ({ period, ...v }));

  // Evidence Traceability Drill-down (newest first)
  const drilldown: AepIntelDrilldownItem[] = [
    ...scenarios.map((r) => ({ traceId: r.scenarioId, module: 'Inc. 02 Scenario', code: r.scenarioCode, title: r.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...msels.map((r) => ({ traceId: r.mselId, module: 'Inc. 04 MSEL', code: r.mselCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...ttxSessions.map((r) => ({ traceId: r.sessionId, module: 'Inc. 05 Tabletop', code: r.sessionCode, title: r.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...coordPlans.map((r) => ({ traceId: r.planId, module: 'Inc. 06 Coordination', code: r.planCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...evaluations.map((r) => ({ traceId: r.evaluationId, module: 'Inc. 07 Evaluation', code: r.evaluationCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...aars.map((r) => ({ traceId: r.aarId, module: 'Inc. 08 AAR', code: r.aarCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...capas.map((r) => ({ traceId: r.capaId, module: 'Inc. 09 CAPA', code: r.capaCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
    ...comps.map((r) => ({ traceId: r.mappingId, module: 'Inc. 10 Compliance', code: r.mappingCode, title: r.payload.title, status: r.status, confidentialityLevel: r.confidentialityLevel, recordedDate: datePart(r.createdAt), dataOrigin: 'SYNTHETIC' as const })),
  ].sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));

  const completedSessions = ttxSessions.filter((t) => t.status === 'completed').length;
  const approvedAars = aars.filter((a) => a.status === 'approved').length;
  const openActiveCapas = capaCounts.open + capaCounts.inProgress + capaCounts.pendingVerification + capaCounts.reopened;

  return {
    schemaVersion: AEP_INTEL_SCHEMA_VERSION,
    generatedAt: opts.nowIso,
    airportCode: opts.airportCode,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    disclaimer: AEP_INTEL_DISCLAIMER,
    honestyNotice: AEP_INTEL_HONESTY_NOTICE,
    periodFilter: filter,
    restrictedRecordsFiltered: opts.restrictedRecordsFiltered,
    totalSourceRecords,
    moduleCoverage,
    overview: {
      totalExercisesPlanned: countMetric(scenarios.length, null, scenarios.length > 0, 'Dihitung dari skenario Inc. 02 dalam periode aktif.'),
      completedSessions: countMetric(completedSessions, ttxSessions.length, ttxSessions.length > 0, 'Sesi tabletop berstatus completed vs total sesi Inc. 05.'),
      objectiveObservationRate: percentMetric(objDemoAll, objDenomObserved, 'Rasio objektif demonstrated_observed dari penilaian manusia non-pending Inc. 07.'),
      openCapaCount: countMetric(openActiveCapas, capas.length, capas.length > 0, 'CAPA aktif (open/in_progress/pending_verification/reopened) dari Inc. 09.'),
      overdueCapaCount: countMetric(capaCounts.overdue, capas.length, capas.length > 0, 'CAPA melewati targetDueDate berdasarkan jam deterministik.'),
      actualComplianceRate: noDataMetric('Mode SYNTHETIC — kepatuhan aktual tidak dihitung (AEP/SOP CGK PENDING_INTERNAL_CGK_SOURCE).'),
      readinessScore: noDataMetric('Tidak ada skor kesiapan resmi yang dikarang; gunakan status simulasi sumber daya Inc. 06.'),
      approvedAarCount: countMetric(approvedAars, aars.length, aars.length > 0, 'AAR berstatus approved/final vs total AAR Inc. 08.'),
    },
    annualPlanning: {
      targetStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      rows: annualRows,
    },
    objectives: {
      totalAssessments: objTotalAll,
      rows: objectiveRows,
    },
    readiness: {
      totalResourceAssignments: availSim + limitedSim + unavailSim + pendingSim,
      availableSim: availSim,
      limitedSim: limitedSim,
      unavailableSim: unavailSim,
      pendingVerificationSim: pendingSim,
      totalCoordinationGaps: totalGaps,
      blockingGaps,
      agencies: agencyRows,
    },
    evaluations: {
      totalEvaluations: evaluations.length,
      totalFindings,
      strengths,
      findings,
      areasForImprovement: afis,
      severityCounts: sev,
    },
    capa: {
      total: capas.length,
      ...capaCounts,
      averageProgressLabel: avgProgressLabel,
    },
    compliance: {
      totalMappings: comps.length,
      approvedMappings,
      totalRequirements: totalReqs,
      inForceCount,
      revokedCount,
      pendingInternalSourceCount,
      syntheticMappedCount,
      gapIdentifiedCount,
      criticalGapCount,
      actualCompliantCount: 0,
      actualCompliancePercentLabel: NO_DATA_LABEL,
    },
    trends,
    drilldown,
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepIntelCapability =
  | 'aep.intelligence.read'
  | 'aep.intelligence.restricted_read'
  | 'aep.intelligence.export';

interface AepIntelCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_INTEL_RBAC_MATRIX: Record<AepIntelCapability, AepIntelCapabilityRule> = {
  'aep.intelligence.read': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Baca agregasi Exercise Intelligence Dashboard non-terbatas (Inc. 01–10).',
  },
  'aep.intelligence.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Sertakan rekaman berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL dalam agregasi.',
  },
  'aep.intelligence.export': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) dari ringkasan intelijen latihan.',
  },
};

export function hasAepIntelCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepIntelCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_INTEL_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
