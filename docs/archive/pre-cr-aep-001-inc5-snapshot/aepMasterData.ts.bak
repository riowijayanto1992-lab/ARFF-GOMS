/**
 * ARFF CORE — CR-AEP-001 Increment 01
 * Emergency Exercise Master Data Contracts, Granular Backward-Compatible RBAC,
 * Lifecycle State Machines, & Synthetic Provenance Safeguards.
 *
 * Non-Production · Synthetic Fixtures Only · Zero New Dependencies · USD 0.
 * Does NOT mutate AUTH-FREEZE V1.0 (shared/rbac.ts, shared/types.ts) or
 * CR-002F Baseline V1.0.
 */
import type {
  AepScenarioCategory,
  AepScenarioLevel,
  AuthenticatedPrincipal,
  ExerciseStatus,
  Permission,
  RoleCode,
} from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';

export const AEP_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN DATA RESMI CGK / BUKAN KEPUTUSAN OPERASIONAL)';

export type AepDataOrigin = 'SYNTHETIC';

export type AepSourceVerificationStatus =
  | 'SYNTHETIC_PLACEHOLDER'
  | 'VERIFIED_PUBLIC_STANDARD'
  | 'PENDING_INTERNAL_CGK_SOURCE';

export type AepMasterApprovalStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepMasterDomain =
  | 'exercise_type'
  | 'emergency_category'
  | 'aircraft_reference'
  | 'exercise_location'
  | 'agency'
  | 'exercise_role'
  | 'exercise_resource'
  | 'training_objective'
  | 'evaluation_criteria'
  | 'scenario_classification';

export interface AepMasterAuditMeta {
  readonly recordId: string;
  readonly domain: AepMasterDomain;
  readonly code: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly sourceVerificationStatus: AepSourceVerificationStatus;
  readonly sourceReferenceNote: string;
  readonly syntheticBanner: string;
  readonly approvalStatus: AepMasterApprovalStatus;
  readonly version: number;
  readonly snapshotSha256: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// ============================================================================
// 1. JENIS LATIHAN & KATEGORI KEADAAN DARURAT
// ============================================================================

export interface ExerciseTypeMaster extends AepMasterAuditMeta {
  readonly domain: 'exercise_type';
  readonly name: string;
  readonly description: string;
  readonly mapsToScenarioLevel: AepScenarioLevel;
  readonly recommendedMaxIntervalMonths: number | null;
  readonly intervalReferenceBasis: string;
  readonly requiresPhysicalMobilization: boolean;
}

export interface EmergencyCategoryMaster extends AepMasterAuditMeta {
  readonly domain: 'emergency_category';
  readonly name: string;
  readonly description: string;
  readonly mapsToScenarioCategory: AepScenarioCategory;
  readonly defaultAlertPhase: 'local_standby' | 'full_emergency' | 'aircraft_accident' | 'facility_emergency' | 'non_aircraft_event';
  readonly defaultConfidentiality: ConfidentialityLevel;
}

// ============================================================================
// 2. AIRCRAFT REFERENCE & LOKASI LATIHAN (SYNTHETIC ONLY — ZERO CGK FLEET FABRICATION)
// ============================================================================

export type AircraftSizeClass = 'narrow_body_synthetic' | 'wide_body_synthetic' | 'turboprop_synthetic' | 'general_aviation_synthetic';

export interface AircraftReferenceMaster extends AepMasterAuditMeta {
  readonly domain: 'aircraft_reference';
  readonly label: string;
  readonly sizeClass: AircraftSizeClass;
  readonly indicativeRffCategoryNote: string;
  readonly syntheticMaxPax: number | null;
  readonly syntheticFuelHazardClass: string;
  readonly notes: string;
}

export type ExerciseLocationZone =
  | 'movement_area_synthetic'
  | 'apron_stand_synthetic'
  | 'terminal_facility_synthetic'
  | 'eoc_tabletop_room_synthetic'
  | 'off_aerodrome_buffer_synthetic';

export interface ExerciseLocationMaster extends AepMasterAuditMeta {
  readonly domain: 'exercise_location';
  readonly name: string;
  readonly zone: ExerciseLocationZone;
  readonly description: string;
  readonly stagingAreaPlaceholder: string;
  readonly accessConstraintNote: string;
}

// ============================================================================
// 3. INSTANSI, PERAN & SUMBER DAYA (SYNTHETIC PLACEHOLDERS — NO REAL CONTACTS)
// ============================================================================

export type AgencyScope = 'internal_airport' | 'external_responder' | 'regulatory_observer' | 'airline_operator';

export interface AgencyMaster extends AepMasterAuditMeta {
  readonly domain: 'agency';
  readonly name: string;
  readonly agencyScope: AgencyScope;
  readonly mandateSummary: string;
  readonly contactPlaceholder: string;
}

export type ExerciseRoleGroup = 'command' | 'controller' | 'player' | 'evaluator' | 'observer' | 'support';

export interface ExerciseRoleMaster extends AepMasterAuditMeta {
  readonly domain: 'exercise_role';
  readonly name: string;
  readonly roleGroup: ExerciseRoleGroup;
  readonly responsibilitiesSummary: string;
  readonly linkedSystemRoleHint: RoleCode | null;
}

export type ExerciseResourceType = 'vehicle_synthetic' | 'equipment_synthetic' | 'communication_synthetic' | 'medical_synthetic' | 'facility_synthetic';

export interface ExerciseResourceMaster extends AepMasterAuditMeta {
  readonly domain: 'exercise_resource';
  readonly name: string;
  readonly resourceType: ExerciseResourceType;
  readonly ownerAgencyCode: string;
  readonly syntheticQuantityNote: string;
  readonly readinessNote: string;
}

// ============================================================================
// 4. TRAINING OBJECTIVES & EVALUATION CRITERIA
// ============================================================================

export interface TrainingObjectiveMaster extends AepMasterAuditMeta {
  readonly domain: 'training_objective';
  readonly title: string;
  readonly statement: string;
  readonly categoryCode: string;
  readonly exerciseTypeCode: string;
  readonly targetRoleCodes: string[];
}

export type EvaluationRatingScale = 'met' | 'partially_met' | 'not_met' | 'not_observed';

export interface EvaluationCriteriaMaster extends AepMasterAuditMeta {
  readonly domain: 'evaluation_criteria';
  readonly title: string;
  readonly description: string;
  readonly objectiveCode: string;
  readonly ratingScale: readonly EvaluationRatingScale[];
  readonly manualResponseBenchmarkNote: string | null;
  readonly requiresFactualEvidence: boolean;
}

// ============================================================================
// 5. SCENARIO CLASSIFICATION & EXERCISE LIFECYCLE
// ============================================================================

export type ScenarioComplexityLevel = 'basic' | 'intermediate' | 'advanced';

export interface ScenarioClassificationMaster extends AepMasterAuditMeta {
  readonly domain: 'scenario_classification';
  readonly name: string;
  readonly description: string;
  readonly complexityLevel: ScenarioComplexityLevel;
  readonly defaultConfidentiality: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly allowedExerciseTypeCodes: string[];
}

export type AepMasterRecord =
  | ExerciseTypeMaster
  | EmergencyCategoryMaster
  | AircraftReferenceMaster
  | ExerciseLocationMaster
  | AgencyMaster
  | ExerciseRoleMaster
  | ExerciseResourceMaster
  | TrainingObjectiveMaster
  | EvaluationCriteriaMaster
  | ScenarioClassificationMaster;

export const AEP_MASTER_DOMAINS: readonly AepMasterDomain[] = [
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

export const AEP_MASTER_STATUS_TRANSITIONS: Record<AepMasterApprovalStatus, readonly AepMasterApprovalStatus[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export interface ExerciseLifecycleStageDef {
  readonly status: ExerciseStatus;
  readonly label: string;
  readonly description: string;
  readonly isTerminal: boolean;
  readonly allowedNext: readonly ExerciseStatus[];
  readonly requiredPreconditions: readonly string[];
}

export const AEP_EXERCISE_LIFECYCLE_MATRIX: readonly ExerciseLifecycleStageDef[] = [
  {
    status: 'terjadwal',
    label: 'Terjadwal',
    description: 'Jadwal latihan telah ditetapkan mengacu pada skenario AEP terverifikasi dan siap dijalankan.',
    isTerminal: false,
    allowedNext: ['berlangsung', 'dibatalkan'],
    requiredPreconditions: ['scenario_exists_not_archived', 'valid_time_range', 'airport_scope_valid'],
  },
  {
    status: 'berlangsung',
    label: 'Berlangsung',
    description: 'Sesi latihan (tabletop/partial/full-scale/drill) sedang aktif dilaksanakan.',
    isTerminal: false,
    allowedNext: ['selesai', 'dibatalkan'],
    requiredPreconditions: ['active_commander_assigned', 'attendance_recording_enabled'],
  },
  {
    status: 'selesai',
    label: 'Selesai',
    description: 'Pelaksanaan latihan selesai; siap dilanjutkan ke Evaluasi, AAR, dan CAPA.',
    isTerminal: true,
    allowedNext: [],
    requiredPreconditions: ['session_closed_by_authorized_actor'],
  },
  {
    status: 'dibatalkan',
    label: 'Dibatalkan',
    description: 'Latihan dibatalkan; pencatatan kehadiran dan perubahan lanjutan terkunci.',
    isTerminal: true,
    allowedNext: [],
    requiredPreconditions: ['cancellation_reason_audited'],
  },
] as const;

export function canTransitionMasterStatus(
  from: AepMasterApprovalStatus,
  to: AepMasterApprovalStatus
): boolean {
  return (AEP_MASTER_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function canTransitionExerciseLifecycle(
  from: ExerciseStatus,
  to: ExerciseStatus
): boolean {
  const stage = AEP_EXERCISE_LIFECYCLE_MATRIX.find((s) => s.status === from);
  return Boolean(stage && stage.allowedNext.includes(to));
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE AEP RBAC POLICY (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepGranularCapability =
  | 'aep.master.read'
  | 'aep.master.manage'
  | 'aep.master.submit'
  | 'aep.master.approve'
  | 'aep.master.archive'
  | 'aep.master.restricted_read'
  | 'aep.objective.manage'
  | 'aep.criteria.manage'
  | 'aep.classification.manage';

interface AepCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

/**
 * Granular capability matrix layered read-only on top of frozen 10 x 18 RBAC.
 * Every capability strictly requires BOTH the base frozen permission AND role eligibility.
 */
export const AEP_GRANULAR_RBAC_MATRIX: Record<AepGranularCapability, AepCapabilityRule> = {
  'aep.master.read': {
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
    description: 'Baca master data latihan darurat non-terbatas sesuai cakupan bandara.',
  },
  'aep.master.manage': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat & ubah draf master data latihan darurat (jenis, kategori, lokasi, pesawat, instansi, peran, sumber daya).',
  },
  'aep.master.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan draf master data ke antrean tinjauan independen.',
  },
  'aep.master.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak master data (wajib mematuhi Segregation of Duties: maker !== checker).',
  },
  'aep.master.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan master data yang telah disetujui atau ditolak (tanpa penghapusan permanen).',
  },
  'aep.master.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca master data berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.objective.manage': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat & ubah draf training objectives.',
  },
  'aep.criteria.manage': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat & ubah draf evaluation criteria.',
  },
  'aep.classification.manage': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Kelola klasifikasi skenario dan tingkat kerahasiaan bawaan.',
  },
};

export function hasAepCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepGranularCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_GRANULAR_RBAC_MATRIX[capability];
  if (!rule) return false;
  // Defense in depth: verify against BOTH principal's granted permissions AND canonical role definition
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

export function isRestrictedMasterConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}
