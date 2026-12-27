import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import {
  type FirestoreLikeBatch,
  type FirestoreLikeCollectionRef,
  type FirestoreLikeDb,
  type FirestoreLikeDocRef,
  type FirestoreLikeDocSnap,
  type FirestoreLikeQuerySnap,
  type FirestoreLikeTransaction,
} from '../server/store/stage2FirestoreSync.ts';
import {
  issueSessionToken,
  resolveSigningSecret,
  validateSessionSecret,
} from '../server/security/tokens.ts';
import { AppError } from '../server/security/sanitize.ts';

interface HttpResult {
  status: number;
  headers: Headers;
  json: Record<string, any>;
  text: string;
}

function extractSessionCookie(headers: Headers): string {
  const sc = headers.get('set-cookie') ?? '';
  const m = sc.match(/arff_session=([^;]+)/);
  return m ? m[1] : '';
}

function makeFakeVerifier(tokenMap: Record<string, Partial<DecodedIdToken> | 'EXPIRED' | 'INVALID'>) {
  return async (idToken: string): Promise<DecodedIdToken> => {
    const entry = tokenMap[idToken];
    if (!entry || entry === 'INVALID') {
      throw new AppError(401, 'INVALID_FIREBASE_TOKEN', 'Token Google Firebase tidak valid.');
    }
    if (entry === 'EXPIRED') {
      throw new AppError(401, 'FIREBASE_TOKEN_EXPIRED', 'Token Google Firebase telah kedaluwarsa.');
    }
    return {
      aud: 'test-project',
      auth_time: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      firebase: { identities: {}, sign_in_provider: 'google.com' },
      iat: Math.floor(Date.now() / 1000),
      iss: 'https://securetoken.google.com/test-project',
      sub: entry.uid ?? 'fb-uid-default',
      uid: entry.uid ?? 'fb-uid-default',
      email: entry.email,
      email_verified: entry.email_verified ?? true,
      name: entry.name ?? 'Pengguna Uji',
    } as DecodedIdToken;
  };
}

/**
 * Isolated transactional Firestore test double supporting runTransaction,
 * fault injection by collection/global, and clean recovery verification.
 */
class TransactionalFakeFirestoreDb implements FirestoreLikeDb {
  private readonly docs = new Map<string, Record<string, unknown>>();
  public failNextWrite = false;
  public failCollectionWrite: string | null = null;
  public failNextTransaction = false;
  public onBatchCommit?: (
    ops: Array<{ type: 'set' | 'delete'; path: string; data?: Record<string, unknown> }>
  ) => Promise<void> | void;
  public onTransaction?: () => Promise<void> | void;
  private txChain: Promise<unknown> = Promise.resolve();
  public writeCount = 0;
  public txCount = 0;

  private listDirectChildren(colPath: string): { id: string; data: Record<string, unknown>; path: string }[] {
    const prefix = `${colPath}/`;
    const out: { id: string; data: Record<string, unknown>; path: string }[] = [];
    for (const [key, data] of this.docs.entries()) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      if (rest.includes('/')) continue;
      out.push({ id: rest, data, path: key });
    }
    return out;
  }

  public collection(name: string): FirestoreLikeCollectionRef {
    return this.makeCollection(name);
  }

  public hasDoc(path: string): boolean {
    return this.docs.has(path);
  }

  public getDoc(path: string): Record<string, unknown> | undefined {
    const v = this.docs.get(path);
    return v ? (JSON.parse(JSON.stringify(v)) as Record<string, unknown>) : undefined;
  }

  public countCollection(colPath: string): number {
    return this.listDirectChildren(colPath).length;
  }

  public async runTransaction<T>(fn: (tx: FirestoreLikeTransaction) => Promise<T>): Promise<T> {
    // Serialize transactions like real Firestore optimistic locking on hot documents
    const run = async (): Promise<T> => {
      this.txCount += 1;
      if (this.onTransaction) {
        await this.onTransaction();
      }
      if (this.failNextTransaction) {
        this.failNextTransaction = false;
        throw new Error('Simulated Firestore transaction failure (503)');
      }
      const stagedWrites: { path: string; data: Record<string, unknown> }[] = [];
      const tx: FirestoreLikeTransaction = {
        get: async (ref) => ref.get(),
        set: (ref, data) => {
          const path = (ref as unknown as { __path: string }).__path;
          stagedWrites.push({ path, data: JSON.parse(JSON.stringify(data)) as Record<string, unknown> });
        },
      };
      const result = await fn(tx);
      for (const item of stagedWrites) {
        this.writeCount += 1;
        this.docs.set(item.path, item.data);
      }
      return result;
    };
    const next = this.txChain.then(run, run);
    this.txChain = next.catch(() => undefined);
    return next;
  }

  public batch(): FirestoreLikeBatch {
    const ops: Array<{ type: 'set' | 'delete'; path: string; data?: Record<string, unknown> }> = [];
    return {
      set: (ref, data) => {
        const path = (ref as unknown as { __path: string }).__path;
        ops.push({ type: 'set', path, data: JSON.parse(JSON.stringify(data)) as Record<string, unknown> });
      },
      delete: (ref) => {
        const path = (ref as unknown as { __path: string }).__path;
        ops.push({ type: 'delete', path });
      },
      commit: async () => {
        if (this.onBatchCommit) {
          await this.onBatchCommit(ops);
        }
        // Atomic pre-check: if any staged op triggers fault injection, commit NONE of them
        for (const op of ops) {
          this.maybeFailWrite(op.path);
        }
        for (const op of ops) {
          if (op.type === 'set' && op.data) {
            this.writeCount += 1;
            this.docs.set(op.path, op.data);
          } else {
            this.docs.delete(op.path);
          }
        }
      },
    };
  }

  private maybeFailWrite(docPath: string): void {
    const topCol = docPath.split('/')[0];
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error(`Simulated Firestore write failure on ${docPath}`);
    }
    if (this.failCollectionWrite && this.failCollectionWrite === topCol) {
      this.failCollectionWrite = null;
      throw new Error(`Simulated Firestore write failure on collection ${topCol}`);
    }
  }

  private makeDoc(docPath: string): FirestoreLikeDocRef {
    const id = docPath.split('/').pop() ?? '';
    const ref: FirestoreLikeDocRef & { __path: string } = {
      __path: docPath,
      set: async (data) => {
        this.maybeFailWrite(docPath);
        this.writeCount += 1;
        this.docs.set(docPath, JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
      },
      get: async (): Promise<FirestoreLikeDocSnap> => {
        const val = this.docs.get(docPath);
        return {
          id,
          exists: Boolean(val),
          data: () => (val ? JSON.parse(JSON.stringify(val)) : undefined),
          ref,
        };
      },
      delete: async () => {
        this.maybeFailWrite(docPath);
        this.docs.delete(docPath);
      },
      collection: (subName: string) => this.makeCollection(`${docPath}/${subName}`),
    };
    return ref;
  }

  private makeCollection(colPath: string): FirestoreLikeCollectionRef {
    return {
      doc: (id: string) => this.makeDoc(`${colPath}/${id}`),
      get: async (): Promise<FirestoreLikeQuerySnap> => {
        const items = this.listDirectChildren(colPath);
        return {
          size: items.length,
          docs: items.map((item) => ({
            id: item.id,
            exists: true,
            data: () => JSON.parse(JSON.stringify(item.data)),
            ref: this.makeDoc(item.path),
          })),
        };
      },
    };
  }
}

type TestRequestFn = (
  path: string,
  opts?: {
    method?: string;
    cookie?: string;
    body?: Record<string, unknown>;
    headers?: Record<string, string>;
  }
) => Promise<HttpResult>;

async function withServer(
  options: {
    store?: MemoryStore;
    verifyIdToken?: ReturnType<typeof makeFakeVerifier>;
    firestoreDb?: TransactionalFakeFirestoreDb;
  },
  fn: (baseUrl: string, container: AppContainer, req: TestRequestFn) => Promise<void>
): Promise<void> {
  const store = options.store ?? new MemoryStore();
  const container = createApp(store, { verifyIdToken: options.verifyIdToken });
  if (options.firestoreDb) {
    await container.firestoreSync.attachAndHydrate(store, options.firestoreDb, {
      projectId: 'test-wave-a-project',
      databaseId: 'test-wave-a-isolated-db',
    });
  }
  const server = http.createServer(container.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(
    path: string,
    opts: {
      method?: string;
      cookie?: string;
      body?: Record<string, unknown>;
      headers?: Record<string, string>;
    } = {}
  ): Promise<HttpResult> {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.cookie) {
      headers.Cookie = `arff_session=${opts.cookie}`;
      if (!('X-Requested-With' in headers) && !('Origin' in headers)) {
        headers['X-Requested-With'] = 'ARFF-GOMS-Web';
      }
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: payload,
    });
    const text = await res.text();
    let json: Record<string, any> = {};
    try {
      json = JSON.parse(text) as Record<string, any>;
    } catch {
      json = {};
    }
    return { status: res.status, headers: res.headers, json, text };
  }

  try {
    await fn(baseUrl, container, request);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

async function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const previous: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    previous[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  try {
    await fn();
  } finally {
    for (const key of Object.keys(patch)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

async function seedAdmin(store: MemoryStore, email = 'admin@cgk.arff.id') {
  const now = new Date().toISOString();
  const uid = `usr_${crypto.randomUUID()}`;
  store.users.set(uid, {
    uid,
    displayName: 'System Administrator CGK',
    email,
    department: 'ARFF Division',
    position: 'System Administrator',
    role: 'system_administrator',
    airportScope: ['CGK'],
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    passwordHash: '',
    createdAt: now,
    updatedAt: now,
    createdBy: 'seed',
    updatedBy: 'seed',
    lastLoginAt: null,
  });
  store.emailIndex.set(email, uid);
  return { uid, email, cookie: issueSessionToken(store, uid).token };
}

test('G2-REV-02 & IND-03: SESSION_SECRET enforces 256-bit entropy and fail-fast in production', () => {
  // Reject missing, empty, whitespace, short, 128-bit hex, placeholder, and low-entropy strings
  assert.equal(validateSessionSecret(undefined).valid, false);
  assert.equal(validateSessionSecret('').valid, false);
  assert.equal(validateSessionSecret('   ').valid, false);
  assert.equal(validateSessionSecret('short16charvalue').valid, false);
  assert.equal(validateSessionSecret('0123456789abcdef0123456789abcdef').valid, false); // 32 hex = 128-bit only!
  assert.equal(validateSessionSecret('changeme-' + crypto.randomBytes(24).toString('base64url')).valid, false);
  assert.equal(validateSessionSecret('a'.repeat(64)).valid, false);
  assert.equal(validateSessionSecret('abcd'.repeat(16)).valid, false);
  // WA-REV-03: Reject periodic & sequential predictable strings; never echo raw secret in reason
  const periodicHex = '0123456789abcdef'.repeat(4);
  const seqAlpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopq';
  const periodicRes = validateSessionSecret(periodicHex);
  const seqRes = validateSessionSecret(seqAlpha);
  assert.equal(periodicRes.valid, false);
  assert.equal(seqRes.valid, false);
  assert.equal((periodicRes.reason ?? '').includes(periodicHex), false);
  assert.equal((seqRes.reason ?? '').includes(seqAlpha), false);
  // Note: SHA-256 of a weak dictionary word cannot be mathematically distinguished from random hex;
  // production secrets MUST be generated with 32 CSPRNG bytes.

  // Accept true 256-bit hex (64 chars) and base64url (43 chars)
  const validHex = crypto.randomBytes(32).toString('hex');
  const validBase64Url = crypto.randomBytes(32).toString('base64url');
  assert.equal(validHex.length, 64);
  assert.equal(validBase64Url.length, 43);

  const hexRes = validateSessionSecret(validHex);
  assert.equal(hexRes.valid, true);
  assert.equal(hexRes.format, 'hex');
  assert.equal(hexRes.estimatedBits, 256);

  const b64Res = validateSessionSecret(validBase64Url);
  assert.equal(b64Res.valid, true);
  assert.equal(b64Res.format, 'base64url');
  assert.ok((b64Res.estimatedBits ?? 0) >= 256);

  // Fail-fast throws in production for weak/missing secret, never echoing raw value
  assert.throws(() => resolveSigningSecret('', 'production'), /FATAL \[G2-REV-02\/IND-03\]/);
  assert.throws(
    () => resolveSigningSecret('0123456789abcdef0123456789abcdef', 'production'),
    /pola berulang periodik|256-bit|heksadesimal/
  );
  assert.throws(
    () => resolveSigningSecret(crypto.randomBytes(16).toString('hex'), 'production'),
    /64 karakter|heksadesimal/
  );
  assert.equal(resolveSigningSecret(validBase64Url, 'production'), validBase64Url);
  assert.equal(resolveSigningSecret(validHex, 'production'), validHex);
});

test('G2-REV-03 & IND-02: concurrent bootstrap race yields exactly 1 winner and never auto-reprovisions across restart', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const token1 = 'owner-token-1-valid-firebase-id-token';
  const token2 = 'owner-token-2-valid-firebase-id-token';
  const verifier = makeFakeVerifier({
    [token1]: { uid: 'fb-owner-1', email: 'initial-owner@cgk.test', email_verified: true, name: 'Owner CGK' },
    [token2]: { uid: 'fb-owner-2', email: 'initial-owner@cgk.test', email_verified: true, name: 'Owner CGK' },
  });

  await withEnv({ INITIAL_ADMIN_UID: 'fb-owner-1' }, async () => {
    await withServer({ firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, container, req) => {
      const originHeaders = { Origin: baseUrl };
      const [r1, r2, r3] = await Promise.all([
        req('/api/auth/bootstrap', { method: 'POST', headers: originHeaders, body: { idToken: token1 } }),
        req('/api/auth/bootstrap', { method: 'POST', headers: originHeaders, body: { idToken: token1 } }),
        req('/api/auth/bootstrap', { method: 'POST', headers: originHeaders, body: { idToken: token1 } }),
      ]);

      const statuses = [r1.status, r2.status, r3.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409, 409]);
      assert.equal(db.hasDoc('system_bootstrap/CGK'), true);
      assert.equal(db.getDoc('system_bootstrap/CGK')?.locked, true);
      assert.equal(db.txCount, 1);
      assert.equal(container.store.bootstrapLock?.locked, true);
    });

    // Simulate server restart hydrating from Firestore, then simulate owner user deleted from store
    const restartedStore = new MemoryStore();
    await withServer({ store: restartedStore, firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, container, req) => {
      assert.equal(container.store.bootstrapLock?.locked, true);
      assert.equal(container.services.auth.isBootstrapRequired(), false);

      // Confirm Path 2 auto-reprovisioning is completely removed (deny-by-default)
      const res = await req('/api/auth/firebase-session', {
        method: 'POST',
        headers: { Origin: baseUrl },
        body: { idToken: token2 },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.error?.code, 'NOT_ALLOWLISTED');
      assert.equal(container.store.users.has('fb-owner-2'), false);
      assert.equal(extractSessionCookie(res.headers), '');
    });
  });
});

test('G2-REV-04: legacy /api/auth/login is permanently removed (404) and /api/auth/firebase-session enforces secret & CSRF in production', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);
  const prodSecret = crypto.randomBytes(32).toString('base64url');
  const adminToken = 'valid-prod-firebase-id-token-g2rev04';
  const verifier = makeFakeVerifier({
    [adminToken]: { uid: admin.uid, email: admin.email, email_verified: true, name: 'Admin' },
  });

  await withServer({ store, firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, _container, req) => {
    await withEnv({ NODE_ENV: 'production', SESSION_SECRET: undefined, BREAK_GLASS_ENABLED: 'true' }, async () => {
      const noSecret = await req('/api/auth/firebase-session', {
        method: 'POST',
        headers: { Origin: baseUrl },
        body: { idToken: adminToken },
      });
      assert.equal(noSecret.status, 503);
      assert.equal(noSecret.json.error?.code, 'SESSION_SECRET_NOT_CONFIGURED');
      assert.equal(extractSessionCookie(noSecret.headers), '');
    });

    await withEnv({ NODE_ENV: 'production', SESSION_SECRET: prodSecret, BREAK_GLASS_ENABLED: 'true' }, async () => {
      // Legacy password login route stays permanently removed even if BREAK_GLASS_ENABLED=true
      const legacyGone = await req('/api/auth/login', {
        method: 'POST',
        headers: { Origin: baseUrl },
        body: { email: admin.email, password: 'not-supported-in-sso-mode' },
      });
      assert.equal(legacyGone.status, 404);
      assert.equal(extractSessionCookie(legacyGone.headers), '');

      // Cross-origin CSRF attempt rejected on SSO session exchange
      const csrfDenied = await req('/api/auth/firebase-session', {
        method: 'POST',
        headers: { Origin: 'https://evil.example.com' },
        body: { idToken: adminToken },
      });
      assert.equal(csrfDenied.status, 403);
      assert.equal(csrfDenied.json.error?.code, 'CSRF_REJECTED');

      // Same-origin SSO session exchange succeeds
      const allowed = await req('/api/auth/firebase-session', {
        method: 'POST',
        headers: { Origin: baseUrl },
        body: { idToken: adminToken },
      });
      assert.equal(allowed.status, 200);
      assert.ok(extractSessionCookie(allowed.headers).length > 10);
    });
  });
});

test('G1-REV-02: strict production mode refuses silent in-memory fallback with 503 PERSISTENCE_UNAVAILABLE', async () => {
  const prodSecret = crypto.randomBytes(32).toString('base64url');
  await withEnv(
    { NODE_ENV: 'production', SESSION_SECRET: prodSecret, ALLOW_IN_MEMORY_ADAPTER: undefined },
    async () => {
      // No Firestore attached
      await withServer({}, async (baseUrl, _container, req) => {
        const health = await req('/api/system/health');
        assert.equal(health.status, 200);
        assert.equal(health.json.serviceAvailable, false);
        assert.equal(health.json.sessionSecretConfigured, true);
        assert.equal(health.json.persistenceStatus, 'unavailable');

        const regRes = await req('/api/regulatory');
        assert.equal(regRes.status, 503);
        assert.equal(regRes.json.error?.code, 'PERSISTENCE_UNAVAILABLE');

        const authRes = await req('/api/auth/firebase-session', {
          method: 'POST',
          headers: { Origin: baseUrl },
          body: { idToken: 'x'.repeat(30) },
        });
        assert.equal(authRes.status, 503);
        assert.equal(authRes.json.error?.code, 'PERSISTENCE_UNAVAILABLE');
      });
    }
  );
});

test('G1-REV-02 & ATOM: Firestore write failure rolls back MemoryStore (zero split-brain), preserves prior session, and recovers cleanly', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);
  const validToken = 'valid-admin-firebase-id-token-0001';
  const invalidToken = 'invalid-switch-firebase-id-token-02';
  const verifier = makeFakeVerifier({
    [validToken]: { uid: admin.uid, email: admin.email, email_verified: true, name: 'Admin' },
    [invalidToken]: 'INVALID',
  });

  await withServer({ store, firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, container, req) => {
    // 1. Failed Stage 2 write returns 503 and leaves MemoryStore rolled back (zero split-brain)
    const auditBefore = container.store.auditEvents.length;
    db.failNextWrite = true;
    const failedCreate = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-TEST-ROLLBACK-01',
        documentTitle: 'Regulasi Uji Rollback Atomic',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'Uji Gelombang A',
        contentText: 'Pasal 1 Ketentuan umum uji rollback zero split-brain.',
      },
    });
    assert.equal(failedCreate.status, 503);
    assert.equal(failedCreate.json.error?.code, 'PERSISTENCE_WRITE_FAILED');
    assert.equal(container.store.regulatoryDocuments.size, 0);
    assert.equal(container.store.auditEvents.length, auditBefore);
    assert.equal(db.countCollection('regulatory_documents'), 0);

    // Subsequent GET confirms old clean state
    const listAfterFail = await req('/api/regulatory', { cookie: admin.cookie });
    assert.equal(listAfterFail.status, 200);
    assert.equal(listAfterFail.json.total, 0);

    // 2. Recovery: next valid write succeeds and persists cleanly
    const recoveredCreate = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-TEST-RECOVER-01',
        documentTitle: 'Regulasi Uji Pemulihan',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'Uji Gelombang A',
        contentText: 'Pasal 1 Ketentuan umum uji pemulihan setelah 503.',
      },
    });
    assert.equal(recoveredCreate.status, 201);
    assert.equal(container.store.regulatoryDocuments.size, 1);
    assert.equal(db.countCollection('regulatory_documents'), 1);

    // 3. Invalid new token during account switch must NOT revoke prior valid cookie
    const badSwitch = await req('/api/auth/firebase-session', {
      method: 'POST',
      cookie: admin.cookie,
      headers: { Origin: baseUrl },
      body: { idToken: invalidToken },
    });
    assert.equal(badSwitch.status, 401);
    const stillValid = await req('/api/auth/me', { cookie: admin.cookie });
    assert.equal(stillValid.status, 200);
    assert.equal(stillValid.json.user.email, admin.email);

    // 4. Failed server_sessions write returns 503, sets NO cookie, and preserves prior session
    db.failCollectionWrite = 'server_sessions';
    const failSession = await req('/api/auth/firebase-session', {
      method: 'POST',
      cookie: admin.cookie,
      headers: { Origin: baseUrl },
      body: { idToken: validToken },
    });
    assert.equal(failSession.status, 503);
    assert.equal(failSession.json.error?.code, 'PERSISTENCE_WRITE_FAILED');
    assert.equal(extractSessionCookie(failSession.headers), '');
    const stillValidAfter503 = await req('/api/auth/me', { cookie: admin.cookie });
    assert.equal(stillValidAfter503.status, 200);
  });
});

test('IND-04: allowQuarantineBypassForVerifiedText is unconditionally disabled in production mode', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);

  await withServer({ store, firestoreDb: db }, async (_baseUrl, container, req) => {
    const reg = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-TEST-MAL-05',
        documentTitle: 'Regulasi Uji Blokir Bypass Karantina',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'Uji Gelombang A',
        contentText: 'Pasal 1 Dokumen yang harus tetap dikarantina di mode produksi tanpa scanner malware.',
      },
    });
    assert.equal(reg.status, 201);
    const docId = reg.json.document.documentId;

    await withEnv({ NODE_ENV: 'production' }, async () => {
      const proc = await req(`/api/knowledge/process/regulatory/${docId}`, {
        method: 'POST',
        cookie: admin.cookie,
        body: { allowQuarantineBypassForVerifiedText: true },
      });
      assert.equal(proc.status, 201);
      assert.equal(proc.json.job.status, 'QUARANTINED');
      assert.equal(proc.json.job.malwareScanStatus, 'PENDING_INTEGRATION');
      assert.equal(container.store.knowledgeChunks.size, 0);
      assert.ok(
        container.store.auditEvents.some(
          (ev) => ev.metadata && ev.metadata.securityNote === 'QUARANTINE_BYPASS_IGNORED'
        )
      );
    });
  });
});

test('WA-REV-02: ALLOW_IN_MEMORY_ADAPTER=true is unconditionally ignored in production', async () => {
  const prodSecret = crypto.randomBytes(32).toString('base64url');
  await withEnv(
    { NODE_ENV: 'production', SESSION_SECRET: prodSecret, ALLOW_IN_MEMORY_ADAPTER: 'true' },
    async () => {
      await withServer({}, async (_baseUrl, container, req) => {
        assert.equal(container.firestoreSync.isStrictPersistenceMode(), true);
        const health = await req('/api/system/health');
        assert.equal(health.status, 200);
        assert.equal(health.json.serviceAvailable, false);
        assert.equal(health.json.persistenceStatus, 'unavailable');

        const regRes = await req('/api/regulatory');
        assert.equal(regRes.status, 503);
        assert.equal(regRes.json.error?.code, 'PERSISTENCE_UNAVAILABLE');
      });
    }
  );
});

test('WA-REV-01 CONC-01: overlapping regulatory POST A (slow fail 503) never wipes committed B (201) or audit B', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);

  let releaseA!: () => void;
  const aStalled = new Promise<void>((resolve) => {
    releaseA = resolve;
  });
  let aEntered = false;
  let resolveAEntered!: () => void;
  const aEnteredPromise = new Promise<void>((resolve) => {
    resolveAEntered = resolve;
  });

  db.onBatchCommit = async (ops) => {
    const isA = ops.some((op) => op.data?.documentNumber === 'KP-CONC-A-FAIL');
    if (isA) {
      aEntered = true;
      resolveAEntered();
      await aStalled;
      throw new Error('Simulated slow Firestore commit failure for Request A');
    }
  };

  await withServer({ store, firestoreDb: db }, async (_baseUrl, container, req) => {
    const reqAPromise = req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-CONC-A-FAIL',
        documentTitle: 'Dokumen A Lambat Gagal',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'CONC-01',
        contentText: 'Pasal 1 Request A akan gagal setelah Request B commit.',
      },
    });

    await aEnteredPromise;
    assert.equal(aEntered, true);

    const resB = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-CONC-B-OK',
        documentTitle: 'Dokumen B Berhasil Commit',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'CONC-01',
        contentText: 'Pasal 1 Request B harus tetap ada di MemoryStore dan Firestore.',
      },
    });
    assert.equal(resB.status, 201);
    const docBId = resB.json.document.documentId;

    // Release slow Request A so it fails and triggers rollback
    releaseA();
    const resA = await reqAPromise;
    assert.equal(resA.status, 503);
    assert.equal(resA.json.error?.code, 'PERSISTENCE_WRITE_FAILED');

    // Assert zero split-brain: B exists in BOTH MemoryStore and Firestore; A exists in NEITHER
    assert.equal(container.store.regulatoryDocuments.size, 1);
    assert.equal(container.store.regulatoryDocuments.has(docBId), true);
    assert.equal(db.countCollection('regulatory_documents'), 1);
    assert.equal(db.hasDoc(`regulatory_documents/${docBId}`), true);

    // Audit trail parity: audit for B exists in BOTH; audit for A exists in NEITHER
    const memAuditB = container.store.auditEvents.filter(
      (e) => e.resourceId === docBId && e.action === 'regulatory.register'
    );
    const memAuditA = container.store.auditEvents.filter(
      (e) => e.resourceId !== docBId && e.action === 'regulatory.register'
    );
    assert.equal(memAuditB.length, 1);
    assert.equal(memAuditA.length, 0);
    assert.equal(db.countCollection('audit_logs'), 1);
  });
});

test('WA-REV-01 CONC-02: overlapping SOP POST A (fail 503) never wipes regulatory POST B (201)', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);

  let releaseA!: () => void;
  const aStalled = new Promise<void>((resolve) => {
    releaseA = resolve;
  });
  let resolveAEntered!: () => void;
  const aEnteredPromise = new Promise<void>((resolve) => {
    resolveAEntered = resolve;
  });

  db.onBatchCommit = async (ops) => {
    if (ops.some((op) => op.data?.sopNumber === 'SOP-CONC-A-FAIL')) {
      resolveAEntered();
      await aStalled;
      throw new Error('Simulated SOP write failure');
    }
  };

  await withServer({ store, firestoreDb: db }, async (_baseUrl, container, req) => {
    const reqAPromise = req('/api/sop', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        sopNumber: 'SOP-CONC-A-FAIL',
        sopTitle: 'SOP Uji Gagal Konkuren',
        department: 'ARFF Division',
        processOwner: 'Station Chief',
        version: '1.0',
        revisionDate: '2026-01-10',
        effectiveDate: '2026-02-01',
        reviewDate: '2027-02-01',
        approvalAuthority: 'VP ARFF',
        contentText: 'Langkah 1 Prosedur uji rollback lintas koleksi SOP dan regulasi.',
      },
    });
    await aEnteredPromise;

    const resB = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-CONC-02-B',
        documentTitle: 'Regulasi B Tetap Utuh',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'CONC-02',
        contentText: 'Pasal 1 Regulasi B tidak boleh terhapus saat SOP A rollback.',
      },
    });
    assert.equal(resB.status, 201);

    releaseA();
    const resA = await reqAPromise;
    assert.equal(resA.status, 503);

    assert.equal(container.store.sopDocuments.size, 0);
    assert.equal(db.countCollection('sop_documents'), 0);
    assert.equal(container.store.regulatoryDocuments.size, 1);
    assert.equal(db.countCollection('regulatory_documents'), 1);
    assert.equal(db.countCollection('audit_logs'), 1);
    assert.equal(container.store.auditEvents.length, 1);
  });
});

test('WA-REV-01 CONC-03: overlapping firebase-session A (fail 503) preserves concurrent session B (200)', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const adminA = await seedAdmin(store, 'admin-a@cgk.arff.id');
  const adminB = await seedAdmin(store, 'admin-b@cgk.arff.id');
  const tokA = 'firebase-id-token-user-a-conc03';
  const tokB = 'firebase-id-token-user-b-conc03';
  const verifier = makeFakeVerifier({
    [tokA]: { uid: adminA.uid, email: adminA.email, email_verified: true, name: 'Admin A' },
    [tokB]: { uid: adminB.uid, email: adminB.email, email_verified: true, name: 'Admin B' },
  });

  let releaseA!: () => void;
  const aStalled = new Promise<void>((resolve) => {
    releaseA = resolve;
  });
  let resolveAEntered!: () => void;
  const aEnteredPromise = new Promise<void>((resolve) => {
    resolveAEntered = resolve;
  });

  db.onBatchCommit = async (ops) => {
    if (ops.some((op) => op.data?.uid === adminA.uid)) {
      resolveAEntered();
      await aStalled;
      throw new Error('Simulated server_sessions commit failure for A');
    }
  };

  await withServer({ store, firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, _container, req) => {
    const reqAPromise = req('/api/auth/firebase-session', {
      method: 'POST',
      headers: { Origin: baseUrl },
      body: { idToken: tokA },
    });
    await aEnteredPromise;

    const resB = await req('/api/auth/firebase-session', {
      method: 'POST',
      headers: { Origin: baseUrl },
      body: { idToken: tokB },
    });
    assert.equal(resB.status, 200);
    const cookieB = extractSessionCookie(resB.headers);
    assert.ok(cookieB.length > 10);

    releaseA();
    const resA = await reqAPromise;
    assert.equal(resA.status, 503);
    assert.equal(resA.json.error?.code, 'PERSISTENCE_WRITE_FAILED');
    assert.equal(extractSessionCookie(resA.headers), '');

    // Session B must still be fully valid
    const meB = await req('/api/auth/me', { cookie: cookieB });
    assert.equal(meB.status, 200);
    assert.equal(meB.json.user.email, adminB.email);
  });
});

test('WA-REV-01 CONC-04: overlapping bootstrap A (tx fail 503) leaves regulatory B (201) intact and bootstrapLock null', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const op = await seedAdmin(store, 'ops-b@cgk.arff.id');
  const ownerTok = 'owner-token-conc04-tx-fail-0001';
  const verifier = makeFakeVerifier({
    [ownerTok]: { uid: 'owner-conc04', email: 'initial-owner@cgk.test', email_verified: true, name: 'Owner' },
  });

  // Remove admin role from ops user check? bootstrap requires !hasAnyAdmin(), so create a clean store
  const cleanStore = new MemoryStore();
  const now = new Date().toISOString();
  cleanStore.users.set('usr_staff_b', {
    uid: 'usr_staff_b',
    displayName: 'Staff B',
    email: op.email,
    department: 'ARFF Division',
    position: 'Planning Officer',
    role: 'planning_budget_officer',
    airportScope: ['CGK'],
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    passwordHash: '',
    createdAt: now,
    updatedAt: now,
    createdBy: 'seed',
    updatedBy: 'seed',
    lastLoginAt: null,
  });
  cleanStore.emailIndex.set(op.email, 'usr_staff_b');
  const staffBCookie = issueSessionToken(cleanStore, 'usr_staff_b').token;

  let releaseTx!: () => void;
  const txStalled = new Promise<void>((resolve) => {
    releaseTx = resolve;
  });
  let resolveTxEntered!: () => void;
  const txEnteredPromise = new Promise<void>((resolve) => {
    resolveTxEntered = resolve;
  });

  db.onTransaction = async () => {
    resolveTxEntered();
    await txStalled;
    throw new Error('Simulated bootstrap transaction failure (503)');
  };

  await withEnv({ INITIAL_ADMIN_UID: 'owner-conc04' }, async () => {
    await withServer({ store: cleanStore, firestoreDb: db, verifyIdToken: verifier }, async (baseUrl, container, req) => {
      const reqAPromise = req('/api/auth/bootstrap', {
        method: 'POST',
        headers: { Origin: baseUrl },
        body: { idToken: ownerTok },
      });
      await txEnteredPromise;

      try {
        const resB = await req('/api/regulatory', {
          method: 'POST',
          cookie: staffBCookie,
          body: {
            documentNumber: 'KP-CONC-04-B',
            documentTitle: 'Dokumen B Saat Bootstrap Gagal',
            documentType: 'Keputusan',
            regulatoryCategory: 'regulasi_teknis_penerbangan',
            issuingAuthority: 'Kemenhub',
            publicationDate: '2026-01-15',
            effectiveDate: '2026-02-01',
            versionNumber: '1.0',
            operationalDomain: 'ARFF Rescue',
            sourceReference: 'CONC-04',
            contentText: 'Pasal 1 Dokumen B tetap utuh meski transaksi bootstrap gagal.',
          },
        });
        assert.equal(resB.status, 201);
      } finally {
        releaseTx();
      }

      const resA = await reqAPromise;
      assert.equal(resA.status, 503);
      assert.equal(container.store.bootstrapLock, null);
      assert.equal(db.hasDoc('system_bootstrap/CGK'), false);
      assert.equal(container.store.regulatoryDocuments.size, 1);
      assert.equal(db.countCollection('regulatory_documents'), 1);
    });
  });
});

test('WA-REV-01 CONC-05: rollback on same regulatory document refuses to clobber concurrent newer state B', async () => {
  const db = new TransactionalFakeFirestoreDb();
  const store = new MemoryStore();
  const admin = await seedAdmin(store);

  let releaseA!: () => void;
  const aStalled = new Promise<void>((resolve) => {
    releaseA = resolve;
  });
  let resolveAEntered!: () => void;
  const aEnteredPromise = new Promise<void>((resolve) => {
    resolveAEntered = resolve;
  });

  await withServer({ store, firestoreDb: db }, async (_baseUrl, container, req) => {
    const created = await req('/api/regulatory', {
      method: 'POST',
      cookie: admin.cookie,
      body: {
        documentNumber: 'KP-CONC-05',
        documentTitle: 'Dokumen Uji Same Key',
        documentType: 'Keputusan',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        issuingAuthority: 'Kemenhub',
        publicationDate: '2026-01-15',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        operationalDomain: 'ARFF Rescue',
        sourceReference: 'CONC-05',
        contentText: 'Pasal 1 Uji konflik rollback pada kunci dokumen yang sama.',
      },
    });
    assert.equal(created.status, 201);
    const docId = created.json.document.documentId;

    db.onBatchCommit = async (ops) => {
      if (ops.some((op) => op.data?.status === 'SUBMITTED')) {
        resolveAEntered();
        await aStalled;
        throw new Error('Simulated slow fail on SUBMITTED transition');
      }
    };

    // Request A moves DRAFT -> SUBMITTED, then stalls before Firestore commit
    const reqAPromise = req(`/api/regulatory/${docId}/transition`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { nextStatus: 'SUBMITTED', note: 'Slow failing A' },
    });
    await aEnteredPromise;

    // Request B concurrently moves the SAME doc SUBMITTED -> UNDER_REVIEW and commits cleanly
    const resB = await req(`/api/regulatory/${docId}/transition`, {
      method: 'POST',
      cookie: admin.cookie,
      body: { nextStatus: 'UNDER_REVIEW', note: 'Fast committed B' },
    });
    assert.equal(resB.status, 200);
    assert.equal(resB.json.document.status, 'UNDER_REVIEW');

    // Now release Request A so it fails 503 and attempts scoped rollback
    releaseA();
    const resA = await reqAPromise;
    assert.equal(resA.status, 503);

    // Request A MUST NOT clobber Request B's newer UNDER_REVIEW state
    assert.equal(container.store.regulatoryDocuments.get(docId)?.status, 'UNDER_REVIEW');
    assert.equal(db.getDoc(`regulatory_documents/${docId}`)?.status, 'UNDER_REVIEW');
  });
});

test('WA-REV-07: multi-instance bootstrap shares 1 Firestore DB atomically and blocks non-transactional fallback in prod', async () => {
  const sharedDb = new TransactionalFakeFirestoreDb();
  const tok1 = 'multi-instance-owner-token-1-valid';
  const tok2 = 'multi-instance-owner-token-2-valid';
  const verifier = makeFakeVerifier({
    [tok1]: { uid: 'owner-inst-1', email: 'initial-owner@cgk.test', email_verified: true, name: 'Owner 1' },
    [tok2]: { uid: 'owner-inst-2', email: 'initial-owner@cgk.test', email_verified: true, name: 'Owner 2' },
  });

  await withEnv({ INITIAL_ADMIN_UID: 'owner-inst-1' }, async () => {
    // Two completely separate AppContainer + MemoryStore instances sharing 1 Firestore DB
    await withServer({ store: new MemoryStore(), firestoreDb: sharedDb, verifyIdToken: verifier }, async (url1, _c1, req1) => {
      await withServer({ store: new MemoryStore(), firestoreDb: sharedDb, verifyIdToken: verifier }, async (url2, _c2, req2) => {
        const [p1A, p1B] = await Promise.all([
          req1('/api/auth/bootstrap', { method: 'POST', headers: { Origin: url1 }, body: { idToken: tok1 } }),
          req2('/api/auth/bootstrap', { method: 'POST', headers: { Origin: url2 }, body: { idToken: tok1 } }),
        ]);
        assert.deepEqual([p1A.status, p1B.status].sort((a, b) => a - b), [201, 409]);
        assert.equal(sharedDb.getDoc('system_bootstrap/CGK')?.locked, true);
      });
    });

    // Unregistered users across 2 fresh instances MUST both be denied (Path 2 auto-reprovisioning removed)
    const sharedDb2 = new TransactionalFakeFirestoreDb();
    await withServer({ store: new MemoryStore(), firestoreDb: sharedDb2, verifyIdToken: verifier }, async (url1, c1, req1) => {
      await withServer({ store: new MemoryStore(), firestoreDb: sharedDb2, verifyIdToken: verifier }, async (url2, c2, req2) => {
        const [p2A, p2B] = await Promise.all([
          req1('/api/auth/firebase-session', { method: 'POST', headers: { Origin: url1 }, body: { idToken: tok1 } }),
          req2('/api/auth/firebase-session', { method: 'POST', headers: { Origin: url2 }, body: { idToken: tok2 } }),
        ]);
        assert.deepEqual([p2A.status, p2B.status], [403, 403]);
        assert.equal(p2A.json.error?.code, 'NOT_ALLOWLISTED');
        assert.equal(p2B.json.error?.code, 'NOT_ALLOWLISTED');
        assert.equal(c1.store.users.size, 0);
        assert.equal(c2.store.users.size, 0);
      });
    });

    // Production MUST reject Firestore adapter lacking runTransaction (use fresh unlocked DB!)
    const prodSecret = crypto.randomBytes(32).toString('base64url');
    const unlockedDb = new TransactionalFakeFirestoreDb();
    const noTxDb: FirestoreLikeDb = {
      collection: (name) => unlockedDb.collection(name),
      batch: () => unlockedDb.batch(),
    };
    await withEnv({ NODE_ENV: 'production', SESSION_SECRET: prodSecret }, async () => {
      const prodStore = new MemoryStore();
      const prodContainer = createApp(prodStore, { verifyIdToken: verifier });
      await prodContainer.firestoreSync.attachAndHydrate(prodStore, noTxDb, {
        projectId: 'test-prod-no-tx',
        databaseId: 'test-prod-no-tx-db',
      });
      const noTxServer = http.createServer(prodContainer.app);
      await new Promise<void>((resolve) => noTxServer.listen(0, '127.0.0.1', resolve));
      const addr = noTxServer.address();
      const base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
      try {
        const res = await fetch(`${base}/api/auth/bootstrap`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: base },
          body: JSON.stringify({ idToken: tok1 }),
        });
        assert.equal(res.status, 503);
        const body = (await res.json()) as { error?: { code?: string } };
        assert.equal(body.error?.code, 'PERSISTENCE_WRITE_FAILED');
      } finally {
        await new Promise<void>((resolve, reject) =>
          noTxServer.close((err) => (err ? reject(err) : resolve()))
        );
      }
    });
  });
});
