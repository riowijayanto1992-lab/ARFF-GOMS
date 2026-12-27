import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createApp, type AppContainer } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import type { RoleCode } from '../shared/types.ts';
import {
  canTransitionPublication,
  canTransitionSecurity,
  QUARANTINE_NOTICE_TEXT,
  resolveRegulatoryFiveDimensions,
  resolveSopFiveDimensions,
  resolveStage1FiveDimensions,
} from '../shared/documentLifecycle.ts';
import {
  UnconfiguredMalwareScanner,
  executeFailClosedScan,
  type MalwareScannerProvider,
} from '../server/services/malwareScanner.ts';
import { evaluateKnowledgeSourceEligibility, sha256Hex } from '../server/services/knowledgeEligibility.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';

class LifecycleHarness {
  public container: AppContainer;
  public server!: http.Server;
  public baseUrl = '';

  public sso = createTestSsoVerifier();

  constructor(scanner?: MalwareScannerProvider) {
    this.container = createApp(new MemoryStore(), {
      malwareScanner: scanner ?? new UnconfiguredMalwareScanner(),
      verifyIdToken: this.sso.verifyIdToken,
    });
  }

  async start(): Promise<void> {
    this.server = http.createServer(this.container.app);
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', () => resolve()));
    const addr = this.server.address();
    assert.ok(addr && typeof addr === 'object');
    this.baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) =>
      this.server.close((err) => (err ? reject(err) : resolve()))
    );
  }

  async seedAndLogin(role: RoleCode, prefix: string, airportScope: string[] = ['CGK']) {
    const uid = `usr_${prefix}_${crypto.randomUUID().slice(0, 8)}`;
    const email = `${prefix}_${crypto.randomUUID().slice(0, 6)}@cgk.test`;
    const now = new Date().toISOString();
    this.container.store.users.set(uid, {
      uid,
      displayName: `User ${prefix}`,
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
    this.container.store.emailIndex.set(email, uid);
    const idToken = this.sso.register({ uid, email, email_verified: true, name: `User ${prefix}` });
    const res = await this.req('POST', '/api/auth/firebase-session', {
      bearer: idToken,
      body: {},
    });
    assert.equal(res.status, 200, res.text);
    const cookie = (res.headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/)?.[1] ?? '';
    return { uid, email, cookie, principal: this.container.store.users.get(uid)! };
  }

  async req(
    method: string,
    urlPath: string,
    opts: { cookie?: string; bearer?: string; body?: unknown; formData?: FormData } = {}
  ) {
    const headers: Record<string, string> = { 'X-Requested-With': 'ARFF-GOMS-Web' };
    if (opts.cookie) headers.Cookie = `arff_session=${opts.cookie}`;
    if (opts.bearer) headers.Authorization = `Bearer ${opts.bearer}`;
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
      json = JSON.parse(text) as Record<string, any>;
    } catch {
      json = {};
    }
    return { status: res.status, headers: res.headers, json, text };
  }
}

async function uploadTextDoc(h: LifecycleHarness, cookie: string, content: string, name = 'SOP Uji') {
  const fd = new FormData();
  fd.append('file', new Blob([content], { type: 'text/plain' }), 'dokumen_uji.txt');
  fd.append('documentName', name);
  fd.append('version', '1.0');
  const res = await h.req('POST', '/api/documents', { cookie, formData: fd });
  assert.equal(res.status, 201, res.text);
  return res.json.document;
}

async function registerReg(
  h: LifecycleHarness,
  cookie: string,
  overrides: Record<string, unknown> = {}
) {
  const res = await h.req('POST', '/api/regulatory', {
    cookie,
    body: {
      documentNumber: `REG-${crypto.randomUUID().slice(0, 6)}`,
      documentTitle: 'Regulasi Uji CR-002C',
      documentType: 'Peraturan Uji',
      issuingAuthority: 'Otoritas Uji CGK',
      publicationDate: '2026-01-10',
      effectiveDate: '2026-01-15',
      versionNumber: '1.0',
      language: 'id',
      regulatoryCategory: 'regulasi_teknis_penerbangan',
      operationalDomain: 'ARFF / PKP-PK',
      sourceReference: 'Ref-CR002C',
      contentText: 'Pasal 1\nKetentuan keselamatan penerbangan dan waktu tanggap ARFF wajib dipatuhi.',
      ...overrides,
    },
  });
  assert.equal(res.status, 201, res.text);
  return res.json.document;
}

test('LFC-001: Upload baru masuk quarantined dengan 5 dimensi lengkap, scanRecord null, dan SHA-256 terhitung', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc01');
    const content = 'Dokumen awal ARFF wajib karantina.';
    const doc = await uploadTextDoc(h, admin.cookie, content);
    assert.equal(doc.status, 'quarantined');
    assert.equal(doc.fileSecurityStatus, 'QUARANTINED');
    assert.equal(doc.processingStatus, 'NOT_STARTED');
    assert.equal(doc.approvalStatus, 'DRAFT');
    assert.equal(doc.validityStatus, 'NOT_VERIFIED');
    assert.equal(doc.publicationStatus, 'NOT_PUBLISHED');
    assert.equal(doc.scanRecord, null);
    assert.equal(doc.sha256Checksum, sha256Hex(content));
    assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.quarantine_assign'));
  } finally {
    await h.stop();
  }
});

test('LFC-002: Download dan preview dokumen quarantined diblokir 403 dan mencatat audit', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc02');
    const doc = await uploadTextDoc(h, admin.cookie, 'Isi terkarantina rahasia');
    const dl = await h.req('GET', `/api/documents/${doc.documentId}/download`, { cookie: admin.cookie });
    assert.equal(dl.status, 403);
    assert.equal(dl.json.error.code, 'DOCUMENT_QUARANTINED');
    const pv = await h.req('GET', `/api/documents/${doc.documentId}/download?inline=true`, { cookie: admin.cookie });
    assert.equal(pv.status, 403);
    assert.equal(pv.json.error.code, 'DOCUMENT_QUARANTINED');
    assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.quarantine_blocked'));
  } finally {
    await h.stop();
  }
});

test('LFC-003: UnconfiguredMalwareScanner (default runtime) tetap QUARANTINED dengan hasil UNAVAILABLE', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc03');
    const doc = await uploadTextDoc(h, admin.cookie, 'Belum ada scanner');
    const scan = await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    assert.equal(scan.status, 200);
    assert.equal(scan.json.verifiedClean, false);
    assert.equal(scan.json.document.fileSecurityStatus, 'QUARANTINED');
    assert.equal(scan.json.document.status, 'quarantined');
    assert.equal(scan.json.document.scanRecord.scanResult, 'UNAVAILABLE');
  } finally {
    await h.stop();
  }
});

test('LFC-004: Scanner timeout ditangani fail-closed menjadi SCAN_FAILED (TIMEOUT)', async () => {
  const timeoutScanner = new TestOnlyMalwareScanner(
    () => new Promise((resolve) => setTimeout(() => resolve({} as any), 200))
  );
  const outcome = await executeFailClosedScan(timeoutScanner, {
    documentId: 'doc_1',
    versionId: 'ver_1',
    sha256Checksum: sha256Hex('abc'),
    fileName: 'a.txt',
    mimeType: 'text/plain',
    fileSize: 3,
    buffer: Buffer.from('abc'),
    correlationId: 'cid-timeout',
    timeoutMs: 25,
  });
  assert.equal(outcome.verifiedClean, false);
  assert.equal(outcome.fileSecurityStatus, 'SCAN_FAILED');
  assert.equal(outcome.record.scanResult, 'TIMEOUT');
});

test('LFC-005: Scanner exception ditangani fail-closed menjadi SCAN_FAILED (ERROR)', async () => {
  const errorScanner = new TestOnlyMalwareScanner(async () => {
    throw new Error('ENGINE_CRASHED');
  });
  const outcome = await executeFailClosedScan(errorScanner, {
    documentId: 'doc_1',
    versionId: 'ver_1',
    sha256Checksum: sha256Hex('abc'),
    fileName: 'a.txt',
    mimeType: 'text/plain',
    fileSize: 3,
    buffer: Buffer.from('abc'),
    correlationId: 'cid-error',
  });
  assert.equal(outcome.verifiedClean, false);
  assert.equal(outcome.fileSecurityStatus, 'SCAN_FAILED');
  assert.equal(outcome.record.scanResult, 'ERROR');
});

test('LFC-006: Hasil scanner tidak valid atau mismatch documentId/checksum ditolak fail-closed', async () => {
  const badScanner = new TestOnlyMalwareScanner(async (req) => ({
    scanId: 'scan_bad',
    documentId: 'doc_WRONG',
    versionId: req.versionId,
    sha256Checksum: req.sha256Checksum,
    scannerProvider: 'test-only-scanner',
    scannerEngineVersion: '1.0',
    signatureDatabaseVersion: null,
    scanTimestamp: new Date().toISOString(),
    scanDurationMs: 1,
    scanResult: 'CLEAN',
    threatDetectionStatus: 'NONE_DETECTED',
    errorCode: null,
    correlationId: req.correlationId,
  }));
  const outcome = await executeFailClosedScan(badScanner, {
    documentId: 'doc_1',
    versionId: 'ver_1',
    sha256Checksum: sha256Hex('abc'),
    fileName: 'a.txt',
    mimeType: 'text/plain',
    fileSize: 3,
    buffer: Buffer.from('abc'),
    correlationId: 'cid-bad',
  });
  assert.equal(outcome.verifiedClean, false);
  assert.equal(outcome.fileSecurityStatus, 'SCAN_FAILED');
  assert.equal(outcome.reason, 'SCAN_DOCUMENT_MISMATCH');
});

test('LFC-007: Hasil INFECTED memblokir download, processing, dan publikasi', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('INFECTED'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc07');
    const doc = await uploadTextDoc(h, admin.cookie, 'Simulated infected payload');
    const scanDoc = await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    assert.equal(scanDoc.json.document.fileSecurityStatus, 'INFECTED');
    const dl = await h.req('GET', `/api/documents/${doc.documentId}/download`, { cookie: admin.cookie });
    assert.equal(dl.status, 403);

    const reg = await registerReg(h, admin.cookie);
    const scanReg = await h.req('POST', `/api/regulatory/${reg.documentId}/scan`, { cookie: admin.cookie });
    assert.equal(scanReg.json.document.fileSecurityStatus, 'INFECTED');

    const proc = await h.req('POST', `/api/knowledge/process/regulatory/${reg.documentId}`, {
      cookie: admin.cookie,
      body: { allowQuarantineBypassForVerifiedText: true },
    });
    assert.equal(proc.json.job.status, 'QUARANTINED');
    assert.equal(proc.json.job.chunkCount, 0);
  } finally {
    await h.stop();
  }
});

test('LFC-008: Scan CLEAN valid mengaktifkan dokumen dan mengizinkan download 200', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc08');
    const content = 'Dokumen bersih terverifikasi';
    const doc = await uploadTextDoc(h, admin.cookie, content);
    const scan = await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    assert.equal(scan.status, 200);
    assert.equal(scan.json.verifiedClean, true);
    assert.equal(scan.json.document.fileSecurityStatus, 'CLEAN');
    assert.equal(scan.json.document.status, 'active');

    const dl = await h.req('GET', `/api/documents/${doc.documentId}/download`, { cookie: admin.cookie });
    assert.equal(dl.status, 200);
    assert.equal(dl.text, content);
  } finally {
    await h.stop();
  }
});

test('LFC-009: Unggah revisi Stage 1 mereset dokumen induk dan versi baru ke QUARANTINED', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc09');
    const doc = await uploadTextDoc(h, admin.cookie, 'Versi 1 bersih');
    await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    const fd = new FormData();
    fd.append('file', new Blob(['Versi 2 baru'], { type: 'text/plain' }), 'v2.txt');
    fd.append('version', '2.0');
    fd.append('changeNote', 'Revisi prosedur keselamatan');
    const rev = await h.req('POST', `/api/documents/${doc.documentId}/versions`, {
      cookie: admin.cookie,
      formData: fd,
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.json.document.status, 'quarantined');
    assert.equal(rev.json.document.fileSecurityStatus, 'QUARANTINED');
    assert.equal(rev.json.document.scanRecord, null);
  } finally {
    await h.stop();
  }
});

test('LFC-010: Tambah versi Regulasi mereset status keamanan ke QUARANTINED dan scanRecord null', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc10');
    const reg = await registerReg(h, admin.cookie);
    await h.req('POST', `/api/regulatory/${reg.documentId}/scan`, { cookie: admin.cookie });
    const rev = await h.req('POST', `/api/regulatory/${reg.documentId}/versions`, {
      cookie: admin.cookie,
      body: {
        versionNumber: '2.0',
        contentText: 'Pasal 1\nIsi versi kedua regulasi harus dipindai ulang.',
        changeNote: 'Amandemen tahunan',
      },
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.json.document.fileSecurityStatus, 'QUARANTINED');
    assert.equal(rev.json.document.scanRecord, null);
  } finally {
    await h.stop();
  }
});

test('LFC-011: Tambah revisi SOP mereset status keamanan ke QUARANTINED dan scanRecord null', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const author = await h.seedAndLogin('operational_officer', 'lfc11a');
    const approver = await h.seedAndLogin('system_administrator', 'lfc11b');
    const created = await h.req('POST', '/api/sop', {
      cookie: author.cookie,
      body: {
        sopNumber: 'SOP-LFC-011',
        sopTitle: 'SOP Uji Reset Revisi',
        department: 'ARFF CGK',
        processOwner: 'Kepala Regu',
        version: '1.0',
        revisionDate: '2026-01-01',
        effectiveDate: '2026-01-02',
        reviewDate: '2027-01-01',
        approvalAuthority: 'ARFF Manager',
        contentText: 'Pasal 1\nLangkah pemeriksaan kendaraan ARFF harian.',
      },
    });
    const sopId = created.json.sop.sopId;
    await h.req('POST', `/api/sop/${sopId}/scan`, { cookie: approver.cookie });
    await h.req('POST', `/api/sop/${sopId}/submit`, { cookie: author.cookie });
    await h.req('POST', `/api/sop/${sopId}/review`, {
      cookie: approver.cookie,
      body: { decision: 'UNDER_REVIEW', comment: 'Tinjau' },
    });
    await h.req('POST', `/api/sop/${sopId}/approve`, {
      cookie: approver.cookie,
      body: { decision: 'APPROVED', comment: 'Setuju' },
    });
    await h.req('POST', `/api/sop/${sopId}/publish`, { cookie: approver.cookie });

    const rev = await h.req('POST', `/api/sop/${sopId}/versions`, {
      cookie: author.cookie,
      body: {
        version: '1.1',
        contentText: 'Pasal 1\nLangkah pemeriksaan tambahan pompa busa.',
        changeNote: 'Penambahan inspeksi busa',
      },
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.json.sop.fileSecurityStatus, 'QUARANTINED');
    assert.equal(rev.json.sop.scanRecord, null);
    assert.equal(rev.json.sop.status, 'DRAFT');
  } finally {
    await h.stop();
  }
});

test('LFC-012: Transisi ilegal ditolak dan dicatat sebagai document.invalid_transition', async () => {
  assert.equal(canTransitionSecurity('CLEAN', 'PENDING_SCAN'), false);
  assert.equal(canTransitionSecurity('BLOCKED', 'CLEAN'), false);
  assert.equal(canTransitionPublication('WITHDRAWN', 'PUBLISHED'), false);

  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc12');
    const reg = await registerReg(h, admin.cookie);
    const bad = await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
      cookie: admin.cookie,
      body: { nextStatus: 'PUBLISHED', note: 'Lompat ilegal' },
    });
    assert.equal(bad.status, 409);
    assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.invalid_transition'));
  } finally {
    await h.stop();
  }
});

test('LFC-013: Publikasi Regulasi tanpa scan CLEAN ditolak 403 DOCUMENT_QUARANTINED', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc13');
    const reg = await registerReg(h, admin.cookie);
    for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED']) {
      const t = await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
        cookie: admin.cookie,
        body: { nextStatus: st, note: 'Tahap pra-publikasi' },
      });
      assert.equal(t.status, 200);
    }
    const pub = await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
      cookie: admin.cookie,
      body: { nextStatus: 'PUBLISHED', note: 'Coba terbit tanpa scan' },
    });
    assert.equal(pub.status, 403);
    assert.equal(pub.json.error.code, 'DOCUMENT_QUARANTINED');
  } finally {
    await h.stop();
  }
});

test('LFC-014: Publikasi SOP tanpa scan CLEAN ditolak 403 DOCUMENT_QUARANTINED', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const author = await h.seedAndLogin('operational_officer', 'lfc14a');
    const approver = await h.seedAndLogin('system_administrator', 'lfc14b');
    const created = await h.req('POST', '/api/sop', {
      cookie: author.cookie,
      body: {
        sopNumber: 'SOP-LFC-014',
        sopTitle: 'SOP Belum Dipindai',
        department: 'ARFF CGK',
        processOwner: 'Kepala Regu',
        version: '1.0',
        revisionDate: '2026-01-01',
        effectiveDate: '2026-01-02',
        reviewDate: '2027-01-01',
        approvalAuthority: 'ARFF Manager',
        contentText: 'Pasal 1\nProsedur SOP belum melewati pemindaian.',
      },
    });
    const sopId = created.json.sop.sopId;
    await h.req('POST', `/api/sop/${sopId}/submit`, { cookie: author.cookie });
    await h.req('POST', `/api/sop/${sopId}/review`, {
      cookie: approver.cookie,
      body: { decision: 'UNDER_REVIEW', comment: 'Tinjau' },
    });
    await h.req('POST', `/api/sop/${sopId}/approve`, {
      cookie: approver.cookie,
      body: { decision: 'APPROVED', comment: 'Setuju' },
    });
    const pub = await h.req('POST', `/api/sop/${sopId}/publish`, { cookie: approver.cookie });
    assert.equal(pub.status, 403);
    assert.equal(pub.json.error.code, 'DOCUMENT_QUARANTINED');
  } finally {
    await h.stop();
  }
});

test('LFC-015: Manipulasi file setelah scan memicu 409 CHECKSUM_MISMATCH dan audit', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc15');
    const doc = await uploadTextDoc(h, admin.cookie, 'Isi asli terverifikasi');
    await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });

    // Simulasi manipulasi blob di penyimpanan
    const tampered = Buffer.from('Isi PALSU dimanipulasi');
    const existingBlob = h.container.store.storageBlobs.get(doc.storagePath)!;
    h.container.store.storageBlobs.set(doc.storagePath, {
      ...existingBlob,
      buffer: tampered,
      size: tampered.length,
    });
    const dl = await h.req('GET', `/api/documents/${doc.documentId}/download`, { cookie: admin.cookie });
    assert.equal(dl.status, 409);
    assert.equal(dl.json.error.code, 'CHECKSUM_MISMATCH');
    assert.ok(h.container.store.auditEvents.some((e) => e.action === 'document.checksum_mismatch'));
  } finally {
    await h.stop();
  }
});

test('LFC-016: Centralized Eligibility Gate menolak semua syarat yang tidak terpenuhi', () => {
  const now = new Date().toISOString();
  const principal = {
    uid: 'u1',
    email: 'v@cgk.test',
    displayName: 'Viewer',
    role: 'management_viewer' as RoleCode,
    roleName: 'Management Viewer',
    airportScope: ['CGK'],
    activeAirportCode: 'CGK',
    department: 'ARFF CGK',
    position: 'Viewer',
    accountStatus: 'active' as const,
    emailVerified: true,
    allowlisted: true,
    permissions: ['documents.read' as const],
    createdAt: now,
    updatedAt: now,
    createdBy: 'system',
    updatedBy: 'system',
    lastLoginAt: null,
  };
  const base = {
    principal,
    airportCode: 'CGK',
    documentId: 'd1',
    versionId: 'v1',
    storedChecksum: sha256Hex('ok'),
    contentForChecksum: 'ok',
    fileSecurityStatus: 'CLEAN' as const,
    scanRecord: {
      scanId: 'sc1',
      documentId: 'd1',
      versionId: 'v1',
      sha256Checksum: sha256Hex('ok'),
      scannerProvider: 'test',
      scannerEngineVersion: '1',
      signatureDatabaseVersion: '1',
      scanTimestamp: new Date().toISOString(),
      scanDurationMs: 1,
      scanResult: 'CLEAN' as const,
      threatDetectionStatus: 'NONE_DETECTED' as const,
      errorCode: null,
      correlationId: 'c1',
    },
    processingStatus: 'PROCESSED' as const,
    approvalStatus: 'APPROVED' as const,
    validityStatus: 'ACTIVE' as const,
    publicationStatus: 'PUBLISHED' as const,
    isRestricted: false,
    confidentialityLevel: 'L1_PUBLIC' as const,
  };
  assert.equal(evaluateKnowledgeSourceEligibility(base).eligible, true);
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, fileSecurityStatus: 'QUARANTINED' }).eligible,
    false
  );
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, processingStatus: 'NOT_STARTED' }).eligible,
    false
  );
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, approvalStatus: 'DRAFT' }).eligible,
    false
  );
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, publicationStatus: 'SUSPENDED' }).eligible,
    false
  );
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, confidentialityLevel: 'L3_RESTRICTED' }).eligible,
    false
  );
  assert.equal(
    evaluateKnowledgeSourceEligibility({ ...base, airportCode: 'DPS' }).eligible,
    false
  );
});

test('LFC-017: Dokumen QUARANTINED dikecualikan dari Search, Citation, dan Assistant Query', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc17');
    const reg = await registerReg(h, admin.cookie, {
      contentText: 'Pasal 1\nKata kunci unik KARANTINA_OMEGA_991.',
    });
    await h.req('POST', `/api/regulatory/${reg.documentId}/scan`, { cookie: admin.cookie });
    for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED']) {
      await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
        cookie: admin.cookie,
        body: { nextStatus: st, note: 'ok' },
      });
    }
    await h.req('POST', `/api/knowledge/process/regulatory/${reg.documentId}`, {
      cookie: admin.cookie,
      body: {},
    });

    // Sebelum re-quarantine, hasil muncul & sitasi tersimpan
    const q1 = await h.req('POST', '/api/knowledge/query', {
      cookie: admin.cookie,
      body: { question: 'KARANTINA_OMEGA_991' },
    });
    assert.equal(q1.json.message.answer.referensiSumber.length, 1);
    const citationId = q1.json.message.answer.referensiSumber[0].citationId;

    // Pindahkan kembali ke QUARANTINED (induk + versi) → hilang dari search, query, dan sitasi diblokir 403
    const storedReg = h.container.store.regulatoryDocuments.get(reg.documentId)!;
    storedReg.fileSecurityStatus = 'QUARANTINED';
    const storedVer = (h.container.store.regulatoryVersions.get(reg.documentId) ?? [])[0];
    if (storedVer) storedVer.fileSecurityStatus = 'QUARANTINED';
    const sr = await h.req('GET', '/api/knowledge/search?q=KARANTINA_OMEGA_991', { cookie: admin.cookie });
    assert.equal(sr.json.items.length, 0);
    const q2 = await h.req('POST', '/api/knowledge/query', {
      cookie: admin.cookie,
      body: { question: 'KARANTINA_OMEGA_991' },
    });
    assert.equal(q2.json.message.answer.referensiSumber.length, 0);
    const citRes = await h.req('GET', `/api/knowledge/citations/${citationId}`, { cookie: admin.cookie });
    assert.equal(citRes.status, 403);
  } finally {
    await h.stop();
  }
});

test('LFC-018: Dokumen SUPERSEDED dikecualikan secara default dan muncul bila includeHistorical=true', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc18');
    const reg = await registerReg(h, admin.cookie, {
      contentText: 'Pasal 1\nRegulasi historis HIST_MARKER_777.',
    });
    await h.req('POST', `/api/regulatory/${reg.documentId}/scan`, { cookie: admin.cookie });
    for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED']) {
      await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
        cookie: admin.cookie,
        body: { nextStatus: st, note: 'ok' },
      });
    }
    await h.req('POST', `/api/knowledge/process/regulatory/${reg.documentId}`, {
      cookie: admin.cookie,
      body: {},
    });
    await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
      cookie: admin.cookie,
      body: { nextStatus: 'SUPERSEDED', note: 'Digantikan' },
    });

    const defSearch = await h.req('GET', '/api/knowledge/search?q=HIST_MARKER_777', { cookie: admin.cookie });
    assert.equal(defSearch.json.items.length, 0);
    const histSearch = await h.req(
      'GET',
      '/api/knowledge/search?q=HIST_MARKER_777&includeHistorical=true',
      { cookie: admin.cookie }
    );
    assert.equal(histSearch.json.items.length, 1);
    assert.equal(histSearch.json.items[0].isHistorical, true);
  } finally {
    await h.stop();
  }
});

test('LFC-019: ComparisonService menolak dokumen QUARANTINED (403) dan CHECKSUM_MISMATCH (409)', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc19');
    const r1 = await registerReg(h, admin.cookie, {
      contentText: 'Pasal 1\nKetentuan pembanding versi pertama ARFF CGK.',
    });
    const r2 = await registerReg(h, admin.cookie, {
      contentText: 'Pasal 1\nKetentuan pembanding versi kedua ARFF CGK.',
    });
    const blocked = await h.req('POST', '/api/regulatory/compare', {
      cookie: admin.cookie,
      body: { previousDocumentId: r1.documentId, newDocumentId: r2.documentId },
    });
    assert.equal(blocked.status, 403);

    await h.req('POST', `/api/regulatory/${r1.documentId}/scan`, { cookie: admin.cookie });
    await h.req('POST', `/api/regulatory/${r2.documentId}/scan`, { cookie: admin.cookie });
    const ver1 = (h.container.store.regulatoryVersions.get(r1.documentId) ?? [])[0];
    ver1.contentText = 'Pasal 1\nTeks dimodifikasi diam-diam.';
    const mismatch = await h.req('POST', '/api/regulatory/compare', {
      cookie: admin.cookie,
      body: { previousDocumentId: r1.documentId, newDocumentId: r2.documentId },
    });
    assert.equal(mismatch.status, 409);
    assert.equal(mismatch.json.error.code, 'CHECKSUM_MISMATCH');
  } finally {
    await h.stop();
  }
});

test('LFC-020: L3_RESTRICTED & L4_CONFIDENTIAL membatasi akses tanpa bergantung pada isRestricted boolean', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc20a');
    const viewer = await h.seedAndLogin('management_viewer', 'lfc20b');
    const reg = await registerReg(h, admin.cookie, {
      confidentialityLevel: 'L4_CONFIDENTIAL',
      isRestricted: false,
      contentText: 'Pasal 1\nKonten sangat rahasia L4_SECRET_888.',
    });
    await h.req('POST', `/api/regulatory/${reg.documentId}/scan`, { cookie: admin.cookie });
    for (const st of ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED']) {
      await h.req('POST', `/api/regulatory/${reg.documentId}/transition`, {
        cookie: admin.cookie,
        body: { nextStatus: st, note: 'ok' },
      });
    }
    await h.req('POST', `/api/knowledge/process/regulatory/${reg.documentId}`, {
      cookie: admin.cookie,
      body: {},
    });
    const viewerSearch = await h.req('GET', '/api/knowledge/search?q=L4_SECRET_888', {
      cookie: viewer.cookie,
    });
    assert.equal(viewerSearch.json.items.length, 0);
    const viewerDash = await h.req('GET', '/api/knowledge/dashboard', { cookie: viewer.cookie });
    assert.equal(viewerDash.json.stats.publishedChunksCount, 0);
    const adminDash = await h.req('GET', '/api/knowledge/dashboard', { cookie: admin.cookie });
    assert.equal(adminDash.json.stats.publishedChunksCount, 1);
  } finally {
    await h.stop();
  }
});

test('LFC-021: Penolakan penghapusan pada dokumen quarantined memulihkan status quarantined (bukan active)', async () => {
  const h = new LifecycleHarness();
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc21');
    const doc = await uploadTextDoc(h, admin.cookie, 'Dokumen karantina');
    await h.req('POST', `/api/documents/${doc.documentId}/deletion-request`, {
      cookie: admin.cookie,
      body: { reason: 'Permintaan hapus uji karantina' },
    });
    const dec = await h.req('POST', `/api/documents/${doc.documentId}/deletion-decision`, {
      cookie: admin.cookie,
      body: { decision: 'rejected', note: 'Ditolak, kembalikan ke status sebelumnya' },
    });
    assert.equal(dec.status, 200);
    assert.equal(dec.json.document.status, 'quarantined');
  } finally {
    await h.stop();
  }
});

test('LFC-022: Backward compatibility Stage 1 — dokumen legacy tanpa fileSecurityStatus dipetakan QUARANTINED', () => {
  const dims = resolveStage1FiveDimensions({ status: 'active' });
  assert.equal(dims.fileSecurityStatus, 'QUARANTINED');
  assert.equal(dims.publicationStatus, 'NOT_PUBLISHED');
  assert.ok(QUARANTINE_NOTICE_TEXT.includes('karantina'));
});

test('LFC-023: Backward compatibility Stage 2 — dokumen legacy Regulasi & SOP tidak diasumsikan CLEAN', () => {
  const regDims = resolveRegulatoryFiveDimensions({ status: 'PUBLISHED' });
  assert.equal(regDims.fileSecurityStatus, 'QUARANTINED');
  assert.equal(regDims.publicationStatus, 'NOT_PUBLISHED');
  assert.equal(regDims.approvalStatus, 'APPROVED');

  const sopDims = resolveSopFiveDimensions({ status: 'PUBLISHED' });
  assert.equal(sopDims.fileSecurityStatus, 'QUARANTINED');
  assert.equal(sopDims.publicationStatus, 'NOT_PUBLISHED');
});

test('LFC-024: TestOnlyMalwareScanner wajib ditolak pada NODE_ENV=production', () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.throws(
      () => createApp(new MemoryStore(), { malwareScanner: new TestOnlyMalwareScanner('CLEAN') }),
      /Pemindai malware khusus pengujian/
    );
  } finally {
    process.env.NODE_ENV = prev;
  }
});

test('LFC-025: Bypass karantina diabaikan secara paksa pada mode NODE_ENV=production (IND-04)', async () => {
  const h = new LifecycleHarness();
  await h.start();
  const prev = process.env.NODE_ENV;
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc25');
    const reg = await registerReg(h, admin.cookie);
    process.env.NODE_ENV = 'production';
    const job = h.container.services.knowledge.processDocument(
      {
        ...admin.principal,
        roleName: 'System Administrator',
        activeAirportCode: 'CGK',
        permissions: ['documents.read', 'documents.upload', 'documents.update', 'documents.delete'],
      },
      'regulatory',
      reg.documentId,
      { allowQuarantineBypassForVerifiedText: true },
      'cid-lfc25'
    );
    assert.equal(job.status, 'QUARANTINED');
    assert.equal(job.chunkCount, 0);
  } finally {
    process.env.NODE_ENV = prev;
    await h.stop();
  }
});

test('LFC-026: Draf lokal storage.rules memblokir read non-CLEAN dan prefix karantina (cloud live: NOT TESTED)', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
  assert.match(rules, /CR-002C Hardened Draft/);
  assert.match(rules, /NOT PUBLISHED/);
  assert.match(rules, /isCleanVerifiedDocument\(documentId\)/);
  assert.match(rules, /fileSecurityStatus == 'CLEAN'/);
  assert.match(rules, /match \/airports\/CGK\/quarantine\//);
  assert.doesNotMatch(rules, /presentationml\.presentation/);
});

test('LFC-027: Concurrency lock mencegah operasi scan ganda bersamaan pada dokumen yang sama', async () => {
  let release!: () => void;
  const slowScanner = new TestOnlyMalwareScanner(
    () =>
      new Promise((resolve) => {
        release = () =>
          resolve({
            scanId: 'scan_slow',
            documentId: 'ignore',
            versionId: 'ignore',
            sha256Checksum: 'ignore',
            scannerProvider: 'test-only-scanner',
            scannerEngineVersion: '1.0',
            signatureDatabaseVersion: '1',
            scanTimestamp: new Date().toISOString(),
            scanDurationMs: 50,
            scanResult: 'UNAVAILABLE',
            threatDetectionStatus: 'NOT_SCANNED',
            errorCode: null,
            correlationId: 'cid',
          });
      })
  );
  const h = new LifecycleHarness(slowScanner);
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc27');
    const doc = await uploadTextDoc(h, admin.cookie, 'uji lock konkuren');
    const p1 = h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    await new Promise((r) => setTimeout(r, 15));
    const p2 = await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    assert.equal(p2.status, 409);
    assert.equal(p2.json.error.code, 'CONCURRENT_MODIFICATION');
    release();
    await p1;
  } finally {
    await h.stop();
  }
});

test('LFC-028: Audit trail merekam aksi kritis siklus hidup dan keamanan dokumen', async () => {
  const h = new LifecycleHarness(new TestOnlyMalwareScanner('CLEAN'));
  await h.start();
  try {
    const admin = await h.seedAndLogin('system_administrator', 'lfc28');
    const doc = await uploadTextDoc(h, admin.cookie, 'audit lengkap');
    await h.req('GET', `/api/documents/${doc.documentId}/download`, { cookie: admin.cookie });
    await h.req('POST', `/api/documents/${doc.documentId}/scan`, { cookie: admin.cookie });
    const actions = new Set(h.container.store.auditEvents.map((e) => e.action));
    assert.ok(actions.has('document.upload'));
    assert.ok(actions.has('document.quarantine_assign'));
    assert.ok(actions.has('document.quarantine_blocked'));
    assert.ok(actions.has('document.scan_request'));
    assert.ok(actions.has('document.scan_result'));
  } finally {
    await h.stop();
  }
});
