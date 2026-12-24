import type {
  AepScenario,
  AepScenarioCategory,
  AepScenarioLevel,
  AepScenarioStatus,
  AirportIdentity,
  ApiErrorPayload,
  AttendanceRecord,
  AttendanceStatus,
  AuditEvent,
  AuthenticatedPrincipal,
  DashboardSummary,
  DeletionDecision,
  DocumentRecord,
  DocumentVersion,
  ExerciseRecord,
  ExerciseStatus,
  OperationalModule,
  PaginatedResponse,
  Permission,
  RoleCode,
  RoleDefinition,
  SystemConfig,
  UserRecord,
} from '../../shared/types.ts';

let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(_token: string | null): void {
  // No-op: browser sessions use pure HttpOnly cookies only.
}

export function getAuthToken(): string | null {
  return null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function triggerUnauthorized(): void {
  unauthorizedHandler?.();
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly correlationId: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    correlationId: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { skipUnauthorizedCallback?: boolean } = {}
): Promise<T> {
  const { skipUnauthorizedCallback, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);
  headers.set('X-Requested-With', 'ARFF-GOMS-Web');
  if (!(rest.body instanceof FormData) && rest.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...rest,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      payload = null;
    }

    const code = payload?.error?.code ?? 'REQUEST_FAILED';
    const message = payload?.error?.message ?? `Permintaan gagal (HTTP ${response.status}).`;
    const correlationId =
      payload?.error?.correlationId ?? response.headers.get('x-correlation-id') ?? '';

    if (response.status === 401 && !skipUnauthorizedCallback) {
      unauthorizedHandler?.();
    }

    throw new ApiClientError(response.status, code, message, correlationId, payload?.error?.details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export interface AuthStatusResponse {
  airport: AirportIdentity;
  bootstrapRequired: boolean;
  envAdminConfigured: boolean;
  persistenceMode: SystemConfig['persistenceMode'];
  smtpDeliveryEnabled: boolean;
}

export const api = {
  auth: {
    status: () => request<AuthStatusResponse>('/api/auth/status', { skipUnauthorizedCallback: true }),
    bootstrap: (body: {
      idToken?: string;
      displayName?: string;
      position?: string;
      password?: string;
    }) => {
      const { idToken, ...restBody } = body;
      const headers: Record<string, string> = {};
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
      return request<{ expiresAt: number; user: AuthenticatedPrincipal }>(
        '/api/auth/bootstrap',
        { method: 'POST', headers, body: JSON.stringify(restBody), skipUnauthorizedCallback: true }
      );
    },
    login: (body: { email: string; password: string }) =>
      request<{ expiresAt: number; user: AuthenticatedPrincipal }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify(body), skipUnauthorizedCallback: true }
      ),
    firebaseSession: (idToken: string) =>
      request<{
        user: AuthenticatedPrincipal;
        expiresAt: number;
        persistenceMode: SystemConfig['persistenceMode'];
      }>('/api/auth/firebase-session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({}),
        skipUnauthorizedCallback: true,
      }),
    logout: () =>
      request<{ success: boolean }>('/api/auth/logout', {
        method: 'POST',
        skipUnauthorizedCallback: true,
      }),
    me: () =>
      request<{ user: AuthenticatedPrincipal }>('/api/auth/me', {
        skipUnauthorizedCallback: true,
      }),
    requestPasswordReset: (email: string) =>
      request<{ accepted: boolean; smtpDeliveryEnabled: boolean; message: string }>(
        '/api/auth/password-reset-request',
        { method: 'POST', body: JSON.stringify({ email }), skipUnauthorizedCallback: true }
      ),
  },
  system: {
    dashboard: () => request<DashboardSummary>('/api/system/dashboard'),
    getConfig: () => request<{ config: SystemConfig; modules: OperationalModule[] }>('/api/system/config'),
    updateConfig: (body: {
      maxUploadSizeBytes?: number;
      sessionTtlMinutes?: number;
      requireEmailVerification?: boolean;
      requireAllowlist?: boolean;
    }) =>
      request<{ config: SystemConfig }>('/api/system/config', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    persistenceStatus: () =>
      request<{
        mode: SystemConfig['persistenceMode'];
        firestoreConnected: boolean;
        projectId: string | null;
        databaseId: string | null;
        reason: 'ok' | 'config_missing' | 'iam_permission_denied' | 'error';
        message: string;
        lastHydratedAt: string | null;
        hydratedCounts: Record<string, number>;
      }>('/api/system/persistence-status'),
  },
  rbac: {
    roles: () =>
      request<{
        roles: RoleDefinition[];
        permissions: { code: Permission; label: string; group: string }[];
      }>('/api/rbac/roles'),
  },
  users: {
    list: (filters: { search?: string; role?: string; status?: string; allowlisted?: string }) =>
      request<{ items: UserRecord[]; total: number }>(`/api/users${buildQuery(filters)}`),
    get: (uid: string) =>
      request<{ user: UserRecord; recentActivityCount: number }>(
        `/api/users/${encodeURIComponent(uid)}`
      ),
    create: (body: {
      displayName: string;
      email: string;
      department: string;
      position: string;
      role: RoleCode;
      password: string;
      emailVerified: boolean;
      allowlisted: boolean;
    }) => request<{ user: UserRecord }>('/api/users', { method: 'POST', body: JSON.stringify(body) }),
    update: (
      uid: string,
      body: {
        displayName?: string;
        department?: string;
        position?: string;
        emailVerified?: boolean;
        allowlisted?: boolean;
      }
    ) =>
      request<{ user: UserRecord }>(`/api/users/${encodeURIComponent(uid)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    assignRole: (uid: string, role: RoleCode) =>
      request<{ user: UserRecord }>(`/api/users/${encodeURIComponent(uid)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    setStatus: (uid: string, accountStatus: 'active' | 'suspended', reason?: string) =>
      request<{ user: UserRecord }>(`/api/users/${encodeURIComponent(uid)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus, reason }),
      }),
    resetPassword: (uid: string, newPassword: string) =>
      request<{ success: boolean }>(`/api/users/${encodeURIComponent(uid)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),
  },
  audit: {
    list: (filters: {
      dateFrom?: string;
      dateTo?: string;
      actorUid?: string;
      action?: string;
      resourceType?: string;
      result?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    }) => request<PaginatedResponse<AuditEvent>>(`/api/audit${buildQuery(filters)}`),
    get: (eventId: string) =>
      request<{ event: AuditEvent }>(`/api/audit/${encodeURIComponent(eventId)}`),
    exportCsv: async (filters: Record<string, string | undefined>): Promise<Blob> => {
      const headers = new Headers({ 'X-Requested-With': 'ARFF-GOMS-Web' });
      const res = await fetch(`/api/audit/export${buildQuery(filters)}`, {
        headers,
        credentials: 'include',
      });
      if (!res.ok) {
        throw new ApiClientError(res.status, 'EXPORT_FAILED', 'Gagal mengekspor jejak audit.', '');
      }
      return res.blob();
    },
  },
  documents: {
    list: (filters: { search?: string; documentType?: string; moduleCode?: string; status?: string }) =>
      request<{ items: DocumentRecord[]; total: number }>(`/api/documents${buildQuery(filters)}`),
    get: (documentId: string) =>
      request<{ document: DocumentRecord }>(`/api/documents/${encodeURIComponent(documentId)}`),
    upload: (formData: FormData) =>
      request<{ document: DocumentRecord }>('/api/documents', { method: 'POST', body: formData }),
    update: (
      documentId: string,
      body: {
        documentName?: string;
        documentType?: string;
        moduleCode?: string;
        version?: string;
        description?: string;
      }
    ) =>
      request<{ document: DocumentRecord }>(`/api/documents/${encodeURIComponent(documentId)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    listVersions: (documentId: string) =>
      request<{ items: DocumentVersion[]; total: number }>(
        `/api/documents/${encodeURIComponent(documentId)}/versions`
      ),
    uploadVersion: (documentId: string, formData: FormData) =>
      request<{ document: DocumentRecord; version: DocumentVersion }>(
        `/api/documents/${encodeURIComponent(documentId)}/versions`,
        { method: 'POST', body: formData }
      ),
    fetchVersionBlob: async (
      documentId: string,
      versionId: string,
      inline = false
    ): Promise<{ blob: Blob; contentType: string }> => {
      const headers = new Headers({ 'X-Requested-With': 'ARFF-GOMS-Web' });
      const res = await fetch(
        `/api/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}/download${inline ? '?inline=true' : ''}`,
        { headers, credentials: 'include' }
      );
      if (!res.ok) {
        throw new ApiClientError(res.status, 'DOWNLOAD_FAILED', 'Gagal mengunduh versi dokumen.', '');
      }
      return {
        blob: await res.blob(),
        contentType: res.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
    fetchBlob: async (
      documentId: string,
      inline = false
    ): Promise<{ blob: Blob; contentType: string }> => {
      const headers = new Headers({ 'X-Requested-With': 'ARFF-GOMS-Web' });
      const res = await fetch(
        `/api/documents/${encodeURIComponent(documentId)}/download${inline ? '?inline=true' : ''}`,
        { headers, credentials: 'include' }
      );
      if (!res.ok) {
        let message = 'Gagal mengunduh dokumen.';
        try {
          const err = (await res.json()) as ApiErrorPayload;
          message = err.error.message;
        } catch {
          // ignore
        }
        throw new ApiClientError(res.status, 'DOWNLOAD_FAILED', message, '');
      }
      return {
        blob: await res.blob(),
        contentType: res.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
    requestDeletion: (documentId: string, reason: string) =>
      request<{ document: DocumentRecord }>(
        `/api/documents/${encodeURIComponent(documentId)}/deletion-request`,
        { method: 'POST', body: JSON.stringify({ reason }) }
      ),
    decideDeletion: (documentId: string, decision: DeletionDecision, note: string) =>
      request<{ document: DocumentRecord }>(
        `/api/documents/${encodeURIComponent(documentId)}/deletion-decision`,
        { method: 'POST', body: JSON.stringify({ decision, note }) }
      ),
  },
  exercises: {
    listScenarios: (filters: { search?: string; category?: string; level?: string; status?: string }) =>
      request<{ items: AepScenario[]; total: number }>(
        `/api/exercises/scenarios${buildQuery(filters)}`
      ),
    createScenario: (body: {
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
    }) =>
      request<{ scenario: AepScenario }>('/api/exercises/scenarios', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateScenario: (
      scenarioId: string,
      body: {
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
    ) =>
      request<{ scenario: AepScenario }>(
        `/api/exercises/scenarios/${encodeURIComponent(scenarioId)}`,
        { method: 'PATCH', body: JSON.stringify(body) }
      ),
    listExercises: (filters: { search?: string; status?: string; exerciseType?: string; scenarioId?: string }) =>
      request<{ items: ExerciseRecord[]; total: number }>(`/api/exercises${buildQuery(filters)}`),
    getExercise: (exerciseId: string) =>
      request<{ exercise: ExerciseRecord }>(`/api/exercises/${encodeURIComponent(exerciseId)}`),
    createExercise: (body: {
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
    }) =>
      request<{ exercise: ExerciseRecord }>('/api/exercises', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateExercise: (
      exerciseId: string,
      body: {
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
    ) =>
      request<{ exercise: ExerciseRecord }>(`/api/exercises/${encodeURIComponent(exerciseId)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    listAttendance: (exerciseId: string, filters: { search?: string; status?: string } = {}) =>
      request<{ items: AttendanceRecord[]; total: number }>(
        `/api/exercises/${encodeURIComponent(exerciseId)}/attendance${buildQuery(filters)}`
      ),
    recordAttendance: (
      exerciseId: string,
      body: {
        personnelName: string;
        nip?: string;
        unitPosition: string;
        shift: string;
        status: AttendanceStatus;
        checkInTime?: string;
        notes?: string;
      }
    ) =>
      request<{ exercise: ExerciseRecord; attendance: AttendanceRecord }>(
        `/api/exercises/${encodeURIComponent(exerciseId)}/attendance`,
        { method: 'POST', body: JSON.stringify(body) }
      ),
    updateAttendance: (
      exerciseId: string,
      attendanceId: string,
      body: {
        personnelName?: string;
        nip?: string;
        unitPosition?: string;
        shift?: string;
        status?: AttendanceStatus;
        checkInTime?: string;
        notes?: string;
      }
    ) =>
      request<{ exercise: ExerciseRecord; attendance: AttendanceRecord }>(
        `/api/exercises/${encodeURIComponent(exerciseId)}/attendance/${encodeURIComponent(attendanceId)}`,
        { method: 'PATCH', body: JSON.stringify(body) }
      ),
    exportAttendanceCsv: async (exerciseId: string): Promise<Blob> => {
      const headers = new Headers({ 'X-Requested-With': 'ARFF-GOMS-Web' });
      const res = await fetch(
        `/api/exercises/${encodeURIComponent(exerciseId)}/attendance/export`,
        { headers, credentials: 'include' }
      );
      if (!res.ok) {
        throw new ApiClientError(res.status, 'EXPORT_FAILED', 'Gagal mengekspor daftar kehadiran.', '');
      }
      return res.blob();
    },
  },
};
