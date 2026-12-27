import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  EXTRACTION_SCHEMA_VERSION,
  ExtractionError,
  ExtractionProviderRegistry,
  detectMetadataDiscrepancies,
  evaluateExtractionKnowledgeEligibility,
  mapExtractionStatusToCanonicalProcessing,
  validateContentBlockSequence,
  validateExtractionRequest,
  validateExtractionSecurityContext,
  validateOcrHandoverRequest,
  validatePrivateObjectReference,
  validateSourceReference,
  validateStructuredContent,
  type ExtractedContentBlock,
  type ExtractedDocumentMetadata,
  type ExtractionMetadataRecord,
  type ExtractionRepositoryContract,
  type ExtractionRequest,
  type ExtractionSecurityContext,
  type GovernanceDocumentMetadata,
  type PrivateObjectReference,
  type SourceReference,
  type StructuredDocumentContent,
  type SupportedExtractionFormat,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';

const SHA_A = crypto.createHash('sha256').update('synthetic-doc-a').digest('hex');
const SHA_B = crypto.createHash('sha256').update('synthetic-doc-b').digest('hex');
const NOW_ISO = '2026-12-26T12:00:00.000Z';
const NOW_MS = Date.parse(NOW_ISO);

function makeSecurityCtx(overrides: Partial<ExtractionSecurityContext> = {}): ExtractionSecurityContext {
  return {
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    airportCode: 'CGK',
    allowedAirportScope: ['CGK'],
    hasRequiredPermission: true,
    auditPersistenceReady: true,
    documentSecurityStatus: 'CLEAN',
    scannerProviderId: 'corp-soc-scanner',
    authorizedScannerIds: ['corp-soc-scanner'],
    scannerVerdict: 'CLEAN',
    scannerProvenance: 'REAL_SCANNER',
    signatureUpdatedAt: new Date(NOW_MS - 2 * 60 * 60 * 1000).toISOString(),
    sourceFileSha256: SHA_A,
    expectedFileSha256: SHA_A,
    sourceObjectGeneration: 'gen_1',
    expectedObjectGeneration: 'gen_1',
    clearanceValid: true,
    isActualDocument: true,
    ...overrides,
  };
}

function makeRequest(format: SupportedExtractionFormat, overrides: Partial<ExtractionRequest> = {}): ExtractionRequest {
  return {
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    airportCode: 'CGK',
    format,
    sourceFileSha256: SHA_A,
    sourceFileSize: 1024,
    securityContext: makeSecurityCtx(),
    auditCorrelationId: 'cor_extc_01',
    ...overrides,
  };
}

function makeExtractedMeta(): ExtractedDocumentMetadata {
  return {
    source: 'EXTRACTED_FROM_FILE',
    embeddedTitle: 'Embedded Synthetic Title',
    embeddedAuthor: 'Synthetic Author',
    subject: 'ARFF Governance',
    keywords: ['synthetic', 'arff'],
    creationDate: '2026-01-01T00:00:00.000Z',
    modificationDate: '2026-01-02T00:00:00.000Z',
    pageCount: 5,
    slideCount: null,
    language: 'id',
  };
}

function makeGovMeta(): GovernanceDocumentMetadata {
  return {
    documentNumber: 'ARFF-CGK-001',
    documentTitle: 'Official Governance Title',
    documentCategory: 'sop_internal',
    confidentialityLevel: 'L2_INTERNAL',
    documentOwner: 'ARFF Division',
    approvalStatus: 'DRAFT',
    validityStatus: 'NOT_VERIFIED',
    publicationStatus: 'NOT_PUBLISHED',
  };
}

class IsolatedMemoryExtractionRepo implements ExtractionRepositoryContract {
  private metas = new Map<string, ExtractionMetadataRecord>();
  private contents = new Map<string, StructuredDocumentContent>();

  async saveExtractionMetadata(record: ExtractionMetadataRecord): Promise<void> {
    this.metas.set(record.extractionId, record);
  }
  async saveStructuredContent(ref: PrivateObjectReference, content: StructuredDocumentContent): Promise<void> {
    this.contents.set(ref.objectPath, content);
  }
  async getExtractionMetadata(id: string, airportCode: string): Promise<ExtractionMetadataRecord | null> {
    const r = this.metas.get(id);
    return r && r.airportCode === airportCode ? r : null;
  }
  async getStructuredContent(ref: PrivateObjectReference, _airportCode: string): Promise<StructuredDocumentContent | null> {
    return this.contents.get(ref.objectPath) ?? null;
  }
  async getExtractionByVersion(docId: string, verId: string, airportCode: string): Promise<ExtractionMetadataRecord | null> {
    for (const r of this.metas.values()) {
      if (r.documentId === docId && r.versionId === verId && r.airportCode === airportCode) return r;
    }
    return null;
  }
  async invalidateExtraction(id: string, airportCode: string, reason: string, invalidatedAt: string): Promise<void> {
    const r = this.metas.get(id);
    if (!r || r.airportCode !== airportCode) return;
    this.metas.set(id, { ...r, extractionStatus: 'INVALIDATED', invalidatedAt, invalidationReason: reason });
  }
}

test('EXTC-001: valid PDF extraction contract passes validation', () => {
  assert.equal(validateExtractionRequest(makeRequest('pdf')).valid, true);
  assert.equal(EXTRACTION_SCHEMA_VERSION, 'cr-002e-v1.0');
});

test('EXTC-002: valid DOCX extraction contract passes validation', () => {
  assert.equal(validateExtractionRequest(makeRequest('docx')).valid, true);
});

test('EXTC-003: valid PPTX extraction contract passes while PPTX upload remains DISABLED', () => {
  assert.equal(validateExtractionRequest(makeRequest('pptx')).valid, true);
  assert.equal(getFormatCapability('.pptx')?.uploadEnabled, false);
});

test('EXTC-004: unsupported format rejected by request validator and registry', () => {
  const req = makeRequest('exe' as SupportedExtractionFormat);
  assert.equal(validateExtractionRequest(req).valid, false);
  const registry = new ExtractionProviderRegistry();
  assert.equal(registry.resolveForFormat('zip'), null);
});

test('EXTC-005: structured content validation links blocks and source references', () => {
  const ref: SourceReference = {
    referenceId: 'ref_1',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'blk_1',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  const blk: ExtractedContentBlock = {
    blockId: 'blk_1',
    blockType: 'PARAGRAPH',
    sequenceOrder: 0,
    sourceRefId: 'ref_1',
    content: 'Synthetic paragraph.',
  };
  const content: StructuredDocumentContent = {
    documentTitle: 'Synthetic',
    documentMetadata: makeExtractedMeta(),
    sections: [],
    headings: [],
    paragraphs: [blk],
    tables: [],
    contentBlocks: [blk],
    sourceReferences: [ref],
  };
  assert.equal(
    validateStructuredContent(content, { documentId: 'doc_ext_001', versionId: 'ver_ext_001', sourceFileSha256: SHA_A }).valid,
    true
  );
});

test('EXTC-006: content block sequence rejects duplicate IDs and out-of-order sequences', () => {
  const b1: ExtractedContentBlock = { blockId: 'b1', blockType: 'TITLE', sequenceOrder: 0, sourceRefId: 'r1', content: 'A' };
  const b2: ExtractedContentBlock = { blockId: 'b1', blockType: 'PARAGRAPH', sequenceOrder: 1, sourceRefId: 'r1', content: 'B' };
  assert.equal(validateContentBlockSequence([b1, b2]).reason, 'DUPLICATE_CONTENT_BLOCK_ID');

  const b3: ExtractedContentBlock = { blockId: 'b3', blockType: 'PARAGRAPH', sequenceOrder: 0, sourceRefId: 'r1', content: 'C' };
  assert.equal(validateContentBlockSequence([b1, b3]).reason, 'CONTENT_BLOCK_SEQUENCE_INVALID');
});

test('EXTC-007: metadata provenance separates governance and extracted metadata', () => {
  const gov = makeGovMeta();
  const ext = makeExtractedMeta();
  assert.equal(ext.source, 'EXTRACTED_FROM_FILE');
  assert.equal(gov.documentTitle, 'Official Governance Title');
  const diffs = detectMetadataDiscrepancies(gov, ext);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].field, 'title');
});

test('EXTC-008: governance metadata is never mutated by extracted metadata discrepancy detection', () => {
  const gov = Object.freeze(makeGovMeta());
  const ext = makeExtractedMeta();
  detectMetadataDiscrepancies(gov, ext);
  assert.equal(gov.documentTitle, 'Official Governance Title');
  assert.equal(gov.approvalStatus, 'DRAFT');
  assert.equal(gov.publicationStatus, 'NOT_PUBLISHED');
});

test('EXTC-009: PDF page locator validates physicalPageIndex and optional text offset', () => {
  const ref: SourceReference = {
    referenceId: 'r_pdf',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_pdf',
    locator: { format: 'pdf', physicalPageIndex: 3, displayedPageLabel: 'iii', blockIndex: 2, charOffsetStart: 10, charOffsetEnd: 25 },
  };
  assert.equal(validateSourceReference(ref).valid, true);
  const badRef: SourceReference = { ...ref, locator: { format: 'pdf', physicalPageIndex: 0, displayedPageLabel: null, blockIndex: 0 } };
  assert.equal(validateSourceReference(badRef).reason, 'PDF_INVALID_PAGE_INDEX');
});

test('EXTC-010: DOCX paragraph locator validates hierarchy and rejects fabricated page numbers', () => {
  const good: SourceReference = {
    referenceId: 'r_dx',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_dx',
    locator: { format: 'docx', sectionIndex: 0, headingHierarchy: ['BAB I', 'Pasal 1'], paragraphIndex: 4, part: 'body' },
  };
  assert.equal(validateSourceReference(good).valid, true);
  const fakePage = {
    ...good,
    locator: { ...good.locator, pageNumber: 7 },
  } as unknown as SourceReference;
  assert.equal(validateSourceReference(fakePage).reason, 'DOCX_FABRICATED_PAGE_NUMBER_FORBIDDEN');
});

test('EXTC-011: DOCX table locator validates table/row/column indices', () => {
  const ref: SourceReference = {
    referenceId: 'r_tbl',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_tbl',
    locator: { format: 'docx', sectionIndex: 1, headingHierarchy: ['Lampiran'], paragraphIndex: 0, tableIndex: 0, rowIndex: 2, colIndex: 1 },
  };
  assert.equal(validateSourceReference(ref).valid, true);
  const bad: SourceReference = {
    ...ref,
    locator: { format: 'docx', sectionIndex: 1, headingHierarchy: ['Lampiran'], paragraphIndex: 0, tableIndex: 0, rowIndex: 2, colIndex: -1 },
  };
  assert.equal(validateSourceReference(bad).reason, 'DOCX_INVALID_TABLE_LOCATOR');
});

test('EXTC-012: PPTX slide locator validates slideNumber, shapeRef, and speakerNotesRef', () => {
  const ref: SourceReference = {
    referenceId: 'r_pp',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_pp',
    locator: { format: 'pptx', slideNumber: 2, shapeRef: 'shape_title_1', textBlockIndex: 0, speakerNotesRef: 'note_slide_2' },
  };
  assert.equal(validateSourceReference(ref).valid, true);
  const bad: SourceReference = { ...ref, locator: { format: 'pptx', slideNumber: 0, shapeRef: 's1', textBlockIndex: 0 } };
  assert.equal(validateSourceReference(bad).reason, 'PPTX_INVALID_SLIDE_NUMBER');
});

test('EXTC-013: source reference enforces documentId and versionId binding', () => {
  const ref: SourceReference = {
    referenceId: 'r1',
    documentId: 'doc_other',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b1',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  assert.equal(
    validateSourceReference(ref, { documentId: 'doc_ext_001', versionId: 'ver_ext_001', sourceFileSha256: SHA_A }).reason,
    'SOURCE_REF_DOCUMENT_MISMATCH'
  );
});

test('EXTC-014: source reference enforces SHA-256 binding', () => {
  const ref: SourceReference = {
    referenceId: 'r1',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_B,
    blockId: 'b1',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  assert.equal(
    validateSourceReference(ref, { documentId: 'doc_ext_001', versionId: 'ver_ext_001', sourceFileSha256: SHA_A }).reason,
    'SOURCE_REF_SHA256_MISMATCH'
  );
});

test('EXTC-015: invalid source reference rejected', () => {
  assert.equal(validateSourceReference(null).valid, false);
  const badSha: SourceReference = {
    referenceId: 'r1',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: 'not-a-sha256',
    blockId: 'b1',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  assert.equal(validateSourceReference(badSha).reason, 'SOURCE_REF_INVALID_SHA256');
});

test('EXTC-016: missing security clearance defaults to DENY', () => {
  assert.equal(validateExtractionSecurityContext(null, NOW_MS).authorized, false);
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ clearanceValid: false }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('SECURITY_CLEARANCE_INVALID'));
});

test('EXTC-017: invalid scanner verdict rejected', () => {
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ scannerVerdict: 'INFECTED', documentSecurityStatus: 'BLOCKED' }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('INVALID_SCANNER_VERDICT_INFECTED'));
});

test('EXTC-018: stale signature (>=24h) rejected fail-closed', () => {
  const stale = new Date(NOW_MS - 25 * 60 * 60 * 1000).toISOString();
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ signatureUpdatedAt: stale }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('SIGNATURE_STALE'));
});

test('EXTC-019: SHA-256 checksum mismatch rejected', () => {
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ expectedFileSha256: SHA_B }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('CHECKSUM_MISMATCH'));
});

test('EXTC-020: document version mismatch in ExtractionRequest rejected', () => {
  const req = makeRequest('pdf', { versionId: 'ver_mismatch' });
  assert.equal(validateExtractionRequest(req).reason, 'DOCUMENT_VERSION_MISMATCH');
});

test('EXTC-021: synthetic scanner clearance rejected for actual documents', () => {
  const dec = validateExtractionSecurityContext(
    makeSecurityCtx({
      scannerProvenance: 'SYNTHETIC_TEST',
      isActualDocument: true,
      allowSyntheticInIsolatedTest: true,
    }),
    NOW_MS
  );
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('SYNTHETIC_CLEARANCE_FORBIDDEN_FOR_ACTUAL_DOCUMENT'));
});

test('EXTC-022: cross-airport context rejected', () => {
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ allowedAirportScope: ['SUB'] }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('AIRPORT_SCOPE_DENIED'));
});

test('EXTC-023: missing permission rejected', () => {
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ hasRequiredPermission: false }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('MISSING_REQUIRED_PERMISSION'));
});

test('EXTC-024: audit persistence unavailable rejected', () => {
  const dec = validateExtractionSecurityContext(makeSecurityCtx({ auditPersistenceReady: false }), NOW_MS);
  assert.equal(dec.authorized, false);
  assert.ok(dec.reasons.includes('AUDIT_PERSISTENCE_UNAVAILABLE'));
});

test('EXTC-025: hybrid storage contract validates metadata + private object separation', async () => {
  const repo = new IsolatedMemoryExtractionRepo();
  const objRef: PrivateObjectReference = {
    bucketType: 'PRIVATE_OBJECT_STORAGE',
    objectPath: 'airports/CGK/extractions/doc_ext_001/ver_ext_001/output.json',
    generation: 'gen_1',
    contentType: 'application/json',
    sizeBytes: 2048,
    checksumSha256: SHA_B,
  };
  assert.equal(validatePrivateObjectReference(objRef).valid, true);
  await repo.saveExtractionMetadata({
    extractionId: 'ext_1',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    airportCode: 'CGK',
    extractionStatus: 'EXTRACTED',
    sourceFileSha256: SHA_A,
    outputChecksum: SHA_B,
    extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
    extractorVersion: 'contract-only-1.0',
    extractedCharacterCount: 20,
    extractedWordCount: 2,
    extractedBlockCount: 1,
    ocrRequired: false,
    confidentialityLevel: 'L2_INTERNAL',
    privateObjectRef: objRef,
    auditCorrelationId: 'cor_extc_25',
    processedAt: NOW_ISO,
  });
  const got = await repo.getExtractionByVersion('doc_ext_001', 'ver_ext_001', 'CGK');
  assert.equal(got?.extractionId, 'ext_1');
  assert.equal(await repo.getExtractionByVersion('doc_ext_001', 'ver_ext_001', 'SUB'), null);
});

test('EXTC-026: private object reference rejects public URLs, download tokens, and traversal', () => {
  assert.equal(
    validatePrivateObjectReference({
      bucketType: 'PRIVATE_OBJECT_STORAGE',
      objectPath: 'https://storage.googleapis.com/bucket/file.json?alt=media&token=abc',
      generation: null,
      contentType: 'application/json',
      sizeBytes: 10,
      checksumSha256: SHA_A,
    }).valid,
    false
  );
  assert.equal(
    validatePrivateObjectReference({
      bucketType: 'PRIVATE_OBJECT_STORAGE',
      objectPath: 'airports/CGK/../public/file.json',
      generation: null,
      contentType: 'application/json',
      sizeBytes: 10,
      checksumSha256: SHA_A,
    }).valid,
    false
  );
});

test('EXTC-027: extraction invalidation contract marks record INVALIDATED and maps to PROCESSING_FAILED', async () => {
  const repo = new IsolatedMemoryExtractionRepo();
  const objRef: PrivateObjectReference = {
    bucketType: 'PRIVATE_OBJECT_STORAGE',
    objectPath: 'airports/CGK/extractions/doc_ext_001/ver_ext_001/out.json',
    generation: 'gen_1',
    contentType: 'application/json',
    sizeBytes: 10,
    checksumSha256: SHA_B,
  };
  await repo.saveExtractionMetadata({
    extractionId: 'ext_inv',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    airportCode: 'CGK',
    extractionStatus: 'EXTRACTED',
    sourceFileSha256: SHA_A,
    outputChecksum: SHA_B,
    extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
    extractorVersion: 'contract-only-1.0',
    extractedCharacterCount: 10,
    extractedWordCount: 1,
    extractedBlockCount: 1,
    ocrRequired: false,
    confidentialityLevel: 'L2_INTERNAL',
    privateObjectRef: objRef,
    auditCorrelationId: 'cor_extc_27',
    processedAt: NOW_ISO,
  });
  await repo.invalidateExtraction('ext_inv', 'CGK', 'CHECKSUM_CHANGED', NOW_ISO);
  const after = await repo.getExtractionMetadata('ext_inv', 'CGK');
  assert.equal(after?.extractionStatus, 'INVALIDATED');
  assert.equal(mapExtractionStatusToCanonicalProcessing('INVALIDATED'), 'PROCESSING_FAILED');
  assert.equal(mapExtractionStatusToCanonicalProcessing('OCR_REQUIRED'), 'OCR_REQUIRED');
  assert.ok(new ExtractionError('bad code!', 'Safe message', 'PARSER').code.length > 0);
});

test('EXTC-028: OCR handover contract validates page reference, language, and clearance', () => {
  const ref: SourceReference = {
    referenceId: 'r_ocr',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_ocr',
    locator: { format: 'pdf', physicalPageIndex: 2, displayedPageLabel: '2', blockIndex: 0 },
  };
  assert.equal(
    validateOcrHandoverRequest({
      documentId: 'doc_ext_001',
      versionId: 'ver_ext_001',
      sourceFileSha256: SHA_A,
      sourceReference: ref,
      ocrRequiredLocation: 'page:2',
      ocrRequiredReason: 'IMAGE_ONLY_PDF',
      requestedLanguages: ['ind', 'eng'],
      processingStatus: 'OCR_REQUIRED',
      securityClearanceReference: 'scan_real_01',
      confidentialityLevel: 'L2_INTERNAL',
    }).valid,
    true
  );
  assert.equal(
    validateOcrHandoverRequest({
      documentId: 'doc_ext_001',
      versionId: 'ver_ext_001',
      sourceFileSha256: SHA_A,
      sourceReference: ref,
      ocrRequiredLocation: 'page:2',
      ocrRequiredReason: 'IMAGE_ONLY_PDF',
      requestedLanguages: [],
      processingStatus: 'OCR_REQUIRED',
      securityClearanceReference: 'scan_real_01',
      confidentialityLevel: 'L2_INTERNAL',
    }).reason,
    'OCR_LANGUAGE_REQUIRED'
  );
});

test('EXTC-029: knowledge indexing eligibility requires CLEAN, APPROVED, ACTIVE, PUBLISHED, and EXTRACTED', () => {
  const ref: SourceReference = {
    referenceId: 'r_kb',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_kb',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  const ok = evaluateExtractionKnowledgeEligibility({
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    blockId: 'b_kb',
    sourceReference: ref,
    sourceFileSha256: SHA_A,
    extractionOutputChecksum: SHA_B,
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    extractionStatus: 'EXTRACTED',
    fileSecurityStatus: 'CLEAN',
    approvalStatus: 'APPROVED',
    validityStatus: 'ACTIVE',
    publicationStatus: 'PUBLISHED',
  });
  assert.equal(ok.eligible, true);
});

test('EXTC-030: EXTRACTED content does NOT automatically become approved or published knowledge', () => {
  const ref: SourceReference = {
    referenceId: 'r_kb2',
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    sourceFileSha256: SHA_A,
    blockId: 'b_kb2',
    locator: { format: 'pdf', physicalPageIndex: 1, displayedPageLabel: '1', blockIndex: 0 },
  };
  const res = evaluateExtractionKnowledgeEligibility({
    documentId: 'doc_ext_001',
    versionId: 'ver_ext_001',
    blockId: 'b_kb2',
    sourceReference: ref,
    sourceFileSha256: SHA_A,
    extractionOutputChecksum: SHA_B,
    confidentialityLevel: 'L2_INTERNAL',
    airportCode: 'CGK',
    extractionStatus: 'EXTRACTED',
    fileSecurityStatus: 'CLEAN',
    approvalStatus: 'DRAFT',
    validityStatus: 'NOT_VERIFIED',
    publicationStatus: 'NOT_PUBLISHED',
  });
  assert.equal(res.eligible, false);
  assert.ok(res.reasons.includes('APPROVAL_DRAFT'));
  assert.ok(res.reasons.includes('PUBLICATION_NOT_PUBLISHED'));
});
