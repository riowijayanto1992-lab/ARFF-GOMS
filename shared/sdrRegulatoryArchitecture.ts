/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Regulatory Knowledge Architecture Contracts:
 * - 5-Tier Classification (International, National, Corporate, Airport, Technical References)
 * - Normative Distinction (Binding Law vs Mandatory Standard vs Guidance vs Technical Reference)
 * - Canonical Relationship Reuse (`shared/knowledgeTypes.ts`)
 * - Clause-Level Traceability for Knowledge Feed, RAG, Comparison, Studio (PPTX->DOCX->XLSX->PDF), & Exercise/Risk
 * - Extensible Passive-First Monitoring Port (no scraping!)
 * - Layered Backward-Compatible RBAC (zero mutation to shared/rbac.ts; zero documents.delete proxy)
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel, DocumentGroupCode } from './documentTaxonomy.ts';
import type { RegulatoryValidityStatus } from './documentLifecycle.ts';
import type {
  RegulatoryCategory,
  RegulatoryLifecycleStatus,
  RelationshipType,
} from './knowledgeTypes.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';

export const SDR_REGULATORY_SCHEMA_VERSION = 'cr-sdr-regulatory-v1.0';

export const SDR_REGULATORY_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (BUKAN ISI PASAL RESMI ATAU DOKUMEN INTERNAL CGK)';

export const SDR_REGULATORY_GOVERNANCE_NOTICE =
  'Dokumen internal CGK tetap BLOCKED (OD-SDR-07). Monitoring sumber resmi bersifat passive-first & extensible menuju otomatisasi (OD-SDR-03). Extractive RAG bersifat interim menuju Generative AI (OD-SDR-04).';

export const SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY = ['PPTX', 'DOCX', 'XLSX', 'PDF'] as const;
export type SdrStudioFormat = (typeof SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY)[number];

export const SDR_REUSED_EXISTING_MODULES: readonly string[] = [
  'shared/knowledgeTypes.ts (RelationshipType, RegulatoryCategory, RegulatoryLifecycleStatus)',
  'shared/documentTaxonomy.ts (DocumentGroupCode, ConfidentialityLevel L1–L4)',
  'shared/documentLifecycle.ts (RegulatoryValidityStatus, 5-Dimension Status Model)',
  'server/services/regulatoryService.ts (Existing Regulatory Library — Read-Only Reuse)',
  'server/services/comparisonService.ts (Regulatory Comparison Engine — Read-Only Reuse)',
  'server/services/knowledgeService.ts (Chunking, Citation & Prompt-Injection Guard)',
  'server/services/sourceCitationEngine.ts (Clause/Page Citation Locator)',
  'CR-OPS-001 Inc. 01–08 (Preserved Read-Only; Inc. 09–11 ON HOLD)',
] as const;

// ============================================================================
// 5-TIER REGULATORY CLASSIFICATION (MATCHES ATTACHED ARCHITECTURE DIAGRAM)
// ============================================================================

export type SdrRegulatoryTier =
  | 'international_references'
  | 'national_regulations'
  | 'corporate_governance'
  | 'airport_documentation'
  | 'technical_references';

export type SdrNormativeNature =
  | 'BINDING_LAW'
  | 'MANDATORY_STANDARD'
  | 'GUIDANCE_MATERIAL'
  | 'TECHNICAL_REFERENCE';

export type SdrVerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SYNTHETIC_PLACEHOLDER';

export type SdrDownstreamConsumer =
  | 'regulatory_updates'
  | 'daily_knowledge_feed'
  | 'ai_knowledge_assistant'
  | 'document_presentation_studio'
  | 'exercise_and_risk_intelligence';

export interface SdrRegulatoryTierDefinition {
  readonly tier: SdrRegulatoryTier;
  readonly label: string;
  readonly shortLabel: string;
  readonly hierarchyRank: number; // 1 = International reference origin; 2 = Binding national law, etc.
  readonly legalBindingOrder: number; // For legal precedence (NAT binding law > COR > APT local > INT ref > TEC)
  readonly mappedDocumentGroups: readonly DocumentGroupCode[];
  readonly defaultNormativeNature: SdrNormativeNature;
  readonly description: string;
  readonly internalDataBlockedByDefault: boolean;
}

export const SDR_REGULATORY_TIERS: readonly SdrRegulatoryTierDefinition[] = [
  {
    tier: 'international_references',
    label: 'International References',
    shortLabel: 'International',
    hierarchyRank: 1,
    legalBindingOrder: 4,
    mappedDocumentGroups: ['INT'],
    defaultNormativeNature: 'MANDATORY_STANDARD',
    description: 'Standar, dokumen, dan guidance penerbangan sipil internasional (ICAO Annex/Doc).',
    internalDataBlockedByDefault: false,
  },
  {
    tier: 'national_regulations',
    label: 'National Regulations',
    shortLabel: 'National',
    hierarchyRank: 2,
    legalBindingOrder: 1,
    mappedDocumentGroups: ['NAT'],
    defaultNormativeNature: 'BINDING_LAW',
    description: 'Peraturan perundang-undangan nasional yang mengikat (UU, PP, PM, KM, PR-DJPU, CASR, SE).',
    internalDataBlockedByDefault: false,
  },
  {
    tier: 'corporate_governance',
    label: 'Corporate Governance',
    shortLabel: 'Corporate',
    hierarchyRank: 3,
    legalBindingOrder: 2,
    mappedDocumentGroups: ['COR'],
    defaultNormativeNature: 'BINDING_LAW',
    description: 'Kebijakan, keputusan, dan pedoman tata kelola korporat (placeholder sintetis).',
    internalDataBlockedByDefault: false,
  },
  {
    tier: 'airport_documentation',
    label: 'Airport Documentation',
    shortLabel: 'Airport',
    hierarchyRank: 4,
    legalBindingOrder: 3,
    mappedDocumentGroups: ['APT'],
    defaultNormativeNature: 'MANDATORY_STANDARD',
    description: 'Dokumen bandar udara lokal (AEP/Aerodrome Manual). Dokumen internal CGK tetap BLOCKED.',
    internalDataBlockedByDefault: true,
  },
  {
    tier: 'technical_references',
    label: 'Technical References',
    shortLabel: 'Technical',
    hierarchyRank: 5,
    legalBindingOrder: 5,
    mappedDocumentGroups: ['TEC', 'OPS', 'TRN'],
    defaultNormativeNature: 'TECHNICAL_REFERENCE',
    description: 'Manual teknis, buletin OEM, panduan kerja, dan referensi pembelajaran non-LMS.',
    internalDataBlockedByDefault: false,
  },
] as const;

export const SDR_TIER_LABELS: Record<SdrRegulatoryTier, string> = {
  international_references: 'International References',
  national_regulations: 'National Regulations',
  corporate_governance: 'Corporate Governance',
  airport_documentation: 'Airport Documentation',
  technical_references: 'Technical References',
};

export const SDR_NORMATIVE_LABELS: Record<SdrNormativeNature, string> = {
  BINDING_LAW: 'Hukum Mengikat',
  MANDATORY_STANDARD: 'Standar Wajib',
  GUIDANCE_MATERIAL: 'Guidance / Pedoman',
  TECHNICAL_REFERENCE: 'Referensi Teknis',
};

export const SDR_VERIFICATION_LABELS: Record<SdrVerificationStatus, string> = {
  PENDING_VERIFICATION: 'Menunggu Verifikasi',
  VERIFIED: 'Terverifikasi',
  REJECTED: 'Ditolak',
  SYNTHETIC_PLACEHOLDER: 'Placeholder Sintetis',
};

export const SDR_CONSUMER_LABELS: Record<SdrDownstreamConsumer, string> = {
  regulatory_updates: 'Regulatory Updates',
  daily_knowledge_feed: 'Daily Knowledge Feed',
  ai_knowledge_assistant: 'AI Knowledge Assistant (RAG)',
  document_presentation_studio: 'Document & Presentation Studio (PPTX→DOCX→XLSX→PDF)',
  exercise_and_risk_intelligence: 'Exercise & Risk Intelligence',
};

// Reuses canonical RelationshipType from shared/knowledgeTypes.ts
export const SDR_PRIMARY_RELATIONSHIP_TYPES: readonly RelationshipType[] = [
  'IMPLEMENTS',
  'REFERENCES',
  'AMENDS',
  'SUPERSEDES',
  'REVOKES',
] as const;

export const SDR_INVERSE_RELATIONSHIPS: Partial<Record<RelationshipType, RelationshipType>> = {
  SUPERSEDES: 'SUPERSEDED_BY',
  SUPERSEDED_BY: 'SUPERSEDES',
  AMENDS: 'AMENDED_BY',
  AMENDED_BY: 'AMENDS',
  REVOKES: 'REVOKED_BY',
  REVOKED_BY: 'REVOKES',
};

// ============================================================================
// CORE DATA CONTRACTS (METADATA + RELATIONSHIPS + CLAUSE-LEVEL TRACEABILITY)
// ============================================================================

export interface SdrRegulatoryRecord {
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly schemaVersion: typeof SDR_REGULATORY_SCHEMA_VERSION;
  readonly airportCode: string;
  readonly tier: SdrRegulatoryTier;
  readonly mappedDocumentGroup: DocumentGroupCode;
  readonly legacyCategory: RegulatoryCategory;
  readonly normativeNature: SdrNormativeNature;
  readonly legalBindingOrder: number;
  readonly documentNumber: string;
  readonly title: string;
  readonly issuingAuthority: string;
  readonly publicationDate: string; // YYYY-MM-DD
  readonly effectiveDate: string; // YYYY-MM-DD
  readonly lifecycleStatus: RegulatoryLifecycleStatus;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly version: number;
  readonly versionNumber: string;
  readonly previousVersionId: string | null;
  readonly restoredFromVersionId: string | null;
  readonly isLatestVersion: boolean;
  readonly officialSourceLabel: string;
  readonly officialSourceUrl: string; // Reference metadata only — zero automated scraping
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly isInternalCgkDocument: false;
  readonly internalCgkBlocked: boolean;
  readonly dataOrigin: 'SYNTHETIC';
  readonly verificationStatus: SdrVerificationStatus;
  readonly summaryNote: string;
  readonly sha256Checksum: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SdrRegulatoryRelationshipRecord {
  readonly relationshipId: string;
  readonly airportCode: string;
  readonly sourceRecordId: string;
  readonly sourceDocumentNumber: string;
  readonly targetRecordId: string;
  readonly targetDocumentNumber: string;
  readonly relationshipType: RelationshipType;
  readonly evidenceNote: string;
  readonly isInverseAutoGenerated: boolean;
  readonly validationState: 'PENDING_VALIDATION' | 'VALIDATED';
  readonly createdByUid: string;
  readonly createdAt: string;
}

export interface SdrClauseConsumerEligibility {
  readonly regulatory_updates: boolean;
  readonly daily_knowledge_feed: boolean;
  readonly ai_knowledge_assistant: boolean;
  readonly document_presentation_studio: boolean;
  readonly exercise_and_risk_intelligence: boolean;
}

export interface SdrRegulatoryClause {
  readonly clauseId: string;
  readonly recordId: string;
  readonly versionGroupId: string;
  readonly version: number;
  readonly documentNumber: string;
  readonly airportCode: string;
  readonly tier: SdrRegulatoryTier;
  readonly normativeNature: SdrNormativeNature;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly chapter: string;
  readonly article: string;
  readonly paragraph: string;
  readonly clausePath: string; // e.g. BAB II > Pasal 4 > Ayat (1)
  readonly pageNumber: number;
  readonly clauseText: string; // Strictly synthetic placeholder text — zero fabricated official articles
  readonly clauseSha256: string;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly verificationStatus: SdrVerificationStatus;
  readonly isHistorical: boolean;
  readonly internalCgkBlocked: boolean;
  readonly consumerEligibility: SdrClauseConsumerEligibility;
  readonly studioFormatsReady: readonly SdrStudioFormat[]; // Ordered priority: PPTX -> DOCX -> XLSX -> PDF
  readonly dataOrigin: 'SYNTHETIC';
}

export function computeClauseEligibility(params: {
  lifecycleStatus: RegulatoryLifecycleStatus;
  validityStatus: RegulatoryValidityStatus;
  internalCgkBlocked: boolean;
}): SdrClauseConsumerEligibility {
  if (params.internalCgkBlocked) {
    return {
      regulatory_updates: false,
      daily_knowledge_feed: false,
      ai_knowledge_assistant: false,
      document_presentation_studio: false,
      exercise_and_risk_intelligence: false,
    };
  }
  const isApprovedOrPublished =
    params.lifecycleStatus === 'APPROVED' || params.lifecycleStatus === 'PUBLISHED';
  const isActive = params.validityStatus === 'ACTIVE';
  const isHistorical =
    params.validityStatus === 'SUPERSEDED' ||
    params.validityStatus === 'REVOKED' ||
    params.validityStatus === 'EXPIRED' ||
    params.lifecycleStatus === 'SUPERSEDED' ||
    params.lifecycleStatus === 'REVOKED';

  return {
    // Regulatory updates tracks both active changes & superseded/revoked events
    regulatory_updates: isApprovedOrPublished || isHistorical,
    // Daily Knowledge Feed only surfaces active, non-blocked, published items
    daily_knowledge_feed: isApprovedOrPublished && isActive && !isHistorical,
    // RAG assistant allows active items directly; historical items allowed only with explicit isHistorical flag
    ai_knowledge_assistant: (isApprovedOrPublished && isActive) || isHistorical,
    // Studio exports only verified/published non-blocked items
    document_presentation_studio: isApprovedOrPublished && isActive,
    // Exercise & Risk references active items
    exercise_and_risk_intelligence: isApprovedOrPublished && isActive,
  };
}

export const SDR_LIFECYCLE_TRANSITIONS: Record<
  RegulatoryLifecycleStatus,
  readonly RegulatoryLifecycleStatus[]
> = {
  DRAFT: ['SUBMITTED', 'ARCHIVED'],
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED', 'DRAFT'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'DRAFT'],
  APPROVED: ['PUBLISHED', 'REJECTED', 'ARCHIVED'],
  PUBLISHED: ['SUPERSEDED', 'REVOKED', 'ARCHIVED'],
  SUPERSEDED: ['ARCHIVED'],
  REVOKED: ['ARCHIVED'],
  ARCHIVED: [],
  REJECTED: ['DRAFT', 'ARCHIVED'],
};

export function canTransitionSdrLifecycle(
  from: RegulatoryLifecycleStatus,
  to: RegulatoryLifecycleStatus
): boolean {
  return (SDR_LIFECYCLE_TRANSITIONS[from] ?? []).includes(to);
}

export function isImmutableSdrStatus(status: RegulatoryLifecycleStatus): boolean {
  return (
    status === 'APPROVED' ||
    status === 'PUBLISHED' ||
    status === 'SUPERSEDED' ||
    status === 'REVOKED' ||
    status === 'ARCHIVED'
  );
}

export function isRestrictedSdrConfidentiality(level: ConfidentialityLevel): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

export function getTierDefinition(tier: SdrRegulatoryTier): SdrRegulatoryTierDefinition {
  return SDR_REGULATORY_TIERS.find((t) => t.tier === tier) ?? SDR_REGULATORY_TIERS[4];
}

// ============================================================================
// EXTENSIBLE PASSIVE-FIRST MONITORING PORTS (OD-SDR-03 CONDITION)
// ZERO AUTOMATED SCRAPING / ZERO NETWORK CALLS
// ============================================================================

export interface SdrRegulatoryPortDescriptor {
  readonly portName: string;
  readonly targetSystem: string;
  readonly mode: 'PASSIVE_MANUAL_CURATION' | 'EXTENSIBLE_CONTRACT_NOT_ACTIVE';
  readonly status: 'ACTIVE_PASSIVE_LOCAL' | 'CONTRACT_DEFINED_NOT_INTEGRATED';
  readonly networkCallsAllowed: false;
  readonly scrapingAllowed: false;
  readonly description: string;
}

export const SDR_REGULATORY_PORTS: readonly SdrRegulatoryPortDescriptor[] = [
  {
    portName: 'OFFICIAL_SOURCE_MANUAL_INTAKE_PORT',
    targetSystem: 'Curated Regulatory Registry (ICAO / Kemenhub / DJPU Metadata)',
    mode: 'PASSIVE_MANUAL_CURATION',
    status: 'ACTIVE_PASSIVE_LOCAL',
    networkCallsAllowed: false,
    scrapingAllowed: false,
    description: 'Intake perubahan resmi oleh petugas regulasi dengan verifikasi SoD (tanpa scraping).',
  },
  {
    portName: 'AUTOMATED_REGULATORY_FEED_PORT',
    targetSystem: 'Future Authorized Automated Official Regulatory Feed / RSS / API',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
    scrapingAllowed: false,
    description: 'Kontrak adaptor extensible untuk otomatisasi pembaruan regulasi melalui CR terpisah.',
  },
  {
    portName: 'GENERATIVE_AI_PROVIDER_PORT',
    targetSystem: 'Future Authorized Generative AI Engine (Interim: Extractive RAG)',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
    scrapingAllowed: false,
    description: 'Target utama Generative AI; interim memakai extractive RAG & template deterministik USD 0.',
  },
  {
    portName: 'DOCUMENT_STUDIO_RENDERER_PORT',
    targetSystem: 'Editable Exporter Pipeline (Priority: PPTX → DOCX → XLSX → PDF)',
    mode: 'EXTENSIBLE_CONTRACT_NOT_ACTIVE',
    status: 'CONTRACT_DEFINED_NOT_INTEGRATED',
    networkCallsAllowed: false,
    scrapingAllowed: false,
    description: 'Prioritas implementasi: PPTX editable dahulu, lalu DOCX, XLSX, PDF (dependency approval terpisah).',
  },
] as const;

// ============================================================================
// RECONCILED ROADMAP SDR-00..14 <-> OWNER DECISION REGISTER (OD-SDR-01..08)
// ============================================================================

export interface SdrRoadmapReconciliationEntry {
  readonly phase: string;
  readonly scopeTitle: string;
  readonly linkedOwnerDecisions: readonly string[];
  readonly status: string;
}

export const SDR_01_ROADMAP_RECONCILIATION: readonly SdrRoadmapReconciliationEntry[] = [
  { phase: 'SDR-00', scopeTitle: 'Strategic Direction Realignment & Read-Only Audit', linkedOwnerDecisions: ['OD-SDR-01..08'], status: 'ACCEPTED WITH CONDITIONS' },
  { phase: 'SDR-01', scopeTitle: 'Regulatory Knowledge Architecture (5-Tier, Relations, Clauses)', linkedOwnerDecisions: ['OD-SDR-01', 'OD-SDR-02', 'OD-SDR-07'], status: 'IN PROGRESS (APPROVED)' },
  { phase: 'SDR-02', scopeTitle: 'Regulatory Knowledge Center V2 UI & Reuse Integration', linkedOwnerDecisions: ['OD-SDR-02', 'OD-SDR-07'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-03', scopeTitle: 'Regulatory Update Center (Passive-First, Extensible Port)', linkedOwnerDecisions: ['OD-SDR-03'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-04', scopeTitle: 'Daily Knowledge Feed (Mobile-First, Non-LMS)', linkedOwnerDecisions: ['OD-SDR-02', 'OD-SDR-06'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-05', scopeTitle: 'Verified Hybrid RAG Search Enhancement', linkedOwnerDecisions: ['OD-SDR-04'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-06', scopeTitle: 'AI Knowledge Assistant V2 (Extractive Interim → GenAI Ready)', linkedOwnerDecisions: ['OD-SDR-04'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-07', scopeTitle: 'Central AI Intelligence Engine (Target Generative AI Adapter)', linkedOwnerDecisions: ['OD-SDR-04'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-08', scopeTitle: 'Document & Presentation Studio Core (Draft Model + Outline)', linkedOwnerDecisions: ['OD-SDR-05'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-09', scopeTitle: 'Editable PPTX Export (Prioritas #1 — Dep Approval Required)', linkedOwnerDecisions: ['OD-SDR-05'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-10', scopeTitle: 'Editable DOCX, XLSX & PDF Export (Dep Approval Required)', linkedOwnerDecisions: ['OD-SDR-05'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-11', scopeTitle: 'Emergency Exercise Intelligence (CR-AEP-001 Integration)', linkedOwnerDecisions: ['OD-SDR-01'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-12', scopeTitle: 'Safety & Risk Intelligence', linkedOwnerDecisions: ['OD-SDR-01'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-13', scopeTitle: 'Planning & Compliance Intelligence (CR-OPS-001 Inc. 06–08)', linkedOwnerDecisions: ['OD-SDR-01'], status: 'NOT AUTHORIZED' },
  { phase: 'SDR-14', scopeTitle: 'Dashboard Consolidation, Preview Archive Review & Visual UAT', linkedOwnerDecisions: ['OD-SDR-02', 'OD-SDR-08'], status: 'NOT AUTHORIZED' },
] as const;

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// NO `documents.delete` PERMISSION PROXY!
// ============================================================================

export type SdrRegulatoryCapability =
  | 'sdr.regulatory.read'
  | 'sdr.regulatory.restricted_read'
  | 'sdr.regulatory.manage'
  | 'sdr.regulatory.submit'
  | 'sdr.regulatory.review'
  | 'sdr.regulatory.publish'
  | 'sdr.regulatory.relate'
  | 'sdr.regulatory.revise'
  | 'sdr.regulatory.rollback'
  | 'sdr.regulatory.export';

interface SdrCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const SDR_REGULATORY_RBAC_MATRIX: Record<SdrRegulatoryCapability, SdrCapabilityRule> = {
  'sdr.regulatory.read': {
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
    description: 'Baca katalog regulasi 5-tier, relasi dokumen, dan clause-level traceability.',
  },
  'sdr.regulatory.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca dokumen berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL (tetap menghormati blokir internal CGK).',
  },
  'sdr.regulatory.manage': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Buat & perbarui draf katalog regulasi & klausul sintetis.',
  },
  'sdr.regulatory.submit': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Ajukan draf regulasi untuk tinjauan & verifikasi independen.',
  },
  'sdr.regulatory.review': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak tinjauan regulasi (SoD wajib; tanpa proxy documents.delete).',
  },
  'sdr.regulatory.publish': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Terbitkan, gantikan (supersede), atau cabut (revoke) regulasi terverifikasi.',
  },
  'sdr.regulatory.relate': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Kelola relasi implements, references, amends, supersedes, dan revokes.',
  },
  'sdr.regulatory.revise': {
    basePermission: 'documents.upload',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Buat revisi versi baru (v+1) untuk regulasi yang telah diterbitkan.',
  },
  'sdr.regulatory.rollback': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Pulihkan snapshot versi historis sebagai draf baru (v+1).',
  },
  'sdr.regulatory.export': {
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
    description: 'Ekspor CSV metadata katalog regulasi aman (formula-injection neutralized).',
  },
};

export function hasSdrRegulatoryCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: SdrRegulatoryCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = SDR_REGULATORY_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
