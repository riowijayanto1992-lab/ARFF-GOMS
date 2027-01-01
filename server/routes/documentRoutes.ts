import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Permission } from '../../shared/types.ts';
import { AppError } from '../security/sanitize.ts';
import { sanitizeFileName } from '../security/fileValidation.ts';
import type { DocumentService } from '../services/documentService.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 55 * 1024 * 1024,
    files: 1,
  },
});

const updateMetadataSchema = z.object({
  documentName: z.string().min(2).max(160).optional(),
  documentType: z.string().min(2).max(80).optional(),
  moduleCode: z.string().min(2).max(40).optional(),
  version: z.string().min(1).max(30).optional(),
  description: z.string().max(1000).optional(),
});

const deletionRequestSchema = z.object({
  reason: z.string().min(5, 'Alasan permintaan penghapusan minimal 5 karakter.').max(500),
});

const deletionDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().min(5, 'Catatan keputusan minimal 5 karakter.').max(500),
});

export function createDocumentRoutes(
  documentService: DocumentService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = documentService.list(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        documentType: typeof req.query.documentType === 'string' ? req.query.documentType : undefined,
        moduleCode: typeof req.query.moduleCode === 'string' ? req.query.moduleCode : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    requirePermission('documents.upload'),
    upload.single('file'),
    (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'File dokumen wajib dilampirkan.');
        }
        const document = documentService.upload(
          req.principal!,
          {
            documentName:
              typeof req.body.documentName === 'string' ? req.body.documentName : req.file.originalname,
            documentType:
              typeof req.body.documentType === 'string' ? req.body.documentType : 'SOP / Prosedur',
            moduleCode:
              typeof req.body.moduleCode === 'string' ? req.body.moduleCode : 'TATA_KELOLA',
            version: typeof req.body.version === 'string' ? req.body.version : '1.0',
            description: typeof req.body.description === 'string' ? req.body.description : '',
            changeNote: typeof req.body.changeNote === 'string' ? req.body.changeNote : '',
            requestedAirportCode:
              typeof req.body.airportCode === 'string' ? req.body.airportCode : undefined,
            file: {
              originalname: req.file.originalname,
              mimetype: req.file.mimetype,
              size: req.file.size,
              buffer: req.file.buffer,
            },
          },
          req.correlationId
        );
        res.status(201).json({ document });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:documentId', requirePermission('documents.read'), (req, res, next) => {
    try {
      const document = documentService.getById(req.principal!, String(req.params.documentId));
      res.json({ document });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:documentId', requirePermission('documents.update'), (req, res, next) => {
    try {
      const parsed = updateMetadataSchema.parse(req.body);
      const document = documentService.updateMetadata(
        req.principal!,
        String(req.params.documentId),
        parsed,
        req.correlationId
      );
      res.json({ document });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:documentId/versions', requirePermission('documents.read'), (req, res, next) => {
    try {
      const items = documentService.listVersions(req.principal!, String(req.params.documentId));
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:documentId/versions',
    requirePermission('documents.upload'),
    upload.single('file'),
    (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'File revisi wajib dilampirkan.');
        }
        const version = typeof req.body.version === 'string' ? req.body.version.trim() : '';
        const changeNote = typeof req.body.changeNote === 'string' ? req.body.changeNote.trim() : '';
        if (!version) {
          throw new AppError(400, 'VERSION_REQUIRED', 'Nomor versi baru wajib diisi.');
        }
        if (changeNote.length < 3) {
          throw new AppError(400, 'CHANGE_NOTE_REQUIRED', 'Catatan perubahan minimal 3 karakter.');
        }
        const result = documentService.uploadVersion(
          req.principal!,
          String(req.params.documentId),
          {
            version,
            changeNote,
            file: {
              originalname: req.file.originalname,
              mimetype: req.file.mimetype,
              size: req.file.size,
              buffer: req.file.buffer,
            },
          },
          req.correlationId
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:documentId/versions/:versionId/download',
    requirePermission('documents.read'),
    (req, res, next) => {
      try {
        const { version, buffer } = documentService.getVersionForDownload(
          req.principal!,
          String(req.params.documentId),
          String(req.params.versionId),
          req.correlationId
        );
        const isInline = req.query.inline === 'true';
        const safePreviewMimes = new Set([
          'application/pdf',
          'image/png',
          'image/jpeg',
          'text/plain',
          'text/csv',
        ]);
        const disposition = isInline && safePreviewMimes.has(version.mimeType) ? 'inline' : 'attachment';
        const safeDownloadName = sanitizeFileName(version.originalFileName);
        res.setHeader('Content-Type', version.mimeType);
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeDownloadName}"`);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-File-Security-Status', 'CLEAN');
        if (version.sha256Checksum) {
          res.setHeader('X-Document-Sha256', version.sha256Checksum);
        }
        if (disposition === 'inline' && (version.mimeType === 'text/plain' || version.mimeType === 'text/csv')) {
          res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        }
        res.send(buffer);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:documentId/download', requirePermission('documents.read'), (req, res, next) => {
    try {
      const { record, buffer } = documentService.getFileForDownload(
        req.principal!,
        String(req.params.documentId),
        req.correlationId
      );
      const isInline = req.query.inline === 'true';
      const safePreviewMimes = new Set([
        'application/pdf',
        'image/png',
        'image/jpeg',
        'text/plain',
        'text/csv',
      ]);
      const disposition = isInline && safePreviewMimes.has(record.mimeType) ? 'inline' : 'attachment';
      const safeDownloadName = sanitizeFileName(record.originalFileName);
      res.setHeader('Content-Type', record.mimeType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Content-Disposition', `${disposition}; filename="${safeDownloadName}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-File-Security-Status', 'CLEAN');
      if (record.sha256Checksum) {
        res.setHeader('X-Document-Sha256', record.sha256Checksum);
      }
      if (disposition === 'inline' && (record.mimeType === 'text/plain' || record.mimeType === 'text/csv')) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      }
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:documentId/deletion-request',
    requirePermission('documents.delete'),
    (req, res, next) => {
      try {
        const parsed = deletionRequestSchema.parse(req.body);
        const document = documentService.requestDeletion(
          req.principal!,
          String(req.params.documentId),
          parsed.reason,
          req.correlationId
        );
        res.json({ document });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:documentId/deletion-decision',
    requirePermission('documents.delete'),
    (req, res, next) => {
      try {
        const parsed = deletionDecisionSchema.parse(req.body);
        const document = documentService.decideDeletionRequest(
          req.principal!,
          String(req.params.documentId),
          parsed.decision,
          parsed.note,
          req.correlationId
        );
        res.json({ document });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:documentId/scan',
    requirePermission('documents.update'),
    async (req, res, next) => {
      try {
        const versionId =
          typeof req.body?.versionId === 'string' && req.body.versionId.trim()
            ? req.body.versionId.trim()
            : undefined;
        const result = await documentService.scanVersion(
          req.principal!,
          String(req.params.documentId),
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
