import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  ClipboardCheck,
  Download,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AEP_EVAL_CHECK_LABELS,
  AEP_EVAL_DISCLAIMER,
  AEP_EVAL_EVIDENCE_TYPE_LABELS,
  AEP_EVAL_FINDING_CATEGORY_LABELS,
  AEP_EVAL_FINDING_SEVERITY_LABELS,
  AEP_EVAL_NO_SCORE_NOTICE,
  AEP_EVAL_RATING_LABELS,
  AEP_EVAL_SCHEMA_VERSION,
  AEP_EVAL_STATUS_LABELS,
  AEP_EVAL_VERIFICATION_LABELS,
  AEP_SYNTHETIC_BANNER,
  buildSyntheticSeedEvalPayload,
  canTransitionEvalStatus,
  hasAepEvalCapability,
  isRestrictedEvalConfidentiality,
  validateEvaluationCompleteness,
  type AepEvalChecklistStatus,
  type AepEvalEvidenceRef,
  type AepEvalEvidenceType,
  type AepEvalFindingCategory,
  type AepEvalFindingItem,
  type AepEvalFindingSeverity,
  type AepEvalQualitativeRating,
  type AepEvalRecord,
} from '../../../shared/aepEvaluation.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

interface SimulatedActor {
  readonly uid: string;
  readonly displayName: string;
  readonly role: RoleCode;
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'sim_eval_01', displayName: 'Evaluator Utama (Simulasi)', role: 'evaluator' },
  { uid: 'sim_safety_01', displayName: 'Safety & Risk Officer', role: 'safety_risk_officer' },
  { uid: 'sim_head_01', displayName: 'Kepala Departemen', role: 'department_head' },
  { uid: 'sim_ctrl_01', displayName: 'Pengendali Latihan', role: 'exercise_controller' },
  { uid: 'sim_auditor_01', displayName: 'Auditor', role: 'auditor' },
];

type PreviewTab = 'dashboard' | 'objectives' | 'timeline' | 'evidence' | 'findings' | 'governance';

interface PreviewAuditEntry {
  readonly id: string;
  readonly at: string;
  readonly actor: string;
  readonly role: string;
  readonly action: string;
  readonly result: 'SUCCESS' | 'DENIED';
  readonly detail: string;
}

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

function buildInitialEval(): AepEvalRecord {
  const now = nowIso();
  const payload = buildSyntheticSeedEvalPayload();
  return {
    evaluationId: 'aep_eval_seed_01',
    evaluationCode: payload.evaluationCode,
    schemaVersion: AEP_EVAL_SCHEMA_VERSION,
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    autoScoringEnabled: false,
    weightedRubricEnabled: false,
    humanAssessmentOnly: true,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    disclaimer: AEP_EVAL_DISCLAIMER,
    noScoreNotice: AEP_EVAL_NO_SCORE_NOTICE,
    status: 'draft',
    payload,
    snapshotSha256: 'preview-synthetic-eval-digest',
    createdByUid: 'sim_eval_01',
    createdByName: 'Evaluator Utama (Simulasi)',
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
}

export function AepEvaluationPreview() {
  const [record, setRecord] = useState<AepEvalRecord>(() => buildInitialEval());
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [bannerMsg, setBannerMsg] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  // Evidence form
  const [evLabel, setEvLabel] = useState('');
  const [evType, setEvType] = useState<AepEvalEvidenceType>('manual_document_ref');
  const [evSummary, setEvSummary] = useState('');

  // Finding form
  const [fndCategory, setFndCategory] = useState<AepEvalFindingCategory>('finding');
  const [fndSeverity, setFndSeverity] = useState<AepEvalFindingSeverity>('minor');
  const [fndTitle, setFndTitle] = useState('');
  const [fndDesc, setFndDesc] = useState('');
  const [fndEvidenceId, setFndEvidenceId] = useState('ev_obs_notif_01');
  const [fndFocus, setFndFocus] = useState('');

  // Governance form
  const [reviewComment, setReviewComment] = useState('');
  const [archiveReason, setArchiveReason] = useState('');

  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([
    {
      id: 'aud_ev_init',
      at: nowIso(),
      actor: 'Evaluator Utama (Simulasi)',
      role: 'evaluator',
      action: 'aep.eval.created',
      result: 'SUCCESS',
      detail: 'Draf evaluasi EVAL-SYNTH-TTX-01 diinisialisasi dengan seed sintetis berbasis bukti.',
    },
  ]);

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const canAssess = hasAepEvalCapability(principal, 'aep.eval.assess');
  const canSubmit = hasAepEvalCapability(principal, 'aep.eval.submit');
  const canApprove = hasAepEvalCapability(principal, 'aep.eval.approve');
  const canApproveExec = hasAepEvalCapability(principal, 'aep.eval.approve_executive');
  const canArchive = hasAepEvalCapability(principal, 'aep.eval.archive');
  const canExport = hasAepEvalCapability(principal, 'aep.eval.export');
  const canReadRestricted = hasAepEvalCapability(principal, 'aep.eval.restricted_read');

  const isRestrictedBlocked =
    isRestrictedEvalConfidentiality(record.confidentialityLevel) && !canReadRestricted;

  const validationIssues = useMemo(
    () => validateEvaluationCompleteness(record.payload),
    [record.payload]
  );
  const blockingCount = validationIssues.filter((i) => i.severity === 'blocking').length;
  const pendingVerCount =
    record.payload.objectiveAssessments.filter((o) => o.sourceVerificationStatus === 'PENDING_VERIFICATION').length +
    record.payload.checklistItems.filter((c) => c.sourceVerificationStatus === 'PENDING_VERIFICATION').length +
    record.payload.timelineEvaluations.filter((t) => t.sourceVerificationStatus === 'PENDING_VERIFICATION').length;

  function addAudit(action: string, result: 'SUCCESS' | 'DENIED', detail: string) {
    setAuditLog((prev) => [
      { id: shortId('aud'), at: nowIso(), actor: actor.displayName, role: actor.role, action, result, detail },
      ...prev,
    ]);
  }

  function deny(action: string, msg: string) {
    addAudit(action, 'DENIED', msg);
    setBannerMsg({ kind: 'err', text: msg });
  }

  function handleObjectiveRatingChange(id: string, rating: AepEvalQualitativeRating) {
    if (!canAssess) return deny('aep.eval.updated', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (record.status !== 'draft') return deny('aep.eval.updated', 'Hanya evaluasi draft yang dapat diubah.');
    setRecord((cur) => ({
      ...cur,
      payload: {
        ...cur.payload,
        objectiveAssessments: cur.payload.objectiveAssessments.map((o) =>
          o.assessmentId === id ? { ...o, qualitativeRating: rating, assessedByName: actor.displayName } : o
        ),
      },
      updatedAt: nowIso(),
    }));
    addAudit('aep.eval.objective_rated', 'SUCCESS', `Objektif ${id} → ${rating} (kualitatif manusia)`);
    setBannerMsg({ kind: 'ok', text: `Penilaian kualitatif diperbarui (${AEP_EVAL_RATING_LABELS[rating]}).` });
  }

  function handleChecklistChange(id: string, status: AepEvalChecklistStatus) {
    if (!canAssess) return deny('aep.eval.updated', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (record.status !== 'draft') return deny('aep.eval.updated', 'Hanya evaluasi draft yang dapat diubah.');
    setRecord((cur) => ({
      ...cur,
      payload: {
        ...cur.payload,
        checklistItems: cur.payload.checklistItems.map((c) =>
          c.itemId === id ? { ...c, checkStatus: status } : c
        ),
      },
      updatedAt: nowIso(),
    }));
    addAudit('aep.eval.checklist_updated', 'SUCCESS', `Checklist ${id} → ${status}`);
    setBannerMsg({ kind: 'info', text: `Status checklist diperbarui (${AEP_EVAL_CHECK_LABELS[status]}).` });
  }

  function handleToggleEvidenceVerified(evidenceId: string) {
    if (!canAssess) return deny('aep.eval.evidence', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (record.status !== 'draft') return deny('aep.eval.evidence', 'Hanya draf yang dapat diubah.');
    setRecord((cur) => ({
      ...cur,
      payload: {
        ...cur.payload,
        evidenceRefs: cur.payload.evidenceRefs.map((e) =>
          e.evidenceId === evidenceId ? { ...e, verifiedByHuman: !e.verifiedByHuman } : e
        ),
      },
      updatedAt: nowIso(),
    }));
    addAudit('aep.eval.evidence_verified', 'SUCCESS', `Status verifikasi manusia diubah: ${evidenceId}`);
  }

  function handleAddEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!canAssess) return deny('aep.eval.evidence_added', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (record.status !== 'draft') return deny('aep.eval.evidence_added', 'Hanya draf yang dapat diubah.');
    if (evLabel.trim().length < 2 || evSummary.trim().length < 5) {
      setBannerMsg({ kind: 'err', text: 'Label bukti (min. 2) dan ringkasan (min. 5 karakter) wajib diisi.' });
      return;
    }
    const newEv: AepEvalEvidenceRef = {
      evidenceId: shortId('ev'),
      evidenceType: evType,
      sourceRefId: evLabel.trim().toUpperCase(),
      label: evLabel.trim().toUpperCase(),
      summary: evSummary.trim(),
      capturedAt: nowIso(),
      verifiedByHuman: true,
    };
    setRecord((cur) => ({
      ...cur,
      payload: { ...cur.payload, evidenceRefs: [...cur.payload.evidenceRefs, newEv] },
      updatedAt: nowIso(),
    }));
    setEvLabel('');
    setEvSummary('');
    addAudit('aep.eval.evidence_added', 'SUCCESS', `Bukti ditambah: ${newEv.label}`);
    setBannerMsg({ kind: 'ok', text: `Referensi bukti ${newEv.label} ditambahkan.` });
  }

  function handleAddFinding(e: React.FormEvent) {
    e.preventDefault();
    if (!canAssess) return deny('aep.eval.finding_added', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (record.status !== 'draft') return deny('aep.eval.finding_added', 'Hanya draf yang dapat diubah.');
    if (fndTitle.trim().length < 3 || fndDesc.trim().length < 5 || !fndEvidenceId) {
      setBannerMsg({ kind: 'err', text: 'Judul, deskripsi, dan minimal 1 bukti observasi wajib dipilih.' });
      return;
    }
    const item: AepEvalFindingItem = {
      findingId: shortId('fnd'),
      category: fndCategory,
      severity: fndSeverity,
      title: fndTitle.trim(),
      description: fndDesc.trim(),
      objectiveCode: 'SYNTH-OBJ-NOTIF',
      criteriaCode: 'SYNTH-CRIT-NOTIF',
      evidenceIds: [fndEvidenceId],
      suggestedFocusArea: fndFocus.trim() || 'Tindak lanjuti pada sesi evaluasi manusia berikutnya.',
      sourceVerificationStatus: 'PENDING_VERIFICATION',
    };
    setRecord((cur) => ({
      ...cur,
      payload: { ...cur.payload, findings: [...cur.payload.findings, item] },
      updatedAt: nowIso(),
    }));
    setFndTitle('');
    setFndDesc('');
    setFndFocus('');
    addAudit('aep.eval.finding_added', 'SUCCESS', `${item.category}: ${item.title}`);
    setBannerMsg({ kind: 'ok', text: `${AEP_EVAL_FINDING_CATEGORY_LABELS[item.category]} dicatat berbasis bukti.` });
  }

  function handleSubmit() {
    if (!canSubmit) return deny('aep.eval.submit', 'Peran ini tidak memiliki izin aep.eval.submit.');
    if (!canTransitionEvalStatus(record.status, 'in_review')) return;
    if (blockingCount > 0) {
      return deny('aep.eval.submit', `Pengajuan ditolak: terdapat ${blockingCount} masalah pemblokir kelengkapan bukti/evaluator.`);
    }
    const iso = nowIso();
    setRecord((cur) => ({ ...cur, status: 'in_review', submittedByUid: actor.uid, submittedAt: iso, updatedAt: iso }));
    addAudit('aep.eval.submit', 'SUCCESS', `Evaluasi ${record.evaluationCode} diajukan.`);
    setBannerMsg({ kind: 'ok', text: 'Evaluasi diajukan untuk tinjauan dan persetujuan manusia.' });
  }

  function handleReview(decision: 'approved' | 'rejected') {
    if (!canApprove) return deny(`aep.eval.${decision}`, 'Peran ini tidak memiliki izin aep.eval.approve.');
    if (record.requiresExecutiveApproval && !canApproveExec) {
      return deny(`aep.eval.${decision}`, 'Klasifikasi L3/L4 wajib persetujuan eksekutif (Kepala Departemen).');
    }
    if (record.createdByUid === actor.uid || record.submittedByUid === actor.uid) {
      return deny('aep.eval.sod_violation', 'Pemisahan tugas (SoD): pembuat/pengaju evaluasi tidak dapat meninjau evaluasinya sendiri.');
    }
    if (reviewComment.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Catatan tinjauan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    setRecord((cur) => ({
      ...cur,
      status: decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: iso,
      reviewComment: reviewComment.trim(),
      updatedAt: iso,
    }));
    setReviewComment('');
    addAudit(decision === 'approved' ? 'aep.eval.approve' : 'aep.eval.reject', 'SUCCESS', `${record.evaluationCode} → ${decision}`);
    setBannerMsg({ kind: 'ok', text: decision === 'approved' ? 'Evaluasi disetujui dan terkunci.' : 'Evaluasi ditolak untuk diperbaiki.' });
  }

  function handleReopen() {
    if (!canAssess) return deny('aep.eval.reopened', 'Peran ini tidak memiliki izin aep.eval.assess.');
    if (!canTransitionEvalStatus(record.status, 'draft')) return;
    setRecord((cur) => ({ ...cur, status: 'draft', updatedAt: nowIso() }));
    addAudit('aep.eval.reopened', 'SUCCESS', 'Evaluasi dibuka kembali ke draf.');
    setBannerMsg({ kind: 'info', text: 'Evaluasi dibuka kembali sebagai draf.' });
  }

  function handleArchive() {
    if (!canArchive) return deny('aep.eval.archive', 'Hanya Kepala Departemen/Admin yang dapat mengarsipkan.');
    if (archiveReason.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Alasan pengarsipan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    setRecord((cur) => ({ ...cur, status: 'archived', archivedByUid: actor.uid, archivedAt: iso, archiveReason: archiveReason.trim(), updatedAt: iso }));
    setArchiveReason('');
    addAudit('aep.eval.archive', 'SUCCESS', `Evaluasi ${record.evaluationCode} diarsipkan.`);
    setBannerMsg({ kind: 'ok', text: 'Evaluasi diarsipkan (immutable).' });
  }

  function handleChangeConf(level: ConfidentialityLevel) {
    if (!canAssess) return deny('aep.eval.conf', 'Hanya evaluator/editor yang dapat mengubah klasifikasi demo.');
    const execGate = level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
    setRecord((cur) => ({ ...cur, confidentialityLevel: level, requiresExecutiveApproval: execGate, updatedAt: nowIso() }));
    setBannerMsg({ kind: 'info', text: `Klasifikasi demo diubah ke ${level}.` });
  }

  function handleExportCsv() {
    if (!canExport || isRestrictedBlocked) {
      return deny('aep.eval.export_csv', 'Ekspor CSV ditolak untuk peran/klasifikasi saat ini.');
    }
    const header = ['evaluationCode', 'section', 'refId', 'code', 'ratingOrSeverity', 'verificationStatus', 'evidenceIds', 'summary', 'disclaimer'];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const o of record.payload.objectiveAssessments) {
      lines.push([record.evaluationCode, 'OBJECTIVE', o.assessmentId, o.objectiveCode, o.qualitativeRating, o.sourceVerificationStatus, o.evidenceIds.join('|'), o.evaluatorRationale, AEP_EVAL_DISCLAIMER].map(csvSafeCell).join(','));
    }
    for (const f of record.payload.findings) {
      lines.push([record.evaluationCode, f.category.toUpperCase(), f.findingId, f.criteriaCode ?? f.objectiveCode ?? '-', f.severity, f.sourceVerificationStatus, f.evidenceIds.join('|'), `${f.title} — ${f.description}`, AEP_EVAL_DISCLAIMER].map(csvSafeCell).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluation-${record.evaluationCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addAudit('aep.eval.export_csv', 'SUCCESS', `Ekspor CSV aman (${lines.length - 1} baris).`);
    setBannerMsg({ kind: 'ok', text: `Ekspor CSV aman selesai (${lines.length - 1} baris).` });
  }

  function handleReset() {
    setRecord(buildInitialEval());
    setBannerMsg({ kind: 'info', text: 'Pratinjau direset ke seed evaluasi sintetis awal.' });
    setAuditLog([{ id: shortId('aud'), at: nowIso(), actor: actor.displayName, role: actor.role, action: 'aep.eval.preview_reset', result: 'SUCCESS', detail: 'Reset pratinjau.' }]);
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]" style={{ fontFamily: '"Public Sans", system-ui, sans-serif' }}>
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0B2A4A] text-white">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <h1 className="truncate text-[16px] font-bold tracking-tight text-[#0B2A4A] whitespace-nowrap" style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
              ARFF CORE — Exercise Evaluation
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Peran Demo" value={actorUid} onChange={(e) => setActorUid(e.target.value)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
              {SIMULATED_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>{a.displayName} ({getRoleName(a.role)})</option>
              ))}
            </select>
            <select aria-label="Klasifikasi" value={record.confidentialityLevel} onChange={(e) => handleChangeConf(e.target.value as ConfidentialityLevel)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
              <option value="L2_INTERNAL">L2_INTERNAL</option>
              <option value="L3_RESTRICTED">L3_RESTRICTED</option>
              <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL</option>
            </select>
            <button type="button" onClick={handleExportCsv} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0B2A4A] hover:bg-[#F8FAFC]">
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button type="button" onClick={handleReset} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#475569] hover:bg-[#F8FAFC]">
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-[#CBD5E1] bg-[#0B2A4A] text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-6 py-2 text-[12px]">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
            <span>{AEP_EVAL_DISCLAIMER}</span>
          </div>
          <span className="text-[#CBD5E1]">{AEP_EVAL_NO_SCORE_NOTICE}</span>
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] space-y-5 px-6 py-5">
        {bannerMsg && (
          <div className={`flex items-center justify-between rounded border px-4 py-2.5 text-[13px] ${bannerMsg.kind === 'err' ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]' : bannerMsg.kind === 'ok' ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]' : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'}`}>
            <span>{bannerMsg.text}</span>
            <button type="button" onClick={() => setBannerMsg(null)} className="ml-3 opacity-70 hover:opacity-100"><X className="h-4 w-4" /></button>
          </div>
        )}

        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
            <span className="font-mono font-semibold text-[#0B2A4A]">{record.evaluationCode}</span>
            <span>·</span><span>v{record.version}</span>
            <span>·</span><span>TTX: {record.payload.sourceTtxSessionCode ?? '-'}</span>
            <span>·</span><span>Koordinasi: {record.payload.sourceCoordPlanCode ?? '-'}</span>
            <span>·</span><span>Klasifikasi: {record.confidentialityLevel}</span>
            <span>·</span><span className="font-semibold text-[#1565C0]">{AEP_EVAL_STATUS_LABELS[record.status]}</span>
          </div>
          <h2 className="mt-1 text-[20px] font-bold text-[#101828]" style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            {record.payload.title}
          </h2>
          <p className="mt-1 max-w-3xl text-[13px] text-[#475569]">{record.payload.summary}</p>
        </section>

        {isRestrictedBlocked ? (
          <section className="rounded-lg border border-[#FCA5A5] bg-white p-10 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-[#991B1B]" />
            <h3 className="text-[18px] font-bold text-[#991B1B]">Akses Dibatasi ({record.confidentialityLevel})</h3>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-[#475569]">
              Peran <strong>{getRoleName(actor.role)}</strong> tidak memiliki izin <span className="font-mono">aep.eval.restricted_read</span>.
            </p>
          </section>
        ) : (
          <>
            <nav className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
              {(
                [
                  ['dashboard', 'Ringkasan'],
                  ['objectives', 'Objektif & Checklist'],
                  ['timeline', 'Timeline & Komunikasi'],
                  ['evidence', `Bukti (${record.payload.evidenceRefs.length})`],
                  ['findings', `Temuan & AFI (${record.payload.findings.length})`],
                  ['governance', 'Persetujuan & Audit'],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setActiveTab(id)} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors ${activeTab === id ? 'border-[#1565C0] text-[#0B2A4A]' : 'border-transparent text-[#64748B] hover:text-[#101828]'}`}>
                  {label}
                </button>
              ))}
            </nav>

            {activeTab === 'dashboard' && (
              <div className="space-y-5">
                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {[
                    ['Objektif Dinilai', String(record.payload.objectiveAssessments.length), 'Kualitatif manusia'],
                    ['Item Checklist', String(record.payload.checklistItems.length), 'Terikat kriteria'],
                    ['Referensi Bukti', String(record.payload.evidenceRefs.length), 'Log & observasi'],
                    ['Strength / Finding / AFI', String(record.payload.findings.length), 'Wajib berbukti'],
                    ['PENDING VERIFICATION', String(pendingVerCount), 'Menunggu sumber resmi'],
                  ].map(([k, v, sub]) => (
                    <div key={k} className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                      <div className="text-[12px] font-medium text-[#64748B]">{k}</div>
                      <div className="mt-1 font-mono text-[24px] font-semibold text-[#0B2A4A]">{v}</div>
                      <div className="mt-0.5 text-[11px] text-[#64748B]">{sub}</div>
                    </div>
                  ))}
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-2 text-[15px] font-bold text-[#0B2A4A]">Validasi Kelengkapan Bukti &amp; Penugasan Evaluator</h3>
                  {validationIssues.length === 0 ? (
                    <p className="text-[13px] text-[#166534]">Seluruh aturan kelengkapan bukti dan penugasan evaluator terpenuhi.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] text-[12px]">
                      {validationIssues.map((iss, idx) => (
                        <div key={`${iss.code}-${idx}`} className="py-2.5">
                          <span className={`font-mono font-semibold uppercase ${iss.severity === 'blocking' ? 'text-[#991B1B]' : 'text-[#B45309]'}`}>{iss.severity}</span>
                          <span className="mx-2 text-[#64748B]">·</span>
                          <span className="text-[#101828]">{iss.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'objectives' && (
              <div className="space-y-5">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Training Objectives Assessment (Kualitatif Manusia)</h3>
                  <div className="divide-y divide-[#E2E8F0]">
                    {record.payload.objectiveAssessments.map((o) => (
                      <div key={o.assessmentId} className="flex flex-wrap items-start justify-between gap-3 py-3.5 text-[12px]">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-[#64748B]">
                            <span className="font-mono font-semibold text-[#0B2A4A]">{o.objectiveCode}</span>
                            <span>·</span>
                            <span className={o.sourceVerificationStatus === 'PENDING_VERIFICATION' ? 'font-semibold text-[#B45309]' : 'text-[#475569]'}>
                              {AEP_EVAL_VERIFICATION_LABELS[o.sourceVerificationStatus]}
                            </span>
                          </div>
                          <p className="text-[13px] font-semibold text-[#101828]">{o.objectiveLabel}</p>
                          <p className="text-[#475569]">{o.evaluatorRationale}</p>
                          <p className="text-[#64748B]">Bukti: {o.evidenceIds.length > 0 ? o.evidenceIds.join(', ') : 'Belum ada'}</p>
                        </div>
                        <select value={o.qualitativeRating} onChange={(e) => handleObjectiveRatingChange(o.assessmentId, e.target.value as AepEvalQualitativeRating)} className="h-8 shrink-0 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                          {(Object.keys(AEP_EVAL_RATING_LABELS) as AepEvalQualitativeRating[]).map((r) => (
                            <option key={r} value={r}>{AEP_EVAL_RATING_LABELS[r]}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Evaluator Checklist</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3 py-2 font-semibold">Kode Kriteria</th>
                          <th className="px-3 py-2 font-semibold">Sumber</th>
                          <th className="px-3 py-2 font-semibold">Catatan Observasi</th>
                          <th className="px-3 py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {record.payload.checklistItems.map((c) => (
                          <tr key={c.itemId}>
                            <td className="px-3 py-2.5">
                              <div className="font-mono font-semibold text-[#0B2A4A]">{c.criteriaCode}</div>
                              <div className="text-[#475569]">{c.criteriaLabel}</div>
                            </td>
                            <td className={`px-3 py-2.5 ${c.sourceVerificationStatus === 'PENDING_VERIFICATION' ? 'font-semibold text-[#B45309]' : 'text-[#475569]'}`}>
                              {AEP_EVAL_VERIFICATION_LABELS[c.sourceVerificationStatus]}
                            </td>
                            <td className="px-3 py-2.5 text-[#475569]">{c.observationNote}</td>
                            <td className="px-3 py-2.5">
                              <select value={c.checkStatus} onChange={(e) => handleChecklistChange(c.itemId, e.target.value as AepEvalChecklistStatus)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                                {(Object.keys(AEP_EVAL_CHECK_LABELS) as AepEvalChecklistStatus[]).map((k) => (
                                  <option key={k} value={k}>{AEP_EVAL_CHECK_LABELS[k]}</option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'timeline' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Response Timeline Evaluation</h3>
                  <div className="divide-y divide-[#E2E8F0] text-[12px]">
                    {record.payload.timelineEvaluations.map((t) => (
                      <div key={t.entryId} className="space-y-1 py-3">
                        <div className="flex justify-between font-mono text-[#0B2A4A]">
                          <span className="font-semibold">{t.eventId}</span>
                          <span>{t.observedSimElapsedSeconds !== null ? `T+${t.observedSimElapsedSeconds}s` : 'N/A'}</span>
                        </div>
                        <p className="font-medium text-[#101828]">{t.milestoneLabel}</p>
                        <p className="text-[#64748B]">Standar Rujukan: <span className="font-mono">{t.referenceStandardLabel}</span> · {AEP_EVAL_VERIFICATION_LABELS[t.sourceVerificationStatus]}</p>
                        <p className="text-[#475569]">{t.humanAnalysisNote}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Communication &amp; Coordination Assessment</h3>
                  <div className="divide-y divide-[#E2E8F0] text-[12px]">
                    {record.payload.commAssessments.map((c) => (
                      <div key={c.commAssessId} className="space-y-1 py-3">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B2A4A]">{c.fromAgencyCode} → {c.toAgencyCode}</span>
                          <span className="font-semibold text-[#1565C0]">{AEP_EVAL_RATING_LABELS[c.qualitativeRating]}</span>
                        </div>
                        <p className="text-[#64748B]">{c.channelSummary}</p>
                        <p className="text-[#475569]">{c.evaluatorNote}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">Bukti: {c.evidenceIds.join(', ') || '-'}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'evidence' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Tambah Referensi Bukti</h3>
                  <form onSubmit={handleAddEvidence} className="space-y-3">
                    <select value={evType} onChange={(e) => setEvType(e.target.value as AepEvalEvidenceType)} className="h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]">
                      {(Object.keys(AEP_EVAL_EVIDENCE_TYPE_LABELS) as AepEvalEvidenceType[]).map((k) => (
                        <option key={k} value={k}>{AEP_EVAL_EVIDENCE_TYPE_LABELS[k]}</option>
                      ))}
                    </select>
                    <input value={evLabel} onChange={(e) => setEvLabel(e.target.value)} placeholder="Label bukti (mis. LOG-OBS-002)" className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 font-mono text-[12px]" />
                    <textarea rows={3} value={evSummary} onChange={(e) => setEvSummary(e.target.value)} placeholder="Ringkasan faktual bukti observasi..." className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]" />
                    <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white">
                      <Plus className="h-3.5 w-3.5" /> Tambah Bukti
                    </button>
                  </form>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Katalog Bukti ({record.payload.evidenceRefs.length})</h3>
                  <div className="divide-y divide-[#E2E8F0] text-[12px]">
                    {record.payload.evidenceRefs.map((ev) => (
                      <div key={ev.evidenceId} className="flex flex-wrap items-start justify-between gap-2 py-3">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="font-mono font-semibold text-[#0B2A4A]">{ev.label} · {ev.evidenceId}</div>
                          <div className="text-[11px] text-[#64748B]">{AEP_EVAL_EVIDENCE_TYPE_LABELS[ev.evidenceType]}</div>
                          <p className="text-[#101828]">{ev.summary}</p>
                        </div>
                        <button type="button" onClick={() => handleToggleEvidenceVerified(ev.evidenceId)} className={`h-7 shrink-0 rounded border px-2.5 text-[11px] font-semibold ${ev.verifiedByHuman ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]' : 'border-[#CBD5E1] bg-white text-[#475569]'}`}>
                          {ev.verifiedByHuman ? 'Terverifikasi Manusia' : 'Tandai Terverifikasi'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'findings' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Tambah Strength / Finding / AFI</h3>
                  <form onSubmit={handleAddFinding} className="space-y-2.5">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select value={fndCategory} onChange={(e) => setFndCategory(e.target.value as AepEvalFindingCategory)} className="h-9 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                        {(Object.keys(AEP_EVAL_FINDING_CATEGORY_LABELS) as AepEvalFindingCategory[]).map((k) => (
                          <option key={k} value={k}>{AEP_EVAL_FINDING_CATEGORY_LABELS[k]}</option>
                        ))}
                      </select>
                      <select value={fndSeverity} onChange={(e) => setFndSeverity(e.target.value as AepEvalFindingSeverity)} className="h-9 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                        {(Object.keys(AEP_EVAL_FINDING_SEVERITY_LABELS) as AepEvalFindingSeverity[]).map((k) => (
                          <option key={k} value={k}>{AEP_EVAL_FINDING_SEVERITY_LABELS[k]}</option>
                        ))}
                      </select>
                    </div>
                    <select value={fndEvidenceId} onChange={(e) => setFndEvidenceId(e.target.value)} className="h-9 w-full rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                      {record.payload.evidenceRefs.map((ev) => (
                        <option key={ev.evidenceId} value={ev.evidenceId}>Bukti: {ev.label} ({ev.evidenceId})</option>
                      ))}
                    </select>
                    <input value={fndTitle} onChange={(e) => setFndTitle(e.target.value)} placeholder="Judul temuan/kekuatan..." className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                    <textarea rows={2} value={fndDesc} onChange={(e) => setFndDesc(e.target.value)} placeholder="Deskripsi berbasis fakta observasi..." className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]" />
                    <input value={fndFocus} onChange={(e) => setFndFocus(e.target.value)} placeholder="Fokus perbaikan / rekomendasi tinjauan" className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                    <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white">
                      <Plus className="h-3.5 w-3.5" /> Simpan Catatan
                    </button>
                  </form>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Strengths, Findings &amp; Areas for Improvement</h3>
                  <div className="divide-y divide-[#E2E8F0] text-[12px]">
                    {record.payload.findings.map((f) => (
                      <div key={f.findingId} className="space-y-1 py-3">
                        <div className="flex flex-wrap items-center gap-x-2 text-[#64748B]">
                          <span className="font-semibold text-[#0B2A4A]">{AEP_EVAL_FINDING_CATEGORY_LABELS[f.category]}</span>
                          <span>·</span><span>{AEP_EVAL_FINDING_SEVERITY_LABELS[f.severity]}</span>
                          <span>·</span><span className={f.sourceVerificationStatus === 'PENDING_VERIFICATION' ? 'font-semibold text-[#B45309]' : ''}>{AEP_EVAL_VERIFICATION_LABELS[f.sourceVerificationStatus]}</span>
                        </div>
                        <p className="text-[13px] font-semibold text-[#101828]">{f.title}</p>
                        <p className="text-[#475569]">{f.description}</p>
                        <p className="text-[#64748B]">Fokus: {f.suggestedFocusArea} · Bukti: {f.evidenceIds.join(', ')}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'governance' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">Persetujuan Evaluasi, SoD &amp; Arsip</h3>
                    <p className="text-[12px] text-[#64748B]">
                      Status: <strong>{AEP_EVAL_STATUS_LABELS[record.status]}</strong>
                      {record.requiresExecutiveApproval ? ' · Wajib persetujuan eksekutif (L3/L4)' : ''}
                    </p>
                  </div>
                  {record.status === 'draft' && (
                    <button type="button" onClick={handleSubmit} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white">
                      Ajukan ke Tinjauan Manusia
                    </button>
                  )}
                  {record.status === 'rejected' && (
                    <button type="button" onClick={handleReopen} className="inline-flex h-8 items-center gap-1.5 rounded border border-[#1565C0] bg-white px-3 text-[12px] font-semibold text-[#1565C0]">
                      Buka Kembali ke Draf
                    </button>
                  )}
                  {record.status === 'in_review' && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <textarea rows={2} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Catatan tinjauan manusia..." className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleReview('approved')} className="inline-flex h-8 items-center gap-1 rounded bg-[#166534] px-3 text-[12px] font-semibold text-white"><Check className="h-3.5 w-3.5" /> Setujui</button>
                        <button type="button" onClick={() => handleReview('rejected')} className="inline-flex h-8 items-center gap-1 rounded bg-[#991B1B] px-3 text-[12px] font-semibold text-white"><X className="h-3.5 w-3.5" /> Tolak</button>
                      </div>
                    </div>
                  )}
                  {canTransitionEvalStatus(record.status, 'archived') && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <input value={archiveReason} onChange={(e) => setArchiveReason(e.target.value)} placeholder="Alasan pengarsipan (min. 3 karakter)" className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                      <button type="button" onClick={handleArchive} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white">
                        <Archive className="h-3.5 w-3.5" /> Arsipkan Evaluasi
                      </button>
                    </div>
                  )}
                  <div className="space-y-1 border-t border-[#E2E8F0] pt-3 text-[12px] text-[#475569]">
                    <p>Dibuat oleh: {record.createdByName}</p>
                    <p>Ditinjau oleh: {record.reviewedByName ?? '-'}</p>
                    <p>Catatan tinjauan: {record.reviewComment || '-'}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">Integritas: {record.snapshotSha256}</p>
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Audit Trail Interaksi Preview ({auditLog.length})</h3>
                  <div className="max-h-[420px] divide-y divide-[#E2E8F0] overflow-y-auto">
                    {auditLog.map((a) => (
                      <div key={a.id} className="py-2.5 text-[12px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B2A4A]">{a.action}</span>
                          <span className={`font-mono text-[11px] font-semibold ${a.result === 'DENIED' ? 'text-[#991B1B]' : 'text-[#166534]'}`}>{a.result}</span>
                        </div>
                        <p className="text-[#101828]">{a.detail}</p>
                        <p className="text-[11px] text-[#64748B]">{a.actor} ({a.role}) · {a.at}</p>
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
