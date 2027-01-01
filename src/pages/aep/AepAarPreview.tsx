import { useMemo, useState } from 'react';
import {
  AEP_AAR_ACTION_STATUS_LABELS,
  AEP_AAR_DISCLAIMER,
  AEP_AAR_NO_SCORE_NOTICE,
  AEP_AAR_PRIORITY_LABELS,
  AEP_AAR_SOURCE_MODULE_LABELS,
  AEP_AAR_STATUS_LABELS,
  AEP_SYNTHETIC_BANNER,
  buildSyntheticSeedAarPayload,
  canTransitionAarStatus,
  hasAepAarCapability,
  isRestrictedAarConfidentiality,
  validateAarCompleteness,
  type AepAarPayload,
  type AepAarRecommendation,
  type AepAarStatus,
} from '../../../shared/aepAar.ts';
import {
  AEP_EVAL_FINDING_SEVERITY_LABELS,
  AEP_EVAL_RATING_LABELS,
  AEP_EVAL_VERIFICATION_LABELS,
} from '../../../shared/aepEvaluation.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

type PreviewTab = 'overview' | 'timeline' | 'findings' | 'evidence' | 'governance' | 'print';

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
  { uid: 'eval_demo_01', name: 'Evaluator Demo 01', role: 'evaluator', label: 'Evaluator (Pembuat / Pengaju)' },
  { uid: 'sro_demo_01', name: 'Safety & Risk Demo 01', role: 'safety_risk_officer', label: 'Safety & Risk Officer (Peninjau L2)' },
  { uid: 'head_demo_01', name: 'Department Head Demo 01', role: 'department_head', label: 'Department Head (Eksekutif L3/L4)' },
  { uid: 'aud_demo_01', name: 'Auditor Demo 01', role: 'auditor', label: 'Auditor (Baca Non-Terbatas)' },
];

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatSimSec(seconds: number | null): string {
  if (seconds === null) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AepAarPreview() {
  const [tab, setTab] = useState<PreviewTab>('overview');
  const [actorUid, setActorUid] = useState<string>(DEMO_ACTORS[0].uid);
  const [payload, setPayload] = useState<AepAarPayload>(() => buildSyntheticSeedAarPayload());
  const [status, setStatus] = useState<AepAarStatus>('draft');
  const [version, setVersion] = useState<number>(1);
  const [confidentiality, setConfidentiality] = useState<ConfidentialityLevel>('L2_INTERNAL');
  const [createdByUid, setCreatedByUid] = useState<string>(DEMO_ACTORS[0].uid);
  const [submittedByUid, setSubmittedByUid] = useState<string | null>(null);
  const [reviewedByName, setReviewedByName] = useState<string | null>(null);
  const [reviewedAt, setReviewedAt] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [newRecTitle, setNewRecTitle] = useState('');
  const [newRecSummary, setNewRecSummary] = useState('');
  const [newRecFindingId, setNewRecFindingId] = useState('aar_fnd_01');
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([
    {
      at: new Date().toISOString(),
      actor: 'Evaluator Demo 01 (evaluator)',
      action: 'aep.aar.created',
      detail: 'Draf AAR sintetis dibuat dari data benih Inc. 01–07 (tanpa skor numerik).',
    },
  ]);

  const activeActor = useMemo(
    () => DEMO_ACTORS.find((a) => a.uid === actorUid) ?? DEMO_ACTORS[0],
    [actorUid]
  );

  const actorPrincipal = useMemo(
    () => ({ role: activeActor.role, permissions: getRolePermissions(activeActor.role) }),
    [activeActor]
  );

  const isRestricted = isRestrictedAarConfidentiality(confidentiality);
  const canReadCurrent = !isRestricted || hasAepAarCapability(actorPrincipal, 'aep.aar.restricted_read');
  const isFinalized = status === 'approved';
  const validationIssues = useMemo(() => validateAarCompleteness(payload), [payload]);
  const blockingCount = validationIssues.filter((i) => i.severity === 'blocking').length;
  const warningCount = validationIssues.filter((i) => i.severity === 'warning').length;

  const pushAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      { at: new Date().toISOString(), actor: `${activeActor.name} (${activeActor.role})`, action, detail },
      ...prev,
    ]);
  };

  const handleToggleEvidenceVerify = (evidenceId: string) => {
    if (status !== 'draft') {
      setFeedback({ type: 'err', text: 'AAR terkunci dan tidak dapat disunting pada status ini.' });
      return;
    }
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.edit')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.aar.edit.` });
      return;
    }
    setPayload((prev) => ({
      ...prev,
      evidenceReferences: prev.evidenceReferences.map((e) =>
        e.evidenceId === evidenceId ? { ...e, verifiedByHuman: !e.verifiedByHuman } : e
      ),
    }));
    pushAudit('aep.aar.evidence_toggled', `Status verifikasi manusia bukti ${evidenceId} diperbarui.`);
    setFeedback({ type: 'ok', text: `Bukti ${evidenceId} diperbarui.` });
  };

  const handleAddRecommendation = () => {
    if (status !== 'draft') {
      setFeedback({ type: 'err', text: 'Rekomendasi hanya dapat ditambahkan pada status draft.' });
      return;
    }
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.edit')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.aar.edit.` });
      return;
    }
    if (newRecTitle.trim().length < 4 || newRecSummary.trim().length < 6) {
      setFeedback({ type: 'err', text: 'Judul dan ringkasan tindakan korektif wajib diisi.' });
      return;
    }
    const actionId = `aar_act_${String(payload.recommendations.length + 1).padStart(2, '0')}`;
    const item: AepAarRecommendation = {
      actionId,
      title: newRecTitle.trim(),
      correctiveActionSummary: newRecSummary.trim(),
      linkedFindingIds: [newRecFindingId],
      linkedAfiIds: [],
      ownerAgencyCode: 'SYNTH-AG-ARFF',
      ownerRoleCode: 'SYNTH-ROLE-EVALUATOR',
      priority: 'medium',
      targetWindowLabel: 'PENDING_MGMT_DECISION',
      verificationNote: 'Usulan non-operasional menunggu persetujuan manajemen.',
      actionStatus: 'proposed_human_review',
      isOperationalMandate: false,
    };
    setPayload((prev) => ({ ...prev, recommendations: [...prev.recommendations, item] }));
    setNewRecTitle('');
    setNewRecSummary('');
    pushAudit('aep.aar.recommendation_added', `Usulan ${actionId} ditautkan ke ${newRecFindingId}.`);
    setFeedback({ type: 'ok', text: `Usulan tindakan korektif ${actionId} ditambahkan.` });
  };

  const handleSubmit = () => {
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.submit')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.aar.submit.` });
      return;
    }
    if (!canTransitionAarStatus(status, 'in_review')) {
      setFeedback({ type: 'err', text: `Transisi dari ${status} ke in_review tidak diizinkan.` });
      return;
    }
    if (blockingCount > 0) {
      setFeedback({ type: 'err', text: `Pengajuan diblokir: ${blockingCount} masalah kelengkapan wajib diperbaiki.` });
      return;
    }
    setStatus('in_review');
    setSubmittedByUid(activeActor.uid);
    pushAudit('aep.aar.submitted', `Diajukan ke tinjauan manajemen (${warningCount} peringatan verifikasi).`);
    setFeedback({ type: 'ok', text: 'AAR diajukan untuk tinjauan manusia.' });
  };

  const handleReview = (decision: 'approved' | 'rejected') => {
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.approve')) {
      setFeedback({ type: 'err', text: `Peran ${activeActor.role} tidak memiliki izin aep.aar.approve.` });
      return;
    }
    if (!canTransitionAarStatus(status, decision)) {
      setFeedback({ type: 'err', text: `Transisi dari ${status} ke ${decision} tidak diizinkan.` });
      return;
    }
    if (activeActor.uid === createdByUid || activeActor.uid === submittedByUid) {
      pushAudit('aep.aar.sod_violation', 'Ditolak: pembuat/pengaju tidak boleh menyetujui laporannya sendiri.');
      setFeedback({ type: 'err', text: 'SoD: pembuat atau pengaju AAR tidak dapat menyetujui/menolak laporannya sendiri.' });
      return;
    }
    if (isRestricted && decision === 'approved' && !hasAepAarCapability(actorPrincipal, 'aep.aar.approve_executive')) {
      setFeedback({ type: 'err', text: 'Klasifikasi L3/L4 wajib disetujui pejabat eksekutif (Department Head).' });
      return;
    }
    const comment = reviewComment.trim() || (decision === 'approved' ? 'Disetujui dalam simulasi non-produksi.' : 'Dikembalikan untuk revisi bukti.');
    setStatus(decision);
    setReviewedByName(activeActor.name);
    setReviewedAt(new Date().toISOString());
    setReviewComment(comment);
    pushAudit(
      decision === 'approved' ? 'aep.aar.approved_finalized' : 'aep.aar.rejected',
      comment
    );
    setFeedback({
      type: 'ok',
      text: decision === 'approved' ? 'AAR disetujui manusia dan berstatus FINAL (terkunci).' : 'AAR dikembalikan (rejected).',
    });
  };

  const handleReopen = () => {
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.edit') || !canTransitionAarStatus(status, 'draft')) {
      setFeedback({ type: 'err', text: 'Hanya status rejected yang dapat dibuka kembali oleh peran penyunting.' });
      return;
    }
    setStatus('draft');
    pushAudit('aep.aar.reopened', 'AAR dibuka kembali ke draft untuk perbaikan.');
    setFeedback({ type: 'ok', text: 'AAR kembali ke status draft.' });
  };

  const handleNewVersion = () => {
    if (status !== 'approved' || !hasAepAarCapability(actorPrincipal, 'aep.aar.create')) {
      setFeedback({ type: 'err', text: 'Versi baru hanya dapat dibuat dari status approved oleh pembuat berwenang.' });
      return;
    }
    setVersion((v) => v + 1);
    setStatus('draft');
    setCreatedByUid(activeActor.uid);
    setSubmittedByUid(null);
    setReviewedByName(null);
    setReviewedAt(null);
    setReviewComment('');
    pushAudit('aep.aar.version_created', `Versi baru v${version + 1} dibuat dari v${version}.`);
    setFeedback({ type: 'ok', text: `Versi baru v${version + 1} (draft) dibuat.` });
  };

  const handleArchive = () => {
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.archive') || !canTransitionAarStatus(status, 'archived')) {
      setFeedback({ type: 'err', text: 'Pengarsipan memerlukan izin aep.aar.archive dan transisi valid.' });
      return;
    }
    setStatus('archived');
    pushAudit('aep.aar.archived', 'AAR diarsipkan (immutable).');
    setFeedback({ type: 'ok', text: 'AAR berhasil diarsipkan.' });
  };

  const handleExportCsv = () => {
    if (!hasAepAarCapability(actorPrincipal, 'aep.aar.export')) {
      setFeedback({ type: 'err', text: 'Peran Anda tidak memiliki izin ekspor CSV.' });
      return;
    }
    const header = ['aar_code', 'version', 'status', 'section', 'id', 'title', 'rating_or_priority', 'verification', 'evidence_links', 'detail'].join(',');
    const rows = [
      header,
      ...payload.evaluationResults.map((er) =>
        [payload.aarCode, version, status, 'evaluation_result', er.resultId, er.objectiveLabel, er.qualitativeRating, er.sourceVerificationStatus, er.evidenceIds.join('; '), er.humanRationale].map(csvSafeCell).join(',')
      ),
      ...payload.findings.map((f) =>
        [payload.aarCode, version, status, 'finding', f.findingId, f.title, f.severity, f.sourceVerificationStatus, f.evidenceIds.join('; '), f.description].map(csvSafeCell).join(',')
      ),
      ...payload.recommendations.map((r) =>
        [payload.aarCode, version, status, 'recommendation', r.actionId, r.title, r.priority, r.actionStatus, [...r.linkedFindingIds, ...r.linkedAfiIds].join('; '), r.correctiveActionSummary].map(csvSafeCell).join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payload.aarCode}-v${version}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushAudit('aep.aar.exported_csv', 'Ekspor CSV aman (formula-injection neutralized) berhasil.');
  };

  const handleResetDemo = () => {
    setPayload(buildSyntheticSeedAarPayload());
    setStatus('draft');
    setVersion(1);
    setConfidentiality('L2_INTERNAL');
    setActorUid(DEMO_ACTORS[0].uid);
    setCreatedByUid(DEMO_ACTORS[0].uid);
    setSubmittedByUid(null);
    setReviewedByName(null);
    setReviewedAt(null);
    setReviewComment('');
    setFeedback({ type: 'ok', text: 'Simulasi AAR direset ke kondisi awal sintetis.' });
    setAuditLog([
      {
        at: new Date().toISOString(),
        actor: 'System Preview',
        action: 'aep.aar.reset',
        detail: 'Data preview direset ke payload sintetis awal.',
      },
    ]);
  };

  const handlePrint = () => {
    setTab('print');
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const navTabs: { id: PreviewTab; label: string }[] = [
    { id: 'overview', label: 'Ikhtisar' },
    { id: 'timeline', label: 'Kronologi & Hasil' },
    { id: 'findings', label: 'Kekuatan & Temuan' },
    { id: 'evidence', label: 'Bukti & Rekomendasi' },
    { id: 'governance', label: 'Persetujuan & Audit' },
    { id: 'print', label: 'Pratinjau A4' },
  ];

  return (
    <div
      className="min-h-screen bg-[#F5F7FA] text-[#101828]"
      style={{ fontFamily: "'Public Sans', system-ui, sans-serif" }}
    >
      {/* Top Bar Contract (3 zones, hidden when printing) */}
      <header className="print:hidden sticky top-0 z-20 bg-white border-b border-[#E4E7EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div
            className="text-base font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0"
            style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
          >
            ARFF CORE
          </div>
          <nav className="hidden lg:flex items-center gap-6 overflow-x-auto">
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
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939] transition-colors whitespace-nowrap shrink-0"
          >
            Cetak A4
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-8 print:max-w-none print:p-0">
        {/* Workspace Toolbar (hidden on print) */}
        <section className="print:hidden mb-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#E4E7EC] pb-5">
            <div className="space-y-1.5">
              <p className="text-xs text-[#667085]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                {AEP_SYNTHETIC_BANNER} · {payload.aarCode} · v{version} · {confidentiality} · {AEP_AAR_STATUS_LABELS[status]}
              </p>
              <h1
                className="text-2xl font-bold tracking-tight text-[#101828]"
                style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", textWrap: 'balance' }}
              >
                {payload.title}
              </h1>
              <p className="text-sm text-[#475467] max-w-3xl">{AEP_AAR_NO_SCORE_NOTICE}</p>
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
                onClick={handleExportCsv}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-md text-[#344054] hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
              >
                Unduh CSV
              </button>
              <button
                onClick={handleResetDemo}
                className="px-3 py-2 text-xs font-medium bg-white border border-[#D0D5DD] rounded-md text-[#344054] hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
              >
                Reset Demo
              </button>
            </div>
          </div>

          {/* Mobile Tabs */}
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
        </section>

        {!canReadCurrent ? (
          <section className="print:hidden bg-white border border-[#E4E7EC] rounded-lg p-8">
            <h2 className="text-lg font-semibold text-[#101828] mb-2">Akses Dibatasi ({confidentiality})</h2>
            <p className="text-sm text-[#475467]">
              Peran <span className="font-mono">{activeActor.role}</span> tidak memiliki izin{' '}
              <span className="font-mono">aep.aar.restricted_read</span> untuk melihat laporan berklasifikasi terbatas.
              Silakan ganti aktor ke Safety &amp; Risk Officer atau Department Head.
            </p>
          </section>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                    <p className="text-xs text-[#667085]">Bukti Terdaftar</p>
                    <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {payload.evidenceReferences.length}
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">Terlacak ke sumber Inc. 01–07</p>
                  </div>
                  <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                    <p className="text-xs text-[#667085]">Temuan &amp; AFI</p>
                    <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {payload.findings.length + payload.areasForImprovement.length}
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">
                      {payload.findings.length} temuan · {payload.areasForImprovement.length} AFI
                    </p>
                  </div>
                  <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                    <p className="text-xs text-[#667085]">Usulan Tindakan</p>
                    <p className="mt-1 text-2xl font-semibold text-[#101828] tabular-nums" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {payload.recommendations.length}
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">Bukan mandat operasional</p>
                  </div>
                  <div className="bg-white border border-[#E4E7EC] rounded-lg p-5">
                    <p className="text-xs text-[#667085]">Status Finalisasi</p>
                    <p className="mt-1 text-lg font-semibold text-[#101828]">
                      {isFinalized ? 'Final (Disetujui)' : 'Belum Final'}
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">
                      {blockingCount} blokir · {warningCount} peringatan
                    </p>
                  </div>
                </div>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    01. Ringkasan Eksekutif (Sintesis Manusia)
                  </h2>
                  <div className="grid md:grid-cols-2 gap-6 text-sm text-[#344054]">
                    <div>
                      <p className="text-xs font-medium text-[#667085] mb-1">Tujuan Laporan</p>
                      <p>{payload.executiveSummary.purpose}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#667085] mb-1">Ruang Lingkup</p>
                      <p>{payload.executiveSummary.scopeSummary}</p>
                    </div>
                    <div className="md:col-span-2 pt-3 border-t border-[#EAECF0]">
                      <p className="text-xs font-medium text-[#667085] mb-1">Sintesis Keseluruhan Evaluator Manusia</p>
                      <p className="text-[#101828]">{payload.executiveSummary.overallHumanSynthesis}</p>
                    </div>
                    <div className="md:col-span-2 pt-3 border-t border-[#EAECF0]">
                      <p className="text-xs font-medium text-[#667085] mb-1">Batasan &amp; Catatan Non-Produksi</p>
                      <p className="text-[#475467]">{payload.executiveSummary.limitationsNote}</p>
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    02. Ikhtisar Latihan &amp; Objektif
                  </h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm pb-4 border-b border-[#EAECF0]">
                    <div>
                      <p className="text-xs text-[#667085]">Kode Latihan</p>
                      <p className="font-mono text-[#101828]">{payload.exerciseOverview.exerciseCode}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#667085]">Jenis</p>
                      <p className="font-mono text-[#101828]">{payload.exerciseOverview.exerciseTypeCode}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#667085]">Lokasi (Sintetis)</p>
                      <p className="text-[#101828]">{payload.exerciseOverview.syntheticLocationLabel}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#667085]">Instansi Peserta</p>
                      <p className="font-mono text-[#101828]">{payload.exerciseOverview.participatingAgencyCodes.join(' · ')}</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">Kode Objektif</th>
                          <th className="py-2 pr-4 font-medium">Deskripsi</th>
                          <th className="py-2 font-medium">Status Sumber</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.exerciseOverview.objectives.map((o) => (
                          <tr key={o.objectiveCode} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4 font-mono text-xs text-[#101828] whitespace-nowrap">{o.objectiveCode}</td>
                            <td className="py-2.5 pr-4 text-[#344054]">{o.objectiveLabel}</td>
                            <td className="py-2.5 text-xs text-[#475467] whitespace-nowrap">
                              {AEP_EVAL_VERIFICATION_LABELS[o.sourceVerificationStatus]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TIMELINE & EVALUATION RESULTS TAB */}
            {tab === 'timeline' && (
              <div className="space-y-6">
                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    03. Kronologi Latihan (Simulasi)
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">Event</th>
                          <th className="py-2 pr-4 font-medium">Waktu Sim</th>
                          <th className="py-2 pr-4 font-medium">Fase &amp; Ringkasan</th>
                          <th className="py-2 pr-4 font-medium">Bukti</th>
                          <th className="py-2 font-medium">Status Sumber</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.timeline.map((t) => (
                          <tr key={t.timelineId} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{t.eventId}</td>
                            <td className="py-2.5 pr-4 font-mono text-xs tabular-nums whitespace-nowrap">{formatSimSec(t.observedSimElapsedSeconds)}</td>
                            <td className="py-2.5 pr-4">
                              <div className="font-medium text-[#101828]">{t.phaseLabel}</div>
                              <div className="text-xs text-[#475467]">{t.milestoneSummary}</div>
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-xs text-[#475467]">{t.evidenceIds.join(', ') || '—'}</td>
                            <td className="py-2.5 text-xs text-[#475467] whitespace-nowrap">{AEP_EVAL_VERIFICATION_LABELS[t.sourceVerificationStatus]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                      04. Hasil Evaluasi Kualitatif (Tanpa Skor Numerik)
                    </h2>
                    <span className="text-xs text-[#667085]">Penilaian manusia berbasis bukti</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">Objektif</th>
                          <th className="py-2 pr-4 font-medium">Status Kualitatif</th>
                          <th className="py-2 pr-4 font-medium">Rasional Evaluator</th>
                          <th className="py-2 font-medium">Bukti</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.evaluationResults.map((er) => (
                          <tr key={er.resultId} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4">
                              <div className="font-mono text-xs text-[#101828]">{er.objectiveCode}</div>
                              <div className="text-xs text-[#475467]">{er.objectiveLabel}</div>
                            </td>
                            <td className="py-2.5 pr-4 text-xs font-medium text-[#101828] whitespace-nowrap">
                              {AEP_EVAL_RATING_LABELS[er.qualitativeRating]}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-[#344054]">{er.humanRationale}</td>
                            <td className="py-2.5 font-mono text-xs text-[#475467]">{er.evidenceIds.join(', ') || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* STRENGTHS, AFIs & FINDINGS TAB */}
            {tab === 'findings' && (
              <div className="space-y-6">
                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    05. Kekuatan (Strengths) &amp; Area Peningkatan (AFI)
                  </h2>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#475467]">Kekuatan Teramati</p>
                      {payload.strengths.map((s) => (
                        <div key={s.strengthId} className="pb-3 border-b border-[#EAECF0]">
                          <p className="text-sm font-medium text-[#101828]">{s.title}</p>
                          <p className="text-xs text-[#475467] mt-1">{s.description}</p>
                          <p className="text-xs text-[#667085] mt-1 font-mono">
                            {s.strengthId} · Bukti: {s.evidenceIds.join(', ')}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#475467]">Area Peningkatan (AFI)</p>
                      {payload.areasForImprovement.map((a) => (
                        <div key={a.afiId} className="pb-3 border-b border-[#EAECF0]">
                          <p className="text-sm font-medium text-[#101828]">{a.title}</p>
                          <p className="text-xs text-[#475467] mt-1">{a.description}</p>
                          <p className="text-xs text-[#667085] mt-1 font-mono">
                            {a.afiId} · Bukti: {a.evidenceIds.join(', ')} · {AEP_EVAL_VERIFICATION_LABELS[a.sourceVerificationStatus]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    06. Temuan Formal (Findings)
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">ID</th>
                          <th className="py-2 pr-4 font-medium">Tingkat</th>
                          <th className="py-2 pr-4 font-medium">Temuan &amp; Deskripsi</th>
                          <th className="py-2 font-medium">Bukti Tertaut</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.findings.map((f) => (
                          <tr key={f.findingId} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{f.findingId}</td>
                            <td className="py-2.5 pr-4 text-xs whitespace-nowrap">{AEP_EVAL_FINDING_SEVERITY_LABELS[f.severity]}</td>
                            <td className="py-2.5 pr-4">
                              <div className="font-medium text-[#101828]">{f.title}</div>
                              <div className="text-xs text-[#475467]">{f.description}</div>
                            </td>
                            <td className="py-2.5 font-mono text-xs text-[#475467] whitespace-nowrap">{f.evidenceIds.join(', ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* EVIDENCE & RECOMMENDATIONS TAB */}
            {tab === 'evidence' && (
              <div className="space-y-6">
                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    Referensi &amp; Keterlacakan Bukti (Inc. 01–07)
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">ID Bukti</th>
                          <th className="py-2 pr-4 font-medium">Modul Sumber</th>
                          <th className="py-2 pr-4 font-medium">Ringkasan</th>
                          <th className="py-2 pr-4 font-medium">Verifikasi Sumber</th>
                          <th className="py-2 font-medium">Verifikasi Manusia</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.evidenceReferences.map((e) => (
                          <tr key={e.evidenceId} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{e.evidenceId}</td>
                            <td className="py-2.5 pr-4 text-xs text-[#344054] whitespace-nowrap">
                              {AEP_AAR_SOURCE_MODULE_LABELS[e.sourceModule]} · <span className="font-mono">{e.sourceRefId}</span>
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-[#344054]">{e.summary}</td>
                            <td className="py-2.5 pr-4 text-xs text-[#475467] whitespace-nowrap">{AEP_EVAL_VERIFICATION_LABELS[e.sourceVerificationStatus]}</td>
                            <td className="py-2.5 whitespace-nowrap">
                              <button
                                onClick={() => handleToggleEvidenceVerify(e.evidenceId)}
                                className="text-xs font-medium text-[#101828] underline underline-offset-2 hover:text-[#475467]"
                              >
                                {e.verifiedByHuman ? 'Terverifikasi (Ubah)' : 'Belum (Verifikasi)'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    07. Rekomendasi &amp; Usulan Tindakan Korektif
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-[#EAECF0] text-xs text-[#667085]">
                          <th className="py-2 pr-4 font-medium">ID</th>
                          <th className="py-2 pr-4 font-medium">Rekomendasi</th>
                          <th className="py-2 pr-4 font-medium">Tautan Temuan/AFI</th>
                          <th className="py-2 pr-4 font-medium">Prioritas</th>
                          <th className="py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.recommendations.map((r) => (
                          <tr key={r.actionId} className="border-b border-[#F2F4F7]">
                            <td className="py-2.5 pr-4 font-mono text-xs whitespace-nowrap">{r.actionId}</td>
                            <td className="py-2.5 pr-4">
                              <div className="font-medium text-[#101828]">{r.title}</div>
                              <div className="text-xs text-[#475467]">{r.correctiveActionSummary}</div>
                            </td>
                            <td className="py-2.5 pr-4 font-mono text-xs text-[#475467] whitespace-nowrap">
                              {[...r.linkedFindingIds, ...r.linkedAfiIds].join(', ')}
                            </td>
                            <td className="py-2.5 pr-4 text-xs whitespace-nowrap">{AEP_AAR_PRIORITY_LABELS[r.priority]}</td>
                            <td className="py-2.5 text-xs text-[#475467] whitespace-nowrap">{AEP_AAR_ACTION_STATUS_LABELS[r.actionStatus]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {status === 'draft' && (
                    <div className="pt-4 border-t border-[#EAECF0] grid md:grid-cols-4 gap-3 items-end">
                      <div className="md:col-span-1">
                        <label className="block text-xs text-[#667085] mb-1">Tautkan ke Temuan</label>
                        <select
                          value={newRecFindingId}
                          onChange={(e) => setNewRecFindingId(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md"
                        >
                          {payload.findings.map((f) => (
                            <option key={f.findingId} value={f.findingId}>
                              {f.findingId}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-1">
                        <label className="block text-xs text-[#667085] mb-1">Judul Usulan</label>
                        <input
                          value={newRecTitle}
                          onChange={(e) => setNewRecTitle(e.target.value)}
                          placeholder="Ringkas & non-operasional"
                          className="w-full px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md"
                        />
                      </div>
                      <div className="md:col-span-1">
                        <label className="block text-xs text-[#667085] mb-1">Ringkasan Tindak Lanjut</label>
                        <input
                          value={newRecSummary}
                          onChange={(e) => setNewRecSummary(e.target.value)}
                          placeholder="Menunggu tinjauan manajemen"
                          className="w-full px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md"
                        />
                      </div>
                      <button
                        onClick={handleAddRecommendation}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939] whitespace-nowrap"
                      >
                        Tambah Usulan
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* GOVERNANCE, APPROVAL & AUDIT TAB */}
            {tab === 'governance' && (
              <div className="space-y-6">
                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#101828]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                    08. Tinjauan Manajemen, SoD &amp; Finalisasi Manusia
                  </h2>
                  <div className="grid md:grid-cols-3 gap-4 text-sm pb-4 border-b border-[#EAECF0]">
                    <div>
                      <p className="text-xs text-[#667085] mb-1">Klasifikasi Kerahasiaan</p>
                      <select
                        value={confidentiality}
                        disabled={status !== 'draft'}
                        onChange={(e) => setConfidentiality(e.target.value as ConfidentialityLevel)}
                        className="w-full px-3 py-2 text-xs bg-white border border-[#D0D5DD] rounded-md disabled:bg-[#F9FAFB]"
                      >
                        <option value="L2_INTERNAL">L2_INTERNAL</option>
                        <option value="L3_RESTRICTED">L3_RESTRICTED (Eksekutif Wajib)</option>
                        <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL (Eksekutif Wajib)</option>
                      </select>
                    </div>
                    <div>
                      <p className="text-xs text-[#667085] mb-1">Pembuat / Pengaju</p>
                      <p className="text-xs font-mono text-[#101828] pt-2">
                        {createdByUid} / {submittedByUid ?? 'belum diajukan'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#667085] mb-1">Persetujuan Final</p>
                      <p className="text-xs text-[#101828] pt-2">
                        {isFinalized && reviewedByName ? `${reviewedByName} (${reviewedAt?.slice(0, 10)})` : 'Menunggu human approval'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <input
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Catatan tinjauan manajemen (wajib saat menyetujui atau menolak)"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button onClick={handleSubmit} className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-md hover:bg-[#1D2939]">
                        Ajukan Tinjauan
                      </button>
                      <button onClick={() => handleReview('approved')} className="px-4 py-2 text-xs font-semibold text-white bg-[#166534] rounded-md hover:bg-[#14532D]">
                        Setujui &amp; Finalisasi
                      </button>
                      <button onClick={() => handleReview('rejected')} className="px-4 py-2 text-xs font-semibold text-[#991B1B] bg-white border border-[#FECACA] rounded-md hover:bg-[#FEF2F2]">
                        Tolak (Revisi)
                      </button>
                      <button onClick={handleReopen} className="px-4 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F9FAFB]">
                        Buka Kembali Draf
                      </button>
                      <button onClick={handleNewVersion} className="px-4 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F9FAFB]">
                        Buat Versi Baru
                      </button>
                      <button onClick={handleArchive} className="px-4 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] rounded-md hover:bg-[#F9FAFB]">
                        Arsipkan
                      </button>
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#101828]">Hasil Validasi Keterlacakan Bukti</h3>
                  {validationIssues.length === 0 ? (
                    <p className="text-xs text-[#166534]">Tidak ada masalah penghambat maupun peringatan.</p>
                  ) : (
                    <ul className="space-y-2 text-xs">
                      {validationIssues.map((iss, idx) => (
                        <li key={`${iss.code}-${iss.refId}-${idx}`} className="pb-2 border-b border-[#F2F4F7] flex justify-between gap-4">
                          <span className="text-[#344054]">
                            <span className="font-mono font-semibold">{iss.severity === 'blocking' ? 'BLOCKING' : 'WARNING'}</span> · {iss.message}
                          </span>
                          <span className="font-mono text-[#667085] shrink-0">{iss.code}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#101828]">Jejak Audit (Preview Lokal)</h3>
                  <ul className="space-y-2 text-xs">
                    {auditLog.map((e, i) => (
                      <li key={`${e.at}-${i}`} className="pb-2 border-b border-[#F2F4F7] flex flex-col sm:flex-row sm:justify-between gap-1">
                        <span className="text-[#101828]">
                          <span className="font-mono">{e.action}</span> — {e.detail}
                        </span>
                        <span className="text-[#667085] font-mono shrink-0">{e.actor}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}

            {/* PRINT-READY A4 REPORT VIEW */}
            {tab === 'print' && (
              <article className="mx-auto bg-white border border-[#D0D5DD] print:border-0 p-10 print:p-0 max-w-[210mm] min-h-[297mm] text-[#101828] space-y-6">
                <div className="border-b-2 border-[#101828] pb-4 flex items-start justify-between gap-6">
                  <div>
                    <p className="text-[11px] font-mono text-[#475467]">{AEP_AAR_DISCLAIMER}</p>
                    <h2 className="text-xl font-bold mt-1" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
                      {payload.title}
                    </h2>
                    <p className="text-xs text-[#475467] mt-1">
                      {payload.preparedByUnitLabel} · {payload.exerciseOverview.syntheticDateLabel}
                    </p>
                  </div>
                  <div className="text-right text-[11px] font-mono text-[#344054] shrink-0">
                    <div>{payload.aarCode}</div>
                    <div>Versi v{version} · {confidentiality}</div>
                    <div>{AEP_AAR_STATUS_LABELS[status]}</div>
                  </div>
                </div>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">1. Ringkasan Eksekutif</h3>
                  <p className="text-xs leading-relaxed text-[#344054]">{payload.executiveSummary.overallHumanSynthesis}</p>
                  <p className="text-[11px] text-[#667085]">{payload.executiveSummary.limitationsNote}</p>
                </section>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">2. Ikhtisar Latihan &amp; Objektif</h3>
                  <p className="text-xs text-[#344054]">
                    {payload.exerciseOverview.exerciseCode} · {payload.exerciseOverview.exerciseTitle} · Instansi:{' '}
                    {payload.exerciseOverview.participatingAgencyCodes.join(', ')}
                  </p>
                  <ul className="list-disc pl-5 text-xs text-[#344054] space-y-1">
                    {payload.exerciseOverview.objectives.map((o) => (
                      <li key={o.objectiveCode}>
                        <span className="font-mono">{o.objectiveCode}</span> — {o.objectiveLabel} ({AEP_EVAL_VERIFICATION_LABELS[o.sourceVerificationStatus]})
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">3. Kronologi Latihan</h3>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#D0D5DD]">
                        <th className="py-1 pr-2">Event</th>
                        <th className="py-1 pr-2">Sim Time</th>
                        <th className="py-1 pr-2">Ringkasan</th>
                        <th className="py-1">Bukti</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.timeline.map((t) => (
                        <tr key={t.timelineId} className="border-b border-[#EAECF0]">
                          <td className="py-1.5 pr-2 font-mono">{t.eventId}</td>
                          <td className="py-1.5 pr-2 font-mono tabular-nums">{formatSimSec(t.observedSimElapsedSeconds)}</td>
                          <td className="py-1.5 pr-2">{t.milestoneSummary}</td>
                          <td className="py-1.5 font-mono">{t.evidenceIds.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">4. Hasil Evaluasi Kualitatif (Tanpa Skor)</h3>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#D0D5DD]">
                        <th className="py-1 pr-2">Objektif</th>
                        <th className="py-1 pr-2">Status</th>
                        <th className="py-1 pr-2">Rasional</th>
                        <th className="py-1">Bukti</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.evaluationResults.map((er) => (
                        <tr key={er.resultId} className="border-b border-[#EAECF0]">
                          <td className="py-1.5 pr-2 font-mono">{er.objectiveCode}</td>
                          <td className="py-1.5 pr-2">{AEP_EVAL_RATING_LABELS[er.qualitativeRating]}</td>
                          <td className="py-1.5 pr-2">{er.humanRationale}</td>
                          <td className="py-1.5 font-mono">{er.evidenceIds.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">5. Kekuatan, Temuan &amp; Area Peningkatan</h3>
                  <ul className="space-y-1 text-xs text-[#344054]">
                    {payload.strengths.map((s) => (
                      <li key={s.strengthId}>
                        <strong>Kekuatan:</strong> {s.title} — {s.description} <span className="font-mono">[{s.evidenceIds.join(', ')}]</span>
                      </li>
                    ))}
                    {payload.areasForImprovement.map((a) => (
                      <li key={a.afiId}>
                        <strong>AFI:</strong> {a.title} — {a.description} <span className="font-mono">[{a.evidenceIds.join(', ')}]</span>
                      </li>
                    ))}
                    {payload.findings.map((f) => (
                      <li key={f.findingId}>
                        <strong>Temuan ({AEP_EVAL_FINDING_SEVERITY_LABELS[f.severity]}):</strong> {f.title} — {f.description}{' '}
                        <span className="font-mono">[{f.evidenceIds.join(', ')}]</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="print-break-avoid space-y-2">
                  <h3 className="text-sm font-bold border-b border-[#E4E7EC] pb-1">6. Usulan Tindakan Korektif &amp; Rekomendasi</h3>
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#D0D5DD]">
                        <th className="py-1 pr-2">ID</th>
                        <th className="py-1 pr-2">Tindakan</th>
                        <th className="py-1 pr-2">Tautan</th>
                        <th className="py-1">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.recommendations.map((r) => (
                        <tr key={r.actionId} className="border-b border-[#EAECF0]">
                          <td className="py-1.5 pr-2 font-mono">{r.actionId}</td>
                          <td className="py-1.5 pr-2">{r.title} — {r.correctiveActionSummary}</td>
                          <td className="py-1.5 pr-2 font-mono">{[...r.linkedFindingIds, ...r.linkedAfiIds].join(', ')}</td>
                          <td className="py-1.5">{AEP_AAR_ACTION_STATUS_LABELS[r.actionStatus]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                <section className="print-break-avoid pt-4 border-t border-[#101828] grid grid-cols-2 gap-8 text-xs">
                  <div>
                    <p className="text-[#667085]">Disusun Oleh (Pembuat Draf)</p>
                    <p className="mt-8 font-medium border-t border-[#D0D5DD] pt-1">{createdByUid}</p>
                  </div>
                  <div>
                    <p className="text-[#667085]">Tinjauan &amp; Persetujuan Manajemen (Human Approval)</p>
                    <p className="mt-8 font-medium border-t border-[#D0D5DD] pt-1">
                      {isFinalized && reviewedByName
                        ? `${reviewedByName} · ${reviewedAt?.slice(0, 10)}`
                        : 'BELUM FINAL — MENUNGGU PERSETUJUAN MANUSIA'}
                    </p>
                  </div>
                </section>

                <footer className="text-[10px] text-[#667085] pt-2 border-t border-[#EAECF0] flex justify-between">
                  <span>{AEP_SYNTHETIC_BANNER}</span>
                  <span>{payload.aarCode} · v{version} · {confidentiality}</span>
                </footer>
              </article>
            )}
          </>
        )}
      </main>
    </div>
  );
}
