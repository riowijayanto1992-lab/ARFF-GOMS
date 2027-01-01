/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Comprehensive Unit, Security, Read-Only Inc. 01 Integration, Passive ARFF ACADEMY Port,
 * Cross-Midnight Conflict Validation, Shift Swap SoD, Immutability, Versioning, Rollback,
 * Anti-PII, SHA-256 Integrity & Isolated HTTP Router Tests.
 *
 * Run standalone (zero mutation to frozen package.json):
 *   NODE_ENV=test node --import tsx --test tests/crOps001.inc02.opsPersonnel.test.ts
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import {
  ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR,
  OPS_EXCLUDED_EXISTING_MODULES,
  OPS_PERSONNEL_RBAC_MATRIX,
  hasOpsPersonnelCapability,
  shiftsOverlap,
} from '../shared/opsPersonnel.ts';
import { getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { AppError } from '../server/security/sanitize.ts';
import { AuditService } from '../server/services/auditService.ts';
import { OpsMasterDataService } from '../server/services/ops/opsMasterDataService.ts';
import { InMemoryOpsPersonnelRepository } from '../server/services/ops/opsPersonnelRepository.ts';
import { OpsPersonnelService } from '../server/services/ops/opsPersonnelService.ts';
import { createOpsPersonnelRoutes } from '../server/routes/opsPersonnelRoutes.ts';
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
  const repo = new InMemoryOpsPersonnelRepository();
  const service = new OpsPersonnelService(audit, masterData, {
    repository: repo,
    seedSynthetic: true,
  });
  return { store, audit, masterData, repo, service };
}

describe('CR-OPS-001 Inc. 02 — Personnel & Shift Management', () => {
  it('integrates read-only with Inc. 01 stations without mutating them and blocks unknown stations', () => {
    const { masterData, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');

    const beforeStations = masterData.list(head, { domain: 'station' }, 'corr-st-before');
    assert.equal(beforeStations.length, 2);

    const roStations = service.getReadOnlyStations(head, 'corr-st-ro');
    assert.equal(roStations.length, 2);
    assert.ok(roStations.every((s) => s.source === 'CR_OPS_001_INC01_READONLY'));

    // Unknown station rejected
    assert.throws(
      () =>
        service.createRosterEntry(
          maker,
          {
            shiftDate: '2027-01-02',
            pletonCode: 'PLT-A',
            shiftCode: 'SHIFT-PAGI',
            stationCode: 'STA-DOES-NOT-EXIST',
            dutyPositionCode: 'POS-SYNTH-OPR',
            personnelId: 'per_synth_02',
            rosterNote: 'Invalid station reference test',
          },
          'corr-bad-st'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_STATION_REFERENCE'
    );

    const afterStations = masterData.list(head, { domain: 'station' }, 'corr-st-after');
    assert.deepEqual(
      afterStations.map((s) => s.snapshotSha256),
      beforeStations.map((s) => s.snapshotSha256)
    );
  });

  it('never uses documents.delete proxy and enforces layered RBAC, airportScope & L3 confidentiality', () => {
    const { service } = setupHarness();
    for (const [cap, rule] of Object.entries(OPS_PERSONNEL_RBAC_MATRIX)) {
      assert.notEqual(
        rule.basePermission,
        'documents.delete',
        `Capability ${cap} must not use documents.delete proxy`
      );
    }

    const officer = makePrincipal('u_off', 'operational_officer', ['CGK']);
    const headCgk = makePrincipal('u_head', 'department_head', ['CGK']);
    const headSub = makePrincipal('u_sub', 'department_head', ['SUB']);

    assert.equal(hasOpsPersonnelCapability(officer, 'ops.attendance.record'), true);
    assert.equal(hasOpsPersonnelCapability(officer, 'ops.roster.approve'), false);
    assert.equal(hasOpsPersonnelCapability(officer, 'ops.personnel.restricted_read'), false);

    // L3 personnel & roster hidden from operational_officer
    assert.equal(
      service.listProfiles(officer, 'corr-off-p').some((p) => p.recordId === 'per_synth_06'),
      false
    );
    assert.equal(
      service.listRoster(officer, {}, 'corr-off-r').some((r) => r.recordId === 'rst_synth_06'),
      false
    );
    assert.throws(
      () => service.getRosterById(officer, 'rst_synth_06', 'corr-off-l3'),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_ACCESS_DENIED'
    );

    // L3 visible to CGK department_head
    assert.equal(
      service.listProfiles(headCgk, 'corr-head-p').some((p) => p.recordId === 'per_synth_06'),
      true
    );

    // Cross-airport blocked fail-closed
    assert.equal(service.listProfiles(headSub, 'corr-sub-p').length, 0);
    assert.throws(
      () => service.getRosterById(headSub, 'rst_synth_01', 'corr-sub-get'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('rejects PII patterns and non-SYNTHETIC / official CGK claims', () => {
    const { service } = setupHarness();
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    assert.throws(
      () =>
        service.createProfile(
          sup,
          {
            employeeCode: 'SYN-PII-01',
            displayLabel: 'budi@real-airport.co.id',
            pletonCode: 'PLT-A',
            defaultStationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-OPR',
            operationalRoleLabel: 'Operator Sintetis',
            assignmentNote: 'Attempt PII email',
          },
          'corr-pii-email'
        ),
      ZodError
    );

    assert.throws(
      () =>
        service.createProfile(
          sup,
          {
            employeeCode: 'SYN-PII-02',
            displayLabel: 'Personel Sintetis 3174011234567890',
            pletonCode: 'PLT-A',
            defaultStationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-OPR',
            operationalRoleLabel: 'Operator Sintetis',
            assignmentNote: 'Attempt NIK pattern',
          },
          'corr-pii-nik'
        ),
      ZodError
    );

    assert.throws(
      () =>
        service.createRosterEntry(
          sup,
          {
            shiftDate: '2027-01-03',
            pletonCode: 'PLT-A',
            shiftCode: 'SHIFT-PAGI',
            stationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-OPR',
            personnelId: 'per_synth_02',
            rosterNote: 'Attempt official CGK claim',
            dataOrigin: 'OFFICIAL_CGK',
          },
          'corr-official'
        ),
      (err: unknown) =>
        err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
  });

  it('detects same-day and cross-midnight schedule conflicts deterministically', () => {
    const { service } = setupHarness();
    const sup = makePrincipal('u_sup', 'arff_supervisor');

    // Pure overlap check: 22:00-06:00 on 2026-12-30 overlaps 05:00-09:00 on 2026-12-31
    assert.equal(
      shiftsOverlap(
        { shiftDate: '2026-12-30', startTime: '22:00', endTime: '06:00', crossesMidnight: true },
        { shiftDate: '2026-12-31', startTime: '05:00', endTime: '09:00', crossesMidnight: false }
      ),
      true
    );
    // Back-to-back touching boundary does NOT overlap: 22:00-06:00 ends at 06:00, next starts 06:00
    assert.equal(
      shiftsOverlap(
        { shiftDate: '2026-12-30', startTime: '22:00', endTime: '06:00', crossesMidnight: true },
        { shiftDate: '2026-12-31', startTime: '06:00', endTime: '14:00', crossesMidnight: false }
      ),
      false
    );

    // Same-day overlap against seeded rst_synth_01 (per_synth_01 2026-12-30 06:00-14:00)
    assert.throws(
      () =>
        service.createRosterEntry(
          sup,
          {
            shiftDate: '2026-12-30',
            pletonCode: 'PLT-A',
            shiftCode: 'SHIFT-PAGI',
            startTime: '10:00',
            endTime: '16:00',
            stationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-OPR',
            personnelId: 'per_synth_01',
            rosterNote: 'Overlapping shift attempt',
          },
          'corr-conf-1'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SHIFT_CONFLICT'
    );

    // Cross-midnight overlap against seeded rst_synth_04 (per_synth_05 2026-12-30 22:00-06:00)
    assert.throws(
      () =>
        service.createRosterEntry(
          sup,
          {
            shiftDate: '2026-12-31',
            pletonCode: 'PLT-C',
            shiftCode: 'SHIFT-PAGI',
            startTime: '04:00',
            endTime: '12:00',
            stationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-LEAD',
            personnelId: 'per_synth_05',
            rosterNote: 'Cross-midnight conflict attempt',
          },
          'corr-conf-2'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SHIFT_CONFLICT'
    );
  });

  it('enforces maker-checker SoD on roster approval, immutable records, revise v+1, rollback & tamper check', () => {
    const { repo, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('u_maker', 'department_head');
    const checker = makePrincipal('u_checker', 'department_head');

    const v1 = service.createRosterEntry(
      maker,
      {
        shiftDate: '2027-01-05',
        pletonCode: 'PLT-A',
        shiftCode: 'SHIFT-PAGI',
        stationCode: 'STA-SYNTH-MAIN',
        dutyPositionCode: 'POS-SYNTH-OPR',
        personnelId: 'per_synth_02',
        rosterNote: 'Roster v1 awal sintetis',
      },
      'corr-v1'
    );
    service.submitRosterForReview(maker, v1.recordId, 'corr-v1-sub');

    // SoD self-approval blocked
    assert.throws(
      () =>
        service.decideRosterReview(
          makerAsHead,
          v1.recordId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'corr-v1-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    const v1App = service.decideRosterReview(
      checker,
      v1.recordId,
      { decision: 'approved', comment: 'Disetujui independen.' },
      'corr-v1-app'
    );
    const v1Hash = v1App.snapshotSha256;

    // Immutable check
    assert.throws(
      () =>
        service.updateRosterDraft(
          maker,
          v1.recordId,
          { rosterNote: 'Tampered note' },
          'corr-v1-imm'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'RECORD_IMMUTABLE'
    );

    // Revise v2 leaves v1 SHA-256 permanently intact
    const v2 = service.createRosterRevision(maker, v1.recordId, 'corr-v2-rev');
    assert.equal(v2.version, 2);
    assert.equal(service.verifyRosterIntegrity(checker, v1.recordId, 'corr-v1-ver').intact, true);
    assert.equal(service.getRosterById(checker, v1.recordId, 'corr-v1-get').snapshotSha256, v1Hash);

    service.updateRosterDraft(maker, v2.recordId, { rosterNote: 'Roster v2 diubah' }, 'corr-v2-upd');

    // Non-destructive rollback creates v3 draft with v1 content
    const v3 = service.rollbackRosterToVersion(
      checker,
      v2.recordId,
      v1.recordId,
      'Kembalikan catatan awal sintetis',
      'corr-v3-rb'
    );
    assert.equal(v3.version, 3);
    assert.equal(v3.approvalStatus, 'draft');
    assert.equal(v3.rosterNote, 'Roster v1 awal sintetis');

    // Tamper detection
    const raw = repo.findRosterById(v1.recordId)!;
    repo.saveRoster({ ...raw, rosterNote: 'MUTATED_DIRECTLY_IN_REPO' });
    assert.equal(
      service.verifyRosterIntegrity(checker, v1.recordId, 'corr-tamper').tamperDetected,
      true
    );
  });

  it('enforces SoD & conflict check on shift swap approval', () => {
    const { service } = setupHarness();
    const maker = makePrincipal('usr_synth_maker', 'arff_supervisor');
    const makerAsHead = makePrincipal('usr_synth_maker', 'department_head');
    const checker = makePrincipal('usr_synth_checker', 'department_head');

    // Seeded rst_synth_02 already has swapStatus=pending_review requested by usr_synth_maker
    assert.throws(
      () =>
        service.decideSwap(
          makerAsHead,
          'rst_synth_02',
          { decision: 'approved', comment: 'Self swap approve' },
          'corr-swap-sod'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );

    // Checker approves → creates immutable v2 assigned to per_synth_04
    const swapped = service.decideSwap(
      checker,
      'rst_synth_02',
      { decision: 'approved', comment: 'Tukar shift diverifikasi independen.' },
      'corr-swap-ok'
    );
    assert.equal(swapped.version, 2);
    assert.equal(swapped.personnelId, 'per_synth_04');
    assert.equal(swapped.swapStatus, 'approved');

    // Trying to swap rst_synth_01 (2026-12-30 06:00-14:00) with per_synth_04 (now already on 06:00-14:00) → SHIFT_CONFLICT
    assert.throws(
      () =>
        service.requestSwap(
          maker,
          'rst_synth_01',
          { swapWithPersonnelId: 'per_synth_04', reason: 'Attempt conflict swap' },
          'corr-swap-conf'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SHIFT_CONFLICT'
    );
  });

  it('rolls back repository atomically when mandatory audit write fails', () => {
    const { store, service } = setupHarness();
    const maker = makePrincipal('u_maker', 'arff_supervisor');
    const head = makePrincipal('u_head', 'department_head');
    const before = service.listRoster(head, { includeHistorical: true }, 'corr-b').length;

    store.faults.failNextAuditWrite = true;
    assert.throws(
      () =>
        service.createRosterEntry(
          maker,
          {
            shiftDate: '2027-01-10',
            pletonCode: 'PLT-B',
            shiftCode: 'SHIFT-SIANG',
            stationCode: 'STA-SYNTH-MAIN',
            dutyPositionCode: 'POS-SYNTH-OPR',
            personnelId: 'per_synth_04',
            rosterNote: 'Should roll back on audit fail',
          },
          'corr-aud-fail'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_WRITE_FAILED'
    );

    const after = service.listRoster(head, { includeHistorical: true }, 'corr-a').length;
    assert.equal(after, before);
  });

  it('keeps ARFF ACADEMY port passive fail-closed and reports INCOMPLETE_NO_BASELINE honestly', async () => {
    const { service } = setupHarness();
    const head = makePrincipal('u_head', 'department_head');

    assert.equal(ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR.status, 'CONTRACT_DEFINED_NOT_INTEGRATED');
    assert.equal(ARFF_ACADEMY_PASSIVE_PORT_DESCRIPTOR.networkCallsAllowed, false);
    assert.equal(OPS_EXCLUDED_EXISTING_MODULES.length, 4);

    const lookup = await service.lookupAcademyPort(head, 'SYN-PER-001', 'corr-port');
    assert.equal(lookup.validityStatus, 'STATUS_UNAVAILABLE');
    assert.equal(lookup.requirementStatus, 'PENDING_REGULATORY_BASELINE');
    assert.equal(lookup.networkCallMade, false);

    const dash = service.getShiftDashboard(head, '2026-12-30', 'corr-dash');
    assert.equal(dash.readinessState, 'INCOMPLETE_NO_BASELINE');
    assert.ok(dash.staffingGaps.length > 0);
    for (const row of dash.staffingGaps) {
      assert.equal(row.requiredCount, null);
      assert.equal(row.gapCount, null);
      assert.equal(row.readinessState, 'INCOMPLETE_NO_BASELINE');
      assert.equal(row.isActualCompliance, false);
    }
  });

  it('serves isolated Express router endpoints with auth, attendance, CSV nosniff & strict Zod', async () => {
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
    app.use('/api/ops-personnel', createOpsPersonnelRoutes(service, authMock));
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
    const base = `http://127.0.0.1:${addr.port}/api/ops-personnel`;

    try {
      const unauth = await fetch(`${base}/dashboard`);
      assert.equal(unauth.status, 401);

      const attRes = await fetch(`${base}/attendance`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'operational_officer',
        },
        body: JSON.stringify({
          rosterEntryId: 'rst_synth_03',
          status: 'present',
          note: 'Hadir shift siang sintetis',
        }),
      });
      assert.equal(attRes.status, 201);

      // Strict Zod rejects unknown key
      const badRes = await fetch(`${base}/roster`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-role': 'arff_supervisor',
        },
        body: JSON.stringify({
          shiftDate: '2027-01-20',
          pletonCode: 'PLT-A',
          shiftCode: 'SHIFT-PAGI',
          stationCode: 'STA-SYNTH-MAIN',
          dutyPositionCode: 'POS-SYNTH-OPR',
          personnelId: 'per_synth_02',
          rosterNote: 'Strict test',
          unexpected: 'injected',
        }),
      });
      assert.equal(badRes.status, 400);

      // CSV export enforces nosniff & hides L3 from auditor
      const csvRes = await fetch(`${base}/export.csv`, {
        headers: { 'x-test-role': 'auditor' },
      });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      const csvText = await csvRes.text();
      assert.equal(csvText.includes('SYN-PER-006'), false);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
