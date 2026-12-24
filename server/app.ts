import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import type { ApiErrorPayload } from '../shared/types.ts';
import { MemoryStore, defaultStore } from './store/memoryStore.ts';
import {
  PersistenceWriteError,
  Stage2FirestoreSync,
} from './store/stage2FirestoreSync.ts';
import { AppError } from './security/sanitize.ts';
import { getSessionSecretStatus } from './security/tokens.ts';
import { AuditService } from './services/auditService.ts';
import { AuthService, type IdTokenVerifier } from './services/authService.ts';
import { ConfigService } from './services/configService.ts';
import { DocumentService } from './services/documentService.ts';
import { ExerciseService } from './services/exerciseService.ts';
import { NotificationService } from './services/notificationService.ts';
import { UserService } from './services/userService.ts';
import { UnconfiguredAiProvider, type AiProvider } from './services/aiProvider.ts';
import { RegulatoryService } from './services/regulatoryService.ts';
import { SopService } from './services/sopService.ts';
import { KnowledgeService } from './services/knowledgeService.ts';
import { ComparisonService } from './services/comparisonService.ts';
import { requestContextMiddleware } from './middleware/requestContext.ts';
import { createAuthenticateMiddleware } from './middleware/authenticate.ts';
import { createAuthorizeHelpers } from './middleware/authorize.ts';
import { createAuthRoutes } from './routes/authRoutes.ts';
import { createUserRoutes } from './routes/userRoutes.ts';
import { createRbacRoutes } from './routes/rbacRoutes.ts';
import { createAuditRoutes } from './routes/auditRoutes.ts';
import { createDocumentRoutes } from './routes/documentRoutes.ts';
import { createExerciseRoutes } from './routes/exerciseRoutes.ts';
import { createRegulatoryRoutes } from './routes/regulatoryRoutes.ts';
import { createSopRoutes } from './routes/sopRoutes.ts';
import { createKnowledgeRoutes } from './routes/knowledgeRoutes.ts';
import { createSystemRoutes } from './routes/systemRoutes.ts';

export interface AppContainer {
  app: Express;
  store: MemoryStore;
  firestoreSync: Stage2FirestoreSync;
  services: {
    audit: AuditService;
    auth: AuthService;
    users: UserService;
    documents: DocumentService;
    exercises: ExerciseService;
    regulatory: RegulatoryService;
    sop: SopService;
    knowledge: KnowledgeService;
    comparison: ComparisonService;
    config: ConfigService;
    notifications: NotificationService;
  };
}

export function createApp(
  store: MemoryStore = defaultStore,
  options: { aiProvider?: AiProvider; verifyIdToken?: IdTokenVerifier } = {}
): AppContainer {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const firestoreSync = new Stage2FirestoreSync();
  const audit = new AuditService(store);
  const auth = new AuthService(store, audit, { verifyIdToken: options.verifyIdToken });
  const users = new UserService(store, audit);
  const documents = new DocumentService(store, audit);
  const exercises = new ExerciseService(store, audit);
  const aiProvider = options.aiProvider ?? new UnconfiguredAiProvider();
  const regulatory = new RegulatoryService(store, audit);
  const sop = new SopService(store, audit);
  const knowledge = new KnowledgeService(store, audit, aiProvider);
  const comparison = new ComparisonService(store, audit);
  const config = new ConfigService(store, audit);
  const notifications = new NotificationService(store);

  const authenticate = createAuthenticateMiddleware(store, audit);
  const { requirePermission } = createAuthorizeHelpers(audit);

  app.use(requestContextMiddleware);
  app.use(express.json({ limit: '1mb' }));

  const requireStrictPersistence = (req: Request, res: Response, next: NextFunction) => {
    if (firestoreSync.isStrictPersistenceMode() && !firestoreSync.isActive()) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'PERSISTENCE_UNAVAILABLE',
          message:
            'Cloud Firestore tidak tersedia pada mode produksi. Fallback diam-diam ke memori lokal dinonaktifkan (G1-REV-02).',
          correlationId: req.correlationId || 'unknown',
        },
      };
      res.status(503).json(payload);
      return;
    }
    next();
  };

  const requireStrictPersistenceForAuthMutation = (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (
      req.method === 'POST' &&
      ['/bootstrap', '/firebase-session', '/session', '/login'].includes(req.path)
    ) {
      if (process.env.NODE_ENV === 'production' && !getSessionSecretStatus().valid) {
        const payload: ApiErrorPayload = {
          error: {
            code: 'SESSION_SECRET_NOT_CONFIGURED',
            message:
              'SESSION_SECRET 256-bit belum dikonfigurasi pada mode produksi. Penerbitan sesi dinonaktifkan (fail-closed).',
            correlationId: req.correlationId || 'unknown',
          },
        };
        res.status(503).json(payload);
        return;
      }
      requireStrictPersistence(req, res, next);
      return;
    }
    next();
  };

  app.use(
    '/api/auth',
    requireStrictPersistenceForAuthMutation,
    createAuthRoutes(auth, config, authenticate, firestoreSync, store)
  );
  app.use('/api/users', requireStrictPersistence, createUserRoutes(users, authenticate, requirePermission));
  app.use('/api/rbac', createRbacRoutes(authenticate, requirePermission));
  app.use('/api/audit', requireStrictPersistence, createAuditRoutes(audit, authenticate, requirePermission));
  app.use(
    '/api/documents',
    requireStrictPersistence,
    createDocumentRoutes(documents, authenticate, requirePermission)
  );
  app.use(
    '/api/exercises',
    requireStrictPersistence,
    createExerciseRoutes(exercises, authenticate, requirePermission)
  );

  const flushStage2Writes = (req: Request, res: Response, next: NextFunction) => {
    if (!firestoreSync.isActive() || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      next();
      return;
    }
    firestoreSync.runInWriteBatchWithRollback(store, () => {
      const wrappedNext: NextFunction = (err?: unknown) => {
        if (err) {
          firestoreSync.rollbackCurrentScope(store);
        }
        next(err);
      };
      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        void firestoreSync
          .flushPendingWrites()
          .then(() => {
            originalJson(body);
          })
          .catch((err) => {
            // WA-REV-01: Scoped delta rollback (idempotent if already reverted in flushPendingWrites)
            firestoreSync.rollbackCurrentScope(store);
            if (err instanceof PersistenceWriteError) {
              const payload: ApiErrorPayload = {
                error: {
                  code: 'PERSISTENCE_WRITE_FAILED',
                  message: 'Gagal menyimpan perubahan ke Cloud Firestore. Perubahan dibatalkan dan tidak dikonfirmasi.',
                  correlationId: req.correlationId || 'unknown',
                },
              };
              res.status(503);
              originalJson(payload);
              return;
            }
            wrappedNext(err);
          });
        return res;
      }) as Response['json'];
      next();
    });
  };

  app.use(
    '/api/regulatory',
    requireStrictPersistence,
    flushStage2Writes,
    createRegulatoryRoutes(regulatory, comparison, knowledge, authenticate, requirePermission)
  );
  app.use(
    '/api/sop',
    requireStrictPersistence,
    flushStage2Writes,
    createSopRoutes(sop, knowledge, authenticate, requirePermission)
  );
  app.use(
    '/api/knowledge',
    requireStrictPersistence,
    flushStage2Writes,
    createKnowledgeRoutes(knowledge, authenticate, requirePermission)
  );
  app.use(
    '/api/system',
    createSystemRoutes(
      store,
      config,
      notifications,
      audit,
      authenticate,
      requirePermission,
      firestoreSync
    )
  );

  // Unknown API route returns JSON 404
  app.use('/api', (req, res) => {
    const payload: ApiErrorPayload = {
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint API tidak ditemukan.',
        correlationId: req.correlationId,
      },
    };
    res.status(404).json(payload);
  });

  // Centralized error handler (never leaks stack traces or secrets)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const correlationId = req.correlationId || 'unknown';

    if (err instanceof PersistenceWriteError) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'PERSISTENCE_WRITE_FAILED',
          message: 'Gagal menyimpan perubahan ke Cloud Firestore.',
          correlationId,
        },
      };
      res.status(503).json(payload);
      return;
    }

    if (err instanceof AppError) {
      const payload: ApiErrorPayload = {
        error: {
          code: err.code,
          message: err.message,
          correlationId,
          ...(err.details ? { details: err.details } : {}),
        },
      };
      res.status(err.statusCode).json(payload);
      return;
    }

    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of err.issues) {
        const key = issue.path.join('.') || 'body';
        fieldErrors[key] = fieldErrors[key] ? [...fieldErrors[key], issue.message] : [issue.message];
      }
      const payload: ApiErrorPayload = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data masukan tidak valid. Periksa kembali kolom yang diisi.',
          correlationId,
          details: fieldErrors,
        },
      };
      res.status(400).json(payload);
      return;
    }

    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Ukuran file melebihi batas maksimum yang diizinkan server.'
          : 'Gagal memproses unggahan file.';
      const payload: ApiErrorPayload = {
        error: {
          code: err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
          message,
          correlationId,
        },
      };
      res.status(400).json(payload);
      return;
    }

    const payload: ApiErrorPayload = {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Terjadi kesalahan internal pada server.',
        correlationId,
      },
    };
    res.status(500).json(payload);
  });

  return {
    app,
    store,
    firestoreSync,
    services: {
      audit,
      auth,
      users,
      documents,
      exercises,
      regulatory,
      sop,
      knowledge,
      comparison,
      config,
      notifications,
    },
  };
}
