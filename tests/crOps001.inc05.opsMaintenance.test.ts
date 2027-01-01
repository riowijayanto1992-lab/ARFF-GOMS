/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Comprehensive Unit, Security, Read-Only Inc. 01–04 Integration,
 * Zero-Duplication Federated Defect View, Single Consistent Asset Status Reconciliation,
 * Independent Return-to-Service (RTS) SoD & Open-Blocker Gates,
 * Schedule Immutability/Versioning/Rollback/SHA-256, Atomic Audit Rollback,
 * & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc05.opsMaintenance.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_MAINTENANCE_PASSIVE_PORTS,
  OPS_MAINTENANCE_RBAC_MATRIX,
  hasOpsMaintenanceCapability,
} from '../shared/opsMaintenance.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { OpsFleetService } from '../server/services/ops/opsFleetService.ts';
import { OpsEquipmentAgentService } from '../server/services/ops/opsEquipmentAgentService.ts';
import { InMemoryOpsMaintenanceRepository } from '../server/services/ops/opsMaintenanceRepository.ts';
import { OpsMaintenanceService } from '../server/services/ops/opsMaintenanceService.ts';
import { createOpsMaintenanceRoutes } from '../server/routes/opsMaintenanceRoutes.ts';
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
  const repo = new InMemoryOpsMaintenanceRepository();
  const service = new OpsMaintenanceService(audit, masterData, personnel, fleet, equipmentAgent, {
    repository: repo,
    seedSynthetic: true,
    referenceDate: '2026-12-30',
  });
  return { store, audit, masterData, personnel, fleet, equipmentAgent, repo, service };
}

describe('CR-OPS-001 Inc. 05 — Inspection & Maintenance Management', () => {
  it('federates Inc. 03–04 defects read-only with zero duplication and without mutating sources', () => {
    const { fleet, equipmentAgent, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const beforeFleetDef = fleet.listDefects(head, undefined, 'c1');
    const beforeEqDef = equipmentAgent.listDefects(head, undefined, 'c2');

    const fed = service.listFederatedDefects(head, 'c-fed');
    assert.equal(fed.length, beforeFleetDef.length + beforeEqDef.length);
    assert.equal(service.getMeta().defectRegisterDuplicated, false);

    const fleetEntry = fed.find((d) => d.sourceModule === 'INC03_FLEET' && d.sourceDefectId === 'def_synth_01');
    const eqEntry = fed.find((d) => d.sourceModule === 'INC04_EQUIPMENT' && d.sourceDefectId === 'edf_synth_01');
    assert.ok(fleetEntry?.linkedWorkOrderIds.includes('wo_synth_01'));
    assert.ok(eqEntry?.linkedWorkOrderIds.includes('wo_synth_02'));

    assert.deepEqual(fleet.listDefects(head, undefined, 'c3'), beforeFleetDef);
    assert.deepEqual(equipmentAgent.listDefects(head, undefined, 'c4'), beforeEqDef);
  });

  it('never uses documents.delete proxy and enforces RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_MAINTENANCE_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsMaintenanceCapability(officer, 'ops.maintenance.inspect'), true);
    assert.equal(hasOpsMaintenanceCapability(officer, 'ops.maintenance.work_order_manage'), true);
    assert.equal(hasOpsMaintenanceCapability(officer, 'ops.maintenance.rts_approve'), false);

    // L3 schedule hidden from officer
    assert.equal(
      service.listSchedules(officer, {}, 'c-off').some((s) => s.recordId === 'sch_synth_03'),
      false
    );
    assert.equal(
      service.listSchedules(headCgk, {}, 'c-head').some((s) => s.recordId === 'sch_synth_03'),
      true
    );

    // Airport scope fail-closed
    assert.equal(service.listWorkOrders(headSub, 'c-sub').length, 0);
    assert.throws(
      () =>
        service.decideRtsVerification(
          headSub,
          'rts_synth_01',
          { decision: 'rejected_keep_oos', comment: 'Out of scope' },
          'c-sub-rts'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('computes a single consistent asset status holding assets in held_pending_rts / quarantined_blocked', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const tech = makePrincipal('u_tech', 'arff_supervisor');

    const before = service.getUnifiedAssetStatuses(head, 'c-b');
    const flt02 = before.find((a) => a.assetRecordId === 'veh_synth_02');
    const rsc01 = before.find((a) => a.assetRecordId === 'eqp_synth_03');
    assert.equal(flt02?.unifiedState, 'held_pending_rts');
    assert.equal(flt02?.readyForOperationalDeployment, false);
    assert.equal(rsc01?.unifiedState, 'quarantined_blocked');
    assert.equal(rsc01?.readyForOperationalDeployment, false);

    // Failed daily inspection on previously serviceable veh_synth_01 flips unified status to OOS
    service.recordInspection(
      tech,
      {
        inspectionType: 'daily',
        assetKind: 'vehicle',
        assetRecordId: 'veh_synth_01',
        inspectedDate: '2026-12-30',
        checklistItems: [
          { itemCode: 'CHK-01', label: 'Uji Visual Sintetis', result: 'finding', note: 'Temuan simulasi' },
        ],
        outcome: 'fail_blocks_service',
        note: 'Gagal inspeksi harian sintetis.',
      },
      'c-fail-ins'
    );

    const after = service
      .getUnifiedAssetStatuses(head, 'c-a')
      .find((a) => a.assetRecordId === 'veh_synth_01');
    assert.equal(after?.unifiedState, 'in_maintenance_oos');
    assert.equal(after?.readyForOperationalDeployment, false);
  });

  it('never restores SERVICEABLE without independent RTS verification and blocks approval on open defects/failed tests', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const tech = makePrincipal('u_tech', 'operational_officer');
    const techAsHead = makePrincipal('u_tech', 'department_head');
    const safety = makePrincipal('u_safety', 'safety_risk_officer');

    // Open corrective WO on veh_synth_01 (clean asset) -> submit RTS -> asset held_pending_rts
    const wo = service.createWorkOrder(
      maker,
      {
        workOrderCode: 'WO-SYN-RTS-01',
        maintenanceKind: 'corrective',
        priority: 'medium',
        assetKind: 'vehicle',
        assetRecordId: 'veh_synth_01',
        summary: 'Perbaikan rutin simulasi pada veh_synth_01.',
      },
      'c-wo-add'
    );
    service.advanceWorkOrderStatus(tech, wo.workOrderId, { targetStatus: 'in_progress' }, 'c-wo-ip');
    const { rts } = service.submitWorkOrderForRts(
      tech,
      wo.workOrderId,
      {
        completionNote: 'Perbaikan selesai secara fisik.',
        requestNote: 'Mohon verifikasi independen RTS.',
      },
      'c-wo-rts'
    );

    // Asset MUST NOT be serviceable before independent verification!
    const held = service
      .getUnifiedAssetStatuses(safety, 'c-held')
      .find((a) => a.assetRecordId === 'veh_synth_01');
    assert.equal(held?.unifiedState, 'held_pending_rts');
    assert.equal(held?.readyForOperationalDeployment, false);

    // Same user (tech / requester) cannot self-approve RTS
    assert.throws(
      () =>
        service.decideRtsVerification(
          techAsHead,
          rts.rtsId,
          { decision: 'approved_rts', restoreTargetStatus: 'serviceable', comment: 'Self approve' },
          'c-rts-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    // Seeded rts_synth_01 on veh_synth_02 is blocked by open critical defect def_synth_01 in Inc. 03!
    assert.throws(
      () =>
        service.decideRtsVerification(
          safety,
          'rts_synth_01',
          { decision: 'approved_rts', restoreTargetStatus: 'serviceable', comment: 'Try bypass open defect' },
          'c-rts-blk'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST'
    );

    // Independent safety officer approves clean RTS -> WO closed & downtime ended
    const approved = service.decideRtsVerification(
      safety,
      rts.rtsId,
      { decision: 'approved_rts', restoreTargetStatus: 'serviceable', comment: 'Diverifikasi independen.' },
      'c-rts-ok'
    );
    assert.equal(approved.decision, 'approved_rts');
    const afterAsset = service
      .getUnifiedAssetStatuses(safety, 'c-after-ok')
      .find((a) => a.assetRecordId === 'veh_synth_01');
    assert.equal(afterAsset?.unifiedState, 'serviceable');
    assert.equal(afterAsset?.readyForOperationalDeployment, true);
  });

  it('blocks RTS approval when a failed functional test remains on the asset', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const safety = makePrincipal('u_safety', 'safety_risk_officer');

    const wo = service.createWorkOrder(
      maker,
      {
        workOrderCode: 'WO-SYN-FT-01',
        maintenanceKind: 'corrective',
        priority: 'high',
        assetKind: 'equipment',
        assetRecordId: 'eqp_synth_01',
        summary: 'Perbaikan SCBA sintetis dengan uji fungsi gagal.',
      },
      'c-ft-wo'
    );
    service.recordFunctionalTest(
      maker,
      {
        testKind: 'calibration',
        assetKind: 'equipment',
        assetRecordId: 'eqp_synth_01',
        performedDate: '2026-12-30',
        outcome: 'fail',
        measurementNote: 'Simulasi deviasi kalibrasi.',
        linkedWorkOrderId: wo.workOrderId,
      },
      'c-ft-fail'
    );
    service.advanceWorkOrderStatus(maker, wo.workOrderId, { targetStatus: 'in_progress' }, 'c-ft-ip');
    const { rts } = service.submitWorkOrderForRts(
      maker,
      wo.workOrderId,
      { completionNote: 'Selesai', requestNote: 'Ajukan RTS' },
      'c-ft-rts'
    );

    assert.throws(
      () =>
        service.decideRtsVerification(
          safety,
          rts.rtsId,
          { decision: 'approved_rts', restoreTargetStatus: 'serviceable', comment: 'Should block' },
          'c-ft-blk'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RTS_BLOCKED_BY_OPEN_DEFECT_OR_TEST'
    );
  });

  it('enforces maker-checker SoD, immutable approved schedule, versioning, rollback & SHA-256 tamper check', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createSchedule(
      maker,
      {
        scheduleCode: 'SCH-LIFE-01',
        title: 'Jadwal Awal v1',
        assetKind: 'vehicle',
        assetRecordId: 'veh_synth_01',
        officialIntervalDays: null,
      },
      'c-s-v1'
    );
    assert.equal(v1.officialIntervalDays, null);
    service.submitScheduleForReview(maker, v1.recordId, 'c-s-sub');

    assert.throws(
      () =>
        service.decideScheduleReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve' },
          'c-s-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideScheduleReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disetujui independen.' },
      'c-s-app'
    );
    assert.equal(v1App.approvalStatus, 'approved');
    assert.throws(
      () => service.updateScheduleDraft(maker, v1.recordId, { title: 'Mutate' }, 'c-s-imm'),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    const v2 = service.createScheduleRevision(maker, v1.recordId, 'c-s-v2');
    service.updateScheduleDraft(maker, v2.recordId, { title: 'Jadwal Revisi v2' }, 'c-s-upd');
    const v3 = service.rollbackScheduleToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan ke v1',
      'c-s-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.title, 'Jadwal Awal v1');

    const raw = repo.findScheduleById(v1.recordId)!;
    repo.saveSchedule({ ...raw, title: 'TAMPERED_DIRECTLY' });
    assert.equal(
      service.verifyScheduleIntegrity(checker, v1.recordId, 'c-s-tamper').tamperDetected,
      true
    );
  });

  it('rolls back repository atomically on mandatory audit failure and preserves passive ports & baseline flags', () => {
    const { store, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');

    assert.ok(OPS_MAINTENANCE_PASSIVE_PORTS.every((p) => p.networkCallsAllowed === false));
    assert.equal(service.getMeta().rffCategoryEvaluationState, 'PENDING_REGULATORY_BASELINE');

    const before = service.listWorkOrders(head, 'c-b').length;
    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.createWorkOrder(
          maker,
          {
            workOrderCode: 'WO-AUD-FAIL',
            maintenanceKind: 'preventive',
            priority: 'low',
            assetKind: 'vehicle',
            assetRecordId: 'veh_synth_01',
            summary: 'Audit rollback test work order',
          },
          'c-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    assert.equal(service.listWorkOrders(head, 'c-a').length, before);
  });

  it('blocks non-SYNTHETIC data claims and invented numeric official intervals', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');

    assert.throws(
      () =>
        service.createSchedule(
          maker,
          {
            scheduleCode: 'SCH-BAD-01',
            title: 'Official claim attempt',
            assetKind: 'vehicle',
            assetRecordId: 'veh_synth_01',
            isOfficialCgkData: true,
          },
          'c-real'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

    assert.throws(
      () =>
        service.createSchedule(
          maker,
          {
            scheduleCode: 'SCH-INT-01',
            title: 'Invented interval attempt',
            assetKind: 'vehicle',
            assetRecordId: 'veh_synth_01',
            officialIntervalDays: 30,
          },
          'c-int'
        ),
      (err: unknown) => err instanceof ZodError
    );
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
    app.use('/api/ops-maintenance', createOpsMaintenanceRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-maintenance`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const badRes = await fetch(`${base}/work-orders`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'arff_supervisor',
        },
        body: JSON.stringify({
          workOrderCode: 'WO-STRICT',
          maintenanceKind: 'preventive',
          priority: 'low',
          assetKind: 'vehicle',
          assetRecordId: 'veh_synth_01',
          summary: 'Strict Zod validation test',
          unexpectedField: 'blocked',
        }),
      });
      assert.equal(badRes.status, 400);

      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await csvRes.text();
      assert.equal(csvText.includes('EQP-SYN-THM-L3'), false); // L3 hidden from auditor
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
