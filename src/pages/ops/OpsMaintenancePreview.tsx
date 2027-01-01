/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Isolated Responsive Preview — Inspection & Maintenance Management (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated intervals/checklists
 * - Zero duplication of Inc. 03/04 defect registers (read-only federated view)
 * - Return-to-Service (RTS) strictly requires independent SoD approval & zero open blockers
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero static metadata pills
 * - Intentionally NOT mounted on frozen src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  OPS_DEFECT_FEDERATION_NOTE,
  OPS_INSPECTION_OUTCOME_LABELS,
  OPS_INSPECTION_TYPE_LABELS,
  OPS_MAINTENANCE_APPROVAL_LABELS,
  OPS_MAINTENANCE_CATEGORY_DISCLAIMER,
  OPS_MAINTENANCE_EXCLUDED_EXISTING_MODULES,
  OPS_MAINTENANCE_PASSIVE_PORTS,
  OPS_MAINTENANCE_SYNTHETIC_BANNER,
  OPS_RTS_DECISION_LABELS,
  OPS_UNIFIED_STATE_LABELS,
  OPS_WORK_ORDER_STATUS_LABELS,
  hasOpsMaintenanceCapability,
  type OpsRtsVerificationRecord,
  type OpsWorkOrderRecord,
  type UnifiedAssetStatusRow,
  type UnifiedDefectViewItem,
} from '../../../shared/opsMaintenance.ts';

type PreviewTab = 'dashboard' | 'work_orders' | 'defects' | 'rts' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'usr_synth_maker', label: 'Supervisor (Maker · CGK)', role: 'arff_supervisor', airportScope: ['CGK'] },
  { uid: 'usr_synth_checker', label: 'Department Head (Checker · CGK)', role: 'department_head', airportScope: ['CGK'] },
  { uid: 'usr_synth_safety', label: 'Safety/Risk Officer (RTS · CGK)', role: 'safety_risk_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_officer', label: 'Operational Officer (CGK)', role: 'operational_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_auditor', label: 'Auditor (Read-Only · CGK)', role: 'auditor', airportScope: ['CGK'] },
  { uid: 'usr_synth_sub', label: 'Supervisor (SUB Scope Only)', role: 'arff_supervisor', airportScope: ['SUB'] },
];

const INITIAL_ASSETS: UnifiedAssetStatusRow[] = [
  {
    assetKind: 'vehicle',
    assetRecordId: 'veh_synth_01',
    assetLabel: 'SYN-FLT-01',
    stationCode: 'STA-SYNTH-MAIN',
    confidentialityLevel: 'L2_INTERNAL',
    sourceStatus: 'serviceable',
    unifiedState: 'serviceable',
    readyForOperationalDeployment: true,
    openBlockingDefectsCount: 0,
    activeWorkOrdersCount: 0,
    failedFunctionalTestsCount: 0,
    pendingRtsCount: 0,
    rtsApprovedOverride: false,
    totalDowntimeHours: 0,
  },
  {
    assetKind: 'vehicle',
    assetRecordId: 'veh_synth_02',
    assetLabel: 'SYN-FLT-02',
    stationCode: 'STA-SYNTH-MAIN',
    confidentialityLevel: 'L2_INTERNAL',
    sourceStatus: 'unserviceable',
    unifiedState: 'held_pending_rts',
    readyForOperationalDeployment: false,
    openBlockingDefectsCount: 1,
    activeWorkOrdersCount: 1,
    failedFunctionalTestsCount: 0,
    pendingRtsCount: 1,
    rtsApprovedOverride: false,
    totalDowntimeHours: 23,
  },
  {
    assetKind: 'equipment',
    assetRecordId: 'eqp_synth_01',
    assetLabel: 'EQP-SYN-SCBA-01',
    stationCode: 'STA-SYNTH-MAIN',
    confidentialityLevel: 'L2_INTERNAL',
    sourceStatus: 'serviceable',
    unifiedState: 'serviceable',
    readyForOperationalDeployment: true,
    openBlockingDefectsCount: 0,
    activeWorkOrdersCount: 0,
    failedFunctionalTestsCount: 0,
    pendingRtsCount: 0,
    rtsApprovedOverride: false,
    totalDowntimeHours: 0,
  },
  {
    assetKind: 'equipment',
    assetRecordId: 'eqp_synth_03',
    assetLabel: 'EQP-SYN-RSC-01',
    stationCode: 'STA-SYNTH-MAIN',
    confidentialityLevel: 'L2_INTERNAL',
    sourceStatus: 'quarantined',
    unifiedState: 'quarantined_blocked',
    readyForOperationalDeployment: false,
    openBlockingDefectsCount: 1,
    activeWorkOrdersCount: 1,
    failedFunctionalTestsCount: 0,
    pendingRtsCount: 0,
    rtsApprovedOverride: false,
    totalDowntimeHours: 21,
  },
];

const INITIAL_FEDERATED_DEFECTS: UnifiedDefectViewItem[] = [
  {
    sourceModule: 'INC03_FLEET',
    sourceDefectId: 'def_synth_01',
    assetKind: 'vehicle',
    assetRecordId: 'veh_synth_02',
    assetLabel: 'SYN-FLT-02',
    severity: 'critical',
    sourceStatus: 'open',
    quarantineOrCategoryTrigger: true,
    summary: 'Simulasi defek kritis sistem pemompaan [Inc. 03 Kanonis].',
    reportedByUid: 'usr_synth_maker',
    reportedAt: '2026-12-30T06:00:00.000Z',
    linkedWorkOrderIds: ['wo_synth_01'],
  },
  {
    sourceModule: 'INC04_EQUIPMENT',
    sourceDefectId: 'edf_synth_01',
    assetKind: 'equipment',
    assetRecordId: 'eqp_synth_03',
    assetLabel: 'EQP-SYN-RSC-01',
    severity: 'critical',
    sourceStatus: 'open',
    quarantineOrCategoryTrigger: true,
    summary: 'Simulasi kebocoran segel hidraulik alat penyelamatan [Inc. 04 Kanonis].',
    reportedByUid: 'usr_synth_maker',
    reportedAt: '2026-12-30T06:30:00.000Z',
    linkedWorkOrderIds: ['wo_synth_02'],
  },
];

const INITIAL_WORK_ORDERS: OpsWorkOrderRecord[] = [
  {
    workOrderId: 'wo_synth_01',
    workOrderCode: 'WO-SYN-FLT02-01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    maintenanceKind: 'corrective',
    priority: 'critical',
    status: 'pending_rts_verification',
    assetKind: 'vehicle',
    assetRecordId: 'veh_synth_02',
    assetLabel: 'SYN-FLT-02',
    stationCode: 'STA-SYNTH-MAIN',
    sourceDefectModule: 'INC03_FLEET',
    sourceDefectId: 'def_synth_01',
    sourceDefectReporterUid: 'usr_synth_maker',
    scheduleRecordId: null,
    summary: 'Perbaikan korektif pompa (tautan kanonis Inc. 03 def_synth_01).',
    assignedTechnicianPersonnelId: 'per_synth_02',
    externalRefAvis: 'AVIS-WO-SYN-01',
    sparePartsRefWhms: 'WHMS-PRT-SYN-01',
    downtimeLogId: 'dwt_synth_01',
    rtsVerificationId: 'rts_synth_01',
    createdByUid: 'usr_synth_maker',
    createdByName: 'Penyelia Sintetis',
    createdAt: '2026-12-29T08:00:00.000Z',
    completedByUid: 'usr_synth_tech',
    completedByName: 'Teknisi Sintetis',
    completedAt: '2026-12-30T06:00:00.000Z',
    completionNote: 'Perbaikan fisik selesai — menunggu RTS independen.',
    updatedAt: '2026-12-30T07:00:00.000Z',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
  {
    workOrderId: 'wo_synth_02',
    workOrderCode: 'WO-SYN-RSC01-01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    maintenanceKind: 'corrective',
    priority: 'critical',
    status: 'in_progress',
    assetKind: 'equipment',
    assetRecordId: 'eqp_synth_03',
    assetLabel: 'EQP-SYN-RSC-01',
    stationCode: 'STA-SYNTH-MAIN',
    sourceDefectModule: 'INC04_EQUIPMENT',
    sourceDefectId: 'edf_synth_01',
    sourceDefectReporterUid: 'usr_synth_maker',
    scheduleRecordId: null,
    summary: 'Tindak lanjut karantina segel hidraulik (tautan kanonis Inc. 04 edf_synth_01).',
    assignedTechnicianPersonnelId: 'per_synth_03',
    externalRefAvis: null,
    sparePartsRefWhms: 'WHMS-PRT-SYN-02',
    downtimeLogId: 'dwt_synth_02',
    rtsVerificationId: null,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Penyelia Sintetis',
    createdAt: '2026-12-29T10:00:00.000Z',
    completedByUid: null,
    completedByName: null,
    completedAt: null,
    completionNote: '',
    updatedAt: '2026-12-30T07:00:00.000Z',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

const INITIAL_RTS: OpsRtsVerificationRecord[] = [
  {
    rtsId: 'rts_synth_01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    workOrderId: 'wo_synth_01',
    workOrderCode: 'WO-SYN-FLT02-01',
    assetKind: 'vehicle',
    assetRecordId: 'veh_synth_02',
    assetLabel: 'SYN-FLT-02',
    stationCode: 'STA-SYNTH-MAIN',
    requestedByUid: 'usr_synth_tech',
    requestedByName: 'Teknisi Sintetis',
    requestedAt: '2026-12-30T06:00:00.000Z',
    requestNote: 'Menunggu penutupan defek kanonis Inc. 03 dan verifikasi independen.',
    blockedByDefectIds: ['def_synth_01'],
    blockedByFailedTestIds: [],
    decision: 'pending_independent_review',
    restoredTargetStatus: null,
    verifiedByUid: null,
    verifiedByName: null,
    verifiedAt: null,
    verificationComment: '',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

export function OpsMaintenancePreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [defects] = useState<UnifiedDefectViewItem[]>(INITIAL_FEDERATED_DEFECTS);
  const [workOrders, setWorkOrders] = useState<OpsWorkOrderRecord[]>(INITIAL_WORK_ORDERS);
  const [rtsList, setRtsList] = useState<OpsRtsVerificationRecord[]>(INITIAL_RTS);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const inScopeCgk = actor.airportScope.includes('CGK');
  const canRtsApprove = hasOpsMaintenanceCapability(principal, 'ops.maintenance.rts_approve');
  const canManageWo = hasOpsMaintenanceCapability(principal, 'ops.maintenance.work_order_manage');

  const visibleAssets = inScopeCgk ? INITIAL_ASSETS : [];
  const visibleDefects = inScopeCgk ? defects : [];
  const visibleWos = inScopeCgk ? workOrders : [];
  const visibleRts = inScopeCgk ? rtsList : [];

  function handleSubmitRts(wo: OpsWorkOrderRecord) {
    if (!canManageWo) {
      setFeedback({ kind: 'error', text: 'Izin ops.maintenance.work_order_manage diperlukan.' });
      return;
    }
    const rtsId = `rts_synth_${Date.now()}`;
    const blockers = visibleDefects
      .filter((d) => d.assetRecordId === wo.assetRecordId && d.sourceStatus !== 'resolved')
      .map((d) => d.sourceDefectId);
    const rts: OpsRtsVerificationRecord = {
      rtsId,
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      workOrderId: wo.workOrderId,
      workOrderCode: wo.workOrderCode,
      assetKind: wo.assetKind,
      assetRecordId: wo.assetRecordId,
      assetLabel: wo.assetLabel,
      stationCode: wo.stationCode,
      requestedByUid: actor.uid,
      requestedByName: actor.label,
      requestedAt: new Date().toISOString(),
      requestNote: 'Pengajuan RTS simulasi — aset tetap ditahan hingga verifikasi independen.',
      blockedByDefectIds: blockers,
      blockedByFailedTestIds: [],
      decision: 'pending_independent_review',
      restoredTargetStatus: null,
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    setWorkOrders((prev) =>
      prev.map((w) =>
        w.workOrderId === wo.workOrderId
          ? { ...w, status: 'pending_rts_verification', rtsVerificationId: rtsId, completedByUid: actor.uid }
          : w
      )
    );
    setRtsList((prev) => [rts, ...prev]);
    setFeedback({
      kind: 'ok',
      text: `${wo.workOrderCode} diajukan ke antrian RTS. Status aset tetap ditahan (belum SERVICEABLE).`,
    });
  }

  function handleDecideRts(r: OpsRtsVerificationRecord, decision: 'approved_rts' | 'rejected_keep_oos') {
    if (!canRtsApprove) {
      setFeedback({ kind: 'error', text: 'Izin ops.maintenance.rts_approve diperlukan.' });
      return;
    }
    const wo = workOrders.find((w) => w.workOrderId === r.workOrderId);
    if (
      r.requestedByUid === actor.uid ||
      wo?.createdByUid === actor.uid ||
      wo?.completedByUid === actor.uid ||
      (wo?.sourceDefectReporterUid && wo.sourceDefectReporterUid === actor.uid)
    ) {
      setFeedback({
        kind: 'error',
        text: 'Pemisahan tugas aktif: pembuat WO, pelaksana, pengaju RTS, atau pelapor defek dilarang menyetujui RTS sendiri.',
      });
      return;
    }
    if (decision === 'approved_rts' && r.blockedByDefectIds.length > 0) {
      setFeedback({
        kind: 'error',
        text: `RTS ditolak: masih ada defek kanonis terbuka (${r.blockedByDefectIds.join(', ')}) di Inc. 03/04.`,
      });
      return;
    }
    setRtsList((prev) =>
      prev.map((x) =>
        x.rtsId === r.rtsId
          ? { ...x, decision, verifiedByUid: actor.uid, verifiedByName: actor.label }
          : x
      )
    );
    setWorkOrders((prev) =>
      prev.map((w) =>
        w.workOrderId === r.workOrderId
          ? { ...w, status: decision === 'approved_rts' ? 'closed_rts_approved' : 'in_progress' }
          : w
      )
    );
    setFeedback({
      kind: 'ok',
      text:
        decision === 'approved_rts'
          ? `RTS ${r.assetLabel} disetujui independen.`
          : `RTS ${r.assetLabel} ditolak — aset tetap dalam pemeliharaan (OOS).`,
    });
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]">
      <header className="bg-[#0B1F3A] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ARFF CORE
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80">
            {(
              [
                ['dashboard', 'Dashboard'],
                ['work_orders', 'Work Order'],
                ['defects', 'Defek Terfederasi'],
                ['rts', 'Verifikasi RTS'],
                ['governance', 'Tata Kelola'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === tab ? 'text-white underline underline-offset-8' : 'hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setActiveTab('rts')}
            className="px-4 py-2 text-xs font-semibold bg-[#008B8B] hover:bg-[#007373] text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Antrian RTS
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">{OPS_MAINTENANCE_SYNTHETIC_BANNER}</p>
          <p className="text-amber-800">{OPS_MAINTENANCE_CATEGORY_DISCLAIMER}</p>
        </div>

        <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Inspection &amp; Maintenance Management
            </h1>
            <p className="text-xs text-slate-600">
              CR-OPS-001 Increment 05 · Zero-Duplication Inc. 03–04 · Independent RTS Gate
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <span className="font-medium whitespace-nowrap">Simulasi Peran:</span>
            <select
              value={actorUid}
              onChange={(e) => {
                setActorUid(e.target.value);
                setFeedback(null);
              }}
              className="bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-[#101828]"
            >
              {SIMULATED_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 text-xs rounded-md border flex items-center justify-between gap-4 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Aset Siap Operasi</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleAssets.filter((a) => a.readyForOperationalDeployment).length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  dari {visibleAssets.length} aset terpantau
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Ditahan Menunggu RTS</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-800">
                  {visibleAssets.filter((a) => a.unifiedState === 'held_pending_rts').length}
                </p>
                <p className="mt-1 text-xs text-slate-500">Wajib verifikasi independen</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Defek Terfederasi (0 Duplikasi)</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleDefects.filter((d) => d.sourceStatus !== 'resolved').length}
                </p>
                <p className="mt-1 text-xs text-slate-500">Read-only dari Inc. 03 &amp; Inc. 04</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Downtime Tercatat</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleAssets.reduce((acc, a) => acc + a.totalDowntimeHours, 0)} jam
                </p>
                <p className="mt-1 text-xs text-slate-500">Data simulasi sintetis</p>
              </div>
            </div>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Status Aset Terpadu (Satu Sumber Rekonsiliasi Inc. 03–05)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{OPS_DEFECT_FEDERATION_NOTE}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Aset</th>
                      <th className="px-4 py-3 font-semibold">Status Asal (Inc. 03/04)</th>
                      <th className="px-4 py-3 font-semibold">Status Terpadu</th>
                      <th className="px-4 py-3 font-semibold text-right">Defek Aktif</th>
                      <th className="px-4 py-3 font-semibold text-right">Downtime (Jam)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleAssets.map((a) => (
                      <tr key={a.assetRecordId}>
                        <td className="px-4 py-3 font-mono font-semibold text-[#0B1F3A]">
                          {a.assetLabel}
                        </td>
                        <td className="px-4 py-3 font-mono">{a.sourceStatus}</td>
                        <td className="px-4 py-3 font-semibold">
                          <span className={a.readyForOperationalDeployment ? 'text-emerald-800' : 'text-red-700'}>
                            {OPS_UNIFIED_STATE_LABELS[a.unifiedState]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {a.openBlockingDefectsCount}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {a.totalDowntimeHours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'work_orders' && (
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Work Order Pemeliharaan (Interval Resmi: NULL · {OPS_MAINTENANCE_APPROVAL_LABELS.approved})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {OPS_INSPECTION_TYPE_LABELS.daily} · {OPS_INSPECTION_OUTCOME_LABELS.fail_blocks_service}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kode WO</th>
                    <th className="px-4 py-3 font-semibold">Aset</th>
                    <th className="px-4 py-3 font-semibold">Tautan Defek Kanonis</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleWos.map((w) => (
                    <tr key={w.workOrderId}>
                      <td className="px-4 py-3 font-mono font-semibold">{w.workOrderCode}</td>
                      <td className="px-4 py-3 font-mono">{w.assetLabel}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {w.sourceDefectModule ? `${w.sourceDefectModule}:${w.sourceDefectId}` : '—'}
                      </td>
                      <td className="px-4 py-3">{OPS_WORK_ORDER_STATUS_LABELS[w.status]}</td>
                      <td className="px-4 py-3">
                        {w.status === 'in_progress' && canManageWo && (
                          <button
                            type="button"
                            onClick={() => handleSubmitRts(w)}
                            className="px-2.5 py-1 bg-[#0B1F3A] text-white rounded text-xs cursor-pointer"
                          >
                            Ajukan RTS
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

        {activeTab === 'defects' && (
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Register Defek Terfederasi (Read-Only dari Inc. 03 &amp; Inc. 04)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{OPS_DEFECT_FEDERATION_NOTE}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Sumber Kanonis</th>
                    <th className="px-4 py-3 font-semibold">ID Defek</th>
                    <th className="px-4 py-3 font-semibold">Aset</th>
                    <th className="px-4 py-3 font-semibold">Ringkasan</th>
                    <th className="px-4 py-3 font-semibold">WO Tertaut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleDefects.map((d) => (
                    <tr key={`${d.sourceModule}-${d.sourceDefectId}`}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#008B8B]">
                        {d.sourceModule}
                      </td>
                      <td className="px-4 py-3 font-mono">{d.sourceDefectId}</td>
                      <td className="px-4 py-3 font-mono">{d.assetLabel}</td>
                      <td className="px-4 py-3">{d.summary}</td>
                      <td className="px-4 py-3 font-mono">
                        {d.linkedWorkOrderIds.join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'rts' && (
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Persetujuan Return-to-Service Independen (SoD)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">WO / Aset</th>
                    <th className="px-4 py-3 font-semibold">Penghalang Terbuka</th>
                    <th className="px-4 py-3 font-semibold">Keputusan</th>
                    <th className="px-4 py-3 font-semibold">Aksi Independen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleRts.map((r) => (
                    <tr key={r.rtsId}>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold">{r.workOrderCode}</p>
                        <p className="text-slate-500 font-mono">{r.assetLabel}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-red-700">
                        {r.blockedByDefectIds.length > 0
                          ? r.blockedByDefectIds.join(', ')
                          : 'Tidak ada'}
                      </td>
                      <td className="px-4 py-3">{OPS_RTS_DECISION_LABELS[r.decision]}</td>
                      <td className="px-4 py-3">
                        {r.decision === 'pending_independent_review' && canRtsApprove && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDecideRts(r, 'approved_rts')}
                              className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                            >
                              Setujui RTS
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecideRts(r, 'rejected_keep_oos')}
                              className="px-2.5 py-1 bg-[#0B1F3A] text-white rounded text-xs cursor-pointer"
                            >
                              Tolak (Tetap OOS)
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Port Eksternal &amp; Batas Federasi (Pasif)
              </h2>
              <ul className="divide-y divide-slate-200 text-xs">
                {OPS_MAINTENANCE_PASSIVE_PORTS.map((p) => (
                  <li key={p.portName} className="py-2">
                    <p className="font-mono font-semibold">{p.portName}</p>
                    <p className="text-slate-600">
                      {p.targetSystem} · {p.status}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Modul Existing yang Tidak Diduplikasi
              </h2>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {OPS_MAINTENANCE_EXCLUDED_EXISTING_MODULES.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
