import type {
  EfcSession,
  EfcBlock,
  EfcSet,
  EfcExercise,
} from "@/domain/efc-training";

// ─── Session inputs ───────────────────────────────────────────────────────────

export interface SaveSessionInput
  extends Omit<EfcSession, "id" | "srpe" | "createdAt" | "updatedAt"> {}

export interface UpdateSessionInput
  extends Partial<
    Omit<EfcSession, "id" | "microcycleId" | "tenantId" | "createdAt" | "updatedAt">
  > {}

// ─── Block inputs ─────────────────────────────────────────────────────────────

export interface SaveBlockInput
  extends Omit<EfcBlock, "id" | "createdAt" | "updatedAt"> {}

export interface UpdateBlockInput
  extends Partial<Omit<EfcBlock, "id" | "sessionId" | "createdAt" | "updatedAt">> {}

// ─── Set inputs ───────────────────────────────────────────────────────────────

export interface SaveSetInput
  extends Omit<EfcSet, "id" | "createdAt" | "updatedAt"> {}

export interface UpdateSetInput
  extends Partial<Omit<EfcSet, "id" | "blockId" | "createdAt" | "updatedAt">> {}

// ─── Exercise inputs ──────────────────────────────────────────────────────────

export interface SaveExerciseInput
  extends Omit<EfcExercise, "id" | "createdAt" | "updatedAt"> {}

export interface UpdateExerciseInput
  extends Partial<Omit<EfcExercise, "id" | "setId" | "createdAt" | "updatedAt">> {}

// ─── Port ─────────────────────────────────────────────────────────────────────

export interface SessionRepositoryPort {
  // ── Session ────────────────────────────────────────────────────────────────
  findSessionById(id: string, tenantId: string): Promise<EfcSession | null>;
  findSessionsByMicrocycle(microcycleId: string, tenantId: string): Promise<EfcSession[]>;
  /** Returns sessions for an athlete across the last N days (for ACWR via sRPE). */
  findRecentSessionsByAthlete(
    athleteId: string,
    tenantId: string,
    days: number,
  ): Promise<Array<{ date: string; srpe: number | null }>>;
  saveSession(input: SaveSessionInput): Promise<EfcSession>;
  updateSession(id: string, tenantId: string, data: UpdateSessionInput): Promise<EfcSession>;
  deleteSession(id: string, tenantId: string): Promise<void>;

  // ── Block ──────────────────────────────────────────────────────────────────
  findBlocksBySession(sessionId: string): Promise<EfcBlock[]>;
  saveBlock(input: SaveBlockInput): Promise<EfcBlock>;
  updateBlock(id: string, data: UpdateBlockInput): Promise<EfcBlock>;
  deleteBlock(id: string): Promise<void>;

  // ── Set ────────────────────────────────────────────────────────────────────
  findSetsByBlock(blockId: string): Promise<EfcSet[]>;
  saveSet(input: SaveSetInput): Promise<EfcSet>;
  updateSet(id: string, data: UpdateSetInput): Promise<EfcSet>;
  deleteSet(id: string): Promise<void>;

  // ── Exercise ───────────────────────────────────────────────────────────────
  findExercisesBySet(setId: string): Promise<EfcExercise[]>;
  saveExercise(input: SaveExerciseInput): Promise<EfcExercise>;
  updateExercise(id: string, data: UpdateExerciseInput): Promise<EfcExercise>;
  deleteExercise(id: string): Promise<void>;
}
