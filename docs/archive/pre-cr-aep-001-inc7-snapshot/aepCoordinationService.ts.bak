/**
 * ARFF CORE — CR-AEP-001 Increment 06
 * Isolated Resource & Agency Coordination Service.
 *
 * Integrates directly with:
 * - Increment 01 AepMasterDataService (validates active agency, exercise_role, exercise_resource refs)
 * - Increment 02 AepScenarioBuilderService (optional linked scenario, scope/conf inheritance)
 * - Increment 04 AepMselService (optional linked MSEL, scope/conf inheritance)
 * - Increment 05 AepTabletopSimService (optional linked TTX session, imports simulated coordination log)
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; real dispatch/mobilization/external comms & official capacity claims HARD BLOCKED
 * - Agency & resource assignment, command structure (cycle & orphan checked), RACI matrix,
 *   resource availability simulation, inter-agency coordination log + ACK, deterministic gap identification,
 *   and communication & coordination matrix
 * - RBAC, airport scope, confidentiality inheritance/isolation, SoD, executive approval gate
 * - Immutable versioning & archive, SHA-256 snapshot integrity, mandatory AuditService rollback
 * - Formula-injection neutralized CSV export (matrix & gaps)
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
  AEP_COORD_DATA_HONESTY_NOTICE,
  AEP_COORD_DISCLAIMER,
  AEP_COORD_SCHEMA_VERSION,
  canTransitionCoordStatus,
  hasAepCoordCapability,
  identifyCoordinationGaps,
  isRestrictedCoordConfidentiality,
  type AepCoordCapability,
  type AepCoordGapItem,
  type AepCoordLogEntry,
  type AepCoordPlanPayload,
  type AepCoordPlanRecord,
  type AepCoordPlanStatus,
} from '../../../shared/aepCoordination.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import type { AepMselService } from './aepMselService.ts';
import type { AepTabletopSimService } from './aepTabletopSimService.ts';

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

const channelSchema = z.enum([
  'radio_simulasi',
  'telepon_simulasi',
  'verbal_ttx',
  'tertulis_simulasi',
]);

const agencyAssignSchema = z.object({
  assignmentId: codeSchema.optional(),
  agencyCode: codeSchema,
  agencyLabel: z.string().trim().min(2).max(120).optional(),
  participationRole: z.enum(['lead', 'supporting', 'coordination', 'observer']),
  leadRoleCode: codeSchema,
  responsibilitySummary: z.string().trim().min(3).max(400),
});

const resourceAssignSchema = z.object({
  resourceAssignId: codeSchema.optional(),
  resourceCode: codeSchema,
  resourceLabel: z.string().trim().min(2).max(120).optional(),
  agencyCode: codeSchema,
  availabilityStatus: z.enum([
    'available_sim',
    'limited_sim',
    'unavailable_sim',
    'pending_verification_sim',
  ]),
  requirementLabel: z.string().trim().min(2).max(160),
  simulatedAllocationNote: z.string().trim().max(300).default(''),
});

const commandNodeSchema = z.object({
  nodeId: codeSchema,
  positionTitle: z.string().trim().min(2).max(120),
  agencyCode: codeSchema,
  roleCode: codeSchema,
  reportsToNodeId: codeSchema.nullable().default(null),
  authorityScopeNote: z.string().trim().min(3).max(300),
});

const raciEntrySchema = z.object({
  entryId: codeSchema.optional(),
  activityCode: codeSchema,
  activityTitle: z.string().trim().min(3).max(160),
  agencyCode: codeSchema,
  raciCode: z.enum(['R', 'A', 'C', 'I']),
  note: z.string().trim().max(300).default(''),
});

const commMatrixRowSchema = z.object({
  rowId: codeSchema.optional(),
  fromAgencyCode: codeSchema,
  toAgencyCode: codeSchema,
  primaryChannel: channelSchema,
  backupChannel: channelSchema,
  cadenceNote: z.string().trim().min(3).max(200),
  escalationRoleCode: codeSchema,
  contactReferenceLabel: z.string().trim().min(2).max(120).default('PENDING_INTERNAL_CGK_SOURCE'),
});

const planInputSchema = z.object({
  planCode: codeSchema,
  title: z.string().trim().min(5).max(160),
  summary: z.string().trim().min(5).max(600),
  sourceScenarioId: z.string().trim().min(3).max(80).nullable().optional(),
  sourceMselId: z.string().trim().min(3).max(80).nullable().optional(),
  sourceTtxSessionId: z.string().trim().min(3).max(80).nullable().optional(),
  agencyAssignments: z.array(agencyAssignSchema).min(1).max(30),
  resourceAssignments: z.array(resourceAssignSchema).max(50).default([]),
  commandNodes: z.array(commandNodeSchema).max(40).default([]),
  raciMatrix: z.array(raciEntrySchema).max(80).default([]),
  commMatrix: z.array(commMatrixRowSchema).max(50).default([]),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  liveDispatchConnected: z.boolean().optional(),
  realMobilizationEnabled: z.boolean().optional(),
  externalCommsConnected: z.boolean().optional(),
  officialCgkCapacityClaimed: z.boolean().optional(),
});

const logEntrySchema = z.object({
  eventId: codeSchema.nullable().default(null),
  fromAgencyCode: codeSchema,
  toAgencyCode: codeSchema,
  channel: channelSchema,
  messageSummary: z.string().trim().min(3).max(500),
  coordinationStatus: z
    .enum(['sent', 'pending_clarification', 'escalated'])
    .default('sent'),
});

export interface AepCoordListFilters {
  status?: AepCoordPlanStatus;
  search?: string;
}

export interface AepCoordReviewInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepCoordinationService {
  private readonly records = new Map<string, AepCoordPlanRecord>();
  private readonly audit: AuditService;
  private readonly masterData: AepMasterDataService;
  private readonly scenarioBuilder: AepScenarioBuilderService;
  private readonly mselService: AepMselService;
  private readonly ttxService: AepTabletopSimService;

  constructor(
    audit: AuditService,
    masterData: AepMasterDataService,
    scenarioBuilder: AepScenarioBuilderService,
    mselService: AepMselService,
    ttxService: AepTabletopSimService
  ) {
    this.audit = audit;
    this.masterData = masterData;
    this.scenarioBuilder = scenarioBuilder;
    this.mselService = mselService;
    this.ttxService = ttxService;
  }

  private computeDigest(
    rec: Omit<AepCoordPlanRecord, 'snapshotSha256'> | AepCoordPlanRecord
  ): string {
    return canonicalSha256({
      planCode: rec.planCode,
      version: rec.version,
      status: rec.status,
      confidentialityLevel: rec.confidentialityLevel,
      payload: rec.payload,
      coordinationLog: rec.coordinationLog,
      detectedGaps: rec.detectedGaps,
    });
  }

  private assertSyntheticAndIsolated(raw: Record<string, unknown>): void {
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 06 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (raw.isOfficialCgkData === true || raw.officialCgkCapacityClaimed === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Klaim kapasitas, armada, personel, atau data resmi CGK belum diotorisasi pada mode sintetis.'
      );
    }
    if (
      raw.liveDispatchConnected === true ||
      raw.realMobilizationEnabled === true ||
      raw.externalCommsConnected === true
    ) {
      throw new AppError(
        403,
        'LIVE_DISPATCH_FORBIDDEN',
        'Modul koordinasi dilarang terhubung ke dispatch, mobilisasi, atau komunikasi operasional nyata.'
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
    capability: AepCoordCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepCoordCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_coordination',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.coord.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan koordinasi ini.`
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
        resourceType: 'aep_coordination',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.coord.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: rencana koordinasi berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepCoordPlanRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedCoordConfidentiality(rec.confidentialityLevel) &&
      !hasAepCoordCapability(actor, 'aep.coord.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  private mustGetPlan(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId: string
  ): AepCoordPlanRecord {
    const rec = this.records.get(planId);
    if (!rec) {
      throw new AppError(404, 'AEP_COORD_NOT_FOUND', 'Rencana koordinasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, planId);
    if (
      isRestrictedCoordConfidentiality(rec.confidentialityLevel) &&
      !hasAepCoordCapability(actor, 'aep.coord.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_coordination',
        resourceId: planId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.coord.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Rencana koordinasi berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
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

  private normalizeAndValidatePayload(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    airportCode: string,
    minInheritedConf: ConfidentialityLevel,
    inheritedExecGate: boolean,
    correlationId: string
  ): {
    payload: AepCoordPlanPayload;
    effectiveConf: ConfidentialityLevel;
    requiresExecutiveApproval: boolean;
    importedTtxLogs: AepCoordLogEntry[];
    gaps: AepCoordGapItem[];
  } {
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticAndIsolated(preObj);
    const parsed = planInputSchema.parse(rawInput);

    this.assertNoInjection([
      parsed.title,
      parsed.summary,
      ...parsed.agencyAssignments.map((a) => a.responsibilitySummary),
      ...parsed.resourceAssignments.flatMap((r) => [r.requirementLabel, r.simulatedAllocationNote]),
      ...parsed.commandNodes.flatMap((n) => [n.positionTitle, n.authorityScopeNote]),
      ...parsed.raciMatrix.flatMap((r) => [r.activityTitle, r.note]),
      ...parsed.commMatrix.flatMap((c) => [c.cadenceNote, c.contactReferenceLabel]),
    ]);

    // Check duplicate RACI (activityCode + agencyCode)
    const raciKeys = new Set<string>();
    for (const r of parsed.raciMatrix) {
      const k = `${r.activityCode.toUpperCase()}::${r.agencyCode.toUpperCase()}`;
      if (raciKeys.has(k)) {
        throw new AppError(
          400,
          'DUPLICATE_RACI_PAIR',
          `Pasangan RACI duplikat untuk aktivitas ${r.activityCode} dan instansi ${r.agencyCode}.`
        );
      }
      raciKeys.add(k);
    }

    // Check duplicate command nodeId
    const cmdIds = new Set<string>();
    for (const n of parsed.commandNodes) {
      const id = n.nodeId.trim();
      if (cmdIds.has(id)) {
        throw new AppError(400, 'DUPLICATE_COMMAND_NODE', `nodeId "${id}" duplikat.`);
      }
      cmdIds.add(id);
    }

    // Validate linked records (Scenario Builder, MSEL, TTX) and inherit confidentiality
    let minConf: ConfidentialityLevel = minInheritedConf;
    let execGate = inheritedExecGate;
    let sourceScenarioId: string | null = null;
    let sourceScenarioCode: string | null = null;
    let sourceMselId: string | null = null;
    let sourceMselCode: string | null = null;
    let sourceTtxSessionId: string | null = null;
    let sourceTtxSessionCode: string | null = null;
    const importedTtxLogs: AepCoordLogEntry[] = [];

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
      for (const c of ttx.coordinations) {
        importedTtxLogs.push({
          logId: makeId('crd_log'),
          eventId: c.eventId,
          sourceTtxCoordId: c.coordId,
          fromAgencyCode: c.fromAgencyCode,
          toAgencyCode: c.toAgencyCode,
          channel: c.channel,
          messageSummary: c.messageSummary,
          coordinationStatus: c.coordinationStatus,
          recordedByUid: c.recordedByUid,
          recordedByName: c.recordedByName,
          acknowledgedByUid: c.acknowledgedByUid,
          acknowledgedByName: c.acknowledgedByName,
          acknowledgedAt: c.acknowledgedAt,
          recordedAt: c.recordedAt,
          isSimulatedChannel: true,
        });
      }
    }

    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minConf)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }

    const effectiveConf = parsed.confidentialityLevel ?? minConf;
    const requiresExecutiveApproval =
      execGate || confidentialityRank(effectiveConf) >= confidentialityRank('L3_RESTRICTED');

    // Validate master data references (active, non-archived)
    const agencyLabelMap = new Map<string, string>();
    const agencyAssignments = parsed.agencyAssignments.map((a) => {
      const agRec = this.mustFindActiveMaster(actor, 'agency', a.agencyCode, airportCode, correlationId);
      this.mustFindActiveMaster(actor, 'exercise_role', a.leadRoleCode, airportCode, correlationId);
      const agLabel =
        a.agencyLabel ??
        ('name' in agRec ? agRec.name : agRec.code);
      agencyLabelMap.set(agRec.code, agLabel);
      return {
        assignmentId: a.assignmentId ?? makeId('ag_asgn'),
        agencyCode: agRec.code,
        agencyLabel: agLabel,
        participationRole: a.participationRole,
        leadRoleCode: a.leadRoleCode.toUpperCase(),
        responsibilitySummary: a.responsibilitySummary,
        dataOrigin: 'SYNTHETIC' as const,
      };
    });

    const resourceAssignments = parsed.resourceAssignments.map((r) => {
      const resRec = this.mustFindActiveMaster(
        actor,
        'exercise_resource',
        r.resourceCode,
        airportCode,
        correlationId
      );
      this.mustFindActiveMaster(actor, 'agency', r.agencyCode, airportCode, correlationId);
      const resLabel =
        r.resourceLabel ??
        ('name' in resRec ? resRec.name : resRec.code);
      return {
        resourceAssignId: r.resourceAssignId ?? makeId('res_asgn'),
        resourceCode: resRec.code,
        resourceLabel: resLabel,
        agencyCode: r.agencyCode.toUpperCase(),
        availabilityStatus: r.availabilityStatus,
        requirementLabel: r.requirementLabel,
        simulatedAllocationNote: r.simulatedAllocationNote,
        isSimulatedOnly: true as const,
        isOperationalMobilization: false as const,
      };
    });

    const commandNodes = parsed.commandNodes.map((n) => {
      this.mustFindActiveMaster(actor, 'agency', n.agencyCode, airportCode, correlationId);
      this.mustFindActiveMaster(actor, 'exercise_role', n.roleCode, airportCode, correlationId);
      return {
        nodeId: n.nodeId.trim(),
        positionTitle: n.positionTitle,
        agencyCode: n.agencyCode.toUpperCase(),
        roleCode: n.roleCode.toUpperCase(),
        reportsToNodeId: n.reportsToNodeId ? n.reportsToNodeId.trim() : null,
        authorityScopeNote: n.authorityScopeNote,
        isExerciseOnly: true as const,
      };
    });

    const raciMatrix = parsed.raciMatrix.map((r) => {
      this.mustFindActiveMaster(actor, 'agency', r.agencyCode, airportCode, correlationId);
      return {
        entryId: r.entryId ?? makeId('raci'),
        activityCode: r.activityCode.toUpperCase(),
        activityTitle: r.activityTitle,
        agencyCode: r.agencyCode.toUpperCase(),
        raciCode: r.raciCode,
        note: r.note,
      };
    });

    const commMatrix = parsed.commMatrix.map((c) => {
      this.mustFindActiveMaster(actor, 'agency', c.fromAgencyCode, airportCode, correlationId);
      this.mustFindActiveMaster(actor, 'agency', c.toAgencyCode, airportCode, correlationId);
      this.mustFindActiveMaster(
        actor,
        'exercise_role',
        c.escalationRoleCode,
        airportCode,
        correlationId
      );
      return {
        rowId: c.rowId ?? makeId('comm'),
        fromAgencyCode: c.fromAgencyCode.toUpperCase(),
        toAgencyCode: c.toAgencyCode.toUpperCase(),
        primaryChannel: c.primaryChannel,
        backupChannel: c.backupChannel,
        cadenceNote: c.cadenceNote,
        escalationRoleCode: c.escalationRoleCode.toUpperCase(),
        contactReferenceLabel: c.contactReferenceLabel,
        isSimulatedOnly: true as const,
      };
    });

    const payload: AepCoordPlanPayload = {
      planCode: parsed.planCode.toUpperCase(),
      title: parsed.title,
      summary: parsed.summary,
      sourceScenarioId,
      sourceScenarioCode,
      sourceMselId,
      sourceMselCode,
      sourceTtxSessionId,
      sourceTtxSessionCode,
      agencyAssignments,
      resourceAssignments,
      commandNodes,
      raciMatrix,
      commMatrix,
    };

    const gaps = identifyCoordinationGaps(payload);
    return { payload, effectiveConf, requiresExecutiveApproval, importedTtxLogs, gaps };
  }

  private commitUpdate(
    actor: AuthenticatedPrincipal,
    existing: AepCoordPlanRecord,
    patch: Omit<Partial<AepCoordPlanRecord>, 'snapshotSha256'>,
    auditAction: string,
    correlationId: string,
    extraMeta: Record<string, unknown> = {}
  ): AepCoordPlanRecord {
    const before = cloneRecord(existing);
    const mergedBase: AepCoordPlanRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
      snapshotSha256: '',
    };
    const updated: AepCoordPlanRecord = {
      ...mergedBase,
      snapshotSha256: this.computeDigest(mergedBase),
    };

    this.records.set(existing.planId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_coordination',
        resourceId: updated.planId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: auditAction,
          planCode: updated.planCode,
          version: updated.version,
          status: updated.status,
          ...extraMeta,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: updated.status, snapshotSha256: updated.snapshotSha256 },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(existing.planId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepCoordListFilters = {},
    correlationId = 'aep-coord-list'
  ): AepCoordPlanRecord[] {
    this.assertCapability(actor, 'aep.coord.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepCoordPlanRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (q) {
        const hay = `${rec.planCode} ${rec.payload.title} ${rec.payload.sourceScenarioCode ?? ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId = 'aep-coord-get'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.read', correlationId, planId);
    return cloneRecord(this.mustGetPlan(actor, planId, correlationId));
  }

  public createDraft(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-coord-create'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.create', correlationId, 'create');
    const airportCode = actor.activeAirportCode || actor.airportScope[0] || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, 'create');

    const { payload, effectiveConf, requiresExecutiveApproval, importedTtxLogs, gaps } =
      this.normalizeAndValidatePayload(
        actor,
        rawInput,
        airportCode,
        'L2_INTERNAL',
        false,
        correlationId
      );

    const now = new Date().toISOString();
    const planId = makeId('aep_crd');
    const base: AepCoordPlanRecord = {
      planId,
      planCode: payload.planCode,
      schemaVersion: AEP_COORD_SCHEMA_VERSION,
      version: 1,
      previousVersionId: null,
      airportCode,
      confidentialityLevel: effectiveConf,
      requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      liveDispatchConnected: false,
      realMobilizationEnabled: false,
      externalCommsConnected: false,
      officialCgkCapacityClaimed: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      disclaimer: AEP_COORD_DISCLAIMER,
      dataHonestyNotice: AEP_COORD_DATA_HONESTY_NOTICE,
      status: 'draft',
      payload,
      coordinationLog: importedTtxLogs,
      detectedGaps: gaps,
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
    const record: AepCoordPlanRecord = {
      ...base,
      snapshotSha256: this.computeDigest(base),
    };

    this.records.set(planId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_coordination',
        resourceId: planId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.coord.created',
          planCode: record.planCode,
          gapCount: gaps.length,
          importedTtxLogCount: importedTtxLogs.length,
          liveDispatchConnected: false,
          realMobilizationEnabled: false,
        },
        afterSnapshot: {
          planCode: record.planCode,
          status: 'draft',
          confidentialityLevel: effectiveConf,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(planId);
      throw err;
    }

    return cloneRecord(record);
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    planId: string,
    rawInput: unknown,
    correlationId = 'aep-coord-update'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.edit', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (existing.status !== 'draft') {
      throw new AppError(
        409,
        'COORD_NOT_EDITABLE',
        `Hanya rencana berstatus draft yang dapat diubah (saat ini: ${existing.status}).`
      );
    }

    const { payload, effectiveConf, requiresExecutiveApproval, gaps } =
      this.normalizeAndValidatePayload(
        actor,
        rawInput,
        existing.airportCode,
        existing.confidentialityLevel,
        existing.requiresExecutiveApproval,
        correlationId
      );

    return this.commitUpdate(
      actor,
      existing,
      {
        planCode: payload.planCode,
        confidentialityLevel: effectiveConf,
        requiresExecutiveApproval,
        payload,
        detectedGaps: gaps,
      },
      'aep.coord.updated',
      correlationId,
      { gapCount: gaps.length }
    );
  }

  public addCoordinationLog(
    actor: AuthenticatedPrincipal,
    planId: string,
    rawInput: unknown,
    correlationId = 'aep-coord-log'
  ): { readonly plan: AepCoordPlanRecord; readonly entry: AepCoordLogEntry } {
    this.assertCapability(actor, 'aep.coord.log', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (existing.status === 'archived') {
      throw new AppError(409, 'PLAN_ARCHIVED', 'Rencana yang sudah diarsipkan tidak dapat diubah.');
    }

    const parsed = logEntrySchema.parse(rawInput);
    this.assertNoInjection([parsed.messageSummary]);
    this.mustFindActiveMaster(actor, 'agency', parsed.fromAgencyCode, existing.airportCode, correlationId);
    this.mustFindActiveMaster(actor, 'agency', parsed.toAgencyCode, existing.airportCode, correlationId);

    const entry: AepCoordLogEntry = {
      logId: makeId('crd_log'),
      eventId: parsed.eventId ? parsed.eventId.toUpperCase() : null,
      sourceTtxCoordId: null,
      fromAgencyCode: parsed.fromAgencyCode.toUpperCase(),
      toAgencyCode: parsed.toAgencyCode.toUpperCase(),
      channel: parsed.channel,
      messageSummary: parsed.messageSummary,
      coordinationStatus: parsed.coordinationStatus,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName.slice(0, 120),
      acknowledgedByUid: null,
      acknowledgedByName: null,
      acknowledgedAt: null,
      recordedAt: new Date().toISOString(),
      isSimulatedChannel: true,
    };

    const plan = this.commitUpdate(
      actor,
      existing,
      { coordinationLog: [...existing.coordinationLog, entry] },
      'aep.coord.log_added',
      correlationId,
      { from: entry.fromAgencyCode, to: entry.toAgencyCode }
    );
    return { plan, entry };
  }

  public acknowledgeLogEntry(
    actor: AuthenticatedPrincipal,
    planId: string,
    logId: string,
    correlationId = 'aep-coord-ack'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.log', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (existing.status === 'archived') {
      throw new AppError(409, 'PLAN_ARCHIVED', 'Rencana yang sudah diarsipkan tidak dapat diubah.');
    }
    const idx = existing.coordinationLog.findIndex((l) => l.logId === logId);
    if (idx === -1) {
      throw new AppError(404, 'COORD_LOG_NOT_FOUND', 'Entri log koordinasi tidak ditemukan.');
    }
    const now = new Date().toISOString();
    const nextLog = existing.coordinationLog.map((l, i) =>
      i === idx
        ? {
            ...l,
            coordinationStatus: 'acknowledged' as const,
            acknowledgedByUid: actor.uid,
            acknowledgedByName: actor.displayName.slice(0, 120),
            acknowledgedAt: now,
          }
        : l
    );
    return this.commitUpdate(
      actor,
      existing,
      { coordinationLog: nextLog },
      'aep.coord.log_ack',
      correlationId,
      { logId }
    );
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId = 'aep-coord-submit'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.submit', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (!canTransitionCoordStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }
    const blockingGaps = existing.detectedGaps.filter((g) => g.severity === 'blocking');
    if (blockingGaps.length > 0) {
      throw new AppError(
        409,
        'BLOCKING_COORDINATION_GAPS',
        `Pengajuan ditolak karena terdapat ${blockingGaps.length} kesenjangan pemblokir (${blockingGaps.map((g) => g.category).join(', ')}).`,
        { gaps: blockingGaps.map((g) => g.title) }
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
      'aep.coord.submit',
      correlationId
    );
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    planId: string,
    input: AepCoordReviewInput,
    correlationId = 'aep-coord-review'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.approve', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.coord.approve_executive', correlationId, planId);
    }
    if (!canTransitionCoordStatus(existing.status, input.decision)) {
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
        resourceType: 'aep_coordination',
        resourceId: planId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.coord.sod_violation', decision: input.decision },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): pembuat atau pengaju rencana tidak dapat meninjau rencananya sendiri.'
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
      input.decision === 'approved' ? 'aep.coord.approve' : 'aep.coord.reject',
      correlationId
    );
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId = 'aep-coord-reopen'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.edit', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (!canTransitionCoordStatus(existing.status, 'draft')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Hanya rencana rejected yang dapat dibuka kembali ke draft (saat ini: ${existing.status}).`
      );
    }
    return this.commitUpdate(
      actor,
      existing,
      { status: 'draft' },
      'aep.coord.reopened',
      correlationId
    );
  }

  public createNewVersion(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId = 'aep-coord-version'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.create', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    const now = new Date().toISOString();
    const nextId = makeId('aep_crd');
    const base: AepCoordPlanRecord = {
      ...cloneRecord(existing),
      planId: nextId,
      version: existing.version + 1,
      previousVersionId: existing.planId,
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
    const next: AepCoordPlanRecord = { ...base, snapshotSha256: this.computeDigest(base) };
    this.records.set(nextId, next);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_coordination',
        resourceId: nextId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.coord.new_version',
          planCode: next.planCode,
          version: next.version,
          previousVersionId: existing.planId,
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
    planId: string,
    reason: string,
    correlationId = 'aep-coord-archive'
  ): AepCoordPlanRecord {
    this.assertCapability(actor, 'aep.coord.archive', correlationId, planId);
    const existing = this.mustGetPlan(actor, planId, correlationId);
    if (!canTransitionCoordStatus(existing.status, 'archived')) {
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
      'aep.coord.archive',
      correlationId
    );
  }

  public verifySnapshotIntegrity(planId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(planId);
    if (!rec) return { valid: false, expected: null, actual: null };
    const actual = this.computeDigest(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public exportMatrixCsv(
    actor: AuthenticatedPrincipal,
    planId: string,
    correlationId = 'aep-coord-export'
  ): string {
    this.assertCapability(actor, 'aep.coord.export', correlationId, planId);
    const rec = this.mustGetPlan(actor, planId, correlationId);
    const header = [
      'planCode',
      'section',
      'refId',
      'primaryCode',
      'secondaryCode',
      'statusOrRole',
      'detail',
      'disclaimer',
    ];
    const lines = [header.map(csvSafeCell).join(',')];

    for (const c of rec.payload.commMatrix) {
      lines.push(
        [
          rec.planCode,
          'COMM_MATRIX',
          c.rowId,
          c.fromAgencyCode,
          c.toAgencyCode,
          `${c.primaryChannel}/${c.backupChannel}`,
          `${c.cadenceNote} (${c.contactReferenceLabel})`,
          AEP_COORD_DISCLAIMER,
        ]
          .map(csvSafeCell)
          .join(',')
      );
    }
    for (const g of rec.detectedGaps) {
      lines.push(
        [
          rec.planCode,
          'RESOURCE_GAP',
          g.gapId,
          g.category,
          g.refId,
          g.severity,
          g.title,
          AEP_COORD_DISCLAIMER,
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
      resourceType: 'aep_coordination',
      resourceId: planId,
      result: 'SUCCESS',
      correlationId,
      metadata: { aepAction: 'aep.coord.export_csv', planCode: rec.planCode },
    });

    return lines.join('\n');
  }
}
