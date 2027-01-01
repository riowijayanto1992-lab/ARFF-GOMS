import path from 'node:path';
import { EXTENSION_TO_MIMES } from '../config.ts';
import type { SystemConfig } from '../../shared/types.ts';
import { normalizeModuleCode } from '../../shared/storagePolicy.ts';
import { AppError } from './sanitize.ts';

function matchesMagicBytes(ext: string, buffer: Buffer): boolean {
  if (buffer.length === 0) return false;

  switch (ext) {
    case '.pdf':
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    case '.png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case '.jpg':
    case '.jpeg':
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case '.docx':
    case '.xlsx':
      // OOXML ZIP header PK\x03\x04
      return (
        buffer.length >= 4 &&
        buffer[0] === 0x50 &&
        buffer[1] === 0x4b &&
        buffer[2] === 0x03 &&
        buffer[3] === 0x04
      );
    case '.txt':
    case '.csv': {
      // Reject binary NUL bytes and obvious executable signatures (MZ, ELF)
      const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
      if (sample.includes(0x00)) return false;
      if (sample.length >= 2 && sample[0] === 0x4d && sample[1] === 0x5a) return false;
      if (
        sample.length >= 4 &&
        sample[0] === 0x7f &&
        sample[1] === 0x45 &&
        sample[2] === 0x4c &&
        sample[3] === 0x46
      ) {
        return false;
      }
      return true;
    }
    default:
      return false;
  }
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'document');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return cleaned.length > 0 ? cleaned.slice(0, 120) : 'document';
}

/**
 * Builds canonical confined Storage path aligned with storage.rules:
 *   airports/{AIRPORT}/documents/{MODULE_UPPER}/{documentId}/{versionFileName}
 * When versionFileName is omitted (legacy 4-arg call), emits sanitized 6-segment safe path.
 */
export function buildConfinedStoragePath(
  airportCode: string,
  moduleCode: string,
  documentId: string,
  safeExt: string,
  versionFileName?: string
): string {
  const safeAirport = airportCode.replace(/[^A-Z0-9]/g, '');
  const safeModule = normalizeModuleCode(moduleCode, 'GENERAL');
  const safeId = documentId.replace(/[^a-zA-Z0-9_-]/g, '');
  const leaf = versionFileName
    ? sanitizeFileName(versionFileName).slice(0, 160)
    : `${safeId}${safeExt}`;
  const baseRoot = path.posix.resolve('/storage');
  const candidate = path.posix.resolve(
    baseRoot,
    'airports',
    safeAirport,
    'documents',
    safeModule,
    safeId,
    leaf
  );
  if (!candidate.startsWith(`${baseRoot}/`)) {
    throw new AppError(400, 'INVALID_STORAGE_PATH', 'Jalur penyimpanan dokumen tidak valid.');
  }
  return candidate.slice(baseRoot.length + 1);
}

export function validateUploadedFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
  config: SystemConfig
): { extension: string; sanitizedName: string } {
  if (!file || !file.buffer || file.size <= 0) {
    throw new AppError(400, 'FILE_REQUIRED', 'File dokumen wajib diunggah dan tidak boleh kosong.');
  }

  if (file.size > config.maxUploadSizeBytes) {
    const maxMb = (config.maxUploadSizeBytes / (1024 * 1024)).toFixed(0);
    throw new AppError(
      400,
      'FILE_TOO_LARGE',
      `Ukuran file melebihi batas maksimum ${maxMb} MB.`
    );
  }

  const sanitizedName = sanitizeFileName(file.originalname);
  const ext = path.extname(sanitizedName).toLowerCase();

  if (!ext || !config.allowedExtensions.includes(ext)) {
    throw new AppError(
      400,
      'FILE_TYPE_NOT_ALLOWED',
      `Ekstensi file ${ext || '(tanpa ekstensi)'} tidak diizinkan.`
    );
  }

  const declaredMime = (file.mimetype || '').toLowerCase().trim();
  const expectedMimes = EXTENSION_TO_MIMES[ext] ?? [];
  if (!config.allowedMimeTypes.includes(declaredMime) || !expectedMimes.includes(declaredMime)) {
    throw new AppError(
      400,
      'MIME_TYPE_MISMATCH',
      'Tipe MIME file tidak sesuai atau tidak diizinkan oleh kebijakan keamanan.'
    );
  }

  if (!matchesMagicBytes(ext, file.buffer)) {
    throw new AppError(
      400,
      'FILE_SIGNATURE_INVALID',
      'Tanda tangan biner file tidak cocok dengan ekstensi yang dideklarasikan.'
    );
  }

  return { extension: ext, sanitizedName };
}
