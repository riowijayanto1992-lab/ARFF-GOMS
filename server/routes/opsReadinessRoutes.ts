/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Isolated Express Router for ARFF Category & Operational Readiness (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { OPS_READINESS_SYNTHETIC_BANNER } from '../../shared/opsReadiness.ts';
import type { OpsReadinessService } from '../services/ops/opsReadinessService.ts';

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

export function createOpsReadinessRoutes(
  service: OpsReadinessService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'rdn-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'rdn-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-readiness-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  // ---- ARFF Category Reference Register ----
  router.get('/category-references', (req, res, next) => {
    try {
      const items = service.listCategoryReferences(
        req.principal!,
        { includeHistorical: req.query.includeHistorical === 'true' },
        req.correlationId || 'rdn-cat-list'
      );
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/category-references/:recordId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyCategoryReferenceIntegrity(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'rdn-cat-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.post('/category-references', (req, res, next) => {
    try {
      const item = service.createCategoryReference(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rdn-cat-add'
      );
      res.status(201).json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/category-references/:recordId', (req, res, next) => {
    try {
      const item = service.updateCategoryReferenceDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rdn-cat-upd'
      );
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/category-references/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitCategoryReferenceForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'rdn-cat-sub'
      );
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/category-references/:recordId/review', (req, res, next) => {
    try {
      const item = service.decideCategoryReferenceReview(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rdn-cat-rev'
      );
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/category-references/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createCategoryReferenceRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'rdn-cat-rv'
      );
      res.status(201).json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/category-references/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackCategoryReferenceToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'rdn-cat-rb'
      );
      res.status(201).json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Readiness Assessments ----
  router.get('/assessments', (req, res, next) => {
    try {
      const items = service.listAssessments(req.principal!, req.correlationId || 'rdn-asm-list');
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/assessments/evaluate', (req, res, next) => {
    try {
      const item = service.evaluateReadiness(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rdn-asm-eval'
      );
      res.status(201).json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/assessments/:assessmentId/review', (req, res, next) => {
    try {
      const item = service.reviewAssessment(
        req.principal!,
        String(req.params.assessmentId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rdn-asm-rev'
      );
      res.json({ banner: OPS_READINESS_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
