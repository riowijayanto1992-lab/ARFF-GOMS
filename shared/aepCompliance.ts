/**
 * ARFF CORE — CR-AEP-001 Increment 10
 * Regulatory Compliance Mapping Contracts, Primary-Source Regulatory Register
 * (ICAO, DJPU Kemenhub, UU Nasional), Exercise Compliance Matrix, Gap Analyzer,
 * & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · USD 0.
 *
 * STRICT DATA HONESTY RULE:
 * - Zero fabricated regulations, clauses, amendments, or obligations.
 * - AEP and SOP CGK remain explicitly tagged PENDING_INTERNAL_CGK_SOURCE.
 * - Synthetic exercise data MUST NEVER be counted or marked as actual compliance!
 * - Compliance status MUST be evidence-based and approved by a human reviewer.
 * - Revoked regulation PM 83 Tahun 2017 is preserved as status 'revoked' ONLY to
 *   flag legacy citations — never as an active compliance basis.
 *
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–09 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_COMP_SCHEMA_VERSION = 'cr-aep-compliance-v1.0';

export const AEP_COMP_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · PEMETAAN KEPATUHAN REGULASI — BUKAN BUKTI KEPATUHAN AKTUAL (PENDING_INTERNAL_CGK_SOURCE)';

export const AEP_COMP_HONESTY_NOTICE =
  'Data sintetis TIDAK BOLEH dianggap sebagai bukti kepatuhan aktual. Dokumen AEP/SOP internal CGK tetap berstatus PENDING_INTERNAL_CGK_SOURCE dan klaim kepatuhan aktual wajib ditunjang bukti resmi serta persetujuan manusia.';

export type AepRegAuthority =
  | 'ICAO'
  | 'NATIONAL_LAW'
  | 'KEMENHUB_PM'
  | 'DJPU_KP'
  | 'INTERNAL_CGK';

export type AepRegEffectiveStatus =
  | 'in_force'
  | 'in_force_amended'
  | 'revoked'
  | 'pending_internal_source'
  | 'pending_verification';

export type AepCompSourceVerification =
  | 'VERIFIED_PUBLIC_SOURCE'
  | 'PENDING_INTERNAL_CGK_SOURCE'
  | 'PENDING_VERIFICATION';

export type AepCompMatrixStatus =
  | 'pending_human_review'
  | 'synthetic_exercise_mapped'
  | 'gap_identified'
  | 'pending_internal_source'
  | 'not_applicable'
  | 'compliant_actual'; // HARD-BLOCKED in synthetic-only mode!

export type AepCompRecordStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepCompGapSeverity = 'informational' | 'minor' | 'major' | 'critical_regulatory_gap';

export interface AepRegRequirementEntry {
  readonly requirementId: string;
  readonly authority: AepRegAuthority;
  readonly instrumentNumber: string;
  readonly title: string;
  readonly editionOrVersion: string;
  readonly amendmentNote: string;
  readonly effectiveDateLabel: string;
  readonly effectiveStatus: AepRegEffectiveStatus;
  readonly supersededBy: string | null;
  readonly clauseRef: string;
  readonly requirementSummary: string;
  readonly sourceVerificationStatus: AepCompSourceVerification;
  readonly publicSourceNote: string;
}

export interface AepCompCitationRef {
  readonly citationId: string;
  readonly requirementId: string;
  readonly sourceDocumentLabel: string;
  readonly clauseOrSection: string;
  readonly citationVerificationStatus: AepCompSourceVerification;
  readonly excerptNote: string;
}

export interface AepCompEvidenceTrace {
  readonly traceId: string;
  readonly sourceModule:
    | 'inc01_master_data'
    | 'inc02_scenario_builder'
    | 'inc03_scenario_generator'
    | 'inc04_msel'
    | 'inc05_tabletop_sim'
    | 'inc06_coordination'
    | 'inc07_evaluation'
    | 'inc08_aar'
    | 'inc09_capa';
  readonly sourceRefId: string;
  readonly label: string;
  readonly dataOrigin: AepDataOrigin;
  readonly isActualComplianceEvidence: boolean;
  readonly verifiedByHuman: boolean;
}

export interface AepCompMatrixRow {
  readonly rowId: string;
  readonly requirementId: string;
  readonly exerciseObjectiveCode: string | null;
  readonly complianceStatus: AepCompMatrixStatus;
  readonly citationIds: readonly string[];
  readonly evidenceTraceIds: readonly string[];
  readonly gapSeverity: AepCompGapSeverity | null;
  readonly gapSummary: string;
  readonly reviewerRationale: string;
  readonly linkedCapaCode: string | null;
  readonly humanReviewed: boolean;
}

export interface AepCompLineageRefs {
  readonly sourceMasterRefCodes: readonly string[];
  readonly sourceScenarioId: string | null;
  readonly sourceScenarioCode: string | null;
  readonly sourceGeneratorDraftId: string | null;
  readonly sourceMselId: string | null;
  readonly sourceMselCode: string | null;
  readonly sourceTtxSessionId: string | null;
  readonly sourceTtxSessionCode: string | null;
  readonly sourceCoordPlanId: string | null;
  readonly sourceCoordPlanCode: string | null;
  readonly sourceEvaluationId: string | null;
  readonly sourceEvaluationCode: string | null;
  readonly sourceAarId: string | null;
  readonly sourceAarCode: string | null;
  readonly sourceCapaIds: readonly string[];
}

export interface AepCompPayload {
  readonly mappingCode: string;
  readonly title: string;
  readonly summary: string;
  readonly lineage: AepCompLineageRefs;
  readonly requirements: readonly AepRegRequirementEntry[];
  readonly citations: readonly AepCompCitationRef[];
  readonly evidenceTraces: readonly AepCompEvidenceTrace[];
  readonly matrixRows: readonly AepCompMatrixRow[];
}

export interface AepCompRecord {
  readonly mappingId: string;
  readonly mappingCode: string;
  readonly schemaVersion: typeof AEP_COMP_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isActualComplianceRecord: false;
  readonly humanApprovalRequired: true;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly honestyNotice: string;
  readonly status: AepCompRecordStatus;
  readonly payload: AepCompPayload;
  readonly snapshotSha256: string;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly archivedByUid: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AepCompValidationIssue {
  readonly code: string;
  readonly severity: 'blocking' | 'warning';
  readonly refId: string;
  readonly message: string;
}

export interface AepCompDashboardSummary {
  readonly totalRequirements: number;
  readonly inForceCount: number;
  readonly revokedCount: number;
  readonly pendingInternalSourceCount: number;
  readonly matrixRowsTotal: number;
  readonly syntheticMappedCount: number;
  readonly gapIdentifiedCount: number;
  readonly pendingHumanReviewCount: number;
  readonly actualCompliantCount: number; // Always 0 in NON-PRODUCTION SYNTHETIC ONLY mode
  readonly criticalGapCount: number;
}

export const AEP_COMP_RECORD_STATUS_LABELS: Record<AepCompRecordStatus, string> = {
  draft: 'Draf Pemetaan',
  in_review: 'Dalam Tinjauan Regulasi',
  approved: 'Disetujui (Non-Aktual / Sintetis)',
  rejected: 'Ditolak (Perlu Revisi)',
  archived: 'Diarsipkan',
};

export const AEP_REG_EFFECTIVE_LABELS: Record<AepRegEffectiveStatus, string> = {
  in_force: 'Berlaku',
  in_force_amended: 'Berlaku (Diubah Sebagian)',
  revoked: 'Dicabut / Tidak Berlaku',
  pending_internal_source: 'PENDING_INTERNAL_CGK_SOURCE',
  pending_verification: 'PENDING_VERIFICATION',
};

export const AEP_COMP_MATRIX_STATUS_LABELS: Record<AepCompMatrixStatus, string> = {
  pending_human_review: 'Menunggu Tinjauan Manusia',
  synthetic_exercise_mapped: 'Terpetakan (Sintetis — Bukan Bukti Aktual)',
  gap_identified: 'Gap Teridentifikasi',
  pending_internal_source: 'PENDING_INTERNAL_CGK_SOURCE',
  not_applicable: 'Tidak Berlaku',
  compliant_actual: 'Patuh Aktual (Diblokir di Mode Sintetis)',
};

export const AEP_COMP_VERIFICATION_LABELS: Record<AepCompSourceVerification, string> = {
  VERIFIED_PUBLIC_SOURCE: 'Sumber Publik Terverifikasi',
  PENDING_INTERNAL_CGK_SOURCE: 'PENDING_INTERNAL_CGK_SOURCE',
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
};

export const AEP_COMP_GAP_SEVERITY_LABELS: Record<AepCompGapSeverity, string> = {
  informational: 'Informasional',
  minor: 'Minor',
  major: 'Mayor',
  critical_regulatory_gap: 'Gap Regulasi Kritis',
};

// ============================================================================
// LIFECYCLE STATE MACHINE
// ============================================================================

const ALLOWED_COMP_TRANSITIONS: Record<AepCompRecordStatus, readonly AepCompRecordStatus[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['draft', 'in_review', 'archived'],
  archived: [],
};

export function canTransitionCompStatus(
  from: AepCompRecordStatus,
  to: AepCompRecordStatus
): boolean {
  return ALLOWED_COMP_TRANSITIONS[from].includes(to);
}

export function isRestrictedCompConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// PRIMARY-SOURCE VERIFIED REGULATORY REGISTER (Verified 2026-12-29)
// ============================================================================

export function buildVerifiedRegulatoryRegister(): AepRegRequirementEntry[] {
  return [
    {
      requirementId: 'REG-ICAO-A14-91',
      authority: 'ICAO',
      instrumentNumber: 'ICAO Annex 14, Volume I',
      title: 'Aerodrome Design and Operations — Airport Emergency Planning',
      editionOrVersion: '9th Edition (July 2022)',
      amendmentNote:
        'Termasuk Amendment 17 (berlaku 18 Jul 2022, aplikabilitas 3 Nov 2022) dan Amendment 18 (diadopsi 28 Mar 2025, efektif 4 Agu 2025, aplikabilitas umum 27 Nov 2025; ground handling 26 Nov 2026; OLS 21 Nov 2030).',
      effectiveDateLabel: '2022-11-03 (9th Ed. / Amdt 17); 2025-11-27 (Amdt 18 umum)',
      effectiveStatus: 'in_force',
      supersededBy: null,
      clauseRef: 'Chapter 9, Section 9.1',
      requirementSummary:
        'Bandar udara bersertifikat wajib memiliki Airport Emergency Plan (AEP) yang sesuai skala operasi serta mencakup koordinasi antarinstansi dan pengujian latihan darurat berkala.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Diverifikasi melalui rujukan publik ICAO Annex 14 Vol I (9th Ed., Amdt 17 & Amdt 18). Teks lengkap berhak cipta ICAO menunggu verifikasi salinan resmi.',
    },
    {
      requirementId: 'REG-ICAO-A14-92',
      authority: 'ICAO',
      instrumentNumber: 'ICAO Annex 14, Volume I',
      title: 'Aerodrome Design and Operations — Rescue and Fire Fighting (RFF)',
      editionOrVersion: '9th Edition (July 2022)',
      amendmentNote: 'Termasuk penyesuaian Amendment 17 terkait aplikabilitas RFF penerbangan umum; Amendment 18 berlaku umum 27 Nov 2025.',
      effectiveDateLabel: '2022-11-03 (9th Ed. / Amdt 17)',
      effectiveStatus: 'in_force',
      supersededBy: null,
      clauseRef: 'Chapter 9, Section 9.2',
      requirementSummary:
        'Penyediaan layanan dan fasilitas RFF/PKP-PK, penentuan kategori bandar udara (Category 1–10), bahan pemadam, serta ketentuan waktu respons optimum.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Diverifikasi melalui rujukan publik ICAO Annex 14 Vol I. Nilai teknis operasional CGK wajib merujuk dokumen resmi internal.',
    },
    {
      requirementId: 'REG-ICAO-9137-P7',
      authority: 'ICAO',
      instrumentNumber: 'ICAO Doc 9137-AN/898, Part 7',
      title: 'Airport Services Manual — Part 7: Airport Emergency Planning',
      editionOrVersion: 'Second Edition (1991)',
      amendmentNote: 'Panduan internasional (guidance material); konfirmasi adendum terbaru dianjurkan saat otorisasi produksi.',
      effectiveDateLabel: '1991 (Second Edition)',
      effectiveStatus: 'in_force',
      supersededBy: null,
      clauseRef: 'Part 7 (AEP, EOC, Exercises & Review)',
      requirementSummary:
        'Panduan penyusunan AEP, peran instansi, EOC/Mobile Command Post, grid map, triase medis, komunikasi, dan pelaksanaan latihan (full-scale, partial, tabletop).',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Diverifikasi melalui rujukan katalog publik ICAO Doc 9137 Part 7.',
    },
    {
      requirementId: 'REG-ID-UU-1-2009',
      authority: 'NATIONAL_LAW',
      instrumentNumber: 'UU No. 1 Tahun 2009',
      title: 'Undang-Undang tentang Penerbangan',
      editionOrVersion: 'UU No. 1 Tahun 2009 (Diubah Sebagian)',
      amendmentNote: 'Diubah sebagian oleh UU No. 6 Tahun 2023 (Cipta Kerja); beberapa pasal diubah/dicabut sebagian oleh UU No. 21 Tahun 2025 (Pengelolaan Ruang Udara).',
      effectiveDateLabel: '2009 (Berlaku — Diubah Sebagian)',
      effectiveStatus: 'in_force_amended',
      supersededBy: null,
      clauseRef: 'PENDING_VERIFICATION (nomor pasal spesifik menunggu tinjauan hukum internal)',
      requirementSummary: 'Landasan hukum nasional keselamatan dan penyelenggaraan kebandarudaraan Republik Indonesia.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Status keberlakuan diverifikasi dari basis data publik JDIH BPK.',
    },
    {
      requirementId: 'REG-ID-PM-95-2021',
      authority: 'KEMENHUB_PM',
      instrumentNumber: 'PM 95 Tahun 2021',
      title: 'CASR Part 139 tentang Aerodrome',
      editionOrVersion: 'Ditetapkan 24 Des 2021',
      amendmentNote: 'Mencabut dan menggantikan PM 83 Tahun 2017. Tidak ditemukan regulasi pencabut pada penelusuran JDIH publik.',
      effectiveDateLabel: '2021-12-28 (Mulai Berlaku)',
      effectiveStatus: 'in_force',
      supersededBy: null,
      clauseRef: 'PENDING_VERIFICATION (klausul teknis spesifik merujuk MOS 139 & teks resmi JDIH)',
      requirementSummary: 'Peraturan Keselamatan Penerbangan Sipil Bagian 139 untuk perencanaan, pembangunan, dan pengoperasian aerodrome.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Diverifikasi dari basis data publik JDIH Kemenhub & JDIH BPK.',
    },
    {
      requirementId: 'REG-ID-PM-83-2017',
      authority: 'KEMENHUB_PM',
      instrumentNumber: 'PM 83 Tahun 2017',
      title: 'CASR Part 139 tentang Bandar Udara (Aerodrome) [DICABUT]',
      editionOrVersion: '2017 (HISTORIS / TIDAK BERLAKU)',
      amendmentNote: 'DICABUT seluruhnya oleh PM 95 Tahun 2021 (berlaku 28 Des 2021). Dicatat hanya untuk deteksi rujukan usang (legacy citation).',
      effectiveDateLabel: 'Dicabut 2021-12-28',
      effectiveStatus: 'revoked',
      supersededBy: 'REG-ID-PM-95-2021',
      clauseRef: 'N/A — DICABUT',
      requirementSummary: 'Tidak boleh digunakan sebagai dasar kepatuhan aktif; gunakan PM 95 Tahun 2021.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Status DICABUT diverifikasi dari basis data publik JDIH BPK & Kemenhub.',
    },
    {
      requirementId: 'REG-DJPU-KP-172-2017',
      authority: 'DJPU_KP',
      instrumentNumber: 'KP 172 Tahun 2017',
      title: 'Petunjuk Teknis Pengawasan AEP dan PKP-PK',
      editionOrVersion: 'Ditetapkan 18 Jul 2017',
      amendmentNote: 'Memiliki catatan perubahan/peraturan turunan melalui KP 321 Tahun 2018; konsolidasi klausul penuh menunggu verifikasi salinan JDIH resmi.',
      effectiveDateLabel: '2017-07-18 (Berlaku dengan catatan KP 321/2018)',
      effectiveStatus: 'in_force_amended',
      supersededBy: null,
      clauseRef: 'PENDING_VERIFICATION',
      requirementSummary: 'Petunjuk teknis pengawasan Rencana Penanggulangan Keadaan Darurat Bandar Udara (AEP) dan unit PKP-PK.',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
      publicSourceNote: 'Diverifikasi dari katalog publik JDIH Kemenhub; detail pasal teknis menunggu verifikasi dokumen lengkap.',
    },
    {
      requirementId: 'REG-CGK-AEP-INTERNAL',
      authority: 'INTERNAL_CGK',
      instrumentNumber: 'PENDING_INTERNAL_CGK_SOURCE',
      title: 'Airport Emergency Plan (AEP) Resmi CGK / WIII',
      editionOrVersion: 'PENDING_INTERNAL_CGK_SOURCE',
      amendmentNote: 'Dokumen internal belum diotorisasi untuk dimuat pada mode NON-PRODUCTION SYNTHETIC ONLY.',
      effectiveDateLabel: 'PENDING_INTERNAL_CGK_SOURCE',
      effectiveStatus: 'pending_internal_source',
      supersededBy: null,
      clauseRef: 'PENDING_INTERNAL_CGK_SOURCE',
      requirementSummary: 'Dokumen AEP resmi CGK/WIII wajib dilampirkan dan diverifikasi manusia sebelum pemetaan kepatuhan aktual.',
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      publicSourceNote: 'Tidak ada data internal CGK yang dikarang pada modul ini.',
    },
    {
      requirementId: 'REG-CGK-SOP-PKPPK',
      authority: 'INTERNAL_CGK',
      instrumentNumber: 'PENDING_INTERNAL_CGK_SOURCE',
      title: 'SOP Internal PKP-PK / ARFF CGK',
      editionOrVersion: 'PENDING_INTERNAL_CGK_SOURCE',
      amendmentNote: 'Dokumen internal belum diotorisasi untuk dimuat pada mode NON-PRODUCTION SYNTHETIC ONLY.',
      effectiveDateLabel: 'PENDING_INTERNAL_CGK_SOURCE',
      effectiveStatus: 'pending_internal_source',
      supersededBy: null,
      clauseRef: 'PENDING_INTERNAL_CGK_SOURCE',
      requirementSummary: 'SOP operasional, jumlah armada, kapasitas personel, dan kanal komunikasi resmi CGK belum diverifikasi.',
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      publicSourceNote: 'Tidak ada data internal CGK yang dikarang pada modul ini.',
    },
  ];
}

// ============================================================================
// PURE VALIDATOR & DASHBOARD CALCULATOR
// ============================================================================

export function validateComplianceMapping(
  payload: AepCompPayload
): AepCompValidationIssue[] {
  const issues: AepCompValidationIssue[] = [];
  const reqMap = new Map(payload.requirements.map((r) => [r.requirementId, r]));
  const citIds = new Set(payload.citations.map((c) => c.citationId));
  const traceMap = new Map(payload.evidenceTraces.map((e) => [e.traceId, e]));

  if (payload.requirements.length === 0) {
    issues.push({
      code: 'REQUIREMENTS_EMPTY',
      severity: 'blocking',
      refId: payload.mappingCode,
      message: 'Regulatory Requirements Register tidak boleh kosong.',
    });
  }

  for (const row of payload.matrixRows) {
    const req = reqMap.get(row.requirementId);
    if (!req) {
      issues.push({
        code: 'DANGLING_REQUIREMENT_REF',
        severity: 'blocking',
        refId: row.rowId,
        message: `Baris matriks ${row.rowId} merujuk requirementId tidak dikenal: ${row.requirementId}.`,
      });
      continue;
    }

    // Revoked regulation cannot be mapped as active compliance basis!
    if (req.effectiveStatus === 'revoked' && row.complianceStatus !== 'not_applicable' && row.complianceStatus !== 'gap_identified') {
      issues.push({
        code: 'REVOKED_REGULATION_USED_AS_ACTIVE',
        severity: 'blocking',
        refId: row.rowId,
        message: `Regulasi ${req.instrumentNumber} telah DICABUT (${req.supersededBy ?? 'revoked'}) dan tidak boleh dipakai sebagai dasar kepatuhan aktif.`,
      });
    }

    // HARD RULE: Synthetic data can NEVER claim actual compliance!
    if (row.complianceStatus === 'compliant_actual') {
      issues.push({
        code: 'SYNTHETIC_CANNOT_CLAIM_ACTUAL_COMPLIANCE',
        severity: 'blocking',
        refId: row.rowId,
        message: `Baris ${row.rowId} mengklaim 'compliant_actual'. Data sintetis tidak boleh dianggap bukti kepatuhan aktual.`,
      });
    }

    for (const cid of row.citationIds) {
      if (!citIds.has(cid)) {
        issues.push({
          code: 'DANGLING_CITATION_REF',
          severity: 'blocking',
          refId: row.rowId,
          message: `Baris ${row.rowId} merujuk citationId tidak dikenal: ${cid}.`,
        });
      }
    }

    for (const tid of row.evidenceTraceIds) {
      const tr = traceMap.get(tid);
      if (!tr) {
        issues.push({
          code: 'DANGLING_EVIDENCE_TRACE_REF',
          severity: 'blocking',
          refId: row.rowId,
          message: `Baris ${row.rowId} merujuk traceId tidak dikenal: ${tid}.`,
        });
      } else if (tr.dataOrigin === 'SYNTHETIC' && tr.isActualComplianceEvidence) {
        issues.push({
          code: 'SYNTHETIC_EVIDENCE_FLAGGED_ACTUAL',
          severity: 'blocking',
          refId: tr.traceId,
          message: `Bukti sintetis ${tr.traceId} tidak boleh ditandai sebagai bukti kepatuhan aktual.`,
        });
      }
    }

    if (row.complianceStatus === 'gap_identified' && row.gapSummary.trim().length < 5) {
      issues.push({
        code: 'GAP_SUMMARY_MISSING',
        severity: 'blocking',
        refId: row.rowId,
        message: `Baris gap ${row.rowId} wajib menyertakan deskripsi gap yang jelas.`,
      });
    }

    if (req.effectiveStatus === 'pending_internal_source') {
      issues.push({
        code: 'PENDING_INTERNAL_CGK_SOURCE',
        severity: 'warning',
        refId: req.requirementId,
        message: `Dokumen internal ${req.title} tetap berstatus PENDING_INTERNAL_CGK_SOURCE.`,
      });
    }

    if (row.complianceStatus === 'synthetic_exercise_mapped' && !row.humanReviewed) {
      issues.push({
        code: 'ROW_PENDING_HUMAN_REVIEW',
        severity: 'warning',
        refId: row.rowId,
        message: `Pemetaan sintetis ${row.rowId} menunggu tinjauan manusia.`,
      });
    }
  }

  return issues;
}

export function computeComplianceDashboardSummary(
  payload: AepCompPayload
): AepCompDashboardSummary {
  const reqs = payload.requirements;
  let inForceCount = 0;
  let revokedCount = 0;
  let pendingInternalSourceCount = 0;
  for (const r of reqs) {
    if (r.effectiveStatus === 'in_force' || r.effectiveStatus === 'in_force_amended') inForceCount++;
    else if (r.effectiveStatus === 'revoked') revokedCount++;
    else if (r.effectiveStatus === 'pending_internal_source') pendingInternalSourceCount++;
  }

  let syntheticMappedCount = 0;
  let gapIdentifiedCount = 0;
  let pendingHumanReviewCount = 0;
  let actualCompliantCount = 0;
  let criticalGapCount = 0;
  for (const row of payload.matrixRows) {
    if (row.complianceStatus === 'synthetic_exercise_mapped') syntheticMappedCount++;
    else if (row.complianceStatus === 'gap_identified') gapIdentifiedCount++;
    else if (row.complianceStatus === 'pending_human_review') pendingHumanReviewCount++;
    else if (row.complianceStatus === 'compliant_actual') actualCompliantCount++;
    if (row.gapSeverity === 'critical_regulatory_gap') criticalGapCount++;
  }

  return {
    totalRequirements: reqs.length,
    inForceCount,
    revokedCount,
    pendingInternalSourceCount,
    matrixRowsTotal: payload.matrixRows.length,
    syntheticMappedCount,
    gapIdentifiedCount,
    pendingHumanReviewCount,
    actualCompliantCount,
    criticalGapCount,
  };
}

// ============================================================================
// DETERMINISTIC SYNTHETIC SEED PAYLOAD
// ============================================================================

export function buildSyntheticSeedCompliancePayload(): AepCompPayload {
  const requirements = buildVerifiedRegulatoryRegister();
  return {
    mappingCode: 'COMP-SYNTH-TTX-01',
    title: 'Pemetaan Kepatuhan Regulasi Latihan Darurat [SYNTHETIC — NON-AKTUAL]',
    summary:
      'Pemetaan latihan sintetis Inc. 01–09 terhadap rujukan publik primer ICAO, UU Nasional, PM Kemenhub, dan DJPU. Dokumen AEP/SOP CGK tetap PENDING_INTERNAL_CGK_SOURCE.',
    lineage: {
      sourceMasterRefCodes: ['EXTYPE-TABLETOP', 'SYNTH-OBJ-NOTIF', 'SYNTH-OBJ-RFF-COORD'],
      sourceScenarioId: null,
      sourceScenarioCode: 'SCN-SYNTH-TTX-01',
      sourceGeneratorDraftId: null,
      sourceMselId: null,
      sourceMselCode: 'MSEL-SYNTH-TTX-01',
      sourceTtxSessionId: null,
      sourceTtxSessionCode: null,
      sourceCoordPlanId: null,
      sourceCoordPlanCode: null,
      sourceEvaluationId: null,
      sourceEvaluationCode: 'EVAL-SYNTH-TTX-01',
      sourceAarId: null,
      sourceAarCode: 'AAR-SYNTH-TTX-01',
      sourceCapaIds: [],
    },
    requirements,
    citations: [
      {
        citationId: 'CIT-ICAO-91',
        requirementId: 'REG-ICAO-A14-91',
        sourceDocumentLabel: 'ICAO Annex 14 Vol I (9th Ed., Amdt 17/18)',
        clauseOrSection: 'Section 9.1',
        citationVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
        excerptNote: 'Kewajiban AEP dan pengujian latihan darurat berkala untuk bandar udara bersertifikat.',
      },
      {
        citationId: 'CIT-ICAO-9137',
        requirementId: 'REG-ICAO-9137-P7',
        sourceDocumentLabel: 'ICAO Doc 9137-AN/898 Part 7 (2nd Ed., 1991)',
        clauseOrSection: 'Part 7',
        citationVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
        excerptNote: 'Panduan struktur AEP, EOC, koordinasi instansi, dan pelaksanaan tabletop/partial/full-scale.',
      },
      {
        citationId: 'CIT-PM95-2021',
        requirementId: 'REG-ID-PM-95-2021',
        sourceDocumentLabel: 'PM 95 Tahun 2021 (CASR Part 139)',
        clauseOrSection: 'PENDING_VERIFICATION',
        citationVerificationStatus: 'VERIFIED_PUBLIC_SOURCE',
        excerptNote: 'Regulasi aktif yang mencabut PM 83 Tahun 2017; verifikasi klausul teknis penuh diperlukan.',
      },
      {
        citationId: 'CIT-CGK-AEP',
        requirementId: 'REG-CGK-AEP-INTERNAL',
        sourceDocumentLabel: 'PENDING_INTERNAL_CGK_SOURCE',
        clauseOrSection: 'PENDING_INTERNAL_CGK_SOURCE',
        citationVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        excerptNote: 'AEP resmi CGK/WIII belum dilampirkan di lingkungan sintetis.',
      },
    ],
    evidenceTraces: [
      {
        traceId: 'TRC-TTX-OBS',
        sourceModule: 'inc05_tabletop_sim',
        sourceRefId: 'OBS-SYNTH-001',
        label: 'Catatan Observer Notifikasi Awal (Sintetis)',
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: true,
      },
      {
        traceId: 'TRC-AAR-01',
        sourceModule: 'inc08_aar',
        sourceRefId: 'AAR-SYNTH-TTX-01',
        label: 'After Action Report Sintetis (Non-Aktual)',
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: true,
      },
      {
        traceId: 'TRC-CAPA-01',
        sourceModule: 'inc09_capa',
        sourceRefId: 'CAPA-SYNTH-TTX-01',
        label: 'Register CAPA Verifikasi Sumber Resmi (Sintetis)',
        dataOrigin: 'SYNTHETIC',
        isActualComplianceEvidence: false,
        verifiedByHuman: false,
      },
    ],
    matrixRows: [
      {
        rowId: 'MTX-01',
        requirementId: 'REG-ICAO-A14-91',
        exerciseObjectiveCode: 'SYNTH-OBJ-NOTIF',
        complianceStatus: 'synthetic_exercise_mapped',
        citationIds: ['CIT-ICAO-91'],
        evidenceTraceIds: ['TRC-TTX-OBS', 'TRC-AAR-01'],
        gapSeverity: 'informational',
        gapSummary: 'Pemetaan simulasi tabletop saja; bukti kepatuhan aktual memerlukan dokumen latihan resmi.',
        reviewerRationale: 'Rujukan publik terverifikasi namun data latihan masih bersifat SYNTHETIC.',
        linkedCapaCode: null,
        humanReviewed: true,
      },
      {
        rowId: 'MTX-02',
        requirementId: 'REG-ICAO-9137-P7',
        exerciseObjectiveCode: 'SYNTH-OBJ-RFF-COORD',
        complianceStatus: 'synthetic_exercise_mapped',
        citationIds: ['CIT-ICAO-9137'],
        evidenceTraceIds: ['TRC-AAR-01'],
        gapSeverity: 'informational',
        gapSummary: 'Selaras dengan konsep tabletop; verifikasi kesesuaian adendum lokal menunggu tinjauan resmi.',
        reviewerRationale: 'Guidance material dipakai sebagai referensi edukasi/simulasi.',
        linkedCapaCode: null,
        humanReviewed: true,
      },
      {
        rowId: 'MTX-03',
        requirementId: 'REG-ID-PM-95-2021',
        exerciseObjectiveCode: 'SYNTH-OBJ-RFF-COORD',
        complianceStatus: 'pending_human_review',
        citationIds: ['CIT-PM95-2021'],
        evidenceTraceIds: ['TRC-AAR-01'],
        gapSeverity: 'minor',
        gapSummary: 'Nomor klausul teknis spesifik MOS 139 & PM 95/2021 menunggu verifikasi teks hukum penuh.',
        reviewerRationale: 'Status hukum BERLAKU telah terverifikasi; rincian klausul belum diverifikasi.',
        linkedCapaCode: 'CAPA-SYNTH-TTX-01',
        humanReviewed: false,
      },
      {
        rowId: 'MTX-04',
        requirementId: 'REG-ID-PM-83-2017',
        exerciseObjectiveCode: null,
        complianceStatus: 'not_applicable',
        citationIds: [],
        evidenceTraceIds: [],
        gapSeverity: 'informational',
        gapSummary: 'DICABUT oleh PM 95 Tahun 2021 (28 Des 2021); tidak dipakai sebagai dasar kepatuhan.',
        reviewerRationale: 'Dipertahankan di register untuk deteksi rujukan regulasi usang.',
        linkedCapaCode: null,
        humanReviewed: true,
      },
      {
        rowId: 'MTX-05',
        requirementId: 'REG-CGK-AEP-INTERNAL',
        exerciseObjectiveCode: 'SYNTH-OBJ-NOTIF',
        complianceStatus: 'gap_identified',
        citationIds: ['CIT-CGK-AEP'],
        evidenceTraceIds: ['TRC-CAPA-01'],
        gapSeverity: 'critical_regulatory_gap',
        gapSummary: 'AEP resmi CGK/WIII belum dilampirkan (PENDING_INTERNAL_CGK_SOURCE); kepatuhan aktual tidak dapat dinilai.',
        reviewerRationale: 'Kepatuhan aktual wajib diblokir sampai sumber internal resmi diverifikasi.',
        linkedCapaCode: 'CAPA-SYNTH-TTX-01',
        humanReviewed: true,
      },
    ],
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepCompCapability =
  | 'aep.compliance.read'
  | 'aep.compliance.create'
  | 'aep.compliance.edit'
  | 'aep.compliance.submit'
  | 'aep.compliance.approve'
  | 'aep.compliance.approve_executive'
  | 'aep.compliance.archive'
  | 'aep.compliance.restricted_read'
  | 'aep.compliance.export';

interface AepCompCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_COMP_RBAC_MATRIX: Record<AepCompCapability, AepCompCapabilityRule> = {
  'aep.compliance.read': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Baca pemetaan kepatuhan regulasi dan gap non-terbatas.',
  },
  'aep.compliance.create': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Buat draf pemetaan kepatuhan regulasi dari Inc. 01–09.',
  },
  'aep.compliance.edit': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Sunting draf matriks kepatuhan, sitasi, dan gap regulasi.',
  },
  'aep.compliance.submit': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Ajukan pemetaan regulasi ke tinjauan manusia.',
  },
  'aep.compliance.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak tinjauan pemetaan kepatuhan (SoD wajib).',
  },
  'aep.compliance.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan eksekutif wajib untuk pemetaan berklasifikasi L3/L4.',
  },
  'aep.compliance.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan pemetaan kepatuhan regulasi (immutable).',
  },
  'aep.compliance.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca pemetaan regulasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.compliance.export': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) dari matriks kepatuhan.',
  },
};

export function hasAepCompCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepCompCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_COMP_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
