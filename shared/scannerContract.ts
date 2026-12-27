/**
 * ARFF CORE — CR-002D Vendor-Neutral Malware Scanner Contract,
 * Signature Freshness Policy, Verdict Mapping & Infected Document Retention Policy.
 *
 * Non-Production Technical Baseline (USD 0 — no external scanner integrated).
 */
import type { FileSecurityStatus } from './documentLifecycle.ts';

// ---- SCANNER VERDICTS (CR-002D) ----
export type ScannerVerdict =
  | 'NOT_SCANNED'
  | 'SCANNING'
  | 'CLEAN'
  | 'INFECTED'
  | 'UNSCANNABLE'
  | 'SCAN_FAILED'
  | 'SCANNER_UNAVAILABLE'
  | 'TIMEOUT'
  | 'STALE_SIGNATURE'
  | 'CHECKSUM_MISMATCH';

export const ALL_SCANNER_VERDICTS: readonly ScannerVerdict[] = [
  'NOT_SCANNED',
  'SCANNING',
  'CLEAN',
  'INFECTED',
  'UNSCANNABLE',
  'SCAN_FAILED',
  'SCANNER_UNAVAILABLE',
  'TIMEOUT',
  'STALE_SIGNATURE',
  'CHECKSUM_MISMATCH',
] as const;

export type ScannerProvenance = 'REAL_SCANNER' | 'SYNTHETIC_TEST' | 'UNCONFIGURED';

export type SignatureFreshnessState = 'FRESH' | 'WARNING' | 'STALE' | 'UNKNOWN';

export type ScannerOperationalState =
  | 'READY'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'STALE_SIGNATURE'
  | 'TEST_ONLY';

// ---- SIGNATURE FRESHNESS POLICY (TECHNICAL NON-PROD BASELINE) ----
export const SIGNATURE_WARNING_TTL_HOURS = 12;
export const SIGNATURE_MAX_AGE_HOURS = 24;

// ---- INFECTED DOCUMENT RETENTION POLICY (PROPOSED BASELINE — PENDING ORG SIGN-OFF) ----
export const INFECTED_FILE_RETENTION_DAYS = 30;
export const SECURITY_AUDIT_RETENTION_DAYS = 365;

export interface SignatureFreshnessPolicy {
  readonly warningTtlHours: number;
  readonly maxAgeHours: number;
}

export const DEFAULT_SIGNATURE_POLICY: SignatureFreshnessPolicy = {
  warningTtlHours: SIGNATURE_WARNING_TTL_HOURS,
  maxAgeHours: SIGNATURE_MAX_AGE_HOURS,
};

export interface RetentionPolicyConfig {
  readonly infectedFileRetentionDays: number;
  readonly securityAuditRetentionDays: number;
}

export const DEFAULT_RETENTION_POLICY: RetentionPolicyConfig = {
  infectedFileRetentionDays: INFECTED_FILE_RETENTION_DAYS,
  securityAuditRetentionDays: SECURITY_AUDIT_RETENTION_DAYS,
};

export interface ScannerCapabilities {
  readonly supportsHealthCheck: boolean;
  readonly supportsSignatureFreshness: boolean;
  readonly supportsSecurityAttestation: boolean;
  readonly supportsStreamScanning: boolean;
  readonly supportsArchiveInspection: boolean;
  readonly maxFileSizeBytes: number;
  readonly supportedMimeTypes: readonly string[];
}

export interface ScannerHealthStatus {
  readonly status: ScannerOperationalState;
  readonly providerId: string;
  readonly scannerVersion: string;
  readonly signatureVersion: string | null;
  readonly signatureUpdatedAt: string | null;
  readonly signatureFreshness: SignatureFreshnessState;
  readonly attestationVerified: boolean;
  readonly checkedAt: string;
  readonly sanitizedDetail: string;
}

export interface ScannerConfiguration {
  readonly signaturePolicy: SignatureFreshnessPolicy;
  readonly retentionPolicy: RetentionPolicyConfig;
  readonly defaultTimeoutMs: number;
  readonly requireSignatureFreshness: boolean;
  readonly allowSyntheticInIsolatedTest: boolean;
}

export const DEFAULT_SCANNER_CONFIGURATION: ScannerConfiguration = {
  signaturePolicy: DEFAULT_SIGNATURE_POLICY,
  retentionPolicy: DEFAULT_RETENTION_POLICY,
  defaultTimeoutMs: 5000,
  requireSignatureFreshness: true,
  allowSyntheticInIsolatedTest: false,
};

export interface ScanRequest {
  readonly documentId: string;
  readonly versionId: string;
  readonly sha256Checksum: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSize: number;
  readonly buffer: Buffer;
  readonly auditCorrelationId: string;
  readonly timeoutMs?: number;
  readonly isActualDocument?: boolean;
}

export interface ScanResult {
  readonly scanId: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly sha256Checksum: string;
  readonly verdict: ScannerVerdict;
  readonly scannerIdentity: string;
  readonly scannerVersion: string;
  readonly signatureVersion: string | null;
  readonly signatureUpdatedAt: string | null;
  readonly signatureFreshness: SignatureFreshnessState;
  readonly provenance: ScannerProvenance;
  readonly scanStartedAt: string;
  readonly scanCompletedAt: string;
  readonly processingDurationMs: number;
  readonly sanitizedErrorCode: string | null;
  readonly sanitizedThreatId: string | null;
  readonly auditCorrelationId: string;
}

export class ScannerError extends Error {
  public readonly code: string;
  public readonly sanitizedMessage: string;
  public readonly retryable: boolean;

  constructor(code: string, sanitizedMessage: string, retryable = false) {
    super(sanitizedMessage);
    this.name = 'ScannerError';
    this.code = sanitizeErrorCode(code);
    this.sanitizedMessage = sanitizedMessage;
    this.retryable = retryable;
  }
}

export function sanitizeErrorCode(raw: string | null | undefined): string {
  if (!raw) return 'SCANNER_ERROR';
  const cleaned = String(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'SCANNER_ERROR';
}

export interface SignatureFreshnessEvaluation {
  readonly state: SignatureFreshnessState;
  readonly ageHours: number | null;
  readonly warning: boolean;
  readonly allowedForClearance: boolean;
  readonly reason: string;
}

/**
 * Evaluates signature freshness strictly (never assumes fresh when missing/invalid/future).
 * - age < warningTtlHours  -> FRESH (allowed)
 * - warningTtlHours <= age < maxAgeHours -> WARNING (allowed with warning flag)
 * - age >= maxAgeHours -> STALE (blocked)
 * - missing / invalid / excessive future skew -> UNKNOWN (blocked)
 */
export function evaluateSignatureFreshness(
  signatureUpdatedAt: string | null | undefined,
  nowMs: number = Date.now(),
  policy: SignatureFreshnessPolicy = DEFAULT_SIGNATURE_POLICY
): SignatureFreshnessEvaluation {
  if (!signatureUpdatedAt || typeof signatureUpdatedAt !== 'string') {
    return {
      state: 'UNKNOWN',
      ageHours: null,
      warning: true,
      allowedForClearance: false,
      reason: 'SIGNATURE_TIMESTAMP_MISSING',
    };
  }
  const parsedMs = Date.parse(signatureUpdatedAt);
  if (!Number.isFinite(parsedMs)) {
    return {
      state: 'UNKNOWN',
      ageHours: null,
      warning: true,
      allowedForClearance: false,
      reason: 'SIGNATURE_TIMESTAMP_INVALID',
    };
  }
  const diffMs = nowMs - parsedMs;
  // Reject timestamps more than 5 minutes in the future (clock manipulation / invalid data).
  if (diffMs < -5 * 60 * 1000) {
    return {
      state: 'UNKNOWN',
      ageHours: null,
      warning: true,
      allowedForClearance: false,
      reason: 'SIGNATURE_TIMESTAMP_FUTURE',
    };
  }
  const ageHours = Math.max(0, diffMs / (1000 * 60 * 60));
  if (ageHours >= policy.maxAgeHours) {
    return {
      state: 'STALE',
      ageHours,
      warning: true,
      allowedForClearance: false,
      reason: 'SIGNATURE_STALE',
    };
  }
  if (ageHours >= policy.warningTtlHours) {
    return {
      state: 'WARNING',
      ageHours,
      warning: true,
      allowedForClearance: true,
      reason: 'SIGNATURE_AGING_WARNING',
    };
  }
  return {
    state: 'FRESH',
    ageHours,
    warning: false,
    allowedForClearance: true,
    reason: 'SIGNATURE_FRESH',
  };
}

/**
 * Approved CR-002D Verdict -> Canonical CR-002C FileSecurityStatus mapping.
 * Never creates duplicate state models.
 * CLEAN means "eligible for security clearance" ONLY after all invariants pass.
 */
export function mapVerdictToCanonicalSecurityStatus(verdict: ScannerVerdict): FileSecurityStatus {
  switch (verdict) {
    case 'CLEAN':
      return 'CLEAN';
    case 'INFECTED':
      return 'BLOCKED';
    case 'NOT_SCANNED':
    case 'SCANNING':
    case 'UNSCANNABLE':
    case 'SCAN_FAILED':
    case 'SCANNER_UNAVAILABLE':
    case 'TIMEOUT':
    case 'STALE_SIGNATURE':
    case 'CHECKSUM_MISMATCH':
    default:
      return 'QUARANTINED';
  }
}

export function isValidScannerVerdict(value: unknown): value is ScannerVerdict {
  return typeof value === 'string' && (ALL_SCANNER_VERDICTS as readonly string[]).includes(value);
}

// ---- INFECTED DOCUMENT INVESTIGATION & RETENTION METADATA ----
export type SecurityInvestigationStatus =
  | 'OPEN'
  | 'UNDER_INVESTIGATION'
  | 'RESOLVED_DELETED'
  | 'RETAINED_LEGAL_HOLD';

export interface InfectedDocumentMetadata {
  readonly documentId: string;
  readonly versionId: string;
  readonly sha256Checksum: string;
  readonly scannerVerdict: 'INFECTED';
  readonly scannerIdentity: string;
  readonly detectedAt: string;
  readonly sanitizedThreatId: string;
  readonly investigationStatus: SecurityInvestigationStatus;
  readonly retentionDeadline: string;
  readonly legalHold: boolean;
  readonly securityInvestigationHold: boolean;
  readonly auditCorrelationId: string;
}

export function validateRetentionPolicyConfig(policy: RetentionPolicyConfig): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!Number.isInteger(policy.infectedFileRetentionDays) || policy.infectedFileRetentionDays < 1 || policy.infectedFileRetentionDays > 30) {
    errors.push('INFECTED_FILE_RETENTION_DAYS_OUT_OF_RANGE');
  }
  if (!Number.isInteger(policy.securityAuditRetentionDays) || policy.securityAuditRetentionDays < 365) {
    errors.push('SECURITY_AUDIT_RETENTION_DAYS_BELOW_MINIMUM');
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateRetentionDeletionEligibility(
  meta: InfectedDocumentMetadata,
  opts: { nowMs?: number; approvedByAuthorizedOfficer?: boolean } = {}
): { canDelete: boolean; reason: string } {
  if (meta.legalHold) {
    return { canDelete: false, reason: 'LEGAL_HOLD_ACTIVE' };
  }
  if (meta.securityInvestigationHold || meta.investigationStatus === 'UNDER_INVESTIGATION') {
    return { canDelete: false, reason: 'SECURITY_INVESTIGATION_HOLD_ACTIVE' };
  }
  if (!opts.approvedByAuthorizedOfficer) {
    return { canDelete: false, reason: 'EXPLICIT_APPROVAL_REQUIRED' };
  }
  const deadlineMs = Date.parse(meta.retentionDeadline);
  if (!Number.isFinite(deadlineMs)) {
    return { canDelete: false, reason: 'RETENTION_DEADLINE_INVALID' };
  }
  const nowMs = opts.nowMs ?? Date.now();
  if (nowMs < deadlineMs) {
    return { canDelete: false, reason: 'RETENTION_PERIOD_ACTIVE' };
  }
  return { canDelete: true, reason: 'ELIGIBLE_WITH_APPROVAL' };
}
