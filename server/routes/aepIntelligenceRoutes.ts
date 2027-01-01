/**
 * ARFF CORE — CR-AEP-001 Increment 11
 * Isolated Express Router for Exercise Intelligence Dashboard
 * (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 11
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import {
  AEP_INTEL_DISCLAIMER,
  AEP_INTEL_HONESTY_NOTICE,
  AEP_SYNTHETIC_BANNER,
} from '../../shared/aepIntelligence.ts';
import type { AepIntelligenceService } from '../services/aep/aepIntelligenceService.ts';

function readFilter(query: Record<string, unknown>) {
  return {
    fromDate: typeof query.fromDate === 'string' && query.fromDate.trim() ? query.fromDate.trim() : undefined,
    toDate: typeof query.toDate === 'string' && query.toDate.trim() ? query.toDate.trim() : undefined,
    airportCode: typeof query.airportCode === 'string' && query.airportCode.trim() ? query.airportCode.trim().toUpperCase() : undefined,
  };
}

export function createAepIntelligenceRoutes(
  service: AepIntelligenceService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/snapshot', (req, res, next) => {
    try {
      const snapshot = service.getSnapshot(
        req.principal!,
        readFilter(req.query as Record<string, unknown>),
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_INTEL_DISCLAIMER,
        honestyNotice: AEP_INTEL_HONESTY_NOTICE,
        snapshot,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(
        req.principal!,
        readFilter(req.query as Record<string, unknown>),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'attachment; filename="exercise-intelligence-traceability.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
