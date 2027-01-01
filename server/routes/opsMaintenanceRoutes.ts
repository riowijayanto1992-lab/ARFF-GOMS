/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Isolated Express Router for Inspection & Maintenance Management (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { OPS_MAINTENANCE_SYNTHETIC_BANNER } from '../../shared/opsMaintenance.ts';
import type { OpsMaintenanceService } from '../services/ops/opsMaintenanceService.ts';

const reviewSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: z.string().trim().min(3).max(600),
  })
  .strict();

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

export function createOpsMaintenanceRoutes(
  service: OpsMaintenanceService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'mnt-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'mnt-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-maintenance-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/defects-federated', (req, res, next) => {
    try {
      const items = service.listFederatedDefects(req.principal!, req.correlationId || 'mnt-def');
      res.json({
        banner: OPS_MAINTENANCE_SYNTHETIC_BANNER,
        defectRegisterDuplicated: false,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/asset-statuses', (req, res, next) => {
    try {
      const items = service.getUnifiedAssetStatuses(req.principal!, req.correlationId || 'mnt-ast');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  // ---- Maintenance Schedules ----
  router.get('/schedules', (req, res, next) => {
    try {
      const items = service.listSchedules(
        req.principal!,
        { includeHistorical: req.query.includeHistorical === 'true' },
        req.correlationId || 'mnt-sch'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/schedules/:recordId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyScheduleIntegrity(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'mnt-sch-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.post('/schedules', (req, res, next) => {
    try {
      const item = service.createSchedule(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-sch-add'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/schedules/:recordId', (req, res, next) => {
    try {
      const item = service.updateScheduleDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-sch-upd'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/schedules/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitScheduleForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'mnt-sch-sub'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/schedules/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideScheduleReview(
        req.principal!,
        String(req.params.recordId),
        parsed,
        req.correlationId || 'mnt-sch-rev'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/schedules/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createScheduleRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'mnt-sch-rv'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/schedules/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackScheduleToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'mnt-sch-rb'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Inspections & Functional Tests ----
  router.get('/inspections', (req, res, next) => {
    try {
      const items = service.listInspections(req.principal!, req.correlationId || 'mnt-ins');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/inspections', (req, res, next) => {
    try {
      const item = service.recordInspection(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-ins-add'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/functional-tests', (req, res, next) => {
    try {
      const items = service.listFunctionalTests(req.principal!, req.correlationId || 'mnt-ft');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/functional-tests', (req, res, next) => {
    try {
      const item = service.recordFunctionalTest(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-ft-add'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Work Orders, Downtime & Return-to-Service ----
  router.get('/work-orders', (req, res, next) => {
    try {
      const items = service.listWorkOrders(req.principal!, req.correlationId || 'mnt-wo');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/work-orders', (req, res, next) => {
    try {
      const item = service.createWorkOrder(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-wo-add'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/work-orders/:workOrderId/status', (req, res, next) => {
    try {
      const item = service.advanceWorkOrderStatus(
        req.principal!,
        String(req.params.workOrderId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-wo-st'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/work-orders/:workOrderId/submit-rts', (req, res, next) => {
    try {
      const result = service.submitWorkOrderForRts(
        req.principal!,
        String(req.params.workOrderId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-wo-rts'
      );
      res.status(201).json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/downtime', (req, res, next) => {
    try {
      const items = service.listDowntimes(req.principal!, req.correlationId || 'mnt-dt');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/rts', (req, res, next) => {
    try {
      const items = service.listRtsVerifications(req.principal!, req.correlationId || 'mnt-rts');
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/rts/:rtsId/decide', (req, res, next) => {
    try {
      const item = service.decideRtsVerification(
        req.principal!,
        String(req.params.rtsId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'mnt-rts-dec'
      );
      res.json({ banner: OPS_MAINTENANCE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
