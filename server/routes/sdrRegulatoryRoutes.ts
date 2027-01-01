/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Isolated Express Router for Regulatory Knowledge Architecture (LOCAL SYNTHETIC ONLY).
 *
 * Intentionally NOT mounted on frozen server/app.ts.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  SDR_REGULATORY_SYNTHETIC_BANNER,
  type SdrDownstreamConsumer,
  type SdrRegulatoryTier,
} from '../../shared/sdrRegulatoryArchitecture.ts';
import type { SdrRegulatoryService } from '../services/sdr/sdrRegulatoryService.ts';

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

const VALID_TIERS: readonly SdrRegulatoryTier[] = [
  'international_references',
  'national_regulations',
  'corporate_governance',
  'airport_documentation',
  'technical_references',
];

const VALID_CONSUMERS: readonly SdrDownstreamConsumer[] = [
  'regulatory_updates',
  'daily_knowledge_feed',
  'ai_knowledge_assistant',
  'document_presentation_studio',
  'exercise_and_risk_intelligence',
];

export function createSdrRegulatoryRoutes(
  service: SdrRegulatoryService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'sdr-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'sdr-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-sdr-regulatory-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/records', (req, res, next) => {
    try {
      const rawTier = req.query.tier;
      const tier =
        typeof rawTier === 'string' && VALID_TIERS.includes(rawTier as SdrRegulatoryTier)
          ? (rawTier as SdrRegulatoryTier)
          : undefined;
      const items = service.listRecords(
        req.principal!,
        { tier, includeHistorical: req.query.includeHistorical === 'true' },
        req.correlationId || 'sdr-records'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records', (req, res, next) => {
    try {
      const item = service.createRecord(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-create'
      );
      res.status(201).json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/records/:recordId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'sdr-sub'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records/:recordId/review', (req, res, next) => {
    try {
      const item = service.reviewRecord(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-rev'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records/:recordId/publish', (req, res, next) => {
    try {
      const item = service.publishRecord(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'sdr-pub'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'sdr-rv'
      );
      res.status(201).json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/records/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'sdr-rb'
      );
      res.status(201).json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/records/:recordId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyIntegrity(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'sdr-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/relationships', (req, res, next) => {
    try {
      const recordId = typeof req.query.recordId === 'string' ? req.query.recordId : undefined;
      const items = service.listRelationships(
        req.principal!,
        recordId,
        req.correlationId || 'sdr-rels'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/relationships', (req, res, next) => {
    try {
      const result = service.createRelationship(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-rel-add'
      );
      res.status(201).json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/clauses', (req, res, next) => {
    try {
      const item = service.addClause(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-cls-add'
      );
      res.status(201).json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/clauses/consumer/:consumer', (req, res, next) => {
    try {
      const consumer = String(req.params.consumer) as SdrDownstreamConsumer;
      if (!VALID_CONSUMERS.includes(consumer)) {
        res.status(400).json({ code: 'INVALID_CONSUMER', message: `Consumer '${consumer}' tidak dikenal.` });
        return;
      }
      const items = service.listClausesForConsumer(
        req.principal!,
        consumer,
        req.correlationId || 'sdr-cls-cons'
      );
      res.json({ banner: SDR_REGULATORY_SYNTHETIC_BANNER, consumer, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
