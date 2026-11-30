"use server";

import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import {
  saveSession,
  updateSession,
  closeSession,
  deleteSession,
  saveBlock,
  updateBlock,
  deleteBlock,
  saveSet,
  updateSet,
  deleteSet,
  saveExercise,
  updateExercise,
  deleteExercise,
  searchExerciseLibrary,
} from "@/application/efc-training/use-cases";

// ─── Session actions ──────────────────────────────────────────────────────────

export async function saveSessionAction(formData: FormData) {
  try {
    const membership = await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();

    const date = formData.get("date") as string;
    const minDate = formData.get("minDate") as string | null;
    const maxDate = formData.get("maxDate") as string | null;

    if (minDate && date < minDate) {
      return {
        success: false as const,
        error: `La fecha ${date} es anterior al inicio del microciclo (${minDate})`,
      };
    }
    if (maxDate && date > maxDate) {
      return {
        success: false as const,
        error: `La fecha ${date} es posterior al fin del microciclo (${maxDate})`,
      };
    }

    const result = await saveSession(
      {
        microcycleId: formData.get("microcycleId") as string,
        tenantId: membership.tenantId,
        dayOfWeek: Number(formData.get("dayOfWeek")),
        date: formData.get("date") as string,
        intensityTarget:
          (formData.get("intensityTarget") as
            | "low"
            | "medium"
            | "high"
            | "max") ?? "medium",
        plannedMinutes: Number(formData.get("plannedMinutes") ?? 0),
        realMinutes: null,
        sessionRpe: null,
      },
      { sessions: deps.sessions },
    );
    return { success: true as const, id: result.id, session: result };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al guardar sesión",
    };
  }
}

export async function closeSessionAction(formData: FormData) {
  try {
    const membership = await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();

    const result = await closeSession(
      formData.get("sessionId") as string,
      membership.tenantId,
      Number(formData.get("realMinutes")),
      Number(formData.get("sessionRpe")),
      { sessions: deps.sessions },
    );
    return {
      success: true as const,
      srpe: result.srpe,
      compliance: result.compliance,
      delta: result.delta,
    };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al cerrar sesión",
    };
  }
}

export async function deleteSessionAction(sessionId: string) {
  try {
    const membership = await requireOperationalMembership();
    const deps = await createEfcTrainingDeps();
    await deleteSession(sessionId, membership.tenantId, {
      sessions: deps.sessions,
    });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al eliminar sesión",
    };
  }
}

// ─── Block actions ────────────────────────────────────────────────────────────

export async function saveBlockAction(formData: FormData) {
  try {
    const deps = await createEfcTrainingDeps();
    const result = await saveBlock(
      {
        sessionId: formData.get("sessionId") as string,
        category: formData.get("category") as
          | "cardiovascular"
          | "condicional"
          | "coordinativo"
          | "tecnico"
          | "tactico",
        efcPhaseFocus: formData.get("efcPhaseFocus") as "E" | "F" | "C",
        order: Number(formData.get("order")),
        minutesBlock: 0,
      },
      { sessions: deps.sessions },
    );
    return { success: true as const, id: result.id };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al guardar bloque",
    };
  }
}

export async function updateBlockMinutesAction(
  blockId: string,
  minutesBlock: number,
) {
  try {
    const deps = await createEfcTrainingDeps();
    await updateBlock(blockId, { minutesBlock }, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al actualizar bloque",
    };
  }
}

export async function deleteBlockAction(blockId: string) {
  try {
    const deps = await createEfcTrainingDeps();
    await deleteBlock(blockId, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al eliminar bloque",
    };
  }
}

// ─── Set actions ──────────────────────────────────────────────────────────────

export async function saveSetAction(formData: FormData) {
  try {
    const deps = await createEfcTrainingDeps();

    const workRaw = formData.get("workSeconds");
    const restRaw = formData.get("restSeconds");
    const rirRaw = formData.get("rirTarget");
    const rpeRaw = formData.get("rpeReal");

    const result = await saveSet(
      {
        blockId: formData.get("blockId") as string,
        setNumber: Number(formData.get("setNumber")),
        workSeconds: workRaw ? Number(workRaw) : null,
        restSeconds: restRaw ? Number(restRaw) : null,
        rirTarget: rirRaw ? Number(rirRaw) : null,
        rpeReal: rpeRaw ? Number(rpeRaw) : null,
      },
      { sessions: deps.sessions },
    );
    return { success: true as const, id: result.id };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al guardar serie",
    };
  }
}

export async function updateSetAction(
  setId: string,
  patch: {
    workSeconds?: number | null;
    restSeconds?: number | null;
    rirTarget?: number | null;
    rpeReal?: number | null;
  },
) {
  try {
    const deps = await createEfcTrainingDeps();
    await updateSet(setId, patch, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al actualizar serie",
    };
  }
}

export async function deleteSetAction(setId: string) {
  try {
    const deps = await createEfcTrainingDeps();
    await deleteSet(setId, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al eliminar serie",
    };
  }
}

// ─── Exercise actions ─────────────────────────────────────────────────────────

export async function saveExerciseAction(formData: FormData) {
  try {
    const deps = await createEfcTrainingDeps();

    const repsRaw = formData.get("reps");
    const loadRaw = formData.get("loadKg");
    const pctRaw = formData.get("percentage1rm");
    const libIdRaw = formData.get("exerciseLibraryId");

    const result = await saveExercise(
      {
        setId: formData.get("setId") as string,
        exerciseLibraryId: libIdRaw ? String(libIdRaw) : null,
        name: formData.get("name") as string,
        subtype: (formData.get("subtype") as string) ?? "",
        reps: repsRaw ? Number(repsRaw) : null,
        loadKg: loadRaw ? Number(loadRaw) : null,
        percentage1rm: pctRaw ? Number(pctRaw) : null,
        cognitiveComplexity:
          (formData.get("cognitiveComplexity") as "low" | "medium" | "high") ??
          "low",
        withOpponent: formData.get("withOpponent") === "true",
        completed: false,
      },
      { sessions: deps.sessions },
    );
    return { success: true as const, id: result.id };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al guardar ejercicio",
    };
  }
}

export async function toggleExerciseCompletedAction(
  exerciseId: string,
  completed: boolean,
) {
  try {
    const deps = await createEfcTrainingDeps();
    await updateExercise(
      exerciseId,
      { completed },
      { sessions: deps.sessions },
    );
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error:
        err instanceof Error ? err.message : "Error al actualizar ejercicio",
    };
  }
}

export async function deleteExerciseAction(exerciseId: string) {
  try {
    const deps = await createEfcTrainingDeps();
    await deleteExercise(exerciseId, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al eliminar ejercicio",
    };
  }
}

export async function updateExerciseFieldsAction(
  exerciseId: string,
  patch: {
    reps?: number | null;
    loadKg?: number | null;
    percentage1rm?: number | null;
    cognitiveComplexity?: "low" | "medium" | "high";
    withOpponent?: boolean;
  },
) {
  try {
    const deps = await createEfcTrainingDeps();
    await updateExercise(exerciseId, patch, { sessions: deps.sessions });
    return { success: true as const };
  } catch (err) {
    return {
      success: false as const,
      error:
        err instanceof Error ? err.message : "Error al actualizar ejercicio",
    };
  }
}

// ─── Load session hierarchy ───────────────────────────────────────────────────

/**
 * Loads the full block → set → exercise tree for a session in one call.
 * Used when the instructor expands a session that was saved in a previous visit.
 */
export async function loadSessionHierarchyAction(sessionId: string) {
  try {
    const deps = await createEfcTrainingDeps();

    const blocks = await deps.sessions.findBlocksBySession(sessionId);

    const setsPerBlock = await Promise.all(
      blocks.map((b) =>
        deps.sessions
          .findSetsByBlock(b.id)
          .then((sets) => ({ blockId: b.id, sets })),
      ),
    );

    const exercisesPerSet = await Promise.all(
      setsPerBlock.flatMap(({ sets }) =>
        sets.map((s) =>
          deps.sessions
            .findExercisesBySet(s.id)
            .then((exs) => ({ setId: s.id, exs })),
        ),
      ),
    );

    return {
      success: true as const,
      blocks,
      setsByBlock: Object.fromEntries(
        setsPerBlock.map(({ blockId, sets }) => [blockId, sets]),
      ),
      exercisesBySet: Object.fromEntries(
        exercisesPerSet.map(({ setId, exs }) => [setId, exs]),
      ),
    };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al cargar sesión",
    };
  }
}

// ─── Exercise library actions ─────────────────────────────────────────────────

export async function searchExerciseLibraryAction(query: string) {
  try {
    const deps = await createEfcTrainingDeps();
    const results = await searchExerciseLibrary(query, {
      exerciseLibrary: deps.exerciseLibrary,
    });
    return { success: true as const, results };
  } catch (err) {
    return {
      success: false as const,
      error: err instanceof Error ? err.message : "Error al buscar ejercicios",
      results: [],
    };
  }
}
