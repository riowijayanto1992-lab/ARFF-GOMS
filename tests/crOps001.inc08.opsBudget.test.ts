/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Comprehensive Unit, Security, Read-Only Inc. 01–07 Integration,
 * Baseline/INDETERMINATE Guard, Anti-Double-Counting, Financial Stage Separation,
 * CAPEX/OPEX Rollup, RKA vs Realization SoD, Immutability + Versioning + Rollback + SHA-256,
 * Atomic Audit Rollback, Safe CSV Export, & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc08.opsBudget.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  OPS_BUDGET_PASSIVE_PORTS,
  OPS_BUDGET_RBAC_MATRIX,
  evaluateRequirementStatus,
  hasOpsBudgetCapability,
} from '../shared/opsBudget.ts';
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
import { OpsReportingService } from '../server/services/ops/opsReportingService.ts';
import { InMemoryOpsBudgetRepository } from '../server/services/ops/opsBudgetRepository.ts';
import { OpsBudgetService } from '../server/services/ops/opsBudgetService.ts';
import { createOpsBudgetRoutes } from '../server/routes/opsBudgetRoutes.ts';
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
  const reporting = new OpsReportingService(
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    readiness,
    { seedSynthetic: true, referenceDate: '2026-12-30' }
  );
  const repo = new InMemoryOpsBudgetRepository();
  const budget = new OpsBudgetService(
    audit,
    masterData,
    personnel,
    fleet,
    equipmentAgent,
    maintenance,
    readiness,
    reporting,
    { seedSynthetic: true, fiscalYear: '2027', repo }
  );
  return { audit, repo, budget };
}

describe('CR-OPS-001 Increment 08 — Resource & Budget Planning', () => {
  it('1. RBAC matrix avoids documents.delete proxy and passive ports stay strictly offline', () => {
    for (const [cap, rule] of Object.entries(OPS_BUDGET_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not proxy documents.delete`
      );
    }
    assert.ok(OPS_BUDGET_PASSIVE_PORTS.length >= 4);
    for (const port of OPS_BUDGET_PASSIVE_PORTS) {
      assert.equal(port.networkCallsAllowed, false);
      assert.equal(port.status, 'CONTRACT_DEFINED_NOT_INTEGRATED');
    }

    const planner = makePrincipal('p1', 'planning_budget_officer');
    const deptHead = makePrincipal('d1', 'department_head');
    const auditor = makePrincipal('a1', 'auditor');
    const viewer = makePrincipal('v1', 'management_viewer');

    assert.equal(hasOpsBudgetCapability(planner, 'ops.budget.plan_manage'), true);
    assert.equal(hasOpsBudgetCapability(planner, 'ops.budget.plan_approve'), false);
    assert.equal(hasOpsBudgetCapability(deptHead, 'ops.budget.plan_approve'), true);
    assert.equal(hasOpsBudgetCapability(auditor, 'ops.budget.plan_manage'), false);
    assert.equal(hasOpsBudgetCapability(viewer, 'ops.budget.restricted_read'), false);
  });

  it('2. Enforces airport scope isolation and L1-L4 confidentiality filtering', () => {
    const { budget } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head', ['CGK']);
    const auditor = makePrincipal('a1', 'auditor', ['CGK']);
    const subPlanner = makePrincipal('p_sub', 'planning_budget_officer', ['SUB']);

    const allVisibleToDeptHead = budget.listPlans(deptHead);
    assert.ok(allVisibleToDeptHead.some((p) => p.planCode === 'BGT-SYN-2027-L3'));

    const visibleToAuditor = budget.listPlans(auditor);
    assert.equal(
      visibleToAuditor.some((p) => p.planCode === 'BGT-SYN-2027-L3'),
      false,
      'Auditor must not see L3_RESTRICTED plan'
    );

    assert.throws(
      () => budget.verifyPlanIntegrity(subPlanner, 'bgt_synth_maint_01', 'c-scope'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('3. Read-only Inc. 01-07 integration preserves INDETERMINATE without baseline', () => {
    const { budget } = setupHarness();
    const planner = makePrincipal('p1', 'planning_budget_officer', ['CGK']);
    const dash = budget.getDashboard(planner, 'c-dash');

    assert.equal(dash.dataOrigin, 'SYNTHETIC');
    assert.equal(dash.unitLabel, 'SYNTH_UNIT');
    assert.equal(dash.isOfficialCgkData, false);
    assert.equal(dash.isActualFinancialTransaction, false);
    assert.equal(dash.isActualProcurement, false);
    assert.equal(dash.inheritedReadinessStatus, 'INDETERMINATE');
    assert.equal(dash.indeterminateLinesCount, dash.totalActiveLines);
    assert.ok(dash.readOnlyRefs.costCentersCount >= 1);
    assert.ok(dash.readOnlyRefs.stationsCount >= 1);
    assert.ok(dash.readOnlyRefs.personnelCount >= 1);
    assert.ok(dash.readOnlyRefs.vehiclesCount >= 1);
    assert.ok(dash.readOnlyRefs.equipmentCount >= 1);
    assert.ok(dash.readOnlyRefs.approvedReportsCount >= 1);

    assert.equal(evaluateRequirementStatus('PENDING_REGULATORY_BASELINE', false), 'INDETERMINATE');
    assert.equal(evaluateRequirementStatus('VERIFIED_BASELINE', false), 'INDETERMINATE');
    assert.equal(evaluateRequirementStatus('VERIFIED_BASELINE', true), 'DETERMINED');
  });

  it('4. Blocks official CGK claims, real financial transactions, procurement, and unverified DETERMINED status', () => {
    const { budget } = setupHarness();
    const planner = makePrincipal('p1', 'planning_budget_officer', ['CGK']);

    assert.throws(
      () =>
        budget.createPlan(
          planner,
          {
            planCode: 'BGT-BAD-1',
            fiscalYear: '2027',
            title: 'Invalid Financial Transaction',
            budgetClass: 'OPEX',
            planCategory: 'maintenance_budget',
            estimatedUnits: 10,
            rationaleNote: 'Should be rejected.',
            isActualFinancialTransaction: true,
          },
          'c-fin'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'FINANCIAL_TRANSACTION_BLOCKED_IN_SYNTHETIC_MODE'
    );

    assert.throws(
      () =>
        budget.createPlan(
          planner,
          {
            planCode: 'BGT-BAD-2',
            fiscalYear: '2027',
            title: 'Invalid Official Claim',
            budgetClass: 'CAPEX',
            planCategory: 'vehicle_replacement',
            estimatedUnits: 10,
            rationaleNote: 'Should be rejected.',
            isOfficialCgkData: true,
          },
          'c-off'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );

    assert.throws(
      () =>
        budget.createPlan(
          planner,
          {
            planCode: 'BGT-BAD-3',
            fiscalYear: '2027',
            title: 'Invalid Baseline Override',
            budgetClass: 'OPEX',
            planCategory: 'personnel_requirement',
            estimatedUnits: 10,
            rationaleNote: 'Should be rejected.',
            baselineStatus: 'VERIFIED_BASELINE',
          },
          'c-base'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'BASELINE_UNVERIFIED_MUST_BE_INDETERMINATE'
    );
  });

  it('5. Anti-double-counting rejects duplicate active claims on same source in same fiscal year', () => {
    const { budget } = setupHarness();
    const planner = makePrincipal('p1', 'planning_budget_officer', ['CGK']);

    assert.throws(
      () =>
        budget.createPlan(
          planner,
          {
            planCode: 'BGT-DUP-2027',
            fiscalYear: '2027',
            title: 'Duplicate WO Maintenance Claim',
            budgetClass: 'OPEX',
            planCategory: 'maintenance_budget',
            estimatedUnits: 50,
            sourceModule: 'INC05_MAINTENANCE',
            sourceRecordId: 'wo_synth_01',
            rationaleNote: 'Attempts to double-count wo_synth_01.',
          },
          'c-dup'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'BUDGET_DOUBLE_COUNT_CONFLICT'
    );

    const dash = budget.getDashboard(planner, 'c-dash-dup');
    assert.equal(dash.doubleCountingPreventedCount, 1);
  });

  it('6. Strictly separates estimate_draft, proposed, approved_rka, and realized_synthetic stages', () => {
    const { budget } = setupHarness();
    const deptHead = makePrincipal('d1', 'department_head', ['CGK']);
    const dash = budget.getDashboard(deptHead, 'c-stages');

    // Seed totals: estimate = 80 (agt) + 0 (per) + 60 (eqp_l3) = 140
    // proposed = 500 (veh)
    // approved_rka = 100 (maint)
    // realized_verified = 40 (rlz_synth_01)
    assert.equal(dash.stageRollup.estimateDraftUnits, 140);
    assert.equal(dash.stageRollup.proposedUnits, 500);
    assert.equal(dash.stageRollup.approvedRkaUnits, 100);
    assert.equal(dash.stageRollup.realizedVerifiedUnits, 40);
    assert.equal(dash.stageRollup.varianceRkaMinusRealized, 60);
    assert.equal(dash.stageRollup.realizationRatePct, 40);

    const capex = dash.classBreakdown.find((c) => c.budgetClass === 'CAPEX')!;
    const opex = dash.classBreakdown.find((c) => c.budgetClass === 'OPEX')!;
    assert.equal(capex.proposedUnits, 500);
    assert.equal(capex.approvedRkaUnits, 0);
    assert.equal(opex.approvedRkaUnits, 100);
    assert.equal(opex.realizedVerifiedUnits, 40);
  });

  it('7. Enforces SoD on RKA approval, immutability, v+1 revision, rollback, and SHA-256 tamper detection', () => {
    const { budget, repo } = setupHarness();
    const planner = makePrincipal('usr_maker', 'planning_budget_officer', ['CGK']);
    const deptHead = makePrincipal('usr_checker', 'department_head', ['CGK']);

    const draft = budget.createPlan(
      planner,
      {
        planCode: 'BGT-SYN-2027-FLOW',
        fiscalYear: '2027',
        title: 'Annual Resource Placeholder Plan',
        budgetClass: 'OPEX',
        planCategory: 'annual_resource',
        estimatedUnits: 20,
        priorityTier: 'P4_ROUTINE_SUPPORT',
        rationaleNote: 'Lifecycle workflow verification.',
      },
      'c-1'
    );
    const submitted = budget.submitPlanForReview(planner, draft.recordId, 'c-2');
    assert.equal(submitted.financialStage, 'proposed');
    assert.equal(submitted.proposedUnits, 20);

    // Same actor (even department_head maker) cannot self-approve
    const deptMaker = makePrincipal('usr_self', 'department_head', ['CGK']);
    const selfDraft = budget.createPlan(
      deptMaker,
      {
        planCode: 'BGT-SYN-2027-SELF',
        fiscalYear: '2027',
        title: 'Self Approval Attempt Plan',
        budgetClass: 'OPEX',
        planCategory: 'annual_resource',
        estimatedUnits: 10,
        rationaleNote: 'Self-approval must fail SoD.',
      },
      'c-s1'
    );
    budget.submitPlanForReview(deptMaker, selfDraft.recordId, 'c-s2');
    assert.throws(
      () =>
        budget.decidePlanReview(
          deptMaker,
          selfDraft.recordId,
          { decision: 'approved', comment: 'Trying self-approve' },
          'c-s3'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const approved = budget.decidePlanReview(
      deptHead,
      draft.recordId,
      { decision: 'approved', comment: 'Approved independently.' },
      'c-3'
    );
    assert.equal(approved.financialStage, 'approved_rka');
    assert.equal(approved.approvedRkaUnits, 20);
    assert.ok(approved.snapshotSha256);

    assert.throws(
      () => budget.updatePlanDraft(planner, approved.recordId, { title: 'Mutate' }, 'c-4'),
      (err: unknown) => err instanceof AppError && err.code === 'IMMUTABLE_BUDGET_RECORD'
    );

    const intact = budget.verifyPlanIntegrity(deptHead, approved.recordId, 'c-5');
    assert.equal(intact.verified, true);

    const v2 = budget.createPlanRevision(planner, approved.recordId, 'c-6');
    assert.equal(v2.version, 2);
    assert.equal(v2.approvalStatus, 'draft');
    assert.equal(v2.financialStage, 'estimate_draft');

    const v3 = budget.rollbackPlanToVersion(
      deptHead,
      v2.recordId,
      approved.recordId,
      'Restore baseline v1 snapshot',
      'c-7'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.restoredFromVersionId, approved.recordId);

    // Simulate tamper on stored approved snapshot
    const tampered = repo.findPlanById(approved.recordId)!;
    repo.savePlan({ ...tampered, approvedRkaUnits: 999999 });
    const check = budget.verifyPlanIntegrity(deptHead, approved.recordId, 'c-tamper');
    assert.equal(check.verified, false);
    assert.equal(check.reason, 'SHA256_MISMATCH');
  });

  it('8. Realization requires approved_rka and enforces SoD on independent verification', () => {
    const { budget } = setupHarness();
    const planner = makePrincipal('p_rlz', 'planning_budget_officer', ['CGK']);
    const safety = makePrincipal('s_ver', 'safety_risk_officer', ['CGK']);

    assert.throws(
      () =>
        budget.recordRealization(
          planner,
          {
            realizationCode: 'RLZ-BAD-1',
            planRecordId: 'bgt_synth_veh_01', // proposed, not approved_rka
            realizedUnits: 10,
            recordedDate: '2026-12-31',
            referenceNote: 'Should reject against proposed line.',
          },
          'c-r0'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'REALIZATION_REQUIRES_APPROVED_RKA'
    );

    const recorded = budget.recordRealization(
      planner,
      {
        realizationCode: 'RLZ-SYN-2027-002',
        planRecordId: 'bgt_synth_maint_01',
        realizedUnits: 15,
        recordedDate: '2026-12-31',
        referenceNote: 'Synthetic realization test entry.',
      },
      'c-r1'
    );
    assert.equal(recorded.verificationStatus, 'recorded_pending_verify');

    const plannerDept = makePrincipal('p_rlz', 'department_head', ['CGK']);
    assert.throws(
      () =>
        budget.verifyRealization(
          plannerDept,
          recorded.realizationId,
          { decision: 'verified', comment: 'Self verify' },
          'c-r2'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const verified = budget.verifyRealization(
      safety,
      recorded.realizationId,
      { decision: 'verified', comment: 'Verified independently.' },
      'c-r3'
    );
    assert.equal(verified.verificationStatus, 'verified');
  });

  it('9. Atomic audit rollback reverts mutations when mandatory audit write throws', () => {
    const { audit, budget, repo } = setupHarness();
    const planner = makePrincipal('p_aud', 'planning_budget_officer', ['CGK']);
    const beforeCount = repo.findAllPlans().length;

    const origRecord = audit.record.bind(audit);
    audit.record = (entry) => {
      if (entry.mandatory) {
        throw new Error('SIMULATED_AUDIT_FAILURE');
      }
      return origRecord(entry);
    };

    assert.throws(
      () =>
        budget.createPlan(
          planner,
          {
            planCode: 'BGT-ROLLBACK-AUDIT',
            fiscalYear: '2027',
            title: 'Should Rollback On Audit Error',
            budgetClass: 'OPEX',
            planCategory: 'annual_resource',
            estimatedUnits: 5,
            rationaleNote: 'Atomic rollback verification.',
          },
          'c-afail'
        ),
      /SIMULATED_AUDIT_FAILURE/
    );

    assert.equal(repo.findAllPlans().length, beforeCount);
  });

  it('10. Formula-safe CSV export and isolated Express router endpoints respond safely', async () => {
    const { budget } = setupHarness();
    const planner = makePrincipal('p_http', 'planning_budget_officer', ['CGK']);

    budget.createPlan(
      planner,
      {
        planCode: 'BGT-CSV-SAFE',
        fiscalYear: '2027',
        title: '=CMD|calc!A0 Safe Title Test',
        budgetClass: 'OPEX',
        planCategory: 'annual_resource',
        estimatedUnits: 1,
        rationaleNote: 'Formula injection neutralization check.',
      },
      'c-csv'
    );

    const app = express();
    app.use(express.json());
    app.use(
      '/api/ops-budget',
      createOpsBudgetRoutes(budget, (req: Request, _res: Response, next: NextFunction) => {
        req.principal = planner;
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-budget`;

    try {
      const metaRes = await fetch(`${base}/meta`);
      assert.equal(metaRes.status, 200);
      const meta = (await metaRes.json()) as { unitLabel: string; isActualFinancialTransaction: boolean };
      assert.equal(meta.unitLabel, 'SYNTH_UNIT');
      assert.equal(meta.isActualFinancialTransaction, false);

      const dashRes = await fetch(`${base}/dashboard`);
      assert.equal(dashRes.status, 200);

      const csvRes = await fetch(`${base}/export.csv`);
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csv = await csvRes.text();
      assert.ok(csv.includes("'=CMD|calc!A0 Safe Title Test"), 'Formula prefix must be neutralized');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
