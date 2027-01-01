/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Isolated Inspection & Maintenance Management Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration with Inc. 01–04 (OpsMasterDataService, OpsPersonnelService,
 *   OpsFleetService, OpsEquipmentAgentService).
 * - ZERO duplication of Inc. 03/04 defect registers (federated read-only projection).
 * - Single consistent asset status view reconciled across Inc. 03/04 + Inc. 05 state.
 * - Independent Return-to-Service (RTS) verification strictly enforced:
 *   NEVER returns an asset to SERVICEABLE without independent SoD approval & zero open blockers.
 * - Zero invented maintenance intervals or official checklists (officialIntervalDays: null).
 * - Layered RBAC (hasOpsMaintenanceCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Immutable approved schedules + versioning + non-destructive rollback + SHA-256 tamper check.
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure.
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_DEFECT_FEDERATION_NOTE,
  OPS_MAINTENANCE_CATEGORY_DISCLAIMER,
  OPS_MAINTENANCE_EXCLUDED_EXISTING_MODULES,
  OPS_MAINTENANCE_PASSIVE_PORTS,
  OPS_MAINTENANCE_SCHEMA_VERSION,
  OPS_MAINTENANCE_SYNTHETIC_BANNER,
  OPS_SCHEDULE_STATUS_TRANSITIONS,
  OPS_WORK_ORDER_TRANSITIONS,
  canTransitionScheduleStatus,
  canTransitionWorkOrderStatus,
  hasOpsMaintenanceCapability,
  isImmutableScheduleStatus,
  isRestrictedMaintenanceConfidentiality,
  type OpsAssetKind,
  type OpsDowntimeLog,
  type OpsFunctionalTestRecord,
  type OpsInspectionRecord,
  type OpsMaintenanceCapability,
  type OpsMaintenanceDashboardSummary,
  type OpsMaintenanceScheduleRecord,
  type OpsRtsVerificationRecord,
  type OpsUnifiedAssetReadinessState,
  type OpsWorkOrderRecord,
  type UnifiedAssetStatusRow,
  type UnifiedDefectViewItem,
} from '../../../shared/opsMaintenance.ts';
import type { OpsMasterApprovalStatus } from '../../../shared/opsMasterData.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import type { OpsPersonnelService } from './opsPersonnelService.ts';
import type { OpsFleetService } from './opsFleetService.ts';
import type { OpsEquipmentAgentService } from './opsEquipmentAgentService.ts';
import {
  InMemoryOpsMaintenanceRepository,
  type OpsMaintenanceRepository,
} from './opsMaintenanceRepository.ts';
import {
  OPS_MAINTENANCE_SEED_REFERENCE_DATE,
  buildSyntheticDowntimeSeed,
  buildSyntheticFunctionalTestSeed,
  buildSyntheticInspectionSeed,
  buildSyntheticRtsSeed,
  buildSyntheticScheduleSeed,
  buildSyntheticWorkOrderSeed,
} from './opsMaintenanceSeed.ts';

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

const createScheduleSchema = z
  .object({
    scheduleCode: codeSchema,
    title: safeText(3, 180),
    assetKind: z.enum(['vehicle', 'equipment']),
    assetRecordId: z.string().trim().min(3).max(80),
    maintenanceKind: z.enum(['preventive', 'corrective']).default('preventive'),
    nextDueDatePlaceholder: isoDateOptionalSchema,
    checklistPlaceholderNote: safeText(3, 400).default('PENDING_INTERNAL_CGK_SOURCE'),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    officialIntervalDays: z.null().optional(),
  })
  .strict();

const updateScheduleDraftSchema = z
  .object({
    title: safeText(3, 180).optional(),
    nextDueDatePlaceholder: isoDateOptionalSchema,
    checklistPlaceholderNote: safeText(3, 400).optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    officialIntervalDays: z.null().optional(),
  })
  .strict();

const recordInspectionSchema = z
  .object({
    inspectionType: z.enum(['daily', 'periodic']),
    assetKind: z.enum(['vehicle', 'equipment']),
    assetRecordId: z.string().trim().min(3).max(80),
    inspectedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    checklistItems: z
      .array(
        z
          .object({
            itemCode: codeSchema,
            label: safeText(2, 160),
            result: z.enum(['ok', 'finding', 'not_applicable']),
            note: safeText(0, 300).default(''),
          })
          .strict()
      )
      .min(1)
      .max(25),
    outcome: z.enum(['pass', 'pass_with_note', 'fail_blocks_service']),
    inspectorPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    note: safeText(3, 500),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const createWorkOrderSchema = z
  .object({
    workOrderCode: codeSchema,
    maintenanceKind: z.enum(['preventive', 'corrective']),
    priority: z.enum(['low', 'medium', 'high', 'critical']),
    assetKind: z.enum(['vehicle', 'equipment']),
    assetRecordId: z.string().trim().min(3).max(80),
    sourceDefectModule: z.enum(['INC03_FLEET', 'INC04_EQUIPMENT']).nullable().optional(),
    sourceDefectId: z.string().trim().min(3).max(80).nullable().optional(),
    scheduleRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    summary: safeText(5, 600),
    assignedTechnicianPersonnelId: z.string().trim().min(3).max(80).nullable().optional(),
    externalRefAvis: z.string().trim().min(3).max(80).nullable().optional(),
    sparePartsRefWhms: z.string().trim().min(3).max(80).nullable().optional(),
    startDowntime: z.boolean().default(true),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
  })
  .strict();

const updateWorkOrderStatusSchema = z
  .object({
    targetStatus: z.enum(['in_progress', 'awaiting_parts', 'cancelled']),
    note: safeText(3, 400).optional(),
  })
  .strict();

const submitRtsSchema = z
  .object({
    completionNote: safeText(5, 600),
    requestNote: safeText(5, 600),
  })
  .strict();

const decideRtsSchema = z
  .object({
    decision: z.enum(['approved_rts', 'rejected_keep_oos']),
    restoreTargetStatus: z.enum(['serviceable', 'limited']).default('serviceable'),
    comment: safeText(3, 600),
  })
  .strict();

const recordFunctionalTestSchema = z
  .object({
    testKind: z.enum(['functional_test', 'calibration', 'hydrostatic_placeholder']),
    assetKind: z.enum(['vehicle', 'equipment']),
    assetRecordId: z.string().trim().min(3).max(80),
    performedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    nextDueDatePlaceholder: isoDateOptionalSchema,
    outcome: z.enum(['pass', 'fail', 'conditional']),
    measurementNote: safeText(3, 400),
    standardReferenceNote: safeText(3, 400).default('PENDING_REGULATORY_BASELINE'),
    linkedWorkOrderId: z.string().trim().min(3).max(80).nullable().optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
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

interface ResolvedAssetInfo {
  assetKind: OpsAssetKind;
  assetRecordId: string;
  assetLabel: string;
  stationCode: string;
  airportCode: string;
  confidentialityLevel: OpsMaintenanceScheduleRecord['confidentialityLevel'];
  sourceStatus: string;
}

export class OpsMaintenanceService {
  private readonly repo: OpsMaintenanceRepository;
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly fleet: OpsFleetService;
  private readonly equipmentAgent: OpsEquipmentAgentService;
  private readonly referenceDate: string;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    fleet: OpsFleetService,
    equipmentAgent: OpsEquipmentAgentService,
    options: {
      repository?: OpsMaintenanceRepository;
      seedSynthetic?: boolean;
      referenceDate?: string;
    } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.personnel = personnel;
    this.fleet = fleet;
    this.equipmentAgent = equipmentAgent;
    this.repo = options.repository ?? new InMemoryOpsMaintenanceRepository();
    this.referenceDate = options.referenceDate ?? OPS_MAINTENANCE_SEED_REFERENCE_DATE;

    if (options.seedSynthetic !== false) {
      for (const s of buildSyntheticScheduleSeed()) {
        this.repo.saveSchedule({ ...s, snapshotSha256: this.computeScheduleHash(s) });
      }
      for (const i of buildSyntheticInspectionSeed()) this.repo.saveInspection(i);
      for (const w of buildSyntheticWorkOrderSeed()) this.repo.saveWorkOrder(w);
      for (const f of buildSyntheticFunctionalTestSeed()) this.repo.saveFunctionalTest(f);
      for (const d of buildSyntheticDowntimeSeed()) this.repo.saveDowntime(d);
      for (const r of buildSyntheticRtsSeed()) this.repo.saveRts(r);
    }
  }

  public computeScheduleHash(rec: OpsMaintenanceScheduleRecord): string {
    const { snapshotSha256: _h, updatedAt: _u, isLatestVersion: _l, ...stable } = rec;
    return canonicalSha256(stable);
  }

  public getMeta() {
    return {
      banner: OPS_MAINTENANCE_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_MAINTENANCE_CATEGORY_DISCLAIMER,
      defectFederationNote: OPS_DEFECT_FEDERATION_NOTE,
      schemaVersion: OPS_MAINTENANCE_SCHEMA_VERSION,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE' as const,
      defectRegisterDuplicated: false as const,
      excludedExistingModules: OPS_MAINTENANCE_EXCLUDED_EXISTING_MODULES,
      scheduleTransitions: OPS_SCHEDULE_STATUS_TRANSITIONS,
      workOrderTransitions: OPS_WORK_ORDER_TRANSITIONS,
      passivePorts: OPS_MAINTENANCE_PASSIVE_PORTS,
    };
  }

  private assertSyntheticOnly(payload: { dataOrigin?: unknown; isOfficialCgkData?: unknown }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CR-OPS-001 Increment 05 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data inspeksi dan pemeliharaan aktual CGK belum diotorisasi.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsMaintenanceCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsMaintenanceCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_maintenance',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.maintenance.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'OPS_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan inspeksi/pemeliharaan ini.`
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
        resourceType: 'ops_maintenance',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.maintenance.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: catatan pemeliharaan berada di luar cakupan bandara Anda.'
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: OpsMaintenanceScheduleRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedMaintenanceConfidentiality(level)) return true;
    return hasOpsMaintenanceCapability(actor, 'ops.maintenance.restricted_read');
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
        resourceType: 'ops_maintenance',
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

  private resolveAssetReadOnly(
    actor: AuthenticatedPrincipal,
    assetKind: OpsAssetKind,
    assetRecordId: string,
    correlationId: string
  ): ResolvedAssetInfo {
    if (assetKind === 'vehicle') {
      const v = this.fleet.getVehicleById(actor, assetRecordId, correlationId);
      return {
        assetKind: 'vehicle',
        assetRecordId: v.recordId,
        assetLabel: v.callSign,
        stationCode: v.stationCode,
        airportCode: v.airportCode,
        confidentialityLevel: v.confidentialityLevel,
        sourceStatus: v.operationalStatus,
      };
    }
    const e = this.equipmentAgent.getEquipmentById(actor, assetRecordId, correlationId);
    return {
      assetKind: 'equipment',
      assetRecordId: e.recordId,
      assetLabel: e.assetTag,
      stationCode: e.stationCode,
      airportCode: e.airportCode,
      confidentialityLevel: e.confidentialityLevel,
      sourceStatus: e.serviceabilityStatus,
    };
  }

  // ==========================================================================
  // ZERO-DUPLICATION FEDERATED DEFECT VIEW (READ-ONLY FROM INC. 03 & INC. 04)
  // ==========================================================================

  public listFederatedDefects(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): UnifiedDefectViewItem[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'federated_defects');
    const fleetDefects = this.fleet.listDefects(actor, undefined, correlationId);
    const eqDefects = this.equipmentAgent.listDefects(actor, undefined, correlationId);
    const wos = this.repo.findAllWorkOrders();

    const findLinkedWoIds = (mod: 'INC03_FLEET' | 'INC04_EQUIPMENT', defectId: string) =>
      wos
        .filter((w) => w.sourceDefectModule === mod && w.sourceDefectId === defectId)
        .map((w) => w.workOrderId);

    const unified: UnifiedDefectViewItem[] = [
      ...fleetDefects.map((d) => ({
        sourceModule: 'INC03_FLEET' as const,
        sourceDefectId: d.defectId,
        assetKind: 'vehicle' as const,
        assetRecordId: d.vehicleRecordId,
        assetLabel: d.callSign,
        severity: d.severity,
        sourceStatus: d.status,
        quarantineOrCategoryTrigger: d.triggersCategoryReview,
        summary: d.summary,
        reportedByUid: d.reportedByUid,
        reportedAt: d.reportedAt,
        linkedWorkOrderIds: findLinkedWoIds('INC03_FLEET', d.defectId),
      })),
      ...eqDefects.map((d) => ({
        sourceModule: 'INC04_EQUIPMENT' as const,
        sourceDefectId: d.defectId,
        assetKind: 'equipment' as const,
        assetRecordId: d.equipmentRecordId,
        assetLabel: d.assetTag,
        severity: d.severity,
        sourceStatus: d.status,
        quarantineOrCategoryTrigger: d.quarantineTriggered,
        summary: d.summary,
        reportedByUid: d.reportedByUid,
        reportedAt: d.reportedAt,
        linkedWorkOrderIds: findLinkedWoIds('INC04_EQUIPMENT', d.defectId),
      })),
    ];

    return unified.sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  }

  // ==========================================================================
  // SINGLE CONSISTENT ASSET STATUS RECONCILIATION (READ-ONLY)
  // ==========================================================================

  public getUnifiedAssetStatuses(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): UnifiedAssetStatusRow[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'unified_assets');
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);
    const defects = this.listFederatedDefects(actor, correlationId);
    const wos = this.repo.findAllWorkOrders();
    const rtsList = this.repo.findAllRts();
    const tests = this.repo.findAllFunctionalTests();
    const downtimes = this.repo.findAllDowntimes();
    const inspections = this.repo.findAllInspections();

    const buildRow = (info: ResolvedAssetInfo): UnifiedAssetStatusRow => {
      const openBlockingDefects = defects.filter(
        (d) =>
          d.assetKind === info.assetKind &&
          d.assetRecordId === info.assetRecordId &&
          d.sourceStatus !== 'resolved' &&
          (d.severity === 'critical' || d.quarantineOrCategoryTrigger)
      );
      const assetWos = wos.filter(
        (w) =>
          w.assetKind === info.assetKind &&
          w.assetRecordId === info.assetRecordId &&
          w.status !== 'closed_rts_approved' &&
          w.status !== 'cancelled'
      );
      const pendingRts = rtsList.filter(
        (r) =>
          r.assetKind === info.assetKind &&
          r.assetRecordId === info.assetRecordId &&
          r.decision === 'pending_independent_review'
      );
      const approvedRts = rtsList.some(
        (r) =>
          r.assetKind === info.assetKind &&
          r.assetRecordId === info.assetRecordId &&
          r.decision === 'approved_rts'
      );
      const failedTests = tests.filter(
        (t) =>
          t.assetKind === info.assetKind &&
          t.assetRecordId === info.assetRecordId &&
          t.outcome === 'fail'
      );
      const latestInspFailed = inspections
        .filter((i) => i.assetKind === info.assetKind && i.assetRecordId === info.assetRecordId)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]?.outcome === 'fail_blocks_service';

      const totalDowntimeHours = downtimes
        .filter((d) => d.assetKind === info.assetKind && d.assetRecordId === info.assetRecordId)
        .reduce((acc, d) => acc + (d.durationHours ?? 0), 0);

      let unifiedState: OpsUnifiedAssetReadinessState;
      if (
        info.sourceStatus === 'quarantined' ||
        openBlockingDefects.some((d) => d.quarantineOrCategoryTrigger && d.sourceModule === 'INC04_EQUIPMENT')
      ) {
        unifiedState = 'quarantined_blocked';
      } else if (
        pendingRts.length > 0 ||
        assetWos.some((w) => w.status === 'pending_rts_verification')
      ) {
        unifiedState = 'held_pending_rts';
      } else if (
        assetWos.some((w) => w.maintenanceKind === 'corrective') ||
        failedTests.length > 0 ||
        latestInspFailed
      ) {
        unifiedState = 'in_maintenance_oos';
      } else if (
        info.sourceStatus === 'unserviceable' ||
        info.sourceStatus === 'out_of_service' ||
        openBlockingDefects.length > 0
      ) {
        unifiedState = 'unserviceable';
      } else if (info.sourceStatus === 'limited') {
        unifiedState = 'limited';
      } else {
        unifiedState = 'serviceable';
      }

      return {
        assetKind: info.assetKind,
        assetRecordId: info.assetRecordId,
        assetLabel: info.assetLabel,
        stationCode: info.stationCode,
        confidentialityLevel: info.confidentialityLevel,
        sourceStatus: info.sourceStatus,
        unifiedState,
        readyForOperationalDeployment: unifiedState === 'serviceable' || unifiedState === 'limited',
        openBlockingDefectsCount: openBlockingDefects.length,
        activeWorkOrdersCount: assetWos.length,
        failedFunctionalTestsCount: failedTests.length,
        pendingRtsCount: pendingRts.length,
        rtsApprovedOverride: approvedRts,
        totalDowntimeHours,
      };
    };

    const rows: UnifiedAssetStatusRow[] = [
      ...vehicles.map((v) =>
        buildRow({
          assetKind: 'vehicle',
          assetRecordId: v.recordId,
          assetLabel: v.callSign,
          stationCode: v.stationCode,
          airportCode: v.airportCode,
          confidentialityLevel: v.confidentialityLevel,
          sourceStatus: v.operationalStatus,
        })
      ),
      ...equipment.map((e) =>
        buildRow({
          assetKind: 'equipment',
          assetRecordId: e.recordId,
          assetLabel: e.assetTag,
          stationCode: e.stationCode,
          airportCode: e.airportCode,
          confidentialityLevel: e.confidentialityLevel,
          sourceStatus: e.serviceabilityStatus,
        })
      ),
    ];

    return rows.sort((a, b) => a.assetLabel.localeCompare(b.assetLabel));
  }

  // ==========================================================================
  // MAINTENANCE SCHEDULES (VERSIONING, IMMUTABILITY, SOD, ROLLBACK, SHA-256)
  // ==========================================================================

  private getScheduleVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    const rec = this.repo.findScheduleById(recordId);
    if (!rec) throw new AppError(404, 'OPS_SCHEDULE_NOT_FOUND', 'Jadwal pemeliharaan tidak ditemukan.');
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: jadwal berklasifikasi terbatas.'
      );
    }
    return rec;
  }

  public listSchedules(
    actor: AuthenticatedPrincipal,
    options: { includeHistorical?: boolean } = {},
    correlationId: string
  ): OpsMaintenanceScheduleRecord[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_schedules');
    return this.repo
      .findAllSchedules()
      .filter((s) => (options.includeHistorical ? true : s.isLatestVersion))
      .filter((s) => actor.airportScope.includes(s.airportCode))
      .filter((s) => this.canViewConfidentiality(actor, s.confidentialityLevel))
      .sort((a, b) =>
        a.scheduleCode !== b.scheduleCode ? a.scheduleCode.localeCompare(b.scheduleCode) : b.version - a.version
      );
  }

  public verifyScheduleIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, recordId);
    const rec = this.getScheduleVisibleOrThrow(actor, recordId, correlationId);
    const computed = this.computeScheduleHash(rec);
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

  public createSchedule(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_manage', correlationId, 'create_schedule');
    this.assertSyntheticOnly(rawBody);
    const parsed = createScheduleSchema.parse(rawBody);
    const asset = this.resolveAssetReadOnly(actor, parsed.assetKind, parsed.assetRecordId, correlationId);

    const scheduleCode = parsed.scheduleCode.toUpperCase();
    if (this.repo.findScheduleByCode(asset.airportCode, scheduleCode)) {
      throw new AppError(409, 'DUPLICATE_SCHEDULE_CODE', `Kode jadwal '${scheduleCode}' sudah ada.`);
    }

    const now = new Date().toISOString();
    const recordId = makeId('sch');
    const draftBase: OpsMaintenanceScheduleRecord = {
      recordId,
      versionGroupId: makeId('grp'),
      schemaVersion: OPS_MAINTENANCE_SCHEMA_VERSION,
      airportCode: asset.airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      sourceReferenceNote: 'Jadwal pemeliharaan sintetis — tanpa interval resmi.',
      syntheticBanner: OPS_MAINTENANCE_SYNTHETIC_BANNER,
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
      scheduleCode,
      title: parsed.title,
      assetKind: asset.assetKind,
      assetRecordId: asset.assetRecordId,
      assetLabel: asset.assetLabel,
      stationCode: asset.stationCode,
      maintenanceKind: parsed.maintenanceKind,
      nextDueDatePlaceholder: parsed.nextDueDatePlaceholder ?? null,
      officialIntervalDays: null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistPlaceholderNote: parsed.checklistPlaceholderNote,
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
    };
    const stamped: OpsMaintenanceScheduleRecord = {
      ...draftBase,
      snapshotSha256: this.computeScheduleHash(draftBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveSchedule(stamped), {
      actor,
      airportCode: asset.airportCode,
      opsAction: 'ops.maintenance.schedule_create',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { scheduleCode, assetLabel: asset.assetLabel },
    });
    return stamped;
  }

  public updateScheduleDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawPatch: Record<string, unknown>,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_manage', correlationId, recordId);
    const current = this.getScheduleVisibleOrThrow(actor, recordId, correlationId);
    this.assertSyntheticOnly(rawPatch);
    if (isImmutableScheduleStatus(current.approvalStatus)) {
      throw new AppError(409, 'RECORD_IMMUTABLE', 'Jadwal disetujui/diarsipkan bersifat immutable.');
    }
    if (current.approvalStatus !== 'draft') {
      throw new AppError(409, 'INVALID_LIFECYCLE_STATE', 'Hanya draf jadwal yang dapat disunting.');
    }
    const patch = updateScheduleDraftSchema.parse(rawPatch);
    const updatedBase: OpsMaintenanceScheduleRecord = {
      ...current,
      title: patch.title ?? current.title,
      nextDueDatePlaceholder:
        patch.nextDueDatePlaceholder !== undefined
          ? patch.nextDueDatePlaceholder
          : current.nextDueDatePlaceholder,
      checklistPlaceholderNote: patch.checklistPlaceholderNote ?? current.checklistPlaceholderNote,
      confidentialityLevel: patch.confidentialityLevel ?? current.confidentialityLevel,
      updatedAt: new Date().toISOString(),
    };
    const updated: OpsMaintenanceScheduleRecord = {
      ...updatedBase,
      snapshotSha256: this.computeScheduleHash(updatedBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveSchedule(updated), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.maintenance.schedule_update',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { title: updated.title },
    });
    return updated;
  }

  public submitScheduleForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_submit', correlationId, recordId);
    const current = this.getScheduleVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionScheduleStatus(current.approvalStatus, 'in_review')) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', 'Transisi status jadwal tidak diizinkan.');
    }
    const now = new Date().toISOString();
    const nextBase: OpsMaintenanceScheduleRecord = {
      ...current,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    const next: OpsMaintenanceScheduleRecord = {
      ...nextBase,
      snapshotSha256: this.computeScheduleHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveSchedule(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: 'ops.maintenance.schedule_submit',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { approvalStatus: 'in_review' },
    });
    return next;
  }

  public decideScheduleReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: { decision: 'approved' | 'rejected'; comment: string },
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_approve', correlationId, recordId);
    const current = this.getScheduleVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionScheduleStatus(current.approvalStatus, input.decision)) {
      throw new AppError(409, 'INVALID_STATUS_TRANSITION', 'Transisi persetujuan jadwal tidak valid.');
    }
    if (current.createdByUid === actor.uid || current.submittedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pembuat/pengaju jadwal dilarang menyetujui atau menolak jadwal sendiri.'
      );
    }
    const now = new Date().toISOString();
    const nextBase: OpsMaintenanceScheduleRecord = {
      ...current,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: input.comment.trim(),
      updatedAt: now,
    };
    const next: OpsMaintenanceScheduleRecord = {
      ...nextBase,
      snapshotSha256: this.computeScheduleHash(nextBase),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveSchedule(next), {
      actor,
      airportCode: current.airportCode,
      opsAction: input.decision === 'approved' ? 'ops.maintenance.schedule_approve' : 'ops.maintenance.schedule_reject',
      resourceId: recordId,
      correlationId,
      afterSnapshot: { approvalStatus: next.approvalStatus },
    });
    return next;
  }

  public createScheduleRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_revise', correlationId, recordId);
    const current = this.getScheduleVisibleOrThrow(actor, recordId, correlationId);
    if (current.approvalStatus !== 'approved') {
      throw new AppError(409, 'REVISION_REQUIRES_APPROVED', 'Revisi hanya dari jadwal Disetujui.');
    }
    const group = this.repo.findScheduleVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('sch');
    const revBase: OpsMaintenanceScheduleRecord = {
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
    const revised: OpsMaintenanceScheduleRecord = {
      ...revBase,
      snapshotSha256: this.computeScheduleHash(revBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) this.repo.saveSchedule({ ...latest, isLatestVersion: false });
        this.repo.saveSchedule(revised);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.maintenance.schedule_revise',
        resourceId: newId,
        correlationId,
        afterSnapshot: { version: revised.version },
      }
    );
    return revised;
  }

  public rollbackScheduleToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsMaintenanceScheduleRecord {
    this.assertCapability(actor, 'ops.maintenance.schedule_rollback', correlationId, currentRecordId);
    const current = this.getScheduleVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getScheduleVisibleOrThrow(actor, targetVersionId, correlationId);
    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(400, 'ROLLBACK_GROUP_MISMATCH', 'Rollback harus pada grup jadwal yang sama.');
    }
    if (current.recordId === target.recordId) {
      throw new AppError(400, 'ROLLBACK_SAME_VERSION', 'Tidak dapat rollback ke versi yang sama.');
    }
    const group = this.repo.findScheduleVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const payloadFromTarget: Partial<OpsMaintenanceScheduleRecord> = {};
    for (const [k, v] of Object.entries(target)) {
      if (!ENVELOPE_KEYS.has(k)) {
        (payloadFromTarget as Record<string, unknown>)[k] = v;
      }
    }
    const now = new Date().toISOString();
    const newId = makeId('sch');
    const restoredBase: OpsMaintenanceScheduleRecord = {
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
    const restored: OpsMaintenanceScheduleRecord = {
      ...restoredBase,
      snapshotSha256: this.computeScheduleHash(restoredBase),
    };
    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) this.repo.saveSchedule({ ...latest, isLatestVersion: false });
        this.repo.saveSchedule(restored);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.maintenance.schedule_rollback',
        resourceId: newId,
        correlationId,
        afterSnapshot: { version: restored.version, restoredFromVersionId: target.recordId },
      }
    );
    return restored;
  }

  // ==========================================================================
  // INSPECTIONS & FUNCTIONAL TESTS
  // ==========================================================================

  public listInspections(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsInspectionRecord[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_inspections');
    return this.repo
      .findAllInspections()
      .filter((i) => actor.airportScope.includes(i.airportCode))
      .filter((i) => this.canViewConfidentiality(actor, i.confidentialityLevel))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  public recordInspection(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsInspectionRecord {
    this.assertCapability(actor, 'ops.maintenance.inspect', correlationId, 'record_inspection');
    this.assertSyntheticOnly(rawBody);
    const parsed = recordInspectionSchema.parse(rawBody);
    const asset = this.resolveAssetReadOnly(actor, parsed.assetKind, parsed.assetRecordId, correlationId);

    const record: OpsInspectionRecord = {
      inspectionId: makeId('ins'),
      airportCode: asset.airportCode,
      confidentialityLevel: asset.confidentialityLevel,
      inspectionType: parsed.inspectionType,
      assetKind: asset.assetKind,
      assetRecordId: asset.assetRecordId,
      assetLabel: asset.assetLabel,
      stationCode: asset.stationCode,
      inspectedDate: parsed.inspectedDate,
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistItems: parsed.checklistItems,
      outcome: parsed.outcome,
      inspectorPersonnelId: parsed.inspectorPersonnelId ?? null,
      inspectorUid: actor.uid,
      inspectorName: actor.displayName,
      linkedWorkOrderId: null,
      note: parsed.note,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      recordedAt: new Date().toISOString(),
    };

    this.commitWithMandatoryAudit(() => this.repo.saveInspection(record), {
      actor,
      airportCode: asset.airportCode,
      opsAction: 'ops.maintenance.inspect',
      resourceId: record.inspectionId,
      correlationId,
      afterSnapshot: { assetLabel: asset.assetLabel, outcome: record.outcome },
    });
    return record;
  }

  public listFunctionalTests(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsFunctionalTestRecord[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_functional_tests');
    return this.repo
      .findAllFunctionalTests()
      .filter((t) => actor.airportScope.includes(t.airportCode))
      .filter((t) => this.canViewConfidentiality(actor, t.confidentialityLevel))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  public recordFunctionalTest(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsFunctionalTestRecord {
    this.assertCapability(actor, 'ops.maintenance.functional_test', correlationId, 'record_test');
    this.assertSyntheticOnly(rawBody);
    const parsed = recordFunctionalTestSchema.parse(rawBody);
    const asset = this.resolveAssetReadOnly(actor, parsed.assetKind, parsed.assetRecordId, correlationId);

    const record: OpsFunctionalTestRecord = {
      testId: makeId('ft'),
      airportCode: asset.airportCode,
      confidentialityLevel: asset.confidentialityLevel,
      testKind: parsed.testKind,
      assetKind: asset.assetKind,
      assetRecordId: asset.assetRecordId,
      assetLabel: asset.assetLabel,
      stationCode: asset.stationCode,
      performedDate: parsed.performedDate,
      nextDueDatePlaceholder: parsed.nextDueDatePlaceholder ?? null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      outcome: parsed.outcome,
      measurementNote: parsed.measurementNote,
      standardReferenceNote: parsed.standardReferenceNote,
      performedByUid: actor.uid,
      performedByName: actor.displayName,
      linkedWorkOrderId: parsed.linkedWorkOrderId ?? null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      recordedAt: new Date().toISOString(),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveFunctionalTest(record), {
      actor,
      airportCode: asset.airportCode,
      opsAction: 'ops.maintenance.functional_test',
      resourceId: record.testId,
      correlationId,
      afterSnapshot: { assetLabel: asset.assetLabel, outcome: record.outcome },
    });
    return record;
  }

  // ==========================================================================
  // WORK ORDERS, DOWNTIME & INDEPENDENT RETURN-TO-SERVICE (RTS) VERIFICATION
  // ==========================================================================

  public listWorkOrders(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsWorkOrderRecord[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_work_orders');
    return this.repo
      .findAllWorkOrders()
      .filter((w) => actor.airportScope.includes(w.airportCode))
      .filter((w) => this.canViewConfidentiality(actor, w.confidentialityLevel))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public listDowntimes(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsDowntimeLog[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_downtimes');
    return this.repo
      .findAllDowntimes()
      .filter((d) => actor.airportScope.includes(d.airportCode))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  public listRtsVerifications(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsRtsVerificationRecord[] {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'list_rts');
    return this.repo
      .findAllRts()
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  }

  public createWorkOrder(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsWorkOrderRecord {
    this.assertCapability(actor, 'ops.maintenance.work_order_manage', correlationId, 'create_wo');
    this.assertSyntheticOnly(rawBody);
    const parsed = createWorkOrderSchema.parse(rawBody);
    const asset = this.resolveAssetReadOnly(actor, parsed.assetKind, parsed.assetRecordId, correlationId);

    // Optional link to canonical Inc. 03 or Inc. 04 defect (zero duplication!)
    let sourceDefectReporterUid: string | null = null;
    if (parsed.sourceDefectId) {
      if (!parsed.sourceDefectModule) {
        throw new AppError(400, 'DEFECT_MODULE_REQUIRED', 'Tentukan sourceDefectModule untuk menautkan defek.');
      }
      const fed = this.listFederatedDefects(actor, correlationId).find(
        (d) =>
          d.sourceModule === parsed.sourceDefectModule &&
          d.sourceDefectId === parsed.sourceDefectId
      );
      if (!fed) {
        throw new AppError(
          404,
          'CANONICAL_DEFECT_NOT_FOUND',
          'Defek kanonis Inc. 03/04 tidak ditemukan atau di luar akses Anda.'
        );
      }
      sourceDefectReporterUid = fed.reportedByUid;
    }

    const now = new Date().toISOString();
    const workOrderId = makeId('wo');
    const downtimeId = parsed.startDowntime ? makeId('dwt') : null;
    const wo: OpsWorkOrderRecord = {
      workOrderId,
      workOrderCode: parsed.workOrderCode.toUpperCase(),
      airportCode: asset.airportCode,
      confidentialityLevel: asset.confidentialityLevel,
      maintenanceKind: parsed.maintenanceKind,
      priority: parsed.priority,
      status: 'open',
      assetKind: asset.assetKind,
      assetRecordId: asset.assetRecordId,
      assetLabel: asset.assetLabel,
      stationCode: asset.stationCode,
      sourceDefectModule: parsed.sourceDefectModule ?? null,
      sourceDefectId: parsed.sourceDefectId ?? null,
      sourceDefectReporterUid,
      scheduleRecordId: parsed.scheduleRecordId ?? null,
      summary: parsed.summary,
      assignedTechnicianPersonnelId: parsed.assignedTechnicianPersonnelId ?? null,
      externalRefAvis: parsed.externalRefAvis ?? null,
      sparePartsRefWhms: parsed.sparePartsRefWhms ?? null,
      downtimeLogId: downtimeId,
      rtsVerificationId: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
      completedByUid: null,
      completedByName: null,
      completedAt: null,
      completionNote: '',
      updatedAt: now,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const downtime: OpsDowntimeLog | null = downtimeId
      ? {
          downtimeId,
          airportCode: asset.airportCode,
          assetKind: asset.assetKind,
          assetRecordId: asset.assetRecordId,
          assetLabel: asset.assetLabel,
          stationCode: asset.stationCode,
          workOrderId,
          reason: `Downtime Work Order ${wo.workOrderCode}: ${wo.summary}`,
          startedAt: now,
          endedAt: null,
          durationHours: 0,
          recordedByUid: actor.uid,
          dataOrigin: 'SYNTHETIC',
          isOfficialCgkData: false,
        }
      : null;

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveWorkOrder(wo);
        if (downtime) this.repo.saveDowntime(downtime);
      },
      {
        actor,
        airportCode: asset.airportCode,
        opsAction: 'ops.maintenance.wo_create',
        resourceId: workOrderId,
        correlationId,
        afterSnapshot: { workOrderCode: wo.workOrderCode, assetLabel: asset.assetLabel },
      }
    );
    return wo;
  }

  public advanceWorkOrderStatus(
    actor: AuthenticatedPrincipal,
    workOrderId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsWorkOrderRecord {
    this.assertCapability(actor, 'ops.maintenance.work_order_manage', correlationId, workOrderId);
    const wo = this.repo.findWorkOrderById(workOrderId);
    if (!wo) throw new AppError(404, 'OPS_WO_NOT_FOUND', 'Work Order tidak ditemukan.');
    this.assertAirportScope(actor, wo.airportCode, correlationId, workOrderId);
    const parsed = updateWorkOrderStatusSchema.parse(rawBody);
    if (!canTransitionWorkOrderStatus(wo.status, parsed.targetStatus)) {
      throw new AppError(
        409,
        'INVALID_WO_TRANSITION',
        `Transisi Work Order '${wo.status}' → '${parsed.targetStatus}' tidak diizinkan.`
      );
    }
    const next: OpsWorkOrderRecord = {
      ...wo,
      status: parsed.targetStatus,
      updatedAt: new Date().toISOString(),
    };
    this.commitWithMandatoryAudit(() => this.repo.saveWorkOrder(next), {
      actor,
      airportCode: wo.airportCode,
      opsAction: 'ops.maintenance.wo_status',
      resourceId: workOrderId,
      correlationId,
      afterSnapshot: { status: next.status },
    });
    return next;
  }

  /**
   * Completing physical repair NEVER restores SERVICEABLE!
   * Moves WO to `pending_rts_verification` and opens an independent RTS review record.
   */
  public submitWorkOrderForRts(
    actor: AuthenticatedPrincipal,
    workOrderId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): { workOrder: OpsWorkOrderRecord; rts: OpsRtsVerificationRecord } {
    this.assertCapability(actor, 'ops.maintenance.work_order_manage', correlationId, workOrderId);
    const wo = this.repo.findWorkOrderById(workOrderId);
    if (!wo) throw new AppError(404, 'OPS_WO_NOT_FOUND', 'Work Order tidak ditemukan.');
    this.assertAirportScope(actor, wo.airportCode, correlationId, workOrderId);
    if (!canTransitionWorkOrderStatus(wo.status, 'pending_rts_verification')) {
      throw new AppError(
        409,
        'INVALID_WO_TRANSITION',
        `Work Order berstatus '${wo.status}' harus in_progress sebelum diajukan RTS.`
      );
    }
    const parsed = submitRtsSchema.parse(rawBody);

    const openBlockers = this.listFederatedDefects(actor, correlationId).filter(
      (d) =>
        d.assetKind === wo.assetKind &&
        d.assetRecordId === wo.assetRecordId &&
        d.sourceStatus !== 'resolved' &&
        (d.severity === 'critical' || d.quarantineOrCategoryTrigger)
    );
    const failedTests = this.repo
      .findAllFunctionalTests()
      .filter(
        (t) =>
          t.assetKind === wo.assetKind &&
          t.assetRecordId === wo.assetRecordId &&
          t.outcome === 'fail'
      );

    const now = new Date().toISOString();
    const rtsId = makeId('rts');
    const rts: OpsRtsVerificationRecord = {
      rtsId,
      airportCode: wo.airportCode,
      confidentialityLevel: wo.confidentialityLevel,
      workOrderId: wo.workOrderId,
      workOrderCode: wo.workOrderCode,
      assetKind: wo.assetKind,
      assetRecordId: wo.assetRecordId,
      assetLabel: wo.assetLabel,
      stationCode: wo.stationCode,
      requestedByUid: actor.uid,
      requestedByName: actor.displayName,
      requestedAt: now,
      requestNote: parsed.requestNote,
      blockedByDefectIds: openBlockers.map((d) => d.sourceDefectId),
      blockedByFailedTestIds: failedTests.map((t) => t.testId),
      decision: 'pending_independent_review',
      restoredTargetStatus: null,
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };

    const nextWo: OpsWorkOrderRecord = {
      ...wo,
      status: 'pending_rts_verification',
      rtsVerificationId: rtsId,
      completedByUid: actor.uid,
      completedByName: actor.displayName,
      completedAt: now,
      completionNote: parsed.completionNote,
      updatedAt: now,
    };

    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveWorkOrder(nextWo);
        this.repo.saveRts(rts);
      },
      {
        actor,
        airportCode: wo.airportCode,
        opsAction: 'ops.maintenance.rts_request',
        resourceId: rtsId,
        correlationId,
        afterSnapshot: {
          workOrderStatus: 'pending_rts_verification',
          blockedByDefectCount: rts.blockedByDefectIds.length,
        },
      }
    );
    return { workOrder: nextWo, rts };
  }

  /**
   * Independent Return-to-Service (RTS) Verification.
   * Enforces strict SoD and blocks approval if open critical defects or failed tests remain!
   */
  public decideRtsVerification(
    actor: AuthenticatedPrincipal,
    rtsId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsRtsVerificationRecord {
    this.assertCapability(actor, 'ops.maintenance.rts_approve', correlationId, rtsId);
    const rts = this.repo.findRtsById(rtsId);
    if (!rts) throw new AppError(404, 'OPS_RTS_NOT_FOUND', 'Pengajuan RTS tidak ditemukan.');
    this.assertAirportScope(actor, rts.airportCode, correlationId, rtsId);
    if (!this.canViewConfidentiality(actor, rts.confidentialityLevel)) {
      throw new AppError(403, 'CONFIDENTIALITY_ACCESS_DENIED', 'Akses terbatas ke pengajuan RTS.');
    }
    if (rts.decision !== 'pending_independent_review') {
      throw new AppError(409, 'INVALID_RTS_STATE', 'Pengajuan RTS sudah diputuskan sebelumnya.');
    }
    const wo = this.repo.findWorkOrderById(rts.workOrderId);
    if (!wo) throw new AppError(404, 'OPS_WO_NOT_FOUND', 'Work Order terkait tidak ditemukan.');

    // Strict independent SoD: verifier cannot be creator, completer, requester, or defect reporter
    if (
      actor.uid === rts.requestedByUid ||
      actor.uid === wo.createdByUid ||
      actor.uid === wo.completedByUid ||
      (wo.sourceDefectReporterUid && actor.uid === wo.sourceDefectReporterUid)
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rts.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_maintenance',
        resourceId: rtsId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.maintenance.rts_sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat WO, teknisi pelaksana, pengaju RTS, atau pelapor defek dilarang menyetujui Return-to-Service sendiri.'
      );
    }

    const parsed = decideRtsSchema.parse(rawBody);
    const now = new Date().toISOString();

    if (parsed.decision === 'approved_rts') {
      const openBlockers = this.listFederatedDefects(actor, correlationId).filter(
        (d) =>
          d.assetKind === rts.assetKind &&
          d.assetRecordId === rts.assetRecordId &&
          d.sourceStatus !== 'resolved' &&
          (d.severity === 'critical' || d.quarantineOrCategoryTrigger)
      );
      const failedTests = this.repo
        .findAllFunctionalTests()
        .filter(
          (t) =>
            t.assetKind === rts.assetKind &&
            t.assetRecordId === rts.assetRecordId &&
            t.outcome === 'fail'
        );
      if (openBlockers.length > 0 || failedTests.length > 0) {
        throw new AppError(
          409,
          'RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST',
          'Return-to-Service ditolak: masih terdapat defek kritis/karantina terbuka di Inc. 03/04 atau uji fungsi gagal yang belum diselesaikan.'
        );
      }

      const approvedRts: OpsRtsVerificationRecord = {
        ...rts,
        decision: 'approved_rts',
        restoredTargetStatus: parsed.restoreTargetStatus,
        verifiedByUid: actor.uid,
        verifiedByName: actor.displayName,
        verifiedAt: now,
        verificationComment: parsed.comment,
        blockedByDefectIds: [],
        blockedByFailedTestIds: [],
      };
      const closedWo: OpsWorkOrderRecord = {
        ...wo,
        status: 'closed_rts_approved',
        updatedAt: now,
      };
      const dt = wo.downtimeLogId ? this.repo.findDowntimeById(wo.downtimeLogId) : null;
      const closedDt: OpsDowntimeLog | null =
        dt && !dt.endedAt
          ? {
              ...dt,
              endedAt: now,
              durationHours: Math.max(
                1,
                Math.round((Date.parse(now) - Date.parse(dt.startedAt)) / 3600000)
              ),
            }
          : null;

      this.commitWithMandatoryAudit(
        () => {
          this.repo.saveRts(approvedRts);
          this.repo.saveWorkOrder(closedWo);
          if (closedDt) this.repo.saveDowntime(closedDt);
        },
        {
          actor,
          airportCode: rts.airportCode,
          opsAction: 'ops.maintenance.rts_approve',
          resourceId: rtsId,
          correlationId,
          afterSnapshot: { decision: 'approved_rts', restoredTargetStatus: parsed.restoreTargetStatus },
        }
      );
      return approvedRts;
    }

    const rejectedRts: OpsRtsVerificationRecord = {
      ...rts,
      decision: 'rejected_keep_oos',
      restoredTargetStatus: null,
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedAt: now,
      verificationComment: parsed.comment,
    };
    const reopenedWo: OpsWorkOrderRecord = {
      ...wo,
      status: 'in_progress',
      rtsVerificationId: null,
      updatedAt: now,
    };
    this.commitWithMandatoryAudit(
      () => {
        this.repo.saveRts(rejectedRts);
        this.repo.saveWorkOrder(reopenedWo);
      },
      {
        actor,
        airportCode: rts.airportCode,
        opsAction: 'ops.maintenance.rts_reject',
        resourceId: rtsId,
        correlationId,
        afterSnapshot: { decision: 'rejected_keep_oos', workOrderStatus: 'in_progress' },
      }
    );
    return rejectedRts;
  }

  // ==========================================================================
  // DASHBOARD & SAFE CSV EXPORT
  // ==========================================================================

  public getDashboard(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsMaintenanceDashboardSummary {
    this.assertCapability(actor, 'ops.maintenance.read', correlationId, 'dashboard');
    const schedules = this.listSchedules(actor, {}, correlationId);
    const inspections = this.listInspections(actor, correlationId);
    const workOrders = this.listWorkOrders(actor, correlationId);
    const tests = this.listFunctionalTests(actor, correlationId);
    const downtimes = this.listDowntimes(actor, correlationId);
    const rtsList = this.listRtsVerifications(actor, correlationId);
    const defects = this.listFederatedDefects(actor, correlationId);
    const unifiedAssets = this.getUnifiedAssetStatuses(actor, correlationId);

    const stations = this.masterData.list(actor, { domain: 'station' }, correlationId);
    const personnel = this.personnel.listProfiles(actor, correlationId);
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);

    return {
      banner: OPS_MAINTENANCE_SYNTHETIC_BANNER,
      categoryDisclaimer: OPS_MAINTENANCE_CATEGORY_DISCLAIMER,
      defectFederationNote: OPS_DEFECT_FEDERATION_NOTE,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      rffCategoryEvaluationState: 'PENDING_REGULATORY_BASELINE',
      isActualCompliance: false,
      defectRegisterDuplicated: false,
      totalUnifiedAssets: unifiedAssets.length,
      assetsReadyCount: unifiedAssets.filter((a) => a.readyForOperationalDeployment).length,
      assetsHeldPendingRtsCount: unifiedAssets.filter((a) => a.unifiedState === 'held_pending_rts')
        .length,
      assetsUnavailableOrQuarantinedCount: unifiedAssets.filter(
        (a) => !a.readyForOperationalDeployment
      ).length,
      totalInspections: inspections.length,
      failedInspectionsCount: inspections.filter((i) => i.outcome === 'fail_blocks_service').length,
      totalSchedules: schedules.length,
      approvedSchedulesCount: schedules.filter((s) => s.approvalStatus === 'approved').length,
      openWorkOrdersCount: workOrders.filter(
        (w) => w.status !== 'closed_rts_approved' && w.status !== 'cancelled'
      ).length,
      pendingRtsVerificationsCount: rtsList.filter(
        (r) => r.decision === 'pending_independent_review'
      ).length,
      federatedOpenDefectsCount: defects.filter((d) => d.sourceStatus !== 'resolved').length,
      functionalTestsFailedCount: tests.filter((t) => t.outcome === 'fail').length,
      activeDowntimeCount: downtimes.filter((d) => !d.endedAt).length,
      totalDowntimeHoursRecorded: downtimes.reduce((acc, d) => acc + (d.durationHours ?? 0), 0),
      unifiedAssetStatuses: unifiedAssets,
      readOnlyRefs: {
        stationsCount: stations.length,
        personnelProfilesCount: personnel.length,
        fleetVehiclesCount: vehicles.length,
        equipmentItemsCount: equipment.length,
        inc03DefectsCount: defects.filter((d) => d.sourceModule === 'INC03_FLEET').length,
        inc04DefectsCount: defects.filter((d) => d.sourceModule === 'INC04_EQUIPMENT').length,
      },
      passivePorts: OPS_MAINTENANCE_PASSIVE_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'ops.maintenance.export', correlationId, 'export_csv');
    const unifiedAssets = this.getUnifiedAssetStatuses(actor, correlationId);
    const headers = [
      'assetKind',
      'assetLabel',
      'stationCode',
      'sourceStatus',
      'unifiedState',
      'readyForDeployment',
      'openBlockingDefects',
      'activeWorkOrders',
      'pendingRts',
      'totalDowntimeHours',
      'confidentialityLevel',
      'dataOrigin',
    ];
    const lines = [headers.join(',')];
    for (const a of unifiedAssets) {
      lines.push(
        [
          a.assetKind,
          a.assetLabel,
          a.stationCode,
          a.sourceStatus,
          a.unifiedState,
          String(a.readyForOperationalDeployment),
          String(a.openBlockingDefectsCount),
          String(a.activeWorkOrdersCount),
          String(a.pendingRtsCount),
          String(a.totalDowntimeHours),
          a.confidentialityLevel,
          'SYNTHETIC',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
