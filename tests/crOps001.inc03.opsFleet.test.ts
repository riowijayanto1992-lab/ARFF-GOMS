/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Comprehensive Unit, Security, Read-Only Inc. 01–02 Integration, Bay Slot Conflict,
 * Monotonic Meter & Status Guards, Defect Auto-Downgrade & SoD Verification,
 * Immutability/Versioning/Rollback, Future Inc. 04–06 Passive Contracts & HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc03.opsFleet.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_FLEET_PASSIVE_PORTS,
  OPS_FLEET_RBAC_MATRIX,
  hasOpsFleetCapability,
} from '../shared/opsFleet.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { InMemoryOpsFleetRepository } from '../server/services/ops/opsFleetRepository.ts';
import { OpsFleetService } from '../server/services/ops/opsFleetService.ts';
import { createOpsFleetRoutes } from '../server/routes/opsFleetRoutes.ts';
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
  const repo = new InMemoryOpsFleetRepository();
  const service = new OpsFleetService(audit, masterData, personnel, {
    repository: repo,
    seedSynthetic: true,
  });
  return { store, audit, masterData, personnel, repo, service };
}

describe('CR-OPS-001 Inc. 03 — Vehicle & Fleet Management', () => {
  it('integrates read-only with Inc. 01–02 without mutating them and blocks invalid references', () => {
    const { masterData, personnel, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    const beforeSt = masterData.list(head, { domain: 'station' }, 'c1').map((s) => s.snapshotSha256);
    const beforePr = personnel.listProfiles(head, 'c2').map((p) => p.snapshotSha256);

    const refs = service.getReadOnlyReferences(head, 'c-refs');
    assert.equal(refs.stations.length, 2);
    assert.equal(refs.vehicleTypes.length, 2);
    assert.equal(refs.personnelProfiles.length, 6);

    // Invalid station rejected
    assert.throws(
      () =>
        service.createVehicle(
          sup,
          {
            callSign: 'SYN-BAD-01',
            assetCode: 'AST-BAD-01',
            vehicleTypeCode: 'VHT-FOAM-TENDER',
            stationCode: 'STA-UNKNOWN',
            baySlot: 'BAY-X-01',
            vehicleNote: 'Bad station test',
          },
          'c-bad-st'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_STATION_REFERENCE'
    );

    // Invalid personnel reference rejected
    assert.throws(
      () =>
        service.createVehicle(
          sup,
          {
            callSign: 'SYN-BAD-02',
            assetCode: 'AST-BAD-02',
            vehicleTypeCode: 'VHT-FOAM-TENDER',
            stationCode: 'STA-SYNTH-MAIN',
            baySlot: 'BAY-X-02',
            assignedPersonnelId: 'per_does_not_exist',
            vehicleNote: 'Bad personnel test',
          },
          'c-bad-per'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_PERSONNEL_REFERENCE'
    );

    assert.deepEqual(
      masterData.list(head, { domain: 'station' }, 'c3').map((s) => s.snapshotSha256),
      beforeSt
    );
    assert.deepEqual(
      personnel.listProfiles(head, 'c4').map((p) => p.snapshotSha256),
      beforePr
    );
  });

  it('never uses documents.delete proxy and enforces RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_FLEET_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsFleetCapability(officer, 'ops.fleet.usage_log'), true);
    assert.equal(hasOpsFleetCapability(officer, 'ops.fleet.defect_report'), true);
    assert.equal(hasOpsFleetCapability(officer, 'ops.fleet.approve'), false);
    assert.equal(hasOpsFleetCapability(officer, 'ops.fleet.defect_verify'), false);

    // L3 vehicle hidden from officer
    assert.equal(
      service.listVehicles(officer, {}, 'c-off').some((v) => v.recordId === 'veh_synth_04'),
      false
    );
    assert.throws(
      () => service.getVehicleById(officer, 'veh_synth_04', 'c-off-l3'),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_ACCESS_DENIED'
    );

    assert.equal(
      service.listVehicles(headCgk, {}, 'c-head').some((v) => v.recordId === 'veh_synth_04'),
      true
    );

    // Airport scope isolated fail-closed
    assert.equal(service.listVehicles(headSub, {}, 'c-sub').length, 0);
    assert.throws(
      () => service.getVehicleById(headSub, 'veh_synth_01', 'c-sub-get'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('blocks non-SYNTHETIC claims and detects bay-slot assignment conflicts', () => {
    const { service } = setupHarness();
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    assert.throws(
      () =>
        service.createVehicle(
          sup,
          {
            callSign: 'SYN-REAL-01',
            assetCode: 'AST-REAL-01',
            vehicleTypeCode: 'VHT-FOAM-TENDER',
            stationCode: 'STA-SYNTH-MAIN',
            baySlot: 'BAY-NEW-99',
            vehicleNote: 'Attempt official claim',
            isOfficialCgkData: true,
          },
          'c-off-data'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

    // BAY-SYN-01 already occupied by veh_synth_01 at STA-SYNTH-MAIN
    assert.throws(
      () =>
        service.createVehicle(
          sup,
          {
            callSign: 'SYN-CLASH-01',
            assetCode: 'AST-CLASH-01',
            vehicleTypeCode: 'VHT-RIV-GEN',
            stationCode: 'STA-SYNTH-MAIN',
            baySlot: 'BAY-SYN-01',
            vehicleNote: 'Duplicate bay slot test',
          },
          'c-slot-clash'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'STATION_SLOT_CONFLICT'
    );
  });

  it('validates monotonic odometer/engine hours and blocks operational runs on unserviceable vehicles', () => {
    const { service } = setupHarness();
    const officer = makePrincipal('u_off', 'operational_officer');

    // Operational run on unserviceable veh_synth_02 blocked
    assert.throws(
      () =>
        service.recordUsage(
          officer,
          {
            vehicleRecordId: 'veh_synth_02',
            purpose: 'operational_run',
            odometerEndKm: 2460,
            engineHoursEnd: 312,
            fuelLevelAfterPercent: 55,
            note: 'Should be blocked',
          },
          'c-uos-run'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'VEHICLE_UNAVAILABLE_FOR_USAGE'
    );

    // Meter regression blocked on veh_synth_01 (currently 1000 km / 120 h)
    assert.throws(
      () =>
        service.recordUsage(
          officer,
          {
            vehicleRecordId: 'veh_synth_01',
            purpose: 'operational_run',
            odometerEndKm: 995,
            engineHoursEnd: 121,
            fuelLevelAfterPercent: 80,
            note: 'Regression attempt',
          },
          'c-odo-reg'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'USAGE_METER_REGRESSION'
    );

    // Valid operational run succeeds while keeping immutable config SHA-256 intact!
    const head = makePrincipal('u_head', 'department_head');
    const hashBefore = service.getVehicleById(head, 'veh_synth_01', 'c-hb').snapshotSha256;
    const log = service.recordUsage(
      officer,
      {
        vehicleRecordId: 'veh_synth_01',
        purpose: 'operational_run',
        odometerEndKm: 1025,
        engineHoursEnd: 123,
        fuelAddedLiters: 20,
        fuelLevelAfterPercent: 88,
        note: 'Valid synthetic run',
      },
      'c-run-ok'
    );
    assert.equal(log.odometerStartKm, 1000);
    assert.equal(log.odometerEndKm, 1025);
    assert.equal(service.verifyVehicleIntegrity(head, 'veh_synth_01', 'c-ver').intact, true);
    assert.equal(service.getVehicleById(head, 'veh_synth_01', 'c-ha').snapshotSha256, hashBefore);
  });

  it('auto-downgrades vehicle on critical defect and enforces SoD on verification closure', () => {
    const { service } = setupHarness();
    const reporter = makePrincipal('u_rep', 'arff_supervisor');
    const reporterAsHead = makePrincipal('u_rep', 'department_head');
    const verifier = makePrincipal('u_ver', 'department_head');

    const defect = service.reportDefect(
      reporter,
      {
        vehicleRecordId: 'veh_synth_01',
        severity: 'critical',
        summary: 'Simulasi kegagalan tekanan pompa sintetis.',
      },
      'c-def-crit'
    );
    assert.equal(defect.triggersCategoryReview, true);
    assert.equal(defect.resultingVehicleStatus, 'unserviceable');
    assert.equal(
      service.getVehicleById(verifier, 'veh_synth_01', 'c-v-down').operationalStatus,
      'unserviceable'
    );

    service.submitDefectForVerification(reporter, defect.defectId, 'c-def-sub');

    // Reporter cannot self-verify
    assert.throws(
      () =>
        service.verifyAndCloseDefect(
          reporterAsHead,
          defect.defectId,
          { restoreStatus: 'serviceable', comment: 'Self verify attempt' },
          'c-def-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    // Independent verifier resolves & restores serviceability
    const resolved = service.verifyAndCloseDefect(
      verifier,
      defect.defectId,
      { restoreStatus: 'serviceable', comment: 'Verifikasi RTS sintetis selesai.' },
      'c-def-ok'
    );
    assert.equal(resolved.status, 'resolved');
    assert.equal(
      service.getVehicleById(verifier, 'veh_synth_01', 'c-v-up').operationalStatus,
      'serviceable'
    );
  });

  it('enforces maker-checker SoD, immutable approved config, versioning, rollback & tamper detection', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createVehicle(
      maker,
      {
        callSign: 'SYN-LIFE-01',
        assetCode: 'AST-LIFE-01',
        vehicleTypeCode: 'VHT-RIV-GEN',
        stationCode: 'STA-SYNTH-MAIN',
        baySlot: 'BAY-LIFE-01',
        vehicleNote: 'Konfigurasi awal v1',
      },
      'c-l-v1'
    );
    service.submitVehicleForReview(maker, v1.recordId, 'c-l-sub');

    assert.throws(
      () =>
        service.decideVehicleReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve' },
          'c-l-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideVehicleReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disetujui independen.' },
      'c-l-app'
    );
    assert.equal(v1App.approvalStatus, 'approved');
    assert.throws(
      () => service.updateVehicleDraft(maker, v1.recordId, { vehicleNote: 'Mutate' }, 'c-imm'),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    const v2 = service.createVehicleRevision(maker, v1.recordId, 'c-l-v2');
    assert.equal(v2.version, 2);
    assert.equal(service.verifyVehicleIntegrity(checker, v1.recordId, 'c-l-ver').intact, true);

    service.updateVehicleDraft(maker, v2.recordId, { vehicleNote: 'Konfigurasi revisi v2' }, 'c-l-upd');
    const v3 = service.rollbackVehicleToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan ke baseline v1',
      'c-l-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.vehicleNote, 'Konfigurasi awal v1');

    // Direct tamper in repo caught by verifyVehicleIntegrity
    const raw = repo.findVehicleById(v1.recordId)!;
    repo.saveVehicle({ ...raw, vehicleNote: 'TAMPERED_DIRECTLY' });
    assert.equal(
      service.verifyVehicleIntegrity(checker, v1.recordId, 'c-tamper').tamperDetected,
      true
    );
  });

  it('rolls back repository atomically when mandatory audit write fails', () => {
    const { store, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');
    const before = service.listVehicles(head, { includeHistorical: true }, 'c-b').length;

    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.createVehicle(
          maker,
          {
            callSign: 'SYN-AUD-FAIL',
            assetCode: 'AST-AUD-FAIL',
            vehicleTypeCode: 'VHT-RIV-GEN',
            stationCode: 'STA-SYNTH-MAIN',
            baySlot: 'BAY-AUD-99',
            vehicleNote: 'Rollback audit test',
          },
          'c-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    assert.equal(service.listVehicles(head, { includeHistorical: true }, 'c-a').length, before);
  });

  it('exposes passive Inc. 04–06 contracts and never claims RFF category compliance', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const meta = service.getMeta();
    assert.equal(meta.rffCategoryEvaluationState, 'PENDING_REGULATORY_BASELINE');
    assert.equal(meta.futureContracts.inc04.status, 'CONTRACT_ONLY_NOT_IMPLEMENTED');
    assert.equal(meta.futureContracts.inc05.status, 'CONTRACT_ONLY_NOT_IMPLEMENTED');
    assert.equal(meta.futureContracts.inc06.status, 'CONTRACT_ONLY_NOT_IMPLEMENTED');
    assert.equal(OPS_FLEET_PASSIVE_PORTS.length, 5);
    assert.ok(OPS_FLEET_PASSIVE_PORTS.every((p) => p.networkCallsAllowed === false));

    const dash = service.getReadinessDashboard(head, 'c-dash');
    assert.equal(dash.rffCategoryEvaluationState, 'PENDING_REGULATORY_BASELINE');
    assert.equal(dash.isActualCompliance, false);
    assert.equal(dash.capacityVerificationPendingCount, 4);
  });

  it('serves isolated Express router endpoints with auth, strict Zod & safe CSV nosniff', async () => {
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
    app.use('/api/ops-fleet', createOpsFleetRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-fleet`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const badRes = await fetch(`${base}/vehicles`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'arff_supervisor',
        },
        body: JSON.stringify({
          callSign: 'SYN-STRICT',
          assetCode: 'AST-STRICT',
          vehicleTypeCode: 'VHT-RIV-GEN',
          stationCode: 'STA-SYNTH-MAIN',
          baySlot: 'BAY-STR-01',
          vehicleNote: 'Strict schema test',
          unexpected: 'injected',
        }),
      });
      assert.equal(badRes.status, 400);

      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await csvRes.text();
      assert.equal(csvText.includes('SYN-FLT-04'), false); // L3 hidden from auditor
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
