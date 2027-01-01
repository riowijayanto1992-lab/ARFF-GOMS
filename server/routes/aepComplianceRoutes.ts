/**
 * ARFF CORE — CR-AEP-001 Increment 10
 * Isolated Express Router for Regulatory Compliance Mapping
 * (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 10
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import {
  AEP_COMP_DISCLAIMER,
  AEP_COMP_HONESTY_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepCompRecordStatus,
} from '../../shared/aepCompliance.ts';
import type { AepComplianceService } from '../services/aep/aepComplianceService.ts';

const VALID_STATUSES: readonly AepCompRecordStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

export function createAepComplianceRoutes(
  service: AepComplianceService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/register', (req, res, next) => {
    try {
      const register = service.getVerifiedRegister(req.principal!, req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COMP_DISCLAIMER,
        honestyNotice: AEP_COMP_HONESTY_NOTICE,
        register,
        total: register.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepCompRecordStatus)
          ? (statusRaw as AepCompRecordStatus)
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
        disclaimer: AEP_COMP_DISCLAIMER,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mappingId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.mappingId), req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COMP_DISCLAIMER,
        honestyNotice: AEP_COMP_HONESTY_NOTICE,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mappingId/dashboard', (req, res, next) => {
    try {
      const summary = service.getDashboardSummary(
        req.principal!,
        String(req.params.mappingId),
        req.correlationId
      );
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COMP_DISCLAIMER,
        honestyNotice: AEP_COMP_HONESTY_NOTICE,
        summary,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mappingId/validate', (req, res, next) => {
    try {
      const validation = service.validateRecord(
        req.principal!,
        String(req.params.mappingId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, validation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:mappingId/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(
        req.principal!,
        String(req.params.mappingId),
        req.correlationId
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'attachment; filename="compliance-matrix.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.create(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_COMP_DISCLAIMER,
        item,
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:mappingId', (req, res, next) => {
    try {
      const item = service.update(
        req.principal!,
        String(req.params.mappingId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mappingId/submit', (req, res, next) => {
    try {
      const item = service.submitForReview(
        req.principal!,
        String(req.params.mappingId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mappingId/review', (req, res, next) => {
    try {
      const item = service.review(
        req.principal!,
        String(req.params.mappingId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mappingId/reopen', (req, res, next) => {
    try {
      const item = service.reopen(
        req.principal!,
        String(req.params.mappingId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mappingId/version', (req, res, next) => {
    try {
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.mappingId),
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:mappingId/archive', (req, res, next) => {
    try {
      const item = service.archive(
        req.principal!,
        String(req.params.mappingId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
