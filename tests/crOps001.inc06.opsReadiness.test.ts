/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Comprehensive Unit, Security, Read-Only Inc. 01–05 Integration,
 * Fail-Closed Deterministic Readiness Engine (READY / DEGRADED / NOT_READY / INDETERMINATE),
 * Anti-Double-Counting & Resource Exclusion, Verified Clause Baseline Gate,
 * No-Automation / No-Official-Declaration Safeguards, Maker-Checker SoD,
 * Versioning / Rollback / SHA-256 Tamper Detection, Atomic Audit Rollback,
 * & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc06.opsReadiness.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_READINESS_PASSIVE_PORTS,
  OPS_READINESS_RBAC_MATRIX,
  evaluateDeterministicReadiness,
  hasOpsReadinessCapability,
} from '../shared/opsReadiness.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { OpsFleetService } from '../server/services/ops/opsFleetService.ts';
import { OpsEquipmentAgentService } from '../server/services/ops/opsEquipmentAgentService.ts';
import { OpsMaintenanceService } from '../server/services/ops/opsMaintenanceService.ts';
import { InMemoryOpsReadinessRepository } from '../server/services/ops/opsReadinessRepository.ts';
import { OpsReadinessService } from '../server/services/ops/opsReadinessService.ts';
import { createOpsReadinessRoutes } from '../server/routes/opsReadinessRoutes.ts';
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
  const repo = new InMemoryOpsReadinessRepository();
  const service = new OpsReadinessService(
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    { repository: repo, seedSynthetic: true, referenceDate: '2026-12-30' }
  );
  return { store, audit, masterData, personnel, fleet, equipmentAgent, maintenance, repo, service };
}

describe('CR-OPS-001 Inc. 06 — ARFF Category & Operational Readiness', () => {
  it('integrates Inc. 01–05 read-only without mutating sources and defaults to INDETERMINATE — PENDING_REGULATORY_BASELINE', () => {
    const { personnel, fleet, equipmentAgent, maintenance, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    const beforeProfiles = personnel.listProfiles(head, 'b1');
    const beforeVehicles = fleet.listVehicles(head, {}, 'b2');
    const beforeEquipment = equipmentAgent.listEquipment(head, {}, 'b3');
    const beforeBatches = equipmentAgent.listAgentBatches(head, 'b4');
    const beforeDefects = maintenance.listFederatedDefects(head, 'b5');

    const dash = service.getDashboard(head, 'c-dash');
    assert.equal(dash.latestRegulatoryStatus, 'INDETERMINATE');
    assert.equal(dash.latestRegulatoryReasonCode, 'PENDING_REGULATORY_BASELINE');
    assert.equal(dash.isOfficialCategoryDeclaration, false);
    assert.equal(dash.autoChangesAirportCategory, false);
    assert.equal(dash.isActualCompliance, false);
    assert.equal(dash.liveRegulatoryPreview.declarationStatus, 'PENDING_REGULATORY_BASELINE_NOT_DECLARED');
    assert.equal(dash.verifiedBaselineCount, 0);
    assert.equal(dash.liveRegulatoryPreview.pillars.length, 5);
    assert.equal(service.getMeta().sourceRecordsDuplicated, false);

    // Sources untouched
    assert.deepEqual(personnel.listProfiles(head, 'a1'), beforeProfiles);
    assert.deepEqual(fleet.listVehicles(head, {}, 'a2'), beforeVehicles);
    assert.deepEqual(equipmentAgent.listEquipment(head, {}, 'a3'), beforeEquipment);
    assert.deepEqual(equipmentAgent.listAgentBatches(head, 'a4'), beforeBatches);
    assert.deepEqual(maintenance.listFederatedDefects(head, 'a5'), beforeDefects);
  });

  it('deterministically distinguishes READY, DEGRADED, NOT_READY, and INDETERMINATE with strict exclusions', () => {
    const baseInput = {
      referenceDate: '2026-12-30',
      personnelProfiles: [
        { recordId: 'p1', employeeCode: 'E1', approvalStatus: 'approved' as const, availabilityStatus: 'on_duty' as const },
        { recordId: 'p2', employeeCode: 'E2', approvalStatus: 'approved' as const, availabilityStatus: 'available' as const },
        { recordId: 'p3', employeeCode: 'E3', approvalStatus: 'approved' as const, availabilityStatus: 'leave_placeholder' as const },
        { recordId: 'p4', employeeCode: 'E4', approvalStatus: 'approved' as const, availabilityStatus: 'available' as const },
      ],
      licenseSummaries: [
        { personnelId: 'p1', validityStatus: 'valid' as const },
        { personnelId: 'p2', validityStatus: 'valid' as const },
        { personnelId: 'p3', validityStatus: 'valid' as const },
        { personnelId: 'p4', validityStatus: 'expired' as const },
      ],
      vehicles: [
        { recordId: 'v1', callSign: 'FLT-1', approvalStatus: 'approved' as const, operationalStatus: 'serviceable' as const },
        { recordId: 'v2', callSign: 'FLT-2', approvalStatus: 'approved' as const, operationalStatus: 'serviceable' as const },
      ],
      equipment: [
        {
          recordId: 'eq1',
          assetTag: 'EQ-1',
          approvalStatus: 'approved' as const,
          serviceabilityStatus: 'serviceable' as const,
          inspectionDueDate: '2027-06-01',
          calibrationDueDate: null,
          hydrostaticTestDueDate: null,
        },
        {
          recordId: 'eq2',
          assetTag: 'EQ-2',
          approvalStatus: 'approved' as const,
          serviceabilityStatus: 'quarantined' as const,
          inspectionDueDate: '2026-01-01',
          calibrationDueDate: null,
          hydrostaticTestDueDate: null,
        },
      ],
      agentBatches: [
        {
          batchId: 'b1',
          batchCode: 'W-BULK',
          agentCategory: 'water' as const,
          stockLocationClass: 'bulk_reserve_storage' as const,
          batchStatus: 'active' as const,
          expiryDate: null,
          quantityOnHand: 5000,
          qualityTestStatus: 'passed_placeholder' as const,
        },
        {
          batchId: 'b2',
          batchCode: 'W-MIRROR',
          agentCategory: 'water' as const,
          stockLocationClass: 'on_vehicle_mirror_readonly' as const,
          batchStatus: 'active' as const,
          expiryDate: null,
          quantityOnHand: 10000,
          qualityTestStatus: 'passed_placeholder' as const,
        },
        {
          batchId: 'b3',
          batchCode: 'F-EXP',
          agentCategory: 'principal_foam' as const,
          stockLocationClass: 'bulk_reserve_storage' as const,
          batchStatus: 'expired' as const,
          expiryDate: '2026-05-01',
          quantityOnHand: 800,
          qualityTestStatus: 'passed_placeholder' as const,
        },
      ],
      unifiedAssetStatuses: [
        { assetKind: 'vehicle' as const, assetRecordId: 'v1', assetLabel: 'FLT-1', unifiedState: 'serviceable' as const, readyForOperationalDeployment: true },
        { assetKind: 'vehicle' as const, assetRecordId: 'v2', assetLabel: 'FLT-2', unifiedState: 'held_pending_rts' as const, readyForOperationalDeployment: false },
        { assetKind: 'equipment' as const, assetRecordId: 'eq1', assetLabel: 'EQ-1', unifiedState: 'serviceable' as const, readyForOperationalDeployment: true },
        { assetKind: 'equipment' as const, assetRecordId: 'eq2', assetLabel: 'EQ-2', unifiedState: 'quarantined_blocked' as const, readyForOperationalDeployment: false },
      ],
      federatedDefects: [],
      inspections: [],
      functionalTests: [],
      rtsVerifications: [],
    };

    const scenarioRef = {
      recordId: 'cat_scn',
      categoryRefCode: 'SCN-01',
      version: 1,
      approvalStatus: 'draft' as const,
      verificationState: 'SYNTHETIC_SCENARIO_ONLY' as const,
      sourceDocumentRef: null,
      verifiedClauseRef: null,
      thresholds: {
        minEligiblePersonnel: 2,
        minReadyVehicles: 1,
        minReadyEquipment: 1,
        minBulkWaterLiters: 5000,
        minBulkFoamLiters: 0,
        minBulkDryChemicalKg: 0,
        maxOpenCriticalDefects: 0,
        maxFailedFunctionalTests: 0,
      },
    };

    // DEGRADED when an asset is still held_pending_rts (v2) even though resource counts pass
    const heldRtsDegradedOut = evaluateDeterministicReadiness({
      ...baseInput,
      assessmentMode: 'SYNTHETIC_SCENARIO_ONLY',
      categoryRef: scenarioRef,
    });
    assert.equal(heldRtsDegradedOut.overallStatus, 'DEGRADED');
    assert.equal(heldRtsDegradedOut.doubleCountingPreventedCount, 1);
    assert.equal(heldRtsDegradedOut.ineligiblePersonnelCount, 2);
    assert.equal(heldRtsDegradedOut.excludedVehiclesCount, 1);
    assert.equal(heldRtsDegradedOut.excludedEquipmentCount, 1);
    assert.equal(heldRtsDegradedOut.excludedAgentBatchesCount, 2);

    // READY in synthetic scenario when v2 is cleanly out-of-service (no pending RTS gate)
    const readyOut = evaluateDeterministicReadiness({
      ...baseInput,
      assessmentMode: 'SYNTHETIC_SCENARIO_ONLY',
      categoryRef: scenarioRef,
      unifiedAssetStatuses: [
        { assetKind: 'vehicle', assetRecordId: 'v1', assetLabel: 'FLT-1', unifiedState: 'serviceable', readyForOperationalDeployment: true },
        { assetKind: 'vehicle', assetRecordId: 'v2', assetLabel: 'FLT-2', unifiedState: 'unserviceable', readyForOperationalDeployment: false },
        { assetKind: 'equipment', assetRecordId: 'eq1', assetLabel: 'EQ-1', unifiedState: 'serviceable', readyForOperationalDeployment: true },
        { assetKind: 'equipment', assetRecordId: 'eq2', assetLabel: 'EQ-2', unifiedState: 'quarantined_blocked', readyForOperationalDeployment: false },
      ],
    });
    assert.equal(readyOut.overallStatus, 'READY');
    assert.equal(readyOut.declarationStatus, 'SYNTHETIC_SCENARIO_ONLY_NOT_OFFICIAL_READINESS');

    // DEGRADED when a vehicle is limited
    const degradedOut = evaluateDeterministicReadiness({
      ...baseInput,
      assessmentMode: 'SYNTHETIC_SCENARIO_ONLY',
      categoryRef: scenarioRef,
      vehicles: [
        { recordId: 'v1', callSign: 'FLT-1', approvalStatus: 'approved', operationalStatus: 'limited' },
        { recordId: 'v2', callSign: 'FLT-2', approvalStatus: 'approved', operationalStatus: 'serviceable' },
      ],
    });
    assert.equal(degradedOut.overallStatus, 'DEGRADED');

    // NOT_READY when bulk water threshold tries to rely on vehicle mirror or expired foam
    const notReadyOut = evaluateDeterministicReadiness({
      ...baseInput,
      assessmentMode: 'SYNTHETIC_SCENARIO_ONLY',
      categoryRef: {
        ...scenarioRef,
        thresholds: { ...scenarioRef.thresholds, minBulkWaterLiters: 10000 },
      },
    });
    assert.equal(notReadyOut.overallStatus, 'NOT_READY');

    // INDETERMINATE when regulatory mode runs on unverified scenario ref
    const indetOut = evaluateDeterministicReadiness({
      ...baseInput,
      assessmentMode: 'REGULATORY_FAIL_CLOSED',
      categoryRef: scenarioRef,
    });
    assert.equal(indetOut.overallStatus, 'INDETERMINATE');
    assert.equal(indetOut.overallReasonCode, 'PENDING_REGULATORY_BASELINE');
  });

  it('fails closed to INDETERMINATE in regulatory mode if eligible personnel have unverified licenses', () => {
    const out = evaluateDeterministicReadiness({
      referenceDate: '2026-12-30',
      assessmentMode: 'REGULATORY_FAIL_CLOSED',
      categoryRef: {
        recordId: 'cat_ver',
        categoryRefCode: 'VER-01',
        version: 1,
        approvalStatus: 'approved',
        verificationState: 'VERIFIED_CLAUSE_REF',
        sourceDocumentRef: 'SYNTH-TEST-DOC',
        verifiedClauseRef: 'CLAUSE-SYNTH-1.0',
        thresholds: {
          minEligiblePersonnel: 1,
          minReadyVehicles: 0,
          minReadyEquipment: 0,
          minBulkWaterLiters: 0,
          minBulkFoamLiters: 0,
          minBulkDryChemicalKg: 0,
          maxOpenCriticalDefects: 0,
          maxFailedFunctionalTests: 0,
        },
      },
      personnelProfiles: [
        { recordId: 'p1', employeeCode: 'E1', approvalStatus: 'approved', availabilityStatus: 'on_duty' },
      ],
      licenseSummaries: [{ personnelId: 'p1', validityStatus: 'STATUS_UNAVAILABLE' }],
      vehicles: [],
      equipment: [],
      agentBatches: [],
      unifiedAssetStatuses: [],
      federatedDefects: [],
      inspections: [],
      functionalTests: [],
      rtsVerifications: [],
    });
    assert.equal(out.overallStatus, 'INDETERMINATE');
    assert.equal(out.pillars[0].reasonCode, 'UNVERIFIED_LICENSES_FAIL_CLOSED');
  });

  it('never uses documents.delete proxy and enforces RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_READINESS_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsReadinessCapability(officer, 'ops.readiness.assess'), true);
    assert.equal(hasOpsReadinessCapability(officer, 'ops.readiness.category_approve'), false);
    assert.equal(hasOpsReadinessCapability(officer, 'ops.readiness.assess_review'), false);

    // L3 reference hidden from officer
    assert.equal(
      service.listCategoryReferences(officer, {}, 'c-off').some((r) => r.recordId === 'cat_synth_l3_01'),
      false
    );
    assert.equal(
      service.listCategoryReferences(headCgk, {}, 'c-head').some((r) => r.recordId === 'cat_synth_l3_01'),
      true
    );

    // Airport scope fail-closed
    assert.equal(service.listCategoryReferences(headSub, {}, 'c-sub').length, 0);
    assert.throws(
      () =>
        service.evaluateReadiness(
          headSub,
          { categoryRefRecordId: 'cat_synth_pending_01' },
          'c-sub-eval'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('requires verified clause citation for VERIFIED_CLAUSE_REF and blocks official data / auto-category-change', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');

    assert.throws(
      () =>
        service.createCategoryReference(
          maker,
          {
            categoryRefCode: 'REF-UNVER',
            title: 'Unverified clause claim',
            verificationState: 'VERIFIED_CLAUSE_REF',
          },
          'c-clause'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'VERIFIED_CLAUSE_REQUIRED'
    );

    assert.throws(
      () =>
        service.createCategoryReference(
          maker,
          {
            categoryRefCode: 'REF-OFF',
            title: 'Official CGK claim',
            isOfficialCgkData: true,
          },
          'c-off'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

    assert.throws(
      () =>
        service.evaluateReadiness(
          maker,
          {
            categoryRefRecordId: 'cat_synth_pending_01',
            autoChangesAirportCategory: true,
          },
          'c-auto'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUTO_CATEGORY_CHANGE_FORBIDDEN'
    );
  });

  it('enforces maker-checker SoD, immutable approved category ref, versioning, rollback & SHA-256 tamper check', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createCategoryReference(
      maker,
      {
        categoryRefCode: 'REF-LIFE-01',
        title: 'Referensi Kategori Awal v1',
        verificationState: 'PENDING_REGULATORY_BASELINE',
      },
      'c-v1'
    );
    service.submitCategoryReferenceForReview(maker, v1.recordId, 'c-sub');

    assert.throws(
      () =>
        service.decideCategoryReferenceReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'c-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideCategoryReferenceReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disetujui independen.' },
      'c-app'
    );
    assert.equal(v1App.approvalStatus, 'approved');
    assert.ok(v1App.snapshotSha256);

    assert.throws(
      () =>
        service.updateCategoryReferenceDraft(
          maker,
          v1.recordId,
          { title: 'Mutate approved' },
          'c-imm'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    const v2 = service.createCategoryReferenceRevision(maker, v1.recordId, 'c-v2');
    service.updateCategoryReferenceDraft(
      maker,
      v2.recordId,
      { title: 'Referensi Kategori Revisi v2' },
      'c-upd'
    );
    const v3 = service.rollbackCategoryReferenceToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan ke v1',
      'c-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.title, 'Referensi Kategori Awal v1');

    const raw = repo.findCategoryRefById(v1.recordId)!;
    repo.saveCategoryRef({ ...raw, title: 'TAMPERED_DIRECTLY' });
    assert.equal(
      service.verifyCategoryReferenceIntegrity(checker, v1.recordId, 'c-tamper').tamperDetected,
      true
    );
  });

  it('enforces independent maker-checker review on saved readiness assessments', () => {
    const { service } = setupHarness();
    const makerHead = makePrincipal('u_maker_h', 'department_head');
    const safety = makePrincipal('u_safety', 'safety_risk_officer');

    const asm = service.evaluateReadiness(
      makerHead,
      {
        categoryRefRecordId: 'cat_synth_pending_01',
        assessmentMode: 'REGULATORY_FAIL_CLOSED',
        assessmentCode: 'ASM-SOD-01',
      },
      'c-asm'
    );
    assert.equal(asm.overallStatus, 'INDETERMINATE');
    assert.equal(asm.autoChangesAirportCategory, false);
    assert.equal(asm.isOfficialCategoryDeclaration, false);

    assert.throws(
      () =>
        service.reviewAssessment(
          makerHead,
          asm.assessmentId,
          { decision: 'acknowledged', comment: 'Self acknowledge' },
          'c-asm-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const ack = service.reviewAssessment(
      safety,
      asm.assessmentId,
      { decision: 'acknowledged', comment: 'Ditinjau independen.' },
      'c-asm-ok'
    );
    assert.equal(ack.reviewStatus, 'acknowledged');
    assert.equal(ack.autoChangesAirportCategory, false);
  });

  it('rolls back repository atomically on mandatory audit failure and keeps external ports passive', () => {
    const { store, service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    assert.ok(OPS_READINESS_PASSIVE_PORTS.every((p) => p.networkCallsAllowed === false));
    const before = service.listAssessments(head, 'c-b').length;
    store.faults.failNextAuditWrite = true;

    assert.throws(
      () =>
        service.evaluateReadiness(
          head,
          { categoryRefRecordId: 'cat_synth_pending_01', assessmentCode: 'ASM-AUD-FAIL' },
          'c-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );
    assert.equal(service.listAssessments(head, 'c-a').length, before);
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
    app.use('/api/ops-readiness', createOpsReadinessRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-readiness`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const badRes = await fetch(`${base}/assessments/evaluate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'department_head',
        },
        body: JSON.stringify({
          categoryRefRecordId: 'cat_synth_pending_01',
          unexpectedField: 'blocked',
        }),
      });
      assert.equal(badRes.status, 400);

      const evalRes = await fetch(`${base}/assessments/evaluate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'department_head',
        },
        body: JSON.stringify({
          categoryRefRecordId: 'cat_synth_pending_01',
          assessmentMode: 'REGULATORY_FAIL_CLOSED',
        }),
      });
      assert.equal(evalRes.status, 201);
      const evalBody = (await evalRes.json()) as { item: { overallStatus: string } };
      assert.equal(evalBody.item.overallStatus, 'INDETERMINATE');

      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await csvRes.text();
      assert.equal(csvText.includes('REF-ARFF-L3-CONTINGENCY'), false); // L3 hidden from auditor
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
