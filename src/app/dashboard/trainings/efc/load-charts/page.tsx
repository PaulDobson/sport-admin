import Link from "next/link";
import { TrendingUp, ArrowLeft } from "lucide-react";
import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import { LoadChartsClient } from "./load-charts-client";

export default async function LoadChartsPage({
  searchParams,
}: {
  searchParams: Promise<{ athleteId?: string }>;
}) {
  const membership = await requireOperationalMembership();
  const { athleteId } = await searchParams;
  const efc = await createEfcTrainingDeps();

  const macrocycle = athleteId
    ? await efc.macrocycles.findActiveByAthleteId(
        athleteId,
        membership.tenantId,
      )
    : null;

  const microcycles = macrocycle
    ? await efc.microcycles.findByMacrocycleId(macrocycle.id)
    : [];

  // Aggregate planned minutes per microcycle from its sessions
  const microcycleLoads = await Promise.all(
    microcycles.map(async (mc) => {
      const sessions = await efc.sessions.findSessionsByMicrocycle(
        mc.id,
        membership.tenantId,
      );
      const totalMinutes = sessions.reduce(
        (s, ses) => s + ses.plannedMinutes,
        0,
      );
      return { microcycle: mc, totalMinutes };
    }),
  );

  return (
    <div className="space-y-8 pb-4 pt-2">
      <header className="space-y-1 px-1">
        <div className="mb-3">
          <Link
            href={`/dashboard/trainings/efc${athleteId ? `?athleteId=${athleteId}` : ""}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Planificación EFC
          </Link>
        </div>

        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-400">
          <TrendingUp aria-hidden="true" className="h-4 w-4" />
          Método EFC
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Ondulación de Carga
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Visualiza el volumen semanal, la distribución EFC y la intensidad
          diaria del macrociclo activo.
        </p>
      </header>

      <LoadChartsClient
        macrocycle={macrocycle}
        microcycleLoads={microcycleLoads}
      />
    </div>
  );
}
