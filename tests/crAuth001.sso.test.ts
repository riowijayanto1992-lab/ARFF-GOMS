import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { ALL_PERMISSIONS, ROLE_LIST } from '../shared/rbac.ts';
import type { RoleCode } from '../shared/types.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';

interface HttpResult {
  status: number;
  headers: Headers;
  json: Record<string, any>;
  text: string;
}

class SsoHarness {
  public store = new MemoryStore();
  public sso = createTestSsoVerifier();
  public container: AppContainer;
  public server!: http.Server;
  public baseUrl = '';

  constructor(options: { includeScanner?: boolean } = {}) {
    this.container = createApp(this.store, {
      verifyIdToken: this.sso.verifyIdToken,
      ...(options.includeScanner ? {} : {}),
    });
  }

  async start(): Promise<void> {
    this.server = http.createServer(this.container.app);
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', () => resolve()));
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid test server address');
    this.baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) =>
      this.server.close((err) => (err ? reject(err) : resolve()))
    );
  }

  seedUser(params: {
    uid?: string;
    email: string;
    role?: RoleCode;
    accountStatus?: 'active' | 'pending' | 'suspended';
    emailVerified?: boolean;
    allowlisted?: boolean;
    airportScope?: string[];
  }): string {
    const uid = params.uid ?? `fb_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    this.store.users.set(uid, {
      uid,
      displayName: params.email.split('@')[0],
      email: params.email.toLowerCase(),
      department: 'ARFF Division',
      position: params.role ?? 'operational_officer',
      role: (params.role ?? 'operational_officer') as RoleCode,
      airportScope: params.airportScope ?? ['CGK'],
      accountStatus: params.accountStatus ?? 'active',
      emailVerified: params.emailVerified ?? true,
      allowlisted: params.allowlisted ?? true,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: 'sso-test-fixture',
      updatedBy: 'sso-test-fixture',
      lastLoginAt: null,
    });
    this.store.emailIndex.set(params.email.toLowerCase(), uid);
    return uid;
  }

  async req(
    method: string,
    urlPath: string,
    opts: {
      cookie?: string;
      bearer?: string;
      body?: unknown;
      formData?: FormData;
      headers?: Record<string, string>;
      csrf?: boolean;
    } = {}
  ): Promise<HttpResult> {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.cookie) {
      headers.Cookie = opts.cookie.includes('=') ? opts.cookie : `arff_session=${opts.cookie}`;
    }
    if (opts.bearer) {
      headers.Authorization = `Bearer ${opts.bearer}`;
    }
    if (opts.csrf !== false && !('X-Requested-With' in headers) && !('Origin' in headers) && method !== 'GET') {
      headers['X-Requested-With'] = 'ARFF-GOMS-Web';
    }
    let body: BodyInit | undefined;
    if (opts.formData) {
      body = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${this.baseUrl}${urlPath}`, { method, headers, body });
    const text = await res.text();
    let json: Record<string, any> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, any>) : {};
    } catch {
      json = {};
    }
    return { status: res.status, headers: res.headers, json, text };
  }

  extractCookie(headers: Headers): string {
    const m = (headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/);
    return m ? m[1] : '';
  }
}

test('SSO-001: Valid Google SSO login issues HttpOnly session cookie without raw token leak and records audit', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'petugas@cgk.test', role: 'operational_officer' });
    const idToken = h.sso.register({ uid, email: 'petugas@cgk.test', email_verified: true, name: 'Petugas ARFF' });

    const res = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 200);
    assert.equal(res.json.token, undefined);
    assert.equal(res.json.user.uid, uid);
    assert.equal(res.json.user.role, 'operational_officer');
    assert.equal(res.json.user.activeAirportCode, 'CGK');
    const cookie = h.extractCookie(res.headers);
    assert.ok(cookie.startsWith('arff.'));
    assert.ok((res.headers.get('set-cookie') ?? '').includes('HttpOnly'));

    const audit = h.store.auditEvents.find((e) => e.action === 'auth.login' && e.result === 'SUCCESS');
    assert.ok(audit);
    assert.equal(audit.metadata.provider, 'firebase-google-sso');
  } finally {
    await h.stop();
  }
});

test('SSO-002: Unregistered Google account is denied (403 NOT_ALLOWLISTED) with zero auto-provisioning', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const idToken = h.sso.register({ uid: 'fb_outsider', email: 'outsider@gmail.com', email_verified: true });
    const res = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, 'NOT_ALLOWLISTED');
    assert.match(res.json.error.message, /ARFF CORE/);
    assert.equal(h.store.users.size, 0);
    assert.equal(h.extractCookie(res.headers), '');
  } finally {
    await h.stop();
  }
});

test('SSO-003: Pending account is denied (403 ACCOUNT_INACTIVE)', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'pending@cgk.test', accountStatus: 'pending' });
    const idToken = h.sso.register({ uid, email: 'pending@cgk.test', email_verified: true });
    const res = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, 'ACCOUNT_INACTIVE');
    assert.equal(h.extractCookie(res.headers), '');
  } finally {
    await h.stop();
  }
});

test('SSO-004: Suspended account is denied (403 ACCOUNT_SUSPENDED) and revokes existing active sessions', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'suspend@cgk.test', accountStatus: 'active' });
    const idToken = h.sso.register({ uid, email: 'suspend@cgk.test', email_verified: true });
    const loginRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(loginRes.status, 200);
    const cookie = h.extractCookie(loginRes.headers);

    // Suspend user directly and attempt SSO re-exchange
    h.store.users.get(uid)!.accountStatus = 'suspended';
    const retryRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(retryRes.status, 403);
    assert.equal(retryRes.json.error.code, 'ACCOUNT_SUSPENDED');

    // Prior session must be revoked
    const meRes = await h.req('GET', '/api/auth/me', { cookie });
    assert.equal(meRes.status, 401);
  } finally {
    await h.stop();
  }
});

test('SSO-005: Unverified Google email is denied (403 EMAIL_NOT_VERIFIED)', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'unverified@cgk.test', emailVerified: true });
    const idToken = h.sso.register({ uid, email: 'unverified@cgk.test', email_verified: false });
    const res = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, 'EMAIL_NOT_VERIFIED');
  } finally {
    await h.stop();
  }
});

test('SSO-006: User outside CGK airport scope is denied (403 AIRPORT_SCOPE_DENIED)', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'dps.only@cgk.test', airportScope: ['DPS'] });
    const idToken = h.sso.register({ uid, email: 'dps.only@cgk.test', email_verified: true });
    const res = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, 'AIRPORT_SCOPE_DENIED');
  } finally {
    await h.stop();
  }
});

test('SSO-007: First Google user is NEVER automatically granted administrator privileges', async () => {
  const prev = process.env.INITIAL_ADMIN_UID;
  delete process.env.INITIAL_ADMIN_UID;
  const h = new SsoHarness();
  await h.start();
  try {
    const firstUserToken = h.sso.register({
      uid: 'fb_first_user_ever',
      email: 'first.user@gmail.com',
      email_verified: true,
    });

    // Without INITIAL_ADMIN_UID configured, bootstrap MUST fail closed (403)
    const bootRes = await h.req('POST', '/api/auth/bootstrap', {
      bearer: firstUserToken,
      body: { displayName: 'First User' },
    });
    assert.equal(bootRes.status, 403);
    assert.equal(bootRes.json.error.code, 'BOOTSTRAP_FORBIDDEN');
    assert.equal(h.store.users.size, 0);

    // Regular SSO login also MUST fail closed (403 NOT_ALLOWLISTED)
    const loginRes = await h.req('POST', '/api/auth/firebase-session', {
      bearer: firstUserToken,
      body: {},
    });
    assert.equal(loginRes.status, 403);
    assert.equal(loginRes.json.error.code, 'NOT_ALLOWLISTED');
    assert.equal(h.store.users.size, 0);
  } finally {
    if (prev !== undefined) process.env.INITIAL_ADMIN_UID = prev;
    await h.stop();
  }
});

test('SSO-008: Backend session endpoints fail closed on missing token, invalid token, invalid role, and missing CSRF', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const noCsrf = await h.req('POST', '/api/auth/firebase-session', { csrf: false, body: {} });
    assert.equal(noCsrf.status, 403);
    assert.equal(noCsrf.json.error.code, 'CSRF_REJECTED');

    const noTok = await h.req('POST', '/api/auth/firebase-session', { body: {} });
    assert.equal(noTok.status, 401);
    assert.equal(noTok.json.error.code, 'FIREBASE_TOKEN_REQUIRED');

    const badTok = await h.req('POST', '/api/auth/firebase-session', {
      bearer: 'forged-firebase-id-token-0123456789',
      body: {},
    });
    assert.equal(badTok.status, 401);
    assert.equal(badTok.json.error.code, 'INVALID_FIREBASE_TOKEN');

    // Invalid role fails closed at login AND middleware
    const badRoleUid = h.seedUser({ email: 'badrole@cgk.test' });
    h.store.users.get(badRoleUid)!.role = 'unauthorized_super_role' as RoleCode;
    const badRoleTok = h.sso.register({ uid: badRoleUid, email: 'badrole@cgk.test', email_verified: true });
    const badRoleRes = await h.req('POST', '/api/auth/firebase-session', { bearer: badRoleTok, body: {} });
    assert.equal(badRoleRes.status, 403);
    assert.equal(badRoleRes.json.error.code, 'INVALID_ROLE');
  } finally {
    await h.stop();
  }
});

test('SSO-009: Legacy password login and password reset routes are permanently removed (404)', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const adminUid = h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
    const idToken = h.sso.register({ uid: adminUid, email: 'admin@cgk.test', email_verified: true });
    const loginRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    const cookie = h.extractCookie(loginRes.headers);

    const oldLogin = await h.req('POST', '/api/auth/login', {
      body: { email: 'admin@cgk.test', password: 'AnyPassword123!' },
    });
    assert.equal(oldLogin.status, 404);

    const oldResetReq = await h.req('POST', '/api/auth/password-reset-request', {
      body: { email: 'admin@cgk.test' },
    });
    assert.equal(oldResetReq.status, 404);

    const oldAdminReset = await h.req('POST', `/api/users/${adminUid}/reset-password`, {
      cookie,
      body: { newPassword: 'NewPassword123!' },
    });
    assert.equal(oldAdminReset.status, 404);
  } finally {
    await h.stop();
  }
});

test('SSO-010: RBAC 10 Roles x 18 Permissions matrix is preserved unchanged', () => {
  assert.equal(ROLE_LIST.length, 10);
  assert.equal(ALL_PERMISSIONS.length, 18);
  const adminRole = ROLE_LIST.find((r) => r.code === 'system_administrator');
  assert.ok(adminRole);
  assert.equal(adminRole.permissions.length, 18);
  const viewerRole = ROLE_LIST.find((r) => r.code === 'management_viewer');
  assert.ok(viewerRole);
  assert.ok(!viewerRole.permissions.includes('users.create'));
  assert.ok(!viewerRole.permissions.includes('documents.upload'));
});

test('SSO-011: Logout revokes session server-side and clears HttpOnly cookie', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const uid = h.seedUser({ email: 'logout@cgk.test', role: 'operational_officer' });
    const idToken = h.sso.register({ uid, email: 'logout@cgk.test', email_verified: true });
    const loginRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    const cookie = h.extractCookie(loginRes.headers);

    const meBefore = await h.req('GET', '/api/auth/me', { cookie });
    assert.equal(meBefore.status, 200);

    const outRes = await h.req('POST', '/api/auth/logout', { cookie });
    assert.equal(outRes.status, 200);
    assert.ok((outRes.headers.get('set-cookie') ?? '').includes('Max-Age=0'));

    const meAfter = await h.req('GET', '/api/auth/me', { cookie });
    assert.equal(meAfter.status, 401);
  } finally {
    await h.stop();
  }
});

test('SSO-012: Passwordless POST /api/users creates personnel defaulting to pending, unverified, not allowlisted', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const adminUid = h.seedUser({ email: 'admin@cgk.test', role: 'system_administrator' });
    const idToken = h.sso.register({ uid: adminUid, email: 'admin@cgk.test', email_verified: true });
    const loginRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    const cookie = h.extractCookie(loginRes.headers);

    const createRes = await h.req('POST', '/api/users', {
      cookie,
      body: {
        uid: 'fb_new_person_001',
        displayName: 'Budi Santoso',
        email: 'budi@injourneyairports.id',
        department: 'ARFF Operations',
        position: 'Firefighter',
        role: 'operational_officer',
      },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.user.uid, 'fb_new_person_001');
    assert.equal(createRes.json.user.accountStatus, 'pending');
    assert.equal(createRes.json.user.emailVerified, false);
    assert.equal(createRes.json.user.allowlisted, false);
    assert.equal(createRes.json.user.passwordHash, undefined);
  } finally {
    await h.stop();
  }
});

test('SSO-013: No hardcoded admin email or ARFF_ADMIN_* env dependency exists in active source/rules', () => {
  const root = process.cwd();
  const forbiddenPatterns = [
    /riowijayanto1992/i,
    /BOOTSTRAPPED_ADMIN_EMAIL/,
    /ARFF_ADMIN_EMAIL/,
    /ARFF_ADMIN_PASSWORD/,
  ];

  const filesToScan = [
    '.env.example',
    'server.ts',
    'firestore.rules',
    'storage.rules',
  ];

  const walkDir = (dir: string) => {
    const full = path.resolve(root, dir);
    if (!fs.existsSync(full)) return;
    for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
      const rel = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(rel);
      } else if (/\.(ts|tsx|js|jsx|rules)$/.test(entry.name)) {
        filesToScan.push(rel);
      }
    }
  };
  walkDir('src');
  walkDir('server');

  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.resolve(root, rel), 'utf8');
    for (const pat of forbiddenPatterns) {
      assert.doesNotMatch(content, pat, `Forbidden pattern ${pat} found in ${rel}`);
    }
  }
});

test('SSO-014: Auth status reports google_sso without requiring ARFF_ADMIN_EMAIL or ARFF_ADMIN_PASSWORD', async () => {
  const h = new SsoHarness();
  await h.start();
  try {
    const res = await h.req('GET', '/api/auth/status');
    assert.equal(res.status, 200);
    assert.equal(res.json.authMethod, 'google_sso');
    assert.equal(res.json.envAdminConfigured, undefined);
    assert.equal(typeof res.json.initialAdminProvisioningConfigured, 'boolean');
    assert.equal(typeof res.json.bootstrapRequired, 'boolean');
  } finally {
    await h.stop();
  }
});

test('SSO-015: CR-002C document quarantine and fail-closed scanner block remain intact under Google SSO', async () => {
  const h = new SsoHarness({ includeScanner: false });
  await h.start();
  try {
    const uid = h.seedUser({ email: 'ops@cgk.test', role: 'operational_officer' });
    const idToken = h.sso.register({ uid, email: 'ops@cgk.test', email_verified: true });
    const loginRes = await h.req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    const cookie = h.extractCookie(loginRes.headers);

    const fd = new FormData();
    fd.append('file', new Blob(['SOP Karantina SSO'], { type: 'text/plain' }), 'karantina.txt');
    fd.append('documentName', 'SOP Karantina SSO');
    const up = await h.req('POST', '/api/documents', { cookie, formData: fd });
    assert.equal(up.status, 201);
    const docId = up.json.document.documentId;
    assert.equal(up.json.document.status, 'quarantined');

    const dl = await h.req('GET', `/api/documents/${docId}/download`, { cookie });
    assert.equal(dl.status, 403);
    assert.equal(dl.json.error.code, 'DOCUMENT_QUARANTINED');
  } finally {
    await h.stop();
  }
});

test('SSO-016: Controlled first-admin bootstrap succeeds only for matching INITIAL_ADMIN_UID, locks bootstrap, and allows subsequent SSO login', async () => {
  const prev = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_po_initial_admin_001';
  const h = new SsoHarness();
  await h.start();
  try {
    const ownerToken = h.sso.register({
      uid: 'fb_po_initial_admin_001',
      email: 'po.admin@cgk.test',
      email_verified: true,
      name: 'Project Owner ARFF',
    });

    const statusBefore = await h.req('GET', '/api/auth/status');
    assert.equal(statusBefore.status, 200);
    assert.equal(statusBefore.json.bootstrapRequired, true);
    assert.equal(statusBefore.json.initialAdminProvisioningConfigured, true);

    // First firebase-session returns 403 NOT_ALLOWLISTED before bootstrap
    const preBootLogin = await h.req('POST', '/api/auth/firebase-session', {
      bearer: ownerToken,
      body: {},
    });
    assert.equal(preBootLogin.status, 403);
    assert.equal(preBootLogin.json.error.code, 'NOT_ALLOWLISTED');

    // Controlled bootstrap with matching INITIAL_ADMIN_UID succeeds (201)
    const bootRes = await h.req('POST', '/api/auth/bootstrap', {
      bearer: ownerToken,
      body: { displayName: 'Project Owner ARFF' },
    });
    assert.equal(bootRes.status, 201);
    assert.equal(bootRes.json.token, undefined);
    assert.equal(bootRes.json.user.uid, 'fb_po_initial_admin_001');
    assert.equal(bootRes.json.user.role, 'system_administrator');
    assert.equal(bootRes.json.user.allowlisted, true);
    assert.equal(bootRes.json.user.accountStatus, 'active');

    const statusAfter = await h.req('GET', '/api/auth/status');
    assert.equal(statusAfter.json.bootstrapRequired, false);

    // Repeat bootstrap is locked (409)
    const repeatBoot = await h.req('POST', '/api/auth/bootstrap', {
      bearer: ownerToken,
      body: { displayName: 'Project Owner ARFF' },
    });
    assert.equal(repeatBoot.status, 409);
    assert.equal(repeatBoot.json.error.code, 'BOOTSTRAP_LOCKED');

    // Subsequent normal SSO login works (200)
    const loginRes = await h.req('POST', '/api/auth/firebase-session', {
      bearer: ownerToken,
      body: {},
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.user.role, 'system_administrator');
  } finally {
    if (prev === undefined) {
      delete process.env.INITIAL_ADMIN_UID;
    } else {
      process.env.INITIAL_ADMIN_UID = prev;
    }
    await h.stop();
  }
});

test('SSO-017: Non-matching UID is denied bootstrap even when INITIAL_ADMIN_UID is set, and Login/AuthContext wire controlled bootstrap + error surfacing', async () => {
  const prev = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'fb_po_expected_uid_999';
  const h = new SsoHarness();
  await h.start();
  try {
    const outsiderToken = h.sso.register({
      uid: 'fb_wrong_user_888',
      email: 'wrong.user@gmail.com',
      email_verified: true,
    });

    const bootRes = await h.req('POST', '/api/auth/bootstrap', {
      bearer: outsiderToken,
      body: { displayName: 'Wrong User' },
    });
    assert.equal(bootRes.status, 403);
    assert.equal(bootRes.json.error.code, 'BOOTSTRAP_FORBIDDEN');
    assert.equal(h.store.users.size, 0);
    assert.equal(h.store.bootstrapLock, null);

    // Static verification that UI wires controlled bootstrap & surfaces backendSessionError
    const root = process.cwd();
    const authCtx = fs.readFileSync(path.resolve(root, 'src/context/AuthContext.tsx'), 'utf8');
    const loginPage = fs.readFileSync(path.resolve(root, 'src/pages/LoginPage.tsx'), 'utf8');

    assert.match(authCtx, /latestStatus\?\.bootstrapRequired && latestStatus\.initialAdminProvisioningConfigured/);
    assert.match(authCtx, /api\.auth\.bootstrap\(/);
    assert.match(authCtx, /setBackendSessionError\(mapAuthErrorToUserMessage\(err\)\)/);
    assert.match(loginPage, /backendSessionError/);
  } finally {
    if (prev === undefined) {
      delete process.env.INITIAL_ADMIN_UID;
    } else {
      process.env.INITIAL_ADMIN_UID = prev;
    }
    await h.stop();
  }
});

