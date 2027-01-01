import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileCheck,
  FileText,
  FileX,
  Files,
  GitCompare,
  History,
  Lock,
  MessageSquare,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { DashboardSummary } from '../../shared/types.ts';
import type {
  KnowledgeDashboardStats,
  ProcessingJob,
  RegulatoryDocument,
  SopDocument,
} from '../../shared/knowledgeTypes.ts';
import {
  processingStatusLabel,
  regulatoryCategoryLabel,
  regulatoryStatusLabel,
} from '../../shared/knowledgeTypes.ts';
import { api, ApiClientError } from '../api/client.ts';
import { knowledgeApi } from '../api/knowledgeClient.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { formatDateTime } from '../utils/format.ts';
import type { KnowledgeTabKey } from './KnowledgePlatformPage.tsx';
import {
  DocumentCategoryBarChart,
  DocumentStatusDonutChart,
} from '../components/DashboardCharts.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { KpiGridSkeleton, TableSkeleton } from '../components/LoadingSkeleton.tsx';
import {
  auditResultLabel,
  auditResultTone,
  StatusText,
} from '../components/StatusText.tsx';

type Stage2Status = 'unauthorized' | 'unavailable' | 'loading' | 'error' | 'ready';

type NavOptions = { knowledgeTab?: KnowledgeTabKey; searchQuery?: string };

const HERO_IMAGE_SRC = '/src/assets/images/arff_core_hero_landscape_1798102197335.jpg';
const HERO_IMAGE_WEBP_SRC = '/src/assets/images/arff_core_hero_landscape_1798102197335.webp';

function formatWibDate(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function getWibClockSnapshot(date: Date): {
  greeting: string;
  dateLabel: string;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 0;

  let greeting = 'Selamat Malam';
  if (hour >= 4 && hour <= 10) {
    greeting = 'Selamat Pagi';
  } else if (hour >= 11 && hour <= 14) {
    greeting = 'Selamat Siang';
  } else if (hour >= 15 && hour <= 17) {
    greeting = 'Selamat Sore';
  }

  return {
    greeting,
    dateLabel: formatWibDate(date),
  };
}

function formatWibShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatWibTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function docStatusTone(status: string): 'positive' | 'warning' | 'danger' | 'neutral' {
  if (status === 'PUBLISHED' || status === 'APPROVED') return 'positive';
  if (status === 'SUBMITTED' || status === 'UNDER_REVIEW' || status === 'SUPERSEDED') return 'warning';
  if (status === 'REVOKED' || status === 'REJECTED') return 'danger';
  return 'neutral';
}

interface KpiCardSpec {
  key: string;
  label: string;
  value: number | null;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  iconBg: string;
}

function KpiCard({
  spec,
  stage2Status,
}: {
  spec: KpiCardSpec;
  stage2Status: Stage2Status;
}) {
  const Icon = spec.icon;
  const isReady = stage2Status === 'ready' && spec.value !== null;

  let helperText = spec.subtitle ?? '';
  if (stage2Status === 'unauthorized') {
    helperText = 'Memerlukan izin documents.read';
  } else if (stage2Status === 'unavailable') {
    helperText = 'Sesi layanan belum aktif';
  } else if (stage2Status === 'error') {
    helperText = 'Gagal memuat data';
  } else if (!helperText) {
    helperText = 'Data aktual sistem';
  }

  return (
    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-[#CBD5E1]">
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: spec.iconBg, color: spec.iconColor }}
          aria-hidden="true"
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
        {stage2Status === 'unauthorized' && (
          <Lock className="mt-1 h-3.5 w-3.5 shrink-0 text-[#667085]" aria-hidden="true" />
        )}
      </div>
      <p className="mt-3 text-xs font-medium text-[#475467]">{spec.label}</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight text-[#101828] tabular-nums">
        {isReady ? spec.value : '—'}
      </p>
      <p className="mt-1 truncate text-[11px] text-[#667085] tabular-nums">{helperText}</p>
    </div>
  );
}

interface FollowUpItem {
  id: string;
  category: string;
  title: string;
  meta: string;
  statusLabel: string;
  tone: 'warning' | 'danger' | 'info' | 'neutral';
  actionLabel: string;
  onClick: () => void;
}

export function DashboardPage({
  onNavigate,
}: {
  onNavigate: (route: string, options?: NavOptions) => void;
}) {
  const { user, sessionMode, backendSessionReady, syncBackendSession, can } = useAuth();
  const canReadDocs = can('documents.read');
  const canReadAudit = can('audit.read');
  const canReadUsers = can('users.read');
  const canReadRoles = can('roles.read');
  const canReadSettings = can('settings.read');

  // Stage 1 overview state
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stage 2 knowledge & regulatory governance state
  const [stage2Status, setStage2Status] = useState<Stage2Status>('unavailable');
  const [stage2Error, setStage2Error] = useState<string | null>(null);
  const [stage2Stats, setStage2Stats] = useState<KnowledgeDashboardStats | null>(null);
  const [regDocs, setRegDocs] = useState<RegulatoryDocument[] | null>(null);
  const [sopDocs, setSopDocs] = useState<SopDocument[] | null>(null);
  const [jobs, setJobs] = useState<ProcessingJob[] | null>(null);
  const [stage2ReloadTick, setStage2ReloadTick] = useState(0);
  const [connectingBackend, setConnectingBackend] = useState(false);

  // Hero & Search panel local UI state
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [isCompactScreen, setIsCompactScreen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsCompactScreen(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const [nowWib, setNowWib] = useState<Date>(() => new Date());

  // Sync real-time WIB greeting and date to the wall-clock minute boundary
  useEffect(() => {
    let intervalId: number | undefined;
    let timeoutId: number | undefined;

    const tick = () => setNowWib(new Date());
    const msUntilNextMinute = 60_000 - (Date.now() % 60_000);

    timeoutId = window.setTimeout(() => {
      tick();
      intervalId = window.setInterval(tick, 60_000);
    }, msUntilNextMinute);

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  const wibSnapshot = useMemo(() => getWibClockSnapshot(nowWib), [nowWib]);

  const loadStage1 = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res =
        sessionMode === 'firebase'
          ? await firebaseData.getDashboard(user)
          : await api.system.dashboard();
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Gagal memuat ringkasan dasbor.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, sessionMode]);

  useEffect(() => {
    void loadStage1();
  }, [loadStage1]);

  // Reset and strictly gate Stage 2 requests by backendSessionReady && can('documents.read')
  useEffect(() => {
    let cancelled = false;

    // Clear all previous session/account Stage 2 data immediately
    setStage2Stats(null);
    setRegDocs(null);
    setSopDocs(null);
    setJobs(null);
    setStage2Error(null);

    if (!user || !canReadDocs) {
      setStage2Status('unauthorized');
      return;
    }

    if (backendSessionReady !== true) {
      setStage2Status('unavailable');
      return;
    }

    setStage2Status('loading');

    void (async () => {
      try {
        const [dashRes, regRes, sopRes, jobRes] = await Promise.all([
          knowledgeApi.dashboard(),
          knowledgeApi.regulatory.list(),
          knowledgeApi.sop.list(),
          knowledgeApi.processing.listJobs(),
        ]);
        if (cancelled) return;
        setStage2Stats(dashRes.stats);
        setRegDocs(regRes.items);
        setSopDocs(sopRes.items);
        setJobs(jobRes.items);
        setStage2Status('ready');
      } catch (err) {
        if (cancelled) return;
        setStage2Error(
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
            ? err.message
            : 'Gagal memuat data Tata Kelola Regulasi & Pengetahuan.'
        );
        setStage2Status('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, sessionMode, backendSessionReady, canReadDocs, stage2ReloadTick]);

  const handleConnectBackend = async () => {
    setConnectingBackend(true);
    try {
      await syncBackendSession();
    } finally {
      setConnectingBackend(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReadDocs) return;
    const trimmed = searchInput.trim();
    onNavigate('/modules/regulatory-knowledge', {
      knowledgeTab: 'search',
      searchQuery: trimmed || undefined,
    });
  };

  const stage2StateMessage = useMemo(() => {
    switch (stage2Status) {
      case 'unauthorized':
        return 'Peran Anda tidak memiliki izin documents.read untuk mengakses data regulasi.';
      case 'unavailable':
        return 'Sesi layanan belum aktif. Hubungkan sesi untuk menampilkan data aktual.';
      case 'loading':
        return 'Memuat data regulasi dan pengetahuan aktual...';
      case 'error':
        return stage2Error ?? 'Gagal memuat data regulasi dan pengetahuan.';
      default:
        return undefined;
    }
  }, [stage2Status, stage2Error]);

  const docGovernanceCards: KpiCardSpec[] = [
    {
      key: 'total-reg',
      label: 'Total Dokumen Terdaftar',
      value: stage2Stats?.totalRegisteredRegulatory ?? null,
      subtitle: 'Seluruh dokumen regulasi CGK',
      icon: Files,
      iconColor: '#006573',
      iconBg: '#E6F4F5',
    },
    {
      key: 'active-reg',
      label: 'Dokumen Aktif',
      value: stage2Stats?.activePublishedRegulatory ?? null,
      subtitle: 'Status terbit & berlaku',
      icon: FileCheck,
      iconColor: '#059669',
      iconBg: '#ECFDF5',
    },
    {
      key: 'pending-reg',
      label: 'Menunggu Validasi',
      value: stage2Stats?.awaitingValidationRegulatory ?? null,
      subtitle: 'Diajukan atau ditinjau',
      icon: Clock,
      iconColor: '#D97706',
      iconBg: '#FFFBEB',
    },
    {
      key: 'superseded-reg',
      label: 'Dokumen Digantikan',
      value: stage2Stats?.supersededRegulatory ?? null,
      subtitle: 'Telah diganti versi baru',
      icon: History,
      iconColor: '#64748B',
      iconBg: '#F1F5F9',
    },
    {
      key: 'revoked-reg',
      label: 'Dokumen Dicabut',
      value: stage2Stats?.revokedRegulatory ?? null,
      subtitle: 'Tidak lagi berlaku',
      icon: FileX,
      iconColor: '#DC2626',
      iconBg: '#FEF2F2',
    },
  ];

  const knowledgeGovernanceCards: KpiCardSpec[] = [
    {
      key: 'sop-review',
      label: 'SOP Dalam Review',
      value: stage2Stats?.sopUnderReview ?? null,
      subtitle: 'Sedang ditinjau tim teknis',
      icon: ClipboardList,
      iconColor: '#006573',
      iconBg: '#E6F4F5',
    },
    {
      key: 'sop-approval',
      label: 'SOP Menunggu Persetujuan',
      value: stage2Stats?.sopAwaitingApproval ?? null,
      subtitle: 'Menanti keputusan otoritas',
      icon: ClipboardCheck,
      iconColor: '#D97706',
      iconBg: '#FFFBEB',
    },
    {
      key: 'processing-jobs',
      label: 'Pemrosesan Dokumen',
      value: stage2Stats?.totalProcessingJobs ?? null,
      subtitle: 'Total antrean & riwayat job',
      icon: RefreshCw,
      iconColor: '#008B8B',
      iconBg: '#E6F8F7',
    },
    {
      key: 'failed-jobs',
      label: 'Gagal Diproses',
      value: stage2Stats?.failedOrQuarantinedJobs ?? null,
      subtitle: 'Gagal atau dikarantina',
      icon: AlertTriangle,
      iconColor: '#DC2626',
      iconBg: '#FEF2F2',
    },
    {
      key: 'published-kb',
      label: 'Publikasi Pengetahuan',
      value: stage2Stats?.publishedChunksCount ?? null,
      subtitle:
        stage2Stats !== null ? `${stage2Stats.sopPublished} SOP terbit` : 'Unit pengetahuan di KB',
      icon: BookOpen,
      iconColor: '#059669',
      iconBg: '#ECFDF5',
    },
  ];

  const latestRegDocs = useMemo(() => {
    if (!regDocs) return [];
    return [...regDocs]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);
  }, [regDocs]);

  const followUpItems = useMemo<FollowUpItem[]>(() => {
    const items: FollowUpItem[] = [];

    if (regDocs) {
      for (const doc of regDocs) {
        if (doc.status === 'SUBMITTED' || doc.status === 'UNDER_REVIEW') {
          items.push({
            id: `reg-${doc.documentId}`,
            category: 'Regulasi',
            title: doc.documentTitle,
            meta: `${doc.documentNumber} · v${doc.currentVersionNumber}`,
            statusLabel: regulatoryStatusLabel(doc.status),
            tone: 'warning',
            actionLabel: 'Tinjau',
            onClick: () =>
              onNavigate('/modules/regulatory-knowledge', { knowledgeTab: 'regulatory' }),
          });
        }
      }
    }

    if (sopDocs) {
      for (const sop of sopDocs) {
        if (sop.status === 'SUBMITTED' || sop.status === 'UNDER_REVIEW') {
          items.push({
            id: `sop-${sop.sopId}`,
            category: 'SOP',
            title: sop.sopTitle,
            meta: `${sop.sopNumber} · v${sop.currentVersion}`,
            statusLabel: regulatoryStatusLabel(sop.status),
            tone: 'warning',
            actionLabel: 'Tinjau',
            onClick: () => onNavigate('/modules/regulatory-knowledge', { knowledgeTab: 'sop' }),
          });
        }
      }
    }

    if (jobs) {
      for (const job of jobs) {
        if (
          job.status === 'QUARANTINED' ||
          job.status === 'PROCESSING_FAILED' ||
          job.status === 'OCR_REQUIRED'
        ) {
          items.push({
            id: `job-${job.jobId}`,
            category: 'Pemrosesan',
            title: job.documentTitle,
            meta: `${job.documentNumber} · v${job.versionNumber}`,
            statusLabel: processingStatusLabel(job.status),
            tone: job.status === 'PROCESSING_FAILED' ? 'danger' : 'warning',
            actionLabel: 'Periksa',
            onClick: () =>
              onNavigate('/modules/regulatory-knowledge', { knowledgeTab: 'processing' }),
          });
        }
      }
    }

    if (data && data.counts.pendingDeletionRequests !== null && data.counts.pendingDeletionRequests > 0) {
      items.push({
        id: 'stage1-deletion-requests',
        category: 'Dokumen Arsip',
        title: `${data.counts.pendingDeletionRequests} permintaan penghapusan dokumen`,
        meta: 'Menunggu keputusan persetujuan penghapusan',
        statusLabel: 'Menunggu',
        tone: 'info',
        actionLabel: 'Buka',
        onClick: () => onNavigate('/documents'),
      });
    }

    return items.slice(0, 8);
  }, [regDocs, sopDocs, jobs, data, onNavigate]);

  const knowledgeQuickShortcuts: {
    key: KnowledgeTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'regulatory', label: 'Regulasi', icon: BookOpen },
    { key: 'sop', label: 'SOP', icon: ClipboardList },
    { key: 'search', label: 'Pencarian Cerdas', icon: Search },
    { key: 'assistant', label: 'Asisten Pengetahuan', icon: MessageSquare },
    { key: 'comparison', label: 'Perbandingan Regulasi', icon: GitCompare },
  ];

  const routeQuickAccess = useMemo(() => {
    const items: {
      key: string;
      label: string;
      description: string;
      icon: React.ComponentType<{ className?: string }>;
      onClick: () => void;
      allowed: boolean;
    }[] = [
      {
        key: 'knowledge',
        label: 'Pustaka Regulasi & Pengetahuan',
        description: 'Regulasi, SOP, pemrosesan, dan perbandingan',
        icon: BookOpen,
        onClick: () => onNavigate('/modules/regulatory-knowledge', { knowledgeTab: 'dashboard' }),
        allowed: canReadDocs,
      },
      {
        key: 'documents',
        label: 'Dokumen Arsip',
        description: 'Repositori arsip & permintaan penghapusan',
        icon: FileText,
        onClick: () => onNavigate('/documents'),
        allowed: canReadDocs,
      },
      {
        key: 'users',
        label: 'Manajemen Pengguna',
        description: 'Daftar akun dan status akses',
        icon: Users,
        onClick: () => onNavigate('/users'),
        allowed: canReadUsers,
      },
      {
        key: 'roles',
        label: 'Peran & Hak Akses',
        description: 'Matriks izin RBAC aktif',
        icon: ShieldCheck,
        onClick: () => onNavigate('/roles'),
        allowed: canReadRoles,
      },
      {
        key: 'audit',
        label: 'Jejak Audit',
        description: 'Riwayat aktivitas permanen (immutable)',
        icon: ScrollText,
        onClick: () => onNavigate('/audit-trail'),
        allowed: canReadAudit,
      },
      {
        key: 'settings',
        label: 'Pengaturan Sistem',
        description: 'Profil platform & informasi konfigurasi',
        icon: Settings,
        onClick: () => onNavigate('/settings'),
        allowed: canReadSettings,
      },
    ];
    return items.filter((item) => item.allowed);
  }, [canReadDocs, canReadUsers, canReadRoles, canReadAudit, canReadSettings, onNavigate]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-[220px] animate-pulse rounded-2xl bg-[var(--color-brand-primary)]/15" />
        <KpiGridSkeleton count={5} />
        <KpiGridSkeleton count={5} />
        <TableSkeleton rows={5} columns={5} />
      </div>
    );
  }

  if (error || !data || !user) {
    return (
      <ErrorBanner
        message={error ?? 'Data dasbor tidak tersedia.'}
        onRetry={() => void loadStage1()}
      />
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* 1. Hero Banner — Landscape ARFF Foam Tender (CSS scrim overlay) */}
      <section
        aria-label="Ringkasan selamat datang ARFF SAGE"
        className="relative flex min-h-[210px] items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[var(--color-brand-primary-deep)] via-[var(--color-brand-primary)] to-[var(--color-brand-primary-hover)] text-white shadow-[0_1px_3px_rgba(0,101,115,0.22)] lg:h-[252px] xl:h-[268px]"
      >
        {!heroImgFailed && (
          <picture>
            <source srcSet={HERO_IMAGE_WEBP_SRC} type="image/webp" />
            <img
              src={HERO_IMAGE_SRC}
              alt="Kendaraan ARFF Foam Tender modern di apron Bandara Internasional Soekarno-Hatta pada golden hour dengan latar menara pengawas dan pesawat komersial"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-[82%_55%] sm:object-[76%_50%] lg:object-[68%_48%] xl:object-[center_46%]"
            />
          </picture>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[var(--color-brand-primary-deep)]/95 via-[var(--color-brand-primary)]/80 to-[var(--color-brand-primary)]/35 sm:via-[var(--color-brand-primary)]/72 sm:to-[var(--color-brand-primary)]/15"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[var(--color-brand-primary-deep)]/65 via-transparent to-transparent sm:hidden"
        />

        <div className="relative z-10 w-full min-w-0 px-5 py-7 sm:px-8 sm:py-8 lg:px-10">
          <div className="min-w-0 max-w-2xl">
            <p className="break-words font-mono text-[11px] font-semibold tracking-[0.1em] text-[var(--color-brand-accent-light)] uppercase sm:tracking-[0.14em]">
              SOEKARNO-HATTA INTERNATIONAL AIRPORT · {data.airport.airportCode} / {data.airport.icao}
            </p>
            <h2 className="mt-2 break-words font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {wibSnapshot.greeting}, {user.displayName}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-200 sm:text-[15px]">
              Pusat Tata Kelola Regulasi dan Pengetahuan ARFF
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 tabular-nums">
              <span>{wibSnapshot.dateLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{user.roleName}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Panel Pencarian Pengetahuan */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828]">
              Apa yang ingin Anda ketahui hari ini?
            </h3>
            <p className="mt-0.5 text-xs text-[#667085]">
              {canReadDocs
                ? 'Arahkan pertanyaan atau kata kunci langsung ke Pencarian Cerdas pustaka regulasi dan SOP terverifikasi.'
                : 'Akses pencarian dan pustaka pengetahuan memerlukan izin documents.read.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              disabled={!canReadDocs}
              placeholder={
                canReadDocs
                  ? isCompactScreen
                    ? 'Cari regulasi, SOP, atau dokumen...'
                    : 'Cari nomor dokumen, judul regulasi, pasal, atau topik SOP...'
                  : 'Izin documents.read diperlukan untuk mencari'
              }
              aria-label="Kata kunci pencarian regulasi dan pengetahuan"
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F5F7FA]/60 py-2.5 pr-4 pl-10 text-sm text-[#101828] placeholder:text-[#667085] transition-colors focus:border-[#008B8B] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={!canReadDocs}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--color-brand-primary)] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Cari Pengetahuan</span>
          </button>
        </form>

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {knowledgeQuickShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                disabled={!canReadDocs}
                onClick={() =>
                  onNavigate('/modules/regulatory-knowledge', { knowledgeTab: item.key })
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#475467] whitespace-nowrap transition-colors hover:border-[#008B8B]/50 hover:bg-[#E6F8F7] hover:text-[#006B6B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Indikator Tata Kelola Dokumen & Pengetahuan (10 KPI Cards) */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#101828]">
              Ringkasan Tata Kelola Regulasi & Pengetahuan
            </h3>
            <p className="mt-0.5 text-xs text-[#667085]">
              Metrik aktual dari layanan Regulasi &amp; Pustaka Pengetahuan
            </p>
          </div>

          {stage2Status === 'unavailable' && sessionMode === 'firebase' && canReadDocs && (
            <button
              type="button"
              onClick={() => void handleConnectBackend()}
              disabled={connectingBackend}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${connectingBackend ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {connectingBackend ? 'Menghubungkan...' : 'Sambungkan Sesi Layanan'}
              </span>
            </button>
          )}
          {stage2Status === 'ready' && (
            <button
              type="button"
              onClick={() => setStage2ReloadTick((t) => t + 1)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#475467] whitespace-nowrap transition-colors hover:border-[#CBD5E1] hover:text-[#101828]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Perbarui Data</span>
            </button>
          )}
        </div>

        {stage2Status === 'error' && (
          <ErrorBanner
            message={stage2Error ?? 'Gagal memuat data Tata Kelola Regulasi & Pengetahuan.'}
            onRetry={() => setStage2ReloadTick((t) => t + 1)}
          />
        )}

        {stage2Status === 'unavailable' && canReadDocs && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
            Sesi layanan regulasi belum tersambung sehingga indikator regulasi, grafik, dan antrean
            tindak lanjut belum dapat ditampilkan. Nilai ditampilkan sebagai{' '}
            <span className="font-mono font-semibold">—</span> (bukan nol).
          </div>
        )}

        {stage2Status === 'loading' ? (
          <div className="space-y-4">
            <KpiGridSkeleton count={5} />
            <KpiGridSkeleton count={5} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {docGovernanceCards.map((spec) => (
                <KpiCard key={spec.key} spec={spec} stage2Status={stage2Status} />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {knowledgeGovernanceCards.map((spec) => (
                <KpiCard key={spec.key} spec={spec} stage2Status={stage2Status} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4. Visualisasi Data (Pure Accessible SVG) */}
      <section className="space-y-2.5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <DocumentStatusDonutChart
            stats={stage2Status === 'ready' ? stage2Stats : null}
            stateLabel={stage2StateMessage}
          />
          <DocumentCategoryBarChart
            documents={stage2Status === 'ready' ? regDocs : null}
            stateLabel={stage2StateMessage}
          />
        </div>
        <p className="text-[11px] text-[#667085]">
          Grafik tren historis (Line Chart) ditangguhkan hingga endpoint agregasi historis
          tersedia pada backend.
        </p>
      </section>

      {/* 5. Monitoring 2 Kolom: Dokumen Terbaru & Memerlukan Tindak Lanjut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="min-w-0 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828]">
                Dokumen Terbaru
              </h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Pembaruan terakhir repositori dokumen regulasi
              </p>
            </div>
            {canReadDocs && (
              <button
                type="button"
                onClick={() =>
                  onNavigate('/modules/regulatory-knowledge', { knowledgeTab: 'regulatory' })
                }
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#006B6B] whitespace-nowrap hover:text-[#008B8B]"
              >
                <span>Semua regulasi</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {stage2Status === 'loading' ? (
            <TableSkeleton rows={5} columns={5} />
          ) : stage2Status !== 'ready' ? (
            <EmptyState
              title="Daftar dokumen belum dapat ditampilkan"
              description={stage2StateMessage ?? 'Data dokumen regulasi belum tersedia.'}
            />
          ) : latestRegDocs.length === 0 ? (
            <EmptyState
              title="Belum ada dokumen regulasi terdaftar"
              description="Daftarkan dokumen regulasi pertama melalui modul Regulasi & Pustaka Pengetahuan."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F5F7FA] text-xs font-medium text-[#475467]">
                  <tr>
                    <th className="px-4 py-3">Nama Dokumen</th>
                    <th className="px-4 py-3">Nomor Dokumen</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Versi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Diperbarui</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/70">
                  {latestRegDocs.map((doc) => (
                    <tr key={doc.documentId} className="transition-colors hover:bg-[#F5F7FA]/70">
                      <td className="max-w-[220px] px-4 py-3">
                        <p className="truncate font-medium text-[#101828]" title={doc.documentTitle}>
                          {doc.documentTitle}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#475467] whitespace-nowrap">
                        {doc.documentNumber}
                      </td>
                      <td className="max-w-[160px] px-4 py-3 text-xs text-[#475467]">
                        <span className="line-clamp-1">
                          {regulatoryCategoryLabel(doc.regulatoryCategory)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#101828] whitespace-nowrap tabular-nums">
                        v{doc.currentVersionNumber}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusText
                          label={regulatoryStatusLabel(doc.status)}
                          tone={docStatusTone(doc.status)}
                        />
                      </td>
                      <td className="px-4 py-3 text-xs text-[#667085] whitespace-nowrap tabular-nums">
                        {formatWibShortDate(doc.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('/modules/regulatory-knowledge', {
                              knowledgeTab: 'regulatory',
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#006B6B] hover:text-[#008B8B]"
                        >
                          <span>Kelola</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="min-w-0 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828]">
                Memerlukan Tindak Lanjut
              </h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Validasi, persetujuan SOP, kendala proses, dan permintaan hapus
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#667085] tabular-nums">
              {stage2Status === 'loading' ? '...' : `${followUpItems.length} item`}
            </span>
          </div>

          {stage2Status === 'loading' ? (
            <TableSkeleton rows={4} columns={2} />
          ) : followUpItems.length === 0 ? (
            <EmptyState
              title="Tidak ada tindak lanjut tertunda"
              description={
                stage2Status === 'ready'
                  ? 'Seluruh dokumen regulasi, SOP, antrean pemrosesan, dan permintaan penghapusan telah tertangani.'
                  : `${stage2StateMessage ?? ''} Tidak ada permintaan penghapusan dokumen tertunda.`
              }
            />
          ) : (
            <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              {followUpItems.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[11px] font-medium text-[#667085]">
                        {item.category}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                      <StatusText label={item.statusLabel} tone={item.tone} />
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-[#101828]" title={item.title}>
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#667085]">
                      {item.meta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-medium text-[var(--color-brand-primary)] whitespace-nowrap transition-colors hover:border-[var(--color-brand-primary)]/40 hover:bg-[var(--color-brand-primary-soft)] hover:text-[var(--color-brand-primary-hover)]"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 6. Aktivitas Terbaru (Vertical Timeline) & Akses Cepat */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="min-w-0 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#101828]">
                Aktivitas Terbaru
              </h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Linimasa jejak audit aktual (immutable)
              </p>
            </div>
            {canReadAudit && (
              <button
                type="button"
                onClick={() => onNavigate('/audit-trail')}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#006B6B] whitespace-nowrap hover:text-[#008B8B]"
              >
                <span>Lihat semua audit</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {!canReadAudit ? (
            <EmptyState
              title="Akses audit dibatasi"
              description="Peran Anda tidak memiliki izin audit.read untuk melihat riwayat aktivitas sistem."
            />
          ) : data.recentAudit.length === 0 ? (
            <EmptyState
              title="Belum ada aktivitas tercatat"
              description="Aktivitas masuk, pengelolaan pengguna, dan dokumen akan tampil di sini."
            />
          ) : (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5">
              <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[56px] before:w-px before:bg-[#E2E8F0] sm:before:left-[62px]">
                {data.recentAudit.map((ev) => {
                  const tone = auditResultTone(ev.result);
                  const dotColor =
                    tone === 'positive'
                      ? 'bg-[#008B8B]'
                      : tone === 'warning'
                      ? 'bg-[#D97706]'
                      : tone === 'danger'
                      ? 'bg-[#DC2626]'
                      : 'bg-[#64748B]';
                  return (
                    <li key={ev.eventId} className="relative flex items-start gap-3 sm:gap-4">
                      <span
                        className="w-11 shrink-0 pt-0.5 text-right font-mono text-xs font-semibold text-[#101828] tabular-nums sm:w-12"
                        title={formatDateTime(ev.timestamp)}
                      >
                        {formatWibTime(ev.timestamp)}
                      </span>
                      <span
                        className={`relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white ${dotColor}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <p className="min-w-0 break-words font-mono text-xs font-semibold text-[#101828]">
                            {ev.action}
                          </p>
                          <StatusText label={auditResultLabel(ev.result)} tone={tone} />
                        </div>
                        <p className="mt-0.5 break-words text-xs text-[#475467]">
                          <span className="break-all sm:break-normal">{ev.actorEmail}</span>
                          <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                          <span>{ev.resourceType}</span>
                          <span className="mx-1 text-[#CBD5E1]">/</span>
                          <span className="break-all font-mono text-[#667085]">
                            {ev.resourceId.slice(0, 20)}
                          </span>
                          <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">·</span>
                          <span className="text-[#667085] tabular-nums">
                            {formatWibShortDate(ev.timestamp)}
                          </span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </section>

        <section className="min-w-0 space-y-6 lg:col-span-5">
          <div>
            <div className="mb-3">
              <h3 className="font-display text-base font-semibold text-[#101828]">Akses Cepat</h3>
              <p className="mt-0.5 text-xs text-[#667085]">
                Modul aktif sesuai hak akses peran Anda
              </p>
            </div>
            <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              {routeQuickAccess.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#F5F7FA]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F8F7] text-[#008B8B]">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[#101828]">
                        {item.label}
                      </span>
                      <span className="block truncate text-xs text-[#667085]">
                        {item.description}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#667085]" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Ringkasan Layanan Sistem */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <h3 className="font-display text-sm font-semibold text-[#101828]">
              Ringkasan Layanan Sistem
            </h3>
            <p className="mt-0.5 text-xs text-[#667085]">
              {data.persistenceMode === 'firebase'
                ? 'Penyimpanan Terintegrasi'
                : 'Penyimpanan Server Lokal'}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-[#E2E8F0] pt-4 sm:gap-x-6">
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#667085]">Pengguna Terdaftar</dt>
                <dd className="mt-0.5 font-display text-xl font-bold text-[#101828] tabular-nums">
                  {data.counts.totalUsers === null ? '—' : data.counts.totalUsers}
                </dd>
                <dd className="text-[11px] text-[#667085] tabular-nums">
                  {data.counts.activeUsers === null
                    ? 'Izin users.read'
                    : `${data.counts.activeUsers} aktif`}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#667085]">Dokumen Arsip</dt>
                <dd className="mt-0.5 font-display text-xl font-bold text-[#101828] tabular-nums">
                  {data.counts.totalDocuments === null ? '—' : data.counts.totalDocuments}
                </dd>
                <dd className="text-[11px] text-[#667085] tabular-nums">
                  {data.counts.pendingDeletionRequests === null
                    ? 'Izin documents.read'
                    : `${data.counts.pendingDeletionRequests} tunggu hapus`}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#667085]">Total Entri Audit</dt>
                <dd className="mt-0.5 font-display text-xl font-bold text-[#101828] tabular-nums">
                  {data.counts.totalAuditEvents === null ? '—' : data.counts.totalAuditEvents}
                </dd>
                <dd className="text-[11px] text-[#667085]">
                  {data.counts.totalAuditEvents === null
                    ? 'Izin audit.read'
                    : 'Permanen (immutable)'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#667085]">Ruang Lingkup</dt>
                <dd className="mt-0.5 break-words font-mono text-xl font-bold text-[#101828]">
                  {user.airportScope.join(', ')}
                </dd>
                <dd className="text-[11px] text-[#667085]">{data.airport.icao}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
