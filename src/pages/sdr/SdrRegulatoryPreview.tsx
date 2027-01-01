/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Isolated Mobile-First Responsive Preview — Regulatory Knowledge Architecture.
 *
 * - Designed mobile-first (360–430 px scrollable cards) scaling gracefully to desktop.
 * - Matches attached diagram: 5 Tiers -> Verified Knowledge Base -> 5 Downstream Consumers.
 * - Enforces corporate ARFF CORE visual identity (#0B1F3A, #008B8B, #00C8C8, #E6F8F7).
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero live DB/network calls.
 * - Intentionally NOT mounted on src/App.tsx.
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  SDR_01_ROADMAP_RECONCILIATION,
  SDR_CONSUMER_LABELS,
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  SDR_NORMATIVE_LABELS,
  SDR_REGULATORY_GOVERNANCE_NOTICE,
  SDR_REGULATORY_PORTS,
  SDR_REGULATORY_SYNTHETIC_BANNER,
  SDR_REGULATORY_TIERS,
  SDR_TIER_LABELS,
  hasSdrRegulatoryCapability,
  type SdrDownstreamConsumer,
  type SdrNormativeNature,
  type SdrRegulatoryTier,
} from '../../../shared/sdrRegulatoryArchitecture.ts';

type PreviewView = 'hierarchy' | 'relations' | 'clauses' | 'governance';

interface SampleDoc {
  id: string;
  tier: SdrRegulatoryTier;
  normativeNature: SdrNormativeNature;
  documentNumber: string;
  title: string;
  issuingAuthority: string;
  effectiveDate: string;
  validityStatus: 'ACTIVE' | 'SUPERSEDED' | 'REVOKED' | 'NOT_VERIFIED';
  versionNumber: string;
  confidentialityLevel: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_RESTRICTED';
  internalCgkBlocked: boolean;
  clausePath: string;
  clauseSummary: string;
  airportCode: string;
}

const SAMPLE_DOCS: readonly SampleDoc[] = [
  {
    id: 'sdr_reg_int_annex14',
    tier: 'international_references',
    normativeNature: 'MANDATORY_STANDARD',
    documentNumber: 'ICAO-ANNEX-14-VOL1-SYN',
    title: 'Standar Internasional Aerodromes — ARFF Reference (Placeholder)',
    issuingAuthority: 'ICAO (Synthetic)',
    effectiveDate: '2026-01-01',
    validityStatus: 'ACTIVE',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    clausePath: 'Chapter 9 > Section 9.2 > Para 9.2.1',
    clauseSummary: 'Placeholder klausul standar internasional (bukan isi pasal resmi ICAO).',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_int_doc9137',
    tier: 'international_references',
    normativeNature: 'GUIDANCE_MATERIAL',
    documentNumber: 'ICAO-DOC-9137-P1-SYN',
    title: 'Airport Services Manual — RFF Guidance (Placeholder)',
    issuingAuthority: 'ICAO (Synthetic)',
    effectiveDate: '2026-01-01',
    validityStatus: 'ACTIVE',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    clausePath: 'Chapter 2 > Section 2.1 > Para 2.1.1',
    clauseSummary: 'Guidance material non-hukum untuk referensi belajar & Exercise Intelligence.',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_nat_pr06',
    tier: 'national_regulations',
    normativeNature: 'BINDING_LAW',
    documentNumber: 'PR-DJPU-06-2026-SYN',
    title: 'Regulasi Nasional Teknis PKP-PK (Placeholder — REG-SYNC-01)',
    issuingAuthority: 'DJPU Kemenhub (Synthetic)',
    effectiveDate: '2026-03-01',
    validityStatus: 'ACTIVE',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L1_PUBLIC',
    internalCgkBlocked: false,
    clausePath: 'BAB I > Pasal 1 > Ayat (1)',
    clauseSummary: 'Placeholder hukum nasional mengikat; menunggu verifikasi resmi REG-SYNC-01.',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_nat_legacy',
    tier: 'national_regulations',
    normativeNature: 'BINDING_LAW',
    documentNumber: 'KP-LEGACY-PKPPK-SYN',
    title: 'Ketentuan Lama PKP-PK (Superseded Historical)',
    issuingAuthority: 'DJPU Kemenhub (Synthetic)',
    effectiveDate: '2018-02-01',
    validityStatus: 'SUPERSEDED',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    clausePath: 'BAB I > Pasal 1 > Ayat (1)',
    clauseSummary: 'Historis SUPERSEDED — hanya dipakai pada perbandingan regulasi.',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_cor_01',
    tier: 'corporate_governance',
    normativeNature: 'BINDING_LAW',
    documentNumber: 'COR-GOV-ARFF-SYN-001',
    title: 'Pedoman Tata Kelola Pengetahuan Korporat (Placeholder)',
    issuingAuthority: 'Corporate Governance (Synthetic)',
    effectiveDate: '2026-04-15',
    validityStatus: 'ACTIVE',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    clausePath: 'BAGIAN A > Butir 1 > Sub-butir (a)',
    clauseSummary: 'Placeholder tata kelola korporat untuk traceability kajian DOCX & PPTX.',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_apt_cgk_blocked',
    tier: 'airport_documentation',
    normativeNature: 'MANDATORY_STANDARD',
    documentNumber: 'APT-CGK-AEP-PENDING-SYN',
    title: 'Airport Documentation CGK [BLOCKED — OD-SDR-07]',
    issuingAuthority: 'CGK Local Authority (Placeholder)',
    effectiveDate: '2026-05-01',
    validityStatus: 'NOT_VERIFIED',
    versionNumber: '0.1-SYN',
    confidentialityLevel: 'L3_RESTRICTED',
    internalCgkBlocked: true,
    clausePath: 'BAGIAN LOKAL > Pasal Lokal > Ayat (1)',
    clauseSummary: 'Diblokir penuh dari Feed, RAG, Studio & Exercise hingga kebijakan L1–L4 aktif.',
    airportCode: 'CGK',
  },
  {
    id: 'sdr_reg_tec_01',
    tier: 'technical_references',
    normativeNature: 'TECHNICAL_REFERENCE',
    documentNumber: 'TEC-ARFF-GUIDE-SYN-001',
    title: 'Referensi Teknis Sistem Pemadam & Peralatan (Placeholder)',
    issuingAuthority: 'Technical Committee (Synthetic)',
    effectiveDate: '2026-05-10',
    validityStatus: 'ACTIVE',
    versionNumber: '1.0-SYN',
    confidentialityLevel: 'L2_INTERNAL',
    internalCgkBlocked: false,
    clausePath: 'Bagian 3 > Sub-bagian 3.1 > Poin 1',
    clauseSummary: 'Referensi teknis non-hukum untuk Daily Knowledge Feed & briefing PPTX.',
    airportCode: 'CGK',
  },
];

const SAMPLE_RELATIONS = [
  { id: 'r1', source: 'PR-DJPU-06-2026-SYN', type: 'IMPLEMENTS', target: 'ICAO-ANNEX-14-VOL1-SYN' },
  { id: 'r2', source: 'COR-GOV-ARFF-SYN-001', type: 'REFERENCES', target: 'PR-DJPU-06-2026-SYN' },
  { id: 'r3', source: 'PR-DJPU-06-2026-SYN', type: 'SUPERSEDES', target: 'KP-LEGACY-PKPPK-SYN' },
  { id: 'r4', source: 'TEC-ARFF-GUIDE-SYN-001', type: 'AMENDS', target: 'ICAO-DOC-9137-P1-SYN' },
  { id: 'r5', source: 'TEC-ARFF-GUIDE-SYN-001', type: 'REVOKES', target: 'TEC-BULLETIN-OLD-SYN' },
];

const SIM_ACTORS: { uid: string; label: string; role: RoleCode; scope: string[] }[] = [
  { uid: 'u1', label: 'Department Head (CGK)', role: 'department_head', scope: ['CGK'] },
  { uid: 'u2', label: 'Operational Officer (CGK)', role: 'operational_officer', scope: ['CGK'] },
  { uid: 'u3', label: 'Safety/Risk Officer (CGK)', role: 'safety_risk_officer', scope: ['CGK'] },
  { uid: 'u4', label: 'Auditor (Read-Only · CGK)', role: 'auditor', scope: ['CGK'] },
  { uid: 'u5', label: 'Viewer (SUB Scope Only)', role: 'management_viewer', scope: ['SUB'] },
];

const CONSUMERS: readonly SdrDownstreamConsumer[] = [
  'regulatory_updates',
  'daily_knowledge_feed',
  'ai_knowledge_assistant',
  'document_presentation_studio',
  'exercise_and_risk_intelligence',
];

function validityTone(v: SampleDoc['validityStatus']): string {
  if (v === 'ACTIVE') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (v === 'SUPERSEDED') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (v === 'REVOKED' || v === 'NOT_VERIFIED') return 'bg-red-50 text-red-800 border-red-200';
  return 'bg-slate-50 text-slate-700 border-slate-200';
}

export function SdrRegulatoryPreview() {
  const [view, setView] = useState<PreviewView>('hierarchy');
  const [tierFilter, setTierFilter] = useState<'ALL' | SdrRegulatoryTier>('ALL');
  const [actorUid, setActorUid] = useState<string>('u1');

  const actor = useMemo(
    () => SIM_ACTORS.find((a) => a.uid === actorUid) ?? SIM_ACTORS[0],
    [actorUid]
  );
  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );
  const canRestricted = hasSdrRegulatoryCapability(principal, 'sdr.regulatory.restricted_read');

  const visibleDocs = useMemo(
    () =>
      SAMPLE_DOCS.filter((d) => actor.scope.includes(d.airportCode))
        .filter((d) => (d.confidentialityLevel === 'L3_RESTRICTED' ? canRestricted : true))
        .filter((d) => (tierFilter === 'ALL' ? true : d.tier === tierFilter)),
    [actor.scope, canRestricted, tierFilter]
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Synthetic Safety Banner */}
      <div className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-center text-[11px] font-semibold text-amber-900">
        {SDR_REGULATORY_SYNTHETIC_BANNER}
      </div>

      {/* Corporate Navy Header (Mobile-First) */}
      <header className="bg-[#0B1F3A] text-white">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#00C8C8]">
            ARFF CORE · CR-SDR-001 · SDR-01
          </p>
          <h1 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            Regulatory Knowledge Architecture
          </h1>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
            {SDR_REGULATORY_GOVERNANCE_NOTICE}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label htmlFor="sdr-actor" className="text-[11px] text-slate-300">
              Peran:
            </label>
            <select
              id="sdr-actor"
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
          </div>
        </div>

        {/* Bottom-style scrollable navigation tabs for mobile one-thumb usage */}
        <nav className="border-t border-[#164E78] bg-[#102A43]">
          <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3">
            {(
              [
                ['hierarchy', '5-Tier Regulasi'],
                ['relations', 'Relasi Dokumen'],
                ['clauses', 'Clause Traceability'],
                ['governance', 'Ports & Roadmap'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold transition ${
                  view === key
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
        {view === 'hierarchy' && (
          <>
            {/* Horizontal scroll filter bar (mobile-first) */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setTierFilter('ALL')}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  tierFilter === 'ALL'
                    ? 'border-[#008B8B] bg-[#008B8B] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#475467]'
                }`}
              >
                Semua Tier
              </button>
              {SDR_REGULATORY_TIERS.map((t) => (
                <button
                  key={t.tier}
                  type="button"
                  onClick={() => setTierFilter(t.tier)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    tierFilter === t.tier
                      ? 'border-[#008B8B] bg-[#008B8B] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475467]'
                  }`}
                >
                  {t.shortLabel}
                </button>
              ))}
            </div>

            {visibleDocs.length === 0 ? (
              <div className="arff-card p-5 text-sm text-[#475467]">
                Tidak ada dokumen dalam cakupan bandara{' '}
                <span className="font-mono font-semibold">{actor.scope.join(', ')}</span>.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {visibleDocs.map((doc) => (
                  <article key={doc.id} className="arff-card flex flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="rounded bg-[#E6F8F7] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#006B6B]">
                        {SDR_TIER_LABELS[doc.tier]}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${validityTone(doc.validityStatus)}`}
                      >
                        {doc.validityStatus}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold leading-snug text-[#101828]">
                      {doc.title}
                    </h2>
                    <p className="font-mono text-[11px] font-medium text-[#164E78]">
                      {doc.documentNumber} · v{doc.versionNumber}
                    </p>
                    <p className="text-xs leading-relaxed text-[#475467]">{doc.clauseSummary}</p>
                    <div className="mt-auto flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-2 text-[10px] font-medium text-[#667085]">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5">
                        {SDR_NORMATIVE_LABELS[doc.normativeNature]}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5">
                        {doc.confidentialityLevel}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5">
                        Berlaku: {doc.effectiveDate}
                      </span>
                      {doc.internalCgkBlocked && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 font-bold text-red-800">
                          INTERNAL CGK BLOCKED
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {view === 'relations' && (
          <section className="arff-card p-4">
            <h2 className="text-sm font-bold text-[#101828]">
              Relasi Hierarki Dokumen (Reuses Canonical RelationshipType)
            </h2>
            <p className="mt-0.5 text-xs text-[#667085]">
              Mendukung: IMPLEMENTS, REFERENCES, AMENDS, SUPERSEDES, dan REVOKES (+ invers otomatis).
            </p>
            <div className="mt-3 space-y-2">
              {SAMPLE_RELATIONS.map((rel) => (
                <div
                  key={rel.id}
                  className="flex flex-col gap-1 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-mono font-semibold text-[#0B1F3A]">{rel.source}</span>
                  <span className="w-fit rounded bg-[#008B8B] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                    {rel.type}
                  </span>
                  <span className="font-mono font-medium text-[#164E78]">{rel.target}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {view === 'clauses' && (
          <section className="space-y-3">
            <div className="arff-card p-4">
              <h2 className="text-sm font-bold text-[#101828]">
                Verified Knowledge Base → 5 Konsumen Hilir
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Prioritas Studio: <strong className="font-mono">{SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY.join(' → ')}</strong> (editable PPTX dahulu).
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CONSUMERS.map((c) => (
                  <div key={c} className="rounded-lg border border-[#E2E8F0] bg-[#E6F8F7] px-3 py-2 text-xs font-semibold text-[#006B6B]">
                    {SDR_CONSUMER_LABELS[c]}
                  </div>
                ))}
              </div>
            </div>

            {visibleDocs.map((doc) => (
              <div key={doc.id} className="arff-card p-4 text-xs">
                <p className="font-mono text-[11px] font-semibold text-[#164E78]">
                  {doc.documentNumber} · {doc.clausePath}
                </p>
                <p className="mt-1 text-[#475467]">{doc.clauseSummary}</p>
                <p className="mt-2 font-mono text-[10px] text-[#667085]">
                  {doc.internalCgkBlocked
                    ? 'ELIGIBILITY: BLOCKED (INTERNAL CGK — OD-SDR-07)'
                    : doc.validityStatus === 'ACTIVE'
                      ? 'ELIGIBILITY: Feed ✓ · RAG ✓ · Updates ✓ · Studio ✓ · Exercise/Risk ✓'
                      : 'ELIGIBILITY: Historical Comparison / RAG (disclosed) Only · Feed ✗ · Studio ✗'}
                </p>
              </div>
            ))}
          </section>
        )}

        {view === 'governance' && (
          <section className="space-y-4">
            <div className="arff-card p-4">
              <h2 className="text-sm font-bold text-[#101828]">
                Extensible Passive-First Ports (Zero Scraping / Zero Network)
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SDR_REGULATORY_PORTS.map((port) => (
                  <div key={port.portName} className="rounded-lg border border-[#E2E8F0] p-3 text-xs">
                    <p className="font-mono font-semibold text-[#0B1F3A]">{port.portName}</p>
                    <p className="mt-0.5 text-[#475467]">{port.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-amber-800">
                      {port.mode} · scrapingAllowed: false
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="arff-card overflow-x-auto p-4">
              <h2 className="text-sm font-bold text-[#101828]">
                Rekonsiliasi Roadmap SDR-00–14 ↔ Owner Decision Register
              </h2>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-[#667085]">
                  <tr>
                    <th className="px-2 py-2">Fase</th>
                    <th className="px-2 py-2">Cakupan</th>
                    <th className="px-2 py-2">OD Terkait</th>
                    <th className="px-2 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {SDR_01_ROADMAP_RECONCILIATION.map((row) => (
                    <tr key={row.phase}>
                      <td className="whitespace-nowrap px-2 py-2 font-mono font-semibold text-[#0B1F3A]">
                        {row.phase}
                      </td>
                      <td className="px-2 py-2 text-[#475467]">{row.scopeTitle}</td>
                      <td className="whitespace-nowrap px-2 py-2 font-mono text-[10px] text-[#164E78]">
                        {row.linkedOwnerDecisions.join(', ')}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 font-mono text-[10px]">
                        {row.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
