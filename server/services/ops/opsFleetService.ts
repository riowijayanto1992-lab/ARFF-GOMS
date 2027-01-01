/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Isolated Vehicle & Fleet Management Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration with CR-OPS-001 Inc. 01 (station, vehicle_type, serviceability_code)
 *   and Inc. 02 (optional assigned personnel profile reference)
 * - Passive external ports (AVIS, WHMS) & future Inc. 04–06 interfaces (CONTRACT_ONLY_NOT_IMPLEMENTED)
 * - Zero fabricated CGK specs, capacities, fleet counts, or RFF category claims
 * - Layered RBAC (hasOpsFleetCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate
 * - Bay slot assignment conflict detection (409 STATION_SLOT_CONFLICT)
 * - Monotonic odometer/engine-hour & fuel bounds + operational status guard on usage logs
 * - Critical defect auto-downgrade + SoD defect resolution (reporter !== verifier)
 * - Immutable approved & archived configuration snapshot + versioning + rollback + SHA-256
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell)
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_FLEET_CATEGORY_DISCLAIMER,
  OPS_FLEET_EXCLUDED_EXISTING_MODULES,
  OPS_FLEET_PASSIVE_PORTS,
  OPS_FLEET_SCHEMA_VERSION,
  OPS_FLEET_STATUS_TRANSITIONS,
  OPS_FLEET_SYNTHETIC_BANNER,
  canTransitionOpsFleetStatus,
  createFutureInc04Stub,
  createFutureInc05Stub,
  createFutureInc06Stub,
  hasOpsFleetCapability,
  isImmutableOpsFleetStatus,
  isRestrictedOpsFleetConfidentiality,
  isVehicleUsableForOperationalRun,
  type Inc04EquipmentAttachmentPort,
  type Inc05AgentTankLedgerPort,
  type Inc06InspectionWorkOrderPort,
  type OpsFleetCapability,
  type OpsFleetReadinessSummary,
  type OpsVehicleDefect,
  type OpsVehicleRecord,
  type OpsVehicleStatus,
  type OpsVehicleUsageLog,
} from '../../../shared/opsFleet.ts';
import type { OpsMasterApprovalStatus } from '../../../shared/opsMasterData.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import type { OpsPersonnelService } from './opsPersonnelService.ts';
import { InMemoryOpsFleetRepository, type OpsFleetRepository } from './opsFleetRepository.ts';
import {
  buildSyntheticDefectSeed,
  buildSyntheticFleetSeed,
  buildSyntheticUsageSeed,
} from './opsFleetSeed.ts';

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

const createVehicleSchema = z
  .object({
    callSign: codeSchema,
    assetCode: codeSchema,
    vehicleTypeCode: codeSchema,
    stationCode: codeSchema,
    baySlot: codeSchema,
    serviceabilityCode: codeSchema.default('SVC-SERV'),
    operationalStatus: z
      .enum(['serviceable', 'limited', 'unserviceable', 'out_of_service'])
      .default('serviceable'),
    assignedPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    airportCode: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .regex(/^[A-Z0-9]+$/)
      .optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    odometerKm: z.number().finite().min(0).max(5_000_000).default(0),
    engineHours: z.number().finite().min(0).max(500_000).default(0),
    fuelLevelPercent: z.number().finite().min(0).max(100).default(0),
    chassisSpecNote: safeText(3, 400).default('PENDING_INTERNAL_CGK_SOURCE'),
    pumpSpecNote: safeText(3, 400).default('PENDING_INTERNAL_CGK_SOURCE'),
    dischargeRateNote: safeText(3, 400).default('PENDING_INTERNAL_CGK_SOURCE'),
    waterCapacityLiters: z.number().finite().min(0).max(100_000).nullable().default(null),
    foamCapacityLiters: z.number().finite().min(0).max(50_000).nullable().default(null),
    dryChemicalCapacityKg: z.number().finite().min(0).max(50_000).nullable().default(null),
    extAssetRefAvis: z.string().trim().min(3).max(80).nullable().optional(),
    vehicleNote: safeText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const updateDraftSchema = z
  .object({
    callSign: codeSchema.optional(),
    assetCode: codeSchema.optional(),
    vehicleTypeCode: codeSchema.optional(),
    stationCode: codeSchema.optional(),
    baySlot: codeSchema.optional(),
    serviceabilityCode: codeSchema.optional(),
    operationalStatus: z.enum(['serviceable', 'limited', 'unserviceable', 'out_of_service']).optional(),
    assignedPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    chassisSpecNote: safeText(3, 400).optional(),
    pumpSpecNote: safeText(3, 400).optional(),
    dischargeRateNote: safeText(3, 400).optional(),
    waterCapacityLiters: z.number().finite().min(0).max(100_000).nullable().optional(),
    foamCapacityLiters: z.number().finite().min(0).max(50_000).nullable().optional(),
    dryChemicalCapacityKg: z.number().finite().min(0).max(50_000).nullable().optional(),
    extAssetRefAvis: z.string().trim().min(3).max(80).nullable().optional(),
    vehicleNote: safeText(3, 500).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const usageLogSchema = z
  .object({
    vehicleRecordId: z.string().trim().min(3).max(80),
    purpose: z.enum(['standby_check', 'operational_run', 'training_placeholder', 'maintenance_test']),
    odometerEndKm: z.number().finite().min(0).max(5_000_000),
    engineHoursEnd: z.number().finite().min(0).max(500_000),
    fuelAddedLiters: z.number().finite().min(0).max(5_000).default(0),
    fuelLevelAfterPercent: z.number().finite().min(0).max(100),
    operatorPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    note: safeText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const reportDefectSchema = z
  .object({
    vehicleRecordId: z.string().trim().min(3).max(80),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    summary: safeText(5, 600),
    linkedWorkOrderRef: z.string().trim().min(3).max(80).nullable().optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const verifyDefectSchema = z
  .object({
    restoreStatus: z.enum(['serviceable', 'limited']).default('serviceable'),
    comment: safeText(3, 500),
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

export interface OpsFleetListFilters {
  stationCode?: string;
  vehicleTypeCode?: string;
  operationalStatus?: OpsVehicleStatus;
  approvalStatus?: OpsMasterApprovalStatus;
  includeHistorical?: boolean;
}

export class OpsFleetService {
  private readonly repo: OpsFleetRepository;
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly inc04Port: Inc04EquipmentAttachmentPort;
  private readonly inc05Port: Inc05AgentTankLedgerPort;
  private readonly inc06Port: Inc06InspectionWorkOrderPort;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    options: {
      repository?: OpsFleetRepository;
      inc04Port?: Inc04EquipmentAttachmentPort;
      inc05Port?: Inc05AgentTankLedgerPort;
      inc06Port?: Inc06InspectionWorkOrderPort;
      seedSynthetic?: boolean;
    } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.personnel = personnel;
    this.repo = options.repository ?? new InMemoryOpsFleetRepository();
    this.inc04Port = options.inc04Port ?? createFutureInc04Stub();
    this.inc05Port = options.inc05Port ?? createFutureInc05Stub();
    this.inc06Port = options.inc06Port ?? createFutureInc06Stub();

    if (options.seedSynthetic !== false) {
      for (const v of buildSyntheticFleetSeed()) {
        this.repo.saveVehicle({ ...v, snapshotSha256: this.computeVehicleHash(v) });
      }
      for (const u of buildSyntheticUsageSeed()) this.repo.saveUsageLog(u);
      for (const d of buildSyntheticDefectSeed()) this.repo.saveDefect(d);
    }
  }

  /**
   * Hashes the immutable configuration baseline (excludes volatile telemetry counters,
   * live operational status pointers, updatedAt, and isLatestVersion).
   */
  public computeVehicleHash(rec: OpsVehicleRecord): string {
    const {
      snapshotSha256: _h,
      updatedAt: _u,
      isLatestVersion: _l,
      odometerKm: _o,
      engineHours: _e,
      fuelLevelPercent: _f,
      operationalStatus: _s,
      serviceabilityCode: _sc,
      ...stableConfig
    } = rec;
    return canonicalSha256(stableConfig);
  }

  public getMeta() {
    return {
      banner: OPS_FLEET_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_FLEET_CATEGORY_DISCLAIMER,
      schemaVersion: OPS_FLEET_SCHEMA_VERSION,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE' as const,
      excludedExistingModules: OPS_FLEET_EXCLUDED_EXISTING_MODULES,
      transitions: OPS_FLEET_STATUS_TRANSITIONS,
      passivePorts: OPS_FLEET_PASSIVE_PORTS,
      futureContracts: {
        inc04: { portName: this.inc04Port.portName, status: this.inc04Port.status },
        inc05: { portName: this.inc05Port.portName, status: this.inc05Port.status },
        inc06: { portName: this.inc06Port.portName, status: this.inc06Port.status },
      },
    };
  }

  private assertSyntheticOnly(payload: { dataOrigin?: unknown; isOfficialCgkData?: unknown }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CR-OPS-001 Increment 03 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data armada aktual CGK belum diotorisasi pada mode lokal sintetis.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsFleetCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsFleetCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_fleet',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.fleet.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'OPS_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan manajemen armada ini.`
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
        resourceType: 'ops_fleet',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.fleet.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: armada berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: OpsVehicleRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedOpsFleetConfidentiality(level)) return true;
    return hasOpsFleetCapability(actor, 'ops.fleet.restricted_read');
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
        resourceType: 'ops_fleet',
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

  private getReadOnlyRefsInternal(actor: AuthenticatedPrincipal, correlationId: string) {
    const stations = this.masterData.list(actor, { domain: 'station' }, correlationId);
    const vehicleTypes = this.masterData.list(actor, { domain: 'vehicle_type' }, correlationId);
    const serviceabilityCodes = this.masterData.list(
      actor,
      { domain: 'serviceability_code' },
      correlationId
    );
    const personnelProfiles = this.personnel.listProfiles(actor, correlationId);
    return { stations, vehicleTypes, serviceabilityCodes, personnelProfiles };
  }

  public getReadOnlyReferences(actor: AuthenticatedPrincipal, correlationId: string) {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, 'readonly_refs');
    const refs = this.getReadOnlyRefsInternal(actor, correlationId);
    return {
      stations: refs.stations.map((s) => ({
        recordId: s.recordId,
        code: s.code,
        name: s.domain === 'station' ? s.name : '',
        confidentialityLevel: s.confidentialityLevel,
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      vehicleTypes: refs.vehicleTypes.map((v) => ({
        recordId: v.recordId,
        code: v.code,
        name: v.domain === 'vehicle_type' ? v.name : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      serviceabilityCodes: refs.serviceabilityCodes.map((c) => ({
        recordId: c.recordId,
        code: c.code,
        label: c.domain === 'serviceability_code' ? c.label : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      personnelProfiles: refs.personnelProfiles.map((p) => ({
        recordId: p.recordId,
        employeeCode: p.employeeCode,
        displayLabel: p.displayLabel,
        pletonCode: p.pletonCode,
        source: 'CR_OPS_001_INC02_READONLY' as const,
      })),
    };
  }

  private assertBaySlotAvailable(
    airportCode: string,
    stationCode: string,
    baySlot: string,
    excludeGroupId?: string
  ): void {
    const st = stationCode.trim().toUpperCase();
    const bay = baySlot.trim().toUpperCase();
    for (const v of this.repo.findAllVehicles()) {
      if (!v.isLatestVersion) continue;
      if (excludeGroupId && v.versionGroupId === excludeGroupId) continue;
      if (v.approvalStatus === 'archived' || v.approvalStatus === 'rejected') continue;
      if (
        v.airportCode === airportCode &&
        v.stationCode.toUpperCase() === st &&
        v.baySlot.toUpperCase() === bay
      ) {
        throw new AppError(
          409,
          'STATION_SLOT_CONFLICT',
          `Konflik penempatan: slot '${bay}' di stasiun '${st}' sudah ditempati oleh armada '${v.callSign}'.`
        );
      }
    }
  }

  private getVehicleVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsVehicleRecord {
    const rec = this.repo.findVehicleById(recordId);
    if (!rec) {
      throw new AppError(404, 'OPS_VEHICLE_NOT_FOUND', 'Armada tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_fleet',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: {
          opsAction: 'ops.fleet.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: armada berklasifikasi terbatas memerlukan izin restricted_read.'
      );
    }
    return rec;
  }

  public listVehicles(
    actor: AuthenticatedPrincipal,
    filters: OpsFleetListFilters,
    correlationId: string
  ): OpsVehicleRecord[] {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, 'list_vehicles');
    return this.repo
      .findAllVehicles()
      .filter((v) => (filters.includeHistorical ? true : v.isLatestVersion))
      .filter((v) => actor.airportScope.includes(v.airportCode))
      .filter((v) => this.canViewConfidentiality(actor, v.confidentialityLevel))
      .filter((v) => (filters.stationCode ? v.stationCode === filters.stationCode : true))
      .filter((v) => (filters.vehicleTypeCode ? v.vehicleTypeCode === filters.vehicleTypeCode : true))
      .filter((v) =>
        filters.operationalStatus ? v.operationalStatus === filters.operationalStatus : true
      )
      .filter((v) => (filters.approvalStatus ? v.approvalStatus === filters.approvalStatus : true))
      .sort((a, b) =>
        a.callSign !== b.callSign ? a.callSign.localeCompare(b.callSign) : b.version - a.version
      );
  }

  public getVehicleById(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, recordId);
    return this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
  }

  public getVehicleVersionHistory(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsVehicleRecord[] {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    return this.repo
      .findVehicleVersionGroup(current.versionGroupId)
      .filter((v) => this.canViewConfidentiality(actor, v.confidentialityLevel));
  }

  public verifyVehicleIntegrity(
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
    this.assertCapability(actor, 'ops.fleet.read', correlationId, recordId);
    const rec = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    const computed = this.computeVehicleHash(rec);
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

  public createVehicle(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.manage', correlationId, 'create_vehicle');
    this.assertSyntheticOnly(rawBody);
    const parsed = createVehicleSchema.parse(rawBody);
    const airportCode = parsed.airportCode || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create_vehicle');

    const callSign = parsed.callSign.toUpperCase();
    if (this.repo.findVehicleByCallSign(airportCode, callSign)) {
      throw new AppError(409, 'DUPLICATE_CALL_SIGN', `Call sign '${callSign}' sudah terdaftar.`);
    }

    const refs = this.getReadOnlyRefsInternal(actor, correlationId);
    const stMatch = refs.stations.find(
      (s) => s.airportCode === airportCode && s.code.toUpperCase() === parsed.stationCode.toUpperCase()
    );
    if (!stMatch) {
      throw new AppError(
        400,
        'INVALID_STATION_REFERENCE',
        `Stasiun '${parsed.stationCode}' tidak valid di Master Data Inc. 01.`
      );
    }
    const vtMatch = refs.vehicleTypes.find(
      (t) => t.airportCode === airportCode && t.code.toUpperCase() === parsed.vehicleTypeCode.toUpperCase()
    );
    if (!vtMatch) {
      throw new AppError(
        400,
        'INVALID_VEHICLE_TYPE_REFERENCE',
        `Tipe armada '${parsed.vehicleTypeCode}' tidak valid di Master Data Inc. 01.`
      );
    }
    const svcMatch = refs.serviceabilityCodes.find(
      (c) =>
        c.airportCode === airportCode &&
        c.code.toUpperCase() === parsed.serviceabilityCode.toUpperCase()
    );
    if (!svcMatch) {
      throw new AppError(
        400,
        'INVALID_SERVICEABILITY_CODE',
        `Kode kelaikan '${parsed.serviceabilityCode}' tidak valid di Master Data Inc. 01.`
      );
    }

    let assignedPersonnelId: string | null = null;
    let assignedEmployeeCode: string | null = null;
    if (parsed.assignedPersonnelId) {
      const pMatch = refs.personnelProfiles.find((p) => p.recordId === parsed.assignedPersonnelId);
      if (!pMatch) {
        throw new AppError(
          400,
          'INVALID_PERSONNEL_REFERENCE',
          `Personel '${parsed.assignedPersonnelId}' tidak ditemukan atau berada di luar akses Anda (Inc. 02).`
        );
      }
      assignedPersonnelId = pMatch.recordId;
      assignedEmployeeCode = pMatch.employeeCode;
    }

    const baySlot = parsed.baySlot.toUpperCase();
    this.assertBaySlotAvailable(airportCode, stMatch.code, baySlot);

    const hasCaps =
      parsed.waterCapacityLiters !== null ||
      parsed.foamCapacityLiters !== null ||
      parsed.dryChemicalCapacityKg !== null;

    const now = new Date().toISOString();
    const recordId = makeId('veh');
    const draftBase: OpsVehicleRecord = {
      recordId,
      versionGroupId: makeId('grp'),
      schemaVersion: OPS_FLEET_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      sourceReferenceNote: 'Entitas armada sintetis — bukan data atau kapasitas resmi CGK.',
      syntheticBanner: OPS_FLEET_SYNTHETIC_BANNER,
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
      callSign,
      assetCode: parsed.assetCode.toUpperCase(),
      vehicleTypeCode: vtMatch.code,
      stationCode: stMatch.code,
      baySlot,
      serviceabilityCode: svcMatch.code,
      operationalStatus: parsed.operationalStatus,
      assignedPersonnelId,
      assignedEmployeeCode,
      odometerKm: parsed.odometerKm,
      engineHours: parsed.engineHours,
      fuelLevelPercent: parsed.fuelLevelPercent,
      specs: {
        chassisSpecNote: parsed.chassisSpecNote,
        pumpSpecNote: parsed.pumpSpecNote,
        dischargeRateNote: parsed.dischargeRateNote,
        specStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      },
      capacities: {
        waterCapacityLiters: parsed.waterCapacityLiters,
        foamCapacityLiters: parsed.foamCapacityLiters,
        dryChemicalCapacityKg: parsed.dryChemicalCapacityKg,
        capacityStatus: hasCaps ? 'SYNTHETIC_PLACEHOLDER' : 'PENDING_INTERNAL_CGK_SOURCE',
      },
      extAssetRefAvis: parsed.extAssetRefAvis ?? null,
      vehicleNote: parsed.vehicleNote,
    };
    const stamped: OpsVehicleRecord = {
      ...draftBase,
      snapshotSha256: this.computeVehicleHash(draftBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveVehicle(stamped), {
      actor,
      airportCode,
      opsAction: 'ops.fleet.create',
      resourceId: recordId,
      correlationId,
      afterSnapshot: {
        callSign,
        stationCode: stMatch.code,
        baySlot,
        vehicleTypeCode: vtMatch.code,
      },
    });
    return stamped;
  }

  public updateVehicleDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawPatch: Record<string, unknown>,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.manage', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    this.assertSyntheticOnly(rawPatch);

    if (isImmutableOpsFleetStatus(current.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        `Armada berstatus '${current.approvalStatus}' bersifat immutable. Gunakan revise/rollback untuk versi baru.`
      );
    }
    if (current.approvalStatus !== 'draft') {
      throw new AppError(
        409,
        'INVALID_LIFECYCLE_STATE',
        'Hanya draf armada yang dapat disunting langsung.'
      );
    }

    const patch = updateDraftSchema.parse(rawPatch);
    const refs = this.getReadOnlyRefsInternal(actor, correlationId);

    const stationCode = patch.stationCode
      ? (() => {
          const found = refs.stations.find(
            (s) =>
              s.airportCode === current.airportCode &&
              s.code.toUpperCase() === patch.stationCode!.toUpperCase()
          );
          if (!found) throw new AppError(400, 'INVALID_STATION_REFERENCE', 'Stasiun tidak valid.');
          return found.code;
        })()
      : current.stationCode;

    const baySlot = patch.baySlot ? patch.baySlot.toUpperCase() : current.baySlot;
    this.assertBaySlotAvailable(current.airportCode, stationCode, baySlot, current.versionGroupId);

    const vehicleTypeCode = patch.vehicleTypeCode
      ? (() => {
          const found = refs.vehicleTypes.find(
            (t) =>
              t.airportCode === current.airportCode &&
              t.code.toUpperCase() === patch.vehicleTypeCode!.toUpperCase()
          );
          if (!found) throw new AppError(400, 'INVALID_VEHICLE_TYPE_REFERENCE', 'Tipe armada tidak valid.');
          return found.code;
        })()
      : current.vehicleTypeCode;

    let assignedPersonnelId = current.assignedPersonnelId;
    let assignedEmployeeCode = current.assignedEmployeeCode;
    if (patch.assignedPersonnelId !== undefined) {
      if (patch.assignedPersonnelId === null) {
        assignedPersonnelId = null;
        assignedEmployeeCode = null;
      } else {
        const found = refs.personnelProfiles.find((p) => p.recordId === patch.assignedPersonnelId);
        if (!found) throw new AppError(400, 'INVALID_PERSONNEL_REFERENCE', 'Personel tidak valid.');
        assignedPersonnelId = found.recordId;
        assignedEmployeeCode = found.employeeCode;
      }
    }

    const nextCaps = {
      waterCapacityLiters:
        patch.waterCapacityLiters !== undefined
          ? patch.waterCapacityLiters
          : current.capacities.waterCapacityLiters,
      foamCapacityLiters:
        patch.foamCapacityLiters !== undefined
          ? patch.foamCapacityLiters
          : current.capacities.foamCapacityLiters,
      dryChemicalCapacityKg:
        patch.dryChemicalCapacityKg !== undefined
          ? patch.dryChemicalCapacityKg
          : current.capacities.dryChemicalCapacityKg,
    };
    const hasCaps =
      nextCaps.waterCapacityLiters !== null ||
      nextCaps.foamCapacityLiters !== null ||
      nextCaps.dryChemicalCapacityKg !== null;

    const updatedBase: OpsVehicleRecord = {
      ...current,
      callSign: patch.callSign ? patch.callSign.toUpperCase() : current.callSign,
      assetCode: patch.assetCode ? patch.assetCode.toUpperCase() : current.assetCode,
      vehicleTypeCode,
      stationCode,
      baySlot,
      serviceabilityCode: patch.serviceabilityCode
        ? patch.serviceabilityCode.toUpperCase()
        : current.serviceabilityCode,
      operationalStatus: patch.operationalStatus ?? current.operationalStatus,
      assignedPersonnelId,
      assignedEmployeeCode,
      confidentialityLevel: patch.confidentialityLevel ?? current.confidentialityLevel,
      specs: {
        chassisSpecNote: patch.chassisSpecNote ?? current.specs.chassisSpecNote,
        pumpSpecNote: patch.pumpSpecNote ?? current.specs.pumpSpecNote,
        dischargeRateNote: patch.dischargeRateNote ?? current.specs.dischargeRateNote,
        specStatus: current.specs.specStatus,
      },
      capacities: {
        ...nextCaps,
        capacityStatus: hasCaps ? 'SYNTHETIC_PLACEHOLDER' : 'PENDING_INTERNAL_CGK_SOURCE',
      },
      extAssetRefAvis:
        patch.extAssetRefAvis !== undefined ? patch.extAssetRefAvis : current.extAssetRefAvis,
      vehicleNote: patch.vehicleNote ?? current.vehicleNote,
      updatedAt: new Date().toISOString(),
    };

    const updated: OpsVehicleRecord = {
      ...updatedBase,
      snapshotSha256: this.computeVehicleHash(updatedBase),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveVehicle(updated), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.fleet.update_draft',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { stationCode: current.stationCode, baySlot: current.baySlot },
      afterSnapshot: { stationCode: updated.stationCode, baySlot: updated.baySlot },
    });
    return updated;
  }

  public submitVehicleForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.submit', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsFleetStatus(current.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → 'in_review' tidak diizinkan.`
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsVehicleRecord = {
      ...current,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    const next: OpsVehicleRecord = {
      ...nextBase,
      snapshotSha256: this.computeVehicleHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveVehicle(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.fleet.submit',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: 'in_review', submittedByUid: actor.uid },
    });
    return next;
  }

  public decideVehicleReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: { decision: 'approved' | 'rejected'; comment: string },
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.approve', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsFleetStatus(current.approvalStatus, input.decision)) {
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
        resourceType: 'ops_fleet',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.fleet.sod_violation', decision: input.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat atau pengaju dilarang menyetujui/menolak armada sendiri.'
      );
    }
    if (input.decision === 'approved') {
      this.assertBaySlotAvailable(
        current.airportCode,
        current.stationCode,
        current.baySlot,
        current.versionGroupId
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsVehicleRecord = {
      ...current,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: input.comment.trim(),
      updatedAt: now,
    };
    const next: OpsVehicleRecord = {
      ...nextBase,
      snapshotSha256: this.computeVehicleHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveVehicle(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: input.decision === 'approved' ? 'ops.fleet.approve' : 'ops.fleet.reject',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: next.approvalStatus, snapshotSha256: next.snapshotSha256 },
    });
    return next;
  }

  public createVehicleRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.revise', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REVISION_REQUIRES_APPROVED',
        'Revisi versi baru hanya dapat dibuat dari armada berstatus Disetujui (immutable).'
      );
    }
    const group = this.repo.findVehicleVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('veh');

    const revisedBase: OpsVehicleRecord = {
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
    const revised: OpsVehicleRecord = {
      ...revisedBase,
      snapshotSha256: this.computeVehicleHash(revisedBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveVehicle({ ...latest, isLatestVersion: false });
        }
        this.repo.saveVehicle(revised);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.fleet.revise',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { sourceRecordId: current.recordId, version: current.version },
        afterSnapshot: { recordId: newId, version: revised.version },
      }
    );
    return revised;
  }

  public rollbackVehicleToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.rollback', correlationId, currentRecordId);
    const current = this.getVehicleVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getVehicleVisibleOrThrow(actor, targetVersionId, correlationId);

    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(
        400,
        'ROLLBACK_GROUP_MISMATCH',
        'Rollback hanya diizinkan ke versi di dalam grup armada yang sama.'
      );
    }
    if (current.recordId === target.recordId) {
      throw new AppError(400, 'ROLLBACK_SAME_VERSION', 'Tidak dapat rollback ke versi yang sama.');
    }

    const group = this.repo.findVehicleVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('veh');

    const payloadFromTarget: Partial<OpsVehicleRecord> = {};
    for (const [k, v] of Object.entries(target)) {
      if (!ENVELOPE_KEYS.has(k)) {
        (payloadFromTarget as Record<string, unknown>)[k] = v;
      }
    }

    const restoredBase: OpsVehicleRecord = {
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
    this.assertBaySlotAvailable(
      current.airportCode,
      restoredBase.stationCode,
      restoredBase.baySlot,
      current.versionGroupId
    );
    const restored: OpsVehicleRecord = {
      ...restoredBase,
      snapshotSha256: this.computeVehicleHash(restoredBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveVehicle({ ...latest, isLatestVersion: false });
        }
        this.repo.saveVehicle(restored);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.fleet.rollback',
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

  public archiveVehicle(
    actor: AuthenticatedPrincipal,
    recordId: string,
    reason: string,
    correlationId: string
  ): OpsVehicleRecord {
    this.assertCapability(actor, 'ops.fleet.archive', correlationId, recordId);
    const current = this.getVehicleVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsFleetStatus(current.approvalStatus, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Armada berstatus '${current.approvalStatus}' tidak dapat diarsipkan.`
      );
    }
    const now = new Date().toISOString();
    const archivedBase: OpsVehicleRecord = {
      ...current,
      approvalStatus: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: reason.trim(),
      updatedAt: now,
    };
    const archived: OpsVehicleRecord = {
      ...archivedBase,
      snapshotSha256: this.computeVehicleHash(archivedBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveVehicle(archived), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.fleet.archive',
      resourceId: recordId,
      correlationId,
      beforeSnapshot: { approvalStatus: current.approvalStatus },
      afterSnapshot: { approvalStatus: 'archived', archiveReason: reason.trim() },
    });
    return archived;
  }

  public listUsageLogs(
    actor: AuthenticatedPrincipal,
    vehicleRecordId: string | undefined,
    correlationId: string
  ): OpsVehicleUsageLog[] {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, 'list_usage');
    const visibleIds = new Set(this.listVehicles(actor, {}, correlationId).map((v) => v.recordId));
    return this.repo
      .findAllUsageLogs()
      .filter((u) => visibleIds.has(u.vehicleRecordId))
      .filter((u) => (vehicleRecordId ? u.vehicleRecordId === vehicleRecordId : true))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  /**
   * Append-only usage log with monotonic odometer/engine hours & operational status checks.
   */
  public recordUsage(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsVehicleUsageLog {
    this.assertCapability(actor, 'ops.fleet.usage_log', correlationId, 'record_usage');
    this.assertSyntheticOnly(rawBody);
    const parsed = usageLogSchema.parse(rawBody);
    const vehicle = this.getVehicleVisibleOrThrow(actor, parsed.vehicleRecordId, correlationId);

    if (
      parsed.purpose === 'operational_run' &&
      !isVehicleUsableForOperationalRun(vehicle.operationalStatus)
    ) {
      throw new AppError(
        409,
        'VEHICLE_UNAVAILABLE_FOR_USAGE',
        `Armada '${vehicle.callSign}' berstatus '${vehicle.operationalStatus}' dan tidak boleh dicatat untuk penggunaan operasional.`
      );
    }
    if (parsed.odometerEndKm < vehicle.odometerKm) {
      throw new AppError(
        400,
        'USAGE_METER_REGRESSION',
        `Odometer baru (${parsed.odometerEndKm} km) lebih kecil dari pembacaan terakhir (${vehicle.odometerKm} km).`
      );
    }
    if (parsed.engineHoursEnd < vehicle.engineHours) {
      throw new AppError(
        400,
        'USAGE_METER_REGRESSION',
        `Engine hours baru (${parsed.engineHoursEnd}) lebih kecil dari pembacaan terakhir (${vehicle.engineHours}).`
      );
    }

    const now = new Date().toISOString();
    const log: OpsVehicleUsageLog = {
      usageLogId: makeId('ulg'),
      vehicleRecordId: vehicle.recordId,
      callSign: vehicle.callSign,
      airportCode: vehicle.airportCode,
      purpose: parsed.purpose,
      odometerStartKm: vehicle.odometerKm,
      odometerEndKm: parsed.odometerEndKm,
      engineHoursStart: vehicle.engineHours,
      engineHoursEnd: parsed.engineHoursEnd,
      fuelAddedLiters: parsed.fuelAddedLiters,
      fuelLevelAfterPercent: parsed.fuelLevelAfterPercent,
      operatorPersonnelId: parsed.operatorPersonnelId ?? vehicle.assignedPersonnelId,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedAt: now,
      note: parsed.note,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const nextVehicle: OpsVehicleRecord = {
      ...vehicle,
      odometerKm: parsed.odometerEndKm,
      engineHours: parsed.engineHoursEnd,
      fuelLevelPercent: parsed.fuelLevelAfterPercent,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveUsageLog(log);
        this.repo.saveVehicle(nextVehicle);
      },
      {
        actor,
        airportCode: vehicle.airportCode,
        opsAction: 'ops.fleet.usage_log',
        resourceId: log.usageLogId,
        correlationId,
        afterSnapshot: {
          callSign: vehicle.callSign,
          odometerEndKm: parsed.odometerEndKm,
          engineHoursEnd: parsed.engineHoursEnd,
          fuelLevelAfterPercent: parsed.fuelLevelAfterPercent,
        },
      }
    );
    return log;
  }

  public listDefects(
    actor: AuthenticatedPrincipal,
    vehicleRecordId: string | undefined,
    correlationId: string
  ): OpsVehicleDefect[] {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, 'list_defects');
    const visibleIds = new Set(this.listVehicles(actor, {}, correlationId).map((v) => v.recordId));
    return this.repo
      .findAllDefects()
      .filter((d) => visibleIds.has(d.vehicleRecordId))
      .filter((d) => (vehicleRecordId ? d.vehicleRecordId === vehicleRecordId : true))
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  }

  public reportDefect(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsVehicleDefect {
    this.assertCapability(actor, 'ops.fleet.defect_report', correlationId, 'report_defect');
    this.assertSyntheticOnly(rawBody);
    const parsed = reportDefectSchema.parse(rawBody);
    const vehicle = this.getVehicleVisibleOrThrow(actor, parsed.vehicleRecordId, correlationId);

    const isCritical = parsed.severity === 'critical';
    const isHigh = parsed.severity === 'high';
    const resultingStatus: OpsVehicleStatus = isCritical
      ? 'unserviceable'
      : isHigh && vehicle.operationalStatus === 'serviceable'
        ? 'limited'
        : vehicle.operationalStatus;

    const now = new Date().toISOString();
    const defect: OpsVehicleDefect = {
      defectId: makeId('def'),
      vehicleRecordId: vehicle.recordId,
      callSign: vehicle.callSign,
      airportCode: vehicle.airportCode,
      severity: parsed.severity,
      status: 'open',
      summary: parsed.summary,
      triggersCategoryReview: isCritical,
      previousVehicleStatus: vehicle.operationalStatus,
      resultingVehicleStatus: resultingStatus,
      reportedByUid: actor.uid,
      reportedByName: actor.displayName,
      reportedAt: now,
      verificationSubmittedByUid: null,
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      linkedWorkOrderRef: parsed.linkedWorkOrderRef ?? null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const nextVehicle: OpsVehicleRecord = {
      ...vehicle,
      operationalStatus: resultingStatus,
      serviceabilityCode: resultingStatus === 'unserviceable' ? 'SVC-UOS' : vehicle.serviceabilityCode,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveDefect(defect);
        this.repo.saveVehicle(nextVehicle);
      },
      {
        actor,
        airportCode: vehicle.airportCode,
        opsAction: 'ops.fleet.defect_report',
        resourceId: defect.defectId,
        correlationId,
        afterSnapshot: {
          callSign: vehicle.callSign,
          severity: defect.severity,
          resultingVehicleStatus: resultingStatus,
          triggersCategoryReview: isCritical,
        },
      }
    );
    return defect;
  }

  public submitDefectForVerification(
    actor: AuthenticatedPrincipal,
    defectId: string,
    correlationId: string
  ): OpsVehicleDefect {
    this.assertCapability(actor, 'ops.fleet.defect_report', correlationId, defectId);
    const defect = this.repo.findDefectById(defectId);
    if (!defect) throw new AppError(404, 'OPS_DEFECT_NOT_FOUND', 'Catatan defek tidak ditemukan.');
    this.getVehicleVisibleOrThrow(actor, defect.vehicleRecordId, correlationId);
    if (defect.status !== 'open') {
      throw new AppError(409, 'INVALID_DEFECT_STATE', 'Hanya defek terbuka yang dapat diajukan verifikasi.');
    }
    const next: OpsVehicleDefect = {
      ...defect,
      status: 'pending_verification',
      verificationSubmittedByUid: actor.uid,
    };
    this.commitWithMandatoryAudit(() => this.repo.saveDefect(next), {
      actor,
      airportCode: defect.airportCode,
      opsAction: 'ops.fleet.defect_submit_verify',
      resourceId: defectId,
      correlationId,
      afterSnapshot: { status: 'pending_verification' },
    });
    return next;
  }

  public verifyAndCloseDefect(
    actor: AuthenticatedPrincipal,
    defectId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsVehicleDefect {
    this.assertCapability(actor, 'ops.fleet.defect_verify', correlationId, defectId);
    const defect = this.repo.findDefectById(defectId);
    if (!defect) throw new AppError(404, 'OPS_DEFECT_NOT_FOUND', 'Catatan defek tidak ditemukan.');
    const vehicle = this.getVehicleVisibleOrThrow(actor, defect.vehicleRecordId, correlationId);

    if (defect.status !== 'pending_verification') {
      throw new AppError(
        409,
        'INVALID_DEFECT_STATE',
        'Defek harus berstatus pending_verification sebelum diverifikasi independen.'
      );
    }
    if (defect.reportedByUid === actor.uid || defect.verificationSubmittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: defect.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_fleet',
        resourceId: defectId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.fleet.defect_sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pelapor/pengaju defek dilarang memverifikasi penutupannya sendiri.'
      );
    }

    const parsed = verifyDefectSchema.parse(rawBody);
    const now = new Date().toISOString();
    const resolved: OpsVehicleDefect = {
      ...defect,
      status: 'resolved',
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedAt: now,
      verificationComment: parsed.comment,
    };

    // Only restore operational status if NO other unresolved critical defects remain
    const otherCritical = this.repo
      .findAllDefects()
      .some(
        (d) =>
          d.defectId !== defect.defectId &&
          d.vehicleRecordId === vehicle.recordId &&
          d.status !== 'resolved' &&
          d.severity === 'critical'
      );

    const nextVehicle: OpsVehicleRecord = otherCritical
      ? vehicle
      : {
          ...vehicle,
          operationalStatus: parsed.restoreStatus,
          serviceabilityCode: parsed.restoreStatus === 'serviceable' ? 'SVC-SERV' : vehicle.serviceabilityCode,
          updatedAt: now,
        };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveDefect(resolved);
        this.repo.saveVehicle(nextVehicle);
      },
      {
        actor,
        airportCode: defect.airportCode,
        opsAction: 'ops.fleet.defect_verify',
        resourceId: defectId,
        correlationId,
        afterSnapshot: {
          status: 'resolved',
          restoredVehicleStatus: nextVehicle.operationalStatus,
        },
      }
    );
    return resolved;
  }

  public getReadinessDashboard(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsFleetReadinessSummary {
    this.assertCapability(actor, 'ops.fleet.read', correlationId, 'dashboard');
    const vehicles = this.listVehicles(actor, {}, correlationId);
    const defects = this.listDefects(actor, undefined, correlationId);
    const logs = this.listUsageLogs(actor, undefined, correlationId);
    const refs = this.getReadOnlyRefsInternal(actor, correlationId);

    const statusCounts: Record<OpsVehicleStatus, number> = {
      serviceable: 0,
      limited: 0,
      unserviceable: 0,
      out_of_service: 0,
    };
    const byStation = new Map<
      string,
      { vehicleCount: number; serviceableCount: number; unavailableCount: number }
    >();

    for (const v of vehicles) {
      statusCounts[v.operationalStatus] += 1;
      const cur = byStation.get(v.stationCode) ?? {
        vehicleCount: 0,
        serviceableCount: 0,
        unavailableCount: 0,
      };
      cur.vehicleCount += 1;
      if (isVehicleUsableForOperationalRun(v.operationalStatus)) cur.serviceableCount += 1;
      else cur.unavailableCount += 1;
      byStation.set(v.stationCode, cur);
    }

    return {
      banner: OPS_FLEET_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_FLEET_CATEGORY_DISCLAIMER,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE',
      isActualCompliance: false,
      totalVehicles: vehicles.length,
      approvedVehicles: vehicles.filter((v) => v.approvalStatus === 'approved').length,
      statusCounts,
      openDefectsCount: defects.filter((d) => d.status !== 'resolved').length,
      criticalDefectsCount: defects.filter((d) => d.status !== 'resolved' && d.severity === 'critical')
        .length,
      pendingVerificationDefectsCount: defects.filter((d) => d.status === 'pending_verification')
        .length,
      capacityVerificationPendingCount: vehicles.filter(
        (v) => v.capacities.capacityStatus === 'PENDING_INTERNAL_CGK_SOURCE'
      ).length,
      totalUsageLogs: logs.length,
      stationAllocation: Array.from(byStation.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([stationCode, stats]) => ({ stationCode, ...stats })),
      readOnlyRefs: {
        stationsCount: refs.stations.length,
        vehicleTypesCount: refs.vehicleTypes.length,
        serviceabilityCodesCount: refs.serviceabilityCodes.length,
        personnelProfilesCount: refs.personnelProfiles.length,
      },
      passivePorts: OPS_FLEET_PASSIVE_PORTS,
    };
  }

  public exportFleetCsv(
    actor: AuthenticatedPrincipal,
    filters: OpsFleetListFilters,
    correlationId: string
  ): string {
    this.assertCapability(actor, 'ops.fleet.export', correlationId, 'export_csv');
    const items = this.listVehicles(actor, filters, correlationId);
    const headers = [
      'recordId',
      'callSign',
      'assetCode',
      'vehicleTypeCode',
      'stationCode',
      'baySlot',
      'operationalStatus',
      'serviceabilityCode',
      'odometerKm',
      'engineHours',
      'fuelLevelPercent',
      'waterCapacityLiters',
      'foamCapacityLiters',
      'dryChemicalCapacityKg',
      'confidentialityLevel',
      'approvalStatus',
      'version',
      'dataOrigin',
      'isOfficialCgkData',
      'snapshotSha256',
    ];
    const lines = [headers.join(',')];
    for (const v of items) {
      lines.push(
        [
          escapeCsvCell(v.recordId),
          escapeCsvCell(v.callSign),
          escapeCsvCell(v.assetCode),
          escapeCsvCell(v.vehicleTypeCode),
          escapeCsvCell(v.stationCode),
          escapeCsvCell(v.baySlot),
          escapeCsvCell(v.operationalStatus),
          escapeCsvCell(v.serviceabilityCode),
          escapeCsvCell(String(v.odometerKm)),
          escapeCsvCell(String(v.engineHours)),
          escapeCsvCell(String(v.fuelLevelPercent)),
          escapeCsvCell(v.capacities.waterCapacityLiters === null ? 'PENDING' : String(v.capacities.waterCapacityLiters)),
          escapeCsvCell(v.capacities.foamCapacityLiters === null ? 'PENDING' : String(v.capacities.foamCapacityLiters)),
          escapeCsvCell(v.capacities.dryChemicalCapacityKg === null ? 'PENDING' : String(v.capacities.dryChemicalCapacityKg)),
          escapeCsvCell(v.confidentialityLevel),
          escapeCsvCell(v.approvalStatus),
          escapeCsvCell(String(v.version)),
          escapeCsvCell(v.dataOrigin),
          escapeCsvCell(String(v.isOfficialCgkData)),
          escapeCsvCell(v.snapshotSha256 ?? ''),
        ].join(',')
      );
    }
    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: actor.activeAirportCode || 'CGK',
      action: 'admin.action',
      resourceType: 'ops_fleet',
      resourceId: 'export_csv',
      result: 'SUCCESS',
      correlationId,
      metadata: { opsAction: 'ops.fleet.export_csv', rowCount: items.length },
    });
    return lines.join('\n');
  }
}
