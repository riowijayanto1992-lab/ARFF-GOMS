/**
 * ARFF CORE — CR-AEP-001 Increment 09
 * Isolated Express Router for Corrective Action Monitoring (CAPA)
 * (SYNTHETIC — EXERCISE ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts during Increment 09
 * so CR-002F Baseline V1.0 runtime surface remains strictly unchanged until
 * Project Owner authorizes integration.
 */
import { Router, type RequestHandler } from 'express';
import {
  AEP_CAPA_DISCLAIMER,
  AEP_CAPA_HONESTY_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepCapaStatus,
} from '../../shared/aepCapa.ts';
import type { AepCapaService } from '../services/aep/aepCapaService.ts';

const VALID_STATUSES: readonly AepCapaStatus[] = [
  'open',
  'in_progress',
  'pending_verification',
  'closed',
  'reopened',
  'cancelled',
];

export function createAepCapaRoutes(
  service: AepCapaService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/dashboard', (req, res, next) => {
    try {
      const summary = service.getDashboardSummary(req.principal!, req.correlationId);
      res.json({
        banner: AEP_SYNTHETIC_BANNER,
        disclaimer: AEP_CAPA_DISCLAIMER,
        honestyNotice: AEP_CAPA_HONESTY_NOTICE,
        summary,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'attachment; filename="capa-register.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', (req, res, next) => {
    try {
      const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
      const status =
        statusRaw && VALID_STATUSES.includes(statusRaw as AepCapaStatus)
          ? (statusRaw as AepCapaStatus)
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
        disclaimer: AEP_CAPA_DISCLAIMER,
        items,
        total: items.length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:capaId', (req, res, next) => {
    try {
      const item = service.getById(req.principal!, String(req.params.capaId), req.correlationId);
      res.json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_CAPA_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:capaId/validate', (req, res, next) => {
    try {
      const validation = service.validateClosure(
        req.principal!,
        String(req.params.capaId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, validation });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const item = service.create(req.principal!, req.body ?? {}, req.correlationId);
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, disclaimer: AEP_CAPA_DISCLAIMER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/import-aar/:aarId', (req, res, next) => {
    try {
      const body = (req.body ?? {}) as { picUid?: string; picName?: string; targetDueDate?: string };
      const items = service.importFromApprovedAar(
        req.principal!,
        String(req.params.aarId),
        {
          picUid: body.picUid ?? '',
          picName: body.picName ?? '',
          targetDueDate: body.targetDueDate ?? '',
        },
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:capaId/rca', (req, res, next) => {
    try {
      const item = service.updateRca(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/progress', (req, res, next) => {
    try {
      const item = service.updateProgress(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/evidence', (req, res, next) => {
    try {
      const item = service.addCompletionEvidence(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/submit-verification', (req, res, next) => {
    try {
      const item = service.submitForVerification(
        req.principal!,
        String(req.params.capaId),
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/verify', (req, res, next) => {
    try {
      const item = service.recordEffectivenessVerification(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/close', (req, res, next) => {
    try {
      const item = service.closeCapa(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/reopen', (req, res, next) => {
    try {
      const item = service.reopenCapa(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/cancel', (req, res, next) => {
    try {
      const item = service.cancelCapa(
        req.principal!,
        String(req.params.capaId),
        req.body ?? {},
        req.correlationId
      );
      res.json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:capaId/version', (req, res, next) => {
    try {
      const item = service.createNewVersion(
        req.principal!,
        String(req.params.capaId),
        req.correlationId
      );
      res.status(201).json({ banner: AEP_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
