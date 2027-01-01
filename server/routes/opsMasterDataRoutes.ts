/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Isolated Express Router for Operational Master Data (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts per Owner Decision OD-OPS-01
 * (Option A: isolated mode) so frozen baselines CR_002F / CR_AEP_001 / CR_STAB_001 remain
 * 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  OPS_MASTER_DOMAINS,
  OPS_SYNTHETIC_BANNER,
  type OpsMasterApprovalStatus,
  type OpsMasterDomain,
} from '../../shared/opsMasterData.ts';
import type { OpsMasterDataService } from '../services/ops/opsMasterDataService.ts';

const reviewSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    comment: z.string().trim().min(3).max(600),
  })
  .strict();

const archiveSchema = z
  .object({
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

const VALID_STATUSES: readonly OpsMasterApprovalStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createOpsMasterDataRoutes(
  service: OpsMasterDataService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const domainRaw = typeof req.query.domain === 'string' ? req.query.domain : undefined;
      const statusRaw =
        typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const domain =
        domainRaw && OPS_MASTER_DOMAINS.includes(domainRaw as OpsMasterDomain)
          ? (domainRaw as OpsMasterDomain)
          : undefined;
      const approvalStatus =
        statusRaw && VALID_STATUSES.includes(statusRaw as OpsMasterApprovalStatus)
          ? (statusRaw as OpsMasterApprovalStatus)
          : undefined;
      const csv = service.exportCsv(
        req.principal!,
        {
          domain,
          approvalStatus,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
        },
        req.correlationId || 'ops-csv'
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-master-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', (req, res, next) => {
    try {
      const domainRaw = typeof req.query.domain === 'string' ? req.query.domain : undefined;
      const statusRaw =
        typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const domain =
        domainRaw && OPS_MASTER_DOMAINS.includes(domainRaw as OpsMasterDomain)
          ? (domainRaw as OpsMasterDomain)
          : undefined;
      const approvalStatus =
        statusRaw && VALID_STATUSES.includes(statusRaw as OpsMasterApprovalStatus)
          ? (statusRaw as OpsMasterApprovalStatus)
          : undefined;
      const items = service.list(
        req.principal!,
        {
          domain,
          approvalStatus,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'ops-list'
      );
      res.json({
        banner: OPS_SYNTHETIC_BANNER,
        dataOrigin: 'SYNTHETIC',
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:recordId/versions', (req, res, next) => {
    try {
      const versions = service.getVersionHistory(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-versions'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, versions, total: versions.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:recordId/verify', (req, res, next) => {
    try {
      const result = service.verifyIntegrity(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-verify'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:recordId', (req, res, next) => {
    try {
      const item = service.getById(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-get'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:domain', (req, res, next) => {
    try {
      const item = service.create(
        req.principal!,
        String(req.params.domain),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'ops-create'
      );
      res.status(201).json({ banner: OPS_SYNTHETIC_BANNER, item });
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
        req.correlationId || 'ops-patch'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-submit'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideReview(
        req.principal!,
        String(req.params.recordId),
        parsed,
        req.correlationId || 'ops-review'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedToDraft(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-reopen'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'ops-revise'
      );
      res.status(201).json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'ops-rollback'
      );
      res.status(201).json({ banner: OPS_SYNTHETIC_BANNER, item });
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
        req.correlationId || 'ops-archive'
      );
      res.json({ banner: OPS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
