import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  GitBranch,
  History,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  OPS_EXCLUDED_AEP_DOMAINS,
  OPS_MASTER_DOMAINS,
  OPS_MASTER_DOMAIN_LABELS,
  OPS_MASTER_STATUS_LABELS,
  OPS_PASSIVE_INTEGRATION_PORTS,
  OPS_SYNTHETIC_BANNER,
  hasOpsMasterCapability,
  isRestrictedOpsConfidentiality,
  isRoleAllowedForOpsDomainManage,
  type OpsMasterApprovalStatus,
  type OpsMasterDomain,
} from '../../../shared/opsMasterData.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { RoleCode } from '../../../shared/types.ts';

interface PreviewRecord {
  recordId: string;
  versionGroupId: string;
  domain: OpsMasterDomain;
  code: string;
  title: string;
  airportCode: string;
  confidentialityLevel: ConfidentialityLevel;
  approvalStatus: OpsMasterApprovalStatus;
  version: number;
  previousVersionId: string | null;
  restoredFromVersionId: string | null;
  isLatestVersion: boolean;
  sourceNote: string;
  createdByUid: string;
  reviewedByUid: string | null;
  sha256Preview: string;
}

const INITIAL_PREVIEW_RECORDS: PreviewRecord[] = [
  {
    recordId: 'ops_sta_synth_01',
    versionGroupId: 'grp_sta_01',
    domain: 'station',
    code: 'STA-SYNTH-MAIN',
    title: 'Pos Utama [SYNTHETIC]',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'Placeholder pos utama sintetis — bukan peta atau struktur pos resmi CGK.',
    createdByUid: 'u_maker',
    reviewedByUid: 'u_checker',
    sha256Preview: 'd4b9f2c8…(computed on server)',
  },
  {
    recordId: 'ops_sta_synth_02',
    versionGroupId: 'grp_sta_02',
    domain: 'station',
    code: 'STA-SYNTH-CMD',
    title: 'Pos Komando Cadangan [SYNTHETIC L3]',
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    approvalStatus: 'in_review',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'Akses terbatas L3_RESTRICTED untuk uji isolasi kerahasiaan.',
    createdByUid: 'u_maker',
    reviewedByUid: null,
    sha256Preview: '91a0e7b1…(computed on server)',
  },
  {
    recordId: 'ops_veh_synth_01',
    versionGroupId: 'grp_veh_01',
    domain: 'vehicle_type',
    code: 'VHT-FOAM-TENDER',
    title: 'Major Foam Tender (Taksonomi Generik)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'PENDING_VERIFICATION — kapasitas tangki & discharge rate wajib merujuk dokumen resmi.',
    createdByUid: 'u_maker',
    reviewedByUid: 'u_checker',
    sha256Preview: '38c7b1e2…(computed on server)',
  },
  {
    recordId: 'ops_veh_synth_02',
    versionGroupId: 'grp_veh_02',
    domain: 'vehicle_type',
    code: 'VHT-RIV-GEN',
    title: 'Rapid Intervention Vehicle (Generik)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'draft',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'PENDING_INTERNAL_CGK_SOURCE — tanpa spesifikasi armada nyata.',
    createdByUid: 'u_maker',
    reviewedByUid: null,
    sha256Preview: 'f031a8d4…(computed on server)',
  },
  {
    recordId: 'ops_eqp_synth_01',
    versionGroupId: 'grp_eqp_01',
    domain: 'equipment_class',
    code: 'EQC-SCBA-GEN',
    title: 'Self-Contained Breathing Apparatus (SCBA)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'PENDING_INTERNAL_CGK_SOURCE — interval uji mengikuti SOP & manual pabrikan.',
    createdByUid: 'u_maker',
    reviewedByUid: 'u_checker',
    sha256Preview: '61e21d9a…(computed on server)',
  },
  {
    recordId: 'ops_agn_synth_01',
    versionGroupId: 'grp_agn_01',
    domain: 'agent_type',
    code: 'AGN-FOAM-PRINCIPAL',
    title: 'Konsentrat Busa (Principal Agent — Generik)',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'PENDING_VERIFICATION — dilarang mengunci liter/level performa tanpa PR-DJPU 06/2026.',
    createdByUid: 'u_maker',
    reviewedByUid: 'u_checker',
    sha256Preview: 'aa520c18…(computed on server)',
  },
  {
    recordId: 'ops_svc_synth_01',
    versionGroupId: 'grp_svc_01',
    domain: 'serviceability_code',
    code: 'SVC-UOS',
    title: 'Unserviceable / Out of Service',
    airportCode: 'CGK',
    confidentialityLevel: 'L1_PUBLIC',
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'Memicu evaluasi ulang kategori pada Inc. 08; wajib RTS independen.',
    createdByUid: 'u_maker',
    reviewedByUid: 'u_checker',
    sha256Preview: '73b94e0c…(computed on server)',
  },
  {
    recordId: 'ops_cc_synth_01',
    versionGroupId: 'grp_cc_01',
    domain: 'cost_center',
    code: 'CC-OPS-MAINT-01',
    title: 'Pusat Biaya Pemeliharaan Armada [SYNTHETIC]',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    approvalStatus: 'draft',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    sourceNote: 'NON-AKTUAL — bukan kode COA/ERP resmi PT API.',
    createdByUid: 'u_maker',
    reviewedByUid: null,
    sha256Preview: '21f8b67d…(computed on server)',
  },
];

const SIMULATED_ROLES: { role: RoleCode; uid: string }[] = [
  { role: 'department_head', uid: 'u_checker' },
  { role: 'arff_supervisor', uid: 'u_maker' },
  { role: 'operational_officer', uid: 'u_officer' },
  { role: 'planning_budget_officer', uid: 'u_pbo' },
  { role: 'auditor', uid: 'u_auditor' },
];

function statusTextColor(status: OpsMasterApprovalStatus): string {
  if (status === 'approved') return 'text-[#047857]';
  if (status === 'in_review') return 'text-[#B45309]';
  if (status === 'rejected') return 'text-[#B91C1C]';
  if (status === 'archived') return 'text-[#64748B]';
  return 'text-[#164E78]';
}

export function OpsMasterDataPreview() {
  const [activeRole, setActiveRole] = useState<RoleCode>('department_head');
  const [airportScope, setAirportScope] = useState<'CGK' | 'SUB'>('CGK');
  const [activeDomain, setActiveDomain] = useState<OpsMasterDomain | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<OpsMasterApprovalStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState<PreviewRecord[]>(INITIAL_PREVIEW_RECORDS);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);

  const actor = useMemo(() => {
    const found = SIMULATED_ROLES.find((r) => r.role === activeRole) ?? SIMULATED_ROLES[0];
    return {
      uid: found.uid,
      role: found.role,
      permissions: getRolePermissions(found.role),
    };
  }, [activeRole]);

  const canRestricted = hasOpsMasterCapability(actor, 'ops.master.restricted_read');
  const canApprove = hasOpsMasterCapability(actor, 'ops.master.approve');
  const canRevise = hasOpsMasterCapability(actor, 'ops.master.revise');
  const canRollback = hasOpsMasterCapability(actor, 'ops.master.rollback');

  const visibleRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => r.isLatestVersion)
      .filter((r) => r.airportCode === airportScope)
      .filter((r) => (!isRestrictedOpsConfidentiality(r.confidentialityLevel) ? true : canRestricted))
      .filter((r) => (activeDomain === 'all' ? true : r.domain === activeDomain))
      .filter((r) => (statusFilter === 'all' ? true : r.approvalStatus === statusFilter))
      .filter((r) =>
        !q
          ? true
          : `${r.code} ${r.title} ${r.sourceNote}`.toLowerCase().includes(q)
      );
  }, [records, airportScope, canRestricted, activeDomain, statusFilter, search]);

  const historyForSelected = useMemo(() => {
    if (!selectedGroupId) return [];
    return records
      .filter((r) => r.versionGroupId === selectedGroupId)
      .filter((r) => r.airportCode === airportScope)
      .filter((r) => (!isRestrictedOpsConfidentiality(r.confidentialityLevel) ? true : canRestricted))
      .sort((a, b) => a.version - b.version);
  }, [records, selectedGroupId, airportScope, canRestricted]);

  const handleSubmit = (rec: PreviewRecord) => {
    if (!isRoleAllowedForOpsDomainManage(actor.role, rec.domain)) {
      setFeedback({
        tone: 'error',
        text: `Peran ${getRoleName(actor.role)} tidak diizinkan mengajukan domain ${rec.domain}.`,
      });
      return;
    }
    setRecords((prev) =>
      prev.map((item) =>
        item.recordId === rec.recordId ? { ...item, approvalStatus: 'in_review' } : item
      )
    );
    setFeedback({ tone: 'info', text: `${rec.code} v${rec.version} diajukan ke tinjauan independen.` });
  };

  const handleApprove = (rec: PreviewRecord) => {
    if (!canApprove) {
      setFeedback({ tone: 'error', text: 'Peran aktif tidak memiliki izin persetujuan.' });
      return;
    }
    if (rec.createdByUid === actor.uid) {
      setFeedback({
        tone: 'error',
        text: 'Ditolak (SoD): pembuat tidak boleh menyetujui catatannya sendiri.',
      });
      return;
    }
    setRecords((prev) =>
      prev.map((item) =>
        item.recordId === rec.recordId
          ? { ...item, approvalStatus: 'approved', reviewedByUid: actor.uid }
          : item
      )
    );
    setFeedback({
      tone: 'info',
      text: `${rec.code} v${rec.version} disetujui (immutable) dengan tanda verifikasi.`,
    });
  };

  const handleRevise = (rec: PreviewRecord) => {
    if (!canRevise || !isRoleAllowedForOpsDomainManage(actor.role, rec.domain)) {
      setFeedback({ tone: 'error', text: 'Peran aktif tidak berwenang membuat revisi domain ini.' });
      return;
    }
    const nextVersion =
      Math.max(...records.filter((x) => x.versionGroupId === rec.versionGroupId).map((x) => x.version)) + 1;
    const newRec: PreviewRecord = {
      ...rec,
      recordId: `${rec.recordId}_v${nextVersion}`,
      version: nextVersion,
      previousVersionId: rec.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      approvalStatus: 'draft',
      createdByUid: actor.uid,
      reviewedByUid: null,
      title: `${rec.title.replace(/ \(v\d+ Revisi\)$/, '')} (v${nextVersion} Revisi)`,
      sha256Preview: 'draft-hash…(recomputed on server)',
    };
    setRecords((prev) => [
      ...prev.map((item) =>
        item.versionGroupId === rec.versionGroupId ? { ...item, isLatestVersion: false } : item
      ),
      newRec,
    ]);
    setSelectedGroupId(rec.versionGroupId);
    setFeedback({
      tone: 'info',
      text: `Revisi baru ${newRec.code} v${nextVersion} dibuat; versi yang disetujui tetap immutable.`,
    });
  };

  const handleRollback = (target: PreviewRecord) => {
    if (!canRollback) {
      setFeedback({ tone: 'error', text: 'Hanya Admin/Kepala Departemen yang dapat melakukan rollback.' });
      return;
    }
    const group = records.filter((x) => x.versionGroupId === target.versionGroupId);
    const latest = group.reduce((a, b) => (a.version >= b.version ? a : b));
    const nextVersion = latest.version + 1;
    const restored: PreviewRecord = {
      ...target,
      recordId: `${target.versionGroupId}_v${nextVersion}_rb`,
      version: nextVersion,
      previousVersionId: latest.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      approvalStatus: 'draft',
      createdByUid: actor.uid,
      reviewedByUid: null,
      sha256Preview: 'rollback-hash…(recomputed on server)',
    };
    setRecords((prev) => [
      ...prev.map((item) =>
        item.versionGroupId === target.versionGroupId ? { ...item, isLatestVersion: false } : item
      ),
      restored,
    ]);
    setFeedback({
      tone: 'info',
      text: `Rollback non-destruktif selesai: payload v${target.version} dipulihkan ke draf baru v${nextVersion}.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      {/* Isolated Midnight Navy Header */}
      <header className="bg-[#0B1F3A] text-white border-b border-[#164E78]/50">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-extrabold tracking-[0.06em]">
              ARFF <span className="text-[#00C8C8]">CORE</span> · CR-OPS-001 Inc. 01
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              Operational Master Data — Isolated Preview (LOCAL SYNTHETIC ONLY · USD 0)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-200">
              <span>Peran:</span>
              <select
                value={activeRole}
                onChange={(e) => {
                  setActiveRole(e.target.value as RoleCode);
                  setFeedback(null);
                }}
                className="rounded-md border border-white/20 bg-[#102A43] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#00C8C8]"
              >
                {SIMULATED_ROLES.map((item) => (
                  <option key={item.role} value={item.role}>
                    {getRoleName(item.role)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-slate-200">
              <span>Scope:</span>
              <select
                value={airportScope}
                onChange={(e) => {
                  setAirportScope(e.target.value as 'CGK' | 'SUB');
                  setSelectedGroupId(null);
                }}
                className="rounded-md border border-white/20 bg-[#102A43] px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#00C8C8]"
              >
                <option value="CGK">CGK</option>
                <option value="SUB">SUB (Uji Isolasi)</option>
              </select>
            </label>
          </div>
        </div>
      </header>

      {/* Mandatory Synthetic Disclaimer Strip */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6 lg:px-8 flex items-center gap-2 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="font-medium">{OPS_SYNTHETIC_BANNER}</span>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Domain Operasional
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {OPS_MASTER_DOMAINS.length}
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">Terpisah dari 10 domain CR-AEP-001</p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Rekaman Terlihat
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#0B1F3A] tabular-nums">
              {visibleRecords.length}
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">
              Scope {airportScope} · {canRestricted ? 'L1–L4' : 'L1–L2 saja'}
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Disetujui (Immutable)
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#047857] tabular-nums">
              {visibleRecords.filter((r) => r.approvalStatus === 'approved').length}
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">Wajib revisi v+1 untuk perubahan</p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Integrasi Eksternal
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#164E78] tabular-nums">
              {OPS_PASSIVE_INTEGRATION_PORTS.length}
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">Seluruhnya pasif (NOT INTEGRATED)</p>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm flex items-center gap-2 ${
              feedback.tone === 'error'
                ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                : 'border-[#008B8B]/30 bg-[#E6F8F7] text-[#006B6B]'
            }`}
          >
            {feedback.tone === 'error' ? (
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Filters & Table */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="border-b border-[#E2E8F0] px-4 py-4 sm:px-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#008B8B]" aria-hidden="true" />
              <h1 className="font-display text-base font-bold text-[#0B1F3A]">
                Registri Master Data Operasional (Sintetis)
              </h1>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search
                  className="h-4 w-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode atau nama..."
                  className="w-full sm:w-56 rounded-md border border-[#CBD5E1] pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-[#008B8B]"
                />
              </div>
              <select
                value={activeDomain}
                onChange={(e) => setActiveDomain(e.target.value as OpsMasterDomain | 'all')}
                className="rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#008B8B]"
              >
                <option value="all">Semua Domain (6)</option>
                {OPS_MASTER_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {OPS_MASTER_DOMAIN_LABELS[d]}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as OpsMasterApprovalStatus | 'all')}
                className="rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#008B8B]"
              >
                <option value="all">Semua Status</option>
                {(Object.keys(OPS_MASTER_STATUS_LABELS) as OpsMasterApprovalStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {OPS_MASTER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Domain &amp; Nama</th>
                  <th className="px-4 py-3">Klasifikasi</th>
                  <th className="px-4 py-3">Status &amp; Versi</th>
                  <th className="px-4 py-3">Integritas</th>
                  <th className="px-4 py-3 text-right">Aksi Tata Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {visibleRecords.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#667085]">
                      Tidak ada master data operasional yang terlihat pada scope {airportScope} untuk peran ini.
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => (
                    <tr key={rec.recordId} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                        {rec.code}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#101828]">{rec.title}</p>
                        <p className="text-xs text-[#667085] mt-0.5">
                          {OPS_MASTER_DOMAIN_LABELS[rec.domain]} · {rec.sourceNote}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#475467] whitespace-nowrap">
                        {rec.confidentialityLevel.replace('_', ' ')}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className={`text-xs font-semibold ${statusTextColor(rec.approvalStatus)}`}>
                          {OPS_MASTER_STATUS_LABELS[rec.approvalStatus]}
                        </p>
                        <p className="text-[11px] font-mono text-[#667085]">v{rec.version}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#475467] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#008B8B]" aria-hidden="true" />
                          {rec.sha256Preview}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        {rec.approvalStatus === 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleSubmit(rec)}
                            className="rounded-md border border-[#164E78]/30 bg-white px-2.5 py-1 text-xs font-medium text-[#164E78] hover:bg-[#F0F7FC]"
                          >
                            Ajukan
                          </button>
                        )}
                        {rec.approvalStatus === 'in_review' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(rec)}
                            className="rounded-md bg-[#008B8B] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#006B6B]"
                          >
                            Setujui (SoD)
                          </button>
                        )}
                        {rec.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleRevise(rec)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
                          >
                            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                            Revisi
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedGroupId((cur) =>
                              cur === rec.versionGroupId ? null : rec.versionGroupId
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#475467] hover:bg-[#F8FAFC]"
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          Riwayat
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Version History & Non-Destructive Rollback */}
        {selectedGroupId && (
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-6">
            <h2 className="font-display text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <History className="h-4 w-4 text-[#008B8B]" aria-hidden="true" />
              Riwayat Versi &amp; Rollback Non-Destruktif
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-[#667085] uppercase">
                  <tr>
                    <th className="py-2 pr-3">Versi</th>
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Referensi</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {historyForSelected.map((h) => (
                    <tr key={h.recordId}>
                      <td className="py-2.5 pr-3 font-mono font-semibold">
                        v{h.version} {h.isLatestVersion ? '(Terbaru)' : ''}
                      </td>
                      <td className="py-2.5 pr-3">{h.title}</td>
                      <td className={`py-2.5 pr-3 font-semibold ${statusTextColor(h.approvalStatus)}`}>
                        {OPS_MASTER_STATUS_LABELS[h.approvalStatus]}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#667085]">
                        {h.restoredFromVersionId
                          ? `Rollback ← ${h.restoredFromVersionId}`
                          : h.previousVersionId
                          ? `Revisi ← ${h.previousVersionId}`
                          : 'Awal'}
                      </td>
                      <td className="py-2.5 text-right">
                        {!h.isLatestVersion && (
                          <button
                            type="button"
                            onClick={() => handleRollback(h)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#164E78]/30 px-2 py-1 text-[#164E78] hover:bg-[#F0F7FC]"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Pulihkan ke Draf Baru
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Passive Integration Ports & Anti-Duplication Summary */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-5">
            <h2 className="font-display text-sm font-bold text-[#0B1F3A]">
              Port Integrasi Eksternal (Pasif — Tanpa Koneksi Aktif)
            </h2>
            <ul className="mt-3 divide-y divide-[#E2E8F0] text-xs">
              {OPS_PASSIVE_INTEGRATION_PORTS.map((port) => (
                <li key={port.portName} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <div>
                    <p className="font-semibold text-[#101828]">{port.targetSystem}</p>
                    <p className="text-[#667085]">{port.direction}</p>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#64748B] whitespace-nowrap">
                    {port.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-5">
            <h2 className="font-display text-sm font-bold text-[#0B1F3A]">
              Domain CR-AEP-001 Dikecualikan (Anti-Duplikasi)
            </h2>
            <p className="mt-1 text-xs text-[#667085]">
              10 domain berikut tetap dikelola oleh CR-AEP-001 dan ditolak otomatis oleh service CR-OPS-001:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {OPS_EXCLUDED_AEP_DOMAINS.map((d) => (
                <span
                  key={d}
                  className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] text-[#475467]"
                >
                  {d}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
