import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Cpu,
  Database,
  FileCheck,
  FileCheck2,
  FileX,
  Files,
  GitCompare,
  LayoutGrid,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  KnowledgeDashboardStats,
  ProcessingJob,
  RegulatoryCategory,
  RegulatoryDocument,
  RegulatoryLifecycleStatus,
  RegulatoryRelationship,
  RegulatoryVersion,
  RelationshipType,
  SearchResultItem,
  SopDocument,
  SopVersion,
} from '../../shared/knowledgeTypes.ts';
import {
  REGULATORY_CATEGORY_OPTIONS,
  RELATIONSHIP_TYPE_OPTIONS,
  processingStatusLabel,
  regulatoryCategoryLabel,
  regulatoryStatusLabel,
} from '../../shared/knowledgeTypes.ts';
import { knowledgeApi } from '../api/knowledgeClient.ts';
import { ApiClientError } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { fiveDimensionTone, StatusText } from '../components/StatusText.tsx';
import {
  documentApprovalStatusLabel,
  documentProcessingStatusLabel,
  fileSecurityStatusLabel,
  knowledgePublicationStatusLabel,
  QUARANTINE_NOTICE_TEXT,
  regulatoryValidityStatusLabel,
  resolveRegulatoryFiveDimensions,
  resolveSopFiveDimensions,
} from '../../shared/documentLifecycle.ts';
import {
  formatCitationLocation,
  isHistoricalSourceStatus,
  resolveConfidentialityDisplay,
} from '../utils/sourceLocator.ts';
import { KnowledgeAssistantTab } from './knowledge/KnowledgeAssistantTab.tsx';
import { RegulatoryComparisonTab } from './knowledge/RegulatoryComparisonTab.tsx';
import {
  RegisterRegulatoryModal,
  type RegulatoryRegistrationPayload,
} from './knowledge/RegisterRegulatoryModal.tsx';
import {
  CONFIDENTIALITY_LEVEL_OPTIONS,
  DOCUMENT_GROUPS,
  getConfidentialityLabel,
  getDocumentGroup,
  getEffectiveDocumentGroup,
  getSubCategoryLabel,
  isConfidentialRestricted,
} from '../../shared/documentTaxonomy.ts';

export type KnowledgeTabKey =
  | 'dashboard'
  | 'regulatory'
  | 'sop'
  | 'processing'
  | 'assistant'
  | 'comparison'
  | 'search';

export const VALID_KNOWLEDGE_TABS: readonly KnowledgeTabKey[] = [
  'dashboard',
  'regulatory',
  'sop',
  'processing',
  'assistant',
  'comparison',
  'search',
];

function resolveSafeTab(input?: string): KnowledgeTabKey {
  if (input && (VALID_KNOWLEDGE_TABS as readonly string[]).includes(input)) {
    return input as KnowledgeTabKey;
  }
  return 'dashboard';
}

type TabKey = KnowledgeTabKey;

function regTone(status: string): 'positive' | 'warning' | 'danger' | 'neutral' {
  if (status === 'PUBLISHED' || status === 'APPROVED') return 'positive';
  if (status === 'SUBMITTED' || status === 'UNDER_REVIEW' || status === 'SUPERSEDED') return 'warning';
  if (status === 'REVOKED' || status === 'REJECTED') return 'danger';
  return 'neutral';
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function KnowledgePlatformPage({
  initialTab,
  initialSearchQuery,
}: {
  initialTab?: KnowledgeTabKey;
  initialSearchQuery?: string;
} = {}) {
  const { can, backendSessionReady, backendSessionError, syncBackendSession } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<TabKey>(() => resolveSafeTab(initialTab));
  const [stats, setStats] = useState<KnowledgeDashboardStats | null>(null);
  const [regDocs, setRegDocs] = useState<RegulatoryDocument[]>([]);
  const [sopDocs, setSopDocs] = useState<SopDocument[]>([]);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingSession, setSyncingSession] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [regSearch, setRegSearch] = useState('');
  const [regGroup, setRegGroup] = useState('');
  const [regCategory, setRegCategory] = useState('');
  const [regSubCategory, setRegSubCategory] = useState('');
  const [regAuthority, setRegAuthority] = useState('');
  const [regYear, setRegYear] = useState('');
  const [regStatus, setRegStatus] = useState('');
  const [regVersion, setRegVersion] = useState('');
  const [regConfidentiality, setRegConfidentiality] = useState('');
  const [regLanguage, setRegLanguage] = useState('');
  const [sopSearch, setSopSearch] = useState('');
  const [sopStatus, setSopStatus] = useState('');

  // Regulatory detail modal
  const [selectedReg, setSelectedReg] = useState<{
    document: RegulatoryDocument;
    versions: RegulatoryVersion[];
    relationships: RegulatoryRelationship[];
  } | null>(null);
  const [checksumMsg, setChecksumMsg] = useState<string | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [newVerNumber, setNewVerNumber] = useState('');
  const [newVerText, setNewVerText] = useState('');
  const [newVerNote, setNewVerNote] = useState('');
  const [relTargetId, setRelTargetId] = useState('');
  const [relType, setRelType] = useState<RelationshipType>('REFERENCES');
  const [relEvidence, setRelEvidence] = useState('');

  // Register Regulatory Modal
  const [showRegModal, setShowRegModal] = useState(false);
  const [savingReg, setSavingReg] = useState(false);

  // Register SOP Modal
  const [showSopModal, setShowSopModal] = useState(false);
  const [sopForm, setSopForm] = useState({
    sopNumber: '',
    sopTitle: '',
    department: 'Divisi ARFF / PKP-PK',
    processOwner: '',
    version: '1.0',
    revisionDate: todayIso(),
    effectiveDate: todayIso(),
    reviewDate: todayIso(),
    approvalAuthority: 'ARFF Manager CGK',
    contentText: '',
  });
  const [savingSop, setSavingSop] = useState(false);

  // SOP detail modal
  const [selectedSop, setSelectedSop] = useState<{
    sop: SopDocument;
    versions: SopVersion[];
  } | null>(null);
  const [sopActionComment, setSopActionComment] = useState('');
  const [sopRevVersion, setSopRevVersion] = useState('');
  const [sopRevText, setSopRevText] = useState('');
  const [sopRevNote, setSopRevNote] = useState('');

  // UX-01: Explicit confirmation state for emergency bypass indexing
  const [bypassTarget, setBypassTarget] = useState<{
    sourceType: 'regulatory' | 'sop';
    id: string;
    label: string;
  } | null>(null);
  const [bypassAcknowledged, setBypassAcknowledged] = useState(false);
  const [bypassBusy, setBypassBusy] = useState(false);

  // Search tab state
  const [searchQ, setSearchQ] = useState(() => (initialSearchQuery ?? '').trim());
  const [searchDocNum, setSearchDocNum] = useState('');
  const [searchAuthority, setSearchAuthority] = useState('');
  const [searchYear, setSearchYear] = useState('');
  const [searchArticle, setSearchArticle] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  const [searchStatus, setSearchStatus] = useState('');
  const [searchVersion, setSearchVersion] = useState('');
  const [searchIncludeHist, setSearchIncludeHist] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchDisclaimer, setSearchDisclaimer] = useState('');
  const [searching, setSearching] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, regRes, sopRes, jobRes] = await Promise.all([
        knowledgeApi.dashboard(),
        knowledgeApi.regulatory.list({
          search: regSearch || undefined,
          group: regGroup || undefined,
          category: regCategory || undefined,
          subCategory: regSubCategory || undefined,
          issuingAuthority: regAuthority || undefined,
          year: regYear || undefined,
          status: regStatus || undefined,
          version: regVersion || undefined,
          confidentiality: regConfidentiality || undefined,
          language: regLanguage || undefined,
        }),
        knowledgeApi.sop.list({
          search: sopSearch || undefined,
          status: sopStatus || undefined,
        }),
        knowledgeApi.processing.listJobs(),
      ]);
      setStats(dashRes.stats);
      setRegDocs(regRes.items);
      setSopDocs(sopRes.items);
      setJobs(jobRes.items);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal memuat data Regulasi & Pustaka Pengetahuan.'
      );
    } finally {
      setLoading(false);
    }
  }, [
    regSearch,
    regGroup,
    regCategory,
    regSubCategory,
    regAuthority,
    regYear,
    regStatus,
    regVersion,
    regConfidentiality,
    regLanguage,
    sopSearch,
    sopStatus,
  ]);

  useEffect(() => {
    if (!backendSessionReady) {
      setLoading(false);
      return;
    }
    void loadAll();
  }, [loadAll, backendSessionReady]);

  const handleRetryBackendSession = async () => {
    setSyncingSession(true);
    try {
      const ok = await syncBackendSession();
      if (ok) {
        notify('success', 'Sesi backend terpadu berhasil disambungkan');
      }
    } finally {
      setSyncingSession(false);
    }
  };

  if (!backendSessionReady) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828]">
            Regulasi &amp; Pustaka Pengetahuan
          </h2>
          <p className="mt-1 text-sm text-[#475467]">
            Pustaka regulasi, manajemen SOP, analisis perubahan, pencarian cerdas, dan asisten
            pengetahuan ARFF.
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-5 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
            <div className="min-w-0 space-y-2">
              <p className="font-semibold">Sesi Layanan Belum Siap</p>
              <p className="text-xs leading-relaxed text-amber-800">
                {backendSessionError ||
                  'Aplikasi sedang menyinkronkan identitas akun Anda ke sesi layanan agar seluruh fitur regulasi dan pustaka pengetahuan dapat diakses secara aman.'}
              </p>
              <button
                type="button"
                disabled={syncingSession}
                onClick={() => void handleRetryBackendSession()}
                className="inline-flex items-center rounded-lg bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
              >
                {syncingSession ? 'Menyambungkan...' : 'Coba Sambungkan Ulang'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleRegisterReg = async (payload: RegulatoryRegistrationPayload): Promise<boolean> => {
    setSavingReg(true);
    try {
      await knowledgeApi.regulatory.register(payload);
      notify('success', 'Dokumen regulasi berhasil didaftarkan sebagai Draf');
      await loadAll();
      return true;
    } catch (err) {
      notify(
        'error',
        'Gagal mendaftarkan regulasi',
        err instanceof ApiClientError ? err.message : 'Periksa kembali isian Anda.'
      );
      return false;
    } finally {
      setSavingReg(false);
    }
  };

  const openRegDetail = async (id: string) => {
    setChecksumMsg(null);
    setTransitionNote('');
    try {
      const res = await knowledgeApi.regulatory.get(id);
      setSelectedReg(res);
    } catch (err) {
      notify(
        'error',
        'Gagal membuka detail regulasi',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleTransitionReg = async (nextStatus: RegulatoryLifecycleStatus) => {
    if (!selectedReg) return;
    try {
      await knowledgeApi.regulatory.transition(
        selectedReg.document.documentId,
        nextStatus,
        transitionNote.trim() || `Transisi ke ${nextStatus}`
      );
      notify('success', `Status diubah menjadi ${regulatoryStatusLabel(nextStatus)}`);
      await openRegDetail(selectedReg.document.documentId);
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Transisi status ditolak',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleVerifyChecksum = async (versionId?: string) => {
    if (!selectedReg) return;
    try {
      const res = await knowledgeApi.regulatory.verifyChecksum(
        selectedReg.document.documentId,
        versionId
      );
      setChecksumMsg(
        res.verification.verified
          ? `Integritas SHA-256 terverifikasi: ${res.verification.computedChecksum.slice(0, 20)}...`
          : 'Peringatan: Checksum SHA-256 tidak cocok!'
      );
    } catch (err) {
      notify(
        'error',
        'Gagal memverifikasi checksum',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleAddRegVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReg) return;
    try {
      await knowledgeApi.regulatory.createVersion(selectedReg.document.documentId, {
        versionNumber: newVerNumber.trim(),
        contentText: newVerText.trim(),
        changeNote: newVerNote.trim(),
      });
      setNewVerNumber('');
      setNewVerText('');
      setNewVerNote('');
      notify('success', 'Versi baru dokumen regulasi ditambahkan');
      await openRegDetail(selectedReg.document.documentId);
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Gagal menambah versi',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleAddRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReg || !relTargetId) return;
    try {
      await knowledgeApi.regulatory.addRelationship(selectedReg.document.documentId, {
        targetDocumentId: relTargetId,
        relationshipType: relType,
        evidenceNote: relEvidence.trim(),
      });
      setRelEvidence('');
      notify('success', 'Relasi regulasi berhasil dicatat');
      await openRegDetail(selectedReg.document.documentId);
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Gagal menambah relasi',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleProcess = async (
    sourceType: 'regulatory' | 'sop',
    id: string,
    allowBypass = false
  ) => {
    try {
      const res = await knowledgeApi.processing.process(sourceType, id, allowBypass);
      notify(
        res.job.status === 'QUARANTINED' || res.job.status === 'OCR_REQUIRED' ? 'info' : 'success',
        `Status pemrosesan: ${processingStatusLabel(res.job.status)}`
      );
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Gagal menjalankan pemrosesan',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleCreateSop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSop(true);
    try {
      await knowledgeApi.sop.create(sopForm);
      setShowSopModal(false);
      setSopForm({ ...sopForm, sopNumber: '', sopTitle: '', processOwner: '', contentText: '' });
      notify('success', 'Draf SOP berhasil dibuat');
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Gagal membuat SOP',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingSop(false);
    }
  };

  const openSopDetail = async (id: string) => {
    setSopActionComment('');
    try {
      const res = await knowledgeApi.sop.get(id);
      setSelectedSop({ sop: res.sop, versions: res.versions });
    } catch (err) {
      notify(
        'error',
        'Gagal membuka detail SOP',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleSopAction = async (
    action: 'submit' | 'review' | 'return' | 'approve' | 'reject' | 'publish'
  ) => {
    if (!selectedSop) return;
    const id = selectedSop.sop.sopId;
    const note = sopActionComment.trim() || `Tindakan: ${action}`;
    try {
      if (action === 'submit') await knowledgeApi.sop.submit(id);
      else if (action === 'review') await knowledgeApi.sop.review(id, 'UNDER_REVIEW', note);
      else if (action === 'return')
        await knowledgeApi.sop.review(id, 'RETURNED_FOR_REVISION', note);
      else if (action === 'approve') await knowledgeApi.sop.approve(id, 'APPROVED', note);
      else if (action === 'reject') await knowledgeApi.sop.approve(id, 'REJECTED', note);
      else if (action === 'publish') await knowledgeApi.sop.publish(id);
      setSopActionComment('');
      notify('success', 'Status SOP berhasil diperbarui');
      await openSopDetail(id);
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Tindakan SOP ditolak',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleSopRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSop) return;
    try {
      await knowledgeApi.sop.createRevision(selectedSop.sop.sopId, {
        version: sopRevVersion.trim(),
        contentText: sopRevText.trim(),
        changeNote: sopRevNote.trim(),
      });
      setSopRevVersion('');
      setSopRevText('');
      setSopRevNote('');
      notify('success', 'Revisi SOP baru berhasil disimpan sebagai Draf');
      await openSopDetail(selectedSop.sop.sopId);
      await loadAll();
    } catch (err) {
      notify(
        'error',
        'Gagal menambah revisi SOP',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await knowledgeApi.search({
        q: searchQ || undefined,
        documentNumber: searchDocNum || undefined,
        issuingAuthority: searchAuthority || undefined,
        year: searchYear || undefined,
        article: searchArticle || undefined,
        category: searchCategory || undefined,
        status: searchStatus || undefined,
        version: searchVersion || undefined,
        includeHistorical: searchIncludeHist,
      });
      setSearchResults(res.items);
      setSearchDisclaimer(res.authorityDisclaimer);
    } catch (err) {
      notify(
        'error',
        'Pencarian gagal',
        err instanceof ApiClientError ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSearching(false);
    }
  };

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Dasbor Regulasi', icon: LayoutGrid },
    { key: 'regulatory', label: 'Pustaka Regulasi', icon: BookOpen },
    { key: 'sop', label: 'Manajemen SOP', icon: FileCheck2 },
    { key: 'processing', label: 'Monitor Pemrosesan', icon: Cpu },
    { key: 'assistant', label: 'Asisten Pengetahuan', icon: MessageSquare },
    { key: 'comparison', label: 'Perbandingan Regulasi', icon: GitCompare },
    { key: 'search', label: 'Pencarian Cerdas', icon: Search },
  ];

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828]">
            Regulasi &amp; Pustaka Pengetahuan
          </h2>
          <p className="mt-1 text-sm text-[#475467]">
            Tata kelola regulasi, SOP teknis, pemrosesan dokumen terkontrol, analisis perubahan,
            pencarian cerdas, dan asisten pengetahuan ARFF CGK.
          </p>
        </div>
        {can('documents.upload') && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowRegModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Regulasi</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSopModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#101828] whitespace-nowrap transition-colors hover:border-[#008B8B]/50 hover:bg-[#E6F8F7] hover:text-[#006B6B]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat SOP</span>
            </button>
          </div>
        )}
      </div>

      {/* Tab Navigation */}
      <div className="overflow-x-auto border-b border-[#E2E8F0]">
        <div className="flex min-w-max gap-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#008B8B] text-[#0B1F3A]'
                    : 'border-transparent text-[#667085] hover:text-[#101828]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? 'text-[#008B8B]' : ''}`}
                  aria-hidden="true"
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadAll()} />}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          {stats ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: 'Total Regulasi',
                    value: stats.totalRegisteredRegulatory,
                    subtitle: 'Seluruh dokumen regulasi terdaftar',
                    color: '#0B1F3A',
                    bg: '#EEF2F6',
                    Icon: Files,
                  },
                  {
                    label: 'Menunggu Validasi',
                    value: stats.awaitingValidationRegulatory,
                    subtitle: 'Menunggu tinjauan atau verifikasi',
                    color: '#D97706',
                    bg: '#FFFBEB',
                    Icon: Clock,
                  },
                  {
                    label: 'Regulasi Aktif',
                    value: stats.activePublishedRegulatory,
                    subtitle: 'Terbit dan sedang berlaku',
                    color: '#059669',
                    bg: '#ECFDF5',
                    Icon: FileCheck,
                  },
                  {
                    label: 'Digantikan atau Dicabut',
                    value: stats.supersededRegulatory + stats.revokedRegulatory,
                    subtitle: 'Arsip historis tidak berlaku',
                    color: '#DC2626',
                    bg: '#FEF2F2',
                    Icon: FileX,
                  },
                  {
                    label: 'SOP Dalam Tinjauan',
                    value: stats.sopUnderReview,
                    subtitle: 'Sedang ditinjau tim teknis',
                    color: '#2563EB',
                    bg: '#EFF6FF',
                    Icon: ClipboardList,
                  },
                  {
                    label: 'SOP Menunggu Persetujuan',
                    value: stats.sopAwaitingApproval,
                    subtitle: 'Menunggu keputusan otoritas',
                    color: '#D97706',
                    bg: '#FFFBEB',
                    Icon: ClipboardCheck,
                  },
                  {
                    label: 'SOP Terbit',
                    value: stats.sopPublished,
                    subtitle: 'Prosedur aktif operasional',
                    color: '#059669',
                    bg: '#ECFDF5',
                    Icon: BookOpen,
                  },
                  {
                    label: 'Basis Pengetahuan',
                    value: stats.publishedChunksCount,
                    subtitle: 'Segmen basis pengetahuan aktif',
                    color: '#008B8B',
                    bg: '#E6F8F7',
                    Icon: Database,
                  },
                ].map((m) => {
                  const Icon = m.Icon;
                  return (
                    <div
                      key={m.label}
                      className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-[#CBD5E1]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#475467]">{m.label}</p>
                          <p className="mt-2 font-display text-2xl font-bold text-[#101828] tabular-nums">
                            {m.value}
                          </p>
                        </div>
                        <div
                          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: m.bg, color: m.color }}
                          aria-hidden="true"
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>
                      <p className="mt-2.5 text-[11px] leading-snug text-[#667085]">
                        {m.subtitle}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h3 className="font-display text-sm font-semibold text-[#101828]">
                  Status Integrasi Layanan
                </h3>
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-slate-700">Penyedia AI Generatif (RAG)</span>
                    <StatusText
                      label={
                        stats.aiProviderStatus === 'LIVE'
                          ? 'Aktif'
                          : 'Terhambat — Menunggu Persetujuan'
                      }
                      tone={stats.aiProviderStatus === 'LIVE' ? 'positive' : 'warning'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-slate-700">Pemindaian Malware Otomatis</span>
                    <StatusText
                      label={
                        stats.malwareScannerStatus === 'ACTIVE'
                          ? 'Aktif'
                          : 'Terhambat — Belum Terintegrasi'
                      }
                      tone={stats.malwareScannerStatus === 'ACTIVE' ? 'positive' : 'warning'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-slate-700">Mesin OCR Dokumen Pindaian</span>
                    <StatusText
                      label={
                        stats.ocrEngineStatus === 'ACTIVE'
                          ? 'Aktif'
                          : 'Terhambat — Belum Tersedia'
                      }
                      tone={stats.ocrEngineStatus === 'ACTIVE' ? 'positive' : 'warning'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="text-slate-700">Pengaturan Akses Penyimpanan Berkas</span>
                    <StatusText
                      label={
                        stats.storageRulesStatus === 'ACTIVE'
                          ? 'Aktif'
                          : 'Perlu Aktivasi Manual'
                      }
                      tone={stats.storageRulesStatus === 'ACTIVE' ? 'positive' : 'warning'}
                    />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              {loading ? 'Memuat statistik regulasi...' : 'Statistik belum tersedia.'}
            </p>
          )}
        </div>
      )}

      {/* TAB 2: PUSTAKA REGULASI */}
      {tab === 'regulatory' && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="search"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="Cari nomor, judul, yurisdiksi..."
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none sm:col-span-2"
              />
              <select
                aria-label="Filter kelompok dokumen"
                value={regGroup}
                onChange={(e) => {
                  setRegGroup(e.target.value);
                  setRegSubCategory('');
                }}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Kelompok (7 Grup)</option>
                {DOCUMENT_GROUPS.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.shortLabel}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter subkategori dokumen"
                value={regSubCategory}
                onChange={(e) => setRegSubCategory(e.target.value)}
                disabled={!regGroup}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none disabled:bg-[#F5F7FA] disabled:text-[#667085]"
              >
                <option value="">
                  {regGroup ? 'Semua Subkategori' : 'Pilih kelompok dulu'}
                </option>
                {getDocumentGroup(regGroup || undefined)?.subCategories.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter kategori regulasi"
                value={regCategory}
                onChange={(e) => setRegCategory(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Kategori Eksisting</option>
                {REGULATORY_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Filter instansi penerbit"
                value={regAuthority}
                onChange={(e) => setRegAuthority(e.target.value)}
                placeholder="Instansi penerbit"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <input
                type="text"
                aria-label="Filter tahun terbit"
                value={regYear}
                onChange={(e) => setRegYear(e.target.value)}
                placeholder="Tahun terbit (YYYY)"
                maxLength={4}
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <select
                aria-label="Filter status regulasi"
                value={regStatus}
                onChange={(e) => setRegStatus(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Status Keberlakuan</option>
                {[
                  'DRAFT',
                  'SUBMITTED',
                  'UNDER_REVIEW',
                  'APPROVED',
                  'PUBLISHED',
                  'SUPERSEDED',
                  'REVOKED',
                  'ARCHIVED',
                  'REJECTED',
                ].map((s) => (
                  <option key={s} value={s}>
                    {regulatoryStatusLabel(s)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Filter versi dokumen"
                value={regVersion}
                onChange={(e) => setRegVersion(e.target.value)}
                placeholder="Versi (mis. 1.0)"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <select
                aria-label="Filter klasifikasi kerahasiaan"
                value={regConfidentiality}
                onChange={(e) => setRegConfidentiality(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Kerahasiaan (Draf)</option>
                <option value="UNCLASSIFIED">Belum Diklasifikasikan</option>
                {CONFIDENTIALITY_LEVEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.shortLabel}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter bahasa dokumen"
                value={regLanguage}
                onChange={(e) => setRegLanguage(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Bahasa</option>
                <option value="id">Bahasa Indonesia</option>
                <option value="en">Bahasa Inggris</option>
                <option value="bilingual">Dwibahasa (ID / EN)</option>
              </select>
              {(regSearch ||
                regGroup ||
                regCategory ||
                regSubCategory ||
                regAuthority ||
                regYear ||
                regStatus ||
                regVersion ||
                regConfidentiality ||
                regLanguage) && (
                <button
                  type="button"
                  onClick={() => {
                    setRegSearch('');
                    setRegGroup('');
                    setRegCategory('');
                    setRegSubCategory('');
                    setRegAuthority('');
                    setRegYear('');
                    setRegStatus('');
                    setRegVersion('');
                    setRegConfidentiality('');
                    setRegLanguage('');
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F5F7FA] px-3 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#EEF2F6]"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {regDocs.length === 0 ? (
            <EmptyState
              title="Belum ada dokumen regulasi terdaftar"
              description="Daftarkan regulasi resmi Anda menggunakan tombol Tambah Regulasi. Sistem tidak menyediakan data regulasi palsu."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] font-medium text-[#475467]">
                    <tr>
                      <th className="px-4 py-3">Nomor Dokumen</th>
                      <th className="px-4 py-3">Judul &amp; Otoritas</th>
                      <th className="px-4 py-3">Kelompok / Kategori</th>
                      <th className="px-4 py-3">Kerahasiaan</th>
                      <th className="px-4 py-3">Versi</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/70">
                    {regDocs.map((d) => {
                      const effGroup = getEffectiveDocumentGroup(
                        d.documentGroup,
                        d.regulatoryCategory
                      );
                      const confLabel = getConfidentialityLabel(d.confidentialityLevel);
                      const isRestrictedLevel =
                        Boolean(d.isRestricted) || isConfidentialRestricted(d.confidentialityLevel);
                      return (
                        <tr key={d.documentId} className="transition-colors hover:bg-[#F5F7FA]/70">
                          <td className="px-4 py-3 font-mono font-semibold text-[#101828] whitespace-nowrap">
                            {d.documentNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#101828]">{d.documentTitle}</p>
                            <p className="text-[#667085]">{d.issuingAuthority}</p>
                          </td>
                          <td className="px-4 py-3 text-[#475467]">
                            <p className="font-semibold text-[#0B1F3A]">
                              {effGroup}
                              {d.subCategory
                                ? ` · ${getSubCategoryLabel(effGroup, d.subCategory)}`
                                : ''}
                            </p>
                            <p className="text-[11px] text-[#667085]">
                              {regulatoryCategoryLabel(d.regulatoryCategory)}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusText
                              label={confLabel}
                              tone={
                                isRestrictedLevel
                                  ? 'danger'
                                  : d.confidentialityLevel
                                    ? 'neutral'
                                    : 'warning'
                              }
                            />
                          </td>
                          <td className="px-4 py-3 font-mono text-[#475467] tabular-nums whitespace-nowrap">
                            v{d.currentVersionNumber} ({d.versionCount})
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <StatusText
                                label={regulatoryStatusLabel(d.status)}
                                tone={regTone(d.status)}
                              />
                              <StatusText
                                label={fileSecurityStatusLabel(
                                  resolveRegulatoryFiveDimensions(d).fileSecurityStatus
                                )}
                                tone={fiveDimensionTone(
                                  resolveRegulatoryFiveDimensions(d).fileSecurityStatus
                                )}
                                className="text-[10px]"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void openRegDetail(d.documentId)}
                              className="font-medium text-[#006B6B] hover:text-[#008B8B]"
                            >
                              Kelola
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MANAJEMEN SOP */}
      {tab === 'sop' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:grid-cols-2">
            <input
              type="search"
              value={sopSearch}
              onChange={(e) => setSopSearch(e.target.value)}
              placeholder="Cari nomor SOP, judul, pemilik proses..."
              className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
            />
            <select
              aria-label="Filter status SOP"
              value={sopStatus}
              onChange={(e) => setSopStatus(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#008B8B] focus:outline-none"
            >
              <option value="">Semua Status</option>
              {[
                'DRAFT',
                'SUBMITTED',
                'UNDER_REVIEW',
                'APPROVED',
                'PUBLISHED',
                'RETURNED_FOR_REVISION',
                'REJECTED',
              ].map((s) => (
                <option key={s} value={s}>
                  {regulatoryStatusLabel(s)}
                </option>
              ))}
            </select>
          </div>

          {sopDocs.length === 0 ? (
            <EmptyState
              title="Belum ada SOP terdaftar"
              description="Buat draf SOP internal untuk memulai alur pengajuan, tinjauan, persetujuan (dengan pemisahan tugas), dan penerbitan."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] font-medium text-[#475467]">
                  <tr>
                    <th className="px-4 py-3">Nomor SOP</th>
                    <th className="px-4 py-3">Judul &amp; Unit</th>
                    <th className="px-4 py-3">Pemilik Proses</th>
                    <th className="px-4 py-3">Kerahasiaan</th>
                    <th className="px-4 py-3">Versi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/70">
                  {sopDocs.map((s) => {
                    const sopDims = resolveSopFiveDimensions(s);
                    const sopConf = resolveConfidentialityDisplay(
                      s as { confidentialityLevel?: null; isRestricted?: boolean }
                    );
                    return (
                      <tr key={s.sopId} className="transition-colors hover:bg-[#F5F7FA]/70">
                        <td className="px-4 py-3 font-mono font-semibold text-[#101828] whitespace-nowrap">
                          {s.sopNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#101828]">{s.sopTitle}</p>
                          <p className="text-[#667085]">{s.department}</p>
                        </td>
                        <td className="px-4 py-3 text-[#475467]">{s.processOwner}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusText
                            label={sopConf.label}
                            tone={sopConf.tone}
                            className="text-[11px]"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-[#475467] tabular-nums whitespace-nowrap">
                          v{s.currentVersion}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <StatusText
                              label={regulatoryStatusLabel(s.status)}
                              tone={regTone(s.status)}
                            />
                            <StatusText
                              label={fileSecurityStatusLabel(sopDims.fileSecurityStatus)}
                              tone={fiveDimensionTone(sopDims.fileSecurityStatus)}
                              className="text-[10px]"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void openSopDetail(s.sopId)}
                            className="font-medium text-[#006B6B] hover:text-[#008B8B]"
                          >
                            Alur &amp; Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MONITOR PEMROSESAN */}
      {tab === 'processing' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs leading-relaxed text-amber-900">
            Pemindaian malware otomatis belum terintegrasi. Secara default setiap pemrosesan akan
            berstatus <span className="font-semibold">Dikarantina</span> dan tidak dapat menjadi
            sumber pengetahuan sampai pemeriksaan keamanan serta validasi selesai.
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(() => {
              const allDims = regDocs.map((d) => resolveRegulatoryFiveDimensions(d));
              const pendingScan = allDims.filter((d) => d.fileSecurityStatus === 'PENDING_SCAN').length;
              const quarantined = allDims.filter((d) => d.fileSecurityStatus === 'QUARANTINED').length;
              const failed =
                jobs.filter((j) => j.status === 'SCAN_FAILED' || j.status === 'PROCESSING_FAILED').length +
                allDims.filter((d) => d.fileSecurityStatus === 'SCAN_FAILED' || d.processingStatus === 'PROCESSING_FAILED').length;
              const awaitingVal = allDims.filter((d) => d.publicationStatus === 'PENDING_VALIDATION').length;
              const readyPub = allDims.filter((d) => d.publicationStatus === 'READY_FOR_PUBLICATION').length;
              const published = allDims.filter((d) => d.publicationStatus === 'PUBLISHED').length;
              return [
                { label: 'Menunggu Pindai', value: pendingScan },
                { label: 'Dikarantina', value: quarantined },
                { label: 'Gagal Diproses', value: failed },
                { label: 'Menunggu Validasi', value: awaitingVal },
                { label: 'Siap Publikasi', value: readyPub },
                { label: 'Telah Dipublikasikan', value: published },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                >
                  <p className="text-[11px] font-medium text-[#667085]">{card.label}</p>
                  <p className="mt-1 font-display text-xl font-bold text-[#101828] tabular-nums">
                    {card.value}
                  </p>
                </div>
              ));
            })()}
          </div>

          {can('documents.upload') && (regDocs.length > 0 || sopDocs.length > 0) && (
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <h3 className="font-display text-xs font-semibold text-[#101828]">
                Picu Pemrosesan Dokumen ke Knowledge Base
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {regDocs.map((d) => (
                  <div
                    key={d.documentId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/40 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono font-semibold text-[#101828]">
                        [REG] {d.documentNumber} v{d.currentVersionNumber}
                      </p>
                      <p className="truncate text-[#667085]">
                        Status: {regulatoryStatusLabel(d.status)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleProcess('regulatory', d.documentId, false)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#101828] whitespace-nowrap transition-colors hover:bg-[#F5F7FA]"
                      >
                        Proses
                      </button>
                      {can('documents.delete') && (
                        <button
                          type="button"
                          title="Peringatan: melewati pemeriksaan karantina otomatis (wajib konfirmasi eksplisit)"
                          onClick={() => {
                            setBypassAcknowledged(false);
                            setBypassTarget({
                              sourceType: 'regulatory',
                              id: d.documentId,
                              label: `[REG] ${d.documentNumber} v${d.currentVersionNumber}`,
                            });
                          }}
                          className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 whitespace-nowrap transition-colors hover:bg-amber-100"
                        >
                          Indeks Darurat (Bypass)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {sopDocs.map((s) => (
                  <div
                    key={s.sopId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/40 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono font-semibold text-[#101828]">
                        [SOP] {s.sopNumber} v{s.currentVersion}
                      </p>
                      <p className="truncate text-[#667085]">
                        Status: {regulatoryStatusLabel(s.status)}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleProcess('sop', s.sopId, false)}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#101828] whitespace-nowrap transition-colors hover:bg-[#F5F7FA]"
                      >
                        Proses
                      </button>
                      {can('documents.delete') && (
                        <button
                          type="button"
                          title="Peringatan: melewati pemeriksaan karantina otomatis (wajib konfirmasi eksplisit)"
                          onClick={() => {
                            setBypassAcknowledged(false);
                            setBypassTarget({
                              sourceType: 'sop',
                              id: s.sopId,
                              label: `[SOP] ${s.sopNumber} v${s.currentVersion}`,
                            });
                          }}
                          className="rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 whitespace-nowrap transition-colors hover:bg-amber-100"
                        >
                          Indeks Darurat (Bypass)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {jobs.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat pekerjaan pemrosesan"
              description="Jalankan pemrosesan pada dokumen regulasi atau SOP untuk memantau status karantina, OCR, dan pengindeksan."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] font-medium text-[#475467]">
                  <tr>
                    <th className="px-4 py-3">Dokumen</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Malware</th>
                    <th className="px-4 py-3">OCR</th>
                    <th className="px-4 py-3">Chunk</th>
                    <th className="px-4 py-3">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/70">
                  {jobs.map((j) => (
                    <tr key={j.jobId} className="transition-colors hover:bg-[#F5F7FA]/70">
                      <td className="px-4 py-3 font-mono font-medium text-[#101828] whitespace-nowrap">
                        {j.documentNumber} v{j.versionNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#101828] whitespace-nowrap">
                        {processingStatusLabel(j.status)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#475467] whitespace-nowrap">
                        {j.malwareScanStatus}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#475467] whitespace-nowrap">
                        {j.ocrStatus}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#101828]">{j.chunkCount}</td>
                      <td className="px-4 py-3 text-[#475467]">{j.notes.join(' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ASISTEN PENGETAHUAN */}
      {tab === 'assistant' && <KnowledgeAssistantTab />}

      {/* TAB 6: PERBANDINGAN REGULASI */}
      {tab === 'comparison' && <RegulatoryComparisonTab documents={regDocs} />}

      {/* TAB 7: PENCARIAN CERDAS */}
      {tab === 'search' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSearch}
            className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Kata kunci pencarian..."
                className="rounded-lg border border-[#CBD5E1] bg-[#F5F7FA]/50 px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:bg-white focus:outline-none md:col-span-2"
              />
              <input
                type="text"
                value={searchDocNum}
                onChange={(e) => setSearchDocNum(e.target.value)}
                placeholder="Nomor dokumen"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <input
                type="text"
                value={searchAuthority}
                onChange={(e) => setSearchAuthority(e.target.value)}
                placeholder="Otoritas penerbit"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <input
                type="text"
                value={searchYear}
                onChange={(e) => setSearchYear(e.target.value)}
                placeholder="Tahun (YYYY)"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <input
                type="text"
                value={searchArticle}
                onChange={(e) => setSearchArticle(e.target.value)}
                placeholder="Pasal / Article"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
              <select
                aria-label="Filter kategori pencarian"
                value={searchCategory}
                onChange={(e) => setSearchCategory(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#101828] focus:border-[#008B8B] focus:outline-none"
              >
                <option value="">Semua Kategori</option>
                {REGULATORY_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={searchVersion}
                onChange={(e) => setSearchVersion(e.target.value)}
                placeholder="Versi"
                className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <select
                  aria-label="Filter status pencarian"
                  value={searchStatus}
                  onChange={(e) => setSearchStatus(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#101828] focus:border-[#008B8B] focus:outline-none"
                >
                  <option value="">Status Aktif (Default)</option>
                  {['PUBLISHED', 'APPROVED', 'SUPERSEDED', 'REVOKED', 'DRAFT'].map((s) => (
                    <option key={s} value={s}>
                      {regulatoryStatusLabel(s)}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-[#475467]">
                  <input
                    type="checkbox"
                    checked={searchIncludeHist}
                    onChange={(e) => setSearchIncludeHist(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#008B8B] focus:ring-[#008B8B]"
                  />
                  <span>Sertakan dokumen historis</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{searching ? 'Mencari...' : 'Cari Sumber'}</span>
              </button>
            </div>
          </form>

          {searchDisclaimer && (
            <p className="rounded-lg bg-[#F5F7FA] px-3.5 py-2 text-xs text-[#475467]">
              {searchDisclaimer}
            </p>
          )}

          {searchResults.length === 0 ? (
            <EmptyState
              title="Belum ada hasil pencarian"
              description="Gunakan filter atau kata kunci di atas setelah dokumen diproses ke Knowledge Base."
            />
          ) : (
            <div className="space-y-3">
              {searchResults.map((hit) => {
                const isHist = isHistoricalSourceStatus(hit.status, hit.isHistorical);
                const loc = formatCitationLocation({
                  sourceReference: hit.documentNumber,
                  chapter: hit.chapter,
                  article: hit.article,
                  page: hit.page,
                });
                return (
                  <article
                    key={hit.chunkId}
                    className={`rounded-xl border p-4 text-xs shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors ${
                      isHist
                        ? 'border-amber-300 bg-amber-50/30 hover:border-amber-400'
                        : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {hit.documentNumber} v{hit.versionNumber}
                        <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                        {loc.label}
                        <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                        {hit.article}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] text-[#667085] tabular-nums">
                          Skor Relevansi: <strong className="text-[#101828]">{hit.relevanceScore}</strong>
                        </span>
                        <StatusText
                          label={
                            isHist
                              ? `HISTORIS · ${regulatoryStatusLabel(hit.status)}`
                              : regulatoryStatusLabel(hit.status)
                          }
                          tone={isHist ? 'warning' : regTone(hit.status)}
                        />
                      </div>
                    </div>
                    {isHist && (
                      <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                        Dokumen historis ({regulatoryStatusLabel(hit.status)}): bukan ketentuan aktif terkini.
                      </p>
                    )}
                    <p className="mt-1.5 font-display text-sm font-semibold text-[#101828]">
                      {hit.documentTitle}
                    </p>
                    <p className="mt-1.5 rounded-lg bg-[#F5F7FA]/80 p-3 leading-relaxed text-[#475467] whitespace-pre-wrap">
                      {hit.snippet}
                    </p>
                    <p className="mt-2 text-[11px] text-[#667085]">
                      Otoritas: <span className="font-medium text-[#475467]">{hit.issuingAuthority}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                      {hit.authorityDisclaimer}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL: DAFTAR REGULASI (CR-002B 8-Section Structured Form) */}
      <RegisterRegulatoryModal
        open={showRegModal}
        saving={savingReg}
        onClose={() => setShowRegModal(false)}
        onSubmit={handleRegisterReg}
      />

      {/* MODAL: BUAT SOP */}
      {showSopModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-brand-primary)]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="font-display text-base font-bold text-[#101828]">
                Buat Draf SOP Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowSopModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSop} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Nomor SOP (mis. SOP-ARFF-CGK-001)"
                  value={sopForm.sopNumber}
                  onChange={(e) => setSopForm({ ...sopForm, sopNumber: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Versi (mis. 1.0)"
                  value={sopForm.version}
                  onChange={(e) => setSopForm({ ...sopForm, version: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Judul SOP"
                  value={sopForm.sopTitle}
                  onChange={(e) => setSopForm({ ...sopForm, sopTitle: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2 sm:col-span-2"
                />
                <input
                  required
                  placeholder="Pemilik Proses"
                  value={sopForm.processOwner}
                  onChange={(e) => setSopForm({ ...sopForm, processOwner: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Otoritas Persetujuan"
                  value={sopForm.approvalAuthority}
                  onChange={(e) => setSopForm({ ...sopForm, approvalAuthority: e.target.value })}
                  className="rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <textarea
                required
                rows={6}
                minLength={10}
                placeholder="Isi prosedur teknis SOP..."
                value={sopForm.contentText}
                onChange={(e) => setSopForm({ ...sopForm, contentText: e.target.value })}
                className="block w-full rounded-md border border-slate-300 px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSopModal(false)}
                  className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSop}
                  className="rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 font-medium text-white transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
                >
                  {savingSop ? 'Menyimpan...' : 'Simpan Draf SOP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DRAWER: DETAIL REGULASI */}
      {selectedReg && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[var(--color-brand-primary)]/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#101828]">
                  {selectedReg.document.documentNumber}
                </h3>
                <p className="text-xs text-[#475467]">{selectedReg.document.documentTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReg(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <StatusText
                  label={`Status: ${regulatoryStatusLabel(selectedReg.document.status)}`}
                  tone={regTone(selectedReg.document.status)}
                />
                <button
                  type="button"
                  onClick={() => void handleVerifyChecksum()}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Verifikasi SHA-256</span>
                </button>
              </div>
              {checksumMsg && (
                <p className="rounded border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-800 font-mono">
                  {checksumMsg}
                </p>
              )}

              {(() => {
                const dims = resolveRegulatoryFiveDimensions(selectedReg.document);
                return (
                  <div className="space-y-2.5">
                    {dims.fileSecurityStatus !== 'CLEAN' && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 leading-relaxed text-amber-900">
                        {QUARANTINE_NOTICE_TEXT}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/60 p-3 sm:grid-cols-3">
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Keamanan File</p>
                        <StatusText
                          label={fileSecurityStatusLabel(dims.fileSecurityStatus)}
                          tone={fiveDimensionTone(dims.fileSecurityStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Pemrosesan</p>
                        <StatusText
                          label={documentProcessingStatusLabel(dims.processingStatus)}
                          tone={fiveDimensionTone(dims.processingStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Persetujuan</p>
                        <StatusText
                          label={documentApprovalStatusLabel(dims.approvalStatus)}
                          tone={fiveDimensionTone(dims.approvalStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Keberlakuan</p>
                        <StatusText
                          label={regulatoryValidityStatusLabel(dims.validityStatus)}
                          tone={fiveDimensionTone(dims.validityStatus)}
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-2">
                        <p className="text-[10px] font-medium text-[#667085]">Publikasi Pengetahuan</p>
                        <StatusText
                          label={knowledgePublicationStatusLabel(dims.publicationStatus)}
                          tone={fiveDimensionTone(dims.publicationStatus)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(can('documents.update') || can('documents.delete')) && (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="font-semibold text-slate-800">Transisi Status Siklus Hidup</p>
                  <input
                    type="text"
                    value={transitionNote}
                    onChange={(e) => setTransitionNote(e.target.value)}
                    placeholder="Catatan validasi / alasan perubahan status..."
                    className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'SUPERSEDED', 'REVOKED', 'ARCHIVED', 'REJECTED'] as RegulatoryLifecycleStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => void handleTransitionReg(st)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
                        >
                          {regulatoryStatusLabel(st)}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-800">
                  Riwayat Versi ({selectedReg.versions.length})
                </p>
                <div className="mt-2 space-y-2">
                  {selectedReg.versions.map((v) => (
                    <div key={v.versionId} className="rounded border border-slate-200 p-2.5">
                      <p className="font-mono font-semibold text-slate-900">
                        v{v.versionNumber} · SHA-256: {v.sha256Checksum.slice(0, 16)}...
                      </p>
                      <p className="text-slate-600">{v.changeNote}</p>
                    </div>
                  ))}
                </div>
              </div>

              {can('documents.upload') && (
                <form
                  onSubmit={handleAddRegVersion}
                  className="space-y-2 rounded-md border border-slate-200 p-3"
                >
                  <p className="font-semibold text-slate-800">Tambah Versi Baru (Immutable)</p>
                  <input
                    required
                    placeholder="Nomor versi baru (mis. 2.0)"
                    value={newVerNumber}
                    onChange={(e) => setNewVerNumber(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    required
                    placeholder="Catatan perubahan"
                    value={newVerNote}
                    onChange={(e) => setNewVerNote(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Teks lengkap versi baru..."
                    value={newVerText}
                    onChange={(e) => setNewVerText(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--color-brand-primary)] px-3 py-1.5 font-medium text-white transition-colors hover:bg-[var(--color-brand-primary-hover)]"
                  >
                    Simpan Versi Baru
                  </button>
                </form>
              )}

              <div>
                <p className="font-semibold text-slate-800">
                  Relasi Regulasi ({selectedReg.relationships.length})
                </p>
                {selectedReg.relationships.length === 0 ? (
                  <p className="mt-1 text-slate-500">Belum ada relasi tercatat.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {selectedReg.relationships.map((r) => (
                      <li key={r.relationshipId} className="rounded border border-slate-200 p-2">
                        <span className="font-mono font-semibold">{r.relationshipType}</span> →{' '}
                        {r.targetDocumentId} ({r.evidenceNote})
                      </li>
                    ))}
                  </ul>
                )}
                {can('documents.update') && regDocs.length > 1 && (
                  <form onSubmit={handleAddRelationship} className="mt-3 space-y-2">
                    <select
                      required
                      aria-label="Dokumen tujuan relasi"
                      value={relTargetId}
                      onChange={(e) => setRelTargetId(e.target.value)}
                      className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="">Pilih dokumen tujuan...</option>
                      {regDocs
                        .filter((d) => d.documentId !== selectedReg.document.documentId)
                        .map((d) => (
                          <option key={d.documentId} value={d.documentId}>
                            {d.documentNumber} — {d.documentTitle}
                          </option>
                        ))}
                    </select>
                    <select
                      aria-label="Jenis relasi"
                      value={relType}
                      onChange={(e) => setRelType(e.target.value as RelationshipType)}
                      className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      {RELATIONSHIP_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      placeholder="Bukti / dasar pasal relasi"
                      value={relEvidence}
                      onChange={(e) => setRelEvidence(e.target.value)}
                      className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Tambah Relasi
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: DETAIL SOP */}
      {selectedSop && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[var(--color-brand-primary)]/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#101828]">
                  {selectedSop.sop.sopNumber}
                </h3>
                <p className="text-xs text-[#475467]">{selectedSop.sop.sopTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSop(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <StatusText
                  label={`Status: ${regulatoryStatusLabel(selectedSop.sop.status)}`}
                  tone={regTone(selectedSop.sop.status)}
                />
                <span className="font-mono text-slate-600">
                  Versi Aktif: v{selectedSop.sop.currentVersion}
                </span>
              </div>

              {(() => {
                const sopDims = resolveSopFiveDimensions(selectedSop.sop);
                const sopConf = resolveConfidentialityDisplay(
                  selectedSop.sop as { confidentialityLevel?: null; isRestricted?: boolean }
                );
                return (
                  <div className="space-y-2.5">
                    {sopDims.fileSecurityStatus !== 'CLEAN' && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 leading-relaxed text-amber-900">
                        {QUARANTINE_NOTICE_TEXT}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/60 p-3 sm:grid-cols-3">
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Keamanan File</p>
                        <StatusText
                          label={fileSecurityStatusLabel(sopDims.fileSecurityStatus)}
                          tone={fiveDimensionTone(sopDims.fileSecurityStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Pemrosesan</p>
                        <StatusText
                          label={documentProcessingStatusLabel(sopDims.processingStatus)}
                          tone={fiveDimensionTone(sopDims.processingStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Persetujuan</p>
                        <StatusText
                          label={documentApprovalStatusLabel(sopDims.approvalStatus)}
                          tone={fiveDimensionTone(sopDims.approvalStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Keberlakuan</p>
                        <StatusText
                          label={regulatoryValidityStatusLabel(sopDims.validityStatus)}
                          tone={fiveDimensionTone(sopDims.validityStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Publikasi Pengetahuan</p>
                        <StatusText
                          label={knowledgePublicationStatusLabel(sopDims.publicationStatus)}
                          tone={fiveDimensionTone(sopDims.publicationStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[#667085]">Kerahasiaan</p>
                        <StatusText label={sopConf.label} tone={sopConf.tone} />
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-800">
                  Alur Persetujuan (Separation of Duties aktif)
                </p>
                <input
                  type="text"
                  value={sopActionComment}
                  onChange={(e) => setSopActionComment(e.target.value)}
                  placeholder="Catatan tinjauan / persetujuan..."
                  className="block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <div className="flex flex-wrap gap-1.5">
                  {can('documents.upload') && (
                    <button
                      type="button"
                      onClick={() => void handleSopAction('submit')}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium"
                    >
                      Ajukan
                    </button>
                  )}
                  {can('documents.update') && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSopAction('review')}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium"
                      >
                        Mulai Tinjauan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSopAction('return')}
                        className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-medium text-amber-800"
                      >
                        Kembalikan Revisi
                      </button>
                    </>
                  )}
                  {can('documents.delete') && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSopAction('approve')}
                        className="rounded bg-emerald-700 px-2.5 py-1 font-medium text-white"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSopAction('reject')}
                        className="rounded bg-red-700 px-2.5 py-1 font-medium text-white"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSopAction('publish')}
                        className="rounded-lg bg-[var(--color-brand-primary)] px-2.5 py-1 font-medium text-white transition-colors hover:bg-[var(--color-brand-primary-hover)]"
                      >
                        Terbitkan
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-800">
                  Riwayat Versi SOP ({selectedSop.versions.length})
                </p>
                <div className="mt-2 space-y-2">
                  {selectedSop.versions.map((v) => (
                    <div key={v.versionId} className="rounded border border-slate-200 p-2.5">
                      <p className="font-mono font-semibold text-slate-900">
                        v{v.version} · {v.createdByName}
                      </p>
                      <p className="text-slate-600">{v.changeNote}</p>
                    </div>
                  ))}
                </div>
              </div>

              {can('documents.upload') && (
                <form
                  onSubmit={handleSopRevision}
                  className="space-y-2 rounded-md border border-slate-200 p-3"
                >
                  <p className="font-semibold text-slate-800">Buat Revisi Versi Baru</p>
                  <input
                    required
                    placeholder="Versi baru (mis. 1.1)"
                    value={sopRevVersion}
                    onChange={(e) => setSopRevVersion(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    required
                    placeholder="Catatan revisi"
                    value={sopRevNote}
                    onChange={(e) => setSopRevNote(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Teks prosedur revisi..."
                    value={sopRevText}
                    onChange={(e) => setSopRevText(e.target.value)}
                    className="block w-full rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--color-brand-primary)] px-3 py-1.5 font-medium text-white transition-colors hover:bg-[var(--color-brand-primary-hover)]"
                  >
                    Simpan Revisi
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* UX-01: Mandatory Explicit Confirmation Dialog for Bypass Indexing */}
      <ConfirmDialog
        open={Boolean(bypassTarget)}
        title="Konfirmasi Indeks Darurat (Bypass Keamanan)"
        description={`Tindakan ini akan memicu pemrosesan teks pada ${bypassTarget?.label ?? ''} dengan melewati pemeriksaan karantina otomatis (allowBypass = true). Hanya gunakan bila dokumen telah diverifikasi manual sesuai otoritas Anda.`}
        confirmLabel="Jalankan Indeks Darurat"
        danger
        busy={bypassBusy}
        confirmDisabled={!bypassAcknowledged}
        onCancel={() => {
          setBypassTarget(null);
          setBypassAcknowledged(false);
        }}
        onConfirm={() => {
          if (!bypassTarget || !bypassAcknowledged) return;
          const target = bypassTarget;
          setBypassBusy(true);
          void handleProcess(target.sourceType, target.id, true).finally(() => {
            setBypassBusy(false);
            setBypassTarget(null);
            setBypassAcknowledged(false);
          });
        }}
      >
        <label className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          <input
            type="checkbox"
            checked={bypassAcknowledged}
            onChange={(e) => setBypassAcknowledged(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span>
            Saya memahami tindakan ini melewati pemeriksaan karantina otomatis, dicatat dalam
            jejak audit, dan tidak menggantikan pemindaian malware maupun OS sandbox produksi.
          </span>
        </label>
      </ConfirmDialog>
    </div>
  );
}
