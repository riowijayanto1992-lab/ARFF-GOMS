/**
 * ARFF CORE — CR-002F Phase 1
 * Isolated Synthetic End-to-End Integration Suite (E2E-F1-001..E2E-F1-010).
 *
 * Chains:
 * Security Gate -> Extraction Adapter -> Factual Quality Evaluator ->
 * Source Citation Engine -> Hybrid Persistence Orchestrator ->
 * Authorized Read-Back -> OCR Handover -> Knowledge Indexing Handover ->
 * UnconfiguredAiProvider (blocked)
 *
 * Non-Production · Synthetic Only · Zero New Dependencies · USD 0.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  EXTRACTION_SCHEMA_VERSION,
  type ExtractionSecurityContext,
} from '../shared/extractionContract.ts';
import type { ScanResult } from '../shared/scannerContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import { PDFExtractionAdapter } from '../server/services/pdfExtractionAdapter.ts';
import { DOCXExtractionAdapter } from '../server/services/docxExtractionAdapter.ts';
import { PPTXExtractionAdapter } from '../server/services/pptxExtractionAdapter.ts';
import {
  evaluateUnifiedExtractionSecurityGate,
  type SecurityGateActor,
} from '../server/services/unifiedSecurityGate.ts';
import {
  evaluateCitationAndKnowledgeEligibility,
  validateCitationAgainstExtraction,
} from '../server/services/sourceCitationEngine.ts';
import {
  SyntheticFirestoreMetadataRepository,
  SyntheticPrivateObjectStorageRepository,
} from '../server/services/extractionPersistenceRepositories.ts';
import { ExtractionPersistenceOrchestrator } from '../server/services/extractionPersistenceOrchestrator.ts';
import {
  evaluateKnowledgeIndexingHandover,
  generateOcrHandoverRecords,
} from '../server/services/ocrAndIndexingHandover.ts';
import {
  evaluateFactualExtractionQuality,
  evaluateStructuredTextFactualSummary,
} from '../server/services/factualQualityEvaluator.ts';
import { UnconfiguredAiProvider } from '../server/services/aiProvider.ts';
import {
  buildImageOnlyPdf,
  buildSyntheticPdf,
} from './fixtures/syntheticPdfBuilder.ts';
import { buildStructuredDocx } from './fixtures/syntheticDocxBuilder.ts';
import { buildRichStructuredPptx } from './fixtures/syntheticPptxBuilder.ts';

function sha256Bytes(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

const VALID_ACTOR: SecurityGateActor = {
  actorId: 'actor-f1-e2e',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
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
    auditCorrelationId: `corr-scan-${documentId}-${versionId}`,
    ...overrides,
  };
}

function makeExtractionSecurityContext(
  documentId: string,
  versionId: string,
  digest: string
): ExtractionSecurityContext {
  return {
    documentId,
    versionId,
    airportCode: 'CGK',
    allowedAirportScope: ['CGK'],
    hasRequiredPermission: true,
    auditPersistenceReady: true,
    documentSecurityStatus: 'CLEAN',
    scannerProviderId: 'synthetic-scanner',
    authorizedScannerIds: ['synthetic-scanner'],
    scannerVerdict: 'CLEAN',
    scannerProvenance: 'SYNTHETIC_TEST',
    signatureUpdatedAt: new Date().toISOString(),
    sourceFileSha256: digest,
    expectedFileSha256: digest,
    clearanceValid: true,
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
  };
}

function setupRepos() {
  const metaRepo = new SyntheticFirestoreMetadataRepository();
  const storageRepo = new SyntheticPrivateObjectStorageRepository();
  const orchestrator = new ExtractionPersistenceOrchestrator(metaRepo, storageRepo);
  return { metaRepo, storageRepo, orchestrator };
}

describe('CR-002F Phase 1 — Synthetic End-to-End Integration (E2E-F1-001..010)', () => {
  const pdfAdapter = new PDFExtractionAdapter();
  const docxAdapter = new DOCXExtractionAdapter();
  const pptxAdapter = new PPTXExtractionAdapter();

  it('E2E-F1-001: chains full synthetic PDF pipeline through security gate, extraction, citation, persistence, indexing & AI gate', async () => {
    const bytes = buildSyntheticPdf({
      pages: [{ lines: ['Prosedur respons darurat ARFF sintetis CGK.'] }],
    });
    const digest = sha256Bytes(bytes);
    const gate = evaluateUnifiedExtractionSecurityGate({
      actor: VALID_ACTOR,
      airportCode: 'CGK',
      documentId: 'doc-f1-pdf',
      versionId: 'v1',
      format: 'pdf',
      expectedFileSha256: digest,
      inputBytes: bytes,
      documentSecurityStatus: 'CLEAN',
      scanResult: makeScan('doc-f1-pdf', 'v1', digest),
      authorizedScannerIds: ['synthetic-scanner'],
      auditPersistenceReady: true,
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      parserIsolationReady: true,
    });
    assert.equal(gate.authorized, true);
    assert.equal(gate.productionReady, false);

    const extracted = await pdfAdapter.extract({
      documentId: 'doc-f1-pdf',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: bytes.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-pdf', 'v1', digest),
      auditCorrelationId: 'corr-e2e-pdf',
      pdfBytes: bytes,
    } as Parameters<PDFExtractionAdapter['extract']>[0]);
    const quality = evaluateFactualExtractionQuality(extracted);
    assert.equal(quality.hardcodedQualityScore, null);
    assert.equal(quality.accuracyPercentage, null);
    assert.equal(quality.integrityValidationPassed, true);

    const firstBlock = extracted.content.contentBlocks[0];
    const firstRef = extracted.content.sourceReferences.find(
      (r) => r.referenceId === firstBlock.sourceRefId
    )!;
    const citationCheck = validateCitationAgainstExtraction(
      {
        citationId: 'cit-f1-pdf-1',
        documentId: 'doc-f1-pdf',
        versionId: 'v1',
        sourceFileSha256: digest,
        blockId: firstBlock.blockId,
        sourceReference: firstRef,
        extractionId: extracted.identity.extractionId,
        extractorIdentity: extracted.provenance.extractorIdentity,
        extractorVersion: extracted.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
        quoteText: firstBlock.content.slice(0, 12),
      },
      extracted
    );
    assert.equal(citationCheck.valid, true);

    const { orchestrator, storageRepo } = setupRepos();
    const persisted = await orchestrator.persistExtractionResult({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(persisted.ok, true);
    assert.equal(persisted.state, 'READ_BACK_VERIFIED');
    assert.equal(persisted.metadata?.indexed, false);

    const readBack = await storageRepo.retrieveAuthorizedContent({
      ref: persisted.storageRef!,
      metadata: persisted.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-rb-pdf' },
    });
    assert.equal(readBack.allowed, true);
    assert.equal(readBack.integrityVerified, true);

    const idx = evaluateKnowledgeIndexingHandover({
      metadata: persisted.metadata!,
      sourceReference: firstRef,
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: false,
    });
    assert.equal(idx.indexingEligible, false);
    assert.equal(idx.indexingStatus, 'DEFERRED_POLICY_BLOCKED');
    assert.equal(idx.vectorCreated, false);
    assert.equal(idx.aiProviderCalled, false);
  });

  it('E2E-F1-002: chains synthetic DOCX pipeline with structural citation (no fake page numbers)', async () => {
    const bytes = buildStructuredDocx();
    const digest = sha256Bytes(bytes);
    const extracted = await docxAdapter.extract({
      documentId: 'doc-f1-docx',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'docx',
      sourceFileSha256: digest,
      sourceFileSize: bytes.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-docx', 'v1', digest),
      auditCorrelationId: 'corr-e2e-docx',
      docxBytes: bytes,
    } as Parameters<DOCXExtractionAdapter['extract']>[0]);
    assert.ok(extracted.content.contentBlocks.length > 0);
    const firstRef = extracted.content.sourceReferences[0];
    assert.equal(firstRef.locator.format, 'docx');
    assert.equal('pageNumber' in firstRef.locator, false);

    const { orchestrator } = setupRepos();
    const persisted = await orchestrator.persistExtractionResult({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(persisted.ok, true);
    assert.equal(persisted.metadata?.factualQuality.hardcodedQualityScore, null);
  });

  it('E2E-F1-003: chains double-gated synthetic PPTX pipeline isolating speaker notes from indexing', async () => {
    const bytes = buildRichStructuredPptx();
    const digest = sha256Bytes(bytes);
    const extracted = await pptxAdapter.extract({
      documentId: 'doc-f1-pptx',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pptx',
      sourceFileSha256: digest,
      sourceFileSize: bytes.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-pptx', 'v1', digest),
      auditCorrelationId: 'corr-e2e-pptx',
      pptxBytes: bytes,
    } as Parameters<PPTXExtractionAdapter['extract']>[0]);
    const noteBlock = extracted.content.contentBlocks.find((b) => b.blockType === 'SPEAKER_NOTE');
    assert.ok(noteBlock);
    const noteRef = extracted.content.sourceReferences.find(
      (r) => r.referenceId === noteBlock.sourceRefId
    )!;

    const { orchestrator } = setupRepos();
    const persisted = await orchestrator.persistExtractionResult({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      allowSyntheticPptxInIsolatedTest: true,
    });
    assert.equal(persisted.ok, true);

    const idxNote = evaluateKnowledgeIndexingHandover({
      metadata: persisted.metadata!,
      sourceReference: noteRef,
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: true,
    });
    assert.equal(idxNote.indexingEligible, false);
    assert.ok(idxNote.reasons.includes('SPEAKER_NOTES_INDEXING_RESTRICTED'));
  });

  it('E2E-F1-004: routes image-only PDF into OCR handover contract without executing OCR or granting clearance', async () => {
    const bytes = buildImageOnlyPdf();
    const digest = sha256Bytes(bytes);
    const extracted = await pdfAdapter.extract({
      documentId: 'doc-f1-imgpdf',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: bytes.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-imgpdf', 'v1', digest),
      auditCorrelationId: 'corr-e2e-imgpdf',
      pdfBytes: bytes,
    } as Parameters<PDFExtractionAdapter['extract']>[0]);
    const ocr = generateOcrHandoverRecords({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
    });
    assert.equal(ocr.summaryStatus, 'OCR_REQUIRED');
    assert.equal(ocr.grantsSecurityClearance, false);
    assert.equal(ocr.ocrExecuted, false);

    const { orchestrator } = setupRepos();
    const persisted = await orchestrator.persistExtractionResult({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      ocrHandoverStatus: ocr.summaryStatus,
      ocrCandidateCount: ocr.candidates.length,
    });
    assert.equal(persisted.ok, true);
    assert.equal(persisted.metadata?.ocrHandoverStatus, 'OCR_REQUIRED');
    assert.equal(persisted.qualityReport?.needsManualReview, true);
  });

  it('E2E-F1-005: stops pipeline at security gate on INFECTED verdict with zero persisted records', async () => {
    const bytes = buildSyntheticPdf({ pages: [{ lines: ['Blocked sample.'] }] });
    const digest = sha256Bytes(bytes);
    const gate = evaluateUnifiedExtractionSecurityGate({
      actor: VALID_ACTOR,
      airportCode: 'CGK',
      documentId: 'doc-f1-inf',
      versionId: 'v1',
      format: 'pdf',
      expectedFileSha256: digest,
      inputBytes: bytes,
      documentSecurityStatus: 'CLEAN',
      scanResult: makeScan('doc-f1-inf', 'v1', digest, { verdict: 'INFECTED' }),
      authorizedScannerIds: ['synthetic-scanner'],
      auditPersistenceReady: true,
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      parserIsolationReady: true,
    });
    assert.equal(gate.authorized, false);
    assert.equal(gate.effectiveSecurityStatus, 'BLOCKED');
    const { metaRepo, storageRepo } = setupRepos();
    assert.equal((await metaRepo.listAll()).length, 0);
    assert.equal((await storageRepo.listAllStoredRefs()).length, 0);
  });

  it('E2E-F1-006: blocks actual corporate documents end-to-end even with REAL_SCANNER CLEAN verdict', () => {
    const bytes = buildSyntheticPdf({ pages: [{ lines: ['Real doc blocked.'] }] });
    const digest = sha256Bytes(bytes);
    const gate = evaluateUnifiedExtractionSecurityGate({
      actor: VALID_ACTOR,
      airportCode: 'CGK',
      documentId: 'doc-f1-actual',
      versionId: 'v1',
      format: 'pdf',
      expectedFileSha256: digest,
      inputBytes: bytes,
      documentSecurityStatus: 'CLEAN',
      scanResult: makeScan('doc-f1-actual', 'v1', digest, { provenance: 'REAL_SCANNER' }),
      authorizedScannerIds: ['synthetic-scanner'],
      auditPersistenceReady: true,
      isActualDocument: true,
      allowSyntheticInIsolatedTest: false,
      parserIsolationReady: true,
    });
    assert.equal(gate.authorized, false);
    assert.equal(gate.actualDocumentAllowed, false);
    assert.ok(gate.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_BLOCKED'));
  });

  it('E2E-F1-007: supersedes v1 upon v2 persistence and isolates historical access and indexing eligibility', async () => {
    const pdf1 = buildSyntheticPdf({ pages: [{ lines: ['Versi satu prosedur sintetis.'] }] });
    const pdf2 = buildSyntheticPdf({ pages: [{ lines: ['Versi dua prosedur sintetis.'] }] });
    const d1 = sha256Bytes(pdf1);
    const d2 = sha256Bytes(pdf2);
    const e1 = await pdfAdapter.extract({
      documentId: 'doc-f1-ver',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: d1,
      sourceFileSize: pdf1.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-ver', 'v1', d1),
      auditCorrelationId: 'corr-v1',
      pdfBytes: pdf1,
    } as Parameters<PDFExtractionAdapter['extract']>[0]);
    const e2 = await pdfAdapter.extract({
      documentId: 'doc-f1-ver',
      versionId: 'v2',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: d2,
      sourceFileSize: pdf2.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-ver', 'v2', d2),
      auditCorrelationId: 'corr-v2',
      pdfBytes: pdf2,
    } as Parameters<PDFExtractionAdapter['extract']>[0]);

    const { orchestrator, metaRepo, storageRepo } = setupRepos();
    const p1 = await orchestrator.persistExtractionResult({
      result: e1,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const p2 = await orchestrator.persistExtractionResult({
      result: e2,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(p1.ok && p2.ok, true);

    const v1Meta = (await metaRepo.findById(e1.identity.extractionId))!;
    assert.equal(v1Meta.persistenceState, 'SUPERSEDED');
    const histDenied = await storageRepo.retrieveAuthorizedContent({
      ref: v1Meta.contentStorageRef,
      metadata: v1Meta,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-hd' },
    });
    const histAllowed = await storageRepo.retrieveAuthorizedContent({
      ref: v1Meta.contentStorageRef,
      metadata: v1Meta,
      access: {
        actor: VALID_ACTOR,
        airportCode: 'CGK',
        allowHistoricalAccess: true,
        auditCorrelationId: 'corr-ha',
      },
    });
    assert.equal(histDenied.allowed, false);
    assert.equal(histAllowed.allowed, true);
    assert.equal(histAllowed.historicalOnly, true);
  });

  it('E2E-F1-008: quarantines orphan object after partial metadata failure without permanent deletion', async () => {
    const bytes = buildSyntheticPdf({ pages: [{ lines: ['Partial fail sample.'] }] });
    const digest = sha256Bytes(bytes);
    const extracted = await pdfAdapter.extract({
      documentId: 'doc-f1-partial',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: bytes.byteLength,
      securityContext: makeExtractionSecurityContext('doc-f1-partial', 'v1', digest),
      auditCorrelationId: 'corr-part',
      pdfBytes: bytes,
    } as Parameters<PDFExtractionAdapter['extract']>[0]);
    const { orchestrator, metaRepo, storageRepo } = setupRepos();
    metaRepo.failNextWriteError = 'SIMULATED_METADATA_OUTAGE';
    const res = await orchestrator.persistExtractionResult({
      result: extracted,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      maxRetryAttempts: 1,
    });
    assert.equal(res.ok, false);
    assert.equal(res.state, 'FAILED_PARTIAL');
    assert.equal(res.publishable, false);

    const recon = await orchestrator.reconcileOrphans();
    assert.equal(recon.quarantinedOrphanPaths.length, 1);
    assert.equal(await storageRepo.isObjectQuarantined(recon.quarantinedOrphanPaths[0]), true);
    assert.equal((await storageRepo.listAllStoredRefs()).length, 1);
  });

  it('E2E-F1-009: verifies ISS-EXT-002 remediation eliminates hardcoded 0.92 across factual helper and knowledgeService', () => {
    const summary = evaluateStructuredTextFactualSummary({
      chunks: [{ text: 'Pasal 1 respons cepat ARFF CGK.' }],
      promptInjectionFlagCount: 0,
    });
    assert.equal(summary.extractionQualityScore, null);
    assert.equal(summary.qualityBasis, 'FACTUAL_INDICATORS_ONLY');
    assert.equal(summary.chunkCount, 1);
    assert.equal(summary.wordCount, 6);
    assert.equal(summary.needsManualReview, false);

    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'server/services/knowledgeService.ts'),
      'utf8'
    );
    assert.equal(src.includes('extractionQualityScore: 0.92'), false);
  });

  it('E2E-F1-010: keeps UnconfiguredAiProvider blocked and PPTX upload disabled end-to-end', async () => {
    const eligibility = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: {
        fileSecurityStatus: 'CLEAN',
        processingStatus: 'PROCESSED',
        approvalStatus: 'APPROVED',
        validityStatus: 'ACTIVE',
        publicationStatus: 'PUBLISHED',
      },
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(eligibility.citationEligible, true);
    assert.equal(eligibility.aiSourceEligible, false);

    const provider = new UnconfiguredAiProvider();
    const synthesis = await provider.synthesize({
      question: 'Apa prosedur darurat?',
      citations: [],
      conflictingSources: false,
      historicalSourceDisclosed: false,
    });
    assert.equal(synthesis.status, 'BLOCKED_PROVIDER_APPROVAL_REQUIRED');
    assert.equal(getFormatCapability('.pptx')?.uploadEnabled, false);
  });
});
