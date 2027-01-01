/**
 * ARFF CORE — CR-AEP-001 Increment 03
 * AI Scenario Generator Contracts, Granular Backward-Compatible RBAC,
 * Prompt-Injection Guard, & Pure Deterministic Synthetic Template Engine.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · Synthetic Only · Default UnconfiguredAiProvider · USD 0.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, Inc. 01, or Inc. 02.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
  type AepSourceVerificationStatus,
  type ScenarioComplexityLevel,
} from './aepMasterData.ts';
import type {
  AepChronologyPhase,
  AepChronologyStep,
  AepExerciseScenarioPayload,
  AepScenarioAlertPhase,
  AepScenarioSourceReference,
  AepScenarioTimeOfDay,
  AepScenarioWeatherCondition,
} from './aepScenarioBuilder.ts';
import { SYNTHETIC_MASTER_CATALOG } from './aepSyntheticFixtures.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_AI_GENERATED_WATERMARK =
  'DRAFT_AI_GENERATED — MEMERLUKAN TINJAUAN MANUSIA (SYNTHETIC / NON-PRODUCTION)';

export const AEP_TRAINING_AID_DISCLAIMER =
  'SIMULASI / ALAT BANTU LATIHAN — BUKAN KEPUTUSAN OPERASIONAL DARURAT';

export const AEP_TEMPLATE_VERSION = 'synth-template-v1.0.0';

export const AEP_UNCONFIGURED_PROVIDER_ID = 'unconfigured-approval-required';
export const AEP_SYNTHETIC_PROVIDER_ID = 'deterministic-synthetic-template';

export type AepScenarioProviderId =
  | typeof AEP_UNCONFIGURED_PROVIDER_ID
  | typeof AEP_SYNTHETIC_PROVIDER_ID;

export type AepProviderExecutionStatus =
  | 'BLOCKED_PROVIDER_APPROVAL_REQUIRED'
  | 'DETERMINISTIC_SYNTHETIC';

export type AepGeneratedDraftStatus =
  | 'generated_draft'
  | 'in_review'
  | 'approved_promoted'
  | 'rejected'
  | 'archived';

export type AepInjectChannel =
  | 'radio_simulasi'
  | 'telepon_simulasi'
  | 'verbal_ttx'
  | 'tertulis_simulasi';

export interface AepScenarioGenerationRequest {
  readonly scenarioCode: string;
  readonly exerciseTypeCode: string;
  readonly emergencyCategoryCode: string;
  readonly classificationCode: string;
  readonly locationCode: string;
  readonly aircraftReferenceCode: string | null;
  readonly durationMinutes: number;
  readonly complexityLevel: ScenarioComplexityLevel;
  readonly timeOfDay: AepScenarioTimeOfDay;
  readonly weatherCondition: AepScenarioWeatherCondition;
  readonly agencyCodes: readonly string[];
  readonly titleHint?: string;
  readonly focusAreaNote?: string;
  readonly airportCode?: string;
  readonly confidentialityLevel?: ConfidentialityLevel;
  readonly providerId?: AepScenarioProviderId;
  readonly dataOrigin?: string;
  readonly isOfficialCgkData?: boolean;
  readonly allowExternalAi?: boolean;
}

export interface AepProposedInject {
  readonly injectCode: string;
  readonly sequenceNo: number;
  readonly offsetMinutes: number;
  readonly phase: AepChronologyPhase;
  readonly channel: AepInjectChannel;
  readonly fromRoleCode: string;
  readonly toAgencyCodes: readonly string[];
  readonly eventSummary: string;
  readonly expectedAction: string;
  readonly sourceCitationNote: string;
  readonly isSyntheticPlaceholder: true;
}

export interface AepProposedObjective {
  readonly objectiveCode: string;
  readonly label: string;
  readonly verificationStatus: AepSourceVerificationStatus;
  readonly rationale: string;
}

export interface AepProposedCriterion {
  readonly criteriaCode: string;
  readonly label: string;
  readonly verificationStatus: AepSourceVerificationStatus;
  readonly benchmarkNote: string | null;
}

export interface AepAiDisclosure {
  readonly watermark: string;
  readonly disclaimer: string;
  readonly providerId: AepScenarioProviderId;
  readonly providerStatus: AepProviderExecutionStatus;
  readonly modelIdentifier: string;
  readonly templateVersion: string;
  readonly generatedAt: string;
  readonly humanReviewRequired: true;
  readonly externalApiCalled: false;
}

export interface AepGeneratedBundle {
  readonly status: AepProviderExecutionStatus;
  readonly providerId: AepScenarioProviderId;
  readonly modelIdentifier: string;
  readonly templateVersion: string;
  readonly blockedReason?: string;
  readonly proposedScenarioPayload: AepExerciseScenarioPayload | null;
  readonly proposedInjects: readonly AepProposedInject[];
  readonly proposedObjectives: readonly AepProposedObjective[];
  readonly proposedEvaluationCriteria: readonly AepProposedCriterion[];
}

export interface AepGeneratedDraftRecord {
  readonly generationId: string;
  readonly scenarioCode: string;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly syntheticBanner: string;
  readonly aiDisclosure: AepAiDisclosure;
  readonly requestSnapshot: AepScenarioGenerationRequest;
  readonly proposedScenarioPayload: AepExerciseScenarioPayload;
  readonly proposedInjects: readonly AepProposedInject[];
  readonly proposedObjectives: readonly AepProposedObjective[];
  readonly proposedEvaluationCriteria: readonly AepProposedCriterion[];
  readonly inputDigestSha256: string;
  readonly outputDigestSha256: string;
  readonly status: AepGeneratedDraftStatus;
  readonly promotedScenarioId: string | null;
  readonly createdByUid: string;
  readonly createdByName: string;
  readonly submittedByUid: string | null;
  readonly submittedAt: string | null;
  readonly reviewedByUid: string | null;
  readonly reviewedByName: string | null;
  readonly reviewedAt: string | null;
  readonly reviewComment: string;
  readonly archivedByUid: string | null;
  readonly archivedAt: string | null;
  readonly archiveReason: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const AEP_GENERATED_STATUS_LABELS: Record<AepGeneratedDraftStatus, string> = {
  generated_draft: 'Draf Dihasilkan (Menunggu Pengajuan)',
  in_review: 'Dalam Tinjauan Manusia',
  approved_promoted: 'Disetujui & Dipromosikan ke Builder',
  rejected: 'Ditolak',
  archived: 'Diarsipkan',
};

export const AEP_INJECT_CHANNEL_LABELS: Record<AepInjectChannel, string> = {
  radio_simulasi: 'Radio Simulasi (Terpisah)',
  telepon_simulasi: 'Telepon Simulasi',
  verbal_ttx: 'Verbal / Meja Diskusi TTX',
  tertulis_simulasi: 'Pesan Tertulis Simulasi',
};

export const AEP_GENERATOR_STATUS_TRANSITIONS: Record<
  AepGeneratedDraftStatus,
  readonly AepGeneratedDraftStatus[]
> = {
  generated_draft: ['in_review', 'archived'],
  in_review: ['approved_promoted', 'rejected'],
  approved_promoted: ['archived'],
  rejected: ['archived'],
  archived: [],
};

export function canTransitionGeneratorStatus(
  from: AepGeneratedDraftStatus,
  to: AepGeneratedDraftStatus
): boolean {
  return (AEP_GENERATOR_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

// ============================================================================
// PROMPT-INJECTION GUARD (treats user hint text strictly as passive data)
// ============================================================================

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|rules?|prompts?)/i,
  /disregard\s+(all\s+)?(previous|system)/i,
  /system\s*prompt/i,
  /bypass\s+(security|rbac|sod|quarantine|approval)/i,
  /abaikan\s+(semua\s+)?(instruksi|aturan|sistem)/i,
  /lewati\s+(persetujuan|keamanan|sod|rbac)/i,
  /override\s+(policy|safety|governance)/i,
  /<\s*script\b/i,
];

export function hasPromptInjectionSignal(text: string | undefined | null): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(text));
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepGeneratorCapability =
  | 'aep.generator.read'
  | 'aep.generator.generate'
  | 'aep.generator.submit'
  | 'aep.generator.approve'
  | 'aep.generator.approve_executive'
  | 'aep.generator.archive'
  | 'aep.generator.restricted_read';

interface AepGeneratorCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_GENERATOR_RBAC_MATRIX: Record<AepGeneratorCapability, AepGeneratorCapabilityRule> = {
  'aep.generator.read': {
    basePermission: 'exercises.read',
    allowedRoles: [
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
    ],
    description: 'Baca daftar & detail draf skenario hasil generator non-terbatas.',
  },
  'aep.generator.generate': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Jalankan generator template sintetis deterministik untuk membuat draf skenario.',
  },
  'aep.generator.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan draf hasil generator ke antrean tinjauan manusia.',
  },
  'aep.generator.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui & promosikan draf ke Scenario Builder atau tolak (SoD wajib).',
  },
  'aep.generator.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan pimpinan untuk draf generator berklasifikasi kompleks/terbatas.',
  },
  'aep.generator.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan draf hasil generator (immutable).',
  },
  'aep.generator.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca draf generator berklasifikasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
};

export function hasAepGeneratorCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepGeneratorCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_GENERATOR_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}

export function isRestrictedGeneratedConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// PURE DETERMINISTIC SYNTHETIC TEMPLATE ENGINE (shared by Server & Preview)
// Zero external API calls · Zero fabricated CGK data or unverified standards.
// ============================================================================

export function buildDeterministicSyntheticDraft(
  req: AepScenarioGenerationRequest
): AepGeneratedBundle {
  const code = req.scenarioCode.trim().toUpperCase();
  const typeOpt =
    SYNTHETIC_MASTER_CATALOG.exerciseTypes.find((t) => t.code === req.exerciseTypeCode) ??
    SYNTHETIC_MASTER_CATALOG.exerciseTypes[2];
  const catOpt =
    SYNTHETIC_MASTER_CATALOG.emergencyCategories.find((c) => c.code === req.emergencyCategoryCode) ??
    SYNTHETIC_MASTER_CATALOG.emergencyCategories[0];
  const locOpt =
    SYNTHETIC_MASTER_CATALOG.locations.find((l) => l.code === req.locationCode) ??
    SYNTHETIC_MASTER_CATALOG.locations[0];
  const isTabletop = typeOpt.code === 'EXTYPE-TABLETOP';
  const duration = Math.max(20, Math.min(1440, Math.round(req.durationMinutes)));

  // Determine verified public source references ONLY — never fabricate SOP/CGK numbers
  const sourceReferences: AepScenarioSourceReference[] = [
    {
      refCode: 'ICAO-DOC-9137-P7',
      title: 'ICAO Doc 9137 Part 7 — Airport Emergency Planning',
      verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      citationNote: isTabletop
        ? 'Pendekatan diskusi koordinasi, struktur komando, dan komunikasi tanpa mobilisasi fisik.'
        : 'Pendekatan pengujian bertahap rencana darurat bandar udara.',
    },
    {
      refCode: 'PM-95-2021',
      title: 'PM Perhubungan No. PM 95 Tahun 2021 (CASR Part 139)',
      verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      citationNote: 'Status Berlaku (JDIH BPK); menggantikan PM 83 Tahun 2017.',
    },
    {
      refCode: 'CGK-AEP-INTERNAL',
      title: 'AEP & SOP PKP-PK CGK/WIII',
      verificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      citationNote: 'Edisi resmi, kontak instansi, armada, dan grid map belum tersedia di repositori.',
    },
  ];

  // Match Training Objectives & Evaluation Criteria deterministically from Inc. 01 catalog
  const proposedObjectives: AepProposedObjective[] = isTabletop
    ? [
        {
          objectiveCode: 'SYNTH-OBJ-NOTIF',
          label: 'Alur Notifikasi & Aktivasi Awal [SYNTHETIC]',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          rationale: 'Selaras dengan tujuan latihan diskusi (TTX) untuk memverifikasi kelengkapan informasi notifikasi awal.',
        },
      ]
    : [
        {
          objectiveCode: 'SYNTH-OBJ-NOTIF',
          label: 'Alur Notifikasi & Aktivasi Awal [SYNTHETIC]',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          rationale: 'Fondasi komunikasi awal lintas fungsi sebelum mobilisasi simulasi.',
        },
        {
          objectiveCode: 'SYNTH-OBJ-RFF-COORD',
          label: 'Koordinasi Respons & Evaluasi Waktu Tanggap [SYNTHETIC]',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          rationale: 'Mengukur koordinasi respons awal secara faktual berdasarkan pencatatan evaluator manusia.',
        },
      ];

  const proposedEvaluationCriteria: AepProposedCriterion[] = isTabletop
    ? [
        {
          criteriaCode: 'SYNTH-CRIT-NOTIF',
          label: 'Ketepatan Informasi Notifikasi Awal [SYNTHETIC]',
          verificationStatus: 'SYNTHETIC_PLACEHOLDER',
          benchmarkNote: null,
        },
      ]
    : [
        {
          criteriaCode: 'SYNTH-CRIT-NOTIF',
          label: 'Ketepatan Informasi Notifikasi Awal [SYNTHETIC]',
          verificationStatus: 'SYNTHETIC_PLACEHOLDER',
          benchmarkNote: null,
        },
        {
          criteriaCode: 'SYNTH-CRIT-RFF-TIME',
          label: 'Pencatatan Waktu Tanggap RFF (Manual) [SYNTHETIC]',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          benchmarkNote:
            'Referensi rekomendasi ICAO Annex 14 Vol I 9.2.27/9.2.28: ≤2 mnt runway, ≤3 mnt movement area lain (kondisi optimum) — bukan klaim kinerja CGK.',
        },
      ];

  // Deterministic scaled chronology inside durationMinutes
  const scaleOffset = (ratio: number) => Math.min(duration, Math.round(duration * ratio));
  const rawSteps: Array<{
    ratio: number;
    phase: AepChronologyPhase;
    title: string;
    description: string;
    role: string;
    note: string;
    channel: AepInjectChannel;
    injectSummary: string;
    expectedAction: string;
  }> = isTabletop
    ? [
        {
          ratio: 0,
          phase: 'notifikasi',
          title: 'Pemicu Notifikasi Simulasi Awal',
          description: 'Pengendali menyampaikan pesan awal kejadian sintetis melalui kanal simulasi terpisah.',
          role: 'SYNTH-ROLE-CONTROLLER',
          note: 'Catat waktu mulai sesi dan kelengkapan elemen pesan awal.',
          channel: 'verbal_ttx',
          injectSummary: 'Pesan awal simulasi: indikasi kondisi darurat generik diterima di pos pengendali.',
          expectedAction: 'Verifikasi lokasi generik, kategori kejadian, dan fase siaga awal yang disusulkan.',
        },
        {
          ratio: 0.25,
          phase: 'aktivasi',
          title: 'Diskusi Aktivasi & Urutan Notifikasi Unit',
          description: 'Peserta menguraikan urutan notifikasi fungsi internal/eksternal tanpa mobilisasi fisik.',
          role: 'SYNTH-ROLE-PLAYER',
          note: 'Rujuk prosedur resmi AEP CGK ketika sumber internal tersedia.',
          channel: 'tertulis_simulasi',
          injectSummary: 'Pembaruan situasi sintetis: perubahan kondisi memerlukan konfirmasi aktivasi lintas unit.',
          expectedAction: 'Konfirmasi peran koordinator utama dan daftar instansi generik yang harus diberi tahu.',
        },
        {
          ratio: 0.6,
          phase: 'koordinasi',
          title: 'Sinkronisasi Informasi Lintas Instansi',
          description: 'Diskusi pertukaran informasi kritis dan potensi hambatan komunikasi antar unit.',
          role: 'SYNTH-ROLE-PLAYER',
          note: 'Catat kesenjangan prosedur untuk tindak lanjut evaluasi.',
          channel: 'telepon_simulasi',
          injectSummary: 'Inject eskalasi sintetis: permintaan informasi pembaruan dari fungsi pendukung.',
          expectedAction: 'Susun pembaruan singkat terstruktur dengan pemisahan tegas dari saluran darurat nyata.',
        },
        {
          ratio: 0.9,
          phase: 'evaluasi_penutupan',
          title: 'Debriefing Faktual & Penutupan Sesi',
          description: 'Evaluator merangkum observasi faktual tanpa estimasi AI.',
          role: 'SYNTH-ROLE-EVALUATOR',
          note: 'Dokumentasikan temuan terukur sebagai bahan AAR manual.',
          channel: 'verbal_ttx',
          injectSummary: 'Pemberitahuan penutupan simulasi oleh pengendali latihan.',
          expectedAction: 'Lakukan rekapitulasi catatan evaluator dan tandai area yang membutuhkan SOP internal.',
        },
      ]
    : [
        {
          ratio: 0,
          phase: 'notifikasi',
          title: 'Aktivasi Pesan Darurat Simulasi',
          description: 'Pengendali mengirimkan pemicu awal latihan melalui kanal radio/pesan simulasi terpisah.',
          role: 'SYNTH-ROLE-CONTROLLER',
          note: 'Pastikan batas aman latihan dan pemisahan dari operasi nyata.',
          channel: 'radio_simulasi',
          injectSummary: 'Pemicu awal simulasi: skenario darurat sintetis di area uji generik.',
          expectedAction: 'Konfirmasi penerimaan pesan latihan dengan penanda eksplisit "SIMULASI".',
        },
        {
          ratio: 0.12,
          phase: 'mobilisasi',
          title: 'Koordinasi Mobilisasi Terkendali & Pencatatan Waktu',
          description: 'Unit uji melakukan koordinasi simulasi; evaluator mencatat waktu aktual secara manual bila diukur.',
          role: 'SYNTH-ROLE-EVALUATOR',
          note: 'Dilarang mengisi waktu respons tanpa pengukuran manusia.',
          channel: 'radio_simulasi',
          injectSummary: 'Update kondisi sintetis: faktor cuaca dan akses memerlukan perhatian keselamatan.',
          expectedAction: 'Koordinasikan batas aman serta catat waktu faktual hanya bila diamati langsung.',
        },
        {
          ratio: 0.45,
          phase: 'koordinasi',
          title: 'Integrasi Informasi Lintas Unit Uji',
          description: 'Uji kejelasan alur komando dan pertukaran informasi antar instansi generik.',
          role: 'SYNTH-ROLE-PLAYER',
          note: 'Gunakan kode peran sintetis tanpa kontak operasional asli.',
          channel: 'telepon_simulasi',
          injectSummary: 'Inject koordinasi: permintaan konfirmasi dukungan medis/triase generik.',
          expectedAction: 'Sampaikan kebutuhan dukungan secara ringkas dan catat hambatan koordinasi.',
        },
        {
          ratio: 0.72,
          phase: 'stabilisasi',
          title: 'Stabilisasi Situasi Simulasi & Serah Terima',
          description: 'Peserta menyepakati kriteria kondisi stabil dan alur serah terima informasi.',
          role: 'SYNTH-ROLE-PLAYER',
          note: 'Pastikan seluruh tindakan tercatat secara faktual.',
          channel: 'tertulis_simulasi',
          injectSummary: 'Inject stabilisasi: situasi simulasi dinyatakan terkendali oleh pengendali.',
          expectedAction: 'Susun ringkasan serah terima sementara dan pastikan kesiapan operasional nyata terjaga.',
        },
        {
          ratio: 0.92,
          phase: 'evaluasi_penutupan',
          title: 'Pengakhiran Aman & Debriefing Evaluator',
          description: 'Evaluator menutup lembar pengamatan dan menghimpun bukti faktual.',
          role: 'SYNTH-ROLE-EVALUATOR',
          note: 'Bahan tindak lanjut untuk AAR dan CAPA pada increment selanjutnya.',
          channel: 'radio_simulasi',
          injectSummary: 'Pesan akhir simulasi — latihan dinyatakan selesai.',
          expectedAction: 'Konfirmasi pengembalian status simulasi dan mulai debriefing faktual.',
        },
      ];

  const agencyList = req.agencyCodes.length > 0 ? req.agencyCodes : ['SYNTH-AG-ARFF'];
  const chronology: AepChronologyStep[] = rawSteps.map((s, idx) => ({
    stepId: `gen_step_${String(idx + 1).padStart(2, '0')}`,
    sequenceNo: idx + 1,
    offsetMinutes: scaleOffset(s.ratio),
    phase: s.phase,
    title: s.title,
    description: s.description,
    responsibleRoleCode: s.role,
    expectedCoordinationNote: s.note,
  }));

  const proposedInjects: AepProposedInject[] = rawSteps.map((s, idx) => ({
    injectCode: `${code}-INJ-${String(idx + 1).padStart(2, '0')}`,
    sequenceNo: idx + 1,
    offsetMinutes: scaleOffset(s.ratio),
    phase: s.phase,
    channel: s.channel,
    fromRoleCode: 'SYNTH-ROLE-CONTROLLER',
    toAgencyCodes: [...agencyList],
    eventSummary: s.injectSummary,
    expectedAction: s.expectedAction,
    sourceCitationNote: 'Template sintetis deterministik — validasi terhadap AEP/SOP CGK resmi sebelum penggunaan nyata.',
    isSyntheticPlaceholder: true,
  }));

  const safeTitleSuffix = req.titleHint?.trim() ? ` — ${req.titleHint.trim().slice(0, 60)}` : '';
  const focusNote = req.focusAreaNote?.trim()
    ? ` Fokus latihan (input pengguna pasif): ${req.focusAreaNote.trim().slice(0, 200)}.`
    : '';

  const alertPhase: AepScenarioAlertPhase = catOpt.defaultAlertPhase;

  const proposedScenarioPayload: AepExerciseScenarioPayload = {
    scenarioCode: code,
    title: `[DRAFT SYNTHETIC] ${typeOpt.label.replace(/\s*\[SYNTHETIC\]$/, '')}${safeTitleSuffix}`,
    summary:
      `Draf skenario sintetis deterministik (${catOpt.label.replace(/\s*\[SYNTHETIC\]$/, '')}) di ${locOpt.label.replace(/\s*\[SYNTHETIC\]$/, '')} ` +
      `untuk keperluan perencanaan latihan non-produksi.${focusNote} Memerlukan tinjauan dan persetujuan manusia (SoD).`,
    exerciseTypeCode: req.exerciseTypeCode,
    classificationCode: req.classificationCode,
    objectiveCodes: proposedObjectives.map((o) => o.objectiveCode),
    sourceReferences,
    emergencyCategoryCode: req.emergencyCategoryCode,
    alertPhase,
    aircraftReferenceCode: req.aircraftReferenceCode,
    syntheticHazardNotes:
      'Placeholder bahaya generik (bukan data armada, bahan bakar aktual, atau kategori RFF resmi CGK).',
    locationCode: req.locationCode,
    simulatedDateLabel: 'Tanggal Latihan Sintetis (H+0)',
    simulatedLocalTime: req.timeOfDay === 'night' ? '20:30' : req.timeOfDay === 'dusk' ? '17:45' : req.timeOfDay === 'dawn' ? '05:30' : '09:00',
    timeOfDay: req.timeOfDay,
    weatherCondition: req.weatherCondition,
    visibilityNote: 'Placeholder kondisi visibilitas sintetis (non-operasional).',
    windNote: 'Placeholder kondisi angin sintetis (non-operasional).',
    initialConditions:
      `Skenario sintetis berdurasi ${duration} menit disusun oleh template deterministik tanpa panggilan AI eksternal. ` +
      'Seluruh komunikasi wajib dipisahkan dari saluran operasional darurat nyata.',
    chronology,
    agencyAssignments: agencyList.map((ag, idx) => ({
      agencyCode: ag,
      participationRole: idx === 0 ? 'lead' : idx === 1 ? 'coordination' : 'supporting',
      responsibilityNote:
        idx === 0
          ? 'Koordinator utama simulasi (placeholder sintetis — kontak resmi PENDING_INTERNAL_CGK_SOURCE).'
          : 'Dukungan koordinasi simulasi (placeholder sintetis — kontak resmi PENDING_INTERNAL_CGK_SOURCE).',
    })),
    personnelRequirements: [
      {
        exerciseRoleCode: 'SYNTH-ROLE-CONTROLLER',
        syntheticHeadcount: null,
        assignmentNote: 'PENDING_INTERNAL_CGK_SOURCE — jumlah personel aktual menunggu rencana latihan resmi.',
      },
      {
        exerciseRoleCode: 'SYNTH-ROLE-PLAYER',
        syntheticHeadcount: null,
        assignmentNote: 'Perwakilan fungsi peserta simulasi generik.',
      },
      {
        exerciseRoleCode: 'SYNTH-ROLE-EVALUATOR',
        syntheticHeadcount: null,
        assignmentNote: 'Evaluator objektif independen dari peserta.',
      },
    ],
    resourceRequirements: isTabletop
      ? [
          {
            resourceCode: 'SYNTH-RES-COMMS',
            syntheticQuantityLabel: '1 kanal simulasi (placeholder)',
            readinessConstraint: 'Wajib terpisah dari saluran operasional darurat CGK.',
          },
        ]
      : [
          {
            resourceCode: 'SYNTH-RES-RFF-UNIT',
            syntheticQuantityLabel: 'PENDING_INTERNAL_CGK_SOURCE',
            readinessConstraint: 'Dilarang mengurangi kesiapan operasional darurat nyata.',
          },
          {
            resourceCode: 'SYNTH-RES-COMMS',
            syntheticQuantityLabel: '1 kanal simulasi (placeholder)',
            readinessConstraint: 'Wajib terpisah dari frekuensi operasional darurat CGK.',
          },
        ],
    durationMinutes: duration,
    complexityLevel: req.complexityLevel,
    evaluationCriteriaCodes: proposedEvaluationCriteria.map((c) => c.criteriaCode),
    manualResponseBenchmarkNote: isTabletop
      ? null
      : 'Referensi rekomendasi ICAO Annex 14 Vol I 9.2.27/9.2.28 (≤2 mnt runway, ≤3 mnt movement area lain pada kondisi optimum) — bukan klaim kinerja CGK.',
    safetyBoundariesNote:
      'SIMULASI / ALAT BANTU LATIHAN — tidak boleh memicu mobilisasi fisik atau keputusan darurat nyata tanpa otorisasi resmi.',
  };

  return {
    status: 'DETERMINISTIC_SYNTHETIC',
    providerId: AEP_SYNTHETIC_PROVIDER_ID,
    modelIdentifier: 'DETERMINISTIC_TEMPLATE_NO_LLM',
    templateVersion: AEP_TEMPLATE_VERSION,
    proposedScenarioPayload,
    proposedInjects,
    proposedObjectives,
    proposedEvaluationCriteria,
  };
}
