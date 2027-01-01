import type {
  DocumentApprovalStatus,
  DocumentProcessingStatus,
  FileSecurityStatus,
  KnowledgePublicationStatus,
  MalwareScanRecord,
  RegulatoryValidityStatus,
} from './documentLifecycle.ts';

export type RoleCode =
  | 'system_administrator'
  | 'department_head'
  | 'arff_supervisor'
  | 'operational_officer'
  | 'safety_risk_officer'
  | 'exercise_controller'
  | 'evaluator'
  | 'planning_budget_officer'
  | 'auditor'
  | 'management_viewer';

export type Permission =
  | 'dashboard.read'
  | 'users.read'
  | 'users.create'
  | 'users.update'
  | 'users.suspend'
  | 'roles.read'
  | 'roles.assign'
  | 'audit.read'
  | 'audit.export'
  | 'documents.read'
  | 'documents.upload'
  | 'documents.update'
  | 'documents.delete'
  | 'settings.read'
  | 'settings.update'
  | 'exercises.read'
  | 'exercises.manage'
  | 'exercises.attendance';

export type AccountStatus = 'active' | 'suspended' | 'pending';

export type ModuleStatus = 'Planned' | 'In Development' | 'Available';

export type DocumentStatus = 'active' | 'quarantined' | 'deletion_requested' | 'archived';

export type AuditResult = 'SUCCESS' | 'DENIED' | 'FAILURE';

export type AuditAction =
  | 'auth.bootstrap'
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'auth.password_reset_request'
  | 'auth.access_denied'
  | 'user.create'
  | 'user.update'
  | 'user.role_assign'
  | 'user.activate'
  | 'user.suspend'
  | 'user.allowlist_update'
  | 'user.password_reset'
  | 'document.upload'
  | 'document.version_upload'
  | 'document.update'
  | 'document.download'
  | 'document.deletion_request'
  | 'document.deletion_approve'
  | 'document.deletion_reject'
  | 'document.quarantine_assign'
  | 'document.quarantine_blocked'
  | 'document.scan_request'
  | 'document.scan_result'
  | 'document.scan_failed'
  | 'document.checksum_mismatch'
  | 'document.invalid_transition'
  | 'exercise.scenario_create'
  | 'exercise.scenario_update'
  | 'exercise.scenario_status'
  | 'exercise.schedule_create'
  | 'exercise.schedule_update'
  | 'exercise.status_change'
  | 'exercise.attendance_record'
  | 'exercise.attendance_update'
  | 'exercise.attendance_export'
  | 'regulatory.register'
  | 'regulatory.update'
  | 'regulatory.transition'
  | 'regulatory.validate'
  | 'regulatory.publish'
  | 'regulatory.revoke'
  | 'regulatory.version_create'
  | 'regulatory.relationship_create'
  | 'sop.create'
  | 'sop.update'
  | 'sop.submit'
  | 'sop.review'
  | 'sop.approve'
  | 'sop.publish'
  | 'sop.version_create'
  | 'knowledge.process'
  | 'knowledge.publish'
  | 'knowledge.suspend'
  | 'knowledge.withdraw'
  | 'knowledge.eligibility_rejected'
  | 'knowledge.query'
  | 'knowledge.feedback'
  | 'comparison.create'
  | 'comparison.review'
  | 'config.update'
  | 'admin.action';

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  isDraftGovernance: boolean;
  permissions: Permission[];
}

export interface AirportIdentity {
  airportCode: string;
  airportName: string;
  icao: string;
  organization: string;
  division: string;
  systemName: string;
  systemFullName: string;
  stage: string;
  active: boolean;
}

export interface UserRecord {
  uid: string;
  displayName: string;
  email: string;
  department: string;
  position: string;
  role: RoleCode;
  airportScope: string[];
  accountStatus: AccountStatus;
  emailVerified: boolean;
  allowlisted: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  lastLoginAt: string | null;
}

export interface AuthenticatedPrincipal extends UserRecord {
  permissions: Permission[];
  roleName: string;
  activeAirportCode: string;
}

export interface AuditEvent {
  eventId: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  airportCode: string;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  timestamp: string;
  result: AuditResult;
  correlationId: string;
  metadata: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  afterSnapshot?: Record<string, unknown> | null;
}

export type DeletionDecision = 'approved' | 'rejected';

export interface DocumentVersion {
  versionId: string;
  documentId: string;
  version: string;
  airportCode: string;
  storagePath: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  changeNote: string;
  uploadedByUid: string;
  uploadedByName: string;
  createdAt: string;
  // CR-002C optional per-version integrity & 5-dimension fields
  sha256Checksum?: string;
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  scanRecord?: MalwareScanRecord | null;
}

export interface DocumentRecord {
  documentId: string;
  documentName: string;
  documentType: string;
  moduleCode: string;
  airportCode: string;
  ownerUid: string;
  ownerName: string;
  storagePath: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  version: string;
  currentVersionId: string;
  versionCount: number;
  status: DocumentStatus;
  previousStatus?: DocumentStatus | null;
  description: string;
  createdAt: string;
  updatedAt: string;
  deletionRequestedAt?: string | null;
  deletionRequestedBy?: string | null;
  deletionReason?: string | null;
  deletionDecisionAt?: string | null;
  deletionDecisionBy?: string | null;
  deletionDecisionNote?: string | null;
  deletionDecision?: DeletionDecision | null;
  // CR-002C optional 5-dimension status & security fields (backward-compatible)
  sha256Checksum?: string;
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  scanRecord?: MalwareScanRecord | null;
}

export interface OperationalModule {
  code: string;
  route: string;
  name: string;
  category: 'core' | 'operational' | 'governance';
  status: ModuleStatus;
  stage: string;
  summary: string;
  requiredPermission: Permission;
}

export type PersistenceState =
  | 'PERSISTENT_FIRESTORE'
  | 'LOCAL_EMULATOR'
  | 'DEVELOPMENT_MEMORY'
  | 'PERSISTENCE_UNAVAILABLE';

export interface SystemConfig {
  pilotAirport: AirportIdentity;
  multiAirportEnabled: boolean;
  maxUploadSizeBytes: number;
  allowedExtensions: string[];
  allowedMimeTypes: string[];
  sessionTtlMinutes: number;
  requireEmailVerification: boolean;
  requireAllowlist: boolean;
  malwareScanningEnabled: boolean;
  smtpDeliveryEnabled: boolean;
  persistenceMode: 'in-memory-local-adapter' | 'firebase';
  persistenceState?: PersistenceState;
  updatedAt: string;
  updatedBy: string;
}

export interface SystemNotification {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  timestamp: string;
  targetRoute?: string;
}

export interface DashboardSummary {
  airport: AirportIdentity;
  persistenceMode: SystemConfig['persistenceMode'];
  counts: {
    totalUsers: number | null;
    activeUsers: number | null;
    suspendedUsers: number | null;
    totalDocuments: number | null;
    pendingDeletionRequests: number | null;
    totalAuditEvents: number | null;
  };
  modules: OperationalModule[];
  notifications: SystemNotification[];
  recentAudit: AuditEvent[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    correlationId: string;
    details?: Record<string, string[]>;
  };
}

// ============================================================================
// MODUL MANAJEMEN LATIHAN DARURAT (AEP, JADWAL PKP-PK, KEHADIRAN PERSONEL)
// ============================================================================

export type AepScenarioCategory =
  | 'kecelakaan_pesawat'
  | 'kebakaran_fasilitas'
  | 'bahan_berbahaya'
  | 'keamanan_penerbangan'
  | 'bencana_alam'
  | 'medis_massal'
  | 'lainnya';

export type AepScenarioLevel = 'full_scale' | 'partial' | 'tabletop' | 'drill_rutin';

export type AepScenarioStatus = 'aktif' | 'draf' | 'diarsipkan';

export interface AepScenario {
  scenarioId: string;
  airportCode: string;
  code: string;
  title: string;
  category: AepScenarioCategory;
  level: AepScenarioLevel;
  location: string;
  objective: string;
  procedures: string;
  requiredUnits: string[];
  durationMinutes: number;
  status: AepScenarioStatus;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type ExerciseStatus = 'terjadwal' | 'berlangsung' | 'selesai' | 'dibatalkan';

export interface ExerciseRecord {
  exerciseId: string;
  airportCode: string;
  title: string;
  scenarioId: string;
  scenarioCode: string;
  scenarioTitle: string;
  exerciseType: AepScenarioLevel;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  commanderName: string;
  shiftUnit: string;
  targetParticipants: number;
  notes: string;
  status: ExerciseStatus;
  totalPresent: number;
  totalExcused: number;
  totalAbsent: number;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'tidak_hadir';

export interface AttendanceRecord {
  attendanceId: string;
  exerciseId: string;
  airportCode: string;
  personnelName: string;
  nip: string;
  unitPosition: string;
  shift: string;
  status: AttendanceStatus;
  checkInTime: string; // HH:mm atau kosong
  notes: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt: string;
  updatedAt: string;
}
