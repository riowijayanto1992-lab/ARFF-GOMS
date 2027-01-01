/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Isolated Personnel & Shift Management Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration with CR-OPS-001 Inc. 01 OpsMasterDataService (stations)
 * - Passive ARFF ACADEMY QualificationStatusPort adapter (fail-closed STATUS_UNAVAILABLE)
 * - Zero PII & zero duplicate account management / zero duplicate CR-AEP-001 attendance
 * - Zero fabricated staffing minimums or competency requirements (INCOMPLETE_NO_BASELINE)
 * - Layered RBAC (hasOpsPersonnelCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate
 * - Cross-midnight-aware schedule conflict detection (409 SHIFT_CONFLICT)
 * - Maker-checker Segregation of Duties on roster approval AND shift swap approval
 * - Immutable approved & archived records + versioning + non-destructive rollback + SHA-256
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell)
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import type { QualificationStatusPort } from '../../../shared/opsMasterData.ts';
import {
  ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR,
  OPS_EXCLUDED_EXISTING_MODULES,
  OPS_PERSONNEL_NO_BASELINE_NOTICE,
  OPS_PERSONNEL_SCHEMA_VERSION,
  OPS_PERSONNEL_STATUS_TRANSITIONS,
  OPS_PERSONNEL_SYNTHETIC_BANNER,
  canTransitionOpsPersonnelStatus,
  createPassiveArffAcademyPort,
  findRosterConflicts,
  hasOpsPersonnelCapability,
  isImmutableOpsPersonnelStatus,
  isRestrictedOpsPersonnelConfidentiality,
  parseTimeToMinutes,
  shiftsOverlap,
  type OpsAttendanceRecord,
  type OpsAttendanceStatus,
  type OpsAvailabilityStatus,
  type OpsCalendarDayCell,
  type OpsDutyPosition,
  type OpsLicenseStatusSummary,
  type OpsLicenseValidityStatus,
  type OpsPersonnelCapability,
  type OpsPersonnelProfile,
  type OpsPletonShiftTemplate,
  type OpsRosterEntry,
  type OpsShiftDashboardSummary,
  type OpsStaffingGapRow,
  type OpsStationReadOnlyRef,
} from '../../../shared/opsPersonnel.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import {
  InMemoryOpsPersonnelRepository,
  type OpsPersonnelRepository,
} from './opsPersonnelRepository.ts';
import {
  buildSyntheticAttendanceSeed,
  buildSyntheticDutyPositions,
  buildSyntheticLicenseStubSeed,
  buildSyntheticPersonnelProfiles,
  buildSyntheticRosterSeed,
  buildSyntheticShiftTemplates,
} from './opsPersonnelSeed.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function canonicalSha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) {
        out[k] = sortKeys(obj[k]);
      }
      return out;
    }
    return v;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(value))).digest('hex');
}

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const codeSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib berformat YYYY-MM-DD.');

const timeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, 'Waktu wajib berformat HH:MM (24 jam).')
  .refine((v) => parseTimeToMinutes(v) >= 0, 'Waktu tidak valid.');

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((val) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(val), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const noPiiText = (min: number, max: number) =>
  safeText(min, max).refine(
    (val) =>
      !/@/.test(val) &&
      !/\b\d{12,18}\b/.test(val) &&
      !/(\+62|08\d{7,})/.test(val),
    {
      message: 'Mode lokal sintetis melarang pencantuman email, NIK, atau nomor telepon (PII).',
    }
  );

const createProfileSchema = z
  .object({
    employeeCode: codeSchema,
    displayLabel: noPiiText(3, 120),
    airportCode: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .regex(/^[A-Z0-9]+$/)
      .optional(),
    linkedUserUid: z.string().trim().min(3).max(80).nullable().optional(),
    pletonCode: codeSchema,
    defaultStationCode: codeSchema,
    dutyPositionCode: codeSchema,
    operationalRoleLabel: noPiiText(3, 120),
    availabilityStatus: z
      .enum([
        'available',
        'on_duty',
        'off_duty',
        'leave_placeholder',
        'training_placeholder',
        'unavailable_placeholder',
      ])
      .default('available'),
    assignmentNote: noPiiText(3, 500),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const createRosterSchema = z
  .object({
    shiftDate: dateSchema,
    pletonCode: codeSchema,
    shiftCode: codeSchema,
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
    crossesMidnight: z.boolean().optional(),
    stationCode: codeSchema,
    dutyPositionCode: codeSchema,
    personnelId: z.string().trim().min(3).max(80),
    airportCode: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .regex(/^[A-Z0-9]+$/)
      .optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    rosterNote: noPiiText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const updateRosterDraftSchema = z
  .object({
    shiftDate: dateSchema.optional(),
    pletonCode: codeSchema.optional(),
    shiftCode: codeSchema.optional(),
    startTime: timeSchema.optional(),
    endTime: timeSchema.optional(),
    crossesMidnight: z.boolean().optional(),
    stationCode: codeSchema.optional(),
    dutyPositionCode: codeSchema.optional(),
    personnelId: z.string().trim().min(3).max(80).optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    rosterNote: noPiiText(3, 500).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const recordAttendanceSchema = z
  .object({
    rosterEntryId: z.string().trim().min(3).max(80),
    status: z.enum(['present', 'late', 'excused', 'absent', 'standby']),
    note: noPiiText(2, 400).default('Catatan kehadiran operasional sintetis.'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const swapRequestSchema = z
  .object({
    swapWithPersonnelId: z.string().trim().min(3).max(80),
    reason: noPiiText(5, 500),
  })
  .strict();

const swapDecisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: noPiiText(3, 500),
  })
  .strict();

const ENVELOPE_KEYS = new Set<string>([
  'recordId',
  'versionGroupId',
  'schemaVersion',
  'airportCode',
  'dataOrigin',
  'isOfficialCgkData',
  'syntheticBanner',
  'approvalStatus',
  'version',
  'previousVersionId',
  'restoredFromVersionId',
  'isLatestVersion',
  'snapshotSha256',
  'createdByUid',
  'createdByName',
  'submittedByUid',
  'submittedAt',
  'reviewedByUid',
  'reviewedByName',
  'reviewedAt',
  'reviewComment',
  'archivedByUid',
  'archivedAt',
  'archiveReason',
  'createdAt',
  'updatedAt',
]);

function mapAttendanceToAvailability(status: OpsAttendanceStatus): OpsAvailabilityStatus {
  switch (status) {
    case 'present':
    case 'late':
      return 'on_duty';
    case 'excused':
      return 'leave_placeholder';
    case 'absent':
      return 'unavailable_placeholder';
    case 'standby':
    default:
      return 'available';
  }
}

export interface OpsPersonnelRosterFilters {
  shiftDate?: string;
  shiftCode?: string;
  pletonCode?: string;
  stationCode?: string;
  approvalStatus?: OpsRosterEntry['approvalStatus'];
  includeHistorical?: boolean;
}

export class OpsPersonnelService {
  private readonly repo: OpsPersonnelRepository;
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly academyPort: QualificationStatusPort;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    options: {
      repository?: OpsPersonnelRepository;
      academyPort?: QualificationStatusPort;
      seedSynthetic?: boolean;
    } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.repo = options.repository ?? new InMemoryOpsPersonnelRepository();
    this.academyPort = options.academyPort ?? createPassiveArffAcademyPort();

    if (options.seedSynthetic !== false) {
      for (const pos of buildSyntheticDutyPositions()) this.repo.savePosition(pos);
      for (const tpl of buildSyntheticShiftTemplates()) this.repo.saveTemplate(tpl);
      for (const prof of buildSyntheticPersonnelProfiles()) {
        this.repo.saveProfile({ ...prof, snapshotSha256: this.computeProfileHash(prof) });
      }
      for (const rst of buildSyntheticRosterSeed()) {
        this.repo.saveRoster({ ...rst, snapshotSha256: this.computeRosterHash(rst) });
      }
      for (const att of buildSyntheticAttendanceSeed()) this.repo.saveAttendance(att);
      for (const lic of buildSyntheticLicenseStubSeed()) this.repo.saveLicense(lic);
    }
  }

  public computeProfileHash(rec: OpsPersonnelProfile): string {
    const { snapshotSha256: _h, updatedAt: _u, isLatestVersion: _l, ...stable } = rec;
    return canonicalSha256(stable);
  }

  public computeRosterHash(rec: OpsRosterEntry): string {
    const { snapshotSha256: _h, updatedAt: _u, isLatestVersion: _l, ...stable } = rec;
    return canonicalSha256(stable);
  }

  public getMeta() {
    return {
      banner: OPS_PERSONNEL_SYNTHETIC_BANNER,
      noBaselineNotice: OPS_PERSONNEL_NO_BASELINE_NOTICE,
      schemaVersion: OPS_PERSONNEL_SCHEMA_VERSION,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      excludedExistingModules: OPS_EXCLUDED_EXISTING_MODULES,
      transitions: OPS_PERSONNEL_STATUS_TRANSITIONS,
      passivePorts: [
        {
          portName: 'CR_OPS_001_INC01_STATION_READONLY',
          targetSystem: 'CR-OPS-001 Increment 01 (Operational Master Data)',
          direction: 'Inc. 01 → Inc. 02 (Read-Only)',
          status: 'INTERNAL_READONLY_CONNECTED' as const,
          networkCallsAllowed: false as const,
        },
        ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR,
      ],
    };
  }

  private assertSyntheticOnly(payload: { dataOrigin?: unknown; isOfficialCgkData?: unknown }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CR-OPS-001 Increment 02 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data aktual CGK belum diotorisasi pada mode lokal sintetis.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsPersonnelCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsPersonnelCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_personnel',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.personnel.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'OPS_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan personel & shift ini.`
      );
    }
  }

  private assertAirportScope(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    correlationId: string,
    resourceId: string
  ): void {
    if (!actor.airportScope.includes(airportCode)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_personnel',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.personnel.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: catatan berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: OpsRosterEntry['confidentialityLevel']
  ): boolean {
    if (!isRestrictedOpsPersonnelConfidentiality(level)) return true;
    return hasOpsPersonnelCapability(actor, 'ops.personnel.restricted_read');
  }

  private commitWithMandatoryAudit(
    mutate: () => void,
    auditInput: {
      actor: AuthenticatedPrincipal;
      airportCode: string;
      opsAction: string;
      resourceId: string;
      correlationId: string;
      beforeSnapshot?: Record<string, unknown> | null;
      afterSnapshot?: Record<string, unknown> | null;
      metadata?: Record<string, unknown>;
    }
  ): void {
    const snap = this.repo.createSnapshot();
    try {
      mutate();
      this.audit.record({
        actorUid: auditInput.actor.uid,
        actorEmail: auditInput.actor.email,
        actorRole: auditInput.actor.role,
        airportCode: auditInput.airportCode,
        action: 'admin.action',
        resourceType: 'ops_personnel',
        resourceId: auditInput.resourceId,
        result: 'SUCCESS',
        correlationId: auditInput.correlationId,
        beforeSnapshot: auditInput.beforeSnapshot ?? null,
        afterSnapshot: auditInput.afterSnapshot ?? null,
        metadata: {
          opsAction: auditInput.opsAction,
          dataOrigin: 'SYNTHETIC',
          ...(auditInput.metadata ?? {}),
        },
        mandatory: true,
      });
    } catch (err) {
      this.repo.restoreSnapshot(snap);
      throw err;
    }
  }

  /**
   * Read-only integration with CR-OPS-001 Increment 01 stations.
   */
  public getReadOnlyStations(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsStationReadOnlyRef[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'stations_readonly');
    const records = this.masterData.list(actor, { domain: 'station' }, correlationId);
    return records
      .filter((r) => r.domain === 'station')
      .map((r) => ({
        recordId: r.recordId,
        code: r.code,
        name: r.name,
        airportCode: r.airportCode,
        confidentialityLevel: r.confidentialityLevel,
        approvalStatus: r.approvalStatus,
        operationalStatus: r.operationalStatus,
        source: 'CR_OPS_001_INC01_READONLY' as const,
      }));
  }

  private assertStationExistsReadOnly(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    stationCode: string,
    correlationId: string
  ): OpsStationReadOnlyRef {
    const normalized = stationCode.trim().toUpperCase();
    const stations = this.getReadOnlyStations(actor, correlationId);
    const match = stations.find(
      (s) => s.airportCode === airportCode && s.code.toUpperCase() === normalized
    );
    if (!match) {
      throw new AppError(
        400,
        'INVALID_STATION_REFERENCE',
        `Stasiun '${normalized}' tidak ditemukan atau berada di luar akses Anda pada Master Data Inc. 01.`
      );
    }
    return match;
  }

  private assertRosterNoConflict(candidate: OpsRosterEntry, excludeGroupId?: string): void {
    const activeEntries = this.repo
      .findAllRosters()
      .filter(
        (r) =>
          r.isLatestVersion &&
          r.recordId !== candidate.recordId &&
          (excludeGroupId ? r.versionGroupId !== excludeGroupId : true) &&
          r.approvalStatus !== 'archived' &&
          r.approvalStatus !== 'rejected' &&
          r.personnelId === candidate.personnelId
      );
    for (const other of activeEntries) {
      if (shiftsOverlap(candidate, other)) {
        throw new AppError(
          409,
          'SHIFT_CONFLICT',
          `Benturan jadwal terdeteksi untuk ${candidate.employeeCode}: ${candidate.shiftDate} ${candidate.startTime}–${candidate.endTime} bertumpuk dengan ${other.shiftDate} ${other.startTime}–${other.endTime} (${other.recordId}).`
        );
      }
    }
  }

  private getRosterVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry {
    const entry = this.repo.findRosterById(recordId);
    if (!entry) {
      throw new AppError(404, 'OPS_ROSTER_NOT_FOUND', 'Entri roster tidak ditemukan.');
    }
    this.assertAirportScope(actor, entry.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, entry.confidentialityLevel)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: entry.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_personnel',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: {
          opsAction: 'ops.personnel.confidentiality_denied',
          confidentialityLevel: entry.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: jadwal berklasifikasi terbatas memerlukan izin restricted_read.'
      );
    }
    return entry;
  }

  public listProfiles(actor: AuthenticatedPrincipal, correlationId: string): OpsPersonnelProfile[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_profiles');
    return this.repo
      .findAllProfiles()
      .filter((p) => p.isLatestVersion)
      .filter((p) => actor.airportScope.includes(p.airportCode))
      .filter((p) => this.canViewConfidentiality(actor, p.confidentialityLevel))
      .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
  }

  public createProfile(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsPersonnelProfile {
    this.assertCapability(actor, 'ops.personnel.manage', correlationId, 'create_profile');
    this.assertSyntheticOnly(rawBody);
    const parsed = createProfileSchema.parse(rawBody);
    const airportCode = parsed.airportCode || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create_profile');

    const employeeCode = parsed.employeeCode.toUpperCase();
    if (this.repo.findProfileByEmployeeCode(airportCode, employeeCode)) {
      throw new AppError(
        409,
        'DUPLICATE_EMPLOYEE_CODE',
        `Kode personel sintetis '${employeeCode}' sudah terdaftar.`
      );
    }
    const station = this.assertStationExistsReadOnly(
      actor,
      airportCode,
      parsed.defaultStationCode,
      correlationId
    );
    if (!this.repo.findPositionByCode(airportCode, parsed.dutyPositionCode)) {
      throw new AppError(
        400,
        'INVALID_POSITION_REFERENCE',
        `Posisi tugas '${parsed.dutyPositionCode}' tidak terdaftar.`
      );
    }

    const now = new Date().toISOString();
    const recordId = makeId('per');
    const draftBase: OpsPersonnelProfile = {
      recordId,
      versionGroupId: makeId('grp'),
      schemaVersion: OPS_PERSONNEL_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      sourceReferenceNote: 'Profil operasional sintetis tanpa PII (tidak menggantikan akun UserService).',
      syntheticBanner: OPS_PERSONNEL_SYNTHETIC_BANNER,
      approvalStatus: 'draft',
      version: 1,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
      employeeCode,
      displayLabel: parsed.displayLabel,
      linkedUserUid: parsed.linkedUserUid ?? null,
      pletonCode: parsed.pletonCode.toUpperCase(),
      defaultStationCode: station.code,
      dutyPositionCode: parsed.dutyPositionCode.toUpperCase(),
      operationalRoleLabel: parsed.operationalRoleLabel,
      availabilityStatus: parsed.availabilityStatus,
      assignmentNote: parsed.assignmentNote,
    };
    const stamped: OpsPersonnelProfile = {
      ...draftBase,
      snapshotSha256: this.computeProfileHash(draftBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveProfile(stamped), {
      actor,
      airportCode,
      opsAction: 'ops.personnel.profile_create',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { employeeCode, stationCode: station.code, pletonCode: stamped.pletonCode },
    });
    return stamped;
  }

  public listPositions(actor: AuthenticatedPrincipal, correlationId: string): OpsDutyPosition[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_positions');
    const visibleStationCodes = new Set(
      this.getReadOnlyStations(actor, correlationId).map((s) => s.code.toUpperCase())
    );
    return this.repo
      .findAllPositions()
      .filter((p) => actor.airportScope.includes(p.airportCode))
      .filter((p) => visibleStationCodes.has(p.stationCode.toUpperCase()))
      .sort((a, b) => a.positionCode.localeCompare(b.positionCode));
  }

  public listTemplates(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsPletonShiftTemplate[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_templates');
    return this.repo
      .findAllTemplates()
      .filter((t) => actor.airportScope.includes(t.airportCode))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  public listRoster(
    actor: AuthenticatedPrincipal,
    filters: OpsPersonnelRosterFilters,
    correlationId: string
  ): OpsRosterEntry[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_roster');
    return this.repo
      .findAllRosters()
      .filter((r) => (filters.includeHistorical ? true : r.isLatestVersion))
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .filter((r) => (filters.shiftDate ? r.shiftDate === filters.shiftDate : true))
      .filter((r) => (filters.shiftCode ? r.shiftCode === filters.shiftCode : true))
      .filter((r) => (filters.pletonCode ? r.pletonCode === filters.pletonCode : true))
      .filter((r) => (filters.stationCode ? r.stationCode === filters.stationCode : true))
      .filter((r) => (filters.approvalStatus ? r.approvalStatus === filters.approvalStatus : true))
      .sort((a, b) =>
        a.shiftDate !== b.shiftDate
          ? a.shiftDate.localeCompare(b.shiftDate)
          : a.startTime !== b.startTime
            ? a.startTime.localeCompare(b.startTime)
            : a.employeeCode.localeCompare(b.employeeCode)
      );
  }

  public getRosterById(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, recordId);
    return this.getRosterVisibleOrThrow(actor, recordId, correlationId);
  }

  public getRosterVersionHistory(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    return this.repo
      .findRosterVersionGroup(current.versionGroupId)
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel));
  }

  public verifyRosterIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): {
    recordId: string;
    version: number;
    expectedSha256: string | null;
    computedSha256: string;
    intact: boolean;
    tamperDetected: boolean;
  } {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, recordId);
    const rec = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    const computed = this.computeRosterHash(rec);
    const intact = Boolean(rec.snapshotSha256 && rec.snapshotSha256 === computed);
    return {
      recordId: rec.recordId,
      version: rec.version,
      expectedSha256: rec.snapshotSha256,
      computedSha256: computed,
      intact,
      tamperDetected: !intact,
    };
  }

  public createRosterEntry(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.manage', correlationId, 'create_roster');
    this.assertSyntheticOnly(rawBody);
    const parsed = createRosterSchema.parse(rawBody);
    const airportCode = parsed.airportCode || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create_roster');

    const profile = this.repo.findProfileById(parsed.personnelId);
    if (!profile || profile.airportCode !== airportCode) {
      throw new AppError(404, 'OPS_PERSONNEL_NOT_FOUND', 'Profil personel tidak ditemukan.');
    }
    if (!this.canViewConfidentiality(actor, profile.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: personel berklasifikasi terbatas memerlukan izin restricted_read.'
      );
    }

    const station = this.assertStationExistsReadOnly(
      actor,
      airportCode,
      parsed.stationCode,
      correlationId
    );
    const pos = this.repo.findPositionByCode(airportCode, parsed.dutyPositionCode);
    if (!pos) {
      throw new AppError(400, 'INVALID_POSITION_REFERENCE', 'Posisi tugas tidak valid.');
    }

    const template = this.repo.findTemplateByShiftCode(airportCode, parsed.shiftCode);
    const startTime = parsed.startTime ?? template?.startTime;
    const endTime = parsed.endTime ?? template?.endTime;
    if (!startTime || !endTime) {
      throw new AppError(
        400,
        'SHIFT_TIME_REQUIRED',
        'Jam mulai/selesai shift wajib diisi bila shiftCode tidak cocok dengan template.'
      );
    }
    const crossesMidnight =
      parsed.crossesMidnight ??
      (template ? template.crossesMidnight : parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime));

    const now = new Date().toISOString();
    const recordId = makeId('rst');
    const draftBase: OpsRosterEntry = {
      recordId,
      versionGroupId: makeId('grp'),
      schemaVersion: OPS_PERSONNEL_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      sourceReferenceNote: 'Entri roster sintetis — bukan jadwal dinas resmi CGK.',
      syntheticBanner: OPS_PERSONNEL_SYNTHETIC_BANNER,
      approvalStatus: 'draft',
      version: 1,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
      shiftDate: parsed.shiftDate,
      pletonCode: parsed.pletonCode.toUpperCase(),
      shiftCode: parsed.shiftCode.toUpperCase(),
      startTime,
      endTime,
      crossesMidnight,
      stationCode: station.code,
      dutyPositionCode: pos.positionCode,
      personnelId: profile.recordId,
      employeeCode: profile.employeeCode,
      swapStatus: 'none',
      swapWithPersonnelId: null,
      swapRequestedByUid: null,
      swapReason: '',
      swapReviewedByUid: null,
      swapReviewComment: '',
      rosterNote: parsed.rosterNote,
    };

    // Strict cross-midnight-aware conflict check BEFORE commit
    this.assertRosterNoConflict(draftBase);

    const stamped: OpsRosterEntry = {
      ...draftBase,
      snapshotSha256: this.computeRosterHash(draftBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(stamped), {
      actor,
      airportCode,
      opsAction: 'ops.roster.create',
      resourceId: recordId,
      correlationId,
      afterSnapshot: {
        shiftDate: stamped.shiftDate,
        shiftCode: stamped.shiftCode,
        stationCode: stamped.stationCode,
        employeeCode: stamped.employeeCode,
      },
    });
    return stamped;
  }

  public updateRosterDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawPatch: Record<string, unknown>,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.manage', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    this.assertSyntheticOnly(rawPatch);

    if (isImmutableOpsPersonnelStatus(current.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        `Roster berstatus '${current.approvalStatus}' bersifat immutable. Gunakan revise/rollback untuk membuat versi baru.`
      );
    }
    if (current.approvalStatus !== 'draft') {
      throw new AppError(
        409,
        'INVALID_LIFECYCLE_STATE',
        'Hanya roster berstatus draf yang dapat disunting langsung.'
      );
    }

    const patch = updateRosterDraftSchema.parse(rawPatch);
    const stationCode = patch.stationCode
      ? this.assertStationExistsReadOnly(actor, current.airportCode, patch.stationCode, correlationId).code
      : current.stationCode;

    let personnelId = current.personnelId;
    let employeeCode = current.employeeCode;
    if (patch.personnelId) {
      const prof = this.repo.findProfileById(patch.personnelId);
      if (!prof || prof.airportCode !== current.airportCode) {
        throw new AppError(404, 'OPS_PERSONNEL_NOT_FOUND', 'Profil personel tidak ditemukan.');
      }
      if (!this.canViewConfidentiality(actor, prof.confidentialityLevel)) {
        throw new AppError(403, 'CONFIDENTIALITY_ACCESS_DENIED', 'Akses personel terbatas.');
      }
      personnelId = prof.recordId;
      employeeCode = prof.employeeCode;
    }

    const startTime = patch.startTime ?? current.startTime;
    const endTime = patch.endTime ?? current.endTime;
    const crossesMidnight =
      patch.crossesMidnight ??
      (patch.startTime || patch.endTime
        ? parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime)
        : current.crossesMidnight);

    const updatedBase: OpsRosterEntry = {
      ...current,
      shiftDate: patch.shiftDate ?? current.shiftDate,
      pletonCode: patch.pletonCode ? patch.pletonCode.toUpperCase() : current.pletonCode,
      shiftCode: patch.shiftCode ? patch.shiftCode.toUpperCase() : current.shiftCode,
      startTime,
      endTime,
      crossesMidnight,
      stationCode,
      dutyPositionCode: patch.dutyPositionCode
        ? patch.dutyPositionCode.toUpperCase()
        : current.dutyPositionCode,
      personnelId,
      employeeCode,
      confidentialityLevel: patch.confidentialityLevel ?? current.confidentialityLevel,
      rosterNote: patch.rosterNote ?? current.rosterNote,
      updatedAt: new Date().toISOString(),
    };

    this.assertRosterNoConflict(updatedBase, current.versionGroupId);

    const updated: OpsRosterEntry = {
      ...updatedBase,
      snapshotSha256: this.computeRosterHash(updatedBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(updated), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.roster.update_draft',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { shiftDate: current.shiftDate, employeeCode: current.employeeCode },
      afterSnapshot: { shiftDate: updated.shiftDate, employeeCode: updated.employeeCode },
    });
    return updated;
  }

  public submitRosterForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.submit', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsPersonnelStatus(current.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → 'in_review' tidak diizinkan.`
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsRosterEntry = {
      ...current,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    const next: OpsRosterEntry = { ...nextBase, snapshotSha256: this.computeRosterHash(nextBase) };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.roster.submit',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: 'in_review', submittedByUid: actor.uid },
    });
    return next;
  }

  public decideRosterReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: { decision: 'approved' | 'rejected'; comment: string },
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.approve', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsPersonnelStatus(current.approvalStatus, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → '${input.decision}' tidak diizinkan.`
      );
    }
    if (current.createdByUid === actor.uid || current.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: current.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_personnel',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.roster.sod_violation', decision: input.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat atau pengaju jadwal dilarang menyetujui/menolak sendiri.'
      );
    }
    if (input.decision === 'approved') {
      this.assertRosterNoConflict(current, current.versionGroupId);
    }

    const now = new Date().toISOString();
    const nextBase: OpsRosterEntry = {
      ...current,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: input.comment.trim(),
      updatedAt: now,
    };
    const next: OpsRosterEntry = { ...nextBase, snapshotSha256: this.computeRosterHash(nextBase) };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: input.decision === 'approved' ? 'ops.roster.approve' : 'ops.roster.reject',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: next.approvalStatus, snapshotSha256: next.snapshotSha256 },
    });
    return next;
  }

  public reopenRejectedRoster(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.manage', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Hanya roster berstatus ditolak yang dapat dibuka kembali ke draf.'
      );
    }
    this.assertRosterNoConflict(current, current.versionGroupId);
    const nextBase: OpsRosterEntry = {
      ...current,
      approvalStatus: 'draft',
      updatedAt: new Date().toISOString(),
    };
    const next: OpsRosterEntry = { ...nextBase, snapshotSha256: this.computeRosterHash(nextBase) };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.roster.reopen',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: 'rejected' },
      afterSnapshot: { approvalStatus: 'draft' },
    });
    return next;
  }

  public createRosterRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.revise', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REVISION_REQUIRES_APPROVED',
        'Revisi versi baru hanya dapat dibuat dari roster berstatus Disetujui (immutable).'
      );
    }
    const group = this.repo.findRosterVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('rst');

    const revisedBase: OpsRosterEntry = {
      ...current,
      recordId: newId,
      approvalStatus: 'draft',
      version: latest.version + 1,
      previousVersionId: current.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    };
    const revised: OpsRosterEntry = {
      ...revisedBase,
      snapshotSha256: this.computeRosterHash(revisedBase),
    };

    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveRoster({ ...latest, isLatestVersion: false });
        }
        this.repo.saveRoster(revised);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.roster.revise',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { sourceRecordId: current.recordId, version: current.version },
        afterSnapshot: { recordId: newId, version: revised.version, approvalStatus: 'draft' },
      }
    );
    return revised;
  }

  public rollbackRosterToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.rollback', correlationId, currentRecordId);
    const current = this.getRosterVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getRosterVisibleOrThrow(actor, targetVersionId, correlationId);

    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(
        400,
        'ROLLBACK_GROUP_MISMATCH',
        'Rollback hanya diizinkan ke versi di dalam grup riwayat roster yang sama.'
      );
    }
    if (current.recordId === target.recordId) {
      throw new AppError(400, 'ROLLBACK_SAME_VERSION', 'Tidak dapat rollback ke versi yang sama.');
    }

    const group = this.repo.findRosterVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('rst');

    const payloadFromTarget: Partial<OpsRosterEntry> = {};
    for (const [k, v] of Object.entries(target)) {
      if (!ENVELOPE_KEYS.has(k)) {
        (payloadFromTarget as Record<string, unknown>)[k] = v;
      }
    }

    const restoredBase: OpsRosterEntry = {
      ...current,
      ...payloadFromTarget,
      recordId: newId,
      approvalStatus: 'draft',
      version: latest.version + 1,
      previousVersionId: latest.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: `Rollback dari v${target.version}: ${reason.trim()}`,
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    };

    this.assertRosterNoConflict(restoredBase, current.versionGroupId);

    const restored: OpsRosterEntry = {
      ...restoredBase,
      snapshotSha256: this.computeRosterHash(restoredBase),
    };

    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveRoster({ ...latest, isLatestVersion: false });
        }
        this.repo.saveRoster(restored);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.roster.rollback',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { latestVersionId: latest.recordId, latestVersion: latest.version },
        afterSnapshot: {
          recordId: newId,
          version: restored.version,
          restoredFromVersionId: target.recordId,
        },
        metadata: { reason: reason.trim() },
      }
    );
    return restored;
  }

  public archiveRoster(
    actor: AuthenticatedPrincipal,
    recordId: string,
    reason: string,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.archive', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsPersonnelStatus(current.approvalStatus, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Roster berstatus '${current.approvalStatus}' tidak dapat diarsipkan.`
      );
    }
    const now = new Date().toISOString();
    const archivedBase: OpsRosterEntry = {
      ...current,
      approvalStatus: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: reason.trim(),
      updatedAt: now,
    };
    const archived: OpsRosterEntry = {
      ...archivedBase,
      snapshotSha256: this.computeRosterHash(archivedBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(archived), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.roster.archive',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: 'archived', archiveReason: reason.trim() },
    });
    return archived;
  }

  /**
   * Shift Swap workflow with SoD (requester !== reviewer) & overlap check for replacement personnel.
   */
  public requestSwap(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.manage', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'SWAP_REQUIRES_APPROVED_ROSTER',
        'Permintaan tukar shift hanya berlaku untuk roster berstatus Disetujui.'
      );
    }
    const parsed = swapRequestSchema.parse(rawBody);
    if (parsed.swapWithPersonnelId === current.personnelId) {
      throw new AppError(400, 'INVALID_SWAP_TARGET', 'Tidak dapat tukar shift dengan personel yang sama.');
    }
    const targetProf = this.repo.findProfileById(parsed.swapWithPersonnelId);
    if (!targetProf || targetProf.airportCode !== current.airportCode) {
      throw new AppError(404, 'OPS_PERSONNEL_NOT_FOUND', 'Personel pengganti tidak ditemukan.');
    }

    // Check replacement personnel has no overlapping shift
    const simulatedCandidate: OpsRosterEntry = {
      ...current,
      personnelId: targetProf.recordId,
      employeeCode: targetProf.employeeCode,
    };
    this.assertRosterNoConflict(simulatedCandidate, current.versionGroupId);

    const updated: OpsRosterEntry = {
      ...current,
      swapStatus: 'pending_review',
      swapWithPersonnelId: targetProf.recordId,
      swapRequestedByUid: actor.uid,
      swapReason: parsed.reason,
      swapReviewedByUid: null,
      swapReviewComment: '',
      updatedAt: new Date().toISOString(),
    };
    // Keep original immutable snapshotSha256 untouched when recording swap metadata on a separate audit line?
    // Better: recompute hash cleanly only for non-approved? No — for swap metadata, create v+1 approved record when approved;
    // here we update swapStatus ONLY on pending request so hash stays verifiable.
    const stamped: OpsRosterEntry = {
      ...updated,
      snapshotSha256: this.computeRosterHash(updated),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveRoster(stamped), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.roster.swap_request',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { swapStatus: 'pending_review', swapWithPersonnelId: targetProf.recordId },
    });
    return stamped;
  }

  public decideSwap(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsRosterEntry {
    this.assertCapability(actor, 'ops.roster.approve', correlationId, recordId);
    const current = this.getRosterVisibleOrThrow(actor, recordId, correlationId);
    if (current.swapStatus !== 'pending_review' || !current.swapWithPersonnelId) {
      throw new AppError(409, 'NO_PENDING_SWAP', 'Tidak ada permintaan tukar shift yang menunggu tinjauan.');
    }
    if (current.swapRequestedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: current.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_personnel',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.roster.swap_sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pengaju tukar shift dilarang menyetujui/menolak permintaannya sendiri.'
      );
    }

    const parsed = swapDecisionSchema.parse(rawBody);
    const now = new Date().toISOString();

    if (parsed.decision === 'rejected') {
      const rejectedBase: OpsRosterEntry = {
        ...current,
        swapStatus: 'rejected',
        swapReviewedByUid: actor.uid,
        swapReviewComment: parsed.comment,
        updatedAt: now,
      };
      const rejected: OpsRosterEntry = {
        ...rejectedBase,
        snapshotSha256: this.computeRosterHash(rejectedBase),
      };
      this.commitWithMandatoryAudit(() => this.repo.saveRoster(rejected), {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.roster.swap_reject',
        resourceId: recordId,
        correlationId,
        afterSnapshot: { swapStatus: 'rejected' },
      });
      return rejected;
    }

    const targetProf = this.repo.findProfileById(current.swapWithPersonnelId);
    if (!targetProf) {
      throw new AppError(404, 'OPS_PERSONNEL_NOT_FOUND', 'Personel pengganti tidak ditemukan.');
    }
    const candidateCheck: OpsRosterEntry = {
      ...current,
      personnelId: targetProf.recordId,
      employeeCode: targetProf.employeeCode,
    };
    this.assertRosterNoConflict(candidateCheck, current.versionGroupId);

    const group = this.repo.findRosterVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const newId = makeId('rst');

    const swappedBase: OpsRosterEntry = {
      ...current,
      recordId: newId,
      version: latest.version + 1,
      previousVersionId: current.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      personnelId: targetProf.recordId,
      employeeCode: targetProf.employeeCode,
      swapStatus: 'approved',
      swapReviewedByUid: actor.uid,
      swapReviewComment: parsed.comment,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: `Tukar shift disetujui dari ${current.employeeCode} ke ${targetProf.employeeCode}: ${parsed.comment}`,
      createdAt: now,
      updatedAt: now,
      snapshotSha256: null,
    };
    const swapped: OpsRosterEntry = {
      ...swappedBase,
      snapshotSha256: this.computeRosterHash(swappedBase),
    };

    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveRoster({ ...latest, isLatestVersion: false });
        }
        this.repo.saveRoster(swapped);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.roster.swap_approve',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { recordId: current.recordId, employeeCode: current.employeeCode },
        afterSnapshot: { recordId: newId, employeeCode: targetProf.employeeCode, version: swapped.version },
      }
    );
    return swapped;
  }

  public listAttendance(actor: AuthenticatedPrincipal, correlationId: string): OpsAttendanceRecord[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_attendance');
    return this.repo
      .findAllAttendance()
      .filter((a) => actor.airportScope.includes(a.airportCode))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  public recordAttendance(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsAttendanceRecord {
    this.assertCapability(actor, 'ops.attendance.record', correlationId, 'record_attendance');
    this.assertSyntheticOnly(rawBody);
    const parsed = recordAttendanceSchema.parse(rawBody);
    const roster = this.getRosterVisibleOrThrow(actor, parsed.rosterEntryId, correlationId);
    const availabilityAfter = mapAttendanceToAvailability(parsed.status);
    const existing = this.repo.findAttendanceByRosterAndPersonnel(roster.recordId, roster.personnelId);
    const now = new Date().toISOString();
    const record: OpsAttendanceRecord = {
      attendanceId: existing?.attendanceId ?? makeId('oat'),
      rosterEntryId: roster.recordId,
      airportCode: roster.airportCode,
      shiftDate: roster.shiftDate,
      shiftCode: roster.shiftCode,
      stationCode: roster.stationCode,
      personnelId: roster.personnelId,
      employeeCode: roster.employeeCode,
      status: parsed.status,
      availabilityAfter,
      note: parsed.note,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedAt: now,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const profile = this.repo.findProfileById(roster.personnelId);
    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveAttendance(record);
        if (profile && profile.isLatestVersion) {
          const nextProf: OpsPersonnelProfile = {
            ...profile,
            availabilityStatus: availabilityAfter,
            updatedAt: now,
          };
          this.repo.saveProfile({ ...nextProf, snapshotSha256: this.computeProfileHash(nextProf) });
        }
      },
      {
        actor,
        airportCode: roster.airportCode,
        opsAction: 'ops.attendance.record',
        resourceId: record.attendanceId,
        correlationId,
        afterSnapshot: {
          rosterEntryId: roster.recordId,
          employeeCode: roster.employeeCode,
          status: parsed.status,
          availabilityAfter,
        },
      }
    );
    return record;
  }

  public listLicenseSummaries(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsLicenseStatusSummary[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'list_licenses');
    const visibleIds = new Set(this.listProfiles(actor, correlationId).map((p) => p.recordId));
    return this.repo
      .findAllLicenses()
      .filter((l) => actor.airportScope.includes(l.airportCode))
      .filter((l) => visibleIds.has(l.personnelId))
      .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
  }

  /**
   * Calls the passive ARFF ACADEMY port contract fail-closed (no network calls by default).
   */
  public async lookupAcademyPort(
    actor: AuthenticatedPrincipal,
    employeeCode: string,
    correlationId: string
  ): Promise<{
    portName: string;
    portStatus: string;
    employeeCode: string;
    validityStatus: OpsLicenseValidityStatus;
    expiresAt: string | null;
    requirementStatus: 'PENDING_REGULATORY_BASELINE';
    networkCallMade: false;
  }> {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, `academy_lookup:${employeeCode}`);
    let snap = null;
    try {
      snap = await this.academyPort.getQualificationStatus(employeeCode);
    } catch {
      snap = null;
    }
    if (!snap) {
      return {
        portName: this.academyPort.portName,
        portStatus: this.academyPort.status,
        employeeCode: employeeCode.toUpperCase(),
        validityStatus: 'STATUS_UNAVAILABLE',
        expiresAt: null,
        requirementStatus: 'PENDING_REGULATORY_BASELINE',
        networkCallMade: false,
      };
    }
    return {
      portName: this.academyPort.portName,
      portStatus: this.academyPort.status,
      employeeCode: snap.employeeCode,
      validityStatus: snap.validityStatus,
      expiresAt: snap.expiresAt,
      requirementStatus: 'PENDING_REGULATORY_BASELINE',
      networkCallMade: false,
    };
  }

  public computeStaffingReadiness(
    actor: AuthenticatedPrincipal,
    focusDate: string | undefined,
    correlationId: string
  ): OpsStaffingGapRow[] {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'readiness');
    const rosters = this.listRoster(
      actor,
      focusDate ? { shiftDate: focusDate } : {},
      correlationId
    ).filter((r) => r.approvalStatus !== 'archived' && r.approvalStatus !== 'rejected');
    const attendance = this.listAttendance(actor, correlationId);
    const licenses = this.listLicenseSummaries(actor, correlationId);
    const positions = this.listPositions(actor, correlationId);
    const conflicts = findRosterConflicts(rosters);

    const groups = new Map<string, OpsRosterEntry[]>();
    for (const r of rosters) {
      const key = `${r.shiftDate}|${r.shiftCode}|${r.stationCode}`;
      const arr = groups.get(key) ?? [];
      arr.push(r);
      groups.set(key, arr);
    }

    const rows: OpsStaffingGapRow[] = [];
    for (const [key, items] of Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))) {
      const [shiftDate, shiftCode, stationCode] = key.split('|');
      const stationPositions = positions.filter((p) => p.stationCode === stationCode);
      const hasNullBaseline =
        stationPositions.length === 0 || stationPositions.some((p) => p.requiredPerShift === null);

      const requiredCount = hasNullBaseline
        ? null
        : stationPositions.reduce((acc, p) => acc + (p.requiredPerShift ?? 0), 0);

      const assignedCount = items.length;
      const approvedCount = items.filter((i) => i.approvalStatus === 'approved').length;
      const presentCount = items.filter((i) =>
        attendance.some(
          (a) =>
            a.rosterEntryId === i.recordId &&
            (a.status === 'present' || a.status === 'late' || a.status === 'standby')
        )
      ).length;

      const personnelIds = new Set(items.map((i) => i.personnelId));
      const relevantLicenses = licenses.filter((l) => personnelIds.has(l.personnelId));
      const licenseAlertCount = relevantLicenses.filter(
        (l) => l.validityStatus === 'expired' || l.validityStatus === 'expiring'
      ).length;
      const licenseUnavailableCount = relevantLicenses.filter(
        (l) => l.validityStatus === 'STATUS_UNAVAILABLE' || l.validityStatus === 'unknown'
      ).length;
      const conflictCount = conflicts.filter(
        (c) => items.some((i) => i.recordId === c.firstRosterId || i.recordId === c.secondRosterId)
      ).length;

      const gapCount = requiredCount === null ? null : requiredCount - assignedCount;
      const readinessState =
        requiredCount === null
          ? 'INCOMPLETE_NO_BASELINE'
          : gapCount !== null && gapCount > 0
            ? 'SYNTHETIC_SCENARIO_GAP'
            : 'SYNTHETIC_SCENARIO_MET';

      rows.push({
        shiftDate,
        shiftCode,
        stationCode,
        assignedCount,
        approvedCount,
        presentCount,
        requiredCount,
        gapCount,
        readinessState,
        licenseAlertCount,
        licenseUnavailableCount,
        conflictCount,
        isActualCompliance: false,
        baselineNotice:
          requiredCount === null ? OPS_PERSONNEL_NO_BASELINE_NOTICE : 'SYNTHETIC_SCENARIO_ONLY',
      });
    }
    return rows;
  }

  public getCalendarView(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsCalendarDayCell[] {
    const entries = this.listRoster(actor, {}, correlationId);
    const allConflicts = findRosterConflicts(entries);
    const map = new Map<string, OpsRosterEntry[]>();
    for (const e of entries) {
      const key = `${e.shiftDate}|${e.shiftCode}`;
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, items]) => {
        const [shiftDate, shiftCode] = key.split('|');
        const ids = new Set(items.map((i) => i.recordId));
        return {
          shiftDate,
          shiftCode,
          entries: items,
          conflicts: allConflicts.filter(
            (c) => ids.has(c.firstRosterId) || ids.has(c.secondRosterId)
          ),
          approvedCount: items.filter((i) => i.approvalStatus === 'approved').length,
          pendingCount: items.filter(
            (i) => i.approvalStatus === 'draft' || i.approvalStatus === 'in_review'
          ).length,
        };
      });
  }

  public getShiftDashboard(
    actor: AuthenticatedPrincipal,
    focusDate: string | undefined,
    correlationId: string
  ): OpsShiftDashboardSummary {
    this.assertCapability(actor, 'ops.personnel.read', correlationId, 'dashboard');
    const profiles = this.listProfiles(actor, correlationId);
    const rosters = this.listRoster(actor, {}, correlationId);
    const attendance = this.listAttendance(actor, correlationId);
    const licenses = this.listLicenseSummaries(actor, correlationId);
    const stations = this.getReadOnlyStations(actor, correlationId);
    const conflicts = findRosterConflicts(rosters);
    const staffingGaps = this.computeStaffingReadiness(actor, focusDate, correlationId);

    const licenseSummaryCounts: Record<OpsLicenseValidityStatus, number> = {
      valid: 0,
      expiring: 0,
      expired: 0,
      unknown: 0,
      STATUS_UNAVAILABLE: 0,
    };
    for (const l of licenses) licenseSummaryCounts[l.validityStatus] += 1;

    const readinessState = staffingGaps.some((g) => g.readinessState === 'INCOMPLETE_NO_BASELINE')
      ? 'INCOMPLETE_NO_BASELINE'
      : staffingGaps.some((g) => g.readinessState === 'SYNTHETIC_SCENARIO_GAP')
        ? 'SYNTHETIC_SCENARIO_GAP'
        : 'INCOMPLETE_NO_BASELINE';

    return {
      banner: OPS_PERSONNEL_SYNTHETIC_BANNER,
      noBaselineNotice: OPS_PERSONNEL_NO_BASELINE_NOTICE,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      focusDate: focusDate || '2026-12-30',
      totalProfiles: profiles.length,
      availableProfiles: profiles.filter(
        (p) => p.availabilityStatus === 'available' || p.availabilityStatus === 'on_duty'
      ).length,
      rosterEntriesTotal: rosters.length,
      rosterApprovedCount: rosters.filter((r) => r.approvalStatus === 'approved').length,
      rosterInReviewCount: rosters.filter((r) => r.approvalStatus === 'in_review').length,
      rosterDraftCount: rosters.filter((r) => r.approvalStatus === 'draft').length,
      pendingSwapCount: rosters.filter((r) => r.swapStatus === 'pending_review').length,
      attendanceRecordedCount: attendance.length,
      licenseSummaryCounts,
      conflictCount: conflicts.length,
      conflicts,
      readinessState,
      staffingGaps,
      stationsRefCount: stations.length,
      passiveAcademyPort: ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR,
    };
  }

  public exportRosterCsv(
    actor: AuthenticatedPrincipal,
    filters: OpsPersonnelRosterFilters,
    correlationId: string
  ): string {
    this.assertCapability(actor, 'ops.personnel.export', correlationId, 'export_csv');
    const items = this.listRoster(actor, filters, correlationId);
    const headers = [
      'recordId',
      'shiftDate',
      'shiftCode',
      'startTime',
      'endTime',
      'pletonCode',
      'stationCode',
      'dutyPositionCode',
      'employeeCode',
      'confidentialityLevel',
      'approvalStatus',
      'swapStatus',
      'version',
      'dataOrigin',
      'isOfficialCgkData',
      'snapshotSha256',
    ];
    const lines = [headers.join(',')];
    for (const r of items) {
      lines.push(
        [
          escapeCsvCell(r.recordId),
          escapeCsvCell(r.shiftDate),
          escapeCsvCell(r.shiftCode),
          escapeCsvCell(r.startTime),
          escapeCsvCell(r.endTime),
          escapeCsvCell(r.pletonCode),
          escapeCsvCell(r.stationCode),
          escapeCsvCell(r.dutyPositionCode),
          escapeCsvCell(r.employeeCode),
          escapeCsvCell(r.confidentialityLevel),
          escapeCsvCell(r.approvalStatus),
          escapeCsvCell(r.swapStatus),
          escapeCsvCell(String(r.version)),
          escapeCsvCell(r.dataOrigin),
          escapeCsvCell(String(r.isOfficialCgkData)),
          escapeCsvCell(r.snapshotSha256 ?? ''),
        ].join(',')
      );
    }
    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: actor.activeAirportCode || 'CGK',
      action: 'admin.action',
      resourceType: 'ops_personnel',
      resourceId: 'export_csv',
      result: 'SUCCESS',
      correlationId,
      metadata: { opsAction: 'ops.roster.export_csv', rowCount: items.length },
    });
    return lines.join('\n');
  }
}
