/**
 * ARFF CORE — CR-002F Phase 3 (Option A)
 * Advanced Synthetic Cross-Module E2E Integration Test Suite
 * (DI-P3-001..DI-P3-020).
 *
 * Verifies:
 * - Deterministic Intelligent Search across Document Management, Regulatory Library,
 *   and SOP & Technical Knowledge with zero vector DB / zero LLM calls.
 * - Dual fail-closed gates (`evaluateCitationAndKnowledgeEligibility` + `authorizeCitationAccess`).
 * - Read-only cross-version / cross-module citation comparison with exact provenance.
 * - RBAC, airport isolation, confidentiality clearance, speaker-note suppression,
 *   5-dimension lifecycle separation, historical opt-in & `HISTORIS` badge,
 *   audit fail-closed, live prerequisite stop-gate, OCR/indexing handover, and
 *   `UnconfiguredAiProvider` deterministic stub.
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
import { SyntheticAdvancedIntegrationFacade } from '../server/services/advancedSyntheticIntegration.ts';
import type { DomainIngestionRequest } from '../server/services/documentIntelligenceIntegration.ts';
import type { SecurityGateActor } from '../server/services/unifiedSecurityGate.ts';
import { buildStructuredDocx } from './fixtures/syntheticDocxBuilder.ts';
import {
  buildImageOnlyPdf,
  buildSyntheticPdf,
} from './fixtures/syntheticPdfBuilder.ts';
import { buildRichStructuredPptx } from './fixtures/syntheticPptxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

const CGK_ACTOR: SecurityGateActor = {
  actorId: 'actor-p3-cgk',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
};

const CGK_RESTRICTED_ACTOR: SecurityGateActor = {
  actorId: 'actor-p3-restricted',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: true,
};

const SUB_ACTOR: SecurityGateActor = {
  actorId: 'actor-p3-sub',
  role: 'arff_supervisor',
  allowedAirportScope: ['SUB'],
  hasRestrictedDocumentClearance: false,
};

const UNAUTHORIZED_ROLE_ACTOR: SecurityGateActor = {
  actorId: 'actor-p3-invalid-role',
  role: 'unknown_role' as SecurityGateActor['role'],
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
};

const CLEAN_PUBLISHED_ACTIVE: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'NOT_STARTED',
  approvalStatus: 'APPROVED',
  validityStatus: 'ACTIVE',
  publicationStatus: 'PUBLISHED',
};

const CLEAN_DRAFT: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'NOT_STARTED',
  approvalStatus: 'DRAFT',
  validityStatus: 'NOT_VERIFIED',
  publicationStatus: 'NOT_PUBLISHED',
};

const CLEAN_APPROVED_UNPUBLISHED: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'NOT_STARTED',
  approvalStatus: 'APPROVED',
  validityStatus: 'ACTIVE',
  publicationStatus: 'NOT_PUBLISHED',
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
    processingDurationMs: 4,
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
  const docId = overrides.documentId ?? 'p3-doc-001';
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
    lifecycle: CLEAN_PUBLISHED_ACTIVE,
    scanResult: makeScan(docId, verId, digest),
    authorizedScannerIds: ['synthetic-scanner'],
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
    ...overrides,
  };
}

describe('CR-002F Phase 3 — Advanced Synthetic Integration (DI-P3-001..020)', () => {
  const dmPdf = buildSyntheticPdf({
    pages: [{ lines: ['Prosedur inspeksi armada ARFF CGK harian dan foam tender.'] }],
  });
  const regV1Pdf = buildSyntheticPdf({
    pages: [{ lines: ['Regulasi ARFF respons waktu tiga menit runway CGK edisi lama.'] }],
  });
  const regV2Pdf = buildSyntheticPdf({
    pages: [{ lines: ['Regulasi ARFF respons waktu dua menit runway CGK edisi baru.'] }],
  });
  const sopPdf = buildSyntheticPdf({
    pages: [{ lines: ['SOP darurat foam tender komunikasi menara ATC runway CGK.'] }],
  });
  const restrictedPdf = buildSyntheticPdf({
    pages: [{ lines: ['Rahasia taktik keamanan ARFF runway CGK kode merah.'] }],
  });
  const subPdf = buildSyntheticPdf({
    pages: [{ lines: ['Prosedur ARFF bandara SUB runway foam tender lokal.'] }],
  });
  const docxBytes = buildStructuredDocx();
  const pptxBytes = buildRichStructuredPptx();
  const imgPdfBytes = buildImageOnlyPdf();

  async function seedStandardFacade(): Promise<SyntheticAdvancedIntegrationFacade> {
    const facade = new SyntheticAdvancedIntegrationFacade();
    const dmOut = await facade.ingestAndRegister(
      'document_management',
      makeReq(dmPdf, { documentId: 'dm-100', versionId: 'v1' })
    );
    assert.equal(dmOut.ok, true);

    const reg1Out = await facade.ingestAndRegister(
      'regulatory_library',
      makeReq(regV1Pdf, { documentId: 'reg-200', versionId: 'v1' })
    );
    assert.equal(reg1Out.ok, true);

    const reg2Out = await facade.ingestAndRegister(
      'regulatory_library',
      makeReq(regV2Pdf, { documentId: 'reg-200', versionId: 'v2' })
    );
    assert.equal(reg2Out.ok, true);

    const sopOut = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(sopPdf, { documentId: 'sop-300', versionId: 'v1' })
    );
    assert.equal(sopOut.ok, true);

    return facade;
  }

  it('DI-P3-001: runs deterministic Intelligent Search across DM, Regulatory, and SOP with zero vector/AI usage', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: 'ARFF CGK',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-001',
    });
    assert.equal(res.allowed, true);
    assert.equal(res.vectorDbUsed, false);
    assert.equal(res.aiProviderCalled, false);
    assert.equal(res.realScannerStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(res.productionSandboxStatus, 'PENDING_IT_SOC_CONFIRMATION');

    const domains = new Set(res.hits.map((h) => h.domain));
    assert.ok(domains.has('document_management'));
    assert.ok(domains.has('regulatory_library'));
    assert.ok(res.hits.every((h) => h.ocrExecuted === false && h.indexed === false));
    assert.ok(res.hits.every((h) => h.aiProviderCalled === false));
  });

  it('DI-P3-002: excludes SUPERSEDED regulatory v1 by default and returns only active v2', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: 'Regulasi ARFF runway',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      domains: ['regulatory_library'],
      correlationId: 'p3-srch-002',
    });
    assert.equal(res.allowed, true);
    assert.equal(res.hits.length, 1);
    assert.equal(res.hits[0].versionId, 'v2');
    assert.equal(res.hits[0].historicalBadge, null);
    assert.ok(res.suppressedCount >= 1);
  });

  it('DI-P3-003: includes SUPERSEDED regulatory v1 only when includeHistorical is true and attaches HISTORIS badge', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: 'Regulasi ARFF runway',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      domains: ['regulatory_library'],
      includeHistorical: true,
      correlationId: 'p3-srch-003',
    });
    assert.equal(res.allowed, true);
    const v1Hit = res.hits.find((h) => h.versionId === 'v1');
    const v2Hit = res.hits.find((h) => h.versionId === 'v2');
    assert.ok(v1Hit);
    assert.ok(v2Hit);
    assert.equal(v1Hit.historicalBadge, 'HISTORIS (SUPERSEDED)');
    assert.equal(v1Hit.eligibility.historicalOnly, true);
    assert.equal(v2Hit.historicalBadge, null);
  });

  it('DI-P3-004: enforces default-DENY on search for missing actor', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: 'ARFF',
      actor: null,
      airportCode: 'CGK',
      correlationId: 'p3-srch-004',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.hits.length, 0);
    assert.ok(res.reasons.includes('ACTOR_UNAUTHORIZED'));
  });

  it('DI-P3-005: enforces RBAC rejection on search for invalid role', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: 'ARFF',
      actor: UNAUTHORIZED_ROLE_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-005',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.hits.length, 0);
    assert.ok(res.reasons.includes('ACTOR_UNAUTHORIZED'));
  });

  it('DI-P3-006: enforces cross-airport isolation on search (SUB cannot query CGK and vice versa)', async () => {
    const facade = await seedStandardFacade();
    const subOut = await facade.ingestAndRegister(
      'document_management',
      makeReq(subPdf, {
        actor: SUB_ACTOR,
        documentId: 'dm-sub-001',
        airportCode: 'SUB',
      })
    );
    assert.equal(subOut.ok, true);

    const deniedCross = facade.searchService.search({
      query: 'foam tender',
      actor: SUB_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-006-deny',
    });
    assert.equal(deniedCross.allowed, false);
    assert.ok(deniedCross.reasons.includes('CROSS_AIRPORT_ACCESS_DENIED'));

    const subOnly = facade.searchService.search({
      query: 'foam tender',
      actor: SUB_ACTOR,
      airportCode: 'SUB',
      correlationId: 'p3-srch-006-sub',
    });
    assert.equal(subOnly.allowed, true);
    assert.ok(subOnly.hits.length >= 1);
    assert.ok(subOnly.hits.every((h) => h.airportCode === 'SUB'));
  });

  it('DI-P3-007: suppresses L3_RESTRICTED / L4_CONFIDENTIAL content for un-cleared actors without leaking snippets', async () => {
    const facade = await seedStandardFacade();
    const secretOut = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(restrictedPdf, {
        actor: CGK_RESTRICTED_ACTOR,
        documentId: 'sop-secret-01',
        confidentialityLevel: 'L4_CONFIDENTIAL',
      })
    );
    assert.equal(secretOut.ok, true);

    const unCleared = facade.searchService.search({
      query: 'kode merah',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-007-uncleared',
    });
    assert.equal(unCleared.allowed, true);
    assert.equal(unCleared.hits.length, 0);
    assert.ok(unCleared.suppressedCount >= 1);

    const cleared = facade.searchService.search({
      query: 'kode merah',
      actor: CGK_RESTRICTED_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-007-cleared',
    });
    assert.equal(cleared.allowed, true);
    assert.equal(cleared.hits.length, 1);
    assert.ok(cleared.hits[0].displaySnippet.includes('kode merah'));
    assert.equal(cleared.hits[0].eligibility.knowledgePublicationEligible, false);
  });

  it('DI-P3-008: suppresses DRAFT and unpublished documents from Intelligent Search', async () => {
    const facade = new SyntheticAdvancedIntegrationFacade();
    const draftPdf = buildSyntheticPdf({
      pages: [{ lines: ['Draf rahasia internal pelatihan ARFF CGK.'] }],
    });
    const out1 = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(draftPdf, { documentId: 'sop-draft', lifecycle: CLEAN_DRAFT })
    );
    assert.equal(out1.ok, true);

    const out2 = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(sopPdf, { documentId: 'sop-unpub', lifecycle: CLEAN_APPROVED_UNPUBLISHED })
    );
    assert.equal(out2.ok, true);

    const draftRes = facade.searchService.search({
      query: 'pelatihan ARFF',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-008-draft',
    });
    assert.equal(draftRes.allowed, true);
    assert.equal(draftRes.hits.length, 0);
    assert.ok(draftRes.suppressedCount >= 1);

    const pubOnlyRes = facade.searchService.search({
      query: 'foam tender',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      requirePublishedOnly: true,
      correlationId: 'p3-srch-008-pubonly',
    });
    assert.equal(pubOnlyRes.allowed, true);
    assert.equal(pubOnlyRes.hits.length, 0);
  });

  it('DI-P3-009: rejects empty search queries deterministically with audit trail entry', async () => {
    const facade = await seedStandardFacade();
    const res = facade.searchService.search({
      query: '   ! ? ',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-srch-009',
    });
    assert.equal(res.allowed, false);
    assert.ok(res.reasons.includes('EMPTY_SEARCH_QUERY'));
    const audit = facade.coordinator
      .getAuditTrail()
      .find((a) => a.correlationId === 'p3-srch-009');
    assert.ok(audit);
    assert.equal(audit.result, 'DENIED');
  });

  it('DI-P3-010: searches DOCX content with structural locator and zero fabricated page numbers', async () => {
    const facade = new SyntheticAdvancedIntegrationFacade();
    const docxOut = await facade.ingestAndRegister(
      'regulatory_library',
      makeReq(docxBytes, { documentId: 'reg-docx-01', format: 'docx' })
    );
    assert.equal(docxOut.ok, true);
    const firstBlock = docxOut.extraction!.content.contentBlocks.find(
      (b) => b.content.trim().length > 8
    );
    assert.ok(firstBlock);
    const token = firstBlock.content
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((w) => w.length >= 4);
    assert.ok(token);

    const res = facade.searchService.search({
      query: token,
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      formatFilter: 'docx',
      correlationId: 'p3-srch-010',
    });
    assert.equal(res.allowed, true);
    assert.ok(res.hits.length >= 1);
    for (const hit of res.hits) {
      assert.equal(hit.format, 'docx');
      assert.equal(hit.sourceReference.locator.format, 'docx');
      assert.equal('physicalPageIndex' in hit.sourceReference.locator, false);
    }
  });

  it('DI-P3-011: suppresses PPTX speaker notes from Intelligent Search even when published', async () => {
    const facade = new SyntheticAdvancedIntegrationFacade();
    const pptxOut = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(pptxBytes, {
        documentId: 'sop-pptx-01',
        format: 'pptx',
        allowSyntheticPptxInIsolatedTest: true,
        actor: CGK_RESTRICTED_ACTOR,
      })
    );
    assert.equal(pptxOut.ok, true);
    const noteBlock = pptxOut.extraction!.content.contentBlocks.find(
      (b) => b.blockType === 'SPEAKER_NOTE'
    );
    assert.ok(noteBlock);
    const noteToken = noteBlock.content
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((w) => w.length >= 5);
    assert.ok(noteToken);

    const res = facade.searchService.search({
      query: noteToken,
      actor: CGK_RESTRICTED_ACTOR,
      airportCode: 'CGK',
      formatFilter: 'pptx',
      correlationId: 'p3-srch-011',
    });
    assert.equal(res.allowed, true);
    assert.equal(
      res.hits.some((h) => h.blockId === noteBlock.blockId),
      false
    );
    assert.ok(res.suppressedCount >= 1);
  });

  it('DI-P3-012: compares Regulatory v1 vs v2 citations read-only with HISTORIS disclosure when opted in', async () => {
    const facade = await seedStandardFacade();
    const regV1 = facade.registry.get('reg-200', 'v1')!;
    const regV2 = facade.registry.get('reg-200', 'v2')!;
    const b1 = regV1.extraction.content.contentBlocks[0];
    const b2 = regV2.extraction.content.contentBlocks[0];

    const deniedNoOptIn = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: { documentId: 'reg-200', versionId: 'v1', blockId: b1.blockId },
      right: { documentId: 'reg-200', versionId: 'v2', blockId: b2.blockId },
      allowHistoricalAccess: false,
      correlationId: 'p3-cmp-012-deny',
    });
    assert.equal(deniedNoOptIn.ok, false);
    assert.ok(deniedNoOptIn.reasons.some((r) => r.includes('HISTORICAL_ACCESS_NOT_REQUESTED')));

    const allowedOptIn = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: { documentId: 'reg-200', versionId: 'v1', blockId: b1.blockId },
      right: { documentId: 'reg-200', versionId: 'v2', blockId: b2.blockId },
      allowHistoricalAccess: true,
      correlationId: 'p3-cmp-012-ok',
    });
    assert.equal(allowedOptIn.ok, true);
    assert.equal(allowedOptIn.readOnly, true);
    assert.equal(allowedOptIn.containsHistoricalSource, true);
    assert.equal(allowedOptIn.left.historicalBadge, 'HISTORIS (SUPERSEDED)');
    assert.equal(allowedOptIn.right.historicalBadge, null);
    assert.ok(allowedOptIn.sharedTerms.includes('regulasi'));
    assert.ok(allowedOptIn.leftOnlyTerms.includes('tiga'));
    assert.ok(allowedOptIn.rightOnlyTerms.includes('dua'));
  });

  it('DI-P3-013: compares cross-module active citations (Regulatory v2 vs SOP v1)', async () => {
    const facade = await seedStandardFacade();
    const regV2 = facade.registry.get('reg-200', 'v2')!;
    const sopV1 = facade.registry.get('sop-300', 'v1')!;

    const cmp = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: {
        documentId: 'reg-200',
        versionId: 'v2',
        blockId: regV2.extraction.content.contentBlocks[0].blockId,
      },
      right: {
        documentId: 'sop-300',
        versionId: 'v1',
        blockId: sopV1.extraction.content.contentBlocks[0].blockId,
      },
      correlationId: 'p3-cmp-013',
    });
    assert.equal(cmp.ok, true);
    assert.equal(cmp.containsHistoricalSource, false);
    assert.equal(cmp.left.domain, 'regulatory_library');
    assert.equal(cmp.right.domain, 'sop_knowledge');
    assert.ok(cmp.sharedTerms.includes('runway'));
    assert.ok(cmp.sharedTerms.includes('cgk'));
  });

  it('DI-P3-014: rejects ungrounded quote text in Citation Comparison and audits denial', async () => {
    const facade = await seedStandardFacade();
    const regV2 = facade.registry.get('reg-200', 'v2')!;
    const sopV1 = facade.registry.get('sop-300', 'v1')!;

    const cmp = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: {
        documentId: 'reg-200',
        versionId: 'v2',
        blockId: regV2.extraction.content.contentBlocks[0].blockId,
        quoteText: 'kalimat fiktif yang tidak ada dalam dokumen',
      },
      right: {
        documentId: 'sop-300',
        versionId: 'v1',
        blockId: sopV1.extraction.content.contentBlocks[0].blockId,
      },
      correlationId: 'p3-cmp-014',
    });
    assert.equal(cmp.ok, false);
    assert.equal(cmp.left.valid, false);
    assert.ok(cmp.reasons.some((r) => r.includes('CITATION_QUOTE_NOT_IN_SOURCE')));
    const audit = facade.coordinator
      .getAuditTrail()
      .find((a) => a.correlationId === 'p3-cmp-014');
    assert.ok(audit);
    assert.equal(audit.result, 'DENIED');
  });

  it('DI-P3-015: blocks cross-airport Citation Comparison between CGK and SUB', async () => {
    const facade = await seedStandardFacade();
    const subOut = await facade.ingestAndRegister(
      'document_management',
      makeReq(subPdf, {
        actor: SUB_ACTOR,
        documentId: 'dm-sub-cmp',
        airportCode: 'SUB',
      })
    );
    assert.equal(subOut.ok, true);
    const regV2 = facade.registry.get('reg-200', 'v2')!;

    const cmp = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: {
        documentId: 'reg-200',
        versionId: 'v2',
        blockId: regV2.extraction.content.contentBlocks[0].blockId,
      },
      right: {
        documentId: 'dm-sub-cmp',
        versionId: 'v1',
        blockId: subOut.extraction!.content.contentBlocks[0].blockId,
      },
      correlationId: 'p3-cmp-015',
    });
    assert.equal(cmp.ok, false);
    assert.ok(cmp.reasons.some((r) => r.includes('CROSS_AIRPORT_ACCESS_DENIED')));
  });

  it('DI-P3-016: fails closed across Search and Comparison when audit persistence is unavailable', async () => {
    const facade = await seedStandardFacade();
    const regV2 = facade.registry.get('reg-200', 'v2')!;
    const sopV1 = facade.registry.get('sop-300', 'v1')!;

    facade.setAuditAvailable(false);

    const srch = facade.searchService.search({
      query: 'ARFF',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-aud-016-srch',
    });
    assert.equal(srch.allowed, false);
    assert.ok(srch.reasons.includes('AUDIT_PERSISTENCE_UNAVAILABLE'));

    const cmp = facade.comparisonService.compare({
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      left: {
        documentId: 'reg-200',
        versionId: 'v2',
        blockId: regV2.extraction.content.contentBlocks[0].blockId,
      },
      right: {
        documentId: 'sop-300',
        versionId: 'v1',
        blockId: sopV1.extraction.content.contentBlocks[0].blockId,
      },
      correlationId: 'p3-aud-016-cmp',
    });
    assert.equal(cmp.ok, false);
    assert.ok(cmp.reasons.includes('AUDIT_PERSISTENCE_UNAVAILABLE'));
  });

  it('DI-P3-017: stops actual corporate documents before extraction and keeps PPTX upload disabled', async () => {
    const facade = new SyntheticAdvancedIntegrationFacade();
    const liveOut = await facade.ingestAndRegister(
      'document_management',
      makeReq(dmPdf, {
        documentId: 'live-doc-001',
        isActualDocument: true,
        allowSyntheticInIsolatedTest: false,
      })
    );
    assert.equal(liveOut.ok, false);
    assert.equal(liveOut.stoppedByLivePrerequisite, true);
    assert.equal(liveOut.realScannerStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(liveOut.productionSandboxStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(facade.dmAdapter.getPptxUploadEnabled(), false);
    assert.equal(facade.registry.get('live-doc-001', 'v1'), undefined);
  });

  it('DI-P3-018: exposes OCR handover queue and governance snapshot without executing OCR or indexing', async () => {
    const facade = await seedStandardFacade();
    const ocrDoc = await facade.ingestAndRegister(
      'sop_knowledge',
      makeReq(imgPdfBytes, {
        documentId: 'sop-ocr-001',
        lifecycle: CLEAN_DRAFT,
      })
    );
    assert.equal(ocrDoc.ok, true);
    assert.equal(ocrDoc.ocrExecuted, false);

    const snap = facade.getGovernanceSnapshot();
    assert.equal(snap.registeredVersionCount, 5);
    assert.ok(snap.ocrCandidateQueueCount >= 1);
    assert.equal(snap.ocrExecuted, false);
    assert.equal(snap.indexed, false);
    assert.equal(snap.pptxUploadEnabled, false);
    assert.equal(snap.actualDocumentProcessing, 'BLOCKED');
    assert.equal(snap.realScannerStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(snap.productionSandboxStatus, 'PENDING_IT_SOC_CONFIRMATION');
    assert.equal(snap.aiProviderStatus, 'UNCONFIGURED_BLOCKED');
    assert.equal(snap.vectorDbEnabled, false);
  });

  it('DI-P3-019: keeps AI Knowledge Assistant blocked via UnconfiguredAiProvider deterministic stub', async () => {
    const facade = await seedStandardFacade();
    const res = await facade.queryAssistantBlockedStub({
      question: 'Apa waktu respons ARFF CGK?',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      documentId: 'reg-200',
      versionId: 'v2',
      correlationId: 'p3-ai-019',
    });
    assert.equal(res.status, 'BLOCKED_PROVIDER_APPROVAL_REQUIRED');
    const audit = facade.coordinator
      .getAuditTrail()
      .find((a) => a.correlationId === 'p3-ai-019');
    assert.ok(audit);
    assert.equal(audit.action, 'knowledge.query');
  });

  it('DI-P3-020: confirms ISS-EXT-002 stays closed (zero hardcoded 0.92) and correlation IDs link full audit trail', async () => {
    const ksPath = path.resolve('server/services/knowledgeService.ts');
    const ksContent = fs.readFileSync(ksPath, 'utf8');
    assert.equal(ksContent.includes('0.92'), false);

    const facade = await seedStandardFacade();
    facade.searchService.search({
      query: 'ARFF',
      actor: CGK_ACTOR,
      airportCode: 'CGK',
      correlationId: 'p3-corr-final',
    });
    const trail = facade.coordinator.getAuditTrail();
    assert.ok(trail.length >= 5);
    assert.ok(trail.some((a) => a.correlationId === 'p3-corr-final'));
    assert.ok(trail.every((a) => Boolean(a.auditId && a.correlationId && a.timestamp)));
  });
});
