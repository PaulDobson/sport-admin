"use client";

import { useRouter } from "next/navigation";
import { Users, ChevronRight } from "lucide-react";
import type { Student } from "@/domain/instructor-operations/student";

interface Props {
  athletes: Student[];
}

/**
 * EfcAthleteSelector — shown above the module grid when no athleteId is in
 * the URL. Acts as a clear "step 1" prompt before the rest of the panel
 * becomes usable.
 */
export function EfcAthleteSelector({ athletes }: Props) {
  const router = useRouter();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    if (id) router.push(`/dashboard/trainings/efc?athleteId=${id}`);
  }

  return (
    <section
      className="flex items-start gap-4 rounded-xl border border-amber-500/30 bg-amber-500/5 px-5 py-4"
      aria-label="Selección de deportista requerida"
    >
      {/* Step indicator */}
      <span
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-black"
        aria-hidden="true"
      >
        1
      </span>

      <div className="flex flex-1 flex-wrap items-center gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Selecciona un deportista para comenzar
          </p>
          <p className="text-xs text-muted-foreground">
            Los módulos se habilitarán una vez elijas al deportista.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Users className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <label className="sr-only" htmlFor="efc-athlete-select">
            Deportista
          </label>
          <select
            id="efc-athlete-select"
            onChange={handleChange}
            defaultValue=""
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary"
          >
            <option value="" disabled>
              — Elegir deportista —
            </option>
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName}
              </option>
            ))}
          </select>
          <ChevronRight
            className="h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  );
}
