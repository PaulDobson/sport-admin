/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database-client";
import type { EfcMesocycle } from "@/domain/efc-training";
import type {
  MesocycleRepositoryPort,
  SaveMesocycleInput,
  UpdateMesocycleInput,
} from "@/application/efc-training/ports/mesocycle-repository-port";

// ─── Row shape ────────────────────────────────────────────────────────────────

interface MesocycleRow {
  id: string;
  macrocycle_id: string;
  period: string;
  mesocycle_type: string;
  order: number;
  week_start: number;
  week_end: number;
  objective: string;
  weight_percentage: number;
  is_weight_manual: boolean;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Mapper ───────────────────────────────────────────────────────────────────

function toMesocycle(r: MesocycleRow): EfcMesocycle {
  return {
    id: r.id,
    macrocycleId: r.macrocycle_id,
    period: r.period as EfcMesocycle["period"],
    mesocycleType: r.mesocycle_type as EfcMesocycle["mesocycleType"],
    order: r.order,
    weekStart: r.week_start,
    weekEnd: r.week_end,
    objective: r.objective,
    weightPercentage: Number(r.weight_percentage),
    isWeightManual: r.is_weight_manual,
    closedAt: r.closed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class SupabaseMesocycleRepository implements MesocycleRepositoryPort {
  private table(name: string) {
    return (this.db as any).from(name);
  }

  constructor(private readonly db: SupabaseDatabaseClient) {}

  async findById(id: string): Promise<EfcMesocycle | null> {
    const { data, error } = await this.table("efc_mesocycles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toMesocycle(data as MesocycleRow) : null;
  }

  async findByMacrocycleId(macrocycleId: string): Promise<EfcMesocycle[]> {
    const { data, error } = await this.table("efc_mesocycles")
      .select("*")
      .eq("macrocycle_id", macrocycleId)
      .order("order", { ascending: true });
    if (error) throw error;
    return ((data as MesocycleRow[]) ?? []).map(toMesocycle);
  }

  async save(input: SaveMesocycleInput): Promise<EfcMesocycle> {
    const { data, error } = await this.table("efc_mesocycles")
      .insert({
        macrocycle_id: input.macrocycleId,
        period: input.period,
        mesocycle_type: input.mesocycleType,
        order: input.order,
        week_start: input.weekStart,
        week_end: input.weekEnd,
        objective: input.objective,
        weight_percentage: input.weightPercentage,
        is_weight_manual: input.isWeightManual,
        closed_at: input.closedAt,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toMesocycle(data as MesocycleRow);
  }

  async replaceAll(
    macrocycleId: string,
    inputs: SaveMesocycleInput[],
  ): Promise<EfcMesocycle[]> {
    // Delete all existing mesocycles for this macrocycle
    const { error: delError } = await this.table("efc_mesocycles")
      .delete()
      .eq("macrocycle_id", macrocycleId);
    if (delError) throw delError;

    if (inputs.length === 0) return [];

    const { data, error } = await this.table("efc_mesocycles")
      .insert(
        inputs.map((input) => ({
          macrocycle_id: input.macrocycleId,
          period: input.period,
          mesocycle_type: input.mesocycleType,
          order: input.order,
          week_start: input.weekStart,
          week_end: input.weekEnd,
          objective: input.objective,
          weight_percentage: input.weightPercentage,
          is_weight_manual: input.isWeightManual,
          closed_at: input.closedAt,
        })),
      )
      .select("*");
    if (error) throw error;
    return ((data as MesocycleRow[]) ?? [])
      .map(toMesocycle)
      .sort((a, b) => a.order - b.order);
  }

  async update(id: string, input: UpdateMesocycleInput): Promise<EfcMesocycle> {
    const patch: Record<string, unknown> = {};
    if (input.mesocycleType !== undefined)
      patch.mesocycle_type = input.mesocycleType;
    if (input.weekStart !== undefined) patch.week_start = input.weekStart;
    if (input.weekEnd !== undefined) patch.week_end = input.weekEnd;
    if (input.objective !== undefined) patch.objective = input.objective;
    if (input.weightPercentage !== undefined)
      patch.weight_percentage = input.weightPercentage;
    if (input.isWeightManual !== undefined)
      patch.is_weight_manual = input.isWeightManual;
    if (input.closedAt !== undefined) patch.closed_at = input.closedAt;

    const { data, error } = await this.table("efc_mesocycles")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toMesocycle(data as MesocycleRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.table("efc_mesocycles").delete().eq("id", id);
    if (error) throw error;
  }

  async close(id: string): Promise<EfcMesocycle> {
    const { data, error } = await this.table("efc_mesocycles")
      .update({ closed_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return toMesocycle(data as MesocycleRow);
  }
}
