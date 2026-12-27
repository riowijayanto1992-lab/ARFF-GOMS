import { MAX_UPLOAD_FILE_BYTES } from '../shared/storagePolicy.ts';
import type { AirportIdentity, OperationalModule } from '../shared/types.ts';

export const PILOT_AIRPORT: AirportIdentity = {
  airportCode: 'CGK',
  airportName: 'Bandar Udara Internasional Soekarno-Hatta',
  icao: 'WIII',
  organization: 'PT Angkasa Pura Indonesia',
  division: 'Divisi ARFF / PKP-PK',
  systemName: 'ARFF CORE',
  systemFullName: 'Integrated Governance & Operational Management Platform',
  stage: 'Tahap 1 — Fondasi Sistem & Keamanan',
  active: true,
};

export const ACTIVE_AIRPORT_CODES: readonly string[] = [PILOT_AIRPORT.airportCode];

export const DEFAULT_MAX_UPLOAD_BYTES = MAX_UPLOAD_FILE_BYTES; // 50 * 1024 * 1024 bytes (CR-002A)

export const ALLOWED_EXTENSIONS: readonly string[] = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.txt',
  '.csv',
  '.docx',
  '.xlsx',
];

export const ALLOWED_MIME_TYPES: readonly string[] = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

export const EXTENSION_TO_MIMES: Record<string, readonly string[]> = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.txt': ['text/plain'],
  '.csv': ['text/csv', 'text/plain'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};

export const SYSTEM_MODULES: OperationalModule[] = [
  {
    code: 'DASBOR',
    route: '/dashboard',
    name: 'Dasbor Utama',
    category: 'core',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Identitas sistem, ruang lingkup bandara, status modul, notifikasi, dan aktivitas terbaru.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'LATIHAN',
    route: '/modules/exercise-management',
    name: 'Manajemen Latihan Darurat',
    category: 'operational',
    status: 'Available',
    stage: 'Tahap 2',
    summary: 'Pembuatan skenario AEP, penjadwalan latihan PKP-PK, dan pencatatan kehadiran personel.',
    requiredPermission: 'exercises.read',
  },
  {
    code: 'KESELAMATAN_RISIKO',
    route: '/modules/safety-risk-management',
    name: 'Keselamatan & Manajemen Risiko',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Identifikasi bahaya, penilaian risiko keselamatan (HIRA), dan pemantauan mitigasi.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'REGULASI_PUSTAKA',
    route: '/modules/regulatory-knowledge',
    name: 'Regulasi & Pustaka Pengetahuan',
    category: 'operational',
    status: 'Available',
    stage: 'Tahap 2',
    summary: 'Pustaka regulasi, manajemen SOP, analisis perubahan regulasi, pencarian cerdas, dan asisten pengetahuan ARFF.',
    requiredPermission: 'documents.read',
  },
  {
    code: 'ANGGARAN_RENCANA',
    route: '/modules/budget-planning',
    name: 'Anggaran & Perencanaan Operasional',
    category: 'operational',
    status: 'In Development',
    stage: 'Tahap 2+',
    summary: 'Perencanaan kebutuhan operasional, pemeliharaan armada PKP-PK, dan usulan anggaran.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'KESIAPSIAGAAN_AUDIT',
    route: '/modules/readiness-compliance',
    name: 'Audit Kesiapsiagaan & Kepatuhan',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Pemeriksaan kesiapsiagaan personel, peralatan, dan kepatuhan regulasi ARFF.',
    requiredPermission: 'dashboard.read',
  },
  {
    code: 'PENGGUNA',
    route: '/users',
    name: 'Manajemen Pengguna',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Pengelolaan direktori pengguna, daftar izin (allowlist), penetapan peran, dan status akun.',
    requiredPermission: 'users.read',
  },
  {
    code: 'AUDIT',
    route: '/audit-trail',
    name: 'Jejak Audit',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Catatan aktivitas permanen berbasis backend lengkap dengan pencarian, filter, dan ekspor CSV.',
    requiredPermission: 'audit.read',
  },
  {
    code: 'DOKUMEN',
    route: '/documents',
    name: 'Manajemen Dokumen',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Penyimpanan dokumen tervalidasi dengan riwayat multi-versi, pratinjau, dan persetujuan penghapusan.',
    requiredPermission: 'documents.read',
  },
  {
    code: 'PENGATURAN',
    route: '/settings',
    name: 'Pengaturan Sistem',
    category: 'governance',
    status: 'Available',
    stage: 'Tahap 1',
    summary: 'Konfigurasi bandara percontohan CGK/WIII, matriks RBAC, kebijakan keamanan, dan tinjauan Tahap 1.',
    requiredPermission: 'settings.read',
  },
];

export const SESSION_TTL_MINUTES = 480; // 8 jam
