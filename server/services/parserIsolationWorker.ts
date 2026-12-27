/**
 * ARFF CORE — CR-002E Increment 4A
 * Dedicated OS Subprocess Parser Worker (server-controlled entry point).
 *
 * - Runs strictly with sanitized env allowlist and isolated tmpdir cwd.
 * - Never executes arbitrary commands, shell scripts, or external fetches.
 * - Re-verifies input SHA-256 and refuses actual documents (defense-in-depth).
 * - Dispatches to PDFExtractionAdapter / DOCXExtractionAdapter; PPTX NOT implemented.
 */
import crypto from 'node:crypto';
import {
  ExtractionError,
  EXTRACTION_SCHEMA_VERSION,
  validateExtractionSecurityContext,
} from '../../shared/extractionContract.ts';
import { PDFExtractionAdapter } from './pdfExtractionAdapter.ts';
import { DOCXExtractionAdapter } from './docxExtractionAdapter.ts';
import { PPTXExtractionAdapter } from './pptxExtractionAdapter.ts';
import type { WorkerIpcRequest, WorkerIpcResponse } from './parserIsolationContracts.ts';

// Defense-in-depth network block inside parser subprocess (NOT a replacement for OS netns).
globalThis.fetch = (async () => {
  throw new ExtractionError(
    'PARSER_NETWORK_ACCESS_FORBIDDEN',
    'Akses jaringan tidak diizinkan dari subprocess parser.',
    'SECURITY',
    false
  );
}) as typeof fetch;

let handled = false;
const startCpu = process.cpuUsage();

function sendResponse(payload: WorkerIpcResponse, onSent?: () => void): void {
  if (typeof process.send === 'function' && process.connected) {
    process.send(payload, () => {
      onSent?.();
    });
  } else {
    onSent?.();
  }
}

function getStats() {
  const cpu = process.cpuUsage(startCpu);
  return {
    rssBytes: process.memoryUsage().rss,
    cpuUserMs: Math.round(cpu.user / 1000),
    cpuSystemMs: Math.round(cpu.system / 1000),
  };
}

process.on('message', async (raw: unknown) => {
  if (handled) return;
  handled = true;

  const msg = raw as Partial<WorkerIpcRequest> | null;
  if (!msg || msg.kind !== 'EXECUTE_PARSE' || typeof msg.executionId !== 'string') {
    sendResponse({
      kind: 'PARSE_ERROR',
      executionId: String(msg?.executionId ?? 'unknown'),
      errorCode: 'WORKER_INVALID_MESSAGE',
      errorMessage: 'Pesan IPC ke subprocess parser tidak valid.',
      errorCategory: 'FORMAT',
      ...getStats(),
    });
    process.exitCode = 1;
    return;
  }

  // Test-only fault injection strictly in NODE_ENV=test and non-actual synthetic docs
  const allowFault =
    process.env.NODE_ENV === 'test' &&
    msg.securityContext?.isActualDocument === false &&
    !!msg.__testFaultMode;

  if (allowFault) {
    switch (msg.__testFaultMode) {
      case 'hang':
        setInterval(() => {}, 1000);
        return;
      case 'ignore_sigterm':
        process.on('SIGTERM', () => {
          // Intentionally ignore SIGTERM to test parent SIGKILL escalation
        });
        setInterval(() => {}, 1000);
        return;
      case 'crash':
        process.exit(42);
        return;
      case 'env_probe': {
        sendResponse(
          {
            kind: 'PARSE_ERROR',
            executionId: msg.executionId,
            errorCode: 'ENV_PROBE_REPORT',
            errorMessage: 'Laporan kunci env subprocess untuk pengujian.',
            errorCategory: 'SECURITY',
            diagnostics: { envKeys: Object.keys(process.env).sort() },
            ...getStats(),
          },
          () => process.exit(0)
        );
        return;
      }
      case 'network_probe': {
        let blocked = false;
        try {
          await globalThis.fetch('https://example.invalid/should-not-connect');
        } catch {
          blocked = true;
        }
        sendResponse(
          {
            kind: 'PARSE_ERROR',
            executionId: msg.executionId,
            errorCode: blocked ? 'NETWORK_PROBE_BLOCKED' : 'NETWORK_PROBE_ALLOWED',
            errorMessage: 'Hasil pemeriksaan fetch di dalam subprocess.',
            errorCategory: 'SECURITY',
            diagnostics: { fetchBlockedInWorker: blocked },
            ...getStats(),
          },
          () => process.exit(0)
        );
        return;
      }
      case 'oversized_output': {
        sendResponse(
          {
            kind: 'PARSE_COMPLETE',
            executionId: msg.executionId,
            diagnostics: { filler: 'X'.repeat(250_000) },
            result: {
              identity: {
                extractionId: 'ext-big',
                documentId: msg.documentId ?? '',
                versionId: msg.versionId ?? '',
                airportCode: msg.airportCode ?? 'CGK',
                sourceFileSha256: msg.sourceFileSha256 ?? '',
                sourceFileFormat: 'pdf',
                sourceFileSize: 1,
                sourceObjectGeneration: null,
              },
              provenance: {
                extractorIdentity: 'test',
                extractorVersion: '0',
                extractionSchemaVersion: EXTRACTION_SCHEMA_VERSION,
                extractionStartedAt: new Date().toISOString(),
                extractionCompletedAt: new Date().toISOString(),
                extractionDurationMs: 1,
                extractionStatus: 'EXTRACTED',
                auditCorrelationId: msg.auditCorrelationId ?? 'corr',
                outputChecksum: '0'.repeat(64),
              },
              content: {
                documentTitle: null,
                documentMetadata: {
                  source: 'EXTRACTED_FROM_FILE',
                  embeddedTitle: null,
                  embeddedAuthor: null,
                  subject: null,
                  keywords: [],
                  creationDate: null,
                  modificationDate: null,
                  pageCount: 1,
                  slideCount: null,
                  language: null,
                },
                sections: [],
                headings: [],
                paragraphs: [],
                tables: [],
                contentBlocks: [],
                sourceReferences: [],
              },
              quality: {
                extractedCharacterCount: 0,
                extractedWordCount: 0,
                extractedBlockCount: 0,
                extractionWarnings: [],
                missingContentIndicators: [],
                ocrRequired: false,
                ocrRequiredLocations: [],
              },
              governanceDiscrepancies: [],
            },
            ...getStats(),
          },
          () => process.exit(0)
        );
        return;
      }
      case 'late_output':
        setTimeout(() => {
          sendResponse(
            {
              kind: 'PARSE_ERROR',
              executionId: msg.executionId!,
              errorCode: 'LATE_RESPONSE',
              errorMessage: 'Late message after deadline.',
              errorCategory: 'RESOURCE',
              ...getStats(),
            },
            () => process.exit(0)
          );
        }, msg.__testDelayMs ?? 400);
        return;
      case 'sleep_then_ok':
        await new Promise((r) => setTimeout(r, msg.__testDelayMs ?? 80));
        break;
      default:
        break;
    }
  }

  try {
    // Defense-in-depth gate inside worker
    const gate = validateExtractionSecurityContext(msg.securityContext);
    if (!gate.authorized) {
      throw new ExtractionError(
        'EXTRACTION_SECURITY_DENIED',
        'Subprocess menolak konteks keamanan yang tidak sah.',
        'SECURITY',
        false
      );
    }
    if (msg.securityContext?.isActualDocument) {
      throw new ExtractionError(
        'ACTUAL_DOCUMENT_BLOCKED',
        'Pemrosesan dokumen aktual tetap diblokir pada Increment 4A.',
        'SECURITY',
        false
      );
    }

    const inputBytes = new Uint8Array(Buffer.from(msg.inputBase64 ?? '', 'base64'));
    const actualSha256 = crypto.createHash('sha256').update(inputBytes).digest('hex');
    if (actualSha256 !== msg.sourceFileSha256) {
      throw new ExtractionError(
        'CHECKSUM_MISMATCH',
        'Verifikasi SHA-256 di dalam subprocess gagal.',
        'INTEGRITY',
        false
      );
    }

    let result;
    let diagnostics: Record<string, unknown> | null = null;

    if (msg.parserType === 'pdf') {
      const pdfAdapter = new PDFExtractionAdapter();
      const detailed = await pdfAdapter.extractWithDiagnostics({
        documentId: msg.documentId!,
        versionId: msg.versionId!,
        airportCode: msg.airportCode!,
        format: 'pdf',
        sourceFileSha256: msg.sourceFileSha256!,
        sourceFileSize: inputBytes.byteLength,
        securityContext: msg.securityContext!,
        auditCorrelationId: msg.auditCorrelationId!,
        pdfBytes: inputBytes,
        governanceMetadata: msg.governanceMetadata,
        confidentialityLevel: msg.confidentialityLevel,
        requestedOcrLanguages: msg.requestedOcrLanguages,
      });
      const { diagnostics: d, ...canonical } = detailed;
      result = canonical;
      diagnostics = d as unknown as Record<string, unknown>;
    } else if (msg.parserType === 'docx') {
      const docxAdapter = new DOCXExtractionAdapter();
      const detailed = await docxAdapter.extractWithDiagnostics({
        documentId: msg.documentId!,
        versionId: msg.versionId!,
        airportCode: msg.airportCode!,
        format: 'docx',
        sourceFileSha256: msg.sourceFileSha256!,
        sourceFileSize: inputBytes.byteLength,
        securityContext: msg.securityContext!,
        auditCorrelationId: msg.auditCorrelationId!,
        docxBytes: inputBytes,
        governanceMetadata: msg.governanceMetadata,
      });
      const { diagnostics: d, ...canonical } = detailed;
      result = canonical;
      diagnostics = d as unknown as Record<string, unknown>;
    } else if (msg.parserType === 'pptx') {
      const isSyntheticPptxAllowed =
        process.env.NODE_ENV === 'test' &&
        msg.allowSyntheticPptxInIsolatedTest === true &&
        msg.securityContext?.isActualDocument === false &&
        msg.securityContext?.scannerProvenance === 'SYNTHETIC_TEST' &&
        msg.securityContext?.allowSyntheticInIsolatedTest === true;
      if (!isSyntheticPptxAllowed) {
        throw new ExtractionError(
          'PPTX_UPLOAD_AND_PROCESSING_DISABLED',
          'Dispatch PPTX hanya diizinkan pada jalur synthetic isolated testing.',
          'SECURITY',
          false
        );
      }
      const pptxAdapter = new PPTXExtractionAdapter();
      const detailed = await pptxAdapter.extractWithDiagnostics({
        documentId: msg.documentId!,
        versionId: msg.versionId!,
        airportCode: msg.airportCode!,
        format: 'pptx',
        sourceFileSha256: msg.sourceFileSha256!,
        sourceFileSize: inputBytes.byteLength,
        securityContext: msg.securityContext!,
        auditCorrelationId: msg.auditCorrelationId!,
        pptxBytes: inputBytes,
        governanceMetadata: msg.governanceMetadata,
        confidentialityLevel: msg.confidentialityLevel,
      });
      const { diagnostics: d, ...canonical } = detailed;
      result = canonical;
      diagnostics = d as unknown as Record<string, unknown>;
    } else {
      throw new ExtractionError(
        'UNSUPPORTED_EXTRACTION_FORMAT',
        'Format parser tidak dikenali di dalam subprocess.',
        'FORMAT',
        false
      );
    }

    if (allowFault && msg.__testFaultMode === 'bad_schema') {
      (result.provenance as { extractionSchemaVersion: string }).extractionSchemaVersion = 'bad-v0';
    } else if (allowFault && msg.__testFaultMode === 'bad_checksum') {
      (result.provenance as { outputChecksum: string }).outputChecksum = 'a'.repeat(64);
    } else if (allowFault && msg.__testFaultMode === 'bad_source_ref') {
      if (result.content.sourceReferences.length > 0) {
        (result.content.sourceReferences[0] as { sourceFileSha256: string }).sourceFileSha256 =
          '0'.repeat(64);
      }
    }

    const stats = getStats();
    const completePayload: WorkerIpcResponse = {
      kind: 'PARSE_COMPLETE',
      executionId: msg.executionId,
      result,
      diagnostics,
      ...stats,
    };
    if (allowFault && msg.__testFaultMode === 'duplicate_complete') {
      sendResponse(completePayload, () => {
        sendResponse(completePayload, () => process.exit(0));
      });
    } else {
      sendResponse(completePayload, () => process.exit(0));
    }
  } catch (err) {
    const errorPayload: WorkerIpcResponse =
      err instanceof ExtractionError
        ? {
            kind: 'PARSE_ERROR',
            executionId: msg.executionId,
            errorCode: err.code,
            errorMessage: err.sanitizedMessage,
            errorCategory: err.category,
            ...getStats(),
          }
        : {
            kind: 'PARSE_ERROR',
            executionId: msg.executionId,
            errorCode: 'WORKER_UNHANDLED_ERROR',
            errorMessage: 'Kegagalan subprocess parser tersanitasi.',
            errorCategory: 'PARSER',
            ...getStats(),
          };
    sendResponse(errorPayload, () => process.exit(1));
  }
});
