import { Router, type RequestHandler } from 'express';
import { ALL_PERMISSIONS, ROLE_LIST } from '../../shared/rbac.ts';
import type { Permission } from '../../shared/types.ts';

export function createRbacRoutes(
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/roles', requirePermission('roles.read'), (_req, res) => {
    res.json({ roles: ROLE_LIST, permissions: ALL_PERMISSIONS });
  });

  return router;
}
