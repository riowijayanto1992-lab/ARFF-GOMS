import type {
  AepScenarioCategory,
  AepScenarioLevel,
  AepScenarioStatus,
  AttendanceStatus,
  ExerciseStatus,
} from './types.ts';

export const SCENARIO_CATEGORY_OPTIONS: { value: AepScenarioCategory; label: string }[] = [
  { value: 'kecelakaan_pesawat', label: 'Kecelakaan Pesawat Udara' },
  { value: 'kebakaran_fasilitas', label: 'Kebakaran Fasilitas / Gedung' },
  { value: 'bahan_berbahaya', label: 'Tumpahan Bahan Berbahaya (Hazmat)' },
  { value: 'keamanan_penerbangan', label: 'Gangguan Keamanan Penerbangan' },
  { value: 'bencana_alam', label: 'Bencana Alam' },
  { value: 'medis_massal', label: 'Keadaan Darurat Medis Massal' },
  { value: 'lainnya', label: 'Lainnya' },
];

export const SCENARIO_LEVEL_OPTIONS: { value: AepScenarioLevel; label: string }[] = [
  { value: 'full_scale', label: 'Skala Penuh (Full Scale)' },
  { value: 'partial', label: 'Skala Sebagian (Partial)' },
  { value: 'tabletop', label: 'Tabletop Exercise (TTX)' },
  { value: 'drill_rutin', label: 'Drill Rutin PKP-PK' },
];

export const SCENARIO_STATUS_OPTIONS: { value: AepScenarioStatus; label: string }[] = [
  { value: 'aktif', label: 'Aktif' },
  { value: 'draf', label: 'Draf' },
  { value: 'diarsipkan', label: 'Diarsipkan' },
];

export const EXERCISE_STATUS_OPTIONS: { value: ExerciseStatus; label: string }[] = [
  { value: 'terjadwal', label: 'Terjadwal' },
  { value: 'berlangsung', label: 'Berlangsung' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

export const ATTENDANCE_STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'hadir', label: 'Hadir' },
  { value: 'terlambat', label: 'Terlambat' },
  { value: 'izin', label: 'Izin' },
  { value: 'tidak_hadir', label: 'Tidak Hadir' },
];

export function scenarioCategoryLabel(value: AepScenarioCategory): string {
  return SCENARIO_CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function scenarioLevelLabel(value: AepScenarioLevel): string {
  return SCENARIO_LEVEL_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function scenarioStatusLabel(value: AepScenarioStatus): string {
  return SCENARIO_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function exerciseStatusLabel(value: ExerciseStatus): string {
  return EXERCISE_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function attendanceStatusLabel(value: AttendanceStatus): string {
  return ATTENDANCE_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function attendanceBucket(status: AttendanceStatus): 'present' | 'excused' | 'absent' {
  if (status === 'hadir' || status === 'terlambat') return 'present';
  if (status === 'izin') return 'excused';
  return 'absent';
}
