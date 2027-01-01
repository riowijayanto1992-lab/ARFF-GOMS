/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Deterministic Local Synthetic Seed for Resource & Budget Planning.
 *
 * STRICT CONSTRAINTS:
 * - ZERO fabricated actual CGK prices, budgets, realizations, or procurement orders.
 * - Uses strictly non-monetary `SYNTH_UNIT` placeholders (`isVerifiedPrice: false`).
 * - Without verified regulatory baseline, every requirement stays `INDETERMINATE`.
 * - Links read-only to canonical Inc. 01–07 record IDs without duplication.
 */
import crypto from 'node:crypto';
import {
  OPS_BUDGET_SCHEMA_VERSION,
  OPS_BUDGET_SYNTHETIC_BANNER,
  OPS_BUDGET_UNIT_LABEL,
  buildSourceFingerprintKey,
  computePriorityScore,
  type OpsBudgetPlanLine,
  type OpsBudgetRealizationRecord,
} from '../../../shared/opsBudget.ts';

export const OPS_BUDGET_SEED_FISCAL_YEAR = '2027';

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

export function budgetPlanHashPayload(rec: OpsBudgetPlanLine) {
  return {
    planCode: rec.planCode,
    fiscalYear: rec.fiscalYear,
    title: rec.title,
    budgetClass: rec.budgetClass,
    planCategory: rec.planCategory,
    financialStage: rec.financialStage,
    estimatedUnits: rec.estimatedUnits,
    proposedUnits: rec.proposedUnits,
    approvedRkaUnits: rec.approvedRkaUnits,
    baselineStatus: rec.baselineStatus,
    requirementStatus: rec.requirementStatus,
    priorityTier: rec.priorityTier,
    sourceModule: rec.sourceModule,
    sourceRecordId: rec.sourceRecordId,
    sourceFingerprintKey: rec.sourceFingerprintKey,
    version: rec.version,
  };
}

export function buildSyntheticBudgetPlanSeed(): OpsBudgetPlanLine[] {
  const ts = '2026-12-31T01:00:00.000Z';

  const makeLine = (
    overrides: Omit<
      OpsBudgetPlanLine,
      | 'schemaVersion'
      | 'airportCode'
      | 'dataOrigin'
      | 'isOfficialCgkData'
      | 'isActualFinancialTransaction'
      | 'isActualProcurement'
      | 'sourceVerificationStatus'
      | 'syntheticBanner'
      | 'unitLabel'
      | 'isVerifiedPrice'
      | 'baselineStatus'
      | 'requirementStatus'
      | 'version'
      | 'previousVersionId'
      | 'restoredFromVersionId'
      | 'isLatestVersion'
      | 'snapshotSha256'
      | 'sourceFingerprintKey'
      | 'priorityScore'
      | 'inheritedReadinessStatus'
      | 'archivedByUid'
      | 'archivedAt'
      | 'archiveReason'
      | 'createdAt'
      | 'updatedAt'
    >
  ): OpsBudgetPlanLine => {
    const base: OpsBudgetPlanLine = {
      ...overrides,
      schemaVersion: OPS_BUDGET_SCHEMA_VERSION,
      airportCode: 'CGK',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualFinancialTransaction: false,
      isActualProcurement: false,
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      syntheticBanner: OPS_BUDGET_SYNTHETIC_BANNER,
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      isVerifiedPrice: false,
      baselineStatus: 'PENDING_REGULATORY_BASELINE',
      requirementStatus: 'INDETERMINATE',
      version: 1,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      sourceFingerprintKey: buildSourceFingerprintKey({
        fiscalYear: overrides.fiscalYear,
        budgetClass: overrides.budgetClass,
        planCategory: overrides.planCategory,
        sourceModule: overrides.sourceModule,
        sourceRecordId: overrides.sourceRecordId,
        costCenterCode: overrides.costCenterCode,
        planCode: overrides.planCode,
      }),
      priorityScore: computePriorityScore(overrides.priorityTier, 'INDETERMINATE'),
      inheritedReadinessStatus: 'INDETERMINATE',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: ts,
      updatedAt: ts,
    };

    if (base.approvalStatus === 'approved') {
      return { ...base, snapshotSha256: sha256(budgetPlanHashPayload(base)) };
    }
    return base;
  };

  return [
    makeLine({
      recordId: 'bgt_synth_maint_01',
      versionGroupId: 'bgtgrp_synth_maint_01',
      confidentialityLevel: 'L2_INTERNAL',
      sourceReferenceNote: 'Tautan read-only ke Work Order sintetis Inc. 05 (wo_synth_01).',
      approvalStatus: 'approved',
      createdByUid: 'usr_synth_planner',
      createdByName: 'Planning & Budget Officer Sintetis (Seed)',
      submittedByUid: 'usr_synth_planner',
      submittedAt: ts,
      reviewedByUid: 'usr_synth_depthead',
      reviewedByName: 'Department Head Sintetis (Seed)',
      reviewedAt: ts,
      reviewComment: 'RKA sintetis disahkan immutable (satuan non-moneter SYNTH_UNIT).',
      planCode: 'BGT-SYN-2027-001',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      title: 'Placeholder Anggaran Pemeliharaan Korektif (WO Sintetis)',
      budgetClass: 'OPEX',
      planCategory: 'maintenance_budget',
      financialStage: 'approved_rka',
      estimatedUnits: 100,
      proposedUnits: 100,
      approvedRkaUnits: 100,
      priorityTier: 'P1_CRITICAL_SAFETY',
      costCenterCode: 'CC-SYNTH-MNT',
      stationCode: 'STA-SYNTH-MAIN',
      sourceModule: 'INC05_MAINTENANCE',
      sourceRecordId: 'wo_synth_01',
      rationaleNote:
        'Satuan simulasi non-moneter (100 SYNTH_UNIT) untuk menguji RKA vs realisasi; bukan harga/biaya aktual CGK.',
      quantityPlaceholder: null,
    }),
    makeLine({
      recordId: 'bgt_synth_veh_01',
      versionGroupId: 'bgtgrp_synth_veh_01',
      confidentialityLevel: 'L2_INTERNAL',
      sourceReferenceNote: 'Tautan read-only ke armada sintetis Inc. 03 (veh_synth_02).',
      approvalStatus: 'in_review',
      createdByUid: 'usr_synth_planner',
      createdByName: 'Planning & Budget Officer Sintetis (Seed)',
      submittedByUid: 'usr_synth_planner',
      submittedAt: ts,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      planCode: 'BGT-SYN-2027-002',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      title: 'Placeholder Usulan Penggantian Armada (CAPEX Sintetis)',
      budgetClass: 'CAPEX',
      planCategory: 'vehicle_replacement',
      financialStage: 'proposed',
      estimatedUnits: 500,
      proposedUnits: 500,
      approvedRkaUnits: null,
      priorityTier: 'P1_CRITICAL_SAFETY',
      costCenterCode: 'CC-SYNTH-MNT',
      stationCode: 'STA-SYNTH-MAIN',
      sourceModule: 'INC03_FLEET',
      sourceRecordId: 'veh_synth_02',
      rationaleNote:
        'Usulan CAPEX placeholder menunggu baseline teknis & verifikasi harga resmi; bukan estimasi nilai pengadaan CGK.',
      quantityPlaceholder: null,
    }),
    makeLine({
      recordId: 'bgt_synth_agt_01',
      versionGroupId: 'bgtgrp_synth_agt_01',
      confidentialityLevel: 'L2_INTERNAL',
      sourceReferenceNote: 'Tautan read-only ke kesiapan bahan pemadam Inc. 04/06.',
      approvalStatus: 'draft',
      createdByUid: 'usr_synth_planner',
      createdByName: 'Planning & Budget Officer Sintetis (Seed)',
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      planCode: 'BGT-SYN-2027-003',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      title: 'Placeholder Kebutuhan Bahan Pemadam (OPEX Sintetis)',
      budgetClass: 'OPEX',
      planCategory: 'extinguishing_agent',
      financialStage: 'estimate_draft',
      estimatedUnits: 80,
      proposedUnits: null,
      approvedRkaUnits: null,
      priorityTier: 'P2_COMPLIANCE_GAP',
      costCenterCode: 'CC-SYNTH-MNT',
      stationCode: 'STA-SYNTH-MAIN',
      sourceModule: 'INC04_EQUIPMENT_AGENT',
      sourceRecordId: 'batch_synth_foam_exp',
      rationaleNote:
        'Estimasi draf placeholder untuk simulasi kebutuhan bahan pemadam; jumlah riil INDETERMINATE tanpa baseline regulasi.',
      quantityPlaceholder: null,
    }),
    makeLine({
      recordId: 'bgt_synth_per_01',
      versionGroupId: 'bgtgrp_synth_per_01',
      confidentialityLevel: 'L2_INTERNAL',
      sourceReferenceNote: 'Tautan read-only ke kesiapan personel Inc. 02/06.',
      approvalStatus: 'draft',
      createdByUid: 'usr_synth_planner',
      createdByName: 'Planning & Budget Officer Sintetis (Seed)',
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      planCode: 'BGT-SYN-2027-004',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      title: 'Placeholder Perencanaan Kebutuhan Personel Tahunan',
      budgetClass: 'OPEX',
      planCategory: 'personnel_requirement',
      financialStage: 'estimate_draft',
      estimatedUnits: 0,
      proposedUnits: null,
      approvedRkaUnits: null,
      priorityTier: 'P2_COMPLIANCE_GAP',
      costCenterCode: null,
      stationCode: 'STA-SYNTH-MAIN',
      sourceModule: 'INC02_PERSONNEL',
      sourceRecordId: 'per_group_synth_cgk',
      rationaleNote:
        'Kebutuhan jumlah personel berstatus INDETERMINATE (menunggu verifikasi REG-SYNC-01). Nilai 0 SYNTH_UNIT.',
      quantityPlaceholder: null,
    }),
    makeLine({
      recordId: 'bgt_synth_eqp_l3',
      versionGroupId: 'bgtgrp_synth_eqp_l3',
      confidentialityLevel: 'L3_RESTRICTED',
      sourceReferenceNote: 'Tautan read-only terbatas ke peralatan Inc. 04 (eqp_synth_01).',
      approvalStatus: 'draft',
      createdByUid: 'usr_synth_planner',
      createdByName: 'Planning & Budget Officer Sintetis (Seed)',
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      planCode: 'BGT-SYN-2027-L3',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      title: 'Placeholder Penggantian Peralatan Khusus (Terbatas L3)',
      budgetClass: 'CAPEX',
      planCategory: 'equipment_replacement',
      financialStage: 'estimate_draft',
      estimatedUnits: 60,
      proposedUnits: null,
      approvedRkaUnits: null,
      priorityTier: 'P3_LIFECYCLE_REPLACEMENT',
      costCenterCode: 'CC-SYNTH-MNT',
      stationCode: 'STA-SYNTH-MAIN',
      sourceModule: 'INC04_EQUIPMENT_AGENT',
      sourceRecordId: 'eqp_synth_01',
      rationaleNote:
        'Usulan penggantian peralatan sintetis berklasifikasi L3_RESTRICTED untuk uji kontrol kerahasiaan.',
      quantityPlaceholder: null,
    }),
  ];
}

export function buildSyntheticBudgetRealizationSeed(): OpsBudgetRealizationRecord[] {
  const ts = '2026-12-31T01:15:00.000Z';
  return [
    {
      realizationId: 'rlz_synth_01',
      realizationCode: 'RLZ-SYN-2027-001',
      planRecordId: 'bgt_synth_maint_01',
      planVersionGroupId: 'bgtgrp_synth_maint_01',
      planCode: 'BGT-SYN-2027-001',
      fiscalYear: OPS_BUDGET_SEED_FISCAL_YEAR,
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      financialStage: 'realized_synthetic',
      budgetClass: 'OPEX',
      planCategory: 'maintenance_budget',
      unitLabel: OPS_BUDGET_UNIT_LABEL,
      realizedUnits: 40,
      recordedDate: '2026-12-30',
      referenceNote:
        'Simulasi pencatatan realisasi sintetis (40 SYNTH_UNIT dari 100 SYNTH_UNIT RKA) — bukan pembayaran atau pengadaan aktual.',
      verificationStatus: 'verified',
      recordedByUid: 'usr_synth_planner',
      recordedByName: 'Planning & Budget Officer Sintetis (Seed)',
      recordedAt: ts,
      verifiedByUid: 'usr_synth_depthead',
      verifiedByName: 'Department Head Sintetis (Seed)',
      verifiedAt: ts,
      verificationComment: 'Terverifikasi sebagai data sintetis non-transaksi (SoD).',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualFinancialTransaction: false,
      isActualProcurement: false,
    },
  ];
}
