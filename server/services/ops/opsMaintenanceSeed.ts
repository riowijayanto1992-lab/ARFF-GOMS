/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Deterministic SYNTHETIC Seed Data for Inspection & Maintenance Management.
 *
 * STRICT DATA HONESTY:
 * - Zero fabricated maintenance intervals (officialIntervalDays is strictly null).
 * - Zero official checklists (checklistOrigin is SYNTHETIC_PLACEHOLDER).
 * - Zero duplicated Inc. 03/04 defect records (Work Orders link by canonical sourceDefectId).
 */
import {
  OPS_MAINTENANCE_SCHEMA_VERSION,
  OPS_MAINTENANCE_SYNTHETIC_BANNER,
  type OpsDowntimeLog,
  type OpsFunctionalTestRecord,
  type OpsInspectionRecord,
  type OpsMaintenanceAuditEnvelope,
  type OpsMaintenanceScheduleRecord,
  type OpsRtsVerificationRecord,
  type OpsWorkOrderRecord,
} from '../../../shared/opsMaintenance.ts';

const SEED_TIME = '2026-12-30T07:00:00.000Z';
export const OPS_MAINTENANCE_SEED_REFERENCE_DATE = '2026-12-30';

function envBase(params: {
  recordId: string;
  versionGroupId: string;
  confidentialityLevel: OpsMaintenanceAuditEnvelope['confidentialityLevel'];
  sourceReferenceNote: string;
  approvalStatus: OpsMaintenanceAuditEnvelope['approvalStatus'];
  reviewer?: { uid: string; name: string; comment: string };
}): OpsMaintenanceAuditEnvelope {
  return {
    recordId: params.recordId,
    versionGroupId: params.versionGroupId,
    schemaVersion: OPS_MAINTENANCE_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: params.confidentialityLevel,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: params.sourceReferenceNote,
    syntheticBanner: OPS_MAINTENANCE_SYNTHETIC_BANNER,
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

export function buildSyntheticScheduleSeed(): OpsMaintenanceScheduleRecord[] {
  const checker = {
    uid: 'usr_synth_checker',
    name: 'Kepala Departemen Sintetis (Checker)',
    comment: 'Jadwal placeholder disetujui tanpa klaim interval resmi CGK.',
  };

  return [
    {
      ...envBase({
        recordId: 'sch_synth_01',
        versionGroupId: 'grp_sch_01',
        confidentialityLevel: 'L2_INTERNAL',
        sourceReferenceNote: 'Placeholder jadwal preventif armada SYN-FLT-01 (Inc. 03 read-only).',
        approvalStatus: 'approved',
        reviewer: checker,
      }),
      scheduleCode: 'SCH-SYN-FLT01',
      title: 'Pemeriksaan Preventif Armada [SYNTHETIC PLACEHOLDER]',
      assetKind: 'vehicle',
      assetRecordId: 'veh_synth_01',
      assetLabel: 'SYN-FLT-01',
      stationCode: 'STA-SYNTH-MAIN',
      maintenanceKind: 'preventive',
      nextDueDatePlaceholder: '2027-01-15',
      officialIntervalDays: null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistPlaceholderNote: 'PENDING_INTERNAL_CGK_SOURCE — checklist resmi belum diverifikasi.',
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
    },
    {
      ...envBase({
        recordId: 'sch_synth_02',
        versionGroupId: 'grp_sch_02',
        confidentialityLevel: 'L2_INTERNAL',
        sourceReferenceNote: 'Placeholder jadwal uji berkala SCBA (Inc. 04 read-only).',
        approvalStatus: 'approved',
        reviewer: checker,
      }),
      scheduleCode: 'SCH-SYN-SCBA01',
      title: 'Uji Berkala SCBA [SYNTHETIC PLACEHOLDER]',
      assetKind: 'equipment',
      assetRecordId: 'eqp_synth_01',
      assetLabel: 'EQP-SYN-SCBA-01',
      stationCode: 'STA-SYNTH-MAIN',
      maintenanceKind: 'preventive',
      nextDueDatePlaceholder: '2027-05-15',
      officialIntervalDays: null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistPlaceholderNote: 'PENDING_INTERNAL_CGK_SOURCE — interval mengikuti manual pabrikan terverifikasi.',
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
    },
    {
      ...envBase({
        recordId: 'sch_synth_03',
        versionGroupId: 'grp_sch_03',
        confidentialityLevel: 'L3_RESTRICTED',
        sourceReferenceNote: 'Jadwal terbatas L3 untuk unit pos komando sintetis.',
        approvalStatus: 'in_review',
      }),
      scheduleCode: 'SCH-SYN-CMD-L3',
      title: 'Jadwal Uji Termal Pos Komando [SYNTHETIC L3]',
      assetKind: 'equipment',
      assetRecordId: 'eqp_synth_05',
      assetLabel: 'EQP-SYN-THM-L3',
      stationCode: 'STA-SYNTH-CMD',
      maintenanceKind: 'preventive',
      nextDueDatePlaceholder: '2027-04-30',
      officialIntervalDays: null,
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistPlaceholderNote: 'Akses terbatas L3_RESTRICTED.',
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
    },
  ];
}

export function buildSyntheticInspectionSeed(): OpsInspectionRecord[] {
  return [
    {
      inspectionId: 'ins_synth_01',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      inspectionType: 'daily',
      assetKind: 'vehicle',
      assetRecordId: 'veh_synth_01',
      assetLabel: 'SYN-FLT-01',
      stationCode: 'STA-SYNTH-MAIN',
      inspectedDate: '2026-12-30',
      checklistOrigin: 'SYNTHETIC_PLACEHOLDER',
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      checklistItems: [
        { itemCode: 'CHK-SYN-01', label: 'Pemeriksaan visual umum [PLACEHOLDER]', result: 'ok', note: 'Baik (sintetis).' },
        { itemCode: 'CHK-SYN-02', label: 'Pemeriksaan sistem kelistrikan dasar [PLACEHOLDER]', result: 'ok', note: 'Normal (sintetis).' },
      ],
      outcome: 'pass',
      inspectorPersonnelId: 'per_synth_01',
      inspectorUid: 'usr_synth_maker',
      inspectorName: 'Penyelia Sintetis (Maker)',
      linkedWorkOrderId: null,
      note: 'Inspeksi harian sintetis lulus tanpa temuan.',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      recordedAt: SEED_TIME,
    },
  ];
}

export function buildSyntheticWorkOrderSeed(): OpsWorkOrderRecord[] {
  return [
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
      summary: 'Perbaikan korektif pompa mengacu defek kanonis Inc. 03 (def_synth_01).',
      assignedTechnicianPersonnelId: 'per_synth_02',
      externalRefAvis: 'AVIS-WO-SYN-01',
      sparePartsRefWhms: 'WHMS-PRT-SYN-01',
      downtimeLogId: 'dwt_synth_01',
      rtsVerificationId: 'rts_synth_01',
      createdByUid: 'usr_synth_maker',
      createdByName: 'Penyelia Sintetis (Maker)',
      createdAt: '2026-12-29T08:00:00.000Z',
      completedByUid: 'usr_synth_tech',
      completedByName: 'Teknisi Sintetis',
      completedAt: '2026-12-30T06:00:00.000Z',
      completionNote: 'Perbaikan fisik selesai dalam simulasi — menunggu verifikasi independen RTS.',
      updatedAt: SEED_TIME,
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
      summary: 'Tindak lanjut karantina segel hidraulik mengacu defek kanonis Inc. 04 (edf_synth_01).',
      assignedTechnicianPersonnelId: 'per_synth_03',
      externalRefAvis: null,
      sparePartsRefWhms: 'WHMS-PRT-SYN-02',
      downtimeLogId: 'dwt_synth_02',
      rtsVerificationId: null,
      createdByUid: 'usr_synth_maker',
      createdByName: 'Penyelia Sintetis (Maker)',
      createdAt: '2026-12-29T10:00:00.000Z',
      completedByUid: null,
      completedByName: null,
      completedAt: null,
      completionNote: '',
      updatedAt: SEED_TIME,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticFunctionalTestSeed(): OpsFunctionalTestRecord[] {
  return [
    {
      testId: 'ft_synth_01',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      testKind: 'calibration',
      assetKind: 'equipment',
      assetRecordId: 'eqp_synth_01',
      assetLabel: 'EQP-SYN-SCBA-01',
      stationCode: 'STA-SYNTH-MAIN',
      performedDate: '2026-11-15',
      nextDueDatePlaceholder: '2027-05-15',
      intervalPolicyStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      outcome: 'pass',
      measurementNote: 'Hasil uji sintetis dalam rentang placeholder.',
      standardReferenceNote: 'PENDING_REGULATORY_BASELINE — bukan sertifikat kalibrasi resmi.',
      performedByUid: 'usr_synth_tech',
      performedByName: 'Teknisi Sintetis',
      linkedWorkOrderId: null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      recordedAt: SEED_TIME,
    },
  ];
}

export function buildSyntheticDowntimeSeed(): OpsDowntimeLog[] {
  return [
    {
      downtimeId: 'dwt_synth_01',
      airportCode: 'CGK',
      assetKind: 'vehicle',
      assetRecordId: 'veh_synth_02',
      assetLabel: 'SYN-FLT-02',
      stationCode: 'STA-SYNTH-MAIN',
      workOrderId: 'wo_synth_01',
      reason: 'Downtime simulasi akibat defek pompa Inc. 03 (def_synth_01).',
      startedAt: '2026-12-29T08:00:00.000Z',
      endedAt: null,
      durationHours: 23,
      recordedByUid: 'usr_synth_maker',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    {
      downtimeId: 'dwt_synth_02',
      airportCode: 'CGK',
      assetKind: 'equipment',
      assetRecordId: 'eqp_synth_03',
      assetLabel: 'EQP-SYN-RSC-01',
      stationCode: 'STA-SYNTH-MAIN',
      workOrderId: 'wo_synth_02',
      reason: 'Karantina alat penyelamatan Inc. 04 (edf_synth_01).',
      startedAt: '2026-12-29T10:00:00.000Z',
      endedAt: null,
      durationHours: 21,
      recordedByUid: 'usr_synth_maker',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticRtsSeed(): OpsRtsVerificationRecord[] {
  return [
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
      requestNote: 'Pengajuan RTS sintetis — menunggu penutupan defek kanonis Inc. 03 dan verifikasi independen.',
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
}
