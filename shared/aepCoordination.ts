/**
 * ARFF CORE — CR-AEP-001 Increment 06
 * Resource & Agency Coordination Contracts, Pure Gap/Hierarchy Validators,
 * Seed Synthetic Payload, & Granular Backward-Compatible RBAC.
 *
 * Browser-safe (zero Node imports).
 * Non-Production · SYNTHETIC — EXERCISE ONLY · Zero Real Dispatch/Mobilization · USD 0.
 * Zero fabricated official CGK fleet counts, personnel headcounts, capacities, or frequencies.
 * Does NOT mutate AUTH-FREEZE V1.0, CR-002F Baseline V1.0, or Increment 01–05 files.
 */
import type { AuthenticatedPrincipal, Permission, RoleCode } from './types.ts';
import type { ConfidentialityLevel } from './documentTaxonomy.ts';
import { getRolePermissions, hasPermission, isValidRole } from './rbac.ts';
import {
  AEP_SYNTHETIC_BANNER,
  isRestrictedMasterConfidentiality,
  type AepDataOrigin,
} from './aepMasterData.ts';
import type { AepInjectChannel } from './aepScenarioGenerator.ts';
import type { AepTtxCoordinationStatus } from './aepTabletopSim.ts';

export { AEP_SYNTHETIC_BANNER };

export const AEP_COORD_SCHEMA_VERSION = 'cr-aep-coord-v1.0';

export const AEP_COORD_DISCLAIMER =
  'SYNTHETIC — EXERCISE ONLY · KOORDINASI LATIHAN (BUKAN DISPATCH / MOBILISASI NYATA)';

export const AEP_COORD_DATA_HONESTY_NOTICE =
  'Tidak memuat jumlah armada, personel, kapasitas, atau kontak resmi CGK. Seluruh ketersediaan bersifat simulasi.';

export type AepCoordPlanStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AepAgencyParticipationRole = 'lead' | 'supporting' | 'coordination' | 'observer';

export type AepResourceAvailabilityStatus =
  | 'available_sim'
  | 'limited_sim'
  | 'unavailable_sim'
  | 'pending_verification_sim';

export type AepRaciCode = 'R' | 'A' | 'C' | 'I';

export type AepCoordGapCategory =
  | 'resource_unavailable'
  | 'resource_limited'
  | 'resource_unverified'
  | 'raci_missing_accountable'
  | 'raci_missing_responsible'
  | 'command_orphan_node'
  | 'command_cycle'
  | 'agency_missing_comms';

export type AepCoordGapSeverity = 'info' | 'warning' | 'blocking';

export interface AepCoordAgencyAssignment {
  readonly assignmentId: string;
  readonly agencyCode: string;
  readonly agencyLabel: string;
  readonly participationRole: AepAgencyParticipationRole;
  readonly leadRoleCode: string;
  readonly responsibilitySummary: string;
  readonly dataOrigin: AepDataOrigin;
}

export interface AepCoordResourceAssignment {
  readonly resourceAssignId: string;
  readonly resourceCode: string;
  readonly resourceLabel: string;
  readonly agencyCode: string;
  readonly availabilityStatus: AepResourceAvailabilityStatus;
  readonly requirementLabel: string;
  readonly simulatedAllocationNote: string;
  readonly isSimulatedOnly: true;
  readonly isOperationalMobilization: false;
}

export interface AepCoordCommandNode {
  readonly nodeId: string;
  readonly positionTitle: string;
  readonly agencyCode: string;
  readonly roleCode: string;
  readonly reportsToNodeId: string | null;
  readonly authorityScopeNote: string;
  readonly isExerciseOnly: true;
}

export interface AepCoordRaciEntry {
  readonly entryId: string;
  readonly activityCode: string;
  readonly activityTitle: string;
  readonly agencyCode: string;
  readonly raciCode: AepRaciCode;
  readonly note: string;
}

export interface AepCoordCommMatrixRow {
  readonly rowId: string;
  readonly fromAgencyCode: string;
  readonly toAgencyCode: string;
  readonly primaryChannel: AepInjectChannel;
  readonly backupChannel: AepInjectChannel;
  readonly cadenceNote: string;
  readonly escalationRoleCode: string;
  readonly contactReferenceLabel: string;
  readonly isSimulatedOnly: true;
}

export interface AepCoordLogEntry {
  readonly logId: string;
  readonly eventId: string | null;
  readonly sourceTtxCoordId: string | null;
  readonly fromAgencyCode: string;
  readonly toAgencyCode: string;
  readonly channel: AepInjectChannel;
  readonly messageSummary: string;
  readonly coordinationStatus: AepTtxCoordinationStatus;
  readonly recordedByUid: string;
  readonly recordedByName: string;
  readonly acknowledgedByUid: string | null;
  readonly acknowledgedByName: string | null;
  readonly acknowledgedAt: string | null;
  readonly recordedAt: string;
  readonly isSimulatedChannel: true;
}

export interface AepCoordGapItem {
  readonly gapId: string;
  readonly category: AepCoordGapCategory;
  readonly severity: AepCoordGapSeverity;
  readonly refId: string;
  readonly title: string;
  readonly detail: string;
  readonly recommendedReviewNote: string;
}

export interface AepCoordPlanPayload {
  readonly planCode: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceScenarioId: string | null;
  readonly sourceScenarioCode: string | null;
  readonly sourceMselId: string | null;
  readonly sourceMselCode: string | null;
  readonly sourceTtxSessionId: string | null;
  readonly sourceTtxSessionCode: string | null;
  readonly agencyAssignments: readonly AepCoordAgencyAssignment[];
  readonly resourceAssignments: readonly AepCoordResourceAssignment[];
  readonly commandNodes: readonly AepCoordCommandNode[];
  readonly raciMatrix: readonly AepCoordRaciEntry[];
  readonly commMatrix: readonly AepCoordCommMatrixRow[];
}

export interface AepCoordPlanRecord {
  readonly planId: string;
  readonly planCode: string;
  readonly schemaVersion: typeof AEP_COORD_SCHEMA_VERSION;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly airportCode: string;
  readonly confidentialityLevel: ConfidentialityLevel;
  readonly requiresExecutiveApproval: boolean;
  readonly dataOrigin: AepDataOrigin;
  readonly isOfficialCgkData: false;
  readonly liveDispatchConnected: false;
  readonly realMobilizationEnabled: false;
  readonly externalCommsConnected: false;
  readonly officialCgkCapacityClaimed: false;
  readonly syntheticBanner: string;
  readonly disclaimer: string;
  readonly dataHonestyNotice: string;
  readonly status: AepCoordPlanStatus;
  readonly payload: AepCoordPlanPayload;
  readonly coordinationLog: readonly AepCoordLogEntry[];
  readonly detectedGaps: readonly AepCoordGapItem[];
  readonly snapshotSha256: string;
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

export const AEP_COORD_STATUS_LABELS: Record<AepCoordPlanStatus, string> = {
  draft: 'Draf Rencana',
  in_review: 'Dalam Tinjauan Manusia',
  approved: 'Disetujui (Terkunci)',
  rejected: 'Ditolak',
  archived: 'Diarsipkan',
};

export const AEP_AVAILABILITY_LABELS: Record<AepResourceAvailabilityStatus, string> = {
  available_sim: 'Tersedia (Simulasi)',
  limited_sim: 'Terbatas (Simulasi)',
  unavailable_sim: 'Tidak Tersedia (Simulasi)',
  pending_verification_sim: 'Menunggu Sumber Resmi',
};

export const AEP_PARTICIPATION_ROLE_LABELS: Record<AepAgencyParticipationRole, string> = {
  lead: 'Instansi Utama (Lead)',
  supporting: 'Pendukung (Supporting)',
  coordination: 'Koordinasi',
  observer: 'Pengamat',
};

export const AEP_RACI_LABELS: Record<AepRaciCode, string> = {
  R: 'Responsible',
  A: 'Accountable',
  C: 'Consulted',
  I: 'Informed',
};

export const AEP_GAP_CATEGORY_LABELS: Record<AepCoordGapCategory, string> = {
  resource_unavailable: 'Sumber Daya Tidak Tersedia (Simulasi)',
  resource_limited: 'Sumber Daya Terbatas (Simulasi)',
  resource_unverified: 'Menunggu Verifikasi Sumber CGK',
  raci_missing_accountable: 'RACI Tanpa Accountable (A)',
  raci_missing_responsible: 'RACI Tanpa Responsible (R)',
  command_orphan_node: 'Rantai Komando Terputus',
  command_cycle: 'Siklus Rantai Komando',
  agency_missing_comms: 'Instansi Tanpa Matriks Komunikasi',
};

export const AEP_COORD_STATUS_TRANSITIONS: Record<
  AepCoordPlanStatus,
  readonly AepCoordPlanStatus[]
> = {
  draft: ['in_review', 'archived'],
  in_review: ['approved', 'rejected'],
  approved: ['archived'],
  rejected: ['draft', 'in_review', 'archived'],
  archived: [],
};

export function canTransitionCoordStatus(
  from: AepCoordPlanStatus,
  to: AepCoordPlanStatus
): boolean {
  return (AEP_COORD_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function isRestrictedCoordConfidentiality(level: ConfidentialityLevel): boolean {
  return isRestrictedMasterConfidentiality(level);
}

// ============================================================================
// PURE DETERMINISTIC GAP & COMMAND HIERARCHY ANALYSIS (zero fabricated scores)
// ============================================================================

export function identifyCoordinationGaps(
  payload: Pick<
    AepCoordPlanPayload,
    'agencyAssignments' | 'resourceAssignments' | 'commandNodes' | 'raciMatrix' | 'commMatrix'
  >
): AepCoordGapItem[] {
  const gaps: AepCoordGapItem[] = [];

  // 1. Resource availability simulation gaps
  for (const res of payload.resourceAssignments) {
    if (res.availabilityStatus === 'unavailable_sim') {
      gaps.push({
        gapId: `gap_res_unavail_${res.resourceAssignId}`,
        category: 'resource_unavailable',
        severity: 'blocking',
        refId: res.resourceAssignId,
        title: `${res.resourceCode} (${res.agencyCode}) tidak tersedia dalam simulasi`,
        detail: `${res.resourceLabel} — ${res.simulatedAllocationNote || res.requirementLabel}`,
        recommendedReviewNote: 'Tinjau skenario alternatif simulasi atau penyesuaian kontingensi MSEL.',
      });
    } else if (res.availabilityStatus === 'limited_sim') {
      gaps.push({
        gapId: `gap_res_limit_${res.resourceAssignId}`,
        category: 'resource_limited',
        severity: 'warning',
        refId: res.resourceAssignId,
        title: `${res.resourceCode} (${res.agencyCode}) berstatus terbatas (simulasi)`,
        detail: `${res.resourceLabel} — ${res.simulatedAllocationNote || res.requirementLabel}`,
        recommendedReviewNote: 'Catat batasan simulasi sebagai bahan diskusi tabletop/AAR.',
      });
    } else if (res.availabilityStatus === 'pending_verification_sim') {
      gaps.push({
        gapId: `gap_res_pending_${res.resourceAssignId}`,
        category: 'resource_unverified',
        severity: 'info',
        refId: res.resourceAssignId,
        title: `${res.resourceCode} menunggu data sumber internal resmi`,
        detail: 'PENDING_INTERNAL_CGK_SOURCE — jangan mengasumsikan kapasitas atau jumlah armada nyata.',
        recommendedReviewNote: 'Lengkapi setelah dokumen resmi AEP/SOP CGK diotorisasi.',
      });
    }
  }

  // 2. Command structure hierarchy validation (orphans & cycles)
  const nodeMap = new Map(payload.commandNodes.map((n) => [n.nodeId, n]));
  for (const node of payload.commandNodes) {
    if (node.reportsToNodeId && !nodeMap.has(node.reportsToNodeId)) {
      gaps.push({
        gapId: `gap_cmd_orphan_${node.nodeId}`,
        category: 'command_orphan_node',
        severity: 'blocking',
        refId: node.nodeId,
        title: `Posisi "${node.positionTitle}" merujuk atasan tidak ditemukan`,
        detail: `reportsToNodeId "${node.reportsToNodeId}" tidak ada dalam struktur komando latihan.`,
        recommendedReviewNote: 'Perbaiki hubungan pelaporan pada Exercise Command Structure.',
      });
    }
  }
  const visitedState = new Map<string, 'visiting' | 'done'>();
  const detectCycle = (nodeId: string): boolean => {
    const state = visitedState.get(nodeId);
    if (state === 'visiting') return true;
    if (state === 'done') return false;
    visitedState.set(nodeId, 'visiting');
    const node = nodeMap.get(nodeId);
    if (node?.reportsToNodeId && nodeMap.has(node.reportsToNodeId)) {
      if (detectCycle(node.reportsToNodeId)) return true;
    }
    visitedState.set(nodeId, 'done');
    return false;
  };
  const cycledIds = new Set<string>();
  for (const node of payload.commandNodes) {
    visitedState.clear();
    if (detectCycle(node.nodeId) && !cycledIds.has(node.nodeId)) {
      cycledIds.add(node.nodeId);
      gaps.push({
        gapId: `gap_cmd_cycle_${node.nodeId}`,
        category: 'command_cycle',
        severity: 'blocking',
        refId: node.nodeId,
        title: `Siklus rantai komando terdeteksi pada "${node.positionTitle}"`,
        detail: 'Struktur komando latihan wajib berupa hierarki asiklik (tanpa lingkaran pelaporan).',
        recommendedReviewNote: 'Hapus relasi pelaporan melingkar sebelum mengajukan tinjauan.',
      });
    }
  }

  // 3. RACI completeness per activityCode
  const byActivity = new Map<string, { title: string; codes: Set<AepRaciCode> }>();
  for (const entry of payload.raciMatrix) {
    const cur = byActivity.get(entry.activityCode) ?? {
      title: entry.activityTitle,
      codes: new Set<AepRaciCode>(),
    };
    cur.codes.add(entry.raciCode);
    byActivity.set(entry.activityCode, cur);
  }
  for (const [actCode, info] of byActivity.entries()) {
    if (!info.codes.has('A')) {
      gaps.push({
        gapId: `gap_raci_a_${actCode}`,
        category: 'raci_missing_accountable',
        severity: 'blocking',
        refId: actCode,
        title: `Aktivitas "${info.title}" belum memiliki peran Accountable (A)`,
        detail: `Kode aktivitas ${actCode} belum menetapkan satu penanggung jawab keputusan latihan.`,
        recommendedReviewNote: 'Tetapkan instansi pemegang peran A dalam Roles & Responsibilities Matrix.',
      });
    }
    if (!info.codes.has('R')) {
      gaps.push({
        gapId: `gap_raci_r_${actCode}`,
        category: 'raci_missing_responsible',
        severity: 'warning',
        refId: actCode,
        title: `Aktivitas "${info.title}" belum memiliki peran Responsible (R)`,
        detail: `Kode aktivitas ${actCode} belum memiliki pelaksana tugas simulasi.`,
        recommendedReviewNote: 'Tetapkan minimal satu instansi dengan peran R.',
      });
    }
  }

  // 4. Agencies missing from Communication & Coordination Matrix
  const commAgencies = new Set<string>();
  for (const row of payload.commMatrix) {
    commAgencies.add(row.fromAgencyCode);
    commAgencies.add(row.toAgencyCode);
  }
  for (const ag of payload.agencyAssignments) {
    if (!commAgencies.has(ag.agencyCode)) {
      gaps.push({
        gapId: `gap_comm_missing_${ag.agencyCode}`,
        category: 'agency_missing_comms',
        severity: 'warning',
        refId: ag.agencyCode,
        title: `Instansi ${ag.agencyCode} belum tercatat di matriks komunikasi`,
        detail: `${ag.agencyLabel} ditugaskan pada latihan namun belum memiliki jalur komunikasi simulasi.`,
        recommendedReviewNote: 'Tambahkan baris saluran simulasi (bukan frekuensi operasional nyata).',
      });
    }
  }

  return gaps;
}

// ============================================================================
// DETERMINISTIC SYNTHETIC SEED PAYLOAD (exact Inc. 01 codes, zero CGK data)
// ============================================================================

export function buildSyntheticSeedCoordPayload(): AepCoordPlanPayload {
  return {
    planCode: 'COORD-SYNTH-TTX-01',
    title: 'Rencana Koordinasi & Sumber Daya Simulasi Tabletop [SYNTHETIC]',
    summary:
      'Struktur komando latihan, penugasan instansi, ketersediaan sumber daya simulasi, matriks RACI, dan jalur komunikasi sintetis tanpa data operasional resmi CGK.',
    sourceScenarioId: 'aep_scn_seed_ttx_v1',
    sourceScenarioCode: 'SCN-SYNTH-TTX-01',
    sourceMselId: null,
    sourceMselCode: 'MSEL-SYNTH-TTX-01',
    sourceTtxSessionId: null,
    sourceTtxSessionCode: null,
    agencyAssignments: [
      {
        assignmentId: 'ag_asgn_arff',
        agencyCode: 'SYNTH-AG-ARFF',
        agencyLabel: 'Unit PKP-PK / ARFF [SYNTHETIC]',
        participationRole: 'lead',
        leadRoleCode: 'SYNTH-ROLE-CONTROLLER',
        responsibilitySummary: 'Koordinasi utama skenario diskusi keselamatan dan alur respons awal (simulasi).',
        dataOrigin: 'SYNTHETIC',
      },
      {
        assignmentId: 'ag_asgn_ats',
        agencyCode: 'SYNTH-AG-ATS',
        agencyLabel: 'Air Traffic Services / ATC [SYNTHETIC]',
        participationRole: 'coordination',
        leadRoleCode: 'SYNTH-ROLE-PLAYER',
        responsibilitySummary: 'Penyampaian informasi simulasi kondisi pergerakan dan notifikasi awal.',
        dataOrigin: 'SYNTHETIC',
      },
      {
        assignmentId: 'ag_asgn_med',
        agencyCode: 'SYNTH-AG-MEDICAL',
        agencyLabel: 'Layanan Medis / Triase [SYNTHETIC]',
        participationRole: 'supporting',
        leadRoleCode: 'SYNTH-ROLE-PLAYER',
        responsibilitySummary: 'Pembahasan koordinasi triase generik (tanpa data rumah sakit rujukan resmi).',
        dataOrigin: 'SYNTHETIC',
      },
    ],
    resourceAssignments: [
      {
        resourceAssignId: 'res_asgn_comms',
        resourceCode: 'SYNTH-RES-COMMS',
        resourceLabel: 'Saluran Komunikasi Simulasi [SYNTHETIC]',
        agencyCode: 'SYNTH-AG-ARFF',
        availabilityStatus: 'available_sim',
        requirementLabel: 'Kanal diskusi terpisah (placeholder)',
        simulatedAllocationNote: 'Terpisah dari frekuensi operasional darurat nyata.',
        isSimulatedOnly: true,
        isOperationalMobilization: false,
      },
      {
        resourceAssignId: 'res_asgn_rff',
        resourceCode: 'SYNTH-RES-RFF-UNIT',
        resourceLabel: 'Kendaraan ARFF Utama (Generik) [SYNTHETIC]',
        agencyCode: 'SYNTH-AG-ARFF',
        availabilityStatus: 'pending_verification_sim',
        requirementLabel: 'PENDING_INTERNAL_CGK_SOURCE',
        simulatedAllocationNote: 'Jumlah armada & kapasitas resmi menunggu dokumen AEP/SOP CGK.',
        isSimulatedOnly: true,
        isOperationalMobilization: false,
      },
    ],
    commandNodes: [
      {
        nodeId: 'cmd_dir',
        positionTitle: 'Exercise Director (Simulasi)',
        agencyCode: 'SYNTH-AG-ARFF',
        roleCode: 'SYNTH-ROLE-CONTROLLER',
        reportsToNodeId: null,
        authorityScopeNote: 'Pengendali keseluruhan sesi latihan sintetis (bukan komando insiden nyata).',
        isExerciseOnly: true,
      },
      {
        nodeId: 'cmd_ats',
        positionTitle: 'Koordinator Simulasi ATS',
        agencyCode: 'SYNTH-AG-ATS',
        roleCode: 'SYNTH-ROLE-PLAYER',
        reportsToNodeId: 'cmd_dir',
        authorityScopeNote: 'Menyampaikan update simulasi jalur notifikasi lalu lintas udara.',
        isExerciseOnly: true,
      },
      {
        nodeId: 'cmd_med',
        positionTitle: 'Koordinator Simulasi Medis',
        agencyCode: 'SYNTH-AG-MEDICAL',
        roleCode: 'SYNTH-ROLE-PLAYER',
        reportsToNodeId: 'cmd_dir',
        authorityScopeNote: 'Diskusi kesiapan triase dan koordinasi lintas unit (simulasi).',
        isExerciseOnly: true,
      },
    ],
    raciMatrix: [
      {
        entryId: 'raci_01',
        activityCode: 'ACT-NOTIF-AWAL',
        activityTitle: 'Notifikasi Awal & Konfirmasi Fase Siaga (Simulasi)',
        agencyCode: 'SYNTH-AG-ARFF',
        raciCode: 'A',
        note: 'Penanggung jawab keutuhan alur notifikasi latihan.',
      },
      {
        entryId: 'raci_02',
        activityCode: 'ACT-NOTIF-AWAL',
        activityTitle: 'Notifikasi Awal & Konfirmasi Fase Siaga (Simulasi)',
        agencyCode: 'SYNTH-AG-ATS',
        raciCode: 'R',
        note: 'Pengirim pesan notifikasi simulasi awal.',
      },
      {
        entryId: 'raci_03',
        activityCode: 'ACT-NOTIF-AWAL',
        activityTitle: 'Notifikasi Awal & Konfirmasi Fase Siaga (Simulasi)',
        agencyCode: 'SYNTH-AG-MEDICAL',
        raciCode: 'I',
        note: 'Menerima pembaruan status fase siaga latihan.',
      },
      {
        entryId: 'raci_04',
        activityCode: 'ACT-KOORD-MED',
        activityTitle: 'Koordinasi Dukungan Medis & Triase (Simulasi)',
        agencyCode: 'SYNTH-AG-ARFF',
        raciCode: 'C',
        note: 'Memberi masukan akses dan keselamatan lokasi simulasi.',
      },
      {
        entryId: 'raci_05',
        activityCode: 'ACT-KOORD-MED',
        activityTitle: 'Koordinasi Dukungan Medis & Triase (Simulasi)',
        agencyCode: 'SYNTH-AG-MEDICAL',
        raciCode: 'R',
        note: 'Menjelaskan alur koordinasi triase generik.',
      },
    ],
    commMatrix: [
      {
        rowId: 'comm_01',
        fromAgencyCode: 'SYNTH-AG-ATS',
        toAgencyCode: 'SYNTH-AG-ARFF',
        primaryChannel: 'radio_simulasi',
        backupChannel: 'telepon_simulasi',
        cadenceNote: 'Notifikasi awal dan pembaruan fase (simulasi).',
        escalationRoleCode: 'SYNTH-ROLE-CONTROLLER',
        contactReferenceLabel: 'PENDING_INTERNAL_CGK_SOURCE',
        isSimulatedOnly: true,
      },
      {
        rowId: 'comm_02',
        fromAgencyCode: 'SYNTH-AG-ARFF',
        toAgencyCode: 'SYNTH-AG-MEDICAL',
        primaryChannel: 'verbal_ttx',
        backupChannel: 'tertulis_simulasi',
        cadenceNote: 'Sinkronisasi situasi setiap pergantian fase diskusi.',
        escalationRoleCode: 'SYNTH-ROLE-CONTROLLER',
        contactReferenceLabel: 'PENDING_INTERNAL_CGK_SOURCE',
        isSimulatedOnly: true,
      },
    ],
  };
}

// ============================================================================
// GRANULAR & BACKWARD-COMPATIBLE RBAC (ZERO MUTATION TO shared/rbac.ts)
// ============================================================================

export type AepCoordCapability =
  | 'aep.coord.read'
  | 'aep.coord.create'
  | 'aep.coord.edit'
  | 'aep.coord.log'
  | 'aep.coord.submit'
  | 'aep.coord.approve'
  | 'aep.coord.approve_executive'
  | 'aep.coord.archive'
  | 'aep.coord.restricted_read'
  | 'aep.coord.export';

interface AepCoordCapabilityRule {
  readonly basePermission: Permission;
  readonly allowedRoles: readonly RoleCode[];
  readonly description: string;
}

export const AEP_COORD_RBAC_MATRIX: Record<AepCoordCapability, AepCoordCapabilityRule> = {
  'aep.coord.read': {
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
    description: 'Baca rencana koordinasi & gap analysis non-terbatas.',
  },
  'aep.coord.create': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Buat draf rencana koordinasi sumber daya & instansi.',
  },
  'aep.coord.edit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ubah penugasan, struktur komando, RACI, dan matriks komunikasi pada draf.',
  },
  'aep.coord.log': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'operational_officer',
    ],
    description: 'Catat & konfirmasi entri log koordinasi antarinstansi simulasi.',
  },
  'aep.coord.submit': {
    basePermission: 'exercises.manage',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
    ],
    description: 'Ajukan rencana koordinasi ke antrean tinjauan manusia.',
  },
  'aep.coord.approve': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head', 'safety_risk_officer'],
    description: 'Setujui atau tolak rencana koordinasi (SoD wajib).',
  },
  'aep.coord.approve_executive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Persetujuan pimpinan untuk rencana berklasifikasi L3/L4.',
  },
  'aep.coord.archive': {
    basePermission: 'exercises.manage',
    allowedRoles: ['system_administrator', 'department_head'],
    description: 'Arsipkan rencana koordinasi (immutable).',
  },
  'aep.coord.restricted_read': {
    basePermission: 'documents.update',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'planning_budget_officer',
    ],
    description: 'Akses baca rencana koordinasi L3_RESTRICTED / L4_CONFIDENTIAL.',
  },
  'aep.coord.export': {
    basePermission: 'exercises.read',
    allowedRoles: [
      'system_administrator',
      'department_head',
      'arff_supervisor',
      'safety_risk_officer',
      'exercise_controller',
      'evaluator',
      'auditor',
    ],
    description: 'Ekspor CSV aman (formula-injection neutralized) dari matriks koordinasi & gap.',
  },
};

export function hasAepCoordCapability(
  principal: Pick<AuthenticatedPrincipal, 'role' | 'permissions'> | null | undefined,
  capability: AepCoordCapability
): boolean {
  if (!principal || !isValidRole(principal.role)) return false;
  const rule = AEP_COORD_RBAC_MATRIX[capability];
  if (!rule) return false;
  const canonicalPerms = getRolePermissions(principal.role);
  if (!hasPermission(canonicalPerms, rule.basePermission)) return false;
  if (!hasPermission(principal.permissions, rule.basePermission)) return false;
  return rule.allowedRoles.includes(principal.role);
}
