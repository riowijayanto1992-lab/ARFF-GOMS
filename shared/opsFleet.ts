/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Vehicle & Fleet Management Contracts, Layered Backward-Compatible RBAC,
 * Passive External Ports, Future Increment 04–06 Interfaces (Not Implemented),
 * & Honest Non-Compliance Baseline Rules.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero duplication of CR-AEP-001 exercise resources or documentTaxonomy manuals.
 * - Zero fabricated CGK fleet counts, tank capacities, discharge rates, or RFF Category claims.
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

export const OPS_FLEET_SCHEMA_VERSION = 'cr-ops-fleet-v1.0';

export const OPS_FLEET_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN ARMADA, KAPASITAS, ATAU KONDISI RESMI CGK)';

export const OPS_FLEET_CATEGORY_DISCLAIMER =
  'PENDING_REGULATORY_BASELINE — Increment 03 tidak menyimpulkan pemenuhan kategori PKP-PK sebelum standar resmi diverifikasi (REG-SYNC-01).';

export const OPS_FLEET_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'aep.exercise_resource (vehicle_synthetic for Drills — CR-AEP-001)',
  'documents.vehicle_manual (Technical Manual PDF Repository — DocumentService)',
  'ops.master_data (station, vehicle_type, serviceability_code — Inc. 01 Read-Only)',
  'ops.personnel (Personnel Profiles & Shift Assignments — Inc. 02 Read-Only)',
] as const;

export type OpsVehicleStatus =
  | 'serviceable'
  | 'limited'
  | 'unserviceable'
  | 'out_of_service';

export type OpsUsagePurpose =
  | 'standby_check'
  | 'operational_run'
  | 'training_placeholder'
  | 'maintenance_test';

export type OpsDefectSeverity = 'low' | 'medium' | 'high' | 'critical';

export type OpsDefectStatus = 'open' | 'pending_verification' | 'resolved';

export type OpsRffCategoryEvaluationState = 'PENDING_REGULATORY_BASELINE';

export interface OpsFleetAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_FLEET_SCHEMA_VERSION;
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
 * Operational Vehicle Record (all actual capacities/specs nullable by default).
 */
export interface OpsVehicleRecord extends OpsFleetAuditEnvelope {
  readonly callSign: string; // e.g. SYN-FLT-01
  readonly assetCode: string; // e.g. AST-SYNTH-001
  readonly vehicleTypeCode: string; // Read-only ref to Inc. 01 vehicle_type.code
  readonly stationCode: string; // Read-only ref to Inc. 01 station.code
  readonly baySlot: string; // Unique active bay slot per station (conflict checked)
  readonly serviceabilityCode: string; // Read-only ref to Inc. 01 serviceability_code.code
  readonly operationalStatus: OpsVehicleStatus;
  readonly assignedPersonnelId: string | null; // Optional read-only ref to Inc. 02 profile
  readonly assignedEmployeeCode: string | null;
  readonly odometerKm: number;
  readonly engineHours: number;
  readonly fuelLevelPercent: number; // 0..100
  readonly specs: {
    readonly chassisSpecNote: string;
    readonly pumpSpecNote: string;
    readonly dischargeRateNote: string;
    readonly specStatus: 'PENDING_INTERNAL_CGK_SOURCE' | 'SYNTHETIC_PLACEHOLDER';
  };
  /**
   * Extinguishing agent tank capacities MUST remain null until official verified source exists.
   */
  readonly capacities: {
    readonly waterCapacityLiters: number | null;
    readonly foamCapacityLiters: number | null;
    readonly dryChemicalCapacityKg: number | null;
    readonly capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE' | 'SYNTHETIC_PLACEHOLDER';
  };
  readonly extAssetRefAvis: string | null; // Passive AVIS reference ID only
  readonly vehicleNote: string;
}

export interface OpsVehicleUsageLog {
  readonly usageLogId: string;
  readonly vehicleRecordId: string;
  readonly callSign: string;
  readonly airportCode: string;
  readonly purpose: OpsUsagePurpose;
  readonly odometerStartKm: number;
  readonly odometerEndKm: number;
  readonly engineHoursStart: number;
  readonly engineHoursEnd: number;
  readonly fuelAddedLiters: number;
  readonly fuelLevelAfterPercent: number;
  readonly operatorPersonnelId: string | null;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly recordedAt: string;
  readonly note: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsVehicleDefect {
  readonly defectId: string;
  readonly vehicleRecordId: string;
  readonly callSign: string;
  readonly airportCode: string;
  readonly severity: OpsDefectSeverity;
  readonly status: OpsDefectStatus;
  readonly summary: string;
  readonly triggersCategoryReview: boolean;
  readonly previousVehicleStatus: OpsVehicleStatus;
  readonly resultingVehicleStatus: OpsVehicleStatus;
  readonly reportedByUid: string;
  readonly reportedByName: string;
  readonly reportedAt: string;
  readonly verificationSubmittedByUid: string | null;
  readonly verifiedByUid: string | null;
  readonly verifiedByName: string | null;
  readonly verifiedAt: string | null;
  readonly verificationComment: string;
  readonly linkedWorkOrderRef: string | null; // Future Inc. 06 passive reference
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsFleetReadOnlyRefs {
  readonly stationsCount: number;
  readonly vehicleTypesCount: number;
  readonly serviceabilityCodesCount: number;
  readonly personnelProfilesCount: number;
}

export interface OpsFleetReadinessSummary {
  readonly banner: string;
  readonly categoryDisclaimer: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly rffCategoryEvaluationState: OpsRffCategoryEvaluationState;
  readonly isActualCompliance: false;
  readonly totalVehicles: number;
  readonly approvedVehicles: number;
  readonly statusCounts: Record<OpsVehicleStatus, number>;
  readonly openDefectsCount: number;
  readonly criticalDefectsCount: number;
  readonly pendingVerificationDefectsCount: number;
  readonly capacityVerificationPendingCount: number;
  readonly totalUsageLogs: number;
  readonly stationAllocation: Array<{
    readonly stationCode: string;
    readonly vehicleCount: number;
    readonly serviceableCount: number;
    readonly unavailableCount: number;
  }>;
  readonly readOnlyRefs: OpsFleetReadOnlyRefs;
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// STATUS LABELS & LIFECYCLE STATE MACHINE
// ============================================================================

export const OPS_FLEET_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_VEHICLE_STATUS_LABELS: Record<OpsVehicleStatus, string> = {
  serviceable: 'Serviceable',
  limited: 'Terbatas (Limited)',
  unserviceable: 'Unserviceable',
  out_of_service: 'Out of Service',
};

export const OPS_USAGE_PURPOSE_LABELS: Record<OpsUsagePurpose, string> = {
  standby_check: 'Uji Siaga',
  operational_run: 'Operasional',
  training_placeholder: 'Simulasi Latihan',
  maintenance_test: 'Uji Pemeliharaan',
};

export const OPS_DEFECT_SEVERITY_LABELS: Record<OpsDefectSeverity, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
};

export const OPS_DEFECT_STATUS_LABELS: Record<OpsDefectStatus, string> = {
  open: 'Terbuka',
  pending_verification: 'Menunggu Verifikasi (SoD)',
  resolved: 'Selesai Diverifikasi',
};

export const OPS_FLEET_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionOpsFleetStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_FLEET_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableOpsFleetStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedOpsFleetConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

export function isVehicleUsableForOperationalRun(status: OpsVehicleStatus): boolean {
  return status === 'serviceable' || status === 'limited';
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsFleetCapability =
  | 'ops.fleet.read'
  | 'ops.fleet.restricted_read'
  | 'ops.fleet.manage'
  | 'ops.fleet.submit'
  | 'ops.fleet.approve'
  | 'ops.fleet.archive'
  | 'ops.fleet.revise'
  | 'ops.fleet.rollback'
  | 'ops.fleet.usage_log'
  | 'ops.fleet.defect_report'
  | 'ops.fleet.defect_verify'
  | 'ops.fleet.export';

interface OpsFleetCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_FLEET_RBAC_MATRIX: Record<OpsFleetCapability, OpsFleetCapabilityRule> = {
  'ops.fleet.read': {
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
    description: 'Baca register armada sintetis, kapasitas, penggunaan, dan defek (L1/L2).',
  },
  'ops.fleet.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca data armada berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.fleet.manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & ubah draf register armada dan penempatan pos.',
  },
  'ops.fleet.submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf armada ke tinjauan independen.',
  },
  'ops.fleet.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak armada (SoD wajib: maker !== checker; tanpa proxy documents.delete).',
  },
  'ops.fleet.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan catatan armada secara immutable.',
  },
  'ops.fleet.revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) dari armada yang telah disetujui.',
  },
  'ops.fleet.rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan versi historis armada sebagai draf baru (v+1) teraudit.',
  },
  'ops.fleet.usage_log': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat odometer, jam mesin, dan bahan bakar kendaraan (monotonik).',
  },
  'ops.fleet.defect_report': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Laporkan defek atau ketidaklaikan kendaraan.',
  },
  'ops.fleet.defect_verify': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Verifikasi penutupan defek / pemulihan kelaikan (SoD: reporter !== verifier).',
  },
  'ops.fleet.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV register armada aman (formula-injection neutralized).',
  },
};

export function hasOpsFleetCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsFleetCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_FLEET_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// FUTURE INCREMENT 04–06 INTERFACES (CONTRACT ONLY — NOT IMPLEMENTED)
// ============================================================================

export type FutureContractStatus = 'CONTRACT_ONLY_NOT_IMPLEMENTED';

/** Increment 04 — Equipment mounted on fleet vehicles (NOT IMPLEMENTED). */
export interface Inc04EquipmentAttachmentPort {
  readonly portName: 'INC04_EQUIPMENT_ATTACHMENT';
  readonly status: FutureContractStatus;
  listAttachedEquipmentRefs(vehicleRecordId: string): Promise<readonly string[]>;
}

/** Increment 05 — Extinguishing agent tank batches & ledger (NOT IMPLEMENTED). */
export interface Inc05AgentTankLedgerPort {
  readonly portName: 'INC05_AGENT_TANK_LEDGER';
  readonly status: FutureContractStatus;
  getTankLedgerSummaryRef(vehicleRecordId: string): Promise<{
    readonly vehicleRecordId: string;
    readonly ledgerStatus: 'NOT_IMPLEMENTED';
  }>;
}

/** Increment 06 — Inspections, Defects-to-WO & RTS verification (NOT IMPLEMENTED). */
export interface Inc06InspectionWorkOrderPort {
  readonly portName: 'INC06_INSPECTION_WORK_ORDER';
  readonly status: FutureContractStatus;
  getLinkedWorkOrderRef(defectId: string): Promise<string | null>;
}

export const OPS_FLEET_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'AVIS_ASSET_INSPECTION',
    targetSystem: 'AVIS (External Asset/Inspection Telemetry)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'WHMS_MATERIAL_REFERENCE',
    targetSystem: 'WHMS (Warehouse & Spare Parts)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'INC04_EQUIPMENT_ATTACHMENT',
    targetSystem: 'CR-OPS-001 Increment 04 (Not Authorized)',
    direction: 'Future Contract Interface Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
  {
    portName: 'INC05_AGENT_TANK_LEDGER',
    targetSystem: 'CR-OPS-001 Increment 05 (Not Authorized)',
    direction: 'Future Contract Interface Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
  {
    portName: 'INC06_INSPECTION_WORK_ORDER',
    targetSystem: 'CR-OPS-001 Increment 06 (Not Authorized)',
    direction: 'Future Contract Interface Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
] as const;

export function createFutureInc04Stub(): Inc04EquipmentAttachmentPort {
  return {
    portName: 'INC04_EQUIPMENT_ATTACHMENT',
    status: 'CONTRACT_ONLY_NOT_IMPLEMENTED',
    async listAttachedEquipmentRefs() {
      return [];
    },
  };
}

export function createFutureInc05Stub(): Inc05AgentTankLedgerPort {
  return {
    portName: 'INC05_AGENT_TANK_LEDGER',
    status: 'CONTRACT_ONLY_NOT_IMPLEMENTED',
    async getTankLedgerSummaryRef(vehicleRecordId: string) {
      return { vehicleRecordId, ledgerStatus: 'NOT_IMPLEMENTED' };
    },
  };
}

export function createFutureInc06Stub(): Inc06InspectionWorkOrderPort {
  return {
    portName: 'INC06_INSPECTION_WORK_ORDER',
    status: 'CONTRACT_ONLY_NOT_IMPLEMENTED',
    async getLinkedWorkOrderRef() {
      return null;
    },
  };
}
