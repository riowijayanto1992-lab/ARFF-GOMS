/**
 * ARFF CORE — CR-AEP-001 Increment 03
 * Isolated Synthetic Scenario Generator Service.
 *
 * Defaults strictly to UnconfiguredAiProvider (zero live LLM calls).
 * Integrates directly with:
 * - Increment 01 AepMasterDataService (validates all referenced master codes & confidentiality)
 * - Increment 02 AepScenarioBuilderService (promotes human-approved drafts into Scenario Builder)
 *
 * Enforces:
 * - Granular backward-compatible RBAC & airport scope isolation
 * - L3_RESTRICTED / L4_CONFIDENTIAL confidentiality inheritance & read isolation
 * - Strict SYNTHETIC provenance guard & external AI API block
 * - Prompt-injection screening on user hint fields
 * - Mandatory watermark & AI disclosure on every generated draft
 * - Segregation of Duties (SoD): maker/submitter !== reviewer
 * - Executive approval gate for complex/restricted classifications
 * - SHA-256 input & output integrity digests
 * - Mandatory AuditService recording with rollback on failure
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
  type AepMasterDomain,
  type AepMasterRecord,
  type EmergencyCategoryMaster,
  type ScenarioClassificationMaster,
} from '../../../shared/aepMasterData.ts';
import {
  confidentialityRank,
  isHigherOrEqualConfidentiality,
} from '../../../shared/aepScenarioBuilder.ts';
import {
  AEP_AI_GENERATED_WATERMARK,
  AEP_SYNTHETIC_PROVIDER_ID,
  AEP_TRAINING_AID_DISCLAIMER,
  AEP_UNCONFIGURED_PROVIDER_ID,
  canTransitionGeneratorStatus,
  hasAepGeneratorCapability,
  hasPromptInjectionSignal,
  isRestrictedGeneratedConfidentiality,
  type AepGeneratedDraftRecord,
  type AepGeneratedDraftStatus,
  type AepGeneratorCapability,
  type AepScenarioGenerationRequest,
  type AepScenarioProviderId,
} from '../../../shared/aepScenarioGenerator.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import {
  DeterministicSyntheticProvider,
  UnconfiguredAiProvider,
  type ScenarioGeneratorProvider,
} from './aepScenarioProviders.ts';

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

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Kode minimal 3 karakter.')
  .max(64, 'Kode maksimal 64 karakter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const generationRequestSchema = z.object({
  scenarioCode: codeSchema,
  exerciseTypeCode: codeSchema,
  emergencyCategoryCode: codeSchema,
  classificationCode: codeSchema,
  locationCode: codeSchema,
  aircraftReferenceCode: codeSchema.nullable().default(null),
  durationMinutes: z.number().int().min(20).max(1440),
  complexityLevel: z.enum(['basic', 'intermediate', 'advanced']),
  timeOfDay: z.enum(['dawn', 'day', 'dusk', 'night']),
  weatherCondition: z.enum([
    'clear_optimum',
    'rain_wet_surface',
    'low_visibility',
    'strong_crosswind',
    'synthetic_other',
  ]),
  agencyCodes: z.array(codeSchema).min(1, 'Minimal 1 instansi terkait.').max(20),
  titleHint: z.string().trim().max(120).optional(),
  focusAreaNote: z.string().trim().max(300).optional(),
  airportCode: z.string().trim().min(3).max(8).optional(),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  providerId: z
    .enum([AEP_UNCONFIGURED_PROVIDER_ID, AEP_SYNTHETIC_PROVIDER_ID])
    .optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  allowExternalAi: z.boolean().optional(),
});

export interface AepGeneratorListFilters {
  status?: AepGeneratedDraftStatus;
  search?: string;
}

export interface AepGeneratorDecisionInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export interface AepGenerateResult {
  readonly blocked: boolean;
  readonly providerId: AepScenarioProviderId;
  readonly providerStatus: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED' | 'DETERMINISTIC_SYNTHETIC';
  readonly modelIdentifier: string;
  readonly message: string;
  readonly draft: AepGeneratedDraftRecord | null;
}

export class AepScenarioGeneratorService {
  private readonly records = new Map<string, AepGeneratedDraftRecord>();
  private readonly providers = new Map<AepScenarioProviderId, ScenarioGeneratorProvider>();
  private readonly defaultProviderId: AepScenarioProviderId = AEP_UNCONFIGURED_PROVIDER_ID;
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly scenarioBuilder: AepScenarioBuilderService;

  constructor(
    audit: AuditService,
    masterData: AepMasterDataService,
    scenarioBuilder: AepScenarioBuilderService,
    options: { registerSyntheticProvider?: boolean } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.scenarioBuilder = scenarioBuilder;

    // Default provider is ALWAYS UnconfiguredAiProvider (fail-closed, zero external AI)
    const unconfigured = new UnconfiguredAiProvider();
    this.providers.set(unconfigured.providerId, unconfigured);

    if (options.registerSyntheticProvider !== false) {
      const synthetic = new DeterministicSyntheticProvider();
      this.providers.set(synthetic.providerId, synthetic);
    }
  }

  public getProviderCatalog() {
    return [...this.providers.values()].map((p) => ({
      providerId: p.providerId,
      isDefault: p.providerId === this.defaultProviderId,
      isLiveAiConfigured: p.isLiveAiConfigured,
      description: p.description,
    }));
  }

  private computeOutputDigest(rec: Pick<
    AepGeneratedDraftRecord,
    'proposedScenarioPayload' | 'proposedInjects' | 'proposedObjectives' | 'proposedEvaluationCriteria'
  >): string {
    return canonicalSha256({
      proposedScenarioPayload: rec.proposedScenarioPayload,
      proposedInjects: rec.proposedInjects,
      proposedObjectives: rec.proposedObjectives,
      proposedEvaluationCriteria: rec.proposedEvaluationCriteria,
    });
  }

  private assertSyntheticAndNoLiveAi(raw: Record<string, unknown>): void {
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 03 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (raw.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
    if (raw.allowExternalAi === true) {
      throw new AppError(
        403,
        'AI_API_DISABLED',
        'Pemanggilan API AI eksternal tetap dinonaktifkan pada Increment 03 (anggaran USD 0).'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepGeneratorCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepGeneratorCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_generator',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.generator.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan Scenario Generator ini.`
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
        resourceType: 'aep_scenario_generator',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.generator.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: draf generator berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepGeneratedDraftRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedGeneratedConfidentiality(rec.confidentialityLevel) &&
      !hasAepGeneratorCapability(actor, 'aep.generator.restricted_read')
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

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepGeneratorListFilters = {},
    correlationId = 'aep-gen-list'
  ): AepGeneratedDraftRecord[] {
    this.assertCapability(actor, 'aep.generator.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepGeneratedDraftRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (q) {
        const hay = `${rec.scenarioCode} ${rec.proposedScenarioPayload.title} ${rec.proposedScenarioPayload.summary}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    generationId: string,
    correlationId = 'aep-gen-get'
  ): AepGeneratedDraftRecord {
    this.assertCapability(actor, 'aep.generator.read', correlationId, generationId);
    const rec = this.records.get(generationId);
    if (!rec) {
      throw new AppError(404, 'AEP_GENERATION_NOT_FOUND', 'Draf generator tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, generationId);
    if (
      isRestrictedGeneratedConfidentiality(rec.confidentialityLevel) &&
      !hasAepGeneratorCapability(actor, 'aep.generator.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Draf generator berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return cloneRecord(rec);
  }

  public async generate(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId: string
  ): Promise<AepGenerateResult> {
    this.assertCapability(actor, 'aep.generator.generate', correlationId, 'generate');
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
    this.assertSyntheticAndNoLiveAi(preObj);

    const parsed = generationRequestSchema.parse(rawInput);
    if (hasPromptInjectionSignal(parsed.titleHint) || hasPromptInjectionSignal(parsed.focusAreaNote)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_generator',
        resourceId: parsed.scenarioCode,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.generator.prompt_injection_blocked' },
      });
      throw new AppError(
        400,
        'PROMPT_INJECTION_DETECTED',
        'Input ditolak karena mengandung pola instruksi yang melanggar batas keamanan generator.'
      );
    }

    const targetAirport = (parsed.airportCode || actor.activeAirportCode || 'CGK').toUpperCase();
    this.assertAirportScope(actor, targetAirport, correlationId, parsed.scenarioCode);

    // Resolve provider — default ALWAYS UnconfiguredAiProvider
    const requestedProviderId: AepScenarioProviderId =
      parsed.providerId ?? this.defaultProviderId;
    const provider = this.providers.get(requestedProviderId);
    if (!provider) {
      throw new AppError(
        400,
        'PROVIDER_NOT_AVAILABLE',
        `Penyedia generator "${requestedProviderId}" tidak terdaftar.`
      );
    }

    // Normalize request codes
    const normalizedReq: AepScenarioGenerationRequest = {
      ...parsed,
      scenarioCode: parsed.scenarioCode.toUpperCase(),
      exerciseTypeCode: parsed.exerciseTypeCode.toUpperCase(),
      emergencyCategoryCode: parsed.emergencyCategoryCode.toUpperCase(),
      classificationCode: parsed.classificationCode.toUpperCase(),
      locationCode: parsed.locationCode.toUpperCase(),
      aircraftReferenceCode: parsed.aircraftReferenceCode
        ? parsed.aircraftReferenceCode.toUpperCase()
        : null,
      agencyCodes: [...new Set(parsed.agencyCodes.map((c) => c.toUpperCase()))],
      airportCode: targetAirport,
      providerId: requestedProviderId,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      allowExternalAi: false,
    };

    // If default UnconfiguredAiProvider is used, return governed BLOCKED response (zero draft stored)
    if (provider.providerId === AEP_UNCONFIGURED_PROVIDER_ID) {
      const blocked = await provider.generate(normalizedReq);
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: targetAirport,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario_generator',
        resourceId: normalizedReq.scenarioCode,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.blocked_unconfigured',
          providerId: blocked.providerId,
          modelIdentifier: blocked.modelIdentifier,
          externalApiCalled: false,
        },
      });
      return {
        blocked: true,
        providerId: blocked.providerId,
        providerStatus: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED',
        modelIdentifier: blocked.modelIdentifier,
        message: blocked.blockedReason ?? 'Penyedia AI belum diotorisasi.',
        draft: null,
      };
    }

    // Validate all referenced Increment 01 Master Data codes (non-archived, airport-scoped, authorized)
    const exerciseType = this.lookupMasterRef(
      actor,
      'exercise_type',
      normalizedReq.exerciseTypeCode,
      targetAirport,
      correlationId
    );
    const emergencyCategory = this.lookupMasterRef(
      actor,
      'emergency_category',
      normalizedReq.emergencyCategoryCode,
      targetAirport,
      correlationId
    ) as EmergencyCategoryMaster;
    const classification = this.lookupMasterRef(
      actor,
      'scenario_classification',
      normalizedReq.classificationCode,
      targetAirport,
      correlationId
    ) as ScenarioClassificationMaster;
    const location = this.lookupMasterRef(
      actor,
      'exercise_location',
      normalizedReq.locationCode,
      targetAirport,
      correlationId
    );

    const refs: AepMasterRecord[] = [exerciseType, emergencyCategory, classification, location];
    if (normalizedReq.aircraftReferenceCode) {
      refs.push(
        this.lookupMasterRef(
          actor,
          'aircraft_reference',
          normalizedReq.aircraftReferenceCode,
          targetAirport,
          correlationId
        )
      );
    }
    for (const agCode of normalizedReq.agencyCodes) {
      refs.push(this.lookupMasterRef(actor, 'agency', agCode, targetAirport, correlationId));
    }

    if (!classification.allowedExerciseTypeCodes.includes(exerciseType.code)) {
      throw new AppError(
        400,
        'INCOMPATIBLE_EXERCISE_TYPE',
        `Jenis latihan "${exerciseType.code}" tidak diizinkan oleh klasifikasi "${classification.code}".`
      );
    }

    // Confidentiality inheritance check
    let minRequired: ConfidentialityLevel = 'L1_PUBLIC';
    for (const lvl of [
      emergencyCategory.defaultConfidentiality,
      classification.defaultConfidentiality,
      ...refs.map((r) => r.confidentialityLevel),
    ]) {
      if (confidentialityRank(lvl) > confidentialityRank(minRequired)) {
        minRequired = lvl;
      }
    }
    if (
      normalizedReq.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(normalizedReq.confidentialityLevel, minRequired)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan (${normalizedReq.confidentialityLevel}) tidak boleh lebih rendah dari referensi (${minRequired}).`
      );
    }
    const effectiveConf = normalizedReq.confidentialityLevel ?? minRequired;

    const bundle = await provider.generate(normalizedReq);
    if (!bundle.proposedScenarioPayload) {
      throw new AppError(
        503,
        'GENERATOR_NO_OUTPUT',
        'Penyedia tidak menghasilkan draf skenario.'
      );
    }

    const now = new Date().toISOString();
    const generationId = makeId('aep_gen');
    const inputDigestSha256 = canonicalSha256(normalizedReq);
    const outputDigestSha256 = this.computeOutputDigest({
      proposedScenarioPayload: bundle.proposedScenarioPayload,
      proposedInjects: bundle.proposedInjects,
      proposedObjectives: bundle.proposedObjectives,
      proposedEvaluationCriteria: bundle.proposedEvaluationCriteria,
    });

    const record: AepGeneratedDraftRecord = {
      generationId,
      scenarioCode: normalizedReq.scenarioCode,
      airportCode: targetAirport,
      confidentialityLevel: effectiveConf,
      requiresExecutiveApproval: Boolean(classification.requiresExecutiveApproval),
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiDisclosure: {
        watermark: AEP_AI_GENERATED_WATERMARK,
        disclaimer: AEP_TRAINING_AID_DISCLAIMER,
        providerId: bundle.providerId,
        providerStatus: bundle.status,
        modelIdentifier: bundle.modelIdentifier,
        templateVersion: bundle.templateVersion,
        generatedAt: now,
        humanReviewRequired: true,
        externalApiCalled: false,
      },
      requestSnapshot: normalizedReq,
      proposedScenarioPayload: bundle.proposedScenarioPayload,
      proposedInjects: bundle.proposedInjects,
      proposedObjectives: bundle.proposedObjectives,
      proposedEvaluationCriteria: bundle.proposedEvaluationCriteria,
      inputDigestSha256,
      outputDigestSha256,
      status: 'generated_draft',
      promotedScenarioId: null,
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

    this.records.set(generationId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: targetAirport,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.synthetic_draft_created',
          scenarioCode: record.scenarioCode,
          providerId: bundle.providerId,
          modelIdentifier: bundle.modelIdentifier,
          externalApiCalled: false,
          dataOrigin: 'SYNTHETIC',
          inputDigestSha256,
          outputDigestSha256,
        },
        afterSnapshot: {
          scenarioCode: record.scenarioCode,
          status: 'generated_draft',
          confidentialityLevel: effectiveConf,
          injectCount: record.proposedInjects.length,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(generationId);
      throw err;
    }

    return {
      blocked: false,
      providerId: bundle.providerId,
      providerStatus: 'DETERMINISTIC_SYNTHETIC',
      modelIdentifier: bundle.modelIdentifier,
      message:
        'Draf sintetis deterministik berhasil dibuat. Wajib ditinjau dan disetujui manusia (SoD) sebelum masuk ke Scenario Builder.',
      draft: cloneRecord(record),
    };
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    generationId: string,
    correlationId: string
  ): AepGeneratedDraftRecord {
    const existing = this.records.get(generationId);
    if (!existing) {
      throw new AppError(404, 'AEP_GENERATION_NOT_FOUND', 'Draf generator tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.generator.submit', correlationId, generationId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, generationId);

    if (!canTransitionGeneratorStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepGeneratedDraftRecord = {
      ...existing,
      status: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };

    this.records.set(generationId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.submit',
          scenarioCode: updated.scenarioCode,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'in_review' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(generationId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    generationId: string,
    input: AepGeneratorDecisionInput,
    correlationId: string
  ): AepGeneratedDraftRecord {
    const existing = this.records.get(generationId);
    if (!existing) {
      throw new AppError(404, 'AEP_GENERATION_NOT_FOUND', 'Draf generator tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.generator.approve', correlationId, generationId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.generator.approve_executive', correlationId, generationId);
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, generationId);

    const targetStatus: AepGeneratedDraftStatus =
      input.decision === 'approved' ? 'approved_promoted' : 'rejected';
    if (!canTransitionGeneratorStatus(existing.status, targetStatus)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "${targetStatus}" tidak diizinkan.`
      );
    }

    // Segregation of Duties (SoD): generator/submitter MUST NOT review own output
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.sod_violation',
          decision: input.decision,
          scenarioCode: existing.scenarioCode,
        },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): pembuat atau pengaju draf generator tidak dapat meninjau/menyetujui hasilnya sendiri.'
      );
    }

    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }

    let promotedScenarioId: string | null = null;
    if (input.decision === 'approved') {
      // Promote validated synthetic draft into Increment 02 Scenario Builder (stays as Builder 'draft')
      const promoted = this.scenarioBuilder.createDraft(
        actor,
        {
          ...existing.proposedScenarioPayload,
          airportCode: existing.airportCode,
          confidentialityLevel: existing.confidentialityLevel,
          dataOrigin: 'SYNTHETIC',
          isOfficialCgkData: false,
          aiMode: 'DISABLED_SYNTHETIC_MANUAL',
          changeSummary: `Dipromosikan dari Generator Sintetis (${existing.generationId}): ${comment.slice(0, 180)}`,
        },
        correlationId
      );
      promotedScenarioId = promoted.scenarioId;
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepGeneratedDraftRecord = {
      ...existing,
      status: targetStatus,
      promotedScenarioId,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName.slice(0, 120),
      reviewedAt: now,
      reviewComment: comment.slice(0, 600),
      updatedAt: now,
    };

    this.records.set(generationId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction:
            input.decision === 'approved'
              ? 'aep.generator.approve_promote'
              : 'aep.generator.reject',
          scenarioCode: updated.scenarioCode,
          promotedScenarioId,
          outputDigestSha256: updated.outputDigestSha256,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: {
          status: targetStatus,
          promotedScenarioId,
          reviewComment: updated.reviewComment,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(generationId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    generationId: string,
    reason: string,
    correlationId: string
  ): AepGeneratedDraftRecord {
    const existing = this.records.get(generationId);
    if (!existing) {
      throw new AppError(404, 'AEP_GENERATION_NOT_FOUND', 'Draf generator tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.generator.archive', correlationId, generationId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, generationId);

    if (!canTransitionGeneratorStatus(existing.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "archived" tidak diizinkan.`
      );
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan pengarsipan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepGeneratedDraftRecord = {
      ...existing,
      status: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: trimmedReason.slice(0, 600),
      updatedAt: now,
    };

    this.records.set(generationId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_generator',
        resourceId: generationId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.generator.archive',
          scenarioCode: updated.scenarioCode,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'archived', reason: updated.archiveReason },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(generationId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public verifyIntegrity(generationId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(generationId);
    if (!rec) return { valid: false, expected: null, actual: null };
    const actual = this.computeOutputDigest(rec);
    return { valid: actual === rec.outputDigestSha256, expected: rec.outputDigestSha256, actual };
  }
}
