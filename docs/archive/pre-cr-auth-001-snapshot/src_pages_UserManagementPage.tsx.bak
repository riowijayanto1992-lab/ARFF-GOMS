import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { getRoleName, ROLE_LIST } from '../../shared/rbac.ts';
import type { RoleCode, UserRecord } from '../../shared/types.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatDateTime } from '../utils/format.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { TableSkeleton } from '../components/LoadingSkeleton.tsx';
import {
  accountStatusLabel,
  accountStatusTone,
  StatusText,
} from '../components/StatusText.tsx';

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function UserManagementPage({
  onOpenUserAudit,
}: {
  onOpenUserAudit: (uid: string) => void;
}) {
  const { user: currentUser, sessionMode, can, refreshUser } = useAuth();
  const { notify } = useToast();
  const isFirebase = sessionMode === 'firebase';

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal otorisasi pengguna
  const [createOpen, setCreateOpen] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [newUid, setNewUid] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('Divisi ARFF / PKP-PK');
  const [newPos, setNewPos] = useState('');
  const [newRole, setNewRole] = useState<RoleCode>('operational_officer');
  const [newPassword, setNewPassword] = useState('');
  const [newVerified, setNewVerified] = useState(true);
  const [newAllowlisted, setNewAllowlisted] = useState(true);

  // Panel detail pengguna
  const [selected, setSelected] = useState<UserRecord | null>(null);
  const [selectedActivityCount, setSelectedActivityCount] = useState<number>(0);
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editPos, setEditPos] = useState('');
  const [editVerified, setEditVerified] = useState(true);
  const [editAllowlisted, setEditAllowlisted] = useState(true);
  const [editRole, setEditRole] = useState<RoleCode>('operational_officer');
  const [resetPwd, setResetPwd] = useState('');
  const [savingDetail, setSavingDetail] = useState(false);

  // Dialog konfirmasi status
  const [statusTarget, setStatusTarget] = useState<{
    user: UserRecord;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isFirebase) {
        const items = await firebaseData.listUsers({
          search: search || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
        });
        setUsers(items);
      } else {
        const res = await api.users.list({
          search: search || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
        });
        setUsers(res.items);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat daftar pengguna.'));
    } finally {
      setLoading(false);
    }
  }, [isFirebase, search, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const openDetail = async (record: UserRecord) => {
    setSelected(record);
    setEditName(record.displayName);
    setEditDept(record.department);
    setEditPos(record.position);
    setEditVerified(record.emailVerified);
    setEditAllowlisted(record.allowlisted);
    setEditRole(record.role);
    setResetPwd('');
    try {
      const detail = isFirebase
        ? await firebaseData.getUser(record.uid)
        : await api.users.get(record.uid);
      setSelected(detail.user);
      setSelectedActivityCount(detail.recentActivityCount);
    } catch {
      // Pertahankan data dari daftar jika detail gagal dimuat
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setCreateBusy(true);
    try {
      if (isFirebase) {
        await firebaseData.authorizeUser(currentUser, {
          uid: newUid.trim(),
          displayName: newName.trim(),
          email: newEmail.trim(),
          department: newDept.trim(),
          position: newPos.trim(),
          role: newRole,
          emailVerified: newVerified,
          allowlisted: newAllowlisted,
        });
      } else {
        await api.users.create({
          displayName: newName.trim(),
          email: newEmail.trim(),
          department: newDept.trim(),
          position: newPos.trim(),
          role: newRole,
          password: newPassword,
          emailVerified: newVerified,
          allowlisted: newAllowlisted,
        });
      }
      notify('success', 'Pengguna berhasil diotorisasi', `${newEmail.trim()} ditambahkan ke CGK.`);
      setCreateOpen(false);
      setNewUid('');
      setNewName('');
      setNewEmail('');
      setNewPos('');
      setNewPassword('');
      setNewRole('operational_officer');
      setNewVerified(true);
      setNewAllowlisted(true);
      await loadUsers();
    } catch (err) {
      notify('error', 'Gagal menambahkan pengguna', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setCreateBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !currentUser) return;
    setSavingDetail(true);
    try {
      const updatedUser = isFirebase
        ? await firebaseData.updateUser(currentUser, selected.uid, {
            displayName: editName.trim(),
            department: editDept.trim(),
            position: editPos.trim(),
            emailVerified: editVerified,
            allowlisted: currentUser.uid === selected.uid ? selected.allowlisted : editAllowlisted,
          })
        : (
            await api.users.update(selected.uid, {
              displayName: editName.trim(),
              department: editDept.trim(),
              position: editPos.trim(),
              emailVerified: editVerified,
              allowlisted: editAllowlisted,
            })
          ).user;
      setSelected(updatedUser);
      if (updatedUser.uid === currentUser.uid) {
        await refreshUser();
      }
      notify('success', 'Profil pengguna diperbarui');
      await loadUsers();
    } catch (err) {
      notify('error', 'Gagal memperbarui profil', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSavingDetail(false);
    }
  };

  const handleAssignRole = async () => {
    if (!selected || !currentUser || editRole === selected.role) return;
    setSavingDetail(true);
    try {
      const updatedUser = isFirebase
        ? await firebaseData.assignRole(currentUser, selected.uid, editRole)
        : (await api.users.assignRole(selected.uid, editRole)).user;
      setSelected(updatedUser);
      notify(
        'success',
        'Peran berhasil diperbarui',
        isFirebase
          ? 'Perubahan peran langsung tersimpan di sistem dan tercatat di jejak audit.'
          : 'Sesi aktif pengguna tersebut telah dicabut agar hak akses baru segera berlaku.'
      );
      await loadUsers();
    } catch (err) {
      notify('error', 'Gagal mengubah peran', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSavingDetail(false);
    }
  };

  const handleAdminResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || resetPwd.length < 8) return;
    setSavingDetail(true);
    try {
      await api.users.resetPassword(selected.uid, resetPwd);
      setResetPwd('');
      notify(
        'success',
        'Kata sandi diperbarui',
        'Sesi aktif pengguna telah dicabut. Sampaikan kata sandi baru melalui kanal internal aman.'
      );
    } catch (err) {
      notify('error', 'Gagal menetapkan ulang kata sandi', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSavingDetail(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget || !currentUser) return;
    setStatusBusy(true);
    try {
      const updatedUser = isFirebase
        ? await firebaseData.setUserStatus(
            currentUser,
            statusTarget.user.uid,
            statusTarget.nextStatus,
            statusReason
          )
        : (
            await api.users.setStatus(
              statusTarget.user.uid,
              statusTarget.nextStatus,
              statusReason
            )
          ).user;
      if (selected && selected.uid === updatedUser.uid) {
        setSelected(updatedUser);
      }
      notify(
        'success',
        statusTarget.nextStatus === 'suspended' ? 'Akun ditangguhkan' : 'Akun diaktifkan kembali'
      );
      setStatusTarget(null);
      setStatusReason('');
      await loadUsers();
    } catch (err) {
      notify('error', 'Gagal mengubah status akun', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Direktori Pengguna CGK</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pengelolaan identitas berbasis UID, daftar izin (allowlist), peran RBAC, dan status
            akun tanpa menghapus data historis.
          </p>
        </div>
        {can('users.create') && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Otorisasi Pengguna</span>
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <label htmlFor="user-search" className="sr-only">
            Cari pengguna
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="user-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, UID, atau jabatan..."
            className="block w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="user-role-filter" className="sr-only">
            Filter peran
          </label>
          <select
            id="user-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="">Semua Peran</option>
            {ROLE_LIST.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="user-status-filter" className="sr-only">
            Filter status
          </label>
          <select
            id="user-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="suspended">Ditangguhkan</option>
            <option value="pending">Menunggu</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadUsers()} />}

      {loading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : users.length === 0 ? (
        <EmptyState
          title="Tidak ada pengguna yang cocok"
          description="Ubah kriteria pencarian atau filter, atau tambahkan pengguna terotorisasi baru."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Departemen / Jabatan</th>
                <th className="px-4 py-3">Cakupan</th>
                <th className="px-4 py-3">Daftar Izin</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.displayName}</p>
                    <p className="text-xs text-slate-600">{u.email}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{u.uid}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-800 whitespace-nowrap">
                    {getRoleName(u.role)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p className="text-slate-900">{u.department}</p>
                    <p>{u.position}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {u.airportScope.join(', ')}
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      label={u.allowlisted ? 'Diizinkan' : 'Dicabut'}
                      tone={u.allowlisted ? 'positive' : 'danger'}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      label={accountStatusLabel(u.accountStatus)}
                      tone={accountStatusTone(u.accountStatus)}
                    />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void openDetail(u)}
                      className="text-xs font-medium text-red-700 hover:text-red-800"
                    >
                      Kelola
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Otorisasi Pengguna */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 id="create-user-title" className="font-display text-base font-semibold text-slate-900">
                Otorisasi Pengguna Baru (CGK / WIII)
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Tutup dialog"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {isFirebase && (
                <div>
                  <label htmlFor="cu-uid" className="block text-xs font-medium text-slate-700">
                    UID Firebase Authentication
                  </label>
                  <input
                    id="cu-uid"
                    type="text"
                    required
                    value={newUid}
                    onChange={(e) => setNewUid(e.target.value)}
                    placeholder="Salin UID pengguna dari Firebase Console → Authentication"
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Pada mode Firebase, pengguna masuk menggunakan akun Google. Masukkan UID mereka
                    agar diizinkan mengakses sistem CGK.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cu-name" className="block text-xs font-medium text-slate-700">
                    Nama Lengkap
                  </label>
                  <input
                    id="cu-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cu-email" className="block text-xs font-medium text-slate-700">
                    Email Korporat / Google
                  </label>
                  <input
                    id="cu-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cu-dept" className="block text-xs font-medium text-slate-700">
                    Departemen
                  </label>
                  <input
                    id="cu-dept"
                    type="text"
                    required
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cu-pos" className="block text-xs font-medium text-slate-700">
                    Jabatan
                  </label>
                  <input
                    id="cu-pos"
                    type="text"
                    required
                    value={newPos}
                    onChange={(e) => setNewPos(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className={`grid grid-cols-1 gap-4 ${isFirebase ? '' : 'sm:grid-cols-2'}`}>
                <div>
                  <label htmlFor="cu-role" className="block text-xs font-medium text-slate-700">
                    Peran Awal
                  </label>
                  <select
                    id="cu-role"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as RoleCode)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    {ROLE_LIST.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                {!isFirebase && (
                  <div>
                    <label htmlFor="cu-password" className="block text-xs font-medium text-slate-700">
                      Kata Sandi Awal (min. 8 karakter)
                    </label>
                    <input
                      id="cu-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-sm">
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={newVerified}
                    onChange={(e) => setNewVerified(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-red-700"
                  />
                  <span>Email terverifikasi</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={newAllowlisted}
                    onChange={(e) => setNewAllowlisted(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-red-700"
                  />
                  <span>Masukkan ke daftar izin CGK</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createBusy}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {createBusy ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Panel Detail Pengguna */}
      {selected && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                  {selected.displayName}
                </h3>
                <p className="font-mono text-xs text-slate-500 truncate">{selected.uid}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup panel detail"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <dl className="grid grid-cols-2 gap-3 border-b border-slate-200 pb-5 text-xs">
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{selected.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status Akun</dt>
                  <dd className="mt-0.5">
                    <StatusText
                      label={accountStatusLabel(selected.accountStatus)}
                      tone={accountStatusTone(selected.accountStatus)}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Ruang Lingkup Bandara</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{selected.airportScope.join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Masuk Terakhir</dt>
                  <dd className="mt-0.5 font-mono text-slate-700 tabular-nums">
                    {formatDateTime(selected.lastLoginAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Dibuat</dt>
                  <dd className="mt-0.5 font-mono text-slate-700 tabular-nums">
                    {formatDateTime(selected.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Referensi Aktivitas</dt>
                  <dd className="mt-0.5">
                    {can('audit.read') ? (
                      <button
                        type="button"
                        onClick={() => onOpenUserAudit(selected.uid)}
                        className="font-medium text-red-700 hover:underline tabular-nums"
                      >
                        {selectedActivityCount} entri audit
                      </button>
                    ) : (
                      <span className="text-slate-500 tabular-nums">{selectedActivityCount}</span>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Form Profil */}
              <form onSubmit={handleSaveProfile} className="space-y-3 border-b border-slate-200 pb-5">
                <h4 className="text-sm font-semibold text-slate-900">Profil &amp; Otorisasi</h4>
                <div>
                  <label htmlFor="eu-name" className="block text-xs font-medium text-slate-700">
                    Nama Lengkap
                  </label>
                  <input
                    id="eu-name"
                    type="text"
                    disabled={!can('users.update')}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="eu-dept" className="block text-xs font-medium text-slate-700">
                      Departemen
                    </label>
                    <input
                      id="eu-dept"
                      type="text"
                      disabled={!can('users.update')}
                      value={editDept}
                      onChange={(e) => setEditDept(e.target.value)}
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="eu-pos" className="block text-xs font-medium text-slate-700">
                      Jabatan
                    </label>
                    <input
                      id="eu-pos"
                      type="text"
                      disabled={!can('users.update')}
                      value={editPos}
                      onChange={(e) => setEditPos(e.target.value)}
                      className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 pt-1 text-sm">
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!can('users.update')}
                      checked={editVerified}
                      onChange={(e) => setEditVerified(e.target.checked)}
                      className="h-4 w-4 accent-red-700"
                    />
                    <span>Email terverifikasi</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!can('users.update') || currentUser?.uid === selected.uid}
                      checked={editAllowlisted}
                      onChange={(e) => setEditAllowlisted(e.target.checked)}
                      className="h-4 w-4 accent-red-700"
                    />
                    <span>Daftar izin aktif</span>
                  </label>
                </div>
                {can('users.update') && (
                  <button
                    type="submit"
                    disabled={savingDetail}
                    className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Simpan Profil
                  </button>
                )}
              </form>

              {/* Penetapan Peran */}
              {can('roles.assign') && (
                <div className="space-y-3 border-b border-slate-200 pb-5">
                  <h4 className="text-sm font-semibold text-slate-900">Penetapan Peran (RBAC)</h4>
                  <p className="text-xs text-slate-600">
                    {isFirebase
                      ? 'Perubahan peran dicatat di jejak audit sistem. Pengguna tidak dapat mengubah peran milik sendiri.'
                      : 'Perubahan peran segera mencabut sesi aktif pengguna dan dicatat di jejak audit. Anda tidak dapat mengubah peran milik sendiri.'}
                  </p>
                  <div className="flex gap-2">
                    <select
                      aria-label="Pilih peran pengguna"
                      disabled={currentUser?.uid === selected.uid}
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as RoleCode)}
                      className="block flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                    >
                      {ROLE_LIST.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={
                        savingDetail ||
                        currentUser?.uid === selected.uid ||
                        editRole === selected.role
                      }
                      onClick={() => void handleAssignRole()}
                      className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      Tetapkan
                    </button>
                  </div>
                </div>
              )}

              {/* Reset kata sandi (khusus mode server lokal) */}
              {can('users.update') && (
                isFirebase ? (
                  <div className="space-y-1.5 border-b border-slate-200 pb-5">
                    <h4 className="text-sm font-semibold text-slate-900">Kredensial Masuk</h4>
                    <p className="text-xs text-slate-600">
                      Akun ini terhubung ke autentikasi Google / Firebase. Pemulihan kata sandi
                      dikelola langsung melalui penyedia akun Google pengguna.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleAdminResetPassword} className="space-y-3 border-b border-slate-200 pb-5">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Penetapan Ulang Kata Sandi
                    </h4>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        minLength={8}
                        value={resetPwd}
                        onChange={(e) => setResetPwd(e.target.value)}
                        placeholder="Kata sandi baru (min. 8 karakter)"
                        aria-label="Kata sandi baru"
                        className="block flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={savingDetail || resetPwd.length < 8}
                        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        Atur Ulang
                      </button>
                    </div>
                  </form>
                )
              )}

              {/* Penangguhan / aktivasi akun */}
              {can('users.suspend') && currentUser?.uid !== selected.uid && (
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-slate-900">Status Akses Akun</h4>
                  <p className="text-xs text-slate-600">
                    Gunakan penangguhan daripada penghapusan permanen untuk menjaga integritas data
                    operasional historis.
                  </p>
                  {selected.accountStatus === 'suspended' ? (
                    <button
                      type="button"
                      onClick={() => setStatusTarget({ user: selected, nextStatus: 'active' })}
                      className="mt-2 rounded-md border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Aktifkan Kembali Akun
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStatusTarget({ user: selected, nextStatus: 'suspended' })}
                      className="mt-2 rounded-md border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Tangguhkan Akun
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.nextStatus === 'suspended'
            ? 'Konfirmasi Penangguhan Akun'
            : 'Konfirmasi Aktivasi Akun'
        }
        description={
          statusTarget?.nextStatus === 'suspended'
            ? `Akun ${statusTarget.user.email} akan ditangguhkan dan akses operasionalnya segera dicabut.`
            : `Akun ${statusTarget?.user.email} akan diaktifkan kembali untuk mengakses layanan CGK.`
        }
        confirmLabel={statusTarget?.nextStatus === 'suspended' ? 'Tangguhkan' : 'Aktifkan'}
        danger={statusTarget?.nextStatus === 'suspended'}
        busy={statusBusy}
        onCancel={() => {
          setStatusTarget(null);
          setStatusReason('');
        }}
        onConfirm={() => void handleConfirmStatus()}
      >
        <label htmlFor="status-reason" className="block text-xs font-medium text-slate-700">
          Alasan perubahan status (dicatat di jejak audit)
        </label>
        <input
          id="status-reason"
          type="text"
          value={statusReason}
          onChange={(e) => setStatusReason(e.target.value)}
          placeholder="Contoh: Mutasi personel / evaluasi keamanan"
          className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </ConfirmDialog>
    </div>
  );
}
