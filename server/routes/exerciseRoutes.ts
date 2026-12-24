import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Permission } from '../../shared/types.ts';
import type { ExerciseService } from '../services/exerciseService.ts';

const scenarioCategorySchema = z.enum([
  'kecelakaan_pesawat',
  'kebakaran_fasilitas',
  'bahan_berbahaya',
  'keamanan_penerbangan',
  'bencana_alam',
  'medis_massal',
  'lainnya',
]);

const scenarioLevelSchema = z.enum(['full_scale', 'partial', 'tabletop', 'drill_rutin']);
const scenarioStatusSchema = z.enum(['aktif', 'draf', 'diarsipkan']);
const exerciseStatusSchema = z.enum(['terjadwal', 'berlangsung', 'selesai', 'dibatalkan']);
const attendanceStatusSchema = z.enum(['hadir', 'terlambat', 'izin', 'tidak_hadir']);

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.');
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Format waktu harus HH:MM.');

const createScenarioSchema = z.object({
  code: z.string().trim().min(2, 'Kode skenario minimal 2 karakter.').max(32),
  title: z.string().trim().min(3, 'Judul skenario minimal 3 karakter.').max(160),
  category: scenarioCategorySchema,
  level: scenarioLevelSchema,
  location: z.string().trim().min(2, 'Lokasi skenario minimal 2 karakter.').max(140),
  objective: z.string().trim().min(5, 'Tujuan skenario minimal 5 karakter.').max(1200),
  procedures: z.string().max(2500).optional(),
  requiredUnits: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  durationMinutes: z.coerce.number().int().min(15).max(1440),
  status: scenarioStatusSchema.optional(),
});

const updateScenarioSchema = z.object({
  code: z.string().trim().min(2).max(32).optional(),
  title: z.string().trim().min(3).max(160).optional(),
  category: scenarioCategorySchema.optional(),
  level: scenarioLevelSchema.optional(),
  location: z.string().trim().min(2).max(140).optional(),
  objective: z.string().trim().min(5).max(1200).optional(),
  procedures: z.string().max(2500).optional(),
  requiredUnits: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  durationMinutes: z.coerce.number().int().min(15).max(1440).optional(),
  status: scenarioStatusSchema.optional(),
});

const createExerciseSchema = z.object({
  title: z.string().trim().min(3, 'Judul latihan minimal 3 karakter.').max(160),
  scenarioId: z.string().trim().min(1, 'Skenario AEP wajib dipilih.').max(128),
  exerciseType: scenarioLevelSchema.optional(),
  scheduledDate: dateSchema,
  startTime: timeSchema,
  endTime: timeSchema,
  location: z.string().trim().min(2, 'Lokasi latihan minimal 2 karakter.').max(140),
  commanderName: z.string().trim().min(2, 'Nama komandan latihan wajib diisi.').max(120),
  shiftUnit: z.string().trim().min(1, 'Shift/Regu wajib diisi.').max(80),
  targetParticipants: z.coerce.number().int().min(1).max(2000),
  notes: z.string().max(1000).optional(),
});

const updateExerciseSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  scenarioId: z.string().trim().min(1).max(128).optional(),
  exerciseType: scenarioLevelSchema.optional(),
  scheduledDate: dateSchema.optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
  location: z.string().trim().min(2).max(140).optional(),
  commanderName: z.string().trim().min(2).max(120).optional(),
  shiftUnit: z.string().trim().min(1).max(80).optional(),
  targetParticipants: z.coerce.number().int().min(1).max(2000).optional(),
  notes: z.string().max(1000).optional(),
  status: exerciseStatusSchema.optional(),
});

const recordAttendanceSchema = z.object({
  personnelName: z.string().trim().min(2, 'Nama personel minimal 2 karakter.').max(120),
  nip: z.string().max(40).optional(),
  unitPosition: z.string().trim().min(2, 'Unit / Jabatan wajib diisi.').max(120),
  shift: z.string().trim().min(1, 'Shift / Regu wajib diisi.').max(40),
  status: attendanceStatusSchema,
  checkInTime: z.string().max(10).optional(),
  notes: z.string().max(400).optional(),
});

const updateAttendanceSchema = z.object({
  personnelName: z.string().trim().min(2).max(120).optional(),
  nip: z.string().max(40).optional(),
  unitPosition: z.string().trim().min(2).max(120).optional(),
  shift: z.string().trim().min(1).max(40).optional(),
  status: attendanceStatusSchema.optional(),
  checkInTime: z.string().max(10).optional(),
  notes: z.string().max(400).optional(),
});

export function createExerciseRoutes(
  exerciseService: ExerciseService,
  authenticate: RequestHandler,
  requirePermission: (perm: Permission) => RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  // ---- Skenario AEP ----
  router.get('/scenarios', requirePermission('exercises.read'), (req, res, next) => {
    try {
      const items = exerciseService.listScenarios(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        level: typeof req.query.level === 'string' ? req.query.level : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/scenarios', requirePermission('exercises.manage'), (req, res, next) => {
    try {
      const parsed = createScenarioSchema.parse(req.body);
      const scenario = exerciseService.createScenario(req.principal!, parsed, req.correlationId);
      res.status(201).json({ scenario });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/scenarios/:scenarioId', requirePermission('exercises.manage'), (req, res, next) => {
    try {
      const parsed = updateScenarioSchema.parse(req.body);
      const scenario = exerciseService.updateScenario(
        req.principal!,
        String(req.params.scenarioId),
        parsed,
        req.correlationId
      );
      res.json({ scenario });
    } catch (err) {
      next(err);
    }
  });

  // ---- Jadwal Latihan PKP-PK ----
  router.get('/', requirePermission('exercises.read'), (req, res, next) => {
    try {
      const items = exerciseService.listExercises(req.principal!, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        exerciseType: typeof req.query.exerciseType === 'string' ? req.query.exerciseType : undefined,
        scenarioId: typeof req.query.scenarioId === 'string' ? req.query.scenarioId : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('exercises.manage'), (req, res, next) => {
    try {
      const parsed = createExerciseSchema.parse(req.body);
      const exercise = exerciseService.createExercise(req.principal!, parsed, req.correlationId);
      res.status(201).json({ exercise });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:exerciseId', requirePermission('exercises.read'), (req, res, next) => {
    try {
      const exercise = exerciseService.getExerciseById(
        req.principal!,
        String(req.params.exerciseId)
      );
      res.json({ exercise });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:exerciseId', requirePermission('exercises.manage'), (req, res, next) => {
    try {
      const parsed = updateExerciseSchema.parse(req.body);
      const exercise = exerciseService.updateExercise(
        req.principal!,
        String(req.params.exerciseId),
        parsed,
        req.correlationId
      );
      res.json({ exercise });
    } catch (err) {
      next(err);
    }
  });

  // ---- Kehadiran Personel ----
  router.get('/:exerciseId/attendance', requirePermission('exercises.read'), (req, res, next) => {
    try {
      const items = exerciseService.listAttendance(req.principal!, String(req.params.exerciseId), {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      });
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/:exerciseId/attendance/export',
    requirePermission('exercises.read'),
    (req, res, next) => {
      try {
        const exerciseId = String(req.params.exerciseId);
        const csv = exerciseService.exportAttendanceCsv(req.principal!, exerciseId);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="kehadiran-latihan-${exerciseId}.csv"`
        );
        res.setHeader('Cache-Control', 'no-store');
        res.send(csv);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:exerciseId/attendance',
    requirePermission('exercises.attendance'),
    (req, res, next) => {
      try {
        const parsed = recordAttendanceSchema.parse(req.body);
        const result = exerciseService.recordAttendance(
          req.principal!,
          String(req.params.exerciseId),
          parsed,
          req.correlationId
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:exerciseId/attendance/:attendanceId',
    requirePermission('exercises.attendance'),
    (req, res, next) => {
      try {
        const parsed = updateAttendanceSchema.parse(req.body);
        const result = exerciseService.updateAttendance(
          req.principal!,
          String(req.params.exerciseId),
          String(req.params.attendanceId),
          parsed,
          req.correlationId
        );
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
