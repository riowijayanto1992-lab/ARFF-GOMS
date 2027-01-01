/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Deterministic SYNTHETIC Seed Data for Vehicle & Fleet Management.
 *
 * STRICT DATA HONESTY:
 * - Zero fabricated CGK fleet counts, tank capacities, discharge rates, chassis specs, or conditions.
 * - All capacity fields remain null (PENDING_INTERNAL_CGK_SOURCE).
 * - Zero claims of RFF / PKP-PK category compliance.
 */
import {
  OPS_FLEET_SCHEMA_VERSION,
  OPS_FLEET_SYNTHETIC_BANNER,
  type OpsFleetAuditEnvelope,
  type OpsVehicleDefect,
  type OpsVehicleRecord,
  type OpsVehicleUsageLog,
} from '../../../shared/opsFleet.ts';

const SEED_TIME = '2026-12-30T06:00:00.000Z';

function envBase(params: {
  recordId: string;
  versionGroupId: string;
  confidentialityLevel: OpsFleetAuditEnvelope['confidentialityLevel'];
  sourceReferenceNote: string;
  approvalStatus: OpsFleetAuditEnvelope['approvalStatus'];
  reviewer?: { uid: string; name: string; comment: string };
}): OpsFleetAuditEnvelope {
  return {
    recordId: params.recordId,
    versionGroupId: params.versionGroupId,
    schemaVersion: OPS_FLEET_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: params.confidentialityLevel,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: params.sourceReferenceNote,
    syntheticBanner: OPS_FLEET_SYNTHETIC_BANNER,
    approvalStatus: params.approvalStatus,
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    snapshotSha256: null,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Penyelia Sintetis (Maker)',
    submittedByUid: params.approvalStatus === 'draft' ? null : 'usr_synth_maker',
    submittedAt: params.approvalStatus === 'draft' ? null : SEED_TIME,
    reviewedByUid: params.reviewer?.uid ?? null,
    reviewedByName: params.reviewer?.name ?? null,
    reviewedAt: params.reviewer ? SEED_TIME : null,
    reviewComment: params.reviewer?.comment ?? '',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  };
}

export function buildSyntheticFleetSeed(): OpsVehicleRecord[] {
  const checker = {
    uid: 'usr_synth_checker',
    name: 'Kepala Departemen Sintetis (Checker)',
    comment: 'Armada sintetis disetujui tanpa klaim kapasitas atau kategori aktual.',
  };

  return [
    {
      ...envBase({
        recordId: 'veh_synth_01',
        versionGroupId: 'grp_veh_flt_01',
        confidentialityLevel: 'L2_INTERNAL',
        sourceReferenceNote: 'Unit simulasi sintetis — bukan kendaraan atau spesifikasi aktual CGK.',
        approvalStatus: 'approved',
        reviewer: checker,
      }),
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
        chassisSpecNote: 'PENDING_INTERNAL_CGK_SOURCE — spesifikasi sasis belum dimuat.',
        pumpSpecNote: 'PENDING_INTERNAL_CGK_SOURCE — spesifikasi pompa belum dimuat.',
        dischargeRateNote: 'PENDING_INTERNAL_CGK_SOURCE — debit pancaran belum dimuat.',
        specStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      },
      capacities: {
        waterCapacityLiters: null,
        foamCapacityLiters: null,
        dryChemicalCapacityKg: null,
        capacityStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      },
      extAssetRefAvis: null,
      vehicleNote: 'Placeholder armada utama sintetis (Serviceable).',
    },
    {
      ...envBase({
        recordId: 'veh_synth_02',
        versionGroupId: 'grp_veh_flt_02',
        confidentialityLevel: 'L2_INTERNAL',
        sourceReferenceNote: 'Unit simulasi sintetis untuk uji status terbatas / defek.',
        approvalStatus: 'approved',
        reviewer: checker,
      }),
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
      vehicleNote: 'Simulasi unit dengan defek kritis terbuka (menunggu verifikasi Inc. 06).',
    },
    {
      ...envBase({
        recordId: 'veh_synth_03',
        versionGroupId: 'grp_veh_flt_03',
        confidentialityLevel: 'L2_INTERNAL',
        sourceReferenceNote: 'Unit draf sintetis untuk uji alur pengajuan dan persetujuan.',
        approvalStatus: 'draft',
      }),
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
        chassisSpecNote: 'SYNTHETIC_PLACEHOLDER — bukan data pabrikan nyata.',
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
      ...envBase({
        recordId: 'veh_synth_04',
        versionGroupId: 'grp_veh_flt_04',
        confidentialityLevel: 'L3_RESTRICTED',
        sourceReferenceNote: 'Placeholder unit terbatas L3 untuk uji kontrol kerahasiaan.',
        approvalStatus: 'in_review',
      }),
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
      vehicleNote: 'Akses terbatas L3_RESTRICTED — bukan unit komando nyata CGK.',
    },
  ];
}

export function buildSyntheticUsageSeed(): OpsVehicleUsageLog[] {
  return [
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
      recordedAt: SEED_TIME,
      note: 'Pencatatan uji siaga sintetis awal.',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticDefectSeed(): OpsVehicleDefect[] {
  return [
    {
      defectId: 'def_synth_01',
      vehicleRecordId: 'veh_synth_02',
      callSign: 'SYN-FLT-02',
      airportCode: 'CGK',
      severity: 'critical',
      status: 'open',
      summary: 'Simulasi defek kritis sistem pemompaan [SYNTHETIC — bukan kejadian nyata].',
      triggersCategoryReview: true,
      previousVehicleStatus: 'serviceable',
      resultingVehicleStatus: 'unserviceable',
      reportedByUid: 'usr_synth_maker',
      reportedByName: 'Penyelia Sintetis (Maker)',
      reportedAt: SEED_TIME,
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
}
