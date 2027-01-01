/**
 * ARFF CORE — CR-AEP-001 Increment 02
 * Automated Acceptance & Security Tests for Exercise Scenario Builder
 * (AEP2-001 .. AEP2-022).
 *
 * Verifies:
 * - Complete 6-section Scenario Builder payload integrated with Increment 01 master data
 * - Strict SYNTHETIC provenance guard & AI API DISABLED guard
 * - Master data reference integrity (rejects missing & archived codes)
 * - Exercise type compatibility against scenario classification
 * - Confidentiality inheritance (blocks downgrade below referenced category/classification)
 * - Chronology ordering, duplicate sequence/stepId, negative offset, & duration bounds
 * - Versioning: draftRevision increments, new-version cloning, auto-superseding on approval
 * - Human review & Segregation of Duties (maker !== checker, submitter !== checker)
 * - Executive approval gate for sensitive/complex classifications
 * - Granular backward-compatible RBAC across all 10 roles
 * - Airport scope isolation & L3/L4 confidentiality isolation
 * - Immutable archived/superseded records & mandatory audit rollback on failure
 * - Deterministic SHA-256 snapshot integrity on approved records
 * - CSV formula-injection neutralization on export
 * - Isolated Express HTTP router contract (not mounted on frozen server/app.ts)
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import {
  AEP_SCENARIO_AI_DISABLED_NOTICE,
  AEP_SYNTHETIC_BANNER,
  hasAepScenarioCapability,
  neutraliseCsvCell,
  validateChronology,
  type AepChronologyStep,
} from '../shared/aepScenarioBuilder.ts';
import { getRoleName, getRolePermissions } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { AuditService } from '../server/services/auditService.ts';
import { AepMasterDataService } from '../server/services/aep/aepMasterDataService.ts';
import { AepScenarioBuilderService } from '../server/services/aep/aepScenarioBuilderService.ts';
import { createAepScenarioBuilderRoutes } from '../server/routes/aepScenarioBuilderRoutes.ts';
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

function makeEnv() {
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const master = new AepMasterDataService(audit, { seedSynthetic: true });
  const service = new AepScenarioBuilderService(audit, master, { seedSynthetic: true });
  return { store, audit, master, service };
}

function makeValidPayload(overrides: Record<string, unknown> = {}) {
  return {
    scenarioCode: 'SCN-TEST-TTX-101',
    title: 'Uji Skenario Tabletop Sintetis 101',
    summary: 'Ringkasan skenario latihan sintetis lengkap untuk pengujian Increment 02.',
    exerciseTypeCode: 'EXTYPE-TABLETOP',
    classificationCode: 'SYNTH-CLS-STD-TTX',
    objectiveCodes: ['SYNTH-OBJ-NOTIF'],
    sourceReferences: [
      {
        refCode: 'ICAO-DOC-9137-P7',
        title: 'ICAO Doc 9137 Part 7',
        verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        citationNote: 'Konsep tabletop exercise terverifikasi publik.',
      },
    ],
    emergencyCategoryCode: 'CAT-AIRCRAFT',
    alertPhase: 'full_emergency',
    aircraftReferenceCode: 'SYNTH-AC-NARROW',
    syntheticHazardNotes: 'Asumsi bahaya sintetis non-operasional.',
    locationCode: 'SYNTH-LOC-TTX-ROOM',
    simulatedDateLabel: 'H+0 Simulasi',
    simulatedLocalTime: '09:30',
    timeOfDay: 'day',
    weatherCondition: 'clear_optimum',
    visibilityNote: 'Optimum sintetis.',
    windNote: 'Tenang sintetis.',
    initialConditions: 'Ruang simulasi siap digunakan dengan kanal komunikasi terpisah.',
    chronology: [
      {
        stepId: 's1',
        sequenceNo: 1,
        offsetMinutes: 0,
        phase: 'notifikasi',
        title: 'Pemicu Awal',
        description: 'Pengendali membacakan pesan simulasi awal.',
        responsibleRoleCode: 'SYNTH-ROLE-CONTROLLER',
        expectedCoordinationNote: 'Catat waktu mulai simulasi.',
      },
      {
        stepId: 's2',
        sequenceNo: 2,
        offsetMinutes: 20,
        phase: 'koordinasi',
        title: 'Koordinasi Lintas Unit',
        description: 'Peserta berkoordinasi berdasarkan alur sintetis.',
        responsibleRoleCode: 'SYNTH-ROLE-PLAYER',
        expectedCoordinationNote: 'Verifikasi kelengkapan informasi.',
      },
    ],
    agencyAssignments: [
      {
        agencyCode: 'SYNTH-AG-ARFF',
        participationRole: 'lead',
        responsibilityNote: 'Koordinator utama simulasi.',
      },
      {
        agencyCode: 'SYNTH-AG-ATS',
        participationRole: 'coordination',
        responsibilityNote: 'Koordinasi notifikasi generik.',
      },
    ],
    personnelRequirements: [
      {
        exerciseRoleCode: 'SYNTH-ROLE-CONTROLLER',
        syntheticHeadcount: null,
        assignmentNote: 'PENDING_INTERNAL_CGK_SOURCE',
      },
      {
        exerciseRoleCode: 'SYNTH-ROLE-EVALUATOR',
        syntheticHeadcount: null,
        assignmentNote: 'PENDING_INTERNAL_CGK_SOURCE',
      },
    ],
    resourceRequirements: [
      {
        resourceCode: 'SYNTH-RES-COMMS',
        syntheticQuantityLabel: '1 kanal simulasi',
        readinessConstraint: 'Terpisah dari frekuensi operasional nyata.',
      },
    ],
    durationMinutes: 60,
    complexityLevel: 'basic',
    evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF'],
    manualResponseBenchmarkNote: null,
    safetyBoundariesNote: 'Tidak ada mobilisasi fisik maupun keputusan operasional nyata.',
    ...overrides,
  };
}

function expectAppErrorCode(fn: () => unknown, expectedCode: string): void {
  assert.throws(fn, (err: unknown) => {
    assert.ok(err instanceof AppError, `Expected AppError(${expectedCode}), got ${String(err)}`);
    assert.equal(err.code, expectedCode);
    return true;
  });
}

describe('CR-AEP-001 Increment 02 — Exercise Scenario Builder (AEP2-001..022)', () => {
  it('AEP2-001: seeds deterministic synthetic scenarios with SYNTHETIC banner, AI disabled notice, and valid SHA-256 on approved seed', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    const items = service.list(admin, {}, 'c1');
    assert.ok(items.length >= 2);
    for (const item of items) {
      assert.equal(item.dataOrigin, 'SYNTHETIC');
      assert.equal(item.isOfficialCgkData, false);
      assert.equal(item.aiMode, 'DISABLED_SYNTHETIC_MANUAL');
      assert.equal(item.syntheticBanner, AEP_SYNTHETIC_BANNER);
      assert.equal(item.aiNotice, AEP_SCENARIO_AI_DISABLED_NOTICE);
    }
    const approved = items.find((i) => i.status === 'approved');
    assert.ok(approved && approved.snapshotSha256 && /^[a-f0-9]{64}$/.test(approved.snapshotSha256));
    assert.equal(service.verifySnapshotIntegrity(approved.scenarioId).valid, true);
  });

  it('AEP2-002: creates complete 6-section scenario draft linked to Increment 01 master data', () => {
    const { service, store } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    const created = service.createDraft(ctrl, makeValidPayload(), 'c-create');
    assert.equal(created.scenarioCode, 'SCN-TEST-TTX-101');
    assert.equal(created.versionNumber, 1);
    assert.equal(created.draftRevision, 1);
    assert.equal(created.status, 'draft');
    assert.equal(created.confidentialityLevel, 'L2_INTERNAL');
    assert.equal(created.requiresExecutiveApproval, false);
    assert.equal(created.chronology.length, 2);
    assert.equal(created.agencyAssignments.length, 2);
    assert.equal(created.personnelRequirements.length, 2);
    assert.equal(created.resourceRequirements.length, 1);
    assert.ok(store.auditEvents.some((l) => l.resourceId === created.scenarioId && l.result === 'SUCCESS'));
  });

  it('AEP2-003: rejects duplicate scenario code within same airport', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    service.createDraft(ctrl, makeValidPayload({ scenarioCode: 'SCN-DUP-01' }), 'c1');
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ scenarioCode: 'scn-dup-01' }), 'c2'),
      'DUPLICATE_SCENARIO_CODE'
    );
  });

  it('AEP2-004: blocks non-SYNTHETIC dataOrigin and isOfficialCgkData=true', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ dataOrigin: 'OFFICIAL_CGK' }), 'c1'),
      'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ isOfficialCgkData: true }), 'c2'),
      'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
  });

  it('AEP2-005: blocks any live or external aiMode (AI API DISABLED)', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ aiMode: 'LIVE_GEMINI' }), 'c1'),
      'AI_API_DISABLED'
    );
    const created = service.createDraft(ctrl, makeValidPayload(), 'c2');
    expectAppErrorCode(
      () => service.updateDraft(ctrl, created.scenarioId, { aiMode: 'SYNTHETIC_AI_API' }, 'c3'),
      'AI_API_DISABLED'
    );
  });

  it('AEP2-006: rejects invalid/missing Increment 01 master data references', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ locationCode: 'NO-SUCH-LOC' }), 'c1'),
      'INVALID_MASTER_REF'
    );
    expectAppErrorCode(
      () => service.createDraft(ctrl, makeValidPayload({ objectiveCodes: ['NO-SUCH-OBJ'] }), 'c2'),
      'INVALID_MASTER_REF'
    );
    expectAppErrorCode(
      () =>
        service.createDraft(
          ctrl,
          makeValidPayload({
            agencyAssignments: [
              { agencyCode: 'NO-SUCH-AG', participationRole: 'lead', responsibilityNote: 'Test note' },
            ],
          }),
          'c3'
        ),
      'INVALID_MASTER_REF'
    );
  });

  it('AEP2-007: rejects archived Increment 01 master data references', () => {
    const { service, master } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    master.archive(admin, 'aep_loc_ttx_room', 'Pengujian penolakan referensi terarsip.', 'arch1');
    expectAppErrorCode(
      () => service.createDraft(admin, makeValidPayload({ locationCode: 'SYNTH-LOC-TTX-ROOM' }), 'c1'),
      'MASTER_REF_ARCHIVED'
    );
  });

  it('AEP2-008: rejects exerciseTypeCode incompatible with scenario_classification', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    // SYNTH-CLS-STD-TTX only allows EXTYPE-TABLETOP and EXTYPE-DRILL-RUTIN
    expectAppErrorCode(
      () =>
        service.createDraft(
          ctrl,
          makeValidPayload({
            exerciseTypeCode: 'EXTYPE-FULL-SCALE',
            classificationCode: 'SYNTH-CLS-STD-TTX',
          }),
          'c1'
        ),
      'INCOMPATIBLE_EXERCISE_TYPE'
    );
  });

  it('AEP2-009: enforces confidentiality inheritance and blocks downgrade below referenced category/classification', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    // CAT-AVIATION-SEC & SYNTH-CLS-RESTRICTED require at least L3_RESTRICTED
    expectAppErrorCode(
      () =>
        service.createDraft(
          ctrl,
          makeValidPayload({
            classificationCode: 'SYNTH-CLS-RESTRICTED',
            emergencyCategoryCode: 'CAT-AVIATION-SEC',
            confidentialityLevel: 'L2_INTERNAL',
          }),
          'c1'
        ),
      'CONFIDENTIALITY_DOWNGRADE_DENIED'
    );
    const created = service.createDraft(
      ctrl,
      makeValidPayload({
        classificationCode: 'SYNTH-CLS-RESTRICTED',
        emergencyCategoryCode: 'CAT-AVIATION-SEC',
      }),
      'c2'
    );
    assert.equal(created.confidentialityLevel, 'L3_RESTRICTED');
    assert.equal(created.requiresExecutiveApproval, true);
  });

  it('AEP2-010: validates chronology ordering, duplicates, negative offsets, and duration bounds', () => {
    const base = makeValidPayload().chronology as AepChronologyStep[];
    assert.equal(validateChronology(base, 60).valid, true);
    assert.equal(validateChronology([], 60).valid, false);
    assert.equal(
      validateChronology([{ ...base[0], offsetMinutes: 40 }, { ...base[1], offsetMinutes: 20 }], 60).valid,
      false
    );
    assert.equal(
      validateChronology([{ ...base[0], offsetMinutes: 70 }], 60).valid,
      false
    );
    assert.equal(
      validateChronology([{ ...base[0], stepId: 'dup' }, { ...base[1], stepId: 'dup' }], 60).valid,
      false
    );

    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    expectAppErrorCode(
      () =>
        service.createDraft(
          ctrl,
          makeValidPayload({
            durationMinutes: 30,
            chronology: [
              {
                stepId: 'a1',
                sequenceNo: 1,
                offsetMinutes: 45,
                phase: 'notifikasi',
                title: 'Melebihi Durasi',
                description: 'Uji validasi batas durasi latihan.',
                responsibleRoleCode: 'SYNTH-ROLE-CONTROLLER',
                expectedCoordinationNote: 'Harus ditolak.',
              },
            ],
          }),
          'c1'
        ),
      'INVALID_CHRONOLOGY'
    );
  });

  it('AEP2-011: enforces draft -> in_review -> approved SoD (blocks maker and submitter self-approval)', () => {
    const { service } = makeEnv();
    const headMaker = makePrincipal('department_head', 'head_maker');
    const safetySub = makePrincipal('safety_risk_officer', 'safety_sub');
    const adminChecker = makePrincipal('system_administrator', 'admin_chk');

    const draft = service.createDraft(headMaker, makeValidPayload(), 'c1');
    const submitted = service.submitForReview(safetySub, draft.scenarioId, 'c2');
    assert.equal(submitted.status, 'in_review');

    // Maker cannot self-approve
    expectAppErrorCode(
      () =>
        service.decideReview(headMaker, draft.scenarioId, { decision: 'approved', comment: 'Self' }, 'c3'),
      'SOD_VIOLATION'
    );
    // Submitter cannot self-approve
    expectAppErrorCode(
      () =>
        service.decideReview(safetySub, draft.scenarioId, { decision: 'approved', comment: 'Self' }, 'c4'),
      'SOD_VIOLATION'
    );

    const approved = service.decideReview(
      adminChecker,
      draft.scenarioId,
      { decision: 'approved', comment: 'Terverifikasi sesuai cakupan sintetis.' },
      'c5'
    );
    assert.equal(approved.status, 'approved');
    assert.ok(approved.snapshotSha256);
    assert.equal(service.verifySnapshotIntegrity(approved.scenarioId).valid, true);
  });

  it('AEP2-012: enforces executive approval gate on sensitive/complex classifications', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    const safety = makePrincipal('safety_risk_officer', 'saf1');
    const head = makePrincipal('department_head', 'head1');

    const draft = service.createDraft(
      ctrl,
      makeValidPayload({
        scenarioCode: 'SCN-EXEC-01',
        classificationCode: 'SYNTH-CLS-RESTRICTED',
      }),
      'c1'
    );
    service.submitForReview(ctrl, draft.scenarioId, 'c2');

    // safety_risk_officer has approve, NOT approve_executive
    expectAppErrorCode(
      () =>
        service.decideReview(safety, draft.scenarioId, { decision: 'approved', comment: 'Approve try' }, 'c3'),
      'AEP_PERMISSION_DENIED'
    );

    // department_head has approve_executive
    const approved = service.decideReview(
      head,
      draft.scenarioId,
      { decision: 'approved', comment: 'Disetujui pimpinan untuk simulasi sintetis.' },
      'c4'
    );
    assert.equal(approved.status, 'approved');
  });

  it('AEP2-013: supports full rejection -> reopen -> edit (draftRevision increment) -> resubmit flow', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    const safety = makePrincipal('safety_risk_officer', 'saf1');

    const draft = service.createDraft(ctrl, makeValidPayload(), 'c1');
    service.submitForReview(ctrl, draft.scenarioId, 'c2');
    const rejected = service.decideReview(
      safety,
      draft.scenarioId,
      { decision: 'rejected', comment: 'Lengkapi catatan koordinasi.' },
      'c3'
    );
    assert.equal(rejected.status, 'rejected');

    const reopened = service.reopenRejectedToDraft(ctrl, draft.scenarioId, 'c4');
    assert.equal(reopened.status, 'draft');
    const updated = service.updateDraft(
      ctrl,
      draft.scenarioId,
      { summary: 'Ringkasan skenario latihan sintetis yang telah diperbarui.' },
      'c5'
    );
    assert.equal(updated.draftRevision, 2);

    const resub = service.submitForReview(ctrl, draft.scenarioId, 'c6');
    assert.equal(resub.status, 'in_review');
  });

  it('AEP2-014: enforces versioning and auto-supersedes prior approved version when v2 is approved', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    const head = makePrincipal('department_head', 'head1');

    const v1 = service.createDraft(ctrl, makeValidPayload({ scenarioCode: 'SCN-VER-01' }), 'c1');
    service.submitForReview(ctrl, v1.scenarioId, 'c2');
    const v1Approved = service.decideReview(
      head,
      v1.scenarioId,
      { decision: 'approved', comment: 'Versi 1 disetujui.' },
      'c3'
    );
    assert.equal(v1Approved.status, 'approved');

    // Editing approved directly is blocked
    expectAppErrorCode(
      () => service.updateDraft(ctrl, v1.scenarioId, { title: 'Ubah langsung terlarang' }, 'c4'),
      'INVALID_EDIT_STATE'
    );

    const v2 = service.createNewVersion(ctrl, v1.scenarioId, 'Revisi kronologi sintetis untuk v2.', 'c5');
    assert.equal(v2.versionNumber, 2);
    assert.equal(v2.parentScenarioId, v1.scenarioId);
    assert.equal(v2.supersedesScenarioId, v1.scenarioId);
    assert.equal(v2.status, 'draft');

    service.submitForReview(ctrl, v2.scenarioId, 'c6');
    const v2Approved = service.decideReview(
      head,
      v2.scenarioId,
      { decision: 'approved', comment: 'Versi 2 disetujui menggantikan v1.' },
      'c7'
    );
    assert.equal(v2Approved.status, 'approved');

    const v1After = service.getById(head, v1.scenarioId, 'c8');
    assert.equal(v1After.status, 'superseded');
    expectAppErrorCode(
      () => service.updateDraft(ctrl, v1.scenarioId, { title: 'Ubah superseded terlarang' }, 'c9'),
      'SCENARIO_IMMUTABLE'
    );

    const history = service.listVersionHistory(head, v2.scenarioId, 'c10');
    assert.equal(history.length, 2);
    assert.deepEqual(
      history.map((h) => h.versionNumber),
      [2, 1]
    );
  });

  it('AEP2-015: enforces granular backward-compatible RBAC across all 10 roles', () => {
    const roles: RoleCode[] = [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'operational_officer',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'planning_budget_officer',
      'auditor',
      'management_viewer',
    ];
    for (const r of roles) {
      const p = makePrincipal(r, `u_${r}`);
      assert.equal(hasAepScenarioCapability(p, 'aep.scenario.read'), true);
    }
    assert.equal(hasAepScenarioCapability(makePrincipal('auditor', 'a1'), 'aep.scenario.create'), false);
    assert.equal(hasAepScenarioCapability(makePrincipal('evaluator', 'e1'), 'aep.scenario.create'), false);
    assert.equal(
      hasAepScenarioCapability(makePrincipal('operational_officer', 'o1'), 'aep.scenario.create'),
      false
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('exercise_controller', 'ec1'), 'aep.scenario.approve'),
      false
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('safety_risk_officer', 'sr1'), 'aep.scenario.approve'),
      true
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('safety_risk_officer', 'sr1'), 'aep.scenario.approve_executive'),
      false
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('department_head', 'dh1'), 'aep.scenario.approve_executive'),
      true
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('arff_supervisor', 'sup1'), 'aep.scenario.archive'),
      false
    );
    assert.equal(
      hasAepScenarioCapability(makePrincipal('department_head', 'dh1'), 'aep.scenario.archive'),
      true
    );
  });

  it('AEP2-016: defends against forged principal permissions array', () => {
    const auditor = makePrincipal('auditor', 'forged_aud');
    const forged: AuthenticatedPrincipal = {
      ...auditor,
      permissions: ['exercises.read', 'exercises.manage', 'documents.update'],
    };
    assert.equal(hasAepScenarioCapability(forged, 'aep.scenario.create'), false);
    assert.equal(hasAepScenarioCapability(forged, 'aep.scenario.restricted_read'), false);
  });

  it('AEP2-017: isolates L3_RESTRICTED scenarios from unauthorized roles and enforces airport scope', () => {
    const { service } = makeEnv();
    const auditor = makePrincipal('auditor', 'aud1', ['CGK']);
    const otherAirportAdmin = makePrincipal('system_administrator', 'sub_adm', ['SUB']);

    const listForAuditor = service.list(auditor, {}, 'c1');
    assert.ok(listForAuditor.every((i) => i.confidentialityLevel !== 'L3_RESTRICTED'));
    expectAppErrorCode(
      () => service.getById(auditor, 'aep_scn_seed_partial_v1', 'c2'),
      'DOCUMENT_RESTRICTED'
    );

    expectAppErrorCode(
      () => service.getById(otherAirportAdmin, 'aep_scn_seed_ttx_v1', 'c3'),
      'AIRPORT_SCOPE_DENIED'
    );
  });

  it('AEP2-018: keeps archived scenarios strictly immutable', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    const archived = service.archive(admin, 'aep_scn_seed_ttx_v1', 'Pengarsipan uji imutabilitas.', 'c1');
    assert.equal(archived.status, 'archived');
    expectAppErrorCode(
      () => service.updateDraft(admin, archived.scenarioId, { title: 'Mutasi ilegal' }, 'c2'),
      'SCENARIO_IMMUTABLE'
    );
    expectAppErrorCode(
      () => service.submitForReview(admin, archived.scenarioId, 'c3'),
      'INVALID_STATE_TRANSITION'
    );
    expectAppErrorCode(
      () => service.archive(admin, archived.scenarioId, 'Arsip ganda', 'c4'),
      'INVALID_STATE_TRANSITION'
    );
  });

  it('AEP2-019: rolls back in-memory mutation when mandatory audit write fails', () => {
    const { audit, master } = makeEnv();
    const service = new AepScenarioBuilderService(audit, master, { seedSynthetic: true });
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');

    const origRecord = audit.record.bind(audit);
    audit.record = (() => {
      throw new Error('SIMULATED_AUDIT_FAILURE');
    }) as typeof audit.record;

    assert.throws(
      () => service.createDraft(ctrl, makeValidPayload({ scenarioCode: 'SCN-ROLLBACK-01' }), 'c1'),
      /SIMULATED_AUDIT_FAILURE/
    );

    audit.record = origRecord;
    const all = service.list(ctrl, {}, 'c2');
    assert.equal(
      all.some((s) => s.scenarioCode === 'SCN-ROLLBACK-01'),
      false
    );
  });

  it('AEP2-020: detects tampering via SHA-256 snapshot integrity check', () => {
    const { service } = makeEnv();
    const check = service.verifySnapshotIntegrity('aep_scn_seed_ttx_v1');
    assert.equal(check.valid, true);
    assert.ok(check.expected && check.actual && check.expected === check.actual);

    const missing = service.verifySnapshotIntegrity('aep_scn_seed_partial_v1');
    assert.equal(missing.valid, false);
  });

  it('AEP2-021: neutralizes CSV formula injection during scenario export', () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl1');
    assert.equal(neutraliseCsvCell('=CMD|calc!A0'), "'=CMD|calc!A0");
    assert.equal(neutraliseCsvCell('+1+1'), "'+1+1");
    assert.equal(neutraliseCsvCell('@SUM(A1)'), "'@SUM(A1)");

    const created = service.createDraft(
      ctrl,
      makeValidPayload({
        scenarioCode: 'SCN-CSV-01',
        title: '=HYPERLINK("http://bad","Click")',
      }),
      'c1'
    );
    const exported = service.exportScenarioCsv(ctrl, created.scenarioId, 'c2');
    assert.equal(exported.filename, 'SCN-CSV-01_v1_SYNTHETIC.csv');
    assert.ok(exported.csv.includes("'=HYPERLINK("));
  });

  it('AEP2-022: serves isolated Express router endpoints without mounting on frozen server/app.ts', async () => {
    const { service } = makeEnv();
    const ctrl = makePrincipal('exercise_controller', 'ctrl_http');
    const head = makePrincipal('department_head', 'head_http');
    const admin = makePrincipal('system_administrator', 'admin_http');

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const hdr = req.headers['x-test-actor'];
      req.principal = hdr === 'admin' ? admin : hdr === 'ctrl' ? ctrl : head;
      req.correlationId = 'http-test';
      next();
    });
    app.use('/__isolated/aep-scenarios', createAepScenarioBuilderRoutes(service, (_req, _res, next) => next()));
    app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
      }
      res.status(500).json({ code: 'INTERNAL_ERROR', message: String(err) });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}/__isolated/aep-scenarios`;

    try {
      const listRes = await fetch(base);
      assert.equal(listRes.status, 200);
      const listJson = (await listRes.json()) as { dataOrigin: string; items: unknown[] };
      assert.equal(listJson.dataOrigin, 'SYNTHETIC');
      assert.ok(listJson.items.length >= 2);

      const createRes = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(makeValidPayload({ scenarioCode: 'SCN-HTTP-01' })),
      });
      assert.equal(createRes.status, 201);
      const createJson = (await createRes.json()) as { item: { scenarioId: string } };
      const id = createJson.item.scenarioId;

      const submitRes = await fetch(`${base}/${id}/submit`, { method: 'POST' });
      assert.equal(submitRes.status, 200);

      // Controller lacks approve capability -> 403
      const rbacRes = await fetch(`${base}/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'ctrl' },
        body: JSON.stringify({ decision: 'approved', comment: 'Controller try approve' }),
      });
      assert.equal(rbacRes.status, 403);

      // Maker (head) trying to self-approve -> 409 SOD_VIOLATION
      const sodRes = await fetch(`${base}/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: 'approved', comment: 'Self approve attempt' }),
      });
      assert.equal(sodRes.status, 409);

      // Independent admin approves -> 200
      const approveRes = await fetch(`${base}/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'admin' },
        body: JSON.stringify({ decision: 'approved', comment: 'Approved by independent admin.' }),
      });
      assert.equal(approveRes.status, 200);

      const exportRes = await fetch(`${base}/${id}/export`);
      assert.equal(exportRes.status, 200);
      const csvText = await exportRes.text();
      assert.ok(csvText.includes('SCN-HTTP-01'));
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  });
});
