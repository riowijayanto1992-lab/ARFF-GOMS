/**
 * ARFF CORE — CR-002E Increment 4A
 * Shared Parser Isolation Service:
 * - Runtime capability probe (real empirical checks, no assumptions)
 * - ParserSubprocessManager (server-controlled entry point, shell: false, env allowlist, SIGTERM->SIGKILL pg kill)
 * - ParserExecutionOrchestrator (bounded concurrency, FIFO queue cap, backpressure, no duplicate executionId)
 * - IsolatedParserRunner & ParserIsolationService (default-DENY, input SHA-256, output validator, tmpdir cleanup)
 *
 * Non-Production · Synthetic Fixtures Only · Zero New Dependencies · USD 0.
 * Production fallback to unsafe in-process parsing is STRICTLY FORBIDDEN.
 */
import childProcess from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import workerThreads from 'node:worker_threads';
import {
  SHA256_HEX_REGEX,
  isSupportedExtractionFormat,
  validateExtractionSecurityContext,
} from '../../shared/extractionContract.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import {
  DEFAULT_PARSER_RESOURCE_POLICY,
  ParserExecutionError,
  buildSanitizedSubprocessEnv,
  type CapabilityStatus,
  type ParserExecutionRequest,
  type ParserExecutionResult,
  type ParserExecutionState,
  type ParserExecutionTelemetry,
  type ParserIsolationCapabilities,
  type ParserResourcePolicy,
  type ParserTerminationReason,
  type WorkerIpcRequest,
  type WorkerIpcResponse,
} from './parserIsolationContracts.ts';
import { ParserOutputValidator } from './parserOutputValidator.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '..', '..');
const WORKER_SCRIPT_PATH = path.resolve(THIS_DIR, 'parserIsolationWorker.ts');
const TSX_ESM_LOADER_PATH = path.resolve(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'esm', 'index.mjs');

function probeCommand(cmd: string, args: string[]): CapabilityStatus {
  const res = childProcess.spawnSync(cmd, args, { stdio: 'ignore', timeout: 1500 });
  if (res.error) return 'UNSUPPORTED';
  return res.status === 0 ? 'SUPPORTED' : 'BLOCKED';
}

function commandExists(cmd: string): boolean {
  const res = childProcess.spawnSync('which', [cmd], { stdio: 'ignore', timeout: 1000 });
  return res.status === 0;
}

export function probeRuntimeIsolationCapabilities(): ParserIsolationCapabilities {
  const tmpDirWritable: CapabilityStatus = (() => {
    try {
      fs.accessSync(os.tmpdir(), fs.constants.W_OK);
      return 'SUPPORTED';
    } catch {
      return 'BLOCKED';
    }
  })();

  const hasCgroups = (() => {
    try {
      const entries = fs.readdirSync('/sys/fs/cgroup');
      return entries.length > 0 ? 'SUPPORTED' : 'UNSUPPORTED';
    } catch {
      return 'UNSUPPORTED';
    }
  })();

  const sandboxFound =
    commandExists('bwrap') ||
    commandExists('bubblewrap') ||
    commandExists('firejail') ||
    commandExists('nsjail') ||
    commandExists('docker') ||
    commandExists('podman');

  return {
    nodeVersion: process.version,
    platform: os.platform(),
    kernelRelease: os.release(),
    arch: os.arch(),
    cpuCount: os.cpus().length,
    totalMemoryMb: Math.round(os.totalmem() / 1024 / 1024),
    freeMemoryMb: Math.round(os.freemem() / 1024 / 1024),
    childProcessSpawn: typeof childProcess.spawn === 'function' ? 'SUPPORTED' : 'UNSUPPORTED',
    workerThreads: typeof workerThreads.Worker === 'function' ? 'SUPPORTED' : 'UNSUPPORTED',
    processGroupKill: typeof process.kill === 'function' ? 'SUPPORTED' : 'UNSUPPORTED',
    tmpDirWritable,
    prlimitBinary: commandExists('prlimit')
      ? probeCommand('prlimit', ['--cpu=5', 'true'])
      : 'UNSUPPORTED',
    osCgroupCpuQuota: hasCgroups,
    osCgroupMemoryLimit: hasCgroups,
    networkNamespaceRoot: commandExists('unshare')
      ? probeCommand('unshare', ['-n', 'true'])
      : 'UNSUPPORTED',
    networkNamespaceUser: commandExists('unshare')
      ? probeCommand('unshare', ['-r', '-n', 'true'])
      : 'UNSUPPORTED',
    mountNamespace: commandExists('unshare')
      ? probeCommand('unshare', ['-m', 'true'])
      : 'UNSUPPORTED',
    dedicatedSandboxBinary: sandboxFound ? 'UNVERIFIED' : 'UNSUPPORTED',
    // Production parser sandbox readiness MUST remain false without dedicated OS/container sandbox.
    productionSandboxReady: false,
  };
}

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function createIsolatedTempDir(executionId: string): string {
  const safeId = executionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const baseTmp = path.resolve(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(baseTmp, `arff-parser-${safeId}-`));
  fs.chmodSync(dir, 0o700);
  const resolved = path.resolve(dir);
  if (!resolved.startsWith(baseTmp + path.sep)) {
    throw new ParserExecutionError(
      'TEMP_DIR_CONFINEMENT_FAILED',
      'Direktori sementara parser berada di luar batas yang diizinkan.',
      'SECURITY',
      'SECURITY_REJECTED'
    );
  }
  return resolved;
}

function cleanupTempDir(dirPath: string | null): boolean {
  if (!dirPath) return true;
  try {
    const baseTmp = path.resolve(os.tmpdir());
    const resolved = path.resolve(dirPath);
    if (!resolved.startsWith(baseTmp + path.sep)) return false;
    fs.rmSync(resolved, { recursive: true, force: true });
    return !fs.existsSync(resolved);
  } catch {
    return false;
  }
}

export class ParserSubprocessManager {
  public async runInSubprocess(
    request: ParserExecutionRequest,
    policy: ParserResourcePolicy,
    stateHistory: ParserExecutionState[]
  ): Promise<ParserExecutionResult> {
    if (
      !fs.existsSync(WORKER_SCRIPT_PATH) ||
      !fs.existsSync(TSX_ESM_LOADER_PATH) ||
      typeof childProcess.spawn !== 'function'
    ) {
      throw new ParserExecutionError(
        'PARSER_SUBPROCESS_UNAVAILABLE',
        'Runtime subprocess parser tidak tersedia; fallback in-process dilarang.',
        'PARSER',
        'UNEXPECTED_EXIT'
      );
    }

    const startedAtMs = Date.now();
    const tmpDir = createIsolatedTempDir(request.executionId);
    let cleanedUp = false;
    let duplicateCompletionRejected = 0;
    let lateOutputRejected = 0;
    let timedOut = false;
    let terminationReason: ParserTerminationReason = 'NONE';
    let limitViolated: string | null = null;
    let lastExitCode: number | null = null;
    let lastExitSignal: NodeJS.Signals | null = null;
    let peakRssBytes: number | null = null;
    let cpuUserMs: number | null = null;
    let cpuSystemMs: number | null = null;
    let outputByteCount = 0;
    let finalState: ParserExecutionState = 'STARTING';
    stateHistory.push('STARTING');

    const sanitizedEnv = buildSanitizedSubprocessEnv(process.env);
    const args = [
      `--max-old-space-size=${Math.max(64, Math.min(2048, Math.floor(policy.maxOldSpaceSizeMb)))}`,
      '--import',
      pathToFileURL(TSX_ESM_LOADER_PATH).href,
      WORKER_SCRIPT_PATH,
    ];

    const child = childProcess.spawn(process.execPath, args, {
      cwd: tmpDir,
      env: sanitizedEnv,
      shell: false,
      detached: true,
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });

    const pid = child.pid ?? null;
    let exitPromiseResolved = false;
    let resolveExit!: () => void;
    const exitPromise = new Promise<void>((resolve) => {
      resolveExit = () => {
        if (!exitPromiseResolved) {
          exitPromiseResolved = true;
          resolve();
        }
      };
    });

    const killProcessGroup = (signal: NodeJS.Signals) => {
      if (!pid) return;
      try {
        process.kill(-pid, signal);
      } catch {
        try {
          child.kill(signal);
        } catch {
          // Process already exited.
        }
      }
    };

    const forceStopAndWait = async (gracefulReason: ParserTerminationReason, forcedReason: ParserTerminationReason) => {
      if (exitPromiseResolved) return;
      killProcessGroup('SIGTERM');
      let graceTimer: ReturnType<typeof setTimeout> | null = null;
      const exitedGracefully = await Promise.race([
        exitPromise.then(() => true),
        new Promise<boolean>((resolve) => {
          graceTimer = setTimeout(() => resolve(false), policy.gracefulKillTimeoutMs);
        }),
      ]);
      if (graceTimer) clearTimeout(graceTimer);
      if (exitedGracefully) {
        terminationReason = gracefulReason;
      } else {
        killProcessGroup('SIGKILL');
        await Promise.race([
          exitPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 1500)),
        ]);
        terminationReason = forcedReason;
      }
    };

    const makeTelemetry = (overrideState?: ParserExecutionState): ParserExecutionTelemetry => ({
      executionId: request.executionId,
      parserType: request.parserType,
      finalState: overrideState ?? finalState,
      stateHistory: [...stateHistory],
      terminationReason,
      durationMs: Math.max(0, Date.now() - startedAtMs),
      exitCode: lastExitCode,
      exitSignal: lastExitSignal,
      timedOut,
      inputByteCount: request.inputBytes.byteLength,
      outputByteCount,
      peakRssBytes,
      cpuUserMs,
      cpuSystemMs,
      cleanedUp,
      duplicateCompletionRejected,
      lateOutputRejected,
      limitViolated,
      auditCorrelationId: request.auditCorrelationId,
    });

    return await new Promise<ParserExecutionResult>((resolve, reject) => {
      let settled = false;
      let handlingIpcResult = false;
      let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

      const finishCleanup = () => {
        if (timeoutTimer) clearTimeout(timeoutTimer);
        if (request.signal) request.signal.removeEventListener('abort', onAbort);
        cleanedUp = cleanupTempDir(tmpDir);
        stateHistory.push('CLEANED_UP');
      };

      const settleError = (
        errCode: string,
        errMsg: string,
        category: ParserExecutionError['category'],
        state: ParserExecutionState
      ) => {
        if (settled) return;
        settled = true;
        finalState = state;
        stateHistory.push(state);
        finishCleanup();
        reject(new ParserExecutionError(errCode, errMsg, category, terminationReason, makeTelemetry()));
      };

      const onAbort = () => {
        if (settled || handlingIpcResult) return;
        handlingIpcResult = true;
        void (async () => {
          stateHistory.push('CANCELLED');
          await forceStopAndWait('CANCELLED', 'CANCELLED');
          stateHistory.push('TERMINATED');
          settleError(
            'PARSER_EXECUTION_CANCELLED',
            'Eksekusi subprocess parser dibatalkan.',
            'RESOURCE',
            'CANCELLED'
          );
        })();
      };

      if (request.signal) {
        if (request.signal.aborted) {
          onAbort();
          return;
        }
        request.signal.addEventListener('abort', onAbort, { once: true });
      }

      timeoutTimer = setTimeout(() => {
        if (settled || handlingIpcResult) return;
        handlingIpcResult = true;
        timedOut = true;
        limitViolated = 'TIMEOUT';
        void (async () => {
          stateHistory.push('TIMED_OUT');
          await forceStopAndWait('TIMEOUT_GRACEFUL', 'TIMEOUT_FORCED');
          stateHistory.push('TERMINATED');
          settleError(
            'PARSER_EXECUTION_TIMEOUT',
            'Subprocess parser melampaui batas waktu dan dihentikan.',
            'RESOURCE',
            'TIMED_OUT'
          );
        })();
      }, policy.timeoutMs);

      child.on('exit', (code, signal) => {
        lastExitCode = code;
        lastExitSignal = signal;
        resolveExit();
        if (!settled && !handlingIpcResult) {
          terminationReason = terminationReason === 'NONE' ? 'UNEXPECTED_EXIT' : terminationReason;
          settleError(
            'PARSER_UNEXPECTED_EXIT',
            'Subprocess parser berhenti sebelum mengembalikan hasil valid.',
            'PARSER',
            'FAILED'
          );
        }
      });

      child.on('error', () => {
        resolveExit();
        if (!settled && !handlingIpcResult) {
          terminationReason = 'UNEXPECTED_EXIT';
          settleError(
            'PARSER_SUBPROCESS_SPAWN_FAILED',
            'Gagal menjalankan subprocess parser.',
            'PARSER',
            'FAILED'
          );
        }
      });

      child.on('message', async (raw: unknown) => {
        // Guard against duplicate completion or late output after timeout/cancellation
        if (settled || handlingIpcResult) {
          if (timedOut || terminationReason === 'CANCELLED') {
            lateOutputRejected += 1;
          } else {
            duplicateCompletionRejected += 1;
          }
          return;
        }
        handlingIpcResult = true;

        let serializedBytes = 0;
        try {
          serializedBytes = Buffer.byteLength(JSON.stringify(raw), 'utf8');
        } catch {
          serializedBytes = policy.maxIpcMessageBytes + 1;
        }
        outputByteCount = serializedBytes;

        const resp = raw as Partial<WorkerIpcResponse> | null;
        if (typeof resp?.rssBytes === 'number') peakRssBytes = resp.rssBytes;
        if (typeof resp?.cpuUserMs === 'number') cpuUserMs = resp.cpuUserMs;
        if (typeof resp?.cpuSystemMs === 'number') cpuSystemMs = resp.cpuSystemMs;

        if (serializedBytes > policy.maxIpcMessageBytes || serializedBytes > policy.maxOutputBytes) {
          limitViolated = 'MAX_OUTPUT_BYTES';
          terminationReason = 'IPC_LIMIT_EXCEEDED';
          await forceStopAndWait('IPC_LIMIT_EXCEEDED', 'IPC_LIMIT_EXCEEDED');
          stateHistory.push('TERMINATED');
          settleError(
            'PARSER_OUTPUT_SIZE_EXCEEDED',
            'Ukuran output IPC subprocess parser melampaui batas maksimum.',
            'RESOURCE',
            'FAILED'
          );
          return;
        }

        if (resp?.kind === 'PARSE_ERROR') {
          terminationReason = 'PARSER_ERROR';
          await Promise.race([exitPromise, new Promise<void>((r) => setTimeout(r, 300))]);
          settled = true;
          finalState = 'FAILED';
          stateHistory.push('FAILED');
          finishCleanup();
          const err = new ParserExecutionError(
            resp.errorCode ?? 'PARSER_ERROR',
            resp.errorMessage ?? 'Subprocess parser mengembalikan kesalahan tersanitasi.',
            resp.errorCategory ?? 'PARSER',
            'PARSER_ERROR',
            makeTelemetry('FAILED')
          );
          // Attach diagnostic metadata safely ONLY for test probes (no raw document content)
          if (process.env.NODE_ENV === 'test' && resp.diagnostics) {
            (err as ParserExecutionError & { diagnostics?: Record<string, unknown> }).diagnostics =
              resp.diagnostics;
          }
          reject(err);
          return;
        }

        const validation = ParserOutputValidator.validate({
          response: raw,
          rawSerializedBytes: serializedBytes,
          maxOutputBytes: policy.maxOutputBytes,
          expectedExecutionId: request.executionId,
          expectedDocumentId: request.documentId,
          expectedVersionId: request.versionId,
          expectedSourceFileSha256: request.sourceFileSha256,
        });

        if (!validation.valid || !validation.result) {
          terminationReason = 'INVALID_OUTPUT';
          await forceStopAndWait('INVALID_OUTPUT', 'INVALID_OUTPUT');
          settleError(
            validation.reason ?? 'PARSER_OUTPUT_INVALID',
            'Validasi integritas output subprocess parser gagal.',
            'INTEGRITY',
            'FAILED'
          );
          return;
        }

        // Valid completion! Wait briefly for graceful worker exit so telemetry has exitCode & duplicate messages are captured.
        terminationReason = 'COMPLETED';
        await Promise.race([exitPromise, new Promise<void>((r) => setTimeout(r, 300))]);
        if (!exitPromiseResolved) {
          killProcessGroup('SIGKILL');
          await Promise.race([exitPromise, new Promise<void>((r) => setTimeout(r, 500))]);
        }

        settled = true;
        finalState = 'COMPLETED';
        stateHistory.push('COMPLETED');
        finishCleanup();

        resolve({
          executionId: request.executionId,
          extractionResult: validation.result,
          diagnostics: validation.diagnostics ?? null,
          telemetry: makeTelemetry('COMPLETED'),
        });
      });

      // Start execution by sending strictly structured IPC payload
      stateHistory.push('RUNNING');
      finalState = 'RUNNING';
      const ipcPayload: WorkerIpcRequest = {
        kind: 'EXECUTE_PARSE',
        executionId: request.executionId,
        parserType: request.parserType,
        documentId: request.documentId,
        versionId: request.versionId,
        airportCode: request.airportCode,
        sourceFileSha256: request.sourceFileSha256,
        inputBase64: Buffer.from(
          request.inputBytes.buffer,
          request.inputBytes.byteOffset,
          request.inputBytes.byteLength
        ).toString('base64'),
        securityContext: request.securityContext,
        auditCorrelationId: request.auditCorrelationId,
        governanceMetadata: request.governanceMetadata,
        confidentialityLevel: request.confidentialityLevel,
        requestedOcrLanguages: request.requestedOcrLanguages,
        __testFaultMode: request.__testFaultMode,
        __testDelayMs: request.__testDelayMs,
        allowSyntheticPptxInIsolatedTest: request.allowSyntheticPptxInIsolatedTest,
      };

      try {
        child.send(ipcPayload);
      } catch {
        terminationReason = 'UNEXPECTED_EXIT';
        killProcessGroup('SIGKILL');
        settleError(
          'PARSER_IPC_SEND_FAILED',
          'Gagal mengirim payload ke subprocess parser.',
          'PARSER',
          'FAILED'
        );
      }
    });
  }
}

export class ParserExecutionOrchestrator {
  private activeCount = 0;
  private readonly queue: Array<() => void> = [];
  private readonly seenExecutionIds = new Set<string>();
  private readonly manager = new ParserSubprocessManager();

  public getActiveCount(): number {
    return this.activeCount;
  }

  public getQueuedCount(): number {
    return this.queue.length;
  }

  public async execute(
    request: ParserExecutionRequest,
    basePolicy: ParserResourcePolicy = DEFAULT_PARSER_RESOURCE_POLICY
  ): Promise<ParserExecutionResult> {
    const stateHistory: ParserExecutionState[] = ['CREATED', 'VALIDATING'];
    const policy: ParserResourcePolicy = {
      ...basePolicy,
      ...(request.policyOverride ?? {}),
    };

    // 1. Reject arbitrary executable / args / shell injection fields
    const rawRec = request as unknown as Record<string, unknown>;
    if ('executable' in rawRec && rawRec.executable !== undefined) {
      throw new ParserExecutionError(
        'ARBITRARY_EXECUTABLE_FORBIDDEN',
        'Pemilihan executable arbitrer dilarang.',
        'SECURITY',
        'SECURITY_REJECTED'
      );
    }
    if ('args' in rawRec && rawRec.args !== undefined) {
      throw new ParserExecutionError(
        'ARBITRARY_ARGS_FORBIDDEN',
        'Argumen subprocess arbitrer dilarang.',
        'SECURITY',
        'SECURITY_REJECTED'
      );
    }
    if ('shell' in rawRec && rawRec.shell !== undefined) {
      throw new ParserExecutionError(
        'SHELL_EXECUTION_FORBIDDEN',
        'Eksekusi shell dilarang pada parser isolation.',
        'SECURITY',
        'SECURITY_REJECTED'
      );
    }

    // 2. Validate required request identity fields
    if (
      !request.executionId ||
      !request.documentId ||
      !request.versionId ||
      !request.airportCode ||
      !request.auditCorrelationId
    ) {
      throw new ParserExecutionError(
        'INVALID_EXECUTION_REQUEST',
        'Parameter permintaan eksekusi parser tidak lengkap.',
        'FORMAT',
        'SECURITY_REJECTED'
      );
    }
    if (!isSupportedExtractionFormat(request.parserType)) {
      throw new ParserExecutionError(
        'UNSUPPORTED_PARSER_TYPE',
        'Tipe parser tidak didukung.',
        'FORMAT',
        'SECURITY_REJECTED'
      );
    }
    if (request.parserType === 'pptx') {
      const cap = getFormatCapability('.pptx');
      const isSyntheticPptxTestAuthorized =
        process.env.NODE_ENV === 'test' &&
        request.allowSyntheticPptxInIsolatedTest === true &&
        request.securityContext.isActualDocument === false &&
        request.securityContext.scannerProvenance === 'SYNTHETIC_TEST' &&
        request.securityContext.allowSyntheticInIsolatedTest === true;
      if ((!cap?.uploadEnabled || !cap?.processingSupported) && !isSyntheticPptxTestAuthorized) {
        throw new ParserExecutionError(
          'PPTX_UPLOAD_AND_PROCESSING_DISABLED',
          'Parser dan unggahan PPTX tetap dinonaktifkan pada jalur produksi/umum.',
          'SECURITY',
          'SECURITY_REJECTED'
        );
      }
    }

    // 3. Reject duplicate executionId
    if (this.seenExecutionIds.has(request.executionId)) {
      throw new ParserExecutionError(
        'PARSER_DUPLICATE_EXECUTION_ID',
        'ID eksekusi duplikat ditolak.',
        'INTEGRITY',
        'SECURITY_REJECTED'
      );
    }

    // 4. Default-DENY security gate & synthetic-only enforcement
    const gate = validateExtractionSecurityContext(request.securityContext);
    if (!gate.authorized) {
      throw new ParserExecutionError(
        'EXTRACTION_SECURITY_DENIED',
        `Eksekusi parser ditolak oleh security gate (${gate.reasons[0] ?? 'DENY'}).`,
        'SECURITY',
        'SECURITY_REJECTED'
      );
    }
    if (request.securityContext.isActualDocument) {
      throw new ParserExecutionError(
        'ACTUAL_DOCUMENT_PROCESSING_BLOCKED',
        'Pemrosesan dokumen aktual tetap diblokir pada Increment 4A.',
        'SECURITY',
        'SECURITY_REJECTED'
      );
    }

    // 5. Validate input bytes size & actual SHA-256 BEFORE spawning subprocess
    if (!(request.inputBytes instanceof Uint8Array) || request.inputBytes.byteLength === 0) {
      throw new ParserExecutionError(
        'PARSER_INPUT_EMPTY',
        'Input byte parser kosong.',
        'FORMAT',
        'SECURITY_REJECTED'
      );
    }
    if (request.inputBytes.byteLength > policy.maxInputBytes) {
      throw new ParserExecutionError(
        'PARSER_INPUT_SIZE_EXCEEDED',
        'Ukuran input parser melampaui batas maksimum.',
        'RESOURCE',
        'SECURITY_REJECTED'
      );
    }
    if (!SHA256_HEX_REGEX.test(request.sourceFileSha256)) {
      throw new ParserExecutionError(
        'INVALID_SOURCE_SHA256',
        'Format checksum SHA-256 tidak valid.',
        'INTEGRITY',
        'SECURITY_REJECTED'
      );
    }
    const actualSha256 = sha256Hex(request.inputBytes);
    if (actualSha256 !== request.sourceFileSha256) {
      throw new ParserExecutionError(
        'CHECKSUM_MISMATCH',
        'Checksum SHA-256 aktual input tidak cocok dengan nilai yang diharapkan.',
        'INTEGRITY',
        'SECURITY_REJECTED'
      );
    }

    // 6. Bounded concurrency + FIFO queue backpressure
    if (this.activeCount >= policy.maxConcurrentExecutions) {
      if (this.queue.length >= policy.maxQueueSize) {
        throw new ParserExecutionError(
          'PARSER_QUEUE_FULL',
          'Kapasitas antrean parser telah penuh.',
          'RESOURCE',
          'SECURITY_REJECTED',
          null,
          true
        );
      }
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }

    this.seenExecutionIds.add(request.executionId);
    this.activeCount += 1;
    try {
      return await this.manager.runInSubprocess(request, policy, stateHistory);
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1);
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export class IsolatedParserRunner {
  private readonly orchestrator: ParserExecutionOrchestrator;
  private readonly policy: ParserResourcePolicy;

  constructor(
    policy: Partial<ParserResourcePolicy> = {},
    orchestrator = new ParserExecutionOrchestrator()
  ) {
    this.policy = Object.freeze({ ...DEFAULT_PARSER_RESOURCE_POLICY, ...policy });
    this.orchestrator = orchestrator;
  }

  public getPolicy(): ParserResourcePolicy {
    return this.policy;
  }

  public getOrchestrator(): ParserExecutionOrchestrator {
    return this.orchestrator;
  }

  public async run(request: ParserExecutionRequest): Promise<ParserExecutionResult> {
    return await this.orchestrator.execute(request, this.policy);
  }
}

export class ParserIsolationService {
  public readonly runner: IsolatedParserRunner;
  public readonly capabilities: ParserIsolationCapabilities;

  constructor(policy: Partial<ParserResourcePolicy> = {}) {
    this.runner = new IsolatedParserRunner(policy);
    this.capabilities = probeRuntimeIsolationCapabilities();
  }

  public async executeIsolated(request: ParserExecutionRequest): Promise<ParserExecutionResult> {
    return await this.runner.run(request);
  }
}
