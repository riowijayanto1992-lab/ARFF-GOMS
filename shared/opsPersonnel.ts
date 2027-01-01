/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Personnel & Shift Management Contracts, Layered Backward-Compatible RBAC,
 * Schedule Overlap Utilities, Passive ARFF ACADEMY Port Reuse & Honest Baseline Rules.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO PII · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero duplication of UserRecord authentication, CR-AEP-001 exercise attendance,
 *   or ARFF ACADEMY training/LMS functions.
 * - Zero fabricated minimum staffing counts, shift rules, or competency requirements.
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
  QualificationStatusPort,
  QualificationStatusSnapshot,
} from './opsMasterData.ts';

export const OPS_PERSONNEL_SCHEMA_VERSION = 'cr-ops-personnel-v1.0';

export const OPS_PERSONNEL_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (TANPA PII / BUKAN DATA PERSONEL ATAU JADWAL RESMI CGK)';

export const OPS_PERSONNEL_NO_BASELINE_NOTICE =
  'PENDING_REGULATORY_BASELINE — Tidak menetapkan standar minimum personel atau persyaratan kompetensi tanpa dokumen resmi terverifikasi (REG-SYNC-01).';

export const OPS_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'auth.users (Account & Login Identity — UserService)',
  'exercises.attendance (Exercise Drill Attendance — CR-AEP-001)',
  'arff_academy.lms (Training, Curriculum & Certification Issuer — ARFF ACADEMY)',
  'ops.master_data (Stations & Reference Taxonomies — CR-OPS-001 Inc. 01 Read-Only)',
] as const;

export type OpsAvailabilityStatus =
  | 'available'
  | 'on_duty'
  | 'off_duty'
  | 'leave_placeholder'
  | 'training_placeholder'
  | 'unavailable_placeholder';

export type OpsAttendanceStatus =
  | 'present'
  | 'late'
  | 'excused'
  | 'absent'
  | 'standby';

export type OpsSwapStatus = 'none' | 'pending_review' | 'approved' | 'rejected';

export type OpsLicenseValidityStatus =
  | 'valid'
  | 'expiring'
  | 'expired'
  | 'unknown'
  | 'STATUS_UNAVAILABLE';

export type OpsReadinessState =
  | 'INCOMPLETE_NO_BASELINE'
  | 'SYNTHETIC_SCENARIO_MET'
  | 'SYNTHETIC_SCENARIO_GAP';

export interface OpsPersonnelAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_PERSONNEL_SCHEMA_VERSION;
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
 * Synthetic Personnel Profile (NO PII: no real name, NIP, email, phone, address, or DOB).
 * Operational assignment only; account credentials remain in frozen UserService.
 */
export interface OpsPersonnelProfile extends OpsPersonnelAuditEnvelope {
  readonly employeeCode: string; // e.g., SYN-PER-001
  readonly displayLabel: string; // e.g., Personel Sintetis A1
  readonly linkedUserUid: string | null; // Optional non-duplicated reference to UserRecord
  readonly pletonCode: string; // e.g., PLT-A
  readonly defaultStationCode: string; // Read-only reference to Inc. 01 station.code
  readonly dutyPositionCode: string; // Reference to OpsDutyPosition.positionCode
  readonly operationalRoleLabel: string; // Generic role descriptor (no competency claim)
  readonly availabilityStatus: OpsAvailabilityStatus;
  readonly assignmentNote: string;
}

/**
 * Operational Duty Position linked read-only to Inc. 01 Station.
 * requiredPerShift is strictly `null` by default (PENDING_REGULATORY_BASELINE).
 */
export interface OpsDutyPosition {
  readonly positionId: string;
  readonly positionCode: string;
  readonly positionLabel: string;
  readonly airportCode: string;
  readonly stationCode: string; // Read-only ref to Inc. 01 station.code
  readonly requiredPerShift: number | null; // Never fabricate CGK minimum staffing!
  readonly baselineStatus: 'PENDING_REGULATORY_BASELINE' | 'SYNTHETIC_SCENARIO_ONLY';
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly note: string;
}

export interface OpsPletonShiftTemplate {
  readonly templateId: string;
  readonly airportCode: string;
  readonly pletonCode: string;
  readonly shiftCode: string;
  readonly label: string;
  readonly startTime: string; // HH:MM (24h)
  readonly endTime: string; // HH:MM (24h)
  readonly crossesMidnight: boolean;
  readonly rotationNote: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsRosterEntry extends OpsPersonnelAuditEnvelope {
  readonly shiftDate: string; // YYYY-MM-DD
  readonly pletonCode: string;
  readonly shiftCode: string;
  readonly startTime: string; // HH:MM
  readonly endTime: string; // HH:MM
  readonly crossesMidnight: boolean;
  readonly stationCode: string; // Read-only ref to Inc. 01 station.code
  readonly dutyPositionCode: string;
  readonly personnelId: string;
  readonly employeeCode: string;
  readonly swapStatus: OpsSwapStatus;
  readonly swapWithPersonnelId: string | null;
  readonly swapRequestedByUid: string | null;
  readonly swapReason: string;
  readonly swapReviewedByUid: string | null;
  readonly swapReviewComment: string;
  readonly rosterNote: string;
}

export interface OpsAttendanceRecord {
  readonly attendanceId: string;
  readonly rosterEntryId: string;
  readonly airportCode: string;
  readonly shiftDate: string;
  readonly shiftCode: string;
  readonly stationCode: string;
  readonly personnelId: string;
  readonly employeeCode: string;
  readonly status: OpsAttendanceStatus;
  readonly availabilityAfter: OpsAvailabilityStatus;
  readonly note: string;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly recordedAt: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

/**
 * Passive summary mirror from ARFF ACADEMY (NOT a training/LMS system of record).
 */
export interface OpsLicenseStatusSummary {
  readonly summaryId: string;
  readonly airportCode: string;
  readonly personnelId: string;
  readonly employeeCode: string;
  readonly competencyCode: string;
  readonly competencyLabel: string;
  readonly sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB';
  readonly portStatus: ExternalPortStatus;
  readonly validityStatus: OpsLicenseValidityStatus;
  readonly expiresAt: string | null;
  readonly lastSyncedAt: string | null;
  readonly requirementStatus: 'PENDING_REGULATORY_BASELINE';
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly note: string;
}

export interface OpsStationReadOnlyRef {
  readonly recordId: string;
  readonly code: string;
  readonly name: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly approvalStatus: OpsMasterApprovalStatus;
  readonly operationalStatus: string;
  readonly source: 'CR_OPS_001_INC01_READONLY';
}

export interface OpsStaffingGapRow {
  readonly shiftDate: string;
  readonly shiftCode: string;
  readonly stationCode: string;
  readonly assignedCount: number;
  readonly approvedCount: number;
  readonly presentCount: number;
  readonly requiredCount: number | null;
  readonly gapCount: number | null;
  readonly readinessState: OpsReadinessState;
  readonly licenseAlertCount: number;
  readonly licenseUnavailableCount: number;
  readonly conflictCount: number;
  readonly isActualCompliance: false;
  readonly baselineNotice: string;
}

export interface OpsShiftConflictDetail {
  readonly shiftDate: string;
  readonly personnelId: string;
  readonly employeeCode: string;
  readonly firstRosterId: string;
  readonly secondRosterId: string;
  readonly reason: string;
}

export interface OpsShiftDashboardSummary {
  readonly banner: string;
  readonly noBaselineNotice: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly focusDate: string;
  readonly totalProfiles: number;
  readonly availableProfiles: number;
  readonly rosterEntriesTotal: number;
  readonly rosterApprovedCount: number;
  readonly rosterInReviewCount: number;
  readonly rosterDraftCount: number;
  readonly pendingSwapCount: number;
  readonly attendanceRecordedCount: number;
  readonly licenseSummaryCounts: Record<OpsLicenseValidityStatus, number>;
  readonly conflictCount: number;
  readonly conflicts: OpsShiftConflictDetail[];
  readonly readinessState: OpsReadinessState;
  readonly staffingGaps: OpsStaffingGapRow[];
  readonly stationsRefCount: number;
  readonly passiveAcademyPort: PassivePortDescriptor;
}

export interface OpsCalendarDayCell {
  readonly shiftDate: string;
  readonly shiftCode: string;
  readonly entries: OpsRosterEntry[];
  readonly conflicts: OpsShiftConflictDetail[];
  readonly approvedCount: number;
  readonly pendingCount: number;
}

// ============================================================================
// STATUS LABELS & LIFECYCLE STATE MACHINE
// ============================================================================

export const OPS_PERSONNEL_STATUS_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disetujui (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_AVAILABILITY_LABELS: Record<OpsAvailabilityStatus, string> = {
  available: 'Tersedia',
  on_duty: 'Sedang Bertugas',
  off_duty: 'Lepas Dinas',
  leave_placeholder: 'Izin / Cuti (Placeholder)',
  training_placeholder: 'Pelatihan Eksternal (Placeholder)',
  unavailable_placeholder: 'Tidak Tersedia',
};

export const OPS_ATTENDANCE_LABELS: Record<OpsAttendanceStatus, string> = {
  present: 'Hadir',
  late: 'Terlambat',
  excused: 'Izin / Cuti',
  absent: 'Tidak Hadir',
  standby: 'Siaga Cadangan',
};

export const OPS_LICENSE_STATUS_LABELS: Record<OpsLicenseValidityStatus, string> = {
  valid: 'Berlaku (Stub)',
  expiring: 'Segera Kedaluwarsa (Stub)',
  expired: 'Kedaluwarsa (Stub)',
  unknown: 'Tidak Diketahui',
  STATUS_UNAVAILABLE: 'Port Tidak Tersedia',
};

export const OPS_PERSONNEL_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionOpsPersonnelStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_PERSONNEL_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableOpsPersonnelStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedOpsPersonnelConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

// ============================================================================
// DETERMINISTIC SHIFT OVERLAP DETECTION (Browser-Safe & Cross-Midnight Aware)
// ============================================================================

export function parseTimeToMinutes(timeStr: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return -1;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return -1;
  return hh * 60 + mm;
}

function dateToUtcDayNumber(dateStr: string): number {
  const [y, mo, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, mo - 1, d) / 86_400_000);
}

export interface ShiftWindowInput {
  readonly shiftDate: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly crossesMidnight: boolean;
}

export function toAbsoluteShiftInterval(win: ShiftWindowInput): [number, number] | null {
  const startMin = parseTimeToMinutes(win.startTime);
  const endMin = parseTimeToMinutes(win.endTime);
  if (startMin < 0 || endMin < 0) return null;
  const base = dateToUtcDayNumber(win.shiftDate) * 1440;
  const start = base + startMin;
  let end = base + endMin;
  if (win.crossesMidnight || end <= start) {
    end += 1440;
  }
  return [start, end];
}

export function shiftsOverlap(a: ShiftWindowInput, b: ShiftWindowInput): boolean {
  const ia = toAbsoluteShiftInterval(a);
  const ib = toAbsoluteShiftInterval(b);
  if (!ia || !ib) return false;
  return ia[0] < ib[1] && ib[0] < ia[1];
}

export function findRosterConflicts(entries: readonly OpsRosterEntry[]): OpsShiftConflictDetail[] {
  const active = entries.filter(
    (e) => e.isLatestVersion && e.approvalStatus !== 'archived' && e.approvalStatus !== 'rejected'
  );
  const conflicts: OpsShiftConflictDetail[] = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.personnelId !== b.personnelId) continue;
      if (shiftsOverlap(a, b)) {
        conflicts.push({
          shiftDate: a.shiftDate,
          personnelId: a.personnelId,
          employeeCode: a.employeeCode,
          firstRosterId: a.recordId,
          secondRosterId: b.recordId,
          reason: `Benturan jadwal ${a.employeeCode}: ${a.shiftDate} ${a.startTime}–${a.endTime} bertumpuk dengan ${b.shiftDate} ${b.startTime}–${b.endTime}.`,
        });
      }
    }
  }
  return conflicts;
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsPersonnelCapability =
  | 'ops.personnel.read'
  | 'ops.personnel.restricted_read'
  | 'ops.personnel.manage'
  | 'ops.roster.manage'
  | 'ops.roster.submit'
  | 'ops.roster.approve'
  | 'ops.roster.archive'
  | 'ops.roster.revise'
  | 'ops.roster.rollback'
  | 'ops.attendance.record'
  | 'ops.personnel.export';

interface OpsPersonnelCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_PERSONNEL_RBAC_MATRIX: Record<
  OpsPersonnelCapability,
  OpsPersonnelCapabilityRule
> = {
  'ops.personnel.read': {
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
    description: 'Baca data personel sintetis, jadwal shift, dan ringkasan kesiapan (L1/L2).',
  },
  'ops.personnel.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca catatan personel dan roster berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.personnel.manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Kelola profil personel sintetis dan posisi tugas (tanpa PII / tanpa duplikasi akun).',
  },
  'ops.roster.manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & ubah draf jadwal shift/pleton dan ajukan permintaan tukar shift.',
  },
  'ops.roster.submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf roster ke antrean tinjauan independen.',
  },
  'ops.roster.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui/tolak roster atau tukar shift (SoD wajib: maker !== checker; tanpa proxy documents.delete).',
  },
  'ops.roster.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan roster secara immutable.',
  },
  'ops.roster.revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) dari roster yang telah disetujui.',
  },
  'ops.roster.rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan versi historis roster sebagai draf baru (v+1) yang teraudit.',
  },
  'ops.attendance.record': {
    basePermission: 'exercises.attendance',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat kehadiran operasional shift (terpisah dari kehadiran latihan CR-AEP-001).',
  },
  'ops.personnel.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV jadwal & kesiapan aman sesuai hak kerahasiaan.',
  },
};

export function hasOpsPersonnelCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsPersonnelCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_PERSONNEL_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE ARFF ACADEMY INTEGRATION PORT (CONTRACT DEFINED — NOT INTEGRATED)
// ============================================================================

export const ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR: PassivePortDescriptor = {
  portName: 'ARFF_ACADEMY_QUALIFICATION',
  targetSystem: 'ARFF ACADEMY (Training, Licensing & Competency System of Record)',
  direction: 'ARFF ACADEMY → CR-OPS-001 (Passive Read-Only Contract)',
  status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
  networkCallsAllowed: false,
};

/**
 * Default fail-closed passive adapter: zero network calls, zero fabricated compliance claims.
 */
export function createPassiveArffAcademyPort(): QualificationStatusPort {
  return {
    portName: 'ARFF_ACADEMY_QUALIFICATION',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    async getQualificationStatus(_employeeCode: string): Promise<QualificationStatusSnapshot | null> {
      return null;
    },
  };
}
