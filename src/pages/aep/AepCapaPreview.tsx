import { useMemo, useState } from 'react';
import {
  AEP_CAPA_EFFECTIVENESS_LABELS,
  AEP_CAPA_HONESTY_NOTICE,
  AEP_CAPA_OVERDUE_LABELS,
  AEP_CAPA_PRIORITY_LABELS,
  AEP_CAPA_RCA_METHOD_LABELS,
  AEP_CAPA_SCHEMA_VERSION,
  AEP_CAPA_STATUS_LABELS,
  AEP_SYNTHETIC_BANNER,
  buildSyntheticSeedCapaPayload,
  canTransitionCapaStatus,
  computeCapaDashboardSummary,
  computeCapaOverdueState,
  hasAepCapaCapability,
  isRestrictedCapaConfidentiality,
  validateCapaClosureReadiness,
  type AepCapaEffectivenessOutcome,
  type AepCapaRecord,
  type AepCapaStatus,
} from '../../../shared/aepCapa.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

type PreviewTab = 'dashboard' | 'rca' | 'progress' | 'verify' | 'audit';

interface DemoActor {
  readonly uid: string;
  readonly name: string;
  readonly role: RoleCode;
  readonly label: string;
}

interface AuditEntry {
  readonly at: string;
  readonly actor: string;
  readonly action: string;
  readonly detail: string;
}

const DEMO_ACTORS: readonly DemoActor[] = [
  { uid: 'ops_pic_01', name: 'Pelaksana Simulasi (PIC)', role: 'operational_officer', label: 'PIC Pelaksana (operational_officer)' },
  { uid: 'eval_demo_01', name: 'Evaluator Demo 01', role: 'evaluator', label: 'Evaluator Independen (evaluator)' },
  { uid: 'sro_demo_01', name: 'Safety & Risk Demo 01', role: 'safety_risk_officer', label: 'Safety & Risk Officer (Penutup L2)' },
  { uid: 'head_demo_01', name: 'Department Head Demo 01', role: 'department_head', label: 'Department Head (Eksekutif L3/L4)' },
  { uid: 'aud_demo_01', name: 'Auditor Demo 01', role: 'auditor', label: 'Auditor (Baca Non-Terbatas)' },
];

const DEMO_NOW_ISO = '2026-12-28T12:00:00.000Z';

function buildInitialRecords(): AepCapaRecord[] {
  const seed = buildSyntheticSeedCapaPayload();
  const base: Omit<AepCapaRecord, 'capaId' | 'capaCode' | 'payload' | 'status' | 'confidentialityLevel' | 'requiresExecutiveApproval' | 'snapshotSha256'> = {
    schemaVersion: AEP_CAPA_SCHEMA_VERSION,
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    isOperationalMandate: false,
    independentVerificationRequired: true,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    disclaimer: AEP_CAPA_HONESTY_NOTICE,
    honestyNotice: AEP_CAPA_HONESTY_NOTICE,
    createdByUid: 'eval_demo_01',
    createdByName: 'Evaluator Demo 01',
    closedByUid: null,
    closedByName: null,
    closedAt: null,
    closureComment: '',
    reopenReason: '',
    cancelledReason: '',
    createdAt: DEMO_NOW_ISO,
    updatedAt: DEMO_NOW_ISO,
  };

  return [
    {
      ...base,
      capaId: 'aep_capa_demo_01',
      capaCode: seed.capaCode,
      status: 'in_progress',
      confidentialityLevel: 'L2_INTERNAL',
      requiresExecutiveApproval: false,
      snapshotSha256: 'synthetic_preview_sha_01',
      payload: seed,
    },
    {
      ...base,
      capaId: 'aep_capa_demo_02',
      capaCode: 'CAPA-SYNTH-TTX-02',
      status: 'open',
      confidentialityLevel: 'L3_RESTRICTED',
      requiresExecutiveApproval: true,
      snapshotSha256: 'synthetic_preview_sha_02',
      payload: {
        ...seed,
        capaCode: 'CAPA-SYNTH-TTX-02',
        title: 'Pemutakhiran Daftar Cek Komunikasi Simulasi [SYNTHETIC]',
        findingSummary: 'Contoh item sintetis melewati tenggat (overdue) untuk demonstrasi pemantauan SLA.',
        priority: 'high',
        targetDueDate: '2026-12-20',
        progressPercent: 10,
        progressUpdates: [
          {
            updateId: 'prog_seed_02',
            recordedAt: '2026-12-18T09:00:00.000Z',
            recordedByUid: 'ops_pic_01',
            recordedByName: 'Pelaksana Simulasi (PIC)',
            progressPercent: 10,
            note: 'Menunggu masukan daftar kanal simulasi (bukan frekuensi nyata).',
          },
        ],
      },
    },
  ];
}

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AepCapaPreview() {
  const [tab, setTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(DEMO_ACTORS[0].uid);
  const [records, setRecords] = useState<AepCapaRecord[]>(() => buildInitialRecords());
  const [selectedId, setSelectedId] = useState<string>('aep_capa_demo_01');
  const [statusFilter, setStatusFilter] = useState<'all' | AepCapaStatus>('all');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [progPct, setProgPct] = useState(50);
  const [progNote, setProgNote] = useState('');
  const [evLabel, setEvLabel] = useState('');
  const [evSummary, setEvSummary] = useState('');
  const [evRef, setEvRef] = useState('');
  const [verMethod, setVerMethod] = useState('');
  const [verOutcome, setVerOutcome] = useState<AepCapaEffectivenessOutcome>('effective_observed');
  const [closeComment, setCloseComment] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  const [auditLog, setAuditLog] = useState<AuditEntry[]>([
    {
      at: DEMO_NOW_ISO,
      actor: 'System Preview',
      action: 'aep.capa.initialized',
      detail: '2 item CAPA sintetis dimuat (1 sesuai jadwal, 1 overdue L3_RESTRICTED).',
    },
  ]);

  const activeActor = useMemo(
    () => DEMO_ACTORS.find((a) => a.uid === actorUid) ?? DEMO_ACTORS[0],
    [actorUid]
  );
  const principal = useMemo(
    () => ({ role: activeActor.role, permissions: getRolePermissions(activeActor.role) }),
    [activeActor]
  );
  const canRestricted = hasAepCapaCapability(principal, 'aep.capa.restricted_read');

  const visibleRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (isRestrictedCapaConfidentiality(r.confidentialityLevel) && !canRestricted) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !`${r.capaCode} ${r.payload.title} ${r.payload.picName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [records, canRestricted, statusFilter, search]);

  const summary = useMemo(
    () => computeCapaDashboardSummary(visibleRecords, DEMO_NOW_ISO),
    [visibleRecords]
  );

  const activeRecord = useMemo(
    () => visibleRecords.find((r) => r.capaId === selectedId) ?? visibleRecords[0] ?? null,
    [visibleRecords, selectedId]
  );

  const readiness = useMemo(
    () => (activeRecord ? validateCapaClosureReadiness(activeRecord.payload) : []),
    [activeRecord]
  );

  const pushAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      { at: new Date().toISOString(), actor: `${activeActor.name} (${activeActor.role})`, action, detail },
      ...prev,
    ]);
  };

  const patchRecord = (capaId: string, fn: (rec: AepCapaRecord) => AepCapaRecord) => {
    setRecords((prev) => prev.map((r) => (r.capaId === capaId ? fn(r) : r)));
  };

  const handleAddProgress = () => {
    if (!activeRecord) return;
    if (!hasAepCapaCapability(principal, 'aep.capa.update_progress')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.capa.update_progress.` });
      return;
    }
    if (activeRecord.status === 'closed' || activeRecord.status === 'cancelled') {
      setFeedback({ type: 'err', text: 'CAPA sudah tertutup/dibatalkan (immutable).' });
      return;
    }
    if (progNote.trim().length < 4) {
      setFeedback({ type: 'err', text: 'Catatan progres wajib diisi.' });
      return;
    }
    patchRecord(activeRecord.capaId, (r) => ({
      ...r,
      status: r.status === 'open' || r.status === 'reopened' ? 'in_progress' : r.status,
      updatedAt: new Date().toISOString(),
      payload: {
        ...r.payload,
        progressPercent: progPct,
        progressUpdates: [
          ...r.payload.progressUpdates,
          {
            updateId: `prog_${Date.now()}`,
            recordedAt: new Date().toISOString(),
            recordedByUid: activeActor.uid,
            recordedByName: activeActor.name,
            progressPercent: progPct,
            note: progNote.trim(),
          },
        ],
      },
    }));
    pushAudit('aep.capa.progress_updated', `${activeRecord.capaCode} progres ${progPct}%: ${progNote.trim()}`);
    setProgNote('');
    setFeedback({ type: 'ok', text: `Progres ${activeRecord.capaCode} diperbarui menjadi ${progPct}%.` });
  };

  const handleAddEvidence = () => {
    if (!activeRecord) return;
    if (!hasAepCapaCapability(principal, 'aep.capa.update_progress')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin unggah bukti.` });
      return;
    }
    if (evLabel.trim().length < 3 || evSummary.trim().length < 5 || evRef.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Label, ringkasan, dan referensi bukti wajib diisi.' });
      return;
    }
    const evId = `EV-CAPA-${activeRecord.payload.completionEvidence.length + 1}`;
    patchRecord(activeRecord.capaId, (r) => ({
      ...r,
      payload: {
        ...r.payload,
        completionEvidence: [
          ...r.payload.completionEvidence,
          {
            evidenceId: evId,
            label: evLabel.trim(),
            summary: evSummary.trim(),
            sourceRef: evRef.trim(),
            capturedAt: new Date().toISOString(),
            uploadedByUid: activeActor.uid,
            uploadedByName: activeActor.name,
            verifiedByHuman: false,
          },
        ],
      },
    }));
    pushAudit('aep.capa.evidence_added', `Bukti ${evId} diunggah ke ${activeRecord.capaCode}.`);
    setEvLabel('');
    setEvSummary('');
    setEvRef('');
    setFeedback({ type: 'ok', text: `Bukti penyelesaian ${evId} ditambahkan.` });
  };

  const handleSubmitVerification = () => {
    if (!activeRecord) return;
    if (!canTransitionCapaStatus(activeRecord.status, 'pending_verification')) {
      setFeedback({ type: 'err', text: `Transisi dari ${activeRecord.status} ke pending_verification tidak valid.` });
      return;
    }
    if (activeRecord.payload.completionEvidence.length === 0) {
      setFeedback({ type: 'err', text: 'Bukti penyelesaian wajib dilampirkan sebelum diajukan ke verifikasi independen.' });
      return;
    }
    patchRecord(activeRecord.capaId, (r) => ({ ...r, status: 'pending_verification' }));
    pushAudit('aep.capa.submitted_for_verification', `${activeRecord.capaCode} diajukan ke verifikasi independen.`);
    setFeedback({ type: 'ok', text: 'CAPA diajukan untuk verifikasi efektivitas independen.' });
  };

  const handleVerify = () => {
    if (!activeRecord) return;
    if (!hasAepCapaCapability(principal, 'aep.capa.verify')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.capa.verify.` });
      return;
    }
    if (activeRecord.status !== 'pending_verification') {
      setFeedback({ type: 'err', text: 'Verifikasi hanya berlaku saat status pending_verification.' });
      return;
    }
    const uploaders = new Set(activeRecord.payload.completionEvidence.map((e) => e.uploadedByUid));
    if (
      activeActor.uid === activeRecord.payload.picUid ||
      activeActor.uid === activeRecord.createdByUid ||
      uploaders.has(activeActor.uid)
    ) {
      pushAudit('aep.capa.independence_violation', `Ditolak: ${activeActor.uid} tidak independen dari PIC/pembuat/pengunggah.`);
      setFeedback({ type: 'err', text: 'Independensi gagal: verifikator tidak boleh sama dengan PIC, pembuat, atau pengunggah bukti.' });
      return;
    }
    if (verMethod.trim().length < 5) {
      setFeedback({ type: 'err', text: 'Metode verifikasi efektivitas wajib diisi.' });
      return;
    }
    const nextStatus: AepCapaStatus =
      verOutcome === 'not_effective' || verOutcome === 'partially_effective'
        ? 'in_progress'
        : 'pending_verification';
    patchRecord(activeRecord.capaId, (r) => ({
      ...r,
      status: nextStatus,
      payload: {
        ...r.payload,
        completionEvidence: r.payload.completionEvidence.map((e) => ({ ...e, verifiedByHuman: true })),
        effectivenessVerification: {
          verifiedByUid: activeActor.uid,
          verifiedByName: activeActor.name,
          verifiedAt: new Date().toISOString(),
          methodSummary: verMethod.trim(),
          outcome: verOutcome,
          followUpNote: 'Diverifikasi manusia secara independen pada simulasi.',
          isIndependentFromPic: true,
        },
      },
    }));
    pushAudit(`aep.capa.effectiveness_${verOutcome}`, `${activeRecord.capaCode} diverifikasi oleh ${activeActor.name}.`);
    setFeedback({ type: 'ok', text: `Hasil verifikasi '${AEP_CAPA_EFFECTIVENESS_LABELS[verOutcome]}' dicatat.` });
  };

  const handleClose = () => {
    if (!activeRecord) return;
    if (!hasAepCapaCapability(principal, 'aep.capa.close')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.capa.close.` });
      return;
    }
    if (!canTransitionCapaStatus(activeRecord.status, 'closed')) {
      setFeedback({ type: 'err', text: 'CAPA harus berada pada status pending_verification sebelum ditutup.' });
      return;
    }
    const uploaders = new Set(activeRecord.payload.completionEvidence.map((e) => e.uploadedByUid));
    if (
      activeActor.uid === activeRecord.payload.picUid ||
      activeActor.uid === activeRecord.createdByUid ||
      uploaders.has(activeActor.uid)
    ) {
      setFeedback({ type: 'err', text: 'Independensi gagal: penutup CAPA wajib independen dari PIC/pembuat/pengunggah.' });
      return;
    }
    if (
      activeRecord.requiresExecutiveApproval &&
      !hasAepCapaCapability(principal, 'aep.capa.close_executive')
    ) {
      setFeedback({ type: 'err', text: 'Penutupan CAPA L3/L4 wajib disetujui pejabat eksekutif (Department Head).' });
      return;
    }
    const blockers = validateCapaClosureReadiness(activeRecord.payload).filter((i) => i.severity === 'blocking');
    if (blockers.length > 0) {
      setFeedback({ type: 'err', text: `Penutupan diblokir: ${blockers[0].message}` });
      return;
    }
    patchRecord(activeRecord.capaId, (r) => ({
      ...r,
      status: 'closed',
      closedByUid: activeActor.uid,
      closedByName: activeActor.name,
      closedAt: new Date().toISOString(),
      closureComment: closeComment.trim() || 'Ditutup setelah verifikasi independen lengkap.',
    }));
    pushAudit('aep.capa.closed', `${activeRecord.capaCode} ditutup oleh ${activeActor.name}.`);
    setFeedback({ type: 'ok', text: `CAPA ${activeRecord.capaCode} berhasil ditutup.` });
  };

  const handleReopen = () => {
    if (!activeRecord) return;
    if (!hasAepCapaCapability(principal, 'aep.capa.reopen') || !canTransitionCapaStatus(activeRecord.status, 'reopened')) {
      setFeedback({ type: 'err', text: 'Hanya CAPA closed yang dapat dibuka kembali oleh peran berwenang.' });
      return;
    }
    if (reopenReason.trim().length < 5) {
      setFeedback({ type: 'err', text: 'Alasan pembukaan kembali wajib diisi (min. 5 karakter).' });
      return;
    }
    patchRecord(activeRecord.capaId, (r) => ({
      ...r,
      status: 'reopened',
      reopenReason: reopenReason.trim(),
      closedByUid: null,
      closedByName: null,
      closedAt: null,
      payload: { ...r.payload, effectivenessVerification: null },
    }));
    pushAudit('aep.capa.reopened', `${activeRecord.capaCode} dibuka kembali: ${reopenReason.trim()}`);
    setReopenReason('');
    setFeedback({ type: 'ok', text: `CAPA ${activeRecord.capaCode} dibuka kembali.` });
  };

  const handleExportCsv = () => {
    if (!hasAepCapaCapability(principal, 'aep.capa.export')) {
      setFeedback({ type: 'err', text: 'Peran Anda tidak memiliki izin ekspor CSV.' });
      return;
    }
    const header = ['capa_code', 'status', 'overdue_state', 'priority', 'target_due_date', 'pic_name', 'progress_percent', 'title'].join(',');
    const rows = [
      header,
      ...visibleRecords.map((r) =>
        [
          r.capaCode,
          r.status,
          computeCapaOverdueState(r, DEMO_NOW_ISO),
          r.payload.priority,
          r.payload.targetDueDate,
          r.payload.picName,
          r.payload.progressPercent,
          r.payload.title,
        ].map(csvSafeCell).join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capa-register-synthetic.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushAudit('aep.capa.exported_csv', 'Ekspor CSV register CAPA aman selesai.');
  };

  const handleReset = () => {
    setRecords(buildInitialRecords());
    setSelectedId('aep_capa_demo_01');
    setActorUid(DEMO_ACTORS[0].uid);
    setFeedback({ type: 'ok', text: 'Data preview CAPA direset ke kondisi awal sintetis.' });
    setAuditLog([
      {
        at: DEMO_NOW_ISO,
        actor: 'System Preview',
        action: 'aep.capa.reset',
        detail: 'Data preview direset.',
      },
    ]);
  };

  const navTabs: { id: PreviewTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard & Register' },
    { id: 'rca', label: 'RCA & Rencana' },
    { id: 'progress', label: 'Progres & Bukti' },
    { id: 'verify', label: 'Verifikasi & Tutup' },
    { id: 'audit', label: 'Audit & Kesiapan' },
  ];

  return (
    <div
      className="min-h-screen bg-[#F5F7FA] text-[#101828]"
      style={{ fontFamily: "'Public Sans', system-ui, sans-serif" }}
    >
      <header className="sticky top-0 z-20 bg-white border-b border-[#E4E7EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div
            className="text-base font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0"
            style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
          >
            ARFF CORE
          </div>
          <nav className="hidden lg:flex items-center gap-6">
            {navTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`text-sm whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors ${
                  tab === t.id
                    ? 'border-[#101828] text-[#101828] font-semibold'
                    : 'border-transparent text-[#475467] hover:text-[#101828]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <button
            onClick={handleExportCsv}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939] whitespace-nowrap shrink-0"
          >
            Unduh CSV
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-8 space-y-6">
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div className="space-y-1.5">
            <p className="text-xs text-[#667085]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              {AEP_SYNTHETIC_BANNER} · Pemantauan CAPA · Acuan Tanggal Sim: 2026-12-28
            </p>
            <h1
              className="text-2xl font-bold tracking-tight text-[#101828]"
              style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", textWrap: 'balance' }}
            >
              Corrective Action Monitoring (CAPA)
            </h1>
            <p className="text-sm text-[#475467] max-w-3xl">{AEP_CAPA_HONESTY_NOTICE}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <select
              aria-label="Pilih aktor demo"
              value={actorUid}
              onChange={(e) => {
                setActorUid(e.target.value);
                setFeedback(null);
              }}
              className="px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#101828]"
            >
              {DEMO_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>
            <button
              onClick={handleReset}
              className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-md text-[#344054] hover:bg-[#F9FAFB] whitespace-nowrap"
            >
              Reset Demo
            </button>
          </div>
        </section>

        <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
          {navTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs rounded-md whitespace-nowrap shrink-0 ${
                tab === t.id ? 'bg-[#101828] text-white font-semibold' : 'bg-white border border-[#E4E7EC] text-[#475467]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 text-sm border rounded-md ${
              feedback.type === 'ok'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* DASHBOARD & REGISTER */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                <p className="text-xs text-[#667085]">Total Terlihat</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {summary.total}
                </p>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                <p className="text-xs text-[#667085]">Aktif (Open / Berjalan)</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {summary.open + summary.inProgress + summary.reopened}
                </p>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                <p className="text-xs text-[#667085]">Overdue</p>
                <p className="mt-1 text-2xl font-semibold text-[#DC2626] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {summary.overdue}
                </p>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                <p className="text-xs text-[#667085]">Menunggu Verifikasi</p>
                <p className="mt-1 text-2xl font-semibold text-[#D97706] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {summary.pendingVerification}
                </p>
              </div>
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                <p className="text-xs text-[#667085]">Ditutup (Terverifikasi)</p>
                <p className="mt-1 text-2xl font-semibold text-[#16A34A] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                  {summary.closed}
                </p>
              </div>
            </div>

            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h2 className="text-base font-semibold" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                  Register Tindakan Korektif &amp; Preventif
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari kode / judul / PIC..."
                    className="px-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | AepCapaStatus)}
                    className="px-3 py-1.5 text-xs bg-white border border-[#D0D5DD] rounded-md"
                  >
                    <option value="all">Semua Status</option>
                    <option value="open">Open</option>
                    <option value="in_progress">Dalam Pelaksanaan</option>
                    <option value="pending_verification">Menunggu Verifikasi</option>
                    <option value="closed">Ditutup</option>
                    <option value="reopened">Dibuka Kembali</option>
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                      <th className="py-2 pr-4 font-medium">Kode</th>
                      <th className="py-2 pr-4 font-medium">Judul &amp; Kerahasiaan</th>
                      <th className="py-2 pr-4 font-medium">Prioritas</th>
                      <th className="py-2 pr-4 font-medium">Tenggat</th>
                      <th className="py-2 pr-4 font-medium">Status SLA</th>
                      <th className="py-2 pr-4 font-medium">Progres</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRecords.map((r) => {
                      const ov = computeCapaOverdueState(r, DEMO_NOW_ISO);
                      const isSel = activeRecord?.capaId === r.capaId;
                      return (
                        <tr
                          key={r.capaId}
                          onClick={() => setSelectedId(r.capaId)}
                          className={`border-b border-[#F2F4F7] cursor-pointer hover:bg-[#F9FAFB] ${
                            isSel ? 'bg-[#F2F4F7]' : ''
                          }`}
                        >
                          <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{r.capaCode}</td>
                          <td className="py-2.5 pr-4">
                            <div className="font-medium text-[#101828]">{r.payload.title}</div>
                            <div className="text-xs text-[#667085] font-mono">
                              {r.confidentialityLevel} · PIC: {r.payload.picName}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 text-xs whitespace-nowrap">{AEP_CAPA_PRIORITY_LABELS[r.payload.priority]}</td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums whitespace-nowrap">{r.payload.targetDueDate}</td>
                          <td className={`py-2.5 pr-4 text-xs font-medium whitespace-nowrap ${ov === 'overdue' ? 'text-[#DC2626]' : ov === 'due_soon' ? 'text-[#D97706]' : 'text-[#475467]'}`}>
                            {AEP_CAPA_OVERDUE_LABELS[ov]}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-right whitespace-nowrap">{r.payload.progressPercent}%</td>
                          <td className="py-2.5 text-xs whitespace-nowrap">{AEP_CAPA_STATUS_LABELS[r.status]}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!canRestricted && (
                <p className="text-xs text-[#667085]">
                  Catatan: Item berklasifikasi <span className="font-mono">L3_RESTRICTED</span> disembunyikan untuk peran{' '}
                  <span className="font-mono">{activeActor.role}</span>.
                </p>
              )}
            </section>
          </div>
        )}

        {/* RCA & ACTION PLAN */}
        {tab === 'rca' && activeRecord && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
              <p className="text-xs font-mono text-[#667085]">
                {activeRecord.capaCode} · {activeRecord.confidentialityLevel} · {AEP_CAPA_STATUS_LABELS[activeRecord.status]}
              </p>
              <h2 className="text-base font-semibold">Root Cause Analysis (Analisis Manusia)</h2>
              <p className="text-xs text-[#667085]">
                Metode: {AEP_CAPA_RCA_METHOD_LABELS[activeRecord.payload.rootCauseAnalysis.method]} · Status:{' '}
                {activeRecord.payload.rootCauseAnalysis.verificationStatus}
              </p>
              <p className="text-sm text-[#101828]">{activeRecord.payload.rootCauseAnalysis.rootCauseStatement || 'Belum dianalisis.'}</p>
              <ul className="list-disc pl-5 text-xs text-[#475467] space-y-1">
                {activeRecord.payload.rootCauseAnalysis.contributingFactors.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </section>
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
              <h2 className="text-base font-semibold">Rencana Tindakan Korektif &amp; Preventif</h2>
              <div className="space-y-3">
                {activeRecord.payload.actionPlan.map((a) => (
                  <div key={a.itemId} className="pb-3 border-b border-[#EAECF0]">
                    <p className="text-xs font-mono text-[#667085]">
                      {a.itemId} · {a.kind === 'corrective' ? 'Korektif' : 'Preventif'} · Non-Mandat Operasional
                    </p>
                    <p className="text-sm text-[#101828] mt-0.5">{a.description}</p>
                    {a.ownerNote && <p className="text-xs text-[#475467] mt-0.5">{a.ownerNote}</p>}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* PROGRESS & EVIDENCE */}
        {tab === 'progress' && activeRecord && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
              <h2 className="text-base font-semibold">Pembaruan Progres — {activeRecord.capaCode}</h2>
              <div className="grid md:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs text-[#667085] mb-1">Progres ({progPct}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={progPct}
                    onChange={(e) => setProgPct(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#667085] mb-1">Catatan Progres</label>
                  <input
                    value={progNote}
                    onChange={(e) => setProgNote(e.target.value)}
                    placeholder="Uraikan progres aktual (sintetis)"
                    className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <button
                  onClick={handleAddProgress}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939]"
                >
                  Simpan Progres
                </button>
              </div>
              <ul className="space-y-2 text-xs pt-3 border-t border-[#EAECF0]">
                {activeRecord.payload.progressUpdates.map((p) => (
                  <li key={p.updateId} className="pb-2 border-b border-[#F2F4F7] flex justify-between gap-4">
                    <span>
                      <span className="font-mono font-semibold">{p.progressPercent}%</span> — {p.note}
                    </span>
                    <span className="font-mono text-[#667085] shrink-0">{p.recordedByName}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
              <h2 className="text-base font-semibold">Bukti Penyelesaian (Evidence of Completion)</h2>
              <div className="grid md:grid-cols-4 gap-3 items-end">
                <input
                  value={evLabel}
                  onChange={(e) => setEvLabel(e.target.value)}
                  placeholder="Label bukti"
                  className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                />
                <input
                  value={evSummary}
                  onChange={(e) => setEvSummary(e.target.value)}
                  placeholder="Ringkasan bukti"
                  className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                />
                <input
                  value={evRef}
                  onChange={(e) => setEvRef(e.target.value)}
                  placeholder="Ref dokumen sintetis"
                  className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                />
                <button
                  onClick={handleAddEvidence}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939]"
                >
                  Tambah Bukti
                </button>
              </div>
              {activeRecord.payload.completionEvidence.length === 0 ? (
                <p className="text-xs text-[#667085]">Belum ada bukti penyelesaian dilampirkan.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {activeRecord.payload.completionEvidence.map((e) => (
                    <li key={e.evidenceId} className="pb-2 border-b border-[#F2F4F7] flex justify-between gap-4">
                      <span>
                        <span className="font-mono font-semibold">{e.evidenceId}</span> · {e.label} — {e.summary} ({e.sourceRef})
                      </span>
                      <span className="font-mono text-[#667085] shrink-0">
                        {e.verifiedByHuman ? 'Terverifikasi' : 'Belum diverifikasi'} · {e.uploadedByUid}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="pt-2">
                <button
                  onClick={handleSubmitVerification}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939]"
                >
                  Ajukan ke Verifikasi Independen
                </button>
              </div>
            </section>
          </div>
        )}

        {/* VERIFY & CLOSE */}
        {tab === 'verify' && activeRecord && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
              <p className="text-xs font-mono text-[#667085]">
                {activeRecord.capaCode} · {activeRecord.confidentialityLevel} · Status: {AEP_CAPA_STATUS_LABELS[activeRecord.status]} · PIC: {activeRecord.payload.picUid}
              </p>
              <h2 className="text-base font-semibold">Verifikasi Efektivitas Independen &amp; Penutupan CAPA</h2>
              <div className="grid md:grid-cols-3 gap-3">
                <input
                  value={verMethod}
                  onChange={(e) => setVerMethod(e.target.value)}
                  placeholder="Metode verifikasi manusia (min 5 char)"
                  className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                />
                <select
                  value={verOutcome}
                  onChange={(e) => setVerOutcome(e.target.value as AepCapaEffectivenessOutcome)}
                  className="px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md"
                >
                  <option value="effective_observed">Efektif (Teramati dengan Bukti)</option>
                  <option value="partially_effective">Efektif Sebagian</option>
                  <option value="not_effective">Belum Efektif</option>
                  <option value="pending_verification">PENDING VERIFICATION</option>
                </select>
                <button
                  onClick={handleVerify}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939]"
                >
                  Catat Verifikasi Independen
                </button>
              </div>

              <div className="pt-4 border-t border-[#EAECF0] grid md:grid-cols-2 gap-3">
                <div className="flex gap-2">
                  <input
                    value={closeComment}
                    onChange={(e) => setCloseComment(e.target.value)}
                    placeholder="Komentar penutupan CAPA"
                    className="flex-1 px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                  />
                  <button
                    onClick={handleClose}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#166534] rounded-md hover:bg-[#14532D] whitespace-nowrap"
                  >
                    Tutup CAPA
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Alasan buka kembali (reopen)"
                    className="flex-1 px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
                  />
                  <button
                    onClick={handleReopen}
                    className="px-4 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F9FAFB] whitespace-nowrap"
                  >
                    Reopen
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* AUDIT & READINESS */}
        {tab === 'audit' && activeRecord && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
              <h2 className="text-base font-semibold">Kesiapan Penutupan — {activeRecord.capaCode}</h2>
              {readiness.length === 0 ? (
                <p className="text-xs text-[#166534]">Seluruh syarat penutupan terpenuhi.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {readiness.map((iss, idx) => (
                    <li key={`${iss.code}-${idx}`} className="pb-2 border-b border-[#F2F4F7] flex justify-between gap-4">
                      <span>
                        <span className="font-mono font-semibold">{iss.severity === 'blocking' ? 'BLOCKING' : 'WARNING'}</span> · {iss.message}
                      </span>
                      <span className="font-mono text-[#667085] shrink-0">{iss.code}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
              <h2 className="text-base font-semibold">Jejak Audit (Preview Lokal)</h2>
              <ul className="space-y-2 text-xs">
                {auditLog.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="pb-2 border-b border-[#F2F4F7] flex flex-col sm:flex-row sm:justify-between gap-1">
                    <span>
                      <span className="font-mono">{e.action}</span> — {e.detail}
                    </span>
                    <span className="font-mono text-[#667085] shrink-0">{e.actor}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
