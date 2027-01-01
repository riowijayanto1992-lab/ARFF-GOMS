/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Deterministic SYNTHETIC Seed Data for Operational Master Data.
 *
 * STRICT DATA HONESTY:
 * - Every record is explicitly marked SYNTHETIC with isOfficialCgkData: false.
 * - Zero fabricated CGK fleet counts, tank capacities, discharge rates, or staffing numbers.
 */
import {
  OPS_MASTER_SCHEMA_VERSION,
  OPS_SYNTHETIC_BANNER,
  type OpsMasterRecord,
} from '../../../shared/opsMasterData.ts';

const SEED_TIME = '2026-12-30T05:00:00.000Z';

function baseMeta(params: {
  recordId: string;
  versionGroupId: string;
  domain: OpsMasterRecord['domain'];
  code: string;
  confidentialityLevel: OpsMasterRecord['confidentialityLevel'];
  sourceVerificationStatus: OpsMasterRecord['sourceVerificationStatus'];
  sourceReferenceNote: string;
  approvalStatus: OpsMasterRecord['approvalStatus'];
  reviewer?: { uid: string; name: string; comment: string };
}): Omit<
  OpsMasterRecord,
  | 'name'
  | 'zoneType'
  | 'operationalStatus'
  | 'coverageNote'
  | 'roleGroup'
  | 'description'
  | 'capacityReferenceNote'
  | 'maintenanceClass'
  | 'equipmentGroup'
  | 'inspectionCycleNote'
  | 'requiresCalibration'
  | 'agentCategory'
  | 'unitOfMeasure'
  | 'standardReferenceNote'
  | 'tracksExpiryDate'
  | 'tracksQualityTest'
  | 'label'
  | 'readinessImpact'
  | 'requiresSupervisorAck'
  | 'triggersRemissionCheck'
  | 'budgetCategory'
  | 'fiscalScopeNote'
  | 'activeFlag'
> {
  return {
    recordId: params.recordId,
    versionGroupId: params.versionGroupId,
    schemaVersion: OPS_MASTER_SCHEMA_VERSION,
    domain: params.domain,
    code: params.code,
    airportCode: 'CGK',
    confidentialityLevel: params.confidentialityLevel,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: params.sourceVerificationStatus,
    sourceReferenceNote: params.sourceReferenceNote,
    syntheticBanner: OPS_SYNTHETIC_BANNER,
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

export function buildSyntheticOpsMasterSeed(): OpsMasterRecord[] {
  return [
    {
      ...baseMeta({
        recordId: 'ops_sta_synth_01',
        versionGroupId: 'grp_sta_synth_01',
        domain: 'station',
        code: 'STA-SYNTH-MAIN',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder pos utama sintetis — bukan peta atau struktur pos resmi CGK.',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui untuk simulasi non-produksi sintetis.',
        },
      }),
      domain: 'station',
      name: 'Pos Utama [SYNTHETIC]',
      zoneType: 'main_station_placeholder',
      operationalStatus: 'active_placeholder',
      coverageNote: 'PENDING_INTERNAL_CGK_SOURCE — cakupan runway/apron aktual belum dimuat.',
    },
    {
      ...baseMeta({
        recordId: 'ops_sta_synth_02',
        versionGroupId: 'grp_sta_synth_02',
        domain: 'station',
        code: 'STA-SYNTH-CMD',
        confidentialityLevel: 'L3_RESTRICTED',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Placeholder pos komando berklasifikasi L3 untuk uji pembatasan akses.',
        approvalStatus: 'in_review',
      }),
      domain: 'station',
      name: 'Pos Komando Cadangan [SYNTHETIC L3]',
      zoneType: 'command_post_placeholder',
      operationalStatus: 'standby_placeholder',
      coverageNote: 'Akses terbatas L3_RESTRICTED — lokasi & koordinat nyata dilarang dicantumkan.',
    },
    {
      ...baseMeta({
        recordId: 'ops_veh_synth_01',
        versionGroupId: 'grp_veh_synth_01',
        domain: 'vehicle_type',
        code: 'VHT-FOAM-TENDER',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Taksonomi generik — menunggu verifikasi klausul PR-DJPU 06/2026 & data armada CGK.',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Taksonomi generik disetujui tanpa angka kapasitas aktual.',
        },
      }),
      domain: 'vehicle_type',
      name: 'Major Foam Tender (Taksonomi Generik)',
      roleGroup: 'major_foam_tender',
      description: 'Kelas kendaraan pemadam utama untuk agen cair dan busa (tanpa klaim jumlah armada CGK).',
      capacityReferenceNote: 'PENDING_VERIFICATION — kapasitas tangki & discharge rate wajib merujuk dokumen resmi.',
      maintenanceClass: 'heavy_special',
    },
    {
      ...baseMeta({
        recordId: 'ops_veh_synth_02',
        versionGroupId: 'grp_veh_synth_02',
        domain: 'vehicle_type',
        code: 'VHT-RIV-GEN',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Taksonomi generik kendaraan intervensi cepat (tanpa spesifikasi nyata CGK).',
        approvalStatus: 'draft',
      }),
      domain: 'vehicle_type',
      name: 'Rapid Intervention Vehicle (Generik)',
      roleGroup: 'rapid_intervention',
      description: 'Kelas kendaraan respons awal bermobilitas tinggi untuk akses cepat.',
      capacityReferenceNote: 'PENDING_INTERNAL_CGK_SOURCE',
      maintenanceClass: 'medium_tactical',
    },
    {
      ...baseMeta({
        recordId: 'ops_eqp_synth_01',
        versionGroupId: 'grp_eqp_synth_01',
        domain: 'equipment_class',
        code: 'EQC-SCBA-GEN',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Kelas peralatan pernapasan generik (bukan inventaris aktual CGK).',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui sebagai referensi taksonomi sintetis.',
        },
      }),
      domain: 'equipment_class',
      name: 'Self-Contained Breathing Apparatus (SCBA)',
      equipmentGroup: 'breathing_apparatus',
      description: 'Kelas peralatan pelindung pernapasan untuk operasi penyelamatan di area berasap.',
      inspectionCycleNote: 'PENDING_INTERNAL_CGK_SOURCE — interval uji mengikuti SOP resmi & manual pabrikan.',
      requiresCalibration: true,
    },
    {
      ...baseMeta({
        recordId: 'ops_agn_synth_01',
        versionGroupId: 'grp_agn_synth_01',
        domain: 'agent_type',
        code: 'AGN-FOAM-PRINCIPAL',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Merujuk konsep principal extinguishing agent; nilai liter/performa menunggu PR-DJPU 06/2026 & Doc 9137 Part 1.',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui tanpa parameter kuantitatif regulasi (PENDING_VERIFICATION).',
        },
      }),
      domain: 'agent_type',
      name: 'Konsentrat Busa (Principal Agent — Generik)',
      agentCategory: 'principal_foam',
      unitOfMeasure: 'liter',
      standardReferenceNote: 'PENDING_VERIFICATION — dilarang menetapkan volume/level performa tanpa PDF resmi.',
      tracksExpiryDate: true,
      tracksQualityTest: true,
    },
    {
      ...baseMeta({
        recordId: 'ops_agn_synth_02',
        versionGroupId: 'grp_agn_synth_02',
        domain: 'agent_type',
        code: 'AGN-COMP-POWDER',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Merujuk konsep complementary extinguishing agent (tanpa spesifikasi kg aktual).',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui sebagai kelas referensi sintetis.',
        },
      }),
      domain: 'agent_type',
      name: 'Bahan Pemadam Pelengkap (Complementary — Generik)',
      agentCategory: 'complementary',
      unitOfMeasure: 'kilogram',
      standardReferenceNote: 'PENDING_VERIFICATION — merujuk PR-DJPU 06/2026 & ICAO Doc 9137 Part 1.',
      tracksExpiryDate: true,
      tracksQualityTest: true,
    },
    {
      ...baseMeta({
        recordId: 'ops_svc_synth_01',
        versionGroupId: 'grp_svc_synth_01',
        domain: 'serviceability_code',
        code: 'SVC-SERV',
        confidentialityLevel: 'L1_PUBLIC',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Kode kelaikan standar sintetis untuk modul operasional.',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui untuk referensi kelaikan sintetis.',
        },
      }),
      domain: 'serviceability_code',
      label: 'Serviceable (Siap Operasi)',
      readinessImpact: 'full',
      description: 'Aset memenuhi persyaratan pemeriksaan operasional yang berlaku dan siap digunakan.',
      requiresSupervisorAck: false,
      triggersRemissionCheck: false,
    },
    {
      ...baseMeta({
        recordId: 'ops_svc_synth_02',
        versionGroupId: 'grp_svc_synth_02',
        domain: 'serviceability_code',
        code: 'SVC-UOS',
        confidentialityLevel: 'L1_PUBLIC',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Kode status tidak siap operasi untuk memicu evaluasi kategori (Inc. 08).',
        approvalStatus: 'approved',
        reviewer: {
          uid: 'usr_synth_checker',
          name: 'Kepala Departemen Sintetis (Checker)',
          comment: 'Disetujui dengan tanda pemicu evaluasi kategori.',
        },
      }),
      domain: 'serviceability_code',
      label: 'Unserviceable / Out of Service',
      readinessImpact: 'unavailable',
      description: 'Aset tidak dapat digunakan untuk layanan operasional hingga RTS diverifikasi independen.',
      requiresSupervisorAck: true,
      triggersRemissionCheck: true,
    },
    {
      ...baseMeta({
        recordId: 'ops_cc_synth_01',
        versionGroupId: 'grp_cc_synth_01',
        domain: 'cost_center',
        code: 'CC-OPS-MAINT-01',
        confidentialityLevel: 'L2_INTERNAL',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Kode pusat biaya sintetis — bukan kode COA/ERP aktual PT API.',
        approvalStatus: 'draft',
      }),
      domain: 'cost_center',
      name: 'Pusat Biaya Pemeliharaan Armada [SYNTHETIC]',
      budgetCategory: 'maintenance',
      fiscalScopeNote: 'NON-AKTUAL — menunggu pemetaan resmi divisi perencanaan & keuangan.',
      activeFlag: true,
    },
  ];
}
