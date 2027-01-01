import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import {
  Stage2FirestoreSync,
  type FirestoreLikeCollectionRef,
  type FirestoreLikeDb,
  type FirestoreLikeDocRef,
  type FirestoreLikeDocSnap,
  type FirestoreLikeQuery,
} from '../server/store/stage2FirestoreSync.ts';
import { getRolePermissions, ROLE_DEFINITIONS } from '../shared/rbac.ts';
import { createTestSsoVerifier } from './helpers/testSsoVerifier.ts';
import { TestOnlyMalwareScanner } from './helpers/testMalwareScanner.ts';
import { issueSessionToken } from '../server/security/tokens.ts';
import type { AuditEvent, UserRecord } from '../shared/types.ts';

const testSso = createTestSsoVerifier();
const makeSyntheticToken = testSso.register;
const verifySyntheticTestToken = testSso.verifyIdToken;

/**
 * Isolated Mock Firestore Adapter (CR-AUTH-002B Mock Persistence Testing).
 * NOTE: Mock testing verifies application persistence contracts, bounded hydration,
 * failure handling, and concurrency-safe rollback. It does NOT replace actual
 * Cloud Firestore or Java Emulator integration verification.
 */
class MockFirestoreAdapter implements FirestoreLikeDb {
  public docs = new Map<string, Record<string, unknown>>();
  public failReadCollections = new Set<string>();
  public failNextBatchCommit = false;
  public batchCommitHook?: (
    writes: ReadonlyArray<{ op: 'set' | 'delete'; data?: Record<string, unknown> }>
  ) => Promise<void>;
  public queryStats: Array<{ path: string; usedOrderBy: boolean; usedLimit: number | null }> = [];

  private clone(data: Record<string, unknown>): Record<string, unknown> {
    return JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
  }

  private makeSnap(path: string): FirestoreLikeDocSnap {
    const id = path.split('/').pop() ?? '';
    const data = this.docs.get(path);
    return {
      id,
      exists: data !== undefined,
      data: () => (data ? this.clone(data) : undefined),
      ref: this.makeDocRef(path),
    };
  }

  private makeDocRef(path: string): FirestoreLikeDocRef {
    return {
      get: async () => {
        const col = path.split('/')[0];
        if (this.failReadCollections.has(col) || this.failReadCollections.has(path)) {
          throw new Error(`MOCK_READ_ERROR:${path}`);
        }
        return this.makeSnap(path);
      },
      set: async (data) => {
        this.docs.set(path, this.clone(data));
      },
      delete: async () => {
        this.docs.delete(path);
      },
      collection: (subName) => this.makeCollectionRef(`${path}/${subName}`),
    };
  }

  private makeQuery(
    prefix: string,
    orderByField: string | null = null,
    direction: 'asc' | 'desc' = 'desc',
    limitCount: number | null = null
  ): FirestoreLikeQuery {
    return {
      orderBy: (field, dir = 'desc') => this.makeQuery(prefix, field, dir, limitCount),
      limit: (n) => this.makeQuery(prefix, orderByField, direction, n),
      get: async () => {
        const rootCol = prefix.split('/')[0];
        if (this.failReadCollections.has(rootCol) || this.failReadCollections.has(prefix)) {
          throw new Error(`MOCK_READ_ERROR:${prefix}`);
        }
        this.queryStats.push({
          path: prefix,
          usedOrderBy: orderByField !== null,
          usedLimit: limitCount,
        });
        const prefixSlash = `${prefix}/`;
        const matches: FirestoreLikeDocSnap[] = [];
        for (const key of this.docs.keys()) {
          if (!key.startsWith(prefixSlash)) continue;
          const rest = key.slice(prefixSlash.length);
          if (rest.includes('/')) continue; // direct children only
          matches.push(this.makeSnap(key));
        }
        if (orderByField) {
          matches.sort((a, b) => {
            const av = String((a.data() ?? {})[orderByField] ?? '');
            const bv = String((b.data() ?? {})[orderByField] ?? '');
            if (av === bv) return 0;
            return direction === 'desc' ? (av < bv ? 1 : -1) : av < bv ? -1 : 1;
          });
        }
        const bounded = limitCount !== null ? matches.slice(0, limitCount) : matches;
        return { size: bounded.length, docs: bounded };
      },
    };
  }

  private makeCollectionRef(prefix: string): FirestoreLikeCollectionRef {
    const baseQuery = this.makeQuery(prefix);
    return {
      doc: (id) => this.makeDocRef(`${prefix}/${id}`),
      get: () => baseQuery.get(),
      orderBy: (field, dir) => baseQuery.orderBy!(field, dir),
      limit: (n) => baseQuery.limit!(n),
    };
  }

  public collection(name: string): FirestoreLikeCollectionRef {
    return this.makeCollectionRef(name);
  }

  public batch() {
    const pending: Array<() => void> = [];
    const writeMeta: Array<{ op: 'set' | 'delete'; data?: Record<string, unknown> }> = [];
    return {
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => {
        writeMeta.push({ op: 'set', data });
        pending.push(() => {
          void ref.set(data);
        });
      },
      delete: (ref: FirestoreLikeDocRef) => {
        writeMeta.push({ op: 'delete' });
        pending.push(() => {
          void ref.delete();
        });
      },
      commit: async () => {
        if (this.batchCommitHook) {
          await this.batchCommitHook(writeMeta);
        }
        if (this.failNextBatchCommit) {
          this.failNextBatchCommit = false;
          throw new Error('MOCK_BATCH_COMMIT_FAILED');
        }
        for (const fn of pending) fn();
      },
    };
  }

  public async runTransaction<T>(
    updateFn: (tx: {
      get: (ref: FirestoreLikeDocRef) => Promise<FirestoreLikeDocSnap>;
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => void;
    }) => Promise<T>
  ): Promise<T> {
    const staged: Array<() => Promise<unknown>> = [];
    const result = await updateFn({
      get: (ref) => ref.get(),
      set: (ref, data) => {
        staged.push(() => ref.set(data));
      },
    });
    for (const op of staged) await op();
    return result;
  }
}

async function withServer<T>(
  store: MemoryStore,
  run: (
    baseUrl: string,
    container: ReturnType<typeof createApp>
  ) => Promise<T>,
  options: { scanner?: boolean } = {}
): Promise<T> {
  const container = createApp(store, {
    verifyIdToken: verifySyntheticTestToken,
    ...(options.scanner ? { malwareScanner: new TestOnlyMalwareScanner('CLEAN') } : {}),
  });
  const server = container.app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    return await run(`http://127.0.0.1:${port}`, container);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function makeSyntheticAdmin(uid = 'uid_admin_persist_01'): UserRecord {
  const now = new Date().toISOString();
  return {
    uid,
    displayName: 'Admin Uji CGK',
    email: 'admin.uji@example.invalid',
    department: 'ARFF Division',
    position: 'System Administrator',
    role: 'system_administrator',
    airportScope: ['CGK'],
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    createdAt: now,
    updatedAt: now,
    createdBy: 'controlled-uid-bootstrap',
    updatedBy: 'controlled-uid-bootstrap',
    lastLoginAt: now,
  };
}

function seedAdmin(db: MockFirestoreAdapter, admin: UserRecord): void {
  db.docs.set(`users/${admin.uid}`, { ...admin });
  db.docs.set('system_bootstrap/CGK', {
    locked: true,
    airportCode: 'CGK',
    bootstrappedUid: admin.uid,
    bootstrappedAt: admin.createdAt,
    lockReason: 'controlled_uid_bootstrap',
  });
}

async function apiJson(
  baseUrl: string,
  path: string,
  init: RequestInit & { cookie?: string } = {}
) {
  const headers: Record<string, string> = {
    Origin: baseUrl,
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.cookie) headers.Cookie = init.cookie;
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { res, json, text };
}

test('PERSIST-001: user registration persists in Firestore and survives backend restart', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);

  const store1 = new MemoryStore();
  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db, { projectId: 'mock-proj', databaseId: 'mock-db' });
    const { token } = issueSessionToken(store1, admin.uid);
    const cookie = `arff_session=${encodeURIComponent(token)}`;
    const createRes = await apiJson(baseUrl, '/api/users', {
      method: 'POST',
      cookie,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: 'uid_officer_p01',
        displayName: 'Petugas Satu',
        email: 'petugas1@example.invalid',
        department: 'Operasional PKP-PK',
        position: 'Petugas',
        role: 'operational_officer',
        emailVerified: true,
        allowlisted: true,
        accountStatus: 'active',
      }),
    });
    assert.equal(createRes.res.status, 201);
  });

  // Simulate full restart with empty MemoryStore
  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  const status = await sync2.attachAndHydrate(store2, db, { projectId: 'mock-proj', databaseId: 'mock-db' });
  assert.equal(status.hydrationStatus, 'complete');
  assert.equal(status.persistenceState, 'PERSISTENT_FIRESTORE');
  const recovered = store2.users.get('uid_officer_p01');
  assert.ok(recovered);
  assert.equal(recovered.email, 'petugas1@example.invalid');
  assert.equal(store2.emailIndex.get('petugas1@example.invalid'), 'uid_officer_p01');
});

test('PERSIST-002: initial administrator persists after restart without reprovisioning', async () => {
  const db = new MockFirestoreAdapter();
  const prevEnv = process.env.INITIAL_ADMIN_UID;
  process.env.INITIAL_ADMIN_UID = 'uid_boot_admin_p02';
  try {
    const store1 = new MemoryStore();
    await withServer(store1, async (baseUrl, c) => {
      await c.firestoreSync.attachAndHydrate(store1, db);
      const token = makeSyntheticToken({
        uid: 'uid_boot_admin_p02',
        email: 'boot.admin@example.invalid',
        email_verified: true,
        name: 'Boot Admin',
      });
      const res = await apiJson(baseUrl, '/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token, displayName: 'Boot Admin', position: 'System Admin' }),
      });
      assert.equal(res.res.status, 201);
    });

    const store2 = new MemoryStore();
    await withServer(store2, async (baseUrl, c) => {
      await c.firestoreSync.attachAndHydrate(store2, db);
      assert.equal(c.services.auth.isBootstrapRequired(), false);
      assert.equal(store2.users.get('uid_boot_admin_p02')?.role, 'system_administrator');
      assert.equal(store2.bootstrapLock?.locked, true);
      const retry = await apiJson(baseUrl, '/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: makeSyntheticToken({
            uid: 'uid_boot_admin_p02',
            email: 'boot.admin@example.invalid',
            email_verified: true,
          }),
        }),
      });
      assert.equal(retry.res.status, 409);
      assert.equal(retry.json.error.code, 'BOOTSTRAP_LOCKED');
    });
  } finally {
    if (prevEnv === undefined) delete process.env.INITIAL_ADMIN_UID;
    else process.env.INITIAL_ADMIN_UID = prevEnv;
  }
});

test('PERSIST-003: RBAC 10x18 matrix and assigned role survive restart', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  const officer: UserRecord = {
    ...admin,
    uid: 'uid_role_p03',
    email: 'role.p03@example.invalid',
    role: 'operational_officer',
  };
  db.docs.set(`users/${officer.uid}`, { ...officer });

  const store1 = new MemoryStore();
  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db);
    const { token } = issueSessionToken(store1, admin.uid);
    const res = await apiJson(baseUrl, `/api/users/${officer.uid}/role`, {
      method: 'PATCH',
      cookie: `arff_session=${encodeURIComponent(token)}`,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'safety_risk_officer' }),
    });
    assert.equal(res.res.status, 200);
  });

  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db);
  assert.equal(store2.users.get('uid_role_p03')?.role, 'safety_risk_officer');
  assert.equal(Object.keys(ROLE_DEFINITIONS).length, 10);
  assert.deepEqual(
    getRolePermissions('safety_risk_officer'),
    getRolePermissions(store2.users.get('uid_role_p03')!.role)
  );
});

test('PERSIST-004: account status changes (suspended) persist across restart and block login', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('users/uid_susp_p04', {
    ...admin,
    uid: 'uid_susp_p04',
    email: 'susp.p04@example.invalid',
    role: 'evaluator',
    accountStatus: 'active',
  });

  const store1 = new MemoryStore();
  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db);
    const { token } = issueSessionToken(store1, admin.uid);
    const res = await apiJson(baseUrl, '/api/users/uid_susp_p04/status', {
      method: 'PATCH',
      cookie: `arff_session=${encodeURIComponent(token)}`,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountStatus: 'suspended', reason: 'Mutasi tugas uji' }),
    });
    assert.equal(res.res.status, 200);
  });

  const store2 = new MemoryStore();
  await withServer(store2, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store2, db);
    assert.equal(store2.users.get('uid_susp_p04')?.accountStatus, 'suspended');
    const loginRes = await apiJson(baseUrl, '/api/auth/firebase-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: makeSyntheticToken({
          uid: 'uid_susp_p04',
          email: 'susp.p04@example.invalid',
          email_verified: true,
        }),
      }),
    });
    assert.equal(loginRes.res.status, 403);
    assert.equal(loginRes.json.error.code, 'ACCOUNT_SUSPENDED');
  });
});

test('PERSIST-005: bootstrap lock sentinel remains locked across restarts even if admin doc missing', async () => {
  const db = new MockFirestoreAdapter();
  db.docs.set('system_bootstrap/CGK', {
    locked: true,
    airportCode: 'CGK',
    bootstrappedUid: 'uid_historical_admin',
    bootstrappedAt: '2026-01-01T00:00:00.000Z',
    lockReason: 'controlled_uid_bootstrap',
  });

  const store = new MemoryStore();
  await withServer(store, async (_baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store, db);
    assert.equal(store.bootstrapLock?.locked, true);
    assert.equal(c.services.auth.isBootstrapRequired(), false);
  });
});

test('PERSIST-006: system configuration recovers persisted values after restart', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);

  const store1 = new MemoryStore();
  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db);
    const { token } = issueSessionToken(store1, admin.uid);
    const res = await apiJson(baseUrl, '/api/system/config', {
      method: 'PATCH',
      cookie: `arff_session=${encodeURIComponent(token)}`,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxUploadSizeBytes: 12 * 1024 * 1024, sessionTtlMinutes: 240 }),
    });
    assert.equal(res.res.status, 200);
  });

  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db);
  assert.equal(store2.config.maxUploadSizeBytes, 12 * 1024 * 1024);
  assert.equal(store2.config.sessionTtlMinutes, 240);
  assert.equal(store2.config.updatedBy, admin.uid);
});

test('PERSIST-007: document metadata persists and recovers with bounded startup hydration', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);

  for (let i = 1; i <= 5; i += 1) {
    db.docs.set(`documents/doc_p07_${i}`, {
      documentId: `doc_p07_${i}`,
      documentName: `Dokumen Uji ${i}`,
      documentType: 'SOP / Prosedur',
      moduleCode: 'TATA_KELOLA',
      airportCode: 'CGK',
      ownerUid: admin.uid,
      ownerName: admin.displayName,
      storagePath: `airports/CGK/documents/TATA_KELOLA/doc_p07_${i}/v1.pdf`,
      originalFileName: `doc${i}.pdf`,
      mimeType: 'application/pdf',
      fileSize: 1024,
      version: '1.0',
      currentVersionId: `ver_p07_${i}`,
      versionCount: 1,
      status: 'quarantined',
      description: '',
      createdAt: `2026-01-0${i}T00:00:00.000Z`,
      updatedAt: `2026-01-0${i}T00:00:00.000Z`,
    });
  }

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const status = await sync.attachAndHydrate(store, db, { limits: { maxDocuments: 3 } });
  assert.equal(status.hydratedCounts.documents, 3);
  assert.equal(store.documents.size, 3);
  assert.equal(store.documents.has('doc_p07_5'), true);
  assert.equal(store.documents.has('doc_p07_1'), false);
  assert.ok(db.queryStats.some((q) => q.path === 'documents' && q.usedLimit === 3 && q.usedOrderBy));
});

test('PERSIST-008: document versions persist and support lazy fetchDocumentVersions()', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  const store1 = new MemoryStore();
  let createdDocId = '';

  await withServer(
    store1,
    async (baseUrl, c) => {
      await c.firestoreSync.attachAndHydrate(store1, db);
      const { token } = issueSessionToken(store1, admin.uid);
      const form = new FormData();
      form.append('file', new Blob(['%PDF-1.4\nARFF test'], { type: 'application/pdf' }), 'sop.pdf');
      form.append('documentName', 'SOP Uji Persistensi');
      form.append('documentType', 'SOP / Prosedur');
      form.append('moduleCode', 'TATA_KELOLA');
      form.append('version', '1.0');
      const res = await fetch(`${baseUrl}/api/documents`, {
        method: 'POST',
        headers: { Origin: baseUrl, Cookie: `arff_session=${encodeURIComponent(token)}` },
        body: form,
      });
      assert.equal(res.status, 201);
      const body = (await res.json()) as { document: { documentId: string } };
      createdDocId = body.document.documentId;
    },
    { scanner: true }
  );

  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db);
  assert.equal(store2.documents.has(createdDocId), true);
  assert.equal((store2.documentVersions.get(createdDocId) ?? []).length, 1);

  const lazyVersions = await sync2.fetchDocumentVersions(createdDocId, 10);
  assert.equal(lazyVersions.length, 1);
  assert.equal(lazyVersions[0].version, '1.0');
});

test('PERSIST-009: audit logs use bounded hydration, deduplicate entries, and support lazy getById', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);

  for (let i = 1; i <= 10; i += 1) {
    const id = `aud_p09_${String(i).padStart(2, '0')}`;
    const ev: AuditEvent = {
      eventId: id,
      actorUid: admin.uid,
      actorEmail: admin.email,
      actorRole: admin.role,
      airportCode: 'CGK',
      action: 'admin.action',
      resourceType: 'test',
      resourceId: `res_${i}`,
      timestamp: `2026-02-${String(i).padStart(2, '0')}T10:00:00.000Z`,
      result: 'SUCCESS',
      correlationId: `cor_p09_${i}`,
      metadata: {},
    };
    db.docs.set(`audit_logs/${id}`, { ...ev });
  }

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const status = await sync.attachAndHydrate(store, db, { limits: { maxAuditLogs: 4 } });
  assert.equal(status.hydratedCounts.auditLogs, 4);
  assert.equal(store.auditEvents.length, 4);
  assert.equal(store.auditEvents.some((e) => e.eventId === 'aud_p09_10'), true);
  assert.equal(store.auditEvents.some((e) => e.eventId === 'aud_p09_01'), false);

  const older = await sync.fetchAuditEventById('aud_p09_01');
  assert.ok(older);
  assert.equal(older.resourceId, 'res_1');
});

test('PERSIST-010: AEP scenarios persist and recover after restart', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);

  const store1 = new MemoryStore();
  let scenarioId = '';
  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db);
    const { token } = issueSessionToken(store1, admin.uid);
    const res = await apiJson(baseUrl, '/api/exercises/scenarios', {
      method: 'POST',
      cookie: `arff_session=${encodeURIComponent(token)}`,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'AEP-P10',
        title: 'Skenario Uji Persistensi Runway',
        category: 'kecelakaan_pesawat',
        level: 'tabletop',
        location: 'Runway 25R',
        objective: 'Menguji pemulihan skenario AEP setelah restart server.',
        durationMinutes: 60,
      }),
    });
    assert.equal(res.res.status, 201);
    scenarioId = res.json.scenario.scenarioId;
  });

  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db);
  assert.equal(store2.aepScenarios.get(scenarioId)?.code, 'AEP-P10');
});

test('PERSIST-011: exercises and attendance subcollections recover after restart', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  const store1 = new MemoryStore();
  let exerciseId = '';

  await withServer(store1, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store1, db);
    const cookie = `arff_session=${encodeURIComponent(issueSessionToken(store1, admin.uid).token)}`;
    const scRes = await apiJson(baseUrl, '/api/exercises/scenarios', {
      method: 'POST',
      cookie,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'AEP-P11',
        title: 'Skenario Uji Absensi',
        category: 'kebakaran_fasilitas',
        level: 'drill_rutin',
        location: 'Fire Station Utama',
        objective: 'Memastikan jadwal dan absensi tersimpan persisten.',
        durationMinutes: 45,
      }),
    });
    const exRes = await apiJson(baseUrl, '/api/exercises', {
      method: 'POST',
      cookie,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Drill Uji P11',
        scenarioId: scRes.json.scenario.scenarioId,
        scheduledDate: '2026-12-30',
        startTime: '08:00',
        endTime: '09:30',
        location: 'Apron Terminal 3',
        commanderName: 'Komandan Uji',
        shiftUnit: 'Regu A',
        targetParticipants: 20,
      }),
    });
    assert.equal(exRes.res.status, 201);
    exerciseId = exRes.json.exercise.exerciseId;

    const attRes = await apiJson(baseUrl, `/api/exercises/${exerciseId}/attendance`, {
      method: 'POST',
      cookie,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personnelName: 'Personel Uji',
        nip: '000011',
        unitPosition: 'Firefighter',
        shift: 'Regu A',
        status: 'hadir',
        checkInTime: '07:55',
      }),
    });
    assert.equal(attRes.res.status, 201);
  });

  const store2 = new MemoryStore();
  const sync2 = new Stage2FirestoreSync();
  await sync2.attachAndHydrate(store2, db);
  assert.equal(store2.exercises.get(exerciseId)?.totalPresent, 1);
  assert.equal((store2.exerciseAttendance.get(exerciseId) ?? []).length, 1);
});

test('PERSIST-012: session hydration restores only active unexpired unrevoked sessions', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  const future = Date.now() + 3600_000;
  const past = Date.now() - 3600_000;
  db.docs.set('server_sessions/active_hash', {
    tokenHash: 'active_hash',
    uid: admin.uid,
    createdAt: new Date().toISOString(),
    expiresAt: future,
    revoked: false,
  });
  db.docs.set('server_sessions/expired_hash', {
    tokenHash: 'expired_hash',
    uid: admin.uid,
    createdAt: new Date().toISOString(),
    expiresAt: past,
    revoked: false,
  });
  db.docs.set('server_sessions/revoked_hash', {
    tokenHash: 'revoked_hash',
    uid: admin.uid,
    createdAt: new Date().toISOString(),
    expiresAt: future,
    revoked: true,
  });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const status = await sync.attachAndHydrate(store, db);
  assert.equal(status.hydratedCounts.serverSessions, 1);
  assert.equal(store.sessions.has('active_hash'), true);
  assert.equal(store.sessions.has('expired_hash'), false);
  assert.equal(store.sessions.has('revoked_hash'), false);
});

test('PERSIST-013: duplicate initialization and repeated audit entries are prevented', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('audit_logs/aud_dup_01', {
    eventId: 'aud_dup_01',
    actorUid: admin.uid,
    actorEmail: admin.email,
    actorRole: admin.role,
    airportCode: 'CGK',
    action: 'admin.action',
    resourceType: 'test',
    resourceId: 'dup',
    timestamp: '2026-03-01T00:00:00.000Z',
    result: 'SUCCESS',
    correlationId: 'cor_dup',
    metadata: {},
  });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db);
  await sync.attachAndHydrate(store, db);
  assert.equal(store.users.size, 1);
  assert.equal(store.auditEvents.length, 1);
});

test('PERSIST-014: critical database read failure fails closed and never enables bootstrap', async () => {
  const db = new MockFirestoreAdapter();
  db.failReadCollections.add('system_bootstrap');

  const store = new MemoryStore();
  await withServer(store, async (_baseUrl, c) => {
    const status = await c.firestoreSync.attachAndHydrate(store, db);
    assert.equal(status.hydrationStatus, 'failed');
    assert.equal(status.persistenceState, 'PERSISTENCE_UNAVAILABLE');
    assert.equal(store.persistenceHydrationFailed, true);
    assert.equal(c.services.auth.isBootstrapRequired(), false);
  });
});

test('PERSIST-015: partial non-critical hydration failure preserves loaded domains and reports partial status', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('system_config/CGK', {
    airportCode: 'CGK',
    maxUploadSizeBytes: 15 * 1024 * 1024,
    sessionTtlMinutes: 300,
    requireEmailVerification: true,
    requireAllowlist: true,
  });
  db.failReadCollections.add('exercises');

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const status = await sync.attachAndHydrate(store, db);
  assert.equal(status.hydrationStatus, 'partial');
  assert.ok(status.partialHydrationErrors.includes('exercises'));
  assert.equal(store.users.has(admin.uid), true);
  assert.equal(store.config.maxUploadSizeBytes, 15 * 1024 * 1024);
});

test('PERSIST-016: production blocks silent memory fallback and returns user-safe Indonesian message', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevAllow = process.env.ALLOW_IN_MEMORY_ADAPTER;
  process.env.NODE_ENV = 'production';
  process.env.ALLOW_IN_MEMORY_ADAPTER = 'true';
  try {
    const store = new MemoryStore();
    await withServer(store, async (baseUrl) => {
      const health = await apiJson(baseUrl, '/api/system/health');
      assert.equal(health.json.persistenceStatus, 'unavailable');
      assert.equal(health.json.persistenceState, 'PERSISTENCE_UNAVAILABLE');

      const usersRes = await apiJson(baseUrl, '/api/users');
      assert.equal(usersRes.res.status, 503);
      assert.equal(usersRes.json.error.code, 'PERSISTENCE_UNAVAILABLE');
      assert.equal(
        usersRes.json.error.message,
        'Sistem sementara belum dapat mengakses data. Silakan coba beberapa saat lagi.'
      );
      assert.equal(usersRes.text.includes('G1-REV-02'), false);
    });
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevAllow === undefined) delete process.env.ALLOW_IN_MEMORY_ADAPTER;
    else process.env.ALLOW_IN_MEMORY_ADAPTER = prevAllow;
  }
});

test('PERSIST-017: default initialization never overwrites existing persisted configuration', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('system_config/CGK', {
    airportCode: 'CGK',
    maxUploadSizeBytes: 25 * 1024 * 1024,
    sessionTtlMinutes: 120,
    requireEmailVerification: true,
    requireAllowlist: true,
    updatedAt: '2026-05-01T00:00:00.000Z',
    updatedBy: admin.uid,
  });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db);
  assert.equal(store.config.maxUploadSizeBytes, 25 * 1024 * 1024);
  assert.equal(store.config.sessionTtlMinutes, 120);
  // Persisted Firestore document remains untouched
  assert.equal(db.docs.get('system_config/CGK')?.maxUploadSizeBytes, 25 * 1024 * 1024);
});

test('PERSIST-018: startup hydration is idempotent across repeated executions', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('aep_scenarios/aep_idem', {
    scenarioId: 'aep_idem',
    airportCode: 'CGK',
    code: 'AEP-IDEM',
    title: 'Idempotent Scenario',
    category: 'lainnya',
    level: 'tabletop',
    location: 'CGK',
    objective: 'Test idempotency',
    procedures: '',
    requiredUnits: ['ARFF'],
    durationMinutes: 30,
    status: 'aktif',
    createdByUid: admin.uid,
    createdByName: admin.displayName,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const s1 = await sync.attachAndHydrate(store, db);
  const s2 = await sync.attachAndHydrate(store, db);
  const s3 = await sync.attachAndHydrate(store, db);
  assert.deepEqual(s1.hydratedCounts, s2.hydratedCounts);
  assert.deepEqual(s2.hydratedCounts, s3.hydratedCounts);
  assert.equal(store.aepScenarios.size, 1);
  assert.equal(store.users.size, 1);
});

test('PERSIST-019: concurrent user write failure rolls back only failing scope without clobbering committed user', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  const store = new MemoryStore();

  await withServer(store, async (baseUrl, c) => {
    await c.firestoreSync.attachAndHydrate(store, db);
    const cookie = `arff_session=${encodeURIComponent(issueSessionToken(store, admin.uid).token)}`;

    const failUid = `uid_fail_${crypto.randomUUID().slice(0, 8)}`;
    db.batchCommitHook = async (writes) => {
      const targetsFailUser = writes.some(
        (w) => w.op === 'set' && w.data?.uid === failUid
      );
      if (targetsFailUser) {
        throw new Error('MOCK_FIRST_COMMIT_FAIL');
      }
    };

    const [resA, resB] = await Promise.all([
      apiJson(baseUrl, '/api/users', {
        method: 'POST',
        cookie,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: failUid,
          displayName: 'User Gagal',
          email: 'gagal.p19@example.invalid',
          department: 'ARFF',
          position: 'Officer',
          role: 'operational_officer',
          emailVerified: true,
          allowlisted: true,
          accountStatus: 'active',
        }),
      }),
      apiJson(baseUrl, '/api/users', {
        method: 'POST',
        cookie,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: 'uid_ok_p19',
          displayName: 'User Sukses',
          email: 'sukses.p19@example.invalid',
          department: 'ARFF',
          position: 'Officer',
          role: 'operational_officer',
          emailVerified: true,
          allowlisted: true,
          accountStatus: 'active',
        }),
      }),
    ]);

    assert.equal(resA.res.status, 503);
    assert.equal(resA.json.error.code, 'PERSISTENCE_WRITE_FAILED');
    assert.equal(resB.res.status, 201);
    assert.equal(store.emailIndex.has('gagal.p19@example.invalid'), false);
    assert.equal(store.users.has('uid_ok_p19'), true);
    assert.equal(db.docs.has('users/uid_ok_p19'), true);
  });
});

test('PERSIST-020: Stage 2 collections remain hydrated alongside Stage 1 domains', async () => {
  const db = new MockFirestoreAdapter();
  const admin = makeSyntheticAdmin();
  seedAdmin(db, admin);
  db.docs.set('regulatory_documents/reg_p20', {
    documentId: 'reg_p20',
    title: 'ICAO Annex 14 Mock',
    airportCode: 'CGK',
  });
  db.docs.set('sop_documents/sop_p20', {
    sopId: 'sop_p20',
    title: 'SOP Pemadaman Mock',
    airportCode: 'CGK',
  });
  db.docs.set('knowledge_chunks/chk_p20', {
    chunkId: 'chk_p20',
    text: 'Chunk pengetahuan uji',
  });
  db.docs.set('processing_jobs/job_p20', {
    jobId: 'job_p20',
    status: 'completed',
  });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  const status = await sync.attachAndHydrate(store, db);
  assert.equal(status.hydrationStatus, 'complete');
  assert.equal(store.regulatoryDocuments.has('reg_p20'), true);
  assert.equal(store.sopDocuments.has('sop_p20'), true);
  assert.equal(store.knowledgeChunks.has('chk_p20'), true);
  assert.equal(store.processingJobs.has('job_p20'), true);
  assert.equal(store.users.has(admin.uid), true);
});
