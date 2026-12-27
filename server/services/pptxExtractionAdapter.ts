/**
 * ARFF CORE — CR-002E Increment 4
 * Isolated PPTX Extraction Adapter reusing yauzl@3.4.0 and fast-xml-parser@5.12.2 (exact pinned).
 *
 * Non-Production · Synthetic Fixtures Only · Default-DENY Security Gate.
 * - Actual document processing REMAINS BLOCKED.
 * - PPTX upload remains DISABLED in shared/storagePolicy.ts.
 * - NOT wired into upload workflow, active HTTP routes, production registry, or knowledgeService.ts.
 * - Streaming in-memory ZIP extraction ONLY (never writes to filesystem).
 * - Slide ordering follows ppt/presentation.xml + ppt/_rels/presentation.xml.rels ONLY (never filename sort).
 * - Speaker notes strictly separated from visible slide content via PptxSourceLocator.speakerNotesRef.
 * - Zero hardcoded confidence scores (no extractionQualityScore: 0.92).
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
  type PptxSourceLocator,
  type SourceReference,
  type StructuredDocumentContent,
  type StructuredSection,
  type StructuredTable,
  type SupportedExtractionFormat,
} from '../../shared/extractionContract.ts';
import type { ConfidentialityLevel } from '../../shared/documentTaxonomy.ts';
import { MAX_UPLOAD_FILE_BYTES, getFormatCapability } from '../../shared/storagePolicy.ts';

export const PPTX_ADAPTER_ID = 'pptx-ooxml-adapter';
export const PPTX_ADAPTER_VERSION = 'yauzl-3.4.0+fxp-5.12.2-cr002e-inc4';

export interface PptxExtractionLimits {
  readonly maxCompressedFileBytes: number;
  readonly maxDecompressedTotalBytes: number;
  readonly maxArchiveEntryCount: number;
  readonly maxIndividualEntryBytes: number;
  readonly maxCompressionRatio: number;
  readonly maxXmlBytes: number;
  readonly maxXmlDepth: number;
  readonly maxXmlNodeCount: number;
  readonly maxNumericEntityRefs: number;
  readonly maxExtractedChars: number;
  readonly maxContentBlocks: number;
  readonly timeoutMs: number;
  readonly maxConcurrentExtractions: number;
}

export const DEFAULT_PPTX_EXTRACTION_LIMITS: PptxExtractionLimits = Object.freeze({
  maxCompressedFileBytes: Math.min(20 * 1024 * 1024, MAX_UPLOAD_FILE_BYTES),
  maxDecompressedTotalBytes: 50 * 1024 * 1024,
  maxArchiveEntryCount: 500,
  maxIndividualEntryBytes: 10 * 1024 * 1024,
  maxCompressionRatio: 100,
  maxXmlBytes: 5 * 1024 * 1024,
  maxXmlDepth: 64,
  maxXmlNodeCount: 50_000,
  maxNumericEntityRefs: 500,
  maxExtractedChars: 2_000_000,
  maxContentBlocks: 10_000,
  timeoutMs: 10_000,
  maxConcurrentExtractions: 2,
});

export interface PptxTechnicalMetadata {
  readonly description: string | null;
  readonly lastModifiedBy: string | null;
  readonly revision: string | null;
  readonly applicationName: string | null;
}

export interface PptxSlideOrderEntry {
  readonly slideNumber: number;
  readonly relId: string;
  readonly partName: string;
}

export interface PptxExtractionDiagnostics {
  readonly totalSlideCount: number;
  readonly processedSlideCount: number;
  readonly slideTitleCount: number;
  readonly textBlockCount: number;
  readonly paragraphCount: number;
  readonly listItemCount: number;
  readonly tableCount: number;
  readonly tableCellCount: number;
  readonly speakerNotesCount: number;
  readonly imagePlaceholderCount: number;
  readonly sourceReferenceCount: number;
  readonly extractionWarningCount: number;
  readonly externalRelationshipsDetected: readonly string[];
  readonly unsupportedContentIndicators: readonly string[];
  readonly slideOrderMapping: readonly PptxSlideOrderEntry[];
  readonly technicalMetadata: PptxTechnicalMetadata;
  readonly confidentialityLevel: ConfidentialityLevel | null;
  readonly notesConfidentialityInherited: boolean;
  readonly notesAutoPublishForbidden: true;
  readonly notesAiTransmissionForbidden: true;
  readonly sourceReferenceIntegrityValid: boolean;
  readonly archiveEntryCount: number;
  readonly totalDecompressedBytes: number;
  readonly uploadEnabledPolicy: boolean;
  readonly processingSupportedPolicy: boolean;
  readonly parserIsolationNote: string;
}

export interface PptxExtractionRequest extends ExtractionRequest {
  readonly pptxBytes: Uint8Array;
  readonly sourceObjectGeneration?: string | null;
  readonly governanceMetadata?: GovernanceDocumentMetadata;
  readonly confidentialityLevel?: ConfidentialityLevel | null;
  readonly signal?: AbortSignal;
  readonly limitsOverride?: Partial<PptxExtractionLimits>;
}

export interface PptxExtractionDetailedResult extends ExtractionResult {
  readonly diagnostics: PptxExtractionDiagnostics;
}

interface OrderedXmlNode {
  [key: string]: unknown;
  ':@'?: Record<string, string>;
}

interface ParsedRelationship {
  readonly id: string;
  readonly type: string;
  readonly target: string;
  readonly targetMode: string;
}

const SLIDE_PART_REGEX = /^ppt\/slides\/[^/]+\.xml$/i;
const SLIDE_RELS_REGEX = /^ppt\/slides\/_rels\/[^/]+\.xml\.rels$/i;
const NOTES_PART_REGEX = /^ppt\/notesSlides\/[^/]+\.xml$/i;
const NOTES_RELS_REGEX = /^ppt\/notesSlides\/_rels\/[^/]+\.xml\.rels$/i;
const AUDIO_MEDIA_REGEX = /^ppt\/media\/.*\.(mp3|wav|m4a|wma|ogg|flac)$/i;
const VIDEO_MEDIA_REGEX = /^ppt\/media\/.*\.(mp4|avi|mov|wmv|mkv|webm)$/i;
const IMAGE_MEDIA_REGEX = /^ppt\/media\/.*\.(png|jpe?g|gif|bmp|tiff?|svg|webp|emf|wmf)$/i;
const CHART_PART_REGEX = /^ppt\/charts\/.+$/i;
const DIAGRAM_PART_REGEX = /^ppt\/diagrams\/.+$/i;

const FORBIDDEN_EXT_REGEX =
  /\.(exe|dll|com|bat|cmd|ps1|vbs|vbe|js|jse|wsf|wsh|scr|msi|msp|hta|sh|jar|zip|rar|7z|tar|gz|docx|xlsx|pptx|docm|xlsm|pptm|bin)$/i;
const MACRO_OR_ACTIVE_REGEX =
  /(^|\/)(vbaProject\.bin|vbaData\.xml|macros?|activeX|customUI)(\/|$)/i;
const OLE_EMBEDDING_REGEX = /(^|\/)embeddings(\/|$)/i;
const DTD_OR_ENTITY_REGEX = /<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b/i;
const NUMERIC_ENTITY_REGEX = /&#(?:x[0-9a-f]+|[0-9]+);/gi;
const EXTERNAL_URL_REGEX = /^(https?|ftp|file):\/\//i;

const REQUIRED_OOXML_PARTS = [
  '[Content_Types].xml',
  '_rels/.rels',
  'ppt/presentation.xml',
  'ppt/_rels/presentation.xml.rels',
] as const;

const OPTIONAL_STATIC_PARTS = new Set(['docProps/core.xml', 'docProps/app.xml']);

let activePptxExtractions = 0;

export function getActivePptxExtractionCount(): number {
  return activePptxExtractions;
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
      'PPTX_EXTRACTION_CANCELLED',
      'Ekstraksi PPTX dibatalkan sebelum selesai.',
      'RESOURCE',
      true
    );
  }
  if (Date.now() > deadlineMs) {
    throw new ExtractionError(
      'PPTX_PARSER_TIMEOUT',
      'Ekstraksi PPTX melebihi batas waktu pemrosesan.',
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
  return (
    SLIDE_PART_REGEX.test(fileName) ||
    SLIDE_RELS_REGEX.test(fileName) ||
    NOTES_PART_REGEX.test(fileName) ||
    NOTES_RELS_REGEX.test(fileName)
  );
}

/**
 * Resolves an internal OOXML relationship target relative to the owning part's directory.
 * Strictly forbids absolute paths, external URLs, NUL bytes, backslashes, or escaping package root.
 */
function resolveInternalRelationshipTarget(ownerPart: string, rawTarget: string): string | null {
  if (!rawTarget || rawTarget.includes('\0') || rawTarget.includes('\\')) return null;
  if (EXTERNAL_URL_REGEX.test(rawTarget)) return null;
  if (/^[a-zA-Z]:/.test(rawTarget)) return null;

  const trimmed = rawTarget.split('#')[0].split('?')[0];
  if (!trimmed) return null;

  let combined: string[];
  if (trimmed.startsWith('/')) {
    combined = trimmed.slice(1).split('/');
  } else {
    // ownerPart e.g. "ppt/slides/slide1.xml" -> dir "ppt/slides"
    // rels ownerDir is already the owning part directory (e.g. "ppt" for "ppt/_rels/presentation.xml.rels")
    const relsMarker = '/_rels/';
    let baseDir = '';
    const markerIdx = ownerPart.indexOf(relsMarker);
    if (markerIdx !== -1) {
      baseDir = ownerPart.slice(0, markerIdx);
    } else if (ownerPart.startsWith('_rels/')) {
      baseDir = '';
    } else {
      const lastSlash = ownerPart.lastIndexOf('/');
      baseDir = lastSlash === -1 ? '' : ownerPart.slice(0, lastSlash);
    }
    combined = (baseDir ? `${baseDir}/${trimmed}` : trimmed).split('/');
  }

  const stack: string[] = [];
  for (const seg of combined) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (stack.length === 0) return null; // Escapes package root!
      stack.pop();
    } else {
      stack.push(seg);
    }
  }
  return stack.length > 0 ? stack.join('/') : null;
}

/**
 * Lightweight pre-parse structural complexity guard executed BEFORE XMLValidator / XMLParser
 * so deeply nested XML bombs and massive node floods are stopped prior to AST allocation.
 */
function preCheckXmlComplexity(xmlText: string, limits: PptxExtractionLimits): void {
  let depth = 0;
  let maxDepthSeen = 0;
  let tagCount = 0;
  let i = 0;
  const len = xmlText.length;

  while (i < len) {
    const lt = xmlText.indexOf('<', i);
    if (lt === -1) break;
    // Skip comments, processing instructions, CDATA
    if (xmlText.startsWith('<!--', lt)) {
      const end = xmlText.indexOf('-->', lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    if (xmlText.startsWith('<?', lt)) {
      const end = xmlText.indexOf('?>', lt + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    if (xmlText.startsWith('<![CDATA[', lt)) {
      const end = xmlText.indexOf(']]>', lt + 9);
      i = end === -1 ? len : end + 3;
      continue;
    }
    const gt = xmlText.indexOf('>', lt + 1);
    if (gt === -1) break;

    const firstChar = xmlText[lt + 1];
    if (firstChar === '/') {
      depth = Math.max(0, depth - 1);
    } else if (firstChar !== '!') {
      tagCount += 1;
      if (tagCount > limits.maxXmlNodeCount) {
        throw new ExtractionError(
          'XML_NODE_LIMIT_EXCEEDED',
          'Jumlah node XML melampaui batas pemrosesan (pre-parse check).',
          'RESOURCE',
          false
        );
      }
      const isSelfClosing = xmlText[gt - 1] === '/';
      if (!isSelfClosing) {
        depth += 1;
        if (depth > maxDepthSeen) maxDepthSeen = depth;
        if (maxDepthSeen > limits.maxXmlDepth) {
          throw new ExtractionError(
            'XML_DEPTH_LIMIT_EXCEEDED',
            'Kedalaman struktur XML melampaui batas aman (pre-parse check).',
            'RESOURCE',
            false
          );
        }
      }
    }
    i = gt + 1;
  }
}

/**
 * Validates and parses XML safely using fast-xml-parser@5.12.2:
 * - Size cap, DTD/DOCTYPE/ENTITY rejection, numeric entity limit
 * - Pre-parse depth & node complexity check
 * - XMLValidator well-formedness check
 * - processEntities: false (no entity expansion)
 * - Post-parse explicit depth & node verification
 */
function parseXmlSafely(
  xmlBuffer: Buffer,
  partName: string,
  limits: PptxExtractionLimits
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
  const numericMatches = xmlText.match(NUMERIC_ENTITY_REGEX);
  if (numericMatches && numericMatches.length > limits.maxNumericEntityRefs) {
    throw new ExtractionError(
      'XML_ENTITY_EXPANSION_LIMIT_EXCEEDED',
      'Jumlah karakter referensi numerik XML melampaui batas aman.',
      'SECURITY',
      false
    );
  }

  preCheckXmlComplexity(xmlText, limits);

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

  // Post-parse explicit depth & node count verification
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

function findAllChildren(nodes: readonly OrderedXmlNode[], tag: string): OrderedXmlNode[] {
  return nodes.filter((n) => tag in n);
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
      } else if (tag === 'a:br') {
        parts.push(' ');
      } else {
        walk(getChildren(node, tag));
      }
    }
  };
  walk(nodes);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function extractDrawingParagraphText(pChildren: readonly OrderedXmlNode[]): string {
  const parts: string[] = [];
  for (const ch of pChildren) {
    if ('a:r' in ch) {
      const tNode = findFirstChild(getChildren(ch, 'a:r'), 'a:t');
      if (tNode) parts.push(extractPlainText(getChildren(tNode, 'a:t')));
    } else if ('a:fld' in ch) {
      const tNode = findFirstChild(getChildren(ch, 'a:fld'), 'a:t');
      if (tNode) parts.push(extractPlainText(getChildren(tNode, 'a:t')));
    } else if ('a:br' in ch) {
      parts.push(' ');
    }
  }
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

function parseRelationships(
  xmlBuffer: Buffer,
  relsPartName: string,
  limits: PptxExtractionLimits,
  externalDetected: string[],
  unsupportedIndicators: string[],
  warnings: string[]
): Map<string, ParsedRelationship> {
  const map = new Map<string, ParsedRelationship>();
  const xml = parseXmlSafely(xmlBuffer, relsPartName, limits);
  const root = findFirstChild(xml, 'Relationships');
  if (!root) return map;
  for (const rel of getChildren(root, 'Relationships')) {
    if (!('Relationship' in rel)) continue;
    const id = getAttr(rel, 'Id') ?? '';
    const type = getAttr(rel, 'Type') ?? '';
    const target = getAttr(rel, 'Target') ?? '';
    const targetMode = getAttr(rel, 'TargetMode') ?? '';
    if (!id) continue;

    if (targetMode.toLowerCase() === 'external') {
      externalDetected.push(`${relsPartName}:${id}`);
      unsupportedIndicators.push(`EXTERNAL_RELATIONSHIP_BLOCKED:${id}`);
      warnings.push(`EXTERNAL_RELATIONSHIP_IGNORED:${id}`);
      continue;
    }
    if (EXTERNAL_URL_REGEX.test(target)) {
      externalDetected.push(`${relsPartName}:${id}`);
      unsupportedIndicators.push(`EXTERNAL_URL_TARGET_BLOCKED:${id}`);
      warnings.push(`EXTERNAL_URL_TARGET_IGNORED:${id}`);
      continue;
    }

    map.set(id, { id, type, target, targetMode });
  }
  return map;
}

async function readZipPartsSelectively(
  pptxBytes: Uint8Array,
  limits: PptxExtractionLimits,
  signal: AbortSignal | undefined,
  deadlineMs: number
): Promise<{
  parts: Map<string, Buffer>;
  passiveMediaIndicators: string[];
  entryCount: number;
  totalDecompressedBytes: number;
}> {
  if (
    pptxBytes.byteLength < 4 ||
    pptxBytes[0] !== 0x50 ||
    pptxBytes[1] !== 0x4b ||
    (pptxBytes[2] !== 0x03 && pptxBytes[2] !== 0x05 && pptxBytes[2] !== 0x07)
  ) {
    throw new ExtractionError(
      'PPTX_INVALID_ZIP_HEADER',
      'Signature berkas bukan arsip ZIP/OOXML yang valid.',
      'FORMAT',
      false
    );
  }

  const buffer = Buffer.from(pptxBytes.buffer, pptxBytes.byteOffset, pptxBytes.byteLength);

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
          'PPTX_PARSER_TIMEOUT',
          'Pembacaan arsip PPTX melebihi batas waktu.',
          'RESOURCE',
          true
        )
      );
    }, Math.max(1, deadlineMs - Date.now()));

    const onAbort = () => {
      fail(
        new ExtractionError(
          'PPTX_EXTRACTION_CANCELLED',
          'Ekstraksi PPTX dibatalkan sebelum selesai.',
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
                'PPTX_ENCRYPTED_ARCHIVE',
                'Arsip PPTX terenkripsi tidak dapat diekstrak.',
                'SECURITY',
                false
              )
            );
          } else {
            fail(
              new ExtractionError(
                'PPTX_CORRUPTED_ZIP',
                'Struktur arsip ZIP PPTX rusak atau tidak valid.',
                'FORMAT',
                false
              )
            );
          }
          return;
        }

        zipfileRef = zipfile;
        const parts = new Map<string, Buffer>();
        const passiveMediaIndicators: string[] = [];
        const seenNames = new Set<string>();
        let entryCount = 0;
        let totalActualBytes = 0;

        if (zipfile.entryCount > limits.maxArchiveEntryCount) {
          cleanupListeners();
          fail(
            new ExtractionError(
              'ZIP_ENTRY_LIMIT_EXCEEDED',
              'Jumlah entri arsip PPTX melampaui batas maksimum.',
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
                'PPTX_ENCRYPTED_ARCHIVE',
                'Arsip PPTX terenkripsi tidak dapat diekstrak.',
                'SECURITY',
                false
              )
            );
          } else if (/invalid relative path|absolute path|path traversal|\.\./i.test(msg)) {
            fail(
              new ExtractionError(
                'ZIP_PATH_TRAVERSAL',
                'Nama entri arsip PPTX tidak aman atau mengandung path traversal.',
                'SECURITY',
                false
              )
            );
          } else {
            fail(
              new ExtractionError(
                'PPTX_CORRUPTED_ZIP',
                'Kesalahan saat membaca arsip ZIP PPTX.',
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
          resolve({
            parts,
            passiveMediaIndicators,
            entryCount,
            totalDecompressedBytes: totalActualBytes,
          });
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
                'Jumlah entri arsip PPTX melampaui batas maksimum.',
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
                'Nama entri arsip PPTX tidak aman atau mengandung path traversal.',
                'SECURITY',
                false
              )
            );
            return;
          }

          const canonicalName = entry.fileName.toLowerCase();
          if (seenNames.has(canonicalName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'ZIP_DUPLICATE_ENTRY',
                'Arsip PPTX mengandung nama entri duplikat.',
                'SECURITY',
                false
              )
            );
            return;
          }
          seenNames.add(canonicalName);

          if (entry.isEncrypted()) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'PPTX_ENCRYPTED_ARCHIVE',
                'Entri terenkripsi ditemukan di dalam arsip PPTX.',
                'SECURITY',
                false
              )
            );
            return;
          }

          if (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'ZIP_UNSUPPORTED_COMPRESSION',
                'Metode kompresi arsip PPTX tidak didukung.',
                'FORMAT',
                false
              )
            );
            return;
          }

          // Forbidden active content / macros / executables / nested archives / OLE embeddings
          if (MACRO_OR_ACTIVE_REGEX.test(entry.fileName)) {
            cleanupListeners();
            fail(
              new ExtractionError(
                'PPTX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN',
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
                'PPTX_EMBEDDED_EXECUTABLE_OR_ARCHIVE_FORBIDDEN',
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
                'PPTX_EMBEDDED_OLE_OBJECT_FORBIDDEN',
                'Objek tertanam OLE terdeteksi dan ditolak.',
                'SECURITY',
                false
              )
            );
            return;
          }

          if (entry.fileName.endsWith('/')) {
            zipfile.readEntry();
            return;
          }

          // Passive reporting for unsupported multimedia / charts / diagrams (never read or executed)
          if (AUDIO_MEDIA_REGEX.test(entry.fileName)) {
            passiveMediaIndicators.push(`UNSUPPORTED_AUDIO_MEDIA:${entry.fileName}`);
            zipfile.readEntry();
            return;
          }
          if (VIDEO_MEDIA_REGEX.test(entry.fileName)) {
            passiveMediaIndicators.push(`UNSUPPORTED_VIDEO_MEDIA:${entry.fileName}`);
            zipfile.readEntry();
            return;
          }
          if (IMAGE_MEDIA_REGEX.test(entry.fileName)) {
            passiveMediaIndicators.push(`PASSIVE_IMAGE_MEDIA_SKIPPED:${entry.fileName}`);
            zipfile.readEntry();
            return;
          }
          if (CHART_PART_REGEX.test(entry.fileName)) {
            passiveMediaIndicators.push(`UNSUPPORTED_CHART_DEFERRED:${entry.fileName}`);
            zipfile.readEntry();
            return;
          }
          if (DIAGRAM_PART_REGEX.test(entry.fileName)) {
            passiveMediaIndicators.push(`UNSUPPORTED_SMARTART_DEFERRED:${entry.fileName}`);
            zipfile.readEntry();
            return;
          }

          if (!isRelevantOoxmlPart(entry.fileName)) {
            zipfile.readEntry();
            return;
          }

          zipfile.openReadStream(entry, (streamErr, readStream) => {
            if (streamErr || !readStream) {
              cleanupListeners();
              fail(
                new ExtractionError(
                  'PPTX_CORRUPTED_ZIP',
                  'Gagal membuka stream entri pada arsip PPTX.',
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
                    'Ukuran dekompresi entri PPTX melampaui batas maksimum.',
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
                    'Total ukuran dekompresi arsip PPTX melampaui batas maksimum.',
                    'RESOURCE',
                    false
                  )
                );
                return;
              }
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
                    'Rasio kompresi entri PPTX melampaui batas aman (indikasi ZIP bomb).',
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
                  'PPTX_CORRUPTED_ZIP',
                  'Stream dekompresi entri PPTX gagal.',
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

function getPlaceholderType(spChildren: readonly OrderedXmlNode[]): string | null {
  const nvSpPr = findFirstChild(spChildren, 'p:nvSpPr');
  if (!nvSpPr) return null;
  const nvPr = findFirstChild(getChildren(nvSpPr, 'p:nvSpPr'), 'p:nvPr');
  if (!nvPr) return null;
  const ph = findFirstChild(getChildren(nvPr, 'p:nvPr'), 'p:ph');
  return ph ? getAttr(ph, 'type') ?? '' : null;
}

function getShapeRefId(containerChildren: readonly OrderedXmlNode[], nvTag: string, fallback: string): string {
  const nv = findFirstChild(containerChildren, nvTag);
  if (!nv) return fallback;
  const cNvPr = findFirstChild(getChildren(nv, nvTag), 'p:cNvPr');
  const id = cNvPr ? getAttr(cNvPr, 'id') : null;
  return id ? `sp-${id}` : fallback;
}

function getPictureAltText(picChildren: readonly OrderedXmlNode[]): string | null {
  const nvPicPr = findFirstChild(picChildren, 'p:nvPicPr');
  if (!nvPicPr) return null;
  const cNvPr = findFirstChild(getChildren(nvPicPr, 'p:nvPicPr'), 'p:cNvPr');
  if (!cNvPr) return null;
  const descr = getAttr(cNvPr, 'descr')?.trim();
  if (descr) return descr;
  const title = getAttr(cNvPr, 'title')?.trim();
  return title || null;
}

function detectParagraphListKind(pChildren: readonly OrderedXmlNode[]): { isList: boolean; ordered: boolean } {
  const pPr = findFirstChild(pChildren, 'a:pPr');
  if (!pPr) return { isList: false, ordered: false };
  const inner = getChildren(pPr, 'a:pPr');
  if (findFirstChild(inner, 'a:buNone')) return { isList: false, ordered: false };
  if (findFirstChild(inner, 'a:buAutoNum')) return { isList: true, ordered: true };
  if (findFirstChild(inner, 'a:buChar')) return { isList: true, ordered: false };
  return { isList: false, ordered: false };
}

export class PPTXExtractionAdapter implements DocumentExtractionAdapter {
  public readonly adapterId = PPTX_ADAPTER_ID;
  public readonly version = PPTX_ADAPTER_VERSION;
  public readonly defaultLimits: PptxExtractionLimits;
  public readonly capabilities: ExtractionCapabilities;

  constructor(limits: Partial<PptxExtractionLimits> = {}) {
    const merged: PptxExtractionLimits = {
      ...DEFAULT_PPTX_EXTRACTION_LIMITS,
      ...limits,
      maxCompressedFileBytes: Math.min(
        limits.maxCompressedFileBytes ?? DEFAULT_PPTX_EXTRACTION_LIMITS.maxCompressedFileBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };
    this.defaultLimits = Object.freeze(merged);
    this.capabilities = Object.freeze({
      supportedFormats: ['pptx'] as const,
      supportsPageLocator: false, // Presentations use slideNumber via PptxSourceLocator
      supportsHeadingHierarchy: false,
      supportsTableExtraction: true,
      supportsSpeakerNotes: true,
      supportsOcrDetection: false,
      maxFileSizeBytes: merged.maxCompressedFileBytes,
    });
  }

  public supportsFormat(format: SupportedExtractionFormat): boolean {
    return format === 'pptx';
  }

  public async extract(request: ExtractionRequest): Promise<ExtractionResult> {
    const detailed = request as Partial<PptxExtractionRequest>;
    if (!(detailed.pptxBytes instanceof Uint8Array)) {
      throw new ExtractionError(
        'PPTX_BYTES_REQUIRED',
        'Buffer byte PPTX sintetis diperlukan untuk ekstraksi terisolasi.',
        'FORMAT',
        false
      );
    }
    const res = await this.extractWithDiagnostics(detailed as PptxExtractionRequest);
    const { diagnostics: _ignored, ...canonical } = res;
    return canonical;
  }

  public async extractWithDiagnostics(
    request: PptxExtractionRequest
  ): Promise<PptxExtractionDetailedResult> {
    const startedAtMs = Date.now();
    const startedAtIso = new Date(startedAtMs).toISOString();

    // 1. Validate canonical request envelope
    const reqCheck = validateExtractionRequest(request);
    if (!reqCheck.valid) {
      throw new ExtractionError(
        reqCheck.reason ?? 'EXTRACTION_REQUEST_INVALID',
        `Permintaan ekstraksi PPTX ditolak (${reqCheck.reason ?? 'INVALID'}).`,
        reqCheck.reason === 'UNSUPPORTED_EXTRACTION_FORMAT' ? 'FORMAT' : 'INTEGRITY',
        false
      );
    }
    if (!this.supportsFormat(request.format)) {
      throw new ExtractionError(
        'UNSUPPORTED_EXTRACTION_FORMAT',
        'Format file tidak didukung oleh PPTXExtractionAdapter.',
        'FORMAT',
        false
      );
    }

    // 2. Default-DENY security gate (actual documents strictly forbidden)
    const gate = validateExtractionSecurityContext(request.securityContext, startedAtMs);
    if (!gate.authorized) {
      throw new ExtractionError(
        'EXTRACTION_SECURITY_DENIED',
        `Ekstraksi PPTX ditolak oleh security gate (${gate.reasons[0] ?? 'DENY'}).`,
        'SECURITY',
        false
      );
    }
    if (request.securityContext.isActualDocument) {
      throw new ExtractionError(
        'ACTUAL_DOCUMENT_BLOCKED',
        'Pemrosesan presentasi PPTX aktual tetap diblokir pada Increment 4.',
        'SECURITY',
        false
      );
    }

    // 3. Enforce compressed file limits
    const limits: PptxExtractionLimits = {
      ...this.defaultLimits,
      ...(request.limitsOverride ?? {}),
      maxCompressedFileBytes: Math.min(
        request.limitsOverride?.maxCompressedFileBytes ?? this.defaultLimits.maxCompressedFileBytes,
        MAX_UPLOAD_FILE_BYTES
      ),
    };

    if (!(request.pptxBytes instanceof Uint8Array) || request.pptxBytes.byteLength === 0) {
      throw new ExtractionError(
        'PPTX_EMPTY_FILE',
        'Berkas PPTX kosong dan tidak dapat diproses.',
        'FORMAT',
        false
      );
    }
    if (request.pptxBytes.byteLength > limits.maxCompressedFileBytes) {
      throw new ExtractionError(
        'PPTX_FILE_SIZE_LIMIT_EXCEEDED',
        'Ukuran berkas PPTX melampaui batas pemrosesan.',
        'RESOURCE',
        false
      );
    }

    // 4. Verify SHA-256 of actual PPTX bytes
    const actualSha256 = sha256HexBytes(request.pptxBytes);
    if (actualSha256 !== request.sourceFileSha256) {
      throw new ExtractionError(
        'CHECKSUM_MISMATCH',
        'Checksum SHA-256 berkas PPTX tidak cocok dengan nilai yang diharapkan.',
        'INTEGRITY',
        false
      );
    }

    // 5. Concurrency cap
    if (activePptxExtractions >= limits.maxConcurrentExtractions) {
      throw new ExtractionError(
        'PPTX_CONCURRENCY_LIMIT_EXCEEDED',
        'Batas ekstraksi PPTX konkuren telah tercapai.',
        'RESOURCE',
        true
      );
    }

    activePptxExtractions += 1;
    const deadlineMs = startedAtMs + limits.timeoutMs;

    try {
      const { parts, passiveMediaIndicators, entryCount, totalDecompressedBytes } =
        await readZipPartsSelectively(request.pptxBytes, limits, request.signal, deadlineMs);

      // 6. Validate required OOXML presentation parts
      for (const reqPart of REQUIRED_OOXML_PARTS) {
        if (!parts.has(reqPart)) {
          throw new ExtractionError(
            'PPTX_INVALID_OOXML_PACKAGE',
            `Paket OOXML presentasi tidak lengkap (bagian wajib ${reqPart} tidak ditemukan).`,
            'FORMAT',
            false
          );
        }
      }

      const warnings: string[] = [];
      const unsupportedContentIndicators: string[] = [...passiveMediaIndicators];
      const missingContentIndicators: string[] = [];
      const externalRelationshipsDetected: string[] = [];
      let hasPartialWarning = passiveMediaIndicators.some((i) => !i.startsWith('PASSIVE_IMAGE_'));

      // 7. Parse & validate [Content_Types].xml
      const contentTypesXml = parseXmlSafely(
        parts.get('[Content_Types].xml')!,
        '[Content_Types].xml',
        limits
      );
      const typesRoot = findFirstChild(contentTypesXml, 'Types');
      if (!typesRoot) {
        throw new ExtractionError(
          'PPTX_INVALID_OOXML_PACKAGE',
          'Struktur [Content_Types].xml tidak valid.',
          'FORMAT',
          false
        );
      }
      let hasPresentationContentType = false;
      for (const ch of getChildren(typesRoot, 'Types')) {
        const ct = getAttr(ch, 'ContentType') ?? '';
        if (/macroEnabled|vbaProject|activeX|oleObject/i.test(ct)) {
          throw new ExtractionError(
            'PPTX_MACRO_OR_ACTIVE_CONTENT_FORBIDDEN',
            'Tipe konten macro/aktif/OLE terdeteksi pada [Content_Types].xml dan ditolak.',
            'SECURITY',
            false
          );
        }
        if (/presentationml\.presentation\.main\+xml/i.test(ct)) {
          hasPresentationContentType = true;
        }
      }
      if (!hasPresentationContentType) {
        warnings.push('CONTENT_TYPE_PRESENTATION_MAIN_NOT_DECLARED');
        hasPartialWarning = true;
      }

      // 8. Validate root & presentation relationships (NEVER follow external targets)
      parseRelationships(
        parts.get('_rels/.rels')!,
        '_rels/.rels',
        limits,
        externalRelationshipsDetected,
        unsupportedContentIndicators,
        warnings
      );

      const presRels = parseRelationships(
        parts.get('ppt/_rels/presentation.xml.rels')!,
        'ppt/_rels/presentation.xml.rels',
        limits,
        externalRelationshipsDetected,
        unsupportedContentIndicators,
        warnings
      );

      // 9. Resolve slide order strictly from ppt/presentation.xml + ppt/_rels/presentation.xml.rels
      const presXml = parseXmlSafely(
        parts.get('ppt/presentation.xml')!,
        'ppt/presentation.xml',
        limits
      );
      const presRoot = findFirstChild(presXml, 'p:presentation');
      if (!presRoot) {
        throw new ExtractionError(
          'PPTX_INVALID_OOXML_PACKAGE',
          'Elemen p:presentation tidak ditemukan pada ppt/presentation.xml.',
          'FORMAT',
          false
        );
      }
      const sldIdLst = findFirstChild(getChildren(presRoot, 'p:presentation'), 'p:sldIdLst');
      const slideOrderMapping: PptxSlideOrderEntry[] = [];

      if (sldIdLst) {
        const sldIds = findAllChildren(getChildren(sldIdLst, 'p:sldIdLst'), 'p:sldId');
        let idx = 0;
        for (const sldIdNode of sldIds) {
          idx += 1;
          const relId = getAttr(sldIdNode, 'r:id') ?? '';
          const rel = presRels.get(relId);
          if (!rel || !/\/slide$/i.test(rel.type)) {
            throw new ExtractionError(
              'PPTX_INVALID_PRESENTATION_RELATIONSHIP',
              `Relasi slide tidak valid atau tidak ditemukan (${relId || 'MISSING'}).`,
              'FORMAT',
              false
            );
          }
          const resolvedPart = resolveInternalRelationshipTarget(
            'ppt/_rels/presentation.xml.rels',
            rel.target
          );
          if (!resolvedPart || !parts.has(resolvedPart)) {
            throw new ExtractionError(
              'PPTX_INVALID_PRESENTATION_RELATIONSHIP',
              `Target slide pada relasi ${relId} tidak tersedia atau berada di luar paket.`,
              'FORMAT',
              false
            );
          }
          slideOrderMapping.push({
            slideNumber: idx,
            relId,
            partName: resolvedPart,
          });
        }
      }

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
        pageCount: null, // Presentations track slideCount, never fabricated pageCount
        slideCount: slideOrderMapping.length,
        language,
      };

      const technicalMetadata: PptxTechnicalMetadata = {
        description,
        lastModifiedBy,
        revision,
        applicationName,
      };

      // 11. Walk slides in verified presentation order
      const contentBlocks: ExtractedContentBlock[] = [];
      const sourceReferences: SourceReference[] = [];
      const sections: StructuredSection[] = [];
      const tables: StructuredTable[] = [];

      let sequenceOrder = 0;
      let totalChars = 0;
      let totalWords = 0;
      let processedSlideCount = 0;
      let slideTitleCount = 0;
      let textBlockCount = 0;
      let paragraphCount = 0;
      let listItemCount = 0;
      let tableCount = 0;
      let tableCellCount = 0;
      let speakerNotesCount = 0;
      let imagePlaceholderCount = 0;

      const enforceCharAndBlockLimits = (addedChars: number) => {
        totalChars += addedChars;
        if (totalChars > limits.maxExtractedChars) {
          throw new ExtractionError(
            'PPTX_CHAR_LIMIT_EXCEEDED',
            'Jumlah karakter hasil ekstraksi PPTX melampaui batas maksimum.',
            'RESOURCE',
            false
          );
        }
        if (contentBlocks.length + 1 > limits.maxContentBlocks) {
          throw new ExtractionError(
            'PPTX_BLOCK_LIMIT_EXCEEDED',
            'Jumlah blok konten hasil ekstraksi PPTX melampaui batas maksimum.',
            'RESOURCE',
            false
          );
        }
      };

      const pushRefAndBlock = (
        block: ExtractedContentBlock,
        locator: PptxSourceLocator,
        slideBlockIds: string[]
      ) => {
        sourceReferences.push({
          referenceId: block.sourceRefId,
          documentId: request.documentId,
          versionId: request.versionId,
          sourceFileSha256: actualSha256,
          blockId: block.blockId,
          locator,
        });
        contentBlocks.push(block);
        slideBlockIds.push(block.blockId);
        sequenceOrder += 1;
      };

      for (const slideEntry of slideOrderMapping) {
        checkDeadlineOrAbort(request.signal, deadlineMs);

        const slideBuf = parts.get(slideEntry.partName)!;
        const slideXml = parseXmlSafely(slideBuf, slideEntry.partName, limits);
        const sldRoot = findFirstChild(slideXml, 'p:sld');
        if (!sldRoot) {
          throw new ExtractionError(
            'PPTX_INVALID_OOXML_PACKAGE',
            `Elemen p:sld tidak ditemukan pada ${slideEntry.partName}.`,
            'FORMAT',
            false
          );
        }
        const sldChildren = getChildren(sldRoot, 'p:sld');

        if (findFirstChild(sldChildren, 'p:transition')) {
          unsupportedContentIndicators.push(`TRANSITION_SKIPPED_SLIDE_${slideEntry.slideNumber}`);
        }
        if (findFirstChild(sldChildren, 'p:timing')) {
          unsupportedContentIndicators.push(`ANIMATION_SKIPPED_SLIDE_${slideEntry.slideNumber}`);
        }

        // Slide relationships (for speaker notes & external hyperlink checks)
        const slideFileName = slideEntry.partName.slice(slideEntry.partName.lastIndexOf('/') + 1);
        const slideRelsPart = `ppt/slides/_rels/${slideFileName}.rels`;
        const slideRels = parts.has(slideRelsPart)
          ? parseRelationships(
              parts.get(slideRelsPart)!,
              slideRelsPart,
              limits,
              externalRelationshipsDetected,
              unsupportedContentIndicators,
              warnings
            )
          : new Map<string, ParsedRelationship>();

        const cSld = findFirstChild(sldChildren, 'p:cSld');
        const spTree = cSld ? findFirstChild(getChildren(cSld, 'p:cSld'), 'p:spTree') : null;
        const slideBlockIds: string[] = [];
        let slideTitleText: string | null = null;
        let shapeIdx = 0;

        const walkShapeTree = (treeChildren: readonly OrderedXmlNode[], inGroup: boolean) => {
          for (const item of treeChildren) {
            checkDeadlineOrAbort(request.signal, deadlineMs);

            if ('p:sp' in item) {
              const spChildren = getChildren(item, 'p:sp');
              const shapeRef = getShapeRefId(spChildren, 'p:nvSpPr', `sp-idx-${shapeIdx++}`);
              const phType = getPlaceholderType(spChildren);
              const isTitlePh = phType === 'title' || phType === 'ctrTitle';

              if (hasDescendantTag(spChildren, 'm:oMath') || hasDescendantTag(spChildren, 'm:oMathPara')) {
                unsupportedContentIndicators.push(`UNSUPPORTED_MATH_OBJECT_SLIDE_${slideEntry.slideNumber}`);
                warnings.push(`MATH_OBJECT_SKIPPED_S${slideEntry.slideNumber}_${shapeRef}`);
                hasPartialWarning = true;
              }

              const txBody = findFirstChild(spChildren, 'p:txBody');
              if (!txBody) continue;
              const paragraphs = findAllChildren(getChildren(txBody, 'p:txBody'), 'a:p');
              let localBlockIdx = 0;

              for (const pNode of paragraphs) {
                const pChildren = getChildren(pNode, 'a:p');
                const text = extractDrawingParagraphText(pChildren);
                if (!text) continue;

                enforceCharAndBlockLimits(text.length);
                totalWords += countWords(text);
                paragraphCount += 1;

                const blockId = `pptx-${request.documentId}-v${request.versionId}-s${slideEntry.slideNumber}-${shapeRef}-b${localBlockIdx}`;
                const refId = `ref-${blockId}`;
                const locator: PptxSourceLocator = {
                  format: 'pptx',
                  slideNumber: slideEntry.slideNumber,
                  shapeRef,
                  textBlockIndex: localBlockIdx,
                  speakerNotesRef: null,
                };

                const listInfo = detectParagraphListKind(pChildren);
                if (isTitlePh && localBlockIdx === 0) {
                  slideTitleText = slideTitleText ?? text;
                  slideTitleCount += 1;
                  pushRefAndBlock(
                    {
                      blockId,
                      sequenceOrder,
                      sourceRefId: refId,
                      blockType: 'SLIDE_TITLE',
                      slideNumber: slideEntry.slideNumber,
                      content: text,
                    },
                    locator,
                    slideBlockIds
                  );
                } else if (listInfo.isList) {
                  listItemCount += 1;
                  textBlockCount += 1;
                  pushRefAndBlock(
                    {
                      blockId,
                      sequenceOrder,
                      sourceRefId: refId,
                      blockType: 'LIST',
                      ordered: listInfo.ordered,
                      content: text,
                    },
                    locator,
                    slideBlockIds
                  );
                } else {
                  textBlockCount += 1;
                  pushRefAndBlock(
                    {
                      blockId,
                      sequenceOrder,
                      sourceRefId: refId,
                      blockType: 'SLIDE_TEXT',
                      slideNumber: slideEntry.slideNumber,
                      content: text,
                    },
                    locator,
                    slideBlockIds
                  );
                }
                localBlockIdx += 1;
              }
            } else if ('p:graphicFrame' in item) {
              const gfChildren = getChildren(item, 'p:graphicFrame');
              const shapeRef = getShapeRefId(gfChildren, 'p:nvGraphicFramePr', `gf-idx-${shapeIdx++}`);
              const graphic = findFirstChild(gfChildren, 'a:graphic');
              const gData = graphic ? findFirstChild(getChildren(graphic, 'a:graphic'), 'a:graphicData') : null;
              const uri = gData ? getAttr(gData, 'uri') ?? '' : '';
              const gDataChildren = gData ? getChildren(gData, 'a:graphicData') : [];

              if (/chart/i.test(uri)) {
                unsupportedContentIndicators.push(
                  `UNSUPPORTED_CHART_DEFERRED_S${slideEntry.slideNumber}_${shapeRef}`
                );
                warnings.push(`CHART_DATA_DEFERRED_S${slideEntry.slideNumber}_${shapeRef}`);
                hasPartialWarning = true;
                continue;
              }
              if (/diagram/i.test(uri)) {
                unsupportedContentIndicators.push(
                  `UNSUPPORTED_SMARTART_DEFERRED_S${slideEntry.slideNumber}_${shapeRef}`
                );
                warnings.push(`SMARTART_DATA_DEFERRED_S${slideEntry.slideNumber}_${shapeRef}`);
                hasPartialWarning = true;
                continue;
              }

              const tblNode = findFirstChild(gDataChildren, 'a:tbl');
              if (!tblNode) continue;

              const tblChildren = getChildren(tblNode, 'a:tbl');
              const rows = findAllChildren(tblChildren, 'a:tr');
              const gridNode = findFirstChild(tblChildren, 'a:tblGrid');
              const gridCols = gridNode
                ? findAllChildren(getChildren(gridNode, 'a:tblGrid'), 'a:gridCol').length
                : 0;

              let maxCols = gridCols;
              for (const row of rows) {
                const cells = findAllChildren(getChildren(row, 'a:tr'), 'a:tc');
                if (cells.length > maxCols) maxCols = cells.length;
              }

              const tableId = `tbl-${request.documentId}-v${request.versionId}-s${slideEntry.slideNumber}-t${tableCount}`;
              const tableBlockId = `pptx-${request.documentId}-v${request.versionId}-s${slideEntry.slideNumber}-${shapeRef}-tbl${tableCount}`;
              const tableRefId = `ref-${tableBlockId}`;
              const cellBlockIds: string[] = [];

              enforceCharAndBlockLimits(0);
              pushRefAndBlock(
                {
                  blockId: tableBlockId,
                  sequenceOrder,
                  sourceRefId: tableRefId,
                  blockType: 'TABLE',
                  tableId,
                  rowCount: rows.length,
                  columnCount: maxCols,
                  content: `Table ${tableCount + 1} (${rows.length}x${maxCols})`,
                },
                {
                  format: 'pptx',
                  slideNumber: slideEntry.slideNumber,
                  shapeRef,
                  textBlockIndex: 0,
                  speakerNotesRef: null,
                },
                slideBlockIds
              );

              let tableHasMerge = false;
              let tableHasNested = false;
              let cellSeq = 0;

              for (let rIdx = 0; rIdx < rows.length; rIdx++) {
                const cells = findAllChildren(getChildren(rows[rIdx], 'a:tr'), 'a:tc');
                for (let cIdx = 0; cIdx < cells.length; cIdx++) {
                  const tcNode = cells[cIdx];
                  const tcChildren = getChildren(tcNode, 'a:tc');
                  const gridSpanAttr = Number(getAttr(tcNode, 'gridSpan') ?? '1');
                  const rowSpanAttr = Number(getAttr(tcNode, 'rowSpan') ?? '1');
                  const hMergeAttr = getAttr(tcNode, 'hMerge');
                  const vMergeAttr = getAttr(tcNode, 'vMerge');

                  if (
                    gridSpanAttr > 1 ||
                    rowSpanAttr > 1 ||
                    hMergeAttr === '1' ||
                    vMergeAttr === '1'
                  ) {
                    tableHasMerge = true;
                  }
                  if (hasDescendantTag(tcChildren, 'a:tbl')) {
                    tableHasNested = true;
                  }

                  const txBody = findFirstChild(tcChildren, 'a:txBody');
                  const cellParagraphs = txBody
                    ? findAllChildren(getChildren(txBody, 'a:txBody'), 'a:p').map((pn) =>
                        extractDrawingParagraphText(getChildren(pn, 'a:p'))
                      )
                    : [];
                  const cellText = cellParagraphs.filter(Boolean).join(' ').trim();

                  enforceCharAndBlockLimits(cellText.length);
                  totalWords += countWords(cellText);
                  cellSeq += 1;
                  tableCellCount += 1;

                  const cellBlockId = `${tableBlockId}-r${rIdx}-c${cIdx}`;
                  const cellRefId = `ref-${cellBlockId}`;
                  cellBlockIds.push(cellBlockId);
                  pushRefAndBlock(
                    {
                      blockId: cellBlockId,
                      sequenceOrder,
                      sourceRefId: cellRefId,
                      parentBlockId: tableBlockId,
                      blockType: 'TABLE_CELL',
                      tableId,
                      rowIndex: rIdx,
                      colIndex: cIdx,
                      content: cellText,
                    },
                    {
                      format: 'pptx',
                      slideNumber: slideEntry.slideNumber,
                      shapeRef,
                      textBlockIndex: cellSeq,
                      speakerNotesRef: null,
                    },
                    slideBlockIds
                  );
                }
              }

              if (tableHasMerge) {
                warnings.push(`TABLE_MERGED_CELLS_PARTIAL_S${slideEntry.slideNumber}_T${tableCount}`);
                unsupportedContentIndicators.push(
                  `MERGED_TABLE_CELLS_S${slideEntry.slideNumber}_T${tableCount}`
                );
                hasPartialWarning = true;
              }
              if (tableHasNested) {
                warnings.push(`TABLE_NESTED_STRUCTURE_UNSUPPORTED_S${slideEntry.slideNumber}_T${tableCount}`);
                unsupportedContentIndicators.push(
                  `NESTED_TABLE_S${slideEntry.slideNumber}_T${tableCount}`
                );
                hasPartialWarning = true;
              }

              tables.push({
                tableId,
                rowCount: rows.length,
                columnCount: maxCols,
                cellBlockIds,
                sourceRefId: tableRefId,
              });
              tableCount += 1;
            } else if ('p:pic' in item) {
              const picChildren = getChildren(item, 'p:pic');
              const shapeRef = getShapeRefId(picChildren, 'p:nvPicPr', `pic-idx-${shapeIdx++}`);
              const altText = getPictureAltText(picChildren);
              enforceCharAndBlockLimits(0);
              imagePlaceholderCount += 1;

              const blockId = `pptx-${request.documentId}-v${request.versionId}-s${slideEntry.slideNumber}-${shapeRef}-img`;
              const refId = `ref-${blockId}`;
              pushRefAndBlock(
                {
                  blockId,
                  sequenceOrder,
                  sourceRefId: refId,
                  blockType: 'IMAGE_PLACEHOLDER',
                  altText,
                  content: altText ?? `[IMAGE_PLACEHOLDER slide=${slideEntry.slideNumber} shape=${shapeRef}]`,
                },
                {
                  format: 'pptx',
                  slideNumber: slideEntry.slideNumber,
                  shapeRef,
                  textBlockIndex: 0,
                  speakerNotesRef: null,
                },
                slideBlockIds
              );
            } else if ('p:grpSp' in item) {
              if (!inGroup) {
                warnings.push(`GROUPED_SHAPE_STRUCTURAL_ORDER_S${slideEntry.slideNumber}`);
              }
              walkShapeTree(getChildren(item, 'p:grpSp'), true);
            }
          }
        };

        if (spTree) {
          walkShapeTree(getChildren(spTree, 'p:spTree'), false);
        }

        // Speaker notes via verified internal notesSlide relationship (strictly separated from visible slide text)
        for (const rel of slideRels.values()) {
          if (!/\/notesSlide$/i.test(rel.type)) continue;
          const notesPart = resolveInternalRelationshipTarget(slideRelsPart, rel.target);
          if (!notesPart || !parts.has(notesPart)) {
            warnings.push(`NOTES_RELATIONSHIP_TARGET_MISSING_S${slideEntry.slideNumber}`);
            hasPartialWarning = true;
            continue;
          }

          // Check notesSlide relationships for external links without following them
          const notesFileName = notesPart.slice(notesPart.lastIndexOf('/') + 1);
          const notesRelsPart = `ppt/notesSlides/_rels/${notesFileName}.rels`;
          if (parts.has(notesRelsPart)) {
            parseRelationships(
              parts.get(notesRelsPart)!,
              notesRelsPart,
              limits,
              externalRelationshipsDetected,
              unsupportedContentIndicators,
              warnings
            );
          }

          const notesXml = parseXmlSafely(parts.get(notesPart)!, notesPart, limits);
          const notesRoot = findFirstChild(notesXml, 'p:notes');
          const notesCSld = notesRoot
            ? findFirstChild(getChildren(notesRoot, 'p:notes'), 'p:cSld')
            : null;
          const notesSpTree = notesCSld
            ? findFirstChild(getChildren(notesCSld, 'p:cSld'), 'p:spTree')
            : null;

          if (notesSpTree) {
            let noteIdx = 0;
            for (const item of getChildren(notesSpTree, 'p:spTree')) {
              if (!('p:sp' in item)) continue;
              const spChildren = getChildren(item, 'p:sp');
              const phType = getPlaceholderType(spChildren);
              // Ignore slide-number / date / header / footer / thumbnail placeholders in notes master
              if (phType === 'sldNum' || phType === 'dt' || phType === 'hdr' || phType === 'ftr' || phType === 'sldImg') {
                continue;
              }
              const shapeRef = getShapeRefId(spChildren, 'p:nvSpPr', `note-sp-${noteIdx}`);
              const txBody = findFirstChild(spChildren, 'p:txBody');
              if (!txBody) continue;
              const paragraphs = findAllChildren(getChildren(txBody, 'p:txBody'), 'a:p');
              let localNoteIdx = 0;
              for (const pNode of paragraphs) {
                const text = extractDrawingParagraphText(getChildren(pNode, 'a:p'));
                if (!text) continue;
                enforceCharAndBlockLimits(text.length);
                totalWords += countWords(text);
                speakerNotesCount += 1;

                const blockId = `pptx-${request.documentId}-v${request.versionId}-s${slideEntry.slideNumber}-note-${noteIdx}-${localNoteIdx}`;
                const refId = `ref-${blockId}`;
                pushRefAndBlock(
                  {
                    blockId,
                    sequenceOrder,
                    sourceRefId: refId,
                    blockType: 'SPEAKER_NOTE',
                    slideNumber: slideEntry.slideNumber,
                    content: text,
                  },
                  {
                    format: 'pptx',
                    slideNumber: slideEntry.slideNumber,
                    shapeRef,
                    textBlockIndex: localNoteIdx,
                    speakerNotesRef: `${notesPart}#${shapeRef}`,
                  },
                  slideBlockIds
                );
                localNoteIdx += 1;
              }
              noteIdx += 1;
            }
          }
        }

        if (slideBlockIds.length === 0) {
          missingContentIndicators.push(`EMPTY_SLIDE_${slideEntry.slideNumber}`);
          warnings.push(`EMPTY_SLIDE_NO_EXTRACTABLE_TEXT_S${slideEntry.slideNumber}`);
          hasPartialWarning = true;
        }

        sections.push({
          sectionId: `slide-${request.documentId}-v${request.versionId}-${slideEntry.slideNumber}`,
          title: slideTitleText ?? `Slide ${slideEntry.slideNumber}`,
          headingLevel: 1,
          blockIds: slideBlockIds,
        });
        processedSlideCount += 1;
      }

      if (slideOrderMapping.length === 0) {
        missingContentIndicators.push('PRESENTATION_HAS_ZERO_SLIDES');
        warnings.push('NO_SLIDES_FOUND_IN_PRESENTATION_XML');
        hasPartialWarning = true;
      }

      const structuredContent: StructuredDocumentContent = {
        documentTitle: embeddedTitle,
        documentMetadata: extractedMetadata,
        sections,
        headings: contentBlocks.filter((b) => b.blockType === 'SLIDE_TITLE'),
        paragraphs: contentBlocks.filter((b) => b.blockType === 'SLIDE_TEXT'),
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
          'Integritas referensi sumber atau urutan blok konten PPTX tidak valid.',
          'INTEGRITY',
          false
        );
      }

      const extractionStatus: ExtractionStatus =
        slideOrderMapping.length === 0 || hasPartialWarning || externalRelationshipsDetected.length > 0
          ? 'PARTIAL'
          : 'EXTRACTED';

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
        extractionId: `ext-pptx-${request.documentId}-${request.versionId}-${actualSha256.slice(0, 12)}`,
        documentId: request.documentId,
        versionId: request.versionId,
        airportCode: request.airportCode,
        sourceFileSha256: actualSha256,
        sourceFileFormat: 'pptx',
        sourceFileSize: request.pptxBytes.byteLength,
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

      const pptxCap = getFormatCapability('.pptx');
      const inheritedConfidentiality =
        request.confidentialityLevel ?? request.governanceMetadata?.confidentialityLevel ?? null;

      const diagnostics: PptxExtractionDiagnostics = {
        totalSlideCount: slideOrderMapping.length,
        processedSlideCount,
        slideTitleCount,
        textBlockCount,
        paragraphCount,
        listItemCount,
        tableCount,
        tableCellCount,
        speakerNotesCount,
        imagePlaceholderCount,
        sourceReferenceCount: sourceReferences.length,
        extractionWarningCount: warnings.length,
        externalRelationshipsDetected,
        unsupportedContentIndicators,
        slideOrderMapping,
        technicalMetadata,
        confidentialityLevel: inheritedConfidentiality,
        notesConfidentialityInherited: true,
        notesAutoPublishForbidden: true,
        notesAiTransmissionForbidden: true,
        sourceReferenceIntegrityValid: contentIntegrity.valid,
        archiveEntryCount: entryCount,
        totalDecompressedBytes,
        uploadEnabledPolicy: pptxCap?.uploadEnabled ?? false,
        processingSupportedPolicy: pptxCap?.processingSupported ?? false,
        parserIsolationNote:
          'Streaming in-memory ZIP extraction and pre-parse XML guards enforced; synthetic-only subprocess isolation via Increment 4A does NOT replace production OS sandbox.',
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
        'PPTX_PARSER_ERROR',
        `Kegagalan parser PPTX tersanitasi (${msg ? 'ERROR' : 'UNKNOWN'}).`,
        'PARSER',
        false
      );
    } finally {
      activePptxExtractions = Math.max(0, activePptxExtractions - 1);
    }
  }
}
