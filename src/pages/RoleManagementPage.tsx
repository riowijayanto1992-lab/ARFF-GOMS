import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { ALL_PERMISSIONS, ROLE_LIST } from '../../shared/rbac.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { RbacMatrixSection } from '../components/RbacMatrixSection.tsx';

export function RoleManagementPage({
  onNavigate,
}: {
  onNavigate: (route: string) => void;
}) {
  const { can } = useAuth();
  const canReadUsers = can('users.read');

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#101828]">
            Peran &amp; Hak Akses (RBAC)
          </h2>
          <p className="mt-1 text-sm text-[#475467]">
            Tinjauan baca-saja atas {ROLE_LIST.length} peran dan {ALL_PERMISSIONS.length} izin
            terpusat yang aktif pada ARFF SAGE.
          </p>
        </div>
        {canReadUsers && (
          <button
            type="button"
            onClick={() => onNavigate('/users')}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-brand-primary-hover)]"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Penetapan Peran Pengguna</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <p className="leading-relaxed">
            Halaman ini menampilkan konfigurasi peran terpusat secara <strong>baca-saja</strong>.
            Penambahan, penghapusan, atau perubahan definisi peran dan izin belum tersedia melalui
            antarmuka dan menunggu pengesahan tata kelola organisasi. Penetapan peran kepada
            pengguna tetap dilakukan melalui menu <strong>Manajemen Pengguna</strong> sesuai izin{' '}
            <span className="font-mono">roles.assign</span>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {ROLE_LIST.map((role) => (
          <article
            key={role.code}
            className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-[#101828]">{role.name}</h3>
                <p className="mt-0.5 font-mono text-[11px] text-[#667085]">{role.code}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-medium text-[#006B6B] tabular-nums">
                {role.permissions.length} izin
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#475467]">{role.description}</p>
          </article>
        ))}
      </div>

      <RbacMatrixSection />
    </div>
  );
}
