/**
 * ARFF CORE — CR-AEP-001 Increment 08
 * Isolated After Action Report (AAR) Service.
 *
 * Integrates read-only with ALL Increment 01–07 modules:
 * - Inc. 01 AepMasterDataService (active exercise_type, training_objective, evaluation_criteria, agency, exercise_role)
 * - Inc. 02 AepScenarioBuilderService (linked scenario lineage & confidentiality inheritance)
 * - Inc. 03 AepScenarioGeneratorService (optional linked generator draft lineage)
 * - Inc. 04 AepMselService (linked MSEL timeline & confidentiality inheritance)
 * - Inc. 05 AepTabletopSimService (linked TTX session -> imports deliveries/responses/observer notes as evidence)
 * - Inc. 06 AepCoordinationService (linked coordination plan -> imports coordination log as evidence)
 * - Inc. 07 AepEvaluationService (linked evaluation -> imports evidence refs, qualitative results, strengths, AFIs, findings)
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; auto-scoring, weighted rubrics, auto-narrative, fabricated findings HARD BLOCKED
 * - Human approval mandatory before finalization (isFinalized strictly true only when status === 'approved')
 * - Evidence traceability: observed results, strengths, AFIs, findings require valid evidenceId; recommendations require finding/AFI link
 * - RBAC, airport scope, confidentiality inheritance/isolation, SoD, executive approval gate for L3/L4
 * - Immutable versioning & archive, SHA-256 snapshot integrity, mandatory AuditService rollback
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
  AEP_AAR_DISCLAIMER,
  AEP_AAR_NO_SCORE_NOTICE,
  AEP_AAR_SCHEMA_VERSION,
  canTransitionAarStatus,
  hasAepAarCapability,
  isRestrictedAarConfidentiality,
  validateAarCompleteness,
  type AepAarAfiItem,
  type AepAarCapability,
  type AepAarEvalResultItem,
  type AepAarEvidenceRef,
  type AepAarFindingItem,
  type AepAarPayload,
  type AepAarRecord,
  type AepAarStatus,
  type AepAarStrengthItem,
  type AepAarValidationIssue,
} from '../../../shared/aepAar.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import type { AepScenarioGeneratorService } from './aepScenarioGeneratorService.ts';
import type { AepMselService } from './aepMselService.ts';
import type { AepTabletopSimService } from './aepTabletopSimService.ts';
import type { AepCoordinationService } from './aepCoordinationService.ts';
import type { AepEvaluationService } from './aepEvaluationService.ts';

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

const sourceVerSchema = z.enum([
  'VERIFIED_PUBLIC_STANDARD',
  'PENDING_VERIFICATION',
  'SYNTHETIC_PLACEHOLDER',
]);

const qualRatingSchema = z.enum([
  'demonstrated_observed',
  'partially_observed',
  'not_observed',
  'pending_verification',
]);

const severitySchema = z.enum([
  'informational',
  'minor',
  'major',
  'critical_safety_concern',
]);

const evidenceSchema = z.object({
  evidenceId: codeSchema,
  sourceModule: z.enum([
    'inc01_master_data',
    'inc02_scenario_builder',
    'inc03_scenario_generator',
    'inc04_msel',
    'inc05_tabletop_sim',
    'inc06_coordination',
    'inc07_evaluation',
    'manual_human_record',
  ]),
  sourceRefId: z.string().trim().min(2).max(80),
  label: z.string().trim().min(2).max(160),
  summary: z.string().trim().min(3).max(600),
  capturedAt: z.string().trim().min(8).max(40).optional(),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  verifiedByHuman: z.boolean().default(false),
});

const execSummarySchema = z.object({
  purpose: z.string().trim().min(5).max(800),
  scopeSummary: z.string().trim().min(5).max(800),
  overallHumanSynthesis: z.string().trim().min(10).max(1600),
  limitationsNote: z.string().trim().min(5).max(800),
});

const overviewObjectiveSchema = z.object({
  objectiveCode: codeSchema,
  objectiveLabel: z.string().trim().min(2).max(180).optional(),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
});

const overviewSchema = z.object({
  exerciseCode: codeSchema,
  exerciseTitle: z.string().trim().min(3).max(200),
  exerciseTypeCode: codeSchema,
  syntheticLocationLabel: z.string().trim().min(3).max(200),
  syntheticDateLabel: z.string().trim().min(3).max(120),
  participatingAgencyCodes: z.array(codeSchema).min(1),
  objectives: z.array(overviewObjectiveSchema).default([]),
});

const timelineSchema = z.object({
  timelineId: codeSchema.optional(),
  eventId: codeSchema,
  phaseLabel: z.string().trim().min(2).max(140),
  milestoneSummary: z.string().trim().min(3).max(600),
  observedSimElapsedSeconds: z.number().int().min(0).max(86400).nullable().default(null),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  evidenceIds: z.array(codeSchema).default([]),
});

const evalResultSchema = z.object({
  resultId: codeSchema.optional(),
  objectiveCode: codeSchema,
  objectiveLabel: z.string().trim().min(2).max(180).optional(),
  criteriaCode: codeSchema.nullable().default(null),
  qualitativeRating: qualRatingSchema,
  humanRationale: z.string().trim().min(3).max(800),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  evidenceIds: z.array(codeSchema).default([]),
});

const strengthSchema = z.object({
  strengthId: codeSchema.optional(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(800),
  objectiveCode: codeSchema.nullable().default(null),
  evidenceIds: z.array(codeSchema).default([]),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
});

const afiSchema = z.object({
  afiId: codeSchema.optional(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(800),
  objectiveCode: codeSchema.nullable().default(null),
  suggestedFocusArea: z.string().trim().max(400).default(''),
  evidenceIds: z.array(codeSchema).default([]),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
});

const findingSchema = z.object({
  findingId: codeSchema.optional(),
  severity: severitySchema.default('minor'),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(800),
  objectiveCode: codeSchema.nullable().default(null),
  criteriaCode: codeSchema.nullable().default(null),
  evidenceIds: z.array(codeSchema).default([]),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
});

const recommendationSchema = z.object({
  actionId: codeSchema.optional(),
  title: z.string().trim().min(3).max(180),
  correctiveActionSummary: z.string().trim().min(5).max(800),
  linkedFindingIds: z.array(codeSchema).default([]),
  linkedAfiIds: z.array(codeSchema).default([]),
  ownerAgencyCode: codeSchema,
  ownerRoleCode: codeSchema,
  priority: z.enum(['informational', 'low', 'medium', 'high']).default('medium'),
  targetWindowLabel: z.string().trim().min(2).max(120).default('PENDING_MGMT_DECISION'),
  verificationNote: z.string().trim().max(400).default(''),
  actionStatus: z
    .enum(['proposed_human_review', 'deferred_pending_source', 'accepted_for_planning'])
    .default('proposed_human_review'),
});

const lineageSchema = z.object({
  sourceMasterRefCodes: z.array(codeSchema).default([]),
  sourceScenarioId: z.string().trim().max(80).nullable().default(null),
  sourceScenarioCode: z.string().trim().max(80).nullable().default(null),
  sourceGeneratorDraftId: z.string().trim().max(80).nullable().default(null),
  sourceMselId: z.string().trim().max(80).nullable().default(null),
  sourceMselCode: z.string().trim().max(80).nullable().default(null),
  sourceTtxSessionId: z.string().trim().max(80).nullable().default(null),
  sourceTtxSessionCode: z.string().trim().max(80).nullable().default(null),
  sourceCoordPlanId: z.string().trim().max(80).nullable().default(null),
  sourceCoordPlanCode: z.string().trim().max(80).nullable().default(null),
  sourceEvaluationId: z.string().trim().max(80).nullable().default(null),
  sourceEvaluationCode: z.string().trim().max(80).nullable().default(null),
});

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const aarInputSchema = z.object({
  aarCode: codeSchema,
  title: z.string().trim().min(4).max(200),
  preparedByUnitLabel: z.string().trim().min(3).max(180).default('Tim Evaluasi Latihan ARFF (Sintetis)'),
  confidentialityLevel: confidentialitySchema.optional(),
  dataOrigin: z.string().trim().optional(),
  isOfficialCgkData: z.boolean().optional(),
  autoScoringEnabled: z.boolean().optional(),
  weightedRubricEnabled: z.boolean().optional(),
  autoNarrativeGenerated: z.boolean().optional(),
  numericScoreRequested: z.boolean().optional(),
  fabricatedFindingsAllowed: z.boolean().optional(),
  skipHumanApproval: z.boolean().optional(),
  lineage: lineageSchema.default({
    sourceMasterRefCodes: [],
    sourceScenarioId: null,
    sourceScenarioCode: null,
    sourceGeneratorDraftId: null,
    sourceMselId: null,
    sourceMselCode: null,
    sourceTtxSessionId: null,
    sourceTtxSessionCode: null,
    sourceCoordPlanId: null,
    sourceCoordPlanCode: null,
    sourceEvaluationId: null,
    sourceEvaluationCode: null,
  }),
  executiveSummary: execSummarySchema,
  exerciseOverview: overviewSchema,
  timeline: z.array(timelineSchema).default([]),
  evaluationResults: z.array(evalResultSchema).default([]),
  strengths: z.array(strengthSchema).default([]),
  areasForImprovement: z.array(afiSchema).default([]),
  findings: z.array(findingSchema).default([]),
  evidenceReferences: z.array(evidenceSchema).default([]),
  recommendations: z.array(recommendationSchema).default([]),
  autoImportSourceEvidence: z.boolean().default(true),
  autoImportEvaluationItems: z.boolean().default(true),
});

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(800),
});

export interface AepAarServiceDependencies {
  readonly masterData: AepMasterDataService;
  readonly scenarioBuilder: AepScenarioBuilderService;
  readonly scenarioGenerator: AepScenarioGeneratorService;
  readonly mselService: AepMselService;
  readonly ttxService: AepTabletopSimService;
  readonly coordService: AepCoordinationService;
  readonly evalService: AepEvaluationService;
}

export class AepAarService {
  private readonly records = new Map<string, AepAarRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly scenarioBuilder: AepScenarioBuilderService;
  private readonly scenarioGenerator: AepScenarioGeneratorService;
  private readonly mselService: AepMselService;
  private readonly ttxService: AepTabletopSimService;
  private readonly coordService: AepCoordinationService;
  private readonly evalService: AepEvaluationService;

  constructor(audit: AuditService, deps: AepAarServiceDependencies) {
    this.audit = audit;
    this.masterData = deps.masterData;
    this.scenarioBuilder = deps.scenarioBuilder;
    this.scenarioGenerator = deps.scenarioGenerator;
    this.mselService = deps.mselService;
    this.ttxService = deps.ttxService;
    this.coordService = deps.coordService;
    this.evalService = deps.evalService;
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepAarCapability,
    correlationId: string,
    resourceId?: string
  ): void {
    if (!hasAepAarCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode ?? 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_aar',
        resourceId: resourceId ?? 'aep-aar',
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
        resourceType: 'aep_aar',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.aar.airport_scope_denied', targetAirport: airportCode },
      });
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', `Akses ke AAR bandara ${airportCode} ditolak.`);
    }
  }

  private mustGetRecord(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId: string
  ): AepAarRecord {
    const rec = this.records.get(aarId);
    if (!rec) {
      throw new AppError(404, 'AEP_AAR_NOT_FOUND', 'After Action Report (AAR) tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, aarId);
    if (
      isRestrictedAarConfidentiality(rec.confidentialityLevel) &&
      !hasAepAarCapability(actor, 'aep.aar.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.aar.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'AAR berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return rec;
  }

  private labelFromMaster(rec: AepMasterRecord): string {
    if ('title' in rec && typeof rec.title === 'string') return rec.title;
    if ('name' in rec && typeof rec.name === 'string') return rec.name;
    return rec.code;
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
          'Konten AAR mengandung pola prompt-injection atau script tag yang dilarang.'
        );
      }
    }
  }

  private assertUniqueIds(ids: readonly string[], code: string, label: string): void {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) {
        throw new AppError(400, code, `Duplikat ${label}: ${id}.`);
      }
      seen.add(id);
    }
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
        `Mutasi AAR dibatalkan karena pencatatan audit gagal: ${err instanceof Error ? err.message : 'unknown'}.`
      );
    }
  }

  private normalizeAndValidatePayload(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId: string,
    inheritedMinConf: ConfidentialityLevel = 'L2_INTERNAL'
  ): {
    payload: AepAarPayload;
    confidentialityLevel: ConfidentialityLevel;
    requiresExecutiveApproval: boolean;
  } {
    const parsed = aarInputSchema.parse(rawInput ?? {});

    // Hard blocks for synthetic-only, human-approval-only, zero-fabricated-score/finding policy
    if (parsed.dataOrigin && parsed.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'AAR hanya diizinkan pada mode SYNTHETIC — EXERCISE ONLY.'
      );
    }
    if (parsed.isOfficialCgkData === true) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Klaim data resmi CGK ditolak pada mode NON-PRODUCTION SYNTHETIC ONLY.'
      );
    }
    if (parsed.autoScoringEnabled === true || parsed.weightedRubricEnabled === true || parsed.numericScoreRequested === true) {
      throw new AppError(
        400,
        'AUTO_SCORING_NOT_ALLOWED',
        'Skor numerik, bobot persentase, dan penilaian otomatis dilarang pada AAR.'
      );
    }
    if (parsed.autoNarrativeGenerated === true || parsed.fabricatedFindingsAllowed === true) {
      throw new AppError(
        400,
        'FABRICATED_CONTENT_BLOCKED',
        'Narasi otomatis atau temuan fiktif dilarang pada AAR berbasis bukti.'
      );
    }
    if (parsed.skipHumanApproval === true) {
      throw new AppError(
        400,
        'HUMAN_APPROVAL_MANDATORY',
        'Finalisasi AAR wajib melalui persetujuan manusia (human approval).'
      );
    }

    // Validate prompt injection across user text
    const textsToCheck: string[] = [
      parsed.title,
      parsed.preparedByUnitLabel,
      parsed.executiveSummary.purpose,
      parsed.executiveSummary.scopeSummary,
      parsed.executiveSummary.overallHumanSynthesis,
      parsed.executiveSummary.limitationsNote,
      parsed.exerciseOverview.exerciseTitle,
      parsed.exerciseOverview.syntheticLocationLabel,
      ...parsed.evidenceReferences.flatMap((e) => [e.label, e.summary]),
      ...parsed.timeline.flatMap((t) => [t.phaseLabel, t.milestoneSummary]),
      ...parsed.evaluationResults.map((r) => r.humanRationale),
      ...parsed.strengths.flatMap((s) => [s.title, s.description]),
      ...parsed.areasForImprovement.flatMap((a) => [a.title, a.description, a.suggestedFocusArea]),
      ...parsed.findings.flatMap((f) => [f.title, f.description]),
      ...parsed.recommendations.flatMap((r) => [r.title, r.correctiveActionSummary, r.verificationNote]),
    ];
    this.assertNoPromptInjection(textsToCheck);

    // Validate Master Data references (Inc. 01)
    this.mustFindActiveMaster(actor, 'exercise_type', parsed.exerciseOverview.exerciseTypeCode, correlationId);
    for (const agCode of parsed.exerciseOverview.participatingAgencyCodes) {
      this.mustFindActiveMaster(actor, 'agency', agCode, correlationId);
    }
    const resolvedObjectives = parsed.exerciseOverview.objectives.map((obj) => {
      const m = this.mustFindActiveMaster(actor, 'training_objective', obj.objectiveCode, correlationId);
      return {
        objectiveCode: obj.objectiveCode,
        objectiveLabel: obj.objectiveLabel ?? this.labelFromMaster(m),
        sourceVerificationStatus: obj.sourceVerificationStatus,
      };
    });
    for (const rec of parsed.recommendations) {
      this.mustFindActiveMaster(actor, 'agency', rec.ownerAgencyCode, correlationId);
      this.mustFindActiveMaster(actor, 'exercise_role', rec.ownerRoleCode, correlationId);
    }

    // Check duplicate explicit IDs
    this.assertUniqueIds(parsed.evidenceReferences.map((e) => e.evidenceId), 'DUPLICATE_EVIDENCE_ID', 'evidenceId');
    this.assertUniqueIds(
      parsed.findings.map((f) => f.findingId).filter((v): v is string => Boolean(v)),
      'DUPLICATE_FINDING_ID',
      'findingId'
    );
    this.assertUniqueIds(
      parsed.recommendations.map((r) => r.actionId).filter((v): v is string => Boolean(v)),
      'DUPLICATE_ACTION_ID',
      'actionId'
    );

    // Lineage integration & confidentiality inheritance across Inc. 02–07
    let minConf: ConfidentialityLevel = inheritedMinConf;
    let execGate = isRestrictedAarConfidentiality(minConf);
    const raiseConf = (level: ConfidentialityLevel, reqExec?: boolean) => {
      if (confidentialityRank(level) > confidentialityRank(minConf)) {
        minConf = level;
      }
      if (reqExec || isRestrictedAarConfidentiality(level)) {
        execGate = true;
      }
    };

    const nowIso = new Date().toISOString();
    const evidenceMap = new Map<string, AepAarEvidenceRef>();
    for (const ev of parsed.evidenceReferences) {
      evidenceMap.set(ev.evidenceId, {
        evidenceId: ev.evidenceId,
        sourceModule: ev.sourceModule,
        sourceRefId: ev.sourceRefId,
        label: ev.label,
        summary: ev.summary,
        capturedAt: ev.capturedAt ?? nowIso,
        sourceVerificationStatus: ev.sourceVerificationStatus,
        verifiedByHuman: ev.verifiedByHuman,
      });
    }

    const evalResultsMap = new Map<string, AepAarEvalResultItem>();
    for (const er of parsed.evaluationResults) {
      const m = this.mustFindActiveMaster(actor, 'training_objective', er.objectiveCode, correlationId);
      if (er.criteriaCode) {
        this.mustFindActiveMaster(actor, 'evaluation_criteria', er.criteriaCode, correlationId);
      }
      const rid = er.resultId ?? makeId('aar_er');
      evalResultsMap.set(rid, {
        resultId: rid,
        objectiveCode: er.objectiveCode,
        objectiveLabel: er.objectiveLabel ?? this.labelFromMaster(m),
        criteriaCode: er.criteriaCode,
        qualitativeRating: er.qualitativeRating,
        humanRationale: er.humanRationale,
        sourceVerificationStatus: er.sourceVerificationStatus,
        evidenceIds: [...er.evidenceIds],
      });
    }

    const strengthsList: AepAarStrengthItem[] = parsed.strengths.map((s) => ({
      strengthId: s.strengthId ?? makeId('aar_str'),
      title: s.title,
      description: s.description,
      objectiveCode: s.objectiveCode,
      evidenceIds: [...s.evidenceIds],
      sourceVerificationStatus: s.sourceVerificationStatus,
    }));

    const afisList: AepAarAfiItem[] = parsed.areasForImprovement.map((a) => ({
      afiId: a.afiId ?? makeId('aar_afi'),
      title: a.title,
      description: a.description,
      objectiveCode: a.objectiveCode,
      suggestedFocusArea: a.suggestedFocusArea,
      evidenceIds: [...a.evidenceIds],
      sourceVerificationStatus: a.sourceVerificationStatus,
    }));

    const findingsList: AepAarFindingItem[] = parsed.findings.map((f) => ({
      findingId: f.findingId ?? makeId('aar_fnd'),
      severity: f.severity,
      title: f.title,
      description: f.description,
      objectiveCode: f.objectiveCode,
      criteriaCode: f.criteriaCode,
      evidenceIds: [...f.evidenceIds],
      sourceVerificationStatus: f.sourceVerificationStatus,
    }));

    let {
      sourceScenarioId,
      sourceScenarioCode,
      sourceGeneratorDraftId,
      sourceMselId,
      sourceMselCode,
      sourceTtxSessionId,
      sourceTtxSessionCode,
      sourceCoordPlanId,
      sourceCoordPlanCode,
      sourceEvaluationId,
      sourceEvaluationCode,
    } = parsed.lineage;

    if (sourceScenarioId) {
      const scn = this.scenarioBuilder.getById(actor, sourceScenarioId, correlationId);
      raiseConf(scn.confidentialityLevel, scn.requiresExecutiveApproval);
      sourceScenarioId = scn.scenarioId;
      sourceScenarioCode = scn.scenarioCode;
    }

    if (sourceGeneratorDraftId) {
      const gen = this.scenarioGenerator.getById(actor, sourceGeneratorDraftId, correlationId);
      raiseConf(gen.confidentialityLevel);
      sourceGeneratorDraftId = gen.generationId;
    }

    if (sourceMselId) {
      const msel = this.mselService.getById(actor, sourceMselId, correlationId);
      raiseConf(msel.confidentialityLevel, msel.requiresExecutiveApproval);
      sourceMselId = msel.mselId;
      sourceMselCode = msel.mselCode;
    }

    if (sourceTtxSessionId) {
      const ttx = this.ttxService.getById(actor, sourceTtxSessionId, correlationId);
      raiseConf(ttx.confidentialityLevel, ttx.requiresExecutiveApproval);
      sourceTtxSessionId = ttx.sessionId;
      sourceTtxSessionCode = ttx.sessionCode;
      if (parsed.autoImportSourceEvidence) {
        for (const n of ttx.observerNotes) {
          const evId = `EV-TTX-OBS-${n.noteId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              sourceModule: 'inc05_tabletop_sim',
              sourceRefId: n.noteId,
              label: n.evidenceRefLabel ?? `TTX-OBS-${n.noteId.slice(-6)}`,
              summary: n.observationText,
              capturedAt: n.recordedAt,
              sourceVerificationStatus: 'PENDING_VERIFICATION',
              verifiedByHuman: false,
            });
          }
        }
        for (const d of ttx.deliveries) {
          const evId = `EV-TTX-DEL-${d.deliveryId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              sourceModule: 'inc05_tabletop_sim',
              sourceRefId: d.deliveryId,
              label: `INJECT-${d.eventId}`,
              summary: `[${d.status}] ${d.injectMessage}`,
              capturedAt: d.deliveredAt,
              sourceVerificationStatus: 'PENDING_VERIFICATION',
              verifiedByHuman: false,
            });
          }
        }
        for (const r of ttx.responses) {
          const evId = `EV-TTX-RSP-${r.responseId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              sourceModule: 'inc05_tabletop_sim',
              sourceRefId: r.responseId,
              label: `RSP-${r.agencyCode}-${r.eventId}`,
              summary: r.decisionSummary,
              capturedAt: r.recordedAt,
              sourceVerificationStatus: 'PENDING_VERIFICATION',
              verifiedByHuman: false,
            });
          }
        }
      }
    }

    if (sourceCoordPlanId) {
      const crd = this.coordService.getById(actor, sourceCoordPlanId, correlationId);
      raiseConf(crd.confidentialityLevel, crd.requiresExecutiveApproval);
      sourceCoordPlanId = crd.planId;
      sourceCoordPlanCode = crd.planCode;
      if (parsed.autoImportSourceEvidence) {
        for (const log of crd.coordinationLog) {
          const evId = `EV-CRD-${log.logId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              sourceModule: 'inc06_coordination',
              sourceRefId: log.logId,
              label: `CRD-${log.fromAgencyCode}-${log.toAgencyCode}`,
              summary: log.messageSummary,
              capturedAt: log.recordedAt,
              sourceVerificationStatus: 'PENDING_VERIFICATION',
              verifiedByHuman: false,
            });
          }
        }
      }
    }

    if (sourceEvaluationId) {
      const evRec = this.evalService.getById(actor, sourceEvaluationId, correlationId);
      raiseConf(evRec.confidentialityLevel, evRec.requiresExecutiveApproval);
      sourceEvaluationId = evRec.evaluationId;
      sourceEvaluationCode = evRec.evaluationCode;

      if (parsed.autoImportSourceEvidence) {
        for (const e of evRec.payload.evidenceRefs) {
          if (!evidenceMap.has(e.evidenceId)) {
            evidenceMap.set(e.evidenceId, {
              evidenceId: e.evidenceId,
              sourceModule: 'inc07_evaluation',
              sourceRefId: `${evRec.evaluationCode}:${e.sourceRefId}`,
              label: e.label,
              summary: e.summary,
              capturedAt: e.capturedAt,
              sourceVerificationStatus: e.verifiedByHuman ? 'VERIFIED_PUBLIC_STANDARD' : 'PENDING_VERIFICATION',
              verifiedByHuman: e.verifiedByHuman,
            });
          }
        }
      }

      if (parsed.autoImportEvaluationItems) {
        for (const oa of evRec.payload.objectiveAssessments) {
          const rid = `EVR-${oa.assessmentId}`;
          if (!evalResultsMap.has(rid)) {
            evalResultsMap.set(rid, {
              resultId: rid,
              objectiveCode: oa.objectiveCode,
              objectiveLabel: oa.objectiveLabel,
              criteriaCode: null,
              qualitativeRating: oa.qualitativeRating,
              humanRationale: oa.evaluatorRationale,
              sourceVerificationStatus: oa.sourceVerificationStatus,
              evidenceIds: [...oa.evidenceIds],
            });
          }
        }
        const existingStr = new Set(strengthsList.map((s) => s.strengthId));
        const existingAfi = new Set(afisList.map((a) => a.afiId));
        const existingFnd = new Set(findingsList.map((f) => f.findingId));
        for (const f of evRec.payload.findings) {
          if (f.category === 'strength') {
            const id = `EVS-${f.findingId}`;
            if (!existingStr.has(id)) {
              strengthsList.push({
                strengthId: id,
                title: f.title,
                description: f.description,
                objectiveCode: f.objectiveCode,
                evidenceIds: [...f.evidenceIds],
                sourceVerificationStatus: f.sourceVerificationStatus,
              });
            }
          } else if (f.category === 'area_for_improvement') {
            const id = `EVA-${f.findingId}`;
            if (!existingAfi.has(id)) {
              afisList.push({
                afiId: id,
                title: f.title,
                description: f.description,
                objectiveCode: f.objectiveCode,
                suggestedFocusArea: f.suggestedFocusArea,
                evidenceIds: [...f.evidenceIds],
                sourceVerificationStatus: f.sourceVerificationStatus,
              });
            }
          } else {
            const id = `EVF-${f.findingId}`;
            if (!existingFnd.has(id)) {
              findingsList.push({
                findingId: id,
                severity: f.severity,
                title: f.title,
                description: f.description,
                objectiveCode: f.objectiveCode,
                criteriaCode: f.criteriaCode,
                evidenceIds: [...f.evidenceIds],
                sourceVerificationStatus: f.sourceVerificationStatus,
              });
            }
          }
        }
      }
    }

    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minConf)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan AAR (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }
    const finalConf: ConfidentialityLevel = parsed.confidentialityLevel ?? minConf;
    const finalExecGate = execGate || isRestrictedAarConfidentiality(finalConf);

    const payload: AepAarPayload = {
      aarCode: parsed.aarCode,
      title: parsed.title,
      preparedByUnitLabel: parsed.preparedByUnitLabel,
      lineage: {
        sourceMasterRefCodes: [...new Set([
          ...parsed.lineage.sourceMasterRefCodes,
          parsed.exerciseOverview.exerciseTypeCode,
          ...parsed.exerciseOverview.participatingAgencyCodes,
          ...resolvedObjectives.map((o) => o.objectiveCode),
        ])],
        sourceScenarioId,
        sourceScenarioCode,
        sourceGeneratorDraftId,
        sourceMselId,
        sourceMselCode,
        sourceTtxSessionId,
        sourceTtxSessionCode,
        sourceCoordPlanId,
        sourceCoordPlanCode,
        sourceEvaluationId,
        sourceEvaluationCode,
      },
      executiveSummary: parsed.executiveSummary,
      exerciseOverview: {
        ...parsed.exerciseOverview,
        objectives: resolvedObjectives,
      },
      timeline: parsed.timeline.map((t) => ({
        timelineId: t.timelineId ?? makeId('aar_tl'),
        eventId: t.eventId,
        phaseLabel: t.phaseLabel,
        milestoneSummary: t.milestoneSummary,
        observedSimElapsedSeconds: t.observedSimElapsedSeconds,
        sourceVerificationStatus: t.sourceVerificationStatus,
        evidenceIds: [...t.evidenceIds],
      })),
      evaluationResults: [...evalResultsMap.values()],
      strengths: strengthsList,
      areasForImprovement: afisList,
      findings: findingsList,
      evidenceReferences: [...evidenceMap.values()],
      recommendations: parsed.recommendations.map((r) => ({
        actionId: r.actionId ?? makeId('aar_act'),
        title: r.title,
        correctiveActionSummary: r.correctiveActionSummary,
        linkedFindingIds: [...r.linkedFindingIds],
        linkedAfiIds: [...r.linkedAfiIds],
        ownerAgencyCode: r.ownerAgencyCode,
        ownerRoleCode: r.ownerRoleCode,
        priority: r.priority,
        targetWindowLabel: r.targetWindowLabel,
        verificationNote: r.verificationNote,
        actionStatus: r.actionStatus,
        isOperationalMandate: false,
      })),
    };

    return { payload, confidentialityLevel: finalConf, requiresExecutiveApproval: finalExecGate };
  }

  public list(
    actor: AuthenticatedPrincipal,
    filter: { status?: AepAarStatus; search?: string } = {},
    correlationId = 'aep-aar-list'
  ): AepAarRecord[] {
    this.assertCapability(actor, 'aep.aar.read', correlationId);
    const canRestricted = hasAepAarCapability(actor, 'aep.aar.restricted_read');
    const q = (filter.search ?? '').trim().toLowerCase();
    const out: AepAarRecord[] = [];
    for (const rec of this.records.values()) {
      if (!actor.airportScope.includes(rec.airportCode)) continue;
      if (isRestrictedAarConfidentiality(rec.confidentialityLevel) && !canRestricted) continue;
      if (filter.status && rec.status !== filter.status) continue;
      if (q) {
        const hay = `${rec.aarCode} ${rec.payload.title} ${rec.payload.executiveSummary.overallHumanSynthesis}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-get'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.read', correlationId, aarId);
    return cloneRecord(this.mustGetRecord(actor, aarId, correlationId));
  }

  public validateRecord(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-validate'
  ): {
    aarId: string;
    validForSubmit: boolean;
    blockingCount: number;
    warningCount: number;
    issues: AepAarValidationIssue[];
  } {
    this.assertCapability(actor, 'aep.aar.read', correlationId, aarId);
    const rec = this.mustGetRecord(actor, aarId, correlationId);
    const issues = validateAarCompleteness(rec.payload);
    const blockingCount = issues.filter((i) => i.severity === 'blocking').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    return { aarId, validForSubmit: blockingCount === 0, blockingCount, warningCount, issues };
  }

  public verifySnapshotIntegrity(aarId: string): { valid: boolean; expected: string; actual: string } {
    const rec = this.records.get(aarId);
    if (!rec) {
      throw new AppError(404, 'AEP_AAR_NOT_FOUND', 'After Action Report (AAR) tidak ditemukan.');
    }
    const actual = canonicalSha256({
      aarCode: rec.aarCode,
      version: rec.version,
      airportCode: rec.airportCode,
      confidentialityLevel: rec.confidentialityLevel,
      payload: rec.payload,
    });
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public createDraft(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-aar-create'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.create', correlationId);
    const airportCode = actor.activeAirportCode ?? 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'aep-aar-create');

    const { payload, confidentialityLevel, requiresExecutiveApproval } =
      this.normalizeAndValidatePayload(actor, rawInput, correlationId);

    const aarId = makeId('aep_aar');
    const now = new Date().toISOString();
    const version = 1;
    const snapshotSha256 = canonicalSha256({
      aarCode: payload.aarCode,
      version,
      airportCode,
      confidentialityLevel,
      payload,
    });

    const record: AepAarRecord = {
      aarId,
      aarCode: payload.aarCode,
      schemaVersion: AEP_AAR_SCHEMA_VERSION,
      version,
      previousVersionId: null,
      airportCode,
      confidentialityLevel,
      requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      autoScoringEnabled: false,
      weightedRubricEnabled: false,
      autoNarrativeGenerated: false,
      humanApprovalRequired: true,
      isFinalized: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      disclaimer: AEP_AAR_DISCLAIMER,
      noScoreNotice: AEP_AAR_NO_SCORE_NOTICE,
      status: 'draft',
      payload,
      snapshotSha256,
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

    this.records.set(aarId, record);
    this.recordAuditOrRollback(
      () => {
        this.records.delete(aarId);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.aar.created',
          aarCode: record.aarCode,
          confidentialityLevel,
          evidenceCount: payload.evidenceReferences.length,
          findingCount: payload.findings.length,
          recommendationCount: payload.recommendations.length,
          snapshotSha256,
        },
      }
    );
    return cloneRecord(record);
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    aarId: string,
    rawInput: unknown,
    correlationId = 'aep-aar-update'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.edit', correlationId, aarId);
    const prev = this.mustGetRecord(actor, aarId, correlationId);
    if (prev.status !== 'draft') {
      throw new AppError(
        409,
        'AAR_NOT_EDITABLE',
        `AAR pada status '${prev.status}' bersifat immutable dan tidak dapat diubah.`
      );
    }

    const { payload, confidentialityLevel, requiresExecutiveApproval } =
      this.normalizeAndValidatePayload(actor, rawInput, correlationId, prev.confidentialityLevel);

    const now = new Date().toISOString();
    const snapshotSha256 = canonicalSha256({
      aarCode: payload.aarCode,
      version: prev.version,
      airportCode: prev.airportCode,
      confidentialityLevel,
      payload,
    });

    const updated: AepAarRecord = {
      ...prev,
      aarCode: payload.aarCode,
      confidentialityLevel,
      requiresExecutiveApproval,
      isFinalized: false,
      payload,
      snapshotSha256,
      updatedAt: now,
    };

    this.records.set(aarId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(aarId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.aar.updated',
          aarCode: updated.aarCode,
          snapshotSha256,
        },
      }
    );
    return cloneRecord(updated);
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-submit'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.submit', correlationId, aarId);
    const prev = this.mustGetRecord(actor, aarId, correlationId);
    if (!canTransitionAarStatus(prev.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status AAR dari '${prev.status}' ke 'in_review' tidak diizinkan.`
      );
    }

    const issues = validateAarCompleteness(prev.payload);
    const blocking = issues.filter((i) => i.severity === 'blocking');
    if (blocking.length > 0) {
      throw new AppError(
        400,
        'AAR_INCOMPLETE',
        `AAR belum memenuhi kelengkapan keterlacakan bukti (${blocking.length} penghambat): ${blocking[0].message}`
      );
    }

    const now = new Date().toISOString();
    const updated: AepAarRecord = {
      ...prev,
      status: 'in_review',
      isFinalized: false,
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };

    this.records.set(aarId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(aarId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.aar.submitted',
          warningCount: issues.filter((i) => i.severity === 'warning').length,
        },
      }
    );
    return cloneRecord(updated);
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    aarId: string,
    rawDecision: unknown,
    correlationId = 'aep-aar-review'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.approve', correlationId, aarId);
    const parsed = reviewSchema.parse(rawDecision ?? {});
    const prev = this.mustGetRecord(actor, aarId, correlationId);
    if (!canTransitionAarStatus(prev.status, parsed.decision)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `AAR pada status '${prev.status}' tidak dapat ditransisikan ke '${parsed.decision}'.`
      );
    }

    // Separation of Duties (SoD): creator/submitter cannot approve or reject own AAR
    if (actor.uid === prev.createdByUid || actor.uid === prev.submittedByUid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.aar.sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pembuat atau pengaju AAR tidak diizinkan menyetujui/menolak laporannya sendiri (SoD).'
      );
    }

    // Executive approval gate on L3/L4 records
    if (
      prev.requiresExecutiveApproval &&
      parsed.decision === 'approved' &&
      !hasAepAarCapability(actor, 'aep.aar.approve_executive')
    ) {
      throw new AppError(
        403,
        'EXECUTIVE_APPROVAL_REQUIRED',
        'AAR berklasifikasi L3/L4 wajib disetujui pejabat eksekutif (department_head / system_administrator).'
      );
    }

    const now = new Date().toISOString();
    const updated: AepAarRecord = {
      ...prev,
      status: parsed.decision,
      isFinalized: parsed.decision === 'approved',
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: parsed.comment,
      updatedAt: now,
    };

    this.records.set(aarId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(aarId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: parsed.decision === 'approved' ? 'aep.aar.approved_finalized' : 'aep.aar.rejected',
          reviewComment: parsed.comment,
          isFinalized: updated.isFinalized,
        },
      }
    );
    return cloneRecord(updated);
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-reopen'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.edit', correlationId, aarId);
    const prev = this.mustGetRecord(actor, aarId, correlationId);
    if (prev.status !== 'rejected' || !canTransitionAarStatus(prev.status, 'draft')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Hanya AAR berstatus rejected yang dapat dibuka kembali ke draft.'
      );
    }

    const updated: AepAarRecord = {
      ...prev,
      status: 'draft',
      isFinalized: false,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(aarId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(aarId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.aar.reopened' },
      }
    );
    return cloneRecord(updated);
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-version'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.create', correlationId, aarId);
    const base = this.mustGetRecord(actor, aarId, correlationId);
    if (base.status !== 'approved') {
      throw new AppError(
        409,
        'VERSION_REQUIRES_APPROVED',
        'Versi baru hanya dapat dibuat dari AAR berstatus approved.'
      );
    }

    const newId = makeId('aep_aar');
    const nextVersion = base.version + 1;
    const now = new Date().toISOString();
    const snapshotSha256 = canonicalSha256({
      aarCode: base.aarCode,
      version: nextVersion,
      airportCode: base.airportCode,
      confidentialityLevel: base.confidentialityLevel,
      payload: base.payload,
    });

    const next: AepAarRecord = {
      ...cloneRecord(base),
      aarId: newId,
      version: nextVersion,
      previousVersionId: base.aarId,
      status: 'draft',
      isFinalized: false,
      snapshotSha256,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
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
        resourceType: 'aep_aar',
        resourceId: newId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.aar.version_created',
          previousVersionId: base.aarId,
          version: nextVersion,
          snapshotSha256,
        },
      }
    );
    return cloneRecord(next);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    aarId: string,
    reason: string,
    correlationId = 'aep-aar-archive'
  ): AepAarRecord {
    this.assertCapability(actor, 'aep.aar.archive', correlationId, aarId);
    const prev = this.mustGetRecord(actor, aarId, correlationId);
    if (!canTransitionAarStatus(prev.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `AAR pada status '${prev.status}' tidak dapat diarsipkan.`
      );
    }

    const cleanReason = z.string().trim().min(3).max(600).parse(reason);
    const now = new Date().toISOString();
    const updated: AepAarRecord = {
      ...prev,
      status: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: cleanReason,
      updatedAt: now,
    };

    this.records.set(aarId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(aarId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_aar',
        resourceId: aarId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.aar.archived', reason: cleanReason },
      }
    );
    return cloneRecord(updated);
  }

  public exportAarCsv(
    actor: AuthenticatedPrincipal,
    aarId: string,
    correlationId = 'aep-aar-export'
  ): string {
    this.assertCapability(actor, 'aep.aar.export', correlationId, aarId);
    const rec = this.mustGetRecord(actor, aarId, correlationId);

    const rows: string[] = [
      [
        'aar_code',
        'version',
        'status',
        'is_finalized',
        'section',
        'item_id',
        'title_or_objective',
        'rating_or_priority',
        'source_verification',
        'evidence_ids',
        'detail',
      ].join(','),
    ];

    for (const er of rec.payload.evaluationResults) {
      rows.push(
        [
          csvSafeCell(rec.aarCode),
          csvSafeCell(rec.version),
          csvSafeCell(rec.status),
          csvSafeCell(rec.isFinalized),
          csvSafeCell('evaluation_result'),
          csvSafeCell(er.resultId),
          csvSafeCell(`${er.objectiveCode} - ${er.objectiveLabel}`),
          csvSafeCell(er.qualitativeRating),
          csvSafeCell(er.sourceVerificationStatus),
          csvSafeCell(er.evidenceIds.join('; ')),
          csvSafeCell(er.humanRationale),
        ].join(',')
      );
    }

    for (const st of rec.payload.strengths) {
      rows.push(
        [
          csvSafeCell(rec.aarCode),
          csvSafeCell(rec.version),
          csvSafeCell(rec.status),
          csvSafeCell(rec.isFinalized),
          csvSafeCell('strength'),
          csvSafeCell(st.strengthId),
          csvSafeCell(st.title),
          csvSafeCell('strength'),
          csvSafeCell(st.sourceVerificationStatus),
          csvSafeCell(st.evidenceIds.join('; ')),
          csvSafeCell(st.description),
        ].join(',')
      );
    }

    for (const afi of rec.payload.areasForImprovement) {
      rows.push(
        [
          csvSafeCell(rec.aarCode),
          csvSafeCell(rec.version),
          csvSafeCell(rec.status),
          csvSafeCell(rec.isFinalized),
          csvSafeCell('area_for_improvement'),
          csvSafeCell(afi.afiId),
          csvSafeCell(afi.title),
          csvSafeCell('afi'),
          csvSafeCell(afi.sourceVerificationStatus),
          csvSafeCell(afi.evidenceIds.join('; ')),
          csvSafeCell(afi.description),
        ].join(',')
      );
    }

    for (const f of rec.payload.findings) {
      rows.push(
        [
          csvSafeCell(rec.aarCode),
          csvSafeCell(rec.version),
          csvSafeCell(rec.status),
          csvSafeCell(rec.isFinalized),
          csvSafeCell('finding'),
          csvSafeCell(f.findingId),
          csvSafeCell(f.title),
          csvSafeCell(f.severity),
          csvSafeCell(f.sourceVerificationStatus),
          csvSafeCell(f.evidenceIds.join('; ')),
          csvSafeCell(f.description),
        ].join(',')
      );
    }

    for (const act of rec.payload.recommendations) {
      rows.push(
        [
          csvSafeCell(rec.aarCode),
          csvSafeCell(rec.version),
          csvSafeCell(rec.status),
          csvSafeCell(rec.isFinalized),
          csvSafeCell('recommendation'),
          csvSafeCell(act.actionId),
          csvSafeCell(act.title),
          csvSafeCell(act.priority),
          csvSafeCell(act.actionStatus),
          csvSafeCell([...act.linkedFindingIds, ...act.linkedAfiIds].join('; ')),
          csvSafeCell(act.correctiveActionSummary),
        ].join(',')
      );
    }

    return rows.join('\n');
  }
}
