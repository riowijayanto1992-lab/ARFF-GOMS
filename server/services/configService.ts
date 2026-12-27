import type { AuthenticatedPrincipal, OperationalModule, SystemConfig } from '../../shared/types.ts';
import { PILOT_AIRPORT, SYSTEM_MODULES } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';

export interface UpdateConfigInput {
  maxUploadSizeBytes?: number;
  sessionTtlMinutes?: number;
  requireEmailVerification?: boolean;
  requireAllowlist?: boolean;
}

export class ConfigService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  public getConfig(): SystemConfig {
    return {
      ...this.store.config,
      pilotAirport: { ...this.store.config.pilotAirport },
      allowedExtensions: [...this.store.config.allowedExtensions],
      allowedMimeTypes: [...this.store.config.allowedMimeTypes],
    };
  }

  public getModules(): OperationalModule[] {
    return SYSTEM_MODULES.map((m) => ({ ...m }));
  }

  public updateConfig(
    actor: AuthenticatedPrincipal,
    input: UpdateConfigInput,
    correlationId: string
  ): SystemConfig {
    const before = this.getConfig();
    const next = this.getConfig();

    if (typeof input.maxUploadSizeBytes === 'number') {
      if (input.maxUploadSizeBytes < 1024 * 1024 || input.maxUploadSizeBytes > 50 * 1024 * 1024) {
        throw new AppError(400, 'INVALID_CONFIG', 'Batas ukuran unggahan harus antara 1 MB dan 50 MB.');
      }
      next.maxUploadSizeBytes = Math.floor(input.maxUploadSizeBytes);
    }
    if (typeof input.sessionTtlMinutes === 'number') {
      if (input.sessionTtlMinutes < 15 || input.sessionTtlMinutes > 1440) {
        throw new AppError(400, 'INVALID_CONFIG', 'Durasi sesi harus antara 15 dan 1440 menit.');
      }
      next.sessionTtlMinutes = Math.floor(input.sessionTtlMinutes);
    }
    if (typeof input.requireEmailVerification === 'boolean') {
      next.requireEmailVerification = input.requireEmailVerification;
    }
    if (typeof input.requireAllowlist === 'boolean') {
      next.requireAllowlist = input.requireAllowlist;
    }

    next.updatedAt = new Date().toISOString();
    next.updatedBy = actor.uid;

    this.store.config = next;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'config.update',
        resourceType: 'system_config',
        resourceId: PILOT_AIRPORT.airportCode,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: {
          maxUploadSizeBytes: before.maxUploadSizeBytes,
          sessionTtlMinutes: before.sessionTtlMinutes,
          requireEmailVerification: before.requireEmailVerification,
          requireAllowlist: before.requireAllowlist,
        },
        afterSnapshot: {
          maxUploadSizeBytes: next.maxUploadSizeBytes,
          sessionTtlMinutes: next.sessionTtlMinutes,
          requireEmailVerification: next.requireEmailVerification,
          requireAllowlist: next.requireAllowlist,
        },
        mandatory: true,
      });
    } catch (err) {
      this.store.config = before;
      throw err;
    }

    this.store.persistence?.saveSystemConfig(next);
    return this.getConfig();
  }
}
