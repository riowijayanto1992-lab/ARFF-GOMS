/**
 * ARFF CORE — Five-Dimension Document Status Model, Controlled Transitions
 * & Malware Scanner Readiness Contract (CR-002C)
 *
 * Non-Production Governance Baseline.
 * Backward-compatible with Stage 1 DocumentStatus and Stage 2 Regulatory/SOP enums.
 */

export const QUARANTINE_NOTICE_TEXT =
  'Dokumen berada dalam karantina dan belum dapat digunakan sebagai sumber pengetahuan sampai pemeriksaan keamanan serta proses validasi selesai.';

// ---- DIMENSION A: FILE SECURITY STATUS ----
export type FileSecurityStatus =
  | 'UPLOADED'
  | 'VALIDATING'
  | 'QUARANTINED'
  | 'PENDING_SCAN'
  | 'SCANNING'
  | 'CLEAN'
  | 'INFECTED'
  | 'SCAN_FAILED'
  | 'BLOCKED';

// ---- DIMENSION B: DOCUMENT PROCESSING STATUS ----
export type DocumentProcessingStatus =
  | 'NOT_STARTED'
  | 'QUEUED'
  | 'EXTRACTING'
  | 'OCR_REQUIRED'
  | 'PARSING'
  | 'QUALITY_REVIEW'
  | 'PROCESSED'
  | 'PROCESSING_FAILED';

// ---- DIMENSION C: DOCUMENT APPROVAL STATUS ----
export type DocumentApprovalStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'RETURNED_FOR_REVISION'
  | 'APPROVED'
  | 'REJECTED';

// ---- DIMENSION D: REGULATORY VALIDITY STATUS ----
export type RegulatoryValidityStatus =
  | 'NOT_VERIFIED'
  | 'NOT_YET_EFFECTIVE'
  | 'ACTIVE'
  | 'SUPERSEDED'
  | 'REVOKED'
  | 'EXPIRED'
  | 'ARCHIVED';

// ---- DIMENSION E: KNOWLEDGE PUBLICATION STATUS ----
export type KnowledgePublicationStatus =
  | 'NOT_PUBLISHED'
  | 'PENDING_VALIDATION'
  | 'READY_FOR_PUBLICATION'
  | 'PUBLISHED'
  | 'SUSPENDED'
  | 'WITHDRAWN';

export interface FiveDimensionStatus {
  fileSecurityStatus: FileSecurityStatus;
  processingStatus: DocumentProcessingStatus;
  approvalStatus: DocumentApprovalStatus;
  validityStatus: RegulatoryValidityStatus;
  publicationStatus: KnowledgePublicationStatus;
}

// ---- MALWARE SCANNER INTEGRATION CONTRACT (CR-002D READY) ----
export type MalwareScanOutcome =
  | 'CLEAN'
  | 'INFECTED'
  | 'ERROR'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'PENDING'
  | 'UNSCANNABLE'
  | 'STALE_SIGNATURE'
  | 'CHECKSUM_MISMATCH';

export interface MalwareScanRecord {
  scanId: string;
  documentId: string;
  versionId: string;
  sha256Checksum: string;
  scannerProvider: string;
  scannerEngineVersion: string;
  signatureDatabaseVersion: string | null;
  scanTimestamp: string;
  scanDurationMs: number;
  scanResult: MalwareScanOutcome;
  threatDetectionStatus: 'NOT_SCANNED' | 'NONE_DETECTED' | 'THREAT_DETECTED' | 'UNKNOWN';
  errorCode: string | null;
  correlationId: string;
}

export interface ScanRecordValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates that a scan record is genuinely bound to the exact document, version,
 * and SHA-256 checksum, and represents a verifiable CLEAN result.
 */
export function validateMalwareScanRecordForVersion(
  record: MalwareScanRecord | null | undefined,
  expectedDocumentId: string,
  expectedVersionId: string,
  expectedChecksum: string
): ScanRecordValidationResult {
  if (!record) {
    return { valid: false, reason: 'SCAN_RECORD_MISSING' };
  }
  if (!record.scanId || !record.scannerProvider || !record.scanTimestamp) {
    return { valid: false, reason: 'SCAN_RECORD_INVALID' };
  }
  if (record.documentId !== expectedDocumentId) {
    return { valid: false, reason: 'SCAN_DOCUMENT_MISMATCH' };
  }
  if (record.versionId !== expectedVersionId) {
    return { valid: false, reason: 'SCAN_VERSION_MISMATCH' };
  }
  if (!expectedChecksum || record.sha256Checksum !== expectedChecksum) {
    return { valid: false, reason: 'SCAN_CHECKSUM_MISMATCH' };
  }
  if (record.scanResult !== 'CLEAN' || record.threatDetectionStatus !== 'NONE_DETECTED') {
    return { valid: false, reason: `SCAN_RESULT_${record.scanResult}` };
  }
  return { valid: true };
}

// ---- CONTROLLED TRANSITION TABLES ----

export const ALLOWED_FILE_SECURITY_TRANSITIONS: Record<FileSecurityStatus, readonly FileSecurityStatus[]> = {
  UPLOADED: ['VALIDATING', 'QUARANTINED', 'BLOCKED'],
  VALIDATING: ['QUARANTINED', 'PENDING_SCAN', 'BLOCKED'],
  QUARANTINED: ['PENDING_SCAN', 'SCANNING', 'BLOCKED'],
  PENDING_SCAN: ['SCANNING', 'QUARANTINED', 'SCAN_FAILED', 'BLOCKED'],
  SCANNING: ['CLEAN', 'INFECTED', 'SCAN_FAILED', 'QUARANTINED', 'BLOCKED'],
  CLEAN: ['QUARANTINED', 'BLOCKED'], // Can only be re-quarantined/blocked on integrity violation
  INFECTED: ['BLOCKED', 'QUARANTINED'],
  SCAN_FAILED: ['PENDING_SCAN', 'QUARANTINED', 'BLOCKED'],
  BLOCKED: [],
};

export const ALLOWED_PROCESSING_TRANSITIONS: Record<DocumentProcessingStatus, readonly DocumentProcessingStatus[]> = {
  NOT_STARTED: ['QUEUED', 'EXTRACTING', 'PROCESSING_FAILED'],
  QUEUED: ['EXTRACTING', 'PROCESSING_FAILED'],
  EXTRACTING: ['OCR_REQUIRED', 'PARSING', 'PROCESSING_FAILED'],
  OCR_REQUIRED: ['EXTRACTING', 'PROCESSING_FAILED'],
  PARSING: ['QUALITY_REVIEW', 'PROCESSED', 'PROCESSING_FAILED'],
  QUALITY_REVIEW: ['PROCESSED', 'PROCESSING_FAILED'],
  PROCESSED: ['QUEUED'],
  PROCESSING_FAILED: ['QUEUED', 'EXTRACTING'],
};

export const ALLOWED_APPROVAL_TRANSITIONS: Record<DocumentApprovalStatus, readonly DocumentApprovalStatus[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'RETURNED_FOR_REVISION', 'REJECTED'],
  UNDER_REVIEW: ['APPROVED', 'RETURNED_FOR_REVISION', 'REJECTED'],
  RETURNED_FOR_REVISION: ['SUBMITTED', 'DRAFT'],
  APPROVED: ['DRAFT'], // Reset when new version created
  REJECTED: ['DRAFT'],
};

export const ALLOWED_VALIDITY_TRANSITIONS: Record<RegulatoryValidityStatus, readonly RegulatoryValidityStatus[]> = {
  NOT_VERIFIED: ['NOT_YET_EFFECTIVE', 'ACTIVE', 'ARCHIVED'],
  NOT_YET_EFFECTIVE: ['ACTIVE', 'REVOKED', 'ARCHIVED'],
  ACTIVE: ['SUPERSEDED', 'REVOKED', 'EXPIRED', 'ARCHIVED'],
  SUPERSEDED: ['ARCHIVED'],
  REVOKED: ['ARCHIVED'],
  EXPIRED: ['ARCHIVED'],
  ARCHIVED: [],
};

export const ALLOWED_PUBLICATION_TRANSITIONS: Record<KnowledgePublicationStatus, readonly KnowledgePublicationStatus[]> = {
  NOT_PUBLISHED: ['PENDING_VALIDATION', 'READY_FOR_PUBLICATION', 'WITHDRAWN'],
  PENDING_VALIDATION: ['READY_FOR_PUBLICATION', 'NOT_PUBLISHED', 'WITHDRAWN'],
  READY_FOR_PUBLICATION: ['PUBLISHED', 'PENDING_VALIDATION', 'WITHDRAWN'],
  PUBLISHED: ['SUSPENDED', 'WITHDRAWN'],
  SUSPENDED: ['PUBLISHED', 'WITHDRAWN'],
  WITHDRAWN: [],
};

export function canTransitionSecurity(from: FileSecurityStatus, to: FileSecurityStatus): boolean {
  return (ALLOWED_FILE_SECURITY_TRANSITIONS[from] ?? []).includes(to);
}

export function canTransitionPublication(
  from: KnowledgePublicationStatus,
  to: KnowledgePublicationStatus
): boolean {
  return (ALLOWED_PUBLICATION_TRANSITIONS[from] ?? []).includes(to);
}

// ---- BACKWARD-COMPATIBLE MAPPING HELPERS ----

export function resolveStage1FiveDimensions(doc: {
  status: string;
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
}): FiveDimensionStatus {
  // Legacy documents without explicit fileSecurityStatus are NEVER assumed CLEAN!
  const fileSecurityStatus: FileSecurityStatus = doc.fileSecurityStatus ?? 'QUARANTINED';
  const processingStatus: DocumentProcessingStatus = doc.processingStatus ?? 'NOT_STARTED';
  const approvalStatus: DocumentApprovalStatus = doc.approvalStatus ?? 'DRAFT';
  const validityStatus: RegulatoryValidityStatus =
    doc.validityStatus ?? (doc.status === 'archived' ? 'ARCHIVED' : 'NOT_VERIFIED');
  const publicationStatus: KnowledgePublicationStatus = doc.publicationStatus ?? 'NOT_PUBLISHED';
  return { fileSecurityStatus, processingStatus, approvalStatus, validityStatus, publicationStatus };
}

export function resolveRegulatoryFiveDimensions(doc: {
  status: string;
  malwareScanStatus?: 'PENDING_INTEGRATION' | 'CLEAN' | 'INFECTED';
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus5d?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  effectiveDate?: string;
  expirationDate?: string | null;
}): FiveDimensionStatus {
  const fileSecurityStatus: FileSecurityStatus =
    doc.fileSecurityStatus ??
    (doc.malwareScanStatus === 'CLEAN'
      ? 'CLEAN'
      : doc.malwareScanStatus === 'INFECTED'
        ? 'INFECTED'
        : 'QUARANTINED');

  const processingStatus: DocumentProcessingStatus = doc.processingStatus ?? 'NOT_STARTED';

  let approvalStatus: DocumentApprovalStatus = doc.approvalStatus5d ?? 'DRAFT';
  if (!doc.approvalStatus5d) {
    if (doc.status === 'SUBMITTED') approvalStatus = 'SUBMITTED';
    else if (doc.status === 'UNDER_REVIEW') approvalStatus = 'UNDER_REVIEW';
    else if (doc.status === 'APPROVED' || doc.status === 'PUBLISHED' || doc.status === 'SUPERSEDED' || doc.status === 'REVOKED') {
      approvalStatus = 'APPROVED';
    } else if (doc.status === 'REJECTED') approvalStatus = 'REJECTED';
  }

  let validityStatus: RegulatoryValidityStatus = doc.validityStatus ?? 'NOT_VERIFIED';
  if (!doc.validityStatus) {
    const today = new Date().toISOString().slice(0, 10);
    if (doc.status === 'SUPERSEDED') validityStatus = 'SUPERSEDED';
    else if (doc.status === 'REVOKED') validityStatus = 'REVOKED';
    else if (doc.status === 'ARCHIVED') validityStatus = 'ARCHIVED';
    else if (doc.expirationDate && doc.expirationDate < today) validityStatus = 'EXPIRED';
    else if (doc.status === 'PUBLISHED') {
      validityStatus = doc.effectiveDate && doc.effectiveDate > today ? 'NOT_YET_EFFECTIVE' : 'ACTIVE';
    }
  }

  let publicationStatus: KnowledgePublicationStatus = doc.publicationStatus ?? 'NOT_PUBLISHED';
  if (!doc.publicationStatus) {
    if (doc.status === 'PUBLISHED' && fileSecurityStatus === 'CLEAN') publicationStatus = 'PUBLISHED';
    else if (doc.status === 'APPROVED') publicationStatus = 'READY_FOR_PUBLICATION';
    else if (doc.status === 'SUPERSEDED' || doc.status === 'REVOKED' || doc.status === 'ARCHIVED') {
      publicationStatus = 'WITHDRAWN';
    } else if (doc.status === 'SUBMITTED' || doc.status === 'UNDER_REVIEW') {
      publicationStatus = 'PENDING_VALIDATION';
    }
  }

  return { fileSecurityStatus, processingStatus, approvalStatus, validityStatus, publicationStatus };
}

export function resolveSopFiveDimensions(sop: {
  status: string;
  fileSecurityStatus?: FileSecurityStatus;
  processingStatus?: DocumentProcessingStatus;
  approvalStatus5d?: DocumentApprovalStatus;
  validityStatus?: RegulatoryValidityStatus;
  publicationStatus?: KnowledgePublicationStatus;
  effectiveDate?: string;
}): FiveDimensionStatus {
  const fileSecurityStatus: FileSecurityStatus = sop.fileSecurityStatus ?? 'QUARANTINED';
  const processingStatus: DocumentProcessingStatus = sop.processingStatus ?? 'NOT_STARTED';

  let approvalStatus: DocumentApprovalStatus = sop.approvalStatus5d ?? 'DRAFT';
  if (!sop.approvalStatus5d) {
    if (sop.status === 'SUBMITTED') approvalStatus = 'SUBMITTED';
    else if (sop.status === 'UNDER_REVIEW') approvalStatus = 'UNDER_REVIEW';
    else if (sop.status === 'RETURNED_FOR_REVISION') approvalStatus = 'RETURNED_FOR_REVISION';
    else if (sop.status === 'APPROVED' || sop.status === 'PUBLISHED' || sop.status === 'SUPERSEDED') {
      approvalStatus = 'APPROVED';
    } else if (sop.status === 'REJECTED') approvalStatus = 'REJECTED';
  }

  let validityStatus: RegulatoryValidityStatus = sop.validityStatus ?? 'NOT_VERIFIED';
  if (!sop.validityStatus) {
    const today = new Date().toISOString().slice(0, 10);
    if (sop.status === 'SUPERSEDED') validityStatus = 'SUPERSEDED';
    else if (sop.status === 'WITHDRAWN') validityStatus = 'REVOKED';
    else if (sop.status === 'PUBLISHED') {
      validityStatus = sop.effectiveDate && sop.effectiveDate > today ? 'NOT_YET_EFFECTIVE' : 'ACTIVE';
    }
  }

  let publicationStatus: KnowledgePublicationStatus = sop.publicationStatus ?? 'NOT_PUBLISHED';
  if (!sop.publicationStatus) {
    if (sop.status === 'PUBLISHED' && fileSecurityStatus === 'CLEAN') publicationStatus = 'PUBLISHED';
    else if (sop.status === 'APPROVED') publicationStatus = 'READY_FOR_PUBLICATION';
    else if (sop.status === 'WITHDRAWN' || sop.status === 'SUPERSEDED') publicationStatus = 'WITHDRAWN';
    else if (sop.status === 'SUBMITTED' || sop.status === 'UNDER_REVIEW') publicationStatus = 'PENDING_VALIDATION';
  }

  return { fileSecurityStatus, processingStatus, approvalStatus, validityStatus, publicationStatus };
}

// ---- FORMAL BAHASA INDONESIA LABELS ----

export function fileSecurityStatusLabel(status: FileSecurityStatus): string {
  const map: Record<FileSecurityStatus, string> = {
    UPLOADED: 'Diunggah',
    VALIDATING: 'Validasi Awal',
    QUARANTINED: 'Dikarantina',
    PENDING_SCAN: 'Menunggu Pemindaian',
    SCANNING: 'Sedang Dipindai',
    CLEAN: 'Aman (Terverifikasi)',
    INFECTED: 'Terdeteksi Ancaman',
    SCAN_FAILED: 'Gagal Pindai',
    BLOCKED: 'Diblokir',
  };
  return map[status] ?? status;
}

export function documentProcessingStatusLabel(status: DocumentProcessingStatus): string {
  const map: Record<DocumentProcessingStatus, string> = {
    NOT_STARTED: 'Belum Dimulai',
    QUEUED: 'Dalam Antrean',
    EXTRACTING: 'Ekstraksi Teks',
    OCR_REQUIRED: 'Memerlukan OCR',
    PARSING: 'Parsing Struktur',
    QUALITY_REVIEW: 'Tinjauan Kualitas',
    PROCESSED: 'Selesai Diproses',
    PROCESSING_FAILED: 'Gagal Diproses',
  };
  return map[status] ?? status;
}

export function documentApprovalStatusLabel(status: DocumentApprovalStatus): string {
  const map: Record<DocumentApprovalStatus, string> = {
    DRAFT: 'Draf',
    SUBMITTED: 'Diajukan',
    UNDER_REVIEW: 'Dalam Tinjauan',
    RETURNED_FOR_REVISION: 'Dikembalikan untuk Revisi',
    APPROVED: 'Disetujui',
    REJECTED: 'Ditolak',
  };
  return map[status] ?? status;
}

export function regulatoryValidityStatusLabel(status: RegulatoryValidityStatus): string {
  const map: Record<RegulatoryValidityStatus, string> = {
    NOT_VERIFIED: 'Belum Diverifikasi',
    NOT_YET_EFFECTIVE: 'Belum Berlaku Efektif',
    ACTIVE: 'Berlaku Aktif',
    SUPERSEDED: 'Digantikan (Historis)',
    REVOKED: 'Dicabut (Historis)',
    EXPIRED: 'Kedaluwarsa',
    ARCHIVED: 'Diarsipkan',
  };
  return map[status] ?? status;
}

export function knowledgePublicationStatusLabel(status: KnowledgePublicationStatus): string {
  const map: Record<KnowledgePublicationStatus, string> = {
    NOT_PUBLISHED: 'Belum Dipublikasikan',
    PENDING_VALIDATION: 'Menunggu Validasi',
    READY_FOR_PUBLICATION: 'Siap Dipublikasikan',
    PUBLISHED: 'Dipublikasikan',
    SUSPENDED: 'Ditangguhkan',
    WITHDRAWN: 'Ditarik',
  };
  return map[status] ?? status;
}
