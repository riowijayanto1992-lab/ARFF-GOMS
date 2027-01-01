import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import { evaluateQuarantineBypassPolicy } from '../server/security/quarantinePolicy.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';
import type { RoleCode } from '../shared/types.ts';
import type { MalwareScannerProvider } from '../server/services/malwareScanner.ts';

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

async function createTestHarness(scanner?: MalwareScannerProvider) {
  const store = new MemoryStore();
  const sso = createTestSsoVerifier();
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
    opts: { cookie?: string; bearer?: string; body?: unknown } = {}
  ) => {
    const headers: Record<string, string> = { 'X-Requested-With': 'ARFF-GOMS-Web' };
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

  const seedAndLogin = async (role: RoleCode, prefix: string) => {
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
      airportScope: ['CGK'],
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
    return {
      uid,
      cookie,
      permissions: getRolePermissions(role),
    };
  };

  const stop = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return { store, container, seedAndLogin, req, stop };
}

async function seedRegulatory(h: Awaited<ReturnType<typeof createTestHarness>>, cookie: string, num: string) {
  const res = await h.req('POST', '/api/regulatory', {
    cookie,
    body: {
      documentNumber: num,
      documentTitle: `Dokumen Uji ${num}`,
      documentType: 'Peraturan',
      issuingAuthority: 'Otoritas Uji',
      publicationDate: '2026-01-01',
      effectiveDate: '2026-01-02',
      versionNumber: '1.0',
      language: 'id',
      regulatoryCategory: 'regulasi_teknis_penerbangan',
      operationalDomain: 'ARFF',
      sourceReference: 'Uji CR-STAB-001',
      contentText: 'Pasal 1\nIsi prosedur uji keamanan dokumen karantina minimal lima belas karakter.',
    },
  });
  assert.equal(res.status, 201, res.text);
  return res.json.document.documentId as string;
}

describe('CR-STAB-001 Increment 01 — Negative Security Tests (SEC-BYPASS-01..05)', () => {
  it('STAB-001 (SEC-BYPASS-01): blocks allowQuarantineBypassForVerifiedText by default in non-production', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'stab01');
      const docId = await seedRegulatory(h, admin.cookie, 'STAB-REG-01');
      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: undefined }, async () => {
        const proc = await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: admin.cookie,
          body: { allowQuarantineBypassForVerifiedText: true },
        });
        assert.equal(proc.status, 201);
        assert.equal(proc.json.job.status, 'QUARANTINED');
        assert.equal(proc.json.job.chunkCount, 0);
        assert.equal(h.store.knowledgeChunks.size, 0);
        assert.notEqual(h.store.regulatoryDocuments.get(docId)?.publicationStatus, 'PUBLISHED');
      });
    } finally {
      await h.stop();
    }
  });

  it('STAB-002 (SEC-BYPASS-01): even explicit non-prod override NEVER publishes a QUARANTINED document to active KB', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'stab02');
      const docId = await seedRegulatory(h, admin.cookie, 'STAB-REG-02');
      for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED']) {
        await h.req('POST', `/api/regulatory/${docId}/transition`, {
          cookie: admin.cookie,
          body: { nextStatus: st, note: 'ok' },
        });
      }
      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' }, async () => {
        const proc = await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: admin.cookie,
          body: { allowQuarantineBypassForVerifiedText: true },
        });
        assert.equal(proc.status, 201);
        assert.equal(proc.json.job.status, 'READY_FOR_VALIDATION');
        assert.equal(proc.json.job.malwareScanStatus, 'SKIPPED_TEST_TEXT');
        for (const chunk of h.store.knowledgeChunks.values()) {
          assert.equal(chunk.publishedToKb, false);
        }
        assert.notEqual(h.store.regulatoryDocuments.get(docId)?.publicationStatus, 'PUBLISHED');
      });
    } finally {
      await h.stop();
    }
  });

  it('STAB-003 (SEC-BYPASS-02): records structured bypass metadata on both DENIED and non-prod override SUCCESS audits', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'stab03');
      const docId = await seedRegulatory(h, admin.cookie, 'STAB-REG-03');
      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: undefined }, async () => {
        await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: admin.cookie,
          body: { allowQuarantineBypassForVerifiedText: true },
        });
      });
      const deniedEv = h.store.auditEvents.find(
        (ev) => ev.action === 'document.quarantine_blocked' && ev.metadata?.documentId === docId
      );
      assert.ok(deniedEv);
      assert.equal(deniedEv.metadata.quarantineOverrideRequested, true);
      assert.equal(deniedEv.metadata.quarantineOverrideUsed, false);
      assert.equal(deniedEv.metadata.securityNote, 'QUARANTINE_BYPASS_DISABLED_BY_POLICY');

      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' }, async () => {
        await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: admin.cookie,
          body: { allowQuarantineBypassForVerifiedText: true },
        });
      });
      const okEv = h.store.auditEvents.find(
        (ev) => ev.action === 'knowledge.process' && ev.metadata?.documentId === docId
      );
      assert.ok(okEv);
      assert.equal(okEv.metadata.quarantineOverrideRequested, true);
      assert.equal(okEv.metadata.quarantineOverrideUsed, true);
      assert.equal(okEv.metadata.quarantineOverrideBasis, 'DEDICATED_QUARANTINE_OVERRIDE_ROLE');
      assert.equal(okEv.metadata.fileSecurityStatus, 'QUARANTINED');
    } finally {
      await h.stop();
    }
  });

  it('STAB-004 (SEC-BYPASS-03): keeps QUARANTINED doc blocked and never false-CLEAN when malwareScanningEnabled=true without scanRecord', async () => {
    const h = await createTestHarness();
    try {
      h.store.config.malwareScanningEnabled = true;
      const admin = await h.seedAndLogin('system_administrator', 'stab04');
      const docId = await seedRegulatory(h, admin.cookie, 'STAB-REG-04');
      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: undefined }, async () => {
        const dash = await h.req('GET', '/api/knowledge/dashboard', { cookie: admin.cookie });
        assert.equal(dash.json.stats.malwareScannerStatus, 'BLOCKED_NOT_INTEGRATED');

        const proc = await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: admin.cookie,
          body: { allowQuarantineBypassForVerifiedText: false },
        });
        assert.equal(proc.status, 201);
        assert.equal(proc.json.job.status, 'QUARANTINED');
        assert.notEqual(proc.json.job.malwareScanStatus, 'CLEAN');
        assert.equal(h.store.knowledgeChunks.size, 0);
      });
    } finally {
      await h.stop();
    }
  });

  it('STAB-005 (SEC-BYPASS-04): enforces confidentialityLevel and isRestricted on SopDocument across SOP and Knowledge APIs', async () => {
    const h = await createTestHarness(new TestOnlyMalwareScanner('CLEAN'));
    try {
      const admin = await h.seedAndLogin('system_administrator', 'stab05adm');
      const viewer = await h.seedAndLogin('management_viewer', 'stab05vw');
      const opOfficer = await h.seedAndLogin('operational_officer', 'stab05op');

      const createRes = await h.req('POST', '/api/sop', {
        cookie: admin.cookie,
        body: {
          sopNumber: 'SOP-SEC-01',
          sopTitle: 'SOP Terbatas Rahasia Uji',
          department: 'ARFF',
          processOwner: 'Kepala Unit',
          version: '1.0',
          revisionDate: '2026-01-01',
          effectiveDate: '2026-01-02',
          reviewDate: '2027-01-02',
          approvalAuthority: 'Kadep',
          contentText: 'Pasal 1 Prosedur terbatas untuk pengujian keamanan kerahasiaan SOP.',
          confidentialityLevel: 'L3_RESTRICTED',
        },
      });
      assert.equal(createRes.status, 201, createRes.text);
      const sopId = createRes.json.sop.sopId as string;
      assert.equal(createRes.json.sop.isRestricted, true);

      // Viewer cannot see restricted SOP in list or getById
      const listVw = await h.req('GET', '/api/sop', { cookie: viewer.cookie });
      assert.equal(listVw.status, 200);
      assert.equal(listVw.json.items.some((s: any) => s.sopId === sopId), false);

      const getVw = await h.req('GET', `/api/sop/${sopId}`, { cookie: viewer.cookie });
      assert.equal(getVw.status, 403);
      assert.equal(getVw.json.error.code, 'DOCUMENT_RESTRICTED');

      // Operational officer (has documents.upload, lacks documents.update) cannot process restricted SOP
      const procOp = await h.req('POST', `/api/knowledge/process/sop/${sopId}`, {
        cookie: opOfficer.cookie,
        body: {},
      });
      assert.equal(procOp.status, 403);
      assert.equal(procOp.json.error.code, 'DOCUMENT_RESTRICTED');

      // Admin scans CLEAN -> processes -> viewer cannot list or retrieve job
      await h.req('POST', `/api/sop/${sopId}/scan`, { cookie: admin.cookie });
      const procAdm = await h.req('POST', `/api/knowledge/process/sop/${sopId}`, {
        cookie: admin.cookie,
        body: {},
      });
      assert.equal(procAdm.status, 201);
      const jobId = procAdm.json.job.jobId as string;

      const jobsVw = await h.req('GET', '/api/knowledge/jobs', { cookie: viewer.cookie });
      assert.equal(jobsVw.json.items.some((j: any) => j.jobId === jobId), false);

      const jobVw = await h.req('GET', `/api/knowledge/jobs/${jobId}`, { cookie: viewer.cookie });
      assert.equal(jobVw.status, 403);
    } finally {
      await h.stop();
    }
  });

  it('STAB-006 (SEC-BYPASS-05): decouples quarantine bypass from documents.delete proxy permission', async () => {
    const evalRes = evaluateQuarantineBypassPolicy({
      actor: {
        uid: 'usr_head',
        role: 'department_head',
        permissions: getRolePermissions('department_head'),
      },
      docSecurityStatus: 'QUARANTINED',
      bypassRequested: true,
      env: { NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' },
    });
    assert.equal(evalRes.authorized, false);
    assert.equal(evalRes.reason, 'OVERRIDE_ROLE_REQUIRED');
    assert.equal(evalRes.securityNote, 'QUARANTINE_BYPASS_UNAUTHORIZED');

    const h = await createTestHarness();
    try {
      const head = await h.seedAndLogin('department_head', 'stab06head');
      assert.ok(head.permissions.includes('documents.delete'));
      const docId = await seedRegulatory(h, head.cookie, 'STAB-REG-06');
      await withEnv({ NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' }, async () => {
        const proc = await h.req('POST', `/api/knowledge/process/regulatory/${docId}`, {
          cookie: head.cookie,
          body: { allowQuarantineBypassForVerifiedText: true },
        });
        assert.equal(proc.status, 201);
        assert.equal(proc.json.job.status, 'QUARANTINED');
        assert.equal(proc.json.job.chunkCount, 0);
      });
    } finally {
      await h.stop();
    }
  });

  it('STAB-007 (SEC-BYPASS-01/05): unconditionally blocks override in production and for INFECTED/SCAN_FAILED/BLOCKED statuses', () => {
    const admin = {
      uid: 'usr_admin',
      role: 'system_administrator' as const,
      permissions: getRolePermissions('system_administrator'),
    };
    const prodEval = evaluateQuarantineBypassPolicy({
      actor: admin,
      docSecurityStatus: 'QUARANTINED',
      bypassRequested: true,
      env: { NODE_ENV: 'production', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' },
    });
    assert.equal(prodEval.authorized, false);
    assert.equal(prodEval.reason, 'PRODUCTION_FORBIDDEN');
    assert.equal(prodEval.securityNote, 'QUARANTINE_BYPASS_IGNORED');

    for (const status of ['INFECTED', 'SCAN_FAILED', 'BLOCKED']) {
      const blockedEval = evaluateQuarantineBypassPolicy({
        actor: admin,
        docSecurityStatus: status,
        bypassRequested: true,
        env: { NODE_ENV: 'test', ALLOW_NONPROD_QUARANTINE_BYPASS: 'true' },
      });
      assert.equal(blockedEval.authorized, false);
      assert.equal(blockedEval.reason, 'SECURITY_STATUS_BLOCKED');
    }
  });
});
