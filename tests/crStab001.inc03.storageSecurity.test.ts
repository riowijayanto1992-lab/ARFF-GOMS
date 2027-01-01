import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { validateUploadedFile } from '../server/security/fileValidation.ts';
import {
  ScannerProviderRegistry,
  UnconfiguredMalwareScanner,
  executeOrchestratedScan,
} from '../server/services/malwareScanner.ts';
import { SyntheticMalwareScannerAdapter } from '../server/services/syntheticMalwareScanner.ts';
import {
  DEFAULT_PARSER_RESOURCE_POLICY,
  buildSanitizedSubprocessEnv,
} from '../server/services/parserIsolationContracts.ts';
import { probeRuntimeIsolationCapabilities } from '../server/services/parserIsolationService.ts';
import { getFormatCapability } from '../shared/storagePolicy.ts';
import { AppError } from '../server/security/sanitize.ts';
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
    opts: { cookie?: string; body?: unknown; formData?: FormData } = {}
  ) => {
    const headers: Record<string, string> = { 'X-Requested-With': 'ARFF-GOMS-Web' };
    if (opts.cookie) headers.Cookie = `arff_session=${opts.cookie}`;
    let body: BodyInit | undefined;
    if (opts.formData) {
      body = opts.formData;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body });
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
    const res = await req('POST', '/api/auth/firebase-session', {
      body: { idToken },
    });
    assert.equal(res.status, 200, res.text);
    const cookie = (res.headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/)?.[1] ?? '';
    return { uid, cookie };
  };

  const stop = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return { store, container, seedAndLogin, req, stop };
}

describe('CR-STAB-001 Increment 03 — Storage & Document Security Negative Tests', () => {
  it('STGSEC-001: draft storage.rules enforces quarantine, confidentiality L3/L4, role allowlist, extension & MIME checks (NOT published)', () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
    assert.match(rules, /CR-002C Hardened Draft/);
    assert.match(rules, /CR-STAB-001 Inc\. 03/);
    assert.match(rules, /NOT PUBLISHED/);
    assert.match(rules, /hasValidRole\(/);
    assert.match(rules, /hasAllowedExtension\(/);
    assert.match(rules, /hasAllowedMimeType\(/);
    assert.match(rules, /canAccessConfidentiality\(/);
    assert.match(rules, /L3_RESTRICTED/);
    assert.match(rules, /L4_CONFIDENTIAL/);
    assert.match(rules, /'archived'/);
    assert.match(rules, /'deletion_requested'/);
    assert.match(rules, /isCleanVerifiedDocument\(documentId\)/);
    assert.match(rules, /match \/airports\/CGK\/quarantine\/\{moduleCode\}\/\{documentId\}\/\{fileName\}/);
    assert.match(rules, /allow update, delete: if false;/);
    assert.doesNotMatch(rules, /presentationml\.presentation/);
  });

  it('STGSEC-002: validateUploadedFile rejects NUL byte filename, size/buffer mismatch, and >50MB buffer', () => {
    const store = new MemoryStore();
    const validBuf = Buffer.from('dokumen uji sintetis');

    assert.throws(
      () =>
        validateUploadedFile(
          { originalname: 'evil\0.pdf.txt', mimetype: 'text/plain', size: validBuf.length, buffer: validBuf },
          store.config
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_FILE_NAME'
    );

    assert.throws(
      () =>
        validateUploadedFile(
          { originalname: 'fake.txt', mimetype: 'text/plain', size: 1, buffer: validBuf },
          store.config
        ),
      (err: unknown) => err instanceof AppError && err.code === 'FILE_SIZE_MISMATCH'
    );

    const tinyMaxCfg = { ...store.config, maxUploadSizeBytes: 10 };
    assert.throws(
      () =>
        validateUploadedFile(
          { originalname: 'oversize.txt', mimetype: 'text/plain', size: validBuf.length, buffer: validBuf },
          tinyMaxCfg
        ),
      (err: unknown) => err instanceof AppError && err.code === 'FILE_TOO_LARGE'
    );
  });

  it('STGSEC-003: validateUploadedFile blocks dangerous double extensions and permits versioned filenames', () => {
    const store = new MemoryStore();
    const pdfBuf = Buffer.from('%PDF-1.7\nsynthetic fixture content');
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

    for (const badName of ['payload.exe.pdf', 'deck.pptx.pdf', 'shell.php.pdf', 'xss.html.pdf']) {
      assert.throws(
        () =>
          validateUploadedFile(
            { originalname: badName, mimetype: 'application/pdf', size: pdfBuf.length, buffer: pdfBuf },
            store.config
          ),
        (err: unknown) => err instanceof AppError && err.code === 'FILE_TYPE_NOT_ALLOWED',
        `Expected ${badName} to be rejected`
      );
    }

    assert.throws(
      () =>
        validateUploadedFile(
          { originalname: 'vector.svg.png', mimetype: 'image/png', size: pngBuf.length, buffer: pngBuf },
          store.config
        ),
      (err: unknown) => err instanceof AppError && err.code === 'FILE_TYPE_NOT_ALLOWED'
    );

    const ok = validateUploadedFile(
      { originalname: 'SOP_ARFF_v1.2.pdf', mimetype: 'application/pdf', size: pdfBuf.length, buffer: pdfBuf },
      store.config
    );
    assert.equal(ok.extension, '.pdf');
  });

  it('STGSEC-004: matchesMagicBytes rejects short PDF stub and PE/ELF/Mach-O binaries disguised as text', () => {
    const store = new MemoryStore();

    const shortPdf = Buffer.from('%PDF-');
    assert.throws(
      () =>
        validateUploadedFile(
          { originalname: 'stub.pdf', mimetype: 'application/pdf', size: shortPdf.length, buffer: shortPdf },
          store.config
        ),
      (err: unknown) => err instanceof AppError && err.code === 'FILE_SIGNATURE_INVALID'
    );

    const peBuf = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const elfBuf = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]);
    const machOBuf = Buffer.from([0xfe, 0xed, 0xfa, 0xcf, 0x01, 0x02]);

    for (const [label, buf] of [
      ['pe', peBuf],
      ['elf', elfBuf],
      ['macho', machOBuf],
    ] as const) {
      assert.throws(
        () =>
          validateUploadedFile(
            { originalname: `${label}.txt`, mimetype: 'text/plain', size: buf.length, buffer: buf },
            store.config
          ),
        (err: unknown) => err instanceof AppError && err.code === 'FILE_SIGNATURE_INVALID',
        `Expected ${label} binary to be rejected as .txt`
      );
    }
  });

  it('STGSEC-005: .pptx remains disabled in storagePolicy and rejected on upload API', async () => {
    const cap = getFormatCapability('.pptx');
    assert.ok(cap);
    assert.equal(cap.uploadEnabled, false);
    assert.equal(cap.publishable, false);

    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'pptx_adm');
      const fd = new FormData();
      fd.append(
        'file',
        new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        }),
        'slides.pptx'
      );
      const res = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      assert.equal(res.status, 400);
      assert.equal(res.json.error.code, 'FILE_TYPE_NOT_ALLOWED');
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-006: fail-closed with UnconfiguredMalwareScanner keeps uploads quarantined and blocks download', async () => {
    const h = await createTestHarness(new UnconfiguredMalwareScanner());
    try {
      const admin = await h.seedAndLogin('system_administrator', 'unconf_adm');
      const fd = new FormData();
      fd.append('file', new Blob(['synthetic unconfigured scan test'], { type: 'text/plain' }), 'unscanned.txt');
      const up = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      assert.equal(up.status, 201, up.text);
      const docId = up.json.document.documentId as string;
      assert.equal(up.json.document.status, 'quarantined');
      assert.equal(up.json.document.fileSecurityStatus, 'QUARANTINED');

      const scan = await h.req('POST', `/api/documents/${docId}/scan`, { cookie: admin.cookie, body: {} });
      assert.equal(scan.status, 200);
      assert.equal(scan.json.verifiedClean, false);
      assert.equal(scan.json.reason, 'SCANNER_UNAVAILABLE');
      assert.equal(scan.json.document.fileSecurityStatus, 'QUARANTINED');

      const dl = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      assert.equal(dl.status, 403);
      assert.equal(dl.json.error.code, 'DOCUMENT_QUARANTINED');
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-007: synthetic scanner is blocked in production, blocked from registry, and blocked from actual documents', async () => {
    await withEnv({ NODE_ENV: 'production' }, async () => {
      assert.throws(
        () => new SyntheticMalwareScannerAdapter({ verdict: 'CLEAN' }),
        (err: unknown) => err instanceof AppError && err.code === 'TEST_SCANNER_FORBIDDEN_IN_PRODUCTION'
      );
    });

    const synthetic = new SyntheticMalwareScannerAdapter({ verdict: 'CLEAN' });
    const registry = new ScannerProviderRegistry();
    assert.throws(
      () => registry.register(synthetic),
      (err: unknown) => err instanceof AppError && err.code === 'SYNTHETIC_SCANNER_REGISTRY_FORBIDDEN'
    );
    assert.equal(registry.resolveActive().provenance, 'UNCONFIGURED');

    await assert.rejects(
      () =>
        executeOrchestratedScan(synthetic, {
          documentId: 'doc_actual',
          versionId: 'ver_actual',
          sha256Checksum: 'a'.repeat(64),
          fileName: 'actual.txt',
          mimeType: 'text/plain',
          fileSize: 10,
          buffer: Buffer.from('0123456789'),
          auditCorrelationId: 'cor_actual_block',
          isActualDocument: true,
        }),
      (err: unknown) => err instanceof AppError && err.code === 'SYNTHETIC_CLEARANCE_FORBIDDEN'
    );
  });

  it('STGSEC-008: download gate blocks quarantined status, missing checksum, tampered checksum, and escaped storagePath', async () => {
    const h = await createTestHarness(new TestOnlyMalwareScanner('CLEAN'));
    try {
      const admin = await h.seedAndLogin('system_administrator', 'dl_gate_adm');
      const fd = new FormData();
      fd.append('file', new Blob(['clean-fixture-integrity-check'], { type: 'text/plain' }), 'integrity.txt');
      const up = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      assert.equal(up.status, 201);
      const docId = up.json.document.documentId as string;

      const scan = await h.req('POST', `/api/documents/${docId}/scan`, { cookie: admin.cookie, body: {} });
      assert.equal(scan.status, 200);
      assert.equal(scan.json.verifiedClean, true);

      const rec = h.store.documents.get(docId)!;

      // 1) Desynced doc.status === 'quarantined' even if fileSecurityStatus === 'CLEAN'
      rec.status = 'quarantined';
      const qRes = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      assert.equal(qRes.status, 403);
      assert.equal(qRes.json.error.code, 'DOCUMENT_QUARANTINED');
      rec.status = 'active';

      // 2) Escaped storagePath outside airports/CGK/
      const origPath = rec.storagePath;
      rec.storagePath = 'airports/SUB/documents/TATA_KELOLA/other.txt';
      const pRes = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      assert.equal(pRes.status, 403);
      assert.equal(pRes.json.error.code, 'INVALID_STORAGE_PATH');
      rec.storagePath = origPath;

      // 3) Missing checksum must fail closed
      const origHash = rec.sha256Checksum;
      rec.sha256Checksum = '';
      const mRes = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      // scanCheck rejects checksum mismatch first OR missing checksum gate blocks fail-closed
      assert.ok(mRes.status === 403 || mRes.status === 409, mRes.text);
      rec.sha256Checksum = origHash;

      // 4) Blob tampering after clean scan -> 409 CHECKSUM_MISMATCH
      const blob = h.store.storageBlobs.get(origPath)!;
      const origBuf = Buffer.from(blob.buffer);
      blob.buffer = Buffer.from('tampered-bytes');
      const tRes = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      assert.equal(tRes.status, 409);
      assert.equal(tRes.json.error.code, 'CHECKSUM_MISMATCH');
      blob.buffer = origBuf;
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-009: verified download sets sanitized Content-Disposition, checksum, security status, and sandbox CSP on inline text', async () => {
    const h = await createTestHarness(new TestOnlyMalwareScanner('CLEAN'));
    try {
      const admin = await h.seedAndLogin('system_administrator', 'hdr_adm');
      const fd = new FormData();
      fd.append('file', new Blob(['synthetic text preview'], { type: 'text/plain' }), 'preview_safe.txt');
      const up = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      const docId = up.json.document.documentId as string;
      const expectedSha = up.json.document.sha256Checksum as string;

      await h.req('POST', `/api/documents/${docId}/scan`, { cookie: admin.cookie, body: {} });
      // Inject quote character into stored filename metadata to verify header sanitization
      h.store.documents.get(docId)!.originalFileName = 'bad"name\r\nX-Injected:1.txt';

      const dl = await h.req('GET', `/api/documents/${docId}/download?inline=true`, { cookie: admin.cookie });
      assert.equal(dl.status, 200);
      assert.equal(dl.headers.get('x-file-security-status'), 'CLEAN');
      assert.equal(dl.headers.get('x-document-sha256'), expectedSha);
      assert.equal(dl.headers.get('cache-control'), 'no-store');
      assert.equal(dl.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(dl.headers.get('content-security-policy'), "default-src 'none'; sandbox");
      assert.equal(dl.headers.get('x-injected'), null);
      assert.doesNotMatch(dl.headers.get('content-disposition') ?? '', /[\r\n]/);
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-010: updateMetadata normalizes moduleCode against traversal and preserves audit trail', async () => {
    const h = await createTestHarness();
    try {
      const admin = await h.seedAndLogin('system_administrator', 'meta_adm');
      const fd = new FormData();
      fd.append('file', new Blob(['metadata-test-doc'], { type: 'text/plain' }), 'meta.txt');
      const up = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      const docId = up.json.document.documentId as string;

      const patch = await h.req('PATCH', `/api/documents/${docId}`, {
        cookie: admin.cookie,
        body: { moduleCode: '../../bad module!' },
      });
      assert.equal(patch.status, 200, patch.text);
      assert.match(patch.json.document.moduleCode, /^[A-Z0-9_]{2,40}$/);
      assert.ok(!patch.json.document.moduleCode.includes('..'));
      assert.ok(h.store.auditEvents.some((e) => e.action === 'document.update' && e.resourceId === docId));
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-011: airport scope isolation blocks cross-airport upload and cross-airport document download', async () => {
    const h = await createTestHarness(new TestOnlyMalwareScanner('CLEAN'));
    try {
      const admin = await h.seedAndLogin('system_administrator', 'scope_doc_adm');
      const fd = new FormData();
      fd.append('airportCode', 'SUB');
      fd.append('file', new Blob(['wrong-airport-upload'], { type: 'text/plain' }), 'sub.txt');
      const badUp = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: fd });
      assert.equal(badUp.status, 403);
      assert.equal(badUp.json.error.code, 'AIRPORT_SCOPE_DENIED');

      const goodFd = new FormData();
      goodFd.append('file', new Blob(['cgk-only-doc'], { type: 'text/plain' }), 'cgk.txt');
      const okUp = await h.req('POST', '/api/documents', { cookie: admin.cookie, formData: goodFd });
      const docId = okUp.json.document.documentId as string;
      await h.req('POST', `/api/documents/${docId}/scan`, { cookie: admin.cookie, body: {} });
      // Mutate document airportCode to simulate foreign record
      h.store.documents.get(docId)!.airportCode = 'DPS';
      const badDl = await h.req('GET', `/api/documents/${docId}/download`, { cookie: admin.cookie });
      assert.equal(badDl.status, 403);
      assert.equal(badDl.json.error.code, 'AIRPORT_SCOPE_DENIED');
    } finally {
      await h.stop();
    }
  });

  it('STGSEC-012: parser isolation keeps productionSandboxReady=false and strips all secrets from subprocess env', () => {
    const caps = probeRuntimeIsolationCapabilities();
    assert.equal(caps.productionSandboxReady, false);
    assert.equal(DEFAULT_PARSER_RESOURCE_POLICY.maxRetries, 0);

    const sanitized = buildSanitizedSubprocessEnv({
      PATH: '/usr/bin',
      NODE_ENV: 'production',
      SESSION_SECRET: 'super-secret-value',
      FIREBASE_PRIVATE_KEY: 'private-key',
      GOOGLE_APPLICATION_CREDENTIALS: '/tmp/sa.json',
      API_TOKEN: 'tok_123',
      DATABASE_URL: 'postgres://secret',
    });
    assert.equal(sanitized.SESSION_SECRET, undefined);
    assert.equal(sanitized.FIREBASE_PRIVATE_KEY, undefined);
    assert.equal(sanitized.GOOGLE_APPLICATION_CREDENTIALS, undefined);
    assert.equal(sanitized.API_TOKEN, undefined);
    assert.equal(sanitized.DATABASE_URL, undefined);
    assert.equal(sanitized.NODE_ENV, 'production');
  });
});
