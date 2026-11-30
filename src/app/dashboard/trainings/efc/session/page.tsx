import { redirect } from "next/navigation";
import Link from "next/link";
import { Calendar, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import {
  MICROCYCLE_TYPE_LABELS,
  MESOCYCLE_TYPE_LABELS,
  EFC_PERIOD_LABELS,
} from "@/domain/efc-training";
import type {
  EfcMicrocycle,
  EfcMesocycle,
  EfcMacrocycle,
  EfcBlock,
  EfcSet,
  EfcExercise,
} from "@/domain/efc-training";
import { SessionBuilderClient } from "./session-builder-client";

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{
    athleteId?: string;
    microcycleId?: string;
  }>;
}) {
  const membership = await requireOperationalMembership();
  const params = await searchParams;
  const athleteId = params.athleteId ?? null;
  const microcycleId = params.microcycleId ?? null;
  const efc = await createEfcTrainingDeps();

  // ── Auto-resolve: si no hay microcycleId, ir al primero del macro activo ──
  if (!microcycleId && athleteId) {
    const active = await efc.macrocycles.findActiveByAthleteId(
      athleteId,
      membership.tenantId,
    );
    if (active) {
      const mesocycles = await efc.mesocycles.findByMacrocycleId(active.id);
      for (const meso of mesocycles) {
        const microcycles = await efc.microcycles.findByMesocycleId(meso.id);
        if (microcycles.length > 0) {
          redirect(
            `/dashboard/trainings/efc/session?athleteId=${athleteId}&microcycleId=${microcycles[0].id}`,
          );
        }
      }
    }
  }

  // ── Resolver toda la jerarquía desde el microciclo ────────────────────────
  let microcycle: EfcMicrocycle | null = null;
  let mesocycle: EfcMesocycle | null = null;
  let macrocycle: EfcMacrocycle | null = null;
  let siblingMicrocycles: EfcMicrocycle[] = [];

  if (microcycleId) {
    microcycle = await efc.microcycles.findById(microcycleId);
    if (microcycle) {
      mesocycle = await efc.mesocycles.findById(microcycle.mesocycleId);
      if (mesocycle) {
        [macrocycle, siblingMicrocycles] = await Promise.all([
          efc.macrocycles.findById(mesocycle.macrocycleId, membership.tenantId),
          efc.microcycles.findByMesocycleId(mesocycle.id),
        ]);
      }
    }
  }

  const existingSessions = microcycle
    ? await efc.sessions.findSessionsByMicrocycle(
        microcycle.id,
        membership.tenantId,
      )
    : [];

  const exerciseLibrary = microcycle ? await efc.exerciseLibrary.findAll() : [];

  // ── Pre-cargar jerarquía completa (bloques → sets → ejercicios) ───────────
  // Esto evita que el usuario vea "todo en cero" al recargar la página.
  // La carga lazy (loadSessionHierarchyAction) queda como fallback para
  // sesiones creadas en la misma visita.
  const initialBlocks: Record<string, EfcBlock[]> = {};
  const initialSets: Record<string, EfcSet[]> = {};
  const initialExercises: Record<string, EfcExercise[]> = {};
  const initialLoadedSessions = new Set<string>();

  if (existingSessions.length > 0) {
    await Promise.all(
      existingSessions.map(async (session) => {
        const blocks = await efc.sessions.findBlocksBySession(session.id);
        initialBlocks[session.id] = blocks;
        initialLoadedSessions.add(session.id);

        await Promise.all(
          blocks.map(async (block) => {
            const sets = await efc.sessions.findSetsByBlock(block.id);
            initialSets[block.id] = sets;

            await Promise.all(
              sets.map(async (set) => {
                const exercises = await efc.sessions.findExercisesBySet(set.id);
                initialExercises[set.id] = exercises;
              }),
            );
          }),
        );
      }),
    );
  }

  // ── Microciclos adyacentes para navegar ───────────────────────────────────
  const sortedSiblings = [...siblingMicrocycles].sort(
    (a, b) => a.weekNumber - b.weekNumber,
  );
  const currentIndex = sortedSiblings.findIndex((m) => m.id === microcycleId);
  const prevMicrocycle =
    currentIndex > 0 ? sortedSiblings[currentIndex - 1] : null;
  const nextMicrocycle =
    currentIndex < sortedSiblings.length - 1
      ? sortedSiblings[currentIndex + 1]
      : null;

  const macrocycleStartDate = macrocycle?.startDate ?? null;

  return (
    <div className="space-y-6 pb-4 pt-2">
      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <div className="px-1">
        <Link
          href={`/dashboard/trainings/efc${athleteId ? `?athleteId=${athleteId}` : ""}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Planificación EFC
        </Link>
      </div>

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <header className="space-y-1 px-1">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-400">
          <Calendar aria-hidden="true" className="h-4 w-4" />
          Método EFC
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Constructor de Sesiones
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Organiza cada día de entrenamiento en bloques, series y ejercicios.
        </p>
      </header>

      {/* ── Jerarquía contextual ─────────────────────────────────────────── */}
      {macrocycle && mesocycle && microcycle && (
        <section className="rounded-xl border border-border bg-card px-5 py-4">
          {/* Cadena jerárquica */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Macrociclo</span>
            <span>
              {new Date(macrocycle.startDate).toLocaleDateString("es-CL")}
              {" → "}
              {new Date(macrocycle.competitionDate).toLocaleDateString("es-CL")}
            </span>
            <span className="text-muted-foreground/40">›</span>
            <span className="font-medium text-foreground">
              Mesociclo #{mesocycle.order}
            </span>
            <span>
              {EFC_PERIOD_LABELS[mesocycle.period]} ·{" "}
              {MESOCYCLE_TYPE_LABELS[mesocycle.mesocycleType]}
            </span>
            <span className="text-muted-foreground/40">›</span>
            <span className="font-semibold text-primary">
              Semana {microcycle.weekNumber}
            </span>
            <span>
              {MICROCYCLE_TYPE_LABELS[microcycle.microcycleType]} · Int{" "}
              {microcycle.intensityTarget}
            </span>
          </div>

          {/* Objetivo del microciclo */}
          {microcycle.objective && (
            <p className="mt-1.5 text-sm font-medium">{microcycle.objective}</p>
          )}

          {/* Rango de fechas de la semana */}
          {macrocycleStartDate &&
            (() => {
              const start = new Date(`${macrocycleStartDate}T00:00:00Z`);
              const offset = (microcycle.weekNumber - 1) * 7;
              const mon = new Date(start);
              mon.setUTCDate(start.getUTCDate() + offset);
              const sun = new Date(mon);
              sun.setUTCDate(mon.getUTCDate() + 6);
              return (
                <p className="mt-1 text-xs text-muted-foreground">
                  📅 {mon.toLocaleDateString("es-CL")} —{" "}
                  {sun.toLocaleDateString("es-CL")}
                </p>
              );
            })()}

          {/* Navegación entre semanas del mesociclo */}
          {sortedSiblings.length > 1 && (
            <div className="mt-3 flex items-center gap-2">
              {prevMicrocycle ? (
                <Link
                  href={`/dashboard/trainings/efc/session?microcycleId=${prevMicrocycle.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ChevronLeft className="h-3 w-3" />S
                  {prevMicrocycle.weekNumber}
                </Link>
              ) : (
                <span className="inline-flex h-7 w-16 items-center" />
              )}

              <div className="flex gap-1">
                {sortedSiblings.map((mc) => (
                  <Link
                    key={mc.id}
                    href={`/dashboard/trainings/efc/session?microcycleId=${mc.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded text-[11px] font-bold transition-colors ${
                      mc.id === microcycleId
                        ? "bg-primary text-primary-foreground"
                        : "border border-border text-muted-foreground hover:bg-muted"
                    }`}
                    title={`Semana ${mc.weekNumber} — ${MICROCYCLE_TYPE_LABELS[mc.microcycleType]}`}
                  >
                    {mc.weekNumber}
                  </Link>
                ))}
              </div>

              {nextMicrocycle ? (
                <Link
                  href={`/dashboard/trainings/efc/session?microcycleId=${nextMicrocycle.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  S{nextMicrocycle.weekNumber}
                  <ChevronRight className="h-3 w-3" />
                </Link>
              ) : (
                <span className="inline-flex h-7 w-16 items-center" />
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Empty state ─────────────────────────────────────────────────── */}
      {!microcycle && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-12 text-center">
          <Calendar
            className="h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-semibold">Sin microciclo seleccionado</p>
          <p className="text-sm text-muted-foreground">
            Accede desde un microciclo planificado para crear sus sesiones.
          </p>
          <Link
            href={`/dashboard/trainings/efc/microcycle${athleteId ? `?athleteId=${athleteId}` : ""}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Ir a Microciclos
          </Link>
        </div>
      )}

      {/* ── Session builder ──────────────────────────────────────────────── */}
      {microcycle && (
        <SessionBuilderClient
          microcycle={microcycle}
          existingSessions={existingSessions}
          exerciseLibrary={exerciseLibrary}
          tenantId={membership.tenantId}
          macrocycleStartDate={macrocycleStartDate}
          mesocycleWeekStart={microcycle.weekNumber}
          mesocycleWeekEnd={microcycle.weekNumber}
          mesocyclePeriod={mesocycle?.period ?? "E"}
          plannedMinutesPerSession={
            macrocycle ? Math.round(macrocycle.hoursPerSession * 60) : null
          }
          initialBlocks={initialBlocks}
          initialSets={initialSets}
          initialExercises={initialExercises}
          initialLoadedSessions={[...initialLoadedSessions]}
        />
      )}
    </div>
  );
}
