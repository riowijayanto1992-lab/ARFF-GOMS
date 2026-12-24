import React, { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { ALL_PERMISSIONS, ROLE_LIST } from '../../shared/rbac.ts';
import type { SystemConfig } from '../../shared/types.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatDateTime } from '../utils/format.ts';
import { BrandMark } from '../components/BrandMark.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { TableSkeleton } from '../components/LoadingSkeleton.tsx';

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function SystemSettingsPage() {
  const { user: currentUser, sessionMode, can } = useAuth();
  const { notify } = useToast();
  const isFirebase = sessionMode === 'firebase';

  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [maxMb, setMaxMb] = useState(10);
  const [sessionTtl, setSessionTtl] = useState(480);
  const [requireVerified, setRequireVerified] = useState(true);
  const [requireAllowlist, setRequireAllowlist] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = isFirebase ? await firebaseData.getConfig() : await api.system.getConfig();
      setConfig(res.config);
      setMaxMb(Math.round(res.config.maxUploadSizeBytes / (1024 * 1024)));
      setSessionTtl(res.config.sessionTtlMinutes);
      setRequireVerified(res.config.requireEmailVerification);
      setRequireAllowlist(res.config.requireAllowlist);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat konfigurasi sistem.'));
    } finally {
      setLoading(false);
    }
  }, [isFirebase]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      const nextConfig = isFirebase
        ? await firebaseData.updateConfig(currentUser, {
            maxUploadSizeBytes: maxMb * 1024 * 1024,
            sessionTtlMinutes: sessionTtl,
            requireEmailVerification: requireVerified,
            requireAllowlist: requireAllowlist,
          })
        : (
            await api.system.updateConfig({
              maxUploadSizeBytes: maxMb * 1024 * 1024,
              sessionTtlMinutes: sessionTtl,
              requireEmailVerification: requireVerified,
              requireAllowlist: requireAllowlist,
            })
          ).config;
      setConfig(nextConfig);
      notify('success', 'Konfigurasi sistem disimpan', 'Perubahan tercatat dalam jejak audit.');
    } catch (err) {
      notify('error', 'Gagal menyimpan konfigurasi', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <TableSkeleton rows={6} columns={4} />;
  if (error || !config) {
    return (
      <ErrorBanner message={error ?? 'Konfigurasi tidak tersedia.'} onRetry={() => void load()} />
    );
  }

  const persistenceLabel =
    config.persistenceMode === 'firebase'
      ? 'Penyimpanan Terintegrasi'
      : 'Server Lokal';

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          Pengaturan Sistem &amp; Tata Kelola
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Konfigurasi bandara percontohan CGK/WIII, kebijakan keamanan autentikasi, keterbatasan
          lingkungan, dan matriks RBAC terpusat.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Profil Sistem &amp; Bandara Percontohan
          </h3>
          <div className="mt-4 flex items-center gap-3.5 rounded-md border border-slate-200 bg-slate-50 p-3.5">
            <BrandMark className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-base font-bold leading-none tracking-[0.06em] text-slate-900">
                {config.pilotAirport.systemName}
              </p>
              <p className="mt-1 text-[9px] font-semibold tracking-[0.11em] text-red-700">
                COMMAND • OPERATIONS • RESPONSE • EMERGENCY
              </p>
              <p className="mt-0.5 text-[11px] italic text-slate-600">
                {config.pilotAirport.systemFullName}
              </p>
            </div>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Nama Sistem</dt>
              <dd className="text-right font-semibold text-slate-900">
                {config.pilotAirport.systemName}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Kode IATA / ICAO</dt>
              <dd className="font-mono font-medium text-slate-900">
                {config.pilotAirport.airportCode} / {config.pilotAirport.icao}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Nama Bandara</dt>
              <dd className="text-right font-medium text-slate-900">
                {config.pilotAirport.airportName}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Organisasi</dt>
              <dd className="text-right text-slate-900">{config.pilotAirport.organization}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Multi-Bandara</dt>
              <dd className="text-slate-700">Nonaktif (Arsitektur siap)</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Mode Penyimpanan</dt>
              <dd className="text-right text-xs font-medium text-slate-800">{persistenceLabel}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Pemindaian Malware</dt>
              <dd className="font-medium text-amber-700">Belum tersedia</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Pengiriman Email SMTP</dt>
              <dd className="font-medium text-amber-700">Belum tersedia</dd>
            </div>
          </dl>
        </section>

        <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Kebijakan Keamanan &amp; Unggahan
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              Diperbarui: {formatDateTime(config.updatedAt)}
            </span>
          </div>

          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cfg-max-mb" className="block text-xs font-medium text-slate-700">
                  Batas Ukuran File (MB)
                </label>
                <input
                  id="cfg-max-mb"
                  type="number"
                  min={1}
                  max={50}
                  disabled={!can('settings.update')}
                  value={maxMb}
                  onChange={(e) => setMaxMb(Number(e.target.value))}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
              <div>
                <label htmlFor="cfg-ttl" className="block text-xs font-medium text-slate-700">
                  Masa Berlaku Sesi (menit)
                </label>
                <input
                  id="cfg-ttl"
                  type="number"
                  min={15}
                  max={1440}
                  disabled={!can('settings.update')}
                  value={sessionTtl}
                  onChange={(e) => setSessionTtl(Number(e.target.value))}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1 text-sm">
              <label className="flex items-center gap-2.5 text-slate-700">
                <input
                  type="checkbox"
                  disabled={!can('settings.update')}
                  checked={requireVerified}
                  onChange={(e) => setRequireVerified(e.target.checked)}
                  className="h-4 w-4 accent-red-700"
                />
                <span>Wajibkan verifikasi email saat masuk</span>
              </label>
              <label className="flex items-center gap-2.5 text-slate-700">
                <input
                  type="checkbox"
                  disabled={!can('settings.update')}
                  checked={requireAllowlist}
                  onChange={(e) => setRequireAllowlist(e.target.checked)}
                  className="h-4 w-4 accent-red-700"
                />
                <span>Wajibkan keanggotaan daftar izin (allowlist) CGK</span>
              </label>
            </div>

            <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
              <p className="font-medium text-slate-800">Ekstensi Diizinkan</p>
              <p className="mt-1 font-mono text-slate-600">{config.allowedExtensions.join(', ')}</p>
            </div>

            {can('settings.update') && (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Kebijakan'}
                </button>
              </div>
            )}
          </form>
        </section>
      </div>

      {/* Matriks RBAC */}
      <section>
        <div className="mb-3">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Matriks RBAC Terpusat ({ROLE_LIST.length} Peran × {ALL_PERMISSIONS.length} Izin)
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Rancangan awal matriks peran dan izin akses ARFF CORE. Penetapan kewenangan resmi
            menunggu persetujuan organisasi.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-medium text-slate-700">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2.5 min-w-[190px]">
                  Izin Akses
                </th>
                {ROLE_LIST.map((role) => (
                  <th key={role.code} className="px-2.5 py-2.5 text-center whitespace-nowrap">
                    {role.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_PERMISSIONS.map((perm) => (
                <tr key={perm.code} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 bg-white px-3 py-2">
                    <p className="font-mono text-[11px] font-medium text-slate-900">{perm.code}</p>
                    <p className="text-[11px] text-slate-500">{perm.label}</p>
                  </td>
                  {ROLE_LIST.map((role) => {
                    const granted = role.permissions.includes(perm.code);
                    return (
                      <td key={role.code} className="px-2.5 py-2 text-center">
                        {granted ? (
                          <Check
                            className="mx-auto h-4 w-4 text-emerald-700"
                            aria-label={`${role.name} memiliki ${perm.code}`}
                          />
                        ) : (
                          <span className="text-slate-300" aria-hidden="true">
                            —
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Catatan status & kesiapan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Status Integrasi Firebase &amp; Kesiapan Produksi
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Proyek Firebase dan aturan keamanan Firestore (<span className="font-mono text-xs">firestore.rules</span>)
          telah aktif pada mode masuk Google / Firebase. Untuk mengaktifkan unggah dan unduh file
          dokumen pada Firebase Storage, salin dan terbitkan isi berkas{' '}
          <span className="font-mono text-xs">storage.rules</span> melalui Firebase Console →
          Storage → Rules.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Pemindaian malware otomatis, pengiriman email SMTP, serta pengesahan resmi matriks peran
          oleh manajemen ARFF masih perlu dilengkapi sebelum penggunaan operasional penuh. Mode masuk
          server lokal tetap tersedia menggunakan sesi cookie <span className="font-mono text-xs">HttpOnly</span>{' '}
          yang bertahan saat halaman dimuat ulang.
        </p>
      </section>
    </div>
  );
}
