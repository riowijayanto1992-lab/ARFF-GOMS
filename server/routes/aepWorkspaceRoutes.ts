/**
 * ARFF CORE — CR-AEP-001 Increment 12
 * Unified Isolated Emergency Exercise Management Workspace Router (Inc. 01–11).
 *
 * SAFETY & PRODUCTION ISOLATION:
 * - Intentionally NOT mounted on frozen server/app.ts.
 * - Hard-blocks activation when runtime mode is production (fail-closed 403).
 * - Preserves existing Stage 1/2 Jadwal Latihan PKP-PK, Skenario AEP, and
 *   Kehadiran Personel (src/pages/ExerciseManagementPage.tsx untouched).
 * - Zero Active AI API · Zero New Dependencies · Zero Active DB Mutation · USD 0.
 */
import { Router, type RequestHandler } from 'express';
import { AEP_SYNTHETIC_BANNER } from '../../shared/aepMasterData.ts';
import type { AuditService } from '../services/auditService.ts';
import { AepMasterDataService } from '../services/aep/aepMasterDataService.ts';
import { AepScenarioBuilderService } from '../services/aep/aepScenarioBuilderService.ts';
import { AepScenarioGeneratorService } from '../services/aep/aepScenarioGeneratorService.ts';
import { AepMselService } from '../services/aep/aepMselService.ts';
import { AepTabletopSimService } from '../services/aep/aepTabletopSimService.ts';
import { AepCoordinationService } from '../services/aep/aepCoordinationService.ts';
import { AepEvaluationService } from '../services/aep/aepEvaluationService.ts';
import { AepAarService } from '../services/aep/aepAarService.ts';
import { AepCapaService } from '../services/aep/aepCapaService.ts';
import { AepComplianceService } from '../services/aep/aepComplianceService.ts';
import { AepIntelligenceService } from '../services/aep/aepIntelligenceService.ts';
import { createAepMasterDataRoutes } from './aepMasterDataRoutes.ts';
import { createAepScenarioBuilderRoutes } from './aepScenarioBuilderRoutes.ts';
import { createAepScenarioGeneratorRoutes } from './aepScenarioGeneratorRoutes.ts';
import { createAepMselRoutes } from './aepMselRoutes.ts';
import { createAepTabletopSimRoutes } from './aepTabletopSimRoutes.ts';
import { createAepCoordinationRoutes } from './aepCoordinationRoutes.ts';
import { createAepEvaluationRoutes } from './aepEvaluationRoutes.ts';
import { createAepAarRoutes } from './aepAarRoutes.ts';
import { createAepCapaRoutes } from './aepCapaRoutes.ts';
import { createAepComplianceRoutes } from './aepComplianceRoutes.ts';
import { createAepIntelligenceRoutes } from './aepIntelligenceRoutes.ts';

export interface AepWorkspaceModuleDescriptor {
  readonly id: string;
  readonly increment: string;
  readonly label: string;
  readonly routePrefix: string;
  readonly previewPath: string | null;
  readonly mode: 'SYNTHETIC_ONLY' | 'EXISTING_PRESERVED';
}

export const AEP_WORKSPACE_MODULES: readonly AepWorkspaceModuleDescriptor[] = [
  { id: 'legacy_schedules', increment: 'Existing', label: 'Jadwal Latihan PKP-PK', routePrefix: '/exercises', previewPath: null, mode: 'EXISTING_PRESERVED' },
  { id: 'legacy_scenarios', increment: 'Existing', label: 'Skenario AEP', routePrefix: '/exercises', previewPath: null, mode: 'EXISTING_PRESERVED' },
  { id: 'legacy_attendance', increment: 'Existing', label: 'Kehadiran Personel', routePrefix: '/exercises', previewPath: null, mode: 'EXISTING_PRESERVED' },
  { id: 'inc01_master_data', increment: 'Inc. 01', label: 'Master Data', routePrefix: '/master-data', previewPath: null, mode: 'SYNTHETIC_ONLY' },
  { id: 'inc02_scenario_builder', increment: 'Inc. 02', label: 'Scenario Builder', routePrefix: '/scenarios', previewPath: '/aep-scenario-builder-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc03_scenario_generator', increment: 'Inc. 03', label: 'Scenario Generator', routePrefix: '/scenario-generator', previewPath: '/aep-scenario-generator-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc04_msel', increment: 'Inc. 04', label: 'MSEL Builder', routePrefix: '/msel', previewPath: '/aep-msel-builder-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc05_tabletop_sim', increment: 'Inc. 05', label: 'Tabletop Simulation', routePrefix: '/tabletop', previewPath: '/aep-tabletop-sim-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc06_coordination', increment: 'Inc. 06', label: 'Resource & Agency Coordination', routePrefix: '/coordination', previewPath: '/aep-coordination-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc07_evaluation', increment: 'Inc. 07', label: 'Exercise Evaluation', routePrefix: '/evaluations', previewPath: '/aep-evaluation-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc08_aar', increment: 'Inc. 08', label: 'After Action Report (AAR)', routePrefix: '/aar', previewPath: '/aep-aar-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc09_capa', increment: 'Inc. 09', label: 'CAPA Monitoring', routePrefix: '/capa', previewPath: '/aep-capa-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc10_compliance', increment: 'Inc. 10', label: 'Regulatory Compliance Mapping', routePrefix: '/compliance', previewPath: '/aep-compliance-preview.html', mode: 'SYNTHETIC_ONLY' },
  { id: 'inc11_intelligence', increment: 'Inc. 11', label: 'Exercise Intelligence Dashboard', routePrefix: '/intelligence', previewPath: '/aep-intelligence-preview.html', mode: 'SYNTHETIC_ONLY' },
];

export interface AepSyntheticWorkspaceServices {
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
  readonly intelligenceService: AepIntelligenceService;
}

export function createAepSyntheticWorkspace(
  audit: AuditService,
  opts: { nowProvider?: () => number; seedSynthetic?: boolean } = {}
): AepSyntheticWorkspaceServices {
  const seedSynthetic = opts.seedSynthetic ?? true;
  const masterData = new AepMasterDataService(audit, { seedSynthetic });
  const scenarioBuilder = new AepScenarioBuilderService(audit, masterData, { seedSynthetic });
  const scenarioGenerator = new AepScenarioGeneratorService(audit, masterData, scenarioBuilder);
  const mselService = new AepMselService(audit, masterData, scenarioBuilder, scenarioGenerator);
  const ttxService = new AepTabletopSimService(audit, mselService, scenarioBuilder, {
    nowProvider: opts.nowProvider,
  });
  const coordService = new AepCoordinationService(
    audit,
    masterData,
    scenarioBuilder,
    mselService,
    ttxService
  );
  const evalService = new AepEvaluationService(
    audit,
    masterData,
    scenarioBuilder,
    mselService,
    ttxService,
    coordService
  );
  const aarService = new AepAarService(audit, {
    masterData,
    scenarioBuilder,
    scenarioGenerator,
    mselService,
    ttxService,
    coordService,
    evalService,
  });
  const capaService = new AepCapaService(audit, {
    masterData,
    evalService,
    aarService,
    nowProvider: opts.nowProvider,
  });
  const complianceService = new AepComplianceService(audit, {
    masterData,
    scenarioBuilder,
    scenarioGenerator,
    mselService,
    ttxService,
    coordService,
    evalService,
    aarService,
    capaService,
    nowProvider: opts.nowProvider,
  });
  const intelligenceService = new AepIntelligenceService(audit, {
    masterData,
    scenarioBuilder,
    scenarioGenerator,
    mselService,
    ttxService,
    coordService,
    evalService,
    aarService,
    capaService,
    complianceService,
    nowProvider: opts.nowProvider,
  });

  return {
    masterData,
    scenarioBuilder,
    scenarioGenerator,
    mselService,
    ttxService,
    coordService,
    evalService,
    aarService,
    capaService,
    complianceService,
    intelligenceService,
  };
}

export function createAepWorkspaceRoutes(
  services: AepSyntheticWorkspaceServices,
  authenticate: RequestHandler,
  opts: { isProduction?: () => boolean } = {}
): Router {
  const router = Router();
  const checkProd = opts.isProduction ?? (() => process.env.NODE_ENV === 'production');

  // FAIL-CLOSED production guard: synthetic CR-AEP-001 workspace MUST NOT run in production!
  router.use((_req, res, next) => {
    if (checkProd()) {
      res.status(403).json({
        code: 'SYNTHETIC_MODULE_BLOCKED_IN_PRODUCTION',
        message: 'Modul CR-AEP-001 bersifat NON-PRODUCTION SYNTHETIC ONLY dan diblokir di lingkungan production.',
      });
      return;
    }
    next();
  });

  router.use(authenticate);

  router.get('/workspace/manifest', (_req, res) => {
    res.json({
      banner: AEP_SYNTHETIC_BANNER,
      mode: 'NON-PRODUCTION SYNTHETIC ONLY',
      productionReadiness: 'BLOCKED',
      mountedOnFrozenServerApp: false,
      activeAiApi: false,
      activeDatabaseMutation: false,
      modules: AEP_WORKSPACE_MODULES,
      totalModules: AEP_WORKSPACE_MODULES.length,
    });
  });

  router.use('/master-data', createAepMasterDataRoutes(services.masterData, authenticate));
  router.use('/scenarios', createAepScenarioBuilderRoutes(services.scenarioBuilder, authenticate));
  router.use('/scenario-generator', createAepScenarioGeneratorRoutes(services.scenarioGenerator, authenticate));
  router.use('/msel', createAepMselRoutes(services.mselService, authenticate));
  router.use('/tabletop', createAepTabletopSimRoutes(services.ttxService, authenticate));
  router.use('/coordination', createAepCoordinationRoutes(services.coordService, authenticate));
  router.use('/evaluations', createAepEvaluationRoutes(services.evalService, authenticate));
  router.use('/aar', createAepAarRoutes(services.aarService, authenticate));
  router.use('/capa', createAepCapaRoutes(services.capaService, authenticate));
  router.use('/compliance', createAepComplianceRoutes(services.complianceService, authenticate));
  router.use('/intelligence', createAepIntelligenceRoutes(services.intelligenceService, authenticate));

  return router;
}
