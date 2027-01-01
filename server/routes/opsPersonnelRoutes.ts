/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Isolated Express Router for Personnel & Shift Management (LOCAL SYNTHETIC ONLY).
 *
 * NOTE: Intentionally NOT mounted on frozen server/app.ts so frozen baselines
 * CR_002F / CR_AEP_001 / CR_STAB_001 remain 100% untouched.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { OPS_PERSONNEL_SYNTHETIC_BANNER } from '../../shared/opsPersonnel.ts';
import type { OpsMasterApprovalStatus } from '../../shared/opsMasterData.ts';
import type { OpsPersonnelService } from '../services/ops/opsPersonnelService.ts';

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

export function createOpsPersonnelRoutes(
  service: OpsPersonnelService,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/meta', (_req, res) => {
    res.json(service.getMeta());
  });

  router.get('/stations', (req, res, next) => {
    try {
      const stations = service.getReadOnlyStations(req.principal!, req.correlationId || 'per-stations');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, stations, total: stations.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/dashboard', (req, res, next) => {
    try {
      const focusDate = typeof req.query.focusDate === 'string' ? req.query.focusDate : undefined;
      res.json(service.getShiftDashboard(req.principal!, focusDate, req.correlationId || 'per-dash'));
    } catch (err) {
      next(err);
    }
  });

  router.get('/calendar', (req, res, next) => {
    try {
      const cells = service.getCalendarView(req.principal!, req.correlationId || 'per-calendar');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, cells, total: cells.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/readiness', (req, res, next) => {
    try {
      const focusDate = typeof req.query.focusDate === 'string' ? req.query.focusDate : undefined;
      const rows = service.computeStaffingReadiness(
        req.principal!,
        focusDate,
        req.correlationId || 'per-readiness'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, rows, total: rows.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export.csv', (req, res, next) => {
    try {
      const statusRaw =
        typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const approvalStatus =
        statusRaw && VALID_STATUSES.includes(statusRaw as OpsMasterApprovalStatus)
          ? (statusRaw as OpsMasterApprovalStatus)
          : undefined;
      const csv = service.exportRosterCsv(
        req.principal!,
        {
          shiftDate: typeof req.query.shiftDate === 'string' ? req.query.shiftDate : undefined,
          shiftCode: typeof req.query.shiftCode === 'string' ? req.query.shiftCode : undefined,
          pletonCode: typeof req.query.pletonCode === 'string' ? req.query.pletonCode : undefined,
          stationCode: typeof req.query.stationCode === 'string' ? req.query.stationCode : undefined,
          approvalStatus,
        },
        req.correlationId || 'per-csv'
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="arff-ops-roster-synthetic.csv"');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/profiles', (req, res, next) => {
    try {
      const items = service.listProfiles(req.principal!, req.correlationId || 'per-profiles');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/profiles', (req, res, next) => {
    try {
      const item = service.createProfile(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-profile-create'
      );
      res.status(201).json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/positions', (req, res, next) => {
    try {
      const items = service.listPositions(req.principal!, req.correlationId || 'per-positions');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/templates', (req, res, next) => {
    try {
      const items = service.listTemplates(req.principal!, req.correlationId || 'per-templates');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/attendance', (req, res, next) => {
    try {
      const items = service.listAttendance(req.principal!, req.correlationId || 'per-attendance');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/attendance', (req, res, next) => {
    try {
      const item = service.recordAttendance(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-attendance-rec'
      );
      res.status(201).json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.get('/licenses', (req, res, next) => {
    try {
      const items = service.listLicenseSummaries(req.principal!, req.correlationId || 'per-licenses');
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/licenses/port-lookup/:employeeCode', async (req, res, next) => {
    try {
      const result = await service.lookupAcademyPort(
        req.principal!,
        String(req.params.employeeCode),
        req.correlationId || 'per-academy-port'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/roster', (req, res, next) => {
    try {
      const statusRaw =
        typeof req.query.approvalStatus === 'string' ? req.query.approvalStatus : undefined;
      const approvalStatus =
        statusRaw && VALID_STATUSES.includes(statusRaw as OpsMasterApprovalStatus)
          ? (statusRaw as OpsMasterApprovalStatus)
          : undefined;
      const items = service.listRoster(
        req.principal!,
        {
          shiftDate: typeof req.query.shiftDate === 'string' ? req.query.shiftDate : undefined,
          shiftCode: typeof req.query.shiftCode === 'string' ? req.query.shiftCode : undefined,
          pletonCode: typeof req.query.pletonCode === 'string' ? req.query.pletonCode : undefined,
          stationCode: typeof req.query.stationCode === 'string' ? req.query.stationCode : undefined,
          approvalStatus,
          includeHistorical: req.query.includeHistorical === 'true',
        },
        req.correlationId || 'per-roster-list'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/roster/:recordId/versions', (req, res, next) => {
    try {
      const versions = service.getRosterVersionHistory(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-versions'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, versions, total: versions.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/roster/:recordId/verify', (req, res, next) => {
    try {
      const result = service.verifyRosterIntegrity(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-verify'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, ...result });
    } catch (err) {
      next(err);
    }
  });

  router.get('/roster/:recordId', (req, res, next) => {
    try {
      const item = service.getRosterById(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-get'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster', (req, res, next) => {
    try {
      const item = service.createRosterEntry(
        req.principal!,
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-roster-create'
      );
      res.status(201).json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/roster/:recordId', (req, res, next) => {
    try {
      const item = service.updateRosterDraft(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-roster-patch'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/submit', (req, res, next) => {
    try {
      const item = service.submitRosterForReview(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-submit'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/review', (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body ?? {});
      const item = service.decideRosterReview(
        req.principal!,
        String(req.params.recordId),
        parsed,
        req.correlationId || 'per-roster-review'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/reopen', (req, res, next) => {
    try {
      const item = service.reopenRejectedRoster(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-reopen'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/revise', (req, res, next) => {
    try {
      const item = service.createRosterRevision(
        req.principal!,
        String(req.params.recordId),
        req.correlationId || 'per-roster-revise'
      );
      res.status(201).json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/rollback', (req, res, next) => {
    try {
      const parsed = rollbackSchema.parse(req.body ?? {});
      const item = service.rollbackRosterToVersion(
        req.principal!,
        String(req.params.recordId),
        parsed.targetVersionId,
        parsed.reason,
        req.correlationId || 'per-roster-rollback'
      );
      res.status(201).json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/archive', (req, res, next) => {
    try {
      const parsed = archiveSchema.parse(req.body ?? {});
      const item = service.archiveRoster(
        req.principal!,
        String(req.params.recordId),
        parsed.reason,
        req.correlationId || 'per-roster-archive'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/swap-request', (req, res, next) => {
    try {
      const item = service.requestSwap(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-swap-req'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/roster/:recordId/swap-decision', (req, res, next) => {
    try {
      const item = service.decideSwap(
        req.principal!,
        String(req.params.recordId),
        (req.body ?? {}) as Record<string, unknown>,
        req.correlationId || 'per-swap-dec'
      );
      res.json({ banner: OPS_PERSONNEL_SYNTHETIC_BANNER, item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
