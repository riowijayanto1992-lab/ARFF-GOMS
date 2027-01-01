/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Isolated Operational Master Data Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance Controls:
 * - Strict anti-duplication guard (blocks CR-AEP-001's 10 exercise domains)
 * - Strict SYNTHETIC provenance guard (blocks non-SYNTHETIC / isOfficialCgkData=true)
 * - Layered RBAC (hasOpsMasterCapability) — ZERO `documents.delete` proxy!
 * - Airport scope isolation (fail-closed)
 * - L1–L4 confidentiality gate (L3/L4 restricted)
 * - Domain-level RBAC (planning_budget_officer scoped strictly to cost_center)
 * - Maker-checker Segregation of Duties (createdByUid !== reviewer && submittedByUid !== reviewer)
 * - Immutable approved & archived records (revisions & rollbacks create new version v+1)
 * - Canonical SHA-256 snapshot hashing & tamper verification
 * - Mandatory AuditService trail with full repository snapshot rollback on audit failure
 * - Safe CSV export (formula-injection neutralized via escapeCsvCell)
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  OPS_EXCLUDED_AEP_DOMAINS,
  OPS_MASTER_DOMAINS,
  OPS_MASTER_SCHEMA_VERSION,
  OPS_MASTER_STATUS_TRANSITIONS,
  OPS_PASSIVE_INTEGRATION_PORTS,
  OPS_SYNTHETIC_BANNER,
  canTransitionOpsMasterStatus,
  hasOpsMasterCapability,
  isImmutableOpsMasterStatus,
  isRestrictedOpsConfidentiality,
  isRoleAllowedForOpsDomainManage,
  type OpsMasterApprovalStatus,
  type OpsMasterCapability,
  type OpsMasterDomain,
  type OpsMasterRecord,
} from '../../../shared/opsMasterData.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import {
  InMemoryOpsMasterDataRepository,
  type OpsMasterDataRepository,
} from './opsMasterDataRepository.ts';
import { buildSyntheticOpsMasterSeed } from './opsMasterDataSeed.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function canonicalSha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) {
        out[k] = sortKeys(obj[k]);
      }
      return out;
    }
    return v;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(value))).digest('hex');
}

const confidentialitySchema = z.enum([
  'L1_PUBLIC',
  'L2_INTERNAL',
  'L3_RESTRICTED',
  'L4_CONFIDENTIAL',
]);

const sourceVerificationSchema = z.enum([
  'SYNTHETIC_PLACEHOLDER',
  'VERIFIED_PUBLIC_STANDARD',
  'PENDING_INTERNAL_CGK_SOURCE',
]);

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Kode minimal 3 karakter.')
  .max(64, 'Kode maksimal 64 karakter.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Kode hanya boleh berisi huruf, angka, garis hubung, atau garis bawah.');

const safeText = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((val) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(val), {
      message: 'Teks mengandung karakter kontrol tidak diizinkan.',
    });

const baseCreateFields = {
  code: codeSchema,
  airportCode: z
    .string()
    .trim()
    .min(3)
    .max(8)
    .regex(/^[A-Z0-9]+$/, 'Kode bandara harus huruf kapital/angka.')
    .optional(),
  confidentialityLevel: confidentialitySchema.default('L2_INTERNAL'),
  dataOrigin: z.string().optional(),
  isOfficialCgkData: z.boolean().optional(),
  sourceVerificationStatus: sourceVerificationSchema.default('SYNTHETIC_PLACEHOLDER'),
  sourceReferenceNote: safeText(3, 500),
};

const createSchemaByDomain: Record<OpsMasterDomain, z.ZodObject<z.ZodRawShape>> = {
  station: z
    .object({
      ...baseCreateFields,
      name: safeText(3, 160),
      zoneType: z.enum([
        'main_station_placeholder',
        'satellite_station_placeholder',
        'command_post_placeholder',
        'agent_depot_placeholder',
      ]),
      operationalStatus: z.enum([
        'active_placeholder',
        'standby_placeholder',
        'inactive_placeholder',
      ]),
      coverageNote: safeText(3, 600),
    })
    .strict(),
  vehicle_type: z
    .object({
      ...baseCreateFields,
      name: safeText(3, 160),
      roleGroup: z.enum([
        'major_foam_tender',
        'rapid_intervention',
        'command_vehicle',
        'water_nurse',
        'rescue_support',
        'command_support',
      ]),
      description: safeText(5, 1000),
      capacityReferenceNote: safeText(3, 500),
      maintenanceClass: z.enum(['heavy_special', 'medium_tactical', 'light_command', 'support']),
    })
    .strict(),
  equipment_class: z
    .object({
      ...baseCreateFields,
      name: safeText(3, 160),
      equipmentGroup: z.enum([
        'forcible_entry',
        'hydraulic_rescue',
        'breathing_apparatus',
        'thermal_detection',
        'ppe_protective',
        'medical_triage',
        'communications',
      ]),
      description: safeText(5, 1000),
      inspectionCycleNote: safeText(3, 500),
      requiresCalibration: z.boolean(),
    })
    .strict(),
  agent_type: z
    .object({
      ...baseCreateFields,
      name: safeText(3, 160),
      agentCategory: z.enum(['water', 'principal_foam', 'complementary']),
      unitOfMeasure: z.enum(['liter', 'kilogram']),
      standardReferenceNote: safeText(3, 500),
      tracksExpiryDate: z.boolean(),
      tracksQualityTest: z.boolean(),
    })
    .strict(),
  serviceability_code: z
    .object({
      ...baseCreateFields,
      label: safeText(3, 160),
      readinessImpact: z.enum(['full', 'degraded', 'unavailable']),
      description: safeText(5, 1000),
      requiresSupervisorAck: z.boolean(),
      triggersRemissionCheck: z.boolean(),
    })
    .strict(),
  cost_center: z
    .object({
      ...baseCreateFields,
      name: safeText(3, 160),
      budgetCategory: z.enum([
        'maintenance',
        'extinguishing_agent',
        'equipment',
        'station_facility',
        'operational_support',
      ]),
      fiscalScopeNote: safeText(3, 500),
      activeFlag: z.boolean().default(true),
    })
    .strict(),
};

const ENVELOPE_KEYS = new Set<string>([
  'recordId',
  'versionGroupId',
  'schemaVersion',
  'domain',
  'airportCode',
  'dataOrigin',
  'isOfficialCgkData',
  'syntheticBanner',
  'approvalStatus',
  'version',
  'previousVersionId',
  'restoredFromVersionId',
  'isLatestVersion',
  'snapshotSha256',
  'createdByUid',
  'createdByName',
  'submittedByUid',
  'submittedAt',
  'reviewedByUid',
  'reviewedByName',
  'reviewedAt',
  'reviewComment',
  'archivedByUid',
  'archivedAt',
  'archiveReason',
  'createdAt',
  'updatedAt',
]);

export interface OpsMasterListFilters {
  domain?: OpsMasterDomain;
  approvalStatus?: OpsMasterApprovalStatus;
  search?: string;
  includeHistorical?: boolean;
}

export interface OpsMasterReviewInput {
  decision: 'approved' | 'rejected';
  comment: string;
}

export class OpsMasterDataService {
  private readonly repo: OpsMasterDataRepository;
  private readonly audit: AuditService;

  constructor(
    audit: AuditService,
    options: { repository?: OpsMasterDataRepository; seedSynthetic?: boolean } = {}
  ) {
    this.audit = audit;
    this.repo = options.repository ?? new InMemoryOpsMasterDataRepository();
    if (options.seedSynthetic !== false) {
      for (const rec of buildSyntheticOpsMasterSeed()) {
        const stamped: OpsMasterRecord = {
          ...rec,
          snapshotSha256: this.computeSnapshotHash(rec),
        };
        this.repo.save(stamped);
      }
    }
  }

  /**
   * Excludes volatile pointer fields (snapshotSha256, updatedAt, isLatestVersion) so an
   * approved record's cryptographic hash stays permanently stable even after newer drafts exist.
   */
  public computeSnapshotHash(rec: OpsMasterRecord): string {
    const {
      snapshotSha256: _hash,
      updatedAt: _updated,
      isLatestVersion: _latest,
      ...stable
    } = rec;
    return canonicalSha256(stable);
  }

  public getMeta() {
    return {
      banner: OPS_SYNTHETIC_BANNER,
      schemaVersion: OPS_MASTER_SCHEMA_VERSION,
      dataOrigin: 'SYNTHETIC' as const,
      isOfficialCgkData: false as const,
      domains: OPS_MASTER_DOMAINS,
      excludedAepDomains: OPS_EXCLUDED_AEP_DOMAINS,
      transitions: OPS_MASTER_STATUS_TRANSITIONS,
      passivePorts: OPS_PASSIVE_INTEGRATION_PORTS,
    };
  }

  private assertValidDomain(domain: string): asserts domain is OpsMasterDomain {
    if (OPS_EXCLUDED_AEP_DOMAINS.includes(domain)) {
      throw new AppError(
        400,
        'DUPLICATE_AEP_DOMAIN_FORBIDDEN',
        `Domain '${domain}' sudah dikelola oleh CR-AEP-001 dan dilarang diduplikasi di CR-OPS-001.`
      );
    }
    if (!OPS_MASTER_DOMAINS.includes(domain as OpsMasterDomain)) {
      throw new AppError(400, 'INVALID_OPS_DOMAIN', `Domain operasional '${domain}' tidak dikenal.`);
    }
  }

  private assertSyntheticOnly(payload: { dataOrigin?: unknown; isOfficialCgkData?: unknown }): void {
    if (payload.dataOrigin !== undefined && payload.dataOrigin !== 'SYNTHETIC') {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'CR-OPS-001 Increment 01 hanya mengizinkan data sintetis (dataOrigin harus SYNTHETIC).'
      );
    }
    if (payload.isOfficialCgkData === true) {
      throw new AppError(
        403,
        'OFFICIAL_DATA_BLOCKED_IN_SYNTHETIC_MODE',
        'Data resmi CGK belum diotorisasi pada mode lokal sintetis.'
      );
    }
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: OpsMasterCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasOpsMasterCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_master_data',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.master.access_denied', requiredCapability: capability },
      });
      throw new AppError(
        403,
        'OPS_PERMISSION_DENIED',
        `Anda tidak memiliki kewenangan (${capability}) untuk tindakan master data operasional ini.`
      );
    }
  }

  private assertDomainManageRole(
    actor: AuthenticatedPrincipal,
    domain: OpsMasterDomain,
    correlationId: string,
    resourceId: string
  ): void {
    if (!isRoleAllowedForOpsDomainManage(actor.role, domain)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_master_data',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.master.domain_denied', domain },
      });
      throw new AppError(
        403,
        'OPS_DOMAIN_ROLE_DENIED',
        `Peran '${actor.role}' tidak berwenang mengelola domain '${domain}'.`
      );
    }
  }

  private assertAirportScope(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    correlationId: string,
    resourceId: string
  ): void {
    if (!actor.airportScope.includes(airportCode)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || 'CGK',
        action: 'auth.access_denied',
        resourceType: 'ops_master_data',
        resourceId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.master.scope_denied', targetAirportCode: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: master data berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private canViewRecord(actor: AuthenticatedPrincipal, rec: OpsMasterRecord): boolean {
    if (!actor.airportScope.includes(rec.airportCode)) return false;
    if (
      isRestrictedOpsConfidentiality(rec.confidentialityLevel) &&
      !hasOpsMasterCapability(actor, 'ops.master.restricted_read')
    ) {
      return false;
    }
    return true;
  }

  private getOrThrowVisible(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord {
    const rec = this.repo.findById(recordId);
    if (!rec) {
      throw new AppError(404, 'OPS_MASTER_NOT_FOUND', 'Master data operasional tidak ditemukan.');
    }
    this.assertAirportScope(actor, rec.airportCode, correlationId, recordId);
    if (
      isRestrictedOpsConfidentiality(rec.confidentialityLevel) &&
      !hasOpsMasterCapability(actor, 'ops.master.restricted_read')
    ) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: rec.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_master_data',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: {
          opsAction: 'ops.master.confidentiality_denied',
          confidentialityLevel: rec.confidentialityLevel,
        },
      });
      throw new AppError(
        403,
        'CONFIDENTIALITY_ACCESS_DENIED',
        'Akses ditolak: dokumen berklasifikasi terbatas memerlukan izin restricted_read.'
      );
    }
    return rec;
  }

  /**
   * Executes a repository write transactionally with mandatory audit trail recording.
   * If audit write throws, the repository is atomically restored to its prior snapshot.
   */
  private commitWithMandatoryAudit(
    mutate: () => void,
    auditInput: {
      actor: AuthenticatedPrincipal;
      airportCode: string;
      opsAction: string;
      resourceId: string;
      correlationId: string;
      beforeSnapshot?: Record<string, unknown> | null;
      afterSnapshot?: Record<string, unknown> | null;
      metadata?: Record<string, unknown>;
    }
  ): void {
    const rollbackSnap = this.repo.createSnapshot();
    try {
      mutate();
      this.audit.record({
        actorUid: auditInput.actor.uid,
        actorEmail: auditInput.actor.email,
        actorRole: auditInput.actor.role,
        airportCode: auditInput.airportCode,
        action: 'admin.action',
        resourceType: 'ops_master_data',
        resourceId: auditInput.resourceId,
        result: 'SUCCESS',
        correlationId: auditInput.correlationId,
        beforeSnapshot: auditInput.beforeSnapshot ?? null,
        afterSnapshot: auditInput.afterSnapshot ?? null,
        metadata: {
          opsAction: auditInput.opsAction,
          dataOrigin: 'SYNTHETIC',
          ...(auditInput.metadata ?? {}),
        },
        mandatory: true,
      });
    } catch (err) {
      this.repo.restoreSnapshot(rollbackSnap);
      throw err;
    }
  }

  public list(
    actor: AuthenticatedPrincipal,
    filters: OpsMasterListFilters,
    correlationId: string
  ): OpsMasterRecord[] {
    this.assertCapability(actor, 'ops.master.read', correlationId, 'list');
    const q = filters.search?.trim().toLowerCase() ?? '';
    return this.repo
      .findAll()
      .filter((rec) => (filters.includeHistorical ? true : rec.isLatestVersion))
      .filter((rec) => this.canViewRecord(actor, rec))
      .filter((rec) => (filters.domain ? rec.domain === filters.domain : true))
      .filter((rec) =>
        filters.approvalStatus ? rec.approvalStatus === filters.approvalStatus : true
      )
      .filter((rec) => {
        if (!q) return true;
        const text = `${rec.code} ${'name' in rec ? rec.name : rec.label} ${rec.sourceReferenceNote}`.toLowerCase();
        return text.includes(q);
      })
      .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : b.version - a.version));
  }

  public getById(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.read', correlationId, recordId);
    return this.getOrThrowVisible(actor, recordId, correlationId);
  }

  public getVersionHistory(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord[] {
    this.assertCapability(actor, 'ops.master.read', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);
    return this.repo
      .findVersionGroup(current.versionGroupId)
      .filter((rec) => this.canViewRecord(actor, rec));
  }

  public verifyIntegrity(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): {
    recordId: string;
    version: number;
    expectedSha256: string | null;
    computedSha256: string;
    intact: boolean;
    tamperDetected: boolean;
  } {
    this.assertCapability(actor, 'ops.master.read', correlationId, recordId);
    const rec = this.getOrThrowVisible(actor, recordId, correlationId);
    const computed = this.computeSnapshotHash(rec);
    const intact = Boolean(rec.snapshotSha256 && rec.snapshotSha256 === computed);
    return {
      recordId: rec.recordId,
      version: rec.version,
      expectedSha256: rec.snapshotSha256,
      computedSha256: computed,
      intact,
      tamperDetected: !intact,
    };
  }

  public create(
    actor: AuthenticatedPrincipal,
    domainRaw: string,
    rawBody: Record<string, unknown>,
    correlationId: string
  ): OpsMasterRecord {
    this.assertValidDomain(domainRaw);
    this.assertCapability(actor, 'ops.master.manage', correlationId, `create:${domainRaw}`);
    this.assertDomainManageRole(actor, domainRaw, correlationId, `create:${domainRaw}`);
    this.assertSyntheticOnly(rawBody);

    const parsed = createSchemaByDomain[domainRaw].parse(rawBody) as Record<string, unknown>;
    const airportCode = (parsed.airportCode as string | undefined) || actor.activeAirportCode || 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId, `create:${domainRaw}`);

    const code = String(parsed.code).toUpperCase();
    const existing = this.repo.findLatestByKey(airportCode, domainRaw, code);
    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_OPS_MASTER_CODE',
        `Kode '${code}' pada domain '${domainRaw}' di bandara '${airportCode}' sudah terdaftar.`
      );
    }

    const now = new Date().toISOString();
    const recordId = makeId('ops');
    const versionGroupId = makeId('grp');
    const { dataOrigin: _do, isOfficialCgkData: _off, airportCode: _ap, code: _c, ...rest } = parsed;

    const draftBase = {
      ...rest,
      recordId,
      versionGroupId,
      schemaVersion: OPS_MASTER_SCHEMA_VERSION,
      domain: domainRaw,
      code,
      airportCode,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      syntheticBanner: OPS_SYNTHETIC_BANNER,
      approvalStatus: 'draft',
      version: 1,
      previousVersionId: null,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    } as OpsMasterRecord;

    const stamped: OpsMasterRecord = {
      ...draftBase,
      snapshotSha256: this.computeSnapshotHash(draftBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(stamped),
      {
        actor,
        airportCode,
        opsAction: 'ops.master.create',
        resourceId: recordId,
        correlationId,
        afterSnapshot: stamped as unknown as Record<string, unknown>,
        metadata: { domain: domainRaw, code, version: 1 },
      }
    );

    return stamped;
  }

  public updateDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    rawPatch: Record<string, unknown>,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.manage', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);
    this.assertDomainManageRole(actor, current.domain, correlationId, recordId);
    this.assertSyntheticOnly(rawPatch);

    if (isImmutableOpsMasterStatus(current.approvalStatus)) {
      throw new AppError(
        409,
        'RECORD_IMMUTABLE',
        `Catatan berstatus '${current.approvalStatus}' bersifat immutable. Gunakan revise/rollback untuk membuat versi baru.`
      );
    }
    if (current.approvalStatus !== 'draft') {
      throw new AppError(
        409,
        'INVALID_LIFECYCLE_STATE',
        'Hanya catatan berstatus draf yang dapat disunting langsung.'
      );
    }

    const sanitizedPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawPatch)) {
      if (ENVELOPE_KEYS.has(k)) continue;
      sanitizedPatch[k] = v;
    }

    const mergedCandidate: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(current)) {
      if (!ENVELOPE_KEYS.has(k)) mergedCandidate[k] = v;
    }
    Object.assign(mergedCandidate, sanitizedPatch);

    const validated = createSchemaByDomain[current.domain].parse(mergedCandidate) as Record<
      string,
      unknown
    >;
    const newCode = String(validated.code).toUpperCase();
    if (newCode !== current.code) {
      const clash = this.repo.findLatestByKey(current.airportCode, current.domain, newCode);
      if (clash && clash.recordId !== current.recordId) {
        throw new AppError(
          409,
          'DUPLICATE_OPS_MASTER_CODE',
          `Kode '${newCode}' sudah digunakan di domain '${current.domain}'.`
        );
      }
    }

    const { dataOrigin: _do, isOfficialCgkData: _off, airportCode: _ap, code: _c, ...rest } = validated;
    const updatedBase = {
      ...current,
      ...rest,
      code: newCode,
      updatedAt: new Date().toISOString(),
    } as OpsMasterRecord;
    const updated: OpsMasterRecord = {
      ...updatedBase,
      snapshotSha256: this.computeSnapshotHash(updatedBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(updated),
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.update_draft',
        resourceId: recordId,
        correlationId,
        beforeSnapshot: current as unknown as Record<string, unknown>,
        afterSnapshot: updated as unknown as Record<string, unknown>,
        metadata: { domain: current.domain, code: newCode, version: current.version },
      }
    );

    return updated;
  }

  public submitForReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.submit', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);
    this.assertDomainManageRole(actor, current.domain, correlationId, recordId);

    if (!canTransitionOpsMasterStatus(current.approvalStatus, 'in_review')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → 'in_review' tidak diizinkan.`
      );
    }

    const now = new Date().toISOString();
    const nextBase: OpsMasterRecord = {
      ...current,
      approvalStatus: 'in_review',
      submittedByUid: actor.uid,
      submittedAt: now,
      updatedAt: now,
    };
    const next: OpsMasterRecord = {
      ...nextBase,
      snapshotSha256: this.computeSnapshotHash(nextBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(next),
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.submit',
        resourceId: recordId,
        correlationId,
        beforeSnapshot: { approvalStatus: current.approvalStatus },
        afterSnapshot: { approvalStatus: next.approvalStatus, submittedByUid: actor.uid },
      }
    );

    return next;
  }

  public decideReview(
    actor: AuthenticatedPrincipal,
    recordId: string,
    input: OpsMasterReviewInput,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.approve', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);

    if (!canTransitionOpsMasterStatus(current.approvalStatus, input.decision)) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Transisi '${current.approvalStatus}' → '${input.decision}' tidak diizinkan.`
      );
    }

    // Strict Maker-Checker Segregation of Duties (SoD)
    if (current.createdByUid === actor.uid || current.submittedByUid === actor.uid) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: current.airportCode,
        action: 'auth.access_denied',
        resourceType: 'ops_master_data',
        resourceId: recordId,
        result: 'DENIED',
        correlationId,
        metadata: { opsAction: 'ops.master.sod_violation', decision: input.decision },
      });
      throw new AppError(
        403,
        'SOD_VIOLATION',
        'Pelanggaran Segregation of Duties: pembuat atau pengaju dilarang menyetujui/menolak catatannya sendiri.'
      );
    }

    const now = new Date().toISOString();
    const nextBase: OpsMasterRecord = {
      ...current,
      approvalStatus: input.decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: now,
      reviewComment: input.comment.trim(),
      updatedAt: now,
    };
    const next: OpsMasterRecord = {
      ...nextBase,
      snapshotSha256: this.computeSnapshotHash(nextBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(next),
      {
        actor,
        airportCode: current.airportCode,
        opsAction: input.decision === 'approved' ? 'ops.master.approve' : 'ops.master.reject',
        resourceId: recordId,
        correlationId,
        beforeSnapshot: { approvalStatus: current.approvalStatus },
        afterSnapshot: {
          approvalStatus: next.approvalStatus,
          reviewedByUid: actor.uid,
          snapshotSha256: next.snapshotSha256,
        },
        metadata: { decision: input.decision, comment: input.comment.trim() },
      }
    );

    return next;
  }

  public reopenRejectedToDraft(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.manage', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);
    this.assertDomainManageRole(actor, current.domain, correlationId, recordId);

    if (current.approvalStatus !== 'rejected') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Hanya catatan berstatus ditolak yang dapat dibuka kembali ke draf.'
      );
    }

    const now = new Date().toISOString();
    const nextBase: OpsMasterRecord = {
      ...current,
      approvalStatus: 'draft',
      updatedAt: now,
    };
    const next: OpsMasterRecord = {
      ...nextBase,
      snapshotSha256: this.computeSnapshotHash(nextBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(next),
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.reopen',
        resourceId: recordId,
        correlationId,
        beforeSnapshot: { approvalStatus: 'rejected' },
        afterSnapshot: { approvalStatus: 'draft' },
      }
    );

    return next;
  }

  /**
   * Creates a new draft version (v+1) from an approved record without mutating the approved record's
   * content or SHA-256 snapshot hash.
   */
  public createRevision(
    actor: AuthenticatedPrincipal,
    recordId: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.revise', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);
    this.assertDomainManageRole(actor, current.domain, correlationId, recordId);

    if (current.approvalStatus !== 'approved') {
      throw new AppError(
        409,
        'REVISION_REQUIRES_APPROVED',
        'Revisi versi baru hanya dapat dibuat dari catatan berstatus Disetujui (immutable).'
      );
    }

    const group = this.repo.findVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('ops');

    const revisedBase: OpsMasterRecord = {
      ...current,
      recordId: newId,
      approvalStatus: 'draft',
      version: latest.version + 1,
      previousVersionId: current.recordId,
      restoredFromVersionId: null,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    };
    const revised: OpsMasterRecord = {
      ...revisedBase,
      snapshotSha256: this.computeSnapshotHash(revisedBase),
    };

    this.commitWithMandatoryAudit(
      () => {
        // Flip pointer ONLY; approved record's snapshotSha256 remains identical!
        if (latest.isLatestVersion) {
          this.repo.save({ ...latest, isLatestVersion: false });
        }
        this.repo.save(revised);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.revise',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { sourceRecordId: current.recordId, version: current.version },
        afterSnapshot: { recordId: newId, version: revised.version, approvalStatus: 'draft' },
      }
    );

    return revised;
  }

  /**
   * Non-destructive rollback: restores payload fields of a historical version inside the same
   * versionGroupId as a NEW draft version (v+1) requiring fresh maker-checker approval.
   */
  public rollbackToVersion(
    actor: AuthenticatedPrincipal,
    currentRecordId: string,
    targetVersionId: string,
    reason: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.rollback', correlationId, currentRecordId);
    const current = this.getOrThrowVisible(actor, currentRecordId, correlationId);
    const target = this.getOrThrowVisible(actor, targetVersionId, correlationId);

    if (current.versionGroupId !== target.versionGroupId) {
      throw new AppError(
        400,
        'ROLLBACK_GROUP_MISMATCH',
        'Rollback hanya diizinkan ke versi di dalam grup riwayat catatan yang sama.'
      );
    }
    if (current.recordId === target.recordId) {
      throw new AppError(400, 'ROLLBACK_SAME_VERSION', 'Tidak dapat rollback ke versi yang sama.');
    }

    const group = this.repo.findVersionGroup(current.versionGroupId);
    const latest = group[group.length - 1] ?? current;
    const now = new Date().toISOString();
    const newId = makeId('ops');

    const payloadFromTarget: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(target)) {
      if (!ENVELOPE_KEYS.has(k)) {
        payloadFromTarget[k] = v;
      }
    }

    const restoredBase = {
      ...current,
      ...payloadFromTarget,
      recordId: newId,
      code: current.code,
      approvalStatus: 'draft',
      version: latest.version + 1,
      previousVersionId: latest.recordId,
      restoredFromVersionId: target.recordId,
      isLatestVersion: true,
      snapshotSha256: null,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      submittedByUid: null,
      submittedAt: null,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: `Rollback dari v${target.version}: ${reason.trim()}`,
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: now,
      updatedAt: now,
    } as OpsMasterRecord;
    const restored: OpsMasterRecord = {
      ...restoredBase,
      snapshotSha256: this.computeSnapshotHash(restoredBase),
    };

    this.commitWithMandatoryAudit(
      () => {
        if (latest.isLatestVersion) {
          this.repo.save({ ...latest, isLatestVersion: false });
        }
        this.repo.save(restored);
      },
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.rollback',
        resourceId: newId,
        correlationId,
        beforeSnapshot: { latestVersionId: latest.recordId, latestVersion: latest.version },
        afterSnapshot: {
          recordId: newId,
          version: restored.version,
          restoredFromVersionId: target.recordId,
        },
        metadata: { reason: reason.trim() },
      }
    );

    return restored;
  }

  public archive(
    actor: AuthenticatedPrincipal,
    recordId: string,
    reason: string,
    correlationId: string
  ): OpsMasterRecord {
    this.assertCapability(actor, 'ops.master.archive', correlationId, recordId);
    const current = this.getOrThrowVisible(actor, recordId, correlationId);

    if (!canTransitionOpsMasterStatus(current.approvalStatus, 'archived')) {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Catatan berstatus '${current.approvalStatus}' tidak dapat diarsipkan.`
      );
    }

    const now = new Date().toISOString();
    const archivedBase: OpsMasterRecord = {
      ...current,
      approvalStatus: 'archived',
      archivedByUid: actor.uid,
      archivedAt: now,
      archiveReason: reason.trim(),
      updatedAt: now,
    };
    const archived: OpsMasterRecord = {
      ...archivedBase,
      snapshotSha256: this.computeSnapshotHash(archivedBase),
    };

    this.commitWithMandatoryAudit(
      () => this.repo.save(archived),
      {
        actor,
        airportCode: current.airportCode,
        opsAction: 'ops.master.archive',
        resourceId: recordId,
        correlationId,
        beforeSnapshot: { approvalStatus: current.approvalStatus },
        afterSnapshot: { approvalStatus: 'archived', archiveReason: reason.trim() },
      }
    );

    return archived;
  }

  public exportCsv(
    actor: AuthenticatedPrincipal,
    filters: OpsMasterListFilters,
    correlationId: string
  ): string {
    this.assertCapability(actor, 'ops.master.export', correlationId, 'export_csv');
    const items = this.list(actor, filters, correlationId);
    const headers = [
      'recordId',
      'domain',
      'code',
      'titleOrLabel',
      'airportCode',
      'confidentialityLevel',
      'approvalStatus',
      'version',
      'dataOrigin',
      'isOfficialCgkData',
      'sourceVerificationStatus',
      'snapshotSha256',
    ];
    const lines = [headers.join(',')];
    for (const r of items) {
      const titleOrLabel = 'name' in r ? r.name : r.label;
      lines.push(
        [
          escapeCsvCell(r.recordId),
          escapeCsvCell(r.domain),
          escapeCsvCell(r.code),
          escapeCsvCell(titleOrLabel),
          escapeCsvCell(r.airportCode),
          escapeCsvCell(r.confidentialityLevel),
          escapeCsvCell(r.approvalStatus),
          escapeCsvCell(String(r.version)),
          escapeCsvCell(r.dataOrigin),
          escapeCsvCell(String(r.isOfficialCgkData)),
          escapeCsvCell(r.sourceVerificationStatus),
          escapeCsvCell(r.snapshotSha256 ?? ''),
        ].join(',')
      );
    }
    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: actor.activeAirportCode || 'CGK',
      action: 'admin.action',
      resourceType: 'ops_master_data',
      resourceId: 'export_csv',
      result: 'SUCCESS',
      correlationId,
      metadata: { opsAction: 'ops.master.export_csv', rowCount: items.length },
    });
    return lines.join('\n');
  }
}
