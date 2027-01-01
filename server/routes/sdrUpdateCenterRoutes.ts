/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Isolated Express Router for Regulatory Update Center (LOCAL SYNTHETIC ONLY).
 *
 * Intentionally NOT mounted on frozen server/app.ts.
 */
import { Router, type RequestHandler } from 'express';
import {
  SDR_UPDATE_SYNTHETIC_BANNER,
  type SdrHandoverTarget,
  type SdrUpdateRegulatoryStatus,
} from '../../shared/sdrRegulatoryUpdateCenter.ts';
import type { SdrUpdateCenterService } from '../services/sdr/sdrUpdateCenterService.ts';

const VALID_REG_STATUSES: readonly SdrUpdateRegulatoryStatus[] = [
  'ACTIVE',
  'SUPERSEDED',
  'REVOKED',
  'PENDING_VERIFICATION',
];

const VALID_TARGETS: readonly SdrHandoverTarget[] = [
  'daily_knowledge_feed_sdr03',
  'ai_knowledge_assistant',
];

export function createSdrUpdateCenterRoutes(
  service: SdrUpdateCenterService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'sdr-upd-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'sdr-upd-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-sdr-regulatory-updates-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/sources', (req, res, next) => {
    try {
      const items = service.listSources(req.principal!, req.correlationId || 'sdr-upd-src');
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/sources/:sourceId/manual-check', (req, res, next) => {
    try {
      const item = service.recordManualSourceCheck(
        req.principal!,
        String(req.params.sourceId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-chk'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/updates', (req, res, next) => {
    try {
      const rawStatus = req.query.regulatoryStatus;
      const regulatoryStatus =
        typeof rawStatus === 'string' && VALID_REG_STATUSES.includes(rawStatus as SdrUpdateRegulatoryStatus)
          ? (rawStatus as SdrUpdateRegulatoryStatus)
          : undefined;
      const sourceId = typeof req.query.sourceId === 'string' ? req.query.sourceId : undefined;
      const items = service.listUpdates(
        req.principal!,
        { regulatoryStatus, sourceId },
        req.correlationId || 'sdr-upd-list'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/timeline', (req, res, next) => {
    try {
      const items = service.getTimeline(req.principal!, req.correlationId || 'sdr-upd-tl');
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates', (req, res, next) => {
    try {
      const item = service.registerUpdate(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-reg'
      );
      res.status(201).json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates/:updateId/verify-source', (req, res, next) => {
    try {
      const item = service.verifyUpdateSource(
        req.principal!,
        String(req.params.updateId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-ver'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates/:updateId/compare', (req, res, next) => {
    try {
      const item = service.createVersionComparison(
        req.principal!,
        String(req.params.updateId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-cmp'
      );
      res.status(201).json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/comparisons', (req, res, next) => {
    try {
      const items = service.listComparisons(req.principal!, req.correlationId || 'sdr-upd-cmps');
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates/:updateId/impact', (req, res, next) => {
    try {
      const item = service.createImpactAnalysis(
        req.principal!,
        String(req.params.updateId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-imp'
      );
      res.status(201).json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/impacts', (req, res, next) => {
    try {
      const items = service.listImpacts(req.principal!, req.correlationId || 'sdr-upd-imps');
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates/:updateId/submit', (req, res, next) => {
    try {
      const item = service.submitForHumanReview(
        req.principal!,
        String(req.params.updateId),
        req.correlationId || 'sdr-upd-sub'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/updates/:updateId/review', (req, res, next) => {
    try {
      const result = service.humanReview(
        req.principal!,
        String(req.params.updateId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-rev'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/updates/:updateId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyIntegrity(
          req.principal!,
          String(req.params.updateId),
          req.correlationId || 'sdr-upd-int'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/notifications', (req, res, next) => {
    try {
      const items = service.listNotifications(req.principal!, req.correlationId || 'sdr-upd-ntf');
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/notifications/:notificationId/read', (req, res, next) => {
    try {
      const item = service.markNotificationRead(
        req.principal!,
        String(req.params.notificationId),
        req.correlationId || 'sdr-upd-ntf-read'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/handover/:target', (req, res, next) => {
    try {
      const target = String(req.params.target) as SdrHandoverTarget;
      if (!VALID_TARGETS.includes(target)) {
        res.status(400).json({ code: 'INVALID_TARGET', message: `Target handover '${target}' tidak dikenal.` });
        return;
      }
      const items = service.listHandoversForTarget(
        req.principal!,
        target,
        req.correlationId || 'sdr-upd-hnd'
      );
      res.json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, target, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/digests', (req, res, next) => {
    try {
      const item = service.generateDigest(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'sdr-upd-dig'
      );
      res.status(201).json({ banner: SDR_UPDATE_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
