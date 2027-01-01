import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Permission } from '../../shared/types.ts';
import type { RegulatoryService } from '../services/regulatoryService.ts';
import type { ComparisonService } from '../services/comparisonService.ts';
import type { KnowledgeService } from '../services/knowledgeService.ts';
import { requireGovernanceAction } from '../security/governancePolicy.ts';

const categorySchema = z.enum([
  'peraturan_perundang_undangan',
  'regulasi_teknis_penerbangan',
  'ketentuan_regulator',
  'icao_annexes',
  'icao_documents',
  'civil_aviation_regulations',
  'peraturan_internal_perusahaan',
  'sop_internal',
  'technical_manual',
  'work_instruction',
  'technical_guidance',
  'supporting_references',
]);

const lifecycleStatusSchema = z.enum([
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'SUPERSEDED',
  'REVOKED',
  'ARCHIVED',
  'REJECTED',
]);

const relationshipTypeSchema = z.enum([
  'SUPERSEDES',
  'SUPERSEDED_BY',
  'AMENDS',
  'AMENDED_BY',
  'REVOKES',
  'REVOKED_BY',
  'IMPLEMENTS',
  'REFERENCES',
  'RELATED_TO',
]);

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.');

const registerSchema = z.object({
  documentNumber: z.string().trim().min(2, 'Nomor dokumen minimal 2 karakter.').max(120),
  documentTitle: z.string().trim().min(3, 'Judul dokumen minimal 3 karakter.').max(240),
  documentType: z.string().trim().min(2, 'Jenis dokumen wajib diisi.').max(80),
  issuingAuthority: z.string().trim().min(2, 'Otoritas penerbit wajib diisi.').max(140),
  publicationDate: dateSchema,
  effectiveDate: dateSchema,
  expirationDate: dateSchema.nullable().optional(),
  versionNumber: z.string().trim().min(1, 'Nomor versi wajib diisi.').max(40),
  language: z.enum(['id', 'en', 'bilingual']).default('id'),
  regulatoryCategory: categorySchema,
  operationalDomain: z.string().trim().min(2, 'Domain operasional wajib diisi.').max(120),
  sourceReference: z.string().trim().min(2, 'Referensi sumber wajib diisi.').max(240),
  contentText: z.string().trim().min(10, 'Isi/ekstrak teks regulasi minimal 10 karakter.').max(100000),
  originalFileName: z.string().trim().max(200).optional(),
  mimeType: z.string().trim().max(120).optional(),
  isRestricted: z.boolean().optional(),
  // CR-002B optional metadata
  documentGroup: z.enum(['INT', 'NAT', 'COR', 'APT', 'OPS', 'TEC', 'TRN']).nullable().optional(),
  subCategory: z.string().trim().max(80).nullable().optional(),
  jurisdiction: z.string().trim().max(120).nullable().optional(),
  enactmentDate: dateSchema.nullable().optional(),
  revisionNumber: z.string().trim().max(40).nullable().optional(),
  amendmentNumber: z.string().trim().max(40).nullable().optional(),
  confidentialityLevel: z
    .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
    .nullable()
    .optional(),
  documentOwner: z.string().trim().max(140).nullable().optional(),
  accountableUnit: z.string().trim().max(140).nullable().optional(),
  parentRegulationRef: z.string().trim().max(240).nullable().optional(),
  pageCount: z.number().int().min(1).max(20000).nullable().optional(),
});

const createVersionSchema = z.object({
  versionNumber: z.string().trim().min(1, 'Nomor versi wajib diisi.').max(40),
  contentText: z.string().trim().min(10, 'Isi teks versi minimal 10 karakter.').max(100000),
  changeNote: z.string().trim().min(3, 'Catatan perubahan minimal 3 karakter.').max(600),
  originalFileName: z.string().trim().max(200).optional(),
  mimeType: z.string().trim().max(120).optional(),
});

const transitionSchema = z.object({
  nextStatus: lifecycleStatusSchema,
  note: z.string().trim().max(600).default(''),
});

const relationshipSchema = z.object({
  targetDocumentId: z.string().trim().min(1, 'Dokumen tujuan wajib dipilih.'),
  relationshipType: relationshipTypeSchema,
  evidenceNote: z.string().trim().min(3, 'Catatan bukti relasi minimal 3 karakter.').max(600),
  validated: z.boolean().optional(),
});

const compareSchema = z.object({
  previousDocumentId: z.string().trim().min(1, 'Dokumen sebelumnya wajib dipilih.'),
  previousVersionId: z.string().trim().optional(),
  newDocumentId: z.string().trim().min(1, 'Dokumen baru wajib dipilih.'),
  newVersionId: z.string().trim().optional(),
  scopeNote: z.string().trim().max(600).optional(),
});

const reviewAnalysisSchema = z.object({
  decision: z.enum(['SUBMITTED_FOR_REVIEW', 'VALIDATED', 'RETURNED_FOR_REVISION', 'REJECTED']),
  comment: z.string().trim().max(1000).default(''),
});

const HIGH_RISK_TRANSITIONS = new Set(['APPROVED', 'PUBLISHED', 'SUPERSEDED', 'REVOKED', 'ARCHIVED']);

export function createRegulatoryRoutes(
  regulatoryService: RegulatoryService,
  comparisonService: ComparisonService,
  knowledgeService: KnowledgeService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  // ---- Perbandingan Regulasi (HARUS sebelum route '/:id') ----
  router.post('/compare', requirePermission('documents.update'), (req, res, next) => {
    try {
      const parsed = compareSchema.parse(req.body);
      const result = comparisonService.compare(req.principal!, parsed, req.correlationId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/analyses', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = comparisonService.listAnalyses(req.principal!);
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/analyses/:analysisId', requirePermission('documents.read'), (req, res, next) => {
    try {
      const result = comparisonService.getAnalysis(req.principal!, String(req.params.analysisId));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/analyses/:analysisId/review',
    (req, res, next) => {
      const parsed = reviewAnalysisSchema.safeParse(req.body);
      if (parsed.success && parsed.data.decision === 'SUBMITTED_FOR_REVIEW') {
        requirePermission('documents.update')(req, res, next);
        return;
      }
      requireGovernanceAction('comparison.approve')(req, res, next);
    },
    (req, res, next) => {
      try {
        const parsed = reviewAnalysisSchema.parse(req.body);
        const analysis = comparisonService.review(
          req.principal!,
          String(req.params.analysisId),
          parsed.decision,
          parsed.comment,
          req.correlationId
        );
        res.json({ analysis });
      } catch (err) {
        next(err);
      }
    }
  );

  // ---- Pustaka Regulasi ----
  router.get('/', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = regulatoryService.list(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        group: typeof req.query.group === 'string' ? req.query.group : undefined,
        subCategory: typeof req.query.subCategory === 'string' ? req.query.subCategory : undefined,
        issuingAuthority:
          typeof req.query.issuingAuthority === 'string' ? req.query.issuingAuthority : undefined,
        year: typeof req.query.year === 'string' ? req.query.year : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        version: typeof req.query.version === 'string' ? req.query.version : undefined,
        confidentiality:
          typeof req.query.confidentiality === 'string' ? req.query.confidentiality : undefined,
        language: typeof req.query.language === 'string' ? req.query.language : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('documents.upload'), (req, res, next) => {
    try {
      const parsed = registerSchema.parse(req.body);
      const result = regulatoryService.register(req.principal!, parsed, req.correlationId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('documents.read'), (req, res, next) => {
    try {
      const result = regulatoryService.getById(req.principal!, String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/versions', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = regulatoryService.listVersions(req.principal!, String(req.params.id));
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/versions', requirePermission('documents.upload'), (req, res, next) => {
    try {
      const parsed = createVersionSchema.parse(req.body);
      const result = regulatoryService.createVersion(
        req.principal!,
        String(req.params.id),
        parsed,
        req.correlationId
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/verify-checksum', requirePermission('documents.read'), (req, res, next) => {
    try {
      const versionId = typeof req.query.versionId === 'string' ? req.query.versionId : undefined;
      const verification = regulatoryService.verifyChecksum(
        req.principal!,
        String(req.params.id),
        versionId
      );
      res.json({ verification });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/transition',
    (req, res, next) => {
      const parsed = transitionSchema.safeParse(req.body);
      if (parsed.success && HIGH_RISK_TRANSITIONS.has(parsed.data.nextStatus)) {
        requireGovernanceAction('regulatory.approve_publish')(req, res, next);
        return;
      }
      requirePermission('documents.update')(req, res, next);
    },
    (req, res, next) => {
      try {
        const parsed = transitionSchema.parse(req.body);
        const id = String(req.params.id);
        const document = regulatoryService.transition(
          req.principal!,
          id,
          parsed.nextStatus,
          parsed.note,
          req.correlationId
        );
        knowledgeService.syncDocumentStatusToChunks(id, document.status);
        res.json({ document });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/relationships',
    (req, res, next) => {
      const parsed = relationshipSchema.safeParse(req.body);
      const isStatusChanging =
        parsed.success &&
        (parsed.data.relationshipType === 'SUPERSEDES' || parsed.data.relationshipType === 'REVOKES');
      if (isStatusChanging) {
        requireGovernanceAction('regulatory.relationship_status_change')(req, res, next);
        return;
      }
      requirePermission('documents.update')(req, res, next);
    },
    (req, res, next) => {
      try {
        const parsed = relationshipSchema.parse(req.body);
        const relationship = regulatoryService.addRelationship(
          req.principal!,
          String(req.params.id),
          parsed,
          req.correlationId
        );
        if (parsed.relationshipType === 'SUPERSEDES') {
          knowledgeService.syncDocumentStatusToChunks(parsed.targetDocumentId, 'SUPERSEDED');
        } else if (parsed.relationshipType === 'REVOKES') {
          knowledgeService.syncDocumentStatusToChunks(parsed.targetDocumentId, 'REVOKED');
        }
        res.status(201).json({ relationship });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/scan',
    requirePermission('documents.update'),
    async (req, res, next) => {
      try {
        const versionId =
          typeof req.body?.versionId === 'string' && req.body.versionId.trim()
            ? req.body.versionId.trim()
            : undefined;
        const result = await regulatoryService.scanVersion(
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
