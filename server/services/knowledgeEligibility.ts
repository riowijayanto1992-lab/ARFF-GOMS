import crypto from 'node:crypto';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';
import type {
  DocumentApprovalStatus,
  DocumentProcessingStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  MalwareScanRecord,
  RegulatoryValidityStatus,
} from '../../shared/documentLifecycle.ts';
import { validateMalwareScanRecordForVersion } from '../../shared/documentLifecycle.ts';
import { isConfidentialRestricted, type ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';

export interface KnowledgeEligibilityInput {
  principal: AuthenticatedPrincipal;
  airportCode: string;
  documentId: string;
  versionId: string;
  storedChecksum: string;
  contentForChecksum?: string | null;
  fileSecurityStatus: FileSecurityStatus;
  scanRecord?: MalwareScanRecord | null;
  processingStatus: DocumentProcessingStatus;
  extractionQualityScore?: number;
  approvalStatus: DocumentApprovalStatus;
  validityStatus: RegulatoryValidityStatus;
  publicationStatus: KnowledgePublicationStatus;
  isRestricted: boolean;
  confidentialityLevel?: ConfidentialityLevel | null;
  includeHistorical?: boolean;
  requirePublished?: boolean;
  allowLegacyCleanWithoutScanRecord?: boolean;
}

export interface KnowledgeEligibilityResult {
  eligible: boolean;
  reasons: string[];
  isHistorical: boolean;
  validityStatus: RegulatoryValidityStatus;
}

export function sha256Hex(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Centralized fail-closed Knowledge Source Eligibility Gate (CR-002C Section 11).
 * Used across search, citation retrieval, assistant query, publication, comparison, and dashboard stats.
 */
export function evaluateKnowledgeSourceEligibility(
  input: KnowledgeEligibilityInput
): KnowledgeEligibilityResult {
  const reasons: string[] = [];
  const isHistorical = ['SUPERSEDED', 'REVOKED', 'EXPIRED', 'ARCHIVED'].includes(
    input.validityStatus
  );

  // 1. Airport scope isolation
  if (!input.principal.airportScope.includes(input.airportCode)) {
    reasons.push('AIRPORT_SCOPE_DENIED');
  }

  // 2. Confidentiality / Restricted access check
  const effectiveRestricted =
    Boolean(input.isRestricted) || isConfidentialRestricted(input.confidentialityLevel);
  if (effectiveRestricted && !input.principal.permissions.includes('documents.update')) {
    reasons.push('DOCUMENT_RESTRICTED');
  }

  // 3. File security status must be strictly CLEAN
  if (input.fileSecurityStatus !== 'CLEAN') {
    reasons.push(`FILE_SECURITY_${input.fileSecurityStatus}`);
  } else if (input.scanRecord) {
    const scanCheck = validateMalwareScanRecordForVersion(
      input.scanRecord,
      input.documentId,
      input.versionId,
      input.storedChecksum
    );
    if (!scanCheck.valid) {
      reasons.push(scanCheck.reason ?? 'SCAN_RECORD_INVALID');
    }
  } else if (!input.allowLegacyCleanWithoutScanRecord) {
    reasons.push('SCAN_RECORD_MISSING');
  }

  // 4. Version identity & checksum integrity
  if (!input.documentId || !input.versionId || !input.storedChecksum) {
    reasons.push('VERSION_OR_CHECKSUM_MISSING');
  } else if (typeof input.contentForChecksum === 'string') {
    const actualChecksum = sha256Hex(input.contentForChecksum);
    if (actualChecksum !== input.storedChecksum) {
      reasons.push('CHECKSUM_MISMATCH');
    }
  }

  // 5. Document processing completion & extraction quality
  if (input.processingStatus !== 'PROCESSED') {
    reasons.push(`PROCESSING_${input.processingStatus}`);
  }
  if (typeof input.extractionQualityScore === 'number' && input.extractionQualityScore < 0.5) {
    reasons.push('EXTRACTION_QUALITY_LOW');
  }

  // 6. Document validation & approval
  if (input.approvalStatus !== 'APPROVED') {
    reasons.push(`APPROVAL_${input.approvalStatus}`);
  }

  // 7. Knowledge publication status
  if (input.requirePublished !== false) {
    const allowedHistoricalPub =
      isHistorical &&
      Boolean(input.includeHistorical) &&
      (input.publicationStatus === 'PUBLISHED' || input.publicationStatus === 'WITHDRAWN');
    if (input.publicationStatus !== 'PUBLISHED' && !allowedHistoricalPub) {
      reasons.push(`PUBLICATION_${input.publicationStatus}`);
    }
  }

  // 8. Historical context check
  if (isHistorical && !input.includeHistorical) {
    reasons.push(`HISTORICAL_EXCLUDED_${input.validityStatus}`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    isHistorical,
    validityStatus: input.validityStatus,
  };
}
