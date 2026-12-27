import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { MemoryStore } from '../server/store/memoryStore.ts';
import {
  PersistenceWriteError,
  Stage2FirestoreSync,
  type FirestoreLikeCollectionRef,
  type FirestoreLikeDb,
  type FirestoreLikeDocRef,
  type FirestoreLikeDocSnap,
  type FirestoreLikeQuery,
} from '../server/store/stage2FirestoreSync.ts';
import type { AuditEvent, UserRecord } from '../shared/types.ts';

class AtomicMockDb implements FirestoreLikeDb {
  public docs = new Map<string, Record<string, unknown>>();
  public failAuditWriteInTx = false;
  public failNextTx = false;
  private chain: Promise<void> = Promise.resolve();

  private clone<T>(v: T): T {
    return JSON.parse(JSON.stringify(v)) as T;
  }

  private snap(path: string): FirestoreLikeDocSnap {
    const id = path.split('/').pop() ?? '';
    const d = this.docs.get(path);
    return {
      id,
      exists: d !== undefined,
      data: () => (d ? this.clone(d) : undefined),
      ref: this.docRef(path),
    };
  }

  private docRef(path: string): FirestoreLikeDocRef {
    return {
      path,
      get: async () => this.snap(path),
      set: async (data) => {
        if (this.failAuditWriteInTx && path.startsWith('audit_logs/')) {
          throw new Error('MOCK_AUDIT_FAILURE');
        }
        this.docs.set(path, this.clone(data));
      },
      delete: async () => {
        this.docs.delete(path);
      },
      collection: (sub) => this.colRef(`${path}/${sub}`),
    } as FirestoreLikeDocRef & { path: string };
  }

  private query(prefix: string): FirestoreLikeQuery {
    return {
      orderBy: () => this.query(prefix),
      limit: () => this.query(prefix),
      get: async () => {
        const slash = `${prefix}/`;
        const docs: FirestoreLikeDocSnap[] = [];
        for (const k of this.docs.keys()) {
          if (!k.startsWith(slash)) continue;
          if (k.slice(slash.length).includes('/')) continue;
          docs.push(this.snap(k));
        }
        return { size: docs.length, docs };
      },
    };
  }

  private colRef(prefix: string): FirestoreLikeCollectionRef {
    const q = this.query(prefix);
    return {
      doc: (id) => this.docRef(`${prefix}/${id}`),
      get: () => q.get(),
      orderBy: () => q,
      limit: () => q,
    };
  }

  public collection(name: string): FirestoreLikeCollectionRef {
    return this.colRef(name);
  }

  public batch() {
    const ops: Array<() => void> = [];
    return {
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => {
        const p = (ref as FirestoreLikeDocRef & { path: string }).path;
        ops.push(() => this.docs.set(p, this.clone(data)));
      },
      delete: (ref: FirestoreLikeDocRef) => {
        const p = (ref as FirestoreLikeDocRef & { path: string }).path;
        ops.push(() => this.docs.delete(p));
      },
      commit: async () => {
        for (const op of ops) op();
      },
    };
  }

  public async runTransaction<T>(
    fn: (tx: {
      get: (ref: FirestoreLikeDocRef) => Promise<FirestoreLikeDocSnap>;
      set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => void;
    }) => Promise<T>
  ): Promise<T> {
    const prev = this.chain;
    let release!: () => void;
    this.chain = new Promise<void>((r) => {
      release = r;
    });
    await prev;
    try {
      if (this.failNextTx) {
        this.failNextTx = false;
        throw new Error('MOCK_TX_ABORTED');
      }
      const staged = new Map<string, Record<string, unknown>>();
      const result = await fn({
        get: async (ref) => this.snap((ref as FirestoreLikeDocRef & { path: string }).path),
        set: (ref, data) => {
          const p = (ref as FirestoreLikeDocRef & { path: string }).path;
          if (this.failAuditWriteInTx && p.startsWith('audit_logs/')) {
            throw new Error('MOCK_AUDIT_TX_FAILURE');
          }
          staged.set(p, this.clone(data));
        },
      });
      for (const [k, v] of staged.entries()) {
        this.docs.set(k, v);
      }
      return result;
    } finally {
      release();
    }
  }
}

function makeUser(uid: string, overrides: Partial<UserRecord> = {}): UserRecord {
  const now = new Date().toISOString();
  return {
    uid,
    displayName: 'Freeze Admin',
    email: `${uid}@example.test`,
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
    ...overrides,
  };
}

function makeAudit(eventId: string, uid: string): AuditEvent {
  return {
    eventId,
    actorUid: uid,
    actorEmail: `${uid}@example.test`,
    actorRole: 'system_administrator',
    airportCode: 'CGK',
    action: 'auth.bootstrap',
    resourceType: 'user',
    resourceId: uid,
    result: 'SUCCESS',
    timestamp: new Date().toISOString(),
    correlationId: 'cor_freeze_test',
    metadata: {},
  };
}

test('FREEZE-001: claimBootstrapLockAtomic writes system_bootstrap/CGK, users, exact 3-field admins marker, and audit atomically', async () => {
  const db = new AtomicMockDb();
  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db, { projectId: 'synth', databaseId: 'synth-db' });

  const user = makeUser('fb_freeze_001');
  const outcome = await sync.claimBootstrapLockAtomic({
    lock: {
      locked: true,
      airportCode: 'CGK',
      bootstrappedUid: user.uid,
      bootstrappedAt: user.createdAt,
      lockReason: 'controlled_uid_bootstrap',
    },
    user,
    auditEvent: makeAudit('evt_boot_001', user.uid),
  });

  assert.equal(outcome, 'committed');
  assert.equal(db.docs.get('system_bootstrap/CGK')?.locked, true);
  assert.equal(db.docs.get(`users/${user.uid}`)?.role, 'system_administrator');
  const marker = db.docs.get(`admins/${user.uid}`);
  assert.ok(marker);
  assert.deepEqual(Object.keys(marker).sort(), ['createdAt', 'email', 'uid']);
  assert.equal(marker.uid, user.uid);
  assert.equal(marker.email, user.email);
  assert.equal(db.docs.get('audit_logs/evt_boot_001')?.action, 'auth.bootstrap');
});

test('FREEZE-002: audit write failure aborts transaction with zero partial writes (no orphan sentinel/user/admin)', async () => {
  const db = new AtomicMockDb();
  db.failAuditWriteInTx = true;
  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db, { projectId: 'synth', databaseId: 'synth-db' });

  const user = makeUser('fb_freeze_002');
  await assert.rejects(
    () =>
      sync.claimBootstrapLockAtomic({
        lock: {
          locked: true,
          airportCode: 'CGK',
          bootstrappedUid: user.uid,
          bootstrappedAt: user.createdAt,
          lockReason: 'controlled_uid_bootstrap',
        },
        user,
        auditEvent: makeAudit('evt_boot_002', user.uid),
      }),
    PersistenceWriteError
  );

  assert.equal(db.docs.has('system_bootstrap/CGK'), false);
  assert.equal(db.docs.has(`users/${user.uid}`), false);
  assert.equal(db.docs.has(`admins/${user.uid}`), false);
  assert.equal(db.docs.has('audit_logs/evt_boot_002'), false);
});

test('FREEZE-003 & FREEZE-004: reconcileBootstrapSentinel enforces admins registry consistency, active status, CGK scope, and valid airportCode', async () => {
  const db = new AtomicMockDb();
  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db, { projectId: 'synth', databaseId: 'synth-db' });

  // User exists in users/ without admins/ marker -> rejected!
  const orphan = makeUser('fb_no_registry');
  db.docs.set(`users/${orphan.uid}`, { ...orphan });
  const rMissingReg = await sync.reconcileBootstrapSentinel({
    existingAdminUid: orphan.uid,
    operatorUid: orphan.uid,
    operatorEmail: orphan.email,
    correlationId: 'cor_freeze_003',
  });
  assert.equal(rMissingReg.status, 'rejected_invalid_admin');
  assert.equal(rMissingReg.reason, 'admin_registry_missing_or_mismatch');
  assert.equal(db.docs.has('system_bootstrap/CGK'), false);

  // User has wrong airportScope (SUB) even with admins marker -> rejected!
  const subAdmin = makeUser('fb_sub_only', { airportScope: ['SUB'] });
  db.docs.set(`users/${subAdmin.uid}`, { ...subAdmin });
  db.docs.set(`admins/${subAdmin.uid}`, { uid: subAdmin.uid, email: subAdmin.email, createdAt: subAdmin.createdAt });
  const rBadScope = await sync.reconcileBootstrapSentinel({
    airportCode: 'CGK',
    existingAdminUid: subAdmin.uid,
    operatorUid: subAdmin.uid,
    operatorEmail: subAdmin.email,
    correlationId: 'cor_freeze_004a',
  });
  assert.equal(rBadScope.status, 'rejected_invalid_admin');
  assert.equal(rBadScope.reason, 'admin_user_not_eligible');

  // Suspended admin -> rejected!
  const suspAdmin = makeUser('fb_susp_adm', { accountStatus: 'suspended' });
  db.docs.set(`users/${suspAdmin.uid}`, { ...suspAdmin });
  db.docs.set(`admins/${suspAdmin.uid}`, { uid: suspAdmin.uid, email: suspAdmin.email, createdAt: suspAdmin.createdAt });
  const rSusp = await sync.reconcileBootstrapSentinel({
    existingAdminUid: suspAdmin.uid,
    operatorUid: suspAdmin.uid,
    operatorEmail: suspAdmin.email,
    correlationId: 'cor_freeze_004b',
  });
  assert.equal(rSusp.status, 'rejected_invalid_admin');

  // Invalid airportCode path -> rejected!
  const rBadPath = await sync.reconcileBootstrapSentinel({
    airportCode: 'CGK/../../X',
    existingAdminUid: orphan.uid,
    operatorUid: orphan.uid,
    operatorEmail: orphan.email,
    correlationId: 'cor_freeze_004c',
  });
  assert.equal(rBadPath.status, 'rejected_invalid_admin');
  assert.equal(rBadPath.reason, 'invalid_airport_code');
});

test('FREEZE-005 & FREEZE-006: concurrent reconcileBootstrapSentinel commits once and returns NO-OP (already_locked) for all other callers', async () => {
  const db = new AtomicMockDb();
  const admin = makeUser('fb_conc_admin');
  db.docs.set(`users/${admin.uid}`, { ...admin });
  db.docs.set(`admins/${admin.uid}`, { uid: admin.uid, email: admin.email, createdAt: admin.createdAt });

  const store = new MemoryStore();
  const sync = new Stage2FirestoreSync();
  await sync.attachAndHydrate(store, db, { projectId: 'synth', databaseId: 'synth-db' });

  const results = await Promise.all([
    sync.reconcileBootstrapSentinel({ existingAdminUid: admin.uid, operatorUid: admin.uid, operatorEmail: admin.email, correlationId: 'c1' }),
    sync.reconcileBootstrapSentinel({ existingAdminUid: admin.uid, operatorUid: admin.uid, operatorEmail: admin.email, correlationId: 'c2' }),
    sync.reconcileBootstrapSentinel({ existingAdminUid: admin.uid, operatorUid: admin.uid, operatorEmail: admin.email, correlationId: 'c3' }),
  ]);

  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, ['already_locked', 'already_locked', 'reconciled']);

  const audits = [...db.docs.keys()].filter((k) => k.startsWith('audit_logs/'));
  assert.equal(audits.length, 1);
  assert.equal(db.docs.get(audits[0])?.action, 'admin.action');
  assert.equal(
    (db.docs.get(audits[0])?.metadata as Record<string, unknown>)?.historicalBootstrapFabricated,
    false
  );
});

test('FREEZE-007: production rejects non-transactional fallback and ALLOW_IN_MEMORY_ADAPTER override', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevAllow = process.env.ALLOW_IN_MEMORY_ADAPTER;
  const prevSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.ALLOW_IN_MEMORY_ADAPTER = 'true';
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString('base64url');

  try {
    const dbNoTx = {
      collection: () => ({
        doc: () => ({
          get: async () => ({ exists: false, data: () => undefined }),
          set: async () => {},
          delete: async () => {},
          collection: () => {
            throw new Error('unused');
          },
        }),
        get: async () => ({ size: 0, docs: [] }),
      }),
      batch: () => ({ set: () => {}, delete: () => {}, commit: async () => {} }),
    } as unknown as FirestoreLikeDb;

    const store = new MemoryStore();
    const sync = new Stage2FirestoreSync();
    await sync.attachAndHydrate(store, dbNoTx, { projectId: 'synth', databaseId: 'synth-db' });

    assert.equal(sync.isStrictPersistenceMode(), true);
    const user = makeUser('fb_prod_notx');
    await assert.rejects(
      () =>
        sync.claimBootstrapLockAtomic({
          lock: {
            locked: true,
            airportCode: 'CGK',
            bootstrappedUid: user.uid,
            bootstrappedAt: user.createdAt,
            lockReason: 'controlled_uid_bootstrap',
          },
          user,
          auditEvent: makeAudit('evt_notx', user.uid),
        }),
      PersistenceWriteError
    );
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevAllow === undefined) delete process.env.ALLOW_IN_MEMORY_ADAPTER;
    else process.env.ALLOW_IN_MEMORY_ADAPTER = prevAllow;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
  }
});
