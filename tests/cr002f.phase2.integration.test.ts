/**
 * ARFF CORE — CR-002F Phase 2
 * Isolated Synthetic Document Intelligence Integration Test Suite
 * (DI-P2-001..DI-P2-020).
 *
 * Verifies integration across:
 * - Document Management adapter
 * - Regulatory Library adapter
 * - SOP & Technical Knowledge adapter
 * - Security gate, RBAC, airport scope, confidentiality, speaker notes, citations,
 *   5-dimension lifecycle separation, audit trail fail-closed, live prerequisites stop-gate.
 *
 * Non-Production · Synthetic Only · Zero New Dependencies · USD 0.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { FiveDimensionStatus } from '../shared/documentLifecycle.ts';
import type { ScanResult } from '../shared/scannerContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  DocumentManagementIntelligenceAdapter,
  RegulatoryLibraryIntelligenceAdapter,
  SopKnowledgeIntelligenceAdapter,
  SyntheticDocumentIntelligenceCoordinator,
  type DomainIngestionRequest,
} from '../server/services/documentIntelligenceIntegration.ts';
import type { SecurityGateActor } from '../server/services/unifiedSecurityGate.ts';
import {
  buildImageOnlyPdf,
  buildSyntheticPdf,
} from './fixtures/syntheticPdfBuilder.ts';
import { buildStructuredDocx } from './fixtures/syntheticDocxBuilder.ts';
import { buildRichStructuredPptx } from './fixtures/syntheticPptxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

const CGK_ACTOR: SecurityGateActor = {
  actorId: 'actor-di-cgk',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
};

const CGK_RESTRICTED_ACTOR: SecurityGateActor = {
  actorId: 'actor-di-restricted',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: true,
};

const SUB_ACTOR: SecurityGateActor = {
  actorId: 'actor-di-sub',
  role: 'arff_supervisor',
  allowedAirportScope: ['SUB'],
  hasRestrictedDocumentClearance: false,
};

const CLEAN_DRAFT_LIFECYCLE: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'NOT_STARTED',
  approvalStatus: 'DRAFT',
  validityStatus: 'NOT_VERIFIED',
  publicationStatus: 'NOT_PUBLISHED',
};

const CLEAN_PUBLISHED_ACTIVE: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'NOT_STARTED',
  approvalStatus: 'APPROVED',
  validityStatus: 'ACTIVE',
  publicationStatus: 'PUBLISHED',
};

function makeScan(
  documentId: string,
  versionId: string,
  digest: string,
  overrides: Partial<ScanResult> = {}
): ScanResult {
  const now = new Date().toISOString();
  return {
    scanId: `scan-${documentId}-${versionId}`,
    documentId,
    versionId,
    sha256Checksum: digest,
    verdict: 'CLEAN',
    scannerIdentity: 'synthetic-scanner',
    scannerVersion: '1.0.0',
    signatureVersion: '2026-12-27.1',
    signatureUpdatedAt: now,
    signatureFreshness: 'FRESH',
    provenance: 'SYNTHETIC_TEST',
    scanStartedAt: now,
    scanCompletedAt: now,
    processingDurationMs: 5,
    sanitizedErrorCode: null,
    sanitizedThreatId: null,
    auditCorrelationId: `corr-${documentId}-${versionId}`,
    ...overrides,
  };
}

function makeReq(
  bytes: Uint8Array,
  overrides: Partial<DomainIngestionRequest> = {}
): DomainIngestionRequest {
  const docId = overrides.documentId ?? 'doc-di-001';
  const verId = overrides.versionId ?? 'v1';
  const digest = sha256(bytes);
  return {
    actor: CGK_ACTOR,
    documentId: docId,
    versionId: verId,
    airportCode: 'CGK',
    format: 'pdf',
    inputBytes: bytes,
    expectedFileSha256: digest,
    confidentialityLevel: 'L2_INTERNAL',
    lifecycle: CLEAN_DRAFT_LIFECYCLE,
    scanResult: makeScan(docId, verId, digest),
    authorizedScannerIds: ['synthetic-scanner'],
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
    ...overrides,
  };
}

describe('CR-002F Phase 2 — Document Intelligence Integration (DI-P2-001..020)', () => {
  const pdfBytes = buildSyntheticPdf({
    pages: [{ lines: ['Regulasi sintetis ARFF CGK halaman satu.'] }],
  });
  const docxBytes = buildStructuredDocx();
  const pptxBytes = buildRichStructuredPptx();
  const imgPdfBytes = buildImageOnlyPdf();

  function createSuite() {
    const coordinator = new SyntheticDocumentIntelligenceCoordinator();
    return {
      coordinator,
      docAdapter: new DocumentManagementIntelligenceAdapter(coordinator),
      regAdapter: new RegulatoryLibraryIntelligenceAdapter(coordinator),
      sopAdapter: new SopKnowledgeIntelligenceAdapter(coordinator),
    };
  }

  it('DI-P2-001: integrates Document Management adapter with synthetic PDF extraction, persistence & read-back', async () => {
    const { docAdapter, coordinator } = createSuite();
    const out = await docAdapter.processSyntheticDocument(makeReq(pdfBytes, { documentId: 'dm-001' }));
    assert.equal(out.ok, true);
    assert.equal(out.domain, 'document_management');
    assert.equal(out.realScannerStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(out.productionSandboxStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(out.publishable, false);
    assert.equal(out.indexed, false);
    assert.equal(out.ocrExecuted, false);
    assert.equal(out.aiProviderCalled, false);
    assert.equal(out.qualityReport?.hardcodedQualityScore, null);
    assert.equal(out.lifecycleSnapshot?.approvalStatus, 'DRAFT');
    assert.equal(out.lifecycleSnapshot?.publicationStatus, 'NOT_PUBLISHED');

    const rb = await docAdapter.retrieveDocumentContent({
      extractionId: out.metadata!.extractionId,
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'corr-dm-rb',
    });
    assert.equal(rb.allowed, true);
    assert.equal(rb.integrityVerified, true);
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'knowledge.process' && a.result === 'SUCCESS'));
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'document.download' && a.result === 'SUCCESS'));
  });

  it('DI-P2-002: enforces default-DENY on Document Management retrieval for missing actor', async () => {
    const { docAdapter, coordinator } = createSuite();
    const out = await docAdapter.processSyntheticDocument(makeReq(pdfBytes, { documentId: 'dm-002' }));
    const denied = await docAdapter.retrieveDocumentContent({
      extractionId: out.metadata!.extractionId,
      actor: null,
      airportCode: 'CGK',
      correlationId: 'corr-dm-unauth',
    });
    assert.equal(denied.allowed, false);
    assert.ok(coordinator.getAuditTrail().some((a) => a.result === 'DENIED' && a.action === 'document.download'));
  });

  it('DI-P2-003: enforces cross-airport isolation across ingestion and retrieval (SUB vs CGK)', async () => {
    const { docAdapter } = createSuite();
    const ingestDenied = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, { documentId: 'dm-003', actor: SUB_ACTOR, airportCode: 'CGK' })
    );
    assert.equal(ingestDenied.ok, false);
    assert.ok(ingestDenied.reasons.includes('AIRPORT_SCOPE_DENIED'));

    const ok = await docAdapter.processSyntheticDocument(makeReq(pdfBytes, { documentId: 'dm-003b' }));
    const readDenied = await docAdapter.retrieveDocumentContent({
      extractionId: ok.metadata!.extractionId,
      actor: SUB_ACTOR,
      airportCode: 'SUB',
      correlationId: 'corr-dm-x',
    });
    assert.equal(readDenied.allowed, false);
  });

  it('DI-P2-004: stops actual corporate documents with stoppedByLivePrerequisite = true', async () => {
    const { docAdapter, coordinator } = createSuite();
    const digest = sha256(pdfBytes);
    const out = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, {
        documentId: 'dm-actual',
        isActualDocument: true,
        allowSyntheticInIsolatedTest: false,
        scanResult: makeScan('dm-actual', 'v1', digest, { provenance: 'REAL_SCANNER' }),
      })
    );
    assert.equal(out.ok, false);
    assert.equal(out.stoppedByLivePrerequisite, true);
    assert.equal(out.realScannerStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(out.productionSandboxStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.ok(out.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_BLOCKED'));
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'document.quarantine_blocked'));
  });

  it('DI-P2-005: blocks INFECTED and QUARANTINED documents before extraction', async () => {
    const { docAdapter } = createSuite();
    const digest = sha256(pdfBytes);
    const inf = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, {
        documentId: 'dm-inf',
        scanResult: makeScan('dm-inf', 'v1', digest, { verdict: 'INFECTED' }),
      })
    );
    const quar = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, {
        documentId: 'dm-quar',
        lifecycle: { ...CLEAN_DRAFT_LIFECYCLE, fileSecurityStatus: 'QUARANTINED' },
      })
    );
    assert.equal(inf.ok, false);
    assert.equal(quar.ok, false);
    assert.equal(inf.metadata, null);
    assert.equal(quar.metadata, null);
  });

  it('DI-P2-006: rejects unclassified (null) confidentiality fail-closed at coordinator boundary', async () => {
    const { docAdapter, coordinator } = createSuite();
    const out = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, { documentId: 'dm-null', confidentialityLevel: null })
    );
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED'));
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'knowledge.eligibility_rejected'));
  });

  it('DI-P2-007: enforces L3_RESTRICTED / L4_CONFIDENTIAL clearance on content retrieval', async () => {
    const { docAdapter } = createSuite();
    const out = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, {
        documentId: 'dm-l4',
        confidentialityLevel: 'L4_CONFIDENTIAL',
        actor: CGK_RESTRICTED_ACTOR,
      })
    );
    assert.equal(out.ok, true);
    const denied = await docAdapter.retrieveDocumentContent({
      extractionId: out.metadata!.extractionId,
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'corr-l4d',
    });
    const allowed = await docAdapter.retrieveDocumentContent({
      extractionId: out.metadata!.extractionId,
      actor: CGK_RESTRICTED_ACTOR,
      airportCode: 'CGK',
      correlationId: 'corr-l4a',
    });
    assert.equal(denied.allowed, false);
    assert.equal(allowed.allowed, true);
  });

  it('DI-P2-008: fails closed across ingestion when audit persistence is unavailable', async () => {
    const { docAdapter, coordinator } = createSuite();
    coordinator.setAuditAvailable(false);
    const out = await docAdapter.processSyntheticDocument(makeReq(pdfBytes, { documentId: 'dm-noaud' }));
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('AUDIT_PERSISTENCE_UNAVAILABLE'));
    assert.equal((await coordinator.metadataRepo.listAll()).length, 0);
  });

  it('DI-P2-009: keeps PPTX upload disabled in Document Management policy check', () => {
    const { docAdapter } = createSuite();
    assert.equal(docAdapter.getPptxUploadEnabled(), false);
    assert.equal(getFormatCapability('.pptx')?.uploadEnabled, false);
  });

  it('DI-P2-010: integrates Regulatory Library adapter with PDF ingestion and grounded citation verification', async () => {
    const { regAdapter, coordinator } = createSuite();
    const out = await regAdapter.ingestRegulatoryVersion(
      makeReq(pdfBytes, {
        documentId: 'reg-001',
        lifecycle: CLEAN_PUBLISHED_ACTIVE,
      })
    );
    assert.equal(out.ok, true);
    assert.equal(out.domain, 'regulatory_library');
    const blk = out.extraction!.content.contentBlocks[0];
    const ref = out.extraction!.content.sourceReferences.find((r) => r.referenceId === blk.sourceRefId)!;
    const cit = regAdapter.verifyRegulatoryCitation({
      extraction: out.extraction!,
      sourceReference: ref,
      blockId: blk.blockId,
      quoteText: blk.content.slice(0, 10),
      confidentialityLevel: 'L2_INTERNAL',
      lifecycle: CLEAN_PUBLISHED_ACTIVE,
      isLatestActiveVersion: true,
      actor: CGK_ACTOR,
      correlationId: 'corr-reg-cit',
    });
    assert.equal(cit.validCitation, true);
    assert.equal(cit.access.allowed, true);
    assert.equal(cit.access.historicalBadge, null);
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'regulatory.version_create'));
  });

  it('DI-P2-011: integrates Regulatory Library adapter with DOCX without fabricated page numbers', async () => {
    const { regAdapter } = createSuite();
    const out = await regAdapter.ingestRegulatoryVersion(
      makeReq(docxBytes, {
        documentId: 'reg-docx',
        format: 'docx',
        lifecycle: CLEAN_PUBLISHED_ACTIVE,
      })
    );
    assert.equal(out.ok, true);
    const ref = out.extraction!.content.sourceReferences[0];
    assert.equal(ref.locator.format, 'docx');
    assert.equal('pageNumber' in ref.locator, false);
  });

  it('DI-P2-012: rejects ungrounded Regulatory Library citation quote and audits denial', async () => {
    const { regAdapter, coordinator } = createSuite();
    const out = await regAdapter.ingestRegulatoryVersion(
      makeReq(pdfBytes, {
        documentId: 'reg-badquote',
        lifecycle: CLEAN_PUBLISHED_ACTIVE,
      })
    );
    const blk = out.extraction!.content.contentBlocks[0];
    const ref = out.extraction!.content.sourceReferences.find((r) => r.referenceId === blk.sourceRefId)!;
    const bad = regAdapter.verifyRegulatoryCitation({
      extraction: out.extraction!,
      sourceReference: ref,
      blockId: blk.blockId,
      quoteText: 'KUTIPAN FIKTIF TIDAK ADA',
      confidentialityLevel: 'L2_INTERNAL',
      lifecycle: CLEAN_PUBLISHED_ACTIVE,
      isLatestActiveVersion: true,
      actor: CGK_ACTOR,
      correlationId: 'corr-reg-bad',
    });
    assert.equal(bad.validCitation, false);
    assert.equal(bad.access.allowed, false);
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'knowledge.eligibility_rejected'));
  });

  it('DI-P2-013: enforces HISTORICAL opt-in and HISTORIS badge for superseded regulatory versions', async () => {
    const { regAdapter } = createSuite();
    const out = await regAdapter.ingestRegulatoryVersion(
      makeReq(pdfBytes, {
        documentId: 'reg-hist',
        lifecycle: { ...CLEAN_PUBLISHED_ACTIVE, validityStatus: 'SUPERSEDED' },
      })
    );
    const blk = out.extraction!.content.contentBlocks[0];
    const ref = out.extraction!.content.sourceReferences.find((r) => r.referenceId === blk.sourceRefId)!;
    const denied = regAdapter.verifyRegulatoryCitation({
      extraction: out.extraction!,
      sourceReference: ref,
      blockId: blk.blockId,
      confidentialityLevel: 'L2_INTERNAL',
      lifecycle: { ...CLEAN_PUBLISHED_ACTIVE, validityStatus: 'SUPERSEDED' },
      isLatestActiveVersion: false,
      actor: CGK_ACTOR,
      allowHistoricalAccess: false,
      correlationId: 'corr-rh-d',
    });
    const allowed = regAdapter.verifyRegulatoryCitation({
      extraction: out.extraction!,
      sourceReference: ref,
      blockId: blk.blockId,
      confidentialityLevel: 'L2_INTERNAL',
      lifecycle: { ...CLEAN_PUBLISHED_ACTIVE, validityStatus: 'SUPERSEDED' },
      isLatestActiveVersion: false,
      actor: CGK_ACTOR,
      allowHistoricalAccess: true,
      correlationId: 'corr-rh-a',
    });
    assert.equal(denied.access.allowed, false);
    assert.equal(allowed.access.allowed, true);
    assert.equal(allowed.access.historicalBadge, 'HISTORIS (SUPERSEDED)');
  });

  it('DI-P2-014: supersedes v1 upon v2 ingestion in Regulatory Library without overwriting history', async () => {
    const { regAdapter, coordinator } = createSuite();
    const pdfV2 = buildSyntheticPdf({ pages: [{ lines: ['Regulasi sintetis ARFF CGK revisi dua.'] }] });
    const v1 = await regAdapter.ingestRegulatoryVersion(
      makeReq(pdfBytes, { documentId: 'reg-ver', versionId: 'v1' })
    );
    const v2 = await regAdapter.ingestRegulatoryVersion(
      makeReq(pdfV2, { documentId: 'reg-ver', versionId: 'v2' })
    );
    assert.equal(v1.ok && v2.ok, true);
    const oldMeta = await coordinator.metadataRepo.findById(v1.metadata!.extractionId);
    assert.equal(oldMeta?.persistenceState, 'SUPERSEDED');
    assert.equal(oldMeta?.isHistorical, true);
    assert.equal((await coordinator.metadataRepo.listByDocument('reg-ver')).length, 2);
  });

  it('DI-P2-015: integrates SOP & Technical Knowledge adapter with factual quality and no auto-publish', async () => {
    const { sopAdapter, coordinator } = createSuite();
    const out = await sopAdapter.ingestSopVersion(makeReq(docxBytes, { documentId: 'sop-001', format: 'docx' }));
    assert.equal(out.ok, true);
    assert.equal(out.domain, 'sop_knowledge');
    assert.equal(out.publishable, false);
    assert.equal(out.indexed, false);
    assert.equal(out.lifecycleSnapshot?.approvalStatus, 'DRAFT');
    assert.equal(out.lifecycleSnapshot?.publicationStatus, 'NOT_PUBLISHED');
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'sop.version_create'));
  });

  it('DI-P2-016: blocks PPTX speaker notes from SOP indexing readiness even when published', async () => {
    const { sopAdapter } = createSuite();
    const out = await sopAdapter.ingestSopVersion(
      makeReq(pptxBytes, {
        documentId: 'sop-pptx',
        format: 'pptx',
        lifecycle: CLEAN_PUBLISHED_ACTIVE,
        allowSyntheticPptxInIsolatedTest: true,
      })
    );
    assert.equal(out.ok, true);
    assert.equal(out.indexingEvaluation?.indexingEligible, false);
    assert.ok(out.indexingEvaluation?.reasons.includes('SPEAKER_NOTES_INDEXING_RESTRICTED'));
  });

  it('DI-P2-017: routes image-only SOP PDF into OCR handover without executing OCR', async () => {
    const { sopAdapter } = createSuite();
    const out = await sopAdapter.ingestSopVersion(makeReq(imgPdfBytes, { documentId: 'sop-ocr' }));
    assert.equal(out.ok, true);
    assert.equal(out.ocrHandoverStatus, 'OCR_REQUIRED');
    assert.equal(out.ocrExecuted, false);
    assert.ok(out.ocrCandidates.every((c) => !c.grantsSecurityClearance && !c.ocrExecuted));
  });

  it('DI-P2-018: keeps AI Assistant deterministic stub blocked via UnconfiguredAiProvider', async () => {
    const { sopAdapter, coordinator } = createSuite();
    const resp = await sopAdapter.queryAssistantDeterministicStub({
      question: 'Berapa response time ARFF?',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      documentId: 'sop-001',
      versionId: 'v1',
      correlationId: 'corr-ai-stub',
    });
    assert.equal(resp.status, 'BLOCKED_PROVIDER_APPROVAL_REQUIRED');
    assert.ok(coordinator.getAuditTrail().some((a) => a.action === 'knowledge.query'));
  });

  it('DI-P2-019: verifies Phase 1 ISS-EXT-002 closure remains intact (zero 0.92 literal in knowledgeService)', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'server/services/knowledgeService.ts'),
      'utf8'
    );
    assert.equal(src.includes('extractionQualityScore: 0.92'), false);
    assert.ok(src.includes('evaluateStructuredTextFactualSummary'));
  });

  it('DI-P2-020: verifies strict audit correlation & RBAC role rejection across coordinator', async () => {
    const { docAdapter, coordinator } = createSuite();
    const badRole: SecurityGateActor = {
      actorId: 'actor-bad',
      role: 'unknown_role' as SecurityGateActor['role'],
      allowedAirportScope: ['CGK'],
    };
    const out = await docAdapter.processSyntheticDocument(
      makeReq(pdfBytes, {
        documentId: 'dm-badrole',
        actor: badRole,
        correlationId: 'corr-badrole-20',
      })
    );
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('ACTOR_ROLE_INVALID'));
    const entry = coordinator.getAuditTrail().find((a) => a.correlationId === 'corr-badrole-20');
    assert.ok(entry);
    assert.equal(entry?.result, 'DENIED');
  });
});
