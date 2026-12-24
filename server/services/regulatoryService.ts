import crypto from 'node:crypto';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';
import type {
  RegulatoryCategory,
  RegulatoryDocument,
  RegulatoryLifecycleStatus,
  RegulatoryRelationship,
  RegulatoryVersion,
  RelationshipType,
} from '../../shared/knowledgeTypes.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';

function sha256Hex(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

const ALLOWED_TRANSITIONS: Record<RegulatoryLifecycleStatus, RegulatoryLifecycleStatus[]> = {
  DRAFT: ['SUBMITTED', 'ARCHIVED'],
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED', 'DRAFT'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'DRAFT'],
  APPROVED: ['PUBLISHED', 'REJECTED', 'ARCHIVED'],
  PUBLISHED: ['SUPERSEDED', 'REVOKED', 'ARCHIVED'],
  SUPERSEDED: ['ARCHIVED'],
  REVOKED: ['ARCHIVED'],
  ARCHIVED: [],
  REJECTED: ['DRAFT', 'ARCHIVED'],
};

const INVERSE_RELATIONS: Partial<Record<RelationshipType, RelationshipType>> = {
  SUPERSEDES: 'SUPERSEDED_BY',
  SUPERSEDED_BY: 'SUPERSEDES',
  AMENDS: 'AMENDED_BY',
  AMENDED_BY: 'AMENDS',
  REVOKES: 'REVOKED_BY',
  REVOKED_BY: 'REVOKES',
};

export interface RegisterRegulatoryInput {
  documentNumber: string;
  documentTitle: string;
  documentType: string;
  issuingAuthority: string;
  publicationDate: string;
  effectiveDate: string;
  expirationDate?: string | null;
  versionNumber: string;
  language: string;
  regulatoryCategory: RegulatoryCategory;
  operationalDomain: string;
  sourceReference: string;
  contentText: string;
  originalFileName?: string;
  mimeType?: string;
  isRestricted?: boolean;
}

export interface CreateRegulatoryVersionInput {
  versionNumber: string;
  contentText: string;
  changeNote: string;
  originalFileName?: string;
  mimeType?: string;
}

export class RegulatoryService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  private assertScope(principal: AuthenticatedPrincipal, airportCode: string): void {
    if (!principal.airportScope.includes(airportCode)) {
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: dokumen regulasi berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  public list(
    principal: AuthenticatedPrincipal,
    filters: {
      search?: string;
      category?: string;
      issuingAuthority?: string;
      year?: string;
      status?: string;
    } = {}
  ): RegulatoryDocument[] {
    const allowed = new Set(principal.airportScope);
    const s = filters.search?.trim().toLowerCase() ?? '';
    const authFilter = filters.issuingAuthority?.trim().toLowerCase() ?? '';
    const items: RegulatoryDocument[] = [];
    for (const doc of this.store.regulatoryDocuments.values()) {
      if (!allowed.has(doc.airportCode)) continue;
      if (doc.isRestricted && !principal.permissions.includes('documents.update')) continue;
      if (filters.category && doc.regulatoryCategory !== filters.category) continue;
      if (filters.status && doc.status !== filters.status) continue;
      if (authFilter && !doc.issuingAuthority.toLowerCase().includes(authFilter)) continue;
      if (filters.year && !doc.publicationDate.startsWith(filters.year)) continue;
      if (s) {
        const hay = `${doc.documentNumber} ${doc.documentTitle} ${doc.issuingAuthority} ${doc.operationalDomain} ${doc.sourceReference}`.toLowerCase();
        if (!hay.includes(s)) continue;
      }
      items.push({ ...doc });
    }
    return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  public getById(
    principal: AuthenticatedPrincipal,
    documentId: string
  ): {
    document: RegulatoryDocument;
    versions: RegulatoryVersion[];
    relationships: RegulatoryRelationship[];
  } {
    const doc = this.store.regulatoryDocuments.get(documentId);
    if (!doc) {
      throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen regulasi tidak ditemukan.');
    }
    this.assertScope(principal, doc.airportCode);
    if (doc.isRestricted && !principal.permissions.includes('documents.update')) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Anda tidak memiliki akses ke dokumen regulasi terbatas ini.');
    }
    const canSeeRestricted = principal.permissions.includes('documents.update');
    const versions = (this.store.regulatoryVersions.get(documentId) ?? []).map((v) => ({ ...v }));
    const relationships = this.store.regulatoryRelationships
      .filter((r) => {
        if (r.sourceDocumentId !== documentId && r.targetDocumentId !== documentId) return false;
        if (canSeeRestricted) return true;
        const counterpartId = r.sourceDocumentId === documentId ? r.targetDocumentId : r.sourceDocumentId;
        const counterpart = this.store.regulatoryDocuments.get(counterpartId);
        return !counterpart?.isRestricted;
      })
      .map((r) => ({ ...r }));
    return { document: { ...doc }, versions, relationships };
  }

  public listVersions(principal: AuthenticatedPrincipal, documentId: string): RegulatoryVersion[] {
    return this.getById(principal, documentId).versions;
  }

  public register(
    actor: AuthenticatedPrincipal,
    input: RegisterRegulatoryInput,
    correlationId: string
  ): { document: RegulatoryDocument; version: RegulatoryVersion } {
    if (input.isRestricted && !actor.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Hanya peran dengan izin pembaruan dokumen yang dapat menandai regulasi sebagai terbatas (restricted).'
      );
    }
    const docNumber = input.documentNumber.trim().toUpperCase();
    const versionNumber = input.versionNumber.trim();
    const contentText = input.contentText.trim();
    const checksum = sha256Hex(contentText);

    // Duplicate detection across ALL stored versions by (documentNumber + versionNumber) OR exact SHA-256 checksum
    for (const existing of this.store.regulatoryDocuments.values()) {
      if (existing.airportCode !== PILOT_AIRPORT.airportCode) continue;
      const versions = this.store.regulatoryVersions.get(existing.documentId) ?? [];
      if (
        existing.documentNumber.toUpperCase() === docNumber &&
        (existing.currentVersionNumber === versionNumber ||
          versions.some((v) => v.versionNumber === versionNumber))
      ) {
        throw new AppError(
          409,
          'DUPLICATE_DOCUMENT',
          `Dokumen ${docNumber} versi ${versionNumber} sudah terdaftar.`
        );
      }
      if (
        contentText.length > 0 &&
        (existing.sha256Checksum === checksum ||
          versions.some((v) => v.sha256Checksum === checksum))
      ) {
        throw new AppError(
          409,
          'DUPLICATE_CHECKSUM',
          `Konten dokumen identik (SHA-256 cocok) dengan ${existing.documentNumber}.`
        );
      }
    }

    const now = new Date().toISOString();
    const documentId = makeId('reg');
    const versionId = makeId('regv');

    const record: RegulatoryDocument = {
      documentId,
      airportCode: PILOT_AIRPORT.airportCode,
      documentNumber: docNumber,
      documentTitle: input.documentTitle.trim(),
      documentType: input.documentType.trim(),
      issuingAuthority: input.issuingAuthority.trim(),
      publicationDate: input.publicationDate,
      effectiveDate: input.effectiveDate,
      expirationDate: input.expirationDate ?? null,
      currentVersionNumber: versionNumber,
      currentVersionId: versionId,
      versionCount: 1,
      language: input.language,
      regulatoryCategory: input.regulatoryCategory,
      operationalDomain: input.operationalDomain.trim(),
      sourceReference: input.sourceReference.trim(),
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      uploadTimestamp: now,
      validationStatus: 'PENDING',
      approvalStatus: 'DRAFT',
      status: 'DRAFT',
      previousStatus: null,
      sha256Checksum: checksum,
      supersededById: null,
      isRestricted: Boolean(input.isRestricted),
      malwareScanStatus: 'PENDING_INTEGRATION',
      createdAt: now,
      updatedAt: now,
    };

    const version: RegulatoryVersion = {
      versionId,
      documentId,
      airportCode: record.airportCode,
      versionNumber,
      contentText,
      storagePath: null,
      originalFileName: input.originalFileName?.trim() || `${docNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_v${versionNumber}.txt`,
      mimeType: input.mimeType?.trim() || 'text/plain',
      fileSize: Buffer.byteLength(contentText, 'utf8'),
      sha256Checksum: checksum,
      changeNote: 'Registrasi versi awal dokumen regulasi.',
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
    };

    this.store.regulatoryDocuments.set(documentId, record);
    this.store.regulatoryVersions.set(documentId, [version]);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'regulatory.register',
        resourceType: 'regulatory_document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: {
          documentNumber: record.documentNumber,
          versionNumber,
          status: record.status,
          sha256Checksum: checksum,
        },
        mandatory: true,
      });
    } catch (err) {
      this.store.regulatoryDocuments.delete(documentId);
      this.store.regulatoryVersions.delete(documentId);
      throw err;
    }

    this.store.persistence?.saveRegulatoryDocument(record);
    this.store.persistence?.saveRegulatoryVersion(version);
    return { document: { ...record }, version: { ...version } };
  }

  public createVersion(
    actor: AuthenticatedPrincipal,
    documentId: string,
    input: CreateRegulatoryVersionInput,
    correlationId: string
  ): { document: RegulatoryDocument; version: RegulatoryVersion } {
    const doc = this.store.regulatoryDocuments.get(documentId);
    if (!doc) {
      throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen regulasi tidak ditemukan.');
    }
    this.assertScope(actor, doc.airportCode);
    if (doc.isRestricted && !actor.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Anda tidak memiliki akses untuk menambah versi pada dokumen regulasi terbatas ini.'
      );
    }
    if (doc.status === 'REVOKED' || doc.status === 'ARCHIVED') {
      throw new AppError(
        409,
        'REGULATORY_LOCKED',
        'Versi baru tidak dapat ditambahkan pada dokumen yang dicabut atau diarsipkan.'
      );
    }

    const versions = this.store.regulatoryVersions.get(documentId) ?? [];
    const versionNumber = input.versionNumber.trim();
    if (versions.some((v) => v.versionNumber === versionNumber)) {
      throw new AppError(409, 'DUPLICATE_VERSION', `Versi ${versionNumber} sudah ada pada dokumen ini.`);
    }

    const contentText = input.contentText.trim();
    const checksum = sha256Hex(contentText);
    const now = new Date().toISOString();
    const versionId = makeId('regv');
    const newVersion: RegulatoryVersion = {
      versionId,
      documentId,
      airportCode: doc.airportCode,
      versionNumber,
      contentText,
      storagePath: null,
      originalFileName: input.originalFileName?.trim() || `${doc.documentNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_v${versionNumber}.txt`,
      mimeType: input.mimeType?.trim() || 'text/plain',
      fileSize: Buffer.byteLength(contentText, 'utf8'),
      sha256Checksum: checksum,
      changeNote: input.changeNote.trim(),
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
    };

    const beforeDoc = { ...doc };
    versions.push(newVersion);
    this.store.regulatoryVersions.set(documentId, versions);
    doc.currentVersionId = versionId;
    doc.currentVersionNumber = versionNumber;
    doc.versionCount = versions.length;
    doc.sha256Checksum = checksum;
    doc.updatedAt = now;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action: 'regulatory.version_create',
        resourceType: 'regulatory_document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { versionNumber: beforeDoc.currentVersionNumber, checksum: beforeDoc.sha256Checksum },
        afterSnapshot: { versionNumber, checksum, changeNote: newVersion.changeNote },
        mandatory: true,
      });
    } catch (err) {
      versions.pop();
      this.store.regulatoryDocuments.set(documentId, beforeDoc);
      throw err;
    }

    this.store.persistence?.saveRegulatoryDocument(doc);
    this.store.persistence?.saveRegulatoryVersion(newVersion);
    return { document: { ...doc }, version: { ...newVersion } };
  }

  public verifyChecksum(principal: AuthenticatedPrincipal, documentId: string, versionId?: string): {
    documentId: string;
    versionId: string;
    storedChecksum: string;
    computedChecksum: string;
    verified: boolean;
  } {
    const { document, versions } = this.getById(principal, documentId);
    const target = versionId
      ? versions.find((v) => v.versionId === versionId)
      : versions.find((v) => v.versionId === document.currentVersionId);
    if (!target) {
      throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi dokumen tidak ditemukan.');
    }
    const computedChecksum = sha256Hex(target.contentText);
    return {
      documentId,
      versionId: target.versionId,
      storedChecksum: target.sha256Checksum,
      computedChecksum,
      verified: computedChecksum === target.sha256Checksum,
    };
  }

  public transition(
    actor: AuthenticatedPrincipal,
    documentId: string,
    nextStatus: RegulatoryLifecycleStatus,
    note: string,
    correlationId: string
  ): RegulatoryDocument {
    const doc = this.store.regulatoryDocuments.get(documentId);
    if (!doc) {
      throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen regulasi tidak ditemukan.');
    }
    this.assertScope(actor, doc.airportCode);
    if (doc.isRestricted && !actor.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Anda tidak memiliki akses untuk mengubah status dokumen regulasi terbatas ini.'
      );
    }

    const allowed = ALLOWED_TRANSITIONS[doc.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `Transisi status tidak diizinkan dari ${doc.status} ke ${nextStatus}.`
      );
    }

    const before = { ...doc };
    doc.previousStatus = doc.status;
    doc.status = nextStatus;
    doc.approvalStatus = nextStatus;
    if (nextStatus === 'APPROVED' || nextStatus === 'PUBLISHED') {
      doc.validationStatus = 'VALIDATED';
    } else if (nextStatus === 'REJECTED') {
      doc.validationStatus = 'REJECTED';
    }
    doc.updatedAt = new Date().toISOString();

    const action =
      nextStatus === 'PUBLISHED'
        ? 'regulatory.publish'
        : nextStatus === 'REVOKED'
          ? 'regulatory.revoke'
          : nextStatus === 'APPROVED'
            ? 'regulatory.validate'
            : 'regulatory.transition';

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: doc.airportCode,
        action,
        resourceType: 'regulatory_document',
        resourceId: documentId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { status: before.status, validationStatus: before.validationStatus },
        afterSnapshot: { status: doc.status, validationStatus: doc.validationStatus, note: note.trim() },
        mandatory: true,
      });
    } catch (err) {
      this.store.regulatoryDocuments.set(documentId, before);
      throw err;
    }

    this.store.persistence?.saveRegulatoryDocument(doc);
    return { ...doc };
  }

  public addRelationship(
    actor: AuthenticatedPrincipal,
    sourceDocumentId: string,
    input: {
      targetDocumentId: string;
      relationshipType: RelationshipType;
      evidenceNote: string;
      validated?: boolean;
    },
    correlationId: string
  ): RegulatoryRelationship {
    const source = this.store.regulatoryDocuments.get(sourceDocumentId);
    const target = this.store.regulatoryDocuments.get(input.targetDocumentId);
    if (!source || !target) {
      throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen sumber atau tujuan tidak ditemukan.');
    }
    this.assertScope(actor, source.airportCode);
    this.assertScope(actor, target.airportCode);
    if ((source.isRestricted || target.isRestricted) && !actor.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Anda tidak memiliki akses untuk menautkan dokumen regulasi terbatas.'
      );
    }
    if (sourceDocumentId === input.targetDocumentId) {
      throw new AppError(400, 'SELF_RELATIONSHIP', 'Dokumen tidak dapat memiliki relasi ke dirinya sendiri.');
    }

    const targetNextStatus: RegulatoryLifecycleStatus | null =
      input.relationshipType === 'SUPERSEDES'
        ? 'SUPERSEDED'
        : input.relationshipType === 'REVOKES'
          ? 'REVOKED'
          : null;

    if (targetNextStatus) {
      const allowed = ALLOWED_TRANSITIONS[target.status] ?? [];
      if (!allowed.includes(targetNextStatus)) {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          `Transisi status dokumen tujuan tidak diizinkan dari ${target.status} ke ${targetNextStatus}.`
        );
      }
    }

    const now = new Date().toISOString();
    const rel: RegulatoryRelationship = {
      relationshipId: makeId('rel'),
      airportCode: source.airportCode,
      sourceDocumentId,
      targetDocumentId: input.targetDocumentId,
      relationshipType: input.relationshipType,
      evidenceNote: input.evidenceNote.trim(),
      validationState: input.validated ? 'VALIDATED' : 'PENDING_VALIDATION',
      createdByUid: actor.uid,
      createdAt: now,
    };

    const prevRelLength = this.store.regulatoryRelationships.length;
    const beforeTarget = { ...target };

    this.store.regulatoryRelationships.push(rel);

    const inverse = INVERSE_RELATIONS[input.relationshipType];
    if (inverse) {
      this.store.regulatoryRelationships.push({
        relationshipId: makeId('rel'),
        airportCode: target.airportCode,
        sourceDocumentId: input.targetDocumentId,
        targetDocumentId: sourceDocumentId,
        relationshipType: inverse,
        evidenceNote: `Relasi balik otomatis dari ${source.documentNumber}.`,
        validationState: rel.validationState,
        createdByUid: actor.uid,
        createdAt: now,
      });
    }

    if (targetNextStatus === 'SUPERSEDED') {
      target.previousStatus = target.status;
      target.status = 'SUPERSEDED';
      target.supersededById = sourceDocumentId;
      target.updatedAt = now;
    } else if (targetNextStatus === 'REVOKED') {
      target.previousStatus = target.status;
      target.status = 'REVOKED';
      target.updatedAt = now;
    }

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: source.airportCode,
        action: 'regulatory.relationship_create',
        resourceType: 'regulatory_relationship',
        resourceId: rel.relationshipId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: targetNextStatus ? { targetStatus: beforeTarget.status } : undefined,
        afterSnapshot: {
          sourceDocumentId,
          targetDocumentId: input.targetDocumentId,
          relationshipType: input.relationshipType,
          validationState: rel.validationState,
          ...(targetNextStatus ? { targetStatus: target.status } : {}),
        },
        mandatory: Boolean(targetNextStatus),
      });
    } catch (err) {
      this.store.regulatoryRelationships.length = prevRelLength;
      this.store.regulatoryDocuments.set(input.targetDocumentId, beforeTarget);
      throw err;
    }

    this.store.persistence?.saveRegulatoryRelationship(rel);
    if (inverse && this.store.regulatoryRelationships.length > prevRelLength + 1) {
      this.store.persistence?.saveRegulatoryRelationship(
        this.store.regulatoryRelationships[prevRelLength + 1]
      );
    }
    if (targetNextStatus) {
      this.store.persistence?.saveRegulatoryDocument(target);
    }
    return { ...rel };
  }
}
