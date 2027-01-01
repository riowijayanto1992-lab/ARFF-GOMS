/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Comprehensive Unit, Security, Read-Only Inc. 01–06 Integration,
 * INDETERMINATE Non-Override Guard, Daily/Monthly/Annual Report Snapshots,
 * Immutable Approved Reports + Versioning + Rollback + SHA-256 Tamper Check,
 * Shift Handover/Takeover SoD, Deviation Verification SoD,
 * Printable Report Projection, Atomic Audit Rollback, & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc07.opsReporting.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_REPORTING_PASSIVE_PORTS,
  OPS_REPORTING_RBAC_MATRIX,
  hasOpsReportingCapability,
} from '../shared/opsReporting.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { OpsFleetService } from '../server/services/ops/opsFleetService.ts';
import { OpsEquipmentAgentService } from '../server/services/ops/opsEquipmentAgentService.ts';
import { OpsMaintenanceService } from '../server/services/ops/opsMaintenanceService.ts';
import { OpsReadinessService } from '../server/services/ops/opsReadinessService.ts';
import { InMemoryOpsReportingRepository } from '../server/services/ops/opsReportingRepository.ts';
import { OpsReportingService } from '../server/services/ops/opsReportingService.ts';
import { createOpsReportingRoutes } from '../server/routes/opsReportingRoutes.ts';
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
  const masterData = new OpsMasterDataService(audit, { seedSynthetic: true });
  const personnel = new OpsPersonnelService(audit, masterData, { seedSynthetic: true });
  const fleet = new OpsFleetService(audit, masterData, personnel, { seedSynthetic: true });
  const equipmentAgent = new OpsEquipmentAgentService(audit, masterData, personnel, fleet, {
    seedSynthetic: true,
    referenceDate: '2026-12-30',
  });
  const maintenance = new OpsMaintenanceService(audit, masterData, personnel, fleet, equipmentAgent, {
    seedSynthetic: true,
    referenceDate: '2026-12-30',
  });
  const readiness = new OpsReadinessService(
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    { seedSynthetic: true, referenceDate: '2026-12-30' }
  );
  const repo = new InMemoryOpsReportingRepository();
  const service = new OpsReportingService(
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    readiness,
    { repository: repo, seedSynthetic: true, referenceDate: '2026-12-30' }
  );
  return {
    store,
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    readiness,
    repo,
    service,
  };
}

describe('CR-OPS-001 Inc. 07 — Operational Activity & Daily Reporting', () => {
  it('integrates Inc. 01–06 read-only without mutating sources and inherits INDETERMINATE verbatim', () => {
    const { personnel, fleet, equipmentAgent, maintenance, readiness, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const beforeProfiles = personnel.listProfiles(head, 'b1');
    const beforeVehicles = fleet.listVehicles(head, {}, 'b2');
    const beforeEquipment = equipmentAgent.listEquipment(head, {}, 'b3');
    const beforeDefects = maintenance.listFederatedDefects(head, 'b4');
    const beforeReadiness = readiness.getDashboard(head, 'b5');

    const dash = service.getDashboard(head, 'c-dash');
    assert.equal(dash.inheritedReadinessStatus, 'INDETERMINATE');
    assert.equal(dash.inheritedReadinessReasonCode, 'PENDING_REGULATORY_BASELINE');
    assert.equal(dash.isOfficialCgkData, false);
    assert.equal(dash.isActualCompliance, false);
    assert.equal(service.getMeta().canOverrideReadinessStatus, false);
    assert.equal(service.getMeta().defectRegisterDuplicated, false);

    // Sources untouched
    assert.deepEqual(personnel.listProfiles(head, 'a1'), beforeProfiles);
    assert.deepEqual(fleet.listVehicles(head, {}, 'a2'), beforeVehicles);
    assert.deepEqual(equipmentAgent.listEquipment(head, {}, 'a3'), beforeEquipment);
    assert.deepEqual(maintenance.listFederatedDefects(head, 'a4'), beforeDefects);
    assert.equal(readiness.getDashboard(head, 'a5').latestRegulatoryStatus, beforeReadiness.latestRegulatoryStatus);
  });

  it('strictly blocks upgrading INDETERMINATE to READY via report or handover and blocks official CGK claims', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');

    assert.throws(
      () =>
        service.createReport(
          maker,
          {
            reportCode: 'RPT-OVR-01',
            title: 'Attempt to force READY',
            reportPeriodType: 'daily',
            reportKind: 'consolidated_period',
            periodKey: '2026-12-30',
            narrativeNote: 'Attempt overriding INDETERMINATE to READY',
            claimedReadinessStatus: 'READY',
          },
          'c-ovr-rpt'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INDETERMINATE_OVERRIDE_FORBIDDEN'
    );

    assert.throws(
      () =>
        service.createHandover(
          maker,
          {
            handoverCode: 'HND-OVR-01',
            handoverDate: '2026-12-30',
            stationCode: 'STA-SYNTH-MAIN',
            outgoingShiftCode: 'PAGI',
            incomingShiftCode: 'SIANG',
            outgoingSummary: 'Attempt overriding readiness on handover',
            claimedReadinessStatus: 'READY',
          },
          'c-ovr-hnd'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INDETERMINATE_OVERRIDE_FORBIDDEN'
    );

    assert.throws(
      () =>
        service.addLogbookEntry(
          maker,
          {
            entryCode: 'LOG-OFF-01',
            logDate: '2026-12-30',
            logTime: '09:00',
            stationCode: 'STA-SYNTH-MAIN',
            shiftCode: 'PAGI',
            category: 'station_routine',
            summary: 'Claiming official CGK activity log',
            isOfficialCgkData: true,
          },
          'c-off'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
  });

  it('never uses documents.delete proxy and enforces RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_REPORTING_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsReportingCapability(officer, 'ops.reporting.log_write'), true);
    assert.equal(hasOpsReportingCapability(officer, 'ops.reporting.report_approve'), false);

    // L3 logbook entry hidden from officer
    assert.equal(
      service.listLogbook(officer, 'c-off').some((l) => l.entryId === 'log_synth_l3'),
      false
    );
    assert.equal(
      service.listLogbook(headCgk, 'c-head').some((l) => l.entryId === 'log_synth_l3'),
      true
    );

    // Airport scope fail-closed
    assert.equal(service.listReports(headSub, {}, 'c-sub').length, 0);
    assert.throws(
      () => service.getPrintableReport(headSub, 'rpt_synth_daily_01', 'c-sub-prn'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('creates daily, monthly & annual snapshots carrying full read-only traceability and anti-double-counting metrics', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');

    for (const [periodType, periodKey, code] of [
      ['daily', '2026-12-30', 'RPT-SYN-D-02'],
      ['monthly', '2026-12', 'RPT-SYN-M-01'],
      ['annual', '2026', 'RPT-SYN-Y-01'],
    ] as const) {
      const rpt = service.createReport(
        maker,
        {
          reportCode: code,
          title: `Laporan ${periodType} sintetis`,
          reportPeriodType: periodType,
          reportKind: 'consolidated_period',
          periodKey,
          narrativeNote: `Narasi placeholder ${periodType}.`,
        },
        `c-${periodType}`
      );
      assert.equal(rpt.readinessStatusCarriedOver, 'INDETERMINATE');
      assert.equal(rpt.snapshot.inc06AssessmentReasonCode, 'PENDING_REGULATORY_BASELINE');
      assert.ok(rpt.snapshot.equipmentAgentSummary.doubleCountingPreventedCount >= 1);
      assert.ok(rpt.snapshot.logbookEntryIds.includes('log_synth_01'));
    }
  });

  it('enforces maker-checker SoD, immutable approved reports, v+1 correction, rollback & SHA-256 tamper check', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createReport(
      maker,
      {
        reportCode: 'RPT-LIFE-01',
        title: 'Laporan Awal v1',
        reportPeriodType: 'daily',
        reportKind: 'station_activity',
        periodKey: '2026-12-30',
        stationCode: 'STA-SYNTH-MAIN',
        narrativeNote: 'Catatan awal laporan sintetis.',
      },
      'c-v1'
    );
    service.submitReportForReview(maker, v1.recordId, 'c-sub');

    assert.throws(
      () =>
        service.decideReportReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'c-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideReportReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disahkan independen.' },
      'c-app'
    );
    assert.equal(v1App.approvalStatus, 'approved');
    assert.ok(v1App.snapshotSha256);

    assert.throws(
      () => service.updateReportDraft(maker, v1.recordId, { title: 'Mutate approved' }, 'c-imm'),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    const v2 = service.createReportRevision(maker, v1.recordId, 'c-v2');
    service.updateReportDraft(maker, v2.recordId, { title: 'Koreksi Laporan v2' }, 'c-upd');
    const v3 = service.rollbackReportToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan ke v1',
      'c-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.title, 'Laporan Awal v1');

    const raw = repo.findReportById(v1.recordId)!;
    repo.saveReport({ ...raw, title: 'TAMPERED_REPORT' });
    assert.equal(
      service.verifyReportIntegrity(checker, v1.recordId, 'c-tamper').tamperDetected,
      true
    );
  });

  it('enforces SoD and immutability on shift handover/takeover', () => {
    const { service } = setupHarness();
    const outgoing = makePrincipal('usr_synth_maker', 'arff_supervisor');
    const incoming = makePrincipal('usr_synth_incoming', 'arff_supervisor');

    assert.throws(
      () =>
        service.respondHandover(
          outgoing,
          'hnd_synth_01',
          { decision: 'accepted', comment: 'Self accept attempt' },
          'c-hnd-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const accepted = service.respondHandover(
      incoming,
      'hnd_synth_01',
      { decision: 'accepted', comment: 'Diterima oleh shift siang.' },
      'c-hnd-ok'
    );
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.inheritedReadinessStatus, 'INDETERMINATE');
    assert.ok(accepted.snapshotSha256);

    assert.throws(
      () =>
        service.respondHandover(
          incoming,
          'hnd_synth_01',
          { decision: 'rejected', comment: 'Mutate accepted handover' },
          'c-hnd-imm'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );
  });

  it('enforces SoD on operational deviation close verification', () => {
    const { service } = setupHarness();
    const reporterHead = makePrincipal('u_rep', 'department_head');
    const safety = makePrincipal('u_safety', 'safety_risk_officer');

    const dev = service.reportDeviation(
      reporterHead,
      {
        deviationCode: 'DEV-SOD-01',
        stationCode: 'STA-SYNTH-MAIN',
        occurredDate: '2026-12-30',
        severity: 'high',
        summary: 'Simulasi deviasi untuk pengujian SoD.',
        linkedSourceModule: 'INC05_MAINTENANCE',
        linkedSourceRecordId: 'wo_synth_01',
      },
      'c-dev'
    );

    assert.throws(
      () =>
        service.verifyDeviation(
          reporterHead,
          dev.deviationId,
          { decision: 'closed_verified', comment: 'Self close attempt' },
          'c-dev-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const closed = service.verifyDeviation(
      safety,
      dev.deviationId,
      { decision: 'closed_verified', comment: 'Diverifikasi independen.' },
      'c-dev-ok'
    );
    assert.equal(closed.status, 'closed_verified');
  });

  it('rolls back repository atomically on mandatory audit failure and preserves passive ports', () => {
    const { store, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');

    assert.ok(OPS_REPORTING_PASSIVE_PORTS.every((p) => p.networkCallsAllowed === false));
    const before = service.listLogbook(head, 'c-b').length;
    store.faults.failNextAuditWrite = true;

    assert.throws(
      () =>
        service.addLogbookEntry(
          maker,
          {
            entryCode: 'LOG-AUD-FAIL',
            logDate: '2026-12-30',
            logTime: '10:00',
            stationCode: 'STA-SYNTH-MAIN',
            shiftCode: 'PAGI',
            category: 'station_routine',
            summary: 'Audit rollback test logbook entry',
          },
          'c-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    assert.equal(service.listLogbook(head, 'c-a').length, before);
  });

  it('serves isolated Express router endpoints with auth, strict Zod, printable view & safe CSV nosniff', async () => {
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
    app.use('/api/ops-reporting', createOpsReportingRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-reporting`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const badRes = await fetch(`${base}/reports`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-role': 'arff_supervisor' },
        body: JSON.stringify({
          reportCode: 'RPT-STRICT',
          title: 'Strict Zod validation',
          reportPeriodType: 'daily',
          reportKind: 'station_activity',
          periodKey: '2026-12-30',
          narrativeNote: 'Reject unknown field test',
          unexpectedField: 'blocked',
        }),
      });
      assert.equal(badRes.status, 400);

      const prnRes = await fetch(`${base}/reports/rpt_synth_daily_01/printable`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(prnRes.status, 200);
      const prnBody = (await prnRes.json()) as { readinessStatusCarriedOver: string };
      assert.equal(prnBody.readinessStatusCarriedOver, 'INDETERMINATE');

      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await csvRes.text();
      assert.equal(csvText.includes('LOG-SYN-L3'), false); // L3 hidden from auditor
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
