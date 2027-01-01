/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Isolated Express Router for Resource & Budget Planning (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  OPS_BUDGET_SYNTHETIC_BANNER,
  type OpsBudgetClass,
  type OpsBudgetPlanCategory,
} from '../../shared/opsBudget.ts';
import type { OpsBudgetService } from '../services/ops/opsBudgetService.ts';

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

export function createOpsBudgetRoutes(
  service: OpsBudgetService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'bgt-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'bgt-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-budget-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  // ---- Resource & Budget Plans ----
  router.get('/plans', (req, res, next) => {
    try {
      const rawClass = req.query.budgetClass;
      const budgetClass: OpsBudgetClass | undefined =
        rawClass === 'CAPEX' || rawClass === 'OPEX' ? rawClass : undefined;
      const rawCat = req.query.planCategory;
      const validCats: OpsBudgetPlanCategory[] = [
        'annual_resource',
        'personnel_requirement',
        'vehicle_replacement',
        'equipment_replacement',
        'extinguishing_agent',
        'maintenance_budget',
      ];
      const planCategory =
        typeof rawCat === 'string' && validCats.includes(rawCat as OpsBudgetPlanCategory)
          ? (rawCat as OpsBudgetPlanCategory)
          : undefined;
      const fiscalYear =
        typeof req.query.fiscalYear === 'string' ? req.query.fiscalYear : undefined;

      const items = service.listPlans(
        req.principal!,
        {
          fiscalYear,
          budgetClass,
          planCategory,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'bgt-plans'
      );
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/plans', (req, res, next) => {
    try {
      const item = service.createPlan(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'bgt-plan-add'
      );
      res.status(201).json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/plans/:recordId', (req, res, next) => {
    try {
      const item = service.updatePlanDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'bgt-plan-upd'
      );
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/plans/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitPlanForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'bgt-plan-sub'
      );
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/plans/:recordId/review', (req, res, next) => {
    try {
      const item = service.decidePlanReview(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'bgt-plan-rev'
      );
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/plans/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createPlanRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'bgt-plan-rv'
      );
      res.status(201).json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/plans/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackPlanToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'bgt-plan-rb'
      );
      res.status(201).json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/plans/:recordId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyPlanIntegrity(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'bgt-plan-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  // ---- Realizations (Non-Transactional Synthetic) ----
  router.get('/realizations', (req, res, next) => {
    try {
      const items = service.listRealizations(req.principal!, req.correlationId || 'bgt-rlz');
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/realizations', (req, res, next) => {
    try {
      const item = service.recordRealization(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'bgt-rlz-add'
      );
      res.status(201).json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/realizations/:realizationId/verify', (req, res, next) => {
    try {
      const item = service.verifyRealization(
        req.principal!,
        String(req.params.realizationId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'bgt-rlz-ver'
      );
      res.json({ banner: OPS_BUDGET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
