/**
 * ARFF CORE — CR-002E Increment 4A
 * Strict output integrity validator for isolated parser subprocess responses.
 */
import crypto from 'node:crypto';
import {
  EXTRACTION_SCHEMA_VERSION,
  validateStructuredContent,
  type ExtractionResult,
} from '../../shared/extractionContract.ts';
import type { WorkerIpcResponse } from './parserIsolationContracts.ts';

export interface OutputValidationInput {
  readonly response: unknown;
  readonly rawSerializedBytes: number;
  readonly maxOutputBytes: number;
  readonly expectedExecutionId: string;
  readonly expectedDocumentId: string;
  readonly expectedVersionId: string;
  readonly expectedSourceFileSha256: string;
}

export interface OutputValidationOutcome {
  readonly valid: boolean;
  readonly reason?: string;
  readonly result?: ExtractionResult;
  readonly diagnostics?: Record<string, unknown> | null;
}

export function computeExpectedOutputChecksum(
  documentId: string,
  versionId: string,
  sourceFileSha256: string,
  blockCount: number,
  charCount: number
): string {
  return crypto
    .createHash('sha256')
    .update(
      Buffer.from(
        JSON.stringify({
          schema: EXTRACTION_SCHEMA_VERSION,
          documentId,
          versionId,
          sourceFileSha256,
          blockCount,
          charCount,
        }),
        'utf8'
      )
    )
    .digest('hex');
}

export class ParserOutputValidator {
  public static validate(input: OutputValidationInput): OutputValidationOutcome {
    if (input.rawSerializedBytes > input.maxOutputBytes) {
      return { valid: false, reason: 'PARSER_OUTPUT_SIZE_EXCEEDED' };
    }
    const resp = input.response as Partial<WorkerIpcResponse> | null;
    if (!resp || typeof resp !== 'object') {
      return { valid: false, reason: 'PARSER_OUTPUT_MALFORMED' };
    }
    if (resp.executionId !== input.expectedExecutionId) {
      return { valid: false, reason: 'PARSER_EXECUTION_ID_MISMATCH' };
    }
    if (resp.kind !== 'PARSE_COMPLETE' || !resp.result || typeof resp.result !== 'object') {
      return { valid: false, reason: 'PARSER_OUTPUT_UNEXPECTED_MESSAGE' };
    }

    const r = resp.result as ExtractionResult & Record<string, unknown>;
    if (!r.identity || !r.provenance || !r.content || !r.quality) {
      return { valid: false, reason: 'PARSER_OUTPUT_SCHEMA_INVALID' };
    }
    // Subprocess must never assert approval or publication fields
    if ('approvalStatus' in r || 'publicationStatus' in r) {
      return { valid: false, reason: 'PARSER_OUTPUT_PRIVILEGE_FIELD_FORBIDDEN' };
    }
    if (r.provenance.extractionSchemaVersion !== EXTRACTION_SCHEMA_VERSION) {
      return { valid: false, reason: 'PARSER_OUTPUT_SCHEMA_VERSION_MISMATCH' };
    }
    if (
      r.identity.documentId !== input.expectedDocumentId ||
      r.identity.versionId !== input.expectedVersionId ||
      r.identity.sourceFileSha256 !== input.expectedSourceFileSha256
    ) {
      return { valid: false, reason: 'PARSER_OUTPUT_IDENTITY_MISMATCH' };
    }

    const contentCheck = validateStructuredContent(r.content, {
      documentId: input.expectedDocumentId,
      versionId: input.expectedVersionId,
      sourceFileSha256: input.expectedSourceFileSha256,
    });
    if (!contentCheck.valid) {
      return { valid: false, reason: contentCheck.reason ?? 'INVALID_SOURCE_REFERENCE' };
    }

    const expectedChecksum = computeExpectedOutputChecksum(
      input.expectedDocumentId,
      input.expectedVersionId,
      input.expectedSourceFileSha256,
      r.content.contentBlocks.length,
      r.quality.extractedCharacterCount
    );
    if (r.provenance.outputChecksum !== expectedChecksum) {
      return { valid: false, reason: 'PARSER_OUTPUT_CHECKSUM_MISMATCH' };
    }

    return {
      valid: true,
      result: r,
      diagnostics: (resp.diagnostics && typeof resp.diagnostics === 'object'
        ? resp.diagnostics
        : null) as Record<string, unknown> | null,
    };
  }
}
