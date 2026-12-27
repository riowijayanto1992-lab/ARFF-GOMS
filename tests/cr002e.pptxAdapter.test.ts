/**
 * ARFF CORE — CR-002E Increment 4
 * Automated Test Matrix for PPTX Extraction Adapter & Shared Subprocess Integration (PPTX-001..PPTX-040).
 *
 * Non-Production · Synthetic Fixtures Only · Zero New Dependencies · USD 0.
 * Actual document processing REMAINS BLOCKED; PPTX upload REMAINS DISABLED.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  EXTRACTION_SCHEMA_VERSION,
  ExtractionError,
  validateStructuredContent,
  type ExtractionSecurityContext,
  type GovernanceDocumentMetadata,
  type PptxSourceLocator,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  PPTX_ADAPTER_ID,
  PPTXExtractionAdapter,
  type PptxExtractionRequest,
} from '../server/services/pptxExtractionAdapter.ts';
import { ParserIsolationService } from '../server/services/parserIsolationService.ts';
import { ParserExecutionError } from '../server/services/parserIsolationContracts.ts';
import {
  buildEmptySlidePptx,
  buildMergedTablePptx,
  buildMultiSlideNonSequentialPptx,
  buildNotesSlideXml,
  buildPptx,
  buildRichStructuredPptx,
  buildSingleSlidePptx,
  buildSlideRelsXml,
  buildUnsupportedVisualsPptx,
  buildZipBuffer,
  shapeTextBoxXml,
  shapeTitleXml,
} from './fixtures/syntheticPptxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function makeSecurityCtx(
  digest: string,
  overrides: Partial<ExtractionSecurityContext> = {}
): ExtractionSecurityContext {
  return {
    documentId: 'doc-pptx-syn-001',
    versionId: 'v1',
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
    ...overrides,
  };
}

function makeReq(
  bytes: Uint8Array,
  overrides: Partial<PptxExtractionRequest> = {},
  ctxOverrides: Partial<ExtractionSecurityContext> = {}
): PptxExtractionRequest {
  const digest = sha256(bytes);
  return {
    documentId: 'doc-pptx-syn-001',
    versionId: 'v1',
    airportCode: 'CGK',
    format: 'pptx',
    sourceFileSha256: digest,
    sourceFileSize: bytes.byteLength,
    securityContext: makeSecurityCtx(digest, ctxOverrides),
    auditCorrelationId: `audit-pptx-${crypto.randomUUID()}`,
    pptxBytes: bytes,
    confidentialityLevel: 'L3_RESTRICTED',
    ...overrides,
  };
}

describe('CR-002E Increment 4 — PPTX Parser Integration (PPTX-001..PPTX-040)', () => {
  const adapter = new PPTXExtractionAdapter();
  const isolationService = new ParserIsolationService();

  // ---- PARSER FOUNDATION (PPTX-001..010) ----
  it('PPTX-001: initializes adapter with canonical capabilities and no fake page locator', () => {
    assert.equal(adapter.adapterId, PPTX_ADAPTER_ID);
    assert.equal(adapter.supportsFormat('pptx'), true);
    assert.equal(adapter.supportsFormat('pdf'), false);
    assert.equal(adapter.supportsFormat('docx'), false);
    assert.equal(adapter.capabilities.supportsPageLocator, false);
    assert.equal(adapter.capabilities.supportsTableExtraction, true);
    assert.equal(adapter.capabilities.supportsSpeakerNotes, true);
    assert.equal(adapter.capabilities.supportsOcrDetection, false);
  });

  it('PPTX-002: parses valid OOXML presentation with schema cr-002e-v1.0', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildSingleSlidePptx()));
    assert.equal(res.provenance.extractionSchemaVersion, EXTRACTION_SCHEMA_VERSION);
    assert.equal(res.identity.sourceFileFormat, 'pptx');
    assert.equal(res.provenance.extractionStatus, 'EXTRACTED');
    assert.equal(res.content.documentMetadata.pageCount, null);
    assert.equal(res.content.documentMetadata.slideCount, 1);
  });

  it('PPTX-003: extracts single-slide presentation accurately', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildSingleSlidePptx()));
    assert.equal(res.diagnostics.totalSlideCount, 1);
    assert.equal(res.diagnostics.processedSlideCount, 1);
    assert.ok(res.content.contentBlocks.some((b) => b.content === 'Synthetic ARFF Overview'));
    assert.ok(
      res.content.contentBlocks.some((b) => b.content.includes('Operational readiness baseline'))
    );
  });

  it('PPTX-004: extracts multi-slide presentation across all slides', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    assert.equal(res.diagnostics.totalSlideCount, 3);
    assert.equal(res.diagnostics.processedSlideCount, 3);
    assert.equal(res.content.sections.length, 3);
  });

  it('PPTX-005: verifies slide order strictly follows presentation.xml and relationships', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    const titles = res.content.contentBlocks
      .filter((b) => b.blockType === 'SLIDE_TITLE')
      .map((b) => ({ slide: b.slideNumber, text: b.content }));
    assert.deepEqual(titles, [
      { slide: 1, text: 'First By Presentation Order' },
      { slide: 2, text: 'Second By Presentation Order' },
    ]);
  });

  it('PPTX-006: handles non-sequential slide filenames (slide10.xml before slide2.xml)', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    assert.deepEqual(res.diagnostics.slideOrderMapping, [
      { slideNumber: 1, relId: 'rId10', partName: 'ppt/slides/slide10.xml' },
      { slideNumber: 2, relId: 'rId2', partName: 'ppt/slides/slide2.xml' },
      { slideNumber: 3, relId: 'rId7', partName: 'ppt/slides/slide7.xml' },
    ]);
  });

  it('PPTX-007: extracts slide titles without fabricating missing titles', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    const slideTitles = res.content.contentBlocks.filter((b) => b.blockType === 'SLIDE_TITLE');
    assert.equal(slideTitles.length, 2);
    assert.equal(slideTitles.some((b) => b.slideNumber === 3), false);
  });

  it('PPTX-008: extracts visible slide text as SLIDE_TEXT blocks', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    assert.ok(
      res.content.contentBlocks.some(
        (b) => b.blockType === 'SLIDE_TEXT' && b.content === 'Visible slide text only.'
      )
    );
  });

  it('PPTX-009: extracts multiple distinct text boxes on same slide', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    const s2Text = res.content.contentBlocks.filter(
      (b) => b.blockType === 'SLIDE_TEXT' && b.slideNumber === 2
    );
    assert.ok(s2Text.some((b) => b.content === 'Secondary textbox on slide two.'));
  });

  it('PPTX-010: extracts bullet and numbered lists using canonical LIST block', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    const lists = res.content.contentBlocks.filter((b) => b.blockType === 'LIST');
    assert.equal(lists.filter((l) => l.ordered === false).length, 2);
    assert.equal(lists.filter((l) => l.ordered === true).length, 2);
  });

  // ---- TABLE, NOTES & METADATA (PPTX-011..020) ----
  it('PPTX-011: extracts basic table structure, rows, cells, and empty cells', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    assert.equal(res.diagnostics.tableCount, 1);
    assert.equal(res.diagnostics.tableCellCount, 6);
    assert.equal(res.content.tables[0].rowCount, 3);
    assert.equal(res.content.tables[0].columnCount, 2);
    const cellBlocks = res.content.contentBlocks.filter((b) => b.blockType === 'TABLE_CELL');
    assert.ok(cellBlocks.some((c) => c.content === 'Crash Tender 1'));
    assert.ok(cellBlocks.some((c) => c.content === ''));
  });

  it('PPTX-012: binds table cells to parent tableBlockId and valid source references', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    const tblBlock = res.content.contentBlocks.find((b) => b.blockType === 'TABLE');
    assert.ok(tblBlock);
    const cells = res.content.contentBlocks.filter((b) => b.blockType === 'TABLE_CELL');
    assert.ok(cells.length > 0);
    for (const c of cells) {
      assert.equal(c.parentBlockId, tblBlock.blockId);
      assert.ok(res.content.sourceReferences.some((r) => r.referenceId === c.sourceRefId));
    }
  });

  it('PPTX-013: detects merged cells and flags PARTIAL with extraction warning', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMergedTablePptx()));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.ok(res.quality.extractionWarnings.some((w) => w.includes('TABLE_MERGED_CELLS_PARTIAL')));
  });

  it('PPTX-014: extracts speaker notes via relationship and skips placeholder noise', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    const notes = res.content.contentBlocks.filter((b) => b.blockType === 'SPEAKER_NOTE');
    assert.equal(notes.length, 1);
    assert.equal(notes[0].content, 'Confidential presenter note not shown on slide.');
    assert.equal(res.diagnostics.notesConfidentialityInherited, true);
    assert.equal(res.diagnostics.notesAutoPublishForbidden, true);
    assert.equal(res.diagnostics.notesAiTransmissionForbidden, true);
  });

  it('PPTX-015: strictly separates visible slide content from speaker notes', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    const refById = new Map(res.content.sourceReferences.map((r) => [r.referenceId, r]));
    for (const block of res.content.contentBlocks) {
      const loc = refById.get(block.sourceRefId)!.locator as PptxSourceLocator;
      if (block.blockType === 'SPEAKER_NOTE') {
        assert.ok(typeof loc.speakerNotesRef === 'string' && loc.speakerNotesRef.includes('notesSlide1.xml'));
      } else {
        assert.equal(loc.speakerNotesRef, null);
      }
    }
  });

  it('PPTX-016: extracts embedded core and app metadata faithfully', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    assert.equal(res.content.documentMetadata.embeddedTitle, 'Synthetic Presentation Title');
    assert.equal(res.content.documentMetadata.embeddedAuthor, 'Synthetic Presenter');
    assert.equal(res.content.documentMetadata.subject, 'PPTX Extraction Test');
    assert.deepEqual(res.content.documentMetadata.keywords, ['pptx', 'synthetic', 'arff']);
    assert.equal(res.content.documentMetadata.language, 'en-US');
    assert.equal(res.diagnostics.technicalMetadata.applicationName, 'SyntheticPptxBuilder');
    assert.equal(res.diagnostics.technicalMetadata.lastModifiedBy, 'Synthetic Reviewer');
  });

  it('PPTX-017: preserves governance metadata without auto-overwriting on discrepancy', async () => {
    const gov: GovernanceDocumentMetadata = {
      documentNumber: 'SOP-ARFF-PPTX-001',
      documentTitle: 'Official Governance Deck Title',
      documentCategory: 'SOP',
      confidentialityLevel: 'L4_CONFIDENTIAL',
      documentOwner: 'ARFF CGK',
      approvalStatus: 'DRAFT',
      validityStatus: 'ACTIVE',
      publicationStatus: 'NOT_PUBLISHED',
    };
    const res = await adapter.extractWithDiagnostics(
      makeReq(buildRichStructuredPptx(), { governanceMetadata: gov, confidentialityLevel: 'L4_CONFIDENTIAL' })
    );
    assert.equal(gov.documentTitle, 'Official Governance Deck Title');
    assert.equal(res.governanceDiscrepancies.length, 1);
    assert.equal(res.governanceDiscrepancies[0].field, 'title');
    assert.equal(res.diagnostics.confidentialityLevel, 'L4_CONFIDENTIAL');
  });

  it('PPTX-018: identifies image placeholders without fabricating visual descriptions', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    const imgs = res.content.contentBlocks.filter((b) => b.blockType === 'IMAGE_PLACEHOLDER');
    assert.equal(imgs.length, 2);
    assert.equal(imgs[0].altText, 'Runway Diagram Alt Text');
    assert.equal(imgs[1].altText, null);
    assert.ok(imgs[1].content.startsWith('[IMAGE_PLACEHOLDER'));
  });

  it('PPTX-019: reports charts, SmartArt, groups, audio/video as unsupported without executing', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildUnsupportedVisualsPptx()));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.ok(res.diagnostics.unsupportedContentIndicators.some((i) => i.includes('CHART_DEFERRED')));
    assert.ok(res.diagnostics.unsupportedContentIndicators.some((i) => i.includes('SMARTART_DEFERRED')));
    assert.ok(res.diagnostics.unsupportedContentIndicators.some((i) => i.includes('UNSUPPORTED_AUDIO_MEDIA')));
    assert.ok(res.diagnostics.unsupportedContentIndicators.some((i) => i.includes('UNSUPPORTED_VIDEO_MEDIA')));
    assert.ok(res.quality.extractionWarnings.some((w) => w.includes('GROUPED_SHAPE_STRUCTURAL_ORDER')));
  });

  it('PPTX-020: emits factual extraction quality indicators and no hardcoded 0.92 score', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    assert.equal('extractionQualityScore' in res.quality, false);
    assert.equal('extractionQualityScore' in res.diagnostics, false);
    assert.equal(res.diagnostics.sourceReferenceCount, res.content.sourceReferences.length);
    assert.equal(res.quality.extractedBlockCount, res.content.contentBlocks.length);
    assert.ok(res.quality.extractedCharacterCount > 0);
    assert.ok(res.quality.extractedWordCount > 0);

    const emptyRes = await adapter.extractWithDiagnostics(makeReq(buildEmptySlidePptx()));
    assert.equal(emptyRes.provenance.extractionStatus, 'PARTIAL');
    assert.ok(emptyRes.quality.missingContentIndicators.includes('EMPTY_SLIDE_1'));
  });

  // ---- SOURCE REFERENCE INTEGRITY (PPTX-021..025) ----
  it('PPTX-021: validates canonical PptxSourceLocator slideNumber values', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildMultiSlideNonSequentialPptx()));
    for (const ref of res.content.sourceReferences) {
      const loc = ref.locator as PptxSourceLocator;
      assert.equal(loc.format, 'pptx');
      assert.ok(Number.isInteger(loc.slideNumber) && loc.slideNumber >= 1 && loc.slideNumber <= 3);
    }
  });

  it('PPTX-022: includes traceable shapeRef and textBlockIndex on every locator', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    for (const ref of res.content.sourceReferences) {
      const loc = ref.locator as PptxSourceLocator;
      assert.ok(typeof loc.shapeRef === 'string' && loc.shapeRef.length > 0);
      assert.ok(Number.isInteger(loc.textBlockIndex) && loc.textBlockIndex >= 0);
    }
  });

  it('PPTX-023: binds speakerNotesRef strictly on speaker note locators', async () => {
    const res = await adapter.extractWithDiagnostics(makeReq(buildRichStructuredPptx()));
    const noteRefs = res.content.sourceReferences.filter(
      (r) => (r.locator as PptxSourceLocator).speakerNotesRef !== null
    );
    assert.equal(noteRefs.length, 1);
    assert.match((noteRefs[0].locator as PptxSourceLocator).speakerNotesRef!, /^ppt\/notesSlides\/notesSlide1\.xml#sp-\d+$/);
  });

  it('PPTX-024: preserves documentId and versionId across all blocks and references', async () => {
    const req = makeReq(buildRichStructuredPptx(), { documentId: 'doc-bind-pptx', versionId: 'v42' }, {
      documentId: 'doc-bind-pptx',
      versionId: 'v42',
    });
    const res = await adapter.extractWithDiagnostics(req);
    assert.equal(
      validateStructuredContent(res.content, {
        documentId: 'doc-bind-pptx',
        versionId: 'v42',
        sourceFileSha256: req.sourceFileSha256,
      }).valid,
      true
    );
  });

  it('PPTX-025: rejects SHA-256 mismatch before parsing', async () => {
    const bytes = buildSingleSlidePptx();
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bytes, { sourceFileSha256: 'f'.repeat(64) })),
      (e: unknown) => e instanceof ExtractionError && e.code === 'CHECKSUM_MISMATCH'
    );
  });

  // ---- PARSER SECURITY (PPTX-026..035) ----
  it('PPTX-026: rejects corrupted or non-ZIP PPTX input', async () => {
    const bad = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]);
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bad)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'PPTX_INVALID_ZIP_HEADER'
    );
  });

  it('PPTX-027: rejects ZIP exceeding decompressed size limit', async () => {
    const bigText = 'A'.repeat(20_000);
    const bytes = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTextBoxXml(2, [bigText]) }],
      compress: false,
    });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeReq(bytes, { limitsOverride: { maxDecompressedTotalBytes: 5_000 } })
        ),
      (e: unknown) => e instanceof ExtractionError && e.code === 'ZIP_DECOMPRESSED_LIMIT_EXCEEDED'
    );
  });

  it('PPTX-028: rejects ZIP exceeding archive entry count limit', async () => {
    const extra = Array.from({ length: 12 }, (_, i) => ({
      name: `ppt/media/dummy${i}.txt`,
      data: 'x',
    }));
    const bytes = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTitleXml(2, 'T') }],
      extraEntries: extra,
    });
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeReq(bytes, { limitsOverride: { maxArchiveEntryCount: 8 } })
        ),
      (e: unknown) => e instanceof ExtractionError && e.code === 'ZIP_ENTRY_LIMIT_EXCEEDED'
    );
  });

  it('PPTX-029: rejects path traversal entries inside archive', async () => {
    const bytes = buildZipBuffer([
      { name: '[Content_Types].xml', data: '<Types/>' },
      { name: '../evil.xml', data: '<x/>' },
    ]);
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bytes)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'ZIP_PATH_TRAVERSAL'
    );
  });

  it('PPTX-030: rejects duplicate archive entries (case-insensitive)', async () => {
    const bytes = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTitleXml(2, 'T') }],
      extraEntries: [{ name: 'ppt/slides/SLIDE1.xml', data: '<dup/>' }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bytes)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'ZIP_DUPLICATE_ENTRY'
    );
  });

  it('PPTX-031: rejects malformed XML inside slide part', async () => {
    const bytes = buildZipBuffer([
      {
        name: '[Content_Types].xml',
        data: '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>',
      },
      { name: '_rels/.rels', data: '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>' },
      {
        name: 'ppt/presentation.xml',
        data: '<?xml version="1.0"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>',
      },
      {
        name: 'ppt/_rels/presentation.xml.rels',
        data: '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>',
      },
      { name: 'ppt/slides/slide1.xml', data: '<p:sld><unclosed></p:sld>' },
    ]);
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bytes)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'XML_MALFORMED'
    );
  });

  it('PPTX-032: rejects DTD and ENTITY declarations (XXE defense)', async () => {
    const bytes = buildPptx({
      slides: [
        {
          fileName: 'slide1.xml',
          relId: 'rId1',
          innerShapesXml: '<!DOCTYPE foo [<!ENTITY xxe "boom">]>' + shapeTitleXml(2, 'T'),
        },
      ],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(bytes)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'XML_DTD_OR_ENTITY_FORBIDDEN'
    );
  });

  it('PPTX-033: blocks external relationships without following them and marks PARTIAL', async () => {
    const bytes = buildPptx({
      slides: [
        {
          fileName: 'slide1.xml',
          relId: 'rId1',
          innerShapesXml: shapeTitleXml(2, 'External Link Slide'),
          slideRelsXml: buildSlideRelsXml([
            {
              id: 'rIdExt',
              type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
              target: 'https://example.invalid/phish',
              targetMode: 'External',
            },
          ]),
        },
      ],
    });
    const res = await adapter.extractWithDiagnostics(makeReq(bytes));
    assert.equal(res.provenance.extractionStatus, 'PARTIAL');
    assert.ok(res.diagnostics.externalRelationshipsDetected.some((r) => r.includes('rIdExt')));
    assert.ok(res.diagnostics.unsupportedContentIndicators.some((i) => i.includes('EXTERNAL_RELATIONSHIP_BLOCKED:rIdExt')));
  });

  it('PPTX-034: rejects macro-enabled content (vbaProject.bin and macroEnabled content type)', async () => {
    const withVba = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTitleXml(2, 'Macro') }],
      extraEntries: [{ name: 'ppt/vbaProject.bin', data: Buffer.from('FAKE_VBA') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(withVba)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'PPTX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN'
    );
  });

  it('PPTX-035: rejects embedded executable and OLE object entries', async () => {
    const withExe = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTitleXml(2, 'Exe') }],
      extraEntries: [{ name: 'ppt/embeddings/payload.exe', data: Buffer.from('MZFAKE') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(withExe)),
      (e: unknown) =>
        e instanceof ExtractionError &&
        (e.code === 'PPTX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN' ||
          e.code === 'PPTX_EMBEDDED_OLE_OBJECT_FORBIDDEN')
    );

    const withOle = buildPptx({
      slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: shapeTitleXml(2, 'OLE') }],
      extraEntries: [{ name: 'ppt/embeddings/oleObject1.dat', data: Buffer.from('OLEFAKE') }],
    });
    await assert.rejects(
      () => adapter.extractWithDiagnostics(makeReq(withOle)),
      (e: unknown) => e instanceof ExtractionError && e.code === 'PPTX_EMBEDDED_OLE_OBJECT_FORBIDDEN'
    );
  });

  // ---- ISOLATION & GOVERNANCE (PPTX-036..040) ----
  it('PPTX-036: runs synthetic PPTX extraction through shared Inc. 4A OS subprocess', async () => {
    const bytes = buildRichStructuredPptx();
    const digest = sha256(bytes);
    const res = await isolationService.executeIsolated({
      executionId: `exec-pptx-ok-${crypto.randomUUID()}`,
      parserType: 'pptx',
      documentId: 'doc-pptx-iso-001',
      versionId: 'v1',
      airportCode: 'CGK',
      sourceFileSha256: digest,
      inputBytes: bytes,
      securityContext: makeSecurityCtx(digest, { documentId: 'doc-pptx-iso-001' }),
      auditCorrelationId: `audit-iso-pptx-${crypto.randomUUID()}`,
      confidentialityLevel: 'L3_RESTRICTED',
      allowSyntheticPptxInIsolatedTest: true,
    });
    assert.equal(res.telemetry.finalState, 'COMPLETED');
    assert.equal(res.telemetry.exitCode, 0);
    assert.equal(res.telemetry.cleanedUp, true);
    assert.equal(res.extractionResult.identity.sourceFileFormat, 'pptx');
    assert.ok(res.extractionResult.content.contentBlocks.some((b) => b.blockType === 'SPEAKER_NOTE'));
  });

  it('PPTX-037: enforces subprocess timeout & termination on hanging PPTX execution', async () => {
    const bytes = buildSingleSlidePptx();
    const digest = sha256(bytes);
    let caught: ParserExecutionError | null = null;
    try {
      await isolationService.executeIsolated({
        executionId: `exec-pptx-to-${crypto.randomUUID()}`,
        parserType: 'pptx',
        documentId: 'doc-pptx-to-001',
        versionId: 'v1',
        airportCode: 'CGK',
        sourceFileSha256: digest,
        inputBytes: bytes,
        securityContext: makeSecurityCtx(digest, { documentId: 'doc-pptx-to-001' }),
        auditCorrelationId: `audit-to-${crypto.randomUUID()}`,
        allowSyntheticPptxInIsolatedTest: true,
        __testFaultMode: 'hang',
        policyOverride: { timeoutMs: 1200, gracefulKillTimeoutMs: 500 },
      });
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_EXECUTION_TIMEOUT');
    assert.equal(caught.telemetry?.timedOut, true);
    assert.equal(caught.telemetry?.cleanedUp, true);
  });

  it('PPTX-038: rejects tampered PPTX subprocess outputChecksum via ParserOutputValidator', async () => {
    const bytes = buildSingleSlidePptx();
    const digest = sha256(bytes);
    let caught: ParserExecutionError | null = null;
    try {
      await isolationService.executeIsolated({
        executionId: `exec-pptx-badsum-${crypto.randomUUID()}`,
        parserType: 'pptx',
        documentId: 'doc-pptx-sum-001',
        versionId: 'v1',
        airportCode: 'CGK',
        sourceFileSha256: digest,
        inputBytes: bytes,
        securityContext: makeSecurityCtx(digest, { documentId: 'doc-pptx-sum-001' }),
        auditCorrelationId: `audit-sum-${crypto.randomUUID()}`,
        allowSyntheticPptxInIsolatedTest: true,
        __testFaultMode: 'bad_checksum',
      });
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_OUTPUT_CHECKSUM_MISMATCH');
  });

  it('PPTX-039: rejects actual corporate PPTX document processing in adapter and subprocess', async () => {
    const bytes = buildSingleSlidePptx();
    await assert.rejects(
      () =>
        adapter.extractWithDiagnostics(
          makeReq(bytes, {}, { isActualDocument: true, allowSyntheticInIsolatedTest: false })
        ),
      (e: unknown) => e instanceof ExtractionError && e.code === 'EXTRACTION_SECURITY_DENIED'
    );

    const digest = sha256(bytes);
    await assert.rejects(
      () =>
        isolationService.executeIsolated({
          executionId: `exec-pptx-actual-${crypto.randomUUID()}`,
          parserType: 'pptx',
          documentId: 'doc-pptx-actual',
          versionId: 'v1',
          airportCode: 'CGK',
          sourceFileSha256: digest,
          inputBytes: bytes,
          securityContext: makeSecurityCtx(digest, {
            documentId: 'doc-pptx-actual',
            isActualDocument: true,
            allowSyntheticInIsolatedTest: false,
          }),
          auditCorrelationId: `audit-actual-${crypto.randomUUID()}`,
          allowSyntheticPptxInIsolatedTest: true,
        }),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'PPTX_UPLOAD_AND_PROCESSING_DISABLED'
    );
  });

  it('PPTX-040: keeps PPTX upload, processing, publishable, and AI source policies strictly disabled', async () => {
    const cap = getFormatCapability('.pptx');
    assert.equal(cap?.uploadEnabled, false);
    assert.equal(cap?.processingSupported, false);
    assert.equal(cap?.publishable, false);
    assert.equal(cap?.aiSourceEligible, false);

    // Without explicit synthetic test opt-in, subprocess manager rejects PPTX
    const bytes = buildSingleSlidePptx();
    const digest = sha256(bytes);
    await assert.rejects(
      () =>
        isolationService.executeIsolated({
          executionId: `exec-pptx-noopt-${crypto.randomUUID()}`,
          parserType: 'pptx',
          documentId: 'doc-pptx-noopt',
          versionId: 'v1',
          airportCode: 'CGK',
          sourceFileSha256: digest,
          inputBytes: bytes,
          securityContext: makeSecurityCtx(digest, { documentId: 'doc-pptx-noopt' }),
          auditCorrelationId: `audit-noopt-${crypto.randomUUID()}`,
        }),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'PPTX_UPLOAD_AND_PROCESSING_DISABLED'
    );
  });
});
