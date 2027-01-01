/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Isolated Regulatory Update Center Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Read-only reuse of SDR-01 Regulatory Knowledge Architecture (`SdrRegulatoryService`).
 * - HARD GUARD: Internal CGK documents stay BLOCKED (`403 INTERNAL_CGK_DOCUMENT_BLOCKED`, OD-SDR-07).
 * - HARD GUARD: Automated scraping / active crawling BLOCKED (`403 AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY`, OD-SDR-03).
 * - HARD GUARD: Cannot fabricate source-checked / verified dates at registration time.
 * - Distinct 4 dates: publicationDate, effectiveDate, verificationDate, lastCheckedAt.
 * - Layered RBAC (`hasSdrUpdateCapability`) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed) & L1–L4 confidentiality gate.
 * - Maker-checker SoD on Human Review before handover to SDR-03 Daily Knowledge Feed & AI Assistant.
 * - Atomic audit trail using canonical frozen AuditAction with rollback on failure.
 * - Safe CSV export (formula-injection neutralized).
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  isRestrictedSdrConfidentiality,
} from '../../../shared/sdrRegulatoryArchitecture.ts';
import {
  SDR_02_ROADMAP_ALIGNMENT_NOTE,
  SDR_UPDATE_GOVERNANCE_NOTICE,
  SDR_UPDATE_MONITORING_PORTS,
  SDR_UPDATE_REUSED_MODULES,
  SDR_UPDATE_SCHEMA_VERSION,
  SDR_UPDATE_SYNTHETIC_BANNER,
  SDR_UPDATE_TRANSITION_DISCLAIMER,
  SDR_WORKFLOW_STEPS_DIAGRAM,
  computeUpdateHandoverEligibility,
  hasSdrUpdateCapability,
  type SdrDigestPeriod,
  type SdrHandoverPackage,
  type SdrHandoverTarget,
  type SdrImpactAnalysisRecord,
  type SdrImpactSeverity,
  type SdrOfficialRegulatorySource,
  type SdrRegulatoryUpdateDigest,
  type SdrRegulatoryUpdateRecord,
  type SdrUpdateCapability,
  type SdrUpdateNotification,
  type SdrUpdateRegulatoryStatus,
  type SdrVersionComparisonRecord,
} from '../../../shared/sdrRegulatoryUpdateCenter.ts';
import type { ChangeType } from '../../../shared/knowledgeTypes.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { SdrRegulatoryService } from './sdrRegulatoryService.ts';
import {
  InMemorySdrUpdateCenterRepository,
  type SdrUpdateCenterRepository,
} from './sdrUpdateCenterRepository.ts';
import { buildSdrUpdateCenterSeed, sdrUpdateHashPayload } from './sdrUpdateCenterSeed.ts';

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

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const isoDateNullable = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

const registerUpdateSchema = z
  .object({
    sourceId: z.string().trim().min(3).max(80),
    sdr01RecordId: z.string().trim().min(3).max(80).nullable().optional(),
    normativeNature: z
      .enum(['BINDING_LAW', 'MANDATORY_STANDARD', 'GUIDANCE_MATERIAL', 'TECHNICAL_REFERENCE'])
      .optional(),
    documentNumber: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[A-Za-z0-9._/-]+$/),
    title: safeText(5, 220),
    changeRelationshipType: z.enum([
      'NEW_ISSUANCE',
      'IMPLEMENTS',
      'REFERENCES',
      'AMENDS',
      'SUPERSEDES',
      'REVOKES',
    ]),
    relatedDocumentNumber: z.string().trim().min(3).max(80).nullable().optional(),
    regulatoryStatus: z
      .enum(['ACTIVE', 'SUPERSEDED', 'REVOKED', 'PENDING_VERIFICATION'])
      .default('PENDING_VERIFICATION'),
    publicationDate: isoDateNullable,
    effectiveDate: isoDateNullable,
    summaryNote: safeText(5, 800),
    confidentialityLevel: z
      .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
      .default('L2_INTERNAL'),
    isInternalCgkDocument: z.boolean().optional(),
    enableAutoScrape: z.boolean().optional(),
    automatedMonitoring: z.boolean().optional(),
    sourceVerified: z.boolean().optional(),
    verificationDate: z.string().nullable().optional(),
    lastCheckedAt: z.string().nullable().optional(),
    dataOrigin: z.string().optional(),
  })
  .strict();

const manualCheckSchema = z
  .object({
    checkNote: safeText(5, 600),
    enableAutoScrape: z.boolean().optional(),
    automatedMonitoring: z.boolean().optional(),
  })
  .strict();

const verifySourceSchema = z
  .object({
    regulatoryStatus: z.enum(['ACTIVE', 'SUPERSEDED', 'REVOKED', 'PENDING_VERIFICATION']),
    sourceVerificationNote: safeText(5, 600),
    publicationDate: isoDateNullable,
    effectiveDate: isoDateNullable,
  })
  .strict();

const comparisonEntrySchema = z
  .object({
    subject: safeText(3, 160),
    changeType: z.enum(['ADDED', 'MODIFIED', 'DELETED', 'RETAINED', 'RELOCATED', 'UNCLEAR']),
    previousCitation: safeText(1, 200),
    newCitation: safeText(1, 200),
    previousSummary: safeText(3, 600),
    newSummary: safeText(3, 600),
    verificationNote: safeText(3, 400),
  })
  .strict();

const createComparisonSchema = z
  .object({
    previousDocumentNumber: z.string().trim().min(1).max(80),
    entries: z.array(comparisonEntrySchema).min(1).max(50),
  })
  .strict();

const impactItemSchema = z
  .object({
    domain: z.enum([
      'SOP_PROSEDUR',
      'KESIAPAN_OPERASIONAL',
      'ARMADA_PERALATAN',
      'PERSONEL_PELATIHAN',
      'DOKUMEN_LATIHAN_AEP',
      'KNOWLEDGE_FEED_STUDIO',
    ]),
    severity: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'INDETERMINATE']),
    findingSummary: safeText(5, 600),
    recommendedFollowUp: safeText(5, 600),
    evidenceStatus: z.enum(['VERIFIED', 'INDETERMINATE', 'SYNTHETIC_PLACEHOLDER']),
  })
  .strict();

const createImpactSchema = z
  .object({
    overallSeverity: z.enum(['NONE', 'LOW', 'MEDIUM', 'HIGH', 'INDETERMINATE']),
    indeterminateReason: safeText(5, 600).nullable().optional(),
    items: z.array(impactItemSchema).min(1).max(12),
    requiresSopReview: z.boolean(),
    requiresTrainingUpdate: z.boolean(),
  })
  .strict();

const humanReviewSchema = z
  .object({
    decision: z.enum(['APPROVED_FOR_HANDOVER', 'REJECTED']),
    comment: safeText(5, 600),
  })
  .strict();

const digestSchema = z
  .object({
    period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']),
  })
  .strict();

export interface SdrUpdateCenterServiceOptions {
  seedSynthetic?: boolean;
  repo?: SdrUpdateCenterRepository;
  sdr01Service?: SdrRegulatoryService | null;
  now?: () => Date;
}

export class SdrUpdateCenterService {
  private readonly audit: AuditService;
  private readonly repo: SdrUpdateCenterRepository;
  private readonly sdr01Service: SdrRegulatoryService | null;
  private readonly now: () => Date;

  constructor(audit: AuditService, options: SdrUpdateCenterServiceOptions = {}) {
    this.audit = audit;
    this.repo = options.repo ?? new InMemorySdrUpdateCenterRepository();
    this.sdr01Service = options.sdr01Service ?? null;
    this.now = options.now ?? (() => new Date());

    if (options.seedSynthetic) {
      const seed = buildSdrUpdateCenterSeed();
      for (const s of seed.sources) this.repo.saveSource(s);
      for (const u of seed.updates) this.repo.saveUpdate(u);
      for (const c of seed.comparisons) this.repo.saveComparison(c);
      for (const i of seed.impacts) this.repo.saveImpact(i);
      for (const n of seed.notifications) this.repo.saveNotification(n);
    }
  }

  public getMeta() {
    return {
      schemaVersion: SDR_UPDATE_SCHEMA_VERSION,
      banner: SDR_UPDATE_SYNTHETIC_BANNER,
      governanceNotice: SDR_UPDATE_GOVERNANCE_NOTICE,
      roadmapAlignmentNote: SDR_02_ROADMAP_ALIGNMENT_NOTE,
      transitionDisclaimer: SDR_UPDATE_TRANSITION_DISCLAIMER,
      dataOrigin: 'SYNTHETIC' as const,
      internalCgkDocumentsBlocked: true as const,
      automatedScrapingAllowed: false as const,
      studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
      workflowSteps: SDR_WORKFLOW_STEPS_DIAGRAM,
      reusedModules: SDR_UPDATE_REUSED_MODULES,
      ports: SDR_UPDATE_MONITORING_PORTS,
    };
  }

  // ---- Security & Policy Helpers ----

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: SdrUpdateCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasSdrUpdateCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory_update',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.updates.access_denied', capability },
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
        resourceType: 'sdr_regulatory_update',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.updates.airport_scope_denied', airportCode },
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
    level: SdrRegulatoryUpdateRecord['confidentialityLevel']
  ): boolean {
    if (!isRestrictedSdrConfidentiality(level)) return true;
    return hasSdrUpdateCapability(actor, 'sdr.updates.restricted_read');
  }

  private assertPolicyGuards(raw: Record<string, unknown>): void {
    if (raw.isInternalCgkDocument === true) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tetap BLOCKED sesuai keputusan OD-SDR-07.'
      );
    }
    if (raw.enableAutoScrape === true || raw.automatedMonitoring === true) {
      throw new AppError(
        403,
        'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY',
        'Automated scraping & active crawling dilarang; gunakan passive-first monitoring (OD-SDR-03).'
      );
    }
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'NON_SYNTHETIC_BLOCKED',
        'Mode LOCAL SYNTHETIC ONLY menolak data non-sintetis.'
      );
    }
    if (
      raw.sourceVerified === true ||
      (raw.verificationDate !== undefined && raw.verificationDate !== null) ||
      (raw.lastCheckedAt !== undefined && raw.lastCheckedAt !== null)
    ) {
      throw new AppError(
        400,
        'UNVERIFIED_SOURCE_CLAIM_BLOCKED',
        'Dilarang menyatakan sumber telah diperiksa atau diverifikasi saat pendaftaran; gunakan alur verifikasi manual.'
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

  private getUpdateVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    updateId: string,
    correlationId: string
  ): SdrRegulatoryUpdateRecord {
    const u = this.repo.findUpdateById(updateId);
    if (!u) {
      throw new AppError(404, 'SDR_UPDATE_NOT_FOUND', 'Catatan pembaruan regulasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, u.airportCode, correlationId, updateId);
    if (!this.canViewConfidentiality(actor, u.confidentialityLevel)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: u.airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.updates.confidentiality_denied', level: u.confidentialityLevel },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_DENIED',
        `Akses ditolak: klasifikasi '${u.confidentialityLevel}' memerlukan izin restricted_read.`
      );
    }
    return u;
  }

  private getSourceVisibleOrThrow(
    actor: AuthenticatedPrincipal,
    sourceId: string,
    correlationId: string
  ): SdrOfficialRegulatorySource {
    const s = this.repo.findSourceById(sourceId);
    if (!s) {
      throw new AppError(404, 'SDR_SOURCE_NOT_FOUND', 'Sumber regulasi resmi tidak ditemukan.');
    }
    this.assertAirportScope(actor, s.airportCode, correlationId, sourceId);
    if (!this.canViewConfidentiality(actor, s.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_DENIED',
        `Akses ditolak: sumber berklasifikasi '${s.confidentialityLevel}'.`
      );
    }
    return s;
  }

  // ---- 1. Official Regulatory Source Directory ----

  public listSources(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-upd-sources'
  ): SdrOfficialRegulatorySource[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'sources');
    return this.repo
      .findAllSources()
      .filter((s) => actor.airportScope.includes(s.airportCode))
      .filter((s) => this.canViewConfidentiality(actor, s.confidentialityLevel))
      .sort((a, b) => a.code.localeCompare(b.code));
  }

  public recordManualSourceCheck(
    actor: AuthenticatedPrincipal,
    sourceId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrOfficialRegulatorySource {
    this.assertCapability(actor, 'sdr.updates.manage', correlationId, sourceId);
    this.assertPolicyGuards(raw);
    const parsed = manualCheckSchema.parse(raw);
    const src = this.getSourceVisibleOrThrow(actor, sourceId, correlationId);
    if (src.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Sumber dokumen internal CGK tetap BLOCKED dan tidak boleh diperiksa (OD-SDR-07).'
      );
    }

    const nowIso = this.now().toISOString();
    const updated: SdrOfficialRegulatorySource = {
      ...src,
      sourceCheckStatus: 'MANUALLY_VERIFIED',
      lastCheckedAt: nowIso,
      lastCheckedByUid: actor.uid,
      lastCheckedByName: actor.displayName,
      checkNote: parsed.checkNote,
      updatedAt: nowIso,
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveSource(updated);
        return updated;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: sourceId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.updates.source_manual_check',
          sourceCode: updated.code,
          lastCheckedAt: nowIso,
        },
      }
    );
  }

  // ---- 2. New & Amended Regulation Register + 3. Update Timeline ----

  public listUpdates(
    actor: AuthenticatedPrincipal,
    filters: { regulatoryStatus?: SdrUpdateRegulatoryStatus; sourceId?: string } = {},
    correlationId = 'sdr-upd-list'
  ): SdrRegulatoryUpdateRecord[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'updates');
    return this.repo
      .findAllUpdates()
      .filter((u) => actor.airportScope.includes(u.airportCode))
      .filter((u) => this.canViewConfidentiality(actor, u.confidentialityLevel))
      .filter((u) => (filters.regulatoryStatus ? u.regulatoryStatus === filters.regulatoryStatus : true))
      .filter((u) => (filters.sourceId ? u.sourceId === filters.sourceId : true))
      .sort((a, b) => {
        const da = a.effectiveDate ?? a.publicationDate ?? a.updatedAt.slice(0, 10);
        const db = b.effectiveDate ?? b.publicationDate ?? b.updatedAt.slice(0, 10);
        return db.localeCompare(da) || a.documentNumber.localeCompare(b.documentNumber);
      });
  }

  public getTimeline(actor: AuthenticatedPrincipal, correlationId = 'sdr-upd-timeline') {
    const updates = this.listUpdates(actor, {}, correlationId);
    return updates.map((u) => ({
      updateId: u.updateId,
      documentNumber: u.documentNumber,
      title: u.title,
      sourceCode: u.sourceCode,
      tier: u.tier,
      changeRelationshipType: u.changeRelationshipType,
      relatedDocumentNumber: u.relatedDocumentNumber,
      regulatoryStatus: u.regulatoryStatus,
      workflowStatus: u.workflowStatus,
      // Explicitly distinguished dates — never fabricated or collapsed!
      dates: {
        publicationDate: u.publicationDate,
        effectiveDate: u.effectiveDate,
        verificationDate: u.verificationDate,
        lastCheckedAt: u.lastCheckedAt,
      },
      sourceVerified: u.sourceVerified,
      internalCgkBlocked: u.internalCgkBlocked,
      handoverEligibility: computeUpdateHandoverEligibility({
        regulatoryStatus: u.regulatoryStatus,
        workflowStatus: u.workflowStatus,
        sourceVerified: u.sourceVerified,
        verificationDate: u.verificationDate,
        internalCgkBlocked: u.internalCgkBlocked,
      }),
    }));
  }

  public registerUpdate(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryUpdateRecord {
    this.assertCapability(actor, 'sdr.updates.manage', correlationId, 'register');
    this.assertPolicyGuards(raw);
    const parsed = registerUpdateSchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);
    const src = this.getSourceVisibleOrThrow(actor, parsed.sourceId, correlationId);

    if (this.repo.findUpdateByDocNumber(airportCode, parsed.documentNumber)) {
      throw new AppError(
        409,
        'SDR_UPDATE_EXISTS',
        `Pembaruan untuk nomor dokumen '${parsed.documentNumber}' sudah terdaftar.`
      );
    }

    const nowIso = this.now().toISOString();
    const updateId = makeId('sdrupd');
    const base: SdrRegulatoryUpdateRecord = {
      updateId,
      versionGroupId: makeId('sdrupg'),
      schemaVersion: SDR_UPDATE_SCHEMA_VERSION,
      airportCode,
      sourceId: src.sourceId,
      sourceCode: src.code,
      sourceName: src.name,
      sdr01RecordId: parsed.sdr01RecordId ?? null,
      tier: src.tier,
      normativeNature: parsed.normativeNature ?? (src.tier === 'national_regulations' ? 'BINDING_LAW' : src.tier === 'international_references' ? 'MANDATORY_STANDARD' : 'TECHNICAL_REFERENCE'),
      documentNumber: parsed.documentNumber.toUpperCase(),
      title: parsed.title,
      changeRelationshipType: parsed.changeRelationshipType,
      relatedDocumentNumber: parsed.relatedDocumentNumber?.toUpperCase() ?? null,
      regulatoryStatus: parsed.regulatoryStatus,
      workflowStatus: 'REGISTERED',
      publicationDate: parsed.publicationDate ?? null,
      effectiveDate: parsed.effectiveDate ?? null,
      verificationDate: null,
      lastCheckedAt: null,
      sourceVerified: false,
      sourceVerifiedByUid: null,
      sourceVerifiedByName: null,
      sourceVerificationNote: '',
      comparisonId: null,
      impactAnalysisId: null,
      summaryNote: parsed.summaryNote,
      confidentialityLevel: parsed.confidentialityLevel,
      internalCgkBlocked: src.internalCgkBlocked,
      dataOrigin: 'SYNTHETIC',
      isFabricatedLegalClaim: false,
      version: 1,
      sha256Checksum: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      handoverApprovedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const record: SdrRegulatoryUpdateRecord = {
      ...base,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(base)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveUpdate(record);
        return record;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.updates.registered',
          documentNumber: record.documentNumber,
          sourceCode: src.code,
          internalCgkBlocked: record.internalCgkBlocked,
        },
      }
    );
  }

  // ---- 4. Source Verification ----

  public verifyUpdateSource(
    actor: AuthenticatedPrincipal,
    updateId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryUpdateRecord {
    this.assertCapability(actor, 'sdr.updates.verify_source', correlationId, updateId);
    const parsed = verifySourceSchema.parse(raw);
    const existing = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);

    if (existing.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tetap BLOCKED dan tidak dapat diverifikasi (OD-SDR-07).'
      );
    }

    const nowIso = this.now().toISOString();
    const today = nowIso.slice(0, 10);
    const nextBase: SdrRegulatoryUpdateRecord = {
      ...existing,
      regulatoryStatus: parsed.regulatoryStatus,
      workflowStatus: 'SOURCE_VERIFIED',
      publicationDate: parsed.publicationDate !== undefined ? parsed.publicationDate : existing.publicationDate,
      effectiveDate: parsed.effectiveDate !== undefined ? parsed.effectiveDate : existing.effectiveDate,
      verificationDate: today,
      lastCheckedAt: nowIso,
      sourceVerified: true,
      sourceVerifiedByUid: actor.uid,
      sourceVerifiedByName: actor.displayName,
      sourceVerificationNote: parsed.sourceVerificationNote,
      updatedAt: nowIso,
    };
    const next: SdrRegulatoryUpdateRecord = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(nextBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveUpdate(next);
        return next;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.updates.source_verified',
          documentNumber: next.documentNumber,
          verificationDate: today,
          regulatoryStatus: next.regulatoryStatus,
        },
      }
    );
  }

  // ---- 5. Regulatory Version Comparison ----

  public createVersionComparison(
    actor: AuthenticatedPrincipal,
    updateId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrVersionComparisonRecord {
    this.assertCapability(actor, 'sdr.updates.compare', correlationId, updateId);
    const parsed = createComparisonSchema.parse(raw);
    const existing = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);

    if (existing.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tidak diizinkan untuk dibandingkan (OD-SDR-07).'
      );
    }

    const summaryCounts: Record<ChangeType, number> = {
      ADDED: 0,
      MODIFIED: 0,
      DELETED: 0,
      RETAINED: 0,
      RELOCATED: 0,
      UNCLEAR: 0,
    };
    const entries = parsed.entries.map((e) => {
      summaryCounts[e.changeType] += 1;
      return { entryId: makeId('sdrcmpe'), ...e };
    });

    const nowIso = this.now().toISOString();
    const comparisonId = makeId('sdrcmp');
    const cmpBase: Omit<SdrVersionComparisonRecord, 'sha256Checksum'> = {
      comparisonId,
      updateId,
      airportCode: existing.airportCode,
      previousDocumentNumber: parsed.previousDocumentNumber.toUpperCase(),
      newDocumentNumber: existing.documentNumber,
      summaryCounts,
      entries,
      transitionDisclaimer: SDR_UPDATE_TRANSITION_DISCLAIMER,
      dataOrigin: 'SYNTHETIC',
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: nowIso,
    };
    const cmp: SdrVersionComparisonRecord = { ...cmpBase, sha256Checksum: canonicalSha256(cmpBase) };

    const nextWorkflow =
      existing.workflowStatus === 'SOURCE_VERIFIED' || existing.workflowStatus === 'REGISTERED'
        ? 'COMPARED'
        : existing.workflowStatus;
    const updBase: SdrRegulatoryUpdateRecord = {
      ...existing,
      comparisonId,
      workflowStatus: nextWorkflow,
      updatedAt: nowIso,
    };
    const upd: SdrRegulatoryUpdateRecord = {
      ...updBase,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(updBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveComparison(cmp);
        this.repo.saveUpdate(upd);
        return cmp;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: comparisonId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.updates.version_compared',
          updateId,
          summaryCounts,
        },
      }
    );
  }

  public listComparisons(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-upd-cmps'
  ): SdrVersionComparisonRecord[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'comparisons');
    const visibleUpdateIds = new Set(this.listUpdates(actor, {}, correlationId).map((u) => u.updateId));
    return this.repo
      .findAllComparisons()
      .filter((c) => actor.airportScope.includes(c.airportCode) && visibleUpdateIds.has(c.updateId));
  }

  // ---- 6. Regulatory Impact Analysis ----

  public createImpactAnalysis(
    actor: AuthenticatedPrincipal,
    updateId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrImpactAnalysisRecord {
    this.assertCapability(actor, 'sdr.updates.impact', correlationId, updateId);
    const parsed = createImpactSchema.parse(raw);
    const existing = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);

    if (existing.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tidak diizinkan untuk analisis dampak (OD-SDR-07).'
      );
    }

    const nowIso = this.now().toISOString();
    const impactAnalysisId = makeId('sdrmp');
    const impactBase: Omit<SdrImpactAnalysisRecord, 'sha256Checksum'> = {
      impactAnalysisId,
      updateId,
      airportCode: existing.airportCode,
      overallSeverity: parsed.overallSeverity,
      indeterminateReason: parsed.indeterminateReason ?? null,
      items: parsed.items,
      requiresSopReview: parsed.requiresSopReview,
      requiresTrainingUpdate: parsed.requiresTrainingUpdate,
      dataOrigin: 'SYNTHETIC',
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: nowIso,
    };
    const impact: SdrImpactAnalysisRecord = {
      ...impactBase,
      sha256Checksum: canonicalSha256(impactBase),
    };

    const nextWorkflow =
      existing.workflowStatus === 'COMPARED' ||
      existing.workflowStatus === 'SOURCE_VERIFIED' ||
      existing.workflowStatus === 'REGISTERED'
        ? 'IMPACT_ANALYZED'
        : existing.workflowStatus;
    const updBase: SdrRegulatoryUpdateRecord = {
      ...existing,
      impactAnalysisId,
      workflowStatus: nextWorkflow,
      updatedAt: nowIso,
    };
    const upd: SdrRegulatoryUpdateRecord = {
      ...updBase,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(updBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveImpact(impact);
        this.repo.saveUpdate(upd);
        return impact;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: impactAnalysisId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.updates.impact_analyzed',
          updateId,
          overallSeverity: impact.overallSeverity,
        },
      }
    );
  }

  public listImpacts(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-upd-impacts'
  ): SdrImpactAnalysisRecord[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'impacts');
    const visibleUpdateIds = new Set(this.listUpdates(actor, {}, correlationId).map((u) => u.updateId));
    return this.repo
      .findAllImpacts()
      .filter((i) => actor.airportScope.includes(i.airportCode) && visibleUpdateIds.has(i.updateId));
  }

  // ---- 7. Submit & Human Review (SoD Maker-Checker) ----

  public submitForHumanReview(
    actor: AuthenticatedPrincipal,
    updateId: string,
    correlationId: string
  ): SdrRegulatoryUpdateRecord {
    this.assertCapability(actor, 'sdr.updates.submit', correlationId, updateId);
    const existing = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);

    if (existing.internalCgkBlocked) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tidak boleh diajukan ke Human Review (OD-SDR-07).'
      );
    }
    if (!existing.sourceVerified || !existing.verificationDate) {
      throw new AppError(
        409,
        'SOURCE_VERIFICATION_REQUIRED',
        'Verifikasi sumber resmi wajib dilakukan sebelum mengajukan Human Review.'
      );
    }
    if (existing.workflowStatus === 'APPROVED_FOR_HANDOVER') {
      throw new AppError(409, 'IMMUTABLE_UPDATE', 'Pembaruan yang telah disetujui bersifat immutable.');
    }

    const nowIso = this.now().toISOString();
    const nextBase: SdrRegulatoryUpdateRecord = {
      ...existing,
      workflowStatus: 'PENDING_HUMAN_REVIEW',
      submittedByUid: actor.uid,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };
    const next: SdrRegulatoryUpdateRecord = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(nextBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveUpdate(next);
        return next;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.updates.submitted_human_review', documentNumber: next.documentNumber },
      }
    );
  }

  public humanReview(
    actor: AuthenticatedPrincipal,
    updateId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): { update: SdrRegulatoryUpdateRecord; notification: SdrUpdateNotification | null } {
    this.assertCapability(actor, 'sdr.updates.review', correlationId, updateId);
    const parsed = humanReviewSchema.parse(raw);
    const existing = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);

    if (existing.workflowStatus !== 'PENDING_HUMAN_REVIEW') {
      throw new AppError(
        409,
        'INVALID_TRANSITION',
        `Status '${existing.workflowStatus}' belum siap untuk Human Review.`
      );
    }
    if (actor.uid === existing.createdByUid || actor.uid === existing.submittedByUid) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.updates.sod_violation', decision: parsed.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat/pengaju dilarang menyetujui pembaruan sendiri.'
      );
    }

    const nowIso = this.now().toISOString();
    const nextBase: SdrRegulatoryUpdateRecord = {
      ...existing,
      workflowStatus: parsed.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: nowIso,
      reviewComment: parsed.comment,
      handoverApprovedAt: parsed.decision === 'APPROVED_FOR_HANDOVER' ? nowIso : null,
      updatedAt: nowIso,
    };
    const next: SdrRegulatoryUpdateRecord = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrUpdateHashPayload(nextBase)),
    };

    const impact = next.impactAnalysisId ? this.repo.findImpactById(next.impactAnalysisId) : null;
    const severity: SdrImpactSeverity = impact?.overallSeverity ?? 'INDETERMINATE';
    const shouldNotify =
      parsed.decision === 'APPROVED_FOR_HANDOVER' &&
      !next.internalCgkBlocked &&
      next.regulatoryStatus !== 'PENDING_VERIFICATION';

    const notification: SdrUpdateNotification | null = shouldNotify
      ? {
          notificationId: makeId('sdrntf'),
          airportCode: next.airportCode,
          updateId: next.updateId,
          documentNumber: next.documentNumber,
          title: next.title,
          regulatoryStatus: next.regulatoryStatus,
          changeRelationshipType: next.changeRelationshipType,
          confidentialityLevel: next.confidentialityLevel,
          severity,
          message: `SIMULASI SINTETIS: Pembaruan ${next.documentNumber} (${next.regulatoryStatus}) telah disetujui melalui Human Review.`,
          verifiedAt: nowIso,
          readByUids: [],
          dataOrigin: 'SYNTHETIC',
        }
      : null;

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveUpdate(next);
        if (notification) this.repo.saveNotification(notification);
        return { update: next, notification };
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: updateId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: `sdr.updates.human_review_${parsed.decision.toLowerCase()}`,
          documentNumber: next.documentNumber,
          notificationEmitted: Boolean(notification),
        },
      }
    );
  }

  // ---- 8. Latest Regulation Notifications ----

  public listNotifications(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-upd-notifs'
  ): (SdrUpdateNotification & { isRead: boolean })[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'notifications');
    return this.repo
      .findAllNotifications()
      .filter((n) => actor.airportScope.includes(n.airportCode))
      .filter((n) => this.canViewConfidentiality(actor, n.confidentialityLevel))
      .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))
      .map((n) => ({ ...n, isRead: n.readByUids.includes(actor.uid) }));
  }

  public markNotificationRead(
    actor: AuthenticatedPrincipal,
    notificationId: string,
    correlationId: string
  ): SdrUpdateNotification {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, notificationId);
    const notif = this.repo.findNotificationById(notificationId);
    if (!notif) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, notif.airportCode, correlationId, notificationId);
    if (!this.canViewConfidentiality(actor, notif.confidentialityLevel)) {
      throw new AppError(403, 'CONFIDENTIALITY_DENIED', 'Akses notifikasi ditolak.');
    }
    const readByUids = notif.readByUids.includes(actor.uid)
      ? notif.readByUids
      : [...notif.readByUids, actor.uid];
    const updated: SdrUpdateNotification = { ...notif, readByUids };
    this.repo.saveNotification(updated);
    return updated;
  }

  // ---- 9. Verified Handover to Daily Knowledge Feed (SDR-03) & AI Assistant ----

  public listHandoversForTarget(
    actor: AuthenticatedPrincipal,
    target: SdrHandoverTarget,
    correlationId = 'sdr-upd-handover'
  ): SdrHandoverPackage[] {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, `handover_${target}`);
    const updates = this.listUpdates(actor, {}, correlationId);
    const packages: SdrHandoverPackage[] = [];

    for (const u of updates) {
      const eligibility = computeUpdateHandoverEligibility({
        regulatoryStatus: u.regulatoryStatus,
        workflowStatus: u.workflowStatus,
        sourceVerified: u.sourceVerified,
        verificationDate: u.verificationDate,
        internalCgkBlocked: u.internalCgkBlocked,
      });
      if (!eligibility[target]) continue;

      const src = this.repo.findSourceById(u.sourceId);
      const cmp = u.comparisonId ? this.repo.findComparisonById(u.comparisonId) : null;
      const imp = u.impactAnalysisId ? this.repo.findImpactById(u.impactAnalysisId) : null;

      const pkgBase: Omit<SdrHandoverPackage, 'sha256Checksum'> = {
        handoverId: `sdrhnd_${u.updateId}_${target === 'daily_knowledge_feed_sdr03' ? 'feed' : 'ai'}`,
        updateId: u.updateId,
        airportCode: u.airportCode,
        documentNumber: u.documentNumber,
        title: u.title,
        tier: u.tier,
        normativeNature: u.normativeNature,
        regulatoryStatus: u.regulatoryStatus,
        changeRelationshipType: u.changeRelationshipType,
        publicationDate: u.publicationDate,
        effectiveDate: u.effectiveDate,
        verificationDate: u.verificationDate,
        lastCheckedAt: u.lastCheckedAt,
        targetConsumer: target,
        isHistoricalDisclosureRequired: eligibility.isHistoricalOnly,
        allowedActions: eligibility.allowedActions,
        studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
        sourceUrlReference: src?.officialPortalUrl ?? '',
        summaryNote: u.summaryNote,
        comparisonSummary: cmp?.summaryCounts ?? null,
        overallImpactSeverity: imp?.overallSeverity ?? 'INDETERMINATE',
        handoverStatus: eligibility.isHistoricalOnly
          ? 'HISTORICAL_REFERENCE_ONLY'
          : 'READY_FOR_SDR03_INGEST',
        dataOrigin: 'SYNTHETIC',
      };
      packages.push({ ...pkgBase, sha256Checksum: canonicalSha256(pkgBase) });
    }

    return packages;
  }

  // ---- 10. Regulatory Update Digest & Safe CSV Export ----

  public generateDigest(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrRegulatoryUpdateDigest {
    this.assertCapability(actor, 'sdr.updates.digest', correlationId, 'digest');
    const parsed = digestSchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);
    const updates = this.listUpdates(actor, {}, correlationId);
    const sources = this.listSources(actor, correlationId);
    const feedReady = this.listHandoversForTarget(actor, 'daily_knowledge_feed_sdr03', correlationId);
    const aiReady = this.listHandoversForTarget(actor, 'ai_knowledge_assistant', correlationId);

    const digest: SdrRegulatoryUpdateDigest = {
      digestId: makeId('sdrdig'),
      airportCode,
      period: parsed.period as SdrDigestPeriod,
      generatedAt: this.now().toISOString(),
      generatedByUid: actor.uid,
      totalUpdatesConsidered: updates.length,
      activeVerifiedCount: updates.filter(
        (u) => u.regulatoryStatus === 'ACTIVE' && u.sourceVerified && !u.internalCgkBlocked
      ).length,
      pendingVerificationCount: updates.filter(
        (u) => u.regulatoryStatus === 'PENDING_VERIFICATION'
      ).length,
      supersededCount: updates.filter((u) => u.regulatoryStatus === 'SUPERSEDED').length,
      revokedCount: updates.filter((u) => u.regulatoryStatus === 'REVOKED').length,
      blockedInternalCgkCount: updates.filter((u) => u.internalCgkBlocked).length,
      readyForFeedSdr03Count: feedReady.length,
      readyForAiAssistantCount: aiReady.length,
      uncheckedSourcesCount: sources.filter((s) => s.sourceCheckStatus === 'NOT_CHECKED').length,
      entries: updates.map((u) => {
        const imp = u.impactAnalysisId ? this.repo.findImpactById(u.impactAnalysisId) : null;
        return {
          updateId: u.updateId,
          documentNumber: u.documentNumber,
          title: u.title,
          regulatoryStatus: u.regulatoryStatus,
          workflowStatus: u.workflowStatus,
          publicationDate: u.publicationDate,
          effectiveDate: u.effectiveDate,
          verificationDate: u.verificationDate,
          lastCheckedAt: u.lastCheckedAt,
          overallImpactSeverity: imp?.overallSeverity ?? 'INDETERMINATE',
        };
      }),
      disclaimer:
        'DIGEST SINTETIS (NON-PRODUCTION). Sumber NOT_CHECKED belum diperiksa langsung. Dokumen internal CGK tetap BLOCKED (OD-SDR-07).',
      dataOrigin: 'SYNTHETIC',
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveDigest(digest);
        return digest;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'sdr_regulatory_update',
        resourceId: digest.digestId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.updates.digest_generated', period: digest.period },
      }
    );
  }

  public verifyIntegrity(
    actor: AuthenticatedPrincipal,
    updateId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, updateId);
    const u = this.getUpdateVisibleOrThrow(actor, updateId, correlationId);
    const computed = canonicalSha256(sdrUpdateHashPayload(u));
    return {
      updateId,
      documentNumber: u.documentNumber,
      verified: u.sha256Checksum === computed,
      reason: u.sha256Checksum === computed ? 'SHA256_MATCH' : 'SHA256_MISMATCH',
      storedSha256: u.sha256Checksum,
      computedSha256: computed,
    };
  }

  public getDashboard(actor: AuthenticatedPrincipal, correlationId = 'sdr-upd-dash') {
    this.assertCapability(actor, 'sdr.updates.read', correlationId, 'dashboard');
    const sources = this.listSources(actor, correlationId);
    const updates = this.listUpdates(actor, {}, correlationId);
    const notifications = this.listNotifications(actor, correlationId);
    const feedHandovers = this.listHandoversForTarget(actor, 'daily_knowledge_feed_sdr03', correlationId);
    const aiHandovers = this.listHandoversForTarget(actor, 'ai_knowledge_assistant', correlationId);
    const sdr01ReusedCount = this.sdr01Service
      ? this.sdr01Service.listRecords(actor, { includeHistorical: true }, correlationId).length
      : 0;

    return {
      banner: SDR_UPDATE_SYNTHETIC_BANNER,
      governanceNotice: SDR_UPDATE_GOVERNANCE_NOTICE,
      roadmapAlignmentNote: SDR_02_ROADMAP_ALIGNMENT_NOTE,
      dataOrigin: 'SYNTHETIC' as const,
      internalCgkDocumentsBlocked: true as const,
      automatedScrapingAllowed: false as const,
      totalSources: sources.length,
      uncheckedSourcesCount: sources.filter((s) => s.sourceCheckStatus === 'NOT_CHECKED').length,
      manuallyVerifiedSourcesCount: sources.filter((s) => s.sourceCheckStatus === 'MANUALLY_VERIFIED').length,
      totalUpdates: updates.length,
      activeCount: updates.filter((u) => u.regulatoryStatus === 'ACTIVE').length,
      pendingVerificationCount: updates.filter((u) => u.regulatoryStatus === 'PENDING_VERIFICATION').length,
      supersededCount: updates.filter((u) => u.regulatoryStatus === 'SUPERSEDED').length,
      revokedCount: updates.filter((u) => u.regulatoryStatus === 'REVOKED').length,
      blockedInternalCgkCount: updates.filter((u) => u.internalCgkBlocked).length,
      unreadNotificationsCount: notifications.filter((n) => !n.isRead).length,
      feedHandoverReadyCount: feedHandovers.length,
      aiHandoverReadyCount: aiHandovers.length,
      sdr01ReusedRecordsCount: sdr01ReusedCount,
      ports: SDR_UPDATE_MONITORING_PORTS,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'sdr.updates.export', correlationId, 'export_csv');
    const updates = this.listUpdates(actor, {}, correlationId);
    const headers = [
      'UPDATE_ID',
      'SOURCE_CODE',
      'DOC_NUMBER',
      'TITLE',
      'CHANGE_RELATION',
      'RELATED_DOC',
      'REGULATORY_STATUS',
      'WORKFLOW_STATUS',
      'PUBLICATION_DATE',
      'EFFECTIVE_DATE',
      'VERIFICATION_DATE',
      'LAST_CHECKED_AT',
      'SOURCE_VERIFIED',
      'INTERNAL_CGK_BLOCKED',
      'SHA256',
    ];
    const lines = [headers.join(',')];
    for (const u of updates) {
      lines.push(
        [
          u.updateId,
          u.sourceCode,
          u.documentNumber,
          u.title,
          u.changeRelationshipType,
          u.relatedDocumentNumber ?? '',
          u.regulatoryStatus,
          u.workflowStatus,
          u.publicationDate ?? 'UNSPECIFIED',
          u.effectiveDate ?? 'UNSPECIFIED',
          u.verificationDate ?? 'NOT_VERIFIED',
          u.lastCheckedAt ?? 'NOT_CHECKED',
          String(u.sourceVerified),
          String(u.internalCgkBlocked),
          u.sha256Checksum ?? '',
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
