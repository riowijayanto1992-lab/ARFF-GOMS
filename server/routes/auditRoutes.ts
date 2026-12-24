import { Router, type RequestHandler } from 'express';
import type { Permission } from '../../shared/types.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from '../services/auditService.ts';

export function createAuditRoutes(
  auditService: AuditService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('audit.read'), (req, res, next) => {
    try {
      const data = auditService.list(req.principal!, {
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
        actorUid: typeof req.query.actorUid === 'string' ? req.query.actorUid : undefined,
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        resourceType: typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined,
        result: typeof req.query.result === 'string' ? req.query.result : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 20,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/export', requirePermission('audit.export'), (req, res, next) => {
    try {
      const csv = auditService.exportCsv(req.principal!, {
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
        actorUid: typeof req.query.actorUid === 'string' ? req.query.actorUid : undefined,
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        resourceType: typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined,
        result: typeof req.query.result === 'string' ? req.query.result : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="arff-goms-cgk-audit-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:eventId', requirePermission('audit.read'), (req, res, next) => {
    try {
      const event = auditService.getById(req.principal!, String(req.params.eventId));
      res.json({ event });
    } catch (err) {
      next(err);
    }
  });

  // Explicit immutability enforcement (AUD-T05, AUD-T06)
  const rejectMutation: RequestHandler = (req, _res, next) => {
    const principal = req.principal!;
    auditService.recordSafe({
      actorUid: principal.uid,
      actorEmail: principal.email,
      actorRole: principal.role,
      airportCode: principal.activeAirportCode,
      action: 'auth.access_denied',
      resourceType: 'audit_log',
      resourceId: String(req.params.eventId ?? 'collection'),
      result: 'DENIED',
      correlationId: req.correlationId,
      metadata: { reason: 'audit_log_immutable', attemptedMethod: req.method },
    });
    next(
      new AppError(
        403,
        'AUDIT_IMMUTABLE',
        'Audit log bersifat immutable dan tidak dapat diubah atau dihapus melalui antarmuka operasional.'
      )
    );
  };

  router.put('/:eventId', rejectMutation);
  router.patch('/:eventId', rejectMutation);
  router.delete('/:eventId', rejectMutation);
  router.delete('/', rejectMutation);

  return router;
}
