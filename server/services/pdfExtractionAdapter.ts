/**
 * ARFF CORE — CR-002E Increment 2
 * Isolated PDF Extraction Adapter using pdfjs-dist@6.5.438 (exact pinned).
 *
 * Non-Production · Synthetic Fixtures Only · Default-DENY Security Gate.
 * - Actual document processing REMAINS BLOCKED.
 * - NOT wired into upload workflow, active HTTP routes, or knowledgeService.ts.
 * - Does NOT execute embedded JS, actions, attachments, or external fetches.
 * - Table extraction is NOT implemented (DEFERRED).
 * - OCR execution is NOT implemented (DEFERRED — handover records only).
 * - Schema version remains strictly cr-002e-v1.0.
 */
import crypto from 'node:crypto';
import {
  EXTRACTION_SCHEMA_VERSION,
  ExtractionError,
  detectMetadataDiscrepancies,
  validateExtractionRequest,
  validateExtractionSecurityContext,
  validateOcrHandoverRequest,
  validateStructuredContent,
  type DocumentExtractionAdapter,
  type ExtractedContentBlock,
  type ExtractedDocumentMetadata,
  type ExtractionCapabilities,
  type ExtractionIdentity,
  type ExtractionProvenance,
  type ExtractionQualityReport,
  type ExtractionRequest,
  type ExtractionResult,
  type ExtractionStatus,
  type GovernanceDocumentMetadata,
  type OcrHandoverRequest,
  type OcrRequiredReason,
  type PdfSourceLocator,
  type SourceReference,
  type StructuredDocumentContent,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import { MAX_UPLOAD_FILE_BYTES } from '../../shared/storagePolicy.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';

export const PDF_ADAPTER_ID = 'pdfjs-dist-adapter';
export const PDF_ADAPTER_VERSION = '6.5.438-cr002e-inc2';

/**
 * Verified DocumentInitParameters security configuration supported by pdfjs-dist@6.5.438.
 * Note: `isEvalSupported` is removed in pdfjs-dist@6.x; `enableScripting` is only on
 * viewer AnnotationLayer (defaults to false) and is never enabled by this adapter.
 */
export const VERIFIED_PDFJS_SECURITY_CONFIG = Object.freeze({
  disableFontFace: true,
  useSystemFonts: false,
  useWorkerFetch: false,
  useWasm: false,
  stopAtErrors: true,
  enableXfa: false,
  disableRange: true,
  disableStream: true,
  disableAutoFetch: true,
  pdfBug: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  maxImageSize: 1,
  verbosity: 0, // VerbosityLevel.ERRORS
});

export interface PdfExtractionLimits {
  readonly maxFileSizeBytes: number;
  readonly maxPages: number;
  readonly maxExtractedChars: number;
  readonly maxContentBlocks: number;
  readonly timeoutMs: number;
  readonly maxConcurrentExtractions: number;
}

export const DEFAULT_PDF_EXTRACTION_LIMITS: PdfExtractionLimits = Object.freeze({
  // Bounded strictly below canonical MAX_UPLOAD_FILE_BYTES (50 MB) for non-prod 4 GB container.
  maxFileSizeBytes: Math.min(20 * 1024 * 1024, MAX_UPLOAD_FILE_BYTES),
  maxPages: 200,
  maxExtractedChars: 2_000_000,
  maxContentBlocks: 10_000,
  timeoutMs: 10_000,
  maxConcurrentExtractions: 2,
});

export type PdfPageClassificationKind =
  | 'NATIVE_TEXT'
  | 'MIXED_TEXT_IMAGE'
  | 'IMAGE_ONLY'
  | 'EMPTY_PAGE_NEEDS_REVIEW';

export interface PdfPageDiagnostic {
  readonly physicalPageIndex: number;
  readonly displayedPageLabel: string | null;
  readonly classification: PdfPageClassificationKind;
  readonly extractedCharCount: number;
  readonly imageOperatorCount: number;
  readonly ocrCandidate: boolean;
  readonly ocrReason: OcrRequiredReason | null;
  readonly reviewStatus: 'OK' | 'OCR_CANDIDATE' | 'NEEDS_REVIEW' | 'UNKNOWN';
}

export interface PdfTechnicalMetadata {
  readonly creator: string | null;
  readonly producer: string | null;
  readonly pdfFormatVersion: string | null;
}

export interface PdfExtractionDiagnostics {
  readonly totalPageCount: number;
  readonly successfullyProcessedPageCount: number;
  readonly emptyTextPageCount: number;
  readonly imageOnlyPageCount: number;
  readonly mixedTextImagePageCount: number;
  readonly ocrCandidatePageCount: number;
  readonly extractionWarningCount: number;
  readonly sourceReferenceIntegrityValid: boolean;
  readonly pageClassifications: readonly PdfPageDiagnostic[];
  readonly ocrHandoverRequests: readonly OcrHandoverRequest[];
  readonly technicalMetadata: PdfTechnicalMetadata;
  readonly tableExtractionStatus: 'DEFERRED';
  readonly heapDeltaBytes: number;
  readonly activeSecurityConfig: typeof VERIFIED_PDFJS_SECURITY_CONFIG;
  readonly parserIsolationNote: string;
}

export interface PdfExtractionRequest extends ExtractionRequest {
  readonly pdfBytes: Uint8Array;
  readonly sourceObjectGeneration?: string | null;
  readonly governanceMetadata?: GovernanceDocumentMetadata;
  readonly confidentialityLevel?: ConfidentialityLevel | null;
  readonly requestedOcrLanguages?: readonly string[];
  readonly signal?: AbortSignal;
  readonly limitsOverride?: Partial<PdfExtractionLimits>;
  /** Explicit test-only flag for verifying parser timeout behavior without changing pdfjs behavior. */
  readonly __testDelayBeforePageMs?: number;
}

export interface PdfExtractionDetailedResult extends ExtractionResult {
  readonly diagnostics: PdfExtractionDiagnostics;
}

interface PdfJsTextItem {
  str?: string;
  hasEOL?: boolean;
}

interface PdfJsModule {
  getDocument: (params: Record<string, unknown>) => {
    promise: Promise<{
      numPages: number;
      getMetadata: () => Promise<{
        info?: Record<string, unknown> | null;
      }>;
      getPageLabels: () => Promise<Array<string> | null>;
      getPage: (pageNumber: number) => Promise<{
        getTextContent: () => Promise<{ items: Array<PdfJsTextItem> }>;
        getOperatorList: () => Promise<{ fnArray: number[] }>;
        cleanup?: () => void;
      }>;
      destroy?: () => Promise<void>;
    }>;
    destroy: () => Promise<void>;
  };
  OPS: Record<string, number>;
  GlobalWorkerOptions?: { workerSrc?: string };
}

let cachedPdfJsModule: PdfJsModule | null = null;
let activeExtractions = 0;

function sha256HexBytes(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function sanitizePdfErrorMessage(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, '[URL_REDACTED]')
    .replace(/(token|bearer|key|secret|password)=\S+/gi, '$1=[REDACTED]')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, 180);
}

function parsePdfDateToIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Standard PDF date: D:YYYYMMDDHHmmSSOHH'mm'
  const match = trimmed.match(
    /^(?:D:)?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(Z|[+-]\d{2}'?\d{2}'?)?/
  );
  if (!match) return null;
  const year = match[1];
  const month = match[2] ?? '01';
  const day = match[3] ?? '01';
  const hour = match[4] ?? '00';
  const min = match[5] ?? '00';
  const sec = match[6] ?? '00';
  let tz = 'Z';
  if (match[7] && match[7] !== 'Z') {
    const cleanTz = match[7].replace(/'/g, '');
    if (/^[+-]\d{4}$/.test(cleanTz)) {
      tz = `${cleanTz.slice(0, 3)}:${cleanTz.slice(3)}`;
    }
  }
  const isoCandidate = `${year}-${month}-${day}T${hour}:${min}:${sec}${tz}`;
  const parsed = Date.parse(isoCandidate);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned.length > 0 ? cleaned : null;
}

function parseKeywords(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  return value
    .split(/[,;]/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function extractTextLinesFromItems(items: readonly PdfJsTextItem[]): string[] {
  const lines: string[] = [];
  let current = '';
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const text = item.str;
    if (text.length > 0) {
      if (current.length > 0 && !current.endsWith(' ') && !text.startsWith(' ')) {
        current += ' ';
      }
      current += text;
    }
    if (item.hasEOL) {
      const cleaned = current.replace(/\s+/g, ' ').trim();
      if (cleaned.length > 0) {
        lines.push(cleaned);
      }
      current = '';
    }
  }
  const tail = current.replace(/\s+/g, ' ').trim();
  if (tail.length > 0) {
    lines.push(tail);
  }
  return lines;
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  // Per PDF spec, header may appear within first 1024 bytes.
  const searchLen = Math.min(bytes.byteLength, 1024);
  const headerSlice = Buffer.from(bytes.buffer, bytes.byteOffset, searchLen).toString('latin1');
  return /%PDF-\d\.\d/.test(headerSlice);
}

function checkAbortOrTimeout(
  signal: AbortSignal | undefined,
  deadlineMs: number,
  state: { timedOut: boolean }
): void {
  if (signal?.aborted) {
    throw new ExtractionError(
      'PDF_EXTRACTION_CANCELLED',
      'Ekstraksi PDF dibatalkan sebelum selesai.',
      'RESOURCE',
      true
    );
  }
  if (state.timedOut || Date.now() >= deadlineMs) {
    state.timedOut = true;
    throw new ExtractionError(
      'PDF_PARSER_TIMEOUT',
      'Ekstraksi PDF melebihi batas waktu pemrosesan.',
      'RESOURCE',
      true
    );
  }
}

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        new ExtractionError(
          'PDF_EXTRACTION_CANCELLED',
          'Ekstraksi PDF dibatalkan saat pemrosesan.',
          'RESOURCE',
          true
        )
      );
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

export async function loadPdfJsModule(): Promise<PdfJsModule> {
  if (cachedPdfJsModule) return cachedPdfJsModule;
  try {
    // Use legacy build for maximum headless Node.js stability without DOM globals.
    const mod = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as PdfJsModule;
    if (typeof mod.getDocument !== 'function' || !mod.OPS) {
      throw new Error('INVALID_PDFJS_EXPORT');
    }
    cachedPdfJsModule = mod;
    return mod;
  } catch {
    throw new ExtractionError(
      'PDF_PARSER_INIT_FAILED',
      'Inisialisasi parser PDF gagal.',
      'PARSER',
      false
    );
  }
}

export function getActivePdfExtractionCount(): number {
  return activeExtractions;
}

export class PDFExtractionAdapter implements DocumentExtractionAdapter {
  public readonly adapterId = PDF_ADAPTER_ID;
  public readonly version = PDF_ADAPTER_VERSION;
  public readonly defaultLimits: PdfExtractionLimits;
  public readonly capabilities: ExtractionCapabilities;

  constructor(limits: Partial<PdfExtractionLimits> = {}) {
    const merged: PdfExtractionLimits = {
      ...DEFAULT_PDF_EXTRACTION_LIMITS,
      ...limits,
      maxFileSizeBytes: Math.min(
        limits.maxFileSizeBytes ?? DEFAULT_PDF_EXTRACTION_LIMITS.maxFileSizeBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };
    this.defaultLimits = Object.freeze(merged);
    this.capabilities = Object.freeze({
      supportedFormats: ['pdf'] as const,
      supportsPageLocator: true,
      supportsHeadingHierarchy: false,
      supportsTableExtraction: false,
      supportsSpeakerNotes: false,
      supportsOcrDetection: true,
      maxFileSizeBytes: merged.maxFileSizeBytes,
    });
  }

  public supportsFormat(format: SupportedExtractionFormat): boolean {
    return format === 'pdf';
  }

  public async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const detailed = request as Partial<PdfExtractionRequest>;
    if (!(detailed.pdfBytes instanceof Uint8Array)) {
      throw new ExtractionError(
        'PDF_BYTES_REQUIRED',
        'Buffer byte PDF sintetis diperlukan untuk ekstraksi terisolasi.',
        'FORMAT',
        false
      );
    }
    const result = await this.extractWithDiagnostics(detailed as PdfExtractionRequest);
    const { diagnostics: _ignored, ...canonical } = result;
    return canonical;
  }

  public async extractWithDiagnostics(
    request: PdfExtractionRequest
  ): Promise<PdfExtractionDetailedResult> {
    const startedAtMs = Date.now();
    const startedAtIso = new Date(startedAtMs).toISOString();
    const heapBefore = process.memoryUsage().heapUsed;

    // 1. Validate canonical request envelope (format, version binding, sha256 format)
    const reqCheck = validateExtractionRequest(request);
    if (!reqCheck.valid) {
      throw new ExtractionError(
        reqCheck.reason ?? 'EXTRACTION_REQUEST_INVALID',
        `Permintaan ekstraksi PDF ditolak (${reqCheck.reason ?? 'INVALID'}).`,
        reqCheck.reason === 'UNSUPPORTED_EXTRACTION_FORMAT' ? 'FORMAT' : 'INTEGRITY',
        false
      );
    }
    if (!this.supportsFormat(request.format)) {
      throw new ExtractionError(
        'UNSUPPORTED_EXTRACTION_FORMAT',
        'Format file tidak didukung oleh PDFExtractionAdapter.',
        'FORMAT',
        false
      );
    }

    // 2. Default-DENY security gate (synthetic clearance strictly blocked on actual docs)
    const gate = validateExtractionSecurityContext(request.securityContext, startedAtMs);
    if (!gate.authorized) {
      throw new ExtractionError(
        'EXTRACTION_SECURITY_DENIED',
        `Ekstraksi PDF ditolak oleh security gate (${gate.reasons[0] ?? 'DENY'}).`,
        'SECURITY',
        false
      );
    }

    // 3. Enforce resource limits before parser initialization
    const limits: PdfExtractionLimits = {
      ...this.defaultLimits,
      ...(request.limitsOverride ?? {}),
      maxFileSizeBytes: Math.min(
        request.limitsOverride?.maxFileSizeBytes ?? this.defaultLimits.maxFileSizeBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };

    if (!(request.pdfBytes instanceof Uint8Array) || request.pdfBytes.byteLength === 0) {
      throw new ExtractionError(
        'PDF_EMPTY_FILE',
        'Berkas PDF kosong dan tidak dapat diproses.',
        'FORMAT',
        false
      );
    }
    if (request.pdfBytes.byteLength > limits.maxFileSizeBytes) {
      throw new ExtractionError(
        'PDF_FILE_SIZE_LIMIT_EXCEEDED',
        'Ukuran berkas PDF melampaui batas pemrosesan yang diizinkan.',
        'RESOURCE',
        false
      );
    }

    // 4. Verify SHA-256 integrity of actual PDF bytes against request & security context
    const actualSha256 = sha256HexBytes(request.pdfBytes);
    if (actualSha256 !== request.sourceFileSha256) {
      throw new ExtractionError(
        'CHECKSUM_MISMATCH',
        'Checksum SHA-256 berkas PDF tidak cocok dengan nilai yang diharapkan.',
        'INTEGRITY',
        false
      );
    }

    // 5. Reject missing PDF magic header prior to invoking parser
    if (!hasPdfMagicHeader(request.pdfBytes)) {
      throw new ExtractionError(
        'PDF_INVALID_HEADER',
        'Signature header berkas bukan dokumen PDF yang valid.',
        'FORMAT',
        false
      );
    }

    // 6. Concurrency cap
    if (activeExtractions >= limits.maxConcurrentExtractions) {
      throw new ExtractionError(
        'PDF_CONCURRENCY_LIMIT_EXCEEDED',
        'Batas ekstraksi PDF konkuren telah tercapai.',
        'RESOURCE',
        true
      );
    }

    activeExtractions += 1;
    const deadlineMs = startedAtMs + limits.timeoutMs;
    const timeoutState = { timedOut: false };
    let loadingTask: ReturnType<PdfJsModule['getDocument']> | null = null;
    let pdfDocument: Awaited<ReturnType<PdfJsModule['getDocument']>['promise']> | null = null;
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    const safeDestroy = () => {
      try {
        if (pdfDocument && typeof pdfDocument.destroy === 'function') {
          void Promise.resolve(pdfDocument.destroy()).catch(() => {});
        }
      } catch {
        // Ignore teardown error.
      }
      try {
        if (loadingTask && typeof loadingTask.destroy === 'function') {
          void Promise.resolve(loadingTask.destroy()).catch(() => {});
        }
      } catch {
        // Ignore teardown error.
      }
    };

    const onAbortDestroy = () => {
      safeDestroy();
    };

    try {
      checkAbortOrTimeout(request.signal, deadlineMs, timeoutState);
      if (request.signal) {
        request.signal.addEventListener('abort', onAbortDestroy, { once: true });
      }

      const pdfjs = await loadPdfJsModule();
      const imageOps = new Set<number>(
        [
          pdfjs.OPS.paintImageXObject,
          pdfjs.OPS.paintInlineImageXObject,
          pdfjs.OPS.paintImageMaskXObject,
          pdfjs.OPS.paintImageXObjectRepeat,
          pdfjs.OPS.paintImageMaskXObjectRepeat,
        ].filter((n) => typeof n === 'number')
      );

      // Copy buffer so pdf.js worker transfer cannot detach caller's Uint8Array.
      const dataCopy = new Uint8Array(request.pdfBytes.byteLength);
      dataCopy.set(request.pdfBytes);

      // Use strictly verified pdfjs-dist@6.5.438 security parameters (no URLs, no fetch, no XFA, no JS).
      loadingTask = pdfjs.getDocument({
        data: dataCopy,
        ...VERIFIED_PDFJS_SECURITY_CONFIG,
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          timeoutState.timedOut = true;
          safeDestroy();
          reject(
            new ExtractionError(
              'PDF_PARSER_TIMEOUT',
              'Ekstraksi PDF melebihi batas waktu pemrosesan.',
              'RESOURCE',
              true
            )
          );
        }, limits.timeoutMs);
      });
      // Prevent unhandled rejection if loadingTask finishes before timeout fires
      timeoutPromise.catch(() => {});

      const abortPromise = new Promise<never>((_, reject) => {
        if (!request.signal) return;
        const rejectAbort = () => {
          reject(
            new ExtractionError(
              'PDF_EXTRACTION_CANCELLED',
              'Ekstraksi PDF dibatalkan sebelum selesai.',
              'RESOURCE',
              true
            )
          );
        };
        if (request.signal.aborted) {
          rejectAbort();
        } else {
          request.signal.addEventListener('abort', rejectAbort, { once: true });
        }
      });
      abortPromise.catch(() => {});

      const raceTargets: Array<Promise<unknown>> = [loadingTask.promise, timeoutPromise];
      if (request.signal) raceTargets.push(abortPromise);

      pdfDocument = (await Promise.race(raceTargets)) as Awaited<
        ReturnType<PdfJsModule['getDocument']>['promise']
      >;
      checkAbortOrTimeout(request.signal, deadlineMs, timeoutState);

      const numPages = pdfDocument.numPages;
      if (!Number.isInteger(numPages) || numPages < 1) {
        throw new ExtractionError(
          'PDF_INVALID_PAGE_COUNT',
          'Jumlah halaman PDF tidak valid.',
          'FORMAT',
          false
        );
      }
      if (numPages > limits.maxPages) {
        throw new ExtractionError(
          'PDF_PAGE_LIMIT_EXCEEDED',
          `Jumlah halaman PDF (${numPages}) melampaui batas maksimum (${limits.maxPages}).`,
          'RESOURCE',
          false
        );
      }

      // Extract embedded metadata without overwriting governance metadata.
      let infoObj: Record<string, unknown> = {};
      try {
        const metaResult = await pdfDocument.getMetadata();
        if (metaResult?.info && typeof metaResult.info === 'object') {
          infoObj = metaResult.info;
        }
      } catch {
        // Metadata errors must not crash text extraction; record warning later.
      }

      let pageLabels: Array<string> | null = null;
      try {
        pageLabels = await pdfDocument.getPageLabels();
      } catch {
        pageLabels = null;
      }

      const extractedMetadata: ExtractedDocumentMetadata = {
        source: 'EXTRACTED_FROM_FILE',
        embeddedTitle: normalizeOptionalString(infoObj.Title),
        embeddedAuthor: normalizeOptionalString(infoObj.Author),
        subject: normalizeOptionalString(infoObj.Subject),
        keywords: parseKeywords(infoObj.Keywords),
        creationDate: parsePdfDateToIso(infoObj.CreationDate),
        modificationDate: parsePdfDateToIso(infoObj.ModDate),
        pageCount: numPages,
        slideCount: null,
        language: normalizeOptionalString(infoObj.Language),
      };

      const technicalMetadata: PdfTechnicalMetadata = {
        creator: normalizeOptionalString(infoObj.Creator),
        producer: normalizeOptionalString(infoObj.Producer),
        pdfFormatVersion: normalizeOptionalString(infoObj.PDFFormatVersion),
      };

      const contentBlocks: ExtractedContentBlock[] = [];
      const sourceReferences: SourceReference[] = [];
      const warnings: string[] = [];
      const missingContentIndicators: string[] = [];
      const ocrRequiredLocations: SourceReference[] = [];
      const ocrHandoverRequests: OcrHandoverRequest[] = [];
      const pageClassifications: PdfPageDiagnostic[] = [];

      let sequenceOrder = 0;
      let totalChars = 0;
      let totalWords = 0;
      let processedPages = 0;
      let emptyTextPageCount = 0;
      let imageOnlyPageCount = 0;
      let mixedTextImagePageCount = 0;
      let ocrCandidatePageCount = 0;
      const requestedOcrLanguages =
        request.requestedOcrLanguages && request.requestedOcrLanguages.length > 0
          ? request.requestedOcrLanguages
          : ['ind', 'eng'];

      for (let physicalPage = 1; physicalPage <= numPages; physicalPage++) {
        checkAbortOrTimeout(request.signal, deadlineMs, timeoutState);
        if (request.__testDelayBeforePageMs && request.__testDelayBeforePageMs > 0) {
          await sleepWithAbort(request.__testDelayBeforePageMs, request.signal);
          checkAbortOrTimeout(request.signal, deadlineMs, timeoutState);
        }

        const page = await pdfDocument.getPage(physicalPage);
        const displayedPageLabel =
          pageLabels &&
          typeof pageLabels[physicalPage - 1] === 'string' &&
          pageLabels[physicalPage - 1].trim().length > 0
            ? pageLabels[physicalPage - 1].trim()
            : null;

        let textLines: string[] = [];
        let imageOpCount = 0;

        try {
          const textContent = await page.getTextContent();
          textLines = extractTextLinesFromItems(
            Array.isArray(textContent?.items) ? textContent.items : []
          );
        } catch {
          warnings.push(`PAGE_${physicalPage}_TEXT_EXTRACTION_WARNING`);
        }

        try {
          const opList = await page.getOperatorList();
          if (Array.isArray(opList?.fnArray)) {
            for (const op of opList.fnArray) {
              if (imageOps.has(op)) imageOpCount += 1;
            }
          }
        } catch {
          warnings.push(`PAGE_${physicalPage}_OPERATOR_INSPECTION_WARNING`);
        } finally {
          try {
            page.cleanup?.();
          } catch {
            // Non-fatal page cleanup error.
          }
        }

        const pageJoinedText = textLines.join('\n').trim();
        const pageCharCount = pageJoinedText.length;
        const hasText = pageCharCount > 0;
        const hasImages = imageOpCount > 0;

        let classification: PdfPageClassificationKind;
        let ocrCandidate = false;
        let ocrReason: OcrRequiredReason | null = null;
        let reviewStatus: PdfPageDiagnostic['reviewStatus'] = 'OK';

        if (hasText && hasImages) {
          classification = 'MIXED_TEXT_IMAGE';
          mixedTextImagePageCount += 1;
          ocrCandidate = true;
          ocrReason = 'MIXED_CONTENT_PAGE';
          reviewStatus = 'OCR_CANDIDATE';
          ocrCandidatePageCount += 1;
          warnings.push(`PAGE_${physicalPage}_MIXED_TEXT_AND_IMAGE_OCR_REVIEW`);
        } else if (hasText && !hasImages) {
          classification = 'NATIVE_TEXT';
        } else if (!hasText && hasImages) {
          classification = 'IMAGE_ONLY';
          imageOnlyPageCount += 1;
          emptyTextPageCount += 1;
          ocrCandidate = true;
          ocrReason = 'IMAGE_ONLY_PDF';
          reviewStatus = 'OCR_CANDIDATE';
          ocrCandidatePageCount += 1;
          missingContentIndicators.push(`PAGE_${physicalPage}_IMAGE_ONLY_NO_NATIVE_TEXT`);
        } else {
          // Do NOT claim an empty page is a scanned page without image evidence.
          classification = 'EMPTY_PAGE_NEEDS_REVIEW';
          emptyTextPageCount += 1;
          reviewStatus = 'NEEDS_REVIEW';
          missingContentIndicators.push(`PAGE_${physicalPage}_EMPTY_TEXT_NEEDS_REVIEW`);
          warnings.push(`PAGE_${physicalPage}_EMPTY_OR_UNVERIFIED_TEXT`);
        }

        let blockIndexOnPage = 0;

        for (const line of textLines) {
          totalChars += line.length;
          totalWords += countWords(line);
          if (totalChars > limits.maxExtractedChars) {
            throw new ExtractionError(
              'PDF_CHAR_LIMIT_EXCEEDED',
              'Jumlah karakter hasil ekstraksi PDF melampaui batas maksimum.',
              'RESOURCE',
              false
            );
          }
          if (contentBlocks.length + 1 > limits.maxContentBlocks) {
            throw new ExtractionError(
              'PDF_BLOCK_LIMIT_EXCEEDED',
              'Jumlah blok konten hasil ekstraksi PDF melampaui batas maksimum.',
              'RESOURCE',
              false
            );
          }

          const blockId = `pdf-${request.documentId}-v${request.versionId}-p${physicalPage}-b${blockIndexOnPage}`;
          const referenceId = `ref-${blockId}`;
          const locator: PdfSourceLocator = {
            format: 'pdf',
            physicalPageIndex: physicalPage,
            displayedPageLabel,
            blockIndex: blockIndexOnPage,
            charOffsetStart: 0,
            charOffsetEnd: line.length,
          };
          sourceReferences.push({
            referenceId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId,
            locator,
          });
          contentBlocks.push({
            blockId,
            sequenceOrder,
            sourceRefId: referenceId,
            blockType: 'PARAGRAPH',
            content: line,
          });
          blockIndexOnPage += 1;
          sequenceOrder += 1;
        }

        if (hasImages) {
          if (contentBlocks.length + 1 > limits.maxContentBlocks) {
            throw new ExtractionError(
              'PDF_BLOCK_LIMIT_EXCEEDED',
              'Jumlah blok konten hasil ekstraksi PDF melampaui batas maksimum.',
              'RESOURCE',
              false
            );
          }
          const imgBlockId = `pdf-${request.documentId}-v${request.versionId}-p${physicalPage}-img${blockIndexOnPage}`;
          const imgRefId = `ref-${imgBlockId}`;
          const imgRef: SourceReference = {
            referenceId: imgRefId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId: imgBlockId,
            locator: {
              format: 'pdf',
              physicalPageIndex: physicalPage,
              displayedPageLabel,
              blockIndex: blockIndexOnPage,
            },
          };
          sourceReferences.push(imgRef);
          contentBlocks.push({
            blockId: imgBlockId,
            sequenceOrder,
            sourceRefId: imgRefId,
            blockType: 'IMAGE_PLACEHOLDER',
            altText: null,
            content: `[IMAGE_CONTENT_DETECTED_PAGE_${physicalPage}_COUNT_${imageOpCount}]`,
          });
          blockIndexOnPage += 1;
          sequenceOrder += 1;
        }

        if (ocrCandidate && ocrReason) {
          if (contentBlocks.length + 1 > limits.maxContentBlocks) {
            throw new ExtractionError(
              'PDF_BLOCK_LIMIT_EXCEEDED',
              'Jumlah blok konten hasil ekstraksi PDF melampaui batas maksimum.',
              'RESOURCE',
              false
            );
          }
          const ocrBlockId = `pdf-${request.documentId}-v${request.versionId}-p${physicalPage}-ocr${blockIndexOnPage}`;
          const ocrRefId = `ref-${ocrBlockId}`;
          const ocrRef: SourceReference = {
            referenceId: ocrRefId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId: ocrBlockId,
            locator: {
              format: 'pdf',
              physicalPageIndex: physicalPage,
              displayedPageLabel,
              blockIndex: blockIndexOnPage,
            },
          };
          sourceReferences.push(ocrRef);
          ocrRequiredLocations.push(ocrRef);
          contentBlocks.push({
            blockId: ocrBlockId,
            sequenceOrder,
            sourceRefId: ocrRefId,
            blockType: 'OCR_REQUIRED_BLOCK',
            ocrReason,
            content: `[OCR_REQUIRED_PAGE_${physicalPage}_${ocrReason}]`,
          });

          const handover: OcrHandoverRequest = {
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            sourceReference: ocrRef,
            ocrRequiredLocation: displayedPageLabel
              ? `page:${physicalPage} (label:${displayedPageLabel})`
              : `page:${physicalPage}`,
            ocrRequiredReason: ocrReason,
            requestedLanguages: requestedOcrLanguages,
            processingStatus: 'OCR_REQUIRED',
            securityClearanceReference: `${request.securityContext.scannerProviderId}:${request.securityContext.scannerProvenance}:${request.securityContext.documentSecurityStatus}`,
            confidentialityLevel: request.confidentialityLevel ?? null,
          };
          const handoverCheck = validateOcrHandoverRequest(handover);
          if (handoverCheck.valid) {
            ocrHandoverRequests.push(handover);
          } else {
            warnings.push(`PAGE_${physicalPage}_OCR_HANDOVER_INVALID_${handoverCheck.reason}`);
          }

          blockIndexOnPage += 1;
          sequenceOrder += 1;
        }

        pageClassifications.push({
          physicalPageIndex: physicalPage,
          displayedPageLabel,
          classification,
          extractedCharCount: pageCharCount,
          imageOperatorCount: imageOpCount,
          ocrCandidate,
          ocrReason,
          reviewStatus,
        });
        processedPages += 1;
      }

      const structuredContent: StructuredDocumentContent = {
        documentTitle: extractedMetadata.embeddedTitle,
        documentMetadata: extractedMetadata,
        sections: [],
        headings: [],
        paragraphs: contentBlocks.filter((b) => b.blockType === 'PARAGRAPH'),
        tables: [], // Table extraction DEFERRED per CR-002E Inc. 2 scope.
        contentBlocks,
        sourceReferences,
      };

      const contentIntegrity = validateStructuredContent(structuredContent, {
        documentId: request.documentId,
        versionId: request.versionId,
        sourceFileSha256: actualSha256,
      });
      if (!contentIntegrity.valid) {
        throw new ExtractionError(
          contentIntegrity.reason ?? 'INVALID_SOURCE_REFERENCE',
          'Integritas referensi sumber atau urutan blok konten PDF tidak valid.',
          'INTEGRITY',
          false
        );
      }

      // Honest status resolution: never invent text or claim OCR done.
      let extractionStatus: ExtractionStatus;
      if (imageOnlyPageCount === numPages) {
        extractionStatus = 'OCR_REQUIRED';
      } else if (ocrCandidatePageCount > 0 || emptyTextPageCount > 0) {
        extractionStatus = 'PARTIAL';
      } else {
        extractionStatus = 'EXTRACTED';
      }

      const completedAtMs = Date.now();
      const outputChecksum = sha256HexBytes(
        Buffer.from(
          JSON.stringify({
            schema: EXTRACTION_SCHEMA_VERSION,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockCount: contentBlocks.length,
            charCount: totalChars,
          }),
          'utf8'
        )
      );

      const identity: ExtractionIdentity = {
        extractionId: `ext-pdf-${request.documentId}-${request.versionId}-${actualSha256.slice(0, 12)}`,
        documentId: request.documentId,
        versionId: request.versionId,
        airportCode: request.airportCode,
        sourceFileSha256: actualSha256,
        sourceFileFormat: 'pdf',
        sourceFileSize: request.pdfBytes.byteLength,
        sourceObjectGeneration:
          request.sourceObjectGeneration ?? request.securityContext.sourceObjectGeneration ?? null,
      };

      const provenance: ExtractionProvenance = {
        extractorIdentity: this.adapterId,
        extractorVersion: this.version,
        extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
        extractionStartedAt: startedAtIso,
        extractionCompletedAt: new Date(completedAtMs).toISOString(),
        extractionDurationMs: Math.max(0, completedAtMs - startedAtMs),
        extractionStatus,
        auditCorrelationId: request.auditCorrelationId,
        outputChecksum,
      };

      const quality: ExtractionQualityReport = {
        extractedCharacterCount: totalChars,
        extractedWordCount: totalWords,
        extractedBlockCount: contentBlocks.length,
        extractionWarnings: warnings,
        missingContentIndicators,
        ocrRequired: ocrCandidatePageCount > 0,
        ocrRequiredLocations,
      };

      const governanceDiscrepancies = request.governanceMetadata
        ? detectMetadataDiscrepancies(request.governanceMetadata, extractedMetadata)
        : [];

      const heapAfter = process.memoryUsage().heapUsed;
      const diagnostics: PdfExtractionDiagnostics = {
        totalPageCount: numPages,
        successfullyProcessedPageCount: processedPages,
        emptyTextPageCount,
        imageOnlyPageCount,
        mixedTextImagePageCount,
        ocrCandidatePageCount,
        extractionWarningCount: warnings.length,
        sourceReferenceIntegrityValid: contentIntegrity.valid,
        pageClassifications,
        ocrHandoverRequests,
        technicalMetadata,
        tableExtractionStatus: 'DEFERRED',
        heapDeltaBytes: Math.max(0, heapAfter - heapBefore),
        activeSecurityConfig: VERIFIED_PDFJS_SECURITY_CONFIG,
        parserIsolationNote:
          'Async cleanup via loadingTask.destroy()/pdfDocument.destroy() enforced; OS-level preemptive CPU isolation via worker_threads/subprocess remains a production blocker.',
      };

      return {
        identity,
        provenance,
        content: structuredContent,
        quality,
        governanceDiscrepancies,
        diagnostics,
      };
    } catch (err) {
      if (err instanceof ExtractionError) {
        throw err;
      }
      const errName = (err as { name?: string })?.name ?? '';
      const errMsg = sanitizePdfErrorMessage(
        err instanceof Error ? err.message : String(err)
      );
      if (errName === 'PasswordException' || /password|encrypted/i.test(errMsg)) {
        throw new ExtractionError(
          'PDF_PASSWORD_PROTECTED',
          'Dokumen PDF dilindungi kata sandi atau terenkripsi dan tidak dapat diekstrak.',
          'SECURITY',
          false
        );
      }
      if (
        errName === 'InvalidPDFException' ||
        errName === 'FormatError' ||
        errName === 'UnexpectedResponseException' ||
        /invalid pdf|bad xref|missing pdf/i.test(errMsg)
      ) {
        throw new ExtractionError(
          'PDF_CORRUPTED_OR_INVALID',
          'Dokumen PDF rusak atau tidak sesuai struktur format PDF.',
          'FORMAT',
          false
        );
      }
      if (errName === 'AbortException' || request.signal?.aborted) {
        throw new ExtractionError(
          'PDF_EXTRACTION_CANCELLED',
          'Ekstraksi PDF dibatalkan sebelum selesai.',
          'RESOURCE',
          true
        );
      }
      if (timeoutState.timedOut) {
        throw new ExtractionError(
          'PDF_PARSER_TIMEOUT',
          'Ekstraksi PDF melebihi batas waktu pemrosesan.',
          'RESOURCE',
          true
        );
      }
      throw new ExtractionError(
        'PDF_PARSER_ERROR',
        `Kegagalan parser PDF tersanitasi (${errName || 'ERROR'}).`,
        'PARSER',
        false
      );
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (request.signal) {
        request.signal.removeEventListener('abort', onAbortDestroy);
      }
      try {
        if (pdfDocument && typeof pdfDocument.destroy === 'function') {
          await pdfDocument.destroy();
        }
      } catch {
        // Ignore teardown error.
      }
      try {
        if (loadingTask && typeof loadingTask.destroy === 'function') {
          await loadingTask.destroy();
        }
      } catch {
        // Ignore teardown error.
      }
      activeExtractions = Math.max(0, activeExtractions - 1);
    }
  }
}
