"use server";

import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import { saveMicrocycle } from "@/application/efc-training/use-cases";

function parseLoadPeaks(
  raw: FormDataEntryValue | null,
): 1 | 2 | 3 | "adjacent" | "competition" {
  if (raw === "adjacent" || raw === "competition") return raw;
  return Number(raw ?? 1) as 1 | 2 | 3;
}

export async function saveMicrocycleAction(formData: FormData) {
  try {
    await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();

    const result = await saveMicrocycle(
      {
        mesocycleId: formData.get("mesocycleId") as string,
        weekNumber: Number(formData.get("weekNumber")),
        microcycleType: formData.get("microcycleType") as
          | "AJ"
          | "C"
          | "I"
          | "AC"
          | "CO"
          | "R",
        intensityTarget: Number(formData.get("intensityTarget")),
        loadPeaks: parseLoadPeaks(formData.get("loadPeaks")),
        objective: (formData.get("objective") as string) ?? "",
      },
      { microcycles: deps.microcycles, macrocycles: deps.macrocycles },
    );
    return { success: true as const, id: result.id };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al guardar",
    };
  }
}

export async function updateMicrocycleAction(id: string, formData: FormData) {
  try {
    await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();

    const result = await deps.microcycles.update(id, {
      microcycleType: formData.get("microcycleType") as
        | "AJ"
        | "C"
        | "I"
        | "AC"
        | "CO"
        | "R",
      intensityTarget: Number(formData.get("intensityTarget")) as
        | 0
        | 1
        | 2
        | 3
        | 4
        | 5
        | 6
        | 7
        | 8
        | 9,
      loadPeaks: parseLoadPeaks(formData.get("loadPeaks")),
      objective: (formData.get("objective") as string) ?? "",
    });
    return { success: true as const, microcycle: result };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al actualizar",
    };
  }
}

export async function deleteMicrocycleAction(id: string) {
  try {
    await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();
    await deps.microcycles.delete(id);
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al eliminar",
    };
  }
}
