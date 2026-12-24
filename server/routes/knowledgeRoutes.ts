import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Permission } from '../../shared/types.ts';
import type { KnowledgeService } from '../services/knowledgeService.ts';

const processSchema = z.object({
  allowQuarantineBypassForVerifiedText: z.boolean().optional(),
});

const querySchema = z.object({
  question: z.string().trim().min(3, 'Pertanyaan minimal 3 karakter.').max(1500),
  conversationId: z.string().trim().optional(),
  category: z.string().trim().optional(),
  includeHistorical: z.boolean().optional(),
});

const feedbackSchema = z.object({
  messageId: z.string().trim().min(1, 'ID pesan wajib diisi.'),
  rating: z.enum(['helpful', 'needs_review', 'inaccurate']),
  comment: z.string().trim().max(1000).default(''),
});

export function createKnowledgeRoutes(
  knowledgeService: KnowledgeService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/dashboard', requirePermission('documents.read'), (req, res, next) => {
    try {
      const stats = knowledgeService.getDashboardStats(req.principal!);
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/process/:sourceType/:id',
    requirePermission('documents.upload'),
    (req, res, next) => {
      try {
        const rawType = String(req.params.sourceType);
        if (rawType !== 'sop' && rawType !== 'regulatory') {
          res.status(400).json({
            error: {
              code: 'INVALID_SOURCE_TYPE',
              message: 'Jenis sumber dokumen harus bernilai "regulatory" atau "sop".',
              correlationId: req.correlationId,
            },
          });
          return;
        }
        const sourceType: 'regulatory' | 'sop' = rawType;
        const parsed = processSchema.parse(req.body ?? {});
        const bypassAllowedInEnv = process.env.NODE_ENV !== 'production';
        const job = knowledgeService.processDocument(
          req.principal!,
          sourceType,
          String(req.params.id),
          {
            allowQuarantineBypassForVerifiedText:
              bypassAllowedInEnv &&
              parsed.allowQuarantineBypassForVerifiedText === true &&
              req.principal!.permissions.includes('documents.delete'),
            quarantineBypassAttemptedInProd:
              !bypassAllowedInEnv && parsed.allowQuarantineBypassForVerifiedText === true,
          },
          req.correlationId
        );
        res.status(201).json({ job });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/jobs', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = knowledgeService.listJobs(req.principal!);
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/jobs/:jobId', requirePermission('documents.read'), (req, res, next) => {
    try {
      const job = knowledgeService.getJob(req.principal!, String(req.params.jobId));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = knowledgeService.search(req.principal!, {
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        documentNumber:
          typeof req.query.documentNumber === 'string' ? req.query.documentNumber : undefined,
        issuingAuthority:
          typeof req.query.issuingAuthority === 'string' ? req.query.issuingAuthority : undefined,
        year: typeof req.query.year === 'string' ? req.query.year : undefined,
        article: typeof req.query.article === 'string' ? req.query.article : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        version: typeof req.query.version === 'string' ? req.query.version : undefined,
        includeHistorical: req.query.includeHistorical === 'true',
      });
      res.json({
        items,
        total: items.length,
        authorityDisclaimer:
          'Peringkat relevansi pencarian tidak menentukan hierarki atau kekuatan hukum dokumen.',
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/query', requirePermission('documents.read'), async (req, res, next) => {
    try {
      const parsed = querySchema.parse(req.body);
      const result = await knowledgeService.query(req.principal!, parsed, req.correlationId);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/citations/:citationId', requirePermission('documents.read'), (req, res, next) => {
    try {
      const citation = knowledgeService.getCitation(req.principal!, String(req.params.citationId));
      res.json({ citation });
    } catch (err) {
      next(err);
    }
  });

  router.get('/conversations', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = knowledgeService.listConversations(req.principal!);
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/feedback', requirePermission('documents.read'), (req, res, next) => {
    try {
      const parsed = feedbackSchema.parse(req.body);
      const feedback = knowledgeService.submitFeedback(req.principal!, parsed, req.correlationId);
      res.status(201).json({ feedback });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
