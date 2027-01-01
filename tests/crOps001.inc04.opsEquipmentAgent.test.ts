/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Comprehensive Unit, Security, Read-Only Inc. 01–03 Integration, Anti-Double-Counting,
 * Readiness Exclusion (Quarantine/Unserviceable/Expired), Stock Ledger SoD,
 * Immutability/Versioning/Rollback, Atomic Audit Rollback, & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc04.opsEquipmentAgent.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_EQUIPMENT_PASSIVE_PORTS,
  OPS_EQUIPMENT_RBAC_MATRIX,
  hasOpsEquipmentCapability,
  isAgentBatchCountedInReserveReadiness,
  isEquipmentReadyForDeployment,
} from '../shared/opsEquipmentAgent.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { OpsFleetService } from '../server/services/ops/opsFleetService.ts';
import { InMemoryOpsEquipmentAgentRepository } from '../server/services/ops/opsEquipmentAgentRepository.ts';
import {
  OpsEquipmentAgentService,
  createInc04AttachmentPortAdapter,
} from '../server/services/ops/opsEquipmentAgentService.ts';
import { createOpsEquipmentAgentRoutes } from '../server/routes/opsEquipmentAgentRoutes.ts';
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
  const repo = new InMemoryOpsEquipmentAgentRepository();
  const service = new OpsEquipmentAgentService(audit, masterData, personnel, fleet, {
    repository: repo,
    seedSynthetic: true,
    referenceDate: '2026-12-30',
  });
  return { store, audit, masterData, personnel, fleet, repo, service };
}

describe('CR-OPS-001 Inc. 04 — Equipment & Extinguishing Agent Management', () => {
  it('integrates read-only with Inc. 01–03 without mutating them and blocks invalid references', async () => {
    const { masterData, personnel, fleet, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    const beforeSt = masterData.list(head, { domain: 'station' }, 'c1').map((s) => s.snapshotSha256);
    const beforePr = personnel.listProfiles(head, 'c2').map((p) => p.snapshotSha256);
    const beforeVh = fleet.listVehicles(head, {}, 'c3').map((v) => v.snapshotSha256);

    const refs = service.getReadOnlyReferences(head, 'c-refs');
    assert.equal(refs.stations.length, 2);
    assert.equal(refs.equipmentClasses.length, 1);
    assert.equal(refs.agentTypes.length, 2);
    assert.equal(refs.personnelProfiles.length, 6);
    assert.equal(refs.fleetVehicles.length, 4);

    // Compatible read-only adapter for frozen Inc. 03 Inc04EquipmentAttachmentPort
    const port = createInc04AttachmentPortAdapter(service, head, 'c-port');
    const attached = await port.listAttachedEquipmentRefs('veh_synth_01');
    assert.ok(attached.includes('EQP-SYN-SCBA-01'));

    // Invalid vehicle ref rejected
    assert.throws(
      () =>
        service.createEquipment(
          sup,
          {
            assetTag: 'EQP-BAD-VEH',
            itemName: 'Bad Vehicle Ref Item',
            equipmentClassCode: 'EQC-SCBA-GEN',
            category: 'rescue_tool',
            locationType: 'vehicle_mounted',
            stationCode: 'STA-SYNTH-MAIN',
            vehicleRecordId: 'veh_does_not_exist',
            equipmentNote: 'Invalid vehicle ref test',
          },
          'c-bad-veh'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_VEHICLE_REFERENCE'
    );

    assert.deepEqual(
      masterData.list(head, { domain: 'station' }, 'c4').map((s) => s.snapshotSha256),
      beforeSt
    );
    assert.deepEqual(
      personnel.listProfiles(head, 'c5').map((p) => p.snapshotSha256),
      beforePr
    );
    assert.deepEqual(
      fleet.listVehicles(head, {}, 'c6').map((v) => v.snapshotSha256),
      beforeVh
    );
  });

  it('never uses documents.delete proxy and enforces RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_EQUIPMENT_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsEquipmentCapability(officer, 'ops.equipment.stock_move'), true);
    assert.equal(hasOpsEquipmentCapability(officer, 'ops.equipment.stock_adjust_approve'), false);
    assert.equal(hasOpsEquipmentCapability(officer, 'ops.equipment.defect_verify'), false);

    // L3 equipment hidden from officer
    assert.equal(
      service.listEquipment(officer, {}, 'c-off').some((e) => e.recordId === 'eqp_synth_05'),
      false
    );
    assert.throws(
      () => service.getEquipmentById(officer, 'eqp_synth_05', 'c-off-l3'),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_ACCESS_DENIED'
    );

    assert.equal(
      service.listEquipment(headCgk, {}, 'c-head').some((e) => e.recordId === 'eqp_synth_05'),
      true
    );

    // Airport scope fail-closed
    assert.equal(service.listEquipment(headSub, {}, 'c-sub').length, 0);
    assert.throws(
      () => service.getEquipmentById(headSub, 'eqp_synth_01', 'c-sub-get'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('prevents double-counting between Inc. 03 vehicle tank mirror and Inc. 04 bulk reserve totals', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const officer = makePrincipal('u_off', 'operational_officer');

    const dash = service.getDashboard(head, 'c-dash');
    assert.equal(dash.doubleCountingPreventedCount, 1);
    assert.equal(dash.vehicleCapacityBucketReadOnly.summedIntoReserveInventory, false);
    assert.equal(dash.rffCategoryEvaluationState, 'PENDING_REGULATORY_BASELINE');
    assert.equal(dash.isActualCompliance, false);

    const foamBucket = dash.reserveInventoryByCategory.find((r) => r.agentCategory === 'principal_foam');
    assert.ok(foamBucket);
    // Bulk foam = 200 (active) + 50 (expiring) = 250 L; mirror 120 L MUST be excluded!
    assert.equal(foamBucket.readyBulkSyntheticQuantity, 250);
    assert.equal(foamBucket.excludedVehicleMirrorBatchCount, 1);
    assert.equal(foamBucket.minimumReserveTarget, null);

    // Attempting to mutate mirror batch in reserve ledger is blocked
    assert.throws(
      () =>
        service.recordAgentMovement(
          officer,
          'bth_synth_veh_mirror',
          {
            movementType: 'receipt',
            quantityDelta: 50,
            referenceNote: 'Should block mirror ledger mixing',
          },
          'c-mirror-blk'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'VEHICLE_MIRROR_READONLY_NO_DOUBLE_COUNT'
    );
  });

  it('excludes unserviceable/quarantined/overdue equipment and expired agent batches from readiness & issue', () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');
    const officer = makePrincipal('u_off', 'operational_officer');

    const dash = service.getDashboard(head, 'c-dash-excl');
    // eqp_synth_03 is quarantined & overdue -> excluded
    assert.equal(dash.excludedUnserviceableEquipmentCount, 1);
    assert.equal(dash.readyEquipmentCount, 4);
    // bth_synth_powder_expired is expired & failed test -> excluded
    assert.equal(dash.excludedExpiredAgentBatchCount, 1);

    const dcpBucket = dash.reserveInventoryByCategory.find((r) => r.agentCategory === 'complementary');
    assert.ok(dcpBucket);
    // Only 100 kg active batch counted; 40 kg expired excluded!
    assert.equal(dcpBucket.readyBulkSyntheticQuantity, 100);
    assert.equal(dcpBucket.excludedExpiredOrQuarantinedBatchCount, 1);

    // Issuing from expired batch blocked
    assert.throws(
      () =>
        service.recordAgentMovement(
          officer,
          'bth_synth_powder_expired',
          {
            movementType: 'issue',
            quantityDelta: 5,
            referenceNote: 'Attempt issue expired powder',
          },
          'c-exp-issue'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AGENT_BATCH_EXPIRED'
    );

    // Pure helpers double check
    assert.equal(
      isEquipmentReadyForDeployment(
        {
          approvalStatus: 'approved',
          serviceabilityStatus: 'quarantined',
          inspectionDueDate: '2027-06-01',
          calibrationDueDate: null,
          hydrostaticTestDueDate: null,
        },
        '2026-12-30'
      ),
      false
    );
    assert.equal(
      isAgentBatchCountedInReserveReadiness(
        {
          stockLocationClass: 'on_vehicle_mirror_readonly',
          batchStatus: 'active',
          expiryDate: '2028-01-01',
          quantityOnHand: 50,
          qualityTestStatus: 'passed_placeholder',
        },
        '2026-12-30'
      ),
      false
    );
  });

  it('prevents negative stock balances and enforces SoD on stock adjustment approvals', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    // Negative stock blocked
    assert.throws(
      () =>
        service.recordAgentMovement(
          maker,
          'bth_synth_powder_ok',
          {
            movementType: 'issue',
            quantityDelta: 9999,
            referenceNote: 'Exceeds synthetic balance',
          },
          'c-neg'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INSUFFICIENT_STOCK'
    );

    // Adjustment does NOT change balance until independent checker approves
    const adj = service.recordAgentMovement(
      maker,
      'bth_synth_powder_ok',
      {
        movementType: 'adjustment',
        quantityDelta: -15,
        referenceNote: 'Selisih opname sintetis',
      },
      'c-adj-prop'
    );
    assert.equal(adj.approvalStatus, 'pending_approval');
    assert.equal(adj.balanceAfter, null);
    assert.equal(
      service.listAgentBatches(checker, 'c-b1').find((b) => b.batchId === 'bth_synth_powder_ok')
        ?.quantityOnHand,
      100
    );

    // Same user cannot self-approve adjustment
    assert.throws(
      () =>
        service.approveStockAdjustment(
          makerAsHead,
          adj.txId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'c-adj-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    // Independent checker approves -> balance updates atomically
    const approved = service.approveStockAdjustment(
      checker,
      adj.txId,
      { decision: 'approved', comment: 'Diverifikasi independen.' },
      'c-adj-ok'
    );
    assert.equal(approved.approvalStatus, 'approved');
    assert.equal(approved.balanceAfter, 85);
  });

  it('auto-quarantines equipment on critical defect and enforces SoD on release verification', () => {
    const { service } = setupHarness();
    const reporter = makePrincipal('u_rep', 'arff_supervisor');
    const reporterAsHead = makePrincipal('u_rep', 'department_head');
    const verifier = makePrincipal('u_ver', 'department_head');

    const def = service.reportDefect(
      reporter,
      {
        equipmentRecordId: 'eqp_synth_01',
        severity: 'critical',
        quarantineRequested: false,
        summary: 'Simulasi kebocoran katup regulator SCBA sintetis.',
      },
      'c-def-add'
    );
    assert.equal(def.quarantineTriggered, true);
    assert.equal(def.resultingStatus, 'quarantined');
    assert.equal(
      service.getEquipmentById(verifier, 'eqp_synth_01', 'c-q').serviceabilityStatus,
      'quarantined'
    );

    service.submitDefectForVerification(reporter, def.defectId, 'c-def-sub');

    assert.throws(
      () =>
        service.verifyAndReleaseDefect(
          reporterAsHead,
          def.defectId,
          { restoreStatus: 'serviceable', comment: 'Self release attempt' },
          'c-def-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const released = service.verifyAndReleaseDefect(
      verifier,
      def.defectId,
      { restoreStatus: 'serviceable', comment: 'Diverifikasi independen siap pakai.' },
      'c-def-ok'
    );
    assert.equal(released.status, 'resolved');
    assert.equal(
      service.getEquipmentById(verifier, 'eqp_synth_01', 'c-up').serviceabilityStatus,
      'serviceable'
    );
  });

  it('enforces maker-checker SoD, immutable approved config, versioning, rollback & tamper detection', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createEquipment(
      maker,
      {
        assetTag: 'EQP-LIFE-01',
        itemName: 'Peralatan Siklus Hidup v1',
        equipmentClassCode: 'EQC-SCBA-GEN',
        category: 'medical_triage',
        locationType: 'station_store',
        stationCode: 'STA-SYNTH-MAIN',
        equipmentNote: 'Catatan awal v1',
      },
      'c-v1'
    );
    service.submitEquipmentForReview(maker, v1.recordId, 'c-sub');

    assert.throws(
      () =>
        service.decideEquipmentReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve' },
          'c-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideEquipmentReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disetujui independen.' },
      'c-app'
    );
    assert.equal(v1App.approvalStatus, 'approved');
    assert.throws(
      () => service.updateEquipmentDraft(maker, v1.recordId, { itemName: 'Mutate' }, 'c-imm'),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    const v2 = service.createEquipmentRevision(maker, v1.recordId, 'c-v2');
    service.updateEquipmentDraft(maker, v2.recordId, { itemName: 'Peralatan Revisi v2' }, 'c-upd');
    const v3 = service.rollbackEquipmentToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan ke v1',
      'c-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.itemName, 'Peralatan Siklus Hidup v1');

    // Direct tamper caught by SHA-256 verification
    const raw = repo.findEquipmentById(v1.recordId)!;
    repo.saveEquipment({ ...raw, itemName: 'TAMPERED_DIRECTLY' });
    assert.equal(
      service.verifyEquipmentIntegrity(checker, v1.recordId, 'c-tamper').tamperDetected,
      true
    );
  });

  it('rolls back repository atomically when mandatory audit write fails and keeps external ports passive', () => {
    const { store, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');

    assert.ok(OPS_EQUIPMENT_PASSIVE_PORTS.every((p) => p.networkCallsAllowed === false));
    assert.equal(service.getMeta().rffCategoryEvaluationState, 'PENDING_REGULATORY_BASELINE');

    const before = service.listEquipment(head, { includeHistorical: true }, 'c-b').length;
    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.createEquipment(
          maker,
          {
            assetTag: 'EQP-AUD-FAIL',
            itemName: 'Audit Rollback Test Item',
            equipmentClassCode: 'EQC-SCBA-GEN',
            category: 'rescue_tool',
            locationType: 'station_store',
            stationCode: 'STA-SYNTH-MAIN',
            equipmentNote: 'Should roll back on audit failure',
          },
          'c-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    assert.equal(service.listEquipment(head, { includeHistorical: true }, 'c-a').length, before);
  });

  it('blocks non-SYNTHETIC data claims and rejects unexpected payload fields on HTTP router', async () => {
    const { service } = setupHarness();
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    assert.throws(
      () =>
        service.createAgentBatch(
          sup,
          {
            batchCode: 'BTH-REAL-01',
            agentTypeCode: 'AGN-FOAM-PRINCIPAL',
            agentCategory: 'principal_foam',
            unitOfMeasure: 'liter',
            stationCode: 'STA-SYNTH-MAIN',
            storageZone: 'Gudang Nyata',
            initialQuantity: 5000,
            receivedDate: '2026-12-01',
            note: 'Attempt official claim',
            isOfficialCgkData: true,
          },
          'c-real-blk'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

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
    app.use('/api/ops-equipment', createOpsEquipmentAgentRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-equipment`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const badRes = await fetch(`${base}/equipment`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'arff_supervisor',
        },
        body: JSON.stringify({
          assetTag: 'EQP-STRICT-01',
          itemName: 'Strict schema test item',
          equipmentClassCode: 'EQC-SCBA-GEN',
          category: 'ppe',
          locationType: 'station_store',
          stationCode: 'STA-SYNTH-MAIN',
          equipmentNote: 'Testing strict Zod',
          injectedField: 'blocked',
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
