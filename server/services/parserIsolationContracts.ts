/**
 * ARFF CORE — CR-002E Increment 4A
 * Shared Parser Isolation Contracts & Resource Policy (PDF, DOCX, future PPTX).
 *
 * Non-Production · Zero New Dependencies · USD 0 · Synthetic Fixtures Only.
 * Does NOT alter canonical Extraction Schema cr-002e-v1.0.
 */
import type {
  ExtractionErrorCategory,
  ExtractionResult,
  ExtractionSecurityContext,
  GovernanceDocumentMetadata,
  SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import { MAX_UPLOAD_FILE_BYTES } from '../../shared/storagePolicy.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';

export type ParserExecutionState =
  | 'CREATED'
  | 'VALIDATING'
  | 'STARTING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'TIMED_OUT'
  | 'CANCELLED'
  | 'TERMINATED'
  | 'CLEANED_UP';

export type ParserTerminationReason =
  | 'NONE'
  | 'COMPLETED'
  | 'PARSER_ERROR'
  | 'TIMEOUT_GRACEFUL'
  | 'TIMEOUT_FORCED'
  | 'CANCELLED'
  | 'IPC_LIMIT_EXCEEDED'
  | 'INVALID_OUTPUT'
  | 'UNEXPECTED_EXIT'
  | 'SECURITY_REJECTED';

export type CapabilityStatus = 'SUPPORTED' | 'UNSUPPORTED' | 'BLOCKED' | 'UNVERIFIED';

export interface ParserIsolationCapabilities {
  readonly nodeVersion: string;
  readonly platform: string;
  readonly kernelRelease: string;
  readonly arch: string;
  readonly cpuCount: number;
  readonly totalMemoryMb: number;
  readonly freeMemoryMb: number;
  readonly childProcessSpawn: CapabilityStatus;
  readonly workerThreads: CapabilityStatus;
  readonly processGroupKill: CapabilityStatus;
  readonly tmpDirWritable: CapabilityStatus;
  readonly prlimitBinary: CapabilityStatus;
  readonly osCgroupCpuQuota: CapabilityStatus;
  readonly osCgroupMemoryLimit: CapabilityStatus;
  readonly networkNamespaceRoot: CapabilityStatus;
  readonly networkNamespaceUser: CapabilityStatus;
  readonly mountNamespace: CapabilityStatus;
  readonly dedicatedSandboxBinary: CapabilityStatus;
  readonly productionSandboxReady: false;
}

export interface ParserResourcePolicy {
  readonly maxInputBytes: number;
  readonly maxOutputBytes: number;
  readonly maxIpcMessageBytes: number;
  readonly timeoutMs: number;
  readonly gracefulKillTimeoutMs: number;
  readonly maxOldSpaceSizeMb: number;
  readonly maxConcurrentExecutions: number;
  readonly maxQueueSize: number;
  readonly maxRetries: number;
}

export const DEFAULT_PARSER_RESOURCE_POLICY: ParserResourcePolicy = Object.freeze({
  maxInputBytes: Math.min(20 * 1024 * 1024, MAX_UPLOAD_FILE_BYTES),
  maxOutputBytes: 10 * 1024 * 1024,
  maxIpcMessageBytes: 12 * 1024 * 1024,
  timeoutMs: 10_000,
  gracefulKillTimeoutMs: 500,
  maxOldSpaceSizeMb: 512,
  maxConcurrentExecutions: 2,
  maxQueueSize: 4,
  maxRetries: 0,
});

/**
 * Strict environment allowlist passed to isolated parser subprocesses.
 * All secrets, Firebase keys, Google credentials, tokens, and session keys are stripped.
 */
export const ALLOWED_SUBPROCESS_ENV_KEYS: readonly string[] = Object.freeze([
  'PATH',
  'NODE_ENV',
  'TZ',
  'LC_ALL',
  'LANG',
]);

export const SENSITIVE_ENV_DENY_PATTERNS: readonly RegExp[] = Object.freeze([
  /SECRET/i,
  /TOKEN/i,
  /KEY/i,
  /PASSWORD/i,
  /CREDENTIAL/i,
  /FIREBASE/i,
  /GOOGLE/i,
  /ADMIN_UID/i,
  /DATABASE/i,
  /SERVICE_ACCOUNT/i,
]);

export function buildSanitizedSubprocessEnv(
  sourceEnv: NodeJS.ProcessEnv = process.env,
  extraSafeOverrides: Record<string, string> = {}
): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const key of ALLOWED_SUBPROCESS_ENV_KEYS) {
    const val = sourceEnv[key];
    if (typeof val === 'string' && val.length > 0) {
      sanitized[key] = val;
    }
  }
  sanitized.NODE_ENV = sourceEnv.NODE_ENV === 'test' ? 'test' : 'production';
  for (const [k, v] of Object.entries(extraSafeOverrides)) {
    if (
      ALLOWED_SUBPROCESS_ENV_KEYS.includes(k) &&
      !SENSITIVE_ENV_DENY_PATTERNS.some((re) => re.test(k))
    ) {
      sanitized[k] = v;
    }
  }
  return sanitized;
}

export type IsolatedTestFaultMode =
  | 'hang'
  | 'ignore_sigterm'
  | 'crash'
  | 'duplicate_complete'
  | 'late_output'
  | 'oversized_output'
  | 'bad_schema'
  | 'bad_checksum'
  | 'bad_source_ref'
  | 'env_probe'
  | 'network_probe'
  | 'sleep_then_ok';

export interface ParserExecutionContext {
  readonly executionId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly sourceFileSha256: string;
  readonly auditCorrelationId: string;
  readonly securityContext: ExtractionSecurityContext;
}

export interface ParserExecutionRequest {
  readonly executionId: string;
  readonly parserType: SupportedExtractionFormat;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly sourceFileSha256: string;
  readonly inputBytes: Uint8Array;
  readonly securityContext: ExtractionSecurityContext;
  readonly auditCorrelationId: string;
  readonly governanceMetadata?: GovernanceDocumentMetadata;
  readonly confidentialityLevel?: ConfidentialityLevel | null;
  readonly requestedOcrLanguages?: readonly string[];
  readonly signal?: AbortSignal;
  readonly policyOverride?: Partial<ParserResourcePolicy>;
  /** Strictly rejected if provided by any caller — server controls executable & args. */
  readonly executable?: never;
  readonly args?: never;
  readonly shell?: never;
  /** Test-only fault injection strictly permitted when NODE_ENV=test and isActualDocument=false. */
  readonly __testFaultMode?: IsolatedTestFaultMode;
  readonly __testDelayMs?: number;
  /** Explicit synthetic-only opt-in for CR-002E Inc 4 PPTX isolated testing; never enables upload/production. */
  readonly allowSyntheticPptxInIsolatedTest?: boolean;
}

export interface ParserExecutionTelemetry {
  readonly executionId: string;
  readonly parserType: SupportedExtractionFormat;
  readonly finalState: ParserExecutionState;
  readonly stateHistory: readonly ParserExecutionState[];
  readonly terminationReason: ParserTerminationReason;
  readonly durationMs: number;
  readonly exitCode: number | null;
  readonly exitSignal: NodeJS.Signals | null;
  readonly timedOut: boolean;
  readonly inputByteCount: number;
  readonly outputByteCount: number;
  readonly peakRssBytes: number | null;
  readonly cpuUserMs: number | null;
  readonly cpuSystemMs: number | null;
  readonly cleanedUp: boolean;
  readonly duplicateCompletionRejected: number;
  readonly lateOutputRejected: number;
  readonly limitViolated: string | null;
  readonly auditCorrelationId: string;
}

export interface ParserExecutionResult {
  readonly executionId: string;
  readonly extractionResult: ExtractionResult;
  readonly diagnostics: Record<string, unknown> | null;
  readonly telemetry: ParserExecutionTelemetry;
}

export class ParserExecutionError extends Error {
  public readonly code: string;
  public readonly sanitizedMessage: string;
  public readonly category: ExtractionErrorCategory;
  public readonly terminationReason: ParserTerminationReason;
  public readonly telemetry: ParserExecutionTelemetry | null;
  public readonly retryable: boolean;

  constructor(
    code: string,
    sanitizedMessage: string,
    category: ExtractionErrorCategory,
    terminationReason: ParserTerminationReason = 'PARSER_ERROR',
    telemetry: ParserExecutionTelemetry | null = null,
    retryable = false
  ) {
    super(sanitizedMessage);
    this.name = 'ParserExecutionError';
    this.code = String(code)
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '_')
      .slice(0, 64);
    this.sanitizedMessage = sanitizedMessage;
    this.category = category;
    this.terminationReason = terminationReason;
    this.telemetry = telemetry;
    this.retryable = retryable;
  }
}

export interface WorkerIpcRequest {
  readonly kind: 'EXECUTE_PARSE';
  readonly executionId: string;
  readonly parserType: SupportedExtractionFormat;
  readonly documentId: string;
  readonly versionId: string;
  readonly airportCode: string;
  readonly sourceFileSha256: string;
  readonly inputBase64: string;
  readonly securityContext: ExtractionSecurityContext;
  readonly auditCorrelationId: string;
  readonly governanceMetadata?: GovernanceDocumentMetadata;
  readonly confidentialityLevel?: ConfidentialityLevel | null;
  readonly requestedOcrLanguages?: readonly string[];
  readonly __testFaultMode?: IsolatedTestFaultMode;
  readonly __testDelayMs?: number;
  readonly allowSyntheticPptxInIsolatedTest?: boolean;
}

export interface WorkerIpcResponse {
  readonly kind: 'PARSE_COMPLETE' | 'PARSE_ERROR';
  readonly executionId: string;
  readonly result?: ExtractionResult;
  readonly diagnostics?: Record<string, unknown> | null;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly errorCategory?: ExtractionErrorCategory;
  readonly rssBytes?: number;
  readonly cpuUserMs?: number;
  readonly cpuSystemMs?: number;
}
