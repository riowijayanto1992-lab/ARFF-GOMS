/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Comprehensive Tests: Official Regulatory Source Directory (ICAO/JDIH/DJPU/Tech),
 * Passive-First Extensible Monitoring, 4-Date Separation, Statuses (ACTIVE/SUPERSEDED/
 * REVOKED/PENDING_VERIFICATION), Version Comparison (canonical ChangeType),
 * Impact Analysis (INDETERMINATE fail-closed), Human Review SoD, Notifications, Digest,
 * Verified Handover to Daily Knowledge Feed (SDR-03) & AI Assistant, RBAC/Scope/L1-L4,
 * Internal CGK Blocking, Anti-Scraping Guard, SHA-256 Integrity, Atomic Audit Rollback,
 * Safe CSV Export, & Isolated HTTP Router.
 *
 * Run standalone:
 *   NODE_ENV=test node --import tsx --test tests/crSdr001.sdr02.regulatoryUpdateCenter.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  SDR_FEED_USER_ACTION_LABELS,
  SDR_UPDATE_MONITORING_PORTS,
  SDR_UPDATE_RBAC_MATRIX,
  SDR_WORKFLOW_STEPS_DIAGRAM,
  hasSdrUpdateCapability,
} from '../shared/sdrRegulatoryUpdateCenter.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { InMemorySdrRegulatoryRepository } from '../server/services/sdr/sdrRegulatoryRepository.ts';
import { SdrRegulatoryService } from '../server/services/sdr/sdrRegulatoryService.ts';
import { InMemorySdrUpdateCenterRepository } from '../server/services/sdr/sdrUpdateCenterRepository.ts';
import { SdrUpdateCenterService } from '../server/services/sdr/sdrUpdateCenterService.ts';
import { createSdrUpdateCenterRoutes } from '../server/routes/sdrUpdateCenterRoutes.ts';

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
  const sdr01Repo = new InMemorySdrRegulatoryRepository();
  const sdr01 = new SdrRegulatoryService(audit, {
    seedSynthetic: true,
    repo: sdr01Repo,
    legacyStore: store,
  });
  const repo = new InMemorySdrUpdateCenterRepository();
  const service = new SdrUpdateCenterService(audit, {
    seedSynthetic: true,
    repo,
    sdr01Service: sdr01,
    now: () => new Date('2026-12-31T05:00:00.000Z'),
  });
  return { store, audit, sdr01, repo, service };
}

describe('CR-SDR-001 SDR-02 — Regulatory Update Center', () => {
  it('1. Catalogs official sources, passive-first extensible ports, diagram actions, and zero documents.delete RBAC proxy', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const sources = service.listSources(head, 't1');
    const categories = new Set(sources.map((s) => s.category));

    assert.ok(categories.has('ICAO'));
    assert.ok(categories.has('JDIH_KEMENHUB'));
    assert.ok(categories.has('DJPU'));
    assert.ok(categories.has('TECHNICAL_REFERENCE'));
    assert.ok(categories.has('AIRPORT_BLOCKED'));

    for (const p of SDR_UPDATE_MONITORING_PORTS) {
      assert.equal(p.scrapingAllowed, false);
      assert.equal(p.networkCallsAllowed, false);
    }
    assert.equal(SDR_WORKFLOW_STEPS_DIAGRAM.length, 7);
    assert.deepEqual(Object.keys(SDR_FEED_USER_ACTION_LABELS), [
      'baca_ringkasan',
      'pelajari_regulasi',
      'tanya_ai',
      'buat_presentasi_pptx',
    ]);

    for (const rule of Object.values(SDR_UPDATE_RBAC_MATRIX)) {
      assert.notEqual(rule.basePermission, 'documents.delete');
    }
  });

  it('2. Keeps unchecked sources strictly NOT_CHECKED with lastCheckedAt=null; manual check enforces policy guards', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const icao = service.listSources(head, 't2').find((s) => s.sourceId === 'src_icao_official');
    assert.ok(icao);
    assert.equal(icao.sourceCheckStatus, 'NOT_CHECKED');
    assert.equal(icao.lastCheckedAt, null);

    // Block automated scraping
    assert.throws(
      () =>
        service.recordManualSourceCheck(
          head,
          'src_icao_official',
          { checkNote: 'Try auto scrape', automatedMonitoring: true },
          't2-scrape'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY'
    );

    // Block internal CGK source check
    assert.throws(
      () =>
        service.recordManualSourceCheck(
          head,
          'src_apt_cgk_blocked',
          { checkNote: 'Try check blocked CGK source' },
          't2-cgk'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INTERNAL_CGK_DOCUMENT_BLOCKED'
    );

    // Allowed manual check records explicit timestamp
    const checked = service.recordManualSourceCheck(
      head,
      'src_icao_official',
      { checkNote: 'SIMULASI: dicatat manual oleh kurator.' },
      't2-ok'
    );
    assert.equal(checked.sourceCheckStatus, 'MANUALLY_VERIFIED');
    assert.equal(checked.lastCheckedAt, '2026-12-31T05:00:00.000Z');
  });

  it('3. Enforces hard guards against internal CGK docs, scraping, non-synthetic origin, and premature verified claims', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');

    const base = {
      sourceId: 'src_jdih_kemenhub',
      documentNumber: 'KM-SYN-GUARD-01',
      title: 'Placeholder Pengujian Guard SDR-02',
      changeRelationshipType: 'NEW_ISSUANCE',
      summaryNote: 'Pengujian guard kebijakan lokal sintetis.',
    };

    assert.throws(
      () => service.registerUpdate(maker, { ...base, isInternalCgkDocument: true }, 't3-cgk'),
      (err: unknown) => err instanceof AppError && err.code === 'INTERNAL_CGK_DOCUMENT_BLOCKED'
    );
    assert.throws(
      () => service.registerUpdate(maker, { ...base, enableAutoScrape: true }, 't3-scrape'),
      (err: unknown) => err instanceof AppError && err.code === 'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY'
    );
    assert.throws(
      () => service.registerUpdate(maker, { ...base, dataOrigin: 'ACTUAL_CGK' }, 't3-origin'),
      (err: unknown) => err instanceof AppError && err.code === 'NON_SYNTHETIC_BLOCKED'
    );
    assert.throws(
      () => service.registerUpdate(maker, { ...base, sourceVerified: true }, 't3-claim1'),
      (err: unknown) => err instanceof AppError && err.code === 'UNVERIFIED_SOURCE_CLAIM_BLOCKED'
    );
    assert.throws(
      () => service.registerUpdate(maker, { ...base, lastCheckedAt: '2026-12-31T00:00:00.000Z' }, 't3-claim2'),
      (err: unknown) => err instanceof AppError && err.code === 'UNVERIFIED_SOURCE_CLAIM_BLOCKED'
    );
  });

  it('4. Executes full diagram workflow preserving 4 distinct dates and emits notification only after Human Review', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const checker = makePrincipal('u_checker', 'department_head');

    const reg = service.registerUpdate(
      maker,
      {
        sourceId: 'src_jdih_kemenhub',
        documentNumber: 'PM-SYN-2026-099',
        title: 'Placeholder Pembaruan Peraturan Menteri Sintetis',
        changeRelationshipType: 'AMENDS',
        relatedDocumentNumber: 'PR-DJPU-06-2026-SYN',
        publicationDate: '2026-11-01',
        effectiveDate: '2026-12-01',
        summaryNote: 'Data sintetis untuk uji workflow penuh SDR-02.',
      },
      't4-reg'
    );
    assert.equal(reg.workflowStatus, 'REGISTERED');
    assert.equal(reg.regulatoryStatus, 'PENDING_VERIFICATION');
    assert.equal(reg.publicationDate, '2026-11-01');
    assert.equal(reg.effectiveDate, '2026-12-01');
    assert.equal(reg.verificationDate, null);
    assert.equal(reg.lastCheckedAt, null);

    // Cannot submit before source verification
    assert.throws(
      () => service.submitForHumanReview(maker, reg.updateId, 't4-early'),
      (err: unknown) => err instanceof AppError && err.code === 'SOURCE_VERIFICATION_REQUIRED'
    );

    const verified = service.verifyUpdateSource(
      maker,
      reg.updateId,
      {
        regulatoryStatus: 'ACTIVE',
        sourceVerificationNote: 'SIMULASI: terverifikasi manual di lingkungan uji.',
      },
      't4-ver'
    );
    assert.equal(verified.workflowStatus, 'SOURCE_VERIFIED');
    assert.equal(verified.verificationDate, '2026-12-31');
    assert.equal(verified.lastCheckedAt, '2026-12-31T05:00:00.000Z');

    const cmp = service.createVersionComparison(
      maker,
      reg.updateId,
      {
        previousDocumentNumber: 'PR-DJPU-06-2026-SYN',
        entries: [
          {
            subject: 'Ketentuan A (Placeholder)',
            changeType: 'MODIFIED',
            previousCitation: 'Lama §1',
            newCitation: 'Baru §1',
            previousSummary: 'Placeholder lama',
            newSummary: 'Placeholder baru',
            verificationNote: 'Uji ChangeType kanonis',
          },
          {
            subject: 'Ketentuan B (Placeholder)',
            changeType: 'DELETED',
            previousCitation: 'Lama §2',
            newCitation: '-',
            previousSummary: 'Placeholder tidak muncul',
            newSummary: '(Tidak ditemukan)',
            verificationNote: 'Perlu cek ketentuan peralihan',
          },
        ],
      },
      't4-cmp'
    );
    assert.equal(cmp.summaryCounts.MODIFIED, 1);
    assert.equal(cmp.summaryCounts.DELETED, 1);
    assert.ok(cmp.transitionDisclaimer.includes('pencabutan hukum'));

    const impact = service.createImpactAnalysis(
      maker,
      reg.updateId,
      {
        overallSeverity: 'INDETERMINATE',
        indeterminateReason: 'Bukan regulasi aktual — dampak tidak boleh dikarang.',
        items: [
          {
            domain: 'SOP_PROSEDUR',
            severity: 'INDETERMINATE',
            findingSummary: 'Menunggu teks resmi.',
            recommendedFollowUp: 'Evaluasi setelah verifikasi resmi.',
            evidenceStatus: 'INDETERMINATE',
          },
        ],
        requiresSopReview: true,
        requiresTrainingUpdate: false,
      },
      't4-imp'
    );
    assert.equal(impact.overallSeverity, 'INDETERMINATE');

    const sub = service.submitForHumanReview(maker, reg.updateId, 't4-sub');
    assert.equal(sub.workflowStatus, 'PENDING_HUMAN_REVIEW');

    // SoD blocks maker from approving own update
    assert.throws(
      () =>
        service.humanReview(
          maker,
          reg.updateId,
          { decision: 'APPROVED_FOR_HANDOVER', comment: 'Self approve attempt' },
          't4-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const rev = service.humanReview(
      checker,
      reg.updateId,
      { decision: 'APPROVED_FOR_HANDOVER', comment: 'Disetujui checker independen untuk handover SDR-03.' },
      't4-rev'
    );
    assert.equal(rev.update.workflowStatus, 'APPROVED_FOR_HANDOVER');
    assert.ok(rev.notification);
    assert.equal(rev.notification.documentNumber, 'PM-SYN-2026-099');
  });

  it('5. Enforces layered RBAC, airport scope isolation, and L1-L4 confidentiality filtering', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head', ['CGK']);
    const ops = makePrincipal('u_ops', 'operational_officer', ['CGK']);
    const auditor = makePrincipal('u_aud', 'auditor', ['CGK']);
    const subViewer = makePrincipal('u_sub', 'management_viewer', ['SUB']);

    assert.equal(hasSdrUpdateCapability(auditor, 'sdr.updates.manage'), false);
    assert.equal(hasSdrUpdateCapability(auditor, 'sdr.updates.review'), false);
    assert.equal(hasSdrUpdateCapability(head, 'sdr.updates.review'), true);

    // L3_RESTRICTED (APT-CGK-AEP-PENDING-SYN) hidden from operational_officer
    const headUpdates = service.listUpdates(head, {}, 't5-head');
    const opsUpdates = service.listUpdates(ops, {}, 't5-ops');
    assert.ok(headUpdates.some((u) => u.internalCgkBlocked));
    assert.ok(!opsUpdates.some((u) => u.internalCgkBlocked));

    // SUB scope sees zero CGK updates
    assert.equal(service.listUpdates(subViewer, {}, 't5-sub').length, 0);
    assert.throws(
      () => service.verifyIntegrity(subViewer, 'sdrupd_pr06_active', 't5-scope-deny'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );

    // Auditor denied write action
    assert.throws(
      () =>
        service.registerUpdate(
          auditor,
          {
            sourceId: 'src_icao_official',
            documentNumber: 'ICAO-AUD-DENY',
            title: 'Should Fail RBAC',
            changeRelationshipType: 'NEW_ISSUANCE',
            summaryNote: 'Auditor read-only check.',
          },
          't5-rbac'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RBAC_FORBIDDEN'
    );
  });

  it('6. Gates handover fail-closed: only ACTIVE+verified+approved enters SDR-03 Feed & PPTX; historical restricted to AI Assistant', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const feed = service.listHandoversForTarget(head, 'daily_knowledge_feed_sdr03', 't6-feed');
    assert.equal(feed.length, 1);
    assert.equal(feed[0].documentNumber, 'PR-DJPU-06-2026-SYN');
    assert.equal(feed[0].allowedActions.buat_presentasi_pptx, true);
    assert.equal(feed[0].allowedActions.baca_ringkasan, true);

    const ai = service.listHandoversForTarget(head, 'ai_knowledge_assistant', 't6-ai');
    assert.ok(ai.some((h) => h.documentNumber === 'PR-DJPU-06-2026-SYN' && !h.isHistoricalDisclosureRequired));
    assert.ok(ai.some((h) => h.documentNumber === 'KP-LEGACY-PKPPK-SYN' && h.isHistoricalDisclosureRequired));
    assert.ok(ai.some((h) => h.documentNumber === 'TEC-BULLETIN-OLD-SYN' && h.isHistoricalDisclosureRequired));
    // Blocked internal CGK & pending items excluded everywhere
    assert.ok(!ai.some((h) => h.documentNumber === 'APT-CGK-AEP-PENDING-SYN'));
    assert.ok(!ai.some((h) => h.documentNumber === 'ICAO-ANNEX-14-AMD-SYN'));
  });

  it('7. Tracks notification read state per user and generates accurate Digest counts', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const initial = service.listNotifications(head, 't7-list');
    assert.equal(initial.length, 1);
    assert.equal(initial[0].isRead, false);

    service.markNotificationRead(head, initial[0].notificationId, 't7-read');
    const after = service.listNotifications(head, 't7-after');
    assert.equal(after[0].isRead, true);

    const digest = service.generateDigest(head, { period: 'WEEKLY' }, 't7-dig');
    assert.equal(digest.period, 'WEEKLY');
    assert.equal(digest.activeVerifiedCount, 1);
    assert.equal(digest.pendingVerificationCount, 2);
    assert.equal(digest.supersededCount, 1);
    assert.equal(digest.revokedCount, 1);
    assert.equal(digest.blockedInternalCgkCount, 1);
    assert.equal(digest.readyForFeedSdr03Count, 1);
    assert.equal(digest.uncheckedSourcesCount, 5);
  });

  it('8. Reuses SDR-01 read-only, verifies SHA-256 tamper detection, and neutralizes CSV formula injection', () => {
    const { service, repo } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const dash = service.getDashboard(head, 't8-dash');
    assert.equal(dash.sdr01ReusedRecordsCount, 8);
    assert.equal(dash.internalCgkDocumentsBlocked, true);
    assert.equal(dash.automatedScrapingAllowed, false);

    const ok = service.verifyIntegrity(head, 'sdrupd_pr06_active', 't8-ok');
    assert.equal(ok.verified, true);

    // Tamper simulation
    const existing = repo.findUpdateById('sdrupd_pr06_active')!;
    repo.saveUpdate({ ...existing, title: 'TAMPERED TITLE' });
    const tampered = service.verifyIntegrity(head, 'sdrupd_pr06_active', 't8-tamper');
    assert.equal(tampered.verified, false);
    assert.equal(tampered.reason, 'SHA256_MISMATCH');

    // CSV formula neutralization
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    service.registerUpdate(
      maker,
      {
        sourceId: 'src_tech_ref_arff',
        documentNumber: 'TEC-CSV-001',
        title: '=HYPERLINK("https://evil.invalid","Click")',
        changeRelationshipType: 'REFERENCES',
        summaryNote: 'Uji sanitasi CSV formula injection.',
      },
      't8-csv-add'
    );
    const csv = service.exportCsv(head, 't8-csv');
    assert.ok(csv.includes("'=HYPERLINK") || csv.includes("\"'=HYPERLINK"));
  });

  it('9. Rolls back repository mutations atomically when mandatory audit write fails', () => {
    const { service, audit, repo } = setupHarness();
    const maker = makePrincipal('u_maker', 'safety_risk_officer');
    const beforeCount = repo.findAllUpdates().length;

    const origRecord = audit.record.bind(audit);
    audit.record = () => {
      throw new Error('SIMULATED_AUDIT_OUTAGE');
    };
    try {
      assert.throws(
        () =>
          service.registerUpdate(
            maker,
            {
              sourceId: 'src_icao_official',
              documentNumber: 'ICAO-ATOMIC-01',
              title: 'Should Rollback On Audit Error',
              changeRelationshipType: 'NEW_ISSUANCE',
              summaryNote: 'Verifikasi atomic rollback.',
            },
            't9-fail'
          ),
        /SIMULATED_AUDIT_OUTAGE/
      );
      assert.equal(repo.findAllUpdates().length, beforeCount);
    } finally {
      audit.record = origRecord;
    }
  });

  it('10. Serves isolated HTTP routes with nosniff CSV header and rejects invalid handover targets', async () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const app = express();
    app.use(express.json());
    const authMw = (req: Request, _res: Response, next: NextFunction) => {
      req.principal = head;
      req.correlationId = 'http-test';
      next();
    };
    app.use('/sdr02', createSdrUpdateCenterRoutes(service, authMw));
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
      const dashRes = await fetch(`http://127.0.0.1:${port}/sdr02/dashboard`);
      assert.equal(dashRes.status, 200);
      const dashJson = (await dashRes.json()) as { internalCgkDocumentsBlocked: boolean };
      assert.equal(dashJson.internalCgkDocumentsBlocked, true);

      const tlRes = await fetch(`http://127.0.0.1:${port}/sdr02/timeline`);
      assert.equal(tlRes.status, 200);
      const tlJson = (await tlRes.json()) as { total: number };
      assert.equal(tlJson.total, 5);

      const hndBad = await fetch(`http://127.0.0.1:${port}/sdr02/handover/unknown_target`);
      assert.equal(hndBad.status, 400);

      const hndGood = await fetch(`http://127.0.0.1:${port}/sdr02/handover/daily_knowledge_feed_sdr03`);
      assert.equal(hndGood.status, 200);
      const hndJson = (await hndGood.json()) as { total: number };
      assert.equal(hndJson.total, 1);

      const csvRes = await fetch(`http://127.0.0.1:${port}/sdr02/export.csv`);
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
