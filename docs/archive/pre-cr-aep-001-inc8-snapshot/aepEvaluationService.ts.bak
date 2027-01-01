/**
 * ARFF CORE — CR-AEP-001 Increment 07
 * Isolated Exercise Evaluation Service (Evidence-Based & Human-Assessed Only).
 *
 * Integrates directly with:
 * - Increment 01 AepMasterDataService (active training_objective, evaluation_criteria, agency, exercise_role)
 * - Increment 02 AepScenarioBuilderService (optional linked scenario)
 * - Increment 04 AepMselService (optional linked MSEL)
 * - Increment 05 AepTabletopSimService (optional linked TTX session -> imports observer notes/logs as evidence)
 * - Increment 06 AepCoordinationService (optional linked coordination plan -> imports coordination log as evidence)
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; auto-scoring, weighted rubrics, and numeric score overrides HARD BLOCKED
 * - Criteria without verified source MUST be marked PENDING VERIFICATION
 * - Evidence linkage mandatory for observed ratings, checklist items, communication assessments, and findings
 * - RBAC, airport scope, confidentiality inheritance/isolation, SoD, executive approval gate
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
  AEP_EVAL_DISCLAIMER,
  AEP_EVAL_NO_SCORE_NOTICE,
  AEP_EVAL_SCHEMA_VERSION,
  canTransitionEvalStatus,
  hasAepEvalCapability,
  isRestrictedEvalConfidentiality,
  validateEvaluationCompleteness,
  type AepEvalCapability,
  type AepEvalEvidenceRef,
  type AepEvalPayload,
  type AepEvalRecord,
  type AepEvalStatus,
  type AepEvalValidationIssue,
} from '../../../shared/aepEvaluation.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import type { AepMselService } from './aepMselService.ts';
import type { AepTabletopSimService } from './aepTabletopSimService.ts';
import type { AepCoordinationService } from './aepCoordinationService.ts';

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

const evidenceSchema = z.object({
  evidenceId: codeSchema,
  evidenceType: z.enum([
    'ttx_observer_note',
    'ttx_delivery_log',
    'ttx_response_log',
    'coord_log_entry',
    'manual_document_ref',
  ]),
  sourceRefId: z.string().trim().min(2).max(80),
  label: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(3).max(500),
  capturedAt: z.string().trim().min(8).max(40).optional(),
  verifiedByHuman: z.boolean().default(false),
});

const evaluatorAssignSchema = z.object({
  assignmentId: codeSchema.optional(),
  evaluatorUid: z.string().trim().min(2).max(80),
  evaluatorName: z.string().trim().min(2).max(120),
  roleCode: codeSchema,
  focusArea: z.string().trim().min(3).max(300),
  isIndependentFromController: z.boolean().default(true),
});

const objectiveAssessSchema = z.object({
  assessmentId: codeSchema.optional(),
  objectiveCode: codeSchema,
  objectiveLabel: z.string().trim().min(2).max(160).optional(),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  qualitativeRating: qualRatingSchema,
  evidenceIds: z.array(codeSchema).default([]),
  evaluatorRationale: z.string().trim().min(3).max(600),
  assessedByName: z.string().trim().min(2).max(120).optional(),
});

const checklistItemSchema = z.object({
  itemId: codeSchema.optional(),
  criteriaCode: codeSchema,
  criteriaLabel: z.string().trim().min(2).max(160).optional(),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  checkStatus: z.enum([
    'met_observed',
    'partial_observed',
    'not_met_observed',
    'not_applicable',
    'pending_verification',
  ]),
  assignedEvaluatorUid: z.string().trim().max(80).nullable().default(null),
  evidenceIds: z.array(codeSchema).default([]),
  observationNote: z.string().trim().max(500).default(''),
});

const timelineEvalSchema = z.object({
  entryId: codeSchema.optional(),
  eventId: codeSchema,
  milestoneLabel: z.string().trim().min(3).max(180),
  observedSimElapsedSeconds: z.number().int().min(0).max(86400).nullable().default(null),
  referenceStandardLabel: z.string().trim().min(2).max(160).default('PENDING_INTERNAL_CGK_SOURCE'),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
  evidenceIds: z.array(codeSchema).default([]),
  humanAnalysisNote: z.string().trim().max(500).default(''),
});

const commAssessSchema = z.object({
  commAssessId: codeSchema.optional(),
  fromAgencyCode: codeSchema,
  toAgencyCode: codeSchema,
  channelSummary: z.string().trim().min(3).max(200),
  qualitativeRating: qualRatingSchema,
  evidenceIds: z.array(codeSchema).default([]),
  evaluatorNote: z.string().trim().min(3).max(500),
});

const findingSchema = z.object({
  findingId: codeSchema.optional(),
  category: z.enum(['strength', 'finding', 'area_for_improvement']),
  severity: z.enum(['informational', 'minor', 'major', 'critical_safety_concern']),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(800),
  objectiveCode: codeSchema.nullable().default(null),
  criteriaCode: codeSchema.nullable().default(null),
  evidenceIds: z.array(codeSchema).default([]),
  suggestedFocusArea: z.string().trim().max(400).default(''),
  sourceVerificationStatus: sourceVerSchema.default('PENDING_VERIFICATION'),
});

const evalInputSchema = z.object({
  evaluationCode: codeSchema,
  title: z.string().trim().min(5).max(160),
  summary: z.string().trim().min(5).max(600),
  sourceScenarioId: z.string().trim().min(3).max(80).nullable().optional(),
  sourceMselId: z.string().trim().min(3).max(80).nullable().optional(),
  sourceTtxSessionId: z.string().trim().min(3).max(80).nullable().optional(),
  sourceCoordPlanId: z.string().trim().min(3).max(80).nullable().optional(),
  evidenceRefs: z.array(evidenceSchema).max(120).default([]),
  evaluatorAssignments: z.array(evaluatorAssignSchema).max(30).default([]),
  objectiveAssessments: z.array(objectiveAssessSchema).max(40).default([]),
  checklistItems: z.array(checklistItemSchema).max(80).default([]),
  timelineEvaluations: z.array(timelineEvalSchema).max(60).default([]),
  commAssessments: z.array(commAssessSchema).max(60).default([]),
  findings: z.array(findingSchema).max(80).default([]),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  autoScoringEnabled: z.boolean().optional(),
  weightedRubricEnabled: z.boolean().optional(),
  numericScoreRequested: z.boolean().optional(),
});

export interface AepEvalListFilters {
  status?: AepEvalStatus;
  search?: string;
}

export interface AepEvalReviewInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepEvaluationService {
  private readonly records = new Map<string, AepEvalRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly scenarioBuilder: AepScenarioBuilderService;
  private readonly mselService: AepMselService;
  private readonly ttxService: AepTabletopSimService;
  private readonly coordService: AepCoordinationService;

  constructor(
    audit: AuditService,
    masterData: AepMasterDataService,
    scenarioBuilder: AepScenarioBuilderService,
    mselService: AepMselService,
    ttxService: AepTabletopSimService,
    coordService: AepCoordinationService
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.scenarioBuilder = scenarioBuilder;
    this.mselService = mselService;
    this.ttxService = ttxService;
    this.coordService = coordService;
  }

  private computeDigest(
    rec: Omit<AepEvalRecord, 'snapshotSha256'> | AepEvalRecord
  ): string {
    return canonicalSha256({
      evaluationCode: rec.evaluationCode,
      version: rec.version,
      status: rec.status,
      confidentialityLevel: rec.confidentialityLevel,
      payload: rec.payload,
    });
  }

  private assertSyntheticAndHumanOnly(raw: Record<string, unknown>): void {
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 07 hanya mengizinkan data evaluasi sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (raw.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
    if (
      raw.autoScoringEnabled === true ||
      raw.weightedRubricEnabled === true ||
      raw.numericScoreRequested === true
    ) {
      throw new AppError(
        403,
        'AUTO_SCORING_FORBIDDEN',
        'Skor numerik, bobot penilaian, dan penilaian otomatis dilarang karena belum ada standar terverifikasi.'
      );
    }
  }

  private assertNoInjection(texts: Array<string | null | undefined>): void {
    if (texts.some((t) => hasPromptInjectionSignal(t))) {
      throw new AppError(
        400,
        'PROMPT_INJECTION_DETECTED',
        'Input ditolak karena mengandung pola instruksi atau skrip yang melanggar batas keamanan.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepEvalCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepEvalCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_evaluation',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.eval.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan evaluasi ini.`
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
        airportCode: actor.activeAirportCode || airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_evaluation',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.eval.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: evaluasi berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepEvalRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedEvalConfidentiality(rec.confidentialityLevel) &&
      !hasAepEvalCapability(actor, 'aep.eval.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  private mustGetEval(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId: string
  ): AepEvalRecord {
    const rec = this.records.get(evaluationId);
    if (!rec) {
      throw new AppError(404, 'AEP_EVAL_NOT_FOUND', 'Catatan evaluasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, evaluationId);
    if (
      isRestrictedEvalConfidentiality(rec.confidentialityLevel) &&
      !hasAepEvalCapability(actor, 'aep.eval.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_evaluation',
        resourceId: evaluationId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.eval.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Evaluasi berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return rec;
  }

  private mustFindActiveMaster(
    actor: AuthenticatedPrincipal,
    domain: AepMasterDomain,
    code: string,
    airportCode: string,
    correlationId: string
  ): AepMasterRecord {
    const normalized = code.trim().toUpperCase();
    const list = this.masterData.list(actor, { domain }, correlationId);
    const match = list.find((r) => r.airportCode === airportCode && r.code === normalized);
    if (!match) {
      throw new AppError(
        400,
        'INVALID_MASTER_REF',
        `Referensi master data "${normalized}" pada domain "${domain}" tidak ditemukan.`
      );
    }
    if (match.approvalStatus === 'archived') {
      throw new AppError(
        409,
        'MASTER_REF_ARCHIVED',
        `Referensi master data "${normalized}" pada domain "${domain}" sudah diarsipkan.`
      );
    }
    return match;
  }

  private labelFromMaster(rec: AepMasterRecord): string {
    if ('title' in rec && typeof rec.title === 'string') return rec.title;
    if ('name' in rec && typeof rec.name === 'string') return rec.name;
    return rec.code;
  }

  private normalizeAndValidatePayload(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    airportCode: string,
    minInheritedConf: ConfidentialityLevel,
    inheritedExecGate: boolean,
    autoImportSourceEvidence: boolean,
    correlationId: string
  ): {
    payload: AepEvalPayload;
    effectiveConf: ConfidentialityLevel;
    requiresExecutiveApproval: boolean;
  } {
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticAndHumanOnly(preObj);
    const parsed = evalInputSchema.parse(rawInput);

    this.assertNoInjection([
      parsed.title,
      parsed.summary,
      ...parsed.evidenceRefs.flatMap((e) => [e.label, e.summary]),
      ...parsed.evaluatorAssignments.flatMap((e) => [e.evaluatorName, e.focusArea]),
      ...parsed.objectiveAssessments.map((o) => o.evaluatorRationale),
      ...parsed.checklistItems.map((c) => c.observationNote),
      ...parsed.timelineEvaluations.flatMap((t) => [
        t.milestoneLabel,
        t.referenceStandardLabel,
        t.humanAnalysisNote,
      ]),
      ...parsed.commAssessments.flatMap((c) => [c.channelSummary, c.evaluatorNote]),
      ...parsed.findings.flatMap((f) => [f.title, f.description, f.suggestedFocusArea]),
    ]);

    let minConf: ConfidentialityLevel = minInheritedConf;
    let execGate = inheritedExecGate;
    let sourceScenarioId: string | null = null;
    let sourceScenarioCode: string | null = null;
    let sourceMselId: string | null = null;
    let sourceMselCode: string | null = null;
    let sourceTtxSessionId: string | null = null;
    let sourceTtxSessionCode: string | null = null;
    let sourceCoordPlanId: string | null = null;
    let sourceCoordPlanCode: string | null = null;

    const evidenceMap = new Map<string, AepEvalEvidenceRef>();
    for (const e of parsed.evidenceRefs) {
      const id = e.evidenceId.trim();
      if (evidenceMap.has(id)) {
        throw new AppError(400, 'DUPLICATE_EVIDENCE_ID', `evidenceId "${id}" duplikat.`);
      }
      evidenceMap.set(id, {
        evidenceId: id,
        evidenceType: e.evidenceType,
        sourceRefId: e.sourceRefId,
        label: e.label,
        summary: e.summary,
        capturedAt: e.capturedAt ?? new Date().toISOString(),
        verifiedByHuman: e.verifiedByHuman,
      });
    }

    if (parsed.sourceScenarioId) {
      const scn = this.scenarioBuilder.getById(actor, parsed.sourceScenarioId, correlationId);
      if (confidentialityRank(scn.confidentialityLevel) > confidentialityRank(minConf)) {
        minConf = scn.confidentialityLevel;
      }
      execGate = execGate || scn.requiresExecutiveApproval;
      sourceScenarioId = scn.scenarioId;
      sourceScenarioCode = scn.scenarioCode;
    }

    if (parsed.sourceMselId) {
      const msel = this.mselService.getById(actor, parsed.sourceMselId, correlationId);
      if (confidentialityRank(msel.confidentialityLevel) > confidentialityRank(minConf)) {
        minConf = msel.confidentialityLevel;
      }
      execGate = execGate || msel.requiresExecutiveApproval;
      sourceMselId = msel.mselId;
      sourceMselCode = msel.mselCode;
    }

    if (parsed.sourceTtxSessionId) {
      const ttx = this.ttxService.getById(actor, parsed.sourceTtxSessionId, correlationId);
      if (confidentialityRank(ttx.confidentialityLevel) > confidentialityRank(minConf)) {
        minConf = ttx.confidentialityLevel;
      }
      execGate = execGate || ttx.requiresExecutiveApproval;
      sourceTtxSessionId = ttx.sessionId;
      sourceTtxSessionCode = ttx.sessionCode;
      if (autoImportSourceEvidence) {
        for (const n of ttx.observerNotes) {
          const evId = `EV-TTX-OBS-${n.noteId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              evidenceType: 'ttx_observer_note',
              sourceRefId: n.noteId,
              label: n.evidenceRefLabel ?? `TTX-OBS-${n.noteId.slice(-6)}`,
              summary: n.observationText,
              capturedAt: n.recordedAt,
              verifiedByHuman: false,
            });
          }
        }
        for (const d of ttx.deliveries) {
          const evId = `EV-TTX-DEL-${d.deliveryId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              evidenceType: 'ttx_delivery_log',
              sourceRefId: d.deliveryId,
              label: `INJECT-${d.eventId}`,
              summary: `[${d.status}] ${d.injectMessage}`,
              capturedAt: d.deliveredAt,
              verifiedByHuman: false,
            });
          }
        }
        for (const r of ttx.responses) {
          const evId = `EV-TTX-RSP-${r.responseId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              evidenceType: 'ttx_response_log',
              sourceRefId: r.responseId,
              label: `RSP-${r.agencyCode}-${r.eventId}`,
              summary: r.decisionSummary,
              capturedAt: r.recordedAt,
              verifiedByHuman: false,
            });
          }
        }
      }
    }

    if (parsed.sourceCoordPlanId) {
      const crd = this.coordService.getById(actor, parsed.sourceCoordPlanId, correlationId);
      if (confidentialityRank(crd.confidentialityLevel) > confidentialityRank(minConf)) {
        minConf = crd.confidentialityLevel;
      }
      execGate = execGate || crd.requiresExecutiveApproval;
      sourceCoordPlanId = crd.planId;
      sourceCoordPlanCode = crd.planCode;
      if (autoImportSourceEvidence) {
        for (const log of crd.coordinationLog) {
          const evId = `EV-CRD-${log.logId.slice(-8).toUpperCase()}`;
          if (!evidenceMap.has(evId)) {
            evidenceMap.set(evId, {
              evidenceId: evId,
              evidenceType: 'coord_log_entry',
              sourceRefId: log.logId,
              label: `CRD-${log.fromAgencyCode}-${log.toAgencyCode}`,
              summary: log.messageSummary,
              capturedAt: log.recordedAt,
              verifiedByHuman: false,
            });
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
        `Tingkat kerahasiaan evaluasi (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }

    const effectiveConf = parsed.confidentialityLevel ?? minConf;
    const requiresExecutiveApproval =
      execGate || confidentialityRank(effectiveConf) >= confidentialityRank('L3_RESTRICTED');

    // Validate master data references
    const evaluatorAssignments = parsed.evaluatorAssignments.map((e) => {
      this.mustFindActiveMaster(actor, 'exercise_role', e.roleCode, airportCode, correlationId);
      return {
        assignmentId: e.assignmentId ?? makeId('eval_asgn'),
        evaluatorUid: e.evaluatorUid,
        evaluatorName: e.evaluatorName,
        roleCode: e.roleCode.toUpperCase(),
        focusArea: e.focusArea,
        isIndependentFromController: e.isIndependentFromController,
      };
    });

    const objectiveAssessments = parsed.objectiveAssessments.map((o) => {
      const m = this.mustFindActiveMaster(
        actor,
        'training_objective',
        o.objectiveCode,
        airportCode,
        correlationId
      );
      return {
        assessmentId: o.assessmentId ?? makeId('obj_as'),
        objectiveCode: m.code,
        objectiveLabel: o.objectiveLabel ?? this.labelFromMaster(m),
        sourceVerificationStatus: o.sourceVerificationStatus,
        qualitativeRating: o.qualitativeRating,
        evidenceIds: o.evidenceIds,
        evaluatorRationale: o.evaluatorRationale,
        assessedByName: o.assessedByName ?? actor.displayName.slice(0, 120),
      };
    });

    const checklistItems = parsed.checklistItems.map((c) => {
      const m = this.mustFindActiveMaster(
        actor,
        'evaluation_criteria',
        c.criteriaCode,
        airportCode,
        correlationId
      );
      return {
        itemId: c.itemId ?? makeId('chk'),
        criteriaCode: m.code,
        criteriaLabel: c.criteriaLabel ?? this.labelFromMaster(m),
        sourceVerificationStatus: c.sourceVerificationStatus,
        checkStatus: c.checkStatus,
        assignedEvaluatorUid: c.assignedEvaluatorUid,
        evidenceIds: c.evidenceIds,
        observationNote: c.observationNote,
      };
    });

    const commAssessments = parsed.commAssessments.map((c) => {
      this.mustFindActiveMaster(actor, 'agency', c.fromAgencyCode, airportCode, correlationId);
      this.mustFindActiveMaster(actor, 'agency', c.toAgencyCode, airportCode, correlationId);
      return {
        commAssessId: c.commAssessId ?? makeId('comm_as'),
        fromAgencyCode: c.fromAgencyCode.toUpperCase(),
        toAgencyCode: c.toAgencyCode.toUpperCase(),
        channelSummary: c.channelSummary,
        qualitativeRating: c.qualitativeRating,
        evidenceIds: c.evidenceIds,
        evaluatorNote: c.evaluatorNote,
      };
    });

    const timelineEvaluations = parsed.timelineEvaluations.map((t) => ({
      entryId: t.entryId ?? makeId('tl_eval'),
      eventId: t.eventId.toUpperCase(),
      milestoneLabel: t.milestoneLabel,
      observedSimElapsedSeconds: t.observedSimElapsedSeconds,
      referenceStandardLabel: t.referenceStandardLabel,
      sourceVerificationStatus: t.sourceVerificationStatus,
      evidenceIds: t.evidenceIds,
      humanAnalysisNote: t.humanAnalysisNote,
    }));

    const findings = parsed.findings.map((f) => {
      if (f.objectiveCode) {
        this.mustFindActiveMaster(
          actor,
          'training_objective',
          f.objectiveCode,
          airportCode,
          correlationId
        );
      }
      if (f.criteriaCode) {
        this.mustFindActiveMaster(
          actor,
          'evaluation_criteria',
          f.criteriaCode,
          airportCode,
          correlationId
        );
      }
      return {
        findingId: f.findingId ?? makeId('fnd'),
        category: f.category,
        severity: f.severity,
        title: f.title,
        description: f.description,
        objectiveCode: f.objectiveCode ? f.objectiveCode.toUpperCase() : null,
        criteriaCode: f.criteriaCode ? f.criteriaCode.toUpperCase() : null,
        evidenceIds: f.evidenceIds,
        suggestedFocusArea: f.suggestedFocusArea,
        sourceVerificationStatus: f.sourceVerificationStatus,
      };
    });

    const payload: AepEvalPayload = {
      evaluationCode: parsed.evaluationCode.toUpperCase(),
      title: parsed.title,
      summary: parsed.summary,
      sourceScenarioId,
      sourceScenarioCode,
      sourceMselId,
      sourceMselCode,
      sourceTtxSessionId,
      sourceTtxSessionCode,
      sourceCoordPlanId,
      sourceCoordPlanCode,
      evidenceRefs: [...evidenceMap.values()],
      evaluatorAssignments,
      objectiveAssessments,
      checklistItems,
      timelineEvaluations,
      commAssessments,
      findings,
    };

    return { payload, effectiveConf, requiresExecutiveApproval };
  }

  private commitUpdate(
    actor: AuthenticatedPrincipal,
    existing: AepEvalRecord,
    patch: Omit<Partial<AepEvalRecord>, 'snapshotSha256'>,
    auditAction: string,
    correlationId: string,
    extraMeta: Record<string, unknown> = {}
  ): AepEvalRecord {
    const before = cloneRecord(existing);
    const mergedBase: AepEvalRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
      snapshotSha256: '',
    };
    const updated: AepEvalRecord = {
      ...mergedBase,
      snapshotSha256: this.computeDigest(mergedBase),
    };

    this.records.set(existing.evaluationId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_evaluation',
        resourceId: updated.evaluationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: auditAction,
          evaluationCode: updated.evaluationCode,
          version: updated.version,
          status: updated.status,
          ...extraMeta,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: updated.status, snapshotSha256: updated.snapshotSha256 },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(existing.evaluationId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepEvalListFilters = {},
    correlationId = 'aep-eval-list'
  ): AepEvalRecord[] {
    this.assertCapability(actor, 'aep.eval.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepEvalRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (q) {
        const hay = `${rec.evaluationCode} ${rec.payload.title} ${rec.payload.sourceTtxSessionCode ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-get'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.read', correlationId, evaluationId);
    return cloneRecord(this.mustGetEval(actor, evaluationId, correlationId));
  }

  public validateRecord(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-validate'
  ): {
    readonly valid: boolean;
    readonly blockingCount: number;
    readonly warningCount: number;
    readonly issues: readonly AepEvalValidationIssue[];
  } {
    this.assertCapability(actor, 'aep.eval.read', correlationId, evaluationId);
    const rec = this.mustGetEval(actor, evaluationId, correlationId);
    const issues = validateEvaluationCompleteness(rec.payload);
    const blockingCount = issues.filter((i) => i.severity === 'blocking').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    return { valid: blockingCount === 0, blockingCount, warningCount, issues };
  }

  public createDraft(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-eval-create'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.create', correlationId, 'create');
    const airportCode = actor.activeAirportCode || actor.airportScope[0] || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create');

    const { payload, effectiveConf, requiresExecutiveApproval } = this.normalizeAndValidatePayload(
      actor,
      rawInput,
      airportCode,
      'L2_INTERNAL',
      false,
      true,
      correlationId
    );

    const now = new Date().toISOString();
    const evaluationId = makeId('aep_eval');
    const base: AepEvalRecord = {
      evaluationId,
      evaluationCode: payload.evaluationCode,
      schemaVersion: AEP_EVAL_SCHEMA_VERSION,
      version: 1,
      previousVersionId: null,
      airportCode,
      confidentialityLevel: effectiveConf,
      requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      autoScoringEnabled: false,
      weightedRubricEnabled: false,
      humanAssessmentOnly: true,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      disclaimer: AEP_EVAL_DISCLAIMER,
      noScoreNotice: AEP_EVAL_NO_SCORE_NOTICE,
      status: 'draft',
      payload,
      snapshotSha256: '',
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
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
    const record: AepEvalRecord = { ...base, snapshotSha256: this.computeDigest(base) };

    this.records.set(evaluationId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_evaluation',
        resourceId: evaluationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.eval.created',
          evaluationCode: record.evaluationCode,
          evidenceCount: payload.evidenceRefs.length,
          findingCount: payload.findings.length,
          autoScoringEnabled: false,
        },
        afterSnapshot: {
          evaluationCode: record.evaluationCode,
          status: 'draft',
          confidentialityLevel: effectiveConf,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(evaluationId);
      throw err;
    }

    return cloneRecord(record);
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    rawInput: unknown,
    correlationId = 'aep-eval-update'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.assess', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    if (existing.status !== 'draft') {
      throw new AppError(
        409,
        'EVAL_NOT_EDITABLE',
        `Hanya evaluasi berstatus draft yang dapat diubah (saat ini: ${existing.status}).`
      );
    }

    const { payload, effectiveConf, requiresExecutiveApproval } = this.normalizeAndValidatePayload(
      actor,
      rawInput,
      existing.airportCode,
      existing.confidentialityLevel,
      existing.requiresExecutiveApproval,
      false,
      correlationId
    );

    return this.commitUpdate(
      actor,
      existing,
      {
        evaluationCode: payload.evaluationCode,
        confidentialityLevel: effectiveConf,
        requiresExecutiveApproval,
        payload,
      },
      'aep.eval.updated',
      correlationId
    );
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-submit'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.submit', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    if (!canTransitionEvalStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }

    const issues = validateEvaluationCompleteness(existing.payload);
    const blocking = issues.filter((i) => i.severity === 'blocking');
    if (blocking.length > 0) {
      throw new AppError(
        409,
        'EVALUATION_INCOMPLETE',
        `Evaluasi belum dapat diajukan: ${blocking.length} masalah pemblokir kelengkapan bukti/evaluator.`,
        { issues: blocking.map((b) => b.message) }
      );
    }

    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'in_review',
        submittedByUid: actor.uid,
        submittedAt: new Date().toISOString(),
      },
      'aep.eval.submit',
      correlationId
    );
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    input: AepEvalReviewInput,
    correlationId = 'aep-eval-review'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.approve', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.eval.approve_executive', correlationId, evaluationId);
    }
    if (!canTransitionEvalStatus(existing.status, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "${input.decision}" tidak diizinkan.`
      );
    }
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_evaluation',
        resourceId: evaluationId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.eval.sod_violation', decision: input.decision },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): pembuat atau pengaju evaluasi tidak dapat meninjau evaluasinya sendiri.'
      );
    }
    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }
    return this.commitUpdate(
      actor,
      existing,
      {
        status: input.decision,
        reviewedByUid: actor.uid,
        reviewedByName: actor.displayName.slice(0, 120),
        reviewedAt: new Date().toISOString(),
        reviewComment: comment.slice(0, 600),
      },
      input.decision === 'approved' ? 'aep.eval.approve' : 'aep.eval.reject',
      correlationId
    );
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-reopen'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.assess', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    if (!canTransitionEvalStatus(existing.status, 'draft')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Hanya evaluasi rejected yang dapat dibuka kembali ke draft (saat ini: ${existing.status}).`
      );
    }
    return this.commitUpdate(
      actor,
      existing,
      { status: 'draft' },
      'aep.eval.reopened',
      correlationId
    );
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-version'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.create', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    const now = new Date().toISOString();
    const nextId = makeId('aep_eval');
    const base: AepEvalRecord = {
      ...cloneRecord(existing),
      evaluationId: nextId,
      version: existing.version + 1,
      previousVersionId: existing.evaluationId,
      status: 'draft',
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: now,
      updatedAt: now,
      snapshotSha256: '',
    };
    const next: AepEvalRecord = { ...base, snapshotSha256: this.computeDigest(base) };
    this.records.set(nextId, next);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_evaluation',
        resourceId: nextId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.eval.new_version',
          evaluationCode: next.evaluationCode,
          version: next.version,
          previousVersionId: existing.evaluationId,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(nextId);
      throw err;
    }
    return cloneRecord(next);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    reason: string,
    correlationId = 'aep-eval-archive'
  ): AepEvalRecord {
    this.assertCapability(actor, 'aep.eval.archive', correlationId, evaluationId);
    const existing = this.mustGetEval(actor, evaluationId, correlationId);
    if (!canTransitionEvalStatus(existing.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "archived" tidak diizinkan.`
      );
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan pengarsipan minimal 3 karakter.');
    }
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'archived',
        archivedByUid: actor.uid,
        archivedAt: new Date().toISOString(),
        archiveReason: trimmed.slice(0, 600),
      },
      'aep.eval.archive',
      correlationId
    );
  }

  public verifySnapshotIntegrity(evaluationId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(evaluationId);
    if (!rec) return { valid: false, expected: null, actual: null };
    const actual = this.computeDigest(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public exportEvaluationCsv(
    actor: AuthenticatedPrincipal,
    evaluationId: string,
    correlationId = 'aep-eval-export'
  ): string {
    this.assertCapability(actor, 'aep.eval.export', correlationId, evaluationId);
    const rec = this.mustGetEval(actor, evaluationId, correlationId);
    const header = [
      'evaluationCode',
      'section',
      'refId',
      'code',
      'ratingOrSeverity',
      'verificationStatus',
      'evidenceIds',
      'summary',
      'disclaimer',
    ];
    const lines = [header.map(csvSafeCell).join(',')];

    for (const o of rec.payload.objectiveAssessments) {
      lines.push(
        [
          rec.evaluationCode,
          'OBJECTIVE',
          o.assessmentId,
          o.objectiveCode,
          o.qualitativeRating,
          o.sourceVerificationStatus,
          o.evidenceIds.join('|'),
          o.evaluatorRationale,
          AEP_EVAL_DISCLAIMER,
        ]
          .map(csvSafeCell)
          .join(',')
      );
    }
    for (const f of rec.payload.findings) {
      lines.push(
        [
          rec.evaluationCode,
          f.category.toUpperCase(),
          f.findingId,
          f.criteriaCode ?? f.objectiveCode ?? '-',
          f.severity,
          f.sourceVerificationStatus,
          f.evidenceIds.join('|'),
          `${f.title} — ${f.description}`,
          AEP_EVAL_DISCLAIMER,
        ]
          .map(csvSafeCell)
          .join(',')
      );
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: rec.airportCode,
      action: 'exercise.scenario_status',
      resourceType: 'aep_evaluation',
      resourceId: evaluationId,
      result: 'SUCCESS',
      correlationId,
      metadata: { aepAction: 'aep.eval.export_csv', evaluationCode: rec.evaluationCode },
    });
    return lines.join('\n');
  }
}
