/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Isolated Responsive Preview — Personnel & Shift Management (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero PII · Zero fabricated standards
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero static metadata pills
 * - Intentionally NOT mounted on frozen src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR,
  OPS_ATTENDANCE_LABELS,
  OPS_AVAILABILITY_LABELS,
  OPS_EXCLUDED_EXISTING_MODULES,
  OPS_LICENSE_STATUS_LABELS,
  OPS_PERSONNEL_NO_BASELINE_NOTICE,
  OPS_PERSONNEL_SCHEMA_VERSION,
  OPS_PERSONNEL_STATUS_LABELS,
  OPS_PERSONNEL_SYNTHETIC_BANNER,
  findRosterConflicts,
  hasOpsPersonnelCapability,
  isRestrictedOpsPersonnelConfidentiality,
  parseTimeToMinutes,
  shiftsOverlap,
  type OpsAttendanceRecord,
  type OpsAttendanceStatus,
  type OpsDutyPosition,
  type OpsLicenseStatusSummary,
  type OpsPersonnelAuditEnvelope,
  type OpsPersonnelProfile,
  type OpsPletonShiftTemplate,
  type OpsRosterEntry,
  type OpsStationReadOnlyRef,
} from '../../../shared/opsPersonnel.ts';

type PreviewTab = 'dashboard' | 'calendar' | 'personnel' | 'attendance' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  {
    uid: 'usr_synth_maker',
    label: 'Supervisor (Maker · CGK)',
    role: 'arff_supervisor',
    airportScope: ['CGK'],
  },
  {
    uid: 'usr_synth_checker',
    label: 'Department Head (Checker · CGK)',
    role: 'department_head',
    airportScope: ['CGK'],
  },
  {
    uid: 'usr_synth_officer',
    label: 'Operational Officer (CGK)',
    role: 'operational_officer',
    airportScope: ['CGK'],
  },
  {
    uid: 'usr_synth_auditor',
    label: 'Auditor (Read-Only · CGK)',
    role: 'auditor',
    airportScope: ['CGK'],
  },
  {
    uid: 'usr_synth_sub_scope',
    label: 'Supervisor (SUB Scope Only)',
    role: 'arff_supervisor',
    airportScope: ['SUB'],
  },
];

const INITIAL_STATIONS_RO: readonly OpsStationReadOnlyRef[] = [
  {
    recordId: 'ops_sta_synth_01',
    code: 'STA-SYNTH-MAIN',
    name: 'Pos Utama [SYNTHETIC]',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'approved',
    operationalStatus: 'active_placeholder',
    source: 'CR_OPS_001_INC01_READONLY',
  },
  {
    recordId: 'ops_sta_synth_02',
    code: 'STA-SYNTH-CMD',
    name: 'Pos Komando Cadangan [SYNTHETIC L3]',
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    approvalStatus: 'in_review',
    operationalStatus: 'standby_placeholder',
    source: 'CR_OPS_001_INC01_READONLY',
  },
];

const INITIAL_POSITIONS: readonly OpsDutyPosition[] = [
  {
    positionId: 'pos_synth_watch_cmd',
    positionCode: 'POS-SYNTH-WATCH',
    positionLabel: 'Komandan Jaga [SYNTHETIC]',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-MAIN',
    requiredPerShift: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Standar minimum menunggu dokumen resmi terverifikasi.',
  },
  {
    positionId: 'pos_synth_crew_lead',
    positionCode: 'POS-SYNTH-LEAD',
    positionLabel: 'Kepala Regu [SYNTHETIC]',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-MAIN',
    requiredPerShift: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Standar minimum menunggu PR-DJPU 06/2026 & sumber CGK.',
  },
  {
    positionId: 'pos_synth_driver',
    positionCode: 'POS-SYNTH-OPR',
    positionLabel: 'Operator Armada [SYNTHETIC]',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-MAIN',
    requiredPerShift: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Persyaratan lisensi merujuk kontrak pasif ARFF ACADEMY.',
  },
  {
    positionId: 'pos_synth_cmd_post',
    positionCode: 'POS-SYNTH-CMDPOST',
    positionLabel: 'Koordinator Pos Komando [SYNTHETIC]',
    airportCode: 'CGK',
    stationCode: 'STA-SYNTH-CMD',
    requiredPerShift: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Referensi stasiun L3_RESTRICTED dari Inc. 01.',
  },
];

const INITIAL_TEMPLATES: readonly OpsPletonShiftTemplate[] = [
  {
    templateId: 'tpl_synth_pagi',
    airportCode: 'CGK',
    pletonCode: 'PLT-A',
    shiftCode: 'SHIFT-PAGI',
    label: 'Shift Pagi',
    startTime: '06:00',
    endTime: '14:00',
    crossesMidnight: false,
    rotationNote: 'Template sintetis.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
  {
    templateId: 'tpl_synth_siang',
    airportCode: 'CGK',
    pletonCode: 'PLT-B',
    shiftCode: 'SHIFT-SIANG',
    label: 'Shift Siang',
    startTime: '14:00',
    endTime: '22:00',
    crossesMidnight: false,
    rotationNote: 'Template sintetis.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
  {
    templateId: 'tpl_synth_malam',
    airportCode: 'CGK',
    pletonCode: 'PLT-C',
    shiftCode: 'SHIFT-MALAM',
    label: 'Shift Malam',
    startTime: '22:00',
    endTime: '06:00',
    crossesMidnight: true,
    rotationNote: 'Template lintas tengah malam.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

const SEED_TS = '2026-12-30T05:30:00.000Z';

function env(
  id: string,
  grp: string,
  level: OpsPersonnelAuditEnvelope['confidentialityLevel'],
  status: OpsPersonnelAuditEnvelope['approvalStatus'],
  hashTag: string
): OpsPersonnelAuditEnvelope {
  const approved = status === 'approved';
  return {
    recordId: id,
    versionGroupId: grp,
    schemaVersion: OPS_PERSONNEL_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: level,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: 'Simulasi sintetis non-PII.',
    syntheticBanner: OPS_PERSONNEL_SYNTHETIC_BANNER,
    approvalStatus: status,
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    snapshotSha256: `synth_${hashTag}_sha256_placeholder`,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Penyelia Sintetis (Maker)',
    submittedByUid: status === 'draft' ? null : 'usr_synth_maker',
    submittedAt: status === 'draft' ? null : SEED_TS,
    reviewedByUid: approved ? 'usr_synth_checker' : null,
    reviewedByName: approved ? 'Kepala Departemen Sintetis (Checker)' : null,
    reviewedAt: approved ? SEED_TS : null,
    reviewComment: approved ? 'Disetujui untuk simulasi lokal.' : '',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  };
}

const INITIAL_PROFILES: OpsPersonnelProfile[] = [
  {
    ...env('per_synth_01', 'grp_per_01', 'L2_INTERNAL', 'approved', 'per01'),
    employeeCode: 'SYN-PER-001',
    displayLabel: 'Personel Sintetis A1',
    linkedUserUid: null,
    pletonCode: 'PLT-A',
    defaultStationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-WATCH',
    operationalRoleLabel: 'Komandan Jaga Placeholder',
    availabilityStatus: 'on_duty',
    assignmentNote: 'Pleton A sintetis.',
  },
  {
    ...env('per_synth_02', 'grp_per_02', 'L2_INTERNAL', 'approved', 'per02'),
    employeeCode: 'SYN-PER-002',
    displayLabel: 'Personel Sintetis A2',
    linkedUserUid: null,
    pletonCode: 'PLT-A',
    defaultStationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-OPR',
    operationalRoleLabel: 'Operator Armada Placeholder',
    availabilityStatus: 'available',
    assignmentNote: 'Pleton A sintetis.',
  },
  {
    ...env('per_synth_03', 'grp_per_03', 'L2_INTERNAL', 'approved', 'per03'),
    employeeCode: 'SYN-PER-003',
    displayLabel: 'Personel Sintetis B1',
    linkedUserUid: null,
    pletonCode: 'PLT-B',
    defaultStationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-LEAD',
    operationalRoleLabel: 'Kepala Regu Placeholder',
    availabilityStatus: 'on_duty',
    assignmentNote: 'Pleton B sintetis.',
  },
  {
    ...env('per_synth_04', 'grp_per_04', 'L2_INTERNAL', 'approved', 'per04'),
    employeeCode: 'SYN-PER-004',
    displayLabel: 'Personel Sintetis B2',
    linkedUserUid: null,
    pletonCode: 'PLT-B',
    defaultStationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-OPR',
    operationalRoleLabel: 'Operator Armada Placeholder',
    availabilityStatus: 'training_placeholder',
    assignmentNote: 'Menunggu data ARFF ACADEMY (pasif).',
  },
  {
    ...env('per_synth_05', 'grp_per_05', 'L2_INTERNAL', 'approved', 'per05'),
    employeeCode: 'SYN-PER-005',
    displayLabel: 'Personel Sintetis C1',
    linkedUserUid: null,
    pletonCode: 'PLT-C',
    defaultStationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-LEAD',
    operationalRoleLabel: 'Kepala Regu Placeholder',
    availabilityStatus: 'off_duty',
    assignmentNote: 'Pleton C sintetis.',
  },
  {
    ...env('per_synth_06', 'grp_per_06', 'L3_RESTRICTED', 'in_review', 'per06'),
    employeeCode: 'SYN-PER-006',
    displayLabel: 'Personel Sintetis CMD [L3]',
    linkedUserUid: null,
    pletonCode: 'PLT-C',
    defaultStationCode: 'STA-SYNTH-CMD',
    dutyPositionCode: 'POS-SYNTH-CMDPOST',
    operationalRoleLabel: 'Koordinator Pos Komando Placeholder',
    availabilityStatus: 'available',
    assignmentNote: 'Akses terbatas L3_RESTRICTED.',
  },
];

const INITIAL_ROSTER: OpsRosterEntry[] = [
  {
    ...env('rst_synth_01', 'grp_rst_01', 'L2_INTERNAL', 'approved', 'rst01'),
    shiftDate: '2026-12-30',
    pletonCode: 'PLT-A',
    shiftCode: 'SHIFT-PAGI',
    startTime: '06:00',
    endTime: '14:00',
    crossesMidnight: false,
    stationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-WATCH',
    personnelId: 'per_synth_01',
    employeeCode: 'SYN-PER-001',
    swapStatus: 'none',
    swapWithPersonnelId: null,
    swapRequestedByUid: null,
    swapReason: '',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Jadwal Shift Pagi disetujui.',
  },
  {
    ...env('rst_synth_02', 'grp_rst_02', 'L2_INTERNAL', 'approved', 'rst02'),
    shiftDate: '2026-12-30',
    pletonCode: 'PLT-A',
    shiftCode: 'SHIFT-PAGI',
    startTime: '06:00',
    endTime: '14:00',
    crossesMidnight: false,
    stationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-OPR',
    personnelId: 'per_synth_02',
    employeeCode: 'SYN-PER-002',
    swapStatus: 'pending_review',
    swapWithPersonnelId: 'per_synth_04',
    swapRequestedByUid: 'usr_synth_maker',
    swapReason: 'Simulasi tukar shift antar pleton.',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Menunggu persetujuan Checker.',
  },
  {
    ...env('rst_synth_03', 'grp_rst_03', 'L2_INTERNAL', 'in_review', 'rst03'),
    shiftDate: '2026-12-30',
    pletonCode: 'PLT-B',
    shiftCode: 'SHIFT-SIANG',
    startTime: '14:00',
    endTime: '22:00',
    crossesMidnight: false,
    stationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-LEAD',
    personnelId: 'per_synth_03',
    employeeCode: 'SYN-PER-003',
    swapStatus: 'none',
    swapWithPersonnelId: null,
    swapRequestedByUid: null,
    swapReason: '',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Menunggu tinjauan independen.',
  },
  {
    ...env('rst_synth_04', 'grp_rst_04', 'L2_INTERNAL', 'draft', 'rst04'),
    shiftDate: '2026-12-30',
    pletonCode: 'PLT-C',
    shiftCode: 'SHIFT-MALAM',
    startTime: '22:00',
    endTime: '06:00',
    crossesMidnight: true,
    stationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-LEAD',
    personnelId: 'per_synth_05',
    employeeCode: 'SYN-PER-005',
    swapStatus: 'none',
    swapWithPersonnelId: null,
    swapRequestedByUid: null,
    swapReason: '',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Shift malam lintas tengah malam.',
  },
  {
    ...env('rst_synth_05', 'grp_rst_05', 'L2_INTERNAL', 'approved', 'rst05'),
    shiftDate: '2026-12-31',
    pletonCode: 'PLT-B',
    shiftCode: 'SHIFT-PAGI',
    startTime: '06:00',
    endTime: '14:00',
    crossesMidnight: false,
    stationCode: 'STA-SYNTH-MAIN',
    dutyPositionCode: 'POS-SYNTH-LEAD',
    personnelId: 'per_synth_03',
    employeeCode: 'SYN-PER-003',
    swapStatus: 'none',
    swapWithPersonnelId: null,
    swapRequestedByUid: null,
    swapReason: '',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Shift Pagi 31 Des.',
  },
  {
    ...env('rst_synth_06', 'grp_rst_06', 'L3_RESTRICTED', 'in_review', 'rst06'),
    shiftDate: '2026-12-31',
    pletonCode: 'PLT-C',
    shiftCode: 'SHIFT-SIANG',
    startTime: '14:00',
    endTime: '22:00',
    crossesMidnight: false,
    stationCode: 'STA-SYNTH-CMD',
    dutyPositionCode: 'POS-SYNTH-CMDPOST',
    personnelId: 'per_synth_06',
    employeeCode: 'SYN-PER-006',
    swapStatus: 'none',
    swapWithPersonnelId: null,
    swapRequestedByUid: null,
    swapReason: '',
    swapReviewedByUid: null,
    swapReviewComment: '',
    rosterNote: 'Terbatas L3_RESTRICTED.',
  },
];

const INITIAL_ATTENDANCE: OpsAttendanceRecord[] = [
  {
    attendanceId: 'oat_synth_01',
    rosterEntryId: 'rst_synth_01',
    airportCode: 'CGK',
    shiftDate: '2026-12-30',
    shiftCode: 'SHIFT-PAGI',
    stationCode: 'STA-SYNTH-MAIN',
    personnelId: 'per_synth_01',
    employeeCode: 'SYN-PER-001',
    status: 'present',
    availabilityAfter: 'on_duty',
    note: 'Kehadiran operasional shift sintetis.',
    recordedByUid: 'usr_synth_maker',
    recordedByName: 'Penyelia Sintetis (Maker)',
    recordedAt: SEED_TS,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
  {
    attendanceId: 'oat_synth_02',
    rosterEntryId: 'rst_synth_02',
    airportCode: 'CGK',
    shiftDate: '2026-12-30',
    shiftCode: 'SHIFT-PAGI',
    stationCode: 'STA-SYNTH-MAIN',
    personnelId: 'per_synth_02',
    employeeCode: 'SYN-PER-002',
    status: 'standby',
    availabilityAfter: 'available',
    note: 'Siaga cadangan menunggu tukar shift.',
    recordedByUid: 'usr_synth_maker',
    recordedByName: 'Penyelia Sintetis (Maker)',
    recordedAt: SEED_TS,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

const INITIAL_LICENSES: readonly OpsLicenseStatusSummary[] = [
  {
    summaryId: 'lic_stub_01',
    airportCode: 'CGK',
    personnelId: 'per_synth_01',
    employeeCode: 'SYN-PER-001',
    competencyCode: 'COMP-SYNTH-GEN-01',
    competencyLabel: 'Kompetensi Generik A [STUB]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'valid',
    expiresAt: '2027-12-31',
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Bukan sertifikat resmi.',
  },
  {
    summaryId: 'lic_stub_02',
    airportCode: 'CGK',
    personnelId: 'per_synth_02',
    employeeCode: 'SYN-PER-002',
    competencyCode: 'COMP-SYNTH-GEN-02',
    competencyLabel: 'Kompetensi Generik B [STUB]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'expiring',
    expiresAt: '2027-01-15',
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Simulasi peringatan masa berlaku.',
  },
  {
    summaryId: 'lic_stub_03',
    airportCode: 'CGK',
    personnelId: 'per_synth_03',
    employeeCode: 'SYN-PER-003',
    competencyCode: 'COMP-SYNTH-GEN-01',
    competencyLabel: 'Kompetensi Generik A [STUB]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'STATUS_UNAVAILABLE',
    expiresAt: null,
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Port belum terintegrasi (fail-closed).',
  },
  {
    summaryId: 'lic_stub_04',
    airportCode: 'CGK',
    personnelId: 'per_synth_04',
    employeeCode: 'SYN-PER-004',
    competencyCode: 'COMP-SYNTH-GEN-02',
    competencyLabel: 'Kompetensi Generik B [STUB]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'expired',
    expiresAt: '2026-11-30',
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Pelatihan dikelola di ARFF ACADEMY.',
  },
  {
    summaryId: 'lic_stub_05',
    airportCode: 'CGK',
    personnelId: 'per_synth_05',
    employeeCode: 'SYN-PER-005',
    competencyCode: 'COMP-SYNTH-GEN-01',
    competencyLabel: 'Kompetensi Generik A [STUB]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'unknown',
    expiresAt: null,
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Menunggu verifikasi kontrak port.',
  },
  {
    summaryId: 'lic_stub_06',
    airportCode: 'CGK',
    personnelId: 'per_synth_06',
    employeeCode: 'SYN-PER-006',
    competencyCode: 'COMP-SYNTH-CMD-01',
    competencyLabel: 'Kompetensi Komando [STUB L3]',
    sourceSystem: 'ARFF_ACADEMY_PASSIVE_STUB',
    portStatus: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    validityStatus: 'STATUS_UNAVAILABLE',
    expiresAt: null,
    lastSyncedAt: null,
    requirementStatus: 'PENDING_REGULATORY_BASELINE',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    note: 'Port ARFF ACADEMY pasif.',
  },
];

export function OpsPersonnelPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [profiles, setProfiles] = useState<OpsPersonnelProfile[]>(INITIAL_PROFILES);
  const [rosters, setRosters] = useState<OpsRosterEntry[]>(INITIAL_ROSTER);
  const [attendance, setAttendance] = useState<OpsAttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [selectedRosterId, setSelectedRosterId] = useState<string | null>(INITIAL_ROSTER[0].recordId);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [dateFilter, setDateFilter] = useState<string>('');
  const [pletonFilter, setPletonFilter] = useState<string>('');

  // Draft roster creator form state
  const [newDate, setNewDate] = useState('2026-12-30');
  const [newShiftCode, setNewShiftCode] = useState('SHIFT-PAGI');
  const [newPersonnelId, setNewPersonnelId] = useState('per_synth_04');
  const [newStationCode, setNewStationCode] = useState('STA-SYNTH-MAIN');
  const [newPositionCode, setNewPositionCode] = useState('POS-SYNTH-OPR');

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({
      role: actor.role,
      permissions: getRolePermissions(actor.role),
    }),
    [actor.role]
  );

  const canRestricted = hasOpsPersonnelCapability(principal, 'ops.personnel.restricted_read');
  const canManageRoster = hasOpsPersonnelCapability(principal, 'ops.roster.manage');
  const canApproveRoster = hasOpsPersonnelCapability(principal, 'ops.roster.approve');
  const canRecordAttendance = hasOpsPersonnelCapability(principal, 'ops.attendance.record');

  const visibleStations = useMemo(
    () =>
      INITIAL_STATIONS_RO.filter(
        (s) =>
          actor.airportScope.includes(s.airportCode) &&
          (!isRestrictedOpsPersonnelConfidentiality(s.confidentialityLevel) || canRestricted)
      ),
    [actor.airportScope, canRestricted]
  );

  const visibleProfiles = useMemo(
    () =>
      profiles.filter(
        (p) =>
          p.isLatestVersion &&
          actor.airportScope.includes(p.airportCode) &&
          (!isRestrictedOpsPersonnelConfidentiality(p.confidentialityLevel) || canRestricted)
      ),
    [profiles, actor.airportScope, canRestricted]
  );

  const visibleRoster = useMemo(
    () =>
      rosters.filter(
        (r) =>
          r.isLatestVersion &&
          actor.airportScope.includes(r.airportCode) &&
          (!isRestrictedOpsPersonnelConfidentiality(r.confidentialityLevel) || canRestricted) &&
          (!dateFilter || r.shiftDate === dateFilter) &&
          (!pletonFilter || r.pletonCode === pletonFilter)
      ),
    [rosters, actor.airportScope, canRestricted, dateFilter, pletonFilter]
  );

  const visibleLicenses = useMemo(() => {
    const ids = new Set(visibleProfiles.map((p) => p.recordId));
    return INITIAL_LICENSES.filter((l) => ids.has(l.personnelId));
  }, [visibleProfiles]);

  const visibleAttendance = useMemo(
    () => attendance.filter((a) => actor.airportScope.includes(a.airportCode)),
    [attendance, actor.airportScope]
  );

  const conflicts = useMemo(() => findRosterConflicts(visibleRoster), [visibleRoster]);

  const selectedRoster = useMemo(
    () => rosters.find((r) => r.recordId === selectedRosterId) ?? null,
    [rosters, selectedRosterId]
  );

  const selectedHistory = useMemo(() => {
    if (!selectedRoster) return [];
    return rosters
      .filter((r) => r.versionGroupId === selectedRoster.versionGroupId)
      .sort((a, b) => a.version - b.version);
  }, [rosters, selectedRoster]);

  const calendarDates = useMemo(() => {
    const set = new Set<string>(['2026-12-30', '2026-12-31']);
    for (const r of visibleRoster) set.add(r.shiftDate);
    return Array.from(set).sort();
  }, [visibleRoster]);

  function handleCreateDraft() {
    if (!canManageRoster) {
      setFeedback({ kind: 'error', text: 'Izin ops.roster.manage diperlukan untuk membuat draf jadwal.' });
      return;
    }
    if (!actor.airportScope.includes('CGK')) {
      setFeedback({ kind: 'error', text: 'Akses ditolak: bandara CGK berada di luar cakupan Anda.' });
      return;
    }
    const tpl = INITIAL_TEMPLATES.find((t) => t.shiftCode === newShiftCode) ?? INITIAL_TEMPLATES[0];
    const prof = visibleProfiles.find((p) => p.recordId === newPersonnelId);
    if (!prof) {
      setFeedback({ kind: 'error', text: 'Personel tidak ditemukan atau terbatasi klasifikasi L3.' });
      return;
    }
    const win = {
      shiftDate: newDate,
      startTime: tpl.startTime,
      endTime: tpl.endTime,
      crossesMidnight: tpl.crossesMidnight || parseTimeToMinutes(tpl.endTime) <= parseTimeToMinutes(tpl.startTime),
    };
    const clash = rosters.find(
      (r) =>
        r.isLatestVersion &&
        r.approvalStatus !== 'archived' &&
        r.approvalStatus !== 'rejected' &&
        r.personnelId === prof.recordId &&
        shiftsOverlap(win, r)
    );
    if (clash) {
      setFeedback({
        kind: 'error',
        text: `Benturan jadwal ditolak: ${prof.employeeCode} sudah terdaftar pada ${clash.shiftDate} ${clash.startTime}–${clash.endTime}.`,
      });
      return;
    }
    const id = `rst_synth_${rosters.length + 1}`;
    const now = new Date().toISOString();
    const created: OpsRosterEntry = {
      ...env(id, `grp_rst_${rosters.length + 1}`, 'L2_INTERNAL', 'draft', `new${rosters.length + 1}`),
      createdByUid: actor.uid,
      createdByName: actor.label,
      createdAt: now,
      updatedAt: now,
      shiftDate: newDate,
      pletonCode: prof.pletonCode,
      shiftCode: tpl.shiftCode,
      startTime: tpl.startTime,
      endTime: tpl.endTime,
      crossesMidnight: win.crossesMidnight,
      stationCode: newStationCode,
      dutyPositionCode: newPositionCode,
      personnelId: prof.recordId,
      employeeCode: prof.employeeCode,
      swapStatus: 'none',
      swapWithPersonnelId: null,
      swapRequestedByUid: null,
      swapReason: '',
      swapReviewedByUid: null,
      swapReviewComment: '',
      rosterNote: 'Draf jadwal dibuat melalui preview sintetis.',
    };
    setRosters((prev) => [...prev, created]);
    setSelectedRosterId(id);
    setFeedback({ kind: 'ok', text: `Draf jadwal ${id} berhasil dibuat untuk ${prof.employeeCode}.` });
  }

  function handleSubmit(entry: OpsRosterEntry) {
    if (!canManageRoster) {
      setFeedback({ kind: 'error', text: 'Izin ops.roster.submit diperlukan.' });
      return;
    }
    setRosters((prev) =>
      prev.map((r) =>
        r.recordId === entry.recordId
          ? { ...r, approvalStatus: 'in_review', submittedByUid: actor.uid, submittedAt: new Date().toISOString() }
          : r
      )
    );
    setFeedback({ kind: 'ok', text: `${entry.recordId} diajukan ke antrean tinjauan independen.` });
  }

  function handleDecision(entry: OpsRosterEntry, decision: 'approved' | 'rejected') {
    if (!canApproveRoster) {
      setFeedback({ kind: 'error', text: 'Peran Anda tidak berwenang menyetujui atau menolak jadwal.' });
      return;
    }
    if (entry.createdByUid === actor.uid || entry.submittedByUid === actor.uid) {
      setFeedback({
        kind: 'error',
        text: 'Pemisahan tugas aktif: pembuat atau pengaju dilarang menyetujui jadwalnya sendiri.',
      });
      return;
    }
    setRosters((prev) =>
      prev.map((r) =>
        r.recordId === entry.recordId
          ? {
              ...r,
              approvalStatus: decision,
              reviewedByUid: actor.uid,
              reviewedByName: actor.label,
              reviewedAt: new Date().toISOString(),
              reviewComment: decision === 'approved' ? 'Disetujui dalam simulasi lokal.' : 'Ditolak untuk perbaikan.',
            }
          : r
      )
    );
    setFeedback({ kind: 'ok', text: `${entry.recordId} diperbarui menjadi ${OPS_PERSONNEL_STATUS_LABELS[decision]}.` });
  }

  function handleRevise(entry: OpsRosterEntry) {
    if (!canManageRoster) {
      setFeedback({ kind: 'error', text: 'Izin ops.roster.revise diperlukan.' });
      return;
    }
    const group = rosters.filter((r) => r.versionGroupId === entry.versionGroupId);
    const maxVer = Math.max(...group.map((g) => g.version));
    const newId = `${entry.recordId}_v${maxVer + 1}`;
    const revised: OpsRosterEntry = {
      ...entry,
      recordId: newId,
      version: maxVer + 1,
      previousVersionId: entry.recordId,
      approvalStatus: 'draft',
      isLatestVersion: true,
      createdByUid: actor.uid,
      createdByName: actor.label,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      snapshotSha256: `synth_rev_v${maxVer + 1}_sha256`,
      updatedAt: new Date().toISOString(),
    };
    setRosters((prev) => [
      ...prev.map((r) => (r.versionGroupId === entry.versionGroupId ? { ...r, isLatestVersion: false } : r)),
      revised,
    ]);
    setSelectedRosterId(newId);
    setFeedback({ kind: 'ok', text: `Versi revisi v${maxVer + 1} dibuat tanpa mengubah v${entry.version}.` });
  }

  function handleRecordAttendance(entry: OpsRosterEntry, status: OpsAttendanceStatus) {
    if (!canRecordAttendance) {
      setFeedback({ kind: 'error', text: 'Izin ops.attendance.record diperlukan.' });
      return;
    }
    const availabilityAfter =
      status === 'present' || status === 'late'
        ? 'on_duty'
        : status === 'excused'
          ? 'leave_placeholder'
          : status === 'absent'
            ? 'unavailable_placeholder'
            : 'available';
    const next: OpsAttendanceRecord = {
      attendanceId: `oat_synth_${Date.now()}`,
      rosterEntryId: entry.recordId,
      airportCode: entry.airportCode,
      shiftDate: entry.shiftDate,
      shiftCode: entry.shiftCode,
      stationCode: entry.stationCode,
      personnelId: entry.personnelId,
      employeeCode: entry.employeeCode,
      status,
      availabilityAfter,
      note: 'Dicatat dari preview operasional sintetis.',
      recordedByUid: actor.uid,
      recordedByName: actor.label,
      recordedAt: new Date().toISOString(),
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    setAttendance((prev) => [next, ...prev.filter((a) => a.rosterEntryId !== entry.recordId)]);
    setProfiles((prev) =>
      prev.map((p) => (p.recordId === entry.personnelId ? { ...p, availabilityStatus: availabilityAfter } : p))
    );
    setFeedback({
      kind: 'ok',
      text: `Kehadiran ${entry.employeeCode} tercatat: ${OPS_ATTENDANCE_LABELS[status]}.`,
    });
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-[#0B1F3A] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ARFF CORE
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'dashboard' ? 'text-white underline underline-offset-8' : 'hover:text-white'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'calendar' ? 'text-white underline underline-offset-8' : 'hover:text-white'
              }`}
            >
              Kalender
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('personnel')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'personnel' ? 'text-white underline underline-offset-8' : 'hover:text-white'
              }`}
            >
              Personel
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'attendance' ? 'text-white underline underline-offset-8' : 'hover:text-white'
              }`}
            >
              Kehadiran
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('governance')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'governance' ? 'text-white underline underline-offset-8' : 'hover:text-white'
              }`}
            >
              Tata Kelola
            </button>
          </nav>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className="px-4 py-2 text-xs font-semibold bg-[#008B8B] hover:bg-[#007373] text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kelola Shift
          </button>
        </div>
      </header>

      {/* Synthetic Mode Notice & Workspace Toolbar */}
      <main className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">{OPS_PERSONNEL_SYNTHETIC_BANNER}</p>
          <p className="text-amber-800">{OPS_PERSONNEL_NO_BASELINE_NOTICE}</p>
        </div>

        <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Personnel &amp; Shift Management
            </h1>
            <p className="text-xs text-slate-600">
              CR-OPS-001 Increment 02 · Mode Lokal Sintetis · Tanpa PII · Port ARFF ACADEMY Pasif
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <span className="font-medium whitespace-nowrap">Simulasi Peran:</span>
              <select
                value={actorUid}
                onChange={(e) => {
                  setActorUid(e.target.value);
                  setFeedback(null);
                }}
                className="bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-[#101828]"
              >
                {SIMULATED_ACTORS.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* Mobile Tab Strip */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto pb-1">
          {(['dashboard', 'calendar', 'personnel', 'attendance', 'governance'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t ? 'bg-[#0B1F3A] text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {t === 'dashboard'
                ? 'Dashboard'
                : t === 'calendar'
                  ? 'Kalender'
                  : t === 'personnel'
                    ? 'Personel'
                    : t === 'attendance'
                      ? 'Kehadiran'
                      : 'Tata Kelola'}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 text-xs rounded-md border flex items-center justify-between gap-4 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* TAB 1: DASHBOARD & READINESS */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Profil Personel Terlihat</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleProfiles.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Cakupan: {actor.airportScope.join(', ')} · {canRestricted ? 'L1–L3' : 'L1–L2'}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Entri Roster Aktif</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleRoster.length}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {visibleRoster.filter((r) => r.approvalStatus === 'approved').length} disetujui ·{' '}
                  {visibleRoster.filter((r) => r.swapStatus === 'pending_review').length} tukar shift
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Benturan Jadwal</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {conflicts.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">Validasi lintas tengah malam aktif</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Status Kesiapan Regulasi</p>
                <p className="mt-1 text-sm font-bold text-amber-800">
                  INCOMPLETE_NO_BASELINE
                </p>
                <p className="mt-1 text-xs text-slate-500">Standar minimum belum ditetapkan</p>
              </div>
            </div>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0B1F3A]">
                    Kesenjangan Personel per Shift &amp; Stasiun (Read-Only Inc. 01)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Kolom kebutuhan minimum sengaja dikosongkan (null) hingga regulasi resmi diverifikasi.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tanggal</th>
                      <th className="px-4 py-3 font-semibold">Shift</th>
                      <th className="px-4 py-3 font-semibold">Stasiun (Inc. 01)</th>
                      <th className="px-4 py-3 font-semibold text-right">Terjadwal</th>
                      <th className="px-4 py-3 font-semibold text-right">Disetujui</th>
                      <th className="px-4 py-3 font-semibold text-right">Minimum Resmi</th>
                      <th className="px-4 py-3 font-semibold">Status Kesiapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {calendarDates.length === 0 || visibleRoster.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                          Tidak ada jadwal terlihat untuk cakupan bandara {actor.airportScope.join(', ')}.
                        </td>
                      </tr>
                    ) : (
                      INITIAL_TEMPLATES.flatMap((tpl) =>
                        calendarDates.map((d) => {
                          const items = visibleRoster.filter(
                            (r) => r.shiftDate === d && r.shiftCode === tpl.shiftCode
                          );
                          if (items.length === 0) return null;
                          return (
                            <tr key={`${d}-${tpl.shiftCode}`} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono tabular-nums">{d}</td>
                              <td className="px-4 py-3">{tpl.shiftCode}</td>
                              <td className="px-4 py-3 font-mono">
                                {Array.from(new Set(items.map((i) => i.stationCode))).join(', ')}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {items.length}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {items.filter((i) => i.approvalStatus === 'approved').length}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-slate-500">
                                NULL
                              </td>
                              <td className="px-4 py-3 text-amber-800 font-medium">
                                INCOMPLETE_NO_BASELINE
                              </td>
                            </tr>
                          );
                        })
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
                <h3 className="text-sm font-semibold text-[#0B1F3A]">
                  Referensi Stasiun Read-Only (CR-OPS-001 Inc. 01)
                </h3>
                {visibleStations.length === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada stasiun dalam cakupan bandara Anda.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {visibleStations.map((st) => (
                      <li key={st.recordId} className="py-2.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium text-[#101828]">{st.name}</p>
                          <p className="text-slate-500 font-mono">
                            {st.code} · {st.confidentialityLevel} · {st.approvalStatus}
                          </p>
                        </div>
                        <span className="text-slate-500 shrink-0">Read-Only</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
                <h3 className="text-sm font-semibold text-[#0B1F3A]">
                  Kontrak Port Pasif ARFF ACADEMY
                </h3>
                <p className="text-xs text-slate-600">
                  {ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR.direction}
                </p>
                <p className="text-xs font-mono text-slate-700">
                  Status: {ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR.status} · Network Calls: Dinonaktifkan
                </p>
                <p className="text-xs text-slate-500">
                  ARFF ACADEMY tetap menjadi sistem utama pelatihan dan sertifikasi. Modul ini hanya menampilkan ringkasan pasif.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: CALENDAR & ROSTER */}
        {activeTab === 'calendar' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Tambah Draf Jadwal Shift (Validasi Benturan Otomatis)
                </h2>
                <span className="text-xs text-slate-500">
                  {canManageRoster ? 'Wewenang: kelola draf aktif' : 'Hanya baca untuk peran saat ini'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                />
                <select
                  value={newShiftCode}
                  onChange={(e) => setNewShiftCode(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {INITIAL_TEMPLATES.map((t) => (
                    <option key={t.templateId} value={t.shiftCode}>
                      {t.shiftCode} ({t.startTime}–{t.endTime})
                    </option>
                  ))}
                </select>
                <select
                  value={newPersonnelId}
                  onChange={(e) => setNewPersonnelId(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {visibleProfiles.map((p) => (
                    <option key={p.recordId} value={p.recordId}>
                      {p.employeeCode} · {p.pletonCode}
                    </option>
                  ))}
                </select>
                <select
                  value={newStationCode}
                  onChange={(e) => setNewStationCode(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {visibleStations.map((s) => (
                    <option key={s.recordId} value={s.code}>
                      {s.code}
                    </option>
                  ))}
                </select>
                <select
                  value={newPositionCode}
                  onChange={(e) => setNewPositionCode(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {INITIAL_POSITIONS.map((p) => (
                    <option key={p.positionId} value={p.positionCode}>
                      {p.positionCode}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCreateDraft}
                  className="px-4 py-2 bg-[#0B1F3A] hover:bg-[#132F54] text-white font-semibold rounded-md whitespace-nowrap cursor-pointer"
                >
                  Buat Draf
                </button>
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2">
                <span className="text-slate-600">Tanggal:</span>
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-md px-3 py-1.5 font-mono"
                >
                  <option value="">Semua Tanggal</option>
                  <option value="2026-12-30">2026-12-30</option>
                  <option value="2026-12-31">2026-12-31</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                <span className="text-slate-600">Pleton:</span>
                <select
                  value={pletonFilter}
                  onChange={(e) => setPletonFilter(e.target.value)}
                  className="bg-white border border-slate-300 rounded-md px-3 py-1.5"
                >
                  <option value="">Semua Pleton</option>
                  <option value="PLT-A">PLT-A</option>
                  <option value="PLT-B">PLT-B</option>
                  <option value="PLT-C">PLT-C</option>
                </select>
              </label>
            </div>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {calendarDates.map((d) => (
                <div key={d} className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-semibold text-[#0B1F3A] font-mono tabular-nums">
                      {d}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {visibleRoster.filter((r) => r.shiftDate === d).length} penugasan
                    </span>
                  </div>
                  <div className="space-y-2">
                    {INITIAL_TEMPLATES.map((tpl) => {
                      const items = visibleRoster.filter(
                        (r) => r.shiftDate === d && r.shiftCode === tpl.shiftCode
                      );
                      return (
                        <div key={tpl.shiftCode} className="py-2 border-b last:border-b-0 border-slate-100">
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="font-semibold text-[#101828]">
                              {tpl.label} · {tpl.startTime}–{tpl.endTime}
                              {tpl.crossesMidnight ? ' (+1 hari)' : ''}
                            </span>
                            <span className="text-slate-500 tabular-nums">{items.length} personel</span>
                          </div>
                          {items.length === 0 ? (
                            <p className="text-xs text-slate-400">Belum ada penugasan sintetis.</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {items.map((entry) => (
                                <li
                                  key={entry.recordId}
                                  className={`p-2.5 rounded-md border text-xs flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                                    selectedRosterId === entry.recordId
                                      ? 'border-[#008B8B] bg-teal-50/40'
                                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                                  }`}
                                  onClick={() => setSelectedRosterId(entry.recordId)}
                                >
                                  <div>
                                    <p className="font-mono font-semibold text-[#0B1F3A]">
                                      {entry.employeeCode} · {entry.pletonCode} · v{entry.version}
                                    </p>
                                    <p className="text-slate-600">
                                      {entry.stationCode} / {entry.dutyPositionCode} ·{' '}
                                      {OPS_PERSONNEL_STATUS_LABELS[entry.approvalStatus]}
                                      {entry.swapStatus === 'pending_review' ? ' · Tukar Shift Tertunda' : ''}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {entry.approvalStatus === 'draft' && canManageRoster && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSubmit(entry);
                                        }}
                                        className="px-2.5 py-1 bg-[#0B1F3A] text-white rounded text-xs cursor-pointer"
                                      >
                                        Ajukan
                                      </button>
                                    )}
                                    {entry.approvalStatus === 'in_review' && canApproveRoster && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDecision(entry, 'approved');
                                        }}
                                        className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                                      >
                                        Setujui
                                      </button>
                                    )}
                                    {entry.approvalStatus === 'approved' && canManageRoster && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRevise(entry);
                                        }}
                                        className="px-2.5 py-1 border border-slate-300 bg-white text-[#101828] rounded text-xs cursor-pointer"
                                      >
                                        Revisi v+1
                                      </button>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* TAB 3: PERSONNEL & POSITIONS */}
        {activeTab === 'personnel' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Daftar Personel Sintetis (Tanpa PII · Tanpa Duplikasi Akun UserService)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Kode</th>
                      <th className="px-4 py-3 font-semibold">Label Sintetis</th>
                      <th className="px-4 py-3 font-semibold">Pleton</th>
                      <th className="px-4 py-3 font-semibold">Stasiun Default</th>
                      <th className="px-4 py-3 font-semibold">Ketersediaan</th>
                      <th className="px-4 py-3 font-semibold">Klasifikasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleProfiles.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                          Tidak ada profil personel untuk cakupan bandara ini.
                        </td>
                      </tr>
                    ) : (
                      visibleProfiles.map((p) => (
                        <tr key={p.recordId} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono font-semibold">{p.employeeCode}</td>
                          <td className="px-4 py-3">{p.displayLabel}</td>
                          <td className="px-4 py-3 font-mono">{p.pletonCode}</td>
                          <td className="px-4 py-3 font-mono">{p.defaultStationCode}</td>
                          <td className="px-4 py-3">{OPS_AVAILABILITY_LABELS[p.availabilityStatus]}</td>
                          <td className="px-4 py-3 font-mono text-slate-600">{p.confidentialityLevel}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: ATTENDANCE & AVAILABILITY */}
        {activeTab === 'attendance' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Pencatatan Kehadiran Shift Operasional (Terpisah dari CR-AEP-001)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Tanggal / Shift</th>
                      <th className="px-4 py-3 font-semibold">Personel</th>
                      <th className="px-4 py-3 font-semibold">Status Tercatat</th>
                      <th className="px-4 py-3 font-semibold">Aksi Cepat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleRoster.map((r) => {
                      const rec = visibleAttendance.find((a) => a.rosterEntryId === r.recordId);
                      return (
                        <tr key={r.recordId} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono tabular-nums">
                            {r.shiftDate} · {r.shiftCode}
                          </td>
                          <td className="px-4 py-3 font-mono">{r.employeeCode}</td>
                          <td className="px-4 py-3">
                            {rec ? OPS_ATTENDANCE_LABELS[rec.status] : 'Belum dicatat'}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {(['present', 'excused', 'absent'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleRecordAttendance(r, st)}
                                  className="px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-50 rounded text-xs cursor-pointer"
                                >
                                  {OPS_ATTENDANCE_LABELS[st]}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: LICENSES & GOVERNANCE */}
        {activeTab === 'governance' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Ringkasan Lisensi &amp; Kompetensi Pasif (ARFF ACADEMY Stub)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tidak menetapkan persyaratan kompetensi wajib; seluruh nilai berstatus PENDING_REGULATORY_BASELINE.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Personel</th>
                      <th className="px-4 py-3 font-semibold">Kompetensi</th>
                      <th className="px-4 py-3 font-semibold">Status Port</th>
                      <th className="px-4 py-3 font-semibold">Masa Berlaku</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleLicenses.map((lic) => (
                      <tr key={lic.summaryId}>
                        <td className="px-4 py-3 font-mono">{lic.employeeCode}</td>
                        <td className="px-4 py-3">{lic.competencyLabel}</td>
                        <td className="px-4 py-3">{OPS_LICENSE_STATUS_LABELS[lic.validityStatus]}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{lic.expiresAt ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
                <h3 className="text-sm font-semibold text-[#0B1F3A]">
                  Riwayat Versi Roster Terpilih
                </h3>
                {selectedRoster ? (
                  <ul className="divide-y divide-slate-200 text-xs">
                    {selectedHistory.map((h) => (
                      <li key={h.recordId} className="py-2">
                        <p className="font-mono font-semibold">
                          v{h.version} · {h.recordId} · {OPS_PERSONNEL_STATUS_LABELS[h.approvalStatus]}
                        </p>
                        <p className="text-slate-500 font-mono truncate">
                          SHA-256: {h.snapshotSha256 ?? '—'}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">Pilih entri di tab Kalender untuk memeriksa riwayat versi.</p>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
                <h3 className="text-sm font-semibold text-[#0B1F3A]">
                  Modul Existing yang Tidak Diduplikasi
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {OPS_EXCLUDED_EXISTING_MODULES.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
