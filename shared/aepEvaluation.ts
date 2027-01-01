/**
 * ARFF CORE — CR-AEP-001 Increment 07
 * Exercise Evaluation Contracts, Evidence-Based Qualitative Rating Model,
 * Pure Completeness Validator, Seed Synthetic Payload, & Granular RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · Human Assessment Only · USD 0.
 * Zero fabricated numeric scores, zero invented weights, zero fabricated response standards/regulations.
 * Criteria without a verified source are explicitly marked PENDING VERIFICATION.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–06 files.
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

export const AEP_EVAL_SCHEMA_VERSION = 'cr-aep-eval-v1.0';

export const AEP_EVAL_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · EVALUASI BERBASIS BUKTI & PENILAIAN MANUSIA (TANPA SKOR/BOBOT OTOMATIS)';

export const AEP_EVAL_NO_SCORE_NOTICE =
  'Tidak ada skor numerik, bobot penilaian, atau standar respons yang dikarang. Kriteria tanpa sumber terverifikasi ditandai PENDING VERIFICATION.';

export type AepEvalStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepEvalSourceVerification =
  | 'VERIFIED_PUBLIC_STANDARD'
  | 'PENDING_VERIFICATION'
  | 'SYNTHETIC_PLACEHOLDER';

export type AepEvalQualitativeRating =
  | 'demonstrated_observed'
  | 'partially_observed'
  | 'not_observed'
  | 'pending_verification';

export type AepEvalChecklistStatus =
  | 'met_observed'
  | 'partial_observed'
  | 'not_met_observed'
  | 'not_applicable'
  | 'pending_verification';

export type AepEvalEvidenceType =
  | 'ttx_observer_note'
  | 'ttx_delivery_log'
  | 'ttx_response_log'
  | 'coord_log_entry'
  | 'manual_document_ref';

export type AepEvalFindingCategory =
  | 'strength'
  | 'finding'
  | 'area_for_improvement';

export type AepEvalFindingSeverity =
  | 'informational'
  | 'minor'
  | 'major'
  | 'critical_safety_concern';

export interface AepEvalEvidenceRef {
  readonly evidenceId: string;
  readonly evidenceType: AepEvalEvidenceType;
  readonly sourceRefId: string;
  readonly label: string;
  readonly summary: string;
  readonly capturedAt: string;
  readonly verifiedByHuman: boolean;
}

export interface AepEvalEvaluatorAssignment {
  readonly assignmentId: string;
  readonly evaluatorUid: string;
  readonly evaluatorName: string;
  readonly roleCode: string;
  readonly focusArea: string;
  readonly isIndependentFromController: boolean;
}

export interface AepEvalObjectiveAssessment {
  readonly assessmentId: string;
  readonly objectiveCode: string;
  readonly objectiveLabel: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly qualitativeRating: AepEvalQualitativeRating;
  readonly evidenceIds: readonly string[];
  readonly evaluatorRationale: string;
  readonly assessedByName: string;
}

export interface AepEvalChecklistItem {
  readonly itemId: string;
  readonly criteriaCode: string;
  readonly criteriaLabel: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly checkStatus: AepEvalChecklistStatus;
  readonly assignedEvaluatorUid: string | null;
  readonly evidenceIds: readonly string[];
  readonly observationNote: string;
}

export interface AepEvalTimelineEntry {
  readonly entryId: string;
  readonly eventId: string;
  readonly milestoneLabel: string;
  readonly observedSimElapsedSeconds: number | null;
  readonly referenceStandardLabel: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
  readonly evidenceIds: readonly string[];
  readonly humanAnalysisNote: string;
}

export interface AepEvalCommAssessment {
  readonly commAssessId: string;
  readonly fromAgencyCode: string;
  readonly toAgencyCode: string;
  readonly channelSummary: string;
  readonly qualitativeRating: AepEvalQualitativeRating;
  readonly evidenceIds: readonly string[];
  readonly evaluatorNote: string;
}

export interface AepEvalFindingItem {
  readonly findingId: string;
  readonly category: AepEvalFindingCategory;
  readonly severity: AepEvalFindingSeverity;
  readonly title: string;
  readonly description: string;
  readonly objectiveCode: string | null;
  readonly criteriaCode: string | null;
  readonly evidenceIds: readonly string[];
  readonly suggestedFocusArea: string;
  readonly sourceVerificationStatus: AepEvalSourceVerification;
}

export interface AepEvalPayload {
  readonly evaluationCode: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceScenarioId: string | null;
  readonly sourceScenarioCode: string | null;
  readonly sourceMselId: string | null;
  readonly sourceMselCode: string | null;
  readonly sourceTtxSessionId: string | null;
  readonly sourceTtxSessionCode: string | null;
  readonly sourceCoordPlanId: string | null;
  readonly sourceCoordPlanCode: string | null;
  readonly evidenceRefs: readonly AepEvalEvidenceRef[];
  readonly evaluatorAssignments: readonly AepEvalEvaluatorAssignment[];
  readonly objectiveAssessments: readonly AepEvalObjectiveAssessment[];
  readonly checklistItems: readonly AepEvalChecklistItem[];
  readonly timelineEvaluations: readonly AepEvalTimelineEntry[];
  readonly commAssessments: readonly AepEvalCommAssessment[];
  readonly findings: readonly AepEvalFindingItem[];
}

export interface AepEvalRecord {
  readonly evaluationId: string;
  readonly evaluationCode: string;
  readonly schemaVersion: typeof AEP_EVAL_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly autoScoringEnabled: false;
  readonly weightedRubricEnabled: false;
  readonly humanAssessmentOnly: true;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly noScoreNotice: string;
  readonly status: AepEvalStatus;
  readonly payload: AepEvalPayload;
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

export interface AepEvalValidationIssue {
  readonly code: string;
  readonly severity: 'blocking' | 'warning';
  readonly refId: string;
  readonly message: string;
}

export const AEP_EVAL_STATUS_LABELS: Record<AepEvalStatus, string> = {
  draft: 'Draf Evaluasi',
  in_review: 'Dalam Tinjauan Manusia',
  approved: 'Disetujui (Terkunci)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan',
};

export const AEP_EVAL_RATING_LABELS: Record<AepEvalQualitativeRating, string> = {
  demonstrated_observed: 'Teramati dengan Bukti',
  partially_observed: 'Teramati Sebagian',
  not_observed: 'Belum Teramati',
  pending_verification: 'PENDING VERIFICATION',
};

export const AEP_EVAL_CHECK_LABELS: Record<AepEvalChecklistStatus, string> = {
  met_observed: 'Terpenuhi (Teramati)',
  partial_observed: 'Sebagian (Teramati)',
  not_met_observed: 'Belum Terpenuhi (Teramati)',
  not_applicable: 'Tidak Berlaku',
  pending_verification: 'PENDING VERIFICATION',
};

export const AEP_EVAL_VERIFICATION_LABELS: Record<AepEvalSourceVerification, string> = {
  VERIFIED_PUBLIC_STANDARD: 'Standar Publik Terverifikasi',
  PENDING_VERIFICATION: 'PENDING VERIFICATION',
  SYNTHETIC_PLACEHOLDER: 'Placeholder Sintetis',
};

export const AEP_EVAL_FINDING_CATEGORY_LABELS: Record<AepEvalFindingCategory, string> = {
  strength: 'Kekuatan (Strength)',
  finding: 'Temuan (Finding)',
  area_for_improvement: 'Area Peningkatan (AFI)',
};

export const AEP_EVAL_FINDING_SEVERITY_LABELS: Record<AepEvalFindingSeverity, string> = {
  informational: 'Informasional',
  minor: 'Minor',
  major: 'Mayor',
  critical_safety_concern: 'Perhatian Keselamatan Kritis',
};

export const AEP_EVAL_EVIDENCE_TYPE_LABELS: Record<AepEvalEvidenceType, string> = {
  ttx_observer_note: 'Catatan Observer TTX',
  ttx_delivery_log: 'Log Inject TTX',
  ttx_response_log: 'Log Respons Peserta',
  coord_log_entry: 'Log Koordinasi Antarinstansi',
  manual_document_ref: 'Referensi Dokumen Manual',
};

export const AEP_EVAL_STATUS_TRANSITIONS: Record<AepEvalStatus, readonly AepEvalStatus[]> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['draft', 'in_review', 'archived'],
  archived: [],
};

export function canTransitionEvalStatus(from: AepEvalStatus, to: AepEvalStatus): boolean {
  return (AEP_EVAL_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isRestrictedEvalConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// PURE DETERMINISTIC COMPLETENESS & EVIDENCE-LINK VALIDATOR
// ============================================================================

export function validateEvaluationCompleteness(
  payload: Pick<
    AepEvalPayload,
    | 'evidenceRefs'
    | 'evaluatorAssignments'
    | 'objectiveAssessments'
    | 'checklistItems'
    | 'timelineEvaluations'
    | 'commAssessments'
    | 'findings'
  >
): AepEvalValidationIssue[] {
  const issues: AepEvalValidationIssue[] = [];
  const validEvIds = new Set(payload.evidenceRefs.map((e) => e.evidenceId));

  if (payload.evaluatorAssignments.length === 0) {
    issues.push({
      code: 'NO_EVALUATOR_ASSIGNED',
      severity: 'blocking',
      refId: 'evaluatorAssignments',
      message: 'Evaluasi wajib menetapkan minimal satu evaluator manusia.',
    });
  }

  for (const ev of payload.evaluatorAssignments) {
    if (!ev.isIndependentFromController) {
      issues.push({
        code: 'EVALUATOR_NOT_INDEPENDENT',
        severity: 'warning',
        refId: ev.assignmentId,
        message: `Evaluator "${ev.evaluatorName}" ditandai tidak independen dari pengendali latihan.`,
      });
    }
  }

  for (const obj of payload.objectiveAssessments) {
    const missingRefs = obj.evidenceIds.filter((id) => !validEvIds.has(id));
    if (missingRefs.length > 0) {
      issues.push({
        code: 'INVALID_EVIDENCE_REF',
        severity: 'blocking',
        refId: obj.assessmentId,
        message: `Objektif ${obj.objectiveCode} merujuk ID bukti tidak ditemukan: ${missingRefs.join(', ')}.`,
      });
    }
    if (
      (obj.qualitativeRating === 'demonstrated_observed' ||
        obj.qualitativeRating === 'partially_observed') &&
      obj.evidenceIds.length === 0
    ) {
      issues.push({
        code: 'MISSING_EVIDENCE_FOR_ASSESSMENT',
        severity: 'blocking',
        refId: obj.assessmentId,
        message: `Penilaian objektif ${obj.objectiveCode} (${obj.qualitativeRating}) wajib menyertakan minimal satu bukti.`,
      });
    }
    if (obj.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'PENDING_VERIFICATION_CRITERION',
        severity: 'warning',
        refId: obj.assessmentId,
        message: `Objektif ${obj.objectiveCode} berstatus PENDING VERIFICATION (menunggu sumber resmi).`,
      });
    }
  }

  for (const item of payload.checklistItems) {
    const missingRefs = item.evidenceIds.filter((id) => !validEvIds.has(id));
    if (missingRefs.length > 0) {
      issues.push({
        code: 'INVALID_EVIDENCE_REF',
        severity: 'blocking',
        refId: item.itemId,
        message: `Checklist ${item.criteriaCode} merujuk ID bukti tidak ditemukan: ${missingRefs.join(', ')}.`,
      });
    }
    if (
      (item.checkStatus === 'met_observed' ||
        item.checkStatus === 'partial_observed' ||
        item.checkStatus === 'not_met_observed') &&
      item.evidenceIds.length === 0
    ) {
      issues.push({
        code: 'MISSING_EVIDENCE_FOR_CHECKLIST',
        severity: 'blocking',
        refId: item.itemId,
        message: `Item checklist ${item.criteriaCode} wajib menyertakan minimal satu referensi bukti.`,
      });
    }
    if (item.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'PENDING_VERIFICATION_CRITERION',
        severity: 'warning',
        refId: item.itemId,
        message: `Kriteria ${item.criteriaCode} ditandai PENDING VERIFICATION (tanpa sumber terverifikasi).`,
      });
    }
  }

  for (const f of payload.findings) {
    const missingRefs = f.evidenceIds.filter((id) => !validEvIds.has(id));
    if (missingRefs.length > 0) {
      issues.push({
        code: 'INVALID_EVIDENCE_REF',
        severity: 'blocking',
        refId: f.findingId,
        message: `Temuan "${f.title}" merujuk ID bukti tidak ditemukan: ${missingRefs.join(', ')}.`,
      });
    }
    if (f.evidenceIds.length === 0) {
      issues.push({
        code: 'MISSING_EVIDENCE_FOR_FINDING',
        severity: 'blocking',
        refId: f.findingId,
        message: `Strength/Finding/AFI "${f.title}" wajib terhubung ke minimal satu bukti observasi.`,
      });
    }
  }

  for (const t of payload.timelineEvaluations) {
    if (t.sourceVerificationStatus === 'PENDING_VERIFICATION') {
      issues.push({
        code: 'PENDING_VERIFICATION_TIMELINE',
        severity: 'warning',
        refId: t.entryId,
        message: `Milestone waktu "${t.milestoneLabel}" menunggu verifikasi standar sumber resmi (PENDING VERIFICATION).`,
      });
    }
  }

  for (const c of payload.commAssessments) {
    if (c.qualitativeRating !== 'pending_verification' && c.evidenceIds.length === 0) {
      issues.push({
        code: 'MISSING_EVIDENCE_FOR_COMM',
        severity: 'blocking',
        refId: c.commAssessId,
        message: `Evaluasi komunikasi ${c.fromAgencyCode}→${c.toAgencyCode} wajib memiliki referensi bukti.`,
      });
    }
  }

  return issues;
}

// ============================================================================
// DETERMINISTIC SYNTHETIC SEED PAYLOAD (zero scores, zero fabricated CGK data)
// ============================================================================

export function buildSyntheticSeedEvalPayload(): AepEvalPayload {
  return {
    evaluationCode: 'EVAL-SYNTH-TTX-01',
    title: 'Evaluasi Berbasis Bukti Simulasi Tabletop [SYNTHETIC]',
    summary:
      'Penilaian kualitatif oleh evaluator manusia berbasis catatan observasi dan log simulasi sintetis tanpa skor numerik maupun bobot penilaian otomatis.',
    sourceScenarioId: 'aep_scn_seed_ttx_v1',
    sourceScenarioCode: 'SCN-SYNTH-TTX-01',
    sourceMselId: null,
    sourceMselCode: 'MSEL-SYNTH-TTX-01',
    sourceTtxSessionId: null,
    sourceTtxSessionCode: 'TTX-SYNTH-2026-01',
    sourceCoordPlanId: null,
    sourceCoordPlanCode: 'COORD-SYNTH-TTX-01',
    evidenceRefs: [
      {
        evidenceId: 'ev_obs_notif_01',
        evidenceType: 'ttx_observer_note',
        sourceRefId: 'ttx_obs_seed_01',
        label: 'LOG-OBS-SIM-001',
        summary: 'Peserta mengonfirmasi pesan notifikasi awal dan mengulang informasi inti pada kanal simulasi.',
        capturedAt: '2026-12-28T08:05:00.000Z',
        verifiedByHuman: true,
      },
      {
        evidenceId: 'ev_crd_ats_arff',
        evidenceType: 'coord_log_entry',
        sourceRefId: 'crd_log_seed_01',
        label: 'LOG-CRD-SIM-001',
        summary: 'Koordinasi simulasi ATS→ARFF terkirim dan memperoleh konfirmasi (ACK) dari pengendali.',
        capturedAt: '2026-12-28T08:06:30.000Z',
        verifiedByHuman: true,
      },
    ],
    evaluatorAssignments: [
      {
        assignmentId: 'eval_asgn_01',
        evaluatorUid: 'sim_eval_01',
        evaluatorName: 'Evaluator Utama (Simulasi)',
        roleCode: 'SYNTH-ROLE-EVALUATOR',
        focusArea: 'Alur notifikasi awal & komunikasi antarinstansi simulasi.',
        isIndependentFromController: true,
      },
    ],
    objectiveAssessments: [
      {
        assessmentId: 'obj_as_notif',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        objectiveLabel: 'Alur Notifikasi & Aktivasi Awal [SYNTHETIC]',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        qualitativeRating: 'demonstrated_observed',
        evidenceIds: ['ev_obs_notif_01'],
        evaluatorRationale: 'Pengulangan pesan inti teramati jelas pada log catatan observer simulasi.',
        assessedByName: 'Evaluator Utama (Simulasi)',
      },
      {
        assessmentId: 'obj_as_rff',
        objectiveCode: 'SYNTH-OBJ-RFF-COORD',
        objectiveLabel: 'Koordinasi Respons & Evaluasi Waktu Tanggap [SYNTHETIC]',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        qualitativeRating: 'pending_verification',
        evidenceIds: [],
        evaluatorRationale: 'Simulasi meja diskusi tidak mengukur mobilisasi fisik; standar operasional internal berstatus PENDING VERIFICATION.',
        assessedByName: 'Evaluator Utama (Simulasi)',
      },
    ],
    checklistItems: [
      {
        itemId: 'chk_notif_01',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        criteriaLabel: 'Ketepatan Informasi Notifikasi Awal [SYNTHETIC]',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        checkStatus: 'partial_observed',
        assignedEvaluatorUid: 'sim_eval_01',
        evidenceIds: ['ev_obs_notif_01'],
        observationNote: 'Kriteria rinci internal menunggu SOP CGK (PENDING VERIFICATION); konfirmasi pesan inti teramati.',
      },
      {
        itemId: 'chk_rff_time',
        criteriaCode: 'SYNTH-CRIT-RFF-TIME',
        criteriaLabel: 'Pencatatan Waktu Tanggap RFF (Manual) [SYNTHETIC]',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        checkStatus: 'pending_verification',
        assignedEvaluatorUid: 'sim_eval_01',
        evidenceIds: [],
        observationNote: 'Rujukan ICAO Annex 14 9.2.27/9.2.28 berlaku untuk kondisi optimum lapangan; tidak dinilai pada tabletop sintetis.',
      },
    ],
    timelineEvaluations: [
      {
        entryId: 'tl_eval_01',
        eventId: 'EVT-01',
        milestoneLabel: 'Penerimaan & Konfirmasi Notifikasi Awal (Simulasi)',
        observedSimElapsedSeconds: 45,
        referenceStandardLabel: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
        evidenceIds: ['ev_obs_notif_01'],
        humanAnalysisNote: 'Catatan waktu simulasi murni untuk bahan diskusi debrief; tidak dibandingkan ke target numerik tidak terverifikasi.',
      },
    ],
    commAssessments: [
      {
        commAssessId: 'comm_as_01',
        fromAgencyCode: 'SYNTH-AG-ATS',
        toAgencyCode: 'SYNTH-AG-ARFF',
        channelSummary: 'radio_simulasi (kanal terpisah dari operasional nyata)',
        qualitativeRating: 'demonstrated_observed',
        evidenceIds: ['ev_crd_ats_arff'],
        evaluatorNote: 'Pesan awal dan konfirmasi ACK tercatat runtut pada log koordinasi simulasi.',
      },
    ],
    findings: [
      {
        findingId: 'fnd_str_01',
        category: 'strength',
        severity: 'informational',
        title: 'Konfirmasi Ulang Pesan Inti pada Simulasi Awal',
        description: 'Peserta mengonfirmasi ulang informasi utama pada kanal simulasi sebelum melanjutkan pembahasan koordinasi.',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        evidenceIds: ['ev_obs_notif_01'],
        suggestedFocusArea: 'Pertahankan praktik read-back pada latihan berikutnya.',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      },
      {
        findingId: 'fnd_afi_01',
        category: 'area_for_improvement',
        severity: 'minor',
        title: 'Verifikasi Sumber Resmi Kriteria Notifikasi Internal',
        description: 'Tim perencanaan perlu melampirkan referensi resmi AEP/SOP CGK saat otorisasi produksi tersedia.',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        criteriaCode: 'SYNTH-CRIT-NOTIF',
        evidenceIds: ['ev_crd_ats_arff'],
        suggestedFocusArea: 'Tandai dokumen acuan resmi setelah verifikasi internal selesai.',
        sourceVerificationStatus: 'PENDING_VERIFICATION',
      },
    ],
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepEvalCapability =
  | 'aep.eval.read'
  | 'aep.eval.create'
  | 'aep.eval.assess'
  | 'aep.eval.submit'
  | 'aep.eval.approve'
  | 'aep.eval.approve_executive'
  | 'aep.eval.archive'
  | 'aep.eval.restricted_read'
  | 'aep.eval.export';

interface AepEvalCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_EVAL_RBAC_MATRIX: Record<AepEvalCapability, AepEvalCapabilityRule> = {
  'aep.eval.read': {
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
    description: 'Baca evaluasi latihan non-terbatas.',
  },
  'aep.eval.create': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Buat draf evaluasi latihan berbasis bukti.',
  },
  'aep.eval.assess': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Perbarui penilaian kualitatif, checklist, timeline, bukti, dan temuan pada draf.',
  },
  'aep.eval.submit': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Ajukan evaluasi selesai untuk tinjauan manusia.',
  },
  'aep.eval.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak evaluasi latihan (SoD wajib).',
  },
  'aep.eval.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan pimpinan untuk evaluasi berklasifikasi L3/L4.',
  },
  'aep.eval.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan evaluasi latihan (immutable).',
  },
  'aep.eval.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca evaluasi berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.eval.export': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'auditor',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) dari evaluasi & temuan.',
  },
};

export function hasAepEvalCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepEvalCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_EVAL_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
