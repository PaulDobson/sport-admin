/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database-client";
import type {
  EfcSession,
  EfcBlock,
  EfcSet,
  EfcExercise,
} from "@/domain/efc-training";
import type {
  SessionRepositoryPort,
  SaveSessionInput,
  UpdateSessionInput,
  SaveBlockInput,
  UpdateBlockInput,
  SaveSetInput,
  UpdateSetInput,
  SaveExerciseInput,
  UpdateExerciseInput,
} from "@/application/efc-training/ports/session-repository-port";

// ─── Row shapes ───────────────────────────────────────────────────────────────

interface SessionRow {
  id: string;
  microcycle_id: string;
  tenant_id: string;
  day_of_week: number;
  date: string;
  intensity_target: string;
  planned_minutes: number;
  real_minutes: number | null;
  session_rpe: number | null;
  srpe: number | null;
  created_at: string;
  updated_at: string;
}

interface BlockRow {
  id: string;
  session_id: string;
  category: string;
  efc_phase_focus: string;
  order: number;
  minutes_block: number;
  created_at: string;
  updated_at: string;
}

interface SetRow {
  id: string;
  block_id: string;
  set_number: number;
  work_seconds: number | null;
  rest_seconds: number | null;
  rir_target: number | null;
  rpe_real: number | null;
  created_at: string;
  updated_at: string;
}

interface ExerciseRow {
  id: string;
  set_id: string;
  exercise_library_id: string | null;
  name: string;
  subtype: string;
  reps: number | null;
  load_kg: number | null;
  percentage_1rm: number | null;
  cognitive_complexity: string;
  with_opponent: boolean;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function toSession(r: SessionRow): EfcSession {
  return {
    id: r.id,
    microcycleId: r.microcycle_id,
    tenantId: r.tenant_id,
    dayOfWeek: r.day_of_week,
    date: r.date,
    intensityTarget: r.intensity_target as EfcSession["intensityTarget"],
    plannedMinutes: r.planned_minutes,
    realMinutes: r.real_minutes,
    sessionRpe: r.session_rpe,
    srpe: r.srpe,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toBlock(r: BlockRow): EfcBlock {
  return {
    id: r.id,
    sessionId: r.session_id,
    category: r.category as EfcBlock["category"],
    efcPhaseFocus: r.efc_phase_focus as EfcBlock["efcPhaseFocus"],
    order: r.order,
    minutesBlock: r.minutes_block,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toSet(r: SetRow): EfcSet {
  return {
    id: r.id,
    blockId: r.block_id,
    setNumber: r.set_number,
    workSeconds: r.work_seconds,
    restSeconds: r.rest_seconds,
    rirTarget: r.rir_target,
    rpeReal: r.rpe_real,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toExercise(r: ExerciseRow): EfcExercise {
  return {
    id: r.id,
    setId: r.set_id,
    exerciseLibraryId: r.exercise_library_id,
    name: r.name,
    subtype: r.subtype,
    reps: r.reps,
    loadKg: r.load_kg,
    percentage1rm: r.percentage_1rm,
    cognitiveComplexity: r.cognitive_complexity as EfcExercise["cognitiveComplexity"],
    withOpponent: r.with_opponent,
    completed: r.completed,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class SupabaseSessionRepository implements SessionRepositoryPort {
  private table(name: string) {
    return (this.db as any).from(name);
  }

  constructor(private readonly db: SupabaseDatabaseClient) {}

  // ── Session ──────────────────────────────────────────────────────────────────

  async findSessionById(id: string, tenantId: string): Promise<EfcSession | null> {
    const { data, error } = await this.table("efc_sessions")
      .select("*")
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error) throw error;
    return data ? toSession(data as SessionRow) : null;
  }

  async findSessionsByMicrocycle(microcycleId: string, tenantId: string): Promise<EfcSession[]> {
    const { data, error } = await this.table("efc_sessions")
      .select("*")
      .eq("microcycle_id", microcycleId)
      .eq("tenant_id", tenantId)
      .order("day_of_week");
    if (error) throw error;
    return ((data as SessionRow[]) ?? []).map(toSession);
  }

  async findRecentSessionsByAthlete(
    athleteId: string,
    tenantId: string,
    days: number,
  ): Promise<Array<{ date: string; srpe: number | null }>> {
    // Walk: efc_sessions → efc_microcycles → efc_mesocycles → efc_macrocycles
    const { data, error } = await (this.db as any)
      .from("efc_sessions")
      .select(
        `date, srpe,
         efc_microcycles!inner(
           efc_mesocycles!inner(
             efc_macrocycles!inner(athlete_id)
           )
         )`,
      )
      .eq("tenant_id", tenantId)
      .eq("efc_microcycles.efc_mesocycles.efc_macrocycles.athlete_id", athleteId);

    if (error) throw error;
    if (!data) return [];

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    return (data as any[])
      .filter((r) => r.date >= cutoffStr)
      .map((r) => ({ date: r.date, srpe: r.srpe }));
  }

  async saveSession(input: SaveSessionInput): Promise<EfcSession> {
    const { data, error } = await this.table("efc_sessions")
      .insert({
        microcycle_id: input.microcycleId,
        tenant_id: input.tenantId,
        day_of_week: input.dayOfWeek,
        date: input.date,
        intensity_target: input.intensityTarget,
        planned_minutes: input.plannedMinutes,
        real_minutes: input.realMinutes,
        session_rpe: input.sessionRpe,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toSession(data as SessionRow);
  }

  async updateSession(
    id: string,
    tenantId: string,
    input: UpdateSessionInput,
  ): Promise<EfcSession> {
    const patch: Record<string, unknown> = {};
    if (input.dayOfWeek !== undefined) patch.day_of_week = input.dayOfWeek;
    if (input.date !== undefined) patch.date = input.date;
    if (input.intensityTarget !== undefined) patch.intensity_target = input.intensityTarget;
    if (input.plannedMinutes !== undefined) patch.planned_minutes = input.plannedMinutes;
    if (input.realMinutes !== undefined) patch.real_minutes = input.realMinutes;
    if (input.sessionRpe !== undefined) patch.session_rpe = input.sessionRpe;

    const { data, error } = await this.table("efc_sessions")
      .update(patch)
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .select("*")
      .single();
    if (error) throw error;
    return toSession(data as SessionRow);
  }

  async deleteSession(id: string, tenantId: string): Promise<void> {
    const { error } = await this.table("efc_sessions")
      .delete()
      .eq("id", id)
      .eq("tenant_id", tenantId);
    if (error) throw error;
  }

  // ── Block ─────────────────────────────────────────────────────────────────────

  async findBlocksBySession(sessionId: string): Promise<EfcBlock[]> {
    const { data, error } = await this.table("efc_blocks")
      .select("*")
      .eq("session_id", sessionId)
      .order("order");
    if (error) throw error;
    return ((data as BlockRow[]) ?? []).map(toBlock);
  }

  async saveBlock(input: SaveBlockInput): Promise<EfcBlock> {
    const { data, error } = await this.table("efc_blocks")
      .insert({
        session_id: input.sessionId,
        category: input.category,
        efc_phase_focus: input.efcPhaseFocus,
        order: input.order,
        minutes_block: input.minutesBlock,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toBlock(data as BlockRow);
  }

  async updateBlock(id: string, input: UpdateBlockInput): Promise<EfcBlock> {
    const patch: Record<string, unknown> = {};
    if (input.category !== undefined) patch.category = input.category;
    if (input.efcPhaseFocus !== undefined) patch.efc_phase_focus = input.efcPhaseFocus;
    if (input.order !== undefined) patch.order = input.order;
    if (input.minutesBlock !== undefined) patch.minutes_block = input.minutesBlock;

    const { data, error } = await this.table("efc_blocks")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toBlock(data as BlockRow);
  }

  async deleteBlock(id: string): Promise<void> {
    const { error } = await this.table("efc_blocks").delete().eq("id", id);
    if (error) throw error;
  }

  // ── Set ───────────────────────────────────────────────────────────────────────

  async findSetsByBlock(blockId: string): Promise<EfcSet[]> {
    const { data, error } = await this.table("efc_sets")
      .select("*")
      .eq("block_id", blockId)
      .order("set_number");
    if (error) throw error;
    return ((data as SetRow[]) ?? []).map(toSet);
  }

  async saveSet(input: SaveSetInput): Promise<EfcSet> {
    const { data, error } = await this.table("efc_sets")
      .insert({
        block_id: input.blockId,
        set_number: input.setNumber,
        work_seconds: input.workSeconds,
        rest_seconds: input.restSeconds,
        rir_target: input.rirTarget,
        rpe_real: input.rpeReal,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toSet(data as SetRow);
  }

  async updateSet(id: string, input: UpdateSetInput): Promise<EfcSet> {
    const patch: Record<string, unknown> = {};
    if (input.setNumber !== undefined) patch.set_number = input.setNumber;
    if (input.workSeconds !== undefined) patch.work_seconds = input.workSeconds;
    if (input.restSeconds !== undefined) patch.rest_seconds = input.restSeconds;
    if (input.rirTarget !== undefined) patch.rir_target = input.rirTarget;
    if (input.rpeReal !== undefined) patch.rpe_real = input.rpeReal;

    const { data, error } = await this.table("efc_sets")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toSet(data as SetRow);
  }

  async deleteSet(id: string): Promise<void> {
    const { error } = await this.table("efc_sets").delete().eq("id", id);
    if (error) throw error;
  }

  // ── Exercise ──────────────────────────────────────────────────────────────────

  async findExercisesBySet(setId: string): Promise<EfcExercise[]> {
    const { data, error } = await this.table("efc_exercises")
      .select("*")
      .eq("set_id", setId)
      .order("created_at");
    if (error) throw error;
    return ((data as ExerciseRow[]) ?? []).map(toExercise);
  }

  async saveExercise(input: SaveExerciseInput): Promise<EfcExercise> {
    const { data, error } = await this.table("efc_exercises")
      .insert({
        set_id: input.setId,
        exercise_library_id: input.exerciseLibraryId,
        name: input.name,
        subtype: input.subtype,
        reps: input.reps,
        load_kg: input.loadKg,
        percentage_1rm: input.percentage1rm,
        cognitive_complexity: input.cognitiveComplexity,
        with_opponent: input.withOpponent,
        completed: input.completed,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toExercise(data as ExerciseRow);
  }

  async updateExercise(id: string, input: UpdateExerciseInput): Promise<EfcExercise> {
    const patch: Record<string, unknown> = {};
    if (input.exerciseLibraryId !== undefined) patch.exercise_library_id = input.exerciseLibraryId;
    if (input.name !== undefined) patch.name = input.name;
    if (input.subtype !== undefined) patch.subtype = input.subtype;
    if (input.reps !== undefined) patch.reps = input.reps;
    if (input.loadKg !== undefined) patch.load_kg = input.loadKg;
    if (input.percentage1rm !== undefined) patch.percentage_1rm = input.percentage1rm;
    if (input.cognitiveComplexity !== undefined) patch.cognitive_complexity = input.cognitiveComplexity;
    if (input.withOpponent !== undefined) patch.with_opponent = input.withOpponent;
    if (input.completed !== undefined) patch.completed = input.completed;

    const { data, error } = await this.table("efc_exercises")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toExercise(data as ExerciseRow);
  }

  async deleteExercise(id: string): Promise<void> {
    const { error } = await this.table("efc_exercises").delete().eq("id", id);
    if (error) throw error;
  }
}
