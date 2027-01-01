import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  GitBranch,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  AEP_CHRONOLOGY_PHASE_LABELS,
  type AepChronologyPhase,
} from '../../../shared/aepScenarioBuilder.ts';
import {
  AEP_INJECT_CHANNEL_LABELS,
  AEP_SYNTHETIC_PROVIDER_ID,
  buildDeterministicSyntheticDraft,
  type AepInjectChannel,
} from '../../../shared/aepScenarioGenerator.ts';
import {
  AEP_MSEL_EVENT_KIND_LABELS,
  AEP_MSEL_SCHEMA_VERSION,
  AEP_MSEL_SOURCE_LABELS,
  AEP_MSEL_STATUS_LABELS,
  AEP_MSEL_TRAINING_DISCLAIMER,
  AEP_MSEL_TRIGGER_LABELS,
  AEP_SYNTHETIC_BANNER,
  buildMselPayloadFromGeneratedDraft,
  buildSyntheticSeedMselPayload,
  canTransitionMselStatus,
  hasAepMselCapability,
  isRestrictedMselConfidentiality,
  validateMselEventGraph,
  type AepMselEvent,
  type AepMselEventKind,
  type AepMselPayload,
  type AepMselRecord,
  type AepMselTriggerType,
} from '../../../shared/aepMsel.ts';
import { SYNTHETIC_MASTER_CATALOG } from '../../../shared/aepSyntheticFixtures.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

interface SimulatedActor {
  uid: string;
  displayName: string;
  role: RoleCode;
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'sim_ctrl_01', displayName: 'Pengendali Latihan (Simulasi)', role: 'exercise_controller' },
  { uid: 'sim_head_01', displayName: 'Kepala Departemen (Simulasi)', role: 'department_head' },
  { uid: 'sim_safety_01', displayName: 'Safety & Risk Officer (Simulasi)', role: 'safety_risk_officer' },
  { uid: 'sim_eval_01', displayName: 'Evaluator (Simulasi)', role: 'evaluator' },
  { uid: 'sim_auditor_01', displayName: 'Auditor (Simulasi)', role: 'auditor' },
];

type PreviewTab = 'timeline' | 'dependencies' | 'governance' | 'audit';
type EventFilter = 'all' | 'primary' | 'contingency' | 'decision';

interface PreviewAuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

function makeShortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function buildInitialRecord(): AepMselRecord {
  const now = nowIso();
  const payload = buildSyntheticSeedMselPayload();
  return {
    mselId: 'aep_msel_seed_01',
    mselCode: payload.mselCode,
    schemaVersion: AEP_MSEL_SCHEMA_VERSION,
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    trainingDisclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
    status: 'draft',
    payload,
    snapshotSha256: 'preview-synthetic-digest',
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
    changeSummary: 'Draf sintetis awal untuk pratinjau MSEL.',
    createdAt: now,
    updatedAt: now,
  };
}

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const AepMselBuilderPreview: React.FC = () => {
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [records, setRecords] = useState<AepMselRecord[]>(() => [buildInitialRecord()]);
  const [selectedId, setSelectedId] = useState<string>('aep_msel_seed_01');
  const [activeTab, setActiveTab] = useState<PreviewTab>('timeline');
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add event draft form state
  const [newEventId, setNewEventId] = useState<string>('EVT-005');
  const [newOffset, setNewOffset] = useState<number>(25);
  const [newPhase, setNewPhase] = useState<AepChronologyPhase>('koordinasi');
  const [newKind, setNewKind] = useState<AepMselEventKind>('primary_inject');
  const [newTriggerType, setNewTriggerType] = useState<AepMselTriggerType>('event_dependent');
  const [newTriggerCond, setNewTriggerCond] = useState<string>('Setelah konfirmasi EVT-002 oleh peserta.');
  const [newChannel, setNewChannel] = useState<AepInjectChannel>('radio_simulasi');
  const [newDepId, setNewDepId] = useState<string>('EVT-002');
  const [newContTarget, setNewContTarget] = useState<string>('EVT-002');
  const [newContCond, setNewContCond] = useState<string>('Aktifkan bila respon koordinasi terlambat dalam simulasi.');
  const [newMessage, setNewMessage] = useState<string>('[SYNTHETIC] Pembaruan situasi simulasi untuk menguji koordinasi lintas fungsi.');
  const [newAction, setNewAction] = useState<string>('Peserta menyampaikan konfirmasi pembaruan pada kanal simulasi.');
  const [newAgency, setNewAgency] = useState<string>('SYNTH-AG-ARFF');

  // Governance action states
  const [reviewComment, setReviewComment] = useState<string>('');
  const [archiveReason, setArchiveReason] = useState<string>('');
  const [reopenReason, setReopenReason] = useState<string>('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'warning' | 'error'; message: string } | null>(null);
  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([
    {
      id: 'aud_init',
      at: nowIso(),
      actor: 'Pengendali Latihan (Simulasi)',
      action: 'aep.msel.seed_loaded',
      detail: 'Memuat contoh MSEL sintetis MSEL-SYNTH-TTX-01 v1 (non-produksi).',
    },
  ]);

  const currentActor = useMemo(() => {
    const base = SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0];
    return {
      ...base,
      permissions: getRolePermissions(base.role),
      roleName: getRoleName(base.role),
    };
  }, [actorUid]);

  const visibleRecords = useMemo(() => {
    return records.filter((rec) => {
      if (
        isRestrictedMselConfidentiality(rec.confidentialityLevel) &&
        !hasAepMselCapability(currentActor, 'aep.msel.restricted_read')
      ) {
        return false;
      }
      return true;
    });
  }, [records, currentActor]);

  const activeRecord = useMemo(() => {
    return visibleRecords.find((r) => r.mselId === selectedId) ?? visibleRecords[0] ?? null;
  }, [visibleRecords, selectedId]);

  const validation = useMemo(() => {
    if (!activeRecord) return null;
    return validateMselEventGraph({
      durationMinutes: activeRecord.payload.durationMinutes,
      objectiveCodes: activeRecord.payload.objectiveCodes,
      evaluationCriteriaCodes: activeRecord.payload.evaluationCriteriaCodes,
      events: activeRecord.payload.events,
    });
  }, [activeRecord]);

  const filteredEvents = useMemo(() => {
    if (!activeRecord) return [];
    const q = searchQuery.trim().toLowerCase();
    return [...activeRecord.payload.events]
      .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.sequenceNo - b.sequenceNo)
      .filter((evt) => {
        if (eventFilter === 'primary' && (evt.isContingency || evt.eventKind === 'decision_point')) {
          return false;
        }
        if (eventFilter === 'contingency' && !evt.isContingency && evt.eventKind !== 'contingency_inject') {
          return false;
        }
        if (eventFilter === 'decision' && evt.eventKind !== 'decision_point') {
          return false;
        }
        if (q) {
          const hay = `${evt.eventId} ${evt.injectMessage} ${evt.triggerCondition} ${evt.agencyCodes.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      });
  }, [activeRecord, eventFilter, searchQuery]);

  const pushAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      { id: makeShortId('aud'), at: nowIso(), actor: currentActor.displayName, action, detail },
      ...prev,
    ]);
  };

  const canCreate = hasAepMselCapability(currentActor, 'aep.msel.create');
  const canUpdate = hasAepMselCapability(currentActor, 'aep.msel.update');
  const canSubmit = hasAepMselCapability(currentActor, 'aep.msel.submit');
  const canApprove = hasAepMselCapability(currentActor, 'aep.msel.approve');
  const canApproveExec = hasAepMselCapability(currentActor, 'aep.msel.approve_executive');
  const canArchive = hasAepMselCapability(currentActor, 'aep.msel.archive');
  const canExport = hasAepMselCapability(currentActor, 'aep.msel.export');

  const handleLoadFromGenerator = () => {
    if (!canCreate) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak memiliki izin membuat MSEL.` });
      return;
    }
    const genBundle = buildDeterministicSyntheticDraft({
      scenarioCode: 'SCN-GEN-MSEL-01',
      exerciseTypeCode: 'EXTYPE-TABLETOP',
      emergencyCategoryCode: 'CAT-AIRCRAFT',
      classificationCode: 'SYNTH-CLS-STD-TTX',
      locationCode: 'SYNTH-LOC-TTX-ROOM',
      aircraftReferenceCode: 'SYNTH-AC-NARROW',
      durationMinutes: 60,
      complexityLevel: 'basic',
      timeOfDay: 'day',
      weatherCondition: 'clear_optimum',
      agencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
      titleHint: 'Integrasi Generator ke MSEL',
      providerId: AEP_SYNTHETIC_PROVIDER_ID,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      allowExternalAi: false,
    });
    if (!genBundle.proposedScenarioPayload) return;
    const now = nowIso();
    const genRecord = {
      generationId: makeShortId('aep_gen'),
      scenarioCode: 'SCN-GEN-MSEL-01',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL' as ConfidentialityLevel,
      requiresExecutiveApproval: false,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiDisclosure: {
        watermark: 'DRAFT_AI_GENERATED',
        disclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
        providerId: AEP_SYNTHETIC_PROVIDER_ID as 'deterministic-synthetic-template',
        providerStatus: 'DETERMINISTIC_SYNTHETIC' as const,
        modelIdentifier: genBundle.modelIdentifier,
        templateVersion: genBundle.templateVersion,
        generatedAt: now,
        humanReviewRequired: true as const,
        externalApiCalled: false as const,
      },
      requestSnapshot: {
        scenarioCode: 'SCN-GEN-MSEL-01',
        exerciseTypeCode: 'EXTYPE-TABLETOP',
        emergencyCategoryCode: 'CAT-AIRCRAFT',
        classificationCode: 'SYNTH-CLS-STD-TTX',
        locationCode: 'SYNTH-LOC-TTX-ROOM',
        aircraftReferenceCode: 'SYNTH-AC-NARROW',
        durationMinutes: 60,
        complexityLevel: 'basic' as const,
        timeOfDay: 'day' as const,
        weatherCondition: 'clear_optimum' as const,
        agencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
      },
      proposedScenarioPayload: genBundle.proposedScenarioPayload,
      proposedInjects: genBundle.proposedInjects,
      proposedObjectives: genBundle.proposedObjectives,
      proposedEvaluationCriteria: genBundle.proposedEvaluationCriteria,
      inputDigestSha256: 'preview-in',
      outputDigestSha256: 'preview-out',
      status: 'generated_draft' as const,
      promotedScenarioId: null,
      createdByUid: currentActor.uid,
      createdByName: currentActor.displayName,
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
    const payload = buildMselPayloadFromGeneratedDraft(
      genRecord,
      `MSEL-GEN-${records.length + 1}`
    );
    const created: AepMselRecord = {
      ...buildInitialRecord(),
      mselId: makeShortId('aep_msel'),
      mselCode: payload.mselCode,
      payload,
      createdByUid: currentActor.uid,
      createdByName: currentActor.displayName,
      changeSummary: `Diturunkan dari Scenario Generator (${genRecord.generationId}).`,
      createdAt: now,
      updatedAt: now,
    };
    setRecords((prev) => [created, ...prev]);
    setSelectedId(created.mselId);
    setActiveTab('timeline');
    pushAudit('aep.msel.created_from_generator', `Membuat ${created.mselCode} v1 dari template sintetis deterministik.`);
    setFeedback({ kind: 'success', message: `Draf ${created.mselCode} berhasil diturunkan dari Scenario Generator sintetis.` });
  };

  const handleLoadManual = () => {
    if (!canCreate) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak memiliki izin membuat MSEL.` });
      return;
    }
    const basePayload = buildSyntheticSeedMselPayload();
    const mselCode = `MSEL-MAN-${String(records.length + 1).padStart(2, '0')}`;
    const now = nowIso();
    const created: AepMselRecord = {
      ...buildInitialRecord(),
      mselId: makeShortId('aep_msel'),
      mselCode,
      payload: { ...basePayload, mselCode, title: `[SYNTHETIC] MSEL Manual Latihan #${records.length + 1}` },
      createdByUid: currentActor.uid,
      createdByName: currentActor.displayName,
      changeSummary: 'Draf MSEL manual sintetis baru.',
      createdAt: now,
      updatedAt: now,
    };
    setRecords((prev) => [created, ...prev]);
    setSelectedId(created.mselId);
    pushAudit('aep.msel.draft_created', `Membuat draf manual ${mselCode} v1.`);
    setFeedback({ kind: 'success', message: `Draf manual ${mselCode} v1 berhasil dibuat.` });
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecord) return;
    if (!canUpdate) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak memiliki izin mengubah MSEL.` });
      return;
    }
    if (activeRecord.status !== 'draft') {
      setFeedback({ kind: 'warning', message: 'Hanya MSEL berstatus Draf yang dapat diubah. Buat versi baru jika sudah disetujui.' });
      return;
    }

    const isCont = newKind === 'contingency_inject';
    const nextSeq = Math.max(0, ...activeRecord.payload.events.map((ev) => ev.sequenceNo)) + 1;
    const evt: AepMselEvent = {
      eventId: newEventId.trim().toUpperCase(),
      sequenceNo: nextSeq,
      offsetMinutes: Math.max(0, Math.min(activeRecord.payload.durationMinutes, Number(newOffset) || 0)),
      simulatedTimeLabel: `T+${String(Math.max(0, Number(newOffset) || 0)).padStart(2, '0')}`,
      phase: newPhase,
      eventKind: newKind,
      isContingency: isCont,
      contingencyForEventId: isCont ? newContTarget.trim().toUpperCase() || null : null,
      contingencyActivationCondition: isCont ? newContCond.trim() : null,
      triggerType: newTriggerType,
      triggerCondition: newTriggerCond.trim(),
      channel: newChannel,
      controllerRoleCode: 'SYNTH-ROLE-CONTROLLER',
      participantRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
      agencyCodes: [newAgency],
      injectMessage: newMessage.trim(),
      expectedActions: [newAction.trim()],
      objectiveCodes: activeRecord.payload.objectiveCodes.slice(0, 1),
      evaluationCriteriaCodes: activeRecord.payload.evaluationCriteriaCodes.slice(0, 1),
      dependsOnEventIds: newDepId.trim() ? [newDepId.trim().toUpperCase()] : [],
      sourceNote: 'Ditambahkan pada pratinjau sintetis MSEL Builder.',
      isSyntheticPlaceholder: true,
    };

    const nextPayload: AepMselPayload = {
      ...activeRecord.payload,
      events: [...activeRecord.payload.events, evt],
    };
    const check = validateMselEventGraph({
      durationMinutes: nextPayload.durationMinutes,
      objectiveCodes: nextPayload.objectiveCodes,
      evaluationCriteriaCodes: nextPayload.evaluationCriteriaCodes,
      events: nextPayload.events,
    });
    if (!check.valid) {
      setFeedback({ kind: 'error', message: `Validasi graf gagal: ${check.errors[0]?.message}` });
      return;
    }

    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId ? { ...r, payload: nextPayload, updatedAt: nowIso() } : r
      )
    );
    setNewEventId(`EVT-${String(nextSeq + 1).padStart(3, '0')}`);
    pushAudit('aep.msel.event_added', `Menambahkan ${evt.eventId} (${evt.simulatedTimeLabel}) ke ${activeRecord.mselCode}.`);
    setFeedback({ kind: 'success', message: `Event ${evt.eventId} berhasil ditambahkan dan lulus validasi dependensi.` });
  };

  const handleRemoveEvent = (eventId: string) => {
    if (!activeRecord || !canUpdate || activeRecord.status !== 'draft') return;
    const remaining = activeRecord.payload.events
      .filter((ev) => ev.eventId !== eventId)
      .map((ev) => ({
        ...ev,
        dependsOnEventIds: ev.dependsOnEventIds.filter((d) => d !== eventId),
      }));
    if (remaining.length === 0) {
      setFeedback({ kind: 'warning', message: 'MSEL wajib menyisakan minimal 1 event.' });
      return;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? { ...r, payload: { ...r.payload, events: remaining }, updatedAt: nowIso() }
          : r
      )
    );
    pushAudit('aep.msel.event_removed', `Menghapus ${eventId} dari ${activeRecord.mselCode}.`);
    setFeedback({ kind: 'success', message: `Event ${eventId} dihapus dari draf.` });
  };

  const handleConfidentialityChange = (level: ConfidentialityLevel) => {
    if (!activeRecord || !canUpdate || activeRecord.status !== 'draft') return;
    const requiresExec = level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? { ...r, confidentialityLevel: level, requiresExecutiveApproval: requiresExec, updatedAt: nowIso() }
          : r
      )
    );
    pushAudit('aep.msel.confidentiality_updated', `${activeRecord.mselCode} diubah ke ${level}.`);
    setFeedback({
      kind: 'success',
      message: `Klasifikasi diubah ke ${level}${requiresExec ? ' (wajib persetujuan pimpinan).' : '.'}`,
    });
  };

  const handleSubmit = () => {
    if (!activeRecord) return;
    if (!canSubmit) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak boleh mengajukan MSEL.` });
      return;
    }
    if (!canTransitionMselStatus(activeRecord.status, 'in_review')) {
      setFeedback({ kind: 'warning', message: 'Status saat ini tidak dapat diajukan ke tinjauan.' });
      return;
    }
    if (!validation?.valid) {
      setFeedback({ kind: 'error', message: 'Perbaiki kesalahan validasi graf sebelum mengajukan MSEL.' });
      return;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? { ...r, status: 'in_review', submittedByUid: currentActor.uid, submittedAt: nowIso(), updatedAt: nowIso() }
          : r
      )
    );
    pushAudit('aep.msel.submit', `Mengajukan ${activeRecord.mselCode} v${activeRecord.version} ke tinjauan.`);
    setFeedback({ kind: 'success', message: `${activeRecord.mselCode} diajukan. Ganti aktor ke peninjau berbeda (SoD) untuk menyetujui.` });
  };

  const handleReview = (decision: 'approved' | 'rejected') => {
    if (!activeRecord) return;
    if (!canApprove) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak memiliki izin meninjau MSEL.` });
      return;
    }
    if (activeRecord.requiresExecutiveApproval && !canApproveExec) {
      setFeedback({ kind: 'error', message: 'MSEL berklasifikasi terbatas memerlukan persetujuan Kepala Departemen / System Admin.' });
      return;
    }
    if (activeRecord.createdByUid === currentActor.uid || activeRecord.submittedByUid === currentActor.uid) {
      pushAudit('aep.msel.sod_violation', `Percobaan self-review ${activeRecord.mselCode} diblokir (SoD).`);
      setFeedback({ kind: 'error', message: 'Pemisahan tugas (SoD): pembuat atau pengaju tidak dapat meninjau MSEL sendiri.' });
      return;
    }
    if (reviewComment.trim().length < 3) {
      setFeedback({ kind: 'warning', message: 'Isi catatan tinjauan minimal 3 karakter.' });
      return;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? {
              ...r,
              status: decision,
              reviewedByUid: currentActor.uid,
              reviewedByName: currentActor.displayName,
              reviewedAt: nowIso(),
              reviewComment: reviewComment.trim(),
              updatedAt: nowIso(),
            }
          : r
      )
    );
    setReviewComment('');
    pushAudit(decision === 'approved' ? 'aep.msel.approve' : 'aep.msel.reject', `${activeRecord.mselCode} v${activeRecord.version} -> ${decision}.`);
    setFeedback({ kind: 'success', message: `MSEL ${activeRecord.mselCode} v${activeRecord.version} berstatus ${AEP_MSEL_STATUS_LABELS[decision]}.` });
  };

  const handleReopen = () => {
    if (!activeRecord || !canUpdate || activeRecord.status !== 'rejected') return;
    if (reopenReason.trim().length < 3) {
      setFeedback({ kind: 'warning', message: 'Isi alasan revisi minimal 3 karakter.' });
      return;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? {
              ...r,
              status: 'draft',
              submittedByUid: null,
              submittedAt: null,
              changeSummary: `Revisi: ${reopenReason.trim()}`,
              updatedAt: nowIso(),
            }
          : r
      )
    );
    setReopenReason('');
    pushAudit('aep.msel.reopen', `${activeRecord.mselCode} dibuka ulang menjadi draf.`);
    setFeedback({ kind: 'success', message: `${activeRecord.mselCode} kembali ke status Draf.` });
  };

  const handleNewVersion = () => {
    if (!activeRecord || !canCreate || activeRecord.status !== 'approved') return;
    const now = nowIso();
    const vNext: AepMselRecord = {
      ...activeRecord,
      mselId: makeShortId('aep_msel'),
      version: activeRecord.version + 1,
      previousVersionId: activeRecord.mselId,
      status: 'draft',
      createdByUid: currentActor.uid,
      createdByName: currentActor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      changeSummary: `Versi baru diturunkan dari v${activeRecord.version} (terkunci).`,
      createdAt: now,
      updatedAt: now,
    };
    setRecords((prev) => [vNext, ...prev]);
    setSelectedId(vNext.mselId);
    pushAudit('aep.msel.new_version_created', `${vNext.mselCode} v${vNext.version} dibuat dari v${activeRecord.version}.`);
    setFeedback({ kind: 'success', message: `Versi v${vNext.version} berhasil dibuat; v${activeRecord.version} tetap terkunci.` });
  };

  const handleArchive = () => {
    if (!activeRecord || !canArchive) {
      setFeedback({ kind: 'error', message: `Peran ${currentActor.roleName} tidak boleh mengarsipkan MSEL.` });
      return;
    }
    if (archiveReason.trim().length < 3) {
      setFeedback({ kind: 'warning', message: 'Isi alasan pengarsipan minimal 3 karakter.' });
      return;
    }
    setRecords((prev) =>
      prev.map((r) =>
        r.mselId === activeRecord.mselId
          ? {
              ...r,
              status: 'archived',
              archivedByUid: currentActor.uid,
              archivedAt: nowIso(),
              archiveReason: archiveReason.trim(),
              updatedAt: nowIso(),
            }
          : r
      )
    );
    setArchiveReason('');
    pushAudit('aep.msel.archive', `${activeRecord.mselCode} v${activeRecord.version} diarsipkan.`);
    setFeedback({ kind: 'success', message: `${activeRecord.mselCode} v${activeRecord.version} diarsipkan (immutable).` });
  };

  const handleExportCsv = () => {
    if (!activeRecord || !canExport) {
      setFeedback({ kind: 'error', message: 'Peran ini tidak memiliki izin ekspor CSV.' });
      return;
    }
    const header = ['mselCode', 'version', 'eventId', 'offset', 'kind', 'trigger', 'agencies', 'dependsOn', 'inject', 'expectedActions', 'disclaimer'];
    const rows = [header.map(csvSafeCell).join(',')];
    for (const evt of filteredEvents) {
      rows.push(
        [
          activeRecord.mselCode,
          activeRecord.version,
          evt.eventId,
          evt.simulatedTimeLabel,
          evt.eventKind,
          evt.triggerType,
          evt.agencyCodes.join('; '),
          evt.dependsOnEventIds.join('; '),
          evt.injectMessage,
          evt.expectedActions.join(' | '),
          AEP_MSEL_TRAINING_DISCLAIMER,
        ]
          .map(csvSafeCell)
          .join(',')
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRecord.mselCode}-v${activeRecord.version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushAudit('aep.msel.export_csv', `Mengekspor CSV aman ${activeRecord.mselCode} v${activeRecord.version}.`);
    setFeedback({ kind: 'success', message: 'CSV aman berhasil diunduh (formula-injection neutralized).' });
  };

  const agencyOptions = SYNTHETIC_MASTER_CATALOG.agencies;

  return (
    <div
      className="min-h-screen bg-[#F5F7FA] text-[#101828]"
      style={{ fontFamily: "'Public Sans', system-ui, sans-serif" }}
    >
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 py-3.5">
        <a
          href="#top"
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
        >
          ARFF CORE MSEL
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {(['timeline', 'dependencies', 'governance', 'audit'] as PreviewTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === tab
                  ? 'text-slate-900 border-b border-slate-900'
                  : 'hover:text-slate-900'
              }`}
            >
              {tab === 'timeline'
                ? 'Timeline'
                : tab === 'dependencies'
                  ? 'Dependensi'
                  : tab === 'governance'
                    ? 'Persetujuan'
                    : 'Audit Log'}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!activeRecord || !canExport}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh CSV
          </button>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1360px] px-6 py-6 space-y-6">
        {/* Contextual Disclaimer & Non-Production Notice */}
        <section className="flex flex-col gap-3 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-amber-700">
              {AEP_SYNTHETIC_BANNER} · {AEP_MSEL_TRAINING_DISCLAIMER}
            </p>
            <h1
              className="text-2xl font-bold tracking-tight text-slate-900"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", textWrap: 'balance' }}
            >
              Master Scenario Events List
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Pratinjau terisolasi non-produksi untuk penyusunan urutan kejadian, inject kontingensi, dependensi, dan persetujuan berjenjang (SoD).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap" htmlFor="actor-select">
              Aktor Simulasi
            </label>
            <select
              id="actor-select"
              value={actorUid}
              onChange={(e) => setActorUid(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SIMULATED_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.displayName} — {getRoleName(a.role)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleLoadManual}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Draf Manual
            </button>
            <button
              type="button"
              onClick={handleLoadFromGenerator}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-700 bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              Dari Generator
            </button>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-md border px-4 py-2.5 text-sm ${
              feedback.kind === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : feedback.kind === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Tutup pesan"
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Workspace Grid: Flat single-elevation sidebar + main canvas */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr] items-start">
          {/* MSEL List Sidebar */}
          <aside className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-xs font-semibold text-slate-700">
                Daftar MSEL Sintetis ({visibleRecords.length})
              </h2>
            </div>
            {visibleRecords.length === 0 ? (
              <div className="px-4 py-6 text-xs text-slate-500 space-y-2">
                <p>Tidak ada MSEL yang dapat diakses oleh peran {currentActor.roleName}.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visibleRecords.map((rec) => {
                  const isActive = activeRecord?.mselId === rec.mselId;
                  return (
                    <li key={rec.mselId}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(rec.mselId)}
                        className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                          isActive ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-semibold text-slate-900 truncate"
                            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
                          >
                            {rec.mselCode}
                          </span>
                          <span
                            className="text-xs text-slate-500 tabular-nums shrink-0"
                            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
                          >
                            v{rec.version}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700 line-clamp-1">
                          {rec.payload.title}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {AEP_MSEL_STATUS_LABELS[rec.status]} · {rec.confidentialityLevel} ·{' '}
                          <span className="tabular-nums">{rec.payload.events.length} event</span>
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Main Workspace */}
          {!activeRecord ? (
            <section className="rounded-lg border border-slate-200 bg-white p-8 text-center space-y-3">
              <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Tidak ada MSEL yang tersedia</h2>
              <p className="text-sm text-slate-600">
                Ganti aktor simulasi untuk mengakses MSEL berklasifikasi terbatas atau buat draf baru.
              </p>
            </section>
          ) : (
            <section className="rounded-lg border border-slate-200 bg-white">
              {/* Record Summary Header */}
              <div className="border-b border-slate-200 px-6 py-5 space-y-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-800">{activeRecord.mselCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Versi {activeRecord.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>{AEP_MSEL_STATUS_LABELS[activeRecord.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{AEP_MSEL_SOURCE_LABELS[activeRecord.payload.sourceType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeRecord.confidentialityLevel}</span>
                    </div>
                    <h2
                      className="text-lg font-bold text-slate-900"
                      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    >
                      {activeRecord.payload.title}
                    </h2>
                    <p className="text-sm text-slate-600 max-w-3xl">{activeRecord.payload.summary}</p>
                  </div>

                  {/* Quick metrics row - unboxed, tabular */}
                  <dl className="flex items-center gap-6 shrink-0 text-right">
                    <div>
                      <dt className="text-[11px] text-slate-500">Total Event</dt>
                      <dd className="text-lg font-semibold text-slate-900 tabular-nums font-mono">
                        {validation?.stats.totalEvents ?? 0}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">Kontingensi</dt>
                      <dd className="text-lg font-semibold text-slate-900 tabular-nums font-mono">
                        {validation?.stats.contingencyCount ?? 0}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">Durasi</dt>
                      <dd className="text-lg font-semibold text-slate-900 tabular-nums font-mono">
                        {activeRecord.payload.durationMinutes}m
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Inline Graph Validation Status */}
                {validation && (
                  <div className="text-xs text-slate-600 pt-1">
                    <span className={validation.valid ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>
                      {validation.valid ? 'Graf Dependensi Valid' : `Ditemukan ${validation.errors.length} Kesalahan Graf`}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      Urutan eksekusi: <span className="font-mono">{validation.orderedEventIds.join(' → ')}</span>
                    </span>
                  </div>
                )}

                {/* Mobile tab switcher */}
                <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1 md:hidden">
                  {(['timeline', 'dependencies', 'governance', 'audit'] as PreviewTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`rounded px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                        activeTab === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      {tab === 'timeline'
                        ? 'Timeline'
                        : tab === 'dependencies'
                          ? 'Dependensi'
                          : tab === 'governance'
                            ? 'Persetujuan'
                            : 'Audit'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab: Timeline & Injects */}
              {activeTab === 'timeline' && (
                <div className="space-y-6 p-6">
                  {/* Search & Filter Bar */}
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
                      {(
                        [
                          { id: 'all', label: 'Semua' },
                          { id: 'primary', label: 'Utama' },
                          { id: 'contingency', label: 'Kontingensi' },
                          { id: 'decision', label: 'Titik Keputusan' },
                        ] as Array<{ id: EventFilter; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEventFilter(opt.id)}
                          className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            eventFilter === opt.id
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full md:w-64">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari Event ID, pesan, instansi..."
                        className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>

                  {/* High-Density MSEL Table */}
                  <div className="overflow-x-auto border-y border-slate-200">
                    <table className="w-full min-w-[820px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <th className="px-3 py-2.5">Waktu</th>
                          <th className="px-3 py-2.5">Event</th>
                          <th className="px-3 py-2.5">Jenis &amp; Trigger</th>
                          <th className="px-3 py-2.5">Inject &amp; Tindakan Diharapkan</th>
                          <th className="px-3 py-2.5">Instansi / Dependensi</th>
                          <th className="px-3 py-2.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredEvents.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                              Tidak ada event yang cocok dengan filter pencarian.
                            </td>
                          </tr>
                        ) : (
                          filteredEvents.map((evt) => (
                            <tr key={evt.eventId} className="align-top hover:bg-slate-50/70">
                              <td className="px-3 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                {evt.simulatedTimeLabel}
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="font-mono font-semibold text-slate-900">{evt.eventId}</div>
                                <div className="text-[11px] text-slate-500">
                                  {AEP_CHRONOLOGY_PHASE_LABELS[evt.phase]}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <div className={evt.isContingency ? 'font-medium text-amber-800' : 'font-medium text-slate-800'}>
                                  {AEP_MSEL_EVENT_KIND_LABELS[evt.eventKind]}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {AEP_MSEL_TRIGGER_LABELS[evt.triggerType]} · {AEP_INJECT_CHANNEL_LABELS[evt.channel]}
                                </div>
                                {evt.contingencyForEventId && (
                                  <div className="mt-1 text-[11px] text-amber-700">
                                    Cadangan untuk <span className="font-mono">{evt.contingencyForEventId}</span>
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 max-w-md space-y-1">
                                <p className="text-slate-900">{evt.injectMessage}</p>
                                <p className="text-[11px] text-slate-600">
                                  Tindakan diharapkan: {evt.expectedActions.join(' · ')}
                                </p>
                              </td>
                              <td className="px-3 py-3 space-y-1">
                                <div className="text-slate-700">{evt.agencyCodes.join(', ')}</div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  Prasyarat: {evt.dependsOnEventIds.length > 0 ? evt.dependsOnEventIds.join(', ') : '—'}
                                </div>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveEvent(evt.eventId)}
                                  disabled={!canUpdate || activeRecord.status !== 'draft'}
                                  aria-label={`Hapus ${evt.eventId}`}
                                  className="inline-flex items-center rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Add Event Form */}
                  <form onSubmit={handleAddEvent} className="space-y-4 border-t border-slate-200 pt-5">
                    <h3 className="text-sm font-semibold text-slate-900">Tambah Event MSEL Baru</h3>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Event ID</span>
                        <input
                          required
                          value={newEventId}
                          onChange={(e) => setNewEventId(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Offset Menit (T+mm)</span>
                        <input
                          type="number"
                          min={0}
                          max={activeRecord.payload.durationMinutes}
                          required
                          value={newOffset}
                          onChange={(e) => setNewOffset(Number(e.target.value))}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono tabular-nums text-xs text-slate-900"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Fase</span>
                        <select
                          value={newPhase}
                          onChange={(e) => setNewPhase(e.target.value as AepChronologyPhase)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          {(Object.keys(AEP_CHRONOLOGY_PHASE_LABELS) as AepChronologyPhase[]).map((ph) => (
                            <option key={ph} value={ph}>
                              {AEP_CHRONOLOGY_PHASE_LABELS[ph]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Jenis Event</span>
                        <select
                          value={newKind}
                          onChange={(e) => setNewKind(e.target.value as AepMselEventKind)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          {(Object.keys(AEP_MSEL_EVENT_KIND_LABELS) as AepMselEventKind[]).map((k) => (
                            <option key={k} value={k}>
                              {AEP_MSEL_EVENT_KIND_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Tipe Trigger</span>
                        <select
                          value={newTriggerType}
                          onChange={(e) => setNewTriggerType(e.target.value as AepMselTriggerType)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          {(Object.keys(AEP_MSEL_TRIGGER_LABELS) as AepMselTriggerType[]).map((t) => (
                            <option key={t} value={t}>
                              {AEP_MSEL_TRIGGER_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Kanal Simulasi</span>
                        <select
                          value={newChannel}
                          onChange={(e) => setNewChannel(e.target.value as AepInjectChannel)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          {(Object.keys(AEP_INJECT_CHANNEL_LABELS) as AepInjectChannel[]).map((c) => (
                            <option key={c} value={c}>
                              {AEP_INJECT_CHANNEL_LABELS[c]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Dependensi Event</span>
                        <select
                          value={newDepId}
                          onChange={(e) => setNewDepId(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                        >
                          <option value="">(Tanpa dependensi)</option>
                          {activeRecord.payload.events.map((ev) => (
                            <option key={ev.eventId} value={ev.eventId}>
                              {ev.eventId} ({ev.simulatedTimeLabel})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Instansi Terkait</span>
                        <select
                          value={newAgency}
                          onChange={(e) => setNewAgency(e.target.value)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          {agencyOptions.map((ag) => (
                            <option key={ag.code} value={ag.code}>
                              {ag.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {newKind === 'contingency_inject' && (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-slate-700">Event Utama Rujukan Kontingensi</span>
                          <select
                            value={newContTarget}
                            onChange={(e) => setNewContTarget(e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                          >
                            {activeRecord.payload.events.map((ev) => (
                              <option key={ev.eventId} value={ev.eventId}>
                                {ev.eventId} ({ev.simulatedTimeLabel})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-slate-700">Kondisi Aktivasi Kontingensi</span>
                          <input
                            required
                            value={newContCond}
                            onChange={(e) => setNewContCond(e.target.value)}
                            className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                          />
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Kondisi Trigger</span>
                        <input
                          required
                          value={newTriggerCond}
                          onChange={(e) => setNewTriggerCond(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Pesan Inject (Sintetis)</span>
                        <input
                          required
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                        />
                      </label>
                    </div>

                    <div className="flex flex-col gap-3 md:flex-row md:items-end">
                      <label className="flex-1 space-y-1 text-xs">
                        <span className="font-medium text-slate-700">Expected Exercise Action</span>
                        <input
                          required
                          value={newAction}
                          onChange={(e) => setNewAction(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={!canUpdate || activeRecord.status !== 'draft'}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Tambahkan Event
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Tab: Dependencies & Contingency */}
              {activeTab === 'dependencies' && validation && (
                <div className="p-6 space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-slate-900">Urutan Eksekusi Topologis</h3>
                    <p className="font-mono text-xs text-slate-700">
                      {validation.orderedEventIds.join('  →  ')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 border-t border-slate-200 pt-5">
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-slate-800">
                        Kesalahan Validasi ({validation.errors.length})
                      </h4>
                      {validation.errors.length === 0 ? (
                        <p className="text-xs text-emerald-700">Tidak ada siklus, referensi hilang, atau konflik timeline.</p>
                      ) : (
                        <ul className="space-y-1 text-xs text-red-700">
                          {validation.errors.map((err, i) => (
                            <li key={i}>{err.code}: {err.message}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-slate-800">
                        Peringatan Perencanaan ({validation.warnings.length})
                      </h4>
                      {validation.warnings.length === 0 ? (
                        <p className="text-xs text-slate-600">Tidak ada peringatan.</p>
                      ) : (
                        <ul className="space-y-1 text-xs text-amber-800">
                          {validation.warnings.map((w, i) => (
                            <li key={i}>{w.code}: {w.message}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-5 space-y-2">
                    <h3 className="text-sm font-semibold text-slate-900">Daftar Contingency Inject</h3>
                    {activeRecord.payload.events.filter((ev) => ev.isContingency).length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada contingency inject pada MSEL ini.</p>
                    ) : (
                      <ul className="divide-y divide-slate-100 text-xs">
                        {activeRecord.payload.events
                          .filter((ev) => ev.isContingency)
                          .map((ev) => (
                            <li key={ev.eventId} className="py-3 space-y-1">
                              <div className="font-medium text-slate-900">
                                <span className="font-mono">{ev.eventId}</span> ({ev.simulatedTimeLabel}) → Cadangan untuk{' '}
                                <span className="font-mono">{ev.contingencyForEventId}</span>
                              </div>
                              <p className="text-slate-600">Kondisi aktivasi: {ev.contingencyActivationCondition}</p>
                              <p className="text-slate-700">{ev.injectMessage}</p>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Tab: Governance & Versioning */}
              {activeTab === 'governance' && (
                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900">Klasifikasi Kerahasiaan</h3>
                      <p className="text-xs text-slate-600">
                        L3_RESTRICTED dan L4_CONFIDENTIAL membatasi akses baca Evaluator/Auditor serta mewajibkan persetujuan pimpinan.
                      </p>
                      <select
                        value={activeRecord.confidentialityLevel}
                        disabled={!canUpdate || activeRecord.status !== 'draft'}
                        onChange={(e) => handleConfidentialityChange(e.target.value as ConfidentialityLevel)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:opacity-50"
                      >
                        <option value="L1_PUBLIC">L1_PUBLIC</option>
                        <option value="L2_INTERNAL">L2_INTERNAL</option>
                        <option value="L3_RESTRICTED">L3_RESTRICTED</option>
                        <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL</option>
                      </select>
                      <p className="text-[11px] text-slate-500">
                        Pembuat: {activeRecord.createdByName} · Persetujuan Pimpinan:{' '}
                        {activeRecord.requiresExecutiveApproval ? 'Wajib' : 'Standar'}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900">Alur Persetujuan (SoD)</h3>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleSubmit}
                          disabled={!canSubmit || activeRecord.status !== 'draft'}
                          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          Ajukan Tinjauan
                        </button>
                        <button
                          type="button"
                          onClick={handleNewVersion}
                          disabled={!canCreate || activeRecord.status !== 'approved'}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                        >
                          <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                          Buat Versi Baru
                        </button>
                      </div>

                      {activeRecord.status === 'in_review' && (
                        <div className="space-y-2 border-t border-slate-200 pt-3">
                          <input
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="Catatan tinjauan manusia (min. 3 karakter)..."
                            className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleReview('approved')}
                              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview('rejected')}
                              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Tolak
                            </button>
                          </div>
                        </div>
                      )}

                      {activeRecord.status === 'rejected' && (
                        <div className="flex gap-2 border-t border-slate-200 pt-3">
                          <input
                            value={reopenReason}
                            onChange={(e) => setReopenReason(e.target.value)}
                            placeholder="Alasan revisi..."
                            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={handleReopen}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Buka Ulang
                          </button>
                        </div>
                      )}

                      {activeRecord.status !== 'archived' && (
                        <div className="flex gap-2 border-t border-slate-200 pt-3">
                          <input
                            value={archiveReason}
                            onChange={(e) => setArchiveReason(e.target.value)}
                            placeholder="Alasan pengarsipan..."
                            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={handleArchive}
                            disabled={!canArchive}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            Arsipkan
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: Audit Log */}
              {activeTab === 'audit' && (
                <div className="p-6">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">Jejak Audit Pratinjau</h3>
                  <ul className="divide-y divide-slate-100 text-xs">
                    {auditLog.map((entry) => (
                      <li key={entry.id} className="flex flex-col gap-1 py-2.5 md:flex-row md:items-center md:justify-between">
                        <div>
                          <span className="font-mono font-medium text-slate-800">{entry.action}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-slate-700">{entry.detail}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap font-mono tabular-nums">
                          {entry.actor} · {entry.at.slice(11, 19)} UTC
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
