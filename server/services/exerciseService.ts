import crypto from 'node:crypto';
import {
  attendanceBucket,
  attendanceStatusLabel,
  exerciseStatusLabel,
} from '../../shared/exerciseLabels.ts';
import type {
  AepScenario,
  AepScenarioCategory,
  AepScenarioLevel,
  AepScenarioStatus,
  AttendanceRecord,
  AttendanceStatus,
  AuthenticatedPrincipal,
  ExerciseRecord,
  ExerciseStatus,
} from '../../shared/types.ts';
import { PILOT_AIRPORT } from '../config.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
}

const ALLOWED_EXERCISE_TRANSITIONS: Record<ExerciseStatus, ExerciseStatus[]> = {
  terjadwal: ['berlangsung', 'dibatalkan'],
  berlangsung: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

export interface CreateScenarioInput {
  code: string;
  title: string;
  category: AepScenarioCategory;
  level: AepScenarioLevel;
  location: string;
  objective: string;
  procedures?: string;
  requiredUnits?: string[];
  durationMinutes: number;
  status?: AepScenarioStatus;
}

export interface UpdateScenarioInput {
  code?: string;
  title?: string;
  category?: AepScenarioCategory;
  level?: AepScenarioLevel;
  location?: string;
  objective?: string;
  procedures?: string;
  requiredUnits?: string[];
  durationMinutes?: number;
  status?: AepScenarioStatus;
}

export interface CreateExerciseInput {
  title: string;
  scenarioId: string;
  exerciseType?: AepScenarioLevel;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  location: string;
  commanderName: string;
  shiftUnit: string;
  targetParticipants: number;
  notes?: string;
}

export interface UpdateExerciseInput {
  title?: string;
  scenarioId?: string;
  exerciseType?: AepScenarioLevel;
  scheduledDate?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  commanderName?: string;
  shiftUnit?: string;
  targetParticipants?: number;
  notes?: string;
  status?: ExerciseStatus;
}

export interface RecordAttendanceInput {
  personnelName: string;
  nip?: string;
  unitPosition: string;
  shift: string;
  status: AttendanceStatus;
  checkInTime?: string;
  notes?: string;
}

export interface UpdateAttendanceInput {
  personnelName?: string;
  nip?: string;
  unitPosition?: string;
  shift?: string;
  status?: AttendanceStatus;
  checkInTime?: string;
  notes?: string;
}

function normalizeUnits(units?: string[]): string[] {
  if (!Array.isArray(units)) return [];
  const cleaned = units
    .map((u) => u.trim())
    .filter((u) => u.length > 0)
    .slice(0, 10);
  return Array.from(new Set(cleaned));
}

export class ExerciseService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  private assertAirportScope(principal: AuthenticatedPrincipal, airportCode: string): void {
    if (!principal.airportScope.includes(airportCode)) {
      throw new AppError(
        403,
        'AIRPORT_SCOPE_DENIED',
        'Akses ditolak: data latihan berada di luar ruang lingkup bandara Anda.'
      );
    }
  }

  private recalcCounters(exercise: ExerciseRecord): void {
    const records = this.store.exerciseAttendance.get(exercise.exerciseId) ?? [];
    let present = 0;
    let excused = 0;
    let absent = 0;
    for (const r of records) {
      const bucket = attendanceBucket(r.status);
      if (bucket === 'present') present += 1;
      else if (bucket === 'excused') excused += 1;
      else absent += 1;
    }
    exercise.totalPresent = present;
    exercise.totalExcused = excused;
    exercise.totalAbsent = absent;
  }

  // ---- SKENARIO AEP ----

  public listScenarios(
    principal: AuthenticatedPrincipal,
    filters: { search?: string; category?: string; level?: string; status?: string }
  ): AepScenario[] {
    const allowed = new Set(principal.airportScope);
    const s = filters.search?.trim().toLowerCase() ?? '';
    const items: AepScenario[] = [];
    for (const sc of this.store.aepScenarios.values()) {
      if (!allowed.has(sc.airportCode)) continue;
      if (filters.category && sc.category !== filters.category) continue;
      if (filters.level && sc.level !== filters.level) continue;
      if (filters.status && sc.status !== filters.status) continue;
      if (s) {
        const hay = `${sc.code} ${sc.title} ${sc.location} ${sc.objective} ${sc.requiredUnits.join(' ')}`.toLowerCase();
        if (!hay.includes(s)) continue;
      }
      items.push({ ...sc, requiredUnits: [...sc.requiredUnits] });
    }
    return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }

  public createScenario(
    actor: AuthenticatedPrincipal,
    input: CreateScenarioInput,
    correlationId: string
  ): AepScenario {
    const scenarioId = makeId('aep');
    const now = new Date().toISOString();
    const record: AepScenario = {
      scenarioId,
      airportCode: PILOT_AIRPORT.airportCode,
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      category: input.category,
      level: input.level,
      location: input.location.trim(),
      objective: input.objective.trim(),
      procedures: (input.procedures ?? '').trim(),
      requiredUnits: normalizeUnits(input.requiredUnits),
      durationMinutes: Math.round(input.durationMinutes),
      status: input.status ?? 'aktif',
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: now,
      updatedAt: now,
    };

    this.store.aepScenarios.set(scenarioId, record);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'exercise.scenario_create',
        resourceType: 'aep_scenario',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: { code: record.code, title: record.title, category: record.category, status: record.status },
        mandatory: true,
      });
    } catch (err) {
      this.store.aepScenarios.delete(scenarioId);
      throw err;
    }

    this.store.persistence?.saveAepScenario(record);
    return { ...record, requiredUnits: [...record.requiredUnits] };
  }

  public updateScenario(
    actor: AuthenticatedPrincipal,
    scenarioId: string,
    input: UpdateScenarioInput,
    correlationId: string
  ): AepScenario {
    const existing = this.store.aepScenarios.get(scenarioId);
    if (!existing) {
      throw new AppError(404, 'SCENARIO_NOT_FOUND', 'Skenario AEP tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode);

    const before: AepScenario = { ...existing, requiredUnits: [...existing.requiredUnits] };
    if (input.code !== undefined) existing.code = input.code.trim().toUpperCase();
    if (input.title !== undefined) existing.title = input.title.trim();
    if (input.category !== undefined) existing.category = input.category;
    if (input.level !== undefined) existing.level = input.level;
    if (input.location !== undefined) existing.location = input.location.trim();
    if (input.objective !== undefined) existing.objective = input.objective.trim();
    if (input.procedures !== undefined) existing.procedures = input.procedures.trim();
    if (input.requiredUnits !== undefined) existing.requiredUnits = normalizeUnits(input.requiredUnits);
    if (input.durationMinutes !== undefined) existing.durationMinutes = Math.round(input.durationMinutes);
    if (input.status !== undefined) existing.status = input.status;
    existing.updatedAt = new Date().toISOString();

    try {
      const action =
        input.status !== undefined && input.status !== before.status && Object.keys(input).length === 1
          ? 'exercise.scenario_status'
          : 'exercise.scenario_update';
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action,
        resourceType: 'aep_scenario',
        resourceId: scenarioId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { code: before.code, title: before.title, status: before.status },
        afterSnapshot: { code: existing.code, title: existing.title, status: existing.status },
        mandatory: true,
      });
    } catch (err) {
      this.store.aepScenarios.set(scenarioId, before);
      throw err;
    }

    this.store.persistence?.saveAepScenario(existing);
    return { ...existing, requiredUnits: [...existing.requiredUnits] };
  }

  // ---- JADWAL LATIHAN PKP-PK ----

  public listExercises(
    principal: AuthenticatedPrincipal,
    filters: { search?: string; status?: string; exerciseType?: string; scenarioId?: string }
  ): ExerciseRecord[] {
    const allowed = new Set(principal.airportScope);
    const s = filters.search?.trim().toLowerCase() ?? '';
    const items: ExerciseRecord[] = [];
    for (const ex of this.store.exercises.values()) {
      if (!allowed.has(ex.airportCode)) continue;
      if (filters.status && ex.status !== filters.status) continue;
      if (filters.exerciseType && ex.exerciseType !== filters.exerciseType) continue;
      if (filters.scenarioId && ex.scenarioId !== filters.scenarioId) continue;
      if (s) {
        const hay = `${ex.title} ${ex.scenarioCode} ${ex.scenarioTitle} ${ex.location} ${ex.commanderName} ${ex.shiftUnit}`.toLowerCase();
        if (!hay.includes(s)) continue;
      }
      items.push({ ...ex });
    }
    return items.sort((a, b) => {
      const cmp = b.scheduledDate.localeCompare(a.scheduledDate);
      if (cmp !== 0) return cmp;
      return b.startTime.localeCompare(a.startTime);
    });
  }

  public getExerciseById(principal: AuthenticatedPrincipal, exerciseId: string): ExerciseRecord {
    const ex = this.store.exercises.get(exerciseId);
    if (!ex) {
      throw new AppError(404, 'EXERCISE_NOT_FOUND', 'Jadwal latihan tidak ditemukan.');
    }
    this.assertAirportScope(principal, ex.airportCode);
    return { ...ex };
  }

  public createExercise(
    actor: AuthenticatedPrincipal,
    input: CreateExerciseInput,
    correlationId: string
  ): ExerciseRecord {
    const scenario = this.store.aepScenarios.get(input.scenarioId);
    if (!scenario) {
      throw new AppError(404, 'SCENARIO_NOT_FOUND', 'Skenario AEP acuan tidak ditemukan.');
    }
    this.assertAirportScope(actor, scenario.airportCode);
    if (scenario.status === 'diarsipkan') {
      throw new AppError(
        409,
        'SCENARIO_ARCHIVED',
        'Skenario AEP sudah diarsipkan dan tidak dapat digunakan untuk jadwal baru.'
      );
    }
    if (input.endTime <= input.startTime) {
      throw new AppError(
        400,
        'INVALID_TIME_RANGE',
        'Waktu selesai latihan harus lebih lambat daripada waktu mulai.'
      );
    }

    const exerciseId = makeId('exc');
    const now = new Date().toISOString();
    const record: ExerciseRecord = {
      exerciseId,
      airportCode: PILOT_AIRPORT.airportCode,
      title: input.title.trim(),
      scenarioId: scenario.scenarioId,
      scenarioCode: scenario.code,
      scenarioTitle: scenario.title,
      exerciseType: input.exerciseType ?? scenario.level,
      scheduledDate: input.scheduledDate,
      startTime: input.startTime,
      endTime: input.endTime,
      location: input.location.trim(),
      commanderName: input.commanderName.trim(),
      shiftUnit: input.shiftUnit.trim(),
      targetParticipants: Math.round(input.targetParticipants),
      notes: (input.notes ?? '').trim(),
      status: 'terjadwal',
      totalPresent: 0,
      totalExcused: 0,
      totalAbsent: 0,
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: now,
      updatedAt: now,
    };

    this.store.exercises.set(exerciseId, record);
    this.store.exerciseAttendance.set(exerciseId, []);
    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: record.airportCode,
        action: 'exercise.schedule_create',
        resourceType: 'exercise',
        resourceId: exerciseId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: {
          title: record.title,
          scenarioCode: record.scenarioCode,
          scheduledDate: record.scheduledDate,
          status: record.status,
        },
        mandatory: true,
      });
    } catch (err) {
      this.store.exercises.delete(exerciseId);
      this.store.exerciseAttendance.delete(exerciseId);
      throw err;
    }

    this.store.persistence?.saveExercise(record);
    return { ...record };
  }

  public updateExercise(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    input: UpdateExerciseInput,
    correlationId: string
  ): ExerciseRecord {
    const existing = this.store.exercises.get(exerciseId);
    if (!existing) {
      throw new AppError(404, 'EXERCISE_NOT_FOUND', 'Jadwal latihan tidak ditemukan.');
    }
    this.assertAirportScope(actor, existing.airportCode);

    const before: ExerciseRecord = { ...existing };

    if (input.scenarioId !== undefined && input.scenarioId !== existing.scenarioId) {
      const scenario = this.store.aepScenarios.get(input.scenarioId);
      if (!scenario) {
        throw new AppError(404, 'SCENARIO_NOT_FOUND', 'Skenario AEP acuan tidak ditemukan.');
      }
      this.assertAirportScope(actor, scenario.airportCode);
      existing.scenarioId = scenario.scenarioId;
      existing.scenarioCode = scenario.code;
      existing.scenarioTitle = scenario.title;
    }
    if (input.title !== undefined) existing.title = input.title.trim();
    if (input.exerciseType !== undefined) existing.exerciseType = input.exerciseType;
    if (input.scheduledDate !== undefined) existing.scheduledDate = input.scheduledDate;
    if (input.startTime !== undefined) existing.startTime = input.startTime;
    if (input.endTime !== undefined) existing.endTime = input.endTime;
    if (existing.endTime <= existing.startTime) {
      this.store.exercises.set(exerciseId, before);
      throw new AppError(
        400,
        'INVALID_TIME_RANGE',
        'Waktu selesai latihan harus lebih lambat daripada waktu mulai.'
      );
    }
    if (input.location !== undefined) existing.location = input.location.trim();
    if (input.commanderName !== undefined) existing.commanderName = input.commanderName.trim();
    if (input.shiftUnit !== undefined) existing.shiftUnit = input.shiftUnit.trim();
    if (input.targetParticipants !== undefined) existing.targetParticipants = Math.round(input.targetParticipants);
    if (input.notes !== undefined) existing.notes = input.notes.trim();
    if (input.status !== undefined && input.status !== before.status) {
      const allowedNext = ALLOWED_EXERCISE_TRANSITIONS[before.status] ?? [];
      if (!allowedNext.includes(input.status)) {
        this.store.exercises.set(exerciseId, before);
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          `Perubahan status latihan dari "${before.status}" ke "${input.status}" tidak diizinkan.`
        );
      }
      existing.status = input.status;
    }
    existing.updatedAt = new Date().toISOString();

    try {
      const isStatusOnly =
        input.status !== undefined && input.status !== before.status && Object.keys(input).length === 1;
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: existing.airportCode,
        action: isStatusOnly ? 'exercise.status_change' : 'exercise.schedule_update',
        resourceType: 'exercise',
        resourceId: exerciseId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { title: before.title, scheduledDate: before.scheduledDate, status: before.status },
        afterSnapshot: { title: existing.title, scheduledDate: existing.scheduledDate, status: existing.status },
        mandatory: true,
      });
    } catch (err) {
      this.store.exercises.set(exerciseId, before);
      throw err;
    }

    this.store.persistence?.saveExercise(existing);
    return { ...existing };
  }

  // ---- KEHADIRAN PERSONEL ----

  public listAttendance(
    principal: AuthenticatedPrincipal,
    exerciseId: string,
    filters: { search?: string; status?: string } = {}
  ): AttendanceRecord[] {
    const ex = this.getExerciseById(principal, exerciseId);
    const records = this.store.exerciseAttendance.get(ex.exerciseId) ?? [];
    const s = filters.search?.trim().toLowerCase() ?? '';
    return records
      .filter((r) => {
        if (filters.status && r.status !== filters.status) return false;
        if (s) {
          const hay = `${r.personnelName} ${r.nip} ${r.unitPosition} ${r.shift}`.toLowerCase();
          if (!hay.includes(s)) return false;
        }
        return true;
      })
      .map((r) => ({ ...r }))
      .sort((a, b) => a.personnelName.localeCompare(b.personnelName));
  }

  public recordAttendance(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    input: RecordAttendanceInput,
    correlationId: string
  ): { exercise: ExerciseRecord; attendance: AttendanceRecord } {
    const exercise = this.store.exercises.get(exerciseId);
    if (!exercise) {
      throw new AppError(404, 'EXERCISE_NOT_FOUND', 'Jadwal latihan tidak ditemukan.');
    }
    this.assertAirportScope(actor, exercise.airportCode);
    if (exercise.status === 'dibatalkan') {
      throw new AppError(
        409,
        'EXERCISE_CANCELLED',
        'Tidak dapat mencatat kehadiran pada jadwal latihan yang dibatalkan.'
      );
    }

    const now = new Date().toISOString();
    const attendance: AttendanceRecord = {
      attendanceId: makeId('att'),
      exerciseId,
      airportCode: exercise.airportCode,
      personnelName: input.personnelName.trim(),
      nip: (input.nip ?? '').trim(),
      unitPosition: input.unitPosition.trim(),
      shift: input.shift.trim(),
      status: input.status,
      checkInTime: (input.checkInTime ?? '').trim(),
      notes: (input.notes ?? '').trim(),
      recordedByUid: actor.uid,
      recordedByName: actor.displayName.slice(0, 120),
      createdAt: now,
      updatedAt: now,
    };

    const prevExercise = { ...exercise };
    const list = this.store.exerciseAttendance.get(exerciseId) ?? [];
    list.push(attendance);
    this.store.exerciseAttendance.set(exerciseId, list);
    this.recalcCounters(exercise);
    exercise.updatedAt = now;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: exercise.airportCode,
        action: 'exercise.attendance_record',
        resourceType: 'exercise_attendance',
        resourceId: attendance.attendanceId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: {
          exerciseId,
          personnelName: attendance.personnelName,
          status: attendance.status,
          totalPresent: exercise.totalPresent,
        },
        mandatory: true,
      });
    } catch (err) {
      list.pop();
      this.store.exercises.set(exerciseId, prevExercise);
      throw err;
    }

    this.store.persistence?.saveExercise(exercise);
    this.store.persistence?.saveExerciseAttendance(attendance);
    return { exercise: { ...exercise }, attendance: { ...attendance } };
  }

  public updateAttendance(
    actor: AuthenticatedPrincipal,
    exerciseId: string,
    attendanceId: string,
    input: UpdateAttendanceInput,
    correlationId: string
  ): { exercise: ExerciseRecord; attendance: AttendanceRecord } {
    const exercise = this.store.exercises.get(exerciseId);
    if (!exercise) {
      throw new AppError(404, 'EXERCISE_NOT_FOUND', 'Jadwal latihan tidak ditemukan.');
    }
    this.assertAirportScope(actor, exercise.airportCode);
    if (exercise.status === 'dibatalkan') {
      throw new AppError(
        409,
        'EXERCISE_CANCELLED',
        'Tidak dapat mengubah kehadiran pada jadwal latihan yang dibatalkan.'
      );
    }

    const list = this.store.exerciseAttendance.get(exerciseId) ?? [];
    const target = list.find((r) => r.attendanceId === attendanceId);
    if (!target) {
      throw new AppError(404, 'ATTENDANCE_NOT_FOUND', 'Data kehadiran personel tidak ditemukan.');
    }

    const prevExercise = { ...exercise };
    const before = { ...target };

    if (input.personnelName !== undefined) target.personnelName = input.personnelName.trim();
    if (input.nip !== undefined) target.nip = input.nip.trim();
    if (input.unitPosition !== undefined) target.unitPosition = input.unitPosition.trim();
    if (input.shift !== undefined) target.shift = input.shift.trim();
    if (input.status !== undefined) target.status = input.status;
    if (input.checkInTime !== undefined) target.checkInTime = input.checkInTime.trim();
    if (input.notes !== undefined) target.notes = input.notes.trim();
    target.updatedAt = new Date().toISOString();

    this.recalcCounters(exercise);
    exercise.updatedAt = target.updatedAt;

    try {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: exercise.airportCode,
        action: 'exercise.attendance_update',
        resourceType: 'exercise_attendance',
        resourceId: attendanceId,
        result: 'SUCCESS',
        correlationId,
        beforeSnapshot: { personnelName: before.personnelName, status: before.status },
        afterSnapshot: {
          personnelName: target.personnelName,
          status: target.status,
          totalPresent: exercise.totalPresent,
        },
        mandatory: true,
      });
    } catch (err) {
      Object.assign(target, before);
      this.store.exercises.set(exerciseId, prevExercise);
      throw err;
    }

    this.store.persistence?.saveExercise(exercise);
    this.store.persistence?.saveExerciseAttendance(target);
    return { exercise: { ...exercise }, attendance: { ...target } };
  }

  public exportAttendanceCsv(principal: AuthenticatedPrincipal, exerciseId: string): string {
    const exercise = this.getExerciseById(principal, exerciseId);
    const items = this.listAttendance(principal, exerciseId);
    const headers = [
      'Latihan',
      'Kode Skenario',
      'Tanggal',
      'Status Latihan',
      'Nama Personel',
      'NIP',
      'Unit / Jabatan',
      'Shift / Regu',
      'Status Kehadiran',
      'Jam Hadir',
      'Catatan',
      'Dicatat Oleh',
    ];
    const lines = [headers.join(',')];
    for (const r of items) {
      lines.push(
        [
          csvCell(exercise.title),
          csvCell(exercise.scenarioCode),
          csvCell(exercise.scheduledDate),
          csvCell(exerciseStatusLabel(exercise.status)),
          csvCell(r.personnelName),
          csvCell(r.nip),
          csvCell(r.unitPosition),
          csvCell(r.shift),
          csvCell(attendanceStatusLabel(r.status)),
          csvCell(r.checkInTime),
          csvCell(r.notes),
          csvCell(r.recordedByName),
        ].join(',')
      );
    }
    this.audit.recordSafe({
      actorUid: principal.uid,
      actorEmail: principal.email,
      actorRole: principal.role,
      airportCode: exercise.airportCode,
      action: 'exercise.attendance_export',
      resourceType: 'exercise',
      resourceId: exerciseId,
      result: 'SUCCESS',
      correlationId: `csv_${Date.now()}`,
      metadata: { rowCount: items.length, scenarioCode: exercise.scenarioCode },
    });
    return lines.join('\n');
  }
}
