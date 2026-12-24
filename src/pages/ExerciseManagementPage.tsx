import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Edit3,
  Plus,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ATTENDANCE_STATUS_OPTIONS,
  EXERCISE_STATUS_OPTIONS,
  SCENARIO_CATEGORY_OPTIONS,
  SCENARIO_LEVEL_OPTIONS,
  SCENARIO_STATUS_OPTIONS,
  attendanceStatusLabel,
  exerciseStatusLabel,
  scenarioCategoryLabel,
  scenarioLevelLabel,
  scenarioStatusLabel,
} from '../../shared/exerciseLabels.ts';
import type {
  AepScenario,
  AepScenarioCategory,
  AepScenarioLevel,
  AepScenarioStatus,
  AttendanceRecord,
  AttendanceStatus,
  ExerciseRecord,
  ExerciseStatus,
} from '../../shared/types.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { triggerBlobDownload } from '../utils/format.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';
import { TableSkeleton } from '../components/LoadingSkeleton.tsx';
import {
  StatusText,
  attendanceStatusTone,
  exerciseStatusTone,
  scenarioStatusTone,
} from '../components/StatusText.tsx';

type ActiveTab = 'schedules' | 'scenarios' | 'attendance';

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ExerciseManagementPage() {
  const { user, sessionMode, can } = useAuth();
  const { notify } = useToast();
  const isFirebase = sessionMode === 'firebase';
  const canManage = can('exercises.manage');
  const canAttendance = can('exercises.attendance');

  const [activeTab, setActiveTab] = useState<ActiveTab>('schedules');
  const [scenarios, setScenarios] = useState<AepScenario[]>([]);
  const [exercises, setExercises] = useState<ExerciseRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleStatus, setScheduleStatus] = useState('');
  const [scheduleType, setScheduleType] = useState('');
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [scenarioCategory, setScenarioCategory] = useState('');
  const [scenarioLevel, setScenarioLevel] = useState('');
  const [scenarioStatus, setScenarioStatus] = useState('');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceStatusFilter, setAttendanceStatusFilter] = useState('');

  // Scenario modal
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [editingScenario, setEditingScenario] = useState<AepScenario | null>(null);
  const [scCode, setScCode] = useState('');
  const [scTitle, setScTitle] = useState('');
  const [scCategory, setScCategory] = useState<AepScenarioCategory>('kecelakaan_pesawat');
  const [scLevel, setScLevel] = useState<AepScenarioLevel>('full_scale');
  const [scLocation, setScLocation] = useState('');
  const [scObjective, setScObjective] = useState('');
  const [scProcedures, setScProcedures] = useState('');
  const [scUnits, setScUnits] = useState('');
  const [scDuration, setScDuration] = useState(120);
  const [scStatus, setScStatus] = useState<AepScenarioStatus>('aktif');

  // Exercise modal
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<ExerciseRecord | null>(null);
  const [exTitle, setExTitle] = useState('');
  const [exScenarioId, setExScenarioId] = useState('');
  const [exType, setExType] = useState<AepScenarioLevel>('full_scale');
  const [exDate, setExDate] = useState(todayIsoDate());
  const [exStart, setExStart] = useState('08:00');
  const [exEnd, setExEnd] = useState('10:00');
  const [exLocation, setExLocation] = useState('');
  const [exCommander, setExCommander] = useState('');
  const [exShift, setExShift] = useState('');
  const [exTarget, setExTarget] = useState(20);
  const [exNotes, setExNotes] = useState('');

  // Attendance modal
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<AttendanceRecord | null>(null);
  const [attName, setAttName] = useState('');
  const [attNip, setAttNip] = useState('');
  const [attUnit, setAttUnit] = useState('');
  const [attShift, setAttShift] = useState('');
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('hadir');
  const [attTime, setAttTime] = useState('07:45');
  const [attNotes, setAttNotes] = useState('');

  // Confirm dialogs
  const [archiveTarget, setArchiveTarget] = useState<AepScenario | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    exercise: ExerciseRecord;
    nextStatus: ExerciseStatus;
  } | null>(null);

  const loadCoreData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [scList, exList] = isFirebase
        ? await Promise.all([firebaseData.listScenarios({}), firebaseData.listExercises({})])
        : await Promise.all([
            api.exercises.listScenarios({}).then((r) => r.items),
            api.exercises.listExercises({}).then((r) => r.items),
          ]);
      setScenarios(scList);
      setExercises(exList);
      setSelectedExerciseId((prev) => {
        if (prev && exList.some((e) => e.exerciseId === prev)) return prev;
        return exList[0]?.exerciseId ?? '';
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal memuat data manajemen latihan darurat.'));
    } finally {
      setLoading(false);
    }
  }, [isFirebase]);

  const loadAttendance = useCallback(
    async (exerciseId: string) => {
      if (!exerciseId) {
        setAttendance([]);
        return;
      }
      setAttendanceLoading(true);
      try {
        const items = isFirebase
          ? await firebaseData.listAttendance(exerciseId)
          : (await api.exercises.listAttendance(exerciseId)).items;
        setAttendance(items);
      } catch (err) {
        notify('error', 'Gagal memuat daftar kehadiran', getErrorMessage(err, 'Terjadi kesalahan.'));
      } finally {
        setAttendanceLoading(false);
      }
    },
    [isFirebase, notify]
  );

  useEffect(() => {
    void loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    if (selectedExerciseId) {
      void loadAttendance(selectedExerciseId);
    } else {
      setAttendance([]);
    }
  }, [selectedExerciseId, loadAttendance]);

  const filteredScenarios = useMemo(() => {
    const q = scenarioSearch.trim().toLowerCase();
    return scenarios.filter((sc) => {
      if (scenarioCategory && sc.category !== scenarioCategory) return false;
      if (scenarioLevel && sc.level !== scenarioLevel) return false;
      if (scenarioStatus && sc.status !== scenarioStatus) return false;
      if (q) {
        const hay = `${sc.code} ${sc.title} ${sc.location} ${sc.objective} ${sc.requiredUnits.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scenarios, scenarioSearch, scenarioCategory, scenarioLevel, scenarioStatus]);

  const filteredExercises = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (scheduleStatus && ex.status !== scheduleStatus) return false;
      if (scheduleType && ex.exerciseType !== scheduleType) return false;
      if (q) {
        const hay = `${ex.title} ${ex.scenarioCode} ${ex.scenarioTitle} ${ex.location} ${ex.commanderName} ${ex.shiftUnit}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, scheduleSearch, scheduleStatus, scheduleType]);

  const filteredAttendance = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    return attendance.filter((r) => {
      if (attendanceStatusFilter && r.status !== attendanceStatusFilter) return false;
      if (q) {
        const hay = `${r.personnelName} ${r.nip} ${r.unitPosition} ${r.shift}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [attendance, attendanceSearch, attendanceStatusFilter]);

  const selectedExercise = useMemo(
    () => exercises.find((e) => e.exerciseId === selectedExerciseId) ?? null,
    [exercises, selectedExerciseId]
  );

  const activeScenarios = useMemo(
    () => scenarios.filter((s) => s.status !== 'diarsipkan'),
    [scenarios]
  );

  const summary = useMemo(
    () => ({
      total: exercises.length,
      terjadwal: exercises.filter((e) => e.status === 'terjadwal').length,
      berlangsung: exercises.filter((e) => e.status === 'berlangsung').length,
      selesai: exercises.filter((e) => e.status === 'selesai').length,
    }),
    [exercises]
  );

  // ---- Scenario handlers ----
  const openCreateScenario = () => {
    setEditingScenario(null);
    setScCode('');
    setScTitle('');
    setScCategory('kecelakaan_pesawat');
    setScLevel('full_scale');
    setScLocation('');
    setScObjective('');
    setScProcedures('');
    setScUnits('');
    setScDuration(120);
    setScStatus('aktif');
    setScenarioModalOpen(true);
  };

  const openEditScenario = (sc: AepScenario) => {
    setEditingScenario(sc);
    setScCode(sc.code);
    setScTitle(sc.title);
    setScCategory(sc.category);
    setScLevel(sc.level);
    setScLocation(sc.location);
    setScObjective(sc.objective);
    setScProcedures(sc.procedures);
    setScUnits(sc.requiredUnits.join(', '));
    setScDuration(sc.durationMinutes);
    setScStatus(sc.status);
    setScenarioModalOpen(true);
  };

  const handleSaveScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const units = scUnits
        .split(',')
        .map((u) => u.trim())
        .filter((u) => u.length > 0)
        .slice(0, 10);
      const payload = {
        code: scCode,
        title: scTitle,
        category: scCategory,
        level: scLevel,
        location: scLocation,
        objective: scObjective,
        procedures: scProcedures,
        requiredUnits: units,
        durationMinutes: Number(scDuration),
        status: scStatus,
      };
      if (editingScenario) {
        const updated = isFirebase
          ? await firebaseData.updateScenario(user, editingScenario.scenarioId, payload)
          : (await api.exercises.updateScenario(editingScenario.scenarioId, payload)).scenario;
        setScenarios((prev) =>
          prev.map((item) => (item.scenarioId === updated.scenarioId ? updated : item))
        );
        notify('success', 'Skenario AEP diperbarui', `${updated.code} berhasil disimpan.`);
      } else {
        const created = isFirebase
          ? await firebaseData.createScenario(user, payload)
          : (await api.exercises.createScenario(payload)).scenario;
        setScenarios((prev) => [created, ...prev]);
        notify('success', 'Skenario AEP dibuat', `${created.code} siap dijadwalkan.`);
      }
      setScenarioModalOpen(false);
    } catch (err) {
      notify('error', 'Gagal menyimpan skenario AEP', getErrorMessage(err, 'Periksa isian formulir.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleScenarioArchive = async () => {
    if (!user || !archiveTarget) return;
    setSubmitting(true);
    const nextStatus: AepScenarioStatus =
      archiveTarget.status === 'diarsipkan' ? 'aktif' : 'diarsipkan';
    try {
      const updated = isFirebase
        ? await firebaseData.updateScenario(user, archiveTarget.scenarioId, { status: nextStatus })
        : (await api.exercises.updateScenario(archiveTarget.scenarioId, { status: nextStatus })).scenario;
      setScenarios((prev) =>
        prev.map((item) => (item.scenarioId === updated.scenarioId ? updated : item))
      );
      notify(
        'success',
        nextStatus === 'diarsipkan' ? 'Skenario AEP diarsipkan' : 'Skenario AEP diaktifkan',
        updated.code
      );
      setArchiveTarget(null);
    } catch (err) {
      notify('error', 'Gagal memperbarui status skenario', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Exercise handlers ----
  const openCreateExercise = (fromScenario?: AepScenario) => {
    if (!fromScenario && activeScenarios.length === 0) {
      notify(
        'warning',
        'Skenario AEP belum tersedia',
        'Buat minimal satu skenario AEP aktif terlebih dahulu sebelum menjadwalkan latihan.'
      );
      setActiveTab('scenarios');
      return;
    }
    const chosen = fromScenario ?? activeScenarios[0];
    setEditingExercise(null);
    setExTitle(fromScenario ? `Latihan ${fromScenario.title}` : '');
    setExScenarioId(chosen?.scenarioId ?? '');
    setExType(chosen?.level ?? 'full_scale');
    setExDate(todayIsoDate());
    setExStart('08:00');
    setExEnd('10:00');
    setExLocation(chosen?.location ?? '');
    setExCommander('');
    setExShift('');
    setExTarget(20);
    setExNotes('');
    setExerciseModalOpen(true);
  };

  const openEditExercise = (ex: ExerciseRecord) => {
    setEditingExercise(ex);
    setExTitle(ex.title);
    setExScenarioId(ex.scenarioId);
    setExType(ex.exerciseType);
    setExDate(ex.scheduledDate);
    setExStart(ex.startTime);
    setExEnd(ex.endTime);
    setExLocation(ex.location);
    setExCommander(ex.commanderName);
    setExShift(ex.shiftUnit);
    setExTarget(ex.targetParticipants);
    setExNotes(ex.notes);
    setExerciseModalOpen(true);
  };

  const handleSaveExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const payload = {
        title: exTitle,
        scenarioId: exScenarioId,
        exerciseType: exType,
        scheduledDate: exDate,
        startTime: exStart,
        endTime: exEnd,
        location: exLocation,
        commanderName: exCommander,
        shiftUnit: exShift,
        targetParticipants: Number(exTarget),
        notes: exNotes,
      };
      if (editingExercise) {
        const updated = isFirebase
          ? await firebaseData.updateExercise(user, editingExercise.exerciseId, payload)
          : (await api.exercises.updateExercise(editingExercise.exerciseId, payload)).exercise;
        setExercises((prev) =>
          prev.map((item) => (item.exerciseId === updated.exerciseId ? updated : item))
        );
        notify('success', 'Jadwal latihan diperbarui', updated.title);
      } else {
        const created = isFirebase
          ? await firebaseData.createExercise(user, payload)
          : (await api.exercises.createExercise(payload)).exercise;
        setExercises((prev) => [created, ...prev]);
        setSelectedExerciseId(created.exerciseId);
        setActiveTab('schedules');
        notify('success', 'Latihan PKP-PK dijadwalkan', `${created.title} (${created.scheduledDate})`);
      }
      setExerciseModalOpen(false);
    } catch (err) {
      notify('error', 'Gagal menyimpan jadwal latihan', getErrorMessage(err, 'Periksa isian formulir.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmExerciseStatus = async () => {
    if (!user || !statusTarget) return;
    setSubmitting(true);
    try {
      const updated = isFirebase
        ? await firebaseData.updateExercise(user, statusTarget.exercise.exerciseId, {
            status: statusTarget.nextStatus,
          })
        : (
            await api.exercises.updateExercise(statusTarget.exercise.exerciseId, {
              status: statusTarget.nextStatus,
            })
          ).exercise;
      setExercises((prev) =>
        prev.map((item) => (item.exerciseId === updated.exerciseId ? updated : item))
      );
      notify(
        'success',
        'Status latihan diperbarui',
        `${updated.title} kini berstatus ${exerciseStatusLabel(updated.status)}.`
      );
      setStatusTarget(null);
    } catch (err) {
      notify('error', 'Gagal mengubah status latihan', getErrorMessage(err, 'Terjadi kesalahan.'));
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Attendance handlers ----
  const openCreateAttendance = () => {
    if (!selectedExercise) return;
    setEditingAttendance(null);
    setAttName('');
    setAttNip('');
    setAttUnit('');
    setAttShift(selectedExercise.shiftUnit);
    setAttStatus('hadir');
    setAttTime(selectedExercise.startTime);
    setAttNotes('');
    setAttendanceModalOpen(true);
  };

  const openEditAttendance = (rec: AttendanceRecord) => {
    setEditingAttendance(rec);
    setAttName(rec.personnelName);
    setAttNip(rec.nip);
    setAttUnit(rec.unitPosition);
    setAttShift(rec.shift);
    setAttStatus(rec.status);
    setAttTime(rec.checkInTime);
    setAttNotes(rec.notes);
    setAttendanceModalOpen(true);
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedExercise) return;
    setSubmitting(true);
    try {
      const payload = {
        personnelName: attName,
        nip: attNip,
        unitPosition: attUnit,
        shift: attShift,
        status: attStatus,
        checkInTime: attTime,
        notes: attNotes,
      };
      const result = editingAttendance
        ? isFirebase
          ? await firebaseData.updateAttendance(
              user,
              selectedExercise.exerciseId,
              editingAttendance.attendanceId,
              payload
            )
          : await api.exercises.updateAttendance(
              selectedExercise.exerciseId,
              editingAttendance.attendanceId,
              payload
            )
        : isFirebase
          ? await firebaseData.recordAttendance(user, selectedExercise.exerciseId, payload)
          : await api.exercises.recordAttendance(selectedExercise.exerciseId, payload);

      setExercises((prev) =>
        prev.map((item) => (item.exerciseId === result.exercise.exerciseId ? result.exercise : item))
      );
      setAttendance((prev) =>
        editingAttendance
          ? prev.map((r) =>
              r.attendanceId === result.attendance.attendanceId ? result.attendance : r
            )
          : [...prev, result.attendance].sort((a, b) =>
              a.personnelName.localeCompare(b.personnelName)
            )
      );
      notify(
        'success',
        editingAttendance ? 'Kehadiran diperbarui' : 'Kehadiran personel dicatat',
        result.attendance.personnelName
      );
      setAttendanceModalOpen(false);
    } catch (err) {
      notify('error', 'Gagal menyimpan kehadiran', getErrorMessage(err, 'Periksa isian formulir.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleInlineAttendanceStatus = async (rec: AttendanceRecord, nextStatus: AttendanceStatus) => {
    if (!user || !selectedExercise || rec.status === nextStatus) return;
    try {
      const result = isFirebase
        ? await firebaseData.updateAttendance(user, selectedExercise.exerciseId, rec.attendanceId, {
            status: nextStatus,
          })
        : await api.exercises.updateAttendance(selectedExercise.exerciseId, rec.attendanceId, {
            status: nextStatus,
          });
      setExercises((prev) =>
        prev.map((item) => (item.exerciseId === result.exercise.exerciseId ? result.exercise : item))
      );
      setAttendance((prev) =>
        prev.map((r) => (r.attendanceId === result.attendance.attendanceId ? result.attendance : r))
      );
      notify('success', 'Status kehadiran diperbarui', `${rec.personnelName}: ${attendanceStatusLabel(nextStatus)}`);
    } catch (err) {
      notify('error', 'Gagal memperbarui status kehadiran', getErrorMessage(err, 'Terjadi kesalahan.'));
    }
  };

  const handleExportCsv = async () => {
    if (!selectedExercise) return;
    try {
      const blob = isFirebase
        ? await firebaseData.exportAttendanceCsv(selectedExercise.exerciseId, user ?? undefined)
        : await api.exercises.exportAttendanceCsv(selectedExercise.exerciseId);
      triggerBlobDownload(blob, `kehadiran-latihan-${selectedExercise.scenarioCode}-${selectedExercise.scheduledDate}.csv`);
      notify('success', 'Daftar kehadiran diekspor (CSV)');
    } catch (err) {
      notify('error', 'Gagal mengekspor CSV', getErrorMessage(err, 'Terjadi kesalahan.'));
    }
  };

  const attendanceRate =
    selectedExercise && selectedExercise.targetParticipants > 0
      ? Math.min(100, Math.round((selectedExercise.totalPresent / selectedExercise.targetParticipants) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Manajemen Latihan Darurat
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pengelolaan skenario Airport Emergency Plan (AEP), penjadwalan latihan PKP-PK, serta
            pencatatan kehadiran personel CGK/WIII.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && activeTab === 'scenarios' && (
            <button
              type="button"
              onClick={openCreateScenario}
              className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Skenario AEP</span>
            </button>
          )}
          {canManage && activeTab === 'schedules' && (
            <button
              type="button"
              onClick={() => openCreateExercise()}
              className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Jadwalkan Latihan</span>
            </button>
          )}
          {activeTab === 'attendance' && selectedExercise && (
            <>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Ekspor CSV</span>
              </button>
              {canAttendance && selectedExercise.status !== 'dibatalkan' && (
                <button
                  type="button"
                  onClick={openCreateAttendance}
                  className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Catat Kehadiran</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Ringkasan metrik */}
      <dl className="grid grid-cols-2 gap-4 border-y border-slate-200 py-4 sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Total Jadwal Latihan</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {summary.total}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Terjadwal</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-slate-800 tabular-nums">
            {summary.terjadwal}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Sedang Berlangsung</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {summary.berlangsung}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Selesai Dilaksanakan</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {summary.selesai}
          </dd>
        </div>
      </dl>

      {/* Navigasi tab */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6 overflow-x-auto" aria-label="Tab manajemen latihan">
          {(
            [
              { id: 'schedules', label: `Jadwal Latihan PKP-PK (${exercises.length})` },
              { id: 'scenarios', label: `Skenario AEP (${scenarios.length})` },
              { id: 'attendance', label: 'Kehadiran Personel' },
            ] as { id: ActiveTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-red-700 text-red-700'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadCoreData()} />}

      {loading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : activeTab === 'schedules' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={scheduleSearch}
                onChange={(e) => setScheduleSearch(e.target.value)}
                placeholder="Cari judul, kode skenario, lokasi, atau komandan..."
                className="block w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter status latihan"
              value={scheduleStatus}
              onChange={(e) => setScheduleStatus(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3"
            >
              <option value="">Semua Status</option>
              {EXERCISE_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter jenis latihan"
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3"
            >
              <option value="">Semua Jenis Latihan</option>
              {SCENARIO_LEVEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {filteredExercises.length === 0 ? (
            <EmptyState
              title="Belum ada jadwal latihan PKP-PK"
              description="Buat skenario AEP terlebih dahulu, lalu jadwalkan latihan darurat sesuai rencana operasional CGK."
              action={
                canManage ? (
                  <button
                    type="button"
                    onClick={() => (activeScenarios.length > 0 ? openCreateExercise() : setActiveTab('scenarios'))}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    {activeScenarios.length > 0 ? 'Jadwalkan Latihan Pertama' : 'Kelola Skenario AEP'}
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Latihan &amp; Skenario AEP</th>
                      <th className="px-4 py-3">Tanggal &amp; Waktu</th>
                      <th className="px-4 py-3">Lokasi &amp; Komandan</th>
                      <th className="px-4 py-3">Kehadiran</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExercises.map((ex) => (
                      <tr key={ex.exerciseId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{ex.title}</p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            <span className="font-mono font-medium text-slate-800">{ex.scenarioCode}</span>
                            {' · '}
                            {scenarioLevelLabel(ex.exerciseType)}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                          <p>{ex.scheduledDate}</p>
                          <p className="mt-0.5 text-slate-500">
                            {ex.startTime}–{ex.endTime} WIB
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <p className="font-medium text-slate-900">{ex.location}</p>
                          <p className="mt-0.5 text-slate-500">
                            {ex.commanderName} · {ex.shiftUnit}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{ex.totalPresent}</span>
                          <span className="text-slate-400"> / {ex.targetParticipants}</span>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Izin {ex.totalExcused} · Absen {ex.totalAbsent}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            label={exerciseStatusLabel(ex.status)}
                            tone={exerciseStatusTone(ex.status)}
                          />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3 text-xs font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedExerciseId(ex.exerciseId);
                                setActiveTab('attendance');
                              }}
                              className="text-red-700 hover:text-red-800"
                            >
                              Kehadiran
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditExercise(ex)}
                                  className="text-slate-700 hover:text-slate-900"
                                >
                                  Ubah
                                </button>
                                {ex.status === 'terjadwal' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStatusTarget({ exercise: ex, nextStatus: 'berlangsung' })
                                    }
                                    className="text-amber-700 hover:text-amber-800"
                                  >
                                    Mulai
                                  </button>
                                )}
                                {ex.status === 'berlangsung' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStatusTarget({ exercise: ex, nextStatus: 'selesai' })
                                    }
                                    className="text-emerald-700 hover:text-emerald-800"
                                  >
                                    Selesaikan
                                  </button>
                                )}
                                {(ex.status === 'terjadwal' || ex.status === 'berlangsung') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStatusTarget({ exercise: ex, nextStatus: 'dibatalkan' })
                                    }
                                    className="text-slate-500 hover:text-red-700"
                                  >
                                    Batalkan
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'scenarios' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={scenarioSearch}
                onChange={(e) => setScenarioSearch(e.target.value)}
                placeholder="Cari kode, judul, lokasi, atau unit terkait..."
                className="block w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter kategori skenario"
              value={scenarioCategory}
              onChange={(e) => setScenarioCategory(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3"
            >
              <option value="">Semua Kategori</option>
              {SCENARIO_CATEGORY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter tingkat latihan"
              value={scenarioLevel}
              onChange={(e) => setScenarioLevel(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
            >
              <option value="">Semua Tingkat</option>
              {SCENARIO_LEVEL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter status skenario"
              value={scenarioStatus}
              onChange={(e) => setScenarioStatus(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
            >
              <option value="">Semua Status</option>
              {SCENARIO_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {filteredScenarios.length === 0 ? (
            <EmptyState
              title="Belum ada skenario AEP terdaftar"
              description="Tambahkan skenario keadaan darurat bandar udara (AEP) sebagai dasar penjadwalan latihan PKP-PK."
              action={
                canManage ? (
                  <button
                    type="button"
                    onClick={openCreateScenario}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Buat Skenario AEP Pertama
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Kode &amp; Judul Skenario</th>
                      <th className="px-4 py-3">Kategori &amp; Tingkat</th>
                      <th className="px-4 py-3">Lokasi &amp; Durasi</th>
                      <th className="px-4 py-3">Unit Terkait</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredScenarios.map((sc) => (
                      <tr key={sc.scenarioId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 max-w-xs">
                          <p className="font-mono text-xs font-semibold text-slate-800">{sc.code}</p>
                          <p className="mt-0.5 font-semibold text-slate-900">{sc.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{sc.objective}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <p className="font-medium text-slate-900">
                            {scenarioCategoryLabel(sc.category)}
                          </p>
                          <p className="mt-0.5 text-slate-500">{scenarioLevelLabel(sc.level)}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{sc.location}</p>
                          <p className="mt-0.5 font-mono text-slate-500 tabular-nums">
                            {sc.durationMinutes} menit
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-[200px]">
                          {sc.requiredUnits.length > 0 ? sc.requiredUnits.join(', ') : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            label={scenarioStatusLabel(sc.status)}
                            tone={scenarioStatusTone(sc.status)}
                          />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {canManage && (
                            <div className="inline-flex items-center gap-3 text-xs font-medium">
                              {sc.status !== 'diarsipkan' && (
                                <button
                                  type="button"
                                  onClick={() => openCreateExercise(sc)}
                                  className="text-red-700 hover:text-red-800"
                                >
                                  Jadwalkan
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditScenario(sc)}
                                className="text-slate-700 hover:text-slate-900"
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(sc)}
                                className="text-slate-500 hover:text-slate-900"
                              >
                                {sc.status === 'diarsipkan' ? 'Aktifkan' : 'Arsipkan'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {exercises.length === 0 ? (
            <EmptyState
              title="Belum ada jadwal latihan untuk pencatatan kehadiran"
              description="Jadwalkan latihan PKP-PK terlebih dahulu agar kehadiran personel dapat dicatat."
              action={
                canManage ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('schedules')}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Buka Jadwal Latihan
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label htmlFor="att-exercise-select" className="sr-only">
                    Pilih jadwal latihan
                  </label>
                  <select
                    id="att-exercise-select"
                    value={selectedExerciseId}
                    onChange={(e) => setSelectedExerciseId(e.target.value)}
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.exerciseId} value={ex.exerciseId}>
                        {ex.scheduledDate} — {ex.title} ({exerciseStatusLabel(ex.status)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative sm:col-span-4">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder="Cari nama, NIP, atau unit..."
                    className="block w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Filter status kehadiran"
                  value={attendanceStatusFilter}
                  onChange={(e) => setAttendanceStatusFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3"
                >
                  <option value="">Semua Status Kehadiran</option>
                  {ATTENDANCE_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedExercise && (
                <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-white px-5 py-4 sm:grid-cols-5">
                  <div>
                    <dt className="text-xs text-slate-500">Hadir / Terlambat</dt>
                    <dd className="mt-1 font-display text-xl font-bold text-emerald-700 tabular-nums">
                      {selectedExercise.totalPresent}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Izin</dt>
                    <dd className="mt-1 font-display text-xl font-bold text-amber-700 tabular-nums">
                      {selectedExercise.totalExcused}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Tidak Hadir</dt>
                    <dd className="mt-1 font-display text-xl font-bold text-red-700 tabular-nums">
                      {selectedExercise.totalAbsent}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Target Peserta</dt>
                    <dd className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
                      {selectedExercise.targetParticipants}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Tingkat Kehadiran</dt>
                    <dd className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
                      {attendanceRate}%
                    </dd>
                  </div>
                </dl>
              )}

              {attendanceLoading ? (
                <TableSkeleton rows={4} columns={5} />
              ) : filteredAttendance.length === 0 ? (
                <EmptyState
                  title="Belum ada personel tercatat pada latihan ini"
                  description="Gunakan tombol Catat Kehadiran untuk mendokumentasikan absensi personel PKP-PK."
                  action={
                    canAttendance && selectedExercise && selectedExercise.status !== 'dibatalkan' ? (
                      <button
                        type="button"
                        onClick={openCreateAttendance}
                        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                      >
                        Catat Kehadiran Pertama
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Personel &amp; NIP</th>
                          <th className="px-4 py-3">Unit / Jabatan</th>
                          <th className="px-4 py-3">Shift / Regu</th>
                          <th className="px-4 py-3">Jam Hadir</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Catatan</th>
                          {canAttendance && selectedExercise?.status !== 'dibatalkan' && (
                            <th className="px-4 py-3 text-right">Ubah</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAttendance.map((rec) => (
                          <tr key={rec.attendanceId} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{rec.personnelName}</p>
                              <p className="font-mono text-xs text-slate-500">
                                {rec.nip || '—'}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">{rec.unitPosition}</td>
                            <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                              {rec.shift}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                              {rec.checkInTime || '—'}
                            </td>
                            <td className="px-4 py-3">
                              {canAttendance && selectedExercise?.status !== 'dibatalkan' ? (
                                <select
                                  aria-label={`Ubah status kehadiran ${rec.personnelName}`}
                                  value={rec.status}
                                  onChange={(e) =>
                                    void handleInlineAttendanceStatus(
                                      rec,
                                      e.target.value as AttendanceStatus
                                    )
                                  }
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                                >
                                  {ATTENDANCE_STATUS_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>
                                      {o.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <StatusText
                                  label={attendanceStatusLabel(rec.status)}
                                  tone={attendanceStatusTone(rec.status)}
                                />
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                              {rec.notes || '—'}
                            </td>
                            {canAttendance && selectedExercise?.status !== 'dibatalkan' && (
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openEditAttendance(rec)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Ubah</span>
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Modal Skenario AEP */}
      {scenarioModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingScenario ? 'Ubah Skenario AEP' : 'Buat Skenario AEP Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setScenarioModalOpen(false)}
                aria-label="Tutup modal skenario"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveScenario} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Kode Skenario *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={32}
                    value={scCode}
                    onChange={(e) => setScCode(e.target.value)}
                    placeholder="Mis. AEP-CGK-01"
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Judul Skenario *</label>
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    value={scTitle}
                    onChange={(e) => setScTitle(e.target.value)}
                    placeholder="Penanggulangan kebakaran pesawat di apron"
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Kategori *</label>
                  <select
                    value={scCategory}
                    onChange={(e) => setScCategory(e.target.value as AepScenarioCategory)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SCENARIO_CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tingkat Latihan *</label>
                  <select
                    value={scLevel}
                    onChange={(e) => setScLevel(e.target.value as AepScenarioLevel)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SCENARIO_LEVEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Status</label>
                  <select
                    value={scStatus}
                    onChange={(e) => setScStatus(e.target.value as AepScenarioStatus)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SCENARIO_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Lokasi Latihan *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={140}
                    value={scLocation}
                    onChange={(e) => setScLocation(e.target.value)}
                    placeholder="Apron Terminal 3 / Runway 25L"
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Durasi (menit) *</label>
                  <input
                    required
                    type="number"
                    min={15}
                    max={1440}
                    value={scDuration}
                    onChange={(e) => setScDuration(Number(e.target.value))}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Tujuan Skenario *</label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1200}
                  rows={3}
                  value={scObjective}
                  onChange={(e) => setScObjective(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Ringkasan Prosedur Respons
                </label>
                <textarea
                  maxLength={2500}
                  rows={3}
                  value={scProcedures}
                  onChange={(e) => setScProcedures(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Unit Terkait (pisahkan dengan koma, maks. 10 unit)
                </label>
                <input
                  value={scUnits}
                  onChange={(e) => setScUnits(e.target.value)}
                  placeholder="PKP-PK, ATC, AVSEC, KKP"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setScenarioModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Skenario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Jadwal Latihan */}
      {exerciseModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingExercise ? 'Ubah Jadwal Latihan PKP-PK' : 'Jadwalkan Latihan PKP-PK'}
              </h3>
              <button
                type="button"
                onClick={() => setExerciseModalOpen(false)}
                aria-label="Tutup modal jadwal"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveExercise} className="space-y-4 p-6 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700">Skenario AEP Acuan *</label>
                <select
                  required
                  value={exScenarioId}
                  onChange={(e) => {
                    setExScenarioId(e.target.value);
                    const sc = scenarios.find((s) => s.scenarioId === e.target.value);
                    if (sc && !editingExercise) {
                      setExType(sc.level);
                      if (!exLocation) setExLocation(sc.location);
                    }
                  }}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {activeScenarios.map((sc) => (
                    <option key={sc.scenarioId} value={sc.scenarioId}>
                      {sc.code} — {sc.title}
                    </option>
                  ))}
                  {editingExercise &&
                    !activeScenarios.some((sc) => sc.scenarioId === editingExercise.scenarioId) && (
                      <option value={editingExercise.scenarioId}>
                        {editingExercise.scenarioCode} — {editingExercise.scenarioTitle} (Diarsipkan)
                      </option>
                    )}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Judul Latihan *</label>
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    value={exTitle}
                    onChange={(e) => setExTitle(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jenis Latihan *</label>
                  <select
                    value={exType}
                    onChange={(e) => setExType(e.target.value as AepScenarioLevel)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SCENARIO_LEVEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Tanggal *</label>
                  <input
                    required
                    type="date"
                    value={exDate}
                    onChange={(e) => setExDate(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jam Mulai *</label>
                  <input
                    required
                    type="time"
                    value={exStart}
                    onChange={(e) => setExStart(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jam Selesai *</label>
                  <input
                    required
                    type="time"
                    value={exEnd}
                    onChange={(e) => setExEnd(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Lokasi Pelaksanaan *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={140}
                    value={exLocation}
                    onChange={(e) => setExLocation(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Komandan Latihan *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={exCommander}
                    onChange={(e) => setExCommander(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Shift / Regu *</label>
                  <input
                    required
                    minLength={1}
                    maxLength={80}
                    value={exShift}
                    onChange={(e) => setExShift(e.target.value)}
                    placeholder="Regu A / Pagi"
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Target Peserta *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={2000}
                    value={exTarget}
                    onChange={(e) => setExTarget(Number(e.target.value))}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Catatan Tambahan</label>
                <textarea
                  maxLength={1000}
                  rows={2}
                  value={exNotes}
                  onChange={(e) => setExNotes(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setExerciseModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kehadiran Personel */}
      {attendanceModalOpen && selectedExercise && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingAttendance ? 'Ubah Kehadiran Personel' : 'Catat Kehadiran Personel'}
              </h3>
              <button
                type="button"
                onClick={() => setAttendanceModalOpen(false)}
                aria-label="Tutup modal kehadiran"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAttendance} className="space-y-4 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nama Personel *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={attName}
                    onChange={(e) => setAttName(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">NIP</label>
                  <input
                    maxLength={40}
                    value={attNip}
                    onChange={(e) => setAttNip(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Unit / Jabatan *</label>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={attUnit}
                    onChange={(e) => setAttUnit(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Shift / Regu *</label>
                  <input
                    required
                    minLength={1}
                    maxLength={40}
                    value={attShift}
                    onChange={(e) => setAttShift(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Status Kehadiran *</label>
                  <select
                    value={attStatus}
                    onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                    className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {ATTENDANCE_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Jam Hadir</label>
                  <input
                    type="time"
                    value={attTime}
                    onChange={(e) => setAttTime(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Catatan</label>
                <textarea
                  maxLength={400}
                  rows={2}
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setAttendanceModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Kehadiran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Arsip Skenario */}
      {archiveTarget && (
        <ConfirmDialog
          open={true}
          title={
            archiveTarget.status === 'diarsipkan'
              ? 'Aktifkan kembali skenario AEP?'
              : 'Arsipkan skenario AEP?'
          }
          description={
            archiveTarget.status === 'diarsipkan'
              ? `Skenario ${archiveTarget.code} akan dapat dipilih kembali untuk jadwal latihan baru.`
              : `Skenario ${archiveTarget.code} tidak akan dihapus dari riwayat historis, namun tidak dapat dipilih untuk jadwal latihan baru.`
          }
          confirmLabel={archiveTarget.status === 'diarsipkan' ? 'Aktifkan' : 'Arsipkan'}
          danger={archiveTarget.status !== 'diarsipkan'}
          busy={submitting}
          onCancel={() => setArchiveTarget(null)}
          onConfirm={() => void handleToggleScenarioArchive()}
        />
      )}

      {/* Dialog Konfirmasi Status Latihan */}
      {statusTarget && (
        <ConfirmDialog
          open={true}
          title="Konfirmasi perubahan status latihan"
          description={`Ubah status "${statusTarget.exercise.title}" menjadi ${exerciseStatusLabel(
            statusTarget.nextStatus
          )}? Perubahan ini tercatat dalam jejak audit.`}
          confirmLabel="Ya, Ubah Status"
          danger={statusTarget.nextStatus === 'dibatalkan'}
          busy={submitting}
          onCancel={() => setStatusTarget(null)}
          onConfirm={() => void handleConfirmExerciseStatus()}
        />
      )}
    </div>
  );
}
