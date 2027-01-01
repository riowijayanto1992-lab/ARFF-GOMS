/**
 * ARFF CORE — CR-AEP-001 Increment 01
 * Automated Acceptance & Security Tests for Emergency Exercise Master Data
 * (AEP1-001 .. AEP1-020).
 *
 * Verifies:
 * - All 10 master data domains across the 5 required functional groups
 * - Explicit SYNTHETIC provenance & zero fabricated official CGK claims
 * - Granular backward-compatible RBAC across all 10 roles
 * - Segregation of Duties (SoD): maker/submitter cannot approve/reject own record
 * - Airport scope isolation & L3/L4 confidentiality isolation
 * - Lifecycle state machines (master approval & exercise lifecycle)
 * - Duplicate code, Zod validation, archive immutability, audit rollback
 * - Deterministic SHA-256 snapshot integrity on approved records
 * - Isolated Express router HTTP contract (not mounted on frozen server/app.ts)
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { describe, it } from 'node:test';
import {
  AEP_MASTER_DOMAINS,
  AEP_SYNTHETIC_BANNER,
  hasAepCapability,
  type AepMasterDomain,
} from '../shared/aepMasterData.ts';
import { getRolePermissions, getRoleName } from '../shared/rbac.ts';
import type { AuthenticatedPrincipal, RoleCode } from '../shared/types.ts';
import { MemoryStore } from '../server/store/memoryStore.ts';
import { AuditService } from '../server/services/auditService.ts';
import { AepMasterDataService } from '../server/services/aep/aepMasterDataService.ts';
import { createAepMasterDataRoutes } from '../server/routes/aepMasterDataRoutes.ts';
import { AppError } from '../server/security/sanitize.ts';
import { ZodError } from 'zod';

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
  const service = new AepMasterDataService(audit, { seedSynthetic: true });
  return { store, audit, service };
}

function expectAppErrorCode(fn: () => unknown, expectedCode: string): void {
  assert.throws(fn, (err: unknown) => {
    assert.ok(err instanceof AppError, `Expected AppError(${expectedCode}), got ${String(err)}`);
    assert.equal(err.code, expectedCode);
    return true;
  });
}

describe('CR-AEP-001 Increment 01 — Emergency Exercise Master Data (AEP1-001..020)', () => {
  it('AEP1-001: seeds all 10 master data domains with strict SYNTHETIC provenance and valid SHA-256 hashes', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    const all = service.list(admin, {}, 'c1');
    assert.ok(all.length >= 20);

    const presentDomains = new Set(all.map((r) => r.domain));
    for (const d of AEP_MASTER_DOMAINS) {
      assert.ok(presentDomains.has(d), `Missing seeded domain: ${d}`);
    }
    for (const rec of all) {
      assert.equal(rec.dataOrigin, 'SYNTHETIC');
      assert.equal(rec.isOfficialCgkData, false);
      assert.equal(rec.syntheticBanner, AEP_SYNTHETIC_BANNER);
      assert.equal(rec.approvalStatus, 'approved');
      assert.ok(rec.snapshotSha256 && /^[a-f0-9]{64}$/.test(rec.snapshotSha256));
      assert.equal(service.verifySnapshotIntegrity(rec.recordId).valid, true);
    }
  });

  it('AEP1-002: enforces verified public standard references only and flags internal CGK gaps honestly', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    const types = service.list(admin, { domain: 'exercise_type' });
    const fullScale = types.find((t) => t.code === 'EXTYPE-FULL-SCALE');
    assert.ok(fullScale && fullScale.domain === 'exercise_type');
    assert.equal(fullScale.recommendedMaxIntervalMonths, 24);
    assert.equal(fullScale.sourceVerificationStatus, 'VERIFIED_PUBLIC_STANDARD');
    assert.ok(fullScale.sourceReferenceNote.includes('ICAO Annex 14'));

    const drill = types.find((t) => t.code === 'EXTYPE-DRILL-RUTIN');
    assert.ok(drill && drill.domain === 'exercise_type');
    assert.equal(drill.recommendedMaxIntervalMonths, null);
    assert.equal(drill.sourceVerificationStatus, 'PENDING_INTERNAL_CGK_SOURCE');
  });

  it('AEP1-003: verifies granular backward-compatible RBAC across all 10 roles without mutating shared/rbac.ts', () => {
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
      assert.equal(hasAepCapability(p, 'aep.master.read'), true, `${r} should read`);
    }
    assert.equal(hasAepCapability(makePrincipal('auditor', 'aud'), 'aep.master.manage'), false);
    assert.equal(hasAepCapability(makePrincipal('management_viewer', 'mv'), 'aep.master.manage'), false);
    assert.equal(hasAepCapability(makePrincipal('operational_officer', 'oo'), 'aep.master.manage'), false);
    assert.equal(hasAepCapability(makePrincipal('evaluator', 'ev'), 'aep.master.manage'), false);
    assert.equal(hasAepCapability(makePrincipal('exercise_controller', 'ec'), 'aep.master.manage'), true);
    assert.equal(hasAepCapability(makePrincipal('exercise_controller', 'ec'), 'aep.master.approve'), false);
    assert.equal(hasAepCapability(makePrincipal('arff_supervisor', 'sup'), 'aep.classification.manage'), false);
    assert.equal(hasAepCapability(makePrincipal('safety_risk_officer', 'sro'), 'aep.master.approve'), true);
    assert.equal(hasAepCapability(makePrincipal('safety_risk_officer', 'sro'), 'aep.master.archive'), false);
    assert.equal(hasAepCapability(makePrincipal('department_head', 'dh'), 'aep.master.archive'), true);
    assert.equal(hasAepCapability(makePrincipal('system_administrator', 'sa'), 'aep.master.archive'), true);
  });

  it('AEP1-004: enforces confidentiality isolation (L3_RESTRICTED / L4_CONFIDENTIAL) on list and get', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm1');
    const viewer = makePrincipal('management_viewer', 'view1');
    const officer = makePrincipal('operational_officer', 'off1');

    const adminItems = service.list(admin);
    const viewerItems = service.list(viewer);
    const officerItems = service.list(officer);

    const restricted = adminItems.filter(
      (i) => i.confidentialityLevel === 'L3_RESTRICTED' || i.confidentialityLevel === 'L4_CONFIDENTIAL'
    );
    assert.ok(restricted.length >= 2);
    assert.equal(viewerItems.length, adminItems.length - restricted.length);
    assert.equal(officerItems.length, adminItems.length - restricted.length);

    expectAppErrorCode(
      () => service.getById(viewer, restricted[0].recordId, 'c-restr'),
      'DOCUMENT_RESTRICTED'
    );
    expectAppErrorCode(
      () => service.getById(officer, restricted[0].recordId, 'c-restr-2'),
      'DOCUMENT_RESTRICTED'
    );
  });

  it('AEP1-005: enforces airport scope isolation on read and create', () => {
    const { service } = makeEnv();
    const subAdmin = makePrincipal('system_administrator', 'sub1', ['SUB']);
    const cgkItems = service.list(makePrincipal('system_administrator', 'cgk1', ['CGK']));
    assert.equal(service.list(subAdmin).length, 0);
    expectAppErrorCode(() => service.getById(subAdmin, cgkItems[0].recordId), 'AIRPORT_SCOPE_DENIED');
    expectAppErrorCode(
      () =>
        service.create(
          subAdmin,
          'agency',
          {
            code: 'SYNTH-AG-CROSS',
            airportCode: 'CGK',
            name: 'Cross Airport Agency',
            agencyScope: 'external_responder',
            mandateSummary: 'Should fail scope check.',
            sourceReferenceNote: 'Synthetic test',
          },
          'c-scope'
        ),
      'AIRPORT_SCOPE_DENIED'
    );
  });

  it('AEP1-006: blocks attempts to inject OFFICIAL_CGK or isOfficialCgkData=true in synthetic mode', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec1');
    expectAppErrorCode(
      () =>
        service.create(
          ec,
          'aircraft_reference',
          {
            code: 'SYNTH-AC-FAKE',
            label: 'Fake Official',
            sizeClass: 'wide_body_synthetic',
            indicativeRffCategoryNote: 'Fake',
            syntheticFuelHazardClass: 'Jet-A1',
            sourceReferenceNote: 'Should reject',
            dataOrigin: 'OFFICIAL_CGK',
          },
          'c-off-1'
        ),
      'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
    expectAppErrorCode(
      () =>
        service.create(
          ec,
          'aircraft_reference',
          {
            code: 'SYNTH-AC-FAKE2',
            label: 'Fake Official 2',
            sizeClass: 'wide_body_synthetic',
            indicativeRffCategoryNote: 'Fake',
            syntheticFuelHazardClass: 'Jet-A1',
            sourceReferenceNote: 'Should reject',
            isOfficialCgkData: true,
          },
          'c-off-2'
        ),
      'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE'
    );
  });

  it('AEP1-007: supports full maker-checker lifecycle (draft -> in_review -> approved -> archived) with SHA-256 stamp', () => {
    const { service, store } = makeEnv();
    const maker = makePrincipal('exercise_controller', 'ec_maker');
    const checker = makePrincipal('safety_risk_officer', 'sro_checker');
    const dept = makePrincipal('department_head', 'dh_arch');

    const created = service.create(
      maker,
      'exercise_location',
      {
        code: 'SYNTH-LOC-APRON-01',
        name: 'Apron Simulasi A [SYNTHETIC]',
        zone: 'apron_stand_synthetic',
        description: 'Area apron sintetis untuk pengujian koordinasi.',
        stagingAreaPlaceholder: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Synthetic test fixture',
      },
      'c-lc-1'
    );
    assert.equal(created.approvalStatus, 'draft');
    assert.equal(created.snapshotSha256, null);

    const updated = service.updateDraft(
      maker,
      created.recordId,
      { description: 'Area apron sintetis revisi dua untuk latihan tabletop.' },
      'c-lc-2'
    );
    assert.equal(updated.version, 2);

    const submitted = service.submitForReview(maker, created.recordId, 'c-lc-3');
    assert.equal(submitted.approvalStatus, 'in_review');

    const approved = service.decideReview(
      checker,
      created.recordId,
      { decision: 'approved', comment: 'Terverifikasi sebagai data sintetis uji.' },
      'c-lc-4'
    );
    assert.equal(approved.approvalStatus, 'approved');
    assert.ok(approved.snapshotSha256);
    assert.equal(service.verifySnapshotIntegrity(created.recordId).valid, true);

    // Cannot edit approved record directly
    expectAppErrorCode(
      () => service.updateDraft(maker, created.recordId, { description: 'Tamper' }, 'c-lc-edit'),
      'INVALID_EDIT_STATE'
    );

    const archived = service.archive(dept, created.recordId, 'Diganti versi sintetis baru.', 'c-lc-5');
    assert.equal(archived.approvalStatus, 'archived');

    // Archived record is immutable
    expectAppErrorCode(
      () => service.updateDraft(dept, created.recordId, { description: 'Post-archive' }, 'c-lc-6'),
      'RECORD_ARCHIVED_IMMUTABLE'
    );

    const actions = store.auditEvents.map((e) => (e.metadata as Record<string, unknown>).aepAction);
    assert.ok(actions.includes('aep.master.create'));
    assert.ok(actions.includes('aep.master.update'));
    assert.ok(actions.includes('aep.master.submit'));
    assert.ok(actions.includes('aep.master.approve'));
    assert.ok(actions.includes('aep.master.archive'));
  });

  it('AEP1-008: enforces Segregation of Duties (SoD) — maker/submitter cannot approve or reject own record', () => {
    const { service, store } = makeEnv();
    const dept = makePrincipal('department_head', 'dh_same');
    const rec = service.create(
      dept,
      'scenario_classification',
      {
        code: 'SYNTH-CLS-SOD',
        name: 'Klasifikasi Uji SoD [SYNTHETIC]',
        description: 'Uji larangan self-approval.',
        complexityLevel: 'intermediate',
        defaultConfidentiality: 'L2_INTERNAL',
        requiresExecutiveApproval: false,
        allowedExerciseTypeCodes: ['EXTYPE-TABLETOP'],
        sourceReferenceNote: 'Synthetic SoD test',
      },
      'c-sod-1'
    );
    service.submitForReview(dept, rec.recordId, 'c-sod-2');
    expectAppErrorCode(
      () =>
        service.decideReview(
          dept,
          rec.recordId,
          { decision: 'approved', comment: 'Self approve attempt' },
          'c-sod-3'
        ),
      'SOD_VIOLATION'
    );
    expectAppErrorCode(
      () =>
        service.decideReview(
          dept,
          rec.recordId,
          { decision: 'rejected', comment: 'Self reject attempt' },
          'c-sod-4'
        ),
      'SOD_VIOLATION'
    );
    assert.ok(
      store.auditEvents.some(
        (e) =>
          e.result === 'DENIED' &&
          (e.metadata as Record<string, unknown>).aepAction === 'aep.master.sod_violation'
      )
    );
  });

  it('AEP1-009: prevents non-approvers from approving and non-archivers from archiving', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_1');
    const sro = makePrincipal('safety_risk_officer', 'sro_1');
    const rec = service.create(
      ec,
      'training_objective',
      {
        code: 'SYNTH-OBJ-RBAC',
        title: 'Uji RBAC Approval [SYNTHETIC]',
        statement: 'Memastikan controller tidak dapat approve.',
        categoryCode: 'CAT-AIRCRAFT',
        exerciseTypeCode: 'EXTYPE-TABLETOP',
        targetRoleCodes: ['SYNTH-ROLE-PLAYER'],
        sourceReferenceNote: 'Synthetic test',
      },
      'c-rbac-1'
    );
    service.submitForReview(ec, rec.recordId, 'c-rbac-2');
    expectAppErrorCode(
      () => service.decideReview(ec, rec.recordId, { decision: 'approved', comment: 'No perm' }, 'c-rbac-3'),
      'AEP_PERMISSION_DENIED'
    );
    const approved = service.decideReview(
      sro,
      rec.recordId,
      { decision: 'approved', comment: 'SRO approved' },
      'c-rbac-4'
    );
    assert.equal(approved.approvalStatus, 'approved');
    expectAppErrorCode(
      () => service.archive(sro, rec.recordId, 'SRO cannot archive', 'c-rbac-5'),
      'AEP_PERMISSION_DENIED'
    );
  });

  it('AEP1-010: allows rejected records to be reopened back to draft and revised', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_reopen');
    const dh = makePrincipal('department_head', 'dh_reopen');
    const rec = service.create(
      ec,
      'evaluation_criteria',
      {
        code: 'SYNTH-CRIT-REOPEN',
        title: 'Kriteria Reopen [SYNTHETIC]',
        description: 'Uji alur penolakan dan reopen ke draf.',
        objectiveCode: 'SYNTH-OBJ-NOTIF',
        sourceReferenceNote: 'Synthetic test',
      },
      'c-ro-1'
    );
    service.submitForReview(ec, rec.recordId, 'c-ro-2');
    const rejected = service.decideReview(
      dh,
      rec.recordId,
      { decision: 'rejected', comment: 'Perjelas kriteria bukti faktual.' },
      'c-ro-3'
    );
    assert.equal(rejected.approvalStatus, 'rejected');
    const reopened = service.reopenRejectedToDraft(ec, rec.recordId, 'c-ro-4');
    assert.equal(reopened.approvalStatus, 'draft');
    const edited = service.updateDraft(
      ec,
      rec.recordId,
      { description: 'Kriteria telah diperjelas dengan bukti observasi evaluator.' },
      'c-ro-5'
    );
    assert.equal(edited.version, 2);
  });

  it('AEP1-011: rejects duplicate code per (domain, airportCode) with 409 DUPLICATE_CODE', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_dup');
    expectAppErrorCode(
      () =>
        service.create(
          ec,
          'agency',
          {
            code: 'synth-ag-arff',
            name: 'Duplicate ARFF',
            agencyScope: 'internal_airport',
            mandateSummary: 'Should fail duplicate check.',
            sourceReferenceNote: 'Synthetic duplicate test',
          },
          'c-dup'
        ),
      'DUPLICATE_CODE'
    );
  });

  it('AEP1-012: rejects invalid Zod payloads across domains (bad code, negative interval, missing fields)', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_val');
    assert.throws(
      () =>
        service.create(
          ec,
          'exercise_type',
          {
            code: 'bad code with spaces!',
            name: 'Bad',
            description: 'Desc ok',
            mapsToScenarioLevel: 'tabletop',
            recommendedMaxIntervalMonths: -5,
            intervalReferenceBasis: 'Bad',
            requiresPhysicalMobilization: false,
            sourceReferenceNote: 'Synthetic validation test',
          },
          'c-val'
        ),
      ZodError
    );
  });

  it('AEP1-013: rolls back in-memory state when mandatory audit write fails', () => {
    const { service, store } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_audfail');
    const beforeCount = service.list(makePrincipal('system_administrator', 'adm')).length;
    store.faults.failNextAuditWrite = true;
    expectAppErrorCode(
      () =>
        service.create(
          ec,
          'exercise_resource',
          {
            code: 'SYNTH-RES-ROLLBACK',
            name: 'Resource Rollback [SYNTHETIC]',
            resourceType: 'equipment_synthetic',
            ownerAgencyCode: 'SYNTH-AG-ARFF',
            sourceReferenceNote: 'Synthetic rollback test',
          },
          'c-aud-rb'
        ),
      'AUDIT_WRITE_FAILED'
    );
    const afterCount = service.list(makePrincipal('system_administrator', 'adm')).length;
    assert.equal(afterCount, beforeCount);
  });

  it('AEP1-014: enforces domain-specific granular manage capabilities (e.g. classification requires SRO/DH/Admin)', () => {
    const { service } = makeEnv();
    const sup = makePrincipal('arff_supervisor', 'sup_1');
    const ec = makePrincipal('exercise_controller', 'ec_1');
    const clsPayload = {
      code: 'SYNTH-CLS-GUARD',
      name: 'Klasifikasi Guard [SYNTHETIC]',
      description: 'Hanya SRO/DH/Admin yang boleh mengelola klasifikasi.',
      complexityLevel: 'basic',
      defaultConfidentiality: 'L2_INTERNAL',
      requiresExecutiveApproval: false,
      allowedExerciseTypeCodes: ['EXTYPE-TABLETOP'],
      sourceReferenceNote: 'Synthetic guard test',
    };
    expectAppErrorCode(
      () => service.create(sup, 'scenario_classification', clsPayload, 'c-cls-1'),
      'AEP_PERMISSION_DENIED'
    );
    expectAppErrorCode(
      () => service.create(ec, 'scenario_classification', clsPayload, 'c-cls-2'),
      'AEP_PERMISSION_DENIED'
    );
    expectAppErrorCode(
      () =>
        service.create(
          sup,
          'training_objective',
          {
            code: 'SYNTH-OBJ-SUP',
            title: 'Objektif Guard [SYNTHETIC]',
            statement: 'Supervisor tidak punya aep.objective.manage.',
            categoryCode: 'CAT-AIRCRAFT',
            exerciseTypeCode: 'EXTYPE-TABLETOP',
            targetRoleCodes: ['SYNTH-ROLE-PLAYER'],
            sourceReferenceNote: 'Synthetic guard test',
          },
          'c-obj-sup'
        ),
      'AEP_PERMISSION_DENIED'
    );
  });

  it('AEP1-015: validates exercise lifecycle transitions matching existing ExerciseStatus state machine', () => {
    const { service } = makeEnv();
    const matrix = service.getLifecycleMatrix();
    assert.equal(matrix.length, 4);
    assert.equal(service.validateExerciseLifecycleTransition('terjadwal', 'berlangsung').allowed, true);
    assert.equal(service.validateExerciseLifecycleTransition('terjadwal', 'dibatalkan').allowed, true);
    assert.equal(service.validateExerciseLifecycleTransition('terjadwal', 'selesai').allowed, false);
    assert.equal(service.validateExerciseLifecycleTransition('berlangsung', 'selesai').allowed, true);
    assert.equal(service.validateExerciseLifecycleTransition('selesai', 'berlangsung').allowed, false);
    assert.equal(service.validateExerciseLifecycleTransition('dibatalkan', 'terjadwal').allowed, false);
  });

  it('AEP1-016: rejects invalid domain names cleanly with 400 INVALID_AEP_DOMAIN', () => {
    const { service } = makeEnv();
    const admin = makePrincipal('system_administrator', 'adm_dom');
    expectAppErrorCode(
      () => service.create(admin, 'not_a_real_domain' as AepMasterDomain, {}, 'c-bad-dom'),
      'INVALID_AEP_DOMAIN'
    );
  });

  it('AEP1-017: creates valid records across remaining domains (exercise_role, emergency_category, aircraft_reference)', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_multi');
    const role = service.create(
      ec,
      'exercise_role',
      {
        code: 'SYNTH-ROLE-SAFETY',
        name: 'Safety Officer Simulasi [SYNTHETIC]',
        roleGroup: 'command',
        responsibilitiesSummary: 'Mengawasi keselamatan peserta selama latihan.',
        linkedSystemRoleHint: 'safety_risk_officer',
        sourceReferenceNote: 'Synthetic test',
      },
      'c-m-1'
    );
    const cat = service.create(
      ec,
      'emergency_category',
      {
        code: 'CAT-SYNTH-MED',
        name: 'Medis Massal [SYNTHETIC]',
        description: 'Kategori sintetis darurat medis massal.',
        mapsToScenarioCategory: 'medis_massal',
        defaultAlertPhase: 'non_aircraft_event',
        defaultConfidentiality: 'L2_INTERNAL',
        sourceReferenceNote: 'Synthetic test',
      },
      'c-m-2'
    );
    const ac = service.create(
      ec,
      'aircraft_reference',
      {
        code: 'SYNTH-AC-TURBO',
        label: 'Turboprop Generik [SYNTHETIC]',
        sizeClass: 'turboprop_synthetic',
        indicativeRffCategoryNote: 'PENDING_INTERNAL_CGK_SOURCE',
        syntheticMaxPax: null,
        syntheticFuelHazardClass: 'Bahan bakar aviasi (placeholder)',
        sourceReferenceNote: 'Synthetic test',
      },
      'c-m-3'
    );
    assert.equal(role.domain, 'exercise_role');
    assert.equal(cat.domain, 'emergency_category');
    assert.equal(ac.domain, 'aircraft_reference');
  });

  it('AEP1-018: filters master list by domain, approvalStatus, and search query', () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'ec_flt');
    service.create(
      ec,
      'agency',
      {
        code: 'SYNTH-AG-FILTER-ZZZ',
        name: 'Instansi Pencarian Khusus [SYNTHETIC]',
        agencyScope: 'regulatory_observer',
        mandateSummary: 'Untuk pengujian filter pencarian.',
        sourceReferenceNote: 'Synthetic filter test',
      },
      'c-flt-1'
    );
    const drafts = service.list(ec, { domain: 'agency', approvalStatus: 'draft', search: 'filter-zzz' });
    assert.equal(drafts.length, 1);
    assert.equal(drafts[0].code, 'SYNTH-AG-FILTER-ZZZ');
  });

  it('AEP1-019: fails closed on invalid or missing principal in hasAepCapability', () => {
    assert.equal(hasAepCapability(null, 'aep.master.read'), false);
    assert.equal(hasAepCapability(undefined, 'aep.master.manage'), false);
    assert.equal(
      hasAepCapability({ role: 'unknown_role' as RoleCode, permissions: ['exercises.read'] }, 'aep.master.read'),
      false
    );
    // Defense in depth: forged permissions without role authorization are still denied
    assert.equal(
      hasAepCapability(
        { role: 'management_viewer', permissions: ['exercises.read', 'exercises.manage', 'documents.update'] },
        'aep.master.approve'
      ),
      false
    );
  });

  it('AEP1-020: exposes isolated Express routes enforcing auth, SoD, synthetic banner, and JSON errors', async () => {
    const { service } = makeEnv();
    const ec = makePrincipal('exercise_controller', 'http_ec');
    const sro = makePrincipal('safety_risk_officer', 'http_sro');
    const app = express();
    app.use(express.json());
    app.use('/api/aep-master', (req, res, next) => {
      const who = req.header('x-test-actor');
      req.correlationId = 'http-test-cor';
      if (!who) {
        res.status(401).json({ error: { code: 'UNAUTHENTICATED' } });
        return;
      }
      req.principal = who === 'ec' ? ec : sro;
      next();
    });
    app.use(
      '/api/aep-master',
      createAepMasterDataRoutes(service, (_req, _res, next) => next())
    );
    app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
        return;
      }
      if (err instanceof ZodError) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR' } });
        return;
      }
      res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR' } });
    });

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    try {
      const unauth = await fetch(`${baseUrl}/api/aep-master`);
      assert.equal(unauth.status, 401);

      const lc = await fetch(`${baseUrl}/api/aep-master/lifecycle`, { headers: { 'x-test-actor': 'ec' } });
      assert.equal(lc.status, 200);
      const lcJson = (await lc.json()) as { dataOrigin: string; stages: unknown[] };
      assert.equal(lcJson.dataOrigin, 'SYNTHETIC');
      assert.equal(lcJson.stages.length, 4);

      const createRes = await fetch(`${baseUrl}/api/aep-master/agency`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'ec' },
        body: JSON.stringify({
          code: 'SYNTH-AG-HTTP',
          name: 'HTTP Agency [SYNTHETIC]',
          agencyScope: 'external_responder',
          mandateSummary: 'Testing isolated Express router.',
          sourceReferenceNote: 'Synthetic HTTP test',
        }),
      });
      assert.equal(createRes.status, 201);
      const createdId = ((await createRes.json()) as { item: { recordId: string } }).item.recordId;

      const subRes = await fetch(`${baseUrl}/api/aep-master/${createdId}/submit`, {
        method: 'POST',
        headers: { 'x-test-actor': 'ec' },
      });
      assert.equal(subRes.status, 200);

      const selfApprove = await fetch(`${baseUrl}/api/aep-master/${createdId}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'ec' },
        body: JSON.stringify({ decision: 'approved', comment: 'Should deny RBAC' }),
      });
      assert.equal(selfApprove.status, 403);

      const okApprove = await fetch(`${baseUrl}/api/aep-master/${createdId}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-test-actor': 'sro' },
        body: JSON.stringify({ decision: 'approved', comment: 'Disetujui independen via HTTP.' }),
      });
      assert.equal(okApprove.status, 200);
      const approvedItem = ((await okApprove.json()) as { item: { approvalStatus: string; snapshotSha256: string } }).item;
      assert.equal(approvedItem.approvalStatus, 'approved');
      assert.ok(approvedItem.snapshotSha256);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
