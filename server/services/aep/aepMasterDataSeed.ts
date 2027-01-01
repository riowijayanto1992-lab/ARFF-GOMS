/**
 * ARFF CORE — CR-AEP-001 Increment 01
 * Deterministic SYNTHETIC Seed Dataset for Emergency Exercise Master Data.
 *
 * STRICT DATA HONESTY RULE:
 * - Every record is explicitly marked dataOrigin: 'SYNTHETIC', isOfficialCgkData: false.
 * - Zero fabricated official CGK fleet counts, fire categories, contact numbers,
 *   real personnel names, or unpublished internal SOP numbers.
 * - Public standards cited ONLY where verified in CR_AEP_001_INC00_REGULATORY_AND_ROADMAP.md:
 *   ICAO Annex 14 Vol I (9.1.13, 9.2.27–9.2.28), ICAO Doc 9137 Part 7, PM 95 Tahun 2021.
 */
import type {
  AepMasterRecord,
  AepSourceVerificationStatus,
  AircraftReferenceMaster,
  AgencyMaster,
  EmergencyCategoryMaster,
  EvaluationCriteriaMaster,
  ExerciseLocationMaster,
  ExerciseResourceMaster,
  ExerciseRoleMaster,
  ExerciseTypeMaster,
  ScenarioClassificationMaster,
  TrainingObjectiveMaster,
} from '../../../shared/aepMasterData.ts';
import { AEP_SYNTHETIC_BANNER } from '../../../shared/aepMasterData.ts';

const SEED_TIME = '2026-12-27T00:00:00.000Z';
const SEED_MAKER = 'system_seed_synthetic';
const SEED_REVIEWER = 'system_seed_reviewer';

function baseMeta(params: {
  recordId: string;
  domain: AepMasterRecord['domain'];
  code: string;
  confidentialityLevel?: AepMasterRecord['confidentialityLevel'];
  sourceVerificationStatus: AepSourceVerificationStatus;
  sourceReferenceNote: string;
}) {
  return {
    recordId: params.recordId,
    domain: params.domain,
    code: params.code,
    airportCode: 'CGK',
    confidentialityLevel: params.confidentialityLevel ?? ('L2_INTERNAL' as const),
    dataOrigin: 'SYNTHETIC' as const,
    isOfficialCgkData: false as const,
    sourceVerificationStatus: params.sourceVerificationStatus,
    sourceReferenceNote: params.sourceReferenceNote,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    approvalStatus: 'approved' as const,
    version: 1,
    snapshotSha256: null as string | null,
    createdByUid: SEED_MAKER,
    createdByName: 'Synthetic Baseline Seeder',
    submittedByUid: SEED_MAKER,
    submittedAt: SEED_TIME,
    reviewedByUid: SEED_REVIEWER,
    reviewedAt: SEED_TIME,
    reviewComment: 'Seed sintetis awal CR-AEP-001 Increment 01 (bukan data operasional resmi CGK).',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  };
}

export function buildSyntheticAepMasterSeed(): AepMasterRecord[] {
  const exerciseTypes: ExerciseTypeMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_extype_full_scale',
        domain: 'exercise_type',
        code: 'EXTYPE-FULL-SCALE',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'ICAO Annex 14 Vol I Standard 9.1.13 & ICAO Doc 9137 Part 7',
      }),
      domain: 'exercise_type',
      name: 'Skala Penuh (Full-Scale Exercise) [SYNTHETIC]',
      description: 'Pengujian terpadu seluruh elemen rencana darurat dengan mobilisasi simulasi lintas instansi.',
      mapsToScenarioLevel: 'full_scale',
      recommendedMaxIntervalMonths: 24,
      intervalReferenceBasis: 'ICAO Annex 14 Vol I 9.1.13: maks. 2 tahun (atau modular maks. 3 tahun) + partial pada tahun sela.',
      requiresPhysicalMobilization: true,
    },
    {
      ...baseMeta({
        recordId: 'aep_extype_partial',
        domain: 'exercise_type',
        code: 'EXTYPE-PARTIAL',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'ICAO Annex 14 Vol I Standard 9.1.13 & ICAO Doc 9137 Part 7',
      }),
      domain: 'exercise_type',
      name: 'Skala Sebagian (Partial Exercise) [SYNTHETIC]',
      description: 'Pengujian satu atau beberapa unit/fungsi tertentu (mis. RFF, EOC, atau triase medis) untuk koreksi temuan.',
      mapsToScenarioLevel: 'partial',
      recommendedMaxIntervalMonths: 12,
      intervalReferenceBasis: 'ICAO Annex 14 Vol I 9.1.13: partial exercise pada tahun sela di antara full-scale.',
      requiresPhysicalMobilization: true,
    },
    {
      ...baseMeta({
        recordId: 'aep_extype_tabletop',
        domain: 'exercise_type',
        code: 'EXTYPE-TABLETOP',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'ICAO Doc 9137 Part 7 (Tabletop Exercise)',
      }),
      domain: 'exercise_type',
      name: 'Tabletop Exercise (TTX) [SYNTHETIC]',
      description: 'Simulasi berbasis diskusi koordinasi, struktur komando, dan alur komunikasi tanpa mobilisasi fisik penuh.',
      mapsToScenarioLevel: 'tabletop',
      recommendedMaxIntervalMonths: null,
      intervalReferenceBasis: 'PENDING_INTERNAL_CGK_SOURCE — frekuensi internal TTX menunggu AEP CGK resmi.',
      requiresPhysicalMobilization: false,
    },
    {
      ...baseMeta({
        recordId: 'aep_extype_drill',
        domain: 'exercise_type',
        code: 'EXTYPE-DRILL-RUTIN',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'PENDING_INTERNAL_CGK_SOURCE — jadwal drill rutin menunggu SOP PKP-PK CGK resmi.',
      }),
      domain: 'exercise_type',
      name: 'Drill Rutin PKP-PK [SYNTHETIC]',
      description: 'Latihan keterampilan taktis rutin unit ARFF/PKP-PK (placeholder sintetis).',
      mapsToScenarioLevel: 'drill_rutin',
      recommendedMaxIntervalMonths: null,
      intervalReferenceBasis: 'PENDING_INTERNAL_CGK_SOURCE — interval menunggu SOP internal CGK.',
      requiresPhysicalMobilization: true,
    },
  ];

  const emergencyCategories: EmergencyCategoryMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_cat_aircraft',
        domain: 'emergency_category',
        code: 'CAT-AIRCRAFT',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'Selaras PM 95 Tahun 2021 (CASR Part 139) & ICAO Doc 9137 Part 7',
      }),
      domain: 'emergency_category',
      name: 'Kecelakaan Pesawat Udara [SYNTHETIC]',
      description: 'Kategori latihan kecelakaan/insiden pesawat udara di dalam atau sekitar area bandar udara.',
      mapsToScenarioCategory: 'kecelakaan_pesawat',
      defaultAlertPhase: 'aircraft_accident',
      defaultConfidentiality: 'L2_INTERNAL',
    },
    {
      ...baseMeta({
        recordId: 'aep_cat_facility',
        domain: 'emergency_category',
        code: 'CAT-FACILITY-FIRE',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder sintetis — prosedur fasilitas menunggu AEP/SOP CGK resmi.',
      }),
      domain: 'emergency_category',
      name: 'Kebakaran Fasilitas / Gedung [SYNTHETIC]',
      description: 'Kategori latihan kebakaran pada bangunan terminal, hanggar, atau fasilitas pendukung.',
      mapsToScenarioCategory: 'kebakaran_fasilitas',
      defaultAlertPhase: 'facility_emergency',
      defaultConfidentiality: 'L2_INTERNAL',
    },
    {
      ...baseMeta({
        recordId: 'aep_cat_hazmat',
        domain: 'emergency_category',
        code: 'CAT-HAZMAT',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder sintetis — penanganan bahan berbahaya menunggu SOP internal CGK.',
      }),
      domain: 'emergency_category',
      name: 'Tumpahan Bahan Berbahaya (Hazmat) [SYNTHETIC]',
      description: 'Kategori latihan kebocoran/tumpahan bahan bakar atau barang berbahaya.',
      mapsToScenarioCategory: 'bahan_berbahaya',
      defaultAlertPhase: 'local_standby',
      defaultConfidentiality: 'L2_INTERNAL',
    },
    {
      ...baseMeta({
        recordId: 'aep_cat_security',
        domain: 'emergency_category',
        code: 'CAT-AVIATION-SEC',
        confidentialityLevel: 'L3_RESTRICTED',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'Placeholder terbatas — skenario keamanan penerbangan menunggu ASP/AEP resmi.',
      }),
      domain: 'emergency_category',
      name: 'Gangguan Keamanan Penerbangan [SYNTHETIC]',
      description: 'Kategori latihan berklasifikasi terbatas untuk koordinasi gangguan keamanan penerbangan.',
      mapsToScenarioCategory: 'keamanan_penerbangan',
      defaultAlertPhase: 'non_aircraft_event',
      defaultConfidentiality: 'L3_RESTRICTED',
    },
  ];

  const aircraftReferences: AircraftReferenceMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_ac_narrow',
        domain: 'aircraft_reference',
        code: 'SYNTH-AC-NARROW',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Data sintetis generik — BUKAN daftar armada atau kategori RFF resmi CGK.',
      }),
      domain: 'aircraft_reference',
      label: 'Pesawat Lorong Tunggal Generik [SYNTHETIC]',
      sizeClass: 'narrow_body_synthetic',
      indicativeRffCategoryNote: 'PENDING_INTERNAL_CGK_SOURCE — jangan menetapkan kategori RFF CGK tanpa dokumen resmi.',
      syntheticMaxPax: null,
      syntheticFuelHazardClass: 'Bahan bakar aviasi (placeholder sintetis)',
      notes: 'Referensi sintetis untuk latihan diskusi koordinasi.',
    },
    {
      ...baseMeta({
        recordId: 'aep_ac_wide',
        domain: 'aircraft_reference',
        code: 'SYNTH-AC-WIDE',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Data sintetis generik — BUKAN daftar armada atau kategori RFF resmi CGK.',
      }),
      domain: 'aircraft_reference',
      label: 'Pesawat Berbadan Lebar Generik [SYNTHETIC]',
      sizeClass: 'wide_body_synthetic',
      indicativeRffCategoryNote: 'PENDING_INTERNAL_CGK_SOURCE — jangan menetapkan kategori RFF CGK tanpa dokumen resmi.',
      syntheticMaxPax: null,
      syntheticFuelHazardClass: 'Bahan bakar aviasi (placeholder sintetis)',
      notes: 'Referensi sintetis untuk simulasi triase massal dan koordinasi multi-unit.',
    },
  ];

  const locations: ExerciseLocationMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_loc_ttx_room',
        domain: 'exercise_location',
        code: 'SYNTH-LOC-TTX-ROOM',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder ruang simulasi — BUKAN lokasi/koordinat EOC resmi CGK.',
      }),
      domain: 'exercise_location',
      name: 'Ruang Simulasi / Tabletop [SYNTHETIC]',
      zone: 'eoc_tabletop_room_synthetic',
      description: 'Ruang diskusi untuk pelaksanaan Tabletop Exercise tanpa mobilisasi kendaraan.',
      stagingAreaPlaceholder: 'N/A (Tabletop)',
      accessConstraintNote: 'Akses terbatas peserta latihan terdaftar.',
    },
    {
      ...baseMeta({
        recordId: 'aep_loc_movement',
        domain: 'exercise_location',
        code: 'SYNTH-LOC-MOVEMENT-AREA',
        sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
        sourceReferenceNote: 'PENDING_INTERNAL_CGK_SOURCE — grid map & staging area resmi menunggu AEP CGK.',
      }),
      domain: 'exercise_location',
      name: 'Area Pergerakan (Simulasi Generik) [SYNTHETIC]',
      zone: 'movement_area_synthetic',
      description: 'Placeholder lokasi area pergerakan untuk simulasi koordinasi respons lapangan.',
      stagingAreaPlaceholder: 'PENDING_INTERNAL_CGK_SOURCE',
      accessConstraintNote: 'Wajib koordinasi Air Traffic Services & Airport Authority sebelum mobilisasi nyata.',
    },
  ];

  const agencies: AgencyMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_ag_arff',
        domain: 'agency',
        code: 'SYNTH-AG-ARFF',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Peran generik PKP-PK/ARFF — kontak resmi menunggu direktori AEP CGK.',
      }),
      domain: 'agency',
      name: 'Unit PKP-PK / ARFF [SYNTHETIC]',
      agencyScope: 'internal_airport',
      mandateSummary: 'Penyelamatan jiwa, pemadaman kebakaran pesawat/fasilitas, dan stabilisasi awal.',
      contactPlaceholder: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    {
      ...baseMeta({
        recordId: 'aep_ag_atc',
        domain: 'agency',
        code: 'SYNTH-AG-ATS',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Peran generik ATS/ATC — kontak resmi menunggu direktori AEP CGK.',
      }),
      domain: 'agency',
      name: 'Air Traffic Services / ATC [SYNTHETIC]',
      agencyScope: 'external_responder',
      mandateSummary: 'Notifikasi awal keadaan darurat, pengaturan lalu lintas udara, dan dukungan akses area pergerakan.',
      contactPlaceholder: 'PENDING_INTERNAL_CGK_SOURCE',
    },
    {
      ...baseMeta({
        recordId: 'aep_ag_medical',
        domain: 'agency',
        code: 'SYNTH-AG-MEDICAL',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Peran generik layanan medis — daftar RS rujukan menunggu AEP CGK.',
      }),
      domain: 'agency',
      name: 'Layanan Medis / Triase [SYNTHETIC]',
      agencyScope: 'external_responder',
      mandateSummary: 'Triase, pertolongan medis darurat, dan koordinasi rujukan korban.',
      contactPlaceholder: 'PENDING_INTERNAL_CGK_SOURCE',
    },
  ];

  const exerciseRoles: ExerciseRoleMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_role_controller',
        domain: 'exercise_role',
        code: 'SYNTH-ROLE-CONTROLLER',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'Konsep fungsi pengendali latihan (ICAO Doc 9137 Part 7).',
      }),
      domain: 'exercise_role',
      name: 'Pengendali Latihan (Exercise Controller) [SYNTHETIC]',
      roleGroup: 'controller',
      responsibilitiesSummary: 'Mengendalikan skenario, MSEL inject, alur waktu simulasi, dan batas aman latihan.',
      linkedSystemRoleHint: 'exercise_controller',
    },
    {
      ...baseMeta({
        recordId: 'aep_role_evaluator',
        domain: 'exercise_role',
        code: 'SYNTH-ROLE-EVALUATOR',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'Konsep observasi & evaluasi objektif (ICAO Doc 9137 Part 7).',
      }),
      domain: 'exercise_role',
      name: 'Evaluator / Observer [SYNTHETIC]',
      roleGroup: 'evaluator',
      responsibilitiesSummary: 'Mengamati respons peserta, mencatat bukti faktual, dan menilai kriteria evaluasi.',
      linkedSystemRoleHint: 'evaluator',
    },
    {
      ...baseMeta({
        recordId: 'aep_role_player',
        domain: 'exercise_role',
        code: 'SYNTH-ROLE-PLAYER',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder peran peserta simulasi.',
      }),
      domain: 'exercise_role',
      name: 'Peserta Latihan (Player) [SYNTHETIC]',
      roleGroup: 'player',
      responsibilitiesSummary: 'Merespons inject sesuai peran unit dan prosedur AEP/SOP yang berlaku.',
      linkedSystemRoleHint: 'operational_officer',
    },
  ];

  const resources: ExerciseResourceMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_res_rff_vehicle',
        domain: 'exercise_resource',
        code: 'SYNTH-RES-RFF-UNIT',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder sumber daya — BUKAN jumlah armada resmi CGK.',
      }),
      domain: 'exercise_resource',
      name: 'Kendaraan ARFF Utama (Generik) [SYNTHETIC]',
      resourceType: 'vehicle_synthetic',
      ownerAgencyCode: 'SYNTH-AG-ARFF',
      syntheticQuantityNote: 'PENDING_INTERNAL_CGK_SOURCE',
      readinessNote: 'Placeholder sintetis untuk perencanaan latihan.',
    },
    {
      ...baseMeta({
        recordId: 'aep_res_comms',
        domain: 'exercise_resource',
        code: 'SYNTH-RES-COMMS',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Placeholder saluran komunikasi — BUKAN frekuensi radio resmi CGK.',
      }),
      domain: 'exercise_resource',
      name: 'Saluran Komunikasi Simulasi [SYNTHETIC]',
      resourceType: 'communication_synthetic',
      ownerAgencyCode: 'SYNTH-AG-ARFF',
      syntheticQuantityNote: 'PENDING_INTERNAL_CGK_SOURCE',
      readinessNote: 'Wajib dipisahkan dari saluran operasional darurat nyata.',
    },
  ];

  const trainingObjectives: TrainingObjectiveMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_obj_notif_chain',
        domain: 'training_objective',
        code: 'SYNTH-OBJ-NOTIF',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'Selaras prinsip koordinasi & komunikasi ICAO Doc 9137 Part 7.',
      }),
      domain: 'training_objective',
      title: 'Alur Notifikasi & Aktivasi Awal [SYNTHETIC]',
      statement: 'Peserta mendemonstrasikan pemahaman urutan notifikasi awal antar unit terkait sesuai prosedur yang berlaku.',
      categoryCode: 'CAT-AIRCRAFT',
      exerciseTypeCode: 'EXTYPE-TABLETOP',
      targetRoleCodes: ['SYNTH-ROLE-PLAYER'],
    },
    {
      ...baseMeta({
        recordId: 'aep_obj_rff_response',
        domain: 'training_objective',
        code: 'SYNTH-OBJ-RFF-COORD',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'ICAO Annex 14 Vol I 9.1.13 & 9.2.27–9.2.28 (referensi rekomendasi).',
      }),
      domain: 'training_objective',
      title: 'Koordinasi Respons & Evaluasi Waktu Tanggap [SYNTHETIC]',
      statement: 'Mengukur koordinasi respons awal dan pencatatan waktu tanggap secara faktual oleh evaluator.',
      categoryCode: 'CAT-AIRCRAFT',
      exerciseTypeCode: 'EXTYPE-PARTIAL',
      targetRoleCodes: ['SYNTH-ROLE-PLAYER', 'SYNTH-ROLE-EVALUATOR'],
    },
  ];

  const evaluationCriteria: EvaluationCriteriaMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_crit_notif_accuracy',
        domain: 'evaluation_criteria',
        code: 'SYNTH-CRIT-NOTIF',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Rubrik evaluatif sintetis — kriteria spesifik menunggu SOP CGK.',
      }),
      domain: 'evaluation_criteria',
      title: 'Ketepatan Informasi Notifikasi Awal [SYNTHETIC]',
      description: 'Menilai kelengkapan informasi kunci (lokasi, jenis kejadian, fase siaga, unit tujuan) pada simulasi notifikasi.',
      objectiveCode: 'SYNTH-OBJ-NOTIF',
      ratingScale: ['met', 'partially_met', 'not_met', 'not_observed'],
      manualResponseBenchmarkNote: null,
      requiresFactualEvidence: true,
    },
    {
      ...baseMeta({
        recordId: 'aep_crit_rff_time',
        domain: 'evaluation_criteria',
        code: 'SYNTH-CRIT-RFF-TIME',
        sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
        sourceReferenceNote: 'ICAO Annex 14 Vol I Recommendation 9.2.27 (2 menit runway) & 9.2.28 (3 menit movement area) kondisi optimum.',
      }),
      domain: 'evaluation_criteria',
      title: 'Pencatatan Waktu Tanggap RFF (Manual) [SYNTHETIC]',
      description: 'Evaluator mencatat waktu tanggap aktual dari pengukuran manusia (tanpa fabrikasi skor atau estimasi AI).',
      objectiveCode: 'SYNTH-OBJ-RFF-COORD',
      ratingScale: ['met', 'partially_met', 'not_met', 'not_observed'],
      manualResponseBenchmarkNote: 'Referensi ICAO Annex 14 Vol I 9.2.27/9.2.28: ≤2 mnt runway, ≤3 mnt movement area lain (kondisi optimum).',
      requiresFactualEvidence: true,
    },
  ];

  const scenarioClassifications: ScenarioClassificationMaster[] = [
    {
      ...baseMeta({
        recordId: 'aep_cls_standard_ttx',
        domain: 'scenario_classification',
        code: 'SYNTH-CLS-STD-TTX',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Klasifikasi internal sintetis untuk skenario tabletop dasar.',
      }),
      domain: 'scenario_classification',
      name: 'Klasifikasi Latihan Diskusi Standar [SYNTHETIC]',
      description: 'Skenario latihan dasar/internal non-sensitif untuk koordinasi lintas unit.',
      complexityLevel: 'basic',
      defaultConfidentiality: 'L2_INTERNAL',
      requiresExecutiveApproval: false,
      allowedExerciseTypeCodes: ['EXTYPE-TABLETOP', 'EXTYPE-DRILL-RUTIN'],
    },
    {
      ...baseMeta({
        recordId: 'aep_cls_complex_restricted',
        domain: 'scenario_classification',
        code: 'SYNTH-CLS-RESTRICTED',
        confidentialityLevel: 'L3_RESTRICTED',
        sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
        sourceReferenceNote: 'Klasifikasi terbatas untuk skenario kompleks atau keamanan penerbangan.',
      }),
      domain: 'scenario_classification',
      name: 'Klasifikasi Kompleks / Terbatas [SYNTHETIC]',
      description: 'Skenario multi-instansi atau sensitif yang memerlukan akses terbatas dan persetujuan pimpinan.',
      complexityLevel: 'advanced',
      defaultConfidentiality: 'L3_RESTRICTED',
      requiresExecutiveApproval: true,
      allowedExerciseTypeCodes: ['EXTYPE-FULL-SCALE', 'EXTYPE-PARTIAL', 'EXTYPE-TABLETOP'],
    },
  ];

  return [
    ...exerciseTypes,
    ...emergencyCategories,
    ...aircraftReferences,
    ...locations,
    ...agencies,
    ...exerciseRoles,
    ...resources,
    ...trainingObjectives,
    ...evaluationCriteria,
    ...scenarioClassifications,
  ];
}
