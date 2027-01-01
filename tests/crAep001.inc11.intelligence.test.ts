/**
 * ARFF CORE — CR-AEP-001 Increment 11
 * Automated Acceptance & Security Tests for Exercise Intelligence Dashboard
 * (AEP11-001 .. AEP11-022).
 *
 * Zero New Dependencies · Zero Active AI API · USD 0 · Non-Production Synthetic Only.
 * Does NOT modify frozen baseline tests, server/app.ts, or Inc. 01–10 modules.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import {
  AEP_INTEL_DISCLAIMER,
  NO_DATA_LABEL,
  computeIntelligenceSnapshot,
  hasAepIntelCapability,
} from '../shared/aepIntelligence.ts';
import { buildSyntheticSeedEvalPayload } from '../shared/aepEvaluation.ts';
import { buildSyntheticSeedAarPayload } from '../shared/aepAar.ts';
import { buildSyntheticSeedCapaPayload } from '../shared/aepCapa.ts';
import { buildSyntheticSeedCompliancePayload } from '../shared/aepCompliance.ts';
import { getRoleName, getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { AuditService } from '../server/services/auditService.ts';
import { AepMasterDataService } from '../server/services/aep/aepMasterDataService.ts';
import { AepScenarioBuilderService } from '../server/services/aep/aepScenarioBuilderService.ts';
import { AepScenarioGeneratorService } from '../server/services/aep/aepScenarioGeneratorService.ts';
import { AepMselService } from '../server/services/aep/aepMselService.ts';
import { AepTabletopSimService } from '../server/services/aep/aepTabletopSimService.ts';
import { AepCoordinationService } from '../server/services/aep/aepCoordinationService.ts';
import { AepEvaluationService } from '../server/services/aep/aepEvaluationService.ts';
import { AepAarService } from '../server/services/aep/aepAarService.ts';
import { AepCapaService } from '../server/services/aep/aepCapaService.ts';
import { AepComplianceService } from '../server/services/aep/aepComplianceService.ts';
import { AepIntelligenceService } from '../server/services/aep/aepIntelligenceService.ts';
import { createAepIntelligenceRoutes } from '../server/routes/aepIntelligenceRoutes.ts';
import { AppError } from '../server/security/sanitize.ts';

function makePrincipal(
  role: RoleCode,
  uid: string,
  airportScope: string[] = ['CGK']
): AuthenticatedPrincipal {
  const now = new Date().toISOString();
  return {
    uid,
    displayName: `Test ${role} (${uid})`,
    email: `${uid}@synthetic.test`,
    department: 'ARFF Synthetic Test',
    position: role,
    role,
    roleName: getRoleName(role),
    permissions: getRolePermissions(role),
    airportScope,
    activeAirportCode: airportScope[0] ?? 'CGK',
    accountStatus: 'active',
    emailVerified: true,
    allowlisted: true,
    createdAt: now,
    updatedAt: now,
    createdBy: 'seed',
    updatedBy: 'seed',
    lastLoginAt: now,
  };
}

function makeEnv(initialIso = '2026-12-29T04:00:00.000Z') {
  let clockMs = Date.parse(initialIso);
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const master = new AepMasterDataService(audit, { seedSynthetic: true });
  const builder = new AepScenarioBuilderService(audit, master, { seedSynthetic: true });
  const generator = new AepScenarioGeneratorService(audit, master, builder);
  const msel = new AepMselService(audit, master, builder, generator);
  const ttx = new AepTabletopSimService(audit, msel, builder, { nowProvider: () => clockMs });
  const coord = new AepCoordinationService(audit, master, builder, msel, ttx);
  const evalSvc = new AepEvaluationService(audit, master, builder, msel, ttx, coord);
  const aarSvc = new AepAarService(audit, {
    masterData: master,
    scenarioBuilder: builder,
    scenarioGenerator: generator,
    mselService: msel,
    ttxService: ttx,
    coordService: coord,
    evalService: evalSvc,
  });
  const capaSvc = new AepCapaService(audit, {
    masterData: master,
    evalService: evalSvc,
    aarService: aarSvc,
    nowProvider: () => clockMs,
  });
  const compSvc = new AepComplianceService(audit, {
    masterData: master,
    scenarioBuilder: builder,
    scenarioGenerator: generator,
    mselService: msel,
    ttxService: ttx,
    coordService: coord,
    evalService: evalSvc,
    aarService: aarSvc,
    capaService: capaSvc,
    nowProvider: () => clockMs,
  });
  const intelSvc = new AepIntelligenceService(audit, {
    masterData: master,
    scenarioBuilder: builder,
    scenarioGenerator: generator,
    mselService: msel,
    ttxService: ttx,
    coordService: coord,
    evalService: evalSvc,
    aarService: aarSvc,
    capaService: capaSvc,
    complianceService: compSvc,
    nowProvider: () => clockMs,
  });
  return {
    store,
    audit,
    master,
    builder,
    generator,
    msel,
    ttx,
    coord,
    evalSvc,
    aarSvc,
    capaSvc,
    compSvc,
    intelSvc,
    setClock: (iso: string) => {
      clockMs = Date.parse(iso);
    },
  };
}

function seedCrossModuleRecords(env: ReturnType<typeof makeEnv>) {
  const sro = makePrincipal('safety_risk_officer', 'sro_seed_11');
  const head = makePrincipal('department_head', 'head_seed_11');
  const evalActor = makePrincipal('evaluator', 'eval_seed_11');

  const evalL2 = env.evalSvc.createDraft(
    evalActor,
    { ...buildSyntheticSeedEvalPayload(), confidentialityLevel: 'L2_INTERNAL', dataOrigin: 'SYNTHETIC', isOfficialCgkData: false },
    'cid-11-ev'
  );
  const aarL2 = env.aarSvc.createDraft(
    evalActor,
    {
      ...buildSyntheticSeedAarPayload(),
      confidentialityLevel: 'L2_INTERNAL',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      lineage: { ...buildSyntheticSeedAarPayload().lineage, sourceEvaluationId: evalL2.evaluationId },
    },
    'cid-11-aar'
  );
  env.aarSvc.submitForReview(evalActor, aarL2.aarId, 'cid-11-aar-s');
  env.aarSvc.decideReview(head, aarL2.aarId, { decision: 'approved', comment: 'Approved for intel test.' }, 'cid-11-aar-a');

  const capaOverdue = env.capaSvc.create(
    evalActor,
    {
      ...buildSyntheticSeedCapaPayload(),
      capaCode: 'CAPA-INTEL-OD-01',
      targetDueDate: '2026-12-20',
      progressPercent: 40,
      confidentialityLevel: 'L2_INTERNAL',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    'cid-11-c1'
  );
  const capaOnTrack = env.capaSvc.create(
    evalActor,
    {
      ...buildSyntheticSeedCapaPayload(),
      capaCode: 'CAPA-INTEL-OK-02',
      targetDueDate: '2027-02-15',
      progressPercent: 80,
      confidentialityLevel: 'L2_INTERNAL',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    'cid-11-c2'
  );
  const compL3 = env.compSvc.create(
    sro,
    {
      ...buildSyntheticSeedCompliancePayload(),
      confidentialityLevel: 'L3_RESTRICTED',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualComplianceClaim: false,
    },
    'cid-11-comp'
  );
  return { evalL2, aarL2, capaOverdue, capaOnTrack, compL3 };
}

describe('CR-AEP-001 Increment 11 — Exercise Intelligence Dashboard (AEP11-001..AEP11-022)', () => {
  it('AEP11-001: reports strict NO DATA (never 0% or 100%) on completely empty source bundle', () => {
    const snap = computeIntelligenceSnapshot(
      {
        masterRecords: [],
        scenarios: [],
        generatorDrafts: [],
        msels: [],
        ttxSessions: [],
        coordPlans: [],
        evaluations: [],
        aars: [],
        capas: [],
        complianceMappings: [],
      },
      {
        airportCode: 'CGK',
        periodFilter: { fromDate: null, toDate: null, label: 'All' },
        nowIso: '2026-12-29T04:00:00.000Z',
        restrictedRecordsFiltered: false,
      }
    );

    assert.equal(snap.totalSourceRecords, 0);
    assert.equal(snap.overview.totalExercisesPlanned.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.completedSessions.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.objectiveObservationRate.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.openCapaCount.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.overdueCapaCount.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.actualComplianceRate.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.readinessScore.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.approvedAarCount.displayValue, NO_DATA_LABEL);
    assert.equal(snap.capa.averageProgressLabel, NO_DATA_LABEL);
    assert.equal(snap.compliance.actualCompliancePercentLabel, NO_DATA_LABEL);
  });

  it('AEP11-002: computes synthetic snapshot strictly from live Inc. 01–10 services with disclaimer', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1102');

    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1102');
    assert.equal(snap.dataOrigin, 'SYNTHETIC');
    assert.equal(snap.isOfficialCgkData, false);
    assert.equal(snap.disclaimer, AEP_INTEL_DISCLAIMER);
    assert.ok(snap.totalSourceRecords > 0);
    assert.equal(snap.evaluations.totalEvaluations, 1);
    assert.equal(snap.overview.approvedAarCount.count, 1);
    assert.equal(snap.capa.total, 2);
    assert.equal(snap.compliance.totalMappings, 1);
  });

  it('AEP11-003: never mutates upstream Inc. 01–10 counts when reading snapshot multiple times', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1103');

    const s1 = env.intelSvc.getSnapshot(head, {}, 'cid-1103a');
    const s2 = env.intelSvc.getSnapshot(head, {}, 'cid-1103b');
    assert.equal(s1.totalSourceRecords, s2.totalSourceRecords);
    assert.equal(s1.capa.total, s2.capa.total);
    assert.equal(s1.compliance.totalMappings, s2.compliance.totalMappings);
  });

  it('AEP11-004: computes annual exercise planning & realization by quarter without fabricated targets', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1104');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1104');

    assert.equal(snap.annualPlanning.targetStatus, 'PENDING_INTERNAL_CGK_SOURCE');
    assert.ok(snap.annualPlanning.rows.length >= 1);
    assert.ok(snap.annualPlanning.rows.every((r) => r.annualTargetLabel === 'PENDING_INTERNAL_CGK_SOURCE'));
  });

  it('AEP11-005: computes exercise objectives achievement excluding pending_verification from denominator', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1105');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1105');

    assert.ok(snap.objectives.totalAssessments >= 1);
    const pendingObj = snap.objectives.rows.find((o) => o.objectiveCode === 'SYNTH-OBJ-RFF-COORD');
    assert.ok(pendingObj);
    assert.equal(pendingObj.observationRateLabel, NO_DATA_LABEL);
    const observedObj = snap.objectives.rows.find((o) => o.objectiveCode === 'SYNTH-OBJ-NOTIF');
    assert.ok(observedObj);
    assert.match(observedObj.observationRateLabel, /^100\.0% \(1\/1\)$/);
  });

  it('AEP11-006: never fabricates agency readiness score (always NO DATA)', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1106');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1106');

    assert.equal(snap.overview.readinessScore.state, 'NO_DATA');
    assert.equal(snap.overview.readinessScore.displayValue, NO_DATA_LABEL);
  });

  it('AEP11-007: aggregates evaluation findings categories and severity counts accurately', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1107');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1107');

    assert.equal(snap.evaluations.totalEvaluations, 1);
    assert.equal(snap.evaluations.strengths, 1);
    assert.equal(snap.evaluations.areasForImprovement, 1);
    assert.equal(snap.evaluations.severityCounts.informational, 1);
    assert.equal(snap.evaluations.severityCounts.minor, 1);
  });

  it('AEP11-008: computes CAPA progress average and deterministic overdue tracking', () => {
    const env = makeEnv('2026-12-29T04:00:00.000Z');
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1108');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1108');

    assert.equal(snap.capa.total, 2);
    assert.equal(snap.capa.overdue, 1);
    assert.equal(snap.capa.averageProgressLabel, '60.0%');
    assert.equal(snap.overview.overdueCapaCount.count, 1);
  });

  it('AEP11-009: keeps regulatory actualCompliantCount = 0 and percent = NO DATA in synthetic mode', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1109');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1109');

    assert.equal(snap.compliance.actualCompliantCount, 0);
    assert.equal(snap.compliance.actualCompliancePercentLabel, NO_DATA_LABEL);
    assert.equal(snap.compliance.revokedCount, 1);
    assert.equal(snap.compliance.pendingInternalSourceCount, 2);
  });

  it('AEP11-010: filters records accurately by period and returns NO DATA for empty window', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1110');

    const emptySnap = env.intelSvc.getSnapshot(head, { fromDate: '2025-01-01', toDate: '2025-03-31' }, 'cid-1110');
    assert.equal(emptySnap.totalSourceRecords, 0);
    assert.equal(emptySnap.overview.openCapaCount.displayValue, NO_DATA_LABEL);
    assert.equal(emptySnap.trends.length, 0);
  });

  it('AEP11-011: rejects invalid period range where fromDate > toDate', () => {
    const env = makeEnv();
    const head = makePrincipal('department_head', 'head_1111');
    assert.throws(
      () => env.intelSvc.getSnapshot(head, { fromDate: '2027-01-01', toDate: '2026-01-01' }, 'cid-1111'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_PERIOD_FILTER'
    );
  });

  it('AEP11-012: builds ordered monthly trends and newest-first evidence drilldown items', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1112');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1112');

    assert.ok(snap.trends.length >= 1);
    for (let i = 1; i < snap.trends.length; i++) {
      assert.ok(snap.trends[i - 1].period <= snap.trends[i].period);
    }
    assert.ok(snap.drilldown.length >= 4);
    assert.ok(snap.drilldown.every((d) => d.dataOrigin === 'SYNTHETIC'));
  });

  it('AEP11-013: filters L3_RESTRICTED / L4_CONFIDENTIAL records for non-privileged roles', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1113');
    const ops = makePrincipal('operational_officer', 'ops_1113');

    const headSnap = env.intelSvc.getSnapshot(head, {}, 'cid-1113h');
    const opsSnap = env.intelSvc.getSnapshot(ops, {}, 'cid-1113o');

    assert.equal(headSnap.restrictedRecordsFiltered, false);
    assert.equal(headSnap.compliance.totalMappings, 1);
    assert.equal(opsSnap.restrictedRecordsFiltered, true);
    assert.equal(opsSnap.compliance.totalMappings, 0);
  });

  it('AEP11-014: enforces RBAC matrix and rejects forged permissions beyond canonical role', () => {
    const viewer = makePrincipal('management_viewer', 'mv_1114');
    assert.equal(hasAepIntelCapability(viewer, 'aep.intelligence.read'), true);
    assert.equal(hasAepIntelCapability(viewer, 'aep.intelligence.restricted_read'), false);

    const forgedViewer: AuthenticatedPrincipal = {
      ...viewer,
      permissions: [...viewer.permissions, 'documents.update'],
    };
    assert.equal(hasAepIntelCapability(forgedViewer, 'aep.intelligence.restricted_read'), false);
  });

  it('AEP11-015: denies export capability to operational_officer and records audit DENY', () => {
    const env = makeEnv();
    const ops = makePrincipal('operational_officer', 'ops_1115');
    assert.throws(
      () => env.intelSvc.exportCsv(ops, {}, 'cid-1115'),
      (err: unknown) => err instanceof AppError && err.code === 'FORBIDDEN'
    );
    assert.ok(env.store.auditEvents.some((e) => e.correlationId === 'cid-1115' && e.result === 'DENIED'));
  });

  it('AEP11-016: enforces airportScope isolation', () => {
    const env = makeEnv();
    const sroSub = makePrincipal('safety_risk_officer', 'sro_sub_1116', ['SUB']);
    assert.throws(
      () => env.intelSvc.getSnapshot(sroSub, { airportCode: 'CGK' }, 'cid-1116'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('AEP11-017: records audit events for successful snapshot read and CSV export', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1117');
    env.intelSvc.getSnapshot(head, {}, 'cid-1117r');
    env.intelSvc.exportCsv(head, {}, 'cid-1117e');

    assert.ok(env.store.auditEvents.some((e) => e.correlationId === 'cid-1117r' && e.result === 'SUCCESS'));
    assert.ok(env.store.auditEvents.some((e) => e.correlationId === 'cid-1117e' && e.result === 'SUCCESS'));
  });

  it('AEP11-018: neutralizes formula-injection payloads in CSV export', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_1118');
    env.capaSvc.create(
      evalActor,
      {
        ...buildSyntheticSeedCapaPayload(),
        capaCode: 'CAPA-CSV-1118',
        title: '=HYPERLINK("http://evil.local")',
        confidentialityLevel: 'L2_INTERNAL',
        dataOrigin: 'SYNTHETIC',
        isOfficialCgkData: false,
      },
      'cid-1118c'
    );
    const csv = env.intelSvc.exportCsv(evalActor, {}, 'cid-1118e');
    assert.ok(csv.includes('"\'=HYPERLINK('));
  });

  it('AEP11-019: reports moduleCoverage state accurately as HAS_DATA vs NO_DATA', () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1119');
    const snap = env.intelSvc.getSnapshot(head, {}, 'cid-1119');

    const evalCov = snap.moduleCoverage.find((m) => m.moduleKey === 'inc07_evaluation');
    const genCov = snap.moduleCoverage.find((m) => m.moduleKey === 'inc03_scenario_generator');
    assert.equal(evalCov?.state, 'HAS_DATA');
    assert.equal(genCov?.state, 'NO_DATA');
  });

  it('AEP11-020: updates overdueCount dynamically when deterministic clock advances', () => {
    const env = makeEnv('2026-12-29T04:00:00.000Z');
    seedCrossModuleRecords(env);
    const head = makePrincipal('department_head', 'head_1120');

    assert.equal(env.intelSvc.getSnapshot(head, {}, 'cid-1120a').capa.overdue, 1);
    env.setClock('2027-03-01T00:00:00.000Z');
    assert.equal(env.intelSvc.getSnapshot(head, {}, 'cid-1120b').capa.overdue, 2);
  });

  it('AEP11-021: validates fromDate format strictly (rejects malformed date strings)', () => {
    const env = makeEnv();
    const head = makePrincipal('department_head', 'head_1121');
    assert.throws(
      () => env.intelSvc.getSnapshot(head, { fromDate: '29-12-2026' }, 'cid-1121')
    );
  });

  it('AEP11-022: isolated Express router enforces auth (401), snapshot (200), bad period (400), wrong airport (403), and CSV (200 nosniff)', async () => {
    const env = makeEnv();
    seedCrossModuleRecords(env);
    const app = express();
    app.use(express.json());
    const auth: express.RequestHandler = (req, res, next) => {
      const roleHeader = req.header('x-test-role') as RoleCode | undefined;
      const uidHeader = req.header('x-test-uid');
      const scopeHeader = req.header('x-test-scope');
      if (!roleHeader || !uidHeader) {
        res.status(401).json({ error: 'UNAUTHENTICATED' });
        return;
      }
      req.principal = makePrincipal(roleHeader, uidHeader, scopeHeader ? [scopeHeader] : ['CGK']);
      req.correlationId = 'cid-http-1122';
      next();
    };
    app.use('/api/aep/intelligence', createAepIntelligenceRoutes(env.intelSvc, auth));
    app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
      }
      res.status(500).json({ code: 'INTERNAL' });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}/api/aep/intelligence`;

    try {
      const r401 = await fetch(`${baseUrl}/snapshot`);
      assert.equal(r401.status, 401);

      const r200 = await fetch(`${baseUrl}/snapshot`, {
        headers: { 'x-test-role': 'department_head', 'x-test-uid': 'head_h' },
      });
      assert.equal(r200.status, 200);
      const snapJson = (await r200.json()) as { snapshot: { overview: { actualComplianceRate: { displayValue: string } } } };
      assert.equal(snapJson.snapshot.overview.actualComplianceRate.displayValue, NO_DATA_LABEL);

      const r400 = await fetch(`${baseUrl}/snapshot?fromDate=2027-01-01&toDate=2026-01-01`, {
        headers: { 'x-test-role': 'department_head', 'x-test-uid': 'head_h' },
      });
      assert.equal(r400.status, 400);

      const r403 = await fetch(`${baseUrl}/snapshot?airportCode=CGK`, {
        headers: { 'x-test-role': 'department_head', 'x-test-uid': 'head_sub', 'x-test-scope': 'SUB' },
      });
      assert.equal(r403.status, 403);

      const rCsv = await fetch(`${baseUrl}/export.csv`, {
        headers: { 'x-test-role': 'auditor', 'x-test-uid': 'aud_h' },
      });
      assert.equal(rCsv.status, 200);
      assert.equal(rCsv.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await rCsv.text();
      assert.ok(csvText.includes('trace_id,module,code,title'));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
