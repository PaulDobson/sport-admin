/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database-client";
import type { EfcMicrocycle } from "@/domain/efc-training";
import type {
  MicrocycleRepositoryPort,
  SaveMicrocycleInput,
  UpdateMicrocycleInput,
} from "@/application/efc-training/ports";

// ─── Row shape ────────────────────────────────────────────────────────────────

interface MicrocycleRow {
  id: string;
  mesocycle_id: string;
  week_number: number;
  microcycle_type: string;
  intensity_target: number;
  load_peaks: string | number;
  objective: string;
  created_at: string;
  updated_at: string;
}

// ─── Mapper ───────────────────────────────────────────────────────────────────

function parseLoadPeaks(raw: string | number): EfcMicrocycle["loadPeaks"] {
  if (raw === "adjacent" || raw === "competition") return raw;
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3) return n;
  return 1;
}

function toMicrocycle(r: MicrocycleRow): EfcMicrocycle {
  return {
    id: r.id,
    mesocycleId: r.mesocycle_id,
    weekNumber: r.week_number,
    microcycleType: r.microcycle_type as EfcMicrocycle["microcycleType"],
    intensityTarget: r.intensity_target as EfcMicrocycle["intensityTarget"],
    loadPeaks: parseLoadPeaks(r.load_peaks),
    objective: r.objective,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class SupabaseMicrocycleRepository implements MicrocycleRepositoryPort {
  private table(name: string) {
    return (this.db as any).from(name);
  }

  constructor(private readonly db: SupabaseDatabaseClient) {}

  async findById(id: string): Promise<EfcMicrocycle | null> {
    const { data, error } = await this.table("efc_microcycles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toMicrocycle(data as MicrocycleRow) : null;
  }

  async findByMesocycleId(mesocycleId: string): Promise<EfcMicrocycle[]> {
    const { data, error } = await this.table("efc_microcycles")
      .select("*")
      .eq("mesocycle_id", mesocycleId)
      .order("week_number");
    if (error) throw error;
    return ((data as MicrocycleRow[]) ?? []).map(toMicrocycle);
  }

  async findByMacrocycleId(macrocycleId: string): Promise<EfcMicrocycle[]> {
    const { data, error } = await this.table("efc_microcycles")
      .select("*, efc_mesocycles!inner(macrocycle_id)")
      .eq("efc_mesocycles.macrocycle_id", macrocycleId)
      .order("week_number");
    if (error) throw error;
    return ((data as MicrocycleRow[]) ?? []).map(toMicrocycle);
  }

  async findByWeekNumber(
    mesocycleId: string,
    weekNumber: number,
  ): Promise<EfcMicrocycle | null> {
    const { data, error } = await this.table("efc_microcycles")
      .select("*")
      .eq("mesocycle_id", mesocycleId)
      .eq("week_number", weekNumber)
      .maybeSingle();
    if (error) throw error;
    return data ? toMicrocycle(data as MicrocycleRow) : null;
  }

  async save(input: SaveMicrocycleInput): Promise<EfcMicrocycle> {
    const { data, error } = await this.table("efc_microcycles")
      .insert({
        mesocycle_id: input.mesocycleId,
        week_number: input.weekNumber,
        microcycle_type: input.microcycleType,
        intensity_target: input.intensityTarget,
        load_peaks: input.loadPeaks,
        objective: input.objective,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toMicrocycle(data as MicrocycleRow);
  }

  async update(
    id: string,
    input: UpdateMicrocycleInput,
  ): Promise<EfcMicrocycle> {
    const patch: Record<string, unknown> = {};
    if (input.microcycleType !== undefined)
      patch.microcycle_type = input.microcycleType;
    if (input.intensityTarget !== undefined)
      patch.intensity_target = input.intensityTarget;
    if (input.loadPeaks !== undefined) patch.load_peaks = input.loadPeaks;
    if (input.objective !== undefined) patch.objective = input.objective;

    const { data, error } = await this.table("efc_microcycles")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toMicrocycle(data as MicrocycleRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.table("efc_microcycles").delete().eq("id", id);
    if (error) throw error;
  }
}
