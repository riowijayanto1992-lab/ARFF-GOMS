import type { Permission, RoleCode, RoleDefinition } from './types.ts';

export const ALL_PERMISSIONS: { code: Permission; label: string; group: string }[] = [
  { code: 'dashboard.read', label: 'Akses Dasbor', group: 'Dasbor Utama' },
  { code: 'users.read', label: 'Lihat Pengguna', group: 'Manajemen Pengguna' },
  { code: 'users.create', label: 'Otorisasi Pengguna Baru', group: 'Manajemen Pengguna' },
  { code: 'users.update', label: 'Ubah Profil & Allowlist', group: 'Manajemen Pengguna' },
  { code: 'users.suspend', label: 'Aktifkan / Tangguhkan Akun', group: 'Manajemen Pengguna' },
  { code: 'roles.read', label: 'Lihat Matriks Peran', group: 'RBAC' },
  { code: 'roles.assign', label: 'Tetapkan Peran Pengguna', group: 'RBAC' },
  { code: 'audit.read', label: 'Lihat Jejak Audit', group: 'Jejak Audit' },
  { code: 'audit.export', label: 'Ekspor Jejak Audit', group: 'Jejak Audit' },
  { code: 'documents.read', label: 'Lihat & Unduh Dokumen', group: 'Manajemen Dokumen' },
  { code: 'documents.upload', label: 'Unggah Dokumen & Versi Baru', group: 'Manajemen Dokumen' },
  { code: 'documents.update', label: 'Ubah Metadata Dokumen', group: 'Manajemen Dokumen' },
  { code: 'documents.delete', label: 'Ajukan & Putuskan Penghapusan', group: 'Manajemen Dokumen' },
  { code: 'settings.read', label: 'Lihat Pengaturan Sistem', group: 'Pengaturan Sistem' },
  { code: 'settings.update', label: 'Ubah Pengaturan Sistem', group: 'Pengaturan Sistem' },
  { code: 'exercises.read', label: 'Lihat Skenario, Jadwal & Kehadiran', group: 'Latihan Darurat' },
  { code: 'exercises.manage', label: 'Kelola Skenario AEP & Jadwal Latihan', group: 'Latihan Darurat' },
  { code: 'exercises.attendance', label: 'Catat Kehadiran Personel', group: 'Latihan Darurat' },
];

/**
 * Rancangan awal 10 peran sesuai ARFF-GOMS-SRS-FRS-001 Tahap 1.
 * Status isDraftGovernance: true menandakan kewenangan final menunggu persetujuan organisasi.
 */
export const ROLE_DEFINITIONS: Record<RoleCode, RoleDefinition> = {
  system_administrator: {
    code: 'system_administrator',
    name: 'Administrator Sistem',
    description: 'Pengelola fondasi sistem, otorisasi pengguna, peran, konfigurasi, dan pengawasan audit.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'users.read',
      'users.create',
      'users.update',
      'users.suspend',
      'roles.read',
      'roles.assign',
      'audit.read',
      'audit.export',
      'documents.read',
      'documents.upload',
      'documents.update',
      'documents.delete',
      'settings.read',
      'settings.update',
      'exercises.read',
      'exercises.manage',
      'exercises.attendance',
    ],
  },
  department_head: {
    code: 'department_head',
    name: 'Kepala Departemen',
    description: 'Pimpinan divisi ARFF dengan akses tinjauan pengguna, dokumen, audit, dan keputusan penghapusan.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'users.read',
      'roles.read',
      'audit.read',
      'audit.export',
      'documents.read',
      'documents.upload',
      'documents.update',
      'documents.delete',
      'settings.read',
      'exercises.read',
      'exercises.manage',
      'exercises.attendance',
    ],
  },
  arff_supervisor: {
    code: 'arff_supervisor',
    name: 'Penyelia ARFF',
    description: 'Penyelia operasional lapangan dengan pengelolaan dokumen operasional dan tinjauan personel.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'users.read',
      'roles.read',
      'documents.read',
      'documents.upload',
      'documents.update',
      'settings.read',
      'exercises.read',
      'exercises.manage',
      'exercises.attendance',
    ],
  },
  operational_officer: {
    code: 'operational_officer',
    name: 'Petugas Operasional',
    description: 'Petugas operasional ARFF dengan akses dasbor serta baca/unggah dokumen kerja.',
    isDraftGovernance: true,
    permissions: ['dashboard.read', 'documents.read', 'documents.upload', 'exercises.read', 'exercises.attendance'],
  },
  safety_risk_officer: {
    code: 'safety_risk_officer',
    name: 'Petugas Keselamatan & Risiko',
    description: 'Petugas keselamatan dan manajemen risiko dengan akses dokumen, audit baca, dan dasbor.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'audit.read',
      'documents.read',
      'documents.upload',
      'documents.update',
      'exercises.read',
      'exercises.manage',
    ],
  },
  exercise_controller: {
    code: 'exercise_controller',
    name: 'Pengendali Latihan',
    description: 'Pengendali latihan darurat bandara dengan akses pengelolaan dokumen latihan.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'documents.read',
      'documents.upload',
      'documents.update',
      'exercises.read',
      'exercises.manage',
      'exercises.attendance',
    ],
  },
  evaluator: {
    code: 'evaluator',
    name: 'Evaluator',
    description: 'Evaluator latihan dan kesiapsiagaan dengan akses dokumen baca dan unggah bukti.',
    isDraftGovernance: true,
    permissions: ['dashboard.read', 'documents.read', 'documents.upload', 'exercises.read', 'exercises.attendance'],
  },
  planning_budget_officer: {
    code: 'planning_budget_officer',
    name: 'Petugas Perencanaan & Anggaran',
    description: 'Petugas perencanaan dan anggaran dengan pengelolaan dokumen perencanaan.',
    isDraftGovernance: true,
    permissions: ['dashboard.read', 'documents.read', 'documents.upload', 'documents.update', 'exercises.read'],
  },
  auditor: {
    code: 'auditor',
    name: 'Auditor',
    description: 'Auditor internal/eksternal dengan akses baca-saja ke pengguna, peran, jejak audit, dan dokumen.',
    isDraftGovernance: true,
    permissions: [
      'dashboard.read',
      'users.read',
      'roles.read',
      'audit.read',
      'audit.export',
      'documents.read',
      'settings.read',
      'exercises.read',
    ],
  },
  management_viewer: {
    code: 'management_viewer',
    name: 'Peninjau Manajemen',
    description: 'Akses baca-saja terbatas ke ringkasan dasbor dan dokumen referensi.',
    isDraftGovernance: true,
    permissions: ['dashboard.read', 'documents.read', 'exercises.read'],
  },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLE_DEFINITIONS);

export function isValidRole(value: unknown): value is RoleCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ROLE_DEFINITIONS, value);
}

export function getRolePermissions(role: RoleCode): Permission[] {
  return [...ROLE_DEFINITIONS[role].permissions];
}

export function getRoleName(role: RoleCode): string {
  return ROLE_DEFINITIONS[role].name;
}

export function hasPermission(permissions: readonly Permission[], required: Permission): boolean {
  return permissions.includes(required);
}

export function hasAnyPermission(
  permissions: readonly Permission[],
  required: readonly Permission[]
): boolean {
  return required.some((perm) => permissions.includes(perm));
}
