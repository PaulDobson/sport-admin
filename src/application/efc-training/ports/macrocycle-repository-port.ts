import type { EfcMacrocycle, EfcMicrocycle } from "@/domain/efc-training";

// ─── Macrocycle inputs ────────────────────────────────────────────────────────

export interface SaveMacrocycleInput extends Omit<
  EfcMacrocycle,
  "id" | "createdAt" | "updatedAt"
> {}

export interface UpdateMacrocycleInput extends Partial<
  Omit<
    EfcMacrocycle,
    "id" | "athleteId" | "tenantId" | "createdAt" | "updatedAt"
  >
> {}

// ─── Macrocycle port ──────────────────────────────────────────────────────────

export interface MacrocycleRepositoryPort {
  findById(id: string, tenantId: string): Promise<EfcMacrocycle | null>;
  findByAthleteId(
    athleteId: string,
    tenantId: string,
  ): Promise<EfcMacrocycle[]>;
  /** Returns the macrocycle whose date range includes today, or null. */
  findActiveByAthleteId(
    athleteId: string,
    tenantId: string,
  ): Promise<EfcMacrocycle | null>;
  save(input: SaveMacrocycleInput): Promise<EfcMacrocycle>;
  update(
    id: string,
    tenantId: string,
    data: UpdateMacrocycleInput,
  ): Promise<EfcMacrocycle>;
  delete(id: string, tenantId: string): Promise<void>;
}

// ─── Microcycle inputs ────────────────────────────────────────────────────────

export interface SaveMicrocycleInput extends Omit<
  EfcMicrocycle,
  "id" | "createdAt" | "updatedAt"
> {}

export interface UpdateMicrocycleInput extends Partial<
  Omit<EfcMicrocycle, "id" | "mesocycleId" | "createdAt" | "updatedAt">
> {}

// ─── Microcycle port ──────────────────────────────────────────────────────────

export interface MicrocycleRepositoryPort {
  findById(id: string): Promise<EfcMicrocycle | null>;
  findByMesocycleId(mesocycleId: string): Promise<EfcMicrocycle[]>;
  /** Finds microcycles across all mesocycles of a macrocycle via join. */
  findByMacrocycleId(macrocycleId: string): Promise<EfcMicrocycle[]>;
  findByWeekNumber(
    mesocycleId: string,
    weekNumber: number,
  ): Promise<EfcMicrocycle | null>;
  save(input: SaveMicrocycleInput): Promise<EfcMicrocycle>;
  update(id: string, data: UpdateMicrocycleInput): Promise<EfcMicrocycle>;
  delete(id: string): Promise<void>;
}
