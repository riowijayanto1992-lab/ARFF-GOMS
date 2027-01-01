/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Isolated Responsive Preview — Vehicle & Fleet Management (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated CGK specs/capacities
 * - Zero RFF / PKP-PK category compliance claims (PENDING_REGULATORY_BASELINE)
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero static metadata pills
 * - Intentionally NOT mounted on frozen src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  OPS_DEFECT_SEVERITY_LABELS,
  OPS_DEFECT_STATUS_LABELS,
  OPS_FLEET_APPROVAL_LABELS,
  OPS_FLEET_CATEGORY_DISCLAIMER,
  OPS_FLEET_EXCLUDED_EXISTING_MODULES,
  OPS_FLEET_PASSIVE_PORTS,
  OPS_FLEET_SCHEMA_VERSION,
  OPS_FLEET_SYNTHETIC_BANNER,
  OPS_USAGE_PURPOSE_LABELS,
  OPS_VEHICLE_STATUS_LABELS,
  hasOpsFleetCapability,
  isRestrictedOpsFleetConfidentiality,
  isVehicleUsableForOperationalRun,
  type OpsDefectSeverity,
  type OpsFleetAuditEnvelope,
  type OpsUsagePurpose,
  type OpsVehicleDefect,
  type OpsVehicleRecord,
  type OpsVehicleUsageLog,
} from '../../../shared/opsFleet.ts';

type PreviewTab = 'dashboard' | 'fleet' | 'usage' | 'defects' | 'governance';

interface SimulatedActor {
  uid: string;
  label: string;
  role: RoleCode;
  airportScope: string[];
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'usr_synth_maker', label: 'Supervisor (Maker · CGK)', role: 'arff_supervisor', airportScope: ['CGK'] },
  { uid: 'usr_synth_checker', label: 'Department Head (Checker · CGK)', role: 'department_head', airportScope: ['CGK'] },
  { uid: 'usr_synth_officer', label: 'Operational Officer (CGK)', role: 'operational_officer', airportScope: ['CGK'] },
  { uid: 'usr_synth_auditor', label: 'Auditor (Read-Only · CGK)', role: 'auditor', airportScope: ['CGK'] },
  { uid: 'usr_synth_sub', label: 'Supervisor (SUB Scope Only)', role: 'arff_supervisor', airportScope: ['SUB'] },
];

const SEED_TS = '2026-12-30T06:00:00.000Z';

function env(
  id: string,
  grp: string,
  level: OpsFleetAuditEnvelope['confidentialityLevel'],
  status: OpsFleetAuditEnvelope['approvalStatus'],
  tag: string
): OpsFleetAuditEnvelope {
  const approved = status === 'approved';
  return {
    recordId: id,
    versionGroupId: grp,
    schemaVersion: OPS_FLEET_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: level,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: 'Simulasi armada sintetis.',
    syntheticBanner: OPS_FLEET_SYNTHETIC_BANNER,
    approvalStatus: status,
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    snapshotSha256: `synth_${tag}_sha256_placeholder`,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Penyelia Sintetis (Maker)',
    submittedByUid: status === 'draft' ? null : 'usr_synth_maker',
    submittedAt: status === 'draft' ? null : SEED_TS,
    reviewedByUid: approved ? 'usr_synth_checker' : null,
    reviewedByName: approved ? 'Kepala Departemen Sintetis (Checker)' : null,
    reviewedAt: approved ? SEED_TS : null,
    reviewComment: approved ? 'Disetujui dalam simulasi lokal.' : '',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  };
}

const INITIAL_VEHICLES: OpsVehicleRecord[] = [
  {
    ...env('veh_synth_01', 'grp_veh_flt_01', 'L2_INTERNAL', 'approved', 'veh01'),
    callSign: 'SYN-FLT-01',
    assetCode: 'AST-SYNTH-001',
    vehicleTypeCode: 'VHT-FOAM-TENDER',
    stationCode: 'STA-SYNTH-MAIN',
    baySlot: 'BAY-SYN-01',
    serviceabilityCode: 'SVC-SERV',
    operationalStatus: 'serviceable',
    assignedPersonnelId: 'per_synth_01',
    assignedEmployeeCode: 'SYN-PER-001',
    odometerKm: 1000,
    engineHours: 120,
    fuelLevelPercent: 85,
    specs: {
      chassisSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      pumpSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      dischargeRateNote: 'PENDING_INTERNAL_CGK_SOURCE',
      specStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    capacities: {
      waterCapacityLiters: null,
      foamCapacityLiters: null,
      dryChemicalCapacityKg: null,
      capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    extAssetRefAvis: null,
    vehicleNote: 'Placeholder armada utama sintetis.',
  },
  {
    ...env('veh_synth_02', 'grp_veh_flt_02', 'L2_INTERNAL', 'approved', 'veh02'),
    callSign: 'SYN-FLT-02',
    assetCode: 'AST-SYNTH-002',
    vehicleTypeCode: 'VHT-FOAM-TENDER',
    stationCode: 'STA-SYNTH-MAIN',
    baySlot: 'BAY-SYN-02',
    serviceabilityCode: 'SVC-UOS',
    operationalStatus: 'unserviceable',
    assignedPersonnelId: 'per_synth_02',
    assignedEmployeeCode: 'SYN-PER-002',
    odometerKm: 2450,
    engineHours: 310,
    fuelLevelPercent: 60,
    specs: {
      chassisSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      pumpSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      dischargeRateNote: 'PENDING_INTERNAL_CGK_SOURCE',
      specStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    capacities: {
      waterCapacityLiters: null,
      foamCapacityLiters: null,
      dryChemicalCapacityKg: null,
      capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    extAssetRefAvis: 'AVIS-REF-SYNTH-02',
    vehicleNote: 'Simulasi unit dengan defek kritis terbuka.',
  },
  {
    ...env('veh_synth_03', 'grp_veh_flt_03', 'L2_INTERNAL', 'draft', 'veh03'),
    callSign: 'SYN-FLT-03',
    assetCode: 'AST-SYNTH-003',
    vehicleTypeCode: 'VHT-RIV-GEN',
    stationCode: 'STA-SYNTH-MAIN',
    baySlot: 'BAY-SYN-03',
    serviceabilityCode: 'SVC-SERV',
    operationalStatus: 'limited',
    assignedPersonnelId: 'per_synth_03',
    assignedEmployeeCode: 'SYN-PER-003',
    odometerKm: 500,
    engineHours: 48,
    fuelLevelPercent: 72,
    specs: {
      chassisSpecNote: 'SYNTHETIC_PLACEHOLDER',
      pumpSpecNote: 'SYNTHETIC_PLACEHOLDER',
      dischargeRateNote: 'PENDING_INTERNAL_CGK_SOURCE',
      specStatus: 'SYNTHETIC_PLACEHOLDER',
    },
    capacities: {
      waterCapacityLiters: null,
      foamCapacityLiters: null,
      dryChemicalCapacityKg: null,
      capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    extAssetRefAvis: null,
    vehicleNote: 'Draf unit intervensi cepat sintetis.',
  },
  {
    ...env('veh_synth_04', 'grp_veh_flt_04', 'L3_RESTRICTED', 'in_review', 'veh04'),
    callSign: 'SYN-FLT-04',
    assetCode: 'AST-SYNTH-004',
    vehicleTypeCode: 'VHT-RIV-GEN',
    stationCode: 'STA-SYNTH-CMD',
    baySlot: 'BAY-CMD-01',
    serviceabilityCode: 'SVC-SERV',
    operationalStatus: 'serviceable',
    assignedPersonnelId: 'per_synth_06',
    assignedEmployeeCode: 'SYN-PER-006',
    odometerKm: 320,
    engineHours: 25,
    fuelLevelPercent: 90,
    specs: {
      chassisSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      pumpSpecNote: 'PENDING_INTERNAL_CGK_SOURCE',
      dischargeRateNote: 'PENDING_INTERNAL_CGK_SOURCE',
      specStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    capacities: {
      waterCapacityLiters: null,
      foamCapacityLiters: null,
      dryChemicalCapacityKg: null,
      capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    extAssetRefAvis: null,
    vehicleNote: 'Akses terbatas L3_RESTRICTED.',
  },
];

const INITIAL_USAGE: OpsVehicleUsageLog[] = [
  {
    usageLogId: 'ulg_synth_01',
    vehicleRecordId: 'veh_synth_01',
    callSign: 'SYN-FLT-01',
    airportCode: 'CGK',
    purpose: 'standby_check',
    odometerStartKm: 990,
    odometerEndKm: 1000,
    engineHoursStart: 118,
    engineHoursEnd: 120,
    fuelAddedLiters: 0,
    fuelLevelAfterPercent: 85,
    operatorPersonnelId: 'per_synth_01',
    recordedByUid: 'usr_synth_maker',
    recordedByName: 'Penyelia Sintetis (Maker)',
    recordedAt: SEED_TS,
    note: 'Uji siaga sintetis awal.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

const INITIAL_DEFECTS: OpsVehicleDefect[] = [
  {
    defectId: 'def_synth_01',
    vehicleRecordId: 'veh_synth_02',
    callSign: 'SYN-FLT-02',
    airportCode: 'CGK',
    severity: 'critical',
    status: 'open',
    summary: 'Simulasi defek kritis sistem pemompaan [SYNTHETIC].',
    triggersCategoryReview: true,
    previousVehicleStatus: 'serviceable',
    resultingVehicleStatus: 'unserviceable',
    reportedByUid: 'usr_synth_maker',
    reportedByName: 'Penyelia Sintetis (Maker)',
    reportedAt: SEED_TS,
    verificationSubmittedByUid: null,
    verifiedByUid: null,
    verifiedByName: null,
    verifiedAt: null,
    verificationComment: '',
    linkedWorkOrderRef: null,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

export function OpsFleetPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [vehicles, setVehicles] = useState<OpsVehicleRecord[]>(INITIAL_VEHICLES);
  const [usageLogs, setUsageLogs] = useState<OpsVehicleUsageLog[]>(INITIAL_USAGE);
  const [defects, setDefects] = useState<OpsVehicleDefect[]>(INITIAL_DEFECTS);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Usage form state
  const [usageVehicleId, setUsageVehicleId] = useState('veh_synth_01');
  const [usagePurpose, setUsagePurpose] = useState<OpsUsagePurpose>('operational_run');
  const [usageOdo, setUsageOdo] = useState('1015');
  const [usageHours, setUsageHours] = useState('122');
  const [usageFuel, setUsageFuel] = useState('82');

  // Defect form state
  const [defectVehicleId, setDefectVehicleId] = useState('veh_synth_01');
  const [defectSeverity, setDefectSeverity] = useState<OpsDefectSeverity>('medium');
  const [defectSummary, setDefectSummary] = useState('');

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const canRestricted = hasOpsFleetCapability(principal, 'ops.fleet.restricted_read');
  const canManage = hasOpsFleetCapability(principal, 'ops.fleet.manage');
  const canApprove = hasOpsFleetCapability(principal, 'ops.fleet.approve');
  const canUsage = hasOpsFleetCapability(principal, 'ops.fleet.usage_log');
  const canReportDefect = hasOpsFleetCapability(principal, 'ops.fleet.defect_report');
  const canVerifyDefect = hasOpsFleetCapability(principal, 'ops.fleet.defect_verify');

  const visibleVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.isLatestVersion &&
          actor.airportScope.includes(v.airportCode) &&
          (!isRestrictedOpsFleetConfidentiality(v.confidentialityLevel) || canRestricted)
      ),
    [vehicles, actor.airportScope, canRestricted]
  );

  const visibleUsage = useMemo(() => {
    const ids = new Set(visibleVehicles.map((v) => v.recordId));
    return usageLogs.filter((u) => ids.has(u.vehicleRecordId));
  }, [usageLogs, visibleVehicles]);

  const visibleDefects = useMemo(() => {
    const ids = new Set(visibleVehicles.map((v) => v.recordId));
    return defects.filter((d) => ids.has(d.vehicleRecordId));
  }, [defects, visibleVehicles]);

  function handleRecordUsage() {
    if (!canUsage) {
      setFeedback({ kind: 'error', text: 'Izin ops.fleet.usage_log diperlukan.' });
      return;
    }
    const veh = visibleVehicles.find((v) => v.recordId === usageVehicleId);
    if (!veh) {
      setFeedback({ kind: 'error', text: 'Armada tidak ditemukan atau terbatasi.' });
      return;
    }
    if (usagePurpose === 'operational_run' && !isVehicleUsableForOperationalRun(veh.operationalStatus)) {
      setFeedback({
        kind: 'error',
        text: `Armada ${veh.callSign} berstatus ${veh.operationalStatus} dan ditolak untuk penggunaan operasional.`,
      });
      return;
    }
    const odo = Number(usageOdo);
    const hrs = Number(usageHours);
    const fuel = Number(usageFuel);
    if (Number.isNaN(odo) || odo < veh.odometerKm || Number.isNaN(hrs) || hrs < veh.engineHours) {
      setFeedback({
        kind: 'error',
        text: 'Pembacaan odometer dan jam mesin tidak boleh turun dari nilai sebelumnya.',
      });
      return;
    }
    if (Number.isNaN(fuel) || fuel < 0 || fuel > 100) {
      setFeedback({ kind: 'error', text: 'Level bahan bakar wajib di antara 0–100%.' });
      return;
    }
    const log: OpsVehicleUsageLog = {
      usageLogId: `ulg_synth_${Date.now()}`,
      vehicleRecordId: veh.recordId,
      callSign: veh.callSign,
      airportCode: veh.airportCode,
      purpose: usagePurpose,
      odometerStartKm: veh.odometerKm,
      odometerEndKm: odo,
      engineHoursStart: veh.engineHours,
      engineHoursEnd: hrs,
      fuelAddedLiters: 0,
      fuelLevelAfterPercent: fuel,
      operatorPersonnelId: veh.assignedPersonnelId,
      recordedByUid: actor.uid,
      recordedByName: actor.label,
      recordedAt: new Date().toISOString(),
      note: 'Dicatat melalui preview armada sintetis.',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    setUsageLogs((prev) => [log, ...prev]);
    setVehicles((prev) =>
      prev.map((v) =>
        v.recordId === veh.recordId
          ? { ...v, odometerKm: odo, engineHours: hrs, fuelLevelPercent: fuel }
          : v
      )
    );
    setFeedback({ kind: 'ok', text: `Log penggunaan ${veh.callSign} berhasil dicatat.` });
  }

  function handleReportDefect() {
    if (!canReportDefect) {
      setFeedback({ kind: 'error', text: 'Izin ops.fleet.defect_report diperlukan.' });
      return;
    }
    const veh = visibleVehicles.find((v) => v.recordId === defectVehicleId);
    if (!veh || defectSummary.trim().length < 5) {
      setFeedback({ kind: 'error', text: 'Pilih armada dan isi ringkasan defek minimal 5 karakter.' });
      return;
    }
    const resultingStatus =
      defectSeverity === 'critical'
        ? 'unserviceable'
        : defectSeverity === 'high' && veh.operationalStatus === 'serviceable'
          ? 'limited'
          : veh.operationalStatus;
    const def: OpsVehicleDefect = {
      defectId: `def_synth_${Date.now()}`,
      vehicleRecordId: veh.recordId,
      callSign: veh.callSign,
      airportCode: veh.airportCode,
      severity: defectSeverity,
      status: 'open',
      summary: defectSummary.trim(),
      triggersCategoryReview: defectSeverity === 'critical',
      previousVehicleStatus: veh.operationalStatus,
      resultingVehicleStatus: resultingStatus,
      reportedByUid: actor.uid,
      reportedByName: actor.label,
      reportedAt: new Date().toISOString(),
      verificationSubmittedByUid: null,
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      linkedWorkOrderRef: null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    setDefects((prev) => [def, ...prev]);
    setVehicles((prev) =>
      prev.map((v) =>
        v.recordId === veh.recordId
          ? {
              ...v,
              operationalStatus: resultingStatus,
              serviceabilityCode: resultingStatus === 'unserviceable' ? 'SVC-UOS' : v.serviceabilityCode,
            }
          : v
      )
    );
    setDefectSummary('');
    setFeedback({
      kind: 'ok',
      text: `Defek ${OPS_DEFECT_SEVERITY_LABELS[defectSeverity]} dicatat untuk ${veh.callSign} (status: ${OPS_VEHICLE_STATUS_LABELS[resultingStatus]}).`,
    });
  }

  function handleSubmitDefectVerify(d: OpsVehicleDefect) {
    if (!canReportDefect) {
      setFeedback({ kind: 'error', text: 'Izin ops.fleet.defect_report diperlukan.' });
      return;
    }
    setDefects((prev) =>
      prev.map((x) =>
        x.defectId === d.defectId
          ? { ...x, status: 'pending_verification', verificationSubmittedByUid: actor.uid }
          : x
      )
    );
    setFeedback({ kind: 'ok', text: `Defek ${d.defectId} diajukan untuk verifikasi independen (SoD).` });
  }

  function handleVerifyDefect(d: OpsVehicleDefect) {
    if (!canVerifyDefect) {
      setFeedback({ kind: 'error', text: 'Peran Anda tidak berwenang memverifikasi penutupan defek.' });
      return;
    }
    if (d.reportedByUid === actor.uid || d.verificationSubmittedByUid === actor.uid) {
      setFeedback({
        kind: 'error',
        text: 'Pemisahan tugas aktif: pelapor/pengaju defek dilarang memverifikasi sendiri.',
      });
      return;
    }
    setDefects((prev) =>
      prev.map((x) =>
        x.defectId === d.defectId
          ? {
              ...x,
              status: 'resolved',
              verifiedByUid: actor.uid,
              verifiedByName: actor.label,
              verifiedAt: new Date().toISOString(),
              verificationComment: 'Diverifikasi independen dalam simulasi lokal.',
            }
          : x
      )
    );
    setVehicles((prev) =>
      prev.map((v) =>
        v.recordId === d.vehicleRecordId
          ? { ...v, operationalStatus: 'serviceable', serviceabilityCode: 'SVC-SERV' }
          : v
      )
    );
    setFeedback({ kind: 'ok', text: `Defek ${d.defectId} selesai diverifikasi dan status unit dipulihkan.` });
  }

  function handleApproveVehicle(v: OpsVehicleRecord) {
    if (!canApprove) {
      setFeedback({ kind: 'error', text: 'Peran Anda tidak berwenang menyetujui armada.' });
      return;
    }
    if (v.createdByUid === actor.uid || v.submittedByUid === actor.uid) {
      setFeedback({ kind: 'error', text: 'Pembuat/pengaju dilarang menyetujui armada sendiri.' });
      return;
    }
    setVehicles((prev) =>
      prev.map((x) =>
        x.recordId === v.recordId
          ? { ...x, approvalStatus: 'approved', reviewedByUid: actor.uid, reviewedByName: actor.label }
          : x
      )
    );
    setFeedback({ kind: 'ok', text: `Armada ${v.callSign} disetujui (immutable).` });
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
                ['fleet', 'Armada'],
                ['usage', 'Penggunaan'],
                ['defects', 'Defek'],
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
            onClick={() => setActiveTab('fleet')}
            className="px-4 py-2 text-xs font-semibold bg-[#008B8B] hover:bg-[#007373] text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register Armada
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">{OPS_FLEET_SYNTHETIC_BANNER}</p>
          <p className="text-amber-800">{OPS_FLEET_CATEGORY_DISCLAIMER}</p>
        </div>

        <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Vehicle &amp; Fleet Management
            </h1>
            <p className="text-xs text-slate-600">
              CR-OPS-001 Increment 03 · Read-Only Inc. 01–02 · Kontrak Inc. 04–06 Pasif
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
                <p className="text-xs text-slate-500">Armada Terlihat</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleVehicles.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {visibleVehicles.filter((v) => v.operationalStatus === 'serviceable').length} serviceable ·{' '}
                  {canRestricted ? 'L1–L3' : 'L1–L2'}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Defek Terbuka</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {visibleDefects.filter((d) => d.status !== 'resolved').length}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {visibleDefects.filter((d) => d.status !== 'resolved' && d.severity === 'critical').length} kritis
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Kapasitas Tangki Resmi</p>
                <p className="mt-1 text-sm font-bold text-amber-800">PENDING_SOURCE</p>
                <p className="mt-1 text-xs text-slate-500">Tidak ada angka liter/kg CGK dikarang</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Kategori PKP-PK</p>
                <p className="mt-1 text-sm font-bold text-amber-800">PENDING_BASELINE</p>
                <p className="mt-1 text-xs text-slate-500">Tidak menyimpulkan kepatuhan</p>
              </div>
            </div>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Ringkasan Alokasi Armada per Stasiun (Read-Only Inc. 01)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Stasiun</th>
                      <th className="px-4 py-3 font-semibold text-right">Jumlah Unit</th>
                      <th className="px-4 py-3 font-semibold text-right">Siap/Terbatas</th>
                      <th className="px-4 py-3 font-semibold text-right">Tidak Tersedia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Array.from(new Set(visibleVehicles.map((v) => v.stationCode))).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                          Tidak ada armada dalam cakupan bandara {actor.airportScope.join(', ')}.
                        </td>
                      </tr>
                    ) : (
                      Array.from(new Set(visibleVehicles.map((v) => v.stationCode)))
                        .sort()
                        .map((st) => {
                          const items = visibleVehicles.filter((v) => v.stationCode === st);
                          return (
                            <tr key={st}>
                              <td className="px-4 py-3 font-mono font-semibold">{st}</td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">{items.length}</td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {items.filter((i) => isVehicleUsableForOperationalRun(i.operationalStatus)).length}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {items.filter((i) => !isVehicleUsableForOperationalRun(i.operationalStatus)).length}
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'fleet' && (
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Register Armada &amp; Kapasitas Bahan Pemadam (Air / Busa / Serbuk Kering)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {canManage ? 'Wewenang pengelolaan draf aktif' : 'Mode baca untuk peran saat ini'}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Call Sign</th>
                    <th className="px-4 py-3 font-semibold">Stasiun / Slot</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Odo (km)</th>
                    <th className="px-4 py-3 font-semibold text-right">Jam Mesin</th>
                    <th className="px-4 py-3 font-semibold">Air / Busa / DCP</th>
                    <th className="px-4 py-3 font-semibold">Persetujuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleVehicles.map((v) => (
                    <tr key={v.recordId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold text-[#0B1F3A]">
                        {v.callSign} · v{v.version}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {v.stationCode} / {v.baySlot}
                      </td>
                      <td className="px-4 py-3">{OPS_VEHICLE_STATUS_LABELS[v.operationalStatus]}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{v.odometerKm}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{v.engineHours}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {v.capacities.waterCapacityLiters ?? 'NULL'} / {v.capacities.foamCapacityLiters ?? 'NULL'} /{' '}
                        {v.capacities.dryChemicalCapacityKg ?? 'NULL'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span>{OPS_FLEET_APPROVAL_LABELS[v.approvalStatus]}</span>
                          {v.approvalStatus === 'in_review' && canApprove && (
                            <button
                              type="button"
                              onClick={() => handleApproveVehicle(v)}
                              className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                            >
                              Setujui
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'usage' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Catat Odometer, Engine Hours &amp; Bahan Bakar (Monotonik)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <select
                  value={usageVehicleId}
                  onChange={(e) => setUsageVehicleId(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {visibleVehicles.map((v) => (
                    <option key={v.recordId} value={v.recordId}>
                      {v.callSign} ({v.operationalStatus})
                    </option>
                  ))}
                </select>
                <select
                  value={usagePurpose}
                  onChange={(e) => setUsagePurpose(e.target.value as OpsUsagePurpose)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {Object.entries(OPS_USAGE_PURPOSE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={usageOdo}
                  onChange={(e) => setUsageOdo(e.target.value)}
                  placeholder="Odo akhir (km)"
                  className="border border-slate-300 rounded-md px-3 py-2 font-mono"
                />
                <input
                  type="number"
                  value={usageHours}
                  onChange={(e) => setUsageHours(e.target.value)}
                  placeholder="Engine hours"
                  className="border border-slate-300 rounded-md px-3 py-2 font-mono"
                />
                <input
                  type="number"
                  value={usageFuel}
                  onChange={(e) => setUsageFuel(e.target.value)}
                  placeholder="BBM (%)"
                  className="border border-slate-300 rounded-md px-3 py-2 font-mono"
                />
                <button
                  type="button"
                  onClick={handleRecordUsage}
                  className="px-4 py-2 bg-[#0B1F3A] text-white font-semibold rounded-md cursor-pointer"
                >
                  Simpan Log
                </button>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Call Sign</th>
                      <th className="px-4 py-3 font-semibold">Tujuan</th>
                      <th className="px-4 py-3 font-semibold text-right">Odometer</th>
                      <th className="px-4 py-3 font-semibold text-right">Engine Hours</th>
                      <th className="px-4 py-3 font-semibold text-right">BBM (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleUsage.map((u) => (
                      <tr key={u.usageLogId}>
                        <td className="px-4 py-3 font-mono font-semibold">{u.callSign}</td>
                        <td className="px-4 py-3">{OPS_USAGE_PURPOSE_LABELS[u.purpose]}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {u.odometerStartKm} → {u.odometerEndKm}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {u.engineHoursStart} → {u.engineHoursEnd}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {u.fuelLevelAfterPercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'defects' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Lapor Defek / Ketidaklaikan Armada
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <select
                  value={defectVehicleId}
                  onChange={(e) => setDefectVehicleId(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {visibleVehicles.map((v) => (
                    <option key={v.recordId} value={v.recordId}>
                      {v.callSign}
                    </option>
                  ))}
                </select>
                <select
                  value={defectSeverity}
                  onChange={(e) => setDefectSeverity(e.target.value as OpsDefectSeverity)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {Object.entries(OPS_DEFECT_SEVERITY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={defectSummary}
                  onChange={(e) => setDefectSummary(e.target.value)}
                  placeholder="Ringkasan temuan sintetis..."
                  className="border border-slate-300 rounded-md px-3 py-2"
                />
                <button
                  type="button"
                  onClick={handleReportDefect}
                  className="px-4 py-2 bg-[#0B1F3A] text-white font-semibold rounded-md cursor-pointer"
                >
                  Lapor Defek
                </button>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Call Sign</th>
                      <th className="px-4 py-3 font-semibold">Tingkat</th>
                      <th className="px-4 py-3 font-semibold">Ringkasan</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleDefects.map((d) => (
                      <tr key={d.defectId}>
                        <td className="px-4 py-3 font-mono font-semibold">{d.callSign}</td>
                        <td className="px-4 py-3">{OPS_DEFECT_SEVERITY_LABELS[d.severity]}</td>
                        <td className="px-4 py-3">{d.summary}</td>
                        <td className="px-4 py-3">{OPS_DEFECT_STATUS_LABELS[d.status]}</td>
                        <td className="px-4 py-3">
                          {d.status === 'open' && canReportDefect && (
                            <button
                              type="button"
                              onClick={() => handleSubmitDefectVerify(d)}
                              className="px-2.5 py-1 bg-[#0B1F3A] text-white rounded text-xs cursor-pointer"
                            >
                              Ajukan Verifikasi
                            </button>
                          )}
                          {d.status === 'pending_verification' && canVerifyDefect && (
                            <button
                              type="button"
                              onClick={() => handleVerifyDefect(d)}
                              className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                            >
                              Verifikasi (SoD)
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Port Eksternal &amp; Kontrak Masa Depan Inc. 04–06 (Pasif)
              </h2>
              <ul className="divide-y divide-slate-200 text-xs">
                {OPS_FLEET_PASSIVE_PORTS.map((p) => (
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
                {OPS_FLEET_EXCLUDED_EXISTING_MODULES.map((m) => (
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
