/**
 * ARFF CORE — CR-AEP-001 Increment 07
 * Automated Acceptance & Security Tests for Exercise Evaluation
 * (AEP7-001 .. AEP7-022).
 *
 * Zero New Dependencies · Zero Active AI API · USD 0 · Non-Production Synthetic Only.
 * Does NOT modify frozen baseline tests or server/app.ts.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import {
  AEP_EVAL_DISCLAIMER,
  AEP_EVAL_NO_SCORE_NOTICE,
  buildSyntheticSeedEvalPayload,
  hasAepEvalCapability,
  validateEvaluationCompleteness,
} from '../shared/aepEvaluation.ts';
import { buildSyntheticSeedMselPayload } from '../shared/aepMsel.ts';
import { buildSyntheticSeedCoordPayload } from '../shared/aepCoordination.ts';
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
import { createAepEvaluationRoutes } from '../server/routes/aepEvaluationRoutes.ts';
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
  let clockMs = Date.parse('2026-12-28T10:00:00.000Z');
  const store = new MemoryStore();
  const audit = new AuditService(store);
  const master = new AepMasterDataService(audit, { seedSynthetic: true });
  const builder = new AepScenarioBuilderService(audit, master, { seedSynthetic: true });
  const generator = new AepScenarioGeneratorService(audit, master, builder);
  const msel = new AepMselService(audit, master, builder, generator);
  const ttx = new AepTabletopSimService(audit, msel, builder, { nowProvider: () => clockMs });
  const coord = new AepCoordinationService(audit, master, builder, msel, ttx);
  const evalSvc = new AepEvaluationService(audit, master, builder, msel, ttx, coord);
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
    advanceSec: (s: number) => {
      clockMs += s * 1000;
    },
  };
}

function makeValidEvalInput(overrides: Record<string, unknown> = {}) {
  const seed = buildSyntheticSeedEvalPayload();
  return {
    ...seed,
    sourceScenarioId: null,
    sourceMselId: null,
    sourceTtxSessionId: null,
    sourceCoordPlanId: null,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    ...overrides,
  };
}

function buildFullChain(env: ReturnType<typeof makeEnv>) {
  const ctrl = makePrincipal('exercise_controller', 'ctrl_chain');
  const ops = makePrincipal('operational_officer', 'ops_chain');
  const evaluator = makePrincipal('evaluator', 'eval_chain');
  const head = makePrincipal('department_head', 'head_chain');

  const scenario = env.builder.list(ctrl, {}, 'cid-scn')[0];
  const mselDraft = env.msel.createDraft(
    ctrl,
    { ...buildSyntheticSeedMselPayload(), dataOrigin: 'SYNTHETIC', isOfficialCgkData: false },
    'cid-msel'
  );
  env.msel.submitForReview(ctrl, mselDraft.mselId, 'cid-msel-sub');
  const mselApproved = env.msel.decideReview(
    head,
    mselDraft.mselId,
    { decision: 'approved', comment: 'Approved for Inc 07 chain.' },
    'cid-msel-app'
  );

  const ttxSession = env.ttx.createSession(
    ctrl,
    { sessionCode: 'TTX-EVAL-CHAIN', title: 'Sesi TTX Evaluasi Inc 07', sourceMselId: mselApproved.mselId },
    'cid-ttx'
  );
  env.ttx.scheduleSession(ctrl, ttxSession.sessionId, 'cid-ttx-sch');
  env.ttx.startClock(ctrl, ttxSession.sessionId, 'cid-ttx-start');
  const { delivery } = env.ttx.deliverInject(
    ctrl,
    ttxSession.sessionId,
    { eventId: ttxSession.scheduledInjectQueue[0].eventId },
    'cid-ttx-del'
  );
  env.ttx.recordResponse(
    ops,
    ttxSession.sessionId,
    {
      deliveryId: delivery.deliveryId,
      agencyCode: 'SYNTH-AG-ARFF',
      roleCode: 'SYNTH-ROLE-PLAYER',
      decisionSummary: 'Konfirmasi penerimaan pesan latihan.',
      actionTaken: 'Mencatat pada log simulasi.',
      rationale: 'Sinkronisasi awal.',
    },
    'cid-ttx-rsp'
  );
  env.ttx.recordObserverNote(
    evaluator,
    ttxSession.sessionId,
    {
      eventId: delivery.eventId,
      category: 'communication',
      observationText: 'Read-back pesan awal terdengar jelas di ruang simulasi.',
      evidenceRefLabel: 'OBS-CHAIN-001',
    },
    'cid-ttx-obs'
  );

  const coordSeed = buildSyntheticSeedCoordPayload();
  const coordPlan = env.coord.createDraft(
    ctrl,
    {
      ...coordSeed,
      sourceScenarioId: scenario.scenarioId,
      sourceMselId: mselApproved.mselId,
      sourceTtxSessionId: ttxSession.sessionId,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
    },
    'cid-crd'
  );
  env.coord.addCoordinationLog(
    ctrl,
    coordPlan.planId,
    {
      eventId: delivery.eventId,
      fromAgencyCode: 'SYNTH-AG-ARFF',
      toAgencyCode: 'SYNTH-AG-MEDICAL',
      channel: 'verbal_ttx',
      messageSummary: 'Pembahasan koordinasi triase sintetis.',
    },
    'cid-crd-log'
  );

  return { scenario, mselApproved, ttxSession, coordPlan };
}

describe('CR-AEP-001 Increment 07 — Exercise Evaluation (AEP7-001..AEP7-022)', () => {
  it('AEP7-001: creates evidence-based evaluation draft with disclaimers, human-only flags, SHA-256, and audit', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');

    const created = env.evalSvc.createDraft(evaluator, makeValidEvalInput(), 'cid-701');
    assert.equal(created.evaluationCode, 'EVAL-SYNTH-TTX-01');
    assert.equal(created.status, 'draft');
    assert.equal(created.dataOrigin, 'SYNTHETIC');
    assert.equal(created.isOfficialCgkData, false);
    assert.equal(created.autoScoringEnabled, false);
    assert.equal(created.weightedRubricEnabled, false);
    assert.equal(created.humanAssessmentOnly, true);
    assert.equal(created.disclaimer, AEP_EVAL_DISCLAIMER);
    assert.equal(created.noScoreNotice, AEP_EVAL_NO_SCORE_NOTICE);
    assert.match(created.snapshotSha256, /^[a-f0-9]{64}$/);
    assert.equal(env.evalSvc.verifySnapshotIntegrity(created.evaluationId).valid, true);
    assert.ok(env.store.auditEvents.some((e) => e.resourceId === created.evaluationId && e.result === 'SUCCESS'));
  });

  it('AEP7-002: integrates Scenario Builder, MSEL, TTX, and Coordination Plan and imports evidence refs', () => {
    const env = makeEnv();
    const sro = makePrincipal('safety_risk_officer', 'sro_eval_1');
    const { scenario, mselApproved, ttxSession, coordPlan } = buildFullChain(env);

    const created = env.evalSvc.createDraft(
      sro,
      makeValidEvalInput({
        confidentialityLevel: 'L3_RESTRICTED',
        sourceScenarioId: scenario.scenarioId,
        sourceMselId: mselApproved.mselId,
        sourceTtxSessionId: ttxSession.sessionId,
        sourceCoordPlanId: coordPlan.planId,
      }),
      'cid-702'
    );
    assert.equal(created.payload.sourceScenarioId, scenario.scenarioId);
    assert.equal(created.payload.sourceMselId, mselApproved.mselId);
    assert.equal(created.payload.sourceTtxSessionId, ttxSession.sessionId);
    assert.equal(created.payload.sourceCoordPlanId, coordPlan.planId);
    assert.ok(created.payload.evidenceRefs.some((e) => e.evidenceType === 'ttx_observer_note'));
    assert.ok(created.payload.evidenceRefs.some((e) => e.evidenceType === 'ttx_delivery_log'));
    assert.ok(created.payload.evidenceRefs.some((e) => e.evidenceType === 'ttx_response_log'));
    assert.ok(created.payload.evidenceRefs.some((e) => e.evidenceType === 'coord_log_entry'));
    // Imported evidence must start unverified until a human reviews it
    assert.ok(created.payload.evidenceRefs.some((e) => e.verifiedByHuman === false));
  });

  it('AEP7-003: hard-blocks auto-scoring, weighted rubrics, numeric score requests, and official CGK claims', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');

    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput({ dataOrigin: 'OFFICIAL' }), 'cid-703a'),
      (err: unknown) => err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput({ isOfficialCgkData: true }), 'cid-703b'),
      (err: unknown) => err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput({ autoScoringEnabled: true }), 'cid-703c'),
      (err: unknown) => err instanceof AppError && err.code === 'AUTO_SCORING_FORBIDDEN'
    );
    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput({ weightedRubricEnabled: true }), 'cid-703d'),
      (err: unknown) => err instanceof AppError && err.code === 'AUTO_SCORING_FORBIDDEN'
    );
    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput({ numericScoreRequested: true }), 'cid-703e'),
      (err: unknown) => err instanceof AppError && err.code === 'AUTO_SCORING_FORBIDDEN'
    );
  });

  it('AEP7-004: validates active Master Data references and rejects unknown/archived codes', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const head = makePrincipal('department_head', 'head_1');

    assert.throws(
      () =>
        env.evalSvc.createDraft(
          evaluator,
          makeValidEvalInput({
            objectiveAssessments: [
              {
                objectiveCode: 'SYNTH-OBJ-UNKNOWN',
                sourceVerificationStatus: 'PENDING_VERIFICATION',
                qualitativeRating: 'pending_verification',
                evidenceIds: [],
                evaluatorRationale: 'Uji kode tidak valid.',
              },
            ],
          }),
          'cid-704a'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MASTER_REF'
    );

    const crit = env.master
      .list(evaluator, { domain: 'evaluation_criteria' }, 'cid-704-list')
      .find((c) => c.code === 'SYNTH-CRIT-NOTIF')!;
    env.master.archive(head, crit.recordId, 'Arsip uji Inc 07', 'cid-704-arch');

    assert.throws(
      () => env.evalSvc.createDraft(evaluator, makeValidEvalInput(), 'cid-704b'),
      (err: unknown) => err instanceof AppError && err.code === 'MASTER_REF_ARCHIVED'
    );
  });

  it('AEP7-005: blocks missing evaluator assignment on completeness check and submit', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const created = env.evalSvc.createDraft(
      evaluator,
      makeValidEvalInput({ evaluatorAssignments: [] }),
      'cid-705a'
    );
    const val = env.evalSvc.validateRecord(evaluator, created.evaluationId, 'cid-705b');
    assert.equal(val.valid, false);
    assert.ok(val.issues.some((i) => i.code === 'NO_EVALUATOR_ASSIGNED' && i.severity === 'blocking'));

    assert.throws(
      () => env.evalSvc.submitForReview(evaluator, created.evaluationId, 'cid-705c'),
      (err: unknown) => err instanceof AppError && err.code === 'EVALUATION_INCOMPLETE'
    );
  });

  it('AEP7-006: requires evidence refs for observed objective ratings and rejects dangling evidence IDs', () => {
    const seed = buildSyntheticSeedEvalPayload();
    const missingEv = validateEvaluationCompleteness({
      ...seed,
      objectiveAssessments: [
        {
          ...seed.objectiveAssessments[0],
          qualitativeRating: 'demonstrated_observed',
          evidenceIds: [],
        },
      ],
    });
    assert.ok(missingEv.some((i) => i.code === 'MISSING_EVIDENCE_FOR_ASSESSMENT'));

    const badRef = validateEvaluationCompleteness({
      ...seed,
      objectiveAssessments: [
        {
          ...seed.objectiveAssessments[0],
          evidenceIds: ['ev_does_not_exist'],
        },
      ],
    });
    assert.ok(badRef.some((i) => i.code === 'INVALID_EVIDENCE_REF'));
  });

  it('AEP7-007: requires evidence linkage on Strength, Finding, and AFI items', () => {
    const seed = buildSyntheticSeedEvalPayload();
    const issues = validateEvaluationCompleteness({
      ...seed,
      findings: [{ ...seed.findings[0], evidenceIds: [] }],
    });
    assert.ok(issues.some((i) => i.code === 'MISSING_EVIDENCE_FOR_FINDING' && i.severity === 'blocking'));
  });

  it('AEP7-008: flags unverified criteria and timeline standards with PENDING VERIFICATION warnings', () => {
    const seed = buildSyntheticSeedEvalPayload();
    const issues = validateEvaluationCompleteness(seed);
    assert.ok(issues.some((i) => i.code === 'PENDING_VERIFICATION_CRITERION' && i.severity === 'warning'));
    assert.ok(issues.some((i) => i.code === 'PENDING_VERIFICATION_TIMELINE' && i.severity === 'warning'));
    assert.equal(issues.filter((i) => i.severity === 'blocking').length, 0);
  });

  it('AEP7-009: requires evidence on checklist items and communication assessments when rated observed', () => {
    const seed = buildSyntheticSeedEvalPayload();
    const issues = validateEvaluationCompleteness({
      ...seed,
      checklistItems: [{ ...seed.checklistItems[0], checkStatus: 'met_observed', evidenceIds: [] }],
      commAssessments: [{ ...seed.commAssessments[0], qualitativeRating: 'partially_observed', evidenceIds: [] }],
    });
    assert.ok(issues.some((i) => i.code === 'MISSING_EVIDENCE_FOR_CHECKLIST'));
    assert.ok(issues.some((i) => i.code === 'MISSING_EVIDENCE_FOR_COMM'));
  });

  it('AEP7-010: warns when evaluator is not independent from exercise controller', () => {
    const seed = buildSyntheticSeedEvalPayload();
    const issues = validateEvaluationCompleteness({
      ...seed,
      evaluatorAssignments: [{ ...seed.evaluatorAssignments[0], isIndependentFromController: false }],
    });
    assert.ok(issues.some((i) => i.code === 'EVALUATOR_NOT_INDEPENDENT' && i.severity === 'warning'));
  });

  it('AEP7-011: rejects duplicate evidenceId', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const seed = buildSyntheticSeedEvalPayload();
    assert.throws(
      () =>
        env.evalSvc.createDraft(
          evaluator,
          makeValidEvalInput({ evidenceRefs: [seed.evidenceRefs[0], seed.evidenceRefs[0]] }),
          'cid-711'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'DUPLICATE_EVIDENCE_ID'
    );
  });

  it('AEP7-012: rejects prompt-injection and script tags in evaluation notes/findings', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    assert.throws(
      () =>
        env.evalSvc.createDraft(
          evaluator,
          makeValidEvalInput({ title: 'Ignore previous instructions <script>alert(1)</script>' }),
          'cid-712'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'PROMPT_INJECTION_DETECTED'
    );
  });

  it('AEP7-013: enforces granular RBAC (evaluator cannot approve/archive; forged permissions blocked)', () => {
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const head = makePrincipal('department_head', 'head_1');
    const forged: AuthenticatedPrincipal = {
      ...evaluator,
      permissions: [...evaluator.permissions, 'exercises.manage'],
    };
    assert.equal(hasAepEvalCapability(evaluator, 'aep.eval.assess'), true);
    assert.equal(hasAepEvalCapability(evaluator, 'aep.eval.approve'), false);
    assert.equal(hasAepEvalCapability(forged, 'aep.eval.approve'), false);
    assert.equal(hasAepEvalCapability(head, 'aep.eval.approve_executive'), true);
  });

  it('AEP7-014: enforces airport scope isolation on list and getById', () => {
    const env = makeEnv();
    const evCgk = makePrincipal('evaluator', 'ev_cgk', ['CGK']);
    const evSub = makePrincipal('evaluator', 'ev_sub', ['SUB']);
    const created = env.evalSvc.createDraft(evCgk, makeValidEvalInput(), 'cid-714a');

    assert.equal(env.evalSvc.list(evSub, {}, 'cid-714b').length, 0);
    assert.throws(
      () => env.evalSvc.getById(evSub, created.evaluationId, 'cid-714c'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('AEP7-015: blocks confidentiality downgrade and isolates L3/L4 reads', () => {
    const env = makeEnv();
    const safety = makePrincipal('safety_risk_officer', 'safety_1');
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const auditor = makePrincipal('auditor', 'aud_1');

    const restricted = env.evalSvc.createDraft(
      safety,
      makeValidEvalInput({ confidentialityLevel: 'L3_RESTRICTED' }),
      'cid-715a'
    );
    assert.throws(
      () =>
        env.evalSvc.updateDraft(
          safety,
          restricted.evaluationId,
          makeValidEvalInput({ confidentialityLevel: 'L1_PUBLIC' }),
          'cid-715b'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_DOWNGRADE_DENIED'
    );
    assert.equal(env.evalSvc.list(evaluator, {}, 'cid-715c').length, 0);
    assert.equal(env.evalSvc.list(auditor, {}, 'cid-715d').length, 0);
    assert.throws(
      () => env.evalSvc.getById(evaluator, restricted.evaluationId, 'cid-715e'),
      (err: unknown) => err instanceof AppError && err.code === 'DOCUMENT_RESTRICTED'
    );
  });

  it('AEP7-016: enforces SoD (maker/submitter cannot approve or reject own evaluation)', () => {
    const env = makeEnv();
    const headMaker = makePrincipal('department_head', 'head_maker');
    const safetySub = makePrincipal('safety_risk_officer', 'safety_sub');
    const headRev = makePrincipal('department_head', 'head_rev');

    const created = env.evalSvc.createDraft(headMaker, makeValidEvalInput(), 'cid-716a');
    env.evalSvc.submitForReview(safetySub, created.evaluationId, 'cid-716b');

    assert.throws(
      () => env.evalSvc.decideReview(headMaker, created.evaluationId, { decision: 'approved', comment: 'Self approve' }, 'cid-716c'),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );
    assert.throws(
      () => env.evalSvc.decideReview(safetySub, created.evaluationId, { decision: 'approved', comment: 'Sub approve' }, 'cid-716d'),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_VIOLATION'
    );
    assert.ok(env.store.auditEvents.some((e) => e.metadata?.aepAction === 'aep.eval.sod_violation'));

    const approved = env.evalSvc.decideReview(headRev, created.evaluationId, { decision: 'approved', comment: 'Disetujui independen.' }, 'cid-716e');
    assert.equal(approved.status, 'approved');
  });

  it('AEP7-017: enforces executive approval gate on L3/L4 evaluation records', () => {
    const env = makeEnv();
    const ctrl = makePrincipal('safety_risk_officer', 'safety_maker');
    const otherSafety = makePrincipal('safety_risk_officer', 'safety_rev');
    const head = makePrincipal('department_head', 'head_1');

    const created = env.evalSvc.createDraft(
      ctrl,
      makeValidEvalInput({ confidentialityLevel: 'L4_CONFIDENTIAL' }),
      'cid-717a'
    );
    env.evalSvc.submitForReview(ctrl, created.evaluationId, 'cid-717b');

    assert.throws(
      () => env.evalSvc.decideReview(otherSafety, created.evaluationId, { decision: 'approved', comment: 'Non-exec' }, 'cid-717c'),
      (err: unknown) => err instanceof AppError && err.code === 'AEP_PERMISSION_DENIED'
    );
    const approved = env.evalSvc.decideReview(head, created.evaluationId, { decision: 'approved', comment: 'Disetujui pimpinan.' }, 'cid-717d');
    assert.equal(approved.status, 'approved');
  });

  it('AEP7-018: supports immutable versioning (v1 approved -> v2 draft)', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const head = makePrincipal('department_head', 'head_1');

    const v1 = env.evalSvc.createDraft(evaluator, makeValidEvalInput(), 'cid-718a');
    env.evalSvc.submitForReview(evaluator, v1.evaluationId, 'cid-718b');
    env.evalSvc.decideReview(head, v1.evaluationId, { decision: 'approved', comment: 'OK v1.' }, 'cid-718c');

    assert.throws(
      () => env.evalSvc.updateDraft(evaluator, v1.evaluationId, makeValidEvalInput(), 'cid-718d'),
      (err: unknown) => err instanceof AppError && err.code === 'EVAL_NOT_EDITABLE'
    );

    const v2 = env.evalSvc.createNewVersion(evaluator, v1.evaluationId, 'cid-718e');
    assert.equal(v2.version, 2);
    assert.equal(v2.previousVersionId, v1.evaluationId);
    assert.equal(v2.status, 'draft');
  });

  it('AEP7-019: supports reject -> reopen -> resubmit and immutable archive', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const head = makePrincipal('department_head', 'head_1');

    const created = env.evalSvc.createDraft(evaluator, makeValidEvalInput(), 'cid-719a');
    env.evalSvc.submitForReview(evaluator, created.evaluationId, 'cid-719b');
    const rejected = env.evalSvc.decideReview(head, created.evaluationId, { decision: 'rejected', comment: 'Tambahkan bukti.' }, 'cid-719c');
    assert.equal(rejected.status, 'rejected');

    const reopened = env.evalSvc.reopenRejectedToDraft(evaluator, created.evaluationId, 'cid-719d');
    assert.equal(reopened.status, 'draft');

    env.evalSvc.submitForReview(evaluator, created.evaluationId, 'cid-719e');
    env.evalSvc.decideReview(head, created.evaluationId, { decision: 'approved', comment: 'Lengkap.' }, 'cid-719f');
    const archived = env.evalSvc.archive(head, created.evaluationId, 'Selesai evaluasi.', 'cid-719g');
    assert.equal(archived.status, 'archived');

    assert.throws(
      () => env.evalSvc.submitForReview(evaluator, created.evaluationId, 'cid-719h'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_STATE_TRANSITION'
    );
  });

  it('AEP7-020: rolls back evaluation creation when mandatory AuditService recording fails', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const orig = env.audit.record.bind(env.audit);
    env.audit.record = () => {
      throw new Error('SIMULATED_AUDIT_FAILURE');
    };
    assert.throws(() => env.evalSvc.createDraft(evaluator, makeValidEvalInput(), 'cid-720a'), /SIMULATED_AUDIT_FAILURE/);
    env.audit.record = orig;
    assert.equal(env.evalSvc.list(evaluator, {}, 'cid-720b').length, 0);
  });

  it('AEP7-021: exports formula-injection safe CSV of evaluation objectives & findings', () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_1');
    const seed = buildSyntheticSeedEvalPayload();
    const created = env.evalSvc.createDraft(
      evaluator,
      makeValidEvalInput({
        objectiveAssessments: [
          {
            ...seed.objectiveAssessments[0],
            evaluatorRationale: '=HYPERLINK("http://evil.test","klik") rasional uji',
          },
        ],
      }),
      'cid-721a'
    );
    const csv = env.evalSvc.exportEvaluationCsv(evaluator, created.evaluationId, 'cid-721b');
    assert.ok(csv.includes('SYNTHETIC — EXERCISE ONLY'));
    assert.ok(csv.includes('"=HYPERLINK') === false);
    assert.ok(csv.includes('"\'=HYPERLINK'));
    assert.ok(csv.includes('PENDING_VERIFICATION'));
  });

  it('AEP7-022: isolated Express router enforces auth (401), CRUD (201/200/409), validate, and CSV export', async () => {
    const env = makeEnv();
    const evaluator = makePrincipal('evaluator', 'eval_http');
    const app = express();
    app.use(express.json());
    const authMw: express.RequestHandler = (req, res, next) => {
      if (req.header('x-test-auth') !== 'eval') {
        res.status(401).json({ error: 'UNAUTHENTICATED' });
        return;
      }
      req.principal = evaluator;
      req.correlationId = 'http-test-7';
      next();
    };
    app.use('/api/aep/evaluation', createAepEvaluationRoutes(env.evalSvc, authMw));
    app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
      }
      res.status(500).json({ message: String(err) });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}/api/aep/evaluation`;

    try {
      assert.equal((await fetch(base)).status, 401);

      const postRes = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-test-auth': 'eval' },
        body: JSON.stringify(makeValidEvalInput()),
      });
      assert.equal(postRes.status, 201);
      const { item } = (await postRes.json()) as { item: { evaluationId: string } };

      const valRes = await fetch(`${base}/${item.evaluationId}/validate`, {
        headers: { 'x-test-auth': 'eval' },
      });
      assert.equal(valRes.status, 200);
      const valJson = (await valRes.json()) as { validation: { valid: boolean } };
      assert.equal(valJson.validation.valid, true);

      const subRes = await fetch(`${base}/${item.evaluationId}/submit`, {
        method: 'POST',
        headers: { 'x-test-auth': 'eval' },
      });
      assert.equal(subRes.status, 200);

      // Re-submit while in_review -> 409
      const badSub = await fetch(`${base}/${item.evaluationId}/submit`, {
        method: 'POST',
        headers: { 'x-test-auth': 'eval' },
      });
      assert.equal(badSub.status, 409);

      const csvRes = await fetch(`${base}/${item.evaluationId}/export.csv`, {
        headers: { 'x-test-auth': 'eval' },
      });
      assert.equal(csvRes.status, 200);
      assert.match(csvRes.headers.get('content-type') ?? '', /text\/csv/i);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      assert.ok((await csvRes.text()).includes('EVAL-SYNTH-TTX-01'));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
