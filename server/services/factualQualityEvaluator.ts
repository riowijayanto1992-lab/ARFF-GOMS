/**
 * ARFF CORE — CR-002E Increment 6
 * Isolated Factual Quality Evaluator (ISS-EXT-002 Remediation Module).
 *
 * Strictly factual, measurable indicators only:
 * - ZERO hardcoded confidence or quality scores (never emits 0.92 or fabricated percentages).
 * - ZERO accuracy percentage claims without human-annotated ground truth.
 * - Does NOT modify active server/services/knowledgeService.ts:559 (ISS-EXT-002 remains OPEN).
 *
 * Non-Production · Synthetic Only · Zero New Dependencies · USD 0.
 */
import {
  validateSourceReference,
  validateStructuredContent,
  type ExtractionResult,
} from '../../shared/extractionContract.ts';

export type QualityScoreBasis = 'FACTUAL_INDICATORS_ONLY' | 'UNMEASURED';

export interface FactualQualityReport {
  readonly reportSchemaVersion: 'cr-002e-inc6-quality-v1';
  readonly scoreBasis: QualityScoreBasis;
  /** Always null unless human-annotated ground truth exists — never hardcoded. */
  readonly accuracyPercentage: null;
  /** Always null — replaces legacy hardcoded confidence/quality literal (ISS-EXT-002). */
  readonly hardcodedQualityScore: null;
  readonly format: 'pdf' | 'docx' | 'pptx';
  readonly processedSourceUnitCount: number | null;
  readonly extractedBlockCount: number;
  readonly extractedCharacterCount: number;
  readonly extractedWordCount: number;
  readonly validSourceReferenceCount: number;
  readonly invalidSourceReferenceCount: number;
  readonly imagePlaceholderCount: number;
  readonly ocrRequiredBlockCount: number;
  readonly unsupportedContentIndicatorCount: number;
  readonly missingContentIndicatorCount: number;
  readonly warningCount: number;
  readonly warnings: readonly string[];
  readonly missingContentIndicators: readonly string[];
  readonly integrityValidationPassed: boolean;
  readonly integrityFailureReason: string | null;
  readonly ocrCandidateCount: number;
  readonly needsManualReview: boolean;
  readonly reviewReasons: readonly string[];
  readonly evaluatedAt: string;
}

const UNSUPPORTED_WARNING_PATTERN = /unsupported|chart|smartart|diagram|merged|nested|embedded_object|encrypted|image_only|visual/i;

export function evaluateFactualExtractionQuality(
  result: ExtractionResult,
  options?: {
    readonly ocrCandidateCount?: number;
    readonly nowIso?: string;
  }
): FactualQualityReport {
  const { content, identity, quality } = result;
  const warnings = [...quality.extractionWarnings];
  const missingIndicators = [...quality.missingContentIndicators];

  // Validate structural integrity against document/version/SHA-256 binding
  const integrity = validateStructuredContent(content, {
    documentId: identity.documentId,
    versionId: identity.versionId,
    sourceFileSha256: identity.sourceFileSha256,
  });

  // Count valid vs invalid source references independently
  let validSourceReferenceCount = 0;
  let invalidSourceReferenceCount = 0;
  for (const ref of content.sourceReferences) {
    const check = validateSourceReference(ref, {
      documentId: identity.documentId,
      versionId: identity.versionId,
      sourceFileSha256: identity.sourceFileSha256,
    });
    if (check.valid) validSourceReferenceCount += 1;
    else invalidSourceReferenceCount += 1;
  }

  let imagePlaceholderCount = 0;
  let ocrRequiredBlockCount = 0;
  for (const block of content.contentBlocks) {
    if (block.blockType === 'IMAGE_PLACEHOLDER') imagePlaceholderCount += 1;
    if (block.blockType === 'OCR_REQUIRED_BLOCK') ocrRequiredBlockCount += 1;
  }

  const unsupportedFromWarnings = warnings.filter((w) => UNSUPPORTED_WARNING_PATTERN.test(w)).length;
  const unsupportedContentIndicatorCount = unsupportedFromWarnings + imagePlaceholderCount;

  const processedSourceUnitCount =
    identity.sourceFileFormat === 'pdf'
      ? content.documentMetadata.pageCount
      : identity.sourceFileFormat === 'pptx'
        ? content.documentMetadata.slideCount
        : content.sections.length > 0
          ? content.sections.length
          : null;

  const ocrCandidateCount = options?.ocrCandidateCount ?? quality.ocrRequiredLocations.length;
  const reviewReasons: string[] = [];

  if (!integrity.valid) {
    reviewReasons.push(`INTEGRITY_FAILED:${integrity.reason ?? 'UNKNOWN'}`);
  }
  if (invalidSourceReferenceCount > 0) {
    reviewReasons.push(`INVALID_SOURCE_REFERENCES:${invalidSourceReferenceCount}`);
  }
  if (content.contentBlocks.length === 0) {
    reviewReasons.push('EMPTY_EXTRACTION_NO_BLOCKS');
  }
  if (quality.ocrRequired || ocrRequiredBlockCount > 0 || ocrCandidateCount > 0) {
    reviewReasons.push('OCR_CANDIDATES_PRESENT');
  }
  if (unsupportedContentIndicatorCount > 0) {
    reviewReasons.push('UNSUPPORTED_OR_VISUAL_CONTENT_PRESENT');
  }
  if (missingIndicators.length > 0) {
    reviewReasons.push('MISSING_CONTENT_INDICATORS_PRESENT');
  }
  if (result.provenance.extractionStatus === 'PARTIAL' || result.provenance.extractionStatus === 'OCR_REQUIRED') {
    reviewReasons.push(`EXTRACTION_STATUS_${result.provenance.extractionStatus}`);
  }

  return {
    reportSchemaVersion: 'cr-002e-inc6-quality-v1',
    scoreBasis: 'FACTUAL_INDICATORS_ONLY',
    accuracyPercentage: null,
    hardcodedQualityScore: null,
    format: identity.sourceFileFormat,
    processedSourceUnitCount,
    extractedBlockCount: content.contentBlocks.length,
    extractedCharacterCount: quality.extractedCharacterCount,
    extractedWordCount: quality.extractedWordCount,
    validSourceReferenceCount,
    invalidSourceReferenceCount,
    imagePlaceholderCount,
    ocrRequiredBlockCount,
    unsupportedContentIndicatorCount,
    missingContentIndicatorCount: missingIndicators.length,
    warningCount: warnings.length,
    warnings,
    missingContentIndicators: missingIndicators,
    integrityValidationPassed: integrity.valid,
    integrityFailureReason: integrity.valid ? null : (integrity.reason ?? 'UNKNOWN'),
    ocrCandidateCount,
    needsManualReview: reviewReasons.length > 0,
    reviewReasons,
    evaluatedAt: options?.nowIso ?? new Date().toISOString(),
  };
}

export interface StructuredTextFactualSummary {
  readonly qualityBasis: 'FACTUAL_INDICATORS_ONLY';
  readonly extractionQualityScore: null;
  readonly chunkCount: number;
  readonly characterCount: number;
  readonly wordCount: number;
  readonly promptInjectionFlagCount: number;
  readonly needsManualReview: boolean;
}

/**
 * Computes strictly factual indicators for legacy Stage 2 structured-text jobs
 * without fabricating a hardcoded quality or accuracy score (ISS-EXT-002).
 */
export function evaluateStructuredTextFactualSummary(params: {
  readonly chunks: ReadonlyArray<{ readonly text: string }>;
  readonly promptInjectionFlagCount: number;
}): StructuredTextFactualSummary {
  const joined = params.chunks.map((c) => c.text).join(' ');
  const trimmed = joined.trim();
  const wordCount = trimmed.length > 0 ? trimmed.split(/\s+/).length : 0;
  return {
    qualityBasis: 'FACTUAL_INDICATORS_ONLY',
    extractionQualityScore: null,
    chunkCount: params.chunks.length,
    characterCount: joined.length,
    wordCount,
    promptInjectionFlagCount: params.promptInjectionFlagCount,
    needsManualReview: params.chunks.length === 0 || params.promptInjectionFlagCount > 0,
  };
}
