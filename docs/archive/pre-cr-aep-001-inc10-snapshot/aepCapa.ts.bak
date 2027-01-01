/**
 * ARFF CORE — CR-AEP-001 Increment 09
 * Corrective Action Monitoring (CAPA) Contracts, Overdue & Completeness Calculators,
 * Deterministic Synthetic Seed Payload, & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · Independent Human Verification Mandatory · USD 0.
 * Zero fabricated findings, evidence, root causes, or official CGK mandates.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–08 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';
import type { AepEvalSourceVerification } from './aepEvaluation.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_CAPA_SCHEMA_VERSION = 'cr-aep-capa-v1.0';

export const AEP_CAPA_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · PEMANTAUAN TINDAKAN KOREKTIF & PREVENTIF (CAPA) — PENUTUPAN WAJIB VERIFIKASI MANUSIA INDEPENDEN';

export const AEP_CAPA_HONESTY_NOTICE =
  'Tidak ada temuan, bukti penyelesaian, atau akar masalah fiktif. Penutupan CAPA wajib diverifikasi manusia yang independen dari pelaksana tindakan (PIC).';

export type AepCapaStatus =
  | 'open'
  | 'in_progress'
  | 'pending_verification'
  | 'closed'
  | 'reopened'
  | 'cancelled';

export type AepCapaPriority = 'informational' | 'low' | 'medium' | 'high' | 'critical';

export type AepCapaRcaMethod =
  | 'five_whys_human'
  | 'contributing_factors'
  | 'pending_investigation';

export type AepCapaEffectivenessOutcome =
  | 'effective_observed'
  | 'partially_effective'
  | 'not_effective'
  | 'pending_verification';

export type AepCapaOverdueState =
  | 'on_track'
  | 'due_soon'
  | 'overdue'
  | 'closed'
  | 'cancelled';

export interface AepCapaRca {
  readonly method: AepCapaRcaMethod;
  readonly rootCauseStatement: string;
  readonly contributingFactors: readonly string[];
  readonly verificationStatus: AepEvalSourceVerification;
  readonly analyzedByUid: string | null;
  readonly analyzedByName: string | null;
}

export interface AepCapaActionItem {
  readonly itemId: string;
  readonly kind: 'corrective' | 'preventive';
  readonly description: string;
  readonly ownerNote: string;
  readonly completed: boolean;
  readonly isOperationalMandate: false;
}

export interface AepCapaProgressUpdate {
  readonly updateId: string;
  readonly recordedAt: string;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly progressPercent: number;
  readonly note: string;
}

export interface AepCapaEvidenceItem {
  readonly evidenceId: string;
  readonly label: string;
  readonly summary: string;
  readonly sourceRef: string;
  readonly capturedAt: string;
  readonly uploadedByUid: string;
  readonly uploadedByName: string;
  readonly verifiedByHuman: boolean;
}

export interface AepCapaEffectivenessVerification {
  readonly verifiedByUid: string;
  readonly verifiedByName: string;
  readonly verifiedAt: string;
  readonly methodSummary: string;
  readonly outcome: AepCapaEffectivenessOutcome;
  readonly followUpNote: string;
  readonly isIndependentFromPic: boolean;
}

export interface AepCapaLineage {
  readonly sourceEvaluationId: string | null;
  readonly sourceEvaluationCode: string | null;
  readonly sourceAarId: string | null;
  readonly sourceAarCode: string | null;
  readonly sourceFindingId: string | null;
  readonly sourceAfiId: string | null;
  readonly sourceRecommendationId: string | null;
  readonly sourceEvidenceIds: readonly string[];
}

export interface AepCapaPayload {
  readonly capaCode: string;
  readonly title: string;
  readonly findingSummary: string;
  readonly objectiveCode: string | null;
  readonly priority: AepCapaPriority;
  readonly targetDueDate: string; // YYYY-MM-DD
  readonly picUid: string;
  readonly picName: string;
  readonly picAgencyCode: string;
  readonly picRoleCode: string;
  readonly lineage: AepCapaLineage;
  readonly rootCauseAnalysis: AepCapaRca;
  readonly actionPlan: readonly AepCapaActionItem[];
  readonly progressPercent: number;
  readonly progressUpdates: readonly AepCapaProgressUpdate[];
  readonly completionEvidence: readonly AepCapaEvidenceItem[];
  readonly effectivenessVerification: AepCapaEffectivenessVerification | null;
}

export interface AepCapaRecord {
  readonly capaId: string;
  readonly capaCode: string;
  readonly schemaVersion: typeof AEP_CAPA_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly isOperationalMandate: false;
  readonly independentVerificationRequired: true;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly honestyNotice: string;
  readonly status: AepCapaStatus;
  readonly payload: AepCapaPayload;
  readonly snapshotSha256: string;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly closedByUid: string | null;
  readonly closedByName: string | null;
  readonly closedAt: string | null;
  readonly closureComment: string;
  readonly reopenReason: string;
  readonly cancelledReason: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AepCapaValidationIssue {
  readonly code: string;
  readonly severity: 'blocking' | 'warning';
  readonly refId: string;
  readonly message: string;
}

export interface AepCapaDashboardSummary {
  readonly total: number;
  readonly open: number;
  readonly inProgress: number;
  readonly pendingVerification: number;
  readonly closed: number;
  readonly reopened: number;
  readonly overdue: number;
  readonly dueSoon: number;
  readonly pendingRcaVerification: number;
}

export const AEP_CAPA_STATUS_LABELS: Record<AepCapaStatus, string> = {
  open: 'Terbuka (Open)',
  in_progress: 'Dalam Pelaksanaan',
  pending_verification: 'Menunggu Verifikasi Independen',
  closed: 'Ditutup (Terverifikasi)',
  reopened: 'Dibuka Kembali (Reopened)',
  cancelled: 'Dibatalkan (Immutable)',
};

export const AEP_CAPA_PRIORITY_LABELS: Record<AepCapaPriority, string> = {
  informational: 'Informasional',
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
};

export const AEP_CAPA_RCA_METHOD_LABELS: Record<AepCapaRcaMethod, string> = {
  five_whys_human: 'Analisis 5-Why (Manusia)',
  contributing_factors: 'Faktor Kontribusi (Manusia)',
  pending_investigation: 'Menunggu Investigasi',
};

export const AEP_CAPA_EFFECTIVENESS_LABELS: Record<AepCapaEffectivenessOutcome, string> = {
  effective_observed: 'Efektif (Teramati dengan Bukti)',
  partially_effective: 'Efektif Sebagian',
  not_effective: 'Belum Efektif',
  pending_verification: 'PENDING VERIFICATION',
};

export const AEP_CAPA_OVERDUE_LABELS: Record<AepCapaOverdueState, string> = {
  on_track: 'Sesuai Jadwal',
  due_soon: 'Mendekati Tenggat',
  overdue: 'Melewati Tenggat (Overdue)',
  closed: 'Selesai',
  cancelled: 'Dibatalkan',
};

// ============================================================================
// LIFECYCLE STATE MACHINE
// ============================================================================

const ALLOWED_CAPA_TRANSITIONS: Record<AepCapaStatus, readonly AepCapaStatus[]> = {
  open: ['in_progress', 'cancelled'],
  in_progress: ['pending_verification', 'open', 'cancelled'],
  pending_verification: ['closed', 'in_progress', 'cancelled'],
  closed: ['reopened'],
  reopened: ['in_progress', 'pending_verification', 'cancelled'],
  cancelled: [],
};

export function canTransitionCapaStatus(from: AepCapaStatus, to: AepCapaStatus): boolean {
  return ALLOWED_CAPA_TRANSITIONS[from].includes(to);
}

export function isRestrictedCapaConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// OVERDUE, DASHBOARD & READINESS CALCULATORS (PURE, DETERMINISTIC)
// ============================================================================

export function computeCapaOverdueState(
  record: Pick<AepCapaRecord, 'status' | 'payload'>,
  nowIso: string,
  dueSoonDays = 7
): AepCapaOverdueState {
  if (record.status === 'closed') return 'closed';
  if (record.status === 'cancelled') return 'cancelled';

  const dueMs = Date.parse(`${record.payload.targetDueDate}T23:59:59.999Z`);
  const nowMs = Date.parse(nowIso);
  if (Number.isNaN(dueMs) || Number.isNaN(nowMs)) return 'on_track';
  if (nowMs > dueMs) return 'overdue';
  const diffDays = (dueMs - nowMs) / (1000 * 60 * 60 * 24);
  if (diffDays <= dueSoonDays) return 'due_soon';
  return 'on_track';
}

export function computeCapaDashboardSummary(
  records: readonly AepCapaRecord[],
  nowIso: string
): AepCapaDashboardSummary {
  let open = 0;
  let inProgress = 0;
  let pendingVerification = 0;
  let closed = 0;
  let reopened = 0;
  let overdue = 0;
  let dueSoon = 0;
  let pendingRcaVerification = 0;

  for (const r of records) {
    if (r.status === 'open') open++;
    else if (r.status === 'in_progress') inProgress++;
    else if (r.status === 'pending_verification') pendingVerification++;
    else if (r.status === 'closed') closed++;
    else if (r.status === 'reopened') reopened++;

    const ov = computeCapaOverdueState(r, nowIso);
    if (ov === 'overdue') overdue++;
    else if (ov === 'due_soon') dueSoon++;

    if (r.payload.rootCauseAnalysis.verificationStatus === 'PENDING_VERIFICATION') {
      pendingRcaVerification++;
    }
  }

  return {
    total: records.length,
    open,
    inProgress,
    pendingVerification,
    closed,
    reopened,
    overdue,
    dueSoon,
    pendingRcaVerification,
  };
}

export function validateCapaClosureReadiness(
  payload: AepCapaPayload
): AepCapaValidationIssue[] {
  const issues: AepCapaValidationIssue[] = [];

  if (payload.rootCauseAnalysis.method === 'pending_investigation') {
    issues.push({
      code: 'RCA_PENDING_INVESTIGATION',
      severity: 'blocking',
      refId: payload.capaCode,
      message: 'Analisis akar masalah (RCA) belum diselesaikan (masih pending_investigation).',
    });
  }
  if (payload.rootCauseAnalysis.rootCauseStatement.trim().length < 10) {
    issues.push({
      code: 'RCA_STATEMENT_INCOMPLETE',
      severity: 'blocking',
      refId: payload.capaCode,
      message: 'Pernyataan akar masalah (RCA) minimal 10 karakter berbasis fakta/bukti.',
    });
  }
  if (payload.rootCauseAnalysis.verificationStatus === 'PENDING_VERIFICATION') {
    issues.push({
      code: 'RCA_PENDING_VERIFICATION',
      severity: 'warning',
      refId: payload.capaCode,
      message: 'RCA masih berstatus PENDING VERIFICATION terhadap sumber resmi.',
    });
  }
  if (payload.actionPlan.length === 0) {
    issues.push({
      code: 'ACTION_PLAN_EMPTY',
      severity: 'blocking',
      refId: payload.capaCode,
      message: 'Rencana tindakan korektif/preventif wajib memiliki minimal 1 item.',
    });
  }
  if (payload.completionEvidence.length === 0) {
    issues.push({
      code: 'COMPLETION_EVIDENCE_MISSING',
      severity: 'blocking',
      refId: payload.capaCode,
      message: 'Bukti penyelesaian (Evidence of Completion) wajib dilampirkan sebelum verifikasi/penutupan.',
    });
  }
  if (payload.completionEvidence.some((e) => !e.verifiedByHuman)) {
    issues.push({
      code: 'COMPLETION_EVIDENCE_UNVERIFIED',
      severity: 'warning',
      refId: payload.capaCode,
      message: 'Terdapat bukti penyelesaian yang belum ditandai terverifikasi manusia.',
    });
  }
  if (!payload.effectivenessVerification) {
    issues.push({
      code: 'EFFECTIVENESS_VERIFICATION_MISSING',
      severity: 'blocking',
      refId: payload.capaCode,
      message: 'Verifikasi efektivitas oleh manusia independen wajib ada sebelum penutupan CAPA.',
    });
  } else {
    if (payload.effectivenessVerification.outcome !== 'effective_observed') {
      issues.push({
        code: 'EFFECTIVENESS_NOT_CONFIRMED',
        severity: 'blocking',
        refId: payload.capaCode,
        message: `Hasil verifikasi efektivitas (${payload.effectivenessVerification.outcome}) belum efektif dengan bukti.`,
      });
    }
    if (!payload.effectivenessVerification.isIndependentFromPic) {
      issues.push({
        code: 'VERIFIER_NOT_INDEPENDENT',
        severity: 'blocking',
        refId: payload.capaCode,
        message: 'Verifikator efektivitas wajib independen dari pelaksana tindakan (PIC).',
      });
    }
  }

  return issues;
}

// ============================================================================
// DETERMINISTIC SYNTHETIC SEED PAYLOAD (exact Inc. 01–08 codes, zero CGK data)
// ============================================================================

export function buildSyntheticSeedCapaPayload(): AepCapaPayload {
  return {
    capaCode: 'CAPA-SYNTH-TTX-01',
    title: 'Verifikasi Sumber Resmi Kriteria Kesiapan Sumber Daya [SYNTHETIC]',
    findingSummary: 'Parameter kriteria kesiapan sumber daya internal masih ditandai PENDING_INTERNAL_CGK_SOURCE pada evaluasi dan AAR sintetis.',
    objectiveCode: 'SYNTH-OBJ-RFF-COORD',
    priority: 'medium',
    targetDueDate: '2027-01-15',
    picUid: 'ops_pic_01',
    picName: 'Pelaksana Simulasi (PIC)',
    picAgencyCode: 'SYNTH-AG-ARFF',
    picRoleCode: 'SYNTH-ROLE-EVALUATOR',
    lineage: {
      sourceEvaluationId: null,
      sourceEvaluationCode: 'EVAL-SYNTH-TTX-01',
      sourceAarId: null,
      sourceAarCode: 'AAR-SYNTH-TTX-01',
      sourceFindingId: 'aar_fnd_01',
      sourceAfiId: 'aar_afi_01',
      sourceRecommendationId: 'aar_act_01',
      sourceEvidenceIds: ['ev_aar_eval_01'],
    },
    rootCauseAnalysis: {
      method: 'contributing_factors',
      rootCauseStatement: 'Dokumen acuan internal AEP/SOP resmi belum diotorisasi untuk diimpor ke lingkungan non-produksi sintetis.',
      contributingFactors: [
        'Pembatasan ketat mode NON-PRODUCTION SYNTHETIC ONLY',
        'Sumber resmi internal berstatus PENDING_INTERNAL_CGK_SOURCE',
      ],
      verificationStatus: 'PENDING_VERIFICATION',
      analyzedByUid: 'eval_demo_01',
      analyzedByName: 'Evaluator Demo 01',
    },
    actionPlan: [
      {
        itemId: 'capa_item_01',
        kind: 'corrective',
        description: 'Inventarisasi daftar dokumen referensi internal yang diperlukan tanpa mengarang isi regulasi.',
        ownerNote: 'Koordinasi terpisah saat fase pra-produksi disetujui.',
        completed: false,
        isOperationalMandate: false,
      },
      {
        itemId: 'capa_item_02',
        kind: 'preventive',
        description: 'Pertahankan penanda PENDING VERIFICATION otomatis untuk setiap kriteria tanpa sumber terverifikasi.',
        ownerNote: 'Kontrol pencegahan pada template evaluasi & AAR berikutnya.',
        completed: false,
        isOperationalMandate: false,
      },
    ],
    progressPercent: 25,
    progressUpdates: [
      {
        updateId: 'prog_seed_01',
        recordedAt: '2026-12-28T11:00:00.000Z',
        recordedByUid: 'ops_pic_01',
        recordedByName: 'Pelaksana Simulasi (PIC)',
        progressPercent: 25,
        note: 'Daftar awal kebutuhan verifikasi sumber telah diidentifikasi (simulasi sintetis).',
      },
    ],
    completionEvidence: [],
    effectivenessVerification: null,
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepCapaCapability =
  | 'aep.capa.read'
  | 'aep.capa.create'
  | 'aep.capa.update_progress'
  | 'aep.capa.verify'
  | 'aep.capa.close'
  | 'aep.capa.close_executive'
  | 'aep.capa.reopen'
  | 'aep.capa.cancel'
  | 'aep.capa.restricted_read'
  | 'aep.capa.export';

interface AepCapaCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_CAPA_RBAC_MATRIX: Record<AepCapaCapability, AepCapaCapabilityRule> = {
  'aep.capa.read': {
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
    description: 'Baca register CAPA non-terbatas dan dashboard pemantauan.',
  },
  'aep.capa.create': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Buat entri CAPA dari Evaluation atau approved AAR.',
  },
  'aep.capa.update_progress': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
    ],
    description: 'Perbarui progres, RCA, rencana tindakan, dan unggah bukti penyelesaian.',
  },
  'aep.capa.verify': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'safety_risk_officer',
      'evaluator',
    ],
    description: 'Lakukan verifikasi efektivitas independen dari pelaksana tindakan (PIC).',
  },
  'aep.capa.close': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui penutupan CAPA setelah verifikasi independen lengkap (SoD wajib).',
  },
  'aep.capa.close_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan eksekutif wajib untuk penutupan CAPA berklasifikasi L3/L4.',
  },
  'aep.capa.reopen': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Buka kembali CAPA yang sudah ditutup disertai alasan tercatat.',
  },
  'aep.capa.cancel': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Batalkan CAPA secara immutable dengan alasan tercatat.',
  },
  'aep.capa.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca CAPA berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.capa.export': {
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
    description: 'Ekspor CSV aman (formula-injection neutralized) dari register CAPA.',
  },
};

export function hasAepCapaCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepCapaCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_CAPA_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
