/**
 * ARFF CORE — CR-002E Increment 4A
 * Isolated Subprocess Parser Hardening Test Suite: ISO-001 through ISO-040.
 *
 * - Runs REAL OS subprocesses (child_process.spawn with shell: false, env allowlist, detached pg kill).
 * - ZERO live Firestore/Storage mutations. ZERO new npm dependencies.
 * - Actual document processing REMAINS BLOCKED.
 * - Honestly asserts preview runtime capability gaps (productionSandboxReady === false).
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  EXTRACTION_SCHEMA_VERSION,
  validateStructuredContent,
  type ExtractionSecurityContext,
  type PdfSourceLocator,
  type DocxSourceLocator,
} from '../shared/extractionContract.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import {
  ALLOWED_SUBPROCESS_ENV_KEYS,
  ParserExecutionError,
  buildSanitizedSubprocessEnv,
  type ParserExecutionRequest,
} from '../server/services/parserIsolationContracts.ts';
import {
  ParserExecutionOrchestrator,
  ParserIsolationService,
  probeRuntimeIsolationCapabilities,
} from '../server/services/parserIsolationService.ts';
import {
  buildPageLabelPdf,
  buildSinglePageNativeTextPdf,
} from './fixtures/syntheticPdfBuilder.ts';
import {
  buildBasicDocx,
  buildStructuredDocx,
} from './fixtures/syntheticDocxBuilder.ts';

function sha256(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

let seq = 1;
function nextExecId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}-${Date.now()}`;
}

function makeReq(
  parserType: 'pdf' | 'docx' | 'pptx',
  inputBytes: Uint8Array,
  overrides: Partial<ParserExecutionRequest> = {},
  ctxOverrides: Partial<ExtractionSecurityContext> = {}
): ParserExecutionRequest {
  const hash = sha256(inputBytes);
  const ctx: ExtractionSecurityContext = {
    documentId: 'doc-iso-001',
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
    sourceObjectGeneration: 'gen-iso-1',
    expectedObjectGeneration: 'gen-iso-1',
    clearanceValid: true,
    isActualDocument: false,
    allowSyntheticInIsolatedTest: true,
    ...ctxOverrides,
  };
  return {
    executionId: overrides.executionId ?? nextExecId(`iso-${parserType}`),
    parserType,
    documentId: ctx.documentId,
    versionId: ctx.versionId,
    airportCode: ctx.airportCode,
    sourceFileSha256: hash,
    inputBytes,
    securityContext: ctx,
    auditCorrelationId: 'corr-iso-001',
    ...overrides,
  };
}

describe('CR-002E Increment 4A — Parser Isolation (ISO-001..ISO-040)', () => {
  const service = new ParserIsolationService();
  const samplePdf = buildSinglePageNativeTextPdf();
  const sampleDocx = buildBasicDocx({});

  // ---- PROCESS LIFECYCLE ----
  it('ISO-001: probes actual runtime capabilities honestly without inflating sandbox readiness', () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.childProcessSpawn, 'SUPPORTED');
    assert.equal(caps.workerThreads, 'SUPPORTED');
    assert.equal(caps.processGroupKill, 'SUPPORTED');
    assert.equal(caps.tmpDirWritable, 'SUPPORTED');
    assert.equal(caps.productionSandboxReady, false);
  });

  it('ISO-002: executes controlled subprocess startup and verifies exitCode=0 & cleanup', async () => {
    const res = await service.executeIsolated(makeReq('pdf', samplePdf));
    assert.equal(res.telemetry.finalState, 'COMPLETED');
    assert.equal(res.telemetry.exitCode, 0);
    assert.equal(res.telemetry.cleanedUp, true);
    assert.ok(res.telemetry.durationMs >= 0);
  });

  it('ISO-003: accepts valid execution request bound to document, version, and sha256', async () => {
    const res = await service.executeIsolated(makeReq('docx', sampleDocx));
    assert.equal(res.extractionResult.identity.documentId, 'doc-iso-001');
    assert.equal(res.extractionResult.identity.versionId, 'v1');
    assert.equal(res.extractionResult.provenance.extractionSchemaVersion, EXTRACTION_SCHEMA_VERSION);
  });

  it('ISO-004: rejects invalid/incomplete execution request prior to spawning', async () => {
    await assert.rejects(
      () => service.executeIsolated(makeReq('pdf', samplePdf, { executionId: '' })),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'INVALID_EXECUTION_REQUEST'
    );
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq('pdf', samplePdf, { parserType: 'xlsx' as unknown as 'pdf' })
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'UNSUPPORTED_PARSER_TYPE'
    );
  });

  it('ISO-005: records complete successful execution lifecycle states', async () => {
    const res = await service.executeIsolated(makeReq('pdf', samplePdf));
    assert.ok(res.telemetry.stateHistory.includes('CREATED'));
    assert.ok(res.telemetry.stateHistory.includes('VALIDATING'));
    assert.ok(res.telemetry.stateHistory.includes('STARTING'));
    assert.ok(res.telemetry.stateHistory.includes('RUNNING'));
    assert.ok(res.telemetry.stateHistory.includes('COMPLETED'));
    assert.ok(res.telemetry.stateHistory.includes('CLEANED_UP'));
  });

  it('ISO-006: records failed execution lifecycle cleanly for corrupted input', async () => {
    const bad = new Uint8Array(Buffer.from('%PDF-1.4\nCORRUPT', 'utf8'));
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(makeReq('pdf', bad));
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.telemetry?.finalState, 'FAILED');
    assert.equal(caught.telemetry?.cleanedUp, true);
  });

  it('ISO-007: rejects duplicate executionId and ignores duplicate IPC completion messages', async () => {
    const execId = nextExecId('dup-id');
    await service.executeIsolated(makeReq('pdf', samplePdf, { executionId: execId }));
    await assert.rejects(
      () => service.executeIsolated(makeReq('pdf', samplePdf, { executionId: execId })),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'PARSER_DUPLICATE_EXECUTION_ID'
    );

    const dupMsg = await service.executeIsolated(
      makeReq('pdf', samplePdf, { __testFaultMode: 'duplicate_complete' })
    );
    assert.equal(dupMsg.telemetry.finalState, 'COMPLETED');
  });

  it('ISO-008: handles unexpected subprocess crash cleanly with cleanup', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'crash' }));
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_UNEXPECTED_EXIT');
    assert.equal(caught.telemetry?.exitCode, 42);
    assert.equal(caught.telemetry?.cleanedUp, true);
  });

  // ---- EXECUTION SECURITY ----
  it('ISO-009: rejects arbitrary executable field from caller', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated({
          ...makeReq('pdf', samplePdf),
          executable: '/bin/sh',
        } as unknown as ParserExecutionRequest),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'ARBITRARY_EXECUTABLE_FORBIDDEN'
    );
  });

  it('ISO-010: rejects arbitrary CLI arguments field from caller', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated({
          ...makeReq('pdf', samplePdf),
          args: ['-e', 'process.exit(0)'],
        } as unknown as ParserExecutionRequest),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'ARBITRARY_ARGS_FORBIDDEN'
    );
  });

  it('ISO-011: prevents shell injection by forbidding shell option', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated({
          ...makeReq('pdf', samplePdf),
          shell: true,
        } as unknown as ParserExecutionRequest),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'SHELL_EXECUTION_FORBIDDEN'
    );
  });

  it('ISO-012: enforces strict environment allowlist on subprocess env builder', () => {
    const built = buildSanitizedSubprocessEnv({
      PATH: '/usr/bin',
      NODE_ENV: 'test',
      TZ: 'UTC',
      UNLISTED_VAR: 'drop-me',
    });
    for (const k of Object.keys(built)) {
      assert.ok(ALLOWED_SUBPROCESS_ENV_KEYS.includes(k), `Unexpected env key ${k}`);
    }
    assert.equal('UNLISTED_VAR' in built, false);
  });

  it('ISO-013: excludes sensitive credentials/tokens inside actual running subprocess', async () => {
    process.env.SESSION_SECRET = 'SYNTHETIC_DUMMY_SECRET';
    process.env.FIREBASE_ADMIN_KEY = 'SYNTHETIC_DUMMY_FB';
    process.env.INITIAL_ADMIN_UID = 'SYNTHETIC_DUMMY_UID';
    process.env.GOOGLE_API_KEY = 'SYNTHETIC_DUMMY_GOOGLE';
    try {
      let caught: (ParserExecutionError & { diagnostics?: { envKeys?: string[] } }) | null = null;
      try {
        await service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'env_probe' }));
      } catch (e) {
        caught = e as ParserExecutionError & { diagnostics?: { envKeys?: string[] } };
      }
      assert.ok(caught);
      const keys = caught.diagnostics?.envKeys ?? [];
      assert.equal(keys.includes('SESSION_SECRET'), false);
      assert.equal(keys.includes('FIREBASE_ADMIN_KEY'), false);
      assert.equal(keys.includes('INITIAL_ADMIN_UID'), false);
      assert.equal(keys.includes('GOOGLE_API_KEY'), false);
    } finally {
      delete process.env.SESSION_SECRET;
      delete process.env.FIREBASE_ADMIN_KEY;
      delete process.env.INITIAL_ADMIN_UID;
      delete process.env.GOOGLE_API_KEY;
    }
  });

  it('ISO-014: rejects unauthorized execution context (default-DENY)', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq('pdf', samplePdf, {}, { hasRequiredPermission: false })
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'EXTRACTION_SECURITY_DENIED'
    );
  });

  it('ISO-015: rejects actual corporate document execution', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq('pdf', samplePdf, {}, { isActualDocument: true, allowSyntheticInIsolatedTest: false })
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'EXTRACTION_SECURITY_DENIED'
    );
  });

  // ---- RESOURCE PROTECTION ----
  it('ISO-016: enforces hard wall-clock execution timeout', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, {
          __testFaultMode: 'hang',
          policyOverride: { timeoutMs: 250, gracefulKillTimeoutMs: 200 },
        })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_EXECUTION_TIMEOUT');
    assert.equal(caught.telemetry?.timedOut, true);
    assert.equal(caught.telemetry?.cleanedUp, true);
  });

  it('ISO-017: terminates hanging subprocess gracefully with SIGTERM', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, {
          __testFaultMode: 'hang',
          policyOverride: { timeoutMs: 1200, gracefulKillTimeoutMs: 600 },
        })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught?.telemetry);
    assert.equal(caught.telemetry.terminationReason, 'TIMEOUT_GRACEFUL');
    assert.equal(caught.telemetry.exitSignal, 'SIGTERM');
  });

  it('ISO-018: escalates to forced SIGKILL when subprocess ignores SIGTERM', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, {
          __testFaultMode: 'ignore_sigterm',
          policyOverride: { timeoutMs: 1200, gracefulKillTimeoutMs: 400 },
        })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught?.telemetry);
    assert.equal(caught.telemetry.terminationReason, 'TIMEOUT_FORCED');
    assert.equal(caught.telemetry.exitSignal, 'SIGKILL');
    assert.equal(caught.telemetry.cleanedUp, true);
  });

  it('ISO-019: verifies subprocess exit and collects factual RSS/CPU telemetry on completion', async () => {
    const res = await service.executeIsolated(makeReq('pdf', samplePdf));
    assert.equal(res.telemetry.exitCode, 0);
    assert.ok(typeof res.telemetry.peakRssBytes === 'number' && res.telemetry.peakRssBytes > 0);
    assert.ok(typeof res.telemetry.cpuUserMs === 'number' && res.telemetry.cpuUserMs >= 0);
  });

  it('ISO-020: rejects late output after timeout deadline', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, {
          __testFaultMode: 'late_output',
          __testDelayMs: 600,
          policyOverride: { timeoutMs: 250, gracefulKillTimeoutMs: 150 },
        })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_EXECUTION_TIMEOUT');
    assert.equal(caught.telemetry?.finalState, 'TIMED_OUT');
  });

  it('ISO-021: enforces maximum input byte size before spawning subprocess', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq('pdf', samplePdf, { policyOverride: { maxInputBytes: 20 } })
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'PARSER_INPUT_SIZE_EXCEEDED'
    );
  });

  it('ISO-022: rejects oversized IPC output from subprocess', async () => {
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, {
          __testFaultMode: 'oversized_output',
          policyOverride: { maxOutputBytes: 50_000, maxIpcMessageBytes: 50_000 },
        })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_OUTPUT_SIZE_EXCEEDED');
    assert.equal(caught.telemetry?.limitViolated, 'MAX_OUTPUT_BYTES');
  });

  it('ISO-023: enforces bounded concurrency across overlapping executions', async () => {
    const orch = new ParserExecutionOrchestrator();
    const policy = { maxConcurrentExecutions: 1, maxQueueSize: 2, timeoutMs: 10_000, gracefulKillTimeoutMs: 300, maxInputBytes: 5_000_000, maxOutputBytes: 5_000_000, maxIpcMessageBytes: 6_000_000, maxOldSpaceSizeMb: 512, maxRetries: 0 };
    const p1 = orch.execute(makeReq('pdf', samplePdf, { __testFaultMode: 'sleep_then_ok', __testDelayMs: 120 }), policy);
    const p2 = orch.execute(makeReq('pdf', samplePdf, { __testFaultMode: 'sleep_then_ok', __testDelayMs: 10 }), policy);
    assert.equal(orch.getActiveCount(), 1);
    assert.equal(orch.getQueuedCount(), 1);
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1.telemetry.finalState, 'COMPLETED');
    assert.equal(r2.telemetry.finalState, 'COMPLETED');
    assert.equal(orch.getActiveCount(), 0);
  });

  it('ISO-024: enforces FIFO queue capacity and returns backpressure error', async () => {
    const orch = new ParserExecutionOrchestrator();
    const policy = { maxConcurrentExecutions: 1, maxQueueSize: 1, timeoutMs: 10_000, gracefulKillTimeoutMs: 300, maxInputBytes: 5_000_000, maxOutputBytes: 5_000_000, maxIpcMessageBytes: 6_000_000, maxOldSpaceSizeMb: 512, maxRetries: 0 };
    const p1 = orch.execute(makeReq('pdf', samplePdf, { __testFaultMode: 'sleep_then_ok', __testDelayMs: 120 }), policy);
    const p2 = orch.execute(makeReq('pdf', samplePdf, { __testFaultMode: 'sleep_then_ok', __testDelayMs: 10 }), policy);
    await assert.rejects(
      () => orch.execute(makeReq('pdf', samplePdf), policy),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'PARSER_QUEUE_FULL'
    );
    await Promise.all([p1, p2]);
  });

  it('ISO-025: supports AbortSignal cancellation and cleans up temp directory', async () => {
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 150);
    let caught: ParserExecutionError | null = null;
    try {
      await service.executeIsolated(
        makeReq('pdf', samplePdf, { __testFaultMode: 'hang', signal: ac.signal })
      );
    } catch (e) {
      caught = e as ParserExecutionError;
    }
    assert.ok(caught instanceof ParserExecutionError);
    assert.equal(caught.code, 'PARSER_EXECUTION_CANCELLED');
    assert.equal(caught.telemetry?.finalState, 'CANCELLED');
    assert.equal(caught.telemetry?.cleanedUp, true);
  });

  it('ISO-026: documents memory protection honestly (Node heap cap != OS cgroup memory hard limit)', () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.osCgroupMemoryLimit, 'UNSUPPORTED');
    assert.equal(service.runner.getPolicy().maxOldSpaceSizeMb, 512);
    assert.equal(caps.productionSandboxReady, false);
  });

  it('ISO-027: documents CPU protection honestly (wall-clock timeout != OS cgroup CPU quota)', () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.osCgroupCpuQuota, 'UNSUPPORTED');
    assert.equal(caps.prlimitBinary, 'SUPPORTED');
    assert.equal(caps.productionSandboxReady, false);
  });

  it('ISO-028: verifies in-worker fetch block while honestly flagging OS network namespace gap', async () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.networkNamespaceRoot, 'BLOCKED');

    let caught: (ParserExecutionError & { diagnostics?: { fetchBlockedInWorker?: boolean } }) | null = null;
    try {
      await service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'network_probe' }));
    } catch (e) {
      caught = e as ParserExecutionError & { diagnostics?: { fetchBlockedInWorker?: boolean } };
    }
    assert.ok(caught);
    assert.equal(caught.code, 'NETWORK_PROBE_BLOCKED');
    assert.equal(caught.diagnostics?.fetchBlockedInWorker, true);
  });

  it('ISO-029: documents filesystem isolation gap honestly (dedicated tmpdir != OS mount sandbox)', () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.mountNamespace, 'BLOCKED');
    assert.equal(caps.dedicatedSandboxBinary, 'UNSUPPORTED');
    assert.equal(fs.existsSync('/tmp'), true);
  });

  // ---- INTEGRITY PROTECTION ----
  it('ISO-030: verifies actual input SHA-256 before spawning subprocess', async () => {
    const wrongHash = '0'.repeat(64);
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq(
            'pdf',
            samplePdf,
            { sourceFileSha256: wrongHash },
            { sourceFileSha256: wrongHash, expectedFileSha256: wrongHash }
          )
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'CHECKSUM_MISMATCH'
    );
  });

  it('ISO-031: preserves exact documentId and versionId binding through subprocess boundary', async () => {
    const res = await service.executeIsolated(
      makeReq(
        'pdf',
        samplePdf,
        { documentId: 'doc-bind-77', versionId: 'v9' },
        { documentId: 'doc-bind-77', versionId: 'v9' }
      )
    );
    assert.equal(res.extractionResult.identity.documentId, 'doc-bind-77');
    assert.equal(res.extractionResult.identity.versionId, 'v9');
  });

  it('ISO-032: rejects subprocess output with invalid schema version', async () => {
    await assert.rejects(
      () => service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'bad_schema' })),
      (e: unknown) =>
        e instanceof ParserExecutionError && e.code === 'PARSER_OUTPUT_SCHEMA_VERSION_MISMATCH'
    );
  });

  it('ISO-033: rejects subprocess output with tampered outputChecksum', async () => {
    await assert.rejects(
      () => service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'bad_checksum' })),
      (e: unknown) =>
        e instanceof ParserExecutionError && e.code === 'PARSER_OUTPUT_CHECKSUM_MISMATCH'
    );
  });

  it('ISO-034: rejects subprocess output containing invalid source reference', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated(makeReq('pdf', samplePdf, { __testFaultMode: 'bad_source_ref' })),
      (e: unknown) =>
        e instanceof ParserExecutionError && e.code === 'SOURCE_REF_SHA256_MISMATCH'
    );
  });

  // ---- PARSER INTEGRATION ----
  it('ISO-035: runs synthetic PDF extraction successfully inside isolated OS subprocess', async () => {
    const res = await service.executeIsolated(makeReq('pdf', samplePdf));
    assert.equal(res.extractionResult.provenance.extractionStatus, 'EXTRACTED');
    assert.ok(res.extractionResult.content.contentBlocks.length >= 1);
    assert.equal(res.telemetry.cleanedUp, true);
  });

  it('ISO-036: runs synthetic DOCX extraction successfully inside isolated OS subprocess', async () => {
    const docx = buildStructuredDocx();
    const res = await service.executeIsolated(makeReq('docx', docx));
    assert.equal(res.extractionResult.provenance.extractionStatus, 'EXTRACTED');
    assert.ok(res.extractionResult.content.headings.length === 3);
    assert.equal(res.telemetry.cleanedUp, true);
  });

  it('ISO-037: preserves PDF physical page index and displayed page labels through isolation', async () => {
    const pdf = buildPageLabelPdf();
    const req = makeReq('pdf', pdf);
    const res = await service.executeIsolated(req);
    assert.equal(
      validateStructuredContent(res.extractionResult.content, {
        documentId: req.documentId,
        versionId: req.versionId,
        sourceFileSha256: req.sourceFileSha256,
      }).valid,
      true
    );
    const labels = res.extractionResult.content.sourceReferences.map(
      (r) => (r.locator as PdfSourceLocator).displayedPageLabel
    );
    assert.ok(labels.includes('Cover'));
    assert.ok(labels.includes('i'));
    assert.ok(labels.includes('1'));
  });

  it('ISO-038: preserves DOCX structural locators without fake page numbers through isolation', async () => {
    const docx = buildStructuredDocx();
    const req = makeReq('docx', docx);
    const res = await service.executeIsolated(req);
    for (const ref of res.extractionResult.content.sourceReferences) {
      const loc = ref.locator as DocxSourceLocator;
      assert.equal(loc.format, 'docx');
      assert.equal('pageNumber' in ref.locator, false);
      assert.equal('physicalPageIndex' in ref.locator, false);
    }
  });

  it('ISO-039: synthetic isolated execution cannot authorize actual documents or PPTX upload', async () => {
    await assert.rejects(
      () => service.executeIsolated(makeReq('pptx', new Uint8Array([1, 2, 3, 4]))),
      (e: unknown) =>
        e instanceof ParserExecutionError && e.code === 'PPTX_UPLOAD_AND_PROCESSING_DISABLED'
    );
    const pptxCap = getFormatCapability('.pptx');
    assert.equal(pptxCap?.uploadEnabled, false);
    assert.equal(pptxCap?.processingSupported, false);
    assert.equal(pptxCap?.publishable, false);
    assert.equal(pptxCap?.aiSourceEligible, false);
  });

  it('ISO-040: forbids unsafe in-process fallback when security context denies synthetic bypass', async () => {
    await assert.rejects(
      () =>
        service.executeIsolated(
          makeReq('pdf', samplePdf, {}, { allowSyntheticInIsolatedTest: false })
        ),
      (e: unknown) => e instanceof ParserExecutionError && e.code === 'EXTRACTION_SECURITY_DENIED'
    );
  });
});
