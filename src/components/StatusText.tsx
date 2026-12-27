type Tone = 'positive' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASS: Record<Tone, string> = {
  positive: 'text-[#047857]',
  warning: 'text-[#B45309]',
  danger: 'text-[#B91C1C]',
  info: 'text-[#1D4ED8]',
  neutral: 'text-[#475467]',
};

/**
 * Teks status semantik tanpa kotak kapsul (selalu disertai label eksplisit).
 */
export function StatusText({
  label,
  tone = 'neutral',
  className = '',
}: {
  label: string;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${TONE_CLASS[tone]} ${className}`}>
      {label}
    </span>
  );
}

export function accountStatusTone(status: string): Tone {
  if (status === 'active') return 'positive';
  if (status === 'suspended') return 'danger';
  return 'warning';
}

export function accountStatusLabel(status: string): string {
  if (status === 'active') return 'Aktif';
  if (status === 'suspended') return 'Ditangguhkan';
  return 'Menunggu';
}

export function moduleStatusTone(status: string): Tone {
  if (status === 'Available') return 'positive';
  if (status === 'In Development') return 'warning';
  return 'neutral';
}

export function moduleStatusLabel(status: string): string {
  if (status === 'Available') return 'Tersedia';
  if (status === 'In Development') return 'Dalam Pengembangan';
  return 'Direncanakan';
}

export function auditResultTone(result: string): Tone {
  if (result === 'SUCCESS') return 'positive';
  if (result === 'DENIED') return 'danger';
  return 'warning';
}

export function auditResultLabel(result: string): string {
  if (result === 'SUCCESS') return 'Berhasil';
  if (result === 'DENIED') return 'Ditolak';
  return 'Gagal';
}

export function documentStatusTone(status: string): Tone {
  if (status === 'active') return 'positive';
  if (status === 'quarantined' || status === 'deletion_requested') return 'warning';
  return 'neutral';
}

export function documentStatusLabel(status: string): string {
  if (status === 'active') return 'Aktif';
  if (status === 'quarantined') return 'Dikarantina';
  if (status === 'deletion_requested') return 'Menunggu Persetujuan Hapus';
  return 'Diarsipkan';
}

export function fiveDimensionTone(status: string): Tone {
  if (status === 'CLEAN' || status === 'PROCESSED' || status === 'APPROVED' || status === 'ACTIVE' || status === 'PUBLISHED') {
    return 'positive';
  }
  if (status === 'INFECTED' || status === 'BLOCKED' || status === 'SCAN_FAILED' || status === 'PROCESSING_FAILED' || status === 'REJECTED' || status === 'REVOKED') {
    return 'danger';
  }
  if (
    status === 'QUARANTINED' ||
    status === 'PENDING_SCAN' ||
    status === 'SCANNING' ||
    status === 'OCR_REQUIRED' ||
    status === 'SUBMITTED' ||
    status === 'UNDER_REVIEW' ||
    status === 'RETURNED_FOR_REVISION' ||
    status === 'SUPERSEDED' ||
    status === 'SUSPENDED' ||
    status === 'PENDING_VALIDATION' ||
    status === 'READY_FOR_PUBLICATION'
  ) {
    return 'warning';
  }
  return 'neutral';
}

export function scenarioStatusTone(status: string): Tone {
  if (status === 'aktif') return 'positive';
  if (status === 'draf') return 'warning';
  return 'neutral';
}

export function exerciseStatusTone(status: string): Tone {
  if (status === 'selesai') return 'positive';
  if (status === 'berlangsung') return 'warning';
  if (status === 'dibatalkan') return 'danger';
  return 'neutral';
}

export function attendanceStatusTone(status: string): Tone {
  if (status === 'hadir') return 'positive';
  if (status === 'terlambat' || status === 'izin') return 'warning';
  return 'danger';
}
