/**
 * ARFF CORE — CR-AEP-001 Increment 05
 * Isolated Express Router for Tabletop Exercise Simulation (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 05
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_SYNTHETIC_BANNER,
  AEP_TTX_NO_AUTO_SCORE_NOTICE,
  AEP_TTX_SIM_DISCLAIMER,
  type AepTtxSessionStatus,
} from '../../shared/aepTabletopSim.ts';
import type { AepTabletopSimService } from '../services/aep/aepTabletopSimService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

const VALID_STATUSES: readonly AepTtxSessionStatus[] = [
  'draft',
  'scheduled',
  'running',
  'paused',
  'completed',
  'stopped',
  'cancelled',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepTabletopSimRoutes(
  service: AepTabletopSimService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepTtxSessionStatus)
          ? (statusRaw as AepTtxSessionStatus)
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
        disclaimer: AEP_TTX_SIM_DISCLAIMER,
        noAutoScoreNotice: AEP_TTX_NO_AUTO_SCORE_NOTICE,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:sessionId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_TTX_SIM_DISCLAIMER,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:sessionId/replay', (req, res, next) => {
    try {
      const upTo =
        typeof req.query.upToSec === 'string' && /^\d+$/.test(req.query.upToSec)
          ? Number(req.query.upToSec)
          : undefined;
      const replay = service.getReplay(
        req.principal!,
        String(req.params.sessionId),
        upTo,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_TTX_SIM_DISCLAIMER, replay });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:sessionId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportSessionReplayCsv(
        req.principal!,
        String(req.params.sessionId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="ttx-replay-${String(req.params.sessionId).replace(/[^a-zA-Z0-9_-]/g, '')}.csv"`
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.createSession(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_TTX_SIM_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/schedule', (req, res, next) => {
    try {
      const item = service.scheduleSession(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/start', (req, res, next) => {
    try {
      const item = service.startClock(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/pause', (req, res, next) => {
    try {
      const item = service.pauseClock(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/resume', (req, res, next) => {
    try {
      const item = service.resumeClock(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/stop', (req, res, next) => {
    try {
      const item = service.stopOrCompleteClock(req.principal!, String(req.params.sessionId), 'stopped', req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/complete', (req, res, next) => {
    try {
      const item = service.stopOrCompleteClock(req.principal!, String(req.params.sessionId), 'completed', req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/injects', (req, res, next) => {
    try {
      const result = service.deliverInject(req.principal!, String(req.params.sessionId), req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/injects/deliver-due', (req, res, next) => {
    try {
      const result = service.deliverDueScheduledInjects(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/responses', (req, res, next) => {
    try {
      const result = service.recordResponse(req.principal!, String(req.params.sessionId), req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/coordinations', (req, res, next) => {
    try {
      const result = service.recordCoordination(req.principal!, String(req.params.sessionId), req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/coordinations/:coordId/ack', (req, res, next) => {
    try {
      const item = service.acknowledgeCoordination(
        req.principal!,
        String(req.params.sessionId),
        String(req.params.coordId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/observer-notes', (req, res, next) => {
    try {
      const result = service.recordObserverNote(req.principal!, String(req.params.sessionId), req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(req.principal!, String(req.params.sessionId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(req.principal!, String(req.params.sessionId), parsed, req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:sessionId/archive', (req, res, next) => {
    try {
      const parsed = reasonSchema.parse(req.body ?? {});
      const item = service.archive(req.principal!, String(req.params.sessionId), parsed.reason, req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
