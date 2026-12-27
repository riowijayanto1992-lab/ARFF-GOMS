import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Permission, RoleCode } from '../../shared/types.ts';
import type { UserService } from '../services/userService.ts';

const createUserSchema = z.object({
  displayName: z.string().min(2).max(100),
  email: z.string().email(),
  department: z.string().min(2).max(100),
  position: z.string().min(2).max(100),
  role: z.string().min(2),
  airportScope: z.array(z.string()).optional(),
  password: z.string().min(8).max(128),
  emailVerified: z.boolean().optional(),
  allowlisted: z.boolean().optional(),
  accountStatus: z.enum(['active', 'suspended', 'pending']).optional(),
});

// Intentionally strips unknown fields such as `role`, `permissions`, `uid`, `airportScope` (RBAC-T06)
const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(100).optional(),
  department: z.string().min(2).max(100).optional(),
  position: z.string().min(2).max(100).optional(),
  emailVerified: z.boolean().optional(),
  allowlisted: z.boolean().optional(),
});

const assignRoleSchema = z.object({
  role: z.string().min(2),
});

const statusSchema = z.object({
  accountStatus: z.enum(['active', 'suspended']),
  reason: z.string().max(300).optional(),
});

const adminResetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
});

export function createUserRoutes(
  userService: UserService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('users.read'), (req, res, next) => {
    try {
      const items = userService.list(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        role: typeof req.query.role === 'string' ? req.query.role : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        allowlisted: typeof req.query.allowlisted === 'string' ? req.query.allowlisted : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:uid', requirePermission('users.read'), (req, res, next) => {
    try {
      const data = userService.getByUid(req.principal!, String(req.params.uid));
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('users.create'), async (req, res, next) => {
    try {
      const parsed = createUserSchema.parse(req.body);
      const user = await userService.create(
        req.principal!,
        { ...parsed, role: parsed.role as RoleCode },
        req.correlationId
      );
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:uid', requirePermission('users.update'), (req, res, next) => {
    try {
      const parsed = updateProfileSchema.parse(req.body);
      const user = userService.updateProfile(
        req.principal!,
        String(req.params.uid),
        parsed,
        req.correlationId
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:uid/role', requirePermission('roles.assign'), (req, res, next) => {
    try {
      const parsed = assignRoleSchema.parse(req.body);
      const user = userService.assignRole(
        req.principal!,
        String(req.params.uid),
        parsed.role as RoleCode,
        req.correlationId
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:uid/status', requirePermission('users.suspend'), (req, res, next) => {
    try {
      const parsed = statusSchema.parse(req.body);
      const user = userService.setStatus(
        req.principal!,
        String(req.params.uid),
        parsed.accountStatus,
        parsed.reason,
        req.correlationId
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:uid/reset-password', requirePermission('users.update'), async (req, res, next) => {
    try {
      const parsed = adminResetPasswordSchema.parse(req.body);
      await userService.resetPasswordByAdmin(
        req.principal!,
        String(req.params.uid),
        parsed.newPassword,
        req.correlationId
      );
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
