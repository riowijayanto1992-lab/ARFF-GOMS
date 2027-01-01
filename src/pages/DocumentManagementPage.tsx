import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  History,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AuditEvent, DeletionDecision, DocumentRecord, DocumentVersion } from '../../shared/types.ts';
import {
  documentApprovalStatusLabel,
  documentProcessingStatusLabel,
  fileSecurityStatusLabel,
  knowledgePublicationStatusLabel,
  QUARANTINE_NOTICE_TEXT,
  regulatoryValidityStatusLabel,
  resolveStage1FiveDimensions,
} from '../../shared/documentLifecycle.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatBytes, formatDateTime, triggerBlobDownload } from '../utils/format.ts';
import { resolveConfidentialityDisplay } from '../utils/sourceLocator.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { TableSkeleton } from '../components/LoadingSkeleton.tsx';
import {
  documentStatusLabel,
  documentStatusTone,
  fiveDimensionTone,
  StatusText,
} from '../components/StatusText.tsx';

const DOC_TYPES = [
  'SOP / Prosedur',
  'Kebijakan / Tata Kelola',
  'Referensi Regulasi',
  'Dokumen Latihan Darurat',
  'Catatan Keselamatan / Risiko',
  'Bukti Audit',
  'Perencanaan / Anggaran',
  'Lainnya',
];

const MODULE_OPTIONS = [
  { code: 'TATA_KELOLA', label: 'Tata Kelola' },
  { code: 'LATIHAN', label: 'Latihan Darurat' },
  { code: 'KESELAMATAN_RISIKO', label: 'Keselamatan & Risiko' },
  { code: 'REGULASI_PUSTAKA', label: 'Regulasi & Pustaka' },
  { code: 'ANGGARAN_RENCANA', label: 'Anggaran & Rencana' },
  { code: 'KESIAPSIAGAAN_AUDIT', label: 'Audit Kesiapsiagaan' },
];

function getModuleLabel(code: string): string {
  return MODULE_OPTIONS.find((m) => m.code === code)?.label ?? code;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function DocumentManagementPage() {
  const { user: currentUser, sessionMode, can } = useAuth();
  const { notify } = useToast();
  const isFirebase = sessionMode === 'firebase';

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal unggah dokumen baru
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [moduleCode, setModuleCode] = useState('TATA_KELOLA');
  const [version, setVersion] = useState('1.0');
  const [description, setDescription] = useState('');

  // Modal pratinjau
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewSubtitle, setPreviewSubtitle] = useState('');
  const [previewMime, setPreviewMime] = useState('');
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewStoragePath, setPreviewStoragePath] = useState('');
  const [previewDocId, setPreviewDocId] = useState('');
  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Modal ubah metadata
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [editModule, setEditModule] = useState('');
  const [editVersion, setEditVersion] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  // Panel riwayat versi & unggah revisi baru
  const [historyDoc, setHistoryDoc] = useState<DocumentRecord | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [docAudits, setDocAudits] = useState<AuditEvent[]>([]);
  const [revFile, setRevFile] = useState<File | null>(null);
  const [revVersion, setRevVersion] = useState('');
  const [revNote, setRevNote] = useState('');
  const [revBusy, setRevBusy] = useState(false);

  // Dialog pengajuan penghapusan
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Dialog keputusan persetujuan/penolakan penghapusan
  const [decisionTarget, setDecisionTarget] = useState<DocumentRecord | null>(null);
  const [decisionChoice, setDecisionChoice] = useState<DeletionDecision>('approved');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters = {
        search: search || undefined,
        moduleCode: moduleFilter || undefined,
        status: statusFilter || undefined,
      };
      if (isFirebase) {
        setDocs(await firebaseData.listDocuments(filters));
      } else {
        const res = await api.documents.list(filters);
        setDocs(res.items);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat daftar dokumen.'));
    } finally {
      setLoading(false);
    }
  }, [isFirebase, search, moduleFilter, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(timer);
  }, [load]);

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewOpen(false);
  };

  const fetchBlob = async (opts: {
    documentId: string;
    versionId?: string | null;
    storagePath: string;
    inline: boolean;
  }) => {
    if (isFirebase) {
      return firebaseData.fetchStorageBlob(opts.storagePath);
    }
    if (opts.versionId) {
      return api.documents.fetchVersionBlob(opts.documentId, opts.versionId, opts.inline);
    }
    return api.documents.fetchBlob(opts.documentId, opts.inline);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !currentUser) {
      notify('error', 'File belum dipilih');
      return;
    }
    setUploadBusy(true);
    try {
      if (isFirebase) {
        await firebaseData.uploadDocument(currentUser, {
          file,
          documentName: docName.trim() || file.name,
          documentType: docType,
          moduleCode,
          version: version.trim() || '1.0',
          description: description.trim(),
        });
      } else {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentName', docName.trim() || file.name);
        formData.append('documentType', docType);
        formData.append('moduleCode', moduleCode);
        formData.append('version', version.trim() || '1.0');
        formData.append('description', description.trim());
        await api.documents.upload(formData);
      }
      notify('success', 'Dokumen berhasil diunggah', 'Metadata, versi awal, dan jejak audit telah disimpan.');
      setUploadOpen(false);
      setFile(null);
      setDocName('');
      setDescription('');
      setVersion('1.0');
      await load();
    } catch (err) {
      notify('error', 'Unggahan ditolak', getErrorMessage(err, 'Gagal mengunggah dokumen.'));
    } finally {
      setUploadBusy(false);
    }
  };

  const handleDownload = async (opts: {
    documentId: string;
    versionId?: string | null;
    storagePath: string;
    originalFileName: string;
  }) => {
    try {
      const { blob } = await fetchBlob({ ...opts, inline: false });
      triggerBlobDownload(blob, opts.originalFileName);
    } catch (err) {
      notify('error', 'Gagal mengunduh dokumen', getErrorMessage(err, 'Terjadi kesalahan.'));
    }
  };

  const handlePreview = async (opts: {
    title: string;
    subtitle: string;
    mimeType: string;
    originalFileName: string;
    storagePath: string;
    documentId: string;
    versionId?: string | null;
  }) => {
    setPreviewTitle(opts.title);
    setPreviewSubtitle(opts.subtitle);
    setPreviewMime(opts.mimeType);
    setPreviewFileName(opts.originalFileName);
    setPreviewStoragePath(opts.storagePath);
    setPreviewDocId(opts.documentId);
    setPreviewVersionId(opts.versionId ?? null);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewUrl(null);
    setPreviewText(null);
    try {
      const { blob, contentType } = await fetchBlob({
        documentId: opts.documentId,
        versionId: opts.versionId,
        storagePath: opts.storagePath,
        inline: true,
      });
      if (contentType.startsWith('text/')) {
        setPreviewText(await blob.text());
      } else if (contentType.startsWith('image/') || contentType === 'application/pdf') {
        setPreviewUrl(URL.createObjectURL(blob));
      } else {
        setPreviewText('Pratinjau langsung tidak tersedia untuk format ini. Gunakan tombol Unduh.');
      }
    } catch (err) {
      notify('error', 'Gagal memuat pratinjau', getErrorMessage(err, 'Terjadi kesalahan.'));
      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const openEdit = (doc: DocumentRecord) => {
    setEditDoc(doc);
    setEditName(doc.documentName);
    setEditType(doc.documentType);
    setEditModule(doc.moduleCode);
    setEditVersion(doc.version);
    setEditDesc(doc.description);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDoc || !currentUser) return;
    setEditBusy(true);
    try {
      if (isFirebase) {
        await firebaseData.updateDocumentMetadata(currentUser, editDoc.documentId, {
          documentName: editName.trim(),
          documentType: editType,
          moduleCode: editModule,
          version: editVersion.trim(),
          description: editDesc.trim(),
        });
      } else {
        await api.documents.update(editDoc.documentId, {
          documentName: editName.trim(),
          documentType: editType,
          moduleCode: editModule,
          version: editVersion.trim(),
          description: editDesc.trim(),
        });
      }
      notify('success', 'Metadata dokumen diperbarui');
      setEditDoc(null);
      await load();
    } catch (err) {
      notify('error', 'Gagal memperbarui metadata', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setEditBusy(false);
    }
  };

  const openHistory = async (doc: DocumentRecord) => {
    setHistoryDoc(doc);
    setRevFile(null);
    setRevVersion('');
    setRevNote('');
    setDocAudits([]);
    setVersionsLoading(true);
    try {
      if (isFirebase) {
        setVersions(await firebaseData.listDocumentVersions(doc.documentId));
      } else {
        const res = await api.documents.listVersions(doc.documentId);
        setVersions(res.items);
      }
      if (!isFirebase && can('audit.read')) {
        try {
          const auditRes = await api.audit.list({ resourceType: 'document', pageSize: 30 });
          setDocAudits(auditRes.items.filter((ev) => ev.resourceId === doc.documentId));
        } catch {
          setDocAudits([]);
        }
      }
    } catch (err) {
      notify('error', 'Gagal memuat riwayat versi', getErrorMessage(err, 'Terjadi kesalahan.'));
      setVersions([]);
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleUploadVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyDoc || !currentUser || !revFile) {
      notify('error', 'Pilih file revisi terlebih dahulu');
      return;
    }
    if (revNote.trim().length < 3) {
      notify('error', 'Catatan perubahan minimal 3 karakter');
      return;
    }
    setRevBusy(true);
    try {
      let updatedDoc: DocumentRecord;
      if (isFirebase) {
        const res = await firebaseData.uploadDocumentVersion(currentUser, historyDoc.documentId, {
          file: revFile,
          version: revVersion.trim(),
          changeNote: revNote.trim(),
        });
        updatedDoc = res.document;
        setVersions(await firebaseData.listDocumentVersions(historyDoc.documentId));
      } else {
        const fd = new FormData();
        fd.append('file', revFile);
        fd.append('version', revVersion.trim());
        fd.append('changeNote', revNote.trim());
        const res = await api.documents.uploadVersion(historyDoc.documentId, fd);
        updatedDoc = res.document;
        const verList = await api.documents.listVersions(historyDoc.documentId);
        setVersions(verList.items);
      }
      setHistoryDoc(updatedDoc);
      setRevFile(null);
      setRevVersion('');
      setRevNote('');
      notify('success', `Versi ${updatedDoc.version} berhasil diunggah`, 'Riwayat versi sebelumnya tetap tersimpan.');
      await load();
    } catch (err) {
      notify('error', 'Gagal mengunggah revisi', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setRevBusy(false);
    }
  };

  const handleConfirmDeleteRequest = async () => {
    if (!deleteTarget || !currentUser) return;
    if (deleteReason.trim().length < 5) {
      notify('error', 'Alasan minimal 5 karakter');
      return;
    }
    setDeleteBusy(true);
    try {
      if (isFirebase) {
        await firebaseData.requestDeletion(currentUser, deleteTarget.documentId, deleteReason.trim());
      } else {
        await api.documents.requestDeletion(deleteTarget.documentId, deleteReason.trim());
      }
      notify(
        'success',
        'Permintaan penghapusan diajukan',
        'File historis tetap dipertahankan hingga disetujui atau ditolak oleh administrator.'
      );
      setDeleteTarget(null);
      setDeleteReason('');
      await load();
    } catch (err) {
      notify('error', 'Gagal mengajukan penghapusan', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleConfirmDecision = async () => {
    if (!decisionTarget || !currentUser) return;
    if (decisionNote.trim().length < 5) {
      notify('error', 'Catatan keputusan minimal 5 karakter');
      return;
    }
    setDecisionBusy(true);
    try {
      if (isFirebase) {
        await firebaseData.decideDeletion(
          currentUser,
          decisionTarget.documentId,
          decisionChoice,
          decisionNote.trim()
        );
      } else {
        await api.documents.decideDeletion(
          decisionTarget.documentId,
          decisionChoice,
          decisionNote.trim()
        );
      }
      notify(
        'success',
        decisionChoice === 'approved'
          ? 'Permintaan disetujui — dokumen diarsipkan'
          : 'Permintaan ditolak — dokumen dipulihkan ke Aktif',
        'Seluruh file dan riwayat versi tetap aman.'
      );
      setDecisionTarget(null);
      setDecisionNote('');
      await load();
    } catch (err) {
      notify('error', 'Gagal menyimpan keputusan', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setDecisionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Manajemen Dokumen CGK
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Penyimpanan privat berbasis otorisasi CGK dengan riwayat multi-versi, karantina
            fail-closed otomatis, dan alur persetujuan penghapusan (tanpa menghapus file historis).
            Pemindaian malware otomatis belum terintegrasi.
          </p>
        </div>
        {can('documents.upload') && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 sm:self-auto"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Unggah Dokumen</span>
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <label htmlFor="doc-search" className="sr-only">
            Cari dokumen
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="doc-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama dokumen, ID, tipe, atau pengunggah..."
            className="block w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter modul"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Modul</option>
            {MODULE_OPTIONS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter status dokumen"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="quarantined">Dikarantina</option>
            <option value="active">Aktif</option>
            <option value="deletion_requested">Menunggu Persetujuan Hapus</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : docs.length === 0 ? (
        <EmptyState
          title="Belum ada dokumen tersimpan"
          description="Unggah dokumen resmi (PDF, PNG, JPG, TXT, CSV, DOCX, XLSX) untuk memulai repositori CGK."
          action={
            can('documents.upload') ? (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Unggah Dokumen Pertama
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Dokumen</th>
                <th className="px-4 py-3">Tipe / Modul</th>
                <th className="px-4 py-3">Kerahasiaan</th>
                <th className="px-4 py-3">Versi</th>
                <th className="px-4 py-3">Ukuran</th>
                <th className="px-4 py-3">Pemilik &amp; Tanggal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.documentId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{doc.documentName}</p>
                    <p className="font-mono text-[11px] text-slate-500">{doc.originalFileName}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-slate-900">{doc.documentType}</p>
                    <p className="text-slate-500">{getModuleLabel(doc.moduleCode)}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {(() => {
                      const conf = resolveConfidentialityDisplay(
                        doc as { confidentialityLevel?: null; isRestricted?: boolean }
                      );
                      return <StatusText label={conf.label} tone={conf.tone} className="text-[11px]" />;
                    })()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                    <button
                      type="button"
                      onClick={() => void openHistory(doc)}
                      className="inline-flex items-center gap-1 text-red-700 hover:underline"
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        v{doc.version} ({doc.versionCount})
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                    {formatBytes(doc.fileSize)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    <p className="text-slate-900">{doc.ownerName}</p>
                    <p className="font-mono text-[11px] tabular-nums">
                      {formatDateTime(doc.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-0.5">
                      <StatusText
                        label={documentStatusLabel(doc.status)}
                        tone={documentStatusTone(doc.status)}
                      />
                      <span className="text-[11px] text-slate-500">
                        Keamanan:{' '}
                        <StatusText
                          label={fileSecurityStatusLabel(resolveStage1FiveDimensions(doc).fileSecurityStatus)}
                          tone={fiveDimensionTone(resolveStage1FiveDimensions(doc).fileSecurityStatus)}
                          className="text-[11px]"
                        />
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3 text-xs">
                      {resolveStage1FiveDimensions(doc).fileSecurityStatus === 'CLEAN' ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handlePreview({
                                title: doc.documentName,
                                subtitle: `${doc.originalFileName} · v${doc.version} · ${doc.mimeType} · ${formatBytes(doc.fileSize)}`,
                                mimeType: doc.mimeType,
                                originalFileName: doc.originalFileName,
                                storagePath: doc.storagePath,
                                documentId: doc.documentId,
                              })
                            }
                            aria-label={`Pratinjau ${doc.documentName}`}
                            className="text-slate-600 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDownload({
                                documentId: doc.documentId,
                                storagePath: doc.storagePath,
                                originalFileName: doc.originalFileName,
                              })
                            }
                            aria-label={`Unduh ${doc.documentName}`}
                            className="text-slate-600 hover:text-slate-900"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <span
                          title={QUARANTINE_NOTICE_TEXT}
                          className="text-[11px] font-medium text-amber-700"
                        >
                          Diblokir
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void openHistory(doc)}
                        aria-label={`Riwayat versi ${doc.documentName}`}
                        className="font-medium text-slate-700 hover:text-slate-900"
                      >
                        Versi
                      </button>
                      {can('documents.update') && doc.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => openEdit(doc)}
                          className="font-medium text-slate-700 hover:text-slate-900"
                        >
                          Ubah
                        </button>
                      )}
                      {can('documents.delete') && doc.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          aria-label={`Ajukan penghapusan ${doc.documentName}`}
                          className="text-red-700 hover:text-red-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      {can('documents.delete') && doc.status === 'deletion_requested' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDecisionTarget(doc);
                            setDecisionChoice('approved');
                            setDecisionNote('');
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tinjau</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Unggah Dokumen Baru */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Unggah Dokumen Baru
              </h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Tutup dialog"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUpload} className="mt-4 space-y-4">
              <div>
                <label htmlFor="doc-file" className="block text-xs font-medium text-slate-700">
                  Pilih File (.pdf, .png, .jpg, .txt, .csv, .docx, .xlsx — maks. 50 MB)
                </label>
                <input
                  id="doc-file"
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    setFile(picked);
                    if (picked && !docName) {
                      setDocName(picked.name.replace(/\.[^.]+$/, ''));
                    }
                  }}
                  className="mt-1.5 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
                />
              </div>

              <div>
                <label htmlFor="doc-name" className="block text-xs font-medium text-slate-700">
                  Nama Dokumen
                </label>
                <input
                  id="doc-name"
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="doc-type" className="block text-xs font-medium text-slate-700">
                    Tipe Dokumen
                  </label>
                  <select
                    id="doc-type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    {DOC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="doc-mod" className="block text-xs font-medium text-slate-700">
                    Modul Terkait
                  </label>
                  <select
                    id="doc-mod"
                    value={moduleCode}
                    onChange={(e) => setModuleCode(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                  >
                    {MODULE_OPTIONS.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="doc-ver" className="block text-xs font-medium text-slate-700">
                    Versi Awal
                  </label>
                  <input
                    id="doc-ver"
                    type="text"
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="doc-desc" className="block text-xs font-medium text-slate-700">
                  Keterangan (opsional)
                </label>
                <textarea
                  id="doc-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploadBusy}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {uploadBusy ? 'Mengunggah...' : 'Unggah'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ubah Metadata */}
      {editDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Ubah Metadata Dokumen
              </h3>
              <button
                type="button"
                onClick={() => setEditDoc(null)}
                aria-label="Tutup dialog"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="ed-name" className="block text-xs font-medium text-slate-700">
                  Nama Dokumen
                </label>
                <input
                  id="ed-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select
                  aria-label="Tipe dokumen"
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Modul terkait"
                  value={editModule}
                  onChange={(e) => setEditModule(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {MODULE_OPTIONS.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  aria-label="Versi"
                  value={editVersion}
                  onChange={(e) => setEditVersion(e.target.value)}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                rows={3}
                aria-label="Keterangan"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditDoc(null)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {editBusy ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Panel Riwayat Versi & Unggah Revisi Baru */}
      {historyDoc && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                  Riwayat Versi: {historyDoc.documentName}
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  Versi aktif: v{historyDoc.version} · Total {historyDoc.versionCount} versi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryDoc(null)}
                aria-label="Tutup riwayat versi"
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {(() => {
                const dims = resolveStage1FiveDimensions(historyDoc);
                return (
                  <div className="space-y-3">
                    {dims.fileSecurityStatus !== 'CLEAN' && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                        {QUARANTINE_NOTICE_TEXT}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] text-slate-500">Keamanan File</p>
                        <StatusText
                          label={fileSecurityStatusLabel(dims.fileSecurityStatus)}
                          tone={fiveDimensionTone(dims.fileSecurityStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Pemrosesan Dokumen</p>
                        <StatusText
                          label={documentProcessingStatusLabel(dims.processingStatus)}
                          tone={fiveDimensionTone(dims.processingStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Persetujuan</p>
                        <StatusText
                          label={documentApprovalStatusLabel(dims.approvalStatus)}
                          tone={fiveDimensionTone(dims.approvalStatus)}
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Keberlakuan</p>
                        <StatusText
                          label={regulatoryValidityStatusLabel(dims.validityStatus)}
                          tone={fiveDimensionTone(dims.validityStatus)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-[11px] text-slate-500">Publikasi Pengetahuan</p>
                        <StatusText
                          label={knowledgePublicationStatusLabel(dims.publicationStatus)}
                          tone={fiveDimensionTone(dims.publicationStatus)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {can('documents.upload') && (historyDoc.status === 'active' || historyDoc.status === 'quarantined') && (
                <form
                  onSubmit={handleUploadVersion}
                  className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <h4 className="text-sm font-semibold text-slate-900">Unggah Revisi Baru</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="rev-file" className="block text-xs font-medium text-slate-700">
                        File Revisi
                      </label>
                      <input
                        id="rev-file"
                        type="file"
                        required
                        accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx"
                        onChange={(e) => setRevFile(e.target.files?.[0] ?? null)}
                        className="mt-1 block w-full text-xs text-slate-700 file:mr-2 file:rounded file:border file:border-slate-300 file:bg-white file:px-2.5 file:py-1 file:text-xs file:font-medium"
                      />
                    </div>
                    <div>
                      <label htmlFor="rev-ver" className="block text-xs font-medium text-slate-700">
                        Nomor Versi
                      </label>
                      <input
                        id="rev-ver"
                        type="text"
                        required
                        placeholder="mis. 1.1"
                        value={revVersion}
                        onChange={(e) => setRevVersion(e.target.value)}
                        className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="rev-note" className="block text-xs font-medium text-slate-700">
                      Catatan Perubahan (min. 3 karakter)
                    </label>
                    <input
                      id="rev-note"
                      type="text"
                      required
                      minLength={3}
                      value={revNote}
                      onChange={(e) => setRevNote(e.target.value)}
                      placeholder="Contoh: Pembaruan prosedur koordinasi darurat"
                      className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={revBusy}
                      className="rounded-md bg-red-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      {revBusy ? 'Mengunggah...' : 'Simpan Revisi Baru'}
                    </button>
                  </div>
                </form>
              )}

              <div>
                <h4 className="mb-3 text-sm font-semibold text-slate-900">Daftar Versi Tersimpan</h4>
                {versionsLoading ? (
                  <p className="text-sm text-slate-500">Memuat riwayat versi...</p>
                ) : versions.length === 0 ? (
                  <p className="text-sm text-slate-500">Belum ada catatan versi untuk dokumen ini.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                    {versions.map((ver) => {
                      const isCurrent = ver.versionId === historyDoc.currentVersionId;
                      return (
                        <li key={ver.versionId} className="space-y-2 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-semibold text-slate-900">
                                  v{ver.version}
                                </span>
                                {isCurrent && (
                                  <StatusText label="Versi Aktif" tone="positive" />
                                )}
                              </div>
                              <p className="mt-0.5 font-mono text-xs text-slate-600 truncate">
                                {ver.originalFileName} · {formatBytes(ver.fileSize)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              {(ver.fileSecurityStatus ?? resolveStage1FiveDimensions(historyDoc).fileSecurityStatus) === 'CLEAN' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handlePreview({
                                        title: `${historyDoc.documentName} (v${ver.version})`,
                                        subtitle: `${ver.originalFileName} · ${ver.mimeType} · ${formatBytes(ver.fileSize)}`,
                                        mimeType: ver.mimeType,
                                        originalFileName: ver.originalFileName,
                                        storagePath: ver.storagePath,
                                        documentId: historyDoc.documentId,
                                        versionId: ver.versionId,
                                      })
                                    }
                                    aria-label={`Pratinjau versi ${ver.version}`}
                                    className="text-slate-600 hover:text-slate-900"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDownload({
                                        documentId: historyDoc.documentId,
                                        versionId: ver.versionId,
                                        storagePath: ver.storagePath,
                                        originalFileName: ver.originalFileName,
                                      })
                                    }
                                    aria-label={`Unduh versi ${ver.version}`}
                                    className="text-slate-600 hover:text-slate-900"
                                  >
                                    <Download className="h-4 w-4" />
                                  </button>
                                </>
                              ) : (
                                <span
                                  title={QUARANTINE_NOTICE_TEXT}
                                  className="text-[11px] font-medium text-amber-700"
                                >
                                  Dikarantina
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-slate-700">{ver.changeNote}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            Diunggah oleh {ver.uploadedByName} · {formatDateTime(ver.createdAt)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {can('audit.read') && docAudits.length > 0 && (
                <div>
                  <h4 className="mb-3 text-sm font-semibold text-slate-900">Riwayat Perubahan Status (Audit Trail)</h4>
                  <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-xs">
                    {docAudits.map((ev) => (
                      <li key={ev.eventId} className="space-y-1 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900">{ev.action}</span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {formatDateTime(ev.timestamp)}
                          </span>
                        </div>
                        <p className="text-slate-600">
                          {ev.actorEmail} ({ev.actorRole}) · Hasil: {ev.result}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="flex h-[85vh] w-full max-w-4xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                  {previewTitle}
                </h3>
                <p className="font-mono text-xs text-slate-500 truncate">{previewSubtitle}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleDownload({
                      documentId: previewDocId,
                      versionId: previewVersionId,
                      storagePath: previewStoragePath,
                      originalFileName: previewFileName,
                    })
                  }
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Unduh
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Tutup pratinjau"
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              {previewLoading ? (
                <p className="text-center text-sm text-slate-600">Memuat pratinjau...</p>
              ) : previewText !== null ? (
                <pre className="whitespace-pre-wrap rounded border border-slate-200 bg-white p-4 font-mono text-xs text-slate-800">
                  {previewText}
                </pre>
              ) : previewUrl && previewMime.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={previewTitle}
                  className="mx-auto max-h-full rounded border border-slate-200 bg-white"
                />
              ) : previewUrl && previewMime === 'application/pdf' ? (
                <iframe
                  src={previewUrl}
                  title={previewTitle}
                  className="h-full w-full rounded border border-slate-200 bg-white"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Dialog Pengajuan Penghapusan */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Ajukan Permintaan Penghapusan Dokumen"
        description={`Dokumen "${deleteTarget?.documentName ?? ''}" akan ditandai sebagai Menunggu Persetujuan Hapus. File historis tidak langsung dihapus tanpa keputusan administrator.`}
        confirmLabel="Ajukan Penghapusan"
        danger
        busy={deleteBusy}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteReason('');
        }}
        onConfirm={() => void handleConfirmDeleteRequest()}
      >
        <label htmlFor="del-reason" className="block text-xs font-medium text-slate-700">
          Alasan permintaan penghapusan (wajib, min. 5 karakter)
        </label>
        <textarea
          id="del-reason"
          rows={2}
          value={deleteReason}
          onChange={(e) => setDeleteReason(e.target.value)}
          placeholder="Contoh: Digantikan oleh revisi SOP v2.0"
          className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </ConfirmDialog>

      {/* Dialog Keputusan Persetujuan / Penolakan Penghapusan */}
      <ConfirmDialog
        open={Boolean(decisionTarget)}
        title="Tinjau Permintaan Penghapusan Dokumen"
        description={`Dokumen "${decisionTarget?.documentName ?? ''}" memiliki permintaan penghapusan. Menyetujui akan memindahkan dokumen ke status Diarsipkan tanpa menghapus file historis; menolak akan memulihkannya ke status Aktif.`}
        confirmLabel={decisionChoice === 'approved' ? 'Setujui & Arsipkan' : 'Tolak & Pulihkan'}
        danger={decisionChoice === 'approved'}
        busy={decisionBusy}
        onCancel={() => {
          setDecisionTarget(null);
          setDecisionNote('');
        }}
        onConfirm={() => void handleConfirmDecision()}
      >
        {decisionTarget && (
          <div className="space-y-4">
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-slate-800">
              <p className="font-semibold text-amber-800">Alasan Pengajuan:</p>
              <p className="mt-0.5">{decisionTarget.deletionReason || 'Tidak disebutkan'}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-600 tabular-nums">
                Diajukan: {formatDateTime(decisionTarget.deletionRequestedAt)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDecisionChoice('approved')}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                  decisionChoice === 'approved'
                    ? 'border-red-700 bg-red-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Setujui (Arsipkan)
              </button>
              <button
                type="button"
                onClick={() => setDecisionChoice('rejected')}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                  decisionChoice === 'rejected'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Tolak (Pulihkan Aktif)
              </button>
            </div>

            <div>
              <label htmlFor="dec-note" className="block text-xs font-medium text-slate-700">
                Catatan keputusan administrator (wajib, min. 5 karakter)
              </label>
              <textarea
                id="dec-note"
                rows={2}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Contoh: Disetujui untuk diarsipkan sesuai jadwal retensi SOP."
                className="mt-1.5 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
