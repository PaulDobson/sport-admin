import Link from "next/link";
import { ArrowLeft, ArrowRight, Layers, Calendar, Lock } from "lucide-react";
import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import {
  MESOCYCLE_TYPE_LABELS,
  EFC_PERIOD_LABELS,
  EFC_PERIOD_COLORS,
  EFC_PERIOD_FOCUS,
} from "@/domain/efc-training";
import type { EfcMesocycle, EfcMacrocycle } from "@/domain/efc-training";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PERIOD_STYLES: Record<
  EfcMesocycle["period"],
  { badge: string; bar: string; ring: string; dot: string }
> = {
  E: {
    badge: "bg-blue-500/20 border-blue-500/40 text-blue-300",
    bar: "bg-blue-500",
    ring: "ring-blue-500/40",
    dot: "bg-blue-400",
  },
  F: {
    badge: "bg-green-500/20 border-green-500/40 text-green-300",
    bar: "bg-green-500",
    ring: "ring-green-500/40",
    dot: "bg-green-400",
  },
  C: {
    badge: "bg-amber-500/20 border-amber-500/40 text-amber-300",
    bar: "bg-amber-500",
    ring: "ring-amber-500/40",
    dot: "bg-amber-400",
  },
};

function PeriodBadge({ period }: { period: EfcMesocycle["period"] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PERIOD_STYLES[period].badge}`}
    >
      {period} — {EFC_PERIOD_LABELS[period]}
    </span>
  );
}

/** Visual week-bar: paints each week of the macrocycle, highlighting which
 *  weeks belong to this mesocycle. */
function WeekBar({
  macrocycle,
  meso,
}: {
  macrocycle: EfcMacrocycle;
  meso: EfcMesocycle;
}) {
  const start = new Date(macrocycle.startDate);
  const end = new Date(macrocycle.competitionDate);
  const totalWeeks = Math.max(
    1,
    Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 7)),
  );

  return (
    <div
      className="flex gap-0.5"
      aria-label={`Semanas ${meso.weekStart}–${meso.weekEnd} de ${totalWeeks}`}
      title={`Semanas ${meso.weekStart}–${meso.weekEnd} de ${totalWeeks}`}
    >
      {Array.from({ length: totalWeeks }, (_, i) => {
        const week = i + 1;
        const active = week >= meso.weekStart && week <= meso.weekEnd;
        return (
          <div
            key={week}
            aria-hidden="true"
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              active ? PERIOD_STYLES[meso.period].bar : "bg-muted"
            }`}
          />
        );
      })}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function MesocyclePage({
  searchParams,
}: {
  searchParams: Promise<{ athleteId?: string; macrocycleId?: string }>;
}) {
  const membership = await requireOperationalMembership();
  const params = await searchParams;
  const athleteId = params.athleteId ?? null;
  const efc = await createEfcTrainingDeps();

  // Resolve macrocycle — explicit id or active one
  let macrocycleId = params.macrocycleId ?? null;
  if (!macrocycleId && athleteId) {
    const active = await efc.macrocycles.findActiveByAthleteId(
      athleteId,
      membership.tenantId,
    );
    macrocycleId = active?.id ?? null;
  }

  const [macrocycle, mesocycles] = macrocycleId
    ? await Promise.all([
        efc.macrocycles.findById(macrocycleId, membership.tenantId),
        efc.mesocycles.findByMacrocycleId(macrocycleId),
      ])
    : [null, []];

  const totalWeeks = macrocycle
    ? Math.floor(
        (new Date(macrocycle.competitionDate).getTime() -
          new Date(macrocycle.startDate).getTime()) /
          (1000 * 60 * 60 * 24 * 7),
      )
    : 0;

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
          <Layers className="h-4 w-4" aria-hidden="true" />
          Método EFC
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Mesociclos
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Bloques intermedios de 2–6 semanas que estructuran cada etapa del
          macrociclo.
        </p>
      </header>

      {/* ── Empty: no macrocycle ─────────────────────────────────────────── */}
      {!macrocycle && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-12 text-center">
          <Calendar
            className="h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-semibold">Sin macrociclo activo</p>
          <p className="text-sm text-muted-foreground">
            Crea un macrociclo para ver sus mesociclos generados
            automáticamente.
          </p>
          <Link
            href={`/dashboard/trainings/efc/macrocycle${athleteId ? `?athleteId=${athleteId}` : ""}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Crear macrociclo
          </Link>
        </div>
      )}

      {/* ── Empty: macrocycle exists but no mesocycles ───────────────────── */}
      {macrocycle && mesocycles.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-12 text-center">
          <Layers
            className="h-10 w-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-semibold">Sin mesociclos generados</p>
          <p className="text-sm text-muted-foreground">
            Los mesociclos se generan automáticamente al crear el macrociclo.
          </p>
        </div>
      )}

      {/* ── Macrocycle + mesocycles ──────────────────────────────────────── */}
      {macrocycle && mesocycles.length > 0 && (
        <div className="rounded-2xl border border-border bg-card/50">
          {/* ── Macrocycle header — parent container ──────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div className="flex items-center gap-3">
              {/* Hierarchy icon */}
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20"
                aria-hidden="true"
              >
                <Calendar className="h-4 w-4" />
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

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">
                {totalWeeks} semanas · {mesocycles.length} mesociclos
              </span>
              <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-blue-300">
                E {macrocycle.ePercentage}%
              </span>
              <span className="rounded-full bg-green-500/10 px-2.5 py-0.5 text-green-300">
                F {macrocycle.fPercentage}%
              </span>
              <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
                C {macrocycle.cPercentage}%
              </span>
            </div>
          </div>

          {/* ── Mesocycles — children ──────────────────────────────────── */}
          <div className="divide-y divide-border">
            {mesocycles.map((meso, idx) => {
              const styles = PERIOD_STYLES[meso.period];
              const weekCount = meso.weekEnd - meso.weekStart + 1;
              const isLast = idx === mesocycles.length - 1;

              return (
                <article key={meso.id} className="p-5">
                  {/* ── Top row ─────────────────────────────────────── */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {/* Connector + order number */}
                      <div className="flex flex-col items-center pt-0.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-2 ${styles.ring} bg-background text-foreground`}
                          aria-label={`Mesociclo ${meso.order}`}
                        >
                          {meso.order}
                        </span>
                        {/* Vertical connector line to next item */}
                        {!isLast && (
                          <div
                            className="mt-1 w-px flex-1 bg-border"
                            style={{ minHeight: "1.5rem" }}
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      {/* Identity */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <PeriodBadge period={meso.period} />
                          <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                            {MESOCYCLE_TYPE_LABELS[meso.mesocycleType]}
                          </span>
                          {meso.closedAt && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-green-500/40 bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-green-300">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Cerrado
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold leading-snug">
                          {meso.objective}
                        </p>
                        <p className="max-w-prose text-xs leading-relaxed text-muted-foreground">
                          {EFC_PERIOD_FOCUS[meso.period]}
                        </p>
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="flex flex-col items-end gap-0.5 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground tabular-nums">
                        Semanas {meso.weekStart}–{meso.weekEnd}
                      </span>
                      <span>
                        {weekCount} {weekCount === 1 ? "semana" : "semanas"} ·{" "}
                        {meso.weightPercentage.toFixed(0)}% del período
                      </span>
                      {meso.isWeightManual && (
                        <span className="text-amber-400">Peso manual</span>
                      )}
                    </div>
                  </div>

                  {/* ── Week bar ─────────────────────────────────────── */}
                  <div className="mt-4 pl-9">
                    <WeekBar macrocycle={macrocycle} meso={meso} />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Semana {meso.weekStart} → {meso.weekEnd} de {totalWeeks}
                    </p>
                  </div>

                  {/* ── Action — single CTA ──────────────────────────── */}
                  <div className="mt-4 pl-9">
                    <Link
                      href={`/dashboard/trainings/efc/microcycle?mesocycleId=${meso.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                      className="inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      Ver microciclos de este mesociclo
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
