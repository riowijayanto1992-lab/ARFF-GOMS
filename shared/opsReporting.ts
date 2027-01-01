/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Operational Activity & Daily Reporting Contracts, Shift Handover/Takeover,
 * Deviation Register, Snapshot Traceability, Layered Backward-Compatible RBAC,
 * & Passive External Integration Ports.
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * STRICT CONSTRAINTS:
 * - Zero mutation to frozen shared/rbac.ts, shared/types.ts, shared/aepCompliance.ts.
 * - Zero mutation to Inc. 01–06 contracts.
 * - Zero use of `documents.delete` as a governance/approval permission proxy.
 * - Zero fabricated actual CGK activities, statistics, or compliance claims.
 * - Reporting NEVER upgrades INDETERMINATE (or NOT_READY / DEGRADED) into READY.
 * - Approved & archived report snapshots are strictly immutable; corrections via v+1 revision.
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

export const OPS_REPORTING_SCHEMA_VERSION = 'cr-ops-reporting-v1.0';

export const OPS_REPORTING_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN AKTIVITAS, STATISTIK, ATAU LAPORAN RESMI CGK)';

export const OPS_REPORTING_NON_OVERRIDE_DISCLAIMER =
  'READINESS LOCKED: Pelaporan mewarisi status evaluasi Inc. 06 secara verbatim dan tidak pernah mengubah INDETERMINATE menjadi READY.';

export const OPS_REPORTING_EXCLUDED_EXISTING_MODULES: readonly string[] = [
  'ocrAndIndexingHandover.ts (OCR/Indexing Handover — Dokumen, Bukan Handover Shift)',
  'ops.master_data (Inc. 01 — Read-Only Reference)',
  'ops.personnel (Inc. 02 — Read-Only Profiles & Shift Templates)',
  'ops.fleet (Inc. 03 — Read-Only Vehicles & Canonical Defect Register)',
  'ops.equipment_agent (Inc. 04 — Read-Only Equipment, Bulk Reserves & Quarantine)',
  'ops.maintenance (Inc. 05 — Read-Only Unified Asset Status, Inspections, WOs & RTS)',
  'ops.readiness (Inc. 06 — Read-Only Fail-Closed Readiness Status & Source Trace)',
] as const;

export type OpsLogbookCategory =
  | 'standby_check'
  | 'station_routine'
  | 'patrol_placeholder'
  | 'comms_check'
  | 'handover_note'
  | 'deviation_note';

export type OpsDeviationSeverity = 'low' | 'medium' | 'high' | 'critical';

export type OpsDeviationStatus = 'open' | 'acknowledged' | 'closed_verified';

export type OpsHandoverStatus = 'pending_takeover' | 'accepted' | 'rejected';

export type OpsReportPeriodType = 'daily' | 'monthly' | 'annual';

export type OpsReportKind =
  | 'shift_activity_duty'
  | 'station_activity'
  | 'consolidated_period';

export interface OpsReportingAuditEnvelope {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof OPS_REPORTING_SCHEMA_VERSION;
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

export interface OpsDailyLogbookEntry {
  readonly entryId: string;
  readonly entryCode: string; // e.g. LOG-SYN-001
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly logDate: string; // YYYY-MM-DD
  readonly logTime: string; // HH:MM
  readonly stationCode: string; // Read-only ref to Inc. 01
  readonly shiftCode: string;
  readonly category: OpsLogbookCategory;
  readonly summary: string;
  readonly linkedVehicleRecordId: string | null;
  readonly linkedEquipmentRecordId: string | null;
  readonly linkedWorkOrderId: string | null;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly recordedAt: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsOperationalDeviationRecord {
  readonly deviationId: string;
  readonly deviationCode: string; // e.g. DEV-SYN-001
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly stationCode: string;
  readonly occurredDate: string; // YYYY-MM-DD
  readonly severity: OpsDeviationSeverity;
  readonly status: OpsDeviationStatus;
  readonly summary: string;
  readonly linkedSourceModule: 'INC03_FLEET' | 'INC04_EQUIPMENT' | 'INC05_MAINTENANCE' | 'INC06_READINESS' | null;
  readonly linkedSourceRecordId: string | null;
  readonly reportedByUid: string;
  readonly reportedByName: string;
  readonly reportedAt: string;
  readonly verifiedByUid: string | null;
  readonly verifiedByName: string | null;
  readonly verifiedAt: string | null;
  readonly verificationComment: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsShiftHandoverRecord {
  readonly handoverId: string;
  readonly handoverCode: string; // e.g. HND-SYN-001
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly handoverDate: string; // YYYY-MM-DD
  readonly stationCode: string;
  readonly outgoingShiftCode: string;
  readonly incomingShiftCode: string;
  readonly handedOverByUid: string;
  readonly handedOverByName: string;
  readonly handedOverAt: string;
  readonly outgoingSummary: string;
  readonly inheritedReadinessStatus: OpsOperationalReadinessStatus;
  readonly inheritedReadinessReason: string;
  readonly openDeviationsCount: number;
  readonly pendingRtsCount: number;
  readonly status: OpsHandoverStatus;
  readonly acceptedByUid: string | null;
  readonly acceptedByName: string | null;
  readonly acceptedAt: string | null;
  readonly takeoverComment: string;
  readonly snapshotSha256: string | null;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
}

export interface OpsReportReadOnlySnapshot {
  readonly personnelVehicleSummary: {
    readonly totalPersonnel: number;
    readonly eligiblePersonnel: number;
    readonly ineligiblePersonnel: number;
    readonly unverifiedLicenses: number;
    readonly totalVehicles: number;
    readonly readyVehicles: number;
    readonly excludedVehicles: number;
  };
  readonly equipmentAgentSummary: {
    readonly totalEquipment: number;
    readonly readyEquipment: number;
    readonly excludedEquipment: number;
    readonly bulkWaterLiters: number;
    readonly bulkFoamLiters: number;
    readonly bulkDryChemicalKg: number;
    readonly doubleCountingPreventedCount: number;
    readonly excludedAgentBatches: number;
  };
  readonly maintenanceSummary: {
    readonly federatedOpenDefects: number;
    readonly pendingRtsCount: number;
    readonly heldPendingRtsAssets: number;
    readonly failedInspectionsCount: number;
    readonly failedFunctionalTestsCount: number;
  };
  readonly stationActivityCount: number;
  readonly logbookEntryIds: readonly string[];
  readonly deviationIds: readonly string[];
  readonly handoverIds: readonly string[];
  readonly inc06AssessmentReasonCode: string;
  readonly inc06ReferenceSha256: string | null;
}

export interface OpsOperationalReportRecord extends OpsReportingAuditEnvelope {
  readonly reportCode: string; // e.g. RPT-SYN-D-001
  readonly title: string;
  readonly reportPeriodType: OpsReportPeriodType;
  readonly reportKind: OpsReportKind;
  readonly periodKey: string; // YYYY-MM-DD | YYYY-MM | YYYY
  readonly stationCode: string | null; // null for airport-wide consolidated
  readonly shiftCode: string | null;
  readonly readinessStatusCarriedOver: OpsOperationalReadinessStatus;
  readonly readinessOverrideAttemptBlocked: false;
  readonly isOfficialCategoryDeclaration: false;
  readonly isActualCompliance: false;
  readonly narrativeNote: string;
  readonly snapshot: OpsReportReadOnlySnapshot;
}

export interface PrintableOpsReportView {
  readonly banner: string;
  readonly disclaimer: string;
  readonly printedAt: string;
  readonly reportCode: string;
  readonly title: string;
  readonly version: number;
  readonly approvalStatus: OpsMasterApprovalStatus;
  readonly reportPeriodType: OpsReportPeriodType;
  readonly reportKind: OpsReportKind;
  readonly periodKey: string;
  readonly airportCode: string;
  readonly stationCode: string | null;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly readinessStatusCarriedOver: OpsOperationalReadinessStatus;
  readonly readinessReasonCode: string;
  readonly snapshotSha256: string | null;
  readonly approvedByName: string | null;
  readonly approvedAt: string | null;
  readonly snapshot: OpsReportReadOnlySnapshot;
  readonly narrativeNote: string;
}

export interface OpsReportingDashboardSummary {
  readonly banner: string;
  readonly nonOverrideDisclaimer: string;
  readonly referenceDate: string;
  readonly dataOrigin: OpsDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isActualCompliance: false;
  readonly inheritedReadinessStatus: OpsOperationalReadinessStatus;
  readonly inheritedReadinessReasonCode: string;
  readonly totalLogbookEntries: number;
  readonly totalOpenDeviations: number;
  readonly totalPendingHandovers: number;
  readonly totalReports: number;
  readonly approvedReportsCount: number;
  readonly dailyReportsCount: number;
  readonly monthlyReportsCount: number;
  readonly annualReportsCount: number;
  readonly readOnlyRefs: {
    readonly stationsCount: number;
    readonly personnelCount: number;
    readonly vehiclesCount: number;
    readonly equipmentCount: number;
    readonly agentBatchesCount: number;
    readonly federatedDefectsCount: number;
    readonly pendingRtsCount: number;
  };
  readonly passivePorts: readonly PassivePortDescriptor[];
}

// ============================================================================
// STATUS LABELS, STATE MACHINES & READINESS NON-OVERRIDE GUARD
// ============================================================================

export const OPS_REPORT_APPROVAL_LABELS: Record<OpsMasterApprovalStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan',
  approved: 'Disahkan (Immutable)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan (Immutable)',
};

export const OPS_REPORT_PERIOD_LABELS: Record<OpsReportPeriodType, string> = {
  daily: 'Harian',
  monthly: 'Bulanan',
  annual: 'Tahunan',
};

export const OPS_REPORT_KIND_LABELS: Record<OpsReportKind, string> = {
  shift_activity_duty: 'Aktivitas Shift & Dinas',
  station_activity: 'Aktivitas Stasiun PKP-PK',
  consolidated_period: 'Konsolidasi Periode',
};

export const OPS_LOGBOOK_CATEGORY_LABELS: Record<OpsLogbookCategory, string> = {
  standby_check: 'Pemeriksaan Siaga',
  station_routine: 'Rutinitas Stasiun',
  patrol_placeholder: 'Patroli (Placeholder)',
  comms_check: 'Uji Komunikasi',
  handover_note: 'Catatan Serah Terima',
  deviation_note: 'Catatan Deviasi',
};

export const OPS_HANDOVER_STATUS_LABELS: Record<OpsHandoverStatus, string> = {
  pending_takeover: 'Menunggu Penerimaan Shift (SoD)',
  accepted: 'Diterima (Immutable)',
  rejected: 'Ditolak',
};

export const OPS_DEVIATION_STATUS_LABELS: Record<OpsDeviationStatus, string> = {
  open: 'Terbuka',
  acknowledged: 'Diakui',
  closed_verified: 'Selesai Diverifikasi (SoD)',
};

export const OPS_REPORT_STATUS_TRANSITIONS: Record<
  OpsMasterApprovalStatus,
  readonly OpsMasterApprovalStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected', 'draft'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionReportStatus(
  from: OpsMasterApprovalStatus,
  to: OpsMasterApprovalStatus
): boolean {
  return (OPS_REPORT_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableReportStatus(status: OpsMasterApprovalStatus): boolean {
  return status === 'approved' || status === 'archived';
}

export function isRestrictedReportingConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

/**
 * Pure guard ensuring reporting NEVER upgrades INDETERMINATE (or NOT_READY/DEGRADED) into READY.
 */
export function isValidCarriedReadinessStatus(
  sourceStatus: OpsOperationalReadinessStatus,
  requestedStatus: OpsOperationalReadinessStatus
): boolean {
  if (sourceStatus === requestedStatus) return true;
  return false;
}

export function buildPrintableReportView(
  report: OpsOperationalReportRecord,
  printedAt: string
): PrintableOpsReportView {
  return {
    banner: OPS_REPORTING_SYNTHETIC_BANNER,
    disclaimer: OPS_REPORTING_NON_OVERRIDE_DISCLAIMER,
    printedAt,
    reportCode: report.reportCode,
    title: report.title,
    version: report.version,
    approvalStatus: report.approvalStatus,
    reportPeriodType: report.reportPeriodType,
    reportKind: report.reportKind,
    periodKey: report.periodKey,
    airportCode: report.airportCode,
    stationCode: report.stationCode,
    confidentialityLevel: report.confidentialityLevel,
    readinessStatusCarriedOver: report.readinessStatusCarriedOver,
    readinessReasonCode: report.snapshot.inc06AssessmentReasonCode,
    snapshotSha256: report.snapshotSha256,
    approvedByName: report.reviewedByName,
    approvedAt: report.reviewedAt,
    snapshot: report.snapshot,
    narrativeNote: report.narrativeNote,
  };
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type OpsReportingCapability =
  | 'ops.reporting.read'
  | 'ops.reporting.restricted_read'
  | 'ops.reporting.log_write'
  | 'ops.reporting.deviation_report'
  | 'ops.reporting.deviation_verify'
  | 'ops.reporting.handover_create'
  | 'ops.reporting.handover_accept'
  | 'ops.reporting.report_manage'
  | 'ops.reporting.report_submit'
  | 'ops.reporting.report_approve'
  | 'ops.reporting.report_archive'
  | 'ops.reporting.report_revise'
  | 'ops.reporting.report_rollback'
  | 'ops.reporting.export';

interface OpsReportingCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const OPS_REPORTING_RBAC_MATRIX: Record<
  OpsReportingCapability,
  OpsReportingCapabilityRule
> = {
  'ops.reporting.read': {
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
    description: 'Baca logbook harian, deviasi, serah terima shift, dan laporan operasional.',
  },
  'ops.reporting.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca entri/laporan berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'ops.reporting.log_write': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
    ],
    description: 'Catat entri logbook operasional harian sintetis.',
  },
  'ops.reporting.deviation_report': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
    ],
    description: 'Catat deviasi operasional sintetis.',
  },
  'ops.reporting.deviation_verify': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Verifikasi penutupan deviasi operasional (SoD wajib).',
  },
  'ops.reporting.handover_create': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat dokumen serah terima shift (outgoing).',
  },
  'ops.reporting.handover_accept': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Terima/tolak serah terima shift (incoming — SoD wajib).',
  },
  'ops.reporting.report_manage': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat & perbarui draf laporan harian/bulanan/tahunan.',
  },
  'ops.reporting.report_submit': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Ajukan draf laporan untuk pengesahan independen.',
  },
  'ops.reporting.report_approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Sahkan/tolak snapshot laporan (SoD wajib; tanpa proxy documents.delete).',
  },
  'ops.reporting.report_archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan laporan secara immutable.',
  },
  'ops.reporting.report_revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'arff_supervisor'],
    description: 'Buat revisi versi baru (v+1) untuk mengoreksi laporan disahkan.',
  },
  'ops.reporting.report_rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan snapshot laporan historis sebagai draf baru (v+1).',
  },
  'ops.reporting.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV & tampilan cetak aman (formula-injection neutralized).',
  },
};

export function hasOpsReportingCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: OpsReportingCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = OPS_REPORTING_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PASSIVE EXTERNAL INTEGRATION PORTS (NO NETWORK CALLS)
// ============================================================================

export const OPS_REPORTING_PASSIVE_PORTS: readonly PassivePortDescriptor[] = [
  {
    portName: 'DGCA_PERIODIC_REPORT_PORT',
    targetSystem: 'External Regulatory Periodic Reporting',
    direction: 'Passive Contract Only (No Automated Filing)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'CORPORATE_MIS_BI_PORT',
    targetSystem: 'Corporate BI / Management Dashboard',
    direction: 'Passive Export Contract Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'AODB_OPS_LOG_PORT',
    targetSystem: 'Airport Operations Log Interface',
    direction: 'Passive Reference Only',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
  },
  {
    portName: 'ARCHIVAL_DMS_HANDOVER_PORT',
    targetSystem: 'Internal Document Archive Boundary (DocumentService)',
    direction: 'Passive Contract Only (Zero Duplicate PDF Repo)',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED' as ExternalPortStatus,
    networkCallsAllowed: false,
  },
] as const;
