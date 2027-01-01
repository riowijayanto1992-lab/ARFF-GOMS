/**
 * ARFF CORE — CR-AEP-001 Increment 01
 * Isolated Synthetic Master Data Service for Emergency Exercise Planning.
 *
 * Controls enforced:
 * - Granular backward-compatible RBAC (layered on frozen 10 x 18 matrix)
 * - Airport scope isolation (fail-closed)
 * - Confidentiality isolation (L3_RESTRICTED / L4_CONFIDENTIAL)
 * - Strict SYNTHETIC provenance guard (blocks OFFICIAL_CGK claims)
 * - Segregation of Duties (SoD): maker !== checker on approve/reject
 * - Immutable archived records & lifecycle state machine
 * - Mandatory AuditService recording with rollback on audit failure
 * - Deterministic SHA-256 snapshot hash upon approval
 *
 * Non-Production · Synthetic Only · Zero Live DB Mutations · Zero AI API Calls.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_EXERCISE_LIFECYCLE_MATRIX,
  AEP_MASTER_DOMAINS,
  AEP_SYNTHETIC_BANNER,
  canTransitionExerciseLifecycle,
  canTransitionMasterStatus,
  hasAepCapability,
  isRestrictedMasterConfidentiality,
  type AepGranularCapability,
  type AepMasterApprovalStatus,
  type AepMasterDomain,
  type AepMasterRecord,
} from '../../../shared/aepMasterData.ts';
import type { AuthenticatedPrincipal, ExerciseStatus } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import { buildSyntheticAepMasterSeed } from './aepMasterDataSeed.ts';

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

const sourceVerificationSchema = z.enum([
  'SYNTHETIC_PLACEHOLDER',
  'VERIFIED_PUBLIC_STANDARD',
  'PENDING_INTERNAL_CGK_SOURCE',
]);

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Kode minimal 3 karakter.')
  .max(64, 'Kode maksimal 64 karakter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const baseCreateFields = {
  code: codeSchema,
  airportCode: z.string().trim().min(3).max(8).optional(),
  confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  sourceVerificationStatus: sourceVerificationSchema.default('SYNTHETIC_PLACEHOLDER'),
  sourceReferenceNote: z.string().trim().min(3).max(500),
};

const createPayloadByDomain: Record<AepMasterDomain, z.ZodTypeAny> = {
  exercise_type: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(1000),
    mapsToScenarioLevel: z.enum(['full_scale', 'partial', 'tabletop', 'drill_rutin']),
    recommendedMaxIntervalMonths: z.number().int().min(1).max(120).nullable().default(null),
    intervalReferenceBasis: z.string().trim().min(3).max(400),
    requiresPhysicalMobilization: z.boolean(),
  }),
  emergency_category: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(1000),
    mapsToScenarioCategory: z.enum([
      'kecelakaan_pesawat',
      'kebakaran_fasilitas',
      'bahan_berbahaya',
      'keamanan_penerbangan',
      'bencana_alam',
      'medis_massal',
      'lainnya',
    ]),
    defaultAlertPhase: z.enum([
      'local_standby',
      'full_emergency',
      'aircraft_accident',
      'facility_emergency',
      'non_aircraft_event',
    ]),
    defaultConfidentiality: confidentialitySchema.default('L2_INTERNAL'),
  }),
  aircraft_reference: z.object({
    ...baseCreateFields,
    label: z.string().trim().min(3).max(160),
    sizeClass: z.enum([
      'narrow_body_synthetic',
      'wide_body_synthetic',
      'turboprop_synthetic',
      'general_aviation_synthetic',
    ]),
    indicativeRffCategoryNote: z.string().trim().min(3).max(400),
    syntheticMaxPax: z.number().int().min(1).max(1200).nullable().default(null),
    syntheticFuelHazardClass: z.string().trim().min(3).max(200),
    notes: z.string().trim().max(500).default(''),
  }),
  exercise_location: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    zone: z.enum([
      'movement_area_synthetic',
      'apron_stand_synthetic',
      'terminal_facility_synthetic',
      'eoc_tabletop_room_synthetic',
      'off_aerodrome_buffer_synthetic',
    ]),
    description: z.string().trim().min(5).max(1000),
    stagingAreaPlaceholder: z.string().trim().min(2).max(200),
    accessConstraintNote: z.string().trim().max(400).default(''),
  }),
  agency: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    agencyScope: z.enum([
      'internal_airport',
      'external_responder',
      'regulatory_observer',
      'airline_operator',
    ]),
    mandateSummary: z.string().trim().min(5).max(600),
    contactPlaceholder: z.string().trim().min(3).max(200).default('PENDING_INTERNAL_CGK_SOURCE'),
  }),
  exercise_role: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    roleGroup: z.enum(['command', 'controller', 'player', 'evaluator', 'observer', 'support']),
    responsibilitiesSummary: z.string().trim().min(5).max(600),
    linkedSystemRoleHint: z
      .enum([
        'system_administrator',
        'department_head',
        'arff_supervisor',
        'operational_officer',
        'safety_risk_officer',
        'exercise_controller',
        'evaluator',
        'planning_budget_officer',
        'auditor',
        'management_viewer',
      ])
      .nullable()
      .default(null),
  }),
  exercise_resource: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    resourceType: z.enum([
      'vehicle_synthetic',
      'equipment_synthetic',
      'communication_synthetic',
      'medical_synthetic',
      'facility_synthetic',
    ]),
    ownerAgencyCode: codeSchema,
    syntheticQuantityNote: z.string().trim().min(3).max(200).default('PENDING_INTERNAL_CGK_SOURCE'),
    readinessNote: z.string().trim().max(400).default(''),
  }),
  training_objective: z.object({
    ...baseCreateFields,
    title: z.string().trim().min(3).max(160),
    statement: z.string().trim().min(5).max(1000),
    categoryCode: codeSchema,
    exerciseTypeCode: codeSchema,
    targetRoleCodes: z.array(codeSchema).min(1).max(20),
  }),
  evaluation_criteria: z.object({
    ...baseCreateFields,
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(1000),
    objectiveCode: codeSchema,
    ratingScale: z
      .array(z.enum(['met', 'partially_met', 'not_met', 'not_observed']))
      .min(2)
      .max(4)
      .default(['met', 'partially_met', 'not_met', 'not_observed']),
    manualResponseBenchmarkNote: z.string().trim().max(400).nullable().default(null),
    requiresFactualEvidence: z.boolean().default(true),
  }),
  scenario_classification: z.object({
    ...baseCreateFields,
    name: z.string().trim().min(3).max(160),
    description: z.string().trim().min(5).max(1000),
    complexityLevel: z.enum(['basic', 'intermediate', 'advanced']),
    defaultConfidentiality: confidentialitySchema.default('L2_INTERNAL'),
    requiresExecutiveApproval: z.boolean().default(false),
    allowedExerciseTypeCodes: z.array(codeSchema).min(1).max(10),
  }),
};

function domainManageCapability(domain: AepMasterDomain): AepGranularCapability {
  if (domain === 'training_objective') return 'aep.objective.manage';
  if (domain === 'evaluation_criteria') return 'aep.criteria.manage';
  if (domain === 'scenario_classification') return 'aep.classification.manage';
  return 'aep.master.manage';
}

export interface AepMasterListFilters {
  domain?: AepMasterDomain;
  approvalStatus?: AepMasterApprovalStatus;
  search?: string;
}

export interface AepMasterDecisionInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepMasterDataService {
  private readonly records = new Map<string, AepMasterRecord>();
  private readonly audit: AuditService;

  constructor(audit: AuditService, options: { seedSynthetic?: boolean } = {}) {
    this.audit = audit;
    if (options.seedSynthetic !== false) {
      for (const rec of buildSyntheticAepMasterSeed()) {
        const stamped = {
          ...rec,
          snapshotSha256: this.computeSnapshotHash(rec),
        } as AepMasterRecord;
        this.records.set(stamped.recordId, stamped);
      }
    }
  }

  private computeSnapshotHash(rec: AepMasterRecord): string {
    const { snapshotSha256: _ignored, updatedAt: _u, ...stable } = rec;
    return canonicalSha256(stable);
  }

  private assertSyntheticOnly(payload: { dataOrigin?: string; isOfficialCgkData?: boolean }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 01 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepGranularCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_master_data',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.master.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan master data ini.`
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
        resourceType: 'aep_master_data',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.master.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: master data berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepMasterRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedMasterConfidentiality(rec.confidentialityLevel) &&
      !hasAepCapability(actor, 'aep.master.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  public getLifecycleMatrix() {
    return cloneRecord(AEP_EXERCISE_LIFECYCLE_MATRIX);
  }

  public validateExerciseLifecycleTransition(from: ExerciseStatus, to: ExerciseStatus) {
    const allowed = canTransitionExerciseLifecycle(from, to);
    const stage = AEP_EXERCISE_LIFECYCLE_MATRIX.find((s) => s.status === from);
    return {
      from,
      to,
      allowed,
      allowedNext: stage ? [...stage.allowedNext] : [],
      reason: allowed
        ? 'TRANSITION_ALLOWED'
        : `Perubahan status latihan dari "${from}" ke "${to}" tidak diizinkan.`,
    };
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepMasterListFilters = {},
    correlationId = 'aep-list'
  ): AepMasterRecord[] {
    this.assertCapability(actor, 'aep.master.read', correlationId, filters.domain ?? 'all');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepMasterRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.domain && rec.domain !== filters.domain) continue;
      if (filters.approvalStatus && rec.approvalStatus !== filters.approvalStatus) continue;
      if (q) {
        const hay = JSON.stringify(rec).toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => a.domain.localeCompare(b.domain) || a.code.localeCompare(b.code));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId = 'aep-get'
  ): AepMasterRecord {
    this.assertCapability(actor, 'aep.master.read', correlationId, recordId);
    const rec = this.records.get(recordId);
    if (!rec) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (
      isRestrictedMasterConfidentiality(rec.confidentialityLevel) &&
      !hasAepCapability(actor, 'aep.master.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: `aep_master_${rec.domain}`,
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.master.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Master data berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return cloneRecord(rec);
  }

  public create(
    actor: AuthenticatedPrincipal,
    domain: AepMasterDomain,
    rawInput: unknown,
    correlationId: string
  ): AepMasterRecord {
    if (!AEP_MASTER_DOMAINS.includes(domain)) {
      throw new AppError(400, 'INVALID_AEP_DOMAIN', 'Domain master data tidak valid.');
    }
    const manageCap = domainManageCapability(domain);
    this.assertCapability(actor, manageCap, correlationId, domain);

    const parsed = createPayloadByDomain[domain].parse(rawInput) as Record<string, unknown>;
    this.assertSyntheticOnly({
      dataOrigin: typeof parsed.dataOrigin === 'string' ? parsed.dataOrigin : undefined,
      isOfficialCgkData:
        typeof parsed.isOfficialCgkData === 'boolean' ? parsed.isOfficialCgkData : undefined,
    });

    const targetAirport = (
      (typeof parsed.airportCode === 'string' && parsed.airportCode.trim()) ||
      actor.activeAirportCode ||
      'CGK'
    ).toUpperCase();
    this.assertAirportScope(actor, targetAirport, correlationId, domain);

    const normalizedCode = String(parsed.code).toUpperCase();
    for (const existing of this.records.values()) {
      if (
        existing.domain === domain &&
        existing.airportCode === targetAirport &&
        existing.code === normalizedCode
      ) {
        throw new AppError(
          409,
          'DUPLICATE_CODE',
          `Kode "${normalizedCode}" sudah terdaftar pada domain ${domain} untuk bandara ${targetAirport}.`
        );
      }
    }

    const now = new Date().toISOString();
    const recordId = makeId(`aep_${domain.slice(0, 4)}`);
    const record = {
      ...parsed,
      recordId,
      domain,
      code: normalizedCode,
      airportCode: targetAirport,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      approvalStatus: 'draft',
      version: 1,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedAt: null,
      reviewComment: '',
      createdAt: now,
      updatedAt: now,
    } as AepMasterRecord;

    this.records.set(recordId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: targetAirport,
        action: 'exercise.scenario_create',
        resourceType: `aep_master_${domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.master.create',
          domain,
          code: normalizedCode,
          dataOrigin: 'SYNTHETIC',
          confidentialityLevel: record.confidentialityLevel,
        },
        afterSnapshot: {
          code: normalizedCode,
          approvalStatus: 'draft',
          version: 1,
          dataOrigin: 'SYNTHETIC',
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(recordId);
      throw err;
    }

    return cloneRecord(record);
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    patch: Record<string, unknown>,
    correlationId: string
  ): AepMasterRecord {
    const existing = this.records.get(recordId);
    if (!existing) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertCapability(actor, domainManageCapability(existing.domain), correlationId, recordId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, recordId);
    this.assertSyntheticOnly({
      dataOrigin: typeof patch.dataOrigin === 'string' ? patch.dataOrigin : undefined,
      isOfficialCgkData:
        typeof patch.isOfficialCgkData === 'boolean' ? patch.isOfficialCgkData : undefined,
    });

    if (existing.approvalStatus === 'archived') {
      throw new AppError(
        409,
        'RECORD_ARCHIVED_IMMUTABLE',
        'Master data yang telah diarsipkan bersifat immutable dan tidak dapat diubah.'
      );
    }
    if (existing.approvalStatus === 'approved' || existing.approvalStatus === 'in_review') {
      throw new AppError(
        409,
        'INVALID_EDIT_STATE',
        'Hanya master data berstatus draft atau rejected yang dapat disunting secara langsung.'
      );
    }

    const before = cloneRecord(existing);
    const merged: Record<string, unknown> = {
      ...existing,
      ...patch,
      code: patch.code !== undefined ? String(patch.code).trim().toUpperCase() : existing.code,
      airportCode: existing.airportCode,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    const validated = createPayloadByDomain[existing.domain].parse(merged) as Record<string, unknown>;
    const updated = {
      ...existing,
      ...validated,
      recordId: existing.recordId,
      domain: existing.domain,
      airportCode: existing.airportCode,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      approvalStatus: existing.approvalStatus,
      version: existing.version + 1,
      snapshotSha256: null,
      createdByUid: existing.createdByUid,
      createdByName: existing.createdByName,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    } as AepMasterRecord;

    this.records.set(recordId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_update',
        resourceType: `aep_master_${updated.domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.master.update', domain: updated.domain, dataOrigin: 'SYNTHETIC' },
        beforeSnapshot: { code: before.code, version: before.version, approvalStatus: before.approvalStatus },
        afterSnapshot: { code: updated.code, version: updated.version, approvalStatus: updated.approvalStatus },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(recordId, before);
      throw err;
    }
    return cloneRecord(updated);
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): AepMasterRecord {
    const existing = this.records.get(recordId);
    if (!existing) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.master.submit', correlationId, recordId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, recordId);

    if (!canTransitionMasterStatus(existing.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.approvalStatus}" ke "in_review" tidak diizinkan.`
      );
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      approvalStatus: 'in_review' as const,
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    } as AepMasterRecord;

    this.records.set(recordId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: `aep_master_${updated.domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.master.submit', domain: updated.domain, dataOrigin: 'SYNTHETIC' },
        beforeSnapshot: { approvalStatus: before.approvalStatus },
        afterSnapshot: { approvalStatus: 'in_review' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(recordId, before);
      throw err;
    }
    return cloneRecord(updated);
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: AepMasterDecisionInput,
    correlationId: string
  ): AepMasterRecord {
    const existing = this.records.get(recordId);
    if (!existing) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.master.approve', correlationId, recordId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, recordId);

    if (!canTransitionMasterStatus(existing.approvalStatus, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.approvalStatus}" ke "${input.decision}" tidak diizinkan.`
      );
    }

    // Segregation of Duties (SoD): maker/submitter MUST NOT approve or reject own record
    if (existing.createdByUid === actor.uid || existing.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: `aep_master_${existing.domain}`,
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.master.sod_violation', decision: input.decision },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): penyusun atau pengaju master data tidak dapat meninjau/menyetujui datanya sendiri.'
      );
    }

    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }

    const before = cloneRecord(existing);
    const now = new Date().toISOString();
    const draftUpdated = {
      ...existing,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedAt: now,
      reviewComment: comment.slice(0, 600),
      updatedAt: now,
    } as AepMasterRecord;
    const updated = {
      ...draftUpdated,
      snapshotSha256:
        input.decision === 'approved' ? this.computeSnapshotHash(draftUpdated) : null,
    } as AepMasterRecord;

    this.records.set(recordId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: `aep_master_${updated.domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: input.decision === 'approved' ? 'aep.master.approve' : 'aep.master.reject',
          domain: updated.domain,
          dataOrigin: 'SYNTHETIC',
          snapshotSha256: updated.snapshotSha256,
        },
        beforeSnapshot: { approvalStatus: before.approvalStatus },
        afterSnapshot: { approvalStatus: input.decision, reviewComment: updated.reviewComment },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(recordId, before);
      throw err;
    }
    return cloneRecord(updated);
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): AepMasterRecord {
    const existing = this.records.get(recordId);
    if (!existing) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertCapability(actor, domainManageCapability(existing.domain), correlationId, recordId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, recordId);

    if (existing.approvalStatus !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Hanya master data berstatus rejected yang dapat dikembalikan ke draft.'
      );
    }

    const before = cloneRecord(existing);
    const updated = {
      ...existing,
      approvalStatus: 'draft' as const,
      snapshotSha256: null,
      updatedAt: new Date().toISOString(),
    } as AepMasterRecord;

    this.records.set(recordId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: `aep_master_${updated.domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.master.reopen', domain: updated.domain, dataOrigin: 'SYNTHETIC' },
        beforeSnapshot: { approvalStatus: before.approvalStatus },
        afterSnapshot: { approvalStatus: 'draft' },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(recordId, before);
      throw err;
    }
    return cloneRecord(updated);
  }

  public archive(
    actor: AuthenticatedPrincipal,
    recordId: string,
    reason: string,
    correlationId: string
  ): AepMasterRecord {
    const existing = this.records.get(recordId);
    if (!existing) {
      throw new AppError(404, 'AEP_MASTER_NOT_FOUND', 'Master data latihan tidak ditemukan.');
    }
    this.assertCapability(actor, 'aep.master.archive', correlationId, recordId);
    this.assertAirportScope(actor, existing.airportCode, correlationId, recordId);

    if (!canTransitionMasterStatus(existing.approvalStatus, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.approvalStatus}" ke "archived" tidak diizinkan.`
      );
    }

    const before = cloneRecord(existing);
    const updated = {
      ...existing,
      approvalStatus: 'archived' as const,
      reviewComment: reason.trim().slice(0, 600),
      updatedAt: new Date().toISOString(),
    } as AepMasterRecord;

    this.records.set(recordId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: `aep_master_${updated.domain}`,
        resourceId: recordId,
        result: 'SUCCESS',
        correlationId,
        metadata: { aepAction: 'aep.master.archive', domain: updated.domain, dataOrigin: 'SYNTHETIC' },
        beforeSnapshot: { approvalStatus: before.approvalStatus },
        afterSnapshot: { approvalStatus: 'archived', reason: updated.reviewComment },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(recordId, before);
      throw err;
    }
    return cloneRecord(updated);
  }

  public verifySnapshotIntegrity(recordId: string): { valid: boolean; expected: string | null; actual: string | null } {
    const rec = this.records.get(recordId);
    if (!rec || !rec.snapshotSha256) {
      return { valid: false, expected: rec?.snapshotSha256 ?? null, actual: null };
    }
    const actual = this.computeSnapshotHash(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }
}
