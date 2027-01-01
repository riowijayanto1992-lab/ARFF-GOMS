import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AiConversation,
  AiMessage,
  VerifiedCitation,
} from '../../../shared/knowledgeTypes.ts';
import {
  REGULATORY_CATEGORY_OPTIONS,
  informationTierLabel,
  regulatoryStatusLabel,
} from '../../../shared/knowledgeTypes.ts';
import { knowledgeApi } from '../../api/knowledgeClient.ts';
import { ApiClientError } from '../../api/client.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { ErrorBanner } from '../../components/ErrorBanner.tsx';
import {
  formatCitationLocation,
  isHistoricalSourceStatus,
} from '../../utils/sourceLocator.ts';

function tierMeta(tier: string): {
  container: string;
  label: string;
  dot: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (tier) {
    case 'KETENTUAN_SUMBER':
      return {
        container: 'border-[#A7F3D0] bg-[#ECFDF5]/70',
        label: 'text-[#047857]',
        dot: 'bg-[#059669]',
        Icon: CheckCircle2,
      };
    case 'ANALISIS_AI':
      return {
        container: 'border-[#BFDBFE] bg-[#EFF6FF]/70',
        label: 'text-[#1D4ED8]',
        dot: 'bg-[#2563EB]',
        Icon: Sparkles,
      };
    case 'REKOMENDASI':
      return {
        container: 'border-[#99F6E4] bg-[#E6F8F7]/80',
        label: 'text-[#006B6B]',
        dot: 'bg-[#008B8B]',
        Icon: Lightbulb,
      };
    default:
      return {
        container: 'border-[#FDE68A] bg-[#FFFBEB]/80',
        label: 'text-[#B45309]',
        dot: 'bg-[#D97706]',
        Icon: HelpCircle,
      };
  }
}

export function KnowledgeAssistantTab() {
  const { notify } = useToast();
  const [question, setQuestion] = useState('');
  const [category, setCategory] = useState('');
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [conversations, setConversations] = useState<
    { conversation: AiConversation; messages: AiMessage[] }[]
  >([]);
  const [activeMessage, setActiveMessage] = useState<AiMessage | null>(null);
  const [selectedCitation, setSelectedCitation] = useState<VerifiedCitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSaving, setFeedbackSaving] = useState(false);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await knowledgeApi.assistant.listConversations();
      setConversations(res.items);
      if (res.items.length > 0) {
        const latestConv = res.items[0];
        if (latestConv.messages.length > 0) {
          setActiveConvId((prev) => prev ?? latestConv.conversation.conversationId);
          setActiveMessage((prev) => prev ?? latestConv.messages[latestConv.messages.length - 1]);
        }
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Gagal memuat riwayat percakapan.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 3) return;
    setSubmitting(true);
    setError(null);
    setSelectedCitation(null);
    try {
      const res = await knowledgeApi.assistant.query({
        question: question.trim(),
        conversationId: activeConvId,
        category: category || undefined,
        includeHistorical,
      });
      setActiveConvId(res.conversation.conversationId);
      setActiveMessage(res.message);
      setQuestion('');
      const hist = await knowledgeApi.assistant.listConversations();
      setConversations(hist.items);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Gagal memproses pertanyaan asisten.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspectCitation = async (citationId: string) => {
    try {
      const res = await knowledgeApi.assistant.getCitation(citationId);
      setSelectedCitation(res.citation);
    } catch (err) {
      notify(
        'error',
        'Sitasi tidak dapat dibuka',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleFeedback = async (rating: 'helpful' | 'needs_review' | 'inaccurate') => {
    if (!activeMessage) return;
    setFeedbackSaving(true);
    try {
      await knowledgeApi.assistant.submitFeedback({
        messageId: activeMessage.messageId,
        rating,
        comment: feedbackComment.trim() || `Umpan balik: ${rating}`,
      });
      setFeedbackComment('');
      notify('success', 'Umpan balik tersimpan untuk tinjauan tata kelola pengetahuan');
    } catch (err) {
      notify(
        'error',
        'Gagal menyimpan umpan balik',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setFeedbackSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">
              Status Penyedia AI: Terhambat — Menunggu Persetujuan Pemilik Sistem
            </p>
            <p className="leading-relaxed text-amber-800">
              Sistem saat ini menjalankan pengambilan kutipan sumber terverifikasi secara
              deterministik tanpa memanggil API LLM berbayar. Setiap jawaban memisahkan secara
              tegas <span className="font-semibold text-[#047857]">KETENTUAN SUMBER</span>,{' '}
              <span className="font-semibold text-[#1D4ED8]">ANALISIS AI</span>,{' '}
              <span className="font-semibold text-[#006B6B]">REKOMENDASI</span>, dan{' '}
              <span className="font-semibold text-[#B45309]">BELUM TERVERIFIKASI</span>.
            </p>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar Riwayat */}
        <aside className="min-w-0 space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-semibold text-[#101828]">
              Riwayat Percakapan Anda
            </h3>
            <button
              type="button"
              onClick={() => {
                setActiveConvId(undefined);
                setActiveMessage(null);
                setSelectedCitation(null);
              }}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#006B6B] whitespace-nowrap hover:text-[#008B8B]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sesi Baru</span>
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            {loading ? (
              <p className="p-4 text-xs text-[#667085]">Memuat riwayat...</p>
            ) : conversations.length === 0 ? (
              <p className="p-4 text-xs text-[#667085]">Belum ada pertanyaan yang diajukan.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]/70">
                {conversations.map((item) => {
                  const isActive = activeConvId === item.conversation.conversationId;
                  return (
                    <button
                      key={item.conversation.conversationId}
                      type="button"
                      onClick={() => {
                        setActiveConvId(item.conversation.conversationId);
                        const last = item.messages[item.messages.length - 1] ?? null;
                        setActiveMessage(last);
                        setSelectedCitation(null);
                      }}
                      className={`block w-full px-3.5 py-2.5 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-[#E6F8F7] font-semibold text-[#006B6B]'
                          : 'text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101828]'
                      }`}
                    >
                      <p className="truncate">{item.conversation.title}</p>
                      <p
                        className={`mt-0.5 text-[11px] font-normal tabular-nums ${
                          isActive ? 'text-[#006B6B]/80' : 'text-[#667085]'
                        }`}
                      >
                        {item.messages.length} pesan
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Area Utama Asisten */}
        <div className="min-w-0 space-y-5 lg:col-span-9">
          <form
            onSubmit={handleAsk}
            className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          >
            <label htmlFor="ka-question" className="block font-display text-xs font-semibold text-[#101828]">
              Ajukan Pertanyaan Regulasi atau SOP ARFF
            </label>
            <textarea
              id="ka-question"
              rows={3}
              required
              minLength={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Apa ketentuan waktu tanggap kendaraan PKP-PK pada dokumen regulasi aktif?"
              className="block w-full rounded-lg border border-[#CBD5E1] bg-[#F5F7FA]/50 px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-[#667085] transition-colors focus:border-[#008B8B] focus:bg-white focus:outline-none"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filter kategori regulasi"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
                >
                  <option value="">Semua Kategori Sumber</option>
                  {REGULATORY_CATEGORY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-[#475467]">
                  <input
                    type="checkbox"
                    checked={includeHistorical}
                    onChange={(e) => setIncludeHistorical(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#008B8B] focus:ring-[#008B8B]"
                  />
                  <span>Sertakan dokumen historis (digantikan/dicabut)</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={submitting || question.trim().length < 3}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submitting ? 'Memproses...' : 'Cari & Susun Jawaban'}</span>
              </button>
            </div>
          </form>

          {!activeMessage ? (
            <EmptyState
              title="Belum ada jawaban yang ditampilkan"
              description="Pastikan dokumen regulasi atau SOP telah diterbitkan dan diproses di Monitor Pemrosesan, lalu ajukan pertanyaan Anda."
            />
          ) : (
            <div className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="border-b border-[#E2E8F0] pb-4">
                <p className="text-[11px] font-medium text-[#667085]">Pertanyaan</p>
                <p className="mt-1 font-display text-base font-semibold text-[#101828]">
                  {activeMessage.answer.pertanyaan}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#667085]">
                  Model: {activeMessage.modelIdentifier}
                  <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                  Prompt: {activeMessage.promptVersion}
                </p>
              </div>

              {activeMessage.answer.conflictingSources && activeMessage.answer.conflictNote && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                  <span className="font-semibold">Peringatan Konflik Sumber: </span>
                  {activeMessage.answer.conflictNote}
                </div>
              )}

              {activeMessage.answer.promptInjectionDetected && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <span className="font-semibold">Perlindungan Keamanan Aktif: </span>
                  Potongan dokumen terindikasi memuat pola instruksi tidak tepercaya dan telah
                  dinetralkan sebagai data pasif.
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-xs">
                  <p className="font-display font-semibold text-[#101828]">Ringkasan Jawaban</p>
                  <p className="mt-1.5 leading-relaxed text-[#475467]">
                    {activeMessage.answer.ringkasanJawaban}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-xs">
                  <p className="font-display font-semibold text-[#101828]">Dasar Regulasi</p>
                  <p className="mt-1.5 leading-relaxed text-[#475467]">
                    {activeMessage.answer.dasarRegulasi}
                  </p>
                </div>
              </div>

              {/* Klasifikasi 4-Tier Provenance */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xs font-semibold text-[#101828]">
                    Penjelasan Ketentuan &amp; Klasifikasi Informasi
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#667085]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#059669]" aria-hidden="true" />
                      Sumber
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
                      Analisis AI
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#008B8B]" aria-hidden="true" />
                      Rekomendasi
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#D97706]" aria-hidden="true" />
                      Belum Terverifikasi
                    </span>
                  </div>
                </div>

                {activeMessage.answer.penjelasanKetentuan.map((entry, idx) => {
                  const meta = tierMeta(entry.tier);
                  const TierIcon = meta.Icon;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-4 text-xs ${meta.container}`}
                    >
                      <p className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold ${meta.label}`}>
                        <TierIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{informationTierLabel(entry.tier)}</span>
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#101828] whitespace-pre-wrap">
                        {entry.text}
                      </p>
                    </div>
                  );
                })}

                {(() => {
                  const meta = tierMeta(activeMessage.answer.analisisInterpretasi.tier);
                  const TierIcon = meta.Icon;
                  return (
                    <div className={`rounded-xl border p-4 text-xs ${meta.container}`}>
                      <p className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold ${meta.label}`}>
                        <TierIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{informationTierLabel(activeMessage.answer.analisisInterpretasi.tier)}</span>
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#101828]">
                        {activeMessage.answer.analisisInterpretasi.text}
                      </p>
                    </div>
                  );
                })()}

                {(() => {
                  const meta = tierMeta(activeMessage.answer.rekomendasiTindakLanjut.tier);
                  const TierIcon = meta.Icon;
                  return (
                    <div className={`rounded-xl border p-4 text-xs ${meta.container}`}>
                      <p className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold ${meta.label}`}>
                        <TierIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{informationTierLabel(activeMessage.answer.rekomendasiTindakLanjut.tier)}</span>
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#101828]">
                        {activeMessage.answer.rekomendasiTindakLanjut.text}
                      </p>
                      <p className="mt-2.5 border-t border-black/5 pt-2 text-[#475467]">
                        <span className="font-semibold text-[#101828]">Implikasi ARFF:</span>{' '}
                        {activeMessage.answer.implikasiArff}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-3.5 text-xs text-[#475467]">
                <span className="font-semibold text-[#101828]">Batasan Informasi: </span>
                {activeMessage.answer.batasanInformasi}
              </div>

              {/* Daftar Referensi Terverifikasi */}
              <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                <h4 className="flex items-center gap-1.5 font-display text-xs font-semibold text-[#101828]">
                  <ShieldCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                  <span>
                    Referensi Sumber Terverifikasi ({activeMessage.answer.referensiSumber.length})
                  </span>
                </h4>
                {activeMessage.answer.referensiSumber.length === 0 ? (
                  <p className="text-xs text-[#667085]">
                    Tidak ada sumber terverifikasi yang dapat dikutip untuk pertanyaan ini.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {activeMessage.answer.referensiSumber.map((cit) => {
                      const isHist = isHistoricalSourceStatus(cit.docStatus, cit.isHistorical);
                      const loc = formatCitationLocation({
                        sourceReference: cit.sourceReference,
                        page: cit.page,
                        chapter: cit.chapter,
                        article: cit.article,
                      });
                      return (
                        <button
                          key={cit.citationId}
                          type="button"
                          onClick={() => void handleInspectCitation(cit.citationId)}
                          className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-left text-xs transition-colors hover:border-[#008B8B]/60 hover:bg-[#E6F8F7]/40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                              {cit.documentNumber} v{cit.versionNumber}
                            </span>
                            <span
                              className={`text-[11px] font-semibold whitespace-nowrap ${
                                isHist ? 'text-[#B45309]' : 'text-[#047857]'
                              }`}
                            >
                              {isHist
                                ? `HISTORIS · ${regulatoryStatusLabel(cit.docStatus)}`
                                : regulatoryStatusLabel(cit.docStatus)}
                            </span>
                          </div>
                          <p className="mt-1 truncate font-medium text-[#475467]">
                            {cit.documentTitle}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-[#667085] tabular-nums">
                            {loc.label} · {cit.article}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedCitation && (
                <div className="rounded-xl border border-[#CBD5E1] bg-[#F5F7FA] p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-display font-semibold text-[#101828]">
                      <BookOpen className="h-4 w-4 text-[#008B8B]" aria-hidden="true" />
                      Verifikasi Sitasi: {selectedCitation.documentNumber} (v
                      {selectedCitation.versionNumber})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCitation(null)}
                      className="text-xs font-medium text-[#475467] hover:text-[#101828]"
                    >
                      Tutup
                    </button>
                  </div>
                  {isHistoricalSourceStatus(
                    selectedCitation.docStatus,
                    selectedCitation.isHistorical
                  ) && (
                    <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                      SUMBER HISTORIS ({regulatoryStatusLabel(selectedCitation.docStatus)}): Dokumen
                      ini bukan ketentuan aktif terkini dan hanya ditampilkan untuk konteks riwayat.
                    </p>
                  )}
                  <p className="mt-1.5 text-[#475467] tabular-nums">
                    Bab: {selectedCitation.chapter} · Pasal: {selectedCitation.article} ·{' '}
                    {formatCitationLocation({
                      sourceReference: selectedCitation.sourceReference,
                      page: selectedCitation.page,
                      chapter: selectedCitation.chapter,
                      article: selectedCitation.article,
                    }).label}{' '}
                    · Referensi: {selectedCitation.sourceReference}
                  </p>
                  <p className="mt-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3.5 leading-relaxed text-[#101828] whitespace-pre-wrap">
                    {selectedCitation.excerpt}
                  </p>
                  <p className="mt-2 text-[11px] font-medium text-[#047857]">
                    {selectedCitation.verificationNote}
                  </p>
                </div>
              )}

              {/* Umpan Balik */}
              <div className="space-y-2.5 border-t border-[#E2E8F0] pt-4">
                <p className="font-display text-xs font-semibold text-[#101828]">
                  Evaluasi Kualitas Jawaban (Umpan Balik Tata Kelola)
                </p>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Catatan tambahan (opsional)..."
                    className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={feedbackSaving}
                      onClick={() => void handleFeedback('helpful')}
                      className="shrink-0 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-medium text-[#047857] whitespace-nowrap transition-colors hover:bg-emerald-100 disabled:opacity-50"
                    >
                      Membantu
                    </button>
                    <button
                      type="button"
                      disabled={feedbackSaving}
                      onClick={() => void handleFeedback('needs_review')}
                      className="shrink-0 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap transition-colors hover:bg-amber-100 disabled:opacity-50"
                    >
                      Perlu Tinjauan
                    </button>
                    <button
                      type="button"
                      disabled={feedbackSaving}
                      onClick={() => void handleFeedback('inaccurate')}
                      className="shrink-0 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap transition-colors hover:bg-red-100 disabled:opacity-50"
                    >
                      Tidak Akurat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
