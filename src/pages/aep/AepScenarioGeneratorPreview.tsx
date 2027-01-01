import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Clock,
  Lock,
  Play,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AEP_CHRONOLOGY_PHASE_LABELS,
  AEP_COMPLEXITY_LABELS,
  AEP_TIME_OF_DAY_LABELS,
  AEP_WEATHER_LABELS,
  type AepScenarioTimeOfDay,
  type AepScenarioWeatherCondition,
} from '../../../shared/aepScenarioBuilder.ts';
import {
  AEP_AI_GENERATED_WATERMARK,
  AEP_GENERATED_STATUS_LABELS,
  AEP_INJECT_CHANNEL_LABELS,
  AEP_SYNTHETIC_PROVIDER_ID,
  AEP_TRAINING_AID_DISCLAIMER,
  AEP_UNCONFIGURED_PROVIDER_ID,
  buildDeterministicSyntheticDraft,
  hasAepGeneratorCapability,
  hasPromptInjectionSignal,
  isRestrictedGeneratedConfidentiality,
  type AepGeneratedDraftRecord,
  type AepScenarioProviderId,
} from '../../../shared/aepScenarioGenerator.ts';
import { SYNTHETIC_MASTER_CATALOG } from '../../../shared/aepSyntheticFixtures.ts';
import type { ScenarioComplexityLevel } from '../../../shared/aepMasterData.ts';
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

type PreviewTab = 'scenario' | 'chronology' | 'injects' | 'objectives' | 'audit';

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

export const AepScenarioGeneratorPreview: React.FC = () => {
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  // Default strictly to UnconfiguredAiProvider
  const [providerId, setProviderId] = useState<AepScenarioProviderId>(AEP_UNCONFIGURED_PROVIDER_ID);
  const [scenarioCode, setScenarioCode] = useState<string>('SCN-GEN-TTX-01');
  const [exerciseTypeCode, setExerciseTypeCode] = useState<string>('EXTYPE-TABLETOP');
  const [emergencyCategoryCode, setEmergencyCategoryCode] = useState<string>('CAT-AIRCRAFT');
  const [classificationCode, setClassificationCode] = useState<string>('SYNTH-CLS-STD-TTX');
  const [locationCode, setLocationCode] = useState<string>('SYNTH-LOC-TTX-ROOM');
  const [aircraftReferenceCode, setAircraftReferenceCode] = useState<string>('SYNTH-AC-NARROW');
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [complexityLevel, setComplexityLevel] = useState<ScenarioComplexityLevel>('basic');
  const [timeOfDay, setTimeOfDay] = useState<AepScenarioTimeOfDay>('day');
  const [weatherCondition, setWeatherCondition] =
    useState<AepScenarioWeatherCondition>('clear_optimum');
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>([
    'SYNTH-AG-ARFF',
    'SYNTH-AG-ATS',
  ]);
  const [titleHint, setTitleHint] = useState<string>('Koordinasi Notifikasi Awal');
  const [focusAreaNote, setFocusAreaNote] = useState<string>('');

  const [drafts, setDrafts] = useState<AepGeneratedDraftRecord[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PreviewTab>('scenario');
  const [reviewComment, setReviewComment] = useState<string>('');
  const [archiveReason, setArchiveReason] = useState<string>('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'warning' | 'error'; message: string } | null>(null);
  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([]);

  const activeActor = useMemo(() => {
    const found = SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0];
    return {
      ...found,
      permissions: getRolePermissions(found.role),
      roleName: getRoleName(found.role),
    };
  }, [actorUid]);

  const canGenerate = hasAepGeneratorCapability(activeActor, 'aep.generator.generate');
  const canSubmit = hasAepGeneratorCapability(activeActor, 'aep.generator.submit');
  const canApprove = hasAepGeneratorCapability(activeActor, 'aep.generator.approve');
  const canApproveExecutive = hasAepGeneratorCapability(activeActor, 'aep.generator.approve_executive');
  const canArchive = hasAepGeneratorCapability(activeActor, 'aep.generator.archive');
  const canReadRestricted = hasAepGeneratorCapability(activeActor, 'aep.generator.restricted_read');

  const visibleDrafts = useMemo(
    () =>
      drafts.filter(
        (d) =>
          !isRestrictedGeneratedConfidentiality(d.confidentialityLevel) || canReadRestricted
      ),
    [drafts, canReadRestricted]
  );

  const selectedDraft = useMemo(
    () => visibleDrafts.find((d) => d.generationId === selectedDraftId) ?? visibleDrafts[0] ?? null,
    [visibleDrafts, selectedDraftId]
  );

  const logAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      {
        id: makeShortId('aud'),
        at: nowIso(),
        actor: `${activeActor.displayName} (${activeActor.roleName})`,
        action,
        detail,
      },
      ...prev,
    ]);
  };

  const toggleAgency = (code: string) => {
    setSelectedAgencies((prev) => {
      if (prev.includes(code)) {
        if (prev.length <= 1) return prev;
        return prev.filter((c) => c !== code);
      }
      return [...prev, code];
    });
  };

  const handleGenerate = () => {
    setFeedback(null);
    if (!canGenerate) {
      logAudit('Akses Ditolak', 'Percobaan menjalankan generator tanpa izin.');
      setFeedback({ kind: 'error', message: 'Peran aktif tidak memiliki kewenangan menjalankan Scenario Generator.' });
      return;
    }

    if (hasPromptInjectionSignal(titleHint) || hasPromptInjectionSignal(focusAreaNote)) {
      logAudit('Prompt Injection Diblokir', `Kode ${scenarioCode.toUpperCase()} ditolak karena pola instruksi mencurigakan.`);
      setFeedback({
        kind: 'error',
        message: 'Input ditolak (PROMPT_INJECTION_DETECTED): mengandung pola instruksi yang melanggar batas keamanan.',
      });
      return;
    }

    if (providerId === AEP_UNCONFIGURED_PROVIDER_ID) {
      logAudit('Generator Diblokir (Default)', 'UnconfiguredAiProvider — BLOCKED_NO_APPROVED_PROVIDER (0 panggilan API eksternal).');
      setFeedback({
        kind: 'warning',
        message:
          'BLOCKED_PROVIDER_APPROVAL_REQUIRED: UnconfiguredAiProvider adalah default. Tidak ada API AI eksternal yang aktif (USD 0). Pilih DeterministicSyntheticProvider untuk menghasilkan draf sintetis.',
      });
      return;
    }

    const cls = SYNTHETIC_MASTER_CATALOG.classifications.find((c) => c.code === classificationCode);
    if (cls && !cls.allowedExerciseTypeCodes.includes(exerciseTypeCode)) {
      setFeedback({
        kind: 'error',
        message: `Jenis latihan "${exerciseTypeCode}" tidak diizinkan oleh klasifikasi "${classificationCode}".`,
      });
      return;
    }

    const cat = SYNTHETIC_MASTER_CATALOG.emergencyCategories.find(
      (c) => c.code === emergencyCategoryCode
    );
    const derivedConf =
      cls?.confidentialityLevel === 'L3_RESTRICTED' ||
      cat?.confidentialityLevel === 'L3_RESTRICTED'
        ? 'L3_RESTRICTED'
        : 'L2_INTERNAL';

    const req = {
      scenarioCode: scenarioCode.trim().toUpperCase() || 'SCN-GEN-01',
      exerciseTypeCode,
      emergencyCategoryCode,
      classificationCode,
      locationCode,
      aircraftReferenceCode: aircraftReferenceCode || null,
      durationMinutes: Math.max(20, Math.min(1440, durationMinutes)),
      complexityLevel,
      timeOfDay,
      weatherCondition,
      agencyCodes: selectedAgencies,
      titleHint: titleHint.trim() || undefined,
      focusAreaNote: focusAreaNote.trim() || undefined,
      providerId: AEP_SYNTHETIC_PROVIDER_ID as AepScenarioProviderId,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      allowExternalAi: false,
    };

    const bundle = buildDeterministicSyntheticDraft(req);
    if (!bundle.proposedScenarioPayload) return;

    const now = nowIso();
    const generationId = makeShortId('aep_gen');
    const record: AepGeneratedDraftRecord = {
      generationId,
      scenarioCode: req.scenarioCode,
      airportCode: 'CGK',
      confidentialityLevel: derivedConf,
      requiresExecutiveApproval: Boolean(cls?.requiresExecutiveApproval),
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: AEP_AI_GENERATED_WATERMARK,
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
      requestSnapshot: req,
      proposedScenarioPayload: bundle.proposedScenarioPayload,
      proposedInjects: bundle.proposedInjects,
      proposedObjectives: bundle.proposedObjectives,
      proposedEvaluationCriteria: bundle.proposedEvaluationCriteria,
      inputDigestSha256: `preview_in_${makeShortId('h')}`,
      outputDigestSha256: `preview_out_${makeShortId('h')}`,
      status: 'generated_draft',
      promotedScenarioId: null,
      createdByUid: activeActor.uid,
      createdByName: activeActor.displayName,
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

    setDrafts((prev) => [record, ...prev]);
    setSelectedDraftId(generationId);
    setActiveTab('scenario');
    logAudit(
      'Draf Sintetis Dibuat',
      `${record.scenarioCode} (${record.confidentialityLevel}) — ${bundle.proposedInjects.length} usulan inject, 0 panggilan API AI.`
    );
    setFeedback({
      kind: 'success',
      message: `Draf ${record.scenarioCode} dihasilkan oleh DeterministicSyntheticProvider. Wajib ditinjau dan disetujui manusia (SoD).`,
    });
  };

  const handleSubmit = () => {
    if (!selectedDraft || !canSubmit) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.generationId === selectedDraft.generationId
          ? { ...d, status: 'in_review', submittedByUid: activeActor.uid, submittedAt: nowIso(), updatedAt: nowIso() }
          : d
      )
    );
    logAudit('Ajukan Tinjauan', `${selectedDraft.scenarioCode} dikirim ke antrean tinjauan manusia.`);
    setFeedback({ kind: 'success', message: `${selectedDraft.scenarioCode} diajukan untuk tinjauan independen.` });
  };

  const handleReview = (decision: 'approved' | 'rejected') => {
    if (!selectedDraft) return;
    if (!canApprove) {
      setFeedback({ kind: 'error', message: 'Peran aktif tidak memiliki kewenangan menyetujui/menolak.' });
      return;
    }
    if (selectedDraft.requiresExecutiveApproval && !canApproveExecutive) {
      setFeedback({ kind: 'error', message: 'Klasifikasi ini mewajibkan persetujuan pimpinan (Department Head / Admin).' });
      return;
    }
    if (
      selectedDraft.createdByUid === activeActor.uid ||
      selectedDraft.submittedByUid === activeActor.uid
    ) {
      logAudit('SoD Ditolak', `Self-approval pada ${selectedDraft.scenarioCode} diblokir.`);
      setFeedback({
        kind: 'error',
        message: 'Pemisahan tugas (SoD): pembuat atau pengaju tidak dapat menyetujui/menolak drafnya sendiri.',
      });
      return;
    }
    if (reviewComment.trim().length < 3) {
      setFeedback({ kind: 'error', message: 'Catatan tinjauan minimal 3 karakter.' });
      return;
    }

    const promotedId = decision === 'approved' ? makeShortId('aep_scn_promo') : null;
    setDrafts((prev) =>
      prev.map((d) =>
        d.generationId === selectedDraft.generationId
          ? {
              ...d,
              status: decision === 'approved' ? 'approved_promoted' : 'rejected',
              promotedScenarioId: promotedId,
              reviewedByUid: activeActor.uid,
              reviewedByName: activeActor.displayName,
              reviewedAt: nowIso(),
              reviewComment: reviewComment.trim(),
              updatedAt: nowIso(),
            }
          : d
      )
    );
    logAudit(
      decision === 'approved' ? 'Setujui & Promosikan' : 'Tolak Draf',
      decision === 'approved'
        ? `${selectedDraft.scenarioCode} dipromosikan sebagai draf Scenario Builder (${promotedId}).`
        : `${selectedDraft.scenarioCode} ditolak: ${reviewComment.trim()}`
    );
    setReviewComment('');
    setFeedback({
      kind: 'success',
      message:
        decision === 'approved'
          ? `Disetujui & dipromosikan ke Scenario Builder sebagai draf (${promotedId}).`
          : 'Draf ditolak dan dikunci.',
    });
  };

  const handleArchive = () => {
    if (!selectedDraft || !canArchive || archiveReason.trim().length < 3) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.generationId === selectedDraft.generationId
          ? {
              ...d,
              status: 'archived',
              archivedByUid: activeActor.uid,
              archivedAt: nowIso(),
              archiveReason: archiveReason.trim(),
              updatedAt: nowIso(),
            }
          : d
      )
    );
    logAudit('Arsipkan', `${selectedDraft.scenarioCode}: ${archiveReason.trim()}`);
    setArchiveReason('');
    setFeedback({ kind: 'success', message: `${selectedDraft.scenarioCode} diarsipkan (immutable).` });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-8 border-b border-[#E2E8F0] bg-white px-6">
        <span className="font-display text-base font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0">
          ARFF CORE
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#475467]">
          <span className="font-semibold text-[#101828] whitespace-nowrap shrink-0">
            AI Scenario Generator
          </span>
          <span className="text-[#94A3B8]" aria-hidden="true">/</span>
          <span className="whitespace-nowrap shrink-0">Pratinjau Terisolasi</span>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="gen-sim-role" className="hidden sm:inline text-xs text-[#667085] whitespace-nowrap">
            Peran simulasi
          </label>
          <select
            id="gen-sim-role"
            value={actorUid}
            onChange={(e) => {
              setActorUid(e.target.value);
              setFeedback(null);
            }}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#101828]"
          >
            {SIMULATED_ACTORS.map((a) => (
              <option key={a.uid} value={a.uid}>
                {getRoleName(a.role)}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="border-b border-[#E2E8F0] bg-[#FEF3C7]/60 px-6 py-2.5 text-xs text-[#78350F]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Non-Production Synthetic Only
          </span>
          <span aria-hidden="true">·</span>
          <span>{AEP_TRAINING_AID_DISCLAIMER}</span>
          <span aria-hidden="true">·</span>
          <span>Default: UnconfiguredAiProvider (USD 0)</span>
        </div>
      </div>

      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 p-4 md:p-6 lg:grid-cols-[360px_1fr]">
        {/* Configuration Panel */}
        <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 self-start">
          <div>
            <h1 className="font-display text-base font-bold text-[#101828]">
              Parameter Generator
            </h1>
            <p className="mt-0.5 text-xs text-[#667085]">
              Seluruh opsi mengacu pada Master Data Increment 01 (SYNTHETIC).
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Penyedia (Provider)</label>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as AepScenarioProviderId)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              <option value={AEP_UNCONFIGURED_PROVIDER_ID}>
                UnconfiguredAiProvider (Default — Diblokir)
              </option>
              <option value={AEP_SYNTHETIC_PROVIDER_ID}>
                DeterministicSyntheticProvider (Template Sintetis)
              </option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#344054]">Kode Skenario</label>
              <input
                type="text"
                value={scenarioCode}
                onChange={(e) => setScenarioCode(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054]">Durasi (mnt)</label>
              <input
                type="number"
                min={20}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 font-mono text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Jenis Latihan</label>
            <select
              value={exerciseTypeCode}
              onChange={(e) => setExerciseTypeCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              {SYNTHETIC_MASTER_CATALOG.exerciseTypes.map((o) => (
                <option key={o.code} value={o.code}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Kategori Darurat</label>
            <select
              value={emergencyCategoryCode}
              onChange={(e) => setEmergencyCategoryCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              {SYNTHETIC_MASTER_CATALOG.emergencyCategories.map((o) => (
                <option key={o.code} value={o.code}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Klasifikasi & Kerahasiaan</label>
            <select
              value={classificationCode}
              onChange={(e) => setClassificationCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              {SYNTHETIC_MASTER_CATALOG.classifications.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label} ({o.confidentialityLevel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Lokasi Simulasi</label>
            <select
              value={locationCode}
              onChange={(e) => setLocationCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              {SYNTHETIC_MASTER_CATALOG.locations.map((o) => (
                <option key={o.code} value={o.code}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Referensi Pesawat</label>
            <select
              value={aircraftReferenceCode}
              onChange={(e) => setAircraftReferenceCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              <option value="">Non-Aircraft</option>
              {SYNTHETIC_MASTER_CATALOG.aircraftReferences.map((o) => (
                <option key={o.code} value={o.code}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#344054]">Kompleksitas</label>
              <select
                value={complexityLevel}
                onChange={(e) => setComplexityLevel(e.target.value as ScenarioComplexityLevel)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
              >
                {(['basic', 'intermediate', 'advanced'] as const).map((lvl) => (
                  <option key={lvl} value={lvl}>{AEP_COMPLEXITY_LABELS[lvl]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054]">Periode Hari</label>
              <select
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as AepScenarioTimeOfDay)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
              >
                {(Object.keys(AEP_TIME_OF_DAY_LABELS) as AepScenarioTimeOfDay[]).map((k) => (
                  <option key={k} value={k}>{AEP_TIME_OF_DAY_LABELS[k]}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Kondisi Cuaca</label>
            <select
              value={weatherCondition}
              onChange={(e) => setWeatherCondition(e.target.value as AepScenarioWeatherCondition)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
            >
              {(Object.keys(AEP_WEATHER_LABELS) as AepScenarioWeatherCondition[]).map((k) => (
                <option key={k} value={k}>{AEP_WEATHER_LABELS[k]}</option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#344054]">Instansi Sintetis</span>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {SYNTHETIC_MASTER_CATALOG.agencies.map((ag) => (
                <label key={ag.code} className="flex items-center gap-2 text-xs text-[#344054]">
                  <input
                    type="checkbox"
                    checked={selectedAgencies.includes(ag.code)}
                    onChange={() => toggleAgency(ag.code)}
                  />
                  <span>{ag.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Petunjuk Judul (Pasif)</label>
            <input
              type="text"
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Fokus Latihan (Opsional)</label>
            <textarea
              rows={2}
              value={focusAreaNote}
              onChange={(e) => setFocusAreaNote(e.target.value)}
              placeholder="Catatan fokus latihan (diperlakukan sebagai data pasif)..."
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] p-2.5 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={!canGenerate}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#164E78] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            Hasilkan Draf Skenario
          </button>

          {!canReadRestricted && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-[#667085]">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Draf L3_RESTRICTED disembunyikan untuk peran ini.
            </p>
          )}
        </section>

        {/* Output & Review Workspace */}
        <section className="flex min-w-0 flex-col gap-5">
          {feedback && (
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
                feedback.kind === 'success'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : feedback.kind === 'warning'
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <span className="inline-flex items-start gap-2">
                {feedback.kind === 'warning' && <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />}
                {feedback.message}
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Tutup pesan"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Queue Selector */}
          {visibleDrafts.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {visibleDrafts.map((d) => {
                const active = selectedDraft?.generationId === d.generationId;
                return (
                  <button
                    key={d.generationId}
                    type="button"
                    onClick={() => setSelectedDraftId(d.generationId)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#008B8B] bg-[#E6F8F7] text-[#0B1F3A]'
                        : 'border-[#E2E8F0] bg-white text-[#475467] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="font-mono font-semibold">{d.scenarioCode}</span>
                    <span className="mx-1.5 text-[#94A3B8]">·</span>
                    <span>{AEP_GENERATED_STATUS_LABELS[d.status]}</span>
                  </button>
                );
              })}
            </div>
          )}

          {!selectedDraft ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Belum Ada Draf Dihasilkan
              </h2>
              <p className="mx-auto mt-1.5 max-w-[52ch] text-sm text-[#667085]">
                Penyedia default adalah <span className="font-mono text-[#101828]">UnconfiguredAiProvider</span> (diblokir tanpa API AI eksternal). Pilih <span className="font-mono text-[#101828]">DeterministicSyntheticProvider</span> pada panel kiri untuk menghasilkan draf skenario sintetis, kronologi, usulan inject, tujuan, dan kriteria evaluasi.
              </p>
            </div>
          ) : (
            <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white">
              {/* Watermark & Summary */}
              <div className="border-b border-[#E2E8F0] p-5 md:p-6">
                <p className="text-[11px] font-semibold text-[#92400E]">
                  {selectedDraft.aiDisclosure.watermark}
                </p>
                <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                      <span className="font-mono font-medium text-[#164E78]">
                        {selectedDraft.scenarioCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{AEP_GENERATED_STATUS_LABELS[selectedDraft.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedDraft.confidentialityLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span>SYNTHETIC</span>
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-[#101828] [text-wrap:balance]">
                      {selectedDraft.proposedScenarioPayload.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#475467] max-w-[70ch]">
                      {selectedDraft.proposedScenarioPayload.summary}
                    </p>
                    {selectedDraft.promotedScenarioId && (
                      <p className="mt-2 text-xs font-medium text-[#065F46]">
                        Dipromosikan ke Scenario Builder sebagai draf: <span className="font-mono">{selectedDraft.promotedScenarioId}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {selectedDraft.status === 'generated_draft' && canSubmit && (
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#008B8B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#006B6B] whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Ajukan Tinjauan
                      </button>
                    )}
                  </div>
                </div>

                {selectedDraft.status === 'in_review' && (
                  <div className="mt-4 flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#101828]">
                        Tinjauan Manusia & Promosi (SoD: pembuat ≠ penyetuju)
                      </span>
                      <span className="text-[#667085]">
                        {selectedDraft.requiresExecutiveApproval
                          ? 'Wajib Department Head / Admin'
                          : 'Safety / Department Head / Admin'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Catatan tinjauan (min. 3 karakter)..."
                        className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleReview('approved')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#047857] whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Setujui & Promosikan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview('rejected')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                )}

                {selectedDraft.status !== 'archived' && selectedDraft.status !== 'in_review' && canArchive && (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={archiveReason}
                      onChange={(e) => setArchiveReason(e.target.value)}
                      placeholder="Alasan pengarsipan (opsional)..."
                      className="h-8 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleArchive}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475467] hover:bg-[#F8FAFC] whitespace-nowrap"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Arsipkan
                    </button>
                  </div>
                )}
              </div>

              {/* Tabs */}
              <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2">
                {([
                  ['scenario', 'Draf Skenario'],
                  ['chronology', 'Kronologi'],
                  ['injects', 'Usulan Inject'],
                  ['objectives', 'Objectives & Kriteria'],
                  ['audit', 'Audit & Disclosure'],
                ] as [PreviewTab, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={activeTab === id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === id
                        ? 'bg-white text-[#0B1F3A] shadow-sm'
                        : 'text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-5 md:p-6">
                {activeTab === 'scenario' && (
                  <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-[#667085]">Jenis & Klasifikasi</span>
                      <p className="mt-0.5 font-mono font-medium text-[#101828]">
                        {selectedDraft.proposedScenarioPayload.exerciseTypeCode} · {selectedDraft.proposedScenarioPayload.classificationCode}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#667085]">Kategori & Fase Siaga</span>
                      <p className="mt-0.5 font-mono font-medium text-[#101828]">
                        {selectedDraft.proposedScenarioPayload.emergencyCategoryCode} · {selectedDraft.proposedScenarioPayload.alertPhase}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#667085]">Lokasi & Pesawat (Sintetis)</span>
                      <p className="mt-0.5 font-mono font-medium text-[#101828]">
                        {selectedDraft.proposedScenarioPayload.locationCode} · {selectedDraft.proposedScenarioPayload.aircraftReferenceCode ?? 'Non-Aircraft'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#667085]">Durasi, Waktu & Cuaca</span>
                      <p className="mt-0.5 font-medium text-[#101828] tabular-nums">
                        {selectedDraft.proposedScenarioPayload.durationMinutes} mnt · {selectedDraft.proposedScenarioPayload.simulatedLocalTime} · {AEP_WEATHER_LABELS[selectedDraft.proposedScenarioPayload.weatherCondition]}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[#667085]">Kondisi Awal</span>
                      <p className="mt-0.5 text-[#344054]">
                        {selectedDraft.proposedScenarioPayload.initialConditions}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[#667085]">Batasan Keselamatan</span>
                      <p className="mt-0.5 text-[#344054]">
                        {selectedDraft.proposedScenarioPayload.safetyBoundariesNote}
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'chronology' && (
                  <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                    {selectedDraft.proposedScenarioPayload.chronology.map((st) => (
                      <div key={st.stepId} className="grid grid-cols-1 gap-2 p-4 text-xs md:grid-cols-[110px_1fr]">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#164E78] tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          T+{st.offsetMinutes} mnt
                        </span>
                        <div>
                          <p className="font-semibold text-[#101828]">
                            {st.title} <span className="font-normal text-[#667085]">· {AEP_CHRONOLOGY_PHASE_LABELS[st.phase]}</span>
                          </p>
                          <p className="mt-0.5 text-[#475467]">{st.description}</p>
                          <p className="mt-1 text-[11px] text-[#667085]">
                            Peran: {st.responsibleRoleCode} · {st.expectedCoordinationNote}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'injects' && (
                  <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                    {selectedDraft.proposedInjects.map((inj) => (
                      <div key={inj.injectCode} className="p-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#164E78] tabular-nums">
                            {inj.injectCode} · T+{inj.offsetMinutes} mnt
                          </span>
                          <span className="text-[11px] text-[#667085]">
                            {AEP_INJECT_CHANNEL_LABELS[inj.channel]} · SYNTHETIC
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-[#101828]">{inj.eventSummary}</p>
                        <p className="mt-0.5 text-[#475467]">Tindakan diharapkan: {inj.expectedAction}</p>
                        <p className="mt-1 text-[11px] text-[#667085]">
                          Dari: {inj.fromRoleCode} · Kepada: {inj.toAgencyCodes.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === 'objectives' && (
                  <div className="flex flex-col gap-5 text-xs">
                    <div>
                      <h3 className="font-semibold text-[#101828]">Usulan Training Objectives</h3>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {selectedDraft.proposedObjectives.map((obj) => (
                          <div key={obj.objectiveCode} className="p-3.5">
                            <p className="font-semibold text-[#101828]">{obj.label}</p>
                            <p className="mt-0.5 text-[#475467]">{obj.rationale}</p>
                            <p className="mt-1 text-[11px] text-[#667085]">
                              {obj.objectiveCode} · {obj.verificationStatus}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#101828]">Usulan Kriteria Evaluasi</h3>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {selectedDraft.proposedEvaluationCriteria.map((crit) => (
                          <div key={crit.criteriaCode} className="p-3.5">
                            <p className="font-semibold text-[#101828]">{crit.label}</p>
                            <p className="mt-0.5 text-[11px] text-[#667085]">
                              {crit.criteriaCode} · {crit.verificationStatus}
                            </p>
                            {crit.benchmarkNote && (
                              <p className="mt-1 text-[#475467]">{crit.benchmarkNote}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'audit' && (
                  <div className="flex flex-col gap-5 text-xs">
                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
                      <div>
                        <span className="text-[#667085]">Provider & Model</span>
                        <p className="mt-0.5 font-mono text-[#101828]">
                          {selectedDraft.aiDisclosure.providerId} · {selectedDraft.aiDisclosure.modelIdentifier}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#667085]">Panggilan API Eksternal</span>
                        <p className="mt-0.5 font-mono text-[#065F46]">
                          false (0 biaya / USD 0)
                        </p>
                      </div>
                      <div>
                        <span className="text-[#667085]">Versi Template</span>
                        <p className="mt-0.5 font-mono text-[#101828]">
                          {selectedDraft.aiDisclosure.templateVersion}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#667085]">Persetujuan Manusia Wajib</span>
                        <p className="mt-0.5 font-medium text-[#101828]">Ya (SoD maker ≠ checker)</p>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold text-[#101828]">Jejak Audit Sesi Pratinjau</h3>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {auditLog.length === 0 ? (
                          <p className="p-4 text-[#667085]">Belum ada kejadian audit pada sesi ini.</p>
                        ) : (
                          auditLog.map((entry) => (
                            <div key={entry.id} className="px-4 py-2.5">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold text-[#101828]">{entry.action}</span>
                                <span className="font-mono text-[11px] text-[#667085] tabular-nums">
                                  {entry.at.slice(0, 19).replace('T', ' ')}Z
                                </span>
                              </div>
                              <p className="mt-0.5 text-[#475467]">
                                {entry.actor} — {entry.detail}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AepScenarioGeneratorPreview;
