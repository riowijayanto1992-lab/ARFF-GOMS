/**
 * ARFF CORE — CR-AEP-001 Increment 08
 * After Action Report (AAR) Contracts, Evidence Traceability Validator,
 * Deterministic Synthetic Seed Payload, & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · Human Approval Mandatory · USD 0.
 * Zero fabricated findings, scores, weights, evidence, conclusions, or regulations.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–07 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';
import type {
  AepEvalQualitativeRating,
  AepEvalSourceVerification,
  AepEvalFindingSeverity,
} from './aepEvaluation.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_AAR_SCHEMA_VERSION = 'cr-aep-aar-v1.0';

export const AEP_AAR_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · AFTER ACTION REPORT (AAR) BERBASIS BUKTI & PERSETUJUAN MANUSIA';

export const AEP_AAR_NO_SCORE_NOTICE =
  'Tidak ada skor numerik, bobot persentase, temuan fiktif, atau standar respons yang dikarang. Finalisasi wajib melalui human approval dan sumber belum terverifikasi ditandai PENDING VERIFICATION.';

export type AepAarStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepAarEvidenceSourceModule =
  | 'inc01_master_data'
  | 'inc02_scenario_builder'
  | 'inc03_scenario_generator'
  | 'inc04_msel'
  | 'inc05_tabletop_sim'
  | 'inc06_coordination'
  | 'inc07_evaluation'
  | 'manual_human_record';

export type AepAarActionPriority = 'informational' | 'low' | 'medium' | 'high';

export type AepAarActionStatus =
  | 'proposed_human_review'
  | 'deferred_pending_source'
  | 'accepted_for_planning';

export interface AepAarEvidenceRef {
  readonly evidenceId: string;
  readonly sourceModule: AepAarEvidenceSourceModule;
  readonly sourceRefId: string;
  readonly label: string;
  readonly summary: string;
  readonly capturedAt: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly verifiedByHuman: boolean;
}

export interface AepAarExecutiveSummary {
  readonly purpose: string;
  readonly scopeSummary: string;
  readonly overallHumanSynthesis: string;
  readonly limitationsNote: string;
}

export interface AepAarObjectiveSummary {
  readonly objectiveCode: string;
  readonly objectiveLabel: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
}

export interface AepAarExerciseOverview {
  readonly exerciseCode: string;
  readonly exerciseTitle: string;
  readonly exerciseTypeCode: string;
  readonly syntheticLocationLabel: string;
  readonly syntheticDateLabel: string;
  readonly participatingAgencyCodes: readonly string[];
  readonly objectives: readonly AepAarObjectiveSummary[];
}

export interface AepAarTimelineItem {
  readonly timelineId: string;
  readonly eventId: string;
  readonly phaseLabel: string;
  readonly milestoneSummary: string;
  readonly observedSimElapsedSeconds: number | null;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly evidenceIds: readonly string[];
}

export interface AepAarEvalResultItem {
  readonly resultId: string;
  readonly objectiveCode: string;
  readonly objectiveLabel: string;
  readonly criteriaCode: string | null;
  readonly qualitativeRating: AepEvalQualitativeRating;
  readonly humanRationale: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly evidenceIds: readonly string[];
}

export interface AepAarStrengthItem {
  readonly strengthId: string;
  readonly title: string;
  readonly description: string;
  readonly objectiveCode: string | null;
  readonly evidenceIds: readonly string[];
  readonly sourceVerificationStatus: AepEvalSourceVerification;
}

export interface AepAarAfiItem {
  readonly afiId: string;
  readonly title: string;
  readonly description: string;
  readonly objectiveCode: string | null;
  readonly suggestedFocusArea: string;
  readonly evidenceIds: readonly string[];
  readonly sourceVerificationStatus: AepEvalSourceVerification;
}

export interface AepAarFindingItem {
  readonly findingId: string;
  readonly severity: AepEvalFindingSeverity;
  readonly title: string;
  readonly description: string;
  readonly objectiveCode: string | null;
  readonly criteriaCode: string | null;
  readonly evidenceIds: readonly string[];
  readonly sourceVerificationStatus: AepEvalSourceVerification;
}

export interface AepAarRecommendation {
  readonly actionId: string;
  readonly title: string;
  readonly correctiveActionSummary: string;
  readonly linkedFindingIds: readonly string[];
  readonly linkedAfiIds: readonly string[];
  readonly ownerAgencyCode: string;
  readonly ownerRoleCode: string;
  readonly priority: AepAarActionPriority;
  readonly targetWindowLabel: string;
  readonly verificationNote: string;
  readonly actionStatus: AepAarActionStatus;
  readonly isOperationalMandate: false;
}

export interface AepAarLineageRefs {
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
}

export interface AepAarPayload {
  readonly aarCode: string;
  readonly title: string;
  readonly preparedByUnitLabel: string;
  readonly lineage: AepAarLineageRefs;
  readonly executiveSummary: AepAarExecutiveSummary;
  readonly exerciseOverview: AepAarExerciseOverview;
  readonly timeline: readonly AepAarTimelineItem[];
  readonly evaluationResults: readonly AepAarEvalResultItem[];
  readonly strengths: readonly AepAarStrengthItem[];
  readonly areasForImprovement: readonly AepAarAfiItem[];
  readonly findings: readonly AepAarFindingItem[];
  readonly evidenceReferences: readonly AepAarEvidenceRef[];
  readonly recommendations: readonly AepAarRecommendation[];
}

export interface AepAarRecord {
  readonly aarId: string;
  readonly aarCode: string;
  readonly schemaVersion: typeof AEP_AAR_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly autoScoringEnabled: false;
  readonly weightedRubricEnabled: false;
  readonly autoNarrativeGenerated: false;
  readonly humanApprovalRequired: true;
  readonly isFinalized: boolean;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly noScoreNotice: string;
  readonly status: AepAarStatus;
  readonly payload: AepAarPayload;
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

export interface AepAarValidationIssue {
  readonly code: string;
  readonly severity: 'blocking' | 'warning';
  readonly refId: string;
  readonly message: string;
}

export const AEP_AAR_STATUS_LABELS: Record<AepAarStatus, string> = {
  draft: 'Draf AAR',
  in_review: 'Dalam Tinjauan Manajemen',
  approved: 'Disetujui & Final (Terkunci)',
  rejected: 'Ditolak (Perlu Revisi)',
  archived: 'Diarsipkan',
};

export const AEP_AAR_SOURCE_MODULE_LABELS: Record<AepAarEvidenceSourceModule, string> = {
  inc01_master_data: 'Inc. 01 Master Data',
  inc02_scenario_builder: 'Inc. 02 Scenario Builder',
  inc03_scenario_generator: 'Inc. 03 Scenario Generator',
  inc04_msel: 'Inc. 04 MSEL',
  inc05_tabletop_sim: 'Inc. 05 Tabletop Sim',
  inc06_coordination: 'Inc. 06 Coordination',
  inc07_evaluation: 'Inc. 07 Evaluation',
  manual_human_record: 'Catatan Manusia Terverifikasi',
};

export const AEP_AAR_PRIORITY_LABELS: Record<AepAarActionPriority, string> = {
  informational: 'Informasional',
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
};

export const AEP_AAR_ACTION_STATUS_LABELS: Record<AepAarActionStatus, string> = {
  proposed_human_review: 'Usulan — Menunggu Tinjauan',
  deferred_pending_source: 'Ditunda — Menunggu Sumber Resmi',
  accepted_for_planning: 'Diterima untuk Perencanaan',
};

// ============================================================================
// LIFECYCLE STATE MACHINE
// ============================================================================

const ALLOWED_AAR_TRANSITIONS: Record<AepAarStatus, readonly AepAarStatus[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['draft', 'in_review', 'archived'],
  archived: [],
};

export function canTransitionAarStatus(from: AepAarStatus, to: AepAarStatus): boolean {
  return ALLOWED_AAR_TRANSITIONS[from].includes(to);
}

export function isRestrictedAarConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// PURE DETERMINISTIC EVIDENCE TRACEABILITY & COMPLETENESS VALIDATOR
// ============================================================================

export function validateAarCompleteness(payload: AepAarPayload): AepAarValidationIssue[] {
  const issues: AepAarValidationIssue[] = [];
  const evidenceIds = new Set(payload.evidenceReferences.map((e) => e.evidenceId));
  const findingIds = new Set(payload.findings.map((f) => f.findingId));
  const afiIds = new Set(payload.areasForImprovement.map((a) => a.afiId));

  if (payload.executiveSummary.overallHumanSynthesis.trim().length < 15) {
    issues.push({
      code: 'EXEC_SUMMARY_INCOMPLETE',
      severity: 'blocking',
      refId: payload.aarCode,
      message: 'Ringkasan eksekutif (sintesis manusia) minimal 15 karakter.',
    });
  }

  if (payload.exerciseOverview.objectives.length === 0) {
    issues.push({
      code: 'OBJECTIVES_EMPTY',
      severity: 'blocking',
      refId: payload.aarCode,
      message: 'Minimal 1 objektif latihan wajib tercantum pada Ikhtisar Latihan.',
    });
  }

  if (payload.evidenceReferences.length === 0) {
    issues.push({
      code: 'EVIDENCE_POOL_EMPTY',
      severity: 'blocking',
      refId: payload.aarCode,
      message: 'AAR wajib memiliki minimal 1 referensi bukti untuk keterlacakan (evidence traceability).',
    });
  }

  for (const ev of payload.evidenceReferences) {
    if (!ev.verifiedByHuman) {
      issues.push({
        code: 'EVIDENCE_UNVERIFIED_HUMAN',
        severity: 'warning',
        refId: ev.evidenceId,
        message: `Bukti ${ev.evidenceId} (${ev.label}) belum diverifikasi manusia.`,
      });
    }
    if (ev.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'EVIDENCE_PENDING_VERIFICATION',
        severity: 'warning',
        refId: ev.evidenceId,
        message: `Bukti ${ev.evidenceId} merujuk sumber berstatus PENDING VERIFICATION.`,
      });
    }
  }

  for (const obj of payload.exerciseOverview.objectives) {
    if (obj.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'OBJECTIVE_PENDING_VERIFICATION',
        severity: 'warning',
        refId: obj.objectiveCode,
        message: `Objektif ${obj.objectiveCode} berstatus PENDING VERIFICATION (sumber resmi belum terverifikasi).`,
      });
    }
  }

  const checkEvidenceLinks = (
    refId: string,
    linked: readonly string[],
    label: string,
    required: boolean
  ) => {
    if (required && linked.length === 0) {
      issues.push({
        code: 'MISSING_EVIDENCE_LINK',
        severity: 'blocking',
        refId,
        message: `${label} (${refId}) wajib menautkan minimal 1 bukti pendukung.`,
      });
    }
    for (const eid of linked) {
      if (!evidenceIds.has(eid)) {
        issues.push({
          code: 'DANGLING_EVIDENCE_REF',
          severity: 'blocking',
          refId,
          message: `${label} (${refId}) merujuk bukti tidak dikenal: ${eid}.`,
        });
      }
    }
  };

  for (const tl of payload.timeline) {
    checkEvidenceLinks(tl.timelineId, tl.evidenceIds, 'Kronologi latihan', false);
    if (tl.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'TIMELINE_PENDING_VERIFICATION',
        severity: 'warning',
        refId: tl.timelineId,
        message: `Milestone ${tl.eventId} masih berstatus PENDING VERIFICATION.`,
      });
    }
  }

  for (const er of payload.evaluationResults) {
    const needsEvidence = er.qualitativeRating !== 'pending_verification';
    checkEvidenceLinks(er.resultId, er.evidenceIds, 'Hasil evaluasi', needsEvidence);
    if (er.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'EVAL_RESULT_PENDING_VERIFICATION',
        severity: 'warning',
        refId: er.resultId,
        message: `Hasil evaluasi ${er.objectiveCode} memiliki sumber PENDING VERIFICATION.`,
      });
    }
  }

  for (const st of payload.strengths) {
    checkEvidenceLinks(st.strengthId, st.evidenceIds, 'Kekuatan (Strength)', true);
  }

  for (const afi of payload.areasForImprovement) {
    checkEvidenceLinks(afi.afiId, afi.evidenceIds, 'Area Peningkatan (AFI)', true);
  }

  for (const fn of payload.findings) {
    checkEvidenceLinks(fn.findingId, fn.evidenceIds, 'Temuan (Finding)', true);
  }

  for (const rec of payload.recommendations) {
    if (rec.linkedFindingIds.length === 0 && rec.linkedAfiIds.length === 0) {
      issues.push({
        code: 'RECOMMENDATION_UNLINKED',
        severity: 'blocking',
        refId: rec.actionId,
        message: `Rekomendasi ${rec.actionId} wajib tertaut ke minimal 1 Temuan (Finding) atau Area Peningkatan (AFI).`,
      });
    }
    for (const fid of rec.linkedFindingIds) {
      if (!findingIds.has(fid)) {
        issues.push({
          code: 'DANGLING_FINDING_REF',
          severity: 'blocking',
          refId: rec.actionId,
          message: `Rekomendasi ${rec.actionId} merujuk findingId tidak dikenal: ${fid}.`,
        });
      }
    }
    for (const aid of rec.linkedAfiIds) {
      if (!afiIds.has(aid)) {
        issues.push({
          code: 'DANGLING_AFI_REF',
          severity: 'blocking',
          refId: rec.actionId,
          message: `Rekomendasi ${rec.actionId} merujuk afiId tidak dikenal: ${aid}.`,
        });
      }
    }
  }

  return issues;
}

// ============================================================================
// DETERMINISTIC SYNTHETIC SEED PAYLOAD (exact Inc. 01–07 codes, zero CGK data)
// ============================================================================

export function buildSyntheticSeedAarPayload(): AepAarPayload {
  return {
    aarCode: 'AAR-SYNTH-TTX-01',
    title: 'After Action Report — Simulasi Tabletop Notifikasi & Koordinasi Awal [SYNTHETIC]',
    preparedByUnitLabel: 'Tim Evaluasi Latihan ARFF (Non-Produksi Sintetis)',
    lineage: {
      sourceMasterRefCodes: ['SYNTH-OBJ-NOTIF', 'SYNTH-OBJ-RFF-COORD', 'SYNTH-CRIT-NOTIF', 'SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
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
    },
    executiveSummary: {
      purpose: 'Mendokumentasikan sintesis manusia berbasis bukti atas pelaksanaan simulasi tabletop sintetis dan merumuskan usulan tindak lanjut perbaikan untuk tinjauan manajemen.',
      scopeSummary: 'Simulasi non-operasional berlabel SYNTHETIC — EXERCISE ONLY; tidak mencakup mobilisasi armada nyata, frekuensi operasional, maupun data resmi CGK.',
      overallHumanSynthesis: 'Seluruh peserta mendemonstrasikan alur notifikasi awal dan konfirmasi ulang pesan pada ruang simulasi. Beberapa referensi kriteria respons internal masih berstatus PENDING VERIFICATION dan menunggu sumber resmi AEP/SOP CGK.',
      limitationsNote: 'Laporan ini tidak berisi skor numerik, bobot penilaian, ataupun keputusan operasional. Finalisasi wajib melalui human approval.',
    },
    exerciseOverview: {
      exerciseCode: 'EX-SYNTH-TTX-01',
      exerciseTitle: 'Latihan Tabletop Notifikasi & Koordinasi Awal (Sintetis)',
      exerciseTypeCode: 'EXTYPE-TABLETOP',
      syntheticLocationLabel: 'Ruang Simulasi Terisolasi (Placeholder Sintetis)',
      syntheticDateLabel: '2026-12-28 (Data Latihan Sintetis)',
      participatingAgencyCodes: ['SYNTH-AG-ARFF', 'SYNTH-AG-ATS'],
      objectives: [
        {
          objectiveCode: 'SYNTH-OBJ-NOTIF',
          objectiveLabel: 'Notifikasi & Konfirmasi Awal Antarinstansi [SYNTHETIC]',
          sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        },
        {
          objectiveCode: 'SYNTH-OBJ-RFF-COORD',
          objectiveLabel: 'Koordinasi Kesiapan Sumber Daya (Simulasi) [SYNTHETIC]',
          sourceVerificationStatus: 'PENDING_VERIFICATION',
        },
      ],
    },
    evidenceReferences: [
      {
        evidenceId: 'ev_aar_obs_01',
        sourceModule: 'inc05_tabletop_sim',
        sourceRefId: 'OBS-SYNTH-001',
        label: 'Catatan Observer Notifikasi Awal',
        summary: 'Peserta melakukan konfirmasi ulang (read-back) pesan awal pada log simulasi TTX.',
        capturedAt: '2026-12-28T10:02:00.000Z',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        verifiedByHuman: true,
      },
      {
        evidenceId: 'ev_aar_crd_01',
        sourceModule: 'inc06_coordination',
        sourceRefId: 'CRD-LOG-SYNTH-01',
        label: 'Log Koordinasi ATS–ARFF (Simulasi)',
        summary: 'Alur pesan antara ATS dan ARFF tercatat berurutan pada kanal latihan terpisah.',
        capturedAt: '2026-12-28T10:04:00.000Z',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        verifiedByHuman: true,
      },
      {
        evidenceId: 'ev_aar_eval_01',
        sourceModule: 'inc07_evaluation',
        sourceRefId: 'EVAL-SYNTH-TTX-01',
        label: 'Catatan Evaluasi Kriteria Internal',
        summary: 'Kriteria rinci waktu respons internal dan standar komunikasi resmi belum dilampirkan.',
        capturedAt: '2026-12-28T10:20:00.000Z',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        verifiedByHuman: true,
      },
    ],
    timeline: [
      {
        timelineId: 'aar_tl_01',
        eventId: 'EVT-01',
        phaseLabel: 'Pembukaan & Notifikasi Awal',
        milestoneSummary: 'Penyampaian inject awal dan konfirmasi penerimaan pada ruang simulasi.',
        observedSimElapsedSeconds: 45,
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        evidenceIds: ['ev_aar_obs_01'],
      },
      {
        timelineId: 'aar_tl_02',
        eventId: 'EVT-02',
        phaseLabel: 'Koordinasi Antarinstansi',
        milestoneSummary: 'Diskusi koordinasi awal antara unit ATS dan ARFF (tanpa dispatch nyata).',
        observedSimElapsedSeconds: 180,
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        evidenceIds: ['ev_aar_crd_01', 'ev_aar_eval_01'],
      },
    ],
    evaluationResults: [
      {
        resultId: 'aar_er_01',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        objectiveLabel: 'Notifikasi & Konfirmasi Awal Antarinstansi [SYNTHETIC]',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        qualitativeRating: 'demonstrated_observed',
        humanRationale: 'Read-back pesan inti teramati jelas pada catatan observer dan log koordinasi simulasi.',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        evidenceIds: ['ev_aar_obs_01', 'ev_aar_crd_01'],
      },
      {
        resultId: 'aar_er_02',
        objectiveCode: 'SYNTH-OBJ-RFF-COORD',
        objectiveLabel: 'Koordinasi Kesiapan Sumber Daya (Simulasi) [SYNTHETIC]',
        criteriaCode: null,
        qualitativeRating: 'pending_verification',
        humanRationale: 'Tidak dinilai secara numerik maupun kualitatif final karena sumber resmi AEP/SOP CGK belum terverifikasi.',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        evidenceIds: ['ev_aar_eval_01'],
      },
    ],
    strengths: [
      {
        strengthId: 'aar_str_01',
        title: 'Kedisiplinan Read-Back pada Notifikasi Awal',
        description: 'Peserta mengonfirmasi ulang detail utama pada kanal simulasi sebelum melanjutkan koordinasi lanjutan.',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        evidenceIds: ['ev_aar_obs_01'],
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      },
    ],
    areasForImprovement: [
      {
        afiId: 'aar_afi_01',
        title: 'Kelengkapan Referensi Resmi Kriteria Evaluasi Internal',
        description: 'Dokumentasi referensi internal AEP/SOP CGK diperlukan sebelum evaluasi formal non-sintetis dapat dilaksanakan.',
        objectiveCode: 'SYNTH-OBJ-RFF-COORD',
        suggestedFocusArea: 'Verifikasi dokumen resmi bersama pemilik proses & otoritas terkait.',
        evidenceIds: ['ev_aar_eval_01'],
        sourceVerificationStatus: 'PENDING_VERIFICATION',
      },
    ],
    findings: [
      {
        findingId: 'aar_fnd_01',
        severity: 'minor',
        title: 'Sumber Kriteria Kesiapan Sumber Daya Belum Terverifikasi',
        description: 'Parameter kesiapan sumber daya internal masih ditandai PENDING_INTERNAL_CGK_SOURCE pada evaluasi sintetis.',
        objectiveCode: 'SYNTH-OBJ-RFF-COORD',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        evidenceIds: ['ev_aar_eval_01'],
        sourceVerificationStatus: 'PENDING_VERIFICATION',
      },
    ],
    recommendations: [
      {
        actionId: 'aar_act_01',
        title: 'Verifikasi Dokumen Acuan Internal AEP/SOP',
        correctiveActionSummary: 'Lakukan inventarisasi dan verifikasi dokumen acuan resmi secara terpisah sebelum membuka fase produksi atau latihan penuh.',
        linkedFindingIds: ['aar_fnd_01'],
        linkedAfiIds: ['aar_afi_01'],
        ownerAgencyCode: 'SYNTH-AG-ARFF',
        ownerRoleCode: 'SYNTH-ROLE-EVALUATOR',
        priority: 'medium',
        targetWindowLabel: 'PENDING_MGMT_DECISION',
        verificationNote: 'Memerlukan bukti dokumen resmi yang ditandatangani pemilik proses.',
        actionStatus: 'deferred_pending_source',
        isOperationalMandate: false,
      },
    ],
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepAarCapability =
  | 'aep.aar.read'
  | 'aep.aar.create'
  | 'aep.aar.edit'
  | 'aep.aar.submit'
  | 'aep.aar.approve'
  | 'aep.aar.approve_executive'
  | 'aep.aar.archive'
  | 'aep.aar.restricted_read'
  | 'aep.aar.export';

interface AepAarCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_AAR_RBAC_MATRIX: Record<AepAarCapability, AepAarCapabilityRule> = {
  'aep.aar.read': {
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
    description: 'Baca After Action Report (AAR) non-terbatas.',
  },
  'aep.aar.create': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Buat draf After Action Report (AAR) berbasis bukti.',
  },
  'aep.aar.edit': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Sunting draf AAR, keterlacakan bukti, dan usulan tindakan korektif.',
  },
  'aep.aar.submit': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Ajukan draf AAR ke antrean tinjauan manajemen manusia.',
  },
  'aep.aar.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak AAR (SoD wajib, finalisasi memerlukan human approval).',
  },
  'aep.aar.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan eksekutif wajib untuk AAR berklasifikasi L3/L4.',
  },
  'aep.aar.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan AAR (immutable).',
  },
  'aep.aar.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca AAR berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.aar.export': {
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
    description: 'Ekspor CSV aman (formula-injection neutralized) & tampilan cetak A4 AAR.',
  },
};

export function hasAepAarCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepAarCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_AAR_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
