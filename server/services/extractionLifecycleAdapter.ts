/**
 * ARFF CORE — CR-002E Increment 5
 * Isolated In-Memory Synthetic Extraction Lifecycle Adapter (CR-002C 5-Dimension Model).
 *
 * Strictly preserves separation of:
 * - fileSecurityStatus
 * - processingStatus
 * - approvalStatus
 * - validityStatus
 * - publicationStatus
 *
 * Never connected to live Firestore, live Storage, or active upload workflow.
 */
import {
  ALLOWED_PROCESSING_TRANSITIONS,
  canTransitionSecurity,
  type FileSecurityStatus,
  type FiveDimensionStatus,
} from '../../shared/documentLifecycle.ts';
import {
  mapExtractionStatusToCanonicalProcessing,
  type ExtractionStatus,
} from '../../shared/extractionContract.ts';

export interface LifecycleAuditEvent {
  readonly eventId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly action: string;
  readonly outcome: 'ALLOW' | 'DENY';
  readonly reason: string;
  readonly timestamp: string;
}

export interface SyntheticDocumentRecord {
  readonly documentId: string;
  activeVersionId: string;
  readonly airportCode: string;
  status: FiveDimensionStatus;
  readonly extractions: Map<
    string,
    {
      readonly extractionId: string;
      readonly versionId: string;
      readonly sha256: string;
      readonly extractionStatus: ExtractionStatus;
      activeForCitation: boolean;
      timedOutOrCancelled: boolean;
      publishable: false;
    }
  >;
}

export interface LifecycleOperationResult {
  readonly ok: boolean;
  readonly code: string;
  readonly statusSnapshot: FiveDimensionStatus;
}

export class SyntheticExtractionLifecycleAdapter {
  private readonly docs = new Map<string, SyntheticDocumentRecord>();
  private readonly auditLog: LifecycleAuditEvent[] = [];
  private readonly activeTimedOutExecutions = new Set<string>();
  private auditWriteAvailable = true;

  public setAuditWriteAvailable(available: boolean): void {
    this.auditWriteAvailable = available;
  }

  public getAuditLog(): readonly LifecycleAuditEvent[] {
    return this.auditLog;
  }

  public getDocument(documentId: string): SyntheticDocumentRecord | undefined {
    return this.docs.get(documentId);
  }

  private writeAudit(
    documentId: string,
    versionId: string,
    action: string,
    outcome: 'ALLOW' | 'DENY',
    reason: string
  ): boolean {
    if (!this.auditWriteAvailable) return false;
    this.auditLog.push({
      eventId: `aud-${this.auditLog.length + 1}`,
      documentId,
      versionId,
      action,
      outcome,
      reason,
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  public registerDocument(params: {
    documentId: string;
    versionId: string;
    airportCode: string;
    initialStatus?: Partial<FiveDimensionStatus>;
  }): SyntheticDocumentRecord {
    const status: FiveDimensionStatus = {
      fileSecurityStatus: params.initialStatus?.fileSecurityStatus ?? 'QUARANTINED',
      processingStatus: params.initialStatus?.processingStatus ?? 'NOT_STARTED',
      approvalStatus: params.initialStatus?.approvalStatus ?? 'DRAFT',
      validityStatus: params.initialStatus?.validityStatus ?? 'NOT_VERIFIED',
      publicationStatus: params.initialStatus?.publicationStatus ?? 'NOT_PUBLISHED',
    };
    const rec: SyntheticDocumentRecord = {
      documentId: params.documentId,
      activeVersionId: params.versionId,
      airportCode: params.airportCode,
      status,
      extractions: new Map(),
    };
    this.docs.set(params.documentId, rec);
    return rec;
  }

  public transitionSecurity(documentId: string, target: FileSecurityStatus): LifecycleOperationResult {
    const doc = this.docs.get(documentId);
    if (!doc) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }
    if (!canTransitionSecurity(doc.status.fileSecurityStatus, target)) {
      this.writeAudit(documentId, doc.activeVersionId, 'SECURITY_TRANSITION', 'DENY', `INVALID_${target}`);
      return { ok: false, code: 'INVALID_SECURITY_TRANSITION', statusSnapshot: { ...doc.status } };
    }
    if (!this.writeAudit(documentId, doc.activeVersionId, 'SECURITY_TRANSITION', 'ALLOW', target)) {
      // Fail-closed: do NOT mutate state when audit write fails
      return { ok: false, code: 'AUDIT_WRITE_FAILED_FAIL_CLOSED', statusSnapshot: { ...doc.status } };
    }
    doc.status = { ...doc.status, fileSecurityStatus: target };
    return { ok: true, code: 'SECURITY_UPDATED', statusSnapshot: { ...doc.status } };
  }

  public markExecutionTimedOut(executionId: string): void {
    this.activeTimedOutExecutions.add(executionId);
  }

  /**
   * Records an extraction completion or failure.
   * NEVER auto-changes approvalStatus, validityStatus, or publicationStatus!
   */
  public recordExtractionOutcome(params: {
    documentId: string;
    versionId: string;
    extractionId: string;
    sha256: string;
    extractionStatus: ExtractionStatus;
    executionId?: string;
  }): LifecycleOperationResult {
    const doc = this.docs.get(params.documentId);
    if (!doc) throw new Error('DOCUMENT_NOT_FOUND');

    // Late output after timeout/cancellation MUST be rejected
    if (params.executionId && this.activeTimedOutExecutions.has(params.executionId)) {
      this.writeAudit(params.documentId, params.versionId, 'EXTRACTION_OUTCOME', 'DENY', 'LATE_RESULT_REJECTED');
      return { ok: false, code: 'LATE_RESULT_REJECTED', statusSnapshot: { ...doc.status } };
    }

    // Duplicate extraction MUST be rejected (prevents duplicate publication)
    if (doc.extractions.has(params.extractionId)) {
      this.writeAudit(params.documentId, params.versionId, 'EXTRACTION_OUTCOME', 'DENY', 'DUPLICATE_EXTRACTION');
      return { ok: false, code: 'DUPLICATE_EXTRACTION_REJECTED', statusSnapshot: { ...doc.status } };
    }

    // Audit failure MUST fail closed without mutating lifecycle state
    if (
      !this.writeAudit(
        params.documentId,
        params.versionId,
        'EXTRACTION_OUTCOME',
        'ALLOW',
        params.extractionStatus
      )
    ) {
      return { ok: false, code: 'AUDIT_WRITE_FAILED_FAIL_CLOSED', statusSnapshot: { ...doc.status } };
    }

    const nextProcessing = mapExtractionStatusToCanonicalProcessing(params.extractionStatus);
    const allowedNext = ALLOWED_PROCESSING_TRANSITIONS[doc.status.processingStatus] ?? [];
    // Update processing dimension ONLY (never approval/validity/publication)
    const updatedProcessing =
      allowedNext.includes(nextProcessing) ||
      nextProcessing === 'PROCESSING_FAILED' ||
      doc.status.processingStatus === 'NOT_STARTED'
        ? nextProcessing
        : doc.status.processingStatus;

    doc.status = {
      ...doc.status,
      processingStatus: updatedProcessing,
    };

    const isActiveMatch =
      params.versionId === doc.activeVersionId &&
      doc.status.fileSecurityStatus === 'CLEAN' &&
      (params.extractionStatus === 'EXTRACTED' || params.extractionStatus === 'PARTIAL');

    doc.extractions.set(params.extractionId, {
      extractionId: params.extractionId,
      versionId: params.versionId,
      sha256: params.sha256,
      extractionStatus: params.extractionStatus,
      activeForCitation: isActiveMatch,
      timedOutOrCancelled: false,
      publishable: false,
    });

    return { ok: true, code: 'EXTRACTION_RECORDED', statusSnapshot: { ...doc.status } };
  }

  /**
   * Replaces active document version:
   * - Resets security to QUARANTINED (clears prior version's CLEAN clearance!)
   * - Resets processing to NOT_STARTED
   * - Resets approval to DRAFT
   * - Invalidates prior version extractions for active citation eligibility
   */
  public replaceVersion(documentId: string, newVersionId: string): LifecycleOperationResult {
    const doc = this.docs.get(documentId);
    if (!doc) throw new Error('DOCUMENT_NOT_FOUND');

    if (!this.writeAudit(documentId, newVersionId, 'VERSION_REPLACE', 'ALLOW', `FROM_${doc.activeVersionId}`)) {
      return { ok: false, code: 'AUDIT_WRITE_FAILED_FAIL_CLOSED', statusSnapshot: { ...doc.status } };
    }

    for (const ext of doc.extractions.values()) {
      ext.activeForCitation = false;
    }
    doc.activeVersionId = newVersionId;
    doc.status = {
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
    };

    return { ok: true, code: 'VERSION_REPLACED_CLEARANCE_RESET', statusSnapshot: { ...doc.status } };
  }
}
