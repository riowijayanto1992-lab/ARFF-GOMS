/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Isolated Express Router for Vehicle & Fleet Management (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { OPS_FLEET_SYNTHETIC_BANNER, type OpsVehicleStatus } from '../../shared/opsFleet.ts';
import type { OpsMasterApprovalStatus } from '../../shared/opsMasterData.ts';
import type { OpsFleetService } from '../services/ops/opsFleetService.ts';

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

const VALID_APPROVALS: readonly OpsMasterApprovalStatus[] = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'archived',
];

const VALID_STATUSES: readonly OpsVehicleStatus[] = [
  'serviceable',
  'limited',
  'unserviceable',
  'out_of_service',
];

export function createOpsFleetRoutes(
  service: OpsFleetService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/references', (req, res, next) => {
    try {
      const refs = service.getReadOnlyReferences(req.principal!, req.correlationId || 'flt-refs');
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, ...refs });
    } catch (err) {
      next(err);
    }
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getReadinessDashboard(req.principal!, req.correlationId || 'flt-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const stRaw = typeof req.query.operationalStatus === 'string' ? req.query.operationalStatus : undefined;
      const appRaw = typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const csv = service.exportFleetCsv(
        req.principal!,
        {
          stationCode: typeof req.query.stationCode === 'string' ? req.query.stationCode : undefined,
          vehicleTypeCode:
            typeof req.query.vehicleTypeCode === 'string' ? req.query.vehicleTypeCode : undefined,
          operationalStatus:
            stRaw && VALID_STATUSES.includes(stRaw as OpsVehicleStatus)
              ? (stRaw as OpsVehicleStatus)
              : undefined,
          approvalStatus:
            appRaw && VALID_APPROVALS.includes(appRaw as OpsMasterApprovalStatus)
              ? (appRaw as OpsMasterApprovalStatus)
              : undefined,
        },
        req.correlationId || 'flt-csv'
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="arff-ops-fleet-synthetic.csv"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/usage', (req, res, next) => {
    try {
      const vehicleRecordId =
        typeof req.query.vehicleRecordId === 'string' ? req.query.vehicleRecordId : undefined;
      const items = service.listUsageLogs(req.principal!, vehicleRecordId, req.correlationId || 'flt-usage');
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/usage', (req, res, next) => {
    try {
      const item = service.recordUsage(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'flt-usage-add'
      );
      res.status(201).json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/defects', (req, res, next) => {
    try {
      const vehicleRecordId =
        typeof req.query.vehicleRecordId === 'string' ? req.query.vehicleRecordId : undefined;
      const items = service.listDefects(req.principal!, vehicleRecordId, req.correlationId || 'flt-defects');
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects', (req, res, next) => {
    try {
      const item = service.reportDefect(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'flt-defect-add'
      );
      res.status(201).json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects/:defectId/submit-verify', (req, res, next) => {
    try {
      const item = service.submitDefectForVerification(
        req.principal!,
        String(req.params.defectId),
        req.correlationId || 'flt-defect-sub'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects/:defectId/verify', (req, res, next) => {
    try {
      const item = service.verifyAndCloseDefect(
        req.principal!,
        String(req.params.defectId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'flt-defect-ver'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/vehicles', (req, res, next) => {
    try {
      const stRaw = typeof req.query.operationalStatus === 'string' ? req.query.operationalStatus : undefined;
      const appRaw = typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const items = service.listVehicles(
        req.principal!,
        {
          stationCode: typeof req.query.stationCode === 'string' ? req.query.stationCode : undefined,
          vehicleTypeCode:
            typeof req.query.vehicleTypeCode === 'string' ? req.query.vehicleTypeCode : undefined,
          operationalStatus:
            stRaw && VALID_STATUSES.includes(stRaw as OpsVehicleStatus)
              ? (stRaw as OpsVehicleStatus)
              : undefined,
          approvalStatus:
            appRaw && VALID_APPROVALS.includes(appRaw as OpsMasterApprovalStatus)
              ? (appRaw as OpsMasterApprovalStatus)
              : undefined,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'flt-list'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/vehicles/:recordId/versions', (req, res, next) => {
    try {
      const versions = service.getVehicleVersionHistory(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'flt-versions'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, versions, total: versions.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/vehicles/:recordId/verify', (req, res, next) => {
    try {
      const result = service.verifyVehicleIntegrity(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'flt-verify'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/vehicles/:recordId', (req, res, next) => {
    try {
      const item = service.getVehicleById(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'flt-get'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles', (req, res, next) => {
    try {
      const item = service.createVehicle(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'flt-create'
      );
      res.status(201).json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/vehicles/:recordId', (req, res, next) => {
    try {
      const item = service.updateVehicleDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'flt-patch'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitVehicleForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'flt-submit'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideVehicleReview(
        req.principal!,
        String(req.params.recordId),
        parsed,
        req.correlationId || 'flt-review'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createVehicleRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'flt-revise'
      );
      res.status(201).json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackVehicleToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'flt-rollback'
      );
      res.status(201).json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/vehicles/:recordId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archiveVehicle(
        req.principal!,
        String(req.params.recordId),
        parsed.reason,
        req.correlationId || 'flt-archive'
      );
      res.json({ banner: OPS_FLEET_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
