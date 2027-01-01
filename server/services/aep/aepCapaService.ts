/**
 * ARFF CORE — CR-AEP-001 Increment 09
 * Isolated Corrective Action Monitoring (CAPA) Service.
 *
 * Integrates read-only with:
 * - Inc. 01 AepMasterDataService (active agency, exercise_role, training_objective)
 * - Inc. 07 AepEvaluationService (linked evaluation findings/AFIs/evidence refs)
 * - Inc. 08 AepAarService (linked APPROVED AAR only — blocks unapproved/draft AARs)
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; fabricated findings, evidence, root causes, and official CGK claims HARD BLOCKED
 * - Independent Human Verification MANDATORY before closing CAPA:
 *   verifier/closer UID MUST NOT equal picUid, createdByUid, or any completionEvidence uploader UID
 * - Overdue & Dashboard tracking via deterministic clock provider
 * - RBAC, airport scope, confidentiality inheritance/isolation, SoD, executive gate for L3/L4
 * - Immutable versioning & cancellation, SHA-256 snapshot integrity, mandatory AuditService rollback
 * - Formula-injection neutralized CSV export
 *
 * Zero New Dependencies · Zero Active AI API · Zero Active DB Mutation · USD 0.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
  type AepMasterDomain,
  type AepMasterRecord,
} from '../../../shared/aepMasterData.ts';
import {
  confidentialityRank,
  isHigherOrEqualConfidentiality,
} from '../../../shared/aepScenarioBuilder.ts';
import { hasPromptInjectionSignal } from '../../../shared/aepScenarioGenerator.ts';
import {
  AEP_CAPA_DISCLAIMER,
  AEP_CAPA_HONESTY_NOTICE,
  AEP_CAPA_SCHEMA_VERSION,
  canTransitionCapaStatus,
  computeCapaDashboardSummary,
  computeCapaOverdueState,
  hasAepCapaCapability,
  isRestrictedCapaConfidentiality,
  validateCapaClosureReadiness,
  type AepCapaActionItem,
  type AepCapaCapability,
  type AepCapaDashboardSummary,
  type AepCapaEvidenceItem,
  type AepCapaOverdueState,
  type AepCapaPayload,
  type AepCapaProgressUpdate,
  type AepCapaRecord,
  type AepCapaStatus,
  type AepCapaValidationIssue,
} from '../../../shared/aepCapa.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepEvaluationService } from './aepEvaluationService.ts';
import type { AepAarService } from './aepAarService.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function cloneRecord<T>(rec: T): T {
  return JSON.parse(JSON.stringify(rec)) as T;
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

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

const codeSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal target harus berformat YYYY-MM-DD');

const sourceVerSchema = z.enum([
  'VERIFIED_PUBLIC_STANDARD',
  'PENDING_VERIFICATION',
  'SYNTHETIC_PLACEHOLDER',
]);

const prioritySchema = z.enum(['informational', 'low', 'medium', 'high', 'critical']);

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const rcaSchema = z.object({
  method: z.enum(['five_whys_human', 'contributing_factors', 'pending_investigation']).default('pending_investigation'),
  rootCauseStatement: z.string().trim().max(1000).default(''),
  contributingFactors: z.array(z.string().trim().min(2).max(300)).default([]),
  verificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  analyzedByUid: z.string().trim().max(80).nullable().default(null),
  analyzedByName: z.string().trim().max(120).nullable().default(null),
});

const actionItemSchema = z.object({
  itemId: codeSchema.optional(),
  kind: z.enum(['corrective', 'preventive']),
  description: z.string().trim().min(5).max(600),
  ownerNote: z.string().trim().max(300).default(''),
  completed: z.boolean().default(false),
});

const lineageSchema = z.object({
  sourceEvaluationId: z.string().trim().max(80).nullable().default(null),
  sourceEvaluationCode: z.string().trim().max(80).nullable().default(null),
  sourceAarId: z.string().trim().max(80).nullable().default(null),
  sourceAarCode: z.string().trim().max(80).nullable().default(null),
  sourceFindingId: z.string().trim().max(80).nullable().default(null),
  sourceAfiId: z.string().trim().max(80).nullable().default(null),
  sourceRecommendationId: z.string().trim().max(80).nullable().default(null),
  sourceEvidenceIds: z.array(codeSchema).default([]),
});

const capaInputSchema = z.object({
  capaCode: codeSchema,
  title: z.string().trim().min(4).max(200),
  findingSummary: z.string().trim().min(5).max(1000),
  objectiveCode: codeSchema.nullable().default(null),
  priority: prioritySchema.default('medium'),
  targetDueDate: isoDateSchema,
  picUid: z.string().trim().min(2).max(80),
  picName: z.string().trim().min(2).max(120),
  picAgencyCode: codeSchema,
  picRoleCode: codeSchema,
  confidentialityLevel: confidentialitySchema.optional(),
  dataOrigin: z.string().trim().optional(),
  isOfficialCgkData: z.boolean().optional(),
  fabricatedFindingsAllowed: z.boolean().optional(),
  fabricatedRootCauseAllowed: z.boolean().optional(),
  skipIndependentVerification: z.boolean().optional(),
  lineage: lineageSchema.default({
    sourceEvaluationId: null,
    sourceEvaluationCode: null,
    sourceAarId: null,
    sourceAarCode: null,
    sourceFindingId: null,
    sourceAfiId: null,
    sourceRecommendationId: null,
    sourceEvidenceIds: [],
  }),
  rootCauseAnalysis: rcaSchema.default({
    method: 'pending_investigation',
    rootCauseStatement: '',
    contributingFactors: [],
    verificationStatus: 'PENDING_VERIFICATION',
    analyzedByUid: null,
    analyzedByName: null,
  }),
  actionPlan: z.array(actionItemSchema).default([]),
  progressPercent: z.number().int().min(0).max(100).default(0),
});

const progressInputSchema = z.object({
  progressPercent: z.number().int().min(0).max(100),
  note: z.string().trim().min(3).max(600),
  completedItemIds: z.array(codeSchema).optional(),
});

const evidenceInputSchema = z.object({
  evidenceId: codeSchema.optional(),
  label: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(600),
  sourceRef: z.string().trim().min(2).max(160),
  verifiedByHuman: z.boolean().default(false),
});

const verificationInputSchema = z.object({
  methodSummary: z.string().trim().min(5).max(600),
  outcome: z.enum(['effective_observed', 'partially_effective', 'not_effective', 'pending_verification']),
  followUpNote: z.string().trim().max(500).default(''),
});

const closeInputSchema = z.object({
  comment: z.string().trim().min(3).max(600),
});

const reasonInputSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

export interface AepCapaServiceDependencies {
  readonly masterData: AepMasterDataService;
  readonly evalService: AepEvaluationService;
  readonly aarService: AepAarService;
  readonly nowProvider?: () => number;
}

export class AepCapaService {
  private readonly records = new Map<string, AepCapaRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly evalService: AepEvaluationService;
  private readonly aarService: AepAarService;
  private readonly nowProvider: () => number;

  constructor(audit: AuditService, deps: AepCapaServiceDependencies) {
    this.audit = audit;
    this.masterData = deps.masterData;
    this.evalService = deps.evalService;
    this.aarService = deps.aarService;
    this.nowProvider = deps.nowProvider ?? (() => Date.now());
  }

  private nowIso(): string {
    return new Date(this.nowProvider()).toISOString();
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepCapaCapability,
    correlationId: string,
    resourceId?: string
  ): void {
    if (!hasAepCapaCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode ?? 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_capa',
        resourceId: resourceId ?? 'aep-capa',
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: capability },
      });
      throw new AppError(403, 'FORBIDDEN', `Peran Anda (${actor.role}) tidak memiliki izin ${capability}.`);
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
        airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_capa',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.capa.airport_scope_denied', targetAirport: airportCode },
      });
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', `Akses ke CAPA bandara ${airportCode} ditolak.`);
    }
  }

  private mustGetRecord(
    actor: AuthenticatedPrincipal,
    capaId: string,
    correlationId: string
  ): AepCapaRecord {
    const rec = this.records.get(capaId);
    if (!rec) {
      throw new AppError(404, 'AEP_CAPA_NOT_FOUND', 'Entri CAPA tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, capaId);
    if (
      isRestrictedCapaConfidentiality(rec.confidentialityLevel) &&
      !hasAepCapaCapability(actor, 'aep.capa.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.capa.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'CAPA berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return rec;
  }

  private mustFindActiveMaster(
    actor: AuthenticatedPrincipal,
    domain: AepMasterDomain,
    code: string,
    correlationId: string
  ): AepMasterRecord {
    const list = this.masterData.list(actor, { domain }, correlationId);
    const hit = list.find((r) => r.code === code);
    if (!hit) {
      throw new AppError(
        400,
        'INVALID_MASTER_REFERENCE',
        `Referensi master (${domain}) tidak ditemukan: ${code}.`
      );
    }
    if (hit.approvalStatus === 'archived') {
      throw new AppError(
        400,
        'ARCHIVED_MASTER_REFERENCE',
        `Referensi master (${domain}) sudah diarsipkan: ${code}.`
      );
    }
    return hit;
  }

  private assertNoPromptInjection(texts: readonly string[]): void {
    for (const t of texts) {
      if (!t) continue;
      if (hasPromptInjectionSignal(t) || /<script\b/i.test(t) || /javascript:/i.test(t)) {
        throw new AppError(
          400,
          'PROMPT_INJECTION_DETECTED',
          'Konten CAPA mengandung pola prompt-injection atau script tag yang dilarang.'
        );
      }
    }
  }

  private computeSnapshot(rec: {
    capaCode: string;
    version: number;
    airportCode: string;
    confidentialityLevel: ConfidentialityLevel;
    payload: AepCapaPayload;
  }): string {
    return canonicalSha256({
      capaCode: rec.capaCode,
      version: rec.version,
      airportCode: rec.airportCode,
      confidentialityLevel: rec.confidentialityLevel,
      payload: rec.payload,
    });
  }

  private recordAuditOrRollback(
    rollback: () => void,
    entry: Parameters<AuditService['record']>[0]
  ): void {
    try {
      this.audit.record(entry);
    } catch (err) {
      rollback();
      throw new AppError(
        503,
        'AUDIT_RECORD_FAILED',
        `Mutasi CAPA dibatalkan karena pencatatan audit gagal: ${err instanceof Error ? err.message : 'unknown'}.`
      );
    }
  }

  public list(
    actor: AuthenticatedPrincipal,
    filter: {
      status?: AepCapaStatus;
      overdueState?: AepCapaOverdueState;
      search?: string;
    } = {},
    correlationId = 'aep-capa-list'
  ): AepCapaRecord[] {
    this.assertCapability(actor, 'aep.capa.read', correlationId);
    const canRestricted = hasAepCapaCapability(actor, 'aep.capa.restricted_read');
    const q = (filter.search ?? '').trim().toLowerCase();
    const now = this.nowIso();
    const out: AepCapaRecord[] = [];
    for (const rec of this.records.values()) {
      if (!actor.airportScope.includes(rec.airportCode)) continue;
      if (isRestrictedCapaConfidentiality(rec.confidentialityLevel) && !canRestricted) continue;
      if (filter.status && rec.status !== filter.status) continue;
      if (filter.overdueState && computeCapaOverdueState(rec, now) !== filter.overdueState) continue;
      if (q) {
        const hay = `${rec.capaCode} ${rec.payload.title} ${rec.payload.findingSummary} ${rec.payload.picName}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => a.payload.targetDueDate.localeCompare(b.payload.targetDueDate));
  }

  public getDashboardSummary(
    actor: AuthenticatedPrincipal,
    correlationId = 'aep-capa-dashboard'
  ): AepCapaDashboardSummary {
    const visible = this.list(actor, {}, correlationId);
    return computeCapaDashboardSummary(visible, this.nowIso());
  }

  public getById(
    actor: AuthenticatedPrincipal,
    capaId: string,
    correlationId = 'aep-capa-get'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.read', correlationId, capaId);
    return cloneRecord(this.mustGetRecord(actor, capaId, correlationId));
  }

  public validateClosure(
    actor: AuthenticatedPrincipal,
    capaId: string,
    correlationId = 'aep-capa-validate'
  ): {
    capaId: string;
    overdueState: AepCapaOverdueState;
    readyForClosure: boolean;
    blockingCount: number;
    warningCount: number;
    issues: AepCapaValidationIssue[];
  } {
    this.assertCapability(actor, 'aep.capa.read', correlationId, capaId);
    const rec = this.mustGetRecord(actor, capaId, correlationId);
    const issues = validateCapaClosureReadiness(rec.payload);
    const blockingCount = issues.filter((i) => i.severity === 'blocking').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    return {
      capaId,
      overdueState: computeCapaOverdueState(rec, this.nowIso()),
      readyForClosure: blockingCount === 0,
      blockingCount,
      warningCount,
      issues,
    };
  }

  public verifySnapshotIntegrity(capaId: string): { valid: boolean; expected: string; actual: string } {
    const rec = this.records.get(capaId);
    if (!rec) {
      throw new AppError(404, 'AEP_CAPA_NOT_FOUND', 'Entri CAPA tidak ditemukan.');
    }
    const actual = this.computeSnapshot(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public create(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-capa-create'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.create', correlationId);
    const airportCode = actor.activeAirportCode ?? 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'aep-capa-create');

    const parsed = capaInputSchema.parse(rawInput ?? {});

    // Hard blocks for synthetic-only & honesty policy
    if (parsed.dataOrigin && parsed.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CAPA hanya diizinkan pada mode SYNTHETIC — EXERCISE ONLY.'
      );
    }
    if (parsed.isOfficialCgkData === true) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Klaim data resmi CGK ditolak pada mode NON-PRODUCTION SYNTHETIC ONLY.'
      );
    }
    if (parsed.fabricatedFindingsAllowed === true || parsed.fabricatedRootCauseAllowed === true) {
      throw new AppError(
        400,
        'FABRICATED_CONTENT_BLOCKED',
        'Temuan atau akar masalah fiktif dilarang pada modul CAPA.'
      );
    }
    if (parsed.skipIndependentVerification === true) {
      throw new AppError(
        400,
        'INDEPENDENT_VERIFICATION_MANDATORY',
        'Verifikasi manusia independen wajib dilakukan sebelum penutupan CAPA.'
      );
    }

    this.assertNoPromptInjection([
      parsed.title,
      parsed.findingSummary,
      parsed.picName,
      parsed.rootCauseAnalysis.rootCauseStatement,
      ...parsed.rootCauseAnalysis.contributingFactors,
      ...parsed.actionPlan.flatMap((a) => [a.description, a.ownerNote]),
    ]);

    // Validate Master Data references (Inc. 01)
    this.mustFindActiveMaster(actor, 'agency', parsed.picAgencyCode, correlationId);
    this.mustFindActiveMaster(actor, 'exercise_role', parsed.picRoleCode, correlationId);
    if (parsed.objectiveCode) {
      this.mustFindActiveMaster(actor, 'training_objective', parsed.objectiveCode, correlationId);
    }

    // Check duplicate action item IDs
    const seenItems = new Set<string>();
    for (const a of parsed.actionPlan) {
      if (a.itemId) {
        if (seenItems.has(a.itemId)) {
          throw new AppError(400, 'DUPLICATE_ACTION_ITEM_ID', `Duplikat itemId rencana tindakan: ${a.itemId}.`);
        }
        seenItems.add(a.itemId);
      }
    }

    // Lineage & confidentiality inheritance across Inc. 07 & Inc. 08
    let minConf: ConfidentialityLevel = 'L2_INTERNAL';
    let execGate = false;
    const raiseConf = (lvl: ConfidentialityLevel, reqExec?: boolean) => {
      if (confidentialityRank(lvl) > confidentialityRank(minConf)) minConf = lvl;
      if (reqExec || isRestrictedCapaConfidentiality(lvl)) execGate = true;
    };

    let {
      sourceEvaluationId,
      sourceEvaluationCode,
      sourceAarId,
      sourceAarCode,
      sourceFindingId,
      sourceAfiId,
      sourceRecommendationId,
      sourceEvidenceIds,
    } = parsed.lineage;

    const evidenceIdSet = new Set(sourceEvidenceIds);

    if (sourceEvaluationId) {
      const ev = this.evalService.getById(actor, sourceEvaluationId, correlationId);
      raiseConf(ev.confidentialityLevel, ev.requiresExecutiveApproval);
      sourceEvaluationId = ev.evaluationId;
      sourceEvaluationCode = ev.evaluationCode;
      for (const e of ev.payload.evidenceRefs) evidenceIdSet.add(e.evidenceId);
    }

    if (sourceAarId) {
      const aar = this.aarService.getById(actor, sourceAarId, correlationId);
      // STRICT: CAPA integrated with AAR MUST reference an APPROVED (finalized) AAR only!
      if (aar.status !== 'approved' || !aar.isFinalized) {
        throw new AppError(
          409,
          'AAR_NOT_APPROVED_FOR_CAPA',
          `CAPA hanya dapat ditautkan ke AAR yang telah disetujui/final (status saat ini: ${aar.status}).`
        );
      }
      raiseConf(aar.confidentialityLevel, aar.requiresExecutiveApproval);
      sourceAarId = aar.aarId;
      sourceAarCode = aar.aarCode;
      for (const e of aar.payload.evidenceReferences) evidenceIdSet.add(e.evidenceId);
    }

    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minConf)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan CAPA (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }
    const finalConf = parsed.confidentialityLevel ?? minConf;
    const finalExecGate = execGate || isRestrictedCapaConfidentiality(finalConf);

    const now = this.nowIso();
    const actionPlan: AepCapaActionItem[] = parsed.actionPlan.map((a) => ({
      itemId: a.itemId ?? makeId('capa_act'),
      kind: a.kind,
      description: a.description,
      ownerNote: a.ownerNote,
      completed: a.completed,
      isOperationalMandate: false,
    }));

    const payload: AepCapaPayload = {
      capaCode: parsed.capaCode,
      title: parsed.title,
      findingSummary: parsed.findingSummary,
      objectiveCode: parsed.objectiveCode,
      priority: parsed.priority,
      targetDueDate: parsed.targetDueDate,
      picUid: parsed.picUid,
      picName: parsed.picName,
      picAgencyCode: parsed.picAgencyCode,
      picRoleCode: parsed.picRoleCode,
      lineage: {
        sourceEvaluationId,
        sourceEvaluationCode,
        sourceAarId,
        sourceAarCode,
        sourceFindingId,
        sourceAfiId,
        sourceRecommendationId,
        sourceEvidenceIds: [...evidenceIdSet],
      },
      rootCauseAnalysis: {
        method: parsed.rootCauseAnalysis.method,
        rootCauseStatement: parsed.rootCauseAnalysis.rootCauseStatement,
        contributingFactors: [...parsed.rootCauseAnalysis.contributingFactors],
        verificationStatus: parsed.rootCauseAnalysis.verificationStatus,
        analyzedByUid: parsed.rootCauseAnalysis.analyzedByUid ?? (parsed.rootCauseAnalysis.rootCauseStatement ? actor.uid : null),
        analyzedByName: parsed.rootCauseAnalysis.analyzedByName ?? (parsed.rootCauseAnalysis.rootCauseStatement ? actor.displayName : null),
      },
      actionPlan,
      progressPercent: parsed.progressPercent,
      progressUpdates: [
        {
          updateId: makeId('capa_prog'),
          recordedAt: now,
          recordedByUid: actor.uid,
          recordedByName: actor.displayName,
          progressPercent: parsed.progressPercent,
          note: 'Entri CAPA dibuat pada register pemantauan sintetis.',
        },
      ],
      completionEvidence: [],
      effectivenessVerification: null,
    };

    const capaId = makeId('aep_capa');
    const snapshotSha256 = this.computeSnapshot({
      capaCode: payload.capaCode,
      version: 1,
      airportCode,
      confidentialityLevel: finalConf,
      payload,
    });

    const record: AepCapaRecord = {
      capaId,
      capaCode: payload.capaCode,
      schemaVersion: AEP_CAPA_SCHEMA_VERSION,
      version: 1,
      previousVersionId: null,
      airportCode,
      confidentialityLevel: finalConf,
      requiresExecutiveApproval: finalExecGate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isOperationalMandate: false,
      independentVerificationRequired: true,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      disclaimer: AEP_CAPA_DISCLAIMER,
      honestyNotice: AEP_CAPA_HONESTY_NOTICE,
      status: 'open',
      payload,
      snapshotSha256,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      closedByUid: null,
      closedByName: null,
      closedAt: null,
      closureComment: '',
      reopenReason: '',
      cancelledReason: '',
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(capaId, record);
    this.recordAuditOrRollback(
      () => {
        this.records.delete(capaId);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.capa.created',
          capaCode: record.capaCode,
          sourceAarId,
          sourceEvaluationId,
          confidentialityLevel: finalConf,
          snapshotSha256,
        },
      }
    );
    return cloneRecord(record);
  }

  public importFromApprovedAar(
    actor: AuthenticatedPrincipal,
    aarId: string,
    opts: {
      picUid: string;
      picName: string;
      targetDueDate: string;
    },
    correlationId = 'aep-capa-import-aar'
  ): AepCapaRecord[] {
    this.assertCapability(actor, 'aep.capa.create', correlationId, aarId);
    const aar = this.aarService.getById(actor, aarId, correlationId);
    if (aar.status !== 'approved' || !aar.isFinalized) {
      throw new AppError(
        409,
        'AAR_NOT_APPROVED_FOR_CAPA',
        `Impor CAPA wajib berasal dari AAR berstatus approved/final (saat ini: ${aar.status}).`
      );
    }

    const created: AepCapaRecord[] = [];
    for (const [idx, rec] of aar.payload.recommendations.entries()) {
      const fId = rec.linkedFindingIds[0] ?? null;
      const aId = rec.linkedAfiIds[0] ?? null;
      const linkedFinding = fId ? aar.payload.findings.find((f) => f.findingId === fId) : undefined;
      const linkedAfi = aId ? aar.payload.areasForImprovement.find((a) => a.afiId === aId) : undefined;
      const evidenceIds = [
        ...(linkedFinding?.evidenceIds ?? []),
        ...(linkedAfi?.evidenceIds ?? []),
      ];

      const capa = this.create(
        actor,
        {
          capaCode: `CAPA-${aar.aarCode}-${String(idx + 1).padStart(2, '0')}`.slice(0, 64),
          title: rec.title,
          findingSummary: linkedFinding?.description ?? linkedAfi?.description ?? rec.correctiveActionSummary,
          objectiveCode: linkedFinding?.objectiveCode ?? linkedAfi?.objectiveCode ?? null,
          priority: rec.priority,
          targetDueDate: opts.targetDueDate,
          picUid: opts.picUid,
          picName: opts.picName,
          picAgencyCode: rec.ownerAgencyCode,
          picRoleCode: rec.ownerRoleCode,
          confidentialityLevel: aar.confidentialityLevel,
          dataOrigin: 'SYNTHETIC',
          isOfficialCgkData: false,
          lineage: {
            sourceEvaluationId: aar.payload.lineage.sourceEvaluationId,
            sourceEvaluationCode: aar.payload.lineage.sourceEvaluationCode,
            sourceAarId: aar.aarId,
            sourceAarCode: aar.aarCode,
            sourceFindingId: fId,
            sourceAfiId: aId,
            sourceRecommendationId: rec.actionId,
            sourceEvidenceIds: [...new Set(evidenceIds)],
          },
          rootCauseAnalysis: {
            method: 'pending_investigation',
            rootCauseStatement: '',
            contributingFactors: [],
            verificationStatus: 'PENDING_VERIFICATION',
            analyzedByUid: null,
            analyzedByName: null,
          },
          actionPlan: [
            {
              kind: 'corrective',
              description: rec.correctiveActionSummary,
              ownerNote: rec.verificationNote,
              completed: false,
            },
          ],
          progressPercent: 0,
        },
        correlationId
      );
      created.push(capa);
    }
    return created;
  }

  public updateRca(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawRca: unknown,
    correlationId = 'aep-capa-rca'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.update_progress', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (prev.status === 'closed' || prev.status === 'cancelled') {
      throw new AppError(409, 'CAPA_NOT_EDITABLE', `CAPA pada status '${prev.status}' bersifat immutable.`);
    }
    const parsed = rcaSchema.parse(rawRca ?? {});
    this.assertNoPromptInjection([parsed.rootCauseStatement, ...parsed.contributingFactors]);

    const payload: AepCapaPayload = {
      ...prev.payload,
      rootCauseAnalysis: {
        ...parsed,
        analyzedByUid: actor.uid,
        analyzedByName: actor.displayName,
      },
    };
    const nextStatus: AepCapaStatus = prev.status === 'open' ? 'in_progress' : prev.status;
    return this.commitUpdate(prev, nextStatus, payload, actor, 'aep.capa.rca_updated', correlationId);
  }

  public updateProgress(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawProgress: unknown,
    correlationId = 'aep-capa-progress'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.update_progress', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (prev.status === 'closed' || prev.status === 'cancelled') {
      throw new AppError(409, 'CAPA_NOT_EDITABLE', `CAPA pada status '${prev.status}' bersifat immutable.`);
    }
    const parsed = progressInputSchema.parse(rawProgress ?? {});
    this.assertNoPromptInjection([parsed.note]);

    const now = this.nowIso();
    const completedSet = new Set(parsed.completedItemIds ?? []);
    const actionPlan = parsed.completedItemIds
      ? prev.payload.actionPlan.map((item) => ({ ...item, completed: completedSet.has(item.itemId) }))
      : prev.payload.actionPlan;

    const update: AepCapaProgressUpdate = {
      updateId: makeId('capa_prog'),
      recordedAt: now,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      progressPercent: parsed.progressPercent,
      note: parsed.note,
    };

    const payload: AepCapaPayload = {
      ...prev.payload,
      actionPlan,
      progressPercent: parsed.progressPercent,
      progressUpdates: [...prev.payload.progressUpdates, update],
    };

    const nextStatus: AepCapaStatus =
      prev.status === 'open' || prev.status === 'reopened' ? 'in_progress' : prev.status;
    return this.commitUpdate(prev, nextStatus, payload, actor, 'aep.capa.progress_updated', correlationId);
  }

  public addCompletionEvidence(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawEvidence: unknown,
    correlationId = 'aep-capa-evidence'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.update_progress', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (prev.status === 'closed' || prev.status === 'cancelled') {
      throw new AppError(409, 'CAPA_NOT_EDITABLE', `CAPA pada status '${prev.status}' bersifat immutable.`);
    }
    const parsed = evidenceInputSchema.parse(rawEvidence ?? {});
    this.assertNoPromptInjection([parsed.label, parsed.summary, parsed.sourceRef]);

    const evId = parsed.evidenceId ?? makeId('capa_ev');
    if (prev.payload.completionEvidence.some((e) => e.evidenceId === evId)) {
      throw new AppError(400, 'DUPLICATE_EVIDENCE_ID', `Duplikat evidenceId: ${evId}.`);
    }

    const evItem: AepCapaEvidenceItem = {
      evidenceId: evId,
      label: parsed.label,
      summary: parsed.summary,
      sourceRef: parsed.sourceRef,
      capturedAt: this.nowIso(),
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      verifiedByHuman: parsed.verifiedByHuman,
    };

    const payload: AepCapaPayload = {
      ...prev.payload,
      completionEvidence: [...prev.payload.completionEvidence, evItem],
    };
    return this.commitUpdate(prev, prev.status, payload, actor, 'aep.capa.evidence_added', correlationId);
  }

  public submitForVerification(
    actor: AuthenticatedPrincipal,
    capaId: string,
    correlationId = 'aep-capa-submit-verify'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.update_progress', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (!canTransitionCapaStatus(prev.status, 'pending_verification')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi CAPA dari '${prev.status}' ke 'pending_verification' tidak diizinkan.`
      );
    }
    if (prev.payload.completionEvidence.length === 0) {
      throw new AppError(
        400,
        'COMPLETION_EVIDENCE_MISSING',
        'Bukti penyelesaian wajib dilampirkan sebelum diajukan ke verifikasi independen.'
      );
    }
    return this.commitUpdate(
      prev,
      'pending_verification',
      prev.payload,
      actor,
      'aep.capa.submitted_for_verification',
      correlationId
    );
  }

  public recordEffectivenessVerification(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawVerification: unknown,
    correlationId = 'aep-capa-verify'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.verify', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (prev.status !== 'pending_verification') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Verifikasi efektivitas hanya dapat dilakukan saat status 'pending_verification' (saat ini: ${prev.status}).`
      );
    }
    const parsed = verificationInputSchema.parse(rawVerification ?? {});
    this.assertNoPromptInjection([parsed.methodSummary, parsed.followUpNote]);

    const evidenceUploaders = new Set(prev.payload.completionEvidence.map((e) => e.uploadedByUid));
    if (
      actor.uid === prev.payload.picUid ||
      actor.uid === prev.createdByUid ||
      evidenceUploaders.has(actor.uid)
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.capa.independence_violation' },
      });
      throw new AppError(
        403,
        'SOD_CAPA_INDEPENDENCE_VIOLATION',
        'Verifikator efektivitas CAPA wajib independen dari PIC, pembuat, dan pengunggah bukti penyelesaian.'
      );
    }

    const payload: AepCapaPayload = {
      ...prev.payload,
      completionEvidence: prev.payload.completionEvidence.map((e) => ({ ...e, verifiedByHuman: true })),
      effectivenessVerification: {
        verifiedByUid: actor.uid,
        verifiedByName: actor.displayName,
        verifiedAt: this.nowIso(),
        methodSummary: parsed.methodSummary,
        outcome: parsed.outcome,
        followUpNote: parsed.followUpNote,
        isIndependentFromPic: true,
      },
    };

    const nextStatus: AepCapaStatus =
      parsed.outcome === 'not_effective' || parsed.outcome === 'partially_effective'
        ? 'in_progress'
        : 'pending_verification';

    return this.commitUpdate(
      prev,
      nextStatus,
      payload,
      actor,
      `aep.capa.effectiveness_${parsed.outcome}`,
      correlationId
    );
  }

  public closeCapa(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawClose: unknown,
    correlationId = 'aep-capa-close'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.close', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (!canTransitionCapaStatus(prev.status, 'closed')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `CAPA pada status '${prev.status}' tidak dapat ditutup.`
      );
    }
    const parsed = closeInputSchema.parse(rawClose ?? {});
    this.assertNoPromptInjection([parsed.comment]);

    // Independence & SoD check
    const evidenceUploaders = new Set(prev.payload.completionEvidence.map((e) => e.uploadedByUid));
    if (
      actor.uid === prev.payload.picUid ||
      actor.uid === prev.createdByUid ||
      evidenceUploaders.has(actor.uid)
    ) {
      throw new AppError(
        403,
        'SOD_CAPA_INDEPENDENCE_VIOLATION',
        'Penutup CAPA wajib independen dari PIC, pembuat, dan pengunggah bukti penyelesaian.'
      );
    }

    // Executive gate for L3/L4
    if (
      prev.requiresExecutiveApproval &&
      !hasAepCapaCapability(actor, 'aep.capa.close_executive')
    ) {
      throw new AppError(
        403,
        'EXECUTIVE_APPROVAL_REQUIRED',
        'Penutupan CAPA berklasifikasi L3/L4 wajib disetujui pejabat eksekutif (department_head / system_administrator).'
      );
    }

    const readiness = validateCapaClosureReadiness(prev.payload);
    const blocking = readiness.filter((i) => i.severity === 'blocking');
    if (blocking.length > 0) {
      throw new AppError(
        400,
        'CAPA_NOT_READY_FOR_CLOSURE',
        `CAPA belum siap ditutup (${blocking.length} penghambat): ${blocking[0].message}`
      );
    }

    const now = this.nowIso();
    const updated: AepCapaRecord = {
      ...prev,
      status: 'closed',
      closedByUid: actor.uid,
      closedByName: actor.displayName,
      closedAt: now,
      closureComment: parsed.comment,
      updatedAt: now,
    };

    this.records.set(capaId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(capaId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.capa.closed',
          verifiedByUid: prev.payload.effectivenessVerification?.verifiedByUid ?? null,
          closureComment: parsed.comment,
        },
      }
    );
    return cloneRecord(updated);
  }

  public reopenCapa(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawReason: unknown,
    correlationId = 'aep-capa-reopen'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.reopen', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (!canTransitionCapaStatus(prev.status, 'reopened')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Hanya CAPA berstatus closed yang dapat dibuka kembali (saat ini: ${prev.status}).`
      );
    }
    const parsed = reasonInputSchema.parse(rawReason ?? {});
    this.assertNoPromptInjection([parsed.reason]);

    const now = this.nowIso();
    const payload: AepCapaPayload = {
      ...prev.payload,
      effectivenessVerification: null,
    };
    const updated: AepCapaRecord = {
      ...prev,
      status: 'reopened',
      payload,
      snapshotSha256: this.computeSnapshot({
        capaCode: prev.capaCode,
        version: prev.version,
        airportCode: prev.airportCode,
        confidentialityLevel: prev.confidentialityLevel,
        payload,
      }),
      reopenReason: parsed.reason,
      closedByUid: null,
      closedByName: null,
      closedAt: null,
      updatedAt: now,
    };

    this.records.set(capaId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(capaId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.capa.reopened', reason: parsed.reason },
      }
    );
    return cloneRecord(updated);
  }

  public cancelCapa(
    actor: AuthenticatedPrincipal,
    capaId: string,
    rawReason: unknown,
    correlationId = 'aep-capa-cancel'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.cancel', correlationId, capaId);
    const prev = this.mustGetRecord(actor, capaId, correlationId);
    if (!canTransitionCapaStatus(prev.status, 'cancelled')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `CAPA pada status '${prev.status}' tidak dapat dibatalkan.`
      );
    }
    const parsed = reasonInputSchema.parse(rawReason ?? {});
    this.assertNoPromptInjection([parsed.reason]);

    const now = this.nowIso();
    const updated: AepCapaRecord = {
      ...prev,
      status: 'cancelled',
      cancelledReason: parsed.reason,
      updatedAt: now,
    };

    this.records.set(capaId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(capaId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_capa',
        resourceId: capaId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.capa.cancelled', reason: parsed.reason },
      }
    );
    return cloneRecord(updated);
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    capaId: string,
    correlationId = 'aep-capa-version'
  ): AepCapaRecord {
    this.assertCapability(actor, 'aep.capa.create', correlationId, capaId);
    const base = this.mustGetRecord(actor, capaId, correlationId);
    if (base.status !== 'closed') {
      throw new AppError(
        409,
        'VERSION_REQUIRES_CLOSED',
        'Versi baru CAPA hanya dapat dibuat dari rekaman berstatus closed.'
      );
    }

    const newId = makeId('aep_capa');
    const nextVersion = base.version + 1;
    const now = this.nowIso();
    const payload: AepCapaPayload = {
      ...cloneRecord(base.payload),
      effectivenessVerification: null,
    };
    const next: AepCapaRecord = {
      ...cloneRecord(base),
      capaId: newId,
      version: nextVersion,
      previousVersionId: base.capaId,
      status: 'open',
      payload,
      snapshotSha256: this.computeSnapshot({
        capaCode: base.capaCode,
        version: nextVersion,
        airportCode: base.airportCode,
        confidentialityLevel: base.confidentialityLevel,
        payload,
      }),
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      closedByUid: null,
      closedByName: null,
      closedAt: null,
      closureComment: '',
      reopenReason: '',
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(newId, next);
    this.recordAuditOrRollback(
      () => {
        this.records.delete(newId);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: base.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_capa',
        resourceId: newId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.capa.version_created',
          previousVersionId: base.capaId,
          version: nextVersion,
        },
      }
    );
    return cloneRecord(next);
  }

  public exportCsv(
    actor: AuthenticatedPrincipal,
    correlationId = 'aep-capa-export'
  ): string {
    this.assertCapability(actor, 'aep.capa.export', correlationId);
    const items = this.list(actor, {}, correlationId);
    const now = this.nowIso();
    const rows = [
      [
        'capa_code',
        'version',
        'status',
        'overdue_state',
        'priority',
        'target_due_date',
        'pic_name',
        'progress_percent',
        'source_aar',
        'source_eval',
        'rca_status',
        'evidence_count',
        'effectiveness_outcome',
        'title',
      ].join(','),
    ];
    for (const r of items) {
      rows.push(
        [
          csvSafeCell(r.capaCode),
          csvSafeCell(r.version),
          csvSafeCell(r.status),
          csvSafeCell(computeCapaOverdueState(r, now)),
          csvSafeCell(r.payload.priority),
          csvSafeCell(r.payload.targetDueDate),
          csvSafeCell(r.payload.picName),
          csvSafeCell(r.payload.progressPercent),
          csvSafeCell(r.payload.lineage.sourceAarCode ?? ''),
          csvSafeCell(r.payload.lineage.sourceEvaluationCode ?? ''),
          csvSafeCell(r.payload.rootCauseAnalysis.verificationStatus),
          csvSafeCell(r.payload.completionEvidence.length),
          csvSafeCell(r.payload.effectivenessVerification?.outcome ?? 'pending_verification'),
          csvSafeCell(r.payload.title),
        ].join(',')
      );
    }
    return rows.join('\n');
  }

  private commitUpdate(
    prev: AepCapaRecord,
    nextStatus: AepCapaStatus,
    payload: AepCapaPayload,
    actor: AuthenticatedPrincipal,
    aepAction: string,
    correlationId: string
  ): AepCapaRecord {
    const now = this.nowIso();
    const updated: AepCapaRecord = {
      ...prev,
      status: nextStatus,
      payload,
      snapshotSha256: this.computeSnapshot({
        capaCode: prev.capaCode,
        version: prev.version,
        airportCode: prev.airportCode,
        confidentialityLevel: prev.confidentialityLevel,
        payload,
      }),
      updatedAt: now,
    };
    this.records.set(prev.capaId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(prev.capaId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_capa',
        resourceId: prev.capaId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction, status: nextStatus, progressPercent: payload.progressPercent },
      }
    );
    return cloneRecord(updated);
  }
}
