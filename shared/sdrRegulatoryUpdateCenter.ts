/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Regulatory Update Center Shared Contracts.
 *
 * Reuses SDR-01 Regulatory Knowledge Architecture (`shared/sdrRegulatoryArchitecture.ts`)
 * and canonical types (`shared/knowledgeTypes.ts`, `shared/documentTaxonomy.ts`, `shared/rbac.ts`).
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 *
 * Matches attached flow diagram:
 * Official Regulatory Sources -> Regulatory Update Register -> Source Verification
 * -> Version Comparison -> Impact Analysis -> Human Review -> Daily Knowledge Feed (SDR-03)
 * -> [Baca Ringkasan | Pelajari Regulasi | Tanya AI | Buat Presentasi PPTX]
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import type { ChangeType, RelationshipType } from './knowledgeTypes.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  SDR_PRIMARY_RELATIONSHIP_TYPES,
  type SdrNormativeNature,
  type SdrRegulatoryTier,
} from './sdrRegulatoryArchitecture.ts';

export const SDR_UPDATE_SCHEMA_VERSION = 'cr-sdr-update-center-v1.0';

export const SDR_UPDATE_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN REGULASI RESMI, PERUBAHAN HUKUM, ATAU DAMPAK AKTUAL CGK)';

export const SDR_UPDATE_GOVERNANCE_NOTICE =
  'Monitoring bersifat passive-first & extensible menuju otomatisasi tanpa automated scraping (OD-SDR-03). Sumber belum diperiksa selalu bertanda NOT_CHECKED (lastCheckedAt: null). Dokumen internal CGK tetap BLOCKED (OD-SDR-07). Daily Knowledge Feed SDR-03–14 tetap NOT AUTHORIZED.';

export const SDR_UPDATE_TRANSITION_DISCLAIMER =
  'Tidak ditemukannya suatu klausul pada dokumen pembanding tidak otomatis berarti pencabutan hukum. Wajib verifikasi ketentuan peralihan, amandemen parsial, tanggal berlaku efektif, dan persetujuan reviewer manusia.';

export const SDR_02_ROADMAP_ALIGNMENT_NOTE =
  'Owner Authorization CR-SDR-001 menetapkan SDR-02 sebagai Regulatory Update Center dan Daily Knowledge Feed sebagai SDR-03 (menyelaraskan urutan tabel rekonsiliasi historis SDR-01 tanpa memodifikasi berkas frozen SDR-01).';

export const SDR_UPDATE_REUSED_MODULES: readonly string[] = [
  'shared/sdrRegulatoryArchitecture.ts (5-Tier, Normative Nature, Primary Relationships, Studio Priority)',
  'server/services/sdr/sdrRegulatoryService.ts (Read-Only Reuse Katalog & Clause Traceability SDR-01)',
  'shared/knowledgeTypes.ts (ChangeType, RelationshipType)',
  'shared/documentTaxonomy.ts (ConfidentialityLevel L1–L4)',
  'server/services/comparisonService.ts (Semantik Perbandingan Versi & Transition Disclaimer)',
  'CR-OPS-001 Inc. 01–08 & CR-STAB-001 V1.0 (Preserved Read-Only)',
] as const;

// ============================================================================
// STATUS, CATEGORIES & DIAGRAM ACTION CONSTANTS
// ============================================================================

export type SdrUpdateRegulatoryStatus =
  | 'ACTIVE'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'PENDING_VERIFICATION';

export const SDR_UPDATE_REGULATORY_STATUS_LABELS: Record<SdrUpdateRegulatoryStatus, string> = {
  ACTIVE: 'Active',
  SUPERSEDED: 'Superseded',
  REVOKED: 'Revoked',
  PENDING_VERIFICATION: 'Pending Verification',
};

export type SdrUpdateWorkflowStatus =
  | 'REGISTERED'
  | 'SOURCE_VERIFIED'
  | 'COMPARED'
  | 'IMPACT_ANALYZED'
  | 'PENDING_HUMAN_REVIEW'
  | 'APPROVED_FOR_HANDOVER'
  | 'REJECTED';

export const SDR_UPDATE_WORKFLOW_LABELS: Record<SdrUpdateWorkflowStatus, string> = {
  REGISTERED: 'Terdaftar (Update Register)',
  SOURCE_VERIFIED: 'Sumber Terverifikasi',
  COMPARED: 'Versi Dibandingkan',
  IMPACT_ANALYZED: 'Dampak Dianalisis',
  PENDING_HUMAN_REVIEW: 'Menunggu Human Review',
  APPROVED_FOR_HANDOVER: 'Disetujui untuk Handover',
  REJECTED: 'Ditolak',
};

export type SdrSourceCheckStatus =
  | 'NOT_CHECKED'
  | 'CHECK_PENDING_REVIEW'
  | 'MANUALLY_VERIFIED'
  | 'STALE_NEEDS_RECHECK';

export const SDR_SOURCE_CHECK_LABELS: Record<SdrSourceCheckStatus, string> = {
  NOT_CHECKED: 'Belum Diperiksa',
  CHECK_PENDING_REVIEW: 'Pemeriksaan Menunggu Review',
  MANUALLY_VERIFIED: 'Diverifikasi Manual',
  STALE_NEEDS_RECHECK: 'Perlu Periksa Ulang',
};

export type SdrSourceCategory =
  | 'ICAO'
  | 'JDIH_KEMENHUB'
  | 'DJPU'
  | 'TECHNICAL_REFERENCE'
  | 'CORPORATE_PLACEHOLDER'
  | 'AIRPORT_BLOCKED';

export const SDR_SOURCE_CATEGORY_LABELS: Record<SdrSourceCategory, string> = {
  ICAO: 'ICAO Official',
  JDIH_KEMENHUB: 'JDIH Kemenhub',
  DJPU: 'DJPU Kemenhub',
  TECHNICAL_REFERENCE: 'Referensi Teknis',
  CORPORATE_PLACEHOLDER: 'Tata Kelola Korporat (Placeholder)',
  AIRPORT_BLOCKED: 'Dokumen Bandara Lokal (BLOCKED)',
};

export type SdrChangeRelationKind = RelationshipType | 'NEW_ISSUANCE';

export const SDR_ALLOWED_CHANGE_RELATIONS: readonly SdrChangeRelationKind[] = [
  'NEW_ISSUANCE',
  ...SDR_PRIMARY_RELATIONSHIP_TYPES,
] as const;

export type SdrImpactSeverity = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'INDETERMINATE';

export type SdrImpactDomain =
  | 'SOP_PROSEDUR'
  | 'KESIAPAN_OPERASIONAL'
  | 'ARMADA_PERALATAN'
  | 'PERSONEL_PELATIHAN'
  | 'DOKUMEN_LATIHAN_AEP'
  | 'KNOWLEDGE_FEED_STUDIO';

export const SDR_IMPACT_DOMAIN_LABELS: Record<SdrImpactDomain, string> = {
  SOP_PROSEDUR: 'SOP & Prosedur Operasional',
  KESIAPAN_OPERASIONAL: 'Kesiapan Operasional & Kategori ARFF',
  ARMADA_PERALATAN: 'Armada, Peralatan & Bahan Pemadam',
  PERSONEL_PELATIHAN: 'Personel & Kompetensi',
  DOKUMEN_LATIHAN_AEP: 'Dokumen Latihan / AEP',
  KNOWLEDGE_FEED_STUDIO: 'Daily Knowledge Feed & Studio Materi',
};

export type SdrDigestPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export type SdrHandoverTarget = 'daily_knowledge_feed_sdr03' | 'ai_knowledge_assistant';

export type SdrFeedUserAction =
  | 'baca_ringkasan'
  | 'pelajari_regulasi'
  | 'tanya_ai'
  | 'buat_presentasi_pptx';

export const SDR_FEED_USER_ACTION_LABELS: Record<SdrFeedUserAction, string> = {
  baca_ringkasan: 'Baca Ringkasan',
  pelajari_regulasi: 'Pelajari Regulasi',
  tanya_ai: 'Tanya AI',
  buat_presentasi_pptx: 'Buat Presentasi PPTX',
};

export const SDR_WORKFLOW_STEPS_DIAGRAM: readonly {
  readonly key: string;
  readonly label: string;
}[] = [
  { key: 'official_sources', label: 'Official Regulatory Sources' },
  { key: 'update_register', label: 'Regulatory Update Register' },
  { key: 'source_verification', label: 'Source Verification' },
  { key: 'version_comparison', label: 'Version Comparison' },
  { key: 'impact_analysis', label: 'Impact Analysis' },
  { key: 'human_review', label: 'Human Review' },
  { key: 'daily_knowledge_feed', label: 'Daily Knowledge Feed (SDR-03)' },
] as const;

// ============================================================================
// DATA CONTRACTS
// ============================================================================

export interface SdrOfficialRegulatorySource {
  readonly sourceId: string;
  readonly airportCode: string;
  readonly code: string;
  readonly name: string;
  readonly category: SdrSourceCategory;
  readonly tier: SdrRegulatoryTier;
  readonly issuingBody: string;
  readonly officialPortalUrl: string; // Reference metadata only — zero network/scraping
  readonly description: string;
  readonly monitoringMode: 'PASSIVE_MANUAL_CURATION';
  readonly extensiblePortName: 'AUTOMATED_MONITORING_ADAPTER_PORT';
  readonly scrapingAllowed: false;
  readonly networkCallsAllowed: false;
  readonly sourceCheckStatus: SdrSourceCheckStatus;
  readonly lastCheckedAt: string | null; // Strictly null unless manually checked!
  readonly lastCheckedByUid: string | null;
  readonly lastCheckedByName: string | null;
  readonly checkNote: string;
  readonly internalCgkBlocked: boolean;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly dataOrigin: 'SYNTHETIC';
  readonly updatedAt: string;
}

export interface SdrRegulatoryUpdateRecord {
  readonly updateId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof SDR_UPDATE_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly sourceId: string;
  readonly sourceCode: string;
  readonly sourceName: string;
  readonly sdr01RecordId: string | null;
  readonly tier: SdrRegulatoryTier;
  readonly normativeNature: SdrNormativeNature;
  readonly documentNumber: string;
  readonly title: string;
  readonly changeRelationshipType: SdrChangeRelationKind;
  readonly relatedDocumentNumber: string | null;
  readonly regulatoryStatus: SdrUpdateRegulatoryStatus;
  readonly workflowStatus: SdrUpdateWorkflowStatus;
  // 4 explicitly separated dates (never conflated!)
  readonly publicationDate: string | null; // Tanggal publikasi
  readonly effectiveDate: string | null; // Tanggal berlaku efektif
  readonly verificationDate: string | null; // Tanggal verifikasi manusia (null until verified)
  readonly lastCheckedAt: string | null; // Tanggal pemeriksaan sumber terakhir (null until checked)
  readonly sourceVerified: boolean;
  readonly sourceVerifiedByUid: string | null;
  readonly sourceVerifiedByName: string | null;
  readonly sourceVerificationNote: string;
  readonly comparisonId: string | null;
  readonly impactAnalysisId: string | null;
  readonly summaryNote: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly internalCgkBlocked: boolean;
  readonly dataOrigin: 'SYNTHETIC';
  readonly isFabricatedLegalClaim: false;
  readonly version: number;
  readonly sha256Checksum: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly handoverApprovedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SdrVersionComparisonEntry {
  readonly entryId: string;
  readonly subject: string;
  readonly changeType: ChangeType; // Reuses canonical ChangeType from shared/knowledgeTypes.ts
  readonly previousCitation: string;
  readonly newCitation: string;
  readonly previousSummary: string;
  readonly newSummary: string;
  readonly verificationNote: string;
}

export interface SdrVersionComparisonRecord {
  readonly comparisonId: string;
  readonly updateId: string;
  readonly airportCode: string;
  readonly previousDocumentNumber: string;
  readonly newDocumentNumber: string;
  readonly summaryCounts: Record<ChangeType, number>;
  readonly entries: readonly SdrVersionComparisonEntry[];
  readonly transitionDisclaimer: string;
  readonly dataOrigin: 'SYNTHETIC';
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly createdAt: string;
  readonly sha256Checksum: string;
}

export interface SdrImpactAssessmentItem {
  readonly domain: SdrImpactDomain;
  readonly severity: SdrImpactSeverity;
  readonly findingSummary: string;
  readonly recommendedFollowUp: string;
  readonly evidenceStatus: 'VERIFIED' | 'INDETERMINATE' | 'SYNTHETIC_PLACEHOLDER';
}

export interface SdrImpactAnalysisRecord {
  readonly impactAnalysisId: string;
  readonly updateId: string;
  readonly airportCode: string;
  readonly overallSeverity: SdrImpactSeverity;
  readonly indeterminateReason: string | null;
  readonly items: readonly SdrImpactAssessmentItem[];
  readonly requiresSopReview: boolean;
  readonly requiresTrainingUpdate: boolean;
  readonly dataOrigin: 'SYNTHETIC';
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly createdAt: string;
  readonly sha256Checksum: string;
}

export interface SdrUpdateNotification {
  readonly notificationId: string;
  readonly airportCode: string;
  readonly updateId: string;
  readonly documentNumber: string;
  readonly title: string;
  readonly regulatoryStatus: SdrUpdateRegulatoryStatus;
  readonly changeRelationshipType: SdrChangeRelationKind;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly severity: SdrImpactSeverity;
  readonly message: string;
  readonly verifiedAt: string;
  readonly readByUids: readonly string[];
  readonly dataOrigin: 'SYNTHETIC';
}

export interface SdrUpdateHandoverEligibility {
  readonly daily_knowledge_feed_sdr03: boolean;
  readonly ai_knowledge_assistant: boolean;
  readonly isHistoricalOnly: boolean;
  readonly blockedReason: string | null;
  readonly allowedActions: Record<SdrFeedUserAction, boolean>;
  readonly studioFormatPriority: typeof SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY;
}

export interface SdrHandoverPackage {
  readonly handoverId: string;
  readonly updateId: string;
  readonly airportCode: string;
  readonly documentNumber: string;
  readonly title: string;
  readonly tier: SdrRegulatoryTier;
  readonly normativeNature: SdrNormativeNature;
  readonly regulatoryStatus: SdrUpdateRegulatoryStatus;
  readonly changeRelationshipType: SdrChangeRelationKind;
  readonly publicationDate: string | null;
  readonly effectiveDate: string | null;
  readonly verificationDate: string | null;
  readonly lastCheckedAt: string | null;
  readonly targetConsumer: SdrHandoverTarget;
  readonly isHistoricalDisclosureRequired: boolean;
  readonly allowedActions: Record<SdrFeedUserAction, boolean>;
  readonly studioFormatPriority: typeof SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY;
  readonly sourceUrlReference: string;
  readonly summaryNote: string;
  readonly comparisonSummary: Record<ChangeType, number> | null;
  readonly overallImpactSeverity: SdrImpactSeverity;
  readonly sha256Checksum: string;
  readonly handoverStatus: 'READY_FOR_SDR03_INGEST' | 'HISTORICAL_REFERENCE_ONLY';
  readonly dataOrigin: 'SYNTHETIC';
}

export interface SdrRegulatoryUpdateDigest {
  readonly digestId: string;
  readonly airportCode: string;
  readonly period: SdrDigestPeriod;
  readonly generatedAt: string;
  readonly generatedByUid: string;
  readonly totalUpdatesConsidered: number;
  readonly activeVerifiedCount: number;
  readonly pendingVerificationCount: number;
  readonly supersededCount: number;
  readonly revokedCount: number;
  readonly blockedInternalCgkCount: number;
  readonly readyForFeedSdr03Count: number;
  readonly readyForAiAssistantCount: number;
  readonly uncheckedSourcesCount: number;
  readonly entries: readonly {
    readonly updateId: string;
    readonly documentNumber: string;
    readonly title: string;
    readonly regulatoryStatus: SdrUpdateRegulatoryStatus;
    readonly workflowStatus: SdrUpdateWorkflowStatus;
    readonly publicationDate: string | null;
    readonly effectiveDate: string | null;
    readonly verificationDate: string | null;
    readonly lastCheckedAt: string | null;
    readonly overallImpactSeverity: SdrImpactSeverity;
  }[];
  readonly disclaimer: string;
  readonly dataOrigin: 'SYNTHETIC';
}

export function computeUpdateHandoverEligibility(params: {
  regulatoryStatus: SdrUpdateRegulatoryStatus;
  workflowStatus: SdrUpdateWorkflowStatus;
  sourceVerified: boolean;
  verificationDate: string | null;
  internalCgkBlocked: boolean;
}): SdrUpdateHandoverEligibility {
  if (params.internalCgkBlocked) {
    return {
      daily_knowledge_feed_sdr03: false,
      ai_knowledge_assistant: false,
      isHistoricalOnly: false,
      blockedReason: 'INTERNAL_CGK_DOCUMENT_BLOCKED (OD-SDR-07)',
      allowedActions: {
        baca_ringkasan: false,
        pelajari_regulasi: false,
        tanya_ai: false,
        buat_presentasi_pptx: false,
      },
      studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
    };
  }

  const isHumanApproved =
    params.workflowStatus === 'APPROVED_FOR_HANDOVER' &&
    params.sourceVerified &&
    params.verificationDate !== null;

  if (!isHumanApproved) {
    return {
      daily_knowledge_feed_sdr03: false,
      ai_knowledge_assistant: false,
      isHistoricalOnly: false,
      blockedReason: 'PENDING_SOURCE_VERIFICATION_OR_HUMAN_REVIEW',
      allowedActions: {
        baca_ringkasan: false,
        pelajari_regulasi: false,
        tanya_ai: false,
        buat_presentasi_pptx: false,
      },
      studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
    };
  }

  const isActive = params.regulatoryStatus === 'ACTIVE';
  const isHistorical =
    params.regulatoryStatus === 'SUPERSEDED' || params.regulatoryStatus === 'REVOKED';

  return {
    daily_knowledge_feed_sdr03: isActive,
    ai_knowledge_assistant: isActive || isHistorical,
    isHistoricalOnly: isHistorical,
    blockedReason:
      params.regulatoryStatus === 'PENDING_VERIFICATION'
        ? 'REGULATORY_STATUS_PENDING_VERIFICATION'
        : null,
    allowedActions: {
      baca_ringkasan: isActive,
      pelajari_regulasi: isActive || isHistorical,
      tanya_ai: isActive || isHistorical,
      buat_presentasi_pptx: isActive,
    },
    studioFormatPriority: SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  };
}

// ============================================================================
// EXTENSIBLE PASSIVE-FIRST MONITORING PORTS (ZERO SCRAPING / ZERO NETWORK)
// ============================================================================

export interface SdrUpdateMonitoringPort {
  readonly portName: string;
  readonly target: string;
  readonly mode: 'PASSIVE_MANUAL_CURATION' | 'EXTENSIBLE_CONTRACT_NOT_ACTIVE';
  readonly status: 'ACTIVE_PASSIVE_LOCAL' | 'CONTRACT_DEFINED_NOT_INTEGRATED';
  readonly scrapingAllowed: false;
  readonly networkCallsAllowed: false;
  readonly description: string;
}

export const SDR_UPDATE_MONITORING_PORTS: readonly SdrUpdateMonitoringPort[] = [
  {
    portName: 'OFFICIAL_SOURCE_MANUAL_INTAKE_PORT',
    target: 'ICAO / JDIH Kemenhub / DJPU / Technical Reference Directory',
    mode: 'PASSIVE_MANUAL_CURATION',
    status: 'ACTIVE_PASSIVE_LOCAL',
    scrapingAllowed: false,
    networkCallsAllowed: false,
    description: 'Pencatatan pembaruan & pemeriksaan sumber secara manual dengan SoD manusia.',
  },
  {
    portName: 'AUTOMATED_MONITORING_ADAPTER_PORT',
    target: 'Future Official RSS / Webhook / API Regulatory Feed',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    scrapingAllowed: false,
    networkCallsAllowed: false,
    description: 'Kontrak adaptor extensible untuk automated monitoring setelah CR & izin resmi terpisah.',
  },
  {
    portName: 'FEED_HANDOVER_PORT_SDR03',
    target: 'Daily Knowledge Feed (SDR-03 — NOT AUTHORIZED)',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    scrapingAllowed: false,
    networkCallsAllowed: false,
    description: 'Handover terverifikasi (ACTIVE + approved + verified) menuju kartu belajar Daily Knowledge Feed.',
  },
  {
    portName: 'AI_ASSISTANT_CONTEXT_PORT',
    target: 'AI Knowledge Assistant (RAG Interim -> Generative AI Target)',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    scrapingAllowed: false,
    networkCallsAllowed: false,
    description: 'Handover sitasi regulasi aktif & historis (berlabel isHistorical) untuk asisten AI.',
  },
] as const;

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PROXY!
// ============================================================================

export type SdrUpdateCapability =
  | 'sdr.updates.read'
  | 'sdr.updates.restricted_read'
  | 'sdr.updates.manage'
  | 'sdr.updates.verify_source'
  | 'sdr.updates.compare'
  | 'sdr.updates.impact'
  | 'sdr.updates.submit'
  | 'sdr.updates.review'
  | 'sdr.updates.digest'
  | 'sdr.updates.export';

interface SdrUpdateCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const SDR_UPDATE_RBAC_MATRIX: Record<SdrUpdateCapability, SdrUpdateCapabilityRule> = {
  'sdr.updates.read': {
    basePermission: 'dashboard.read',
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
    description: 'Baca direktori sumber resmi, timeline, register perubahan, notifikasi & digest.',
  },
  'sdr.updates.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca metadata pembaruan L3_RESTRICTED/L4_CONFIDENTIAL (internal CGK tetap BLOCKED).',
  },
  'sdr.updates.manage': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Daftarkan pembaruan regulasi baru/amandemen sintetis & catat pemeriksaan manual.',
  },
  'sdr.updates.verify_source': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Catat verifikasi sumber resmi (terpisah dari human review akhir).',
  },
  'sdr.updates.compare': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Susun perbandingan versi antar regulasi (menggunakan ChangeType kanonis).',
  },
  'sdr.updates.impact': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Susun analisis dampak operasional/dokumen tanpa mengarang kewajiban hukum.',
  },
  'sdr.updates.submit': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Ajukan pembaruan regulasi ke tahap Human Review independen.',
  },
  'sdr.updates.review': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Human Review SoD: setujui/tolak handover ke Daily Knowledge Feed & AI Assistant.',
  },
  'sdr.updates.digest': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Hasilkan Regulatory Update Digest (DAILY / WEEKLY / MONTHLY).',
  },
  'sdr.updates.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) untuk register & digest.',
  },
};

export function hasSdrUpdateCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: SdrUpdateCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = SDR_UPDATE_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
