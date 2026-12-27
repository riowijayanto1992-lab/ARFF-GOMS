import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import {
  type FirestoreLikeCollectionRef,
  type FirestoreLikeDb,
  type FirestoreLikeDocRef,
  type FirestoreLikeDocSnap,
  type FirestoreLikeQuerySnap,
} from '../server/store/stage2FirestoreSync.ts';
import { issueSessionToken } from '../server/security/tokens.ts';
import { AppError } from '../server/security/sanitize.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import type { RoleCode } from '../shared/types.ts';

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
 * In-process FirestoreLikeDb test double for validating write-through persistence,
 * server restart hydration, retry idempotency, and explicit write-failure handling.
 */
class FakeFirestoreDb implements FirestoreLikeDb {
  private readonly docs = new Map<string, Record<string, unknown>>();
  public failNextWrite = false;
  public writeCount = 0;

  private docKey(path: string): string {
    return path;
  }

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

  public countCollection(colPath: string): number {
    return this.listDirectChildren(colPath).length;
  }

  private makeDoc(docPath: string): FirestoreLikeDocRef {
    const id = docPath.split('/').pop() ?? '';
    return {
      set: async (data) => {
        if (this.failNextWrite) {
          this.failNextWrite = false;
          throw new Error('Simulated Firestore write failure');
        }
        this.writeCount += 1;
        this.docs.set(this.docKey(docPath), JSON.parse(JSON.stringify(data)) as Record<string, unknown>);
      },
      get: async (): Promise<FirestoreLikeDocSnap> => {
        const val = this.docs.get(this.docKey(docPath));
        return {
          id,
          exists: Boolean(val),
          data: () => (val ? JSON.parse(JSON.stringify(val)) : undefined),
          ref: this.makeDoc(docPath),
        };
      },
      delete: async () => {
        if (this.failNextWrite) {
          this.failNextWrite = false;
          throw new Error('Simulated Firestore delete failure');
        }
        this.docs.delete(this.docKey(docPath));
      },
      collection: (sub) => this.makeCollection(`${docPath}/${sub}`),
    };
  }

  private makeCollection(colPath: string): FirestoreLikeCollectionRef {
    return {
      doc: (id) => this.makeDoc(`${colPath}/${id}`),
      get: async (): Promise<FirestoreLikeQuerySnap> => {
        const children = this.listDirectChildren(colPath);
        return {
          size: children.length,
          docs: children.map((c) => ({
            id: c.id,
            exists: true,
            data: () => JSON.parse(JSON.stringify(c.data)),
            ref: this.makeDoc(c.path),
          })),
        };
      },
    };
  }
}

import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';

class RemediationHarness {
  public container: AppContainer;
  public server!: http.Server;
  public baseUrl = '';

  public sso = createTestSsoVerifier();

  constructor(options: Parameters<typeof createApp>[1] = {}, store?: MemoryStore) {
    const customVerify = options.verifyIdToken;
    this.container = createApp(store ?? new MemoryStore(), {
      malwareScanner: new TestOnlyMalwareScanner('CLEAN'),
      ...options,
      verifyIdToken: async (idToken: string) => {
        if (this.sso.tokenMap.has(idToken)) {
          return this.sso.verifyIdToken(idToken);
        }
        if (customVerify) {
          return customVerify(idToken);
        }
        return this.sso.verifyIdToken(idToken);
      },
    });
  }

  async start(): Promise<void> {
    this.server = http.createServer(this.container.app);
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', () => resolve()));
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid server address');
    this.baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server.close((err) => (err ? reject(err) : resolve())));
  }

  async req(
    method: string,
    path: string,
    opts: { cookie?: string; bearer?: string; body?: unknown; headers?: Record<string, string>; csrf?: boolean } = {}
  ): Promise<HttpResult> {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.cookie) {
      headers.Cookie = opts.cookie.includes('=') ? opts.cookie : `arff_session=${opts.cookie}`;
    }
    if (opts.bearer) {
      headers.Authorization = `Bearer ${opts.bearer}`;
    }
    if (opts.csrf !== false && !('X-Requested-With' in headers) && method !== 'GET') {
      headers['X-Requested-With'] = 'ARFF-GOMS-Web';
    }
    let body: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${this.baseUrl}${path}`, { method, headers, body });
    const text = await res.text();
    let json: Record<string, any> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, any>) : {};
    } catch {
      json = {};
    }
    return { status: res.status, headers: res.headers, json, text };
  }

  async seedUser(params: {
    uid?: string;
    email: string;
    role: RoleCode;
    airportScope?: string[];
  }): Promise<{ uid: string }> {
    const uid = params.uid ?? `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    this.container.store.users.set(uid, {
      uid,
      displayName: params.email.split('@')[0],
      email: params.email.toLowerCase(),
      department: 'ARFF Division',
      position: params.role,
      role: params.role,
      airportScope: params.airportScope ?? ['CGK'],
      accountStatus: 'active',
      emailVerified: true,
      allowlisted: true,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: 'test-fixture',
      updatedBy: 'test-fixture',
      lastLoginAt: null,
    });
    this.container.store.emailIndex.set(params.email.toLowerCase(), uid);
    return { uid };
  }

  async ssoLogin(uid: string, email: string): Promise<HttpResult> {
    const idToken = this.sso.register({
      uid,
      email: email.toLowerCase(),
      email_verified: true,
      name: email.split('@')[0],
    });
    return this.req('POST', '/api/auth/firebase-session', {
      bearer: idToken,
      body: {},
    });
  }
}

// ============================================================================
// FASE 1: UNIFIED AUTHENTICATION SESSION (AUTH-001 .. AUTH-010)
// ============================================================================

test('AUTH-001..010: Sesi tunggal cookie HttpOnly berbasis Firebase UID, tolak Bearer di API, CSRF & Sec-Fetch-Site, rotasi akun', async () => {
  const tokenA = 'fb-id-token-user-alpha-0001';
  const tokenB = 'fb-id-token-user-beta-0002';
  const h = new RemediationHarness({
    verifyIdToken: makeFakeVerifier({
      [tokenA]: { uid: 'fb_uid_alpha', email: 'alpha@cgk.test', email_verified: true, name: 'Alpha' },
      [tokenB]: { uid: 'fb_uid_beta', email: 'beta@cgk.test', email_verified: true, name: 'Beta' },
    }),
  });
  await h.start();
  try {
    await h.seedUser({ uid: 'fb_uid_alpha', email: 'alpha@cgk.test', role: 'system_administrator' });
    await h.seedUser({ uid: 'fb_uid_beta', email: 'beta@cgk.test', role: 'management_viewer' });

    // AUTH-001: Exchange Firebase ID token via /api/auth/session alias
    const exA = await h.req('POST', '/api/auth/session', { bearer: tokenA, body: {} });
    assert.equal(exA.status, 200);
    assert.equal(exA.json.token, undefined, 'Raw token must not leak in JSON body');
    assert.equal(exA.json.user.uid, 'fb_uid_alpha');
    const cookieA = extractSessionCookie(exA.headers);
    assert.ok(cookieA.startsWith('arff.'));
    assert.ok((exA.headers.get('set-cookie') ?? '').includes('HttpOnly'));
    assert.ok((exA.headers.get('set-cookie') ?? '').includes('Secure'));

    // AUTH-002: Protected API route rejects Authorization: Bearer session token bypass
    const bearerAttempt = await h.req('GET', '/api/auth/me', { bearer: cookieA });
    assert.equal(bearerAttempt.status, 401);
    assert.equal(bearerAttempt.json.error.code, 'UNAUTHENTICATED');

    // AUTH-003: Cross-site Sec-Fetch-Site rejected even with custom X-Requested-With header
    const crossSite = await h.req('PATCH', '/api/system/config', {
      cookie: cookieA,
      headers: { 'Sec-Fetch-Site': 'cross-site', 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: { sessionTtlMinutes: 60 },
    });
    assert.equal(crossSite.status, 403);
    assert.equal(crossSite.json.error.code, 'CSRF_REJECTED');

    // AUTH-004: Account switch revokes prior cookie session immediately
    const exB = await h.req('POST', '/api/auth/firebase-session', {
      cookie: cookieA,
      bearer: tokenB,
      body: {},
    });
    assert.equal(exB.status, 200);
    assert.equal(exB.json.user.uid, 'fb_uid_beta');
    const cookieB = extractSessionCookie(exB.headers);
    assert.notEqual(cookieA, cookieB);

    const oldCookieRes = await h.req('GET', '/api/auth/me', { cookie: cookieA });
    assert.equal(oldCookieRes.status, 401);

    const newCookieRes = await h.req('GET', '/api/auth/me', { cookie: cookieB });
    assert.equal(newCookieRes.status, 200);
    assert.equal(newCookieRes.json.user.uid, 'fb_uid_beta');

    // AUTH-005: Expired session cannot be used
    const { token: expToken, tokenHash } = (() => {
      const issued = issueSessionToken(h.container.store, 'fb_uid_alpha');
      const rec = Array.from(h.container.store.sessions.values()).find((s) => s.uid === 'fb_uid_alpha')!;
      rec.expiresAt = Date.now() - 1000;
      return { token: issued.token, tokenHash: rec.tokenHash };
    })();
    const expRes = await h.req('GET', '/api/auth/me', { cookie: expToken });
    assert.equal(expRes.status, 401);
    assert.equal(h.container.store.sessions.has(tokenHash), false);

    // AUTH-006: Logout invalidates cookieB
    const outRes = await h.req('POST', '/api/auth/logout', { cookie: cookieB });
    assert.equal(outRes.status, 200);
    assert.equal((await h.req('GET', '/api/auth/me', { cookie: cookieB })).status, 401);
  } finally {
    await h.stop();
  }
});

// ============================================================================
// FASE 2: BOOTSTRAP ENDPOINT SECURITY (BOOT-001 .. BOOT-008)
// ============================================================================

test('BOOT-001..008: /api/auth/bootstrap wajib token Firebase owner, tolak manipulasi payload, CSRF, dan rate-limit', async () => {
  const ownerToken = 'fb-id-token-owner-0001';
  const strangerToken = 'fb-id-token-stranger-0002';
  const expiredToken = 'fb-id-token-expired-0003';
  const prevInitialAdminUid = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_owner_001';
  const h = new RemediationHarness({
    verifyIdToken: makeFakeVerifier({
      [ownerToken]: {
        uid: 'fb_owner_001',
        email: 'owner.initial@cgk.test',
        email_verified: true,
        name: 'Owner ARFF',
      },
      [strangerToken]: {
        uid: 'fb_stranger_001',
        email: 'intruder@example.com',
        email_verified: true,
        name: 'Intruder',
      },
      [expiredToken]: 'EXPIRED',
    }),
  });
  await h.start();
  try {
    // BOOT-001: Missing token rejected
    const noTok = await h.req('POST', '/api/auth/bootstrap', { body: { displayName: 'Fake' } });
    assert.equal(noTok.status, 401);
    assert.equal(noTok.json.error.code, 'FIREBASE_TOKEN_REQUIRED');

    // BOOT-002: Invalid token rejected
    const badTok = await h.req('POST', '/api/auth/bootstrap', {
      bearer: 'definitely-not-a-valid-firebase-token-value',
      body: {},
    });
    assert.equal(badTok.status, 401);

    // BOOT-003: Expired token rejected with uniform auth error (does not leak internals)
    const expTok = await h.req('POST', '/api/auth/bootstrap', { bearer: expiredToken, body: {} });
    assert.equal(expTok.status, 401);
    assert.equal(expTok.json.error.code, 'INVALID_FIREBASE_TOKEN');

    // BOOT-004: Manipulative payload fields (uid, role, airportScope, isAdmin) rejected by strict Zod
    const manip = await h.req('POST', '/api/auth/bootstrap', {
      bearer: ownerToken,
      body: {
        uid: 'spoofed_uid',
        role: 'system_administrator',
        airportScope: ['DPS'],
        isAdmin: true,
      },
    });
    assert.equal(manip.status, 400);
    assert.equal(manip.json.error.code, 'VALIDATION_ERROR');

    // BOOT-005: Cross-site / missing CSRF rejected
    const noCsrf = await h.req('POST', '/api/auth/bootstrap', {
      bearer: ownerToken,
      csrf: false,
      body: {},
    });
    assert.equal(noCsrf.status, 403);
    assert.equal(noCsrf.json.error.code, 'CSRF_REJECTED');

    // BOOT-006: Unauthorized non-owner email rejected
    const stranger = await h.req('POST', '/api/auth/bootstrap', {
      bearer: strangerToken,
      body: { displayName: 'Intruder' },
    });
    assert.equal(stranger.status, 403);
    assert.equal(stranger.json.error.code, 'BOOTSTRAP_FORBIDDEN');

    // BOOT-007: Valid owner Firebase token succeeds once, binds to Firebase UID, no raw token in JSON
    const ok = await h.req('POST', '/api/auth/bootstrap', {
      bearer: ownerToken,
      body: { displayName: 'Owner ARFF CGK' },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.token, undefined);
    assert.equal(ok.json.user.uid, 'fb_owner_001');
    assert.equal(ok.json.user.role, 'system_administrator');
    assert.ok(extractSessionCookie(ok.headers).startsWith('arff.'));

    // Second bootstrap attempt is permanently locked (409)
    const repeat = await h.req('POST', '/api/auth/bootstrap', { bearer: ownerToken, body: {} });
    assert.equal(repeat.status, 409);
    assert.equal(repeat.json.error.code, 'BOOTSTRAP_LOCKED');

    // BOOT-008: Rate limiter triggers 429 after excessive attempts (10 / 15 min)
    let hit429 = false;
    for (let i = 0; i < 6; i++) {
      const r = await h.req('POST', '/api/auth/bootstrap', { body: {} });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Expected rate limiter to return HTTP 429 on repeated bootstrap calls');
  } finally {
    if (prevInitialAdminUid === undefined) {
      delete process.env.INITIAL_ADMIN_UID;
    } else {
      process.env.INITIAL_ADMIN_UID = prevInitialAdminUid;
    }
    await h.stop();
  }
});

// ============================================================================
// FASE 3: FIRESTORE PERSISTENCE TAHAP 2 (DB-001 .. DB-010)
// (Uses isolated FakeFirestoreDb; live cloud IAM remains BLOCKED until granted)
// ============================================================================

test('DB-001..010: Persistensi Stage 2, hidrasi ulang lintas restart, sesi persisten, idempotensi, dan error tulis eksplisit 503', async () => {
  const fakeDb = new FakeFirestoreDb();
  const h1 = new RemediationHarness();
  await h1.container.firestoreSync.attachAndHydrate(h1.container.store, fakeDb, {
    projectId: 'fake-test-project',
    databaseId: 'fake-test-db',
  });
  await h1.start();

  let savedRegId = '';
  let savedSopId = '';
  let savedAdminCookie = '';

  try {
    const admin = await h1.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
    const author = await h1.seedUser({ email: 'author@cgk.test', role: 'department_head' });

    const admLogin = await h1.ssoLogin(admin.uid, 'admin@cgk.test');
    const authLogin = await h1.ssoLogin(author.uid, 'author@cgk.test');
    assert.equal(admLogin.status, 200);
    assert.equal(authLogin.status, 200);
    savedAdminCookie = extractSessionCookie(admLogin.headers);
    const authorCookie = extractSessionCookie(authLogin.headers);
    await h1.container.firestoreSync.flushPendingWrites();

    // Register & publish regulatory document
    const reg = await h1.req('POST', '/api/regulatory', {
      cookie: savedAdminCookie,
      body: {
        documentNumber: 'DB-REG-01',
        documentTitle: 'Regulasi Uji Persistensi',
        documentType: 'Peraturan',
        issuingAuthority: 'Otoritas Uji',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        operationalDomain: 'ARFF',
        sourceReference: 'Ref-DB',
        contentText: 'Pasal 1\nPersistensi dokumen regulasi harus bertahan setelah restart server.',
      },
    });
    assert.equal(reg.status, 201);
    savedRegId = reg.json.document.documentId;

    await h1.req('POST', `/api/regulatory/${savedRegId}/scan`, { cookie: savedAdminCookie });
    for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED']) {
      const tr = await h1.req('POST', `/api/regulatory/${savedRegId}/transition`, {
        cookie: savedAdminCookie,
        body: { nextStatus: st, note: 'ok' },
      });
      assert.equal(tr.status, 200);
    }

    // Process & publish chunks
    const proc = await h1.req('POST', `/api/knowledge/process/regulatory/${savedRegId}`, {
      cookie: savedAdminCookie,
      body: { allowQuarantineBypassForVerifiedText: true },
    });
    assert.equal(proc.status, 201);
    assert.equal(proc.json.job.status, 'PUBLISHED');

    // Create SOP -> submit -> independent approve
    const sop = await h1.req('POST', '/api/sop', {
      cookie: authorCookie,
      body: {
        sopNumber: 'SOP-DB-01',
        sopTitle: 'SOP Uji Persistensi',
        department: 'Divisi ARFF',
        processOwner: 'Author',
        version: '1.0',
        revisionDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        reviewDate: '2027-02-01',
        approvalAuthority: 'Admin',
        contentText: 'Pasal 1\nLangkah verifikasi persistensi SOP.',
      },
    });
    assert.equal(sop.status, 201);
    savedSopId = sop.json.sop.sopId;
    await h1.req('POST', `/api/sop/${savedSopId}/submit`, { cookie: authorCookie });
    await h1.req('POST', `/api/sop/${savedSopId}/approve`, {
      cookie: savedAdminCookie,
      body: { decision: 'APPROVED', comment: 'Terverifikasi.' },
    });

    // Simulate explicit Firestore write failure -> HTTP 503 PERSISTENCE_WRITE_FAILED (never fake 201)
    fakeDb.failNextWrite = true;
    const failRes = await h1.req('POST', '/api/regulatory', {
      cookie: savedAdminCookie,
      body: {
        documentNumber: 'DB-REG-FAIL',
        documentTitle: 'Harus Gagal 503',
        documentType: 'Peraturan',
        issuingAuthority: 'Otoritas Uji',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        operationalDomain: 'ARFF',
        sourceReference: 'Ref-Fail',
        contentText: 'Pasal 1\nDokumen ini harus memicu HTTP 503 bila penulisan Firestore gagal.',
      },
    });
    assert.equal(failRes.status, 503);
    assert.equal(failRes.json.error.code, 'PERSISTENCE_WRITE_FAILED');

    assert.equal(fakeDb.countCollection('regulatory_documents') >= 1, true);
    assert.equal(fakeDb.countCollection('sop_documents'), 1);
    assert.equal(fakeDb.countCollection('processing_jobs'), 1);
    assert.equal(fakeDb.countCollection('knowledge_chunks'), 1);
    assert.equal(fakeDb.countCollection('knowledge_publications'), 1);
    assert.equal(fakeDb.countCollection('server_sessions'), 2);
  } finally {
    await h1.stop();
  }

  // Simulate full server restart with a brand new empty MemoryStore + Express instance
  const h2 = new RemediationHarness();
  await h2.container.firestoreSync.attachAndHydrate(h2.container.store, fakeDb, {
    projectId: 'fake-test-project',
    databaseId: 'fake-test-db',
  });
  await h2.start();
  try {
    // Re-seed admin user metadata in store (user dir lives in Firestore /users in live mode)
    const adminRec = h1.container.store.users.get(
      Array.from(h1.container.store.users.values()).find((u) => u.email === 'admin@cgk.test')!.uid
    )!;
    h2.container.store.users.set(adminRec.uid, adminRec);
    h2.container.store.emailIndex.set(adminRec.email, adminRec.uid);

    // Active cookie session survives server restart!
    const meAfterRestart = await h2.req('GET', '/api/auth/me', { cookie: savedAdminCookie });
    assert.equal(meAfterRestart.status, 200);
    assert.equal(meAfterRestart.json.user.email, 'admin@cgk.test');

    // Stage 2 records & approval history survive server restart!
    const regAfter = await h2.req('GET', `/api/regulatory/${savedRegId}`, { cookie: savedAdminCookie });
    assert.equal(regAfter.status, 200);
    assert.equal(regAfter.json.document.status, 'PUBLISHED');
    assert.equal(regAfter.json.versions.length, 1);

    const sopAfter = await h2.req('GET', `/api/sop/${savedSopId}`, { cookie: savedAdminCookie });
    assert.equal(sopAfter.status, 200);
    assert.equal(sopAfter.json.approvals.length, 1);

    const searchAfter = await h2.req('GET', '/api/knowledge/search?q=persistensi', {
      cookie: savedAdminCookie,
    });
    assert.equal(searchAfter.status, 200);
    assert.equal(searchAfter.json.total, 1);
  } finally {
    await h2.stop();
  }
});

// ============================================================================
// FASE 4: ACCESS CONTROL HARDENING (ACL-001 .. ACL-010)
// ============================================================================

test('ACL-001..010: Isolasi isRestricted pada agregat dashboard, processDocument, relasi, review analisis, dan register', async () => {
  const h = new RemediationHarness();
  await h.start();
  try {
    const admin = await h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
    const officer = await h.seedUser({ email: 'officer@cgk.test', role: 'operational_officer' });
    const viewer = await h.seedUser({ email: 'viewer@cgk.test', role: 'management_viewer' });

    const admCookie = extractSessionCookie((await h.ssoLogin(admin.uid, 'admin@cgk.test')).headers);
    const offCookie = extractSessionCookie((await h.ssoLogin(officer.uid, 'officer@cgk.test')).headers);
    const viewCookie = extractSessionCookie((await h.ssoLogin(viewer.uid, 'viewer@cgk.test')).headers);

    // ACL-001: Officer cannot register restricted doc (no documents.update permission)
    const offRestricted = await h.req('POST', '/api/regulatory', {
      cookie: offCookie,
      body: {
        documentNumber: 'OFF-RST-01',
        documentTitle: 'Officer Cannot Restrict',
        documentType: 'Peraturan',
        issuingAuthority: 'Uji',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        operationalDomain: 'ARFF',
        sourceReference: 'Ref',
        contentText: 'Pasal 1\nTidak boleh menandai terbatas.',
        isRestricted: true,
      },
    });
    assert.equal(offRestricted.status, 403);
    assert.equal(offRestricted.json.error.code, 'DOCUMENT_RESTRICTED');

    // Seed 1 public published doc + 1 restricted published doc
    const pubReg = await h.req('POST', '/api/regulatory', {
      cookie: admCookie,
      body: {
        documentNumber: 'PUB-01',
        documentTitle: 'Dokumen Publik',
        documentType: 'Peraturan',
        issuingAuthority: 'Uji',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        operationalDomain: 'ARFF',
        sourceReference: 'Ref-Pub',
        contentText: 'Pasal 1\nKetentuan publik untuk semua peran CGK.',
        isRestricted: false,
      },
    });
    const pubId = pubReg.json.document.documentId;

    const rstReg = await h.req('POST', '/api/regulatory', {
      cookie: admCookie,
      body: {
        documentNumber: 'RST-01',
        documentTitle: 'Dokumen Rahasia',
        documentType: 'Peraturan',
        issuingAuthority: 'Uji',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'regulasi_teknis_penerbangan',
        operationalDomain: 'ARFF',
        sourceReference: 'Ref-Rst',
        contentText: 'Pasal 1\nProsedur terbatas RAHASIA_XYZ.',
        isRestricted: true,
      },
    });
    const rstId = rstReg.json.document.documentId;

    for (const id of [pubId, rstId]) {
      await h.req('POST', `/api/regulatory/${id}/scan`, { cookie: admCookie });
      for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED']) {
        await h.req('POST', `/api/regulatory/${id}/transition`, {
          cookie: admCookie,
          body: { nextStatus: st, note: 'ok' },
        });
      }
      await h.req('POST', `/api/knowledge/process/regulatory/${id}`, {
        cookie: admCookie,
        body: { allowQuarantineBypassForVerifiedText: true },
      });
    }

    // Link public -> restricted
    await h.req('POST', `/api/regulatory/${pubId}/relationships`, {
      cookie: admCookie,
      body: {
        targetDocumentId: rstId,
        relationshipType: 'REFERENCES',
        evidenceNote: 'Relasi rahasia',
      },
    });

    // ACL-002: Dashboard aggregates MUST NOT leak restricted document, job, or chunk counts
    const admDash = await h.req('GET', '/api/knowledge/dashboard', { cookie: admCookie });
    const viewDash = await h.req('GET', '/api/knowledge/dashboard', { cookie: viewCookie });
    assert.equal(admDash.json.stats.totalRegisteredRegulatory, 2);
    assert.equal(viewDash.json.stats.totalRegisteredRegulatory, 1);
    assert.equal(admDash.json.stats.totalProcessingJobs, 2);
    assert.equal(viewDash.json.stats.totalProcessingJobs, 1);
    assert.equal(admDash.json.stats.publishedChunksCount, 2);
    assert.equal(viewDash.json.stats.publishedChunksCount, 1);

    // ACL-003: Viewer cannot see restricted relationship counterpart from public doc detail
    const viewPubDetail = await h.req('GET', `/api/regulatory/${pubId}`, { cookie: viewCookie });
    assert.equal(viewPubDetail.status, 200);
    assert.equal(viewPubDetail.json.relationships.length, 0);

    // ACL-004: Officer cannot process restricted doc directly
    const offProc = await h.req('POST', `/api/knowledge/process/regulatory/${rstId}`, {
      cookie: offCookie,
      body: {},
    });
    assert.equal(offProc.status, 403);
    assert.equal(offProc.json.error.code, 'DOCUMENT_RESTRICTED');

    // ACL-005: Officer cannot link to restricted doc (blocked by RBAC middleware AND service guard)
    const offRel = await h.req('POST', `/api/regulatory/${pubId}/relationships`, {
      cookie: offCookie,
      body: { targetDocumentId: rstId, relationshipType: 'REFERENCES', evidenceNote: 'probe' },
    });
    assert.equal(offRel.status, 403);
    assert.equal(offRel.json.error.code, 'FORBIDDEN');

    const offUser = Array.from(h.container.store.users.values()).find(
      (u) => u.email === 'officer@cgk.test'
    )!;
    const offPrincipal = {
      ...h.container.store.toPublicUser(offUser),
      permissions: ['documents.read', 'documents.upload'] as const,
      roleName: 'Operational Officer',
      activeAirportCode: 'CGK',
    };
    assert.throws(
      () =>
        h.container.services.regulatory.addRelationship(
          { ...offPrincipal, permissions: [...offPrincipal.permissions] },
          pubId,
          { targetDocumentId: rstId, relationshipType: 'REFERENCES', evidenceNote: 'direct' },
          'cor_acl_005'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'DOCUMENT_RESTRICTED'
    );

    // ACL-006: Restricted comparison analysis cannot be reviewed by officer without documents.update
    const cmp = await h.req('POST', '/api/regulatory/compare', {
      cookie: admCookie,
      body: { previousDocumentId: pubId, newDocumentId: rstId },
    });
    assert.equal(cmp.status, 201);
    const analysisId = cmp.json.analysis.analysisId;
    await h.req('POST', `/api/regulatory/analyses/${analysisId}/review`, {
      cookie: admCookie,
      body: { decision: 'SUBMITTED_FOR_REVIEW', comment: 'cek' },
    });
    const offReview = await h.req('POST', `/api/regulatory/analyses/${analysisId}/review`, {
      cookie: offCookie,
      body: { decision: 'VALIDATED', comment: 'unauthorized' },
    });
    assert.equal(offReview.status, 403);
    assert.equal(offReview.json.error.code, 'FORBIDDEN');
    assert.throws(
      () =>
        h.container.services.comparison.review(
          { ...offPrincipal, permissions: [...offPrincipal.permissions] },
          analysisId,
          'VALIDATED',
          'direct',
          'cor_acl_006'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'DOCUMENT_RESTRICTED'
    );
  } finally {
    await h.stop();
  }
});
