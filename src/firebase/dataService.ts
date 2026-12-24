import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  getRoleName,
  getRolePermissions,
  hasPermission,
} from '../../shared/rbac.ts';
import {
  attendanceBucket,
  attendanceStatusLabel,
  exerciseStatusLabel,
} from '../../shared/exerciseLabels.ts';
import type {
  AepScenario,
  AepScenarioCategory,
  AepScenarioLevel,
  AepScenarioStatus,
  AttendanceRecord,
  AttendanceStatus,
  AuditAction,
  AuditEvent,
  AuditResult,
  AuthenticatedPrincipal,
  DashboardSummary,
  DeletionDecision,
  DocumentRecord,
  DocumentVersion,
  ExerciseRecord,
  ExerciseStatus,
  OperationalModule,
  PaginatedResponse,
  RoleCode,
  SystemConfig,
  SystemNotification,
  UserRecord,
} from '../../shared/types.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from './config.ts';

const PILOT_AIRPORT = {
  airportCode: 'CGK',
  airportName: 'Bandar Udara Internasional Soekarno-Hatta',
  icao: 'WIII',
  organization: 'PT Angkasa Pura Indonesia',
  division: 'Divisi ARFF / PKP-PK',
  systemName: 'ARFF CORE',
  systemFullName: 'Integrated Governance & Operational Management Platform',
  stage: 'Tahap 1 — Fondasi Sistem & Keamanan',
  active: true,
};

const SYSTEM_MODULES: OperationalModule[] = [
  {
    code: 'DASBOR',
    route: '/dashboard',
    name: 'Dasbor Utama',
    category: 'core',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Identitas sistem, ruang lingkup bandara, status modul, notifikasi, dan aktivitas terbaru.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'LATIHAN',
    route: '/modules/exercise-management',
    name: 'Manajemen Latihan Darurat',
    category: 'operational',
    status: 'Available',
    stage: 'Tahap 2',
    summary: 'Pembuatan skenario AEP, penjadwalan latihan PKP-PK, dan pencatatan kehadiran personel.',
    requiredPermission: 'exercises.read',
  },
  {
    code: 'KESELAMATAN_RISIKO',
    route: '/modules/safety-risk-management',
    name: 'Keselamatan & Manajemen Risiko',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Identifikasi bahaya, penilaian risiko keselamatan (HIRA), dan pemantauan mitigasi.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'REGULASI_PUSTAKA',
    route: '/modules/regulatory-knowledge',
    name: 'Regulasi & Pustaka Pengetahuan',
    category: 'operational',
    status: 'Available',
    stage: 'Tahap 2',
    summary: 'Pustaka regulasi, manajemen SOP, analisis perubahan regulasi, pencarian cerdas, dan asisten pengetahuan ARFF.',
    requiredPermission: 'documents.read',
  },
  {
    code: 'ANGGARAN_RENCANA',
    route: '/modules/budget-planning',
    name: 'Anggaran & Perencanaan Operasional',
    category: 'operational',
    status: 'In Development',
    stage: 'Tahap 2+',
    summary: 'Perencanaan kebutuhan operasional, pemeliharaan armada PKP-PK, dan usulan anggaran.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'KESIAPSIAGAAN_AUDIT',
    route: '/modules/readiness-compliance',
    name: 'Audit Kesiapsiagaan & Kepatuhan',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Pemeriksaan kesiapsiagaan personel, peralatan, dan kepatuhan regulasi ARFF.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'PENGGUNA',
    route: '/users',
    name: 'Manajemen Pengguna',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Pengelolaan direktori pengguna, daftar izin (allowlist), penetapan peran, dan status akun.',
    requiredPermission: 'users.read',
  },
  {
    code: 'AUDIT',
    route: '/audit-trail',
    name: 'Jejak Audit',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Catatan aktivitas permanen di Cloud Firestore lengkap dengan filter dan ekspor CSV.',
    requiredPermission: 'audit.read',
  },
  {
    code: 'DOKUMEN',
    route: '/documents',
    name: 'Manajemen Dokumen',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Penyimpanan dokumen di Firebase Storage & Firestore dengan riwayat versi dan persetujuan hapus.',
    requiredPermission: 'documents.read',
  },
  {
    code: 'PENGATURAN',
    route: '/settings',
    name: 'Pengaturan Sistem',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Konfigurasi bandara percontohan CGK/WIII, matriks RBAC, dan kebijakan keamanan.',
    requiredPermission: 'settings.read',
  },
];

const DEFAULT_ALLOWED_EXTS = ['.pdf', '.png', '.jpg', '.jpeg', '.txt', '.csv', '.docx', '.xlsx'];
const DEFAULT_ALLOWED_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'dokumen';
}

function mapUserDoc(data: Record<string, any>): UserRecord {
  return {
    uid: String(data.uid),
    displayName: String(data.displayName),
    email: String(data.email),
    department: String(data.department),
    position: String(data.position),
    role: data.role as RoleCode,
    airportScope: Array.isArray(data.airportScope) ? data.airportScope : ['CGK'],
    accountStatus: data.accountStatus,
    emailVerified: Boolean(data.emailVerified),
    allowlisted: Boolean(data.allowlisted),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: String(data.createdBy),
    updatedBy: String(data.updatedBy),
    lastLoginAt: data.lastLoginAt ? tsToIso(data.lastLoginAt) : null,
  };
}

function mapDocRecord(data: Record<string, any>): DocumentRecord {
  return {
    documentId: String(data.documentId),
    documentName: String(data.documentName),
    documentType: String(data.documentType),
    moduleCode: String(data.moduleCode),
    airportCode: String(data.airportCode),
    ownerUid: String(data.ownerUid),
    ownerName: String(data.ownerName),
    storagePath: String(data.storagePath),
    originalFileName: String(data.originalFileName),
    mimeType: String(data.mimeType),
    fileSize: Number(data.fileSize),
    version: String(data.version),
    currentVersionId: String(data.currentVersionId || 'ver_initial'),
    versionCount: Number(data.versionCount || 1),
    status: data.status,
    description: String(data.description ?? ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    deletionRequestedAt: data.deletionRequestedAt ? tsToIso(data.deletionRequestedAt) : null,
    deletionRequestedBy: data.deletionRequestedBy ?? null,
    deletionReason: data.deletionReason ?? null,
    deletionDecisionAt: data.deletionDecisionAt ? tsToIso(data.deletionDecisionAt) : null,
    deletionDecisionBy: data.deletionDecisionBy ?? null,
    deletionDecisionNote: data.deletionDecisionNote ?? null,
    deletionDecision: data.deletionDecision ?? null,
  };
}

function mapVersionDoc(data: Record<string, any>): DocumentVersion {
  return {
    versionId: String(data.versionId),
    documentId: String(data.documentId),
    version: String(data.version),
    airportCode: String(data.airportCode),
    storagePath: String(data.storagePath),
    originalFileName: String(data.originalFileName),
    mimeType: String(data.mimeType),
    fileSize: Number(data.fileSize),
    changeNote: String(data.changeNote ?? ''),
    uploadedByUid: String(data.uploadedByUid),
    uploadedByName: String(data.uploadedByName),
    createdAt: tsToIso(data.createdAt),
  };
}

function mapAuditDoc(data: Record<string, any>): AuditEvent {
  return {
    eventId: String(data.eventId),
    actorUid: String(data.actorUid),
    actorEmail: String(data.actorEmail),
    actorRole: String(data.actorRole),
    airportCode: String(data.airportCode),
    action: data.action as AuditAction,
    resourceType: String(data.resourceType),
    resourceId: String(data.resourceId),
    timestamp: tsToIso(data.timestamp),
    result: data.result as AuditResult,
    correlationId: String(data.correlationId),
    metadata: (data.metadata as Record<string, unknown>) ?? {},
    beforeSnapshot: (data.beforeSnapshot as Record<string, unknown>) ?? null,
    afterSnapshot: (data.afterSnapshot as Record<string, unknown>) ?? null,
  };
}

function mapScenarioDoc(data: Record<string, any>): AepScenario {
  return {
    scenarioId: String(data.scenarioId),
    airportCode: String(data.airportCode),
    code: String(data.code),
    title: String(data.title),
    category: data.category as AepScenarioCategory,
    level: data.level as AepScenarioLevel,
    location: String(data.location),
    objective: String(data.objective),
    procedures: String(data.procedures ?? ''),
    requiredUnits: Array.isArray(data.requiredUnits) ? data.requiredUnits.map(String) : [],
    durationMinutes: Number(data.durationMinutes ?? 60),
    status: data.status as AepScenarioStatus,
    createdByUid: String(data.createdByUid),
    createdByName: String(data.createdByName),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapExerciseDoc(data: Record<string, any>): ExerciseRecord {
  return {
    exerciseId: String(data.exerciseId),
    airportCode: String(data.airportCode),
    title: String(data.title),
    scenarioId: String(data.scenarioId),
    scenarioCode: String(data.scenarioCode),
    scenarioTitle: String(data.scenarioTitle),
    exerciseType: data.exerciseType as AepScenarioLevel,
    scheduledDate: String(data.scheduledDate),
    startTime: String(data.startTime),
    endTime: String(data.endTime),
    location: String(data.location),
    commanderName: String(data.commanderName),
    shiftUnit: String(data.shiftUnit),
    targetParticipants: Number(data.targetParticipants ?? 1),
    notes: String(data.notes ?? ''),
    status: data.status as ExerciseStatus,
    totalPresent: Number(data.totalPresent ?? 0),
    totalExcused: Number(data.totalExcused ?? 0),
    totalAbsent: Number(data.totalAbsent ?? 0),
    createdByUid: String(data.createdByUid),
    createdByName: String(data.createdByName),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapAttendanceDoc(data: Record<string, any>): AttendanceRecord {
  return {
    attendanceId: String(data.attendanceId),
    exerciseId: String(data.exerciseId),
    airportCode: String(data.airportCode),
    personnelName: String(data.personnelName),
    nip: String(data.nip ?? ''),
    unitPosition: String(data.unitPosition),
    shift: String(data.shift),
    status: data.status as AttendanceStatus,
    checkInTime: String(data.checkInTime ?? ''),
    notes: String(data.notes ?? ''),
    recordedByUid: String(data.recordedByUid),
    recordedByName: String(data.recordedByName),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function normalizeUnits(units?: string[]): string[] {
  if (!Array.isArray(units)) return [];
  const cleaned = units
    .map((u) => u.trim())
    .filter((u) => u.length > 0)
    .slice(0, 10);
  return Array.from(new Set(cleaned));
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
}

function buildAuditDoc(input: {
  actor: Pick<AuthenticatedPrincipal, 'uid' | 'email' | 'role'>;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  result: AuditResult;
  metadata?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  afterSnapshot?: Record<string, unknown> | null;
}) {
  const eventId = makeId('aud');
  return {
    eventId,
    ref: doc(db, 'audit_logs', eventId),
    data: {
      eventId,
      actorUid: input.actor.uid,
      actorEmail: input.actor.email,
      actorRole: input.actor.role,
      airportCode: 'CGK',
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      timestamp: serverTimestamp(),
      result: input.result,
      correlationId: makeId('cor'),
      metadata: input.metadata ?? {},
      beforeSnapshot: input.beforeSnapshot ?? null,
      afterSnapshot: input.afterSnapshot ?? null,
    },
  };
}

export async function recordAuditLog(input: {
  actor: Pick<AuthenticatedPrincipal, 'uid' | 'email' | 'role'>;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  result: AuditResult;
  metadata?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  afterSnapshot?: Record<string, unknown> | null;
}): Promise<void> {
  const auditDoc = buildAuditDoc(input);
  const path = `audit_logs/${auditDoc.eventId}`;
  try {
    await setDoc(auditDoc.ref, auditDoc.data);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function toPrincipal(user: UserRecord): AuthenticatedPrincipal {
  return {
    ...user,
    permissions: getRolePermissions(user.role),
    roleName: getRoleName(user.role),
    activeAirportCode: 'CGK',
  };
}

const inFlightSyncs = new Map<string, Promise<AuthenticatedPrincipal>>();

export interface SyncPrincipalOptions {
  recordLoginEvent?: boolean;
}

export async function syncFirebasePrincipal(
  fbUser: FirebaseUser,
  options: SyncPrincipalOptions = {}
): Promise<AuthenticatedPrincipal> {
  if (!fbUser.email || !fbUser.emailVerified) {
    throw new Error('Email akun Google Anda belum terverifikasi. Gunakan akun Google terverifikasi.');
  }

  const recordLoginEvent = options.recordLoginEvent ?? true;
  const key = `${fbUser.uid}:${recordLoginEvent ? 'login' : 'refresh'}`;
  const existing = inFlightSyncs.get(key);
  if (existing) return existing;

  const task = syncFirebasePrincipalInternal(fbUser, recordLoginEvent).finally(() => {
    inFlightSyncs.delete(key);
  });
  inFlightSyncs.set(key, task);
  return task;
}

async function syncFirebasePrincipalInternal(
  fbUser: FirebaseUser,
  recordLoginEvent: boolean
): Promise<AuthenticatedPrincipal> {
  const uid = fbUser.uid;
  const normalizedEmail = (fbUser.email ?? '').toLowerCase();
  const userPath = `users/${uid}`;
  const isOwnerEmail = normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!snap.exists()) {
    if (!isOwnerEmail) {
      throw new Error(
        'Akun Google Anda belum terdaftar dalam daftar izin (allowlist) ARFF CORE. Hubungi Administrator Sistem.'
      );
    }

    // Bootstrap admin marker & initial admin profile + CGK config
    const displayName = (fbUser.displayName || 'Administrator Sistem CGK').slice(0, 120);
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: normalizedEmail,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
    }

    try {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName,
        email: normalizedEmail,
        department: 'Divisi ARFF / PKP-PK',
        position: 'Administrator Sistem',
        role: 'system_administrator',
        airportScope: ['CGK'],
        accountStatus: 'active',
        emailVerified: true,
        allowlisted: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid,
        updatedBy: uid,
        lastLoginAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    // Initialize default system_config/CGK if missing
    try {
      const cfgSnap = await getDoc(doc(db, 'system_config', 'CGK'));
      if (!cfgSnap.exists()) {
        await setDoc(doc(db, 'system_config', 'CGK'), {
          airportCode: 'CGK',
          maxUploadSizeBytes: 10 * 1024 * 1024,
          sessionTtlMinutes: 480,
          requireEmailVerification: true,
          requireAllowlist: true,
          malwareScanningEnabled: false,
          smtpDeliveryEnabled: false,
          multiAirportEnabled: false,
          allowedExtensions: DEFAULT_ALLOWED_EXTS,
          allowedMimeTypes: DEFAULT_ALLOWED_MIMES,
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'system_config/CGK');
    }

    const freshSnap = await getDoc(doc(db, 'users', uid));
    const principal = toPrincipal(mapUserDoc(freshSnap.data()!));
    await recordAuditLog({
      actor: principal,
      action: 'auth.bootstrap',
      resourceType: 'user',
      resourceId: uid,
      result: 'SUCCESS',
      metadata: { provider: 'google.com' },
    });
    return principal;
  }

  const record = mapUserDoc(snap.data());
  if (!record.allowlisted) {
    throw new Error('Akun Anda tidak berada dalam daftar izin (allowlist) ARFF CORE.');
  }
  if (record.accountStatus === 'suspended') {
    throw new Error('Akun Anda sedang ditangguhkan. Hubungi Administrator Sistem CGK.');
  }
  if (record.accountStatus !== 'active') {
    throw new Error('Akun Anda belum aktif.');
  }
  if (!record.airportScope.includes('CGK')) {
    throw new Error('Akun Anda tidak memiliki ruang lingkup bandara CGK.');
  }

  const principal = toPrincipal(record);
  if (recordLoginEvent) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }

    await recordAuditLog({
      actor: principal,
      action: 'auth.login',
      resourceType: 'session',
      resourceId: uid,
      result: 'SUCCESS',
      metadata: { provider: 'google.com', airportCode: 'CGK' },
    });
  }
  return principal;
}

export const firebaseData = {
  async getDashboard(principal: AuthenticatedPrincipal): Promise<DashboardSummary> {
    const canUsers = hasPermission(principal.permissions, 'users.read');
    const canDocs = hasPermission(principal.permissions, 'documents.read');
    const canAudit = hasPermission(principal.permissions, 'audit.read');

    let totalUsers: number | null = null;
    let activeUsers: number | null = null;
    let suspendedUsers: number | null = null;
    if (canUsers) {
      try {
        const usersQ = query(
          collection(db, 'users'),
          where('airportScope', 'array-contains', 'CGK'),
          limit(200)
        );
        const snap = await getDocs(usersQ);
        totalUsers = snap.size;
        activeUsers = 0;
        suspendedUsers = 0;
        snap.forEach((d) => {
          const st = d.data().accountStatus;
          if (st === 'active') activeUsers! += 1;
          if (st === 'suspended') suspendedUsers! += 1;
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    }

    let totalDocuments: number | null = null;
    let pendingDeletionRequests: number | null = null;
    if (canDocs) {
      try {
        const docsQ = query(
          collection(db, 'documents'),
          where('airportCode', '==', 'CGK'),
          limit(200)
        );
        const snap = await getDocs(docsQ);
        totalDocuments = snap.size;
        pendingDeletionRequests = 0;
        snap.forEach((d) => {
          if (d.data().status === 'deletion_requested') pendingDeletionRequests! += 1;
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'documents');
      }
    }

    let recentAudit: AuditEvent[] = [];
    let totalAuditEvents: number | null = null;
    if (canAudit) {
      try {
        const countSnap = await getCountFromServer(
          query(collection(db, 'audit_logs'), where('airportCode', '==', 'CGK'))
        );
        totalAuditEvents = countSnap.data().count;
        const audQ = query(
          collection(db, 'audit_logs'),
          where('airportCode', '==', 'CGK'),
          orderBy('timestamp', 'desc'),
          limit(8)
        );
        const snap = await getDocs(audQ);
        recentAudit = snap.docs.map((d) => mapAuditDoc(d.data()));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'audit_logs');
      }
    }

    const notifications: SystemNotification[] = [
      {
        id: 'notif-malware-gap',
        severity: 'info',
        title: 'Pemindaian Malware Belum Diaktifkan',
        message:
          'Unggahan dokumen divalidasi berdasarkan ekstensi, tipe MIME, dan ukuran. Integrasi antivirus/malware belum tersedia pada Tahap 1.',
        timestamp: new Date().toISOString(),
        targetRoute: '/documents',
      },
    ];
    if (pendingDeletionRequests && pendingDeletionRequests > 0) {
      notifications.unshift({
        id: 'notif-pending-deletions',
        severity: 'warning',
        title: `${pendingDeletionRequests} Permintaan Penghapusan Menunggu Keputusan`,
        message:
          'Tinjau dan setujui (arsip) atau tolak (pulihkan ke Aktif) pada halaman Manajemen Dokumen.',
        timestamp: new Date().toISOString(),
        targetRoute: '/documents',
      });
    }
    if (suspendedUsers && suspendedUsers > 0) {
      notifications.push({
        id: 'notif-suspended-users',
        severity: 'info',
        title: `${suspendedUsers} Akun Pengguna Ditangguhkan`,
        message: 'Tinjau status akun dan riwayat audit pada Manajemen Pengguna.',
        timestamp: new Date().toISOString(),
        targetRoute: '/users',
      });
    }

    return {
      airport: PILOT_AIRPORT,
      persistenceMode: 'firebase',
      counts: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        totalDocuments,
        pendingDeletionRequests,
        totalAuditEvents,
      },
      modules: SYSTEM_MODULES,
      notifications,
      recentAudit,
    };
  },

  async listUsers(filters: {
    search?: string;
    role?: string;
    status?: string;
  }): Promise<UserRecord[]> {
    try {
      const q = query(
        collection(db, 'users'),
        where('airportScope', 'array-contains', 'CGK'),
        limit(200)
      );
      const snap = await getDocs(q);
      const s = filters.search?.trim().toLowerCase() ?? '';
      return snap.docs
        .map((d) => mapUserDoc(d.data()))
        .filter((u) => {
          if (filters.role && u.role !== filters.role) return false;
          if (filters.status && u.accountStatus !== filters.status) return false;
          if (s) {
            const hay = `${u.uid} ${u.displayName} ${u.email} ${u.department} ${u.position}`.toLowerCase();
            if (!hay.includes(s)) return false;
          }
          return true;
        })
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  },

  async getUser(uid: string): Promise<{ user: UserRecord; recentActivityCount: number }> {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) throw new Error('Pengguna tidak ditemukan.');
      let recentActivityCount = 0;
      try {
        const countSnap = await getCountFromServer(
          query(
            collection(db, 'audit_logs'),
            where('airportCode', '==', 'CGK'),
            where('actorUid', '==', uid)
          )
        );
        recentActivityCount = countSnap.data().count;
      } catch {
        recentActivityCount = 0;
      }
      return { user: mapUserDoc(snap.data()), recentActivityCount };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  },

  async authorizeUser(
    actor: AuthenticatedPrincipal,
    input: {
      uid: string;
      displayName: string;
      email: string;
      department: string;
      position: string;
      role: RoleCode;
      emailVerified: boolean;
      allowlisted: boolean;
    }
  ): Promise<UserRecord> {
    const cleanUid = input.uid.trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      throw new Error('Format UID Firebase tidak valid (hanya huruf, angka, _ dan -).');
    }
    const path = `users/${cleanUid}`;
    try {
      await setDoc(doc(db, 'users', cleanUid), {
        uid: cleanUid,
        displayName: input.displayName.trim(),
        email: input.email.trim().toLowerCase(),
        department: input.department.trim(),
        position: input.position.trim(),
        role: input.role,
        airportScope: ['CGK'],
        accountStatus: 'active',
        emailVerified: input.emailVerified,
        allowlisted: input.allowlisted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
        lastLoginAt: null,
      });
      await recordAuditLog({
        actor,
        action: 'user.create',
        resourceType: 'user',
        resourceId: cleanUid,
        result: 'SUCCESS',
        afterSnapshot: {
          uid: cleanUid,
          email: input.email.trim().toLowerCase(),
          role: input.role,
          allowlisted: input.allowlisted,
        },
      });
      const snap = await getDoc(doc(db, 'users', cleanUid));
      return mapUserDoc(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateUser(
    actor: AuthenticatedPrincipal,
    uid: string,
    input: {
      displayName?: string;
      department?: string;
      position?: string;
      emailVerified?: boolean;
      allowlisted?: boolean;
    }
  ): Promise<UserRecord> {
    const path = `users/${uid}`;
    try {
      const beforeSnap = await getDoc(doc(db, 'users', uid));
      const before = beforeSnap.exists() ? mapUserDoc(beforeSnap.data()) : null;
      await updateDoc(doc(db, 'users', uid), {
        ...(input.displayName !== undefined ? { displayName: input.displayName.trim() } : {}),
        ...(input.department !== undefined ? { department: input.department.trim() } : {}),
        ...(input.position !== undefined ? { position: input.position.trim() } : {}),
        ...(input.emailVerified !== undefined ? { emailVerified: input.emailVerified } : {}),
        ...(input.allowlisted !== undefined ? { allowlisted: input.allowlisted } : {}),
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
      await recordAuditLog({
        actor,
        action:
          input.allowlisted !== undefined && before && before.allowlisted !== input.allowlisted
            ? 'user.allowlist_update'
            : 'user.update',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        beforeSnapshot: before ? { displayName: before.displayName, allowlisted: before.allowlisted } : null,
        afterSnapshot: { ...input },
      });
      const afterSnap = await getDoc(doc(db, 'users', uid));
      return mapUserDoc(afterSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async assignRole(actor: AuthenticatedPrincipal, uid: string, role: RoleCode): Promise<UserRecord> {
    if (actor.uid === uid) {
      throw new Error('Pengguna tidak diperbolehkan mengubah peran milik sendiri.');
    }
    const path = `users/${uid}`;
    try {
      const beforeSnap = await getDoc(doc(db, 'users', uid));
      const prevRole = beforeSnap.data()?.role ?? null;
      await updateDoc(doc(db, 'users', uid), {
        role,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
      await recordAuditLog({
        actor,
        action: 'user.role_assign',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        beforeSnapshot: { role: prevRole },
        afterSnapshot: { role },
      });
      const afterSnap = await getDoc(doc(db, 'users', uid));
      return mapUserDoc(afterSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async setUserStatus(
    actor: AuthenticatedPrincipal,
    uid: string,
    accountStatus: 'active' | 'suspended',
    reason: string
  ): Promise<UserRecord> {
    if (actor.uid === uid) {
      throw new Error('Pengguna tidak dapat mengubah status akun milik sendiri.');
    }
    const path = `users/${uid}`;
    try {
      const beforeSnap = await getDoc(doc(db, 'users', uid));
      const prevStatus = beforeSnap.data()?.accountStatus ?? null;
      await updateDoc(doc(db, 'users', uid), {
        accountStatus,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
      await recordAuditLog({
        actor,
        action: accountStatus === 'suspended' ? 'user.suspend' : 'user.activate',
        resourceType: 'user',
        resourceId: uid,
        result: 'SUCCESS',
        beforeSnapshot: { accountStatus: prevStatus },
        afterSnapshot: { accountStatus },
        metadata: { reason: reason || 'Tidak disebutkan' },
      });
      const afterSnap = await getDoc(doc(db, 'users', uid));
      return mapUserDoc(afterSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async listAudit(filters: {
    dateFrom?: string;
    dateTo?: string;
    actorUid?: string;
    action?: string;
    resourceType?: string;
    result?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<AuditEvent>> {
    try {
      const q = query(
        collection(db, 'audit_logs'),
        where('airportCode', '==', 'CGK'),
        orderBy('timestamp', 'desc'),
        limit(250)
      );
      const snap = await getDocs(q);
      const searchLower = filters.search?.trim().toLowerCase() ?? '';
      const fromMs = filters.dateFrom ? Date.parse(filters.dateFrom) : NaN;
      const toMs = filters.dateTo ? Date.parse(filters.dateTo) : NaN;

      const filtered = snap.docs
        .map((d) => mapAuditDoc(d.data()))
        .filter((ev) => {
          if (
            filters.actorUid &&
            ev.actorUid !== filters.actorUid &&
            !ev.actorEmail.toLowerCase().includes(filters.actorUid.toLowerCase())
          ) {
            return false;
          }
          if (filters.action && ev.action !== filters.action) return false;
          if (filters.resourceType && ev.resourceType !== filters.resourceType) return false;
          if (filters.result && ev.result !== filters.result) return false;
          if (!Number.isNaN(fromMs) && Date.parse(ev.timestamp) < fromMs) return false;
          if (!Number.isNaN(toMs) && Date.parse(ev.timestamp) > toMs) return false;
          if (searchLower) {
            const hay = `${ev.eventId} ${ev.actorEmail} ${ev.action} ${ev.resourceType} ${ev.resourceId} ${ev.correlationId}`.toLowerCase();
            if (!hay.includes(searchLower)) return false;
          }
          return true;
        });

      const page = Math.max(1, filters.page ?? 1);
      const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 15));
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, totalPages);
      const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
      return { items, total, page: safePage, pageSize, totalPages };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'audit_logs');
    }
  },

  async exportAuditCsv(filters: Record<string, string | undefined>): Promise<Blob> {
    const res = await this.listAudit({ ...filters, page: 1, pageSize: 100 });
    const headers = [
      'eventId',
      'timestamp',
      'airportCode',
      'actorUid',
      'actorEmail',
      'actorRole',
      'action',
      'resourceType',
      'resourceId',
      'result',
      'correlationId',
      'metadata',
    ];
    const lines = [headers.join(',')];
    for (const ev of res.items) {
      lines.push(
        [
          escapeCsvCell(ev.eventId),
          escapeCsvCell(ev.timestamp),
          escapeCsvCell(ev.airportCode),
          escapeCsvCell(ev.actorUid),
          escapeCsvCell(ev.actorEmail),
          escapeCsvCell(ev.actorRole),
          escapeCsvCell(ev.action),
          escapeCsvCell(ev.resourceType),
          escapeCsvCell(ev.resourceId),
          escapeCsvCell(ev.result),
          escapeCsvCell(ev.correlationId),
          escapeCsvCell(JSON.stringify(ev.metadata)),
        ].join(',')
      );
    }
    return new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  },

  async listDocuments(filters: {
    search?: string;
    moduleCode?: string;
    status?: string;
  }): Promise<DocumentRecord[]> {
    try {
      const q = query(
        collection(db, 'documents'),
        where('airportCode', '==', 'CGK'),
        orderBy('createdAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      const s = filters.search?.trim().toLowerCase() ?? '';
      return snap.docs
        .map((d) => mapDocRecord(d.data()))
        .filter((docRec) => {
          if (filters.moduleCode && docRec.moduleCode !== filters.moduleCode) return false;
          if (filters.status && docRec.status !== filters.status) return false;
          if (s) {
            const hay = `${docRec.documentId} ${docRec.documentName} ${docRec.originalFileName} ${docRec.documentType} ${docRec.ownerName}`.toLowerCase();
            if (!hay.includes(s)) return false;
          }
          return true;
        });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'documents');
    }
  },

  async uploadDocument(
    actor: AuthenticatedPrincipal,
    input: {
      file: File;
      documentName: string;
      documentType: string;
      moduleCode: string;
      version: string;
      description: string;
      changeNote?: string;
    }
  ): Promise<DocumentRecord> {
    const maxUploadBytes = 10 * 1024 * 1024;
    if (!input.file || input.file.size <= 0) {
      throw new Error('File dokumen wajib dipilih dan tidak boleh kosong.');
    }
    if (input.file.size > maxUploadBytes) {
      throw new Error('Ukuran file melebihi batas maksimum 10 MB.');
    }
    const safeName = sanitizeFileName(input.file.name);
    const extIdx = safeName.lastIndexOf('.');
    const ext = extIdx >= 0 ? safeName.slice(extIdx).toLowerCase() : '';
    const allowedMap: Record<string, string[]> = {
      '.pdf': ['application/pdf'],
      '.png': ['image/png'],
      '.jpg': ['image/jpeg'],
      '.jpeg': ['image/jpeg'],
      '.txt': ['text/plain'],
      '.csv': ['text/csv', 'text/plain'],
      '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    };
    const expectedMimes = allowedMap[ext];
    if (!expectedMimes) {
      throw new Error(`Ekstensi file ${ext || '(tanpa ekstensi)'} tidak diizinkan.`);
    }
    const declaredMime = (input.file.type || '').toLowerCase().trim();
    if (!expectedMimes.includes(declaredMime)) {
      throw new Error('Tipe MIME file tidak sesuai dengan ekstensi yang diizinkan.');
    }
    const headerBuf = new Uint8Array(await input.file.slice(0, 4096).arrayBuffer());
    const validSignature = (() => {
      if (headerBuf.length === 0) return false;
      switch (ext) {
        case '.pdf':
          return headerBuf.length >= 5 && headerBuf[0] === 0x25 && headerBuf[1] === 0x50 && headerBuf[2] === 0x44 && headerBuf[3] === 0x46 && headerBuf[4] === 0x2d;
        case '.png':
          return headerBuf.length >= 8 && headerBuf[0] === 0x89 && headerBuf[1] === 0x50 && headerBuf[2] === 0x4e && headerBuf[3] === 0x47;
        case '.jpg':
        case '.jpeg':
          return headerBuf.length >= 3 && headerBuf[0] === 0xff && headerBuf[1] === 0xd8 && headerBuf[2] === 0xff;
        case '.docx':
        case '.xlsx':
          return headerBuf.length >= 4 && headerBuf[0] === 0x50 && headerBuf[1] === 0x4b && headerBuf[2] === 0x03 && headerBuf[3] === 0x04;
        case '.txt':
        case '.csv':
          if (headerBuf.includes(0x00)) return false;
          if (headerBuf.length >= 2 && headerBuf[0] === 0x4d && headerBuf[1] === 0x5a) return false;
          if (headerBuf.length >= 4 && headerBuf[0] === 0x7f && headerBuf[1] === 0x45 && headerBuf[2] === 0x4c && headerBuf[3] === 0x46) return false;
          return true;
        default:
          return false;
      }
    })();
    if (!validSignature) {
      throw new Error('Tanda tangan biner file tidak cocok dengan ekstensi yang dideklarasikan.');
    }

    const documentId = makeId('doc');
    const versionId = makeId('ver');
    const moduleCode = input.moduleCode.trim().toUpperCase();
    const storagePath = `airports/CGK/documents/${moduleCode}/${documentId}/${versionId}_${safeName}`;

    // Upload file binary to Firebase Storage first
    const storageRef = ref(storage, storagePath);
    try {
      await uploadBytes(storageRef, input.file, { contentType: declaredMime });
    } catch (err) {
      throw new Error(
        `Gagal mengunggah file ke Firebase Storage. Pastikan aturan storage.rules sudah diaktifkan di Firebase Console (${err instanceof Error ? err.message : 'izin ditolak'}).`
      );
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'documents', documentId), {
      documentId,
      documentName: input.documentName.trim(),
      documentType: input.documentType.trim(),
      moduleCode,
      airportCode: 'CGK',
      ownerUid: actor.uid,
      ownerName: actor.displayName.slice(0, 120),
      storagePath,
      originalFileName: safeName,
      mimeType: input.file.type || 'application/octet-stream',
      fileSize: input.file.size,
      version: input.version.trim() || '1.0',
      currentVersionId: versionId,
      versionCount: 1,
      status: 'active',
      description: input.description.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'documents', documentId, 'versions', versionId), {
      versionId,
      documentId,
      version: input.version.trim() || '1.0',
      airportCode: 'CGK',
      storagePath,
      originalFileName: safeName,
      mimeType: input.file.type || 'application/octet-stream',
      fileSize: input.file.size,
      changeNote: input.changeNote?.trim() || 'Unggahan versi awal dokumen.',
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `documents/${documentId}`);
    }

    await recordAuditLog({
      actor,
      action: 'document.upload',
      resourceType: 'document',
      resourceId: documentId,
      result: 'SUCCESS',
      afterSnapshot: {
        documentId,
        documentName: input.documentName.trim(),
        version: input.version.trim() || '1.0',
        versionId,
      },
    });

    const snap = await getDoc(doc(db, 'documents', documentId));
    return mapDocRecord(snap.data()!);
  },

  async listDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
    try {
      const q = query(
        collection(db, 'documents', documentId, 'versions'),
        where('airportCode', '==', 'CGK'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapVersionDoc(d.data()));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `documents/${documentId}/versions`);
    }
  },

  async uploadDocumentVersion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    input: { file: File; version: string; changeNote: string }
  ): Promise<{ document: DocumentRecord; version: DocumentVersion }> {
    const parentSnap = await getDoc(doc(db, 'documents', documentId));
    if (!parentSnap.exists()) throw new Error('Dokumen tidak ditemukan.');
    const parent = mapDocRecord(parentSnap.data());
    if (parent.status !== 'active') {
      throw new Error('Versi baru hanya dapat diunggah untuk dokumen berstatus Aktif.');
    }

    const versionId = makeId('ver');
    const safeName = sanitizeFileName(input.file.name);
    const storagePath = `airports/CGK/documents/${parent.moduleCode}/${documentId}/${versionId}_${safeName}`;
    await uploadBytes(ref(storage, storagePath), input.file, { contentType: input.file.type });

    const batch = writeBatch(db);
    batch.set(doc(db, 'documents', documentId, 'versions', versionId), {
      versionId,
      documentId,
      version: input.version.trim(),
      airportCode: 'CGK',
      storagePath,
      originalFileName: safeName,
      mimeType: input.file.type || 'application/octet-stream',
      fileSize: input.file.size,
      changeNote: input.changeNote.trim(),
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'documents', documentId), {
      version: input.version.trim(),
      currentVersionId: versionId,
      versionCount: parent.versionCount + 1,
      storagePath,
      originalFileName: safeName,
      mimeType: input.file.type || 'application/octet-stream',
      fileSize: input.file.size,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `documents/${documentId}/versions/${versionId}`);
    }

    await recordAuditLog({
      actor,
      action: 'document.version_upload',
      resourceType: 'document',
      resourceId: documentId,
      result: 'SUCCESS',
      beforeSnapshot: { version: parent.version, versionCount: parent.versionCount },
      afterSnapshot: {
        version: input.version.trim(),
        versionCount: parent.versionCount + 1,
        changeNote: input.changeNote.trim(),
      },
    });

    const [docSnap, verSnap] = await Promise.all([
      getDoc(doc(db, 'documents', documentId)),
      getDoc(doc(db, 'documents', documentId, 'versions', versionId)),
    ]);
    return {
      document: mapDocRecord(docSnap.data()!),
      version: mapVersionDoc(verSnap.data()!),
    };
  },

  async fetchStorageBlob(storagePath: string): Promise<{ blob: Blob; contentType: string }> {
    const url = await getDownloadURL(ref(storage, storagePath));
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal mengunduh file dari Firebase Storage.');
    return {
      blob: await res.blob(),
      contentType: res.headers.get('content-type') ?? 'application/octet-stream',
    };
  },

  async updateDocumentMetadata(
    actor: AuthenticatedPrincipal,
    documentId: string,
    input: {
      documentName: string;
      documentType: string;
      moduleCode: string;
      version: string;
      description: string;
    }
  ): Promise<DocumentRecord> {
    try {
      await updateDoc(doc(db, 'documents', documentId), {
        documentName: input.documentName.trim(),
        documentType: input.documentType.trim(),
        moduleCode: input.moduleCode.trim().toUpperCase(),
        version: input.version.trim(),
        description: input.description.trim(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor,
        action: 'document.update',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        afterSnapshot: { ...input },
      });
      const snap = await getDoc(doc(db, 'documents', documentId));
      return mapDocRecord(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documents/${documentId}`);
    }
  },

  async requestDeletion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    reason: string
  ): Promise<DocumentRecord> {
    try {
      await updateDoc(doc(db, 'documents', documentId), {
        status: 'deletion_requested',
        deletionRequestedAt: serverTimestamp(),
        deletionRequestedBy: actor.uid,
        deletionReason: reason.trim(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor,
        action: 'document.deletion_request',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        afterSnapshot: { status: 'deletion_requested', deletionReason: reason.trim() },
      });
      const snap = await getDoc(doc(db, 'documents', documentId));
      return mapDocRecord(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documents/${documentId}`);
    }
  },

  async decideDeletion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    decision: DeletionDecision,
    note: string
  ): Promise<DocumentRecord> {
    const nextStatus = decision === 'approved' ? 'archived' : 'active';
    try {
      await updateDoc(doc(db, 'documents', documentId), {
        status: nextStatus,
        deletionDecision: decision,
        deletionDecisionAt: serverTimestamp(),
        deletionDecisionBy: actor.uid,
        deletionDecisionNote: note.trim(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        actor,
        action: decision === 'approved' ? 'document.deletion_approve' : 'document.deletion_reject',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        afterSnapshot: { status: nextStatus, deletionDecision: decision, deletionDecisionNote: note.trim() },
      });
      const snap = await getDoc(doc(db, 'documents', documentId));
      return mapDocRecord(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documents/${documentId}`);
    }
  },

  async getConfig(): Promise<{ config: SystemConfig; modules: OperationalModule[] }> {
    try {
      const snap = await getDoc(doc(db, 'system_config', 'CGK'));
      const d = snap.exists() ? snap.data() : {};
      return {
        config: {
          pilotAirport: PILOT_AIRPORT,
          multiAirportEnabled: Boolean(d.multiAirportEnabled ?? false),
          maxUploadSizeBytes: Number(d.maxUploadSizeBytes ?? 10 * 1024 * 1024),
          allowedExtensions: Array.isArray(d.allowedExtensions) ? d.allowedExtensions : DEFAULT_ALLOWED_EXTS,
          allowedMimeTypes: Array.isArray(d.allowedMimeTypes) ? d.allowedMimeTypes : DEFAULT_ALLOWED_MIMES,
          sessionTtlMinutes: Number(d.sessionTtlMinutes ?? 480),
          requireEmailVerification: Boolean(d.requireEmailVerification ?? true),
          requireAllowlist: Boolean(d.requireAllowlist ?? true),
          malwareScanningEnabled: Boolean(d.malwareScanningEnabled ?? false),
          smtpDeliveryEnabled: Boolean(d.smtpDeliveryEnabled ?? false),
          persistenceMode: 'firebase',
          updatedAt: d.updatedAt ? tsToIso(d.updatedAt) : new Date().toISOString(),
          updatedBy: String(d.updatedBy ?? 'system'),
        },
        modules: SYSTEM_MODULES,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'system_config/CGK');
    }
  },

  async updateConfig(
    actor: AuthenticatedPrincipal,
    input: {
      maxUploadSizeBytes: number;
      sessionTtlMinutes: number;
      requireEmailVerification: boolean;
      requireAllowlist: boolean;
    }
  ): Promise<SystemConfig> {
    try {
      await setDoc(
        doc(db, 'system_config', 'CGK'),
        {
          airportCode: 'CGK',
          maxUploadSizeBytes: input.maxUploadSizeBytes,
          sessionTtlMinutes: input.sessionTtlMinutes,
          requireEmailVerification: input.requireEmailVerification,
          requireAllowlist: input.requireAllowlist,
          malwareScanningEnabled: false,
          smtpDeliveryEnabled: false,
          multiAirportEnabled: false,
          allowedExtensions: DEFAULT_ALLOWED_EXTS,
          allowedMimeTypes: DEFAULT_ALLOWED_MIMES,
          updatedAt: serverTimestamp(),
          updatedBy: actor.uid,
        },
        { merge: true }
      );
      await recordAuditLog({
        actor,
        action: 'config.update',
        resourceType: 'system_config',
        resourceId: 'CGK',
        result: 'SUCCESS',
        afterSnapshot: { ...input },
      });
      return (await this.getConfig()).config;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'system_config/CGK');
    }
  },

  // ---- MANAJEMEN LATIHAN DARURAT ----

  async listScenarios(filters: {
    search?: string;
    category?: string;
    level?: string;
    status?: string;
  }): Promise<AepScenario[]> {
    try {
      const q = query(
        collection(db, 'aep_scenarios'),
        where('airportCode', '==', 'CGK'),
        limit(200)
      );
      const snap = await getDocs(q);
      const s = filters.search?.trim().toLowerCase() ?? '';
      return snap.docs
        .map((d) => mapScenarioDoc(d.data()))
        .filter((sc) => {
          if (filters.category && sc.category !== filters.category) return false;
          if (filters.level && sc.level !== filters.level) return false;
          if (filters.status && sc.status !== filters.status) return false;
          if (s) {
            const hay = `${sc.code} ${sc.title} ${sc.location} ${sc.objective} ${sc.requiredUnits.join(' ')}`.toLowerCase();
            if (!hay.includes(s)) return false;
          }
          return true;
        })
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'aep_scenarios');
    }
  },

  async createScenario(
    actor: AuthenticatedPrincipal,
    input: {
      code: string;
      title: string;
      category: AepScenarioCategory;
      level: AepScenarioLevel;
      location: string;
      objective: string;
      procedures?: string;
      requiredUnits?: string[];
      durationMinutes: number;
      status?: AepScenarioStatus;
    }
  ): Promise<AepScenario> {
    const scenarioId = makeId('aep');
    const path = `aep_scenarios/${scenarioId}`;
    const payload = {
      scenarioId,
      airportCode: 'CGK',
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      category: input.category,
      level: input.level,
      location: input.location.trim(),
      objective: input.objective.trim(),
      procedures: (input.procedures ?? '').trim(),
      requiredUnits: normalizeUnits(input.requiredUnits),
      durationMinutes: Math.round(input.durationMinutes),
      status: input.status ?? 'aktif',
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'aep_scenarios', scenarioId), payload);
      await recordAuditLog({
        actor,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario',
        resourceId: scenarioId,
        result: 'SUCCESS',
        afterSnapshot: { code: payload.code, title: payload.title, category: payload.category, status: payload.status },
      });
      const snap = await getDoc(doc(db, 'aep_scenarios', scenarioId));
      return mapScenarioDoc(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateScenario(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    input: {
      code?: string;
      title?: string;
      category?: AepScenarioCategory;
      level?: AepScenarioLevel;
      location?: string;
      objective?: string;
      procedures?: string;
      requiredUnits?: string[];
      durationMinutes?: number;
      status?: AepScenarioStatus;
    }
  ): Promise<AepScenario> {
    const path = `aep_scenarios/${scenarioId}`;
    try {
      const beforeSnap = await getDoc(doc(db, 'aep_scenarios', scenarioId));
      if (!beforeSnap.exists()) throw new Error('Skenario AEP tidak ditemukan.');
      const before = mapScenarioDoc(beforeSnap.data());
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.code !== undefined) patch.code = input.code.trim().toUpperCase();
      if (input.title !== undefined) patch.title = input.title.trim();
      if (input.category !== undefined) patch.category = input.category;
      if (input.level !== undefined) patch.level = input.level;
      if (input.location !== undefined) patch.location = input.location.trim();
      if (input.objective !== undefined) patch.objective = input.objective.trim();
      if (input.procedures !== undefined) patch.procedures = input.procedures.trim();
      if (input.requiredUnits !== undefined) patch.requiredUnits = normalizeUnits(input.requiredUnits);
      if (input.durationMinutes !== undefined) patch.durationMinutes = Math.round(input.durationMinutes);
      if (input.status !== undefined) patch.status = input.status;

      await updateDoc(doc(db, 'aep_scenarios', scenarioId), patch);
      const isStatusOnly =
        input.status !== undefined && input.status !== before.status && Object.keys(input).length === 1;
      await recordAuditLog({
        actor,
        action: isStatusOnly ? 'exercise.scenario_status' : 'exercise.scenario_update',
        resourceType: 'aep_scenario',
        resourceId: scenarioId,
        result: 'SUCCESS',
        beforeSnapshot: { code: before.code, title: before.title, status: before.status },
        afterSnapshot: {
          code: (patch.code as string) ?? before.code,
          title: (patch.title as string) ?? before.title,
          status: (patch.status as string) ?? before.status,
        },
      });
      const afterSnap = await getDoc(doc(db, 'aep_scenarios', scenarioId));
      return mapScenarioDoc(afterSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async listExercises(filters: {
    search?: string;
    status?: string;
    exerciseType?: string;
    scenarioId?: string;
  }): Promise<ExerciseRecord[]> {
    try {
      const q = query(
        collection(db, 'exercises'),
        where('airportCode', '==', 'CGK'),
        limit(200)
      );
      const snap = await getDocs(q);
      const s = filters.search?.trim().toLowerCase() ?? '';
      return snap.docs
        .map((d) => mapExerciseDoc(d.data()))
        .filter((ex) => {
          if (filters.status && ex.status !== filters.status) return false;
          if (filters.exerciseType && ex.exerciseType !== filters.exerciseType) return false;
          if (filters.scenarioId && ex.scenarioId !== filters.scenarioId) return false;
          if (s) {
            const hay = `${ex.title} ${ex.scenarioCode} ${ex.scenarioTitle} ${ex.location} ${ex.commanderName} ${ex.shiftUnit}`.toLowerCase();
            if (!hay.includes(s)) return false;
          }
          return true;
        })
        .sort((a, b) => {
          const cmp = b.scheduledDate.localeCompare(a.scheduledDate);
          if (cmp !== 0) return cmp;
          return b.startTime.localeCompare(a.startTime);
        });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'exercises');
    }
  },

  async getExercise(exerciseId: string): Promise<ExerciseRecord> {
    try {
      const snap = await getDoc(doc(db, 'exercises', exerciseId));
      if (!snap.exists()) throw new Error('Jadwal latihan tidak ditemukan.');
      return mapExerciseDoc(snap.data());
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `exercises/${exerciseId}`);
    }
  },

  async createExercise(
    actor: AuthenticatedPrincipal,
    input: {
      title: string;
      scenarioId: string;
      exerciseType?: AepScenarioLevel;
      scheduledDate: string;
      startTime: string;
      endTime: string;
      location: string;
      commanderName: string;
      shiftUnit: string;
      targetParticipants: number;
      notes?: string;
    }
  ): Promise<ExerciseRecord> {
    const scenarioSnap = await getDoc(doc(db, 'aep_scenarios', input.scenarioId));
    if (!scenarioSnap.exists()) throw new Error('Skenario AEP acuan tidak ditemukan.');
    const scenario = mapScenarioDoc(scenarioSnap.data());
    if (scenario.status === 'diarsipkan') {
      throw new Error('Skenario AEP sudah diarsipkan dan tidak dapat digunakan untuk jadwal baru.');
    }
    if (input.endTime <= input.startTime) {
      throw new Error('Waktu selesai latihan harus lebih lambat daripada waktu mulai.');
    }

    const exerciseId = makeId('exc');
    const path = `exercises/${exerciseId}`;
    const payload = {
      exerciseId,
      airportCode: 'CGK',
      title: input.title.trim(),
      scenarioId: scenario.scenarioId,
      scenarioCode: scenario.code,
      scenarioTitle: scenario.title,
      exerciseType: input.exerciseType ?? scenario.level,
      scheduledDate: input.scheduledDate,
      startTime: input.startTime,
      endTime: input.endTime,
      location: input.location.trim(),
      commanderName: input.commanderName.trim(),
      shiftUnit: input.shiftUnit.trim(),
      targetParticipants: Math.round(input.targetParticipants),
      notes: (input.notes ?? '').trim(),
      status: 'terjadwal' as ExerciseStatus,
      totalPresent: 0,
      totalExcused: 0,
      totalAbsent: 0,
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const batch = writeBatch(db);
      const auditDoc = buildAuditDoc({
        actor,
        action: 'exercise.schedule_create',
        resourceType: 'exercise',
        resourceId: exerciseId,
        result: 'SUCCESS',
        afterSnapshot: {
          title: payload.title,
          scenarioCode: payload.scenarioCode,
          scheduledDate: payload.scheduledDate,
          status: payload.status,
        },
      });
      batch.set(doc(db, 'exercises', exerciseId), payload);
      batch.set(auditDoc.ref, auditDoc.data);
      await batch.commit();
      const snap = await getDoc(doc(db, 'exercises', exerciseId));
      return mapExerciseDoc(snap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateExercise(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    input: {
      title?: string;
      scenarioId?: string;
      exerciseType?: AepScenarioLevel;
      scheduledDate?: string;
      startTime?: string;
      endTime?: string;
      location?: string;
      commanderName?: string;
      shiftUnit?: string;
      targetParticipants?: number;
      notes?: string;
      status?: ExerciseStatus;
    }
  ): Promise<ExerciseRecord> {
    const path = `exercises/${exerciseId}`;
    try {
      const beforeSnap = await getDoc(doc(db, 'exercises', exerciseId));
      if (!beforeSnap.exists()) throw new Error('Jadwal latihan tidak ditemukan.');
      const before = mapExerciseDoc(beforeSnap.data());
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };

      if (input.scenarioId !== undefined && input.scenarioId !== before.scenarioId) {
        const scenarioSnap = await getDoc(doc(db, 'aep_scenarios', input.scenarioId));
        if (!scenarioSnap.exists()) throw new Error('Skenario AEP acuan tidak ditemukan.');
        const scenario = mapScenarioDoc(scenarioSnap.data());
        patch.scenarioId = scenario.scenarioId;
        patch.scenarioCode = scenario.code;
        patch.scenarioTitle = scenario.title;
      }
      if (input.title !== undefined) patch.title = input.title.trim();
      if (input.exerciseType !== undefined) patch.exerciseType = input.exerciseType;
      if (input.scheduledDate !== undefined) patch.scheduledDate = input.scheduledDate;
      const nextStartTime = input.startTime ?? before.startTime;
      const nextEndTime = input.endTime ?? before.endTime;
      if (nextEndTime <= nextStartTime) {
        throw new Error('Waktu selesai latihan harus lebih lambat daripada waktu mulai.');
      }
      if (input.startTime !== undefined) patch.startTime = input.startTime;
      if (input.endTime !== undefined) patch.endTime = input.endTime;
      if (input.location !== undefined) patch.location = input.location.trim();
      if (input.commanderName !== undefined) patch.commanderName = input.commanderName.trim();
      if (input.shiftUnit !== undefined) patch.shiftUnit = input.shiftUnit.trim();
      if (input.targetParticipants !== undefined) patch.targetParticipants = Math.round(input.targetParticipants);
      if (input.notes !== undefined) patch.notes = input.notes.trim();
      if (input.status !== undefined && input.status !== before.status) {
        const allowedTransitions: Record<ExerciseStatus, ExerciseStatus[]> = {
          terjadwal: ['berlangsung', 'dibatalkan'],
          berlangsung: ['selesai', 'dibatalkan'],
          selesai: [],
          dibatalkan: [],
        };
        if (!allowedTransitions[before.status].includes(input.status)) {
          throw new Error(
            `Perubahan status latihan dari "${exerciseStatusLabel(before.status)}" ke "${exerciseStatusLabel(input.status)}" tidak diizinkan.`
          );
        }
        patch.status = input.status;
      }

      const isStatusOnly =
        input.status !== undefined && input.status !== before.status && Object.keys(input).length === 1;
      const batch = writeBatch(db);
      const auditDoc = buildAuditDoc({
        actor,
        action: isStatusOnly ? 'exercise.status_change' : 'exercise.schedule_update',
        resourceType: 'exercise',
        resourceId: exerciseId,
        result: 'SUCCESS',
        beforeSnapshot: { title: before.title, scheduledDate: before.scheduledDate, status: before.status },
        afterSnapshot: {
          title: (patch.title as string) ?? before.title,
          scheduledDate: (patch.scheduledDate as string) ?? before.scheduledDate,
          status: (patch.status as string) ?? before.status,
        },
      });
      batch.update(doc(db, 'exercises', exerciseId), patch);
      batch.set(auditDoc.ref, auditDoc.data);
      await batch.commit();
      const afterSnap = await getDoc(doc(db, 'exercises', exerciseId));
      return mapExerciseDoc(afterSnap.data()!);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async listAttendance(
    exerciseId: string,
    filters: { search?: string; status?: string } = {}
  ): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, 'exercises', exerciseId, 'attendance'),
        where('airportCode', '==', 'CGK'),
        limit(500)
      );
      const snap = await getDocs(q);
      const s = filters.search?.trim().toLowerCase() ?? '';
      return snap.docs
        .map((d) => mapAttendanceDoc(d.data()))
        .filter((r) => {
          if (filters.status && r.status !== filters.status) return false;
          if (s) {
            const hay = `${r.personnelName} ${r.nip} ${r.unitPosition} ${r.shift}`.toLowerCase();
            if (!hay.includes(s)) return false;
          }
          return true;
        })
        .sort((a, b) => a.personnelName.localeCompare(b.personnelName));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `exercises/${exerciseId}/attendance`);
    }
  },

  async recordAttendance(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    input: {
      personnelName: string;
      nip?: string;
      unitPosition: string;
      shift: string;
      status: AttendanceStatus;
      checkInTime?: string;
      notes?: string;
    }
  ): Promise<{ exercise: ExerciseRecord; attendance: AttendanceRecord }> {
    const parentRef = doc(db, 'exercises', exerciseId);
    const attendanceId = makeId('att');
    const attRef = doc(db, 'exercises', exerciseId, 'attendance', attendanceId);
    const bucket = attendanceBucket(input.status);
    let nextPresent = 0;

    try {
      await runTransaction(db, async (tx) => {
        const parentSnap = await tx.get(parentRef);
        if (!parentSnap.exists()) throw new Error('Jadwal latihan tidak ditemukan.');
        const parent = mapExerciseDoc(parentSnap.data());
        if (parent.status === 'dibatalkan') {
          throw new Error('Tidak dapat mencatat kehadiran pada jadwal latihan yang dibatalkan.');
        }

        nextPresent = parent.totalPresent + (bucket === 'present' ? 1 : 0);
        const nextExcused = parent.totalExcused + (bucket === 'excused' ? 1 : 0);
        const nextAbsent = parent.totalAbsent + (bucket === 'absent' ? 1 : 0);

        tx.set(attRef, {
          attendanceId,
          exerciseId,
          airportCode: 'CGK',
          personnelName: input.personnelName.trim(),
          nip: (input.nip ?? '').trim(),
          unitPosition: input.unitPosition.trim(),
          shift: input.shift.trim(),
          status: input.status,
          checkInTime: (input.checkInTime ?? '').trim(),
          notes: (input.notes ?? '').trim(),
          recordedByUid: actor.uid,
          recordedByName: actor.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(parentRef, {
          totalPresent: nextPresent,
          totalExcused: nextExcused,
          totalAbsent: nextAbsent,
          updatedAt: serverTimestamp(),
        });
        const auditDoc = buildAuditDoc({
          actor,
          action: 'exercise.attendance_record',
          resourceType: 'exercise_attendance',
          resourceId: attendanceId,
          result: 'SUCCESS',
          afterSnapshot: {
            exerciseId,
            personnelName: input.personnelName.trim(),
            status: input.status,
            totalPresent: nextPresent,
          },
        });
        tx.set(auditDoc.ref, auditDoc.data);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `exercises/${exerciseId}/attendance/${attendanceId}`);
    }

    const [exSnap, attSnap] = await Promise.all([getDoc(parentRef), getDoc(attRef)]);
    return {
      exercise: mapExerciseDoc(exSnap.data()!),
      attendance: mapAttendanceDoc(attSnap.data()!),
    };
  },

  async updateAttendance(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    attendanceId: string,
    input: {
      personnelName?: string;
      nip?: string;
      unitPosition?: string;
      shift?: string;
      status?: AttendanceStatus;
      checkInTime?: string;
      notes?: string;
    }
  ): Promise<{ exercise: ExerciseRecord; attendance: AttendanceRecord }> {
    const parentRef = doc(db, 'exercises', exerciseId);
    const attRef = doc(db, 'exercises', exerciseId, 'attendance', attendanceId);
    let beforeName = '';
    let beforeStatus: AttendanceStatus = 'hadir';
    let nextStatus: AttendanceStatus = input.status ?? 'hadir';
    let nextPresent = 0;

    try {
      await runTransaction(db, async (tx) => {
        const [parentSnap, attSnap] = await Promise.all([tx.get(parentRef), tx.get(attRef)]);
        if (!parentSnap.exists()) throw new Error('Jadwal latihan tidak ditemukan.');
        if (!attSnap.exists()) throw new Error('Data kehadiran personel tidak ditemukan.');

        const parent = mapExerciseDoc(parentSnap.data());
        if (parent.status === 'dibatalkan') {
          throw new Error('Tidak dapat mengubah kehadiran pada jadwal latihan yang dibatalkan.');
        }
        const before = mapAttendanceDoc(attSnap.data());
        beforeName = before.personnelName;
        beforeStatus = before.status;

        const attPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (input.personnelName !== undefined) attPatch.personnelName = input.personnelName.trim();
        if (input.nip !== undefined) attPatch.nip = input.nip.trim();
        if (input.unitPosition !== undefined) attPatch.unitPosition = input.unitPosition.trim();
        if (input.shift !== undefined) attPatch.shift = input.shift.trim();
        if (input.status !== undefined) attPatch.status = input.status;
        if (input.checkInTime !== undefined) attPatch.checkInTime = input.checkInTime.trim();
        if (input.notes !== undefined) attPatch.notes = input.notes.trim();

        nextPresent = parent.totalPresent;
        let nextExcused = parent.totalExcused;
        let nextAbsent = parent.totalAbsent;
        nextStatus = input.status ?? before.status;
        const prevBucket = attendanceBucket(before.status);
        const nextBucket = attendanceBucket(nextStatus);

        tx.update(attRef, attPatch);
        if (prevBucket !== nextBucket) {
          if (prevBucket === 'present') nextPresent = Math.max(0, nextPresent - 1);
          else if (prevBucket === 'excused') nextExcused = Math.max(0, nextExcused - 1);
          else nextAbsent = Math.max(0, nextAbsent - 1);

          if (nextBucket === 'present') nextPresent += 1;
          else if (nextBucket === 'excused') nextExcused += 1;
          else nextAbsent += 1;

          tx.update(parentRef, {
            totalPresent: nextPresent,
            totalExcused: nextExcused,
            totalAbsent: nextAbsent,
            updatedAt: serverTimestamp(),
          });
        }
        const auditDoc = buildAuditDoc({
          actor,
          action: 'exercise.attendance_update',
          resourceType: 'exercise_attendance',
          resourceId: attendanceId,
          result: 'SUCCESS',
          beforeSnapshot: { personnelName: beforeName, status: beforeStatus },
          afterSnapshot: {
            personnelName: input.personnelName?.trim() ?? beforeName,
            status: nextStatus,
            totalPresent: nextPresent,
          },
        });
        tx.set(auditDoc.ref, auditDoc.data);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `exercises/${exerciseId}/attendance/${attendanceId}`);
    }

    const [freshExSnap, freshAttSnap] = await Promise.all([getDoc(parentRef), getDoc(attRef)]);
    return {
      exercise: mapExerciseDoc(freshExSnap.data()!),
      attendance: mapAttendanceDoc(freshAttSnap.data()!),
    };
  },

  async exportAttendanceCsv(exerciseId: string, actor?: AuthenticatedPrincipal): Promise<Blob> {
    const [exercise, items] = await Promise.all([
      this.getExercise(exerciseId),
      this.listAttendance(exerciseId),
    ]);
    const headers = [
      'Latihan',
      'Kode Skenario',
      'Tanggal',
      'Status Latihan',
      'Nama Personel',
      'NIP',
      'Unit / Jabatan',
      'Shift / Regu',
      'Status Kehadiran',
      'Jam Hadir',
      'Catatan',
      'Dicatat Oleh',
    ];
    const lines = [headers.join(',')];
    for (const r of items) {
      lines.push(
        [
          escapeCsvCell(exercise.title),
          escapeCsvCell(exercise.scenarioCode),
          escapeCsvCell(exercise.scheduledDate),
          escapeCsvCell(exerciseStatusLabel(exercise.status)),
          escapeCsvCell(r.personnelName),
          escapeCsvCell(r.nip),
          escapeCsvCell(r.unitPosition),
          escapeCsvCell(r.shift),
          escapeCsvCell(attendanceStatusLabel(r.status)),
          escapeCsvCell(r.checkInTime),
          escapeCsvCell(r.notes),
          escapeCsvCell(r.recordedByName),
        ].join(',')
      );
    }
    if (actor) {
      await recordAuditLog({
        actor,
        action: 'exercise.attendance_export',
        resourceType: 'exercise',
        resourceId: exerciseId,
        result: 'SUCCESS',
        metadata: { rowCount: items.length, scenarioCode: exercise.scenarioCode },
      }).catch(() => undefined);
    }
    return new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  },
};
