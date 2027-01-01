/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Inspection & Maintenance Management Contracts, Layered Backward-Compatible RBAC,
 * Federated Read-Only Defect View (Zero Duplication of Inc. 03–04),
 * Single Consistent Asset Status Model, Independent Return-to-Service (RTS) Rules,
 * & Passive External Ports.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero mutation to Inc. 01–04 contracts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero duplication of Inc. 03/04 defect registers (read-only federation only!).
 * - Zero invented maintenance intervals, official checklists, or actual CGK standards.
 * - NEVER returns an asset to SERVICEABLE without independent RTS verification (SoD).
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

export const OPS_MAINTENANCE_SCHEMA_VERSION = 'cr-ops-maintenance-v1.0';

export const OPS_MAINTENANCE_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN INTERVAL, CHECKLIST RESMI, ATAU RIWAYAT PEMELIHARAAN CGK)';

export const OPS_MAINTENANCE_CATEGORY_DISCLAIMER =
  'PENDING_REGULATORY_BASELINE — Increment 05 tidak menetapkan interval inspeksi/pemeliharaan resmi atau menyimpulkan kepatuhan PKP-PK (REG-SYNC-01).';

export const OPS_DEFECT_FEDERATION_NOTE =
  'ZERO-DUPLICATION: Daftar defek diproyeksikan read-only dari register kanonis Inc. 03 (Armada) & Inc. 04 (Peralatan/Karantina) tanpa tabel defek duplikat.';

export const OPS_MAINTENANCE_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'ops.fleet.defects (Register Defek Armada Kanonis — Inc. 03 Read-Only)',
  'ops.equipment_agent.defects (Register Defek & Karantina Peralatan — Inc. 04 Read-Only)',
  'ops.master_data (Stasiun, Kelas Aset, Kode Kelaikan, Cost Center — Inc. 01 Read-Only)',
  'ops.personnel (Profil Teknisi / Verifikator Sintetis — Inc. 02 Read-Only)',
  'documents.technical_manual (Repositori PDF Manual Teknis — DocumentService)',
  'aep.exercise_resource (Aktivitas Latihan — CR-AEP-001)',
] as const;

export type OpsAssetKind = 'vehicle' | 'equipment';

export type OpsInspectionType = 'daily' | 'periodic';

export type OpsInspectionOutcome = 'pass' | 'pass_with_note' | 'fail_blocks_service';

export type OpsMaintenanceKind = 'preventive' | 'corrective';

export type OpsWorkOrderPriority = 'low' | 'medium' | 'high' | 'critical';

export type OpsWorkOrderStatus =
  | 'open'
  | 'in_progress'
  | 'awaiting_parts'
  | 'pending_rts_verification'
  | 'closed_rts_approved'
  | 'cancelled';

export type OpsFunctionalTestKind =
  | 'functional_test'
  | 'calibration'
  | 'hydrostatic_placeholder';

export type OpsFunctionalTestOutcome = 'pass' | 'fail' | 'conditional';

export type OpsRtsDecisionStatus =
  | 'pending_independent_review'
  | 'approved_rts'
  | 'rejected_keep_oos';

/**
 * Single consistent status synthesized read-only across Inc. 03/04 base status
 * plus Inc. 05 inspections, work orders, failed tests, and RTS verification gates.
 */
export type OpsUnifiedAssetReadinessState =
  | 'serviceable'
  | 'limited'
  | 'held_pending_rts'
  | 'in_maintenance_oos'
  | 'quarantined_blocked'
  | 'unserviceable';

export interface OpsMaintenanceAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_MAINTENANCE_SCHEMA_VERSION;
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
 * Preventive/Periodic Maintenance Schedule Template (versioned, immutable when approved).
 * officialIntervalDays MUST remain null until verified regulatory/OEM source exists.
 */
export interface OpsMaintenanceScheduleRecord extends OpsMaintenanceAuditEnvelope {
  readonly scheduleCode: string; // e.g. SCH-SYN-001
  readonly title: string;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string; // Read-only ref to Inc. 03 vehicle or Inc. 04 equipment
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly maintenanceKind: OpsMaintenanceKind;
  readonly nextDueDatePlaceholder: string | null; // YYYY-MM-DD synthetic placeholder
  readonly officialIntervalDays: null; // Never fabricated!
  readonly intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE';
  readonly checklistPlaceholderNote: string;
  readonly checklistOrigin: 'SYNTHETIC_PLACEHOLDER';
}

export interface OpsInspectionChecklistItem {
  readonly itemCode: string;
  readonly label: string;
  readonly result: 'ok' | 'finding' | 'not_applicable';
  readonly note: string;
}

export interface OpsInspectionRecord {
  readonly inspectionId: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly inspectionType: OpsInspectionType;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly inspectedDate: string; // YYYY-MM-DD
  readonly checklistOrigin: 'SYNTHETIC_PLACEHOLDER';
  readonly intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE';
  readonly checklistItems: readonly OpsInspectionChecklistItem[];
  readonly outcome: OpsInspectionOutcome;
  readonly inspectorPersonnelId: string | null;
  readonly inspectorUid: string;
  readonly inspectorName: string;
  readonly linkedWorkOrderId: string | null;
  readonly note: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly recordedAt: string;
}

export interface OpsWorkOrderRecord {
  readonly workOrderId: string;
  readonly workOrderCode: string; // e.g. WO-SYN-001
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly maintenanceKind: OpsMaintenanceKind;
  readonly priority: OpsWorkOrderPriority;
  readonly status: OpsWorkOrderStatus;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  /**
   * Canonical read-only pointer to Inc. 03 OpsVehicleDefect or Inc. 04 OpsEquipmentDefectQuarantine.
   * ZERO duplicated defect record!
   */
  readonly sourceDefectModule: 'INC03_FLEET' | 'INC04_EQUIPMENT' | null;
  readonly sourceDefectId: string | null;
  readonly sourceDefectReporterUid: string | null;
  readonly scheduleRecordId: string | null;
  readonly summary: string;
  readonly assignedTechnicianPersonnelId: string | null;
  readonly externalRefAvis: string | null; // Passive AVIS ref
  readonly sparePartsRefWhms: string | null; // Passive WHMS ref
  readonly downtimeLogId: string | null;
  readonly rtsVerificationId: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly createdAt: string;
  readonly completedByUid: string | null;
  readonly completedByName: string | null;
  readonly completedAt: string | null;
  readonly completionNote: string;
  readonly updatedAt: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsFunctionalTestRecord {
  readonly testId: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly testKind: OpsFunctionalTestKind;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly performedDate: string; // YYYY-MM-DD
  readonly nextDueDatePlaceholder: string | null;
  readonly intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE';
  readonly outcome: OpsFunctionalTestOutcome;
  readonly measurementNote: string;
  readonly standardReferenceNote: string;
  readonly performedByUid: string;
  readonly performedByName: string;
  readonly linkedWorkOrderId: string | null;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly recordedAt: string;
}

export interface OpsDowntimeLog {
  readonly downtimeId: string;
  readonly airportCode: string;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly workOrderId: string | null;
  readonly reason: string;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly durationHours: number | null;
  readonly recordedByUid: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsRtsVerificationRecord {
  readonly rtsId: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly workOrderId: string;
  readonly workOrderCode: string;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly requestedByUid: string;
  readonly requestedByName: string;
  readonly requestedAt: string;
  readonly requestNote: string;
  readonly blockedByDefectIds: readonly string[];
  readonly blockedByFailedTestIds: readonly string[];
  readonly decision: OpsRtsDecisionStatus;
  readonly restoredTargetStatus: 'serviceable' | 'limited' | null;
  readonly verifiedByUid: string | null;
  readonly verifiedByName: string | null;
  readonly verifiedAt: string | null;
  readonly verificationComment: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

/**
 * Federated read-only view combining Inc. 03 OpsVehicleDefect and Inc. 04 OpsEquipmentDefectQuarantine.
 * NEVER stored as a duplicate table in Inc. 05!
 */
export interface UnifiedDefectViewItem {
  readonly sourceModule: 'INC03_FLEET' | 'INC04_EQUIPMENT';
  readonly sourceDefectId: string;
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly severity: 'low' | 'medium' | 'high' | 'critical';
  readonly sourceStatus: 'open' | 'pending_verification' | 'resolved';
  readonly quarantineOrCategoryTrigger: boolean;
  readonly summary: string;
  readonly reportedByUid: string;
  readonly reportedAt: string;
  readonly linkedWorkOrderIds: readonly string[];
}

export interface UnifiedAssetStatusRow {
  readonly assetKind: OpsAssetKind;
  readonly assetRecordId: string;
  readonly assetLabel: string;
  readonly stationCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly sourceStatus: string; // Direct read-only status from Inc. 03 / Inc. 04
  readonly unifiedState: OpsUnifiedAssetReadinessState;
  readonly readyForOperationalDeployment: boolean;
  readonly openBlockingDefectsCount: number;
  readonly activeWorkOrdersCount: number;
  readonly failedFunctionalTestsCount: number;
  readonly pendingRtsCount: number;
  readonly rtsApprovedOverride: boolean;
  readonly totalDowntimeHours: number;
}

export interface OpsMaintenanceReadOnlyRefs {
  readonly stationsCount: number;
  readonly personnelProfilesCount: number;
  readonly fleetVehiclesCount: number;
  readonly equipmentItemsCount: number;
  readonly inc03DefectsCount: number;
  readonly inc04DefectsCount: number;
}

export interface OpsMaintenanceDashboardSummary {
  readonly banner: string;
  readonly categoryDisclaimer: string;
  readonly defectFederationNote: string;
  readonly referenceDate: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE';
  readonly isActualCompliance: false;
  readonly defectRegisterDuplicated: false;
  readonly totalUnifiedAssets: number;
  readonly assetsReadyCount: number;
  readonly assetsHeldPendingRtsCount: number;
  readonly assetsUnavailableOrQuarantinedCount: number;
  readonly totalInspections: number;
  readonly failedInspectionsCount: number;
  readonly totalSchedules: number;
  readonly approvedSchedulesCount: number;
  readonly openWorkOrdersCount: number;
  readonly pendingRtsVerificationsCount: number;
  readonly federatedOpenDefectsCount: number;
  readonly functionalTestsFailedCount: number;
  readonly activeDowntimeCount: number;
  readonly totalDowntimeHoursRecorded: number;
  readonly unifiedAssetStatuses: readonly UnifiedAssetStatusRow[];
  readonly readOnlyRefs: OpsMaintenanceReadOnlyRefs;
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// STATUS LABELS & LIFECYCLE STATE MACHINES
// ============================================================================

export const OPS_MAINTENANCE_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_WORK_ORDER_STATUS_LABELS: Record<OpsWorkOrderStatus, string> = {
  open: 'Terbuka',
  in_progress: 'Dikerjakan',
  awaiting_parts: 'Menunggu Suku Cadang (WHMS)',
  pending_rts_verification: 'Menunggu Verifikasi RTS (SoD)',
  closed_rts_approved: 'Selesai & RTS Disetujui',
  cancelled: 'Dibatalkan',
};

export const OPS_INSPECTION_TYPE_LABELS: Record<OpsInspectionType, string> = {
  daily: 'Inspeksi Harian',
  periodic: 'Inspeksi Periodik',
};

export const OPS_INSPECTION_OUTCOME_LABELS: Record<OpsInspectionOutcome, string> = {
  pass: 'Lulus (Placeholder)',
  pass_with_note: 'Lulus dengan Catatan',
  fail_blocks_service: 'Gagal (Tahan RTS)',
};

export const OPS_MAINTENANCE_KIND_LABELS: Record<OpsMaintenanceKind, string> = {
  preventive: 'Preventif',
  corrective: 'Korektif',
};

export const OPS_UNIFIED_STATE_LABELS: Record<OpsUnifiedAssetReadinessState, string> = {
  serviceable: 'Serviceable',
  limited: 'Terbatas',
  held_pending_rts: 'Ditahan (Menunggu RTS)',
  in_maintenance_oos: 'Dalam Pemeliharaan (OOS)',
  quarantined_blocked: 'Dikarantina (Blocked)',
  unserviceable: 'Unserviceable',
};

export const OPS_RTS_DECISION_LABELS: Record<OpsRtsDecisionStatus, string> = {
  pending_independent_review: 'Menunggu Verifikasi Independen',
  approved_rts: 'RTS Disetujui (SoD)',
  rejected_keep_oos: 'RTS Ditolak (Tetap OOS)',
};

export const OPS_SCHEDULE_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export const OPS_WORK_ORDER_TRANSITIONS: Record<
  OpsWorkOrderStatus,
  readonly OpsWorkOrderStatus[]
> = {
  open: ['in_progress', 'awaiting_parts', 'cancelled'],
  in_progress: ['awaiting_parts', 'pending_rts_verification', 'cancelled'],
  awaiting_parts: ['in_progress', 'cancelled'],
  pending_rts_verification: ['closed_rts_approved', 'in_progress'],
  closed_rts_approved: [],
  cancelled: [],
};

export function canTransitionScheduleStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_SCHEDULE_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function canTransitionWorkOrderStatus(
  from: OpsWorkOrderStatus,
  to: OpsWorkOrderStatus
): boolean {
  return (OPS_WORK_ORDER_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableScheduleStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedMaintenanceConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsMaintenanceCapability =
  | 'ops.maintenance.read'
  | 'ops.maintenance.restricted_read'
  | 'ops.maintenance.schedule_manage'
  | 'ops.maintenance.schedule_submit'
  | 'ops.maintenance.schedule_approve'
  | 'ops.maintenance.schedule_archive'
  | 'ops.maintenance.schedule_revise'
  | 'ops.maintenance.schedule_rollback'
  | 'ops.maintenance.inspect'
  | 'ops.maintenance.work_order_manage'
  | 'ops.maintenance.functional_test'
  | 'ops.maintenance.rts_approve'
  | 'ops.maintenance.export';

interface OpsMaintenanceCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_MAINTENANCE_RBAC_MATRIX: Record<
  OpsMaintenanceCapability,
  OpsMaintenanceCapabilityRule
> = {
  'ops.maintenance.read': {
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
    description: 'Baca jadwal pemeliharaan, inspeksi, work order, defek terfederasi, downtime, dan RTS.',
  },
  'ops.maintenance.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca catatan pemeliharaan/inspeksi berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.maintenance.schedule_manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & ubah draf jadwal pemeliharaan sintetis.',
  },
  'ops.maintenance.schedule_submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf jadwal pemeliharaan ke tinjauan independen.',
  },
  'ops.maintenance.schedule_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak jadwal pemeliharaan (SoD wajib; tanpa proxy documents.delete).',
  },
  'ops.maintenance.schedule_archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan jadwal pemeliharaan secara immutable.',
  },
  'ops.maintenance.schedule_revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) dari jadwal pemeliharaan disetujui.',
  },
  'ops.maintenance.schedule_rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan versi historis jadwal pemeliharaan sebagai draf baru (v+1).',
  },
  'ops.maintenance.inspect': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat hasil inspeksi harian/periodik sintetis.',
  },
  'ops.maintenance.work_order_manage': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Kelola Work Order, pencatatan downtime, dan pengajuan verifikasi RTS.',
  },
  'ops.maintenance.functional_test': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat uji fungsi & kalibrasi sintetis.',
  },
  'ops.maintenance.rts_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Persetujuan independen Return-to-Service (SoD wajib terhadap pembuat/pelaksana/pelapor).',
  },
  'ops.maintenance.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV pemeliharaan & downtime aman (formula-injection neutralized).',
  },
};

export function hasOpsMaintenanceCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsMaintenanceCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_MAINTENANCE_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE EXTERNAL & READ-ONLY BOUNDARY PORTS (NO NETWORK CALLS)
// ============================================================================

export const OPS_MAINTENANCE_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'AVIS_WORK_ORDER_SYNC',
    targetSystem: 'AVIS (External Maintenance & Asset Records)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'WHMS_SPARE_PARTS_REF',
    targetSystem: 'WHMS (Warehouse & Spare Parts)',
    direction: 'Passive Reference ID Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'INC03_FLEET_DEFECT_FEDERATION',
    targetSystem: 'CR-OPS-001 Increment 03 (Read-Only Canonical Defects)',
    direction: 'Read-Only Zero-Duplication Federation',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
  {
    portName: 'INC04_EQUIPMENT_DEFECT_FEDERATION',
    targetSystem: 'CR-OPS-001 Increment 04 (Read-Only Canonical Defects & Quarantine)',
    direction: 'Read-Only Zero-Duplication Federation',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
] as const;
