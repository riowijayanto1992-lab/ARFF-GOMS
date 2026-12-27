/**
 * ARFF CORE — CR-002E Increment 6
 * Staged Hybrid Persistence Orchestrator & Reconciliation/Recovery Engine.
 *
 * IMPORTANT: Firestore and Object Storage do NOT share a distributed atomic transaction.
 * This orchestrator uses explicit staged writes:
 *   1. Pre-flight security, policy, version, integrity, & idempotency checks
 *   2. Stage content JSON -> Private Object Storage (CONTENT_STAGED)
 *   3. Read-back content integrity verification (SHA-256)
 *   4. Commit bounded metadata -> Firestore Metadata Repository (COMMITTED)
 *   5. Final read-back verification across metadata + object (READ_BACK_VERIFIED)
 *
 * Partial failures never produce publishable records and are reconciled via
 * orphan object detection (quarantined, NEVER permanently auto-deleted).
 *
 * Non-Production · Isolated Synthetic Only · Zero New Dependencies · USD 0.
 */
import crypto from 'node:crypto';
import type { FileSecurityStatus } from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import {
  EXTRACTION_SCHEMA_VERSION,
  validateStructuredContent,
  type ExtractionResult,
} from '../../shared/extractionContract.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import { evaluateFactualExtractionQuality, type FactualQualityReport } from './factualQualityEvaluator.ts';
import {
  DEFAULT_MAX_EXTRACTED_CONTENT_BYTES,
  HYBRID_PERSISTENCE_SCHEMA_VERSION,
  isValidSha256Hex,
  type HybridExtractionMetadataRecord,
  type IndexingHandoverSummaryStatus,
  type OcrHandoverSummaryStatus,
  type PrivateContentStorageRepositoryContract,
  type ExtractionMetadataRepositoryContract,
  type ServerStorageObjectRef,
  type StagedPersistenceState,
  type StoredExtractionContentPayload,
} from './extractionPersistenceContracts.ts';

function sha256Utf8(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export interface PersistExtractionRequest {
  readonly result: ExtractionResult;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly fileSecurityStatus: FileSecurityStatus;
  readonly isActualDocument: boolean;
  readonly allowSyntheticInIsolatedTest?: boolean;
  readonly allowSyntheticPptxInIsolatedTest?: boolean;
  readonly ocrHandoverStatus?: OcrHandoverSummaryStatus;
  readonly ocrCandidateCount?: number;
  readonly indexingHandoverStatus?: IndexingHandoverSummaryStatus;
  readonly maxContentBytes?: number;
  readonly maxRetryAttempts?: number;
  readonly nowIso?: string;
}

export interface PersistExtractionOutcome {
  readonly ok: boolean;
  readonly state: StagedPersistenceState;
  readonly duplicateSkipped: boolean;
  readonly distributedAtomicTransactionClaimed: false;
  readonly publishable: false;
  readonly metadata: HybridExtractionMetadataRecord | null;
  readonly storageRef: ServerStorageObjectRef | null;
  readonly qualityReport: FactualQualityReport | null;
  readonly attemptCount: number;
  readonly reasons: readonly string[];
  readonly orphanDetectedPaths: readonly string[];
}

export interface ReconciliationReport {
  readonly checkedMetadataCount: number;
  readonly checkedObjectCount: number;
  readonly orphanObjectPaths: readonly string[];
  readonly quarantinedOrphanPaths: readonly string[];
  readonly danglingMetadataIds: readonly string[];
  readonly reconciledAt: string;
}

export interface OrchestratorAuditEntry {
  readonly correlationId: string;
  readonly action: string;
  readonly extractionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly outcome: 'ALLOW' | 'DENY' | 'RETRY' | 'RECONCILE';
  readonly reason: string;
  readonly timestamp: string;
}

export class ExtractionPersistenceOrchestrator {
  private readonly metadataRepo: ExtractionMetadataRepositoryContract;
  private readonly storageRepo: PrivateContentStorageRepositoryContract;
  private readonly auditTrail: OrchestratorAuditEntry[] = [];
  private readonly stagedOrphanPaths = new Set<string>();

  constructor(
    metadataRepo: ExtractionMetadataRepositoryContract,
    storageRepo: PrivateContentStorageRepositoryContract
  ) {
    this.metadataRepo = metadataRepo;
    this.storageRepo = storageRepo;
  }

  public getAuditTrail(): readonly OrchestratorAuditEntry[] {
    return this.auditTrail;
  }

  private recordAudit(entry: OrchestratorAuditEntry): void {
    this.auditTrail.push(entry);
  }

  public computeIdempotencyKey(result: ExtractionResult): string {
    const raw = [
      result.identity.documentId,
      result.identity.versionId,
      result.identity.sourceFileSha256,
      result.provenance.extractorIdentity,
      result.provenance.extractorVersion,
      result.provenance.extractionSchemaVersion,
    ].join('|');
    return sha256Utf8(raw);
  }

  public serializeContentPayload(params: {
    readonly result: ExtractionResult;
    readonly confidentialityLevel: ConfidentialityLevel | null;
    readonly qualityReport: FactualQualityReport;
    readonly nowIso: string;
  }): { readonly serializedJson: string; readonly checksumSha256: string } {
    const { result, confidentialityLevel, qualityReport, nowIso } = params;
    const basePayload: Omit<StoredExtractionContentPayload, 'contentChecksumSha256'> = {
      payloadSchemaVersion: HYBRID_PERSISTENCE_SCHEMA_VERSION,
      extractionId: result.identity.extractionId,
      documentId: result.identity.documentId,
      versionId: result.identity.versionId,
      airportCode: result.identity.airportCode.toUpperCase(),
      sourceFileSha256: result.identity.sourceFileSha256,
      confidentialityLevel,
      structuredContent: result.content,
      contentBlocksCount: result.content.contentBlocks.length,
      sourceReferencesCount: result.content.sourceReferences.length,
      provenance: result.provenance,
      extractedMetadata: result.content.documentMetadata,
      warnings: result.quality.extractionWarnings,
      factualQualityReport: qualityReport,
      serializedAt: nowIso,
    };

    // Deterministic checksum over full serialized JSON including embedded digest field
    const draftJson = JSON.stringify({ ...basePayload, contentChecksumSha256: '0'.repeat(64) });
    const innerDigest = sha256Utf8(draftJson);
    const fullPayload: StoredExtractionContentPayload = {
      ...basePayload,
      contentChecksumSha256: innerDigest,
    };
    const serializedJson = JSON.stringify(fullPayload);
    const checksumSha256 = sha256Utf8(serializedJson);
    return { serializedJson, checksumSha256 };
  }

  public async persistExtractionResult(
    req: PersistExtractionRequest
  ): Promise<PersistExtractionOutcome> {
    const nowIso = req.nowIso ?? new Date().toISOString();
    const { result } = req;
    const { identity, provenance } = result;
    const reasons: string[] = [];
    const maxBytes = req.maxContentBytes ?? DEFAULT_MAX_EXTRACTED_CONTENT_BYTES;
    const maxRetries = Math.max(1, Math.min(req.maxRetryAttempts ?? 2, 3));

    // 1. Governance & safety blocks (actual documents & PPTX upload remain disabled)
    if (req.isActualDocument) {
      reasons.push('ACTUAL_DOCUMENT_PROCESSING_AND_PERSISTENCE_BLOCKED');
    } else if (req.allowSyntheticInIsolatedTest !== true) {
      reasons.push('SYNTHETIC_ISOLATION_FLAG_REQUIRED');
    }
    if (identity.sourceFileFormat === 'pptx') {
      const pptxCap = getFormatCapability('.pptx');
      if (
        (!pptxCap?.uploadEnabled || !pptxCap?.processingSupported) &&
        !(req.allowSyntheticPptxInIsolatedTest === true && !req.isActualDocument)
      ) {
        reasons.push('PPTX_UPLOAD_AND_PROCESSING_DISABLED');
      }
    }
    if (req.fileSecurityStatus !== 'CLEAN') {
      reasons.push(`SECURITY_NOT_CLEAN:${req.fileSecurityStatus}`);
    }
    if (!identity.documentId || !identity.versionId || !identity.extractionId || !identity.airportCode) {
      reasons.push('IDENTITY_FIELDS_MISSING');
    }
    if (!isValidSha256Hex(identity.sourceFileSha256)) {
      reasons.push('SOURCE_FILE_SHA256_INVALID');
    }
    if (provenance.extractionSchemaVersion !== EXTRACTION_SCHEMA_VERSION) {
      reasons.push('EXTRACTION_SCHEMA_VERSION_MISMATCH');
    }
    const contentCheck = validateStructuredContent(result.content, {
      documentId: identity.documentId,
      versionId: identity.versionId,
      sourceFileSha256: identity.sourceFileSha256,
    });
    if (!contentCheck.valid) {
      reasons.push(`CONTENT_INTEGRITY_${contentCheck.reason ?? 'INVALID'}`);
    }

    if (reasons.length > 0) {
      this.recordAudit({
        correlationId: provenance.auditCorrelationId,
        action: 'PERSIST_PREFLIGHT',
        extractionId: identity.extractionId,
        documentId: identity.documentId,
        versionId: identity.versionId,
        outcome: 'DENY',
        reason: reasons.join(','),
        timestamp: nowIso,
      });
      return {
        ok: false,
        state: 'PENDING',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: null,
        storageRef: null,
        qualityReport: null,
        attemptCount: 0,
        reasons,
        orphanDetectedPaths: [],
      };
    }

    // 2. Idempotency & duplicate prevention (per document/version/sha/extractor/schema)
    const idempotencyKey = this.computeIdempotencyKey(result);
    const existingByKey = await this.metadataRepo.findByIdempotencyKey(idempotencyKey);
    if (existingByKey) {
      this.recordAudit({
        correlationId: provenance.auditCorrelationId,
        action: 'PERSIST_IDEMPOTENT_HIT',
        extractionId: existingByKey.extractionId,
        documentId: identity.documentId,
        versionId: identity.versionId,
        outcome: 'ALLOW',
        reason: 'DUPLICATE_PREVENTED_EXISTING_COMMIT',
        timestamp: nowIso,
      });
      return {
        ok: true,
        state: existingByKey.persistenceState,
        duplicateSkipped: true,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: existingByKey,
        storageRef: existingByKey.contentStorageRef,
        qualityReport: null,
        attemptCount: 0,
        reasons: [],
        orphanDetectedPaths: [],
      };
    }

    const existingById = await this.metadataRepo.findById(identity.extractionId);
    if (existingById) {
      reasons.push('DUPLICATE_EXTRACTION_ID_CONFLICT');
      return {
        ok: false,
        state: 'FAILED_PARTIAL',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: existingById,
        storageRef: existingById.contentStorageRef,
        qualityReport: null,
        attemptCount: 0,
        reasons,
        orphanDetectedPaths: [],
      };
    }

    // 3. Factual quality evaluation (ISS-EXT-002 — zero hardcoded scores)
    const qualityReport = evaluateFactualExtractionQuality(result, {
      ocrCandidateCount: req.ocrCandidateCount,
      nowIso,
    });

    // 4. Serialize payload & enforce size cap
    const { serializedJson, checksumSha256 } = this.serializeContentPayload({
      result,
      confidentialityLevel: req.confidentialityLevel,
      qualityReport,
      nowIso,
    });
    if (Buffer.byteLength(serializedJson, 'utf8') > maxBytes) {
      return {
        ok: false,
        state: 'PENDING',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: null,
        storageRef: null,
        qualityReport,
        attemptCount: 0,
        reasons: ['CONTENT_OVERSIZED_REJECTED'],
        orphanDetectedPaths: [],
      };
    }

    // 5. Stage 1 write: Private Object Storage (with controlled retry)
    let storageRef: ServerStorageObjectRef | null = null;
    let attemptCount = 0;
    let lastStorageError: string | null = null;

    while (attemptCount < maxRetries && !storageRef) {
      attemptCount += 1;
      try {
        storageRef = await this.storageRepo.putContent({
          airportCode: identity.airportCode,
          documentId: identity.documentId,
          versionId: identity.versionId,
          extractionId: identity.extractionId,
          serializedJson,
          expectedChecksumSha256: checksumSha256,
          maxBytes,
        });
      } catch (err) {
        lastStorageError = err instanceof Error ? err.message : 'STORAGE_WRITE_ERROR';
        if (attemptCount < maxRetries) {
          this.recordAudit({
            correlationId: provenance.auditCorrelationId,
            action: 'STORAGE_WRITE_RETRY',
            extractionId: identity.extractionId,
            documentId: identity.documentId,
            versionId: identity.versionId,
            outcome: 'RETRY',
            reason: `ATTEMPT_${attemptCount}_${lastStorageError}`,
            timestamp: nowIso,
          });
        }
      }
    }

    if (!storageRef) {
      return {
        ok: false,
        state: 'PENDING',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: null,
        storageRef: null,
        qualityReport,
        attemptCount,
        reasons: [`STORAGE_STAGE_FAILED:${lastStorageError ?? 'UNKNOWN'}`],
        orphanDetectedPaths: [],
      };
    }

    // 6. Stage 2 read-back verification of staged object BEFORE metadata commit
    const rawRead = await this.storageRepo.rawReadForVerification(storageRef.storagePath);
    if (!rawRead || sha256Utf8(rawRead.serializedJson) !== checksumSha256) {
      this.stagedOrphanPaths.add(storageRef.storagePath);
      await this.storageRepo.quarantineOrphanObject(
        storageRef.storagePath,
        'STAGED_READ_BACK_CHECKSUM_MISMATCH',
        nowIso
      );
      return {
        ok: false,
        state: 'FAILED_CHECKSUM',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: null,
        storageRef,
        qualityReport,
        attemptCount,
        reasons: ['STAGED_READ_BACK_CHECKSUM_MISMATCH'],
        orphanDetectedPaths: [storageRef.storagePath],
      };
    }

    // 7. Build bounded Firestore metadata record (NEVER embeds full content body)
    const metadata: HybridExtractionMetadataRecord = {
      metadataSchemaVersion: HYBRID_PERSISTENCE_SCHEMA_VERSION,
      extractionId: identity.extractionId,
      documentId: identity.documentId,
      versionId: identity.versionId,
      airportCode: identity.airportCode.toUpperCase(),
      confidentialityLevel: req.confidentialityLevel,
      format: identity.sourceFileFormat,
      sourceFileSha256: identity.sourceFileSha256,
      extractionSchemaVersion: provenance.extractionSchemaVersion,
      extractionStatus: provenance.extractionStatus,
      parserIdentity: provenance.extractorIdentity,
      parserVersion: provenance.extractorVersion,
      extractionTimestamp: provenance.extractionCompletedAt,
      contentChecksumSha256: checksumSha256,
      contentStorageRef: storageRef,
      factualQuality: {
        scoreBasis: qualityReport.scoreBasis,
        accuracyPercentage: null,
        hardcodedQualityScore: null,
        processedSourceUnitCount: qualityReport.processedSourceUnitCount,
        extractedBlockCount: qualityReport.extractedBlockCount,
        validSourceReferenceCount: qualityReport.validSourceReferenceCount,
        invalidSourceReferenceCount: qualityReport.invalidSourceReferenceCount,
        unsupportedContentIndicatorCount: qualityReport.unsupportedContentIndicatorCount,
        missingContentIndicatorCount: qualityReport.missingContentIndicatorCount,
        warningCount: qualityReport.warningCount,
        ocrCandidateCount: qualityReport.ocrCandidateCount,
        integrityValidationPassed: qualityReport.integrityValidationPassed,
        needsManualReview: qualityReport.needsManualReview,
      },
      ocrHandoverStatus: req.ocrHandoverStatus ?? (result.quality.ocrRequired ? 'OCR_REQUIRED' : 'NOT_REQUIRED'),
      indexingHandoverStatus: req.indexingHandoverStatus ?? 'NOT_ELIGIBLE',
      persistenceState: 'COMMITTED',
      isActiveVersion: true,
      isHistorical: false,
      publishable: false,
      indexed: false,
      retentionPolicyStatus: 'PROVISIONAL_NO_AUTO_DELETE',
      idempotencyKey,
      attemptCount,
      fileSecurityStatus: req.fileSecurityStatus,
      auditCorrelationId: provenance.auditCorrelationId,
      createdAt: nowIso,
      updatedAt: nowIso,
      invalidatedAt: null,
      invalidationReason: null,
    };

    // 8. Stage 3 write: commit metadata (controlled retry; tracks orphan on failure)
    let metadataCommitted = false;
    let metaAttempts = 0;
    let lastMetaError: string | null = null;
    while (metaAttempts < maxRetries && !metadataCommitted) {
      metaAttempts += 1;
      try {
        await this.metadataRepo.saveMetadata(metadata);
        metadataCommitted = true;
      } catch (err) {
        lastMetaError = err instanceof Error ? err.message : 'METADATA_WRITE_ERROR';
      }
    }

    if (!metadataCommitted) {
      this.stagedOrphanPaths.add(storageRef.storagePath);
      this.recordAudit({
        correlationId: provenance.auditCorrelationId,
        action: 'METADATA_COMMIT_FAILED_ORPHAN_RECORDED',
        extractionId: identity.extractionId,
        documentId: identity.documentId,
        versionId: identity.versionId,
        outcome: 'DENY',
        reason: lastMetaError ?? 'UNKNOWN',
        timestamp: nowIso,
      });
      return {
        ok: false,
        state: 'FAILED_PARTIAL',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: null,
        storageRef,
        qualityReport,
        attemptCount: attemptCount + metaAttempts,
        reasons: [`METADATA_COMMIT_FAILED:${lastMetaError ?? 'UNKNOWN'}`],
        orphanDetectedPaths: [storageRef.storagePath],
      };
    }

    // 9. Stage 4 final read-back verification across metadata + object storage
    const readMeta = await this.metadataRepo.findById(identity.extractionId);
    const readObj = await this.storageRepo.rawReadForVerification(storageRef.storagePath);
    if (
      !readMeta ||
      !readObj ||
      readMeta.contentChecksumSha256 !== checksumSha256 ||
      sha256Utf8(readObj.serializedJson) !== checksumSha256
    ) {
      await this.metadataRepo.markInvalidated(
        identity.extractionId,
        'FINAL_READ_BACK_VERIFICATION_FAILED',
        nowIso
      );
      return {
        ok: false,
        state: 'FAILED_CHECKSUM',
        duplicateSkipped: false,
        distributedAtomicTransactionClaimed: false,
        publishable: false,
        metadata: readMeta,
        storageRef,
        qualityReport,
        attemptCount: attemptCount + metaAttempts,
        reasons: ['FINAL_READ_BACK_VERIFICATION_FAILED'],
        orphanDetectedPaths: [storageRef.storagePath],
      };
    }

    // 10. Mark older versions of same document as SUPERSEDED (never overwrite prior extraction records!)
    const allForDoc = await this.metadataRepo.listByDocument(identity.documentId);
    for (const oldRec of allForDoc) {
      if (oldRec.versionId !== identity.versionId && oldRec.isActiveVersion) {
        await this.metadataRepo.markVersionSuperseded(
          identity.documentId,
          oldRec.versionId,
          `SUPERSEDED_BY_${identity.versionId}`,
          nowIso
        );
      }
    }

    const verifiedMeta: HybridExtractionMetadataRecord = {
      ...readMeta,
      persistenceState: 'READ_BACK_VERIFIED',
      updatedAt: nowIso,
    };
    await this.metadataRepo.saveMetadata(verifiedMeta);

    this.recordAudit({
      correlationId: provenance.auditCorrelationId,
      action: 'PERSIST_READ_BACK_VERIFIED',
      extractionId: identity.extractionId,
      documentId: identity.documentId,
      versionId: identity.versionId,
      outcome: 'ALLOW',
      reason: 'STAGED_PERSISTENCE_COMPLETE',
      timestamp: nowIso,
    });

    return {
      ok: true,
      state: 'READ_BACK_VERIFIED',
      duplicateSkipped: false,
      distributedAtomicTransactionClaimed: false,
      publishable: false,
      metadata: verifiedMeta,
      storageRef,
      qualityReport,
      attemptCount: attemptCount + metaAttempts,
      reasons: [],
      orphanDetectedPaths: [],
    };
  }

  /**
   * Reconciles metadata repository vs private object storage:
   * - Detects orphan objects without committed metadata
   * - Quarantines orphans (provisional policy: NO automatic permanent deletion)
   * - Detects dangling metadata pointing to missing objects
   */
  public async reconcileOrphans(nowIso = new Date().toISOString()): Promise<ReconciliationReport> {
    const allMeta = await this.metadataRepo.listAll();
    const allRefs = await this.storageRepo.listAllStoredRefs();

    const referencedPaths = new Set(allMeta.map((m) => m.contentStorageRef.storagePath));
    const storedPaths = new Set(allRefs.map((r) => r.storagePath));

    const orphanObjectPaths: string[] = [];
    const quarantinedOrphanPaths: string[] = [];
    for (const ref of allRefs) {
      if (!referencedPaths.has(ref.storagePath)) {
        orphanObjectPaths.push(ref.storagePath);
        const q = await this.storageRepo.quarantineOrphanObject(
          ref.storagePath,
          'ORPHAN_NO_METADATA_REFERENCE',
          nowIso
        );
        if (q) quarantinedOrphanPaths.push(ref.storagePath);
      }
    }

    const danglingMetadataIds: string[] = [];
    for (const meta of allMeta) {
      if (!storedPaths.has(meta.contentStorageRef.storagePath)) {
        danglingMetadataIds.push(meta.extractionId);
      }
    }

    this.recordAudit({
      correlationId: `reconcile-${nowIso}`,
      action: 'RECONCILE_ORPHANS',
      extractionId: 'N/A',
      documentId: 'N/A',
      versionId: 'N/A',
      outcome: 'RECONCILE',
      reason: `ORPHANS=${orphanObjectPaths.length},DANGLING=${danglingMetadataIds.length}`,
      timestamp: nowIso,
    });

    return {
      checkedMetadataCount: allMeta.length,
      checkedObjectCount: allRefs.length,
      orphanObjectPaths,
      quarantinedOrphanPaths,
      danglingMetadataIds,
      reconciledAt: nowIso,
    };
  }
}
