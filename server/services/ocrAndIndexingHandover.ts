/**
 * ARFF CORE — CR-002E Increment 6
 * OCR Handover Generator & Knowledge Indexing Handover Evaluator.
 *
 * Strictly isolated readiness contracts:
 * - NO OCR execution (no Tesseract, no OCR SDK, no OCR API).
 * - NO embeddings, NO vector DB, NO search index, NO AI provider calls.
 * - OCR handover NEVER grants security clearance.
 * - Persistence success NEVER auto-activates knowledge indexing.
 *
 * Non-Production · Synthetic Only · Zero New Dependencies · USD 0.
 */
import type {
  DocumentApprovalStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  RegulatoryValidityStatus,
} from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import { isConfidentialRestricted } from '../../shared/documentTaxonomy.ts';
import {
  SHA256_HEX_REGEX,
  validateSourceReference,
  type ExtractionResult,
  type SourceReference,
} from '../../shared/extractionContract.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import type {
  HybridExtractionMetadataRecord,
  IndexingHandoverEvaluation,
  IndexingHandoverSummaryStatus,
  OcrCandidateReason,
  OcrHandoverRecord,
  OcrHandoverSummaryStatus,
  OcrPriorityProposal,
  OcrProcessingEligibility,
} from './extractionPersistenceContracts.ts';

export interface GenerateOcrHandoverResult {
  readonly summaryStatus: OcrHandoverSummaryStatus;
  readonly candidates: readonly OcrHandoverRecord[];
  readonly grantsSecurityClearance: false;
  readonly ocrExecuted: false;
}

function resolveOcrEligibility(params: {
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly isActualDocument: boolean;
  readonly ocrStatus: OcrHandoverSummaryStatus;
}): OcrProcessingEligibility {
  if (params.fileSecurityStatus !== 'CLEAN') return 'BLOCKED_SECURITY_CLEARANCE';
  if (params.isActualDocument) return 'BLOCKED_ACTUAL_DOCUMENT';
  if (params.confidentialityLevel === null || isConfidentialRestricted(params.confidentialityLevel)) {
    return 'BLOCKED_CONFIDENTIALITY';
  }
  if (params.ocrStatus === 'UNKNOWN' || params.ocrStatus === 'NEEDS_REVIEW') {
    return 'NEEDS_REVIEW';
  }
  return 'ELIGIBLE_DEFERRED_NO_ENGINE';
}

export function generateOcrHandoverRecords(params: {
  readonly result: ExtractionResult;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly isActualDocument: boolean;
  readonly unknownOcrEvidence?: boolean;
  readonly nowIso?: string;
}): GenerateOcrHandoverResult {
  const { result } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const candidates: OcrHandoverRecord[] = [];
  const seenKeys = new Set<string>();

  const refById = new Map<string, SourceReference>();
  for (const r of result.content.sourceReferences) {
    refById.set(r.referenceId, r);
  }

  const pushCandidate = (entry: {
    readonly sourceLocator: SourceReference | null;
    readonly reason: OcrCandidateReason;
    readonly status: OcrHandoverSummaryStatus;
    readonly priority: OcrPriorityProposal;
    readonly notes: string;
  }) => {
    const dedupKey = `${entry.sourceLocator?.referenceId ?? 'DOC'}|${entry.reason}`;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    const eligibility = resolveOcrEligibility({
      fileSecurityStatus: params.fileSecurityStatus,
      confidentialityLevel: params.confidentialityLevel,
      isActualDocument: params.isActualDocument,
      ocrStatus: entry.status,
    });
    candidates.push({
      handoverId: `ocr-${result.identity.extractionId}-${candidates.length + 1}`,
      documentId: result.identity.documentId,
      versionId: result.identity.versionId,
      sourceFileSha256: result.identity.sourceFileSha256,
      sourceLocator: entry.sourceLocator,
      ocrCandidateReason: entry.reason,
      ocrStatus: entry.status,
      priorityProposal: entry.priority,
      processingEligibility: eligibility,
      confidentialityLevel: params.confidentialityLevel,
      airportCode: result.identity.airportCode.toUpperCase(),
      grantsSecurityClearance: false,
      ocrExecuted: false,
      auditCorrelationId: result.provenance.auditCorrelationId,
      notes: entry.notes,
      createdAt: nowIso,
    });
  };

  // 1. Canonical OCR_REQUIRED_BLOCK entries
  for (const block of result.content.contentBlocks) {
    if (block.blockType === 'OCR_REQUIRED_BLOCK') {
      const priority: OcrPriorityProposal =
        block.ocrReason === 'IMAGE_ONLY_PDF' || block.ocrReason === 'SCANNED_PAGE'
          ? 'HIGH'
          : block.ocrReason === 'MIXED_CONTENT_PAGE'
            ? 'MEDIUM'
            : 'NEEDS_REVIEW';
      pushCandidate({
        sourceLocator: refById.get(block.sourceRefId) ?? null,
        reason: block.ocrReason,
        status: 'OCR_REQUIRED',
        priority,
        notes: `Kandidat OCR dari blok ${block.ocrReason}; eksekusi OCR ditunda (no engine).`,
      });
    } else if (block.blockType === 'IMAGE_PLACEHOLDER') {
      pushCandidate({
        sourceLocator: refById.get(block.sourceRefId) ?? null,
        reason: 'IMAGE_PLACEHOLDER',
        status: 'NEEDS_REVIEW',
        priority: 'LOW',
        notes: 'Placeholder gambar terdeteksi; tinjauan manual diperlukan untuk menentukan kebutuhan OCR.',
      });
    }
  }

  // 2. Explicit ocrRequiredLocations reported by adapter quality report
  for (const loc of result.quality.ocrRequiredLocations) {
    const reason: OcrCandidateReason =
      result.quality.extractionWarnings.some((w) => /mixed/i.test(w))
        ? 'MIXED_CONTENT_PAGE'
        : result.quality.extractionWarnings.some((w) => /image_only|scanned/i.test(w))
          ? 'IMAGE_ONLY_PDF'
          : 'MANUAL_VERIFICATION_REQUIRED';
    pushCandidate({
      sourceLocator: loc,
      reason,
      status: reason === 'MANUAL_VERIFICATION_REQUIRED' ? 'NEEDS_REVIEW' : 'OCR_REQUIRED',
      priority: reason === 'IMAGE_ONLY_PDF' ? 'HIGH' : 'MEDIUM',
      notes: 'Lokasi terdeteksi memerlukan evaluasi OCR (handover kontrak saja).',
    });
  }

  // 3. Unsupported visual warnings (charts, diagrams, SmartArt, embedded visuals)
  for (const warning of result.quality.extractionWarnings) {
    if (/chart|diagram|smartart|unsupported_visual/i.test(warning)) {
      pushCandidate({
        sourceLocator: null,
        reason: 'UNSUPPORTED_VISUAL_CONTENT',
        status: 'NEEDS_REVIEW',
        priority: 'NEEDS_REVIEW',
        notes: `Konten visual tidak didukung (${warning}); verifikasi manual diperlukan.`,
      });
    }
  }

  // 4. Empty extraction with no text blocks
  if (result.content.contentBlocks.length === 0) {
    pushCandidate({
      sourceLocator: null,
      reason: params.unknownOcrEvidence ? 'UNKNOWN' : 'EMPTY_EXTRACTION',
      status: params.unknownOcrEvidence ? 'UNKNOWN' : 'NEEDS_REVIEW',
      priority: 'NEEDS_REVIEW',
      notes: params.unknownOcrEvidence
        ? 'Bukti kebutuhan OCR belum memadai (UNKNOWN).'
        : 'Ekstraksi menghasilkan 0 blok; verifikasi manual diperlukan.',
    });
  }

  // 5. Explicit UNKNOWN evidence marker
  if (params.unknownOcrEvidence && candidates.length === 0) {
    pushCandidate({
      sourceLocator: null,
      reason: 'UNKNOWN',
      status: 'UNKNOWN',
      priority: 'NEEDS_REVIEW',
      notes: 'Status kebutuhan OCR belum dapat ditentukan secara pasti (UNKNOWN).',
    });
  }

  let summaryStatus: OcrHandoverSummaryStatus = 'NOT_REQUIRED';
  if (candidates.some((c) => c.ocrStatus === 'OCR_REQUIRED')) {
    summaryStatus = 'OCR_REQUIRED';
  } else if (candidates.some((c) => c.ocrStatus === 'NEEDS_REVIEW')) {
    summaryStatus = 'NEEDS_REVIEW';
  } else if (candidates.some((c) => c.ocrStatus === 'UNKNOWN')) {
    summaryStatus = 'UNKNOWN';
  }

  return {
    summaryStatus,
    candidates,
    grantsSecurityClearance: false,
    ocrExecuted: false,
  };
}

export function evaluateKnowledgeIndexingHandover(params: {
  readonly metadata: HybridExtractionMetadataRecord;
  readonly sourceReference: SourceReference | null;
  readonly approvalStatus: DocumentApprovalStatus;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly publicationStatus: KnowledgePublicationStatus;
  readonly allowedAirportScope: readonly string[];
  readonly hasRestrictedDocumentClearance?: boolean;
  readonly containsSpeakerNotes: boolean;
  readonly speakerNotesAuthorized?: boolean;
  readonly nowIso?: string;
}): IndexingHandoverEvaluation {
  const { metadata } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const reasons: string[] = [];

  // 1. Persistence & extraction integrity (persisted != automatically indexable!)
  if (metadata.persistenceState !== 'READ_BACK_VERIFIED') {
    reasons.push(`PERSISTENCE_NOT_VERIFIED:${metadata.persistenceState}`);
  }
  if (!metadata.factualQuality.integrityValidationPassed) {
    reasons.push('EXTRACTION_INTEGRITY_FAILED');
  }
  if (metadata.extractionStatus !== 'EXTRACTED') {
    reasons.push(`EXTRACTION_STATUS_${metadata.extractionStatus}`);
  }
  if (!SHA256_HEX_REGEX.test(metadata.sourceFileSha256) || !SHA256_HEX_REGEX.test(metadata.contentChecksumSha256)) {
    reasons.push('CHECKSUM_INVALID');
  }

  // 2. Source reference integrity
  if (!params.sourceReference) {
    reasons.push('SOURCE_REFERENCE_MISSING');
  } else {
    const refCheck = validateSourceReference(params.sourceReference, {
      documentId: metadata.documentId,
      versionId: metadata.versionId,
      sourceFileSha256: metadata.sourceFileSha256,
    });
    if (!refCheck.valid) reasons.push(refCheck.reason ?? 'SOURCE_REFERENCE_INVALID');
  }

  // 3. Version eligibility
  if (!metadata.isActiveVersion || metadata.isHistorical) {
    reasons.push('VERSION_NOT_ACTIVE_OR_HISTORICAL');
  }

  // 4. Security, approval, validity, publication separation
  if (metadata.fileSecurityStatus !== 'CLEAN') {
    reasons.push(`SECURITY_NOT_CLEAN:${metadata.fileSecurityStatus}`);
  }
  if (params.approvalStatus !== 'APPROVED') {
    reasons.push(`APPROVAL_${params.approvalStatus}`);
  }
  if (params.validityStatus !== 'ACTIVE') {
    reasons.push(`VALIDITY_${params.validityStatus}`);
  }
  if (params.publicationStatus !== 'PUBLISHED') {
    reasons.push(`PUBLICATION_${params.publicationStatus}`);
  }

  // 5. Airport scope & confidentiality
  if (!params.allowedAirportScope.includes(metadata.airportCode)) {
    reasons.push('AIRPORT_SCOPE_DENIED');
  }
  if (metadata.confidentialityLevel === null) {
    reasons.push('CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED');
  } else if (
    isConfidentialRestricted(metadata.confidentialityLevel) &&
    params.hasRestrictedDocumentClearance !== true
  ) {
    reasons.push(`CONFIDENTIALITY_RESTRICTED:${metadata.confidentialityLevel}`);
  }

  // 6. Speaker notes protection (never auto-indexed!)
  if (params.containsSpeakerNotes && params.speakerNotesAuthorized !== true) {
    reasons.push('SPEAKER_NOTES_INDEXING_RESTRICTED');
  }

  // 7. Storage format policy (respects .pdf/.docx/.pptx publishable/aiSourceEligible = false)
  const cap = getFormatCapability(`.${metadata.format}`);
  const policyBlocked = !cap?.publishable || !cap?.aiSourceEligible;
  if (policyBlocked) {
    reasons.push(`FORMAT_POLICY_NOT_INDEXABLE:${metadata.format}`);
  }

  let indexingStatus: IndexingHandoverSummaryStatus = 'NOT_ELIGIBLE';
  if (reasons.length === 0) {
    indexingStatus = 'ELIGIBLE_HANDOVER_READY_NOT_INDEXED';
  } else if (
    policyBlocked &&
    reasons.every((r) => r.startsWith('FORMAT_POLICY_NOT_INDEXABLE:'))
  ) {
    indexingStatus = 'DEFERRED_POLICY_BLOCKED';
  } else if (
    params.approvalStatus !== 'APPROVED' ||
    params.publicationStatus !== 'PUBLISHED'
  ) {
    indexingStatus = 'DEFERRED_PENDING_APPROVAL';
  }

  return {
    handoverId: `idx-${metadata.extractionId}`,
    documentId: metadata.documentId,
    versionId: metadata.versionId,
    sourceFileSha256: metadata.sourceFileSha256,
    contentChecksumSha256: metadata.contentChecksumSha256,
    airportCode: metadata.airportCode,
    confidentialityLevel: metadata.confidentialityLevel,
    extractionStatus: metadata.extractionStatus,
    fileSecurityStatus: metadata.fileSecurityStatus,
    approvalStatus: params.approvalStatus,
    validityStatus: params.validityStatus,
    publicationStatus: params.publicationStatus,
    containsSpeakerNotes: params.containsSpeakerNotes,
    persistenceState: metadata.persistenceState,
    indexingEligible: reasons.length === 0,
    indexingStatus,
    vectorCreated: false,
    embeddingCreated: false,
    aiProviderCalled: false,
    reasons,
    auditCorrelationId: metadata.auditCorrelationId,
    evaluatedAt: nowIso,
  };
}
