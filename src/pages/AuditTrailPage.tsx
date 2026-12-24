import { useCallback, useEffect, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type { AuditEvent } from '../../shared/types.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatDateTime, triggerBlobDownload } from '../utils/format.ts';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { TableSkeleton } from '../components/LoadingSkeleton.tsx';
import { auditResultLabel, auditResultTone, StatusText } from '../components/StatusText.tsx';

const ACTION_OPTIONS = [
  'auth.bootstrap',
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'auth.password_reset_request',
  'auth.access_denied',
  'user.create',
  'user.update',
  'user.role_assign',
  'user.activate',
  'user.suspend',
  'user.allowlist_update',
  'user.password_reset',
  'document.upload',
  'document.version_upload',
  'document.update',
  'document.download',
  'document.deletion_request',
  'document.deletion_approve',
  'document.deletion_reject',
  'exercise.scenario_create',
  'exercise.scenario_update',
  'exercise.scenario_status',
  'exercise.schedule_create',
  'exercise.schedule_update',
  'exercise.status_change',
  'exercise.attendance_record',
  'exercise.attendance_update',
  'regulatory.register',
  'regulatory.version_create',
  'regulatory.transition',
  'regulatory.validate',
  'regulatory.publish',
  'regulatory.revoke',
  'regulatory.relationship_create',
  'sop.create',
  'sop.submit',
  'sop.review',
  'sop.approve',
  'sop.publish',
  'sop.version_create',
  'knowledge.process',
  'knowledge.publish',
  'knowledge.query',
  'knowledge.feedback',
  'comparison.create',
  'comparison.review',
  'config.update',
];

const RESOURCE_OPTIONS = [
  { value: 'session', label: 'Sesi' },
  { value: 'user', label: 'Pengguna' },
  { value: 'document', label: 'Dokumen' },
  { value: 'regulatory_document', label: 'Dokumen Regulasi' },
  { value: 'regulatory_relationship', label: 'Relasi Regulasi' },
  { value: 'sop_document', label: 'Dokumen SOP' },
  { value: 'processing_job', label: 'Proses Dokumen' },
  { value: 'ai_message', label: 'Asisten Pengetahuan' },
  { value: 'knowledge_feedback', label: 'Umpan Balik Pengetahuan' },
  { value: 'regulatory_analysis', label: 'Analisis Perubahan' },
  { value: 'aep_scenario', label: 'Skenario AEP' },
  { value: 'exercise', label: 'Jadwal Latihan' },
  { value: 'exercise_attendance', label: 'Kehadiran Latihan' },
  { value: 'system_config', label: 'Konfigurasi Sistem' },
  { value: 'permission', label: 'Hak Akses' },
  { value: 'airport_scope', label: 'Cakupan Bandara' },
  { value: 'audit_log', label: 'Jejak Audit' },
  { value: 'csrf', label: 'Keamanan CSRF' },
  { value: 'api', label: 'API' },
];

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function AuditTrailPage({ initialActorUid = '' }: { initialActorUid?: string }) {
  const { sessionMode, can } = useAuth();
  const { notify } = useToast();
  const isFirebase = sessionMode === 'firebase';

  const [items, setItems] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState('');
  const [actorUid, setActorUid] = useState(initialActorUid);
  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [result, setResult] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selected, setSelected] = useState<AuditEvent | null>(null);

  useEffect(() => {
    setActorUid(initialActorUid);
    setPage(1);
  }, [initialActorUid]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters = {
        search: search || undefined,
        actorUid: actorUid || undefined,
        action: action || undefined,
        resourceType: resourceType || undefined,
        result: result || undefined,
        dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
        page,
        pageSize: 15,
      };
      const res = isFirebase
        ? await firebaseData.listAudit(filters)
        : await api.audit.list(filters);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat jejak audit.'));
    } finally {
      setLoading(false);
    }
  }, [isFirebase, search, actorUid, action, resourceType, result, dateFrom, dateTo, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const filters = {
        search: search || undefined,
        actorUid: actorUid || undefined,
        action: action || undefined,
        resourceType: resourceType || undefined,
        result: result || undefined,
        dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
      };
      const blob = isFirebase
        ? await firebaseData.exportAuditCsv(filters)
        : await api.audit.exportCsv(filters);
      triggerBlobDownload(blob, `arff-core-audit-${new Date().toISOString().slice(0, 10)}.csv`);
      notify('success', 'Ekspor CSV berhasil diunduh');
    } catch (err) {
      notify('error', 'Gagal mengekspor jejak audit', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setActorUid('');
    setAction('');
    setResourceType('');
    setResult('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Jejak Audit Permanen</h2>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh aktivitas sistem dicatat secara permanen dan tidak dapat diubah atau dihapus.
            Kata sandi dan token otomatis disensor.
          </p>
        </div>
        {can('audit.export') && (
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 self-start rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 sm:self-auto"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? 'Mengekspor...' : 'Ekspor CSV'}</span>
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <label htmlFor="aud-search" className="sr-only">
              Pencarian umum
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="aud-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID kejadian, korelasi, sumber daya..."
              className="block w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="aud-actor" className="sr-only">
              Filter aktor
            </label>
            <input
              id="aud-actor"
              type="text"
              value={actorUid}
              onChange={(e) => {
                setActorUid(e.target.value);
                setPage(1);
              }}
              placeholder="UID atau email aktor"
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="aud-from" className="sr-only">
              Dari tanggal
            </label>
            <input
              id="aud-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="aud-to" className="sr-only">
              Sampai tanggal
            </label>
            <input
              id="aud-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <select
            aria-label="Filter aksi"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Aksi</option>
            {ACTION_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter sumber daya"
            value={resourceType}
            onChange={(e) => {
              setResourceType(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Sumber Daya</option>
            {RESOURCE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter hasil"
            value={result}
            onChange={(e) => {
              setResult(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Hasil</option>
            <option value="SUCCESS">Berhasil</option>
            <option value="DENIED">Ditolak</option>
            <option value="FAILURE">Gagal</option>
          </select>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Atur Ulang Filter
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading ? (
        <TableSkeleton rows={8} columns={6} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada entri audit ditemukan"
          description="Coba longgarkan filter tanggal, aksi, atau aktor."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aktor</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Sumber Daya</th>
                  <th className="px-4 py-3">Bandara</th>
                  <th className="px-4 py-3">Hasil</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((ev) => (
                  <tr key={ev.eventId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateTime(ev.timestamp)}
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-xs font-medium text-slate-900">{ev.actorEmail}</p>
                      <p className="font-mono text-[11px] text-slate-500">{ev.actorRole}</p>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-900 whitespace-nowrap">
                      {ev.action}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {ev.resourceType}
                      <span className="mx-1 text-slate-300">/</span>
                      <span className="font-mono text-slate-800">{ev.resourceId.slice(0, 24)}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                      {ev.airportCode}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        label={auditResultLabel(ev.result)}
                        tone={auditResultTone(ev.result)}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelected(ev)}
                        className="text-xs font-medium text-red-700 hover:text-red-800"
                      >
                        Inspeksi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Total {total} entri · Halaman {page} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel detail audit */}
      {selected && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Detail Kejadian Audit
                </h3>
                <p className="font-mono text-xs text-slate-500">{selected.eventId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail audit"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <dl className="grid grid-cols-2 gap-3 border-b border-slate-200 pb-4">
                <div>
                  <dt className="text-slate-500">Waktu</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">{selected.timestamp}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Hasil</dt>
                  <dd className="mt-0.5">
                    <StatusText
                      label={auditResultLabel(selected.result)}
                      tone={auditResultTone(selected.result)}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">UID Aktor</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 break-all">{selected.actorUid}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Peran Aktor</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{selected.actorRole}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Aksi</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900">{selected.action}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Kode Bandara</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{selected.airportCode}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500">Sumber Daya</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 break-all">
                    {selected.resourceType} / {selected.resourceId}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500">ID Korelasi</dt>
                  <dd className="mt-0.5 font-mono text-slate-900 break-all">{selected.correlationId}</dd>
                </div>
              </dl>

              <div>
                <h4 className="mb-1.5 font-semibold text-slate-900">Metadata</h4>
                <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                  {JSON.stringify(selected.metadata, null, 2)}
                </pre>
              </div>

              {selected.beforeSnapshot && (
                <div>
                  <h4 className="mb-1.5 font-semibold text-slate-900">Data Sebelum Perubahan</h4>
                  <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                    {JSON.stringify(selected.beforeSnapshot, null, 2)}
                  </pre>
                </div>
              )}

              {selected.afterSnapshot && (
                <div>
                  <h4 className="mb-1.5 font-semibold text-slate-900">Data Sesudah Perubahan</h4>
                  <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                    {JSON.stringify(selected.afterSnapshot, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
