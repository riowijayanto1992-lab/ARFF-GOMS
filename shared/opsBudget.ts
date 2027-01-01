/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Resource & Budget Planning Contracts, Annual Resource Planning,
 * CAPEX/OPEX Separation, RKA vs Realization Tracking, Anti-Double-Counting,
 * Layered Backward-Compatible RBAC, & Passive External Integration Ports.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero mutation to Inc. 01–07 contracts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero fabricated actual CGK prices, budgets, realizations, or procurement commitments.
 * - All monetary quantities use non-monetary `SYNTH_UNIT` placeholders until verified baseline exists.
 * - Without a verified regulatory/planning baseline, requirement status is strictly INDETERMINATE.
 * - Estimates, proposals, approved RKA, and realizations are strictly separated and never conflated.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import type {
  ExternalPortStatus,
  OpsDataOrigin,
  OpsMasterApprovalStatus,
  OpsSourceVerificationStatus,
  PassivePortDescriptor,
} from './opsMasterData.ts';
import type { OpsOperationalReadinessStatus } from './opsReadiness.ts';

export const OPS_BUDGET_SCHEMA_VERSION = 'cr-ops-budget-v1.0';

export const OPS_BUDGET_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN HARGA, RKA, REALISASI, ATAU PENGADAAN RESMI CGK)';

export const OPS_BUDGET_DISCLAIMER =
  'SIMULASI NON-MONETER (SYNTH_UNIT): Tidak ada transaksi keuangan atau pengadaan aktual. Tanpa baseline terverifikasi, seluruh kebutuhan berstatus INDETERMINATE.';

export const OPS_BUDGET_UNIT_LABEL = 'SYNTH_UNIT' as const;

export const OPS_BUDGET_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'shared/rbac.ts (Role planning_budget_officer — Reused Read-Only)',
  'ops.master_data (Inc. 01 — Read-Only Cost Center & Station Refs)',
  'ops.personnel (Inc. 02 — Read-Only Personnel & Competency Status)',
  'ops.fleet (Inc. 03 — Read-Only Vehicles & Defect Register)',
  'ops.equipment_agent (Inc. 04 — Read-Only Equipment, Bulk Reserves & Batches)',
  'ops.maintenance (Inc. 05 — Read-Only Work Orders, RTS & Downtime)',
  'ops.readiness (Inc. 06 — Read-Only Readiness Status & Gap Trace)',
  'ops.reporting (Inc. 07 — Read-Only Approved Daily/Period Reports)',
] as const;

export type OpsBudgetClass = 'CAPEX' | 'OPEX';

export type OpsBudgetPlanCategory =
  | 'annual_resource'
  | 'personnel_requirement'
  | 'vehicle_replacement'
  | 'equipment_replacement'
  | 'extinguishing_agent'
  | 'maintenance_budget';

export type OpsFinancialStage =
  | 'estimate_draft'
  | 'proposed'
  | 'approved_rka'
  | 'realized_synthetic';

export type OpsRequirementBaselineStatus =
  | 'PENDING_REGULATORY_BASELINE'
  | 'PENDING_COST_VERIFICATION'
  | 'VERIFIED_BASELINE';

export type OpsRequirementDetermination = 'INDETERMINATE' | 'DETERMINED';

export type OpsBudgetPriorityTier =
  | 'P1_CRITICAL_SAFETY'
  | 'P2_COMPLIANCE_GAP'
  | 'P3_LIFECYCLE_REPLACEMENT'
  | 'P4_ROUTINE_SUPPORT';

export type OpsBudgetSourceModule =
  | 'INC01_COST_CENTER'
  | 'INC02_PERSONNEL'
  | 'INC03_FLEET'
  | 'INC04_EQUIPMENT_AGENT'
  | 'INC05_MAINTENANCE'
  | 'INC06_READINESS'
  | 'INC07_REPORTING'
  | 'NONE';

export type OpsRealizationVerificationStatus =
  | 'recorded_pending_verify'
  | 'verified'
  | 'rejected';

export interface OpsBudgetAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_BUDGET_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isActualFinancialTransaction: false;
  readonly isActualProcurement: false;
  readonly sourceVerificationStatus: OpsSourceVerificationStatus;
  readonly sourceReferenceNote: string;
  readonly syntheticBanner: string;
  readonly approvalStatus: OpsMasterApprovalStatus;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly restoredFromVersionId: string | null;
  readonly isLatestVersion: boolean;
  readonly snapshotSha256: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly archivedByUid: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OpsBudgetPlanLine extends OpsBudgetAuditEnvelope {
  readonly planCode: string; // e.g. BGT-SYN-2027-001
  readonly fiscalYear: string; // e.g. 2027
  readonly title: string;
  readonly budgetClass: OpsBudgetClass;
  readonly planCategory: OpsBudgetPlanCategory;
  readonly financialStage: Exclude<OpsFinancialStage, 'realized_synthetic'>;
  readonly unitLabel: typeof OPS_BUDGET_UNIT_LABEL;
  readonly isVerifiedPrice: false;
  readonly estimatedUnits: number; // Estimate stage only (never mixed with approved RKA)
  readonly proposedUnits: number | null; // Populated when submitted/proposed
  readonly approvedRkaUnits: number | null; // Populated ONLY when approvalStatus === 'approved'
  readonly baselineStatus: OpsRequirementBaselineStatus;
  readonly requirementStatus: OpsRequirementDetermination;
  readonly priorityTier: OpsBudgetPriorityTier;
  readonly priorityScore: number; // 10–100 deterministic score from safety/defect flags
  readonly costCenterCode: string | null; // Read-only ref to Inc. 01
  readonly stationCode: string | null; // Read-only ref to Inc. 01
  readonly sourceModule: OpsBudgetSourceModule;
  readonly sourceRecordId: string | null;
  readonly sourceFingerprintKey: string; // Canonical anti-double-counting key
  readonly inheritedReadinessStatus: OpsOperationalReadinessStatus;
  readonly rationaleNote: string;
  readonly quantityPlaceholder: number | null; // null when regulatory baseline unverified
}

export interface OpsBudgetRealizationRecord {
  readonly realizationId: string;
  readonly realizationCode: string; // e.g. RLZ-SYN-2027-001
  readonly planRecordId: string;
  readonly planVersionGroupId: string;
  readonly planCode: string;
  readonly fiscalYear: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly financialStage: 'realized_synthetic';
  readonly budgetClass: OpsBudgetClass;
  readonly planCategory: OpsBudgetPlanCategory;
  readonly unitLabel: typeof OPS_BUDGET_UNIT_LABEL;
  readonly realizedUnits: number;
  readonly recordedDate: string; // YYYY-MM-DD
  readonly referenceNote: string;
  readonly verificationStatus: OpsRealizationVerificationStatus;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly recordedAt: string;
  readonly verifiedByUid: string | null;
  readonly verifiedByName: string | null;
  readonly verifiedAt: string | null;
  readonly verificationComment: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isActualFinancialTransaction: false;
  readonly isActualProcurement: false;
}

export interface OpsBudgetStageRollup {
  readonly estimateDraftUnits: number;
  readonly proposedUnits: number;
  readonly approvedRkaUnits: number;
  readonly realizedVerifiedUnits: number;
  readonly realizedPendingUnits: number;
  readonly varianceRkaMinusRealized: number;
  readonly realizationRatePct: number | null; // null when approvedRkaUnits === 0
}

export interface OpsBudgetClassBreakdown {
  readonly budgetClass: OpsBudgetClass;
  readonly lineCount: number;
  readonly estimateDraftUnits: number;
  readonly proposedUnits: number;
  readonly approvedRkaUnits: number;
  readonly realizedVerifiedUnits: number;
}

export interface OpsBudgetCategorySummary {
  readonly planCategory: OpsBudgetPlanCategory;
  readonly lineCount: number;
  readonly indeterminateCount: number;
  readonly approvedRkaUnits: number;
  readonly realizedVerifiedUnits: number;
}

export interface OpsBudgetDashboardSummary {
  readonly banner: string;
  readonly disclaimer: string;
  readonly unitLabel: typeof OPS_BUDGET_UNIT_LABEL;
  readonly fiscalYear: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isActualFinancialTransaction: false;
  readonly isActualProcurement: false;
  readonly inheritedReadinessStatus: OpsOperationalReadinessStatus;
  readonly inheritedReadinessReasonCode: string;
  readonly totalActiveLines: number;
  readonly indeterminateLinesCount: number;
  readonly doubleCountingPreventedCount: number;
  readonly stageRollup: OpsBudgetStageRollup;
  readonly classBreakdown: readonly OpsBudgetClassBreakdown[];
  readonly categorySummaries: readonly OpsBudgetCategorySummary[];
  readonly prioritizationQueue: readonly {
    readonly recordId: string;
    readonly planCode: string;
    readonly title: string;
    readonly budgetClass: OpsBudgetClass;
    readonly priorityTier: OpsBudgetPriorityTier;
    readonly priorityScore: number;
    readonly financialStage: Exclude<OpsFinancialStage, 'realized_synthetic'>;
    readonly requirementStatus: OpsRequirementDetermination;
    readonly sourceModule: OpsBudgetSourceModule;
    readonly sourceRecordId: string | null;
  }[];
  readonly readOnlyRefs: {
    readonly costCentersCount: number;
    readonly stationsCount: number;
    readonly personnelCount: number;
    readonly vehiclesCount: number;
    readonly equipmentCount: number;
    readonly agentBatchesCount: number;
    readonly openWorkOrdersCount: number;
    readonly approvedReportsCount: number;
  };
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// LABELS, STATE MACHINES, ANTI-DOUBLE-COUNTING & DETERMINISTIC HELPERS
// ============================================================================

export const OPS_BUDGET_CATEGORY_LABELS: Record<OpsBudgetPlanCategory, string> = {
  annual_resource: 'Perencanaan Sumber Daya Tahunan',
  personnel_requirement: 'Kebutuhan Personel',
  vehicle_replacement: 'Penggantian Armada Kendaraan',
  equipment_replacement: 'Penggantian Peralatan',
  extinguishing_agent: 'Kebutuhan Bahan Pemadam',
  maintenance_budget: 'Anggaran Pemeliharaan',
};

export const OPS_FINANCIAL_STAGE_LABELS: Record<OpsFinancialStage, string> = {
  estimate_draft: 'Estimasi Draf',
  proposed: 'Usulan RKA',
  approved_rka: 'Anggaran RKA Disetujui (Immutable)',
  realized_synthetic: 'Realisasi Sintetis (Non-Transaksi)',
};

export const OPS_BUDGET_PRIORITY_LABELS: Record<OpsBudgetPriorityTier, string> = {
  P1_CRITICAL_SAFETY: 'P1 — Keselamatan Kritis',
  P2_COMPLIANCE_GAP: 'P2 — Kesenjangan Kepatuhan',
  P3_LIFECYCLE_REPLACEMENT: 'P3 — Penggantian Siklus Hidup',
  P4_ROUTINE_SUPPORT: 'P4 — Dukungan Rutin',
};

export const OPS_BUDGET_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disahkan (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_REALIZATION_STATUS_LABELS: Record<OpsRealizationVerificationStatus, string> = {
  recorded_pending_verify: 'Menunggu Verifikasi (SoD)',
  verified: 'Terverifikasi (Immutable)',
  rejected: 'Ditolak',
};

export const OPS_BUDGET_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionBudgetStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_BUDGET_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableBudgetStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedBudgetConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

/**
 * Pure guard: without a verified baseline AND verified unit price,
 * requirement determination MUST stay INDETERMINATE.
 */
export function evaluateRequirementStatus(
  baselineStatus: OpsRequirementBaselineStatus,
  isVerifiedPrice: boolean
): OpsRequirementDetermination {
  if (baselineStatus !== 'VERIFIED_BASELINE' || !isVerifiedPrice) {
    return 'INDETERMINATE';
  }
  return 'DETERMINED';
}

/**
 * Pure canonical anti-double-counting fingerprint.
 * Prevents two active plans from claiming the same resource/source in the same fiscal year.
 */
export function buildSourceFingerprintKey(input: {
  fiscalYear: string;
  budgetClass: OpsBudgetClass;
  planCategory: OpsBudgetPlanCategory;
  sourceModule: OpsBudgetSourceModule;
  sourceRecordId: string | null;
  costCenterCode: string | null;
  planCode: string;
}): string {
  const fy = input.fiscalYear.trim();
  if (input.sourceModule !== 'NONE' && input.sourceRecordId) {
    return `${fy}|${input.sourceModule}|${input.sourceRecordId.trim()}|${input.budgetClass}|${input.planCategory}`;
  }
  const cc = (input.costCenterCode ?? 'NO_CC').trim().toUpperCase();
  return `${fy}|MANUAL|${cc}|${input.budgetClass}|${input.planCategory}|${input.planCode.trim().toUpperCase()}`;
}

export function computePriorityScore(
  tier: OpsBudgetPriorityTier,
  inheritedReadinessStatus: OpsOperationalReadinessStatus
): number {
  const base: Record<OpsBudgetPriorityTier, number> = {
    P1_CRITICAL_SAFETY: 90,
    P2_COMPLIANCE_GAP: 75,
    P3_LIFECYCLE_REPLACEMENT: 55,
    P4_ROUTINE_SUPPORT: 35,
  };
  const readinessBoost =
    inheritedReadinessStatus === 'NOT_READY'
      ? 10
      : inheritedReadinessStatus === 'DEGRADED'
        ? 5
        : 0;
  return Math.min(100, base[tier] + readinessBoost);
}

/**
 * Strictly separated stage rollup — NEVER mixes estimates, proposals, approved RKA, and realizations!
 */
export function computeStageRollup(
  plans: readonly OpsBudgetPlanLine[],
  realizations: readonly OpsBudgetRealizationRecord[]
): OpsBudgetStageRollup {
  const activePlans = plans.filter((p) => p.isLatestVersion && p.approvalStatus !== 'archived');
  const estimateDraftUnits = activePlans
    .filter((p) => p.financialStage === 'estimate_draft')
    .reduce((sum, p) => sum + p.estimatedUnits, 0);
  const proposedUnits = activePlans
    .filter((p) => p.financialStage === 'proposed')
    .reduce((sum, p) => sum + (p.proposedUnits ?? p.estimatedUnits), 0);
  const approvedRkaUnits = activePlans
    .filter((p) => p.financialStage === 'approved_rka' && p.approvalStatus === 'approved')
    .reduce((sum, p) => sum + (p.approvedRkaUnits ?? 0), 0);

  const realizedVerifiedUnits = realizations
    .filter((r) => r.verificationStatus === 'verified')
    .reduce((sum, r) => sum + r.realizedUnits, 0);
  const realizedPendingUnits = realizations
    .filter((r) => r.verificationStatus === 'recorded_pending_verify')
    .reduce((sum, r) => sum + r.realizedUnits, 0);

  const varianceRkaMinusRealized = approvedRkaUnits - realizedVerifiedUnits;
  const realizationRatePct =
    approvedRkaUnits > 0
      ? Math.round((realizedVerifiedUnits / approvedRkaUnits) * 10000) / 100
      : null;

  return {
    estimateDraftUnits,
    proposedUnits,
    approvedRkaUnits,
    realizedVerifiedUnits,
    realizedPendingUnits,
    varianceRkaMinusRealized,
    realizationRatePct,
  };
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsBudgetCapability =
  | 'ops.budget.read'
  | 'ops.budget.restricted_read'
  | 'ops.budget.plan_manage'
  | 'ops.budget.plan_submit'
  | 'ops.budget.plan_approve'
  | 'ops.budget.plan_archive'
  | 'ops.budget.plan_revise'
  | 'ops.budget.plan_rollback'
  | 'ops.budget.realization_record'
  | 'ops.budget.realization_verify'
  | 'ops.budget.export';

interface OpsBudgetCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_BUDGET_RBAC_MATRIX: Record<OpsBudgetCapability, OpsBudgetCapabilityRule> = {
  'ops.budget.read': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'planning_budget_officer',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Baca rencana sumber daya, CAPEX/OPEX, RKA vs realisasi, dan prioritas.',
  },
  'ops.budget.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'planning_budget_officer',
      'safety_risk_officer',
    ],
    description: 'Baca usulan/rencana berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.budget.plan_manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'planning_budget_officer'],
    description: 'Buat dan perbarui draf rencana sumber daya/anggaran.',
  },
  'ops.budget.plan_submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'planning_budget_officer'],
    description: 'Ajukan draf estimasi menjadi usulan RKA untuk pengesahan independen.',
  },
  'ops.budget.plan_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Sahkan/tolak usulan RKA menjadi immutable approved_rka (SoD wajib; tanpa proxy documents.delete).',
  },
  'ops.budget.plan_archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan rencana anggaran secara immutable.',
  },
  'ops.budget.plan_revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'planning_budget_officer'],
    description: 'Buat revisi versi baru (v+1) untuk rencana RKA yang telah disahkan.',
  },
  'ops.budget.plan_rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan snapshot historis rencana anggaran sebagai draf baru (v+1).',
  },
  'ops.budget.realization_record': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'planning_budget_officer'],
    description: 'Catat realisasi sintetis (bukan transaksi keuangan) atas RKA disetujui.',
  },
  'ops.budget.realization_verify': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Verifikasi catatan realisasi sintetis secara independen (SoD wajib).',
  },
  'ops.budget.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'planning_budget_officer',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV perencanaan anggaran aman (formula-injection neutralized).',
  },
};

export function hasOpsBudgetCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsBudgetCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_BUDGET_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE EXTERNAL INTEGRATION PORTS (NO NETWORK CALLS)
// ============================================================================

export const OPS_BUDGET_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'ERP_FINANCE_GL_PORT',
    targetSystem: 'Corporate ERP / General Ledger',
    direction: 'Passive Contract Only (Zero Financial Transactions)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'E_PROCUREMENT_PORT',
    targetSystem: 'Corporate E-Procurement System',
    direction: 'Passive Contract Only (Zero Purchase Orders)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'CORPORATE_RKAP_PORT',
    targetSystem: 'Corporate RKAP / Annual Budget System',
    direction: 'Passive Export Contract Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'ASSET_DEPRECIATION_PORT',
    targetSystem: 'Fixed Asset Register & Depreciation Interface',
    direction: 'Passive Reference Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
] as const;
