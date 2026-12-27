/**
 * ARFF CORE — CR-002E Increment 5
 * Unified Source Citation Engine & Confidentiality-Aware Eligibility Evaluator.
 *
 * Strictly separates:
 * 1. Extracted content
 * 2. Validated source reference
 * 3. Citation eligibility
 * 4. Knowledge publication eligibility
 * 5. AI source eligibility
 *
 * Non-Production · Zero New Dependencies · USD 0.
 * Never fabricates DOCX page numbers, PPTX slide numbers, clause numbers, or quotes.
 */
import type { FiveDimensionStatus } from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import { isConfidentialRestricted } from '../../shared/documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from '../../shared/rbac.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import {
  EXTRACTION_SCHEMA_VERSION,
  SHA256_HEX_REGEX,
  validateSourceReference,
  type ExtractedContentBlock,
  type ExtractionResult,
  type ExtractionStatus,
  type PptxSourceLocator,
  type SourceReference,
} from '../../shared/extractionContract.ts';
import type { SecurityGateActor } from './unifiedSecurityGate.ts';

export interface CitationCandidate {
  readonly citationId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly sourceFileSha256: string;
  readonly blockId: string;
  readonly sourceReference: SourceReference;
  readonly extractionId: string;
  readonly extractorIdentity: string;
  readonly extractorVersion: string;
  readonly extractionSchemaVersion: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly isSpeakerNote: boolean;
  readonly quoteText?: string;
}

export interface CitationValidationOutcome {
  readonly valid: boolean;
  readonly reasons: readonly string[];
  readonly format: 'pdf' | 'docx' | 'pptx' | null;
  readonly verifiedBlockType: ExtractedContentBlock['blockType'] | null;
}

export interface EligibilityDecision {
  readonly extracted: boolean;
  readonly sourceReferenceValid: boolean;
  readonly citationEligible: boolean;
  readonly historicalOnly: boolean;
  readonly knowledgePublicationEligible: boolean;
  readonly aiSourceEligible: boolean;
  readonly reasons: readonly string[];
}

export interface CitationAccessResult {
  readonly allowed: boolean;
  readonly displayText: string | null;
  readonly historicalBadge: string | null;
  readonly reasons: readonly string[];
}

const NOTES_REF_REGEX = /^ppt\/notesSlides\/[^/]+\.xml#.+$/i;

/**
 * Validates a citation against an actual canonical ExtractionResult.
 * Rejects orphan blocks, fabricated DOCX page numbers, invalid PPTX slide numbers,
 * speaker-note misattribution, schema mismatches, and quotes absent from source content.
 */
export function validateCitationAgainstExtraction(
  citation: CitationCandidate,
  extraction: ExtractionResult
): CitationValidationOutcome {
  const reasons: string[] = [];

  if (!citation.citationId || !citation.documentId || !citation.versionId || !citation.blockId) {
    reasons.push('CITATION_REQUIRED_FIELDS_MISSING');
  }
  if (!SHA256_HEX_REGEX.test(citation.sourceFileSha256)) {
    reasons.push('CITATION_INVALID_SHA256');
  }
  if (citation.extractionSchemaVersion !== EXTRACTION_SCHEMA_VERSION) {
    reasons.push('CITATION_SCHEMA_VERSION_MISMATCH');
  }
  if (citation.extractionId !== extraction.identity.extractionId) {
    reasons.push('CITATION_EXTRACTION_ID_MISMATCH');
  }
  if (
    citation.extractorIdentity !== extraction.provenance.extractorIdentity ||
    citation.extractorVersion !== extraction.provenance.extractorVersion
  ) {
    reasons.push('CITATION_PROVENANCE_MISMATCH');
  }
  if (
    citation.documentId !== extraction.identity.documentId ||
    citation.versionId !== extraction.identity.versionId ||
    citation.sourceFileSha256 !== extraction.identity.sourceFileSha256
  ) {
    reasons.push('CITATION_DOCUMENT_VERSION_OR_HASH_MISMATCH');
  }
  if (citation.airportCode !== extraction.identity.airportCode) {
    reasons.push('CITATION_AIRPORT_MISMATCH');
  }

  // Canonical source reference validation (also blocks DOCX fake page numbers)
  const refCheck = validateSourceReference(citation.sourceReference, {
    documentId: extraction.identity.documentId,
    versionId: extraction.identity.versionId,
    sourceFileSha256: extraction.identity.sourceFileSha256,
  });
  if (!refCheck.valid) {
    reasons.push(refCheck.reason ?? 'INVALID_SOURCE_REFERENCE');
  }

  const block = extraction.content.contentBlocks.find((b) => b.blockId === citation.blockId);
  if (!block) {
    reasons.push('CITATION_BLOCK_NOT_FOUND_IN_EXTRACTION');
  } else {
    if (block.sourceRefId !== citation.sourceReference.referenceId) {
      reasons.push('CITATION_BLOCK_SOURCE_REF_MISMATCH');
    }
    if (block.blockType === 'SPEAKER_NOTE' && !citation.isSpeakerNote) {
      reasons.push('CITATION_SPEAKER_NOTE_MISCLASSIFIED');
    }
    if (block.blockType !== 'SPEAKER_NOTE' && citation.isSpeakerNote) {
      reasons.push('CITATION_VISIBLE_BLOCK_MARKED_AS_NOTE');
    }
    if (citation.quoteText !== undefined) {
      const normalizedQuote = citation.quoteText.trim().replace(/\s+/g, ' ');
      const normalizedSource = block.content.trim().replace(/\s+/g, ' ');
      if (!normalizedQuote || !normalizedSource.includes(normalizedQuote)) {
        reasons.push('CITATION_QUOTE_NOT_IN_SOURCE');
      }
    }
  }

  // Format-specific deep verification
  const loc = citation.sourceReference.locator;
  if (loc.format === 'pdf') {
    const maxPage = extraction.content.documentMetadata.pageCount;
    if (maxPage !== null && loc.physicalPageIndex > maxPage) {
      reasons.push('PDF_FICTITIOUS_PAGE_NUMBER');
    }
  } else if (loc.format === 'docx') {
    if (loc.tableIndex !== undefined) {
      const tbl = extraction.content.tables[loc.tableIndex];
      if (!tbl) {
        reasons.push('DOCX_FICTITIOUS_TABLE_INDEX');
      } else {
        if (loc.rowIndex !== undefined && loc.rowIndex >= tbl.rowCount) {
          reasons.push('DOCX_FICTITIOUS_ROW_INDEX');
        }
        if (loc.colIndex !== undefined && loc.colIndex >= tbl.columnCount) {
          reasons.push('DOCX_FICTITIOUS_COL_INDEX');
        }
      }
    }
  } else if (loc.format === 'pptx') {
    const pLoc = loc as PptxSourceLocator;
    const maxSlide = extraction.content.documentMetadata.slideCount;
    if (maxSlide !== null && pLoc.slideNumber > maxSlide) {
      reasons.push('PPTX_FICTITIOUS_SLIDE_NUMBER');
    }
    if (block?.blockType === 'SPEAKER_NOTE') {
      if (!pLoc.speakerNotesRef || !NOTES_REF_REGEX.test(pLoc.speakerNotesRef)) {
        reasons.push('PPTX_SPEAKER_NOTE_REF_MISSING_OR_INVALID');
      }
    } else if (block && pLoc.speakerNotesRef !== null && pLoc.speakerNotesRef !== undefined) {
      reasons.push('PPTX_VISIBLE_CONTENT_HAS_NOTES_REF');
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
    format: loc?.format ?? null,
    verifiedBlockType: block?.blockType ?? null,
  };
}

/**
 * Explicitly evaluates all 5 distinct stages:
 * Extracted != Validated Ref != Citation Eligible != Knowledge Published != AI Source Eligible.
 */
export function evaluateCitationAndKnowledgeEligibility(params: {
  readonly extractionStatus: ExtractionStatus;
  readonly sourceReferenceValid: boolean;
  readonly isLatestActiveVersion: boolean;
  readonly format: 'pdf' | 'docx' | 'pptx';
  readonly lifecycle: FiveDimensionStatus;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly isSpeakerNote: boolean;
  readonly airportCode: string;
  readonly actor: SecurityGateActor | null | undefined;
  readonly allowHistoricalAccess?: boolean;
}): EligibilityDecision {
  const reasons: string[] = [];
  const extracted = params.extractionStatus === 'EXTRACTED' || params.extractionStatus === 'PARTIAL';

  if (!extracted) reasons.push(`EXTRACTION_NOT_USABLE:${params.extractionStatus}`);
  if (!params.sourceReferenceValid) reasons.push('SOURCE_REFERENCE_INVALID');

  // Actor & airport scope check
  let actorAuthorized = false;
  if (!params.actor || !params.actor.actorId || !isValidRole(params.actor.role)) {
    reasons.push('ACTOR_UNAUTHORIZED');
  } else {
    const perms = getRolePermissions(params.actor.role);
    if (!hasPermission(perms, 'documents.read')) {
      reasons.push('RBAC_DOCUMENTS_READ_DENIED');
    } else if (!params.actor.allowedAirportScope.includes(params.airportCode)) {
      reasons.push('CROSS_AIRPORT_ACCESS_DENIED');
    } else {
      actorAuthorized = true;
    }
  }

  // Confidentiality check (unclassified null is NEVER treated as L1_PUBLIC!)
  let confidentialityAllowed = false;
  if (params.confidentialityLevel === null) {
    reasons.push('CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED');
  } else if (isConfidentialRestricted(params.confidentialityLevel)) {
    if (params.actor?.hasRestrictedDocumentClearance === true) {
      confidentialityAllowed = true;
    } else {
      reasons.push(`CONFIDENTIALITY_ACCESS_DENIED:${params.confidentialityLevel}`);
    }
  } else {
    confidentialityAllowed = true;
  }

  // Security gate check
  const securityClean = params.lifecycle.fileSecurityStatus === 'CLEAN';
  if (!securityClean) {
    reasons.push(`SECURITY_NOT_CLEAN:${params.lifecycle.fileSecurityStatus}`);
  }

  // Speaker notes NEVER auto-eligible for operational citation, publication, or AI
  if (params.isSpeakerNote) {
    reasons.push('SPEAKER_NOTES_RESTRICTED_NO_AUTO_PUBLISH');
  }

  // Historical / superseded / archived / revoked handling
  const isHistorical =
    params.lifecycle.validityStatus === 'SUPERSEDED' ||
    params.lifecycle.validityStatus === 'ARCHIVED' ||
    !params.isLatestActiveVersion;
  const isRevokedOrExpired =
    params.lifecycle.validityStatus === 'REVOKED' || params.lifecycle.validityStatus === 'EXPIRED';
  if (isRevokedOrExpired) {
    reasons.push(`VALIDITY_NOT_ELIGIBLE:${params.lifecycle.validityStatus}`);
  }

  const approvalOk = params.lifecycle.approvalStatus === 'APPROVED';
  if (!approvalOk) reasons.push(`APPROVAL_${params.lifecycle.approvalStatus}`);

  const historicalPermitted = isHistorical && params.allowHistoricalAccess === true;
  if (isHistorical && !historicalPermitted) {
    reasons.push('HISTORICAL_OR_SUPERSEDED_VERSION');
  }

  const citationEligible =
    extracted &&
    params.sourceReferenceValid &&
    actorAuthorized &&
    confidentialityAllowed &&
    securityClean &&
    approvalOk &&
    !params.isSpeakerNote &&
    !isRevokedOrExpired &&
    (!isHistorical || historicalPermitted);

  const publishedOk = params.lifecycle.publicationStatus === 'PUBLISHED';
  if (!publishedOk) reasons.push(`PUBLICATION_${params.lifecycle.publicationStatus}`);

  const formatCap = getFormatCapability(`.${params.format}`);
  const formatPublishable = formatCap?.publishable === true;
  const formatAiEligible = formatCap?.aiSourceEligible === true;

  const isPublicOrInternal =
    params.confidentialityLevel === 'L1_PUBLIC' || params.confidentialityLevel === 'L2_INTERNAL';

  // Knowledge publication eligibility (active non-historical, clean, approved, published, non-restricted, non-note)
  const knowledgePublicationEligible =
    params.extractionStatus === 'EXTRACTED' &&
    params.sourceReferenceValid &&
    securityClean &&
    approvalOk &&
    publishedOk &&
    params.lifecycle.validityStatus === 'ACTIVE' &&
    params.isLatestActiveVersion &&
    !params.isSpeakerNote &&
    isPublicOrInternal &&
    formatPublishable;

  // AI source eligibility strictly narrower than knowledge publication
  const aiSourceEligible = knowledgePublicationEligible && formatAiEligible;

  if (!formatPublishable) {
    reasons.push(`FORMAT_NOT_PUBLISHABLE:${params.format}`);
  }
  if (!formatAiEligible) {
    reasons.push(`FORMAT_NOT_AI_ELIGIBLE:${params.format}`);
  }

  return {
    extracted,
    sourceReferenceValid: params.sourceReferenceValid,
    citationEligible,
    historicalOnly: isHistorical && citationEligible,
    knowledgePublicationEligible,
    aiSourceEligible,
    reasons,
  };
}

/**
 * Retrieves citation display text with strict confidentiality & RBAC guard.
 * Never leaks secret content in unauthorized metadata/search responses.
 */
export function authorizeCitationAccess(params: {
  readonly citation: CitationCandidate;
  readonly rawText: string;
  readonly lifecycle: FiveDimensionStatus;
  readonly isLatestActiveVersion: boolean;
  readonly actor: SecurityGateActor | null | undefined;
  readonly allowHistoricalAccess?: boolean;
}): CitationAccessResult {
  const reasons: string[] = [];

  if (!params.actor || !params.actor.actorId || !isValidRole(params.actor.role)) {
    return {
      allowed: false,
      displayText: '[REDACTED_UNAUTHORIZED]',
      historicalBadge: null,
      reasons: ['ACTOR_UNAUTHORIZED'],
    };
  }
  const perms = getRolePermissions(params.actor.role);
  if (!hasPermission(perms, 'documents.read')) {
    return {
      allowed: false,
      displayText: '[REDACTED_UNAUTHORIZED]',
      historicalBadge: null,
      reasons: ['RBAC_DOCUMENTS_READ_DENIED'],
    };
  }
  if (!params.actor.allowedAirportScope.includes(params.citation.airportCode)) {
    return {
      allowed: false,
      displayText: '[REDACTED_CROSS_AIRPORT]',
      historicalBadge: null,
      reasons: ['CROSS_AIRPORT_ACCESS_DENIED'],
    };
  }
  if (params.lifecycle.fileSecurityStatus !== 'CLEAN') {
    return {
      allowed: false,
      displayText: '[REDACTED_SECURITY_HOLD]',
      historicalBadge: null,
      reasons: [`SECURITY_STATUS_${params.lifecycle.fileSecurityStatus}`],
    };
  }
  if (params.citation.isSpeakerNote && !params.actor.hasRestrictedDocumentClearance) {
    return {
      allowed: false,
      displayText: '[REDACTED_SPEAKER_NOTE]',
      historicalBadge: null,
      reasons: ['SPEAKER_NOTES_ACCESS_RESTRICTED'],
    };
  }
  if (
    params.citation.confidentialityLevel === null ||
    (isConfidentialRestricted(params.citation.confidentialityLevel) &&
      !params.actor.hasRestrictedDocumentClearance)
  ) {
    return {
      allowed: false,
      displayText: '[REDACTED_CONFIDENTIAL_CONTENT]',
      historicalBadge: null,
      reasons: [`CONFIDENTIALITY_DENIED:${params.citation.confidentialityLevel ?? 'UNCLASSIFIED'}`],
    };
  }

  const isHistorical =
    params.lifecycle.validityStatus === 'SUPERSEDED' ||
    params.lifecycle.validityStatus === 'ARCHIVED' ||
    !params.isLatestActiveVersion;

  if (isHistorical && !params.allowHistoricalAccess) {
    reasons.push('HISTORICAL_ACCESS_NOT_REQUESTED');
    return {
      allowed: false,
      displayText: '[HISTORICAL_VERSION_RESTRICTED]',
      historicalBadge: `HISTORIS (${params.lifecycle.validityStatus})`,
      reasons,
    };
  }

  return {
    allowed: true,
    displayText: params.rawText,
    historicalBadge: isHistorical ? `HISTORIS (${params.lifecycle.validityStatus})` : null,
    reasons: [],
  };
}
