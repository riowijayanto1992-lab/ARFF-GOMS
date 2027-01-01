/**
 * ARFF CORE — CR-AEP-001 Increment 04
 * Master Scenario Events List (MSEL) Contracts, DAG Sequencing Validator,
 * Granular Backward-Compatible RBAC, & Pure Conversion Helpers.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC ONLY · Training Aid Only (Not Operational Instructions) · USD 0.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–03 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';
import type {
  AepChronologyPhase,
  AepScenarioVersionRecord,
} from './aepScenarioBuilder.ts';
import type {
  AepGeneratedDraftRecord,
  AepInjectChannel,
} from './aepScenarioGenerator.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_MSEL_SCHEMA_VERSION = 'cr-aep-msel-v1.0';

export const AEP_MSEL_TRAINING_DISCLAIMER =
  'MSEL SIMULASI / HANYA UNTUK LATIHAN — BUKAN INSTRUKSI OPERASIONAL DARURAT';

export type AepMselStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'archived';

export type AepMselSourceType = 'manual' | 'scenario_builder' | 'scenario_generator';

export type AepMselTriggerType =
  | 'time_based'
  | 'condition_based'
  | 'event_dependent'
  | 'manual_controller';

export type AepMselEventKind =
  | 'primary_inject'
  | 'contingency_inject'
  | 'decision_point'
  | 'escalation'
  | 'recovery_termination';

export interface AepMselEvent {
  readonly eventId: string;
  readonly sequenceNo: number;
  readonly offsetMinutes: number;
  readonly simulatedTimeLabel: string;
  readonly phase: AepChronologyPhase;
  readonly eventKind: AepMselEventKind;
  readonly isContingency: boolean;
  readonly contingencyForEventId: string | null;
  readonly contingencyActivationCondition: string | null;
  readonly triggerType: AepMselTriggerType;
  readonly triggerCondition: string;
  readonly channel: AepInjectChannel;
  readonly controllerRoleCode: string;
  readonly participantRoleCodes: readonly string[];
  readonly agencyCodes: readonly string[];
  readonly injectMessage: string;
  readonly expectedActions: readonly string[];
  readonly objectiveCodes: readonly string[];
  readonly evaluationCriteriaCodes: readonly string[];
  readonly dependsOnEventIds: readonly string[];
  readonly sourceNote: string;
  readonly isSyntheticPlaceholder: true;
}

export interface AepMselPayload {
  readonly mselCode: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceType: AepMselSourceType;
  readonly sourceScenarioId: string | null;
  readonly sourceGenerationId: string | null;
  readonly scenarioCode: string | null;
  readonly exerciseTypeCode: string;
  readonly classificationCode: string;
  readonly durationMinutes: number;
  readonly objectiveCodes: readonly string[];
  readonly evaluationCriteriaCodes: readonly string[];
  readonly events: readonly AepMselEvent[];
  readonly safetyBoundariesNote: string;
}

export interface AepMselRecord {
  readonly mselId: string;
  readonly mselCode: string;
  readonly schemaVersion: typeof AEP_MSEL_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly syntheticBanner: string;
  readonly trainingDisclaimer: string;
  readonly status: AepMselStatus;
  readonly payload: AepMselPayload;
  readonly snapshotSha256: string;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly archivedByUid: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string;
  readonly changeSummary: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const AEP_MSEL_STATUS_LABELS: Record<AepMselStatus, string> = {
  draft: 'Draf',
  in_review: 'Dalam Tinjauan Manusia',
  approved: 'Disetujui (Terkunci)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan',
};

export const AEP_MSEL_TRIGGER_LABELS: Record<AepMselTriggerType, string> = {
  time_based: 'Berbasis Waktu (T+mm)',
  condition_based: 'Berbasis Kondisi',
  event_dependent: 'Bergantung Event Sebelumnya',
  manual_controller: 'Manual Pengendali Latihan',
};

export const AEP_MSEL_EVENT_KIND_LABELS: Record<AepMselEventKind, string> = {
  primary_inject: 'Inject Utama',
  contingency_inject: 'Inject Kontingensi',
  decision_point: 'Titik Keputusan',
  escalation: 'Eskalasi Simulasi',
  recovery_termination: 'Pemulihan / Penutupan',
};

export const AEP_MSEL_SOURCE_LABELS: Record<AepMselSourceType, string> = {
  manual: 'Penyusunan Manual Sintetis',
  scenario_builder: 'Scenario Builder (Inc. 02)',
  scenario_generator: 'Scenario Generator (Inc. 03)',
};

export const AEP_MSEL_STATUS_TRANSITIONS: Record<AepMselStatus, readonly AepMselStatus[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['draft', 'archived'],
  archived: [],
};

export function canTransitionMselStatus(from: AepMselStatus, to: AepMselStatus): boolean {
  return (AEP_MSEL_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isRestrictedMselConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepMselCapability =
  | 'aep.msel.read'
  | 'aep.msel.create'
  | 'aep.msel.update'
  | 'aep.msel.submit'
  | 'aep.msel.approve'
  | 'aep.msel.approve_executive'
  | 'aep.msel.archive'
  | 'aep.msel.restricted_read'
  | 'aep.msel.export';

interface AepMselCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_MSEL_RBAC_MATRIX: Record<AepMselCapability, AepMselCapabilityRule> = {
  'aep.msel.read': {
    basePermission: 'exercises.read',
    allowedRoles: [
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
    ],
    description: 'Baca daftar & detail MSEL sintetis non-terbatas.',
  },
  'aep.msel.create': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat draf MSEL baru (manual atau integrasi Scenario Builder / Generator).',
  },
  'aep.msel.update': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Perbarui draf MSEL atau buka ulang draf ditolak menjadi draf.',
  },
  'aep.msel.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan draf MSEL ke antrean tinjauan manusia.',
  },
  'aep.msel.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak MSEL pada antrean tinjauan (SoD wajib).',
  },
  'aep.msel.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan pimpinan untuk MSEL berklasifikasi kompleks/terbatas.',
  },
  'aep.msel.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan MSEL (immutable).',
  },
  'aep.msel.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca MSEL berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.msel.export': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'auditor',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) dari MSEL.',
  },
};

export function hasAepMselCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepMselCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_MSEL_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

// ============================================================================
// PURE MSEL GRAPH, TIMELINE, CONTINGENCY & CONSISTENCY VALIDATOR
// ============================================================================

export interface MselValidationIssue {
  readonly code: string;
  readonly eventId: string | null;
  readonly message: string;
}

export interface MselGraphValidationResult {
  readonly valid: boolean;
  readonly orderedEventIds: readonly string[];
  readonly errors: readonly MselValidationIssue[];
  readonly warnings: readonly MselValidationIssue[];
  readonly stats: {
    readonly totalEvents: number;
    readonly primaryCount: number;
    readonly contingencyCount: number;
    readonly decisionPointCount: number;
    readonly dependencyEdges: number;
  };
}

export function validateMselEventGraph(input: {
  readonly durationMinutes: number;
  readonly objectiveCodes: readonly string[];
  readonly evaluationCriteriaCodes: readonly string[];
  readonly events: readonly AepMselEvent[];
}): MselGraphValidationResult {
  const errors: MselValidationIssue[] = [];
  const warnings: MselValidationIssue[] = [];
  const events = input.events ?? [];
  const objectiveSet = new Set(input.objectiveCodes.map((c) => c.trim().toUpperCase()));
  const criteriaSet = new Set(input.evaluationCriteriaCodes.map((c) => c.trim().toUpperCase()));

  if (events.length === 0) {
    errors.push({
      code: 'MSEL_EMPTY_EVENTS',
      eventId: null,
      message: 'MSEL wajib memiliki minimal 1 event latihan.',
    });
  }

  const byId = new Map<string, AepMselEvent>();
  const seenSeq = new Set<number>();
  let primaryCount = 0;
  let contingencyCount = 0;
  let decisionPointCount = 0;
  let dependencyEdges = 0;

  for (const evt of events) {
    const id = evt.eventId.trim().toUpperCase();
    if (byId.has(id)) {
      errors.push({
        code: 'DUPLICATE_EVENT_ID',
        eventId: id,
        message: `Event ID "${id}" terduplikasi dalam MSEL.`,
      });
    } else {
      byId.set(id, evt);
    }

    if (seenSeq.has(evt.sequenceNo)) {
      errors.push({
        code: 'DUPLICATE_SEQUENCE_NO',
        eventId: id,
        message: `Nomor urut (${evt.sequenceNo}) pada event "${id}" terduplikasi.`,
      });
    } else {
      seenSeq.add(evt.sequenceNo);
    }

    if (evt.offsetMinutes < 0 || evt.offsetMinutes > input.durationMinutes) {
      errors.push({
        code: 'EVENT_OUTSIDE_DURATION',
        eventId: id,
        message: `Waktu event "${id}" (T+${evt.offsetMinutes}) di luar durasi latihan (0–${input.durationMinutes} menit).`,
      });
    }

    if (evt.expectedActions.length === 0 || evt.expectedActions.every((a) => !a.trim())) {
      errors.push({
        code: 'MISSING_EXPECTED_ACTION',
        eventId: id,
        message: `Event "${id}" wajib memiliki minimal 1 expected exercise action.`,
      });
    }

    if (evt.agencyCodes.length === 0) {
      errors.push({
        code: 'MISSING_AGENCY',
        eventId: id,
        message: `Event "${id}" wajib menunjuk minimal 1 instansi terkait.`,
      });
    }

    if (evt.participantRoleCodes.length === 0) {
      errors.push({
        code: 'MISSING_PARTICIPANT_ROLE',
        eventId: id,
        message: `Event "${id}" wajib menunjuk minimal 1 peran peserta.`,
      });
    }

    for (const objCode of evt.objectiveCodes) {
      if (!objectiveSet.has(objCode.trim().toUpperCase())) {
        errors.push({
          code: 'UNKNOWN_OBJECTIVE_REF',
          eventId: id,
          message: `Objective "${objCode}" pada event "${id}" tidak terdaftar pada daftar tujuan MSEL.`,
        });
      }
    }

    for (const critCode of evt.evaluationCriteriaCodes) {
      if (!criteriaSet.has(critCode.trim().toUpperCase())) {
        errors.push({
          code: 'UNKNOWN_CRITERIA_REF',
          eventId: id,
          message: `Kriteria evaluasi "${critCode}" pada event "${id}" tidak terdaftar pada daftar kriteria MSEL.`,
        });
      }
    }

    if (evt.eventKind === 'contingency_inject' || evt.isContingency) {
      contingencyCount++;
    } else if (evt.eventKind === 'decision_point') {
      decisionPointCount++;
    } else {
      primaryCount++;
    }

    if (evt.objectiveCodes.length === 0) {
      warnings.push({
        code: 'EVENT_WITHOUT_OBJECTIVE',
        eventId: id,
        message: `Event "${id}" belum ditautkan ke exercise objective.`,
      });
    }
  }

  // Dependency & contingency link checks
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const id of byId.keys()) {
    adjacency.set(id, []);
    inDegree.set(id, 0);
  }

  for (const evt of byId.values()) {
    const id = evt.eventId.trim().toUpperCase();
    const isCont = evt.eventKind === 'contingency_inject' || evt.isContingency;

    if (isCont) {
      const targetId = evt.contingencyForEventId?.trim().toUpperCase() || null;
      if (!targetId) {
        errors.push({
          code: 'CONTINGENCY_TARGET_REQUIRED',
          eventId: id,
          message: `Contingency inject "${id}" wajib merujuk event utama (contingencyForEventId).`,
        });
      } else if (targetId === id) {
        errors.push({
          code: 'CONTINGENCY_SELF_REF',
          eventId: id,
          message: `Contingency inject "${id}" tidak boleh merujuk dirinya sendiri.`,
        });
      } else if (!byId.has(targetId)) {
        errors.push({
          code: 'CONTINGENCY_TARGET_MISSING',
          eventId: id,
          message: `Event utama "${targetId}" yang dirujuk kontingensi "${id}" tidak ditemukan.`,
        });
      }
      if (!evt.contingencyActivationCondition || evt.contingencyActivationCondition.trim().length < 3) {
        errors.push({
          code: 'CONTINGENCY_CONDITION_REQUIRED',
          eventId: id,
          message: `Contingency inject "${id}" wajib mencantumkan kondisi aktivasi (minimal 3 karakter).`,
        });
      }
    }

    const seenDeps = new Set<string>();
    for (const rawDep of evt.dependsOnEventIds) {
      const depId = rawDep.trim().toUpperCase();
      if (!depId) continue;
      if (depId === id) {
        errors.push({
          code: 'SELF_DEPENDENCY',
          eventId: id,
          message: `Event "${id}" tidak boleh bergantung pada dirinya sendiri.`,
        });
        continue;
      }
      if (seenDeps.has(depId)) continue;
      seenDeps.add(depId);

      const depEvent = byId.get(depId);
      if (!depEvent) {
        errors.push({
          code: 'MISSING_DEPENDENCY',
          eventId: id,
          message: `Dependensi "${depId}" pada event "${id}" tidak ditemukan.`,
        });
        continue;
      }

      if (depEvent.offsetMinutes > evt.offsetMinutes) {
        errors.push({
          code: 'TIMELINE_CAUSALITY_CONFLICT',
          eventId: id,
          message: `Event "${id}" (T+${evt.offsetMinutes}) tidak boleh mendahului dependensinya "${depId}" (T+${depEvent.offsetMinutes}).`,
        });
      }

      adjacency.get(depId)!.push(id);
      inDegree.set(id, (inDegree.get(id) ?? 0) + 1);
      dependencyEdges++;
    }

    if (evt.triggerType === 'event_dependent' && evt.dependsOnEventIds.length === 0) {
      errors.push({
        code: 'EVENT_TRIGGER_MISSING_DEP',
        eventId: id,
        message: `Event "${id}" bertipe trigger event_dependent wajib memiliki minimal 1 dependensi.`,
      });
    }
  }

  // Kahn's topological sort for cycle detection & deterministic execution ordering
  const ready = [...inDegree.entries()]
    .filter(([, deg]) => deg === 0)
    .map(([id]) => id)
    .sort((a, b) => {
      const ea = byId.get(a)!;
      const eb = byId.get(b)!;
      return ea.offsetMinutes - eb.offsetMinutes || ea.sequenceNo - eb.sequenceNo;
    });

  const orderedEventIds: string[] = [];
  while (ready.length > 0) {
    const current = ready.shift()!;
    orderedEventIds.push(current);
    for (const nextId of adjacency.get(current) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        ready.push(nextId);
        ready.sort((a, b) => {
          const ea = byId.get(a)!;
          const eb = byId.get(b)!;
          return ea.offsetMinutes - eb.offsetMinutes || ea.sequenceNo - eb.sequenceNo;
        });
      }
    }
  }

  if (orderedEventIds.length < byId.size) {
    const cycleNodes = [...byId.keys()].filter((id) => !orderedEventIds.includes(id));
    errors.push({
      code: 'DEPENDENCY_CYCLE',
      eventId: cycleNodes[0] ?? null,
      message: `Terdeteksi siklus dependensi antar event: ${cycleNodes.join(', ')}.`,
    });
  }

  if (contingencyCount === 0 && events.length >= 2) {
    warnings.push({
      code: 'NO_CONTINGENCY_INJECT',
      eventId: null,
      message: 'Belum ada contingency inject cadangan untuk menguji adaptasi peserta.',
    });
  }

  return {
    valid: errors.length === 0,
    orderedEventIds,
    errors,
    warnings,
    stats: {
      totalEvents: events.length,
      primaryCount,
      contingencyCount,
      decisionPointCount,
      dependencyEdges,
    },
  };
}

// ============================================================================
// PURE CONVERSION HELPERS (Scenario Builder & Scenario Generator -> MSEL)
// ============================================================================

function formatOffsetLabel(offsetMinutes: number): string {
  const padded = String(Math.max(0, Math.round(offsetMinutes))).padStart(2, '0');
  return `T+${padded}`;
}

function makeEventId(index: number): string {
  return `EVT-${String(index).padStart(3, '0')}`;
}

function buildBaselineContingencyEvent(params: {
  readonly eventIndex: number;
  readonly targetEventId: string;
  readonly targetOffset: number;
  readonly durationMinutes: number;
  readonly agencyCodes: readonly string[];
  readonly objectiveCodes: readonly string[];
  readonly criteriaCodes: readonly string[];
}): AepMselEvent {
  const offset = Math.min(params.durationMinutes, params.targetOffset + 5);
  return {
    eventId: makeEventId(params.eventIndex),
    sequenceNo: params.eventIndex,
    offsetMinutes: offset,
    simulatedTimeLabel: formatOffsetLabel(offset),
    phase: 'koordinasi',
    eventKind: 'contingency_inject',
    isContingency: true,
    contingencyForEventId: params.targetEventId,
    contingencyActivationCondition:
      'Aktifkan jika peserta menunda konfirmasi koordinasi lintas instansi atau membutuhkan uji beban alternatif.',
    triggerType: 'condition_based',
    triggerCondition: 'Dipicu pengendali bila kriteria komunikasi awal belum terpenuhi (simulasi).',
    channel: 'radio_simulasi',
    controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
    participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
    agencyCodes: params.agencyCodes.length > 0 ? [...params.agencyCodes] : ['SYNTH-AG-ARFF'],
    injectMessage:
      '[CONTINGENCY SYNTHETIC] Gangguan kanal komunikasi simulasi primer — alihkan koordinasi ke kanal cadangan latihan.',
    expectedActions: [
      'Peserta mengidentifikasi gangguan kanal komunikasi simulasi.',
      'Peserta berpindah ke kanal komunikasi cadangan yang terpisah dari frekuensi operasional.',
    ],
    objectiveCodes: params.objectiveCodes.slice(0, 1),
    evaluationCriteriaCodes: params.criteriaCodes.slice(0, 1),
    dependsOnEventIds: [params.targetEventId],
    sourceNote: 'Placeholder kontingensi sintetis (bukan SOP/prosedur darurat resmi CGK).',
    isSyntheticPlaceholder: true,
  };
}

export function buildMselPayloadFromScenario(
  scenario: AepScenarioVersionRecord,
  mselCodeOverride?: string
): AepMselPayload {
  const agencyCodes = scenario.agencyAssignments.map((a) => a.agencyCode);
  const participantRoles = scenario.personnelRequirements
    .map((r) => r.exerciseRoleCode)
    .filter((code) => code !== 'SYNTH-ROLE-CONTROLLER');
  const effectiveParticipants = participantRoles.length > 0 ? participantRoles : ['SYNTH-ROLE-PLAYER'];

  const events: AepMselEvent[] = scenario.chronology.map((step, idx) => {
    const num = idx + 1;
    const prevId = idx > 0 ? makeEventId(idx) : null;
    const eventKind: AepMselEventKind =
      idx === scenario.chronology.length - 1
        ? 'recovery_termination'
        : step.phase === 'koordinasi'
          ? 'decision_point'
          : step.phase === 'stabilisasi'
            ? 'escalation'
            : 'primary_inject';

    return {
      eventId: makeEventId(num),
      sequenceNo: num,
      offsetMinutes: Math.min(scenario.durationMinutes, step.offsetMinutes),
      simulatedTimeLabel: formatOffsetLabel(Math.min(scenario.durationMinutes, step.offsetMinutes)),
      phase: step.phase,
      eventKind,
      isContingency: false,
      contingencyForEventId: null,
      contingencyActivationCondition: null,
      triggerType: idx === 0 ? 'time_based' : 'event_dependent',
      triggerCondition:
        idx === 0
          ? `Mulai simulasi pada ${formatOffsetLabel(step.offsetMinutes)} oleh Pengendali Latihan.`
          : `Setelah ${prevId} dikonfirmasi oleh peserta/pengendali.`,
      channel: idx === 0 ? 'telepon_simulasi' : 'radio_simulasi',
      controllerRoleCode: step.responsibleRoleCode || 'SYNTH-ROLE-CONTROLLER',
      participantRoleCodes: [...effectiveParticipants],
      agencyCodes: agencyCodes.length > 0 ? [...agencyCodes] : ['SYNTH-AG-ARFF'],
      injectMessage: `[SYNTHETIC] ${step.title}: ${step.description}`,
      expectedActions: [step.expectedCoordinationNote || 'Konfirmasi tindakan koordinasi simulasi.'],
      objectiveCodes: [...scenario.objectiveCodes],
      evaluationCriteriaCodes: [...scenario.evaluationCriteriaCodes],
      dependsOnEventIds: prevId ? [prevId] : [],
      sourceNote: `Diturunkan dari Scenario Builder ${scenario.scenarioCode} v${scenario.versionNumber} (SYNTHETIC).`,
      isSyntheticPlaceholder: true,
    };
  });

  if (events.length >= 2) {
    const pivot = events[Math.min(1, events.length - 1)];
    events.push(
      buildBaselineContingencyEvent({
        eventIndex: events.length + 1,
        targetEventId: pivot.eventId,
        targetOffset: pivot.offsetMinutes,
        durationMinutes: scenario.durationMinutes,
        agencyCodes,
        objectiveCodes: scenario.objectiveCodes,
        criteriaCodes: scenario.evaluationCriteriaCodes,
      })
    );
  }

  return {
    mselCode: (mselCodeOverride || `MSEL-${scenario.scenarioCode}`).toUpperCase().slice(0, 64),
    title: `[SYNTHETIC] MSEL — ${scenario.title}`.slice(0, 140),
    summary:
      `Daftar kejadian terstruktur (MSEL) yang diturunkan dari skenario "${scenario.scenarioCode}" v${scenario.versionNumber}. ` +
      'Hanya untuk simulasi/latihan, bukan instruksi operasional darurat.',
    sourceType: 'scenario_builder',
    sourceScenarioId: scenario.scenarioId,
    sourceGenerationId: null,
    scenarioCode: scenario.scenarioCode,
    exerciseTypeCode: scenario.exerciseTypeCode,
    classificationCode: scenario.classificationCode,
    durationMinutes: scenario.durationMinutes,
    objectiveCodes: [...scenario.objectiveCodes],
    evaluationCriteriaCodes: [...scenario.evaluationCriteriaCodes],
    events,
    safetyBoundariesNote: AEP_MSEL_TRAINING_DISCLAIMER,
  };
}

export function buildMselPayloadFromGeneratedDraft(
  draft: AepGeneratedDraftRecord,
  mselCodeOverride?: string
): AepMselPayload {
  const p = draft.proposedScenarioPayload;
  const objCodes = draft.proposedObjectives.map((o) => o.objectiveCode);
  const critCodes = draft.proposedEvaluationCriteria.map((c) => c.criteriaCode);
  const agencyCodes = draft.requestSnapshot.agencyCodes;

  const events: AepMselEvent[] = draft.proposedInjects.map((inj, idx) => {
    const num = idx + 1;
    const prevId = idx > 0 ? makeEventId(idx) : null;
    const eventKind: AepMselEventKind =
      idx === draft.proposedInjects.length - 1
        ? 'recovery_termination'
        : inj.phase === 'koordinasi'
          ? 'decision_point'
          : 'primary_inject';

    return {
      eventId: makeEventId(num),
      sequenceNo: num,
      offsetMinutes: Math.min(p.durationMinutes, inj.offsetMinutes),
      simulatedTimeLabel: formatOffsetLabel(Math.min(p.durationMinutes, inj.offsetMinutes)),
      phase: inj.phase,
      eventKind,
      isContingency: false,
      contingencyForEventId: null,
      contingencyActivationCondition: null,
      triggerType: idx === 0 ? 'time_based' : 'event_dependent',
      triggerCondition:
        idx === 0
          ? `Aktivasi awal pada ${formatOffsetLabel(inj.offsetMinutes)} oleh Pengendali Latihan.`
          : `Lanjutan setelah ${prevId} diselesaikan.`,
      channel: inj.channel,
      controllerRoleCode: inj.fromRoleCode || 'SYNTH-ROLE-CONTROLLER',
      participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
      agencyCodes: inj.toAgencyCodes.length > 0 ? [...inj.toAgencyCodes] : [...agencyCodes],
      injectMessage: `[DRAFT AI SYNTHETIC] ${inj.eventSummary}`,
      expectedActions: [inj.expectedAction],
      objectiveCodes: [...objCodes],
      evaluationCriteriaCodes: [...critCodes],
      dependsOnEventIds: prevId ? [prevId] : [],
      sourceNote: `${inj.sourceCitationNote} (GenID: ${draft.generationId})`,
      isSyntheticPlaceholder: true,
    };
  });

  if (events.length >= 2) {
    const pivot = events[Math.min(1, events.length - 1)];
    events.push(
      buildBaselineContingencyEvent({
        eventIndex: events.length + 1,
        targetEventId: pivot.eventId,
        targetOffset: pivot.offsetMinutes,
        durationMinutes: p.durationMinutes,
        agencyCodes,
        objectiveCodes: objCodes,
        criteriaCodes: critCodes,
      })
    );
  }

  return {
    mselCode: (mselCodeOverride || `MSEL-GEN-${draft.scenarioCode}`).toUpperCase().slice(0, 64),
    title: `[DRAFT SYNTHETIC] MSEL — ${p.title}`.slice(0, 140),
    summary:
      `Draf MSEL sintetis yang diturunkan dari Scenario Generator (${draft.generationId}). ` +
      'Wajib ditinjau dan disetujui manusia (SoD); bukan instruksi operasional darurat.',
    sourceType: 'scenario_generator',
    sourceScenarioId: draft.promotedScenarioId,
    sourceGenerationId: draft.generationId,
    scenarioCode: draft.scenarioCode,
    exerciseTypeCode: p.exerciseTypeCode,
    classificationCode: p.classificationCode,
    durationMinutes: p.durationMinutes,
    objectiveCodes: objCodes,
    evaluationCriteriaCodes: critCodes,
    events,
    safetyBoundariesNote: AEP_MSEL_TRAINING_DISCLAIMER,
  };
}

export function buildSyntheticSeedMselPayload(): AepMselPayload {
  return {
    mselCode: 'MSEL-SYNTH-TTX-01',
    title: '[SYNTHETIC] MSEL Tabletop Koordinasi Awal',
    summary:
      'Contoh MSEL sintetis untuk pratinjau interaktif non-produksi. ' +
      'Seluruh waktu, peran, dan pesan merupakan placeholder latihan, bukan data resmi CGK.',
    sourceType: 'manual',
    sourceScenarioId: null,
    sourceGenerationId: null,
    scenarioCode: 'SCN-SYNTH-TTX-01',
    exerciseTypeCode: 'EXTYPE-TABLETOP',
    classificationCode: 'SYNTH-CLS-STD-TTX',
    durationMinutes: 60,
    objectiveCodes: ['SYNTH-OBJ-NOTIF', 'SYNTH-OBJ-RFF-COORD'],
    evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF', 'SYNTH-CRIT-RFF-TIME'],
    events: [
      {
        eventId: 'EVT-001',
        sequenceNo: 1,
        offsetMinutes: 0,
        simulatedTimeLabel: 'T+00',
        phase: 'notifikasi',
        eventKind: 'primary_inject',
        isContingency: false,
        contingencyForEventId: null,
        contingencyActivationCondition: null,
        triggerType: 'time_based',
        triggerCondition: 'Pembukaan simulasi oleh Pengendali Latihan pada T+00.',
        channel: 'telepon_simulasi',
        controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
        participantRoleCodes: ['SYNTH-ROLE-PLAYER'],
        agencyCodes: ['SYNTH-AG-ATS', 'SYNTH-AG-ARFF'],
        injectMessage:
          '[SYNTHETIC] Laporan simulasi kondisi abnormal indikatif diterima pada saluran latihan terpisah.',
        expectedActions: [
          'Peserta mencatat waktu terima notifikasi simulasi.',
          'Peserta mengonfirmasi bahwa komunikasi menggunakan kanal latihan.',
        ],
        objectiveCodes: ['SYNTH-OBJ-NOTIF'],
        evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF'],
        dependsOnEventIds: [],
        sourceNote: 'Placeholder sintetis (PENDING_INTERNAL_CGK_SOURCE).',
        isSyntheticPlaceholder: true,
      },
      {
        eventId: 'EVT-002',
        sequenceNo: 2,
        offsetMinutes: 10,
        simulatedTimeLabel: 'T+10',
        phase: 'koordinasi',
        eventKind: 'decision_point',
        isContingency: false,
        contingencyForEventId: null,
        contingencyActivationCondition: null,
        triggerType: 'event_dependent',
        triggerCondition: 'Setelah EVT-001 dikonfirmasi dan log awal tercatat.',
        channel: 'verbal_ttx',
        controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
        participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
        agencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
        injectMessage:
          '[SYNTHETIC] Pengendali meminta peserta menentukan prioritas koordinasi lintas fungsi pada meja diskusi.',
        expectedActions: [
          'Peserta memaparkan pembagian peran koordinasi simulasi.',
          'Evaluator mencatat kejelasan informasi yang diteruskan.',
        ],
        objectiveCodes: ['SYNTH-OBJ-RFF-COORD'],
        evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF', 'SYNTH-CRIT-RFF-TIME'],
        dependsOnEventIds: ['EVT-001'],
        sourceNote: 'Placeholder sintetis (bukan standar respons resmi CGK).',
        isSyntheticPlaceholder: true,
      },
      {
        eventId: 'EVT-003',
        sequenceNo: 3,
        offsetMinutes: 18,
        simulatedTimeLabel: 'T+18',
        phase: 'koordinasi',
        eventKind: 'contingency_inject',
        isContingency: true,
        contingencyForEventId: 'EVT-002',
        contingencyActivationCondition:
          'Aktifkan jika peserta selesai lebih cepat atau koordinasi awal belum menyentuh kanal cadangan.',
        triggerType: 'condition_based',
        triggerCondition: 'Pengendali menilai perlunya uji kontingensi komunikasi cadangan.',
        channel: 'radio_simulasi',
        controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
        participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
        agencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
        injectMessage:
          '[CONTINGENCY SYNTHETIC] Simulasi gangguan kanal koordinasi utama — uji prosedur peralihan ke kanal cadangan latihan.',
        expectedActions: [
          'Peserta menyatakan gangguan kanal simulasi.',
          'Peserta mengaktifkan pencatatan melalui kanal cadangan tertulis.',
        ],
        objectiveCodes: ['SYNTH-OBJ-RFF-COORD'],
        evaluationCriteriaCodes: ['SYNTH-CRIT-RFF-TIME'],
        dependsOnEventIds: ['EVT-002'],
        sourceNote: 'Contingency placeholder sintetis.',
        isSyntheticPlaceholder: true,
      },
      {
        eventId: 'EVT-004',
        sequenceNo: 4,
        offsetMinutes: 55,
        simulatedTimeLabel: 'T+55',
        phase: 'evaluasi_penutupan',
        eventKind: 'recovery_termination',
        isContingency: false,
        contingencyForEventId: null,
        contingencyActivationCondition: null,
        triggerType: 'time_based',
        triggerCondition: 'Penutupan latihan simulasi setelah diskusi AAR awal.',
        channel: 'verbal_ttx',
        controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
        participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
        agencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
        injectMessage:
          '[SYNTHETIC] Pengendali mengumumkan simulasi berakhir dan meminta pengumpulan catatan evaluasi.',
        expectedActions: [
          'Seluruh peserta mengonfirmasi akhir simulasi.',
          'Evaluator merekap catatan untuk proses evaluasi terpisah.',
        ],
        objectiveCodes: ['SYNTH-OBJ-NOTIF', 'SYNTH-OBJ-RFF-COORD'],
        evaluationCriteriaCodes: ['SYNTH-CRIT-RFF-TIME'],
        dependsOnEventIds: ['EVT-002'],
        sourceNote: 'Placeholder penutupan simulasi.',
        isSyntheticPlaceholder: true,
      },
    ],
    safetyBoundariesNote: AEP_MSEL_TRAINING_DISCLAIMER,
  };
}
