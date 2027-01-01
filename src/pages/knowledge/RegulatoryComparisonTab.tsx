import React, { useCallback, useEffect, useState } from 'react';
import { GitCompare, ShieldAlert } from 'lucide-react';
import type {
  ChangeType,
  RegulatoryAnalysis,
  RegulatoryChangeItem,
  RegulatoryDocument,
} from '../../../shared/knowledgeTypes.ts';
import { changeTypeLabel } from '../../../shared/knowledgeTypes.ts';
import { knowledgeApi } from '../../api/knowledgeClient.ts';
import { ApiClientError } from '../../api/client.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { ErrorBanner } from '../../components/ErrorBanner.tsx';
import { StatusText } from '../../components/StatusText.tsx';

function analysisStatusLabel(status: string): string {
  const map: Record<string, string> = {
    DRAFT_ANALYSIS: 'Draf Analisis',
    SUBMITTED_FOR_REVIEW: 'Diajukan untuk Tinjauan',
    VALIDATED: 'Tervalidasi',
    RETURNED_FOR_REVISION: 'Dikembalikan untuk Revisi',
    REJECTED: 'Ditolak',
  };
  return map[status] ?? status;
}

function analysisStatusTone(status: string): 'positive' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'VALIDATED') return 'positive';
  if (status === 'SUBMITTED_FOR_REVIEW') return 'info';
  if (status === 'RETURNED_FOR_REVISION') return 'warning';
  if (status === 'REJECTED') return 'danger';
  return 'neutral';
}

function changeTypeBadgeClass(type: ChangeType): string {
  switch (type) {
    case 'ADDED':
      return 'border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]';
    case 'MODIFIED':
      return 'border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]';
    case 'DELETED':
      return 'border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]';
    case 'RETAINED':
      return 'border border-[#CBD5E1] bg-[#F1F5F9] text-[#475467]';
    case 'RELOCATED':
      return 'border border-[#99F6E4] bg-[#E6F8F7] text-[#006B6B]';
    case 'UNCLEAR':
    default:
      return 'border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]';
  }
}

export function RegulatoryComparisonTab({ documents }: { documents: RegulatoryDocument[] }) {
  const { can } = useAuth();
  const { notify } = useToast();

  const [prevDocId, setPrevDocId] = useState('');
  const [newDocId, setNewDocId] = useState('');
  const [scopeNote, setScopeNote] = useState('');
  const [analyses, setAnalyses] = useState<RegulatoryAnalysis[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<RegulatoryAnalysis | null>(null);
  const [changeItems, setChangeItems] = useState<RegulatoryChangeItem[]>([]);
  const [reviewComment, setReviewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalyses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await knowledgeApi.comparison.list();
      setAnalyses(res.items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Gagal memuat daftar analisis.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalyses();
  }, [loadAnalyses]);

  const openAnalysis = async (analysisId: string) => {
    try {
      const res = await knowledgeApi.comparison.get(analysisId);
      setSelectedAnalysis(res.analysis);
      setChangeItems(res.items);
    } catch (err) {
      notify(
        'error',
        'Gagal membuka analisis',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prevDocId || !newDocId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await knowledgeApi.comparison.compare({
        previousDocumentId: prevDocId,
        newDocumentId: newDocId,
        scopeNote: scopeNote.trim() || undefined,
      });
      setSelectedAnalysis(res.analysis);
      setChangeItems(res.items);
      setScopeNote('');
      notify('success', 'Analisis perubahan regulasi berhasil dibuat');
      await loadAnalyses();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Gagal menjalankan perbandingan regulasi.'
      );
    } finally {
      setRunning(false);
    }
  };

  const handleReview = async (
    decision: 'SUBMITTED_FOR_REVIEW' | 'VALIDATED' | 'RETURNED_FOR_REVISION' | 'REJECTED'
  ) => {
    if (!selectedAnalysis) return;
    setReviewing(true);
    try {
      const res = await knowledgeApi.comparison.review(
        selectedAnalysis.analysisId,
        decision,
        reviewComment.trim()
      );
      setSelectedAnalysis(res.analysis);
      setReviewComment('');
      notify('success', 'Status tinjauan analisis diperbarui');
      const detail = await knowledgeApi.comparison.get(selectedAnalysis.analysisId);
      setChangeItems(detail.items);
      await loadAnalyses();
    } catch (err) {
      notify(
        'error',
        'Gagal memperbarui tinjauan',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setReviewing(false);
    }
  };

  const summaryItems: { key: ChangeType; label: string; value: number }[] = selectedAnalysis
    ? [
        { key: 'ADDED', label: 'Ditambahkan', value: selectedAnalysis.summaryCounts.ADDED },
        { key: 'MODIFIED', label: 'Diubah', value: selectedAnalysis.summaryCounts.MODIFIED },
        { key: 'DELETED', label: 'Tidak Ditemukan', value: selectedAnalysis.summaryCounts.DELETED },
        { key: 'RETAINED', label: 'Dipertahankan', value: selectedAnalysis.summaryCounts.RETAINED },
        { key: 'RELOCATED', label: 'Dipindahkan', value: selectedAnalysis.summaryCounts.RELOCATED },
        { key: 'UNCLEAR', label: 'Belum Jelas', value: selectedAnalysis.summaryCounts.UNCLEAR },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#CBD5E1] bg-[#F5F7FA] p-4 text-xs text-[#475467]">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <p className="leading-relaxed">
            Ketentuan yang tidak ditemukan pada dokumen baru tidak secara otomatis berarti dicabut.
            Wajib dilakukan tinjauan manusia terhadap ketentuan peralihan, amandemen parsial, dan
            tanggal berlaku efektif.
          </p>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {can('documents.update') && (
        <form
          onSubmit={handleCompare}
          className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          <h3 className="font-display text-sm font-semibold text-[#101828]">
            Jalankan Perbandingan Dokumen / Versi Regulasi
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="cmp-prev" className="mb-1.5 block text-xs font-medium text-[#475467]">
                Dokumen Lama (Acuan Sebelumnya)
              </label>
              <select
                id="cmp-prev"
                required
                value={prevDocId}
                onChange={(e) => setPrevDocId(e.target.value)}
                className="block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Pilih dokumen lama...</option>
                {documents.map((d) => (
                  <option key={d.documentId} value={d.documentId}>
                    {d.documentNumber} (v{d.currentVersionNumber}) — {d.documentTitle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cmp-new" className="mb-1.5 block text-xs font-medium text-[#475467]">
                Dokumen Baru (Pembanding)
              </label>
              <select
                id="cmp-new"
                required
                value={newDocId}
                onChange={(e) => setNewDocId(e.target.value)}
                className="block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Pilih dokumen baru...</option>
                {documents.map((d) => (
                  <option key={d.documentId} value={d.documentId}>
                    {d.documentNumber} (v{d.currentVersionNumber}) — {d.documentTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="cmp-scope" className="mb-1.5 block text-xs font-medium text-[#475467]">
                Catatan Ruang Lingkup (Opsional)
              </label>
              <input
                id="cmp-scope"
                type="text"
                value={scopeNote}
                onChange={(e) => setScopeNote(e.target.value)}
                placeholder="Mis. fokus pada perubahan pasal waktu tanggap dan armada..."
                className="block w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={running || !prevDocId || !newDocId}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              <span>{running ? 'Membandingkan...' : 'Bandingkan Regulasi'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-[#667085]">Memuat riwayat analisis perbandingan...</p>
      ) : analyses.length === 0 && !selectedAnalysis ? (
        <EmptyState
          title="Belum ada analisis perubahan regulasi"
          description="Pilih dua dokumen atau versi di atas untuk menyusun matriks perbandingan pasal."
        />
      ) : (
        <div className="space-y-5">
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] font-medium text-[#475467]">
                <tr>
                  <th className="px-4 py-3">Dokumen Lama</th>
                  <th className="px-4 py-3">Dokumen Baru</th>
                  <th className="px-4 py-3">Ringkasan Perubahan</th>
                  <th className="px-4 py-3">Status Tinjauan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/70">
                {analyses.map((a) => (
                  <tr key={a.analysisId} className="transition-colors hover:bg-[#F5F7FA]/70">
                    <td className="px-4 py-3 font-mono font-medium text-[#101828]">
                      {a.previousLabel}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-[#101828]">
                      {a.newLabel}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#475467] tabular-nums">
                      <span className="text-[#047857]">+{a.summaryCounts.ADDED}</span>
                      <span className="mx-1.5 text-[#CBD5E1]">·</span>
                      <span className="text-[#1D4ED8]">~{a.summaryCounts.MODIFIED}</span>
                      <span className="mx-1.5 text-[#CBD5E1]">·</span>
                      <span className="text-[#B91C1C]">-{a.summaryCounts.DELETED}</span>
                      <span className="mx-1.5 text-[#CBD5E1]">·</span>
                      <span className="text-[#475467]">={a.summaryCounts.RETAINED}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusText
                        label={analysisStatusLabel(a.status)}
                        tone={analysisStatusTone(a.status)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void openAnalysis(a.analysisId)}
                        className="font-medium text-[#006B6B] hover:text-[#008B8B]"
                      >
                        Lihat Matriks
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedAnalysis && (
            <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="flex flex-col gap-2 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-display text-base font-semibold text-[#101828]">
                    Matriks Perubahan: {selectedAnalysis.previousLabel} →{' '}
                    {selectedAnalysis.newLabel}
                  </h4>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475467]">
                    <StatusText
                      label={analysisStatusLabel(selectedAnalysis.status)}
                      tone={analysisStatusTone(selectedAnalysis.status)}
                    />
                    {selectedAnalysis.reviewerName && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                        <span>Ditinjau oleh {selectedAnalysis.reviewerName}</span>
                      </>
                    )}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#667085]">
                  {selectedAnalysis.analysisId}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {summaryItems.map((s) => (
                  <div
                    key={s.key}
                    className="rounded-lg bg-[#F5F7FA] px-3 py-2.5 text-center"
                  >
                    <p className="font-display text-lg font-bold text-[#101828] tabular-nums">
                      {s.value}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-[#667085]">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-900">
                {selectedAnalysis.transitionDisclaimer}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] font-medium text-[#475467]">
                    <tr>
                      <th className="px-3.5 py-3">Pasal / Subjek</th>
                      <th className="px-3.5 py-3">Jenis</th>
                      <th className="px-3.5 py-3">Ketentuan Lama</th>
                      <th className="px-3.5 py-3">Ketentuan Baru</th>
                      <th className="px-3.5 py-3">Analisis &amp; Dampak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70 align-top">
                    {changeItems.map((item) => (
                      <tr key={item.changeId} className="hover:bg-[#F5F7FA]/50">
                        <td className="px-3.5 py-3 font-semibold text-[#101828]">
                          {item.subject}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${changeTypeBadgeClass(
                              item.changeType
                            )}`}
                          >
                            {changeTypeLabel(item.changeType)}
                          </span>
                        </td>
                        <td className="max-w-xs px-3.5 py-3 leading-relaxed text-[#475467] whitespace-pre-wrap">
                          {item.previousProvision}
                        </td>
                        <td className="max-w-xs px-3.5 py-3 leading-relaxed text-[#101828] whitespace-pre-wrap">
                          {item.newProvision}
                        </td>
                        <td className="max-w-xs px-3.5 py-3 leading-relaxed text-[#475467]">
                          <p>{item.aiAnalysis}</p>
                          <p className="mt-1.5 text-[11px] text-[#667085]">
                            <span className="font-semibold text-[#475467]">Dampak:</span>{' '}
                            {item.operationalImpact}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(can('documents.update') || can('documents.delete')) && (
                <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
                  <p className="font-display text-xs font-semibold text-[#101828]">
                    Tinjauan &amp; Validasi Manusia
                  </p>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Catatan reviewer / hasil pemeriksaan ketentuan peralihan..."
                      className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      {can('documents.update') && (
                        <button
                          type="button"
                          disabled={reviewing}
                          onClick={() => void handleReview('SUBMITTED_FOR_REVIEW')}
                          className="shrink-0 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#101828] whitespace-nowrap transition-colors hover:bg-[#F5F7FA] disabled:opacity-50"
                        >
                          Ajukan Tinjauan
                        </button>
                      )}
                      {can('documents.delete') && (
                        <>
                          <button
                            type="button"
                            disabled={reviewing}
                            onClick={() => void handleReview('VALIDATED')}
                            className="shrink-0 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#047857] disabled:opacity-50"
                          >
                            Validasi Analisis
                          </button>
                          <button
                            type="button"
                            disabled={reviewing}
                            onClick={() => void handleReview('RETURNED_FOR_REVISION')}
                            className="shrink-0 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap transition-colors hover:bg-amber-100 disabled:opacity-50"
                          >
                            Kembalikan
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
