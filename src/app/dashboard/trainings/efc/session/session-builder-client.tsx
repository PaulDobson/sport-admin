"use client";

import { useState, useTransition, useMemo } from "react";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Save,
  CheckCircle2,
  Clock,
} from "lucide-react";
import type {
  EfcMicrocycle,
  EfcSession,
  EfcBlock,
  EfcSet,
  EfcExercise,
  ExerciseLibrary,
} from "@/domain/efc-training";
import {
  BLOCK_CATEGORY_LABELS,
  SESSION_INTENSITY_LABELS,
  COGNITIVE_COMPLEXITY_LABELS,
  computeSetDensity,
  computeRirFromRpe,
  computeSessionSrpe,
  computeVolumeCompliance,
  computeVolumeDelta,
} from "@/domain/efc-training";
import {
  saveSessionAction,
  closeSessionAction,
  deleteSessionAction,
  saveBlockAction,
  updateBlockMinutesAction,
  deleteBlockAction,
  saveSetAction,
  updateSetAction,
  deleteSetAction,
  saveExerciseAction,
  toggleExerciseCompletedAction,
  deleteExerciseAction,
  searchExerciseLibraryAction,
  loadSessionHierarchyAction,
} from "./actions";

// ─── Types ─────────────────────────────────────────────────────────────────────

type SessionIntensity = EfcSession["intensityTarget"];
type BlockCategory = EfcBlock["category"];
type EfcPeriod = EfcBlock["efcPhaseFocus"];

interface Props {
  microcycle: EfcMicrocycle;
  existingSessions: EfcSession[];
  exerciseLibrary: ExerciseLibrary[];
  tenantId: string;
  macrocycleStartDate: string | null;
  /** First week of the mesocycle (1-based, relative to macrocycle). */
  mesocycleWeekStart: number;
  /** Last week of the mesocycle (1-based, relative to macrocycle). */
  mesocycleWeekEnd: number;
}

// ─── Date range helper ────────────────────────────────────────────────────────

/**
 * Computes the ISO date range for a mesocycle given its week boundaries.
 * weekStart/weekEnd are 1-based week numbers relative to the macrocycle start.
 */
function mesocycleDateRange(
  macrocycleStartDate: string,
  weekStart: number,
  weekEnd: number,
): { min: string; max: string; defaultDate: string } {
  const start = new Date(`${macrocycleStartDate}T00:00:00Z`);

  const firstDay = new Date(start);
  firstDay.setUTCDate(start.getUTCDate() + (weekStart - 1) * 7);

  const lastDay = new Date(start);
  lastDay.setUTCDate(start.getUTCDate() + (weekEnd - 1) * 7 + 6);

  // Default to the monday of the current microcycle's week (passed separately)
  return {
    min: firstDay.toISOString().slice(0, 10),
    max: lastDay.toISOString().slice(0, 10),
    defaultDate: firstDay.toISOString().slice(0, 10),
  };
}

/** Derives dayOfWeek (1=Mon…7=Sun) from an ISO date string. */
function dayOfWeekFromDate(isoDate: string): number {
  const d = new Date(`${isoDate}T00:00:00Z`);
  // getUTCDay(): 0=Sun,1=Mon…6=Sat → convert to 1=Mon…7=Sun
  const utcDay = d.getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

/** Returns a short day label from dayOfWeek number. */
function dayLabel(dow: number): string {
  return ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"][dow] ?? "";
}

// ─── Exercise library search ───────────────────────────────────────────────────

function ExerciseLibrarySearch({
  onSelect,
}: {
  onSelect: (ex: ExerciseLibrary) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExerciseLibrary[]>([]);
  const [searching, setSearching] = useState(false);

  async function handleSearch(q: string) {
    setQuery(q);
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const res = await searchExerciseLibraryAction(q);
    setResults(res.success ? res.results : []);
    setSearching(false);
  }

  return (
    <div className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => handleSearch(e.target.value)}
        placeholder="Buscar en biblioteca…"
        className="h-8 w-full rounded border border-input bg-background px-2 text-xs"
      />
      {searching && (
        <p className="mt-1 text-xs text-muted-foreground">Buscando…</p>
      )}
      {results.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
          {results.map((ex) => (
            <li key={ex.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(ex);
                  setQuery("");
                  setResults([]);
                }}
                className="flex w-full flex-col px-3 py-2 text-left text-xs hover:bg-muted"
              >
                <span className="font-medium">{ex.name}</span>
                <span className="text-muted-foreground">
                  {BLOCK_CATEGORY_LABELS[ex.category]} · {ex.subtype}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export function SessionBuilderClient({
  microcycle,
  existingSessions,
  exerciseLibrary,
  tenantId,
  macrocycleStartDate,
  mesocycleWeekStart,
  mesocycleWeekEnd,
}: Props) {
  const [sessions, setSessions] = useState<EfcSession[]>(existingSessions);
  const [blocks, setBlocks] = useState<Record<string, EfcBlock[]>>({});
  const [sets, setSets] = useState<Record<string, EfcSet[]>>({});
  const [exercises, setExercises] = useState<Record<string, EfcExercise[]>>({});

  // Expanded state
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(
    new Set(),
  );
  const [expandedBlocks, setExpandedBlocks] = useState<Set<string>>(new Set());
  const [expandedSets, setExpandedSets] = useState<Set<string>>(new Set());

  // Track which sessions have already had their hierarchy loaded from the DB
  const [loadedSessions, setLoadedSessions] = useState<Set<string>>(new Set());

  async function handleExpandSession(sessionId: string, isExpanded: boolean) {
    if (isExpanded) {
      // Collapsing — just update expanded state
      setExpandedSessions((prev) => {
        const next = new Set(prev);
        next.delete(sessionId);
        return next;
      });
      return;
    }

    // Expanding — load hierarchy from DB if not done yet
    setExpandedSessions((prev) => new Set(prev).add(sessionId));

    if (!loadedSessions.has(sessionId)) {
      const res = await loadSessionHierarchyAction(sessionId);
      if (res.success) {
        setBlocks((prev) => ({ ...prev, [sessionId]: res.blocks }));
        setSets((prev) => ({ ...prev, ...res.setsByBlock }));
        setExercises((prev) => ({ ...prev, ...res.exercisesBySet }));
        setLoadedSessions((prev) => new Set(prev).add(sessionId));
      }
    }
  }

  // Date range: bounded by the full mesocycle (all its weeks)
  const dateRange = macrocycleStartDate
    ? mesocycleDateRange(
        macrocycleStartDate,
        mesocycleWeekStart,
        mesocycleWeekEnd,
      )
    : null;

  // New session form — only date + intensity (dayOfWeek derived from date)
  const [newDate, setNewDate] = useState(dateRange?.defaultDate ?? "");
  const [newIntensity, setNewIntensity] = useState<SessionIntensity>("medium");
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Close session form state
  const [closingSession, setClosingSession] = useState<string | null>(null);
  const [realMinutes, setRealMinutes] = useState("");
  const [sessionRpeClose, setSessionRpeClose] = useState("");

  // New block form per session
  const [newBlockCategory, setNewBlockCategory] = useState<
    Record<string, BlockCategory>
  >({});
  const [newBlockPhase, setNewBlockPhase] = useState<Record<string, EfcPeriod>>(
    {},
  );

  // ── Session CRUD ─────────────────────────────────────────────────────────────

  function handleCreateSession() {
    if (!newDate) return;
    if (dateRange && (newDate < dateRange.min || newDate > dateRange.max))
      return;

    const derivedDayOfWeek = dayOfWeekFromDate(newDate);
    const fd = new FormData();
    fd.set("microcycleId", microcycle.id);
    fd.set("dayOfWeek", String(derivedDayOfWeek));
    fd.set("date", newDate);
    fd.set("intensityTarget", newIntensity);
    fd.set("plannedMinutes", "0");
    if (dateRange) {
      fd.set("minDate", dateRange.min);
      fd.set("maxDate", dateRange.max);
    }
    startTransition(async () => {
      const res = await saveSessionAction(fd);
      if (res.success) {
        setSessions((prev) =>
          [...prev, res.session].sort((a, b) => a.date.localeCompare(b.date)),
        );
        setMsg({ ok: true, text: "Sesión creada" });
        // Reset date to next available day
        setNewDate("");
      } else {
        setMsg({ ok: false, text: res.error });
      }
    });
  }

  async function handleCloseSession(sessionId: string) {
    const fd = new FormData();
    fd.set("sessionId", sessionId);
    fd.set("realMinutes", realMinutes);
    fd.set("sessionRpe", sessionRpeClose);
    const res = await closeSessionAction(fd);
    if (res.success) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                realMinutes: Number(realMinutes),
                sessionRpe: Number(sessionRpeClose),
                srpe: res.srpe,
              }
            : s,
        ),
      );
      setClosingSession(null);
      setRealMinutes("");
      setSessionRpeClose("");
    }
  }

  async function handleDeleteSession(sessionId: string) {
    const res = await deleteSessionAction(sessionId);
    if (res.success)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  }

  // ── Block CRUD ───────────────────────────────────────────────────────────────

  async function handleAddBlock(sessionId: string, blockCount: number) {
    const fd = new FormData();
    fd.set("sessionId", sessionId);
    fd.set("category", newBlockCategory[sessionId] ?? "condicional");
    fd.set("efcPhaseFocus", newBlockPhase[sessionId] ?? "E");
    fd.set("order", String(blockCount + 1));
    const res = await saveBlockAction(fd);
    if (res.success) {
      const newBlock: EfcBlock = {
        id: res.id,
        sessionId,
        category: (newBlockCategory[sessionId] ??
          "condicional") as BlockCategory,
        efcPhaseFocus: (newBlockPhase[sessionId] ?? "E") as EfcPeriod,
        order: blockCount + 1,
        minutesBlock: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setBlocks((prev) => ({
        ...prev,
        [sessionId]: [...(prev[sessionId] ?? []), newBlock],
      }));
      setExpandedBlocks((prev) => new Set(prev).add(res.id));
    }
  }

  async function handleDeleteBlock(sessionId: string, blockId: string) {
    const res = await deleteBlockAction(blockId);
    if (res.success) {
      setBlocks((prev) => ({
        ...prev,
        [sessionId]: (prev[sessionId] ?? []).filter((b) => b.id !== blockId),
      }));
      // Recompute session plannedMinutes
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          const remaining = (blocks[sessionId] ?? []).filter(
            (b) => b.id !== blockId,
          );
          return {
            ...s,
            plannedMinutes: remaining.reduce(
              (sum, b) => sum + b.minutesBlock,
              0,
            ),
          };
        }),
      );
    }
  }

  async function handleUpdateBlockMinutes(
    sessionId: string,
    blockId: string,
    minutes: number,
  ) {
    const res = await updateBlockMinutesAction(blockId, minutes);
    if (res.success) {
      setBlocks((prev) => {
        const updated = (prev[sessionId] ?? []).map((b) =>
          b.id === blockId ? { ...b, minutesBlock: minutes } : b,
        );
        const total = updated.reduce((sum, b) => sum + b.minutesBlock, 0);
        setSessions((prevS) =>
          prevS.map((s) =>
            s.id === sessionId ? { ...s, plannedMinutes: total } : s,
          ),
        );
        return { ...prev, [sessionId]: updated };
      });
    }
  }

  async function handleUpdateSet(
    blockId: string,
    setId: string,
    patch: {
      workSeconds?: number | null;
      restSeconds?: number | null;
      rirTarget?: number | null;
      rpeReal?: number | null;
    },
  ) {
    const fd = new FormData();
    if (patch.workSeconds !== undefined)
      fd.set(
        "workSeconds",
        patch.workSeconds === null ? "" : String(patch.workSeconds),
      );
    if (patch.restSeconds !== undefined)
      fd.set(
        "restSeconds",
        patch.restSeconds === null ? "" : String(patch.restSeconds),
      );
    if (patch.rirTarget !== undefined)
      fd.set(
        "rirTarget",
        patch.rirTarget === null ? "" : String(patch.rirTarget),
      );
    if (patch.rpeReal !== undefined)
      fd.set("rpeReal", patch.rpeReal === null ? "" : String(patch.rpeReal));
    const res = await updateSetAction(setId, fd);
    if (res.success) {
      setSets((prev) => ({
        ...prev,
        [blockId]: (prev[blockId] ?? []).map((s) =>
          s.id === setId ? { ...s, ...patch } : s,
        ),
      }));
    }
  }

  // ── Set CRUD ─────────────────────────────────────────────────────────────────

  async function handleAddSet(blockId: string, setCount: number) {
    const fd = new FormData();
    fd.set("blockId", blockId);
    fd.set("setNumber", String(setCount + 1));
    const res = await saveSetAction(fd);
    if (res.success) {
      const newSet: EfcSet = {
        id: res.id,
        blockId,
        setNumber: setCount + 1,
        workSeconds: null,
        restSeconds: null,
        rirTarget: null,
        rpeReal: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setSets((prev) => ({
        ...prev,
        [blockId]: [...(prev[blockId] ?? []), newSet],
      }));
      setExpandedSets((prev) => new Set(prev).add(res.id));
    }
  }

  async function handleDeleteSet(blockId: string, setId: string) {
    const res = await deleteSetAction(setId);
    if (res.success) {
      setSets((prev) => ({
        ...prev,
        [blockId]: (prev[blockId] ?? []).filter((s) => s.id !== setId),
      }));
    }
  }

  // ── Exercise CRUD ────────────────────────────────────────────────────────────

  async function handleAddExercise(
    setId: string,
    name: string,
    subtype: string,
    libraryId: string | null,
  ) {
    const fd = new FormData();
    fd.set("setId", setId);
    fd.set("name", name);
    fd.set("subtype", subtype);
    if (libraryId) fd.set("exerciseLibraryId", libraryId);
    const res = await saveExerciseAction(fd);
    if (res.success) {
      const newEx: EfcExercise = {
        id: res.id,
        setId,
        exerciseLibraryId: libraryId,
        name,
        subtype,
        reps: null,
        loadKg: null,
        percentage1rm: null,
        cognitiveComplexity: "low",
        withOpponent: false,
        completed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setExercises((prev) => ({
        ...prev,
        [setId]: [...(prev[setId] ?? []), newEx],
      }));
    }
  }

  async function handleToggleCompleted(
    setId: string,
    exerciseId: string,
    current: boolean,
  ) {
    const res = await toggleExerciseCompletedAction(exerciseId, !current);
    if (res.success) {
      setExercises((prev) => ({
        ...prev,
        [setId]: (prev[setId] ?? []).map((e) =>
          e.id === exerciseId ? { ...e, completed: !current } : e,
        ),
      }));
    }
  }

  async function handleDeleteExercise(setId: string, exerciseId: string) {
    const res = await deleteExerciseAction(exerciseId);
    if (res.success) {
      setExercises((prev) => ({
        ...prev,
        [setId]: (prev[setId] ?? []).filter((e) => e.id !== exerciseId),
      }));
    }
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* ── New session form ──────────────────────────────────────────────── */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-4 text-sm font-semibold">Nueva sesión</h2>
        <div className="flex flex-wrap items-end gap-3">
          {/* Fecha */}
          <div className="grid min-w-[160px] flex-1 gap-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Fecha
              {dateRange && (
                <span className="ml-1 font-normal text-muted-foreground/60">
                  ({dateRange.min} → {dateRange.max})
                </span>
              )}
            </span>
            <input
              type="date"
              value={newDate}
              min={dateRange?.min}
              max={dateRange?.max}
              onChange={(e) => setNewDate(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            />
          </div>

          {/* Intensidad */}
          <div className="grid min-w-[160px] flex-1 gap-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Intensidad objetivo
            </span>
            <select
              value={newIntensity}
              onChange={(e) =>
                setNewIntensity(e.target.value as SessionIntensity)
              }
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              {Object.entries(SESSION_INTENSITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {/* Botón */}
          <button
            type="button"
            onClick={handleCreateSession}
            disabled={
              !newDate ||
              isPending ||
              (dateRange !== null &&
                (newDate < dateRange.min || newDate > dateRange.max))
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-45 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Crear sesión
          </button>
        </div>

        {/* Feedback row — día derivado, error o confirmación */}
        {newDate &&
          (() => {
            const dow = dayOfWeekFromDate(newDate);
            const inRange =
              !dateRange ||
              (newDate >= dateRange.min && newDate <= dateRange.max);
            return (
              <p
                className={`mt-1.5 text-xs ${inRange ? "text-muted-foreground" : "text-destructive"}`}
                role={inRange ? undefined : "alert"}
              >
                {inRange
                  ? `${dayLabel(dow)} · dentro del rango del mesociclo`
                  : `Fecha fuera del rango del mesociclo (${dateRange!.min} → ${dateRange!.max})`}
              </p>
            );
          })()}

        {msg && (
          <p
            className={`mt-2 text-xs font-medium ${msg.ok ? "text-green-400" : "text-destructive"}`}
          >
            {msg.text}
          </p>
        )}
      </section>

      {/* ── Sessions list ─────────────────────────────────────────────────── */}
      {sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay sesiones para este microciclo.
        </p>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const isExpanded = expandedSessions.has(session.id);
            const sessionBlocks = blocks[session.id] ?? [];
            // Derive day label from the session date (more reliable than stored dayOfWeek)
            const sessionDayLabel = session.date
              ? dayLabel(dayOfWeekFromDate(session.date))
              : dayLabel(session.dayOfWeek);

            const compliance =
              session.realMinutes !== null
                ? computeVolumeCompliance(
                    session.realMinutes,
                    session.plannedMinutes,
                  )
                : null;

            return (
              <div
                key={session.id}
                className="rounded-xl border border-border bg-card"
              >
                {/* Session header */}
                <div className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleExpandSession(session.id, isExpanded)}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <div>
                      <p className="text-sm font-semibold">
                        {sessionDayLabel} — {session.date}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {SESSION_INTENSITY_LABELS[session.intensityTarget]}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {session.plannedMinutes} min planificados
                        {session.realMinutes !== null && (
                          <>
                            {" "}
                            · {session.realMinutes} min reales
                            {compliance !== null && (
                              <span
                                className={
                                  compliance >= 90
                                    ? "text-green-400"
                                    : "text-amber-400"
                                }
                              >
                                {" "}
                                ({compliance.toFixed(0)}%)
                              </span>
                            )}
                          </>
                        )}
                        {session.srpe !== null && (
                          <span className="ml-2">
                            · sRPE: {session.srpe} UA
                          </span>
                        )}
                      </p>
                    </div>
                  </button>

                  {/* Close session button */}
                  {session.realMinutes === null && (
                    <button
                      type="button"
                      onClick={() =>
                        setClosingSession(
                          closingSession === session.id ? null : session.id,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Cerrar sesión
                    </button>
                  )}
                  {session.realMinutes !== null && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-400" />
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(session.id)}
                    className="text-muted-foreground/50 hover:text-destructive"
                    aria-label="Eliminar sesión"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Close session form */}
                {closingSession === session.id && (
                  <div className="flex flex-wrap items-end gap-3 border-t border-border px-4 py-3">
                    <label className="grid gap-1 text-xs">
                      <span className="text-muted-foreground">
                        Minutos reales
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={480}
                        value={realMinutes}
                        onChange={(e) => setRealMinutes(e.target.value)}
                        className="h-8 w-24 rounded border border-input bg-background px-2 text-xs"
                      />
                    </label>
                    <label className="grid gap-1 text-xs">
                      <span className="text-muted-foreground">
                        RPE sesión (1–10)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        step={0.5}
                        value={sessionRpeClose}
                        onChange={(e) => setSessionRpeClose(e.target.value)}
                        className="h-8 w-20 rounded border border-input bg-background px-2 text-xs"
                      />
                    </label>
                    {realMinutes && sessionRpeClose && (
                      <p className="text-xs font-medium text-amber-400">
                        sRPE:{" "}
                        {computeSessionSrpe(
                          Number(realMinutes),
                          Number(sessionRpeClose),
                        )}{" "}
                        UA · Delta:{" "}
                        {computeVolumeDelta(
                          Number(realMinutes),
                          session.plannedMinutes,
                        )}{" "}
                        min
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCloseSession(session.id)}
                      disabled={!realMinutes || !sessionRpeClose}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-45"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar
                    </button>
                  </div>
                )}

                {/* Blocks */}
                {isExpanded && (
                  <div className="border-t border-border px-4 py-4 space-y-4">
                    {/* Add block controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={newBlockCategory[session.id] ?? "condicional"}
                        onChange={(e) =>
                          setNewBlockCategory((prev) => ({
                            ...prev,
                            [session.id]: e.target.value as BlockCategory,
                          }))
                        }
                        className="h-8 rounded border border-input bg-background px-2 text-xs"
                      >
                        {Object.entries(BLOCK_CATEGORY_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newBlockPhase[session.id] ?? "E"}
                        onChange={(e) =>
                          setNewBlockPhase((prev) => ({
                            ...prev,
                            [session.id]: e.target.value as EfcPeriod,
                          }))
                        }
                        className="h-8 rounded border border-input bg-background px-2 text-xs"
                      >
                        {(["E", "F", "C"] as const).map((p) => (
                          <option key={p} value={p}>
                            Etapa {p}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddBlock(session.id, sessionBlocks.length)
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar bloque
                      </button>
                    </div>

                    {sessionBlocks.map((block) => {
                      const isBlockExpanded = expandedBlocks.has(block.id);
                      const blockSets = sets[block.id] ?? [];
                      return (
                        <div
                          key={block.id}
                          className="rounded-xl border border-border bg-background"
                        >
                          {/* Block header */}
                          <div className="flex items-center gap-3 px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedBlocks((prev) => {
                                  const next = new Set(prev);
                                  isBlockExpanded
                                    ? next.delete(block.id)
                                    : next.add(block.id);
                                  return next;
                                })
                              }
                              className="flex flex-1 items-center gap-2 text-left"
                            >
                              {isBlockExpanded ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="text-sm font-semibold">
                                {BLOCK_CATEGORY_LABELS[block.category]}
                                <span className="ml-2 text-xs font-normal text-muted-foreground">
                                  Etapa {block.efcPhaseFocus}
                                </span>
                              </span>
                            </button>

                            {/* Duración del bloque — campo destacado */}
                            <label
                              className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-muted-foreground">
                                Duración del bloque
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={480}
                                step={5}
                                defaultValue={block.minutesBlock}
                                onBlur={(e) => {
                                  const val = Math.max(
                                    0,
                                    Math.min(480, Number(e.target.value) || 0),
                                  );
                                  if (val !== block.minutesBlock) {
                                    handleUpdateBlockMinutes(
                                      session.id,
                                      block.id,
                                      val,
                                    );
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="h-9 w-16 rounded-md border border-primary/40 bg-background px-2 text-center text-sm font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
                                aria-label="Duración del bloque en minutos"
                              />
                              <span className="text-muted-foreground">
                                minutos
                              </span>
                            </label>

                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteBlock(session.id, block.id)
                              }
                              className="text-muted-foreground/50 hover:text-destructive"
                              aria-label="Eliminar bloque"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Sets */}
                          {isBlockExpanded && (
                            <div className="border-t border-border px-4 py-4 space-y-4">
                              {blockSets.map((set) => {
                                const isSetExpanded = expandedSets.has(set.id);
                                const setExercises = exercises[set.id] ?? [];
                                const density = computeSetDensity(
                                  set.workSeconds,
                                  set.restSeconds,
                                );
                                return (
                                  <div
                                    key={set.id}
                                    className="rounded-lg border border-border/80 bg-card"
                                  >
                                    {/* Set header — siempre visible, con parámetros */}
                                    <div className="px-4 py-4">
                                      {/* Fila: título serie + eliminar */}
                                      <div className="flex items-center justify-between gap-3 mb-4">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedSets((prev) => {
                                              const next = new Set(prev);
                                              isSetExpanded
                                                ? next.delete(set.id)
                                                : next.add(set.id);
                                              return next;
                                            })
                                          }
                                          className="flex items-center gap-2 text-left"
                                        >
                                          {isSetExpanded ? (
                                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                                          ) : (
                                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                                          )}
                                          <span className="text-sm font-semibold">
                                            Serie {set.setNumber}
                                          </span>
                                          {density.formatted && (
                                            <span className="text-xs text-muted-foreground">
                                              — densidad {density.formatted}
                                            </span>
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeleteSet(block.id, set.id)
                                          }
                                          className="shrink-0 text-muted-foreground/50 hover:text-destructive"
                                          aria-label="Eliminar serie"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>

                                      {/* Parámetros de la serie: label arriba, input abajo */}
                                      <div
                                        className="grid grid-cols-3 gap-4"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {/* Tiempo de trabajo */}
                                        <label className="flex flex-col gap-1.5">
                                          <span className="text-xs font-medium text-muted-foreground">
                                            Tiempo de trabajo
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              min={0}
                                              max={7200}
                                              step={5}
                                              defaultValue={
                                                set.workSeconds ?? ""
                                              }
                                              placeholder="0"
                                              onBlur={(e) => {
                                                const val = e.target.value
                                                  ? Number(e.target.value)
                                                  : null;
                                                if (val !== set.workSeconds)
                                                  handleUpdateSet(
                                                    block.id,
                                                    set.id,
                                                    { workSeconds: val },
                                                  );
                                              }}
                                              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
                                              aria-label="Segundos de trabajo"
                                            />
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                              seg.
                                            </span>
                                          </div>
                                        </label>

                                        {/* Tiempo de descanso */}
                                        <label className="flex flex-col gap-1.5">
                                          <span className="text-xs font-medium text-muted-foreground">
                                            Tiempo de descanso
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              min={0}
                                              max={7200}
                                              step={5}
                                              defaultValue={
                                                set.restSeconds ?? ""
                                              }
                                              placeholder="0"
                                              onBlur={(e) => {
                                                const val = e.target.value
                                                  ? Number(e.target.value)
                                                  : null;
                                                if (val !== set.restSeconds)
                                                  handleUpdateSet(
                                                    block.id,
                                                    set.id,
                                                    { restSeconds: val },
                                                  );
                                              }}
                                              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
                                              aria-label="Segundos de descanso"
                                            />
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                              seg.
                                            </span>
                                          </div>
                                        </label>

                                        {/* Repeticiones en reserva (RIR) */}
                                        <label className="flex flex-col gap-1.5">
                                          <span className="text-xs font-medium text-muted-foreground">
                                            Repeticiones en reserva (RIR)
                                          </span>
                                          <input
                                            type="number"
                                            min={0}
                                            max={10}
                                            step={1}
                                            defaultValue={set.rirTarget ?? ""}
                                            placeholder="—"
                                            onBlur={(e) => {
                                              const val = e.target.value
                                                ? Number(e.target.value)
                                                : null;
                                              if (val !== set.rirTarget)
                                                handleUpdateSet(
                                                  block.id,
                                                  set.id,
                                                  { rirTarget: val },
                                                );
                                            }}
                                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
                                            aria-label="Repeticiones en reserva (RIR)"
                                          />
                                        </label>
                                      </div>

                                      {/* RPE registrado tras la sesión */}
                                      {set.rpeReal !== null && (
                                        <p className="mt-3 text-xs text-amber-400">
                                          RPE registrado: {set.rpeReal} — RIR
                                          aproximado: ~
                                          {computeRirFromRpe(set.rpeReal)}
                                        </p>
                                      )}
                                    </div>

                                    {/* Set detail — ejercicios */}
                                    {isSetExpanded && (
                                      <div className="border-t border-border/60 px-4 py-4 space-y-3">
                                        {setExercises.map((ex) => (
                                          <div
                                            key={ex.id}
                                            className={`flex items-start gap-2 rounded border border-border/60 p-2 ${ex.completed ? "opacity-60" : ""}`}
                                          >
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleCompleted(
                                                  set.id,
                                                  ex.id,
                                                  ex.completed,
                                                )
                                              }
                                              className="mt-0.5 shrink-0"
                                              aria-label={
                                                ex.completed
                                                  ? "Marcar incompleto"
                                                  : "Marcar completado"
                                              }
                                            >
                                              <CheckCircle2
                                                className={`h-4 w-4 ${ex.completed ? "text-green-400" : "text-muted-foreground/40"}`}
                                              />
                                            </button>
                                            <div className="flex-1 text-xs">
                                              <p
                                                className={`font-medium ${ex.completed ? "line-through" : ""}`}
                                              >
                                                {ex.name}
                                                {ex.subtype && (
                                                  <span className="ml-1 font-normal text-muted-foreground">
                                                    · {ex.subtype}
                                                  </span>
                                                )}
                                              </p>
                                              <p className="text-muted-foreground">
                                                {ex.reps && `${ex.reps} reps`}
                                                {ex.loadKg &&
                                                  ` · ${ex.loadKg} kg`}
                                                {ex.percentage1rm &&
                                                  ` · ${ex.percentage1rm}% 1RM`}
                                                {ex.withOpponent &&
                                                  " · Con oponente"}
                                                {" · "}
                                                {
                                                  COGNITIVE_COMPLEXITY_LABELS[
                                                    ex.cognitiveComplexity
                                                  ]
                                                }
                                              </p>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleDeleteExercise(
                                                  set.id,
                                                  ex.id,
                                                )
                                              }
                                              className="text-muted-foreground/40 hover:text-destructive"
                                              aria-label="Eliminar ejercicio"
                                            >
                                              <Trash2 className="h-3 w-3" />
                                            </button>
                                          </div>
                                        ))}

                                        {/* Agregar ejercicio */}
                                        <div>
                                          <p className="mb-1 text-xs font-medium text-muted-foreground">
                                            Agregar ejercicio
                                          </p>
                                          <ExerciseLibrarySearch
                                            onSelect={(ex) =>
                                              handleAddExercise(
                                                set.id,
                                                ex.name,
                                                ex.subtype,
                                                ex.id,
                                              )
                                            }
                                          />
                                          <div className="mt-1 flex gap-1">
                                            <input
                                              id={`free-ex-${set.id}`}
                                              type="text"
                                              placeholder="o escribe nombre libre…"
                                              className="h-8 flex-1 rounded border border-input bg-background px-2 text-xs"
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  const val = (
                                                    e.target as HTMLInputElement
                                                  ).value.trim();
                                                  if (val) {
                                                    handleAddExercise(
                                                      set.id,
                                                      val,
                                                      "",
                                                      null,
                                                    );
                                                    (
                                                      e.target as HTMLInputElement
                                                    ).value = "";
                                                  }
                                                }
                                              }}
                                            />
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const input =
                                                  document.getElementById(
                                                    `free-ex-${set.id}`,
                                                  ) as HTMLInputElement;
                                                if (input?.value.trim()) {
                                                  handleAddExercise(
                                                    set.id,
                                                    input.value.trim(),
                                                    "",
                                                    null,
                                                  );
                                                  input.value = "";
                                                }
                                              }}
                                              className="inline-flex h-8 items-center gap-1 rounded border border-border px-2 text-xs hover:bg-muted"
                                            >
                                              <Plus className="h-3 w-3" />
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}{" "}
                              {/* Add set */}
                              <button
                                type="button"
                                onClick={() =>
                                  handleAddSet(block.id, blockSets.length)
                                }
                                className="inline-flex h-7 items-center gap-1.5 rounded border border-dashed border-border px-3 text-xs text-muted-foreground hover:border-primary hover:text-primary"
                              >
                                <Plus className="h-3 w-3" />
                                Agregar serie
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
