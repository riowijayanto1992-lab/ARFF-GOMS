import type { NextFunction, Request, Response } from 'express';
import { getRoleName, getRolePermissions, isValidRole } from '../../shared/rbac.ts';
import { ACTIVE_AIRPORT_CODES, PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { verifySessionToken, revokeAllUserSessions } from '../security/tokens.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from '../services/auditService.ts';

import { getSessionCookie, isSafeCookieMutation } from '../security/cookies.ts';

export function createAuthenticateMiddleware(store: MemoryStore, audit: AuditService) {
  return function authenticate(req: Request, _res: Response, next: NextFunction): void {
    const token = getSessionCookie(req);

    if (!token) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.'));
      return;
    }

    if (!isSafeCookieMutation(req)) {
      audit.recordSafe({
        actorUid: 'unknown',
        actorEmail: 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'csrf',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'csrf_origin_validation_failed' },
      });
      next(new AppError(403, 'CSRF_REJECTED', 'Permintaan ditolak oleh perlindungan CSRF.'));
      return;
    }

    const verified = verifySessionToken(store, token);
    if (!verified) {
      audit.recordSafe({
        actorUid: 'anonymous',
        actorEmail: 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'api',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'invalid_or_expired_token' },
      });
      next(new AppError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid atau telah kedaluwarsa.'));
      return;
    }

    const user = store.users.get(verified.uid);
    if (!user) {
      next(new AppError(401, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan.'));
      return;
    }

    if (store.config.requireEmailVerification && !user.emailVerified) {
      next(new AppError(403, 'EMAIL_NOT_VERIFIED', 'Email akun belum diverifikasi.'));
      return;
    }

    if (store.config.requireAllowlist && !user.allowlisted) {
      revokeAllUserSessions(store, user.uid);
      audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'api',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'removed_from_allowlist' },
      });
      next(new AppError(403, 'NOT_ALLOWLISTED', 'Akses dicabut: akun tidak ada di allowlist.'));
      return;
    }

    if (user.accountStatus === 'suspended') {
      revokeAllUserSessions(store, user.uid);
      audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'api',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'account_suspended' },
      });
      next(new AppError(403, 'ACCOUNT_SUSPENDED', 'Akun sedang ditangguhkan (suspended).'));
      return;
    }

    if (user.accountStatus !== 'active') {
      next(new AppError(403, 'ACCOUNT_INACTIVE', 'Akun belum aktif.'));
      return;
    }

    const hasPilotScope = user.airportScope.some((code) => ACTIVE_AIRPORT_CODES.includes(code));
    if (!hasPilotScope) {
      audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'airport_scope',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'no_active_pilot_scope', userScope: user.airportScope },
      });
      next(new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Ruang lingkup bandara tidak mengizinkan akses CGK.'));
      return;
    }

    // Reject client-supplied airportCode manipulation via header or query param (SCOPE-T03 / SCOPE-T04)
    const requestedScope =
      req.header('x-airport-code') ||
      (typeof req.query.airportCode === 'string' ? req.query.airportCode : undefined);
    if (requestedScope && requestedScope.trim().toUpperCase() !== PILOT_AIRPORT.airportCode) {
      audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'airport_scope',
        resourceId: requestedScope.trim().toUpperCase(),
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'requested_scope_not_allowed', path: req.path },
      });
      next(
        new AppError(
          403,
          'AIRPORT_SCOPE_DENIED',
          'Ruang lingkup bandara yang diminta tidak diaktifkan atau tidak diizinkan.'
        )
      );
      return;
    }

    if (!isValidRole(user.role)) {
      revokeAllUserSessions(store, user.uid);
      audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: String(user.role),
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'api',
        resourceId: `${req.method} ${req.path}`,
        result: 'DENIED',
        correlationId: req.correlationId,
        metadata: { reason: 'invalid_role' },
      });
      next(new AppError(403, 'INVALID_ROLE', 'Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator.'));
      return;
    }

    const publicUser = store.toPublicUser(user);
    req.bearerToken = token;
    req.principal = {
      ...publicUser,
      permissions: getRolePermissions(publicUser.role),
      roleName: getRoleName(publicUser.role),
      activeAirportCode: PILOT_AIRPORT.airportCode,
    };

    next();
  };
}
