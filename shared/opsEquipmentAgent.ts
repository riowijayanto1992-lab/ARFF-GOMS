/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Equipment & Extinguishing Agent Management Contracts, Layered Backward-Compatible RBAC,
 * Anti-Double-Counting Rules, Readiness Exclusion Helpers & Passive External Ports.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero mutation to Inc. 01–03 contracts (shared/opsMasterData.ts, shared/opsPersonnel.ts, shared/opsFleet.ts).
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero fabricated CGK quantities, capacities, minimum stocks, or RFF Category claims.
 * - Strictly prevents double-counting between Inc. 03 vehicle tank capacities and Inc. 04 reserve agent stock.
 * - Strictly excludes unserviceable/quarantined equipment and expired/quarantined agent batches from readiness.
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

export const OPS_EQUIPMENT_SCHEMA_VERSION = 'cr-ops-equipment-agent-v1.0';

export const OPS_EQUIPMENT_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN INVENTARIS, STOK, ATAU KONDISI RESMI CGK)';

export const OPS_EQUIPMENT_CATEGORY_DISCLAIMER =
  'PENDING_REGULATORY_BASELINE — Increment 04 tidak menetapkan stok minimum resmi atau menyimpulkan pemenuhan kategori PKP-PK sebelum sumber regulasi diverifikasi (REG-SYNC-01).';

export const OPS_DOUBLE_COUNTING_POLICY_NOTE =
  'ANTI-DOUBLE-COUNTING: Kapasitas tangki kendaraan (Inc. 03) dan persediaan cadangan/bulk (Inc. 04) dihitung pada bucket terpisah. Batch on_vehicle_mirror_readonly dikecualikan dari total cadangan.';

export const OPS_EQUIPMENT_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'aep.exercise_resource (equipment_synthetic for Drills — CR-AEP-001)',
  'documents.equipment_manual (Technical Manual PDF Repository — DocumentService)',
  'ops.master_data (station, equipment_class, agent_type, serviceability_code — Inc. 01 Read-Only)',
  'ops.personnel (Personnel Profiles — Inc. 02 Read-Only)',
  'ops.fleet (Vehicles & Tank Capacity Register — Inc. 03 Read-Only, Separate Bucket)',
] as const;

export type OpsEquipmentCategory =
  | 'rescue_tool'
  | 'firefighting_hose'
  | 'ppe'
  | 'scba'
  | 'thermal_comms'
  | 'medical_triage';

export type OpsEquipmentLocationType =
  | 'station_store'
  | 'vehicle_mounted'
  | 'personnel_assigned';

export type OpsEquipmentServiceability =
  | 'serviceable'
  | 'limited'
  | 'unserviceable'
  | 'quarantined';

export type OpsAgentCategory = 'water' | 'principal_foam' | 'complementary';

export type OpsAgentUnitOfMeasure = 'liter' | 'kilogram';

/**
 * Explicitly distinguishes reserve/bulk storage from read-only mirrors of Inc. 03 vehicle tanks.
 * Only `bulk_reserve_storage` counts toward Inc. 04 reserve totals.
 */
export type OpsAgentStockLocationClass =
  | 'bulk_reserve_storage'
  | 'on_vehicle_mirror_readonly';

export type OpsAgentQualityTestStatus =
  | 'passed_placeholder'
  | 'pending_test'
  | 'failed';

export type OpsAgentBatchStatus =
  | 'active'
  | 'expiring'
  | 'expired'
  | 'quarantined'
  | 'depleted';

export type OpsAgentMovementType =
  | 'receipt'
  | 'issue'
  | 'drill_use'
  | 'incident_use'
  | 'adjustment'
  | 'disposal';

export type OpsMovementApprovalStatus =
  | 'auto_posted'
  | 'pending_approval'
  | 'approved'
  | 'rejected';

export type OpsEquipmentDefectSeverity = 'low' | 'medium' | 'high' | 'critical';

export type OpsEquipmentDefectStatus = 'open' | 'pending_verification' | 'resolved';

export type OpsEquipmentRffEvaluationState = 'PENDING_REGULATORY_BASELINE';

export interface OpsEquipmentAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_EQUIPMENT_SCHEMA_VERSION;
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

export interface OpsEquipmentRecord extends OpsEquipmentAuditEnvelope {
  readonly assetTag: string; // e.g. EQP-SYN-001
  readonly itemName: string;
  readonly equipmentClassCode: string; // Read-only ref to Inc. 01 equipment_class.code
  readonly category: OpsEquipmentCategory;
  readonly isPpeOrScba: boolean;
  readonly locationType: OpsEquipmentLocationType;
  readonly stationCode: string; // Read-only ref to Inc. 01 station.code
  readonly storageBayNote: string;
  readonly vehicleRecordId: string | null; // Optional read-only ref to Inc. 03 vehicle
  readonly vehicleCallSign: string | null;
  readonly assignedPersonnelId: string | null; // Optional read-only ref to Inc. 02 profile
  readonly assignedEmployeeCode: string | null;
  readonly serviceabilityCode: string; // Read-only ref to Inc. 01 serviceability_code.code
  readonly serviceabilityStatus: OpsEquipmentServiceability;
  readonly serialPlaceholder: string; // Synthetic non-real serial tag
  readonly inspectionDueDate: string | null; // YYYY-MM-DD synthetic placeholder
  readonly calibrationDueDate: string | null; // YYYY-MM-DD synthetic placeholder
  readonly hydrostaticTestDueDate: string | null; // SCBA cylinder placeholder
  readonly intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE' | 'SYNTHETIC_PLACEHOLDER';
  readonly extRefWhms: string | null; // Passive WHMS reference only
  readonly extRefAvis: string | null; // Passive AVIS reference only
  readonly equipmentNote: string;
}

export interface OpsAgentBatchRecord {
  readonly batchId: string;
  readonly batchCode: string; // e.g. BTH-SYN-FOAM-01
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly agentTypeCode: string; // Read-only ref to Inc. 01 agent_type.code
  readonly agentCategory: OpsAgentCategory;
  readonly unitOfMeasure: OpsAgentUnitOfMeasure;
  readonly stockLocationClass: OpsAgentStockLocationClass;
  readonly stationCode: string; // Read-only ref to Inc. 01 station.code
  readonly storageZone: string;
  readonly mountedVehicleRecordId: string | null; // Populated only for on_vehicle_mirror_readonly
  readonly mountedVehicleCallSign: string | null;
  readonly quantityOnHand: number;
  /**
   * Minimum regulatory/operational reserve target MUST remain null until verified (REG-SYNC-01).
   */
  readonly minimumReserveTarget: number | null;
  readonly baselineStatus: 'PENDING_REGULATORY_BASELINE';
  readonly receivedDate: string; // YYYY-MM-DD
  readonly expiryDate: string | null; // YYYY-MM-DD (null for non-expiring water placeholders)
  readonly qualityTestStatus: OpsAgentQualityTestStatus;
  readonly batchStatus: OpsAgentBatchStatus;
  readonly whmsItemRef: string | null; // Passive WHMS reference ID only
  readonly note: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Append-only extinguishing agent stock movement ledger.
 * Stock `adjustment` entries require independent maker-checker approval (SoD).
 */
export interface OpsAgentMovementTx {
  readonly txId: string;
  readonly batchId: string;
  readonly batchCode: string;
  readonly airportCode: string;
  readonly movementType: OpsAgentMovementType;
  readonly quantityDelta: number; // Signed delta (+receipt/-issue/etc.)
  readonly balanceBefore: number;
  readonly balanceAfter: number | null; // Null while adjustment is pending_approval
  readonly unitOfMeasure: OpsAgentUnitOfMeasure;
  readonly referenceNote: string;
  readonly targetVehicleRecordId: string | null;
  readonly approvalStatus: OpsMovementApprovalStatus;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly recordedAt: string;
  readonly approvedByUid: string | null;
  readonly approvedByName: string | null;
  readonly approvedAt: string | null;
  readonly approvalComment: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsEquipmentDefectQuarantine {
  readonly defectId: string;
  readonly equipmentRecordId: string;
  readonly assetTag: string;
  readonly airportCode: string;
  readonly severity: OpsEquipmentDefectSeverity;
  readonly status: OpsEquipmentDefectStatus;
  readonly quarantineTriggered: boolean;
  readonly summary: string;
  readonly previousStatus: OpsEquipmentServiceability;
  readonly resultingStatus: OpsEquipmentServiceability;
  readonly reportedByUid: string;
  readonly reportedByName: string;
  readonly reportedAt: string;
  readonly verificationSubmittedByUid: string | null;
  readonly verifiedByUid: string | null;
  readonly verifiedByName: string | null;
  readonly verifiedAt: string | null;
  readonly verificationComment: string;
  readonly linkedWorkOrderRef: string | null; // Passive future Inc. 06 reference
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsEquipmentReadOnlyRefs {
  readonly stationsCount: number;
  readonly equipmentClassesCount: number;
  readonly agentTypesCount: number;
  readonly serviceabilityCodesCount: number;
  readonly personnelProfilesCount: number;
  readonly fleetVehiclesCount: number;
}

export interface OpsReserveAgentBucketRow {
  readonly agentCategory: OpsAgentCategory;
  readonly unitOfMeasure: OpsAgentUnitOfMeasure;
  readonly activeBatchCount: number;
  readonly expiringBatchCount: number;
  readonly excludedExpiredOrQuarantinedBatchCount: number;
  readonly excludedVehicleMirrorBatchCount: number;
  /**
   * Synthetic bulk reserve ONLY (excludes expired, quarantined, depleted, AND vehicle mirrors).
   */
  readonly readyBulkSyntheticQuantity: number;
  readonly minimumReserveTarget: null;
  readonly baselineStatus: 'PENDING_REGULATORY_BASELINE';
}

export interface OpsEquipmentAgentDashboardSummary {
  readonly banner: string;
  readonly categoryDisclaimer: string;
  readonly doubleCountingPolicyNote: string;
  readonly referenceDate: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly rffCategoryEvaluationState: OpsEquipmentRffEvaluationState;
  readonly isActualCompliance: false;
  readonly totalEquipment: number;
  readonly approvedEquipment: number;
  readonly readyEquipmentCount: number;
  readonly excludedUnserviceableEquipmentCount: number;
  readonly overduePpeScbaCount: number;
  readonly equipmentStatusCounts: Record<OpsEquipmentServiceability, number>;
  readonly ppeScbaCount: number;
  readonly openDefectsCount: number;
  readonly quarantinedItemsCount: number;
  readonly pendingVerificationDefectsCount: number;
  readonly totalAgentBatches: number;
  readonly readyAgentBatchCount: number;
  readonly expiringAgentBatchCount: number;
  readonly excludedExpiredAgentBatchCount: number;
  readonly doubleCountingPreventedCount: number;
  readonly pendingAdjustmentApprovalsCount: number;
  readonly reserveInventoryByCategory: readonly OpsReserveAgentBucketRow[];
  /**
   * Strictly separated read-only bucket referencing Inc. 03 fleet vehicle tanks.
   * NEVER summed together with reserveInventoryByCategory!
   */
  readonly vehicleCapacityBucketReadOnly: {
    readonly source: 'CR_OPS_001_INC03_READONLY';
    readonly totalVehiclesVisible: number;
    readonly capacityPendingSourceCount: number;
    readonly summedIntoReserveInventory: false;
  };
  readonly readOnlyRefs: OpsEquipmentReadOnlyRefs;
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// STATUS LABELS & LIFECYCLE STATE MACHINE
// ============================================================================

export const OPS_EQUIPMENT_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_EQUIPMENT_CATEGORY_LABELS: Record<OpsEquipmentCategory, string> = {
  rescue_tool: 'Alat Penyelamatan',
  firefighting_hose: 'Selang & Nozzle',
  ppe: 'APD (PPE)',
  scba: 'SCBA Pernapasan',
  thermal_comms: 'Termal & Komunikasi',
  medical_triage: 'Triase Medis Awal',
};

export const OPS_EQUIPMENT_LOCATION_LABELS: Record<OpsEquipmentLocationType, string> = {
  station_store: 'Gudang Stasiun',
  vehicle_mounted: 'Terpasang di Armada',
  personnel_assigned: 'Dipegang Personel',
};

export const OPS_EQUIPMENT_SERVICEABILITY_LABELS: Record<OpsEquipmentServiceability, string> = {
  serviceable: 'Serviceable',
  limited: 'Terbatas',
  unserviceable: 'Unserviceable',
  quarantined: 'Dikarantina (Blocked)',
};

export const OPS_AGENT_CATEGORY_LABELS: Record<OpsAgentCategory, string> = {
  water: 'Air (Water)',
  principal_foam: 'Konsentrat Busa',
  complementary: 'Serbuk Kering / Pelengkap',
};

export const OPS_AGENT_LOCATION_CLASS_LABELS: Record<OpsAgentStockLocationClass, string> = {
  bulk_reserve_storage: 'Cadangan Bulk (Dihitung)',
  on_vehicle_mirror_readonly: 'Mirror Tangki Armada (Dikecualikan)',
};

export const OPS_AGENT_BATCH_STATUS_LABELS: Record<OpsAgentBatchStatus, string> = {
  active: 'Aktif (Siap)',
  expiring: 'Mendekati Kedaluwarsa',
  expired: 'Kedaluwarsa (Blocked)',
  quarantined: 'Dikarantina (Blocked)',
  depleted: 'Habis',
};

export const OPS_AGENT_MOVEMENT_LABELS: Record<OpsAgentMovementType, string> = {
  receipt: 'Penerimaan',
  issue: 'Pengeluaran',
  drill_use: 'Pakai Latihan (Sintetis)',
  incident_use: 'Pakai Insiden (Sintetis)',
  adjustment: 'Penyesuaian Stok (SoD)',
  disposal: 'Pemusnahan',
};

export const OPS_EQUIPMENT_DEFECT_SEVERITY_LABELS: Record<OpsEquipmentDefectSeverity, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis (Auto-Karantina)',
};

export const OPS_EQUIPMENT_DEFECT_STATUS_LABELS: Record<OpsEquipmentDefectStatus, string> = {
  open: 'Terbuka',
  pending_verification: 'Menunggu Verifikasi (SoD)',
  resolved: 'Selesai Diverifikasi',
};

export const OPS_EQUIPMENT_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionOpsEquipmentStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_EQUIPMENT_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableOpsEquipmentStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedOpsEquipmentConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

export function isEquipmentDueOverdue(
  rec: Pick<OpsEquipmentRecord, 'inspectionDueDate' | 'calibrationDueDate' | 'hydrostaticTestDueDate'>,
  referenceDate: string
): boolean {
  const dates = [rec.inspectionDueDate, rec.calibrationDueDate, rec.hydrostaticTestDueDate].filter(
    (d): d is string => Boolean(d)
  );
  return dates.some((d) => d < referenceDate);
}

/**
 * Blocks unserviceable, quarantined, archived, and overdue items from operational readiness.
 */
export function isEquipmentReadyForDeployment(
  rec: Pick<
    OpsEquipmentRecord,
    | 'approvalStatus'
    | 'serviceabilityStatus'
    | 'inspectionDueDate'
    | 'calibrationDueDate'
    | 'hydrostaticTestDueDate'
  >,
  referenceDate: string
): boolean {
  if (rec.approvalStatus === 'archived' || rec.approvalStatus === 'rejected') return false;
  if (rec.serviceabilityStatus === 'unserviceable' || rec.serviceabilityStatus === 'quarantined') {
    return false;
  }
  if (isEquipmentDueOverdue(rec, referenceDate)) return false;
  return true;
}

export function isAgentBatchExpiredByDate(
  batch: Pick<OpsAgentBatchRecord, 'expiryDate' | 'batchStatus'>,
  referenceDate: string
): boolean {
  if (batch.batchStatus === 'expired') return true;
  if (batch.expiryDate && batch.expiryDate < referenceDate) return true;
  return false;
}

/**
 * Pure helper enforcing BOTH expiry/quarantine blocking AND anti-double-counting.
 */
export function isAgentBatchCountedInReserveReadiness(
  batch: Pick<
    OpsAgentBatchRecord,
    'stockLocationClass' | 'batchStatus' | 'expiryDate' | 'quantityOnHand' | 'qualityTestStatus'
  >,
  referenceDate: string
): boolean {
  if (batch.stockLocationClass !== 'bulk_reserve_storage') return false;
  if (batch.batchStatus === 'quarantined' || batch.batchStatus === 'depleted') return false;
  if (batch.qualityTestStatus === 'failed') return false;
  if (isAgentBatchExpiredByDate(batch, referenceDate)) return false;
  return batch.quantityOnHand > 0;
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsEquipmentCapability =
  | 'ops.equipment.read'
  | 'ops.equipment.restricted_read'
  | 'ops.equipment.manage'
  | 'ops.equipment.submit'
  | 'ops.equipment.approve'
  | 'ops.equipment.archive'
  | 'ops.equipment.revise'
  | 'ops.equipment.rollback'
  | 'ops.equipment.stock_move'
  | 'ops.equipment.stock_adjust_approve'
  | 'ops.equipment.defect_report'
  | 'ops.equipment.defect_verify'
  | 'ops.equipment.export';

interface OpsEquipmentCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_EQUIPMENT_RBAC_MATRIX: Record<
  OpsEquipmentCapability,
  OpsEquipmentCapabilityRule
> = {
  'ops.equipment.read': {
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
    description: 'Baca register peralatan, PPE/SCBA, batch bahan pemadam, dan defek (L1/L2).',
  },
  'ops.equipment.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca peralatan atau bahan pemadam berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.equipment.manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & ubah draf register peralatan serta batch bahan pemadam sintetis.',
  },
  'ops.equipment.submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf peralatan ke tinjauan independen.',
  },
  'ops.equipment.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak peralatan (SoD wajib: maker !== checker; tanpa proxy documents.delete).',
  },
  'ops.equipment.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan catatan peralatan secara immutable.',
  },
  'ops.equipment.revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) dari peralatan yang telah disetujui.',
  },
  'ops.equipment.rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan versi historis peralatan sebagai draf baru (v+1) teraudit.',
  },
  'ops.equipment.stock_move': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat penerimaan, pengeluaran, pemakaian, pemusnahan, atau usulan penyesuaian stok.',
  },
  'ops.equipment.stock_adjust_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak penyesuaian stok bahan pemadam (SoD: pengusul !== penyetuju).',
  },
  'ops.equipment.defect_report': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Laporkan defek peralatan atau pemicu karantina.',
  },
  'ops.equipment.defect_verify': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Verifikasi pelepasan karantina / penutupan defek (SoD: pelapor !== verifier).',
  },
  'ops.equipment.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV register peralatan & stok aman (formula-injection neutralized).',
  },
};

export function hasOpsEquipmentCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsEquipmentCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_EQUIPMENT_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE EXTERNAL & FUTURE CONTRACTS (NO NETWORK CALLS)
// ============================================================================

export const OPS_EQUIPMENT_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'WHMS_INVENTORY_SYNC',
    targetSystem: 'WHMS (Warehouse & Consumables)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'AVIS_EQUIPMENT_INSPECTION',
    targetSystem: 'AVIS (External Asset/Calibration Records)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'INC03_FLEET_CAPACITY_BOUNDARY',
    targetSystem: 'CR-OPS-001 Increment 03 (Read-Only Separate Bucket)',
    direction: 'Read-Only Anti-Double-Counting Boundary',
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
