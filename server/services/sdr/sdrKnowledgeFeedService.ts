/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Isolated Knowledge Feed & Mobile Experience Service (LOCAL SYNTHETIC ONLY).
 *
 * Controls:
 * - Read-only reuse of SDR-01 (`SdrRegulatoryService`) & SDR-02 (`SdrUpdateCenterService`).
 * - Finite feed (capped at SDR_FEED_MAX_ITEMS_PER_PAGE — no addictive infinite scroll).
 * - Zero likes, followers, social scoring, or formal certification claims (`403 SOCIAL_FEATURE_FORBIDDEN`).
 * - Actions: Baca Selengkapnya, Simpan, Lihat Referensi (AVAILABLE); Tanya AI & Buat PPTX (COMING_SOON).
 * - HARD GUARD: Internal CGK documents stay BLOCKED (`403 INTERNAL_CGK_DOCUMENT_BLOCKED`).
 * - HARD GUARD: Automated scraping BLOCKED (`403 AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY`).
 * - Layered RBAC (`hasSdrFeedCapability`), airport scope, L1–L4 confidentiality, maker-checker SoD.
 * - Atomic audit trail rollback on audit failure & formula-safe CSV export.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import { isRestrictedSdrConfidentiality } from '../../../shared/sdrRegulatoryArchitecture.ts';
import {
  SDR_FEED_ACTIONS,
  SDR_FEED_CATEGORIES,
  SDR_FEED_GOVERNANCE_NOTICE,
  SDR_FEED_MAX_ITEMS_PER_PAGE,
  SDR_FEED_REUSED_MODULES,
  SDR_FEED_SCHEMA_VERSION,
  SDR_FEED_SYNTHETIC_BANNER,
  SDR_FIVE_DASHBOARD_DOMAINS,
  canTransitionFeedLifecycle,
  hasSdrFeedCapability,
  type SdrFeedCapability,
  type SdrFeedCategory,
  type SdrKnowledgeFeedItem,
} from '../../../shared/sdrKnowledgeFeed.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { SdrRegulatoryService } from './sdrRegulatoryService.ts';
import type { SdrUpdateCenterService } from './sdrUpdateCenterService.ts';
import {
  InMemorySdrKnowledgeFeedRepository,
  type SdrKnowledgeFeedRepository,
} from './sdrKnowledgeFeedRepository.ts';
import { buildSdrKnowledgeFeedSeed, sdrFeedHashPayload } from './sdrKnowledgeFeedSeed.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function canonicalSha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) out[k] = sortKeys(obj[k]);
      return out;
    }
    return v;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(value))).digest('hex');
}

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const safeUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'Hanya URL http/https referensi yang diizinkan.',
  });

const categorySchema = z.enum([
  'regulation_update',
  'regulation_explained',
  'daily_knowledge',
  'did_you_know',
  'technical_insight',
  'aviation_safety',
  'lessons_learned',
  'emergency_scenario',
  'recommended_reading',
  'weekly_knowledge_digest',
]);

const createItemSchema = z
  .object({
    category: categorySchema,
    title: safeText(5, 220),
    summary: safeText(10, 500),
    fullTextPlaceholder: safeText(10, 2000),
    sourceLabel: safeText(3, 180),
    sourceUrl: safeUrlSchema,
    sdr01RecordId: z.string().trim().min(3).max(80).nullable().optional(),
    sdr02UpdateId: z.string().trim().min(3).max(80).nullable().optional(),
    tier: z.enum([
      'international_references',
      'national_regulations',
      'corporate_governance',
      'airport_documentation',
      'technical_references',
    ]),
    normativeNature: z.enum([
      'BINDING_LAW',
      'MANDATORY_STANDARD',
      'GUIDANCE_MATERIAL',
      'TECHNICAL_REFERENCE',
    ]),
    estimatedReadMinutes: z.number().int().min(1).max(15),
    isFeatured: z.boolean().optional(),
    relatedContentIds: z.array(z.string().trim().min(3).max(80)).max(10).optional(),
    confidentialityLevel: z
      .enum(['L1_PUBLIC', 'L2_INTERNAL', 'L3_RESTRICTED', 'L4_CONFIDENTIAL'])
      .default('L1_PUBLIC'),
    isInternalCgkDocument: z.boolean().optional(),
    enableAutoScrape: z.boolean().optional(),
    enableLikes: z.boolean().optional(),
    enableFollowers: z.boolean().optional(),
    isFormalCertification: z.boolean().optional(),
    dataOrigin: z.string().optional(),
  })
  .strict();

const reviewSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    comment: safeText(5, 600),
  })
  .strict();

export interface SdrKnowledgeFeedServiceOptions {
  seedSynthetic?: boolean;
  repo?: SdrKnowledgeFeedRepository;
  sdr01Service?: SdrRegulatoryService | null;
  sdr02Service?: SdrUpdateCenterService | null;
  now?: () => Date;
}

export class SdrKnowledgeFeedService {
  private readonly audit: AuditService;
  private readonly repo: SdrKnowledgeFeedRepository;
  private readonly sdr01Service: SdrRegulatoryService | null;
  private readonly sdr02Service: SdrUpdateCenterService | null;
  private readonly now: () => Date;

  constructor(audit: AuditService, options: SdrKnowledgeFeedServiceOptions = {}) {
    this.audit = audit;
    this.repo = options.repo ?? new InMemorySdrKnowledgeFeedRepository();
    this.sdr01Service = options.sdr01Service ?? null;
    this.sdr02Service = options.sdr02Service ?? null;
    this.now = options.now ?? (() => new Date());

    if (options.seedSynthetic) {
      for (const item of buildSdrKnowledgeFeedSeed()) {
        this.repo.saveItem(item);
      }
    }
  }

  public getMeta() {
    return {
      schemaVersion: SDR_FEED_SCHEMA_VERSION,
      banner: SDR_FEED_SYNTHETIC_BANNER,
      governanceNotice: SDR_FEED_GOVERNANCE_NOTICE,
      dataOrigin: 'SYNTHETIC' as const,
      maxItemsPerPage: SDR_FEED_MAX_ITEMS_PER_PAGE,
      infiniteScrollAllowed: false as const,
      socialMetricsAllowed: false as const,
      formalCertificationAllowed: false as const,
      internalCgkDocumentsBlocked: true as const,
      categories: SDR_FEED_CATEGORIES,
      actions: SDR_FEED_ACTIONS,
      fiveDashboardDomains: SDR_FIVE_DASHBOARD_DOMAINS,
      reusedModules: SDR_FEED_REUSED_MODULES,
    };
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: SdrFeedCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasSdrFeedCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'sdr_knowledge_feed',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.feed.access_denied', capability },
      });
      throw new AppError(
        403,
        'RBAC_FORBIDDEN',
        `Akses ditolak: peran '${actor.role}' tidak memiliki izin '${capability}'.`
      );
    }
  }

  private assertAirportScope(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    correlationId: string,
    resourceId: string
  ): void {
    if (!actor.airportScope.includes(airportCode)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_knowledge_feed',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.feed.airport_scope_denied', airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        `Akses ditolak: bandara '${airportCode}' berada di luar cakupan aktor.`
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: SdrKnowledgeFeedItem['confidentialityLevel']
  ): boolean {
    if (!isRestrictedSdrConfidentiality(level)) return true;
    return hasSdrFeedCapability(actor, 'sdr.feed.restricted_read');
  }

  private assertPolicyGuards(raw: Record<string, unknown>): void {
    if (raw.isInternalCgkDocument === true) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tetap BLOCKED sesuai keputusan OD-SDR-07.'
      );
    }
    if (raw.enableAutoScrape === true) {
      throw new AppError(
        403,
        'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY',
        'Automated scraping dilarang pada Knowledge Feed (OD-SDR-03).'
      );
    }
    if (raw.enableLikes === true || raw.enableFollowers === true) {
      throw new AppError(
        403,
        'SOCIAL_FEATURE_FORBIDDEN',
        'Likes, followers, dan mekanik media sosial dilarang (From Scrolling to Learning).'
      );
    }
    if (raw.isFormalCertification === true) {
      throw new AppError(
        403,
        'FORMAL_CERTIFICATION_FORBIDDEN',
        'Knowledge Feed bukan LMS maupun program sertifikasi formal.'
      );
    }
    if (raw.dataOrigin !== undefined && raw.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        400,
        'NON_SYNTHETIC_BLOCKED',
        'Mode LOCAL SYNTHETIC ONLY menolak konten non-sintetis.'
      );
    }
  }

  private resolveAirportCode(actor: AuthenticatedPrincipal): string {
    const code = actor.activeAirportCode || actor.airportScope[0];
    if (!code || !actor.airportScope.includes(code)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Cakupan bandara aktor tidak valid.');
    }
    return code;
  }

  private runWithAtomicAudit<T>(
    mutation: () => T,
    auditEntry: Parameters<AuditService['record']>[0]
  ): T {
    const snap = this.repo.createSnapshot();
    try {
      const result = mutation();
      this.audit.record({ ...auditEntry, mandatory: true });
      return result;
    } catch (err) {
      this.repo.restoreSnapshot(snap);
      throw err;
    }
  }

  private getVisibleItemOrThrow(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId: string
  ): SdrKnowledgeFeedItem {
    const item = this.repo.findItemById(itemId);
    if (!item) {
      throw new AppError(404, 'FEED_ITEM_NOT_FOUND', 'Konten Knowledge Feed tidak ditemukan.');
    }
    this.assertAirportScope(actor, item.airportCode, correlationId, itemId);
    if (!this.canViewConfidentiality(actor, item.confidentialityLevel)) {
      throw new AppError(
        403,
        'CONFIDENTIALITY_DENIED',
        `Akses ditolak: klasifikasi '${item.confidentialityLevel}' memerlukan izin restricted_read.`
      );
    }
    return item;
  }

  // ---- Read / Search / Filter / Finite Pagination ----

  public listFeed(
    actor: AuthenticatedPrincipal,
    filters: {
      category?: SdrFeedCategory;
      search?: string;
      bookmarkedOnly?: boolean;
      includeUnpublished?: boolean;
      limit?: number;
    } = {},
    correlationId = 'sdr-feed-list'
  ): {
    items: (SdrKnowledgeFeedItem & { isBookmarked: boolean })[];
    totalMatching: number;
    cappedAt: number;
    endOfFeedReached: boolean;
  } {
    this.assertCapability(actor, 'sdr.feed.read', correlationId, 'list');
    const q = (filters.search ?? '').trim().toLowerCase();
    const limit = Math.min(Math.max(filters.limit ?? SDR_FEED_MAX_ITEMS_PER_PAGE, 1), SDR_FEED_MAX_ITEMS_PER_PAGE);

    const matching = this.repo
      .findAllItems()
      .filter((i) => actor.airportScope.includes(i.airportCode))
      .filter((i) => this.canViewConfidentiality(actor, i.confidentialityLevel))
      .filter((i) => (filters.includeUnpublished ? true : i.lifecycleStatus === 'PUBLISHED' && !i.internalCgkBlocked))
      .filter((i) => (filters.category ? i.category === filters.category : true))
      .filter((i) => (filters.bookmarkedOnly ? this.repo.hasBookmark(actor.uid, i.itemId) : true))
      .filter((i) => {
        if (!q) return true;
        return (
          i.title.toLowerCase().includes(q) ||
          i.summary.toLowerCase().includes(q) ||
          i.sourceLabel.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return (b.publishedDate ?? '').localeCompare(a.publishedDate ?? '') || a.itemId.localeCompare(b.itemId);
      });

    const sliced = matching.slice(0, limit).map((i) => ({
      ...i,
      isBookmarked: this.repo.hasBookmark(actor.uid, i.itemId),
    }));

    return {
      items: sliced,
      totalMatching: matching.length,
      cappedAt: limit,
      endOfFeedReached: sliced.length >= matching.length,
    };
  }

  public getItemDetail(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId = 'sdr-feed-detail'
  ) {
    this.assertCapability(actor, 'sdr.feed.read', correlationId, itemId);
    const item = this.getVisibleItemOrThrow(actor, itemId, correlationId);
    if (item.internalCgkBlocked && !hasSdrFeedCapability(actor, 'sdr.feed.manage')) {
      throw new AppError(403, 'INTERNAL_CGK_DOCUMENT_BLOCKED', 'Konten internal CGK diblokir (OD-SDR-07).');
    }

    const relatedItems = item.relatedContentIds
      .map((id) => this.repo.findItemById(id))
      .filter((r): r is SdrKnowledgeFeedItem => Boolean(r))
      .filter((r) => !r.internalCgkBlocked && r.lifecycleStatus === 'PUBLISHED')
      .filter((r) => actor.airportScope.includes(r.airportCode))
      .filter((r) => this.canViewConfidentiality(actor, r.confidentialityLevel))
      .map((r) => ({
        itemId: r.itemId,
        title: r.title,
        category: r.category,
        estimatedReadMinutes: r.estimatedReadMinutes,
      }));

    return {
      item: {
        ...item,
        isBookmarked: this.repo.hasBookmark(actor.uid, item.itemId),
      },
      relatedItems,
      actions: SDR_FEED_ACTIONS,
    };
  }

  // ---- Bookmarks (No Likes / Followers) ----

  public toggleBookmark(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId = 'sdr-feed-bm'
  ): { itemId: string; isBookmarked: boolean } {
    this.assertCapability(actor, 'sdr.feed.bookmark', correlationId, itemId);
    const item = this.getVisibleItemOrThrow(actor, itemId, correlationId);
    if (item.internalCgkBlocked || item.lifecycleStatus !== 'PUBLISHED') {
      throw new AppError(
        403,
        'BOOKMARK_NOT_ALLOWED',
        'Hanya konten terbit dan tidak diblokir yang dapat disimpan.'
      );
    }

    const currentlySaved = this.repo.hasBookmark(actor.uid, itemId);
    return this.runWithAtomicAudit(
      () => {
        if (currentlySaved) {
          this.repo.deleteBookmark(actor.uid, itemId);
          return { itemId, isBookmarked: false };
        }
        this.repo.saveBookmark({
          userUid: actor.uid,
          itemId,
          airportCode: item.airportCode,
          savedAt: this.now().toISOString(),
        });
        return { itemId, isBookmarked: true };
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: item.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: currentlySaved ? 'sdr.feed.bookmark_removed' : 'sdr.feed.bookmark_saved',
          itemId,
        },
      }
    );
  }

  // ---- Content Lifecycle & Maker-Checker SoD ----

  public createDraft(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrKnowledgeFeedItem {
    this.assertCapability(actor, 'sdr.feed.manage', correlationId, 'create');
    this.assertPolicyGuards(raw);
    const parsed = createItemSchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);
    const nowIso = this.now().toISOString();
    const itemId = makeId('sdrfeed');

    const base: SdrKnowledgeFeedItem = {
      itemId,
      airportCode,
      schemaVersion: SDR_FEED_SCHEMA_VERSION,
      category: parsed.category,
      title: parsed.title,
      summary: parsed.summary,
      fullTextPlaceholder: parsed.fullTextPlaceholder,
      sourceLabel: parsed.sourceLabel,
      sourceUrl: parsed.sourceUrl,
      sdr01RecordId: parsed.sdr01RecordId ?? null,
      sdr02UpdateId: parsed.sdr02UpdateId ?? null,
      tier: parsed.tier,
      normativeNature: parsed.normativeNature,
      publishedDate: null,
      verificationStatus: 'PENDING_VERIFICATION',
      lifecycleStatus: 'DRAFT',
      estimatedReadMinutes: parsed.estimatedReadMinutes,
      isFeatured: parsed.isFeatured ?? false,
      relatedContentIds: parsed.relatedContentIds ?? [],
      confidentialityLevel: parsed.confidentialityLevel,
      internalCgkBlocked: parsed.tier === 'airport_documentation',
      dataOrigin: 'SYNTHETIC',
      isFormalCertification: false,
      supportsSocialMetrics: false,
      actions: SDR_FEED_ACTIONS,
      sha256Checksum: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const item: SdrKnowledgeFeedItem = {
      ...base,
      sha256Checksum: canonicalSha256(sdrFeedHashPayload(base)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveItem(item);
        return item;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.feed.created', category: item.category },
      }
    );
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId: string
  ): SdrKnowledgeFeedItem {
    this.assertCapability(actor, 'sdr.feed.submit', correlationId, itemId);
    const existing = this.getVisibleItemOrThrow(actor, itemId, correlationId);
    if (existing.internalCgkBlocked) {
      throw new AppError(403, 'INTERNAL_CGK_DOCUMENT_BLOCKED', 'Konten internal CGK diblokir (OD-SDR-07).');
    }
    if (!canTransitionFeedLifecycle(existing.lifecycleStatus, 'SUBMITTED')) {
      throw new AppError(409, 'INVALID_TRANSITION', `Transisi '${existing.lifecycleStatus}' → 'SUBMITTED' tidak valid.`);
    }

    const nowIso = this.now().toISOString();
    const nextBase: SdrKnowledgeFeedItem = {
      ...existing,
      lifecycleStatus: 'SUBMITTED',
      submittedByUid: actor.uid,
      submittedAt: nowIso,
      updatedAt: nowIso,
    };
    const next: SdrKnowledgeFeedItem = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrFeedHashPayload(nextBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveItem(next);
        return next;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.feed.submitted' },
      }
    );
  }

  public reviewItem(
    actor: AuthenticatedPrincipal,
    itemId: string,
    raw: Record<string, unknown>,
    correlationId: string
  ): SdrKnowledgeFeedItem {
    this.assertCapability(actor, 'sdr.feed.review', correlationId, itemId);
    const parsed = reviewSchema.parse(raw);
    const existing = this.getVisibleItemOrThrow(actor, itemId, correlationId);

    if (existing.lifecycleStatus !== 'SUBMITTED') {
      throw new AppError(409, 'INVALID_TRANSITION', `Status '${existing.lifecycleStatus}' belum siap ditinjau.`);
    }
    if (actor.uid === existing.createdByUid || actor.uid === existing.submittedByUid) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: 'auth.access_denied',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.feed.sod_violation', decision: parsed.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat/pengaju dilarang menyetujui konten sendiri.'
      );
    }

    const nowIso = this.now().toISOString();
    const nextBase: SdrKnowledgeFeedItem = {
      ...existing,
      lifecycleStatus: parsed.decision,
      verificationStatus: parsed.decision === 'APPROVED' ? 'SYNTHETIC_PLACEHOLDER' : 'REJECTED',
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: nowIso,
      reviewComment: parsed.comment,
      updatedAt: nowIso,
    };
    const next: SdrKnowledgeFeedItem = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrFeedHashPayload(nextBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveItem(next);
        return next;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: `sdr.feed.${parsed.decision.toLowerCase()}` },
      }
    );
  }

  public publishItem(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId: string
  ): SdrKnowledgeFeedItem {
    this.assertCapability(actor, 'sdr.feed.publish', correlationId, itemId);
    const existing = this.getVisibleItemOrThrow(actor, itemId, correlationId);
    if (existing.internalCgkBlocked) {
      throw new AppError(403, 'INTERNAL_CGK_DOCUMENT_BLOCKED', 'Konten internal CGK dilarang terbit (OD-SDR-07).');
    }
    if (!canTransitionFeedLifecycle(existing.lifecycleStatus, 'PUBLISHED')) {
      throw new AppError(409, 'INVALID_TRANSITION', `Transisi '${existing.lifecycleStatus}' → 'PUBLISHED' tidak valid.`);
    }

    const nowIso = this.now().toISOString();
    const nextBase: SdrKnowledgeFeedItem = {
      ...existing,
      lifecycleStatus: 'PUBLISHED',
      publishedDate: nowIso.slice(0, 10),
      updatedAt: nowIso,
    };
    const next: SdrKnowledgeFeedItem = {
      ...nextBase,
      sha256Checksum: canonicalSha256(sdrFeedHashPayload(nextBase)),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveItem(next);
        return next;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: next.airportCode,
        action: 'admin.action',
        resourceType: 'sdr_knowledge_feed',
        resourceId: itemId,
        correlationId,
        result: 'SUCCESS',
        metadata: { subAction: 'sdr.feed.published', publishedDate: next.publishedDate },
      }
    );
  }

  public verifyIntegrity(
    actor: AuthenticatedPrincipal,
    itemId: string,
    correlationId: string
  ) {
    this.assertCapability(actor, 'sdr.feed.read', correlationId, itemId);
    const item = this.getVisibleItemOrThrow(actor, itemId, correlationId);
    const computed = canonicalSha256(sdrFeedHashPayload(item));
    return {
      itemId,
      title: item.title,
      verified: item.sha256Checksum === computed,
      reason: item.sha256Checksum === computed ? 'SHA256_MATCH' : 'SHA256_MISMATCH',
      storedSha256: item.sha256Checksum,
      computedSha256: computed,
    };
  }

  // ---- Dashboard Summary (Preserving 5 Canonical Domains + Read-Only SDR-01/02) ----

  public getDashboard(actor: AuthenticatedPrincipal, correlationId = 'sdr-feed-dash') {
    this.assertCapability(actor, 'sdr.feed.read', correlationId, 'dashboard');
    const published = this.listFeed(actor, {}, correlationId);
    const bookmarksCount = this.repo.findBookmarksByUser(actor.uid).length;
    const sdr01RecordsCount = this.sdr01Service
      ? this.sdr01Service.listRecords(actor, { includeHistorical: true }, correlationId).length
      : 0;
    const sdr02HandoverReadyCount = this.sdr02Service
      ? this.sdr02Service.listHandoversForTarget(actor, 'daily_knowledge_feed_sdr03', correlationId).length
      : 0;

    return {
      banner: SDR_FEED_SYNTHETIC_BANNER,
      governanceNotice: SDR_FEED_GOVERNANCE_NOTICE,
      dataOrigin: 'SYNTHETIC' as const,
      publishedCount: published.totalMatching,
      bookmarksCount,
      categoriesCovered: new Set(published.items.map((i) => i.category)).size,
      totalCategories: SDR_FEED_CATEGORIES.length,
      sdr01ReusedRecordsCount: sdr01RecordsCount,
      sdr02HandoverReadyCount,
      fiveDashboardDomains: SDR_FIVE_DASHBOARD_DOMAINS,
      actions: SDR_FEED_ACTIONS,
      socialMetricsAllowed: false as const,
      infiniteScrollAllowed: false as const,
      formalCertificationAllowed: false as const,
      internalCgkDocumentsBlocked: true as const,
    };
  }

  public exportCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'sdr.feed.export', correlationId, 'export_csv');
    const feed = this.listFeed(actor, {}, correlationId);
    const headers = [
      'ITEM_ID',
      'CATEGORY',
      'TITLE',
      'SOURCE_LABEL',
      'PUBLISHED_DATE',
      'VERIFICATION_STATUS',
      'EST_READ_MINUTES',
      'LIFECYCLE_STATUS',
      'INTERNAL_CGK_BLOCKED',
      'SHA256',
    ];
    const lines = [headers.join(',')];
    for (const i of feed.items) {
      lines.push(
        [
          i.itemId,
          i.category,
          i.title,
          i.sourceLabel,
          i.publishedDate ?? 'UNPUBLISHED',
          i.verificationStatus,
          String(i.estimatedReadMinutes),
          i.lifecycleStatus,
          String(i.internalCgkBlocked),
          i.sha256Checksum ?? '',
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
