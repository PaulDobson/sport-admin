import type { EfcMesocycle } from "@/domain/efc-training";

// ─── Input types ──────────────────────────────────────────────────────────────

export interface SaveMesocycleInput
  extends Omit<EfcMesocycle, "id" | "createdAt" | "updatedAt"> {}

export interface UpdateMesocycleInput
  extends Partial<
    Omit<
      EfcMesocycle,
      "id" | "macrocycleId" | "period" | "order" | "createdAt" | "updatedAt"
    >
  > {}

// ─── Port ─────────────────────────────────────────────────────────────────────

export interface MesocycleRepositoryPort {
  findById(id: string): Promise<EfcMesocycle | null>;
  findByMacrocycleId(macrocycleId: string): Promise<EfcMesocycle[]>;
  /** Saves a single mesocycle and returns the persisted entity. */
  save(input: SaveMesocycleInput): Promise<EfcMesocycle>;
  /**
   * Atomically replaces all mesocycles for a macrocycle.
   * Used during auto-generation and full restructuring.
   */
  replaceAll(
    macrocycleId: string,
    inputs: SaveMesocycleInput[],
  ): Promise<EfcMesocycle[]>;
  update(id: string, data: UpdateMesocycleInput): Promise<EfcMesocycle>;
  delete(id: string): Promise<void>;
  /** Marks a mesocycle as closed (sets closedAt to now). */
  close(id: string): Promise<EfcMesocycle>;
}
