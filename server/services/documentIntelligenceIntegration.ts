/**
 * ARFF CORE — CR-002F Phase 2
 * Isolated Synthetic Document Intelligence Integration Adapters.
 *
 * Integrates the frozen CR-002E Document Extraction Engine (V1.0) with:
 * 1. Document Management (`DocumentManagementIntelligenceAdapter`)
 * 2. Regulatory Library (`RegulatoryLibraryIntelligenceAdapter`)
 * 3. SOP & Technical Knowledge (`SopKnowledgeIntelligenceAdapter`)
 *
 * Strictly NON-PRODUCTION SYNTHETIC ONLY:
 * - Zero live Firestore / Storage mutations.
 * - Real corporate malware scanner: PENDING_IT_SOC_CONFIRMATION.
 * - Production OS Sandbox: PENDING_IT_SOC_CONFIRMATION.
 * - Actual document processing: BLOCKED.
 * - PPTX upload: DISABLED (shared/storagePolicy.ts unchanged).
 * - OCR, active indexing, AI provider (`UnconfiguredAiProvider`), CR-AEP-001: DEFERRED / NOT AUTHORIZED.
 * - Zero new dependencies · USD 0.
 */
import crypto from 'node:crypto';
import type {
  DocumentApprovalStatus,
  FileSecurityStatus,
  FiveDimensionStatus,
  KnowledgePublicationStatus,
  RegulatoryValidityStatus,
} from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import {
  EXTRACTION_SCHEMA_VERSION,
  type ExtractionResult,
  type ExtractionSecurityContext,
  type SourceReference,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import type { ScanResult } from '../../shared/scannerContract.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import type { AuditAction, AuditResult } from '../../shared/types.ts';
import { UnconfiguredAiProvider, type AiSynthesisResponse } from './aiProvider.ts';
import { DOCXExtractionAdapter } from './docxExtractionAdapter.ts';
import { SyntheticExtractionLifecycleAdapter } from './extractionLifecycleAdapter.ts';
import type {
  HybridExtractionMetadataRecord,
  IndexingHandoverEvaluation,
  OcrHandoverRecord,
  OcrHandoverSummaryStatus,
  RetrievalResult,
  StoredExtractionContentPayload,
} from './extractionPersistenceContracts.ts';
import { ExtractionPersistenceOrchestrator } from './extractionPersistenceOrchestrator.ts';
import {
  SyntheticFirestoreMetadataRepository,
  SyntheticPrivateObjectStorageRepository,
} from './extractionPersistenceRepositories.ts';
import {
  evaluateFactualExtractionQuality,
  type FactualQualityReport,
} from './factualQualityEvaluator.ts';
import {
  evaluateKnowledgeIndexingHandover,
  generateOcrHandoverRecords,
} from './ocrAndIndexingHandover.ts';
import { PDFExtractionAdapter } from './pdfExtractionAdapter.ts';
import { PPTXExtractionAdapter } from './pptxExtractionAdapter.ts';
import {
  authorizeCitationAccess,
  validateCitationAgainstExtraction,
  type CitationAccessResult,
} from './sourceCitationEngine.ts';
import {
  evaluateUnifiedExtractionSecurityGate,
  type SecurityGateActor,
} from './unifiedSecurityGate.ts';

export type DomainKind = 'document_management' | 'regulatory_library' | 'sop_knowledge';

export interface DomainAuditRecord {
  readonly auditId: string;
  readonly correlationId: string;
  readonly domain: DomainKind;
  readonly action: AuditAction;
  readonly result: AuditResult;
  readonly actorId: string | null;
  readonly airportCode: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly reason: string;
  readonly timestamp: string;
}

export interface DomainIngestionRequest {
  readonly actor: SecurityGateActor | null | undefined;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly format: SupportedExtractionFormat;
  readonly inputBytes: Uint8Array;
  readonly expectedFileSha256: string;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly lifecycle: FiveDimensionStatus;
  readonly scanResult: ScanResult | null | undefined;
  readonly authorizedScannerIds: readonly string[];
  readonly isActualDocument: boolean;
  readonly allowSyntheticInIsolatedTest?: boolean;
  readonly allowSyntheticPptxInIsolatedTest?: boolean;
  readonly correlationId?: string;
}

export interface DomainIngestionOutcome {
  readonly ok: boolean;
  readonly domain: DomainKind;
  readonly stoppedByLivePrerequisite: boolean;
  readonly realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly ocrExecuted: false;
  readonly aiProviderCalled: false;
  readonly publishable: false;
  readonly indexed: false;
  readonly extraction: ExtractionResult | null;
  readonly qualityReport: FactualQualityReport | null;
  readonly metadata: HybridExtractionMetadataRecord | null;
  readonly ocrHandoverStatus: OcrHandoverSummaryStatus;
  readonly ocrCandidates: readonly OcrHandoverRecord[];
  readonly indexingEvaluation: IndexingHandoverEvaluation | null;
  readonly lifecycleSnapshot: FiveDimensionStatus | null;
  readonly reasons: readonly string[];
  readonly correlationId: string;
}

function sha256Bytes(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export class SyntheticDocumentIntelligenceCoordinator {
  public readonly metadataRepo = new SyntheticFirestoreMetadataRepository();
  public readonly storageRepo = new SyntheticPrivateObjectStorageRepository();
  public readonly orchestrator = new ExtractionPersistenceOrchestrator(
    this.metadataRepo,
    this.storageRepo
  );
  public readonly lifecycleAdapter = new SyntheticExtractionLifecycleAdapter();
  public readonly aiProvider = new UnconfiguredAiProvider();

  private readonly pdfAdapter = new PDFExtractionAdapter();
  private readonly docxAdapter = new DOCXExtractionAdapter();
  private readonly pptxAdapter = new PPTXExtractionAdapter();
  private readonly auditLog: DomainAuditRecord[] = [];
  private auditAvailable = true;

  public setAuditAvailable(available: boolean): void {
    this.auditAvailable = available;
    this.lifecycleAdapter.setAuditWriteAvailable(available);
  }

  public getAuditTrail(): readonly DomainAuditRecord[] {
    return this.auditLog;
  }

  public recordAudit(entry: Omit<DomainAuditRecord, 'auditId' | 'timestamp'>): boolean {
    if (!this.auditAvailable) return false;
    this.auditLog.push({
      ...entry,
      auditId: `di-aud-${this.auditLog.length + 1}`,
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  public async ingest(
    domain: DomainKind,
    req: DomainIngestionRequest,
    options?: {
      readonly containsSpeakerNotesOverride?: boolean;
      readonly auditActionOnSuccess?: AuditAction;
    }
  ): Promise<DomainIngestionOutcome> {
    const correlationId = req.correlationId ?? `corr-${domain}-${req.documentId}-${req.versionId}`;
    const baseFail = (
      reasons: string[],
      stoppedByLivePrerequisite = false
    ): DomainIngestionOutcome => ({
      ok: false,
      domain,
      stoppedByLivePrerequisite,
      realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION',
      productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION',
      ocrExecuted: false,
      aiProviderCalled: false,
      publishable: false,
      indexed: false,
      extraction: null,
      qualityReport: null,
      metadata: null,
      ocrHandoverStatus: 'NOT_REQUIRED',
      ocrCandidates: [],
      indexingEvaluation: null,
      lifecycleSnapshot: null,
      reasons,
      correlationId,
    });

    // 1. Audit fail-closed check
    if (!this.auditAvailable) {
      return baseFail(['AUDIT_PERSISTENCE_UNAVAILABLE']);
    }

    // 2. Unified Default-DENY Security Gate
    const gate = evaluateUnifiedExtractionSecurityGate({
      actor: req.actor,
      requiredPermission: 'documents.read',
      airportCode: req.airportCode,
      documentId: req.documentId,
      versionId: req.versionId,
      format: req.format,
      expectedFileSha256: req.expectedFileSha256,
      inputBytes: req.inputBytes,
      documentSecurityStatus: req.lifecycle.fileSecurityStatus,
      scanResult: req.scanResult,
      authorizedScannerIds: req.authorizedScannerIds,
      auditPersistenceReady: this.auditAvailable,
      isActualDocument: req.isActualDocument,
      allowSyntheticInIsolatedTest: req.allowSyntheticInIsolatedTest,
      allowSyntheticPptxInIsolatedTest: req.allowSyntheticPptxInIsolatedTest,
      parserIsolationReady: true,
    });

    if (!gate.authorized) {
      const stoppedLive =
        req.isActualDocument ||
        gate.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_BLOCKED') ||
        gate.reasons.includes('PRODUCTION_OS_SANDBOX_NOT_READY');
      this.recordAudit({
        correlationId,
        domain,
        action: 'document.quarantine_blocked',
        result: 'DENIED',
        actorId: req.actor?.actorId ?? null,
        airportCode: req.airportCode,
        documentId: req.documentId,
        versionId: req.versionId,
        reason: gate.reasons.join(','),
      });
      return baseFail([...gate.reasons], stoppedLive);
    }

    // 3. Confidentiality gate on unclassified documents (never widen null -> L1_PUBLIC)
    if (req.confidentialityLevel === null) {
      this.recordAudit({
        correlationId,
        domain,
        action: 'knowledge.eligibility_rejected',
        result: 'DENIED',
        actorId: req.actor?.actorId ?? null,
        airportCode: req.airportCode,
        documentId: req.documentId,
        versionId: req.versionId,
        reason: 'CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED',
      });
      return baseFail(['CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED']);
    }

    // 4. Register version in isolated CR-002C lifecycle tracker (never mutates approval/publication!)
    const existingDoc = this.lifecycleAdapter.getDocument(req.documentId);
    if (!existingDoc) {
      this.lifecycleAdapter.registerDocument({
        documentId: req.documentId,
        versionId: req.versionId,
        airportCode: req.airportCode,
        initialStatus: { ...req.lifecycle },
      });
    } else if (existingDoc.activeVersionId !== req.versionId) {
      this.lifecycleAdapter.replaceVersion(req.documentId, req.versionId);
      // After version replacement, only synthetic test CLEAN status is explicitly applied
      this.lifecycleAdapter.transitionSecurity(req.documentId, 'PENDING_SCAN');
      this.lifecycleAdapter.transitionSecurity(req.documentId, 'SCANNING');
      this.lifecycleAdapter.transitionSecurity(req.documentId, req.lifecycle.fileSecurityStatus);
    }

    // 5. Execute frozen CR-002E adapter (synthetic isolated bytes only)
    const digest = sha256Bytes(req.inputBytes);
    const secCtx: ExtractionSecurityContext = {
      documentId: req.documentId,
      versionId: req.versionId,
      airportCode: req.airportCode,
      allowedAirportScope: req.actor!.allowedAirportScope,
      hasRequiredPermission: true,
      auditPersistenceReady: this.auditAvailable,
      documentSecurityStatus: req.lifecycle.fileSecurityStatus,
      scannerProviderId: req.scanResult!.scannerIdentity,
      authorizedScannerIds: req.authorizedScannerIds,
      scannerVerdict: req.scanResult!.verdict,
      scannerProvenance: req.scanResult!.provenance,
      signatureUpdatedAt: req.scanResult!.signatureUpdatedAt,
      sourceFileSha256: digest,
      expectedFileSha256: req.expectedFileSha256,
      clearanceValid: true,
      isActualDocument: false,
      allowSyntheticInIsolatedTest: req.allowSyntheticInIsolatedTest === true,
    };

    let extraction: ExtractionResult;
    if (req.format === 'pdf') {
      extraction = await this.pdfAdapter.extract({
        documentId: req.documentId,
        versionId: req.versionId,
        airportCode: req.airportCode,
        format: 'pdf',
        sourceFileSha256: digest,
        sourceFileSize: req.inputBytes.byteLength,
        securityContext: secCtx,
        auditCorrelationId: correlationId,
        pdfBytes: req.inputBytes,
      } as Parameters<PDFExtractionAdapter['extract']>[0]);
    } else if (req.format === 'docx') {
      extraction = await this.docxAdapter.extract({
        documentId: req.documentId,
        versionId: req.versionId,
        airportCode: req.airportCode,
        format: 'docx',
        sourceFileSha256: digest,
        sourceFileSize: req.inputBytes.byteLength,
        securityContext: secCtx,
        auditCorrelationId: correlationId,
        docxBytes: req.inputBytes,
      } as Parameters<DOCXExtractionAdapter['extract']>[0]);
    } else {
      extraction = await this.pptxAdapter.extract({
        documentId: req.documentId,
        versionId: req.versionId,
        airportCode: req.airportCode,
        format: 'pptx',
        sourceFileSha256: digest,
        sourceFileSize: req.inputBytes.byteLength,
        securityContext: secCtx,
        auditCorrelationId: correlationId,
        pptxBytes: req.inputBytes,
      } as Parameters<PPTXExtractionAdapter['extract']>[0]);
    }

    // 6. Record processing outcome in isolated CR-002C lifecycle (approval/publication untouched)
    const lcOut = this.lifecycleAdapter.recordExtractionOutcome({
      documentId: req.documentId,
      versionId: req.versionId,
      extractionId: extraction.identity.extractionId,
      sha256: digest,
      extractionStatus: extraction.provenance.extractionStatus,
    });

    // 7. Factual quality evaluation (zero hardcoded score / zero accuracy %)
    const ocrOut = generateOcrHandoverRecords({
      result: extraction,
      confidentialityLevel: req.confidentialityLevel,
      fileSecurityStatus: req.lifecycle.fileSecurityStatus,
      isActualDocument: false,
    });
    const qualityReport = evaluateFactualExtractionQuality(extraction, {
      ocrCandidateCount: ocrOut.candidates.length,
    });

    // 8. Staged hybrid persistence (bounded metadata + private JSON content)
    const persisted = await this.orchestrator.persistExtractionResult({
      result: extraction,
      confidentialityLevel: req.confidentialityLevel,
      fileSecurityStatus: req.lifecycle.fileSecurityStatus,
      isActualDocument: false,
      allowSyntheticInIsolatedTest: req.allowSyntheticInIsolatedTest,
      allowSyntheticPptxInIsolatedTest: req.allowSyntheticPptxInIsolatedTest,
      ocrHandoverStatus: ocrOut.summaryStatus,
      ocrCandidateCount: ocrOut.candidates.length,
    });

    if (!persisted.ok || !persisted.metadata) {
      this.recordAudit({
        correlationId,
        domain,
        action: 'knowledge.process',
        result: 'FAILURE',
        actorId: req.actor!.actorId,
        airportCode: req.airportCode,
        documentId: req.documentId,
        versionId: req.versionId,
        reason: persisted.reasons.join(','),
      });
      return {
        ...baseFail([...persisted.reasons]),
        extraction,
        qualityReport,
        ocrHandoverStatus: ocrOut.summaryStatus,
        ocrCandidates: ocrOut.candidates,
        lifecycleSnapshot: lcOut.statusSnapshot,
      };
    }

    // 9. Knowledge indexing handover evaluation (policy-aware, zero vector/AI execution)
    const hasSpeakerNotes =
      options?.containsSpeakerNotesOverride ??
      extraction.content.contentBlocks.some((b) => b.blockType === 'SPEAKER_NOTE');
    const firstVisibleRef =
      extraction.content.sourceReferences.find((ref) => {
        const blk = extraction.content.contentBlocks.find((b) => b.blockId === ref.blockId);
        return blk && blk.blockType !== 'SPEAKER_NOTE';
      }) ?? null;

    const indexingEvaluation = evaluateKnowledgeIndexingHandover({
      metadata: persisted.metadata,
      sourceReference: firstVisibleRef,
      approvalStatus: req.lifecycle.approvalStatus,
      validityStatus: req.lifecycle.validityStatus,
      publicationStatus: req.lifecycle.publicationStatus,
      allowedAirportScope: req.actor!.allowedAirportScope,
      hasRestrictedDocumentClearance: req.actor!.hasRestrictedDocumentClearance,
      containsSpeakerNotes: hasSpeakerNotes,
    });

    this.recordAudit({
      correlationId,
      domain,
      action: options?.auditActionOnSuccess ?? 'knowledge.process',
      result: 'SUCCESS',
      actorId: req.actor!.actorId,
      airportCode: req.airportCode,
      documentId: req.documentId,
      versionId: req.versionId,
      reason: `PERSISTED_${persisted.state}_OCR_${ocrOut.summaryStatus}_IDX_${indexingEvaluation.indexingStatus}`,
    });

    return {
      ok: true,
      domain,
      stoppedByLivePrerequisite: false,
      realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION',
      productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION',
      ocrExecuted: false,
      aiProviderCalled: false,
      publishable: false,
      indexed: false,
      extraction,
      qualityReport,
      metadata: persisted.metadata,
      ocrHandoverStatus: ocrOut.summaryStatus,
      ocrCandidates: ocrOut.candidates,
      indexingEvaluation,
      lifecycleSnapshot: lcOut.statusSnapshot,
      reasons: [],
      correlationId,
    };
  }

  public async retrieveAuthorizedDocumentContent(params: {
    readonly extractionId: string;
    readonly domain: DomainKind;
    readonly actor: SecurityGateActor | null | undefined;
    readonly airportCode: string;
    readonly allowHistoricalAccess?: boolean;
    readonly correlationId: string;
  }): Promise<RetrievalResult<StoredExtractionContentPayload>> {
    const metaCheck = await this.metadataRepo.getAuthorizedMetadata(params.extractionId, {
      actor: params.actor,
      airportCode: params.airportCode,
      allowHistoricalAccess: params.allowHistoricalAccess,
      auditCorrelationId: params.correlationId,
    });
    if (!metaCheck.allowed || !metaCheck.data) {
      this.recordAudit({
        correlationId: params.correlationId,
        domain: params.domain,
        action: 'document.download',
        result: 'DENIED',
        actorId: params.actor?.actorId ?? null,
        airportCode: params.airportCode,
        documentId: params.extractionId,
        versionId: 'unknown',
        reason: metaCheck.reasons.join(','),
      });
      return {
        allowed: false,
        data: null,
        reasons: metaCheck.reasons,
        historicalOnly: metaCheck.historicalOnly,
        integrityVerified: false,
      };
    }

    const contentRes = await this.storageRepo.retrieveAuthorizedContent({
      ref: metaCheck.data.contentStorageRef,
      metadata: metaCheck.data,
      access: {
        actor: params.actor,
        airportCode: params.airportCode,
        allowHistoricalAccess: params.allowHistoricalAccess,
        auditCorrelationId: params.correlationId,
      },
    });
    this.recordAudit({
      correlationId: params.correlationId,
      domain: params.domain,
      action: 'document.download',
      result: contentRes.allowed ? 'SUCCESS' : 'DENIED',
      actorId: params.actor?.actorId ?? null,
      airportCode: params.airportCode,
      documentId: metaCheck.data.documentId,
      versionId: metaCheck.data.versionId,
      reason: contentRes.allowed ? 'AUTHORIZED_READ_BACK_VERIFIED' : contentRes.reasons.join(','),
    });
    return contentRes;
  }
}

// ---- 1. DOCUMENT MANAGEMENT ADAPTER ----
export class DocumentManagementIntelligenceAdapter {
  private readonly coordinator: SyntheticDocumentIntelligenceCoordinator;

  constructor(coordinator: SyntheticDocumentIntelligenceCoordinator) {
    this.coordinator = coordinator;
  }

  public async processSyntheticDocument(
    req: DomainIngestionRequest
  ): Promise<DomainIngestionOutcome> {
    return this.coordinator.ingest('document_management', req, {
      auditActionOnSuccess: 'knowledge.process',
    });
  }

  public async retrieveDocumentContent(params: {
    readonly extractionId: string;
    readonly actor: SecurityGateActor | null | undefined;
    readonly airportCode: string;
    readonly allowHistoricalAccess?: boolean;
    readonly correlationId: string;
  }): Promise<RetrievalResult<StoredExtractionContentPayload>> {
    return this.coordinator.retrieveAuthorizedDocumentContent({
      ...params,
      domain: 'document_management',
    });
  }

  public getPptxUploadEnabled(): boolean {
    return getFormatCapability('.pptx')?.uploadEnabled === true;
  }
}

// ---- 2. REGULATORY LIBRARY ADAPTER ----
export class RegulatoryLibraryIntelligenceAdapter {
  private readonly coordinator: SyntheticDocumentIntelligenceCoordinator;

  constructor(coordinator: SyntheticDocumentIntelligenceCoordinator) {
    this.coordinator = coordinator;
  }

  public async ingestRegulatoryVersion(
    req: DomainIngestionRequest
  ): Promise<DomainIngestionOutcome> {
    return this.coordinator.ingest('regulatory_library', req, {
      auditActionOnSuccess: 'regulatory.version_create',
    });
  }

  public verifyRegulatoryCitation(params: {
    readonly extraction: ExtractionResult;
    readonly sourceReference: SourceReference;
    readonly blockId: string;
    readonly quoteText?: string;
    readonly confidentialityLevel: ConfidentialityLevel | null;
    readonly lifecycle: FiveDimensionStatus;
    readonly isLatestActiveVersion: boolean;
    readonly actor: SecurityGateActor | null | undefined;
    readonly allowHistoricalAccess?: boolean;
    readonly correlationId: string;
  }): { readonly validCitation: boolean; readonly access: CitationAccessResult } {
    const blk = params.extraction.content.contentBlocks.find((b) => b.blockId === params.blockId);
    const candidate = {
      citationId: `reg-cit-${params.blockId}`,
      documentId: params.extraction.identity.documentId,
      versionId: params.extraction.identity.versionId,
      sourceFileSha256: params.extraction.identity.sourceFileSha256,
      blockId: params.blockId,
      sourceReference: params.sourceReference,
      extractionId: params.extraction.identity.extractionId,
      extractorIdentity: params.extraction.provenance.extractorIdentity,
      extractorVersion: params.extraction.provenance.extractorVersion,
      extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
      airportCode: params.extraction.identity.airportCode,
      confidentialityLevel: params.confidentialityLevel,
      isSpeakerNote: blk?.blockType === 'SPEAKER_NOTE',
      quoteText: params.quoteText,
    };
    const validation = validateCitationAgainstExtraction(candidate, params.extraction);
    if (!validation.valid) {
      this.coordinator.recordAudit({
        correlationId: params.correlationId,
        domain: 'regulatory_library',
        action: 'knowledge.eligibility_rejected',
        result: 'DENIED',
        actorId: params.actor?.actorId ?? null,
        airportCode: params.extraction.identity.airportCode,
        documentId: params.extraction.identity.documentId,
        versionId: params.extraction.identity.versionId,
        reason: validation.reasons.join(','),
      });
      return {
        validCitation: false,
        access: {
          allowed: false,
          displayText: '[INVALID_CITATION]',
          historicalBadge: null,
          reasons: validation.reasons,
        },
      };
    }

    const access = authorizeCitationAccess({
      citation: candidate,
      rawText: blk?.content ?? '',
      lifecycle: params.lifecycle,
      isLatestActiveVersion: params.isLatestActiveVersion,
      actor: params.actor,
      allowHistoricalAccess: params.allowHistoricalAccess,
    });
    this.coordinator.recordAudit({
      correlationId: params.correlationId,
      domain: 'regulatory_library',
      action: 'knowledge.query',
      result: access.allowed ? 'SUCCESS' : 'DENIED',
      actorId: params.actor?.actorId ?? null,
      airportCode: params.extraction.identity.airportCode,
      documentId: params.extraction.identity.documentId,
      versionId: params.extraction.identity.versionId,
      reason: access.allowed ? 'REGULATORY_CITATION_AUTHORIZED' : access.reasons.join(','),
    });
    return { validCitation: true, access };
  }
}

// ---- 3. SOP & TECHNICAL KNOWLEDGE ADAPTER ----
export class SopKnowledgeIntelligenceAdapter {
  private readonly coordinator: SyntheticDocumentIntelligenceCoordinator;

  constructor(coordinator: SyntheticDocumentIntelligenceCoordinator) {
    this.coordinator = coordinator;
  }

  public async ingestSopVersion(req: DomainIngestionRequest): Promise<DomainIngestionOutcome> {
    return this.coordinator.ingest('sop_knowledge', req, {
      auditActionOnSuccess: 'sop.version_create',
    });
  }

  public evaluateSopIndexingReadiness(params: {
    readonly metadata: HybridExtractionMetadataRecord;
    readonly sourceReference: SourceReference | null;
    readonly approvalStatus: DocumentApprovalStatus;
    readonly validityStatus: RegulatoryValidityStatus;
    readonly publicationStatus: KnowledgePublicationStatus;
    readonly allowedAirportScope: readonly string[];
    readonly hasRestrictedDocumentClearance?: boolean;
    readonly containsSpeakerNotes: boolean;
  }): IndexingHandoverEvaluation {
    return evaluateKnowledgeIndexingHandover({
      ...params,
    });
  }

  public async queryAssistantDeterministicStub(params: {
    readonly question: string;
    readonly actor: SecurityGateActor | null | undefined;
    readonly airportCode: string;
    readonly documentId: string;
    readonly versionId: string;
    readonly correlationId: string;
  }): Promise<AiSynthesisResponse> {
    const response = await this.coordinator.aiProvider.synthesize({
      question: params.question,
      citations: [],
      conflictingSources: false,
      historicalSourceDisclosed: false,
    });
    this.coordinator.recordAudit({
      correlationId: params.correlationId,
      domain: 'sop_knowledge',
      action: 'knowledge.query',
      result: 'SUCCESS',
      actorId: params.actor?.actorId ?? null,
      airportCode: params.airportCode,
      documentId: params.documentId,
      versionId: params.versionId,
      reason: `AI_PROVIDER_STATUS_${response.status}`,
    });
    return response;
  }
}

export type { FileSecurityStatus };
