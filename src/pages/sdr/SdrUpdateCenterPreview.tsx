/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Isolated Mobile-First Responsive Preview — Regulatory Update Center.
 *
 * - Designed mobile-first (360–430 px scrollable cards) scaling gracefully to desktop.
 * - Follows attached flow diagram:
 *   Official Regulatory Sources -> Update Register -> Source Verification ->
 *   Version Comparison -> Impact Analysis -> Human Review -> Daily Knowledge Feed (SDR-03)
 *   -> [Baca Ringkasan | Pelajari Regulasi | Tanya AI | Buat Presentasi PPTX].
 * - Corporate ARFF CORE visual identity (#0B1F3A, #102A43, #164E78, #00C8C8, #008B8B, #E6F8F7).
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero live DB/network calls.
 * - Intentionally NOT mounted on src/App.tsx.
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  SDR_02_ROADMAP_ALIGNMENT_NOTE,
  SDR_FEED_USER_ACTION_LABELS,
  SDR_IMPACT_DOMAIN_LABELS,
  SDR_SOURCE_CATEGORY_LABELS,
  SDR_SOURCE_CHECK_LABELS,
  SDR_UPDATE_GOVERNANCE_NOTICE,
  SDR_UPDATE_MONITORING_PORTS,
  SDR_UPDATE_REGULATORY_STATUS_LABELS,
  SDR_UPDATE_SYNTHETIC_BANNER,
  SDR_UPDATE_TRANSITION_DISCLAIMER,
  SDR_UPDATE_WORKFLOW_LABELS,
  SDR_WORKFLOW_STEPS_DIAGRAM,
  computeUpdateHandoverEligibility,
  hasSdrUpdateCapability,
  type SdrDigestPeriod,
  type SdrFeedUserAction,
  type SdrSourceCategory,
  type SdrSourceCheckStatus,
  type SdrUpdateRegulatoryStatus,
  type SdrUpdateWorkflowStatus,
} from '../../../shared/sdrRegulatoryUpdateCenter.ts';

type PreviewTab = 'sources' | 'timeline' | 'compare_impact' | 'notifications' | 'handover';

interface PreviewSource {
  id: string;
  code: string;
  name: string;
  category: SdrSourceCategory;
  portalUrl: string;
  checkStatus: SdrSourceCheckStatus;
  lastCheckedAt: string | null;
  note: string;
  confidentialityLevel: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_RESTRICTED';
  internalCgkBlocked: boolean;
  airportCode: string;
}

interface PreviewUpdate {
  id: string;
  sourceCode: string;
  docNumber: string;
  title: string;
  relation: string;
  relatedDoc: string | null;
  regulatoryStatus: SdrUpdateRegulatoryStatus;
  workflowStatus: SdrUpdateWorkflowStatus;
  publicationDate: string | null;
  effectiveDate: string | null;
  verificationDate: string | null;
  lastCheckedAt: string | null;
  sourceVerified: boolean;
  confidentialityLevel: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_RESTRICTED';
  internalCgkBlocked: boolean;
  airportCode: string;
  summary: string;
  reviewer: string | null;
}

const PREVIEW_SOURCES: readonly PreviewSource[] = [
  {
    id: 'src_icao',
    code: 'ICAO-INT',
    name: 'ICAO Official Publications & Annexes Portal',
    category: 'ICAO',
    portalUrl: 'https://www.icao.int/publications/pages/default.aspx',
    checkStatus: 'NOT_CHECKED',
    lastCheckedAt: null,
    note: 'Belum diperiksa langsung (menunggu verifikasi manual REG-SYNC-01).',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    airportCode: 'CGK',
  },
  {
    id: 'src_jdih',
    code: 'JDIH-KEMENHUB',
    name: 'JDIH Kementerian Perhubungan RI',
    category: 'JDIH_KEMENHUB',
    portalUrl: 'https://jdih.dephub.go.id/',
    checkStatus: 'NOT_CHECKED',
    lastCheckedAt: null,
    note: 'Passive metadata only — tanpa scraping otomatis.',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    airportCode: 'CGK',
  },
  {
    id: 'src_djpu',
    code: 'DJPU-HUBUD',
    name: 'Direktorat Jenderal Perhubungan Udara (DJPU)',
    category: 'DJPU',
    portalUrl: 'https://hubud.dephub.go.id/',
    checkStatus: 'MANUALLY_VERIFIED',
    lastCheckedAt: '2026-12-30T08:00:00.000Z',
    note: 'SIMULASI SINTETIS: contoh status terverifikasi manual (bukan pemeriksaan portal aktual).',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    airportCode: 'CGK',
  },
  {
    id: 'src_tec',
    code: 'TEC-ARFF-REF',
    name: 'ARFF Technical References & Standards Directory',
    category: 'TECHNICAL_REFERENCE',
    portalUrl: 'https://example.invalid/arff-technical-references',
    checkStatus: 'NOT_CHECKED',
    lastCheckedAt: null,
    note: 'Referensi teknis non-hukum; belum diperiksa.',
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    airportCode: 'CGK',
  },
  {
    id: 'src_apt',
    code: 'APT-CGK-BLOCKED',
    name: 'Airport Internal Documentation CGK [BLOCKED]',
    category: 'AIRPORT_BLOCKED',
    portalUrl: 'https://example.invalid/internal-cgk-blocked',
    checkStatus: 'NOT_CHECKED',
    lastCheckedAt: null,
    note: 'Diblokir penuh (OD-SDR-07) hingga kebijakan L1–L4 & Storage Rules aktif.',
    confidentialityLevel: 'L3_RESTRICTED',
    internalCgkBlocked: true,
    airportCode: 'CGK',
  },
];

const PREVIEW_UPDATES: readonly PreviewUpdate[] = [
  {
    id: 'upd_pr06',
    sourceCode: 'DJPU-HUBUD',
    docNumber: 'PR-DJPU-06-2026-SYN',
    title: 'Placeholder Pembaruan Regulasi Nasional PKP-PK',
    relation: 'SUPERSEDES',
    relatedDoc: 'KP-LEGACY-PKPPK-SYN',
    regulatoryStatus: 'ACTIVE',
    workflowStatus: 'APPROVED_FOR_HANDOVER',
    publicationDate: '2026-02-01',
    effectiveDate: '2026-03-01',
    verificationDate: '2026-12-30',
    lastCheckedAt: '2026-12-30T08:00:00.000Z',
    sourceVerified: true,
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    airportCode: 'CGK',
    summary: 'Simulasi alur penuh hingga siap handover ke Daily Knowledge Feed SDR-03 (bukan isi pasal resmi).',
    reviewer: 'Department Head Sintetis (SoD Verified)',
  },
  {
    id: 'upd_icao',
    sourceCode: 'ICAO-INT',
    docNumber: 'ICAO-ANNEX-14-AMD-SYN',
    title: 'Placeholder Usulan Amandemen Standar Internasional',
    relation: 'AMENDS',
    relatedDoc: 'ICAO-ANNEX-14-VOL1-SYN',
    regulatoryStatus: 'PENDING_VERIFICATION',
    workflowStatus: 'REGISTERED',
    publicationDate: null,
    effectiveDate: null,
    verificationDate: null,
    lastCheckedAt: null,
    sourceVerified: false,
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    airportCode: 'CGK',
    summary: 'Menunggu pemeriksaan manual. Seluruh tanggal belum diisi agar tidak mengarang fakta.',
    reviewer: null,
  },
  {
    id: 'upd_legacy',
    sourceCode: 'DJPU-HUBUD',
    docNumber: 'KP-LEGACY-PKPPK-SYN',
    title: 'Placeholder Ketentuan Lama (Superseded Historical)',
    relation: 'SUPERSEDED_BY',
    relatedDoc: 'PR-DJPU-06-2026-SYN',
    regulatoryStatus: 'SUPERSEDED',
    workflowStatus: 'APPROVED_FOR_HANDOVER',
    publicationDate: '2018-01-01',
    effectiveDate: '2018-02-01',
    verificationDate: '2026-12-30',
    lastCheckedAt: '2026-12-30T08:00:00.000Z',
    sourceVerified: true,
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    airportCode: 'CGK',
    summary: 'Hanya tersedia sebagai rujukan historis AI Assistant (isHistorical=true); diblokir dari Feed aktif.',
    reviewer: 'Department Head Sintetis (SoD Verified)',
  },
  {
    id: 'upd_revoked',
    sourceCode: 'TEC-ARFF-REF',
    docNumber: 'TEC-BULLETIN-OLD-SYN',
    title: 'Placeholder Buletin Teknis Lama (Revoked)',
    relation: 'REVOKED_BY',
    relatedDoc: 'TEC-ARFF-GUIDE-SYN-001',
    regulatoryStatus: 'REVOKED',
    workflowStatus: 'APPROVED_FOR_HANDOVER',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    verificationDate: '2026-12-30',
    lastCheckedAt: null,
    sourceVerified: true,
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    airportCode: 'CGK',
    summary: 'Status REVOKED — dilarang menjadi kartu aktif Feed atau materi presentasi PPTX.',
    reviewer: 'Department Head Sintetis (SoD Verified)',
  },
  {
    id: 'upd_apt',
    sourceCode: 'APT-CGK-BLOCKED',
    docNumber: 'APT-CGK-AEP-PENDING-SYN',
    title: 'Placeholder Pembaruan Dokumen Bandara CGK [BLOCKED]',
    relation: 'NEW_ISSUANCE',
    relatedDoc: null,
    regulatoryStatus: 'PENDING_VERIFICATION',
    workflowStatus: 'REGISTERED',
    publicationDate: null,
    effectiveDate: null,
    verificationDate: null,
    lastCheckedAt: null,
    sourceVerified: false,
    confidentialityLevel: 'L3_RESTRICTED',
    internalCgkBlocked: true,
    airportCode: 'CGK',
    summary: 'Diblokir penuh dari notifikasi, Feed SDR-03, AI Assistant, dan Studio (OD-SDR-07).',
    reviewer: null,
  },
];

const SIM_ACTORS: { uid: string; label: string; role: RoleCode; scope: string[] }[] = [
  { uid: 'u1', label: 'Department Head (CGK)', role: 'department_head', scope: ['CGK'] },
  { uid: 'u2', label: 'Operational Officer (CGK)', role: 'operational_officer', scope: ['CGK'] },
  { uid: 'u3', label: 'Safety/Risk Officer (CGK)', role: 'safety_risk_officer', scope: ['CGK'] },
  { uid: 'u4', label: 'Auditor (Read-Only · CGK)', role: 'auditor', scope: ['CGK'] },
  { uid: 'u5', label: 'Viewer (SUB Scope Only)', role: 'management_viewer', scope: ['SUB'] },
];

const FEED_ACTIONS: readonly SdrFeedUserAction[] = [
  'baca_ringkasan',
  'pelajari_regulasi',
  'tanya_ai',
  'buat_presentasi_pptx',
];

const AUDIT_PREVIEW_ENTRIES = [
  {
    time: '2026-12-30T08:00Z',
    actor: 'Department Head Sintetis',
    action: 'sdr.updates.source_manual_check',
    detail: 'DJPU-HUBUD (SIMULASI) — lastCheckedAt dicatat manual.',
  },
  {
    time: '2026-12-30T09:15Z',
    actor: 'Regulatory Curator Sintetis',
    action: 'sdr.updates.version_compared',
    detail: 'KP-LEGACY-PKPPK-SYN → PR-DJPU-06-2026-SYN (+1 / ~1 / =1).',
  },
  {
    time: '2026-12-30T10:00Z',
    actor: 'Department Head Sintetis',
    action: 'sdr.updates.human_review_approved_for_handover',
    detail: 'SoD lulus (maker ≠ checker). Handover siap untuk SDR-03.',
  },
];

function regStatusTone(status: SdrUpdateRegulatoryStatus): string {
  if (status === 'ACTIVE') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'SUPERSEDED') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (status === 'REVOKED') return 'bg-red-50 text-red-800 border-red-200';
  return 'bg-slate-100 text-slate-700 border-slate-300';
}

function checkStatusTone(status: SdrSourceCheckStatus): string {
  if (status === 'MANUALLY_VERIFIED') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'STALE_NEEDS_RECHECK') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-300';
}

export function SdrUpdateCenterPreview() {
  const [tab, setTab] = useState<PreviewTab>('sources');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SdrUpdateRegulatoryStatus>('ALL');
  const [actorUid, setActorUid] = useState<string>('u1');
  const [digestPeriod, setDigestPeriod] = useState<SdrDigestPeriod>('WEEKLY');
  const [readNotifs, setReadNotifs] = useState<string[]>([]);

  const actor = useMemo(
    () => SIM_ACTORS.find((a) => a.uid === actorUid) ?? SIM_ACTORS[0],
    [actorUid]
  );
  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );
  const canRestricted = hasSdrUpdateCapability(principal, 'sdr.updates.restricted_read');
  const canReview = hasSdrUpdateCapability(principal, 'sdr.updates.review');

  const visibleSources = useMemo(
    () =>
      PREVIEW_SOURCES.filter((s) => actor.scope.includes(s.airportCode)).filter((s) =>
        s.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true
      ),
    [actor.scope, canRestricted]
  );

  const visibleUpdates = useMemo(
    () =>
      PREVIEW_UPDATES.filter((u) => actor.scope.includes(u.airportCode))
        .filter((u) => (u.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true))
        .filter((u) => (statusFilter === 'ALL' ? true : u.regulatoryStatus === statusFilter)),
    [actor.scope, canRestricted, statusFilter]
  );

  const handoverCandidates = useMemo(
    () =>
      PREVIEW_UPDATES.filter((u) => actor.scope.includes(u.airportCode))
        .filter((u) => (u.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true))
        .map((u) => ({
          update: u,
          eligibility: computeUpdateHandoverEligibility({
            regulatoryStatus: u.regulatoryStatus,
            workflowStatus: u.workflowStatus,
            sourceVerified: u.sourceVerified,
            verificationDate: u.verificationDate,
            internalCgkBlocked: u.internalCgkBlocked,
          }),
        })),
    [actor.scope, canRestricted]
  );

  const toggleNotifRead = (id: string) => {
    setReadNotifs((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Synthetic Safety Banner */}
      <div className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
        {SDR_UPDATE_SYNTHETIC_BANNER}
      </div>

      {/* Corporate Navy Header (Mobile-First) */}
      <header className="bg-[#0B1F3A] text-white">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#00C8C8]">
            ARFF CORE · CR-SDR-001 · SDR-02
          </p>
          <h1 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            Regulatory Update Center
          </h1>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
            {SDR_UPDATE_GOVERNANCE_NOTICE}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <label htmlFor="sdr2-actor" className="text-slate-300">
              Peran:
            </label>
            <select
              id="sdr2-actor"
              value={actorUid}
              onChange={(e) => setActorUid(e.target.value)}
              className="rounded-md border border-[#164E78] bg-[#102A43] px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#00C8C8] focus:outline-none"
            >
              {SIM_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>
            <span className="rounded bg-[#164E78] px-2 py-1 font-mono text-[10px] text-[#E6F8F7]">
              Reviewer SoD: {canReview ? 'ALLOWED' : 'READ-ONLY'}
            </span>
          </div>
        </div>

        {/* Diagram Workflow Strip */}
        <div className="border-t border-[#164E78] bg-[#0F2744] px-3 py-2">
          <div className="mx-auto flex max-w-5xl items-center gap-1.5 overflow-x-auto text-[10px] font-medium text-slate-200">
            {SDR_WORKFLOW_STEPS_DIAGRAM.map((step, idx) => (
              <div key={step.key} className="flex shrink-0 items-center gap-1.5">
                <span className="rounded border border-[#164E78] bg-[#102A43] px-2 py-0.5 whitespace-nowrap">
                  {step.label}
                </span>
                {idx < SDR_WORKFLOW_STEPS_DIAGRAM.length - 1 && (
                  <span className="text-[#00C8C8]">→</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Scrollable Navigation Tabs */}
        <nav className="border-t border-[#164E78] bg-[#102A43]">
          <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3">
            {(
              [
                ['sources', 'Sumber Resmi'],
                ['timeline', 'Update & Timeline'],
                ['compare_impact', 'Compare & Impact'],
                ['notifications', 'Notifikasi & Digest'],
                ['handover', 'Handover & Audit'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                  tab === key
                    ? 'border-[#00C8C8] text-[#00C8C8]'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-4 sm:py-6">
        {tab === 'sources' && (
          <section className="space-y-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">
                Official Regulatory Source Directory (Passive-First)
              </h2>
              <p className="mt-1 text-xs text-[#475467]">
                Sumber belum diperiksa ditandai tegas sebagai <span className="font-mono font-semibold">NOT_CHECKED</span> dengan <span className="font-mono">lastCheckedAt: null</span>. Zero scraping otomatis.
              </p>
            </div>

            {visibleSources.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-sm text-[#475467]">
                Tidak ada sumber resmi dalam cakupan bandara <span className="font-mono font-semibold">{actor.scope.join(', ')}</span>.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {visibleSources.map((src) => (
                  <article key={src.id} className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="rounded bg-[#E6F8F7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#006B6B]">
                        {SDR_SOURCE_CATEGORY_LABELS[src.category]}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${checkStatusTone(src.checkStatus)}`}>
                        {SDR_SOURCE_CHECK_LABELS[src.checkStatus]}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#101828]">{src.name}</h3>
                    <p className="font-mono text-[11px] text-[#164E78]">{src.code} · {src.confidentialityLevel}</p>
                    <p className="text-xs leading-relaxed text-[#475467]">{src.note}</p>
                    <div className="mt-auto border-t border-[#E2E8F0] pt-2 text-[10px] text-[#667085]">
                      <p className="font-mono">
                        Pemeriksaan terakhir: {src.lastCheckedAt ?? 'BELUM DIPERIKSA (null)'}
                      </p>
                      <p className="mt-0.5 font-mono">
                        Mode: PASSIVE_MANUAL_CURATION · scraping: false
                      </p>
                      {src.internalCgkBlocked && (
                        <p className="mt-1 inline-block rounded bg-red-100 px-1.5 py-0.5 font-bold text-red-800">
                          INTERNAL CGK BLOCKED (OD-SDR-07)
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'timeline' && (
          <section className="space-y-3">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(['ALL', 'ACTIVE', 'PENDING_VERIFICATION', 'SUPERSEDED', 'REVOKED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    statusFilter === st
                      ? 'border-[#008B8B] bg-[#008B8B] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475467]'
                  }`}
                >
                  {st === 'ALL' ? 'Semua Status' : SDR_UPDATE_REGULATORY_STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            {visibleUpdates.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-sm text-[#475467]">
                Tidak ada pembaruan regulasi dalam cakupan/filter ini.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleUpdates.map((u) => (
                  <article key={u.id} className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#164E78]">
                        {u.docNumber} · {u.relation} {u.relatedDoc ? `→ ${u.relatedDoc}` : ''}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${regStatusTone(u.regulatoryStatus)}`}>
                        {u.regulatoryStatus}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[#101828]">{u.title}</h3>
                    <p className="mt-1 text-xs text-[#475467]">{u.summary}</p>

                    {/* 4 explicitly separated dates */}
                    <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2.5 text-[11px] sm:grid-cols-4">
                      <div>
                        <dt className="text-[#667085]">Tanggal Publikasi</dt>
                        <dd className="font-mono font-semibold text-[#0B1F3A]">{u.publicationDate ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">Tanggal Berlaku</dt>
                        <dd className="font-mono font-semibold text-[#0B1F3A]">{u.effectiveDate ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">Tanggal Verifikasi</dt>
                        <dd className="font-mono font-semibold text-[#006B6B]">{u.verificationDate ?? 'BELUM'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#667085]">Pemeriksaan Terakhir</dt>
                        <dd className="font-mono font-semibold text-[#0B1F3A]">{u.lastCheckedAt ? u.lastCheckedAt.slice(0, 10) : 'NOT_CHECKED'}</dd>
                      </div>
                    </dl>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[#667085]">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono">
                        Alur: {SDR_UPDATE_WORKFLOW_LABELS[u.workflowStatus]}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono">{u.confidentialityLevel}</span>
                      {u.reviewer && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                          {u.reviewer}
                        </span>
                      )}
                      {u.internalCgkBlocked && (
                        <span className="rounded bg-red-100 px-2 py-0.5 font-bold text-red-800">
                          INTERNAL CGK BLOCKED
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'compare_impact' && (
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">
                Version Comparison — KP-LEGACY-PKPPK-SYN vs PR-DJPU-06-2026-SYN
              </h2>
              <p className="mt-1 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                {SDR_UPDATE_TRANSITION_DISCLAIMER}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
                {[
                  ['ADDED', 1],
                  ['MODIFIED', 1],
                  ['DELETED', 0],
                  ['RETAINED', 1],
                  ['RELOCATED', 0],
                  ['UNCLEAR', 0],
                ].map(([label, count]) => (
                  <div key={String(label)} className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2">
                    <p className="font-mono text-[10px] text-[#667085]">{label}</p>
                    <p className="mt-0.5 text-base font-bold text-[#0B1F3A]">{count}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#101828]">Regulatory Impact Analysis (Fail-Closed)</h2>
                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                  OVERALL: INDETERMINATE
                </span>
              </div>
              <p className="mt-1 text-xs text-[#475467]">
                Isi pasal resmi belum diverifikasi (REG-SYNC-01). Dampak hukum aktual tidak dikarang.
              </p>
              <div className="mt-3 space-y-2 text-xs">
                {[
                  {
                    domain: 'SOP_PROSEDUR' as const,
                    severity: 'INDETERMINATE',
                    text: 'Menunggu teks resmi terverifikasi untuk menilai penyesuaian SOP.',
                  },
                  {
                    domain: 'KESIAPAN_OPERASIONAL' as const,
                    severity: 'INDETERMINATE',
                    text: 'Status kesiapan aktual CGK tidak diubah oleh data sintetis.',
                  },
                  {
                    domain: 'KNOWLEDGE_FEED_STUDIO' as const,
                    severity: 'LOW',
                    text: 'Struktur metadata siap di-handover sebagai placeholder sintetis SDR-03.',
                  },
                ].map((item) => (
                  <div key={item.domain} className="flex flex-col gap-1 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-semibold text-[#0B1F3A]">{SDR_IMPACT_DOMAIN_LABELS[item.domain]}</p>
                      <p className="text-[#475467]">{item.text}</p>
                    </div>
                    <span className="w-fit rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#164E78]">
                      {item.severity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === 'notifications' && (
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">Latest Regulation Notifications</h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Hanya perubahan yang lolos Human Review dan tidak diblokir (internal CGK dikecualikan).
              </p>
              {actor.scope.includes('CGK') ? (
                <div className="mt-3 rounded-lg border border-[#00C8C8]/40 bg-[#E6F8F7] p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#006B6B]">PR-DJPU-06-2026-SYN · ACTIVE</span>
                    <button
                      type="button"
                      onClick={() => toggleNotifRead('sdrntf_pr06')}
                      className="rounded bg-[#008B8B] px-2.5 py-1 text-[10px] font-semibold text-white"
                    >
                      {readNotifs.includes('sdrntf_pr06') ? 'Sudah Dibaca' : 'Tandai Dibaca'}
                    </button>
                  </div>
                  <p className="mt-1 text-[#0B1F3A]">
                    SIMULASI SINTETIS: Pembaruan telah melalui Human Review (menggantikan KP-LEGACY-PKPPK-SYN). Bukan regulasi aktual.
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#667085]">Tidak ada notifikasi dalam cakupan {actor.scope.join(', ')}.</p>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#101828]">Regulatory Update Digest</h2>
                <div className="flex gap-1">
                  {(['DAILY', 'WEEKLY', 'MONTHLY'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDigestPeriod(p)}
                      className={`rounded px-2.5 py-1 font-mono text-[10px] font-semibold ${
                        digestPeriod === p
                          ? 'bg-[#0B1F3A] text-white'
                          : 'bg-slate-100 text-[#475467]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2.5">
                  <p className="text-[10px] text-[#667085]">Active Verified</p>
                  <p className="text-lg font-bold text-emerald-700">{actor.scope.includes('CGK') ? 1 : 0}</p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2.5">
                  <p className="text-[10px] text-[#667085]">Pending Verification</p>
                  <p className="text-lg font-bold text-[#0B1F3A]">{actor.scope.includes('CGK') ? (canRestricted ? 2 : 1) : 0}</p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2.5">
                  <p className="text-[10px] text-[#667085]">Sumber NOT_CHECKED</p>
                  <p className="text-lg font-bold text-amber-700">{actor.scope.includes('CGK') ? (canRestricted ? 4 : 3) : 0}</p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-2.5">
                  <p className="text-[10px] text-[#667085]">Siap Feed SDR-03</p>
                  <p className="text-lg font-bold text-[#008B8B]">{actor.scope.includes('CGK') ? 1 : 0}</p>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-[#667085]">
                Periode aktif: <span className="font-mono font-semibold">{digestPeriod}</span> · Output tetap berlabel SYNTHETIC.
              </p>
            </div>
          </section>
        )}

        {tab === 'handover' && (
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">
                Verified Handover → Daily Knowledge Feed (SDR-03) & AI Assistant
              </h2>
              <p className="mt-1 text-xs text-[#475467]">
                {SDR_02_ROADMAP_ALIGNMENT_NOTE}
              </p>
              <div className="mt-3 space-y-2.5">
                {handoverCandidates.map(({ update, eligibility }) => (
                  <div key={update.id} className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#0B1F3A]">{update.docNumber}</span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${regStatusTone(update.regulatoryStatus)}`}>
                        {update.regulatoryStatus}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-[#475467]">
                      Feed SDR-03: {eligibility.daily_knowledge_feed_sdr03 ? 'ELIGIBLE ✓' : 'BLOCKED ✗'} · AI Assistant: {eligibility.ai_knowledge_assistant ? (eligibility.isHistoricalOnly ? 'HISTORICAL ONLY ⚠' : 'ELIGIBLE ✓') : 'BLOCKED ✗'}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {FEED_ACTIONS.map((act) => (
                        <span
                          key={act}
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            eligibility.allowedActions[act]
                              ? 'bg-[#008B8B] text-white'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {SDR_FEED_USER_ACTION_LABELS[act]}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">Extensible Passive Ports</h2>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SDR_UPDATE_MONITORING_PORTS.map((port) => (
                  <div key={port.portName} className="rounded-lg border border-[#E2E8F0] p-3 text-xs">
                    <p className="font-mono font-semibold text-[#0B1F3A]">{port.portName}</p>
                    <p className="mt-0.5 text-[#475467]">{port.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-amber-800">
                      {port.mode} · scraping: false
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-[#101828]">Audit Trail Preview (Immutable Event Log)</h2>
              <div className="mt-2 divide-y divide-[#E2E8F0] text-xs">
                {AUDIT_PREVIEW_ENTRIES.map((row) => (
                  <div key={row.time + row.action} className="py-2">
                    <p className="font-mono text-[10px] text-[#164E78]">
                      {row.time} · {row.action}
                    </p>
                    <p className="text-[#475467]">
                      <strong className="text-[#0B1F3A]">{row.actor}:</strong> {row.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
