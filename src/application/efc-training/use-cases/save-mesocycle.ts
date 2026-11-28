import { z } from "zod";
import { parseWithSchema } from "@/application/shared/validation/parse-with-schema";
import {
  generateMesocycleDraft,
  validatePeriodWeightSum,
} from "@/domain/efc-training";
import type { EfcMesocycle } from "@/domain/efc-training";
import type { MesocycleRepositoryPort } from "../ports/mesocycle-repository-port";
import type { MacrocycleRepositoryPort } from "../ports";

// ─── Schemas ──────────────────────────────────────────────────────────────────

const mesocycleTypeEnum = z.enum(["IA", "DC", "ES", "PC", "CM", "RT"]);
const efcPeriodEnum = z.enum(["E", "F", "C"]);

const saveMesocycleSchema = z.object({
  macrocycleId: z.string().uuid(),
  period: efcPeriodEnum,
  mesocycleType: mesocycleTypeEnum,
  order: z.number().int().min(1),
  weekStart: z.number().int().min(1),
  weekEnd: z.number().int().min(1),
  objective: z.string().max(500).default(""),
  weightPercentage: z.number().min(0).max(100),
  isWeightManual: z.boolean().default(false),
  closedAt: z.string().nullable().default(null),
}).refine(
  (d) => d.weekEnd >= d.weekStart,
  { message: "weekEnd debe ser mayor o igual a weekStart" },
).refine(
  (d) => {
    const duration = d.weekEnd - d.weekStart + 1;
    return duration >= 2 && duration <= 6;
  },
  { message: "La duración del mesociclo debe estar entre 2 y 6 semanas" },
);

export type SaveMesocycleInput = z.input<typeof saveMesocycleSchema>;

const updateMesocycleSchema = z.object({
  mesocycleType: mesocycleTypeEnum.optional(),
  weekStart: z.number().int().min(1).optional(),
  weekEnd: z.number().int().min(1).optional(),
  objective: z.string().max(500).optional(),
  weightPercentage: z.number().min(0).max(100).optional(),
  isWeightManual: z.boolean().optional(),
  closedAt: z.string().nullable().optional(),
}).refine(
  (d) => {
    if (d.weekStart !== undefined && d.weekEnd !== undefined) {
      return d.weekEnd >= d.weekStart;
    }
    return true;
  },
  { message: "weekEnd debe ser mayor o igual a weekStart" },
).refine(
  (d) => {
    if (d.weekStart !== undefined && d.weekEnd !== undefined) {
      const duration = d.weekEnd - d.weekStart + 1;
      return duration >= 2 && duration <= 6;
    }
    return true;
  },
  { message: "La duración del mesociclo debe estar entre 2 y 6 semanas" },
);

export type UpdateMesocycleInput = z.input<typeof updateMesocycleSchema>;

// ─── Use cases ────────────────────────────────────────────────────────────────

/**
 * Generates and persists the initial mesocycle draft for a macrocycle.
 * Called automatically from saveMacrocycle after the macrocycle is created.
 *
 * Returns the full list of created mesocycles.
 */
export async function generateAndSaveMesocycleDraft(
  macrocycleId: string,
  distribution: {
    estructuraSemanas: number;
    funcionSemanas: number;
    cognicionSemanas: number;
  },
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle[]> {
  const draft = generateMesocycleDraft(distribution);

  const inputs = draft.map((item) => ({
    macrocycleId,
    period: item.period,
    mesocycleType: item.mesocycleType,
    order: item.order,
    weekStart: item.weekStart,
    weekEnd: item.weekEnd,
    objective: item.objective,
    weightPercentage: item.weightPercentage,
    isWeightManual: false as const,
    closedAt: null,
  }));

  return deps.mesocycles.replaceAll(macrocycleId, inputs);
}

/** Saves a single mesocycle (manual creation or edit). */
export async function saveMesocycle(
  input: SaveMesocycleInput,
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle> {
  const data = parseWithSchema(saveMesocycleSchema, input);
  return deps.mesocycles.save(data);
}

/** Updates an existing mesocycle. */
export async function updateMesocycle(
  id: string,
  input: UpdateMesocycleInput,
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle> {
  const data = parseWithSchema(updateMesocycleSchema, input);
  return deps.mesocycles.update(id, data);
}

/** Returns all mesocycles for a macrocycle, ordered by weekStart. */
export async function getMesocyclesByMacrocycle(
  macrocycleId: string,
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle[]> {
  return deps.mesocycles.findByMacrocycleId(macrocycleId);
}

/**
 * Validates that the weight percentages of all mesocycles within a period
 * sum to 100 when any manual weight change is submitted.
 *
 * @throws {Error} When the sum deviates from 100 by more than 0.1.
 */
export async function validateAndUpdateMesocycleWeight(
  id: string,
  newWeightPercentage: number,
  siblingWeightPercentages: number[],
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle> {
  const allWeights = [...siblingWeightPercentages, newWeightPercentage];
  const delta = validatePeriodWeightSum(allWeights);

  if (Math.abs(delta) > 0.1) {
    throw new Error(
      `Los pesos de los mesociclos dentro de la etapa deben sumar 100% (diferencia actual: ${delta > 0 ? "+" : ""}${delta}%)`,
    );
  }

  return deps.mesocycles.update(id, {
    weightPercentage: newWeightPercentage,
    isWeightManual: true,
  });
}

/** Marks a mesocycle as closed (sets closedAt = now). */
export async function closeMesocycle(
  id: string,
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<EfcMesocycle> {
  return deps.mesocycles.close(id);
}

/** Deletes a mesocycle. */
export async function deleteMesocycle(
  id: string,
  deps: { mesocycles: MesocycleRepositoryPort },
): Promise<void> {
  return deps.mesocycles.delete(id);
}
