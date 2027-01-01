// ============================================================================
// ARFF-GOMS CGK — STAGE 2: REGULATORY & KNOWLEDGE PLATFORM SHARED TYPES
// Specification: ARFF-GOMS-SRS-FRS-002 Version 1.0 + CR-002B Metadata Alignment
// ============================================================================

import type { ConfidentialityLevel, DocumentGroupCode } from './documentTaxonomy.ts';
import type {
  DocumentApprovalStatus,
  DocumentProcessingStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  MalwareScanRecord,
  RegulatoryValidityStatus,
} from './documentLifecycle.ts';

export type RegulatoryCategory =
  | 'peraturan_perundang_undangan'
  | 'regulasi_teknis_penerbangan'
  | 'ketentuan_regulator'
  | 'icao_annexes'
  | 'icao_documents'
  | 'civil_aviation_regulations'
  | 'peraturan_internal_perusahaan'
  | 'sop_internal'
  | 'technical_manual'
  | 'work_instruction'
  | 'technical_guidance'
  | 'supporting_references';

export const REGULATORY_CATEGORY_OPTIONS: { value: RegulatoryCategory; label: string }[] = [
  { value: 'peraturan_perundang_undangan', label: 'Peraturan Perundang-undangan' },
  { value: 'regulasi_teknis_penerbangan', label: 'Regulasi Teknis Penerbangan' },
  { value: 'ketentuan_regulator', label: 'Ketentuan Regulator' },
  { value: 'icao_annexes', label: 'ICAO Annexes' },
  { value: 'icao_documents', label: 'ICAO Documents' },
  { value: 'civil_aviation_regulations', label: 'Civil Aviation Regulations' },
  { value: 'peraturan_internal_perusahaan', label: 'Peraturan Internal Perusahaan' },
  { value: 'sop_internal', label: 'SOP Internal' },
  { value: 'technical_manual', label: 'Technical Manual' },
  { value: 'work_instruction', label: 'Work Instruction' },
  { value: 'technical_guidance', label: 'Technical Guidance' },
  { value: 'supporting_references', label: 'Supporting References' },
];

export type RegulatoryLifecycleStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'ARCHIVED'
  | 'REJECTED';

export type ValidationStatus = 'PENDING' | 'VALIDATED' | 'REJECTED';

export type RelationshipType =
  | 'SUPERSEDES'
  | 'SUPERSEDED_BY'
  | 'AMENDS'
  | 'AMENDED_BY'
  | 'REVOKES'
  | 'REVOKED_BY'
  | 'IMPLEMENTS'
  | 'REFERENCES'
  | 'RELATED_TO';

export const RELATIONSHIP_TYPE_OPTIONS: { value: RelationshipType; label: string }[] = [
  { value: 'SUPERSEDES', label: 'Menggantikan (Supersedes)' },
  { value: 'SUPERSEDED_BY', label: 'Digantikan oleh (Superseded by)' },
  { value: 'AMENDS', label: 'Mengubah (Amends)' },
  { value: 'AMENDED_BY', label: 'Diubah oleh (Amended by)' },
  { value: 'REVOKES', label: 'Mencabut (Revokes)' },
  { value: 'REVOKED_BY', label: 'Dicabut oleh (Revoked by)' },
  { value: 'IMPLEMENTS', label: 'Melaksanakan (Implements)' },
  { value: 'REFERENCES', label: 'Merujuk (References)' },
  { value: 'RELATED_TO', label: 'Terkait dengan (Related to)' },
];

export interface RegulatoryDocument {
  documentId: string;
  airportCode: string;
  documentNumber: string;
  documentTitle: string;
  documentType: string;
  issuingAuthority: string;
  publicationDate: string; // YYYY-MM-DD
  effectiveDate: string; // YYYY-MM-DD
  expirationDate: string | null;
  currentVersionNumber: string;
  currentVersionId: string;
  versionCount: number;
  language: string; // 'id' | 'en' | 'bilingual'
  regulatoryCategory: RegulatoryCategory;
  operationalDomain: string;
  sourceReference: string;
  uploadedByUid: string;
  uploadedByName: string;
  uploadTimestamp: string;
  validationStatus: ValidationStatus;
  approvalStatus: RegulatoryLifecycleStatus;
  status: RegulatoryLifecycleStatus;
  previousStatus: RegulatoryLifecycleStatus | null;
  sha256Checksum: string;
  supersededById: string | null;
  isRestricted: boolean;
  malwareScanStatus: 'PENDING_INTEGRATION' | 'CLEAN' | 'INFECTED';
  // CR-002B Optional Backward-Compatible Metadata Fields (never auto-classified as PUBLIC on legacy docs)
  documentGroup?: DocumentGroupCode | null;
  subCategory?: string | null;
  jurisdiction?: string | null;
  enactmentDate?: string | null;
  revisionNumber?: string | null;
  amendmentNumber?: string | null;
  confidentialityLevel?: ConfidentialityLevel | null;
  documentOwner?: string | null;
  accountableUnit?: string | null;
  parentRegulationRef?: string | null;
  pageCount?: number | null;
  // CR-002C Optional 5-Dimension Status & Malware Scanner Contract
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus5d?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  scanRecord?: MalwareScanRecord | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegulatoryVersion {
  versionId: string;
  documentId: string;
  airportCode: string;
  versionNumber: string;
  contentText: string;
  storagePath: string | null;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  sha256Checksum: string;
  changeNote: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  // CR-002C optional per-version security & scan binding
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  scanRecord?: MalwareScanRecord | null;
}

export interface RegulatoryRelationship {
  relationshipId: string;
  airportCode: string;
  sourceDocumentId: string;
  targetDocumentId: string;
  relationshipType: RelationshipType;
  evidenceNote: string;
  validationState: 'VALIDATED' | 'PENDING_VALIDATION';
  createdByUid: string;
  createdAt: string;
}

// ---- MODULE 2.2: SOP & TECHNICAL KNOWLEDGE ----

export type SopStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'RETURNED_FOR_REVISION'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'SUPERSEDED';

export interface SopDocument {
  sopId: string;
  airportCode: string;
  sopNumber: string;
  sopTitle: string;
  department: string;
  processOwner: string;
  currentVersion: string;
  currentVersionId: string;
  publishedVersion?: string | null;
  publishedVersionId?: string | null;
  versionCount: number;
  revisionDate: string; // YYYY-MM-DD
  effectiveDate: string; // YYYY-MM-DD
  reviewDate: string; // YYYY-MM-DD
  status: SopStatus;
  previousStatus: SopStatus | null;
  relatedRegulationIds: string[];
  linkedFormRefs: string[];
  approvalAuthority: string;
  createdByUid: string;
  createdByName: string;
  reviewComments: {
    reviewerUid: string;
    reviewerName: string;
    reviewerRole: string;
    comment: string;
    decision: string;
    timestamp: string;
  }[];
  // CR-002C Optional 5-Dimension Status & Malware Scanner Contract
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus5d?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  scanRecord?: MalwareScanRecord | null;
  // CR-STAB-001 (SEC-BYPASS-04): Optional backward-compatible confidentiality classification
  isRestricted?: boolean;
  confidentialityLevel?: ConfidentialityLevel | null;
  createdAt: string;
  updatedAt: string;
}

export interface SopVersion {
  versionId: string;
  sopId: string;
  airportCode: string;
  version: string;
  contentText: string;
  changeNote: string;
  sha256Checksum: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  // CR-002C optional per-version security & scan binding
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  scanRecord?: MalwareScanRecord | null;
}

export interface SopApproval {
  approvalId: string;
  sopId: string;
  airportCode: string;
  approvedVersion: string;
  approverUid: string;
  approverName: string;
  approverRole: string;
  decision: 'APPROVED' | 'REJECTED' | 'RETURNED_FOR_REVISION';
  comment: string;
  timestamp: string;
}

// ---- DOCUMENT PROCESSING PIPELINE ----

export type ProcessingStatus =
  | 'UPLOADED'
  | 'VALIDATING'
  | 'QUARANTINED'
  | 'SCANNING'
  | 'SCAN_FAILED'
  | 'EXTRACTING'
  | 'OCR_REQUIRED'
  | 'PARSING'
  | 'QUALITY_REVIEW'
  | 'INDEXING'
  | 'READY_FOR_VALIDATION'
  | 'APPROVED_FOR_KNOWLEDGE_BASE'
  | 'PUBLISHED'
  | 'PROCESSING_FAILED';

export interface ProcessingJob {
  jobId: string;
  airportCode: string;
  sourceType: 'regulatory' | 'sop';
  documentId: string;
  documentNumber: string;
  documentTitle: string;
  versionId: string;
  versionNumber: string;
  status: ProcessingStatus;
  malwareScanStatus: 'PENDING_INTEGRATION' | 'SKIPPED_TEST_TEXT' | 'CLEAN' | 'FAILED';
  ocrStatus: 'NOT_REQUIRED' | 'OCR_REQUIRED' | 'COMPLETED' | 'LOW_QUALITY';
  extractionQualityScore: number | null; // null when unmeasured (no hardcoded score — ISS-EXT-002)
  qualityBasis?: 'UNMEASURED' | 'FACTUAL_INDICATORS_ONLY' | 'GROUND_TRUTH_VERIFIED';
  factualQualitySummary?: {
    chunkCount: number;
    characterCount: number;
    wordCount: number;
    promptInjectionFlagCount: number;
    needsManualReview: boolean;
  };
  chunkCount: number;
  idempotencyKey: string;
  processingVersion: string;
  notes: string[];
  startedAt: string;
  updatedAt: string;
}

export interface KnowledgeChunk {
  chunkId: string;
  airportCode: string;
  sourceType: 'regulatory' | 'sop';
  documentId: string;
  documentNumber: string;
  documentTitle: string;
  issuingAuthority: string;
  publicationYear: string;
  category: string;
  versionId: string;
  versionNumber: string;
  docStatus: string;
  isHistorical: boolean;
  isRestricted: boolean;
  page: number;
  chapter: string;
  article: string;
  text: string;
  sha256Checksum: string;
  promptInjectionFlag: boolean;
  publishedToKb: boolean;
  createdAt: string;
}

export interface KnowledgePublication {
  publicationId: string;
  airportCode: string;
  sourceType: 'regulatory' | 'sop';
  documentId: string;
  versionId: string;
  chunkCount: number;
  publishedByUid: string;
  publishedAt: string;
}

// ---- MODULE 2.3: ARFF KNOWLEDGE ASSISTANT ----

export type InformationTier =
  | 'KETENTUAN_SUMBER'
  | 'ANALISIS_AI'
  | 'REKOMENDASI'
  | 'BELUM_TERVERIFIKASI';

export interface VerifiedCitation {
  citationId: string;
  documentId: string;
  documentNumber: string;
  documentTitle: string;
  sourceType: 'regulatory' | 'sop';
  versionId: string;
  versionNumber: string;
  docStatus: string;
  isHistorical: boolean;
  page: number;
  chapter: string;
  article: string;
  chunkId: string;
  excerpt: string;
  verified: boolean;
  verificationNote: string;
  sourceReference: string;
}

export interface AssistantStructuredAnswer {
  pertanyaan: string;
  ringkasanJawaban: string;
  dasarRegulasi: string;
  penjelasanKetentuan: { tier: InformationTier; text: string; citationIds: string[] }[];
  analisisInterpretasi: { tier: InformationTier; text: string };
  implikasiArff: string;
  rekomendasiTindakLanjut: { tier: InformationTier; text: string };
  batasanInformasi: string;
  referensiSumber: VerifiedCitation[];
  insufficientEvidence: boolean;
  conflictingSources: boolean;
  conflictNote: string | null;
  historicalSourceDisclosed: boolean;
  providerStatus: 'LIVE' | 'BLOCKED_PROVIDER_APPROVAL_REQUIRED' | 'PROVIDER_ERROR';
  promptInjectionDetected: boolean;
}

export interface AiConversation {
  conversationId: string;
  airportCode: string;
  ownerUid: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  messageId: string;
  conversationId: string;
  airportCode: string;
  ownerUid: string;
  question: string;
  answer: AssistantStructuredAnswer;
  citationIds: string[];
  modelIdentifier: string;
  promptVersion: string;
  retrievalConfig: Record<string, unknown>;
  createdAt: string;
}

export interface KnowledgeFeedback {
  feedbackId: string;
  airportCode: string;
  messageId: string;
  userUid: string;
  rating: 'helpful' | 'needs_review' | 'inaccurate';
  comment: string;
  createdAt: string;
}

// ---- MODULE 2.4: REGULATORY CHANGE ANALYSIS ----

export type ChangeType = 'ADDED' | 'MODIFIED' | 'DELETED' | 'RETAINED' | 'RELOCATED' | 'UNCLEAR';

export type AnalysisStatus =
  | 'DRAFT_ANALYSIS'
  | 'SUBMITTED_FOR_REVIEW'
  | 'VALIDATED'
  | 'RETURNED_FOR_REVISION'
  | 'REJECTED';

export interface RegulatoryChangeItem {
  changeId: string;
  analysisId: string;
  subject: string;
  previousProvision: string;
  newProvision: string;
  changeType: ChangeType;
  previousCitation: string;
  newCitation: string;
  aiAnalysis: string;
  operationalImpact: string;
  recommendedAction: string;
  validationStatus: 'PENDING' | 'VALIDATED' | 'REJECTED';
  reviewerUid: string | null;
  reviewerName: string | null;
}

export interface RegulatoryAnalysis {
  analysisId: string;
  airportCode: string;
  previousDocumentId: string;
  previousVersionId: string;
  previousLabel: string;
  newDocumentId: string;
  newVersionId: string;
  newLabel: string;
  scopeNote: string;
  status: AnalysisStatus;
  transitionDisclaimer: string;
  summaryCounts: Record<ChangeType, number>;
  createdByUid: string;
  createdByName: string;
  reviewerUid: string | null;
  reviewerName: string | null;
  reviewerRole: string | null;
  reviewDecision: string | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---- MODULE 2.5: INTELLIGENT SEARCH ----

export interface SearchResultItem {
  chunkId: string;
  sourceType: 'regulatory' | 'sop';
  documentId: string;
  documentNumber: string;
  documentTitle: string;
  issuingAuthority: string;
  category: string;
  versionId: string;
  versionNumber: string;
  status: string;
  isHistorical: boolean;
  page: number;
  chapter: string;
  article: string;
  snippet: string;
  relevanceScore: number; // Explicitly separated from legal authority!
  authorityDisclaimer: string;
}

// ---- DASHBOARD STATS ----

export interface KnowledgeDashboardStats {
  totalRegisteredRegulatory: number;
  awaitingValidationRegulatory: number;
  activePublishedRegulatory: number;
  supersededRegulatory: number;
  revokedRegulatory: number;
  sopUnderReview: number;
  sopAwaitingApproval: number;
  sopPublished: number;
  totalProcessingJobs: number;
  failedOrQuarantinedJobs: number;
  publishedChunksCount: number;
  aiProviderStatus: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED' | 'LIVE';
  malwareScannerStatus: 'BLOCKED_NOT_INTEGRATED' | 'ACTIVE';
  ocrEngineStatus: 'BLOCKED_NOT_INSTALLED' | 'ACTIVE';
  storageRulesStatus: 'MANUAL_CONSOLE_ACTIVATION_REQUIRED' | 'ACTIVE';
}

// ---- LABEL HELPERS (BAHASA INDONESIA) ----

export function regulatoryCategoryLabel(value: string): string {
  return REGULATORY_CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function regulatoryStatusLabel(status: string): string {
  const map: Record<string, string> = {
    DRAFT: 'Draf',
    SUBMITTED: 'Diajukan',
    UNDER_REVIEW: 'Dalam Tinjauan',
    APPROVED: 'Disetujui',
    PUBLISHED: 'Diterbitkan',
    SUPERSEDED: 'Digantikan',
    REVOKED: 'Dicabut',
    ARCHIVED: 'Diarsipkan',
    REJECTED: 'Ditolak',
    RETURNED_FOR_REVISION: 'Dikembalikan untuk Revisi',
    WITHDRAWN: 'Ditarik',
  };
  return map[status] ?? status;
}

export function processingStatusLabel(status: string): string {
  const map: Record<string, string> = {
    UPLOADED: 'Diunggah',
    VALIDATING: 'Validasi',
    QUARANTINED: 'Dikarantina (Menunggu Scan)',
    SCANNING: 'Memindai Malware',
    SCAN_FAILED: 'Gagal Pindai',
    EXTRACTING: 'Ekstraksi Teks',
    OCR_REQUIRED: 'Memerlukan OCR',
    PARSING: 'Parsing Struktur',
    QUALITY_REVIEW: 'Tinjauan Kualitas',
    INDEXING: 'Pengindeksan',
    READY_FOR_VALIDATION: 'Siap Divalidasi',
    APPROVED_FOR_KNOWLEDGE_BASE: 'Disetujui untuk KB',
    PUBLISHED: 'Terbit di KB',
    PROCESSING_FAILED: 'Gagal Diproses',
  };
  return map[status] ?? status;
}

export function changeTypeLabel(type: ChangeType): string {
  const map: Record<ChangeType, string> = {
    ADDED: 'Ditambahkan',
    MODIFIED: 'Diubah',
    DELETED: 'Tidak Ditemukan / Dihapus',
    RETAINED: 'Dipertahankan',
    RELOCATED: 'Dipindahkan',
    UNCLEAR: 'Belum Jelas',
  };
  return map[type] ?? type;
}

export function informationTierLabel(tier: InformationTier): string {
  const map: Record<InformationTier, string> = {
    KETENTUAN_SUMBER: 'KETENTUAN SUMBER',
    ANALISIS_AI: 'ANALISIS AI',
    REKOMENDASI: 'REKOMENDASI',
    BELUM_TERVERIFIKASI: 'BELUM TERVERIFIKASI',
  };
  return map[tier] ?? tier;
}
