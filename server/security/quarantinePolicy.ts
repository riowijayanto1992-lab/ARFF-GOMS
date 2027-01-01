import type { AuthenticatedPrincipal, RoleCode } from '../../shared/types.ts';

/**
 * Dedicated quarantine override policy (CR-STAB-001 Increment 01).
 * Decouples non-production verified-text quarantine override from the proxy
 * `documents.delete` permission (SEC-BYPASS-05) without modifying frozen shared/rbac.ts.
 *
 * Fail-closed rules:
 * - Unconditionally disabled in production (NODE_ENV === 'production').
 * - Disabled by default in ALL non-production environments unless
 *   ALLOW_NONPROD_QUARANTINE_BYPASS === 'true' is explicitly set.
 * - Restricted to dedicated override roles (never proxy `documents.delete`).
 * - Never permitted for INFECTED, SCAN_FAILED, or BLOCKED documents.
 * - Never authorizes publishing a QUARANTINED document to the active KB (SEC-BYPASS-01).
 */
export const NONPROD_QUARANTINE_OVERRIDE_ROLES: readonly RoleCode[] = ['system_administrator'];

export type QuarantineBypassDenialReason =
  | 'NOT_REQUESTED'
  | 'PRODUCTION_FORBIDDEN'
  | 'ENV_FLAG_DISABLED'
  | 'OVERRIDE_ROLE_REQUIRED'
  | 'SECURITY_STATUS_BLOCKED';

export interface QuarantineBypassEvaluation {
  requested: boolean;
  authorized: boolean;
  bypassEnv: string;
  authorizationBasis: 'DEDICATED_QUARANTINE_OVERRIDE_ROLE' | 'NONE';
  reason: QuarantineBypassDenialReason | 'AUTHORIZED_NONPROD_ONLY';
  securityNote?:
    | 'QUARANTINE_BYPASS_IGNORED'
    | 'QUARANTINE_BYPASS_DISABLED_BY_POLICY'
    | 'QUARANTINE_BYPASS_UNAUTHORIZED'
    | 'QUARANTINE_BYPASS_BLOCKED_STATUS';
}

export function isNonProdQuarantineOverrideEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return env.NODE_ENV !== 'production' && env.ALLOW_NONPROD_QUARANTINE_BYPASS === 'true';
}

export function evaluateQuarantineBypassPolicy(input: {
  actor: Pick<AuthenticatedPrincipal, 'uid' | 'role' | 'permissions'>;
  docSecurityStatus: string;
  bypassRequested: boolean;
  env?: NodeJS.ProcessEnv;
}): QuarantineBypassEvaluation {
  const env = input.env ?? process.env;
  const bypassEnv = env.NODE_ENV || 'development';

  if (!input.bypassRequested) {
    return {
      requested: false,
      authorized: false,
      bypassEnv,
      authorizationBasis: 'NONE',
      reason: 'NOT_REQUESTED',
    };
  }

  if (env.NODE_ENV === 'production') {
    return {
      requested: true,
      authorized: false,
      bypassEnv,
      authorizationBasis: 'NONE',
      reason: 'PRODUCTION_FORBIDDEN',
      securityNote: 'QUARANTINE_BYPASS_IGNORED',
    };
  }

  if (['INFECTED', 'SCAN_FAILED', 'BLOCKED'].includes(input.docSecurityStatus)) {
    return {
      requested: true,
      authorized: false,
      bypassEnv,
      authorizationBasis: 'NONE',
      reason: 'SECURITY_STATUS_BLOCKED',
      securityNote: 'QUARANTINE_BYPASS_BLOCKED_STATUS',
    };
  }

  if (env.ALLOW_NONPROD_QUARANTINE_BYPASS !== 'true') {
    return {
      requested: true,
      authorized: false,
      bypassEnv,
      authorizationBasis: 'NONE',
      reason: 'ENV_FLAG_DISABLED',
      securityNote: 'QUARANTINE_BYPASS_DISABLED_BY_POLICY',
    };
  }

  // SEC-BYPASS-05: Dedicated role check only — NEVER accept `documents.delete` proxy permission.
  if (!NONPROD_QUARANTINE_OVERRIDE_ROLES.includes(input.actor.role)) {
    return {
      requested: true,
      authorized: false,
      bypassEnv,
      authorizationBasis: 'NONE',
      reason: 'OVERRIDE_ROLE_REQUIRED',
      securityNote: 'QUARANTINE_BYPASS_UNAUTHORIZED',
    };
  }

  return {
    requested: true,
    authorized: true,
    bypassEnv,
    authorizationBasis: 'DEDICATED_QUARANTINE_OVERRIDE_ROLE',
    reason: 'AUTHORIZED_NONPROD_ONLY',
  };
}
