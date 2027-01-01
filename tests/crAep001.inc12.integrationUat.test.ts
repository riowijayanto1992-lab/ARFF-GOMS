/**
 * ARFF CORE — CR-AEP-001 Increment 12
 * End-to-End Integration, Security & Automated UAT Suite (AEP12-001 .. AEP12-016).
 *
 * NOTE: Visual/live-browser rendering UAT is explicitly tracked as
 * NOT TESTED (NO LIVE BROWSER TOOL) in the UAT report.
 * Zero New Dependencies · Zero Active AI API · USD 0 · Non-Production Synthetic Only.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import { buildSyntheticSeedEvalPayload } from '../shared/aepEvaluation.ts';
import { buildSyntheticSeedAarPayload } from '../shared/aepAar.ts';
import { buildSyntheticSeedCapaPayload } from '../shared/aepCapa.ts';
import { buildSyntheticSeedCompliancePayload } from '../shared/aepCompliance.ts';
import { NO_DATA_LABEL } from '../shared/aepIntelligence.ts';
import { getRoleName, getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { AuditService } from '../server/services/auditService.ts';
import { AppError } from '../server/security/sanitize.ts';
import {
  AEP_WORKSPACE_MODULES,
  createAepSyntheticWorkspace,
  createAepWorkspaceRoutes,
} from '../server/routes/aepWorkspaceRoutes.ts';

function makePrincipal(
  role: RoleCode,
  uid: string,
  airportScope: string[] = ['CGK']
): AuthenticatedPrincipal {
  const now = new Date().toISOString();
  return {
    uid,
    displayName: `UAT ${role} (${uid})`,
    email: `${uid}@synthetic.uat`,
    department: 'ARFF UAT',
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

function makeWorkspaceEnv(isProd = false) {
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const ws = createAepSyntheticWorkspace(audit, {
    nowProvider: () => Date.parse('2026-12-29T04:45:00.000Z'),
    seedSynthetic: true,
  });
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
    req.correlationId = req.header('x-corr-id') ?? 'cid-inc12';
    next();
  };
  app.use('/api/aep', createAepWorkspaceRoutes(ws, auth, { isProduction: () => isProd }));
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ code: err.code, message: err.message });
      return;
    }
    res.status(500).json({ code: 'INTERNAL' });
  });
  return { store, audit, ws, app };
}

async function withServer(app: express.Express, fn: (baseUrl: string) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}/api/aep`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function buildL3Chain(ws: ReturnType<typeof createAepSyntheticWorkspace>) {
  const sro = makePrincipal('safety_risk_officer', 'sro_e2e');
  const head = makePrincipal('department_head', 'head_e2e');
  const auditor = makePrincipal('auditor', 'aud_e2e');

  const scenarios = ws.scenarioBuilder.list(sro, {}, 'cid-e2e-scn');
  const evalRec = ws.evalService.createDraft(
    sro,
    { ...buildSyntheticSeedEvalPayload(), confidentialityLevel: 'L3_RESTRICTED', dataOrigin: 'SYNTHETIC', isOfficialCgkData: false },
    'cid-e2e-eval'
  );
  const aarDraft = ws.aarService.createDraft(
    sro,
    {
      ...buildSyntheticSeedAarPayload(),
      confidentialityLevel: 'L3_RESTRICTED',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      lineage: { ...buildSyntheticSeedAarPayload().lineage, sourceEvaluationId: evalRec.evaluationId },
    },
    'cid-e2e-aar'
  );
  ws.aarService.submitForReview(sro, aarDraft.aarId, 'cid-e2e-aar-s');
  const aarApproved = ws.aarService.decideReview(
    head,
    aarDraft.aarId,
    { decision: 'approved', comment: 'Approved L3 AAR in E2E.' },
    'cid-e2e-aar-a'
  );
  const capa = ws.capaService.create(
    sro,
    {
      ...buildSyntheticSeedCapaPayload(),
      picUid: 'pic_e2e_exec',
      picName: 'PIC Pelaksana E2E',
      confidentialityLevel: 'L3_RESTRICTED',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      lineage: {
        ...buildSyntheticSeedCapaPayload().lineage,
        sourceEvaluationId: evalRec.evaluationId,
        sourceAarId: aarApproved.aarId,
      },
    },
    'cid-e2e-capa'
  );
  const comp = ws.complianceService.create(
    sro,
    {
      ...buildSyntheticSeedCompliancePayload(),
      confidentialityLevel: 'L3_RESTRICTED',
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      isActualComplianceClaim: false,
      lineage: {
        ...buildSyntheticSeedCompliancePayload().lineage,
        sourceScenarioId: scenarios[0]?.scenarioId ?? null,
        sourceEvaluationId: evalRec.evaluationId,
        sourceAarId: aarApproved.aarId,
        sourceCapaIds: [capa.capaId],
      },
    },
    'cid-e2e-comp'
  );
  return { sro, head, auditor, scenarios, evalRec, aarApproved, capa, comp };
}

describe('CR-AEP-001 Increment 12 — Integration, Security & Automated UAT (AEP12-001..AEP12-016)', () => {
  it('AEP12-001: workspace manifest includes preserved existing modules and all 11 CR-AEP-001 increments', async () => {
    const env = makeWorkspaceEnv(false);
    await withServer(env.app, async (base) => {
      const r = await fetch(`${base}/workspace/manifest`, {
        headers: { 'x-test-role': 'department_head', 'x-test-uid': 'head_1201' },
      });
      assert.equal(r.status, 200);
      const body = (await r.json()) as {
        totalModules: number;
        mountedOnFrozenServerApp: boolean;
        modules: { id: string; mode: string }[];
      };
      assert.equal(body.mountedOnFrozenServerApp, false);
      assert.equal(body.totalModules, AEP_WORKSPACE_MODULES.length);
      assert.ok(body.modules.some((m) => m.id === 'legacy_schedules' && m.mode === 'EXISTING_PRESERVED'));
      assert.ok(body.modules.some((m) => m.id === 'legacy_scenarios' && m.mode === 'EXISTING_PRESERVED'));
      assert.ok(body.modules.some((m) => m.id === 'legacy_attendance' && m.mode === 'EXISTING_PRESERVED'));
      assert.ok(body.modules.some((m) => m.id === 'inc11_intelligence' && m.mode === 'SYNTHETIC_ONLY'));
    });
  });

  it('AEP12-002: fail-closed production guard blocks synthetic workspace with 403 in production', async () => {
    const env = makeWorkspaceEnv(true);
    await withServer(env.app, async (base) => {
      const r = await fetch(`${base}/workspace/manifest`, {
        headers: { 'x-test-role': 'system_administrator', 'x-test-uid': 'admin_prod' },
      });
      assert.equal(r.status, 403);
      const body = (await r.json()) as { code: string };
      assert.equal(body.code, 'SYNTHETIC_MODULE_BLOCKED_IN_PRODUCTION');
    });
  });

  it('AEP12-003: unauthenticated requests to unified workspace return 401', async () => {
    const env = makeWorkspaceEnv(false);
    await withServer(env.app, async (base) => {
      for (const path of ['/workspace/manifest', '/compliance/register', '/intelligence/snapshot']) {
        const r = await fetch(`${base}${path}`);
        assert.equal(r.status, 401);
      }
    });
  });

  it('AEP12-004: executes full E2E synthetic lineage chain with SHA-256 integrity and traceability', () => {
    const env = makeWorkspaceEnv(false);
    const { head, evalRec, aarApproved, capa, comp } = buildL3Chain(env.ws);

    assert.equal(env.ws.aarService.verifySnapshotIntegrity(aarApproved.aarId).valid, true);
    assert.equal(env.ws.capaService.verifySnapshotIntegrity(capa.capaId).valid, true);
    assert.equal(env.ws.complianceService.verifySnapshotIntegrity(comp.mappingId).valid, true);

    assert.equal(comp.payload.lineage.sourceEvaluationId, evalRec.evaluationId);
    assert.equal(comp.payload.lineage.sourceAarId, aarApproved.aarId);
    assert.ok(comp.payload.lineage.sourceCapaIds.includes(capa.capaId));

    const snap = env.ws.intelligenceService.getSnapshot(head, {}, 'cid-e2e-snap');
    assert.ok(snap.drilldown.some((d) => d.traceId === aarApproved.aarId));
    assert.ok(snap.drilldown.some((d) => d.traceId === capa.capaId));
    assert.ok(snap.drilldown.some((d) => d.traceId === comp.mappingId));
  });

  it('AEP12-005: propagates L3_RESTRICTED confidentiality and filters non-privileged roles end-to-end', () => {
    const env = makeWorkspaceEnv(false);
    const { comp } = buildL3Chain(env.ws);
    const ops = makePrincipal('operational_officer', 'ops_1205');

    assert.equal(comp.confidentialityLevel, 'L3_RESTRICTED');
    assert.throws(
      () => env.ws.complianceService.getById(ops, comp.mappingId, 'cid-1205-c'),
      (err: unknown) => err instanceof AppError && err.code === 'DOCUMENT_RESTRICTED'
    );
    const opsSnap = env.ws.intelligenceService.getSnapshot(ops, {}, 'cid-1205-i');
    assert.equal(opsSnap.restrictedRecordsFiltered, true);
    assert.equal(opsSnap.compliance.totalMappings, 0);
  });

  it('AEP12-006: enforces SoD end-to-end across Compliance review and CAPA verification', () => {
    const env = makeWorkspaceEnv(false);
    const { sro, capa, comp } = buildL3Chain(env.ws);

    env.ws.complianceService.submitForReview(sro, comp.mappingId, 'cid-1206-cs');
    assert.throws(
      () =>
        env.ws.complianceService.review(
          sro,
          comp.mappingId,
          { decision: 'approve', comment: 'Self-approval attempt.' },
          'cid-1206-cr'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    env.ws.capaService.updateProgress(sro, capa.capaId, { progressPercent: 100, note: 'Done' }, 'cid-1206-cp');
    env.ws.capaService.addCompletionEvidence(
      sro,
      capa.capaId,
      { label: 'Bukti E2E', summary: 'Lampiran sintetis', sourceRef: 'OBS-E2E-1' },
      'cid-1206-ce'
    );
    env.ws.capaService.submitForVerification(sro, capa.capaId, 'cid-1206-csv');
    assert.throws(
      () =>
        env.ws.capaService.recordEffectivenessVerification(
          sro,
          capa.capaId,
          { methodSummary: 'Self verification try', outcome: 'effective_observed' },
          'cid-1206-cv'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_CAPA_INDEPENDENCE_VIOLATION'
    );
  });

  it('AEP12-007: enforces executive approval gate for L3_RESTRICTED across Compliance', () => {
    const env = makeWorkspaceEnv(false);
    const { sro, head, comp } = buildL3Chain(env.ws);
    const otherSro = makePrincipal('safety_risk_officer', 'sro_other_1207');

    env.ws.complianceService.submitForReview(sro, comp.mappingId, 'cid-1207-s');
    assert.throws(
      () =>
        env.ws.complianceService.review(
          otherSro,
          comp.mappingId,
          { decision: 'approve', comment: 'Non-executive approval.' },
          'cid-1207-x'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'EXECUTIVE_APPROVAL_REQUIRED'
    );
    const ok = env.ws.complianceService.review(
      head,
      comp.mappingId,
      { decision: 'approve', comment: 'Executive approval OK (non-actual).' },
      'cid-1207-ok'
    );
    assert.equal(ok.status, 'approved');
    assert.equal(ok.isActualComplianceRecord, false);
  });

  it('AEP12-008: preserves strict NO DATA honesty across integrated Intelligence snapshot', () => {
    const env = makeWorkspaceEnv(false);
    const { head } = buildL3Chain(env.ws);
    const snap = env.ws.intelligenceService.getSnapshot(head, {}, 'cid-1208');

    assert.equal(snap.overview.actualComplianceRate.displayValue, NO_DATA_LABEL);
    assert.equal(snap.overview.readinessScore.displayValue, NO_DATA_LABEL);
    assert.equal(snap.compliance.actualCompliantCount, 0);
    assert.equal(snap.annualPlanning.targetStatus, 'PENDING_INTERNAL_CGK_SOURCE');
  });

  it('AEP12-009: keeps revoked PM 83/2017 flagged and AEP/SOP CGK PENDING_INTERNAL_CGK_SOURCE', () => {
    const env = makeWorkspaceEnv(false);
    const { head } = buildL3Chain(env.ws);
    const reg = env.ws.complianceService.getVerifiedRegister(head, 'cid-1209');
    assert.equal(reg.find((r) => r.requirementId === 'REG-ID-PM-83-2017')?.effectiveStatus, 'revoked');
    assert.equal(
      reg.find((r) => r.requirementId === 'REG-CGK-AEP-INTERNAL')?.sourceVerificationStatus,
      'PENDING_INTERNAL_CGK_SOURCE'
    );
  });

  it('AEP12-010: enforces airportScope isolation across unified HTTP routes', async () => {
    const env = makeWorkspaceEnv(false);
    await withServer(env.app, async (base) => {
      const r = await fetch(`${base}/intelligence/snapshot?airportCode=CGK`, {
        headers: {
          'x-test-role': 'department_head',
          'x-test-uid': 'head_sub',
          'x-test-scope': 'SUB',
        },
      });
      assert.equal(r.status, 403);
    });
  });

  it('AEP12-011: records audit trail for both SUCCESS and DENIED events across E2E chain', () => {
    const env = makeWorkspaceEnv(false);
    const { comp } = buildL3Chain(env.ws);
    const ops = makePrincipal('operational_officer', 'ops_1211');
    try {
      env.ws.complianceService.getById(ops, comp.mappingId, 'cid-1211-deny');
    } catch {
      // expected
    }
    assert.ok(env.store.auditEvents.some((e) => e.result === 'SUCCESS'));
    assert.ok(env.store.auditEvents.some((e) => e.correlationId === 'cid-1211-deny' && e.result === 'DENIED'));
  });

  it('AEP12-012: serves nosniff CSV exports across CAPA, Compliance, and Intelligence routes', async () => {
    const env = makeWorkspaceEnv(false);
    const { comp } = buildL3Chain(env.ws);
    await withServer(env.app, async (base) => {
      const headers = { 'x-test-role': 'department_head', 'x-test-uid': 'head_csv' };
      const r1 = await fetch(`${base}/capa/export.csv`, { headers });
      const r2 = await fetch(`${base}/compliance/${comp.mappingId}/export.csv`, { headers });
      const r3 = await fetch(`${base}/intelligence/export.csv`, { headers });
      for (const r of [r1, r2, r3]) {
        assert.equal(r.status, 200);
        assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
      }
    });
  });

  it('AEP12-013: verifies Asia/Jakarta (WIB) dynamic greeting boundaries and colon HH:mm:ss format', () => {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const greet = (h: number) =>
      h >= 4 && h <= 10 ? 'Selamat Pagi' : h >= 11 && h <= 14 ? 'Selamat Siang' : h >= 15 && h <= 17 ? 'Selamat Sore' : 'Selamat Malam';
    const cases: [string, string, string][] = [
      ['2026-12-28T20:59:59Z', '03:59:59', 'Selamat Malam'],
      ['2026-12-28T21:00:00Z', '04:00:00', 'Selamat Pagi'],
      ['2026-12-29T03:59:59Z', '10:59:59', 'Selamat Pagi'],
      ['2026-12-29T04:00:00Z', '11:00:00', 'Selamat Siang'],
      ['2026-12-29T07:59:59Z', '14:59:59', 'Selamat Siang'],
      ['2026-12-29T08:00:00Z', '15:00:00', 'Selamat Sore'],
      ['2026-12-29T10:59:59Z', '17:59:59', 'Selamat Sore'],
      ['2026-12-29T11:00:00Z', '18:00:00', 'Selamat Malam'],
      ['2026-12-29T17:00:00Z', '00:00:00', 'Selamat Malam'],
    ];
    for (const [utc, expectedClock, expectedGreeting] of cases) {
      const parts = fmt.formatToParts(new Date(utc));
      const pick = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '00';
      const h = Number(pick('hour')) % 24;
      const clock = `${String(h).padStart(2, '0')}:${pick('minute')}:${pick('second')}`;
      assert.equal(clock, expectedClock);
      assert.equal(greet(h), expectedGreeting);
    }
  });

  it('AEP12-014: confirms frozen server/app.ts does NOT mount synthetic CR-AEP-001 routes', () => {
    const appSrc = fs.readFileSync('server/app.ts', 'utf8');
    assert.equal(/aepWorkspaceRoutes|aepComplianceRoutes|aepIntelligenceRoutes|aepCapaRoutes/.test(appSrc), false);
  });

  it('AEP12-015: confirms existing ExerciseManagementPage preserves Jadwal Latihan, Skenario AEP, and Kehadiran Personel', () => {
    const exSrc = fs.readFileSync('src/pages/ExerciseManagementPage.tsx', 'utf8');
    assert.ok(exSrc.includes('Jadwal Latihan PKP-PK'));
    assert.ok(exSrc.includes('Skenario AEP'));
    assert.ok(exSrc.includes('Kehadiran Personel'));
  });

  it('AEP12-016: confirms DashboardPage Hero Banner implements Asia/Jakarta greeting and timer cleanup (hero clock retired per CR-BRAND-001 ADDENDUM-02; top-right WIB clock retained in AppShell)', () => {
    const dashSrc = fs.readFileSync('src/pages/DashboardPage.tsx', 'utf8');
    const shellSrc = fs.readFileSync('src/components/AppShell.tsx', 'utf8');
    assert.ok(dashSrc.includes('Asia/Jakarta'));
    assert.ok(dashSrc.includes('Selamat Pagi'));
    assert.ok(dashSrc.includes('Selamat Siang'));
    assert.ok(dashSrc.includes('Selamat Sore'));
    assert.ok(dashSrc.includes('Selamat Malam'));
    assert.ok(!dashSrc.includes('Waktu Lokal · WIB'));
    assert.ok(!dashSrc.includes('clockLabel'));
    assert.ok(dashSrc.includes('clearTimeout'));
    assert.ok(dashSrc.includes('clearInterval'));
    assert.ok(shellSrc.includes('Asia/Jakarta'));
    assert.ok(shellSrc.includes('{timeLabel} WIB'));
  });
});
