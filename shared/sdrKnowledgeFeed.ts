/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Knowledge Feed & Mobile Experience Shared Contracts.
 *
 * Objective: From Scrolling to Learning (non-LMS, zero likes/followers/addictive scrolling).
 * Reuses SDR-01 & SDR-02 contracts read-only (`shared/sdrRegulatoryArchitecture.ts`,
 * `shared/sdrRegulatoryUpdateCenter.ts`, `shared/documentTaxonomy.ts`, `shared/rbac.ts`).
 *
 * Browser-safe (zero Node imports).
 * LOCAL SYNTHETIC ONLY · ZERO NEW DEPENDENCIES · USD 0.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import type {
  SdrNormativeNature,
  SdrRegulatoryTier,
  SdrVerificationStatus,
} from './sdrRegulatoryArchitecture.ts';

export const SDR_FEED_SCHEMA_VERSION = 'cr-sdr-knowledge-feed-v1.0';

export const SDR_FEED_SYNTHETIC_BANNER =
  'SYNTHETIC — NON-PRODUCTION PLACEHOLDER (KONTEN BELAJAR SINTETIS · BUKAN REGULASI RESMI ATAU DATA INTERNAL CGK)';

export const SDR_FEED_GOVERNANCE_NOTICE =
  'From Scrolling to Learning: feed terbatas tanpa likes, followers, infinite scroll, maupun sertifikasi formal. Tanya AI & Buat PPTX berstatus COMING SOON. Dokumen internal CGK tetap BLOCKED (OD-SDR-07).';

export const SDR_FEED_MAX_ITEMS_PER_PAGE = 20;

// Exact 5 canonical ARFF CORE dashboard domains (preserved read-only)
export interface SdrDashboardDomainSummary {
  readonly id: string;
  readonly route: string;
  readonly label: string;
  readonly statusLabel: string;
  readonly summary: string;
}

export const SDR_FIVE_DASHBOARD_DOMAINS: readonly SdrDashboardDomainSummary[] = [
  {
    id: 'regulatory-knowledge',
    route: '/modules/regulatory-knowledge',
    label: 'Regulasi & Pustaka Pengetahuan',
    statusLabel: 'Aktif (Read-Only Reuse)',
    summary: 'Katalog 5-tier SDR-01, pembaruan SDR-02, dan kartu belajar harian SDR-03.',
  },
  {
    id: 'exercise-management',
    route: '/modules/exercise-management',
    label: 'Manajemen Latihan Darurat',
    statusLabel: 'Tersedia (CR-AEP-001)',
    summary: 'Skenario latihan, MSEL, evaluasi, AAR, dan tindak lanjut CAPA.',
  },
  {
    id: 'safety-risk-management',
    route: '/modules/safety-risk-management',
    label: 'Keselamatan & Manajemen Risiko',
    statusLabel: 'Terjadwal',
    summary: 'Identifikasi bahaya, penilaian risiko, dan lesson learned keselamatan.',
  },
  {
    id: 'budget-planning',
    route: '/modules/budget-planning',
    label: 'Anggaran & Perencanaan Operasional',
    statusLabel: 'Dalam Pengembangan',
    summary: 'Perencanaan sumber daya, CAPEX/OPEX, dan pemantauan RKA (Inc. 08).',
  },
  {
    id: 'readiness-compliance',
    route: '/modules/readiness-compliance',
    label: 'Audit Kesiapsiagaan & Kepatuhan',
    statusLabel: 'Terjadwal',
    summary: 'Kategori ARFF, kesiapan operasional, dan pemantauan gap regulasi.',
  },
] as const;

export const SDR_FEED_REUSED_MODULES: readonly string[] = [
  'shared/sdrRegulatoryArchitecture.ts (5-Tier, Normative Nature, Verification Status)',
  'shared/sdrRegulatoryUpdateCenter.ts (Verified Handover Eligibility & SDR-02 Digest)',
  'server/services/sdr/sdrRegulatoryService.ts (Read-Only Reuse Katalog SDR-01)',
  'server/services/sdr/sdrUpdateCenterService.ts (Read-Only Reuse Handover SDR-02)',
  'shared/documentTaxonomy.ts (ConfidentialityLevel L1–L4)',
  'CR-OPS-001 Inc. 01–08 & CR-STAB-001 V1.0 (Preserved Read-Only)',
] as const;

// ============================================================================
// EXACT 10 KNOWLEDGE FEED CATEGORIES
// ============================================================================

export type SdrFeedCategory =
  | 'regulation_update'
  | 'regulation_explained'
  | 'daily_knowledge'
  | 'did_you_know'
  | 'technical_insight'
  | 'aviation_safety'
  | 'lessons_learned'
  | 'emergency_scenario'
  | 'recommended_reading'
  | 'weekly_knowledge_digest';

export const SDR_FEED_CATEGORIES: readonly {
  readonly key: SdrFeedCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}[] = [
  { key: 'regulation_update', label: 'Regulation Update', shortLabel: 'Reg Update', description: 'Ringkasan pembaruan regulasi terverifikasi dari SDR-02.' },
  { key: 'regulation_explained', label: 'Regulation Explained', shortLabel: 'Reg Explained', description: 'Penjelasan ringkas dan kontekstual ketentuan penerbangan.' },
  { key: 'daily_knowledge', label: 'Daily Knowledge', shortLabel: 'Daily', description: 'Materi bacaan singkat 1–3 menit untuk personel saat standby.' },
  { key: 'did_you_know', label: 'Did You Know?', shortLabel: 'Did You Know?', description: 'Fakta referensi sintetis singkat terkait operasional PKP-PK.' },
  { key: 'technical_insight', label: 'Technical Insight', shortLabel: 'Technical', description: 'Wawasan teknis armada, peralatan, dan media pemadam.' },
  { key: 'aviation_safety', label: 'Aviation Safety', shortLabel: 'Safety', description: 'Prinsip keselamatan penerbangan dan kesadaran situasional.' },
  { key: 'lessons_learned', label: 'Lessons Learned', shortLabel: 'Lessons', description: 'Intisari pembelajaran dari evaluasi latihan atau studi kasus.' },
  { key: 'emergency_scenario', label: 'Emergency Scenario', shortLabel: 'Scenario', description: 'Ilustrasi skenario kesiapsiagaan darurat non-aktual.' },
  { key: 'recommended_reading', label: 'Recommended Reading', shortLabel: 'Reading', description: 'Rekomendasi rujukan untuk pendalaman mandiri.' },
  { key: 'weekly_knowledge_digest', label: 'Weekly Knowledge Digest', shortLabel: 'Digest', description: 'Rekap mingguan pembaruan dan topik belajar pilihan.' },
] as const;

export const SDR_FEED_CATEGORY_LABELS: Record<SdrFeedCategory, string> = {
  regulation_update: 'Regulation Update',
  regulation_explained: 'Regulation Explained',
  daily_knowledge: 'Daily Knowledge',
  did_you_know: 'Did You Know?',
  technical_insight: 'Technical Insight',
  aviation_safety: 'Aviation Safety',
  lessons_learned: 'Lessons Learned',
  emergency_scenario: 'Emergency Scenario',
  recommended_reading: 'Recommended Reading',
  weekly_knowledge_digest: 'Weekly Knowledge Digest',
};

// ============================================================================
// ACTIONS (AVAILABLE VS COMING SOON)
// ============================================================================

export type SdrFeedActionKey =
  | 'read_more'
  | 'bookmark'
  | 'view_reference'
  | 'ask_ai'
  | 'create_pptx';

export interface SdrFeedActionAvailability {
  readonly key: SdrFeedActionKey;
  readonly label: string;
  readonly status: 'AVAILABLE' | 'COMING_SOON';
  readonly reason: string;
}

export const SDR_FEED_ACTIONS: readonly SdrFeedActionAvailability[] = [
  {
    key: 'read_more',
    label: 'Baca Selengkapnya',
    status: 'AVAILABLE',
    reason: 'Membuka ringkasan lengkap beserta sumber dan materi terkait.',
  },
  {
    key: 'bookmark',
    label: 'Simpan',
    status: 'AVAILABLE',
    reason: 'Menyimpan bacaan ke daftar Tersimpan pengguna (tanpa likes/followers).',
  },
  {
    key: 'view_reference',
    label: 'Lihat Referensi',
    status: 'AVAILABLE',
    reason: 'Menampilkan tautan referensi sumber SDR-01 / SDR-02.',
  },
  {
    key: 'ask_ai',
    label: 'Tanya AI',
    status: 'COMING_SOON',
    reason: 'COMING SOON — menunggu otorisasi RAG / Generative AI pada fase berikutnya (SDR-04–14).',
  },
  {
    key: 'create_pptx',
    label: 'Buat PPTX',
    status: 'COMING_SOON',
    reason: 'COMING SOON — menunggu persetujuan dependency & fase Document Studio (SDR-04–14).',
  },
] as const;

// ============================================================================
// LIFECYCLE & DATA CONTRACTS
// ============================================================================

export type SdrFeedLifecycleStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'ARCHIVED';

export const SDR_FEED_LIFECYCLE_TRANSITIONS: Record<
  SdrFeedLifecycleStatus,
  readonly SdrFeedLifecycleStatus[]
> = {
  DRAFT: ['SUBMITTED', 'ARCHIVED'],
  SUBMITTED: ['APPROVED', 'REJECTED', 'DRAFT'],
  APPROVED: ['PUBLISHED', 'REJECTED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED'],
  REJECTED: ['DRAFT', 'ARCHIVED'],
  ARCHIVED: [],
};

export function canTransitionFeedLifecycle(
  from: SdrFeedLifecycleStatus,
  to: SdrFeedLifecycleStatus
): boolean {
  return (SDR_FEED_LIFECYCLE_TRANSITIONS[from] ?? []).includes(to);
}

export interface SdrKnowledgeFeedItem {
  readonly itemId: string;
  readonly airportCode: string;
  readonly schemaVersion: typeof SDR_FEED_SCHEMA_VERSION;
  readonly category: SdrFeedCategory;
  readonly title: string;
  readonly summary: string;
  readonly fullTextPlaceholder: string; // Strictly synthetic reading text — zero fabricated legal clauses
  readonly sourceLabel: string;
  readonly sourceUrl: string; // Reference metadata only — zero scraping
  readonly sdr01RecordId: string | null;
  readonly sdr02UpdateId: string | null;
  readonly tier: SdrRegulatoryTier;
  readonly normativeNature: SdrNormativeNature;
  readonly publishedDate: string | null; // YYYY-MM-DD (null until published)
  readonly verificationStatus: SdrVerificationStatus;
  readonly lifecycleStatus: SdrFeedLifecycleStatus;
  readonly estimatedReadMinutes: number; // 1..15
  readonly isFeatured: boolean;
  readonly relatedContentIds: readonly string[];
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly internalCgkBlocked: boolean;
  readonly dataOrigin: 'SYNTHETIC';
  readonly isFormalCertification: false;
  readonly supportsSocialMetrics: false; // Strictly NO likes/followers
  readonly actions: readonly SdrFeedActionAvailability[];
  readonly sha256Checksum: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SdrFeedBookmarkRecord {
  readonly userUid: string;
  readonly itemId: string;
  readonly airportCode: string;
  readonly savedAt: string;
}

// ============================================================================
// LAYERED BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ZERO `documents.delete` PROXY!
// ============================================================================

export type SdrFeedCapability =
  | 'sdr.feed.read'
  | 'sdr.feed.restricted_read'
  | 'sdr.feed.bookmark'
  | 'sdr.feed.manage'
  | 'sdr.feed.submit'
  | 'sdr.feed.review'
  | 'sdr.feed.publish'
  | 'sdr.feed.export';

interface SdrFeedCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const SDR_FEED_RBAC_MATRIX: Record<SdrFeedCapability, SdrFeedCapabilityRule> = {
  'sdr.feed.read': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Baca Knowledge Feed, filter kategori, pencarian, referensi & 5 domain ringkas.',
  },
  'sdr.feed.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Baca metadata konten berklasifikasi L3_RESTRICTED/L4_CONFIDENTIAL (internal CGK tetap BLOCKED).',
  },
  'sdr.feed.bookmark': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Simpan & hapus bookmark pribadi pengguna (tanpa likes/followers).',
  },
  'sdr.feed.manage': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Buat & sunting draf konten pembelajaran harian sintetis.',
  },
  'sdr.feed.submit': {
    basePermission: 'documents.upload',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
    ],
    description: 'Ajukan draf konten feed untuk tinjauan maker-checker.',
  },
  'sdr.feed.review': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak konten feed secara independen (SoD wajib).',
  },
  'sdr.feed.publish': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Terbitkan atau arsipkan konten feed terverifikasi.',
  },
  'sdr.feed.export': {
    basePermission: 'dashboard.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ],
    description: 'Ekspor CSV aman daftar metadata Knowledge Feed.',
  },
};

export function hasSdrFeedCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: SdrFeedCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = SDR_FEED_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
