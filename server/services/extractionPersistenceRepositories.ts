/**
 * ARFF CORE — CR-002E Increment 6
 * Isolated Synthetic Hybrid Repositories:
 * - SyntheticFirestoreMetadataRepository (bounded metadata only; NO full content body)
 * - SyntheticPrivateObjectStorageRepository (private JSON payloads; NO public/signed URLs)
 *
 * Non-Production · In-Memory Synthetic Only · Zero Live Firestore/Storage Mutations.
 * Zero New Dependencies · USD 0.
 */
import crypto from 'node:crypto';
import { isConfidentialRestricted } from '../../shared/documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from '../../shared/rbac.ts';
import {
  DEFAULT_MAX_EXTRACTED_CONTENT_BYTES,
  buildServerExtractionStoragePath,
  isValidSha256Hex,
  validatePrivateStoragePath,
  type ExtractionMetadataRepositoryContract,
  type HybridExtractionMetadataRecord,
  type PersistenceAccessContext,
  type PrivateContentStorageRepositoryContract,
  type RetrievalResult,
  type ServerStorageObjectRef,
  type StoredExtractionContentPayload,
} from './extractionPersistenceContracts.ts';

function sha256Utf8(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

export class SyntheticFirestoreMetadataRepository
  implements ExtractionMetadataRepositoryContract
{
  private readonly records = new Map<string, HybridExtractionMetadataRecord>();
  private readonly idempotencyIndex = new Map<string, string>();
  public failNextWriteError: string | null = null;
  public writeAttempts = 0;

  public async saveMetadata(record: HybridExtractionMetadataRecord): Promise<void> {
    this.writeAttempts += 1;
    if (this.failNextWriteError) {
      const msg = this.failNextWriteError;
      this.failNextWriteError = null;
      throw new Error(msg);
    }
    // Enforce hybrid rule: metadata record must NOT embed raw content blocks array
    if ('structuredContent' in (record as unknown as Record<string, unknown>)) {
      throw new Error('METADATA_MUST_NOT_EMBED_FULL_CONTENT');
    }
    const pathCheck = validatePrivateStoragePath(
      record.contentStorageRef.storagePath,
      record.airportCode
    );
    if (!pathCheck.valid) {
      throw new Error(pathCheck.reason ?? 'INVALID_STORAGE_REF_PATH');
    }
    this.records.set(record.extractionId, structuredClone(record));
    this.idempotencyIndex.set(record.idempotencyKey, record.extractionId);
  }

  public async findById(extractionId: string): Promise<HybridExtractionMetadataRecord | null> {
    const rec = this.records.get(extractionId);
    return rec ? structuredClone(rec) : null;
  }

  public async findByIdempotencyKey(
    key: string
  ): Promise<HybridExtractionMetadataRecord | null> {
    const id = this.idempotencyIndex.get(key);
    if (!id) return null;
    return this.findById(id);
  }

  public async findByDocumentVersion(
    documentId: string,
    versionId: string
  ): Promise<readonly HybridExtractionMetadataRecord[]> {
    const out: HybridExtractionMetadataRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.documentId === documentId && rec.versionId === versionId) {
        out.push(structuredClone(rec));
      }
    }
    return out;
  }

  public async listByDocument(
    documentId: string
  ): Promise<readonly HybridExtractionMetadataRecord[]> {
    const out: HybridExtractionMetadataRecord[] = [];
    for (const rec of this.records.values()) {
      if (rec.documentId === documentId) {
        out.push(structuredClone(rec));
      }
    }
    return out;
  }

  public async listAll(): Promise<readonly HybridExtractionMetadataRecord[]> {
    return Array.from(this.records.values(), (r) => structuredClone(r));
  }

  public async markVersionSuperseded(
    documentId: string,
    supersededVersionId: string,
    reason: string,
    nowIso: string
  ): Promise<number> {
    let count = 0;
    for (const [id, rec] of this.records.entries()) {
      if (rec.documentId === documentId && rec.versionId === supersededVersionId) {
        this.records.set(id, {
          ...rec,
          persistenceState: 'SUPERSEDED',
          isActiveVersion: false,
          isHistorical: true,
          indexingHandoverStatus: 'NOT_ELIGIBLE',
          invalidationReason: reason,
          updatedAt: nowIso,
        });
        count += 1;
      }
    }
    return count;
  }

  public async markInvalidated(
    extractionId: string,
    reason: string,
    nowIso: string
  ): Promise<boolean> {
    const rec = this.records.get(extractionId);
    if (!rec) return false;
    this.records.set(extractionId, {
      ...rec,
      persistenceState: 'INVALIDATED',
      isActiveVersion: false,
      indexingHandoverStatus: 'NOT_ELIGIBLE',
      invalidatedAt: nowIso,
      invalidationReason: reason,
      updatedAt: nowIso,
    });
    return true;
  }

  /**
   * Authorized metadata lookup enforcing RBAC, airport scope, confidentiality,
   * and security status (default-DENY).
   */
  public async getAuthorizedMetadata(
    extractionId: string,
    access: PersistenceAccessContext
  ): Promise<RetrievalResult<HybridExtractionMetadataRecord>> {
    const authFail = evaluatePersistenceActorAuth(access);
    if (authFail) {
      return {
        allowed: false,
        data: null,
        reasons: [authFail],
        historicalOnly: false,
        integrityVerified: false,
      };
    }
    const rec = await this.findById(extractionId);
    if (!rec) {
      return {
        allowed: false,
        data: null,
        reasons: ['METADATA_NOT_FOUND'],
        historicalOnly: false,
        integrityVerified: false,
      };
    }
    const reasons = evaluateRecordAccessReasons(rec, access);
    if (reasons.length > 0) {
      return {
        allowed: false,
        data: null,
        reasons,
        historicalOnly: rec.isHistorical,
        integrityVerified: false,
      };
    }
    return {
      allowed: true,
      data: rec,
      reasons: [],
      historicalOnly: rec.isHistorical,
      integrityVerified: true,
    };
  }
}

interface StoredObjectEntry {
  readonly ref: ServerStorageObjectRef;
  serializedJson: string;
  quarantined: boolean;
  quarantineReason: string | null;
  quarantinedAt: string | null;
}

export class SyntheticPrivateObjectStorageRepository
  implements PrivateContentStorageRepositoryContract
{
  private readonly objects = new Map<string, StoredObjectEntry>();
  private generationCounter = 0;
  public failNextWriteError: string | null = null;
  public writeAttempts = 0;
  public readonly maxBytesDefault: number;

  constructor(maxBytesDefault = DEFAULT_MAX_EXTRACTED_CONTENT_BYTES) {
    this.maxBytesDefault = maxBytesDefault;
  }

  public async putContent(params: {
    readonly airportCode: string;
    readonly documentId: string;
    readonly versionId: string;
    readonly extractionId: string;
    readonly serializedJson: string;
    readonly expectedChecksumSha256: string;
    readonly maxBytes?: number;
  }): Promise<ServerStorageObjectRef> {
    this.writeAttempts += 1;
    if (this.failNextWriteError) {
      const msg = this.failNextWriteError;
      this.failNextWriteError = null;
      throw new Error(msg);
    }

    const storagePath = buildServerExtractionStoragePath({
      airportCode: params.airportCode,
      documentId: params.documentId,
      versionId: params.versionId,
      extractionId: params.extractionId,
    });
    const pathCheck = validatePrivateStoragePath(storagePath, params.airportCode);
    if (!pathCheck.valid) {
      throw new Error(pathCheck.reason ?? 'STORAGE_PATH_INVALID');
    }

    const maxBytes = params.maxBytes ?? this.maxBytesDefault;
    const sizeBytes = Buffer.byteLength(params.serializedJson, 'utf8');
    if (sizeBytes === 0) {
      throw new Error('CONTENT_EMPTY_REJECTED');
    }
    if (sizeBytes > maxBytes) {
      throw new Error('CONTENT_OVERSIZED_REJECTED');
    }

    const actualSha = sha256Utf8(params.serializedJson);
    if (!isValidSha256Hex(params.expectedChecksumSha256) || actualSha !== params.expectedChecksumSha256) {
      throw new Error('CONTENT_CHECKSUM_MISMATCH');
    }

    // Never silently overwrite an existing committed object path
    if (this.objects.has(storagePath)) {
      throw new Error('STORAGE_OBJECT_ALREADY_EXISTS');
    }

    this.generationCounter += 1;
    const ref: ServerStorageObjectRef = {
      bucketType: 'PRIVATE_OBJECT_STORAGE',
      storagePath,
      generation: `gen-${this.generationCounter}`,
      contentType: 'application/json',
      sizeBytes,
      checksumSha256: actualSha,
      airportCode: params.airportCode.toUpperCase(),
      documentId: params.documentId,
      versionId: params.versionId,
      extractionId: params.extractionId,
    };

    this.objects.set(storagePath, {
      ref,
      serializedJson: params.serializedJson,
      quarantined: false,
      quarantineReason: null,
      quarantinedAt: null,
    });
    return structuredClone(ref);
  }

  public async rawReadForVerification(storagePath: string): Promise<{
    readonly serializedJson: string;
    readonly ref: ServerStorageObjectRef;
  } | null> {
    const entry = this.objects.get(storagePath);
    if (!entry) return null;
    return { serializedJson: entry.serializedJson, ref: structuredClone(entry.ref) };
  }

  /** Test/fault-simulation helper only: corrupt stored bytes to verify read-back detection. */
  public tamperObjectForTest(storagePath: string, tamperedJson: string): void {
    const entry = this.objects.get(storagePath);
    if (!entry) throw new Error('OBJECT_NOT_FOUND');
    entry.serializedJson = tamperedJson;
  }

  public async retrieveAuthorizedContent(params: {
    readonly ref: ServerStorageObjectRef;
    readonly metadata: HybridExtractionMetadataRecord;
    readonly access: PersistenceAccessContext;
  }): Promise<RetrievalResult<StoredExtractionContentPayload>> {
    const authFail = evaluatePersistenceActorAuth(params.access);
    if (authFail) {
      return {
        allowed: false,
        data: null,
        reasons: [authFail],
        historicalOnly: false,
        integrityVerified: false,
      };
    }

    // Validate storage path (blocks path traversal, arbitrary paths, public/signed URLs)
    const pathCheck = validatePrivateStoragePath(
      params.ref.storagePath,
      params.access.airportCode
    );
    if (!pathCheck.valid) {
      return {
        allowed: false,
        data: null,
        reasons: [pathCheck.reason ?? 'STORAGE_PATH_INVALID'],
        historicalOnly: false,
        integrityVerified: false,
      };
    }

    // Enforce authorization, confidentiality, airport scope, security, and committed state BEFORE reading bytes
    const recordReasons = evaluateRecordAccessReasons(params.metadata, params.access);
    if (
      params.metadata.persistenceState !== 'COMMITTED' &&
      params.metadata.persistenceState !== 'READ_BACK_VERIFIED' &&
      params.metadata.persistenceState !== 'SUPERSEDED'
    ) {
      recordReasons.push(`UNCOMMITTED_OR_UNAVAILABLE_STATE:${params.metadata.persistenceState}`);
    }
    if (
      params.ref.documentId !== params.metadata.documentId ||
      params.ref.versionId !== params.metadata.versionId ||
      params.ref.extractionId !== params.metadata.extractionId ||
      params.ref.storagePath !== params.metadata.contentStorageRef.storagePath
    ) {
      recordReasons.push('STORAGE_REF_METADATA_BINDING_MISMATCH');
    }

    if (recordReasons.length > 0) {
      return {
        allowed: false,
        data: null,
        reasons: recordReasons,
        historicalOnly: params.metadata.isHistorical,
        integrityVerified: false,
      };
    }

    const entry = this.objects.get(params.ref.storagePath);
    if (!entry) {
      return {
        allowed: false,
        data: null,
        reasons: ['STORAGE_OBJECT_NOT_FOUND'],
        historicalOnly: params.metadata.isHistorical,
        integrityVerified: false,
      };
    }
    if (entry.quarantined) {
      return {
        allowed: false,
        data: null,
        reasons: ['STORAGE_OBJECT_QUARANTINED'],
        historicalOnly: params.metadata.isHistorical,
        integrityVerified: false,
      };
    }

    // Verify SHA-256 integrity on read-back
    const actualChecksum = sha256Utf8(entry.serializedJson);
    if (
      actualChecksum !== params.ref.checksumSha256 ||
      actualChecksum !== params.metadata.contentChecksumSha256
    ) {
      return {
        allowed: false,
        data: null,
        reasons: ['READ_BACK_CHECKSUM_MISMATCH'],
        historicalOnly: params.metadata.isHistorical,
        integrityVerified: false,
      };
    }

    const payload = JSON.parse(entry.serializedJson) as StoredExtractionContentPayload;
    if (
      payload.documentId !== params.metadata.documentId ||
      payload.versionId !== params.metadata.versionId ||
      payload.sourceFileSha256 !== params.metadata.sourceFileSha256
    ) {
      return {
        allowed: false,
        data: null,
        reasons: ['PAYLOAD_BINDING_MISMATCH'],
        historicalOnly: params.metadata.isHistorical,
        integrityVerified: false,
      };
    }

    return {
      allowed: true,
      data: payload,
      reasons: [],
      historicalOnly: params.metadata.isHistorical,
      integrityVerified: true,
    };
  }

  public async listAllStoredRefs(): Promise<readonly ServerStorageObjectRef[]> {
    return Array.from(this.objects.values(), (e) => structuredClone(e.ref));
  }

  public async quarantineOrphanObject(
    storagePath: string,
    reason: string,
    nowIso: string
  ): Promise<boolean> {
    const entry = this.objects.get(storagePath);
    if (!entry) return false;
    // Provisional retention policy: NEVER permanently delete automatically!
    entry.quarantined = true;
    entry.quarantineReason = reason;
    entry.quarantinedAt = nowIso;
    return true;
  }

  public async isObjectQuarantined(storagePath: string): Promise<boolean> {
    return this.objects.get(storagePath)?.quarantined === true;
  }
}

function evaluatePersistenceActorAuth(access: PersistenceAccessContext): string | null {
  if (!access.actor || !access.actor.actorId) return 'ACTOR_MISSING';
  if (!isValidRole(access.actor.role)) return 'ACTOR_ROLE_INVALID';
  const perms = getRolePermissions(access.actor.role);
  if (!hasPermission(perms, 'documents.read')) return 'RBAC_PERMISSION_DENIED:documents.read';
  if (!access.airportCode || !access.actor.allowedAirportScope.includes(access.airportCode)) {
    return 'AIRPORT_SCOPE_DENIED';
  }
  return null;
}

function evaluateRecordAccessReasons(
  rec: HybridExtractionMetadataRecord,
  access: PersistenceAccessContext
): string[] {
  const reasons: string[] = [];
  if (rec.airportCode !== access.airportCode.toUpperCase()) {
    reasons.push('CROSS_AIRPORT_RECORD_DENIED');
  }
  if (rec.fileSecurityStatus !== 'CLEAN') {
    reasons.push(`SECURITY_HOLD:${rec.fileSecurityStatus}`);
  }
  if (rec.confidentialityLevel === null) {
    reasons.push('CONFIDENTIALITY_UNCLASSIFIED_RESTRICTED');
  } else if (
    isConfidentialRestricted(rec.confidentialityLevel) &&
    access.actor?.hasRestrictedDocumentClearance !== true
  ) {
    reasons.push(`CONFIDENTIALITY_ACCESS_DENIED:${rec.confidentialityLevel}`);
  }
  if (rec.isHistorical && access.allowHistoricalAccess !== true) {
    reasons.push('HISTORICAL_ACCESS_REQUIRED');
  }
  if (rec.persistenceState === 'INVALIDATED') {
    reasons.push('EXTRACTION_INVALIDATED');
  }
  return reasons;
}
