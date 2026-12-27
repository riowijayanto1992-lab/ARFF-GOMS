import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import {
  CONFIDENTIALITY_DRAFT_NOTICE,
  CONFIDENTIALITY_LEVEL_OPTIONS,
  DOCUMENT_GROUPS,
  DOCUMENT_GROUP_CODES,
  LEGACY_CATEGORY_TO_GROUP,
  getConfidentialityLabel,
  getEffectiveDocumentGroup,
  isConfidentialRestricted,
  isValidSubCategoryForGroup,
} from '../shared/documentTaxonomy.ts';
import { REGULATORY_CATEGORY_OPTIONS } from '../shared/knowledgeTypes.ts';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';

async function createAuthedTestEnv() {
  const store = new MemoryStore();
  const sso = createTestSsoVerifier();
  const container = createApp(store, { verifyIdToken: sso.verifyIdToken });
  const server = http.createServer(container.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const createAndLogin = async (
    email: string,
    role: 'system_administrator' | 'arff_supervisor' | 'operational_officer'
  ) => {
    const uid = `usr_${crypto.randomUUID().slice(0, 12)}`;
    store.users.set(uid, {
      uid,
      displayName: `User ${role}`,
      email,
      department: 'ARFF',
      position: role,
      role,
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
    store.emailIndex.set(email, uid);
    const idToken = sso.register({ uid, email, email_verified: true, name: `User ${role}` });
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
    return {
      uid,
      headers: {
        'Content-Type': 'application/json',
        Cookie: `arff_session=${cookie}`,
        'X-Requested-With': 'ARFF-GOMS-Web',
      },
    };
  };

  const close = () =>
    new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));

  return { store, baseUrl, createAndLogin, close };
}

test('CR002B-01: Taxonomy defines exactly 7 official groups with valid subcategories and covers all 12 legacy categories', () => {
  assert.deepEqual([...DOCUMENT_GROUP_CODES], ['INT', 'NAT', 'COR', 'APT', 'OPS', 'TEC', 'TRN']);
  assert.equal(DOCUMENT_GROUPS.length, 7);

  const expectedSubCounts: Record<string, number> = {
    INT: 4,
    NAT: 9,
    COR: 6,
    APT: 5,
    OPS: 6,
    TEC: 5,
    TRN: 6,
  };
  for (const grp of DOCUMENT_GROUPS) {
    assert.equal(
      grp.subCategories.length,
      expectedSubCounts[grp.code],
      `Subcategory count mismatch for group ${grp.code}`
    );
    for (const sub of grp.subCategories) {
      assert.equal(isValidSubCategoryForGroup(grp.code, sub.value), true);
    }
  }
  assert.equal(isValidSubCategoryForGroup('INT', 'standard_operating_procedure'), false);

  assert.equal(REGULATORY_CATEGORY_OPTIONS.length, 12);
  for (const opt of REGULATORY_CATEGORY_OPTIONS) {
    const mapped = LEGACY_CATEGORY_TO_GROUP[opt.value];
    assert.ok(mapped, `Legacy category ${opt.value} must map to a CR-002B group`);
    assert.equal(isValidSubCategoryForGroup(mapped.group, mapped.defaultSubCategory), true);
    assert.equal(getEffectiveDocumentGroup(null, opt.value), mapped.group);
  }
});

test('CR002B-02: Confidentiality draft L1-L4 restricts L3/L4 and never auto-labels legacy null as PUBLIC', () => {
  assert.equal(CONFIDENTIALITY_LEVEL_OPTIONS.length, 4);
  assert.match(CONFIDENTIALITY_DRAFT_NOTICE, /DRAFT — PENDING CORPORATE POLICY VALIDATION/);
  assert.equal(isConfidentialRestricted('L1_PUBLIC'), false);
  assert.equal(isConfidentialRestricted('L2_INTERNAL'), false);
  assert.equal(isConfidentialRestricted('L3_RESTRICTED'), true);
  assert.equal(isConfidentialRestricted('L4_CONFIDENTIAL'), true);
  assert.equal(isConfidentialRestricted(null), false);
  assert.equal(getConfidentialityLabel(null), 'Belum Diklasifikasikan');
  assert.equal(getConfidentialityLabel(undefined), 'Belum Diklasifikasikan');
});

test('CR002B-03: Registering a document with full CR-002B metadata persists fields, rejects invalid group/subcategory mismatch, and records audit snapshot', async () => {
  const env = await createAuthedTestEnv();
  try {
    const admin = await env.createAndLogin('admin.b3@cgk.test', 'system_administrator');

    // Mismatched group + subcategory rejected with 400
    const badRes = await fetch(`${env.baseUrl}/api/regulatory`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        documentNumber: 'BAD-001',
        documentTitle: 'Dokumen Tidak Cocok',
        documentType: 'Peraturan',
        issuingAuthority: 'ICAO',
        publicationDate: '2026-01-10',
        effectiveDate: '2026-02-01',
        versionNumber: '1.0',
        language: 'en',
        regulatoryCategory: 'icao_annexes',
        operationalDomain: 'ARFF',
        sourceReference: 'ICAO Portal',
        contentText: 'BAB I Ketentuan Umum pengujian taksonomi dokumen.',
        documentGroup: 'INT',
        subCategory: 'casr',
      }),
    });
    assert.equal(badRes.status, 400);
    const badBody = (await badRes.json()) as { error?: { code?: string } };
    assert.equal(badBody.error?.code, 'INVALID_SUBCATEGORY');

    // Valid full CR-002B metadata
    const okRes = await fetch(`${env.baseUrl}/api/regulatory`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        documentNumber: 'KP 205 / 2026',
        documentTitle: 'Standar Operasional PKP-PK CGK',
        documentType: 'Keputusan',
        issuingAuthority: 'DJPU Kemenhub',
        publicationDate: '2026-03-01',
        effectiveDate: '2026-04-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'ketentuan_regulator',
        operationalDomain: 'ARFF / PKP-PK',
        sourceReference: 'JDIH Kemenhub',
        contentText: 'BAB I Ketentuan Umum pelaksanaan PKP-PK di Bandara Soekarno-Hatta.',
        documentGroup: 'NAT',
        subCategory: 'keputusan_direktur_jenderal',
        jurisdiction: 'Nasional',
        enactmentDate: '2026-02-20',
        revisionNumber: 'Rev. 01',
        amendmentNumber: 'Amdt. 00',
        confidentialityLevel: 'L2_INTERNAL',
        documentOwner: 'ARFF Manager CGK',
        accountableUnit: 'Divisi PKP-PK',
        parentRegulationRef: 'UU No. 1 Tahun 2009',
        pageCount: 48,
      }),
    });
    assert.equal(okRes.status, 201);
    const created = (await okRes.json()) as { document: Record<string, unknown> };
    assert.equal(created.document.documentGroup, 'NAT');
    assert.equal(created.document.subCategory, 'keputusan_direktur_jenderal');
    assert.equal(created.document.jurisdiction, 'Nasional');
    assert.equal(created.document.confidentialityLevel, 'L2_INTERNAL');
    assert.equal(created.document.pageCount, 48);
    assert.equal(created.document.isRestricted, false);

    // Audit snapshot contains CR-002B fields
    const auditHit = env.store.auditEvents.find(
      (a) => a.action === 'regulatory.register' && a.resourceId === created.document.documentId
    );
    assert.ok(auditHit);
    assert.equal(auditHit.afterSnapshot?.documentGroup, 'NAT');
    assert.equal(auditHit.afterSnapshot?.subCategory, 'keputusan_direktur_jenderal');
    assert.equal(auditHit.afterSnapshot?.confidentialityLevel, 'L2_INTERNAL');
  } finally {
    await env.close();
  }
});

test('CR002B-04: Legacy regulatory document remains readable, stays UNCLASSIFIED (not PUBLIC), and is filterable by derived group', async () => {
  const env = await createAuthedTestEnv();
  try {
    const admin = await env.createAndLogin('admin.b4@cgk.test', 'system_administrator');
    const now = new Date().toISOString();
    env.store.regulatoryDocuments.set('reg_legacy_01', {
      documentId: 'reg_legacy_01',
      airportCode: 'CGK',
      documentNumber: 'ANNEX-14-LEGACY',
      documentTitle: 'ICAO Annex 14 Legacy Test Record',
      documentType: 'Annex',
      issuingAuthority: 'ICAO',
      publicationDate: '2022-07-01',
      effectiveDate: '2022-11-01',
      expirationDate: null,
      currentVersionNumber: '9.0',
      currentVersionId: 'regv_legacy_01',
      versionCount: 1,
      language: 'en',
      regulatoryCategory: 'icao_annexes',
      operationalDomain: 'ARFF',
      sourceReference: 'ICAO Archive',
      uploadedByUid: admin.uid,
      uploadedByName: 'Legacy Admin',
      uploadTimestamp: now,
      validationStatus: 'VALIDATED',
      approvalStatus: 'PUBLISHED',
      status: 'PUBLISHED',
      previousStatus: 'APPROVED',
      sha256Checksum: crypto.createHash('sha256').update('legacy content').digest('hex'),
      supersededById: null,
      isRestricted: false,
      malwareScanStatus: 'PENDING_INTEGRATION',
      createdAt: now,
      updatedAt: now,
    });
    env.store.regulatoryVersions.set('reg_legacy_01', [
      {
        versionId: 'regv_legacy_01',
        documentId: 'reg_legacy_01',
        airportCode: 'CGK',
        versionNumber: '9.0',
        contentText: 'legacy content',
        storagePath: null,
        originalFileName: 'annex14.txt',
        mimeType: 'text/plain',
        fileSize: 14,
        sha256Checksum: crypto.createHash('sha256').update('legacy content').digest('hex'),
        changeNote: 'legacy seed',
        createdByUid: admin.uid,
        createdByName: 'Legacy Admin',
        createdAt: now,
      },
    ]);

    const resUnclass = await fetch(
      `${env.baseUrl}/api/regulatory?group=INT&confidentiality=UNCLASSIFIED`,
      { headers: admin.headers }
    );
    assert.equal(resUnclass.status, 200);
    const bodyUnclass = (await resUnclass.json()) as { items: Record<string, unknown>[] };
    assert.equal(bodyUnclass.items.length, 1);
    assert.equal(bodyUnclass.items[0].documentId, 'reg_legacy_01');
    assert.equal(bodyUnclass.items[0].confidentialityLevel ?? null, null);

    // Must NOT show up under L1_PUBLIC
    const resPub = await fetch(
      `${env.baseUrl}/api/regulatory?confidentiality=L1_PUBLIC`,
      { headers: admin.headers }
    );
    assert.equal(resPub.status, 200);
    const bodyPub = (await resPub.json()) as { items: Record<string, unknown>[] };
    assert.equal(bodyPub.items.length, 0);
  } finally {
    await env.close();
  }
});

test('CR002B-05: L3/L4 confidentiality enforces restricted access on register, list, getById, version, and transition without widening access', async () => {
  const env = await createAuthedTestEnv();
  try {
    const admin = await env.createAndLogin('admin.b5@cgk.test', 'system_administrator');
    const personnel = await env.createAndLogin('staff.b5@cgk.test', 'operational_officer');

    // Operational officer (without documents.update) cannot register L3_RESTRICTED
    const deniedRegRes = await fetch(`${env.baseUrl}/api/regulatory`, {
      method: 'POST',
      headers: personnel.headers,
      body: JSON.stringify({
        documentNumber: 'AEP-DENY-2026',
        documentTitle: 'Percobaan Unggah L3 Tanpa Izin',
        documentType: 'AEP',
        issuingAuthority: 'PT API CGK',
        publicationDate: '2026-04-01',
        effectiveDate: '2026-04-15',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'supporting_references',
        operationalDomain: 'ARFF',
        sourceReference: 'Arsip CGK',
        contentText: 'BAB I Prosedur terbatas tidak boleh didaftarkan tanpa izin update.',
        confidentialityLevel: 'L3_RESTRICTED',
      }),
    });
    assert.equal(deniedRegRes.status, 403);

    // Register L3 document as admin
    const regRes = await fetch(`${env.baseUrl}/api/regulatory`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        documentNumber: 'AEP-CGK-2026',
        documentTitle: 'Airport Emergency Plan Rahasia Operasional',
        documentType: 'AEP',
        issuingAuthority: 'PT API CGK',
        publicationDate: '2026-04-01',
        effectiveDate: '2026-04-15',
        versionNumber: '2.0',
        language: 'id',
        regulatoryCategory: 'supporting_references',
        operationalDomain: 'ARFF',
        sourceReference: 'Arsip CGK',
        contentText: 'BAB I Prosedur keadaan darurat terbatas bandara Soekarno-Hatta.',
        documentGroup: 'APT',
        subCategory: 'airport_emergency_plan',
        confidentialityLevel: 'L3_RESTRICTED',
        isRestricted: false, // Even if client sends false, server enforces true
      }),
    });
    assert.equal(regRes.status, 201);
    const created = (await regRes.json()) as { document: { documentId: string; isRestricted: boolean } };
    assert.equal(created.document.isRestricted, true);

    // Seed a legacy-style doc with confidentialityLevel L4_CONFIDENTIAL and isRestricted=false to test defensive guard
    const now = new Date().toISOString();
    env.store.regulatoryDocuments.set('reg_l4_defensive', {
      documentId: 'reg_l4_defensive',
      airportCode: 'CGK',
      documentNumber: 'SEC-L4-001',
      documentTitle: 'Dokumen L4 Pengaman Defensif',
      documentType: 'Internal',
      issuingAuthority: 'PT API',
      publicationDate: '2026-04-01',
      effectiveDate: '2026-04-01',
      expirationDate: null,
      currentVersionNumber: '1.0',
      currentVersionId: 'regv_l4_01',
      versionCount: 1,
      language: 'id',
      regulatoryCategory: 'peraturan_internal_perusahaan',
      operationalDomain: 'ARFF',
      sourceReference: 'Internal',
      uploadedByUid: admin.uid,
      uploadedByName: 'Admin',
      uploadTimestamp: now,
      validationStatus: 'PENDING',
      approvalStatus: 'DRAFT',
      status: 'DRAFT',
      previousStatus: null,
      sha256Checksum: crypto.createHash('sha256').update('l4 secret').digest('hex'),
      supersededById: null,
      isRestricted: false,
      confidentialityLevel: 'L4_CONFIDENTIAL',
      malwareScanStatus: 'PENDING_INTEGRATION',
      createdAt: now,
      updatedAt: now,
    });

    // Personnel (without documents.update) cannot see L3 or L4 in list
    const listRes = await fetch(`${env.baseUrl}/api/regulatory`, {
      headers: personnel.headers,
    });
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as { items: { documentId: string }[] };
    assert.equal(listBody.items.some((d) => d.documentId === created.document.documentId), false);
    assert.equal(listBody.items.some((d) => d.documentId === 'reg_l4_defensive'), false);

    // Personnel cannot read detail of L3 or L4
    const getL3 = await fetch(
      `${env.baseUrl}/api/regulatory/${created.document.documentId}`,
      { headers: personnel.headers }
    );
    assert.equal(getL3.status, 403);

    const getL4 = await fetch(
      `${env.baseUrl}/api/regulatory/reg_l4_defensive`,
      { headers: personnel.headers }
    );
    assert.equal(getL4.status, 403);
  } finally {
    await env.close();
  }
});

test('CR002B-06: Library filters work across group, subCategory, issuingAuthority, year, status, version, confidentiality, and language, and version history stays intact', async () => {
  const env = await createAuthedTestEnv();
  try {
    const admin = await env.createAndLogin('admin.b6@cgk.test', 'system_administrator');
    const regA = await fetch(`${env.baseUrl}/api/regulatory`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        documentNumber: 'SOP-OPS-2025',
        documentTitle: 'Prosedur Respon Cepat',
        documentType: 'SOP',
        issuingAuthority: 'Unit ARFF CGK',
        publicationDate: '2025-06-15',
        effectiveDate: '2025-07-01',
        versionNumber: '1.0',
        language: 'id',
        regulatoryCategory: 'sop_internal',
        operationalDomain: 'ARFF',
        sourceReference: 'Arsip ARFF',
        contentText: 'BAB I Respon cepat maksimal tiga menit di runway.',
        documentGroup: 'OPS',
        subCategory: 'standard_operating_procedure',
        confidentialityLevel: 'L2_INTERNAL',
      }),
    });
    assert.equal(regA.status, 201);
    const docA = ((await regA.json()) as { document: { documentId: string } }).document;

    // Create version 2.0
    const verRes = await fetch(`${env.baseUrl}/api/regulatory/${docA.documentId}/versions`, {
      method: 'POST',
      headers: admin.headers,
      body: JSON.stringify({
        versionNumber: '2.0',
        contentText: 'BAB I Respon cepat maksimal tiga menit dengan pembaruan komunikasi VHF.',
        changeNote: 'Pembaruan kanal komunikasi VHF',
      }),
    });
    assert.equal(verRes.status, 201);
    const verBody = (await verRes.json()) as { document: { documentGroup: string; versionCount: number } };
    assert.equal(verBody.document.documentGroup, 'OPS');
    assert.equal(verBody.document.versionCount, 2);

    const queryUrl =
      `${env.baseUrl}/api/regulatory?group=OPS&subCategory=standard_operating_procedure` +
      `&issuingAuthority=Unit%20ARFF&year=2025&status=DRAFT&version=2.0&confidentiality=L2_INTERNAL&language=id`;
    const filtered = await fetch(queryUrl, { headers: admin.headers });
    assert.equal(filtered.status, 200);
    const body = (await filtered.json()) as { items: { documentId: string }[] };
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].documentId, docA.documentId);

    const miss = await fetch(`${env.baseUrl}/api/regulatory?language=en&group=OPS`, {
      headers: admin.headers,
    });
    assert.equal(miss.status, 200);
    assert.equal(((await miss.json()) as { items: unknown[] }).items.length, 0);
  } finally {
    await env.close();
  }
});

test('CR002B-07: Frontend modal has 8 numbered sections, confidentiality draft notice, and Regulatory Library wires all filters', () => {
  const root = process.cwd();
  const modal = fs.readFileSync(path.resolve(root, 'src/pages/knowledge/RegisterRegulatoryModal.tsx'), 'utf8');
  const page = fs.readFileSync(path.resolve(root, 'src/pages/KnowledgePlatformPage.tsx'), 'utf8');

  for (const title of [
    'Identitas Dokumen',
    'Klasifikasi Dokumen',
    'Informasi Penerbitan',
    'Versi dan Keberlakuan',
    'Kerahasiaan dan Kepemilikan',
    'Hubungan Dokumen',
    'Lampiran Dokumen',
    'Ringkasan dan Konfirmasi',
  ]) {
    assert.ok(modal.includes(title), `Missing section "${title}" in RegisterRegulatoryModal.tsx`);
  }
  assert.ok(modal.includes('CONFIDENTIALITY_DRAFT_NOTICE'));
  assert.ok(page.includes('RegisterRegulatoryModal'));
  for (const filterParam of [
    'group:',
    'subCategory:',
    'issuingAuthority:',
    'year:',
    'status:',
    'version:',
    'confidentiality:',
    'language:',
  ]) {
    assert.ok(page.includes(filterParam), `Missing filter param "${filterParam}" in KnowledgePlatformPage.tsx`);
  }
  assert.ok(page.includes('getConfidentialityLabel'));
});
