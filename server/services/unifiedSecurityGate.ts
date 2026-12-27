/**
 * ARFF CORE — CR-002E Increment 5
 * Unified Default-DENY Extraction Security Gate.
 *
 * Connects:
 * - Authorized actor & canonical RBAC (shared/rbac.ts — 10 x 18 matrix)
 * - Airport scope isolation
 * - Canonical CR-002C FileSecurityStatus & CR-002D ScannerVerdict enforcement
 * - Signature freshness policy (12h warning / 24h max age)
 * - Parser isolation readiness (productionSandboxReady strictly false without OS sandbox)
 * - Audit persistence fail-closed check
 * - Actual document & PPTX upload blocks
 *
 * Non-Production · Synthetic Fixtures Only · Zero New Dependencies · USD 0.
 */
import crypto from 'node:crypto';
import type { FileSecurityStatus } from '../../shared/documentLifecycle.ts';
import type { Permission, RoleCode } from '../../shared/types.ts';
import { getRolePermissions, hasPermission, isValidRole } from '../../shared/rbac.ts';
import {
  DEFAULT_SIGNATURE_POLICY,
  evaluateSignatureFreshness,
  isValidScannerVerdict,
  mapVerdictToCanonicalSecurityStatus,
  type ScanResult,
  type SignatureFreshnessEvaluation,
  type SignatureFreshnessPolicy,
} from '../../shared/scannerContract.ts';
import {
  SHA256_HEX_REGEX,
  isSupportedExtractionFormat,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import { getFormatCapability } from '../../shared/storagePolicy.ts';
import { probeRuntimeIsolationCapabilities } from './parserIsolationService.ts';

export interface SecurityGateActor {
  readonly actorId: string;
  readonly role: RoleCode;
  readonly allowedAirportScope: readonly string[];
  /** Explicit override grant strictly for restricted (L3/L4) read tests; defaults to false. */
  readonly hasRestrictedDocumentClearance?: boolean;
}

export interface UnifiedSecurityGateInput {
  readonly actor: SecurityGateActor | null | undefined;
  readonly requiredPermission?: Permission;
  readonly airportCode: string;
  readonly documentId: string;
  readonly versionId: string;
  readonly format: SupportedExtractionFormat;
  readonly expectedFileSha256: string;
  readonly inputBytes?: Uint8Array;
  readonly documentSecurityStatus: FileSecurityStatus;
  readonly scanResult: ScanResult | null | undefined;
  readonly authorizedScannerIds: readonly string[];
  readonly auditPersistenceReady: boolean;
  readonly isActualDocument: boolean;
  readonly allowSyntheticInIsolatedTest?: boolean;
  readonly allowSyntheticPptxInIsolatedTest?: boolean;
  readonly parserIsolationReady?: boolean;
  readonly productionSandboxReady?: boolean;
  readonly nowMs?: number;
  readonly signaturePolicy?: SignatureFreshnessPolicy;
}

export interface UnifiedSecurityGateDecision {
  readonly authorized: boolean;
  readonly effectiveSecurityStatus: FileSecurityStatus;
  readonly reasons: readonly string[];
  readonly warnings: readonly string[];
  readonly signatureFreshness: SignatureFreshnessEvaluation;
  readonly isolatedSyntheticOnly: boolean;
  readonly productionReady: false;
  readonly actualDocumentAllowed: false;
}

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function evaluateUnifiedExtractionSecurityGate(
  input: UnifiedSecurityGateInput
): UnifiedSecurityGateDecision {
  const nowMs = input.nowMs ?? Date.now();
  const signaturePolicy = input.signaturePolicy ?? DEFAULT_SIGNATURE_POLICY;
  const reasons: string[] = [];
  const warnings: string[] = [];
  const requiredPerm: Permission = input.requiredPermission ?? 'documents.read';

  // 1. Actor authentication, RBAC & airport scope
  if (!input.actor || !input.actor.actorId) {
    reasons.push('ACTOR_MISSING');
  } else if (!isValidRole(input.actor.role)) {
    reasons.push('ACTOR_ROLE_INVALID');
  } else {
    const perms = getRolePermissions(input.actor.role);
    if (!hasPermission(perms, requiredPerm)) {
      reasons.push(`RBAC_PERMISSION_DENIED:${requiredPerm}`);
    }
    if (
      !input.airportCode ||
      !Array.isArray(input.actor.allowedAirportScope) ||
      !input.actor.allowedAirportScope.includes(input.airportCode)
    ) {
      reasons.push('AIRPORT_SCOPE_DENIED');
    }
  }

  // 2. Document / version / format validation
  if (!input.documentId || !input.versionId) {
    reasons.push('DOCUMENT_VERSION_BINDING_MISSING');
  }
  if (!isSupportedExtractionFormat(input.format)) {
    reasons.push('UNSUPPORTED_EXTRACTION_FORMAT');
  }

  // 3. File SHA-256 verification (against actual bytes if supplied)
  let verifiedSha256 = input.expectedFileSha256;
  if (!SHA256_HEX_REGEX.test(input.expectedFileSha256)) {
    reasons.push('EXPECTED_SHA256_INVALID');
  } else if (input.inputBytes instanceof Uint8Array) {
    verifiedSha256 = sha256Hex(input.inputBytes);
    if (verifiedSha256 !== input.expectedFileSha256) {
      reasons.push('FILE_SHA256_MISMATCH');
    }
  }

  // 4. Audit persistence readiness (fail-closed)
  if (!input.auditPersistenceReady) {
    reasons.push('AUDIT_PERSISTENCE_UNAVAILABLE');
  }

  // 5. Malware verdict enforcement (CR-002D canonical contract)
  let effectiveSecurityStatus: FileSecurityStatus = 'QUARANTINED';
  let signatureFreshness: SignatureFreshnessEvaluation = {
    state: 'UNKNOWN',
    ageHours: null,
    warning: true,
    allowedForClearance: false,
    reason: 'SIGNATURE_TIMESTAMP_MISSING',
  };

  const scan = input.scanResult;
  if (!scan || typeof scan !== 'object') {
    reasons.push('SCAN_VERDICT_MISSING');
    effectiveSecurityStatus = 'QUARANTINED';
  } else if (!isValidScannerVerdict(scan.verdict)) {
    reasons.push('SCAN_VERDICT_INVALID');
    effectiveSecurityStatus = 'QUARANTINED';
  } else {
    effectiveSecurityStatus = mapVerdictToCanonicalSecurityStatus(scan.verdict);

    if (scan.verdict === 'INFECTED') {
      reasons.push('SCAN_VERDICT_INFECTED_BLOCKED');
      effectiveSecurityStatus = 'BLOCKED';
    } else if (scan.verdict === 'UNSCANNABLE') {
      reasons.push('SCAN_VERDICT_UNSCANNABLE_QUARANTINED');
      effectiveSecurityStatus = 'QUARANTINED';
    } else if (scan.verdict !== 'CLEAN') {
      reasons.push(`SCAN_VERDICT_FAIL_CLOSED:${scan.verdict}`);
      effectiveSecurityStatus = 'QUARANTINED';
    }

    // Bind verdict strictly to documentId, versionId, and SHA-256
    if (scan.documentId !== input.documentId) {
      reasons.push('VERDICT_DOCUMENT_ID_MISMATCH');
    }
    if (scan.versionId !== input.versionId) {
      reasons.push('VERDICT_VERSION_ID_MISMATCH');
    }
    if (!SHA256_HEX_REGEX.test(scan.sha256Checksum) || scan.sha256Checksum !== input.expectedFileSha256) {
      reasons.push('VERDICT_SHA256_MISMATCH');
    }

    // Scanner provider authenticity
    if (!scan.scannerIdentity || !input.authorizedScannerIds.includes(scan.scannerIdentity)) {
      reasons.push('SCANNER_PROVIDER_UNAUTHORIZED');
    }

    // Provenance check — synthetic verdict can NEVER clear actual documents
    if (scan.provenance === 'SYNTHETIC_TEST') {
      if (input.isActualDocument || !input.allowSyntheticInIsolatedTest) {
        reasons.push('SYNTHETIC_VERDICT_FORBIDDEN_FOR_ACTUAL_DOCUMENT');
      }
    } else if (scan.provenance !== 'REAL_SCANNER') {
      reasons.push('SCANNER_PROVENANCE_UNAUTHORIZED');
    }

    // Signature freshness (12h warning / 24h max age)
    signatureFreshness = evaluateSignatureFreshness(
      scan.signatureUpdatedAt,
      nowMs,
      signaturePolicy
    );
    if (!signatureFreshness.allowedForClearance) {
      reasons.push(`VERDICT_SIGNATURE_${signatureFreshness.reason}`);
      if (effectiveSecurityStatus === 'CLEAN') effectiveSecurityStatus = 'QUARANTINED';
    } else if (signatureFreshness.warning) {
      warnings.push(signatureFreshness.reason);
    }
  }

  // Document security status must also be CLEAN
  if (input.documentSecurityStatus !== 'CLEAN') {
    reasons.push(`DOCUMENT_SECURITY_STATUS_${input.documentSecurityStatus}`);
    if (input.documentSecurityStatus === 'BLOCKED' || input.documentSecurityStatus === 'INFECTED') {
      effectiveSecurityStatus = 'BLOCKED';
    } else if (effectiveSecurityStatus === 'CLEAN') {
      effectiveSecurityStatus = 'QUARANTINED';
    }
  }

  // 6. Format processing / PPTX upload policy enforcement
  if (input.format === 'pptx') {
    const cap = getFormatCapability('.pptx');
    const syntheticPptxOk =
      !input.isActualDocument &&
      input.allowSyntheticPptxInIsolatedTest === true &&
      input.allowSyntheticInIsolatedTest === true &&
      scan?.provenance === 'SYNTHETIC_TEST';
    if ((!cap?.uploadEnabled || !cap?.processingSupported) && !syntheticPptxOk) {
      reasons.push('PPTX_UPLOAD_AND_PROCESSING_DISABLED');
    }
  }

  // 7. Parser isolation & production OS sandbox readiness gate
  const runtimeCaps = probeRuntimeIsolationCapabilities();
  const isolationReady =
    input.parserIsolationReady ?? runtimeCaps.childProcessSpawn === 'SUPPORTED';
  if (!isolationReady) {
    reasons.push('PARSER_ISOLATION_NOT_READY');
  }

  const sandboxReady = input.productionSandboxReady ?? runtimeCaps.productionSandboxReady;
  if (input.isActualDocument) {
    // Hard policy gate on Increment 5: actual corporate document processing remains BLOCKED
    reasons.push('ACTUAL_DOCUMENT_PROCESSING_BLOCKED');
    if (!sandboxReady) {
      reasons.push('PRODUCTION_OS_SANDBOX_NOT_READY');
    }
  }

  const isolatedSyntheticOnly =
    !input.isActualDocument &&
    scan?.provenance === 'SYNTHETIC_TEST' &&
    input.allowSyntheticInIsolatedTest === true;

  return {
    authorized: reasons.length === 0,
    effectiveSecurityStatus,
    reasons,
    warnings,
    signatureFreshness,
    isolatedSyntheticOnly,
    productionReady: false,
    actualDocumentAllowed: false,
  };
}
