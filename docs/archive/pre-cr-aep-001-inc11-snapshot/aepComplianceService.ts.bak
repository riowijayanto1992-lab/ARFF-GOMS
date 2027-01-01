/**
 * ARFF CORE — CR-AEP-001 Increment 10
 * Isolated Regulatory Compliance Mapping Service.
 *
 * Integrates read-only with ALL prior modules (Inc. 01–09):
 * - Inc. 01 AepMasterDataService (active training_objective / reference codes)
 * - Inc. 02 AepScenarioBuilderService
 * - Inc. 03 AepScenarioGeneratorService
 * - Inc. 04 AepMselService
 * - Inc. 05 AepTabletopSimService
 * - Inc. 06 AepCoordinationService
 * - Inc. 07 AepEvaluationService
 * - Inc. 08 AepAarService
 * - Inc. 09 AepCapaService
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; actual compliance claims HARD-BLOCKED
 * - Revoked regulation (PM 83 Tahun 2017) blocked as active compliance basis
 * - AEP and SOP CGK remain PENDING_INTERNAL_CGK_SOURCE
 * - Zero fabricated regulations/clauses; zero prompt-injection/script tags
 * - Confidentiality inheritance/isolation (L3/L4), airport scope, RBAC, SoD
 * - Executive approval gate for L3/L4, immutable versioning & archive
 * - SHA-256 snapshot integrity, mandatory AuditService rollback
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
  AEP_COMP_DISCLAIMER,
  AEP_COMP_HONESTY_NOTICE,
  AEP_COMP_SCHEMA_VERSION,
  buildVerifiedRegulatoryRegister,
  canTransitionCompStatus,
  computeComplianceDashboardSummary,
  hasAepCompCapability,
  isRestrictedCompConfidentiality,
  validateComplianceMapping,
  type AepCompCapability,
  type AepCompCitationRef,
  type AepCompDashboardSummary,
  type AepCompEvidenceTrace,
  type AepCompMatrixRow,
  type AepCompPayload,
  type AepCompRecord,
  type AepCompRecordStatus,
  type AepCompValidationIssue,
  type AepRegRequirementEntry,
} from '../../../shared/aepCompliance.ts';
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
import type { AepAarService } from './aepAarService.ts';
import type { AepCapaService } from './aepCapaService.ts';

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

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const authoritySchema = z.enum([
  'ICAO',
  'NATIONAL_LAW',
  'KEMENHUB_PM',
  'DJPU_KP',
  'INTERNAL_CGK',
]);

const effectiveStatusSchema = z.enum([
  'in_force',
  'in_force_amended',
  'revoked',
  'pending_internal_source',
  'pending_verification',
]);

const sourceVerificationSchema = z.enum([
  'VERIFIED_PUBLIC_SOURCE',
  'PENDING_INTERNAL_CGK_SOURCE',
  'PENDING_VERIFICATION',
]);

const matrixStatusSchema = z.enum([
  'pending_human_review',
  'synthetic_exercise_mapped',
  'gap_identified',
  'pending_internal_source',
  'not_applicable',
  'compliant_actual',
]);

const gapSeveritySchema = z.enum([
  'informational',
  'minor',
  'major',
  'critical_regulatory_gap',
]);

const requirementSchema = z.object({
  requirementId: codeSchema,
  authority: authoritySchema,
  instrumentNumber: z.string().trim().min(2).max(160),
  title: z.string().trim().min(3).max(240),
  editionOrVersion: z.string().trim().min(2).max(160),
  amendmentNote: z.string().trim().max(1000).default(''),
  effectiveDateLabel: z.string().trim().min(2).max(160),
  effectiveStatus: effectiveStatusSchema,
  supersededBy: z.string().trim().max(80).nullable().default(null),
  clauseRef: z.string().trim().min(2).max(200),
  requirementSummary: z.string().trim().min(5).max(1000),
  sourceVerificationStatus: sourceVerificationSchema,
  publicSourceNote: z.string().trim().max(500).default(''),
});

const citationSchema = z.object({
  citationId: codeSchema,
  requirementId: codeSchema,
  sourceDocumentLabel: z.string().trim().min(3).max(200),
  clauseOrSection: z.string().trim().min(2).max(160),
  citationVerificationStatus: sourceVerificationSchema,
  excerptNote: z.string().trim().max(800).default(''),
});

const evidenceTraceSchema = z.object({
  traceId: codeSchema,
  sourceModule: z.enum([
    'inc01_master_data',
    'inc02_scenario_builder',
    'inc03_scenario_generator',
    'inc04_msel',
    'inc05_tabletop_sim',
    'inc06_coordination',
    'inc07_evaluation',
    'inc08_aar',
    'inc09_capa',
  ]),
  sourceRefId: z.string().trim().min(2).max(120),
  label: z.string().trim().min(3).max(240),
  dataOrigin: z.literal('SYNTHETIC').default('SYNTHETIC'),
  isActualComplianceEvidence: z.boolean().default(false),
  verifiedByHuman: z.boolean().default(false),
});

const matrixRowSchema = z.object({
  rowId: codeSchema,
  requirementId: codeSchema,
  exerciseObjectiveCode: codeSchema.nullable().default(null),
  complianceStatus: matrixStatusSchema,
  citationIds: z.array(codeSchema).default([]),
  evidenceTraceIds: z.array(codeSchema).default([]),
  gapSeverity: gapSeveritySchema.nullable().default(null),
  gapSummary: z.string().trim().max(1000).default(''),
  reviewerRationale: z.string().trim().max(1000).default(''),
  linkedCapaCode: z.string().trim().max(80).nullable().default(null),
  humanReviewed: z.boolean().default(false),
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
  sourceAarId: z.string().trim().max(80).nullable().default(null),
  sourceAarCode: z.string().trim().max(80).nullable().default(null),
  sourceCapaIds: z.array(z.string().trim().min(2).max(80)).default([]),
});

const complianceInputSchema = z.object({
  mappingCode: codeSchema,
  title: z.string().trim().min(4).max(200),
  summary: z.string().trim().min(5).max(1500),
  confidentialityLevel: confidentialitySchema.optional(),
  dataOrigin: z.string().trim().optional(),
  isOfficialCgkData: z.boolean().optional(),
  isActualComplianceClaim: z.boolean().optional(),
  actualCompliantAllowed: z.boolean().optional(),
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
    sourceAarId: null,
    sourceAarCode: null,
    sourceCapaIds: [],
  }),
  requirements: z.array(requirementSchema).optional(),
  citations: z.array(citationSchema).default([]),
  evidenceTraces: z.array(evidenceTraceSchema).default([]),
  matrixRows: z.array(matrixRowSchema).default([]),
});

const updateInputSchema = z.object({
  title: z.string().trim().min(4).max(200).optional(),
  summary: z.string().trim().min(5).max(1500).optional(),
  requirements: z.array(requirementSchema).optional(),
  citations: z.array(citationSchema).optional(),
  evidenceTraces: z.array(evidenceTraceSchema).optional(),
  matrixRows: z.array(matrixRowSchema).optional(),
  isActualComplianceClaim: z.boolean().optional(),
  actualCompliantAllowed: z.boolean().optional(),
  isOfficialCgkData: z.boolean().optional(),
});

const reviewInputSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  comment: z.string().trim().min(3).max(800),
});

const reasonInputSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

export interface AepComplianceServiceDependencies {
  readonly masterData: AepMasterDataService;
  readonly scenarioBuilder?: AepScenarioBuilderService;
  readonly scenarioGenerator?: AepScenarioGeneratorService;
  readonly mselService?: AepMselService;
  readonly ttxService?: AepTabletopSimService;
  readonly coordService?: AepCoordinationService;
  readonly evalService?: AepEvaluationService;
  readonly aarService?: AepAarService;
  readonly capaService?: AepCapaService;
  readonly nowProvider?: () => number;
}

export class AepComplianceService {
  private readonly records = new Map<string, AepCompRecord>();
  private readonly audit: AuditService;
  private readonly deps: AepComplianceServiceDependencies;
  private readonly nowProvider: () => number;

  constructor(audit: AuditService, deps: AepComplianceServiceDependencies) {
    this.audit = audit;
    this.deps = deps;
    this.nowProvider = deps.nowProvider ?? (() => Date.now());
  }

  private nowIso(): string {
    return new Date(this.nowProvider()).toISOString();
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepCompCapability,
    correlationId: string,
    resourceId?: string
  ): void {
    if (!hasAepCompCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode ?? 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_compliance',
        resourceId: resourceId ?? 'aep-compliance',
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: capability },
      });
      throw new AppError(
        403,
        'FORBIDDEN',
        `Peran Anda (${actor.role}) tidak memiliki izin ${capability}.`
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
        airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_compliance',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.compliance.airport_scope_denied', targetAirport: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        `Akses ke pemetaan kepatuhan bandara ${airportCode} ditolak.`
      );
    }
  }

  private mustGetRecord(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId: string
  ): AepCompRecord {
    const rec = this.records.get(mappingId);
    if (!rec) {
      throw new AppError(
        404,
        'AEP_COMPLIANCE_NOT_FOUND',
        'Rekaman pemetaan kepatuhan regulasi tidak ditemukan.'
      );
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, mappingId);
    if (
      isRestrictedCompConfidentiality(rec.confidentialityLevel) &&
      !hasAepCompCapability(actor, 'aep.compliance.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.compliance.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Pemetaan kepatuhan berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return rec;
  }

  private assertActiveMasterRef(
    actor: AuthenticatedPrincipal,
    code: string,
    correlationId: string,
    preferredDomains: readonly AepMasterDomain[] = [
      'exercise_type',
      'training_objective',
      'agency',
      'exercise_role',
    ]
  ): AepMasterRecord {
    let found: AepMasterRecord | undefined;
    for (const domain of preferredDomains) {
      const list = this.deps.masterData.list(actor, { domain }, correlationId);
      const hit = list.find((r) => r.code === code);
      if (hit) {
        found = hit;
        break;
      }
    }
    if (!found) {
      throw new AppError(
        400,
        'INVALID_MASTER_REFERENCE',
        `Referensi master data tidak ditemukan: ${code}.`
      );
    }
    if (found.approvalStatus === 'archived') {
      throw new AppError(
        400,
        'ARCHIVED_MASTER_REFERENCE',
        `Referensi master data sudah diarsipkan: ${code}.`
      );
    }
    return found;
  }

  private assertNoPromptInjection(texts: readonly string[]): void {
    for (const t of texts) {
      if (!t) continue;
      if (hasPromptInjectionSignal(t) || /<script\b/i.test(t) || /javascript:/i.test(t)) {
        throw new AppError(
          400,
          'PROMPT_INJECTION_DETECTED',
          'Konten pemetaan regulasi mengandung pola prompt-injection atau script tag yang dilarang.'
        );
      }
    }
  }

  private assertUniqueIds(payload: AepCompPayload): void {
    const check = (label: string, ids: readonly string[]) => {
      const seen = new Set<string>();
      for (const id of ids) {
        if (seen.has(id)) {
          throw new AppError(400, 'DUPLICATE_REFERENCE_ID', `Duplikat ${label}: ${id}.`);
        }
        seen.add(id);
      }
    };
    check('requirementId', payload.requirements.map((r) => r.requirementId));
    check('citationId', payload.citations.map((c) => c.citationId));
    check('traceId', payload.evidenceTraces.map((e) => e.traceId));
    check('rowId', payload.matrixRows.map((m) => m.rowId));
  }

  private assertNoHardBlockedClaims(
    payload: AepCompPayload,
    flags: {
      dataOrigin?: string;
      isOfficialCgkData?: boolean;
      isActualComplianceClaim?: boolean;
      actualCompliantAllowed?: boolean;
    }
  ): void {
    if (flags.dataOrigin && flags.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Pemetaan kepatuhan hanya diizinkan pada mode SYNTHETIC — EXERCISE ONLY.'
      );
    }
    if (flags.isOfficialCgkData === true) {
      throw new AppError(
        400,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Klaim data resmi CGK ditolak pada mode NON-PRODUCTION SYNTHETIC ONLY.'
      );
    }
    if (flags.isActualComplianceClaim === true || flags.actualCompliantAllowed === true) {
      throw new AppError(
        400,
        'ACTUAL_COMPLIANCE_CLAIM_BLOCKED',
        'Klaim kepatuhan aktual diblokir. Data sintetis TIDAK BOLEH dianggap bukti kepatuhan aktual.'
      );
    }
    const issues = validateComplianceMapping(payload);
    const actualClaim = issues.find((i) => i.code === 'SYNTHETIC_CANNOT_CLAIM_ACTUAL_COMPLIANCE');
    if (actualClaim) {
      throw new AppError(400, 'ACTUAL_COMPLIANCE_CLAIM_BLOCKED', actualClaim.message);
    }
    const synthActualEv = issues.find((i) => i.code === 'SYNTHETIC_EVIDENCE_FLAGGED_ACTUAL');
    if (synthActualEv) {
      throw new AppError(400, 'SYNTHETIC_EVIDENCE_FLAGGED_ACTUAL', synthActualEv.message);
    }
    const revokedActive = issues.find((i) => i.code === 'REVOKED_REGULATION_USED_AS_ACTIVE');
    if (revokedActive) {
      throw new AppError(400, 'REVOKED_REGULATION_USED_AS_ACTIVE', revokedActive.message);
    }
    const anyBlocking = issues.find((i) => i.severity === 'blocking');
    if (anyBlocking) {
      throw new AppError(400, anyBlocking.code, anyBlocking.message);
    }
  }

  private collectTexts(payload: AepCompPayload): string[] {
    return [
      payload.title,
      payload.summary,
      ...payload.requirements.flatMap((r) => [
        r.instrumentNumber,
        r.title,
        r.amendmentNote,
        r.clauseRef,
        r.requirementSummary,
        r.publicSourceNote,
      ]),
      ...payload.citations.flatMap((c) => [c.sourceDocumentLabel, c.clauseOrSection, c.excerptNote]),
      ...payload.evidenceTraces.map((e) => e.label),
      ...payload.matrixRows.flatMap((m) => [m.gapSummary, m.reviewerRationale]),
    ];
  }

  private computeSnapshot(rec: {
    mappingCode: string;
    version: number;
    airportCode: string;
    confidentialityLevel: ConfidentialityLevel;
    payload: AepCompPayload;
  }): string {
    return canonicalSha256({
      mappingCode: rec.mappingCode,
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
        `Mutasi pemetaan regulasi dibatalkan karena pencatatan audit gagal: ${err instanceof Error ? err.message : 'unknown'}.`
      );
    }
  }

  public getVerifiedRegister(actor: AuthenticatedPrincipal, correlationId = 'aep-comp-register'): AepRegRequirementEntry[] {
    this.assertCapability(actor, 'aep.compliance.read', correlationId);
    return buildVerifiedRegulatoryRegister();
  }

  public list(
    actor: AuthenticatedPrincipal,
    filter: { status?: AepCompRecordStatus; search?: string } = {},
    correlationId = 'aep-comp-list'
  ): AepCompRecord[] {
    this.assertCapability(actor, 'aep.compliance.read', correlationId);
    const canRestricted = hasAepCompCapability(actor, 'aep.compliance.restricted_read');
    const q = (filter.search ?? '').trim().toLowerCase();
    const out: AepCompRecord[] = [];
    for (const rec of this.records.values()) {
      if (!actor.airportScope.includes(rec.airportCode)) continue;
      if (isRestrictedCompConfidentiality(rec.confidentialityLevel) && !canRestricted) continue;
      if (filter.status && rec.status !== filter.status) continue;
      if (q) {
        const hay = `${rec.mappingCode} ${rec.payload.title} ${rec.payload.summary}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-get'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.read', correlationId, mappingId);
    return cloneRecord(this.mustGetRecord(actor, mappingId, correlationId));
  }

  public getDashboardSummary(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-dashboard'
  ): AepCompDashboardSummary {
    this.assertCapability(actor, 'aep.compliance.read', correlationId, mappingId);
    const rec = this.mustGetRecord(actor, mappingId, correlationId);
    return computeComplianceDashboardSummary(rec.payload);
  }

  public validateRecord(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-validate'
  ): {
    mappingId: string;
    readyForApproval: boolean;
    blockingCount: number;
    warningCount: number;
    issues: AepCompValidationIssue[];
  } {
    this.assertCapability(actor, 'aep.compliance.read', correlationId, mappingId);
    const rec = this.mustGetRecord(actor, mappingId, correlationId);
    const issues = validateComplianceMapping(rec.payload);
    const blockingCount = issues.filter((i) => i.severity === 'blocking').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    return {
      mappingId,
      readyForApproval: blockingCount === 0,
      blockingCount,
      warningCount,
      issues,
    };
  }

  public verifySnapshotIntegrity(mappingId: string): { valid: boolean; expected: string; actual: string } {
    const rec = this.records.get(mappingId);
    if (!rec) {
      throw new AppError(
        404,
        'AEP_COMPLIANCE_NOT_FOUND',
        'Rekaman pemetaan kepatuhan regulasi tidak ditemukan.'
      );
    }
    const actual = this.computeSnapshot(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public create(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-comp-create'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.create', correlationId);
    const airportCode = actor.activeAirportCode ?? 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'aep-comp-create');

    const parsed = complianceInputSchema.parse(rawInput ?? {});

    // Validate active Master Data references
    for (const refCode of parsed.lineage.sourceMasterRefCodes) {
      this.assertActiveMasterRef(actor, refCode, correlationId);
    }
    for (const row of parsed.matrixRows) {
      if (row.exerciseObjectiveCode) {
        this.assertActiveMasterRef(actor, row.exerciseObjectiveCode, correlationId, ['training_objective']);
      }
    }

    // Confidentiality inheritance & read-only integration across Inc. 02–09
    let minConf: ConfidentialityLevel = 'L2_INTERNAL';
    let execGate = false;
    const raiseConf = (lvl: ConfidentialityLevel, reqExec?: boolean) => {
      if (confidentialityRank(lvl) > confidentialityRank(minConf)) minConf = lvl;
      if (reqExec || isRestrictedCompConfidentiality(lvl)) execGate = true;
    };

    const lineage = { ...parsed.lineage };
    const autoTraces: AepCompEvidenceTrace[] = [];
    const seenTraceIds = new Set(parsed.evidenceTraces.map((e) => e.traceId));
    const pushAutoTrace = (tr: AepCompEvidenceTrace) => {
      if (!seenTraceIds.has(tr.traceId)) {
        seenTraceIds.add(tr.traceId);
        autoTraces.push(tr);
      }
    };

    if (lineage.sourceScenarioId && this.deps.scenarioBuilder) {
      const scn = this.deps.scenarioBuilder.getById(actor, lineage.sourceScenarioId, correlationId);
      raiseConf(scn.confidentialityLevel, scn.requiresExecutiveApproval);
      lineage.sourceScenarioId = scn.scenarioId;
      lineage.sourceScenarioCode = scn.scenarioCode;
      pushAutoTrace({
        traceId: `TRC-SCN-${scn.scenarioCode}`.slice(0, 64),
        sourceModule: 'inc02_scenario_builder',
        sourceRefId: scn.scenarioId,
        label: `Skenario Latihan ${scn.scenarioCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: scn.status === 'approved',
      });
    }

    if (lineage.sourceGeneratorDraftId && this.deps.scenarioGenerator) {
      const gen = this.deps.scenarioGenerator.getById(actor, lineage.sourceGeneratorDraftId, correlationId);
      raiseConf(gen.confidentialityLevel, isRestrictedCompConfidentiality(gen.confidentialityLevel));
      lineage.sourceGeneratorDraftId = gen.generationId;
      pushAutoTrace({
        traceId: `TRC-GEN-${gen.generationId.slice(-8)}`.slice(0, 64),
        sourceModule: 'inc03_scenario_generator',
        sourceRefId: gen.generationId,
        label: `Draf Generator Skenario ${gen.generationId.slice(-8)} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: false,
      });
    }

    if (lineage.sourceMselId && this.deps.mselService) {
      const msel = this.deps.mselService.getById(actor, lineage.sourceMselId, correlationId);
      raiseConf(msel.confidentialityLevel, msel.requiresExecutiveApproval);
      lineage.sourceMselId = msel.mselId;
      lineage.sourceMselCode = msel.mselCode;
      pushAutoTrace({
        traceId: `TRC-MSEL-${msel.mselCode}`.slice(0, 64),
        sourceModule: 'inc04_msel',
        sourceRefId: msel.mselId,
        label: `MSEL ${msel.mselCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: msel.status === 'approved',
      });
    }

    if (lineage.sourceTtxSessionId && this.deps.ttxService) {
      const ttx = this.deps.ttxService.getById(actor, lineage.sourceTtxSessionId, correlationId);
      raiseConf(ttx.confidentialityLevel, ttx.requiresExecutiveApproval);
      lineage.sourceTtxSessionId = ttx.sessionId;
      lineage.sourceTtxSessionCode = ttx.sessionCode;
      pushAutoTrace({
        traceId: `TRC-TTX-${ttx.sessionCode}`.slice(0, 64),
        sourceModule: 'inc05_tabletop_sim',
        sourceRefId: ttx.sessionId,
        label: `Simulasi Tabletop ${ttx.sessionCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: ttx.status === 'completed',
      });
    }

    if (lineage.sourceCoordPlanId && this.deps.coordService) {
      const coord = this.deps.coordService.getById(actor, lineage.sourceCoordPlanId, correlationId);
      raiseConf(coord.confidentialityLevel, coord.requiresExecutiveApproval);
      lineage.sourceCoordPlanId = coord.planId;
      lineage.sourceCoordPlanCode = coord.planCode;
      pushAutoTrace({
        traceId: `TRC-COORD-${coord.planCode}`.slice(0, 64),
        sourceModule: 'inc06_coordination',
        sourceRefId: coord.planId,
        label: `Rencana Koordinasi ${coord.planCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: coord.status === 'approved',
      });
    }

    if (lineage.sourceEvaluationId && this.deps.evalService) {
      const ev = this.deps.evalService.getById(actor, lineage.sourceEvaluationId, correlationId);
      raiseConf(ev.confidentialityLevel, ev.requiresExecutiveApproval);
      lineage.sourceEvaluationId = ev.evaluationId;
      lineage.sourceEvaluationCode = ev.evaluationCode;
      pushAutoTrace({
        traceId: `TRC-EVAL-${ev.evaluationCode}`.slice(0, 64),
        sourceModule: 'inc07_evaluation',
        sourceRefId: ev.evaluationId,
        label: `Evaluasi Latihan ${ev.evaluationCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: ev.status === 'approved',
      });
    }

    if (lineage.sourceAarId && this.deps.aarService) {
      const aar = this.deps.aarService.getById(actor, lineage.sourceAarId, correlationId);
      raiseConf(aar.confidentialityLevel, aar.requiresExecutiveApproval);
      lineage.sourceAarId = aar.aarId;
      lineage.sourceAarCode = aar.aarCode;
      pushAutoTrace({
        traceId: `TRC-AAR-${aar.aarCode}`.slice(0, 64),
        sourceModule: 'inc08_aar',
        sourceRefId: aar.aarId,
        label: `After Action Report ${aar.aarCode} (Sintetis)`,
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: aar.status === 'approved',
      });
    }

    if (lineage.sourceCapaIds.length > 0 && this.deps.capaService) {
      const resolvedCapaIds: string[] = [];
      for (const cid of lineage.sourceCapaIds) {
        const capa = this.deps.capaService.getById(actor, cid, correlationId);
        raiseConf(capa.confidentialityLevel, capa.requiresExecutiveApproval);
        resolvedCapaIds.push(capa.capaId);
        pushAutoTrace({
          traceId: `TRC-CAPA-${capa.capaCode}`.slice(0, 64),
          sourceModule: 'inc09_capa',
          sourceRefId: capa.capaId,
          label: `CAPA ${capa.capaCode} (Sintetis)`,
          dataOrigin: 'SYNTHETIC',
          isActualComplianceEvidence: false,
          verifiedByHuman: capa.status === 'closed',
        });
      }
      lineage.sourceCapaIds = resolvedCapaIds;
    }

    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minConf)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan pemetaan (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }
    const finalConf = parsed.confidentialityLevel ?? minConf;
    const finalExecGate = execGate || isRestrictedCompConfidentiality(finalConf);

    const payload: AepCompPayload = {
      mappingCode: parsed.mappingCode,
      title: parsed.title,
      summary: parsed.summary,
      lineage,
      requirements: parsed.requirements ?? buildVerifiedRegulatoryRegister(),
      citations: parsed.citations as AepCompCitationRef[],
      evidenceTraces: [...parsed.evidenceTraces, ...autoTraces],
      matrixRows: parsed.matrixRows as AepCompMatrixRow[],
    };

    this.assertUniqueIds(payload);
    this.assertNoPromptInjection(this.collectTexts(payload));
    this.assertNoHardBlockedClaims(payload, {
      dataOrigin: parsed.dataOrigin,
      isOfficialCgkData: parsed.isOfficialCgkData,
      isActualComplianceClaim: parsed.isActualComplianceClaim,
      actualCompliantAllowed: parsed.actualCompliantAllowed,
    });

    const mappingId = makeId('aep_comp');
    const now = this.nowIso();
    const snapshotSha256 = this.computeSnapshot({
      mappingCode: payload.mappingCode,
      version: 1,
      airportCode,
      confidentialityLevel: finalConf,
      payload,
    });

    const record: AepCompRecord = {
      mappingId,
      mappingCode: payload.mappingCode,
      schemaVersion: AEP_COMP_SCHEMA_VERSION,
      version: 1,
      previousVersionId: null,
      airportCode,
      confidentialityLevel: finalConf,
      requiresExecutiveApproval: finalExecGate,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualComplianceRecord: false,
      humanApprovalRequired: true,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      disclaimer: AEP_COMP_DISCLAIMER,
      honestyNotice: AEP_COMP_HONESTY_NOTICE,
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

    this.records.set(mappingId, record);
    this.recordAuditOrRollback(
      () => {
        this.records.delete(mappingId);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.compliance.created',
          mappingCode: record.mappingCode,
          confidentialityLevel: finalConf,
          snapshotSha256,
          actualComplianceClaimed: false,
        },
      }
    );
    return cloneRecord(record);
  }

  public update(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    rawInput: unknown,
    correlationId = 'aep-comp-update'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.edit', correlationId, mappingId);
    const prev = this.mustGetRecord(actor, mappingId, correlationId);
    if (prev.status !== 'draft' && prev.status !== 'rejected') {
      throw new AppError(
        409,
        'COMPLIANCE_NOT_EDITABLE',
        `Pemetaan pada status '${prev.status}' bersifat immutable.`
      );
    }
    const parsed = updateInputSchema.parse(rawInput ?? {});
    const payload: AepCompPayload = {
      ...prev.payload,
      title: parsed.title ?? prev.payload.title,
      summary: parsed.summary ?? prev.payload.summary,
      requirements: parsed.requirements ?? prev.payload.requirements,
      citations: (parsed.citations as AepCompCitationRef[] | undefined) ?? prev.payload.citations,
      evidenceTraces:
        (parsed.evidenceTraces as AepCompEvidenceTrace[] | undefined) ?? prev.payload.evidenceTraces,
      matrixRows: (parsed.matrixRows as AepCompMatrixRow[] | undefined) ?? prev.payload.matrixRows,
    };

    for (const row of payload.matrixRows) {
      if (row.exerciseObjectiveCode) {
        this.assertActiveMasterRef(actor, row.exerciseObjectiveCode, correlationId, ['training_objective']);
      }
    }

    this.assertUniqueIds(payload);
    this.assertNoPromptInjection(this.collectTexts(payload));
    this.assertNoHardBlockedClaims(payload, {
      isOfficialCgkData: parsed.isOfficialCgkData,
      isActualComplianceClaim: parsed.isActualComplianceClaim,
      actualCompliantAllowed: parsed.actualCompliantAllowed,
    });

    const now = this.nowIso();
    const updated: AepCompRecord = {
      ...prev,
      payload,
      snapshotSha256: this.computeSnapshot({
        mappingCode: prev.mappingCode,
        version: prev.version,
        airportCode: prev.airportCode,
        confidentialityLevel: prev.confidentialityLevel,
        payload,
      }),
      updatedAt: now,
    };
    this.records.set(mappingId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(mappingId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.compliance.updated', version: prev.version },
      }
    );
    return cloneRecord(updated);
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-submit'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.submit', correlationId, mappingId);
    const prev = this.mustGetRecord(actor, mappingId, correlationId);
    if (!canTransitionCompStatus(prev.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi pemetaan dari '${prev.status}' ke 'in_review' tidak diizinkan.`
      );
    }
    const blocking = validateComplianceMapping(prev.payload).filter((i) => i.severity === 'blocking');
    if (blocking.length > 0) {
      throw new AppError(400, blocking[0].code, blocking[0].message);
    }
    const now = this.nowIso();
    const updated: AepCompRecord = {
      ...prev,
      status: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    this.records.set(mappingId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(mappingId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.compliance.submitted', status: 'in_review' },
      }
    );
    return cloneRecord(updated);
  }

  public review(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    rawReview: unknown,
    correlationId = 'aep-comp-review'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.approve', correlationId, mappingId);
    const prev = this.mustGetRecord(actor, mappingId, correlationId);
    const parsed = reviewInputSchema.parse(rawReview ?? {});
    this.assertNoPromptInjection([parsed.comment]);

    const nextStatus: AepCompRecordStatus = parsed.decision === 'approve' ? 'approved' : 'rejected';
    if (!canTransitionCompStatus(prev.status, nextStatus)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi pemetaan dari '${prev.status}' ke '${nextStatus}' tidak diizinkan.`
      );
    }

    // Segregation of Duties: creator or submitter cannot approve/reject own mapping
    if (actor.uid === prev.createdByUid || (prev.submittedByUid && actor.uid === prev.submittedByUid)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.compliance.sod_violation' },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pembuat atau pengaju pemetaan regulasi tidak boleh menyetujui/menolak rekamannya sendiri.'
      );
    }

    // Executive gate for L3/L4 approvals
    if (
      parsed.decision === 'approve' &&
      prev.requiresExecutiveApproval &&
      !hasAepCompCapability(actor, 'aep.compliance.approve_executive')
    ) {
      throw new AppError(
        403,
        'EXECUTIVE_APPROVAL_REQUIRED',
        'Persetujuan pemetaan regulasi L3/L4 wajib dilakukan pejabat eksekutif (department_head / system_administrator).'
      );
    }

    const now = this.nowIso();
    const updated: AepCompRecord = {
      ...prev,
      status: nextStatus,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: parsed.comment,
      updatedAt: now,
    };

    this.records.set(mappingId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(mappingId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: parsed.decision === 'approve' ? 'aep.compliance.approved' : 'aep.compliance.rejected',
          actualComplianceClaimed: false,
          comment: parsed.comment,
        },
      }
    );
    return cloneRecord(updated);
  }

  public reopen(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    rawReason: unknown,
    correlationId = 'aep-comp-reopen'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.edit', correlationId, mappingId);
    const prev = this.mustGetRecord(actor, mappingId, correlationId);
    if (prev.status !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Hanya pemetaan berstatus rejected yang dapat dibuka kembali ke draf (saat ini: ${prev.status}).`
      );
    }
    const parsed = reasonInputSchema.parse(rawReason ?? {});
    this.assertNoPromptInjection([parsed.reason]);

    const now = this.nowIso();
    const updated: AepCompRecord = {
      ...prev,
      status: 'draft',
      reviewComment: parsed.reason,
      updatedAt: now,
    };
    this.records.set(mappingId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(mappingId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.compliance.reopened', reason: parsed.reason },
      }
    );
    return cloneRecord(updated);
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-version'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.create', correlationId, mappingId);
    const base = this.mustGetRecord(actor, mappingId, correlationId);
    if (base.status !== 'approved') {
      throw new AppError(
        409,
        'VERSION_REQUIRES_APPROVED',
        'Versi baru hanya dapat dibuat dari pemetaan regulasi berstatus approved.'
      );
    }
    const newId = makeId('aep_comp');
    const nextVersion = base.version + 1;
    const now = this.nowIso();
    const payload = cloneRecord(base.payload);
    const next: AepCompRecord = {
      ...cloneRecord(base),
      mappingId: newId,
      version: nextVersion,
      previousVersionId: base.mappingId,
      status: 'draft',
      payload,
      snapshotSha256: this.computeSnapshot({
        mappingCode: base.mappingCode,
        version: nextVersion,
        airportCode: base.airportCode,
        confidentialityLevel: base.confidentialityLevel,
        payload,
      }),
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
        resourceType: 'aep_compliance',
        resourceId: newId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.compliance.version_created',
          previousVersionId: base.mappingId,
          version: nextVersion,
        },
      }
    );
    return cloneRecord(next);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    rawReason: unknown,
    correlationId = 'aep-comp-archive'
  ): AepCompRecord {
    this.assertCapability(actor, 'aep.compliance.archive', correlationId, mappingId);
    const prev = this.mustGetRecord(actor, mappingId, correlationId);
    if (!canTransitionCompStatus(prev.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Pemetaan pada status '${prev.status}' tidak dapat diarsipkan.`
      );
    }
    const parsed = reasonInputSchema.parse(rawReason ?? {});
    this.assertNoPromptInjection([parsed.reason]);

    const now = this.nowIso();
    const updated: AepCompRecord = {
      ...prev,
      status: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: parsed.reason,
      updatedAt: now,
    };
    this.records.set(mappingId, updated);
    this.recordAuditOrRollback(
      () => {
        this.records.set(mappingId, prev);
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: prev.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_compliance',
        resourceId: mappingId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.compliance.archived', reason: parsed.reason },
      }
    );
    return cloneRecord(updated);
  }

  public exportCsv(
    actor: AuthenticatedPrincipal,
    mappingId: string,
    correlationId = 'aep-comp-export'
  ): string {
    this.assertCapability(actor, 'aep.compliance.export', correlationId, mappingId);
    const rec = this.mustGetRecord(actor, mappingId, correlationId);
    const reqMap = new Map(rec.payload.requirements.map((r) => [r.requirementId, r]));
    const rows = [
      [
        'mapping_code',
        'version',
        'row_id',
        'requirement_id',
        'instrument_number',
        'effective_status',
        'source_verification',
        'compliance_status',
        'gap_severity',
        'objective_code',
        'linked_capa',
        'human_reviewed',
        'gap_summary',
      ].join(','),
    ];
    for (const m of rec.payload.matrixRows) {
      const req = reqMap.get(m.requirementId);
      rows.push(
        [
          csvSafeCell(rec.mappingCode),
          csvSafeCell(rec.version),
          csvSafeCell(m.rowId),
          csvSafeCell(m.requirementId),
          csvSafeCell(req?.instrumentNumber ?? 'UNKNOWN'),
          csvSafeCell(req?.effectiveStatus ?? 'pending_verification'),
          csvSafeCell(req?.sourceVerificationStatus ?? 'PENDING_VERIFICATION'),
          csvSafeCell(m.complianceStatus),
          csvSafeCell(m.gapSeverity ?? ''),
          csvSafeCell(m.exerciseObjectiveCode ?? ''),
          csvSafeCell(m.linkedCapaCode ?? ''),
          csvSafeCell(m.humanReviewed ? 'YES' : 'NO'),
          csvSafeCell(m.gapSummary),
        ].join(',')
      );
    }
    return rows.join('\n');
  }
}
