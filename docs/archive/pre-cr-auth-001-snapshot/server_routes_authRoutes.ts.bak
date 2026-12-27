import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { PILOT_AIRPORT } from '../config.ts';
import {
  clearSessionCookie,
  getSessionCookie,
  isSafeCookieMutation,
  setSessionCookie,
} from '../security/cookies.ts';
import { createInMemoryRateLimiter } from '../security/rateLimit.ts';
import type { AuthService } from '../services/authService.ts';
import type { ConfigService } from '../services/configService.ts';
import type { Stage2FirestoreSync } from '../store/stage2FirestoreSync.ts';
import type { MemoryStore } from '../store/memoryStore.ts';

const firebaseSessionSchema = z
  .object({
    idToken: z.string().min(20, 'Token Firebase tidak valid.').max(16384).optional(),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().email('Format email tidak valid.'),
    password: z.string().min(1, 'Kata sandi wajib diisi.'),
    airportCode: z.string().optional(),
  })
  .strict();

// Strict schema rejects any client-supplied uid, role, airportScope, accountStatus, allowlisted, or isAdmin
const bootstrapSchema = z
  .object({
    idToken: z.string().min(20, 'Token Firebase tidak valid.').max(16384).optional(),
    displayName: z.string().min(2, 'Nama lengkap minimal 2 karakter.').max(100).optional(),
    position: z.string().max(100).optional(),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128).optional(),
  })
  .strict();

const resetRequestSchema = z
  .object({
    email: z.string().email('Format email tidak valid.'),
  })
  .strict();

function extractFirebaseIdToken(req: Request, bodyToken?: string): string | null {
  const authHeader = req.header('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const headerToken = authHeader.slice('Bearer '.length).trim();
    if (headerToken.length >= 20) return headerToken;
  }
  if (bodyToken && bodyToken.trim().length >= 20) {
    return bodyToken.trim();
  }
  return null;
}

/**
 * Explicit public exception allowlist for /api/auth:
 * - GET  /status                  (public metadata)
 * - POST /bootstrap               (CSRF + Firebase ID token + one-time bootstrap lock)
 * - POST /firebase-session        (CSRF + Firebase ID token)
 * - POST /session                 (alias of /firebase-session)
 * - POST /login                   (CSRF + break-glass gate disabled by default in production)
 * - POST /password-reset-request  (rate-limited manual_admin_only audit request)
 * - POST /logout                  (CSRF when session cookie present)
 * Protected routes:
 * - GET  /me                      (requires authenticate middleware)
 */
export function createAuthRoutes(
  authService: AuthService,
  configService: ConfigService,
  authenticate: RequestHandler,
  firestoreSync?: Stage2FirestoreSync,
  store?: MemoryStore
): Router {
  const router = Router();
  const bootstrapLimiter = createInMemoryRateLimiter({
    name: 'auth-bootstrap',
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
  });
  const loginLimiter = createInMemoryRateLimiter({
    name: 'auth-login',
    windowMs: 60 * 1000,
    maxRequests: 100,
  });
  const resetLimiter = createInMemoryRateLimiter({
    name: 'auth-reset',
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
  });

  router.get('/status', (_req, res) => {
    const cfg = configService.getConfig();
    res.json({
      airport: PILOT_AIRPORT,
      bootstrapRequired: authService.isBootstrapRequired(),
      envAdminConfigured: authService.isEnvAdminConfigured(),
      persistenceMode: cfg.persistenceMode,
      smtpDeliveryEnabled: cfg.smtpDeliveryEnabled,
    });
  });

  router.post('/bootstrap', bootstrapLimiter, async (req, res, next) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan bootstrap ditolak oleh validasi asal permintaan (CSRF).',
          correlationId: req.correlationId,
        },
      });
      return;
    }

    try {
      const parsed = bootstrapSchema.parse(req.body ?? {});
      const idToken = extractFirebaseIdToken(req, parsed.idToken);
      if (!idToken) {
        res.status(401).json({
          error: {
            code: 'FIREBASE_TOKEN_REQUIRED',
            message: 'Token Google Firebase yang terverifikasi wajib disertakan untuk bootstrap.',
            correlationId: req.correlationId,
          },
        });
        return;
      }

      const result = await authService.bootstrapWithFirebaseToken(
        idToken,
        {
          displayName: parsed.displayName,
          position: parsed.position,
          password: parsed.password,
        },
        req.correlationId,
        firestoreSync
      );
      setSessionCookie(res, result.token, result.expiresAt);
      // Never expose raw session token in JSON response body
      res.status(201).json({
        user: result.user,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', loginLimiter, async (req, res, next) => {
    if (!authService.isBreakGlassEnabled()) {
      res.status(403).json({
        error: {
          code: 'BREAK_GLASS_DISABLED',
          message:
            'Login kata sandi darurat (break-glass) dinonaktifkan secara default pada mode produksi. Gunakan Google SSO.',
          correlationId: req.correlationId,
        },
      });
      return;
    }

    if (!isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan login ditolak oleh validasi asal permintaan (CSRF).',
          correlationId: req.correlationId,
        },
      });
      return;
    }

    const executeLogin = async () => {
      try {
        const parsed = loginSchema.parse(req.body);
        const result = await authService.login(
          {
            email: parsed.email,
            password: parsed.password,
            requestedAirportCode: parsed.airportCode,
          },
          req.correlationId
        );
        if (firestoreSync?.isActive()) {
          await firestoreSync.flushPendingWrites();
        }
        setSessionCookie(res, result.token, result.expiresAt);
        // Never expose raw session token in JSON response body (pure HttpOnly cookie session)
        res.json({
          user: result.user,
          expiresAt: result.expiresAt,
        });
      } catch (err) {
        if (firestoreSync?.isActive() && store) {
          firestoreSync.rollbackCurrentScope(store);
        }
        next(err);
      }
    };
    if (firestoreSync?.isActive() && store) {
      await firestoreSync.runInWriteBatchWithRollback(store, executeLogin);
    } else {
      await executeLogin();
    }
  });

  const handleFirebaseSessionExchange: RequestHandler = async (req, res, next) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan pertukaran sesi ditolak oleh validasi asal permintaan (CSRF).',
          correlationId: req.correlationId,
        },
      });
      return;
    }

    const executeExchange = async () => {
      try {
        const parsed = firebaseSessionSchema.parse(req.body ?? {});
        const idToken = extractFirebaseIdToken(req, parsed.idToken);
        if (!idToken) {
          res.status(401).json({
            error: {
              code: 'FIREBASE_TOKEN_REQUIRED',
              message: 'Token Google Firebase wajib disertakan.',
              correlationId: req.correlationId,
            },
          });
          return;
        }

        const priorToken = getSessionCookie(req);

        // Verify new Firebase ID token & persist new session FIRST before revoking prior cookie
        const result = await authService.loginWithFirebaseIdToken(
          idToken,
          req.correlationId,
          firestoreSync
        );

        if (priorToken && priorToken !== result.token) {
          authService.logout(priorToken, undefined, req.correlationId);
        }

        if (firestoreSync?.isActive()) {
          await firestoreSync.flushPendingWrites();
        }

        setSessionCookie(res, result.token, result.expiresAt);
        res.json({
          user: result.user,
          expiresAt: result.expiresAt,
          persistenceMode: result.persistenceMode,
        });
      } catch (err) {
        if (firestoreSync?.isActive() && store) {
          firestoreSync.rollbackCurrentScope(store);
        }
        next(err);
      }
    };
    if (firestoreSync?.isActive() && store) {
      await firestoreSync.runInWriteBatchWithRollback(store, executeExchange);
    } else {
      await executeExchange();
    }
  };

  router.post('/firebase-session', loginLimiter, handleFirebaseSessionExchange);
  router.post('/session', loginLimiter, handleFirebaseSessionExchange);

  router.post('/logout', (req, res, next) => {
    const token = getSessionCookie(req) ?? '';

    if (token && !isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan keluar ditolak oleh perlindungan CSRF.',
          correlationId: req.correlationId,
        },
      });
      return;
    }

    if (!token) {
      clearSessionCookie(res);
      res.json({ success: true });
      return;
    }

    authenticate(req, res, (err?: unknown) => {
      const finalizeLogout = async () => {
        try {
          if (!err && req.principal) {
            authService.logout(token, req.principal, req.correlationId);
          } else {
            authService.logout(token, undefined, req.correlationId);
          }
          if (firestoreSync?.isActive()) {
            await firestoreSync.flushPendingWrites();
          }
          clearSessionCookie(res);
          res.json({ success: true });
        } catch (persistErr) {
          if (firestoreSync?.isActive() && store) {
            firestoreSync.rollbackCurrentScope(store);
          }
          next(persistErr);
        }
      };
      if (firestoreSync?.isActive() && store) {
        void firestoreSync.runInWriteBatchWithRollback(store, finalizeLogout);
      } else {
        void finalizeLogout();
      }
    });
  });

  router.get('/me', authenticate, (req, res) => {
    res.json({ user: req.principal });
  });

  router.post('/password-reset-request', resetLimiter, (req, res, next) => {
    try {
      const parsed = resetRequestSchema.parse(req.body);
      const result = authService.requestPasswordReset(parsed.email, req.correlationId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
