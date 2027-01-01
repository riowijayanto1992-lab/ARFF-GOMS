/**
 * ARFF CORE — CR-AEP-001 Increment 02
 * Isolated Express Router for Exercise Scenario Builder (SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 02
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_SCENARIO_AI_DISABLED_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepScenarioWorkflowStatus,
} from '../../shared/aepScenarioBuilder.ts';
import type { AepScenarioBuilderService } from '../services/aep/aepScenarioBuilderService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const newVersionSchema = z.object({
  changeSummary: z.string().trim().min(5).max(400),
});

const archiveSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepScenarioWorkflowStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'superseded',
  'archived',
];

export function createAepScenarioBuilderRoutes(
  service: AepScenarioBuilderService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepScenarioWorkflowStatus)
          ? (statusRaw as AepScenarioWorkflowStatus)
          : undefined;
      const items = service.list(
        req.principal!,
        {
          status,
          exerciseTypeCode:
            typeof req.query.exerciseTypeCode === 'string' ? req.query.exerciseTypeCode : undefined,
          emergencyCategoryCode:
            typeof req.query.emergencyCategoryCode === 'string'
              ? req.query.emergencyCategoryCode
              : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
        dataOrigin: 'SYNTHETIC',
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:scenarioId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.scenarioId), req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:scenarioId/versions', (req, res, next) => {
    try {
      const versions = service.listVersionHistory(
        req.principal!,
        String(req.params.scenarioId),
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        versions,
        total: versions.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:scenarioId/export', (req, res, next) => {
    try {
      const exported = service.exportScenarioCsv(
        req.principal!,
        String(req.params.scenarioId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.send(exported.csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createDraft(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({
        banner: AEP_SYNTHETIC_BANNER,
        aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:scenarioId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.scenarioId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:scenarioId/new-version', (req, res, next) => {
    try {
      const parsed = newVersionSchema.parse(req.body ?? {});
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.scenarioId),
        parsed.changeSummary,
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:scenarioId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.scenarioId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:scenarioId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.scenarioId),
        parsed,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:scenarioId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.scenarioId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:scenarioId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.scenarioId),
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
