/**
 * ARFF CORE — CR-AEP-001 Increment 04
 * Isolated Express Router for Master Scenario Events List (MSEL) (SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 04
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_MSEL_TRAINING_DISCLAIMER,
  AEP_SYNTHETIC_BANNER,
  type AepMselStatus,
} from '../../shared/aepMsel.ts';
import type { AepMselService } from '../services/aep/aepMselService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const deriveSchema = z.object({
  mselCode: z.string().trim().min(3).max(64).optional(),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .optional(),
  changeSummary: z.string().trim().max(400).optional(),
});

const VALID_STATUSES: readonly AepMselStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepMselRoutes(
  service: AepMselService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepMselStatus)
          ? (statusRaw as AepMselStatus)
          : undefined;
      const items = service.list(
        req.principal!,
        {
          status,
          mselCode: typeof req.query.mselCode === 'string' ? req.query.mselCode : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mselId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.mselId), req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mselId/versions', (req, res, next) => {
    try {
      const items = service.listVersionHistory(
        req.principal!,
        String(req.params.mselId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mselId/validate', (req, res, next) => {
    try {
      const validation = service.validateRecord(
        req.principal!,
        String(req.params.mselId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, validation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mselId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportMselCsv(
        req.principal!,
        String(req.params.mselId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="msel-${String(req.params.mselId).replace(/[^a-zA-Z0-9_-]/g, '')}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createDraft(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_MSEL_TRAINING_DISCLAIMER,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/from-scenario/:scenarioId', (req, res, next) => {
    try {
      const opts = deriveSchema.parse(req.body ?? {});
      const item = service.createFromScenario(
        req.principal!,
        String(req.params.scenarioId),
        opts,
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/from-generated/:generationId', (req, res, next) => {
    try {
      const opts = deriveSchema.parse(req.body ?? {});
      const item = service.createFromGeneratedDraft(
        req.principal!,
        String(req.params.generationId),
        opts,
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:mselId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.mselId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mselId/new-version', (req, res, next) => {
    try {
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.mselId),
        req.body ?? {},
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mselId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.mselId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mselId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.mselId),
        parsed,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mselId/reopen', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.mselId),
        parsed.reason,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mselId/archive', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.mselId),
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
