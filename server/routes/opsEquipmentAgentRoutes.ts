/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Isolated Express Router for Equipment & Extinguishing Agent Management (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  OPS_EQUIPMENT_SYNTHETIC_BANNER,
  type OpsEquipmentServiceability,
} from '../../shared/opsEquipmentAgent.ts';
import type { OpsMasterApprovalStatus } from '../../shared/opsMasterData.ts';
import type { OpsEquipmentAgentService } from '../services/ops/opsEquipmentAgentService.ts';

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

const VALID_SVC: readonly OpsEquipmentServiceability[] = [
  'serviceable',
  'limited',
  'unserviceable',
  'quarantined',
];

export function createOpsEquipmentAgentRoutes(
  service: OpsEquipmentAgentService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/references', (req, res, next) => {
    try {
      const refs = service.getReadOnlyReferences(req.principal!, req.correlationId || 'eqp-refs');
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, ...refs });
    } catch (err) {
      next(err);
    }
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      res.json(service.getDashboard(req.principal!, req.correlationId || 'eqp-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const csv = service.exportCsv(req.principal!, req.correlationId || 'eqp-csv');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="arff-ops-equipment-agent-synthetic.csv"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  // ---- Equipment Register ----
  router.get('/equipment', (req, res, next) => {
    try {
      const svcRaw =
        typeof req.query.serviceabilityStatus === 'string'
          ? req.query.serviceabilityStatus
          : undefined;
      const appRaw =
        typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const items = service.listEquipment(
        req.principal!,
        {
          stationCode: typeof req.query.stationCode === 'string' ? req.query.stationCode : undefined,
          serviceabilityStatus:
            svcRaw && VALID_SVC.includes(svcRaw as OpsEquipmentServiceability)
              ? (svcRaw as OpsEquipmentServiceability)
              : undefined,
          approvalStatus:
            appRaw && VALID_APPROVALS.includes(appRaw as OpsMasterApprovalStatus)
              ? (appRaw as OpsMasterApprovalStatus)
              : undefined,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'eqp-list'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/equipment/:recordId/versions', (req, res, next) => {
    try {
      const versions = service.getEquipmentVersionHistory(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'eqp-ver'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, versions, total: versions.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/equipment/:recordId/verify', (req, res, next) => {
    try {
      const result = service.verifyEquipmentIntegrity(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'eqp-hash'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/equipment/:recordId', (req, res, next) => {
    try {
      const item = service.getEquipmentById(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'eqp-get'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment', (req, res, next) => {
    try {
      const item = service.createEquipment(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'eqp-create'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/equipment/:recordId', (req, res, next) => {
    try {
      const item = service.updateEquipmentDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'eqp-patch'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitEquipmentForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'eqp-submit'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideEquipmentReview(
        req.principal!,
        String(req.params.recordId),
        parsed,
        req.correlationId || 'eqp-review'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createEquipmentRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'eqp-revise'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackEquipmentToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'eqp-rollback'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/equipment/:recordId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archiveEquipment(
        req.principal!,
        String(req.params.recordId),
        parsed.reason,
        req.correlationId || 'eqp-archive'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Extinguishing Agent Batches & Movements ----
  router.get('/agents', (req, res, next) => {
    try {
      const items = service.listAgentBatches(req.principal!, req.correlationId || 'agn-list');
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/agents', (req, res, next) => {
    try {
      const item = service.createAgentBatch(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'agn-create'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/agents/movements', (req, res, next) => {
    try {
      const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
      const items = service.listAgentMovements(
        req.principal!,
        batchId,
        req.correlationId || 'agn-mv-list'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/agents/:batchId/movements', (req, res, next) => {
    try {
      const item = service.recordAgentMovement(
        req.principal!,
        String(req.params.batchId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'agn-mv-post'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/agents/movements/:txId/approve', (req, res, next) => {
    try {
      const item = service.approveStockAdjustment(
        req.principal!,
        String(req.params.txId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'agn-adj-app'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  // ---- Defect & Quarantine Register ----
  router.get('/defects', (req, res, next) => {
    try {
      const eqId =
        typeof req.query.equipmentRecordId === 'string' ? req.query.equipmentRecordId : undefined;
      const items = service.listDefects(req.principal!, eqId, req.correlationId || 'edf-list');
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects', (req, res, next) => {
    try {
      const item = service.reportDefect(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'edf-add'
      );
      res.status(201).json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects/:defectId/submit-verify', (req, res, next) => {
    try {
      const item = service.submitDefectForVerification(
        req.principal!,
        String(req.params.defectId),
        req.correlationId || 'edf-sub'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/defects/:defectId/verify', (req, res, next) => {
    try {
      const item = service.verifyAndReleaseDefect(
        req.principal!,
        String(req.params.defectId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'edf-ver'
      );
      res.json({ banner: OPS_EQUIPMENT_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
