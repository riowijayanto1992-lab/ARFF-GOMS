/**
 * ARFF CORE — CR-AEP-001 Increment 01
 * Isolated Express Router for Emergency Exercise Master Data (SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 01
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  AEP_MASTER_DOMAINS,
  AEP_SYNTHETIC_BANNER,
  type AepMasterApprovalStatus,
  type AepMasterDomain,
} from '../../shared/aepMasterData.ts';
import type { AepMasterDataService } from '../services/aep/aepMasterDataService.ts';

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  comment: z.string().trim().min(3).max(600),
});

const archiveSchema = z.object({
  reason: z.string().trim().min(3).max(600),
});

export function createAepMasterDataRoutes(
  service: AepMasterDataService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/lifecycle', (_req, res) => {
    res.json({
      banner: AEP_SYNTHETIC_BANNER,
      dataOrigin: 'SYNTHETIC',
      stages: service.getLifecycleMatrix(),
    });
  });

  router.get('/', (req, res, next) => {
    try {
      const domainRaw = typeof req.query.domain === 'string' ? req.query.domain : undefined;
      const statusRaw = typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const domain =
        domainRaw && AEP_MASTER_DOMAINS.includes(domainRaw as AepMasterDomain)
          ? (domainRaw as AepMasterDomain)
          : undefined;
      const approvalStatus = statusRaw as AepMasterApprovalStatus | undefined;
      const items = service.list(
        req.principal!,
        {
          domain,
          approvalStatus,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        dataOrigin: 'SYNTHETIC',
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:recordId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.recordId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:domain', (req, res, next) => {
    try {
      const domain = String(req.params.domain) as AepMasterDomain;
      const item = service.create(req.principal!, domain, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:recordId', (req, res, next) => {
    try {
      const item = service.updateDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(req.principal!, String(req.params.recordId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(req.principal!, String(req.params.recordId), parsed, req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.recordId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archive(
        req.principal!,
        String(req.params.recordId),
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
