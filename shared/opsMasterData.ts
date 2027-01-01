/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Operational Master Data Contracts, Layered Backward-Compatible RBAC,
 * Lifecycle State Machine, Passive External Integration Ports & Anti-Duplication Rules.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero duplication of the 10 CR-AEP-001 exercise master data domains.
 * - Zero fabricated CGK fleet counts, tank capacities, discharge rates, or staffing numbers.
 * - External integration ports (CR-AEP-001, ARFF ACADEMY, WHMS, AVIS) are passive only.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';

export const OPS_MASTER_SCHEMA_VERSION = 'cr-ops-master-v1.0';

export const OPS_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN DATA RESMI CGK / BUKAN KEPUTUSAN OPERASIONAL)';

export type OpsDataOrigin = 'SYNTHETIC';

export type OpsSourceVerificationStatus =
  | 'SYNTHETIC_PLACEHOLDER'
  | 'VERIFIED_PUBLIC_STANDARD'
  | 'PENDING_INTERNAL_CGK_SOURCE';

export type OpsMasterApprovalStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

/**
 * 6 Operational Master Data domains strictly disjoint from CR-AEP-001 exercise domains.
 */
export type OpsMasterDomain =
  | 'station'
  | 'vehicle_type'
  | 'equipment_class'
  | 'agent_type'
  | 'serviceability_code'
  | 'cost_center';

export const OPS_MASTER_DOMAINS: readonly OpsMasterDomain[] = [
  'station',
  'vehicle_type',
  'equipment_class',
  'agent_type',
  'serviceability_code',
  'cost_center',
] as const;

export const OPS_MASTER_DOMAIN_LABELS: Record<OpsMasterDomain, string> = {
  station: 'Stasiun & Pos Operasional',
  vehicle_type: 'Tipe / Peran Armada PKP-PK',
  equipment_class: 'Kelas Peralatan Penyelamatan',
  agent_type: 'Jenis Bahan Pemadam',
  serviceability_code: 'Kode Status Kelaikan',
  cost_center: 'Pusat Biaya Operasional',
};

/**
 * Existing CR-AEP-001 exercise master domains explicitly excluded to prevent duplication.
 */
export const OPS_EXCLUDED_AEP_DOMAINS: readonly string[] = [
  'exercise_type',
  'emergency_category',
  'aircraft_reference',
  'exercise_location',
  'agency',
  'exercise_role',
  'exercise_resource',
  'training_objective',
  'evaluation_criteria',
  'scenario_classification',
] as const;

export const OPS_MASTER_STATUS_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export interface OpsAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_MASTER_SCHEMA_VERSION;
  readonly domain: OpsMasterDomain;
  readonly code: string;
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

export type OpsStationZoneType =
  | 'main_station_placeholder'
  | 'satellite_station_placeholder'
  | 'command_post_placeholder'
  | 'agent_depot_placeholder';

export interface OpsStationMaster extends OpsAuditEnvelope {
  readonly domain: 'station';
  readonly name: string;
  readonly zoneType: OpsStationZoneType;
  readonly operationalStatus: 'active_placeholder' | 'standby_placeholder' | 'inactive_placeholder';
  readonly coverageNote: string;
}

export type OpsVehicleRoleGroup =
  | 'major_foam_tender'
  | 'rapid_intervention'
  | 'command_vehicle'
  | 'water_nurse'
  | 'rescue_support'
  | 'command_support';

export interface OpsVehicleTypeMaster extends OpsAuditEnvelope {
  readonly domain: 'vehicle_type';
  readonly name: string;
  readonly roleGroup: OpsVehicleRoleGroup;
  readonly description: string;
  readonly capacityReferenceNote: string; // Never fabricate CGK tank sizes
  readonly maintenanceClass: 'heavy_special' | 'medium_tactical' | 'light_command' | 'support';
}

export type OpsEquipmentGroup =
  | 'forcible_entry'
  | 'hydraulic_rescue'
  | 'breathing_apparatus'
  | 'thermal_detection'
  | 'ppe_protective'
  | 'medical_triage'
  | 'communications';

export interface OpsEquipmentClassMaster extends OpsAuditEnvelope {
  readonly domain: 'equipment_class';
  readonly name: string;
  readonly equipmentGroup: OpsEquipmentGroup;
  readonly description: string;
  readonly inspectionCycleNote: string;
  readonly requiresCalibration: boolean;
}

export type OpsAgentCategory = 'water' | 'principal_foam' | 'complementary';

export interface OpsAgentTypeMaster extends OpsAuditEnvelope {
  readonly domain: 'agent_type';
  readonly name: string;
  readonly agentCategory: OpsAgentCategory;
  readonly unitOfMeasure: 'liter' | 'kilogram';
  readonly standardReferenceNote: string; // Pending PR-DJPU 06/2026 & Doc 9137 Part 1 clause verification
  readonly tracksExpiryDate: boolean;
  readonly tracksQualityTest: boolean;
}

export type OpsReadinessImpact = 'full' | 'degraded' | 'unavailable';

export interface OpsServiceabilityCodeMaster extends OpsAuditEnvelope {
  readonly domain: 'serviceability_code';
  readonly label: string;
  readonly readinessImpact: OpsReadinessImpact;
  readonly description: string;
  readonly requiresSupervisorAck: boolean;
  readonly triggersRemissionCheck: boolean;
}

export type OpsBudgetCategory =
  | 'maintenance'
  | 'extinguishing_agent'
  | 'equipment'
  | 'station_facility'
  | 'operational_support';

export interface OpsCostCenterMaster extends OpsAuditEnvelope {
  readonly domain: 'cost_center';
  readonly name: string;
  readonly budgetCategory: OpsBudgetCategory;
  readonly fiscalScopeNote: string;
  readonly activeFlag: boolean;
}

export type OpsMasterRecord =
  | OpsStationMaster
  | OpsVehicleTypeMaster
  | OpsEquipmentClassMaster
  | OpsAgentTypeMaster
  | OpsServiceabilityCodeMaster
  | OpsCostCenterMaster;

// ============================================================================
// LIFECYCLE STATE MACHINE (APPROVED & ARCHIVED ARE STRICTLY IMMUTABLE)
// ============================================================================

export const OPS_MASTER_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'], // Content immutable; updates MUST create a new version (v+1)
  rejected: ['draft', 'archived'],
  archived: [], // Terminal immutable state
};

export function canTransitionOpsMasterStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_MASTER_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableOpsMasterStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedOpsConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsMasterCapability =
  | 'ops.master.read'
  | 'ops.master.restricted_read'
  | 'ops.master.manage'
  | 'ops.master.submit'
  | 'ops.master.approve'
  | 'ops.master.archive'
  | 'ops.master.revise'
  | 'ops.master.rollback'
  | 'ops.master.export';

interface OpsCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_MASTER_RBAC_MATRIX: Record<OpsMasterCapability, OpsCapabilityRule> = {
  'ops.master.read': {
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
    description: 'Baca master data operasional non-terbatas (L1/L2) sesuai airportScope.',
  },
  'ops.master.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'planning_budget_officer',
    ],
    description: 'Baca master data operasional berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.master.manage': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'planning_budget_officer',
    ],
    description:
      'Buat & ubah draf master data operasional (planning_budget_officer terbatas pada cost_center).',
  },
  'ops.master.submit': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'planning_budget_officer',
    ],
    description: 'Ajukan draf master data operasional ke antrean tinjauan independen.',
  },
  'ops.master.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description:
      'Setujui atau tolak master data operasional (SoD wajib: maker !== checker; tanpa proxy documents.delete).',
  },
  'ops.master.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan master data operasional secara immutable (tanpa penghapusan permanen).',
  },
  'ops.master.revise': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'planning_budget_officer',
    ],
    description: 'Buat revisi versi baru (v+1) dari catatan yang telah disetujui.',
  },
  'ops.master.rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan payload versi historis sebagai versi draf baru (v+1) yang teraudit.',
  },
  'ops.master.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) sesuai hak kerahasiaan.',
  },
};

export function hasOpsMasterCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsMasterCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_MASTER_RBAC_MATRIX[capability];
  if (!rule) return false;
  // Defense in depth: check BOTH canonical frozen role permissions AND principal permissions
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

export function isRoleAllowedForOpsDomainManage(role: RoleCode, domain: OpsMasterDomain): boolean {
  if (role === 'planning_budget_officer') {
    return domain === 'cost_center';
  }
  return ['system_administrator', 'department_head', 'arff_supervisor'].includes(role);
}

// ============================================================================
// PASSIVE EXTERNAL INTEGRATION PORTS (CONTRACT DEFINED — NOT INTEGRATED)
// Zero outbound network calls, zero runtime dependencies, zero AI API.
// ============================================================================

export type ExternalPortStatus = 'CONTRACT_DEFINED_NOT_INTEGRATED';

export interface QualificationStatusSnapshot {
  readonly employeeCode: string;
  readonly competencyCode: string;
  readonly validityStatus: 'valid' | 'expiring' | 'expired' | 'unknown';
  readonly expiresAt: string | null;
}

export interface QualificationStatusPort {
  readonly portName: 'ARFF_ACADEMY_QUALIFICATION';
  readonly status: ExternalPortStatus;
  getQualificationStatus(employeeCode: string): Promise<QualificationStatusSnapshot | null>;
}

export interface MaterialStockReferencePort {
  readonly portName: 'WHMS_MATERIAL_REFERENCE';
  readonly status: ExternalPortStatus;
  lookupItemReference(whmsItemRef: string): Promise<{ itemRef: string; status: 'unavailable' }>;
}

export interface ExternalAssetInspectionPort {
  readonly portName: 'AVIS_ASSET_INSPECTION';
  readonly status: ExternalPortStatus;
  lookupExternalAsset(extAssetRefAvis: string): Promise<{ assetRef: string; status: 'unavailable' }>;
}

export interface OpsReadinessSnapshotPort {
  readonly portName: 'CR_AEP_001_READONLY_SNAPSHOT';
  readonly status: ExternalPortStatus;
  getMasterDomainCounts(airportCode: string): Promise<Record<OpsMasterDomain, number>>;
}

export interface PassivePortDescriptor {
  readonly portName: string;
  readonly targetSystem: string;
  readonly direction: string;
  readonly status: ExternalPortStatus;
  readonly networkCallsAllowed: false;
}

export const OPS_PASSIVE_INTEGRATION_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'CR_AEP_001_READONLY_SNAPSHOT',
    targetSystem: 'CR-AEP-001 (Internal Exercise Modules)',
    direction: 'CR-OPS-001 → CR-AEP-001 (Read-Only)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'ARFF_ACADEMY_QUALIFICATION',
    targetSystem: 'ARFF ACADEMY (Training & Licensing)',
    direction: 'ARFF ACADEMY → CR-OPS-001 (Optional Read)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'WHMS_MATERIAL_REFERENCE',
    targetSystem: 'WHMS (Warehouse & Procurement)',
    direction: 'Bidirectional Passive Reference ID',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'AVIS_ASSET_INSPECTION',
    targetSystem: 'AVIS (External Asset/Inspection)',
    direction: 'Bidirectional Passive Reference ID',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
] as const;
