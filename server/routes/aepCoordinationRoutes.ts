/**
 * ARFF CORE — CR-AEP-001 Increment 06
 * Isolated Express Router for Resource & Agency Coordination (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 06
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_COORD_DATA_HONESTY_NOTICE,
  AEP_COORD_DISCLAIMER,
  AEP_SYNTHETIC_BANNER,
  type AepCoordPlanStatus,
} from '../../shared/aepCoordination.ts';
import type { AepCoordinationService } from '../services/aep/aepCoordinationService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepCoordPlanStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepCoordinationRoutes(
  service: AepCoordinationService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepCoordPlanStatus)
          ? (statusRaw as AepCoordPlanStatus)
          : undefined;
      const items = service.list(
        req.principal!,
        {
          status,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COORD_DISCLAIMER,
        dataHonestyNotice: AEP_COORD_DATA_HONESTY_NOTICE,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:planId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.planId), req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COORD_DISCLAIMER,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:planId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportMatrixCsv(
        req.principal!,
        String(req.params.planId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="coord-matrix-${String(req.params.planId).replace(/[^a-zA-Z0-9_-]/g, '')}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createDraft(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_COORD_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:planId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.planId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/logs', (req, res, next) => {
    try {
      const result = service.addCoordinationLog(
        req.principal!,
        String(req.params.planId),
        req.body ?? {},
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/logs/:logId/ack', (req, res, next) => {
    try {
      const item = service.acknowledgeLogEntry(
        req.principal!,
        String(req.params.planId),
        String(req.params.logId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(req.principal!, String(req.params.planId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(req.principal!, String(req.params.planId), parsed, req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(req.principal!, String(req.params.planId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/version', (req, res, next) => {
    try {
      const item = service.createNewVersion(req.principal!, String(req.params.planId), req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:planId/archive', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.planId),
        parsed.reason,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
