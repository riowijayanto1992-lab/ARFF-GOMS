import crypto from 'node:crypto';
import type {
  AuditAction,
  AuditEvent,
  AuditResult,
  AuthenticatedPrincipal,
  PaginatedResponse,
} from '../../shared/types.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError, escapeCsvCell, sanitizeForAudit } from '../security/sanitize.ts';
import { PILOT_AIRPORT } from '../config.ts';

export interface RecordAuditInput {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  airportCode?: string;
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  result: AuditResult;
  correlationId: string;
  metadata?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  afterSnapshot?: Record<string, unknown> | null;
  idempotencyKey?: string;
  mandatory?: boolean;
}

export interface AuditQueryFilters {
  dateFrom?: string;
  dateTo?: string;
  actorUid?: string;
  action?: string;
  resourceType?: string;
  result?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export class AuditService {
  private readonly store: MemoryStore;

  constructor(store: MemoryStore) {
    this.store = store;
  }

  public record(input: RecordAuditInput): AuditEvent {
    const key =
      input.idempotencyKey ??
      `${input.correlationId}:${input.action}:${input.resourceType}:${input.resourceId}:${input.result}`;

    if (this.store.auditIdempotencyKeys.has(key)) {
      const existing = this.store.auditEvents.find(
        (ev) =>
          ev.correlationId === input.correlationId &&
          ev.action === input.action &&
          ev.resourceId === input.resourceId &&
          ev.result === input.result
      );
      if (existing) {
        return deepClone(existing);
      }
    }

    if (this.store.faults.failNextAuditWrite) {
      this.store.faults.failNextAuditWrite = false;
      if (input.mandatory !== false) {
        throw new AppError(
          500,
          'AUDIT_WRITE_FAILED',
          'Pencatatan audit wajib gagal. Transaksi dibatalkan untuk menjaga integritas tata kelola.'
        );
      }
    }

    const event: AuditEvent = Object.freeze({
      eventId: `aud_${crypto.randomUUID()}`,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      airportCode: input.airportCode || PILOT_AIRPORT.airportCode,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      timestamp: new Date().toISOString(),
      result: input.result,
      correlationId: input.correlationId,
      metadata: (sanitizeForAudit(input.metadata ?? {}) as Record<string, unknown>) ?? {},
      beforeSnapshot: input.beforeSnapshot
        ? (sanitizeForAudit(input.beforeSnapshot) as Record<string, unknown>)
        : null,
      afterSnapshot: input.afterSnapshot
        ? (sanitizeForAudit(input.afterSnapshot) as Record<string, unknown>)
        : null,
    });

    this.store.auditEvents.push(event);
    this.store.auditIdempotencyKeys.add(key);
    this.store.persistence?.saveAuditEvent(event);
    return deepClone(event);
  }

  public recordSafe(input: Omit<RecordAuditInput, 'mandatory'>): AuditEvent | null {
    try {
      return this.record({ ...input, mandatory: false });
    } catch {
      return null;
    }
  }

  public list(
    principal: AuthenticatedPrincipal,
    filters: AuditQueryFilters
  ): PaginatedResponse<AuditEvent> {
    const allowedAirports = new Set(principal.airportScope);
    const page = Math.max(1, Math.floor(filters.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Math.floor(filters.pageSize ?? 20)));
    const searchLower = filters.search?.trim().toLowerCase() ?? '';
    const dateFromMs = filters.dateFrom ? Date.parse(filters.dateFrom) : NaN;
    const dateToMs = filters.dateTo ? Date.parse(filters.dateTo) : NaN;

    const filtered = this.store.auditEvents
      .filter((ev) => allowedAirports.has(ev.airportCode))
      .filter((ev) => {
        if (filters.actorUid && ev.actorUid !== filters.actorUid && !ev.actorEmail.toLowerCase().includes(filters.actorUid.toLowerCase())) {
          return false;
        }
        if (filters.action && ev.action !== filters.action) return false;
        if (filters.resourceType && ev.resourceType !== filters.resourceType) return false;
        if (filters.result && ev.result !== filters.result) return false;
        if (!Number.isNaN(dateFromMs) && Date.parse(ev.timestamp) < dateFromMs) return false;
        if (!Number.isNaN(dateToMs) && Date.parse(ev.timestamp) > dateToMs) return false;
        if (searchLower) {
          const hay = `${ev.eventId} ${ev.actorEmail} ${ev.actorUid} ${ev.action} ${ev.resourceType} ${ev.resourceId} ${ev.correlationId}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map((ev) => deepClone(ev));

    return { items, total, page: safePage, pageSize, totalPages };
  }

  public getById(principal: AuthenticatedPrincipal, eventId: string): AuditEvent {
    const found = this.store.auditEvents.find((ev) => ev.eventId === eventId);
    if (!found || !principal.airportScope.includes(found.airportCode)) {
      throw new AppError(404, 'AUDIT_NOT_FOUND', 'Entri audit tidak ditemukan.');
    }
    return deepClone(found);
  }

  public exportCsv(principal: AuthenticatedPrincipal, filters: AuditQueryFilters): string {
    const result = this.list(principal, { ...filters, page: 1, pageSize: 10000 });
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
    for (const ev of result.items) {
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
    return lines.join('\n');
  }
}
