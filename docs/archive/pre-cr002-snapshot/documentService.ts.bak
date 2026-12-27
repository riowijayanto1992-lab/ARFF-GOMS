import crypto from 'node:crypto';
import type {
  AuthenticatedPrincipal,
  DeletionDecision,
  DocumentRecord,
  DocumentVersion,
} from '../../shared/types.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { buildConfinedStoragePath, validateUploadedFile } from '../security/fileValidation.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';

export interface UploadDocumentInput {
  documentName: string;
  documentType: string;
  moduleCode: string;
  version?: string;
  description?: string;
  changeNote?: string;
  requestedAirportCode?: string;
  file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  };
}

export interface UploadVersionInput {
  version: string;
  changeNote: string;
  file: {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  };
}

export interface ListDocumentsFilters {
  search?: string;
  documentType?: string;
  moduleCode?: string;
  status?: string;
}

export interface UpdateDocumentMetadataInput {
  documentName?: string;
  documentType?: string;
  moduleCode?: string;
  version?: string;
  description?: string;
}

export class DocumentService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  public list(principal: AuthenticatedPrincipal, filters: ListDocumentsFilters): DocumentRecord[] {
    const allowedAirports = new Set(principal.airportScope);
    const searchLower = filters.search?.trim().toLowerCase() ?? '';

    const items: DocumentRecord[] = [];
    for (const doc of this.store.documents.values()) {
      if (!allowedAirports.has(doc.airportCode)) continue;
      if (filters.documentType && doc.documentType !== filters.documentType) continue;
      if (filters.moduleCode && doc.moduleCode !== filters.moduleCode) continue;
      if (filters.status && doc.status !== filters.status) continue;
      if (searchLower) {
        const hay = `${doc.documentId} ${doc.documentName} ${doc.originalFileName} ${doc.documentType} ${doc.moduleCode} ${doc.ownerName}`.toLowerCase();
        if (!hay.includes(searchLower)) continue;
      }
      items.push({ ...doc });
    }

    return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  public getById(principal: AuthenticatedPrincipal, documentId: string): DocumentRecord {
    const doc = this.store.documents.get(documentId);
    if (!doc) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!principal.airportScope.includes(doc.airportCode)) {
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: dokumen berada di luar ruang lingkup bandara Anda.'
      );
    }
    return { ...doc };
  }

  public upload(
    actor: AuthenticatedPrincipal,
    input: UploadDocumentInput,
    correlationId: string
  ): DocumentRecord {
    if (
      input.requestedAirportCode &&
      input.requestedAirportCode.trim().toUpperCase() !== PILOT_AIRPORT.airportCode
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'document',
        resourceId: 'upload',
        result: 'DENIED',
        correlationId,
        metadata: {
          reason: 'airport_scope_manipulation',
          requestedAirportCode: input.requestedAirportCode,
        },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Ruang lingkup bandara yang dikirim tidak diizinkan.'
      );
    }

    const { extension, sanitizedName } = validateUploadedFile(input.file, this.store.config);

    const documentId = `doc_${crypto.randomUUID()}`;
    const versionId = `ver_${crypto.randomUUID()}`;
    const airportCode = PILOT_AIRPORT.airportCode;
    const moduleCode = input.moduleCode.trim().toUpperCase() || 'TATA_KELOLA';
    const storagePath = buildConfinedStoragePath(
      airportCode,
      moduleCode,
      `${documentId}_${versionId}`,
      extension
    );
    const now = new Date().toISOString();
    const versionLabel = input.version?.trim() || '1.0';

    const record: DocumentRecord = {
      documentId,
      documentName: input.documentName.trim() || sanitizedName,
      documentType: input.documentType.trim() || 'SOP / Prosedur',
      moduleCode,
      airportCode,
      ownerUid: actor.uid,
      ownerName: actor.displayName,
      storagePath,
      originalFileName: sanitizedName,
      mimeType: input.file.mimetype.toLowerCase().trim(),
      fileSize: input.file.size,
      version: versionLabel,
      currentVersionId: versionId,
      versionCount: 1,
      status: 'active',
      description: input.description?.trim() || '',
      createdAt: now,
      updatedAt: now,
      deletionRequestedAt: null,
      deletionRequestedBy: null,
      deletionReason: null,
      deletionDecisionAt: null,
      deletionDecisionBy: null,
      deletionDecisionNote: null,
      deletionDecision: null,
    };

    const initialVersion: DocumentVersion = {
      versionId,
      documentId,
      version: versionLabel,
      airportCode,
      storagePath,
      originalFileName: sanitizedName,
      mimeType: record.mimeType,
      fileSize: record.fileSize,
      changeNote: input.changeNote?.trim() || 'Unggahan versi awal dokumen.',
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      createdAt: now,
    };

    let blobWritten = false;
    let metadataWritten = false;

    try {
      if (this.store.faults.failNextStorageWrite) {
        this.store.faults.failNextStorageWrite = false;
        throw new AppError(500, 'STORAGE_WRITE_FAILED', 'Gagal menyimpan file ke penyimpanan.');
      }
      this.store.storageBlobs.set(storagePath, {
        storagePath,
        buffer: Buffer.from(input.file.buffer),
        mimeType: record.mimeType,
        size: record.fileSize,
        createdAt: now,
      });
      blobWritten = true;

      if (this.store.faults.failNextMetadataWrite) {
        this.store.faults.failNextMetadataWrite = false;
        throw new AppError(500, 'METADATA_WRITE_FAILED', 'Gagal menyimpan metadata dokumen.');
      }
      this.store.documents.set(documentId, record);
      this.store.documentVersions.set(documentId, [initialVersion]);
      metadataWritten = true;

      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'document.upload',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: {
          documentId: record.documentId,
          documentName: record.documentName,
          documentType: record.documentType,
          moduleCode: record.moduleCode,
          mimeType: record.mimeType,
          fileSize: record.fileSize,
          version: record.version,
          versionId,
          storagePath: record.storagePath,
        },
        mandatory: true,
      });

      return { ...record };
    } catch (err) {
      if (metadataWritten) {
        this.store.documents.delete(documentId);
        this.store.documentVersions.delete(documentId);
      }
      if (blobWritten) {
        this.store.storageBlobs.delete(storagePath);
      }
      throw err;
    }
  }

  public listVersions(principal: AuthenticatedPrincipal, documentId: string): DocumentVersion[] {
    this.getById(principal, documentId);
    const versions = this.store.documentVersions.get(documentId) ?? [];
    return [...versions]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .map((v) => ({ ...v }));
  }

  public uploadVersion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    input: UploadVersionInput,
    correlationId: string
  ): { document: DocumentRecord; version: DocumentVersion } {
    const existing = this.store.documents.get(documentId);
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!actor.airportScope.includes(existing.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup Anda.');
    }
    if (existing.status !== 'active') {
      throw new AppError(
        409,
        'DOCUMENT_NOT_ACTIVE',
        'Versi baru hanya dapat diunggah untuk dokumen berstatus Aktif.'
      );
    }

    const { extension, sanitizedName } = validateUploadedFile(input.file, this.store.config);
    const versionId = `ver_${crypto.randomUUID()}`;
    const storagePath = buildConfinedStoragePath(
      existing.airportCode,
      existing.moduleCode,
      `${documentId}_${versionId}`,
      extension
    );
    const now = new Date().toISOString();
    const versionLabel = input.version.trim();

    const before = { ...existing };
    const prevVersions = [...(this.store.documentVersions.get(documentId) ?? [])];

    const newVersion: DocumentVersion = {
      versionId,
      documentId,
      version: versionLabel,
      airportCode: existing.airportCode,
      storagePath,
      originalFileName: sanitizedName,
      mimeType: input.file.mimetype.toLowerCase().trim(),
      fileSize: input.file.size,
      changeNote: input.changeNote.trim(),
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      createdAt: now,
    };

    let blobWritten = false;
    let metadataWritten = false;

    try {
      this.store.storageBlobs.set(storagePath, {
        storagePath,
        buffer: Buffer.from(input.file.buffer),
        mimeType: newVersion.mimeType,
        size: newVersion.fileSize,
        createdAt: now,
      });
      blobWritten = true;

      existing.version = versionLabel;
      existing.currentVersionId = versionId;
      existing.versionCount = prevVersions.length + 1;
      existing.storagePath = storagePath;
      existing.originalFileName = sanitizedName;
      existing.mimeType = newVersion.mimeType;
      existing.fileSize = newVersion.fileSize;
      existing.updatedAt = now;
      this.store.documentVersions.set(documentId, [...prevVersions, newVersion]);
      metadataWritten = true;

      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'document.version_upload',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: {
          version: before.version,
          currentVersionId: before.currentVersionId,
          versionCount: before.versionCount,
        },
        afterSnapshot: {
          version: existing.version,
          currentVersionId: existing.currentVersionId,
          versionCount: existing.versionCount,
          changeNote: newVersion.changeNote,
        },
        mandatory: true,
      });

      return { document: { ...existing }, version: { ...newVersion } };
    } catch (err) {
      if (metadataWritten) {
        this.store.documents.set(documentId, before);
        this.store.documentVersions.set(documentId, prevVersions);
      }
      if (blobWritten) {
        this.store.storageBlobs.delete(storagePath);
      }
      throw err;
    }
  }

  public getVersionForDownload(
    actor: AuthenticatedPrincipal,
    documentId: string,
    versionId: string,
    correlationId: string
  ): { version: DocumentVersion; buffer: Buffer } {
    const doc = this.getById(actor, documentId);
    const versions = this.store.documentVersions.get(documentId) ?? [];
    const target = versions.find((v) => v.versionId === versionId);
    if (!target) {
      throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi dokumen tidak ditemukan.');
    }

    const blob = this.store.storageBlobs.get(target.storagePath);
    if (!blob) {
      throw new AppError(404, 'STORAGE_OBJECT_MISSING', 'Konten file versi tidak ditemukan di penyimpanan.');
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: doc.airportCode,
      action: 'document.download',
      resourceType: 'document_version',
      resourceId: `${documentId}:${versionId}`,
      result: 'SUCCESS',
      correlationId,
      metadata: { version: target.version, originalFileName: target.originalFileName },
    });

    return { version: { ...target }, buffer: blob.buffer };
  }

  public updateMetadata(
    actor: AuthenticatedPrincipal,
    documentId: string,
    input: UpdateDocumentMetadataInput,
    correlationId: string
  ): DocumentRecord {
    const existing = this.store.documents.get(documentId);
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!actor.airportScope.includes(existing.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup Anda.');
    }
    if (existing.status === 'archived') {
      throw new AppError(
        409,
        'DOCUMENT_ARCHIVED',
        'Metadata dokumen yang telah diarsipkan tidak dapat diubah.'
      );
    }

    const before = { ...existing };
    if (typeof input.documentName === 'string') existing.documentName = input.documentName.trim();
    if (typeof input.documentType === 'string') existing.documentType = input.documentType.trim();
    if (typeof input.moduleCode === 'string') existing.moduleCode = input.moduleCode.trim().toUpperCase();
    if (typeof input.version === 'string') existing.version = input.version.trim();
    if (typeof input.description === 'string') existing.description = input.description.trim();
    existing.updatedAt = new Date().toISOString();

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'document.update',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: before as unknown as Record<string, unknown>,
        afterSnapshot: existing as unknown as Record<string, unknown>,
        mandatory: true,
      });
    } catch (err) {
      this.store.documents.set(documentId, before);
      throw err;
    }

    return { ...existing };
  }

  public getFileForDownload(
    actor: AuthenticatedPrincipal,
    documentId: string,
    correlationId: string
  ): { record: DocumentRecord; buffer: Buffer } {
    const doc = this.store.documents.get(documentId);
    if (!doc) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!actor.airportScope.includes(doc.airportCode)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: PILOT_AIRPORT.airportCode,
        action: 'auth.access_denied',
        resourceType: 'document',
        resourceId: documentId,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'file_outside_airport_scope', documentAirport: doc.airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'File berada di luar ruang lingkup bandara Anda dan tidak dapat diakses.'
      );
    }

    const blob = this.store.storageBlobs.get(doc.storagePath);
    if (!blob) {
      throw new AppError(404, 'STORAGE_OBJECT_MISSING', 'Konten file tidak ditemukan di penyimpanan.');
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: doc.airportCode,
      action: 'document.download',
      resourceType: 'document',
      resourceId: documentId,
      result: 'SUCCESS',
      correlationId,
      metadata: { originalFileName: doc.originalFileName, mimeType: doc.mimeType, version: doc.version },
    });

    return { record: { ...doc }, buffer: blob.buffer };
  }

  public requestDeletion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    reason: string,
    correlationId: string
  ): DocumentRecord {
    const existing = this.store.documents.get(documentId);
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!actor.airportScope.includes(existing.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup Anda.');
    }
    if (existing.status === 'deletion_requested') {
      throw new AppError(409, 'DELETION_ALREADY_REQUESTED', 'Permintaan penghapusan sudah diajukan.');
    }
    if (existing.status === 'archived') {
      throw new AppError(409, 'DOCUMENT_ARCHIVED', 'Dokumen sudah berstatus diarsipkan.');
    }

    const before = { ...existing };
    const now = new Date().toISOString();
    existing.status = 'deletion_requested';
    existing.deletionRequestedAt = now;
    existing.deletionRequestedBy = actor.uid;
    existing.deletionReason = reason.trim();
    existing.deletionDecision = null;
    existing.deletionDecisionAt = null;
    existing.deletionDecisionBy = null;
    existing.deletionDecisionNote = null;
    existing.updatedAt = now;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'document.deletion_request',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { status: before.status },
        afterSnapshot: { status: existing.status, deletionReason: existing.deletionReason },
        metadata: { note: 'File historis tetap dipertahankan hingga keputusan tata kelola.' },
        mandatory: true,
      });
    } catch (err) {
      this.store.documents.set(documentId, before);
      throw err;
    }

    return { ...existing };
  }

  public decideDeletionRequest(
    actor: AuthenticatedPrincipal,
    documentId: string,
    decision: DeletionDecision,
    note: string,
    correlationId: string
  ): DocumentRecord {
    const existing = this.store.documents.get(documentId);
    if (!existing) {
      throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }
    if (!actor.airportScope.includes(existing.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup Anda.');
    }
    if (existing.status !== 'deletion_requested') {
      throw new AppError(
        409,
        'NO_PENDING_DELETION',
        'Tidak ada permintaan penghapusan aktif pada dokumen ini.'
      );
    }

    const before = { ...existing };
    const now = new Date().toISOString();
    existing.status = decision === 'approved' ? 'archived' : 'active';
    existing.deletionDecision = decision;
    existing.deletionDecisionAt = now;
    existing.deletionDecisionBy = actor.uid;
    existing.deletionDecisionNote = note.trim();
    existing.updatedAt = now;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: decision === 'approved' ? 'document.deletion_approve' : 'document.deletion_reject',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { status: before.status, deletionReason: before.deletionReason },
        afterSnapshot: {
          status: existing.status,
          deletionDecision: existing.deletionDecision,
          deletionDecisionNote: existing.deletionDecisionNote,
        },
        metadata: {
          note:
            decision === 'approved'
              ? 'Dokumen diarsipkan sesuai persetujuan; riwayat file tetap disimpan.'
              : 'Permintaan penghapusan ditolak; dokumen dipulihkan ke status Aktif.',
        },
        mandatory: true,
      });
    } catch (err) {
      this.store.documents.set(documentId, before);
      throw err;
    }

    return { ...existing };
  }
}
