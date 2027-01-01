/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Isolated Operational Activity & Daily Reporting Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration across Inc. 01–06 with source traceability.
 * - HARD GUARD: Never upgrades INDETERMINATE (or NOT_READY/DEGRADED) into READY via reporting.
 * - Approved & archived report snapshots + accepted handovers are immutable; corrections via v+1.
 * - Layered RBAC (hasOpsReportingCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on report approval, handover acceptance, and deviation close verification.
 * - Mandatory AuditService trail using canonical frozen AuditAction with atomic rollback.
 * - Printable report projection & safe CSV export (formula-injection neutralized).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_REPORTING_EXCLUDED_EXISTING_MODULES,
  OPS_REPORTING_NON_OVERRIDE_DISCLAIMER,
  OPS_REPORTING_PASSIVE_PORTS,
  OPS_REPORTING_SCHEMA_VERSION,
  OPS_REPORTING_SYNTHETIC_BANNER,
  buildPrintableReportView,
  canTransitionReportStatus,
  hasOpsReportingCapability,
  isImmutableReportStatus,
  isRestrictedReportingConfidentiality,
  isValidCarriedReadinessStatus,
  type OpsDailyLogbookEntry,
  type OpsOperationalDeviationRecord,
  type OpsOperationalReportRecord,
  type OpsReportPeriodType,
  type OpsReportReadOnlySnapshot,
  type OpsReportingCapability,
  type OpsReportingDashboardSummary,
  type OpsShiftHandoverRecord,
  type PrintableOpsReportView,
} from '../../../shared/opsReporting.ts';
import type { OpsMasterApprovalStatus } from '../../../shared/opsMasterData.ts';
import type { OpsOperationalReadinessStatus } from '../../../shared/opsReadiness.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import type { OpsPersonnelService } from './opsPersonnelService.ts';
import type { OpsFleetService } from './opsFleetService.ts';
import type { OpsEquipmentAgentService } from './opsEquipmentAgentService.ts';
import type { OpsMaintenanceService } from './opsMaintenanceService.ts';
import type { OpsReadinessService } from './opsReadinessService.ts';
import {
  InMemoryOpsReportingRepository,
  type OpsReportingRepository,
} from './opsReportingRepository.ts';
import {
  OPS_REPORTING_SEED_REFERENCE_DATE,
  buildSyntheticDeviationSeed,
  buildSyntheticHandoverSeed,
  buildSyntheticLogbookSeed,
  buildSyntheticReportSeed,
} from './opsReportingSeed.ts';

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

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((val) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(val), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const createLogbookSchema = z
  .object({
    entryCode: codeSchema,
    logDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    logTime: z.string().trim().regex(/^\d{2}:\d{2}$/),
    stationCode: codeSchema,
    shiftCode: codeSchema,
    category: z.enum([
      'standby_check',
      'station_routine',
      'patrol_placeholder',
      'comms_check',
      'handover_note',
      'deviation_note',
    ]),
    summary: safeText(5, 600),
    linkedVehicleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    linkedEquipmentRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    linkedWorkOrderId: z.string().trim().min(3).max(80).nullable().optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const createDeviationSchema = z
  .object({
    deviationCode: codeSchema,
    stationCode: codeSchema,
    occurredDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    summary: safeText(5, 600),
    linkedSourceModule: z
      .enum(['INC03_FLEET', 'INC04_EQUIPMENT', 'INC05_MAINTENANCE', 'INC06_READINESS'])
      .nullable()
      .optional(),
    linkedSourceRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const verifyDeviationSchema = z
  .object({
    decision: z.enum(['acknowledged', 'closed_verified']),
    comment: safeText(3, 600),
  })
  .strict();

const createHandoverSchema = z
  .object({
    handoverCode: codeSchema,
    handoverDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    stationCode: codeSchema,
    outgoingShiftCode: codeSchema,
    incomingShiftCode: codeSchema,
    outgoingSummary: safeText(5, 600),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    claimedReadinessStatus: z.enum(['READY', 'DEGRADED', 'NOT_READY', 'INDETERMINATE']).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const acceptHandoverSchema = z
  .object({
    decision: z.enum(['accepted', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

const createReportSchema = z
  .object({
    reportCode: codeSchema,
    title: safeText(3, 180),
    reportPeriodType: z.enum(['daily', 'monthly', 'annual']),
    reportKind: z.enum(['shift_activity_duty', 'station_activity', 'consolidated_period']),
    periodKey: z
      .string()
      .trim()
      .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'Format periodKey: YYYY, YYYY-MM, atau YYYY-MM-DD.'),
    stationCode: codeSchema.nullable().optional(),
    shiftCode: codeSchema.nullable().optional(),
    narrativeNote: safeText(5, 800),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    claimedReadinessStatus: z.enum(['READY', 'DEGRADED', 'NOT_READY', 'INDETERMINATE']).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const updateReportDraftSchema = z
  .object({
    title: safeText(3, 180).optional(),
    narrativeNote: safeText(5, 800).optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    claimedReadinessStatus: z.enum(['READY', 'DEGRADED', 'NOT_READY', 'INDETERMINATE']).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const reviewReportSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

function reportHashPayload(rec: OpsOperationalReportRecord) {
  return {
    reportCode: rec.reportCode,
    title: rec.title,
    reportPeriodType: rec.reportPeriodType,
    reportKind: rec.reportKind,
    periodKey: rec.periodKey,
    airportCode: rec.airportCode,
    stationCode: rec.stationCode,
    readinessStatusCarriedOver: rec.readinessStatusCarriedOver,
    version: rec.version,
    snapshot: rec.snapshot,
  };
}

function handoverHashPayload(rec: OpsShiftHandoverRecord) {
  return {
    handoverCode: rec.handoverCode,
    handoverDate: rec.handoverDate,
    stationCode: rec.stationCode,
    outgoingShiftCode: rec.outgoingShiftCode,
    incomingShiftCode: rec.incomingShiftCode,
    handedOverByUid: rec.handedOverByUid,
    acceptedByUid: rec.acceptedByUid,
    inheritedReadinessStatus: rec.inheritedReadinessStatus,
    openDeviationsCount: rec.openDeviationsCount,
    pendingRtsCount: rec.pendingRtsCount,
  };
}

export class OpsReportingService {
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly fleet: OpsFleetService;
  private readonly equipmentAgent: OpsEquipmentAgentService;
  private readonly maintenance: OpsMaintenanceService;
  private readonly readiness: OpsReadinessService;
  private readonly repo: OpsReportingRepository;
  private readonly referenceDate: string;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    fleet: OpsFleetService,
    equipmentAgent: OpsEquipmentAgentService,
    maintenance: OpsMaintenanceService,
    readiness: OpsReadinessService,
    options: {
      repository?: OpsReportingRepository;
      seedSynthetic?: boolean;
      referenceDate?: string;
    } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.personnel = personnel;
    this.fleet = fleet;
    this.equipmentAgent = equipmentAgent;
    this.maintenance = maintenance;
    this.readiness = readiness;
    this.repo = options.repository ?? new InMemoryOpsReportingRepository();
    this.referenceDate = options.referenceDate ?? OPS_REPORTING_SEED_REFERENCE_DATE;

    if (options.seedSynthetic) {
      for (const l of buildSyntheticLogbookSeed()) this.repo.saveLogbook(l);
      for (const d of buildSyntheticDeviationSeed()) this.repo.saveDeviation(d);
      for (const h of buildSyntheticHandoverSeed()) this.repo.saveHandover(h);
      for (const r of buildSyntheticReportSeed()) this.repo.saveReport(r);
    }
  }

  public getMeta() {
    return {
      schemaVersion: OPS_REPORTING_SCHEMA_VERSION,
      banner: OPS_REPORTING_SYNTHETIC_BANNER,
      nonOverrideDisclaimer: OPS_REPORTING_NON_OVERRIDE_DISCLAIMER,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      isActualCompliance: false as const,
      canOverrideReadinessStatus: false as const,
      defectRegisterDuplicated: false as const,
      excludedExistingModules: OPS_REPORTING_EXCLUDED_EXISTING_MODULES,
      passivePorts: OPS_REPORTING_PASSIVE_PORTS,
    };
  }

  // ---- Security & Governance Helpers ----

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsReportingCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsReportingCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'ops_reporting',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.reporting.access_denied', capability },
      });
      throw new AppError(
        403,
        'RBAC_FORBIDDEN',
        `Akses ditolak: peran '${actor.role}' tidak memiliki izin '${capability}'.`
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
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_reporting',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: {
          subAction: 'ops.reporting.airport_scope_denied',
          airportCode,
          actorScope: actor.airportScope,
        },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        `Akses ditolak: bandara '${airportCode}' berada di luar cakupan aktor.`
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: OpsOperationalReportRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedReportingConfidentiality(level)) return true;
    return hasOpsReportingCapability(actor, 'ops.reporting.restricted_read');
  }

  private assertSyntheticOnly(raw: Record<string, unknown>): void {
    if (
      raw.isOfficialCgkData === true ||
      (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC')
    ) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Mode LOCAL SYNTHETIC ONLY menolak klaim aktivitas/statistik resmi CGK.'
      );
    }
  }

  private assertNoReadinessOverride(
    sourceStatus: OpsOperationalReadinessStatus,
    claimedStatus: OpsOperationalReadinessStatus | undefined
  ): void {
    if (claimedStatus !== undefined && !isValidCarriedReadinessStatus(sourceStatus, claimedStatus)) {
      throw new AppError(
        400,
        'INDETERMINATE_OVERRIDE_FORBIDDEN',
        `Pelaporan tidak diizinkan mengubah status readiness sumber '${sourceStatus}' menjadi '${claimedStatus}'.`
      );
    }
  }

  private resolveAirportCode(actor: AuthenticatedPrincipal): string {
    const code = actor.activeAirportCode || actor.airportScope[0];
    if (!code || !actor.airportScope.includes(code)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Cakupan bandara aktor tidak valid.');
    }
    return code;
  }

  private runWithAtomicAudit<T>(
    mutation: () => T,
    auditEntry: Parameters<AuditService['record']>[0]
  ): T {
    const snap = this.repo.createSnapshot();
    try {
      const result = mutation();
      this.audit.record({ ...auditEntry, mandatory: true });
      return result;
    } catch (err) {
      this.repo.restoreSnapshot(snap);
      throw err;
    }
  }

  private buildReadOnlySnapshot(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    periodKey: string,
    stationCode: string | null,
    correlationId: string
  ): {
    status: OpsOperationalReadinessStatus;
    snapshot: OpsReportReadOnlySnapshot;
  } {
    const readinessDash = this.readiness.getDashboard(actor, correlationId);
    const live = readinessDash.liveRegulatoryPreview;
    const personnelPillar = live.pillars.find((p) => p.pillar === 'personnel');
    const fleetPillar = live.pillars.find((p) => p.pillar === 'fleet');
    const equipmentPillar = live.pillars.find((p) => p.pillar === 'equipment');
    const agentPillar = live.pillars.find((p) => p.pillar === 'extinguishing_agent');
    const mntPillar = live.pillars.find((p) => p.pillar === 'inspection_maintenance');

    const logs = this.repo
      .findAllLogbook()
      .filter((l) => l.airportCode === airportCode)
      .filter((l) => this.canViewConfidentiality(actor, l.confidentialityLevel))
      .filter((l) => l.logDate.startsWith(periodKey))
      .filter((l) => (stationCode ? l.stationCode === stationCode : true));

    const devs = this.repo
      .findAllDeviations()
      .filter((d) => d.airportCode === airportCode)
      .filter((d) => this.canViewConfidentiality(actor, d.confidentialityLevel))
      .filter((d) => d.occurredDate.startsWith(periodKey))
      .filter((d) => (stationCode ? d.stationCode === stationCode : true));

    const hands = this.repo
      .findAllHandovers()
      .filter((h) => h.airportCode === airportCode)
      .filter((h) => this.canViewConfidentiality(actor, h.confidentialityLevel))
      .filter((h) => h.handoverDate.startsWith(periodKey))
      .filter((h) => (stationCode ? h.stationCode === stationCode : true));

    return {
      status: live.overallStatus,
      snapshot: {
        personnelVehicleSummary: {
          totalPersonnel: Number(personnelPillar?.metrics.totalPersonnel ?? 0),
          eligiblePersonnel: Number(personnelPillar?.metrics.eligibleCount ?? 0),
          ineligiblePersonnel: Number(personnelPillar?.metrics.excludedCount ?? 0),
          unverifiedLicenses: Number(personnelPillar?.metrics.unverifiedLicenseCount ?? 0),
          totalVehicles: Number(fleetPillar?.metrics.totalVehicles ?? 0),
          readyVehicles: Number(fleetPillar?.metrics.readyCount ?? 0),
          excludedVehicles: Number(fleetPillar?.metrics.excludedCount ?? 0),
        },
        equipmentAgentSummary: {
          totalEquipment: Number(equipmentPillar?.metrics.totalEquipment ?? 0),
          readyEquipment: Number(equipmentPillar?.metrics.readyCount ?? 0),
          excludedEquipment: Number(equipmentPillar?.metrics.excludedCount ?? 0),
          bulkWaterLiters: Number(agentPillar?.metrics.readyBulkWaterLiters ?? 0),
          bulkFoamLiters: Number(agentPillar?.metrics.readyBulkFoamLiters ?? 0),
          bulkDryChemicalKg: Number(agentPillar?.metrics.readyBulkDryChemicalKg ?? 0),
          doubleCountingPreventedCount: live.doubleCountingPreventedCount,
          excludedAgentBatches: live.excludedAgentBatchesCount,
        },
        maintenanceSummary: {
          federatedOpenDefects: readinessDash.readOnlyRefs.federatedDefectsTotalCount,
          pendingRtsCount: Number(mntPillar?.metrics.pendingRtsCount ?? 0),
          heldPendingRtsAssets: Number(mntPillar?.metrics.heldPendingRtsAssetsCount ?? 0),
          failedInspectionsCount: Number(mntPillar?.metrics.failedInspectionsCount ?? 0),
          failedFunctionalTestsCount: Number(mntPillar?.metrics.failedFunctionalTestsCount ?? 0),
        },
        stationActivityCount: logs.length,
        logbookEntryIds: logs.map((l) => l.entryId),
        deviationIds: devs.map((d) => d.deviationId),
        handoverIds: hands.map((h) => h.handoverId),
        inc06AssessmentReasonCode: live.overallReasonCode,
        inc06ReferenceSha256: live.snapshotSha256,
      },
    };
  }

  private getReportVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsOperationalReportRecord {
    const rec = this.repo.findReportById(recordId);
    if (!rec) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Laporan operasional tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: laporan berklasifikasi terbatas memerlukan restricted_read.'
      );
    }
    return rec;
  }

  // ==========================================================================
  // DAILY OPERATIONAL LOGBOOK
  // ==========================================================================

  public listLogbook(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsDailyLogbookEntry[] {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, 'list_logbook');
    return this.repo
      .findAllLogbook()
      .filter((l) => actor.airportScope.includes(l.airportCode))
      .filter((l) => this.canViewConfidentiality(actor, l.confidentialityLevel))
      .sort((a, b) => `${b.logDate}T${b.logTime}`.localeCompare(`${a.logDate}T${a.logTime}`));
  }

  public addLogbookEntry(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsDailyLogbookEntry {
    this.assertCapability(actor, 'ops.reporting.log_write', correlationId, 'add_logbook');
    this.assertSyntheticOnly(rawBody);
    const parsed = createLogbookSchema.parse(rawBody);
    const airportCode = this.resolveAirportCode(actor);

    const entry: OpsDailyLogbookEntry = {
      entryId: makeId('log'),
      entryCode: parsed.entryCode.toUpperCase(),
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      logDate: parsed.logDate,
      logTime: parsed.logTime,
      stationCode: parsed.stationCode,
      shiftCode: parsed.shiftCode,
      category: parsed.category,
      summary: parsed.summary,
      linkedVehicleRecordId: parsed.linkedVehicleRecordId ?? null,
      linkedEquipmentRecordId: parsed.linkedEquipmentRecordId ?? null,
      linkedWorkOrderId: parsed.linkedWorkOrderId ?? null,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedAt: new Date().toISOString(),
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveLogbook(entry);
        return entry;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_logbook',
        resourceId: entry.entryId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'ops.reporting.logbook_added', entryCode: entry.entryCode },
      }
    );
  }

  // ==========================================================================
  // OPERATIONAL DEVIATION REGISTER (SOD CLOSE VERIFICATION)
  // ==========================================================================

  public listDeviations(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsOperationalDeviationRecord[] {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, 'list_deviations');
    return this.repo
      .findAllDeviations()
      .filter((d) => actor.airportScope.includes(d.airportCode))
      .filter((d) => this.canViewConfidentiality(actor, d.confidentialityLevel))
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  }

  public reportDeviation(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsOperationalDeviationRecord {
    this.assertCapability(actor, 'ops.reporting.deviation_report', correlationId, 'report_dev');
    this.assertSyntheticOnly(rawBody);
    const parsed = createDeviationSchema.parse(rawBody);
    const airportCode = this.resolveAirportCode(actor);

    const record: OpsOperationalDeviationRecord = {
      deviationId: makeId('dev'),
      deviationCode: parsed.deviationCode.toUpperCase(),
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      stationCode: parsed.stationCode,
      occurredDate: parsed.occurredDate,
      severity: parsed.severity,
      status: 'open',
      summary: parsed.summary,
      linkedSourceModule: parsed.linkedSourceModule ?? null,
      linkedSourceRecordId: parsed.linkedSourceRecordId ?? null,
      reportedByUid: actor.uid,
      reportedByName: actor.displayName,
      reportedAt: new Date().toISOString(),
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveDeviation(record);
        return record;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_deviation',
        resourceId: record.deviationId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.reporting.deviation_reported',
          severity: record.severity,
          linkedSourceRecordId: record.linkedSourceRecordId,
        },
      }
    );
  }

  public verifyDeviation(
    actor: AuthenticatedPrincipal,
    deviationId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsOperationalDeviationRecord {
    this.assertCapability(actor, 'ops.reporting.deviation_verify', correlationId, deviationId);
    const parsed = verifyDeviationSchema.parse(rawBody);
    const existing = this.repo.findDeviationById(deviationId);
    if (!existing) {
      throw new AppError(404, 'DEVIATION_NOT_FOUND', 'Catatan deviasi operasional tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, deviationId);
    if (existing.status === 'closed_verified') {
      throw new AppError(409, 'RECORD_IMMUTABLE', 'Deviasi sudah diverifikasi & ditutup.');
    }
    if (parsed.decision === 'closed_verified' && existing.reportedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pemisahan tugas dilanggar: pelapor deviasi tidak boleh menutup deviasi sendiri.'
      );
    }

    const updated: OpsOperationalDeviationRecord = {
      ...existing,
      status: parsed.decision,
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedAt: new Date().toISOString(),
      verificationComment: parsed.comment,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveDeviation(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_deviation',
        resourceId: deviationId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: `ops.reporting.deviation_${parsed.decision}` },
      }
    );
  }

  // ==========================================================================
  // SHIFT HANDOVER & TAKEOVER (SOD + IMMUTABLE WHEN ACCEPTED)
  // ==========================================================================

  public listHandovers(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsShiftHandoverRecord[] {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, 'list_handovers');
    return this.repo
      .findAllHandovers()
      .filter((h) => actor.airportScope.includes(h.airportCode))
      .filter((h) => this.canViewConfidentiality(actor, h.confidentialityLevel))
      .sort((a, b) => b.handedOverAt.localeCompare(a.handedOverAt));
  }

  public createHandover(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsShiftHandoverRecord {
    this.assertCapability(actor, 'ops.reporting.handover_create', correlationId, 'create_handover');
    this.assertSyntheticOnly(rawBody);
    const parsed = createHandoverSchema.parse(rawBody);
    const airportCode = this.resolveAirportCode(actor);

    const readinessDash = this.readiness.getDashboard(actor, correlationId);
    const sourceStatus = readinessDash.latestRegulatoryStatus;
    this.assertNoReadinessOverride(sourceStatus, parsed.claimedReadinessStatus);

    const openDevs = this.repo
      .findAllDeviations()
      .filter((d) => d.airportCode === airportCode && d.status !== 'closed_verified').length;

    const record: OpsShiftHandoverRecord = {
      handoverId: makeId('hnd'),
      handoverCode: parsed.handoverCode.toUpperCase(),
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      handoverDate: parsed.handoverDate,
      stationCode: parsed.stationCode,
      outgoingShiftCode: parsed.outgoingShiftCode,
      incomingShiftCode: parsed.incomingShiftCode,
      handedOverByUid: actor.uid,
      handedOverByName: actor.displayName,
      handedOverAt: new Date().toISOString(),
      outgoingSummary: parsed.outgoingSummary,
      inheritedReadinessStatus: sourceStatus,
      inheritedReadinessReason: readinessDash.latestRegulatoryReasonCode,
      openDeviationsCount: openDevs,
      pendingRtsCount: readinessDash.readOnlyRefs.pendingRtsTotalCount,
      status: 'pending_takeover',
      acceptedByUid: null,
      acceptedByName: null,
      acceptedAt: null,
      takeoverComment: '',
      snapshotSha256: null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveHandover(record);
        return record;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_handover',
        resourceId: record.handoverId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.reporting.handover_created',
          inheritedReadinessStatus: sourceStatus,
        },
      }
    );
  }

  public respondHandover(
    actor: AuthenticatedPrincipal,
    handoverId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsShiftHandoverRecord {
    this.assertCapability(actor, 'ops.reporting.handover_accept', correlationId, handoverId);
    const parsed = acceptHandoverSchema.parse(rawBody);
    const existing = this.repo.findHandoverById(handoverId);
    if (!existing) {
      throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Dokumen serah terima shift tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, handoverId);
    if (existing.status !== 'pending_takeover') {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        'Serah terima shift sudah diputuskan dan bersifat immutable.'
      );
    }
    if (existing.handedOverByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pemisahan tugas dilanggar: petugas penyerah tidak boleh menerima serah terima shift sendiri.'
      );
    }

    const base: OpsShiftHandoverRecord = {
      ...existing,
      status: parsed.decision,
      acceptedByUid: actor.uid,
      acceptedByName: actor.displayName,
      acceptedAt: new Date().toISOString(),
      takeoverComment: parsed.comment,
    };
    const finalized: OpsShiftHandoverRecord =
      parsed.decision === 'accepted'
        ? { ...base, snapshotSha256: canonicalSha256(handoverHashPayload(base)) }
        : base;

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveHandover(finalized);
        return finalized;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: finalized.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_handover',
        resourceId: handoverId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.reporting.handover_${parsed.decision}`,
          snapshotSha256: finalized.snapshotSha256,
        },
      }
    );
  }

  // ==========================================================================
  // DAILY, MONTHLY & ANNUAL REPORTS (IMMUTABLE, VERSIONED, SHA-256, PRINTABLE)
  // ==========================================================================

  public listReports(
    actor: AuthenticatedPrincipal,
    filters: { periodType?: OpsReportPeriodType; includeHistorical?: boolean; approvalStatus?: OpsMasterApprovalStatus } = {},
    correlationId: string
  ): OpsOperationalReportRecord[] {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, 'list_reports');
    return this.repo
      .findAllReports()
      .filter((r) => (filters.includeHistorical ? true : r.isLatestVersion))
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .filter((r) => (filters.periodType ? r.reportPeriodType === filters.periodType : true))
      .filter((r) => (filters.approvalStatus ? r.approvalStatus === filters.approvalStatus : true))
      .sort((a, b) =>
        a.periodKey !== b.periodKey
          ? b.periodKey.localeCompare(a.periodKey)
          : b.version - a.version
      );
  }

  public createReport(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_manage', correlationId, 'create_report');
    this.assertSyntheticOnly(rawBody);
    const parsed = createReportSchema.parse(rawBody);
    const airportCode = this.resolveAirportCode(actor);

    if (this.repo.findReportByCode(airportCode, parsed.reportCode)) {
      throw new AppError(
        409,
        'DUPLICATE_REPORT_CODE',
        `Kode laporan '${parsed.reportCode}' sudah terdaftar.`
      );
    }

    const stationCode = parsed.stationCode ?? null;
    const { status: sourceStatus, snapshot } = this.buildReadOnlySnapshot(
      actor,
      airportCode,
      parsed.periodKey,
      stationCode,
      correlationId
    );
    this.assertNoReadinessOverride(sourceStatus, parsed.claimedReadinessStatus);

    const now = new Date().toISOString();
    const recordId = makeId('rpt');
    const report: OpsOperationalReportRecord = {
      recordId,
      versionGroupId: makeId('rptgrp'),
      schemaVersion: OPS_REPORTING_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      sourceReferenceNote: 'Snapshot read-only Inc. 01–06 (bukan statistik aktual CGK).',
      syntheticBanner: OPS_REPORTING_SYNTHETIC_BANNER,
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
      reportCode: parsed.reportCode.toUpperCase(),
      title: parsed.title,
      reportPeriodType: parsed.reportPeriodType,
      reportKind: parsed.reportKind,
      periodKey: parsed.periodKey,
      stationCode,
      shiftCode: parsed.shiftCode ?? null,
      readinessStatusCarriedOver: sourceStatus,
      readinessOverrideAttemptBlocked: false,
      isOfficialCategoryDeclaration: false,
      isActualCompliance: false,
      narrativeNote: parsed.narrativeNote,
      snapshot,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveReport(report);
        return report;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.reporting.report_created',
          reportCode: report.reportCode,
          reportPeriodType: report.reportPeriodType,
          readinessStatusCarriedOver: report.readinessStatusCarriedOver,
        },
      }
    );
  }

  public updateReportDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_manage', correlationId, recordId);
    this.assertSyntheticOnly(rawBody);
    const parsed = updateReportDraftSchema.parse(rawBody);
    const existing = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    if (isImmutableReportStatus(existing.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        'Laporan yang disahkan/diarsipkan bersifat immutable; lakukan koreksi melalui revisi versi baru.'
      );
    }
    this.assertNoReadinessOverride(
      existing.readinessStatusCarriedOver,
      parsed.claimedReadinessStatus
    );

    const updated: OpsOperationalReportRecord = {
      ...existing,
      title: parsed.title ?? existing.title,
      narrativeNote: parsed.narrativeNote ?? existing.narrativeNote,
      confidentialityLevel: parsed.confidentialityLevel ?? existing.confidentialityLevel,
      updatedAt: new Date().toISOString(),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveReport(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'ops.reporting.report_updated' },
      }
    );
  }

  public submitReportForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_submit', correlationId, recordId);
    const existing = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionReportStatus(existing.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Tidak dapat mengajukan pengesahan dari status '${existing.approvalStatus}'.`
      );
    }
    const now = new Date().toISOString();
    const updated: OpsOperationalReportRecord = {
      ...existing,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    return this.runWithAtomicAudit(
      () => {
        this.repo.saveReport(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'ops.reporting.report_submitted' },
      }
    );
  }

  public decideReportReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_approve', correlationId, recordId);
    const parsed = reviewReportSchema.parse(rawBody);
    const existing = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    if (existing.approvalStatus !== 'in_review') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Hanya laporan berstatus in_review yang dapat disahkan atau ditolak.'
      );
    }
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pemisahan tugas dilanggar: pembuat/pengaju tidak boleh mengesahkan laporan sendiri.'
      );
    }

    const now = new Date().toISOString();
    const base: OpsOperationalReportRecord = {
      ...existing,
      approvalStatus: parsed.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: parsed.comment,
      updatedAt: now,
    };
    const finalized: OpsOperationalReportRecord =
      parsed.decision === 'approved'
        ? { ...base, snapshotSha256: canonicalSha256(reportHashPayload(base)) }
        : base;

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveReport(finalized);
        return finalized;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: finalized.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.reporting.report_${parsed.decision}`,
          snapshotSha256: finalized.snapshotSha256,
        },
      }
    );
  }

  public createReportRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_revise', correlationId, recordId);
    const source = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    const group = this.repo.findReportVersionGroup(source.versionGroupId);
    const maxVersion = Math.max(...group.map((g) => g.version));
    const now = new Date().toISOString();
    const newId = makeId('rpt');

    const revised: OpsOperationalReportRecord = {
      ...source,
      recordId: newId,
      version: maxVersion + 1,
      previousVersionId: source.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      approvalStatus: 'draft',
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

    return this.runWithAtomicAudit(
      () => {
        for (const g of group) {
          if (g.isLatestVersion) this.repo.saveReport({ ...g, isLatestVersion: false });
        }
        this.repo.saveReport(revised);
        return revised;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: revised.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.reporting.report_revised',
          version: revised.version,
          previousVersionId: source.recordId,
        },
      }
    );
  }

  public rollbackReportToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsOperationalReportRecord {
    this.assertCapability(actor, 'ops.reporting.report_rollback', correlationId, currentRecordId);
    const current = this.getReportVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getReportVisibleOrThrow(actor, targetVersionId, correlationId);
    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(400, 'VERSION_GROUP_MISMATCH', 'Versi target tidak berasal dari grup sama.');
    }
    const group = this.repo.findReportVersionGroup(current.versionGroupId);
    const maxVersion = Math.max(...group.map((g) => g.version));
    const now = new Date().toISOString();
    const newId = makeId('rpt');

    const restored: OpsOperationalReportRecord = {
      ...target,
      recordId: newId,
      version: maxVersion + 1,
      previousVersionId: current.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      approvalStatus: 'draft',
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: `Rollback dari v${target.version}: ${reason}`,
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    };

    return this.runWithAtomicAudit(
      () => {
        for (const g of group) {
          if (g.isLatestVersion) this.repo.saveReport({ ...g, isLatestVersion: false });
        }
        this.repo.saveReport(restored);
        return restored;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: restored.airportCode,
        action: 'admin.action',
        resourceType: 'ops_reporting_report',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.reporting.report_rollback',
          restoredFromVersionId: target.recordId,
          version: restored.version,
          reason,
        },
      }
    );
  }

  public verifyReportIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): {
    recordId: string;
    storedSha256: string | null;
    computedSha256: string;
    tamperDetected: boolean;
  } {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, recordId);
    const rec = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    const computedSha256 = canonicalSha256(reportHashPayload(rec));
    return {
      recordId: rec.recordId,
      storedSha256: rec.snapshotSha256,
      computedSha256,
      tamperDetected: rec.snapshotSha256 !== null && rec.snapshotSha256 !== computedSha256,
    };
  }

  public getPrintableReport(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): PrintableOpsReportView {
    this.assertCapability(actor, 'ops.reporting.export', correlationId, recordId);
    const rec = this.getReportVisibleOrThrow(actor, recordId, correlationId);
    return buildPrintableReportView(rec, new Date().toISOString());
  }

  // ==========================================================================
  // DASHBOARD & SAFE CSV EXPORT
  // ==========================================================================

  public getDashboard(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsReportingDashboardSummary {
    this.assertCapability(actor, 'ops.reporting.read', correlationId, 'dashboard');
    const logs = this.listLogbook(actor, correlationId);
    const devs = this.listDeviations(actor, correlationId);
    const hands = this.listHandovers(actor, correlationId);
    const reports = this.listReports(actor, {}, correlationId);

    const readinessDash = this.readiness.getDashboard(actor, correlationId);
    const stations = this.masterData.list(actor, { domain: 'station' }, correlationId);
    const personnel = this.personnel.listProfiles(actor, correlationId);
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);
    const agentBatches = this.equipmentAgent.listAgentBatches(actor, correlationId);
    const defects = this.maintenance.listFederatedDefects(actor, correlationId);

    return {
      banner: OPS_REPORTING_SYNTHETIC_BANNER,
      nonOverrideDisclaimer: OPS_REPORTING_NON_OVERRIDE_DISCLAIMER,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualCompliance: false,
      inheritedReadinessStatus: readinessDash.latestRegulatoryStatus,
      inheritedReadinessReasonCode: readinessDash.latestRegulatoryReasonCode,
      totalLogbookEntries: logs.length,
      totalOpenDeviations: devs.filter((d) => d.status !== 'closed_verified').length,
      totalPendingHandovers: hands.filter((h) => h.status === 'pending_takeover').length,
      totalReports: reports.length,
      approvedReportsCount: reports.filter((r) => r.approvalStatus === 'approved').length,
      dailyReportsCount: reports.filter((r) => r.reportPeriodType === 'daily').length,
      monthlyReportsCount: reports.filter((r) => r.reportPeriodType === 'monthly').length,
      annualReportsCount: reports.filter((r) => r.reportPeriodType === 'annual').length,
      readOnlyRefs: {
        stationsCount: stations.length,
        personnelCount: personnel.length,
        vehiclesCount: vehicles.length,
        equipmentCount: equipment.length,
        agentBatchesCount: agentBatches.length,
        federatedDefectsCount: defects.length,
        pendingRtsCount: readinessDash.readOnlyRefs.pendingRtsTotalCount,
      },
      passivePorts: OPS_REPORTING_PASSIVE_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'ops.reporting.export', correlationId, 'export_csv');
    const reports = this.listReports(actor, {}, correlationId);
    const logs = this.listLogbook(actor, correlationId);
    const lines: string[] = [
      'type,code,periodOrDate,airportCode,confidentialityLevel,status,readinessCarriedOver,summaryOrTitle,isOfficialData',
    ];
    for (const r of reports) {
      lines.push(
        [
          `REPORT_${r.reportPeriodType.toUpperCase()}`,
          r.reportCode,
          r.periodKey,
          r.airportCode,
          r.confidentialityLevel,
          r.approvalStatus,
          r.readinessStatusCarriedOver,
          r.title,
          'false',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    for (const l of logs) {
      lines.push(
        [
          'LOGBOOK',
          l.entryCode,
          `${l.logDate} ${l.logTime}`,
          l.airportCode,
          l.confidentialityLevel,
          l.category,
          'N/A',
          l.summary,
          'false',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    return lines.join('\n') + '\n';
  }
}
