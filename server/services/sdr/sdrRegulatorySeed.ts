/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Deterministic Local Synthetic Seed for 5-Tier Regulatory Knowledge Architecture.
 *
 * STRICT CONSTRAINTS:
 * - ZERO fabricated actual regulatory article texts or internal CGK documents.
 * - Airport internal CGK record stays explicitly `internalCgkBlocked: true` (`OD-SDR-07`).
 * - Demonstrates all 5 tiers, normative distinctions, 5 relationship types, & clause traceability.
 */
import crypto from 'node:crypto';
import {
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  SDR_REGULATORY_SCHEMA_VERSION,
  computeClauseEligibility,
  getTierDefinition,
  type SdrRegulatoryClause,
  type SdrRegulatoryRecord,
  type SdrRegulatoryRelationshipRecord,
} from '../../../shared/sdrRegulatoryArchitecture.ts';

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

export function sdrRecordHashPayload(rec: SdrRegulatoryRecord) {
  return {
    tier: rec.tier,
    normativeNature: rec.normativeNature,
    documentNumber: rec.documentNumber,
    title: rec.title,
    issuingAuthority: rec.issuingAuthority,
    effectiveDate: rec.effectiveDate,
    lifecycleStatus: rec.lifecycleStatus,
    validityStatus: rec.validityStatus,
    version: rec.version,
    versionNumber: rec.versionNumber,
    officialSourceUrl: rec.officialSourceUrl,
    internalCgkBlocked: rec.internalCgkBlocked,
  };
}

export function buildSdrRegulatorySeed(): {
  records: SdrRegulatoryRecord[];
  relationships: SdrRegulatoryRelationshipRecord[];
  clauses: SdrRegulatoryClause[];
} {
  const ts = '2026-12-31T04:00:00.000Z';

  const makeRec = (
    r: Omit<
      SdrRegulatoryRecord,
      | 'schemaVersion'
      | 'airportCode'
      | 'mappedDocumentGroup'
      | 'legalBindingOrder'
      | 'version'
      | 'previousVersionId'
      | 'restoredFromVersionId'
      | 'isLatestVersion'
      | 'isInternalCgkDocument'
      | 'dataOrigin'
      | 'sha256Checksum'
      | 'createdAt'
      | 'updatedAt'
    >
  ): SdrRegulatoryRecord => {
    const def = getTierDefinition(r.tier);
    const base: SdrRegulatoryRecord = {
      ...r,
      schemaVersion: SDR_REGULATORY_SCHEMA_VERSION,
      airportCode: 'CGK',
      mappedDocumentGroup: def.mappedDocumentGroups[0],
      legalBindingOrder: def.legalBindingOrder,
      version: 1,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      isInternalCgkDocument: false,
      dataOrigin: 'SYNTHETIC',
      sha256Checksum: null,
      createdAt: ts,
      updatedAt: ts,
    };
    return { ...base, sha256Checksum: sha256(sdrRecordHashPayload(base)) };
  };

  const records: SdrRegulatoryRecord[] = [
    makeRec({
      recordId: 'sdr_reg_int_annex14',
      versionGroupId: 'sdrgrp_int_annex14',
      tier: 'international_references',
      legacyCategory: 'icao_annexes',
      normativeNature: 'MANDATORY_STANDARD',
      documentNumber: 'ICAO-ANNEX-14-VOL1-SYN',
      title: 'Placeholder Standar Internasional Aerodromes (ARFF Reference)',
      issuingAuthority: 'ICAO (Synthetic Placeholder)',
      publicationDate: '2026-01-01',
      effectiveDate: '2026-01-01',
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'ICAO Official Store / Portal (Passive Metadata Only)',
      officialSourceUrl: 'https://www.icao.int/safety/pages/annexes.aspx',
      confidentialityLevel: 'L1_PUBLIC',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Placeholder metadata standar internasional; bukan kutipan pasal resmi ICAO.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Disahkan sebagai placeholder sintetis SDR-01.',
    }),
    makeRec({
      recordId: 'sdr_reg_int_doc9137',
      versionGroupId: 'sdrgrp_int_doc9137',
      tier: 'international_references',
      legacyCategory: 'icao_documents',
      normativeNature: 'GUIDANCE_MATERIAL',
      documentNumber: 'ICAO-DOC-9137-P1-SYN',
      title: 'Placeholder Airport Services Manual — Rescue & Fire Fighting (Guidance)',
      issuingAuthority: 'ICAO (Synthetic Placeholder)',
      publicationDate: '2026-01-01',
      effectiveDate: '2026-01-01',
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'ICAO Publications Catalog (Passive Metadata Only)',
      officialSourceUrl: 'https://www.icao.int/publications/pages/default.aspx',
      confidentialityLevel: 'L1_PUBLIC',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Dibedakan tegas sebagai GUIDANCE_MATERIAL, bukan hukum mengikat.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Disahkan sebagai guidance placeholder sintetis.',
    }),
    makeRec({
      recordId: 'sdr_reg_nat_pr06',
      versionGroupId: 'sdrgrp_nat_pr06',
      tier: 'national_regulations',
      legacyCategory: 'ketentuan_regulator',
      normativeNature: 'BINDING_LAW',
      documentNumber: 'PR-DJPU-06-2026-SYN',
      title: 'Placeholder Regulasi Nasional Teknis PKP-PK (Menunggu Verifikasi Resmi)',
      issuingAuthority: 'DJPU Kemenhub (Synthetic Placeholder)',
      publicationDate: '2026-02-01',
      effectiveDate: '2026-03-01',
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'JDIH DJPU Kemenhub (Passive Metadata Only)',
      officialSourceUrl: 'https://hubud.dephub.go.id/',
      confidentialityLevel: 'L1_PUBLIC',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Placeholder hukum nasional mengikat; sinkronisasi pasal resmi tetap melalui REG-SYNC-01.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Disahkan untuk simulasi relasi & traceability.',
    }),
    makeRec({
      recordId: 'sdr_reg_nat_legacy',
      versionGroupId: 'sdrgrp_nat_legacy',
      tier: 'national_regulations',
      legacyCategory: 'ketentuan_regulator',
      normativeNature: 'BINDING_LAW',
      documentNumber: 'KP-LEGACY-PKPPK-SYN',
      title: 'Placeholder Ketentuan Lama (Superseded Historical)',
      issuingAuthority: 'DJPU Kemenhub (Synthetic Placeholder)',
      publicationDate: '2018-01-01',
      effectiveDate: '2018-02-01',
      lifecycleStatus: 'SUPERSEDED',
      validityStatus: 'SUPERSEDED',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'Arsip Regulator (Passive Metadata Only)',
      officialSourceUrl: 'https://hubud.dephub.go.id/',
      confidentialityLevel: 'L2_INTERNAL',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Status historis SUPERSEDED — tidak boleh muncul sebagai ketentuan aktif di Feed/Studio.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Ditandai SUPERSEDED oleh PR-DJPU-06-2026-SYN.',
    }),
    makeRec({
      recordId: 'sdr_reg_cor_01',
      versionGroupId: 'sdrgrp_cor_01',
      tier: 'corporate_governance',
      legacyCategory: 'peraturan_internal_perusahaan',
      normativeNature: 'BINDING_LAW',
      documentNumber: 'COR-GOV-ARFF-SYN-001',
      title: 'Placeholder Pedoman Tata Kelola Pengetahuan & Keselamatan Korporat',
      issuingAuthority: 'Corporate Governance (Synthetic Placeholder)',
      publicationDate: '2026-04-01',
      effectiveDate: '2026-04-15',
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'Portal Kebijakan Internal (Passive Placeholder)',
      officialSourceUrl: 'https://example.invalid/corporate-policy-placeholder',
      confidentialityLevel: 'L2_INTERNAL',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Placeholder tata kelola korporat non-aktual.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Disahkan sebagai placeholder sintetis.',
    }),
    makeRec({
      recordId: 'sdr_reg_apt_cgk_blocked',
      versionGroupId: 'sdrgrp_apt_cgk_blocked',
      tier: 'airport_documentation',
      legacyCategory: 'supporting_references',
      normativeNature: 'MANDATORY_STANDARD',
      documentNumber: 'APT-CGK-AEP-PENDING-SYN',
      title: 'Placeholder Airport Documentation CGK [BLOCKED — OD-SDR-07]',
      issuingAuthority: 'CGK Local Airport Authority (Placeholder)',
      publicationDate: '2026-05-01',
      effectiveDate: '2026-05-01',
      lifecycleStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      versionNumber: '0.1-SYN',
      officialSourceLabel: 'PENDING_INTERNAL_CGK_SOURCE',
      officialSourceUrl: 'https://example.invalid/internal-cgk-blocked',
      confidentialityLevel: 'L3_RESTRICTED',
      internalCgkBlocked: true,
      verificationStatus: 'PENDING_VERIFICATION',
      summaryNote: 'Dokumen internal CGK tetap BLOCKED sesuai OD-SDR-07 hingga kebijakan L1–L4 & Storage Rules aktif.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
    }),
    makeRec({
      recordId: 'sdr_reg_tec_01',
      versionGroupId: 'sdrgrp_tec_01',
      tier: 'technical_references',
      legacyCategory: 'technical_guidance',
      normativeNature: 'TECHNICAL_REFERENCE',
      documentNumber: 'TEC-ARFF-GUIDE-SYN-001',
      title: 'Placeholder Referensi Teknis Sistem Pemadam & Peralatan',
      issuingAuthority: 'OEM / Technical Committee (Synthetic Placeholder)',
      publicationDate: '2026-05-10',
      effectiveDate: '2026-05-10',
      lifecycleStatus: 'PUBLISHED',
      validityStatus: 'ACTIVE',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'Technical Bulletin Library (Passive Placeholder)',
      officialSourceUrl: 'https://example.invalid/technical-reference-placeholder',
      confidentialityLevel: 'L2_INTERNAL',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Referensi teknis non-hukum untuk materi Daily Knowledge Feed & briefing PPTX.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Disahkan sebagai referensi teknis placeholder.',
    }),
    makeRec({
      recordId: 'sdr_reg_tec_revoked',
      versionGroupId: 'sdrgrp_tec_revoked',
      tier: 'technical_references',
      legacyCategory: 'technical_guidance',
      normativeNature: 'TECHNICAL_REFERENCE',
      documentNumber: 'TEC-BULLETIN-OLD-SYN',
      title: 'Placeholder Buletin Teknis Lama (Revoked)',
      issuingAuthority: 'Technical Committee (Synthetic Placeholder)',
      publicationDate: '2020-01-01',
      effectiveDate: '2020-01-01',
      lifecycleStatus: 'REVOKED',
      validityStatus: 'REVOKED',
      versionNumber: '1.0-SYN',
      officialSourceLabel: 'Arsip Buletin Teknis (Passive Placeholder)',
      officialSourceUrl: 'https://example.invalid/technical-bulletin-old',
      confidentialityLevel: 'L2_INTERNAL',
      internalCgkBlocked: false,
      verificationStatus: 'SYNTHETIC_PLACEHOLDER',
      summaryNote: 'Dicabut (REVOKED) oleh TEC-ARFF-GUIDE-SYN-001 untuk uji relasi revokes.',
      createdByUid: 'usr_sdr_maker',
      createdByName: 'Regulatory Curator Sintetis',
      submittedByUid: 'usr_sdr_maker',
      submittedAt: ts,
      reviewedByUid: 'usr_sdr_checker',
      reviewedByName: 'Department Head Sintetis',
      reviewedAt: ts,
      reviewComment: 'Dicabut dalam simulasi SDR-01.',
    }),
  ];

  const makeRel = (
    relationshipId: string,
    source: SdrRegulatoryRecord,
    target: SdrRegulatoryRecord,
    relationshipType: SdrRegulatoryRelationshipRecord['relationshipType'],
    evidenceNote: string,
    isInverseAutoGenerated = false
  ): SdrRegulatoryRelationshipRecord => ({
    relationshipId,
    airportCode: 'CGK',
    sourceRecordId: source.recordId,
    sourceDocumentNumber: source.documentNumber,
    targetRecordId: target.recordId,
    targetDocumentNumber: target.documentNumber,
    relationshipType,
    evidenceNote,
    isInverseAutoGenerated,
    validationState: 'VALIDATED',
    createdByUid: 'usr_sdr_checker',
    createdAt: ts,
  });

  const [annex14, doc9137, pr06, legacy, cor01, , tec01, tecRevoked] = records;

  const relationships: SdrRegulatoryRelationshipRecord[] = [
    makeRel('sdrrel_01', pr06, annex14, 'IMPLEMENTS', 'Simulasi relasi: regulasi nasional mengimplementasikan standar internasional.'),
    makeRel('sdrrel_02', cor01, pr06, 'REFERENCES', 'Simulasi relasi: kebijakan korporat merujuk regulasi nasional.'),
    makeRel('sdrrel_03', pr06, legacy, 'SUPERSEDES', 'Simulasi relasi: ketentuan baru menggantikan ketentuan lama.'),
    makeRel('sdrrel_04', legacy, pr06, 'SUPERSEDED_BY', 'Relasi invers otomatis.', true),
    makeRel('sdrrel_05', tec01, doc9137, 'AMENDS', 'Simulasi relasi: referensi teknis menambahkan penyesuaian guidance lokal.'),
    makeRel('sdrrel_06', doc9137, tec01, 'AMENDED_BY', 'Relasi invers otomatis.', true),
    makeRel('sdrrel_07', tec01, tecRevoked, 'REVOKES', 'Simulasi relasi: referensi baru mencabut buletin teknis lama.'),
    makeRel('sdrrel_08', tecRevoked, tec01, 'REVOKED_BY', 'Relasi invers otomatis.', true),
  ];

  const makeClause = (
    clauseId: string,
    rec: SdrRegulatoryRecord,
    chapter: string,
    article: string,
    paragraph: string,
    pageNumber: number,
    clauseText: string
  ): SdrRegulatoryClause => {
    const isHistorical =
      rec.validityStatus === 'SUPERSEDED' || rec.validityStatus === 'REVOKED';
    return {
      clauseId,
      recordId: rec.recordId,
      versionGroupId: rec.versionGroupId,
      version: rec.version,
      documentNumber: rec.documentNumber,
      airportCode: rec.airportCode,
      tier: rec.tier,
      normativeNature: rec.normativeNature,
      confidentialityLevel: rec.confidentialityLevel,
      chapter,
      article,
      paragraph,
      clausePath: `${chapter} > ${article} > ${paragraph}`,
      pageNumber,
      clauseText,
      clauseSha256: sha256({ recordId: rec.recordId, chapter, article, paragraph, clauseText }),
      validityStatus: rec.validityStatus,
      verificationStatus: rec.verificationStatus,
      isHistorical,
      internalCgkBlocked: rec.internalCgkBlocked,
      consumerEligibility: computeClauseEligibility({
        lifecycleStatus: rec.lifecycleStatus,
        validityStatus: rec.validityStatus,
        internalCgkBlocked: rec.internalCgkBlocked,
      }),
      studioFormatsReady: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
      dataOrigin: 'SYNTHETIC',
    };
  };

  const clauses: SdrRegulatoryClause[] = [
    makeClause(
      'sdrcls_annex14_01',
      annex14,
      'Chapter 9 (Placeholder)',
      'Section 9.2 (Placeholder)',
      'Para 9.2.1',
      1,
      'Placeholder klausul standar internasional untuk traceability Feed, RAG, dan PPTX Studio (bukan teks resmi ICAO).'
    ),
    makeClause(
      'sdrcls_doc9137_01',
      doc9137,
      'Chapter 2 (Placeholder)',
      'Section 2.1 (Placeholder)',
      'Para 2.1.1',
      1,
      'Placeholder guidance material untuk referensi pembelajaran mandiri dan Exercise Intelligence (bukan teks resmi ICAO).'
    ),
    makeClause(
      'sdrcls_pr06_01',
      pr06,
      'BAB I (Placeholder)',
      'Pasal 1 (Placeholder)',
      'Ayat (1)',
      1,
      'Placeholder ketentuan nasional mengikat — menunggu verifikasi resmi melalui REG-SYNC-01.'
    ),
    makeClause(
      'sdrcls_legacy_01',
      legacy,
      'BAB I (Placeholder)',
      'Pasal 1 (Placeholder)',
      'Ayat (1)',
      1,
      'Placeholder klausul historis SUPERSEDED — hanya boleh diakses sebagai perbandingan historis.'
    ),
    makeClause(
      'sdrcls_cor_01',
      cor01,
      'BAGIAN A (Placeholder)',
      'Butir 1 (Placeholder)',
      'Sub-butir (a)',
      1,
      'Placeholder tata kelola korporat untuk traceability dokumen kajian DOCX & paparan PPTX.'
    ),
    makeClause(
      'sdrcls_apt_blocked_01',
      records[5],
      'BAGIAN LOKAL (BLOCKED)',
      'Pasal Lokal (BLOCKED)',
      'Ayat (1)',
      1,
      'Konten internal CGK diblokir (OD-SDR-07) — tidak diindeks ke Feed, RAG, Studio, atau Exercise.'
    ),
    makeClause(
      'sdrcls_tec_01',
      tec01,
      'Bagian 3 (Placeholder)',
      'Sub-bagian 3.1 (Placeholder)',
      'Poin 1',
      1,
      'Placeholder referensi teknis untuk kartu micro-learning Daily Knowledge Feed & briefing PPTX.'
    ),
  ];

  return { records, relationships, clauses };
}
