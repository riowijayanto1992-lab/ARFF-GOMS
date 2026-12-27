/**
 * ARFF CORE — CR-002E Increment 5
 * Automated Test Matrix: Unified Security Gate, Malware Verdict Enforcement,
 * PDF/DOCX/PPTX Source Citation Engine, Confidentiality, Lifecycle & Governance
 * (SEC-CIT-001..SEC-CIT-040).
 *
 * Non-Production · Synthetic Fixtures Only · Zero New Dependencies · USD 0.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import type { FiveDimensionStatus } from '../shared/documentLifecycle.ts';
import type { ScanResult } from '../shared/scannerContract.ts';
import {
  EXTRACTION_SCHEMA_VERSION,
  type DocxSourceLocator,
  type ExtractionSecurityContext,
  type PptxSourceLocator,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import { PDFExtractionAdapter } from '../server/services/pdfExtractionAdapter.ts';
import { DOCXExtractionAdapter } from '../server/services/docxExtractionAdapter.ts';
import { PPTXExtractionAdapter } from '../server/services/pptxExtractionAdapter.ts';
import { ParserIsolationService } from '../server/services/parserIsolationService.ts';
import { ParserExecutionError } from '../server/services/parserIsolationContracts.ts';
import {
  evaluateUnifiedExtractionSecurityGate,
  type SecurityGateActor,
  type UnifiedSecurityGateInput,
} from '../server/services/unifiedSecurityGate.ts';
import {
  authorizeCitationAccess,
  evaluateCitationAndKnowledgeEligibility,
  validateCitationAgainstExtraction,
  type CitationCandidate,
} from '../server/services/sourceCitationEngine.ts';
import { SyntheticExtractionLifecycleAdapter } from '../server/services/extractionLifecycleAdapter.ts';
import { buildSyntheticPdf } from './fixtures/syntheticPdfBuilder.ts';
import { buildStructuredDocx, buildTableDocx } from './fixtures/syntheticDocxBuilder.ts';
import { buildRichStructuredPptx } from './fixtures/syntheticPptxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

const VALID_ACTOR: SecurityGateActor = {
  actorId: 'actor-syn-001',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
};

function makeScan(
  digest: string,
  overrides: Partial<ScanResult> = {}
): ScanResult {
  const now = new Date().toISOString();
  return {
    scanId: 'scan-001',
    documentId: 'doc-syn-001',
    versionId: 'v1',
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
    processingDurationMs: 12,
    sanitizedErrorCode: null,
    sanitizedThreatId: null,
    auditCorrelationId: 'corr-scan-001',
    ...overrides,
  };
}

function makeGateInput(
  bytes: Uint8Array,
  overrides: Partial<UnifiedSecurityGateInput> = {}
): UnifiedSecurityGateInput {
  const digest = sha256(bytes);
  return {
    actor: VALID_ACTOR,
    requiredPermission: 'documents.read',
    airportCode: 'CGK',
    documentId: 'doc-syn-001',
    versionId: 'v1',
    format: 'pdf',
    expectedFileSha256: digest,
    inputBytes: bytes,
    documentSecurityStatus: 'CLEAN',
    scanResult: makeScan(digest),
    authorizedScannerIds: ['synthetic-scanner'],
    auditPersistenceReady: true,
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
    parserIsolationReady: true,
    ...overrides,
  };
}

function makeExtractorCtx(
  docId: string,
  versionId: string,
  digest: string
): ExtractionSecurityContext {
  return {
    documentId: docId,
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

const CLEAN_PUBLISHED_LIFECYCLE: FiveDimensionStatus = {
  fileSecurityStatus: 'CLEAN',
  processingStatus: 'PROCESSED',
  approvalStatus: 'APPROVED',
  validityStatus: 'ACTIVE',
  publicationStatus: 'PUBLISHED',
};

describe('CR-002E Increment 5 — Security Gate & Source Citation (SEC-CIT-001..040)', () => {
  const sampleBytes = buildSyntheticPdf({
    pages: [{ lines: ['Synthetic citation verification line one.'] }],
  });
  const sampleDocx = buildStructuredDocx();
  const sampleTableDocx = buildTableDocx(false);
  const samplePptx = buildRichStructuredPptx();
  const pdfAdapter = new PDFExtractionAdapter();
  const docxAdapter = new DOCXExtractionAdapter();
  const pptxAdapter = new PPTXExtractionAdapter();
  const isolationService = new ParserIsolationService();

  // ---- AUTHORIZATION, RBAC & AIRPORT SCOPE ----
  it('SEC-CIT-001: allows valid authorized synthetic request when every security gate check passes', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(makeGateInput(sampleBytes));
    assert.equal(decision.authorized, true);
    assert.equal(decision.effectiveSecurityStatus, 'CLEAN');
    assert.equal(decision.isolatedSyntheticOnly, true);
    assert.equal(decision.productionReady, false);
    assert.equal(decision.actualDocumentAllowed, false);
  });

  it('SEC-CIT-002: denies missing actor (default-DENY)', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(makeGateInput(sampleBytes, { actor: null }));
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('ACTOR_MISSING'));
  });

  it('SEC-CIT-003: denies actor lacking required RBAC permission', () => {
    const viewer: SecurityGateActor = {
      actorId: 'actor-viewer',
      role: 'management_viewer',
      allowedAirportScope: ['CGK'],
    };
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { actor: viewer, requiredPermission: 'documents.upload' })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.some((r) => r.startsWith('RBAC_PERMISSION_DENIED:')));
  });

  it('SEC-CIT-004: denies cross-airport access outside actor allowedAirportScope', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { airportCode: 'SUB' })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('AIRPORT_SCOPE_DENIED'));
  });

  it('SEC-CIT-005: denies invalid role string', () => {
    const badActor = {
      actorId: 'actor-bad',
      role: 'super_hacker' as SecurityGateActor['role'],
      allowedAirportScope: ['CGK'],
    };
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { actor: badActor })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('ACTOR_ROLE_INVALID'));
  });

  // ---- MALWARE VERDICT ENFORCEMENT ----
  it('SEC-CIT-006: rejects missing scanner verdict fail-closed as QUARANTINED', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { scanResult: null })
    );
    assert.equal(decision.authorized, false);
    assert.equal(decision.effectiveSecurityStatus, 'QUARANTINED');
    assert.ok(decision.reasons.includes('SCAN_VERDICT_MISSING'));
  });

  it('SEC-CIT-007: rejects invalid unknown scanner verdict value', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { verdict: 'MAYBE_SAFE' as ScanResult['verdict'] }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.equal(decision.effectiveSecurityStatus, 'QUARANTINED');
    assert.ok(decision.reasons.includes('SCAN_VERDICT_INVALID'));
  });

  it('SEC-CIT-008: rejects expired/stale scanner signature verdict (>= 24h)', () => {
    const digest = sha256(sampleBytes);
    const stale = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { signatureUpdatedAt: stale }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.equal(decision.effectiveSecurityStatus, 'QUARANTINED');
    assert.ok(decision.reasons.some((r) => r.includes('SIGNATURE_STALE')));
  });

  it('SEC-CIT-009: allows aging verdict between 12h and 24h with explicit warning', () => {
    const digest = sha256(sampleBytes);
    const aging = new Date(Date.now() - 15 * 60 * 60 * 1000).toISOString();
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { signatureUpdatedAt: aging }),
      })
    );
    assert.equal(decision.authorized, true);
    assert.ok(decision.warnings.includes('SIGNATURE_AGING_WARNING'));
  });

  it('SEC-CIT-010: rejects verdict documentId mismatch', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { documentId: 'other-doc' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('VERDICT_DOCUMENT_ID_MISMATCH'));
  });

  it('SEC-CIT-011: rejects verdict versionId mismatch (prior version clearance invalid)', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        versionId: 'v2',
        scanResult: makeScan(digest, { versionId: 'v1' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('VERDICT_VERSION_ID_MISMATCH'));
  });

  it('SEC-CIT-012: rejects verdict SHA-256 mismatch and file byte hash mismatch', () => {
    const digest = sha256(sampleBytes);
    const d1 = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { sha256Checksum: 'a'.repeat(64) }),
      })
    );
    assert.equal(d1.authorized, false);
    assert.ok(d1.reasons.includes('VERDICT_SHA256_MISMATCH'));

    const d2 = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { expectedFileSha256: 'b'.repeat(64) })
    );
    assert.equal(d2.authorized, false);
    assert.ok(d2.reasons.includes('FILE_SHA256_MISMATCH'));
  });

  it('SEC-CIT-013: blocks INFECTED verdict permanently as BLOCKED', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { verdict: 'INFECTED', sanitizedThreatId: 'SYNTH-EICAR-001' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.equal(decision.effectiveSecurityStatus, 'BLOCKED');
    assert.ok(decision.reasons.includes('SCAN_VERDICT_INFECTED_BLOCKED'));
  });

  it('SEC-CIT-014: quarantines UNSCANNABLE verdict fail-closed', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { verdict: 'UNSCANNABLE' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.equal(decision.effectiveSecurityStatus, 'QUARANTINED');
    assert.ok(decision.reasons.includes('SCAN_VERDICT_UNSCANNABLE_QUARANTINED'));
  });

  it('SEC-CIT-015: fails closed on SCANNER_UNAVAILABLE, TIMEOUT, and SCAN_FAILED verdicts', () => {
    const digest = sha256(sampleBytes);
    for (const v of ['SCANNER_UNAVAILABLE', 'TIMEOUT', 'SCAN_FAILED'] as const) {
      const d = evaluateUnifiedExtractionSecurityGate(
        makeGateInput(sampleBytes, { scanResult: makeScan(digest, { verdict: v }) })
      );
      assert.equal(d.authorized, false);
      assert.equal(d.effectiveSecurityStatus, 'QUARANTINED');
      assert.ok(d.reasons.includes(`SCAN_VERDICT_FAIL_CLOSED:${v}`));
    }
  });

  it('SEC-CIT-016: rejects unauthorized scanner provider identity', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        scanResult: makeScan(digest, { scannerIdentity: 'rogue-scanner' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('SCANNER_PROVIDER_UNAUTHORIZED'));
  });

  it('SEC-CIT-017: forbids synthetic verdict from clearing actual corporate documents', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { isActualDocument: true })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('SYNTHETIC_VERDICT_FORBIDDEN_FOR_ACTUAL_DOCUMENT'));
    assert.ok(decision.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_BLOCKED'));
  });

  it('SEC-CIT-018: blocks actual documents even with CLEAN REAL_SCANNER verdict when OS sandbox is not ready', () => {
    const digest = sha256(sampleBytes);
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, {
        isActualDocument: true,
        productionSandboxReady: false,
        scanResult: makeScan(digest, { provenance: 'REAL_SCANNER' }),
      })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('PRODUCTION_OS_SANDBOX_NOT_READY'));
    assert.ok(decision.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_BLOCKED'));
  });

  it('SEC-CIT-019: fails closed when audit persistence is unavailable', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { auditPersistenceReady: false })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('AUDIT_PERSISTENCE_UNAVAILABLE'));
  });

  it('SEC-CIT-020: fails closed when parser isolation readiness is false', () => {
    const decision = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { parserIsolationReady: false })
    );
    assert.equal(decision.authorized, false);
    assert.ok(decision.reasons.includes('PARSER_ISOLATION_NOT_READY'));
  });

  // ---- SOURCE CITATION INTEGRITY (PDF, DOCX, PPTX) ----
  it('SEC-CIT-021: validates canonical PDF citation bound to page, block, version, sha256, and quote', async () => {
    const digest = sha256(sampleBytes);
    const ext = await pdfAdapter.extractWithDiagnostics({
      documentId: 'doc-pdf-c',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: sampleBytes.byteLength,
      securityContext: makeExtractorCtx('doc-pdf-c', 'v1', digest),
      auditCorrelationId: 'corr-pdf-c',
      pdfBytes: sampleBytes,
    });
    const block = ext.content.contentBlocks[0];
    const ref = ext.content.sourceReferences.find((r) => r.referenceId === block.sourceRefId)!;
    const candidate: CitationCandidate = {
      citationId: 'cit-pdf-1',
      documentId: ext.identity.documentId,
      versionId: ext.identity.versionId,
      sourceFileSha256: ext.identity.sourceFileSha256,
      blockId: block.blockId,
      sourceReference: ref,
      extractionId: ext.identity.extractionId,
      extractorIdentity: ext.provenance.extractorIdentity,
      extractorVersion: ext.provenance.extractorVersion,
      extractionSchemaVersion: ext.provenance.extractionSchemaVersion,
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      quoteText: 'Synthetic citation verification',
    };
    const outcome = validateCitationAgainstExtraction(candidate, ext);
    assert.equal(outcome.valid, true);
    assert.equal(outcome.format, 'pdf');
  });

  it('SEC-CIT-022: rejects fictitious PDF page number beyond document pageCount', async () => {
    const digest = sha256(sampleBytes);
    const ext = await pdfAdapter.extractWithDiagnostics({
      documentId: 'doc-pdf-f',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: sampleBytes.byteLength,
      securityContext: makeExtractorCtx('doc-pdf-f', 'v1', digest),
      auditCorrelationId: 'corr-pdf-f',
      pdfBytes: sampleBytes,
    });
    const block = ext.content.contentBlocks[0];
    const ref = ext.content.sourceReferences.find((r) => r.referenceId === block.sourceRefId)!;
    const outcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-pdf-fake',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: block.blockId,
        sourceReference: {
          ...ref,
          locator: { format: 'pdf', physicalPageIndex: 99, displayedPageLabel: '99', blockIndex: 0 },
        },
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(outcome.valid, false);
    assert.ok(outcome.reasons.includes('PDF_FICTITIOUS_PAGE_NUMBER'));
  });

  it('SEC-CIT-023: validates DOCX structural citation (section, headingHierarchy, paragraph, table)', async () => {
    const digest = sha256(sampleDocx);
    const ext = await docxAdapter.extractWithDiagnostics({
      documentId: 'doc-docx-c',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'docx',
      sourceFileSha256: digest,
      sourceFileSize: sampleDocx.byteLength,
      securityContext: makeExtractorCtx('doc-docx-c', 'v1', digest),
      auditCorrelationId: 'corr-docx-c',
      docxBytes: sampleDocx,
    });
    const block = ext.content.paragraphs[0];
    const ref = ext.content.sourceReferences.find((r) => r.referenceId === block.sourceRefId)!;
    const outcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-docx-1',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: block.blockId,
        sourceReference: ref,
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(outcome.valid, true);
    assert.equal(outcome.format, 'docx');
  });

  it('SEC-CIT-024: rejects fabricated DOCX pageNumber and fictitious table row index', async () => {
    const digest = sha256(sampleTableDocx);
    const ext = await docxAdapter.extractWithDiagnostics({
      documentId: 'doc-docx-tbl',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'docx',
      sourceFileSha256: digest,
      sourceFileSize: sampleTableDocx.byteLength,
      securityContext: makeExtractorCtx('doc-docx-tbl', 'v1', digest),
      auditCorrelationId: 'corr-docx-tbl',
      docxBytes: sampleTableDocx,
    });
    const cellBlock = ext.content.contentBlocks.find((b) => b.blockType === 'TABLE_CELL')!;
    const ref = ext.content.sourceReferences.find((r) => r.referenceId === cellBlock.sourceRefId)!;

    const fakePageOutcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-docx-fakepg',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: cellBlock.blockId,
        sourceReference: {
          ...ref,
          locator: { ...(ref.locator as DocxSourceLocator), pageNumber: 3 } as unknown as DocxSourceLocator,
        },
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(fakePageOutcome.valid, false);
    assert.ok(fakePageOutcome.reasons.includes('DOCX_FABRICATED_PAGE_NUMBER_FORBIDDEN'));

    const fakeRowOutcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-docx-fakerow',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: cellBlock.blockId,
        sourceReference: {
          ...ref,
          locator: { ...(ref.locator as DocxSourceLocator), tableIndex: 0, rowIndex: 99, colIndex: 0 },
        },
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(fakeRowOutcome.valid, false);
    assert.ok(fakeRowOutcome.reasons.includes('DOCX_FICTITIOUS_ROW_INDEX'));
  });

  it('SEC-CIT-025: validates PPTX visible slide citation and speaker note citation distinctly', async () => {
    const digest = sha256(samplePptx);
    const ext = await pptxAdapter.extractWithDiagnostics({
      documentId: 'doc-pptx-c',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pptx',
      sourceFileSha256: digest,
      sourceFileSize: samplePptx.byteLength,
      securityContext: makeExtractorCtx('doc-pptx-c', 'v1', digest),
      auditCorrelationId: 'corr-pptx-c',
      pptxBytes: samplePptx,
      confidentialityLevel: 'L3_RESTRICTED',
    });
    const noteBlock = ext.content.contentBlocks.find((b) => b.blockType === 'SPEAKER_NOTE')!;
    const noteRef = ext.content.sourceReferences.find((r) => r.referenceId === noteBlock.sourceRefId)!;

    const validNote = validateCitationAgainstExtraction(
      {
        citationId: 'cit-pptx-note',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: noteBlock.blockId,
        sourceReference: noteRef,
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L3_RESTRICTED',
        isSpeakerNote: true,
      },
      ext
    );
    assert.equal(validNote.valid, true);

    const misclassified = validateCitationAgainstExtraction(
      {
        citationId: 'cit-pptx-misclass',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: noteBlock.blockId,
        sourceReference: noteRef,
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L3_RESTRICTED',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(misclassified.valid, false);
    assert.ok(misclassified.reasons.includes('CITATION_SPEAKER_NOTE_MISCLASSIFIED'));
  });

  it('SEC-CIT-026: rejects fictitious PPTX slide number and ungrounded quote text', async () => {
    const digest = sha256(samplePptx);
    const ext = await pptxAdapter.extractWithDiagnostics({
      documentId: 'doc-pptx-fake',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pptx',
      sourceFileSha256: digest,
      sourceFileSize: samplePptx.byteLength,
      securityContext: makeExtractorCtx('doc-pptx-fake', 'v1', digest),
      auditCorrelationId: 'corr-pptx-fake',
      pptxBytes: samplePptx,
    });
    const textBlock = ext.content.contentBlocks.find((b) => b.blockType === 'SLIDE_TEXT')!;
    const ref = ext.content.sourceReferences.find((r) => r.referenceId === textBlock.sourceRefId)!;
    const outcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-pptx-fake',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: textBlock.blockId,
        sourceReference: {
          ...ref,
          locator: { ...(ref.locator as PptxSourceLocator), slideNumber: 55 },
        },
        extractionId: ext.identity.extractionId,
        extractorIdentity: ext.provenance.extractorIdentity,
        extractorVersion: ext.provenance.extractorVersion,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
        quoteText: 'Hallucinated clause not present in source',
      },
      ext
    );
    assert.equal(outcome.valid, false);
    assert.ok(outcome.reasons.includes('PPTX_FICTITIOUS_SLIDE_NUMBER'));
    assert.ok(outcome.reasons.includes('CITATION_QUOTE_NOT_IN_SOURCE'));
  });

  it('SEC-CIT-027: rejects orphan blockId and provenance mismatch in citation validation', async () => {
    const digest = sha256(sampleBytes);
    const ext = await pdfAdapter.extractWithDiagnostics({
      documentId: 'doc-pdf-orph',
      versionId: 'v1',
      airportCode: 'CGK',
      format: 'pdf',
      sourceFileSha256: digest,
      sourceFileSize: sampleBytes.byteLength,
      securityContext: makeExtractorCtx('doc-pdf-orph', 'v1', digest),
      auditCorrelationId: 'corr-pdf-orph',
      pdfBytes: sampleBytes,
    });
    const ref = ext.content.sourceReferences[0];
    const outcome = validateCitationAgainstExtraction(
      {
        citationId: 'cit-orph',
        documentId: ext.identity.documentId,
        versionId: ext.identity.versionId,
        sourceFileSha256: ext.identity.sourceFileSha256,
        blockId: 'nonexistent-block-id',
        sourceReference: ref,
        extractionId: 'wrong-ext-id',
        extractorIdentity: 'wrong-extractor',
        extractorVersion: '0.0',
        extractionSchemaVersion: 'old-v0',
        airportCode: 'CGK',
        confidentialityLevel: 'L2_INTERNAL',
        isSpeakerNote: false,
      },
      ext
    );
    assert.equal(outcome.valid, false);
    assert.ok(outcome.reasons.includes('CITATION_BLOCK_NOT_FOUND_IN_EXTRACTION'));
    assert.ok(outcome.reasons.includes('CITATION_EXTRACTION_ID_MISMATCH'));
    assert.ok(outcome.reasons.includes('CITATION_PROVENANCE_MISMATCH'));
    assert.ok(outcome.reasons.includes('CITATION_SCHEMA_VERSION_MISMATCH'));
  });

  // ---- CONFIDENTIALITY, ACCESS CONTROL & ELIGIBILITY ----
  it('SEC-CIT-028: enforces confidentiality inheritance and blocks unclassified null from widening', () => {
    const eNull = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      confidentialityLevel: null,
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(eNull.citationEligible, false);
    assert.equal(eNull.knowledgePublicationEligible, false);
    assert.equal(eNull.aiSourceEligible, false);
    assert.ok(eNull.reasons.includes('CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED'));

    const eL4 = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      confidentialityLevel: 'L4_CONFIDENTIAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(eL4.citationEligible, false);
    assert.equal(eL4.knowledgePublicationEligible, false);
  });

  it('SEC-CIT-029: redacts restricted content and speaker notes from unauthorized citation access', () => {
    const baseCit: CitationCandidate = {
      citationId: 'cit-red',
      documentId: 'doc-1',
      versionId: 'v1',
      sourceFileSha256: 'a'.repeat(64),
      blockId: 'blk-1',
      sourceReference: {
        referenceId: 'ref-1',
        documentId: 'doc-1',
        versionId: 'v1',
        sourceFileSha256: 'a'.repeat(64),
        blockId: 'blk-1',
        locator: { format: 'pptx', slideNumber: 1, shapeRef: 'sp-1', textBlockIndex: 0, speakerNotesRef: 'ppt/notesSlides/notesSlide1.xml#sp-1' },
      },
      extractionId: 'ext-1',
      extractorIdentity: 'pptx-ooxml-adapter',
      extractorVersion: '1',
      extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
      airportCode: 'CGK',
      confidentialityLevel: 'L4_CONFIDENTIAL',
      isSpeakerNote: true,
    };

    const denied = authorizeCitationAccess({
      citation: baseCit,
      rawText: 'TOP SECRET ARFF NOTE',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      isLatestActiveVersion: true,
      actor: VALID_ACTOR,
    });
    assert.equal(denied.allowed, false);
    assert.equal(denied.displayText?.includes('TOP SECRET'), false);

    const crossAirport = authorizeCitationAccess({
      citation: { ...baseCit, airportCode: 'DPS', isSpeakerNote: false, confidentialityLevel: 'L2_INTERNAL' },
      rawText: 'DPS INTERNAL TEXT',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      isLatestActiveVersion: true,
      actor: VALID_ACTOR,
    });
    assert.equal(crossAirport.allowed, false);
    assert.equal(crossAirport.displayText, '[REDACTED_CROSS_AIRPORT]');
  });

  it('SEC-CIT-030: denies operational citation on quarantined, blocked, or unapproved documents', () => {
    const draft = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: { ...CLEAN_PUBLISHED_LIFECYCLE, approvalStatus: 'DRAFT' },
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(draft.extracted, true);
    assert.equal(draft.citationEligible, false);

    const blocked = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: { ...CLEAN_PUBLISHED_LIFECYCLE, fileSecurityStatus: 'BLOCKED' },
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(blocked.citationEligible, false);
  });

  it('SEC-CIT-031: distinguishes superseded/archived historical citations and tags historicalOnly', () => {
    const denied = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: false,
      format: 'pdf',
      lifecycle: { ...CLEAN_PUBLISHED_LIFECYCLE, validityStatus: 'SUPERSEDED' },
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
      allowHistoricalAccess: false,
    });
    assert.equal(denied.citationEligible, false);

    const histAllowed = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: false,
      format: 'pdf',
      lifecycle: { ...CLEAN_PUBLISHED_LIFECYCLE, validityStatus: 'SUPERSEDED' },
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
      allowHistoricalAccess: true,
    });
    assert.equal(histAllowed.citationEligible, true);
    assert.equal(histAllowed.historicalOnly, true);
    assert.equal(histAllowed.knowledgePublicationEligible, false);
    assert.equal(histAllowed.aiSourceEligible, false);
  });

  it('SEC-CIT-032: blocks speaker notes from auto-publication, operational citation, and AI source', () => {
    const note = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pptx',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: true,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    assert.equal(note.citationEligible, false);
    assert.equal(note.knowledgePublicationEligible, false);
    assert.equal(note.aiSourceEligible, false);
    assert.ok(note.reasons.includes('SPEAKER_NOTES_RESTRICTED_NO_AUTO_PUBLISH'));
  });

  // ---- LIFECYCLE INTEGRATION (CR-002C 5-DIMENSION ISOLATED ADAPTER) ----
  it('SEC-CIT-033: extraction success NEVER alters approvalStatus or publicationStatus', () => {
    const lc = new SyntheticExtractionLifecycleAdapter();
    lc.registerDocument({
      documentId: 'doc-lc-1',
      versionId: 'v1',
      airportCode: 'CGK',
      initialStatus: { fileSecurityStatus: 'CLEAN' },
    });
    const res = lc.recordExtractionOutcome({
      documentId: 'doc-lc-1',
      versionId: 'v1',
      extractionId: 'ext-1',
      sha256: 'a'.repeat(64),
      extractionStatus: 'EXTRACTED',
    });
    assert.equal(res.ok, true);
    assert.equal(res.statusSnapshot.processingStatus, 'PROCESSED');
    assert.equal(res.statusSnapshot.approvalStatus, 'DRAFT');
    assert.equal(res.statusSnapshot.publicationStatus, 'NOT_PUBLISHED');
  });

  it('SEC-CIT-034: extraction failure never yields publishable or citation-eligible record', () => {
    const lc = new SyntheticExtractionLifecycleAdapter();
    lc.registerDocument({
      documentId: 'doc-lc-fail',
      versionId: 'v1',
      airportCode: 'CGK',
      initialStatus: { fileSecurityStatus: 'CLEAN' },
    });
    lc.recordExtractionOutcome({
      documentId: 'doc-lc-fail',
      versionId: 'v1',
      extractionId: 'ext-fail',
      sha256: 'a'.repeat(64),
      extractionStatus: 'FAILED',
    });
    const rec = lc.getDocument('doc-lc-fail')!.extractions.get('ext-fail')!;
    assert.equal(rec.activeForCitation, false);
    assert.equal(rec.publishable, false);
  });

  it('SEC-CIT-035: rejects duplicate extractionId and late result after timeout', () => {
    const lc = new SyntheticExtractionLifecycleAdapter();
    lc.registerDocument({
      documentId: 'doc-lc-dup',
      versionId: 'v1',
      airportCode: 'CGK',
      initialStatus: { fileSecurityStatus: 'CLEAN' },
    });
    assert.equal(
      lc.recordExtractionOutcome({
        documentId: 'doc-lc-dup',
        versionId: 'v1',
        extractionId: 'ext-dup',
        sha256: 'a'.repeat(64),
        extractionStatus: 'EXTRACTED',
      }).ok,
      true
    );
    const dup = lc.recordExtractionOutcome({
      documentId: 'doc-lc-dup',
      versionId: 'v1',
      extractionId: 'ext-dup',
      sha256: 'a'.repeat(64),
      extractionStatus: 'EXTRACTED',
    });
    assert.equal(dup.ok, false);
    assert.equal(dup.code, 'DUPLICATE_EXTRACTION_REJECTED');

    lc.markExecutionTimedOut('exec-late-1');
    const late = lc.recordExtractionOutcome({
      documentId: 'doc-lc-dup',
      versionId: 'v1',
      extractionId: 'ext-late',
      sha256: 'a'.repeat(64),
      extractionStatus: 'EXTRACTED',
      executionId: 'exec-late-1',
    });
    assert.equal(late.ok, false);
    assert.equal(late.code, 'LATE_RESULT_REJECTED');
  });

  it('SEC-CIT-036: version replacement resets clearance and invalidates prior extraction eligibility', () => {
    const lc = new SyntheticExtractionLifecycleAdapter();
    lc.registerDocument({
      documentId: 'doc-lc-ver',
      versionId: 'v1',
      airportCode: 'CGK',
      initialStatus: { fileSecurityStatus: 'CLEAN', approvalStatus: 'APPROVED', publicationStatus: 'PUBLISHED' },
    });
    lc.recordExtractionOutcome({
      documentId: 'doc-lc-ver',
      versionId: 'v1',
      extractionId: 'ext-v1',
      sha256: 'a'.repeat(64),
      extractionStatus: 'EXTRACTED',
    });
    const replaced = lc.replaceVersion('doc-lc-ver', 'v2');
    assert.equal(replaced.ok, true);
    assert.equal(replaced.statusSnapshot.fileSecurityStatus, 'QUARANTINED');
    assert.equal(replaced.statusSnapshot.approvalStatus, 'DRAFT');
    assert.equal(replaced.statusSnapshot.publicationStatus, 'NOT_PUBLISHED');
    assert.equal(lc.getDocument('doc-lc-ver')!.extractions.get('ext-v1')!.activeForCitation, false);
  });

  it('SEC-CIT-037: audit write failure fails closed without mutating lifecycle state', () => {
    const lc = new SyntheticExtractionLifecycleAdapter();
    lc.registerDocument({
      documentId: 'doc-lc-aud',
      versionId: 'v1',
      airportCode: 'CGK',
      initialStatus: { fileSecurityStatus: 'QUARANTINED' },
    });
    lc.setAuditWriteAvailable(false);
    const blocked = lc.transitionSecurity('doc-lc-aud', 'SCANNING');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.code, 'AUDIT_WRITE_FAILED_FAIL_CLOSED');
    assert.equal(lc.getDocument('doc-lc-aud')!.status.fileSecurityStatus, 'QUARANTINED');
  });

  // ---- PUBLICATION, AI SOURCE & NON-PRODUCTION POLICY ----
  it('SEC-CIT-038: enforces strict publication & AI source eligibility (format policies respected)', () => {
    const ePdf = evaluateCitationAndKnowledgeEligibility({
      extractionStatus: 'EXTRACTED',
      sourceReferenceValid: true,
      isLatestActiveVersion: true,
      format: 'pdf',
      lifecycle: CLEAN_PUBLISHED_LIFECYCLE,
      confidentialityLevel: 'L2_INTERNAL',
      isSpeakerNote: false,
      airportCode: 'CGK',
      actor: VALID_ACTOR,
    });
    // Because shared/storagePolicy.ts keeps publishable=false and aiSourceEligible=false
    assert.equal(ePdf.citationEligible, true);
    assert.equal(ePdf.knowledgePublicationEligible, false);
    assert.equal(ePdf.aiSourceEligible, false);
  });

  it('SEC-CIT-039: keeps actual document processing blocked and PPTX upload disabled', async () => {
    const cap = getFormatCapability('.pptx');
    assert.equal(cap?.uploadEnabled, false);
    assert.equal(cap?.processingSupported, false);
    assert.equal(cap?.publishable, false);
    assert.equal(cap?.aiSourceEligible, false);

    const digest = sha256(sampleBytes);
    await assert.rejects(
      () =>
        isolationService.executeIsolated({
          executionId: `exec-sec-cit-actual-${crypto.randomUUID()}`,
          parserType: 'pdf',
          documentId: 'doc-actual-blocked',
          versionId: 'v1',
          airportCode: 'CGK',
          sourceFileSha256: digest,
          inputBytes: sampleBytes,
          securityContext: {
            ...makeExtractorCtx('doc-actual-blocked', 'v1', digest),
            isActualDocument: true,
            allowSyntheticInIsolatedTest: false,
          },
          auditCorrelationId: 'corr-actual-blocked',
        }),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'EXTRACTION_SECURITY_DENIED'
    );
  });

  it('SEC-CIT-040: forbids unsafe production fallback when isolation or security fails', () => {
    assert.equal(isolationService.capabilities.productionSandboxReady, false);
    const gate = evaluateUnifiedExtractionSecurityGate(
      makeGateInput(sampleBytes, { isActualDocument: true, productionSandboxReady: false })
    );
    assert.equal(gate.authorized, false);
    assert.equal(gate.productionReady, false);
    assert.equal(gate.actualDocumentAllowed, false);
  });
});
