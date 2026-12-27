/**
 * ARFF CORE — CR-002E Increment 2
 * Isolated Synthetic Automated Test Suite: PDF-001 through PDF-030.
 *
 * Uses real pdfjs-dist@6.5.438 strictly against reproducible synthetic PDF fixtures.
 * - ZERO live Firestore mutations.
 * - ZERO live Storage mutations.
 * - ZERO company/regulatory documents.
 * - Actual document processing REMAINS BLOCKED.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  EXTRACTION_SCHEMA_VERSION,
  ExtractionError,
  evaluateExtractionKnowledgeEligibility,
  validateContentBlockSequence,
  validateOcrHandoverRequest,
  validateSourceReference,
  validateStructuredContent,
  type ExtractionSecurityContext,
  type GovernanceDocumentMetadata,
  type PdfSourceLocator,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  PDFExtractionAdapter,
  PDF_ADAPTER_ID,
  VERIFIED_PDFJS_SECURITY_CONFIG,
  getActivePdfExtractionCount,
  loadPdfJsModule,
  type PdfExtractionRequest,
} from '../server/services/pdfExtractionAdapter.ts';
import {
  buildCorruptedPdf,
  buildEmbeddedJsPdf,
  buildEmptyPagePdf,
  buildExternalResourcePdf,
  buildImageOnlyPdf,
  buildMetadataPdf,
  buildMixedTextImagePdf,
  buildMultiPageNativeTextPdf,
  buildPageLabelPdf,
  buildPasswordProtectedPdf,
  buildSinglePageNativeTextPdf,
} from './fixtures/syntheticPdfBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function makeSyntheticRequest(
  pdfBytes: Uint8Array,
  overrides: Partial<PdfExtractionRequest> = {},
  ctxOverrides: Partial<ExtractionSecurityContext> = {}
): PdfExtractionRequest {
  const hash = sha256(pdfBytes);
  const nowIso = new Date().toISOString();
  const baseCtx: ExtractionSecurityContext = {
    documentId: 'doc-syn-001',
    versionId: 'v1',
    airportCode: 'CGK',
    allowedAirportScope: ['CGK'],
    hasRequiredPermission: true,
    auditPersistenceReady: true,
    documentSecurityStatus: 'CLEAN',
    scannerProviderId: 'synthetic-test-scanner',
    authorizedScannerIds: ['synthetic-test-scanner'],
    scannerVerdict: 'CLEAN',
    scannerProvenance: 'SYNTHETIC_TEST',
    signatureUpdatedAt: nowIso,
    sourceFileSha256: hash,
    expectedFileSha256: hash,
    sourceObjectGeneration: 'gen-001',
    expectedObjectGeneration: 'gen-001',
    clearanceValid: true,
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
    ...ctxOverrides,
  };
  return {
    documentId: baseCtx.documentId,
    versionId: baseCtx.versionId,
    airportCode: baseCtx.airportCode,
    format: 'pdf',
    sourceFileSha256: hash,
    sourceFileSize: pdfBytes.byteLength,
    securityContext: baseCtx,
    auditCorrelationId: 'corr-pdf-test-001',
    pdfBytes,
    ...overrides,
  };
}

describe('CR-002E Increment 2 — PDFExtractionAdapter (PDF-001..PDF-030)', () => {
  const adapter = new PDFExtractionAdapter();

  // ---- PARSER FOUNDATION ----
  it('PDF-001: initializes pdfjs-dist@6.5.438 legacy module with verified capabilities', async () => {
    const mod = await loadPdfJsModule();
    assert.equal(typeof mod.getDocument, 'function');
    assert.equal(typeof mod.OPS, 'object');
    assert.equal(adapter.adapterId, PDF_ADAPTER_ID);
    assert.equal(adapter.supportsFormat('pdf'), true);
    assert.equal(adapter.supportsFormat('docx'), false);
    assert.equal(adapter.supportsFormat('pptx'), false);
    assert.equal(adapter.capabilities.supportsTableExtraction, false);
    assert.equal(VERIFIED_PDFJS_SECURITY_CONFIG.useWorkerFetch, false);
    assert.equal(VERIFIED_PDFJS_SECURITY_CONFIG.enableXfa, false);
    assert.equal(VERIFIED_PDFJS_SECURITY_CONFIG.disableAutoFetch, true);
  });

  it('PDF-002: extracts native text from single-page synthetic PDF', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.provenance.extractionSchemaVersion, EXTRACTION_SCHEMA_VERSION);
    assert.equal(res.provenance.extractionStatus, 'EXTRACTED');
    const fullText = res.content.contentBlocks.map((b) => b.content).join('\n');
    assert.match(fullText, /SYNTHETIC ARFF PROCEDURE DOCUMENT/);
    assert.match(fullText, /deterministic ordering/);
    assert.equal(res.diagnostics.totalPageCount, 1);
    assert.equal(res.diagnostics.successfullyProcessedPageCount, 1);
  });

  it('PDF-003: extracts native text from multi-page synthetic PDF preserving page order', async () => {
    const pdf = buildMultiPageNativeTextPdf(3);
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.provenance.extractionStatus, 'EXTRACTED');
    assert.equal(res.diagnostics.totalPageCount, 3);
    const pagesSeen = res.content.sourceReferences.map(
      (r) => (r.locator as PdfSourceLocator).physicalPageIndex
    );
    assert.equal(pagesSeen[0], 1);
    assert.ok(pagesSeen.includes(2));
    assert.equal(pagesSeen[pagesSeen.length - 1], 3);
    for (let i = 1; i < pagesSeen.length; i++) {
      assert.ok(pagesSeen[i] >= pagesSeen[i - 1], 'Pages must stay strictly non-decreasing');
    }
  });

  it('PDF-004: reports exact physical page count matching fixture', async () => {
    const pdf = buildMultiPageNativeTextPdf(4);
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.content.documentMetadata.pageCount, 4);
    assert.equal(res.diagnostics.totalPageCount, 4);
    assert.equal(res.diagnostics.pageClassifications.length, 4);
  });

  it('PDF-005: generates valid content blocks without fabricating headings or tables', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.ok(res.content.contentBlocks.length >= 1);
    assert.ok(res.content.contentBlocks.every((b) => b.blockType === 'PARAGRAPH'));
    assert.equal(res.content.headings.length, 0);
    assert.equal(res.content.tables.length, 0);
    assert.equal(res.diagnostics.tableExtractionStatus, 'DEFERRED');
  });

  it('PDF-006: validates full structured content integrity against canonical contract', async () => {
    const pdf = buildMultiPageNativeTextPdf(2);
    const req = makeSyntheticRequest(pdf);
    const res = await adapter.extractWithDiagnostics(req);
    const check = validateStructuredContent(res.content, {
      documentId: req.documentId,
      versionId: req.versionId,
      sourceFileSha256: req.sourceFileSha256,
    });
    assert.equal(check.valid, true);
    assert.equal(res.diagnostics.sourceReferenceIntegrityValid, true);
  });

  // ---- SOURCE REFERENCE ----
  it('PDF-007: records accurate 1-based physicalPageIndex on every PDF source reference', async () => {
    const pdf = buildMultiPageNativeTextPdf(3);
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    const uniquePages = new Set(
      res.content.sourceReferences.map((r) => (r.locator as PdfSourceLocator).physicalPageIndex)
    );
    assert.deepEqual([...uniquePages].sort((a, b) => a - b), [1, 2, 3]);
  });

  it('PDF-008: preserves displayed page labels (Cover / Roman / Arabic) distinct from physical index', async () => {
    const pdf = buildPageLabelPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.diagnostics.totalPageCount, 5);
    const labelsByPage = res.diagnostics.pageClassifications.map((p) => ({
      physical: p.physicalPageIndex,
      label: p.displayedPageLabel,
    }));
    assert.equal(labelsByPage[0].physical, 1);
    assert.equal(labelsByPage[0].label, 'Cover');
    assert.equal(labelsByPage[1].physical, 2);
    assert.equal(labelsByPage[1].label, 'i');
    assert.equal(labelsByPage[2].physical, 3);
    assert.equal(labelsByPage[2].label, 'ii');
    assert.equal(labelsByPage[3].physical, 4);
    assert.equal(labelsByPage[3].label, '1');
    assert.equal(labelsByPage[4].physical, 5);
    assert.equal(labelsByPage[4].label, '2');
  });

  it('PDF-009: maintains strictly increasing content block sequence order', async () => {
    const pdf = buildMultiPageNativeTextPdf(3);
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    const seqCheck = validateContentBlockSequence(res.content.contentBlocks);
    assert.equal(seqCheck.valid, true);
    res.content.contentBlocks.forEach((b, i) => assert.equal(b.sequenceOrder, i));
  });

  it('PDF-010: verifies every content block maps to a valid source reference', async () => {
    const pdf = buildPageLabelPdf();
    const req = makeSyntheticRequest(pdf);
    const res = await adapter.extractWithDiagnostics(req);
    const refMap = new Map(res.content.sourceReferences.map((r) => [r.referenceId, r]));
    for (const block of res.content.contentBlocks) {
      const ref = refMap.get(block.sourceRefId);
      assert.ok(ref, `Missing source reference for ${block.blockId}`);
      assert.equal(ref.blockId, block.blockId);
      const valid = validateSourceReference(ref, {
        documentId: req.documentId,
        versionId: req.versionId,
        sourceFileSha256: req.sourceFileSha256,
      });
      assert.equal(valid.valid, true);
    }
  });

  it('PDF-011: binds extracted identity and references to exact documentId and versionId', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const req = makeSyntheticRequest(pdf, { documentId: 'doc-ver-99', versionId: 'v4' }, {
      documentId: 'doc-ver-99',
      versionId: 'v4',
    });
    const res = await adapter.extractWithDiagnostics(req);
    assert.equal(res.identity.documentId, 'doc-ver-99');
    assert.equal(res.identity.versionId, 'v4');
    assert.ok(
      res.content.sourceReferences.every(
        (r) => r.documentId === 'doc-ver-99' && r.versionId === 'v4'
      )
    );
  });

  it('PDF-012: enforces SHA-256 binding and rejects checksum mismatch', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const wrongHash = '0'.repeat(64);
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(
            pdf,
            { sourceFileSha256: wrongHash },
            { sourceFileSha256: wrongHash, expectedFileSha256: wrongHash }
          )
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'CHECKSUM_MISMATCH'
    );
  });

  // ---- METADATA & QUALITY ----
  it('PDF-013: extracts embedded PDF metadata accurately including creator/producer diagnostics', async () => {
    const pdf = buildMetadataPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    const m = res.content.documentMetadata;
    assert.equal(m.source, 'EXTRACTED_FROM_FILE');
    assert.equal(m.embeddedTitle, 'Synthetic Embedded PDF Title');
    assert.equal(m.embeddedAuthor, 'Synthetic Author');
    assert.equal(m.subject, 'Extraction Contract Verification');
    assert.deepEqual(m.keywords, ['synthetic', 'pdf', 'test']);
    assert.equal(m.creationDate, '2026-12-01T10:15:00.000Z');
    assert.equal(m.modificationDate, '2026-12-15T12:30:00.000Z');
    assert.equal(m.pageCount, 1);
    assert.equal(res.diagnostics.technicalMetadata.creator, 'SyntheticFixtureBuilder');
    assert.equal(res.diagnostics.technicalMetadata.producer, 'ARFF-Test-Harness');
  });

  it('PDF-014: keeps missing metadata fields strictly null/empty without fabricating values', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    const m = res.content.documentMetadata;
    assert.equal(m.embeddedTitle, null);
    assert.equal(m.embeddedAuthor, null);
    assert.equal(m.subject, null);
    assert.deepEqual(m.keywords, []);
    assert.equal(m.creationDate, null);
    assert.equal(m.modificationDate, null);
    assert.equal(m.slideCount, null);
  });

  it('PDF-015: protects governance metadata from being overwritten by embedded PDF title', async () => {
    const pdf = buildMetadataPdf();
    const governance: GovernanceDocumentMetadata = {
      documentNumber: 'SYN-001',
      documentTitle: 'Official Governance Title',
      documentCategory: 'REGULATION',
      confidentialityLevel: 'L2_INTERNAL',
      documentOwner: 'ARFF-CGK',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
    };
    const res = await adapter.extractWithDiagnostics(
      makeSyntheticRequest(pdf, { governanceMetadata: governance })
    );
    assert.equal(governance.documentTitle, 'Official Governance Title');
    assert.equal(res.governanceDiscrepancies.length, 1);
    assert.equal(res.governanceDiscrepancies[0].governanceValue, 'Official Governance Title');
    assert.equal(res.governanceDiscrepancies[0].extractedValue, 'Synthetic Embedded PDF Title');
  });

  it('PDF-016: produces factual extraction quality counters with zero hardcoded 0.92 score', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.ok(res.quality.extractedCharacterCount > 40);
    assert.ok(res.quality.extractedWordCount >= 10);
    assert.equal(res.quality.extractedBlockCount, res.content.contentBlocks.length);
    assert.equal('extractionQualityScore' in res.quality, false);
    assert.equal('confidenceScore' in res.quality, false);
    assert.equal(res.diagnostics.extractionWarningCount, res.quality.extractionWarnings.length);
    assert.equal(res.diagnostics.sourceReferenceIntegrityValid, true);
  });

  it('PDF-017: detects empty page as NEEDS_REVIEW without mislabeling it as scanned image', async () => {
    const pdf = buildEmptyPagePdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.equal(res.diagnostics.emptyTextPageCount, 1);
    assert.equal(res.diagnostics.imageOnlyPageCount, 0);
    assert.equal(res.diagnostics.ocrCandidatePageCount, 0);
    assert.equal(res.diagnostics.pageClassifications[0].classification, 'EMPTY_PAGE_NEEDS_REVIEW');
    assert.equal(res.diagnostics.pageClassifications[0].reviewStatus, 'NEEDS_REVIEW');
    assert.equal(res.quality.ocrRequired, false);
  });

  // ---- OCR READINESS ----
  it('PDF-018: detects image-only page and sets OCR_REQUIRED without running OCR', async () => {
    const pdf = buildImageOnlyPdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.provenance.extractionStatus, 'OCR_REQUIRED');
    assert.equal(res.diagnostics.imageOnlyPageCount, 1);
    assert.equal(res.diagnostics.ocrCandidatePageCount, 1);
    assert.equal(res.quality.ocrRequired, true);
    assert.ok(res.content.contentBlocks.some((b) => b.blockType === 'IMAGE_PLACEHOLDER'));
    assert.ok(
      res.content.contentBlocks.some(
        (b) => b.blockType === 'OCR_REQUIRED_BLOCK' && b.ocrReason === 'IMAGE_ONLY_PDF'
      )
    );
  });

  it('PDF-019: detects mixed native text and image page accurately', async () => {
    const pdf = buildMixedTextImagePdf();
    const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.equal(res.diagnostics.mixedTextImagePageCount, 1);
    assert.equal(res.diagnostics.pageClassifications[0].classification, 'MIXED_TEXT_IMAGE');
    assert.equal(res.diagnostics.pageClassifications[0].ocrReason, 'MIXED_CONTENT_PAGE');
    assert.ok(res.content.paragraphs.length >= 1);
    assert.ok(res.quality.ocrRequired);
  });

  it('PDF-020: generates valid OCR handover request records for OCR candidate pages', async () => {
    const pdf = buildImageOnlyPdf();
    const req = makeSyntheticRequest(pdf, { requestedOcrLanguages: ['ind', 'eng'] });
    const res = await adapter.extractWithDiagnostics(req);
    assert.equal(res.diagnostics.ocrHandoverRequests.length, 1);
    const handover = res.diagnostics.ocrHandoverRequests[0];
    assert.equal(handover.processingStatus, 'OCR_REQUIRED');
    assert.deepEqual(handover.requestedLanguages, ['ind', 'eng']);
    assert.equal(validateOcrHandoverRequest(handover).valid, true);
  });

  // ---- SECURITY & ERROR HANDLING ----
  it('PDF-021: rejects corrupted PDF with sanitized FORMAT error', async () => {
    const bad = buildCorruptedPdf();
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeSyntheticRequest(bad)),
      (err: unknown) =>
        err instanceof ExtractionError &&
        err.category === 'FORMAT' &&
        err.code === 'PDF_CORRUPTED_OR_INVALID'
    );
  });

  it('PDF-022: rejects password-protected/encrypted PDF with sanitized SECURITY error', async () => {
    const encrypted = buildPasswordProtectedPdf();
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeSyntheticRequest(encrypted)),
      (err: unknown) =>
        err instanceof ExtractionError &&
        err.category === 'SECURITY' &&
        err.code === 'PDF_PASSWORD_PROTECTED'
    );
  });

  it('PDF-023: rejects invalid format, non-PDF magic bytes, and empty buffer', async () => {
    const empty = new Uint8Array(0);
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeSyntheticRequest(empty)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_EMPTY_FILE'
    );

    const notPdf = new Uint8Array(Buffer.from('HELLO PLAIN TEXT NOT A PDF', 'utf8'));
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeSyntheticRequest(notPdf)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_INVALID_HEADER'
    );

    const pdf = buildSinglePageNativeTextPdf();
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeSyntheticRequest(pdf, { format: 'docx' })),
      (err: unknown) => err instanceof ExtractionError && err.code === 'UNSUPPORTED_EXTRACTION_FORMAT'
    );
  });

  it('PDF-024: enforces maxPages, maxFileSizeBytes, maxExtractedChars, and maxContentBlocks limits', async () => {
    const manyPages = buildMultiPageNativeTextPdf(6);
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(manyPages, { limitsOverride: { maxPages: 3 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_PAGE_LIMIT_EXCEEDED'
    );

    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(manyPages, { limitsOverride: { maxFileSizeBytes: 50 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_FILE_SIZE_LIMIT_EXCEEDED'
    );

    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(manyPages, { limitsOverride: { maxExtractedChars: 20 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_CHAR_LIMIT_EXCEEDED'
    );

    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(manyPages, { limitsOverride: { maxContentBlocks: 2 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_BLOCK_LIMIT_EXCEEDED'
    );
    assert.equal(getActivePdfExtractionCount(), 0);
  });

  it('PDF-025: enforces parser timeout and AbortSignal cancellation with resource cleanup', async () => {
    const multi = buildMultiPageNativeTextPdf(3);
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(multi, {
            limitsOverride: { timeoutMs: 25 },
            __testDelayBeforePageMs: 60,
          })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_PARSER_TIMEOUT'
    );

    const ac = new AbortController();
    setTimeout(() => ac.abort(), 15);
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(multi, {
            signal: ac.signal,
            __testDelayBeforePageMs: 60,
          })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'PDF_EXTRACTION_CANCELLED'
    );
    assert.equal(getActivePdfExtractionCount(), 0);
  });

  it('PDF-026: sanitizes parser errors without leaking URLs, tokens, or raw document content', async () => {
    const secretMarker = 'SYNTHETIC_SECRET_TOKEN_XYZ123';
    const fakeGarbage = new Uint8Array(
      Buffer.from(`%PDF-1.4\nhttps://internal.example.invalid/?token=${secretMarker}\n`, 'utf8')
    );
    let caught: ExtractionError | null = null;
    try {
      await adapter.extractWithDiagnostics(makeSyntheticRequest(fakeGarbage));
    } catch (e) {
      caught = e as ExtractionError;
    }
    assert.ok(caught instanceof ExtractionError);
    assert.equal(caught.sanitizedMessage.includes(secretMarker), false);
    assert.equal(caught.sanitizedMessage.includes('internal.example.invalid'), false);
    assert.equal(caught.sanitizedMessage.includes('token='), false);
  });

  it('PDF-027: prevents external resource fetching when PDF contains external URI annotation', async () => {
    const pdf = buildExternalResourcePdf();
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('EXTERNAL_FETCH_FORBIDDEN');
    }) as typeof fetch;
    try {
      const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
      assert.equal(res.provenance.extractionStatus, 'EXTRACTED');
      assert.equal(fetchCalls, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('PDF-028: prevents embedded OpenAction JavaScript execution', async () => {
    const pdf = buildEmbeddedJsPdf();
    const g = globalThis as Record<string, unknown>;
    delete g.__ARFF_PDF_JS_EXECUTED__;
    try {
      const res = await adapter.extractWithDiagnostics(makeSyntheticRequest(pdf));
      assert.equal(res.provenance.extractionStatus, 'EXTRACTED');
      assert.equal(g.__ARFF_PDF_JS_EXECUTED__, undefined);
    } finally {
      delete g.__ARFF_PDF_JS_EXECUTED__;
    }
  });

  it('PDF-029: keeps actual document processing BLOCKED and PPTX upload disabled', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeSyntheticRequest(pdf, {}, { isActualDocument: true, allowSyntheticInIsolatedTest: false })
        ),
      (err: unknown) =>
        err instanceof ExtractionError &&
        err.category === 'SECURITY' &&
        err.code === 'EXTRACTION_SECURITY_DENIED'
    );

    const pptxCap = getFormatCapability('.pptx');
    assert.equal(pptxCap?.uploadEnabled, false);
    assert.equal(pptxCap?.processingSupported, false);
  });

  it('PDF-030: extracted PDF content is never automatically eligible/published as knowledge', async () => {
    const pdf = buildSinglePageNativeTextPdf();
    const req = makeSyntheticRequest(pdf);
    const res = await adapter.extractWithDiagnostics(req);
    const firstBlock = res.content.contentBlocks[0];
    const firstRef = res.content.sourceReferences[0];

    const eligibility = evaluateExtractionKnowledgeEligibility({
      documentId: req.documentId,
      versionId: req.versionId,
      blockId: firstBlock.blockId,
      sourceReference: firstRef,
      sourceFileSha256: req.sourceFileSha256,
      extractionOutputChecksum: res.provenance.outputChecksum,
      confidentialityLevel: 'L2_INTERNAL',
      airportCode: 'CGK',
      extractionStatus: res.provenance.extractionStatus,
      fileSecurityStatus: 'QUARANTINED',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
    });

    assert.equal(eligibility.eligible, false);
    assert.ok(eligibility.reasons.includes('SECURITY_QUARANTINED'));
    assert.ok(eligibility.reasons.includes('APPROVAL_DRAFT'));
    assert.ok(eligibility.reasons.includes('PUBLICATION_NOT_PUBLISHED'));
  });
});
