import { z } from "zod";
import { parseWithSchema } from "@/application/shared/validation/parse-with-schema";
import type {
  MicrocycleRepositoryPort,
  MacrocycleRepositoryPort,
} from "../ports";

// ─── Schema ───────────────────────────────────────────────────────────────────

const saveMicrocycleSchema = z.object({
  mesocycleId: z.string().uuid(),
  weekNumber: z.number().int().min(1).max(52),
  microcycleType: z.enum(["AJ", "C", "I", "AC", "CO", "R"]),
  intensityTarget: z.number().int().min(0).max(9),
  loadPeaks: z
    .union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal("adjacent"),
      z.literal("competition"),
    ])
    .default(1),
  objective: z.string().max(500).default(""),
});

export type SaveMicrocycleInput = z.input<typeof saveMicrocycleSchema>;

// ─── Use cases ────────────────────────────────────────────────────────────────

export async function saveMicrocycle(
  input: SaveMicrocycleInput,
  deps: {
    microcycles: MicrocycleRepositoryPort;
    macrocycles: MacrocycleRepositoryPort;
  },
) {
  const data = parseWithSchema(saveMicrocycleSchema, input);

  const existing = await deps.microcycles.findByWeekNumber(
    data.mesocycleId,
    data.weekNumber,
  );
  if (existing) {
    throw new Error(
      `Ya existe un microciclo para la semana ${data.weekNumber} en este mesociclo`,
    );
  }

  return deps.microcycles.save(
    data as Parameters<typeof deps.microcycles.save>[0],
  );
}

export async function getMicrocyclesByMesocycle(
  mesocycleId: string,
  deps: { microcycles: MicrocycleRepositoryPort },
) {
  return deps.microcycles.findByMesocycleId(mesocycleId);
}

export async function getMicrocyclesByMacrocycle(
  macrocycleId: string,
  deps: { microcycles: MicrocycleRepositoryPort },
) {
  return deps.microcycles.findByMacrocycleId(macrocycleId);
}
