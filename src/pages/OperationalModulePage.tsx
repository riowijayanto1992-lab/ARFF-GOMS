import type { OperationalModule } from '../../shared/types.ts';
import { moduleStatusLabel, moduleStatusTone, StatusText } from '../components/StatusText.tsx';

export function OperationalModulePage({
  module,
  onNavigate,
}: {
  module: OperationalModule;
  onNavigate: (route: string) => void;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-8">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-mono text-slate-700">{module.code}</span>
          <span aria-hidden="true">·</span>
          <span>{module.stage}</span>
          <span aria-hidden="true">·</span>
          <StatusText
            label={moduleStatusLabel(module.status)}
            tone={moduleStatusTone(module.status)}
          />
        </div>

        <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
          {module.name}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">{module.summary}</p>

        <div className="mt-6 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-semibold text-slate-900">Status Ketersediaan Modul</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Sesuai standar tata kelola sistem, modul operasional ini belum ditandai{' '}
            <span className="font-medium">Tersedia</span> sebelum implementasi penuh, integrasi
            penyimpanan, dan pengujian penerimaan diselesaikan pada tahap berikutnya atas
            persetujuan Pemilik Sistem. Tidak ada data operasional fiktif yang ditampilkan pada
            halaman ini.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Kembali ke Dasbor Utama
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/documents')}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Buka Manajemen Dokumen
          </button>
        </div>
      </div>
    </div>
  );
}
