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
import type {
  AepScenario,
  AttendanceRecord,
  AuditEvent,
  DocumentRecord,
  DocumentVersion,
  ExerciseRecord,
  PersistenceState,
  SystemConfig,
  UserRecord,
} from '../../shared/types.ts';
import {
  getAdminFirestore,
  isFirestoreEmulatorConfigured,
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

export interface FirestoreLikeQuery {
  get: () => Promise<FirestoreLikeQuerySnap>;
  orderBy?: (fieldPath: string, directionStr?: 'asc' | 'desc') => FirestoreLikeQuery;
  limit?: (limit: number) => FirestoreLikeQuery;
}

export interface FirestoreLikeCollectionRef extends FirestoreLikeQuery {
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
  systemConfig: string;
  documents: Map<string, string>;
  documentVersions: Map<string, Map<string, string>>;
  aepScenarios: Map<string, string>;
  exercises: Map<string, string>;
  exerciseAttendance: Map<string, Map<string, string>>;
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
    systemConfig: JSON.stringify(store.config),
    documents: serializeMap(store.documents),
    documentVersions: serializeNestedMap(store.documentVersions, 'versionId'),
    aepScenarios: serializeMap(store.aepScenarios),
    exercises: serializeMap(store.exercises),
    exerciseAttendance: serializeNestedMap(store.exerciseAttendance, 'attendanceId'),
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
    case 'system_config':
      return JSON.stringify(store.config);
    case 'documents':
      if (op.subCollection === 'versions' && op.subDocId) {
        const item = (store.documentVersions.get(op.docId) ?? []).find(
          (v) => v.versionId === op.subDocId
        );
        return item ? JSON.stringify(item) : null;
      }
      return store.documents.has(op.docId) ? JSON.stringify(store.documents.get(op.docId)) : null;
    case 'aep_scenarios':
      return store.aepScenarios.has(op.docId)
        ? JSON.stringify(store.aepScenarios.get(op.docId))
        : null;
    case 'exercises':
      if (op.subCollection === 'attendance' && op.subDocId) {
        const item = (store.exerciseAttendance.get(op.docId) ?? []).find(
          (a) => a.attendanceId === op.subDocId
        );
        return item ? JSON.stringify(item) : null;
      }
      return store.exercises.has(op.docId) ? JSON.stringify(store.exercises.get(op.docId)) : null;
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
      case 'system_config': {
        const curJson = JSON.stringify(store.config);
        if (curJson === writtenJson) {
          store.config = JSON.parse(tracker.systemConfig) as SystemConfig;
        }
        break;
      }
      case 'documents':
        if (op.subCollection === 'versions' && op.subDocId) {
          revertNestedArrayItem(
            store.documentVersions,
            tracker.documentVersions,
            op.docId,
            op.subDocId,
            'versionId',
            writtenJson
          );
        } else {
          revertMapKey(store.documents, tracker.documents, op.docId, writtenJson);
        }
        break;
      case 'aep_scenarios':
        revertMapKey(store.aepScenarios, tracker.aepScenarios, op.docId, writtenJson);
        break;
      case 'exercises':
        if (op.subCollection === 'attendance' && op.subDocId) {
          revertNestedArrayItem(
            store.exerciseAttendance,
            tracker.exerciseAttendance,
            op.docId,
            op.subDocId,
            'attendanceId',
            writtenJson
          );
        } else {
          revertMapKey(store.exercises, tracker.exercises, op.docId, writtenJson);
        }
        break;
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
  saveSystemConfig: (config: SystemConfig) => void;
  saveDocument: (doc: DocumentRecord) => void;
  saveDocumentVersion: (ver: DocumentVersion) => void;
  saveAepScenario: (scenario: AepScenario) => void;
  saveExercise: (exercise: ExerciseRecord) => void;
  saveExerciseAttendance: (attendance: AttendanceRecord) => void;
}

export interface StoreSnapshot {
  users: Map<string, MemoryStore['users'] extends Map<string, infer V> ? V : never>;
  emailIndex: Map<string, string>;
  sessions: Map<string, SessionRecord>;
  auditEvents: AuditEvent[];
  auditIdempotencyKeys: Set<string>;
  bootstrapLock: BootstrapLockRecord | null;
  systemConfig: SystemConfig;
  documents: Map<string, DocumentRecord>;
  documentVersions: Map<string, DocumentVersion[]>;
  aepScenarios: Map<string, AepScenario>;
  exercises: Map<string, ExerciseRecord>;
  exerciseAttendance: Map<string, AttendanceRecord[]>;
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
    systemConfig: cloneValue(store.config),
    documents: cloneMap(store.documents),
    documentVersions: cloneMap(store.documentVersions),
    aepScenarios: cloneMap(store.aepScenarios),
    exercises: cloneMap(store.exercises),
    exerciseAttendance: cloneMap(store.exerciseAttendance),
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
  store.config = cloneValue(snapshot.systemConfig);
  store.documents = cloneMap(snapshot.documents);
  store.documentVersions = cloneMap(snapshot.documentVersions);
  store.aepScenarios = cloneMap(snapshot.aepScenarios);
  store.exercises = cloneMap(snapshot.exercises);
  store.exerciseAttendance = cloneMap(snapshot.exerciseAttendance);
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

export interface HydrationLimits {
  maxUsers: number;
  maxAuditLogs: number;
  maxDocuments: number;
  maxVersionsPerDocument: number;
  maxScenarios: number;
  maxExercises: number;
  maxAttendancePerExercise: number;
  maxStage2Docs: number;
  maxSessions: number;
}

export const DEFAULT_HYDRATION_LIMITS: HydrationLimits = {
  maxUsers: 500,
  maxAuditLogs: 200,
  maxDocuments: 200,
  maxVersionsPerDocument: 20,
  maxScenarios: 200,
  maxExercises: 200,
  maxAttendancePerExercise: 200,
  maxStage2Docs: 200,
  maxSessions: 500,
};

export interface PersistenceRuntimeStatus {
  mode: 'firebase' | 'in-memory-local-adapter';
  persistenceState: PersistenceState;
  firestoreConnected: boolean;
  strictPersistenceRequired?: boolean;
  serviceAvailable?: boolean;
  projectId: string | null;
  databaseId: string | null;
  reason: FirestoreAccessProbe['reason'];
  message: string;
  hydrationStatus: 'idle' | 'complete' | 'partial' | 'failed';
  partialHydrationErrors: string[];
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
  private usingEmulator = false;
  private pendingWrites = new Set<Promise<void>>();
  private writeFailures: WriteFailureRecord[] = [];
  private readonly batchContext = new AsyncLocalStorage<BatchScopeContext>();
  private warnedInMemoryOverride = false;
  private status: PersistenceRuntimeStatus = {
    mode: 'in-memory-local-adapter',
    persistenceState: 'DEVELOPMENT_MEMORY',
    firestoreConnected: false,
    projectId: null,
    databaseId: null,
    reason: 'config_missing',
    message: 'Adaptor memori lokal pengembangan aktif.',
    hydrationStatus: 'idle',
    partialHydrationErrors: [],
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

  public resolvePersistenceState(): PersistenceState {
    if (this.isActive()) {
      return this.usingEmulator || isFirestoreEmulatorConfigured()
        ? 'LOCAL_EMULATOR'
        : 'PERSISTENT_FIRESTORE';
    }
    if (this.isStrictPersistenceMode() || this.status.hydrationStatus === 'failed') {
      return 'PERSISTENCE_UNAVAILABLE';
    }
    return 'DEVELOPMENT_MEMORY';
  }

  public getStatus(): PersistenceRuntimeStatus {
    const strictPersistenceRequired = this.isStrictPersistenceMode();
    const serviceAvailable = !strictPersistenceRequired || this.isActive();
    const persistenceState = this.resolvePersistenceState();
    return {
      ...this.status,
      persistenceState,
      strictPersistenceRequired,
      serviceAvailable,
      partialHydrationErrors: [...this.status.partialHydrationErrors],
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

  /**
   * Reads up to `max` documents using server-side orderBy/limit when supported
   * by the Firestore adapter (Admin SDK or Emulator), with deterministic client-side
   * bounding for minimal test doubles.
   */
  private async readBoundedDocs(
    colRef: FirestoreLikeCollectionRef,
    options: { max: number; orderByField?: string; direction?: 'asc' | 'desc' }
  ): Promise<FirestoreLikeDocSnap[]> {
    const safeMax = Math.max(1, Math.min(2000, Math.floor(options.max)));
    let queryRef: FirestoreLikeQuery = colRef;
    const usedServerOrder = Boolean(options.orderByField && typeof queryRef.orderBy === 'function');
    if (usedServerOrder && options.orderByField && typeof queryRef.orderBy === 'function') {
      queryRef = queryRef.orderBy(options.orderByField, options.direction ?? 'desc');
    }
    const usedServerLimit = typeof queryRef.limit === 'function';
    if (usedServerLimit && typeof queryRef.limit === 'function') {
      queryRef = queryRef.limit(safeMax);
    }
    const snap = await queryRef.get();
    let docs = [...snap.docs];
    if (!usedServerOrder && options.orderByField) {
      const field = options.orderByField;
      const dir = options.direction ?? 'desc';
      docs.sort((a, b) => {
        const av = asIso((a.data() ?? {})[field]);
        const bv = asIso((b.data() ?? {})[field]);
        if (av === bv) return 0;
        return dir === 'desc' ? (av < bv ? 1 : -1) : av < bv ? -1 : 1;
      });
    }
    if (!usedServerLimit && docs.length > safeMax) {
      docs = docs.slice(0, safeMax);
    }
    return docs;
  }

  /**
   * Lazy reader for document version history (avoids loading unbounded versions on startup).
   */
  public async fetchDocumentVersions(
    documentId: string,
    maxVersions = 50
  ): Promise<DocumentVersion[]> {
    if (!this.active || !this.db) return [];
    try {
      const verCol = this.db.collection('documents').doc(documentId).collection('versions');
      const docs = await this.readBoundedDocs(verCol, {
        max: maxVersions,
        orderByField: 'createdAt',
        direction: 'desc',
      });
      return docs
        .map((d) => d.data() as Partial<DocumentVersion> | undefined)
        .filter((v): v is DocumentVersion => Boolean(v?.versionId && v?.documentId))
        .map((v) => ({
          ...v,
          createdAt: asIso(v.createdAt),
        }));
    } catch (err) {
      this.handleWriteOrReadError('document_versions.list', err);
      return [];
    }
  }

  /**
   * Lazy reader for a single historical audit event when not in the bounded startup cache.
   */
  public async fetchAuditEventById(eventId: string): Promise<AuditEvent | null> {
    if (!this.active || !this.db) return null;
    try {
      const snap = await this.db.collection('audit_logs').doc(eventId).get();
      if (!snap.exists) return null;
      const raw = snap.data();
      if (!raw || typeof raw.eventId !== 'string') return null;
      return {
        ...(raw as unknown as AuditEvent),
        timestamp: asIso(raw.timestamp),
      };
    } catch (err) {
      this.handleWriteOrReadError('audit_logs.get', err);
      return null;
    }
  }

  public async connectAndHydrate(store: MemoryStore): Promise<PersistenceRuntimeStatus> {
    const probe = await probeAdminFirestoreAccess();
    this.usingEmulator = Boolean(probe.usingEmulator);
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
      // Preserve any existing state; mark strict production as PERSISTENCE_UNAVAILABLE
      const state = this.isStrictPersistenceMode()
        ? 'PERSISTENCE_UNAVAILABLE'
        : 'DEVELOPMENT_MEMORY';
      store.config.persistenceMode = 'in-memory-local-adapter';
      store.config.persistenceState = state;
      store.persistence = undefined;
      this.status.persistenceState = state;
      this.status.hydrationStatus = this.isStrictPersistenceMode() ? 'failed' : 'idle';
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
      usingEmulator: Boolean(probe.usingEmulator),
    });
  }

  /**
   * Attaches any Firestore-compatible database adapter (real Admin Firestore,
   * local Emulator, or isolated test adapter) and executes bounded, idempotent
   * startup hydration across Stage 1 governance domains and Stage 2 collections.
   *
   * Critical governance domains (`system_bootstrap`, `users`) fail closed on read
   * error so an unreadable database is NEVER treated as empty.
   */
  public async attachAndHydrate(
    store: MemoryStore,
    db: FirestoreLikeDb,
    meta: {
      projectId?: string | null;
      databaseId?: string | null;
      usingEmulator?: boolean;
      limits?: Partial<HydrationLimits>;
    } = {}
  ): Promise<PersistenceRuntimeStatus> {
    const limits: HydrationLimits = {
      ...DEFAULT_HYDRATION_LIMITS,
      ...(meta.limits ?? {}),
    };
    this.db = db;
    this.usingEmulator = Boolean(meta.usingEmulator);
    this.active = true;
    this.writeFailures = [];
    this.pendingWrites.clear();
    store.persistenceHydrationFailed = false;

    const counts: Record<string, number> = {};
    const partialErrors: string[] = [];

    const recordPartialError = (domain: string, err: unknown) => {
      partialErrors.push(domain);
      const now = new Date().toISOString();
      this.status.lastErrorAt = now;
      console.error(`[Stage2FirestoreSync] partial hydration failure in domain=${domain}`);
      void err;
    };

    try {
      // --- CRITICAL DOMAIN 1: system_bootstrap/CGK (never treat error as empty DB) ---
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

      // --- CRITICAL DOMAIN 2: users (authoritative accounts, roles, statuses, admins) ---
      const userDocs = await this.readBoundedDocs(db.collection('users'), {
        max: limits.maxUsers,
      });
      let hydratedUsers = 0;
      for (const docSnap of userDocs) {
        const mapped = mapFirestoreUserDoc(docSnap.data() ?? {});
        if (!mapped) continue;
        // Authoritative Firestore record overwrites stale cache; preserves identity cleanly
        store.users.set(mapped.uid, { ...mapped, passwordHash: '' });
        store.emailIndex.set(mapped.email.toLowerCase(), mapped.uid);
        hydratedUsers += 1;
      }
      counts.users = hydratedUsers;
    } catch (err) {
      // Critical domain failure: FAIL CLOSED — never wipe store, never allow re-bootstrap!
      store.persistenceHydrationFailed = true;
      this.handleWriteOrReadError('hydrate.critical', err);
      this.active = false;
      this.db = null;
      store.persistence = undefined;
      store.config.persistenceMode = 'in-memory-local-adapter';
      store.config.persistenceState = 'PERSISTENCE_UNAVAILABLE';
      this.status = {
        ...this.status,
        mode: 'in-memory-local-adapter',
        persistenceState: 'PERSISTENCE_UNAVAILABLE',
        firestoreConnected: false,
        hydrationStatus: 'failed',
        partialHydrationErrors: ['critical_auth_governance'],
        message: 'Sistem sementara belum dapat mengakses data. Silakan coba beberapa saat lagi.',
      };
      return this.getStatus();
    }

    // --- DOMAIN 3: system_config/CGK (never overwrite existing values with defaults) ---
    try {
      const cfgSnap = await db.collection('system_config').doc('CGK').get();
      if (cfgSnap.exists) {
        const d = cfgSnap.data() ?? {};
        if (typeof d.maxUploadSizeBytes === 'number' && d.maxUploadSizeBytes >= 1024 * 1024) {
          store.config.maxUploadSizeBytes = Math.floor(d.maxUploadSizeBytes);
        }
        if (typeof d.sessionTtlMinutes === 'number' && d.sessionTtlMinutes >= 15) {
          store.config.sessionTtlMinutes = Math.floor(d.sessionTtlMinutes);
        }
        if (typeof d.requireEmailVerification === 'boolean') {
          store.config.requireEmailVerification = d.requireEmailVerification;
        }
        if (typeof d.requireAllowlist === 'boolean') {
          store.config.requireAllowlist = d.requireAllowlist;
        }
        if (typeof d.updatedAt === 'string' || (d.updatedAt && typeof d.updatedAt === 'object')) {
          store.config.updatedAt = asIso(d.updatedAt);
        }
        if (typeof d.updatedBy === 'string') {
          store.config.updatedBy = d.updatedBy;
        }
        counts.systemConfig = 1;
      } else {
        counts.systemConfig = 0;
      }
    } catch (err) {
      recordPartialError('system_config', err);
    }

    // --- DOMAIN 4: audit_logs (BOUNDED recent hydration, deduplicated) ---
    try {
      const auditDocs = await this.readBoundedDocs(db.collection('audit_logs'), {
        max: limits.maxAuditLogs,
        orderByField: 'timestamp',
        direction: 'desc',
      });
      const existingIds = new Set(store.auditEvents.map((e) => e.eventId));
      const newEvents: AuditEvent[] = [];
      for (const docSnap of auditDocs) {
        const raw = docSnap.data();
        if (!raw || typeof raw.eventId !== 'string') continue;
        if (existingIds.has(raw.eventId)) continue;
        const normalized: AuditEvent = Object.freeze({
          eventId: raw.eventId,
          actorUid: String(raw.actorUid ?? ''),
          actorEmail: String(raw.actorEmail ?? ''),
          actorRole: String(raw.actorRole ?? ''),
          airportCode: String(raw.airportCode ?? 'CGK'),
          action: raw.action as AuditEvent['action'],
          resourceType: String(raw.resourceType ?? ''),
          resourceId: String(raw.resourceId ?? ''),
          timestamp: asIso(raw.timestamp),
          result: (raw.result as AuditEvent['result']) ?? 'SUCCESS',
          correlationId: String(raw.correlationId ?? ''),
          metadata: (raw.metadata as Record<string, unknown>) ?? {},
          beforeSnapshot: (raw.beforeSnapshot as Record<string, unknown> | null) ?? null,
          afterSnapshot: (raw.afterSnapshot as Record<string, unknown> | null) ?? null,
        });
        newEvents.push(normalized);
        existingIds.add(normalized.eventId);
        const compositeKey = `${normalized.correlationId}:${normalized.action}:${normalized.resourceType}:${normalized.resourceId}:${normalized.result}`;
        store.auditIdempotencyKeys.add(compositeKey);
      }
      if (newEvents.length > 0) {
        store.auditEvents = [...store.auditEvents, ...newEvents].sort((a, b) =>
          a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0
        );
      }
      counts.auditLogs = store.auditEvents.length;
    } catch (err) {
      recordPartialError('audit_logs', err);
    }

    // --- DOMAIN 5: documents + bounded versions subcollection ---
    try {
      const docSnaps = await this.readBoundedDocs(db.collection('documents'), {
        max: limits.maxDocuments,
        orderByField: 'createdAt',
        direction: 'desc',
      });
      counts.documents = 0;
      counts.documentVersions = 0;
      for (const docSnap of docSnaps) {
        const raw = docSnap.data() as Partial<DocumentRecord> | undefined;
        if (!raw?.documentId) continue;
        const normalizedDoc: DocumentRecord = {
          ...(raw as DocumentRecord),
          createdAt: asIso(raw.createdAt),
          updatedAt: asIso(raw.updatedAt),
        };
        store.documents.set(normalizedDoc.documentId, normalizedDoc);
        counts.documents += 1;

        try {
          const verDocs = await this.readBoundedDocs(docSnap.ref.collection('versions'), {
            max: limits.maxVersionsPerDocument,
            orderByField: 'createdAt',
            direction: 'desc',
          });
          if (verDocs.length > 0) {
            const byId = new Map<string, DocumentVersion>();
            for (const existing of store.documentVersions.get(normalizedDoc.documentId) ?? []) {
              byId.set(existing.versionId, existing);
            }
            for (const vSnap of verDocs) {
              const vRaw = vSnap.data() as Partial<DocumentVersion> | undefined;
              if (!vRaw?.versionId) continue;
              byId.set(vRaw.versionId, {
                ...(vRaw as DocumentVersion),
                documentId: vRaw.documentId ?? normalizedDoc.documentId,
                createdAt: asIso(vRaw.createdAt),
              });
            }
            const merged = Array.from(byId.values()).sort((a, b) =>
              a.createdAt < b.createdAt ? -1 : 1
            );
            store.documentVersions.set(normalizedDoc.documentId, merged);
            counts.documentVersions += merged.length;
          }
        } catch (verErr) {
          recordPartialError(`document_versions:${normalizedDoc.documentId}`, verErr);
        }
      }
    } catch (err) {
      recordPartialError('documents', err);
    }

    // --- DOMAIN 6: aep_scenarios ---
    try {
      const scDocs = await this.readBoundedDocs(db.collection('aep_scenarios'), {
        max: limits.maxScenarios,
      });
      let scCount = 0;
      for (const d of scDocs) {
        const raw = d.data() as Partial<AepScenario> | undefined;
        if (!raw?.scenarioId) continue;
        store.aepScenarios.set(raw.scenarioId, {
          ...(raw as AepScenario),
          requiredUnits: Array.isArray(raw.requiredUnits) ? raw.requiredUnits.map(String) : [],
          createdAt: asIso(raw.createdAt),
          updatedAt: asIso(raw.updatedAt),
        });
        scCount += 1;
      }
      counts.aepScenarios = scCount;
    } catch (err) {
      recordPartialError('aep_scenarios', err);
    }

    // --- DOMAIN 7: exercises + bounded attendance subcollection ---
    try {
      const exDocs = await this.readBoundedDocs(db.collection('exercises'), {
        max: limits.maxExercises,
      });
      counts.exercises = 0;
      counts.exerciseAttendance = 0;
      for (const exSnap of exDocs) {
        const raw = exSnap.data() as Partial<ExerciseRecord> | undefined;
        if (!raw?.exerciseId) continue;
        const normalizedEx: ExerciseRecord = {
          ...(raw as ExerciseRecord),
          createdAt: asIso(raw.createdAt),
          updatedAt: asIso(raw.updatedAt),
        };
        store.exercises.set(normalizedEx.exerciseId, normalizedEx);
        counts.exercises += 1;

        try {
          const attDocs = await this.readBoundedDocs(exSnap.ref.collection('attendance'), {
            max: limits.maxAttendancePerExercise,
          });
          if (attDocs.length > 0) {
            const byId = new Map<string, AttendanceRecord>();
            for (const existing of store.exerciseAttendance.get(normalizedEx.exerciseId) ?? []) {
              byId.set(existing.attendanceId, existing);
            }
            for (const aSnap of attDocs) {
              const aRaw = aSnap.data() as Partial<AttendanceRecord> | undefined;
              if (!aRaw?.attendanceId) continue;
              byId.set(aRaw.attendanceId, {
                ...(aRaw as AttendanceRecord),
                exerciseId: aRaw.exerciseId ?? normalizedEx.exerciseId,
                createdAt: asIso(aRaw.createdAt),
                updatedAt: asIso(aRaw.updatedAt),
              });
            }
            const merged = Array.from(byId.values());
            store.exerciseAttendance.set(normalizedEx.exerciseId, merged);
            counts.exerciseAttendance += merged.length;
          }
        } catch (attErr) {
          recordPartialError(`exercise_attendance:${normalizedEx.exerciseId}`, attErr);
        }
      }
    } catch (err) {
      recordPartialError('exercises', err);
    }

    // --- DOMAIN 8: Existing Stage 2 collections ---
    try {
      const regDocs = await this.readBoundedDocs(db.collection('regulatory_documents'), {
        max: limits.maxStage2Docs,
      });
      counts.regulatoryDocuments = regDocs.length;
      for (const docSnap of regDocs) {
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
    } catch (err) {
      recordPartialError('regulatory_documents', err);
    }

    try {
      const relDocs = await this.readBoundedDocs(db.collection('regulatory_relationships'), {
        max: limits.maxStage2Docs,
      });
      counts.regulatoryRelationships = relDocs.length;
      if (relDocs.length > 0) {
        const byId = new Map<string, RegulatoryRelationship>();
        for (const existing of store.regulatoryRelationships) {
          byId.set(existing.relationshipId, existing);
        }
        for (const d of relDocs) {
          const rel = d.data() as RegulatoryRelationship | undefined;
          if (rel?.relationshipId) byId.set(rel.relationshipId, rel);
        }
        store.regulatoryRelationships = Array.from(byId.values());
      }
    } catch (err) {
      recordPartialError('regulatory_relationships', err);
    }

    try {
      const sopDocs = await this.readBoundedDocs(db.collection('sop_documents'), {
        max: limits.maxStage2Docs,
      });
      counts.sopDocuments = sopDocs.length;
      for (const docSnap of sopDocs) {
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
    } catch (err) {
      recordPartialError('sop_documents', err);
    }

    try {
      const [
        jobDocs,
        chunkDocs,
        pubDocs,
        convDocs,
        citDocs,
        analysisDocs,
        fbDocs,
      ] = await Promise.all([
        this.readBoundedDocs(db.collection('processing_jobs'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('knowledge_chunks'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('knowledge_publications'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('ai_conversations'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('ai_citations'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('regulatory_analyses'), { max: limits.maxStage2Docs }),
        this.readBoundedDocs(db.collection('knowledge_feedback'), { max: limits.maxStage2Docs }),
      ]);

      counts.processingJobs = jobDocs.length;
      for (const d of jobDocs) {
        const job = d.data() as ProcessingJob | undefined;
        if (job?.jobId) store.processingJobs.set(job.jobId, job);
      }

      counts.knowledgeChunks = chunkDocs.length;
      for (const d of chunkDocs) {
        const chunk = d.data() as KnowledgeChunk | undefined;
        if (chunk?.chunkId) store.knowledgeChunks.set(chunk.chunkId, chunk);
      }

      counts.knowledgePublications = pubDocs.length;
      if (pubDocs.length > 0) {
        const byId = new Map<string, KnowledgePublication>();
        for (const existing of store.knowledgePublications) {
          byId.set(existing.publicationId, existing);
        }
        for (const d of pubDocs) {
          const p = d.data() as KnowledgePublication | undefined;
          if (p?.publicationId) byId.set(p.publicationId, p);
        }
        store.knowledgePublications = Array.from(byId.values());
      }

      counts.aiConversations = convDocs.length;
      for (const docSnap of convDocs) {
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

      counts.aiCitations = citDocs.length;
      for (const d of citDocs) {
        const cit = d.data() as VerifiedCitation | undefined;
        if (cit?.citationId) store.aiCitations.set(cit.citationId, cit);
      }

      counts.regulatoryAnalyses = analysisDocs.length;
      for (const docSnap of analysisDocs) {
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

      counts.knowledgeFeedback = fbDocs.length;
      if (fbDocs.length > 0) {
        const byId = new Map<string, KnowledgeFeedback>();
        for (const existing of store.knowledgeFeedback) {
          byId.set(existing.feedbackId, existing);
        }
        for (const d of fbDocs) {
          const f = d.data() as KnowledgeFeedback | undefined;
          if (f?.feedbackId) byId.set(f.feedbackId, f);
        }
        store.knowledgeFeedback = Array.from(byId.values());
      }
    } catch (err) {
      recordPartialError('stage2_collections', err);
    }

    // --- DOMAIN 9: server_sessions (active, unrevoked, unexpired only) ---
    try {
      const sessionDocs = await this.readBoundedDocs(db.collection('server_sessions'), {
        max: limits.maxSessions,
      });
      const nowMs = Date.now();
      let activeSessionCount = 0;
      for (const d of sessionDocs) {
        const session = d.data() as SessionRecord | undefined;
        if (!session?.tokenHash || session.revoked || session.expiresAt <= nowMs) {
          continue;
        }
        store.sessions.set(session.tokenHash, session);
        activeSessionCount += 1;
      }
      counts.serverSessions = activeSessionCount;
    } catch (err) {
      recordPartialError('server_sessions', err);
    }

    const persistenceState: PersistenceState =
      this.usingEmulator || isFirestoreEmulatorConfigured()
        ? 'LOCAL_EMULATOR'
        : 'PERSISTENT_FIRESTORE';

    // Attach write-through hooks & mark persistence mode as firebase
    store.persistence = this.createHooks();
    store.config.persistenceMode = 'firebase';
    store.config.persistenceState = persistenceState;

    this.status = {
      ...this.status,
      mode: 'firebase',
      persistenceState,
      firestoreConnected: true,
      projectId: meta.projectId ?? this.status.projectId,
      databaseId: meta.databaseId ?? this.status.databaseId,
      reason: 'ok',
      message:
        partialErrors.length > 0
          ? 'Persistensi Cloud Firestore aktif dengan peringatan pemulihan parsial.'
          : persistenceState === 'LOCAL_EMULATOR'
            ? 'Persistensi Firestore Emulator lokal aktif.'
            : 'Persistensi Cloud Firestore server-side aktif.',
      hydrationStatus: partialErrors.length > 0 ? 'partial' : 'complete',
      partialHydrationErrors: partialErrors,
      lastHydratedAt: new Date().toISOString(),
      hydratedCounts: counts,
    };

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
    const adminRef = this.db.collection('admins').doc(input.user.uid);
    const auditRef = this.db.collection('audit_logs').doc(input.auditEvent.eventId);
    const adminMarker = {
      uid: input.user.uid,
      email: input.user.email,
      createdAt: new Date(input.user.createdAt),
    };

    if (typeof this.db.runTransaction === 'function') {
      try {
        const outcome = await this.db.runTransaction(async (tx) => {
          const existing = await tx.get(lockRef);
          if (existing.exists && existing.data()?.locked === true) {
            return 'already_locked' as const;
          }
          tx.set(lockRef, stripUndefined(input.lock));
          tx.set(userRef, stripUndefined(input.user));
          tx.set(adminRef, adminMarker);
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
    this.trackWrite('admins.set', () => adminRef.set(adminMarker));
    this.trackWrite('audit_logs.create', () =>
      auditRef.set({
        ...stripUndefined(input.auditEvent),
        timestamp: new Date(input.auditEvent.timestamp),
      })
    );
    await this.flushPendingWrites();
    return 'committed';
  }

  /**
   * CR-AUTH-002C Increment 1 (DORMANT — synthetic-tested only; NEVER auto-called on live DB).
   * Idempotently reconciles a missing `system_bootstrap/CGK` sentinel when an active,
   * allowlisted `system_administrator` with CGK scope already exists in `users`.
   *
   * Security guarantees:
   * - Requires atomic Firestore `runTransaction` (fail-closed if unavailable).
   * - NEVER creates or modifies any user, admin registry, role, or airportScope.
   * - NEVER fabricates a historical `auth.bootstrap` audit event; records a forward-looking
   *   `admin.action` reconciliation record with the actual execution timestamp.
   */
  public async reconcileBootstrapSentinel(input: {
    airportCode?: string;
    existingAdminUid: string;
    operatorUid: string;
    operatorEmail: string;
    correlationId: string;
  }): Promise<{
    status: 'reconciled' | 'already_locked' | 'rejected_invalid_admin' | 'skipped';
    reason?: string;
    lock?: BootstrapLockRecord;
  }> {
    if (!this.active || !this.db) {
      return { status: 'skipped', reason: 'persistence_inactive' };
    }
    const airportCode = (input.airportCode ?? 'CGK').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,16}$/.test(airportCode)) {
      return { status: 'rejected_invalid_admin', reason: 'invalid_airport_code' };
    }
    const adminUid = input.existingAdminUid.trim();
    if (!adminUid) {
      return { status: 'rejected_invalid_admin', reason: 'missing_admin_uid' };
    }
    if (typeof this.db.runTransaction !== 'function') {
      throw new PersistenceWriteError([
        {
          op: 'system_bootstrap.reconcile_transaction_required',
          message:
            'RECONCILE_TRANSACTION_REQUIRED: Transaksi atomik Firestore (runTransaction) wajib tersedia untuk rekonsiliasi sentinel bootstrap.',
          at: new Date().toISOString(),
        },
      ]);
    }

    const lockRef = this.db.collection('system_bootstrap').doc(airportCode);
    const adminUserRef = this.db.collection('users').doc(adminUid);
    const adminRegistryRef = this.db.collection('admins').doc(adminUid);
    const nowIso = new Date().toISOString();
    const auditEventId = `evt_reconcile_boot_${airportCode}_${Date.now()}`;
    const auditRef = this.db.collection('audit_logs').doc(auditEventId);

    try {
      return await this.db.runTransaction(async (tx) => {
        const existingLock = await tx.get(lockRef);
        if (existingLock.exists && existingLock.data()?.locked === true) {
          const data = existingLock.data() as Partial<BootstrapLockRecord> | undefined;
          return {
            status: 'already_locked' as const,
            lock: {
              locked: true,
              airportCode: String(data?.airportCode ?? airportCode),
              bootstrappedUid: String(data?.bootstrappedUid ?? ''),
              bootstrappedAt: asIso(data?.bootstrappedAt),
              lockReason: String(data?.lockReason ?? 'initial_bootstrap'),
            },
          };
        }

        const userSnap = await tx.get(adminUserRef);
        if (!userSnap.exists) {
          return { status: 'rejected_invalid_admin' as const, reason: 'admin_user_not_found' };
        }
        const u = userSnap.data() ?? {};
        const scope = Array.isArray(u.airportScope) ? u.airportScope.map(String) : [];
        const isEligibleAdmin =
          u.role === 'system_administrator' &&
          u.accountStatus === 'active' &&
          u.allowlisted === true &&
          scope.includes(airportCode);
        if (!isEligibleAdmin) {
          return {
            status: 'rejected_invalid_admin' as const,
            reason: 'admin_user_not_eligible',
          };
        }

        const adminRegSnap = await tx.get(adminRegistryRef);
        if (!adminRegSnap.exists || String(adminRegSnap.data()?.uid ?? '') !== adminUid) {
          return {
            status: 'rejected_invalid_admin' as const,
            reason: 'admin_registry_missing_or_mismatch',
          };
        }

        const lockRecord: BootstrapLockRecord = {
          locked: true,
          airportCode,
          bootstrappedUid: adminUid,
          bootstrappedAt: nowIso,
          lockReason: 'reconciled_existing_admin',
        };

        // Forward-looking reconciliation audit record (never fabricates historical auth.bootstrap)
        const auditRecord: AuditEvent = {
          eventId: auditEventId,
          actorUid: input.operatorUid,
          actorEmail: input.operatorEmail,
          actorRole: 'system_administrator',
          airportCode,
          action: 'admin.action',
          resourceType: 'system_bootstrap',
          resourceId: airportCode,
          result: 'SUCCESS',
          timestamp: nowIso,
          correlationId: input.correlationId,
          metadata: {
            operation: 'bootstrap_sentinel_reconcile',
            requestedEventAlias: 'auth.bootstrap_sentinel_reconciled',
            reconciledExistingAdminUid: adminUid,
            adminRegistryVerified: true,
            historicalBootstrapFabricated: false,
            schemaVersion: 'auth-freeze-v1.0',
          },
        };

        tx.set(lockRef, stripUndefined(lockRecord));
        tx.set(auditRef, {
          ...stripUndefined(auditRecord),
          timestamp: new Date(nowIso),
        });

        return { status: 'reconciled' as const, lock: lockRecord };
      });
    } catch (err) {
      this.handleWriteOrReadError('system_bootstrap.reconcile', err);
      const failures = [...this.writeFailures];
      this.writeFailures = [];
      throw new PersistenceWriteError(failures);
    }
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
      this.status.persistenceState = this.isStrictPersistenceMode()
        ? 'PERSISTENCE_UNAVAILABLE'
        : 'DEVELOPMENT_MEMORY';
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
      saveSystemConfig: (config) =>
        this.stageSet(
          'system_config.set',
          { collection: 'system_config', docId: config.pilotAirport.airportCode },
          this.db!.collection('system_config').doc(config.pilotAirport.airportCode),
          {
            airportCode: config.pilotAirport.airportCode,
            maxUploadSizeBytes: config.maxUploadSizeBytes,
            sessionTtlMinutes: config.sessionTtlMinutes,
            requireEmailVerification: config.requireEmailVerification,
            requireAllowlist: config.requireAllowlist,
            malwareScanningEnabled: config.malwareScanningEnabled,
            smtpDeliveryEnabled: config.smtpDeliveryEnabled,
            multiAirportEnabled: config.multiAirportEnabled,
            allowedExtensions: [...config.allowedExtensions],
            allowedMimeTypes: [...config.allowedMimeTypes],
            updatedAt: config.updatedAt,
            updatedBy: config.updatedBy,
          }
        ),
      saveDocument: (doc) =>
        this.stageSet(
          'documents.set',
          { collection: 'documents', docId: doc.documentId },
          this.db!.collection('documents').doc(doc.documentId),
          stripUndefined(doc)
        ),
      saveDocumentVersion: (ver) =>
        this.stageSet(
          'document_versions.set',
          {
            collection: 'documents',
            docId: ver.documentId,
            subCollection: 'versions',
            subDocId: ver.versionId,
          },
          this.db!
            .collection('documents')
            .doc(ver.documentId)
            .collection('versions')
            .doc(ver.versionId),
          stripUndefined(ver)
        ),
      saveAepScenario: (scenario) =>
        this.stageSet(
          'aep_scenarios.set',
          { collection: 'aep_scenarios', docId: scenario.scenarioId },
          this.db!.collection('aep_scenarios').doc(scenario.scenarioId),
          stripUndefined(scenario)
        ),
      saveExercise: (exercise) =>
        this.stageSet(
          'exercises.set',
          { collection: 'exercises', docId: exercise.exerciseId },
          this.db!.collection('exercises').doc(exercise.exerciseId),
          stripUndefined(exercise)
        ),
      saveExerciseAttendance: (attendance) =>
        this.stageSet(
          'exercise_attendance.set',
          {
            collection: 'exercises',
            docId: attendance.exerciseId,
            subCollection: 'attendance',
            subDocId: attendance.attendanceId,
          },
          this.db!
            .collection('exercises')
            .doc(attendance.exerciseId)
            .collection('attendance')
            .doc(attendance.attendanceId),
          stripUndefined(attendance)
        ),
    };
  }
}

export type _EnsureRealFirestoreCompatible = Firestore extends object ? true : false;
