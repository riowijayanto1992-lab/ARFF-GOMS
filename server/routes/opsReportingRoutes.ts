/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Isolated Express Router for Operational Activity & Daily Reporting (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { OPS_REPORTING_SYNTHETIC_BANNER, type OpsReportPeriodType } from '../../shared/opsReporting.ts';
import type { OpsReportingService } from '../services/ops/opsReportingService.ts';

const rollbackSchema = z
  .object({
    targetVersionId: z.string().trim().min(3).max(80),
    reason: z.string().trim().min(3).max(600),
  })
  .strict();

export function createOpsReportingRoutes(
  service: OpsReportingService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'rpt-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'rpt-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-reporting-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  // ---- Daily Operational Logbook ----
  router.get('/logbook', (req, res, next) => {
    try {
      const items = service.listLogbook(req.principal!, req.correlationId || 'rpt-log');
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logbook', (req, res, next) => {
    try {
      const item = service.addLogbookEntry(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-log-add'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Operational Deviations ----
  router.get('/deviations', (req, res, next) => {
    try {
      const items = service.listDeviations(req.principal!, req.correlationId || 'rpt-dev');
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/deviations', (req, res, next) => {
    try {
      const item = service.reportDeviation(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-dev-add'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/deviations/:deviationId/verify', (req, res, next) => {
    try {
      const item = service.verifyDeviation(
        req.principal!,
        String(req.params.deviationId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-dev-ver'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Shift Handovers ----
  router.get('/handovers', (req, res, next) => {
    try {
      const items = service.listHandovers(req.principal!, req.correlationId || 'rpt-hnd');
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/handovers', (req, res, next) => {
    try {
      const item = service.createHandover(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-hnd-add'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/handovers/:handoverId/respond', (req, res, next) => {
    try {
      const item = service.respondHandover(
        req.principal!,
        String(req.params.handoverId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-hnd-resp'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Operational Reports ----
  router.get('/reports', (req, res, next) => {
    try {
      const rawPeriod = req.query.periodType;
      const periodType =
        rawPeriod === 'daily' || rawPeriod === 'monthly' || rawPeriod === 'annual'
          ? (rawPeriod as OpsReportPeriodType)
          : undefined;
      const items = service.listReports(
        req.principal!,
        {
          periodType,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'rpt-list'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/reports/:recordId/printable', (req, res, next) => {
    try {
      res.json(
        service.getPrintableReport(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'rpt-print'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/reports/:recordId/verify', (req, res, next) => {
    try {
      res.json(
        service.verifyReportIntegrity(
          req.principal!,
          String(req.params.recordId),
          req.correlationId || 'rpt-ver'
        )
      );
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports', (req, res, next) => {
    try {
      const item = service.createReport(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-add'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reports/:recordId', (req, res, next) => {
    try {
      const item = service.updateReportDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-upd'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitReportForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'rpt-sub'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports/:recordId/review', (req, res, next) => {
    try {
      const item = service.decideReportReview(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'rpt-rev'
      );
      res.json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createReportRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'rpt-rv'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackReportToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'rpt-rb'
      );
      res.status(201).json({ banner: OPS_REPORTING_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
