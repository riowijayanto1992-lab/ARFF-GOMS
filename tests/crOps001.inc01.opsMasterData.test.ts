/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Comprehensive Unit, Security, RBAC, SoD, Immutability, Versioning, Rollback,
 * SHA-256 Integrity & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc01.opsMasterData.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_EXCLUDED_AEP_DOMAINS,
  OPS_MASTER_DOMAINS,
  OPS_MASTER_RBAC_MATRIX,
  OPS_PASSIVE_INTEGRATION_PORTS,
  hasOpsMasterCapability,
} from '../shared/opsMasterData.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { InMemoryOpsMasterDataRepository } from '../server/services/ops/opsMasterDataRepository.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { createOpsMasterDataRoutes } from '../server/routes/opsMasterDataRoutes.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';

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
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
    createdBy: 'test',
    updatedBy: 'test',
    lastLoginAt: '2026-12-30T00:00:00.000Z',
  };
}

function setupHarness() {
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const repo = new InMemoryOpsMasterDataRepository();
  const service = new OpsMasterDataService(audit, { repository: repo, seedSynthetic: true });
  return { store, audit, repo, service };
}

describe('CR-OPS-001 Inc. 01 — Operational Master Data', () => {
  it('enforces strict anti-duplication against CR-AEP-001 domains & passive external ports', () => {
    const { service } = setupHarness();
    const admin = makePrincipal('u_admin', 'system_administrator');

    assert.equal(OPS_MASTER_DOMAINS.length, 6);
    for (const aepDomain of OPS_EXCLUDED_AEP_DOMAINS) {
      assert.equal(OPS_MASTER_DOMAINS.includes(aepDomain as never), false);
      assert.throws(
        () =>
          service.create(
            admin,
            aepDomain,
            { code: 'DUP-01', sourceReferenceNote: 'Attempt duplicate' },
            'corr-dup'
          ),
        (err: unknown) => err instanceof AppError && err.code === 'DUPLICATE_AEP_DOMAIN_FORBIDDEN'
      );
    }

    assert.equal(OPS_PASSIVE_INTEGRATION_PORTS.length, 4);
    for (const port of OPS_PASSIVE_INTEGRATION_PORTS) {
      assert.equal(port.status, 'CONTRACT_DEFINED_NOT_INTEGRATED');
      assert.equal(port.networkCallsAllowed, false);
    }
  });

  it('never uses documents.delete as a governance/approval permission proxy', () => {
    for (const [cap, rule] of Object.entries(OPS_MASTER_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }
    const officer = makePrincipal('u_off', 'operational_officer');
    assert.equal(hasOpsMasterCapability(officer, 'ops.master.read'), true);
    assert.equal(hasOpsMasterCapability(officer, 'ops.master.restricted_read'), false);
    assert.equal(hasOpsMasterCapability(officer, 'ops.master.approve'), false);
    assert.equal(hasOpsMasterCapability(officer, 'ops.master.rollback'), false);
  });

  it('blocks non-SYNTHETIC dataOrigin and isOfficialCgkData=true', () => {
    const { service } = setupHarness();
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    assert.throws(
      () =>
        service.create(
          sup,
          'vehicle_type',
          {
            code: 'VHT-REAL-01',
            name: 'Actual CGK Vehicle',
            roleGroup: 'major_foam_tender',
            description: 'Attempt official claim',
            capacityReferenceNote: 'Unverified',
            maintenanceClass: 'heavy_special',
            dataOrigin: 'OFFICIAL_CGK',
            sourceReferenceNote: 'Unauthorized source',
          },
          'corr-syn-1'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

    assert.throws(
      () =>
        service.create(
          sup,
          'station',
          {
            code: 'STA-REAL-01',
            name: 'Real Station',
            zoneType: 'main_station_placeholder',
            operationalStatus: 'active_placeholder',
            coverageNote: 'Test',
            isOfficialCgkData: true,
            sourceReferenceNote: 'Unauthorized',
          },
          'corr-syn-2'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
  });

  it('enforces airportScope isolation and L3_RESTRICTED confidentiality gating', () => {
    const { service } = setupHarness();
    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    // L3 record hidden from operational_officer
    const listOfficer = service.list(officer, {}, 'corr-list-off');
    assert.equal(listOfficer.some((r) => r.recordId === 'ops_sta_synth_02'), false);
    assert.throws(
      () => service.getById(officer, 'ops_sta_synth_02', 'corr-get-l3'),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_ACCESS_DENIED'
    );

    // L3 record visible to department_head in CGK
    const listHead = service.list(headCgk, {}, 'corr-list-head');
    assert.equal(listHead.some((r) => r.recordId === 'ops_sta_synth_02'), true);

    // Cross-airport access strictly denied
    assert.equal(service.list(headSub, {}, 'corr-list-sub').length, 0);
    assert.throws(
      () => service.getById(headSub, 'ops_sta_synth_01', 'corr-get-sub'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('scopes planning_budget_officer strictly to cost_center domain', () => {
    const { service } = setupHarness();
    const pbo = makePrincipal('u_pbo', 'planning_budget_officer');

    const cc = service.create(
      pbo,
      'cost_center',
      {
        code: 'CC-SYNTH-NEW',
        name: 'Biaya Agen Pemadam Sintetis',
        budgetCategory: 'extinguishing_agent',
        fiscalScopeNote: 'NON-AKTUAL',
        sourceReferenceNote: 'Simulasi perencanaan anggaran',
      },
      'corr-pbo-ok'
    );
    assert.equal(cc.domain, 'cost_center');

    assert.throws(
      () =>
        service.create(
          pbo,
          'station',
          {
            code: 'STA-DENIED',
            name: 'Forbidden Station',
            zoneType: 'main_station_placeholder',
            operationalStatus: 'active_placeholder',
            coverageNote: 'Test',
            sourceReferenceNote: 'Denied domain',
          },
          'corr-pbo-deny'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'OPS_DOMAIN_ROLE_DENIED'
    );
  });

  it('enforces maker-checker SoD, immutable approved records, versioning & non-destructive rollback', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const checker = makePrincipal('u_checker', 'department_head');

    // Create v1 draft
    const v1 = service.create(
      maker,
      'equipment_class',
      {
        code: 'EQC-HYD-TEST',
        name: 'Hydraulic Cutter v1',
        equipmentGroup: 'hydraulic_rescue',
        description: 'Kelas peralatan pemotong hidrolik sintetis awal.',
        inspectionCycleNote: 'PENDING_INTERNAL_CGK_SOURCE',
        requiresCalibration: true,
        sourceReferenceNote: 'Synthetic test record',
      },
      'corr-v1-create'
    );
    assert.equal(v1.version, 1);

    // Prevent duplicate active code
    assert.throws(
      () =>
        service.create(
          maker,
          'equipment_class',
          {
            code: 'eqc-hyd-test',
            name: 'Duplicate',
            equipmentGroup: 'hydraulic_rescue',
            description: 'Duplicate code check.',
            inspectionCycleNote: 'PENDING_INTERNAL_CGK_SOURCE',
            requiresCalibration: false,
            sourceReferenceNote: 'Synthetic dup test',
          },
          'corr-v1-dup'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'DUPLICATE_OPS_MASTER_CODE'
    );

    // Submit v1
    const v1Sub = service.submitForReview(maker, v1.recordId, 'corr-v1-sub');
    assert.equal(v1Sub.approvalStatus, 'in_review');

    // Self-approval blocked (SoD) — even if creator also holds approving role
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    assert.throws(
      () =>
        service.decideReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'corr-v1-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    // Independent approval succeeds
    const v1Approved = service.decideReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Verified synthetic placeholder.' },
      'corr-v1-app'
    );
    assert.equal(v1Approved.approvalStatus, 'approved');
    const v1HashBefore = v1Approved.snapshotSha256;

    // Approved record is immutable
    assert.throws(
      () => service.updateDraft(maker, v1.recordId, { name: 'Tampered Name' }, 'corr-v1-imm'),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    // Create revision v2 (leaves v1 intact & hash unchanged!)
    const v2Draft = service.createRevision(maker, v1.recordId, 'corr-v2-rev');
    assert.equal(v2Draft.version, 2);
    assert.equal(v2Draft.previousVersionId, v1.recordId);
    assert.equal(service.verifyIntegrity(checker, v1.recordId, 'corr-v1-ver').intact, true);
    assert.equal(service.getById(checker, v1.recordId, 'corr-v1-get').snapshotSha256, v1HashBefore);

    const v2Edited = service.updateDraft(
      maker,
      v2Draft.recordId,
      { name: 'Hydraulic Cutter v2 Revised' },
      'corr-v2-upd'
    );
    assert.equal((v2Edited as { name: string }).name, 'Hydraulic Cutter v2 Revised');

    // Non-destructive rollback to v1 creates v3 draft
    const v3Rollback = service.rollbackToVersion(
      checker,
      v2Edited.recordId,
      v1.recordId,
      'Mengembalikan deskripsi awal sintetis',
      'corr-v3-rb'
    );
    assert.equal(v3Rollback.version, 3);
    assert.equal(v3Rollback.approvalStatus, 'draft');
    assert.equal(v3Rollback.restoredFromVersionId, v1.recordId);
    assert.equal((v3Rollback as { name: string }).name, 'Hydraulic Cutter v1');

    const history = service.getVersionHistory(checker, v3Rollback.recordId, 'corr-hist');
    assert.equal(history.length, 3);
    assert.deepEqual(
      history.map((h) => h.version),
      [1, 2, 3]
    );
  });

  it('detects SHA-256 tampering and rolls back repository on mandatory audit failure', () => {
    const { store, repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const checker = makePrincipal('u_checker', 'department_head');

    // Fault-inject audit failure → repository must stay unchanged
    const countBefore = service.list(checker, { includeHistorical: true }, 'corr-cnt-1').length;
    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.create(
          maker,
          'station',
          {
            code: 'STA-ROLLBACK-AUDIT',
            name: 'Should Rollback',
            zoneType: 'standby_placeholder' as never,
            operationalStatus: 'active_placeholder',
            coverageNote: 'Test',
            sourceReferenceNote: 'Audit fail test',
          },
          'corr-audit-fail-invalid'
        ),
      ZodError
    );
    // Reset fault for valid payload audit failure test
    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.create(
          maker,
          'station',
          {
            code: 'STA-ROLLBACK-AUDIT',
            name: 'Should Rollback Valid',
            zoneType: 'standby_placeholder'.replace('standby', 'satellite_station') as never,
            operationalStatus: 'active_placeholder',
            coverageNote: 'Test coverage note',
            sourceReferenceNote: 'Audit fail test valid',
          },
          'corr-audit-fail-valid'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    const countAfter = service.list(checker, { includeHistorical: true }, 'corr-cnt-2').length;
    assert.equal(countAfter, countBefore);

    // Tamper directly in repository → verifyIntegrity catches it
    const target = repo.findById('ops_sta_synth_01')!;
    repo.save({
      ...target,
      name: 'TAMPERED STATION NAME',
    } as typeof target);
    const check = service.verifyIntegrity(checker, 'ops_sta_synth_01', 'corr-tamper');
    assert.equal(check.intact, false);
    assert.equal(check.tamperDetected, true);
  });

  it('neutralizes formula injection in CSV export and rejects unknown fields via strict schema', () => {
    const { service } = setupHarness();
    const admin = makePrincipal('u_admin', 'system_administrator');

    const created = service.create(
      admin,
      'cost_center',
      {
        code: 'CC-CSV-SAFE',
        name: '=CMD|"/C calc"!A0',
        budgetCategory: 'operational_support',
        fiscalScopeNote: 'Formula injection test',
        sourceReferenceNote: 'Synthetic CSV safety check',
      },
      'corr-csv-create'
    );
    assert.ok(created.recordId);

    const csv = service.exportCsv(admin, { domain: 'cost_center' }, 'corr-csv-exp');
    assert.equal(csv.includes('"\'=CMD|'), true);

    assert.throws(
      () =>
        service.create(
          admin,
          'cost_center',
          {
            code: 'CC-STRICT-01',
            name: 'Strict test',
            budgetCategory: 'maintenance',
            fiscalScopeNote: 'Strict',
            sourceReferenceNote: 'Strict test',
            unexpectedField: 'injected',
          },
          'corr-strict'
        ),
      ZodError
    );
  });

  it('serves isolated Express router endpoints over HTTP with auth & error handling', async () => {
    const { service } = setupHarness();
    const app = express();
    app.use(express.json());
    const authMock = (req: Request, res: Response, next: NextFunction) => {
      const roleHeader = req.header('x-test-role');
      if (!roleHeader) {
        res.status(401).json({ error: { code: 'UNAUTHENTICATED' } });
        return;
      }
      req.principal = makePrincipal(
        req.header('x-test-uid') || 'u_http',
        roleHeader as RoleCode,
        (req.header('x-test-scope') || 'CGK').split(',')
      );
      req.correlationId = 'corr-http';
      next();
    };

    app.use('/api/ops-master', createOpsMasterDataRoutes(service, authMock));
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR' } });
        return;
      }
      res.status(500).json({ error: { code: 'INTERNAL' } });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}/api/ops-master`;

    try {
      // Unauthenticated blocked
      const unauth = await fetch(base);
      assert.equal(unauth.status, 401);

      // Meta exposes passive ports & excluded AEP domains
      const metaRes = await fetch(`${base}/meta`, {
        headers: { 'x-test-role': 'operational_officer' },
      });
      assert.equal(metaRes.status, 200);
      const meta = (await metaRes.json()) as {
        domains: string[];
        excludedAepDomains: string[];
      };
      assert.equal(meta.domains.length, 6);
      assert.equal(meta.excludedAepDomains.length, 10);

      // CSV export has nosniff header
      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvBody = await csvRes.text();
      assert.equal(csvBody.includes('STA-SYNTH-CMD'), false); // L3 hidden from auditor

      // Verify SHA-256 endpoint works
      const verRes = await fetch(`${base}/ops_sta_synth_01/verify`, {
        headers: { 'x-test-role': 'department_head' },
      });
      assert.equal(verRes.status, 200);
      const verJson = (await verRes.json()) as { intact: boolean };
      assert.equal(verJson.intact, true);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
