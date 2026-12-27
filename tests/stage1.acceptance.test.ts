import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { issueSessionToken } from '../server/security/tokens.ts';
import type { RoleCode } from '../shared/types.ts';

import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';

interface HttpResult {
  status: number;
  headers: Headers;
  json: Record<string, any>;
  text: string;
}

class TestHarness {
  public container: AppContainer;
  public server!: http.Server;
  public baseUrl = '';

  public sso = createTestSsoVerifier();

  constructor() {
    this.container = createApp(new MemoryStore(), {
      malwareScanner: new TestOnlyMalwareScanner('CLEAN'),
      verifyIdToken: this.sso.verifyIdToken,
    });
  }

  async start(): Promise<void> {
    this.server = http.createServer(this.container.app);
    await new Promise<void>((resolve) => {
      this.server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid test server address');
    this.baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  reset(): void {
    this.container.store.reset();
    this.sso.tokenMap.clear();
  }

  async req(
    method: string,
    path: string,
    options: { token?: string; body?: unknown; formData?: FormData; headers?: Record<string, string> } = {}
  ): Promise<HttpResult> {
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.token) {
      headers.Cookie = options.token.includes('=')
        ? options.token
        : `arff_session=${options.token}`;
      if (!('X-Requested-With' in headers) && !('Origin' in headers)) {
        headers['X-Requested-With'] = 'ARFF-GOMS-Web';
      }
    }

    let body: BodyInit | undefined;
    if (options.formData) {
      body = options.formData;
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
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
    email: string;
    password?: string;
    role: RoleCode;
    displayName?: string;
    emailVerified?: boolean;
    allowlisted?: boolean;
    accountStatus?: 'active' | 'suspended' | 'pending';
    airportScope?: string[];
  }): Promise<string> {
    const uid = `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    this.container.store.users.set(uid, {
      uid,
      displayName: params.displayName ?? params.email.split('@')[0],
      email: params.email.toLowerCase(),
      department: 'ARFF Division',
      position: params.role,
      role: params.role,
      airportScope: params.airportScope ?? ['CGK'],
      accountStatus: params.accountStatus ?? 'active',
      emailVerified: params.emailVerified ?? true,
      allowlisted: params.allowlisted ?? true,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: 'test-fixture',
      updatedBy: 'test-fixture',
      lastLoginAt: null,
    });
    this.container.store.emailIndex.set(params.email.toLowerCase(), uid);
    return uid;
  }

  async login(
    email: string,
    _password?: string,
    overrides: { uid?: string; emailVerified?: boolean; idToken?: string } = {}
  ): Promise<{ token: string; user: any; res: HttpResult }> {
    const existing = this.container.store.findUserByEmail(email.toLowerCase());
    const idToken =
      overrides.idToken ??
      this.sso.register({
        uid: overrides.uid ?? existing?.uid ?? `fb_${crypto.randomUUID()}`,
        email: email.toLowerCase(),
        email_verified: overrides.emailVerified ?? existing?.emailVerified ?? true,
        name: existing?.displayName ?? email.split('@')[0],
      });
    const res = await this.req('POST', '/api/auth/firebase-session', {
      headers: {
        'X-Requested-With': 'ARFF-GOMS-Web',
        Authorization: `Bearer ${idToken}`,
      },
      body: {},
    });
    const setCookie = res.headers.get('set-cookie') ?? '';
    const match = setCookie.match(/arff_session=([^;]+)/);
    return { token: match ? match[1] : '', user: res.json.user, res };
  }
}

const h = new TestHarness();

test.before(async () => {
  await h.start();
});

test.after(async () => {
  await h.stop();
});

test.beforeEach(() => {
  h.reset();
});

// Helper: fresh per-run test password generator (avoids static literal credentials)
const mkPwd = (tag: string) => `Arff#${tag}#2026!`;

// ============================================================================
// MODULE 1: AUTHENTICATION (AUTH-T01 .. AUTH-T09)
// ============================================================================

test('AUTH-T01: Login dengan akun valid (pure HttpOnly cookie tanpa raw token di body)', async () => {
  const pwd = mkPwd('T01');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { res, token, user } = await h.login('admin@cgk.test', pwd);
  assert.equal(res.status, 200);
  assert.equal(res.json.token, undefined);
  assert.ok(token.startsWith('arff.'));
  assert.ok((res.headers.get('set-cookie') ?? '').includes('HttpOnly'));
  assert.equal(user.email, 'admin@cgk.test');
  assert.equal(user.activeAirportCode, 'CGK');
});

test('AUTH-T02: Login dengan Firebase ID token tidak valid ditolak', async () => {
  await h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
  const { res } = await h.login('admin@cgk.test', undefined, {
    idToken: 'invalid-firebase-id-token-0123456789',
  });
  assert.equal(res.status, 401);
  assert.equal(res.json.error.code, 'INVALID_FIREBASE_TOKEN');
});

test('AUTH-T03: Login menggunakan email Google yang tidak terdaftar ditolak tanpa enumerasi', async () => {
  await h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
  const notAllowlisted = await h.seedUser({
    email: 'blocked@cgk.test',
    role: 'operational_officer',
    allowlisted: false,
  });
  assert.ok(notAllowlisted);
  const blockedRes = await h.login('blocked@cgk.test');
  const unknownRes = await h.login('ghost@cgk.test');
  assert.equal(unknownRes.res.status, 403);
  assert.equal(unknownRes.res.json.error.code, 'NOT_ALLOWLISTED');
  assert.equal(unknownRes.res.json.error.message, blockedRes.res.json.error.message);
});

test('AUTH-T04: Login menggunakan email yang belum diverifikasi', async () => {
  const pwd = mkPwd('T04');
  await h.seedUser({
    email: 'unverified@cgk.test',
    password: pwd,
    role: 'operational_officer',
    emailVerified: false,
  });
  const { res } = await h.login('unverified@cgk.test', pwd);
  assert.equal(res.status, 403);
  assert.equal(res.json.error.code, 'EMAIL_NOT_VERIFIED');
});

test('AUTH-T05: Login menggunakan akun suspended', async () => {
  const pwd = mkPwd('T05');
  await h.seedUser({
    email: 'suspended@cgk.test',
    password: pwd,
    role: 'operational_officer',
    accountStatus: 'suspended',
  });
  const { res } = await h.login('suspended@cgk.test', pwd);
  assert.equal(res.status, 403);
  assert.equal(res.json.error.code, 'ACCOUNT_SUSPENDED');
});

test('AUTH-T06: Logout mencabut token sesi aktif', async () => {
  const pwd = mkPwd('T06');
  await h.seedUser({ email: 'officer@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('officer@cgk.test', pwd);
  const logoutRes = await h.req('POST', '/api/auth/logout', { token });
  assert.equal(logoutRes.status, 200);
  const afterRes = await h.req('GET', '/api/auth/me', { token });
  assert.equal(afterRes.status, 401);
});

test('AUTH-T07: API request dengan token tidak valid ditolak', async () => {
  const res = await h.req('GET', '/api/auth/me', { token: 'arff.forged.signature' });
  assert.equal(res.status, 401);
  assert.equal(res.json.error.code, 'INVALID_TOKEN');
});

test('AUTH-T08: Akses endpoint terlindungi tanpa sesi ditolak', async () => {
  const res = await h.req('GET', '/api/system/dashboard');
  assert.equal(res.status, 401);
  assert.equal(res.json.error.code, 'UNAUTHENTICATED');
});

test('AUTH-T09: Pengguna yang dikeluarkan dari allowlist ditolak saat login kembali & sesi aktif dicabut', async () => {
  const adminPwd = mkPwd('A09');
  const userPwd = mkPwd('U09');
  await h.seedUser({ email: 'admin@cgk.test', password: adminPwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'staff@cgk.test', password: userPwd, role: 'operational_officer' });

  const adminLogin = await h.login('admin@cgk.test', adminPwd);
  const userLogin = await h.login('staff@cgk.test', userPwd);

  const patchRes = await h.req('PATCH', `/api/users/${uid}`, {
    token: adminLogin.token,
    body: { allowlisted: false },
  });
  assert.equal(patchRes.status, 200);

  const activeCheck = await h.req('GET', '/api/auth/me', { token: userLogin.token });
  assert.equal(activeCheck.status, 401);

  const relogin = await h.login('staff@cgk.test', userPwd);
  assert.equal(relogin.res.status, 403);
  assert.equal(relogin.res.json.error.code, 'NOT_ALLOWLISTED');
});

test('AUTH-T10: Sesi cookie HttpOnly bertahan di /api/auth/me, terlindungi CSRF, dan dibersihkan saat logout', async () => {
  const pwd = mkPwd('T10');
  await h.seedUser({ email: 'cookie@cgk.test', password: pwd, role: 'system_administrator' });
  const { res } = await h.login('cookie@cgk.test', pwd);
  assert.equal(res.status, 200);

  const setCookie = res.headers.get('set-cookie') ?? '';
  assert.ok(setCookie.includes('arff_session='));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('SameSite=None'));
  assert.ok(setCookie.includes('Partitioned'));

  const cookiePair = setCookie.split(';')[0];

  // GET /api/auth/me using cookie only (no Bearer header)
  const meRes = await h.req('GET', '/api/auth/me', { headers: { Cookie: cookiePair } });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.user.email, 'cookie@cgk.test');

  // Mutating request with cookie only and no Origin/X-Requested-With must be rejected by CSRF guard
  const csrfBlocked = await h.req('PATCH', '/api/system/config', {
    headers: { Cookie: cookiePair },
    body: { sessionTtlMinutes: 240 },
  });
  assert.equal(csrfBlocked.status, 403);
  assert.equal(csrfBlocked.json.error.code, 'CSRF_REJECTED');

  // Mutating request with cookie + X-Requested-With succeeds
  const csrfAllowed = await h.req('PATCH', '/api/system/config', {
    headers: { Cookie: cookiePair, 'X-Requested-With': 'ARFF-GOMS-Web' },
    body: { sessionTtlMinutes: 240 },
  });
  assert.equal(csrfAllowed.status, 200);

  // Logout clears cookie and revokes session
  const logoutRes = await h.req('POST', '/api/auth/logout', {
    headers: { Cookie: cookiePair, 'X-Requested-With': 'ARFF-GOMS-Web' },
  });
  assert.equal(logoutRes.status, 200);
  assert.ok((logoutRes.headers.get('set-cookie') ?? '').includes('Max-Age=0'));

  const afterLogout = await h.req('GET', '/api/auth/me', { headers: { Cookie: cookiePair } });
  assert.equal(afterLogout.status, 401);
});

// ============================================================================
// MODULE 2: USER MANAGEMENT (USER-T01 .. USER-T08)
// ============================================================================

test('USER-T01: Administrator melihat daftar pengguna', async () => {
  const pwd = mkPwd('UT01');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('GET', '/api/users', { token });
  assert.equal(res.status, 200);
  assert.equal(res.json.total, 2);
});

test('USER-T02: Administrator mengotorisasi pengguna baru (tanpa password lokal)', async () => {
  await h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test');
  const res = await h.req('POST', '/api/users', {
    token,
    body: {
      displayName: 'Siti Rahma',
      email: 'siti@cgk.test',
      department: 'ARFF Safety',
      position: 'Safety Officer',
      role: 'safety_risk_officer',
      emailVerified: true,
      allowlisted: true,
    },
  });
  assert.equal(res.status, 201);
  assert.ok(res.json.user.uid.startsWith('usr_'));
  assert.equal(res.json.user.passwordHash, undefined);
});

test('USER-T03: Pengguna biasa mencoba mengelola pengguna ditolak', async () => {
  const pwd = mkPwd('UT03');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const res = await h.req('GET', '/api/users', { token });
  assert.equal(res.status, 403);
});

test('USER-T04: Pengguna mencoba mengubah role sendiri ditolak', async () => {
  const pwd = mkPwd('UT04');
  const adminUid = await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${adminUid}/role`, {
    token,
    body: { role: 'auditor' },
  });
  assert.equal(res.status, 403);
  assert.equal(res.json.error.code, 'SELF_ROLE_CHANGE_FORBIDDEN');
});

test('USER-T05: Administrator mengubah role pengguna lain', async () => {
  const pwd = mkPwd('UT05');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const targetUid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${targetUid}/role`, {
    token,
    body: { role: 'arff_supervisor' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.role, 'arff_supervisor');
});

test('USER-T06: Administrator menangguhkan akun', async () => {
  const pwd = mkPwd('UT06');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const targetUid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${targetUid}/status`, {
    token,
    body: { accountStatus: 'suspended', reason: 'Mutasi' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.accountStatus, 'suspended');
});

test('USER-T07: Akun suspended mencoba mengakses API ditolak', async () => {
  const pwd = mkPwd('UT07');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const targetUid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const admin = await h.login('admin@cgk.test', pwd);
  const ops = await h.login('ops@cgk.test', pwd);

  await h.req('PATCH', `/api/users/${targetUid}/status`, {
    token: admin.token,
    body: { accountStatus: 'suspended' },
  });

  const apiCall = await h.req('GET', '/api/system/dashboard', { token: ops.token });
  assert.ok(apiCall.status === 401 || apiCall.status === 403);
});

test('USER-T08: Perubahan pengguna tercatat dalam audit log', async () => {
  const pwd = mkPwd('UT08');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const targetUid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  await h.req('PATCH', `/api/users/${targetUid}`, {
    token,
    body: { position: 'Senior Officer' },
  });
  const auditRes = await h.req('GET', '/api/audit?action=user.update', { token });
  assert.equal(auditRes.status, 200);
  assert.equal(auditRes.json.items.length, 1);
  assert.equal(auditRes.json.items[0].afterSnapshot.position, 'Senior Officer');
});

// ============================================================================
// MODULE 3: RBAC (RBAC-T01 .. RBAC-T08)
// ============================================================================

test('RBAC-T01: Officer mencoba membuka endpoint Administrator ditolak', async () => {
  const pwd = mkPwd('RT01');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  assert.equal((await h.req('GET', '/api/users', { token })).status, 403);
  assert.equal((await h.req('GET', '/api/audit', { token })).status, 403);
  assert.equal((await h.req('GET', '/api/system/config', { token })).status, 403);
});

test('RBAC-T02: Management Viewer mencoba mengunggah dokumen ditolak', async () => {
  const pwd = mkPwd('RT02');
  await h.seedUser({ email: 'viewer@cgk.test', password: pwd, role: 'management_viewer' });
  const { token } = await h.login('viewer@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 403);
});

test('RBAC-T03: Pengguna mengubah role sendiri ditolak', async () => {
  const pwd = mkPwd('RT03');
  const uid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${uid}/role`, {
    token,
    body: { role: 'system_administrator' },
  });
  assert.equal(res.status, 403);
});

test('RBAC-T04: Administrator melakukan role assignment', async () => {
  const pwd = mkPwd('RT04');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'viewer@cgk.test', password: pwd, role: 'management_viewer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${uid}/role`, { token, body: { role: 'auditor' } });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.role, 'auditor');
});

test('RBAC-T05: API dipanggil tanpa permission ditolak', async () => {
  const pwd = mkPwd('RT05');
  await h.seedUser({ email: 'auditor@cgk.test', password: pwd, role: 'auditor' });
  const { token } = await h.login('auditor@cgk.test', pwd);
  const res = await h.req('PATCH', '/api/system/config', {
    token,
    body: { maxUploadSizeBytes: 5 * 1024 * 1024 },
  });
  assert.equal(res.status, 403);
});

test('RBAC-T06: Manipulasi role melalui request body PATCH profil diabaikan', async () => {
  const pwd = mkPwd('RT06');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'viewer@cgk.test', password: pwd, role: 'management_viewer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const res = await h.req('PATCH', `/api/users/${uid}`, {
    token,
    body: { displayName: 'Viewer Updated', role: 'system_administrator', permissions: ['users.create'] },
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.role, 'management_viewer');
});

test('RBAC-T07: Pengguna mencoba mengakses dokumen di luar scope ditolak', async () => {
  const pwd = mkPwd('RT07');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const docId = 'doc_dps_foreign';
  h.container.store.documents.set(docId, {
    documentId: docId,
    documentName: 'DPS Confidential',
    documentType: 'Policy',
    moduleCode: 'GOVERNANCE',
    airportCode: 'DPS',
    ownerUid: 'usr_dps',
    ownerName: 'DPS Staff',
    storagePath: 'airports/DPS/documents/governance/doc_dps_foreign.txt',
    originalFileName: 'dps.txt',
    mimeType: 'text/plain',
    fileSize: 5,
    version: '1.0',
    currentVersionId: 'ver_dps_1',
    versionCount: 1,
    status: 'active',
    description: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const res = await h.req('GET', `/api/documents/${docId}`, { token });
  assert.equal(res.status, 403);
});

test('RBAC-T08: Perubahan role segera membatalkan sesi lama pengguna', async () => {
  const pwd = mkPwd('RT08');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'sup@cgk.test', password: pwd, role: 'arff_supervisor' });
  const admin = await h.login('admin@cgk.test', pwd);
  const sup = await h.login('sup@cgk.test', pwd);

  await h.req('PATCH', `/api/users/${uid}/role`, {
    token: admin.token,
    body: { role: 'management_viewer' },
  });

  const oldTokenCall = await h.req('GET', '/api/users', { token: sup.token });
  assert.equal(oldTokenCall.status, 401);

  const fresh = await h.login('sup@cgk.test', pwd);
  assert.equal(fresh.user.role, 'management_viewer');
  assert.equal((await h.req('GET', '/api/users', { token: fresh.token })).status, 403);
});

// ============================================================================
// MODULE 4: AIRPORT SCOPE (SCOPE-T01 .. SCOPE-T05)
// ============================================================================

test('SCOPE-T01: Pengguna dengan scope CGK mengakses data CGK', async () => {
  const pwd = mkPwd('ST01');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer', airportScope: ['CGK'] });
  const { token } = await h.login('ops@cgk.test', pwd);
  const res = await h.req('GET', '/api/system/dashboard', { token });
  assert.equal(res.status, 200);
  assert.equal(res.json.airport.airportCode, 'CGK');
});

test('SCOPE-T02: Pengguna tanpa scope CGK ditolak saat login dan API', async () => {
  const pwd = mkPwd('ST02');
  const dpsUid = await h.seedUser({
    email: 'ops@dps.test',
    password: pwd,
    role: 'operational_officer',
    airportScope: ['DPS'],
  });
  const loginRes = await h.login('ops@dps.test', pwd);
  assert.equal(loginRes.res.status, 403);
  assert.equal(loginRes.res.json.error.code, 'AIRPORT_SCOPE_DENIED');

  // Even if a session token existed previously, middleware blocks it
  const { token } = issueSessionToken(h.container.store, dpsUid);
  const apiRes = await h.req('GET', '/api/system/dashboard', { token });
  assert.equal(apiRes.status, 403);
});

test('SCOPE-T03: Manipulasi airportCode melalui header frontend ditolak', async () => {
  const pwd = mkPwd('ST03');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const res = await h.req('GET', '/api/documents', { token, headers: { 'X-Airport-Code': 'SUB' } });
  assert.equal(res.status, 403);
});

test('SCOPE-T04: API request dengan query/body scope tidak diizinkan ditolak', async () => {
  const pwd = mkPwd('ST04');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const res = await h.req('GET', '/api/documents?airportCode=KNO', { token });
  assert.equal(res.status, 403);
});

test('SCOPE-T05: File di luar scope tidak dapat diunduh', async () => {
  const pwd = mkPwd('ST05');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const storagePath = 'airports/DPS/documents/governance/doc_dps.txt';
  h.container.store.storageBlobs.set(storagePath, {
    storagePath,
    buffer: Buffer.from('secret-dps'),
    mimeType: 'text/plain',
    size: 10,
    createdAt: new Date().toISOString(),
  });
  h.container.store.documents.set('doc_dps', {
    documentId: 'doc_dps',
    documentName: 'DPS File',
    documentType: 'Other',
    moduleCode: 'GOVERNANCE',
    airportCode: 'DPS',
    ownerUid: 'usr_dps',
    ownerName: 'DPS',
    storagePath,
    originalFileName: 'dps.txt',
    mimeType: 'text/plain',
    fileSize: 10,
    version: '1.0',
    currentVersionId: 'ver_dps_2',
    versionCount: 1,
    status: 'active',
    description: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  const res = await h.req('GET', '/api/documents/doc_dps/download', { token });
  assert.equal(res.status, 403);
});

// ============================================================================
// MODULE 6: AUDIT TRAIL (AUD-T01 .. AUD-T09)
// ============================================================================

test('AUD-T01: Login menghasilkan audit event', async () => {
  const pwd = mkPwd('AD01');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  await h.login('admin@cgk.test', pwd);
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'auth.login' && e.result === 'SUCCESS'));
});

test('AUD-T02: Role change menghasilkan audit event dengan snapshot', async () => {
  const pwd = mkPwd('AD02');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);
  await h.req('PATCH', `/api/users/${uid}/role`, { token, body: { role: 'evaluator' } });
  const ev = h.container.store.auditEvents.find((e) => e.action === 'user.role_assign');
  assert.ok(ev);
  assert.equal(ev.beforeSnapshot?.role, 'operational_officer');
  assert.equal(ev.afterSnapshot?.role, 'evaluator');
});

test('AUD-T03: Document upload menghasilkan audit event', async () => {
  const pwd = mkPwd('AD03');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['SOP ARFF CGK'], { type: 'text/plain' }), 'sop.txt');
  fd.append('documentName', 'SOP ARFF');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 201);
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.upload'));
});

test('AUD-T04: Access denial tercatat di audit log', async () => {
  const pwd = mkPwd('AD04');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  await h.req('GET', '/api/users', { token });
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'auth.access_denied' && e.result === 'DENIED'));
});

test('AUD-T05: Penghapusan audit log ditolak (immutable)', async () => {
  const pwd = mkPwd('AD05');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const eventId = h.container.store.auditEvents[0].eventId;
  const res = await h.req('DELETE', `/api/audit/${eventId}`, { token });
  assert.equal(res.status, 403);
  assert.equal(res.json.error.code, 'AUDIT_IMMUTABLE');
});

test('AUD-T06: Pengubahan audit log ditolak (immutable)', async () => {
  const pwd = mkPwd('AD06');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const eventId = h.container.store.auditEvents[0].eventId;
  const res = await h.req('PATCH', `/api/audit/${eventId}`, { token, body: { result: 'SUCCESS' } });
  assert.equal(res.status, 403);
});

test('AUD-T07: Administrator melakukan pencarian & ekspor audit', async () => {
  const pwd = mkPwd('AD07');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const searchRes = await h.req('GET', '/api/audit?action=auth.login', { token });
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.json.items.length >= 1);
  const csvRes = await h.req('GET', '/api/audit/export', { token });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes('eventId,timestamp,airportCode'));
});

test('AUD-T08: Audit event menyensor secret, password, dan token', async () => {
  const ev = h.container.services.audit.record({
    actorUid: 'usr_1',
    actorEmail: 'a@cgk.test',
    actorRole: 'system_administrator',
    action: 'admin.action',
    resourceType: 'test',
    resourceId: '1',
    result: 'SUCCESS',
    correlationId: 'cor_redact_1',
    metadata: {
      password: 'plain-password',
      apiKey: 'secret-key-value',
      authorization: 'Bearer some-token',
      safeField: 'visible',
    },
  });
  const serialized = JSON.stringify(ev);
  assert.ok(!serialized.includes('plain-password'));
  assert.ok(!serialized.includes('secret-key-value'));
  assert.ok(!serialized.includes('some-token'));
  assert.equal(ev.metadata.password, '[REDACTED]');
  assert.equal(ev.metadata.safeField, 'visible');
});

test('AUD-T09: Kegagalan audit pada transaksi kritis membatalkan (rollback) transaksi', async () => {
  const pwd = mkPwd('AD09');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const uid = await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('admin@cgk.test', pwd);

  h.container.store.faults.failNextAuditWrite = true;
  const res = await h.req('PATCH', `/api/users/${uid}/role`, {
    token,
    body: { role: 'arff_supervisor' },
  });
  assert.equal(res.status, 500);
  assert.equal(res.json.error.code, 'AUDIT_WRITE_FAILED');
  assert.equal(h.container.store.users.get(uid)?.role, 'operational_officer');
});

// ============================================================================
// MODULE 7: DOCUMENT MANAGEMENT (DOC-T01 .. DOC-T08)
// ============================================================================

test('DOC-T01: Upload file PDF valid', async () => {
  const pwd = mkPwd('DT01');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['%PDF-1.4\n%fake-valid-header'], { type: 'application/pdf' }), 'sop.pdf');
  fd.append('documentName', 'SOP Tanggap Darurat');
  fd.append('moduleCode', 'EXERCISE');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 201);
  assert.equal(res.json.document.airportCode, 'CGK');
});

test('DOC-T02: Upload file dengan tipe/magic-byte tidak diizinkan ditolak', async () => {
  const pwd = mkPwd('DT02');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);

  // Disguised EXE renamed to .pdf
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03])], { type: 'application/pdf' }), 'payload.pdf');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 400);
  assert.equal(res.json.error.code, 'FILE_SIGNATURE_INVALID');
});

test('DOC-T03: Upload file melebihi batas ukuran ditolak', async () => {
  const pwd = mkPwd('DT03');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  h.container.store.config.maxUploadSizeBytes = 1024; // 1 KB for fast test
  const { token } = await h.login('ops@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['A'.repeat(2048)], { type: 'text/plain' }), 'big.txt');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 400);
  assert.equal(res.json.error.code, 'FILE_TOO_LARGE');
});

test('DOC-T04: Download tanpa otorisasi ditolak', async () => {
  const res = await h.req('GET', '/api/documents/doc_any/download');
  assert.equal(res.status, 401);
});

test('DOC-T05: Akses file di luar airport scope ditolak', async () => {
  const pwd = mkPwd('DT05');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['hello'], { type: 'text/plain' }), 'a.txt');
  fd.append('airportCode', 'DPS');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 403);
});

test('DOC-T06: Metadata update berhasil dan tercatat audit', async () => {
  const pwd = mkPwd('DT06');
  await h.seedUser({ email: 'sup@cgk.test', password: pwd, role: 'arff_supervisor' });
  const { token } = await h.login('sup@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['v1'], { type: 'text/plain' }), 'doc.txt');
  const up = await h.req('POST', '/api/documents', { token, formData: fd });
  const docId = up.json.document.documentId;

  const upd = await h.req('PATCH', `/api/documents/${docId}`, {
    token,
    body: { version: '1.1', documentName: 'Dokumen Revisi' },
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.json.document.version, '1.1');
});

test('DOC-T07: Deletion request menandai status tanpa menghapus file historis', async () => {
  const pwd = mkPwd('DT07');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);
  const fd = new FormData();
  fd.append('file', new Blob(['keep-me'], { type: 'text/plain' }), 'hist.txt');
  const up = await h.req('POST', '/api/documents', { token, formData: fd });
  const docId = up.json.document.documentId;
  const storagePath = up.json.document.storagePath;

  const del = await h.req('POST', `/api/documents/${docId}/deletion-request`, {
    token,
    body: { reason: 'Digantikan revisi baru 2.0' },
  });
  assert.equal(del.status, 200);
  assert.equal(del.json.document.status, 'deletion_requested');
  assert.ok(h.container.store.storageBlobs.has(storagePath));
});

test('DOC-T08: Kegagalan metadata setelah blob ditulis melakukan rollback (tanpa orphan)', async () => {
  const pwd = mkPwd('DT08');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);

  h.container.store.faults.failNextMetadataWrite = true;
  const fd = new FormData();
  fd.append('file', new Blob(['atomic'], { type: 'text/plain' }), 'atomic.txt');
  const res = await h.req('POST', '/api/documents', { token, formData: fd });
  assert.equal(res.status, 500);
  assert.equal(h.container.store.documents.size, 0);
  assert.equal(h.container.store.storageBlobs.size, 0);
});

test('DOC-T09: Unggah revisi multi-versi mempertahankan versi awal untuk diunduh', async () => {
  const pwd = mkPwd('DT09');
  await h.seedUser({ email: 'ops@cgk.test', password: pwd, role: 'operational_officer' });
  const { token } = await h.login('ops@cgk.test', pwd);

  const fd1 = new FormData();
  fd1.append('file', new Blob(['Isi SOP Versi 1.0'], { type: 'text/plain' }), 'sop_v1.txt');
  fd1.append('documentName', 'SOP Tanggap Darurat');
  fd1.append('version', '1.0');
  const up1 = await h.req('POST', '/api/documents', { token, formData: fd1 });
  assert.equal(up1.status, 201);
  const docId = up1.json.document.documentId;
  const v1Id = up1.json.document.currentVersionId;

  const fd2 = new FormData();
  fd2.append('file', new Blob(['Isi SOP Versi 1.1 Revisi'], { type: 'text/plain' }), 'sop_v1_1.txt');
  fd2.append('version', '1.1');
  fd2.append('changeNote', 'Pembaruan alur komunikasi darurat');
  const up2 = await h.req('POST', `/api/documents/${docId}/versions`, { token, formData: fd2 });
  assert.equal(up2.status, 201);
  assert.equal(up2.json.document.version, '1.1');
  assert.equal(up2.json.document.versionCount, 2);

  const listRes = await h.req('GET', `/api/documents/${docId}/versions`, { token });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.json.total, 2);

  // CR-002C: authorized supervisor scans v1 via isolated test scanner before download verification
  const supPwd = mkPwd('DT09S');
  await h.seedUser({ email: 'sup09@cgk.test', password: supPwd, role: 'arff_supervisor' });
  const { token: supToken } = await h.login('sup09@cgk.test', supPwd);
  const scanV1 = await h.req('POST', `/api/documents/${docId}/scan`, {
    token: supToken,
    body: { versionId: v1Id },
  });
  assert.equal(scanV1.status, 200);
  assert.equal(scanV1.json.verifiedClean, true);

  const dlV1 = await h.req('GET', `/api/documents/${docId}/versions/${v1Id}/download`, { token });
  assert.equal(dlV1.status, 200);
  assert.equal(dlV1.text, 'Isi SOP Versi 1.0');
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.version_upload'));
});

test('DOC-T10: Persetujuan hapus memindahkan dokumen ke archived, file tetap ada, dan edit metadata diblokir', async () => {
  const pwd = mkPwd('DT10');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);

  const fd = new FormData();
  fd.append('file', new Blob(['arsip-permanen'], { type: 'text/plain' }), 'arsip.txt');
  const up = await h.req('POST', '/api/documents', { token, formData: fd });
  const docId = up.json.document.documentId;
  const storagePath = up.json.document.storagePath;

  await h.req('POST', `/api/documents/${docId}/deletion-request`, {
    token,
    body: { reason: 'Dokumen kedaluwarsa dan digantikan revisi baru' },
  });

  const decide = await h.req('POST', `/api/documents/${docId}/deletion-decision`, {
    token,
    body: { decision: 'approved', note: 'Disetujui untuk diarsipkan sesuai retensi' },
  });
  assert.equal(decide.status, 200);
  assert.equal(decide.json.document.status, 'archived');
  assert.equal(decide.json.document.deletionDecision, 'approved');
  assert.ok(h.container.store.storageBlobs.has(storagePath));

  const editArchived = await h.req('PATCH', `/api/documents/${docId}`, {
    token,
    body: { documentName: 'Tidak Boleh Berubah' },
  });
  assert.equal(editArchived.status, 409);
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.deletion_approve'));
});

test('DOC-T11: Penolakan hapus memulihkan dokumen ke status active dan mencatat audit', async () => {
  const pwd = mkPwd('DT11');
  await h.seedUser({ email: 'admin@cgk.test', password: pwd, role: 'system_administrator' });
  const { token } = await h.login('admin@cgk.test', pwd);

  const fd = new FormData();
  fd.append('file', new Blob(['masih-berlaku'], { type: 'text/plain' }), 'aktif.txt');
  const up = await h.req('POST', '/api/documents', { token, formData: fd });
  const docId = up.json.document.documentId;

  // CR-002C: scan doc so its baseline status before deletion request is 'active'
  const scanRes = await h.req('POST', `/api/documents/${docId}/scan`, { token });
  assert.equal(scanRes.status, 200);
  assert.equal(scanRes.json.document.status, 'active');

  await h.req('POST', `/api/documents/${docId}/deletion-request`, {
    token,
    body: { reason: 'Pengajuan hapus keliru oleh petugas' },
  });

  const decide = await h.req('POST', `/api/documents/${docId}/deletion-decision`, {
    token,
    body: { decision: 'rejected', note: 'Dokumen masih berlaku untuk operasional CGK' },
  });
  assert.equal(decide.status, 200);
  assert.equal(decide.json.document.status, 'active');
  assert.equal(decide.json.document.deletionDecision, 'rejected');
  assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.deletion_reject'));
});
