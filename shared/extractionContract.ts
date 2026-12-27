/**
 * ARFF CORE — CR-002E Increment 1
 * Vendor-Neutral Document Extraction Contract, Structured Content Model,
 * Source Reference Model, Pure Security Gate, Hybrid Storage Contract,
 * OCR Handover Contract & Knowledge Indexing Handover Contract.
 *
 * Non-Production · Zero New Dependencies · USD 0 · No Live Parser Execution.
 * NOTE: PPTX upload remains DISABLED in shared/storagePolicy.ts.
 */
import type {
  DocumentApprovalStatus,
  DocumentProcessingStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  RegulatoryValidityStatus,
} from './documentLifecycle.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import {
  DEFAULT_SIGNATURE_POLICY,
  evaluateSignatureFreshness,
  type ScannerProvenance,
  type ScannerVerdict,
  type SignatureFreshnessPolicy,
} from './scannerContract.ts';

export const EXTRACTION_SCHEMA_VERSION = 'cr-002e-v1.0';
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;

// ---- FORMATS (PPTX upload stays disabled in storagePolicy.ts) ----
export type SupportedExtractionFormat = 'pdf' | 'docx' | 'pptx';

export const SUPPORTED_EXTRACTION_FORMATS: readonly SupportedExtractionFormat[] = [
  'pdf',
  'docx',
  'pptx',
] as const;

export function isSupportedExtractionFormat(value: unknown): value is SupportedExtractionFormat {
  return (
    typeof value === 'string' &&
    (SUPPORTED_EXTRACTION_FORMATS as readonly string[]).includes(value.toLowerCase())
  );
}

// ---- EXTRACTION STATUS & CANONICAL PROCESSING MAPPING ----
export type ExtractionStatus =
  | 'NOT_REQUESTED'
  | 'PENDING'
  | 'EXTRACTING'
  | 'EXTRACTED'
  | 'PARTIAL'
  | 'OCR_REQUIRED'
  | 'FAILED'
  | 'BLOCKED'
  | 'INVALIDATED';

/**
 * Maps internal CR-002E extraction status to canonical CR-002C DocumentProcessingStatus.
 * Never duplicates canonical lifecycle state or auto-grants APPROVED/PUBLISHED.
 */
export function mapExtractionStatusToCanonicalProcessing(
  status: ExtractionStatus
): DocumentProcessingStatus {
  switch (status) {
    case 'NOT_REQUESTED':
      return 'NOT_STARTED';
    case 'PENDING':
      return 'QUEUED';
    case 'EXTRACTING':
      return 'EXTRACTING';
    case 'EXTRACTED':
      return 'PROCESSED';
    case 'PARTIAL':
      return 'QUALITY_REVIEW';
    case 'OCR_REQUIRED':
      return 'OCR_REQUIRED';
    case 'FAILED':
    case 'BLOCKED':
    case 'INVALIDATED':
    default:
      return 'PROCESSING_FAILED';
  }
}

// ---- ERRORS (SANITIZED) ----
export type ExtractionErrorCategory =
  | 'FORMAT'
  | 'SECURITY'
  | 'INTEGRITY'
  | 'RESOURCE'
  | 'PARSER'
  | 'PERSISTENCE';

export class ExtractionError extends Error {
  public readonly code: string;
  public readonly sanitizedMessage: string;
  public readonly category: ExtractionErrorCategory;
  public readonly retryable: boolean;

  constructor(
    code: string,
    sanitizedMessage: string,
    category: ExtractionErrorCategory,
    retryable = false
  ) {
    super(sanitizedMessage);
    this.name = 'ExtractionError';
    this.code = String(code)
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_')
      .slice(0, 64);
    this.sanitizedMessage = sanitizedMessage;
    this.category = category;
    this.retryable = retryable;
  }
}

// ---- METADATA SEPARATION (GOVERNANCE vs EXTRACTED) ----
export interface GovernanceDocumentMetadata {
  readonly documentNumber: string;
  readonly documentTitle: string;
  readonly documentCategory: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly documentOwner: string;
  readonly approvalStatus: DocumentApprovalStatus;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly publicationStatus: KnowledgePublicationStatus;
}

export interface ExtractedDocumentMetadata {
  readonly source: 'EXTRACTED_FROM_FILE';
  readonly embeddedTitle: string | null;
  readonly embeddedAuthor: string | null;
  readonly subject: string | null;
  readonly keywords: readonly string[];
  readonly creationDate: string | null;
  readonly modificationDate: string | null;
  readonly pageCount: number | null;
  readonly slideCount: number | null;
  readonly language: string | null;
}

export interface MetadataDiscrepancyIndicator {
  readonly field: 'title';
  readonly governanceValue: string;
  readonly extractedValue: string;
  readonly note: string;
}

/**
 * Pure comparison helper: NEVER mutates or overwrites governance metadata.
 */
export function detectMetadataDiscrepancies(
  governance: GovernanceDocumentMetadata,
  extracted: ExtractedDocumentMetadata
): MetadataDiscrepancyIndicator[] {
  const indicators: MetadataDiscrepancyIndicator[] = [];
  if (
    extracted.embeddedTitle &&
    extracted.embeddedTitle.trim().length > 0 &&
    extracted.embeddedTitle.trim().toLowerCase() !== governance.documentTitle.trim().toLowerCase()
  ) {
    indicators.push({
      field: 'title',
      governanceValue: governance.documentTitle,
      extractedValue: extracted.embeddedTitle.trim(),
      note: 'Judul metadata file berbeda dengan judul tata kelola; metadata tata kelola dipertahankan.',
    });
  }
  return indicators;
}

// ---- SOURCE REFERENCE MODEL (NO FAKE DOCX PAGE NUMBERS) ----
export interface PdfSourceLocator {
  readonly format: 'pdf';
  readonly physicalPageIndex: number;
  readonly displayedPageLabel: string | null;
  readonly blockIndex: number;
  readonly charOffsetStart?: number;
  readonly charOffsetEnd?: number;
}

export interface DocxSourceLocator {
  readonly format: 'docx';
  readonly sectionIndex: number;
  readonly headingHierarchy: readonly string[];
  readonly paragraphIndex: number;
  readonly tableIndex?: number;
  readonly rowIndex?: number;
  readonly colIndex?: number;
  readonly part?: 'body' | 'header' | 'footer';
}

export interface PptxSourceLocator {
  readonly format: 'pptx';
  readonly slideNumber: number;
  readonly shapeRef: string;
  readonly textBlockIndex: number;
  readonly speakerNotesRef?: string | null;
}

export type FormatSourceLocator = PdfSourceLocator | DocxSourceLocator | PptxSourceLocator;

export interface SourceReference {
  readonly referenceId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly sourceFileSha256: string;
  readonly blockId: string;
  readonly locator: FormatSourceLocator;
}

export function validateSourceReference(
  ref: SourceReference | null | undefined,
  expected?: {
    readonly documentId?: string;
    readonly versionId?: string;
    readonly sourceFileSha256?: string;
  }
): { valid: boolean; reason?: string } {
  if (!ref || !ref.referenceId || !ref.documentId || !ref.versionId || !ref.blockId) {
    return { valid: false, reason: 'SOURCE_REF_FIELDS_MISSING' };
  }
  if (!SHA256_HEX_REGEX.test(ref.sourceFileSha256)) {
    return { valid: false, reason: 'SOURCE_REF_INVALID_SHA256' };
  }
  if (expected?.documentId && ref.documentId !== expected.documentId) {
    return { valid: false, reason: 'SOURCE_REF_DOCUMENT_MISMATCH' };
  }
  if (expected?.versionId && ref.versionId !== expected.versionId) {
    return { valid: false, reason: 'SOURCE_REF_VERSION_MISMATCH' };
  }
  if (expected?.sourceFileSha256 && ref.sourceFileSha256 !== expected.sourceFileSha256) {
    return { valid: false, reason: 'SOURCE_REF_SHA256_MISMATCH' };
  }
  const loc = ref.locator as FormatSourceLocator & Record<string, unknown>;
  if (!loc || !isSupportedExtractionFormat(loc.format)) {
    return { valid: false, reason: 'SOURCE_REF_INVALID_FORMAT' };
  }
  if (loc.format === 'pdf') {
    if (!Number.isInteger(loc.physicalPageIndex) || loc.physicalPageIndex < 1) {
      return { valid: false, reason: 'PDF_INVALID_PAGE_INDEX' };
    }
    if (!Number.isInteger(loc.blockIndex) || loc.blockIndex < 0) {
      return { valid: false, reason: 'PDF_INVALID_BLOCK_INDEX' };
    }
    if (
      loc.charOffsetStart !== undefined &&
      loc.charOffsetEnd !== undefined &&
      (loc.charOffsetStart < 0 || loc.charOffsetEnd < loc.charOffsetStart)
    ) {
      return { valid: false, reason: 'PDF_INVALID_TEXT_OFFSET' };
    }
  } else if (loc.format === 'docx') {
    // Strictly reject fabricated page numbers on DOCX locators.
    if ('pageNumber' in loc || 'physicalPageIndex' in loc) {
      return { valid: false, reason: 'DOCX_FABRICATED_PAGE_NUMBER_FORBIDDEN' };
    }
    if (!Number.isInteger(loc.sectionIndex) || loc.sectionIndex < 0) {
      return { valid: false, reason: 'DOCX_INVALID_SECTION_INDEX' };
    }
    if (!Array.isArray(loc.headingHierarchy)) {
      return { valid: false, reason: 'DOCX_INVALID_HEADING_HIERARCHY' };
    }
    if (!Number.isInteger(loc.paragraphIndex) || loc.paragraphIndex < 0) {
      return { valid: false, reason: 'DOCX_INVALID_PARAGRAPH_INDEX' };
    }
    if (
      (loc.tableIndex !== undefined && loc.tableIndex < 0) ||
      (loc.rowIndex !== undefined && loc.rowIndex < 0) ||
      (loc.colIndex !== undefined && loc.colIndex < 0)
    ) {
      return { valid: false, reason: 'DOCX_INVALID_TABLE_LOCATOR' };
    }
  } else if (loc.format === 'pptx') {
    if (!Number.isInteger(loc.slideNumber) || loc.slideNumber < 1) {
      return { valid: false, reason: 'PPTX_INVALID_SLIDE_NUMBER' };
    }
    if (!loc.shapeRef || typeof loc.shapeRef !== 'string') {
      return { valid: false, reason: 'PPTX_INVALID_SHAPE_REF' };
    }
    if (!Number.isInteger(loc.textBlockIndex) || loc.textBlockIndex < 0) {
      return { valid: false, reason: 'PPTX_INVALID_BLOCK_INDEX' };
    }
  }
  return { valid: true };
}

// ---- CONTENT BLOCK MODEL (DISCRIMINATED UNION — 14 TYPES) ----
interface BaseContentBlock {
  readonly blockId: string;
  readonly sequenceOrder: number;
  readonly sourceRefId: string;
  readonly content: string;
  readonly parentBlockId?: string | null;
}

export type ExtractedContentBlock =
  | (BaseContentBlock & { readonly blockType: 'TITLE' })
  | (BaseContentBlock & { readonly blockType: 'HEADING'; readonly headingLevel: 1 | 2 | 3 | 4 | 5 | 6 })
  | (BaseContentBlock & { readonly blockType: 'PARAGRAPH' })
  | (BaseContentBlock & { readonly blockType: 'LIST'; readonly ordered: boolean })
  | (BaseContentBlock & { readonly blockType: 'TABLE'; readonly tableId: string; readonly rowCount: number; readonly columnCount: number })
  | (BaseContentBlock & { readonly blockType: 'TABLE_CELL'; readonly tableId: string; readonly rowIndex: number; readonly colIndex: number })
  | (BaseContentBlock & { readonly blockType: 'HEADER' })
  | (BaseContentBlock & { readonly blockType: 'FOOTER' })
  | (BaseContentBlock & { readonly blockType: 'CAPTION' })
  | (BaseContentBlock & { readonly blockType: 'SLIDE_TITLE'; readonly slideNumber: number })
  | (BaseContentBlock & { readonly blockType: 'SLIDE_TEXT'; readonly slideNumber: number })
  | (BaseContentBlock & { readonly blockType: 'SPEAKER_NOTE'; readonly slideNumber: number })
  | (BaseContentBlock & { readonly blockType: 'IMAGE_PLACEHOLDER'; readonly altText: string | null })
  | (BaseContentBlock & { readonly blockType: 'OCR_REQUIRED_BLOCK'; readonly ocrReason: OcrRequiredReason });

export function validateContentBlockSequence(blocks: readonly ExtractedContentBlock[]): {
  valid: boolean;
  reason?: string;
} {
  const seenIds = new Set<string>();
  let prevOrder = -1;
  for (const b of blocks) {
    if (!b.blockId || !b.sourceRefId) {
      return { valid: false, reason: 'CONTENT_BLOCK_FIELDS_MISSING' };
    }
    if (seenIds.has(b.blockId)) {
      return { valid: false, reason: 'DUPLICATE_CONTENT_BLOCK_ID' };
    }
    seenIds.add(b.blockId);
    if (!Number.isInteger(b.sequenceOrder) || b.sequenceOrder <= prevOrder) {
      return { valid: false, reason: 'CONTENT_BLOCK_SEQUENCE_INVALID' };
    }
    prevOrder = b.sequenceOrder;
  }
  return { valid: true };
}

// ---- IDENTITY, PROVENANCE, QUALITY & STRUCTURED CONTENT ----
export interface ExtractionIdentity {
  readonly extractionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly sourceFileSha256: string;
  readonly sourceFileFormat: SupportedExtractionFormat;
  readonly sourceFileSize: number;
  readonly sourceObjectGeneration: string | null;
}

export interface ExtractionProvenance {
  readonly extractorIdentity: string;
  readonly extractorVersion: string;
  readonly extractionSchemaVersion: string;
  readonly extractionStartedAt: string;
  readonly extractionCompletedAt: string;
  readonly extractionDurationMs: number;
  readonly extractionStatus: ExtractionStatus;
  readonly auditCorrelationId: string;
  readonly outputChecksum: string;
}

export type OcrRequiredReason =
  | 'IMAGE_ONLY_PDF'
  | 'SCANNED_PAGE'
  | 'MIXED_CONTENT_PAGE'
  | 'EMPTY_EXTRACTION';

export interface ExtractionQualityReport {
  readonly extractedCharacterCount: number;
  readonly extractedWordCount: number;
  readonly extractedBlockCount: number;
  readonly extractionWarnings: readonly string[];
  readonly missingContentIndicators: readonly string[];
  readonly ocrRequired: boolean;
  readonly ocrRequiredLocations: readonly SourceReference[];
}

export interface StructuredSection {
  readonly sectionId: string;
  readonly title: string;
  readonly headingLevel: number;
  readonly blockIds: readonly string[];
}

export interface StructuredTable {
  readonly tableId: string;
  readonly rowCount: number;
  readonly columnCount: number;
  readonly cellBlockIds: readonly string[];
  readonly sourceRefId: string;
}

export interface StructuredDocumentContent {
  readonly documentTitle: string | null;
  readonly documentMetadata: ExtractedDocumentMetadata;
  readonly sections: readonly StructuredSection[];
  readonly headings: readonly ExtractedContentBlock[];
  readonly paragraphs: readonly ExtractedContentBlock[];
  readonly tables: readonly StructuredTable[];
  readonly contentBlocks: readonly ExtractedContentBlock[];
  readonly sourceReferences: readonly SourceReference[];
}

export function validateStructuredContent(
  content: StructuredDocumentContent,
  expected: { documentId: string; versionId: string; sourceFileSha256: string }
): { valid: boolean; reason?: string } {
  const seqCheck = validateContentBlockSequence(content.contentBlocks);
  if (!seqCheck.valid) return seqCheck;
  const refIds = new Set<string>();
  for (const ref of content.sourceReferences) {
    const check = validateSourceReference(ref, expected);
    if (!check.valid) return check;
    refIds.add(ref.referenceId);
  }
  for (const block of content.contentBlocks) {
    if (!refIds.has(block.sourceRefId)) {
      return { valid: false, reason: 'CONTENT_BLOCK_ORPHAN_SOURCE_REF' };
    }
  }
  return { valid: true };
}

// ---- SECURITY GATE CONTEXT (PURE, DEFAULT-DENY) ----
export interface ExtractionSecurityContext {
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly allowedAirportScope: readonly string[];
  readonly hasRequiredPermission: boolean;
  readonly auditPersistenceReady: boolean;
  readonly documentSecurityStatus: FileSecurityStatus;
  readonly scannerProviderId: string;
  readonly authorizedScannerIds: readonly string[];
  readonly scannerVerdict: ScannerVerdict | null;
  readonly scannerProvenance: ScannerProvenance;
  readonly signatureUpdatedAt: string | null;
  readonly sourceFileSha256: string;
  readonly expectedFileSha256: string;
  readonly sourceObjectGeneration?: string | null;
  readonly expectedObjectGeneration?: string | null;
  readonly clearanceValid: boolean;
  readonly isActualDocument: boolean;
  readonly allowSyntheticInIsolatedTest?: boolean;
}

export interface SecurityGateDecision {
  readonly authorized: boolean;
  readonly reasons: readonly string[];
}

/**
 * Pure fail-closed security gate validator for CR-002E.
 * DEFAULT: DENY. Synthetic verdicts can NEVER authorize actual documents.
 */
export function validateExtractionSecurityContext(
  ctx: ExtractionSecurityContext | null | undefined,
  nowMs: number = Date.now(),
  signaturePolicy: SignatureFreshnessPolicy = DEFAULT_SIGNATURE_POLICY
): SecurityGateDecision {
  if (!ctx) {
    return { authorized: false, reasons: ['SECURITY_CONTEXT_MISSING'] };
  }
  const reasons: string[] = [];

  if (!ctx.airportCode || !ctx.allowedAirportScope.includes(ctx.airportCode)) {
    reasons.push('AIRPORT_SCOPE_DENIED');
  }
  if (!ctx.hasRequiredPermission) {
    reasons.push('MISSING_REQUIRED_PERMISSION');
  }
  if (!ctx.auditPersistenceReady) {
    reasons.push('AUDIT_PERSISTENCE_UNAVAILABLE');
  }
  if (!ctx.clearanceValid) {
    reasons.push('SECURITY_CLEARANCE_INVALID');
  }
  if (ctx.documentSecurityStatus !== 'CLEAN') {
    reasons.push(`FILE_SECURITY_${ctx.documentSecurityStatus}`);
  }
  if (ctx.scannerVerdict !== 'CLEAN') {
    reasons.push(`INVALID_SCANNER_VERDICT_${ctx.scannerVerdict ?? 'MISSING'}`);
  }
  if (ctx.scannerProvenance === 'SYNTHETIC_TEST') {
    if (ctx.isActualDocument || !ctx.allowSyntheticInIsolatedTest) {
      reasons.push('SYNTHETIC_CLEARANCE_FORBIDDEN_FOR_ACTUAL_DOCUMENT');
    }
  } else if (ctx.scannerProvenance !== 'REAL_SCANNER') {
    reasons.push('SCANNER_PROVENANCE_UNAUTHORIZED');
  }
  if (!ctx.scannerProviderId || !ctx.authorizedScannerIds.includes(ctx.scannerProviderId)) {
    reasons.push('SCANNER_PROVIDER_UNAUTHORIZED');
  }
  if (!SHA256_HEX_REGEX.test(ctx.sourceFileSha256) || !SHA256_HEX_REGEX.test(ctx.expectedFileSha256)) {
    reasons.push('CHECKSUM_FORMAT_INVALID');
  } else if (ctx.sourceFileSha256 !== ctx.expectedFileSha256) {
    reasons.push('CHECKSUM_MISMATCH');
  }
  if (
    (ctx.sourceObjectGeneration || ctx.expectedObjectGeneration) &&
    ctx.sourceObjectGeneration !== ctx.expectedObjectGeneration
  ) {
    reasons.push('OBJECT_GENERATION_MISMATCH');
  }
  if (!ctx.documentId || !ctx.versionId) {
    reasons.push('DOCUMENT_VERSION_BINDING_MISSING');
  }
  const freshness = evaluateSignatureFreshness(ctx.signatureUpdatedAt, nowMs, signaturePolicy);
  if (!freshness.allowedForClearance) {
    reasons.push(freshness.reason);
  }

  return { authorized: reasons.length === 0, reasons };
}

// ---- ADAPTER & REGISTRY CONTRACTS ----
export interface ExtractionCapabilities {
  readonly supportedFormats: readonly SupportedExtractionFormat[];
  readonly supportsPageLocator: boolean;
  readonly supportsHeadingHierarchy: boolean;
  readonly supportsTableExtraction: boolean;
  readonly supportsSpeakerNotes: boolean;
  readonly supportsOcrDetection: boolean;
  readonly maxFileSizeBytes: number;
}

export interface ExtractionRequest {
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly format: SupportedExtractionFormat;
  readonly sourceFileSha256: string;
  readonly sourceFileSize: number;
  readonly securityContext: ExtractionSecurityContext;
  readonly auditCorrelationId: string;
}

export interface ExtractionResult {
  readonly identity: ExtractionIdentity;
  readonly provenance: ExtractionProvenance;
  readonly content: StructuredDocumentContent;
  readonly quality: ExtractionQualityReport;
  readonly governanceDiscrepancies: readonly MetadataDiscrepancyIndicator[];
}

export interface DocumentExtractionAdapter {
  readonly adapterId: string;
  readonly version: string;
  readonly capabilities: ExtractionCapabilities;
  supportsFormat(format: SupportedExtractionFormat): boolean;
  extract(request: ExtractionRequest): Promise<ExtractionResult>;
}

export class ExtractionProviderRegistry {
  private readonly adapters = new Map<string, DocumentExtractionAdapter>();

  public register(adapter: DocumentExtractionAdapter): void {
    this.adapters.set(adapter.adapterId, adapter);
  }

  public resolveForFormat(format: unknown): DocumentExtractionAdapter | null {
    if (!isSupportedExtractionFormat(format)) return null;
    for (const adapter of this.adapters.values()) {
      if (adapter.supportsFormat(format)) return adapter;
    }
    return null;
  }
}

export function validateExtractionRequest(request: ExtractionRequest): {
  valid: boolean;
  reason?: string;
} {
  if (!isSupportedExtractionFormat(request.format)) {
    return { valid: false, reason: 'UNSUPPORTED_EXTRACTION_FORMAT' };
  }
  if (!request.documentId || !request.versionId || !request.auditCorrelationId) {
    return { valid: false, reason: 'EXTRACTION_REQUEST_FIELDS_MISSING' };
  }
  if (!SHA256_HEX_REGEX.test(request.sourceFileSha256)) {
    return { valid: false, reason: 'INVALID_SOURCE_SHA256' };
  }
  if (request.securityContext.documentId !== request.documentId || request.securityContext.versionId !== request.versionId) {
    return { valid: false, reason: 'DOCUMENT_VERSION_MISMATCH' };
  }
  if (request.securityContext.sourceFileSha256 !== request.sourceFileSha256) {
    return { valid: false, reason: 'CHECKSUM_MISMATCH' };
  }
  return { valid: true };
}

// ---- HYBRID STORAGE & REPOSITORY ABSTRACTION CONTRACT ----
export interface PrivateObjectReference {
  readonly bucketType: 'PRIVATE_OBJECT_STORAGE';
  readonly objectPath: string;
  readonly generation: string | null;
  readonly contentType: 'application/json';
  readonly sizeBytes: number;
  readonly checksumSha256: string;
}

export function validatePrivateObjectReference(ref: PrivateObjectReference): {
  valid: boolean;
  reason?: string;
} {
  if (ref.bucketType !== 'PRIVATE_OBJECT_STORAGE') {
    return { valid: false, reason: 'NOT_PRIVATE_OBJECT_STORAGE' };
  }
  if (
    !ref.objectPath ||
    ref.objectPath.includes('://') ||
    ref.objectPath.includes('?') ||
    /token=|alt=media|public/i.test(ref.objectPath) ||
    ref.objectPath.includes('..')
  ) {
    return { valid: false, reason: 'INVALID_OR_PUBLIC_OBJECT_REFERENCE' };
  }
  if (!SHA256_HEX_REGEX.test(ref.checksumSha256)) {
    return { valid: false, reason: 'INVALID_OBJECT_CHECKSUM' };
  }
  return { valid: true };
}

export interface ExtractionMetadataRecord {
  readonly extractionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly extractionStatus: ExtractionStatus;
  readonly sourceFileSha256: string;
  readonly outputChecksum: string;
  readonly extractionSchemaVersion: string;
  readonly extractorVersion: string;
  readonly extractedCharacterCount: number;
  readonly extractedWordCount: number;
  readonly extractedBlockCount: number;
  readonly ocrRequired: boolean;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly privateObjectRef: PrivateObjectReference;
  readonly auditCorrelationId: string;
  readonly processedAt: string;
  readonly invalidatedAt?: string | null;
  readonly invalidationReason?: string | null;
}

export interface ExtractionRepositoryContract {
  saveExtractionMetadata(record: ExtractionMetadataRecord): Promise<void>;
  saveStructuredContent(ref: PrivateObjectReference, content: StructuredDocumentContent): Promise<void>;
  getExtractionMetadata(extractionId: string, airportCode: string): Promise<ExtractionMetadataRecord | null>;
  getStructuredContent(ref: PrivateObjectReference, airportCode: string): Promise<StructuredDocumentContent | null>;
  getExtractionByVersion(documentId: string, versionId: string, airportCode: string): Promise<ExtractionMetadataRecord | null>;
  invalidateExtraction(extractionId: string, airportCode: string, reason: string, invalidatedAt: string): Promise<void>;
}

// ---- OCR HANDOVER CONTRACT (CR-003 READINESS — NO OCR EXECUTION) ----
export interface OcrHandoverRequest {
  readonly documentId: string;
  readonly versionId: string;
  readonly sourceFileSha256: string;
  readonly sourceReference: SourceReference;
  readonly ocrRequiredLocation: string;
  readonly ocrRequiredReason: OcrRequiredReason;
  readonly requestedLanguages: readonly string[];
  readonly processingStatus: 'OCR_REQUIRED';
  readonly securityClearanceReference: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
}

export function validateOcrHandoverRequest(req: OcrHandoverRequest): {
  valid: boolean;
  reason?: string;
} {
  if (!req.documentId || !req.versionId || !req.securityClearanceReference) {
    return { valid: false, reason: 'OCR_HANDOVER_FIELDS_MISSING' };
  }
  if (req.processingStatus !== 'OCR_REQUIRED') {
    return { valid: false, reason: 'OCR_STATUS_INVALID' };
  }
  if (!Array.isArray(req.requestedLanguages) || req.requestedLanguages.length === 0) {
    return { valid: false, reason: 'OCR_LANGUAGE_REQUIRED' };
  }
  return validateSourceReference(req.sourceReference, {
    documentId: req.documentId,
    versionId: req.versionId,
    sourceFileSha256: req.sourceFileSha256,
  });
}

// ---- KNOWLEDGE INDEXING HANDOVER CONTRACT ----
export interface KnowledgeIndexingHandoverRecord {
  readonly documentId: string;
  readonly versionId: string;
  readonly blockId: string;
  readonly sourceReference: SourceReference;
  readonly sourceFileSha256: string;
  readonly extractionOutputChecksum: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly airportCode: string;
  readonly extractionStatus: ExtractionStatus;
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly approvalStatus: DocumentApprovalStatus;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly publicationStatus: KnowledgePublicationStatus;
  readonly publicationEligible: boolean;
}

/**
 * Enforces: EXTRACTED CONTENT IS NOT AUTOMATICALLY VERIFIED KNOWLEDGE.
 */
export function evaluateExtractionKnowledgeEligibility(
  rec: Omit<KnowledgeIndexingHandoverRecord, 'publicationEligible'>
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (rec.extractionStatus !== 'EXTRACTED') reasons.push(`EXTRACTION_${rec.extractionStatus}`);
  if (rec.fileSecurityStatus !== 'CLEAN') reasons.push(`SECURITY_${rec.fileSecurityStatus}`);
  if (rec.approvalStatus !== 'APPROVED') reasons.push(`APPROVAL_${rec.approvalStatus}`);
  if (rec.validityStatus !== 'ACTIVE') reasons.push(`VALIDITY_${rec.validityStatus}`);
  if (rec.publicationStatus !== 'PUBLISHED') reasons.push(`PUBLICATION_${rec.publicationStatus}`);
  if (!SHA256_HEX_REGEX.test(rec.sourceFileSha256) || !SHA256_HEX_REGEX.test(rec.extractionOutputChecksum)) {
    reasons.push('CHECKSUM_INVALID');
  }
  const refCheck = validateSourceReference(rec.sourceReference, {
    documentId: rec.documentId,
    versionId: rec.versionId,
    sourceFileSha256: rec.sourceFileSha256,
  });
  if (!refCheck.valid) reasons.push(refCheck.reason ?? 'SOURCE_REF_INVALID');
  return { eligible: reasons.length === 0, reasons };
}
