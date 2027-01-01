import crypto from 'node:crypto';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';
import type { SopApproval, SopDocument, SopStatus, SopVersion } from '../../shared/knowledgeTypes.ts';
import { validateMalwareScanRecordForVersion, type FileSecurityStatus } from '../../shared/documentLifecycle.ts';
import { isConfidentialRestricted, type ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';
import {
  UnconfiguredMalwareScanner,
  executeFailClosedScan,
  type MalwareScannerProvider,
} from './malwareScanner.ts';

function sha256Hex(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

export interface CreateSopInput {
  sopNumber: string;
  sopTitle: string;
  department: string;
  processOwner: string;
  version: string;
  revisionDate: string;
  effectiveDate: string;
  reviewDate: string;
  approvalAuthority: string;
  relatedRegulationIds?: string[];
  linkedFormRefs?: string[];
  contentText: string;
  isRestricted?: boolean;
  confidentialityLevel?: ConfidentialityLevel | null;
}

export class SopService {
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

  private assertScope(principal: AuthenticatedPrincipal, airportCode: string): void {
    if (!principal.airportScope.includes(airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'SOP berada di luar ruang lingkup bandara Anda.');
    }
  }

  public list(
    principal: AuthenticatedPrincipal,
    filters: { search?: string; status?: string; department?: string } = {}
  ): SopDocument[] {
    const allowed = new Set(principal.airportScope);
    const canSeeRestricted = principal.permissions.includes('documents.update');
    const s = filters.search?.trim().toLowerCase() ?? '';
    const items: SopDocument[] = [];
    for (const sop of this.store.sopDocuments.values()) {
      if (!allowed.has(sop.airportCode)) continue;
      if ((sop.isRestricted || isConfidentialRestricted(sop.confidentialityLevel)) && !canSeeRestricted) {
        continue;
      }
      if (filters.status && sop.status !== filters.status) continue;
      if (filters.department && sop.department.toLowerCase() !== filters.department.toLowerCase()) continue;
      if (s) {
        const hay = `${sop.sopNumber} ${sop.sopTitle} ${sop.department} ${sop.processOwner}`.toLowerCase();
        if (!hay.includes(s)) continue;
      }
      items.push({ ...sop, reviewComments: [...sop.reviewComments] });
    }
    return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  public getById(
    principal: AuthenticatedPrincipal,
    sopId: string
  ): { sop: SopDocument; versions: SopVersion[]; approvals: SopApproval[] } {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) {
      throw new AppError(404, 'SOP_NOT_FOUND', 'Dokumen SOP tidak ditemukan.');
    }
    this.assertScope(principal, sop.airportCode);
    const isRestricted = Boolean(sop.isRestricted) || isConfidentialRestricted(sop.confidentialityLevel);
    if (isRestricted && !principal.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Anda tidak memiliki izin untuk mengakses dokumen SOP terbatas ini.'
      );
    }
    return {
      sop: { ...sop, reviewComments: [...sop.reviewComments] },
      versions: (this.store.sopVersions.get(sopId) ?? []).map((v) => ({ ...v })),
      approvals: (this.store.sopApprovals.get(sopId) ?? []).map((a) => ({ ...a })),
    };
  }

  public create(
    actor: AuthenticatedPrincipal,
    input: CreateSopInput,
    correlationId: string
  ): { sop: SopDocument; version: SopVersion } {
    const sopId = makeId('sop');
    const versionId = makeId('sopv');
    const now = new Date().toISOString();
    const contentText = input.contentText.trim();
    const checksum = sha256Hex(contentText);

    const sop: SopDocument = {
      sopId,
      airportCode: PILOT_AIRPORT.airportCode,
      sopNumber: input.sopNumber.trim().toUpperCase(),
      sopTitle: input.sopTitle.trim(),
      department: input.department.trim(),
      processOwner: input.processOwner.trim(),
      currentVersion: input.version.trim(),
      currentVersionId: versionId,
      versionCount: 1,
      revisionDate: input.revisionDate,
      effectiveDate: input.effectiveDate,
      reviewDate: input.reviewDate,
      status: 'DRAFT',
      previousStatus: null,
      relatedRegulationIds: input.relatedRegulationIds ?? [],
      linkedFormRefs: input.linkedFormRefs ?? [],
      approvalAuthority: input.approvalAuthority.trim(),
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      reviewComments: [],
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      approvalStatus5d: 'DRAFT',
      validityStatus: 'NOT_VERIFIED',
      publicationStatus: 'NOT_PUBLISHED',
      scanRecord: null,
      isRestricted:
        Boolean(input.isRestricted) || isConfidentialRestricted(input.confidentialityLevel),
      confidentialityLevel: input.confidentialityLevel ?? null,
      createdAt: now,
      updatedAt: now,
    };

    const version: SopVersion = {
      versionId,
      sopId,
      airportCode: sop.airportCode,
      version: sop.currentVersion,
      contentText,
      changeNote: 'Pembuatan draf awal SOP.',
      sha256Checksum: checksum,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      scanRecord: null,
    };

    this.store.sopDocuments.set(sopId, sop);
    this.store.sopVersions.set(sopId, [version]);
    this.store.sopApprovals.set(sopId, []);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: sop.airportCode,
        action: 'sop.create',
        resourceType: 'sop_document',
        resourceId: sopId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: { sopNumber: sop.sopNumber, version: sop.currentVersion, status: sop.status },
        mandatory: true,
      });
    } catch (err) {
      this.store.sopDocuments.delete(sopId);
      this.store.sopVersions.delete(sopId);
      this.store.sopApprovals.delete(sopId);
      throw err;
    }

    this.store.persistence?.saveSopDocument(sop);
    this.store.persistence?.saveSopVersion(version);
    return { sop: { ...sop }, version: { ...version } };
  }

  public submit(
    actor: AuthenticatedPrincipal,
    sopId: string,
    correlationId: string
  ): SopDocument {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
    this.assertScope(actor, sop.airportCode);
    if (!['DRAFT', 'RETURNED_FOR_REVISION'].includes(sop.status)) {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', `SOP berstatus ${sop.status} tidak dapat diajukan.`);
    }
    const prev = sop.status;
    sop.previousStatus = prev;
    sop.status = 'SUBMITTED';
    sop.updatedAt = new Date().toISOString();

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: sop.airportCode,
      action: 'sop.submit',
      resourceType: 'sop_document',
      resourceId: sopId,
      result: 'SUCCESS',
      correlationId,
      beforeSnapshot: { status: prev },
      afterSnapshot: { status: sop.status },
    });
    this.store.persistence?.saveSopDocument(sop);
    return { ...sop };
  }

  public review(
    actor: AuthenticatedPrincipal,
    sopId: string,
    decision: 'UNDER_REVIEW' | 'RETURNED_FOR_REVISION',
    comment: string,
    correlationId: string
  ): SopDocument {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
    this.assertScope(actor, sop.airportCode);
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(sop.status)) {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', `SOP berstatus ${sop.status} belum siap ditinjau.`);
    }
    const activeVer = (this.store.sopVersions.get(sopId) ?? []).find(
      (v) => v.versionId === sop.currentVersionId
    );
    if (sop.createdByUid === actor.uid || activeVer?.createdByUid === actor.uid) {
      throw new AppError(
        403,
        'SELF_REVIEW_FORBIDDEN',
        'Pembuat draf atau revisi SOP tidak diperbolehkan meninjau dokumennya sendiri.'
      );
    }
    const now = new Date().toISOString();
    const prev = sop.status;
    sop.previousStatus = prev;
    sop.status = decision;
    sop.reviewComments.push({
      reviewerUid: actor.uid,
      reviewerName: actor.displayName,
      reviewerRole: actor.role,
      comment: comment.trim(),
      decision,
      timestamp: now,
    });
    sop.updatedAt = now;

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: sop.airportCode,
      action: 'sop.review',
      resourceType: 'sop_document',
      resourceId: sopId,
      result: 'SUCCESS',
      correlationId,
      beforeSnapshot: { status: prev },
      afterSnapshot: { status: sop.status, comment: comment.trim() },
    });
    this.store.persistence?.saveSopDocument(sop);
    return { ...sop };
  }

  public approve(
    actor: AuthenticatedPrincipal,
    sopId: string,
    decision: 'APPROVED' | 'REJECTED',
    comment: string,
    correlationId: string
  ): { sop: SopDocument; approval: SopApproval } {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
    this.assertScope(actor, sop.airportCode);
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(sop.status)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        `SOP berstatus ${sop.status} tidak berada dalam tahap persetujuan.`
      );
    }
    // Separation of duties: prevent self-approval of either initial draft or active revision
    const activeVer = (this.store.sopVersions.get(sopId) ?? []).find(
      (v) => v.versionId === sop.currentVersionId
    );
    if (sop.createdByUid === actor.uid || activeVer?.createdByUid === actor.uid) {
      throw new AppError(
        403,
        'SELF_APPROVAL_FORBIDDEN',
        'Pembuat draf SOP tidak diperbolehkan menyetujui dokumennya sendiri (Separation of Duties).'
      );
    }

    const now = new Date().toISOString();
    const approval: SopApproval = {
      approvalId: makeId('sopa'),
      sopId,
      airportCode: sop.airportCode,
      approvedVersion: sop.currentVersion,
      approverUid: actor.uid,
      approverName: actor.displayName,
      approverRole: actor.role,
      decision,
      comment: comment.trim(),
      timestamp: now,
    };

    const prev = sop.status;
    const prevPreviousStatus = sop.previousStatus;
    const prevUpdatedAt = sop.updatedAt;
    sop.previousStatus = prev;
    sop.status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
    sop.updatedAt = now;
    const list = this.store.sopApprovals.get(sopId) ?? [];
    list.push(approval);
    this.store.sopApprovals.set(sopId, list);

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: sop.airportCode,
        action: 'sop.approve',
        resourceType: 'sop_document',
        resourceId: sopId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { status: prev },
        afterSnapshot: { status: sop.status, approvedVersion: approval.approvedVersion, decision },
        mandatory: true,
      });
    } catch (err) {
      list.pop();
      sop.status = prev;
      sop.previousStatus = prevPreviousStatus;
      sop.updatedAt = prevUpdatedAt;
      throw err;
    }
    this.store.persistence?.saveSopDocument(sop);
    this.store.persistence?.saveSopApproval(approval);
    return { sop: { ...sop }, approval: { ...approval } };
  }

  public async scanVersion(
    actor: AuthenticatedPrincipal,
    sopId: string,
    versionId: string | undefined,
    correlationId: string
  ): Promise<{ sop: SopDocument; version: SopVersion; verifiedClean: boolean; reason: string }> {
    if (this.activeLocks.has(sopId)) {
      throw new AppError(409, 'CONCURRENT_MODIFICATION', 'Operasi lain sedang berlangsung pada SOP ini.');
    }
    this.activeLocks.add(sopId);
    try {
      const sop = this.store.sopDocuments.get(sopId);
      if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
      this.assertScope(actor, sop.airportCode);
      const versions = this.store.sopVersions.get(sopId) ?? [];
      const target = versions.find((v) => v.versionId === (versionId ?? sop.currentVersionId));
      if (!target) throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi SOP tidak ditemukan.');

      const actualChecksum = sha256Hex(target.contentText);
      if (actualChecksum !== target.sha256Checksum) {
        this.audit.recordSafe({
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode: sop.airportCode,
          action: 'document.checksum_mismatch',
          resourceType: 'sop_document',
          resourceId: sopId,
          result: 'FAILURE',
          correlationId,
        });
        throw new AppError(409, 'CHECKSUM_MISMATCH', 'Checksum isi versi SOP tidak cocok.');
      }

      const outcome = await executeFailClosedScan(this.scanner, {
        documentId: sopId,
        versionId: target.versionId,
        sha256Checksum: actualChecksum,
        fileName: `${sop.sopNumber}_v${target.version}.txt`,
        mimeType: 'text/plain',
        fileSize: Buffer.byteLength(target.contentText, 'utf8'),
        buffer: Buffer.from(target.contentText, 'utf8'),
        correlationId,
      });

      target.fileSecurityStatus = outcome.fileSecurityStatus;
      target.scanRecord = outcome.record;
      if (sop.currentVersionId === target.versionId) {
        sop.fileSecurityStatus = outcome.fileSecurityStatus;
        sop.scanRecord = outcome.record;
        sop.updatedAt = new Date().toISOString();
      }
      this.store.persistence?.saveSopDocument(sop);
      this.store.persistence?.saveSopVersion(target);

      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: sop.airportCode,
        action: outcome.verifiedClean ? 'document.scan_result' : 'document.scan_failed',
        resourceType: 'sop_document',
        resourceId: sopId,
        result: outcome.verifiedClean ? 'SUCCESS' : 'FAILURE',
        correlationId,
        afterSnapshot: { fileSecurityStatus: outcome.fileSecurityStatus, scanResult: outcome.record.scanResult },
      });
      return { sop: { ...sop }, version: { ...target }, verifiedClean: outcome.verifiedClean, reason: outcome.reason };
    } finally {
      this.activeLocks.delete(sopId);
    }
  }

  public publish(
    actor: AuthenticatedPrincipal,
    sopId: string,
    correlationId: string
  ): SopDocument {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
    this.assertScope(actor, sop.airportCode);
    if (sop.status !== 'APPROVED') {
      throw new AppError(
        409,
        'SOP_NOT_APPROVED',
        'SOP hanya dapat diterbitkan setelah berstatus Disetujui (APPROVED).'
      );
    }
    const activeVer = (this.store.sopVersions.get(sopId) ?? []).find(
      (v) => v.versionId === sop.currentVersionId
    );
    const secStatus: FileSecurityStatus =
      activeVer?.fileSecurityStatus ?? sop.fileSecurityStatus ?? 'QUARANTINED';
    const scanValid =
      activeVer?.scanRecord
        ? validateMalwareScanRecordForVersion(
            activeVer.scanRecord,
            sopId,
            activeVer.versionId,
            activeVer.sha256Checksum
          ).valid
        : false;
    if (secStatus !== 'CLEAN' || !scanValid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: sop.airportCode,
        action: 'document.quarantine_blocked',
        resourceType: 'sop_document',
        resourceId: sopId,
        result: 'DENIED',
        correlationId,
        metadata: { attemptedStatus: 'PUBLISHED', fileSecurityStatus: secStatus, scanValid },
      });
      throw new AppError(
        403,
        'DOCUMENT_QUARANTINED',
        'SOP berada dalam karantina dan belum dapat diterbitkan sebelum pemindaian keamanan berstatus CLEAN.'
      );
    }

    const prev: SopStatus = sop.status;
    sop.previousStatus = prev;
    sop.status = 'PUBLISHED';
    sop.publishedVersion = sop.currentVersion;
    sop.publishedVersionId = sop.currentVersionId;
    sop.approvalStatus5d = 'APPROVED';
    sop.validityStatus = 'ACTIVE';
    sop.publicationStatus = 'PUBLISHED';
    sop.updatedAt = new Date().toISOString();

    this.audit.record({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: sop.airportCode,
      action: 'sop.publish',
      resourceType: 'sop_document',
      resourceId: sopId,
      result: 'SUCCESS',
      correlationId,
      beforeSnapshot: { status: prev },
      afterSnapshot: { status: sop.status, version: sop.currentVersion, publicationStatus: 'PUBLISHED' },
      mandatory: true,
    });
    this.store.persistence?.saveSopDocument(sop);
    return { ...sop };
  }

  public createRevision(
    actor: AuthenticatedPrincipal,
    sopId: string,
    input: { version: string; contentText: string; changeNote: string },
    correlationId: string
  ): { sop: SopDocument; version: SopVersion } {
    const sop = this.store.sopDocuments.get(sopId);
    if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'SOP tidak ditemukan.');
    this.assertScope(actor, sop.airportCode);

    const versions = this.store.sopVersions.get(sopId) ?? [];
    if (versions.some((v) => v.version === input.version.trim())) {
      throw new AppError(409, 'DUPLICATE_VERSION', `Versi ${input.version} sudah ada.`);
    }

    const now = new Date().toISOString();
    const versionId = makeId('sopv');
    const contentText = input.contentText.trim();
    const newVersion: SopVersion = {
      versionId,
      sopId,
      airportCode: sop.airportCode,
      version: input.version.trim(),
      contentText,
      changeNote: input.changeNote.trim(),
      sha256Checksum: sha256Hex(contentText),
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: now,
      fileSecurityStatus: 'QUARANTINED',
      processingStatus: 'NOT_STARTED',
      scanRecord: null,
    };
    versions.push(newVersion);
    this.store.sopVersions.set(sopId, versions);

    if (sop.status === 'PUBLISHED' && !sop.publishedVersionId) {
      sop.publishedVersion = sop.currentVersion;
      sop.publishedVersionId = sop.currentVersionId;
    }
    sop.previousStatus = sop.status;
    sop.status = 'DRAFT';
    sop.currentVersion = newVersion.version;
    sop.currentVersionId = versionId;
    sop.versionCount = versions.length;
    sop.revisionDate = now.slice(0, 10);
    // New revision NEVER inherits CLEAN status (LFC-012)
    sop.fileSecurityStatus = 'QUARANTINED';
    sop.processingStatus = 'NOT_STARTED';
    sop.approvalStatus5d = 'DRAFT';
    sop.validityStatus = 'NOT_VERIFIED';
    sop.publicationStatus = 'NOT_PUBLISHED';
    sop.scanRecord = null;
    sop.updatedAt = now;

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: sop.airportCode,
      action: 'sop.version_create',
      resourceType: 'sop_document',
      resourceId: sopId,
      result: 'SUCCESS',
      correlationId,
      afterSnapshot: { version: newVersion.version, changeNote: newVersion.changeNote },
    });
    this.store.persistence?.saveSopDocument(sop);
    this.store.persistence?.saveSopVersion(newVersion);
    return { sop: { ...sop }, version: { ...newVersion } };
  }
}
