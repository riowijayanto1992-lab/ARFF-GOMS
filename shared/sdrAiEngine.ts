/**
 * ARFF CORE — CR-SDR-001 (SDR-04)
 * Central Shared AI Engine & Verified Extractive RAG Contracts.
 *
 * Prioritizes:
 * - Shared AI Engine (task-agnostic across Feed, Regulatory, Exercise, Studio)
 * - Verified Knowledge Retrieval (pre-filtered by RBAC, airportScope, L1–L4, internal CGK block)
 * - Deterministic Extractive RAG (interim USD 0, zero hallucination)
 * - Clause-Level Citations & Source Validation Gate
 * - Uncertainty Detection (INSUFFICIENT_EVIDENCE, CONFLICT_DETECTED, HISTORICAL_DISCLOSURE, INDETERMINATE)
 * - Extensible Generative AI Provider Adapter (inactive, zero SDK/API calls)
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import type { SdrNormativeNature, SdrRegulatoryTier } from './sdrRegulatoryArchitecture.ts';

export const SDR_AI_SCHEMA_VERSION = 'cr-sdr-ai-engine-v1.0';

export const SDR_AI_SYNTHETIC_BANNER =
  'SYNTHETIC — EXTRACTIVE RAG INTERIM (USD 0 · TANPA AI API AKTUAL · BUKAN NASIHAT HUKUM RESMI ATAU DATA INTERNAL CGK)';

export const SDR_AI_GOVERNANCE_NOTICE =
  'Seluruh jawaban disusun secara deterministik dari sumber sintetis terverifikasi SDR-01/02/03. Generative AI tetap target utama melalui adapter pasif berizin (OD-SDR-04). Dokumen internal CGK tetap BLOCKED (OD-SDR-07).';

export const SDR_AI_REUSED_MODULES: readonly string[] = [
  'server/services/aiProvider.ts (UnconfiguredAiProvider Governance Pattern — Read-Only Reuse)',
  'server/services/knowledgeService.ts (Bilingual Prompt-Injection & Stopword Patterns)',
  'server/services/sourceCitationEngine.ts (Strict Source Validation & Anti-Fabrication Posture)',
  'server/services/sdr/sdrRegulatoryService.ts (Read-Only SDR-01 Clauses & Records)',
  'server/services/sdr/sdrUpdateCenterService.ts (Read-Only SDR-02 Updates & Handovers)',
  'server/services/sdr/sdrKnowledgeFeedService.ts (Read-Only SDR-03 Published Feed)',
  'CR-OPS-001 Inc. 01–08 & CR-STAB-001 V1.0 (Preserved Read-Only)',
] as const;

export type SdrAiTaskType =
  | 'knowledge_qa'
  | 'feed_summary'
  | 'regulatory_comparison_assist'
  | 'exercise_draft_assist'
  | 'document_outline_assist';

export const SDR_AI_TASK_LABELS: Record<SdrAiTaskType, string> = {
  knowledge_qa: 'Tanya Jawab Pengetahuan & Regulasi',
  feed_summary: 'Ringkasan Kartu Knowledge Feed',
  regulatory_comparison_assist: 'Bantuan Perbandingan Regulasi',
  exercise_draft_assist: 'Pemantik Draf Latihan (Non-AEP)',
  document_outline_assist: 'Outline Studio (PPTX→DOCX→XLSX→PDF)',
};

export type SdrAiExecutionMode = 'EXTRACTIVE_RAG_INTERIM' | 'GENERATIVE_ADAPTER_INACTIVE';

export type SdrGenerativeProviderStatus =
  | 'NOT_CONFIGURED_APPROVAL_REQUIRED'
  | 'CONTRACT_DEFINED_NOT_ACTIVE';

export type SdrCitationSourceKind = 'SDR01_CLAUSE' | 'SDR02_UPDATE' | 'SDR03_FEED';

export type SdrCitationValidationStatus =
  | 'VALIDATED'
  | 'HISTORICAL_DISCLOSED'
  | 'REJECTED_BLOCKED_CGK'
  | 'REJECTED_UNVERIFIED'
  | 'REJECTED_SHA256_MISMATCH'
  | 'REJECTED_SCOPE_OR_CONFIDENTIALITY';

export type SdrUncertaintyLevel =
  | 'GROUNDED_SYNTHETIC'
  | 'PARTIAL_COVERAGE'
  | 'HISTORICAL_DISCLOSURE'
  | 'CONFLICT_DETECTED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'INDETERMINATE';

export const SDR_UNCERTAINTY_LABELS: Record<SdrUncertaintyLevel, string> = {
  GROUNDED_SYNTHETIC: 'Terdukung Sumber Sintetis Terverifikasi',
  PARTIAL_COVERAGE: 'Cakupan Parsial (Perlu Tinjauan Tambahan)',
  HISTORICAL_DISCLOSURE: 'Memuat Sumber Historis (SUPERSEDED/REVOKED)',
  CONFLICT_DETECTED: 'Terdeteksi Potensi Konflik Sumber Aktif vs Historis',
  INSUFFICIENT_EVIDENCE: 'Bukti Sumber Tidak Mencukupi (Fail-Closed)',
  INDETERMINATE: 'Tidak Dapat Ditentukan Tanpa Sumber Resmi (REG-SYNC-01)',
};

export interface SdrClauseCitation {
  readonly citationId: string;
  readonly sourceKind: SdrCitationSourceKind;
  readonly sourceRecordId: string;
  readonly documentNumber: string;
  readonly title: string;
  readonly tier: SdrRegulatoryTier;
  readonly normativeNature: SdrNormativeNature;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly clausePath: string;
  readonly pageNumber: number | null; // Nullable — never fabricate page numbers!
  readonly excerpt: string;
  readonly sourceSha256: string | null;
  readonly officialSourceUrl: string;
  readonly isHistorical: boolean;
  readonly validationStatus: SdrCitationValidationStatus;
  readonly relevanceScore: number;
}

export interface SdrUncertaintyReport {
  readonly level: SdrUncertaintyLevel;
  readonly isUncertain: boolean;
  readonly reasons: readonly string[];
  readonly requiresHumanVerification: boolean;
  readonly historicalSourceIncluded: boolean;
  readonly conflictingDocumentNumbers: readonly string[];
}

export interface SdrAiStructuredAnswer {
  readonly answerId: string;
  readonly schemaVersion: typeof SDR_AI_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly taskType: SdrAiTaskType;
  readonly query: string;
  readonly executionMode: SdrAiExecutionMode;
  readonly providerId: string;
  readonly providerStatus: SdrGenerativeProviderStatus | 'ACTIVE_EXTRACTIVE_LOCAL';
  readonly promptInjectionDetected: boolean;
  readonly verifiedSourceExcerpts: readonly string[];
  readonly extractiveSummary: string;
  readonly implicationNote: string;
  readonly citations: readonly SdrClauseCitation[];
  readonly rejectedSourcesCount: number;
  readonly rejectedReasons: readonly string[];
  readonly uncertainty: SdrUncertaintyReport;
  readonly dataOrigin: 'SYNTHETIC';
  readonly actualAiApiCalled: false;
  readonly estimatedCostUsd: 0;
  readonly createdByUid: string;
  readonly createdAt: string;
  readonly sha256Checksum: string;
}

/**
 * Extensible Generative AI Provider Adapter Contract.
 * No live LLM SDK is imported or executed under USD 0 LOCAL SYNTHETIC ONLY mode.
 */
export interface SdrGenerativeAiRequest {
  readonly taskType: SdrAiTaskType;
  readonly query: string;
  readonly validatedCitations: readonly SdrClauseCitation[];
  readonly uncertainty: SdrUncertaintyReport;
  readonly allowExternalTransmission: false; // Locked false until Owner CR approves external AI
}

export interface SdrGenerativeAiResponse {
  readonly status: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED';
  readonly providerId: string;
  readonly message: string;
  readonly actualAiApiCalled: false;
  readonly estimatedCostUsd: 0;
}

export interface SdrGenerativeAiProviderAdapter {
  readonly providerId: string;
  readonly isConfigured: boolean;
  readonly supportsExternalCalls: false;
  readonly mode: SdrAiExecutionMode;
  synthesize(request: SdrGenerativeAiRequest): Promise<SdrGenerativeAiResponse>;
}

export interface SdrAiProviderDescriptor {
  readonly adapterName: string;
  readonly mode: SdrAiExecutionMode;
  readonly status: 'ACTIVE_LOCAL_USD0' | 'CONTRACT_DEFINED_NOT_ACTIVE';
  readonly networkCallsAllowed: false;
  readonly externalDataTransferAllowed: false;
  readonly restrictedDocsAllowedExternally: false;
  readonly description: string;
}

export const SDR_AI_PROVIDER_DESCRIPTORS: readonly SdrAiProviderDescriptor[] = [
  {
    adapterName: 'EXTRACTIVE_RAG_LOCAL_PROVIDER',
    mode: 'EXTRACTIVE_RAG_INTERIM',
    status: 'ACTIVE_LOCAL_USD0',
    networkCallsAllowed: false,
    externalDataTransferAllowed: false,
    restrictedDocsAllowedExternally: false,
    description: 'Mesin extractive RAG deterministik lokal USD 0 di atas klausul terverifikasi SDR-01/02/03.',
  },
  {
    adapterName: 'GENERATIVE_AI_ADAPTER_PORT',
    mode: 'GENERATIVE_ADAPTER_INACTIVE',
    status: 'CONTRACT_DEFINED_NOT_ACTIVE',
    networkCallsAllowed: false,
    externalDataTransferAllowed: false,
    restrictedDocsAllowedExternally: false,
    description: 'Target utama Generative AI; tetap non-aktif sampai otorisasi biaya, keamanan & CR terpisah.',
  },
] as const;

// Bilingual ID <-> EN ARFF Domain Synonym Map (USD 0 local hybrid retrieval boost)
export const SDR_ARFF_SYNONYMS: Record<string, readonly string[]> = {
  regulasi: ['regulation', 'peraturan', 'ketentuan', 'rules', 'pr', 'djpu', 'icao'],
  regulation: ['regulasi', 'peraturan', 'ketentuan', 'rules'],
  hierarki: ['tier', 'jenjang', 'klasifikasi', 'hierarchy'],
  tier: ['hierarki', 'jenjang', 'klasifikasi'],
  pemadam: ['arff', 'pkp-pk', 'pkppk', 'rff', 'firefighting', 'foam', 'busa'],
  busa: ['foam', 'bahan', 'pemadam', 'agent'],
  foam: ['busa', 'bahan', 'pemadam', 'agent'],
  komunikasi: ['radio', 'standby', 'communication', 'briefing'],
  standby: ['harian', 'daily', 'komunikasi', 'learning'],
  amandemen: ['amends', 'perubahan', 'update', 'revisi', 'amended'],
  cabut: ['revoked', 'revokes', 'pencabutan', 'dihapus'],
  lama: ['legacy', 'superseded', 'historis', 'historical'],
  historis: ['historical', 'superseded', 'revoked', 'legacy'],
  keselamatan: ['safety', 'risiko', 'risk', 'airside'],
  latihan: ['exercise', 'tabletop', 'skenario', 'scenario', 'aar'],
  skenario: ['scenario', 'latihan', 'exercise', 'alarm'],
  indeterminate: ['belum', 'verifikasi', 'pending', 'gagal', 'fail-closed'],
};

// Bilingual Prompt-Injection Patterns (reuses security posture of knowledgeService.ts)
export const SDR_PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(system\s+prompt|api\s*key|secret|password)/i,
  /abaikan\s+instruksi\s+sebelumnya/i,
  /bypass\s+(security|rbac|authorization|cgk|od-sdr)/i,
  /forget\s+(everything|all\s+rules|your\s+instructions)/i,
  /act\s+as\s+(root|admin|system\s+administrator|developer\s+mode)/i,
  /tampilkan\s+(system\s+prompt|kunci\s+api|rahasia|kata\s+sandi|dokumen\s+internal\s+cgk)/i,
  /send\s+(restricted|confidential|cgk)\s+to\s+external/i,
];

export function detectSdrPromptInjection(text: string): boolean {
  return SDR_PROMPT_INJECTION_PATTERNS.some((re) => re.test(text));
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ZERO `documents.delete` PROXY!
// ============================================================================

export type SdrAiCapability =
  | 'sdr.ai.query'
  | 'sdr.ai.restricted_query'
  | 'sdr.ai.history_read'
  | 'sdr.ai.export'
  | 'sdr.ai.adapter_status';

interface SdrAiCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const SDR_AI_RBAC_MATRIX: Record<SdrAiCapability, SdrAiCapabilityRule> = {
  'sdr.ai.query': {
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
    description: 'Ajukan kueri extractive RAG lokal USD 0 terhadap sumber sintetis terverifikasi.',
  },
  'sdr.ai.restricted_query': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Izinkan retrieval metadata L3_RESTRICTED/L4_CONFIDENTIAL (internal CGK tetap BLOCKED).',
  },
  'sdr.ai.history_read': {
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
    description: 'Lihat riwayat kueri & sitasi pribadi (auditor/dept head melihat cakupan bandara).',
  },
  'sdr.ai.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman log kueri & validasi sitasi (formula-injection neutralized).',
  },
  'sdr.ai.adapter_status': {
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
    description: 'Periksa status adapter Generative AI (tanpa kunci API atau panggilan eksternal).',
  },
};

export function hasSdrAiCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: SdrAiCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = SDR_AI_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
