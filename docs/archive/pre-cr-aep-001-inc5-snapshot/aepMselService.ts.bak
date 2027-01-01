/**
 * ARFF CORE — CR-AEP-001 Increment 04
 * Isolated Master Scenario Events List (MSEL) Service.
 *
 * Integrates directly with:
 * - Increment 01 AepMasterDataService (reference validation, archive guard, confidentiality)
 * - Increment 02 AepScenarioBuilderService (create MSEL draft from scenario record)
 * - Increment 03 AepScenarioGeneratorService (create MSEL draft from generated synthetic draft)
 *
 * Enforces:
 * - Granular backward-compatible RBAC & airport scope isolation
 * - L3_RESTRICTED / L4_CONFIDENTIAL confidentiality inheritance & read isolation
 * - Strict SYNTHETIC provenance guard (official CGK data blocked)
 * - Prompt-injection / script-tag screening on free-text fields
 * - Complete DAG event sequencing, dependency, timeline, and contingency validation
 * - Immutable versioning (v1 -> approved -> v2 draft), human approval, SoD, executive gate
 * - SHA-256 snapshot integrity, mandatory AuditService recording with rollback on failure
 * - Formula-injection neutralized CSV export
 *
 * Training Aid Only · Zero Active AI API · Zero New Dependencies · USD 0.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
  type AepMasterDomain,
  type AepMasterRecord,
  type ScenarioClassificationMaster,
} from '../../../shared/aepMasterData.ts';
import {
  confidentialityRank,
  isHigherOrEqualConfidentiality,
} from '../../../shared/aepScenarioBuilder.ts';
import { hasPromptInjectionSignal } from '../../../shared/aepScenarioGenerator.ts';
import {
  AEP_MSEL_SCHEMA_VERSION,
  AEP_MSEL_TRAINING_DISCLAIMER,
  buildMselPayloadFromGeneratedDraft,
  buildMselPayloadFromScenario,
  canTransitionMselStatus,
  hasAepMselCapability,
  isRestrictedMselConfidentiality,
  validateMselEventGraph,
  type AepMselCapability,
  type AepMselEvent,
  type AepMselPayload,
  type AepMselRecord,
  type AepMselStatus,
  type MselGraphValidationResult,
} from '../../../shared/aepMsel.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import type { AepScenarioGeneratorService } from './aepScenarioGeneratorService.ts';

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
  const needsNeutralization = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsNeutralization ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Kode minimal 3 karakter.')
  .max(64, 'Kode maksimal 64 karakter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const eventSchema = z.object({
  eventId: codeSchema,
  sequenceNo: z.number().int().min(1).max(999),
  offsetMinutes: z.number().int().min(0).max(1440),
  simulatedTimeLabel: z.string().trim().min(2).max(32).optional(),
  phase: z.enum([
    'notifikasi',
    'aktivasi',
    'mobilisasi',
    'operasi_awal',
    'koordinasi',
    'stabilisasi',
    'evaluasi_penutupan',
  ]),
  eventKind: z.enum([
    'primary_inject',
    'contingency_inject',
    'decision_point',
    'escalation',
    'recovery_termination',
  ]),
  isContingency: z.boolean().default(false),
  contingencyForEventId: codeSchema.nullable().default(null),
  contingencyActivationCondition: z.string().trim().max(400).nullable().default(null),
  triggerType: z.enum([
    'time_based',
    'condition_based',
    'event_dependent',
    'manual_controller',
  ]),
  triggerCondition: z.string().trim().min(3).max(400),
  channel: z.enum(['radio_simulasi', 'telepon_simulasi', 'verbal_ttx', 'tertulis_simulasi']),
  controllerRoleCode: codeSchema,
  participantRoleCodes: z.array(codeSchema).min(1).max(15),
  agencyCodes: z.array(codeSchema).min(1).max(20),
  injectMessage: z.string().trim().min(5).max(800),
  expectedActions: z.array(z.string().trim().min(3).max(400)).min(1).max(15),
  objectiveCodes: z.array(codeSchema).max(20).default([]),
  evaluationCriteriaCodes: z.array(codeSchema).max(20).default([]),
  dependsOnEventIds: z.array(codeSchema).max(20).default([]),
  sourceNote: z.string().trim().max(400).default('Placeholder sintetis (non-operasional).'),
  isSyntheticPlaceholder: z.literal(true).default(true),
});

const mselPayloadSchema = z.object({
  mselCode: codeSchema,
  title: z.string().trim().min(5).max(140),
  summary: z.string().trim().min(5).max(800),
  sourceType: z.enum(['manual', 'scenario_builder', 'scenario_generator']).default('manual'),
  sourceScenarioId: z.string().trim().max(80).nullable().default(null),
  sourceGenerationId: z.string().trim().max(80).nullable().default(null),
  scenarioCode: codeSchema.nullable().default(null),
  exerciseTypeCode: codeSchema,
  classificationCode: codeSchema,
  durationMinutes: z.number().int().min(10).max(1440),
  objectiveCodes: z.array(codeSchema).min(1).max(20),
  evaluationCriteriaCodes: z.array(codeSchema).min(1).max(20),
  events: z.array(eventSchema).min(1).max(100),
  safetyBoundariesNote: z.string().trim().max(400).optional(),
  airportCode: z.string().trim().min(3).max(8).optional(),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  changeSummary: z.string().trim().max(400).optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
});

export interface AepMselListFilters {
  status?: AepMselStatus;
  mselCode?: string;
  search?: string;
}

export interface AepMselDecisionInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepMselService {
  private readonly records = new Map<string, AepMselRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly scenarioBuilder: AepScenarioBuilderService;
  private readonly scenarioGenerator: AepScenarioGeneratorService;

  constructor(
    audit: AuditService,
    masterData: AepMasterDataService,
    scenarioBuilder: AepScenarioBuilderService,
    scenarioGenerator: AepScenarioGeneratorService
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.scenarioBuilder = scenarioBuilder;
    this.scenarioGenerator = scenarioGenerator;
  }

  private assertSyntheticOnly(raw: Record<string, unknown>): void {
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 04 hanya mengizinkan MSEL sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (raw.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
  }

  private assertNoPromptInjection(payload: AepMselPayload): void {
    const texts: Array<string | null | undefined> = [
      payload.title,
      payload.summary,
      payload.safetyBoundariesNote,
    ];
    for (const evt of payload.events) {
      texts.push(
        evt.triggerCondition,
        evt.injectMessage,
        evt.contingencyActivationCondition,
        evt.sourceNote,
        ...evt.expectedActions
      );
    }
    if (texts.some((t) => hasPromptInjectionSignal(t))) {
      throw new AppError(
        400,
        'PROMPT_INJECTION_DETECTED',
        'Konten MSEL ditolak karena mengandung pola instruksi atau skrip yang melanggar batas keamanan.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepMselCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepMselCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_msel',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.msel.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan MSEL ini.`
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
        resourceType: 'aep_msel',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.msel.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: MSEL berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepMselRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedMselConfidentiality(rec.confidentialityLevel) &&
      !hasAepMselCapability(actor, 'aep.msel.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  private lookupMasterRef(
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
        `Referensi master data "${normalized}" pada domain "${domain}" tidak ditemukan atau di luar akses Anda.`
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

  private validateAndNormalizePayload(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    airportCodeOverride: string | undefined,
    minInheritedConf: ConfidentialityLevel,
    inheritedExecGate: boolean,
    correlationId: string
  ): {
    readonly payload: AepMselPayload;
    readonly airportCode: string;
    readonly confidentialityLevel: ConfidentialityLevel;
    readonly requiresExecutiveApproval: boolean;
    readonly changeSummary: string;
    readonly validation: MselGraphValidationResult;
  } {
    const parsed = mselPayloadSchema.parse(rawInput);
    const targetAirport = (
      airportCodeOverride ||
      parsed.airportCode ||
      actor.activeAirportCode ||
      'CGK'
    ).toUpperCase();
    this.assertAirportScope(actor, targetAirport, correlationId, parsed.mselCode);

    const events: AepMselEvent[] = parsed.events.map((evt) => {
      const eventId = evt.eventId.toUpperCase();
      const offset = evt.offsetMinutes;
      const isContingency = evt.eventKind === 'contingency_inject' || evt.isContingency;
      return {
        eventId,
        sequenceNo: evt.sequenceNo,
        offsetMinutes: offset,
        simulatedTimeLabel: evt.simulatedTimeLabel || `T+${String(offset).padStart(2, '0')}`,
        phase: evt.phase,
        eventKind: isContingency ? 'contingency_inject' : evt.eventKind,
        isContingency,
        contingencyForEventId: evt.contingencyForEventId
          ? evt.contingencyForEventId.toUpperCase()
          : null,
        contingencyActivationCondition: evt.contingencyActivationCondition ?? null,
        triggerType: evt.triggerType,
        triggerCondition: evt.triggerCondition,
        channel: evt.channel,
        controllerRoleCode: evt.controllerRoleCode.toUpperCase(),
        participantRoleCodes: [...new Set(evt.participantRoleCodes.map((c) => c.toUpperCase()))],
        agencyCodes: [...new Set(evt.agencyCodes.map((c) => c.toUpperCase()))],
        injectMessage: evt.injectMessage,
        expectedActions: evt.expectedActions.map((a) => a.trim()),
        objectiveCodes: [...new Set(evt.objectiveCodes.map((c) => c.toUpperCase()))],
        evaluationCriteriaCodes: [
          ...new Set(evt.evaluationCriteriaCodes.map((c) => c.toUpperCase())),
        ],
        dependsOnEventIds: [...new Set(evt.dependsOnEventIds.map((c) => c.toUpperCase()))],
        sourceNote: evt.sourceNote,
        isSyntheticPlaceholder: true,
      };
    });

    const payload: AepMselPayload = {
      mselCode: parsed.mselCode.toUpperCase(),
      title: parsed.title,
      summary: parsed.summary,
      sourceType: parsed.sourceType,
      sourceScenarioId: parsed.sourceScenarioId,
      sourceGenerationId: parsed.sourceGenerationId,
      scenarioCode: parsed.scenarioCode ? parsed.scenarioCode.toUpperCase() : null,
      exerciseTypeCode: parsed.exerciseTypeCode.toUpperCase(),
      classificationCode: parsed.classificationCode.toUpperCase(),
      durationMinutes: parsed.durationMinutes,
      objectiveCodes: [...new Set(parsed.objectiveCodes.map((c) => c.toUpperCase()))],
      evaluationCriteriaCodes: [
        ...new Set(parsed.evaluationCriteriaCodes.map((c) => c.toUpperCase())),
      ],
      events,
      safetyBoundariesNote: parsed.safetyBoundariesNote || AEP_MSEL_TRAINING_DISCLAIMER,
    };

    this.assertNoPromptInjection(payload);

    // Master data validation (non-archived, authorized, airport-scoped)
    const exerciseType = this.lookupMasterRef(
      actor,
      'exercise_type',
      payload.exerciseTypeCode,
      targetAirport,
      correlationId
    );
    const classification = this.lookupMasterRef(
      actor,
      'scenario_classification',
      payload.classificationCode,
      targetAirport,
      correlationId
    ) as ScenarioClassificationMaster;

    if (!classification.allowedExerciseTypeCodes.includes(exerciseType.code)) {
      throw new AppError(
        400,
        'INCOMPATIBLE_EXERCISE_TYPE',
        `Jenis latihan "${exerciseType.code}" tidak diizinkan oleh klasifikasi "${classification.code}".`
      );
    }

    const refs: AepMasterRecord[] = [exerciseType, classification];
    for (const objCode of payload.objectiveCodes) {
      refs.push(
        this.lookupMasterRef(actor, 'training_objective', objCode, targetAirport, correlationId)
      );
    }
    for (const critCode of payload.evaluationCriteriaCodes) {
      refs.push(
        this.lookupMasterRef(actor, 'evaluation_criteria', critCode, targetAirport, correlationId)
      );
    }

    const roleCodes = new Set<string>();
    const agencyCodes = new Set<string>();
    for (const evt of payload.events) {
      roleCodes.add(evt.controllerRoleCode);
      for (const r of evt.participantRoleCodes) roleCodes.add(r);
      for (const a of evt.agencyCodes) agencyCodes.add(a);
    }
    for (const rc of roleCodes) {
      refs.push(this.lookupMasterRef(actor, 'exercise_role', rc, targetAirport, correlationId));
    }
    for (const ac of agencyCodes) {
      refs.push(this.lookupMasterRef(actor, 'agency', ac, targetAirport, correlationId));
    }

    // Graph, timeline, dependency & contingency validation
    const validation = validateMselEventGraph({
      durationMinutes: payload.durationMinutes,
      objectiveCodes: payload.objectiveCodes,
      evaluationCriteriaCodes: payload.evaluationCriteriaCodes,
      events: payload.events,
    });
    if (!validation.valid) {
      const first = validation.errors[0];
      throw new AppError(
        400,
        'MSEL_GRAPH_INVALID',
        first ? first.message : 'Struktur dependensi/timeline MSEL tidak valid.',
        { graph: validation.errors.map((e) => `${e.code}: ${e.message}`) }
      );
    }

    // Confidentiality inheritance & downgrade block
    let minRequired: ConfidentialityLevel = minInheritedConf;
    for (const lvl of [classification.defaultConfidentiality, ...refs.map((r) => r.confidentialityLevel)]) {
      if (confidentialityRank(lvl) > confidentialityRank(minRequired)) {
        minRequired = lvl;
      }
    }
    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minRequired)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari referensi/sumber (${minRequired}).`
      );
    }

    const effectiveConf = parsed.confidentialityLevel ?? minRequired;
    const requiresExecutiveApproval =
      inheritedExecGate ||
      Boolean(classification.requiresExecutiveApproval) ||
      confidentialityRank(effectiveConf) >= confidentialityRank('L3_RESTRICTED');

    return {
      payload,
      airportCode: targetAirport,
      confidentialityLevel: effectiveConf,
      requiresExecutiveApproval,
      changeSummary: parsed.changeSummary || 'Draf MSEL sintetis awal.',
      validation,
    };
  }

  private persistNewRecord(
    actor: AuthenticatedPrincipal,
    params: {
      payload: AepMselPayload;
      airportCode: string;
      confidentialityLevel: ConfidentialityLevel;
      requiresExecutiveApproval: boolean;
      version: number;
      previousVersionId: string | null;
      changeSummary: string;
      auditAction: string;
      correlationId: string;
    }
  ): AepMselRecord {
    const now = new Date().toISOString();
    const mselId = makeId('aep_msel');
    const snapshotSha256 = canonicalSha256(params.payload);

    const record: AepMselRecord = {
      mselId,
      mselCode: params.payload.mselCode,
      schemaVersion: AEP_MSEL_SCHEMA_VERSION,
      version: params.version,
      previousVersionId: params.previousVersionId,
      airportCode: params.airportCode,
      confidentialityLevel: params.confidentialityLevel,
      requiresExecutiveApproval: params.requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      trainingDisclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
      status: 'draft',
      payload: params.payload,
      snapshotSha256,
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
      changeSummary: params.changeSummary.slice(0, 400),
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(mselId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: params.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId: params.correlationId,
        metadata: {
          aepAction: params.auditAction,
          mselCode: record.mselCode,
          version: record.version,
          sourceType: record.payload.sourceType,
          eventCount: record.payload.events.length,
          snapshotSha256,
          dataOrigin: 'SYNTHETIC',
        },
        afterSnapshot: {
          mselCode: record.mselCode,
          version: record.version,
          status: 'draft',
          confidentialityLevel: record.confidentialityLevel,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(mselId);
      throw err;
    }

    return cloneRecord(record);
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepMselListFilters = {},
    correlationId = 'aep-msel-list'
  ): AepMselRecord[] {
    this.assertCapability(actor, 'aep.msel.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const codeFilter = filters.mselCode?.trim().toUpperCase();
    const out: AepMselRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (codeFilter && rec.mselCode !== codeFilter) continue;
      if (q) {
        const hay = `${rec.mselCode} ${rec.payload.title} ${rec.payload.summary}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.version - a.version);
  }

  public getById(
    actor: AuthenticatedPrincipal,
    mselId: string,
    correlationId = 'aep-msel-get'
  ): AepMselRecord {
    this.assertCapability(actor, 'aep.msel.read', correlationId, mselId);
    const rec = this.records.get(mselId);
    if (!rec) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, mselId);
    if (
      isRestrictedMselConfidentiality(rec.confidentialityLevel) &&
      !hasAepMselCapability(actor, 'aep.msel.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.msel.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'MSEL berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return cloneRecord(rec);
  }

  public listVersionHistory(
    actor: AuthenticatedPrincipal,
    mselId: string,
    correlationId = 'aep-msel-versions'
  ): AepMselRecord[] {
    const anchor = this.getById(actor, mselId, correlationId);
    const out: AepMselRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.mselCode === anchor.mselCode && rec.airportCode === anchor.airportCode) {
        if (this.canViewRecord(actor, rec)) out.push(cloneRecord(rec));
      }
    }
    return out.sort((a, b) => a.version - b.version);
  }

  public validateRecord(
    actor: AuthenticatedPrincipal,
    mselId: string,
    correlationId = 'aep-msel-validate'
  ): MselGraphValidationResult {
    const rec = this.getById(actor, mselId, correlationId);
    return validateMselEventGraph({
      durationMinutes: rec.payload.durationMinutes,
      objectiveCodes: rec.payload.objectiveCodes,
      evaluationCriteriaCodes: rec.payload.evaluationCriteriaCodes,
      events: rec.payload.events,
    });
  }

  public createDraft(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId: string
  ): AepMselRecord {
    this.assertCapability(actor, 'aep.msel.create', correlationId, 'create');
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticOnly(preObj);

    const validated = this.validateAndNormalizePayload(
      actor,
      rawInput,
      undefined,
      'L1_PUBLIC',
      false,
      correlationId
    );
    return this.persistNewRecord(actor, {
      ...validated,
      version: 1,
      previousVersionId: null,
      auditAction: 'aep.msel.draft_created',
      correlationId,
    });
  }

  public createFromScenario(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    options: { mselCode?: string; confidentialityLevel?: ConfidentialityLevel; changeSummary?: string } = {},
    correlationId = 'aep-msel-from-scenario'
  ): AepMselRecord {
    this.assertCapability(actor, 'aep.msel.create', correlationId, scenarioId);
    const scenario = this.scenarioBuilder.getById(actor, scenarioId, correlationId);
    const derived = buildMselPayloadFromScenario(scenario, options.mselCode);
    const validated = this.validateAndNormalizePayload(
      actor,
      {
        ...derived,
        airportCode: scenario.airportCode,
        confidentialityLevel: options.confidentialityLevel,
        changeSummary:
          options.changeSummary ||
          `Diturunkan dari Scenario Builder ${scenario.scenarioCode} v${scenario.versionNumber}.`,
        dataOrigin: 'SYNTHETIC',
        isOfficialCgkData: false,
      },
      scenario.airportCode,
      scenario.confidentialityLevel,
      scenario.requiresExecutiveApproval,
      correlationId
    );
    return this.persistNewRecord(actor, {
      ...validated,
      version: 1,
      previousVersionId: null,
      auditAction: 'aep.msel.created_from_scenario',
      correlationId,
    });
  }

  public createFromGeneratedDraft(
    actor: AuthenticatedPrincipal,
    generationId: string,
    options: { mselCode?: string; confidentialityLevel?: ConfidentialityLevel; changeSummary?: string } = {},
    correlationId = 'aep-msel-from-generator'
  ): AepMselRecord {
    this.assertCapability(actor, 'aep.msel.create', correlationId, generationId);
    const genDraft = this.scenarioGenerator.getById(actor, generationId, correlationId);
    const derived = buildMselPayloadFromGeneratedDraft(genDraft, options.mselCode);
    const validated = this.validateAndNormalizePayload(
      actor,
      {
        ...derived,
        airportCode: genDraft.airportCode,
        confidentialityLevel: options.confidentialityLevel,
        changeSummary:
          options.changeSummary ||
          `Diturunkan dari Scenario Generator ${genDraft.generationId} (SYNTHETIC).`,
        dataOrigin: 'SYNTHETIC',
        isOfficialCgkData: false,
      },
      genDraft.airportCode,
      genDraft.confidentialityLevel,
      genDraft.requiresExecutiveApproval,
      correlationId
    );
    return this.persistNewRecord(actor, {
      ...validated,
      version: 1,
      previousVersionId: null,
      auditAction: 'aep.msel.created_from_generator',
      correlationId,
    });
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    mselId: string,
    rawInput: unknown,
    correlationId: string
  ): AepMselRecord {
    const existing = this.records.get(mselId);
    if (!existing) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.update', correlationId, mselId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, mselId);
    if (existing.status !== 'draft') {
      throw new AppError(
        409,
        'MSEL_NOT_EDITABLE',
        `MSEL berstatus "${existing.status}" tidak dapat diubah. Buat versi baru jika sudah disetujui.`
      );
    }

    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticOnly(preObj);

    const validated = this.validateAndNormalizePayload(
      actor,
      rawInput,
      existing.airportCode,
      existing.confidentialityLevel,
      existing.requiresExecutiveApproval,
      correlationId
    );
    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const snapshotSha256 = canonicalSha256(validated.payload);

    const updated: AepMselRecord = {
      ...existing,
      mselCode: validated.payload.mselCode,
      confidentialityLevel: validated.confidentialityLevel,
      requiresExecutiveApproval: validated.requiresExecutiveApproval,
      payload: validated.payload,
      snapshotSha256,
      changeSummary: validated.changeSummary,
      updatedAt: now,
    };

    this.records.set(mselId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_update',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.msel.draft_updated',
          mselCode: updated.mselCode,
          version: updated.version,
          eventCount: updated.payload.events.length,
          snapshotSha256,
        },
        beforeSnapshot: { snapshotSha256: before.snapshotSha256 },
        afterSnapshot: { snapshotSha256 },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(mselId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    mselId: string,
    rawInput: unknown,
    correlationId: string
  ): AepMselRecord {
    const base = this.records.get(mselId);
    if (!base) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.create', correlationId, mselId);
    this.assertAirportScope(actor, base.airportCode, correlationId, mselId);
    if (base.status !== 'approved') {
      throw new AppError(
        409,
        'MSEL_VERSION_REQUIRES_APPROVED',
        'Versi baru hanya dapat dibuat dari MSEL yang sudah berstatus approved.'
      );
    }

    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticOnly(preObj);

    const merged = {
      ...base.payload,
      ...preObj,
      mselCode: base.mselCode,
    };
    const validated = this.validateAndNormalizePayload(
      actor,
      merged,
      base.airportCode,
      base.confidentialityLevel,
      base.requiresExecutiveApproval,
      correlationId
    );
    return this.persistNewRecord(actor, {
      ...validated,
      version: base.version + 1,
      previousVersionId: base.mselId,
      changeSummary: validated.changeSummary || `Pembaruan dari v${base.version}.`,
      auditAction: 'aep.msel.new_version_created',
      correlationId,
    });
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    mselId: string,
    correlationId: string
  ): AepMselRecord {
    const existing = this.records.get(mselId);
    if (!existing) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.submit', correlationId, mselId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, mselId);
    if (!canTransitionMselStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status MSEL dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }

    const check = validateMselEventGraph({
      durationMinutes: existing.payload.durationMinutes,
      objectiveCodes: existing.payload.objectiveCodes,
      evaluationCriteriaCodes: existing.payload.evaluationCriteriaCodes,
      events: existing.payload.events,
    });
    if (!check.valid) {
      throw new AppError(
        400,
        'MSEL_GRAPH_INVALID',
        check.errors[0].message,
        { graph: check.errors.map((e) => `${e.code}: ${e.message}`) }
      );
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepMselRecord = {
      ...existing,
      status: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };

    this.records.set(mselId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.msel.submit', mselCode: updated.mselCode, version: updated.version },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'in_review' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(mselId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    mselId: string,
    input: AepMselDecisionInput,
    correlationId: string
  ): AepMselRecord {
    const existing = this.records.get(mselId);
    if (!existing) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.approve', correlationId, mselId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.msel.approve_executive', correlationId, mselId);
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, mselId);

    if (!canTransitionMselStatus(existing.status, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status MSEL dari "${existing.status}" ke "${input.decision}" tidak diizinkan.`
      );
    }

    // Segregation of Duties (SoD): maker or submitter MUST NOT review own MSEL
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.msel.sod_violation',
          mselCode: existing.mselCode,
          decision: input.decision,
        },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): pembuat atau pengaju MSEL tidak dapat meninjau/menyetujui MSEL sendiri.'
      );
    }

    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepMselRecord = {
      ...existing,
      status: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName.slice(0, 120),
      reviewedAt: now,
      reviewComment: comment.slice(0, 600),
      updatedAt: now,
    };

    this.records.set(mselId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: input.decision === 'approved' ? 'aep.msel.approve' : 'aep.msel.reject',
          mselCode: updated.mselCode,
          version: updated.version,
          snapshotSha256: updated.snapshotSha256,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: input.decision, reviewComment: updated.reviewComment },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(mselId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    mselId: string,
    reason: string,
    correlationId: string
  ): AepMselRecord {
    const existing = this.records.get(mselId);
    if (!existing) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.update', correlationId, mselId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, mselId);
    if (existing.status !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Hanya MSEL berstatus rejected yang dapat dibuka ulang menjadi draft.'
      );
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan revisi minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepMselRecord = {
      ...existing,
      status: 'draft',
      submittedByUid: null,
      submittedAt: null,
      changeSummary: `Dibuka ulang untuk revisi: ${trimmed.slice(0, 350)}`,
      updatedAt: now,
    };

    this.records.set(mselId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.msel.reopen', mselCode: updated.mselCode },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'draft' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(mselId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    mselId: string,
    reason: string,
    correlationId: string
  ): AepMselRecord {
    const existing = this.records.get(mselId);
    if (!existing) {
      throw new AppError(404, 'AEP_MSEL_NOT_FOUND', 'MSEL tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.msel.archive', correlationId, mselId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, mselId);
    if (!canTransitionMselStatus(existing.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status MSEL dari "${existing.status}" ke "archived" tidak diizinkan.`
      );
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan pengarsipan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepMselRecord = {
      ...existing,
      status: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: trimmed.slice(0, 600),
      updatedAt: now,
    };

    this.records.set(mselId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_msel',
        resourceId: mselId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.msel.archive', mselCode: updated.mselCode },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'archived', reason: updated.archiveReason },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(mselId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public verifySnapshotIntegrity(mselId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(mselId);
    if (!rec) return { valid: false, expected: null, actual: null };
    const actual = canonicalSha256(rec.payload);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public exportMselCsv(
    actor: AuthenticatedPrincipal,
    mselId: string,
    correlationId = 'aep-msel-export'
  ): string {
    this.assertCapability(actor, 'aep.msel.export', correlationId, mselId);
    const rec = this.getById(actor, mselId, correlationId);
    const header = [
      'mselCode',
      'version',
      'status',
      'eventId',
      'sequenceNo',
      'offsetMinutes',
      'simulatedTimeLabel',
      'phase',
      'eventKind',
      'isContingency',
      'contingencyForEventId',
      'triggerType',
      'triggerCondition',
      'channel',
      'controllerRoleCode',
      'participantRoleCodes',
      'agencyCodes',
      'dependsOnEventIds',
      'injectMessage',
      'expectedActions',
      'objectiveCodes',
      'evaluationCriteriaCodes',
      'disclaimer',
    ];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const evt of [...rec.payload.events].sort(
      (a, b) => a.offsetMinutes - b.offsetMinutes || a.sequenceNo - b.sequenceNo
    )) {
      lines.push(
        [
          rec.mselCode,
          rec.version,
          rec.status,
          evt.eventId,
          evt.sequenceNo,
          evt.offsetMinutes,
          evt.simulatedTimeLabel,
          evt.phase,
          evt.eventKind,
          evt.isContingency,
          evt.contingencyForEventId ?? '',
          evt.triggerType,
          evt.triggerCondition,
          evt.channel,
          evt.controllerRoleCode,
          evt.participantRoleCodes.join('; '),
          evt.agencyCodes.join('; '),
          evt.dependsOnEventIds.join('; '),
          evt.injectMessage,
          evt.expectedActions.join(' | '),
          evt.objectiveCodes.join('; '),
          evt.evaluationCriteriaCodes.join('; '),
          AEP_MSEL_TRAINING_DISCLAIMER,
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
      resourceType: 'aep_msel',
      resourceId: mselId,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        aepAction: 'aep.msel.export_csv',
        mselCode: rec.mselCode,
        version: rec.version,
        rowCount: rec.payload.events.length,
      },
    });
    return lines.join('\n');
  }
}
