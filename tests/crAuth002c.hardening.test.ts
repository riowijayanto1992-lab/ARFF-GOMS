import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import {
  PersistenceWriteError,
  Stage2FirestoreSync,
  type FirestoreLikeCollectionRef,
  type FirestoreLikeDb,
  type FirestoreLikeDocRef,
  type FirestoreLikeDocSnap,
  type FirestoreLikeQuery,
} from '../server/store/stage2FirestoreSync.ts';
import { issueSessionToken, revokeAllUserSessions } from '../server/security/tokens.ts';
import { ALL_PERMISSIONS, ROLE_DEFINITIONS } from '../shared/rbac.ts';
import { AUTH_ERROR_MESSAGES, mapAuthErrorToUserMessage } from '../shared/authErrors.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';
import type { UserRecord } from '../shared/types.ts';

/**
 * Isolated Mock Firestore Adapter with atomic runTransaction support
 * for CR-AUTH-002C synthetic verification (NEVER touches live Cloud Firestore).
 */
class MockTransactionalFirestore implements FirestoreLikeDb {
  public docs = new Map<string, Record<string, unknown>>();
  public failReadCollections = new Set<string>();
  public supportTransactions = true;
  public transactionCount = 0;

  private txChain: Promise<void> = Promise.resolve();

  private clone<T>(data: T): T {
    return JSON.parse(JSON.stringify(data)) as T;
  }

  private makeSnap(path: string): FirestoreLikeDocSnap {
    const id = path.split('/').pop() ?? '';
    const data = this.docs.get(path);
    return {
      id,
      exists: data !== undefined,
      data: () => (data ? this.clone(data) : undefined),
      ref: this.makeDocRef(path),
    };
  }

  private makeDocRef(path: string): FirestoreLikeDocRef {
    return {
      path,
      get: async () => {
        const col = path.split('/')[0];
        if (this.failReadCollections.has(col) || this.failReadCollections.has(path)) {
          throw new Error(`MOCK_READ_ERROR:${path}`);
        }
        return this.makeSnap(path);
      },
      set: async (data) => {
        this.docs.set(path, this.clone(data));
      },
      delete: async () => {
        this.docs.delete(path);
      },
      collection: (subName) => this.makeCollectionRef(`${path}/${subName}`),
    } as FirestoreLikeDocRef & { path: string };
  }

  private makeQuery(
    prefix: string,
    orderByField: string | null = null,
    direction: 'asc' | 'desc' = 'desc',
    limitCount: number | null = null
  ): FirestoreLikeQuery {
    return {
      orderBy: (field, dir = 'desc') => this.makeQuery(prefix, field, dir, limitCount),
      limit: (n) => this.makeQuery(prefix, orderByField, direction, n),
      get: async () => {
        const rootCol = prefix.split('/')[0];
        if (this.failReadCollections.has(rootCol) || this.failReadCollections.has(prefix)) {
          throw new Error(`MOCK_READ_ERROR:${prefix}`);
        }
        const prefixSlash = `${prefix}/`;
        const matches: FirestoreLikeDocSnap[] = [];
        for (const key of this.docs.keys()) {
          if (!key.startsWith(prefixSlash)) continue;
          const rest = key.slice(prefixSlash.length);
          if (rest.includes('/')) continue;
          matches.push(this.makeSnap(key));
        }
        if (orderByField) {
          matches.sort((a, b) => {
            const av = String((a.data() ?? {})[orderByField] ?? '');
            const bv = String((b.data() ?? {})[orderByField] ?? '');
            if (av === bv) return 0;
            return direction === 'desc' ? (av < bv ? 1 : -1) : av < bv ? -1 : 1;
          });
        }
        const bounded = limitCount !== null ? matches.slice(0, limitCount) : matches;
        return { size: bounded.length, docs: bounded };
      },
    };
  }

  private makeCollectionRef(prefix: string): FirestoreLikeCollectionRef {
    const baseQuery = this.makeQuery(prefix);
    return {
      doc: (id) => this.makeDocRef(`${prefix}/${id}`),
      get: () => baseQuery.get(),
      orderBy: (field, dir) => baseQuery.orderBy!(field, dir),
      limit: (n) => baseQuery.limit!(n),
    };
  }

  public collection(name: string): FirestoreLikeCollectionRef {
    return this.makeCollectionRef(name);
  }

  public batch() {
    const ops: Array<() => void> = [];
    return {
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => {
        const p = (ref as FirestoreLikeDocRef & { path: string }).path;
        ops.push(() => {
          this.docs.set(p, this.clone(data));
        });
      },
      delete: (ref: FirestoreLikeDocRef) => {
        const p = (ref as FirestoreLikeDocRef & { path: string }).path;
        ops.push(() => {
          this.docs.delete(p);
        });
      },
      commit: async () => {
        for (const op of ops) op();
      },
    };
  }

  public async runTransaction<T>(
    fn: (tx: {
      get: (ref: FirestoreLikeDocRef) => Promise<FirestoreLikeDocSnap>;
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => void;
    }) => Promise<T>
  ): Promise<T> {
    if (!this.supportTransactions) {
      throw new Error('Transactions disabled in mock');
    }
    const prev = this.txChain;
    let release!: () => void;
    this.txChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      this.transactionCount += 1;
      const staged = new Map<string, Record<string, unknown>>();
      const result = await fn({
        get: async (ref) => {
          const p = (ref as FirestoreLikeDocRef & { path: string }).path;
          const snap = this.makeSnap(p);
          return snap;
        },
        set: (ref, data) => {
          const p = (ref as FirestoreLikeDocRef & { path: string }).path;
          staged.set(p, this.clone(data));
        },
      });
      for (const [k, v] of staged.entries()) {
        this.docs.set(k, v);
      }
      return result;
    } finally {
      release();
    }
  }
}

function makeAdminRecord(uid: string, email: string): UserRecord {
  const now = new Date().toISOString();
  return {
    uid,
    displayName: 'Synthetic Admin',
    email,
    department: 'ARFF Division',
    position: 'System Administrator',
    role: 'system_administrator',
    airportScope: ['CGK'],
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    createdAt: now,
    updatedAt: now,
    createdBy: 'synthetic-seed',
    updatedBy: 'synthetic-seed',
    lastLoginAt: now,
  };
}

function createHarness(db: MockTransactionalFirestore) {
  const sso = createTestSsoVerifier();
  const store = new MemoryStore();
  const appBundle = createApp(store, {
    verifyIdToken: sso.verifyIdToken,
    malwareScanner: new TestOnlyMalwareScanner('CLEAN'),
  });
  const sync = appBundle.firestoreSync;
  let server: ReturnType<typeof appBundle.app.listen> | null = null;
  let baseUrl = '';
  let cookie = '';

  async function start() {
    await sync.attachAndHydrate(store, db, {
      projectId: 'synthetic-project',
      databaseId: 'synthetic-db',
    });
    server = appBundle.app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server!.once('listening', () => resolve()));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  async function stop() {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  }

  async function req(
    method: string,
    path: string,
    opts: { body?: unknown; bearer?: string; cookieHeader?: string; headers?: Record<string, string> } = {}
  ) {
    const headers: Record<string, string> = {
      'X-Requested-With': 'ARFF-GOMS-Web',
      ...(opts.headers ?? {}),
    };
    if (opts.bearer) headers.Authorization = `Bearer ${opts.bearer}`;
    if (opts.cookieHeader !== undefined) {
      if (opts.cookieHeader) headers.Cookie = opts.cookieHeader;
    } else if (cookie) {
      headers.Cookie = cookie;
    }
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    for (const sc of setCookie) {
      if (sc.startsWith('arff_session=')) {
        const kv = sc.split(';')[0];
        cookie = kv === 'arff_session=' ? '' : kv;
      }
    }
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json, setCookie, headers: res.headers };
  }

  return { sso, store, sync, appBundle, start, stop, req, getCookie: () => cookie, setCookie: (c: string) => { cookie = c; } };
}

test('HARDEN-001: existing active admin blocks duplicate bootstrap even without system_bootstrap/CGK sentinel', async () => {
  const prevUid = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_admin_existing_001';
  const db = new MockTransactionalFirestore();
  db.docs.set('users/fb_admin_existing_001', { ...makeAdminRecord('fb_admin_existing_001', 'admin@example.test') });
  const h = createHarness(db);
  await h.start();
  try {
    const status = await h.req('GET', '/api/auth/status');
    assert.equal(status.status, 200);
    assert.equal(status.json.bootstrapRequired, false);

    const token = h.sso.register({ uid: 'fb_admin_existing_001', email: 'admin@example.test', email_verified: true });
    const dupBoot = await h.req('POST', '/api/auth/bootstrap', { bearer: token, body: { displayName: 'Dup' } });
    assert.equal(dupBoot.status, 409);
    assert.equal(dupBoot.json.error?.code, 'BOOTSTRAP_LOCKED');
    assert.equal(h.store.users.size, 1);
  } finally {
    if (prevUid === undefined) delete process.env.INITIAL_ADMIN_UID;
    else process.env.INITIAL_ADMIN_UID = prevUid;
    await h.stop();
  }
});

test('HARDEN-002: reconcileBootstrapSentinel is idempotent, transactional, non-destructive, and never fabricates auth.bootstrap', async () => {
  const db = new MockTransactionalFirestore();
  const admin = makeAdminRecord('fb_admin_real_001', 'admin.real@example.test');
  db.docs.set('users/fb_admin_real_001', { ...admin });
  db.docs.set('admins/fb_admin_real_001', {
    uid: admin.uid,
    email: admin.email,
    createdAt: admin.createdAt,
  });

  const sync = new Stage2FirestoreSync();
  const store = new MemoryStore();
  await sync.attachAndHydrate(store, db, { projectId: 'synthetic-project', databaseId: 'synthetic-db' });

  // First call: missing admin rejected
  const missing = await sync.reconcileBootstrapSentinel({
    existingAdminUid: 'fb_missing',
    operatorUid: admin.uid,
    operatorEmail: admin.email,
    correlationId: 'cor_harden_002a',
  });
  assert.equal(missing.status, 'rejected_invalid_admin');
  assert.equal(db.docs.has('system_bootstrap/CGK'), false);

  // Second call: eligible non-admin rejected
  db.docs.set('users/fb_viewer_001', { ...makeAdminRecord('fb_viewer_001', 'viewer@example.test'), role: 'management_viewer' });
  const nonAdmin = await sync.reconcileBootstrapSentinel({
    existingAdminUid: 'fb_viewer_001',
    operatorUid: admin.uid,
    operatorEmail: admin.email,
    correlationId: 'cor_harden_002b',
  });
  assert.equal(nonAdmin.status, 'rejected_invalid_admin');
  assert.equal(db.docs.has('system_bootstrap/CGK'), false);

  // Third call: valid active admin reconciles sentinel cleanly
  const reconciled = await sync.reconcileBootstrapSentinel({
    existingAdminUid: admin.uid,
    operatorUid: admin.uid,
    operatorEmail: admin.email,
    correlationId: 'cor_harden_002c',
  });
  assert.equal(reconciled.status, 'reconciled');
  assert.equal(reconciled.lock?.locked, true);
  assert.equal(reconciled.lock?.bootstrappedUid, admin.uid);
  assert.equal(reconciled.lock?.lockReason, 'reconciled_existing_admin');

  // Verify user record untouched and NO fabricated auth.bootstrap event created
  const savedUser = db.docs.get('users/fb_admin_real_001');
  assert.equal(savedUser?.role, 'system_administrator');
  assert.equal(savedUser?.updatedAt, admin.updatedAt);

  const auditEntries = [...db.docs.entries()].filter(([k]) => k.startsWith('audit_logs/')).map(([, v]) => v);
  assert.equal(auditEntries.length, 1);
  assert.equal(auditEntries[0].action, 'admin.action');
  assert.equal((auditEntries[0].metadata as Record<string, unknown>)?.historicalBootstrapFabricated, false);

  // Fourth call: idempotent (already_locked, no duplicate audit record)
  const repeat = await sync.reconcileBootstrapSentinel({
    existingAdminUid: admin.uid,
    operatorUid: admin.uid,
    operatorEmail: admin.email,
    correlationId: 'cor_harden_002d',
  });
  assert.equal(repeat.status, 'already_locked');
  const auditAfter = [...db.docs.keys()].filter((k) => k.startsWith('audit_logs/'));
  assert.equal(auditAfter.length, 1);
});

test('HARDEN-003: concurrent bootstrap attempts allow exactly one winner', async () => {
  const prevUid = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_race_admin';
  const db = new MockTransactionalFirestore();
  const h = createHarness(db);
  await h.start();
  try {
    const token = h.sso.register({ uid: 'fb_race_admin', email: 'race@example.test', email_verified: true });
    const [r1, r2, r3] = await Promise.all([
      h.req('POST', '/api/auth/bootstrap', { bearer: token, body: { displayName: 'Race 1' } }),
      h.req('POST', '/api/auth/bootstrap', { bearer: token, body: { displayName: 'Race 2' } }),
      h.req('POST', '/api/auth/bootstrap', { bearer: token, body: { displayName: 'Race 3' } }),
    ]);
    const codes = [r1.status, r2.status, r3.status].sort();
    assert.deepEqual(codes, [201, 409, 409]);
    assert.equal(db.docs.get('system_bootstrap/CGK')?.locked, true);
  } finally {
    if (prevUid === undefined) delete process.env.INITIAL_ADMIN_UID;
    else process.env.INITIAL_ADMIN_UID = prevUid;
    await h.stop();
  }
});

test('HARDEN-004 & HARDEN-005: reconcileBootstrapSentinel fails closed without runTransaction and rejects invalid airportCode', async () => {
  const dbNoTx = {
    collection: () => ({ doc: () => ({ get: async () => ({ exists: false, data: () => undefined }), set: async () => {}, delete: async () => {}, collection: () => { throw new Error('unused'); } }), get: async () => ({ size: 0, docs: [] }) }),
    batch: () => ({ set: () => {}, delete: () => {}, commit: async () => {} }),
  } as unknown as FirestoreLikeDb;

  const sync = new Stage2FirestoreSync();
  const store = new MemoryStore();
  await sync.attachAndHydrate(store, dbNoTx, { projectId: 'synthetic-project', databaseId: 'synthetic-db' });

  const badScope = await sync.reconcileBootstrapSentinel({
    airportCode: '../INVALID',
    existingAdminUid: 'fb_admin',
    operatorUid: 'fb_admin',
    operatorEmail: 'a@example.test',
    correlationId: 'cor_harden_005',
  });
  assert.equal(badScope.status, 'rejected_invalid_admin');
  assert.equal(badScope.reason, 'invalid_airport_code');

  await assert.rejects(
    () =>
      sync.reconcileBootstrapSentinel({
        airportCode: 'CGK',
        existingAdminUid: 'fb_admin',
        operatorUid: 'fb_admin',
        operatorEmail: 'a@example.test',
        correlationId: 'cor_harden_004',
      }),
    PersistenceWriteError
  );
});

test('HARDEN-006: unauthorized admin creation rejected on bootstrap and RBAC users.create', async () => {
  const prevUid = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_owner_only';
  const db = new MockTransactionalFirestore();
  const h = createHarness(db);
  await h.start();
  try {
    const stranger = h.sso.register({ uid: 'fb_stranger', email: 'stranger@example.test', email_verified: true });
    const bootDenied = await h.req('POST', '/api/auth/bootstrap', { bearer: stranger, body: {} });
    assert.equal(bootDenied.status, 403);
    assert.equal(bootDenied.json.error?.code, 'BOOTSTRAP_FORBIDDEN');

    // Add a low-privilege viewer directly and confirm they cannot create admin users
    db.docs.set('users/fb_viewer_low', { ...makeAdminRecord('fb_viewer_low', 'low@example.test'), role: 'management_viewer' });
    const viewerToken = h.sso.register({ uid: 'fb_viewer_low', email: 'low@example.test', email_verified: true });
    const login = await h.req('POST', '/api/auth/firebase-session', { bearer: viewerToken, body: {} });
    assert.equal(login.status, 200);

    const createAdmin = await h.req('POST', '/api/users', {
      body: {
        displayName: 'Rogue Admin',
        email: 'rogue@example.test',
        role: 'system_administrator',
        airportScope: ['CGK'],
      },
    });
    assert.equal(createAdmin.status, 403);
    assert.equal(createAdmin.json.error?.code, 'FORBIDDEN');
  } finally {
    if (prevUid === undefined) delete process.env.INITIAL_ADMIN_UID;
    else process.env.INITIAL_ADMIN_UID = prevUid;
    await h.stop();
  }
});

test('HARDEN-007 & HARDEN-008 & HARDEN-009: session expiration, revocation, logout, and invalid token rejection', async () => {
  const db = new MockTransactionalFirestore();
  const admin = makeAdminRecord('fb_sess_admin', 'sess@example.test');
  db.docs.set('users/fb_sess_admin', { ...admin });
  const h = createHarness(db);
  await h.start();
  try {
    // Invalid Firebase token rejected
    const badToken = await h.req('POST', '/api/auth/firebase-session', {
      bearer: 'invalid_token_value_1234567890',
      body: {},
    });
    assert.equal(badToken.status, 401);
    assert.equal(badToken.json.error?.code, 'INVALID_FIREBASE_TOKEN');

    // Missing token rejected
    const noToken = await h.req('POST', '/api/auth/firebase-session', { body: {} });
    assert.equal(noToken.status, 401);
    assert.equal(noToken.json.error?.code, 'FIREBASE_TOKEN_REQUIRED');

    // Valid login sets HttpOnly; Secure; SameSite=None; Partitioned cookie
    const validToken = h.sso.register({ uid: admin.uid, email: admin.email, email_verified: true });
    const login = await h.req('POST', '/api/auth/firebase-session', { bearer: validToken, body: {} });
    assert.equal(login.status, 200);
    const cookieHeader = login.setCookie.join('; ');
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /Secure/i);
    assert.match(cookieHeader, /SameSite=None/i);
    assert.match(cookieHeader, /Partitioned/i);

    const meOk = await h.req('GET', '/api/auth/me');
    assert.equal(meOk.status, 200);

    // Revocation invalidates session immediately
    const savedCookie = h.getCookie();
    revokeAllUserSessions(h.store, admin.uid);
    const meRevoked = await h.req('GET', '/api/auth/me', { cookieHeader: savedCookie });
    assert.equal(meRevoked.status, 401);
    assert.equal(meRevoked.json.error?.code, 'INVALID_TOKEN');

    // Expired session rejected
    const issued = issueSessionToken(h.store, admin.uid);
    for (const s of h.store.sessions.values()) {
      s.expiresAt = Date.now() - 10_000;
    }
    const meExpired = await h.req('GET', '/api/auth/me', { cookieHeader: `arff_session=${encodeURIComponent(issued.token)}` });
    assert.equal(meExpired.status, 401);
    assert.equal(meExpired.json.error?.code, 'INVALID_TOKEN');

    // Re-login then logout clears and invalidates cookie
    const login2 = await h.req('POST', '/api/auth/firebase-session', { bearer: validToken, body: {} });
    assert.equal(login2.status, 200);
    const activeCookie = h.getCookie();
    const logoutRes = await h.req('POST', '/api/auth/logout', {});
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await h.req('GET', '/api/auth/me', { cookieHeader: activeCookie });
    assert.equal(meAfterLogout.status, 401);
  } finally {
    await h.stop();
  }
});

test('HARDEN-010 & HARDEN-011: disabled account and cross-airport scope manipulation rejected', async () => {
  const db = new MockTransactionalFirestore();
  const suspended = { ...makeAdminRecord('fb_susp', 'susp@example.test'), accountStatus: 'suspended' as const };
  const otherAirport = { ...makeAdminRecord('fb_sub', 'sub@example.test'), airportScope: ['SUB'] };
  const cgkAdmin = makeAdminRecord('fb_cgk', 'cgk@example.test');
  db.docs.set('users/fb_susp', suspended);
  db.docs.set('users/fb_sub', otherAirport);
  db.docs.set('users/fb_cgk', { ...cgkAdmin });
  const h = createHarness(db);
  await h.start();
  try {
    const suspTok = h.sso.register({ uid: 'fb_susp', email: 'susp@example.test', email_verified: true });
    const suspLogin = await h.req('POST', '/api/auth/firebase-session', { bearer: suspTok, body: {} });
    assert.equal(suspLogin.status, 403);
    assert.equal(suspLogin.json.error?.code, 'ACCOUNT_SUSPENDED');

    const subTok = h.sso.register({ uid: 'fb_sub', email: 'sub@example.test', email_verified: true });
    const subLogin = await h.req('POST', '/api/auth/firebase-session', { bearer: subTok, body: {} });
    assert.equal(subLogin.status, 403);
    assert.equal(subLogin.json.error?.code, 'AIRPORT_SCOPE_DENIED');

    // Valid CGK admin attempting cross-airport header/query spoofing is blocked
    const cgkTok = h.sso.register({ uid: 'fb_cgk', email: 'cgk@example.test', email_verified: true });
    const okLogin = await h.req('POST', '/api/auth/firebase-session', { bearer: cgkTok, body: {} });
    assert.equal(okLogin.status, 200);

    const headerSpoof = await h.req('GET', '/api/auth/me', { headers: { 'x-airport-code': 'SUB' } });
    assert.equal(headerSpoof.status, 403);
    assert.equal(headerSpoof.json.error?.code, 'AIRPORT_SCOPE_DENIED');

    const querySpoof = await h.req('GET', '/api/auth/me?airportCode=DPS');
    assert.equal(querySpoof.status, 403);
    assert.equal(querySpoof.json.error?.code, 'AIRPORT_SCOPE_DENIED');
  } finally {
    await h.stop();
  }
});

test('HARDEN-012: authoritative hydration preserves users, RBAC 10x18, audit trail, and zero duplicates across restart', async () => {
  const db = new MockTransactionalFirestore();
  db.docs.set('users/fb_u1', { ...makeAdminRecord('fb_u1', 'u1@example.test') });
  db.docs.set('audit_logs/evt_1', {
    eventId: 'evt_1',
    actorUid: 'fb_u1',
    actorEmail: 'u1@example.test',
    actorRole: 'system_administrator',
    airportCode: 'CGK',
    action: 'auth.bootstrap',
    resourceType: 'user',
    resourceId: 'fb_u1',
    result: 'SUCCESS',
    timestamp: new Date().toISOString(),
    correlationId: 'cor_1',
  });

  const store1 = new MemoryStore();
  const sync1 = new Stage2FirestoreSync();
  await sync1.attachAndHydrate(store1, db, { projectId: 'synthetic-project', databaseId: 'synthetic-db' });
  // Simulate second restart hydration on fresh MemoryStore
  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db, { projectId: 'synthetic-project', databaseId: 'synthetic-db' });

  assert.equal(store2.users.size, 1);
  assert.equal(store2.auditEvents.length, 1);
  assert.equal(store2.hasAnyAdmin(), true);
  assert.equal(Object.keys(ROLE_DEFINITIONS).length, 10);
  assert.equal(ALL_PERMISSIONS.length, 18);
});

test('HARDEN-013: production fail-closed rejects in-memory fallback and invalid SESSION_SECRET', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevAllow = process.env.ALLOW_IN_MEMORY_ADAPTER;
  const prevSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.ALLOW_IN_MEMORY_ADAPTER = 'true';
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString('base64url');

  const store = new MemoryStore();
  const appBundle = createApp(store);
  const sync = appBundle.firestoreSync;
  const server = appBundle.app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  try {
    assert.equal(sync.isStrictPersistenceMode(), true);
    assert.equal(sync.resolvePersistenceState(), 'PERSISTENCE_UNAVAILABLE');

    const res = await fetch(`${baseUrl}/api/auth/firebase-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 503);
    const json = await res.json();
    assert.equal(json.error?.code, 'PERSISTENCE_UNAVAILABLE');

    // Invalid secret in production also fails closed with 503
    process.env.SESSION_SECRET = 'short';
    const secRes = await fetch(`${baseUrl}/api/auth/firebase-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: JSON.stringify({}),
    });
    assert.equal(secRes.status, 503);
    const secJson = await secRes.json();
    assert.equal(secJson.error?.code, 'SESSION_SECRET_NOT_CONFIGURED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevAllow === undefined) delete process.env.ALLOW_IN_MEMORY_ADAPTER;
    else process.env.ALLOW_IN_MEMORY_ADAPTER = prevAllow;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
  }
});

test('HARDEN-014: auth error messages are formal Bahasa Indonesia, anti-enumeration, and leak zero internals', () => {
  // Anti-enumeration check
  const notAllowlisted = mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'NOT_ALLOWLISTED', status: 403 });
  const bootForbidden = mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'BOOTSTRAP_FORBIDDEN', status: 403 });
  const inactive = mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'ACCOUNT_INACTIVE', status: 403 });
  assert.equal(notAllowlisted, AUTH_ERROR_MESSAGES.NO_ACCESS);
  assert.equal(bootForbidden, notAllowlisted);
  assert.equal(inactive, notAllowlisted);

  // Distinct categories
  assert.equal(
    mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'AIRPORT_SCOPE_DENIED', status: 403 }),
    AUTH_ERROR_MESSAGES.NO_PERMISSION
  );
  assert.equal(
    mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'INVALID_TOKEN', status: 401 }),
    AUTH_ERROR_MESSAGES.SESSION_EXPIRED
  );
  assert.equal(
    mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'PERSISTENCE_UNAVAILABLE', status: 503 }),
    AUTH_ERROR_MESSAGES.SERVICE_UNAVAILABLE
  );
  assert.equal(
    mapAuthErrorToUserMessage({ code: 'auth/network-request-failed' }),
    AUTH_ERROR_MESSAGES.NETWORK_ERROR
  );
  assert.equal(
    mapAuthErrorToUserMessage({ name: 'ApiClientError', code: 'CSRF_REJECTED', status: 403 }),
    AUTH_ERROR_MESSAGES.AUTH_FAILED
  );

  // Never leaks internal strings, paths, SA emails, secret names, or stack traces
  const leaky = new Error(
    'PERMISSION_DENIED on projects/gen-lang-client-0975147263/databases/ai-studio-arffgomscgk-d8e1bcde-3ed2-4f7e-bfe1-ce8d8f2691c3 as ais-sandbox@ais-asia-northeast1-cbcb7ed92a.iam.gserviceaccount.com SESSION_SECRET INITIAL_ADMIN_UID at server.ts:12'
  );
  const sanitized = mapAuthErrorToUserMessage(leaky);
  assert.equal(sanitized, AUTH_ERROR_MESSAGES.SERVICE_UNAVAILABLE);
  assert.doesNotMatch(
    sanitized,
    /gen-lang-client|ai-studio|ais-sandbox|SESSION_SECRET|INITIAL_ADMIN_UID|PERMISSION_DENIED|server\.ts|stack/i
  );
});
