/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Isolated ARFF Category & Operational Readiness Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict read-only integration across Inc. 01–05 with full source traceability.
 * - Deterministic fail-closed readiness engine:
 *   Returns INDETERMINATE — PENDING_REGULATORY_BASELINE unless verified clause baseline exists.
 * - Anti-double-counting (bulk reserve vs vehicle tank mirror), ineligible personnel exclusion,
 *   unserviceable/pending-RTS asset exclusion, and expired/quarantined agent exclusion.
 * - NEVER automates official airport category changes or operational decisions.
 * - Layered RBAC (hasOpsReadinessCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on category reference approval & readiness assessment review.
 * - Immutable approved/archived references + versioning + non-destructive rollback + SHA-256.
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure.
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  EMPTY_CATEGORY_THRESHOLDS,
  OPS_READINESS_EXCLUDED_EXISTING_MODULES,
  OPS_READINESS_NO_AUTOMATION_NOTE,
  OPS_READINESS_PASSIVE_PORTS,
  OPS_READINESS_REGULATORY_DISCLAIMER,
  OPS_READINESS_SCHEMA_VERSION,
  OPS_READINESS_SYNTHETIC_BANNER,
  canTransitionCategoryRefStatus,
  evaluateDeterministicReadiness,
  hasOpsReadinessCapability,
  isImmutableCategoryRefStatus,
  isRestrictedReadinessConfidentiality,
  isVerifiedRegulatoryBaseline,
  type OpsArffCategoryReferenceRecord,
  type OpsBaselineVerificationState,
  type OpsCategoryThresholdSpec,
  type OpsReadinessAssessmentRecord,
  type OpsReadinessCapability,
  type OpsReadinessDashboardSummary,
} from '../../../shared/opsReadiness.ts';
import type { OpsMasterApprovalStatus } from '../../../shared/opsMasterData.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { OpsMasterDataService } from './opsMasterDataService.ts';
import type { OpsPersonnelService } from './opsPersonnelService.ts';
import type { OpsFleetService } from './opsFleetService.ts';
import type { OpsEquipmentAgentService } from './opsEquipmentAgentService.ts';
import type { OpsMaintenanceService } from './opsMaintenanceService.ts';
import {
  InMemoryOpsReadinessRepository,
  type OpsReadinessRepository,
} from './opsReadinessRepository.ts';
import {
  OPS_READINESS_SEED_REFERENCE_DATE,
  buildSyntheticCategoryRefSeed,
} from './opsReadinessSeed.ts';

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

const nonNegNullable = z.number().finite().min(0).max(1_000_000).nullable().optional();

const thresholdsSchema = z
  .object({
    minEligiblePersonnel: nonNegNullable,
    minReadyVehicles: nonNegNullable,
    minReadyEquipment: nonNegNullable,
    minBulkWaterLiters: nonNegNullable,
    minBulkFoamLiters: nonNegNullable,
    minBulkDryChemicalKg: nonNegNullable,
    maxOpenCriticalDefects: nonNegNullable,
    maxFailedFunctionalTests: nonNegNullable,
  })
  .strict();

const createCategoryRefSchema = z
  .object({
    categoryRefCode: codeSchema,
    title: safeText(3, 180),
    targetCategoryLabel: safeText(3, 80).default('PENDING_REGULATORY_BASELINE'),
    verificationState: z
      .enum(['PENDING_REGULATORY_BASELINE', 'VERIFIED_CLAUSE_REF', 'SYNTHETIC_SCENARIO_ONLY'])
      .default('PENDING_REGULATORY_BASELINE'),
    sourceDocumentRef: safeText(3, 160).nullable().optional(),
    verifiedClauseRef: safeText(3, 160).nullable().optional(),
    verifiedByRefNote: safeText(3, 300).nullable().optional(),
    thresholds: thresholdsSchema.optional(),
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    notes: safeText(3, 600).default('Placeholder referensi kategori ARFF sintetis.'),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    autoChangesAirportCategory: z.boolean().optional(),
  })
  .strict();

const updateCategoryRefDraftSchema = z
  .object({
    title: safeText(3, 180).optional(),
    targetCategoryLabel: safeText(3, 80).optional(),
    verificationState: z
      .enum(['PENDING_REGULATORY_BASELINE', 'VERIFIED_CLAUSE_REF', 'SYNTHETIC_SCENARIO_ONLY'])
      .optional(),
    sourceDocumentRef: safeText(3, 160).nullable().optional(),
    verifiedClauseRef: safeText(3, 160).nullable().optional(),
    verifiedByRefNote: safeText(3, 300).nullable().optional(),
    thresholds: thresholdsSchema.optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    notes: safeText(3, 600).optional(),
    dataOrigin: z.string().optional(),
    isOfficialCgkData: z.boolean().optional(),
    autoChangesAirportCategory: z.boolean().optional(),
  })
  .strict();

const reviewDecisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

const assessReadinessSchema = z
  .object({
    categoryRefRecordId: z.string().trim().min(3).max(80),
    assessmentMode: z
      .enum(['REGULATORY_FAIL_CLOSED', 'SYNTHETIC_SCENARIO_ONLY'])
      .default('REGULATORY_FAIL_CLOSED'),
    assessmentCode: codeSchema.optional(),
    autoChangesAirportCategory: z.boolean().optional(),
    isOfficialCgkData: z.boolean().optional(),
    dataOrigin: z.string().optional(),
  })
  .strict();

const reviewAssessmentSchema = z
  .object({
    decision: z.enum(['acknowledged', 'rejected']),
    comment: safeText(3, 600),
  })
  .strict();

function normalizeThresholds(
  raw?: Partial<OpsCategoryThresholdSpec>
): OpsCategoryThresholdSpec {
  return {
    minEligiblePersonnel: raw?.minEligiblePersonnel ?? null,
    minReadyVehicles: raw?.minReadyVehicles ?? null,
    minReadyEquipment: raw?.minReadyEquipment ?? null,
    minBulkWaterLiters: raw?.minBulkWaterLiters ?? null,
    minBulkFoamLiters: raw?.minBulkFoamLiters ?? null,
    minBulkDryChemicalKg: raw?.minBulkDryChemicalKg ?? null,
    maxOpenCriticalDefects: raw?.maxOpenCriticalDefects ?? null,
    maxFailedFunctionalTests: raw?.maxFailedFunctionalTests ?? null,
  };
}

function categoryRefHashPayload(rec: OpsArffCategoryReferenceRecord) {
  return {
    categoryRefCode: rec.categoryRefCode,
    title: rec.title,
    targetCategoryLabel: rec.targetCategoryLabel,
    verificationState: rec.verificationState,
    sourceDocumentRef: rec.sourceDocumentRef,
    verifiedClauseRef: rec.verifiedClauseRef,
    thresholds: rec.thresholds,
    airportCode: rec.airportCode,
    confidentialityLevel: rec.confidentialityLevel,
    version: rec.version,
  };
}

function assessmentHashPayload(rec: OpsReadinessAssessmentRecord) {
  return {
    assessmentCode: rec.assessmentCode,
    airportCode: rec.airportCode,
    referenceDate: rec.referenceDate,
    assessmentMode: rec.assessmentMode,
    categoryRefRecordId: rec.categoryRefRecordId,
    categoryRefVersion: rec.categoryRefVersion,
    categoryRefSha256: rec.categoryRefSha256,
    overallStatus: rec.overallStatus,
    overallReasonCode: rec.overallReasonCode,
    declarationStatus: rec.declarationStatus,
    doubleCountingPreventedCount: rec.doubleCountingPreventedCount,
    pillars: rec.pillars.map((p) => ({
      pillar: p.pillar,
      status: p.status,
      reasonCode: p.reasonCode,
    })),
  };
}

export class OpsReadinessService {
  private readonly audit: AuditService;
  private readonly masterData: OpsMasterDataService;
  private readonly personnel: OpsPersonnelService;
  private readonly fleet: OpsFleetService;
  private readonly equipmentAgent: OpsEquipmentAgentService;
  private readonly maintenance: OpsMaintenanceService;
  private readonly repo: OpsReadinessRepository;
  private readonly referenceDate: string;

  constructor(
    audit: AuditService,
    masterData: OpsMasterDataService,
    personnel: OpsPersonnelService,
    fleet: OpsFleetService,
    equipmentAgent: OpsEquipmentAgentService,
    maintenance: OpsMaintenanceService,
    options: {
      repository?: OpsReadinessRepository;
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
    this.repo = options.repository ?? new InMemoryOpsReadinessRepository();
    this.referenceDate = options.referenceDate ?? OPS_READINESS_SEED_REFERENCE_DATE;

    if (options.seedSynthetic) {
      for (const rec of buildSyntheticCategoryRefSeed()) {
        this.repo.saveCategoryRef(rec);
      }
    }
  }

  public getMeta() {
    return {
      schemaVersion: OPS_READINESS_SCHEMA_VERSION,
      banner: OPS_READINESS_SYNTHETIC_BANNER,
      regulatoryDisclaimer: OPS_READINESS_REGULATORY_DISCLAIMER,
      noAutomationNote: OPS_READINESS_NO_AUTOMATION_NOTE,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      isOfficialCategoryDeclaration: false as const,
      autoChangesAirportCategory: false as const,
      isActualCompliance: false as const,
      excludedExistingModules: OPS_READINESS_EXCLUDED_EXISTING_MODULES,
      passivePorts: OPS_READINESS_PASSIVE_PORTS,
      sourceRecordsDuplicated: false as const,
    };
  }

  // ---- Security & Governance Helpers ----

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsReadinessCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsReadinessCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'ops_readiness',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.readiness.access_denied', capability },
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
        resourceType: 'ops_readiness',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'ops.readiness.airport_scope_denied', airportCode, actorScope: actor.airportScope },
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
    level: OpsArffCategoryReferenceRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedReadinessConfidentiality(level)) return true;
    return hasOpsReadinessCapability(actor, 'ops.readiness.restricted_read');
  }

  private assertSyntheticAndNoAutomation(raw: Record<string, unknown>): void {
    if (
      raw.isOfficialCgkData === true ||
      (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC')
    ) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Mode LOCAL SYNTHETIC ONLY menolak klaim data resmi CGK.'
      );
    }
    if (raw.autoChangesAirportCategory === true) {
      throw new AppError(
        400,
        'AUTO_CATEGORY_CHANGE_FORBIDDEN',
        'Otomasi perubahan kategori resmi bandara dilarang oleh kebijakan Increment 06.'
      );
    }
  }

  private assertClauseVerificationIntegrity(
    verificationState: OpsBaselineVerificationState,
    sourceDocumentRef: string | null,
    verifiedClauseRef: string | null,
    verifiedByRefNote: string | null
  ): void {
    if (verificationState === 'VERIFIED_CLAUSE_REF') {
      if (
        !sourceDocumentRef ||
        sourceDocumentRef.trim().length < 3 ||
        !verifiedClauseRef ||
        verifiedClauseRef.trim().length < 3 ||
        !verifiedByRefNote ||
        verifiedByRefNote.trim().length < 3
      ) {
        throw new AppError(
          400,
          'VERIFIED_CLAUSE_REQUIRED',
          'Status VERIFIED_CLAUSE_REF mewajibkan sourceDocumentRef, verifiedClauseRef, dan verifiedByRefNote yang terverifikasi.'
        );
      }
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

  private getCategoryRefVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    const rec = this.repo.findCategoryRefById(recordId);
    if (!rec) {
      throw new AppError(404, 'CATEGORY_REF_NOT_FOUND', 'Referensi kategori ARFF tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: referensi kategori berklasifikasi terbatas memerlukan restricted_read.'
      );
    }
    return rec;
  }

  // ==========================================================================
  // ARFF CATEGORY REFERENCE REGISTER (MAKER-CHECKER, IMMUTABLE, VERSIONED)
  // ==========================================================================

  public listCategoryReferences(
    actor: AuthenticatedPrincipal,
    filters: { includeHistorical?: boolean; approvalStatus?: OpsMasterApprovalStatus } = {},
    correlationId: string
  ): OpsArffCategoryReferenceRecord[] {
    this.assertCapability(actor, 'ops.readiness.read', correlationId, 'list_category_refs');
    return this.repo
      .findAllCategoryRefs()
      .filter((r) => (filters.includeHistorical ? true : r.isLatestVersion))
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .filter((r) => (filters.approvalStatus ? r.approvalStatus === filters.approvalStatus : true))
      .sort((a, b) =>
        a.categoryRefCode !== b.categoryRefCode
          ? a.categoryRefCode.localeCompare(b.categoryRefCode)
          : b.version - a.version
      );
  }

  public createCategoryReference(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_manage', correlationId, 'create_cat_ref');
    this.assertSyntheticAndNoAutomation(rawBody);
    const parsed = createCategoryRefSchema.parse(rawBody);
    const airportCode = this.resolveAirportCode(actor);

    const sourceDocumentRef = parsed.sourceDocumentRef ?? null;
    const verifiedClauseRef = parsed.verifiedClauseRef ?? null;
    const verifiedByRefNote = parsed.verifiedByRefNote ?? null;

    this.assertClauseVerificationIntegrity(
      parsed.verificationState,
      sourceDocumentRef,
      verifiedClauseRef,
      verifiedByRefNote
    );

    if (this.repo.findCategoryRefByCode(airportCode, parsed.categoryRefCode)) {
      throw new AppError(
        409,
        'DUPLICATE_CATEGORY_REF_CODE',
        `Kode referensi kategori '${parsed.categoryRefCode}' sudah terdaftar.`
      );
    }

    const now = new Date().toISOString();
    const recordId = makeId('cat');
    const thresholds =
      parsed.verificationState === 'PENDING_REGULATORY_BASELINE'
        ? { ...EMPTY_CATEGORY_THRESHOLDS }
        : normalizeThresholds(parsed.thresholds);

    const rec: OpsArffCategoryReferenceRecord = {
      recordId,
      versionGroupId: makeId('catgrp'),
      schemaVersion: OPS_READINESS_SCHEMA_VERSION,
      airportCode,
      confidentialityLevel: parsed.confidentialityLevel,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      sourceVerificationStatus:
        parsed.verificationState === 'VERIFIED_CLAUSE_REF'
          ? 'VERIFIED_PUBLIC_STANDARD'
          : parsed.verificationState === 'SYNTHETIC_SCENARIO_ONLY'
            ? 'SYNTHETIC_PLACEHOLDER'
            : 'PENDING_INTERNAL_CGK_SOURCE',
      sourceReferenceNote:
        sourceDocumentRef && verifiedClauseRef
          ? `${sourceDocumentRef} — ${verifiedClauseRef}`
          : 'PENDING_REGULATORY_BASELINE (REG-SYNC-01)',
      syntheticBanner: OPS_READINESS_SYNTHETIC_BANNER,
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
      categoryRefCode: parsed.categoryRefCode.toUpperCase(),
      title: parsed.title,
      targetCategoryLabel: parsed.targetCategoryLabel,
      verificationState: parsed.verificationState,
      sourceDocumentRef,
      verifiedClauseRef,
      verifiedByRefNote,
      thresholds,
      autoChangesAirportCategory: false,
      notes: parsed.notes,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveCategoryRef(rec);
        return rec;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.readiness.category_ref_created',
          categoryRefCode: rec.categoryRefCode,
          verificationState: rec.verificationState,
        },
      }
    );
  }

  public updateCategoryReferenceDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_manage', correlationId, recordId);
    this.assertSyntheticAndNoAutomation(rawBody);
    const parsed = updateCategoryRefDraftSchema.parse(rawBody);
    const existing = this.getCategoryRefVisibleOrThrow(actor, recordId, correlationId);
    if (isImmutableCategoryRefStatus(existing.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        'Referensi kategori yang disetujui/diarsipkan bersifat immutable; buat revisi versi baru.'
      );
    }

    const nextState = parsed.verificationState ?? existing.verificationState;
    const nextDoc =
      parsed.sourceDocumentRef !== undefined ? parsed.sourceDocumentRef : existing.sourceDocumentRef;
    const nextClause =
      parsed.verifiedClauseRef !== undefined ? parsed.verifiedClauseRef : existing.verifiedClauseRef;
    const nextVerifier =
      parsed.verifiedByRefNote !== undefined ? parsed.verifiedByRefNote : existing.verifiedByRefNote;
    this.assertClauseVerificationIntegrity(nextState, nextDoc, nextClause, nextVerifier);

    const nextThresholds =
      nextState === 'PENDING_REGULATORY_BASELINE'
        ? { ...EMPTY_CATEGORY_THRESHOLDS }
        : parsed.thresholds
          ? normalizeThresholds({ ...existing.thresholds, ...parsed.thresholds })
          : existing.thresholds;

    const updated: OpsArffCategoryReferenceRecord = {
      ...existing,
      title: parsed.title ?? existing.title,
      targetCategoryLabel: parsed.targetCategoryLabel ?? existing.targetCategoryLabel,
      verificationState: nextState,
      sourceDocumentRef: nextDoc,
      verifiedClauseRef: nextClause,
      verifiedByRefNote: nextVerifier,
      thresholds: nextThresholds,
      confidentialityLevel: parsed.confidentialityLevel ?? existing.confidentialityLevel,
      notes: parsed.notes ?? existing.notes,
      sourceVerificationStatus:
        nextState === 'VERIFIED_CLAUSE_REF'
          ? 'VERIFIED_PUBLIC_STANDARD'
          : nextState === 'SYNTHETIC_SCENARIO_ONLY'
            ? 'SYNTHETIC_PLACEHOLDER'
            : 'PENDING_INTERNAL_CGK_SOURCE',
      updatedAt: new Date().toISOString(),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveCategoryRef(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.readiness.category_ref_updated',
          verificationState: updated.verificationState,
        },
      }
    );
  }

  public submitCategoryReferenceForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_submit', correlationId, recordId);
    const existing = this.getCategoryRefVisibleOrThrow(actor, recordId, correlationId);
    if (!canTransitionCategoryRefStatus(existing.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Tidak dapat mengajukan tinjauan dari status '${existing.approvalStatus}'.`
      );
    }
    const now = new Date().toISOString();
    const updated: OpsArffCategoryReferenceRecord = {
      ...existing,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    return this.runWithAtomicAudit(
      () => {
        this.repo.saveCategoryRef(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'ops.readiness.category_ref_submitted' },
      }
    );
  }

  public decideCategoryReferenceReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_approve', correlationId, recordId);
    const parsed = reviewDecisionSchema.parse(rawBody);
    const existing = this.getCategoryRefVisibleOrThrow(actor, recordId, correlationId);

    if (existing.approvalStatus !== 'in_review') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Hanya referensi berstatus in_review yang dapat diputuskan.'
      );
    }
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pemisahan tugas dilanggar: pembuat/pengaju tidak boleh menyetujui referensi kategori sendiri.'
      );
    }

    const now = new Date().toISOString();
    const nextBase: OpsArffCategoryReferenceRecord = {
      ...existing,
      approvalStatus: parsed.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: parsed.comment,
      updatedAt: now,
    };
    const finalized: OpsArffCategoryReferenceRecord =
      parsed.decision === 'approved'
        ? { ...nextBase, snapshotSha256: canonicalSha256(categoryRefHashPayload(nextBase)) }
        : nextBase;

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveCategoryRef(finalized);
        return finalized;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: finalized.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.readiness.category_ref_${parsed.decision}`,
          snapshotSha256: finalized.snapshotSha256,
        },
      }
    );
  }

  public createCategoryReferenceRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_revise', correlationId, recordId);
    const source = this.getCategoryRefVisibleOrThrow(actor, recordId, correlationId);
    const group = this.repo.findCategoryRefVersionGroup(source.versionGroupId);
    const maxVersion = Math.max(...group.map((g) => g.version));
    const now = new Date().toISOString();
    const newId = makeId('cat');

    const revised: OpsArffCategoryReferenceRecord = {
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
          if (g.isLatestVersion) this.repo.saveCategoryRef({ ...g, isLatestVersion: false });
        }
        this.repo.saveCategoryRef(revised);
        return revised;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: revised.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.readiness.category_ref_revised',
          version: revised.version,
          previousVersionId: source.recordId,
        },
      }
    );
  }

  public rollbackCategoryReferenceToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsArffCategoryReferenceRecord {
    this.assertCapability(actor, 'ops.readiness.category_rollback', correlationId, currentRecordId);
    const current = this.getCategoryRefVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getCategoryRefVisibleOrThrow(actor, targetVersionId, correlationId);
    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(400, 'VERSION_GROUP_MISMATCH', 'Versi target tidak berasal dari grup sama.');
    }
    const group = this.repo.findCategoryRefVersionGroup(current.versionGroupId);
    const maxVersion = Math.max(...group.map((g) => g.version));
    const now = new Date().toISOString();
    const newId = makeId('cat');

    const restored: OpsArffCategoryReferenceRecord = {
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
          if (g.isLatestVersion) this.repo.saveCategoryRef({ ...g, isLatestVersion: false });
        }
        this.repo.saveCategoryRef(restored);
        return restored;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: restored.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_category_ref',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.readiness.category_ref_rollback',
          restoredFromVersionId: target.recordId,
          version: restored.version,
          reason,
        },
      }
    );
  }

  public verifyCategoryReferenceIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): {
    recordId: string;
    storedSha256: string | null;
    computedSha256: string;
    tamperDetected: boolean;
  } {
    this.assertCapability(actor, 'ops.readiness.read', correlationId, recordId);
    const rec = this.getCategoryRefVisibleOrThrow(actor, recordId, correlationId);
    const computedSha256 = canonicalSha256(categoryRefHashPayload(rec));
    const tamperDetected = rec.snapshotSha256 !== null && rec.snapshotSha256 !== computedSha256;
    return {
      recordId: rec.recordId,
      storedSha256: rec.snapshotSha256,
      computedSha256,
      tamperDetected,
    };
  }

  // ==========================================================================
  // DETERMINISTIC READINESS ASSESSMENT ENGINE (READ-ONLY INC. 01–05)
  // ==========================================================================

  private buildEvaluationRecord(
    actor: AuthenticatedPrincipal,
    categoryRef: OpsArffCategoryReferenceRecord,
    assessmentMode: 'REGULATORY_FAIL_CLOSED' | 'SYNTHETIC_SCENARIO_ONLY',
    assessmentCode: string,
    correlationId: string
  ): OpsReadinessAssessmentRecord {
    // STRICT READ-ONLY pulls across Increment 01–05 (zero mutation!)
    const personnelProfiles = this.personnel.listProfiles(actor, correlationId);
    const licenseSummaries = this.personnel.listLicenseSummaries(actor, correlationId);
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);
    const agentBatches = this.equipmentAgent.listAgentBatches(actor, correlationId);
    const unifiedAssetStatuses = this.maintenance.getUnifiedAssetStatuses(actor, correlationId);
    const federatedDefects = this.maintenance.listFederatedDefects(actor, correlationId);
    const inspections = this.maintenance.listInspections(actor, correlationId);
    const functionalTests = this.maintenance.listFunctionalTests(actor, correlationId);
    const rtsVerifications = this.maintenance.listRtsVerifications(actor, correlationId);

    const output = evaluateDeterministicReadiness({
      referenceDate: this.referenceDate,
      assessmentMode,
      categoryRef,
      personnelProfiles,
      licenseSummaries,
      vehicles,
      equipment,
      agentBatches,
      unifiedAssetStatuses,
      federatedDefects,
      inspections,
      functionalTests,
      rtsVerifications,
    });

    const now = new Date().toISOString();
    const base: OpsReadinessAssessmentRecord = {
      assessmentId: makeId('rdn'),
      assessmentCode,
      schemaVersion: OPS_READINESS_SCHEMA_VERSION,
      airportCode: categoryRef.airportCode,
      confidentialityLevel: categoryRef.confidentialityLevel,
      referenceDate: this.referenceDate,
      assessmentMode,
      categoryRefRecordId: categoryRef.recordId,
      categoryRefCode: categoryRef.categoryRefCode,
      categoryRefVersion: categoryRef.version,
      categoryRefSha256: categoryRef.snapshotSha256,
      baselineVerificationState: categoryRef.verificationState,
      overallStatus: output.overallStatus,
      overallReasonCode: output.overallReasonCode,
      overallSummary: output.overallSummary,
      declarationStatus: output.declarationStatus,
      isOfficialCategoryDeclaration: false,
      autoChangesAirportCategory: false,
      isActualCompliance: false,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      doubleCountingPreventedCount: output.doubleCountingPreventedCount,
      excludedVehiclesCount: output.excludedVehiclesCount,
      excludedEquipmentCount: output.excludedEquipmentCount,
      excludedAgentBatchesCount: output.excludedAgentBatchesCount,
      ineligiblePersonnelCount: output.ineligiblePersonnelCount,
      unverifiedLicenseCount: output.unverifiedLicenseCount,
      pillars: output.pillars,
      gaps: output.gaps,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
      reviewStatus: 'pending_review',
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
    };

    return {
      ...base,
      snapshotSha256: canonicalSha256(assessmentHashPayload(base)),
    };
  }

  public evaluateReadiness(
    actor: AuthenticatedPrincipal,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsReadinessAssessmentRecord {
    this.assertCapability(actor, 'ops.readiness.assess', correlationId, 'evaluate');
    this.assertSyntheticAndNoAutomation(rawBody);
    const parsed = assessReadinessSchema.parse(rawBody);
    const categoryRef = this.getCategoryRefVisibleOrThrow(
      actor,
      parsed.categoryRefRecordId,
      correlationId
    );

    const code = parsed.assessmentCode?.toUpperCase() || `ASM-${Date.now().toString(36).toUpperCase()}`;
    const assessment = this.buildEvaluationRecord(
      actor,
      categoryRef,
      parsed.assessmentMode,
      code,
      correlationId
    );

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveAssessment(assessment);
        return assessment;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: assessment.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_assessment',
        resourceId: assessment.assessmentId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'ops.readiness.assessment_recorded',
          assessmentMode: assessment.assessmentMode,
          overallStatus: assessment.overallStatus,
          overallReasonCode: assessment.overallReasonCode,
          snapshotSha256: assessment.snapshotSha256,
        },
      }
    );
  }

  public listAssessments(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsReadinessAssessmentRecord[] {
    this.assertCapability(actor, 'ops.readiness.read', correlationId, 'list_assessments');
    return this.repo
      .findAllAssessments()
      .filter((a) => actor.airportScope.includes(a.airportCode))
      .filter((a) => this.canViewConfidentiality(actor, a.confidentialityLevel))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public reviewAssessment(
    actor: AuthenticatedPrincipal,
    assessmentId: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsReadinessAssessmentRecord {
    this.assertCapability(actor, 'ops.readiness.assess_review', correlationId, assessmentId);
    const parsed = reviewAssessmentSchema.parse(rawBody);
    const existing = this.repo.findAssessmentById(assessmentId);
    if (!existing) {
      throw new AppError(404, 'ASSESSMENT_NOT_FOUND', 'Snapshot penilaian readiness tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, assessmentId);
    if (!this.canViewConfidentiality(actor, existing.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: snapshot penilaian berklasifikasi terbatas.'
      );
    }
    if (existing.reviewStatus !== 'pending_review') {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        'Penilaian readiness sudah ditinjau dan bersifat immutable.'
      );
    }
    if (existing.createdByUid === actor.uid) {
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pemisahan tugas dilanggar: pembuat penilaian tidak boleh meninjau penilaian sendiri.'
      );
    }

    const updated: OpsReadinessAssessmentRecord = {
      ...existing,
      reviewStatus: parsed.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: new Date().toISOString(),
      reviewComment: parsed.comment,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveAssessment(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'ops_readiness_assessment',
        resourceId: assessmentId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `ops.readiness.assessment_${parsed.decision}`,
          overallStatus: updated.overallStatus,
          autoChangesAirportCategory: false,
        },
      }
    );
  }

  // ==========================================================================
  // DASHBOARD & SAFE CSV EXPORT
  // ==========================================================================

  public getDashboard(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): OpsReadinessDashboardSummary {
    this.assertCapability(actor, 'ops.readiness.read', correlationId, 'dashboard');
    const categoryRefs = this.listCategoryReferences(actor, {}, correlationId);
    const assessments = this.listAssessments(actor, correlationId);
    const stations = this.masterData.list(actor, { domain: 'station' }, correlationId);
    const personnel = this.personnel.listProfiles(actor, correlationId);
    const vehicles = this.fleet.listVehicles(actor, {}, correlationId);
    const equipment = this.equipmentAgent.listEquipment(actor, {}, correlationId);
    const agentBatches = this.equipmentAgent.listAgentBatches(actor, correlationId);
    const defects = this.maintenance.listFederatedDefects(actor, correlationId);
    const rtsList = this.maintenance.listRtsVerifications(actor, correlationId);

    const activeAirport = actor.airportScope[0] ?? 'CGK';
    const defaultRef =
      categoryRefs.find((r) => r.categoryRefCode === 'REF-ARFF-CAT-PENDING') ??
      categoryRefs[0] ?? {
        recordId: 'cat_none_in_scope',
        versionGroupId: 'catgrp_none',
        schemaVersion: OPS_READINESS_SCHEMA_VERSION,
        airportCode: activeAirport,
        confidentialityLevel: 'L2_INTERNAL' as const,
        dataOrigin: 'SYNTHETIC' as const,
        isOfficialCgkData: false as const,
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE' as const,
        sourceReferenceNote: 'PENDING_REGULATORY_BASELINE',
        syntheticBanner: OPS_READINESS_SYNTHETIC_BANNER,
        approvalStatus: 'draft' as const,
        version: 1,
        previousVersionId: null,
        restoredFromVersionId: null,
        isLatestVersion: true,
        snapshotSha256: null,
        createdByUid: 'system',
        createdByName: 'system',
        submittedByUid: null,
        submittedAt: null,
        reviewedByUid: null,
        reviewedByName: null,
        reviewedAt: null,
        reviewComment: '',
        archivedByUid: null,
        archivedAt: null,
        archiveReason: '',
        createdAt: `${this.referenceDate}T00:00:00.000Z`,
        updatedAt: `${this.referenceDate}T00:00:00.000Z`,
        categoryRefCode: 'REF-ARFF-NONE',
        title: 'Tidak ada referensi kategori dalam cakupan bandara',
        targetCategoryLabel: 'PENDING_REGULATORY_BASELINE',
        verificationState: 'PENDING_REGULATORY_BASELINE' as const,
        sourceDocumentRef: null,
        verifiedClauseRef: null,
        verifiedByRefNote: null,
        thresholds: { ...EMPTY_CATEGORY_THRESHOLDS },
        autoChangesAirportCategory: false as const,
        notes: 'Fail-closed: tidak ada referensi kategori terverifikasi.',
      };

    const liveRegulatoryPreview = this.buildEvaluationRecord(
      actor,
      defaultRef,
      'REGULATORY_FAIL_CLOSED',
      'LIVE-PREVIEW-REG',
      correlationId
    );

    return {
      banner: OPS_READINESS_SYNTHETIC_BANNER,
      regulatoryDisclaimer: OPS_READINESS_REGULATORY_DISCLAIMER,
      noAutomationNote: OPS_READINESS_NO_AUTOMATION_NOTE,
      referenceDate: this.referenceDate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isOfficialCategoryDeclaration: false,
      autoChangesAirportCategory: false,
      isActualCompliance: false,
      latestRegulatoryStatus: liveRegulatoryPreview.overallStatus,
      latestRegulatoryReasonCode: liveRegulatoryPreview.overallReasonCode,
      categoryReferencesTotal: categoryRefs.length,
      approvedCategoryReferencesCount: categoryRefs.filter((r) => r.approvalStatus === 'approved')
        .length,
      verifiedBaselineCount: categoryRefs.filter((r) => isVerifiedRegulatoryBaseline(r)).length,
      assessmentsTotal: assessments.length,
      pendingReviewAssessmentsCount: assessments.filter((a) => a.reviewStatus === 'pending_review')
        .length,
      liveRegulatoryPreview,
      readOnlyRefs: {
        stationsCount: stations.length,
        personnelTotalCount: personnel.length,
        vehiclesTotalCount: vehicles.length,
        equipmentTotalCount: equipment.length,
        agentBatchesTotalCount: agentBatches.length,
        federatedDefectsTotalCount: defects.length,
        pendingRtsTotalCount: rtsList.filter((r) => r.decision === 'pending_independent_review')
          .length,
      },
      passivePorts: OPS_READINESS_PASSIVE_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'ops.readiness.export', correlationId, 'export_csv');
    const refs = this.listCategoryReferences(actor, {}, correlationId);
    const assessments = this.listAssessments(actor, correlationId);
    const lines: string[] = [
      'type,code,airportCode,confidentialityLevel,mode,status,reasonCode,verificationState,isOfficialDeclaration,autoChangesCategory',
    ];
    for (const r of refs) {
      lines.push(
        [
          'CATEGORY_REF',
          r.categoryRefCode,
          r.airportCode,
          r.confidentialityLevel,
          'N/A',
          r.approvalStatus,
          r.targetCategoryLabel,
          r.verificationState,
          'false',
          'false',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    for (const a of assessments) {
      lines.push(
        [
          'ASSESSMENT',
          a.assessmentCode,
          a.airportCode,
          a.confidentialityLevel,
          a.assessmentMode,
          a.overallStatus,
          a.overallReasonCode,
          a.baselineVerificationState,
          'false',
          'false',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    return lines.join('\n') + '\n';
  }
}
