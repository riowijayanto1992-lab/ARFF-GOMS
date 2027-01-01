/**
 * ARFF CORE — CR-AEP-001 Increment 03
 * Isolated Express Router for AI Scenario Generator (SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 03
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_AI_GENERATED_WATERMARK,
  AEP_SYNTHETIC_BANNER,
  AEP_TRAINING_AID_DISCLAIMER,
  type AepGeneratedDraftStatus,
} from '../../shared/aepScenarioGenerator.ts';
import type { AepScenarioGeneratorService } from '../services/aep/aepScenarioGeneratorService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const archiveSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepGeneratedDraftStatus[] = [
  'generated_draft',
  'in_review',
  'approved_promoted',
  'rejected',
  'archived',
];

export function createAepScenarioGeneratorRoutes(
  service: AepScenarioGeneratorService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/providers', (_req, res) => {
    res.json({
      banner: AEP_SYNTHETIC_BANNER,
      watermark: AEP_AI_GENERATED_WATERMARK,
      disclaimer: AEP_TRAINING_AID_DISCLAIMER,
      providers: service.getProviderCatalog(),
    });
  });

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepGeneratedDraftStatus)
          ? (statusRaw as AepGeneratedDraftStatus)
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
        watermark: AEP_AI_GENERATED_WATERMARK,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:generationId', (req, res, next) => {
    try {
      const item = service.getById(
        req.principal!,
        String(req.params.generationId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/generate', async (req, res, next) => {
    try {
      const result = await service.generate(req.principal!, req.body ?? {}, req.correlationId);
      const httpStatus = result.blocked ? 503 : 201;
      res.status(httpStatus).json({
        banner: AEP_SYNTHETIC_BANNER,
        watermark: AEP_AI_GENERATED_WATERMARK,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:generationId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.generationId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:generationId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.generationId),
        parsed,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:generationId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.generationId),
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
