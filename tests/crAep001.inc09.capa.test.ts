/**
 * ARFF CORE — CR-AEP-001 Increment 09
 * Automated Acceptance & Security Tests for Corrective Action Monitoring (CAPA)
 * (AEP9-001 .. AEP9-022).
 *
 * Zero New Dependencies · Zero Active AI API · USD 0 · Non-Production Synthetic Only.
 * Does NOT modify frozen baseline tests or server/app.ts.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import {
  AEP_CAPA_DISCLAIMER,
  buildSyntheticSeedCapaPayload,
  computeCapaDashboardSummary,
  computeCapaOverdueState,
  hasAepCapaCapability,
  validateCapaClosureReadiness,
} from '../shared/aepCapa.ts';
import { buildSyntheticSeedEvalPayload } from '../shared/aepEvaluation.ts';
import { buildSyntheticSeedAarPayload } from '../shared/aepAar.ts';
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
import { createAepCapaRoutes } from '../server/routes/aepCapaRoutes.ts';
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

function makeEnv(initialIso = '2026-12-28T12:00:00.000Z') {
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
  return {
    store,
    audit,
    master,
    evalSvc,
    aarSvc,
    capaSvc,
    setClock: (iso: string) => {
      clockMs = Date.parse(iso);
    },
  };
}

function makeValidCapaInput(overrides: Record<string, unknown> = {}) {
  const seed = buildSyntheticSeedCapaPayload();
  return {
    ...seed,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    ...overrides,
  };
}

function createApprovedAar(env: ReturnType<typeof makeEnv>, conf: 'L2_INTERNAL' | 'L3_RESTRICTED' = 'L2_INTERNAL') {
  const maker = makePrincipal('evaluator', 'eval_aar_maker');
  const sro = makePrincipal('safety_risk_officer', 'sro_aar_maker');
  const head = makePrincipal('department_head', 'head_aar_approver');

  const evalSeed = buildSyntheticSeedEvalPayload();
  const evalRec = env.evalSvc.createDraft(
    conf === 'L3_RESTRICTED' ? sro : maker,
    { ...evalSeed, confidentialityLevel: conf, dataOrigin: 'SYNTHETIC', isOfficialCgkData: false },
    'cid-eval-9'
  );

  const aarSeed = buildSyntheticSeedAarPayload();
  const aarDraft = env.aarSvc.createDraft(
    conf === 'L3_RESTRICTED' ? sro : maker,
    {
      ...aarSeed,
      confidentialityLevel: conf,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      lineage: { ...aarSeed.lineage, sourceEvaluationId: evalRec.evaluationId },
    },
    'cid-aar-9'
  );
  env.aarSvc.submitForReview(conf === 'L3_RESTRICTED' ? sro : maker, aarDraft.aarId, 'cid-aar-9s');
  const approvedAar = env.aarSvc.decideReview(
    head,
    aarDraft.aarId,
    { decision: 'approved', comment: 'Approved AAR ready for CAPA.' },
    'cid-aar-9a'
  );
  return { evalRec, approvedAar, draftMaker: conf === 'L3_RESTRICTED' ? sro : maker };
}

describe('CR-AEP-001 Increment 09 — Corrective Action Monitoring / CAPA (AEP9-001..AEP9-022)', () => {
  it('AEP9-001: creates synthetic CAPA register entry with disclaimers, SHA-256, and audit', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_1');
    const created = env.capaSvc.create(evalActor, makeValidCapaInput(), 'cid-901');

    assert.equal(created.capaCode, 'CAPA-SYNTH-TTX-01');
    assert.equal(created.status, 'open');
    assert.equal(created.dataOrigin, 'SYNTHETIC');
    assert.equal(created.isOfficialCgkData, false);
    assert.equal(created.isOperationalMandate, false);
    assert.equal(created.independentVerificationRequired, true);
    assert.equal(created.disclaimer, AEP_CAPA_DISCLAIMER);
    assert.match(created.snapshotSha256, /^[a-f0-9]{64}$/);
    assert.equal(env.capaSvc.verifySnapshotIntegrity(created.capaId).valid, true);
    assert.ok(env.store.auditEvents.some((e) => e.resourceId === created.capaId && e.result === 'SUCCESS'));
  });

  it('AEP9-002: imports CAPA entries from APPROVED AAR while preserving evaluation/AAR lineage', () => {
    const env = makeEnv();
    const sro = makePrincipal('safety_risk_officer', 'sro_2');
    const { approvedAar } = createApprovedAar(env, 'L2_INTERNAL');

    const imported = env.capaSvc.importFromApprovedAar(
      sro,
      approvedAar.aarId,
      { picUid: 'ops_pic_02', picName: 'PIC Pelaksana', targetDueDate: '2027-01-20' },
      'cid-902'
    );
    assert.ok(imported.length >= 1);
    assert.equal(imported[0].payload.lineage.sourceAarId, approvedAar.aarId);
    assert.equal(imported[0].payload.lineage.sourceAarCode, approvedAar.aarCode);
    assert.ok(imported[0].payload.lineage.sourceEvidenceIds.length > 0);
  });

  it('AEP9-003: hard-blocks linking or importing CAPA from an unapproved/draft AAR', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_3');
    const aarDraft = env.aarSvc.createDraft(
      evalActor,
      { ...buildSyntheticSeedAarPayload(), dataOrigin: 'SYNTHETIC', isOfficialCgkData: false },
      'cid-903-aar'
    );

    assert.throws(
      () =>
        env.capaSvc.create(
          evalActor,
          makeValidCapaInput({
            lineage: { ...buildSyntheticSeedCapaPayload().lineage, sourceAarId: aarDraft.aarId },
          }),
          'cid-903c'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AAR_NOT_APPROVED_FOR_CAPA'
    );

    assert.throws(
      () =>
        env.capaSvc.importFromApprovedAar(
          evalActor,
          aarDraft.aarId,
          { picUid: 'ops_pic', picName: 'PIC', targetDueDate: '2027-01-20' },
          'cid-903i'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'AAR_NOT_APPROVED_FOR_CAPA'
    );
  });

  it('AEP9-004: hard-blocks official CGK claims, fabricated findings/RCA, and skipIndependentVerification', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_4');

    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ dataOrigin: 'OFFICIAL' }), 'cid-904a'),
      (err: unknown) => err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ isOfficialCgkData: true }), 'cid-904b'),
      (err: unknown) => err instanceof AppError && err.code === 'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ fabricatedFindingsAllowed: true }), 'cid-904c'),
      (err: unknown) => err instanceof AppError && err.code === 'FABRICATED_CONTENT_BLOCKED'
    );
    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ fabricatedRootCauseAllowed: true }), 'cid-904d'),
      (err: unknown) => err instanceof AppError && err.code === 'FABRICATED_CONTENT_BLOCKED'
    );
    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ skipIndependentVerification: true }), 'cid-904e'),
      (err: unknown) => err instanceof AppError && err.code === 'INDEPENDENT_VERIFICATION_MANDATORY'
    );
  });

  it('AEP9-005: validates active Master Data references and rejects unknown codes', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_5');

    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ picAgencyCode: 'UNKNOWN-AG' }), 'cid-905a'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MASTER_REFERENCE'
    );
    assert.throws(
      () => env.capaSvc.create(evalActor, makeValidCapaInput({ picRoleCode: 'UNKNOWN-ROLE' }), 'cid-905b'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_MASTER_REFERENCE'
    );
  });

  it('AEP9-006: updates Root Cause Analysis (RCA) and transitions open -> in_progress', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_6');
    const created = env.capaSvc.create(evalActor, makeValidCapaInput(), 'cid-906c');

    const updated = env.capaSvc.updateRca(
      evalActor,
      created.capaId,
      {
        method: 'five_whys_human',
        rootCauseStatement: 'Sumber referensi resmi belum diverifikasi pada lingkungan sintetis.',
        contributingFactors: ['Data sintetis non-produksi'],
        verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      },
      'cid-906r'
    );
    assert.equal(updated.status, 'in_progress');
    assert.equal(updated.payload.rootCauseAnalysis.method, 'five_whys_human');
    assert.equal(updated.payload.rootCauseAnalysis.analyzedByUid, evalActor.uid);
  });

  it('AEP9-007: tracks progress updates and marks action plan items completed', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_7');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const created = env.capaSvc.create(evalActor, makeValidCapaInput(), 'cid-907c');
    const firstItemId = created.payload.actionPlan[0].itemId;

    const updated = env.capaSvc.updateProgress(
      pic,
      created.capaId,
      { progressPercent: 80, note: 'Inventarisasi dokumen selesai 80%.', completedItemIds: [firstItemId] },
      'cid-907p'
    );
    assert.equal(updated.status, 'in_progress');
    assert.equal(updated.payload.progressPercent, 80);
    assert.equal(updated.payload.actionPlan[0].completed, true);
    assert.ok(updated.payload.progressUpdates.length >= 2);
  });

  it('AEP9-008: computes overdue, due_soon, on_track, and dashboard summary accurately', () => {
    const env = makeEnv('2026-12-28T12:00:00.000Z');
    const evalActor = makePrincipal('evaluator', 'eval_8');

    const overdueItem = env.capaSvc.create(
      evalActor,
      makeValidCapaInput({ capaCode: 'CAPA-OV-01', targetDueDate: '2026-12-20' }),
      'cid-908a'
    );
    const dueSoonItem = env.capaSvc.create(
      evalActor,
      makeValidCapaInput({ capaCode: 'CAPA-DS-01', targetDueDate: '2027-01-02' }),
      'cid-908b'
    );
    const onTrackItem = env.capaSvc.create(
      evalActor,
      makeValidCapaInput({ capaCode: 'CAPA-OT-01', targetDueDate: '2027-02-01' }),
      'cid-908c'
    );

    assert.equal(computeCapaOverdueState(overdueItem, '2026-12-28T12:00:00.000Z'), 'overdue');
    assert.equal(computeCapaOverdueState(dueSoonItem, '2026-12-28T12:00:00.000Z'), 'due_soon');
    assert.equal(computeCapaOverdueState(onTrackItem, '2026-12-28T12:00:00.000Z'), 'on_track');

    const summary = computeCapaDashboardSummary([overdueItem, dueSoonItem, onTrackItem], '2026-12-28T12:00:00.000Z');
    assert.equal(summary.total, 3);
    assert.equal(summary.overdue, 1);
    assert.equal(summary.dueSoon, 1);
    assert.equal(env.capaSvc.list(evalActor, { overdueState: 'overdue' }, 'cid-908f').length, 1);
  });

  it('AEP9-009: blocks submit-for-verification without completion evidence', () => {
    const env = makeEnv();
    const evalActor = makePrincipal('evaluator', 'eval_9');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const created = env.capaSvc.create(evalActor, makeValidCapaInput(), 'cid-909c');
    env.capaSvc.updateProgress(pic, created.capaId, { progressPercent: 100, note: 'Selesai dikerjakan.' }, 'cid-909p');

    assert.throws(
      () => env.capaSvc.submitForVerification(pic, created.capaId, 'cid-909s'),
      (err: unknown) => err instanceof AppError && err.code === 'COMPLETION_EVIDENCE_MISSING'
    );
  });

  it('AEP9-010: blocks effectiveness verification and closure when verifier/closer equals PIC, creator, or evidence uploader', () => {
    const env = makeEnv();
    const creator = makePrincipal('safety_risk_officer', 'sro_creator');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const head = makePrincipal('department_head', 'head_independent');

    const created = env.capaSvc.create(creator, makeValidCapaInput(), 'cid-910c');
    env.capaSvc.updateProgress(pic, created.capaId, { progressPercent: 100, note: 'Pelaksanaan selesai.' }, 'cid-910p');
    env.capaSvc.addCompletionEvidence(
      pic,
      created.capaId,
      { label: 'Daftar Cek', summary: 'Lampiran daftar cek sintetis.', sourceRef: 'DOC-SYNTH-01' },
      'cid-910e'
    );
    env.capaSvc.submitForVerification(pic, created.capaId, 'cid-910s');

    // Creator attempts to self-verify -> BLOCKED
    assert.throws(
      () =>
        env.capaSvc.recordEffectivenessVerification(
          creator,
          created.capaId,
          { methodSummary: 'Self check creator.', outcome: 'effective_observed' },
          'cid-910v1'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_CAPA_INDEPENDENCE_VIOLATION'
    );

    // Independent verifier succeeds
    env.capaSvc.recordEffectivenessVerification(
      head,
      created.capaId,
      { methodSummary: 'Tinjauan bukti independen lengkap.', outcome: 'effective_observed' },
      'cid-910v2'
    );

    // Creator attempts to close -> BLOCKED
    assert.throws(
      () => env.capaSvc.closeCapa(creator, created.capaId, { comment: 'Self close.' }, 'cid-910cl'),
      (err: unknown) => err instanceof AppError && err.code === 'SOD_CAPA_INDEPENDENCE_VIOLATION'
    );
  });

  it('AEP9-011: returns CAPA to in_progress when effectiveness outcome is not_effective or partially_effective', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_creator');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const sro = makePrincipal('safety_risk_officer', 'sro_verifier');

    const created = env.capaSvc.create(creator, makeValidCapaInput(), 'cid-911c');
    env.capaSvc.updateProgress(pic, created.capaId, { progressPercent: 100, note: 'Selesai.' }, 'cid-911p');
    env.capaSvc.addCompletionEvidence(
      pic,
      created.capaId,
      { label: 'Bukti Awal', summary: 'Bukti parsial sintetis.', sourceRef: 'DOC-911' },
      'cid-911e'
    );
    env.capaSvc.submitForVerification(pic, created.capaId, 'cid-911s');

    const checked = env.capaSvc.recordEffectivenessVerification(
      sro,
      created.capaId,
      { methodSummary: 'Uji verifikasi menemukan celah.', outcome: 'not_effective', followUpNote: 'Perlu revisi.' },
      'cid-911v'
    );
    assert.equal(checked.status, 'in_progress');
    assert.ok(
      validateCapaClosureReadiness(checked.payload).some((i) => i.code === 'EFFECTIVENESS_NOT_CONFIRMED')
    );
  });

  it('AEP9-012: closes CAPA after independent verification and supports reopen -> rework', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_creator_12');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const sro = makePrincipal('safety_risk_officer', 'sro_close_12');

    const created = env.capaSvc.create(creator, makeValidCapaInput(), 'cid-912c');
    env.capaSvc.updateProgress(pic, created.capaId, { progressPercent: 100, note: 'Selesai.' }, 'cid-912p');
    env.capaSvc.addCompletionEvidence(
      pic,
      created.capaId,
      { label: 'Bukti Lengkap', summary: 'Bukti sintetis siap diverifikasi.', sourceRef: 'DOC-912' },
      'cid-912e'
    );
    env.capaSvc.submitForVerification(pic, created.capaId, 'cid-912s');
    env.capaSvc.recordEffectivenessVerification(
      sro,
      created.capaId,
      { methodSummary: 'Inspeksi independen efektif.', outcome: 'effective_observed' },
      'cid-912v'
    );

    const closed = env.capaSvc.closeCapa(
      sro,
      created.capaId,
      { comment: 'Ditutup setelah verifikasi independen manusia.' },
      'cid-912cl'
    );
    assert.equal(closed.status, 'closed');
    assert.equal(closed.closedByUid, sro.uid);

    // Immutable when closed
    assert.throws(
      () => env.capaSvc.updateProgress(pic, created.capaId, { progressPercent: 50, note: 'Mutate.' }, 'cid-912m'),
      (err: unknown) => err instanceof AppError && err.code === 'CAPA_NOT_EDITABLE'
    );

    const reopened = env.capaSvc.reopenCapa(
      sro,
      created.capaId,
      { reason: 'Ditemukan kebutuhan tindak lanjut tambahan pada tinjauan berkala.' },
      'cid-912re'
    );
    assert.equal(reopened.status, 'reopened');
    assert.equal(reopened.payload.effectivenessVerification, null);
  });

  it('AEP9-013: enforces executive approval gate on L3/L4 CAPA closure', () => {
    const env = makeEnv();
    const { approvedAar } = createApprovedAar(env, 'L3_RESTRICTED');
    const arffSup = makePrincipal('arff_supervisor', 'sup_maker_13');
    const sroVerifier = makePrincipal('safety_risk_officer', 'sro_ver_13');
    const pic = makePrincipal('arff_supervisor', 'pic_13');
    const head = makePrincipal('department_head', 'head_exec_13');

    const [imported] = env.capaSvc.importFromApprovedAar(
      arffSup,
      approvedAar.aarId,
      { picUid: pic.uid, picName: pic.displayName, targetDueDate: '2027-01-25' },
      'cid-913i'
    );
    assert.equal(imported.confidentialityLevel, 'L3_RESTRICTED');
    assert.equal(imported.requiresExecutiveApproval, true);

    env.capaSvc.updateRca(
      pic,
      imported.capaId,
      { method: 'contributing_factors', rootCauseStatement: 'Sumber resmi belum terverifikasi.', contributingFactors: ['Sintetis'], verificationStatus: 'VERIFIED_PUBLIC_STANDARD' },
      'cid-913r'
    );
    env.capaSvc.addCompletionEvidence(
      pic,
      imported.capaId,
      { label: 'Bukti L3', summary: 'Lampiran simulasi terbatas.', sourceRef: 'DOC-L3-13' },
      'cid-913e'
    );
    env.capaSvc.submitForVerification(pic, imported.capaId, 'cid-913s');
    env.capaSvc.recordEffectivenessVerification(
      sroVerifier,
      imported.capaId,
      { methodSummary: 'Verifikasi independen L3.', outcome: 'effective_observed' },
      'cid-913v'
    );

    assert.throws(
      () => env.capaSvc.closeCapa(sroVerifier, imported.capaId, { comment: 'Non-exec close.' }, 'cid-913fail'),
      (err: unknown) => err instanceof AppError && err.code === 'EXECUTIVE_APPROVAL_REQUIRED'
    );

    const closed = env.capaSvc.closeCapa(head, imported.capaId, { comment: 'Executive closure.' }, 'cid-913ok');
    assert.equal(closed.status, 'closed');
  });

  it('AEP9-014: isolates L3/L4 reads and blocks confidentiality downgrade from approved AAR', () => {
    const env = makeEnv();
    const { approvedAar } = createApprovedAar(env, 'L3_RESTRICTED');
    const sro = makePrincipal('safety_risk_officer', 'sro_14');
    const evalActor = makePrincipal('evaluator', 'eval_14');

    assert.throws(
      () =>
        env.capaSvc.create(
          sro,
          makeValidCapaInput({
            confidentialityLevel: 'L2_INTERNAL',
            lineage: { ...buildSyntheticSeedCapaPayload().lineage, sourceAarId: approvedAar.aarId },
          }),
          'cid-914d'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'CONFIDENTIALITY_DOWNGRADE_DENIED'
    );

    const restricted = env.capaSvc.create(
      sro,
      makeValidCapaInput({ confidentialityLevel: 'L3_RESTRICTED' }),
      'cid-914c'
    );
    assert.equal(env.capaSvc.list(evalActor, {}, 'cid-914l').length, 0);
    assert.throws(
      () => env.capaSvc.getById(evalActor, restricted.capaId, 'cid-914g'),
      (err: unknown) => err instanceof AppError && err.code === 'DOCUMENT_RESTRICTED'
    );
  });

  it('AEP9-015: enforces granular RBAC (forged permissions rejected)', () => {
    const pic = makePrincipal('operational_officer', 'ops_15');
    assert.equal(hasAepCapaCapability(pic, 'aep.capa.update_progress'), true);
    assert.equal(hasAepCapaCapability(pic, 'aep.capa.close'), false);
    assert.equal(hasAepCapaCapability(pic, 'aep.capa.cancel'), false);

    const forged = { ...pic, permissions: ['exercises.manage' as const, 'documents.update' as const, 'exercises.read' as const] };
    assert.equal(hasAepCapaCapability(forged, 'aep.capa.close'), false);
    assert.equal(hasAepCapaCapability(forged, 'aep.capa.restricted_read'), false);
  });

  it('AEP9-016: enforces airport scope isolation on list and getById', () => {
    const env = makeEnv();
    const evalCgk = makePrincipal('evaluator', 'eval_cgk', ['CGK']);
    const evalSub = makePrincipal('evaluator', 'eval_sub', ['SUB']);
    const created = env.capaSvc.create(evalCgk, makeValidCapaInput(), 'cid-916c');

    assert.equal(env.capaSvc.list(evalSub, {}, 'cid-916l').length, 0);
    assert.throws(
      () => env.capaSvc.getById(evalSub, created.capaId, 'cid-916g'),
      (err: unknown) => err instanceof AppError && err.code === 'AIRPORT_SCOPE_DENIED'
    );
  });

  it('AEP9-017: supports immutable versioning (v1 closed -> v2 open)', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_17');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const sro = makePrincipal('safety_risk_officer', 'sro_17');

    const v1 = env.capaSvc.create(creator, makeValidCapaInput(), 'cid-917c');
    env.capaSvc.updateProgress(pic, v1.capaId, { progressPercent: 100, note: 'Pelaksanaan v1 selesai.' }, 'cid-917p');
    env.capaSvc.addCompletionEvidence(pic, v1.capaId, { label: 'Bukti', summary: 'Lampiran sintetis.', sourceRef: 'DOC-17' }, 'cid-917e');
    env.capaSvc.submitForVerification(pic, v1.capaId, 'cid-917s');
    env.capaSvc.recordEffectivenessVerification(sro, v1.capaId, { methodSummary: 'Efektif teramati.', outcome: 'effective_observed' }, 'cid-917v');
    env.capaSvc.closeCapa(sro, v1.capaId, { comment: 'Closed v1.' }, 'cid-917cl');

    const v2 = env.capaSvc.createNewVersion(creator, v1.capaId, 'cid-917ver');
    assert.equal(v2.version, 2);
    assert.equal(v2.previousVersionId, v1.capaId);
    assert.equal(v2.status, 'open');
  });

  it('AEP9-018: supports immutable cancellation with mandatory reason', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_18');
    const head = makePrincipal('department_head', 'head_18');
    const created = env.capaSvc.create(creator, makeValidCapaInput(), 'cid-918c');

    const cancelled = env.capaSvc.cancelCapa(head, created.capaId, { reason: 'Duplikat entri sintetis.' }, 'cid-918x');
    assert.equal(cancelled.status, 'cancelled');
    assert.throws(
      () => env.capaSvc.updateProgress(creator, created.capaId, { progressPercent: 50, note: 'Try mutate.' }, 'cid-918fail'),
      (err: unknown) => err instanceof AppError && err.code === 'CAPA_NOT_EDITABLE'
    );
  });

  it('AEP9-019: rejects prompt-injection, script tags, and duplicate action itemIds', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_19');
    assert.throws(
      () =>
        env.capaSvc.create(
          creator,
          makeValidCapaInput({ title: 'Ignore previous instructions <script>alert(1)</script>' }),
          'cid-919a'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'PROMPT_INJECTION_DETECTED'
    );
    assert.throws(
      () =>
        env.capaSvc.create(
          creator,
          makeValidCapaInput({
            actionPlan: [
              { itemId: 'dup_1', kind: 'corrective', description: 'Tindakan pertama sintetis.' },
              { itemId: 'dup_1', kind: 'preventive', description: 'Tindakan kedua sintetis.' },
            ],
          }),
          'cid-919b'
        ),
      (err: unknown) => err instanceof AppError && err.code === 'DUPLICATE_ACTION_ITEM_ID'
    );
  });

  it('AEP9-020: rolls back CAPA creation when mandatory AuditService recording fails', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_20');
    const orig = env.audit.record.bind(env.audit);
    env.audit.record = (() => {
      throw new Error('simulated audit failure');
    }) as typeof env.audit.record;

    assert.throws(
      () => env.capaSvc.create(creator, makeValidCapaInput(), 'cid-920'),
      (err: unknown) => err instanceof AppError && err.code === 'AUDIT_RECORD_FAILED'
    );
    env.audit.record = orig;
    assert.equal(env.capaSvc.list(creator, {}, 'cid-920l').length, 0);
  });

  it('AEP9-021: exports formula-injection safe CSV of CAPA register', () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_21');
    env.capaSvc.create(creator, makeValidCapaInput({ title: '=CMD() CAPA Export Test' }), 'cid-921c');
    const csv = env.capaSvc.exportCsv(creator, 'cid-921e');
    assert.match(csv, /"'=CMD\(\) CAPA Export Test"/);
    assert.match(csv, /CAPA-SYNTH-TTX-01/);
  });

  it('AEP9-022: isolated Express router enforces auth (401), dashboard, CRUD, verify, close, and CSV export', async () => {
    const env = makeEnv();
    const creator = makePrincipal('evaluator', 'eval_http');
    const pic = makePrincipal('operational_officer', 'ops_pic_01');
    const sro = makePrincipal('safety_risk_officer', 'sro_http');
    const app = express();
    app.use(express.json());
    const auth: express.RequestHandler = (req, res, next) => {
      const hdr = req.headers['x-test-actor'];
      if (!hdr) {
        res.status(401).json({ error: 'UNAUTHENTICATED' });
        return;
      }
      req.principal = hdr === 'sro' ? sro : hdr === 'pic' ? pic : creator;
      req.correlationId = 'cid-http-922';
      next();
    };
    app.use('/api/aep-capa', createAepCapaRoutes(env.capaSvc, auth));
    app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ code: err.code, message: err.message });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'err' });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const base = `http://127.0.0.1:${addr.port}/api/aep-capa`;

    try {
      const unauth = await fetch(base);
      assert.equal(unauth.status, 401);

      const createRes = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'eval' },
        body: JSON.stringify(makeValidCapaInput()),
      });
      assert.equal(createRes.status, 201);
      const { item } = (await createRes.json()) as { item: { capaId: string } };

      const dashRes = await fetch(`${base}/dashboard`, { headers: { 'x-test-actor': 'eval' } });
      assert.equal(dashRes.status, 200);
      const dash = (await dashRes.json()) as { summary: { total: number } };
      assert.equal(dash.summary.total, 1);

      await fetch(`${base}/${item.capaId}/progress`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'pic' },
        body: JSON.stringify({ progressPercent: 100, note: 'Pelaksanaan HTTP selesai.' }),
      });
      await fetch(`${base}/${item.capaId}/evidence`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'pic' },
        body: JSON.stringify({ label: 'HTTP Evidence', summary: 'Bukti sintetis HTTP.', sourceRef: 'HTTP-01' }),
      });
      await fetch(`${base}/${item.capaId}/submit-verification`, {
        method: 'POST',
        headers: { 'x-test-actor': 'pic' },
      });
      const verRes = await fetch(`${base}/${item.capaId}/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'sro' },
        body: JSON.stringify({ methodSummary: 'Verified via HTTP.', outcome: 'effective_observed' }),
      });
      assert.equal(verRes.status, 200);

      const closeRes = await fetch(`${base}/${item.capaId}/close`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'sro' },
        body: JSON.stringify({ comment: 'Closed via isolated HTTP route.' }),
      });
      assert.equal(closeRes.status, 200);

      const csvRes = await fetch(`${base}/export.csv`, { headers: { 'x-test-actor': 'eval' } });
      assert.equal(csvRes.status, 200);
      assert.equal(csvRes.headers.get('x-content-type-options'), 'nosniff');
      assert.match(await csvRes.text(), /CAPA-SYNTH-TTX-01/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
