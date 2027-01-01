/**
 * ARFF CORE — CR-AEP-001 Increment 02
 * Isolated Synthetic Exercise Scenario Builder Service.
 *
 * Integrates directly with Increment 01 AepMasterDataService (read-only lookup).
 * Enforces:
 * - Complete 6-section Zod validation + chronology sequence/offset/duration checks
 * - Master data reference integrity (rejects missing, cross-airport, or archived codes)
 * - Compatibility check: exerciseTypeCode must be allowed by scenario_classification
 * - Confidentiality inheritance (blocks downgrade below referenced category/classification)
 * - Versioning: draft revision tracking + new-version cloning + auto-superseding on approval
 * - Human review & Segregation of Duties (maker !== checker, submitter !== checker)
 * - Executive approval gate for sensitive/complex classifications
 * - Granular backward-compatible RBAC + airport scope isolation + L3/L4 isolation
 * - Strict SYNTHETIC provenance guard & AI API DISABLED guard
 * - Deterministic SHA-256 snapshot integrity upon approval
 * - Mandatory AuditService recording with rollback on failure
 * - Safe CSV formula-injection-neutralized export
 *
 * Non-Production · Synthetic Only · Zero Live DB Mutations · Zero AI API Calls.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
  type AepMasterDomain,
  type AepMasterRecord,
  type ScenarioClassificationMaster,
  type EmergencyCategoryMaster,
} from '../../../shared/aepMasterData.ts';
import {
  AEP_SCENARIO_AI_DISABLED_NOTICE,
  canTransitionScenarioStatus,
  confidentialityRank,
  hasAepScenarioCapability,
  isHigherOrEqualConfidentiality,
  isRestrictedScenarioConfidentiality,
  neutraliseCsvCell,
  validateChronology,
  type AepScenarioCapability,
  type AepScenarioVersionRecord,
  type AepScenarioWorkflowStatus,
} from '../../../shared/aepScenarioBuilder.ts';
import { buildSyntheticScenarioSeeds } from '../../../shared/aepSyntheticFixtures.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';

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

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Kode minimal 3 karakter.')
  .max(64, 'Kode maksimal 64 karakter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const sourceReferenceSchema = z.object({
  refCode: codeSchema,
  title: z.string().trim().min(3).max(200),
  verificationStatus: z.enum([
    'SYNTHETIC_PLACEHOLDER',
    'VERIFIED_PUBLIC_STANDARD',
    'PENDING_INTERNAL_CGK_SOURCE',
  ]),
  citationNote: z.string().trim().min(3).max(500),
});

const chronologyStepSchema = z.object({
  stepId: z.string().trim().min(2).max(64).regex(/^[A-Za-z0-9_-]+$/),
  sequenceNo: z.number().int().min(1).max(200),
  offsetMinutes: z.number().int().min(0).max(1440),
  phase: z.enum([
    'notifikasi',
    'aktivasi',
    'mobilisasi',
    'operasi_awal',
    'koordinasi',
    'stabilisasi',
    'evaluasi_penutupan',
  ]),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(1000),
  responsibleRoleCode: codeSchema,
  expectedCoordinationNote: z.string().trim().min(3).max(500),
});

const agencyAssignmentSchema = z.object({
  agencyCode: codeSchema,
  participationRole: z.enum(['lead', 'supporting', 'coordination', 'observer']),
  responsibilityNote: z.string().trim().min(3).max(500),
});

const personnelReqSchema = z.object({
  exerciseRoleCode: codeSchema,
  syntheticHeadcount: z.number().int().min(1).max(500).nullable().default(null),
  assignmentNote: z.string().trim().min(3).max(400),
});

const resourceReqSchema = z.object({
  resourceCode: codeSchema,
  syntheticQuantityLabel: z.string().trim().min(2).max(200),
  readinessConstraint: z.string().trim().min(3).max(400),
});

const scenarioPayloadSchema = z.object({
  // Guard fields (rejected if non-synthetic / AI enabled)
  airportCode: z.string().trim().min(3).max(8).optional(),
  confidentialityLevel: confidentialitySchema.optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  aiMode: z.string().optional(),
  changeSummary: z.string().trim().min(3).max(400).default('Draf awal skenario latihan sintetis.'),

  // 1. Identitas, jenis & tujuan latihan
  scenarioCode: codeSchema,
  title: z.string().trim().min(5).max(180),
  summary: z.string().trim().min(10).max(1200),
  exerciseTypeCode: codeSchema,
  classificationCode: codeSchema,
  objectiveCodes: z.array(codeSchema).min(1, 'Minimal 1 training objective.').max(20),
  sourceReferences: z.array(sourceReferenceSchema).max(20).default([]),

  // 2. Jenis keadaan darurat & referensi pesawat
  emergencyCategoryCode: codeSchema,
  alertPhase: z.enum([
    'local_standby',
    'full_emergency',
    'aircraft_accident',
    'facility_emergency',
    'non_aircraft_event',
  ]),
  aircraftReferenceCode: codeSchema.nullable().default(null),
  syntheticHazardNotes: z.string().trim().min(3).max(600),

  // 3. Lokasi, waktu, cuaca & kondisi awal
  locationCode: codeSchema,
  simulatedDateLabel: z.string().trim().min(3).max(120),
  simulatedLocalTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Format waktu lokal simulasi harus JJ:MM (00:00–23:59).'),
  timeOfDay: z.enum(['dawn', 'day', 'dusk', 'night']),
  weatherCondition: z.enum([
    'clear_optimum',
    'rain_wet_surface',
    'low_visibility',
    'strong_crosswind',
    'synthetic_other',
  ]),
  visibilityNote: z.string().trim().min(3).max(300),
  windNote: z.string().trim().min(3).max(300),
  initialConditions: z.string().trim().min(10).max(1200),

  // 4. Kronologi skenario latihan
  chronology: z.array(chronologyStepSchema).min(1, 'Minimal 1 tahapan kronologi.').max(80),

  // 5. Instansi, personel & kebutuhan sumber daya
  agencyAssignments: z.array(agencyAssignmentSchema).min(1, 'Minimal 1 instansi terkait.').max(30),
  personnelRequirements: z.array(personnelReqSchema).min(1, 'Minimal 1 kebutuhan peran personel.').max(30),
  resourceRequirements: z.array(resourceReqSchema).min(1, 'Minimal 1 kebutuhan sumber daya.').max(40),

  // 6. Durasi, kompleksitas & kriteria evaluasi
  durationMinutes: z.number().int().min(10).max(1440),
  complexityLevel: z.enum(['basic', 'intermediate', 'advanced']),
  evaluationCriteriaCodes: z.array(codeSchema).min(1, 'Minimal 1 kriteria evaluasi.').max(30),
  manualResponseBenchmarkNote: z.string().trim().max(500).nullable().default(null),
  safetyBoundariesNote: z.string().trim().min(5).max(600),
});

export interface AepScenarioListFilters {
  status?: AepScenarioWorkflowStatus;
  exerciseTypeCode?: string;
  emergencyCategoryCode?: string;
  search?: string;
}

export interface AepScenarioDecisionInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepScenarioBuilderService {
  private readonly records = new Map<string, AepScenarioVersionRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;

  constructor(
    audit: AuditService,
    masterData: AepMasterDataService,
    options: { seedSynthetic?: boolean } = {}
  ) {
    this.audit = audit;
    this.masterData = masterData;
    if (options.seedSynthetic !== false) {
      for (const seed of buildSyntheticScenarioSeeds()) {
        const stamped: AepScenarioVersionRecord = {
          ...seed,
          snapshotSha256:
            seed.status === 'approved' ? this.computeSnapshotHash(seed) : null,
        };
        this.records.set(stamped.scenarioId, stamped);
      }
    }
  }

  private computeSnapshotHash(rec: AepScenarioVersionRecord): string {
    const {
      snapshotSha256: _ignored,
      updatedAt: _u,
      status: _s,
      archivedAt: _aa,
      archivedByUid: _ab,
      archiveReason: _ar,
      ...stable
    } = rec;
    return canonicalSha256(stable);
  }

  private assertSyntheticAndAiDisabled(input: {
    dataOrigin?: string;
    isOfficialCgkData?: boolean;
    aiMode?: string;
  }): void {
    if (input.dataOrigin !== undefined && input.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 02 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (input.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
    if (input.aiMode !== undefined && input.aiMode !== 'DISABLED_SYNTHETIC_MANUAL') {
      throw new AppError(
        403,
        'AI_API_DISABLED',
        'API AI tetap dinonaktifkan pada Increment 02; hanya penyusunan manual/sintetis yang diizinkan.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepScenarioCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepScenarioCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_builder',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.scenario.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan Scenario Builder ini.`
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
        resourceType: 'aep_scenario_builder',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.scenario.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: skenario berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepScenarioVersionRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedScenarioConfidentiality(rec.confidentialityLevel) &&
      !hasAepScenarioCapability(actor, 'aep.scenario.restricted_read')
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
        `Referensi master data "${normalized}" pada domain "${domain}" sudah diarsipkan dan tidak dapat digunakan.`
      );
    }
    return match;
  }

  private validateAndDeriveGovernance(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    parsed: z.infer<typeof scenarioPayloadSchema>,
    correlationId: string
  ): {
    confidentialityLevel: ConfidentialityLevel;
    requiresExecutiveApproval: boolean;
  } {
    // Validate chronology ordering, uniqueness, and duration boundaries
    const chronCheck = validateChronology(parsed.chronology, parsed.durationMinutes);
    if (!chronCheck.valid) {
      throw new AppError(400, 'INVALID_CHRONOLOGY', chronCheck.errors.join(' '));
    }

    // Validate all Increment 01 master references (non-archived, visible to actor, same airport)
    const exerciseType = this.lookupMasterRef(
      actor,
      'exercise_type',
      parsed.exerciseTypeCode,
      airportCode,
      correlationId
    );
    const emergencyCategory = this.lookupMasterRef(
      actor,
      'emergency_category',
      parsed.emergencyCategoryCode,
      airportCode,
      correlationId
    ) as EmergencyCategoryMaster;
    const classification = this.lookupMasterRef(
      actor,
      'scenario_classification',
      parsed.classificationCode,
      airportCode,
      correlationId
    ) as ScenarioClassificationMaster;
    const location = this.lookupMasterRef(
      actor,
      'exercise_location',
      parsed.locationCode,
      airportCode,
      correlationId
    );

    const refs: AepMasterRecord[] = [exerciseType, emergencyCategory, classification, location];

    if (parsed.aircraftReferenceCode) {
      refs.push(
        this.lookupMasterRef(
          actor,
          'aircraft_reference',
          parsed.aircraftReferenceCode,
          airportCode,
          correlationId
        )
      );
    }

    for (const objCode of parsed.objectiveCodes) {
      refs.push(
        this.lookupMasterRef(actor, 'training_objective', objCode, airportCode, correlationId)
      );
    }
    for (const critCode of parsed.evaluationCriteriaCodes) {
      refs.push(
        this.lookupMasterRef(actor, 'evaluation_criteria', critCode, airportCode, correlationId)
      );
    }
    for (const ag of parsed.agencyAssignments) {
      refs.push(this.lookupMasterRef(actor, 'agency', ag.agencyCode, airportCode, correlationId));
    }
    for (const pr of parsed.personnelRequirements) {
      refs.push(
        this.lookupMasterRef(actor, 'exercise_role', pr.exerciseRoleCode, airportCode, correlationId)
      );
    }
    for (const rr of parsed.resourceRequirements) {
      refs.push(
        this.lookupMasterRef(actor, 'exercise_resource', rr.resourceCode, airportCode, correlationId)
      );
    }
    for (const step of parsed.chronology) {
      refs.push(
        this.lookupMasterRef(
          actor,
          'exercise_role',
          step.responsibleRoleCode,
          airportCode,
          correlationId
        )
      );
    }

    // Check exercise type compatibility against scenario classification
    if (!classification.allowedExerciseTypeCodes.includes(exerciseType.code)) {
      throw new AppError(
        400,
        'INCOMPATIBLE_EXERCISE_TYPE',
        `Jenis latihan "${exerciseType.code}" tidak diizinkan oleh klasifikasi "${classification.code}".`
      );
    }

    // Enforce confidentiality inheritance (no downgrade below any referenced master item)
    let minRequired: ConfidentialityLevel = 'L1_PUBLIC';
    const candidateLevels: ConfidentialityLevel[] = [
      emergencyCategory.defaultConfidentiality,
      classification.defaultConfidentiality,
      ...refs.map((r) => r.confidentialityLevel),
    ];
    for (const lvl of candidateLevels) {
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
        `Tingkat kerahasiaan skenario (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari referensi (${minRequired}).`
      );
    }

    const effectiveConfidentiality = parsed.confidentialityLevel ?? minRequired;
    return {
      confidentialityLevel: effectiveConfidentiality,
      requiresExecutiveApproval: Boolean(classification.requiresExecutiveApproval),
    };
  }

  private normalizePayloadCodes(
    parsed: z.infer<typeof scenarioPayloadSchema>
  ): Omit<z.infer<typeof scenarioPayloadSchema>, 'airportCode' | 'confidentialityLevel' | 'dataOrigin' | 'isOfficialCgkData' | 'aiMode' | 'changeSummary'> {
    return {
      scenarioCode: parsed.scenarioCode.toUpperCase(),
      title: parsed.title,
      summary: parsed.summary,
      exerciseTypeCode: parsed.exerciseTypeCode.toUpperCase(),
      classificationCode: parsed.classificationCode.toUpperCase(),
      objectiveCodes: [...new Set(parsed.objectiveCodes.map((c) => c.toUpperCase()))],
      sourceReferences: parsed.sourceReferences.map((s) => ({
        ...s,
        refCode: s.refCode.toUpperCase(),
      })),
      emergencyCategoryCode: parsed.emergencyCategoryCode.toUpperCase(),
      alertPhase: parsed.alertPhase,
      aircraftReferenceCode: parsed.aircraftReferenceCode
        ? parsed.aircraftReferenceCode.toUpperCase()
        : null,
      syntheticHazardNotes: parsed.syntheticHazardNotes,
      locationCode: parsed.locationCode.toUpperCase(),
      simulatedDateLabel: parsed.simulatedDateLabel,
      simulatedLocalTime: parsed.simulatedLocalTime,
      timeOfDay: parsed.timeOfDay,
      weatherCondition: parsed.weatherCondition,
      visibilityNote: parsed.visibilityNote,
      windNote: parsed.windNote,
      initialConditions: parsed.initialConditions,
      chronology: [...parsed.chronology]
        .sort((a, b) => a.sequenceNo - b.sequenceNo)
        .map((st) => ({
          ...st,
          responsibleRoleCode: st.responsibleRoleCode.toUpperCase(),
        })),
      agencyAssignments: parsed.agencyAssignments.map((ag) => ({
        ...ag,
        agencyCode: ag.agencyCode.toUpperCase(),
      })),
      personnelRequirements: parsed.personnelRequirements.map((pr) => ({
        ...pr,
        exerciseRoleCode: pr.exerciseRoleCode.toUpperCase(),
      })),
      resourceRequirements: parsed.resourceRequirements.map((rr) => ({
        ...rr,
        resourceCode: rr.resourceCode.toUpperCase(),
      })),
      durationMinutes: parsed.durationMinutes,
      complexityLevel: parsed.complexityLevel,
      evaluationCriteriaCodes: [...new Set(parsed.evaluationCriteriaCodes.map((c) => c.toUpperCase()))],
      manualResponseBenchmarkNote: parsed.manualResponseBenchmarkNote ?? null,
      safetyBoundariesNote: parsed.safetyBoundariesNote,
    };
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepScenarioListFilters = {},
    correlationId = 'aep-scn-list'
  ): AepScenarioVersionRecord[] {
    this.assertCapability(actor, 'aep.scenario.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepScenarioVersionRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (
        filters.exerciseTypeCode &&
        rec.exerciseTypeCode !== filters.exerciseTypeCode.trim().toUpperCase()
      ) {
        continue;
      }
      if (
        filters.emergencyCategoryCode &&
        rec.emergencyCategoryCode !== filters.emergencyCategoryCode.trim().toUpperCase()
      ) {
        continue;
      }
      if (q) {
        const hay = `${rec.scenarioCode} ${rec.title} ${rec.summary} ${rec.locationCode}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort(
      (a, b) =>
        a.scenarioCode.localeCompare(b.scenarioCode) || b.versionNumber - a.versionNumber
    );
  }

  public getById(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    correlationId = 'aep-scn-get'
  ): AepScenarioVersionRecord {
    this.assertCapability(actor, 'aep.scenario.read', correlationId, scenarioId);
    const rec = this.records.get(scenarioId);
    if (!rec) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, scenarioId);
    if (
      isRestrictedScenarioConfidentiality(rec.confidentialityLevel) &&
      !hasAepScenarioCapability(actor, 'aep.scenario.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Skenario berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return cloneRecord(rec);
  }

  public listVersionHistory(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    correlationId = 'aep-scn-versions'
  ): AepScenarioVersionRecord[] {
    const anchor = this.getById(actor, scenarioId, correlationId);
    const versions: AepScenarioVersionRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.versionGroupId !== anchor.versionGroupId) continue;
      if (!this.canViewRecord(actor, rec)) continue;
      versions.push(cloneRecord(rec));
    }
    return versions.sort((a, b) => b.versionNumber - a.versionNumber);
  }

  public createDraft(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId: string
  ): AepScenarioVersionRecord {
    this.assertCapability(actor, 'aep.scenario.create', correlationId, 'create');
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
    this.assertSyntheticAndAiDisabled({
      dataOrigin: typeof preObj.dataOrigin === 'string' ? preObj.dataOrigin : undefined,
      isOfficialCgkData:
        typeof preObj.isOfficialCgkData === 'boolean' ? preObj.isOfficialCgkData : undefined,
      aiMode: typeof preObj.aiMode === 'string' ? preObj.aiMode : undefined,
    });

    const parsed = scenarioPayloadSchema.parse(rawInput);
    const targetAirport = (parsed.airportCode || actor.activeAirportCode || 'CGK').toUpperCase();
    this.assertAirportScope(actor, targetAirport, correlationId, parsed.scenarioCode);

    const normalizedCode = parsed.scenarioCode.toUpperCase();
    for (const existing of this.records.values()) {
      if (existing.airportCode === targetAirport && existing.scenarioCode === normalizedCode) {
        throw new AppError(
          409,
          'DUPLICATE_SCENARIO_CODE',
          `Kode skenario "${normalizedCode}" sudah ada di ${targetAirport}. Gunakan fitur buat versi baru.`
        );
      }
    }

    const gov = this.validateAndDeriveGovernance(actor, targetAirport, parsed, correlationId);
    const now = new Date().toISOString();
    const scenarioId = makeId('aep_scn');
    const versionGroupId = makeId('aep_grp');
    const body = this.normalizePayloadCodes(parsed);

    const record: AepScenarioVersionRecord = {
      ...body,
      scenarioId,
      versionGroupId,
      versionNumber: 1,
      draftRevision: 1,
      parentScenarioId: null,
      supersedesScenarioId: null,
      changeSummary: parsed.changeSummary,
      airportCode: targetAirport,
      confidentialityLevel: gov.confidentialityLevel,
      requiresExecutiveApproval: gov.requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      aiMode: 'DISABLED_SYNTHETIC_MANUAL',
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
      status: 'draft',
      snapshotSha256: null,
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

    this.records.set(scenarioId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: targetAirport,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.create',
          scenarioCode: normalizedCode,
          versionNumber: 1,
          dataOrigin: 'SYNTHETIC',
          aiMode: 'DISABLED_SYNTHETIC_MANUAL',
          confidentialityLevel: gov.confidentialityLevel,
        },
        afterSnapshot: {
          scenarioCode: normalizedCode,
          versionNumber: 1,
          status: 'draft',
          confidentialityLevel: gov.confidentialityLevel,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(scenarioId);
      throw err;
    }

    return cloneRecord(record);
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    patch: Record<string, unknown>,
    correlationId: string
  ): AepScenarioVersionRecord {
    const existing = this.records.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.edit_draft', correlationId, scenarioId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, scenarioId);
    this.assertSyntheticAndAiDisabled({
      dataOrigin: typeof patch.dataOrigin === 'string' ? patch.dataOrigin : undefined,
      isOfficialCgkData:
        typeof patch.isOfficialCgkData === 'boolean' ? patch.isOfficialCgkData : undefined,
      aiMode: typeof patch.aiMode === 'string' ? patch.aiMode : undefined,
    });

    if (existing.status === 'archived' || existing.status === 'superseded') {
      throw new AppError(
        409,
        'SCENARIO_IMMUTABLE',
        `Skenario berstatus "${existing.status}" bersifat immutable dan tidak dapat disunting.`
      );
    }
    if (existing.status === 'approved' || existing.status === 'in_review') {
      throw new AppError(
        409,
        'INVALID_EDIT_STATE',
        'Skenario berstatus in_review atau approved tidak dapat diubah langsung; buat versi baru untuk revisi.'
      );
    }

    const before = cloneRecord(existing);
    const mergedRaw: Record<string, unknown> = {
      ...existing,
      ...patch,
      scenarioCode: existing.scenarioCode,
      airportCode: existing.airportCode,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      aiMode: 'DISABLED_SYNTHETIC_MANUAL',
    };
    const parsed = scenarioPayloadSchema.parse(mergedRaw);
    const gov = this.validateAndDeriveGovernance(actor, existing.airportCode, parsed, correlationId);
    const body = this.normalizePayloadCodes(parsed);

    const updated: AepScenarioVersionRecord = {
      ...existing,
      ...body,
      changeSummary: parsed.changeSummary,
      confidentialityLevel: gov.confidentialityLevel,
      requiresExecutiveApproval: gov.requiresExecutiveApproval,
      draftRevision: existing.draftRevision + 1,
      snapshotSha256: null,
      updatedAt: new Date().toISOString(),
    };

    this.records.set(scenarioId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_update',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.update',
          scenarioCode: updated.scenarioCode,
          versionNumber: updated.versionNumber,
          draftRevision: updated.draftRevision,
          dataOrigin: 'SYNTHETIC',
        },
        beforeSnapshot: { draftRevision: before.draftRevision, status: before.status },
        afterSnapshot: {
          draftRevision: updated.draftRevision,
          status: updated.status,
          confidentialityLevel: updated.confidentialityLevel,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(scenarioId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    sourceScenarioId: string,
    changeSummary: string,
    correlationId: string
  ): AepScenarioVersionRecord {
    const source = this.records.get(sourceScenarioId);
    if (!source) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario sumber tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.create', correlationId, sourceScenarioId);
    this.assertAirportScope(actor, source.airportCode, correlationId, sourceScenarioId);
    if (
      isRestrictedScenarioConfidentiality(source.confidentialityLevel) &&
      !hasAepScenarioCapability(actor, 'aep.scenario.restricted_read')
    ) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Akses terbatas untuk membuat versi baru skenario ini.');
    }

    if (source.status !== 'approved' && source.status !== 'superseded') {
      throw new AppError(
        409,
        'NEW_VERSION_REQUIRES_APPROVED',
        'Versi baru hanya dapat dibuat dari skenario berstatus approved atau superseded.'
      );
    }

    const trimmedSummary = changeSummary.trim();
    if (trimmedSummary.length < 5) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Ringkasan perubahan versi baru minimal 5 karakter.');
    }

    let maxVersion = 0;
    for (const rec of this.records.values()) {
      if (rec.versionGroupId === source.versionGroupId) {
        maxVersion = Math.max(maxVersion, rec.versionNumber);
      }
    }

    const now = new Date().toISOString();
    const newId = makeId('aep_scn');
    const nextVersion = maxVersion + 1;

    const cloned: AepScenarioVersionRecord = {
      ...cloneRecord(source),
      scenarioId: newId,
      versionNumber: nextVersion,
      draftRevision: 1,
      parentScenarioId: source.scenarioId,
      supersedesScenarioId: source.status === 'approved' ? source.scenarioId : null,
      changeSummary: trimmedSummary.slice(0, 400),
      status: 'draft',
      snapshotSha256: null,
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

    this.records.set(newId, cloned);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: cloned.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario_builder',
        resourceId: newId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.new_version',
          scenarioCode: cloned.scenarioCode,
          parentScenarioId: source.scenarioId,
          versionNumber: nextVersion,
          dataOrigin: 'SYNTHETIC',
        },
        afterSnapshot: {
          scenarioCode: cloned.scenarioCode,
          versionNumber: nextVersion,
          status: 'draft',
          changeSummary: cloned.changeSummary,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(newId);
      throw err;
    }

    return cloneRecord(cloned);
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    correlationId: string
  ): AepScenarioVersionRecord {
    const existing = this.records.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.submit', correlationId, scenarioId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, scenarioId);

    if (!canTransitionScenarioStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status skenario dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }

    const chronCheck = validateChronology(existing.chronology, existing.durationMinutes);
    if (!chronCheck.valid) {
      throw new AppError(400, 'INVALID_CHRONOLOGY', chronCheck.errors.join(' '));
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepScenarioVersionRecord = {
      ...existing,
      status: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };

    this.records.set(scenarioId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.submit',
          scenarioCode: updated.scenarioCode,
          versionNumber: updated.versionNumber,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'in_review' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(scenarioId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    input: AepScenarioDecisionInput,
    correlationId: string
  ): AepScenarioVersionRecord {
    const existing = this.records.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.approve', correlationId, scenarioId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.scenario.approve_executive', correlationId, scenarioId);
    }
    this.assertAirportScope(actor, existing.airportCode, correlationId, scenarioId);

    if (!canTransitionScenarioStatus(existing.status, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status skenario dari "${existing.status}" ke "${input.decision}" tidak diizinkan.`
      );
    }

    // Segregation of Duties (SoD): maker or submitter MUST NOT review own scenario
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.sod_violation',
          decision: input.decision,
          scenarioCode: existing.scenarioCode,
        },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): penyusun atau pengaju skenario tidak dapat menyetujui/menolak skenarionya sendiri.'
      );
    }

    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const supersededBackups: Array<{ id: string; prev: AepScenarioVersionRecord }> = [];

    const draftUpdated: AepScenarioVersionRecord = {
      ...existing,
      status: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName.slice(0, 120),
      reviewedAt: now,
      reviewComment: comment.slice(0, 600),
      updatedAt: now,
    };
    const updated: AepScenarioVersionRecord = {
      ...draftUpdated,
      snapshotSha256:
        input.decision === 'approved' ? this.computeSnapshotHash(draftUpdated) : null,
    };

    // If approving a new version, auto-supersede previously approved version(s) in same group
    if (input.decision === 'approved') {
      for (const rec of this.records.values()) {
        if (
          rec.versionGroupId === existing.versionGroupId &&
          rec.scenarioId !== scenarioId &&
          rec.status === 'approved'
        ) {
          supersededBackups.push({ id: rec.scenarioId, prev: cloneRecord(rec) });
          this.records.set(rec.scenarioId, {
            ...rec,
            status: 'superseded',
            updatedAt: now,
          });
        }
      }
    }

    this.records.set(scenarioId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction:
            input.decision === 'approved' ? 'aep.scenario.approve' : 'aep.scenario.reject',
          scenarioCode: updated.scenarioCode,
          versionNumber: updated.versionNumber,
          snapshotSha256: updated.snapshotSha256,
          supersededIds: supersededBackups.map((b) => b.id),
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: {
          status: input.decision,
          reviewComment: updated.reviewComment,
          snapshotSha256: updated.snapshotSha256,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(scenarioId, before);
      for (const b of supersededBackups) {
        this.records.set(b.id, b.prev);
      }
      throw err;
    }

    return cloneRecord(updated);
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    correlationId: string
  ): AepScenarioVersionRecord {
    const existing = this.records.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.edit_draft', correlationId, scenarioId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, scenarioId);

    if (existing.status !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Hanya skenario berstatus rejected yang dapat dikembalikan ke draft.'
      );
    }

    const before = cloneRecord(existing);
    const updated: AepScenarioVersionRecord = {
      ...existing,
      status: 'draft',
      snapshotSha256: null,
      updatedAt: new Date().toISOString(),
    };

    this.records.set(scenarioId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.reopen',
          scenarioCode: updated.scenarioCode,
          versionNumber: updated.versionNumber,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'draft' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(scenarioId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    reason: string,
    correlationId: string
  ): AepScenarioVersionRecord {
    const existing = this.records.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'AEP_SCENARIO_NOT_FOUND', 'Skenario latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.scenario.archive', correlationId, scenarioId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, scenarioId);

    if (!canTransitionScenarioStatus(existing.status, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status skenario dari "${existing.status}" ke "archived" tidak diizinkan.`
      );
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan pengarsipan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated: AepScenarioVersionRecord = {
      ...existing,
      status: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: trimmedReason.slice(0, 600),
      updatedAt: now,
    };

    this.records.set(scenarioId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_scenario_builder',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.scenario.archive',
          scenarioCode: updated.scenarioCode,
          versionNumber: updated.versionNumber,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: 'archived', reason: updated.archiveReason },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(scenarioId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public verifySnapshotIntegrity(scenarioId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(scenarioId);
    if (!rec || !rec.snapshotSha256) {
      return { valid: false, expected: rec?.snapshotSha256 ?? null, actual: null };
    }
    const actual = this.computeSnapshotHash(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public exportScenarioCsv(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    correlationId = 'aep-scn-export'
  ): { filename: string; csv: string } {
    this.assertCapability(actor, 'aep.scenario.export', correlationId, scenarioId);
    const rec = this.getById(actor, scenarioId, correlationId);

    const header = [
      'Section',
      'Sequence',
      'OffsetMinutes',
      'CodeOrPhase',
      'Title',
      'Detail',
      'ResponsibleOrRole',
      'DataOrigin',
    ]
      .map(neutraliseCsvCell)
      .join(',');

    const rows: string[] = [
      header,
      [
        'METADATA',
        '0',
        '0',
        rec.scenarioCode,
        rec.title,
        `v${rec.versionNumber} (${rec.status}) | ${rec.confidentialityLevel} | ${rec.durationMinutes} mnt | ${rec.complexityLevel} | ${AEP_SCENARIO_AI_DISABLED_NOTICE}`,
        rec.locationCode,
        rec.dataOrigin,
      ]
        .map(neutraliseCsvCell)
        .join(','),
    ];

    for (const step of rec.chronology) {
      rows.push(
        [
          'CHRONOLOGY',
          step.sequenceNo,
          step.offsetMinutes,
          step.phase,
          step.title,
          step.description,
          step.responsibleRoleCode,
          rec.dataOrigin,
        ]
          .map(neutraliseCsvCell)
          .join(',')
      );
    }

    for (const ag of rec.agencyAssignments) {
      rows.push(
        [
          'AGENCY',
          '',
          '',
          ag.agencyCode,
          ag.participationRole,
          ag.responsibilityNote,
          '',
          rec.dataOrigin,
        ]
          .map(neutraliseCsvCell)
          .join(',')
      );
    }

    for (const rr of rec.resourceRequirements) {
      rows.push(
        [
          'RESOURCE',
          '',
          '',
          rr.resourceCode,
          rr.syntheticQuantityLabel,
          rr.readinessConstraint,
          '',
          rec.dataOrigin,
        ]
          .map(neutraliseCsvCell)
          .join(',')
      );
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: rec.airportCode,
      action: 'exercise.scenario_status',
      resourceType: 'aep_scenario_builder',
      resourceId: scenarioId,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        aepAction: 'aep.scenario.export_csv',
        scenarioCode: rec.scenarioCode,
        versionNumber: rec.versionNumber,
      },
    });

    const safeFileCode = rec.scenarioCode.replace(/[^A-Za-z0-9_-]/g, '_');
    return {
      filename: `${safeFileCode}_v${rec.versionNumber}_SYNTHETIC.csv`,
      csv: rows.join('\n'),
    };
  }
}
