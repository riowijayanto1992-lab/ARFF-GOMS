/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * ARFF Category Reference Register, Deterministic Operational Readiness Engine,
 * Resource Gap & Degradation Monitoring, Layered Backward-Compatible RBAC,
 * & Passive External Integration Ports.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero mutation to Inc. 01–05 contracts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero fabricated minimum standards, categories, tank capacities, or actual CGK data.
 * - Without a verified regulatory baseline, assessments MUST return:
 *     INDETERMINATE — PENDING_REGULATORY_BASELINE.
 * - Synthetic statuses are NEVER official operational readiness declarations.
 * - NEVER automates official airport category changes or operational decisions.
 * - Strictly prevents double-counting, unserviceable assets, expired agents, & ineligible personnel.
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
import type { OpsLicenseValidityStatus, OpsPersonnelProfile } from './opsPersonnel.ts';
import type { OpsVehicleRecord } from './opsFleet.ts';
import {
  isAgentBatchCountedInReserveReadiness,
  isEquipmentReadyForDeployment,
  type OpsAgentBatchRecord,
  type OpsEquipmentRecord,
} from './opsEquipmentAgent.ts';
import type {
  OpsFunctionalTestRecord,
  OpsInspectionRecord,
  OpsRtsVerificationRecord,
  UnifiedAssetStatusRow,
  UnifiedDefectViewItem,
} from './opsMaintenance.ts';

export const OPS_READINESS_SCHEMA_VERSION = 'cr-ops-readiness-v1.0';

export const OPS_READINESS_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN DEKLARASI KESIAPAN OPERASIONAL ATAU KATEGORI RESMI CGK)';

export const OPS_READINESS_REGULATORY_DISCLAIMER =
  'INDETERMINATE — PENDING_REGULATORY_BASELINE: PR-DJPU 06/2026, ICAO Annex 14, dan Doc 9137 Part 1 hanya berlaku setelah verifikasi sumber & klausul resmi melalui CR terpisah (REG-SYNC-01).';

export const OPS_READINESS_NO_AUTOMATION_NOTE =
  'NON-AUTOMATED ADVISORY ONLY: Mesin readiness tidak pernah mengubah kategori PKP-PK resmi bandara atau mengambil keputusan operasional secara otomatis.';

export const OPS_READINESS_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'ops.master_data (Inc. 01 — Read-Only Reference)',
  'ops.personnel (Inc. 02 — Read-Only Personnel & License Summaries)',
  'ops.fleet (Inc. 03 — Read-Only Vehicles & Separate Tank Capacity Bucket)',
  'ops.equipment_agent (Inc. 04 — Read-Only Equipment & Bulk Reserve Agent Batches)',
  'ops.maintenance (Inc. 05 — Read-Only Unified Asset Status, Federated Defects & RTS)',
  'aep.compliance (shared/aepCompliance.ts — Frozen, Untouched)',
] as const;

export type OpsOperationalReadinessStatus =
  | 'READY'
  | 'DEGRADED'
  | 'NOT_READY'
  | 'INDETERMINATE';

export type OpsReadinessPillarKey =
  | 'personnel'
  | 'fleet'
  | 'equipment'
  | 'extinguishing_agent'
  | 'inspection_maintenance';

export type OpsBaselineVerificationState =
  | 'PENDING_REGULATORY_BASELINE'
  | 'VERIFIED_CLAUSE_REF'
  | 'SYNTHETIC_SCENARIO_ONLY';

export type OpsReadinessAssessmentMode =
  | 'REGULATORY_FAIL_CLOSED'
  | 'SYNTHETIC_SCENARIO_ONLY';

export type OpsReadinessGapSeverity = 'none' | 'advisory' | 'degraded' | 'critical' | 'unknown';

export interface OpsCategoryThresholdSpec {
  readonly minEligiblePersonnel: number | null;
  readonly minReadyVehicles: number | null;
  readonly minReadyEquipment: number | null;
  readonly minBulkWaterLiters: number | null;
  readonly minBulkFoamLiters: number | null;
  readonly minBulkDryChemicalKg: number | null;
  readonly maxOpenCriticalDefects: number | null;
  readonly maxFailedFunctionalTests: number | null;
}

export const EMPTY_CATEGORY_THRESHOLDS: OpsCategoryThresholdSpec = {
  minEligiblePersonnel: null,
  minReadyVehicles: null,
  minReadyEquipment: null,
  minBulkWaterLiters: null,
  minBulkFoamLiters: null,
  minBulkDryChemicalKg: null,
  maxOpenCriticalDefects: null,
  maxFailedFunctionalTests: null,
};

export interface OpsReadinessAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_READINESS_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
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

/**
 * ARFF Category Reference Register Record (versioned, immutable when approved/archived).
 * Thresholds MUST remain null until verified clause citation is provided!
 */
export interface OpsArffCategoryReferenceRecord extends OpsReadinessAuditEnvelope {
  readonly categoryRefCode: string; // e.g. REF-ARFF-CAT-PENDING
  readonly title: string;
  readonly targetCategoryLabel: string; // e.g. 'PENDING_REGULATORY_BASELINE' (never fabricated CGK category)
  readonly verificationState: OpsBaselineVerificationState;
  readonly sourceDocumentRef: string | null; // e.g. PR-DJPU 06/2026 (only when verified)
  readonly verifiedClauseRef: string | null; // Specific clause citation required for VERIFIED_CLAUSE_REF
  readonly verifiedByRefNote: string | null;
  readonly thresholds: OpsCategoryThresholdSpec;
  readonly autoChangesAirportCategory: false;
  readonly notes: string;
}

export interface OpsSourceTraceEntry {
  readonly sourceModule:
    | 'INC01_MASTER_DATA'
    | 'INC02_PERSONNEL'
    | 'INC03_FLEET'
    | 'INC04_EQUIPMENT_AGENT'
    | 'INC05_MAINTENANCE'
    | 'INC06_CATEGORY_REF';
  readonly entityType: string;
  readonly countedIds: readonly string[];
  readonly excludedIds: readonly string[];
  readonly exclusionReasons: readonly string[];
}

export interface OpsPillarReadinessResult {
  readonly pillar: OpsReadinessPillarKey;
  readonly label: string;
  readonly status: OpsOperationalReadinessStatus;
  readonly reasonCode: string;
  readonly summary: string;
  readonly metrics: Record<string, number | boolean | string | null>;
  readonly traces: readonly OpsSourceTraceEntry[];
}

export interface OpsResourceGapItem {
  readonly gapId: string;
  readonly pillar: OpsReadinessPillarKey;
  readonly metricKey: string;
  readonly metricLabel: string;
  readonly unit: string;
  readonly availableValue: number;
  readonly requiredValue: number | null;
  readonly gapValue: number | null; // Negative means shortfall
  readonly severity: OpsReadinessGapSeverity;
  readonly status: OpsOperationalReadinessStatus;
  readonly sourceTraceSummary: string;
}

export interface OpsReadinessAssessmentRecord {
  readonly assessmentId: string;
  readonly assessmentCode: string;
  readonly schemaVersion: typeof OPS_READINESS_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly referenceDate: string; // YYYY-MM-DD
  readonly assessmentMode: OpsReadinessAssessmentMode;
  readonly categoryRefRecordId: string;
  readonly categoryRefCode: string;
  readonly categoryRefVersion: number;
  readonly categoryRefSha256: string | null;
  readonly baselineVerificationState: OpsBaselineVerificationState;
  readonly overallStatus: OpsOperationalReadinessStatus;
  readonly overallReasonCode: string;
  readonly overallSummary: string;
  readonly declarationStatus:
    | 'PENDING_REGULATORY_BASELINE_NOT_DECLARED'
    | 'SYNTHETIC_SCENARIO_ONLY_NOT_OFFICIAL_READINESS'
    | 'ADVISORY_ONLY_NOT_OFFICIAL_DECLARATION';
  readonly isOfficialCategoryDeclaration: false;
  readonly autoChangesAirportCategory: false;
  readonly isActualCompliance: false;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly doubleCountingPreventedCount: number;
  readonly excludedVehiclesCount: number;
  readonly excludedEquipmentCount: number;
  readonly excludedAgentBatchesCount: number;
  readonly ineligiblePersonnelCount: number;
  readonly unverifiedLicenseCount: number;
  readonly pillars: readonly OpsPillarReadinessResult[];
  readonly gaps: readonly OpsResourceGapItem[];
  readonly snapshotSha256: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly createdAt: string;
  readonly reviewStatus: 'pending_review' | 'acknowledged' | 'rejected';
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
}

export interface OpsReadinessReadOnlyRefs {
  readonly stationsCount: number;
  readonly personnelTotalCount: number;
  readonly vehiclesTotalCount: number;
  readonly equipmentTotalCount: number;
  readonly agentBatchesTotalCount: number;
  readonly federatedDefectsTotalCount: number;
  readonly pendingRtsTotalCount: number;
}

export interface OpsReadinessDashboardSummary {
  readonly banner: string;
  readonly regulatoryDisclaimer: string;
  readonly noAutomationNote: string;
  readonly referenceDate: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isOfficialCategoryDeclaration: false;
  readonly autoChangesAirportCategory: false;
  readonly isActualCompliance: false;
  readonly latestRegulatoryStatus: OpsOperationalReadinessStatus;
  readonly latestRegulatoryReasonCode: string;
  readonly categoryReferencesTotal: number;
  readonly approvedCategoryReferencesCount: number;
  readonly verifiedBaselineCount: number;
  readonly assessmentsTotal: number;
  readonly pendingReviewAssessmentsCount: number;
  readonly liveRegulatoryPreview: OpsReadinessAssessmentRecord;
  readonly readOnlyRefs: OpsReadinessReadOnlyRefs;
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// STATUS & PILLAR LABELS
// ============================================================================

export const OPS_READINESS_STATUS_LABELS: Record<OpsOperationalReadinessStatus, string> = {
  READY: 'READY (Skenario / Advisory)',
  DEGRADED: 'DEGRADED (Terdegradasi)',
  NOT_READY: 'NOT_READY (Tidak Siap)',
  INDETERMINATE: 'INDETERMINATE',
};

export const OPS_READINESS_PILLAR_LABELS: Record<OpsReadinessPillarKey, string> = {
  personnel: 'Kesiapan Personel',
  fleet: 'Kesiapan Armada',
  equipment: 'Kesiapan Peralatan',
  extinguishing_agent: 'Kesiapan Bahan Pemadam',
  inspection_maintenance: 'Inspeksi & Pemeliharaan',
};

export const OPS_BASELINE_STATE_LABELS: Record<OpsBaselineVerificationState, string> = {
  PENDING_REGULATORY_BASELINE: 'PENDING_REGULATORY_BASELINE',
  VERIFIED_CLAUSE_REF: 'VERIFIED_CLAUSE_REF',
  SYNTHETIC_SCENARIO_ONLY: 'SYNTHETIC_SCENARIO_ONLY',
};

export const OPS_CATEGORY_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_CATEGORY_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionCategoryRefStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_CATEGORY_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableCategoryRefStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedReadinessConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

// ============================================================================
// DETERMINISTIC READINESS ENGINE (PURE, BROWSER-SAFE, FAIL-CLOSED)
// ============================================================================

export interface ReadinessEvaluationInput {
  readonly referenceDate: string;
  readonly assessmentMode: OpsReadinessAssessmentMode;
  readonly categoryRef: Pick<
    OpsArffCategoryReferenceRecord,
    | 'recordId'
    | 'categoryRefCode'
    | 'version'
    | 'approvalStatus'
    | 'verificationState'
    | 'sourceDocumentRef'
    | 'verifiedClauseRef'
    | 'thresholds'
  >;
  readonly personnelProfiles: readonly Pick<
    OpsPersonnelProfile,
    'recordId' | 'employeeCode' | 'approvalStatus' | 'availabilityStatus'
  >[];
  readonly licenseSummaries: readonly {
    readonly personnelId: string;
    readonly validityStatus: OpsLicenseValidityStatus;
  }[];
  readonly vehicles: readonly Pick<
    OpsVehicleRecord,
    'recordId' | 'callSign' | 'approvalStatus' | 'operationalStatus'
  >[];
  readonly equipment: readonly Pick<
    OpsEquipmentRecord,
    | 'recordId'
    | 'assetTag'
    | 'approvalStatus'
    | 'serviceabilityStatus'
    | 'inspectionDueDate'
    | 'calibrationDueDate'
    | 'hydrostaticTestDueDate'
  >[];
  readonly agentBatches: readonly Pick<
    OpsAgentBatchRecord,
    | 'batchId'
    | 'batchCode'
    | 'agentCategory'
    | 'stockLocationClass'
    | 'batchStatus'
    | 'expiryDate'
    | 'quantityOnHand'
    | 'qualityTestStatus'
  >[];
  readonly unifiedAssetStatuses: readonly Pick<
    UnifiedAssetStatusRow,
    'assetKind' | 'assetRecordId' | 'assetLabel' | 'unifiedState' | 'readyForOperationalDeployment'
  >[];
  readonly federatedDefects: readonly Pick<
    UnifiedDefectViewItem,
    'sourceModule' | 'sourceDefectId' | 'severity' | 'sourceStatus' | 'quarantineOrCategoryTrigger'
  >[];
  readonly inspections: readonly Pick<OpsInspectionRecord, 'inspectionId' | 'outcome'>[];
  readonly functionalTests: readonly Pick<OpsFunctionalTestRecord, 'testId' | 'outcome'>[];
  readonly rtsVerifications: readonly Pick<OpsRtsVerificationRecord, 'rtsId' | 'decision'>[];
}

export interface DeterministicReadinessOutput {
  readonly overallStatus: OpsOperationalReadinessStatus;
  readonly overallReasonCode: string;
  readonly overallSummary: string;
  readonly declarationStatus: OpsReadinessAssessmentRecord['declarationStatus'];
  readonly doubleCountingPreventedCount: number;
  readonly excludedVehiclesCount: number;
  readonly excludedEquipmentCount: number;
  readonly excludedAgentBatchesCount: number;
  readonly ineligiblePersonnelCount: number;
  readonly unverifiedLicenseCount: number;
  readonly pillars: readonly OpsPillarReadinessResult[];
  readonly gaps: readonly OpsResourceGapItem[];
}

function worstStatus(
  statuses: readonly OpsOperationalReadinessStatus[]
): OpsOperationalReadinessStatus {
  if (statuses.includes('INDETERMINATE')) return 'INDETERMINATE';
  if (statuses.includes('NOT_READY')) return 'NOT_READY';
  if (statuses.includes('DEGRADED')) return 'DEGRADED';
  return 'READY';
}

function buildGap(
  gapId: string,
  pillar: OpsReadinessPillarKey,
  metricKey: string,
  metricLabel: string,
  unit: string,
  availableValue: number,
  requiredValue: number | null,
  sourceTraceSummary: string,
  isUpperBound = false
): OpsResourceGapItem {
  if (requiredValue === null) {
    return {
      gapId,
      pillar,
      metricKey,
      metricLabel,
      unit,
      availableValue,
      requiredValue: null,
      gapValue: null,
      severity: 'unknown',
      status: 'INDETERMINATE',
      sourceTraceSummary,
    };
  }
  if (isUpperBound) {
    const excess = availableValue - requiredValue;
    if (excess <= 0) {
      return {
        gapId,
        pillar,
        metricKey,
        metricLabel,
        unit,
        availableValue,
        requiredValue,
        gapValue: 0,
        severity: 'none',
        status: 'READY',
        sourceTraceSummary,
      };
    }
    return {
      gapId,
      pillar,
      metricKey,
      metricLabel,
      unit,
      availableValue,
      requiredValue,
      gapValue: -excess,
      severity: 'critical',
      status: 'NOT_READY',
      sourceTraceSummary,
    };
  }
  const delta = availableValue - requiredValue;
  if (delta >= 0) {
    return {
      gapId,
      pillar,
      metricKey,
      metricLabel,
      unit,
      availableValue,
      requiredValue,
      gapValue: delta,
      severity: 'none',
      status: 'READY',
      sourceTraceSummary,
    };
  }
  const degradedThreshold = requiredValue * 0.75;
  const isCriticalShortfall = availableValue === 0 || availableValue < degradedThreshold;
  return {
    gapId,
    pillar,
    metricKey,
    metricLabel,
    unit,
    availableValue,
    requiredValue,
    gapValue: delta,
    severity: isCriticalShortfall ? 'critical' : 'degraded',
    status: isCriticalShortfall ? 'NOT_READY' : 'DEGRADED',
    sourceTraceSummary,
  };
}

export function isVerifiedRegulatoryBaseline(
  ref: ReadinessEvaluationInput['categoryRef']
): boolean {
  return (
    ref.approvalStatus === 'approved' &&
    ref.verificationState === 'VERIFIED_CLAUSE_REF' &&
    Boolean(ref.sourceDocumentRef && ref.sourceDocumentRef.trim().length > 0) &&
    Boolean(ref.verifiedClauseRef && ref.verifiedClauseRef.trim().length > 0)
  );
}

/**
 * Pure deterministic readiness assessment engine.
 * - Fails closed to INDETERMINATE whenever verified regulatory baseline is missing.
 * - Strictly excludes ineligible personnel, unserviceable/pending-RTS vehicles & equipment,
 *   expired/quarantined/failed-test agent batches, and on-vehicle mirror batches (anti-double-counting).
 */
export function evaluateDeterministicReadiness(
  input: ReadinessEvaluationInput
): DeterministicReadinessOutput {
  const { categoryRef, assessmentMode, referenceDate } = input;
  const unifiedMap = new Map<string, ReadinessEvaluationInput['unifiedAssetStatuses'][number]>();
  for (const row of input.unifiedAssetStatuses) {
    unifiedMap.set(`${row.assetKind}:${row.assetRecordId}`, row);
  }

  const regulatoryBaselineVerified = isVerifiedRegulatoryBaseline(categoryRef);
  const canEvaluateAgainstThresholds =
    assessmentMode === 'SYNTHETIC_SCENARIO_ONLY'
      ? categoryRef.verificationState === 'SYNTHETIC_SCENARIO_ONLY' || regulatoryBaselineVerified
      : regulatoryBaselineVerified;

  // 1. Personnel Readiness (Inc. 02 Read-Only)
  const licenseByPersonnel = new Map<string, OpsLicenseValidityStatus[]>();
  for (const lic of input.licenseSummaries) {
    const arr = licenseByPersonnel.get(lic.personnelId) ?? [];
    arr.push(lic.validityStatus);
    licenseByPersonnel.set(lic.personnelId, arr);
  }
  const eligiblePersonnelIds: string[] = [];
  const excludedPersonnelIds: string[] = [];
  const personnelExclusionReasons: string[] = [];
  let unverifiedLicenseCount = 0;

  for (const p of input.personnelProfiles) {
    const lics = licenseByPersonnel.get(p.recordId) ?? [];
    const hasExpired = lics.includes('expired');
    const hasUnavailable =
      lics.length === 0 || lics.includes('STATUS_UNAVAILABLE') || lics.includes('unknown');
    const activeStatus = p.availabilityStatus === 'available' || p.availabilityStatus === 'on_duty';
    const usableRecord = p.approvalStatus !== 'archived' && p.approvalStatus !== 'rejected';

    if (!usableRecord) {
      excludedPersonnelIds.push(p.recordId);
      personnelExclusionReasons.push(`${p.employeeCode}:approval=${p.approvalStatus}`);
    } else if (!activeStatus) {
      excludedPersonnelIds.push(p.recordId);
      personnelExclusionReasons.push(`${p.employeeCode}:availability=${p.availabilityStatus}`);
    } else if (hasExpired) {
      excludedPersonnelIds.push(p.recordId);
      personnelExclusionReasons.push(`${p.employeeCode}:expired_license`);
    } else {
      eligiblePersonnelIds.push(p.recordId);
      if (hasUnavailable) unverifiedLicenseCount++;
    }
  }

  // 2. Fleet Readiness (Inc. 03 reconciled with Inc. 05 Unified Asset Status)
  const readyVehicleIds: string[] = [];
  const limitedVehicleIds: string[] = [];
  const excludedVehicleIds: string[] = [];
  const vehicleExclusionReasons: string[] = [];

  for (const v of input.vehicles) {
    const unified = unifiedMap.get(`vehicle:${v.recordId}`);
    const usableApproval = v.approvalStatus !== 'archived' && v.approvalStatus !== 'rejected';
    const usableInc03 = v.operationalStatus === 'serviceable' || v.operationalStatus === 'limited';
    const readyInc05 = unified ? unified.readyForOperationalDeployment : usableInc03;

    if (!usableApproval) {
      excludedVehicleIds.push(v.recordId);
      vehicleExclusionReasons.push(`${v.callSign}:approval=${v.approvalStatus}`);
    } else if (!usableInc03 || !readyInc05) {
      excludedVehicleIds.push(v.recordId);
      vehicleExclusionReasons.push(
        `${v.callSign}:inc03=${v.operationalStatus},inc05=${unified?.unifiedState ?? 'no_record'}`
      );
    } else {
      readyVehicleIds.push(v.recordId);
      if (v.operationalStatus === 'limited' || unified?.unifiedState === 'limited') {
        limitedVehicleIds.push(v.recordId);
      }
    }
  }

  // 3. Equipment Readiness (Inc. 04 + Inc. 05 Unified Asset Status)
  const readyEquipmentIds: string[] = [];
  const excludedEquipmentIds: string[] = [];
  const equipmentExclusionReasons: string[] = [];

  for (const eq of input.equipment) {
    const inc04Ready = isEquipmentReadyForDeployment(eq, referenceDate);
    const unified = unifiedMap.get(`equipment:${eq.recordId}`);
    const readyInc05 = unified ? unified.readyForOperationalDeployment : inc04Ready;

    if (!inc04Ready || !readyInc05) {
      excludedEquipmentIds.push(eq.recordId);
      equipmentExclusionReasons.push(
        `${eq.assetTag}:inc04=${eq.serviceabilityStatus},inc05=${unified?.unifiedState ?? 'no_record'}`
      );
    } else {
      readyEquipmentIds.push(eq.recordId);
    }
  }

  // 4. Extinguishing Agent Readiness (Inc. 04 ONLY bulk reserve — ZERO double-counting!)
  let readyBulkWaterLiters = 0;
  let readyBulkFoamLiters = 0;
  let readyBulkDryChemicalKg = 0;
  let doubleCountingPreventedCount = 0;
  const countedBatchIds: string[] = [];
  const excludedBatchIds: string[] = [];
  const batchExclusionReasons: string[] = [];

  for (const b of input.agentBatches) {
    if (b.stockLocationClass === 'on_vehicle_mirror_readonly') {
      doubleCountingPreventedCount++;
      excludedBatchIds.push(b.batchId);
      batchExclusionReasons.push(`${b.batchCode}:on_vehicle_mirror_excluded_no_double_count`);
      continue;
    }
    if (!isAgentBatchCountedInReserveReadiness(b, referenceDate)) {
      excludedBatchIds.push(b.batchId);
      batchExclusionReasons.push(
        `${b.batchCode}:status=${b.batchStatus},qa=${b.qualityTestStatus},exp=${b.expiryDate ?? 'none'}`
      );
      continue;
    }
    countedBatchIds.push(b.batchId);
    if (b.agentCategory === 'water') readyBulkWaterLiters += b.quantityOnHand;
    else if (b.agentCategory === 'principal_foam') readyBulkFoamLiters += b.quantityOnHand;
    else readyBulkDryChemicalKg += b.quantityOnHand;
  }

  // 5. Inspection & Maintenance Readiness (Inc. 05 Read-Only)
  const openCriticalDefects = input.federatedDefects.filter(
    (d) => d.sourceStatus !== 'resolved' && (d.severity === 'critical' || d.quarantineOrCategoryTrigger)
  );
  const failedInspections = input.inspections.filter((i) => i.outcome === 'fail_blocks_service');
  const failedFunctionalTests = input.functionalTests.filter((t) => t.outcome === 'fail');
  const pendingRts = input.rtsVerifications.filter((r) => r.decision === 'pending_independent_review');
  const heldPendingRtsAssets = input.unifiedAssetStatuses.filter(
    (a) => a.unifiedState === 'held_pending_rts'
  );

  // Thresholds used strictly when allowed
  const th = canEvaluateAgainstThresholds ? categoryRef.thresholds : EMPTY_CATEGORY_THRESHOLDS;

  const gaps: OpsResourceGapItem[] = [
    buildGap(
      'gap_personnel_eligible',
      'personnel',
      'eligiblePersonnel',
      'Personel Eligible (Siaga/Tersedia, non-expired)',
      'personel',
      eligiblePersonnelIds.length,
      th.minEligiblePersonnel,
      `Inc.02: counted=${eligiblePersonnelIds.length}, excluded=${excludedPersonnelIds.length}`
    ),
    buildGap(
      'gap_fleet_ready',
      'fleet',
      'readyVehicles',
      'Armada Laik Terpadu (Inc. 03 × Inc. 05)',
      'unit',
      readyVehicleIds.length,
      th.minReadyVehicles,
      `Inc.03/05: ready=${readyVehicleIds.length}, limited=${limitedVehicleIds.length}, excluded=${excludedVehicleIds.length}`
    ),
    buildGap(
      'gap_equipment_ready',
      'equipment',
      'readyEquipment',
      'Peralatan Laik (Non-Overdue & Non-Karantina)',
      'unit',
      readyEquipmentIds.length,
      th.minReadyEquipment,
      `Inc.04/05: ready=${readyEquipmentIds.length}, excluded=${excludedEquipmentIds.length}`
    ),
    buildGap(
      'gap_agent_water',
      'extinguishing_agent',
      'bulkWaterLiters',
      'Cadangan Bulk Air (Tanpa Mirror Armada)',
      'liter',
      readyBulkWaterLiters,
      th.minBulkWaterLiters,
      `Inc.04 bulk_reserve_storage only; mirrorExcluded=${doubleCountingPreventedCount}`
    ),
    buildGap(
      'gap_agent_foam',
      'extinguishing_agent',
      'bulkFoamLiters',
      'Cadangan Bulk Busa (Aktif & Lolos Uji)',
      'liter',
      readyBulkFoamLiters,
      th.minBulkFoamLiters,
      `Inc.04 bulk_reserve_storage only; excludedBatches=${excludedBatchIds.length}`
    ),
    buildGap(
      'gap_agent_dry_chem',
      'extinguishing_agent',
      'bulkDryChemicalKg',
      'Cadangan Bulk Serbuk Kering / Pelengkap',
      'kg',
      readyBulkDryChemicalKg,
      th.minBulkDryChemicalKg,
      `Inc.04 bulk_reserve_storage only; excludedBatches=${excludedBatchIds.length}`
    ),
    buildGap(
      'gap_mnt_defects',
      'inspection_maintenance',
      'openCriticalDefects',
      'Defek Kritis Terfederasi Terbuka',
      'defek',
      openCriticalDefects.length,
      th.maxOpenCriticalDefects,
      `Inc.05 federated read-only (Inc.03/04 canonical): openCritical=${openCriticalDefects.length}`,
      true
    ),
    buildGap(
      'gap_mnt_failed_tests',
      'inspection_maintenance',
      'failedFunctionalTests',
      'Uji Fungsi / Kalibrasi Gagal',
      'uji',
      failedFunctionalTests.length,
      th.maxFailedFunctionalTests,
      `Inc.05 functional tests: failed=${failedFunctionalTests.length}, pendingRts=${pendingRts.length}`,
      true
    ),
  ];

  // Pillar status computation (strict fail-closed)
  const personnelGap = gaps[0];
  let personnelStatus: OpsOperationalReadinessStatus = personnelGap.status;
  let personnelReason = canEvaluateAgainstThresholds
    ? 'THRESHOLD_EVALUATED'
    : 'PENDING_REGULATORY_BASELINE';
  if (
    assessmentMode === 'REGULATORY_FAIL_CLOSED' &&
    canEvaluateAgainstThresholds &&
    th.minEligiblePersonnel !== null &&
    th.minEligiblePersonnel > 0 &&
    unverifiedLicenseCount > 0
  ) {
    personnelStatus = 'INDETERMINATE';
    personnelReason = 'UNVERIFIED_LICENSES_FAIL_CLOSED';
  }

  const fleetGap = gaps[1];
  let fleetStatus: OpsOperationalReadinessStatus = fleetGap.status;
  let fleetReason = canEvaluateAgainstThresholds
    ? 'THRESHOLD_EVALUATED'
    : 'PENDING_REGULATORY_BASELINE';
  if (fleetStatus === 'READY' && limitedVehicleIds.length > 0) {
    fleetStatus = 'DEGRADED';
    fleetReason = 'LIMITED_VEHICLE_DEGRADATION';
  }

  const equipmentGap = gaps[2];
  const equipmentStatus: OpsOperationalReadinessStatus = equipmentGap.status;
  const equipmentReason = canEvaluateAgainstThresholds
    ? 'THRESHOLD_EVALUATED'
    : 'PENDING_REGULATORY_BASELINE';

  const agentStatus = worstStatus([gaps[3].status, gaps[4].status, gaps[5].status]);
  const agentReason = canEvaluateAgainstThresholds
    ? 'THRESHOLD_EVALUATED_NO_DOUBLE_COUNTING'
    : 'PENDING_REGULATORY_BASELINE';

  let mntStatus = worstStatus([gaps[6].status, gaps[7].status]);
  let mntReason = canEvaluateAgainstThresholds
    ? 'THRESHOLD_EVALUATED'
    : 'PENDING_REGULATORY_BASELINE';
  if (
    mntStatus === 'READY' &&
    (pendingRts.length > 0 || heldPendingRtsAssets.length > 0 || failedInspections.length > 0)
  ) {
    mntStatus = 'DEGRADED';
    mntReason = 'PENDING_RTS_OR_FAILED_INSPECTION';
  }

  const pillars: OpsPillarReadinessResult[] = [
    {
      pillar: 'personnel',
      label: OPS_READINESS_PILLAR_LABELS.personnel,
      status: personnelStatus,
      reasonCode: personnelReason,
      summary: canEvaluateAgainstThresholds
        ? `${eligiblePersonnelIds.length} eligible (${excludedPersonnelIds.length} dikecualikan, ${unverifiedLicenseCount} lisensi belum terverifikasi).`
        : `INDETERMINATE — ${eligiblePersonnelIds.length} eligible sintetis; standar minimum personel belum diverifikasi (REG-SYNC-01).`,
      metrics: {
        totalPersonnel: input.personnelProfiles.length,
        eligibleCount: eligiblePersonnelIds.length,
        excludedCount: excludedPersonnelIds.length,
        unverifiedLicenseCount,
        requiredMin: th.minEligiblePersonnel,
      },
      traces: [
        {
          sourceModule: 'INC02_PERSONNEL',
          entityType: 'OpsPersonnelProfile',
          countedIds: eligiblePersonnelIds,
          excludedIds: excludedPersonnelIds,
          exclusionReasons: personnelExclusionReasons,
        },
      ],
    },
    {
      pillar: 'fleet',
      label: OPS_READINESS_PILLAR_LABELS.fleet,
      status: fleetStatus,
      reasonCode: fleetReason,
      summary: canEvaluateAgainstThresholds
        ? `${readyVehicleIds.length} laik terpadu (${limitedVehicleIds.length} terbatas, ${excludedVehicleIds.length} dikecualikan).`
        : `INDETERMINATE — ${readyVehicleIds.length} laik sintetis; standar minimum armada belum diverifikasi (REG-SYNC-01).`,
      metrics: {
        totalVehicles: input.vehicles.length,
        readyCount: readyVehicleIds.length,
        limitedCount: limitedVehicleIds.length,
        excludedCount: excludedVehicleIds.length,
        requiredMin: th.minReadyVehicles,
      },
      traces: [
        {
          sourceModule: 'INC03_FLEET',
          entityType: 'OpsVehicleRecord × UnifiedAssetStatus',
          countedIds: readyVehicleIds,
          excludedIds: excludedVehicleIds,
          exclusionReasons: vehicleExclusionReasons,
        },
      ],
    },
    {
      pillar: 'equipment',
      label: OPS_READINESS_PILLAR_LABELS.equipment,
      status: equipmentStatus,
      reasonCode: equipmentReason,
      summary: canEvaluateAgainstThresholds
        ? `${readyEquipmentIds.length} peralatan laik (${excludedEquipmentIds.length} dikecualikan karena karantina/overdue/OOS).`
        : `INDETERMINATE — ${readyEquipmentIds.length} peralatan laik sintetis; standar minimum belum diverifikasi (REG-SYNC-01).`,
      metrics: {
        totalEquipment: input.equipment.length,
        readyCount: readyEquipmentIds.length,
        excludedCount: excludedEquipmentIds.length,
        requiredMin: th.minReadyEquipment,
      },
      traces: [
        {
          sourceModule: 'INC04_EQUIPMENT_AGENT',
          entityType: 'OpsEquipmentRecord × UnifiedAssetStatus',
          countedIds: readyEquipmentIds,
          excludedIds: excludedEquipmentIds,
          exclusionReasons: equipmentExclusionReasons,
        },
      ],
    },
    {
      pillar: 'extinguishing_agent',
      label: OPS_READINESS_PILLAR_LABELS.extinguishing_agent,
      status: agentStatus,
      reasonCode: agentReason,
      summary: canEvaluateAgainstThresholds
        ? `Bulk aktif: Air ${readyBulkWaterLiters} L · Busa ${readyBulkFoamLiters} L · Serbuk ${readyBulkDryChemicalKg} kg (${doubleCountingPreventedCount} mirror armada dikecualikan).`
        : `INDETERMINATE — ${countedBatchIds.length} batch bulk aktif; ${doubleCountingPreventedCount} mirror armada dikecualikan; target minimum belum diverifikasi.`,
      metrics: {
        readyBulkWaterLiters,
        readyBulkFoamLiters,
        readyBulkDryChemicalKg,
        countedBatchCount: countedBatchIds.length,
        excludedBatchCount: excludedBatchIds.length,
        doubleCountingPreventedCount,
        minBulkWaterLiters: th.minBulkWaterLiters,
        minBulkFoamLiters: th.minBulkFoamLiters,
        minBulkDryChemicalKg: th.minBulkDryChemicalKg,
      },
      traces: [
        {
          sourceModule: 'INC04_EQUIPMENT_AGENT',
          entityType: 'OpsAgentBatchRecord (bulk_reserve_storage ONLY)',
          countedIds: countedBatchIds,
          excludedIds: excludedBatchIds,
          exclusionReasons: batchExclusionReasons,
        },
      ],
    },
    {
      pillar: 'inspection_maintenance',
      label: OPS_READINESS_PILLAR_LABELS.inspection_maintenance,
      status: mntStatus,
      reasonCode: mntReason,
      summary: canEvaluateAgainstThresholds
        ? `${openCriticalDefects.length} defek kritis terbuka · ${failedFunctionalTests.length} uji gagal · ${pendingRts.length} RTS menunggu verifikasi.`
        : `INDETERMINATE — ${openCriticalDefects.length} defek kritis terfederasi · ${pendingRts.length} RTS pending; ambang resmi belum diverifikasi.`,
      metrics: {
        openCriticalDefectsCount: openCriticalDefects.length,
        failedInspectionsCount: failedInspections.length,
        failedFunctionalTestsCount: failedFunctionalTests.length,
        pendingRtsCount: pendingRts.length,
        heldPendingRtsAssetsCount: heldPendingRtsAssets.length,
      },
      traces: [
        {
          sourceModule: 'INC05_MAINTENANCE',
          entityType: 'FederatedDefects / RTS / FunctionalTests',
          countedIds: openCriticalDefects.map((d) => d.sourceDefectId),
          excludedIds: [],
          exclusionReasons: [],
        },
      ],
    },
  ];

  const overallStatus = !canEvaluateAgainstThresholds
    ? 'INDETERMINATE'
    : worstStatus(pillars.map((p) => p.status));

  let overallReasonCode = 'PENDING_REGULATORY_BASELINE';
  let overallSummary = OPS_READINESS_REGULATORY_DISCLAIMER;
  let declarationStatus: OpsReadinessAssessmentRecord['declarationStatus'] =
    'PENDING_REGULATORY_BASELINE_NOT_DECLARED';

  if (canEvaluateAgainstThresholds) {
    declarationStatus =
      assessmentMode === 'SYNTHETIC_SCENARIO_ONLY'
        ? 'SYNTHETIC_SCENARIO_ONLY_NOT_OFFICIAL_READINESS'
        : 'ADVISORY_ONLY_NOT_OFFICIAL_DECLARATION';

    if (overallStatus === 'READY') {
      overallReasonCode = 'ALL_PILLARS_MET_ADVISORY';
      overallSummary =
        assessmentMode === 'SYNTHETIC_SCENARIO_ONLY'
          ? 'READY (Simulasi Skenario Sintetis) — Bukan deklarasi kesiapan operasional resmi CGK.'
          : 'READY (Advisory Only) — Seluruh ambang referensi terverifikasi terpenuhi; tidak mengubah kategori resmi bandara.';
    } else if (overallStatus === 'DEGRADED') {
      overallReasonCode = 'RESOURCE_OR_MAINTENANCE_DEGRADATION';
      overallSummary =
        'DEGRADED — Terdapat keterbatasan armada, selisih sebagian, inspeksi gagal, atau RTS tertunda.';
    } else if (overallStatus === 'NOT_READY') {
      overallReasonCode = 'CRITICAL_GAP_OR_OPEN_BLOCKER';
      overallSummary =
        'NOT_READY — Terdapat kekurangan sumber daya kritis atau defek/uji gagal yang menghalangi kesiapan.';
    } else {
      overallReasonCode = 'MISSING_OR_UNVERIFIED_INPUT_FAIL_CLOSED';
      overallSummary =
        'INDETERMINATE — Sebagian parameter ambang atau bukti lisensi belum lengkap/terverifikasi (fail-closed).';
    }
  }

  return {
    overallStatus,
    overallReasonCode,
    overallSummary,
    declarationStatus,
    doubleCountingPreventedCount,
    excludedVehiclesCount: excludedVehicleIds.length,
    excludedEquipmentCount: excludedEquipmentIds.length,
    excludedAgentBatchesCount: excludedBatchIds.length,
    ineligiblePersonnelCount: excludedPersonnelIds.length,
    unverifiedLicenseCount,
    pillars,
    gaps,
  };
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsReadinessCapability =
  | 'ops.readiness.read'
  | 'ops.readiness.restricted_read'
  | 'ops.readiness.category_manage'
  | 'ops.readiness.category_submit'
  | 'ops.readiness.category_approve'
  | 'ops.readiness.category_archive'
  | 'ops.readiness.category_revise'
  | 'ops.readiness.category_rollback'
  | 'ops.readiness.assess'
  | 'ops.readiness.assess_review'
  | 'ops.readiness.export';

interface OpsReadinessCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_READINESS_RBAC_MATRIX: Record<
  OpsReadinessCapability,
  OpsReadinessCapabilityRule
> = {
  'ops.readiness.read': {
    basePermission: 'dashboard.read',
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
    description: 'Baca referensi kategori ARFF, hasil readiness, gap degradasi, dan dashboard.',
  },
  'ops.readiness.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca referensi/assessment berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.readiness.category_manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & ubah draf referensi kategori ARFF (tanpa data CGK rekaan).',
  },
  'ops.readiness.category_submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf referensi kategori ARFF untuk tinjauan independen.',
  },
  'ops.readiness.category_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak referensi kategori ARFF (SoD wajib; tanpa proxy documents.delete).',
  },
  'ops.readiness.category_archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan referensi kategori ARFF secara immutable.',
  },
  'ops.readiness.category_revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) dari referensi kategori ARFF.',
  },
  'ops.readiness.category_rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan versi historis referensi kategori ARFF sebagai draf baru (v+1).',
  },
  'ops.readiness.assess': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
    ],
    description: 'Jalankan penilaian readiness deterministik & simpan snapshot SHA-256.',
  },
  'ops.readiness.assess_review': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Tinjau/akui snapshot readiness secara independen (SoD wajib; advisory only).',
  },
  'ops.readiness.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV penilaian readiness aman (formula-injection neutralized).',
  },
};

export function hasOpsReadinessCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsReadinessCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_READINESS_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE EXTERNAL & GOVERNANCE BOUNDARY PORTS (NO NETWORK CALLS)
// ============================================================================

export const OPS_READINESS_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'REG_SYNC_01_VERIFICATION_PORT',
    targetSystem: 'Verified Regulatory Clause Repository (PR-DJPU 06/2026 / Annex 14 / Doc 9137)',
    direction: 'Passive Reference Only (Separate CR Required)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'DGCA_READINESS_REPORTING_PORT',
    targetSystem: 'External Regulatory Reporting Channel',
    direction: 'Passive Contract Only (No Automated Submission)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'AODB_CATEGORY_DISPLAY_PORT',
    targetSystem: 'Airport Operational Database / NOTAM Display',
    direction: 'Passive Contract Only (No Automated Category Change)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'CR_AEP_001_READINESS_PORT',
    targetSystem: 'CR-AEP-001 Frozen Compliance Boundary',
    direction: 'Read-Only Isolated Boundary (shared/aepCompliance.ts Untouched)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
] as const;
