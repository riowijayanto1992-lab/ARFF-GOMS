import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  ChevronRight,
  Clock,
  CopyPlus,
  Download,
  FileText,
  History,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  AEP_AGENCY_PARTICIPATION_LABELS,
  AEP_ALERT_PHASE_LABELS,
  AEP_CHRONOLOGY_PHASE_LABELS,
  AEP_COMPLEXITY_LABELS,
  AEP_SCENARIO_AI_DISABLED_NOTICE,
  AEP_SCENARIO_STATUS_LABELS,
  AEP_SYNTHETIC_BANNER,
  AEP_TIME_OF_DAY_LABELS,
  AEP_WEATHER_LABELS,
  hasAepScenarioCapability,
  isRestrictedScenarioConfidentiality,
  neutraliseCsvCell,
  validateChronology,
  type AepAgencyParticipationRole,
  type AepChronologyPhase,
  type AepChronologyStep,
  type AepScenarioAlertPhase,
  type AepScenarioTimeOfDay,
  type AepScenarioVersionRecord,
  type AepScenarioWeatherCondition,
  type AepScenarioWorkflowStatus,
} from '../../../shared/aepScenarioBuilder.ts';
import {
  SYNTHETIC_MASTER_CATALOG,
  buildSyntheticScenarioSeeds,
} from '../../../shared/aepSyntheticFixtures.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';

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

type BuilderSection =
  | 'identity'
  | 'emergency'
  | 'location'
  | 'chronology'
  | 'resources'
  | 'evaluation'
  | 'history';

interface PreviewAuditEntry {
  id: string;
  at: string;
  actorName: string;
  role: RoleCode;
  action: string;
  scenarioCode: string;
  detail: string;
}

const STATUS_TEXT_COLOR: Record<AepScenarioWorkflowStatus, string> = {
  draft: 'text-[#475467]',
  in_review: 'text-[#B45309]',
  approved: 'text-[#047857]',
  rejected: 'text-[#B91C1C]',
  superseded: 'text-[#64748B]',
  archived: 'text-[#475467]',
};

const SECTION_TABS: readonly { id: BuilderSection; label: string }[] = [
  { id: 'identity', label: '1. Identitas & Tujuan' },
  { id: 'emergency', label: '2. Darurat & Pesawat' },
  { id: 'location', label: '3. Lokasi & Cuaca' },
  { id: 'chronology', label: '4. Kronologi' },
  { id: 'resources', label: '5. Instansi & Sumber Daya' },
  { id: 'evaluation', label: '6. Durasi & Evaluasi' },
  { id: 'history', label: 'Riwayat & Audit' },
];

function nowIso(): string {
  return new Date().toISOString();
}

function makeShortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const AepScenarioBuilderPreview: React.FC = () => {
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [scenarios, setScenarios] = useState<AepScenarioVersionRecord[]>(() =>
    buildSyntheticScenarioSeeds()
  );
  const [selectedId, setSelectedId] = useState<string>(() => buildSyntheticScenarioSeeds()[0].scenarioId);
  const [activeSection, setActiveSection] = useState<BuilderSection>('identity');
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | AepScenarioWorkflowStatus>('all');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [newVersionNote, setNewVersionNote] = useState<string>('');
  const [archiveReason, setArchiveReason] = useState<string>('');
  const [showNewVersionPanel, setShowNewVersionPanel] = useState<boolean>(false);
  const [showArchivePanel, setShowArchivePanel] = useState<boolean>(false);
  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([
    {
      id: 'aud_init_1',
      at: '2026-12-28T00:00:00.000Z',
      actorName: 'Synthetic Baseline Maker',
      role: 'exercise_controller',
      action: 'Seed Sintetis Awal',
      scenarioCode: 'SCN-SYNTH-TTX-01',
      detail: 'Memuat 2 skenario sintetis non-produksi (Increment 02 Preview).',
    },
  ]);

  const activeActor = useMemo(() => {
    const found = SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0];
    return {
      ...found,
      permissions: getRolePermissions(found.role),
      roleName: getRoleName(found.role),
    };
  }, [actorUid]);

  const canCreate = hasAepScenarioCapability(activeActor, 'aep.scenario.create');
  const canEditDraft = hasAepScenarioCapability(activeActor, 'aep.scenario.edit_draft');
  const canSubmit = hasAepScenarioCapability(activeActor, 'aep.scenario.submit');
  const canApprove = hasAepScenarioCapability(activeActor, 'aep.scenario.approve');
  const canApproveExecutive = hasAepScenarioCapability(activeActor, 'aep.scenario.approve_executive');
  const canArchive = hasAepScenarioCapability(activeActor, 'aep.scenario.archive');
  const canExport = hasAepScenarioCapability(activeActor, 'aep.scenario.export');
  const canReadRestricted = hasAepScenarioCapability(activeActor, 'aep.scenario.restricted_read');

  const visibleScenarios = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scenarios
      .filter((s) => {
        if (isRestrictedScenarioConfidentiality(s.confidentialityLevel) && !canReadRestricted) {
          return false;
        }
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (q) {
          const hay = `${s.scenarioCode} ${s.title} ${s.summary}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.scenarioCode.localeCompare(b.scenarioCode) || b.versionNumber - a.versionNumber);
  }, [scenarios, canReadRestricted, statusFilter, search]);

  const selected = useMemo(
    () => visibleScenarios.find((s) => s.scenarioId === selectedId) ?? visibleScenarios[0] ?? null,
    [visibleScenarios, selectedId]
  );

  const isEditable = Boolean(
    selected && canEditDraft && (selected.status === 'draft' || selected.status === 'rejected')
  );

  const versionHistory = useMemo(() => {
    if (!selected) return [];
    return scenarios
      .filter((s) => s.versionGroupId === selected.versionGroupId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }, [scenarios, selected]);

  const chronologyCheck = useMemo(() => {
    if (!selected) return { valid: true, errors: [] as readonly string[] };
    return validateChronology(selected.chronology, selected.durationMinutes);
  }, [selected]);

  const pushAudit = (action: string, scenarioCode: string, detail: string) => {
    setAuditLog((prev) => [
      {
        id: makeShortId('aud'),
        at: nowIso(),
        actorName: activeActor.displayName,
        role: activeActor.role,
        action,
        scenarioCode,
        detail,
      },
      ...prev,
    ]);
  };

  const notify = (kind: 'success' | 'error', message: string) => {
    setFeedback({ kind, message });
  };

  const updateSelected = (updater: (prev: AepScenarioVersionRecord) => AepScenarioVersionRecord) => {
    if (!selected || !isEditable) return;
    setScenarios((prev) =>
      prev.map((s) => {
        if (s.scenarioId !== selected.scenarioId) return s;
        return {
          ...updater(s),
          draftRevision: s.draftRevision + 1,
          updatedAt: nowIso(),
        };
      })
    );
  };

  const handleCreateBlankDraft = () => {
    if (!canCreate) {
      notify('error', 'Peran aktif tidak memiliki kewenangan membuat draf skenario.');
      return;
    }
    const idx = scenarios.length + 1;
    const code = `SCN-SYNTH-DRAFT-${String(idx).padStart(2, '0')}`;
    const newId = makeShortId('aep_scn');
    const now = nowIso();
    const draft: AepScenarioVersionRecord = {
      scenarioId: newId,
      versionGroupId: makeShortId('aep_grp'),
      versionNumber: 1,
      draftRevision: 1,
      parentScenarioId: null,
      supersedesScenarioId: null,
      changeSummary: 'Draf skenario sintetis baru dibuat pada pratinjau terisolasi.',
      scenarioCode: code,
      title: `Draf Skenario Latihan Sintetis ${idx} [SYNTHETIC]`,
      summary: 'Ringkasan skenario latihan sintetis untuk keperluan perencanaan non-produksi.',
      exerciseTypeCode: 'EXTYPE-TABLETOP',
      classificationCode: 'SYNTH-CLS-STD-TTX',
      objectiveCodes: ['SYNTH-OBJ-NOTIF'],
      sourceReferences: [
        {
          refCode: 'ICAO-DOC-9137-P7',
          title: 'ICAO Doc 9137 Part 7 — Tabletop Exercise',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          citationNote: 'Referensi publik terverifikasi.',
        },
      ],
      emergencyCategoryCode: 'CAT-AIRCRAFT',
      alertPhase: 'local_standby',
      aircraftReferenceCode: 'SYNTH-AC-NARROW',
      syntheticHazardNotes: 'Placeholder sintetis (bukan data resmi armada CGK).',
      locationCode: 'SYNTH-LOC-TTX-ROOM',
      simulatedDateLabel: 'Tanggal Latihan Sintetis (H+0)',
      simulatedLocalTime: '09:00',
      timeOfDay: 'day',
      weatherCondition: 'clear_optimum',
      visibilityNote: 'Optimum sintetis.',
      windNote: 'Tenang sintetis.',
      initialConditions: 'Seluruh aktivitas berlangsung dalam ruang simulasi non-operasional.',
      chronology: [
        {
          stepId: makeShortId('step'),
          sequenceNo: 1,
          offsetMinutes: 0,
          phase: 'notifikasi',
          title: 'Pemicu Awal Simulasi',
          description: 'Pengendali menyampaikan pesan awal skenario sintetis.',
          responsibleRoleCode: 'SYNTH-ROLE-CONTROLLER',
          expectedCoordinationNote: 'Catat waktu mulai simulasi.',
        },
      ],
      agencyAssignments: [
        {
          agencyCode: 'SYNTH-AG-ARFF',
          participationRole: 'lead',
          responsibilityNote: 'Koordinator diskusi simulasi (placeholder sintetis).',
        },
      ],
      personnelRequirements: [
        {
          exerciseRoleCode: 'SYNTH-ROLE-CONTROLLER',
          syntheticHeadcount: null,
          assignmentNote: 'PENDING_INTERNAL_CGK_SOURCE',
        },
      ],
      resourceRequirements: [
        {
          resourceCode: 'SYNTH-RES-COMMS',
          syntheticQuantityLabel: '1 kanal simulasi',
          readinessConstraint: 'Pisahkan dari kanal operasional darurat nyata.',
        },
      ],
      durationMinutes: 60,
      complexityLevel: 'basic',
      evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF'],
      manualResponseBenchmarkNote: null,
      safetyBoundariesNote: 'Tidak ada mobilisasi fisik maupun keputusan operasional darurat nyata.',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      requiresExecutiveApproval: false,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      aiMode: 'DISABLED_SYNTHETIC_MANUAL',
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
      status: 'draft',
      snapshotSha256: null,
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
    setScenarios((prev) => [draft, ...prev]);
    setSelectedId(newId);
    setActiveSection('identity');
    pushAudit('Buat Draf', draft.scenarioCode, 'Draf versi 1 dibuat (SYNTHETIC).');
    notify('success', `Draf ${draft.scenarioCode} v1 berhasil dibuat di memori pratinjau.`);
  };

  const handleSubmit = () => {
    if (!selected) return;
    if (!canSubmit) {
      notify('error', 'Peran aktif tidak memiliki kewenangan mengajukan tinjauan.');
      return;
    }
    if (!chronologyCheck.valid) {
      notify('error', `Kronologi belum valid: ${chronologyCheck.errors[0]}`);
      return;
    }
    const now = nowIso();
    setScenarios((prev) =>
      prev.map((s) =>
        s.scenarioId === selected.scenarioId
          ? { ...s, status: 'in_review', submittedByUid: activeActor.uid, submittedAt: now, updatedAt: now }
          : s
      )
    );
    pushAudit('Ajukan Tinjauan', selected.scenarioCode, `v${selected.versionNumber} masuk antrean tinjauan.`);
    notify('success', `${selected.scenarioCode} v${selected.versionNumber} diajukan untuk tinjauan independen.`);
  };

  const handleDecision = (decision: 'approved' | 'rejected') => {
    if (!selected) return;
    if (!canApprove) {
      notify('error', 'Peran aktif tidak memiliki kewenangan menyetujui/menolak skenario.');
      return;
    }
    if (selected.requiresExecutiveApproval && !canApproveExecutive) {
      notify('error', 'Klasifikasi skenario ini mewajibkan persetujuan tingkat pimpinan (Department Head / Admin).');
      return;
    }
    if (selected.createdByUid === activeActor.uid || selected.submittedByUid === activeActor.uid) {
      pushAudit(
        'SoD Ditolak',
        selected.scenarioCode,
        'Percobaan self-approval diblokir oleh kebijakan pemisahan tugas (SoD).'
      );
      notify('error', 'Pemisahan tugas (SoD): penyusun atau pengaju tidak dapat meninjau skenarionya sendiri.');
      return;
    }
    if (reviewComment.trim().length < 3) {
      notify('error', 'Masukkan catatan tinjauan minimal 3 karakter.');
      return;
    }

    const now = nowIso();
    setScenarios((prev) =>
      prev.map((s) => {
        if (s.scenarioId === selected.scenarioId) {
          return {
            ...s,
            status: decision,
            reviewedByUid: activeActor.uid,
            reviewedByName: activeActor.displayName,
            reviewedAt: now,
            reviewComment: reviewComment.trim(),
            snapshotSha256: decision === 'approved' ? `preview_sha256_${makeShortId('h')}` : null,
            updatedAt: now,
          };
        }
        if (
          decision === 'approved' &&
          s.versionGroupId === selected.versionGroupId &&
          s.status === 'approved'
        ) {
          return { ...s, status: 'superseded', updatedAt: now };
        }
        return s;
      })
    );
    pushAudit(
      decision === 'approved' ? 'Setujui' : 'Tolak',
      selected.scenarioCode,
      `v${selected.versionNumber} — ${reviewComment.trim()}`
    );
    setReviewComment('');
    notify(
      'success',
      decision === 'approved'
        ? `${selected.scenarioCode} v${selected.versionNumber} disetujui.`
        : `${selected.scenarioCode} v${selected.versionNumber} ditolak untuk revisi.`
    );
  };

  const handleReopen = () => {
    if (!selected || !canEditDraft || selected.status !== 'rejected') return;
    setScenarios((prev) =>
      prev.map((s) =>
        s.scenarioId === selected.scenarioId ? { ...s, status: 'draft', updatedAt: nowIso() } : s
      )
    );
    pushAudit('Buka Ulang Draf', selected.scenarioCode, `v${selected.versionNumber} kembali ke draf.`);
    notify('success', `${selected.scenarioCode} v${selected.versionNumber} dikembalikan ke status draf.`);
  };

  const handleCreateNewVersion = () => {
    if (!selected || !canCreate) return;
    if (newVersionNote.trim().length < 5) {
      notify('error', 'Ringkasan perubahan versi baru minimal 5 karakter.');
      return;
    }
    const maxV = scenarios
      .filter((s) => s.versionGroupId === selected.versionGroupId)
      .reduce((acc, s) => Math.max(acc, s.versionNumber), 0);
    const nextV = maxV + 1;
    const newId = makeShortId('aep_scn');
    const now = nowIso();
    const cloned: AepScenarioVersionRecord = {
      ...selected,
      scenarioId: newId,
      versionNumber: nextV,
      draftRevision: 1,
      parentScenarioId: selected.scenarioId,
      supersedesScenarioId: selected.status === 'approved' ? selected.scenarioId : null,
      changeSummary: newVersionNote.trim(),
      status: 'draft',
      snapshotSha256: null,
      createdByUid: activeActor.uid,
      createdByName: activeActor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      createdAt: now,
      updatedAt: now,
    };
    setScenarios((prev) => [cloned, ...prev]);
    setSelectedId(newId);
    setNewVersionNote('');
    setShowNewVersionPanel(false);
    pushAudit('Buat Versi Baru', cloned.scenarioCode, `v${nextV}: ${cloned.changeSummary}`);
    notify('success', `Versi baru ${cloned.scenarioCode} v${nextV} dibuat sebagai draf.`);
  };

  const handleArchive = () => {
    if (!selected || !canArchive) return;
    if (archiveReason.trim().length < 3) {
      notify('error', 'Alasan pengarsipan minimal 3 karakter.');
      return;
    }
    const now = nowIso();
    setScenarios((prev) =>
      prev.map((s) =>
        s.scenarioId === selected.scenarioId
          ? {
              ...s,
              status: 'archived',
              archivedByUid: activeActor.uid,
              archivedAt: now,
              archiveReason: archiveReason.trim(),
              updatedAt: now,
            }
          : s
      )
    );
    pushAudit('Arsipkan', selected.scenarioCode, `v${selected.versionNumber}: ${archiveReason.trim()}`);
    setArchiveReason('');
    setShowArchivePanel(false);
    notify('success', `${selected.scenarioCode} v${selected.versionNumber} diarsipkan (immutable).`);
  };

  const handleExportCsv = () => {
    if (!selected || !canExport) {
      notify('error', 'Peran aktif tidak memiliki kewenangan ekspor.');
      return;
    }
    const header = ['Bagian', 'Urut', 'T+Menit', 'Kode/Fase', 'Judul', 'Detail', 'Asal Data']
      .map(neutraliseCsvCell)
      .join(',');
    const rows = [
      header,
      [
        'METADATA',
        0,
        0,
        selected.scenarioCode,
        selected.title,
        `v${selected.versionNumber} (${selected.status}) | ${selected.confidentialityLevel} | ${selected.durationMinutes} mnt`,
        selected.dataOrigin,
      ]
        .map(neutraliseCsvCell)
        .join(','),
      ...selected.chronology.map((st) =>
        [
          'KRONOLOGI',
          st.sequenceNo,
          st.offsetMinutes,
          st.phase,
          st.title,
          st.description,
          selected.dataOrigin,
        ]
          .map(neutraliseCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.scenarioCode}_v${selected.versionNumber}_SYNTHETIC.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushAudit('Ekspor CSV', selected.scenarioCode, `Unduh v${selected.versionNumber} (formula-safe).`);
    notify('success', `Ekspor CSV aman untuk ${selected.scenarioCode} v${selected.versionNumber} selesai.`);
  };

  const handleAddChronologyStep = () => {
    if (!selected || !isEditable) return;
    const nextSeq =
      selected.chronology.reduce((acc, s) => Math.max(acc, s.sequenceNo), 0) + 1;
    const lastOffset =
      selected.chronology.reduce((acc, s) => Math.max(acc, s.offsetMinutes), 0);
    const suggestedOffset = Math.min(selected.durationMinutes, lastOffset + 10);
    const newStep: AepChronologyStep = {
      stepId: makeShortId('step'),
      sequenceNo: nextSeq,
      offsetMinutes: suggestedOffset,
      phase: 'koordinasi',
      title: `Tahapan Simulasi ${nextSeq}`,
      description: 'Uraian aktivitas simulasi sintetis.',
      responsibleRoleCode: 'SYNTH-ROLE-PLAYER',
      expectedCoordinationNote: 'Catat koordinasi antar peran.',
    };
    updateSelected((prev) => ({ ...prev, chronology: [...prev.chronology, newStep] }));
  };

  const handleUpdateChronologyStep = (
    stepId: string,
    patch: Partial<AepChronologyStep>
  ) => {
    updateSelected((prev) => ({
      ...prev,
      chronology: prev.chronology.map((st) =>
        st.stepId === stepId ? { ...st, ...patch } : st
      ),
    }));
  };

  const handleRemoveChronologyStep = (stepId: string) => {
    if (!selected || selected.chronology.length <= 1) {
      notify('error', 'Kronologi minimal harus memiliki 1 tahapan.');
      return;
    }
    updateSelected((prev) => ({
      ...prev,
      chronology: prev.chronology
        .filter((st) => st.stepId !== stepId)
        .map((st, idx) => ({ ...st, sequenceNo: idx + 1 })),
    }));
  };

  const toggleCodeSelection = (
    field: 'objectiveCodes' | 'evaluationCriteriaCodes',
    code: string
  ) => {
    updateSelected((prev) => {
      const current = prev[field];
      if (current.includes(code)) {
        if (current.length <= 1) return prev;
        return { ...prev, [field]: current.filter((c) => c !== code) };
      }
      return { ...prev, [field]: [...current, code] };
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Isolated Top Header — 3 concise zones */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-8 border-b border-[#E2E8F0] bg-white px-6">
        <span className="font-display text-base font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0">
          ARFF CORE
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#475467]">
          <span className="font-semibold text-[#101828] whitespace-nowrap shrink-0">
            Exercise Scenario Builder
          </span>
          <span className="text-[#94A3B8]" aria-hidden="true">/</span>
          <span className="whitespace-nowrap shrink-0">Pratinjau Terisolasi</span>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="sim-role" className="hidden sm:inline text-xs text-[#667085] whitespace-nowrap">
            Peran simulasi
          </label>
          <select
            id="sim-role"
            value={actorUid}
            onChange={(e) => {
              setActorUid(e.target.value);
              setFeedback(null);
            }}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#101828] whitespace-nowrap"
          >
            {SIMULATED_ACTORS.map((a) => (
              <option key={a.uid} value={a.uid}>
                {getRoleName(a.role)}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Non-production safety & AI disabled banner */}
      <div className="border-b border-[#E2E8F0] bg-[#FEF3C7]/60 px-6 py-2.5 text-xs text-[#78350F]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Non-Production Synthetic Only
          </span>
          <span aria-hidden="true">·</span>
          <span>Bukan data resmi CGK / bukan keputusan operasional darurat</span>
          <span aria-hidden="true">·</span>
          <span>{AEP_SCENARIO_AI_DISABLED_NOTICE}</span>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 p-4 md:p-6 lg:grid-cols-[300px_1fr]">
        {/* Sidebar: Scenario List */}
        <aside className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 self-start">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-sm font-semibold text-[#101828]">Daftar Skenario</h1>
            <button
              type="button"
              onClick={handleCreateBlankDraft}
              disabled={!canCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#164E78] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Draf Baru
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667085]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode atau judul..."
              aria-label="Cari skenario"
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#101828] placeholder:text-[#667085]"
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-lg bg-[#F1F5F9] p-1">
            {(['all', 'draft', 'in_review', 'approved', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-[#101828] shadow-sm'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {st === 'all' ? 'Semua' : AEP_SCENARIO_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          <div className="flex flex-col divide-y divide-[#E2E8F0]">
            {visibleScenarios.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#667085]">
                Tidak ada skenario sesuai filter dan hak akses peran aktif.
              </p>
            ) : (
              visibleScenarios.map((item) => {
                const isActive = selected?.scenarioId === item.scenarioId;
                return (
                  <button
                    key={item.scenarioId}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.scenarioId);
                      setShowArchivePanel(false);
                      setShowNewVersionPanel(false);
                      setFeedback(null);
                    }}
                    className={`flex w-full flex-col gap-1 py-3 text-left transition-colors ${
                      isActive ? 'bg-[#E6F8F7]/60 px-2.5 -mx-2.5 rounded-lg' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#164E78] tabular-nums">
                        {item.scenarioCode} · v{item.versionNumber}
                      </span>
                      <span className={`text-[11px] font-medium ${STATUS_TEXT_COLOR[item.status]}`}>
                        {AEP_SCENARIO_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-snug text-[#101828] line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#667085] tabular-nums">
                      {item.durationMinutes} mnt · {item.confidentialityLevel} · SYNTHETIC
                    </p>
                  </button>
                );
              })
            )}
          </div>
          {!canReadRestricted && (
            <p className="text-[11px] text-[#667085] inline-flex items-center gap-1.5 pt-2 border-t border-[#E2E8F0]">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              Skenario L3_RESTRICTED / L4_CONFIDENTIAL disembunyikan untuk peran ini.
            </p>
          )}
        </aside>

        {/* Main Builder Viewport */}
        <section className="flex min-w-0 flex-col gap-5">
          {feedback && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
                feedback.kind === 'success'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <span>{feedback.message}</span>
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

          {!selected ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-[#94A3B8]" />
              <h2 className="font-display text-base font-semibold text-[#101828]">
                Belum Ada Skenario Dipilih
              </h2>
              <p className="mt-1 text-sm text-[#667085]">
                Pilih skenario dari daftar atau buat draf skenario sintetis baru.
              </p>
            </div>
          ) : (
            <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white">
              {/* Scenario Summary Header */}
              <div className="flex flex-col gap-4 border-b border-[#E2E8F0] p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                      <span className="font-mono font-medium text-[#164E78]">
                        {selected.scenarioCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Versi {selected.versionNumber} (rev. {selected.draftRevision})</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${STATUS_TEXT_COLOR[selected.status]}`}>
                        {AEP_SCENARIO_STATUS_LABELS[selected.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selected.confidentialityLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span>SYNTHETIC</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-[#101828] [text-wrap:balance]">
                      {selected.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#475467] max-w-[72ch]">{selected.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canExport && (
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#101828] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Ekspor CSV
                      </button>
                    )}
                    {selected.status === 'draft' && canSubmit && (
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#008B8B] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#006B6B] whitespace-nowrap shrink-0"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Ajukan Tinjauan
                      </button>
                    )}
                    {selected.status === 'rejected' && canEditDraft && (
                      <button
                        type="button"
                        onClick={handleReopen}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#164E78] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B1F3A] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Buka Ulang Draf
                      </button>
                    )}
                    {(selected.status === 'approved' || selected.status === 'superseded') && canCreate && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewVersionPanel((v) => !v);
                          setShowArchivePanel(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#164E78] whitespace-nowrap shrink-0"
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                        Buat Versi Baru
                      </button>
                    )}
                    {selected.status !== 'archived' && selected.status !== 'in_review' && canArchive && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowArchivePanel((v) => !v);
                          setShowNewVersionPanel(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Arsipkan
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Maker-Checker Review Bar */}
                {selected.status === 'in_review' && (
                  <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#101828]">
                        Tinjauan Independen (SoD: penyusun ≠ penyetuju)
                      </span>
                      <span className="text-[#667085]">
                        {selected.requiresExecutiveApproval
                          ? 'Memerlukan persetujuan pimpinan (Department Head / Admin)'
                          : 'Persetujuan Safety / Department Head / Admin'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Catatan tinjauan (min. 3 karakter)..."
                        className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs text-[#101828]"
                      />
                      <button
                        type="button"
                        onClick={() => handleDecision('approved')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#047857] whitespace-nowrap shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision('rejected')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                )}

                {showNewVersionPanel && (
                  <div className="flex flex-col gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={newVersionNote}
                      onChange={(e) => setNewVersionNote(e.target.value)}
                      placeholder="Ringkasan perubahan untuk versi baru..."
                      className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCreateNewVersion}
                      className="rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#164E78] whitespace-nowrap shrink-0"
                    >
                      Konfirmasi Versi Baru
                    </button>
                  </div>
                )}

                {showArchivePanel && (
                  <div className="flex flex-col gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={archiveReason}
                      onChange={(e) => setArchiveReason(e.target.value)}
                      placeholder="Alasan pengarsipan (immutable)..."
                      className="h-9 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleArchive}
                      className="rounded-lg bg-[#475467] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#334155] whitespace-nowrap shrink-0"
                    >
                      Konfirmasi Arsip
                    </button>
                  </div>
                )}

                {/* Key Metrics Strip — tabular numerals, unboxed separators */}
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0] md:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-[#667085]">Durasi Simulasi</p>
                    <p className="font-mono text-sm font-semibold text-[#101828] tabular-nums">
                      {selected.durationMinutes} menit
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085]">Tahapan Kronologi</p>
                    <p className="font-mono text-sm font-semibold text-[#101828] tabular-nums">
                      {selected.chronology.length} tahap
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085]">Kompleksitas</p>
                    <p className="text-sm font-semibold text-[#101828]">
                      {AEP_COMPLEXITY_LABELS[selected.complexityLevel]}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085]">Mode Penyuntingan</p>
                    <p className="text-sm font-semibold text-[#101828]">
                      {isEditable ? 'Draf Dapat Disunting' : 'Baca Saja'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section Tabs */}
              <div
                role="tablist"
                aria-label="Bagian penyusunan skenario"
                className="flex gap-1 overflow-x-auto border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2"
              >
                {SECTION_TABS.map((tab) => {
                  const active = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setActiveSection(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#0B1F3A] shadow-sm'
                          : 'text-[#475467] hover:text-[#101828]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Body */}
              <div className="p-5 md:p-6">
                {activeSection === 'identity' && (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">Judul Skenario</label>
                      <input
                        type="text"
                        value={selected.title}
                        disabled={!isEditable}
                        onChange={(e) => updateSelected((p) => ({ ...p, title: e.target.value }))}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC] disabled:text-[#475467]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">Ringkasan Skenario</label>
                      <textarea
                        rows={3}
                        value={selected.summary}
                        disabled={!isEditable}
                        onChange={(e) => updateSelected((p) => ({ ...p, summary: e.target.value }))}
                        className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm disabled:bg-[#F8FAFC] disabled:text-[#475467]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Jenis Latihan (Master Data Inc. 01)
                      </label>
                      <select
                        value={selected.exerciseTypeCode}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, exerciseTypeCode: e.target.value }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {SYNTHETIC_MASTER_CATALOG.exerciseTypes.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Klasifikasi & Kerahasiaan
                      </label>
                      <select
                        value={selected.classificationCode}
                        disabled={!isEditable}
                        onChange={(e) => {
                          const cls = SYNTHETIC_MASTER_CATALOG.classifications.find(
                            (c) => c.code === e.target.value
                          );
                          updateSelected((p) => ({
                            ...p,
                            classificationCode: e.target.value,
                            confidentialityLevel: (cls?.confidentialityLevel ??
                              p.confidentialityLevel) as ConfidentialityLevel,
                            requiresExecutiveApproval: Boolean(cls?.requiresExecutiveApproval),
                          }));
                        }}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {SYNTHETIC_MASTER_CATALOG.classifications.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label} ({opt.confidentialityLevel})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <span className="block text-xs font-medium text-[#344054]">
                        Tujuan Latihan (Training Objectives)
                      </span>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {SYNTHETIC_MASTER_CATALOG.objectives.map((obj) => {
                          const checked = selected.objectiveCodes.includes(obj.code);
                          return (
                            <label
                              key={obj.code}
                              className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 text-xs hover:bg-[#F8FAFC]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!isEditable}
                                onChange={() => toggleCodeSelection('objectiveCodes', obj.code)}
                                className="mt-0.5"
                              />
                              <span>
                                <span className="font-medium text-[#101828]">{obj.label}</span>
                                <span className="block text-[11px] text-[#667085]">
                                  {obj.code} · {obj.sourceVerificationStatus} · {obj.note}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <span className="block text-xs font-medium text-[#344054]">
                        Referensi Sumber Terverifikasi & Gap Internal
                      </span>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {selected.sourceReferences.map((ref) => (
                          <div key={ref.refCode} className="px-3.5 py-2.5 text-xs">
                            <p className="font-medium text-[#101828]">{ref.title}</p>
                            <p className="text-[11px] text-[#667085]">
                              {ref.refCode} · {ref.verificationStatus} · {ref.citationNote}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'emergency' && (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Kategori Keadaan Darurat
                      </label>
                      <select
                        value={selected.emergencyCategoryCode}
                        disabled={!isEditable}
                        onChange={(e) => {
                          const cat = SYNTHETIC_MASTER_CATALOG.emergencyCategories.find(
                            (c) => c.code === e.target.value
                          );
                          updateSelected((p) => ({
                            ...p,
                            emergencyCategoryCode: e.target.value,
                            alertPhase: (cat?.defaultAlertPhase ?? p.alertPhase) as AepScenarioAlertPhase,
                          }));
                        }}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {SYNTHETIC_MASTER_CATALOG.emergencyCategories.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">Fase Siaga Awal</label>
                      <select
                        value={selected.alertPhase}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            alertPhase: e.target.value as AepScenarioAlertPhase,
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {(Object.keys(AEP_ALERT_PHASE_LABELS) as AepScenarioAlertPhase[]).map((k) => (
                          <option key={k} value={k}>
                            {AEP_ALERT_PHASE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">
                        Referensi Pesawat (Opsional — Sintetis Generik)
                      </label>
                      <select
                        value={selected.aircraftReferenceCode ?? ''}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            aircraftReferenceCode: e.target.value || null,
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        <option value="">Tidak melibatkan pesawat (Non-Aircraft)</option>
                        {SYNTHETIC_MASTER_CATALOG.aircraftReferences.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-[#667085]">
                        Data sintetis generik — bukan daftar armada atau kategori RFF resmi CGK.
                      </p>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">
                        Catatan Asumsi Bahaya (Sintetis)
                      </label>
                      <textarea
                        rows={3}
                        value={selected.syntheticHazardNotes}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, syntheticHazardNotes: e.target.value }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </div>
                  </div>
                )}

                {activeSection === 'location' && (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">
                        Lokasi Latihan (Placeholder Sintetis)
                      </label>
                      <select
                        value={selected.locationCode}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, locationCode: e.target.value }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {SYNTHETIC_MASTER_CATALOG.locations.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Label Tanggal Simulasi
                      </label>
                      <input
                        type="text"
                        value={selected.simulatedDateLabel}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, simulatedDateLabel: e.target.value }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Waktu Lokal Simulasi (JJ:MM)
                      </label>
                      <input
                        type="time"
                        value={selected.simulatedLocalTime}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, simulatedLocalTime: e.target.value }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono text-sm tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">Periode Hari</label>
                      <select
                        value={selected.timeOfDay}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            timeOfDay: e.target.value as AepScenarioTimeOfDay,
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {(Object.keys(AEP_TIME_OF_DAY_LABELS) as AepScenarioTimeOfDay[]).map((k) => (
                          <option key={k} value={k}>
                            {AEP_TIME_OF_DAY_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">Kondisi Cuaca</label>
                      <select
                        value={selected.weatherCondition}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            weatherCondition: e.target.value as AepScenarioWeatherCondition,
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {(Object.keys(AEP_WEATHER_LABELS) as AepScenarioWeatherCondition[]).map((k) => (
                          <option key={k} value={k}>
                            {AEP_WEATHER_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Catatan Jarak Pandang
                      </label>
                      <input
                        type="text"
                        value={selected.visibilityNote}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, visibilityNote: e.target.value }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">Catatan Angin</label>
                      <input
                        type="text"
                        value={selected.windNote}
                        disabled={!isEditable}
                        onChange={(e) => updateSelected((p) => ({ ...p, windNote: e.target.value }))}
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">Kondisi Awal</label>
                      <textarea
                        rows={3}
                        value={selected.initialConditions}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, initialConditions: e.target.value }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm disabled:bg-[#F8FAFC]"
                      />
                    </div>
                  </div>
                )}

                {activeSection === 'chronology' && (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#101828]">
                          Kronologi Skenario Latihan
                        </h3>
                        <p className="text-xs text-[#667085] tabular-nums">
                          Batas waktu maksimum: T+{selected.durationMinutes} menit
                        </p>
                      </div>
                      {isEditable && (
                        <button
                          type="button"
                          onClick={handleAddChronologyStep}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#164E78] whitespace-nowrap shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Tahap
                        </button>
                      )}
                    </div>

                    {!chronologyCheck.valid && (
                      <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
                        {chronologyCheck.errors.join(' ')}
                      </div>
                    )}

                    <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                      {[...selected.chronology]
                        .sort((a, b) => a.sequenceNo - b.sequenceNo)
                        .map((step) => (
                          <div key={step.stepId} className="grid grid-cols-1 gap-3 p-4 md:grid-cols-[120px_1fr_auto]">
                            <div className="flex flex-col gap-1">
                              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#164E78] tabular-nums">
                                <Clock className="h-3.5 w-3.5" />
                                T+{step.offsetMinutes} mnt
                              </span>
                              <span className="text-[11px] text-[#667085]">
                                Tahap {step.sequenceNo}
                              </span>
                              {isEditable && (
                                <input
                                  type="number"
                                  min={0}
                                  max={selected.durationMinutes}
                                  value={step.offsetMinutes}
                                  aria-label={`Waktu T+ menit tahap ${step.sequenceNo}`}
                                  onChange={(e) =>
                                    handleUpdateChronologyStep(step.stepId, {
                                      offsetMinutes: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="mt-1 h-8 w-24 rounded border border-[#E2E8F0] px-2 font-mono text-xs tabular-nums"
                                />
                              )}
                            </div>

                            <div className="flex flex-col gap-2">
                              {isEditable ? (
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={step.title}
                                    onChange={(e) =>
                                      handleUpdateChronologyStep(step.stepId, { title: e.target.value })
                                    }
                                    className="h-8 rounded border border-[#E2E8F0] px-2.5 text-xs font-medium"
                                  />
                                  <select
                                    value={step.phase}
                                    onChange={(e) =>
                                      handleUpdateChronologyStep(step.stepId, {
                                        phase: e.target.value as AepChronologyPhase,
                                      })
                                    }
                                    className="h-8 rounded border border-[#E2E8F0] px-2 text-xs"
                                  >
                                    {(Object.keys(AEP_CHRONOLOGY_PHASE_LABELS) as AepChronologyPhase[]).map(
                                      (p) => (
                                        <option key={p} value={p}>
                                          {AEP_CHRONOLOGY_PHASE_LABELS[p]}
                                        </option>
                                      )
                                    )}
                                  </select>
                                </div>
                              ) : (
                                <p className="text-sm font-semibold text-[#101828]">
                                  {step.title}
                                  <span className="ml-2 text-xs font-normal text-[#667085]">
                                    · {AEP_CHRONOLOGY_PHASE_LABELS[step.phase]}
                                  </span>
                                </p>
                              )}
                              {isEditable ? (
                                <textarea
                                  rows={2}
                                  value={step.description}
                                  onChange={(e) =>
                                    handleUpdateChronologyStep(step.stepId, {
                                      description: e.target.value,
                                    })
                                  }
                                  className="rounded border border-[#E2E8F0] p-2 text-xs"
                                />
                              ) : (
                                <p className="text-xs text-[#475467]">{step.description}</p>
                              )}
                              <p className="text-[11px] text-[#667085]">
                                Peran: {step.responsibleRoleCode} · Ekspektasi: {step.expectedCoordinationNote}
                              </p>
                            </div>

                            {isEditable && (
                              <button
                                type="button"
                                onClick={() => handleRemoveChronologyStep(step.stepId)}
                                aria-label={`Hapus tahap ${step.sequenceNo}`}
                                className="self-start rounded p-1.5 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {activeSection === 'resources' && (
                  <div className="flex flex-col gap-6">
                    <div>
                      <h3 className="text-sm font-semibold text-[#101828]">Instansi Terlibat</h3>
                      <div className="mt-2 overflow-x-auto rounded-lg border border-[#E2E8F0]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475467]">
                            <tr>
                              <th className="px-3.5 py-2.5 font-medium">Kode Instansi</th>
                              <th className="px-3.5 py-2.5 font-medium">Peran Partisipasi</th>
                              <th className="px-3.5 py-2.5 font-medium">Catatan Tanggung Jawab</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {selected.agencyAssignments.map((ag) => (
                              <tr key={ag.agencyCode}>
                                <td className="px-3.5 py-2.5 font-mono text-[#164E78]">{ag.agencyCode}</td>
                                <td className="px-3.5 py-2.5">
                                  {AEP_AGENCY_PARTICIPATION_LABELS[ag.participationRole as AepAgencyParticipationRole]}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#475467]">{ag.responsibilityNote}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[#101828]">Kebutuhan Peran Personel</h3>
                      <div className="mt-2 overflow-x-auto rounded-lg border border-[#E2E8F0]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475467]">
                            <tr>
                              <th className="px-3.5 py-2.5 font-medium">Kode Peran</th>
                              <th className="px-3.5 py-2.5 font-medium">Jumlah (Sintetis)</th>
                              <th className="px-3.5 py-2.5 font-medium">Catatan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {selected.personnelRequirements.map((pr) => (
                              <tr key={pr.exerciseRoleCode}>
                                <td className="px-3.5 py-2.5 font-mono text-[#164E78]">
                                  {pr.exerciseRoleCode}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono tabular-nums">
                                  {pr.syntheticHeadcount ?? 'PENDING'}
                                </td>
                                <td className="px-3.5 py-2.5 text-[#475467]">{pr.assignmentNote}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[#101828]">Kebutuhan Sumber Daya</h3>
                      <div className="mt-2 overflow-x-auto rounded-lg border border-[#E2E8F0]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475467]">
                            <tr>
                              <th className="px-3.5 py-2.5 font-medium">Kode Sumber Daya</th>
                              <th className="px-3.5 py-2.5 font-medium">Kuantitas (Placeholder)</th>
                              <th className="px-3.5 py-2.5 font-medium">Batasan Kesiapan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {selected.resourceRequirements.map((rr) => (
                              <tr key={rr.resourceCode}>
                                <td className="px-3.5 py-2.5 font-mono text-[#164E78]">
                                  {rr.resourceCode}
                                </td>
                                <td className="px-3.5 py-2.5">{rr.syntheticQuantityLabel}</td>
                                <td className="px-3.5 py-2.5 text-[#475467]">{rr.readinessConstraint}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {activeSection === 'evaluation' && (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Durasi Latihan (Menit)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1440}
                        value={selected.durationMinutes}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            durationMinutes: Math.max(10, Number(e.target.value) || 60),
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono text-sm tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Tingkat Kompleksitas
                      </label>
                      <select
                        value={selected.complexityLevel}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            complexityLevel: e.target.value as AepScenarioVersionRecord['complexityLevel'],
                          }))
                        }
                        className="mt-1.5 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm disabled:bg-[#F8FAFC]"
                      >
                        {(['basic', 'intermediate', 'advanced'] as const).map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {AEP_COMPLEXITY_LABELS[lvl]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <span className="block text-xs font-medium text-[#344054]">
                        Kriteria Evaluasi (Master Data Inc. 01)
                      </span>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {SYNTHETIC_MASTER_CATALOG.evaluationCriteria.map((crit) => {
                          const checked = selected.evaluationCriteriaCodes.includes(crit.code);
                          return (
                            <label
                              key={crit.code}
                              className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 text-xs hover:bg-[#F8FAFC]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!isEditable}
                                onChange={() =>
                                  toggleCodeSelection('evaluationCriteriaCodes', crit.code)
                                }
                                className="mt-0.5"
                              />
                              <span>
                                <span className="font-medium text-[#101828]">{crit.label}</span>
                                <span className="block text-[11px] text-[#667085]">
                                  {crit.code} · {crit.sourceVerificationStatus} · {crit.note}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">
                        Acuan Pengukuran Waktu Respons Manual (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={selected.manualResponseBenchmarkNote ?? ''}
                        disabled={!isEditable}
                        placeholder="Kosongkan jika tidak diukur atau menunggu SOP internal CGK..."
                        onChange={(e) =>
                          updateSelected((p) => ({
                            ...p,
                            manualResponseBenchmarkNote: e.target.value || null,
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-[#344054]">
                        Batasan Keselamatan Latihan
                      </label>
                      <textarea
                        rows={2}
                        value={selected.safetyBoundariesNote}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateSelected((p) => ({ ...p, safetyBoundariesNote: e.target.value }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs disabled:bg-[#F8FAFC]"
                      />
                    </div>
                  </div>
                )}

                {activeSection === 'history' && (
                  <div className="flex flex-col gap-6">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#101828]">
                        <History className="h-4 w-4 text-[#475467]" />
                        Riwayat Versi ({selected.scenarioCode})
                      </h3>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {versionHistory.map((v) => (
                          <div
                            key={v.scenarioId}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-[#101828] tabular-nums">
                                v{v.versionNumber} (rev. {v.draftRevision})
                              </span>
                              <span className="mx-2 text-[#94A3B8]">·</span>
                              <span className={`font-medium ${STATUS_TEXT_COLOR[v.status]}`}>
                                {AEP_SCENARIO_STATUS_LABELS[v.status]}
                              </span>
                              <p className="mt-0.5 text-[#475467]">{v.changeSummary}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedId(v.scenarioId)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#164E78] hover:underline whitespace-nowrap"
                            >
                              Buka
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[#101828]">
                        Jejak Audit Sesi Pratinjau (Memori Lokal)
                      </h3>
                      <div className="mt-2 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {auditLog.map((entry) => (
                          <div key={entry.id} className="px-4 py-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#101828]">
                                {entry.action} · {entry.scenarioCode}
                              </span>
                              <span className="font-mono text-[11px] text-[#667085] tabular-nums">
                                {entry.at.slice(0, 19).replace('T', ' ')}Z
                              </span>
                            </div>
                            <p className="mt-0.5 text-[#475467]">
                              {entry.actorName} ({getRoleName(entry.role)}) — {entry.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {isEditable && activeSection !== 'history' && (
                <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs text-[#667085]">
                  <span className="inline-flex items-center gap-1.5">
                    <Save className="h-3.5 w-3.5" />
                    Perubahan draf tersimpan otomatis di memori pratinjau sintetis (tidak menyentuh database aktif).
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AepScenarioBuilderPreview;
