import type { AuthenticatedPrincipal, UserRecord } from '../../shared/types.ts';
import { getRoleName, getRolePermissions, isValidRole } from '../../shared/rbac.ts';
import { ACTIVE_AIRPORT_CODES, PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import {
  hashToken,
  issueSessionToken,
  revokeAllUserSessions,
  revokeSessionByToken,
} from '../security/tokens.ts';
import { AppError } from '../security/sanitize.ts';
import {
  getConfiguredInitialAdminUid,
  verifyFirebaseIdToken,
} from '../firebase/admin.ts';
import {
  rollbackAuthBootstrapScope,
  type BootstrapLockRecord,
  type Stage2FirestoreSync,
} from '../store/stage2FirestoreSync.ts';
import type { AuditService } from './auditService.ts';

export type IdTokenClaims = {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
};

export type IdTokenVerifier = (idToken: string) => Promise<IdTokenClaims>;

const MSG_NO_ACCESS =
  'Akun Anda belum memiliki akses ke ARFF CORE. Silakan hubungi administrator.';
const MSG_ACCOUNT_DISABLED =
  'Akses akun Anda sedang dinonaktifkan. Silakan hubungi administrator.';
const MSG_SESSION_EXPIRED =
  'Sesi Anda telah berakhir. Silakan masuk kembali.';

export class AuthService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;
  private readonly verifyIdToken: IdTokenVerifier;
  private bootstrapMutex: Promise<void> = Promise.resolve();

  constructor(
    store: MemoryStore,
    audit: AuditService,
    options: { verifyIdToken?: IdTokenVerifier } = {}
  ) {
    this.store = store;
    this.audit = audit;
    this.verifyIdToken = options.verifyIdToken ?? verifyFirebaseIdToken;
  }

  public isInitialAdminProvisioningConfigured(): boolean {
    return Boolean(getConfiguredInitialAdminUid());
  }

  public isBootstrapRequired(): boolean {
    if (this.store.persistenceHydrationFailed) {
      return false;
    }
    if (this.store.bootstrapLock?.locked) {
      return false;
    }
    return !this.store.hasAnyAdmin();
  }

  private async withBootstrapLock<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.bootstrapMutex;
    let release!: () => void;
    this.bootstrapMutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  public toPrincipal(user: UserRecord): AuthenticatedPrincipal {
    return {
      ...user,
      airportScope: [...user.airportScope],
      permissions: getRolePermissions(user.role),
      roleName: getRoleName(user.role),
      activeAirportCode: PILOT_AIRPORT.airportCode,
    };
  }

  /**
   * Controlled one-time initial administrator bootstrap requiring:
   * 1. Verified Firebase Google ID token (email_verified === true)
   * 2. Explicit server-side INITIAL_ADMIN_UID matching decoded.uid (never hardcoded, never email)
   * 3. Unlocked atomic bootstrap sentinel (system_bootstrap/CGK) and no existing admin
   *
   * Never automatically grants administrator privileges to the first registered user.
   */
  public async bootstrapWithFirebaseToken(
    idToken: string,
    input: { displayName?: string; position?: string },
    correlationId: string,
    firestoreSync?: Stage2FirestoreSync
  ): Promise<{ token: string; expiresAt: number; user: AuthenticatedPrincipal }> {
    if (!this.isBootstrapRequired()) {
      throw new AppError(
        409,
        'BOOTSTRAP_LOCKED',
        'Inisialisasi Administrator Sistem awal sudah dikunci.'
      );
    }

    let decoded: IdTokenClaims;
    try {
      decoded = await this.verifyIdToken(idToken);
    } catch {
      this.audit.recordSafe({
        actorUid: 'anonymous',
        actorEmail: 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'bootstrap',
        resourceId: 'bootstrap',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'invalid_or_expired_firebase_token' },
      });
      throw new AppError(401, 'INVALID_FIREBASE_TOKEN', MSG_SESSION_EXPIRED);
    }

    const normalizedEmail = (decoded.email ?? '').trim().toLowerCase();
    if (!normalizedEmail || !decoded.email_verified) {
      this.audit.recordSafe({
        actorUid: decoded.uid || 'unknown',
        actorEmail: normalizedEmail || 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'bootstrap',
        resourceId: decoded.uid || 'bootstrap',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'bootstrap_email_not_verified' },
      });
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', MSG_NO_ACCESS);
    }

    const configuredAdminUid = getConfiguredInitialAdminUid();
    if (!configuredAdminUid || decoded.uid !== configuredAdminUid) {
      this.audit.recordSafe({
        actorUid: decoded.uid,
        actorEmail: normalizedEmail,
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'bootstrap',
        resourceId: decoded.uid,
        result: 'DENIED',
        correlationId,
        metadata: {
          reason: configuredAdminUid
            ? 'bootstrap_uid_mismatch'
            : 'bootstrap_initial_admin_uid_not_configured',
        },
      });
      throw new AppError(403, 'BOOTSTRAP_FORBIDDEN', MSG_NO_ACCESS);
    }

    return this.withBootstrapLock(async () => {
      if (!this.isBootstrapRequired()) {
        throw new AppError(
          409,
          'BOOTSTRAP_LOCKED',
          'Inisialisasi Administrator Sistem awal sudah dikunci.'
        );
      }

      const hadUserBefore = this.store.users.has(decoded.uid);
      const hadEmailBefore = this.store.emailIndex.has(normalizedEmail);
      const hadLockBefore = this.store.bootstrapLock !== null;
      const now = new Date().toISOString();
      const displayName = (
        input.displayName?.trim() ||
        decoded.name?.trim() ||
        'System Administrator CGK'
      ).slice(0, 120);
      const position = (input.position?.trim() || 'System Administrator').slice(0, 120);

      const stored = {
        uid: decoded.uid,
        displayName,
        email: normalizedEmail,
        department: 'ARFF Division',
        position,
        role: 'system_administrator' as const,
        airportScope: [PILOT_AIRPORT.airportCode],
        accountStatus: 'active' as const,
        emailVerified: true,
        allowlisted: true,
        passwordHash: '',
        createdAt: now,
        updatedAt: now,
        createdBy: 'controlled-uid-bootstrap',
        updatedBy: 'controlled-uid-bootstrap',
        lastLoginAt: now,
      };
      const lockRecord: BootstrapLockRecord = {
        locked: true,
        airportCode: PILOT_AIRPORT.airportCode,
        bootstrappedUid: decoded.uid,
        bootstrappedAt: now,
        lockReason: 'controlled_uid_bootstrap',
      };
      const publicUser = this.store.toPublicUser(stored);

      this.store.users.set(decoded.uid, stored);
      this.store.emailIndex.set(normalizedEmail, decoded.uid);
      this.store.bootstrapLock = lockRecord;

      const useAtomicFirestore = Boolean(firestoreSync?.isActive());
      const savedPersistence = this.store.persistence;
      let auditEvent;
      try {
        if (useAtomicFirestore) {
          this.store.persistence = undefined;
        }
        auditEvent = this.audit.record({
          actorUid: decoded.uid,
          actorEmail: normalizedEmail,
          actorRole: 'system_administrator',
          airportCode: PILOT_AIRPORT.airportCode,
          action: 'auth.bootstrap',
          resourceType: 'user',
          resourceId: decoded.uid,
          result: 'SUCCESS',
          correlationId,
          metadata: { provider: 'firebase-controlled-uid-bootstrap' },
          afterSnapshot: publicUser as unknown as Record<string, unknown>,
          mandatory: true,
        });
      } catch (err) {
        this.store.persistence = savedPersistence;
        rollbackAuthBootstrapScope(this.store, {
          uid: decoded.uid,
          normalizedEmail,
          lockBootstrappedUid: decoded.uid,
          hadUserBefore,
          hadEmailBefore,
          hadLockBefore,
        });
        throw err;
      } finally {
        this.store.persistence = savedPersistence;
      }

      if (useAtomicFirestore && firestoreSync) {
        try {
          const outcome = await firestoreSync.claimBootstrapLockAtomic({
            lock: lockRecord,
            user: publicUser,
            auditEvent,
          });
          if (outcome === 'already_locked') {
            rollbackAuthBootstrapScope(this.store, {
              uid: decoded.uid,
              normalizedEmail,
              lockBootstrappedUid: decoded.uid,
              auditEventId: auditEvent.eventId,
              hadUserBefore,
              hadEmailBefore,
              hadLockBefore,
            });
            this.store.bootstrapLock = {
              locked: true,
              airportCode: PILOT_AIRPORT.airportCode,
              bootstrappedUid: 'external-instance',
              bootstrappedAt: now,
              lockReason: 'already_locked_in_firestore',
            };
            throw new AppError(
              409,
              'BOOTSTRAP_LOCKED',
              'Inisialisasi Administrator Sistem awal sudah dikunci.'
            );
          }
        } catch (err) {
          if (err instanceof AppError) throw err;
          rollbackAuthBootstrapScope(this.store, {
            uid: decoded.uid,
            normalizedEmail,
            lockBootstrappedUid: decoded.uid,
            auditEventId: auditEvent.eventId,
            hadUserBefore,
            hadEmailBefore,
            hadLockBefore,
          });
          throw err;
        }
      }

      const { token, expiresAt } = issueSessionToken(this.store, decoded.uid);
      if (useAtomicFirestore && firestoreSync) {
        try {
          await firestoreSync.flushPendingWrites();
        } catch (err) {
          rollbackAuthBootstrapScope(this.store, {
            uid: decoded.uid,
            normalizedEmail,
            lockBootstrappedUid: decoded.uid,
            auditEventId: auditEvent.eventId,
            sessionTokenHash: hashToken(token),
            hadUserBefore,
            hadEmailBefore,
            hadLockBefore,
          });
          throw err;
        }
      }

      return { token, expiresAt, user: this.toPrincipal(publicUser) };
    });
  }

  /**
   * Primary Google Firebase Auth SSO -> Express HttpOnly cookie session bridge.
   * Enforces deny-by-default and fail-closed validation across all 9 access gates.
   * Never auto-provisions administrators or trusts client-supplied role/status/scope.
   */
  public async loginWithFirebaseIdToken(
    idToken: string,
    correlationId: string,
    firestoreSync?: Stage2FirestoreSync
  ): Promise<{
    token: string;
    expiresAt: number;
    user: AuthenticatedPrincipal;
    persistenceMode: 'firebase' | 'in-memory-local-adapter';
  }> {
    let decoded: IdTokenClaims;
    try {
      decoded = await this.verifyIdToken(idToken);
    } catch {
      this.audit.recordSafe({
        actorUid: 'anonymous',
        actorEmail: 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: 'firebase-sso',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'invalid_firebase_id_token' },
      });
      throw new AppError(401, 'INVALID_FIREBASE_TOKEN', MSG_SESSION_EXPIRED);
    }

    const normalizedEmail = (decoded.email ?? '').trim().toLowerCase();
    if (!normalizedEmail || !decoded.email_verified) {
      this.audit.recordSafe({
        actorUid: decoded.uid || 'unknown',
        actorEmail: normalizedEmail || 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: decoded.uid || 'firebase-sso',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'firebase_email_not_verified' },
      });
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', MSG_NO_ACCESS);
    }

    // 1. Prefer authoritative Firestore profile when server IAM is active
    let user = this.store.users.get(decoded.uid);
    const firestoreProfile = await firestoreSync?.fetchUserProfile(decoded.uid);
    if (firestoreProfile) {
      const synced = {
        ...firestoreProfile,
        passwordHash: '',
      };
      this.store.users.set(decoded.uid, synced);
      this.store.emailIndex.set(normalizedEmail, decoded.uid);
      user = synced;
    }

    // 2. Fallback: bind ONLY pre-registered placeholder records (`usr_*`) by verified Google email.
    // Never re-bind or fall through to an account already bound to a different Firebase UID.
    if (!user) {
      const byEmail = this.store.findUserByEmail(normalizedEmail);
      if (byEmail && byEmail.uid.startsWith('usr_') && !this.store.users.has(decoded.uid)) {
        const previousUid = byEmail.uid;
        const bound = {
          ...byEmail,
          uid: decoded.uid,
          emailVerified: true,
          updatedAt: new Date().toISOString(),
          updatedBy: 'firebase-sso-bind',
        };
        this.store.users.delete(previousUid);
        this.store.users.set(decoded.uid, bound);
        this.store.emailIndex.set(normalizedEmail, decoded.uid);
        user = bound;
      }
    }

    // Gate 3: Registered membership (deny-by-default; ZERO auto-provisioning)
    if (!user) {
      this.audit.recordSafe({
        actorUid: decoded.uid,
        actorEmail: normalizedEmail,
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: decoded.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'firebase_user_not_registered' },
      });
      throw new AppError(403, 'NOT_ALLOWLISTED', MSG_NO_ACCESS);
    }

    // Gate 4: Allowlisted = true
    if (this.store.config.requireAllowlist && !user.allowlisted) {
      revokeAllUserSessions(this.store, user.uid);
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'not_allowlisted' },
      });
      throw new AppError(403, 'NOT_ALLOWLISTED', MSG_NO_ACCESS);
    }

    // Gate 5: Account status = active
    if (user.accountStatus === 'suspended') {
      revokeAllUserSessions(this.store, user.uid);
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'account_suspended' },
      });
      throw new AppError(403, 'ACCOUNT_SUSPENDED', MSG_ACCOUNT_DISABLED);
    }

    if (user.accountStatus !== 'active') {
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: `account_${user.accountStatus}` },
      });
      throw new AppError(403, 'ACCOUNT_INACTIVE', MSG_NO_ACCESS);
    }

    // Gate 6: Valid role in 10x18 RBAC matrix
    if (!isValidRole(user.role)) {
      revokeAllUserSessions(this.store, user.uid);
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: String(user.role),
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'invalid_role' },
      });
      throw new AppError(403, 'INVALID_ROLE', MSG_NO_ACCESS);
    }

    // Gate 7: Airport scope includes active pilot airport (CGK)
    const hasActivePilotScope = user.airportScope.some((code) =>
      ACTIVE_AIRPORT_CODES.includes(code)
    );
    if (!hasActivePilotScope) {
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'airport_scope_denied' },
      });
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', MSG_NO_ACCESS);
    }

    const prevLastLogin = user.lastLoginAt;
    user.lastLoginAt = new Date().toISOString();
    try {
      this.audit.record({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login',
        resourceType: 'session',
        resourceId: user.uid,
        result: 'SUCCESS',
        correlationId,
        metadata: {
          provider: 'firebase-google-sso',
          airportCode: PILOT_AIRPORT.airportCode,
        },
        mandatory: true,
      });
    } catch (err) {
      user.lastLoginAt = prevLastLogin;
      throw err;
    }

    const publicUser = this.store.toPublicUser(user);
    this.store.persistence?.saveUser(publicUser);
    const { token, expiresAt } = issueSessionToken(this.store, user.uid);
    return {
      token,
      expiresAt,
      user: this.toPrincipal(publicUser),
      persistenceMode: this.store.config.persistenceMode,
    };
  }

  public logout(
    token: string,
    principal: AuthenticatedPrincipal | undefined,
    correlationId: string
  ): void {
    revokeSessionByToken(this.store, token);
    if (principal) {
      this.audit.recordSafe({
        actorUid: principal.uid,
        actorEmail: principal.email,
        actorRole: principal.role,
        airportCode: principal.activeAirportCode,
        action: 'auth.logout',
        resourceType: 'session',
        resourceId: principal.uid,
        result: 'SUCCESS',
        correlationId,
      });
    }
  }
}
