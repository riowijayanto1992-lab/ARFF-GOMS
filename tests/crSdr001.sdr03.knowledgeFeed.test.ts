/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Comprehensive Tests: 10 Knowledge Feed Categories, 5 Preserved Dashboard Domains,
 * Action Availability (Available vs COMING_SOON), Anti-Social & Anti-Certification Guards,
 * Finite Feed Cap, Search, Bookmarks, Content Lifecycle + Maker-Checker SoD,
 * RBAC / Airport Scope / L1-L4, Read-Only Reuse of SDR-01 & SDR-02,
 * SHA-256 Tamper Detection, Atomic Audit Rollback, Safe CSV Export, & Isolated HTTP Router.
 *
 * Run standalone:
 *   NODE_ENV=test node --import tsx --test tests/crSdr001.sdr03.knowledgeFeed.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  SDR_FEED_ACTIONS,
  SDR_FEED_CATEGORIES,
  SDR_FEED_MAX_ITEMS_PER_PAGE,
  SDR_FEED_RBAC_MATRIX,
  SDR_FIVE_DASHBOARD_DOMAINS,
  hasSdrFeedCapability,
} from '../shared/sdrKnowledgeFeed.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { InMemorySdrRegulatoryRepository } from '../server/services/sdr/sdrRegulatoryRepository.ts';
import { SdrRegulatoryService } from '../server/services/sdr/sdrRegulatoryService.ts';
import { InMemorySdrUpdateCenterRepository } from '../server/services/sdr/sdrUpdateCenterRepository.ts';
import { SdrUpdateCenterService } from '../server/services/sdr/sdrUpdateCenterService.ts';
import { InMemorySdrKnowledgeFeedRepository } from '../server/services/sdr/sdrKnowledgeFeedRepository.ts';
import { SdrKnowledgeFeedService } from '../server/services/sdr/sdrKnowledgeFeedService.ts';
import { createSdrKnowledgeFeedRoutes } from '../server/routes/sdrKnowledgeFeedRoutes.ts';

function makePrincipal(
  uid: string,
  role: RoleCode,
  airportScope: string[] = ['CGK']
): AuthenticatedPrincipal {
  return {
    uid,
    displayName: `Test ${role}`,
    email: `${uid}@example.invalid`,
    department: 'ARFF SYNTHETIC',
    position: role,
    role,
    roleName: role,
    airportScope,
    activeAirportCode: airportScope[0] ?? 'CGK',
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    permissions: getRolePermissions(role),
    createdAt: '2026-12-31T00:00:00.000Z',
    updatedAt: '2026-12-31T00:00:00.000Z',
    createdBy: 'test',
    updatedBy: 'test',
    lastLoginAt: '2026-12-31T00:00:00.000Z',
  };
}

function setupHarness() {
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const sdr01 = new SdrRegulatoryService(audit, {
    seedSynthetic: true,
    repo: new InMemorySdrRegulatoryRepository(),
    legacyStore: store,
  });
  const sdr02 = new SdrUpdateCenterService(audit, {
    seedSynthetic: true,
    repo: new InMemorySdrUpdateCenterRepository(),
    sdr01Service: sdr01,
  });
  const repo = new InMemorySdrKnowledgeFeedRepository();
  const service = new SdrKnowledgeFeedService(audit, {
    seedSynthetic: true,
    repo,
    sdr01Service: sdr01,
    sdr02Service: sdr02,
    now: () => new Date('2026-12-31T06:00:00.000Z'),
  });
  return { store, audit, sdr01, sdr02, repo, service };
}

describe('CR-SDR-001 SDR-03 — Knowledge Feed & Mobile Experience', () => {
  it('1. Defines exact 10 categories, 5 dashboard domains, action statuses (COMING_SOON), and zero documents.delete proxy', () => {
    const { service } = setupHarness();
    const ops = makePrincipal('u_ops', 'operational_officer');
    const feed = service.listFeed(ops, {}, 't1');

    assert.equal(SDR_FEED_CATEGORIES.length, 10);
    assert.equal(SDR_FIVE_DASHBOARD_DOMAINS.length, 5);

    const publishedCategories = new Set(feed.items.map((i) => i.category));
    assert.equal(publishedCategories.size, 10);
    assert.ok(!feed.items.some((i) => i.internalCgkBlocked));

    const actionMap = Object.fromEntries(SDR_FEED_ACTIONS.map((a) => [a.key, a.status]));
    assert.equal(actionMap.read_more, 'AVAILABLE');
    assert.equal(actionMap.bookmark, 'AVAILABLE');
    assert.equal(actionMap.view_reference, 'AVAILABLE');
    assert.equal(actionMap.ask_ai, 'COMING_SOON');
    assert.equal(actionMap.create_pptx, 'COMING_SOON');

    for (const rule of Object.values(SDR_FEED_RBAC_MATRIX)) {
      assert.notEqual(rule.basePermission, 'documents.delete');
    }
  });

  it('2. Guarantees required metadata on every item and forbids social metrics / formal certification flags', () => {
    const { service } = setupHarness();
    const ops = makePrincipal('u_ops', 'operational_officer');
    const feed = service.listFeed(ops, {}, 't2');

    for (const item of feed.items) {
      assert.ok(item.title.length >= 5);
      assert.ok(item.summary.length >= 10);
      assert.ok(item.sourceLabel.length >= 3);
      assert.ok(item.publishedDate !== null);
      assert.ok(item.verificationStatus === 'SYNTHETIC_PLACEHOLDER');
      assert.ok(item.estimatedReadMinutes >= 1 && item.estimatedReadMinutes <= 15);
      assert.ok(Array.isArray(item.relatedContentIds));
      assert.equal(item.isFormalCertification, false);
      assert.equal(item.supportsSocialMetrics, false);
    }
  });

  it('3. Enforces hard guards against likes, followers, formal certification, internal CGK docs, and scraping', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const base = {
      category: 'daily_knowledge',
      title: 'Placeholder Guard Test Item',
      summary: 'Ringkasan sintetis pengujian guard kebijakan SDR-03.',
      fullTextPlaceholder: 'Isi teks sintetis untuk pengujian guard kebijakan.',
      sourceLabel: 'Synthetic Source',
      sourceUrl: 'https://example.invalid/test',
      tier: 'technical_references',
      normativeNature: 'TECHNICAL_REFERENCE',
      estimatedReadMinutes: 2,
    };

    assert.throws(
      () => service.createDraft(maker, { ...base, enableLikes: true }, 't3-likes'),
      (err: unknown) => err instanceof AppError && err.code === 'SOCIAL_FEATURE_FORBIDDEN'
    );
    assert.throws(
      () => service.createDraft(maker, { ...base, enableFollowers: true }, 't3-follow'),
      (err: unknown) => err instanceof AppError && err.code === 'SOCIAL_FEATURE_FORBIDDEN'
    );
    assert.throws(
      () => service.createDraft(maker, { ...base, isFormalCertification: true }, 't3-cert'),
      (err: unknown) => err instanceof AppError && err.code === 'FORMAL_CERTIFICATION_FORBIDDEN'
    );
    assert.throws(
      () => service.createDraft(maker, { ...base, isInternalCgkDocument: true }, 't3-cgk'),
      (err: unknown) => err instanceof AppError && err.code === 'INTERNAL_CGK_DOCUMENT_BLOCKED'
    );
    assert.throws(
      () => service.createDraft(maker, { ...base, enableAutoScrape: true }, 't3-scrape'),
      (err: unknown) => err instanceof AppError && err.code === 'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY'
    );
    assert.throws(
      () => service.createDraft(maker, { ...base, dataOrigin: 'ACTUAL_CGK' }, 't3-origin'),
      (err: unknown) => err instanceof AppError && err.code === 'NON_SYNTHETIC_BLOCKED'
    );
  });

  it('4. Supports finite feed cap, search, category filter, and related content resolution', () => {
    const { service } = setupHarness();
    const ops = makePrincipal('u_ops', 'operational_officer');

    const capped = service.listFeed(ops, { limit: 3 }, 't4-cap');
    assert.equal(capped.items.length, 3);
    assert.equal(capped.endOfFeedReached, false);
    assert.equal(capped.cappedAt, 3);

    const maxCap = service.listFeed(ops, { limit: 999 }, 't4-max');
    assert.equal(maxCap.cappedAt, SDR_FEED_MAX_ITEMS_PER_PAGE);
    assert.equal(maxCap.endOfFeedReached, true);

    const searched = service.listFeed(ops, { search: 'INDETERMINATE' }, 't4-q');
    assert.equal(searched.items.length, 1);
    assert.equal(searched.items[0].category, 'did_you_know');

    const catFiltered = service.listFeed(ops, { category: 'lessons_learned' }, 't4-cat');
    assert.equal(catFiltered.items.length, 1);

    const detail = service.getItemDetail(ops, 'sdrfeed_01_reg_update', 't4-det');
    assert.equal(detail.relatedItems.length, 2);
  });

  it('5. Isolates bookmarks per user and rejects bookmarking blocked/unpublished items', () => {
    const { service } = setupHarness();
    const opsA = makePrincipal('u_ops_a', 'operational_officer');
    const opsB = makePrincipal('u_ops_b', 'operational_officer');

    const saved = service.toggleBookmark(opsA, 'sdrfeed_02_reg_explained', 't5-save');
    assert.equal(saved.isBookmarked, true);

    assert.equal(service.listFeed(opsA, { bookmarkedOnly: true }, 't5-a').items.length, 1);
    assert.equal(service.listFeed(opsB, { bookmarkedOnly: true }, 't5-b').items.length, 0);

    const removed = service.toggleBookmark(opsA, 'sdrfeed_02_reg_explained', 't5-rm');
    assert.equal(removed.isBookmarked, false);

    assert.throws(
      () => service.toggleBookmark(makePrincipal('u_head', 'department_head'), 'sdrfeed_11_cgk_blocked', 't5-blk'),
      (err: unknown) => err instanceof AppError && err.code === 'BOOKMARK_NOT_ALLOWED'
    );
  });

  it('6. Enforces content lifecycle and maker-checker SoD before publishing', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const checker = makePrincipal('u_checker', 'department_head');

    const draft = service.createDraft(
      maker,
      {
        category: 'daily_knowledge',
        title: 'Placeholder Lifecycle Test Card',
        summary: 'Ringkasan sintetis uji siklus hidup DRAFT hingga PUBLISHED.',
        fullTextPlaceholder: 'Isi lengkap placeholder untuk pengujian maker-checker.',
        sourceLabel: 'Synthetic Source',
        sourceUrl: 'https://example.invalid/lifecycle',
        tier: 'technical_references',
        normativeNature: 'TECHNICAL_REFERENCE',
        estimatedReadMinutes: 2,
      },
      't6-create'
    );
    assert.equal(draft.lifecycleStatus, 'DRAFT');
    assert.equal(draft.publishedDate, null);

    const submitted = service.submitForReview(maker, draft.itemId, 't6-sub');
    assert.equal(submitted.lifecycleStatus, 'SUBMITTED');

    // SoD forbids creator approving own item
    assert.throws(
      () =>
        service.reviewItem(
          maker,
          draft.itemId,
          { decision: 'APPROVED', comment: 'Trying self approval' },
          't6-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const approved = service.reviewItem(
      checker,
      draft.itemId,
      { decision: 'APPROVED', comment: 'Disetujui checker independen untuk uji publikasi.' },
      't6-app'
    );
    assert.equal(approved.lifecycleStatus, 'APPROVED');

    const published = service.publishItem(checker, draft.itemId, 't6-pub');
    assert.equal(published.lifecycleStatus, 'PUBLISHED');
    assert.equal(published.publishedDate, '2026-12-31');
  });

  it('7. Enforces layered RBAC, airport scope isolation, and L1-L4 confidentiality gate', () => {
    const { service } = setupHarness();
    const auditor = makePrincipal('u_aud', 'auditor', ['CGK']);
    const subViewer = makePrincipal('u_sub', 'management_viewer', ['SUB']);

    assert.equal(hasSdrFeedCapability(auditor, 'sdr.feed.manage'), false);
    assert.equal(hasSdrFeedCapability(auditor, 'sdr.feed.read'), true);
    assert.equal(service.listFeed(subViewer, {}, 't7-sub').items.length, 0);

    assert.throws(
      () => service.getItemDetail(subViewer, 'sdrfeed_01_reg_update', 't7-scope'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
    assert.throws(
      () => service.getItemDetail(auditor, 'sdrfeed_11_cgk_blocked', 't7-conf'),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_DENIED'
    );
  });

  it('8. Reuses SDR-01/02 read-only, detects SHA-256 tampering, and sanitizes CSV formulas', () => {
    const { service, repo } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const dash = service.getDashboard(head, 't8-dash');
    assert.equal(dash.sdr01ReusedRecordsCount, 8);
    assert.equal(dash.sdr02HandoverReadyCount, 1);
    assert.equal(dash.socialMetricsAllowed, false);
    assert.equal(dash.infiniteScrollAllowed, false);

    assert.equal(service.verifyIntegrity(head, 'sdrfeed_01_reg_update', 't8-ok').verified, true);
    const orig = repo.findItemById('sdrfeed_01_reg_update')!;
    repo.saveItem({ ...orig, title: 'TAMPERED' });
    assert.equal(service.verifyIntegrity(head, 'sdrfeed_01_reg_update', 't8-tamper').verified, false);

    // Formula neutralization test
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const c = service.createDraft(
      maker,
      {
        category: 'did_you_know',
        title: '=HYPERLINK("https://evil.invalid","Click")',
        summary: 'Ringkasan sintetis uji sanitasi ekspor CSV.',
        fullTextPlaceholder: 'Isi placeholder pengujian CSV formula.',
        sourceLabel: 'Synthetic CSV Test',
        sourceUrl: 'https://example.invalid/csv',
        tier: 'technical_references',
        normativeNature: 'TECHNICAL_REFERENCE',
        estimatedReadMinutes: 1,
      },
      't8-csv-c'
    );
    service.submitForReview(maker, c.itemId, 't8-csv-s');
    service.reviewItem(head, c.itemId, { decision: 'APPROVED', comment: 'Disetujui untuk uji CSV.' }, 't8-csv-r');
    service.publishItem(head, c.itemId, 't8-csv-p');
    const csv = service.exportCsv(head, 't8-csv');
    assert.ok(csv.includes("'=HYPERLINK") || csv.includes("\"'=HYPERLINK"));
  });

  it('9. Rolls back repository mutations atomically when mandatory audit write fails', () => {
    const { service, audit, repo } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const before = repo.findAllItems().length;

    const origRecord = audit.record.bind(audit);
    audit.record = () => {
      throw new Error('SIMULATED_AUDIT_OUTAGE');
    };
    try {
      assert.throws(
        () =>
          service.createDraft(
            maker,
            {
              category: 'daily_knowledge',
              title: 'Atomic Rollback Item',
              summary: 'Harus dibatalkan saat penulisan audit wajib gagal.',
              fullTextPlaceholder: 'Placeholder atomic audit rollback.',
              sourceLabel: 'Synthetic Audit Test',
              sourceUrl: 'https://example.invalid/audit',
              tier: 'technical_references',
              normativeNature: 'TECHNICAL_REFERENCE',
              estimatedReadMinutes: 1,
            },
            't9-fail'
          ),
        /SIMULATED_AUDIT_OUTAGE/
      );
      assert.equal(repo.findAllItems().length, before);
    } finally {
      audit.record = origRecord;
    }
  });

  it('10. Serves isolated HTTP routes with nosniff CSV export and working bookmark toggle', async () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const app = express();
    app.use(express.json());
    const authMw = (req: Request, _res: Response, next: NextFunction) => {
      req.principal = head;
      req.correlationId = 'http-test';
      next();
    };
    app.use('/sdr03', createSdrKnowledgeFeedRoutes(service, authMw));
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({ code: 'VALIDATION_ERROR', issues: err.issues });
        return;
      }
      res.status(500).json({ code: 'INTERNAL_ERROR' });
    });

    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const dashRes = await fetch(`http://127.0.0.1:${port}/sdr03/dashboard`);
      assert.equal(dashRes.status, 200);
      const dashJson = (await dashRes.json()) as { publishedCount: number; fiveDashboardDomains: unknown[] };
      assert.equal(dashJson.publishedCount, 10);
      assert.equal(dashJson.fiveDashboardDomains.length, 5);

      const bmRes = await fetch(`http://127.0.0.1:${port}/sdr03/items/sdrfeed_01_reg_update/bookmark`, {
        method: 'POST',
      });
      assert.equal(bmRes.status, 200);
      const bmJson = (await bmRes.json()) as { isBookmarked: boolean };
      assert.equal(bmJson.isBookmarked, true);

      const csvRes = await fetch(`http://127.0.0.1:${port}/sdr03/export.csv`);
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
