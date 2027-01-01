/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Comprehensive Tests: 5-Tier Classification, Normative Distinction,
 * Relationship Graph (implements/references/amends/supersedes/revokes + inverse),
 * Internal CGK Blocking (OD-SDR-07), Anti-Scraping Passive-First Ports (OD-SDR-03),
 * Clause-Level Traceability across 5 Downstream Consumers (PPTX->DOCX->XLSX->PDF),
 * Layered RBAC (no documents.delete proxy), Airport Scope, L1-L4 Gate,
 * Maker-Checker SoD, Versioning + Rollback + SHA-256 Tamper Detection,
 * Atomic Audit Rollback, Safe CSV Export, & Isolated HTTP Router.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crSdr001.sdr01.regulatoryArchitecture.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  SDR_01_ROADMAP_RECONCILIATION,
  SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY,
  SDR_REGULATORY_PORTS,
  SDR_REGULATORY_RBAC_MATRIX,
  SDR_REGULATORY_TIERS,
  hasSdrRegulatoryCapability,
} from '../shared/sdrRegulatoryArchitecture.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { InMemorySdrRegulatoryRepository } from '../server/services/sdr/sdrRegulatoryRepository.ts';
import { SdrRegulatoryService } from '../server/services/sdr/sdrRegulatoryService.ts';
import { createSdrRegulatoryRoutes } from '../server/routes/sdrRegulatoryRoutes.ts';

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
  const repo = new InMemorySdrRegulatoryRepository();
  const service = new SdrRegulatoryService(audit, {
    seedSynthetic: true,
    repo,
    legacyStore: store,
  });
  return { store, audit, repo, service };
}

describe('CR-SDR-001 SDR-01 — Regulatory Knowledge Architecture', () => {
  it('1. Defines exact 5 tiers, Studio priority PPTX->DOCX->XLSX->PDF, extensible passive ports, and reconciled SDR-00..14 roadmap', () => {
    assert.deepEqual(
      SDR_REGULATORY_TIERS.map((t) => t.tier),
      [
        'international_references',
        'national_regulations',
        'corporate_governance',
        'airport_documentation',
        'technical_references',
      ]
    );
    assert.deepEqual(SDR_DOCUMENT_STUDIO_FORMAT_PRIORITY, ['PPTX', 'DOCX', 'XLSX', 'PDF']);
    assert.equal(SDR_01_ROADMAP_RECONCILIATION.length, 15);
    for (const port of SDR_REGULATORY_PORTS) {
      assert.equal(port.networkCallsAllowed, false);
      assert.equal(port.scrapingAllowed, false);
    }
    for (const [cap, rule] of Object.entries(SDR_REGULATORY_RBAC_MATRIX)) {
      assert.notEqual(rule.basePermission, 'documents.delete', `${cap} must not proxy documents.delete`);
    }
  });

  it('2. Distinguishes binding law, mandatory standard, guidance, and technical references across all 5 tiers', () => {
    const { service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');
    const records = service.listRecords(deptHead);

    assert.equal(records.find((r) => r.documentNumber === 'PR-DJPU-06-2026-SYN')?.normativeNature, 'BINDING_LAW');
    assert.equal(records.find((r) => r.documentNumber === 'ICAO-ANNEX-14-VOL1-SYN')?.normativeNature, 'MANDATORY_STANDARD');
    assert.equal(records.find((r) => r.documentNumber === 'ICAO-DOC-9137-P1-SYN')?.normativeNature, 'GUIDANCE_MATERIAL');
    assert.equal(records.find((r) => r.documentNumber === 'TEC-ARFF-GUIDE-SYN-001')?.normativeNature, 'TECHNICAL_REFERENCE');
  });

  it('3. Blocks internal CGK documents (OD-SDR-07) and automated scraping (OD-SDR-03)', () => {
    const { service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');

    assert.throws(
      () =>
        service.createRecord(
          deptHead,
          {
            tier: 'airport_documentation',
            documentNumber: 'APT-CGK-SECRET',
            title: 'Attempted Internal CGK Upload',
            issuingAuthority: 'CGK',
            publicationDate: '2026-12-31',
            effectiveDate: '2026-12-31',
            versionNumber: '1.0',
            officialSourceLabel: 'Internal',
            officialSourceUrl: 'https://example.invalid/cgk',
            summaryNote: 'Must be blocked.',
            isInternalCgkDocument: true,
          },
          'c-cgk'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INTERNAL_CGK_DOCUMENT_BLOCKED'
    );

    assert.throws(
      () =>
        service.createRecord(
          deptHead,
          {
            tier: 'national_regulations',
            documentNumber: 'NAT-SCRAPE-1',
            title: 'Attempted Auto Scrape',
            issuingAuthority: 'DJPU',
            publicationDate: '2026-12-31',
            effectiveDate: '2026-12-31',
            versionNumber: '1.0',
            officialSourceLabel: 'DJPU',
            officialSourceUrl: 'https://example.invalid/djpu',
            summaryNote: 'Must be blocked.',
            enableAutoScrape: true,
          },
          'c-scrape'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY'
    );

    // Seeded blocked internal CGK placeholder cannot be published
    assert.throws(
      () => service.publishRecord(deptHead, 'sdr_reg_apt_cgk_blocked', 'c-pub-blocked'),
      (err: unknown) => err instanceof AppError && err.code === 'INTERNAL_CGK_DOCUMENT_BLOCKED'
    );
  });

  it('4. Enforces RBAC, airport scope isolation, and L1-L4 confidentiality gate', () => {
    const { service } = setupHarness();
    const auditor = makePrincipal('a1', 'auditor', ['CGK']);
    const deptHead = makePrincipal('d1', 'department_head', ['CGK']);
    const subViewer = makePrincipal('s1', 'department_head', ['SUB']);

    assert.equal(hasSdrRegulatoryCapability(auditor, 'sdr.regulatory.manage'), false);
    assert.equal(hasSdrRegulatoryCapability(deptHead, 'sdr.regulatory.publish'), true);

    assert.equal(
      service.listRecords(auditor).some((r) => r.confidentialityLevel === 'L3_RESTRICTED'),
      false,
      'Auditor must not see L3_RESTRICTED airport doc'
    );
    assert.equal(
      service.listRecords(deptHead).some((r) => r.confidentialityLevel === 'L3_RESTRICTED'),
      true
    );

    assert.throws(
      () => service.verifyIntegrity(subViewer, 'sdr_reg_nat_pr06', 'c-scope'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('5. Supports all 5 relationships (implements, references, amends, supersedes, revokes) with inverse & status cascade', () => {
    const { service } = setupHarness();
    const safety = makePrincipal('s_maker', 'safety_risk_officer');
    const deptHead = makePrincipal('d_checker', 'department_head');

    const seededRels = service.listRelationships(deptHead);
    const types = new Set(seededRels.map((r) => r.relationshipType));
    for (const reqType of ['IMPLEMENTS', 'REFERENCES', 'AMENDS', 'SUPERSEDES', 'REVOKES']) {
      assert.ok(types.has(reqType as never), `Missing relationship type ${reqType}`);
    }

    // Create a new active doc and revoke it via relationship
    const oldDoc = service.createRecord(
      safety,
      {
        tier: 'technical_references',
        documentNumber: 'TEC-OLD-REV-TEST',
        title: 'Old Technical Reference To Revoke',
        issuingAuthority: 'Committee',
        publicationDate: '2026-01-01',
        effectiveDate: '2026-01-01',
        versionNumber: '1.0',
        officialSourceLabel: 'Catalog',
        officialSourceUrl: 'https://example.invalid/old',
        summaryNote: 'Will be revoked.',
      },
      'c-r1'
    );
    service.submitForReview(safety, oldDoc.recordId, 'c-r2');
    service.reviewRecord(deptHead, oldDoc.recordId, { decision: 'APPROVED', comment: 'Approved OK' }, 'c-r3');
    service.publishRecord(deptHead, oldDoc.recordId, 'c-r4');

    const { inverse } = service.createRelationship(
      deptHead,
      {
        sourceRecordId: 'sdr_reg_tec_01',
        targetRecordId: oldDoc.recordId,
        relationshipType: 'REVOKES',
        evidenceNote: 'Revoking old technical reference in test.',
      },
      'c-r5'
    );
    assert.equal(inverse?.relationshipType, 'REVOKED_BY');

    const revokedTarget = service.listRecords(deptHead).find((r) => r.recordId === oldDoc.recordId);
    assert.equal(revokedTarget?.validityStatus, 'REVOKED');
  });

  it('6. Clause-level traceability excludes blocked CGK and keeps historical items out of Feed & Studio', () => {
    const { service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');

    const feedClauses = service.listClausesForConsumer(deptHead, 'daily_knowledge_feed');
    const studioClauses = service.listClausesForConsumer(deptHead, 'document_presentation_studio');
    const ragClauses = service.listClausesForConsumer(deptHead, 'ai_knowledge_assistant');

    assert.equal(feedClauses.some((c) => c.internalCgkBlocked), false);
    assert.equal(feedClauses.some((c) => c.isHistorical), false, 'Feed must exclude historical clauses');
    assert.equal(studioClauses.some((c) => c.isHistorical), false, 'Studio must exclude historical clauses');
    assert.ok(ragClauses.some((c) => c.isHistorical), 'RAG may expose historical clauses explicitly flagged');
    assert.ok(studioClauses.every((c) => c.studioFormatsReady[0] === 'PPTX'));
  });

  it('7. Enforces maker-checker SoD, immutability, v+1 revision, non-destructive rollback, and SHA-256 tamper detection', () => {
    const { service, repo } = setupHarness();
    const maker = makePrincipal('m1', 'department_head');
    const checker = makePrincipal('c1', 'system_administrator');

    const draft = service.createRecord(
      maker,
      {
        tier: 'corporate_governance',
        documentNumber: 'COR-FLOW-TEST-1',
        title: 'Corporate Flow Test Placeholder',
        issuingAuthority: 'Corporate',
        publicationDate: '2026-12-31',
        effectiveDate: '2026-12-31',
        versionNumber: '1.0-SYN',
        officialSourceLabel: 'Portal',
        officialSourceUrl: 'https://example.invalid/cor',
        summaryNote: 'Testing SoD and versioning.',
      },
      'c-1'
    );
    service.submitForReview(maker, draft.recordId, 'c-2');

    assert.throws(
      () => service.reviewRecord(maker, draft.recordId, { decision: 'APPROVED', comment: 'Self' }, 'c-sod'),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const approved = service.reviewRecord(checker, draft.recordId, { decision: 'APPROVED', comment: 'Independent OK' }, 'c-3');
    const published = service.publishRecord(checker, approved.recordId, 'c-4');
    assert.equal(published.validityStatus, 'ACTIVE');

    assert.throws(
      () => service.updateDraft(maker, published.recordId, { title: 'Mutate Published' }, 'c-5'),
      (err: unknown) => err instanceof AppError && err.code === 'IMMUTABLE_SDR_RECORD'
    );

    const v2 = service.createRevision(maker, published.recordId, 'c-6');
    assert.equal(v2.version, 2);
    const v3 = service.rollbackToVersion(checker, v2.recordId, published.recordId, 'Restore v1', 'c-7');
    assert.equal(v3.version, 3);
    assert.equal(v3.restoredFromVersionId, published.recordId);

    const tampered = repo.findRecordById(published.recordId)!;
    repo.saveRecord({ ...tampered, title: 'TAMPERED TITLE' });
    const verify = service.verifyIntegrity(checker, published.recordId, 'c-tamper');
    assert.equal(verify.verified, false);
    assert.equal(verify.reason, 'SHA256_MISMATCH');
  });

  it('8. Reuses existing legacy MemoryStore regulatory count read-only without mutation', () => {
    const { store, service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');
    const dash = service.getDashboard(deptHead);
    assert.equal(dash.reusedLegacyRegulatoryCount, store.regulatoryDocuments.size);
    assert.equal(dash.internalCgkDocumentsBlocked, true);
    assert.ok(dash.blockedInternalCgkCount >= 1);
  });

  it('9. Atomic audit rollback reverts mutation when mandatory audit logging fails', () => {
    const { audit, repo, service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');
    const before = repo.findAllRecords().length;

    const origRecord = audit.record.bind(audit);
    audit.record = (entry) => {
      if (entry.mandatory) throw new Error('SIMULATED_AUDIT_FAIL');
      return origRecord(entry);
    };

    assert.throws(
      () =>
        service.createRecord(
          deptHead,
          {
            tier: 'technical_references',
            documentNumber: 'TEC-AUDIT-FAIL',
            title: 'Should Rollback',
            issuingAuthority: 'Committee',
            publicationDate: '2026-12-31',
            effectiveDate: '2026-12-31',
            versionNumber: '1.0',
            officialSourceLabel: 'Ref',
            officialSourceUrl: 'https://example.invalid/ref',
            summaryNote: 'Must rollback.',
          },
          'c-afail'
        ),
      /SIMULATED_AUDIT_FAIL/
    );
    assert.equal(repo.findAllRecords().length, before);
  });

  it('10. Formula-safe CSV export and isolated Express router endpoints respond safely', async () => {
    const { service } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head');

    service.createRecord(
      deptHead,
      {
        tier: 'technical_references',
        documentNumber: 'TEC-CSV-SAFE',
        title: '=HYPERLINK("https://evil.invalid") Safe Title',
        issuingAuthority: 'Committee',
        publicationDate: '2026-12-31',
        effectiveDate: '2026-12-31',
        versionNumber: '1.0',
        officialSourceLabel: 'Ref',
        officialSourceUrl: 'https://example.invalid/csv',
        summaryNote: 'Formula injection check.',
      },
      'c-csv'
    );

    const app = express();
    app.use(express.json());
    app.use(
      '/api/sdr-regulatory',
      createSdrRegulatoryRoutes(service, (req: Request, _res: Response, next: NextFunction) => {
        req.principal = deptHead;
        req.correlationId = 'http-test';
        next();
      })
    );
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

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}/api/sdr-regulatory`;

    try {
      const metaRes = await fetch(`${base}/meta`);
      assert.equal(metaRes.status, 200);
      const meta = (await metaRes.json()) as {
        internalCgkDocumentsBlocked: boolean;
        automatedScrapingAllowed: boolean;
        studioFormatPriority: string[];
      };
      assert.equal(meta.internalCgkDocumentsBlocked, true);
      assert.equal(meta.automatedScrapingAllowed, false);
      assert.deepEqual(meta.studioFormatPriority, ['PPTX', 'DOCX', 'XLSX', 'PDF']);

      const clsRes = await fetch(`${base}/clauses/consumer/daily_knowledge_feed`);
      assert.equal(clsRes.status, 200);

      const csvRes = await fetch(`${base}/export.csv`);
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csv = await csvRes.text();
      assert.ok(csv.includes("'=HYPERLINK("), 'Formula injection must be neutralized');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
