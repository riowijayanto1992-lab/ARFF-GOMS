/**
 * ARFF CORE — Centralized Document Storage & Format Capability Policy (CR-002A)
 * Single source of truth shared by server, client, and tests.
 *
 * NOTE: Aligning local policy does NOT publish Firebase Storage Rules or activate billing.
 */

export const MAX_UPLOAD_FILE_MB = 50;
export const MAX_UPLOAD_FILE_BYTES = MAX_UPLOAD_FILE_MB * 1024 * 1024; // 52,428,800 bytes

/**
 * Canonical 6-segment Storage object path matching storage.rules:
 *   airports/{airportCode}/documents/{MODULE_CODE}/{documentId}/{fileName}
 * Note: Legacy 5-segment paths remain readable via stored metadata (no mass migration).
 */
export const STORAGE_PATH_CANONICAL_PATTERN =
  'airports/{airportCode}/documents/{MODULE_CODE}/{documentId}/{versionId}_{fileName}';

export const STORAGE_RULES_STATUS = 'MANUAL_CONSOLE_ACTIVATION_REQUIRED' as const;

export const ALLOWED_MODULE_CODE_REGEX = /^[A-Z0-9_]{2,40}$/;

export function normalizeModuleCode(raw: string | undefined | null, fallback = 'TATA_KELOLA'): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  if (cleaned.length < 2) return fallback;
  return cleaned;
}

export interface DocumentFormatCapability {
  extension: string;
  mimeTypes: readonly string[];
  label: string;
  recognized: boolean;
  uploadEnabled: boolean;
  processingSupported: boolean;
  publishable: boolean;
  aiSourceEligible: boolean;
  requiresOcr: boolean;
  governanceNote: string;
}

/**
 * Explicit 5-state format capability matrix (CR-002A Decision 05):
 * recognized != uploadEnabled != processingSupported != publishable != aiSourceEligible.
 */
export const DOCUMENT_FORMAT_CAPABILITIES: readonly DocumentFormatCapability[] = [
  {
    extension: '.pdf',
    mimeTypes: ['application/pdf'],
    label: 'PDF (Dokumen Teks / Pindaian)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Format teks dapat diekstrak bila teks terstruktur disediakan manual (contentText). Ekstraksi biner menunggu CR-002E; PDF pindaian membutuhkan OCR (CR-003); publikasi/AI memerlukan scan malware bersih (CR-002D).',
  },
  {
    extension: '.docx',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    label: 'Microsoft Word (.docx)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Unggah file didukung (validasi MIME + magic bytes OOXML). Parser OOXML menunggu CR-002E; publikasi/AI menunggu scan malware bersih (CR-002D).',
  },
  {
    extension: '.xlsx',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    label: 'Microsoft Excel (.xlsx)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Unggah file didukung (validasi MIME + magic bytes OOXML). Parser spreadsheet menunggu CR-002E; publikasi/AI menunggu scan malware bersih (CR-002D).',
  },
  {
    extension: '.pptx',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    label: 'Microsoft PowerPoint (.pptx)',
    recognized: true,
    uploadEnabled: false,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Dikenali sebagai format terencana (Decision 05), namun penerimaan unggahan MASIH DINONAKTIFKAN sampai pemindaian malware (CR-002D) dan parser presentasi (CR-002E) siap.',
  },
  {
    extension: '.txt',
    mimeTypes: ['text/plain'],
    label: 'Teks Polos (.txt)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: true,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Validasi NUL/executable aktif. Pemrosesan teks terstruktur didukung di non-production; publikasi produksi tetap tertahan gerbang karantina malware (CR-002D / IND-04).',
  },
  {
    extension: '.csv',
    mimeTypes: ['text/csv', 'text/plain'],
    label: 'CSV (.csv)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: false,
    governanceNote:
      'Unggah & validasi signature teks aktif. Pemetaan tabel otomatis untuk Knowledge Base menunggu CR-002E & scan malware bersih (CR-002D).',
  },
  {
    extension: '.png',
    mimeTypes: ['image/png'],
    label: 'Gambar PNG (.png)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: true,
    governanceNote:
      'Unggah didukung. Ekstraksi teks dari gambar memerlukan OCR (dijadwalkan pada CR-003).',
  },
  {
    extension: '.jpg',
    mimeTypes: ['image/jpeg'],
    label: 'Gambar JPEG (.jpg)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: true,
    governanceNote:
      'Unggah didukung. Ekstraksi teks dari gambar memerlukan OCR (dijadwalkan pada CR-003).',
  },
  {
    extension: '.jpeg',
    mimeTypes: ['image/jpeg'],
    label: 'Gambar JPEG (.jpeg)',
    recognized: true,
    uploadEnabled: true,
    processingSupported: false,
    publishable: false,
    aiSourceEligible: false,
    requiresOcr: true,
    governanceNote:
      'Unggah didukung. Ekstraksi teks dari gambar memerlukan OCR (dijadwalkan pada CR-003).',
  },
];

export function getFormatCapability(extension: string): DocumentFormatCapability | undefined {
  const normalized = extension.trim().toLowerCase();
  const withDot = normalized.startsWith('.') ? normalized : `.${normalized}`;
  return DOCUMENT_FORMAT_CAPABILITIES.find((item) => item.extension === withDot);
}
