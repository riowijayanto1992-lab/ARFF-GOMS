/**
 * ARFF CORE — Official Document Taxonomy & Confidentiality Draft (CR-002B)
 * Backward-compatible with legacy 12 RegulatoryCategory enum values.
 *
 * NOTE: Confidentiality levels (L1–L4) are DRAFT — PENDING CORPORATE POLICY VALIDATION.
 * Legacy documents without confidentialityLevel remain null ("Belum Diklasifikasikan")
 * and MUST NEVER be auto-classified as PUBLIC or widened in access.
 */

import type { RegulatoryCategory } from './knowledgeTypes.ts';

export type DocumentGroupCode = 'INT' | 'NAT' | 'COR' | 'APT' | 'OPS' | 'TEC' | 'TRN';

export interface SubCategoryOption {
  value: string;
  label: string;
  legacyCategory: RegulatoryCategory;
}

export interface DocumentGroupDefinition {
  code: DocumentGroupCode;
  label: string;
  shortLabel: string;
  description: string;
  defaultLegacyCategory: RegulatoryCategory;
  subCategories: readonly SubCategoryOption[];
}

export const DOCUMENT_GROUPS: readonly DocumentGroupDefinition[] = [
  {
    code: 'INT',
    label: 'International Regulation',
    shortLabel: 'INT — Regulasi Internasional',
    description: 'Standar, dokumen, dan pedoman penerbangan sipil internasional (ICAO).',
    defaultLegacyCategory: 'icao_documents',
    subCategories: [
      { value: 'icao_annex', label: 'ICAO Annex', legacyCategory: 'icao_annexes' },
      { value: 'icao_document', label: 'ICAO Document', legacyCategory: 'icao_documents' },
      {
        value: 'international_standard',
        label: 'International Standard',
        legacyCategory: 'regulasi_teknis_penerbangan',
      },
      {
        value: 'international_guidance_material',
        label: 'International Guidance Material',
        legacyCategory: 'technical_guidance',
      },
    ],
  },
  {
    code: 'NAT',
    label: 'National Regulation',
    shortLabel: 'NAT — Regulasi Nasional',
    description: 'Peraturan perundang-undangan dan ketentuan regulator penerbangan nasional.',
    defaultLegacyCategory: 'peraturan_perundang_undangan',
    subCategories: [
      {
        value: 'undang_undang',
        label: 'Undang-Undang',
        legacyCategory: 'peraturan_perundang_undangan',
      },
      {
        value: 'peraturan_pemerintah',
        label: 'Peraturan Pemerintah',
        legacyCategory: 'peraturan_perundang_undangan',
      },
      {
        value: 'peraturan_menteri_perhubungan',
        label: 'Peraturan Menteri Perhubungan',
        legacyCategory: 'peraturan_perundang_undangan',
      },
      {
        value: 'keputusan_menteri_perhubungan',
        label: 'Keputusan Menteri Perhubungan',
        legacyCategory: 'ketentuan_regulator',
      },
      {
        value: 'keputusan_direktur_jenderal',
        label: 'Keputusan Direktur Jenderal',
        legacyCategory: 'ketentuan_regulator',
      },
      {
        value: 'peraturan_direktur_jenderal',
        label: 'Peraturan Direktur Jenderal',
        legacyCategory: 'ketentuan_regulator',
      },
      {
        value: 'surat_edaran',
        label: 'Surat Edaran',
        legacyCategory: 'ketentuan_regulator',
      },
      { value: 'casr', label: 'CASR', legacyCategory: 'civil_aviation_regulations' },
      {
        value: 'manual_of_standard',
        label: 'Manual of Standard',
        legacyCategory: 'regulasi_teknis_penerbangan',
      },
    ],
  },
  {
    code: 'COR',
    label: 'Corporate Regulation',
    shortLabel: 'COR — Regulasi Perusahaan',
    description: 'Kebijakan, keputusan, dan pedoman internal PT Angkasa Pura Indonesia.',
    defaultLegacyCategory: 'peraturan_internal_perusahaan',
    subCategories: [
      {
        value: 'keputusan_direksi',
        label: 'Keputusan Direksi',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
      {
        value: 'peraturan_direksi',
        label: 'Peraturan Direksi',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
      {
        value: 'surat_edaran_direksi',
        label: 'Surat Edaran Direksi',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
      {
        value: 'kebijakan_internal',
        label: 'Kebijakan Internal',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
      {
        value: 'instruksi_manajemen',
        label: 'Instruksi Manajemen',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
      {
        value: 'pedoman_perusahaan',
        label: 'Pedoman Perusahaan',
        legacyCategory: 'peraturan_internal_perusahaan',
      },
    ],
  },
  {
    code: 'APT',
    label: 'Airport Document',
    shortLabel: 'APT — Dokumen Bandar Udara',
    description: 'Dokumen keselamatan, darurat, dan prosedur lokal Bandara Soekarno-Hatta (CGK).',
    defaultLegacyCategory: 'supporting_references',
    subCategories: [
      {
        value: 'airport_manual',
        label: 'Airport Manual',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'airport_emergency_plan',
        label: 'Airport Emergency Plan',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'airport_safety_document',
        label: 'Airport Safety Document',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'local_procedure',
        label: 'Local Procedure',
        legacyCategory: 'sop_internal',
      },
      {
        value: 'airport_operational_procedure',
        label: 'Airport Operational Procedure',
        legacyCategory: 'sop_internal',
      },
    ],
  },
  {
    code: 'OPS',
    label: 'ARFF Operational Document',
    shortLabel: 'OPS — Dokumen Operasional ARFF',
    description: 'SOP, instruksi kerja, panduan taktis, checklist, dan formulir PKP-PK.',
    defaultLegacyCategory: 'sop_internal',
    subCategories: [
      {
        value: 'standard_operating_procedure',
        label: 'Standard Operating Procedure',
        legacyCategory: 'sop_internal',
      },
      {
        value: 'instruksi_kerja',
        label: 'Instruksi Kerja',
        legacyCategory: 'work_instruction',
      },
      {
        value: 'operational_manual',
        label: 'Operational Manual',
        legacyCategory: 'technical_manual',
      },
      {
        value: 'tactical_procedure',
        label: 'Tactical Procedure',
        legacyCategory: 'sop_internal',
      },
      {
        value: 'checklist',
        label: 'Checklist',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'formulir',
        label: 'Formulir',
        legacyCategory: 'supporting_references',
      },
    ],
  },
  {
    code: 'TEC',
    label: 'Technical Knowledge',
    shortLabel: 'TEC — Pengetahuan Teknis',
    description: 'Manual armada, peralatan, pemeliharaan, buletin teknis, dan panduan pabrikan.',
    defaultLegacyCategory: 'technical_manual',
    subCategories: [
      {
        value: 'vehicle_manual',
        label: 'Vehicle Manual',
        legacyCategory: 'technical_manual',
      },
      {
        value: 'equipment_manual',
        label: 'Equipment Manual',
        legacyCategory: 'technical_manual',
      },
      {
        value: 'maintenance_manual',
        label: 'Maintenance Manual',
        legacyCategory: 'technical_manual',
      },
      {
        value: 'technical_bulletin',
        label: 'Technical Bulletin',
        legacyCategory: 'technical_guidance',
      },
      {
        value: 'manufacturer_guidance',
        label: 'Manufacturer Guidance',
        legacyCategory: 'technical_guidance',
      },
    ],
  },
  {
    code: 'TRN',
    label: 'Training & Development',
    shortLabel: 'TRN — Pelatihan & Pengembangan',
    description: 'Modul pelatihan, materi pembelajaran, lesson learned, laporan latihan, dan studi kasus.',
    defaultLegacyCategory: 'supporting_references',
    subCategories: [
      {
        value: 'modul_pelatihan',
        label: 'Modul Pelatihan',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'materi_pembelajaran',
        label: 'Materi Pembelajaran',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'lesson_learned',
        label: 'Lesson Learned',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'exercise_report',
        label: 'Exercise Report',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'case_study',
        label: 'Case Study',
        legacyCategory: 'supporting_references',
      },
      {
        value: 'training_evaluation',
        label: 'Training Evaluation',
        legacyCategory: 'supporting_references',
      },
    ],
  },
];

export const DOCUMENT_GROUP_CODES: readonly DocumentGroupCode[] = DOCUMENT_GROUPS.map((g) => g.code);

export const LEGACY_CATEGORY_TO_GROUP: Record<
  RegulatoryCategory,
  { group: DocumentGroupCode; defaultSubCategory: string }
> = {
  icao_annexes: { group: 'INT', defaultSubCategory: 'icao_annex' },
  icao_documents: { group: 'INT', defaultSubCategory: 'icao_document' },
  peraturan_perundang_undangan: { group: 'NAT', defaultSubCategory: 'undang_undang' },
  regulasi_teknis_penerbangan: { group: 'NAT', defaultSubCategory: 'manual_of_standard' },
  ketentuan_regulator: { group: 'NAT', defaultSubCategory: 'keputusan_direktur_jenderal' },
  civil_aviation_regulations: { group: 'NAT', defaultSubCategory: 'casr' },
  peraturan_internal_perusahaan: { group: 'COR', defaultSubCategory: 'peraturan_direksi' },
  sop_internal: { group: 'OPS', defaultSubCategory: 'standard_operating_procedure' },
  work_instruction: { group: 'OPS', defaultSubCategory: 'instruksi_kerja' },
  technical_manual: { group: 'TEC', defaultSubCategory: 'equipment_manual' },
  technical_guidance: { group: 'TEC', defaultSubCategory: 'technical_bulletin' },
  supporting_references: { group: 'APT', defaultSubCategory: 'airport_manual' },
};

export function getDocumentGroup(code: string | null | undefined): DocumentGroupDefinition | undefined {
  if (!code) return undefined;
  return DOCUMENT_GROUPS.find((g) => g.code === code);
}

export function getEffectiveDocumentGroup(
  documentGroup: DocumentGroupCode | null | undefined,
  legacyCategory: RegulatoryCategory
): DocumentGroupCode {
  if (documentGroup && getDocumentGroup(documentGroup)) return documentGroup;
  return LEGACY_CATEGORY_TO_GROUP[legacyCategory]?.group ?? 'NAT';
}

export function getSubCategoryLabel(
  groupCode: string | null | undefined,
  subCategory: string | null | undefined
): string {
  if (!subCategory) return '—';
  const group = getDocumentGroup(groupCode);
  const foundInGroup = group?.subCategories.find((s) => s.value === subCategory);
  if (foundInGroup) return foundInGroup.label;
  for (const g of DOCUMENT_GROUPS) {
    const match = g.subCategories.find((s) => s.value === subCategory);
    if (match) return match.label;
  }
  return subCategory;
}

export function isValidSubCategoryForGroup(groupCode: DocumentGroupCode, subCategory: string): boolean {
  const group = getDocumentGroup(groupCode);
  if (!group) return false;
  return group.subCategories.some((s) => s.value === subCategory);
}

// ---- CONFIDENTIALITY DRAFT (L1 - L4) ----

export type ConfidentialityLevel =
  | 'L1_PUBLIC'
  | 'L2_INTERNAL'
  | 'L3_RESTRICTED'
  | 'L4_CONFIDENTIAL';

export interface ConfidentialityLevelOption {
  value: ConfidentialityLevel;
  label: string;
  shortLabel: string;
  description: string;
  restrictsAccess: boolean;
}

export const CONFIDENTIALITY_DRAFT_NOTICE =
  'DRAFT — PENDING CORPORATE POLICY VALIDATION. Belum merupakan kebijakan resmi perusahaan; dokumen lama tanpa klasifikasi tidak otomatis dianggap PUBLIC.';

export const CONFIDENTIALITY_LEVEL_OPTIONS: readonly ConfidentialityLevelOption[] = [
  {
    value: 'L1_PUBLIC',
    label: 'L1 — PUBLIC',
    shortLabel: 'L1 · PUBLIC',
    description: 'Dokumen regulasi atau informasi publik tanpa pembatasan akses internal.',
    restrictsAccess: false,
  },
  {
    value: 'L2_INTERNAL',
    label: 'L2 — INTERNAL',
    shortLabel: 'L2 · INTERNAL',
    description: 'Dokumen kerja internal bagi personel ARFF CGK terotorisasi.',
    restrictsAccess: false,
  },
  {
    value: 'L3_RESTRICTED',
    label: 'L3 — RESTRICTED',
    shortLabel: 'L3 · RESTRICTED',
    description: 'Dokumen operasional/keamanan terbatas. Akses mengikuti pembatasan dokumen terbatas.',
    restrictsAccess: true,
  },
  {
    value: 'L4_CONFIDENTIAL',
    label: 'L4 — CONFIDENTIAL',
    shortLabel: 'L4 · CONFIDENTIAL',
    description: 'Dokumen rahasia tingkat tinggi. Tidak dipublikasikan ke Knowledge Base umum / sumber AI.',
    restrictsAccess: true,
  },
];

export function isConfidentialRestricted(level: ConfidentialityLevel | null | undefined): boolean {
  return level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
}

export function getConfidentialityLabel(level: ConfidentialityLevel | null | undefined): string {
  if (!level) return 'Belum Diklasifikasikan';
  return CONFIDENTIALITY_LEVEL_OPTIONS.find((o) => o.value === level)?.shortLabel ?? level;
}
