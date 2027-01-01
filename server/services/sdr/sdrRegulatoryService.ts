/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Isolated Regulatory Knowledge Architecture Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Reuses existing Regulatory Library counts read-only (zero duplication/mutation of Stage 2 store).
 * - HARD GUARD: Internal CGK documents stay BLOCKED (`403 INTERNAL_CGK_DOCUMENT_BLOCKED`, OD-SDR-07).
 * - HARD GUARD: Automated web scraping is BLOCKED (`403 AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY`, OD-SDR-03).
 * - Layered RBAC (`hasSdrRegulatoryCapability`) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on review/approval & relationship validation.
 * - Immutable approved/published records; corrections strictly via v+1 revision / non-destructive rollback.
 * - Clause-level traceability gating all 5 downstream consumers.
 * - Atomic audit trail using canonical frozen AuditAction with rollback on failure.
 * - Safe CSV export (formula-injection neutralized).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  SDR_01_ROADMAP_RECONCILIATION,
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  SDR_INVERSE_RELATIONSHIPS,
  SDR_REGULATORY_GOVERNANCE_NOTICE,
  SDR_REGULATORY_PORTS,
  SDR_REGULATORY_SCHEMA_VERSION,
  SDR_REGULATORY_SYNTHETIC_BANNER,
  SDR_REGULATORY_TIERS,
  SDR_REUSED_EXISTING_MODULES,
  canTransitionSdrLifecycle,
  computeClauseEligibility,
  getTierDefinition,
  hasSdrRegulatoryCapability,
  isImmutableSdrStatus,
  isRestrictedSdrConfidentiality,
  type SdrDownstreamConsumer,
  type SdrRegulatoryCapability,
  type SdrRegulatoryClause,
  type SdrRegulatoryRecord,
  type SdrRegulatoryRelationshipRecord,
  type SdrRegulatoryTier,
} from '../../../shared/sdrRegulatoryArchitecture.ts';
import type { RegulatoryLifecycleStatus, RelationshipType } from '../../../shared/knowledgeTypes.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { MemoryStore } from '../../store/memoryStore.ts';
import {
  InMemorySdrRegulatoryRepository,
  type SdrRegulatoryRepository,
} from './sdrRegulatoryRepository.ts';
import { buildSdrRegulatorySeed, sdrRecordHashPayload } from './sdrRegulatorySeed.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function canonicalSha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) out[k] = sortKeys(obj[k]);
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

const tierSchema = z.enum([
  'international_references',
  'national_regulations',
  'corporate_governance',
  'airport_documentation',
  'technical_references',
]);

const normativeSchema = z.enum([
  'BINDING_LAW',
  'MANDATORY_STANDARD',
  'GUIDANCE_MATERIAL',
  'TECHNICAL_REFERENCE',
]);

const relationTypeSchema = z.enum([
  'IMPLEMENTS',
  'REFERENCES',
  'AMENDS',
  'SUPERSEDES',
  'REVOKES',
]);

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const safeUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'Hanya URL http/https referensi resmi yang diizinkan.',
  });

const createRecordSchema = z
  .object({
    tier: tierSchema,
    normativeNature: normativeSchema.optional(),
    documentNumber: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[A-Za-z0-9._/-]+$/),
    title: safeText(5, 220),
    issuingAuthority: safeText(2, 140),
    publicationDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    effectiveDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    versionNumber: z.string().trim().min(1).max(32),
    officialSourceLabel: safeText(3, 180),
    officialSourceUrl: safeUrlSchema,
    confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
    summaryNote: safeText(5, 800),
    isInternalCgkDocument: z.boolean().optional(),
    dataOrigin: z.string().optional(),
    enableAutoScrape: z.boolean().optional(),
  })
  .strict();

const updateDraftSchema = z
  .object({
    title: safeText(5, 220).optional(),
    summaryNote: safeText(5, 800).optional(),
    officialSourceLabel: safeText(3, 180).optional(),
    officialSourceUrl: safeUrlSchema.optional(),
    confidentialityLevel: confidentialitySchema.optional(),
    normativeNature: normativeSchema.optional(),
    isInternalCgkDocument: z.boolean().optional(),
    enableAutoScrape: z.boolean().optional(),
  })
  .strict();

const reviewSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    comment: safeText(3, 600),
  })
  .strict();

const createRelationshipSchema = z
  .object({
    sourceRecordId: z.string().trim().min(3).max(80),
    targetRecordId: z.string().trim().min(3).max(80),
    relationshipType: relationTypeSchema,
    evidenceNote: safeText(5, 600),
  })
  .strict();

const createClauseSchema = z
  .object({
    recordId: z.string().trim().min(3).max(80),
    chapter: safeText(1, 120),
    article: safeText(1, 120),
    paragraph: safeText(1, 120),
    pageNumber: z.number().int().positive().max(10000),
    clauseText: safeText(5, 2000),
  })
  .strict();

export interface SdrRegulatoryServiceOptions {
  seedSynthetic?: boolean;
  repo?: SdrRegulatoryRepository;
  legacyStore?: MemoryStore | null;
  now?: () => Date;
}

export class SdrRegulatoryService {
  private readonly audit: AuditService;
  private readonly repo: SdrRegulatoryRepository;
  private readonly legacyStore: MemoryStore | null;
  private readonly now: () => Date;

  constructor(audit: AuditService, options: SdrRegulatoryServiceOptions = {}) {
    this.audit = audit;
    this.repo = options.repo ?? new InMemorySdrRegulatoryRepository();
    this.legacyStore = options.legacyStore ?? null;
    this.now = options.now ?? (() => new Date());

    if (options.seedSynthetic) {
      const seed = buildSdrRegulatorySeed();
      for (const r of seed.records) this.repo.saveRecord(r);
      for (const rel of seed.relationships) this.repo.saveRelationship(rel);
      for (const c of seed.clauses) this.repo.saveClause(c);
    }
  }

  public getMeta() {
    return {
      schemaVersion: SDR_REGULATORY_SCHEMA_VERSION,
      banner: SDR_REGULATORY_SYNTHETIC_BANNER,
      governanceNotice: SDR_REGULATORY_GOVERNANCE_NOTICE,
      dataOrigin: 'SYNTHETIC' as const,
      internalCgkDocumentsBlocked: true as const,
      automatedScrapingAllowed: false as const,
      studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
      tiers: SDR_REGULATORY_TIERS,
      reusedExistingModules: SDR_REUSED_EXISTING_MODULES,
      ports: SDR_REGULATORY_PORTS,
      roadmapReconciliation: SDR_01_ROADMAP_RECONCILIATION,
    };
  }

  // ---- Security & Governance Helpers ----

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: SdrRegulatoryCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasSdrRegulatoryCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.regulatory.access_denied', capability },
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
        resourceType: 'sdr_regulatory',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.regulatory.airport_scope_denied', airportCode },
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
    level: SdrRegulatoryRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedSdrConfidentiality(level)) return true;
    return hasSdrRegulatoryCapability(actor, 'sdr.regulatory.restricted_read');
  }

  private assertPolicyGuards(raw: Record<string, unknown>): void {
    if (raw.isInternalCgkDocument === true) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tetap BLOCKED sesuai keputusan OD-SDR-07.'
      );
    }
    if (raw.enableAutoScrape === true) {
      throw new AppError(
        403,
        'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY',
        'Scraping otomatis dilarang; gunakan intake pasif berbasis verifikasi manusia (OD-SDR-03).'
      );
    }
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'NON_SYNTHETIC_BLOCKED',
        'Mode LOCAL SYNTHETIC ONLY menolak data non-sintetis.'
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

  private getRecordVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): SdrRegulatoryRecord {
    const rec = this.repo.findRecordById(recordId);
    if (!rec) {
      throw new AppError(404, 'SDR_RECORD_NOT_FOUND', 'Dokumen regulasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (!this.canViewConfidentiality(actor, rec.confidentialityLevel)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.regulatory.confidentiality_denied', level: rec.confidentialityLevel },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_DENIED',
        `Akses ditolak: klasifikasi '${rec.confidentialityLevel}' memerlukan izin restricted_read.`
      );
    }
    return rec;
  }

  private syncClausesForRecord(rec: SdrRegulatoryRecord): void {
    const isHistorical =
      rec.validityStatus === 'SUPERSEDED' ||
      rec.validityStatus === 'REVOKED' ||
      rec.validityStatus === 'EXPIRED' ||
      rec.lifecycleStatus === 'SUPERSEDED' ||
      rec.lifecycleStatus === 'REVOKED';
    const eligibility = computeClauseEligibility({
      lifecycleStatus: rec.lifecycleStatus,
      validityStatus: rec.validityStatus,
      internalCgkBlocked: rec.internalCgkBlocked,
    });
    for (const c of this.repo.findAllClauses()) {
      if (c.recordId === rec.recordId) {
        this.repo.saveClause({
          ...c,
          validityStatus: rec.validityStatus,
          verificationStatus: rec.verificationStatus,
          isHistorical,
          consumerEligibility: eligibility,
        });
      }
    }
  }

  // ---- Regulatory Records CRUD & Lifecycle ----

  public listRecords(
    actor: AuthenticatedPrincipal,
    filters: { tier?: SdrRegulatoryTier; includeHistorical?: boolean } = {},
    correlationId = 'sdr-list'
  ): SdrRegulatoryRecord[] {
    this.assertCapability(actor, 'sdr.regulatory.read', correlationId, 'records');
    return this.repo
      .findAllRecords()
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .filter((r) => (filters.includeHistorical ? true : r.isLatestVersion))
      .filter((r) => (filters.tier ? r.tier === filters.tier : true))
      .sort((a, b) => a.legalBindingOrder - b.legalBindingOrder || a.documentNumber.localeCompare(b.documentNumber));
  }

  public createRecord(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.manage', correlationId, 'create');
    this.assertPolicyGuards(raw);
    const parsed = createRecordSchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);

    if (this.repo.findRecordByNumber(airportCode, parsed.documentNumber)) {
      throw new AppError(
        409,
        'SDR_DOC_NUMBER_EXISTS',
        `Nomor dokumen '${parsed.documentNumber}' sudah terdaftar.`
      );
    }

    const tierDef = getTierDefinition(parsed.tier);
    const nowIso = this.now().toISOString();
    const recordId = makeId('sdrreg');
    const base: SdrRegulatoryRecord = {
      recordId,
      versionGroupId: makeId('sdrgrp'),
      schemaVersion: SDR_REGULATORY_SCHEMA_VERSION,
      airportCode,
      tier: parsed.tier,
      mappedDocumentGroup: tierDef.mappedDocumentGroups[0],
      legacyCategory:
        parsed.tier === 'international_references'
          ? 'icao_documents'
          : parsed.tier === 'national_regulations'
            ? 'ketentuan_regulator'
            : parsed.tier === 'corporate_governance'
              ? 'peraturan_internal_perusahaan'
              : parsed.tier === 'airport_documentation'
                ? 'supporting_references'
                : 'technical_guidance',
      normativeNature: parsed.normativeNature ?? tierDef.defaultNormativeNature,
      legalBindingOrder: tierDef.legalBindingOrder,
      documentNumber: parsed.documentNumber.toUpperCase(),
      title: parsed.title,
      issuingAuthority: parsed.issuingAuthority,
      publicationDate: parsed.publicationDate,
      effectiveDate: parsed.effectiveDate,
      lifecycleStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      version: 1,
      versionNumber: parsed.versionNumber,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      officialSourceLabel: parsed.officialSourceLabel,
      officialSourceUrl: parsed.officialSourceUrl,
      confidentialityLevel: parsed.confidentialityLevel,
      isInternalCgkDocument: false,
      internalCgkBlocked: tierDef.internalDataBlockedByDefault,
      dataOrigin: 'SYNTHETIC',
      verificationStatus: 'PENDING_VERIFICATION',
      summaryNote: parsed.summaryNote,
      sha256Checksum: null,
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

    const record: SdrRegulatoryRecord = {
      ...base,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(base)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(record);
        return record;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.regulatory.created',
          tier: record.tier,
          documentNumber: record.documentNumber,
          internalCgkBlocked: record.internalCgkBlocked,
        },
      }
    );
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.manage', correlationId, recordId);
    this.assertPolicyGuards(raw);
    const parsed = updateDraftSchema.parse(raw);
    const existing = this.getRecordVisibleOrThrow(actor, recordId, correlationId);

    if (isImmutableSdrStatus(existing.lifecycleStatus) || !existing.isLatestVersion) {
      throw new AppError(
        409,
        'IMMUTABLE_SDR_RECORD',
        'Dokumen yang telah disetujui/diterbitkan atau versi historis bersifat immutable; buat revisi versi baru (v+1).'
      );
    }

    const updatedBase: SdrRegulatoryRecord = {
      ...existing,
      title: parsed.title ?? existing.title,
      summaryNote: parsed.summaryNote ?? existing.summaryNote,
      officialSourceLabel: parsed.officialSourceLabel ?? existing.officialSourceLabel,
      officialSourceUrl: parsed.officialSourceUrl ?? existing.officialSourceUrl,
      confidentialityLevel: parsed.confidentialityLevel ?? existing.confidentialityLevel,
      normativeNature: parsed.normativeNature ?? existing.normativeNature,
      updatedAt: this.now().toISOString(),
    };
    const updated: SdrRegulatoryRecord = {
      ...updatedBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(updatedBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.regulatory.updated', documentNumber: updated.documentNumber },
      }
    );
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.submit', correlationId, recordId);
    const existing = this.getRecordVisibleOrThrow(actor, recordId, correlationId);
    if (!existing.isLatestVersion || !canTransitionSdrLifecycle(existing.lifecycleStatus, 'SUBMITTED')) {
      throw new AppError(409, 'INVALID_TRANSITION', `Transisi '${existing.lifecycleStatus}' → 'SUBMITTED' tidak valid.`);
    }

    const nowIso = this.now().toISOString();
    const submittedBase: SdrRegulatoryRecord = {
      ...existing,
      lifecycleStatus: 'SUBMITTED',
      submittedByUid: actor.uid,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };
    const submitted: SdrRegulatoryRecord = {
      ...submittedBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(submittedBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(submitted);
        return submitted;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: submitted.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.regulatory.submitted', documentNumber: submitted.documentNumber },
      }
    );
  }

  public reviewRecord(
    actor: AuthenticatedPrincipal,
    recordId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.review', correlationId, recordId);
    const parsed = reviewSchema.parse(raw);
    const existing = this.getRecordVisibleOrThrow(actor, recordId, correlationId);

    if (
      existing.lifecycleStatus !== 'SUBMITTED' &&
      existing.lifecycleStatus !== 'UNDER_REVIEW'
    ) {
      throw new AppError(409, 'INVALID_TRANSITION', `Status '${existing.lifecycleStatus}' belum siap ditinjau.`);
    }

    if (actor.uid === existing.createdByUid || actor.uid === existing.submittedByUid) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.regulatory.sod_violation', decision: parsed.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat/pengaju dilarang menyetujui/menolak dokumen regulasi sendiri.'
      );
    }

    const nowIso = this.now().toISOString();
    const decidedBase: SdrRegulatoryRecord = {
      ...existing,
      lifecycleStatus: parsed.decision as RegulatoryLifecycleStatus,
      verificationStatus: parsed.decision === 'APPROVED' ? 'VERIFIED' : 'REJECTED',
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: nowIso,
      reviewComment: parsed.comment,
      updatedAt: nowIso,
    };
    const decided: SdrRegulatoryRecord = {
      ...decidedBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(decidedBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(decided);
        this.syncClausesForRecord(decided);
        return decided;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: decided.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `sdr.regulatory.${parsed.decision.toLowerCase()}`,
          documentNumber: decided.documentNumber,
          sha256Checksum: decided.sha256Checksum,
        },
      }
    );
  }

  public publishRecord(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.publish', correlationId, recordId);
    const existing = this.getRecordVisibleOrThrow(actor, recordId, correlationId);
    if (existing.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tidak boleh diterbitkan ke Verified Knowledge Base (OD-SDR-07).'
      );
    }
    if (!canTransitionSdrLifecycle(existing.lifecycleStatus, 'PUBLISHED')) {
      throw new AppError(409, 'INVALID_TRANSITION', `Transisi '${existing.lifecycleStatus}' → 'PUBLISHED' tidak valid.`);
    }

    const publishedBase: SdrRegulatoryRecord = {
      ...existing,
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      updatedAt: this.now().toISOString(),
    };
    const published: SdrRegulatoryRecord = {
      ...publishedBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(publishedBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(published);
        this.syncClausesForRecord(published);
        return published;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: published.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: recordId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.regulatory.published', documentNumber: published.documentNumber },
      }
    );
  }

  public createRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.revise', correlationId, recordId);
    const existing = this.getRecordVisibleOrThrow(actor, recordId, correlationId);
    if (!existing.isLatestVersion || !isImmutableSdrStatus(existing.lifecycleStatus)) {
      throw new AppError(409, 'REVISION_REQUIRES_IMMUTABLE_LATEST', 'Revisi versi baru (v+1) hanya dibuat dari versi terbaru yang telah disahkan/terbit.');
    }

    const nowIso = this.now().toISOString();
    const newId = makeId('sdrreg');
    const prevOld: SdrRegulatoryRecord = { ...existing, isLatestVersion: false, updatedAt: nowIso };
    const nextDraftBase: SdrRegulatoryRecord = {
      ...existing,
      recordId: newId,
      version: existing.version + 1,
      versionNumber: `${existing.version + 1}.0-SYN`,
      previousVersionId: existing.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      lifecycleStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      verificationStatus: 'PENDING_VERIFICATION',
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
    const nextDraft: SdrRegulatoryRecord = {
      ...nextDraftBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(nextDraftBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(prevOld);
        this.repo.saveRecord(nextDraft);
        return nextDraft;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: nextDraft.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.regulatory.revised', version: nextDraft.version },
      }
    );
  }

  public rollbackToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): SdrRegulatoryRecord {
    this.assertCapability(actor, 'sdr.regulatory.rollback', correlationId, currentRecordId);
    const current = this.getRecordVisibleOrThrow(actor, currentRecordId, correlationId);
    const target = this.getRecordVisibleOrThrow(actor, targetVersionId, correlationId);
    if (current.versionGroupId !== target.versionGroupId || !current.isLatestVersion) {
      throw new AppError(409, 'ROLLBACK_GROUP_MISMATCH', 'Rollback hanya diizinkan ke versi dalam grup yang sama.');
    }

    const nowIso = this.now().toISOString();
    const newId = makeId('sdrreg');
    const prevOld: SdrRegulatoryRecord = { ...current, isLatestVersion: false, updatedAt: nowIso };
    const restoredBase: SdrRegulatoryRecord = {
      ...target,
      recordId: newId,
      version: current.version + 1,
      versionNumber: `${current.version + 1}.0-RB`,
      previousVersionId: current.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      lifecycleStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      verificationStatus: 'PENDING_VERIFICATION',
      summaryNote: `${target.summaryNote} [Rollback dari v${target.version}: ${reason}]`.slice(0, 800),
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
    const restored: SdrRegulatoryRecord = {
      ...restoredBase,
      sha256Checksum: canonicalSha256(sdrRecordHashPayload(restoredBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRecord(prevOld);
        this.repo.saveRecord(restored);
        return restored;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: restored.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: newId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.regulatory.rollback', restoredFromVersionId: target.recordId },
      }
    );
  }

  public verifyIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'sdr.regulatory.read', correlationId, recordId);
    const rec = this.getRecordVisibleOrThrow(actor, recordId, correlationId);
    const computed = canonicalSha256(sdrRecordHashPayload(rec));
    return {
      recordId,
      documentNumber: rec.documentNumber,
      verified: rec.sha256Checksum === computed,
      reason: rec.sha256Checksum === computed ? 'SHA256_MATCH' : 'SHA256_MISMATCH',
      storedSha256: rec.sha256Checksum,
      computedSha256: computed,
    };
  }

  // ---- Document Relationships (implements, references, amends, supersedes, revokes) ----

  public listRelationships(
    actor: AuthenticatedPrincipal,
    recordId?: string,
    correlationId = 'sdr-rels'
  ): SdrRegulatoryRelationshipRecord[] {
    this.assertCapability(actor, 'sdr.regulatory.read', correlationId, 'relationships');
    return this.repo
      .findAllRelationships()
      .filter((rel) => actor.airportScope.includes(rel.airportCode))
      .filter((rel) => (recordId ? rel.sourceRecordId === recordId || rel.targetRecordId === recordId : true));
  }

  public createRelationship(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): { primary: SdrRegulatoryRelationshipRecord; inverse: SdrRegulatoryRelationshipRecord | null } {
    this.assertCapability(actor, 'sdr.regulatory.relate', correlationId, 'rel_create');
    const parsed = createRelationshipSchema.parse(raw);

    if (parsed.sourceRecordId === parsed.targetRecordId) {
      throw new AppError(400, 'SELF_RELATIONSHIP_FORBIDDEN', 'Dokumen tidak dapat memiliki relasi terhadap dirinya sendiri.');
    }

    const source = this.getRecordVisibleOrThrow(actor, parsed.sourceRecordId, correlationId);
    const target = this.getRecordVisibleOrThrow(actor, parsed.targetRecordId, correlationId);
    const nowIso = this.now().toISOString();

    const primary: SdrRegulatoryRelationshipRecord = {
      relationshipId: makeId('sdrrel'),
      airportCode: source.airportCode,
      sourceRecordId: source.recordId,
      sourceDocumentNumber: source.documentNumber,
      targetRecordId: target.recordId,
      targetDocumentNumber: target.documentNumber,
      relationshipType: parsed.relationshipType as RelationshipType,
      evidenceNote: parsed.evidenceNote,
      isInverseAutoGenerated: false,
      validationState: 'VALIDATED',
      createdByUid: actor.uid,
      createdAt: nowIso,
    };

    const inverseType = SDR_INVERSE_RELATIONSHIPS[parsed.relationshipType];
    const inverse: SdrRegulatoryRelationshipRecord | null = inverseType
      ? {
          relationshipId: makeId('sdrrel'),
          airportCode: target.airportCode,
          sourceRecordId: target.recordId,
          sourceDocumentNumber: target.documentNumber,
          targetRecordId: source.recordId,
          targetDocumentNumber: source.documentNumber,
          relationshipType: inverseType,
          evidenceNote: `Relasi invers otomatis dari ${parsed.relationshipType}.`,
          isInverseAutoGenerated: true,
          validationState: 'VALIDATED',
          createdByUid: actor.uid,
          createdAt: nowIso,
        }
      : null;

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveRelationship(primary);
        if (inverse) this.repo.saveRelationship(inverse);

        if (parsed.relationshipType === 'SUPERSEDES' || parsed.relationshipType === 'REVOKES') {
          const newStatus = parsed.relationshipType === 'SUPERSEDES' ? 'SUPERSEDED' : 'REVOKED';
          const updatedTargetBase: SdrRegulatoryRecord = {
            ...target,
            lifecycleStatus: newStatus,
            validityStatus: newStatus,
            updatedAt: nowIso,
          };
          const updatedTarget: SdrRegulatoryRecord = {
            ...updatedTargetBase,
            sha256Checksum: canonicalSha256(sdrRecordHashPayload(updatedTargetBase)),
          };
          this.repo.saveRecord(updatedTarget);
          this.syncClausesForRecord(updatedTarget);
        }
        return { primary, inverse };
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: source.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: primary.relationshipId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.regulatory.relationship_created',
          relationshipType: parsed.relationshipType,
          sourceDocumentNumber: source.documentNumber,
          targetDocumentNumber: target.documentNumber,
        },
      }
    );
  }

  // ---- Clause-Level Traceability ----

  public addClause(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryClause {
    this.assertCapability(actor, 'sdr.regulatory.manage', correlationId, 'clause_add');
    const parsed = createClauseSchema.parse(raw);
    const rec = this.getRecordVisibleOrThrow(actor, parsed.recordId, correlationId);
    const isHistorical =
      rec.validityStatus === 'SUPERSEDED' || rec.validityStatus === 'REVOKED';

    const clause: SdrRegulatoryClause = {
      clauseId: makeId('sdrcls'),
      recordId: rec.recordId,
      versionGroupId: rec.versionGroupId,
      version: rec.version,
      documentNumber: rec.documentNumber,
      airportCode: rec.airportCode,
      tier: rec.tier,
      normativeNature: rec.normativeNature,
      confidentialityLevel: rec.confidentialityLevel,
      chapter: parsed.chapter,
      article: parsed.article,
      paragraph: parsed.paragraph,
      clausePath: `${parsed.chapter} > ${parsed.article} > ${parsed.paragraph}`,
      pageNumber: parsed.pageNumber,
      clauseText: parsed.clauseText,
      clauseSha256: canonicalSha256({
        recordId: rec.recordId,
        chapter: parsed.chapter,
        article: parsed.article,
        paragraph: parsed.paragraph,
        clauseText: parsed.clauseText,
      }),
      validityStatus: rec.validityStatus,
      verificationStatus: rec.verificationStatus,
      isHistorical,
      internalCgkBlocked: rec.internalCgkBlocked,
      consumerEligibility: computeClauseEligibility({
        lifecycleStatus: rec.lifecycleStatus,
        validityStatus: rec.validityStatus,
        internalCgkBlocked: rec.internalCgkBlocked,
      }),
      studioFormatsReady: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
      dataOrigin: 'SYNTHETIC',
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveClause(clause);
        return clause;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory',
        resourceId: clause.clauseId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.regulatory.clause_added',
          documentNumber: rec.documentNumber,
          clausePath: clause.clausePath,
        },
      }
    );
  }

  public listClausesForConsumer(
    actor: AuthenticatedPrincipal,
    consumer: SdrDownstreamConsumer,
    correlationId = 'sdr-clauses'
  ): SdrRegulatoryClause[] {
    this.assertCapability(actor, 'sdr.regulatory.read', correlationId, `clauses_${consumer}`);
    return this.repo
      .findAllClauses()
      .filter((c) => actor.airportScope.includes(c.airportCode))
      .filter((c) => this.canViewConfidentiality(actor, c.confidentialityLevel))
      .filter((c) => !c.internalCgkBlocked)
      .filter((c) => c.consumerEligibility[consumer]);
  }

  // ---- Dashboard Summary & Safe CSV Export ----

  public getDashboard(actor: AuthenticatedPrincipal, correlationId = 'sdr-dash') {
    this.assertCapability(actor, 'sdr.regulatory.read', correlationId, 'dashboard');
    const records = this.listRecords(actor, {}, correlationId);
    const relationships = this.listRelationships(actor, undefined, correlationId);
    const allVisibleClauses = this.repo
      .findAllClauses()
      .filter((c) => actor.airportScope.includes(c.airportCode))
      .filter((c) => this.canViewConfidentiality(actor, c.confidentialityLevel));

    const tierCounts = SDR_REGULATORY_TIERS.map((t) => ({
      tier: t.tier,
      label: t.label,
      count: records.filter((r) => r.tier === t.tier).length,
      activeCount: records.filter((r) => r.tier === t.tier && r.validityStatus === 'ACTIVE').length,
      blockedCount: records.filter((r) => r.tier === t.tier && r.internalCgkBlocked).length,
    }));

    return {
      banner: SDR_REGULATORY_SYNTHETIC_BANNER,
      governanceNotice: SDR_REGULATORY_GOVERNANCE_NOTICE,
      dataOrigin: 'SYNTHETIC' as const,
      internalCgkDocumentsBlocked: true as const,
      studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
      totalRecords: records.length,
      activePublishedCount: records.filter(
        (r) => r.lifecycleStatus === 'PUBLISHED' && r.validityStatus === 'ACTIVE'
      ).length,
      historicalCount: records.filter(
        (r) => r.validityStatus === 'SUPERSEDED' || r.validityStatus === 'REVOKED'
      ).length,
      blockedInternalCgkCount: records.filter((r) => r.internalCgkBlocked).length,
      totalRelationships: relationships.length,
      totalVisibleClauses: allVisibleClauses.length,
      reusedLegacyRegulatoryCount: this.legacyStore ? this.legacyStore.regulatoryDocuments.size : 0,
      tierCounts,
      consumerCounts: {
        regulatory_updates: this.listClausesForConsumer(actor, 'regulatory_updates', correlationId).length,
        daily_knowledge_feed: this.listClausesForConsumer(actor, 'daily_knowledge_feed', correlationId).length,
        ai_knowledge_assistant: this.listClausesForConsumer(actor, 'ai_knowledge_assistant', correlationId).length,
        document_presentation_studio: this.listClausesForConsumer(actor, 'document_presentation_studio', correlationId).length,
        exercise_and_risk_intelligence: this.listClausesForConsumer(actor, 'exercise_and_risk_intelligence', correlationId).length,
      },
      ports: SDR_REGULATORY_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'sdr.regulatory.export', correlationId, 'export_csv');
    const records = this.listRecords(actor, {}, correlationId);
    const headers = [
      'DOC_NUMBER',
      'TIER',
      'NORMATIVE_NATURE',
      'TITLE',
      'ISSUING_AUTHORITY',
      'EFFECTIVE_DATE',
      'LIFECYCLE_STATUS',
      'VALIDITY_STATUS',
      'VERSION',
      'VERIFICATION_STATUS',
      'INTERNAL_CGK_BLOCKED',
      'OFFICIAL_SOURCE_URL',
      'SHA256',
    ];
    const lines = [headers.join(',')];
    for (const r of records) {
      lines.push(
        [
          r.documentNumber,
          r.tier,
          r.normativeNature,
          r.title,
          r.issuingAuthority,
          r.effectiveDate,
          r.lifecycleStatus,
          r.validityStatus,
          r.versionNumber,
          r.verificationStatus,
          String(r.internalCgkBlocked),
          r.officialSourceUrl,
          r.sha256Checksum ?? '',
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
