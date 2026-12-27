/**
 * ARFF CORE — CR-002E Increment 3
 * Isolated DOCX Extraction Adapter using yauzl@3.4.0 and fast-xml-parser@5.12.2 (exact pinned).
 *
 * Non-Production · Synthetic Fixtures Only · Default-DENY Security Gate.
 * - Actual document processing REMAINS BLOCKED.
 * - NOT wired into upload workflow, active HTTP routes, or knowledgeService.ts.
 * - Streaming in-memory ZIP extraction ONLY (never writes to filesystem).
 * - Strict ZIP bomb, path traversal, duplicate entry, DTD/entity, depth, node & active content defenses.
 * - Zero fabricated DOCX page numbers (DocxSourceLocator forbids pageNumber/physicalPageIndex).
 * - Schema version remains strictly cr-002e-v1.0.
 */
import crypto from 'node:crypto';
import * as yauzl from 'yauzl';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import {
  EXTRACTION_SCHEMA_VERSION,
  ExtractionError,
  detectMetadataDiscrepancies,
  validateExtractionRequest,
  validateExtractionSecurityContext,
  validateStructuredContent,
  type DocxSourceLocator,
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
  type SourceReference,
  type StructuredDocumentContent,
  type StructuredSection,
  type StructuredTable,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import { MAX_UPLOAD_FILE_BYTES } from '../../shared/storagePolicy.ts';

export const DOCX_ADAPTER_ID = 'docx-ooxml-adapter';
export const DOCX_ADAPTER_VERSION = 'yauzl-3.4.0+fxp-5.12.2-cr002e-inc3';

export interface DocxExtractionLimits {
  readonly maxCompressedFileBytes: number;
  readonly maxDecompressedTotalBytes: number;
  readonly maxArchiveEntryCount: number;
  readonly maxIndividualEntryBytes: number;
  readonly maxCompressionRatio: number;
  readonly maxXmlBytes: number;
  readonly maxXmlDepth: number;
  readonly maxXmlNodeCount: number;
  readonly maxExtractedChars: number;
  readonly maxContentBlocks: number;
  readonly timeoutMs: number;
  readonly maxConcurrentExtractions: number;
}

export const DEFAULT_DOCX_EXTRACTION_LIMITS: DocxExtractionLimits = Object.freeze({
  maxCompressedFileBytes: Math.min(20 * 1024 * 1024, MAX_UPLOAD_FILE_BYTES),
  maxDecompressedTotalBytes: 50 * 1024 * 1024,
  maxArchiveEntryCount: 500,
  maxIndividualEntryBytes: 10 * 1024 * 1024,
  maxCompressionRatio: 100,
  maxXmlBytes: 5 * 1024 * 1024,
  maxXmlDepth: 64,
  maxXmlNodeCount: 50_000,
  maxExtractedChars: 2_000_000,
  maxContentBlocks: 10_000,
  timeoutMs: 10_000,
  maxConcurrentExtractions: 2,
});

export interface DocxTechnicalMetadata {
  readonly description: string | null;
  readonly lastModifiedBy: string | null;
  readonly revision: string | null;
  readonly applicationName: string | null;
}

export interface DocxExtractionDiagnostics {
  readonly paragraphCount: number;
  readonly headingCount: number;
  readonly sectionCount: number;
  readonly tableCount: number;
  readonly tableCellCount: number;
  readonly headerCount: number;
  readonly footerCount: number;
  readonly listItemCount: number;
  readonly sourceReferenceCount: number;
  readonly extractionWarningCount: number;
  readonly externalRelationshipsDetected: readonly string[];
  readonly unsupportedContentIndicators: readonly string[];
  readonly technicalMetadata: DocxTechnicalMetadata;
  readonly sourceReferenceIntegrityValid: boolean;
  readonly archiveEntryCount: number;
  readonly totalDecompressedBytes: number;
  readonly parserIsolationNote: string;
}

export interface DocxExtractionRequest extends ExtractionRequest {
  readonly docxBytes: Uint8Array;
  readonly sourceObjectGeneration?: string | null;
  readonly governanceMetadata?: GovernanceDocumentMetadata;
  readonly signal?: AbortSignal;
  readonly limitsOverride?: Partial<DocxExtractionLimits>;
}

export interface DocxExtractionDetailedResult extends ExtractionResult {
  readonly diagnostics: DocxExtractionDiagnostics;
}

interface OrderedXmlNode {
  [key: string]: unknown;
  ':@'?: Record<string, string>;
}

const ALLOWED_HEADER_FOOTER_REGEX = /^word\/(header|footer)\d+\.xml$/i;
const FORBIDDEN_EXT_REGEX =
  /\.(exe|dll|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|wsh|scr|msi|msp|hta|sh|jar|zip|rar|7z|tar|gz|docx|xlsx|pptx|docm|xlsm|pptm|bin)$/i;
const MACRO_OR_ACTIVE_REGEX =
  /(^|\/)(vbaProject\.bin|vbaData\.xml|macros?|activeX|customUI)(\/|$)/i;
const OLE_EMBEDDING_REGEX = /(^|\/)embeddings(\/|$)/i;
const DTD_OR_ENTITY_REGEX = /<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b/i;
const EXCESSIVE_NUMERIC_ENTITY_REGEX = /&#(?:x[0-9a-f]+|[0-9]+);/gi;

const REQUIRED_OOXML_PARTS = ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'] as const;
const OPTIONAL_STATIC_PARTS = new Set([
  'word/styles.xml',
  'word/numbering.xml',
  'word/_rels/document.xml.rels',
  'docProps/core.xml',
  'docProps/app.xml',
]);

let activeDocxExtractions = 0;

export function getActiveDocxExtractionCount(): number {
  return activeDocxExtractions;
}

function sha256HexBytes(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, '[URL_REDACTED]')
    .replace(/(token|bearer|key|secret|password)=\S+/gi, '$1=[REDACTED]')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, 180);
}

function decodeStandardXmlText(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function normalizeIsoDate(value: string | null): string | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function checkDeadlineOrAbort(signal: AbortSignal | undefined, deadlineMs: number): void {
  if (signal?.aborted) {
    throw new ExtractionError(
      'DOCX_EXTRACTION_CANCELLED',
      'Ekstraksi DOCX dibatalkan sebelum selesai.',
      'RESOURCE',
      true
    );
  }
  if (Date.now() > deadlineMs) {
    throw new ExtractionError(
      'DOCX_PARSER_TIMEOUT',
      'Ekstraksi DOCX melebihi batas waktu pemrosesan.',
      'RESOURCE',
      true
    );
  }
}

function isSafeArchiveEntryName(fileName: string): { safe: boolean; reason?: string } {
  if (!fileName || fileName.length > 512) {
    return { safe: false, reason: 'ZIP_INVALID_ENTRY_NAME' };
  }
  if (fileName.includes('\0') || fileName.includes('\\')) {
    return { safe: false, reason: 'ZIP_PATH_TRAVERSAL' };
  }
  if (fileName.startsWith('/') || /^[a-zA-Z]:/.test(fileName)) {
    return { safe: false, reason: 'ZIP_ABSOLUTE_PATH_FORBIDDEN' };
  }
  const segments = fileName.split('/');
  if (segments.some((s) => s === '..')) {
    return { safe: false, reason: 'ZIP_PATH_TRAVERSAL' };
  }
  return { safe: true };
}

function isRelevantOoxmlPart(fileName: string): boolean {
  if ((REQUIRED_OOXML_PARTS as readonly string[]).includes(fileName)) return true;
  if (OPTIONAL_STATIC_PARTS.has(fileName)) return true;
  return ALLOWED_HEADER_FOOTER_REGEX.test(fileName);
}

/**
 * Validates and parses XML safely using fast-xml-parser@5.12.2 with:
 * - Pre-parse rejection of DTD/DOCTYPE/ENTITY/ELEMENT/ATTLIST/NOTATION
 * - Byte-size cap & numeric entity flood check
 * - processEntities: false (no entity expansion)
 * - XMLValidator well-formedness validation (CVE-2026-141469 fixed in 5.12.1+)
 * - Explicit post-parse depth & node count verification
 */
function parseXmlSafely(
  xmlBuffer: Buffer,
  partName: string,
  limits: DocxExtractionLimits
): OrderedXmlNode[] {
  if (xmlBuffer.byteLength > limits.maxXmlBytes) {
    throw new ExtractionError(
      'XML_SIZE_LIMIT_EXCEEDED',
      `Ukuran XML pada bagian paket melebihi batas (${partName}).`,
      'RESOURCE',
      false
    );
  }
  const xmlText = xmlBuffer.toString('utf8');
  if (DTD_OR_ENTITY_REGEX.test(xmlText)) {
    throw new ExtractionError(
      'XML_DTD_OR_ENTITY_FORBIDDEN',
      'Deklarasi DTD atau entity XML ditolak demi keamanan.',
      'SECURITY',
      false
    );
  }
  const numericMatches = xmlText.match(EXCESSIVE_NUMERIC_ENTITY_REGEX);
  if (numericMatches && numericMatches.length > 500) {
    throw new ExtractionError(
      'XML_ENTITY_EXPANSION_LIMIT_EXCEEDED',
      'Jumlah karakter referensi numerik XML melampaui batas aman.',
      'SECURITY',
      false
    );
  }

  const validation = XMLValidator.validate(xmlText, { allowBooleanAttributes: false });
  if (validation !== true) {
    throw new ExtractionError(
      'XML_MALFORMED',
      `Struktur XML tidak valid pada bagian paket (${partName}).`,
      'FORMAT',
      false
    );
  }

  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
    parseAttributeValue: false,
    processEntities: false,
    trimValues: false,
    ignoreDeclaration: true,
    ignorePiTags: true,
    maxNestedTags: limits.maxXmlDepth,
  });

  let parsed: unknown;
  try {
    parsed = parser.parse(xmlText);
  } catch (e) {
    const msg = sanitizeErrorMessage(e instanceof Error ? e.message : String(e));
    if (/nest|depth/i.test(msg)) {
      throw new ExtractionError(
        'XML_DEPTH_LIMIT_EXCEEDED',
        'Kedalaman struktur XML melampaui batas aman.',
        'RESOURCE',
        false
      );
    }
    throw new ExtractionError(
      'XML_MALFORMED',
      `Gagal mem-parsing XML pada bagian paket (${partName}).`,
      'FORMAT',
      false
    );
  }

  if (!Array.isArray(parsed)) {
    throw new ExtractionError(
      'XML_MALFORMED',
      `Hasil parsing XML tidak sesuai struktur dokumen (${partName}).`,
      'FORMAT',
      false
    );
  }

  // Verify depth & total node count explicitly
  let nodeCount = 0;
  const stack: Array<{ nodes: OrderedXmlNode[]; depth: number }> = [
    { nodes: parsed as OrderedXmlNode[], depth: 0 },
  ];
  while (stack.length > 0) {
    const frame = stack.pop()!;
    if (frame.depth > limits.maxXmlDepth) {
      throw new ExtractionError(
        'XML_DEPTH_LIMIT_EXCEEDED',
        'Kedalaman struktur XML melampaui batas aman.',
        'RESOURCE',
        false
      );
    }
    for (const node of frame.nodes) {
      nodeCount += 1;
      if (nodeCount > limits.maxXmlNodeCount) {
        throw new ExtractionError(
          'XML_NODE_LIMIT_EXCEEDED',
          'Jumlah node XML melampaui batas pemrosesan.',
          'RESOURCE',
          false
        );
      }
      for (const key of Object.keys(node)) {
        if (key === ':@' || key === '#text') continue;
        const val = node[key];
        if (Array.isArray(val)) {
          stack.push({ nodes: val as OrderedXmlNode[], depth: frame.depth + 1 });
        }
      }
    }
  }

  return parsed as OrderedXmlNode[];
}

function getTagName(node: OrderedXmlNode): string | null {
  for (const key of Object.keys(node)) {
    if (key !== ':@') return key;
  }
  return null;
}

function getChildren(node: OrderedXmlNode, tag: string): OrderedXmlNode[] {
  const v = node[tag];
  return Array.isArray(v) ? (v as OrderedXmlNode[]) : [];
}

function getAttr(node: OrderedXmlNode, attrName: string): string | null {
  const attrs = node[':@'];
  if (!attrs || typeof attrs !== 'object') return null;
  const val = attrs[`@_${attrName}`];
  return typeof val === 'string' ? val : null;
}

function findFirstChild(nodes: readonly OrderedXmlNode[], tag: string): OrderedXmlNode | null {
  for (const n of nodes) {
    if (tag in n) return n;
  }
  return null;
}

function extractPlainText(nodes: readonly OrderedXmlNode[]): string {
  const parts: string[] = [];
  const walk = (list: readonly OrderedXmlNode[]) => {
    for (const node of list) {
      const tag = getTagName(node);
      if (!tag) continue;
      if (tag === '#text') {
        const raw = node['#text'];
        if (raw !== undefined && raw !== null) {
          parts.push(decodeStandardXmlText(String(raw)));
        }
      } else if (tag === 'w:tab') {
        parts.push('\t');
      } else if (tag === 'w:br' || tag === 'w:cr') {
        parts.push(' ');
      } else if (tag === 'w:del' || tag === 'w:delText') {
        // Skip deleted tracked-change text so revoked text is not treated as current content.
        continue;
      } else {
        walk(getChildren(node, tag));
      }
    }
  };
  walk(nodes);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function hasDescendantTag(nodes: readonly OrderedXmlNode[], targetTag: string): boolean {
  for (const node of nodes) {
    const tag = getTagName(node);
    if (!tag || tag === '#text') continue;
    if (tag === targetTag) return true;
    if (hasDescendantTag(getChildren(node, tag), targetTag)) return true;
  }
  return false;
}

async function readZipPartsSelectively(
  docxBytes: Uint8Array,
  limits: DocxExtractionLimits,
  signal: AbortSignal | undefined,
  deadlineMs: number
): Promise<{
  parts: Map<string, Buffer>;
  entryCount: number;
  totalDecompressedBytes: number;
}> {
  if (
    docxBytes.byteLength < 4 ||
    docxBytes[0] !== 0x50 ||
    docxBytes[1] !== 0x4b ||
    (docxBytes[2] !== 0x03 && docxBytes[2] !== 0x05 && docxBytes[2] !== 0x07)
  ) {
    throw new ExtractionError(
      'DOCX_INVALID_ZIP_HEADER',
      'Signature berkas bukan arsip ZIP/OOXML yang valid.',
      'FORMAT',
      false
    );
  }

  const buffer = Buffer.from(docxBytes.buffer, docxBytes.byteOffset, docxBytes.byteLength);

  return await new Promise((resolve, reject) => {
    let settled = false;
    let zipfileRef: yauzl.ZipFile | null = null;

    const fail = (err: ExtractionError) => {
      if (settled) return;
      settled = true;
      try {
        zipfileRef?.close();
      } catch {
        // Ignore close error.
      }
      reject(err);
    };

    const timer = setTimeout(() => {
      fail(
        new ExtractionError(
          'DOCX_PARSER_TIMEOUT',
          'Pembacaan arsip DOCX melebihi batas waktu.',
          'RESOURCE',
          true
        )
      );
    }, Math.max(1, deadlineMs - Date.now()));

    const onAbort = () => {
      fail(
        new ExtractionError(
          'DOCX_EXTRACTION_CANCELLED',
          'Ekstraksi DOCX dibatalkan sebelum selesai.',
          'RESOURCE',
          true
        )
      );
    };
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const cleanupListeners = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };

    yauzl.fromBuffer(
      buffer,
      {
        lazyEntries: true,
        decodeStrings: true,
        validateEntrySizes: true,
        strictFileNames: true,
        autoClose: true,
      },
      (openErr, zipfile) => {
        if (openErr || !zipfile) {
          cleanupListeners();
          const msg = sanitizeErrorMessage(openErr?.message ?? '');
          if (/encrypted|password/i.test(msg)) {
            fail(
              new ExtractionError(
                'DOCX_ENCRYPTED_ARCHIVE',
                'Arsip DOCX terenkripsi tidak dapat diekstrak.',
                'SECURITY',
                false
              )
            );
          } else {
            fail(
              new ExtractionError(
                'DOCX_CORRUPTED_ZIP',
                'Struktur arsip ZIP DOCX rusak atau tidak valid.',
                'FORMAT',
                false
              )
            );
          }
          return;
        }

        zipfileRef = zipfile;
        const parts = new Map<string, Buffer>();
        const seenNames = new Set<string>();
        let entryCount = 0;
        let totalActualBytes = 0;

        if (zipfile.entryCount > limits.maxArchiveEntryCount) {
          cleanupListeners();
          fail(
            new ExtractionError(
              'ZIP_ENTRY_LIMIT_EXCEEDED',
              'Jumlah entri arsip DOCX melampaui batas maksimum.',
              'RESOURCE',
              false
            )
          );
          return;
        }

        zipfile.on('error', (zipErr) => {
          cleanupListeners();
          const msg = sanitizeErrorMessage(zipErr?.message ?? '');
          if (/encrypted|password/i.test(msg)) {
            fail(
              new ExtractionError(
                'DOCX_ENCRYPTED_ARCHIVE',
                'Arsip DOCX terenkripsi tidak dapat diekstrak.',
                'SECURITY',
                false
              )
            );
          } else if (/invalid relative path|absolute path|path traversal|\.\./i.test(msg)) {
            fail(
              new ExtractionError(
                'ZIP_PATH_TRAVERSAL',
                'Nama entri arsip DOCX tidak aman atau mengandung path traversal.',
                'SECURITY',
                false
              )
            );
          } else {
            fail(
              new ExtractionError(
                'DOCX_CORRUPTED_ZIP',
                'Kesalahan saat membaca arsip ZIP DOCX.',
                'FORMAT',
                false
              )
            );
          }
        });

        zipfile.on('end', () => {
          cleanupListeners();
          if (settled) return;
          settled = true;
          resolve({ parts, entryCount, totalDecompressedBytes: totalActualBytes });
        });

        zipfile.on('entry', (entry) => {
          if (settled) return;
          try {
            checkDeadlineOrAbort(signal, deadlineMs);
          } catch (e) {
            cleanupListeners();
            fail(e as ExtractionError);
            return;
          }

          entryCount += 1;
          if (entryCount > limits.maxArchiveEntryCount) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'ZIP_ENTRY_LIMIT_EXCEEDED',
                'Jumlah entri arsip DOCX melampaui batas maksimum.',
                'RESOURCE',
                false
              )
            );
            return;
          }

          const nameCheck = isSafeArchiveEntryName(entry.fileName);
          if (!nameCheck.safe) {
            cleanupListeners();
            fail(
              new ExtractionError(
                nameCheck.reason ?? 'ZIP_PATH_TRAVERSAL',
                'Nama entri arsip DOCX tidak aman atau mengandung path traversal.',
                'SECURITY',
                false
              )
            );
            return;
          }

          // Duplicate entry check (case-insensitive for Windows/OOXML safety)
          const canonicalName = entry.fileName.toLowerCase();
          if (seenNames.has(canonicalName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'ZIP_DUPLICATE_ENTRY',
                'Arsip DOCX mengandung nama entri duplikat.',
                'SECURITY',
                false
              )
            );
            return;
          }
          seenNames.add(canonicalName);

          // Encrypted entry check
          if (entry.isEncrypted()) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'DOCX_ENCRYPTED_ARCHIVE',
                'Entri terenkripsi ditemukan di dalam arsip DOCX.',
                'SECURITY',
                false
              )
            );
            return;
          }

          // Only STORE (0) and DEFLATE (8) are allowed
          if (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'ZIP_UNSUPPORTED_COMPRESSION',
                'Metode kompresi arsip DOCX tidak didukung.',
                'FORMAT',
                false
              )
            );
            return;
          }

          // Active / macro / OLE / executable / nested archive checks
          if (MACRO_OR_ACTIVE_REGEX.test(entry.fileName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'DOCX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN',
                'Konten macro, VBA, atau ActiveX terdeteksi dan ditolak.',
                'SECURITY',
                false
              )
            );
            return;
          }
          if (FORBIDDEN_EXT_REGEX.test(entry.fileName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'DOCX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN',
                'Berkas tertanam yang tidak diizinkan (executable/arsip) terdeteksi.',
                'SECURITY',
                false
              )
            );
            return;
          }
          if (OLE_EMBEDDING_REGEX.test(entry.fileName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'DOCX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN',
                'Objek tertanam OLE terdeteksi dan ditolak.',
                'SECURITY',
                false
              )
            );
            return;
          }

          // Directory entries skipped cleanly
          if (entry.fileName.endsWith('/')) {
            zipfile.readEntry();
            return;
          }

          // Only stream parts needed for extraction (selective streaming)
          if (!isRelevantOoxmlPart(entry.fileName)) {
            zipfile.readEntry();
            return;
          }

          zipfile.openReadStream(entry, (streamErr, readStream) => {
            if (streamErr || !readStream) {
              cleanupListeners();
              fail(
                new ExtractionError(
                  'DOCX_CORRUPTED_ZIP',
                  'Gagal membuka stream entri pada arsip DOCX.',
                  'FORMAT',
                  false
                )
              );
              return;
            }

            const chunks: Buffer[] = [];
            let entryActualBytes = 0;

            readStream.on('data', (chunk: Buffer) => {
              if (settled) {
                readStream.destroy();
                return;
              }
              entryActualBytes += chunk.byteLength;
              totalActualBytes += chunk.byteLength;

              if (entryActualBytes > limits.maxIndividualEntryBytes) {
                readStream.destroy();
                cleanupListeners();
                fail(
                  new ExtractionError(
                    'ZIP_ENTRY_SIZE_LIMIT_EXCEEDED',
                    'Ukuran dekompresi entri DOCX melampaui batas maksimum.',
                    'RESOURCE',
                    false
                  )
                );
                return;
              }
              if (totalActualBytes > limits.maxDecompressedTotalBytes) {
                readStream.destroy();
                cleanupListeners();
                fail(
                  new ExtractionError(
                    'ZIP_DECOMPRESSED_LIMIT_EXCEEDED',
                    'Total ukuran dekompresi arsip DOCX melampaui batas maksimum.',
                    'RESOURCE',
                    false
                  )
                );
                return;
              }
              // Actual streamed ratio check (never trusts ZIP header alone!)
              const compressedBasis = Math.max(1, entry.compressedSize);
              if (
                entryActualBytes > 1024 &&
                entryActualBytes / compressedBasis > limits.maxCompressionRatio
              ) {
                readStream.destroy();
                cleanupListeners();
                fail(
                  new ExtractionError(
                    'ZIP_COMPRESSION_RATIO_EXCEEDED',
                    'Rasio kompresi entri DOCX melampaui batas aman (indikasi ZIP bomb).',
                    'SECURITY',
                    false
                  )
                );
                return;
              }

              chunks.push(chunk);
            });

            readStream.on('error', () => {
              cleanupListeners();
              fail(
                new ExtractionError(
                  'DOCX_CORRUPTED_ZIP',
                  'Stream dekompresi entri DOCX gagal.',
                  'FORMAT',
                  false
                )
              );
            });

            readStream.on('end', () => {
              if (settled) return;
              parts.set(entry.fileName, Buffer.concat(chunks));
              zipfile.readEntry();
            });
          });
        });

        zipfile.readEntry();
      }
    );
  });
}

interface ParsedStyleInfo {
  readonly headingLevel: (1 | 2 | 3 | 4 | 5 | 6) | null;
  readonly isTitle: boolean;
}

function parseStylesMap(nodes: readonly OrderedXmlNode[]): Map<string, ParsedStyleInfo> {
  const map = new Map<string, ParsedStyleInfo>();
  const stylesRoot = findFirstChild(nodes, 'w:styles');
  if (!stylesRoot) return map;
  for (const child of getChildren(stylesRoot, 'w:styles')) {
    if (!('w:style' in child)) continue;
    const styleId = getAttr(child, 'w:styleId');
    if (!styleId) continue;
    const inner = getChildren(child, 'w:style');
    const nameNode = findFirstChild(inner, 'w:name');
    const styleName = nameNode ? getAttr(nameNode, 'w:val') ?? '' : '';
    const pPr = findFirstChild(inner, 'w:pPr');
    const outlineNode = pPr ? findFirstChild(getChildren(pPr, 'w:pPr'), 'w:outlineLvl') : null;
    const outlineVal = outlineNode ? getAttr(outlineNode, 'w:val') : null;

    let headingLevel: (1 | 2 | 3 | 4 | 5 | 6) | null = null;
    let isTitle = false;
    if (/^title$/i.test(styleId) || /^title$/i.test(styleName)) {
      isTitle = true;
    } else {
      const m = `${styleId} ${styleName}`.match(/\bheading\s*([1-6])\b/i);
      if (m) {
        headingLevel = Number(m[1]) as 1 | 2 | 3 | 4 | 5 | 6;
      } else if (outlineVal !== null && /^[0-5]$/.test(outlineVal)) {
        headingLevel = (Number(outlineVal) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      }
    }
    if (headingLevel !== null || isTitle) {
      map.set(styleId, { headingLevel, isTitle });
    }
  }
  return map;
}

function parseNumberingMap(nodes: readonly OrderedXmlNode[]): Map<string, boolean> {
  // Returns map: numId -> true (ordered) | false (unordered)
  const abstractOrdered = new Map<string, boolean>();
  const numOrdered = new Map<string, boolean>();
  const root = findFirstChild(nodes, 'w:numbering');
  if (!root) return numOrdered;
  const children = getChildren(root, 'w:numbering');

  for (const ch of children) {
    if ('w:abstractNum' in ch) {
      const absId = getAttr(ch, 'w:abstractNumId');
      if (!absId) continue;
      const lvl0 = getChildren(ch, 'w:abstractNum').find(
        (n) => 'w:lvl' in n && (getAttr(n, 'w:ilvl') ?? '0') === '0'
      );
      if (lvl0) {
        const fmtNode = findFirstChild(getChildren(lvl0, 'w:lvl'), 'w:numFmt');
        const fmt = (fmtNode ? getAttr(fmtNode, 'w:val') ?? '' : '').toLowerCase();
        abstractOrdered.set(absId, fmt !== 'bullet' && fmt !== 'none' && fmt.length > 0);
      }
    }
  }
  for (const ch of children) {
    if ('w:num' in ch) {
      const numId = getAttr(ch, 'w:numId');
      const absRef = findFirstChild(getChildren(ch, 'w:num'), 'w:abstractNumId');
      const absId = absRef ? getAttr(absRef, 'w:val') : null;
      if (numId && absId && abstractOrdered.has(absId)) {
        numOrdered.set(numId, abstractOrdered.get(absId)!);
      }
    }
  }
  return numOrdered;
}

export class DOCXExtractionAdapter implements DocumentExtractionAdapter {
  public readonly adapterId = DOCX_ADAPTER_ID;
  public readonly version = DOCX_ADAPTER_VERSION;
  public readonly defaultLimits: DocxExtractionLimits;
  public readonly capabilities: ExtractionCapabilities;

  constructor(limits: Partial<DocxExtractionLimits> = {}) {
    const merged: DocxExtractionLimits = {
      ...DEFAULT_DOCX_EXTRACTION_LIMITS,
      ...limits,
      maxCompressedFileBytes: Math.min(
        limits.maxCompressedFileBytes ?? DEFAULT_DOCX_EXTRACTION_LIMITS.maxCompressedFileBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };
    this.defaultLimits = Object.freeze(merged);
    this.capabilities = Object.freeze({
      supportedFormats: ['docx'] as const,
      supportsPageLocator: false, // DOCX has no reliable pagination; structure-only locators
      supportsHeadingHierarchy: true,
      supportsTableExtraction: true,
      supportsSpeakerNotes: false,
      supportsOcrDetection: false,
      maxFileSizeBytes: merged.maxCompressedFileBytes,
    });
  }

  public supportsFormat(format: SupportedExtractionFormat): boolean {
    return format === 'docx';
  }

  public async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const detailed = request as Partial<DocxExtractionRequest>;
    if (!(detailed.docxBytes instanceof Uint8Array)) {
      throw new ExtractionError(
        'DOCX_BYTES_REQUIRED',
        'Buffer byte DOCX sintetis diperlukan untuk ekstraksi terisolasi.',
        'FORMAT',
        false
      );
    }
    const res = await this.extractWithDiagnostics(detailed as DocxExtractionRequest);
    const { diagnostics: _ignored, ...canonical } = res;
    return canonical;
  }

  public async extractWithDiagnostics(
    request: DocxExtractionRequest
  ): Promise<DocxExtractionDetailedResult> {
    const startedAtMs = Date.now();
    const startedAtIso = new Date(startedAtMs).toISOString();

    // 1. Validate canonical request envelope
    const reqCheck = validateExtractionRequest(request);
    if (!reqCheck.valid) {
      throw new ExtractionError(
        reqCheck.reason ?? 'EXTRACTION_REQUEST_INVALID',
        `Permintaan ekstraksi DOCX ditolak (${reqCheck.reason ?? 'INVALID'}).`,
        reqCheck.reason === 'UNSUPPORTED_EXTRACTION_FORMAT' ? 'FORMAT' : 'INTEGRITY',
        false
      );
    }
    if (!this.supportsFormat(request.format)) {
      throw new ExtractionError(
        'UNSUPPORTED_EXTRACTION_FORMAT',
        'Format file tidak didukung oleh DOCXExtractionAdapter.',
        'FORMAT',
        false
      );
    }

    // 2. Default-DENY security gate (synthetic clearance strictly blocked on actual documents)
    const gate = validateExtractionSecurityContext(request.securityContext, startedAtMs);
    if (!gate.authorized) {
      throw new ExtractionError(
        'EXTRACTION_SECURITY_DENIED',
        `Ekstraksi DOCX ditolak oleh security gate (${gate.reasons[0] ?? 'DENY'}).`,
        'SECURITY',
        false
      );
    }

    // 3. Enforce compressed file limits
    const limits: DocxExtractionLimits = {
      ...this.defaultLimits,
      ...(request.limitsOverride ?? {}),
      maxCompressedFileBytes: Math.min(
        request.limitsOverride?.maxCompressedFileBytes ?? this.defaultLimits.maxCompressedFileBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };

    if (!(request.docxBytes instanceof Uint8Array) || request.docxBytes.byteLength === 0) {
      throw new ExtractionError(
        'DOCX_EMPTY_FILE',
        'Berkas DOCX kosong dan tidak dapat diproses.',
        'FORMAT',
        false
      );
    }
    if (request.docxBytes.byteLength > limits.maxCompressedFileBytes) {
      throw new ExtractionError(
        'DOCX_FILE_SIZE_LIMIT_EXCEEDED',
        'Ukuran berkas DOCX melampaui batas pemrosesan.',
        'RESOURCE',
        false
      );
    }

    // 4. Verify SHA-256 of actual DOCX bytes
    const actualSha256 = sha256HexBytes(request.docxBytes);
    if (actualSha256 !== request.sourceFileSha256) {
      throw new ExtractionError(
        'CHECKSUM_MISMATCH',
        'Checksum SHA-256 berkas DOCX tidak cocok dengan nilai yang diharapkan.',
        'INTEGRITY',
        false
      );
    }

    // 5. Concurrency cap
    if (activeDocxExtractions >= limits.maxConcurrentExtractions) {
      throw new ExtractionError(
        'DOCX_CONCURRENCY_LIMIT_EXCEEDED',
        'Batas ekstraksi DOCX konkuren telah tercapai.',
        'RESOURCE',
        true
      );
    }

    activeDocxExtractions += 1;
    const deadlineMs = startedAtMs + limits.timeoutMs;

    try {
      const { parts, entryCount, totalDecompressedBytes } = await readZipPartsSelectively(
        request.docxBytes,
        limits,
        request.signal,
        deadlineMs
      );

      // 6. Validate required OOXML parts
      for (const reqPart of REQUIRED_OOXML_PARTS) {
        if (!parts.has(reqPart)) {
          throw new ExtractionError(
            'DOCX_INVALID_OOXML_PACKAGE',
            `Paket OOXML tidak lengkap (bagian wajib ${reqPart} tidak ditemukan).`,
            'FORMAT',
            false
          );
        }
      }

      const warnings: string[] = [];
      const unsupportedContentIndicators: string[] = [];
      const missingContentIndicators: string[] = [];
      const externalRelationshipsDetected: string[] = [];

      // 7. Parse & validate [Content_Types].xml (reject macro-enabled content types)
      const contentTypesXml = parseXmlSafely(
        parts.get('[Content_Types].xml')!,
        '[Content_Types].xml',
        limits
      );
      const typesRoot = findFirstChild(contentTypesXml, 'Types');
      if (!typesRoot) {
        throw new ExtractionError(
          'DOCX_INVALID_OOXML_PACKAGE',
          'Struktur [Content_Types].xml tidak valid.',
          'FORMAT',
          false
        );
      }
      for (const ch of getChildren(typesRoot, 'Types')) {
        const ct = getAttr(ch, 'ContentType') ?? '';
        if (/macroEnabled|vbaProject|activeX/i.test(ct)) {
          throw new ExtractionError(
            'DOCX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN',
            'Tipe konten macro/aktif terdeteksi pada [Content_Types].xml dan ditolak.',
            'SECURITY',
            false
          );
        }
      }

      // 8. Validate _rels/.rels and word/_rels/document.xml.rels (NEVER follow external targets)
      parseXmlSafely(parts.get('_rels/.rels')!, '_rels/.rels', limits);
      if (parts.has('word/_rels/document.xml.rels')) {
        const docRelsXml = parseXmlSafely(
          parts.get('word/_rels/document.xml.rels')!,
          'word/_rels/document.xml.rels',
          limits
        );
        const relsRoot = findFirstChild(docRelsXml, 'Relationships');
        if (relsRoot) {
          for (const rel of getChildren(relsRoot, 'Relationships')) {
            if (!('Relationship' in rel)) continue;
            const targetMode = getAttr(rel, 'TargetMode') ?? '';
            const relId = getAttr(rel, 'Id') ?? 'unknown';
            const target = getAttr(rel, 'Target') ?? '';
            if (targetMode.toLowerCase() === 'external') {
              externalRelationshipsDetected.push(relId);
              unsupportedContentIndicators.push(`EXTERNAL_RELATIONSHIP_BLOCKED:${relId}`);
              warnings.push(`EXTERNAL_RELATIONSHIP_IGNORED:${relId}`);
            } else if (/^https?:\/\//i.test(target)) {
              externalRelationshipsDetected.push(relId);
              warnings.push(`EXTERNAL_URL_TARGET_IGNORED:${relId}`);
            }
          }
        }
      }

      // 9. Optional styles & numbering maps
      const stylesMap = parts.has('word/styles.xml')
        ? parseStylesMap(parseXmlSafely(parts.get('word/styles.xml')!, 'word/styles.xml', limits))
        : new Map<string, ParsedStyleInfo>();
      const numberingMap = parts.has('word/numbering.xml')
        ? parseNumberingMap(
            parseXmlSafely(parts.get('word/numbering.xml')!, 'word/numbering.xml', limits)
          )
        : new Map<string, boolean>();

      // 10. Optional metadata (docProps/core.xml + docProps/app.xml)
      let embeddedTitle: string | null = null;
      let embeddedAuthor: string | null = null;
      let subject: string | null = null;
      let keywords: string[] = [];
      let creationDate: string | null = null;
      let modificationDate: string | null = null;
      let language: string | null = null;
      let description: string | null = null;
      let lastModifiedBy: string | null = null;
      let revision: string | null = null;
      let applicationName: string | null = null;

      if (parts.has('docProps/core.xml')) {
        const coreXml = parseXmlSafely(
          parts.get('docProps/core.xml')!,
          'docProps/core.xml',
          limits
        );
        const coreRoot = findFirstChild(coreXml, 'cp:coreProperties');
        if (coreRoot) {
          for (const ch of getChildren(coreRoot, 'cp:coreProperties')) {
            const tag = getTagName(ch);
            if (!tag || tag === '#text') continue;
            const text = extractPlainText(getChildren(ch, tag)) || null;
            if (tag === 'dc:title') embeddedTitle = text;
            else if (tag === 'dc:creator') embeddedAuthor = text;
            else if (tag === 'dc:subject') subject = text;
            else if (tag === 'dc:description') description = text;
            else if (tag === 'dc:language') language = text;
            else if (tag === 'cp:keywords' && text) {
              keywords = text
                .split(/[,;]/)
                .map((k) => k.trim())
                .filter(Boolean);
            } else if (tag === 'cp:lastModifiedBy') lastModifiedBy = text;
            else if (tag === 'cp:revision') revision = text;
            else if (tag === 'dcterms:created') creationDate = normalizeIsoDate(text);
            else if (tag === 'dcterms:modified') modificationDate = normalizeIsoDate(text);
          }
        }
      }

      if (parts.has('docProps/app.xml')) {
        const appXml = parseXmlSafely(parts.get('docProps/app.xml')!, 'docProps/app.xml', limits);
        const propsRoot = findFirstChild(appXml, 'Properties');
        if (propsRoot) {
          const appNode = findFirstChild(getChildren(propsRoot, 'Properties'), 'Application');
          if (appNode) {
            applicationName = extractPlainText(getChildren(appNode, 'Application')) || null;
          }
        }
      }

      const extractedMetadata: ExtractedDocumentMetadata = {
        source: 'EXTRACTED_FROM_FILE',
        embeddedTitle,
        embeddedAuthor,
        subject,
        keywords,
        creationDate,
        modificationDate,
        pageCount: null, // DOCX does NOT fabricate page counts
        slideCount: null,
        language,
      };

      const technicalMetadata: DocxTechnicalMetadata = {
        description,
        lastModifiedBy,
        revision,
        applicationName,
      };

      // 11. Parse word/document.xml
      const docXml = parseXmlSafely(parts.get('word/document.xml')!, 'word/document.xml', limits);
      const docRoot = findFirstChild(docXml, 'w:document');
      const bodyNode = docRoot
        ? findFirstChild(getChildren(docRoot, 'w:document'), 'w:body')
        : null;
      if (!bodyNode) {
        throw new ExtractionError(
          'DOCX_INVALID_OOXML_PACKAGE',
          'Elemen w:body tidak ditemukan pada word/document.xml.',
          'FORMAT',
          false
        );
      }

      const contentBlocks: ExtractedContentBlock[] = [];
      const sourceReferences: SourceReference[] = [];
      const sections: StructuredSection[] = [];
      const tables: StructuredTable[] = [];

      let sequenceOrder = 0;
      let totalChars = 0;
      let totalWords = 0;
      let sectionIndex = 0;
      let paragraphIndex = 0;
      let tableIndex = 0;
      let tableCellCount = 0;
      let headingCount = 0;
      let headerCount = 0;
      let footerCount = 0;
      let listItemCount = 0;
      let hasPartialWarning = false;

      const headingHierarchy: string[] = [];
      let currentSectionBlockIds: string[] = [];
      let currentSectionTitle = 'Document Body';
      let currentSectionLevel = 0;

      const enforceCharAndBlockLimits = (addedChars: number) => {
        totalChars += addedChars;
        if (totalChars > limits.maxExtractedChars) {
          throw new ExtractionError(
            'DOCX_CHAR_LIMIT_EXCEEDED',
            'Jumlah karakter hasil ekstraksi DOCX melampaui batas maksimum.',
            'RESOURCE',
            false
          );
        }
        if (contentBlocks.length + 1 > limits.maxContentBlocks) {
          throw new ExtractionError(
            'DOCX_BLOCK_LIMIT_EXCEEDED',
            'Jumlah blok konten hasil ekstraksi DOCX melampaui batas maksimum.',
            'RESOURCE',
            false
          );
        }
      };

      const pushSection = () => {
        if (currentSectionBlockIds.length === 0) return;
        sections.push({
          sectionId: `sec-${request.documentId}-v${request.versionId}-${sectionIndex}`,
          title: currentSectionTitle,
          headingLevel: currentSectionLevel,
          blockIds: [...currentSectionBlockIds],
        });
        currentSectionBlockIds = [];
      };

      const bodyChildren = getChildren(bodyNode, 'w:body');
      for (const child of bodyChildren) {
        checkDeadlineOrAbort(request.signal, deadlineMs);

        if ('w:p' in child) {
          const pChildren = getChildren(child, 'w:p');
          const pPr = findFirstChild(pChildren, 'w:pPr');
          const pPrChildren = pPr ? getChildren(pPr, 'w:pPr') : [];

          if (hasDescendantTag(pChildren, 'w:ins') || hasDescendantTag(pChildren, 'w:del')) {
            warnings.push(`TRACKED_CHANGES_DETECTED_P${paragraphIndex}`);
            hasPartialWarning = true;
          }

          const text = extractPlainText(pChildren);
          const hasSectBreak = !!findFirstChild(pPrChildren, 'w:sectPr');

          if (text.length > 0) {
            const pStyleNode = findFirstChild(pPrChildren, 'w:pStyle');
            const styleId = pStyleNode ? getAttr(pStyleNode, 'w:val') ?? '' : '';
            const styleInfo = styleId ? stylesMap.get(styleId) : undefined;
            const numPr = findFirstChild(pPrChildren, 'w:numPr');

            enforceCharAndBlockLimits(text.length);
            totalWords += countWords(text);

            const blockId = `docx-${request.documentId}-v${request.versionId}-s${sectionIndex}-p${paragraphIndex}`;
            const refId = `ref-${blockId}`;
            const locator: DocxSourceLocator = {
              format: 'docx',
              sectionIndex,
              headingHierarchy: [...headingHierarchy],
              paragraphIndex,
              part: 'body',
            };

            sourceReferences.push({
              referenceId: refId,
              documentId: request.documentId,
              versionId: request.versionId,
              sourceFileSha256: actualSha256,
              blockId,
              locator,
            });

            if (styleInfo?.isTitle) {
              contentBlocks.push({
                blockId,
                sequenceOrder,
                sourceRefId: refId,
                blockType: 'TITLE',
                content: text,
              });
            } else if (styleInfo?.headingLevel) {
              const lvl = styleInfo.headingLevel;
              headingHierarchy.splice(lvl - 1);
              headingHierarchy[lvl - 1] = text;
              contentBlocks.push({
                blockId,
                sequenceOrder,
                sourceRefId: refId,
                blockType: 'HEADING',
                headingLevel: lvl,
                content: text,
              });
              headingCount += 1;
              if (currentSectionBlockIds.length === 0) {
                currentSectionTitle = text;
                currentSectionLevel = lvl;
              }
            } else if (numPr) {
              const numIdNode = findFirstChild(getChildren(numPr, 'w:numPr'), 'w:numId');
              const numId = numIdNode ? getAttr(numIdNode, 'w:val') ?? '' : '';
              const ordered = numberingMap.get(numId) ?? false;
              contentBlocks.push({
                blockId,
                sequenceOrder,
                sourceRefId: refId,
                blockType: 'LIST',
                ordered,
                content: text,
              });
              listItemCount += 1;
            } else {
              contentBlocks.push({
                blockId,
                sequenceOrder,
                sourceRefId: refId,
                blockType: 'PARAGRAPH',
                content: text,
              });
            }

            currentSectionBlockIds.push(blockId);
            sequenceOrder += 1;
            paragraphIndex += 1;
          }

          if (hasSectBreak) {
            pushSection();
            sectionIndex += 1;
            currentSectionTitle = `Section ${sectionIndex + 1}`;
            currentSectionLevel = 0;
          }
        } else if ('w:tbl' in child) {
          const tblChildren = getChildren(child, 'w:tbl');
          const rows = tblChildren.filter((n) => 'w:tr' in n);
          const tableId = `tbl-${request.documentId}-v${request.versionId}-${tableIndex}`;
          const tableBlockId = `docx-${request.documentId}-v${request.versionId}-s${sectionIndex}-t${tableIndex}`;
          const tableRefId = `ref-${tableBlockId}`;

          let maxCols = 0;
          const cellBlockIds: string[] = [];

          // Pre-compute max logical column count
          for (const row of rows) {
            const cells = getChildren(row, 'w:tr').filter((n) => 'w:tc' in n);
            let colsInRow = 0;
            for (const cell of cells) {
              const tcPr = findFirstChild(getChildren(cell, 'w:tc'), 'w:tcPr');
              const spanNode = tcPr
                ? findFirstChild(getChildren(tcPr, 'w:tcPr'), 'w:gridSpan')
                : null;
              const spanVal = spanNode ? Number(getAttr(spanNode, 'w:val') ?? '1') : 1;
              colsInRow += Number.isInteger(spanVal) && spanVal > 0 ? spanVal : 1;
            }
            if (colsInRow > maxCols) maxCols = colsInRow;
          }

          enforceCharAndBlockLimits(0);
          sourceReferences.push({
            referenceId: tableRefId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId: tableBlockId,
            locator: {
              format: 'docx',
              sectionIndex,
              headingHierarchy: [...headingHierarchy],
              paragraphIndex,
              tableIndex,
              part: 'body',
            },
          });
          contentBlocks.push({
            blockId: tableBlockId,
            sequenceOrder,
            sourceRefId: tableRefId,
            blockType: 'TABLE',
            tableId,
            rowCount: rows.length,
            columnCount: maxCols,
            content: `[TABLE_${tableIndex}_ROWS_${rows.length}_COLS_${maxCols}]`,
          });
          currentSectionBlockIds.push(tableBlockId);
          sequenceOrder += 1;

          rows.forEach((row, rowIndex) => {
            const cells = getChildren(row, 'w:tr').filter((n) => 'w:tc' in n);
            let colCursor = 0;
            cells.forEach((cell) => {
              const tcChildren = getChildren(cell, 'w:tc');
              const tcPr = findFirstChild(tcChildren, 'w:tcPr');
              const tcPrChildren = tcPr ? getChildren(tcPr, 'w:tcPr') : [];
              const spanNode = findFirstChild(tcPrChildren, 'w:gridSpan');
              const spanVal = spanNode ? Number(getAttr(spanNode, 'w:val') ?? '1') : 1;
              const vMergeNode = findFirstChild(tcPrChildren, 'w:vMerge');

              if (spanVal > 1) {
                warnings.push(
                  `MERGED_CELL_HORIZONTAL_T${tableIndex}_R${rowIndex}_C${colCursor}_SPAN_${spanVal}`
                );
                hasPartialWarning = true;
              }
              if (vMergeNode) {
                const vmVal = getAttr(vMergeNode, 'w:val') ?? 'continue';
                warnings.push(
                  `MERGED_CELL_VERTICAL_T${tableIndex}_R${rowIndex}_C${colCursor}_${vmVal.toUpperCase()}`
                );
                hasPartialWarning = true;
              }
              if (tcChildren.some((n) => 'w:tbl' in n)) {
                warnings.push(`NESTED_TABLE_DETECTED_T${tableIndex}_R${rowIndex}_C${colCursor}`);
                unsupportedContentIndicators.push(
                  `NESTED_TABLE_T${tableIndex}_R${rowIndex}_C${colCursor}`
                );
                hasPartialWarning = true;
              }

              const cellText = extractPlainText(tcChildren);
              enforceCharAndBlockLimits(cellText.length);
              totalWords += countWords(cellText);

              const cellBlockId = `docx-${request.documentId}-v${request.versionId}-s${sectionIndex}-t${tableIndex}-r${rowIndex}-c${colCursor}`;
              const cellRefId = `ref-${cellBlockId}`;
              sourceReferences.push({
                referenceId: cellRefId,
                documentId: request.documentId,
                versionId: request.versionId,
                sourceFileSha256: actualSha256,
                blockId: cellBlockId,
                locator: {
                  format: 'docx',
                  sectionIndex,
                  headingHierarchy: [...headingHierarchy],
                  paragraphIndex,
                  tableIndex,
                  rowIndex,
                  colIndex: colCursor,
                  part: 'body',
                },
              });
              contentBlocks.push({
                blockId: cellBlockId,
                sequenceOrder,
                sourceRefId: cellRefId,
                parentBlockId: tableBlockId,
                blockType: 'TABLE_CELL',
                tableId,
                rowIndex,
                colIndex: colCursor,
                content: cellText,
              });
              cellBlockIds.push(cellBlockId);
              tableCellCount += 1;
              sequenceOrder += 1;
              colCursor += Number.isInteger(spanVal) && spanVal > 0 ? spanVal : 1;
            });
          });

          tables.push({
            tableId,
            rowCount: rows.length,
            columnCount: maxCols,
            cellBlockIds,
            sourceRefId: tableRefId,
          });
          tableIndex += 1;
        } else if ('w:sectPr' in child) {
          pushSection();
        }
      }
      pushSection();

      // 12. Extract Headers & Footers (sorted deterministically)
      const headerNames = [...parts.keys()]
        .filter((n) => /^word\/header\d+\.xml$/i.test(n))
        .sort();
      for (const hName of headerNames) {
        const hXml = parseXmlSafely(parts.get(hName)!, hName, limits);
        const hText = extractPlainText(hXml);
        if (hText.length > 0) {
          enforceCharAndBlockLimits(hText.length);
          totalWords += countWords(hText);
          const blockId = `docx-${request.documentId}-v${request.versionId}-header-${headerCount}`;
          const refId = `ref-${blockId}`;
          sourceReferences.push({
            referenceId: refId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId,
            locator: {
              format: 'docx',
              sectionIndex: 0,
              headingHierarchy: [],
              paragraphIndex: headerCount,
              part: 'header',
            },
          });
          contentBlocks.push({
            blockId,
            sequenceOrder,
            sourceRefId: refId,
            blockType: 'HEADER',
            content: hText,
          });
          headerCount += 1;
          sequenceOrder += 1;
        }
      }

      const footerNames = [...parts.keys()]
        .filter((n) => /^word\/footer\d+\.xml$/i.test(n))
        .sort();
      for (const fName of footerNames) {
        const fXml = parseXmlSafely(parts.get(fName)!, fName, limits);
        const fText = extractPlainText(fXml);
        if (fText.length > 0) {
          enforceCharAndBlockLimits(fText.length);
          totalWords += countWords(fText);
          const blockId = `docx-${request.documentId}-v${request.versionId}-footer-${footerCount}`;
          const refId = `ref-${blockId}`;
          sourceReferences.push({
            referenceId: refId,
            documentId: request.documentId,
            versionId: request.versionId,
            sourceFileSha256: actualSha256,
            blockId,
            locator: {
              format: 'docx',
              sectionIndex: 0,
              headingHierarchy: [],
              paragraphIndex: footerCount,
              part: 'footer',
            },
          });
          contentBlocks.push({
            blockId,
            sequenceOrder,
            sourceRefId: refId,
            blockType: 'FOOTER',
            content: fText,
          });
          footerCount += 1;
          sequenceOrder += 1;
        }
      }

      if (contentBlocks.length === 0) {
        missingContentIndicators.push('EMPTY_DOCX_CONTENT_NO_TEXT_BLOCKS');
        warnings.push('DOCUMENT_BODY_EMPTY_NEEDS_REVIEW');
      }

      const structuredContent: StructuredDocumentContent = {
        documentTitle: embeddedTitle,
        documentMetadata: extractedMetadata,
        sections,
        headings: contentBlocks.filter((b) => b.blockType === 'HEADING'),
        paragraphs: contentBlocks.filter((b) => b.blockType === 'PARAGRAPH'),
        tables,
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
          'Integritas referensi sumber atau urutan blok konten DOCX tidak valid.',
          'INTEGRITY',
          false
        );
      }

      let extractionStatus: ExtractionStatus;
      if (contentBlocks.length === 0) {
        extractionStatus = 'PARTIAL';
      } else if (hasPartialWarning || externalRelationshipsDetected.length > 0) {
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
        extractionId: `ext-docx-${request.documentId}-${request.versionId}-${actualSha256.slice(0, 12)}`,
        documentId: request.documentId,
        versionId: request.versionId,
        airportCode: request.airportCode,
        sourceFileSha256: actualSha256,
        sourceFileFormat: 'docx',
        sourceFileSize: request.docxBytes.byteLength,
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
        ocrRequired: false,
        ocrRequiredLocations: [],
      };

      const governanceDiscrepancies = request.governanceMetadata
        ? detectMetadataDiscrepancies(request.governanceMetadata, extractedMetadata)
        : [];

      const diagnostics: DocxExtractionDiagnostics = {
        paragraphCount: structuredContent.paragraphs.length,
        headingCount,
        sectionCount: sections.length,
        tableCount: tables.length,
        tableCellCount,
        headerCount,
        footerCount,
        listItemCount,
        sourceReferenceCount: sourceReferences.length,
        extractionWarningCount: warnings.length,
        externalRelationshipsDetected,
        unsupportedContentIndicators,
        technicalMetadata,
        sourceReferenceIntegrityValid: contentIntegrity.valid,
        archiveEntryCount: entryCount,
        totalDecompressedBytes,
        parserIsolationNote:
          'Streaming in-memory ZIP extraction and application-level limits enforced; OS-level worker/subprocess isolation (Increment 4A proposal) remains required before live document processing.',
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
      const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err));
      throw new ExtractionError(
        'DOCX_PARSER_ERROR',
        `Kegagalan parser DOCX tersanitasi (${msg ? 'ERROR' : 'UNKNOWN'}).`,
        'PARSER',
        false
      );
    } finally {
      activeDocxExtractions = Math.max(0, activeDocxExtractions - 1);
    }
  }
}
