/**
 * ARFF CORE — CR-SDR-001 (SDR-04)
 * Isolated Express Router for Central AI Engine & Extractive RAG (LOCAL SYNTHETIC ONLY).
 *
 * Intentionally NOT mounted on frozen server/app.ts.
 */
import { Router, type RequestHandler } from 'express';
import { SDR_AI_SYNTHETIC_BANNER } from '../../shared/sdrAiEngine.ts';
import type { SdrAiEngineService } from '../services/sdr/sdrAiEngineService.ts';

export function createSdrAiEngineRoutes(
  service: SdrAiEngineService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/adapter/status', async (req, res, next) => {
    try {
      const out = await service.probeGenerativeAdapter(
        req.principal!,
        req.correlationId || 'sdr-ai-adapter'
      );
      res.json({ banner: SDR_AI_SYNTHETIC_BANNER, adapter: out });
    } catch (err) {
      next(err);
    }
  });

  router.post('/query', async (req, res, next) => {
    try {
      const answer = await service.query(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-ai-query'
      );
      res.json({ banner: SDR_AI_SYNTHETIC_BANNER, answer });
    } catch (err) {
      next(err);
    }
  });

  router.get('/history', (req, res, next) => {
    try {
      const items = service.listHistory(req.principal!, req.correlationId || 'sdr-ai-hist');
      res.json({ banner: SDR_AI_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/history/:answerId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyAnswerIntegrity(
          req.principal!,
          String(req.params.answerId),
          req.correlationId || 'sdr-ai-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportHistoryCsv(req.principal!, req.correlationId || 'sdr-ai-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-sdr-ai-rag-history-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
