import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { AppError } from '../server/security/sanitize.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { ALL_PERMISSIONS, ROLE_LIST } from '../shared/rbac.ts';
import type { RoleCode } from '../shared/types.ts';

interface HttpResult {
  status: number;
  headers: Headers;
  json: Record<string, any>;
  text: string;
}

class Cr001Harness {
  public container: AppContainer;
  public server!: http.Server;
  public baseUrl = '';

  private sso = createTestSsoVerifier();

  constructor(tokenMap: Record<string, Partial<DecodedIdToken> | 'INVALID'> = {}) {
    const store = new MemoryStore();
    this.container = createApp(store, {
      verifyIdToken: async (idToken: string): Promise<DecodedIdToken> => {
        if (this.sso.tokenMap.has(idToken)) {
          const claims = await this.sso.verifyIdToken(idToken);
          return {
            aud: 'test-project',
            auth_time: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
            firebase: { identities: {}, sign_in_provider: 'google.com' },
            iat: Math.floor(Date.now() / 1000),
            iss: 'https://securetoken.google.com/test-project',
            sub: claims.uid,
            uid: claims.uid,
            email: claims.email,
            email_verified: claims.email_verified ?? true,
            name: claims.name ?? 'Pengguna Uji CR-001',
          } as DecodedIdToken;
        }
        const entry = tokenMap[idToken];
        if (!entry || entry === 'INVALID') {
          throw new AppError(401, 'INVALID_FIREBASE_TOKEN', 'Token Google Firebase tidak valid.');
        }
        return {
          aud: 'test-project',
          auth_time: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 3600,
          firebase: { identities: {}, sign_in_provider: 'google.com' },
          iat: Math.floor(Date.now() / 1000),
          iss: 'https://securetoken.google.com/test-project',
          sub: entry.uid ?? 'fb-uid-cr001',
          uid: entry.uid ?? 'fb-uid-cr001',
          email: entry.email,
          email_verified: entry.email_verified ?? true,
          name: entry.name ?? 'Pengguna Uji CR-001',
        } as DecodedIdToken;
      },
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

  async seedUser(params: {
    email: string;
    role: RoleCode;
    allowlisted?: boolean;
    accountStatus?: 'active' | 'suspended' | 'pending';
  }): Promise<string> {
    const uid = `usr_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    this.container.store.users.set(uid, {
      uid,
      displayName: params.email.split('@')[0],
      email: params.email.toLowerCase(),
      department: 'ARFF Division',
      position: params.role,
      role: params.role,
      airportScope: ['CGK'],
      accountStatus: params.accountStatus ?? 'active',
      emailVerified: true,
      allowlisted: params.allowlisted ?? true,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: 'cr001-test',
      updatedBy: 'cr001-test',
      lastLoginAt: null,
    });
    this.container.store.emailIndex.set(params.email.toLowerCase(), uid);
    return uid;
  }

  async req(
    method: string,
    urlPath: string,
    options: { token?: string; body?: unknown; headers?: Record<string, string> } = {}
  ): Promise<HttpResult> {
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.token) {
      headers.Cookie = `arff_session=${options.token}`;
      if (!('X-Requested-With' in headers) && !('Origin' in headers)) {
        headers['X-Requested-With'] = 'ARFF-GOMS-Web';
      }
    }
    let body: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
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

  async login(email: string): Promise<string> {
    const existing = this.container.store.findUserByEmail(email.toLowerCase());
    const idToken = this.sso.register({
      uid: existing?.uid ?? `fb_${crypto.randomUUID()}`,
      email: email.toLowerCase(),
      email_verified: true,
      name: existing?.displayName ?? email.split('@')[0],
    });
    const res = await this.req('POST', '/api/auth/firebase-session', {
      headers: {
        'X-Requested-With': 'ARFF-GOMS-Web',
        Authorization: `Bearer ${idToken}`,
      },
      body: {},
    });
    assert.equal(res.status, 200, `Login gagal untuk ${email}: ${res.text}`);
    const match = (res.headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/);
    assert.ok(match && match[1], 'Session cookie harus tersedia');
    return match[1];
  }
}

test('CR001-04: Legacy local login endpoint is removed after CR-AUTH-001 Google SSO migration', async () => {
  const h = new Cr001Harness();
  await h.start();
  try {
    const res = await h.req('POST', '/api/auth/login', {
      headers: { 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: { email: 'noallow@injourneyairports.id', password: 'ValidPassword123!' },
    });
    assert.equal(res.status, 404);
  } finally {
    await h.stop();
  }
});

test('CR001-04: Google/Firebase allowlist rejection uses ARFF CORE branding and preserves 403 NOT_ALLOWLISTED', async () => {
  const h = new Cr001Harness({
    'tok-unregistered-firebase-id-token-001': {
      uid: 'fb-unregistered',
      email: 'outsider@injourneyairports.id',
      email_verified: true,
    },
    'tok-not-allowlisted-firebase-id-token-002': {
      uid: 'fb-not-allowlisted',
      email: 'blocked@injourneyairports.id',
      email_verified: true,
    },
  });
  await h.start();
  try {
    await h.seedUser({
      email: 'blocked@injourneyairports.id',
      role: 'operational_officer',
      allowlisted: false,
    });

    const unregRes = await h.req('POST', '/api/auth/firebase-session', {
      headers: { 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: { idToken: 'tok-unregistered-firebase-id-token-001' },
    });
    assert.equal(unregRes.status, 403);
    assert.equal(unregRes.json.error?.code, 'NOT_ALLOWLISTED');
    assert.match(String(unregRes.json.error?.message ?? ''), /ARFF CORE\./);
    assert.doesNotMatch(String(unregRes.json.error?.message ?? ''), /ARFF-GOMS/);

    const blockedRes = await h.req('POST', '/api/auth/firebase-session', {
      headers: { 'X-Requested-With': 'ARFF-GOMS-Web' },
      body: { idToken: 'tok-not-allowlisted-firebase-id-token-002' },
    });
    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.json.error?.code, 'NOT_ALLOWLISTED');
    assert.match(String(blockedRes.json.error?.message ?? ''), /ARFF CORE\./);
    assert.doesNotMatch(String(blockedRes.json.error?.message ?? ''), /ARFF-GOMS/);
  } finally {
    await h.stop();
  }
});

test('CR001-04: Audit CSV export filename uses arff-core-cgk-audit- prefix', async () => {
  const h = new Cr001Harness();
  await h.start();
  try {
    await h.seedUser({
      email: 'auditor.cr001@injourneyairports.id',
      role: 'auditor',
    });
    const token = await h.login('auditor.cr001@injourneyairports.id');
    const res = await h.req('GET', '/api/audit/export', { token });
    assert.equal(res.status, 200);
    const cd = res.headers.get('content-disposition') ?? '';
    assert.match(cd, /filename="arff-core-cgk-audit-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.doesNotMatch(cd, /arff-goms-cgk-audit-/);
  } finally {
    await h.stop();
  }
});

test('CR001-01: GET /api/rbac/roles returns 10 roles x 18 permissions for roles.read and denies unauthorized roles', async () => {
  const h = new Cr001Harness();
  await h.start();
  try {
    await h.seedUser({
      email: 'supervisor.cr001@injourneyairports.id',
      role: 'arff_supervisor',
    });
    await h.seedUser({
      email: 'viewer.cr001@injourneyairports.id',
      role: 'management_viewer',
    });

    const supToken = await h.login('supervisor.cr001@injourneyairports.id');
    const okRes = await h.req('GET', '/api/rbac/roles', { token: supToken });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.json.roles?.length, 10);
    assert.equal(okRes.json.permissions?.length, 18);

    // Role CRUD endpoints remain absent (read-only scope boundary)
    const postRes = await h.req('POST', '/api/rbac/roles', {
      token: supToken,
      body: { code: 'custom_role', name: 'Custom' },
    });
    assert.equal(postRes.status, 404);

    const viewerToken = await h.login('viewer.cr001@injourneyairports.id');
    const denyRes = await h.req('GET', '/api/rbac/roles', { token: viewerToken });
    assert.equal(denyRes.status, 403);
  } finally {
    await h.stop();
  }
});

test('CR001-02 & CR001-07: Centralized RBAC matrix matches 10 roles x 18 permissions and settings/roles gating', () => {
  assert.equal(ROLE_LIST.length, 10);
  assert.equal(ALL_PERMISSIONS.length, 18);

  const settingsReadRoles = ROLE_LIST.filter((r) => r.permissions.includes('settings.read'))
    .map((r) => r.code)
    .sort();
  assert.deepEqual(settingsReadRoles, [
    'arff_supervisor',
    'auditor',
    'department_head',
    'system_administrator',
  ]);

  const rolesReadRoles = ROLE_LIST.filter((r) => r.permissions.includes('roles.read'))
    .map((r) => r.code)
    .sort();
  assert.deepEqual(rolesReadRoles, [
    'arff_supervisor',
    'auditor',
    'department_head',
    'system_administrator',
  ]);
});

test('CR001-05: metadata.json displays ARFF CORE and preserves capabilities', () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), 'metadata.json'), 'utf8');
  const meta = JSON.parse(raw) as {
    name: string;
    description: string;
    requestFramePermissions: unknown[];
    majorCapabilities: string[];
  };
  assert.equal(meta.name, 'ARFF CORE');
  assert.match(meta.description, /Integrated Governance & Operational Management Platform/);
  assert.ok(Array.isArray(meta.requestFramePermissions));
  assert.ok(meta.majorCapabilities.includes('MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API'));
});

test('CR001-06: Static assets optimization keeps masters, adds smaller WebP hero, and archives unused PNG', () => {
  const root = process.cwd();
  const heroJpg = path.resolve(root, 'src/assets/images/arff_core_hero_landscape_1798102197335.jpg');
  const heroWebp = path.resolve(root, 'src/assets/images/arff_core_hero_landscape_1798102197335.webp');
  const archivedPng = path.resolve(
    root,
    'docs/archive/reference-assets/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png'
  );
  const oldPublicPng = path.resolve(
    root,
    'public/assets/aistudio/Dashboard_Operasional_ARFF_Bandara_Soekarno-Hatta_33c3fa02.png'
  );
  const officialLogoWebp = path.resolve(root, 'public/assets/branding/arff-transparent.webp');
  const officialLogoPng = path.resolve(root, 'public/assets/branding/arff-transparent.png');

  assert.ok(fs.existsSync(heroJpg), 'Hero JPEG master harus tetap tersedia');
  assert.ok(fs.existsSync(heroWebp), 'Hero WebP derivative harus tersedia');
  assert.ok(
    fs.statSync(heroWebp).size < fs.statSync(heroJpg).size,
    'Hero WebP harus lebih kecil dari master JPEG'
  );
  assert.ok(fs.existsSync(archivedPng), 'PNG referensi lama harus diarsipkan di docs/archive/reference-assets/');
  assert.ok(!fs.existsSync(oldPublicPng), 'PNG referensi lama tidak boleh tersisa di public/assets/aistudio/');
  assert.ok(fs.existsSync(officialLogoWebp), 'Logo resmi WebP harus tetap utuh');
  assert.ok(fs.existsSync(officialLogoPng), 'Logo resmi PNG harus tetap utuh');
});

test('CR001-01/02/03/06: Frontend route wiring, settings.read quick access, and WebP picture source are intact', () => {
  const root = process.cwd();
  const appTsx = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
  const appShellTsx = fs.readFileSync(path.resolve(root, 'src/components/AppShell.tsx'), 'utf8');
  const dashboardTsx = fs.readFileSync(path.resolve(root, 'src/pages/DashboardPage.tsx'), 'utf8');

  assert.match(appTsx, /ProfilePage/);
  assert.match(appTsx, /RoleManagementPage/);
  assert.match(appTsx, /\/profile/);
  assert.match(appTsx, /\/roles/);

  assert.match(appShellTsx, /'\/profile': 'Profil Saya'/);
  assert.match(appShellTsx, /'\/roles': 'Peran & Hak Akses'/);
  assert.match(appShellTsx, /handleSelect\('\/profile'\)/);

  assert.match(dashboardTsx, /const canReadSettings = can\('settings\.read'\);/);
  assert.match(dashboardTsx, /allowed:\s*canReadSettings/);
  assert.match(dashboardTsx, /<picture>/);
  assert.match(dashboardTsx, /arff_core_hero_landscape_1798102197335\.webp/);
});
