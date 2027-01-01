/**
 * ARFF CORE — CR-AEP-001 Increment 05
 * Isolated Tabletop Exercise Simulation Service.
 *
 * Integrates directly with:
 * - Increment 02 AepScenarioBuilderService (optional linked scenario, scope/conf checked)
 * - Increment 04 AepMselService (STRICT GATE: only APPROVED MSEL may launch a simulation!)
 *
 * Enforces:
 * - SYNTHETIC — EXERCISE ONLY; live dispatch/comms & auto-scoring HARD BLOCKED
 * - Strict session state machine (draft -> scheduled -> running <-> paused -> completed -> in_review -> approved/rejected -> archived)
 * - Deterministic simulation clock (injectable nowProvider for testing)
 * - Manual & due scheduled inject delivery (no duplicate delivery)
 * - Participant decision log, simulated inter-agency coordination & acknowledgment
 * - Descriptive observer notes & evidence references (zero automated scoring)
 * - Session history & step-by-step replay timeline
 * - RBAC, airport scope, confidentiality inheritance/isolation, SoD, executive gate
 * - SHA-256 snapshot integrity, mandatory AuditService recording with rollback on failure
 * - Formula-injection neutralized CSV replay export
 *
 * Zero New Dependencies · Zero Active AI API · USD 0.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
} from '../../../shared/aepMasterData.ts';
import {
  confidentialityRank,
  isHigherOrEqualConfidentiality,
} from '../../../shared/aepScenarioBuilder.ts';
import { hasPromptInjectionSignal } from '../../../shared/aepScenarioGenerator.ts';
import {
  AEP_TTX_NO_AUTO_SCORE_NOTICE,
  AEP_TTX_SCHEMA_VERSION,
  AEP_TTX_SIM_DISCLAIMER,
  buildReplayEntries,
  canTransitionTtxStatus,
  computeElapsedSimSeconds,
  createIdleClock,
  getDueScheduledInjects,
  hasAepTtxCapability,
  isRestrictedTtxConfidentiality,
  type AepTtxAgencyCoordination,
  type AepTtxCapability,
  type AepTtxClockState,
  type AepTtxCoordinationStatus,
  type AepTtxDeliveryMode,
  type AepTtxInjectDelivery,
  type AepTtxObservationCategory,
  type AepTtxObserverNote,
  type AepTtxParticipantResponse,
  type AepTtxQueuedInject,
  type AepTtxReplayEntry,
  type AepTtxSessionRecord,
  type AepTtxSessionStatus,
  type AepTtxSpeedMultiplier,
} from '../../../shared/aepTabletopSim.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMselService } from './aepMselService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';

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

const createSessionSchema = z.object({
  sessionCode: codeSchema,
  title: z.string().trim().min(5).max(140),
  sourceMselId: z.string().trim().min(3).max(80),
  sourceScenarioId: z.string().trim().min(3).max(80).nullable().optional(),
  speedMultiplier: z.union([z.literal(1), z.literal(2), z.literal(5)]).default(1),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  liveDispatchConnected: z.boolean().optional(),
  externalCommsConnected: z.boolean().optional(),
  autoScoringEnabled: z.boolean().optional(),
});

const deliverInjectSchema = z.object({
  eventId: codeSchema,
  deliveryMode: z.enum(['manual', 'scheduled']).default('manual'),
  status: z.enum(['delivered', 'skipped']).default('delivered'),
  skipReason: z.string().trim().max(300).optional(),
});

const responseSchema = z.object({
  deliveryId: z.string().trim().min(3).max(80),
  agencyCode: codeSchema,
  roleCode: codeSchema,
  decisionSummary: z.string().trim().min(3).max(400),
  actionTaken: z.string().trim().min(3).max(400),
  rationale: z.string().trim().min(3).max(500),
});

const coordSchema = z.object({
  eventId: codeSchema,
  fromAgencyCode: codeSchema,
  toAgencyCode: codeSchema,
  channel: z.enum(['radio_simulasi', 'telepon_simulasi', 'verbal_ttx', 'tertulis_simulasi']),
  messageSummary: z.string().trim().min(3).max(500),
  coordinationStatus: z
    .enum(['sent', 'pending_clarification', 'escalated'])
    .default('sent'),
});

const observerNoteSchema = z.object({
  eventId: codeSchema.nullable().default(null),
  category: z.enum([
    'communication',
    'coordination',
    'decision_making',
    'contingency_response',
    'safety_boundary',
    'general',
  ]),
  observationText: z.string().trim().min(5).max(800),
  objectiveCode: codeSchema.nullable().default(null),
  criteriaCode: codeSchema.nullable().default(null),
  evidenceRefLabel: z.string().trim().max(200).nullable().default(null),
});

export interface AepTtxListFilters {
  status?: AepTtxSessionStatus;
  search?: string;
}

export interface AepTtxReviewInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class AepTabletopSimService {
  private readonly records = new Map<string, AepTtxSessionRecord>();
  private readonly audit: AuditService;
  private readonly mselService: AepMselService;
  private readonly scenarioBuilder: AepScenarioBuilderService;
  private readonly nowProvider: () => number;

  constructor(
    audit: AuditService,
    mselService: AepMselService,
    scenarioBuilder: AepScenarioBuilderService,
    options: { nowProvider?: () => number } = {}
  ) {
    this.audit = audit;
    this.mselService = mselService;
    this.scenarioBuilder = scenarioBuilder;
    this.nowProvider = options.nowProvider ?? (() => Date.now());
  }

  private nowMs(): number {
    return this.nowProvider();
  }

  private nowIso(): string {
    return new Date(this.nowMs()).toISOString();
  }

  private computeDigest(rec: Omit<AepTtxSessionRecord, 'snapshotSha256'> | AepTtxSessionRecord): string {
    return canonicalSha256({
      sessionCode: rec.sessionCode,
      sourceMselId: rec.sourceMselId,
      sourceMselVersion: rec.sourceMselVersion,
      status: rec.status,
      deliveries: rec.deliveries,
      responses: rec.responses,
      coordinations: rec.coordinations,
      observerNotes: rec.observerNotes,
      replayTimeline: rec.replayTimeline,
    });
  }

  private assertSyntheticAndIsolated(raw: Record<string, unknown>): void {
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Increment 05 hanya mengizinkan simulasi sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (raw.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode non-produksi sintetis.'
      );
    }
    if (raw.liveDispatchConnected === true || raw.externalCommsConnected === true) {
      throw new AppError(
        403,
        'LIVE_DISPATCH_FORBIDDEN',
        'Simulasi tabletop dilarang terhubung dengan sistem dispatch atau komunikasi operasional nyata.'
      );
    }
    if (raw.autoScoringEnabled === true) {
      throw new AppError(
        403,
        'AUTO_SCORING_FORBIDDEN',
        'Penilaian otomatis dinonaktifkan karena tidak ada dasar standar respons terverifikasi.'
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
    capability: AepTtxCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasAepTtxCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_tabletop_sim',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.ttx.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'AEP_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan simulasi tabletop ini.`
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
        resourceType: 'aep_tabletop_sim',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.ttx.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: sesi simulasi berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: AepTtxSessionRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedTtxConfidentiality(rec.confidentialityLevel) &&
      !hasAepTtxCapability(actor, 'aep.ttx.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  private mustGetSession(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId: string
  ): AepTtxSessionRecord {
    const rec = this.records.get(sessionId);
    if (!rec) {
      throw new AppError(404, 'AEP_TTX_NOT_FOUND', 'Sesi simulasi tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, sessionId);
    if (
      isRestrictedTtxConfidentiality(rec.confidentialityLevel) &&
      !hasAepTtxCapability(actor, 'aep.ttx.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_tabletop_sim',
        resourceId: sessionId,
        result: 'DENIED',
        correlationId,
        metadata: {
          aepAction: 'aep.ttx.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Sesi simulasi berklasifikasi terbatas tidak dapat diakses oleh peran Anda.'
      );
    }
    return rec;
  }

  private commitUpdate(
    actor: AuthenticatedPrincipal,
    existing: AepTtxSessionRecord,
    patch: Omit<Partial<AepTtxSessionRecord>, 'snapshotSha256'>,
    auditAction: string,
    correlationId: string,
    extraMeta: Record<string, unknown> = {}
  ): AepTtxSessionRecord {
    const before = cloneRecord(existing);
    const mergedBase: AepTtxSessionRecord = {
      ...existing,
      ...patch,
      updatedAt: this.nowIso(),
      snapshotSha256: '',
    };
    const updated: AepTtxSessionRecord = {
      ...mergedBase,
      snapshotSha256: this.computeDigest(mergedBase),
    };

    this.records.set(existing.sessionId, updated);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: updated.airportCode,
        action: 'exercise.scenario_status',
        resourceType: 'aep_tabletop_sim',
        resourceId: updated.sessionId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: auditAction,
          sessionCode: updated.sessionCode,
          status: updated.status,
          ...extraMeta,
        },
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: updated.status, snapshotSha256: updated.snapshotSha256 },
        mandatory: true,
      });
    } catch (err) {
      this.records.set(existing.sessionId, before);
      throw err;
    }

    return cloneRecord(updated);
  }

  private appendReplay(
    existing: AepTtxSessionRecord,
    entry: Omit<AepTtxReplayEntry, 'seq'>
  ): readonly AepTtxReplayEntry[] {
    return [...existing.replayTimeline, { ...entry, seq: existing.replayTimeline.length + 1 }];
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: AepTtxListFilters = {},
    correlationId = 'aep-ttx-list'
  ): AepTtxSessionRecord[] {
    this.assertCapability(actor, 'aep.ttx.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    const out: AepTtxSessionRecord[] = [];
    for (const rec of this.records.values()) {
      if (!this.canViewRecord(actor, rec)) continue;
      if (filters.status && rec.status !== filters.status) continue;
      if (q) {
        const hay = `${rec.sessionCode} ${rec.title} ${rec.sourceMselCode}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      out.push(cloneRecord(rec));
    }
    return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-get'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.read', correlationId, sessionId);
    return cloneRecord(this.mustGetSession(actor, sessionId, correlationId));
  }

  public getReplay(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    upToSimSeconds?: number,
    correlationId = 'aep-ttx-replay'
  ): {
    readonly sessionId: string;
    readonly sessionCode: string;
    readonly status: AepTtxSessionStatus;
    readonly elapsedSeconds: number;
    readonly entries: readonly AepTtxReplayEntry[];
  } {
    this.assertCapability(actor, 'aep.ttx.read', correlationId, sessionId);
    const rec = this.mustGetSession(actor, sessionId, correlationId);
    return {
      sessionId: rec.sessionId,
      sessionCode: rec.sessionCode,
      status: rec.status,
      elapsedSeconds: computeElapsedSimSeconds(rec.clock, this.nowMs()),
      entries: buildReplayEntries(rec, upToSimSeconds),
    };
  }

  public createSession(
    actor: AuthenticatedPrincipal,
    rawInput: unknown,
    correlationId = 'aep-ttx-create'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.create', correlationId, 'create');
    const preObj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
      string,
      unknown
    >;
    this.assertSyntheticAndIsolated(preObj);

    const parsed = createSessionSchema.parse(rawInput);
    this.assertNoInjection([parsed.title]);

    // STRICT GATE: only APPROVED MSEL may be used to launch a tabletop simulation
    const msel = this.mselService.getById(actor, parsed.sourceMselId, correlationId);
    if (msel.status !== 'approved') {
      throw new AppError(
        409,
        'MSEL_NOT_APPROVED',
        `Simulasi tabletop wajib menggunakan MSEL berstatus approved (saat ini: ${msel.status}).`
      );
    }

    let minConf: ConfidentialityLevel = msel.confidentialityLevel;
    let execGate = msel.requiresExecutiveApproval;
    let sourceScenarioId: string | null = msel.payload.sourceScenarioId;
    let sourceScenarioCode: string | null = msel.payload.scenarioCode;

    if (parsed.sourceScenarioId) {
      const scn = this.scenarioBuilder.getById(actor, parsed.sourceScenarioId, correlationId);
      if (confidentialityRank(scn.confidentialityLevel) > confidentialityRank(minConf)) {
        minConf = scn.confidentialityLevel;
      }
      execGate = execGate || scn.requiresExecutiveApproval;
      sourceScenarioId = scn.scenarioId;
      sourceScenarioCode = scn.scenarioCode;
    }

    if (
      parsed.confidentialityLevel &&
      !isHigherOrEqualConfidentiality(parsed.confidentialityLevel, minConf)
    ) {
      throw new AppError(
        400,
        'CONFIDENTIALITY_DOWNGRADE_DENIED',
        `Tingkat kerahasiaan sesi (${parsed.confidentialityLevel}) tidak boleh lebih rendah dari sumber (${minConf}).`
      );
    }

    const effectiveConf = parsed.confidentialityLevel ?? minConf;
    const requiresExecutiveApproval =
      execGate || confidentialityRank(effectiveConf) >= confidentialityRank('L3_RESTRICTED');

    const queue: AepTtxQueuedInject[] = [...msel.payload.events]
      .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.sequenceNo - b.sequenceNo)
      .map((ev) => ({
        eventId: ev.eventId,
        sequenceNo: ev.sequenceNo,
        offsetMinutes: ev.offsetMinutes,
        simulatedTimeLabel: ev.simulatedTimeLabel,
        eventKind: ev.eventKind,
        isContingency: ev.isContingency,
        triggerType: ev.triggerType,
        triggerCondition: ev.triggerCondition,
        channel: ev.channel,
        controllerRoleCode: ev.controllerRoleCode,
        agencyCodes: [...ev.agencyCodes],
        injectMessage: ev.injectMessage,
        expectedActions: [...ev.expectedActions],
        objectiveCodes: [...ev.objectiveCodes],
        evaluationCriteriaCodes: [...ev.evaluationCriteriaCodes],
        dependsOnEventIds: [...ev.dependsOnEventIds],
      }));

    const now = this.nowIso();
    const sessionId = makeId('aep_ttx');
    const baseRecord: AepTtxSessionRecord = {
      sessionId,
      sessionCode: parsed.sessionCode.toUpperCase(),
      schemaVersion: AEP_TTX_SCHEMA_VERSION,
      title: parsed.title,
      airportCode: msel.airportCode,
      confidentialityLevel: effectiveConf,
      requiresExecutiveApproval,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      liveDispatchConnected: false,
      externalCommsConnected: false,
      autoScoringEnabled: false,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      simulationDisclaimer: AEP_TTX_SIM_DISCLAIMER,
      noAutoScoreNotice: AEP_TTX_NO_AUTO_SCORE_NOTICE,
      sourceScenarioId,
      sourceScenarioCode,
      sourceMselId: msel.mselId,
      sourceMselCode: msel.mselCode,
      sourceMselVersion: msel.version,
      durationMinutes: msel.payload.durationMinutes,
      status: 'draft',
      clock: createIdleClock(parsed.speedMultiplier as AepTtxSpeedMultiplier),
      scheduledInjectQueue: queue,
      deliveries: [],
      responses: [],
      coordinations: [],
      observerNotes: [],
      replayTimeline: [
        {
          seq: 1,
          entryType: 'state_change',
          simElapsedSeconds: 0,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `Sesi dibuat dari approved MSEL ${msel.mselCode} v${msel.version} (${queue.length} event).`,
          refId: sessionId,
        },
      ],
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
    const record: AepTtxSessionRecord = {
      ...baseRecord,
      snapshotSha256: this.computeDigest(baseRecord),
    };

    this.records.set(sessionId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_tabletop_sim',
        resourceId: sessionId,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          aepAction: 'aep.ttx.session_created',
          sessionCode: record.sessionCode,
          sourceMselId: msel.mselId,
          sourceMselVersion: msel.version,
          liveDispatchConnected: false,
          autoScoringEnabled: false,
        },
        afterSnapshot: {
          sessionCode: record.sessionCode,
          status: 'draft',
          confidentialityLevel: effectiveConf,
        },
        mandatory: true,
      });
    } catch (err) {
      this.records.delete(sessionId);
      throw err;
    }

    return cloneRecord(record);
  }

  public scheduleSession(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-schedule'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (!canTransitionTtxStatus(existing.status, 'scheduled')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "scheduled" tidak diizinkan.`
      );
    }
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'scheduled',
        replayTimeline: this.appendReplay(existing, {
          entryType: 'state_change',
          simElapsedSeconds: 0,
          at: this.nowIso(),
          actorName: actor.displayName.slice(0, 120),
          summary: 'Sesi dijadwalkan untuk simulasi meja diskusi sintetis.',
          refId: sessionId,
        }),
      },
      'aep.ttx.scheduled',
      correlationId
    );
  }

  public startClock(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-start'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'scheduled') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Simulasi hanya dapat dimulai dari status scheduled (saat ini: ${existing.status}).`
      );
    }
    const nowMs = this.nowMs();
    const now = new Date(nowMs).toISOString();
    const nextClock: AepTtxClockState = {
      ...existing.clock,
      status: 'running',
      startedAt: now,
      lastResumedAtMs: nowMs,
      pausedAt: null,
      stoppedAt: null,
    };
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'running',
        clock: nextClock,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'clock',
          simElapsedSeconds: 0,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `Simulation clock dimulai (kecepatan ${nextClock.speedMultiplier}x).`,
          refId: sessionId,
        }),
      },
      'aep.ttx.clock_start',
      correlationId
    );
  }

  public pauseClock(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-pause'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'running') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Simulasi hanya dapat dijeda saat status running (saat ini: ${existing.status}).`
      );
    }
    const nowMs = this.nowMs();
    const elapsed = computeElapsedSimSeconds(existing.clock, nowMs);
    const now = new Date(nowMs).toISOString();
    const nextClock: AepTtxClockState = {
      ...existing.clock,
      status: 'paused',
      pausedAt: now,
      accumulatedElapsedSeconds: elapsed,
      lastResumedAtMs: null,
    };
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'paused',
        clock: nextClock,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'clock',
          simElapsedSeconds: elapsed,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `Simulation clock dijeda pada T+${elapsed}s.`,
          refId: sessionId,
        }),
      },
      'aep.ttx.clock_pause',
      correlationId,
      { elapsedSeconds: elapsed }
    );
  }

  public resumeClock(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-resume'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'paused') {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Simulasi hanya dapat dilanjutkan saat status paused (saat ini: ${existing.status}).`
      );
    }
    const nowMs = this.nowMs();
    const elapsed = existing.clock.accumulatedElapsedSeconds;
    const now = new Date(nowMs).toISOString();
    const nextClock: AepTtxClockState = {
      ...existing.clock,
      status: 'running',
      pausedAt: null,
      lastResumedAtMs: nowMs,
    };
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'running',
        clock: nextClock,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'clock',
          simElapsedSeconds: elapsed,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `Simulation clock dilanjutkan dari T+${elapsed}s.`,
          refId: sessionId,
        }),
      },
      'aep.ttx.clock_resume',
      correlationId,
      { elapsedSeconds: elapsed }
    );
  }

  public stopOrCompleteClock(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    targetStatus: 'stopped' | 'completed',
    correlationId = 'aep-ttx-stop'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (!canTransitionTtxStatus(existing.status, targetStatus)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "${targetStatus}" tidak diizinkan.`
      );
    }
    const nowMs = this.nowMs();
    const elapsed = computeElapsedSimSeconds(existing.clock, nowMs);
    const now = new Date(nowMs).toISOString();
    const nextClock: AepTtxClockState = {
      ...existing.clock,
      status: targetStatus,
      stoppedAt: now,
      accumulatedElapsedSeconds: elapsed,
      lastResumedAtMs: null,
    };
    return this.commitUpdate(
      actor,
      existing,
      {
        status: targetStatus,
        clock: nextClock,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'clock',
          simElapsedSeconds: elapsed,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary:
            targetStatus === 'completed'
              ? `Sesi simulasi selesai pada T+${elapsed}s.`
              : `Sesi simulasi dihentikan lebih awal pada T+${elapsed}s.`,
          refId: sessionId,
        }),
      },
      targetStatus === 'completed' ? 'aep.ttx.completed' : 'aep.ttx.stopped',
      correlationId,
      { elapsedSeconds: elapsed }
    );
  }

  public deliverInject(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    rawInput: unknown,
    correlationId = 'aep-ttx-inject'
  ): { readonly session: AepTtxSessionRecord; readonly delivery: AepTtxInjectDelivery } {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'running') {
      throw new AppError(
        409,
        'SIMULATION_NOT_RUNNING',
        `Inject hanya dapat dikirim saat simulasi berstatus running (saat ini: ${existing.status}).`
      );
    }

    const parsed = deliverInjectSchema.parse(rawInput);
    const eventId = parsed.eventId.toUpperCase();
    const queued = existing.scheduledInjectQueue.find((q) => q.eventId === eventId);
    if (!queued) {
      throw new AppError(404, 'MSEL_EVENT_NOT_FOUND', `Event "${eventId}" tidak ditemukan dalam antrean MSEL sesi.`);
    }
    if (existing.deliveries.some((d) => d.eventId === eventId)) {
      throw new AppError(409, 'INJECT_ALREADY_DELIVERED', `Event "${eventId}" sudah dikirim atau dilewati sebelumnya.`);
    }
    if (parsed.status === 'skipped' && (!parsed.skipReason || parsed.skipReason.length < 3)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Alasan melewati inject minimal 3 karakter.');
    }
    this.assertNoInjection([parsed.skipReason]);

    const elapsed = computeElapsedSimSeconds(existing.clock, this.nowMs());
    const delivery: AepTtxInjectDelivery = {
      deliveryId: makeId('ttx_del'),
      eventId: queued.eventId,
      offsetMinutes: queued.offsetMinutes,
      deliveryMode: parsed.deliveryMode as AepTtxDeliveryMode,
      status: parsed.status,
      skipReason: parsed.skipReason ?? '',
      channel: queued.channel,
      injectMessage: queued.injectMessage,
      isContingency: queued.isContingency,
      deliveredByUid: actor.uid,
      deliveredByName: actor.displayName.slice(0, 120),
      simElapsedSeconds: elapsed,
      deliveredAt: this.nowIso(),
    };

    const updated = this.commitUpdate(
      actor,
      existing,
      {
        deliveries: [...existing.deliveries, delivery],
        replayTimeline: this.appendReplay(existing, {
          entryType: 'inject',
          simElapsedSeconds: elapsed,
          at: delivery.deliveredAt,
          actorName: actor.displayName.slice(0, 120),
          summary:
            delivery.status === 'skipped'
              ? `[SKIP] ${delivery.eventId} (${delivery.deliveryMode}): ${delivery.skipReason}`
              : `[INJECT ${delivery.deliveryMode.toUpperCase()}] ${delivery.eventId}: ${delivery.injectMessage}`,
          refId: delivery.deliveryId,
        }),
      },
      'aep.ttx.inject_delivered',
      correlationId,
      { eventId: delivery.eventId, deliveryMode: delivery.deliveryMode, status: delivery.status }
    );

    return { session: updated, delivery };
  }

  public deliverDueScheduledInjects(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-scheduled-inject'
  ): { readonly session: AepTtxSessionRecord; readonly delivered: readonly AepTtxInjectDelivery[] } {
    this.assertCapability(actor, 'aep.ttx.control', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'running') {
      throw new AppError(
        409,
        'SIMULATION_NOT_RUNNING',
        'Pengiriman inject terjadwal hanya aktif saat status running.'
      );
    }

    const due = getDueScheduledInjects(existing, this.nowMs());
    if (due.length === 0) {
      return { session: cloneRecord(existing), delivered: [] };
    }

    let current = existing;
    const delivered: AepTtxInjectDelivery[] = [];
    for (const item of due) {
      const res = this.deliverInject(
        actor,
        current.sessionId,
        { eventId: item.eventId, deliveryMode: 'scheduled', status: 'delivered' },
        correlationId
      );
      current = this.records.get(current.sessionId)!;
      delivered.push(res.delivery);
    }
    return { session: cloneRecord(current), delivered };
  }

  public recordResponse(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    rawInput: unknown,
    correlationId = 'aep-ttx-response'
  ): { readonly session: AepTtxSessionRecord; readonly response: AepTtxParticipantResponse } {
    this.assertCapability(actor, 'aep.ttx.respond', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'running' && existing.status !== 'paused') {
      throw new AppError(
        409,
        'SIMULATION_NOT_ACTIVE',
        'Respons peserta hanya dapat dicatat saat simulasi berjalan atau dijeda.'
      );
    }

    const parsed = responseSchema.parse(rawInput);
    this.assertNoInjection([parsed.decisionSummary, parsed.actionTaken, parsed.rationale]);
    const delivery = existing.deliveries.find((d) => d.deliveryId === parsed.deliveryId);
    if (!delivery) {
      throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Inject rujukan tidak ditemukan pada sesi ini.');
    }

    const elapsed = computeElapsedSimSeconds(existing.clock, this.nowMs());
    const response: AepTtxParticipantResponse = {
      responseId: makeId('ttx_rsp'),
      deliveryId: delivery.deliveryId,
      eventId: delivery.eventId,
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      agencyCode: parsed.agencyCode.toUpperCase(),
      roleCode: parsed.roleCode.toUpperCase(),
      decisionSummary: parsed.decisionSummary,
      actionTaken: parsed.actionTaken,
      rationale: parsed.rationale,
      simElapsedSeconds: elapsed,
      recordedAt: this.nowIso(),
    };

    const session = this.commitUpdate(
      actor,
      existing,
      {
        responses: [...existing.responses, response],
        replayTimeline: this.appendReplay(existing, {
          entryType: 'response',
          simElapsedSeconds: elapsed,
          at: response.recordedAt,
          actorName: actor.displayName.slice(0, 120),
          summary: `[RESPONS ${response.agencyCode}] ${response.eventId}: ${response.decisionSummary}`,
          refId: response.responseId,
        }),
      },
      'aep.ttx.response_recorded',
      correlationId,
      { eventId: response.eventId, agencyCode: response.agencyCode }
    );

    return { session, response };
  }

  public recordCoordination(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    rawInput: unknown,
    correlationId = 'aep-ttx-coord'
  ): { readonly session: AepTtxSessionRecord; readonly coordination: AepTtxAgencyCoordination } {
    this.assertCapability(actor, 'aep.ttx.respond', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status !== 'running' && existing.status !== 'paused') {
      throw new AppError(
        409,
        'SIMULATION_NOT_ACTIVE',
        'Koordinasi antarinstansi simulasi hanya dapat dicatat saat sesi running atau paused.'
      );
    }

    const parsed = coordSchema.parse(rawInput);
    this.assertNoInjection([parsed.messageSummary]);
    if (!existing.scheduledInjectQueue.some((q) => q.eventId === parsed.eventId.toUpperCase())) {
      throw new AppError(404, 'MSEL_EVENT_NOT_FOUND', `Event "${parsed.eventId}" tidak ditemukan.`);
    }

    const elapsed = computeElapsedSimSeconds(existing.clock, this.nowMs());
    const coord: AepTtxAgencyCoordination = {
      coordId: makeId('ttx_crd'),
      eventId: parsed.eventId.toUpperCase(),
      fromAgencyCode: parsed.fromAgencyCode.toUpperCase(),
      toAgencyCode: parsed.toAgencyCode.toUpperCase(),
      channel: parsed.channel,
      messageSummary: parsed.messageSummary,
      coordinationStatus: parsed.coordinationStatus as AepTtxCoordinationStatus,
      recordedByUid: actor.uid,
      recordedByName: actor.displayName.slice(0, 120),
      acknowledgedByUid: null,
      acknowledgedByName: null,
      acknowledgedAt: null,
      simElapsedSeconds: elapsed,
      recordedAt: this.nowIso(),
      isSimulatedChannel: true,
    };

    const session = this.commitUpdate(
      actor,
      existing,
      {
        coordinations: [...existing.coordinations, coord],
        replayTimeline: this.appendReplay(existing, {
          entryType: 'coordination',
          simElapsedSeconds: elapsed,
          at: coord.recordedAt,
          actorName: actor.displayName.slice(0, 120),
          summary: `[KOORDINASI ${coord.fromAgencyCode}→${coord.toAgencyCode}] ${coord.messageSummary}`,
          refId: coord.coordId,
        }),
      },
      'aep.ttx.coordination_recorded',
      correlationId,
      { from: coord.fromAgencyCode, to: coord.toAgencyCode }
    );

    return { session, coordination: coord };
  }

  public acknowledgeCoordination(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    coordId: string,
    correlationId = 'aep-ttx-coord-ack'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.respond', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    const idx = existing.coordinations.findIndex((c) => c.coordId === coordId);
    if (idx === -1) {
      throw new AppError(404, 'COORDINATION_NOT_FOUND', 'Catatan koordinasi tidak ditemukan.');
    }
    const target = existing.coordinations[idx];
    const now = this.nowIso();
    const elapsed = computeElapsedSimSeconds(existing.clock, this.nowMs());
    const nextCoords = existing.coordinations.map((c, i) =>
      i === idx
        ? {
            ...c,
            coordinationStatus: 'acknowledged' as const,
            acknowledgedByUid: actor.uid,
            acknowledgedByName: actor.displayName.slice(0, 120),
            acknowledgedAt: now,
          }
        : c
    );
    return this.commitUpdate(
      actor,
      existing,
      {
        coordinations: nextCoords,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'coordination',
          simElapsedSeconds: elapsed,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `[ACK] Koordinasi ${target.fromAgencyCode}→${target.toAgencyCode} dikonfirmasi (simulasi).`,
          refId: coordId,
        }),
      },
      'aep.ttx.coordination_ack',
      correlationId,
      { coordId }
    );
  }

  public recordObserverNote(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    rawInput: unknown,
    correlationId = 'aep-ttx-observe'
  ): { readonly session: AepTtxSessionRecord; readonly note: AepTtxObserverNote } {
    this.assertCapability(actor, 'aep.ttx.observe', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.status === 'archived' || existing.status === 'approved') {
      throw new AppError(409, 'SESSION_LOCKED', 'Sesi yang sudah disetujui/diarsipkan tidak dapat menerima catatan baru.');
    }

    const parsed = observerNoteSchema.parse(rawInput);
    this.assertNoInjection([parsed.observationText, parsed.evidenceRefLabel]);

    const elapsed = computeElapsedSimSeconds(existing.clock, this.nowMs());
    const note: AepTtxObserverNote = {
      noteId: makeId('ttx_obs'),
      eventId: parsed.eventId ? parsed.eventId.toUpperCase() : null,
      observerUid: actor.uid,
      observerName: actor.displayName.slice(0, 120),
      category: parsed.category as AepTtxObservationCategory,
      observationText: parsed.observationText,
      objectiveCode: parsed.objectiveCode ? parsed.objectiveCode.toUpperCase() : null,
      criteriaCode: parsed.criteriaCode ? parsed.criteriaCode.toUpperCase() : null,
      evidenceRefLabel: parsed.evidenceRefLabel || null,
      simElapsedSeconds: elapsed,
      recordedAt: this.nowIso(),
      isDescriptiveOnly: true,
    };

    const session = this.commitUpdate(
      actor,
      existing,
      {
        observerNotes: [...existing.observerNotes, note],
        replayTimeline: this.appendReplay(existing, {
          entryType: 'observer_note',
          simElapsedSeconds: elapsed,
          at: note.recordedAt,
          actorName: actor.displayName.slice(0, 120),
          summary: `[OBSERVER:${note.category}] ${note.observationText}`,
          refId: note.noteId,
        }),
      },
      'aep.ttx.observer_note_recorded',
      correlationId,
      { category: note.category, eventId: note.eventId }
    );

    return { session, note };
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-submit'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.submit', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (!canTransitionTtxStatus(existing.status, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status dari "${existing.status}" ke "in_review" tidak diizinkan.`
      );
    }
    const now = this.nowIso();
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'in_review',
        submittedByUid: actor.uid,
        submittedAt: now,
        replayTimeline: this.appendReplay(existing, {
          entryType: 'review',
          simElapsedSeconds: existing.clock.accumulatedElapsedSeconds,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: 'Sesi simulasi diajukan untuk tinjauan dan persetujuan manusia.',
          refId: sessionId,
        }),
      },
      'aep.ttx.submit',
      correlationId
    );
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    input: AepTtxReviewInput,
    correlationId = 'aep-ttx-review'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.approve', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (existing.requiresExecutiveApproval) {
      this.assertCapability(actor, 'aep.ttx.approve_executive', correlationId, sessionId);
    }
    if (!canTransitionTtxStatus(existing.status, input.decision)) {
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
        resourceType: 'aep_tabletop_sim',
        resourceId: sessionId,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.ttx.sod_violation', decision: input.decision },
      });
      throw new AppError(
        409,
        'SOD_VIOLATION',
        'Pemisahan tugas (SoD): pembuat atau pengaju sesi tidak dapat meninjau sesinya sendiri.'
      );
    }

    const comment = input.comment.trim();
    if (comment.length < 3) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Catatan tinjauan minimal 3 karakter.');
    }
    const now = this.nowIso();
    return this.commitUpdate(
      actor,
      existing,
      {
        status: input.decision,
        reviewedByUid: actor.uid,
        reviewedByName: actor.displayName.slice(0, 120),
        reviewedAt: now,
        reviewComment: comment.slice(0, 600),
        replayTimeline: this.appendReplay(existing, {
          entryType: 'review',
          simElapsedSeconds: existing.clock.accumulatedElapsedSeconds,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `[REVIEW:${input.decision.toUpperCase()}] ${comment.slice(0, 200)}`,
          refId: sessionId,
        }),
      },
      input.decision === 'approved' ? 'aep.ttx.approve' : 'aep.ttx.reject',
      correlationId
    );
  }

  public archive(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    reason: string,
    correlationId = 'aep-ttx-archive'
  ): AepTtxSessionRecord {
    this.assertCapability(actor, 'aep.ttx.archive', correlationId, sessionId);
    const existing = this.mustGetSession(actor, sessionId, correlationId);
    if (!canTransitionTtxStatus(existing.status, 'archived')) {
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
    const now = this.nowIso();
    return this.commitUpdate(
      actor,
      existing,
      {
        status: 'archived',
        archivedByUid: actor.uid,
        archivedAt: now,
        archiveReason: trimmed.slice(0, 600),
        replayTimeline: this.appendReplay(existing, {
          entryType: 'state_change',
          simElapsedSeconds: existing.clock.accumulatedElapsedSeconds,
          at: now,
          actorName: actor.displayName.slice(0, 120),
          summary: `Sesi diarsipkan: ${trimmed.slice(0, 200)}`,
          refId: sessionId,
        }),
      },
      'aep.ttx.archive',
      correlationId
    );
  }

  public verifySnapshotIntegrity(sessionId: string): {
    valid: boolean;
    expected: string | null;
    actual: string | null;
  } {
    const rec = this.records.get(sessionId);
    if (!rec) return { valid: false, expected: null, actual: null };
    const actual = this.computeDigest(rec);
    return { valid: actual === rec.snapshotSha256, expected: rec.snapshotSha256, actual };
  }

  public exportSessionReplayCsv(
    actor: AuthenticatedPrincipal,
    sessionId: string,
    correlationId = 'aep-ttx-export'
  ): string {
    this.assertCapability(actor, 'aep.ttx.export', correlationId, sessionId);
    const rec = this.mustGetSession(actor, sessionId, correlationId);
    const header = ['sessionCode', 'seq', 'entryType', 'simElapsedSeconds', 'at', 'actorName', 'summary', 'refId', 'disclaimer'];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const entry of buildReplayEntries(rec)) {
      lines.push(
        [
          rec.sessionCode,
          entry.seq,
          entry.entryType,
          entry.simElapsedSeconds,
          entry.at,
          entry.actorName,
          entry.summary,
          entry.refId,
          AEP_TTX_SIM_DISCLAIMER,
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
      resourceType: 'aep_tabletop_sim',
      resourceId: sessionId,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        aepAction: 'aep.ttx.export_replay_csv',
        sessionCode: rec.sessionCode,
        entryCount: rec.replayTimeline.length,
      },
    });
    return lines.join('\n');
  }
}
