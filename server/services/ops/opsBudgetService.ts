/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Isolated Resource & Budget Planning Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration across Inc. 01–07 with source traceability.
 * - ZERO fabricated actual CGK prices, budgets, realizations, or procurement orders.
 * - HARD GUARD: Rejects actual financial transactions, procurement claims, and official CGK claims.
 * - HARD GUARD: Without verified regulatory baseline & unit price, requirement stays INDETERMINATE.
 * - Anti-double-counting fingerprint enforcement per (fiscalYear, sourceModule, sourceRecordId, class, category).
 * - Strict separation between estimate_draft, proposed, approved_rka, and realized_synthetic.
 * - Immutable approved_rka & archived plans; corrections via v+1 revision or non-destructive rollback.
 * - Layered RBAC (hasOpsBudgetCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on RKA approval & realization verification.
 * - Mandatory AuditService trail using canonical frozen AuditAction with atomic rollback.
 * - Safe CSV export (formula-injection neutralized).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_BUDGET_DISCLAIMER,
  OPS_BUDGET_EXCLUDED_EXISTING_MODULES,
  OPS_BUDGET_PASSIVE_PORTS,
  OPS_BUDGET_SCHEMA_VERSION,
  OPS_BUDGET_SYNTHETIC_BANNER,
  OPS_BUDGET_UNIT_LABEL,
  buildSourceFingerprintKey,
  canTransitionBudgetStatus,
  computePriorityScore,
  computeStageRollup,
  evaluateRequirementStatus,
  hasOpsBudgetCapability,
  isImmutableBudgetStatus,
  isRestrictedBudgetConfidentiality,
  type OpsBudgetCapability,
  type OpsBudgetClass,
  type OpsBudgetClassBreakdown,
  type OpsBudgetCategorySummary,
  type OpsBudgetDashboardSummary,
  type OpsBudgetPlanCategory,
  type OpsBudgetPlanLine,
  type OpsBudgetRealizationRecord,
  type OpsBudgetSourceModule,
} from '../../../shared/opsBudget.ts';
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
import type { OpsReportingService } from './opsReportingService.ts';
import {
  InMemoryOpsBudgetRepository,
  type OpsBudgetRepository,
} from './opsBudgetRepository.ts';
import {
  OPS_BUDGET_SEED_FISCAL_YEAR,
  budgetPlanHashPayload,
  buildSyntheticBudgetPlanSeed,
  buildSyntheticBudgetRealizationSeed,
} from './opsBudgetSeed.ts';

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

const budgetClassSchema = z.enum(['CAPEX', 'OPEX']);

const planCategorySchema = z.enum([
  'annual_resource',
  'personnel_requirement',
  'vehicle_replacement',
  'equipment_replacement',
  'extinguishing_agent',
  'maintenance_budget',
]);

const priorityTierSchema = z.enum([
  'P1_CRITICAL_SAFETY',
  'P2_COMPLIANCE_GAP',
  'P3_LIFECYCLE_REPLACEMENT',
  'P4_ROUTINE_SUPPORT',
]);

const sourceModuleSchema = z.enum([
  'INC01_COST_CENTER',
  'INC02_PERSONNEL',
  'INC03_FLEET',
  'INC04_EQUIPMENT_AGENT',
  'INC05_MAINTENANCE',
  'INC06_READINESS',
  'INC07_REPORTING',
  'NONE',
]);

const createPlanSchema = z
  .object({
    planCode: codeSchema,
    fiscalYear: z.string().trim().regex(/^\d{4}$/),
    title: safeText(5, 180),
    budgetClass: budgetClassSchema,
    planCategory: planCategorySchema,
    estimatedUnits: z.number().finite().min(0).max(1_000_000),
    priorityTier: priorityTierSchema.default('P3_LIFECYCLE_REPLACEMENT'),
    costCenterCode: codeSchema.nullable().optional(),
    stationCode: codeSchema.nullable().optional(),
    sourceModule: sourceModuleSchema.default('NONE'),
    sourceRecordId: z.string().trim().min(3).max(80).nullable().optional(),
    rationaleNote: safeText(5, 800),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    baselineStatus: z
      .enum(['PENDING_REGULATORY_BASELINE', 'PENDING_COST_VERIFICATION', 'VERIFIED_BASELINE'])
      .optional(),
    requirementStatus: z.enum(['INDETERMINATE', 'DETERMINED']).optional(),
    isVerifiedPrice: z.boolean().optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    isActualFinancialTransaction: z.boolean().optional(),
    isActualProcurement: z.boolean().optional(),
  })
  .strict();

const updatePlanDraftSchema = z
  .object({
    title: safeText(5, 180).optional(),
    estimatedUnits: z.number().finite().min(0).max(1_000_000).optional(),
    priorityTier: priorityTierSchema.optional(),
    rationaleNote: safeText(5, 800).optional(),
    costCenterCode: codeSchema.nullable().optional(),
    stationCode: codeSchema.nullable().optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    isActualFinancialTransaction: z.boolean().optional(),
    isActualProcurement: z.boolean().optional(),
  })
  .strict();

const decideReviewSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

const recordRealizationSchema = z
  .object({
    realizationCode: codeSchema,
    planRecordId: z.string().trim().min(3).max(80),
    realizedUnits: z.number().finite().positive().max(1_000_000),
    recordedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    referenceNote: safeText(5, 600),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    isActualFinancialTransaction: z.boolean().optional(),
    isActualProcurement: z.boolean().optional(),
  })
  .strict();

const verifyRealizationSchema = z
  .object({
    decision: z.enum(['verified', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

export interface OpsBudgetServiceOptions {
  seedSynthetic?: boolean;
  fiscalYear?: string;
  repo?: OpsBudgetRepository;
  now?: () => Date;
}

export class OpsBudgetService {
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly fleet: OpsFleetService;
  private readonly equipmentAgent: OpsEquipmentAgentService;
  private readonly maintenance: OpsMaintenanceService;
  private readonly readiness: OpsReadinessService;
  private readonly reporting: OpsReportingService;
  private readonly repo: OpsBudgetRepository;
  private readonly fiscalYear: string;
  private readonly now: () => Date;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    fleet: OpsFleetService,
    equipmentAgent: OpsEquipmentAgentService,
    maintenance: OpsMaintenanceService,
    readiness: OpsReadinessService,
    reporting: OpsReportingService,
    options: OpsBudgetServiceOptions = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.personnel = personnel;
    this.fleet = fleet;
    this.equipmentAgent = equipmentAgent;
    this.maintenance = maintenance;
    this.readiness = readiness;
    this.reporting = reporting;
    this.repo = options.repo ?? new InMemoryOpsBudgetRepository();
    this.fiscalYear = options.fiscalYear ?? OPS_BUDGET_SEED_FISCAL_YEAR;
    this.now = options.now ?? (() => new Date());

    if (options.seedSynthetic) {
      for (const p of buildSyntheticBudgetPlanSeed()) {
        this.repo.savePlan(p);
      }
      for (const r of buildSyntheticBudgetRealizationSeed()) {
        this.repo.saveRealization(r);
      }
    }
  }

  public getMeta() {
    return {
      schemaVersion: OPS_BUDGET_SCHEMA_VERSION,
      banner: OPS_BUDGET_SYNTHETIC_BANNER,
      disclaimer: OPS_BUDGET_DISCLAIMER,
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      fiscalYear: this.fiscalYear,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      isActualFinancialTransaction: false as const,
      isActualProcurement: false as const,
      excludedExistingModules: OPS_BUDGET_EXCLUDED_EXISTING_MODULES,
      passivePorts: OPS_BUDGET_PASSIVE_PORTS,
    };
  }

  // ---- Security & Governance Helpers ----

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsBudgetCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsBudgetCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'ops_budget',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.budget.access_denied', capability },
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
        resourceType: 'ops_budget',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: {
          subAction: 'ops.budget.airport_scope_denied',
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
    level: OpsBudgetPlanLine['confidentialityLevel']
  ): boolean {
    if (!isRestrictedBudgetConfidentiality(level)) return true;
    return hasOpsBudgetCapability(actor, 'ops.budget.restricted_read');
  }

  private assertSyntheticBudgetGuards(raw: Record<string, unknown>): void {
    if (
      raw.isActualFinancialTransaction === true ||
      raw.isActualProcurement === true
    ) {
      throw new AppError(
        400,
        'FINANCIAL_TRANSACTION_BLOCKED_IN_SYNTHETIC_MODE',
        'Mode LOCAL SYNTHETIC ONLY melarang transaksi keuangan atau pengadaan aktual.'
      );
    }
    if (
      raw.isOfficialCgkData === true ||
      (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC')
    ) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Mode LOCAL SYNTHETIC ONLY menolak klaim harga, anggaran, atau realisasi resmi CGK.'
      );
    }
    if (
      raw.baselineStatus === 'VERIFIED_BASELINE' ||
      raw.requirementStatus === 'DETERMINED' ||
      raw.isVerifiedPrice === true
    ) {
      throw new AppError(
        400,
        'BASELINE_UNVERIFIED_MUST_BE_INDETERMINATE',
        'Tanpa baseline regulasi & harga resmi terverifikasi, kebutuhan wajib berstatus INDETERMINATE.'
      );
    }
  }

  private assertNoDoubleCounting(
    airportCode: string,
    fingerprintKey: string,
    excludeVersionGroupId: string | null,
    correlationId: string,
    resourceId: string
  ): void {
    const duplicate = this.repo
      .findAllPlans()
      .find(
        (p) =>
          p.airportCode === airportCode &&
          p.isLatestVersion &&
          p.approvalStatus !== 'archived' &&
          p.versionGroupId !== excludeVersionGroupId &&
          p.sourceFingerprintKey === fingerprintKey
      );
    if (duplicate) {
      this.repo.incrementDoubleCountingPreventedCount();
      this.audit.record({
        actorUid: 'system',
        actorEmail: 'system@arff-core.local',
        actorRole: 'system_administrator',
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: {
          subAction: 'ops.budget.double_counting_blocked',
          fingerprintKey,
          existingPlanCode: duplicate.planCode,
        },
      });
      throw new AppError(
        409,
        'BUDGET_DOUBLE_COUNT_CONFLICT',
        `Deteksi penghitungan ganda: sumber daya yang sama sudah tercakup pada rencana aktif '${duplicate.planCode}'.`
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

  private getReadOnlyUpstreamSummary(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): {
    inheritedReadinessStatus: OpsOperationalReadinessStatus;
    inheritedReadinessReasonCode: string;
    costCentersCount: number;
    stationsCount: number;
    personnelCount: number;
    vehiclesCount: number;
    equipmentCount: number;
    agentBatchesCount: number;
    openWorkOrdersCount: number;
    approvedReportsCount: number;
  } {
    const costCenters = this.masterData.list(actor, { domain: 'cost_center' }, correlationId);
    const stations = this.masterData.list(actor, { domain: 'station' }, correlationId);
    const profiles = this.personnel.listProfiles(actor, correlationId);
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);
    const batches = this.equipmentAgent.listAgentBatches(actor, correlationId);
    const workOrders = this.maintenance.listWorkOrders(actor, correlationId);
    const readinessDash = this.readiness.getDashboard(actor, correlationId);
    const reportingDash = this.reporting.getDashboard(actor, correlationId);

    const openWorkOrdersCount = workOrders.filter(
      (wo) => wo.status !== 'closed_rts_approved' && wo.status !== 'cancelled'
    ).length;

    return {
      inheritedReadinessStatus: readinessDash.liveRegulatoryPreview.overallStatus,
      inheritedReadinessReasonCode: readinessDash.liveRegulatoryPreview.overallReasonCode,
      costCentersCount: costCenters.length,
      stationsCount: stations.length,
      personnelCount: profiles.length,
      vehiclesCount: vehicles.length,
      equipmentCount: equipment.length,
      agentBatchesCount: batches.length,
      openWorkOrdersCount,
      approvedReportsCount: reportingDash.approvedReportsCount,
    };
  }

  private getPlanVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsBudgetPlanLine {
    const rec = this.repo.findPlanById(recordId);
    if (!rec) {
      throw new AppError(404, 'BUDGET_PLAN_NOT_FOUND', 'Rencana anggaran tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'DENIED',
        metadata: {
          subAction: 'ops.budget.confidentiality_denied',
          level: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_DENIED',
        `Akses ditolak: klasifikasi '${rec.confidentialityLevel}' memerlukan izin restricted_read.`
      );
    }
    return rec;
  }

  // ---- Budget Plan Lines ----

  public listPlans(
    actor: AuthenticatedPrincipal,
    filters: {
      fiscalYear?: string;
      budgetClass?: OpsBudgetClass;
      planCategory?: OpsBudgetPlanCategory;
      includeHistorical?: boolean;
    } = {},
    correlationId = 'bgt-list'
  ): OpsBudgetPlanLine[] {
    this.assertCapability(actor, 'ops.budget.read', correlationId, 'plans');
    return this.repo
      .findAllPlans()
      .filter((p) => actor.airportScope.includes(p.airportCode))
      .filter((p) => this.canViewConfidentiality(actor, p.confidentialityLevel))
      .filter((p) => (filters.includeHistorical ? true : p.isLatestVersion))
      .filter((p) => (filters.fiscalYear ? p.fiscalYear === filters.fiscalYear : true))
      .filter((p) => (filters.budgetClass ? p.budgetClass === filters.budgetClass : true))
      .filter((p) => (filters.planCategory ? p.planCategory === filters.planCategory : true))
      .sort((a, b) => b.priorityScore - a.priorityScore || a.planCode.localeCompare(b.planCode));
  }

  public createPlan(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_manage', correlationId, 'plan_create');
    this.assertSyntheticBudgetGuards(raw);
    const parsed = createPlanSchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);

    if (this.repo.findPlanByCode(airportCode, parsed.planCode)) {
      throw new AppError(
        409,
        'BUDGET_PLAN_CODE_EXISTS',
        `Kode rencana anggaran '${parsed.planCode}' sudah terdaftar.`
      );
    }

    const sourceModule: OpsBudgetSourceModule = parsed.sourceModule;
    const sourceRecordId = parsed.sourceRecordId ?? null;
    const costCenterCode = parsed.costCenterCode ?? null;
    const fingerprintKey = buildSourceFingerprintKey({
      fiscalYear: parsed.fiscalYear,
      budgetClass: parsed.budgetClass,
      planCategory: parsed.planCategory,
      sourceModule,
      sourceRecordId,
      costCenterCode,
      planCode: parsed.planCode,
    });

    this.assertNoDoubleCounting(airportCode, fingerprintKey, null, correlationId, parsed.planCode);

    const upstream = this.readiness.getDashboard(actor, correlationId).liveRegulatoryPreview;
    const baselineStatus = 'PENDING_REGULATORY_BASELINE' as const;
    const requirementStatus = evaluateRequirementStatus(baselineStatus, false);

    const nowIso = this.now().toISOString();
    const recordId = makeId('bgt');
    const record: OpsBudgetPlanLine = {
      recordId,
      versionGroupId: makeId('bgtgrp'),
      schemaVersion: OPS_BUDGET_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualFinancialTransaction: false,
      isActualProcurement: false,
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      sourceReferenceNote:
        sourceModule === 'NONE'
          ? 'Draf manual sintetis tanpa tautan aset spesifik.'
          : `Tautan read-only ke ${sourceModule}${sourceRecordId ? ` (${sourceRecordId})` : ''}.`,
      syntheticBanner: OPS_BUDGET_SYNTHETIC_BANNER,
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
      createdAt: nowIso,
      updatedAt: nowIso,
      planCode: parsed.planCode.toUpperCase(),
      fiscalYear: parsed.fiscalYear,
      title: parsed.title,
      budgetClass: parsed.budgetClass,
      planCategory: parsed.planCategory,
      financialStage: 'estimate_draft',
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      isVerifiedPrice: false,
      estimatedUnits: parsed.estimatedUnits,
      proposedUnits: null,
      approvedRkaUnits: null,
      baselineStatus,
      requirementStatus,
      priorityTier: parsed.priorityTier,
      priorityScore: computePriorityScore(parsed.priorityTier, upstream.overallStatus),
      costCenterCode,
      stationCode: parsed.stationCode ?? null,
      sourceModule,
      sourceRecordId,
      sourceFingerprintKey: fingerprintKey,
      inheritedReadinessStatus: upstream.overallStatus,
      rationaleNote: parsed.rationaleNote,
      quantityPlaceholder: null,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(record);
        return record;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.budget.plan_created',
          planCode: record.planCode,
          budgetClass: record.budgetClass,
          planCategory: record.planCategory,
          financialStage: record.financialStage,
          requirementStatus: record.requirementStatus,
        },
      }
    );
  }

  public updatePlanDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_manage', correlationId, recordId);
    this.assertSyntheticBudgetGuards(raw);
    const parsed = updatePlanDraftSchema.parse(raw);
    const existing = this.getPlanVisibleOrThrow(actor, recordId, correlationId);

    if (isImmutableBudgetStatus(existing.approvalStatus) || !existing.isLatestVersion) {
      throw new AppError(
        409,
        'IMMUTABLE_BUDGET_RECORD',
        'Rencana anggaran yang sudah disahkan/diarsipkan atau versi historis tidak dapat diubah; buat revisi versi baru (v+1).'
      );
    }

    const updatedCostCenter =
      parsed.costCenterCode !== undefined ? parsed.costCenterCode : existing.costCenterCode;
    const updatedFingerprint = buildSourceFingerprintKey({
      fiscalYear: existing.fiscalYear,
      budgetClass: existing.budgetClass,
      planCategory: existing.planCategory,
      sourceModule: existing.sourceModule,
      sourceRecordId: existing.sourceRecordId,
      costCenterCode: updatedCostCenter,
      planCode: existing.planCode,
    });

    if (updatedFingerprint !== existing.sourceFingerprintKey) {
      this.assertNoDoubleCounting(
        existing.airportCode,
        updatedFingerprint,
        existing.versionGroupId,
        correlationId,
        recordId
      );
    }

    const priorityTier = parsed.priorityTier ?? existing.priorityTier;
    const nowIso = this.now().toISOString();
    const updated: OpsBudgetPlanLine = {
      ...existing,
      title: parsed.title ?? existing.title,
      estimatedUnits: parsed.estimatedUnits ?? existing.estimatedUnits,
      priorityTier,
      priorityScore: computePriorityScore(priorityTier, existing.inheritedReadinessStatus),
      rationaleNote: parsed.rationaleNote ?? existing.rationaleNote,
      costCenterCode: updatedCostCenter,
      stationCode: parsed.stationCode !== undefined ? parsed.stationCode : existing.stationCode,
      confidentialityLevel: parsed.confidentialityLevel ?? existing.confidentialityLevel,
      sourceFingerprintKey: updatedFingerprint,
      updatedAt: nowIso,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'ops.budget.plan_updated', planCode: updated.planCode },
      }
    );
  }

  public submitPlanForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_submit', correlationId, recordId);
    const existing = this.getPlanVisibleOrThrow(actor, recordId, correlationId);

    if (!existing.isLatestVersion || !canTransitionBudgetStatus(existing.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi status dari '${existing.approvalStatus}' ke 'in_review' tidak diizinkan.`
      );
    }

    const nowIso = this.now().toISOString();
    const submitted: OpsBudgetPlanLine = {
      ...existing,
      approvalStatus: 'in_review',
      financialStage: 'proposed',
      proposedUnits: existing.estimatedUnits,
      submittedByUid: actor.uid,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(submitted);
        return submitted;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: submitted.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.budget.plan_submitted',
          planCode: submitted.planCode,
          financialStage: submitted.financialStage,
        },
      }
    );
  }

  public decidePlanReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_approve', correlationId, recordId);
    const parsed = decideReviewSchema.parse(raw);
    const existing = this.getPlanVisibleOrThrow(actor, recordId, correlationId);

    if (!existing.isLatestVersion || !canTransitionBudgetStatus(existing.approvalStatus, parsed.decision)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi status dari '${existing.approvalStatus}' ke '${parsed.decision}' tidak diizinkan.`
      );
    }

    if (actor.uid === existing.createdByUid || actor.uid === existing.submittedByUid) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.budget.sod_violation', decision: parsed.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat/pengaju usulan anggaran dilarang menyetujui atau menolaknya sendiri.'
      );
    }

    const nowIso = this.now().toISOString();
    const decidedBase: OpsBudgetPlanLine = {
      ...existing,
      approvalStatus: parsed.decision as OpsMasterApprovalStatus,
      financialStage: parsed.decision === 'approved' ? 'approved_rka' : 'estimate_draft',
      approvedRkaUnits:
        parsed.decision === 'approved'
          ? (existing.proposedUnits ?? existing.estimatedUnits)
          : null,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: nowIso,
      reviewComment: parsed.comment,
      updatedAt: nowIso,
    };

    const decided: OpsBudgetPlanLine =
      parsed.decision === 'approved'
        ? { ...decidedBase, snapshotSha256: canonicalSha256(budgetPlanHashPayload(decidedBase)) }
        : decidedBase;

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(decided);
        return decided;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: decided.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.budget.plan_${parsed.decision}`,
          planCode: decided.planCode,
          financialStage: decided.financialStage,
          snapshotSha256: decided.snapshotSha256,
        },
      }
    );
  }

  public createPlanRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_revise', correlationId, recordId);
    const existing = this.getPlanVisibleOrThrow(actor, recordId, correlationId);

    if (!existing.isLatestVersion || existing.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REVISION_REQUIRES_APPROVED_LATEST',
        'Revisi versi baru (v+1) hanya dapat dibuat dari versi terbaru rencana yang sudah disahkan.'
      );
    }

    const nowIso = this.now().toISOString();
    const newId = makeId('bgt');
    const prevArchived: OpsBudgetPlanLine = {
      ...existing,
      isLatestVersion: false,
      updatedAt: nowIso,
    };
    const nextDraft: OpsBudgetPlanLine = {
      ...existing,
      recordId: newId,
      version: existing.version + 1,
      previousVersionId: existing.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      approvalStatus: 'draft',
      financialStage: 'estimate_draft',
      proposedUnits: null,
      approvedRkaUnits: null,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(prevArchived);
        this.repo.savePlan(nextDraft);
        return nextDraft;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: nextDraft.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.budget.plan_revised',
          planCode: nextDraft.planCode,
          version: nextDraft.version,
          previousVersionId: existing.recordId,
        },
      }
    );
  }

  public rollbackPlanToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsBudgetPlanLine {
    this.assertCapability(actor, 'ops.budget.plan_rollback', correlationId, currentRecordId);
    const current = this.getPlanVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getPlanVisibleOrThrow(actor, targetVersionId, correlationId);

    if (current.versionGroupId !== target.versionGroupId || !current.isLatestVersion) {
      throw new AppError(
        409,
        'ROLLBACK_GROUP_MISMATCH',
        'Rollback hanya diizinkan ke snapshot historis dalam grup versi yang sama.'
      );
    }

    const nowIso = this.now().toISOString();
    const newId = makeId('bgt');
    const prevMarkedOld: OpsBudgetPlanLine = {
      ...current,
      isLatestVersion: false,
      updatedAt: nowIso,
    };
    const restoredDraft: OpsBudgetPlanLine = {
      ...target,
      recordId: newId,
      version: current.version + 1,
      previousVersionId: current.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      approvalStatus: 'draft',
      financialStage: 'estimate_draft',
      proposedUnits: null,
      approvedRkaUnits: null,
      snapshotSha256: null,
      rationaleNote: `${target.rationaleNote} [Rollback dari v${target.version}: ${reason}]`.slice(0, 800),
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.savePlan(prevMarkedOld);
        this.repo.savePlan(restoredDraft);
        return restoredDraft;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: restoredDraft.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.budget.plan_rollback',
          planCode: restoredDraft.planCode,
          restoredFromVersionId: target.recordId,
          version: restoredDraft.version,
        },
      }
    );
  }

  public verifyPlanIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'ops.budget.read', correlationId, recordId);
    const rec = this.getPlanVisibleOrThrow(actor, recordId, correlationId);
    if (!rec.snapshotSha256) {
      return {
        recordId,
        planCode: rec.planCode,
        verified: false,
        reason: 'NO_APPROVED_SNAPSHOT_HASH',
        storedSha256: null,
        computedSha256: canonicalSha256(budgetPlanHashPayload(rec)),
      };
    }
    const computedSha256 = canonicalSha256(budgetPlanHashPayload(rec));
    return {
      recordId,
      planCode: rec.planCode,
      verified: computedSha256 === rec.snapshotSha256,
      reason: computedSha256 === rec.snapshotSha256 ? 'SHA256_MATCH' : 'SHA256_MISMATCH',
      storedSha256: rec.snapshotSha256,
      computedSha256,
    };
  }

  // ---- Realizations (Strictly Separated Stage, Non-Transactional) ----

  public listRealizations(
    actor: AuthenticatedPrincipal,
    correlationId = 'bgt-rlz-list'
  ): OpsBudgetRealizationRecord[] {
    this.assertCapability(actor, 'ops.budget.read', correlationId, 'realizations');
    return this.repo
      .findAllRealizations()
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));
  }

  public recordRealization(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): OpsBudgetRealizationRecord {
    this.assertCapability(actor, 'ops.budget.realization_record', correlationId, 'rlz_create');
    this.assertSyntheticBudgetGuards(raw);
    const parsed = recordRealizationSchema.parse(raw);

    const plan = this.getPlanVisibleOrThrow(actor, parsed.planRecordId, correlationId);
    if (plan.financialStage !== 'approved_rka' || plan.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REALIZATION_REQUIRES_APPROVED_RKA',
        'Realisasi sintetis hanya dapat dicatat terhadap rencana RKA yang telah disahkan (approved_rka).'
      );
    }

    const nowIso = this.now().toISOString();
    const realizationId = makeId('rlz');
    const rec: OpsBudgetRealizationRecord = {
      realizationId,
      realizationCode: parsed.realizationCode.toUpperCase(),
      planRecordId: plan.recordId,
      planVersionGroupId: plan.versionGroupId,
      planCode: plan.planCode,
      fiscalYear: plan.fiscalYear,
      airportCode: plan.airportCode,
      confidentialityLevel: plan.confidentialityLevel,
      financialStage: 'realized_synthetic',
      budgetClass: plan.budgetClass,
      planCategory: plan.planCategory,
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      realizedUnits: parsed.realizedUnits,
      recordedDate: parsed.recordedDate,
      referenceNote: parsed.referenceNote,
      verificationStatus: 'recorded_pending_verify',
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      recordedAt: nowIso,
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualFinancialTransaction: false,
      isActualProcurement: false,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRealization(rec);
        return rec;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: realizationId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.budget.realization_recorded',
          realizationCode: rec.realizationCode,
          planCode: rec.planCode,
          realizedUnits: rec.realizedUnits,
        },
      }
    );
  }

  public verifyRealization(
    actor: AuthenticatedPrincipal,
    realizationId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): OpsBudgetRealizationRecord {
    this.assertCapability(actor, 'ops.budget.realization_verify', correlationId, realizationId);
    const parsed = verifyRealizationSchema.parse(raw);
    const existing = this.repo.findRealizationById(realizationId);
    if (!existing) {
      throw new AppError(404, 'REALIZATION_NOT_FOUND', 'Catatan realisasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, realizationId);
    if (existing.verificationStatus !== 'recorded_pending_verify') {
      throw new AppError(
        409,
        'REALIZATION_ALREADY_DECIDED',
        'Catatan realisasi sudah diverifikasi atau ditolak (immutable).'
      );
    }
    if (actor.uid === existing.recordedByUid) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_budget',
        resourceId: realizationId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.budget.realization_sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pencatat realisasi dilarang memverifikasi catatannya sendiri.'
      );
    }

    const updated: OpsBudgetRealizationRecord = {
      ...existing,
      verificationStatus: parsed.decision,
      verifiedByUid: actor.uid,
      verifiedByName: actor.displayName,
      verifiedAt: this.now().toISOString(),
      verificationComment: parsed.comment,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRealization(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_budget',
        resourceId: realizationId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.budget.realization_${parsed.decision}`,
          realizationCode: updated.realizationCode,
        },
      }
    );
  }

  // ---- Dashboard & Safe CSV Export ----

  public getDashboard(
    actor: AuthenticatedPrincipal,
    correlationId = 'bgt-dash'
  ): OpsBudgetDashboardSummary {
    this.assertCapability(actor, 'ops.budget.read', correlationId, 'dashboard');
    const plans = this.listPlans(actor, { fiscalYear: this.fiscalYear }, correlationId);
    const activePlans = plans.filter((p) => p.approvalStatus !== 'archived');
    const realizations = this.listRealizations(actor, correlationId).filter(
      (r) => r.fiscalYear === this.fiscalYear
    );

    const stageRollup = computeStageRollup(activePlans, realizations);
    const upstream = this.getReadOnlyUpstreamSummary(actor, correlationId);

    const classes: OpsBudgetClass[] = ['CAPEX', 'OPEX'];
    const classBreakdown: OpsBudgetClassBreakdown[] = classes.map((bc) => {
      const cp = activePlans.filter((p) => p.budgetClass === bc);
      const cr = realizations.filter((r) => r.budgetClass === bc && r.verificationStatus === 'verified');
      return {
        budgetClass: bc,
        lineCount: cp.length,
        estimateDraftUnits: cp
          .filter((p) => p.financialStage === 'estimate_draft')
          .reduce((s, p) => s + p.estimatedUnits, 0),
        proposedUnits: cp
          .filter((p) => p.financialStage === 'proposed')
          .reduce((s, p) => s + (p.proposedUnits ?? p.estimatedUnits), 0),
        approvedRkaUnits: cp
          .filter((p) => p.financialStage === 'approved_rka' && p.approvalStatus === 'approved')
          .reduce((s, p) => s + (p.approvedRkaUnits ?? 0), 0),
        realizedVerifiedUnits: cr.reduce((s, r) => s + r.realizedUnits, 0),
      };
    });

    const categories: OpsBudgetPlanCategory[] = [
      'annual_resource',
      'personnel_requirement',
      'vehicle_replacement',
      'equipment_replacement',
      'extinguishing_agent',
      'maintenance_budget',
    ];
    const categorySummaries: OpsBudgetCategorySummary[] = categories.map((cat) => {
      const cp = activePlans.filter((p) => p.planCategory === cat);
      const cr = realizations.filter((r) => r.planCategory === cat && r.verificationStatus === 'verified');
      return {
        planCategory: cat,
        lineCount: cp.length,
        indeterminateCount: cp.filter((p) => p.requirementStatus === 'INDETERMINATE').length,
        approvedRkaUnits: cp
          .filter((p) => p.financialStage === 'approved_rka' && p.approvalStatus === 'approved')
          .reduce((s, p) => s + (p.approvedRkaUnits ?? 0), 0),
        realizedVerifiedUnits: cr.reduce((s, r) => s + r.realizedUnits, 0),
      };
    });

    return {
      banner: OPS_BUDGET_SYNTHETIC_BANNER,
      disclaimer: OPS_BUDGET_DISCLAIMER,
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      fiscalYear: this.fiscalYear,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualFinancialTransaction: false,
      isActualProcurement: false,
      inheritedReadinessStatus: upstream.inheritedReadinessStatus,
      inheritedReadinessReasonCode: upstream.inheritedReadinessReasonCode,
      totalActiveLines: activePlans.length,
      indeterminateLinesCount: activePlans.filter((p) => p.requirementStatus === 'INDETERMINATE')
        .length,
      doubleCountingPreventedCount: this.repo.getDoubleCountingPreventedCount(),
      stageRollup,
      classBreakdown,
      categorySummaries,
      prioritizationQueue: activePlans.map((p) => ({
        recordId: p.recordId,
        planCode: p.planCode,
        title: p.title,
        budgetClass: p.budgetClass,
        priorityTier: p.priorityTier,
        priorityScore: p.priorityScore,
        financialStage: p.financialStage,
        requirementStatus: p.requirementStatus,
        sourceModule: p.sourceModule,
        sourceRecordId: p.sourceRecordId,
      })),
      readOnlyRefs: {
        costCentersCount: upstream.costCentersCount,
        stationsCount: upstream.stationsCount,
        personnelCount: upstream.personnelCount,
        vehiclesCount: upstream.vehiclesCount,
        equipmentCount: upstream.equipmentCount,
        agentBatchesCount: upstream.agentBatchesCount,
        openWorkOrdersCount: upstream.openWorkOrdersCount,
        approvedReportsCount: upstream.approvedReportsCount,
      },
      passivePorts: OPS_BUDGET_PASSIVE_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'ops.budget.export', correlationId, 'export_csv');
    const plans = this.listPlans(actor, {}, correlationId);
    const headers = [
      'PLAN_CODE',
      'FISCAL_YEAR',
      'TITLE',
      'BUDGET_CLASS',
      'CATEGORY',
      'FINANCIAL_STAGE',
      'APPROVAL_STATUS',
      'REQUIREMENT_STATUS',
      'PRIORITY_TIER',
      'PRIORITY_SCORE',
      'UNIT_LABEL',
      'ESTIMATED_UNITS',
      'PROPOSED_UNITS',
      'APPROVED_RKA_UNITS',
      'SOURCE_MODULE',
      'SOURCE_RECORD_ID',
      'DATA_ORIGIN',
      'IS_OFFICIAL_CGK',
    ];
    const lines = [headers.join(',')];
    for (const p of plans) {
      lines.push(
        [
          p.planCode,
          p.fiscalYear,
          p.title,
          p.budgetClass,
          p.planCategory,
          p.financialStage,
          p.approvalStatus,
          p.requirementStatus,
          p.priorityTier,
          String(p.priorityScore),
          p.unitLabel,
          String(p.estimatedUnits),
          p.proposedUnits === null ? '' : String(p.proposedUnits),
          p.approvedRkaUnits === null ? '' : String(p.approvedRkaUnits),
          p.sourceModule,
          p.sourceRecordId ?? '',
          p.dataOrigin,
          String(p.isOfficialCgkData),
        ]
          .map((cell) => escapeCsvCell(cell))
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
