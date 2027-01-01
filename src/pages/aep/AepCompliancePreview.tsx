import { useMemo, useState } from 'react';
import {
  AEP_COMP_DISCLAIMER,
  AEP_COMP_GAP_SEVERITY_LABELS,
  AEP_COMP_HONESTY_NOTICE,
  AEP_COMP_MATRIX_STATUS_LABELS,
  AEP_COMP_RECORD_STATUS_LABELS,
  AEP_COMP_VERIFICATION_LABELS,
  AEP_REG_EFFECTIVE_LABELS,
  buildSyntheticSeedCompliancePayload,
  computeComplianceDashboardSummary,
  hasAepCompCapability,
  isRestrictedCompConfidentiality,
  validateComplianceMapping,
  type AepCompMatrixStatus,
  type AepCompPayload,
  type AepCompRecordStatus,
} from '../../../shared/aepCompliance.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../../../shared/types.ts';

type TabKey = 'dashboard' | 'register' | 'matrix' | 'review' | 'audit';

type PreviewActor = Pick<
  AuthenticatedPrincipal,
  'uid' | 'email' | 'displayName' | 'role' | 'permissions' | 'airportScope' | 'activeAirportCode'
> & {
  readonly label: string;
};

function makeActor(uid: string, displayName: string, role: RoleCode, label: string): PreviewActor {
  return {
    uid,
    email: `${uid}@synthetic.local`,
    displayName,
    role,
    permissions: getRolePermissions(role),
    airportScope: ['CGK'],
    activeAirportCode: 'CGK',
    label,
  };
}

const PREVIEW_ACTORS: readonly PreviewActor[] = [
  makeActor('u_sro_01', 'Rina Hartati (SRO)', 'safety_risk_officer', 'Safety & Risk Officer'),
  makeActor('u_eval_01', 'Budi Santoso (Evaluator)', 'evaluator', 'Evaluator Independen'),
  makeActor('u_head_01', 'Hendra Wijaya (Dept. Head)', 'department_head', 'Department Head (Eksekutif)'),
  makeActor('u_aud_01', 'Sari Puspita (Auditor)', 'auditor', 'Auditor Internal'),
  makeActor('u_ops_01', 'Dedi Pratama (Ops Officer)', 'operational_officer', 'Operational Officer'),
];

interface AuditItem {
  readonly at: string;
  readonly actor: string;
  readonly action: string;
  readonly detail: string;
}

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AepCompliancePreview() {
  const [tab, setTab] = useState<TabKey>('dashboard');
  const [actorUid, setActorUid] = useState<string>('u_sro_01');
  const [payload, setPayload] = useState<AepCompPayload>(() => buildSyntheticSeedCompliancePayload());
  const [status, setStatus] = useState<AepCompRecordStatus>('draft');
  const [version, setVersion] = useState<number>(1);
  const [confLevel, setConfLevel] = useState<ConfidentialityLevel>('L3_RESTRICTED');
  const [createdByUid, setCreatedByUid] = useState<string>('u_sro_01');
  const [submittedByUid, setSubmittedByUid] = useState<string | null>(null);
  const [reviewedByName, setReviewedByName] = useState<string | null>(null);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [commentDraft, setCommentDraft] = useState<string>(
    'Tinjauan awal selesai — data sintetis saja, AEP/SOP CGK tetap PENDING_INTERNAL_CGK_SOURCE.'
  );
  const [matrixFilter, setMatrixFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [auditLog, setAuditLog] = useState<AuditItem[]>([
    {
      at: '2026-12-29T00:00:00Z',
      actor: 'Rina Hartati (SRO)',
      action: 'aep.compliance.created',
      detail: 'Draf COMP-SYNTH-TTX-01 v1 dibuat dari lineage sintetis Inc. 01–09 (actualComplianceClaimed=false).',
    },
  ]);

  const actor = useMemo(
    () => PREVIEW_ACTORS.find((a) => a.uid === actorUid) ?? PREVIEW_ACTORS[0],
    [actorUid]
  );

  const summary = useMemo(() => computeComplianceDashboardSummary(payload), [payload]);
  const issues = useMemo(() => validateComplianceMapping(payload), [payload]);
  const blockingIssues = issues.filter((i) => i.severity === 'blocking');
  const restrictedBlocked =
    isRestrictedCompConfidentiality(confLevel) &&
    !hasAepCompCapability(actor, 'aep.compliance.restricted_read');
  const execRequired = isRestrictedCompConfidentiality(confLevel);

  const filteredRows = useMemo(() => {
    if (matrixFilter === 'ALL') return payload.matrixRows;
    return payload.matrixRows.filter((r) => r.complianceStatus === matrixFilter);
  }, [payload.matrixRows, matrixFilter]);

  const appendAudit = (action: string, detail: string) => {
    setAuditLog((prev) => [
      { at: new Date().toISOString(), actor: actor.displayName, action, detail },
      ...prev,
    ]);
  };

  const handleExportCsv = () => {
    if (!hasAepCompCapability(actor, 'aep.compliance.export')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.export.` });
      return;
    }
    if (restrictedBlocked) {
      setFeedback({ kind: 'err', text: 'Akses ekspor ditolak karena klasifikasi L3/L4 terbatas.' });
      return;
    }
    const reqMap = new Map(payload.requirements.map((r) => [r.requirementId, r]));
    const lines = [
      'mapping_code,version,row_id,requirement_id,instrument_number,effective_status,compliance_status,gap_severity,objective_code,linked_capa,gap_summary',
      ...payload.matrixRows.map((m) => {
        const req = reqMap.get(m.requirementId);
        return [
          csvSafeCell(payload.mappingCode),
          csvSafeCell(version),
          csvSafeCell(m.rowId),
          csvSafeCell(m.requirementId),
          csvSafeCell(req?.instrumentNumber ?? 'UNKNOWN'),
          csvSafeCell(req?.effectiveStatus ?? 'pending_verification'),
          csvSafeCell(m.complianceStatus),
          csvSafeCell(m.gapSeverity ?? ''),
          csvSafeCell(m.exerciseObjectiveCode ?? ''),
          csvSafeCell(m.linkedCapaCode ?? ''),
          csvSafeCell(m.gapSummary),
        ].join(',');
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payload.mappingCode.toLowerCase()}-v${version}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    appendAudit('aep.compliance.export_csv', `Ekspor CSV aman ${payload.matrixRows.length} baris matriks.`);
    setFeedback({ kind: 'ok', text: 'CSV aman berhasil diunduh (proteksi formula-injection aktif).' });
  };

  const handleRowStatusAttempt = (rowId: string, next: AepCompMatrixStatus) => {
    if (next === 'compliant_actual') {
      setFeedback({
        kind: 'err',
        text: 'DIBLOKIR (ACTUAL_COMPLIANCE_CLAIM_BLOCKED): Data sintetis TIDAK BOLEH ditandai sebagai patuh aktual.',
      });
      appendAudit('auth.access_denied', `Upaya menandai ${rowId} sebagai compliant_actual diblokir.`);
      return;
    }
    if (status !== 'draft' && status !== 'rejected') {
      setFeedback({ kind: 'err', text: `Status '${status}' bersifat immutable. Buat versi baru untuk menyunting.` });
      return;
    }
    if (!hasAepCompCapability(actor, 'aep.compliance.edit')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.edit.` });
      return;
    }
    const targetRow = payload.matrixRows.find((r) => r.rowId === rowId);
    const req = targetRow ? payload.requirements.find((q) => q.requirementId === targetRow.requirementId) : undefined;
    if (req?.effectiveStatus === 'revoked' && next !== 'not_applicable' && next !== 'gap_identified') {
      setFeedback({
        kind: 'err',
        text: `DIBLOKIR (REVOKED_REGULATION_USED_AS_ACTIVE): ${req.instrumentNumber} telah DICABUT dan tidak boleh jadi dasar aktif.`,
      });
      return;
    }
    setPayload((prev) => ({
      ...prev,
      matrixRows: prev.matrixRows.map((r) =>
        r.rowId === rowId ? { ...r, complianceStatus: next, humanReviewed: next !== 'pending_human_review' } : r
      ),
    }));
    appendAudit('aep.compliance.updated', `Status baris ${rowId} diperbarui ke ${next}.`);
    setFeedback({ kind: 'ok', text: `Baris ${rowId} diperbarui ke "${AEP_COMP_MATRIX_STATUS_LABELS[next]}".` });
  };

  const handleSubmit = () => {
    if (!hasAepCompCapability(actor, 'aep.compliance.submit')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.submit.` });
      return;
    }
    if (status !== 'draft' && status !== 'rejected') {
      setFeedback({ kind: 'err', text: `Tidak dapat mengajukan dari status '${status}'.` });
      return;
    }
    if (blockingIssues.length > 0) {
      setFeedback({ kind: 'err', text: `Pengajuan tertahan: ${blockingIssues[0].message}` });
      return;
    }
    setStatus('in_review');
    setSubmittedByUid(actor.uid);
    appendAudit('aep.compliance.submitted', `Diajukan ke tinjauan regulasi manusia (v${version}).`);
    setFeedback({ kind: 'ok', text: 'Pemetaan diajukan ke tinjauan regulasi manusia.' });
  };

  const handleReview = (decision: 'approve' | 'reject') => {
    if (!hasAepCompCapability(actor, 'aep.compliance.approve')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.approve.` });
      return;
    }
    if (status !== 'in_review') {
      setFeedback({ kind: 'err', text: `Tinjauan hanya diizinkan saat status 'in_review' (saat ini '${status}').` });
      return;
    }
    if (actor.uid === createdByUid || (submittedByUid && actor.uid === submittedByUid)) {
      setFeedback({
        kind: 'err',
        text: 'DITOLAK (SoD): Pembuat atau pengaju tidak boleh menyetujui/menolak pemetaannya sendiri.',
      });
      appendAudit('auth.access_denied', `Pelanggaran SoD oleh ${actor.displayName} saat meninjau v${version}.`);
      return;
    }
    if (
      decision === 'approve' &&
      execRequired &&
      !hasAepCompCapability(actor, 'aep.compliance.approve_executive')
    ) {
      setFeedback({
        kind: 'err',
        text: `DITOLAK (EXECUTIVE_APPROVAL_REQUIRED): Klasifikasi ${confLevel} wajib disetujui department_head.`,
      });
      return;
    }
    const nextStatus: AepCompRecordStatus = decision === 'approve' ? 'approved' : 'rejected';
    setStatus(nextStatus);
    setReviewedByName(actor.displayName);
    setReviewComment(commentDraft.trim() || 'Catatan tinjauan manusia.');
    appendAudit(
      decision === 'approve' ? 'aep.compliance.approved' : 'aep.compliance.rejected',
      `v${version}: ${commentDraft.trim()} (actualComplianceClaimed=false).`
    );
    setFeedback({
      kind: 'ok',
      text:
        decision === 'approve'
          ? 'Pemetaan disetujui sebagai referensi latihan sintetis (BUKAN bukti kepatuhan aktual).'
          : 'Pemetaan ditolak dan dikembalikan untuk revisi.',
    });
  };

  const handleReopen = () => {
    if (!hasAepCompCapability(actor, 'aep.compliance.edit')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.edit.` });
      return;
    }
    if (status !== 'rejected') return;
    setStatus('draft');
    appendAudit('aep.compliance.reopened', `v${version} dibuka kembali ke draf.`);
    setFeedback({ kind: 'ok', text: 'Pemetaan dibuka kembali ke status draf.' });
  };

  const handleNewVersion = () => {
    if (!hasAepCompCapability(actor, 'aep.compliance.create')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.create.` });
      return;
    }
    if (status !== 'approved') return;
    const nextVer = version + 1;
    setVersion(nextVer);
    setStatus('draft');
    setCreatedByUid(actor.uid);
    setSubmittedByUid(null);
    setReviewedByName(null);
    appendAudit('aep.compliance.version_created', `Versi baru v${nextVer} dibuat dari v${version}.`);
    setFeedback({ kind: 'ok', text: `Versi baru v${nextVer} (Draf) berhasil dibuat.` });
  };

  const handleArchive = () => {
    if (!hasAepCompCapability(actor, 'aep.compliance.archive')) {
      setFeedback({ kind: 'err', text: `Peran ${actor.role} tidak memiliki izin aep.compliance.archive.` });
      return;
    }
    if (status === 'in_review' || status === 'archived') return;
    setStatus('archived');
    appendAudit('aep.compliance.archived', `v${version} diarsipkan (immutable).`);
    setFeedback({ kind: 'ok', text: 'Pemetaan diarsipkan dan bersifat immutable.' });
  };

  const tabs: readonly { key: TabKey; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard & Ringkasan' },
    { key: 'register', label: 'Register Regulasi' },
    { key: 'matrix', label: 'Matriks Kepatuhan' },
    { key: 'review', label: 'Tinjauan & Persetujuan' },
    { key: 'audit', label: 'Audit & Gap' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]" style={{ fontFamily: "'Public Sans', sans-serif" }}>
      {/* Top 3-zone header */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            <span
              className="text-sm font-extrabold tracking-tight text-[#0B1F3A]"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              ARFF CORE
            </span>
            <span className="h-4 w-px bg-[#CBD5E1]" />
            <span className="text-xs font-semibold text-[#475569]">
              Pemetaan Kepatuhan Regulasi · Inc. 10
            </span>
          </div>

          <nav className="flex h-full items-center gap-1 overflow-x-auto">
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`h-full whitespace-nowrap border-b-2 px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#0B1F3A] text-[#0B1F3A]'
                      : 'border-transparent text-[#64748B] hover:text-[#1E293B]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleExportCsv}
            className="border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC]"
          >
            Unduh CSV
          </button>
        </div>
      </header>

      {/* Non-production synthetic honesty strip */}
      <div className="border-b border-[#F59E0B]/40 bg-[#FFFBEB] px-5 py-2">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-[#78350F]">
          <span className="font-semibold">{AEP_COMP_DISCLAIMER}</span>
          <span className="font-mono text-[11px]">{payload.mappingCode} · v{version} · {confLevel}</span>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] space-y-5 p-5">
        {feedback && (
          <div
            className={`flex items-center justify-between border px-4 py-2.5 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            <span>{feedback.text}</span>
            <button onClick={() => setFeedback(null)} className="ml-4 underline">
              Tutup
            </button>
          </div>
        )}

        {restrictedBlocked ? (
          <section className="border border-[#FCA5A5] bg-white p-8 text-center">
            <h2 className="text-base font-bold text-[#991B1B]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Akses Terbatas ({confLevel})
            </h2>
            <p className="mt-2 text-xs text-[#475569]">
              Peran <span className="font-mono font-semibold">{actor.role}</span> tidak memiliki izin{' '}
              <span className="font-mono">aep.compliance.restricted_read</span>. Ubah aktor di tab{' '}
              <button onClick={() => setTab('review')} className="font-semibold text-[#0B1F3A] underline">
                Tinjauan & Persetujuan
              </button>{' '}
              untuk simulasi hak akses.
            </p>
          </section>
        ) : (
          <>
            {tab === 'dashboard' && (
              <div className="space-y-5">
                <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
                  <KpiCard label="Total Regulasi" value={summary.totalRequirements} sub={`${summary.inForceCount} berlaku · ${summary.revokedCount} dicabut`} />
                  <KpiCard label="Kepatuhan Aktual" value={summary.actualCompliantCount} sub="Selalu 0 di mode sintetis" highlight="neutral" />
                  <KpiCard label="Terpetakan (Sintetis)" value={summary.syntheticMappedCount} sub="Bukan bukti kepatuhan aktual" />
                  <KpiCard label="Gap Teridentifikasi" value={summary.gapIdentifiedCount} sub={`${summary.criticalGapCount} gap regulasi kritis`} highlight="warn" />
                  <KpiCard label="CGK Internal Pending" value={summary.pendingInternalSourceCount} sub="PENDING_INTERNAL_CGK_SOURCE" highlight="warn" />
                </section>

                <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
                    <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      {payload.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#475569]">{payload.summary}</p>
                    <p className="mt-3 border-t border-[#E2E8F0] pt-3 text-xs text-[#78350F]">
                      {AEP_COMP_HONESTY_NOTICE}
                    </p>
                  </div>

                  <div className="border border-[#E2E8F0] bg-white p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Status Rekam & Lineage
                    </h3>
                    <dl className="mt-3 space-y-2 text-xs">
                      <RowMeta label="Status Persetujuan" value={AEP_COMP_RECORD_STATUS_LABELS[status]} />
                      <RowMeta label="Klasifikasi" value={confLevel} mono />
                      <RowMeta label="Gate Eksekutif" value={execRequired ? 'Wajib (Dept. Head)' : 'Standar'} />
                      <RowMeta label="Master Data" value={payload.lineage.sourceMasterRefCodes.join(', ')} mono />
                      <RowMeta label="Skenario / MSEL" value={`${payload.lineage.sourceScenarioCode ?? '-'} / ${payload.lineage.sourceMselCode ?? '-'}`} mono />
                      <RowMeta label="Evaluasi / AAR" value={`${payload.lineage.sourceEvaluationCode ?? '-'} / ${payload.lineage.sourceAarCode ?? '-'}`} mono />
                      <RowMeta label="Jumlah Jejak Bukti" value={String(payload.evidenceTraces.length)} mono />
                    </dl>
                  </div>
                </section>

                <section className="border border-[#E2E8F0] bg-white">
                  <div className="border-b border-[#E2E8F0] px-5 py-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Jejak Bukti Latihan (Sintetis — Non-Aktual)
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        <tr>
                          <th className="px-4 py-2.5">Trace ID</th>
                          <th className="px-4 py-2.5">Modul Sumber</th>
                          <th className="px-4 py-2.5">Ref ID</th>
                          <th className="px-4 py-2.5">Uraian</th>
                          <th className="px-4 py-2.5">Asal Data</th>
                          <th className="px-4 py-2.5">Bukti Aktual?</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {payload.evidenceTraces.map((tr) => (
                          <tr key={tr.traceId}>
                            <td className="px-4 py-2.5 font-mono text-[#0B1F3A]">{tr.traceId}</td>
                            <td className="px-4 py-2.5 font-mono text-[#475569]">{tr.sourceModule}</td>
                            <td className="px-4 py-2.5 font-mono text-[#475569]">{tr.sourceRefId}</td>
                            <td className="px-4 py-2.5 text-[#1E293B]">{tr.label}</td>
                            <td className="px-4 py-2.5 font-mono text-[#92400E]">{tr.dataOrigin}</td>
                            <td className="px-4 py-2.5 font-mono text-[#991B1B]">
                              {tr.isActualComplianceEvidence ? 'YA (DIBLOKIR)' : 'TIDAK'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {tab === 'register' && (
              <section className="border border-[#E2E8F0] bg-white">
                <div className="border-b border-[#E2E8F0] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Regulatory Requirements Register (Sumber Primer Terverifikasi)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Verifikasi publik dilakukan 2026-12-29. PM 83 Tahun 2017 ditandai dicabut dan hanya disimpan untuk deteksi rujukan usang.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      <tr>
                        <th className="px-4 py-2.5">ID / Otoritas</th>
                        <th className="px-4 py-2.5">Instrumen & Edisi</th>
                        <th className="px-4 py-2.5">Status Keberlakuan</th>
                        <th className="px-4 py-2.5">Klausul</th>
                        <th className="px-4 py-2.5">Verifikasi Sumber</th>
                        <th className="px-4 py-2.5">Catatan Amandemen / Pengganti</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {payload.requirements.map((r) => (
                        <tr key={r.requirementId} className={r.effectiveStatus === 'revoked' ? 'bg-[#FEF2F2]/60' : ''}>
                          <td className="px-4 py-3 align-top">
                            <div className="font-mono font-semibold text-[#0B1F3A]">{r.requirementId}</div>
                            <div className="text-[11px] text-[#64748B]">{r.authority}</div>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="font-semibold text-[#1E293B]">{r.instrumentNumber}</div>
                            <div className="text-[#475569]">{r.title}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-[#64748B]">{r.editionOrVersion}</div>
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-[11px]">
                            <span
                              className={
                                r.effectiveStatus === 'revoked'
                                  ? 'font-bold text-[#991B1B]'
                                  : r.effectiveStatus === 'pending_internal_source'
                                  ? 'font-semibold text-[#92400E]'
                                  : 'font-semibold text-[#166534]'
                              }
                            >
                              {AEP_REG_EFFECTIVE_LABELS[r.effectiveStatus]}
                            </span>
                            <div className="mt-0.5 text-[#64748B]">{r.effectiveDateLabel}</div>
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-[11px] text-[#475569]">{r.clauseRef}</td>
                          <td className="px-4 py-3 align-top text-[11px] font-medium text-[#334155]">
                            {AEP_COMP_VERIFICATION_LABELS[r.sourceVerificationStatus]}
                          </td>
                          <td className="px-4 py-3 align-top text-[#475569]">{r.amendmentNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === 'matrix' && (
              <section className="border border-[#E2E8F0] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      Exercise Compliance Matrix
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Opsi &ldquo;compliant_actual&rdquo; diblokir otomatis pada mode SYNTHETIC — EXERCISE ONLY.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="matrix-filter" className="text-[#475569]">Filter:</label>
                    <select
                      id="matrix-filter"
                      value={matrixFilter}
                      onChange={(e) => setMatrixFilter(e.target.value)}
                      className="border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="ALL">Semua Status</option>
                      <option value="synthetic_exercise_mapped">Terpetakan (Sintetis)</option>
                      <option value="pending_human_review">Menunggu Tinjauan</option>
                      <option value="gap_identified">Gap Teridentifikasi</option>
                      <option value="not_applicable">Tidak Berlaku</option>
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      <tr>
                        <th className="px-4 py-2.5">Baris</th>
                        <th className="px-4 py-2.5">Regulasi</th>
                        <th className="px-4 py-2.5">Objektif / CAPA</th>
                        <th className="px-4 py-2.5">Status Matriks</th>
                        <th className="px-4 py-2.5">Gap Severity</th>
                        <th className="px-4 py-2.5">Uraian Gap & Bukti</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {filteredRows.map((row) => {
                        const req = payload.requirements.find((r) => r.requirementId === row.requirementId);
                        return (
                          <tr key={row.rowId}>
                            <td className="px-4 py-3 align-top font-mono font-semibold text-[#0B1F3A]">{row.rowId}</td>
                            <td className="px-4 py-3 align-top">
                              <div className="font-mono text-[11px] text-[#0B1F3A]">{row.requirementId}</div>
                              <div className="text-[#475569]">{req?.instrumentNumber ?? 'UNKNOWN'}</div>
                            </td>
                            <td className="px-4 py-3 align-top font-mono text-[11px] text-[#475569]">
                              <div>{row.exerciseObjectiveCode ?? '-'}</div>
                              {row.linkedCapaCode && <div className="text-[#0B1F3A]">CAPA: {row.linkedCapaCode}</div>}
                            </td>
                            <td className="px-4 py-3 align-top">
                              <select
                                value={row.complianceStatus}
                                onChange={(e) => handleRowStatusAttempt(row.rowId, e.target.value as AepCompMatrixStatus)}
                                className="border border-[#CBD5E1] bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="pending_human_review">Menunggu Tinjauan</option>
                                <option value="synthetic_exercise_mapped">Terpetakan (Sintetis)</option>
                                <option value="gap_identified">Gap Teridentifikasi</option>
                                <option value="pending_internal_source">PENDING_INTERNAL_CGK_SOURCE</option>
                                <option value="not_applicable">Tidak Berlaku</option>
                                <option value="compliant_actual">Patuh Aktual (Uji Blokir)</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 align-top font-mono text-[11px]">
                              <span
                                className={
                                  row.gapSeverity === 'critical_regulatory_gap'
                                    ? 'font-bold text-[#991B1B]'
                                    : row.gapSeverity === 'major'
                                    ? 'font-semibold text-[#B45309]'
                                    : 'text-[#475569]'
                                }
                              >
                                {row.gapSeverity ? AEP_COMP_GAP_SEVERITY_LABELS[row.gapSeverity] : '-'}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-top text-[#475569]">
                              <div>{row.gapSummary}</div>
                              <div className="mt-1 font-mono text-[11px] text-[#64748B]">
                                Sitasi: {row.citationIds.join(', ') || '-'} · Bukti: {row.evidenceTraceIds.join(', ') || '-'}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === 'review' && (
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-4 border border-[#E2E8F0] bg-white p-5">
                  <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Simulasi Aktor, RBAC & Klasifikasi
                  </h2>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label htmlFor="actor-select" className="block font-semibold text-[#334155]">Aktor Aktif</label>
                      <select
                        id="actor-select"
                        value={actorUid}
                        onChange={(e) => setActorUid(e.target.value)}
                        className="mt-1 w-full border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                      >
                        {PREVIEW_ACTORS.map((a) => (
                          <option key={a.uid} value={a.uid}>
                            {a.displayName} — {a.role}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="conf-select" className="block font-semibold text-[#334155]">Klasifikasi Kerahasiaan</label>
                      <select
                        id="conf-select"
                        value={confLevel}
                        onChange={(e) => setConfLevel(e.target.value as ConfidentialityLevel)}
                        className="mt-1 w-full border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                      >
                        <option value="L2_INTERNAL">L2_INTERNAL</option>
                        <option value="L3_RESTRICTED">L3_RESTRICTED (Executive Gate)</option>
                        <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL (Executive Gate)</option>
                      </select>
                    </div>
                    <div className="border-t border-[#E2E8F0] pt-3">
                      <dl className="space-y-1.5">
                        <RowMeta label="Status Saat Ini" value={AEP_COMP_RECORD_STATUS_LABELS[status]} />
                        <RowMeta label="Versi" value={`v${version}`} mono />
                        <RowMeta label="Pembuat" value={PREVIEW_ACTORS.find((a) => a.uid === createdByUid)?.displayName ?? createdByUid} />
                        <RowMeta label="Peninjau" value={reviewedByName ?? 'Belum ditinjau'} />
                        <RowMeta label="Catatan Terakhir" value={reviewComment || '-'} />
                      </dl>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 border border-[#E2E8F0] bg-white p-5">
                  <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    Alur Persetujuan Manusia (SoD Wajib)
                  </h2>
                  <div>
                    <label htmlFor="review-comment" className="block text-xs font-semibold text-[#334155]">
                      Catatan Tinjauan Manusia
                    </label>
                    <textarea
                      id="review-comment"
                      rows={3}
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      className="mt-1 w-full border border-[#CBD5E1] p-2.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={handleSubmit} className="bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163159]">
                      Ajukan Tinjauan
                    </button>
                    <button onClick={() => handleReview('approve')} className="border border-[#166534] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534]">
                      Setujui (Non-Aktual)
                    </button>
                    <button onClick={() => handleReview('reject')} className="border border-[#991B1B] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]">
                      Tolak
                    </button>
                    <button onClick={handleReopen} className="border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155]">
                      Buka Kembali
                    </button>
                    <button onClick={handleNewVersion} className="border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155]">
                      Versi Baru
                    </button>
                    <button onClick={handleArchive} className="border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#475569]">
                      Arsipkan
                    </button>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    SoD aktif: pembuat atau pengaju tidak dapat menyetujui/menolak rekamannya sendiri. Klasifikasi L3/L4 wajib disetujui{' '}
                    <span className="font-mono">department_head</span>.
                  </p>
                </div>
              </section>
            )}

            {tab === 'audit' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="border border-[#E2E8F0] bg-white">
                  <div className="border-b border-[#E2E8F0] px-5 py-3">
                    <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      Hasil Validasi & Gap Regulasi
                    </h2>
                  </div>
                  <ul className="divide-y divide-[#E2E8F0] text-xs">
                    {issues.length === 0 ? (
                      <li className="px-5 py-4 text-[#166534]">Tidak ada isu pemblokir atau peringatan.</li>
                    ) : (
                      issues.map((iss, idx) => (
                        <li key={`${iss.code}-${idx}`} className="px-5 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#0B1F3A]">{iss.code}</span>
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                iss.severity === 'blocking' ? 'text-[#991B1B]' : 'text-[#92400E]'
                              }`}
                            >
                              {iss.severity.toUpperCase()}
                            </span>
                          </div>
                          <p className="mt-1 text-[#475569]">{iss.message}</p>
                        </li>
                      ))
                    )}
                  </ul>
                </section>

                <section className="border border-[#E2E8F0] bg-white">
                  <div className="border-b border-[#E2E8F0] px-5 py-3">
                    <h2 className="text-sm font-bold text-[#0B1F3A]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      Jejak Audit Sesi Pratinjau
                    </h2>
                  </div>
                  <ul className="divide-y divide-[#E2E8F0] text-xs">
                    {auditLog.map((a, idx) => (
                      <li key={`${a.at}-${idx}`} className="px-5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B1F3A]">{a.action}</span>
                          <span className="font-mono text-[11px] text-[#64748B]">{a.actor}</span>
                        </div>
                        <p className="mt-1 text-[#475569]">{a.detail}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  highlight = 'default',
}: {
  label: string;
  value: number;
  sub: string;
  highlight?: 'default' | 'warn' | 'neutral';
}) {
  const numClass =
    highlight === 'warn'
      ? 'text-[#B45309]'
      : highlight === 'neutral'
      ? 'text-[#0B1F3A]'
      : 'text-[#101828]';
  return (
    <div className="border border-[#E2E8F0] bg-white p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{label}</div>
      <div className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${numClass}`}>{value}</div>
      <div className="mt-1 text-[11px] text-[#64748B]">{sub}</div>
    </div>
  );
}

function RowMeta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className={`text-right text-[#1E293B] ${mono ? 'font-mono text-[11px]' : 'font-medium'}`}>{value}</dd>
    </div>
  );
}
