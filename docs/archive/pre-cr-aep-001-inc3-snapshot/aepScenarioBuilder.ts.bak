/**
 * ARFF CORE — CR-AEP-001 Increment 02
 * Exercise Scenario Builder Contracts, Versioning, Approval Workflow,
 * Granular Backward-Compatible RBAC, & Pure Validation Helpers.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · Synthetic Only · AI API DISABLED · USD 0.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
  type AepSourceVerificationStatus,
  type ScenarioComplexityLevel,
} from './aepMasterData.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_SCENARIO_AI_DISABLED_NOTICE =
  'AI API DISABLED — Penyusunan skenario manual/sintetis saja (bukan keputusan operasional darurat).';

export type AepScenarioWorkflowStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'superseded'
  | 'archived';

export type AepScenarioAiMode = 'DISABLED_SYNTHETIC_MANUAL';

export type AepScenarioAlertPhase =
  | 'local_standby'
  | 'full_emergency'
  | 'aircraft_accident'
  | 'facility_emergency'
  | 'non_aircraft_event';

export type AepScenarioTimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type AepScenarioWeatherCondition =
  | 'clear_optimum'
  | 'rain_wet_surface'
  | 'low_visibility'
  | 'strong_crosswind'
  | 'synthetic_other';

export type AepChronologyPhase =
  | 'notifikasi'
  | 'aktivasi'
  | 'mobilisasi'
  | 'operasi_awal'
  | 'koordinasi'
  | 'stabilisasi'
  | 'evaluasi_penutupan';

export type AepAgencyParticipationRole =
  | 'lead'
  | 'supporting'
  | 'coordination'
  | 'observer';

export interface AepScenarioSourceReference {
  readonly refCode: string;
  readonly title: string;
  readonly verificationStatus: AepSourceVerificationStatus;
  readonly citationNote: string;
}

export interface AepChronologyStep {
  readonly stepId: string;
  readonly sequenceNo: number;
  readonly offsetMinutes: number;
  readonly phase: AepChronologyPhase;
  readonly title: string;
  readonly description: string;
  readonly responsibleRoleCode: string;
  readonly expectedCoordinationNote: string;
}

export interface AepScenarioAgencyAssignment {
  readonly agencyCode: string;
  readonly participationRole: AepAgencyParticipationRole;
  readonly responsibilityNote: string;
}

export interface AepScenarioPersonnelRequirement {
  readonly exerciseRoleCode: string;
  readonly syntheticHeadcount: number | null;
  readonly assignmentNote: string;
}

export interface AepScenarioResourceRequirement {
  readonly resourceCode: string;
  readonly syntheticQuantityLabel: string;
  readonly readinessConstraint: string;
}

/**
 * Complete 6-section Exercise Scenario Builder payload anchored to
 * Increment 01 Master Data codes (strictly SYNTHETIC).
 */
export interface AepExerciseScenarioPayload {
  // 1. Identitas, jenis & tujuan latihan
  readonly scenarioCode: string;
  readonly title: string;
  readonly summary: string;
  readonly exerciseTypeCode: string;
  readonly classificationCode: string;
  readonly objectiveCodes: readonly string[];
  readonly sourceReferences: readonly AepScenarioSourceReference[];

  // 2. Jenis keadaan darurat & referensi pesawat
  readonly emergencyCategoryCode: string;
  readonly alertPhase: AepScenarioAlertPhase;
  readonly aircraftReferenceCode: string | null;
  readonly syntheticHazardNotes: string;

  // 3. Lokasi, waktu, cuaca & kondisi awal
  readonly locationCode: string;
  readonly simulatedDateLabel: string;
  readonly simulatedLocalTime: string;
  readonly timeOfDay: AepScenarioTimeOfDay;
  readonly weatherCondition: AepScenarioWeatherCondition;
  readonly visibilityNote: string;
  readonly windNote: string;
  readonly initialConditions: string;

  // 4. Kronologi skenario latihan
  readonly chronology: readonly AepChronologyStep[];

  // 5. Instansi, personel & kebutuhan sumber daya
  readonly agencyAssignments: readonly AepScenarioAgencyAssignment[];
  readonly personnelRequirements: readonly AepScenarioPersonnelRequirement[];
  readonly resourceRequirements: readonly AepScenarioResourceRequirement[];

  // 6. Durasi, kompleksitas & kriteria evaluasi
  readonly durationMinutes: number;
  readonly complexityLevel: ScenarioComplexityLevel;
  readonly evaluationCriteriaCodes: readonly string[];
  readonly manualResponseBenchmarkNote: string | null;
  readonly safetyBoundariesNote: string;
}

export interface AepScenarioVersionRecord extends AepExerciseScenarioPayload {
  readonly scenarioId: string;
  readonly versionGroupId: string;
  readonly versionNumber: number;
  readonly draftRevision: number;
  readonly parentScenarioId: string | null;
  readonly supersedesScenarioId: string | null;
  readonly changeSummary: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly aiMode: AepScenarioAiMode;
  readonly syntheticBanner: string;
  readonly aiNotice: string;
  readonly status: AepScenarioWorkflowStatus;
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

export const AEP_SCENARIO_STATUS_TRANSITIONS: Record<
  AepScenarioWorkflowStatus,
  readonly AepScenarioWorkflowStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['superseded', 'archived'],
  rejected: ['draft', 'archived'],
  superseded: ['archived'],
  archived: [],
};

export const AEP_SCENARIO_STATUS_LABELS: Record<AepScenarioWorkflowStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  superseded: 'Digantikan Versi Baru',
  archived: 'Diarsipkan',
};

export const AEP_CHRONOLOGY_PHASE_LABELS: Record<AepChronologyPhase, string> = {
  notifikasi: 'Notifikasi Awal',
  aktivasi: 'Aktivasi Komando',
  mobilisasi: 'Mobilisasi Simulasi',
  operasi_awal: 'Operasi Awal',
  koordinasi: 'Koordinasi Lintas Unit',
  stabilisasi: 'Stabilisasi',
  evaluasi_penutupan: 'Evaluasi & Penutupan',
};

export const AEP_WEATHER_LABELS: Record<AepScenarioWeatherCondition, string> = {
  clear_optimum: 'Cerah / Kondisi Optimum (Sintetis)',
  rain_wet_surface: 'Hujan / Permukaan Basah (Sintetis)',
  low_visibility: 'Jarak Pandang Terbatas (Sintetis)',
  strong_crosswind: 'Angin Samping Kencang (Sintetis)',
  synthetic_other: 'Kondisi Sintetis Lainnya',
};

export const AEP_TIME_OF_DAY_LABELS: Record<AepScenarioTimeOfDay, string> = {
  dawn: 'Dini Hari / Subuh',
  day: 'Siang Hari',
  dusk: 'Senja',
  night: 'Malam Hari',
};

export const AEP_ALERT_PHASE_LABELS: Record<AepScenarioAlertPhase, string> = {
  local_standby: 'Local Standby',
  full_emergency: 'Full Emergency',
  aircraft_accident: 'Aircraft Accident',
  facility_emergency: 'Facility Emergency',
  non_aircraft_event: 'Non-Aircraft Event',
};

export const AEP_AGENCY_PARTICIPATION_LABELS: Record<AepAgencyParticipationRole, string> = {
  lead: 'Koordinator Utama',
  supporting: 'Unit Pendukung',
  coordination: 'Koordinasi Eksternal',
  observer: 'Pengamat',
};

export const AEP_COMPLEXITY_LABELS: Record<ScenarioComplexityLevel, string> = {
  basic: 'Dasar (Basic)',
  intermediate: 'Menengah (Intermediate)',
  advanced: 'Lanjut (Advanced)',
};

export function canTransitionScenarioStatus(
  from: AepScenarioWorkflowStatus,
  to: AepScenarioWorkflowStatus
): boolean {
  return (AEP_SCENARIO_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

const CONFIDENTIALITY_RANK: Record<ConfidentialityLevel, number> = {
  L1_PUBLIC: 1,
  L2_INTERNAL: 2,
  L3_RESTRICTED: 3,
  L4_CONFIDENTIAL: 4,
};

export function confidentialityRank(level: ConfidentialityLevel): number {
  return CONFIDENTIALITY_RANK[level] ?? 4;
}

export function isHigherOrEqualConfidentiality(
  actual: ConfidentialityLevel,
  minimumRequired: ConfidentialityLevel
): boolean {
  return confidentialityRank(actual) >= confidentialityRank(minimumRequired);
}

export function isRestrictedScenarioConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE SCENARIO BUILDER RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepScenarioCapability =
  | 'aep.scenario.read'
  | 'aep.scenario.create'
  | 'aep.scenario.edit_draft'
  | 'aep.scenario.submit'
  | 'aep.scenario.approve'
  | 'aep.scenario.approve_executive'
  | 'aep.scenario.archive'
  | 'aep.scenario.export'
  | 'aep.scenario.restricted_read';

interface AepScenarioCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_SCENARIO_RBAC_MATRIX: Record<AepScenarioCapability, AepScenarioCapabilityRule> = {
  'aep.scenario.read': {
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
    description: 'Baca skenario latihan non-terbatas sesuai ruang lingkup bandara.',
  },
  'aep.scenario.create': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Susun draf baru atau buat versi revisi skenario latihan sintetis.',
  },
  'aep.scenario.edit_draft': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Sunting isi skenario berstatus draft atau rejected.',
  },
  'aep.scenario.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan draf skenario ke antrean tinjauan independen.',
  },
  'aep.scenario.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak skenario (wajib mematuhi SoD: maker/submitter !== reviewer).',
  },
  'aep.scenario.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan tingkat pimpinan untuk klasifikasi skenario yang mewajibkan executive approval.',
  },
  'aep.scenario.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan versi skenario (immutable, tanpa penghapusan permanen).',
  },
  'aep.scenario.export': {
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
    description: 'Ekspor ringkasan skenario CSV yang sudah disanitasi formula injection.',
  },
  'aep.scenario.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca skenario berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
};

export function hasAepScenarioCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepScenarioCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_SCENARIO_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

export interface ChronologyValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

/**
 * Validates sequence integrity, non-decreasing offsets, and duration bounds
 * for a scenario chronology timeline (shared by server & preview).
 */
export function validateChronology(
  chronology: readonly AepChronologyStep[],
  durationMinutes: number
): ChronologyValidationResult {
  const errors: string[] = [];
  if (chronology.length === 0) {
    errors.push('Kronologi skenario wajib memiliki minimal 1 tahapan.');
    return { valid: false, errors };
  }

  const seenSequences = new Set<number>();
  const seenStepIds = new Set<string>();
  const sorted = [...chronology].sort((a, b) => a.sequenceNo - b.sequenceNo);
  let prevOffset = -1;

  for (const step of sorted) {
    if (seenStepIds.has(step.stepId)) {
      errors.push(`ID tahapan kronologi duplikat: "${step.stepId}".`);
    }
    seenStepIds.add(step.stepId);

    if (seenSequences.has(step.sequenceNo)) {
      errors.push(`Nomor urut kronologi duplikat: ${step.sequenceNo}.`);
    }
    seenSequences.add(step.sequenceNo);

    if (step.offsetMinutes < 0) {
      errors.push(`Tahap #${step.sequenceNo}: waktu T+${step.offsetMinutes} tidak boleh negatif.`);
    }
    if (step.offsetMinutes > durationMinutes) {
      errors.push(
        `Tahap #${step.sequenceNo}: waktu T+${step.offsetMinutes} mnt melebihi durasi latihan (${durationMinutes} mnt).`
      );
    }
    if (prevOffset >= 0 && step.offsetMinutes < prevOffset) {
      errors.push(
        `Tahap #${step.sequenceNo}: waktu T+${step.offsetMinutes} mnt tidak boleh mundur dari tahap sebelumnya (T+${prevOffset} mnt).`
      );
    }
    prevOffset = step.offsetMinutes;
  }

  return { valid: errors.length === 0, errors };
}

export function neutraliseCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
