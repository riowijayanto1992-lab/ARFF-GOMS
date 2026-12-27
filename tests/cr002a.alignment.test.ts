import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import {
  ALLOWED_MODULE_CODE_REGEX,
  DOCUMENT_FORMAT_CAPABILITIES,
  MAX_UPLOAD_FILE_BYTES,
  MAX_UPLOAD_FILE_MB,
  STORAGE_RULES_STATUS,
  getFormatCapability,
  normalizeModuleCode,
} from '../shared/storagePolicy.ts';
import { DEFAULT_MAX_UPLOAD_BYTES } from '../server/config.ts';
import { buildConfinedStoragePath } from '../server/security/fileValidation.ts';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';

test('CR002A-01: Upload size policy is consistently 50 x 1024 x 1024 bytes across server, client, and local draft rules', () => {
  assert.equal(MAX_UPLOAD_FILE_MB, 50);
  assert.equal(MAX_UPLOAD_FILE_BYTES, 50 * 1024 * 1024);
  assert.equal(DEFAULT_MAX_UPLOAD_BYTES, 52428800);

  const root = process.cwd();
  const storageRules = fs.readFileSync(path.resolve(root, 'storage.rules'), 'utf8');
  const firestoreRules = fs.readFileSync(path.resolve(root, 'firestore.rules'), 'utf8');
  const dataService = fs.readFileSync(path.resolve(root, 'src/firebase/dataService.ts'), 'utf8');

  assert.match(storageRules, /request\.resource\.size\s*<=\s*50\s*\*\s*1024\s*\*\s*1024/);
  assert.match(storageRules, /MANUAL CONSOLE ACTIVATION REQUIRED/);
  assert.match(firestoreRules, /fileSize\s*<=\s*52428800/);
  assert.match(dataService, /MAX_UPLOAD_FILE_BYTES/);
  assert.equal(STORAGE_RULES_STATUS, 'MANUAL_CONSOLE_ACTIVATION_REQUIRED');
});

test('CR002A-02: moduleCode normalization produces UPPERCASE values matching storage.rules regex', () => {
  assert.equal(normalizeModuleCode('tata_kelola'), 'TATA_KELOLA');
  assert.equal(normalizeModuleCode('latihan-darurat 2026'), 'LATIHAN_DARURAT_2026');
  assert.equal(normalizeModuleCode('   '), 'TATA_KELOLA');
  assert.equal(normalizeModuleCode('a'), 'TATA_KELOLA');

  for (const sample of ['tata kelola', 'OPERASIONAL', 'regulasi/2026', 'aep_doc', '  sop  ']) {
    const out = normalizeModuleCode(sample);
    assert.match(out, ALLOWED_MODULE_CODE_REGEX, `Expected valid moduleCode for "${sample}", got "${out}"`);
  }
});

test('CR002A-03: buildConfinedStoragePath emits canonical 6-segment storage.rules path and blocks traversal', () => {
  const canonical = buildConfinedStoragePath(
    'CGK',
    'tata kelola',
    'doc_abc123',
    '.pdf',
    'ver_xyz_SOP ARFF.pdf'
  );
  assert.equal(
    canonical,
    'airports/CGK/documents/TATA_KELOLA/doc_abc123/ver_xyz_SOP_ARFF.pdf'
  );
  const parts = canonical.split('/');
  assert.equal(parts.length, 6);
  assert.equal(parts[0], 'airports');
  assert.equal(parts[1], 'CGK');
  assert.equal(parts[2], 'documents');
  assert.match(parts[3], ALLOWED_MODULE_CODE_REGEX);

  // Path traversal attempt is sanitized away into confined root
  const traversed = buildConfinedStoragePath('CGK', '../../etc', 'doc_1', '.txt', '../../../passwd.txt');
  assert.ok(traversed.startsWith('airports/CGK/documents/'));
  assert.ok(!traversed.includes('..'));
});

test('CR002A-04: Legacy 5-segment document storagePath remains readable/downloadable without migration', async () => {
  const store = new MemoryStore();
  const sso = createTestSsoVerifier();
  const container = createApp(store, {
    malwareScanner: new TestOnlyMalwareScanner('CLEAN'),
    verifyIdToken: sso.verifyIdToken,
  });
  const server = http.createServer(container.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const uid = `usr_${crypto.randomUUID()}`;
    store.users.set(uid, {
      uid,
      displayName: 'Admin Legacy Test',
      email: 'legacy@cgk.test',
      department: 'ARFF',
      position: 'Supervisor',
      role: 'arff_supervisor',
      airportScope: ['CGK'],
      accountStatus: 'active',
      emailVerified: true,
      allowlisted: true,
      passwordHash: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'test',
      updatedBy: 'test',
      lastLoginAt: null,
    });
    store.emailIndex.set('legacy@cgk.test', uid);

    const legacyPath = 'airports/CGK/documents/tata_kelola/doc_legacy_ver_old.txt';
    store.storageBlobs.set(legacyPath, {
      storagePath: legacyPath,
      buffer: Buffer.from('legacy-arff-doc'),
      mimeType: 'text/plain',
      size: 15,
      createdAt: new Date().toISOString(),
    });
    store.documents.set('doc_legacy', {
      documentId: 'doc_legacy',
      documentName: 'Dokumen Lama 5-Segmen',
      documentType: 'SOP / Prosedur',
      moduleCode: 'TATA_KELOLA',
      airportCode: 'CGK',
      ownerUid: uid,
      ownerName: 'Admin Legacy Test',
      storagePath: legacyPath,
      originalFileName: 'old.txt',
      mimeType: 'text/plain',
      fileSize: 15,
      version: '1.0',
      currentVersionId: 'ver_old',
      versionCount: 1,
      status: 'active',
      description: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    store.documentVersions.set('doc_legacy', [
      {
        versionId: 'ver_old',
        documentId: 'doc_legacy',
        airportCode: 'CGK',
        version: '1.0',
        storagePath: legacyPath,
        originalFileName: 'old.txt',
        mimeType: 'text/plain',
        fileSize: 15,
        uploadedByUid: uid,
        uploadedByName: 'Admin Legacy Test',
        changeNote: 'Versi legacy awal',
        createdAt: new Date().toISOString(),
      },
    ]);

    const idToken = sso.register({ uid, email: 'legacy@cgk.test', email_verified: true, name: 'Admin Legacy Test' });
    const loginRes = await fetch(`${baseUrl}/api/auth/firebase-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'ARFF-GOMS-Web',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(loginRes.status, 200);
    const cookie = (loginRes.headers.get('set-cookie') ?? '').match(/arff_session=([^;]+)/)?.[1] ?? '';

    // CR-002C: legacy document without verified scan record MUST be blocked fail-closed first
    const dlBlocked = await fetch(`${baseUrl}/api/documents/doc_legacy/download`, {
      headers: { Cookie: `arff_session=${cookie}`, 'X-Requested-With': 'ARFF-GOMS-Web' },
    });
    assert.equal(dlBlocked.status, 403);
    const blockedJson = (await dlBlocked.json()) as { error?: { code?: string } };
    assert.equal(blockedJson.error?.code, 'DOCUMENT_QUARANTINED');

    // Once verified CLEAN via isolated test scanner, legacy 5-segment path remains readable without migration
    const scanRes = await fetch(`${baseUrl}/api/documents/doc_legacy/scan`, {
      method: 'POST',
      headers: { Cookie: `arff_session=${cookie}`, 'X-Requested-With': 'ARFF-GOMS-Web' },
    });
    assert.equal(scanRes.status, 200);

    const dlRes = await fetch(`${baseUrl}/api/documents/doc_legacy/download`, {
      headers: { Cookie: `arff_session=${cookie}`, 'X-Requested-With': 'ARFF-GOMS-Web' },
    });
    assert.equal(dlRes.status, 200);
    assert.equal(await dlRes.text(), 'legacy-arff-doc');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('CR002A-05: Format capability matrix differentiates 5 states and keeps .pptx upload disabled', () => {
  const pptx = getFormatCapability('.pptx');
  assert.ok(pptx, '.pptx harus dikenali dalam registri format');
  assert.equal(pptx.recognized, true);
  assert.equal(pptx.uploadEnabled, false);
  assert.equal(pptx.processingSupported, false);
  assert.equal(pptx.publishable, false);
  assert.equal(pptx.aiSourceEligible, false);

  const pdf = getFormatCapability('.pdf');
  assert.ok(pdf);
  assert.equal(pdf.recognized, true);
  assert.equal(pdf.uploadEnabled, true);
  assert.equal(pdf.processingSupported, false);
  assert.equal(pdf.publishable, false);
  assert.equal(pdf.aiSourceEligible, false);

  const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
  assert.doesNotMatch(storageRules, /presentationml\.presentation/);
  assert.ok(DOCUMENT_FORMAT_CAPABILITIES.length >= 9);
});
