/**
 * ARFF CORE — CR-002E Increment 6
 * Hybrid Persistence, Private Storage Security, OCR Handover &
 * Knowledge Indexing Handover Contracts.
 *
 * Non-Production · Isolated Synthetic Only · Zero New Dependencies · USD 0.
 *
 * NOTE: Firestore and Object Storage do NOT provide cross-service atomic transactions.
 * Persistence uses staged commits (CONTENT_STAGED -> COMMITTED -> READ_BACK_VERIFIED)
 * with explicit reconciliation and orphan detection.
 */
import type {
  DocumentApprovalStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  RegulatoryValidityStatus,
} from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import {
  SHA256_HEX_REGEX,
  type ExtractedDocumentMetadata,
  type ExtractionProvenance,
  type ExtractionStatus,
  type OcrRequiredReason,
  type SourceReference,
  type StructuredDocumentContent,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import type { FactualQualityReport } from './factualQualityEvaluator.ts';
import type { SecurityGateActor } from './unifiedSecurityGate.ts';

export const DEFAULT_MAX_EXTRACTED_CONTENT_BYTES = 10 * 1024 * 1024; // 10 MB synthetic cap
export const HYBRID_PERSISTENCE_SCHEMA_VERSION = 'cr-002e-inc6-persist-v1';

export type StagedPersistenceState =
  | 'PENDING'
  | 'CONTENT_STAGED'
  | 'COMMITTED'
  | 'READ_BACK_VERIFIED'
  | 'FAILED_PARTIAL'
  | 'FAILED_CHECKSUM'
  | 'ORPHAN_DETECTED'
  | 'INVALIDATED'
  | 'SUPERSEDED';

export type OcrHandoverSummaryStatus =
  | 'NOT_REQUIRED'
  | 'OCR_REQUIRED'
  | 'NEEDS_REVIEW'
  | 'UNKNOWN'
  | 'DEFERRED';

export type IndexingHandoverSummaryStatus =
  | 'NOT_ELIGIBLE'
  | 'DEFERRED_PENDING_APPROVAL'
  | 'DEFERRED_POLICY_BLOCKED'
  | 'ELIGIBLE_HANDOVER_READY_NOT_INDEXED';

export type OcrCandidateReason =
  | OcrRequiredReason
  | 'IMAGE_PLACEHOLDER'
  | 'UNSUPPORTED_VISUAL_CONTENT'
  | 'MANUAL_VERIFICATION_REQUIRED'
  | 'UNKNOWN';

export type OcrPriorityProposal = 'HIGH' | 'MEDIUM' | 'LOW' | 'NEEDS_REVIEW';

export type OcrProcessingEligibility =
  | 'ELIGIBLE_DEFERRED_NO_ENGINE'
  | 'BLOCKED_SECURITY_CLEARANCE'
  | 'BLOCKED_ACTUAL_DOCUMENT'
  | 'BLOCKED_CONFIDENTIALITY'
  | 'NEEDS_REVIEW';

// ---- PRIVATE CONTENT STORAGE PAYLOAD (NEVER STORED IN ONE FIRESTORE DOC) ----
export interface StoredExtractionContentPayload {
  readonly payloadSchemaVersion: typeof HYBRID_PERSISTENCE_SCHEMA_VERSION;
  readonly extractionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly sourceFileSha256: string;
  readonly contentChecksumSha256: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly structuredContent: StructuredDocumentContent;
  readonly contentBlocksCount: number;
  readonly sourceReferencesCount: number;
  readonly provenance: ExtractionProvenance;
  readonly extractedMetadata: ExtractedDocumentMetadata;
  readonly warnings: readonly string[];
  readonly factualQualityReport: FactualQualityReport;
  readonly serializedAt: string;
}

export interface ServerStorageObjectRef {
  readonly bucketType: 'PRIVATE_OBJECT_STORAGE';
  readonly storagePath: string;
  readonly generation: string;
  readonly contentType: 'application/json';
  readonly sizeBytes: number;
  readonly checksumSha256: string;
  readonly airportCode: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly extractionId: string;
}

// ---- FIRESTORE METADATA RECORD (BOUNDED, NO FULL CONTENT BODY) ----
export interface HybridExtractionMetadataRecord {
  readonly metadataSchemaVersion: typeof HYBRID_PERSISTENCE_SCHEMA_VERSION;
  readonly extractionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly format: SupportedExtractionFormat;
  readonly sourceFileSha256: string;
  readonly extractionSchemaVersion: string;
  readonly extractionStatus: ExtractionStatus;
  readonly parserIdentity: string;
  readonly parserVersion: string;
  readonly extractionTimestamp: string;
  readonly contentChecksumSha256: string;
  readonly contentStorageRef: ServerStorageObjectRef;
  readonly factualQuality: {
    readonly scoreBasis: FactualQualityReport['scoreBasis'];
    readonly accuracyPercentage: null;
    readonly hardcodedQualityScore: null;
    readonly processedSourceUnitCount: number | null;
    readonly extractedBlockCount: number;
    readonly validSourceReferenceCount: number;
    readonly invalidSourceReferenceCount: number;
    readonly unsupportedContentIndicatorCount: number;
    readonly missingContentIndicatorCount: number;
    readonly warningCount: number;
    readonly ocrCandidateCount: number;
    readonly integrityValidationPassed: boolean;
    readonly needsManualReview: boolean;
  };
  readonly ocrHandoverStatus: OcrHandoverSummaryStatus;
  readonly indexingHandoverStatus: IndexingHandoverSummaryStatus;
  readonly persistenceState: StagedPersistenceState;
  readonly isActiveVersion: boolean;
  readonly isHistorical: boolean;
  readonly publishable: false;
  readonly indexed: false;
  readonly retentionPolicyStatus: 'PROVISIONAL_NO_AUTO_DELETE';
  readonly idempotencyKey: string;
  readonly attemptCount: number;
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly auditCorrelationId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly invalidatedAt: string | null;
  readonly invalidationReason: string | null;
}

// ---- OCR HANDOVER RECORD (CR-003 READINESS — NO OCR EXECUTION) ----
export interface OcrHandoverRecord {
  readonly handoverId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly sourceFileSha256: string;
  readonly sourceLocator: SourceReference | null;
  readonly ocrCandidateReason: OcrCandidateReason;
  readonly ocrStatus: OcrHandoverSummaryStatus;
  readonly priorityProposal: OcrPriorityProposal;
  readonly processingEligibility: OcrProcessingEligibility;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly airportCode: string;
  readonly grantsSecurityClearance: false;
  readonly ocrExecuted: false;
  readonly auditCorrelationId: string;
  readonly notes: string;
  readonly createdAt: string;
}

// ---- KNOWLEDGE INDEXING HANDOVER RECORD (NO EMBEDDINGS / NO AI) ----
export interface IndexingHandoverEvaluation {
  readonly handoverId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly sourceFileSha256: string;
  readonly contentChecksumSha256: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly extractionStatus: ExtractionStatus;
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly approvalStatus: DocumentApprovalStatus;
  readonly validityStatus: RegulatoryValidityStatus;
  readonly publicationStatus: KnowledgePublicationStatus;
  readonly containsSpeakerNotes: boolean;
  readonly persistenceState: StagedPersistenceState;
  readonly indexingEligible: boolean;
  readonly indexingStatus: IndexingHandoverSummaryStatus;
  readonly vectorCreated: false;
  readonly embeddingCreated: false;
  readonly aiProviderCalled: false;
  readonly reasons: readonly string[];
  readonly auditCorrelationId: string;
  readonly evaluatedAt: string;
}

// ---- REPOSITORY INTERFACES ----
export interface PersistenceAccessContext {
  readonly actor: SecurityGateActor | null | undefined;
  readonly airportCode: string;
  readonly allowHistoricalAccess?: boolean;
  readonly allowSpeakerNotes?: boolean;
  readonly auditCorrelationId: string;
}

export interface RetrievalResult<T> {
  readonly allowed: boolean;
  readonly data: T | null;
  readonly reasons: readonly string[];
  readonly historicalOnly: boolean;
  readonly integrityVerified: boolean;
}

export interface ExtractionMetadataRepositoryContract {
  saveMetadata(record: HybridExtractionMetadataRecord): Promise<void>;
  findById(extractionId: string): Promise<HybridExtractionMetadataRecord | null>;
  findByIdempotencyKey(key: string): Promise<HybridExtractionMetadataRecord | null>;
  findByDocumentVersion(
    documentId: string,
    versionId: string
  ): Promise<readonly HybridExtractionMetadataRecord[]>;
  listByDocument(documentId: string): Promise<readonly HybridExtractionMetadataRecord[]>;
  listAll(): Promise<readonly HybridExtractionMetadataRecord[]>;
  markVersionSuperseded(
    documentId: string,
    supersededVersionId: string,
    reason: string,
    nowIso: string
  ): Promise<number>;
  markInvalidated(
    extractionId: string,
    reason: string,
    nowIso: string
  ): Promise<boolean>;
}

export interface PrivateContentStorageRepositoryContract {
  putContent(params: {
    readonly airportCode: string;
    readonly documentId: string;
    readonly versionId: string;
    readonly extractionId: string;
    readonly serializedJson: string;
    readonly expectedChecksumSha256: string;
    readonly maxBytes?: number;
  }): Promise<ServerStorageObjectRef>;
  rawReadForVerification(storagePath: string): Promise<{
    readonly serializedJson: string;
    readonly ref: ServerStorageObjectRef;
  } | null>;
  retrieveAuthorizedContent(params: {
    readonly ref: ServerStorageObjectRef;
    readonly metadata: HybridExtractionMetadataRecord;
    readonly access: PersistenceAccessContext;
  }): Promise<RetrievalResult<StoredExtractionContentPayload>>;
  listAllStoredRefs(): Promise<readonly ServerStorageObjectRef[]>;
  quarantineOrphanObject(storagePath: string, reason: string, nowIso: string): Promise<boolean>;
  isObjectQuarantined(storagePath: string): Promise<boolean>;
}

// ---- SAFE SERVER-GENERATED PATH BUILDER & VALIDATOR ----
const SAFE_SEGMENT_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/;

export function buildServerExtractionStoragePath(params: {
  readonly airportCode: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly extractionId: string;
}): string {
  const { airportCode, documentId, versionId, extractionId } = params;
  if (
    !SAFE_SEGMENT_REGEX.test(airportCode) ||
    !SAFE_SEGMENT_REGEX.test(documentId) ||
    !SAFE_SEGMENT_REGEX.test(versionId) ||
    !SAFE_SEGMENT_REGEX.test(extractionId)
  ) {
    throw new Error('INVALID_PATH_SEGMENT');
  }
  return `airports/${airportCode.toUpperCase()}/extractions/${documentId}/${versionId}/${extractionId}.json`;
}

export function validatePrivateStoragePath(storagePath: string, expectedAirportCode?: string): {
  readonly valid: boolean;
  readonly reason: string | null;
} {
  if (!storagePath || typeof storagePath !== 'string') {
    return { valid: false, reason: 'STORAGE_PATH_MISSING' };
  }
  if (
    storagePath.includes('..') ||
    storagePath.includes('\\') ||
    storagePath.includes('//') ||
    storagePath.includes('\0') ||
    storagePath.startsWith('/') ||
    storagePath.includes('://') ||
    storagePath.includes('?') ||
    storagePath.includes('#') ||
    /token=|alt=media|public|signed/i.test(storagePath)
  ) {
    return { valid: false, reason: 'STORAGE_PATH_UNSAFE_OR_PUBLIC' };
  }
  const match = /^airports\/([A-Z0-9_-]{2,16})\/extractions\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\.json$/.exec(
    storagePath
  );
  if (!match) {
    return { valid: false, reason: 'STORAGE_PATH_ARBITRARY_FORMAT_DENIED' };
  }
  if (expectedAirportCode && match[1] !== expectedAirportCode.toUpperCase()) {
    return { valid: false, reason: 'STORAGE_PATH_AIRPORT_MISMATCH' };
  }
  return { valid: true, reason: null };
}

export function isValidSha256Hex(value: unknown): value is string {
  return typeof value === 'string' && SHA256_HEX_REGEX.test(value);
}
