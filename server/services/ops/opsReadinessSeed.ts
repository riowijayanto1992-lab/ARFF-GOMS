/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Deterministic Local Synthetic Seed for ARFF Category Reference Register.
 *
 * STRICT CONSTRAINTS:
 * - ZERO fabricated minimum standards, categories, tank capacities, or actual CGK data.
 * - All threshold fields are strictly `null` (PENDING_REGULATORY_BASELINE).
 * - PR-DJPU 06/2026, ICAO Annex 14, and Doc 9137 Part 1 referenced ONLY as unverified placeholders.
 */
import crypto from 'node:crypto';
import {
  EMPTY_CATEGORY_THRESHOLDS,
  OPS_READINESS_SCHEMA_VERSION,
  OPS_READINESS_SYNTHETIC_BANNER,
  type OpsArffCategoryReferenceRecord,
} from '../../../shared/opsReadiness.ts';

export const OPS_READINESS_SEED_REFERENCE_DATE = '2026-12-30';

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

function finalizeSeedHash(
  rec: Omit<OpsArffCategoryReferenceRecord, 'snapshotSha256'>
): OpsArffCategoryReferenceRecord {
  const payload = {
    categoryRefCode: rec.categoryRefCode,
    title: rec.title,
    targetCategoryLabel: rec.targetCategoryLabel,
    verificationState: rec.verificationState,
    sourceDocumentRef: rec.sourceDocumentRef,
    verifiedClauseRef: rec.verifiedClauseRef,
    thresholds: rec.thresholds,
    airportCode: rec.airportCode,
    confidentialityLevel: rec.confidentialityLevel,
    version: rec.version,
  };
  return { ...rec, snapshotSha256: sha256(payload) };
}

export function buildSyntheticCategoryRefSeed(): OpsArffCategoryReferenceRecord[] {
  const ts = '2026-12-30T00:00:00.000Z';

  const pendingBase = finalizeSeedHash({
    recordId: 'cat_synth_pending_01',
    versionGroupId: 'catgrp_synth_01',
    schemaVersion: OPS_READINESS_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote:
      'Menunggu verifikasi klausul PR-DJPU 06/2026, ICAO Annex 14, dan Doc 9137 Part 1 melalui REG-SYNC-01.',
    syntheticBanner: OPS_READINESS_SYNTHETIC_BANNER,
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
    reviewComment: 'Template placeholder disetujui tanpa ambang rekaan (PENDING_REGULATORY_BASELINE).',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: ts,
    updatedAt: ts,
    categoryRefCode: 'REF-ARFF-CAT-PENDING',
    title: 'Referensi Kategori PKP-PK (Menunggu Baseline Regulasi Terverifikasi)',
    targetCategoryLabel: 'PENDING_REGULATORY_BASELINE',
    verificationState: 'PENDING_REGULATORY_BASELINE',
    sourceDocumentRef: null,
    verifiedClauseRef: null,
    verifiedByRefNote: null,
    thresholds: { ...EMPTY_CATEGORY_THRESHOLDS },
    autoChangesAirportCategory: false,
    notes:
      'Seluruh ambang minimum sengaja null agar engine selalu menghasilkan INDETERMINATE hingga sumber & klausul resmi diverifikasi.',
  });

  const restrictedPlan: OpsArffCategoryReferenceRecord = {
    recordId: 'cat_synth_l3_01',
    versionGroupId: 'catgrp_synth_l3',
    schemaVersion: OPS_READINESS_SCHEMA_VERSION,
    airportCode: 'CGK',
    confidentialityLevel: 'L3_RESTRICTED',
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
    sourceReferenceNote: 'Draf kontinjensi terbatas sintetis — belum terverifikasi.',
    syntheticBanner: OPS_READINESS_SYNTHETIC_BANNER,
    approvalStatus: 'draft',
    version: 1,
    previousVersionId: null,
    restoredFromVersionId: null,
    isLatestVersion: true,
    snapshotSha256: null,
    createdByUid: 'usr_synth_maker',
    createdByName: 'Supervisor Sintetis (Seed)',
    submittedByUid: null,
    submittedAt: null,
    reviewedByUid: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewComment: '',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: ts,
    updatedAt: ts,
    categoryRefCode: 'REF-ARFF-L3-CONTINGENCY',
    title: 'Draf Referensi Remisi Terbatas (L3 Sintetis)',
    targetCategoryLabel: 'PENDING_REGULATORY_BASELINE',
    verificationState: 'PENDING_REGULATORY_BASELINE',
    sourceDocumentRef: null,
    verifiedClauseRef: null,
    verifiedByRefNote: null,
    thresholds: { ...EMPTY_CATEGORY_THRESHOLDS },
    autoChangesAirportCategory: false,
    notes: 'Hanya terlihat oleh peran dengan izin restricted_read; tanpa angka ambang rekaan.',
  };

  return [pendingBase, restrictedPlan];
}
