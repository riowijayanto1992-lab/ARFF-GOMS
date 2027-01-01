/**
 * ARFF CORE — CR-002F Phase 3 Focused UX Remediation Helpers (UX-02, UX-04, UX-05).
 *
 * Pure, dependency-free helpers preserving zero fabricated DOCX page numbers,
 * explicit HISTORIS disclosures, and fail-closed confidentiality display.
 */
import {
  getConfidentialityLabel,
  isConfidentialRestricted,
  type ConfidentialityLevel,
} from '../../shared/documentTaxonomy.ts';

export interface CitationLocationInput {
  readonly format?: string | null;
  readonly originalFileName?: string | null;
  readonly sourceReference?: string | null;
  readonly page?: number | null;
  readonly slideNumber?: number | null;
  readonly chapter?: string | null;
  readonly article?: string | null;
  readonly sectionPath?: string | null;
  readonly paragraphIndex?: number | null;
  readonly tableIndex?: number | null;
  readonly isSpeakerNote?: boolean;
}

const HISTORICAL_STATUS_SET = new Set([
  'SUPERSEDED',
  'REVOKED',
  'EXPIRED',
  'ARCHIVED',
  'HISTORICAL',
]);

function detectFormat(input: CitationLocationInput): 'pdf' | 'docx' | 'pptx' | 'unknown' {
  const fmt = (input.format ?? '').trim().toLowerCase().replace(/^\./, '');
  if (fmt === 'pdf' || fmt === 'docx' || fmt === 'pptx') return fmt;

  const hint = `${input.originalFileName ?? ''} ${input.sourceReference ?? ''}`.toLowerCase();
  if (/\.docx\b|word\/document\.xml|\bdocx\b/.test(hint)) return 'docx';
  if (/\.pptx\b|ppt\/slides\/|ppt\/notesslides\/|\bpptx\b/.test(hint)) return 'pptx';
  if (/\.pdf\b|\bpdf\b/.test(hint)) return 'pdf';
  return 'unknown';
}

/**
 * Format-aware source locator label.
 * - PDF / legacy numeric page: "Hal. N"
 * - DOCX: structural locator ONLY (never fabricates "Hal. N")
 * - PPTX: "Slide N" (never "Hal. N"; notes explicitly labeled)
 */
export function formatCitationLocation(input: CitationLocationInput): {
  readonly label: string;
  readonly detectedFormat: 'pdf' | 'docx' | 'pptx' | 'unknown';
  readonly hasPhysicalPage: boolean;
} {
  const detectedFormat = detectFormat(input);

  if (detectedFormat === 'docx') {
    const parts: string[] = [];
    if (input.sectionPath && input.sectionPath.trim()) {
      parts.push(`Bagian ${input.sectionPath.trim()}`);
    } else if (input.chapter && input.chapter.trim()) {
      parts.push(input.chapter.trim());
    }
    if (typeof input.tableIndex === 'number' && Number.isInteger(input.tableIndex) && input.tableIndex >= 0) {
      parts.push(`Tabel ${input.tableIndex + 1}`);
    } else if (
      typeof input.paragraphIndex === 'number' &&
      Number.isInteger(input.paragraphIndex) &&
      input.paragraphIndex >= 0
    ) {
      parts.push(`Paragraf ${input.paragraphIndex + 1}`);
    } else if (input.article && input.article.trim()) {
      parts.push(input.article.trim());
    }
    return {
      label: parts.length > 0 ? `${parts.join(' · ')} (DOCX)` : 'Locator struktural (DOCX)',
      detectedFormat: 'docx',
      hasPhysicalPage: false,
    };
  }

  if (detectedFormat === 'pptx') {
    const slideNum =
      typeof input.slideNumber === 'number' && Number.isInteger(input.slideNumber) && input.slideNumber > 0
        ? input.slideNumber
        : null;
    const noteSuffix = input.isSpeakerNote ? ' (Catatan Pembicara)' : '';
    return {
      label: slideNum !== null ? `Slide ${slideNum}${noteSuffix}` : `Locator slide (PPTX)${noteSuffix}`,
      detectedFormat: 'pptx',
      hasPhysicalPage: false,
    };
  }

  const validPage =
    typeof input.page === 'number' && Number.isInteger(input.page) && input.page > 0
      ? input.page
      : null;
  if (validPage !== null) {
    return {
      label: `Hal. ${validPage}`,
      detectedFormat,
      hasPhysicalPage: true,
    };
  }

  return {
    label: 'Lokasi halaman belum tersedia',
    detectedFormat,
    hasPhysicalPage: false,
  };
}

/**
 * Explicit historical check for search hits, citations, and lifecycle badges.
 */
export function isHistoricalSourceStatus(
  status: string | null | undefined,
  explicitHistoricalFlag?: boolean
): boolean {
  if (explicitHistoricalFlag === true) return true;
  if (!status) return false;
  return HISTORICAL_STATUS_SET.has(status.trim().toUpperCase());
}

/**
 * Fail-closed confidentiality label resolver for optional legacy/document records.
 * Never widens null/undefined to L1_PUBLIC.
 */
export function resolveConfidentialityDisplay(record: {
  readonly confidentialityLevel?: ConfidentialityLevel | null;
  readonly isRestricted?: boolean;
}): {
  readonly label: string;
  readonly tone: 'danger' | 'warning' | 'neutral';
  readonly isRestrictedEffective: boolean;
} {
  const level = record.confidentialityLevel ?? null;
  const isRestrictedEffective = Boolean(record.isRestricted) || isConfidentialRestricted(level);
  const label = getConfidentialityLabel(level);

  if (isRestrictedEffective) {
    return {
      label: level ? label : `${label} (Terbatas)`,
      tone: 'danger',
      isRestrictedEffective: true,
    };
  }
  if (!level) {
    return {
      label,
      tone: 'warning',
      isRestrictedEffective: false,
    };
  }
  return {
    label,
    tone: 'neutral',
    isRestrictedEffective: false,
  };
}

/**
 * Resolves the breadcrumb airport code dynamically from the authenticated user.
 */
export function resolveActiveAirportBreadcrumb(activeAirportCode: string | null | undefined): string {
  const cleaned = (activeAirportCode ?? '').trim().toUpperCase();
  return cleaned || 'CGK';
}
