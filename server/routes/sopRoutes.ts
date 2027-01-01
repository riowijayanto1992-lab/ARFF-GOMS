import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Permission } from '../../shared/types.ts';
import type { SopService } from '../services/sopService.ts';
import type { KnowledgeService } from '../services/knowledgeService.ts';
import { requireGovernanceAction } from '../security/governancePolicy.ts';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.');

const createSopSchema = z.object({
  sopNumber: z.string().trim().min(2, 'Nomor SOP minimal 2 karakter.').max(120),
  sopTitle: z.string().trim().min(3, 'Judul SOP minimal 3 karakter.').max(240),
  department: z.string().trim().min(2, 'Unit/Departemen wajib diisi.').max(120),
  processOwner: z.string().trim().min(2, 'Pemilik proses wajib diisi.').max(120),
  version: z.string().trim().min(1, 'Versi wajib diisi.').max(40),
  revisionDate: dateSchema,
  effectiveDate: dateSchema,
  reviewDate: dateSchema,
  approvalAuthority: z.string().trim().min(2, 'Otoritas persetujuan wajib diisi.').max(140),
  relatedRegulationIds: z.array(z.string().trim().min(1)).max(20).optional(),
  linkedFormRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  contentText: z.string().trim().min(10, 'Isi prosedur SOP minimal 10 karakter.').max(100000),
  isRestricted: z.boolean().optional(),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .nullable()
    .optional(),
});

const reviewSchema = z.object({
  decision: z.enum(['UNDER_REVIEW', 'RETURNED_FOR_REVISION']),
  comment: z.string().trim().min(2, 'Catatan tinjauan wajib diisi.').max(1000),
});

const approveSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().trim().min(2, 'Catatan keputusan wajib diisi.').max(1000),
});

const revisionSchema = z.object({
  version: z.string().trim().min(1, 'Versi baru wajib diisi.').max(40),
  contentText: z.string().trim().min(10, 'Isi teks revisi minimal 10 karakter.').max(100000),
  changeNote: z.string().trim().min(3, 'Catatan revisi minimal 3 karakter.').max(600),
});

export function createSopRoutes(
  sopService: SopService,
  knowledgeService: KnowledgeService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = sopService.list(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        department: typeof req.query.department === 'string' ? req.query.department : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('documents.upload'), (req, res, next) => {
    try {
      const parsed = createSopSchema.parse(req.body);
      const result = sopService.create(req.principal!, parsed, req.correlationId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('documents.read'), (req, res, next) => {
    try {
      const result = sopService.getById(req.principal!, String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/submit', requirePermission('documents.upload'), (req, res, next) => {
    try {
      const id = String(req.params.id);
      const sop = sopService.submit(req.principal!, id, req.correlationId);
      knowledgeService.syncDocumentStatusToChunks(id, sop.status);
      res.json({ sop });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/review', requirePermission('documents.update'), (req, res, next) => {
    try {
      const parsed = reviewSchema.parse(req.body);
      const id = String(req.params.id);
      const sop = sopService.review(
        req.principal!,
        id,
        parsed.decision,
        parsed.comment,
        req.correlationId
      );
      knowledgeService.syncDocumentStatusToChunks(id, sop.status);
      res.json({ sop });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/approve', requireGovernanceAction('sop.approve'), (req, res, next) => {
    try {
      const parsed = approveSchema.parse(req.body);
      const id = String(req.params.id);
      const result = sopService.approve(
        req.principal!,
        id,
        parsed.decision,
        parsed.comment,
        req.correlationId
      );
      knowledgeService.syncDocumentStatusToChunks(id, result.sop.status);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/publish', requireGovernanceAction('sop.publish'), (req, res, next) => {
    try {
      const id = String(req.params.id);
      const sop = sopService.publish(req.principal!, id, req.correlationId);
      knowledgeService.syncDocumentStatusToChunks(id, sop.status);
      res.json({ sop });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/versions', requirePermission('documents.upload'), (req, res, next) => {
    try {
      const parsed = revisionSchema.parse(req.body);
      const id = String(req.params.id);
      const result = sopService.createRevision(req.principal!, id, parsed, req.correlationId);
      knowledgeService.syncDocumentStatusToChunks(id, result.sop.status);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/scan',
    requirePermission('documents.update'),
    async (req, res, next) => {
      try {
        const versionId =
          typeof req.body?.versionId === 'string' && req.body.versionId.trim()
            ? req.body.versionId.trim()
            : undefined;
        const result = await sopService.scanVersion(
          req.principal!,
          String(req.params.id),
          versionId,
          req.correlationId
        );
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
