/**
 * ARFF CORE — CR-AEP-001 Increment 05
 * Tabletop Exercise Simulation Contracts, Session State Machine,
 * Clock Calculation, Replay Builder, & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · Zero Live Dispatch/Comms · USD 0.
 * Does NOT fabricate response standards or automatic grading scores.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–04 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';
import type { AepInjectChannel } from './aepScenarioGenerator.ts';
import type { AepMselEventKind, AepMselTriggerType } from './aepMsel.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_TTX_SCHEMA_VERSION = 'cr-aep-ttx-sim-v1.0';

export const AEP_TTX_SIM_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · SIMULASI MEJA DISKUSI (BUKAN OPERASIONAL / DISPATCH NYATA)';

export const AEP_TTX_NO_AUTO_SCORE_NOTICE =
  'Tidak ada penilaian otomatis tanpa dasar regulasi/SOP terverifikasi; catatan observer bersifat deskriptif untuk evaluasi manusia.';

export type AepTtxSessionStatus =
  | 'draft'
  | 'scheduled'
  | 'running'
  | 'paused'
  | 'completed'
  | 'stopped'
  | 'cancelled'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepTtxClockStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'completed';

export type AepTtxSpeedMultiplier = 1 | 2 | 5;

export type AepTtxDeliveryMode = 'manual' | 'scheduled';

export type AepTtxCoordinationStatus =
  | 'sent'
  | 'acknowledged'
  | 'pending_clarification'
  | 'escalated';

export type AepTtxObservationCategory =
  | 'communication'
  | 'coordination'
  | 'decision_making'
  | 'contingency_response'
  | 'safety_boundary'
  | 'general';

export type AepTtxReplayEntryType =
  | 'state_change'
  | 'clock'
  | 'inject'
  | 'response'
  | 'coordination'
  | 'observer_note'
  | 'review';

export interface AepTtxClockState {
  readonly status: AepTtxClockStatus;
  readonly startedAt: string | null;
  readonly pausedAt: string | null;
  readonly stoppedAt: string | null;
  readonly accumulatedElapsedSeconds: number;
  readonly lastResumedAtMs: number | null;
  readonly speedMultiplier: AepTtxSpeedMultiplier;
}

export interface AepTtxQueuedInject {
  readonly eventId: string;
  readonly sequenceNo: number;
  readonly offsetMinutes: number;
  readonly simulatedTimeLabel: string;
  readonly eventKind: AepMselEventKind;
  readonly isContingency: boolean;
  readonly triggerType: AepMselTriggerType;
  readonly triggerCondition: string;
  readonly channel: AepInjectChannel;
  readonly controllerRoleCode: string;
  readonly agencyCodes: readonly string[];
  readonly injectMessage: string;
  readonly expectedActions: readonly string[];
  readonly objectiveCodes: readonly string[];
  readonly evaluationCriteriaCodes: readonly string[];
  readonly dependsOnEventIds: readonly string[];
}

export interface AepTtxInjectDelivery {
  readonly deliveryId: string;
  readonly eventId: string;
  readonly offsetMinutes: number;
  readonly deliveryMode: AepTtxDeliveryMode;
  readonly status: 'delivered' | 'skipped';
  readonly skipReason: string;
  readonly channel: AepInjectChannel;
  readonly injectMessage: string;
  readonly isContingency: boolean;
  readonly deliveredByUid: string;
  readonly deliveredByName: string;
  readonly simElapsedSeconds: number;
  readonly deliveredAt: string;
}

export interface AepTtxParticipantResponse {
  readonly responseId: string;
  readonly deliveryId: string;
  readonly eventId: string;
  readonly actorUid: string;
  readonly actorName: string;
  readonly agencyCode: string;
  readonly roleCode: string;
  readonly decisionSummary: string;
  readonly actionTaken: string;
  readonly rationale: string;
  readonly simElapsedSeconds: number;
  readonly recordedAt: string;
}

export interface AepTtxAgencyCoordination {
  readonly coordId: string;
  readonly eventId: string;
  readonly fromAgencyCode: string;
  readonly toAgencyCode: string;
  readonly channel: AepInjectChannel;
  readonly messageSummary: string;
  readonly coordinationStatus: AepTtxCoordinationStatus;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly acknowledgedByUid: string | null;
  readonly acknowledgedByName: string | null;
  readonly acknowledgedAt: string | null;
  readonly simElapsedSeconds: number;
  readonly recordedAt: string;
  readonly isSimulatedChannel: true;
}

export interface AepTtxObserverNote {
  readonly noteId: string;
  readonly eventId: string | null;
  readonly observerUid: string;
  readonly observerName: string;
  readonly category: AepTtxObservationCategory;
  readonly observationText: string;
  readonly objectiveCode: string | null;
  readonly criteriaCode: string | null;
  readonly evidenceRefLabel: string | null;
  readonly simElapsedSeconds: number;
  readonly recordedAt: string;
  readonly isDescriptiveOnly: true;
}

export interface AepTtxReplayEntry {
  readonly seq: number;
  readonly entryType: AepTtxReplayEntryType;
  readonly simElapsedSeconds: number;
  readonly at: string;
  readonly actorName: string;
  readonly summary: string;
  readonly refId: string;
}

export interface AepTtxSessionRecord {
  readonly sessionId: string;
  readonly sessionCode: string;
  readonly schemaVersion: typeof AEP_TTX_SCHEMA_VERSION;
  readonly title: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly liveDispatchConnected: false;
  readonly externalCommsConnected: false;
  readonly autoScoringEnabled: false;
  readonly syntheticBanner: string;
  readonly simulationDisclaimer: string;
  readonly noAutoScoreNotice: string;
  readonly sourceScenarioId: string | null;
  readonly sourceScenarioCode: string | null;
  readonly sourceMselId: string;
  readonly sourceMselCode: string;
  readonly sourceMselVersion: number;
  readonly durationMinutes: number;
  readonly status: AepTtxSessionStatus;
  readonly clock: AepTtxClockState;
  readonly scheduledInjectQueue: readonly AepTtxQueuedInject[];
  readonly deliveries: readonly AepTtxInjectDelivery[];
  readonly responses: readonly AepTtxParticipantResponse[];
  readonly coordinations: readonly AepTtxAgencyCoordination[];
  readonly observerNotes: readonly AepTtxObserverNote[];
  readonly replayTimeline: readonly AepTtxReplayEntry[];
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
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const AEP_TTX_STATUS_LABELS: Record<AepTtxSessionStatus, string> = {
  draft: 'Draf Sesi',
  scheduled: 'Terjadwal',
  running: 'Sedang Berjalan (Simulasi)',
  paused: 'Dijeda',
  completed: 'Selesai (Menunggu Pengajuan)',
  stopped: 'Dihentikan Lebih Awal',
  cancelled: 'Dibatalkan',
  in_review: 'Dalam Tinjauan Manusia',
  approved: 'Disetujui (Terkunci)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan',
};

export const AEP_TTX_COORD_STATUS_LABELS: Record<AepTtxCoordinationStatus, string> = {
  sent: 'Terkirim (Simulasi)',
  acknowledged: 'Dikonfirmasi (Simulasi)',
  pending_clarification: 'Perlu Klarifikasi',
  escalated: 'Dieskalasi (Simulasi)',
};

export const AEP_TTX_OBS_CATEGORY_LABELS: Record<AepTtxObservationCategory, string> = {
  communication: 'Komunikasi Simulasi',
  coordination: 'Koordinasi Antarinstansi',
  decision_making: 'Pengambilan Keputusan',
  contingency_response: 'Respons Kontingensi',
  safety_boundary: 'Batas Keselamatan Latihan',
  general: 'Catatan Umum',
};

export const AEP_TTX_STATUS_TRANSITIONS: Record<
  AepTtxSessionStatus,
  readonly AepTtxSessionStatus[]
> = {
  draft: ['scheduled', 'archived'],
  scheduled: ['running', 'cancelled', 'archived'],
  running: ['paused', 'completed', 'stopped'],
  paused: ['running', 'completed', 'stopped'],
  completed: ['in_review', 'archived'],
  stopped: ['archived'],
  cancelled: ['archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['in_review', 'archived'],
  archived: [],
};

export function canTransitionTtxStatus(
  from: AepTtxSessionStatus,
  to: AepTtxSessionStatus
): boolean {
  return (AEP_TTX_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isRestrictedTtxConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// SIMULATION CLOCK HELPERS (pure, deterministic)
// ============================================================================

export function createIdleClock(speedMultiplier: AepTtxSpeedMultiplier = 1): AepTtxClockState {
  return {
    status: 'idle',
    startedAt: null,
    pausedAt: null,
    stoppedAt: null,
    accumulatedElapsedSeconds: 0,
    lastResumedAtMs: null,
    speedMultiplier,
  };
}

export function computeElapsedSimSeconds(
  clock: AepTtxClockState,
  nowMs: number = Date.now()
): number {
  if (clock.status !== 'running' || clock.lastResumedAtMs === null) {
    return Math.max(0, Math.floor(clock.accumulatedElapsedSeconds));
  }
  const deltaSec = Math.max(0, (nowMs - clock.lastResumedAtMs) / 1000) * clock.speedMultiplier;
  return Math.floor(clock.accumulatedElapsedSeconds + deltaSec);
}

export function formatSimClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDueScheduledInjects(
  session: Pick<AepTtxSessionRecord, 'scheduledInjectQueue' | 'deliveries' | 'clock'>,
  nowMs: number = Date.now()
): AepTtxQueuedInject[] {
  if (session.clock.status !== 'running') return [];
  const elapsed = computeElapsedSimSeconds(session.clock, nowMs);
  const handled = new Set(session.deliveries.map((d) => d.eventId));
  return session.scheduledInjectQueue
    .filter((q) => !q.isContingency && q.triggerType === 'time_based')
    .filter((q) => !handled.has(q.eventId) && q.offsetMinutes * 60 <= elapsed)
    .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.sequenceNo - b.sequenceNo);
}

export function buildReplayEntries(
  session: Pick<AepTtxSessionRecord, 'replayTimeline'>,
  upToSimSeconds?: number
): AepTtxReplayEntry[] {
  const sorted = [...session.replayTimeline].sort((a, b) => a.seq - b.seq);
  if (upToSimSeconds === undefined) return sorted;
  return sorted.filter((entry) => entry.simElapsedSeconds <= upToSimSeconds);
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepTtxCapability =
  | 'aep.ttx.read'
  | 'aep.ttx.create'
  | 'aep.ttx.control'
  | 'aep.ttx.respond'
  | 'aep.ttx.observe'
  | 'aep.ttx.submit'
  | 'aep.ttx.approve'
  | 'aep.ttx.approve_executive'
  | 'aep.ttx.archive'
  | 'aep.ttx.restricted_read'
  | 'aep.ttx.export';

interface AepTtxCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_TTX_RBAC_MATRIX: Record<AepTtxCapability, AepTtxCapabilityRule> = {
  'aep.ttx.read': {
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
    description: 'Baca daftar, status, dan replay sesi simulasi non-terbatas.',
  },
  'aep.ttx.create': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat sesi tabletop simulation dari approved MSEL.',
  },
  'aep.ttx.control': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'exercise_controller',
    ],
    description: 'Kontrol clock (start/pause/resume/stop/complete) dan pengiriman inject simulasi.',
  },
  'aep.ttx.respond': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'operational_officer',
    ],
    description: 'Catat respons peserta, keputusan simulasi, dan koordinasi antarinstansi simulasi.',
  },
  'aep.ttx.observe': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
      'auditor',
    ],
    description: 'Catat observasi deskriptif dan referensi bukti latihan (tanpa skor otomatis).',
  },
  'aep.ttx.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan sesi selesai ke antrean tinjauan manusia.',
  },
  'aep.ttx.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak sesi simulasi selesai (SoD wajib).',
  },
  'aep.ttx.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan pimpinan untuk sesi berklasifikasi terbatas.',
  },
  'aep.ttx.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan sesi simulasi (immutable).',
  },
  'aep.ttx.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca sesi simulasi berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.ttx.export': {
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
    description: 'Ekspor CSV aman (formula-injection neutralized) dari replay sesi.',
  },
};

export function hasAepTtxCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepTtxCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_TTX_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
