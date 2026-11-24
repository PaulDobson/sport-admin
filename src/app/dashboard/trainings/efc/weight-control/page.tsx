import Link from "next/link";
import { Scale, ArrowLeft } from "lucide-react";
import { requireOperationalMembership } from "@/app/_lib/operational-context";
import { createEfcTrainingDeps } from "@/infrastructure/composition/efc-training-composition";
import { getWeightControlData } from "@/application/efc-training/use-cases";
import { WeightControlClient } from "./weight-control-client";

export default async function WeightControlPage({
  searchParams,
}: {
  searchParams: Promise<{ athleteId?: string }>;
}) {
  const membership = await requireOperationalMembership();
  const { athleteId } = await searchParams;
  const efc = await createEfcTrainingDeps();

  const { records, metrics } = athleteId
    ? await getWeightControlData(athleteId, membership.tenantId, 90, {
        weightControl: efc.weightControl,
      })
    : { records: [], metrics: null };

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
          <Scale aria-hidden="true" className="h-4 w-4" />
          Método EFC
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Control de Peso — Competencia
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Monitorea el descenso de peso previo al pesaje oficial y detecta
          riesgos de deshidratación.
        </p>
      </header>

      <WeightControlClient
        athleteId={athleteId ?? ""}
        records={records}
        metrics={metrics}
      />
    </div>
  );
}
