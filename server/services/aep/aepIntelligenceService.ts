/**
 * ARFF CORE — CR-AEP-001 Increment 11
 * Isolated Read-Only Exercise Intelligence Dashboard Aggregation Service.
 *
 * Integrates READ-ONLY with all prior increments (Inc. 01–10):
 * - Inc. 01 AepMasterDataService
 * - Inc. 02 AepScenarioBuilderService
 * - Inc. 03 AepScenarioGeneratorService
 * - Inc. 04 AepMselService
 * - Inc. 05 AepTabletopSimService
 * - Inc. 06 AepCoordinationService
 * - Inc. 07 AepEvaluationService
 * - Inc. 08 AepAarService
 * - Inc. 09 AepCapaService
 * - Inc. 10 AepComplianceService
 *
 * Enforces:
 * - Zero writes / mutations to any upstream module or active database
 * - Strict RBAC, airportScope isolation, and L3/L4 confidentiality filtering
 * - Strict NO DATA semantics (never 0% or 100% on empty datasets/denominators)
 * - Zero fabricated targets, readiness scores, or actual compliance percentages
 * - Audit trail for reads, exports, and denied access attempts
 * - Formula-injection neutralized CSV export
 *
 * Zero New Dependencies · Zero Active AI API · Zero Active DB Mutation · USD 0.
 */
import { z } from 'zod';
import {
  computeIntelligenceSnapshot,
  hasAepIntelCapability,
  isRestrictedIntelConfidentiality,
  type AepIntelCapability,
  type AepIntelPeriodFilter,
  type AepIntelSnapshot,
  type AepIntelSourceBundle,
} from '../../../shared/aepIntelligence.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { AepMasterDataService } from './aepMasterDataService.ts';
import type { AepScenarioBuilderService } from './aepScenarioBuilderService.ts';
import type { AepScenarioGeneratorService } from './aepScenarioGeneratorService.ts';
import type { AepMselService } from './aepMselService.ts';
import type { AepTabletopSimService } from './aepTabletopSimService.ts';
import type { AepCoordinationService } from './aepCoordinationService.ts';
import type { AepEvaluationService } from './aepEvaluationService.ts';
import type { AepAarService } from './aepAarService.ts';
import type { AepCapaService } from './aepCapaService.ts';
import type { AepComplianceService } from './aepComplianceService.ts';

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal filter harus berformat YYYY-MM-DD');

const periodQuerySchema = z.object({
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional(),
  airportCode: z
    .string()
    .trim()
    .min(3)
    .max(8)
    .regex(/^[A-Z0-9]+$/)
    .optional(),
});

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export interface AepIntelligenceServiceDependencies {
  readonly masterData: AepMasterDataService;
  readonly scenarioBuilder: AepScenarioBuilderService;
  readonly scenarioGenerator: AepScenarioGeneratorService;
  readonly mselService: AepMselService;
  readonly ttxService: AepTabletopSimService;
  readonly coordService: AepCoordinationService;
  readonly evalService: AepEvaluationService;
  readonly aarService: AepAarService;
  readonly capaService: AepCapaService;
  readonly complianceService: AepComplianceService;
  readonly nowProvider?: () => number;
}

export class AepIntelligenceService {
  private readonly audit: AuditService;
  private readonly deps: AepIntelligenceServiceDependencies;
  private readonly nowProvider: () => number;

  constructor(audit: AuditService, deps: AepIntelligenceServiceDependencies) {
    this.audit = audit;
    this.deps = deps;
    this.nowProvider = deps.nowProvider ?? (() => Date.now());
  }

  private nowIso(): string {
    return new Date(this.nowProvider()).toISOString();
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: AepIntelCapability,
    correlationId: string
  ): void {
    if (!hasAepIntelCapability(actor, capability)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode ?? 'CGK',
        action: 'auth.access_denied',
        resourceType: 'aep_intelligence',
        resourceId: 'aep-intelligence',
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: capability },
      });
      throw new AppError(
        403,
        'FORBIDDEN',
        `Peran Anda (${actor.role}) tidak memiliki izin ${capability}.`
      );
    }
  }

  private assertAirportScope(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    correlationId: string
  ): void {
    if (!actor.airportScope.includes(airportCode)) {
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'auth.access_denied',
        resourceType: 'aep_intelligence',
        resourceId: airportCode,
        result: 'DENIED',
        correlationId,
        metadata: { aepAction: 'aep.intelligence.airport_scope_denied', targetAirport: airportCode },
      });
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        `Akses ke intelijen latihan bandara ${airportCode} ditolak.`
      );
    }
  }

  private parseFilter(raw: { fromDate?: string; toDate?: string; airportCode?: string }): {
    airportCode?: string;
    periodFilter: AepIntelPeriodFilter;
  } {
    const parsed = periodQuerySchema.parse(raw ?? {});
    if (parsed.fromDate && parsed.toDate && parsed.fromDate > parsed.toDate) {
      throw new AppError(
        400,
        'INVALID_PERIOD_FILTER',
        'Tanggal mulai (fromDate) tidak boleh melebihi tanggal akhir (toDate).'
      );
    }
    const label =
      parsed.fromDate && parsed.toDate
        ? `${parsed.fromDate} s/d ${parsed.toDate}`
        : parsed.fromDate
        ? `Sejak ${parsed.fromDate}`
        : parsed.toDate
        ? `Hingga ${parsed.toDate}`
        : 'Seluruh Periode';
    return {
      airportCode: parsed.airportCode,
      periodFilter: {
        fromDate: parsed.fromDate ?? null,
        toDate: parsed.toDate ?? null,
        label,
      },
    };
  }

  private collectReadOnlyBundle(
    actor: AuthenticatedPrincipal,
    airportCode: string,
    canRestricted: boolean,
    correlationId: string
  ): { bundle: AepIntelSourceBundle; hiddenCounts: Record<string, number> } {
    const hiddenCounts: Record<string, number> = {};

    const filterVisible = <T extends { airportCode: string; confidentialityLevel: Parameters<typeof isRestrictedIntelConfidentiality>[0] }>(
      key: string,
      items: readonly T[]
    ): T[] => {
      const out: T[] = [];
      let hidden = 0;
      for (const item of items) {
        if (item.airportCode !== airportCode) continue;
        if (!canRestricted && isRestrictedIntelConfidentiality(item.confidentialityLevel)) {
          hidden++;
          continue;
        }
        out.push(item);
      }
      hiddenCounts[key] = hidden;
      return out;
    };

    const masterAll = this.deps.masterData.list(actor, {}, correlationId);
    const masterVisible = filterVisible('inc01_master_data', masterAll);

    const scenarios = filterVisible('inc02_scenario_builder', this.deps.scenarioBuilder.list(actor, {}, correlationId));
    const generatorDrafts = filterVisible('inc03_scenario_generator', this.deps.scenarioGenerator.list(actor, {}, correlationId));
    const msels = filterVisible('inc04_msel', this.deps.mselService.list(actor, {}, correlationId));
    const ttxSessions = filterVisible('inc05_tabletop_sim', this.deps.ttxService.list(actor, {}, correlationId));
    const coordPlans = filterVisible('inc06_coordination', this.deps.coordService.list(actor, {}, correlationId));
    const evaluations = filterVisible('inc07_evaluation', this.deps.evalService.list(actor, {}, correlationId));
    const aars = filterVisible('inc08_aar', this.deps.aarService.list(actor, {}, correlationId));
    const capas = filterVisible('inc09_capa', this.deps.capaService.list(actor, {}, correlationId));
    const complianceMappings = filterVisible('inc10_compliance', this.deps.complianceService.list(actor, {}, correlationId));

    return {
      bundle: {
        masterRecords: masterVisible,
        scenarios,
        generatorDrafts,
        msels,
        ttxSessions,
        coordPlans,
        evaluations,
        aars,
        capas,
        complianceMappings,
      },
      hiddenCounts,
    };
  }

  public getSnapshot(
    actor: AuthenticatedPrincipal,
    rawFilter: { fromDate?: string; toDate?: string; airportCode?: string } = {},
    correlationId = 'aep-intel-snapshot'
  ): AepIntelSnapshot {
    this.assertCapability(actor, 'aep.intelligence.read', correlationId);
    const { airportCode: reqAirport, periodFilter } = this.parseFilter(rawFilter);
    const airportCode = reqAirport ?? actor.activeAirportCode ?? 'CGK';
    this.assertAirportScope(actor, airportCode, correlationId);

    const canRestricted = hasAepIntelCapability(actor, 'aep.intelligence.restricted_read');
    const { bundle, hiddenCounts } = this.collectReadOnlyBundle(actor, airportCode, canRestricted, correlationId);

    const snapshot = computeIntelligenceSnapshot(bundle, {
      airportCode,
      periodFilter,
      nowIso: this.nowIso(),
      restrictedRecordsFiltered: !canRestricted,
      hiddenCounts,
    });

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode,
      action: 'exercise.scenario_status',
      resourceType: 'aep_intelligence',
      resourceId: `${airportCode}-snapshot`,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        aepAction: 'aep.intelligence.snapshot_read',
        periodLabel: periodFilter.label,
        totalSourceRecords: snapshot.totalSourceRecords,
        restrictedFiltered: snapshot.restrictedRecordsFiltered,
      },
    });

    return snapshot;
  }

  public exportCsv(
    actor: AuthenticatedPrincipal,
    rawFilter: { fromDate?: string; toDate?: string; airportCode?: string } = {},
    correlationId = 'aep-intel-export'
  ): string {
    this.assertCapability(actor, 'aep.intelligence.export', correlationId);
    const snap = this.getSnapshot(actor, rawFilter, correlationId);

    const lines = [
      ['trace_id', 'module', 'code', 'title', 'status', 'confidentiality', 'recorded_date', 'data_origin'].join(','),
      ...snap.drilldown.map((d) =>
        [
          csvSafeCell(d.traceId),
          csvSafeCell(d.module),
          csvSafeCell(d.code),
          csvSafeCell(d.title),
          csvSafeCell(d.status),
          csvSafeCell(d.confidentialityLevel),
          csvSafeCell(d.recordedDate),
          csvSafeCell(d.dataOrigin),
        ].join(',')
      ),
    ];

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: snap.airportCode,
      action: 'exercise.scenario_status',
      resourceType: 'aep_intelligence',
      resourceId: `${snap.airportCode}-export`,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        aepAction: 'aep.intelligence.export_csv',
        rowsExported: snap.drilldown.length,
        periodLabel: snap.periodFilter.label,
      },
    });

    return lines.join('\n');
  }
}
