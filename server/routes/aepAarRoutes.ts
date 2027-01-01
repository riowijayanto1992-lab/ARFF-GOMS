/**
 * ARFF CORE — CR-AEP-001 Increment 08
 * Isolated Express Router for After Action Report (AAR) (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 08
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_AAR_DISCLAIMER,
  AEP_AAR_NO_SCORE_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepAarStatus,
} from '../../shared/aepAar.ts';
import type { AepAarService } from '../services/aep/aepAarService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(800),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepAarStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepAarRoutes(
  service: AepAarService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepAarStatus)
          ? (statusRaw as AepAarStatus)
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
        disclaimer: AEP_AAR_DISCLAIMER,
        noScoreNotice: AEP_AAR_NO_SCORE_NOTICE,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:aarId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.aarId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_AAR_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:aarId/validate', (req, res, next) => {
    try {
      const validation = service.validateRecord(
        req.principal!,
        String(req.params.aarId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, validation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:aarId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportAarCsv(
        req.principal!,
        String(req.params.aarId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="aar-${String(req.params.aarId).replace(/[^a-zA-Z0-9_-]/g, '')}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createDraft(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_AAR_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:aarId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.aarId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:aarId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.aarId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:aarId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.aarId),
        parsed,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:aarId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.aarId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:aarId/version', (req, res, next) => {
    try {
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.aarId),
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:aarId/archive', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.aarId),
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
