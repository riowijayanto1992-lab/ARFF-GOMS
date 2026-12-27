import crypto from 'node:crypto';
import type {
  AccountStatus,
  AuthenticatedPrincipal,
  RoleCode,
  UserRecord,
} from '../../shared/types.ts';
import { isValidRole } from '../../shared/rbac.ts';
import { ACTIVE_AIRPORT_CODES, PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { revokeAllUserSessions } from '../security/tokens.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';

export interface CreateUserInput {
  uid?: string;
  displayName: string;
  email: string;
  department: string;
  position: string;
  role: RoleCode;
  airportScope?: string[];
  emailVerified?: boolean;
  allowlisted?: boolean;
  accountStatus?: AccountStatus;
}

export interface UpdateUserProfileInput {
  displayName?: string;
  department?: string;
  position?: string;
  emailVerified?: boolean;
  allowlisted?: boolean;
}

export interface ListUsersFilters {
  search?: string;
  role?: string;
  status?: string;
  allowlisted?: string;
}

export class UserService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  public list(principal: AuthenticatedPrincipal, filters: ListUsersFilters): UserRecord[] {
    const allowedAirports = new Set(principal.airportScope);
    const searchLower = filters.search?.trim().toLowerCase() ?? '';

    const results: UserRecord[] = [];
    for (const stored of this.store.users.values()) {
      const inScope = stored.airportScope.some((code) => allowedAirports.has(code));
      if (!inScope) continue;
      if (filters.role && stored.role !== filters.role) continue;
      if (filters.status && stored.accountStatus !== filters.status) continue;
      if (filters.allowlisted === 'true' && !stored.allowlisted) continue;
      if (filters.allowlisted === 'false' && stored.allowlisted) continue;
      if (searchLower) {
        const hay = `${stored.uid} ${stored.displayName} ${stored.email} ${stored.department} ${stored.position}`.toLowerCase();
        if (!hay.includes(searchLower)) continue;
      }
      results.push(this.store.toPublicUser(stored));
    }

    return results.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  public getByUid(principal: AuthenticatedPrincipal, uid: string): {
    user: UserRecord;
    recentActivityCount: number;
  } {
    const stored = this.store.users.get(uid);
    if (!stored || !stored.airportScope.some((code) => principal.airportScope.includes(code))) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }
    const recentActivityCount = this.store.auditEvents.filter(
      (ev) => ev.actorUid === uid || (ev.resourceType === 'user' && ev.resourceId === uid)
    ).length;

    return { user: this.store.toPublicUser(stored), recentActivityCount };
  }

  public async create(
    actor: AuthenticatedPrincipal,
    input: CreateUserInput,
    correlationId: string
  ): Promise<UserRecord> {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.store.emailIndex.has(normalizedEmail)) {
      throw new AppError(409, 'EMAIL_EXISTS', 'Alamat email sudah terdaftar pada sistem.');
    }
    if (!isValidRole(input.role)) {
      throw new AppError(400, 'INVALID_ROLE', 'Role yang dipilih tidak valid.');
    }

    const explicitUid = input.uid?.trim();
    if (explicitUid) {
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(explicitUid)) {
        throw new AppError(400, 'INVALID_UID', 'Format Firebase UID tidak valid.');
      }
      if (this.store.users.has(explicitUid)) {
        throw new AppError(409, 'UID_EXISTS', 'Firebase UID sudah terdaftar pada sistem.');
      }
    }

    const requestedScope =
      input.airportScope && input.airportScope.length > 0
        ? input.airportScope.map((c) => c.trim().toUpperCase())
        : [PILOT_AIRPORT.airportCode];

    const invalidScope = requestedScope.find((code) => !ACTIVE_AIRPORT_CODES.includes(code));
    if (invalidScope) {
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        `Bandara ${invalidScope} tidak aktif pada pilot Tahap 1 (hanya CGK/WIII).`
      );
    }

    const now = new Date().toISOString();
    const uid = explicitUid || `usr_${crypto.randomUUID()}`;

    const stored = {
      uid,
      displayName: input.displayName.trim(),
      email: normalizedEmail,
      department: input.department.trim(),
      position: input.position.trim(),
      role: input.role,
      airportScope: Array.from(new Set(requestedScope)),
      accountStatus: input.accountStatus ?? 'pending',
      emailVerified: input.emailVerified ?? false,
      allowlisted: input.allowlisted ?? false,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: actor.uid,
      updatedBy: actor.uid,
      lastLoginAt: null,
    };

    this.store.users.set(uid, stored);
    this.store.emailIndex.set(normalizedEmail, uid);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'user.create',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: this.store.toPublicUser(stored) as unknown as Record<string, unknown>,
        mandatory: true,
      });
    } catch (err) {
      this.store.users.delete(uid);
      this.store.emailIndex.delete(normalizedEmail);
      throw err;
    }

    const publicUser = this.store.toPublicUser(stored);
    this.store.persistence?.saveUser(publicUser);
    return publicUser;
  }

  /**
   * Profile update deliberately ignores role, permissions, uid, airportScope, accountStatus
   * to prevent privilege escalation via request body manipulation (RBAC-T06).
   */
  public updateProfile(
    actor: AuthenticatedPrincipal,
    uid: string,
    input: UpdateUserProfileInput,
    correlationId: string
  ): UserRecord {
    const stored = this.store.users.get(uid);
    if (!stored || !stored.airportScope.some((code) => actor.airportScope.includes(code))) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const before = this.store.toPublicUser(stored);
    const snapshotCopy = { ...stored, airportScope: [...stored.airportScope] };

    if (typeof input.displayName === 'string') stored.displayName = input.displayName.trim();
    if (typeof input.department === 'string') stored.department = input.department.trim();
    if (typeof input.position === 'string') stored.position = input.position.trim();
    if (typeof input.emailVerified === 'boolean') stored.emailVerified = input.emailVerified;

    let allowlistRemoved = false;
    if (typeof input.allowlisted === 'boolean' && input.allowlisted !== stored.allowlisted) {
      if (uid === actor.uid && !input.allowlisted) {
        throw new AppError(
          400,
          'SELF_LOCKOUT_FORBIDDEN',
          'Anda tidak dapat menghapus akun sendiri dari allowlist.'
        );
      }
      allowlistRemoved = stored.allowlisted && !input.allowlisted;
      stored.allowlisted = input.allowlisted;
    }

    stored.updatedAt = new Date().toISOString();
    stored.updatedBy = actor.uid;

    const after = this.store.toPublicUser(stored);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: allowlistRemoved ? 'user.allowlist_update' : 'user.update',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: before as unknown as Record<string, unknown>,
        afterSnapshot: after as unknown as Record<string, unknown>,
        mandatory: true,
      });
    } catch (err) {
      this.store.users.set(uid, snapshotCopy);
      throw err;
    }

    this.store.persistence?.saveUser(after);
    if (allowlistRemoved) {
      revokeAllUserSessions(this.store, uid);
    }

    return after;
  }

  public assignRole(
    actor: AuthenticatedPrincipal,
    uid: string,
    newRole: RoleCode,
    correlationId: string
  ): UserRecord {
    if (actor.uid === uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'user',
        resourceId: uid,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'self_role_change_forbidden', attemptedRole: newRole },
      });
      throw new AppError(
        403,
        'SELF_ROLE_CHANGE_FORBIDDEN',
        'Pengguna tidak diperbolehkan mengubah role milik sendiri.'
      );
    }

    if (!isValidRole(newRole)) {
      throw new AppError(400, 'INVALID_ROLE', 'Role yang dipilih tidak valid.');
    }

    const stored = this.store.users.get(uid);
    if (!stored || !stored.airportScope.some((code) => actor.airportScope.includes(code))) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const before = this.store.toPublicUser(stored);
    const snapshotCopy = { ...stored, airportScope: [...stored.airportScope] };

    stored.role = newRole;
    stored.updatedAt = new Date().toISOString();
    stored.updatedBy = actor.uid;

    const after = this.store.toPublicUser(stored);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'user.role_assign',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { role: before.role },
        afterSnapshot: { role: after.role },
        metadata: { sessionsRevoked: true },
        mandatory: true,
      });
    } catch (err) {
      this.store.users.set(uid, snapshotCopy);
      throw err;
    }

    this.store.persistence?.saveUser(after);
    // Immediate propagation: revoke active sessions so old privilege cannot persist (RBAC-T08)
    revokeAllUserSessions(this.store, uid);

    return after;
  }

  public setStatus(
    actor: AuthenticatedPrincipal,
    uid: string,
    targetStatus: 'active' | 'suspended',
    reason: string | undefined,
    correlationId: string
  ): UserRecord {
    if (actor.uid === uid) {
      throw new AppError(
        403,
        'SELF_STATUS_CHANGE_FORBIDDEN',
        'Pengguna tidak dapat mengubah status akun milik sendiri.'
      );
    }

    const stored = this.store.users.get(uid);
    if (!stored || !stored.airportScope.some((code) => actor.airportScope.includes(code))) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const before = this.store.toPublicUser(stored);
    const snapshotCopy = { ...stored, airportScope: [...stored.airportScope] };

    stored.accountStatus = targetStatus;
    stored.updatedAt = new Date().toISOString();
    stored.updatedBy = actor.uid;

    const after = this.store.toPublicUser(stored);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: targetStatus === 'suspended' ? 'user.suspend' : 'user.activate',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { accountStatus: before.accountStatus },
        afterSnapshot: { accountStatus: after.accountStatus },
        metadata: { reason: reason?.trim() || 'Not specified' },
        mandatory: true,
      });
    } catch (err) {
      this.store.users.set(uid, snapshotCopy);
      throw err;
    }

    this.store.persistence?.saveUser(after);
    if (targetStatus === 'suspended') {
      revokeAllUserSessions(this.store, uid);
    }

    return after;
  }
}
