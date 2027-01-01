/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Deterministic Local Synthetic Seed for Operational Activity & Daily Reporting.
 *
 * STRICT CONSTRAINTS:
 * - ZERO fabricated actual CGK activities, incidents, or statistics.
 * - Carried readiness status stays strictly INDETERMINATE — PENDING_REGULATORY_BASELINE.
 * - Deviation references canonical Inc. 03 defect ID (def_synth_01) without duplication.
 */
import crypto from 'node:crypto';
import {
  OPS_REPORTING_SCHEMA_VERSION,
  OPS_REPORTING_SYNTHETIC_BANNER,
  type OpsDailyLogbookEntry,
  type OpsOperationalDeviationRecord,
  type OpsOperationalReportRecord,
  type OpsShiftHandoverRecord,
} from '../../../shared/opsReporting.ts';

export const OPS_REPORTING_SEED_REFERENCE_DATE = '2026-12-30';

function sha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) out[k] = sortKeys(obj[k]);
      return out;
    }
    return v;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(value))).digest('hex');
}

export function buildSyntheticLogbookSeed(): OpsDailyLogbookEntry[] {
  const ts = '2026-12-30T06:00:00.000Z';
  return [
    {
      entryId: 'log_synth_01',
      entryCode: 'LOG-SYN-001',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      logDate: OPS_REPORTING_SEED_REFERENCE_DATE,
      logTime: '06:00',
      stationCode: 'STA-SYNTH-MAIN',
      shiftCode: 'PAGI',
      category: 'standby_check',
      summary: 'Simulasi pencatatan pemeriksaan siaga awal shift (bukan aktivitas aktual CGK).',
      linkedVehicleRecordId: 'veh_synth_01',
      linkedEquipmentRecordId: 'eqp_synth_01',
      linkedWorkOrderId: null,
      recordedByUid: 'usr_synth_maker',
      recordedByName: 'Supervisor Sintetis (Seed)',
      recordedAt: ts,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    {
      entryId: 'log_synth_02',
      entryCode: 'LOG-SYN-002',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      logDate: OPS_REPORTING_SEED_REFERENCE_DATE,
      logTime: '07:15',
      stationCode: 'STA-SYNTH-MAIN',
      shiftCode: 'PAGI',
      category: 'comms_check',
      summary: 'Simulasi uji fungsi radio komunikasi stasiun (placeholder sintetis).',
      linkedVehicleRecordId: null,
      linkedEquipmentRecordId: null,
      linkedWorkOrderId: null,
      recordedByUid: 'usr_synth_officer',
      recordedByName: 'Operational Officer Sintetis (Seed)',
      recordedAt: '2026-12-30T07:15:00.000Z',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    {
      entryId: 'log_synth_l3',
      entryCode: 'LOG-SYN-L3',
      airportCode: 'CGK',
      confidentialityLevel: 'L3_RESTRICTED',
      logDate: OPS_REPORTING_SEED_REFERENCE_DATE,
      logTime: '08:00',
      stationCode: 'STA-SYNTH-MAIN',
      shiftCode: 'PAGI',
      category: 'deviation_note',
      summary: 'Catatan koordinasi terbatas sintetis (hanya untuk peran restricted_read).',
      linkedVehicleRecordId: 'veh_synth_02',
      linkedEquipmentRecordId: null,
      linkedWorkOrderId: 'wo_synth_01',
      recordedByUid: 'usr_synth_maker',
      recordedByName: 'Supervisor Sintetis (Seed)',
      recordedAt: '2026-12-30T08:00:00.000Z',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticDeviationSeed(): OpsOperationalDeviationRecord[] {
  return [
    {
      deviationId: 'dev_synth_01',
      deviationCode: 'DEV-SYN-001',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      stationCode: 'STA-SYNTH-MAIN',
      occurredDate: OPS_REPORTING_SEED_REFERENCE_DATE,
      severity: 'critical',
      status: 'open',
      summary:
        'Referensi deviasi sintetis atas defek kanonis armada Inc. 03 (def_synth_01) — tanpa duplikasi register defek.',
      linkedSourceModule: 'INC03_FLEET',
      linkedSourceRecordId: 'def_synth_01',
      reportedByUid: 'usr_synth_maker',
      reportedByName: 'Supervisor Sintetis (Seed)',
      reportedAt: '2026-12-30T06:30:00.000Z',
      verifiedByUid: null,
      verifiedByName: null,
      verifiedAt: null,
      verificationComment: '',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticHandoverSeed(): OpsShiftHandoverRecord[] {
  return [
    {
      handoverId: 'hnd_synth_01',
      handoverCode: 'HND-SYN-001',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      handoverDate: OPS_REPORTING_SEED_REFERENCE_DATE,
      stationCode: 'STA-SYNTH-MAIN',
      outgoingShiftCode: 'PAGI',
      incomingShiftCode: 'SIANG',
      handedOverByUid: 'usr_synth_maker',
      handedOverByName: 'Supervisor Sintetis (Seed)',
      handedOverAt: '2026-12-30T14:00:00.000Z',
      outgoingSummary:
        'Simulasi serah terima shift: meneruskan status INDETERMINATE dan 1 deviasi sintetis terbuka.',
      inheritedReadinessStatus: 'INDETERMINATE',
      inheritedReadinessReason: 'PENDING_REGULATORY_BASELINE',
      openDeviationsCount: 1,
      pendingRtsCount: 1,
      status: 'pending_takeover',
      acceptedByUid: null,
      acceptedByName: null,
      acceptedAt: null,
      takeoverComment: '',
      snapshotSha256: null,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
  ];
}

export function buildSyntheticReportSeed(): OpsOperationalReportRecord[] {
  const ts = '2026-12-30T14:30:00.000Z';
  const base: Omit<OpsOperationalReportRecord, 'snapshotSha256'> = {
    recordId: 'rpt_synth_daily_01',
    versionGroupId: 'rptgrp_synth_daily_01',
    schemaVersion: OPS_REPORTING_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
    sourceReferenceNote: 'Snapshot sintetis Inc. 01–06 (bukan laporan/statistik aktual CGK).',
    syntheticBanner: OPS_REPORTING_SYNTHETIC_BANNER,
    approvalStatus: 'approved',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Supervisor Sintetis (Seed)',
    submittedByUid: 'usr_synth_maker',
    submittedAt: ts,
    reviewedByUid: 'usr_synth_checker',
    reviewedByName: 'Department Head Sintetis (Seed)',
    reviewedAt: ts,
    reviewComment: 'Snapshot harian sintetis disahkan immutable dengan status INDETERMINATE.',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: ts,
    updatedAt: ts,
    reportCode: 'RPT-SYN-D-001',
    title: 'Laporan Operasional Harian Sintetis (Placeholder)',
    reportPeriodType: 'daily',
    reportKind: 'consolidated_period',
    periodKey: OPS_REPORTING_SEED_REFERENCE_DATE,
    stationCode: 'STA-SYNTH-MAIN',
    shiftCode: 'PAGI',
    readinessStatusCarriedOver: 'INDETERMINATE',
    readinessOverrideAttemptBlocked: false,
    isOfficialCategoryDeclaration: false,
    isActualCompliance: false,
    narrativeNote:
      'Laporan placeholder sintetis: tidak mengubah INDETERMINATE menjadi READY dan bukan data aktual CGK.',
    snapshot: {
      personnelVehicleSummary: {
        totalPersonnel: 4,
        eligiblePersonnel: 2,
        ineligiblePersonnel: 2,
        unverifiedLicenses: 1,
        totalVehicles: 2,
        readyVehicles: 1,
        excludedVehicles: 1,
      },
      equipmentAgentSummary: {
        totalEquipment: 2,
        readyEquipment: 1,
        excludedEquipment: 1,
        bulkWaterLiters: 5000,
        bulkFoamLiters: 400,
        bulkDryChemicalKg: 0,
        doubleCountingPreventedCount: 1,
        excludedAgentBatches: 2,
      },
      maintenanceSummary: {
        federatedOpenDefects: 2,
        pendingRtsCount: 1,
        heldPendingRtsAssets: 1,
        failedInspectionsCount: 0,
        failedFunctionalTestsCount: 0,
      },
      stationActivityCount: 2,
      logbookEntryIds: ['log_synth_01', 'log_synth_02'],
      deviationIds: ['dev_synth_01'],
      handoverIds: ['hnd_synth_01'],
      inc06AssessmentReasonCode: 'PENDING_REGULATORY_BASELINE',
      inc06ReferenceSha256: null,
    },
  };

  const hashPayload = {
    reportCode: base.reportCode,
    title: base.title,
    reportPeriodType: base.reportPeriodType,
    reportKind: base.reportKind,
    periodKey: base.periodKey,
    airportCode: base.airportCode,
    stationCode: base.stationCode,
    readinessStatusCarriedOver: base.readinessStatusCarriedOver,
    version: base.version,
    snapshot: base.snapshot,
  };

  return [{ ...base, snapshotSha256: sha256(hashPayload) }];
}
