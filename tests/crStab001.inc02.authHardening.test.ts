import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { ALL_PERMISSIONS, getRolePermissions } from '../shared/rbac.ts';
import {
  GOVERNANCE_ACTION_ROLES,
  isAuthorizedForGovernanceAction,
  type GovernanceAction,
} from '../server/security/governancePolicy.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';
import type { RoleCode } from '../shared/types.ts';

async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>) {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

async function createTestHarness(opts: { useTestScanner?: boolean } = {}) {
  const store = new MemoryStore();
  const sso = createTestSsoVerifier();
  const scanner = opts.useTestScanner === false ? undefined : new TestOnlyMalwareScanner('CLEAN');
  const container = createApp(store, {
    malwareScanner: scanner,
    verifyIdToken: sso.verifyIdToken,
  });
  const server = http.createServer(container.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const req = async (
    method: string,
    urlPath: string,
    opts: {
      cookie?: string;
      bearer?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {}
  ) => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'ARFF-GOMS-Web',
      ...(opts.headers ?? {}),
    };
    if (opts.cookie) headers.Cookie = `arff_session=${opts.cookie}`;
    if (opts.bearer) headers.Authorization = `Bearer ${opts.bearer}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, text, json, headers: res.headers };
  };

  const seedAndLogin = async (role: RoleCode, prefix: string, airportScope: string[] = ['CGK']) => {
    const uid = `usr_${prefix}_${crypto.randomUUID().slice(0, 8)}`;
    const email = `${prefix}_${crypto.randomUUID().slice(0, 6)}@cgk.test`;
    const now = new Date().toISOString();
    store.users.set(uid, {
      uid,
      displayName: `Test ${prefix}`,
      email,
      department: 'ARFF CGK',
      position: role,
      role,
      airportScope,
      accountStatus: 'active',
      emailVerified: true,
      allowlisted: true,
      passwordHash: '',
      createdAt: now,
      updatedAt: now,
      createdBy: 'system',
      updatedBy: 'system',
      lastLoginAt: null,
    });
    store.emailIndex.set(email, uid);
    const idToken = sso.register({ uid, email, email_verified: true, name: `Test ${prefix}` });
    const res = await req('POST', '/api/auth/firebase-session', { bearer: idToken, body: {} });
    assert.equal(res.status, 200, res.text);
    const cookie = (res.headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/)?.[1] ?? '';
    return { uid, email, cookie, idToken };
  };

  const stop = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return { store, sso, container, seedAndLogin, req, stop };
}

async function seedRegulatoryDoc(h: Awaited<ReturnType<typeof createTestHarness>>, cookie: string, num: string) {
  const res = await h.req('POST', '/api/regulatory', {
    cookie,
    body: {
      documentNumber: num,
      documentTitle: `Regulasi Uji ${num}`,
      documentType: 'Peraturan',
      issuingAuthority: 'Otoritas Uji',
      publicationDate: '2026-01-01',
      effectiveDate: '2026-01-02',
      versionNumber: '1.0',
      language: 'id',
      regulatoryCategory: 'regulasi_teknis_penerbangan',
      operationalDomain: 'ARFF',
      sourceReference: 'Uji CR-STAB-001 Inc 02',
      contentText: `Pasal 1\nKetentuan uji otorisasi tata kelola regulasi ${num} minimal lima belas karakter.`,
    },
  });
  assert.equal(res.status, 201, res.text);
  return res.json.document.documentId as string;
}

async function seedSopDoc(h: Awaited<ReturnType<typeof createTestHarness>>, cookie: string, num: string) {
  const res = await h.req('POST', '/api/sop', {
    cookie,
    body: {
      sopNumber: num,
      sopTitle: `SOP Uji ${num}`,
      department: 'ARFF CGK',
      processOwner: 'Unit Uji',
      version: '1.0',
      revisionDate: '2026-01-01',
      effectiveDate: '2026-01-02',
      reviewDate: '2027-01-02',
      approvalAuthority: 'Kepala Departemen',
      contentText: 'Langkah 1\nIsi prosedur SOP uji otorisasi tata kelola minimal lima belas karakter.',
    },
  });
  assert.equal(res.status, 201, res.text);
  return res.json.sop.sopId as string;
}

describe('CR-STAB-001 Increment 02 — AuthN & AuthZ Hardening Negative Tests', () => {
  it('AUTHZ-001 (SEC-BYPASS-05): governance policy preserves zero privilege expansion and decouples from documents.delete', () => {
    assert.equal(ALL_PERMISSIONS.length, 18);
    const actions: GovernanceAction[] = [
      'regulatory.approve_publish',
      'regulatory.relationship_status_change',
      'comparison.approve',
      'sop.approve',
      'sop.publish',
    ];
    for (const action of actions) {
      assert.deepEqual(
        [...GOVERNANCE_ACTION_ROLES[action]].sort(),
        ['department_head', 'system_administrator']
      );
      assert.equal(isAuthorizedForGovernanceAction('arff_supervisor', action), false);
      assert.equal(isAuthorizedForGovernanceAction('operational_officer', action), false);
      assert.equal(isAuthorizedForGovernanceAction('safety_risk_officer', action), false);
      assert.equal(isAuthorizedForGovernanceAction('management_viewer', action), false);
      assert.equal(isAuthorizedForGovernanceAction('auditor', action), false);
      assert.equal(isAuthorizedForGovernanceAction(undefined, action), false);
    }
    // Non-governance roles must not possess documents.delete either
    assert.equal(getRolePermissions('arff_supervisor').includes('documents.delete'), false);
  });

  it('AUTHZ-002 (SEC-BYPASS-05): non-governance roles are denied 403 FORBIDDEN (governance policy) on Regulatory & SOP governance routes', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'gov_adm');
      const sup = await h.seedAndLogin('arff_supervisor', 'gov_sup');
      const viewer = await h.seedAndLogin('management_viewer', 'gov_vwr');

      const regA = await seedRegulatoryDoc(h, admin.cookie, 'GOV-REG-01');
      const regB = await seedRegulatoryDoc(h, admin.cookie, 'GOV-REG-02');
      const sopId = await seedSopDoc(h, admin.cookie, 'GOV-SOP-01');

      // Advance regA to UNDER_REVIEW so denial is specifically authz, not lifecycle
      assert.equal(
        (await h.req('POST', `/api/regulatory/${regA}/transition`, {
          cookie: admin.cookie,
          body: { nextStatus: 'SUBMITTED', note: 'submit' },
        })).status,
        200
      );
      assert.equal(
        (await h.req('POST', `/api/regulatory/${regA}/transition`, {
          cookie: admin.cookie,
          body: { nextStatus: 'UNDER_REVIEW', note: 'review' },
        })).status,
        200
      );

      // Regulatory approve/publish
      const regApprove = await h.req('POST', `/api/regulatory/${regA}/transition`, {
        cookie: sup.cookie,
        body: { nextStatus: 'APPROVED', note: 'unauthorized attempt' },
      });
      assert.equal(regApprove.status, 403);
      assert.equal(regApprove.json.error.code, 'FORBIDDEN');
      assert.match(regApprove.json.error.message, /kewenangan tata kelola/i);

      // Regulatory status-changing relationship (SUPERSEDES / REVOKES)
      const relSupersede = await h.req('POST', `/api/regulatory/${regB}/relationships`, {
        cookie: sup.cookie,
        body: {
          targetDocumentId: regA,
          relationshipType: 'SUPERSEDES',
          evidenceNote: 'unauthorized supersede',
        },
      });
      assert.equal(relSupersede.status, 403);
      assert.equal(relSupersede.json.error.code, 'FORBIDDEN');
      assert.match(relSupersede.json.error.message, /kewenangan tata kelola/i);

      const relRevoke = await h.req('POST', `/api/regulatory/${regB}/relationships`, {
        cookie: viewer.cookie,
        body: {
          targetDocumentId: regA,
          relationshipType: 'REVOKES',
          evidenceNote: 'unauthorized revoke',
        },
      });
      assert.equal(relRevoke.status, 403);
      assert.equal(relRevoke.json.error.code, 'FORBIDDEN');
      assert.match(relRevoke.json.error.message, /kewenangan tata kelola/i);

      // Scan both documents clean before comparison (Inc. 01 quarantine gate)
      assert.equal(
        (await h.req('POST', `/api/regulatory/${regA}/scan`, { cookie: admin.cookie, body: {} })).status,
        200
      );
      assert.equal(
        (await h.req('POST', `/api/regulatory/${regB}/scan`, { cookie: admin.cookie, body: {} })).status,
        200
      );

      // Comparison review approval
      const cmp = await h.req('POST', '/api/regulatory/compare', {
        cookie: admin.cookie,
        body: { previousDocumentId: regA, newDocumentId: regB },
      });
      assert.equal(cmp.status, 201, cmp.text);
      const analysisId = cmp.json.analysis.analysisId as string;

      const cmpReview = await h.req('POST', `/api/regulatory/analyses/${analysisId}/review`, {
        cookie: sup.cookie,
        body: { decision: 'VALIDATED', comment: 'unauthorized validation' },
      });
      assert.equal(cmpReview.status, 403);
      assert.equal(cmpReview.json.error.code, 'FORBIDDEN');
      assert.match(cmpReview.json.error.message, /kewenangan tata kelola/i);

      // SOP approve & publish
      const sopApprove = await h.req('POST', `/api/sop/${sopId}/approve`, {
        cookie: sup.cookie,
        body: { decision: 'APPROVED', comment: 'unauthorized approve' },
      });
      assert.equal(sopApprove.status, 403);
      assert.equal(sopApprove.json.error.code, 'FORBIDDEN');
      assert.match(sopApprove.json.error.message, /kewenangan tata kelola/i);

      const sopPublish = await h.req('POST', `/api/sop/${sopId}/publish`, {
        cookie: sup.cookie,
      });
      assert.equal(sopPublish.status, 403);
      assert.equal(sopPublish.json.error.code, 'FORBIDDEN');
      assert.match(sopPublish.json.error.message, /kewenangan tata kelola/i);
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-003 (SEC-BYPASS-05): authorized governance role (department_head) succeeds on SOP approve/publish with SoD', async () => {
    const h = await createTestHarness();
    try {
      const creator = await h.seedAndLogin('arff_supervisor', 'sod_creator');
      const deptHead = await h.seedAndLogin('department_head', 'sod_head');

      const sopId = await seedSopDoc(h, creator.cookie, 'GOV-SOP-OK');
      assert.equal((await h.req('POST', `/api/sop/${sopId}/submit`, { cookie: creator.cookie })).status, 200);
      assert.equal(
        (await h.req('POST', `/api/sop/${sopId}/review`, {
          cookie: deptHead.cookie,
          body: { decision: 'UNDER_REVIEW', comment: 'memulai tinjauan' },
        })).status,
        200
      );
      const approveRes = await h.req('POST', `/api/sop/${sopId}/approve`, {
        cookie: deptHead.cookie,
        body: { decision: 'APPROVED', comment: 'disetujui kepala departemen' },
      });
      assert.equal(approveRes.status, 200, approveRes.text);
      assert.equal(approveRes.json.sop.status, 'APPROVED');

      // Publish blocked by quarantine until clean scan; scan clean first then publish
      assert.equal(
        (await h.req('POST', `/api/sop/${sopId}/scan`, {
          cookie: deptHead.cookie,
          body: {},
        })).status,
        200
      );
      const pubRes = await h.req('POST', `/api/sop/${sopId}/publish`, {
        cookie: deptHead.cookie,
      });
      assert.equal(pubRes.status, 200, pubRes.text);
      assert.equal(pubRes.json.sop.status, 'PUBLISHED');
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-004 (Maker-Checker & SoD): blocks self-approval on SOP and self role/status change on users', async () => {
    const h = await createTestHarness();
    try {
      const head = await h.seedAndLogin('department_head', 'self_head');
      const admin = await h.seedAndLogin('system_administrator', 'self_adm');

      const sopId = await seedSopDoc(h, head.cookie, 'SOD-SOP-01');
      assert.equal((await h.req('POST', `/api/sop/${sopId}/submit`, { cookie: head.cookie })).status, 200);
      const selfReview = await h.req('POST', `/api/sop/${sopId}/review`, {
        cookie: head.cookie,
        body: { decision: 'UNDER_REVIEW', comment: 'self review' },
      });
      assert.equal(selfReview.status, 403);
      assert.equal(selfReview.json.error.code, 'SELF_REVIEW_FORBIDDEN');

      const selfRole = await h.req('PATCH', `/api/users/${admin.uid}/role`, {
        cookie: admin.cookie,
        body: { role: 'department_head' },
      });
      assert.equal(selfRole.status, 403);
      assert.equal(selfRole.json.error.code, 'SELF_ROLE_CHANGE_FORBIDDEN');

      const selfSuspend = await h.req('PATCH', `/api/users/${admin.uid}/status`, {
        cookie: admin.cookie,
        body: { accountStatus: 'suspended' },
      });
      assert.equal(selfSuspend.status, 403);
      assert.equal(selfSuspend.json.error.code, 'SELF_STATUS_CHANGE_FORBIDDEN');
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-005 (Privilege Escalation): Google SSO bootstrap & session reject extra privilege fields via .strict() schema', async () => {
    const h = await createTestHarness();
    try {
      const fakeIdToken = h.sso.register({
        uid: 'boot_uid_test',
        email: 'boot@cgk.test',
        email_verified: true,
        name: 'Bootstrap Test',
      });

      const badBootstrap = await h.req('POST', '/api/auth/bootstrap', {
        bearer: fakeIdToken,
        body: { role: 'system_administrator', isAdmin: true },
      });
      assert.equal(badBootstrap.status, 400);
      assert.equal(badBootstrap.json.error.code, 'VALIDATION_ERROR');

      const badSession = await h.req('POST', '/api/auth/firebase-session', {
        bearer: fakeIdToken,
        body: { airportScope: ['SUB'], allowlisted: true },
      });
      assert.equal(badSession.status, 400);
      assert.equal(badSession.json.error.code, 'VALIDATION_ERROR');
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-006 (Privilege Escalation): profile update PATCH /api/users/:uid strips role/permissions/airportScope escalation', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'esc_adm');
      const officer = await h.seedAndLogin('operational_officer', 'esc_off');

      const patch = await h.req('PATCH', `/api/users/${officer.uid}`, {
        cookie: admin.cookie,
        body: {
          displayName: 'Updated Officer',
          role: 'system_administrator',
          permissions: ['documents.delete'],
          airportScope: ['SUB'],
        },
      });
      assert.equal(patch.status, 200, patch.text);
      const updated = h.store.users.get(officer.uid)!;
      assert.equal(updated.displayName, 'Updated Officer');
      assert.equal(updated.role, 'operational_officer');
      assert.deepEqual(updated.airportScope, ['CGK']);
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-007 (Airport Scope Isolation): rejects mismatched x-airport-code header and airportCode query param', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'scope_adm');

      const badHeader = await h.req('GET', '/api/auth/me', {
        cookie: admin.cookie,
        headers: { 'X-Airport-Code': 'SUB' },
      });
      assert.equal(badHeader.status, 403);
      assert.equal(badHeader.json.error.code, 'AIRPORT_SCOPE_DENIED');

      const badQuery = await h.req('GET', '/api/auth/me?airportCode=DPS', {
        cookie: admin.cookie,
      });
      assert.equal(badQuery.status, 403);
      assert.equal(badQuery.json.error.code, 'AIRPORT_SCOPE_DENIED');

      const okCgk = await h.req('GET', '/api/auth/me', {
        cookie: admin.cookie,
        headers: { 'X-Airport-Code': 'CGK' },
      });
      assert.equal(okCgk.status, 200);
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-008 (Session & CSRF Security): blocks missing cookie, cross-site mutation, and suspended/removed allowlist users', async () => {
    const h = await createTestHarness();
    try {
      const missingCookie = await h.req('GET', '/api/auth/me');
      assert.equal(missingCookie.status, 401);

      const officer = await h.seedAndLogin('operational_officer', 'sess_off');
      const crossSite = await h.req('POST', '/api/sop', {
        cookie: officer.cookie,
        headers: { 'Sec-Fetch-Site': 'cross-site' },
        body: { sopNumber: 'X' },
      });
      assert.equal(crossSite.status, 403);
      assert.equal(crossSite.json.error.code, 'CSRF_REJECTED');

      // Suspend user -> active session must be revoked immediately
      h.store.users.get(officer.uid)!.accountStatus = 'suspended';
      const afterSuspend = await h.req('GET', '/api/auth/me', { cookie: officer.cookie });
      assert.equal(afterSuspend.status, 403);
      assert.equal(afterSuspend.json.error.code, 'ACCOUNT_SUSPENDED');
    } finally {
      await h.stop();
    }
  });

  it('AUTHZ-009 (Fail-Closed Production Guard): NODE_ENV=production without SESSION_SECRET returns 503 with zero in-memory fallback', async () => {
    await withEnv({ NODE_ENV: 'production', SESSION_SECRET: '' }, async () => {
      const h = await createTestHarness({ useTestScanner: false });
      try {
        const res = await h.req('POST', '/api/auth/firebase-session', {
          bearer: 'a'.repeat(40),
          body: {},
        });
        assert.equal(res.status, 503);
        assert.equal(res.json.error.code, 'SESSION_SECRET_NOT_CONFIGURED');
      } finally {
        await h.stop();
      }
    });

    const validSecret = crypto.randomBytes(32).toString('hex');
    await withEnv({ NODE_ENV: 'production', SESSION_SECRET: validSecret }, async () => {
      const h = await createTestHarness({ useTestScanner: false });
      try {
        const res = await h.req('POST', '/api/auth/firebase-session', {
          bearer: 'a'.repeat(40),
          body: {},
        });
        assert.equal(res.status, 503);
        assert.equal(res.json.error.code, 'PERSISTENCE_UNAVAILABLE');
      } finally {
        await h.stop();
      }
    });
  });

  it('AUTHZ-010 (SEC-CSP-01): sets enforcing CSP on /api/* and Report-Only CSP on non-API routes', async () => {
    const h = await createTestHarness();
    try {
      const apiRes = await h.req('GET', '/api/auth/status');
      assert.equal(apiRes.status, 200);
      assert.equal(
        apiRes.headers.get('content-security-policy'),
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
      );
      assert.equal(apiRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(apiRes.headers.get('referrer-policy'), 'no-referrer');

      const docRes = await h.req('GET', '/aep-compliance-preview.html');
      const reportOnly = docRes.headers.get('content-security-policy-report-only') ?? '';
      assert.ok(reportOnly.includes("default-src 'self'"), `Expected Report-Only CSP, got: ${reportOnly}`);
      assert.ok(reportOnly.includes("object-src 'none'"));
      assert.ok(reportOnly.includes('https://accounts.google.com'));
    } finally {
      await h.stop();
    }
  });
});
