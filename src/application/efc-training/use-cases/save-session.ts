import { z } from "zod";
import { parseWithSchema } from "@/application/shared/validation/parse-with-schema";
import {
  computeSessionSrpe,
  computeVolumeCompliance,
  computeVolumeDelta,
} from "@/domain/efc-training";
import type { EfcSession, EfcBlock, EfcSet, EfcExercise } from "@/domain/efc-training";
import type { SessionRepositoryPort } from "../ports/session-repository-port";
import type { ExerciseLibraryRepositoryPort } from "../ports/exercise-library-repository-port";

// ─── Schemas ──────────────────────────────────────────────────────────────────

const sessionIntensityEnum = z.enum(["low", "medium", "high", "max"]);
const efcPeriodEnum = z.enum(["E", "F", "C"]);
const blockCategoryEnum = z.enum([
  "cardiovascular",
  "condicional",
  "coordinativo",
  "tecnico",
  "tactico",
]);
const cognitiveComplexityEnum = z.enum(["low", "medium", "high"]);

const saveSessionSchema = z.object({
  microcycleId: z.string().uuid(),
  tenantId: z.string().uuid(),
  dayOfWeek: z.number().int().min(1).max(7),
  date: z.iso.date(),
  intensityTarget: sessionIntensityEnum,
  plannedMinutes: z.number().int().min(0).max(480).default(0),
  realMinutes: z.number().int().min(0).max(480).nullable().default(null),
  sessionRpe: z.number().min(1).max(10).nullable().default(null),
});

export type SaveSessionInput = z.input<typeof saveSessionSchema>;

const updateSessionSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7).optional(),
  date: z.iso.date().optional(),
  intensityTarget: sessionIntensityEnum.optional(),
  plannedMinutes: z.number().int().min(0).max(480).optional(),
  realMinutes: z.number().int().min(0).max(480).nullable().optional(),
  sessionRpe: z.number().min(1).max(10).nullable().optional(),
});

export type UpdateSessionInput = z.input<typeof updateSessionSchema>;

const saveBlockSchema = z.object({
  sessionId: z.string().uuid(),
  category: blockCategoryEnum,
  efcPhaseFocus: efcPeriodEnum,
  order: z.number().int().min(1),
  minutesBlock: z.number().min(0).default(0),
});

export type SaveBlockInput = z.input<typeof saveBlockSchema>;

const saveSetSchema = z.object({
  blockId: z.string().uuid(),
  setNumber: z.number().int().min(1),
  workSeconds: z.number().int().min(1).max(7200).nullable().default(null),
  restSeconds: z.number().int().min(0).max(7200).nullable().default(null),
  rirTarget: z.number().min(0).max(10).nullable().default(null),
  rpeReal: z.number().min(1).max(10).nullable().default(null),
});

export type SaveSetInput = z.input<typeof saveSetSchema>;

const saveExerciseSchema = z.object({
  setId: z.string().uuid(),
  exerciseLibraryId: z.string().uuid().nullable().default(null),
  name: z.string().min(1).max(200),
  subtype: z.string().max(100).default(""),
  reps: z.number().int().min(1).max(999).nullable().default(null),
  loadKg: z.number().min(0).max(999).nullable().default(null),
  percentage1rm: z.number().min(1).max(100).nullable().default(null),
  cognitiveComplexity: cognitiveComplexityEnum.default("low"),
  withOpponent: z.boolean().default(false),
  completed: z.boolean().default(false),
});

export type SaveExerciseInput = z.input<typeof saveExerciseSchema>;

// ─── Session use-cases ────────────────────────────────────────────────────────

export async function saveSession(
  input: SaveSessionInput,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcSession> {
  const data = parseWithSchema(saveSessionSchema, input);
  return deps.sessions.saveSession(data);
}

export async function updateSession(
  id: string,
  tenantId: string,
  input: UpdateSessionInput,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcSession> {
  const data = parseWithSchema(updateSessionSchema, input);
  return deps.sessions.updateSession(id, tenantId, data);
}

/**
 * Closes a session by recording realMinutes and sessionRpe.
 * Computes sRPE and stores it. Returns compliance metrics.
 */
export async function closeSession(
  id: string,
  tenantId: string,
  realMinutes: number,
  sessionRpe: number,
  deps: { sessions: SessionRepositoryPort },
): Promise<{
  session: EfcSession;
  srpe: number;
  compliance: number | null;
  delta: number;
}> {
  const session = await deps.sessions.findSessionById(id, tenantId);
  if (!session) throw new Error(`Sesión ${id} no encontrada`);

  const srpe = computeSessionSrpe(realMinutes, sessionRpe);
  const compliance = computeVolumeCompliance(realMinutes, session.plannedMinutes);
  const delta = computeVolumeDelta(realMinutes, session.plannedMinutes);

  const updated = await deps.sessions.updateSession(id, tenantId, {
    realMinutes,
    sessionRpe,
  });

  return { session: updated, srpe, compliance, delta };
}

export async function deleteSession(
  id: string,
  tenantId: string,
  deps: { sessions: SessionRepositoryPort },
): Promise<void> {
  return deps.sessions.deleteSession(id, tenantId);
}

export async function getSessionsByMicrocycle(
  microcycleId: string,
  tenantId: string,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcSession[]> {
  return deps.sessions.findSessionsByMicrocycle(microcycleId, tenantId);
}

// ─── Block use-cases ──────────────────────────────────────────────────────────

export async function saveBlock(
  input: SaveBlockInput,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcBlock> {
  const data = parseWithSchema(saveBlockSchema, input);
  return deps.sessions.saveBlock(data);
}

export async function updateBlock(
  id: string,
  input: Partial<SaveBlockInput>,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcBlock> {
  return deps.sessions.updateBlock(id, input);
}

export async function deleteBlock(
  id: string,
  deps: { sessions: SessionRepositoryPort },
): Promise<void> {
  return deps.sessions.deleteBlock(id);
}

// ─── Set use-cases ────────────────────────────────────────────────────────────

export async function saveSet(
  input: SaveSetInput,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcSet> {
  const data = parseWithSchema(saveSetSchema, input);
  return deps.sessions.saveSet(data);
}

export async function updateSet(
  id: string,
  input: Partial<SaveSetInput>,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcSet> {
  return deps.sessions.updateSet(id, input);
}

export async function deleteSet(
  id: string,
  deps: { sessions: SessionRepositoryPort },
): Promise<void> {
  return deps.sessions.deleteSet(id);
}

// ─── Exercise use-cases ───────────────────────────────────────────────────────

export async function saveExercise(
  input: SaveExerciseInput,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcExercise> {
  const data = parseWithSchema(saveExerciseSchema, input);
  return deps.sessions.saveExercise(data);
}

export async function updateExercise(
  id: string,
  input: Partial<SaveExerciseInput>,
  deps: { sessions: SessionRepositoryPort },
): Promise<EfcExercise> {
  return deps.sessions.updateExercise(id, input);
}

export async function deleteExercise(
  id: string,
  deps: { sessions: SessionRepositoryPort },
): Promise<void> {
  return deps.sessions.deleteExercise(id);
}

// ─── Exercise library use-cases ───────────────────────────────────────────────

export async function searchExerciseLibrary(
  query: string,
  deps: { exerciseLibrary: ExerciseLibraryRepositoryPort },
) {
  if (query.trim().length === 0) return deps.exerciseLibrary.findAll();
  return deps.exerciseLibrary.search(query);
}
