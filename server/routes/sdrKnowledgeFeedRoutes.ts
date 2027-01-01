/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Isolated Express Router for Knowledge Feed & Mobile Experience (LOCAL SYNTHETIC ONLY).
 *
 * Intentionally NOT mounted on frozen server/app.ts.
 */
import { Router, type RequestHandler } from 'express';
import {
  SDR_FEED_CATEGORIES,
  SDR_FEED_SYNTHETIC_BANNER,
  type SdrFeedCategory,
} from '../../shared/sdrKnowledgeFeed.ts';
import type { SdrKnowledgeFeedService } from '../services/sdr/sdrKnowledgeFeedService.ts';

const VALID_CATEGORIES = new Set<string>(SDR_FEED_CATEGORIES.map((c) => c.key));

export function createSdrKnowledgeFeedRoutes(
  service: SdrKnowledgeFeedService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'sdr-feed-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'sdr-feed-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-sdr-knowledge-feed-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/items', (req, res, next) => {
    try {
      const rawCat = req.query.category;
      const category =
        typeof rawCat === 'string' && VALID_CATEGORIES.has(rawCat)
          ? (rawCat as SdrFeedCategory)
          : undefined;
      const search = typeof req.query.q === 'string' ? req.query.q : undefined;
      const bookmarkedOnly = req.query.bookmarkedOnly === 'true';
      const includeUnpublished = req.query.includeUnpublished === 'true';
      const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
      const result = service.listFeed(
        req.principal!,
        {
          category,
          search,
          bookmarkedOnly,
          includeUnpublished,
          limit: Number.isFinite(rawLimit) ? rawLimit : undefined,
        },
        req.correlationId || 'sdr-feed-list'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/items/:itemId', (req, res, next) => {
    try {
      const detail = service.getItemDetail(
        req.principal!,
        String(req.params.itemId),
        req.correlationId || 'sdr-feed-detail'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, ...detail });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:itemId/bookmark', (req, res, next) => {
    try {
      const out = service.toggleBookmark(
        req.principal!,
        String(req.params.itemId),
        req.correlationId || 'sdr-feed-bm'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, ...out });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items', (req, res, next) => {
    try {
      const item = service.createDraft(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-feed-create'
      );
      res.status(201).json({ banner: SDR_FEED_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:itemId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.itemId),
        req.correlationId || 'sdr-feed-sub'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:itemId/review', (req, res, next) => {
    try {
      const item = service.reviewItem(
        req.principal!,
        String(req.params.itemId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-feed-rev'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/items/:itemId/publish', (req, res, next) => {
    try {
      const item = service.publishItem(
        req.principal!,
        String(req.params.itemId),
        req.correlationId || 'sdr-feed-pub'
      );
      res.json({ banner: SDR_FEED_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/items/:itemId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyIntegrity(
          req.principal!,
          String(req.params.itemId),
          req.correlationId || 'sdr-feed-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  return router;
}
