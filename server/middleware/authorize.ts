import type { NextFunction, Request, Response } from 'express';
import type { Permission } from '../../shared/types.ts';
import { hasPermission } from '../../shared/rbac.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from '../services/auditService.ts';

export function createAuthorizeHelpers(audit: AuditService) {
  function requirePermission(permission: Permission) {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const principal = req.principal;
      if (!principal) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Sesi autentikasi diperlukan.'));
        return;
      }

      if (!hasPermission(principal.permissions, permission)) {
        audit.recordSafe({
          actorUid: principal.uid,
          actorEmail: principal.email,
          actorRole: principal.role,
          airportCode: principal.activeAirportCode,
          action: 'auth.access_denied',
          resourceType: 'permission',
          resourceId: permission,
          result: 'DENIED',
          correlationId: req.correlationId,
          metadata: { method: req.method, path: req.originalUrl },
        });
        next(
          new AppError(
            403,
            'FORBIDDEN',
            'Akses ditolak: Anda tidak memiliki izin yang diperlukan untuk tindakan ini.'
          )
        );
        return;
      }

      next();
    };
  }

  return { requirePermission };
}
