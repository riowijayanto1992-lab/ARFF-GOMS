/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Isolated Equipment & Extinguishing Agent Management Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration with Inc. 01 (OpsMasterDataService), Inc. 02 (OpsPersonnelService),
 *   and Inc. 03 (OpsFleetService).
 * - Anti-double-counting: Inc. 03 vehicle tank capacities and Inc. 04 bulk reserve batches live in
 *   separate buckets; `on_vehicle_mirror_readonly` batches are excluded from reserve totals and
 *   blocked from reserve ledger mixing.
 * - Unserviceable/quarantined/overdue equipment and expired/quarantined/failed-test agent batches
 *   are strictly excluded from readiness totals and blocked from operational issue.
 * - Layered RBAC (hasOpsEquipmentCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on equipment approval, stock adjustment approval, and defect/quarantine release.
 * - Immutable approved & archived snapshots + versioning + non-destructive rollback + SHA-256.
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure.
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_DOUBLE_COUNTING_POLICY_NOTE,
  OPS_EQUIPMENT_CATEGORY_DISCLAIMER,
  OPS_EQUIPMENT_EXCLUDED_EXISTING_MODULES,
  OPS_EQUIPMENT_PASSIVE_PORTS,
  OPS_EQUIPMENT_SCHEMA_VERSION,
  OPS_EQUIPMENT_STATUS_TRANSITIONS,
  OPS_EQUIPMENT_SYNTHETIC_BANNER,
  canTransitionOpsEquipmentStatus,
  hasOpsEquipmentCapability,
  isAgentBatchCountedInReserveReadiness,
  isAgentBatchExpiredByDate,
  isEquipmentDueOverdue,
  isEquipmentReadyForDeployment,
  isImmutableOpsEquipmentStatus,
  isRestrictedOpsEquipmentConfidentiality,
  type OpsAgentBatchRecord,
  type OpsAgentCategory,
  type OpsAgentMovementTx,
  type OpsEquipmentAgentDashboardSummary,
  type OpsEquipmentCapability,
  type OpsEquipmentDefectQuarantine,
  type OpsEquipmentRecord,
  type OpsEquipmentServiceability,
  type OpsReserveAgentBucketRow,
} from '../../../shared/opsEquipmentAgent.ts';
import type { Inc04EquipmentAttachmentPort } from '../../../shared/opsFleet.ts';
import type { OpsMasterApprovalStatus } from '../../../shared/opsMasterData.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import type { OpsPersonnelService } from './opsPersonnelService.ts';
import type { OpsFleetService } from './opsFleetService.ts';
import {
  InMemoryOpsEquipmentAgentRepository,
  type OpsEquipmentAgentRepository,
} from './opsEquipmentAgentRepository.ts';
import {
  OPS_EQUIPMENT_SEED_REFERENCE_DATE,
  buildSyntheticAgentBatchSeed,
  buildSyntheticAgentMovementSeed,
  buildSyntheticEquipmentDefectSeed,
  buildSyntheticEquipmentSeed,
} from './opsEquipmentAgentSeed.ts';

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

const isoDateOptionalSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib berformat YYYY-MM-DD.')
  .nullable()
  .optional();

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((val) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(val), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const createEquipmentSchema = z
  .object({
    assetTag: codeSchema,
    itemName: safeText(3, 180),
    equipmentClassCode: codeSchema,
    category: z.enum([
      'rescue_tool',
      'firefighting_hose',
      'ppe',
      'scba',
      'thermal_comms',
      'medical_triage',
    ]),
    locationType: z.enum(['station_store', 'vehicle_mounted', 'personnel_assigned']),
    stationCode: codeSchema,
    storageBayNote: safeText(2, 120).default('Gudang Sintetis'),
    vehicleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    assignedPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    serviceabilityCode: codeSchema.default('SVC-SERV'),
    serviceabilityStatus: z
      .enum(['serviceable', 'limited', 'unserviceable', 'quarantined'])
      .default('serviceable'),
    serialPlaceholder: safeText(3, 80).default('SN-SYNTH-PLACEHOLDER'),
    inspectionDueDate: isoDateOptionalSchema,
    calibrationDueDate: isoDateOptionalSchema,
    hydrostaticTestDueDate: isoDateOptionalSchema,
    extRefWhms: z.string().trim().min(3).max(80).nullable().optional(),
    extRefAvis: z.string().trim().min(3).max(80).nullable().optional(),
    airportCode: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .regex(/^[A-Z0-9]+$/)
      .optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    equipmentNote: safeText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const updateEquipmentDraftSchema = z
  .object({
    itemName: safeText(3, 180).optional(),
    equipmentClassCode: codeSchema.optional(),
    category: z
      .enum([
        'rescue_tool',
        'firefighting_hose',
        'ppe',
        'scba',
        'thermal_comms',
        'medical_triage',
      ])
      .optional(),
    locationType: z.enum(['station_store', 'vehicle_mounted', 'personnel_assigned']).optional(),
    stationCode: codeSchema.optional(),
    storageBayNote: safeText(2, 120).optional(),
    vehicleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    assignedPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    serviceabilityCode: codeSchema.optional(),
    serviceabilityStatus: z
      .enum(['serviceable', 'limited', 'unserviceable', 'quarantined'])
      .optional(),
    inspectionDueDate: isoDateOptionalSchema,
    calibrationDueDate: isoDateOptionalSchema,
    hydrostaticTestDueDate: isoDateOptionalSchema,
    extRefWhms: z.string().trim().min(3).max(80).nullable().optional(),
    extRefAvis: z.string().trim().min(3).max(80).nullable().optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    equipmentNote: safeText(3, 500).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const createBatchSchema = z
  .object({
    batchCode: codeSchema,
    agentTypeCode: codeSchema,
    agentCategory: z.enum(['water', 'principal_foam', 'complementary']),
    unitOfMeasure: z.enum(['liter', 'kilogram']),
    stockLocationClass: z
      .enum(['bulk_reserve_storage', 'on_vehicle_mirror_readonly'])
      .default('bulk_reserve_storage'),
    stationCode: codeSchema,
    storageZone: safeText(2, 120),
    mountedVehicleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    initialQuantity: z.number().finite().min(0).max(1_000_000),
    receivedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    expiryDate: isoDateOptionalSchema,
    qualityTestStatus: z
      .enum(['passed_placeholder', 'pending_test', 'failed'])
      .default('pending_test'),
    whmsItemRef: z.string().trim().min(3).max(80).nullable().optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    airportCode: z
      .string()
      .trim()
      .min(3)
      .max(8)
      .regex(/^[A-Z0-9]+$/)
      .optional(),
    note: safeText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const recordMovementSchema = z
  .object({
    movementType: z.enum([
      'receipt',
      'issue',
      'drill_use',
      'incident_use',
      'adjustment',
      'disposal',
    ]),
    quantityDelta: z
      .number()
      .finite()
      .refine((n) => n !== 0, { message: 'Kuantitas mutasi tidak boleh nol.' })
      .refine((n) => Math.abs(n) <= 1_000_000, { message: 'Kuantitas mutasi melebihi batas simulasi.' }),
    referenceNote: safeText(3, 500),
    targetVehicleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const approveAdjustmentSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: safeText(3, 500),
  })
  .strict();

const reportDefectSchema = z
  .object({
    equipmentRecordId: z.string().trim().min(3).max(80),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    quarantineRequested: z.boolean().default(false),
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

export interface OpsEquipmentListFilters {
  stationCode?: string;
  category?: OpsEquipmentRecord['category'];
  serviceabilityStatus?: OpsEquipmentServiceability;
  approvalStatus?: OpsMasterApprovalStatus;
  includeHistorical?: boolean;
}

export class OpsEquipmentAgentService {
  private readonly repo: OpsEquipmentAgentRepository;
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly fleet: OpsFleetService;
  private readonly referenceDate: string;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    fleet: OpsFleetService,
    options: {
      repository?: OpsEquipmentAgentRepository;
      seedSynthetic?: boolean;
      referenceDate?: string;
    } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.personnel = personnel;
    this.fleet = fleet;
    this.repo = options.repository ?? new InMemoryOpsEquipmentAgentRepository();
    this.referenceDate = options.referenceDate ?? OPS_EQUIPMENT_SEED_REFERENCE_DATE;

    if (options.seedSynthetic !== false) {
      for (const eq of buildSyntheticEquipmentSeed()) {
        this.repo.saveEquipment({ ...eq, snapshotSha256: this.computeEquipmentHash(eq) });
      }
      for (const b of buildSyntheticAgentBatchSeed()) this.repo.saveBatch(b);
      for (const m of buildSyntheticAgentMovementSeed()) this.repo.saveMovement(m);
      for (const d of buildSyntheticEquipmentDefectSeed()) this.repo.saveDefect(d);
    }
  }

  /**
   * Hashes the immutable configuration baseline (excludes live serviceability pointers,
   * updatedAt, isLatestVersion, and snapshotSha256 itself).
   */
  public computeEquipmentHash(rec: OpsEquipmentRecord): string {
    const {
      snapshotSha256: _h,
      updatedAt: _u,
      isLatestVersion: _l,
      serviceabilityStatus: _s,
      serviceabilityCode: _sc,
      ...stableConfig
    } = rec;
    return canonicalSha256(stableConfig);
  }

  public getMeta() {
    return {
      banner: OPS_EQUIPMENT_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_EQUIPMENT_CATEGORY_DISCLAIMER,
      doubleCountingPolicyNote: OPS_DOUBLE_COUNTING_POLICY_NOTE,
      schemaVersion: OPS_EQUIPMENT_SCHEMA_VERSION,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE' as const,
      excludedExistingModules: OPS_EQUIPMENT_EXCLUDED_EXISTING_MODULES,
      transitions: OPS_EQUIPMENT_STATUS_TRANSITIONS,
      passivePorts: OPS_EQUIPMENT_PASSIVE_PORTS,
    };
  }

  private assertSyntheticOnly(payload: { dataOrigin?: unknown; isOfficialCgkData?: unknown }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CR-OPS-001 Increment 04 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data peralatan dan stok bahan pemadam aktual CGK belum diotorisasi.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsEquipmentCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsEquipmentCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_equipment_agent',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.equipment.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'OPS_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan peralatan/bahan pemadam ini.`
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
        resourceType: 'ops_equipment_agent',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.equipment.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: aset/stok berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: OpsEquipmentRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedOpsEquipmentConfidentiality(level)) return true;
    return hasOpsEquipmentCapability(actor, 'ops.equipment.restricted_read');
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
        resourceType: 'ops_equipment_agent',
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
    const equipmentClasses = this.masterData.list(
      actor,
      { domain: 'equipment_class' },
      correlationId
    );
    const agentTypes = this.masterData.list(actor, { domain: 'agent_type' }, correlationId);
    const serviceabilityCodes = this.masterData.list(
      actor,
      { domain: 'serviceability_code' },
      correlationId
    );
    const personnelProfiles = this.personnel.listProfiles(actor, correlationId);
    const fleetVehicles = this.fleet.listVehicles(actor, {}, correlationId);
    return {
      stations,
      equipmentClasses,
      agentTypes,
      serviceabilityCodes,
      personnelProfiles,
      fleetVehicles,
    };
  }

  public getReadOnlyReferences(actor: AuthenticatedPrincipal, correlationId: string) {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'readonly_refs');
    const refs = this.getReadOnlyRefsInternal(actor, correlationId);
    return {
      stations: refs.stations.map((s) => ({
        recordId: s.recordId,
        code: s.code,
        name: s.domain === 'station' ? s.name : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      equipmentClasses: refs.equipmentClasses.map((c) => ({
        recordId: c.recordId,
        code: c.code,
        name: c.domain === 'equipment_class' ? c.name : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      agentTypes: refs.agentTypes.map((a) => ({
        recordId: a.recordId,
        code: a.code,
        name: a.domain === 'agent_type' ? a.name : '',
        unitOfMeasure: a.domain === 'agent_type' ? a.unitOfMeasure : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      serviceabilityCodes: refs.serviceabilityCodes.map((s) => ({
        recordId: s.recordId,
        code: s.code,
        label: s.domain === 'serviceability_code' ? s.label : '',
        source: 'CR_OPS_001_INC01_READONLY' as const,
      })),
      personnelProfiles: refs.personnelProfiles.map((p) => ({
        recordId: p.recordId,
        employeeCode: p.employeeCode,
        displayLabel: p.displayLabel,
        source: 'CR_OPS_001_INC02_READONLY' as const,
      })),
      fleetVehicles: refs.fleetVehicles.map((v) => ({
        recordId: v.recordId,
        callSign: v.callSign,
        stationCode: v.stationCode,
        operationalStatus: v.operationalStatus,
        capacityStatus: v.capacities.capacityStatus,
        source: 'CR_OPS_001_INC03_READONLY' as const,
      })),
    };
  }

  private getEquipmentVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsEquipmentRecord {
    const rec = this.repo.findEquipmentById(recordId);
    if (!rec) {
      throw new AppError(404, 'OPS_EQUIPMENT_NOT_FOUND', 'Peralatan tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_equipment_agent',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: {
          opsAction: 'ops.equipment.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: peralatan berklasifikasi terbatas memerlukan izin restricted_read.'
      );
    }
    return rec;
  }

  private getBatchVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    batchId: string,
    correlationId: string
  ): OpsAgentBatchRecord {
    const batch = this.repo.findBatchById(batchId);
    if (!batch) {
      throw new AppError(404, 'OPS_AGENT_BATCH_NOT_FOUND', 'Batch bahan pemadam tidak ditemukan.');
    }
    this.assertAirportScope(actor, batch.airportCode, correlationId, batchId);
    if (!this.canViewConfidentiality(actor, batch.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: batch bahan pemadam berklasifikasi terbatas.'
      );
    }
    return batch;
  }

  // ==========================================================================
  // EQUIPMENT REGISTER & LIFECYCLE
  // ==========================================================================

  public listEquipment(
    actor: AuthenticatedPrincipal,
    filters: OpsEquipmentListFilters,
    correlationId: string
  ): OpsEquipmentRecord[] {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'list_equipment');
    return this.repo
      .findAllEquipment()
      .filter((r) => (filters.includeHistorical ? true : r.isLatestVersion))
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .filter((r) => (filters.stationCode ? r.stationCode === filters.stationCode : true))
      .filter((r) => (filters.category ? r.category === filters.category : true))
      .filter((r) =>
        filters.serviceabilityStatus ? r.serviceabilityStatus === filters.serviceabilityStatus : true
      )
      .filter((r) => (filters.approvalStatus ? r.approvalStatus === filters.approvalStatus : true))
      .sort((a, b) =>
        a.assetTag !== b.assetTag ? a.assetTag.localeCompare(b.assetTag) : b.version - a.version
      );
  }

  public getEquipmentById(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, recordId);
    return this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
  }

  public getEquipmentVersionHistory(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsEquipmentRecord[] {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    return this.repo
      .findEquipmentVersionGroup(current.versionGroupId)
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel));
  }

  public verifyEquipmentIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, recordId);
    const rec = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    const computed = this.computeEquipmentHash(rec);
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

  public createEquipment(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.manage', correlationId, 'create_equipment');
    this.assertSyntheticOnly(rawBody);
    const parsed = createEquipmentSchema.parse(rawBody);
    const airportCode = parsed.airportCode || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create_equipment');

    const assetTag = parsed.assetTag.toUpperCase();
    if (this.repo.findEquipmentByAssetTag(airportCode, assetTag)) {
      throw new AppError(409, 'DUPLICATE_ASSET_TAG', `Tag aset '${assetTag}' sudah terdaftar.`);
    }

    const refs = this.getReadOnlyRefsInternal(actor, correlationId);
    const stMatch = refs.stations.find(
      (s) => s.airportCode === airportCode && s.code.toUpperCase() === parsed.stationCode.toUpperCase()
    );
    if (!stMatch) {
      throw new AppError(400, 'INVALID_STATION_REFERENCE', 'Stasiun tidak valid di Master Data Inc. 01.');
    }
    const clsMatch = refs.equipmentClasses.find(
      (c) =>
        c.airportCode === airportCode &&
        c.code.toUpperCase() === parsed.equipmentClassCode.toUpperCase()
    );
    if (!clsMatch) {
      throw new AppError(
        400,
        'INVALID_EQUIPMENT_CLASS_REFERENCE',
        'Kelas peralatan tidak valid di Master Data Inc. 01.'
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
        'Kode kelaikan tidak valid di Master Data Inc. 01.'
      );
    }

    let vehicleRecordId: string | null = null;
    let vehicleCallSign: string | null = null;
    if (parsed.vehicleRecordId) {
      const vMatch = refs.fleetVehicles.find((v) => v.recordId === parsed.vehicleRecordId);
      if (!vMatch) {
        throw new AppError(
          400,
          'INVALID_VEHICLE_REFERENCE',
          'Armada tidak ditemukan atau di luar akses Anda (Inc. 03).'
        );
      }
      vehicleRecordId = vMatch.recordId;
      vehicleCallSign = vMatch.callSign;
    }

    let assignedPersonnelId: string | null = null;
    let assignedEmployeeCode: string | null = null;
    if (parsed.assignedPersonnelId) {
      const pMatch = refs.personnelProfiles.find((p) => p.recordId === parsed.assignedPersonnelId);
      if (!pMatch) {
        throw new AppError(
          400,
          'INVALID_PERSONNEL_REFERENCE',
          'Personel tidak ditemukan atau di luar akses Anda (Inc. 02).'
        );
      }
      assignedPersonnelId = pMatch.recordId;
      assignedEmployeeCode = pMatch.employeeCode;
    }

    const now = new Date().toISOString();
    const recordId = makeId('eqp');
    const draftBase: OpsEquipmentRecord = {
      recordId,
      versionGroupId: makeId('grp'),
      schemaVersion: OPS_EQUIPMENT_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      sourceReferenceNote: 'Entitas peralatan sintetis — bukan inventaris resmi CGK.',
      syntheticBanner: OPS_EQUIPMENT_SYNTHETIC_BANNER,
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
      assetTag,
      itemName: parsed.itemName,
      equipmentClassCode: clsMatch.code,
      category: parsed.category,
      isPpeOrScba: parsed.category === 'ppe' || parsed.category === 'scba',
      locationType: parsed.locationType,
      stationCode: stMatch.code,
      storageBayNote: parsed.storageBayNote,
      vehicleRecordId,
      vehicleCallSign,
      assignedPersonnelId,
      assignedEmployeeCode,
      serviceabilityCode: svcMatch.code,
      serviceabilityStatus: parsed.serviceabilityStatus,
      serialPlaceholder: parsed.serialPlaceholder,
      inspectionDueDate: parsed.inspectionDueDate ?? null,
      calibrationDueDate: parsed.calibrationDueDate ?? null,
      hydrostaticTestDueDate: parsed.hydrostaticTestDueDate ?? null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      extRefWhms: parsed.extRefWhms ?? null,
      extRefAvis: parsed.extRefAvis ?? null,
      equipmentNote: parsed.equipmentNote,
    };
    const stamped: OpsEquipmentRecord = {
      ...draftBase,
      snapshotSha256: this.computeEquipmentHash(draftBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveEquipment(stamped), {
      actor,
      airportCode,
      opsAction: 'ops.equipment.create',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { assetTag, category: parsed.category, stationCode: stMatch.code },
    });
    return stamped;
  }

  public updateEquipmentDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawPatch: Record<string, unknown>,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.manage', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    this.assertSyntheticOnly(rawPatch);

    if (isImmutableOpsEquipmentStatus(current.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        `Peralatan berstatus '${current.approvalStatus}' bersifat immutable. Gunakan revise/rollback.`
      );
    }
    if (current.approvalStatus !== 'draft') {
      throw new AppError(
        409,
        'INVALID_LIFECYCLE_STATE',
        'Hanya draf peralatan yang dapat disunting langsung.'
      );
    }

    const patch = updateEquipmentDraftSchema.parse(rawPatch);
    const nextCategory = patch.category ?? current.category;
    const updatedBase: OpsEquipmentRecord = {
      ...current,
      itemName: patch.itemName ?? current.itemName,
      equipmentClassCode: patch.equipmentClassCode
        ? patch.equipmentClassCode.toUpperCase()
        : current.equipmentClassCode,
      category: nextCategory,
      isPpeOrScba: nextCategory === 'ppe' || nextCategory === 'scba',
      locationType: patch.locationType ?? current.locationType,
      stationCode: patch.stationCode ? patch.stationCode.toUpperCase() : current.stationCode,
      storageBayNote: patch.storageBayNote ?? current.storageBayNote,
      serviceabilityCode: patch.serviceabilityCode
        ? patch.serviceabilityCode.toUpperCase()
        : current.serviceabilityCode,
      serviceabilityStatus: patch.serviceabilityStatus ?? current.serviceabilityStatus,
      inspectionDueDate:
        patch.inspectionDueDate !== undefined ? patch.inspectionDueDate : current.inspectionDueDate,
      calibrationDueDate:
        patch.calibrationDueDate !== undefined
          ? patch.calibrationDueDate
          : current.calibrationDueDate,
      hydrostaticTestDueDate:
        patch.hydrostaticTestDueDate !== undefined
          ? patch.hydrostaticTestDueDate
          : current.hydrostaticTestDueDate,
      extRefWhms: patch.extRefWhms !== undefined ? patch.extRefWhms : current.extRefWhms,
      extRefAvis: patch.extRefAvis !== undefined ? patch.extRefAvis : current.extRefAvis,
      confidentialityLevel: patch.confidentialityLevel ?? current.confidentialityLevel,
      equipmentNote: patch.equipmentNote ?? current.equipmentNote,
      updatedAt: new Date().toISOString(),
    };
    const updated: OpsEquipmentRecord = {
      ...updatedBase,
      snapshotSha256: this.computeEquipmentHash(updatedBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveEquipment(updated), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.equipment.update_draft',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { itemName: updated.itemName, stationCode: updated.stationCode },
    });
    return updated;
  }

  public submitEquipmentForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.submit', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsEquipmentStatus(current.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → 'in_review' tidak diizinkan.`
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsEquipmentRecord = {
      ...current,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    const next: OpsEquipmentRecord = {
      ...nextBase,
      snapshotSha256: this.computeEquipmentHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveEquipment(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.equipment.submit',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { approvalStatus: 'in_review' },
    });
    return next;
  }

  public decideEquipmentReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: { decision: 'approved' | 'rejected'; comment: string },
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.approve', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsEquipmentStatus(current.approvalStatus, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → '${input.decision}' tidak diizinkan.`
      );
    }
    if (current.createdByUid === actor.uid || current.submittedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat atau pengaju dilarang menyetujui/menolak sendiri.'
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsEquipmentRecord = {
      ...current,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: input.comment.trim(),
      updatedAt: now,
    };
    const next: OpsEquipmentRecord = {
      ...nextBase,
      snapshotSha256: this.computeEquipmentHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveEquipment(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: input.decision === 'approved' ? 'ops.equipment.approve' : 'ops.equipment.reject',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { approvalStatus: next.approvalStatus, snapshotSha256: next.snapshotSha256 },
    });
    return next;
  }

  public createEquipmentRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.revise', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REVISION_REQUIRES_APPROVED',
        'Revisi hanya dapat dibuat dari peralatan berstatus Disetujui (immutable).'
      );
    }
    const group = this.repo.findEquipmentVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('eqp');
    const revisedBase: OpsEquipmentRecord = {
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
    const revised: OpsEquipmentRecord = {
      ...revisedBase,
      snapshotSha256: this.computeEquipmentHash(revisedBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveEquipment({ ...latest, isLatestVersion: false });
        }
        this.repo.saveEquipment(revised);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.equipment.revise',
        resourceId: newId,
        correlationId,
        afterSnapshot: { recordId: newId, version: revised.version },
      }
    );
    return revised;
  }

  public rollbackEquipmentToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.rollback', correlationId, currentRecordId);
    const current = this.getEquipmentVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getEquipmentVisibleOrThrow(actor, targetVersionId, correlationId);

    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(400, 'ROLLBACK_GROUP_MISMATCH', 'Rollback harus dalam grup peralatan yang sama.');
    }
    if (current.recordId === target.recordId) {
      throw new AppError(400, 'ROLLBACK_SAME_VERSION', 'Tidak dapat rollback ke versi yang sama.');
    }

    const group = this.repo.findEquipmentVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('eqp');
    const payloadFromTarget: Partial<OpsEquipmentRecord> = {};
    for (const [k, v] of Object.entries(target)) {
      if (!ENVELOPE_KEYS.has(k)) {
        (payloadFromTarget as Record<string, unknown>)[k] = v;
      }
    }
    const restoredBase: OpsEquipmentRecord = {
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
    const restored: OpsEquipmentRecord = {
      ...restoredBase,
      snapshotSha256: this.computeEquipmentHash(restoredBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.saveEquipment({ ...latest, isLatestVersion: false });
        }
        this.repo.saveEquipment(restored);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.equipment.rollback',
        resourceId: newId,
        correlationId,
        afterSnapshot: { version: restored.version, restoredFromVersionId: target.recordId },
      }
    );
    return restored;
  }

  public archiveEquipment(
    actor: AuthenticatedPrincipal,
    recordId: string,
    reason: string,
    correlationId: string
  ): OpsEquipmentRecord {
    this.assertCapability(actor, 'ops.equipment.archive', correlationId, recordId);
    const current = this.getEquipmentVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionOpsEquipmentStatus(current.approvalStatus, 'archived')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', 'Peralatan tidak dapat diarsipkan dari status saat ini.');
    }
    const now = new Date().toISOString();
    const archivedBase: OpsEquipmentRecord = {
      ...current,
      approvalStatus: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: reason.trim(),
      updatedAt: now,
    };
    const archived: OpsEquipmentRecord = {
      ...archivedBase,
      snapshotSha256: this.computeEquipmentHash(archivedBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveEquipment(archived), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.equipment.archive',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { approvalStatus: 'archived' },
    });
    return archived;
  }

  // ==========================================================================
  // EXTINGUISHING AGENT BATCHES & APPEND-ONLY LEDGER (ANTI-DOUBLE-COUNTING)
  // ==========================================================================

  public listAgentBatches(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsAgentBatchRecord[] {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'list_agents');
    return this.repo
      .findAllBatches()
      .filter((b) => actor.airportScope.includes(b.airportCode))
      .filter((b) => this.canViewConfidentiality(actor, b.confidentialityLevel))
      .sort((a, b) => a.batchCode.localeCompare(b.batchCode));
  }

  public createAgentBatch(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsAgentBatchRecord {
    this.assertCapability(actor, 'ops.equipment.manage', correlationId, 'create_batch');
    this.assertSyntheticOnly(rawBody);
    const parsed = createBatchSchema.parse(rawBody);
    const airportCode = parsed.airportCode || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create_batch');

    const batchCode = parsed.batchCode.toUpperCase();
    if (this.repo.findBatchByCode(airportCode, batchCode)) {
      throw new AppError(409, 'DUPLICATE_BATCH_CODE', `Kode batch '${batchCode}' sudah terdaftar.`);
    }

    const refs = this.getReadOnlyRefsInternal(actor, correlationId);
    const stMatch = refs.stations.find(
      (s) => s.airportCode === airportCode && s.code.toUpperCase() === parsed.stationCode.toUpperCase()
    );
    if (!stMatch) {
      throw new AppError(400, 'INVALID_STATION_REFERENCE', 'Stasiun tidak valid di Master Data Inc. 01.');
    }
    const atMatch = refs.agentTypes.find(
      (a) => a.airportCode === airportCode && a.code.toUpperCase() === parsed.agentTypeCode.toUpperCase()
    );
    if (!atMatch) {
      throw new AppError(400, 'INVALID_AGENT_TYPE_REFERENCE', 'Jenis bahan pemadam tidak valid di Inc. 01.');
    }

    let mountedVehicleRecordId: string | null = null;
    let mountedVehicleCallSign: string | null = null;
    if (parsed.stockLocationClass === 'on_vehicle_mirror_readonly') {
      if (!parsed.mountedVehicleRecordId) {
        throw new AppError(
          400,
          'VEHICLE_REF_REQUIRED_FOR_MIRROR',
          'Batch on_vehicle_mirror_readonly wajib menautkan armada Inc. 03.'
        );
      }
      const vMatch = refs.fleetVehicles.find((v) => v.recordId === parsed.mountedVehicleRecordId);
      if (!vMatch) {
        throw new AppError(400, 'INVALID_VEHICLE_REFERENCE', 'Armada Inc. 03 tidak ditemukan.');
      }
      mountedVehicleRecordId = vMatch.recordId;
      mountedVehicleCallSign = vMatch.callSign;
    }

    const isExpired = Boolean(parsed.expiryDate && parsed.expiryDate < this.referenceDate);
    const batchStatus: OpsAgentBatchRecord['batchStatus'] = isExpired
      ? 'expired'
      : parsed.initialQuantity === 0
        ? 'depleted'
        : parsed.qualityTestStatus === 'failed'
          ? 'quarantined'
          : 'active';

    const now = new Date().toISOString();
    const batch: OpsAgentBatchRecord = {
      batchId: makeId('bth'),
      batchCode,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      agentTypeCode: atMatch.code,
      agentCategory: parsed.agentCategory,
      unitOfMeasure: parsed.unitOfMeasure,
      stockLocationClass: parsed.stockLocationClass,
      stationCode: stMatch.code,
      storageZone: parsed.storageZone,
      mountedVehicleRecordId,
      mountedVehicleCallSign,
      quantityOnHand: parsed.initialQuantity,
      minimumReserveTarget: null,
      baselineStatus: 'PENDING_REGULATORY_BASELINE',
      receivedDate: parsed.receivedDate,
      expiryDate: parsed.expiryDate ?? null,
      qualityTestStatus: parsed.qualityTestStatus,
      batchStatus,
      whmsItemRef: parsed.whmsItemRef ?? null,
      note: parsed.note,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      createdByUid: actor.uid,
      createdAt: now,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(() => this.repo.saveBatch(batch), {
      actor,
      airportCode,
      opsAction: 'ops.agent.create_batch',
      resourceId: batch.batchId,
      correlationId,
      afterSnapshot: {
        batchCode,
        stockLocationClass: batch.stockLocationClass,
        batchStatus: batch.batchStatus,
      },
    });
    return batch;
  }

  public listAgentMovements(
    actor: AuthenticatedPrincipal,
    batchId: string | undefined,
    correlationId: string
  ): OpsAgentMovementTx[] {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'list_movements');
    const visibleBatchIds = new Set(this.listAgentBatches(actor, correlationId).map((b) => b.batchId));
    return this.repo
      .findAllMovements()
      .filter((m) => visibleBatchIds.has(m.batchId))
      .filter((m) => (batchId ? m.batchId === batchId : true))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  public recordAgentMovement(
    actor: AuthenticatedPrincipal,
    batchId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsAgentMovementTx {
    this.assertCapability(actor, 'ops.equipment.stock_move', correlationId, batchId);
    this.assertSyntheticOnly(rawBody);
    const parsed = recordMovementSchema.parse(rawBody);
    const batch = this.getBatchVisibleOrThrow(actor, batchId, correlationId);

    // Strictly prevent mixing read-only vehicle tank mirrors into reserve ledger
    if (batch.stockLocationClass === 'on_vehicle_mirror_readonly') {
      throw new AppError(
        409,
        'VEHICLE_MIRROR_READONLY_NO_DOUBLE_COUNT',
        'Batch on_vehicle_mirror_readonly bersifat baca-saja untuk mencegah double-counting dengan tangki armada Inc. 03.'
      );
    }

    const isOperationalIssue =
      parsed.movementType === 'issue' ||
      parsed.movementType === 'drill_use' ||
      parsed.movementType === 'incident_use';

    if (isOperationalIssue) {
      if (isAgentBatchExpiredByDate(batch, this.referenceDate)) {
        throw new AppError(
          409,
          'AGENT_BATCH_EXPIRED',
          `Batch '${batch.batchCode}' kedaluwarsa dan diblokir dari pengeluaran operasional.`
        );
      }
      if (batch.batchStatus === 'quarantined' || batch.qualityTestStatus === 'failed') {
        throw new AppError(
          409,
          'ITEM_QUARANTINED_OR_UNSERVICEABLE',
          `Batch '${batch.batchCode}' berstatus karantina/gagal uji dan diblokir dari pengeluaran.`
        );
      }
    }

    const signedDelta =
      parsed.movementType === 'receipt'
        ? Math.abs(parsed.quantityDelta)
        : parsed.movementType === 'adjustment'
          ? parsed.quantityDelta
          : -Math.abs(parsed.quantityDelta);

    const now = new Date().toISOString();

    // Adjustments MUST go through independent maker-checker approval (SoD)
    if (parsed.movementType === 'adjustment') {
      const tx: OpsAgentMovementTx = {
        txId: makeId('amv'),
        batchId: batch.batchId,
        batchCode: batch.batchCode,
        airportCode: batch.airportCode,
        movementType: 'adjustment',
        quantityDelta: signedDelta,
        balanceBefore: batch.quantityOnHand,
        balanceAfter: null,
        unitOfMeasure: batch.unitOfMeasure,
        referenceNote: parsed.referenceNote,
        targetVehicleRecordId: parsed.targetVehicleRecordId ?? null,
        approvalStatus: 'pending_approval',
        recordedByUid: actor.uid,
        recordedByName: actor.displayName,
        recordedAt: now,
        approvedByUid: null,
        approvedByName: null,
        approvedAt: null,
        approvalComment: '',
        dataOrigin: 'SYNTHETIC',
        isOfficialCgkData: false,
      };
      this.commitWithMandatoryAudit(() => this.repo.saveMovement(tx), {
        actor,
        airportCode: batch.airportCode,
        opsAction: 'ops.agent.adjustment_propose',
        resourceId: tx.txId,
        correlationId,
        afterSnapshot: { batchCode: batch.batchCode, quantityDelta: signedDelta, status: 'pending_approval' },
      });
      return tx;
    }

    const balanceAfter = batch.quantityOnHand + signedDelta;
    if (balanceAfter < 0) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        `Stok tidak mencukupi pada batch '${batch.batchCode}' (saldo: ${batch.quantityOnHand}, delta: ${signedDelta}).`
      );
    }

    const nextStatus: OpsAgentBatchRecord['batchStatus'] =
      batch.batchStatus === 'expired' || batch.batchStatus === 'quarantined'
        ? batch.batchStatus
        : balanceAfter === 0
          ? 'depleted'
          : batch.batchStatus === 'depleted'
            ? 'active'
            : batch.batchStatus;

    const tx: OpsAgentMovementTx = {
      txId: makeId('amv'),
      batchId: batch.batchId,
      batchCode: batch.batchCode,
      airportCode: batch.airportCode,
      movementType: parsed.movementType,
      quantityDelta: signedDelta,
      balanceBefore: batch.quantityOnHand,
      balanceAfter,
      unitOfMeasure: batch.unitOfMeasure,
      referenceNote: parsed.referenceNote,
      targetVehicleRecordId: parsed.targetVehicleRecordId ?? null,
      approvalStatus: 'auto_posted',
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedAt: now,
      approvedByUid: null,
      approvedByName: null,
      approvedAt: null,
      approvalComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const nextBatch: OpsAgentBatchRecord = {
      ...batch,
      quantityOnHand: balanceAfter,
      batchStatus: nextStatus,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveMovement(tx);
        this.repo.saveBatch(nextBatch);
      },
      {
        actor,
        airportCode: batch.airportCode,
        opsAction: 'ops.agent.movement_post',
        resourceId: tx.txId,
        correlationId,
        afterSnapshot: {
          batchCode: batch.batchCode,
          movementType: parsed.movementType,
          balanceAfter,
        },
      }
    );
    return tx;
  }

  public approveStockAdjustment(
    actor: AuthenticatedPrincipal,
    txId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsAgentMovementTx {
    this.assertCapability(actor, 'ops.equipment.stock_adjust_approve', correlationId, txId);
    const tx = this.repo.findMovementById(txId);
    if (!tx) throw new AppError(404, 'OPS_MOVEMENT_NOT_FOUND', 'Transaksi mutasi tidak ditemukan.');
    const batch = this.getBatchVisibleOrThrow(actor, tx.batchId, correlationId);

    if (tx.movementType !== 'adjustment' || tx.approvalStatus !== 'pending_approval') {
      throw new AppError(
        409,
        'INVALID_ADJUSTMENT_STATE',
        'Hanya penyesuaian stok berstatus pending_approval yang dapat ditinjau.'
      );
    }
    if (tx.recordedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pengusul penyesuaian stok dilarang menyetujuinya sendiri.'
      );
    }

    const parsed = approveAdjustmentSchema.parse(rawBody);
    const now = new Date().toISOString();

    if (parsed.decision === 'rejected') {
      const rejected: OpsAgentMovementTx = {
        ...tx,
        approvalStatus: 'rejected',
        approvedByUid: actor.uid,
        approvedByName: actor.displayName,
        approvedAt: now,
        approvalComment: parsed.comment,
      };
      this.commitWithMandatoryAudit(() => this.repo.saveMovement(rejected), {
        actor,
        airportCode: batch.airportCode,
        opsAction: 'ops.agent.adjustment_reject',
        resourceId: txId,
        correlationId,
        afterSnapshot: { status: 'rejected' },
      });
      return rejected;
    }

    const balanceAfter = batch.quantityOnHand + tx.quantityDelta;
    if (balanceAfter < 0) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        'Persetujuan dibatalkan karena akan menghasilkan saldo negatif.'
      );
    }

    const approved: OpsAgentMovementTx = {
      ...tx,
      balanceBefore: batch.quantityOnHand,
      balanceAfter,
      approvalStatus: 'approved',
      approvedByUid: actor.uid,
      approvedByName: actor.displayName,
      approvedAt: now,
      approvalComment: parsed.comment,
    };

    const nextBatch: OpsAgentBatchRecord = {
      ...batch,
      quantityOnHand: balanceAfter,
      batchStatus:
        batch.batchStatus === 'expired' || batch.batchStatus === 'quarantined'
          ? batch.batchStatus
          : balanceAfter === 0
            ? 'depleted'
            : batch.batchStatus,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveMovement(approved);
        this.repo.saveBatch(nextBatch);
      },
      {
        actor,
        airportCode: batch.airportCode,
        opsAction: 'ops.agent.adjustment_approve',
        resourceId: txId,
        correlationId,
        afterSnapshot: { status: 'approved', balanceAfter },
      }
    );
    return approved;
  }

  // ==========================================================================
  // EQUIPMENT DEFECT & QUARANTINE REGISTER
  // ==========================================================================

  public listDefects(
    actor: AuthenticatedPrincipal,
    equipmentRecordId: string | undefined,
    correlationId: string
  ): OpsEquipmentDefectQuarantine[] {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'list_defects');
    const visibleIds = new Set(
      this.listEquipment(actor, {}, correlationId).map((e) => e.recordId)
    );
    return this.repo
      .findAllDefects()
      .filter((d) => visibleIds.has(d.equipmentRecordId))
      .filter((d) => (equipmentRecordId ? d.equipmentRecordId === equipmentRecordId : true))
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  }

  public reportDefect(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsEquipmentDefectQuarantine {
    this.assertCapability(actor, 'ops.equipment.defect_report', correlationId, 'report_defect');
    this.assertSyntheticOnly(rawBody);
    const parsed = reportDefectSchema.parse(rawBody);
    const eq = this.getEquipmentVisibleOrThrow(actor, parsed.equipmentRecordId, correlationId);

    const triggerQuarantine = parsed.severity === 'critical' || parsed.quarantineRequested;
    const resultingStatus: OpsEquipmentServiceability = triggerQuarantine
      ? 'quarantined'
      : parsed.severity === 'high' && eq.serviceabilityStatus === 'serviceable'
        ? 'limited'
        : eq.serviceabilityStatus;

    const now = new Date().toISOString();
    const defect: OpsEquipmentDefectQuarantine = {
      defectId: makeId('edf'),
      equipmentRecordId: eq.recordId,
      assetTag: eq.assetTag,
      airportCode: eq.airportCode,
      severity: parsed.severity,
      status: 'open',
      quarantineTriggered: triggerQuarantine,
      summary: parsed.summary,
      previousStatus: eq.serviceabilityStatus,
      resultingStatus,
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

    const nextEq: OpsEquipmentRecord = {
      ...eq,
      serviceabilityStatus: resultingStatus,
      serviceabilityCode: resultingStatus === 'quarantined' ? 'SVC-UOS' : eq.serviceabilityCode,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveDefect(defect);
        this.repo.saveEquipment(nextEq);
      },
      {
        actor,
        airportCode: eq.airportCode,
        opsAction: 'ops.equipment.defect_report',
        resourceId: defect.defectId,
        correlationId,
        afterSnapshot: { assetTag: eq.assetTag, resultingStatus, quarantineTriggered: triggerQuarantine },
      }
    );
    return defect;
  }

  public submitDefectForVerification(
    actor: AuthenticatedPrincipal,
    defectId: string,
    correlationId: string
  ): OpsEquipmentDefectQuarantine {
    this.assertCapability(actor, 'ops.equipment.defect_report', correlationId, defectId);
    const defect = this.repo.findDefectById(defectId);
    if (!defect) throw new AppError(404, 'OPS_DEFECT_NOT_FOUND', 'Catatan defek tidak ditemukan.');
    this.getEquipmentVisibleOrThrow(actor, defect.equipmentRecordId, correlationId);
    if (defect.status !== 'open') {
      throw new AppError(409, 'INVALID_DEFECT_STATE', 'Hanya defek terbuka yang dapat diajukan verifikasi.');
    }
    const next: OpsEquipmentDefectQuarantine = {
      ...defect,
      status: 'pending_verification',
      verificationSubmittedByUid: actor.uid,
    };
    this.commitWithMandatoryAudit(() => this.repo.saveDefect(next), {
      actor,
      airportCode: defect.airportCode,
      opsAction: 'ops.equipment.defect_submit_verify',
      resourceId: defectId,
      correlationId,
      afterSnapshot: { status: 'pending_verification' },
    });
    return next;
  }

  public verifyAndReleaseDefect(
    actor: AuthenticatedPrincipal,
    defectId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsEquipmentDefectQuarantine {
    this.assertCapability(actor, 'ops.equipment.defect_verify', correlationId, defectId);
    const defect = this.repo.findDefectById(defectId);
    if (!defect) throw new AppError(404, 'OPS_DEFECT_NOT_FOUND', 'Catatan defek tidak ditemukan.');
    const eq = this.getEquipmentVisibleOrThrow(actor, defect.equipmentRecordId, correlationId);

    if (defect.status !== 'pending_verification') {
      throw new AppError(
        409,
        'INVALID_DEFECT_STATE',
        'Defek harus berstatus pending_verification sebelum diverifikasi independen.'
      );
    }
    if (defect.reportedByUid === actor.uid || defect.verificationSubmittedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pelapor/pengaju defek dilarang melepaskan karantina sendiri.'
      );
    }

    const parsed = verifyDefectSchema.parse(rawBody);
    const now = new Date().toISOString();
    const resolved: OpsEquipmentDefectQuarantine = {
      ...defect,
      status: 'resolved',
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedAt: now,
      verificationComment: parsed.comment,
    };

    const otherBlocking = this.repo
      .findAllDefects()
      .some(
        (d) =>
          d.defectId !== defect.defectId &&
          d.equipmentRecordId === eq.recordId &&
          d.status !== 'resolved' &&
          (d.severity === 'critical' || d.quarantineTriggered)
      );

    const nextEq: OpsEquipmentRecord = otherBlocking
      ? eq
      : {
          ...eq,
          serviceabilityStatus: parsed.restoreStatus,
          serviceabilityCode:
            parsed.restoreStatus === 'serviceable' ? 'SVC-SERV' : eq.serviceabilityCode,
          updatedAt: now,
        };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveDefect(resolved);
        this.repo.saveEquipment(nextEq);
      },
      {
        actor,
        airportCode: defect.airportCode,
        opsAction: 'ops.equipment.defect_verify',
        resourceId: defectId,
        correlationId,
        afterSnapshot: { status: 'resolved', restoredStatus: nextEq.serviceabilityStatus },
      }
    );
    return resolved;
  }

  // ==========================================================================
  // DASHBOARD (ANTI-DOUBLE-COUNTING & READINESS EXCLUSIONS) & CSV EXPORT
  // ==========================================================================

  public getDashboard(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsEquipmentAgentDashboardSummary {
    this.assertCapability(actor, 'ops.equipment.read', correlationId, 'dashboard');
    const equipment = this.listEquipment(actor, {}, correlationId);
    const batches = this.listAgentBatches(actor, correlationId);
    const movements = this.listAgentMovements(actor, undefined, correlationId);
    const defects = this.listDefects(actor, undefined, correlationId);
    const refs = this.getReadOnlyRefsInternal(actor, correlationId);

    const eqStatusCounts: Record<OpsEquipmentServiceability, number> = {
      serviceable: 0,
      limited: 0,
      unserviceable: 0,
      quarantined: 0,
    };
    let readyEquipmentCount = 0;
    let excludedUnserviceableEquipmentCount = 0;
    let overduePpeScbaCount = 0;

    for (const eq of equipment) {
      eqStatusCounts[eq.serviceabilityStatus] += 1;
      const isOverdue = isEquipmentDueOverdue(eq, this.referenceDate);
      if (eq.isPpeOrScba && isOverdue) overduePpeScbaCount += 1;
      if (isEquipmentReadyForDeployment(eq, this.referenceDate)) readyEquipmentCount += 1;
      else excludedUnserviceableEquipmentCount += 1;
    }

    const categories: Array<{ category: OpsAgentCategory; unit: 'liter' | 'kilogram' }> = [
      { category: 'water', unit: 'liter' },
      { category: 'principal_foam', unit: 'liter' },
      { category: 'complementary', unit: 'kilogram' },
    ];

    let readyAgentBatchCount = 0;
    let expiringAgentBatchCount = 0;
    let excludedExpiredAgentBatchCount = 0;
    let doubleCountingPreventedCount = 0;

    const reserveInventoryByCategory: OpsReserveAgentBucketRow[] = categories.map(
      ({ category, unit }) => {
        const subset = batches.filter((b) => b.agentCategory === category);
        let activeBatchCount = 0;
        let expiringBatchCount = 0;
        let excludedExpiredOrQuarantinedBatchCount = 0;
        let excludedVehicleMirrorBatchCount = 0;
        let readyBulkSyntheticQuantity = 0;

        for (const b of subset) {
          if (b.stockLocationClass === 'on_vehicle_mirror_readonly') {
            excludedVehicleMirrorBatchCount += 1;
            doubleCountingPreventedCount += 1;
            continue;
          }
          if (
            isAgentBatchExpiredByDate(b, this.referenceDate) ||
            b.batchStatus === 'quarantined' ||
            b.qualityTestStatus === 'failed'
          ) {
            excludedExpiredOrQuarantinedBatchCount += 1;
            excludedExpiredAgentBatchCount += 1;
            continue;
          }
          if (isAgentBatchCountedInReserveReadiness(b, this.referenceDate)) {
            readyBulkSyntheticQuantity += b.quantityOnHand;
            readyAgentBatchCount += 1;
            if (b.batchStatus === 'expiring') {
              expiringBatchCount += 1;
              expiringAgentBatchCount += 1;
            } else {
              activeBatchCount += 1;
            }
          }
        }

        return {
          agentCategory: category,
          unitOfMeasure: unit,
          activeBatchCount,
          expiringBatchCount,
          excludedExpiredOrQuarantinedBatchCount,
          excludedVehicleMirrorBatchCount,
          readyBulkSyntheticQuantity,
          minimumReserveTarget: null,
          baselineStatus: 'PENDING_REGULATORY_BASELINE',
        };
      }
    );

    return {
      banner: OPS_EQUIPMENT_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_EQUIPMENT_CATEGORY_DISCLAIMER,
      doubleCountingPolicyNote: OPS_DOUBLE_COUNTING_POLICY_NOTE,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE',
      isActualCompliance: false,
      totalEquipment: equipment.length,
      approvedEquipment: equipment.filter((e) => e.approvalStatus === 'approved').length,
      readyEquipmentCount,
      excludedUnserviceableEquipmentCount,
      overduePpeScbaCount,
      equipmentStatusCounts: eqStatusCounts,
      ppeScbaCount: equipment.filter((e) => e.isPpeOrScba).length,
      openDefectsCount: defects.filter((d) => d.status !== 'resolved').length,
      quarantinedItemsCount: eqStatusCounts.quarantined,
      pendingVerificationDefectsCount: defects.filter((d) => d.status === 'pending_verification')
        .length,
      totalAgentBatches: batches.length,
      readyAgentBatchCount,
      expiringAgentBatchCount,
      excludedExpiredAgentBatchCount,
      doubleCountingPreventedCount,
      pendingAdjustmentApprovalsCount: movements.filter(
        (m) => m.movementType === 'adjustment' && m.approvalStatus === 'pending_approval'
      ).length,
      reserveInventoryByCategory,
      vehicleCapacityBucketReadOnly: {
        source: 'CR_OPS_001_INC03_READONLY',
        totalVehiclesVisible: refs.fleetVehicles.length,
        capacityPendingSourceCount: refs.fleetVehicles.filter(
          (v) => v.capacities.capacityStatus === 'PENDING_INTERNAL_CGK_SOURCE'
        ).length,
        summedIntoReserveInventory: false,
      },
      readOnlyRefs: {
        stationsCount: refs.stations.length,
        equipmentClassesCount: refs.equipmentClasses.length,
        agentTypesCount: refs.agentTypes.length,
        serviceabilityCodesCount: refs.serviceabilityCodes.length,
        personnelProfilesCount: refs.personnelProfiles.length,
        fleetVehiclesCount: refs.fleetVehicles.length,
      },
      passivePorts: OPS_EQUIPMENT_PASSIVE_PORTS,
    };
  }

  public exportCsv(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): string {
    this.assertCapability(actor, 'ops.equipment.export', correlationId, 'export_csv');
    const equipment = this.listEquipment(actor, {}, correlationId);
    const batches = this.listAgentBatches(actor, correlationId);

    const headers = [
      'recordKind',
      'code',
      'labelOrZone',
      'stationCode',
      'locationClass',
      'status',
      'readyForReadiness',
      'quantityOrNull',
      'unit',
      'dueOrExpiryDate',
      'confidentialityLevel',
      'dataOrigin',
      'isOfficialCgkData',
    ];
    const lines = [headers.join(',')];
    for (const eq of equipment) {
      lines.push(
        [
          'equipment',
          eq.assetTag,
          eq.itemName,
          eq.stationCode,
          eq.locationType,
          eq.serviceabilityStatus,
          String(isEquipmentReadyForDeployment(eq, this.referenceDate)),
          '',
          '',
          eq.hydrostaticTestDueDate ?? eq.calibrationDueDate ?? eq.inspectionDueDate ?? '',
          eq.confidentialityLevel,
          eq.dataOrigin,
          String(eq.isOfficialCgkData),
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    for (const b of batches) {
      lines.push(
        [
          'agent_batch',
          b.batchCode,
          b.storageZone,
          b.stationCode,
          b.stockLocationClass,
          b.batchStatus,
          String(isAgentBatchCountedInReserveReadiness(b, this.referenceDate)),
          String(b.quantityOnHand),
          b.unitOfMeasure,
          b.expiryDate ?? '',
          b.confidentialityLevel,
          b.dataOrigin,
          String(b.isOfficialCgkData),
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    return lines.join('\n');
  }

  /**
   * Read-only adapter compatible with frozen Inc. 03 `Inc04EquipmentAttachmentPort`.
   */
  public listAttachedEquipmentRefsForVehicle(
    actor: AuthenticatedPrincipal,
    vehicleRecordId: string,
    correlationId: string
  ): string[] {
    return this.listEquipment(actor, {}, correlationId)
      .filter((e) => e.locationType === 'vehicle_mounted' && e.vehicleRecordId === vehicleRecordId)
      .map((e) => e.assetTag);
  }
}

export function createInc04AttachmentPortAdapter(
  service: OpsEquipmentAgentService,
  actor: AuthenticatedPrincipal,
  correlationId = 'inc04-port'
): Inc04EquipmentAttachmentPort {
  return {
    portName: 'INC04_EQUIPMENT_ATTACHMENT',
    status: 'CONTRACT_ONLY_NOT_IMPLEMENTED',
    async listAttachedEquipmentRefs(vehicleRecordId: string) {
      return service.listAttachedEquipmentRefsForVehicle(actor, vehicleRecordId, correlationId);
    },
  };
}
