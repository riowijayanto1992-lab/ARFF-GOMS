import crypto from 'node:crypto';
import type { AuthenticatedPrincipal, UserRecord } from '../../shared/types.ts';
import { getRoleName, getRolePermissions } from '../../shared/rbac.ts';
import { ACTIVE_AIRPORT_CODES, PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { hashPassword, verifyPassword } from '../security/password.ts';
import {
  hashToken,
  issueSessionToken,
  revokeAllUserSessions,
  revokeSessionByToken,
} from '../security/tokens.ts';
import { AppError } from '../security/sanitize.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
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

export class AuthService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;
  private readonly verifyIdToken: IdTokenVerifier;
  private readonly failedLogins = new Map<string, { count: number; lockedUntil: number }>();
  private dummyHashPromise: Promise<string> | null = null;
  private bootstrapMutex: Promise<void> = Promise.resolve();
  private static readonly MAX_FAILED_LOGINS = 5;
  private static readonly LOCKOUT_MS = 15 * 60 * 1000;

  constructor(
    store: MemoryStore,
    audit: AuditService,
    options: { verifyIdToken?: IdTokenVerifier } = {}
  ) {
    this.store = store;
    this.audit = audit;
    this.verifyIdToken = options.verifyIdToken ?? verifyFirebaseIdToken;
  }

  private getDummyHash(): Promise<string> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = hashPassword(crypto.randomBytes(24).toString('hex'));
    }
    return this.dummyHashPromise;
  }

  private assertNotLocked(email: string): void {
    const entry = this.failedLogins.get(email);
    if (!entry) return;
    if (entry.lockedUntil > Date.now()) {
      const retrySec = Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 1000));
      throw new AppError(
        429,
        'ACCOUNT_TEMPORARILY_LOCKED',
        `Terlalu banyak percobaan login gagal. Coba kembali dalam ${retrySec} detik.`
      );
    }
    if (entry.lockedUntil > 0 && entry.lockedUntil <= Date.now()) {
      this.failedLogins.delete(email);
    }
  }

  private recordFailedAttempt(email: string): void {
    const entry = this.failedLogins.get(email) ?? { count: 0, lockedUntil: 0 };
    entry.count += 1;
    if (entry.count >= AuthService.MAX_FAILED_LOGINS) {
      entry.lockedUntil = Date.now() + AuthService.LOCKOUT_MS;
    }
    this.failedLogins.set(email, entry);
  }

  public isEnvAdminConfigured(): boolean {
    return Boolean(process.env.ARFF_ADMIN_PASSWORD && process.env.ARFF_ADMIN_PASSWORD.trim().length > 0);
  }

  public isBreakGlassEnabled(): boolean {
    return process.env.NODE_ENV !== 'production' || process.env.BREAK_GLASS_ENABLED === 'true';
  }

  public isBootstrapRequired(): boolean {
    if (this.store.bootstrapLock?.locked) {
      return false;
    }
    return !this.isEnvAdminConfigured() && !this.store.hasAnyAdmin();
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

  public async ensureEnvAdmin(): Promise<void> {
    const envPassword = process.env.ARFF_ADMIN_PASSWORD?.trim();
    if (!envPassword) return;
    const envEmail = (process.env.ARFF_ADMIN_EMAIL?.trim() || 'admin@cgk.arff.id').toLowerCase();
    const existing = this.store.findUserByEmail(envEmail);
    const passwordHash = await hashPassword(envPassword);
    const now = new Date().toISOString();

    if (existing) {
      existing.passwordHash = passwordHash;
      existing.role = 'system_administrator';
      existing.accountStatus = 'active';
      existing.emailVerified = true;
      existing.allowlisted = true;
      if (!existing.airportScope.includes(PILOT_AIRPORT.airportCode)) {
        existing.airportScope = [PILOT_AIRPORT.airportCode];
      }
      existing.updatedAt = now;
      existing.updatedBy = 'env-config';
      return;
    }

    const uid = `usr_${crypto.randomUUID()}`;
    this.store.users.set(uid, {
      uid,
      displayName: 'System Administrator CGK',
      email: envEmail,
      department: 'ARFF Division',
      position: 'System Administrator',
      role: 'system_administrator',
      airportScope: [PILOT_AIRPORT.airportCode],
      accountStatus: 'active',
      emailVerified: true,
      allowlisted: true,
      passwordHash,
      createdAt: now,
      updatedAt: now,
      createdBy: 'env-config',
      updatedBy: 'env-config',
      lastLoginAt: null,
    });
    this.store.emailIndex.set(envEmail, uid);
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

  public async bootstrapAdmin(
    input: { email: string; displayName: string; password: string; position?: string },
    correlationId: string
  ): Promise<{ token: string; expiresAt: number; user: AuthenticatedPrincipal }> {
    if (!this.isBootstrapRequired()) {
      throw new AppError(
        409,
        'BOOTSTRAP_LOCKED',
        'Inisialisasi System Administrator awal sudah dikunci atau dikonfigurasi melalui server.'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    if (!input.password || input.password.length < 8) {
      throw new AppError(400, 'WEAK_PASSWORD', 'Kata sandi minimal 8 karakter.');
    }

    const passwordHash = await hashPassword(input.password);
    const now = new Date().toISOString();
    const uid = `usr_${crypto.randomUUID()}`;

    const stored = {
      uid,
      displayName: input.displayName.trim(),
      email: normalizedEmail,
      department: 'ARFF Division',
      position: input.position?.trim() || 'System Administrator',
      role: 'system_administrator' as const,
      airportScope: [PILOT_AIRPORT.airportCode],
      accountStatus: 'active' as const,
      emailVerified: true,
      allowlisted: true,
      passwordHash,
      createdAt: now,
      updatedAt: now,
      createdBy: 'bootstrap',
      updatedBy: 'bootstrap',
      lastLoginAt: now,
    };

    this.store.users.set(uid, stored);
    this.store.emailIndex.set(normalizedEmail, uid);

    try {
      this.audit.record({
        actorUid: uid,
        actorEmail: normalizedEmail,
        actorRole: 'system_administrator',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.bootstrap',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        correlationId,
        metadata: { note: 'One-time initial System Administrator claim for CGK pilot.' },
        afterSnapshot: this.store.toPublicUser(stored) as unknown as Record<string, unknown>,
        mandatory: true,
      });
    } catch (err) {
      this.store.users.delete(uid);
      this.store.emailIndex.delete(normalizedEmail);
      throw err;
    }

    const { token, expiresAt } = issueSessionToken(this.store, uid);
    return { token, expiresAt, user: this.toPrincipal(this.store.toPublicUser(stored)) };
  }

  /**
   * Hardened bootstrap requiring a cryptographically verified Firebase ID token.
   * Never trusts uid, email, role, airportScope, or admin status from client body.
   */
  public async bootstrapWithFirebaseToken(
    idToken: string,
    input: { displayName?: string; position?: string; password?: string },
    correlationId: string,
    firestoreSync?: Stage2FirestoreSync
  ): Promise<{ token: string; expiresAt: number; user: AuthenticatedPrincipal }> {
    if (!this.isBootstrapRequired()) {
      throw new AppError(
        409,
        'BOOTSTRAP_LOCKED',
        'Inisialisasi System Administrator awal sudah dikunci atau dikonfigurasi melalui server.'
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
      throw new AppError(
        401,
        'INVALID_FIREBASE_TOKEN',
        'Token Google Firebase tidak valid atau telah kedaluwarsa.'
      );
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
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Email akun Google harus terverifikasi untuk inisialisasi awal.'
      );
    }

    if (normalizedEmail !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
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
        metadata: { reason: 'bootstrap_unauthorized_account' },
      });
      throw new AppError(
        403,
        'BOOTSTRAP_FORBIDDEN',
        'Akun Google ini tidak memiliki otorisasi untuk inisialisasi Administrator Sistem.'
      );
    }

    const passwordHash = input.password ? await hashPassword(input.password) : '';

    return this.withBootstrapLock(async () => {
      // Re-check lock sentinel inside the critical section to eliminate intra-instance races
      if (!this.isBootstrapRequired()) {
        throw new AppError(
          409,
          'BOOTSTRAP_LOCKED',
          'Inisialisasi System Administrator awal sudah dikunci atau dikonfigurasi melalui server.'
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
        passwordHash,
        createdAt: now,
        updatedAt: now,
        createdBy: 'firebase-bootstrap',
        updatedBy: 'firebase-bootstrap',
        lastLoginAt: now,
      };
      const lockRecord: BootstrapLockRecord = {
        locked: true,
        airportCode: PILOT_AIRPORT.airportCode,
        bootstrappedUid: decoded.uid,
        bootstrappedAt: now,
        lockReason: 'firebase_verified_bootstrap',
      };
      const publicUser = this.store.toPublicUser(stored);

      this.store.users.set(decoded.uid, stored);
      this.store.emailIndex.set(normalizedEmail, decoded.uid);
      this.store.bootstrapLock = lockRecord;

      const useAtomicFirestore = Boolean(firestoreSync?.isActive());
      const savedPersistence = this.store.persistence;
      let auditEvent;
      try {
        // When Firestore transaction is active, suppress per-write hook so lock+user+audit commit atomically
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
          metadata: { provider: 'firebase-verified-bootstrap' },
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
              'Inisialisasi System Administrator awal sudah dikunci oleh instance lain.'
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
   * 10-step login processing sesuai SRS 4.2:
   * 1. Email & password input
   * 2. Credential validation (scrypt timing-safe)
   * 3. Token issuance (setelah verifikasi gate)
   * 4. Backend verification
   * 5. Email verification check
   * 6. User allowlist check
   * 7. Account status check
   * 8. Role & permission retrieval
   * 9. Airport scope validation (CGK pilot)
   * 10. Grant or deny access + audit trail
   */
  public async login(
    input: { email: string; password: string; requestedAirportCode?: string },
    correlationId: string
  ): Promise<{ token: string; expiresAt: number; user: AuthenticatedPrincipal }> {
    if (!this.isBreakGlassEnabled()) {
      this.audit.recordSafe({
        actorUid: 'anonymous',
        actorEmail: input.email.trim().toLowerCase() || 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: 'break-glass',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'break_glass_disabled' },
      });
      throw new AppError(
        403,
        'BREAK_GLASS_DISABLED',
        'Login kata sandi darurat (break-glass) dinonaktifkan secara default pada mode produksi. Gunakan Google SSO.'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    this.assertNotLocked(normalizedEmail);
    const user = this.store.findUserByEmail(normalizedEmail);

    // Step 2: Generic invalid credential check with dummy scrypt (prevents email enumeration & timing leak)
    if (!user) {
      await verifyPassword(input.password, await this.getDummyHash());
      this.recordFailedAttempt(normalizedEmail);
      this.audit.recordSafe({
        actorUid: 'anonymous',
        actorEmail: normalizedEmail || 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: 'login',
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'invalid_credentials' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak valid.');
    }

    const passwordValid = await verifyPassword(input.password, user.passwordHash);
    if (!passwordValid) {
      this.recordFailedAttempt(normalizedEmail);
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
        metadata: { reason: 'invalid_credentials' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak valid.');
    }

    this.failedLogins.delete(normalizedEmail);

    // Step 5: Email verification
    if (this.store.config.requireEmailVerification && !user.emailVerified) {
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
        metadata: { reason: 'email_not_verified' },
      });
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Email akun Anda belum diverifikasi. Hubungi System Administrator CGK.'
      );
    }

    // Step 6: Allowlist check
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
      throw new AppError(
        403,
        'NOT_ALLOWLISTED',
        'Akun Anda tidak berada dalam daftar otorisasi (allowlist) ARFF-GOMS CGK.'
      );
    }

    // Step 7: Account status check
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
      throw new AppError(
        403,
        'ACCOUNT_SUSPENDED',
        'Akun Anda sedang ditangguhkan (suspended). Hubungi System Administrator.'
      );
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
      throw new AppError(
        403,
        'ACCOUNT_INACTIVE',
        'Akun Anda belum aktif. Menunggu persetujuan System Administrator.'
      );
    }

    // Step 9: Airport scope check (CGK pilot only)
    const hasActivePilotScope = user.airportScope.some((code) => ACTIVE_AIRPORT_CODES.includes(code));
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
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akun Anda tidak memiliki ruang lingkup bandara aktif untuk pilot CGK (WIII).'
      );
    }

    if (
      input.requestedAirportCode &&
      input.requestedAirportCode.toUpperCase() !== PILOT_AIRPORT.airportCode
    ) {
      this.audit.recordSafe({
        actorUid: user.uid,
        actorEmail: user.email,
        actorRole: user.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'airport_scope',
        resourceId: input.requestedAirportCode.toUpperCase(),
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'requested_scope_not_allowed' },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Bandara yang diminta tidak diaktifkan pada proyek percontohan Tahap 1.'
      );
    }

    // Step 3 & 10: Issue session token & record audit
    const prevLastLogin = user.lastLoginAt;
    const now = new Date().toISOString();
    user.lastLoginAt = now;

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
        metadata: { airportCode: PILOT_AIRPORT.airportCode },
        mandatory: true,
      });
    } catch (err) {
      user.lastLoginAt = prevLastLogin;
      throw err;
    }

    const { token, expiresAt } = issueSessionToken(this.store, user.uid);
    return { token, expiresAt, user: this.toPrincipal(this.store.toPublicUser(user)) };
  }

  /**
   * Unified Google Firebase Auth SSO -> Express HttpOnly cookie session bridge.
   * Cryptographically verifies the Firebase ID token (zero IAM required) and resolves
   * the authoritative user profile exclusively from the server/Firestore (never trusting client roles).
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
      throw new AppError(
        401,
        'INVALID_FIREBASE_TOKEN',
        'Token Google Firebase tidak valid atau telah kedaluwarsa.'
      );
    }

    const normalizedEmail = (decoded.email ?? '').trim().toLowerCase();
    if (!normalizedEmail || !decoded.email_verified) {
      this.audit.recordSafe({
        actorUid: decoded.uid,
        actorEmail: normalizedEmail || 'unknown',
        actorRole: 'unauthenticated',
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.login_failed',
        resourceType: 'session',
        resourceId: decoded.uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'firebase_email_not_verified' },
      });
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Email akun Google belum terverifikasi. Gunakan akun Google terverifikasi.'
      );
    }

    // 1. Prefer authoritative Firestore profile when server IAM is active
    let user = this.store.users.get(decoded.uid);
    const firestoreProfile = await firestoreSync?.fetchUserProfile(decoded.uid);
    if (firestoreProfile) {
      const existingByUid = this.store.users.get(decoded.uid);
      const synced = {
        ...firestoreProfile,
        passwordHash: existingByUid?.passwordHash ?? '',
      };
      this.store.users.set(decoded.uid, synced);
      this.store.emailIndex.set(normalizedEmail, decoded.uid);
      user = synced;
    }

    // 2. Fallback: look up existing server record by normalized email
    if (!user) {
      const byEmail = this.store.findUserByEmail(normalizedEmail);
      if (byEmail) {
        // Bind verified Firebase UID only if previously created locally without colliding UIDs
        if (byEmail.uid !== decoded.uid && !this.store.users.has(decoded.uid)) {
          const bound = {
            ...byEmail,
            uid: decoded.uid,
            emailVerified: true,
            updatedAt: new Date().toISOString(),
            updatedBy: 'firebase-sso-bind',
          };
          this.store.users.delete(byEmail.uid);
          this.store.users.set(decoded.uid, bound);
          this.store.emailIndex.set(normalizedEmail, decoded.uid);
          user = bound;
        } else {
          user = byEmail;
        }
      }
    }

    // 3. First-time bootstrapped owner email ONLY while bootstrap lock is unset (IND-02 Path 2)
    if (!user && normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      if (this.store.bootstrapLock?.locked || this.store.hasAnyAdmin()) {
        this.audit.recordSafe({
          actorUid: decoded.uid,
          actorEmail: normalizedEmail,
          actorRole: 'unauthenticated',
          airportCode: PILOT_AIRPORT.airportCode,
          action: 'auth.access_denied',
          resourceType: 'session',
          resourceId: decoded.uid,
          result: 'DENIED',
          correlationId,
          metadata: { reason: 'account_not_provisioned_bootstrap_locked' },
        });
        throw new AppError(
          403,
          'ACCOUNT_NOT_PROVISIONED',
          'Akun tidak ditemukan atau telah dihapus. Bootstrap otomatis sudah dikunci secara permanen.'
        );
      }

      const provisioned = await this.withBootstrapLock(async () => {
        if (this.store.bootstrapLock?.locked || this.store.hasAnyAdmin()) {
          throw new AppError(
            403,
            'ACCOUNT_NOT_PROVISIONED',
            'Akun tidak ditemukan atau telah dihapus. Bootstrap otomatis sudah dikunci secara permanen.'
          );
        }
        const hadUserBefore = this.store.users.has(decoded.uid);
        const hadEmailBefore = this.store.emailIndex.has(normalizedEmail);
        const hadLockBefore = this.store.bootstrapLock !== null;
        const now = new Date().toISOString();
        const ownerDisplayName =
          typeof decoded.name === 'string' && decoded.name.trim().length >= 2
            ? decoded.name.trim().slice(0, 120)
            : 'System Administrator CGK';
        const ownerUser = {
          uid: decoded.uid,
          displayName: ownerDisplayName,
          email: normalizedEmail,
          department: 'ARFF Division',
          position: 'System Administrator',
          role: 'system_administrator' as const,
          airportScope: [PILOT_AIRPORT.airportCode],
          accountStatus: 'active' as const,
          emailVerified: true,
          allowlisted: true,
          passwordHash: '',
          createdAt: now,
          updatedAt: now,
          createdBy: 'firebase-owner-bootstrap',
          updatedBy: 'firebase-owner-bootstrap',
          lastLoginAt: now,
        };
        const lockRecord: BootstrapLockRecord = {
          locked: true,
          airportCode: PILOT_AIRPORT.airportCode,
          bootstrappedUid: decoded.uid,
          bootstrappedAt: now,
          lockReason: 'firebase_owner_first_sso',
        };
        const publicOwner = this.store.toPublicUser(ownerUser);

        this.store.users.set(decoded.uid, ownerUser);
        this.store.emailIndex.set(normalizedEmail, decoded.uid);
        this.store.bootstrapLock = lockRecord;

        const useAtomicFirestore = Boolean(firestoreSync?.isActive());
        const savedPersistence = this.store.persistence;
        let bootstrapAudit;
        try {
          if (useAtomicFirestore) {
            this.store.persistence = undefined;
          }
          bootstrapAudit = this.audit.record({
            actorUid: decoded.uid,
            actorEmail: normalizedEmail,
            actorRole: 'system_administrator',
            airportCode: PILOT_AIRPORT.airportCode,
            action: 'auth.bootstrap',
            resourceType: 'user',
            resourceId: decoded.uid,
            result: 'SUCCESS',
            correlationId,
            metadata: { provider: 'firebase-owner-first-sso' },
            afterSnapshot: publicOwner as unknown as Record<string, unknown>,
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
              user: publicOwner,
              auditEvent: bootstrapAudit,
            });
            if (outcome === 'already_locked') {
              rollbackAuthBootstrapScope(this.store, {
                uid: decoded.uid,
                normalizedEmail,
                lockBootstrappedUid: decoded.uid,
                auditEventId: bootstrapAudit.eventId,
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
                403,
                'ACCOUNT_NOT_PROVISIONED',
                'Bootstrap otomatis sudah dikunci oleh instance lain.'
              );
            }
          } catch (err) {
            if (err instanceof AppError) throw err;
            rollbackAuthBootstrapScope(this.store, {
              uid: decoded.uid,
              normalizedEmail,
              lockBootstrappedUid: decoded.uid,
              auditEventId: bootstrapAudit.eventId,
              hadUserBefore,
              hadEmailBefore,
              hadLockBefore,
            });
            throw err;
          }
        }
        return ownerUser;
      });
      user = provisioned;
    }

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
        metadata: { reason: 'firebase_user_not_allowlisted' },
      });
      throw new AppError(
        403,
        'NOT_ALLOWLISTED',
        'Akun Google Anda belum terdaftar dalam daftar otorisasi (allowlist) ARFF-GOMS CGK.'
      );
    }

    if (this.store.config.requireAllowlist && !user.allowlisted) {
      revokeAllUserSessions(this.store, user.uid);
      throw new AppError(
        403,
        'NOT_ALLOWLISTED',
        'Akun Anda tidak berada dalam daftar otorisasi (allowlist) ARFF-GOMS CGK.'
      );
    }

    if (user.accountStatus === 'suspended') {
      revokeAllUserSessions(this.store, user.uid);
      throw new AppError(
        403,
        'ACCOUNT_SUSPENDED',
        'Akun Anda sedang ditangguhkan (suspended). Hubungi System Administrator.'
      );
    }

    if (user.accountStatus !== 'active') {
      throw new AppError(
        403,
        'ACCOUNT_INACTIVE',
        'Akun Anda belum aktif. Menunggu persetujuan System Administrator.'
      );
    }

    const hasActivePilotScope = user.airportScope.some((code) => ACTIVE_AIRPORT_CODES.includes(code));
    if (!hasActivePilotScope) {
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akun Anda tidak memiliki ruang lingkup bandara aktif untuk pilot CGK (WIII).'
      );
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

    const { token, expiresAt } = issueSessionToken(this.store, user.uid);
    return {
      token,
      expiresAt,
      user: this.toPrincipal(this.store.toPublicUser(user)),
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

  public requestPasswordReset(email: string, correlationId: string): {
    accepted: boolean;
    smtpDeliveryEnabled: boolean;
    message: string;
  } {
    const normalizedEmail = email.trim().toLowerCase();
    this.audit.recordSafe({
      actorUid: 'anonymous',
      actorEmail: normalizedEmail || 'unknown',
      actorRole: 'unauthenticated',
      airportCode: PILOT_AIRPORT.airportCode,
      action: 'auth.password_reset_request',
      resourceType: 'account',
      resourceId: 'password_reset',
      result: 'SUCCESS',
      correlationId,
      metadata: {
        deliveryMode: this.store.config.smtpDeliveryEnabled ? 'smtp' : 'manual_admin_only',
      },
    });

    return {
      accepted: true,
      smtpDeliveryEnabled: this.store.config.smtpDeliveryEnabled,
      message:
        'Permintaan reset kata sandi telah dicatat. Pengiriman email otomatis belum diaktifkan pada lingkungan lokal ini; silakan hubungi System Administrator CGK untuk penetapan ulang kata sandi.',
    };
  }
}
