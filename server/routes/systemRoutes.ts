import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../shared/rbac.ts';
import type { DashboardSummary, Permission } from '../../shared/types.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { AuditService } from '../services/auditService.ts';
import type { ConfigService } from '../services/configService.ts';
import type { NotificationService } from '../services/notificationService.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { getSessionSecretStatus } from '../security/tokens.ts';
import type { Stage2FirestoreSync } from '../store/stage2FirestoreSync.ts';

const updateConfigSchema = z.object({
  maxUploadSizeBytes: z.number().int().optional(),
  sessionTtlMinutes: z.number().int().optional(),
  requireEmailVerification: z.boolean().optional(),
  requireAllowlist: z.boolean().optional(),
});

export function createSystemRoutes(
  store: MemoryStore,
  configService: ConfigService,
  notificationService: NotificationService,
  auditService: AuditService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler,
  firestoreSync?: Stage2FirestoreSync
): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const strictRequired = firestoreSync?.isStrictPersistenceMode() ?? false;
    const firestoreConnected = firestoreSync?.isActive() ?? false;
    const isProd = process.env.NODE_ENV === 'production';
    const secretStatus = getSessionSecretStatus();
    const secretReady = !isProd || secretStatus.valid;
    const serviceAvailable = (!strictRequired || firestoreConnected) && secretReady;
    const persistenceState = firestoreSync
      ? firestoreSync.resolvePersistenceState()
      : strictRequired
        ? 'PERSISTENCE_UNAVAILABLE'
        : 'DEVELOPMENT_MEMORY';
    res.json({
      status: serviceAvailable ? 'ok' : 'degraded',
      airportCode: PILOT_AIRPORT.airportCode,
      stage: 'stage-1',
      serviceAvailable,
      sessionSecretConfigured: secretStatus.valid,
      persistenceStatus: firestoreConnected
        ? 'firebase'
        : strictRequired
          ? 'unavailable'
          : 'in-memory-local-adapter',
      persistenceState,
    });
  });

  router.use(authenticate);

  router.get('/dashboard', requirePermission('dashboard.read'), (req, res) => {
    const principal = req.principal!;
    const allowedAirports = new Set(principal.airportScope);
    const cfg = configService.getConfig();

    const canReadUsers = hasPermission(principal.permissions, 'users.read');
    const canReadDocs = hasPermission(principal.permissions, 'documents.read');
    const canReadAudit = hasPermission(principal.permissions, 'audit.read');

    let totalUsers: number | null = null;
    let activeUsers: number | null = null;
    let suspendedUsers: number | null = null;
    if (canReadUsers) {
      totalUsers = 0;
      activeUsers = 0;
      suspendedUsers = 0;
      for (const u of store.users.values()) {
        if (!u.airportScope.some((c) => allowedAirports.has(c))) continue;
        totalUsers += 1;
        if (u.accountStatus === 'active') activeUsers += 1;
        if (u.accountStatus === 'suspended') suspendedUsers += 1;
      }
    }

    let totalDocuments: number | null = null;
    let pendingDeletionRequests: number | null = null;
    if (canReadDocs) {
      totalDocuments = 0;
      pendingDeletionRequests = 0;
      for (const d of store.documents.values()) {
        if (!allowedAirports.has(d.airportCode)) continue;
        totalDocuments += 1;
        if (d.status === 'deletion_requested') pendingDeletionRequests += 1;
      }
    }

    const recentAudit = canReadAudit
      ? auditService.list(principal, { page: 1, pageSize: 8 }).items
      : [];
    const totalAuditEvents = canReadAudit
      ? store.auditEvents.filter((ev) => allowedAirports.has(ev.airportCode)).length
      : null;

    const summary: DashboardSummary = {
      airport: cfg.pilotAirport,
      persistenceMode: cfg.persistenceMode,
      counts: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        totalDocuments,
        pendingDeletionRequests,
        totalAuditEvents,
      },
      modules: configService.getModules(),
      notifications: notificationService.listForPrincipal(principal),
      recentAudit,
    };

    res.json(summary);
  });

  router.get('/config', requirePermission('settings.read'), (_req, res) => {
    res.json({
      config: configService.getConfig(),
      modules: configService.getModules(),
    });
  });

  router.patch('/config', requirePermission('settings.update'), (req, res, next) => {
    try {
      const parsed = updateConfigSchema.parse(req.body);
      const config = configService.updateConfig(req.principal!, parsed, req.correlationId);
      res.json({ config });
    } catch (err) {
      next(err);
    }
  });

  router.get('/notifications', requirePermission('dashboard.read'), (req, res) => {
    res.json({ items: notificationService.listForPrincipal(req.principal!) });
  });

  router.get('/persistence-status', requirePermission('settings.read'), (_req, res) => {
    if (!firestoreSync) {
      res.json({
        mode: store.config.persistenceMode,
        persistenceState:
          process.env.NODE_ENV === 'production' ? 'PERSISTENCE_UNAVAILABLE' : 'DEVELOPMENT_MEMORY',
        firestoreConnected: false,
        reason: 'config_missing',
        message: 'Adaptor lokal dalam memori aktif.',
        hydrationStatus: 'idle',
        partialHydrationErrors: [],
        hydratedCounts: {},
      });
      return;
    }
    res.json(firestoreSync.getStatus());
  });

  return router;
}
