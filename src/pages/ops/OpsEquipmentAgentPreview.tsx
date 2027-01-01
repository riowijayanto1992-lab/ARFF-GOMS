/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Isolated Responsive Preview — Equipment & Extinguishing Agent Management (LOCAL SYNTHETIC ONLY).
 *
 * Design & Security Rules:
 * - Zero Node imports · Zero live DB or network calls · Zero fabricated CGK quantities/standards
 * - Explicit anti-double-counting bucket separation (Inc. 03 vehicle tanks vs Inc. 04 bulk reserve)
 * - Unserviceable/quarantined/overdue equipment & expired batches excluded from readiness
 * - Zero inline styles · Zero dangerouslySetInnerHTML · Zero static metadata pills
 * - Intentionally NOT mounted on frozen src/App.tsx
 */
import { useMemo, useState } from 'react';
import type { RoleCode } from '../../../shared/types.ts';
import { getRolePermissions } from '../../../shared/rbac.ts';
import {
  OPS_AGENT_BATCH_STATUS_LABELS,
  OPS_AGENT_CATEGORY_LABELS,
  OPS_AGENT_LOCATION_CLASS_LABELS,
  OPS_AGENT_MOVEMENT_LABELS,
  OPS_DOUBLE_COUNTING_POLICY_NOTE,
  OPS_EQUIPMENT_APPROVAL_LABELS,
  OPS_EQUIPMENT_CATEGORY_DISCLAIMER,
  OPS_EQUIPMENT_CATEGORY_LABELS,
  OPS_EQUIPMENT_DEFECT_SEVERITY_LABELS,
  OPS_EQUIPMENT_DEFECT_STATUS_LABELS,
  OPS_EQUIPMENT_EXCLUDED_EXISTING_MODULES,
  OPS_EQUIPMENT_LOCATION_LABELS,
  OPS_EQUIPMENT_PASSIVE_PORTS,
  OPS_EQUIPMENT_SCHEMA_VERSION,
  OPS_EQUIPMENT_SERVICEABILITY_LABELS,
  OPS_EQUIPMENT_SYNTHETIC_BANNER,
  hasOpsEquipmentCapability,
  isAgentBatchCountedInReserveReadiness,
  isAgentBatchExpiredByDate,
  isEquipmentDueOverdue,
  isEquipmentReadyForDeployment,
  isRestrictedOpsEquipmentConfidentiality,
  type OpsAgentBatchRecord,
  type OpsAgentCategory,
  type OpsAgentMovementTx,
  type OpsAgentMovementType,
  type OpsEquipmentAuditEnvelope,
  type OpsEquipmentDefectQuarantine,
  type OpsEquipmentDefectSeverity,
  type OpsEquipmentRecord,
} from '../../../shared/opsEquipmentAgent.ts';

type PreviewTab = 'dashboard' | 'equipment' | 'agents' | 'defects' | 'governance';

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

const SEED_TS = '2026-12-30T06:30:00.000Z';
const REF_DATE = '2026-12-30';

function env(
  id: string,
  grp: string,
  level: OpsEquipmentAuditEnvelope['confidentialityLevel'],
  status: OpsEquipmentAuditEnvelope['approvalStatus'],
  tag: string
): OpsEquipmentAuditEnvelope {
  const approved = status === 'approved';
  return {
    recordId: id,
    versionGroupId: grp,
    schemaVersion: OPS_EQUIPMENT_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: level,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: 'Simulasi peralatan sintetis.',
    syntheticBanner: OPS_EQUIPMENT_SYNTHETIC_BANNER,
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

const INITIAL_EQUIPMENT: OpsEquipmentRecord[] = [
  {
    ...env('eqp_synth_01', 'grp_eqp_01', 'L2_INTERNAL', 'approved', 'eqp01'),
    assetTag: 'EQP-SYN-SCBA-01',
    itemName: 'Set SCBA Sintetis #1 [PLACEHOLDER]',
    equipmentClassCode: 'EQC-SCBA-GEN',
    category: 'scba',
    isPpeOrScba: true,
    locationType: 'vehicle_mounted',
    stationCode: 'STA-SYNTH-MAIN',
    storageBayNote: 'Rak Kompartemen Contoh A',
    vehicleRecordId: 'veh_synth_01',
    vehicleCallSign: 'SYN-FLT-01',
    assignedPersonnelId: null,
    assignedEmployeeCode: null,
    serviceabilityCode: 'SVC-SERV',
    serviceabilityStatus: 'serviceable',
    serialPlaceholder: 'SN-SYNTH-0001',
    inspectionDueDate: '2027-06-30',
    calibrationDueDate: '2027-05-15',
    hydrostaticTestDueDate: '2028-12-31',
    intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    extRefWhms: 'WHMS-REF-SYN-01',
    extRefAvis: null,
    equipmentNote: 'Contoh peralatan SCBA siap pakai.',
  },
  {
    ...env('eqp_synth_02', 'grp_eqp_02', 'L2_INTERNAL', 'approved', 'eqp02'),
    assetTag: 'EQP-SYN-PPE-01',
    itemName: 'Set APD Proteksi Termal Sintetis [PLACEHOLDER]',
    equipmentClassCode: 'EQC-SCBA-GEN',
    category: 'ppe',
    isPpeOrScba: true,
    locationType: 'personnel_assigned',
    stationCode: 'STA-SYNTH-MAIN',
    storageBayNote: 'Loker Sintetis A1',
    vehicleRecordId: null,
    vehicleCallSign: null,
    assignedPersonnelId: 'per_synth_01',
    assignedEmployeeCode: 'SYN-PER-001',
    serviceabilityCode: 'SVC-SERV',
    serviceabilityStatus: 'serviceable',
    serialPlaceholder: 'SN-SYNTH-0002',
    inspectionDueDate: '2027-03-31',
    calibrationDueDate: null,
    hydrostaticTestDueDate: null,
    intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    extRefWhms: null,
    extRefAvis: null,
    equipmentNote: 'Contoh APD melekat pada personel sintetis.',
  },
  {
    ...env('eqp_synth_03', 'grp_eqp_03', 'L2_INTERNAL', 'approved', 'eqp03'),
    assetTag: 'EQP-SYN-RSC-01',
    itemName: 'Alat Pemotong Penyelamatan Sintetis [QUARANTINED]',
    equipmentClassCode: 'EQC-SCBA-GEN',
    category: 'rescue_tool',
    isPpeOrScba: false,
    locationType: 'station_store',
    stationCode: 'STA-SYNTH-MAIN',
    storageBayNote: 'Area Karantina Sintetis Q1',
    vehicleRecordId: null,
    vehicleCallSign: null,
    assignedPersonnelId: null,
    assignedEmployeeCode: null,
    serviceabilityCode: 'SVC-UOS',
    serviceabilityStatus: 'quarantined',
    serialPlaceholder: 'SN-SYNTH-0003',
    inspectionDueDate: '2026-12-01',
    calibrationDueDate: null,
    hydrostaticTestDueDate: null,
    intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    extRefWhms: 'WHMS-REF-SYN-03',
    extRefAvis: 'AVIS-REF-SYN-03',
    equipmentNote: 'Simulasi alat dikarantina akibat defek kritis.',
  },
  {
    ...env('eqp_synth_04', 'grp_eqp_04', 'L2_INTERNAL', 'draft', 'eqp04'),
    assetTag: 'EQP-SYN-HOSE-01',
    itemName: 'Selang & Nozzle Sintetis [DRAFT]',
    equipmentClassCode: 'EQC-SCBA-GEN',
    category: 'firefighting_hose',
    isPpeOrScba: false,
    locationType: 'vehicle_mounted',
    stationCode: 'STA-SYNTH-MAIN',
    storageBayNote: 'Rak Selang Sintetis',
    vehicleRecordId: 'veh_synth_01',
    vehicleCallSign: 'SYN-FLT-01',
    assignedPersonnelId: null,
    assignedEmployeeCode: null,
    serviceabilityCode: 'SVC-SERV',
    serviceabilityStatus: 'limited',
    serialPlaceholder: 'SN-SYNTH-0004',
    inspectionDueDate: '2027-02-28',
    calibrationDueDate: null,
    hydrostaticTestDueDate: null,
    intervalPolicyStatus: 'SYNTHETIC_PLACEHOLDER',
    extRefWhms: null,
    extRefAvis: null,
    equipmentNote: 'Draf simulasi selang terpasang terbatas.',
  },
  {
    ...env('eqp_synth_05', 'grp_eqp_05', 'L3_RESTRICTED', 'in_review', 'eqp05'),
    assetTag: 'EQP-SYN-THM-L3',
    itemName: 'Kamera Termal Pos Komando [SYNTHETIC L3]',
    equipmentClassCode: 'EQC-SCBA-GEN',
    category: 'thermal_comms',
    isPpeOrScba: false,
    locationType: 'station_store',
    stationCode: 'STA-SYNTH-CMD',
    storageBayNote: 'Lemari Terbatas L3',
    vehicleRecordId: null,
    vehicleCallSign: null,
    assignedPersonnelId: 'per_synth_06',
    assignedEmployeeCode: 'SYN-PER-006',
    serviceabilityCode: 'SVC-SERV',
    serviceabilityStatus: 'serviceable',
    serialPlaceholder: 'SN-SYNTH-0005',
    inspectionDueDate: '2027-08-31',
    calibrationDueDate: '2027-04-30',
    hydrostaticTestDueDate: null,
    intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    extRefWhms: null,
    extRefAvis: null,
    equipmentNote: 'Akses terbatas L3_RESTRICTED.',
  },
];

const INITIAL_BATCHES: OpsAgentBatchRecord[] = [
  {
    batchId: 'bth_synth_foam_01',
    batchCode: 'BTH-SYN-FOAM-01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-FOAM-PRINCIPAL',
    agentCategory: 'principal_foam',
    unitOfMeasure: 'liter',
    stockLocationClass: 'bulk_reserve_storage',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Gudang Agen Sintetis Z1',
    mountedVehicleRecordId: null,
    mountedVehicleCallSign: null,
    quantityOnHand: 200,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2026-08-01',
    expiryDate: '2028-08-01',
    qualityTestStatus: 'passed_placeholder',
    batchStatus: 'active',
    whmsItemRef: 'WHMS-AGN-SYN-01',
    note: 'Kuantitas contoh sintetis.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    batchId: 'bth_synth_foam_expiring',
    batchCode: 'BTH-SYN-FOAM-02',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-FOAM-PRINCIPAL',
    agentCategory: 'principal_foam',
    unitOfMeasure: 'liter',
    stockLocationClass: 'bulk_reserve_storage',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Gudang Agen Sintetis Z1',
    mountedVehicleRecordId: null,
    mountedVehicleCallSign: null,
    quantityOnHand: 50,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2024-02-01',
    expiryDate: '2027-01-20',
    qualityTestStatus: 'pending_test',
    batchStatus: 'expiring',
    whmsItemRef: 'WHMS-AGN-SYN-02',
    note: 'Mendekati kedaluwarsa.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    batchId: 'bth_synth_powder_expired',
    batchCode: 'BTH-SYN-DCP-EXP',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-COMP-POWDER',
    agentCategory: 'complementary',
    unitOfMeasure: 'kilogram',
    stockLocationClass: 'bulk_reserve_storage',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Area Karantina Agen Sintetis',
    mountedVehicleRecordId: null,
    mountedVehicleCallSign: null,
    quantityOnHand: 40,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2023-06-01',
    expiryDate: '2026-11-15',
    qualityTestStatus: 'failed',
    batchStatus: 'expired',
    whmsItemRef: 'WHMS-AGN-SYN-03',
    note: 'Kedaluwarsa — diblokir.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    batchId: 'bth_synth_powder_ok',
    batchCode: 'BTH-SYN-DCP-01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-COMP-POWDER',
    agentCategory: 'complementary',
    unitOfMeasure: 'kilogram',
    stockLocationClass: 'bulk_reserve_storage',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Gudang Agen Sintetis Z2',
    mountedVehicleRecordId: null,
    mountedVehicleCallSign: null,
    quantityOnHand: 100,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2026-09-10',
    expiryDate: '2028-09-10',
    qualityTestStatus: 'passed_placeholder',
    batchStatus: 'active',
    whmsItemRef: 'WHMS-AGN-SYN-04',
    note: 'Kuantitas contoh serbuk kering.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    batchId: 'bth_synth_water_bulk',
    batchCode: 'BTH-SYN-H2O-01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-FOAM-PRINCIPAL',
    agentCategory: 'water',
    unitOfMeasure: 'liter',
    stockLocationClass: 'bulk_reserve_storage',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Tandon Cadangan Sintetis',
    mountedVehicleRecordId: null,
    mountedVehicleCallSign: null,
    quantityOnHand: 500,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2026-12-01',
    expiryDate: null,
    qualityTestStatus: 'passed_placeholder',
    batchStatus: 'active',
    whmsItemRef: null,
    note: 'Placeholder cadangan air sintetis.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
  {
    batchId: 'bth_synth_veh_mirror',
    batchCode: 'BTH-MIRROR-FLT01',
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    agentTypeCode: 'AGN-FOAM-PRINCIPAL',
    agentCategory: 'principal_foam',
    unitOfMeasure: 'liter',
    stockLocationClass: 'on_vehicle_mirror_readonly',
    stationCode: 'STA-SYNTH-MAIN',
    storageZone: 'Mirror Tangki SYN-FLT-01',
    mountedVehicleRecordId: 'veh_synth_01',
    mountedVehicleCallSign: 'SYN-FLT-01',
    quantityOnHand: 120,
    minimumReserveTarget: null,
    baselineStatus: 'PENDING_REGULATORY_BASELINE',
    receivedDate: '2026-10-01',
    expiryDate: '2028-10-01',
    qualityTestStatus: 'passed_placeholder',
    batchStatus: 'active',
    whmsItemRef: null,
    note: 'MIRROR READ-ONLY tangki armada Inc. 03 — dikecualikan dari total cadangan.',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    createdByUid: 'usr_synth_maker',
    createdAt: SEED_TS,
    updatedAt: SEED_TS,
  },
];

const INITIAL_MOVEMENTS: OpsAgentMovementTx[] = [
  {
    txId: 'amv_synth_01',
    batchId: 'bth_synth_foam_01',
    batchCode: 'BTH-SYN-FOAM-01',
    airportCode: 'CGK',
    movementType: 'receipt',
    quantityDelta: 200,
    balanceBefore: 0,
    balanceAfter: 200,
    unitOfMeasure: 'liter',
    referenceNote: 'Saldo awal sintetis.',
    targetVehicleRecordId: null,
    approvalStatus: 'auto_posted',
    recordedByUid: 'usr_synth_maker',
    recordedByName: 'Penyelia Sintetis (Maker)',
    recordedAt: SEED_TS,
    approvedByUid: null,
    approvedByName: null,
    approvedAt: null,
    approvalComment: '',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
  {
    txId: 'amv_synth_02',
    batchId: 'bth_synth_foam_01',
    batchCode: 'BTH-SYN-FOAM-01',
    airportCode: 'CGK',
    movementType: 'adjustment',
    quantityDelta: -10,
    balanceBefore: 200,
    balanceAfter: null,
    unitOfMeasure: 'liter',
    referenceNote: 'Usulan penyesuaian sampel uji laboratorium (menunggu SoD).',
    targetVehicleRecordId: null,
    approvalStatus: 'pending_approval',
    recordedByUid: 'usr_synth_maker',
    recordedByName: 'Penyelia Sintetis (Maker)',
    recordedAt: SEED_TS,
    approvedByUid: null,
    approvedByName: null,
    approvedAt: null,
    approvalComment: '',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
  },
];

const INITIAL_DEFECTS: OpsEquipmentDefectQuarantine[] = [
  {
    defectId: 'edf_synth_01',
    equipmentRecordId: 'eqp_synth_03',
    assetTag: 'EQP-SYN-RSC-01',
    airportCode: 'CGK',
    severity: 'critical',
    status: 'open',
    quarantineTriggered: true,
    summary: 'Simulasi kebocoran segel hidraulik alat penyelamatan [auto-karantina].',
    previousStatus: 'serviceable',
    resultingStatus: 'quarantined',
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

export function OpsEquipmentAgentPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('dashboard');
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [equipment, setEquipment] = useState<OpsEquipmentRecord[]>(INITIAL_EQUIPMENT);
  const [batches, setBatches] = useState<OpsAgentBatchRecord[]>(INITIAL_BATCHES);
  const [movements, setMovements] = useState<OpsAgentMovementTx[]>(INITIAL_MOVEMENTS);
  const [defects, setDefects] = useState<OpsEquipmentDefectQuarantine[]>(INITIAL_DEFECTS);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Stock movement form state
  const [mvBatchId, setMvBatchId] = useState('bth_synth_foam_01');
  const [mvType, setMvType] = useState<OpsAgentMovementType>('issue');
  const [mvQty, setMvQty] = useState('10');
  const [mvNote, setMvNote] = useState('');

  // Defect form state
  const [defEqId, setDefEqId] = useState('eqp_synth_01');
  const [defSeverity, setDefSeverity] = useState<OpsEquipmentDefectSeverity>('critical');
  const [defSummary, setDefSummary] = useState('');

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const canRestricted = hasOpsEquipmentCapability(principal, 'ops.equipment.restricted_read');
  const canApprove = hasOpsEquipmentCapability(principal, 'ops.equipment.approve');
  const canMoveStock = hasOpsEquipmentCapability(principal, 'ops.equipment.stock_move');
  const canApproveAdj = hasOpsEquipmentCapability(principal, 'ops.equipment.stock_adjust_approve');
  const canReportDefect = hasOpsEquipmentCapability(principal, 'ops.equipment.defect_report');
  const canVerifyDefect = hasOpsEquipmentCapability(principal, 'ops.equipment.defect_verify');

  const visibleEquipment = useMemo(
    () =>
      equipment.filter(
        (e) =>
          e.isLatestVersion &&
          actor.airportScope.includes(e.airportCode) &&
          (!isRestrictedOpsEquipmentConfidentiality(e.confidentialityLevel) || canRestricted)
      ),
    [equipment, actor.airportScope, canRestricted]
  );

  const visibleBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          actor.airportScope.includes(b.airportCode) &&
          (!isRestrictedOpsEquipmentConfidentiality(b.confidentialityLevel) || canRestricted)
      ),
    [batches, actor.airportScope, canRestricted]
  );

  const visibleMovements = useMemo(() => {
    const ids = new Set(visibleBatches.map((b) => b.batchId));
    return movements.filter((m) => ids.has(m.batchId));
  }, [movements, visibleBatches]);

  const visibleDefects = useMemo(() => {
    const ids = new Set(visibleEquipment.map((e) => e.recordId));
    return defects.filter((d) => ids.has(d.equipmentRecordId));
  }, [defects, visibleEquipment]);

  const readyEqCount = visibleEquipment.filter((e) => isEquipmentReadyForDeployment(e, REF_DATE)).length;
  const excludedEqCount = visibleEquipment.length - readyEqCount;
  const doubleCountPrevented = visibleBatches.filter(
    (b) => b.stockLocationClass === 'on_vehicle_mirror_readonly'
  ).length;
  const excludedBatchCount = visibleBatches.filter(
    (b) =>
      b.stockLocationClass === 'bulk_reserve_storage' &&
      (isAgentBatchExpiredByDate(b, REF_DATE) || b.batchStatus === 'quarantined' || b.qualityTestStatus === 'failed')
  ).length;

  function handleRecordMovement() {
    if (!canMoveStock) {
      setFeedback({ kind: 'error', text: 'Izin ops.equipment.stock_move diperlukan.' });
      return;
    }
    const batch = visibleBatches.find((b) => b.batchId === mvBatchId);
    const qty = Number(mvQty);
    if (!batch || Number.isNaN(qty) || qty === 0) {
      setFeedback({ kind: 'error', text: 'Pilih batch dan masukkan kuantitas bukan nol.' });
      return;
    }
    if (batch.stockLocationClass === 'on_vehicle_mirror_readonly') {
      setFeedback({
        kind: 'error',
        text: 'Diblokir: batch mirror tangki armada Inc. 03 bersifat baca-saja untuk mencegah double-counting.',
      });
      return;
    }
    const isIssue = mvType === 'issue' || mvType === 'drill_use' || mvType === 'incident_use';
    if (isIssue && isAgentBatchExpiredByDate(batch, REF_DATE)) {
      setFeedback({ kind: 'error', text: `Diblokir: batch ${batch.batchCode} sudah kedaluwarsa.` });
      return;
    }
    if (isIssue && (batch.batchStatus === 'quarantined' || batch.qualityTestStatus === 'failed')) {
      setFeedback({ kind: 'error', text: `Diblokir: batch ${batch.batchCode} dikarantina/gagal uji.` });
      return;
    }
    const delta = mvType === 'receipt' ? Math.abs(qty) : mvType === 'adjustment' ? qty : -Math.abs(qty);
    const now = new Date().toISOString();
    if (mvType === 'adjustment') {
      const tx: OpsAgentMovementTx = {
        txId: `amv_synth_${Date.now()}`,
        batchId: batch.batchId,
        batchCode: batch.batchCode,
        airportCode: batch.airportCode,
        movementType: 'adjustment',
        quantityDelta: delta,
        balanceBefore: batch.quantityOnHand,
        balanceAfter: null,
        unitOfMeasure: batch.unitOfMeasure,
        referenceNote: mvNote.trim() || 'Usulan penyesuaian stok sintetis.',
        targetVehicleRecordId: null,
        approvalStatus: 'pending_approval',
        recordedByUid: actor.uid,
        recordedByName: actor.label,
        recordedAt: now,
        approvedByUid: null,
        approvedByName: null,
        approvedAt: null,
        approvalComment: '',
        dataOrigin: 'SYNTHETIC',
        isOfficialCgkData: false,
      };
      setMovements((prev) => [tx, ...prev]);
      setMvNote('');
      setFeedback({ kind: 'ok', text: `Usulan penyesuaian ${delta} ${batch.unitOfMeasure} menunggu persetujuan independen (SoD).` });
      return;
    }
    const after = batch.quantityOnHand + delta;
    if (after < 0) {
      setFeedback({ kind: 'error', text: 'Diblokir: saldo stok tidak boleh negatif.' });
      return;
    }
    const tx: OpsAgentMovementTx = {
      txId: `amv_synth_${Date.now()}`,
      batchId: batch.batchId,
      batchCode: batch.batchCode,
      airportCode: batch.airportCode,
      movementType: mvType,
      quantityDelta: delta,
      balanceBefore: batch.quantityOnHand,
      balanceAfter: after,
      unitOfMeasure: batch.unitOfMeasure,
      referenceNote: mvNote.trim() || 'Mutasi sintetis melalui preview.',
      targetVehicleRecordId: null,
      approvalStatus: 'auto_posted',
      recordedByUid: actor.uid,
      recordedByName: actor.label,
      recordedAt: now,
      approvedByUid: null,
      approvedByName: null,
      approvedAt: null,
      approvalComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    };
    setMovements((prev) => [tx, ...prev]);
    setBatches((prev) =>
      prev.map((b) => (b.batchId === batch.batchId ? { ...b, quantityOnHand: after } : b))
    );
    setMvNote('');
    setFeedback({ kind: 'ok', text: `Mutasi ${OPS_AGENT_MOVEMENT_LABELS[mvType]} berhasil dicatat (saldo: ${after}).` });
  }

  function handleApproveAdjustment(tx: OpsAgentMovementTx) {
    if (!canApproveAdj) {
      setFeedback({ kind: 'error', text: 'Peran Anda tidak berwenang menyetujui penyesuaian stok.' });
      return;
    }
    if (tx.recordedByUid === actor.uid) {
      setFeedback({ kind: 'error', text: 'Pemisahan tugas aktif: pengusul tidak boleh menyetujui penyesuaian sendiri.' });
      return;
    }
    const batch = batches.find((b) => b.batchId === tx.batchId);
    if (!batch || batch.quantityOnHand + tx.quantityDelta < 0) {
      setFeedback({ kind: 'error', text: 'Saldo hasil penyesuaian akan negatif.' });
      return;
    }
    const after = batch.quantityOnHand + tx.quantityDelta;
    setMovements((prev) =>
      prev.map((m) =>
        m.txId === tx.txId
          ? {
              ...m,
              balanceAfter: after,
              approvalStatus: 'approved',
              approvedByUid: actor.uid,
              approvedByName: actor.label,
              approvedAt: new Date().toISOString(),
            }
          : m
      )
    );
    setBatches((prev) =>
      prev.map((b) => (b.batchId === batch.batchId ? { ...b, quantityOnHand: after } : b))
    );
    setFeedback({ kind: 'ok', text: `Penyesuaian ${tx.txId} disetujui independen (saldo: ${after}).` });
  }

  function handleReportDefect() {
    if (!canReportDefect) {
      setFeedback({ kind: 'error', text: 'Izin ops.equipment.defect_report diperlukan.' });
      return;
    }
    const eq = visibleEquipment.find((e) => e.recordId === defEqId);
    if (!eq || defSummary.trim().length < 5) {
      setFeedback({ kind: 'error', text: 'Pilih peralatan dan isi ringkasan minimal 5 karakter.' });
      return;
    }
    const isCrit = defSeverity === 'critical';
    const nextStatus = isCrit ? 'quarantined' : defSeverity === 'high' ? 'limited' : eq.serviceabilityStatus;
    const d: OpsEquipmentDefectQuarantine = {
      defectId: `edf_synth_${Date.now()}`,
      equipmentRecordId: eq.recordId,
      assetTag: eq.assetTag,
      airportCode: eq.airportCode,
      severity: defSeverity,
      status: 'open',
      quarantineTriggered: isCrit,
      summary: defSummary.trim(),
      previousStatus: eq.serviceabilityStatus,
      resultingStatus: nextStatus,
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
    setDefects((prev) => [d, ...prev]);
    setEquipment((prev) =>
      prev.map((e) => (e.recordId === eq.recordId ? { ...e, serviceabilityStatus: nextStatus } : e))
    );
    setDefSummary('');
    setFeedback({
      kind: 'ok',
      text: `Defek dicatat untuk ${eq.assetTag} (status: ${OPS_EQUIPMENT_SERVICEABILITY_LABELS[nextStatus]}).`,
    });
  }

  function handleSubmitDefectVerify(d: OpsEquipmentDefectQuarantine) {
    setDefects((prev) =>
      prev.map((x) =>
        x.defectId === d.defectId
          ? { ...x, status: 'pending_verification', verificationSubmittedByUid: actor.uid }
          : x
      )
    );
    setFeedback({ kind: 'ok', text: `Defek ${d.defectId} diajukan untuk verifikasi independen.` });
  }

  function handleVerifyDefect(d: OpsEquipmentDefectQuarantine) {
    if (!canVerifyDefect) {
      setFeedback({ kind: 'error', text: 'Peran Anda tidak berwenang melepaskan karantina.' });
      return;
    }
    if (d.reportedByUid === actor.uid || d.verificationSubmittedByUid === actor.uid) {
      setFeedback({ kind: 'error', text: 'Pemisahan tugas aktif: pelapor/pengaju dilarang memverifikasi sendiri.' });
      return;
    }
    setDefects((prev) =>
      prev.map((x) =>
        x.defectId === d.defectId
          ? { ...x, status: 'resolved', verifiedByUid: actor.uid, verifiedByName: actor.label }
          : x
      )
    );
    setEquipment((prev) =>
      prev.map((e) =>
        e.recordId === d.equipmentRecordId ? { ...e, serviceabilityStatus: 'serviceable' } : e
      )
    );
    setFeedback({ kind: 'ok', text: `Karantina ${d.assetTag} dilepas setelah verifikasi independen.` });
  }

  function handleApproveEq(e: OpsEquipmentRecord) {
    if (!canApprove || e.createdByUid === actor.uid || e.submittedByUid === actor.uid) {
      setFeedback({ kind: 'error', text: 'Diperlukan Checker berbeda (SoD) untuk menyetujui peralatan.' });
      return;
    }
    setEquipment((prev) =>
      prev.map((x) =>
        x.recordId === e.recordId ? { ...x, approvalStatus: 'approved', reviewedByUid: actor.uid } : x
      )
    );
    setFeedback({ kind: 'ok', text: `Peralatan ${e.assetTag} disetujui (immutable).` });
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
                ['equipment', 'Peralatan'],
                ['agents', 'Bahan Pemadam'],
                ['defects', 'Defek & Karantina'],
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
            onClick={() => setActiveTab('agents')}
            className="px-4 py-2 text-xs font-semibold bg-[#008B8B] hover:bg-[#007373] text-white rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Stok Agen
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-3 text-xs text-amber-900 space-y-1">
          <p className="font-semibold">{OPS_EQUIPMENT_SYNTHETIC_BANNER}</p>
          <p className="text-amber-800">{OPS_EQUIPMENT_CATEGORY_DISCLAIMER}</p>
        </div>

        <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[#0B1F3A] tracking-tight">
              Equipment &amp; Extinguishing Agent Management
            </h1>
            <p className="text-xs text-slate-600">
              CR-OPS-001 Increment 04 · Read-Only Inc. 01–03 · Anti-Double-Counting Aktif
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
                <p className="text-xs text-slate-500">Peralatan Siap Pakai</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {readyEqCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {excludedEqCount} dikecualikan (karantina/overdue)
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Batch Kedaluwarsa Diblokir</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B1F3A]">
                  {excludedBatchCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">Tidak dihitung dalam kesiapan</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Cegah Double-Counting</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#008B8B]">
                  {doubleCountPrevented}
                </p>
                <p className="mt-1 text-xs text-slate-500">Mirror armada Inc. 03 terpisah</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <p className="text-xs text-slate-500">Stok Minimum / Kategori</p>
                <p className="mt-1 text-sm font-bold text-amber-800">PENDING_BASELINE</p>
                <p className="mt-1 text-xs text-slate-500">Tanpa angka CGK dikarang</p>
              </div>
            </div>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">
                  Ringkasan Cadangan Bulk Sintetis (Terpisah dari Tangki Armada Inc. 03)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{OPS_DOUBLE_COUNTING_POLICY_NOTE}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Kategori Agen</th>
                      <th className="px-4 py-3 font-semibold text-right">Cadangan Siap (Sintetis)</th>
                      <th className="px-4 py-3 font-semibold text-right">Diblokir (Exp/Karantina)</th>
                      <th className="px-4 py-3 font-semibold text-right">Mirror Armada Dikecualikan</th>
                      <th className="px-4 py-3 font-semibold">Target Minimum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(['water', 'principal_foam', 'complementary'] as OpsAgentCategory[]).map((cat) => {
                      const rows = visibleBatches.filter((b) => b.agentCategory === cat);
                      const unit = cat === 'complementary' ? 'kg' : 'L';
                      const readyQty = rows
                        .filter((b) => isAgentBatchCountedInReserveReadiness(b, REF_DATE))
                        .reduce((acc, b) => acc + b.quantityOnHand, 0);
                      const blocked = rows.filter(
                        (b) =>
                          b.stockLocationClass === 'bulk_reserve_storage' &&
                          (isAgentBatchExpiredByDate(b, REF_DATE) || b.batchStatus === 'quarantined')
                      ).length;
                      const mirrors = rows.filter(
                        (b) => b.stockLocationClass === 'on_vehicle_mirror_readonly'
                      ).length;
                      return (
                        <tr key={cat}>
                          <td className="px-4 py-3 font-semibold">{OPS_AGENT_CATEGORY_LABELS[cat]}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {readyQty} {unit}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{blocked}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{mirrors}</td>
                          <td className="px-4 py-3 font-mono text-amber-800">NULL (PENDING)</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'equipment' && (
          <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Register Peralatan Penyelamatan, APD &amp; SCBA
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tag Aset</th>
                    <th className="px-4 py-3 font-semibold">Kategori / Nama</th>
                    <th className="px-4 py-3 font-semibold">Lokasi / Penempatan</th>
                    <th className="px-4 py-3 font-semibold">Kelaikan</th>
                    <th className="px-4 py-3 font-semibold">Jatuh Tempo Uji</th>
                    <th className="px-4 py-3 font-semibold">Persetujuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleEquipment.map((eq) => {
                    const overdue = isEquipmentDueOverdue(eq, REF_DATE);
                    return (
                      <tr key={eq.recordId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-semibold text-[#0B1F3A]">
                          {eq.assetTag}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{eq.itemName}</p>
                          <p className="text-slate-500">{OPS_EQUIPMENT_CATEGORY_LABELS[eq.category]}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p>{OPS_EQUIPMENT_LOCATION_LABELS[eq.locationType]}</p>
                          <p className="font-mono text-slate-500">
                            {eq.vehicleCallSign || eq.assignedEmployeeCode || eq.stationCode}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className={eq.serviceabilityStatus === 'quarantined' ? 'text-red-700 font-semibold' : ''}>
                            {OPS_EQUIPMENT_SERVICEABILITY_LABELS[eq.serviceabilityStatus]}
                          </p>
                          {overdue && <p className="text-red-700 font-semibold">Lewat Jatuh Tempo</p>}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">
                          {eq.hydrostaticTestDueDate || eq.calibrationDueDate || eq.inspectionDueDate || 'NULL'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span>{OPS_EQUIPMENT_APPROVAL_LABELS[eq.approvalStatus]}</span>
                            {eq.approvalStatus === 'in_review' && canApprove && (
                              <button
                                type="button"
                                onClick={() => handleApproveEq(eq)}
                                className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                              >
                                Setujui
                              </button>
                            )}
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

        {activeTab === 'agents' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Catat Mutasi Stok Bahan Pemadam (Append-Only · Anti-Double-Counting)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <select
                  value={mvBatchId}
                  onChange={(e) => setMvBatchId(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {visibleBatches.map((b) => (
                    <option key={b.batchId} value={b.batchId}>
                      {b.batchCode} ({b.batchStatus})
                    </option>
                  ))}
                </select>
                <select
                  value={mvType}
                  onChange={(e) => setMvType(e.target.value as OpsAgentMovementType)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {Object.entries(OPS_AGENT_MOVEMENT_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={mvQty}
                  onChange={(e) => setMvQty(e.target.value)}
                  placeholder="Kuantitas"
                  className="border border-slate-300 rounded-md px-3 py-2 font-mono"
                />
                <input
                  type="text"
                  value={mvNote}
                  onChange={(e) => setMvNote(e.target.value)}
                  placeholder="Catatan mutasi sintetis..."
                  className="border border-slate-300 rounded-md px-3 py-2"
                />
                <button
                  type="button"
                  onClick={handleRecordMovement}
                  className="px-4 py-2 bg-[#0B1F3A] text-white font-semibold rounded-md cursor-pointer"
                >
                  Simpan Mutasi
                </button>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">Daftar Batch Bahan Pemadam</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Batch</th>
                      <th className="px-4 py-3 font-semibold">Bucket Lokasi</th>
                      <th className="px-4 py-3 font-semibold text-right">Saldo (Sintetis)</th>
                      <th className="px-4 py-3 font-semibold">Kedaluwarsa</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleBatches.map((b) => (
                      <tr key={b.batchId}>
                        <td className="px-4 py-3 font-mono font-semibold">{b.batchCode}</td>
                        <td className="px-4 py-3">{OPS_AGENT_LOCATION_CLASS_LABELS[b.stockLocationClass]}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {b.quantityOnHand} {b.unitOfMeasure}
                        </td>
                        <td className="px-4 py-3 font-mono">{b.expiryDate ?? 'N/A'}</td>
                        <td className="px-4 py-3">
                          <span className={b.batchStatus === 'expired' ? 'text-red-700 font-semibold' : ''}>
                            {OPS_AGENT_BATCH_STATUS_LABELS[b.batchStatus]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-[#0B1F3A]">Ledger Mutasi &amp; Persetujuan Penyesuaian (SoD)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Batch</th>
                      <th className="px-4 py-3 font-semibold">Jenis</th>
                      <th className="px-4 py-3 font-semibold text-right">Delta</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleMovements.map((m) => (
                      <tr key={m.txId}>
                        <td className="px-4 py-3 font-mono font-semibold">{m.batchCode}</td>
                        <td className="px-4 py-3">{OPS_AGENT_MOVEMENT_LABELS[m.movementType]}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} {m.unitOfMeasure}
                        </td>
                        <td className="px-4 py-3">{m.approvalStatus}</td>
                        <td className="px-4 py-3">
                          {m.approvalStatus === 'pending_approval' && canApproveAdj && (
                            <button
                              type="button"
                              onClick={() => handleApproveAdjustment(m)}
                              className="px-2.5 py-1 bg-[#008B8B] text-white rounded text-xs cursor-pointer"
                            >
                              Setujui (SoD)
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

        {activeTab === 'defects' && (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#0B1F3A]">
                Lapor Defek / Pemicu Karantina Peralatan
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <select
                  value={defEqId}
                  onChange={(e) => setDefEqId(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white font-mono"
                >
                  {visibleEquipment.map((e) => (
                    <option key={e.recordId} value={e.recordId}>
                      {e.assetTag}
                    </option>
                  ))}
                </select>
                <select
                  value={defSeverity}
                  onChange={(e) => setDefSeverity(e.target.value as OpsEquipmentDefectSeverity)}
                  className="border border-slate-300 rounded-md px-3 py-2 bg-white"
                >
                  {Object.entries(OPS_EQUIPMENT_DEFECT_SEVERITY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={defSummary}
                  onChange={(e) => setDefSummary(e.target.value)}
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
                      <th className="px-4 py-3 font-semibold">Tag Aset</th>
                      <th className="px-4 py-3 font-semibold">Tingkat</th>
                      <th className="px-4 py-3 font-semibold">Ringkasan</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {visibleDefects.map((d) => (
                      <tr key={d.defectId}>
                        <td className="px-4 py-3 font-mono font-semibold">{d.assetTag}</td>
                        <td className="px-4 py-3">{OPS_EQUIPMENT_DEFECT_SEVERITY_LABELS[d.severity]}</td>
                        <td className="px-4 py-3">{d.summary}</td>
                        <td className="px-4 py-3">{OPS_EQUIPMENT_DEFECT_STATUS_LABELS[d.status]}</td>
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
                              Lepas Karantina (SoD)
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
                Port Eksternal &amp; Batas Integrasi (Pasif)
              </h2>
              <ul className="divide-y divide-slate-200 text-xs">
                {OPS_EQUIPMENT_PASSIVE_PORTS.map((p) => (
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
                {OPS_EQUIPMENT_EXCLUDED_EXISTING_MODULES.map((m) => (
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
