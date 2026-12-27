import type {
  AepScenario,
  AttendanceRecord,
  AuditEvent,
  DocumentRecord,
  DocumentVersion,
  ExerciseRecord,
  SystemConfig,
  UserRecord,
} from '../../shared/types.ts';
import type {
  VerifiedCitation,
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
} from '../../shared/knowledgeTypes.ts';
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  DEFAULT_MAX_UPLOAD_BYTES,
  PILOT_AIRPORT,
  SESSION_TTL_MINUTES,
} from '../config.ts';
import type { BootstrapLockRecord, PersistenceHooks } from './stage2FirestoreSync.ts';

export interface StoredUser extends UserRecord {
  passwordHash: string;
}

export interface SessionRecord {
  tokenHash: string;
  uid: string;
  createdAt: string;
  expiresAt: number;
  revoked: boolean;
}

export interface StoredBlob {
  storagePath: string;
  buffer: Buffer;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface FaultInjectionFlags {
  failNextAuditWrite: boolean;
  failNextStorageWrite: boolean;
  failNextMetadataWrite: boolean;
}

function createInitialConfig(): SystemConfig {
  const now = new Date().toISOString();
  return {
    pilotAirport: { ...PILOT_AIRPORT },
    multiAirportEnabled: false,
    maxUploadSizeBytes: DEFAULT_MAX_UPLOAD_BYTES,
    allowedExtensions: [...ALLOWED_EXTENSIONS],
    allowedMimeTypes: [...ALLOWED_MIME_TYPES],
    sessionTtlMinutes: SESSION_TTL_MINUTES,
    requireEmailVerification: true,
    requireAllowlist: true,
    malwareScanningEnabled: false,
    smtpDeliveryEnabled: false,
    persistenceMode: 'in-memory-local-adapter',
    updatedAt: now,
    updatedBy: 'system',
  };
}

/**
 * In-memory persistence adapter mirroring the target Firestore + Storage collections.
 * Designed so a Firebase Admin adapter can implement the same contract once connected.
 */
export class MemoryStore {
  public users = new Map<string, StoredUser>();
  public emailIndex = new Map<string, string>(); // normalized email -> uid
  public sessions = new Map<string, SessionRecord>(); // tokenHash -> SessionRecord
  public auditEvents: AuditEvent[] = [];
  public auditIdempotencyKeys = new Set<string>();
  public bootstrapLock: BootstrapLockRecord | null = null;
  public documents = new Map<string, DocumentRecord>();
  public documentVersions = new Map<string, DocumentVersion[]>();
  public storageBlobs = new Map<string, StoredBlob>(); // storagePath -> blob
  public aepScenarios = new Map<string, AepScenario>();
  public exercises = new Map<string, ExerciseRecord>();
  public exerciseAttendance = new Map<string, AttendanceRecord[]>();
  // Stage 2: Regulatory & Knowledge Platform
  public regulatoryDocuments = new Map<string, RegulatoryDocument>();
  public regulatoryVersions = new Map<string, RegulatoryVersion[]>();
  public regulatoryRelationships: RegulatoryRelationship[] = [];
  public sopDocuments = new Map<string, SopDocument>();
  public sopVersions = new Map<string, SopVersion[]>();
  public sopApprovals = new Map<string, SopApproval[]>();
  public processingJobs = new Map<string, ProcessingJob>();
  public knowledgeChunks = new Map<string, KnowledgeChunk>();
  public knowledgePublications: KnowledgePublication[] = [];
  public aiConversations = new Map<string, AiConversation>();
  public aiMessages = new Map<string, AiMessage[]>();
  public aiCitations = new Map<string, VerifiedCitation>();
  public regulatoryAnalyses = new Map<string, RegulatoryAnalysis>();
  public regulatoryChangeItems = new Map<string, RegulatoryChangeItem[]>();
  public knowledgeFeedback: KnowledgeFeedback[] = [];
  public config: SystemConfig = createInitialConfig();
  public faults: FaultInjectionFlags = {
    failNextAuditWrite: false,
    failNextStorageWrite: false,
    failNextMetadataWrite: false,
  };
  public persistence?: PersistenceHooks;
  /**
   * True when a critical persistence read (system_bootstrap or users) failed during startup.
   * Prevents AuthService from treating an unreadable database as empty for bootstrap.
   */
  public persistenceHydrationFailed = false;

  public reset(): void {
    this.users.clear();
    this.emailIndex.clear();
    this.sessions.clear();
    this.auditEvents = [];
    this.auditIdempotencyKeys.clear();
    this.bootstrapLock = null;
    this.documents.clear();
    this.documentVersions.clear();
    this.storageBlobs.clear();
    this.aepScenarios.clear();
    this.exercises.clear();
    this.exerciseAttendance.clear();
    this.regulatoryDocuments.clear();
    this.regulatoryVersions.clear();
    this.regulatoryRelationships = [];
    this.sopDocuments.clear();
    this.sopVersions.clear();
    this.sopApprovals.clear();
    this.processingJobs.clear();
    this.knowledgeChunks.clear();
    this.knowledgePublications = [];
    this.aiConversations.clear();
    this.aiMessages.clear();
    this.aiCitations.clear();
    this.regulatoryAnalyses.clear();
    this.regulatoryChangeItems.clear();
    this.knowledgeFeedback = [];
    this.config = createInitialConfig();
    this.persistenceHydrationFailed = false;
    this.faults = {
      failNextAuditWrite: false,
      failNextStorageWrite: false,
      failNextMetadataWrite: false,
    };
  }

  public toPublicUser(user: StoredUser): UserRecord {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return {
      ...publicUser,
      airportScope: [...publicUser.airportScope],
    };
  }

  public hasAnyAdmin(): boolean {
    for (const user of this.users.values()) {
      if (user.role === 'system_administrator') {
        return true;
      }
    }
    return false;
  }

  public findUserByEmail(email: string): StoredUser | undefined {
    const uid = this.emailIndex.get(email.trim().toLowerCase());
    if (!uid) return undefined;
    return this.users.get(uid);
  }
}

export const defaultStore = new MemoryStore();
