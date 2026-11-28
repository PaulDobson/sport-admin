import { redirect } from "next/navigation";
import Link from "next/link";
import { Calendar, ArrowLeft } from "lucide-react";
import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import {
  EFC_PERIOD_LABELS,
  EFC_PERIOD_COLORS,
  MESOCYCLE_TYPE_LABELS,
} from "@/domain/efc-training";
import { MicrocycleBuilderClient } from "./microcycle-builder-client";

export default async function MicyclePage({
  searchParams,
}: {
  searchParams: Promise<{
    athleteId?: string;
    macrocycleId?: string;
    mesocycleId?: string;
  }>;
}) {
  const membership = await requireOperationalMembership();
  const params = await searchParams;
  const athleteId = params.athleteId ?? null;
  const efc = await createEfcTrainingDeps();

  let mesocycleId = params.mesocycleId ?? null;

  // If only macrocycleId is provided, resolve the first mesocycle
  if (!mesocycleId && params.macrocycleId) {
    const mesocycles = await efc.mesocycles.findByMacrocycleId(
      params.macrocycleId,
    );
    if (mesocycles.length > 0) {
      redirect(
        `/dashboard/trainings/efc/microcycle?athleteId=${athleteId ?? ""}&mesocycleId=${mesocycles[0].id}`,
      );
    }
  }

  // Auto-resolve active macrocycle if nothing is supplied
  if (!mesocycleId && athleteId) {
    const active = await efc.macrocycles.findActiveByAthleteId(
      athleteId,
      membership.tenantId,
    );
    if (active) {
      const mesocycles = await efc.mesocycles.findByMacrocycleId(active.id);
      if (mesocycles.length > 0) {
        redirect(
          `/dashboard/trainings/efc/microcycle?athleteId=${athleteId}&mesocycleId=${mesocycles[0].id}`,
        );
      }
    }
  }

  const [mesocycle, existingMicrocycles] = mesocycleId
    ? await Promise.all([
        efc.mesocycles.findById(mesocycleId),
        efc.microcycles.findByMesocycleId(mesocycleId),
      ])
    : [null, []];

  // Count sessions per microcycle — used to decide the neon CTA in the client
  const sessionCountByMicrocycle: Record<string, number> = {};
  if (existingMicrocycles.length > 0) {
    const counts = await Promise.all(
      existingMicrocycles.map((mc) =>
        efc.sessions
          .findSessionsByMicrocycle(mc.id, membership.tenantId)
          .then((sessions) => ({ id: mc.id, count: sessions.length })),
      ),
    );
    for (const { id, count } of counts) {
      sessionCountByMicrocycle[id] = count;
    }
  }

  // Fetch macrocycle for the breadcrumb context bar
  const macrocycle = mesocycle
    ? await efc.macrocycles.findById(
        mesocycle.macrocycleId,
        membership.tenantId,
      )
    : null;

  // Sibling mesocycles for navigation
  const siblingMesocycles = macrocycle
    ? await efc.mesocycles.findByMacrocycleId(macrocycle.id)
    : [];

  const PERIOD_STYLES: Record<string, { badge: string }> = {
    blue: { badge: "bg-blue-500/20 border-blue-500/40 text-blue-300" },
    green: { badge: "bg-green-500/20 border-green-500/40 text-green-300" },
    amber: { badge: "bg-amber-500/20 border-amber-500/40 text-amber-300" },
  };

  return (
    <div className="space-y-6 pb-4 pt-2">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="space-y-1 px-1">
        <div className="mb-3">
          <Link
            href={`/dashboard/trainings/efc${athleteId ? `?athleteId=${athleteId}` : ""}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Planificación EFC
          </Link>
        </div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-400">
          <Calendar className="h-4 w-4" aria-hidden="true" />
          Método EFC
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Constructor de Microciclos
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Asigna minutos por actividad para cada día de la semana y registra la
          carga interna post-sesión.
        </p>
      </header>

      {/* ── Empty: no mesocycle ──────────────────────────────────────────── */}
      {!mesocycle && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-12 text-center">
          <Calendar
            className="h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-semibold">Sin mesociclo seleccionado</p>
          <p className="text-sm text-muted-foreground">
            Selecciona un deportista con macrociclo activo para crear
            microciclos.
          </p>
          <Link
            href={`/dashboard/trainings/efc/mesocycle${athleteId ? `?athleteId=${athleteId}` : ""}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Ir a Mesociclos
          </Link>
        </div>
      )}

      {/* ── Context: Macrociclo → Mesociclo ─────────────────────────────── */}
      {macrocycle && mesocycle && (
        <div className="rounded-2xl border border-border bg-card/50">
          {/* Macrocycle row — grandparent */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div className="flex items-center gap-3">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20"
                aria-hidden="true"
              >
                <Calendar className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Macrociclo activo
                </p>
                <p className="text-sm font-semibold tabular-nums">
                  {new Date(macrocycle.startDate).toLocaleDateString("es-CL")}
                  <span className="mx-1.5 text-muted-foreground">→</span>
                  {new Date(macrocycle.competitionDate).toLocaleDateString(
                    "es-CL",
                  )}
                </p>
              </div>
            </div>
            <Link
              href={`/dashboard/trainings/efc/mesocycle${athleteId ? `?athleteId=${athleteId}` : ""}`}
              className="text-xs text-muted-foreground underline-offset-2 hover:underline"
            >
              Ver todos los mesociclos
            </Link>
          </div>

          {/* Mesocycle row — parent — with sibling nav */}
          <div className="px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {/* Period indicator */}
                <span
                  className={`mt-0.5 inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    PERIOD_STYLES[EFC_PERIOD_COLORS[mesocycle.period]]?.badge ??
                    ""
                  }`}
                >
                  {mesocycle.period} — {EFC_PERIOD_LABELS[mesocycle.period]}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      Mesociclo {mesocycle.order} ·{" "}
                      {MESOCYCLE_TYPE_LABELS[mesocycle.mesocycleType]}
                    </p>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold">
                    {mesocycle.objective}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Semanas {mesocycle.weekStart}–{mesocycle.weekEnd}
                  </p>
                </div>
              </div>

              {/* Sibling mesocycle navigation */}
              {siblingMesocycles.length > 1 && (
                <div
                  className="flex items-center gap-1"
                  aria-label="Cambiar mesociclo"
                >
                  {siblingMesocycles
                    .sort((a, b) => a.order - b.order)
                    .map((sib) => {
                      const sibColor = EFC_PERIOD_COLORS[sib.period];
                      const isActive = sib.id === mesocycle.id;
                      const dotColor =
                        sibColor === "blue"
                          ? isActive
                            ? "bg-blue-400"
                            : "bg-blue-400/30"
                          : sibColor === "green"
                            ? isActive
                              ? "bg-green-400"
                              : "bg-green-400/30"
                            : isActive
                              ? "bg-amber-400"
                              : "bg-amber-400/30";
                      return (
                        <Link
                          key={sib.id}
                          href={`/dashboard/trainings/efc/microcycle?mesocycleId=${sib.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                          title={`Mesociclo ${sib.order} · Semanas ${sib.weekStart}–${sib.weekEnd}`}
                          aria-current={isActive ? "page" : undefined}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ring-1 transition-colors ${
                            isActive
                              ? "bg-card ring-border text-foreground"
                              : "text-muted-foreground ring-transparent hover:bg-muted"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${dotColor}`}
                            aria-hidden="true"
                          />
                          <span className="sr-only">Mesociclo {sib.order}</span>
                        </Link>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Microcycle builder ───────────────────────────────────────────── */}
      {mesocycle && (
        <MicrocycleBuilderClient
          key={mesocycle.id}
          mesocycle={mesocycle}
          existingMicrocycles={existingMicrocycles}
          sessionCountByMicrocycle={sessionCountByMicrocycle}
          athleteId={athleteId ?? ""}
        />
      )}
    </div>
  );
}
