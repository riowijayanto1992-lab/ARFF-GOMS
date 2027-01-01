/**
 * ARFF CORE — CR-AEP-001 Increment 07
 * Isolated Express Router for Exercise Evaluation (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 07
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_EVAL_DISCLAIMER,
  AEP_EVAL_NO_SCORE_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepEvalStatus,
} from '../../shared/aepEvaluation.ts';
import type { AepEvaluationService } from '../services/aep/aepEvaluationService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepEvalStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepEvaluationRoutes(
  service: AepEvaluationService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepEvalStatus)
          ? (statusRaw as AepEvalStatus)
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
        disclaimer: AEP_EVAL_DISCLAIMER,
        noScoreNotice: AEP_EVAL_NO_SCORE_NOTICE,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:evaluationId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.evaluationId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_EVAL_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:evaluationId/validate', (req, res, next) => {
    try {
      const validation = service.validateRecord(
        req.principal!,
        String(req.params.evaluationId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, validation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:evaluationId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportEvaluationCsv(
        req.principal!,
        String(req.params.evaluationId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="evaluation-${String(req.params.evaluationId).replace(/[^a-zA-Z0-9_-]/g, '')}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createDraft(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_EVAL_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:evaluationId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.evaluationId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:evaluationId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.evaluationId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:evaluationId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.evaluationId),
        parsed,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:evaluationId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.evaluationId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:evaluationId/version', (req, res, next) => {
    try {
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.evaluationId),
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:evaluationId/archive', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.evaluationId),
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
