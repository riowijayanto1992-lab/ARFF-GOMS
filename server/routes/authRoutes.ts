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
    idToken: z.string().min(20, 'Token autentikasi tidak valid.').max(16384).optional(),
  })
  .strict();

// Strict schema rejects any client-supplied uid, role, airportScope, accountStatus, allowlisted, or isAdmin
const bootstrapSchema = z
  .object({
    idToken: z.string().min(20, 'Token autentikasi tidak valid.').max(16384).optional(),
    displayName: z.string().min(2, 'Nama lengkap minimal 2 karakter.').max(100).optional(),
    position: z.string().max(100).optional(),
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
 * Explicit public exception allowlist for /api/auth (Google SSO only):
 * - GET  /status           (public metadata)
 * - POST /bootstrap        (CSRF + Firebase ID token + INITIAL_ADMIN_UID + atomic lock)
 * - POST /firebase-session (CSRF + Firebase ID token)
 * - POST /session          (alias of /firebase-session)
 * - POST /logout           (CSRF when session cookie present)
 * Protected routes:
 * - GET  /me               (requires authenticate middleware)
 *
 * Legacy local password login & reset routes have been permanently removed (CR-AUTH-001).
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

  router.get('/status', (_req, res) => {
    const cfg = configService.getConfig();
    res.json({
      airport: PILOT_AIRPORT,
      authMethod: 'google_sso',
      bootstrapRequired: authService.isBootstrapRequired(),
      initialAdminProvisioningConfigured: authService.isInitialAdminProvisioningConfigured(),
      persistenceMode: cfg.persistenceMode,
      smtpDeliveryEnabled: cfg.smtpDeliveryEnabled,
    });
  });

  router.post('/bootstrap', bootstrapLimiter, async (req, res, next) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan tidak dapat diproses. Silakan muat ulang halaman.',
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
            message: 'Sesi Google yang terverifikasi diperlukan untuk melanjutkan.',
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
        },
        req.correlationId,
        firestoreSync
      );
      setSessionCookie(res, result.token, result.expiresAt);
      res.status(201).json({
        user: result.user,
        expiresAt: result.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  const handleFirebaseSessionExchange: RequestHandler = async (req, res, next) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({
        error: {
          code: 'CSRF_REJECTED',
          message: 'Permintaan tidak dapat diproses. Silakan muat ulang halaman.',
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
              message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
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
          message: 'Permintaan keluar tidak dapat diproses.',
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

  return router;
}
