import { Building2, Clock, Mail, MapPin, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { formatDateTime } from '../utils/format.ts';
import { accountStatusLabel, accountStatusTone, StatusText } from '../components/StatusText.tsx';

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfilePage({ onNavigate }: { onNavigate: (route: string) => void }) {
  const { user } = useAuth();

  if (!user) return null;

  const profileRows = [
    {
      label: 'Nama Lengkap',
      value: user.displayName || 'Belum diisi',
      icon: UserCheck,
    },
    {
      label: 'Alamat Email',
      value: user.email || 'Belum diisi',
      subValue: user.emailVerified ? 'Email terverifikasi' : 'Email belum terverifikasi',
      icon: Mail,
    },
    {
      label: 'Jabatan',
      value: user.position?.trim() ? user.position : 'Belum diisi',
      icon: Building2,
    },
    {
      label: 'Unit Kerja',
      value: user.department?.trim() ? user.department : 'Belum diisi',
      icon: Building2,
    },
    {
      label: 'Peran Pengguna',
      value: user.roleName,
      subValue: `Kode peran: ${user.role}`,
      icon: Shield,
    },
    {
      label: 'Penugasan Bandar Udara',
      value: user.airportScope.length > 0 ? user.airportScope.join(', ') : 'Belum ditetapkan',
      subValue: `Bandara aktif: ${user.activeAirportCode}`,
      icon: MapPin,
    },
    {
      label: 'Sesi Terakhir',
      value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Belum tercatat',
      icon: Clock,
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#101828]">Profil Saya</h2>
        <p className="mt-1 text-sm text-[#475467]">
          Informasi akun aktif Anda pada layanan ARFF SAGE. Halaman ini bersifat baca-saja.
        </p>
      </div>

      <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-5 border-b border-[#E2E8F0] bg-gradient-to-r from-[var(--color-brand-primary)] to-[var(--color-brand-primary-hover)] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 font-display text-xl font-bold text-white ring-2 ring-[var(--color-brand-accent-light)]/70"
              aria-hidden="true"
            >
              {getInitials(user.displayName)}
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-display text-xl font-bold text-white">
                {user.displayName}
              </h3>
              <p className="mt-0.5 truncate text-sm text-slate-200">{user.email}</p>
              <p className="mt-1 text-xs text-slate-300">
                Foto profil kustom belum tersedia; menggunakan avatar inisial.
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-xl bg-white/95 px-3.5 py-2 text-xs">
            <p className="text-[10.5px] font-medium text-[#667085]">Status Akun</p>
            <StatusText
              label={accountStatusLabel(user.accountStatus)}
              tone={accountStatusTone(user.accountStatus)}
              className="mt-0.5 block"
            />
          </div>
        </div>

        <dl className="grid grid-cols-1 divide-y divide-[#E2E8F0] sm:grid-cols-2 sm:divide-y-0">
          {profileRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                className="min-w-0 border-b border-[#E2E8F0]/80 p-5 sm:odd:border-r"
              >
                <dt className="flex items-center gap-2 text-xs font-medium text-[#667085]">
                  <Icon className="h-4 w-4 shrink-0 text-[#008B8B]" aria-hidden="true" />
                  <span>{row.label}</span>
                </dt>
                <dd className="mt-1.5 break-words text-sm font-semibold text-[#101828]">
                  {row.value}
                </dd>
                {row.subValue && (
                  <dd className="mt-0.5 break-words text-xs text-[#475467]">{row.subValue}</dd>
                )}
              </div>
            );
          })}

          <div className="min-w-0 border-b border-[#E2E8F0]/80 p-5">
            <dt className="text-xs font-medium text-[#667085]">Status Akun</dt>
            <dd className="mt-1.5">
              <StatusText
                label={accountStatusLabel(user.accountStatus)}
                tone={accountStatusTone(user.accountStatus)}
              />
            </dd>
            <dd className="mt-0.5 text-xs text-[#475467]">
              Status dikelola oleh administrator sistem.
            </dd>
          </div>
        </dl>
      </section>

      <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-xs leading-relaxed text-[#475467]">
        Untuk perubahan peran, izin akses, status akun, unit kerja, atau alamat email, silakan
        hubungi Administrator Sistem ARFF SAGE. Halaman ini tidak menyediakan perubahan data maupun
        penampilan kredensial sensitif.
      </div>

      <div>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#101828] transition-colors hover:bg-[#F5F7FA]"
        >
          Kembali ke Dasbor Utama
        </button>
      </div>
    </div>
  );
}
