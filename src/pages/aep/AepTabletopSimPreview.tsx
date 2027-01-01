import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Clock,
  Download,
  History,
  Lock,
  MessageSquare,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  SkipForward,
  X,
} from 'lucide-react';
import {
  AEP_INJECT_CHANNEL_LABELS,
  type AepInjectChannel,
} from '../../../shared/aepScenarioGenerator.ts';
import { buildSyntheticSeedMselPayload } from '../../../shared/aepMsel.ts';
import {
  AEP_SYNTHETIC_BANNER,
  AEP_TTX_COORD_STATUS_LABELS,
  AEP_TTX_NO_AUTO_SCORE_NOTICE,
  AEP_TTX_OBS_CATEGORY_LABELS,
  AEP_TTX_SCHEMA_VERSION,
  AEP_TTX_SIM_DISCLAIMER,
  AEP_TTX_STATUS_LABELS,
  buildReplayEntries,
  canTransitionTtxStatus,
  computeElapsedSimSeconds,
  createIdleClock,
  formatSimClock,
  getDueScheduledInjects,
  hasAepTtxCapability,
  isRestrictedTtxConfidentiality,
  type AepTtxAgencyCoordination,
  type AepTtxInjectDelivery,
  type AepTtxObservationCategory,
  type AepTtxObserverNote,
  type AepTtxParticipantResponse,
  type AepTtxQueuedInject,
  type AepTtxSessionRecord,
  type AepTtxSpeedMultiplier,
} from '../../../shared/aepTabletopSim.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

interface SimulatedActor {
  readonly uid: string;
  readonly displayName: string;
  readonly role: RoleCode;
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'sim_ctrl_01', displayName: 'Pengendali Latihan (Simulasi)', role: 'exercise_controller' },
  { uid: 'sim_ops_01', displayName: 'Petugas Operasional (Peserta)', role: 'operational_officer' },
  { uid: 'sim_eval_01', displayName: 'Evaluator (Observer)', role: 'evaluator' },
  { uid: 'sim_safety_01', displayName: 'Safety & Risk Officer', role: 'safety_risk_officer' },
  { uid: 'sim_head_01', displayName: 'Kepala Departemen', role: 'department_head' },
  { uid: 'sim_auditor_01', displayName: 'Auditor (Read/Observe)', role: 'auditor' },
];

type PreviewTab = 'control' | 'responses' | 'observer' | 'replay' | 'governance';

interface PreviewAuditEntry {
  readonly id: string;
  readonly at: string;
  readonly actor: string;
  readonly role: string;
  readonly action: string;
  readonly result: 'SUCCESS' | 'DENIED';
  readonly detail: string;
}

const AGENCIES = ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS', 'SYNTH-AG-MEDICAL', 'SYNTH-AG-OPS'] as const;
const CHANNELS: readonly AepInjectChannel[] = [
  'radio_simulasi',
  'telepon_simulasi',
  'verbal_ttx',
  'tertulis_simulasi',
];

function shortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildInitialSessions(): AepTtxSessionRecord[] {
  const seedMsel = buildSyntheticSeedMselPayload();
  const queue: AepTtxQueuedInject[] = [...seedMsel.events]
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

  const now = nowIso();
  const activeSession: AepTtxSessionRecord = {
    sessionId: 'aep_ttx_seed_01',
    sessionCode: 'TTX-SYNTH-2026-01',
    schemaVersion: AEP_TTX_SCHEMA_VERSION,
    title: 'Simulasi Meja Diskusi Koordinasi Darurat Sintetis',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    liveDispatchConnected: false,
    externalCommsConnected: false,
    autoScoringEnabled: false,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    simulationDisclaimer: AEP_TTX_SIM_DISCLAIMER,
    noAutoScoreNotice: AEP_TTX_NO_AUTO_SCORE_NOTICE,
    sourceScenarioId: 'aep_scn_seed_01',
    sourceScenarioCode: seedMsel.scenarioCode,
    sourceMselId: 'aep_msel_seed_01',
    sourceMselCode: seedMsel.mselCode,
    sourceMselVersion: 1,
    durationMinutes: seedMsel.durationMinutes,
    status: 'scheduled',
    clock: createIdleClock(1),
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
        actorName: 'Pengendali Latihan (Simulasi)',
        summary: `Sesi dibuat dari approved MSEL ${seedMsel.mselCode} v1 (${queue.length} event sintetis).`,
        refId: 'aep_ttx_seed_01',
      },
      {
        seq: 2,
        entryType: 'state_change',
        simElapsedSeconds: 0,
        at: now,
        actorName: 'Pengendali Latihan (Simulasi)',
        summary: 'Sesi dijadwalkan untuk simulasi meja diskusi sintetis.',
        refId: 'aep_ttx_seed_01',
      },
    ],
    snapshotSha256: 'preview-synthetic-active-digest',
    createdByUid: 'sim_ctrl_01',
    createdByName: 'Pengendali Latihan (Simulasi)',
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

  const archivedHistory: AepTtxSessionRecord = {
    sessionId: 'aep_ttx_hist_00',
    sessionCode: 'TTX-SYNTH-2025-09',
    schemaVersion: AEP_TTX_SCHEMA_VERSION,
    title: 'Riwayat Sesi Latihan Komunikasi Sintetis (Arsip)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    liveDispatchConnected: false,
    externalCommsConnected: false,
    autoScoringEnabled: false,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    simulationDisclaimer: AEP_TTX_SIM_DISCLAIMER,
    noAutoScoreNotice: AEP_TTX_NO_AUTO_SCORE_NOTICE,
    sourceScenarioId: 'aep_scn_seed_00',
    sourceScenarioCode: 'SCN-SYNTH-HIST-00',
    sourceMselId: 'aep_msel_seed_00',
    sourceMselCode: 'MSEL-SYNTH-HIST-00',
    sourceMselVersion: 2,
    durationMinutes: 60,
    status: 'archived',
    clock: {
      status: 'completed',
      startedAt: '2026-11-10T02:00:00.000Z',
      pausedAt: null,
      stoppedAt: '2026-11-10T02:45:00.000Z',
      accumulatedElapsedSeconds: 2700,
      lastResumedAtMs: null,
      speedMultiplier: 1,
    },
    scheduledInjectQueue: queue.slice(0, 2),
    deliveries: [
      {
        deliveryId: 'ttx_del_hist_01',
        eventId: queue[0]?.eventId ?? 'EVT-01',
        offsetMinutes: 0,
        deliveryMode: 'scheduled',
        status: 'delivered',
        skipReason: '',
        channel: 'radio_simulasi',
        injectMessage: queue[0]?.injectMessage ?? 'Notifikasi awal simulasi sintetis.',
        isContingency: false,
        deliveredByUid: 'sim_ctrl_01',
        deliveredByName: 'Pengendali Latihan (Simulasi)',
        simElapsedSeconds: 0,
        deliveredAt: '2026-11-10T02:00:05.000Z',
      },
    ],
    responses: [
      {
        responseId: 'ttx_rsp_hist_01',
        deliveryId: 'ttx_del_hist_01',
        eventId: queue[0]?.eventId ?? 'EVT-01',
        actorUid: 'sim_ops_01',
        actorName: 'Petugas Operasional (Peserta)',
        agencyCode: 'SYNTH-AG-ARFF',
        roleCode: 'SYNTH-ROLE-PLAYER',
        decisionSummary: 'Konfirmasi penerimaan notifikasi latihan melalui radio simulasi.',
        actionTaken: 'Menyiapkan log komunikasi meja diskusi sintetis.',
        rationale: 'Menjaga kesamaan persepsi antarpeserta pada awal skenario.',
        simElapsedSeconds: 45,
        recordedAt: '2026-11-10T02:00:45.000Z',
      },
    ],
    coordinations: [
      {
        coordId: 'ttx_crd_hist_01',
        eventId: queue[0]?.eventId ?? 'EVT-01',
        fromAgencyCode: 'SYNTH-AG-ARFF',
        toAgencyCode: 'SYNTH-AG-ATS',
        channel: 'radio_simulasi',
        messageSummary: 'Permintaan konfirmasi situasi latihan sintetis.',
        coordinationStatus: 'acknowledged',
        recordedByUid: 'sim_ops_01',
        recordedByName: 'Petugas Operasional (Peserta)',
        acknowledgedByUid: 'sim_ctrl_01',
        acknowledgedByName: 'Pengendali Latihan (Simulasi)',
        acknowledgedAt: '2026-11-10T02:01:20.000Z',
        simElapsedSeconds: 60,
        recordedAt: '2026-11-10T02:01:00.000Z',
        isSimulatedChannel: true,
      },
    ],
    observerNotes: [
      {
        noteId: 'ttx_obs_hist_01',
        eventId: queue[0]?.eventId ?? 'EVT-01',
        observerUid: 'sim_eval_01',
        observerName: 'Evaluator (Observer)',
        category: 'communication',
        observationText: 'Peserta mengulang pesan inti sebelum melanjutkan diskusi koordinasi.',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        evidenceRefLabel: 'LOG-AUDIO-SIM-001',
        simElapsedSeconds: 90,
        recordedAt: '2026-11-10T02:01:30.000Z',
        isDescriptiveOnly: true,
      },
    ],
    replayTimeline: [
      {
        seq: 1,
        entryType: 'state_change',
        simElapsedSeconds: 0,
        at: '2026-11-10T01:55:00.000Z',
        actorName: 'Pengendali Latihan (Simulasi)',
        summary: 'Sesi dibuat dari approved MSEL MSEL-SYNTH-HIST-00 v2.',
        refId: 'aep_ttx_hist_00',
      },
      {
        seq: 2,
        entryType: 'inject',
        simElapsedSeconds: 0,
        at: '2026-11-10T02:00:05.000Z',
        actorName: 'Pengendali Latihan (Simulasi)',
        summary: `[INJECT SCHEDULED] ${queue[0]?.eventId ?? 'EVT-01'}: Notifikasi awal simulasi.`,
        refId: 'ttx_del_hist_01',
      },
      {
        seq: 3,
        entryType: 'response',
        simElapsedSeconds: 45,
        at: '2026-11-10T02:00:45.000Z',
        actorName: 'Petugas Operasional (Peserta)',
        summary: '[RESPONS SYNTH-AG-ARFF] Konfirmasi penerimaan notifikasi latihan.',
        refId: 'ttx_rsp_hist_01',
      },
      {
        seq: 4,
        entryType: 'observer_note',
        simElapsedSeconds: 90,
        at: '2026-11-10T02:01:30.000Z',
        actorName: 'Evaluator (Observer)',
        summary: '[OBSERVER:communication] Peserta mengulang pesan inti sebelum diskusi lanjut.',
        refId: 'ttx_obs_hist_01',
      },
      {
        seq: 5,
        entryType: 'state_change',
        simElapsedSeconds: 2700,
        at: '2026-11-10T03:10:00.000Z',
        actorName: 'Kepala Departemen',
        summary: 'Sesi diarsipkan: Selesai tinjauan manusia tanpa skor otomatis.',
        refId: 'aep_ttx_hist_00',
      },
    ],
    snapshotSha256: 'preview-synthetic-archive-digest',
    createdByUid: 'sim_ctrl_01',
    createdByName: 'Pengendali Latihan (Simulasi)',
    submittedByUid: 'sim_ctrl_01',
    submittedAt: '2026-11-10T02:50:00.000Z',
    reviewedByUid: 'sim_head_01',
    reviewedByName: 'Kepala Departemen',
    reviewedAt: '2026-11-10T03:00:00.000Z',
    reviewComment: 'Dokumentasi kronologi dan catatan observer lengkap.',
    archivedByUid: 'sim_head_01',
    archivedAt: '2026-11-10T03:10:00.000Z',
    archiveReason: 'Selesai tinjauan manusia tanpa skor otomatis.',
    createdAt: '2026-11-10T01:55:00.000Z',
    updatedAt: '2026-11-10T03:10:00.000Z',
  };

  return [activeSession, archivedHistory];
}

export function AepTabletopSimPreview() {
  const [sessions, setSessions] = useState<AepTtxSessionRecord[]>(() => buildInitialSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>('aep_ttx_seed_01');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [activeTab, setActiveTab] = useState<PreviewTab>('control');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [bannerMsg, setBannerMsg] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);
  const [replayCutoffSec, setReplayCutoffSec] = useState<number | null>(null);

  // Skip inject modal-free inline state
  const [skipTargetId, setSkipTargetId] = useState<string | null>(null);
  const [skipReason, setSkipReason] = useState('');

  // Response form state
  const [rspDeliveryId, setRspDeliveryId] = useState('');
  const [rspAgency, setRspAgency] = useState<string>(AGENCIES[0]);
  const [rspRole, setRspRole] = useState('SYNTH-ROLE-PLAYER');
  const [rspDecision, setRspDecision] = useState('');
  const [rspAction, setRspAction] = useState('');
  const [rspRationale, setRspRationale] = useState('');

  // Coordination form state
  const [crdEventId, setCrdEventId] = useState('');
  const [crdFrom, setCrdFrom] = useState<string>('SYNTH-AG-ARFF');
  const [crdTo, setCrdTo] = useState<string>('SYNTH-AG-ATS');
  const [crdChannel, setCrdChannel] = useState<AepInjectChannel>('radio_simulasi');
  const [crdMessage, setCrdMessage] = useState('');

  // Observer note form state
  const [obsEventId, setObsEventId] = useState('');
  const [obsCategory, setObsCategory] = useState<AepTtxObservationCategory>('coordination');
  const [obsObjective, setObsObjective] = useState('SYNTH-OBJ-NOTIF');
  const [obsCriteria, setObsCriteria] = useState('SYNTH-CRIT-NOTIF');
  const [obsEvidence, setObsEvidence] = useState('');
  const [obsText, setObsText] = useState('');

  // Governance form state
  const [reviewComment, setReviewComment] = useState('');
  const [archiveReason, setArchiveReason] = useState('');

  // Audit log
  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([
    {
      id: 'aud_init_1',
      at: nowIso(),
      actor: 'Pengendali Latihan (Simulasi)',
      role: 'exercise_controller',
      action: 'aep.ttx.session_created',
      result: 'SUCCESS',
      detail: 'Sesi TTX-SYNTH-2026-01 dibuat dari approved MSEL sintetis.',
    },
  ]);

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({
      role: actor.role,
      permissions: getRolePermissions(actor.role),
    }),
    [actor.role]
  );

  const session = useMemo(
    () => sessions.find((s) => s.sessionId === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );

  const canControl = hasAepTtxCapability(principal, 'aep.ttx.control');
  const canRespond = hasAepTtxCapability(principal, 'aep.ttx.respond');
  const canObserve = hasAepTtxCapability(principal, 'aep.ttx.observe');
  const canSubmit = hasAepTtxCapability(principal, 'aep.ttx.submit');
  const canApprove = hasAepTtxCapability(principal, 'aep.ttx.approve');
  const canApproveExec = hasAepTtxCapability(principal, 'aep.ttx.approve_executive');
  const canArchive = hasAepTtxCapability(principal, 'aep.ttx.archive');
  const canExport = hasAepTtxCapability(principal, 'aep.ttx.export');
  const canReadRestricted = hasAepTtxCapability(principal, 'aep.ttx.restricted_read');

  const isRestrictedBlocked =
    isRestrictedTtxConfidentiality(session.confidentialityLevel) && !canReadRestricted;

  useEffect(() => {
    if (session.clock.status !== 'running') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [session.clock.status]);

  const elapsedSeconds = computeElapsedSimSeconds(session.clock, nowMs);
  const dueScheduled = useMemo(() => getDueScheduledInjects(session, nowMs), [session, nowMs]);

  const maxReplaySec = useMemo(() => {
    const last = session.replayTimeline[session.replayTimeline.length - 1];
    return Math.max(elapsedSeconds, last?.simElapsedSeconds ?? 0, 60);
  }, [session.replayTimeline, elapsedSeconds]);

  const filteredReplay = useMemo(
    () => buildReplayEntries(session, replayCutoffSec ?? undefined),
    [session, replayCutoffSec]
  );

  function addAudit(action: string, result: 'SUCCESS' | 'DENIED', detail: string) {
    setAuditLog((prev) => [
      {
        id: shortId('aud'),
        at: nowIso(),
        actor: actor.displayName,
        role: actor.role,
        action,
        result,
        detail,
      },
      ...prev,
    ]);
  }

  function mutateSession(
    updater: (cur: AepTtxSessionRecord) => AepTtxSessionRecord,
    action: string,
    detail: string,
    okText: string
  ) {
    setSessions((prev) =>
      prev.map((s) => (s.sessionId === session.sessionId ? updater(s) : s))
    );
    addAudit(action, 'SUCCESS', detail);
    setBannerMsg({ kind: 'ok', text: okText });
  }

  function appendReplayItem(
    cur: AepTtxSessionRecord,
    entryType: AepTtxSessionRecord['replayTimeline'][number]['entryType'],
    sec: number,
    summary: string,
    refId: string
  ) {
    return [
      ...cur.replayTimeline,
      {
        seq: cur.replayTimeline.length + 1,
        entryType,
        simElapsedSeconds: sec,
        at: nowIso(),
        actorName: actor.displayName,
        summary,
        refId,
      },
    ];
  }

  function deny(action: string, msg: string) {
    addAudit(action, 'DENIED', msg);
    setBannerMsg({ kind: 'err', text: msg });
  }

  function handleClockStart() {
    if (!canControl) return deny('aep.ttx.clock_start', 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (session.status !== 'scheduled') return deny('aep.ttx.clock_start', 'Clock hanya dapat dimulai dari status scheduled.');
    const t = Date.now();
    const iso = new Date(t).toISOString();
    setNowMs(t);
    mutateSession(
      (cur) => ({
        ...cur,
        status: 'running',
        clock: { ...cur.clock, status: 'running', startedAt: iso, lastResumedAtMs: t, pausedAt: null },
        replayTimeline: appendReplayItem(cur, 'clock', 0, `Simulation clock dimulai (${cur.clock.speedMultiplier}x).`, cur.sessionId),
        updatedAt: iso,
      }),
      'aep.ttx.clock_start',
      `Clock dimulai untuk ${session.sessionCode}`,
      'Simulation clock berjalan (SYNTHETIC — EXERCISE ONLY).'
    );
  }

  function handleClockPause() {
    if (!canControl) return deny('aep.ttx.clock_pause', 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (session.status !== 'running') return;
    const t = Date.now();
    const el = computeElapsedSimSeconds(session.clock, t);
    const iso = new Date(t).toISOString();
    setNowMs(t);
    mutateSession(
      (cur) => ({
        ...cur,
        status: 'paused',
        clock: { ...cur.clock, status: 'paused', pausedAt: iso, accumulatedElapsedSeconds: el, lastResumedAtMs: null },
        replayTimeline: appendReplayItem(cur, 'clock', el, `Simulation clock dijeda pada T+${el}s.`, cur.sessionId),
        updatedAt: iso,
      }),
      'aep.ttx.clock_pause',
      `Clock dijeda pada T+${el}s`,
      `Simulasi dijeda pada ${formatSimClock(el)}.`
    );
  }

  function handleClockResume() {
    if (!canControl) return deny('aep.ttx.clock_resume', 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (session.status !== 'paused') return;
    const t = Date.now();
    const el = session.clock.accumulatedElapsedSeconds;
    const iso = new Date(t).toISOString();
    setNowMs(t);
    mutateSession(
      (cur) => ({
        ...cur,
        status: 'running',
        clock: { ...cur.clock, status: 'running', pausedAt: null, lastResumedAtMs: t },
        replayTimeline: appendReplayItem(cur, 'clock', el, `Simulation clock dilanjutkan dari T+${el}s.`, cur.sessionId),
        updatedAt: iso,
      }),
      'aep.ttx.clock_resume',
      `Clock dilanjutkan dari T+${el}s`,
      'Simulation clock dilanjutkan.'
    );
  }

  function handleClockFinish(target: 'stopped' | 'completed') {
    if (!canControl) return deny(`aep.ttx.${target}`, 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (!canTransitionTtxStatus(session.status, target)) return;
    const t = Date.now();
    const el = computeElapsedSimSeconds(session.clock, t);
    const iso = new Date(t).toISOString();
    setNowMs(t);
    mutateSession(
      (cur) => ({
        ...cur,
        status: target,
        clock: { ...cur.clock, status: target, stoppedAt: iso, accumulatedElapsedSeconds: el, lastResumedAtMs: null },
        replayTimeline: appendReplayItem(
          cur,
          'clock',
          el,
          target === 'completed' ? `Sesi simulasi selesai pada T+${el}s.` : `Sesi dihentikan lebih awal pada T+${el}s.`,
          cur.sessionId
        ),
        updatedAt: iso,
      }),
      target === 'completed' ? 'aep.ttx.completed' : 'aep.ttx.stopped',
      `Sesi ${target} pada T+${el}s`,
      target === 'completed' ? 'Sesi selesai dan siap diajukan ke tinjauan manusia.' : 'Sesi dihentikan lebih awal.'
    );
  }

  function handleSpeedChange(speed: AepTtxSpeedMultiplier) {
    if (!canControl) return deny('aep.ttx.speed', 'Hanya pengendali yang dapat mengubah kecepatan simulasi.');
    const t = Date.now();
    const el = computeElapsedSimSeconds(session.clock, t);
    setNowMs(t);
    setSessions((prev) =>
      prev.map((s) =>
        s.sessionId === session.sessionId
          ? {
              ...s,
              clock: {
                ...s.clock,
                speedMultiplier: speed,
                accumulatedElapsedSeconds: el,
                lastResumedAtMs: s.clock.status === 'running' ? t : null,
              },
            }
          : s
      )
    );
    setBannerMsg({ kind: 'info', text: `Kecepatan clock simulasi diubah ke ${speed}x.` });
  }

  function handleDeliverInject(
    queued: AepTtxQueuedInject,
    mode: 'manual' | 'scheduled',
    status: 'delivered' | 'skipped',
    reason = ''
  ) {
    if (!canControl) return deny('aep.ttx.inject_delivered', 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (session.status !== 'running') {
      return deny('aep.ttx.inject_delivered', 'Inject hanya dapat dikirim saat simulasi berstatus running.');
    }
    if (session.deliveries.some((d) => d.eventId === queued.eventId)) {
      return deny('aep.ttx.inject_delivered', `Event ${queued.eventId} sudah ditangani.`);
    }
    if (status === 'skipped' && reason.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Alasan melewati inject minimal 3 karakter.' });
      return;
    }
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const delivery: AepTtxInjectDelivery = {
      deliveryId: shortId('ttx_del'),
      eventId: queued.eventId,
      offsetMinutes: queued.offsetMinutes,
      deliveryMode: mode,
      status,
      skipReason: status === 'skipped' ? reason.trim() : '',
      channel: queued.channel,
      injectMessage: queued.injectMessage,
      isContingency: queued.isContingency,
      deliveredByUid: actor.uid,
      deliveredByName: actor.displayName,
      simElapsedSeconds: el,
      deliveredAt: nowIso(),
    };
    mutateSession(
      (cur) => ({
        ...cur,
        deliveries: [...cur.deliveries, delivery],
        replayTimeline: appendReplayItem(
          cur,
          'inject',
          el,
          status === 'skipped'
            ? `[SKIP] ${delivery.eventId} (${mode}): ${delivery.skipReason}`
            : `[INJECT ${mode.toUpperCase()}] ${delivery.eventId}: ${delivery.injectMessage}`,
          delivery.deliveryId
        ),
        updatedAt: delivery.deliveredAt,
      }),
      'aep.ttx.inject_delivered',
      `${delivery.eventId} (${mode}/${status})`,
      status === 'skipped' ? `Inject ${queued.eventId} dilewati.` : `Inject ${queued.eventId} terkirim (simulasi).`
    );
    setSkipTargetId(null);
    setSkipReason('');
    if (!rspDeliveryId && status === 'delivered') {
      setRspDeliveryId(delivery.deliveryId);
    }
    if (!crdEventId) {
      setCrdEventId(queued.eventId);
    }
  }

  function handleDeliverDue() {
    if (!canControl) return deny('aep.ttx.inject_delivered', 'Peran ini tidak memiliki izin aep.ttx.control.');
    if (session.status !== 'running') {
      return deny('aep.ttx.inject_delivered', 'Pengiriman inject terjadwal hanya aktif saat status running.');
    }
    const due = getDueScheduledInjects(session, Date.now());
    if (due.length === 0) {
      setBannerMsg({ kind: 'info', text: 'Belum ada inject terjadwal yang jatuh tempo pada waktu simulasi saat ini.' });
      return;
    }
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const newDeliveries: AepTtxInjectDelivery[] = due.map((q) => ({
      deliveryId: shortId('ttx_del'),
      eventId: q.eventId,
      offsetMinutes: q.offsetMinutes,
      deliveryMode: 'scheduled',
      status: 'delivered',
      skipReason: '',
      channel: q.channel,
      injectMessage: q.injectMessage,
      isContingency: q.isContingency,
      deliveredByUid: actor.uid,
      deliveredByName: actor.displayName,
      simElapsedSeconds: el,
      deliveredAt: nowIso(),
    }));
    mutateSession(
      (cur) => {
        let timeline = cur.replayTimeline;
        for (const d of newDeliveries) {
          timeline = [
            ...timeline,
            {
              seq: timeline.length + 1,
              entryType: 'inject',
              simElapsedSeconds: el,
              at: d.deliveredAt,
              actorName: actor.displayName,
              summary: `[INJECT SCHEDULED] ${d.eventId}: ${d.injectMessage}`,
              refId: d.deliveryId,
            },
          ];
        }
        return {
          ...cur,
          deliveries: [...cur.deliveries, ...newDeliveries],
          replayTimeline: timeline,
          updatedAt: nowIso(),
        };
      },
      'aep.ttx.inject_delivered',
      `${newDeliveries.length} inject terjadwal dikirim otomatis.`,
      `${newDeliveries.length} inject terjadwal yang jatuh tempo berhasil dikirim.`
    );
    if (!rspDeliveryId && newDeliveries[0]) setRspDeliveryId(newDeliveries[0].deliveryId);
    if (!crdEventId && newDeliveries[0]) setCrdEventId(newDeliveries[0].eventId);
  }

  function handleRecordResponse(e: React.FormEvent) {
    e.preventDefault();
    if (!canRespond) return deny('aep.ttx.response_recorded', 'Peran ini tidak memiliki izin aep.ttx.respond.');
    if (session.status !== 'running' && session.status !== 'paused') {
      return deny('aep.ttx.response_recorded', 'Respons hanya dapat dicatat saat simulasi running atau paused.');
    }
    const targetDel = session.deliveries.find((d) => d.deliveryId === rspDeliveryId);
    if (!targetDel) {
      setBannerMsg({ kind: 'err', text: 'Pilih inject terkirim terlebih dahulu.' });
      return;
    }
    if (rspDecision.trim().length < 3 || rspAction.trim().length < 3 || rspRationale.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Keputusan, tindakan, dan alasan masing-masing minimal 3 karakter.' });
      return;
    }
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const rsp: AepTtxParticipantResponse = {
      responseId: shortId('ttx_rsp'),
      deliveryId: targetDel.deliveryId,
      eventId: targetDel.eventId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      agencyCode: rspAgency,
      roleCode: rspRole.trim().toUpperCase() || 'SYNTH-ROLE-PLAYER',
      decisionSummary: rspDecision.trim(),
      actionTaken: rspAction.trim(),
      rationale: rspRationale.trim(),
      simElapsedSeconds: el,
      recordedAt: nowIso(),
    };
    mutateSession(
      (cur) => ({
        ...cur,
        responses: [...cur.responses, rsp],
        replayTimeline: appendReplayItem(cur, 'response', el, `[RESPONS ${rsp.agencyCode}] ${rsp.eventId}: ${rsp.decisionSummary}`, rsp.responseId),
        updatedAt: rsp.recordedAt,
      }),
      'aep.ttx.response_recorded',
      `Respons ${rsp.agencyCode} untuk ${rsp.eventId}`,
      'Respons & keputusan peserta berhasil dicatat.'
    );
    setRspDecision('');
    setRspAction('');
    setRspRationale('');
  }

  function handleRecordCoord(e: React.FormEvent) {
    e.preventDefault();
    if (!canRespond) return deny('aep.ttx.coordination_recorded', 'Peran ini tidak memiliki izin aep.ttx.respond.');
    if (session.status !== 'running' && session.status !== 'paused') {
      return deny('aep.ttx.coordination_recorded', 'Koordinasi hanya dapat dicatat saat running atau paused.');
    }
    const evId = crdEventId || session.scheduledInjectQueue[0]?.eventId || '';
    if (!evId || crdMessage.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Pilih event dan isi ringkasan koordinasi minimal 3 karakter.' });
      return;
    }
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const crd: AepTtxAgencyCoordination = {
      coordId: shortId('ttx_crd'),
      eventId: evId,
      fromAgencyCode: crdFrom,
      toAgencyCode: crdTo,
      channel: crdChannel,
      messageSummary: crdMessage.trim(),
      coordinationStatus: 'sent',
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      acknowledgedByUid: null,
      acknowledgedByName: null,
      acknowledgedAt: null,
      simElapsedSeconds: el,
      recordedAt: nowIso(),
      isSimulatedChannel: true,
    };
    mutateSession(
      (cur) => ({
        ...cur,
        coordinations: [...cur.coordinations, crd],
        replayTimeline: appendReplayItem(cur, 'coordination', el, `[KOORDINASI ${crd.fromAgencyCode}→${crd.toAgencyCode}] ${crd.messageSummary}`, crd.coordId),
        updatedAt: crd.recordedAt,
      }),
      'aep.ttx.coordination_recorded',
      `Koordinasi ${crd.fromAgencyCode}→${crd.toAgencyCode}`,
      'Komunikasi koordinasi antarinstansi (simulasi) tercatat.'
    );
    setCrdMessage('');
  }

  function handleAckCoord(coordId: string) {
    if (!canRespond) return deny('aep.ttx.coordination_ack', 'Peran ini tidak memiliki izin aep.ttx.respond.');
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const iso = nowIso();
    const target = session.coordinations.find((c) => c.coordId === coordId);
    if (!target) return;
    mutateSession(
      (cur) => ({
        ...cur,
        coordinations: cur.coordinations.map((c) =>
          c.coordId === coordId
            ? {
                ...c,
                coordinationStatus: 'acknowledged',
                acknowledgedByUid: actor.uid,
                acknowledgedByName: actor.displayName,
                acknowledgedAt: iso,
              }
            : c
        ),
        replayTimeline: appendReplayItem(cur, 'coordination', el, `[ACK] ${target.fromAgencyCode}→${target.toAgencyCode} dikonfirmasi (simulasi).`, coordId),
        updatedAt: iso,
      }),
      'aep.ttx.coordination_ack',
      `ACK koordinasi ${coordId}`,
      'Koordinasi simulasi dikonfirmasi.'
    );
  }

  function handleRecordObserver(e: React.FormEvent) {
    e.preventDefault();
    if (!canObserve) return deny('aep.ttx.observer_note_recorded', 'Peran ini tidak memiliki izin aep.ttx.observe.');
    if (session.status === 'approved' || session.status === 'archived') {
      return deny('aep.ttx.observer_note_recorded', 'Sesi yang sudah disetujui/diarsipkan terkunci.');
    }
    if (obsText.trim().length < 5) {
      setBannerMsg({ kind: 'err', text: 'Catatan observasi deskriptif minimal 5 karakter.' });
      return;
    }
    const el = computeElapsedSimSeconds(session.clock, Date.now());
    const note: AepTtxObserverNote = {
      noteId: shortId('ttx_obs'),
      eventId: obsEventId || null,
      observerUid: actor.uid,
      observerName: actor.displayName,
      category: obsCategory,
      observationText: obsText.trim(),
      objectiveCode: obsObjective.trim().toUpperCase() || null,
      criteriaCode: obsCriteria.trim().toUpperCase() || null,
      evidenceRefLabel: obsEvidence.trim() || null,
      simElapsedSeconds: el,
      recordedAt: nowIso(),
      isDescriptiveOnly: true,
    };
    mutateSession(
      (cur) => ({
        ...cur,
        observerNotes: [...cur.observerNotes, note],
        replayTimeline: appendReplayItem(cur, 'observer_note', el, `[OBSERVER:${note.category}] ${note.observationText}`, note.noteId),
        updatedAt: note.recordedAt,
      }),
      'aep.ttx.observer_note_recorded',
      `Observasi deskriptif ${note.category}`,
      'Catatan observer deskriptif tersimpan (tanpa skor otomatis).'
    );
    setObsText('');
    setObsEvidence('');
  }

  function handleSubmit() {
    if (!canSubmit) return deny('aep.ttx.submit', 'Peran ini tidak memiliki izin aep.ttx.submit.');
    if (!canTransitionTtxStatus(session.status, 'in_review')) return deny('aep.ttx.submit', 'Hanya sesi completed/rejected yang dapat diajukan.');
    const iso = nowIso();
    mutateSession(
      (cur) => ({
        ...cur,
        status: 'in_review',
        submittedByUid: actor.uid,
        submittedAt: iso,
        replayTimeline: appendReplayItem(cur, 'review', cur.clock.accumulatedElapsedSeconds, 'Sesi diajukan untuk tinjauan manusia.', cur.sessionId),
        updatedAt: iso,
      }),
      'aep.ttx.submit',
      `Sesi ${session.sessionCode} diajukan`,
      'Sesi diajukan untuk tinjauan dan persetujuan manusia.'
    );
  }

  function handleReview(decision: 'approved' | 'rejected') {
    if (!canApprove) return deny(`aep.ttx.${decision}`, 'Peran ini tidak memiliki izin aep.ttx.approve.');
    if (session.requiresExecutiveApproval && !canApproveExec) {
      return deny(`aep.ttx.${decision}`, 'Klasifikasi L3/L4 wajib persetujuan eksekutif (Kepala Departemen).');
    }
    if (session.createdByUid === actor.uid || session.submittedByUid === actor.uid) {
      return deny('aep.ttx.sod_violation', 'Pemisahan tugas (SoD): pembuat/pengaju tidak dapat meninjau sesinya sendiri.');
    }
    if (reviewComment.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Catatan tinjauan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    mutateSession(
      (cur) => ({
        ...cur,
        status: decision,
        reviewedByUid: actor.uid,
        reviewedByName: actor.displayName,
        reviewedAt: iso,
        reviewComment: reviewComment.trim(),
        replayTimeline: appendReplayItem(cur, 'review', cur.clock.accumulatedElapsedSeconds, `[REVIEW:${decision.toUpperCase()}] ${reviewComment.trim()}`, cur.sessionId),
        updatedAt: iso,
      }),
      decision === 'approved' ? 'aep.ttx.approve' : 'aep.ttx.reject',
      `Review ${decision}: ${session.sessionCode}`,
      decision === 'approved' ? 'Sesi disetujui dan terkunci.' : 'Sesi ditolak untuk diperbaiki.'
    );
    setReviewComment('');
  }

  function handleArchive() {
    if (!canArchive) return deny('aep.ttx.archive', 'Hanya Kepala Departemen/Admin yang dapat mengarsipkan.');
    if (!canTransitionTtxStatus(session.status, 'archived')) return;
    if (archiveReason.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Alasan pengarsipan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    mutateSession(
      (cur) => ({
        ...cur,
        status: 'archived',
        archivedByUid: actor.uid,
        archivedAt: iso,
        archiveReason: archiveReason.trim(),
        replayTimeline: appendReplayItem(cur, 'state_change', cur.clock.accumulatedElapsedSeconds, `Sesi diarsipkan: ${archiveReason.trim()}`, cur.sessionId),
        updatedAt: iso,
      }),
      'aep.ttx.archive',
      `Arsipkan ${session.sessionCode}`,
      'Sesi diarsipkan (immutable).'
    );
    setArchiveReason('');
  }

  function handleChangeConf(level: ConfidentialityLevel) {
    if (!canControl) return deny('aep.ttx.conf', 'Hanya pengendali yang dapat mengubah klasifikasi demo.');
    const execGate = level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
    mutateSession(
      (cur) => ({
        ...cur,
        confidentialityLevel: level,
        requiresExecutiveApproval: execGate,
        updatedAt: nowIso(),
      }),
      'aep.ttx.confidentiality_demo',
      `Klasifikasi demo diubah ke ${level}`,
      `Klasifikasi sesi diubah ke ${level}${execGate ? ' (wajib persetujuan eksekutif & akses terbatas)' : ''}.`
    );
  }

  function handleExportCsv() {
    if (!canExport) return deny('aep.ttx.export_replay_csv', 'Peran ini tidak memiliki izin ekspor CSV.');
    if (isRestrictedBlocked) return deny('aep.ttx.export_replay_csv', 'Akses ekspor diblokir untuk klasifikasi terbatas.');
    const header = ['sessionCode', 'seq', 'entryType', 'simElapsedSeconds', 'at', 'actorName', 'summary', 'refId', 'disclaimer'];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const entry of buildReplayEntries(session)) {
      lines.push(
        [
          session.sessionCode,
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
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ttx-replay-${session.sessionCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addAudit('aep.ttx.export_replay_csv', 'SUCCESS', `Ekspor CSV aman (${session.replayTimeline.length} baris).`);
    setBannerMsg({ kind: 'ok', text: `Ekspor CSV aman berhasil (${session.replayTimeline.length} baris replay).` });
  }

  function handleReset() {
    const fresh = buildInitialSessions();
    setSessions(fresh);
    setActiveSessionId(fresh[0].sessionId);
    setReplayCutoffSec(null);
    setRspDeliveryId('');
    setCrdEventId('');
    setBannerMsg({ kind: 'info', text: 'State simulasi sintetis direset ke awal.' });
    setAuditLog([
      {
        id: shortId('aud'),
        at: nowIso(),
        actor: actor.displayName,
        role: actor.role,
        action: 'aep.ttx.preview_reset',
        result: 'SUCCESS',
        detail: 'Pratinjau terisolasi direset ke seed sintetis.',
      },
    ]);
  }

  const handledIds = useMemo(
    () => new Set(session.deliveries.map((d) => d.eventId)),
    [session.deliveries]
  );

  return (
    <div
      className="min-h-screen bg-[#F5F7FA] text-[#101828]"
      style={{ fontFamily: '"Public Sans", system-ui, sans-serif' }}
    >
      {/* Top Bar — 3 Zones */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0B2A4A] text-white">
              <Radio className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1
                className="truncate text-[16px] font-bold tracking-tight text-[#0B2A4A]"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                ARFF CORE — Tabletop Exercise Simulation
              </h1>
              <p className="truncate text-[12px] text-[#64748B]">
                CR-AEP-001 Increment 05 · Isolated Synthetic Preview · {session.sessionCode}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[12px] text-[#475569]">
              <span className="whitespace-nowrap font-medium">Peran Demo</span>
              <select
                value={actorUid}
                onChange={(e) => setActorUid(e.target.value)}
                className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#101828] focus:border-[#1565C0] focus:outline-none"
              >
                {SIMULATED_ACTORS.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.displayName} ({getRoleName(a.role)})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-[12px] text-[#475569]">
              <span className="whitespace-nowrap font-medium">Klasifikasi</span>
              <select
                value={session.confidentialityLevel}
                onChange={(e) => handleChangeConf(e.target.value as ConfidentialityLevel)}
                className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#101828] focus:border-[#1565C0] focus:outline-none"
              >
                <option value="L2_INTERNAL">L2_INTERNAL</option>
                <option value="L3_RESTRICTED">L3_RESTRICTED</option>
                <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0B2A4A] hover:bg-[#F8FAFC]"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor CSV
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#475569] hover:bg-[#F8FAFC]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      {/* Mandatory Synthetic & Non-Auto-Score Strip */}
      <div className="border-b border-[#CBD5E1] bg-[#0B2A4A] text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-6 py-2 text-[12px]">
          <div className="flex items-center gap-2 font-semibold tracking-wide">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
            <span>{AEP_TTX_SIM_DISCLAIMER}</span>
          </div>
          <span className="text-[#CBD5E1]">{AEP_TTX_NO_AUTO_SCORE_NOTICE}</span>
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] space-y-5 px-6 py-5">
        {/* Inline Action Feedback */}
        {bannerMsg && (
          <div
            className={`flex items-center justify-between rounded border px-4 py-2.5 text-[13px] ${
              bannerMsg.kind === 'err'
                ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                : bannerMsg.kind === 'ok'
                  ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button type="button" onClick={() => setBannerMsg(null)} className="ml-3 opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Session Selector + Clock Control Surface */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
                <span className="font-mono font-semibold text-[#0B2A4A]">{session.sessionCode}</span>
                <span>·</span>
                <span>MSEL: {session.sourceMselCode} v{session.sourceMselVersion} (approved)</span>
                <span>·</span>
                <span>Klasifikasi: {session.confidentialityLevel}</span>
                <span>·</span>
                <span className="font-semibold text-[#1565C0]">
                  {AEP_TTX_STATUS_LABELS[session.status]}
                </span>
              </div>
              <h2
                className="text-[20px] font-bold text-[#101828]"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {session.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px] text-[#475569]">
                <span>Antrean Inject: {session.scheduledInjectQueue.length}</span>
                <span>Terkirim/Dilewati: {session.deliveries.length}</span>
                <span>Respons: {session.responses.length}</span>
                <span>Koordinasi: {session.coordinations.length}</span>
                <span>Observer: {session.observerNotes.length}</span>
                <span>Live Dispatch: Tidak Terhubung</span>
                <span>Auto-Score: Nonaktif</span>
              </div>
            </div>

            {/* Simulation Clock Controls */}
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <div className="pr-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Simulation Clock ({session.clock.speedMultiplier}x)</span>
                </div>
                <div
                  className="text-[26px] font-semibold leading-tight tracking-tight text-[#0B2A4A]"
                  style={{ fontFamily: '"IBM Plex Mono", monospace', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatSimClock(elapsedSeconds)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {session.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={handleClockStart}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white hover:bg-[#0D47A1]"
                  >
                    <Play className="h-3.5 w-3.5" /> Mulai
                  </button>
                )}
                {session.status === 'running' && (
                  <button
                    type="button"
                    onClick={handleClockPause}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded bg-[#B45309] px-3 text-[12px] font-semibold text-white hover:bg-[#92400E]"
                  >
                    <Pause className="h-3.5 w-3.5" /> Jeda
                  </button>
                )}
                {session.status === 'paused' && (
                  <button
                    type="button"
                    onClick={handleClockResume}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white hover:bg-[#0D47A1]"
                  >
                    <Play className="h-3.5 w-3.5" /> Lanjutkan
                  </button>
                )}
                {(session.status === 'running' || session.status === 'paused') && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleClockFinish('completed')}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E3A5F]"
                    >
                      <Check className="h-3.5 w-3.5" /> Selesai
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClockFinish('stopped')}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded border border-[#FCA5A5] bg-white px-3 text-[12px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <Square className="h-3.5 w-3.5" /> Hentikan
                    </button>
                  </>
                )}

                <select
                  aria-label="Kecepatan simulasi"
                  value={session.clock.speedMultiplier}
                  onChange={(e) => handleSpeedChange(Number(e.target.value) as AepTtxSpeedMultiplier)}
                  className="h-8 rounded border border-[#CBD5E1] bg-white px-2 font-mono text-[12px] text-[#0B2A4A]"
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={5}>5x</option>
                </select>
              </div>
            </div>
          </div>

          {/* History Switcher Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3 text-[12px]">
            <History className="h-3.5 w-3.5 text-[#64748B]" />
            <span className="font-medium text-[#64748B]">Sesi:</span>
            {sessions.map((s) => (
              <button
                key={s.sessionId}
                type="button"
                onClick={() => {
                  setActiveSessionId(s.sessionId);
                  setReplayCutoffSec(null);
                  setRspDeliveryId('');
                  setCrdEventId('');
                }}
                className={`rounded border px-2.5 py-1 whitespace-nowrap font-mono text-[11px] ${
                  s.sessionId === session.sessionId
                    ? 'border-[#1565C0] bg-[#EFF6FF] font-semibold text-[#1565C0]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                {s.sessionCode} · {AEP_TTX_STATUS_LABELS[s.status]}
              </button>
            ))}
          </div>
        </section>

        {/* Confidentiality Gate */}
        {isRestrictedBlocked ? (
          <section className="rounded-lg border border-[#FCA5A5] bg-white p-10 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-[#991B1B]" />
            <h3
              className="text-[18px] font-bold text-[#991B1B]"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Akses Dibatasi ({session.confidentialityLevel})
            </h3>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-[#475569]">
              Peran <strong>{getRoleName(actor.role)}</strong> tidak memiliki izin{' '}
              <span className="font-mono">aep.ttx.restricted_read</span> untuk membuka sesi
              berklasifikasi terbatas. Beralih ke peran berwenang pada menu atas untuk melanjutkan.
            </p>
          </section>
        ) : (
          <>
            {/* Navigation Tabs */}
            <nav className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
              {(
                [
                  ['control', 'Kontrol & Inject'],
                  ['responses', 'Respons & Koordinasi'],
                  ['observer', 'Observer & Bukti'],
                  ['replay', 'Replay & Riwayat'],
                  ['governance', 'Persetujuan & Audit'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                    activeTab === id
                      ? 'border-[#1565C0] text-[#0B2A4A]'
                      : 'border-transparent text-[#64748B] hover:text-[#101828]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            {/* TAB 1: CONTROL & INJECT */}
            {activeTab === 'control' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                        Antrean Inject MSEL (Approved)
                      </h3>
                      <p className="text-[12px] text-[#64748B]">
                        Kirim manual atau jalankan inject terjadwal yang telah jatuh tempo ({dueScheduled.length} due).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDeliverDue}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E3A5F]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Kirim Inject Terjadwal ({dueScheduled.length})
                    </button>
                  </div>

                  <div className="divide-y divide-[#E2E8F0]">
                    {session.scheduledInjectQueue.map((q) => {
                      const alreadyHandled = handledIds.has(q.eventId);
                      const isDue = dueScheduled.some((d) => d.eventId === q.eventId);
                      return (
                        <div key={q.eventId} className="space-y-2 py-3.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-[#64748B]">
                                <span className="font-mono font-semibold text-[#0B2A4A]">
                                  {q.eventId}
                                </span>
                                <span className="font-mono">{q.simulatedTimeLabel}</span>
                                <span>·</span>
                                <span>{AEP_INJECT_CHANNEL_LABELS[q.channel]}</span>
                                {q.isContingency && (
                                  <span className="font-semibold text-[#B45309]">Kontingensi</span>
                                )}
                                {isDue && !alreadyHandled && (
                                  <span className="font-semibold text-[#1565C0]">Jatuh Tempo</span>
                                )}
                              </div>
                              <p className="text-[13px] font-medium text-[#101828]">
                                {q.injectMessage}
                              </p>
                              <p className="text-[12px] text-[#64748B]">
                                Pemicu: {q.triggerCondition} · Instansi: {q.agencyCodes.join(', ')}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {alreadyHandled ? (
                                <span className="text-[12px] font-semibold text-[#166534]">
                                  Ditangani
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleDeliverInject(q, 'manual', 'delivered')}
                                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded bg-[#1565C0] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0D47A1]"
                                  >
                                    <Send className="h-3 w-3" /> Kirim Manual
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSkipTargetId(q.eventId)}
                                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-medium text-[#475569] hover:bg-[#F8FAFC]"
                                  >
                                    <SkipForward className="h-3 w-3" /> Lewati
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {skipTargetId === q.eventId && (
                            <div className="flex flex-wrap items-center gap-2 rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                              <input
                                type="text"
                                value={skipReason}
                                onChange={(e) => setSkipReason(e.target.value)}
                                placeholder="Alasan melewati inject (min. 3 karakter)..."
                                className="h-8 min-w-[220px] flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                              />
                              <button
                                type="button"
                                onClick={() => handleDeliverInject(q, 'manual', 'skipped', skipReason)}
                                className="h-8 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white"
                              >
                                Konfirmasi Lewati
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSkipTargetId(null);
                                  setSkipReason('');
                                }}
                                className="h-8 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                              >
                                Batal
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">
                    Log Pengiriman Inject ({session.deliveries.length})
                  </h3>
                  {session.deliveries.length === 0 ? (
                    <p className="rounded border border-dashed border-[#CBD5E1] p-6 text-center text-[13px] text-[#64748B]">
                      Belum ada inject dikirim. Klik <strong>Mulai</strong> pada clock lalu kirim inject.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {[...session.deliveries].reverse().map((d) => (
                        <div key={d.deliveryId} className="space-y-1 py-3 text-[12px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#0B2A4A]">
                              {d.eventId} · {d.deliveryMode}
                            </span>
                            <span className="font-mono text-[#64748B]">
                              T+{formatSimClock(d.simElapsedSeconds)}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#101828]">
                            {d.status === 'skipped' ? `Dilewati: ${d.skipReason}` : d.injectMessage}
                          </p>
                          <p className="text-[#64748B]">
                            Oleh: {d.deliveredByName} · Status: {d.status}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 2: RESPONSES & COORDINATION */}
            {activeTab === 'responses' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                      Respons & Log Keputusan Peserta
                    </h3>
                    <p className="text-[12px] text-[#64748B]">
                      Catat keputusan dan tindakan peserta atas inject simulasi yang telah dikirim.
                    </p>
                  </div>

                  <form onSubmit={handleRecordResponse} className="space-y-3 border-b border-[#E2E8F0] pb-4">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <select
                        value={rspDeliveryId}
                        onChange={(e) => setRspDeliveryId(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px] sm:col-span-2"
                      >
                        <option value="">-- Pilih Inject Rujukan --</option>
                        {session.deliveries.map((d) => (
                          <option key={d.deliveryId} value={d.deliveryId}>
                            {d.eventId} (T+{d.simElapsedSeconds}s) — {d.status}
                          </option>
                        ))}
                      </select>
                      <select
                        value={rspAgency}
                        onChange={(e) => setRspAgency(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {AGENCIES.map((ag) => (
                          <option key={ag} value={ag}>
                            {ag}
                          </option>
                        ))}
                      </select>
                      <input
                        value={rspRole}
                        onChange={(e) => setRspRole(e.target.value)}
                        placeholder="Kode peran peserta"
                        className="h-9 rounded border border-[#CBD5E1] px-2.5 text-[12px]"
                      />
                    </div>
                    <input
                      value={rspDecision}
                      onChange={(e) => setRspDecision(e.target.value)}
                      placeholder="Ringkasan keputusan peserta (min. 3 karakter)"
                      className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]"
                    />
                    <input
                      value={rspAction}
                      onChange={(e) => setRspAction(e.target.value)}
                      placeholder="Tindakan simulasi yang diambil"
                      className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]"
                    />
                    <textarea
                      rows={2}
                      value={rspRationale}
                      onChange={(e) => setRspRationale(e.target.value)}
                      placeholder="Dasar / rasional keputusan"
                      className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white hover:bg-[#0D47A1]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Catat Respons
                    </button>
                  </form>

                  <div className="divide-y divide-[#E2E8F0]">
                    {session.responses.length === 0 ? (
                      <p className="py-4 text-[12px] text-[#64748B]">Belum ada respons tercatat.</p>
                    ) : (
                      session.responses.map((r) => (
                        <div key={r.responseId} className="space-y-1 py-3 text-[12px]">
                          <div className="flex justify-between font-mono text-[#0B2A4A]">
                            <span className="font-semibold">
                              {r.agencyCode} · {r.eventId}
                            </span>
                            <span className="text-[#64748B]">T+{formatSimClock(r.simElapsedSeconds)}</span>
                          </div>
                          <p className="font-medium text-[#101828]">{r.decisionSummary}</p>
                          <p className="text-[#475569]">Tindakan: {r.actionTaken}</p>
                          <p className="text-[#64748B]">Rasional: {r.rationale} · Oleh: {r.actorName}</p>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                      Simulasi Koordinasi Antarinstansi
                    </h3>
                    <p className="text-[12px] text-[#64748B]">
                      Seluruh kanal bersifat simulasi meja diskusi (tidak terhubung ke dispatch nyata).
                    </p>
                  </div>

                  <form onSubmit={handleRecordCoord} className="space-y-3 border-b border-[#E2E8F0] pb-4">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <select
                        value={crdEventId || session.scheduledInjectQueue[0]?.eventId || ''}
                        onChange={(e) => setCrdEventId(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {session.scheduledInjectQueue.map((q) => (
                          <option key={q.eventId} value={q.eventId}>
                            {q.eventId} ({q.simulatedTimeLabel})
                          </option>
                        ))}
                      </select>
                      <select
                        value={crdChannel}
                        onChange={(e) => setCrdChannel(e.target.value as AepInjectChannel)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {CHANNELS.map((c) => (
                          <option key={c} value={c}>
                            {AEP_INJECT_CHANNEL_LABELS[c]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={crdFrom}
                        onChange={(e) => setCrdFrom(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {AGENCIES.map((ag) => (
                          <option key={ag} value={ag}>
                            Dari: {ag}
                          </option>
                        ))}
                      </select>
                      <select
                        value={crdTo}
                        onChange={(e) => setCrdTo(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {AGENCIES.map((ag) => (
                          <option key={ag} value={ag}>
                            Ke: {ag}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={crdMessage}
                      onChange={(e) => setCrdMessage(e.target.value)}
                      placeholder="Ringkasan pesan koordinasi antarinstansi (simulasi)"
                      className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E3A5F]"
                    >
                      <Radio className="h-3.5 w-3.5" /> Kirim Koordinasi (Simulasi)
                    </button>
                  </form>

                  <div className="divide-y divide-[#E2E8F0]">
                    {session.coordinations.length === 0 ? (
                      <p className="py-4 text-[12px] text-[#64748B]">Belum ada koordinasi simulasi.</p>
                    ) : (
                      session.coordinations.map((c) => (
                        <div key={c.coordId} className="space-y-1.5 py-3 text-[12px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#0B2A4A]">
                              {c.fromAgencyCode} → {c.toAgencyCode}
                            </span>
                            <span className="text-[#475569]">
                              {AEP_TTX_COORD_STATUS_LABELS[c.coordinationStatus]}
                            </span>
                          </div>
                          <p className="text-[#101828]">{c.messageSummary}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[#64748B]">
                            <span>
                              {AEP_INJECT_CHANNEL_LABELS[c.channel]} · T+{formatSimClock(c.simElapsedSeconds)}
                            </span>
                            {c.coordinationStatus !== 'acknowledged' && (
                              <button
                                type="button"
                                onClick={() => handleAckCoord(c.coordId)}
                                className="inline-flex h-6 items-center gap-1 rounded border border-[#1565C0] px-2 text-[11px] font-semibold text-[#1565C0] hover:bg-[#EFF6FF]"
                              >
                                <Check className="h-3 w-3" /> Konfirmasi (ACK)
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 3: OBSERVER & EVIDENCE */}
            {activeTab === 'observer' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                    Catat Observasi & Bukti (Deskriptif)
                  </h3>
                  <p className="mb-4 mt-1 text-[12px] text-[#64748B]">
                    {AEP_TTX_NO_AUTO_SCORE_NOTICE}
                  </p>
                  <form onSubmit={handleRecordObserver} className="space-y-3">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <select
                        value={obsCategory}
                        onChange={(e) => setObsCategory(e.target.value as AepTtxObservationCategory)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        {(Object.keys(AEP_TTX_OBS_CATEGORY_LABELS) as AepTtxObservationCategory[]).map(
                          (k) => (
                            <option key={k} value={k}>
                              {AEP_TTX_OBS_CATEGORY_LABELS[k]}
                            </option>
                          )
                        )}
                      </select>
                      <select
                        value={obsEventId}
                        onChange={(e) => setObsEventId(e.target.value)}
                        className="h-9 rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]"
                      >
                        <option value="">Umum (tanpa event)</option>
                        {session.scheduledInjectQueue.map((q) => (
                          <option key={q.eventId} value={q.eventId}>
                            {q.eventId}
                          </option>
                        ))}
                      </select>
                      <input
                        value={obsObjective}
                        onChange={(e) => setObsObjective(e.target.value)}
                        placeholder="Kode objektif"
                        className="h-9 rounded border border-[#CBD5E1] px-2.5 font-mono text-[12px]"
                      />
                      <input
                        value={obsCriteria}
                        onChange={(e) => setObsCriteria(e.target.value)}
                        placeholder="Kode kriteria"
                        className="h-9 rounded border border-[#CBD5E1] px-2.5 font-mono text-[12px]"
                      />
                    </div>
                    <input
                      value={obsEvidence}
                      onChange={(e) => setObsEvidence(e.target.value)}
                      placeholder="Label referensi bukti (mis. LOG-MEJA-001)"
                      className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]"
                    />
                    <textarea
                      rows={3}
                      value={obsText}
                      onChange={(e) => setObsText(e.target.value)}
                      placeholder="Uraian observasi deskriptif (tanpa penilaian angka otomatis)..."
                      className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E3A5F]"
                    >
                      Simpan Catatan Observer
                    </button>
                  </form>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">
                    Daftar Catatan Observer ({session.observerNotes.length})
                  </h3>
                  {session.observerNotes.length === 0 ? (
                    <p className="rounded border border-dashed border-[#CBD5E1] p-6 text-center text-[13px] text-[#64748B]">
                      Belum ada catatan observer deskriptif.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {session.observerNotes.map((n) => (
                        <div key={n.noteId} className="space-y-1 py-3 text-[12px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#0B2A4A]">
                              {AEP_TTX_OBS_CATEGORY_LABELS[n.category]}
                              {n.eventId ? ` · ${n.eventId}` : ''}
                            </span>
                            <span className="font-mono text-[#64748B]">
                              T+{formatSimClock(n.simElapsedSeconds)}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#101828]">{n.observationText}</p>
                          <p className="text-[#64748B]">
                            Objektif: {n.objectiveCode ?? '-'} · Kriteria: {n.criteriaCode ?? '-'} ·
                            Ref Bukti: {n.evidenceRefLabel ?? '-'} · Deskriptif saja (tanpa skor)
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 4: REPLAY & HISTORY */}
            {activeTab === 'replay' && (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                      Timeline Replay Sesi ({filteredReplay.length}/{session.replayTimeline.length})
                    </h3>
                    <p className="text-[12px] text-[#64748B]">
                      Geser filter waktu simulasi untuk meninjau ulang urutan kejadian secara kronologis.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[12px]">
                    <span className="font-mono text-[#0B2A4A]">
                      Batas: {replayCutoffSec === null ? 'Semua' : `T+${formatSimClock(replayCutoffSec)}`}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={maxReplaySec}
                      value={replayCutoffSec ?? maxReplaySec}
                      onChange={(e) => setReplayCutoffSec(Number(e.target.value))}
                      className="w-40"
                    />
                    {replayCutoffSec !== null && (
                      <button
                        type="button"
                        onClick={() => setReplayCutoffSec(null)}
                        className="rounded border border-[#CBD5E1] px-2 py-1 text-[11px]"
                      >
                        Semua
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                        <th className="px-3 py-2 font-semibold">#</th>
                        <th className="px-3 py-2 font-semibold">Waktu Sim</th>
                        <th className="px-3 py-2 font-semibold">Jenis</th>
                        <th className="px-3 py-2 font-semibold">Aktor</th>
                        <th className="px-3 py-2 font-semibold">Ringkasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {filteredReplay.map((entry) => (
                        <tr key={entry.seq}>
                          <td className="px-3 py-2 font-mono text-[#64748B]">{entry.seq}</td>
                          <td className="px-3 py-2 font-mono text-[#0B2A4A]">
                            T+{formatSimClock(entry.simElapsedSeconds)}
                          </td>
                          <td className="px-3 py-2 font-mono text-[#475569]">{entry.entryType}</td>
                          <td className="px-3 py-2 text-[#475569]">{entry.actorName}</td>
                          <td className="px-3 py-2 text-[#101828]">{entry.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 5: GOVERNANCE & AUDIT */}
            {activeTab === 'governance' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">
                      Persetujuan Manusia, SoD & Arsip
                    </h3>
                    <p className="text-[12px] text-[#64748B]">
                      Status saat ini: <strong>{AEP_TTX_STATUS_LABELS[session.status]}</strong>
                      {session.requiresExecutiveApproval ? ' · Wajib persetujuan eksekutif (L3/L4)' : ''}
                    </p>
                  </div>

                  {canTransitionTtxStatus(session.status, 'in_review') && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white"
                      >
                        Ajukan ke Tinjauan Manusia
                      </button>
                    </div>
                  )}

                  {session.status === 'in_review' && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <textarea
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Catatan tinjauan manusia (min. 3 karakter)..."
                        className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReview('approved')}
                          className="inline-flex h-8 items-center gap-1 rounded bg-[#166534] px-3 text-[12px] font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReview('rejected')}
                          className="inline-flex h-8 items-center gap-1 rounded bg-[#991B1B] px-3 text-[12px] font-semibold text-white"
                        >
                          <X className="h-3.5 w-3.5" /> Tolak
                        </button>
                      </div>
                    </div>
                  )}

                  {canTransitionTtxStatus(session.status, 'archived') && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <input
                        value={archiveReason}
                        onChange={(e) => setArchiveReason(e.target.value)}
                        placeholder="Alasan pengarsipan (min. 3 karakter)"
                        className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={handleArchive}
                        className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white"
                      >
                        <Archive className="h-3.5 w-3.5" /> Arsipkan Sesi
                      </button>
                    </div>
                  )}

                  <div className="border-t border-[#E2E8F0] pt-3 text-[12px] text-[#475569] space-y-1">
                    <p>Dibuat oleh: {session.createdByName}</p>
                    <p>Ditinjau oleh: {session.reviewedByName ?? '-'}</p>
                    <p>Catatan tinjauan: {session.reviewComment || '-'}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      Integritas: {session.snapshotSha256}
                    </p>
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">
                    Audit Trail Interaksi Preview ({auditLog.length})
                  </h3>
                  <div className="max-h-[420px] divide-y divide-[#E2E8F0] overflow-y-auto">
                    {auditLog.map((a) => (
                      <div key={a.id} className="py-2.5 text-[12px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B2A4A]">{a.action}</span>
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              a.result === 'DENIED' ? 'text-[#991B1B]' : 'text-[#166534]'
                            }`}
                          >
                            {a.result}
                          </span>
                        </div>
                        <p className="text-[#101828]">{a.detail}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {a.actor} ({a.role}) · {a.at}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
