/**
 * ARFF CORE — CR-002E Increment 3
 * Isolated Synthetic Automated Test Suite: DOCX-001 through DOCX-036.
 *
 * Uses real yauzl@3.4.0 streaming ZIP + fast-xml-parser@5.12.2 strictly against
 * reproducible synthetic DOCX fixtures.
 * - ZERO live Firestore/Storage mutations.
 * - ZERO company/regulatory documents or real malware.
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
  validateSourceReference,
  validateStructuredContent,
  type DocxSourceLocator,
  type ExtractionSecurityContext,
  type GovernanceDocumentMetadata,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  DOCXExtractionAdapter,
  DOCX_ADAPTER_ID,
  getActiveDocxExtractionCount,
  type DocxExtractionRequest,
} from '../server/services/docxExtractionAdapter.ts';
import {
  buildBasicDocx,
  buildStructuredDocx,
  buildTableDocx,
  buildZipBuffer,
} from './fixtures/syntheticDocxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function makeDocxRequest(
  docxBytes: Uint8Array,
  overrides: Partial<DocxExtractionRequest> = {},
  ctxOverrides: Partial<ExtractionSecurityContext> = {}
): DocxExtractionRequest {
  const hash = sha256(docxBytes);
  const baseCtx: ExtractionSecurityContext = {
    documentId: 'doc-docx-001',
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
    signatureUpdatedAt: new Date().toISOString(),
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
    format: 'docx',
    sourceFileSha256: hash,
    sourceFileSize: docxBytes.byteLength,
    securityContext: baseCtx,
    auditCorrelationId: 'corr-docx-test-001',
    docxBytes,
    ...overrides,
  };
}

describe('CR-002E Increment 3 — DOCXExtractionAdapter (DOCX-001..DOCX-036)', () => {
  const adapter = new DOCXExtractionAdapter();

  // ---- PARSER FOUNDATION ----
  it('DOCX-001: initializes adapter with verified capabilities and no page locator claims', () => {
    assert.equal(adapter.adapterId, DOCX_ADAPTER_ID);
    assert.equal(adapter.supportsFormat('docx'), true);
    assert.equal(adapter.supportsFormat('pdf'), false);
    assert.equal(adapter.supportsFormat('pptx'), false);
    assert.equal(adapter.capabilities.supportsPageLocator, false);
    assert.equal(adapter.capabilities.supportsHeadingHierarchy, true);
    assert.equal(adapter.capabilities.supportsTableExtraction, true);
  });

  it('DOCX-002: parses valid OOXML package and rejects incomplete OOXML package', async () => {
    const valid = buildBasicDocx({ compress: true });
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(valid));
    assert.equal(res.provenance.extractionSchemaVersion, EXTRACTION_SCHEMA_VERSION);
    assert.equal(res.provenance.extractionStatus, 'EXTRACTED');

    const incomplete = buildZipBuffer([{ name: 'word/document.xml', data: '<w:document/>' }]);
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(incomplete)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'DOCX_INVALID_OOXML_PACKAGE'
    );
  });

  it('DOCX-003: extracts paragraphs accurately in source order', async () => {
    const docx = buildBasicDocx({});
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const texts = res.content.paragraphs.map((p) => p.content);
    assert.deepEqual(texts, ['Synthetic DOCX paragraph one.', 'Synthetic DOCX paragraph two.']);
    assert.equal(res.diagnostics.paragraphCount, 2);
  });

  it('DOCX-004: extracts heading hierarchy strictly from styles without inventing headings', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const headings = res.content.headings.map((h) => ({
      level: h.blockType === 'HEADING' ? h.headingLevel : 0,
      text: h.content,
    }));
    assert.deepEqual(headings, [
      { level: 1, text: 'Scope and Purpose' },
      { level: 2, text: 'Operational Checks' },
      { level: 1, text: 'Section Two Heading' },
    ]);
    assert.equal(res.diagnostics.headingCount, 3);
  });

  it('DOCX-005: builds section structure across w:sectPr boundaries', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    assert.ok(res.content.sections.length >= 2);
    assert.equal(res.diagnostics.sectionCount, res.content.sections.length);
  });

  it('DOCX-006: extracts ordered list items via numbering.xml numFmt', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const ordered = res.content.contentBlocks.filter(
      (b) => b.blockType === 'LIST' && b.ordered === true
    );
    assert.deepEqual(
      ordered.map((b) => b.content),
      ['First ordered step', 'Second ordered step']
    );
  });

  it('DOCX-007: extracts unordered bullet list items via numbering.xml numFmt', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const bullets = res.content.contentBlocks.filter(
      (b) => b.blockType === 'LIST' && b.ordered === false
    );
    assert.deepEqual(
      bullets.map((b) => b.content),
      ['Bullet item alpha']
    );
  });

  it('DOCX-008: preserves strictly increasing content block sequencing', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    assert.equal(validateContentBlockSequence(res.content.contentBlocks).valid, true);
    res.content.contentBlocks.forEach((b, idx) => assert.equal(b.sequenceOrder, idx));
  });

  // ---- TABLE & METADATA ----
  it('DOCX-009: extracts TABLE and TABLE_CELL blocks preserving structure', async () => {
    const docx = buildTableDocx(false);
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    assert.equal(res.content.tables.length, 1);
    assert.equal(res.content.tables[0].rowCount, 2);
    assert.equal(res.content.tables[0].columnCount, 2);
    assert.equal(res.diagnostics.tableCount, 1);
    assert.equal(res.diagnostics.tableCellCount, 4);
    const cells = res.content.contentBlocks.filter((b) => b.blockType === 'TABLE_CELL');
    assert.deepEqual(
      cells.map((c) => c.content),
      ['Unit', 'Status', 'Alpha', 'Ready']
    );
  });

  it('DOCX-010: binds row/col/table indices and parentBlockId on TABLE_CELL blocks', async () => {
    const docx = buildTableDocx(false);
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const tableBlock = res.content.contentBlocks.find((b) => b.blockType === 'TABLE');
    assert.ok(tableBlock);
    const cells = res.content.contentBlocks.filter((b) => b.blockType === 'TABLE_CELL');
    const refMap = new Map(res.content.sourceReferences.map((r) => [r.referenceId, r]));
    for (const c of cells) {
      assert.equal(c.parentBlockId, tableBlock.blockId);
      const loc = refMap.get(c.sourceRefId)?.locator as DocxSourceLocator;
      assert.equal(loc.tableIndex, 0);
      assert.equal(typeof loc.rowIndex, 'number');
      assert.equal(typeof loc.colIndex, 'number');
    }
  });

  it('DOCX-011: detects horizontal/vertical merged cells without duplicating cell text and marks PARTIAL', async () => {
    const docx = buildTableDocx(true);
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.ok(res.quality.extractionWarnings.some((w) => w.includes('MERGED_CELL_HORIZONTAL')));
    assert.ok(res.quality.extractionWarnings.some((w) => w.includes('MERGED_CELL_VERTICAL')));
    const bannerMatches = res.content.contentBlocks.filter((b) => b.content === 'Merged Banner');
    assert.equal(bannerMatches.length, 1);
  });

  it('DOCX-012: extracts header content with part=header locator', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const header = res.content.contentBlocks.find((b) => b.blockType === 'HEADER');
    assert.ok(header);
    assert.equal(header.content, 'SYNTHETIC HEADER');
    assert.equal(res.diagnostics.headerCount, 1);
    const ref = res.content.sourceReferences.find((r) => r.referenceId === header.sourceRefId);
    assert.equal((ref?.locator as DocxSourceLocator).part, 'header');
  });

  it('DOCX-013: extracts footer content with part=footer locator', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const footer = res.content.contentBlocks.find((b) => b.blockType === 'FOOTER');
    assert.ok(footer);
    assert.equal(footer.content, 'SYNTHETIC FOOTER');
    assert.equal(res.diagnostics.footerCount, 1);
    const ref = res.content.sourceReferences.find((r) => r.referenceId === footer.sourceRefId);
    assert.equal((ref?.locator as DocxSourceLocator).part, 'footer');
  });

  it('DOCX-014: extracts embedded core.xml and app.xml metadata faithfully with pageCount=null', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const m = res.content.documentMetadata;
    assert.equal(m.source, 'EXTRACTED_FROM_FILE');
    assert.equal(m.embeddedTitle, 'Synthetic Core Title');
    assert.equal(m.embeddedAuthor, 'Synthetic Author');
    assert.equal(m.subject, 'OOXML Extraction Test');
    assert.deepEqual(m.keywords, ['docx', 'synthetic', 'test']);
    assert.equal(m.language, 'en-US');
    assert.equal(m.pageCount, null);
    assert.equal(res.diagnostics.technicalMetadata.description, 'Non-production synthetic fixture');
    assert.equal(res.diagnostics.technicalMetadata.lastModifiedBy, 'Synthetic Reviewer');
    assert.equal(res.diagnostics.technicalMetadata.revision, '3');
    assert.equal(res.diagnostics.technicalMetadata.applicationName, 'SyntheticDocxBuilder');
  });

  it('DOCX-015: protects governance metadata from overwrite and reports title discrepancy', async () => {
    const docx = buildStructuredDocx();
    const governance: GovernanceDocumentMetadata = {
      documentNumber: 'DOCX-SYN-01',
      documentTitle: 'Official Library Title',
      documentCategory: 'SOP',
      confidentialityLevel: 'L2_INTERNAL',
      documentOwner: 'ARFF-CGK',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
    };
    const res = await adapter.extractWithDiagnostics(
      makeDocxRequest(docx, { governanceMetadata: governance })
    );
    assert.equal(governance.documentTitle, 'Official Library Title');
    assert.equal(res.governanceDiscrepancies.length, 1);
    assert.equal(res.governanceDiscrepancies[0].extractedValue, 'Synthetic Core Title');
  });

  // ---- SOURCE REFERENCE ----
  it('DOCX-016: generates valid paragraph locator with headingHierarchy context', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const intro = res.content.paragraphs.find((p) =>
      p.content.includes('Introductory paragraph')
    );
    assert.ok(intro);
    const ref = res.content.sourceReferences.find((r) => r.referenceId === intro.sourceRefId);
    const loc = ref?.locator as DocxSourceLocator;
    assert.equal(loc.format, 'docx');
    assert.deepEqual(loc.headingHierarchy, ['Scope and Purpose']);
    assert.equal(loc.part, 'body');
  });

  it('DOCX-017: generates accurate sectionIndex across multiple document sections', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    const p2 = res.content.paragraphs.find((p) => p.content.includes('section two'));
    assert.ok(p2);
    const ref = res.content.sourceReferences.find((r) => r.referenceId === p2.sourceRefId);
    assert.equal((ref?.locator as DocxSourceLocator).sectionIndex, 1);
  });

  it('DOCX-018: validates structured content integrity including all table locators', async () => {
    const docx = buildTableDocx(false);
    const req = makeDocxRequest(docx);
    const res = await adapter.extractWithDiagnostics(req);
    assert.equal(
      validateStructuredContent(res.content, {
        documentId: req.documentId,
        versionId: req.versionId,
        sourceFileSha256: req.sourceFileSha256,
      }).valid,
      true
    );
  });

  it('DOCX-019: binds identity and all references to documentId and versionId', async () => {
    const docx = buildBasicDocx({});
    const req = makeDocxRequest(
      docx,
      { documentId: 'docx-ver-42', versionId: 'v7' },
      { documentId: 'docx-ver-42', versionId: 'v7' }
    );
    const res = await adapter.extractWithDiagnostics(req);
    assert.equal(res.identity.documentId, 'docx-ver-42');
    assert.equal(res.identity.versionId, 'v7');
    assert.ok(
      res.content.sourceReferences.every(
        (r) => r.documentId === 'docx-ver-42' && r.versionId === 'v7'
      )
    );
  });

  it('DOCX-020: enforces SHA-256 binding and rejects mismatch', async () => {
    const docx = buildBasicDocx({});
    const badHash = 'f'.repeat(64);
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(
            docx,
            { sourceFileSha256: badHash },
            { sourceFileSha256: badHash, expectedFileSha256: badHash }
          )
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'CHECKSUM_MISMATCH'
    );
  });

  it('DOCX-021: never emits fictitious pageNumber or physicalPageIndex on DOCX locators', async () => {
    const docx = buildStructuredDocx();
    const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
    for (const ref of res.content.sourceReferences) {
      assert.equal('pageNumber' in ref.locator, false);
      assert.equal('physicalPageIndex' in ref.locator, false);
      assert.equal(validateSourceReference(ref).valid, true);
    }
    assert.equal('extractionQualityScore' in res.quality, false);
  });

  // ---- ZIP SECURITY ----
  it('DOCX-022: rejects corrupted ZIP and non-ZIP header cleanly', async () => {
    const badMagic = new Uint8Array(Buffer.from('NOT_A_ZIP_FILE_CONTENT', 'utf8'));
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(badMagic)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'DOCX_INVALID_ZIP_HEADER'
    );

    const corruptZip = new Uint8Array(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0xde, 0xad, 0xbe, 0xef]));
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(corruptZip)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'DOCX_CORRUPTED_ZIP'
    );
  });

  it('DOCX-023: enforces archive entry count limit', async () => {
    const docx = buildBasicDocx({
      extraEntries: [
        { name: 'customXml/item1.xml', data: '<a/>' },
        { name: 'customXml/item2.xml', data: '<b/>' },
      ],
    });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(docx, { limitsOverride: { maxArchiveEntryCount: 3 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'ZIP_ENTRY_LIMIT_EXCEEDED'
    );
  });

  it('DOCX-024: enforces actual streamed decompressed total byte limit', async () => {
    const bigBody = `<w:p><w:r><w:t>${'A'.repeat(4000)}</w:t></w:r></w:p>`;
    const docx = buildBasicDocx({ bodyInner: bigBody, compress: true });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(docx, { limitsOverride: { maxDecompressedTotalBytes: 2048 } })
        ),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'ZIP_DECOMPRESSED_LIMIT_EXCEEDED'
    );
  });

  it('DOCX-025: enforces compression ratio limit on small synthetic repeating fixture', async () => {
    const repeating = `<w:p><w:r><w:t>${'Z'.repeat(8000)}</w:t></w:r></w:p>`;
    const docx = buildBasicDocx({ bodyInner: repeating, compress: true });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(docx, { limitsOverride: { maxCompressionRatio: 10 } })
        ),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'ZIP_COMPRESSION_RATIO_EXCEEDED'
    );
  });

  it('DOCX-026: rejects ZIP entries containing path traversal or absolute paths', async () => {
    const traversal = buildBasicDocx({
      extraEntries: [{ name: '../evil.xml', data: '<x/>' }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(traversal)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'ZIP_PATH_TRAVERSAL'
    );
  });

  it('DOCX-027: rejects ZIP archives containing duplicate entry names', async () => {
    const dup = buildBasicDocx({
      extraEntries: [{ name: 'WORD/document.xml', data: '<w:document/>' }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(dup)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'ZIP_DUPLICATE_ENTRY'
    );
  });

  // ---- XML & EMBEDDED CONTENT SECURITY ----
  it('DOCX-028: rejects malformed XML inside DOCX package', async () => {
    const badXml = buildBasicDocx({
      bodyInner: '<w:p><w:r><w:t>Unclosed paragraph',
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(badXml)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'XML_MALFORMED'
    );
  });

  it('DOCX-029: rejects DTD, DOCTYPE, and ENTITY declarations', async () => {
    const dtdBody = '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><w:p><w:r><w:t>&xxe;</w:t></w:r></w:p>';
    const docx = buildBasicDocx({ bodyInner: dtdBody });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(docx)),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'XML_DTD_OR_ENTITY_FORBIDDEN'
    );
  });

  it('DOCX-030: detects and blocks external relationships without performing network fetches', async () => {
    const docx = buildBasicDocx({
      docRels: `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.invalid/arff-external" TargetMode="External"/>
</Relationships>`,
    });
    const origFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('NETWORK_FORBIDDEN');
    }) as typeof fetch;
    try {
      const res = await adapter.extractWithDiagnostics(makeDocxRequest(docx));
      assert.equal(fetchCalls, 0);
      assert.equal(res.provenance.extractionStatus, 'PARTIAL');
      assert.deepEqual(res.diagnostics.externalRelationshipsDetected, ['rId9']);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('DOCX-031: enforces XML depth, XML byte size, and XML node count limits', async () => {
    const deep = `${'<w:p>'.repeat(12)}<w:r><w:t>deep</w:t></w:r>${'</w:p>'.repeat(12)}`;
    const deepDocx = buildBasicDocx({ bodyInner: deep });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(deepDocx, { limitsOverride: { maxXmlDepth: 8 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'XML_DEPTH_LIMIT_EXCEEDED'
    );

    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(deepDocx, { limitsOverride: { maxXmlBytes: 120 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'XML_SIZE_LIMIT_EXCEEDED'
    );

    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(deepDocx, { limitsOverride: { maxXmlNodeCount: 5 } })
        ),
      (err: unknown) => err instanceof ExtractionError && err.code === 'XML_NODE_LIMIT_EXCEEDED'
    );
    assert.equal(getActiveDocxExtractionCount(), 0);
  });

  it('DOCX-032: rejects macro-enabled content (vbaProject.bin and macroEnabled ContentType)', async () => {
    const vba = buildBasicDocx({
      extraEntries: [{ name: 'word/vbaProject.bin', data: Buffer.from('SYNTHETIC_VBA_MARKER') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(vba)),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'DOCX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN'
    );

    const macroCt = buildBasicDocx({
      contentTypes: `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Override PartName="/word/document.xml" ContentType="application/vnd.ms-word.document.macroEnabled.main+xml"/>
</Types>`,
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(macroCt)),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'DOCX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN'
    );
  });

  it('DOCX-033: rejects embedded executables, nested archives, and encrypted entries', async () => {
    const exe = buildBasicDocx({
      extraEntries: [{ name: 'word/media/payload.exe', data: Buffer.from('MZ_SYNTHETIC') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(exe)),
      (err: unknown) =>
        err instanceof ExtractionError &&
        err.code === 'DOCX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN'
    );

    const nestedZip = buildBasicDocx({
      extraEntries: [{ name: 'word/embeddings/inner.zip', data: Buffer.from('PK_SYNTHETIC') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(nestedZip)),
      (err: unknown) =>
        err instanceof ExtractionError &&
        err.code === 'DOCX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN'
    );

    const encrypted = buildBasicDocx({
      extraEntries: [{ name: 'word/secret.xml', data: Buffer.from('ENC'), encryptedFlag: true }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeDocxRequest(encrypted)),
      (err: unknown) => err instanceof ExtractionError && err.code === 'DOCX_ENCRYPTED_ARCHIVE'
    );
  });

  // ---- LIFECYCLE SECURITY ----
  it('DOCX-034: sanitizes parser errors without leaking tokens, URLs, or raw XML', async () => {
    const secret = 'SYNTHETIC_SECRET_TOKEN_DOCX99';
    const bad = buildBasicDocx({
      bodyInner: `<w:p><w:r><w:t>https://secret.example.invalid/?token=${secret}`,
    });
    let caught: ExtractionError | null = null;
    try {
      await adapter.extractWithDiagnostics(makeDocxRequest(bad));
    } catch (e) {
      caught = e as ExtractionError;
    }
    assert.ok(caught instanceof ExtractionError);
    assert.equal(caught.sanitizedMessage.includes(secret), false);
    assert.equal(caught.sanitizedMessage.includes('token='), false);
  });

  it('DOCX-035: keeps actual document processing BLOCKED and PPTX upload disabled', async () => {
    const docx = buildBasicDocx({});
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeDocxRequest(docx, {}, { isActualDocument: true, allowSyntheticInIsolatedTest: false })
        ),
      (err: unknown) =>
        err instanceof ExtractionError && err.code === 'EXTRACTION_SECURITY_DENIED'
    );
    const pptxCap = getFormatCapability('.pptx');
    assert.equal(pptxCap?.uploadEnabled, false);
    assert.equal(pptxCap?.processingSupported, false);
  });

  it('DOCX-036: extracted DOCX content is never automatically eligible/published as knowledge', async () => {
    const docx = buildBasicDocx({});
    const req = makeDocxRequest(docx);
    const res = await adapter.extractWithDiagnostics(req);
    const eligibility = evaluateExtractionKnowledgeEligibility({
      documentId: req.documentId,
      versionId: req.versionId,
      blockId: res.content.contentBlocks[0].blockId,
      sourceReference: res.content.sourceReferences[0],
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
