/**
 * ARFF CORE — CR-AEP-001 Increment 02
 * Browser-safe Deterministic SYNTHETIC Master Reference Catalog &
 * Sample Exercise Scenario Fixtures aligned 1:1 with Increment 01 Seed Codes.
 *
 * STRICT DATA HONESTY RULE:
 * - Every fixture is explicitly marked dataOrigin: 'SYNTHETIC', isOfficialCgkData: false.
 * - Zero fabricated official CGK fleet counts, contacts, real personnel, or SOP numbers.
 * - Internal CGK gaps remain explicitly flagged PENDING_INTERNAL_CGK_SOURCE.
 */
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import type {
  AepSourceVerificationStatus,
  ScenarioComplexityLevel,
} from './aepMasterData.ts';
import {
  AEP_SCENARIO_AI_DISABLED_NOTICE,
  AEP_SYNTHETIC_BANNER,
  type AepScenarioAlertPhase,
  type AepScenarioVersionRecord,
} from './aepScenarioBuilder.ts';

export interface SyntheticMasterRefOption {
  readonly code: string;
  readonly label: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly sourceVerificationStatus: AepSourceVerificationStatus;
  readonly note: string;
}

export interface SyntheticClassificationOption extends SyntheticMasterRefOption {
  readonly complexityLevel: ScenarioComplexityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly allowedExerciseTypeCodes: readonly string[];
}

export interface SyntheticEmergencyCategoryOption extends SyntheticMasterRefOption {
  readonly defaultAlertPhase: AepScenarioAlertPhase;
}

export interface SyntheticMasterCatalog {
  readonly exerciseTypes: readonly SyntheticMasterRefOption[];
  readonly emergencyCategories: readonly SyntheticEmergencyCategoryOption[];
  readonly aircraftReferences: readonly SyntheticMasterRefOption[];
  readonly locations: readonly SyntheticMasterRefOption[];
  readonly agencies: readonly SyntheticMasterRefOption[];
  readonly roles: readonly SyntheticMasterRefOption[];
  readonly resources: readonly SyntheticMasterRefOption[];
  readonly objectives: readonly SyntheticMasterRefOption[];
  readonly evaluationCriteria: readonly SyntheticMasterRefOption[];
  readonly classifications: readonly SyntheticClassificationOption[];
}

export const SYNTHETIC_MASTER_CATALOG: SyntheticMasterCatalog = {
  exerciseTypes: [
    {
      code: 'EXTYPE-FULL-SCALE',
      label: 'Skala Penuh (Full-Scale Exercise) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'ICAO Annex 14 Vol I 9.1.13: maks. 2 tahun (atau modular maks. 3 tahun).',
    },
    {
      code: 'EXTYPE-PARTIAL',
      label: 'Skala Sebagian (Partial Exercise) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'ICAO Annex 14 Vol I 9.1.13: tahun sela di antara full-scale.',
    },
    {
      code: 'EXTYPE-TABLETOP',
      label: 'Tabletop Exercise (TTX) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'ICAO Doc 9137 Part 7 — frekuensi internal CGK PENDING_INTERNAL_CGK_SOURCE.',
    },
    {
      code: 'EXTYPE-DRILL-RUTIN',
      label: 'Drill Rutin PKP-PK [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      note: 'Interval & SOP internal menunggu dokumen resmi CGK.',
    },
  ],
  emergencyCategories: [
    {
      code: 'CAT-AIRCRAFT',
      label: 'Kecelakaan Pesawat Udara [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      defaultAlertPhase: 'aircraft_accident',
      note: 'Selaras PM 95 Tahun 2021 (CASR Part 139) & ICAO Doc 9137 Part 7.',
    },
    {
      code: 'CAT-FACILITY-FIRE',
      label: 'Kebakaran Fasilitas / Gedung [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      defaultAlertPhase: 'facility_emergency',
      note: 'Prosedur fasilitas menunggu AEP/SOP CGK resmi.',
    },
    {
      code: 'CAT-HAZMAT',
      label: 'Tumpahan Bahan Berbahaya (Hazmat) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      defaultAlertPhase: 'local_standby',
      note: 'Penanganan bahan berbahaya menunggu SOP internal CGK.',
    },
    {
      code: 'CAT-AVIATION-SEC',
      label: 'Gangguan Keamanan Penerbangan [SYNTHETIC]',
      confidentialityLevel: 'L3_RESTRICTED',
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      defaultAlertPhase: 'non_aircraft_event',
      note: 'Klasifikasi L3_RESTRICTED — menunggu ASP/AEP resmi.',
    },
  ],
  aircraftReferences: [
    {
      code: 'SYNTH-AC-NARROW',
      label: 'Pesawat Lorong Tunggal Generik [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Bukan daftar armada resmi atau kategori RFF CGK.',
    },
    {
      code: 'SYNTH-AC-WIDE',
      label: 'Pesawat Berbadan Lebar Generik [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Bukan daftar armada resmi atau kategori RFF CGK.',
    },
  ],
  locations: [
    {
      code: 'SYNTH-LOC-TTX-ROOM',
      label: 'Ruang Simulasi / Tabletop [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Bukan koordinat EOC resmi CGK.',
    },
    {
      code: 'SYNTH-LOC-MOVEMENT-AREA',
      label: 'Area Pergerakan (Simulasi Generik) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
      note: 'Grid map & staging area resmi menunggu AEP CGK.',
    },
  ],
  agencies: [
    {
      code: 'SYNTH-AG-ARFF',
      label: 'Unit PKP-PK / ARFF [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Kontak resmi: PENDING_INTERNAL_CGK_SOURCE.',
    },
    {
      code: 'SYNTH-AG-ATS',
      label: 'Air Traffic Services / ATC [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Kontak resmi: PENDING_INTERNAL_CGK_SOURCE.',
    },
    {
      code: 'SYNTH-AG-MEDICAL',
      label: 'Layanan Medis / Triase [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Daftar RS rujukan: PENDING_INTERNAL_CGK_SOURCE.',
    },
  ],
  roles: [
    {
      code: 'SYNTH-ROLE-CONTROLLER',
      label: 'Pengendali Latihan (Exercise Controller) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'Konsep fungsi pengendali latihan (ICAO Doc 9137 Part 7).',
    },
    {
      code: 'SYNTH-ROLE-EVALUATOR',
      label: 'Evaluator / Observer [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'Konsep observasi & evaluasi objektif (ICAO Doc 9137 Part 7).',
    },
    {
      code: 'SYNTH-ROLE-PLAYER',
      label: 'Peserta Latihan (Player) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Peran peserta simulasi generik.',
    },
  ],
  resources: [
    {
      code: 'SYNTH-RES-RFF-UNIT',
      label: 'Kendaraan ARFF Utama (Generik) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Jumlah armada resmi: PENDING_INTERNAL_CGK_SOURCE.',
    },
    {
      code: 'SYNTH-RES-COMMS',
      label: 'Saluran Komunikasi Simulasi [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Wajib terpisah dari saluran operasional darurat nyata.',
    },
  ],
  objectives: [
    {
      code: 'SYNTH-OBJ-NOTIF',
      label: 'Alur Notifikasi & Aktivasi Awal [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'Selaras prinsip koordinasi & komunikasi ICAO Doc 9137 Part 7.',
    },
    {
      code: 'SYNTH-OBJ-RFF-COORD',
      label: 'Koordinasi Respons & Evaluasi Waktu Tanggap [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'ICAO Annex 14 Vol I 9.1.13 & 9.2.27–9.2.28 (referensi rekomendasi).',
    },
  ],
  evaluationCriteria: [
    {
      code: 'SYNTH-CRIT-NOTIF',
      label: 'Ketepatan Informasi Notifikasi Awal [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      note: 'Kriteria spesifik menunggu SOP CGK.',
    },
    {
      code: 'SYNTH-CRIT-RFF-TIME',
      label: 'Pencatatan Waktu Tanggap RFF (Manual) [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'VERIFIED_PUBLIC_STANDARD',
      note: 'ICAO Annex 14 Vol I 9.2.27/9.2.28: ≤2 mnt runway, ≤3 mnt movement area lain (kondisi optimum).',
    },
  ],
  classifications: [
    {
      code: 'SYNTH-CLS-STD-TTX',
      label: 'Klasifikasi Latihan Diskusi Standar [SYNTHETIC]',
      confidentialityLevel: 'L2_INTERNAL',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      complexityLevel: 'basic',
      requiresExecutiveApproval: false,
      allowedExerciseTypeCodes: ['EXTYPE-TABLETOP', 'EXTYPE-DRILL-RUTIN'],
      note: 'Skenario internal dasar non-sensitif.',
    },
    {
      code: 'SYNTH-CLS-RESTRICTED',
      label: 'Klasifikasi Kompleks / Terbatas [SYNTHETIC]',
      confidentialityLevel: 'L3_RESTRICTED',
      sourceVerificationStatus: 'SYNTHETIC_PLACEHOLDER',
      complexityLevel: 'advanced',
      requiresExecutiveApproval: true,
      allowedExerciseTypeCodes: ['EXTYPE-FULL-SCALE', 'EXTYPE-PARTIAL', 'EXTYPE-TABLETOP'],
      note: 'Memerlukan akses L3_RESTRICTED dan persetujuan pimpinan.',
    },
  ],
};

const SEED_TIME = '2026-12-28T00:00:00.000Z';

export function buildSyntheticScenarioSeeds(): AepScenarioVersionRecord[] {
  return [
    {
      scenarioId: 'aep_scn_seed_ttx_v1',
      versionGroupId: 'aep_grp_ttx_notif',
      versionNumber: 1,
      draftRevision: 1,
      parentScenarioId: null,
      supersedesScenarioId: null,
      changeSummary: 'Rilis sintetis awal untuk latihan diskusi koordinasi notifikasi.',
      scenarioCode: 'SCN-SYNTH-TTX-01',
      title: 'Simulasi Tabletop Alur Notifikasi Awal [SYNTHETIC]',
      summary:
        'Latihan diskusi tanpa mobilisasi fisik untuk menguji kejelasan informasi notifikasi awal antar fungsi generik ARFF, ATS, dan Medis.',
      exerciseTypeCode: 'EXTYPE-TABLETOP',
      classificationCode: 'SYNTH-CLS-STD-TTX',
      objectiveCodes: ['SYNTH-OBJ-NOTIF'],
      sourceReferences: [
        {
          refCode: 'ICAO-DOC-9137-P7',
          title: 'ICAO Doc 9137 Part 7 — Tabletop Exercise',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          citationNote: 'Konsep diskusi koordinasi dan alur komunikasi tanpa mobilisasi penuh.',
        },
        {
          refCode: 'CGK-AEP-INTERNAL',
          title: 'AEP Bandara Soekarno-Hatta (CGK/WIII)',
          verificationStatus: 'PENDING_INTERNAL_CGK_SOURCE',
          citationNote: 'Edisi resmi, nomor kontak, dan grid map belum tersedia di repositori.',
        },
      ],
      emergencyCategoryCode: 'CAT-AIRCRAFT',
      alertPhase: 'full_emergency',
      aircraftReferenceCode: 'SYNTH-AC-NARROW',
      syntheticHazardNotes: 'Asumsi bahaya generik bahan bakar aviasi (tanpa spesifikasi armada CGK nyata).',
      locationCode: 'SYNTH-LOC-TTX-ROOM',
      simulatedDateLabel: 'Tanggal Latihan Sintetis (H+0)',
      simulatedLocalTime: '09:00',
      timeOfDay: 'day',
      weatherCondition: 'clear_optimum',
      visibilityNote: 'Optimum sintetis (placeholder non-operasional).',
      windNote: 'Tenang sintetis (placeholder non-operasional).',
      initialConditions:
        'Peserta berada di ruang simulasi. Seluruh saluran komunikasi menggunakan kanal simulasi terpisah dari operasional nyata.',
      chronology: [
        {
          stepId: 'step_ttx_01',
          sequenceNo: 1,
          offsetMinutes: 0,
          phase: 'notifikasi',
          title: 'Sinyal Peringatan Simulasi Diterima',
          description: 'Pengendali membacakan pesan awal indikasi gangguan pada pesawat lorong tunggal generik.',
          responsibleRoleCode: 'SYNTH-ROLE-CONTROLLER',
          expectedCoordinationNote: 'Catat waktu mulai simulasi dan informasi inti kejadian.',
        },
        {
          stepId: 'step_ttx_02',
          sequenceNo: 2,
          offsetMinutes: 10,
          phase: 'aktivasi',
          title: 'Konfirmasi Fase Siaga & Daftar Unit',
          description: 'Peserta mendiskusikan penetapan fase siaga dan urutan notifikasi unit internal/eksternal generik.',
          responsibleRoleCode: 'SYNTH-ROLE-PLAYER',
          expectedCoordinationNote: 'Rujuk alur AEP/SOP resmi ketika dokumen internal tersedia.',
        },
        {
          stepId: 'step_ttx_03',
          sequenceNo: 3,
          offsetMinutes: 30,
          phase: 'koordinasi',
          title: 'Sinkronisasi Informasi Lintas Instansi',
          description: 'Diskusi pertukaran data antara fungsi ARFF, ATS, dan Medis tanpa mobilisasi fisik.',
          responsibleRoleCode: 'SYNTH-ROLE-PLAYER',
          expectedCoordinationNote: 'Identifikasi potensi kesenjangan informasi dan terminologi.',
        },
        {
          stepId: 'step_ttx_04',
          sequenceNo: 4,
          offsetMinutes: 55,
          phase: 'evaluasi_penutupan',
          title: 'Debriefing Singkat & Pencatatan Temuan',
          description: 'Evaluator merangkum pengamatan faktual untuk bahan penyusunan perbaikan.',
          responsibleRoleCode: 'SYNTH-ROLE-EVALUATOR',
          expectedCoordinationNote: 'Gunakan bukti pengamatan nyata selama sesi diskusi.',
        },
      ],
      agencyAssignments: [
        {
          agencyCode: 'SYNTH-AG-ARFF',
          participationRole: 'lead',
          responsibilityNote: 'Memimpin diskusi urutan respons awal dan keselamatan personel.',
        },
        {
          agencyCode: 'SYNTH-AG-ATS',
          participationRole: 'coordination',
          responsibilityNote: 'Menyampaikan konteks notifikasi dan pembatasan area pergerakan generik.',
        },
        {
          agencyCode: 'SYNTH-AG-MEDICAL',
          participationRole: 'supporting',
          responsibilityNote: 'Meninjau kesiapan koordinasi triase (tanpa data RS rujukan nyata).',
        },
      ],
      personnelRequirements: [
        {
          exerciseRoleCode: 'SYNTH-ROLE-CONTROLLER',
          syntheticHeadcount: null,
          assignmentNote: 'PENDING_INTERNAL_CGK_SOURCE — jumlah personel aktual menunggu rencana latihan resmi.',
        },
        {
          exerciseRoleCode: 'SYNTH-ROLE-PLAYER',
          syntheticHeadcount: null,
          assignmentNote: 'Perwakilan fungsi koordinasi sintetis.',
        },
        {
          exerciseRoleCode: 'SYNTH-ROLE-EVALUATOR',
          syntheticHeadcount: null,
          assignmentNote: 'Pengamat objektif independen dari peserta.',
        },
      ],
      resourceRequirements: [
        {
          resourceCode: 'SYNTH-RES-COMMS',
          syntheticQuantityLabel: '1 kanal simulasi (placeholder)',
          readinessConstraint: 'Wajib terpisah dari frekuensi operasional darurat CGK.',
        },
      ],
      durationMinutes: 60,
      complexityLevel: 'basic',
      evaluationCriteriaCodes: ['SYNTH-CRIT-NOTIF'],
      manualResponseBenchmarkNote: null,
      safetyBoundariesNote: 'Tidak ada mobilisasi fisik maupun aktivasi notifikasi darurat nyata.',
      airportCode: 'CGK',
      confidentialityLevel: 'L2_INTERNAL',
      requiresExecutiveApproval: false,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      aiMode: 'DISABLED_SYNTHETIC_MANUAL',
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
      status: 'approved',
      snapshotSha256: null,
      createdByUid: 'system_seed_maker',
      createdByName: 'Synthetic Baseline Maker',
      submittedByUid: 'system_seed_maker',
      submittedAt: SEED_TIME,
      reviewedByUid: 'system_seed_reviewer',
      reviewedByName: 'Synthetic Baseline Reviewer',
      reviewedAt: SEED_TIME,
      reviewComment: 'Seed sintetis disetujui untuk pratinjau non-produksi Increment 02.',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: SEED_TIME,
      updatedAt: SEED_TIME,
    },
    {
      scenarioId: 'aep_scn_seed_partial_v1',
      versionGroupId: 'aep_grp_partial_rff',
      versionNumber: 1,
      draftRevision: 1,
      parentScenarioId: null,
      supersedesScenarioId: null,
      changeSummary: 'Draf sintetis latihan sebagian untuk tinjauan koordinasi respons dan pencatatan waktu manual.',
      scenarioCode: 'SCN-SYNTH-PARTIAL-01',
      title: 'Draf Partial Exercise Koordinasi Respons [SYNTHETIC]',
      summary:
        'Draf skenario non-produksi untuk menguji kelengkapan elemen lokasi generik, sumber daya sintetis, dan pencatatan waktu tanggap manual oleh evaluator.',
      exerciseTypeCode: 'EXTYPE-PARTIAL',
      classificationCode: 'SYNTH-CLS-RESTRICTED',
      objectiveCodes: ['SYNTH-OBJ-RFF-COORD'],
      sourceReferences: [
        {
          refCode: 'ICAO-ANNEX-14-9.1.13',
          title: 'ICAO Annex 14 Vol I Standard 9.1.13 & Rec. 9.2.27–9.2.28',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          citationNote: 'Referensi rekomendasi waktu tanggap kondisi optimum (≤2 mnt runway / ≤3 mnt movement area lain).',
        },
        {
          refCode: 'PM-95-2021',
          title: 'PM Perhubungan No. PM 95 Tahun 2021 (CASR Part 139)',
          verificationStatus: 'VERIFIED_PUBLIC_STANDARD',
          citationNote: 'Status Berlaku (JDIH BPK); menggantikan PM 83 Tahun 2017.',
        },
      ],
      emergencyCategoryCode: 'CAT-AIRCRAFT',
      alertPhase: 'aircraft_accident',
      aircraftReferenceCode: 'SYNTH-AC-WIDE',
      syntheticHazardNotes: 'Placeholder bahaya generik pesawat berbadan lebar (bukan data resmi armada CGK).',
      locationCode: 'SYNTH-LOC-MOVEMENT-AREA',
      simulatedDateLabel: 'Tanggal Latihan Sintetis (H+30)',
      simulatedLocalTime: '20:30',
      timeOfDay: 'night',
      weatherCondition: 'rain_wet_surface',
      visibilityNote: 'Basah malam sintetis — penyesuaian kondisi lapangan aktual wajib mengacu SOP CGK.',
      windNote: 'Placeholder sintetis.',
      initialConditions:
        'Draf perencanaan sebelum tinjauan keselamatan dan persetujuan pimpinan. Tidak untuk mobilisasi lapangan nyata.',
      chronology: [
        {
          stepId: 'step_prt_01',
          sequenceNo: 1,
          offsetMinutes: 0,
          phase: 'notifikasi',
          title: 'Pemberitahuan Simulasi Kejadian',
          description: 'Pengendali memicu skenario sintetis untuk unit uji terpilih.',
          responsibleRoleCode: 'SYNTH-ROLE-CONTROLLER',
          expectedCoordinationNote: 'Konfirmasi batas aman dan pemisahan operasi nyata.',
        },
        {
          stepId: 'step_prt_02',
          sequenceNo: 2,
          offsetMinutes: 5,
          phase: 'mobilisasi',
          title: 'Pencatatan Waktu Respons (Manual)',
          description: 'Evaluator mencatat pengukuran waktu faktual secara manual bila sesi dilakukan.',
          responsibleRoleCode: 'SYNTH-ROLE-EVALUATOR',
          expectedCoordinationNote: 'Tanpa estimasi AI atau angka yang difabrikasi.',
        },
        {
          stepId: 'step_prt_03',
          sequenceNo: 3,
          offsetMinutes: 45,
          phase: 'stabilisasi',
          title: 'Koordinasi Stabilisasi & Serah Terima',
          description: 'Simulasi alur serah terima informasi lintas unit uji.',
          responsibleRoleCode: 'SYNTH-ROLE-PLAYER',
          expectedCoordinationNote: 'Catat area perbaikan untuk siklus evaluasi berikutnya.',
        },
      ],
      agencyAssignments: [
        {
          agencyCode: 'SYNTH-AG-ARFF',
          participationRole: 'lead',
          responsibilityNote: 'Koordinasi unit uji utama (placeholder sintetis).',
        },
        {
          agencyCode: 'SYNTH-AG-MEDICAL',
          participationRole: 'supporting',
          responsibilityNote: 'Pendampingan skenario triase generik.',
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
          resourceCode: 'SYNTH-RES-RFF-UNIT',
          syntheticQuantityLabel: 'PENDING_INTERNAL_CGK_SOURCE',
          readinessConstraint: 'Dilarang mengurangi kesiapan operasional darurat nyata.',
        },
        {
          resourceCode: 'SYNTH-RES-COMMS',
          syntheticQuantityLabel: 'Kanal simulasi terpisah',
          readinessConstraint: 'Pisahkan dari komunikasi operasional bandara.',
        },
      ],
      durationMinutes: 90,
      complexityLevel: 'advanced',
      evaluationCriteriaCodes: ['SYNTH-CRIT-RFF-TIME'],
      manualResponseBenchmarkNote:
        'Referensi rekomendasi ICAO Annex 14 Vol I 9.2.27/9.2.28 (≤2 mnt runway, ≤3 mnt movement area lain pada kondisi optimum) — bukan klaim kinerja CGK.',
      safetyBoundariesNote: 'Wajib persetujuan pimpinan dan tinjauan keselamatan sebelum dijadwalkan.',
      airportCode: 'CGK',
      confidentialityLevel: 'L3_RESTRICTED',
      requiresExecutiveApproval: true,
      dataOrigin: 'SYNTHETIC',
      isOfficialCgkData: false,
      aiMode: 'DISABLED_SYNTHETIC_MANUAL',
      syntheticBanner: AEP_SYNTHETIC_BANNER,
      aiNotice: AEP_SCENARIO_AI_DISABLED_NOTICE,
      status: 'in_review',
      snapshotSha256: null,
      createdByUid: 'system_seed_maker',
      createdByName: 'Synthetic Baseline Maker',
      submittedByUid: 'system_seed_maker',
      submittedAt: SEED_TIME,
      reviewedByUid: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewComment: '',
      archivedByUid: null,
      archivedAt: null,
      archiveReason: '',
      createdAt: SEED_TIME,
      updatedAt: SEED_TIME,
    },
  ];
}
