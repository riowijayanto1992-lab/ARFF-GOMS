/**
 * ARFF CORE — CR-002E Increment 6
 * Automated Test Matrix: Hybrid Persistence, Integrity & Recovery,
 * Private Storage Security, Version Management, OCR Handover,
 * Knowledge Indexing Handover & Factual Quality Evaluator
 * (PERS-OCR-001..PERS-OCR-040).
 *
 * Non-Production · Isolated Synthetic Only · Zero New Dependencies · USD 0.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  EXTRACTION_SCHEMA_VERSION,
  type ExtractionResult,
  type SourceReference,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  buildServerExtractionStoragePath,
  validatePrivateStoragePath,
  type HybridExtractionMetadataRecord,
} from '../server/services/extractionPersistenceContracts.ts';
import {
  SyntheticFirestoreMetadataRepository,
  SyntheticPrivateObjectStorageRepository,
} from '../server/services/extractionPersistenceRepositories.ts';
import { ExtractionPersistenceOrchestrator } from '../server/services/extractionPersistenceOrchestrator.ts';
import {
  evaluateKnowledgeIndexingHandover,
  generateOcrHandoverRecords,
} from '../server/services/ocrAndIndexingHandover.ts';
import { evaluateFactualExtractionQuality } from '../server/services/factualQualityEvaluator.ts';
import type { SecurityGateActor } from '../server/services/unifiedSecurityGate.ts';

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

const VALID_ACTOR: SecurityGateActor = {
  actorId: 'actor-syn-inc6',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: false,
};

const RESTRICTED_ACTOR: SecurityGateActor = {
  actorId: 'actor-syn-restricted',
  role: 'arff_supervisor',
  allowedAirportScope: ['CGK'],
  hasRestrictedDocumentClearance: true,
};

const SUB_ACTOR: SecurityGateActor = {
  actorId: 'actor-syn-sub',
  role: 'arff_supervisor',
  allowedAirportScope: ['SUB'],
  hasRestrictedDocumentClearance: false,
};

function makeResult(overrides?: {
  extractionId?: string;
  documentId?: string;
  versionId?: string;
  airportCode?: string;
  format?: 'pdf' | 'docx' | 'pptx';
  sourceFileSha256?: string;
  extractionStatus?: ExtractionResult['provenance']['extractionStatus'];
  contentBlocks?: ExtractionResult['content']['contentBlocks'];
  sourceReferences?: ExtractionResult['content']['sourceReferences'];
  warnings?: string[];
  missingContentIndicators?: string[];
  ocrRequired?: boolean;
  ocrRequiredLocations?: SourceReference[];
  pageCount?: number | null;
  slideCount?: number | null;
}): ExtractionResult {
  const documentId = overrides?.documentId ?? 'doc-inc6-001';
  const versionId = overrides?.versionId ?? 'v1';
  const extractionId = overrides?.extractionId ?? `ext-${documentId}-${versionId}`;
  const airportCode = overrides?.airportCode ?? 'CGK';
  const format = overrides?.format ?? 'pdf';
  const digest = overrides?.sourceFileSha256 ?? sha256(`${documentId}:${versionId}:synthetic`);
  const defaultRef: SourceReference =
    format === 'docx'
      ? {
          referenceId: `ref-${extractionId}-1`,
          documentId,
          versionId,
          sourceFileSha256: digest,
          blockId: `blk-${extractionId}-1`,
          locator: {
            format: 'docx',
            sectionIndex: 0,
            headingHierarchy: ['Prosedur'],
            paragraphIndex: 0,
          },
        }
      : format === 'pptx'
        ? {
            referenceId: `ref-${extractionId}-1`,
            documentId,
            versionId,
            sourceFileSha256: digest,
            blockId: `blk-${extractionId}-1`,
            locator: {
              format: 'pptx',
              slideNumber: 1,
              shapeRef: 'slide1#shape2',
              textBlockIndex: 0,
              speakerNotesRef: null,
            },
          }
        : {
            referenceId: `ref-${extractionId}-1`,
            documentId,
            versionId,
            sourceFileSha256: digest,
            blockId: `blk-${extractionId}-1`,
            locator: {
              format: 'pdf',
              physicalPageIndex: 1,
              displayedPageLabel: '1',
              blockIndex: 0,
            },
          };

  const refs = overrides?.sourceReferences ?? [defaultRef];
  const blocks = overrides?.contentBlocks ?? [
    {
      blockId: defaultRef.blockId,
      sequenceOrder: 1,
      sourceRefId: defaultRef.referenceId,
      blockType: 'PARAGRAPH',
      content: 'Sintetis prosedur ARFF CGK pengujian Inc 6.',
    },
  ];
  const text = blocks.map((b) => b.content).join(' ');
  const now = '2026-12-27T02:00:00.000Z';

  return {
    identity: {
      extractionId,
      documentId,
      versionId,
      airportCode,
      sourceFileSha256: digest,
      sourceFileFormat: format,
      sourceFileSize: 1024,
      sourceObjectGeneration: 'gen-src-1',
    },
    provenance: {
      extractorIdentity: `synthetic-${format}-adapter`,
      extractorVersion: '1.0.0',
      extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
      extractionStartedAt: now,
      extractionCompletedAt: now,
      extractionDurationMs: 10,
      extractionStatus: overrides?.extractionStatus ?? 'EXTRACTED',
      auditCorrelationId: `corr-${extractionId}`,
      outputChecksum: sha256(text),
    },
    content: {
      documentTitle: 'Dokumen Sintetis Inc 6',
      documentMetadata: {
        source: 'EXTRACTED_FROM_FILE',
        embeddedTitle: 'Dokumen Sintetis Inc 6',
        embeddedAuthor: null,
        subject: null,
        keywords: ['synthetic'],
        creationDate: now,
        modificationDate: now,
        pageCount: overrides?.pageCount === undefined ? (format === 'pdf' ? 1 : null) : overrides.pageCount,
        slideCount: overrides?.slideCount === undefined ? (format === 'pptx' ? 1 : null) : overrides.slideCount,
        language: 'id',
      },
      sections:
        format === 'docx'
          ? [{ sectionId: 'sec-0', title: 'Prosedur', headingLevel: 1, blockIds: blocks.map((b) => b.blockId) }]
          : [],
      headings: [],
      paragraphs: blocks,
      tables: [],
      contentBlocks: blocks,
      sourceReferences: refs,
    },
    quality: {
      extractedCharacterCount: text.length,
      extractedWordCount: text.trim() ? text.trim().split(/\s+/).length : 0,
      extractedBlockCount: blocks.length,
      extractionWarnings: overrides?.warnings ?? [],
      missingContentIndicators: overrides?.missingContentIndicators ?? [],
      ocrRequired: overrides?.ocrRequired ?? false,
      ocrRequiredLocations: overrides?.ocrRequiredLocations ?? [],
    },
    governanceDiscrepancies: [],
  };
}

function setup() {
  const metaRepo = new SyntheticFirestoreMetadataRepository();
  const storageRepo = new SyntheticPrivateObjectStorageRepository();
  const orchestrator = new ExtractionPersistenceOrchestrator(metaRepo, storageRepo);
  return { metaRepo, storageRepo, orchestrator };
}

describe('CR-002E Increment 6 — Persistence & OCR Handover (PERS-OCR-001..040)', () => {
  // ---- HYBRID PERSISTENCE & METADATA ----
  it('PERS-OCR-001: persists bounded metadata record without embedding full content body', async () => {
    const { orchestrator, metaRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(out.ok, true);
    assert.equal(out.state, 'READ_BACK_VERIFIED');
    assert.equal(out.distributedAtomicTransactionClaimed, false);
    assert.equal(out.publishable, false);
    const saved = await metaRepo.findById('ext-doc-inc6-001-v1');
    assert.ok(saved);
    assert.equal('structuredContent' in (saved as unknown as Record<string, unknown>), false);
    assert.equal(saved.indexed, false);
    assert.equal(saved.retentionPolicyStatus, 'PROVISIONAL_NO_AUTO_DELETE');
  });

  it('PERS-OCR-002: rejects metadata write that attempts to embed full structuredContent', async () => {
    const { metaRepo, orchestrator } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.ok(out.metadata);
    await assert.rejects(
      () =>
        metaRepo.saveMetadata({
          ...out.metadata!,
          structuredContent: { forbidden: true },
        } as unknown as HybridExtractionMetadataRecord),
      /METADATA_MUST_NOT_EMBED_FULL_CONTENT/
    );
  });

  it('PERS-OCR-003: serializes full structured content JSON into private object storage with SHA-256', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.ok(out.storageRef);
    assert.equal(out.storageRef.bucketType, 'PRIVATE_OBJECT_STORAGE');
    assert.equal(out.storageRef.contentType, 'application/json');
    assert.match(out.storageRef.checksumSha256, /^[a-f0-9]{64}$/);
    assert.equal(out.storageRef.storagePath.includes('://'), false);
    const raw = await storageRepo.rawReadForVerification(out.storageRef.storagePath);
    assert.ok(raw);
    const parsed = JSON.parse(raw.serializedJson);
    assert.equal(parsed.contentBlocksCount, 1);
    assert.equal(parsed.sourceReferencesCount, 1);
  });

  it('PERS-OCR-004: enforces SHA-256 content checksum mismatch rejection on storage write', async () => {
    const { storageRepo } = setup();
    await assert.rejects(
      () =>
        storageRepo.putContent({
          airportCode: 'CGK',
          documentId: 'doc-1',
          versionId: 'v1',
          extractionId: 'ext-1',
          serializedJson: '{"hello":"world"}',
          expectedChecksumSha256: 'a'.repeat(64),
        }),
      /CONTENT_CHECKSUM_MISMATCH/
    );
  });

  it('PERS-OCR-005: enforces strict documentId, versionId, and sourceFileSha256 binding', async () => {
    const { orchestrator } = setup();
    const bad = makeResult({ sourceFileSha256: 'not-a-sha256' });
    const out = await orchestrator.persistExtractionResult({
      result: bad,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('SOURCE_FILE_SHA256_INVALID'));
  });

  it('PERS-OCR-006: rejects path traversal, arbitrary paths, and public/signed URL patterns', () => {
    assert.equal(validatePrivateStoragePath('../secret.json', 'CGK').valid, false);
    assert.equal(validatePrivateStoragePath('https://public.example/file.json', 'CGK').valid, false);
    assert.equal(validatePrivateStoragePath('airports/CGK/documents/foo.json', 'CGK').valid, false);
    assert.equal(
      validatePrivateStoragePath('airports/CGK/extractions/doc1/v1/ext1.json?token=123', 'CGK').valid,
      false
    );
    assert.equal(
      validatePrivateStoragePath('airports/SUB/extractions/doc1/v1/ext1.json', 'CGK').valid,
      false
    );
    assert.throws(() =>
      buildServerExtractionStoragePath({
        airportCode: 'CGK',
        documentId: '../escape',
        versionId: 'v1',
        extractionId: 'ext1',
      })
    );
  });

  it('PERS-OCR-007: rejects oversized extracted JSON payloads', async () => {
    const { orchestrator } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      maxContentBytes: 100,
    });
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('CONTENT_OVERSIZED_REJECTED'));
  });

  it('PERS-OCR-008: rejects empty payload on direct storage putContent', async () => {
    const { storageRepo } = setup();
    await assert.rejects(
      () =>
        storageRepo.putContent({
          airportCode: 'CGK',
          documentId: 'doc-1',
          versionId: 'v1',
          extractionId: 'ext-empty',
          serializedJson: '',
          expectedChecksumSha256: sha256(''),
        }),
      /CONTENT_EMPTY_REJECTED/
    );
  });

  // ---- IDEMPOTENCY, DUPLICATES, PARTIAL FAILURE & RECOVERY ----
  it('PERS-OCR-009: guarantees idempotent re-execution without duplicate records', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    const res = makeResult();
    const first = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const second = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(second.duplicateSkipped, true);
    assert.equal((await metaRepo.listAll()).length, 1);
    assert.equal((await storageRepo.listAllStoredRefs()).length, 1);
  });

  it('PERS-OCR-010: prevents duplicate extractionId conflict with different input hash', async () => {
    const { orchestrator } = setup();
    const first = makeResult({ extractionId: 'ext-dup', versionId: 'v1' });
    const second = makeResult({
      extractionId: 'ext-dup',
      versionId: 'v2',
      sourceFileSha256: sha256('different-content'),
    });
    assert.equal(
      (
        await orchestrator.persistExtractionResult({
          result: first,
          confidentialityLevel: 'L2_INTERNAL',
          fileSecurityStatus: 'CLEAN',
          isActualDocument: false,
          allowSyntheticInIsolatedTest: true,
        })
      ).ok,
      true
    );
    const conflict = await orchestrator.persistExtractionResult({
      result: second,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(conflict.ok, false);
    assert.ok(conflict.reasons.includes('DUPLICATE_EXTRACTION_ID_CONFLICT'));
  });

  it('PERS-OCR-011: handles transient storage failure with controlled retry and succeeds', async () => {
    const { orchestrator, storageRepo } = setup();
    storageRepo.failNextWriteError = 'TRANSIENT_STORAGE_TIMEOUT';
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      maxRetryAttempts: 2,
    });
    assert.equal(out.ok, true);
    assert.equal(storageRepo.writeAttempts, 2);
    assert.ok(orchestrator.getAuditTrail().some((a) => a.outcome === 'RETRY'));
  });

  it('PERS-OCR-012: handles partial persistence failure (metadata write fails) and tracks orphan', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    metaRepo.failNextWriteError = 'FIRESTORE_WRITE_UNAVAILABLE';
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      maxRetryAttempts: 1,
    });
    assert.equal(out.ok, false);
    assert.equal(out.state, 'FAILED_PARTIAL');
    assert.equal(out.publishable, false);
    assert.equal(out.orphanDetectedPaths.length, 1);
    assert.equal((await storageRepo.listAllStoredRefs()).length, 1);
    assert.equal((await metaRepo.listAll()).length, 0);
  });

  it('PERS-OCR-013: reconciles orphan objects by quarantining without permanent deletion', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    metaRepo.failNextWriteError = 'FIRESTORE_WRITE_DOWN';
    const failed = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      maxRetryAttempts: 1,
    });
    const orphanPath = failed.orphanDetectedPaths[0];
    const report = await orchestrator.reconcileOrphans('2026-12-27T02:05:00.000Z');
    assert.deepEqual(report.orphanObjectPaths, [orphanPath]);
    assert.deepEqual(report.quarantinedOrphanPaths, [orphanPath]);
    assert.equal(await storageRepo.isObjectQuarantined(orphanPath), true);
    // Object still exists (NO automatic permanent deletion!)
    assert.equal((await storageRepo.listAllStoredRefs()).length, 1);
  });

  it('PERS-OCR-014: detects dangling metadata when backing storage object is missing', async () => {
    const { orchestrator, metaRepo } = setup();
    const res = makeResult();
    const out = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    // Simulate separate empty storage repo pointing to dangling metadata
    const emptyStorage = new SyntheticPrivateObjectStorageRepository();
    const reconOrch = new ExtractionPersistenceOrchestrator(metaRepo, emptyStorage);
    const report = await reconOrch.reconcileOrphans();
    assert.ok(out.metadata);
    assert.deepEqual(report.danglingMetadataIds, [out.metadata!.extractionId]);
  });

  it('PERS-OCR-015: detects tampered object bytes on authorized read-back verification', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    storageRepo.tamperObjectForTest(out.storageRef!.storagePath, '{"tampered":true}');
    const read = await storageRepo.retrieveAuthorizedContent({
      ref: out.storageRef!,
      metadata: out.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-r1' },
    });
    assert.equal(read.allowed, false);
    assert.equal(read.integrityVerified, false);
    assert.ok(read.reasons.includes('READ_BACK_CHECKSUM_MISMATCH'));
  });

  it('PERS-OCR-016: rejects retrieval of uncommitted extraction state', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const read = await storageRepo.retrieveAuthorizedContent({
      ref: out.storageRef!,
      metadata: { ...out.metadata!, persistenceState: 'CONTENT_STAGED' },
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-r2' },
    });
    assert.equal(read.allowed, false);
    assert.ok(read.reasons.some((r) => r.startsWith('UNCOMMITTED_OR_UNAVAILABLE_STATE:')));
  });

  // ---- AUTHORIZATION, AIRPORT SCOPE, CONFIDENTIALITY & VERSIONS ----
  it('PERS-OCR-017: authorizes valid CGK actor read-back with verified integrity', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const read = await storageRepo.retrieveAuthorizedContent({
      ref: out.storageRef!,
      metadata: out.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-ok' },
    });
    assert.equal(read.allowed, true);
    assert.equal(read.integrityVerified, true);
    assert.equal(read.data?.extractionId, out.metadata!.extractionId);
  });

  it('PERS-OCR-018: denies unauthorized missing actor on metadata and content retrieval', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const mRead = await metaRepo.getAuthorizedMetadata(out.metadata!.extractionId, {
      actor: null,
      airportCode: 'CGK',
      auditCorrelationId: 'corr-unauth',
    });
    const cRead = await storageRepo.retrieveAuthorizedContent({
      ref: out.storageRef!,
      metadata: out.metadata!,
      access: { actor: null, airportCode: 'CGK', auditCorrelationId: 'corr-unauth' },
    });
    assert.equal(mRead.allowed, false);
    assert.equal(cRead.allowed, false);
    assert.ok(cRead.reasons.includes('ACTOR_MISSING'));
  });

  it('PERS-OCR-019: rejects cross-airport content retrieval (SUB actor accessing CGK record)', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult({ airportCode: 'CGK' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const read = await storageRepo.retrieveAuthorizedContent({
      ref: out.storageRef!,
      metadata: out.metadata!,
      access: { actor: SUB_ACTOR, airportCode: 'SUB', auditCorrelationId: 'corr-x' },
    });
    assert.equal(read.allowed, false);
    assert.ok(read.reasons.includes('STORAGE_PATH_AIRPORT_MISMATCH'));
  });

  it('PERS-OCR-020: enforces confidentiality inheritance (null & L3/L4 blocked without clearance)', async () => {
    const { orchestrator, storageRepo } = setup();
    const nullOut = await orchestrator.persistExtractionResult({
      result: makeResult({ extractionId: 'ext-null', versionId: 'v1' }),
      confidentialityLevel: null,
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const l4Out = await orchestrator.persistExtractionResult({
      result: makeResult({ extractionId: 'ext-l4', versionId: 'v2', documentId: 'doc-l4' }),
      confidentialityLevel: 'L4_CONFIDENTIAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const nullRead = await storageRepo.retrieveAuthorizedContent({
      ref: nullOut.storageRef!,
      metadata: nullOut.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-n' },
    });
    const l4Denied = await storageRepo.retrieveAuthorizedContent({
      ref: l4Out.storageRef!,
      metadata: l4Out.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-l4d' },
    });
    const l4Allowed = await storageRepo.retrieveAuthorizedContent({
      ref: l4Out.storageRef!,
      metadata: l4Out.metadata!,
      access: { actor: RESTRICTED_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-l4a' },
    });
    assert.equal(nullRead.allowed, false);
    assert.equal(l4Denied.allowed, false);
    assert.equal(l4Allowed.allowed, true);
  });

  it('PERS-OCR-021: rejects persisting or retrieving QUARANTINED / BLOCKED documents', async () => {
    const { orchestrator, storageRepo } = setup();
    const qOut = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'QUARANTINED',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(qOut.ok, false);
    assert.ok(qOut.reasons.includes('SECURITY_NOT_CLEAN:QUARANTINED'));

    const cleanOut = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const blockedRead = await storageRepo.retrieveAuthorizedContent({
      ref: cleanOut.storageRef!,
      metadata: { ...cleanOut.metadata!, fileSecurityStatus: 'BLOCKED' },
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-blk' },
    });
    assert.equal(blockedRead.allowed, false);
    assert.ok(blockedRead.reasons.includes('SECURITY_HOLD:BLOCKED'));
  });

  it('PERS-OCR-022: new version never overwrites prior version and marks prior SUPERSEDED', async () => {
    const { orchestrator, metaRepo } = setup();
    const v1 = await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-ver', versionId: 'v1', extractionId: 'ext-v1' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const v2 = await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-ver', versionId: 'v2', extractionId: 'ext-v2' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(v1.ok, true);
    assert.equal(v2.ok, true);
    const oldMeta = await metaRepo.findById('ext-v1');
    const newMeta = await metaRepo.findById('ext-v2');
    assert.equal(oldMeta?.persistenceState, 'SUPERSEDED');
    assert.equal(oldMeta?.isActiveVersion, false);
    assert.equal(oldMeta?.isHistorical, true);
    assert.equal(newMeta?.isActiveVersion, true);
    assert.equal((await metaRepo.listByDocument('doc-ver')).length, 2);
  });

  it('PERS-OCR-023: enforces historical access opt-in on superseded versions', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-hist', versionId: 'v1', extractionId: 'ext-h1' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-hist', versionId: 'v2', extractionId: 'ext-h2' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const oldMeta = (await metaRepo.findById('ext-h1'))!;
    const denied = await storageRepo.retrieveAuthorizedContent({
      ref: oldMeta.contentStorageRef,
      metadata: oldMeta,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-hd' },
    });
    const allowed = await storageRepo.retrieveAuthorizedContent({
      ref: oldMeta.contentStorageRef,
      metadata: oldMeta,
      access: {
        actor: VALID_ACTOR,
        airportCode: 'CGK',
        allowHistoricalAccess: true,
        auditCorrelationId: 'corr-ha',
      },
    });
    assert.equal(denied.allowed, false);
    assert.ok(denied.reasons.includes('HISTORICAL_ACCESS_REQUIRED'));
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.historicalOnly, true);
  });

  it('PERS-OCR-024: superseded extraction is never eligible for active knowledge indexing', async () => {
    const { orchestrator, metaRepo } = setup();
    await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-sup-idx', versionId: 'v1', extractionId: 'ext-s1' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    await orchestrator.persistExtractionResult({
      result: makeResult({ documentId: 'doc-sup-idx', versionId: 'v2', extractionId: 'ext-s2' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const oldMeta = (await metaRepo.findById('ext-s1'))!;
    const evalRes = evaluateKnowledgeIndexingHandover({
      metadata: oldMeta,
      sourceReference: null,
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: false,
    });
    assert.equal(evalRes.indexingEligible, false);
    assert.ok(evalRes.reasons.includes('VERSION_NOT_ACTIVE_OR_HISTORICAL'));
  });

  it('PERS-OCR-025: detects version mismatch between storageRef and metadata record', async () => {
    const { orchestrator, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult({ versionId: 'v1' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const read = await storageRepo.retrieveAuthorizedContent({
      ref: { ...out.storageRef!, versionId: 'v2' },
      metadata: out.metadata!,
      access: { actor: VALID_ACTOR, airportCode: 'CGK', auditCorrelationId: 'corr-vm' },
    });
    assert.equal(read.allowed, false);
    assert.ok(read.reasons.includes('STORAGE_REF_METADATA_BINDING_MISMATCH'));
  });

  // ---- OCR HANDOVER CONTRACT (NO OCR EXECUTION) ----
  it('PERS-OCR-026: generates HIGH-priority OCR handover for image-only PDF page', () => {
    const res = makeResult({
      extractionStatus: 'OCR_REQUIRED',
      ocrRequired: true,
      warnings: ['IMAGE_ONLY_PDF_DETECTED'],
    });
    const ref = res.content.sourceReferences[0];
    const ocr = generateOcrHandoverRecords({
      result: {
        ...res,
        content: {
          ...res.content,
          contentBlocks: [
            {
              blockId: ref.blockId,
              sequenceOrder: 1,
              sourceRefId: ref.referenceId,
              blockType: 'OCR_REQUIRED_BLOCK',
              ocrReason: 'IMAGE_ONLY_PDF',
              content: '',
            },
          ],
        },
      },
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
    });
    assert.equal(ocr.summaryStatus, 'OCR_REQUIRED');
    assert.equal(ocr.grantsSecurityClearance, false);
    assert.equal(ocr.ocrExecuted, false);
    assert.equal(ocr.candidates[0].priorityProposal, 'HIGH');
    assert.equal(ocr.candidates[0].ocrCandidateReason, 'IMAGE_ONLY_PDF');
    assert.equal(ocr.candidates[0].processingEligibility, 'ELIGIBLE_DEFERRED_NO_ENGINE');
  });

  it('PERS-OCR-027: generates OCR handover for mixed text/image pages', () => {
    const res = makeResult({
      extractionStatus: 'PARTIAL',
      ocrRequired: true,
      warnings: ['MIXED_CONTENT_PAGE_IMAGE_PRESENT'],
    });
    const ocr = generateOcrHandoverRecords({
      result: {
        ...res,
        quality: { ...res.quality, ocrRequiredLocations: [res.content.sourceReferences[0]] },
      },
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
    });
    assert.equal(ocr.summaryStatus, 'OCR_REQUIRED');
    assert.equal(ocr.candidates[0].ocrCandidateReason, 'MIXED_CONTENT_PAGE');
    assert.equal(ocr.candidates[0].ocrExecuted, false);
  });

  it('PERS-OCR-028: emits NEEDS_REVIEW for image placeholders and unsupported visuals', () => {
    const res = makeResult({
      warnings: ['UNSUPPORTED_VISUAL_CHART_DETECTED'],
    });
    const ref = res.content.sourceReferences[0];
    const ocr = generateOcrHandoverRecords({
      result: {
        ...res,
        content: {
          ...res.content,
          contentBlocks: [
            {
              blockId: ref.blockId,
              sequenceOrder: 1,
              sourceRefId: ref.referenceId,
              blockType: 'IMAGE_PLACEHOLDER',
              altText: null,
              content: '',
            },
          ],
        },
      },
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
    });
    assert.equal(ocr.summaryStatus, 'NEEDS_REVIEW');
    assert.ok(ocr.candidates.some((c) => c.ocrCandidateReason === 'IMAGE_PLACEHOLDER'));
    assert.ok(ocr.candidates.some((c) => c.ocrCandidateReason === 'UNSUPPORTED_VISUAL_CONTENT'));
  });

  it('PERS-OCR-029: emits UNKNOWN status when OCR evidence is insufficient', () => {
    const res = makeResult({ contentBlocks: [], sourceReferences: [] });
    const ocr = generateOcrHandoverRecords({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      unknownOcrEvidence: true,
    });
    assert.equal(ocr.summaryStatus, 'UNKNOWN');
    assert.equal(ocr.candidates[0].ocrCandidateReason, 'UNKNOWN');
    assert.equal(ocr.candidates[0].processingEligibility, 'NEEDS_REVIEW');
  });

  it('PERS-OCR-030: OCR handover never grants security clearance and blocks quarantined/restricted docs', () => {
    const res = makeResult({ extractionStatus: 'OCR_REQUIRED', ocrRequired: true });
    const ocrQ = generateOcrHandoverRecords({
      result: {
        ...res,
        quality: { ...res.quality, ocrRequiredLocations: [res.content.sourceReferences[0]] },
      },
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'QUARANTINED',
      isActualDocument: false,
    });
    const ocrC = generateOcrHandoverRecords({
      result: {
        ...res,
        quality: { ...res.quality, ocrRequiredLocations: [res.content.sourceReferences[0]] },
      },
      confidentialityLevel: 'L4_CONFIDENTIAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
    });
    assert.equal(ocrQ.grantsSecurityClearance, false);
    assert.equal(ocrQ.candidates[0].processingEligibility, 'BLOCKED_SECURITY_CLEARANCE');
    assert.equal(ocrC.candidates[0].processingEligibility, 'BLOCKED_CONFIDENTIALITY');
  });

  // ---- KNOWLEDGE INDEXING HANDOVER (NO EMBEDDINGS / NO AI) ----
  it('PERS-OCR-031: persistence success NEVER auto-activates knowledge indexing', async () => {
    const { orchestrator } = setup();
    const res = makeResult();
    const out = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    assert.equal(out.metadata?.indexed, false);
    assert.equal(out.metadata?.indexingHandoverStatus, 'NOT_ELIGIBLE');
  });

  it('PERS-OCR-032: indexing handover separates approval, validity, publication, and format policy', async () => {
    const { orchestrator } = setup();
    const res = makeResult({ format: 'pdf' });
    const out = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const unapproved = evaluateKnowledgeIndexingHandover({
      metadata: out.metadata!,
      sourceReference: res.content.sourceReferences[0],
      approvalStatus: 'DRAFT',
      validityStatus: 'ACTIVE',
      publicationStatus: 'NOT_PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: false,
    });
    const approvedPolicyBlocked = evaluateKnowledgeIndexingHandover({
      metadata: out.metadata!,
      sourceReference: res.content.sourceReferences[0],
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: false,
    });
    assert.equal(unapproved.indexingEligible, false);
    assert.equal(unapproved.indexingStatus, 'DEFERRED_PENDING_APPROVAL');
    assert.equal(approvedPolicyBlocked.indexingEligible, false);
    assert.equal(approvedPolicyBlocked.indexingStatus, 'DEFERRED_POLICY_BLOCKED');
    assert.equal(approvedPolicyBlocked.vectorCreated, false);
    assert.equal(approvedPolicyBlocked.embeddingCreated, false);
    assert.equal(approvedPolicyBlocked.aiProviderCalled, false);
  });

  it('PERS-OCR-033: blocks speaker notes from knowledge indexing handover', async () => {
    const { orchestrator } = setup();
    const res = makeResult({ format: 'pptx' });
    const out = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      allowSyntheticPptxInIsolatedTest: true,
    });
    const idx = evaluateKnowledgeIndexingHandover({
      metadata: out.metadata!,
      sourceReference: res.content.sourceReferences[0],
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['CGK'],
      containsSpeakerNotes: true,
    });
    assert.equal(idx.indexingEligible, false);
    assert.ok(idx.reasons.includes('SPEAKER_NOTES_INDEXING_RESTRICTED'));
  });

  it('PERS-OCR-034: blocks indexing handover for cross-airport and restricted confidentiality', async () => {
    const { orchestrator } = setup();
    const res = makeResult({ airportCode: 'CGK' });
    const out = await orchestrator.persistExtractionResult({
      result: res,
      confidentialityLevel: 'L3_RESTRICTED',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
    });
    const idx = evaluateKnowledgeIndexingHandover({
      metadata: out.metadata!,
      sourceReference: res.content.sourceReferences[0],
      approvalStatus: 'APPROVED',
      validityStatus: 'ACTIVE',
      publicationStatus: 'PUBLISHED',
      allowedAirportScope: ['SUB'],
      containsSpeakerNotes: false,
    });
    assert.equal(idx.indexingEligible, false);
    assert.ok(idx.reasons.includes('AIRPORT_SCOPE_DENIED'));
    assert.ok(idx.reasons.includes('CONFIDENTIALITY_RESTRICTED:L3_RESTRICTED'));
  });

  // ---- FACTUAL QUALITY EVALUATOR (ISS-EXT-002) ----
  it('PERS-OCR-035: computes factual quality indicators without hardcoded score or accuracy percentage', () => {
    const res = makeResult({
      warnings: ['UNSUPPORTED_CHART_SKIPPED'],
      missingContentIndicators: ['FOOTER_MISSING'],
      ocrRequired: true,
    });
    const report = evaluateFactualExtractionQuality(res, { ocrCandidateCount: 1 });
    assert.equal(report.scoreBasis, 'FACTUAL_INDICATORS_ONLY');
    assert.equal(report.hardcodedQualityScore, null);
    assert.equal(report.accuracyPercentage, null);
    assert.equal(report.processedSourceUnitCount, 1);
    assert.equal(report.extractedBlockCount, 1);
    assert.equal(report.validSourceReferenceCount, 1);
    assert.equal(report.invalidSourceReferenceCount, 0);
    assert.equal(report.warningCount, 1);
    assert.equal(report.missingContentIndicatorCount, 1);
    assert.equal(report.unsupportedContentIndicatorCount, 1);
    assert.equal(report.ocrCandidateCount, 1);
    assert.equal(report.needsManualReview, true);
  });

  it('PERS-OCR-036: flags integrity failure when source reference is mismatched in quality report', () => {
    const res = makeResult();
    const tamperedRef: SourceReference = {
      ...res.content.sourceReferences[0],
      documentId: 'other-doc',
    };
    const report = evaluateFactualExtractionQuality({
      ...res,
      content: { ...res.content, sourceReferences: [tamperedRef] },
    });
    assert.equal(report.integrityValidationPassed, false);
    assert.equal(report.invalidSourceReferenceCount, 1);
    assert.equal(report.needsManualReview, true);
  });

  it('PERS-OCR-037: confirms hardcoded extractionQualityScore: 0.92 was remediated in CR-002F Phase 1 (ISS-EXT-002)', () => {
    const content = fs.readFileSync(
      path.resolve(process.cwd(), 'server/services/knowledgeService.ts'),
      'utf8'
    );
    assert.equal(content.includes('extractionQualityScore: 0.92'), false);
    assert.ok(content.includes('evaluateStructuredTextFactualSummary'));
  });

  // ---- GOVERNANCE, ACTUAL DOC BLOCK, PPTX DISABLED, NO LIVE MUTATION ----
  it('PERS-OCR-038: blocks actual corporate document persistence unconditionally', async () => {
    const { orchestrator, metaRepo, storageRepo } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: true,
      allowSyntheticInIsolatedTest: false,
    });
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('ACTUAL_DOCUMENT_PROCESSING_AND_PERSISTENCE_BLOCKED'));
    assert.equal((await metaRepo.listAll()).length, 0);
    assert.equal((await storageRepo.listAllStoredRefs()).length, 0);
  });

  it('PERS-OCR-039: rejects synthetic production fallback when allowSyntheticInIsolatedTest is false', async () => {
    const { orchestrator } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult(),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: false,
    });
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('SYNTHETIC_ISOLATION_FLAG_REQUIRED'));
  });

  it('PERS-OCR-040: confirms PPTX upload remains disabled in policy and rejected without double gate', async () => {
    const cap = getFormatCapability('.pptx');
    assert.equal(cap?.uploadEnabled, false);
    assert.equal(cap?.processingSupported, false);
    assert.equal(cap?.publishable, false);
    assert.equal(cap?.aiSourceEligible, false);

    const { orchestrator } = setup();
    const out = await orchestrator.persistExtractionResult({
      result: makeResult({ format: 'pptx' }),
      confidentialityLevel: 'L2_INTERNAL',
      fileSecurityStatus: 'CLEAN',
      isActualDocument: false,
      allowSyntheticInIsolatedTest: true,
      allowSyntheticPptxInIsolatedTest: false,
    });
    assert.equal(out.ok, false);
    assert.ok(out.reasons.includes('PPTX_UPLOAD_AND_PROCESSING_DISABLED'));
  });
});
