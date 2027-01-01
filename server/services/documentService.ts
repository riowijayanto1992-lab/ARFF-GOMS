import crypto from 'node:crypto';
import type {
  AuthenticatedPrincipal,
  DeletionDecision,
  DocumentRecord,
  DocumentVersion,
} from '../../shared/types.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import {
  validateMalwareScanRecordForVersion,
  type FileSecurityStatus,
} from '../../shared/documentLifecycle.ts';
import { normalizeModuleCode } from '../../shared/storagePolicy.ts';
import { buildConfinedStoragePath, validateUploadedFile } from '../security/fileValidation.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';
import { sha256Hex } from './knowledgeEligibility.ts';
import {
  UnconfiguredMalwareScanner,
  executeFailClosedScan,
  type MalwareScannerProvider,
} from './malwareScanner.ts';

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
  private readonly scanner: MalwareScannerProvider;
  private readonly activeLocks = new Set<string>();

  constructor(
    store: MemoryStore,
    audit: AuditService,
    scanner: MalwareScannerProvider = new UnconfiguredMalwareScanner()
  ) {
    this.store = store;
    this.audit = audit;
    this.scanner = scanner;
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
    const moduleCode = normalizeModuleCode(input.moduleCode, 'TATA_KELOLA');
    const storagePath = buildConfinedStoragePath(
      airportCode,
      moduleCode,
      documentId,
      extension,
      `${versionId}_${sanitizedName}`
    );
    const now = new Date().toISOString();
    const versionLabel = input.version?.trim() || '1.0';
    const checksum = sha256Hex(input.file.buffer);

    // CR-002C Stage 1 Remediation: Fail-closed — new uploads NEVER start as 'active' or 'CLEAN'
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
      status: 'quarantined',
      previousStatus: null,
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
      sha256Checksum: checksum,
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
      scanRecord: null,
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
      sha256Checksum: checksum,
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
      scanRecord: null,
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
          sha256Checksum: checksum,
          status: record.status,
          fileSecurityStatus: record.fileSecurityStatus,
          storagePath: record.storagePath,
        },
        mandatory: true,
      });

      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'document.quarantine_assign',
        resourceType: 'document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: {
          versionId,
          fileSecurityStatus: 'QUARANTINED',
          reason: 'NEW_UPLOAD_PENDING_SCAN',
        },
      });

      this.store.persistence?.saveDocument(record);
      this.store.persistence?.saveDocumentVersion(initialVersion);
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
    if (existing.status !== 'active' && existing.status !== 'quarantined') {
      throw new AppError(
        409,
        'DOCUMENT_NOT_ACTIVE',
        'Versi baru hanya dapat diunggah untuk dokumen berstatus Aktif atau Dikarantina.'
      );
    }

    const { extension, sanitizedName } = validateUploadedFile(input.file, this.store.config);
    const versionId = `ver_${crypto.randomUUID()}`;
    const storagePath = buildConfinedStoragePath(
      existing.airportCode,
      normalizeModuleCode(existing.moduleCode, 'TATA_KELOLA'),
      documentId,
      extension,
      `${versionId}_${sanitizedName}`
    );
    const now = new Date().toISOString();
    const versionLabel = input.version.trim();
    const checksum = sha256Hex(input.file.buffer);

    const before = { ...existing };
    const prevVersions = [...(this.store.documentVersions.get(documentId) ?? [])];

    // New version NEVER inherits CLEAN status or scan record from previous version (LFC-012)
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
      sha256Checksum: checksum,
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      approvalStatus: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
      scanRecord: null,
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
      existing.status = 'quarantined';
      existing.sha256Checksum = checksum;
      existing.fileSecurityStatus = 'QUARANTINED';
      existing.processingStatus = 'NOT_STARTED';
      existing.approvalStatus = 'DRAFT';
      existing.validityStatus = 'NOT_VERIFIED';
      existing.publicationStatus = 'NOT_PUBLISHED';
      existing.scanRecord = null;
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
          fileSecurityStatus: before.fileSecurityStatus ?? 'QUARANTINED',
        },
        afterSnapshot: {
          version: existing.version,
          currentVersionId: existing.currentVersionId,
          versionCount: existing.versionCount,
          sha256Checksum: checksum,
          fileSecurityStatus: 'QUARANTINED',
          changeNote: newVersion.changeNote,
        },
        mandatory: true,
      });

      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'document.quarantine_assign',
        resourceType: 'document_version',
        resourceId: `${documentId}:${versionId}`,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: { fileSecurityStatus: 'QUARANTINED', reason: 'NEW_VERSION_PENDING_SCAN' },
      });

      this.store.persistence?.saveDocument(existing);
      this.store.persistence?.saveDocumentVersion(newVersion);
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

  public async scanVersion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    versionId: string | undefined,
    correlationId: string
  ): Promise<{ document: DocumentRecord; version: DocumentVersion; verifiedClean: boolean; reason: string }> {
    if (this.activeLocks.has(documentId)) {
      throw new AppError(409, 'CONCURRENT_MODIFICATION', 'Operasi keamanan lain sedang berlangsung pada dokumen ini.');
    }
    this.activeLocks.add(documentId);
    try {
      const doc = this.store.documents.get(documentId);
      if (!doc) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
      if (!actor.airportScope.includes(doc.airportCode)) {
        throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup Anda.');
      }
      const versions = this.store.documentVersions.get(documentId) ?? [];
      const targetId = versionId ?? doc.currentVersionId;
      const target = versions.find((v) => v.versionId === targetId);
      if (!target) throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi dokumen tidak ditemukan.');
      const blob = this.store.storageBlobs.get(target.storagePath);
      if (!blob) throw new AppError(404, 'STORAGE_OBJECT_MISSING', 'Konten file tidak ditemukan di penyimpanan.');

      const actualChecksum = sha256Hex(blob.buffer);
      if (target.sha256Checksum && target.sha256Checksum !== actualChecksum) {
        target.fileSecurityStatus = 'QUARANTINED';
        target.scanRecord = null;
        if (doc.currentVersionId === target.versionId) {
          doc.fileSecurityStatus = 'QUARANTINED';
          doc.status = 'quarantined';
          doc.scanRecord = null;
        }
        this.audit.recordSafe({
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode: doc.airportCode,
          action: 'document.checksum_mismatch',
          resourceType: 'document_version',
          resourceId: `${documentId}:${target.versionId}`,
          result: 'FAILURE',
          correlationId,
          metadata: { storedChecksum: target.sha256Checksum, actualChecksum },
        });
        throw new AppError(409, 'CHECKSUM_MISMATCH', 'Checksum berkas tidak cocok dengan catatan metadata. Pemindaian dibatalkan.');
      }

      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'document.scan_request',
        resourceType: 'document_version',
        resourceId: `${documentId}:${target.versionId}`,
        result: 'SUCCESS',
        correlationId,
        metadata: { scannerProvider: this.scanner.providerId },
      });

      const prevSec: FileSecurityStatus = target.fileSecurityStatus ?? 'QUARANTINED';
      const outcome = await executeFailClosedScan(this.scanner, {
        documentId,
        versionId: target.versionId,
        sha256Checksum: actualChecksum,
        fileName: target.originalFileName,
        mimeType: target.mimeType,
        fileSize: target.fileSize,
        buffer: blob.buffer,
        correlationId,
      });

      // CR-002D Post-scan integrity re-verification (invalidates clearance if file changed during scan)
      const blobAfter = this.store.storageBlobs.get(target.storagePath);
      const postScanChecksum = blobAfter ? sha256Hex(blobAfter.buffer) : null;
      if (!postScanChecksum || postScanChecksum !== actualChecksum) {
        target.fileSecurityStatus = 'QUARANTINED';
        target.scanRecord = null;
        if (doc.currentVersionId === target.versionId) {
          doc.fileSecurityStatus = 'QUARANTINED';
          doc.status = 'quarantined';
          doc.scanRecord = null;
        }
        this.audit.recordSafe({
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode: doc.airportCode,
          action: 'document.checksum_mismatch',
          resourceType: 'document_version',
          resourceId: `${documentId}:${target.versionId}`,
          result: 'FAILURE',
          correlationId,
          metadata: { stage: 'post_scan', storedChecksum: actualChecksum, postScanChecksum },
        });
        throw new AppError(
          409,
          'CHECKSUM_MISMATCH',
          'Integritas berkas berubah selama pemindaian. Hasil pemindaian dibatalkan dan dokumen dikembalikan ke karantina.'
        );
      }

      target.sha256Checksum = actualChecksum;
      target.fileSecurityStatus = outcome.fileSecurityStatus;
      target.scanRecord = outcome.record;

      if (doc.currentVersionId === target.versionId) {
        doc.sha256Checksum = actualChecksum;
        doc.fileSecurityStatus = outcome.fileSecurityStatus;
        doc.scanRecord = outcome.record;
        if (outcome.verifiedClean && doc.status === 'quarantined') {
          doc.previousStatus = doc.status;
          doc.status = 'active';
        } else if (!outcome.verifiedClean && doc.status === 'active') {
          doc.previousStatus = doc.status;
          doc.status = 'quarantined';
        }
        doc.updatedAt = new Date().toISOString();
      }

      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: outcome.verifiedClean ? 'document.scan_result' : 'document.scan_failed',
        resourceType: 'document_version',
        resourceId: `${documentId}:${target.versionId}`,
        result: outcome.verifiedClean ? 'SUCCESS' : 'FAILURE',
        correlationId,
        beforeSnapshot: { fileSecurityStatus: prevSec },
        afterSnapshot: {
          fileSecurityStatus: outcome.fileSecurityStatus,
          scanResult: outcome.record.scanResult,
          scannerProvider: outcome.record.scannerProvider,
          reason: outcome.reason,
        },
      });

      this.store.persistence?.saveDocument(doc);
      this.store.persistence?.saveDocumentVersion(target);
      return {
        document: { ...doc },
        version: { ...target },
        verifiedClean: outcome.verifiedClean,
        reason: outcome.reason,
      };
    } finally {
      this.activeLocks.delete(documentId);
    }
  }

  private assertCleanAndVerifiedForDownload(
    actor: AuthenticatedPrincipal,
    doc: DocumentRecord,
    target: {
      versionId: string;
      storagePath: string;
      sha256Checksum?: string;
      fileSecurityStatus?: FileSecurityStatus;
      scanRecord?: DocumentRecord['scanRecord'];
    },
    correlationId: string
  ): Buffer {
    const secStatus: FileSecurityStatus = target.fileSecurityStatus ?? 'QUARANTINED';
    const scanCheck = target.scanRecord
      ? validateMalwareScanRecordForVersion(
          target.scanRecord,
          doc.documentId,
          target.versionId,
          target.sha256Checksum ?? ''
        )
      : { valid: false, reason: 'SCAN_RECORD_MISSING' };

    const isCurrentVersion = target.versionId === doc.currentVersionId;
    if ((isCurrentVersion && doc.status === 'quarantined') || secStatus !== 'CLEAN' || !scanCheck.valid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'document.quarantine_blocked',
        resourceType: 'document_version',
        resourceId: `${doc.documentId}:${target.versionId}`,
        result: 'DENIED',
        correlationId,
        metadata: {
          reason:
            isCurrentVersion && doc.status === 'quarantined'
              ? 'DOCUMENT_STATUS_QUARANTINED'
              : secStatus !== 'CLEAN'
                ? `FILE_SECURITY_${secStatus}`
                : scanCheck.reason,
          fileSecurityStatus: secStatus,
        },
      });
      throw new AppError(
        403,
        'DOCUMENT_QUARANTINED',
        'Dokumen berada dalam karantina dan belum dapat diunduh atau dipratinjau sampai pemeriksaan keamanan selesai.'
      );
    }

    const expectedAirportPrefix = `airports/${doc.airportCode}/`;
    if (
      !target.storagePath ||
      target.storagePath.includes('..') ||
      target.storagePath.includes('\\') ||
      !target.storagePath.startsWith(expectedAirportPrefix)
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'auth.access_denied',
        resourceType: 'document_version',
        resourceId: `${doc.documentId}:${target.versionId}`,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'storage_path_outside_airport_confinement' },
      });
      throw new AppError(
        403,
        'INVALID_STORAGE_PATH',
        'Jalur penyimpanan dokumen tidak sah atau berada di luar isolasi bandara.'
      );
    }

    const blob = this.store.storageBlobs.get(target.storagePath);
    if (!blob) {
      throw new AppError(404, 'STORAGE_OBJECT_MISSING', 'Konten file versi tidak ditemukan di penyimpanan.');
    }

    if (!target.sha256Checksum) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'document.checksum_mismatch',
        resourceType: 'document_version',
        resourceId: `${doc.documentId}:${target.versionId}`,
        result: 'DENIED',
        correlationId,
        metadata: { reason: 'checksum_missing' },
      });
      throw new AppError(
        409,
        'CHECKSUM_MISSING',
        'Checksum integritas berkas tidak tersedia. Unduhan diblokir secara fail-closed.'
      );
    }

    const actualChecksum = sha256Hex(blob.buffer);
    if (actualChecksum !== target.sha256Checksum) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'document.checksum_mismatch',
        resourceType: 'document_version',
        resourceId: `${doc.documentId}:${target.versionId}`,
        result: 'DENIED',
        correlationId,
        metadata: { storedChecksum: target.sha256Checksum, actualChecksum },
      });
      throw new AppError(
        409,
        'CHECKSUM_MISMATCH',
        'Integritas berkas gagal diverifikasi (SHA-256 tidak cocok). Unduhan diblokir.'
      );
    }

    return blob.buffer;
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

    const buffer = this.assertCleanAndVerifiedForDownload(actor, doc, target, correlationId);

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

    return { version: { ...target }, buffer };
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
    if (typeof input.moduleCode === 'string') {
      existing.moduleCode = normalizeModuleCode(input.moduleCode, existing.moduleCode);
    }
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

    this.store.persistence?.saveDocument(existing);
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

    const buffer = this.assertCleanAndVerifiedForDownload(
      actor,
      doc,
      {
        versionId: doc.currentVersionId,
        storagePath: doc.storagePath,
        sha256Checksum: doc.sha256Checksum,
        fileSecurityStatus: doc.fileSecurityStatus,
        scanRecord: doc.scanRecord,
      },
      correlationId
    );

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

    return { record: { ...doc }, buffer };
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
    existing.previousStatus = existing.status;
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

    this.store.persistence?.saveDocument(existing);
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
    const restoredStatus =
      before.previousStatus && before.previousStatus !== 'deletion_requested'
        ? before.previousStatus
        : existing.fileSecurityStatus === 'CLEAN'
          ? 'active'
          : 'quarantined';
    existing.status = decision === 'approved' ? 'archived' : restoredStatus;
    if (decision === 'approved') {
      existing.validityStatus = 'ARCHIVED';
    }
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

    this.store.persistence?.saveDocument(existing);
    return { ...existing };
  }
}
