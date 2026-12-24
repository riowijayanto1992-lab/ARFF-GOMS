import { AsyncLocalStorage } from 'node:async_hooks';
import type { Firestore } from 'firebase-admin/firestore';
import type {
  AiConversation,
  AiMessage,
  KnowledgeChunk,
  KnowledgeFeedback,
  KnowledgePublication,
  ProcessingJob,
  RegulatoryAnalysis,
  RegulatoryChangeItem,
  RegulatoryDocument,
  RegulatoryRelationship,
  RegulatoryVersion,
  SopApproval,
  SopDocument,
  SopVersion,
  VerifiedCitation,
} from '../../shared/knowledgeTypes.ts';
import type { AuditEvent, UserRecord } from '../../shared/types.ts';
import {
  getAdminFirestore,
  isPermissionDeniedError,
  probeAdminFirestoreAccess,
  type FirestoreAccessProbe,
} from '../firebase/admin.ts';
import type { MemoryStore, SessionRecord } from './memoryStore.ts';

export interface FirestoreLikeDocSnap {
  id: string;
  exists: boolean;
  data: () => Record<string, unknown> | undefined;
  ref: FirestoreLikeDocRef;
}

export interface FirestoreLikeQuerySnap {
  size: number;
  docs: FirestoreLikeDocSnap[];
}

export interface FirestoreLikeDocRef {
  set: (data: Record<string, unknown>) => Promise<unknown>;
  get: () => Promise<FirestoreLikeDocSnap>;
  delete: () => Promise<unknown>;
  collection: (name: string) => FirestoreLikeCollectionRef;
}

export interface FirestoreLikeCollectionRef {
  doc: (id: string) => FirestoreLikeDocRef;
  get: () => Promise<FirestoreLikeQuerySnap>;
}

export interface BootstrapLockRecord {
  locked: boolean;
  airportCode: string;
  bootstrappedUid: string;
  bootstrappedAt: string;
  lockReason: string;
}

export interface FirestoreLikeTransaction {
  get: (ref: FirestoreLikeDocRef) => Promise<FirestoreLikeDocSnap>;
  set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => unknown;
  create?: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => unknown;
}

export interface FirestoreLikeBatch {
  set: (ref: FirestoreLikeDocRef, data: Record<string, unknown>) => unknown;
  delete: (ref: FirestoreLikeDocRef) => unknown;
  commit: () => Promise<unknown>;
}

export interface FirestoreLikeDb {
  collection: (name: string) => FirestoreLikeCollectionRef;
  runTransaction?: <T>(updateFunction: (tx: FirestoreLikeTransaction) => Promise<T>) => Promise<T>;
  batch?: () => FirestoreLikeBatch;
}

export interface StagedWriteOp {
  op: string;
  collection: string;
  docId: string;
  subCollection?: string;
  subDocId?: string;
  type: 'set' | 'delete';
  ref: FirestoreLikeDocRef;
  data?: Record<string, unknown>;
}

export interface ScopedDeltaTracker {
  /** Shallow maps of pre-request entity JSON keyed by id (only touched keys are ever restored) */
  users: Map<string, string>;
  emailIndex: Map<string, string>;
  sessions: Map<string, string>;
  bootstrapLock: string | null;
  regulatoryDocuments: Map<string, string>;
  regulatoryVersions: Map<string, Map<string, string>>;
  regulatoryRelationships: Map<string, string>;
  sopDocuments: Map<string, string>;
  sopVersions: Map<string, Map<string, string>>;
  sopApprovals: Map<string, Map<string, string>>;
  processingJobs: Map<string, string>;
  knowledgeChunks: Map<string, string>;
  knowledgePublications: Map<string, string>;
  aiConversations: Map<string, string>;
  aiMessages: Map<string, Map<string, string>>;
  aiCitations: Map<string, string>;
  regulatoryAnalyses: Map<string, string>;
  regulatoryChangeItems: Map<string, Map<string, string>>;
  knowledgeFeedback: Map<string, string>;
  auditEvents: Map<string, string>;
}

interface BatchScopeContext {
  ops: StagedWriteOp[];
  store?: MemoryStore;
  tracker?: ScopedDeltaTracker;
  writtenSnapshots: Array<{ op: StagedWriteOp; writtenJson: string | null }>;
  rolledBack: boolean;
}

function serializeMap<V>(source: Map<string, V>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of source.entries()) {
    out.set(k, JSON.stringify(v));
  }
  return out;
}

function serializeNestedMap<V extends Record<string, any>>(
  source: Map<string, V[]>,
  idField: keyof V
): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  for (const [parentId, list] of source.entries()) {
    const inner = new Map<string, string>();
    for (const item of list) {
      inner.set(String(item[idField]), JSON.stringify(item));
    }
    out.set(parentId, inner);
  }
  return out;
}

function serializeArrayById<V extends Record<string, any>>(
  source: V[],
  idField: keyof V
): Map<string, string> {
  const out = new Map<string, string>();
  for (const item of source) {
    out.set(String(item[idField]), JSON.stringify(item));
  }
  return out;
}

export function createScopedDeltaTracker(store: MemoryStore): ScopedDeltaTracker {
  return {
    users: serializeMap(store.users),
    emailIndex: new Map(store.emailIndex),
    sessions: serializeMap(store.sessions),
    bootstrapLock: store.bootstrapLock ? JSON.stringify(store.bootstrapLock) : null,
    regulatoryDocuments: serializeMap(store.regulatoryDocuments),
    regulatoryVersions: serializeNestedMap(store.regulatoryVersions, 'versionId'),
    regulatoryRelationships: serializeArrayById(store.regulatoryRelationships, 'relationshipId'),
    sopDocuments: serializeMap(store.sopDocuments),
    sopVersions: serializeNestedMap(store.sopVersions, 'versionId'),
    sopApprovals: serializeNestedMap(store.sopApprovals, 'approvalId'),
    processingJobs: serializeMap(store.processingJobs),
    knowledgeChunks: serializeMap(store.knowledgeChunks),
    knowledgePublications: serializeArrayById(store.knowledgePublications, 'publicationId'),
    aiConversations: serializeMap(store.aiConversations),
    aiMessages: serializeNestedMap(store.aiMessages, 'messageId'),
    aiCitations: serializeMap(store.aiCitations),
    regulatoryAnalyses: serializeMap(store.regulatoryAnalyses),
    regulatoryChangeItems: serializeNestedMap(store.regulatoryChangeItems, 'changeId'),
    knowledgeFeedback: serializeArrayById(store.knowledgeFeedback, 'feedbackId'),
    auditEvents: serializeArrayById(store.auditEvents, 'eventId'),
  };
}

function readEntityJson(store: MemoryStore, op: StagedWriteOp): string | null {
  switch (op.collection) {
    case 'regulatory_documents':
      if (op.subCollection === 'versions' && op.subDocId) {
        const item = (store.regulatoryVersions.get(op.docId) ?? []).find(
          (v) => v.versionId === op.subDocId
        );
        return item ? JSON.stringify(item) : null;
      }
      return store.regulatoryDocuments.has(op.docId)
        ? JSON.stringify(store.regulatoryDocuments.get(op.docId))
        : null;
    case 'regulatory_relationships': {
      const item = store.regulatoryRelationships.find((r) => r.relationshipId === op.docId);
      return item ? JSON.stringify(item) : null;
    }
    case 'sop_documents':
      if (op.subCollection === 'versions' && op.subDocId) {
        const item = (store.sopVersions.get(op.docId) ?? []).find((v) => v.versionId === op.subDocId);
        return item ? JSON.stringify(item) : null;
      }
      if (op.subCollection === 'approvals' && op.subDocId) {
        const item = (store.sopApprovals.get(op.docId) ?? []).find(
          (a) => a.approvalId === op.subDocId
        );
        return item ? JSON.stringify(item) : null;
      }
      return store.sopDocuments.has(op.docId) ? JSON.stringify(store.sopDocuments.get(op.docId)) : null;
    case 'processing_jobs':
      return store.processingJobs.has(op.docId)
        ? JSON.stringify(store.processingJobs.get(op.docId))
        : null;
    case 'knowledge_chunks':
      return store.knowledgeChunks.has(op.docId)
        ? JSON.stringify(store.knowledgeChunks.get(op.docId))
        : null;
    case 'knowledge_publications': {
      const item = store.knowledgePublications.find((p) => p.publicationId === op.docId);
      return item ? JSON.stringify(item) : null;
    }
    case 'ai_conversations':
      if (op.subCollection === 'messages' && op.subDocId) {
        const item = (store.aiMessages.get(op.docId) ?? []).find((m) => m.messageId === op.subDocId);
        return item ? JSON.stringify(item) : null;
      }
      return store.aiConversations.has(op.docId)
        ? JSON.stringify(store.aiConversations.get(op.docId))
        : null;
    case 'ai_citations':
      return store.aiCitations.has(op.docId) ? JSON.stringify(store.aiCitations.get(op.docId)) : null;
    case 'regulatory_analyses':
      if (op.subCollection === 'change_items' && op.subDocId) {
        const item = (store.regulatoryChangeItems.get(op.docId) ?? []).find(
          (i) => i.changeId === op.subDocId
        );
        return item ? JSON.stringify(item) : null;
      }
      return store.regulatoryAnalyses.has(op.docId)
        ? JSON.stringify(store.regulatoryAnalyses.get(op.docId))
        : null;
    case 'knowledge_feedback': {
      const item = store.knowledgeFeedback.find((f) => f.feedbackId === op.docId);
      return item ? JSON.stringify(item) : null;
    }
    case 'audit_logs': {
      const item = store.auditEvents.find((e) => e.eventId === op.docId);
      return item ? JSON.stringify(item) : null;
    }
    case 'server_sessions':
      return store.sessions.has(op.docId) ? JSON.stringify(store.sessions.get(op.docId)) : null;
    case 'users':
      return store.users.has(op.docId) ? JSON.stringify(store.users.get(op.docId)) : null;
    case 'system_bootstrap':
      return store.bootstrapLock ? JSON.stringify(store.bootstrapLock) : null;
    default:
      return null;
  }
}

function revertMapKey<V>(
  map: Map<string, V>,
  preMap: Map<string, string>,
  key: string,
  writtenJson: string | null
): void {
  const currentJson = map.has(key) ? JSON.stringify(map.get(key)) : null;
  // Never overwrite a key that another concurrent request updated after this request wrote it
  if (currentJson !== writtenJson) return;
  if (preMap.has(key)) {
    map.set(key, JSON.parse(preMap.get(key)!) as V);
  } else {
    map.delete(key);
  }
}

function revertNestedArrayItem<V extends Record<string, any>>(
  map: Map<string, V[]>,
  preNested: Map<string, Map<string, string>>,
  parentId: string,
  itemId: string,
  idField: keyof V,
  writtenJson: string | null
): void {
  const list = map.get(parentId);
  const preInner = preNested.get(parentId);
  const preItemJson = preInner?.get(itemId);
  if (!list) {
    if (preItemJson !== undefined) {
      map.set(parentId, [JSON.parse(preItemJson) as V]);
    }
    return;
  }
  const idx = list.findIndex((item) => String(item[idField]) === itemId);
  const currentJson = idx >= 0 ? JSON.stringify(list[idx]) : null;
  if (currentJson !== writtenJson) return;
  if (preItemJson !== undefined) {
    if (idx >= 0) {
      list[idx] = JSON.parse(preItemJson) as V;
    } else {
      list.push(JSON.parse(preItemJson) as V);
    }
  } else if (idx >= 0) {
    list.splice(idx, 1);
    if (list.length === 0 && !preInner) {
      map.delete(parentId);
    }
  }
}

function revertTopArrayItem<V extends Record<string, any>>(
  list: V[],
  preMap: Map<string, string>,
  itemId: string,
  idField: keyof V,
  writtenJson: string | null,
  freeze = false
): void {
  const idx = list.findIndex((item) => String(item[idField]) === itemId);
  const currentJson = idx >= 0 ? JSON.stringify(list[idx]) : null;
  if (currentJson !== writtenJson) return;
  if (preMap.has(itemId)) {
    const parsed = JSON.parse(preMap.get(itemId)!) as V;
    const restored = freeze ? Object.freeze(parsed) : parsed;
    if (idx >= 0) list[idx] = restored;
    else list.push(restored);
  } else if (idx >= 0) {
    list.splice(idx, 1);
  }
}

/**
 * Concurrency-safe scoped rollback: reverts ONLY the exact keys/item IDs staged by the
 * failing request and refuses to overwrite any key concurrently updated by another request.
 */
export function rollbackScopedDelta(
  store: MemoryStore,
  tracker: ScopedDeltaTracker,
  writtenSnapshots: Array<{ op: StagedWriteOp; writtenJson: string | null }>
): void {
  // Reverse order so multi-step ops on the same key revert cleanly
  for (let i = writtenSnapshots.length - 1; i >= 0; i -= 1) {
    const { op, writtenJson } = writtenSnapshots[i];
    switch (op.collection) {
      case 'regulatory_documents':
        if (op.subCollection === 'versions' && op.subDocId) {
          revertNestedArrayItem(
            store.regulatoryVersions,
            tracker.regulatoryVersions,
            op.docId,
            op.subDocId,
            'versionId',
            writtenJson
          );
        } else {
          revertMapKey(store.regulatoryDocuments, tracker.regulatoryDocuments, op.docId, writtenJson);
        }
        break;
      case 'regulatory_relationships':
        revertTopArrayItem(
          store.regulatoryRelationships,
          tracker.regulatoryRelationships,
          op.docId,
          'relationshipId',
          writtenJson
        );
        break;
      case 'sop_documents':
        if (op.subCollection === 'versions' && op.subDocId) {
          revertNestedArrayItem(
            store.sopVersions,
            tracker.sopVersions,
            op.docId,
            op.subDocId,
            'versionId',
            writtenJson
          );
        } else if (op.subCollection === 'approvals' && op.subDocId) {
          revertNestedArrayItem(
            store.sopApprovals,
            tracker.sopApprovals,
            op.docId,
            op.subDocId,
            'approvalId',
            writtenJson
          );
        } else {
          revertMapKey(store.sopDocuments, tracker.sopDocuments, op.docId, writtenJson);
        }
        break;
      case 'processing_jobs':
        revertMapKey(store.processingJobs, tracker.processingJobs, op.docId, writtenJson);
        break;
      case 'knowledge_chunks':
        revertMapKey(store.knowledgeChunks, tracker.knowledgeChunks, op.docId, writtenJson);
        break;
      case 'knowledge_publications':
        revertTopArrayItem(
          store.knowledgePublications,
          tracker.knowledgePublications,
          op.docId,
          'publicationId',
          writtenJson
        );
        break;
      case 'ai_conversations':
        if (op.subCollection === 'messages' && op.subDocId) {
          revertNestedArrayItem(
            store.aiMessages,
            tracker.aiMessages,
            op.docId,
            op.subDocId,
            'messageId',
            writtenJson
          );
        } else {
          revertMapKey(store.aiConversations, tracker.aiConversations, op.docId, writtenJson);
        }
        break;
      case 'ai_citations':
        revertMapKey(store.aiCitations, tracker.aiCitations, op.docId, writtenJson);
        break;
      case 'regulatory_analyses':
        if (op.subCollection === 'change_items' && op.subDocId) {
          revertNestedArrayItem(
            store.regulatoryChangeItems,
            tracker.regulatoryChangeItems,
            op.docId,
            op.subDocId,
            'changeId',
            writtenJson
          );
        } else {
          revertMapKey(store.regulatoryAnalyses, tracker.regulatoryAnalyses, op.docId, writtenJson);
        }
        break;
      case 'knowledge_feedback':
        revertTopArrayItem(
          store.knowledgeFeedback,
          tracker.knowledgeFeedback,
          op.docId,
          'feedbackId',
          writtenJson
        );
        break;
      case 'audit_logs': {
        const idx = store.auditEvents.findIndex((e) => e.eventId === op.docId);
        const existing = idx >= 0 ? store.auditEvents[idx] : undefined;
        revertTopArrayItem(store.auditEvents, tracker.auditEvents, op.docId, 'eventId', writtenJson, true);
        if (existing && !tracker.auditEvents.has(op.docId)) {
          const defaultKey = `${existing.correlationId}:${existing.action}:${existing.resourceType}:${existing.resourceId}:${existing.result}`;
          store.auditIdempotencyKeys.delete(defaultKey);
        }
        break;
      }
      case 'server_sessions':
        revertMapKey(store.sessions, tracker.sessions, op.docId, writtenJson);
        break;
      case 'users': {
        const preUserJson = tracker.users.get(op.docId);
        revertMapKey(store.users, tracker.users, op.docId, writtenJson);
        if (!preUserJson && op.data && typeof op.data.email === 'string') {
          const normEmail = op.data.email.toLowerCase();
          if (store.emailIndex.get(normEmail) === op.docId && !tracker.emailIndex.has(normEmail)) {
            store.emailIndex.delete(normEmail);
          }
        }
        break;
      }
      case 'system_bootstrap': {
        const curJson = store.bootstrapLock ? JSON.stringify(store.bootstrapLock) : null;
        if (curJson === writtenJson) {
          store.bootstrapLock = tracker.bootstrapLock
            ? (JSON.parse(tracker.bootstrapLock) as BootstrapLockRecord)
            : null;
        }
        break;
      }
    }
  }
}

/**
 * Concurrency-safe targeted rollback for auth bootstrap (Path 1 & Path 2).
 * Only reverts the exact uid/email/bootstrapLock/auditEvent/session created by the failed bootstrap attempt.
 */
export function rollbackAuthBootstrapScope(
  store: MemoryStore,
  input: {
    uid: string;
    normalizedEmail: string;
    lockBootstrappedUid: string;
    auditEventId?: string;
    auditIdempotencyKey?: string;
    sessionTokenHash?: string;
    hadUserBefore: boolean;
    hadEmailBefore: boolean;
    hadLockBefore: boolean;
  }
): void {
  if (input.sessionTokenHash) {
    const sess = store.sessions.get(input.sessionTokenHash);
    if (sess && sess.uid === input.uid) {
      store.sessions.delete(input.sessionTokenHash);
    }
  }
  if (input.auditEventId) {
    const idx = store.auditEvents.findIndex((e) => e.eventId === input.auditEventId);
    if (idx >= 0) {
      const ev = store.auditEvents[idx];
      store.auditEvents.splice(idx, 1);
      const key =
        input.auditIdempotencyKey ??
        `${ev.correlationId}:${ev.action}:${ev.resourceType}:${ev.resourceId}:${ev.result}`;
      store.auditIdempotencyKeys.delete(key);
    }
  }
  if (!input.hadLockBefore && store.bootstrapLock?.bootstrappedUid === input.lockBootstrappedUid) {
    store.bootstrapLock = null;
  }
  if (!input.hadUserBefore && store.users.get(input.uid)?.uid === input.uid) {
    store.users.delete(input.uid);
  }
  if (!input.hadEmailBefore && store.emailIndex.get(input.normalizedEmail) === input.uid) {
    store.emailIndex.delete(input.normalizedEmail);
  }
}

export interface PersistenceHooks {
  saveRegulatoryDocument: (doc: RegulatoryDocument) => void;
  saveRegulatoryVersion: (ver: RegulatoryVersion) => void;
  saveRegulatoryRelationship: (rel: RegulatoryRelationship) => void;
  saveSopDocument: (doc: SopDocument) => void;
  saveSopVersion: (ver: SopVersion) => void;
  saveSopApproval: (approval: SopApproval) => void;
  saveProcessingJob: (job: ProcessingJob) => void;
  saveKnowledgeChunk: (chunk: KnowledgeChunk) => void;
  deleteKnowledgeChunk: (chunkId: string) => void;
  saveKnowledgePublication: (pub: KnowledgePublication) => void;
  saveAiConversation: (conv: AiConversation) => void;
  saveAiMessage: (msg: AiMessage) => void;
  saveAiCitation: (cit: VerifiedCitation) => void;
  saveRegulatoryAnalysis: (analysis: RegulatoryAnalysis) => void;
  saveRegulatoryChangeItem: (item: RegulatoryChangeItem) => void;
  saveKnowledgeFeedback: (fb: KnowledgeFeedback) => void;
  saveAuditEvent: (event: AuditEvent) => void;
  saveServerSession: (session: SessionRecord) => void;
  deleteServerSession: (tokenHash: string) => void;
  saveBootstrapLock: (lock: BootstrapLockRecord) => void;
  saveUser: (user: UserRecord) => void;
}

export interface StoreSnapshot {
  users: Map<string, MemoryStore['users'] extends Map<string, infer V> ? V : never>;
  emailIndex: Map<string, string>;
  sessions: Map<string, SessionRecord>;
  auditEvents: AuditEvent[];
  auditIdempotencyKeys: Set<string>;
  bootstrapLock: BootstrapLockRecord | null;
  regulatoryDocuments: Map<string, RegulatoryDocument>;
  regulatoryVersions: Map<string, RegulatoryVersion[]>;
  regulatoryRelationships: RegulatoryRelationship[];
  sopDocuments: Map<string, SopDocument>;
  sopVersions: Map<string, SopVersion[]>;
  sopApprovals: Map<string, SopApproval[]>;
  processingJobs: Map<string, ProcessingJob>;
  knowledgeChunks: Map<string, KnowledgeChunk>;
  knowledgePublications: KnowledgePublication[];
  aiConversations: Map<string, AiConversation>;
  aiMessages: Map<string, AiMessage[]>;
  aiCitations: Map<string, VerifiedCitation>;
  regulatoryAnalyses: Map<string, RegulatoryAnalysis>;
  regulatoryChangeItems: Map<string, RegulatoryChangeItem[]>;
  knowledgeFeedback: KnowledgeFeedback[];
}

function cloneValue<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function cloneMap<V>(source: Map<string, V>): Map<string, V> {
  const out = new Map<string, V>();
  for (const [k, v] of source.entries()) {
    out.set(k, cloneValue(v));
  }
  return out;
}

/**
 * @deprecated Use createScopedDeltaTracker() / rollbackScopedDelta() for concurrency-safe rollback (WA-REV-01).
 * Kept exported for backward compatibility only.
 */
export function captureStoreSnapshot(store: MemoryStore): StoreSnapshot {
  return {
    users: cloneMap(store.users),
    emailIndex: new Map(store.emailIndex),
    sessions: cloneMap(store.sessions),
    auditEvents: store.auditEvents.map((ev) => cloneValue(ev)),
    auditIdempotencyKeys: new Set(store.auditIdempotencyKeys),
    bootstrapLock: store.bootstrapLock ? cloneValue(store.bootstrapLock) : null,
    regulatoryDocuments: cloneMap(store.regulatoryDocuments),
    regulatoryVersions: cloneMap(store.regulatoryVersions),
    regulatoryRelationships: cloneValue(store.regulatoryRelationships),
    sopDocuments: cloneMap(store.sopDocuments),
    sopVersions: cloneMap(store.sopVersions),
    sopApprovals: cloneMap(store.sopApprovals),
    processingJobs: cloneMap(store.processingJobs),
    knowledgeChunks: cloneMap(store.knowledgeChunks),
    knowledgePublications: cloneValue(store.knowledgePublications),
    aiConversations: cloneMap(store.aiConversations),
    aiMessages: cloneMap(store.aiMessages),
    aiCitations: cloneMap(store.aiCitations),
    regulatoryAnalyses: cloneMap(store.regulatoryAnalyses),
    regulatoryChangeItems: cloneMap(store.regulatoryChangeItems),
    knowledgeFeedback: cloneValue(store.knowledgeFeedback),
  };
}

/**
 * @deprecated Use createScopedDeltaTracker() / rollbackScopedDelta() for concurrency-safe rollback (WA-REV-01).
 * Kept exported for backward compatibility only.
 */
export function restoreStoreSnapshot(store: MemoryStore, snapshot: StoreSnapshot): void {
  store.users = cloneMap(snapshot.users);
  store.emailIndex = new Map(snapshot.emailIndex);
  store.sessions = cloneMap(snapshot.sessions);
  store.auditEvents = snapshot.auditEvents.map((ev) => Object.freeze(cloneValue(ev)));
  store.auditIdempotencyKeys = new Set(snapshot.auditIdempotencyKeys);
  store.bootstrapLock = snapshot.bootstrapLock ? cloneValue(snapshot.bootstrapLock) : null;
  store.regulatoryDocuments = cloneMap(snapshot.regulatoryDocuments);
  store.regulatoryVersions = cloneMap(snapshot.regulatoryVersions);
  store.regulatoryRelationships = cloneValue(snapshot.regulatoryRelationships);
  store.sopDocuments = cloneMap(snapshot.sopDocuments);
  store.sopVersions = cloneMap(snapshot.sopVersions);
  store.sopApprovals = cloneMap(snapshot.sopApprovals);
  store.processingJobs = cloneMap(snapshot.processingJobs);
  store.knowledgeChunks = cloneMap(snapshot.knowledgeChunks);
  store.knowledgePublications = cloneValue(snapshot.knowledgePublications);
  store.aiConversations = cloneMap(snapshot.aiConversations);
  store.aiMessages = cloneMap(snapshot.aiMessages);
  store.aiCitations = cloneMap(snapshot.aiCitations);
  store.regulatoryAnalyses = cloneMap(snapshot.regulatoryAnalyses);
  store.regulatoryChangeItems = cloneMap(snapshot.regulatoryChangeItems);
  store.knowledgeFeedback = cloneValue(snapshot.knowledgeFeedback);
}

export interface WriteFailureRecord {
  op: string;
  message: string;
  at: string;
}

export interface PersistenceRuntimeStatus {
  mode: 'firebase' | 'in-memory-local-adapter';
  firestoreConnected: boolean;
  strictPersistenceRequired?: boolean;
  serviceAvailable?: boolean;
  projectId: string | null;
  databaseId: string | null;
  reason: FirestoreAccessProbe['reason'];
  message: string;
  lastHydratedAt: string | null;
  lastErrorAt: string | null;
  writeFailureCount: number;
  hydratedCounts: Record<string, number>;
}

function stripUndefined<T>(value: T): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

function asIso(raw: unknown): string {
  if (
    raw &&
    typeof raw === 'object' &&
    'toDate' in raw &&
    typeof (raw as { toDate: () => Date }).toDate === 'function'
  ) {
    return (raw as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof raw === 'string') return raw;
  return new Date().toISOString();
}

export function mapFirestoreUserDoc(data: Record<string, unknown>): UserRecord | null {
  if (typeof data.uid !== 'string' || typeof data.email !== 'string') return null;
  return {
    uid: data.uid,
    displayName: String(data.displayName ?? data.email),
    email: data.email.toLowerCase(),
    department: String(data.department ?? 'ARFF Division'),
    position: String(data.position ?? 'Personnel'),
    role: data.role as UserRecord['role'],
    airportScope: Array.isArray(data.airportScope) ? data.airportScope.map(String) : ['CGK'],
    accountStatus: (data.accountStatus as UserRecord['accountStatus']) ?? 'pending',
    emailVerified: Boolean(data.emailVerified),
    allowlisted: Boolean(data.allowlisted),
    createdAt: asIso(data.createdAt),
    updatedAt: asIso(data.updatedAt),
    createdBy: String(data.createdBy ?? 'firebase'),
    updatedBy: String(data.updatedBy ?? 'firebase'),
    lastLoginAt: data.lastLoginAt ? asIso(data.lastLoginAt) : null,
  };
}

export class PersistenceWriteError extends Error {
  public readonly failures: WriteFailureRecord[];

  constructor(failures: WriteFailureRecord[]) {
    super(
      `Gagal menyimpan ${failures.length} perubahan ke Cloud Firestore (${failures[0]?.op ?? 'unknown'}).`
    );
    this.name = 'PersistenceWriteError';
    this.failures = failures;
  }
}

export class Stage2FirestoreSync {
  private db: FirestoreLikeDb | null = null;
  private active = false;
  private pendingWrites = new Set<Promise<void>>();
  private writeFailures: WriteFailureRecord[] = [];
  private readonly batchContext = new AsyncLocalStorage<BatchScopeContext>();
  private warnedInMemoryOverride = false;
  private status: PersistenceRuntimeStatus = {
    mode: 'in-memory-local-adapter',
    firestoreConnected: false,
    projectId: null,
    databaseId: null,
    reason: 'config_missing',
    message: 'Adaptor lokal dalam memori aktif.',
    lastHydratedAt: null,
    lastErrorAt: null,
    writeFailureCount: 0,
    hydratedCounts: {},
  };

  /**
   * WA-REV-02: In production, strict persistence is ALWAYS enforced.
   * ALLOW_IN_MEMORY_ADAPTER=true is strictly ignored and logged as an error.
   */
  public isStrictPersistenceMode(): boolean {
    if (process.env.NODE_ENV === 'production') {
      if (process.env.ALLOW_IN_MEMORY_ADAPTER === 'true' && !this.warnedInMemoryOverride) {
        this.warnedInMemoryOverride = true;
        console.error(
          'PERINGATAN [WA-REV-02]: ALLOW_IN_MEMORY_ADAPTER=true diabaikan pada NODE_ENV=production. Kebijakan Gate 0 melarang fallback ke memori lokal di produksi.'
        );
      }
      return true;
    }
    return false;
  }

  public getStatus(): PersistenceRuntimeStatus {
    const strictPersistenceRequired = this.isStrictPersistenceMode();
    const serviceAvailable = !strictPersistenceRequired || this.isActive();
    return {
      ...this.status,
      strictPersistenceRequired,
      serviceAvailable,
      hydratedCounts: { ...this.status.hydratedCounts },
    };
  }

  public isActive(): boolean {
    return this.active && this.db !== null;
  }

  /**
   * Attempts to read an authoritative user profile from Firestore via Admin SDK.
   * Returns null if Admin Firestore IAM is not yet granted or document does not exist.
   */
  public async fetchUserProfile(uid: string): Promise<UserRecord | null> {
    if (!this.active || !this.db) return null;
    try {
      const snap = await this.db.collection('users').doc(uid).get();
      if (!snap.exists) return null;
      return mapFirestoreUserDoc(snap.data() ?? {});
    } catch (err) {
      this.handleWriteOrReadError('users.get', err);
      return null;
    }
  }

  public async connectAndHydrate(store: MemoryStore): Promise<PersistenceRuntimeStatus> {
    const probe = await probeAdminFirestoreAccess();
    this.status = {
      ...this.status,
      firestoreConnected: probe.connected,
      projectId: probe.projectId,
      databaseId: probe.databaseId,
      reason: probe.reason,
      message: probe.message,
    };

    if (!probe.connected) {
      this.active = false;
      this.db = null;
      store.config.persistenceMode = 'in-memory-local-adapter';
      store.persistence = undefined;
      return this.getStatus();
    }

    const db = getAdminFirestore();
    if (!db) {
      this.active = false;
      return this.getStatus();
    }

    return this.attachAndHydrate(store, db as unknown as FirestoreLikeDb, {
      projectId: probe.projectId,
      databaseId: probe.databaseId,
    });
  }

  /**
   * Attaches any Firestore-compatible database adapter (real Admin Firestore or
   * isolated test adapter) and hydrates Stage 2 collections, audit trail, and
   * active unexpired backend sessions into the store.
   */
  public async attachAndHydrate(
    store: MemoryStore,
    db: FirestoreLikeDb,
    meta: { projectId?: string | null; databaseId?: string | null } = {}
  ): Promise<PersistenceRuntimeStatus> {
    this.db = db;
    this.active = true;
    this.writeFailures = [];
    this.pendingWrites.clear();
    const counts: Record<string, number> = {};

    try {
      // 1. Regulatory documents + version subcollections
      const regSnap = await db.collection('regulatory_documents').get();
      counts.regulatoryDocuments = regSnap.size;
      for (const docSnap of regSnap.docs) {
        const reg = docSnap.data() as RegulatoryDocument | undefined;
        if (!reg?.documentId) continue;
        store.regulatoryDocuments.set(reg.documentId, reg);
        const verSnap = await docSnap.ref.collection('versions').get();
        if (verSnap.size > 0) {
          const versions = verSnap.docs
            .map((v) => v.data() as RegulatoryVersion | undefined)
            .filter((v): v is RegulatoryVersion => Boolean(v?.versionId))
            .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
          store.regulatoryVersions.set(reg.documentId, versions);
        }
      }

      // 2. Regulatory relationships
      const relSnap = await db.collection('regulatory_relationships').get();
      counts.regulatoryRelationships = relSnap.size;
      if (relSnap.size > 0) {
        store.regulatoryRelationships = relSnap.docs
          .map((d) => d.data() as RegulatoryRelationship | undefined)
          .filter((r): r is RegulatoryRelationship => Boolean(r?.relationshipId));
      }

      // 3. SOP documents + versions + approvals
      const sopSnap = await db.collection('sop_documents').get();
      counts.sopDocuments = sopSnap.size;
      for (const docSnap of sopSnap.docs) {
        const sop = docSnap.data() as SopDocument | undefined;
        if (!sop?.sopId) continue;
        store.sopDocuments.set(sop.sopId, sop);
        const [verSnap, appSnap] = await Promise.all([
          docSnap.ref.collection('versions').get(),
          docSnap.ref.collection('approvals').get(),
        ]);
        if (verSnap.size > 0) {
          store.sopVersions.set(
            sop.sopId,
            verSnap.docs
              .map((v) => v.data() as SopVersion | undefined)
              .filter((v): v is SopVersion => Boolean(v?.versionId))
              .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
          );
        }
        if (appSnap.size > 0) {
          store.sopApprovals.set(
            sop.sopId,
            appSnap.docs
              .map((a) => a.data() as SopApproval | undefined)
              .filter((a): a is SopApproval => Boolean(a?.approvalId))
              .sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1))
          );
        }
      }

      // 4. Flat Stage 2 collections + active backend sessions
      const [
        jobsSnap,
        chunksSnap,
        pubsSnap,
        convsSnap,
        citsSnap,
        analysesSnap,
        fbSnap,
        sessionsSnap,
      ] = await Promise.all([
        db.collection('processing_jobs').get(),
        db.collection('knowledge_chunks').get(),
        db.collection('knowledge_publications').get(),
        db.collection('ai_conversations').get(),
        db.collection('ai_citations').get(),
        db.collection('regulatory_analyses').get(),
        db.collection('knowledge_feedback').get(),
        db.collection('server_sessions').get(),
      ]);

      counts.processingJobs = jobsSnap.size;
      for (const d of jobsSnap.docs) {
        const job = d.data() as ProcessingJob | undefined;
        if (job?.jobId) store.processingJobs.set(job.jobId, job);
      }

      counts.knowledgeChunks = chunksSnap.size;
      for (const d of chunksSnap.docs) {
        const chunk = d.data() as KnowledgeChunk | undefined;
        if (chunk?.chunkId) store.knowledgeChunks.set(chunk.chunkId, chunk);
      }

      counts.knowledgePublications = pubsSnap.size;
      if (pubsSnap.size > 0) {
        store.knowledgePublications = pubsSnap.docs
          .map((d) => d.data() as KnowledgePublication | undefined)
          .filter((p): p is KnowledgePublication => Boolean(p?.publicationId));
      }

      counts.aiConversations = convsSnap.size;
      for (const docSnap of convsSnap.docs) {
        const conv = docSnap.data() as AiConversation | undefined;
        if (!conv?.conversationId) continue;
        store.aiConversations.set(conv.conversationId, conv);
        const msgSnap = await docSnap.ref.collection('messages').get();
        if (msgSnap.size > 0) {
          store.aiMessages.set(
            conv.conversationId,
            msgSnap.docs
              .map((m) => m.data() as AiMessage | undefined)
              .filter((m): m is AiMessage => Boolean(m?.messageId))
              .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
          );
        }
      }

      counts.aiCitations = citsSnap.size;
      for (const d of citsSnap.docs) {
        const cit = d.data() as VerifiedCitation | undefined;
        if (cit?.citationId) store.aiCitations.set(cit.citationId, cit);
      }

      counts.regulatoryAnalyses = analysesSnap.size;
      for (const docSnap of analysesSnap.docs) {
        const analysis = docSnap.data() as RegulatoryAnalysis | undefined;
        if (!analysis?.analysisId) continue;
        store.regulatoryAnalyses.set(analysis.analysisId, analysis);
        const itemsSnap = await docSnap.ref.collection('change_items').get();
        if (itemsSnap.size > 0) {
          store.regulatoryChangeItems.set(
            analysis.analysisId,
            itemsSnap.docs
              .map((i) => i.data() as RegulatoryChangeItem | undefined)
              .filter((i): i is RegulatoryChangeItem => Boolean(i?.changeId))
          );
        }
      }

      counts.knowledgeFeedback = fbSnap.size;
      if (fbSnap.size > 0) {
        store.knowledgeFeedback = fbSnap.docs
          .map((d) => d.data() as KnowledgeFeedback | undefined)
          .filter((f): f is KnowledgeFeedback => Boolean(f?.feedbackId));
      }

      const nowMs = Date.now();
      let activeSessionCount = 0;
      for (const d of sessionsSnap.docs) {
        const session = d.data() as SessionRecord | undefined;
        if (!session?.tokenHash || session.revoked || session.expiresAt <= nowMs) {
          continue;
        }
        store.sessions.set(session.tokenHash, session);
        activeSessionCount += 1;
      }
      counts.serverSessions = activeSessionCount;

      // 5. Hydrate bootstrap lock sentinel (system_bootstrap/CGK)
      const lockSnap = await db.collection('system_bootstrap').doc('CGK').get();
      if (lockSnap.exists) {
        const lockData = lockSnap.data() as Partial<BootstrapLockRecord> | undefined;
        if (lockData && lockData.locked === true) {
          store.bootstrapLock = {
            locked: true,
            airportCode: String(lockData.airportCode ?? 'CGK'),
            bootstrappedUid: String(lockData.bootstrappedUid ?? ''),
            bootstrappedAt: asIso(lockData.bootstrappedAt),
            lockReason: String(lockData.lockReason ?? 'initial_bootstrap'),
          };
          counts.bootstrapLock = 1;
        }
      }

      // Attach write-through hooks & mark persistence mode as firebase
      store.persistence = this.createHooks();
      store.config.persistenceMode = 'firebase';

      this.status = {
        ...this.status,
        mode: 'firebase',
        firestoreConnected: true,
        projectId: meta.projectId ?? this.status.projectId,
        databaseId: meta.databaseId ?? this.status.databaseId,
        reason: 'ok',
        message: 'Persistensi Cloud Firestore server-side aktif untuk Tahap 2.',
        lastHydratedAt: new Date().toISOString(),
        hydratedCounts: counts,
      };
    } catch (err) {
      this.handleWriteOrReadError('hydrate', err);
      this.active = false;
      store.persistence = undefined;
      store.config.persistenceMode = 'in-memory-local-adapter';
    }

    return this.getStatus();
  }

  /**
   * Awaits all in-flight writes and throws PersistenceWriteError if any failed
   * since the previous flush, preventing silent fake success.
   */
  /**
   * Executes a request handler inside an isolated per-request WriteBatch context so
   * multi-document mutations (e.g. doc + version + audit log) commit atomically on flush.
   */
  /**
   * Executes a request handler inside an isolated per-request WriteBatch context so
   * multi-document mutations commit atomically on flush.
   */
  public runInWriteBatch<T>(fn: () => T): T {
    if (!this.active || !this.db || typeof this.db.batch !== 'function') {
      return fn();
    }
    return this.batchContext.run(
      { ops: [], writtenSnapshots: [], rolledBack: false },
      fn
    );
  }

  /**
   * Executes a request handler inside an isolated per-request WriteBatch context WITH
   * concurrency-safe scoped delta tracking (WA-REV-01): only keys/item IDs staged by
   * this request are reverted if commit fails.
   */
  public runInWriteBatchWithRollback<T>(store: MemoryStore, fn: () => T): T {
    if (!this.active || !this.db || typeof this.db.batch !== 'function') {
      return fn();
    }
    const ctx: BatchScopeContext = {
      ops: [],
      store,
      tracker: createScopedDeltaTracker(store),
      writtenSnapshots: [],
      rolledBack: false,
    };
    return this.batchContext.run(ctx, fn);
  }

  /**
   * Reverts only the exact entities touched by the current AsyncLocalStorage batch scope.
   * Safe to invoke multiple times (idempotent per request).
   */
  public rollbackCurrentScope(store?: MemoryStore): void {
    const ctx = this.batchContext.getStore();
    if (!ctx || ctx.rolledBack) return;
    const targetStore = store ?? ctx.store;
    if (!targetStore || !ctx.tracker) return;
    ctx.rolledBack = true;

    // If flushPendingWrites did not capture snapshots yet (e.g. error thrown before flush), capture now
    if (ctx.writtenSnapshots.length === 0 && ctx.ops.length > 0) {
      for (const op of ctx.ops) {
        ctx.writtenSnapshots.push({ op, writtenJson: readEntityJson(targetStore, op) });
      }
      ctx.ops.length = 0;
    }
    rollbackScopedDelta(targetStore, ctx.tracker, ctx.writtenSnapshots);
  }

  /**
   * Commits any per-request staged WriteBatch atomically and awaits non-batch in-flight writes.
   * On failure, isolates error reporting to this request and executes scoped delta rollback
   * without touching concurrent requests' committed data (WA-REV-01).
   */
  public async flushPendingWrites(): Promise<void> {
    const ctx = this.batchContext.getStore();
    if (ctx && ctx.ops.length > 0 && this.active && this.db && typeof this.db.batch === 'function') {
      const ops = ctx.ops.splice(0, ctx.ops.length);
      // Capture exact post-mutation snapshots synchronously BEFORE awaiting Firestore commit
      const snapshots = ops.map((op) => ({
        op,
        writtenJson: ctx.store ? readEntityJson(ctx.store, op) : null,
      }));
      ctx.writtenSnapshots.push(...snapshots);

      try {
        const batch = this.db.batch();
        for (const item of ops) {
          if (item.type === 'set' && item.data) {
            batch.set(item.ref, item.data);
          } else {
            batch.delete(item.ref);
          }
        }
        await batch.commit();
      } catch (err) {
        const now = new Date().toISOString();
        const opSummary = ops.map((o) => o.op).join(',');
        const message = err instanceof Error ? err.message : 'Kesalahan tulis/baca Firestore.';
        this.status.lastErrorAt = now;
        this.status.writeFailureCount += 1;
        if (isPermissionDeniedError(err)) {
          this.status.firestoreConnected = false;
          this.status.mode = 'in-memory-local-adapter';
          this.status.reason = 'iam_permission_denied';
          this.status.message =
            'Izin IAM Firestore belum aktif atau dicabut. Periksa peran roles/datastore.user.';
          this.active = false;
        }
        console.error(`[Stage2FirestoreSync] ${opSummary} failed`);
        // Immediately revert ONLY this request's touched keys/item IDs (zero cross-request impact!)
        if (ctx.store && ctx.tracker && !ctx.rolledBack) {
          ctx.rolledBack = true;
          rollbackScopedDelta(ctx.store, ctx.tracker, ctx.writtenSnapshots);
        }
        // Throw local request-scoped failure directly so concurrent requests NEVER steal this error
        throw new PersistenceWriteError([{ op: opSummary, message, at: now }]);
      }
      return;
    }

    while (this.pendingWrites.size > 0) {
      const batch = Array.from(this.pendingWrites);
      await Promise.all(batch);
    }
    if (this.writeFailures.length > 0) {
      const failures = [...this.writeFailures];
      this.writeFailures = [];
      throw new PersistenceWriteError(failures);
    }
  }

  public getRecentWriteFailures(): WriteFailureRecord[] {
    return [...this.writeFailures];
  }

  /**
   * Atomically claims system_bootstrap/CGK, persists the initial administrator profile,
   * and writes the mandatory bootstrap audit event inside a Firestore transaction when supported.
   */
  public async claimBootstrapLockAtomic(input: {
    lock: BootstrapLockRecord;
    user: UserRecord;
    auditEvent: AuditEvent;
  }): Promise<'committed' | 'already_locked' | 'skipped'> {
    if (!this.active || !this.db) {
      return 'skipped';
    }
    const lockRef = this.db.collection('system_bootstrap').doc(input.lock.airportCode);
    const userRef = this.db.collection('users').doc(input.user.uid);
    const auditRef = this.db.collection('audit_logs').doc(input.auditEvent.eventId);

    if (typeof this.db.runTransaction === 'function') {
      try {
        const outcome = await this.db.runTransaction(async (tx) => {
          const existing = await tx.get(lockRef);
          if (existing.exists && existing.data()?.locked === true) {
            return 'already_locked' as const;
          }
          tx.set(lockRef, stripUndefined(input.lock));
          tx.set(userRef, stripUndefined(input.user));
          tx.set(auditRef, {
            ...stripUndefined(input.auditEvent),
            timestamp: new Date(input.auditEvent.timestamp),
          });
          return 'committed' as const;
        });
        return outcome;
      } catch (err) {
        this.handleWriteOrReadError('system_bootstrap.transaction', err);
        const failures = [...this.writeFailures];
        this.writeFailures = [];
        throw new PersistenceWriteError(failures);
      }
    }

    // WA-REV-07: Never allow non-transactional get->set bootstrap fallback in production
    if (process.env.NODE_ENV === 'production') {
      throw new PersistenceWriteError([
        {
          op: 'system_bootstrap.transaction_required',
          message:
            'BOOTSTRAP_TRANSACTION_REQUIRED: Transaksi atomik Firestore (runTransaction) wajib tersedia pada mode produksi untuk mengunci system_bootstrap/CGK.',
          at: new Date().toISOString(),
        },
      ]);
    }

    // Non-production fallback for minimal FirestoreLikeDb test doubles without runTransaction
    const existing = await lockRef.get();
    if (existing.exists && existing.data()?.locked === true) {
      return 'already_locked';
    }
    this.trackWrite('system_bootstrap.set', () => lockRef.set(stripUndefined(input.lock)));
    this.trackWrite('users.set', () => userRef.set(stripUndefined(input.user)));
    this.trackWrite('audit_logs.create', () =>
      auditRef.set({
        ...stripUndefined(input.auditEvent),
        timestamp: new Date(input.auditEvent.timestamp),
      })
    );
    await this.flushPendingWrites();
    return 'committed';
  }

  private handleWriteOrReadError(op: string, err: unknown): void {
    const now = new Date().toISOString();
    this.status.lastErrorAt = now;
    this.status.writeFailureCount += 1;
    const message = err instanceof Error ? err.message : 'Kesalahan tulis/baca Firestore.';
    this.writeFailures.push({ op, message, at: now });
    if (isPermissionDeniedError(err)) {
      this.status.firestoreConnected = false;
      this.status.mode = 'in-memory-local-adapter';
      this.status.reason = 'iam_permission_denied';
      this.status.message =
        'Izin IAM Firestore belum aktif atau dicabut. Periksa peran roles/datastore.user.';
      this.active = false;
    }
    console.error(`[Stage2FirestoreSync] ${op} failed`);
  }

  private trackWrite(op: string, task: () => Promise<unknown>): void {
    if (!this.active || !this.db) return;
    let promise: Promise<void>;
    promise = task()
      .then(() => undefined)
      .catch((err) => this.handleWriteOrReadError(op, err))
      .finally(() => {
        this.pendingWrites.delete(promise);
      });
    this.pendingWrites.add(promise);
  }

  private stageSet(
    op: string,
    target: { collection: string; docId: string; subCollection?: string; subDocId?: string },
    ref: FirestoreLikeDocRef,
    data: Record<string, unknown>
  ): void {
    if (!this.active || !this.db) return;
    const staged = this.batchContext.getStore();
    if (staged && typeof this.db.batch === 'function') {
      staged.ops.push({ op, ...target, type: 'set', ref, data });
      return;
    }
    this.trackWrite(op, () => ref.set(data));
  }

  private stageDelete(
    op: string,
    target: { collection: string; docId: string; subCollection?: string; subDocId?: string },
    ref: FirestoreLikeDocRef
  ): void {
    if (!this.active || !this.db) return;
    const staged = this.batchContext.getStore();
    if (staged && typeof this.db.batch === 'function') {
      staged.ops.push({ op, ...target, type: 'delete', ref });
      return;
    }
    this.trackWrite(op, () => ref.delete());
  }

  public createHooks(): PersistenceHooks {
    return {
      saveRegulatoryDocument: (doc) =>
        this.stageSet(
          'regulatory_documents.set',
          { collection: 'regulatory_documents', docId: doc.documentId },
          this.db!.collection('regulatory_documents').doc(doc.documentId),
          stripUndefined(doc)
        ),
      saveRegulatoryVersion: (ver) =>
        this.stageSet(
          'regulatory_versions.set',
          {
            collection: 'regulatory_documents',
            docId: ver.documentId,
            subCollection: 'versions',
            subDocId: ver.versionId,
          },
          this.db!
            .collection('regulatory_documents')
            .doc(ver.documentId)
            .collection('versions')
            .doc(ver.versionId),
          stripUndefined(ver)
        ),
      saveRegulatoryRelationship: (rel) =>
        this.stageSet(
          'regulatory_relationships.set',
          { collection: 'regulatory_relationships', docId: rel.relationshipId },
          this.db!.collection('regulatory_relationships').doc(rel.relationshipId),
          stripUndefined(rel)
        ),
      saveSopDocument: (doc) =>
        this.stageSet(
          'sop_documents.set',
          { collection: 'sop_documents', docId: doc.sopId },
          this.db!.collection('sop_documents').doc(doc.sopId),
          stripUndefined(doc)
        ),
      saveSopVersion: (ver) =>
        this.stageSet(
          'sop_versions.set',
          {
            collection: 'sop_documents',
            docId: ver.sopId,
            subCollection: 'versions',
            subDocId: ver.versionId,
          },
          this.db!.collection('sop_documents').doc(ver.sopId).collection('versions').doc(ver.versionId),
          stripUndefined(ver)
        ),
      saveSopApproval: (approval) =>
        this.stageSet(
          'sop_approvals.set',
          {
            collection: 'sop_documents',
            docId: approval.sopId,
            subCollection: 'approvals',
            subDocId: approval.approvalId,
          },
          this.db!
            .collection('sop_documents')
            .doc(approval.sopId)
            .collection('approvals')
            .doc(approval.approvalId),
          stripUndefined(approval)
        ),
      saveProcessingJob: (job) =>
        this.stageSet(
          'processing_jobs.set',
          { collection: 'processing_jobs', docId: job.jobId },
          this.db!.collection('processing_jobs').doc(job.jobId),
          stripUndefined(job)
        ),
      saveKnowledgeChunk: (chunk) =>
        this.stageSet(
          'knowledge_chunks.set',
          { collection: 'knowledge_chunks', docId: chunk.chunkId },
          this.db!.collection('knowledge_chunks').doc(chunk.chunkId),
          stripUndefined(chunk)
        ),
      deleteKnowledgeChunk: (chunkId) =>
        this.stageDelete(
          'knowledge_chunks.delete',
          { collection: 'knowledge_chunks', docId: chunkId },
          this.db!.collection('knowledge_chunks').doc(chunkId)
        ),
      saveKnowledgePublication: (pub) =>
        this.stageSet(
          'knowledge_publications.set',
          { collection: 'knowledge_publications', docId: pub.publicationId },
          this.db!.collection('knowledge_publications').doc(pub.publicationId),
          stripUndefined(pub)
        ),
      saveAiConversation: (conv) =>
        this.stageSet(
          'ai_conversations.set',
          { collection: 'ai_conversations', docId: conv.conversationId },
          this.db!.collection('ai_conversations').doc(conv.conversationId),
          stripUndefined(conv)
        ),
      saveAiMessage: (msg) =>
        this.stageSet(
          'ai_messages.set',
          {
            collection: 'ai_conversations',
            docId: msg.conversationId,
            subCollection: 'messages',
            subDocId: msg.messageId,
          },
          this.db!
            .collection('ai_conversations')
            .doc(msg.conversationId)
            .collection('messages')
            .doc(msg.messageId),
          stripUndefined(msg)
        ),
      saveAiCitation: (cit) =>
        this.stageSet(
          'ai_citations.set',
          { collection: 'ai_citations', docId: cit.citationId },
          this.db!.collection('ai_citations').doc(cit.citationId),
          stripUndefined(cit)
        ),
      saveRegulatoryAnalysis: (analysis) =>
        this.stageSet(
          'regulatory_analyses.set',
          { collection: 'regulatory_analyses', docId: analysis.analysisId },
          this.db!.collection('regulatory_analyses').doc(analysis.analysisId),
          stripUndefined(analysis)
        ),
      saveRegulatoryChangeItem: (item) =>
        this.stageSet(
          'regulatory_change_items.set',
          {
            collection: 'regulatory_analyses',
            docId: item.analysisId,
            subCollection: 'change_items',
            subDocId: item.changeId,
          },
          this.db!
            .collection('regulatory_analyses')
            .doc(item.analysisId)
            .collection('change_items')
            .doc(item.changeId),
          stripUndefined(item)
        ),
      saveKnowledgeFeedback: (fb) =>
        this.stageSet(
          'knowledge_feedback.set',
          { collection: 'knowledge_feedback', docId: fb.feedbackId },
          this.db!.collection('knowledge_feedback').doc(fb.feedbackId),
          stripUndefined(fb)
        ),
      saveAuditEvent: (event) =>
        this.stageSet(
          'audit_logs.create',
          { collection: 'audit_logs', docId: event.eventId },
          this.db!.collection('audit_logs').doc(event.eventId),
          {
            ...stripUndefined(event),
            timestamp: new Date(event.timestamp),
          }
        ),
      saveServerSession: (session) =>
        this.stageSet(
          'server_sessions.set',
          { collection: 'server_sessions', docId: session.tokenHash },
          this.db!.collection('server_sessions').doc(session.tokenHash),
          stripUndefined(session)
        ),
      deleteServerSession: (tokenHash) =>
        this.stageDelete(
          'server_sessions.delete',
          { collection: 'server_sessions', docId: tokenHash },
          this.db!.collection('server_sessions').doc(tokenHash)
        ),
      saveBootstrapLock: (lock) =>
        this.stageSet(
          'system_bootstrap.set',
          { collection: 'system_bootstrap', docId: lock.airportCode },
          this.db!.collection('system_bootstrap').doc(lock.airportCode),
          stripUndefined(lock)
        ),
      saveUser: (user) =>
        this.stageSet(
          'users.set',
          { collection: 'users', docId: user.uid },
          this.db!.collection('users').doc(user.uid),
          stripUndefined(user)
        ),
    };
  }
}

export type _EnsureRealFirestoreCompatible = Firestore extends object ? true : false;
