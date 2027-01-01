/**
 * ARFF CORE — CR-002F Phase 3 (Option A)
 * Advanced Synthetic Cross-Module Integration.
 *
 * Extends Phase 2 isolated domain adapters with:
 * 1. Deterministic Intelligent Search (`SyntheticIntelligentSearchService`)
 *    - Enforces dual fail-closed gates (`evaluateCitationAndKnowledgeEligibility` +
 *      `authorizeCitationAccess`) on every hit before snippet emission.
 *    - Zero vector DB, zero embeddings, zero LLM calls.
 * 2. Read-Only Cross-Version / Cross-Module Citation Query & Comparison
 *    (`SyntheticCitationComparisonService`)
 *    - Validates exact extraction provenance and quotes (`validateCitationAgainstExtraction`).
 *    - Preserves `HISTORIS` badge & explicit opt-in for superseded versions.
 * 3. Unified Synthetic Pipeline Facade (`SyntheticAdvancedIntegrationFacade`)
 *    - Coordinates Document Management, Regulatory Library, SOP & Technical Knowledge,
 *      OCR handover queue inspection (`ocrExecuted: false`), indexing handover summary
 *      (`indexed: false`), and `UnconfiguredAiProvider` deterministic stub.
 *
 * Strictly NON-PRODUCTION SYNTHETIC ONLY:
 * - Zero live Firestore / Storage mutations.
 * - Real corporate malware scanner: PENDING_IT_SOC_CONFIRMATION.
 * - Production OS Sandbox: PENDING_IT_SOC_CONFIRMATION.
 * - Actual document processing: BLOCKED.
 * - PPTX upload: DISABLED (shared/storagePolicy.ts unchanged).
 * - OCR, active AI/RAG/embeddings, CR-AEP-001: DEFERRED / NOT AUTHORIZED.
 * - Zero new npm dependencies · USD 0.
 */
import type { FiveDimensionStatus } from '../../shared/documentLifecycle.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import {
  EXTRACTION_SCHEMA_VERSION,
  type ExtractedContentBlock,
  type ExtractionResult,
  type SourceReference,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import { getRolePermissions, hasPermission, isValidRole } from '../../shared/rbac.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import type { AiSynthesisResponse } from './aiProvider.ts';
import {
  DocumentManagementIntelligenceAdapter,
  RegulatoryLibraryIntelligenceAdapter,
  SopKnowledgeIntelligenceAdapter,
  SyntheticDocumentIntelligenceCoordinator,
  type DomainIngestionOutcome,
  type DomainIngestionRequest,
  type DomainKind,
} from './documentIntelligenceIntegration.ts';
import type {
  IndexingHandoverEvaluation,
  OcrHandoverRecord,
} from './extractionPersistenceContracts.ts';
import {
  authorizeCitationAccess,
  evaluateCitationAndKnowledgeEligibility,
  validateCitationAgainstExtraction,
  type CitationCandidate,
  type EligibilityDecision,
} from './sourceCitationEngine.ts';
import type { SecurityGateActor } from './unifiedSecurityGate.ts';

export interface RegisteredSyntheticDocument {
  readonly domain: DomainKind;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly format: SupportedExtractionFormat;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly lifecycle: FiveDimensionStatus;
  readonly isLatestActiveVersion: boolean;
  readonly extraction: ExtractionResult;
  readonly ocrCandidates: readonly OcrHandoverRecord[];
  readonly indexingEvaluation: IndexingHandoverEvaluation | null;
}

export interface SyntheticSearchQuery {
  readonly query: string;
  readonly actor: SecurityGateActor | null | undefined;
  readonly airportCode: string;
  readonly domains?: readonly DomainKind[];
  readonly formatFilter?: SupportedExtractionFormat;
  readonly includeHistorical?: boolean;
  readonly requirePublishedOnly?: boolean;
  readonly correlationId: string;
}

export interface SyntheticSearchHit {
  readonly domain: DomainKind;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly format: SupportedExtractionFormat;
  readonly blockId: string;
  readonly sourceReference: SourceReference;
  readonly displaySnippet: string;
  readonly historicalBadge: string | null;
  readonly eligibility: EligibilityDecision;
  readonly extractionId: string;
  readonly sourceFileSha256: string;
  readonly ocrExecuted: false;
  readonly indexed: false;
  readonly aiProviderCalled: false;
}

export interface SyntheticSearchResult {
  readonly allowed: boolean;
  readonly hits: readonly SyntheticSearchHit[];
  readonly evaluatedCount: number;
  readonly suppressedCount: number;
  readonly reasons: readonly string[];
  readonly correlationId: string;
  readonly realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly vectorDbUsed: false;
  readonly aiProviderCalled: false;
}

export interface CitationComparisonSideRequest {
  readonly documentId: string;
  readonly versionId: string;
  readonly blockId: string;
  readonly quoteText?: string;
}

export interface CitationComparisonRequest {
  readonly actor: SecurityGateActor | null | undefined;
  readonly airportCode: string;
  readonly left: CitationComparisonSideRequest;
  readonly right: CitationComparisonSideRequest;
  readonly allowHistoricalAccess?: boolean;
  readonly correlationId: string;
}

export interface CitationComparisonSideResult {
  readonly valid: boolean;
  readonly allowed: boolean;
  readonly domain: DomainKind | null;
  readonly documentId: string;
  readonly versionId: string;
  readonly format: SupportedExtractionFormat | null;
  readonly blockId: string;
  readonly displayText: string | null;
  readonly sourceReference: SourceReference | null;
  readonly historicalBadge: string | null;
  readonly reasons: readonly string[];
}

export interface CitationComparisonResult {
  readonly ok: boolean;
  readonly left: CitationComparisonSideResult;
  readonly right: CitationComparisonSideResult;
  readonly sharedTerms: readonly string[];
  readonly leftOnlyTerms: readonly string[];
  readonly rightOnlyTerms: readonly string[];
  readonly containsHistoricalSource: boolean;
  readonly readOnly: true;
  readonly correlationId: string;
  readonly reasons: readonly string[];
}

export interface SyntheticGovernanceSnapshot {
  readonly registeredVersionCount: number;
  readonly ocrCandidateQueueCount: number;
  readonly ocrExecuted: false;
  readonly indexed: false;
  readonly indexingReadyNotIndexedCount: number;
  readonly indexingBlockedCount: number;
  readonly pptxUploadEnabled: boolean;
  readonly actualDocumentProcessing: 'BLOCKED';
  readonly realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION';
  readonly aiProviderStatus: 'UNCONFIGURED_BLOCKED';
  readonly vectorDbEnabled: false;
}

function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function buildKey(documentId: string, versionId: string): string {
  return `${documentId}::${versionId}`;
}

export class SyntheticCrossModuleDocumentRegistry {
  private readonly entries = new Map<string, RegisteredSyntheticDocument>();

  public registerFromOutcome(params: {
    readonly outcome: DomainIngestionOutcome;
    readonly confidentialityLevel: ConfidentialityLevel;
    readonly lifecycle: FiveDimensionStatus;
    readonly isLatestActiveVersion?: boolean;
  }): RegisteredSyntheticDocument | null {
    if (!params.outcome.ok || !params.outcome.extraction) {
      return null;
    }
    const ext = params.outcome.extraction;
    const isLatest = params.isLatestActiveVersion ?? true;

    // Supersede older versions of the same document without deleting history
    if (isLatest) {
      for (const [k, existing] of this.entries.entries()) {
        if (
          existing.documentId === ext.identity.documentId &&
          existing.versionId !== ext.identity.versionId &&
          existing.isLatestActiveVersion
        ) {
          this.entries.set(k, {
            ...existing,
            isLatestActiveVersion: false,
            lifecycle: {
              ...existing.lifecycle,
              validityStatus:
                existing.lifecycle.validityStatus === 'ACTIVE'
                  ? 'SUPERSEDED'
                  : existing.lifecycle.validityStatus,
            },
          });
        }
      }
    }

    const record: RegisteredSyntheticDocument = {
      domain: params.outcome.domain,
      documentId: ext.identity.documentId,
      versionId: ext.identity.versionId,
      airportCode: ext.identity.airportCode,
      format: ext.identity.sourceFileFormat,
      confidentialityLevel: params.confidentialityLevel,
      lifecycle: { ...params.lifecycle },
      isLatestActiveVersion: isLatest,
      extraction: ext,
      ocrCandidates: [...params.outcome.ocrCandidates],
      indexingEvaluation: params.outcome.indexingEvaluation,
    };
    this.entries.set(buildKey(record.documentId, record.versionId), record);
    return record;
  }

  public get(documentId: string, versionId: string): RegisteredSyntheticDocument | undefined {
    return this.entries.get(buildKey(documentId, versionId));
  }

  public listAll(): readonly RegisteredSyntheticDocument[] {
    return Array.from(this.entries.values());
  }

  public listOcrHandoverQueue(): readonly OcrHandoverRecord[] {
    const out: OcrHandoverRecord[] = [];
    for (const entry of this.entries.values()) {
      out.push(...entry.ocrCandidates);
    }
    return out;
  }
}

export class SyntheticIntelligentSearchService {
  private readonly coordinator: SyntheticDocumentIntelligenceCoordinator;
  private readonly registry: SyntheticCrossModuleDocumentRegistry;
  private auditAvailable = true;

  constructor(
    coordinator: SyntheticDocumentIntelligenceCoordinator,
    registry: SyntheticCrossModuleDocumentRegistry
  ) {
    this.coordinator = coordinator;
    this.registry = registry;
  }

  public setAuditAvailable(available: boolean): void {
    this.auditAvailable = available;
  }

  public search(req: SyntheticSearchQuery): SyntheticSearchResult {
    const baseDenied = (reasons: string[]): SyntheticSearchResult => ({
      allowed: false,
      hits: [],
      evaluatedCount: 0,
      suppressedCount: 0,
      reasons,
      correlationId: req.correlationId,
      realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION',
      productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION',
      vectorDbUsed: false,
      aiProviderCalled: false,
    });

    // 1. Audit fail-closed check
    if (!this.auditAvailable) {
      return baseDenied(['AUDIT_PERSISTENCE_UNAVAILABLE']);
    }

    // 2. Actor & RBAC check
    if (!req.actor || !req.actor.actorId || !isValidRole(req.actor.role)) {
      const wrote = this.coordinator.recordAudit({
        correlationId: req.correlationId,
        domain: 'sop_knowledge',
        action: 'knowledge.eligibility_rejected',
        result: 'DENIED',
        actorId: req.actor?.actorId ?? null,
        airportCode: req.airportCode,
        documentId: 'search-query',
        versionId: 'n/a',
        reason: 'ACTOR_UNAUTHORIZED',
      });
      return baseDenied(wrote ? ['ACTOR_UNAUTHORIZED'] : ['AUDIT_PERSISTENCE_UNAVAILABLE']);
    }

    const perms = getRolePermissions(req.actor.role);
    if (!hasPermission(perms, 'documents.read')) {
      this.coordinator.recordAudit({
        correlationId: req.correlationId,
        domain: 'sop_knowledge',
        action: 'knowledge.eligibility_rejected',
        result: 'DENIED',
        actorId: req.actor.actorId,
        airportCode: req.airportCode,
        documentId: 'search-query',
        versionId: 'n/a',
        reason: 'RBAC_DOCUMENTS_READ_DENIED',
      });
      return baseDenied(['RBAC_DOCUMENTS_READ_DENIED']);
    }

    if (!req.actor.allowedAirportScope.includes(req.airportCode)) {
      this.coordinator.recordAudit({
        correlationId: req.correlationId,
        domain: 'sop_knowledge',
        action: 'knowledge.eligibility_rejected',
        result: 'DENIED',
        actorId: req.actor.actorId,
        airportCode: req.airportCode,
        documentId: 'search-query',
        versionId: 'n/a',
        reason: 'CROSS_AIRPORT_ACCESS_DENIED',
      });
      return baseDenied(['CROSS_AIRPORT_ACCESS_DENIED']);
    }

    const queryTokens = tokenizeNormalized(req.query);
    if (queryTokens.length === 0) {
      this.coordinator.recordAudit({
        correlationId: req.correlationId,
        domain: 'sop_knowledge',
        action: 'knowledge.query',
        result: 'DENIED',
        actorId: req.actor.actorId,
        airportCode: req.airportCode,
        documentId: 'search-query',
        versionId: 'n/a',
        reason: 'EMPTY_SEARCH_QUERY',
      });
      return baseDenied(['EMPTY_SEARCH_QUERY']);
    }

    const allowedDomains = req.domains ? new Set(req.domains) : null;
    const hits: SyntheticSearchHit[] = [];
    let evaluatedCount = 0;
    let suppressedCount = 0;

    for (const entry of this.registry.listAll()) {
      if (allowedDomains && !allowedDomains.has(entry.domain)) continue;
      if (req.formatFilter && entry.format !== req.formatFilter) continue;

      for (const block of entry.extraction.content.contentBlocks) {
        if (!block.content || !block.content.trim()) continue;

        const blockTextLower = block.content.toLowerCase();
        const matchesQuery = queryTokens.every((tok) => blockTextLower.includes(tok));
        if (!matchesQuery) continue;

        evaluatedCount += 1;

        const sourceRef = entry.extraction.content.sourceReferences.find(
          (ref) => ref.referenceId === block.sourceRefId
        );
        if (!sourceRef) {
          suppressedCount += 1;
          continue;
        }

        const isSpeakerNote = block.blockType === 'SPEAKER_NOTE';
        const candidate: CitationCandidate = {
          citationId: `srch-${entry.documentId}-${entry.versionId}-${block.blockId}`,
          documentId: entry.documentId,
          versionId: entry.versionId,
          sourceFileSha256: entry.extraction.identity.sourceFileSha256,
          blockId: block.blockId,
          sourceReference: sourceRef,
          extractionId: entry.extraction.identity.extractionId,
          extractorIdentity: entry.extraction.provenance.extractorIdentity,
          extractorVersion: entry.extraction.provenance.extractorVersion,
          extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
          airportCode: entry.airportCode,
          confidentialityLevel: entry.confidentialityLevel,
          isSpeakerNote,
        };

        const validation = validateCitationAgainstExtraction(candidate, entry.extraction);
        const eligibility = evaluateCitationAndKnowledgeEligibility({
          extractionStatus: entry.extraction.provenance.extractionStatus,
          sourceReferenceValid: validation.valid,
          isLatestActiveVersion: entry.isLatestActiveVersion,
          format: entry.format,
          lifecycle: entry.lifecycle,
          confidentialityLevel: entry.confidentialityLevel,
          isSpeakerNote,
          airportCode: entry.airportCode,
          actor: req.actor,
          allowHistoricalAccess: req.includeHistorical === true,
        });

        // Strict airport filter on hit itself
        if (entry.airportCode !== req.airportCode) {
          suppressedCount += 1;
          continue;
        }

        // Strict dual-gate: suppress unauthorized, invalid, speaker notes, or unpublished hits if requested
        if (
          !validation.valid ||
          !eligibility.citationEligible ||
          (req.requirePublishedOnly && !eligibility.knowledgePublicationEligible)
        ) {
          suppressedCount += 1;
          continue;
        }

        const access = authorizeCitationAccess({
          citation: candidate,
          rawText: block.content,
          lifecycle: entry.lifecycle,
          isLatestActiveVersion: entry.isLatestActiveVersion,
          actor: req.actor,
          allowHistoricalAccess: req.includeHistorical === true,
        });

        if (!access.allowed || !access.displayText) {
          suppressedCount += 1;
          continue;
        }

        hits.push({
          domain: entry.domain,
          documentId: entry.documentId,
          versionId: entry.versionId,
          airportCode: entry.airportCode,
          format: entry.format,
          blockId: block.blockId,
          sourceReference: sourceRef,
          displaySnippet: access.displayText,
          historicalBadge: access.historicalBadge,
          eligibility,
          extractionId: entry.extraction.identity.extractionId,
          sourceFileSha256: entry.extraction.identity.sourceFileSha256,
          ocrExecuted: false,
          indexed: false,
          aiProviderCalled: false,
        });
      }
    }

    const wroteAudit = this.coordinator.recordAudit({
      correlationId: req.correlationId,
      domain: 'sop_knowledge',
      action: 'knowledge.query',
      result: 'SUCCESS',
      actorId: req.actor.actorId,
      airportCode: req.airportCode,
      documentId: 'search-query',
      versionId: 'n/a',
      reason: `SEARCH_HITS_${hits.length}_SUPPRESSED_${suppressedCount}`,
    });
    if (!wroteAudit) {
      return baseDenied(['AUDIT_PERSISTENCE_UNAVAILABLE']);
    }

    return {
      allowed: true,
      hits,
      evaluatedCount,
      suppressedCount,
      reasons: [],
      correlationId: req.correlationId,
      realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION',
      productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION',
      vectorDbUsed: false,
      aiProviderCalled: false,
    };
  }
}

export class SyntheticCitationComparisonService {
  private readonly coordinator: SyntheticDocumentIntelligenceCoordinator;
  private readonly registry: SyntheticCrossModuleDocumentRegistry;

  constructor(
    coordinator: SyntheticDocumentIntelligenceCoordinator,
    registry: SyntheticCrossModuleDocumentRegistry
  ) {
    this.coordinator = coordinator;
    this.registry = registry;
  }

  private evaluateSide(
    side: CitationComparisonSideRequest,
    actor: SecurityGateActor | null | undefined,
    airportCode: string,
    allowHistoricalAccess: boolean
  ): CitationComparisonSideResult {
    const entry = this.registry.get(side.documentId, side.versionId);
    if (!entry) {
      return {
        valid: false,
        allowed: false,
        domain: null,
        documentId: side.documentId,
        versionId: side.versionId,
        format: null,
        blockId: side.blockId,
        displayText: null,
        sourceReference: null,
        historicalBadge: null,
        reasons: ['DOCUMENT_VERSION_NOT_FOUND'],
      };
    }

    if (entry.airportCode !== airportCode) {
      return {
        valid: false,
        allowed: false,
        domain: entry.domain,
        documentId: side.documentId,
        versionId: side.versionId,
        format: entry.format,
        blockId: side.blockId,
        displayText: null,
        sourceReference: null,
        historicalBadge: null,
        reasons: ['CROSS_AIRPORT_ACCESS_DENIED'],
      };
    }

    const blk: ExtractedContentBlock | undefined = entry.extraction.content.contentBlocks.find(
      (b) => b.blockId === side.blockId
    );
    const sourceRef = blk
      ? entry.extraction.content.sourceReferences.find((r) => r.referenceId === blk.sourceRefId)
      : undefined;
    if (!blk || !sourceRef) {
      return {
        valid: false,
        allowed: false,
        domain: entry.domain,
        documentId: side.documentId,
        versionId: side.versionId,
        format: entry.format,
        blockId: side.blockId,
        displayText: null,
        sourceReference: null,
        historicalBadge: null,
        reasons: ['CITATION_BLOCK_OR_REF_NOT_FOUND'],
      };
    }

    const candidate: CitationCandidate = {
      citationId: `cmp-${entry.documentId}-${entry.versionId}-${blk.blockId}`,
      documentId: entry.documentId,
      versionId: entry.versionId,
      sourceFileSha256: entry.extraction.identity.sourceFileSha256,
      blockId: blk.blockId,
      sourceReference: sourceRef,
      extractionId: entry.extraction.identity.extractionId,
      extractorIdentity: entry.extraction.provenance.extractorIdentity,
      extractorVersion: entry.extraction.provenance.extractorVersion,
      extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
      airportCode: entry.airportCode,
      confidentialityLevel: entry.confidentialityLevel,
      isSpeakerNote: blk.blockType === 'SPEAKER_NOTE',
      quoteText: side.quoteText,
    };

    const validation = validateCitationAgainstExtraction(candidate, entry.extraction);
    if (!validation.valid) {
      return {
        valid: false,
        allowed: false,
        domain: entry.domain,
        documentId: side.documentId,
        versionId: side.versionId,
        format: entry.format,
        blockId: side.blockId,
        displayText: '[INVALID_CITATION]',
        sourceReference: sourceRef,
        historicalBadge: null,
        reasons: validation.reasons,
      };
    }

    const access = authorizeCitationAccess({
      citation: candidate,
      rawText: blk.content,
      lifecycle: entry.lifecycle,
      isLatestActiveVersion: entry.isLatestActiveVersion,
      actor,
      allowHistoricalAccess,
    });

    return {
      valid: true,
      allowed: access.allowed,
      domain: entry.domain,
      documentId: side.documentId,
      versionId: side.versionId,
      format: entry.format,
      blockId: side.blockId,
      displayText: access.displayText,
      sourceReference: sourceRef,
      historicalBadge: access.historicalBadge,
      reasons: access.reasons,
    };
  }

  public compare(req: CitationComparisonRequest): CitationComparisonResult {
    const allowHistorical = req.allowHistoricalAccess === true;
    const left = this.evaluateSide(req.left, req.actor, req.airportCode, allowHistorical);
    const right = this.evaluateSide(req.right, req.actor, req.airportCode, allowHistorical);

    const ok = left.valid && left.allowed && right.valid && right.allowed;
    const reasons: string[] = [];
    if (!ok) {
      if (!left.valid || !left.allowed) reasons.push(...left.reasons.map((r) => `LEFT:${r}`));
      if (!right.valid || !right.allowed) reasons.push(...right.reasons.map((r) => `RIGHT:${r}`));
    }

    let sharedTerms: string[] = [];
    let leftOnlyTerms: string[] = [];
    let rightOnlyTerms: string[] = [];

    if (ok && left.displayText && right.displayText) {
      const leftSet = new Set(tokenizeNormalized(left.displayText));
      const rightSet = new Set(tokenizeNormalized(right.displayText));
      sharedTerms = Array.from(leftSet).filter((t) => rightSet.has(t)).sort();
      leftOnlyTerms = Array.from(leftSet).filter((t) => !rightSet.has(t)).sort();
      rightOnlyTerms = Array.from(rightSet).filter((t) => !leftSet.has(t)).sort();
    }

    const containsHistoricalSource = Boolean(left.historicalBadge || right.historicalBadge);

    const wroteAudit = this.coordinator.recordAudit({
      correlationId: req.correlationId,
      domain: 'regulatory_library',
      action: ok ? 'knowledge.query' : 'knowledge.eligibility_rejected',
      result: ok ? 'SUCCESS' : 'DENIED',
      actorId: req.actor?.actorId ?? null,
      airportCode: req.airportCode,
      documentId: `${req.left.documentId}|${req.right.documentId}`,
      versionId: `${req.left.versionId}|${req.right.versionId}`,
      reason: ok
        ? `COMPARE_OK_HISTORICAL_${containsHistoricalSource}`
        : reasons.join(','),
    });

    if (!wroteAudit) {
      return {
        ok: false,
        left,
        right,
        sharedTerms: [],
        leftOnlyTerms: [],
        rightOnlyTerms: [],
        containsHistoricalSource,
        readOnly: true,
        correlationId: req.correlationId,
        reasons: ['AUDIT_PERSISTENCE_UNAVAILABLE'],
      };
    }

    return {
      ok,
      left,
      right,
      sharedTerms,
      leftOnlyTerms,
      rightOnlyTerms,
      containsHistoricalSource,
      readOnly: true,
      correlationId: req.correlationId,
      reasons,
    };
  }
}

export class SyntheticAdvancedIntegrationFacade {
  public readonly coordinator: SyntheticDocumentIntelligenceCoordinator;
  public readonly dmAdapter: DocumentManagementIntelligenceAdapter;
  public readonly regulatoryAdapter: RegulatoryLibraryIntelligenceAdapter;
  public readonly sopAdapter: SopKnowledgeIntelligenceAdapter;
  public readonly registry: SyntheticCrossModuleDocumentRegistry;
  public readonly searchService: SyntheticIntelligentSearchService;
  public readonly comparisonService: SyntheticCitationComparisonService;

  constructor() {
    this.coordinator = new SyntheticDocumentIntelligenceCoordinator();
    this.dmAdapter = new DocumentManagementIntelligenceAdapter(this.coordinator);
    this.regulatoryAdapter = new RegulatoryLibraryIntelligenceAdapter(this.coordinator);
    this.sopAdapter = new SopKnowledgeIntelligenceAdapter(this.coordinator);
    this.registry = new SyntheticCrossModuleDocumentRegistry();
    this.searchService = new SyntheticIntelligentSearchService(this.coordinator, this.registry);
    this.comparisonService = new SyntheticCitationComparisonService(
      this.coordinator,
      this.registry
    );
  }

  public setAuditAvailable(available: boolean): void {
    this.coordinator.setAuditAvailable(available);
    this.searchService.setAuditAvailable(available);
  }

  public async ingestAndRegister(
    domain: DomainKind,
    req: DomainIngestionRequest,
    options?: { readonly isLatestActiveVersion?: boolean }
  ): Promise<DomainIngestionOutcome> {
    let outcome: DomainIngestionOutcome;
    if (domain === 'document_management') {
      outcome = await this.dmAdapter.processSyntheticDocument(req);
    } else if (domain === 'regulatory_library') {
      outcome = await this.regulatoryAdapter.ingestRegulatoryVersion(req);
    } else {
      outcome = await this.sopAdapter.ingestSopVersion(req);
    }

    if (outcome.ok && req.confidentialityLevel !== null) {
      this.registry.registerFromOutcome({
        outcome,
        confidentialityLevel: req.confidentialityLevel,
        lifecycle: req.lifecycle,
        isLatestActiveVersion: options?.isLatestActiveVersion ?? true,
      });
    }
    return outcome;
  }

  public async queryAssistantBlockedStub(params: {
    readonly question: string;
    readonly actor: SecurityGateActor | null | undefined;
    readonly airportCode: string;
    readonly documentId: string;
    readonly versionId: string;
    readonly correlationId: string;
  }): Promise<AiSynthesisResponse> {
    return this.sopAdapter.queryAssistantDeterministicStub(params);
  }

  public getGovernanceSnapshot(): SyntheticGovernanceSnapshot {
    const all = this.registry.listAll();
    const indexingReadyNotIndexedCount = all.filter(
      (e) => e.indexingEvaluation?.indexingStatus === 'ELIGIBLE_HANDOVER_READY_NOT_INDEXED'
    ).length;
    const indexingBlockedCount = all.length - indexingReadyNotIndexedCount;

    return {
      registeredVersionCount: all.length,
      ocrCandidateQueueCount: this.registry.listOcrHandoverQueue().length,
      ocrExecuted: false,
      indexed: false,
      indexingReadyNotIndexedCount,
      indexingBlockedCount,
      pptxUploadEnabled: getFormatCapability('.pptx')?.uploadEnabled === true,
      actualDocumentProcessing: 'BLOCKED',
      realScannerStatus: 'PENDING_IT_SOC_CONFIRMATION',
      productionSandboxStatus: 'PENDING_IT_SOC_CONFIRMATION',
      aiProviderStatus: 'UNCONFIGURED_BLOCKED',
      vectorDbEnabled: false,
    };
  }
}
