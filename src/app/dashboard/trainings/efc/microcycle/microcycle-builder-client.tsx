"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Save,
  Pencil,
  Trash2,
  X,
  Plus,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import type { EfcMesocycle, EfcMicrocycle } from "@/domain/efc-training";
import {
  INTENSITY_LABELS,
  MICROCYCLE_TYPE_LABELS,
  EFC_PERIOD_COLORS,
} from "@/domain/efc-training";
import {
  saveMicrocycleAction,
  updateMicrocycleAction,
  deleteMicrocycleAction,
} from "./actions";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Props {
  mesocycle: EfcMesocycle;
  existingMicrocycles: EfcMicrocycle[];
  /** Session count per microcycle id — 0 or missing means no sessions yet. */
  sessionCountByMicrocycle: Record<string, number>;
  athleteId: string;
}

type MicrocycleType = EfcMicrocycle["microcycleType"];
type IntensityScale = EfcMicrocycle["intensityTarget"];
type LoadPeaksStr = "1" | "2" | "3" | "adjacent" | "competition";

const LOAD_PEAKS_LABELS: Record<LoadPeaksStr, string> = {
  "1": "1 pico",
  "2": "2 picos",
  "3": "3 picos",
  adjacent: "2 picos adyacentes",
  competition: "Competencia",
};

function loadPeaksToStr(lp: EfcMicrocycle["loadPeaks"]): LoadPeaksStr {
  return String(lp) as LoadPeaksStr;
}

const PERIOD_DOT: Record<string, string> = {
  blue: "bg-blue-400",
  green: "bg-green-400",
  amber: "bg-amber-400",
};

// ─── Microcycle row ───────────────────────────────────────────────────────────

interface RowProps {
  mc: EfcMicrocycle;
  mesocycle: EfcMesocycle;
  isLast: boolean;
  hasSessions: boolean;
  athleteId: string;
  onUpdated: (updated: EfcMicrocycle) => void;
  onDeleted: (id: string) => void;
}

function MicrocycleRow({
  mc,
  mesocycle,
  isLast,
  hasSessions,
  athleteId,
  onUpdated,
  onDeleted,
}: RowProps) {
  const [editing, setEditing] = useState(false);
  const [type, setType] = useState<MicrocycleType>(mc.microcycleType);
  const [intensity, setIntensity] = useState<IntensityScale>(
    mc.intensityTarget,
  );
  const [peaks, setPeaks] = useState<LoadPeaksStr>(
    loadPeaksToStr(mc.loadPeaks),
  );
  const [objective, setObjective] = useState(mc.objective);
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const dotColor =
    PERIOD_DOT[EFC_PERIOD_COLORS[mesocycle.period]] ?? "bg-muted-foreground";

  function handleCancel() {
    setType(mc.microcycleType);
    setIntensity(mc.intensityTarget);
    setPeaks(loadPeaksToStr(mc.loadPeaks));
    setObjective(mc.objective);
    setErr(null);
    setEditing(false);
  }

  function handleSave() {
    const fd = new FormData();
    fd.set("microcycleType", type);
    fd.set("intensityTarget", String(intensity));
    fd.set("loadPeaks", peaks);
    fd.set("objective", objective);
    startTransition(async () => {
      const res = await updateMicrocycleAction(mc.id, fd);
      if (res.success) {
        onUpdated(res.microcycle);
        setEditing(false);
        setErr(null);
      } else {
        setErr(res.error);
      }
    });
  }

  function handleDelete() {
    if (
      !confirm(
        `¿Eliminar la semana ${mc.weekNumber}? Esta acción no se puede deshacer.`,
      )
    )
      return;
    startTransition(async () => {
      const res = await deleteMicrocycleAction(mc.id);
      if (res.success) onDeleted(mc.id);
      else setErr(res.error);
    });
  }

  return (
    <div className="flex items-stretch gap-0">
      {/* ── Connector column ────────────────────────────────────────── */}
      <div className="flex w-8 shrink-0 flex-col items-center">
        <span
          className={`mt-3.5 h-3 w-3 shrink-0 rounded-full ring-2 ring-background ${dotColor}`}
          aria-hidden="true"
        />
        {!isLast && (
          <div className="mt-1 w-px flex-1 bg-border" aria-hidden="true" />
        )}
      </div>

      {/* ── Card ────────────────────────────────────────────────────── */}
      <div className="mb-3 flex-1 rounded-xl border border-border bg-card p-4">
        {/* Top row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">
              S{mc.weekNumber}
            </span>
            {!editing ? (
              <div>
                <p className="text-sm font-semibold">
                  {MICROCYCLE_TYPE_LABELS[mc.microcycleType]}
                </p>
                <p className="text-xs text-muted-foreground">
                  Int {mc.intensityTarget} (
                  {INTENSITY_LABELS[mc.intensityTarget]}){" · "}
                  {LOAD_PEAKS_LABELS[loadPeaksToStr(mc.loadPeaks)]}
                </p>
              </div>
            ) : (
              <span className="text-xs font-medium text-amber-400">
                Editando semana {mc.weekNumber}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5">
            {!editing ? (
              <>
                {/* Primary CTA: go to sessions */}
                {hasSessions ? (
                  // Has sessions — calm style
                  <Link
                    href={`/dashboard/trainings/efc/session?microcycleId=${mc.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary/10 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-primary"
                    aria-label={`Ver sesiones de semana ${mc.weekNumber}`}
                  >
                    Programar sesiones
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ) : (
                  // No sessions — neon pulsing CTA
                  <Link
                    href={`/dashboard/trainings/efc/session?microcycleId=${mc.id}${athleteId ? `&athleteId=${athleteId}` : ""}`}
                    className="
                      relative inline-flex h-8 items-center gap-1.5 rounded-lg px-3
                      text-xs font-bold
                      bg-amber-400 text-black
                      shadow-[0_0_10px_2px_rgba(251,191,36,0.5)]
                      animate-pulse
                      hover:bg-amber-300 hover:shadow-[0_0_16px_4px_rgba(251,191,36,0.7)]
                      focus-visible:outline-2 focus-visible:outline-amber-400
                      transition-all duration-200
                    "
                    aria-label={`Crear sesiones para semana ${mc.weekNumber} — sin sesiones`}
                  >
                    Programar sesiones
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={`Editar semana ${mc.weekNumber}`}
                >
                  <Pencil className="h-3 w-3" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isPending}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-destructive/40 px-2.5 text-xs font-medium text-destructive/70 transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-45"
                  aria-label={`Eliminar semana ${mc.weekNumber}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isPending}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-45"
                >
                  <Save className="h-3 w-3" />
                  {isPending ? "Guardando…" : "Guardar"}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3 w-3" />
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Objective (view) */}
        {!editing && mc.objective && (
          <p className="mt-1.5 text-xs text-muted-foreground">{mc.objective}</p>
        )}

        {/* Edit form */}
        {editing && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">Tipo</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as MicrocycleType)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {Object.entries(MICROCYCLE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {k} — {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                Intensidad
              </span>
              <select
                value={intensity}
                onChange={(e) =>
                  setIntensity(Number(e.target.value) as IntensityScale)
                }
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {Object.entries(INTENSITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {k} — {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              <span className="font-medium text-muted-foreground">
                Picos de carga
              </span>
              <select
                value={peaks}
                onChange={(e) => setPeaks(e.target.value as LoadPeaksStr)}
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              >
                {Object.entries(LOAD_PEAKS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs sm:col-span-2 lg:col-span-1">
              <span className="font-medium text-muted-foreground">
                Objetivo
              </span>
              <input
                type="text"
                maxLength={500}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Objetivo de la semana…"
                className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
              />
            </label>
          </div>
        )}

        {err && (
          <p className="mt-2 text-xs text-destructive" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function MicrocycleBuilderClient({
  mesocycle,
  existingMicrocycles: initialMicrocycles,
  sessionCountByMicrocycle: initialSessionCounts,
  athleteId,
}: Props) {
  const [microcycles, setMicrocycles] = useState<EfcMicrocycle[]>(
    [...initialMicrocycles].sort((a, b) => a.weekNumber - b.weekNumber),
  );

  // Track session counts — optimistically updated when a new microcycle is saved
  // (new ones always start at 0)
  const [sessionCounts, setSessionCounts] =
    useState<Record<string, number>>(initialSessionCounts);

  const weekRange = Array.from(
    { length: mesocycle.weekEnd - mesocycle.weekStart + 1 },
    (_, i) => mesocycle.weekStart + i,
  );
  const assignedWeeks = new Set(microcycles.map((m) => m.weekNumber));
  const availableWeeks = weekRange.filter((w) => !assignedWeeks.has(w));
  const allAssigned = availableWeeks.length === 0;

  // New microcycle form state
  const [weekNumber, setWeekNumber] = useState<number>(
    availableWeeks[0] ?? mesocycle.weekStart,
  );
  const [microcycleType, setMicrocycleType] = useState<MicrocycleType>("C");
  const [intensityTarget, setIntensityTarget] = useState<IntensityScale>(3);
  const [loadPeaks, setLoadPeaks] = useState<LoadPeaksStr>("1");
  const [objective, setObjective] = useState("");
  const [isPending, startTransition] = useTransition();
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [showForm, setShowForm] = useState(initialMicrocycles.length === 0);

  const isDuplicate = assignedWeeks.has(weekNumber);

  function handleSave() {
    if (isDuplicate) return;
    const fd = new FormData();
    fd.set("mesocycleId", mesocycle.id);
    fd.set("weekNumber", String(weekNumber));
    fd.set("microcycleType", microcycleType);
    fd.set("intensityTarget", String(intensityTarget));
    fd.set("loadPeaks", loadPeaks);
    fd.set("objective", objective);

    startTransition(async () => {
      const res = await saveMicrocycleAction(fd);
      if (res.success) {
        const newMc: EfcMicrocycle = {
          id: res.id,
          mesocycleId: mesocycle.id,
          weekNumber,
          microcycleType,
          intensityTarget,
          loadPeaks: Number(loadPeaks) as EfcMicrocycle["loadPeaks"],
          objective,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setMicrocycles((prev) =>
          [...prev, newMc].sort((a, b) => a.weekNumber - b.weekNumber),
        );
        // New microcycle has no sessions yet
        setSessionCounts((prev) => ({ ...prev, [res.id]: 0 }));
        setSaveMsg({ ok: true, text: `Semana ${weekNumber} guardada` });
        setObjective("");
        const nextWeek = availableWeeks.find((w) => w > weekNumber);
        if (nextWeek) setWeekNumber(nextWeek);
        setShowForm(false);
      } else {
        setSaveMsg({ ok: false, text: res.error });
      }
    });
  }

  function handleUpdated(updated: EfcMicrocycle) {
    setMicrocycles((prev) =>
      prev.map((m) => (m.id === updated.id ? updated : m)),
    );
  }

  function handleDeleted(id: string) {
    const deleted = microcycles.find((m) => m.id === id);
    setMicrocycles((prev) => prev.filter((m) => m.id !== id));
    if (deleted) setWeekNumber(deleted.weekNumber);
    setShowForm(true);
  }

  // Week progress dots
  const dotColor =
    PERIOD_DOT[EFC_PERIOD_COLORS[mesocycle.period]] ?? "bg-primary";

  return (
    <div className="space-y-6">
      {/* ── Mesocycle week progress ──────────────────────────────────── */}
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex gap-1" aria-label="Progreso de semanas">
          {weekRange.map((w) => (
            <span
              key={w}
              title={`Semana ${w}${assignedWeeks.has(w) ? " — planificada" : " — pendiente"}`}
              className={`inline-flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold transition-colors ${
                assignedWeeks.has(w)
                  ? `${dotColor} text-black`
                  : "bg-muted text-muted-foreground/50"
              }`}
            >
              {w}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {microcycles.length} de {weekRange.length} semanas planificadas
        </p>
      </div>

      {/* ── Existing microcycles as hierarchical list ────────────────── */}
      {microcycles.length > 0 && (
        <div className="pl-0">
          {microcycles.map((mc, idx) => (
            <MicrocycleRow
              key={mc.id}
              mc={mc}
              mesocycle={mesocycle}
              isLast={idx === microcycles.length - 1 && allAssigned}
              hasSessions={(sessionCounts[mc.id] ?? 0) > 0}
              athleteId={athleteId}
              onUpdated={handleUpdated}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      )}

      {/* ── All weeks complete ───────────────────────────────────────── */}
      {allAssigned && (
        <div className="flex items-center gap-2.5 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          Todas las semanas del mesociclo están planificadas.
          <span className="ml-auto text-xs text-green-400/70">
            Haz clic en{" "}
            <strong className="text-green-300">Programar sesiones</strong> en
            cada semana para continuar.
          </span>
        </div>
      )}

      {/* ── Add week button ──────────────────────────────────────────── */}
      {!showForm && !allAssigned && (
        <button
          type="button"
          onClick={() => {
            const nextFree = availableWeeks[0];
            if (nextFree) setWeekNumber(nextFree);
            setShowForm(true);
            setSaveMsg(null);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-dashed border-border px-5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Agregar semana
        </button>
      )}

      {/* ── New microcycle form ──────────────────────────────────────── */}
      {showForm && !allAssigned && (
        <section className="rounded-xl border border-primary/20 bg-primary/5 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
                aria-hidden="true"
              >
                +
              </span>
              <h2 className="text-sm font-semibold">Nueva semana</h2>
            </div>
            {microcycles.length > 0 && (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs text-muted-foreground hover:text-foreground"
                aria-label="Cerrar formulario"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">
                Semana N°
              </span>
              <select
                value={weekNumber}
                onChange={(e) => setWeekNumber(Number(e.target.value))}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {availableWeeks.map((w) => (
                  <option key={w} value={w}>
                    Semana {w}
                  </option>
                ))}
              </select>
              {isDuplicate && (
                <span className="text-xs text-destructive" role="alert">
                  Ya existe un microciclo para la semana {weekNumber}
                </span>
              )}
            </label>

            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">Tipo</span>
              <select
                value={microcycleType}
                onChange={(e) =>
                  setMicrocycleType(e.target.value as MicrocycleType)
                }
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {Object.entries(MICROCYCLE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {k} — {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">
                Intensidad objetivo
              </span>
              <select
                value={intensityTarget}
                onChange={(e) =>
                  setIntensityTarget(Number(e.target.value) as IntensityScale)
                }
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {Object.entries(INTENSITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {k} — {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-muted-foreground">
                Picos de carga
              </span>
              <select
                value={loadPeaks}
                onChange={(e) => setLoadPeaks(e.target.value as LoadPeaksStr)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {Object.entries(LOAD_PEAKS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-sm sm:col-span-2">
              <span className="font-medium text-muted-foreground">
                Objetivo
              </span>
              <input
                type="text"
                maxLength={500}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Ej: Desarrollo de fuerza máxima y velocidad"
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={isDuplicate || isPending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-45"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {isPending ? "Guardando…" : "Guardar semana"}
            </button>
            {saveMsg && (
              <span
                className={`text-sm font-medium ${saveMsg.ok ? "text-green-400" : "text-destructive"}`}
                role="status"
              >
                {saveMsg.text}
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
