/**
 * Domain: EFC Training
 *
 * Entity types for the operational execution layer within a microcycle:
 *   EfcSession       — a single training day within a microcycle
 *   EfcBlock         — a category-based block within a session
 *   EfcSet           — a work/rest interval round within a block
 *   EfcExercise      — a specific task executed within a set
 *   ExerciseLibrary  — global catalogue of reusable exercises (no tenant scope)
 *
 * Hierarchy: Microcycle → Session → Block → Set → Exercise
 */

import type { EfcPeriod } from "./shared";

// ─── Shared value types ───────────────────────────────────────────────────────

/** Planned session intensity level. */
export type SessionIntensity = "low" | "medium" | "high" | "max";

/** Block training category — aligns with LOAD_CATEGORIES keys. */
export type BlockCategory =
  | "cardiovascular"
  | "condicional"
  | "coordinativo"
  | "tecnico"
  | "tactico";

/** Cognitive complexity of an exercise within the EFC model. */
export type CognitiveComplexity = "low" | "medium" | "high";

// ─── Labels ───────────────────────────────────────────────────────────────────

export const SESSION_INTENSITY_LABELS: Record<SessionIntensity, string> = {
  low:    "Baja",
  medium: "Media",
  high:   "Alta",
  max:    "Máxima",
};

export const BLOCK_CATEGORY_LABELS: Record<BlockCategory, string> = {
  cardiovascular: "Cardiovascular",
  condicional:    "Capacidades Condicionales",
  coordinativo:   "Capacidades Coordinativas",
  tecnico:        "Técnico",
  tactico:        "Táctico",
};

export const COGNITIVE_COMPLEXITY_LABELS: Record<CognitiveComplexity, string> = {
  low:    "Baja",
  medium: "Media",
  high:   "Alta",
};

// ─── Exercise library ─────────────────────────────────────────────────────────

/**
 * Global catalogue entry for a reusable exercise.
 * Not scoped to a tenant — shared across the platform.
 */
export interface ExerciseLibrary {
  id: string;
  name: string;
  category: BlockCategory;
  /** Free-text sub-classification (e.g. "Fuerza Máxima", "TRASERA"). */
  subtype: string;
  description: string | null;
  createdAt: string;
}

// ─── Session ──────────────────────────────────────────────────────────────────

/**
 * A single training session within a microcycle day.
 * Replaces the former SessionLoad + SessionSrpe pattern.
 *
 * Volume aggregation:
 *   plannedMinutes = Σ block.minutesBlock (derived, not stored)
 *   sRpe           = realMinutes × sessionRpe  (computed on close)
 */
export interface EfcSession {
  id: string;
  microcycleId: string;
  tenantId: string;
  /** Day of week: 1 = Monday … 7 = Sunday. */
  dayOfWeek: number;
  /** ISO date string (YYYY-MM-DD) of the session. */
  date: string;
  intensityTarget: SessionIntensity;
  /** Total planned minutes derived from blocks (stored for display without joins). */
  plannedMinutes: number;
  /** Actual duration in minutes recorded after the session. Null until closed. */
  realMinutes: number | null;
  /** Athlete's global RPE for the session (1–10). Null until recorded. */
  sessionRpe: number | null;
  /** Computed internal load: realMinutes × sessionRpe. Null until both are set. */
  srpe: number | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Block ────────────────────────────────────────────────────────────────────

/**
 * A category-based training block within a session.
 * Contains one or more sets.
 *
 * minutesBlock = Σ set durations — stored for quick aggregation.
 */
export interface EfcBlock {
  id: string;
  sessionId: string;
  category: BlockCategory;
  /** EFC phase this block targets methodologically. */
  efcPhaseFocus: EfcPeriod;
  /** Display order within the session (1-based). */
  order: number;
  /** Total minutes of this block (sum of set durations). Stored denormalized. */
  minutesBlock: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Set ──────────────────────────────────────────────────────────────────────

/**
 * A single work/rest round within a block.
 * Contains one or more exercises executed during this round.
 */
export interface EfcSet {
  id: string;
  blockId: string;
  /** Round number within the block (1-based). */
  setNumber: number;
  /** Work duration in seconds. Null for rep-based sets. */
  workSeconds: number | null;
  /** Rest/pause duration in seconds. */
  restSeconds: number | null;
  /** Reps in reserve target (prescribed). Null for time-based sets. */
  rirTarget: number | null;
  /** Actual RPE recorded after the set (1–10). */
  rpeReal: number | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Exercise ─────────────────────────────────────────────────────────────────

/**
 * A specific task or movement executed within a set.
 * May reference a library entry (exerciseLibraryId) or be free-text (name).
 */
export interface EfcExercise {
  id: string;
  setId: string;
  /** Reference to the global exercise library. Null for free-text exercises. */
  exerciseLibraryId: string | null;
  /** Display name — copied from library or entered manually. */
  name: string;
  /** Sub-classification (e.g. "Fuerza Máxima", "TRASERA"). */
  subtype: string;
  /** Prescribed repetitions. Null for time-based exercises. */
  reps: number | null;
  /** Prescribed load in kilograms. */
  loadKg: number | null;
  /** Prescribed percentage of 1RM (0–100). */
  percentage1rm: number | null;
  cognitiveComplexity: CognitiveComplexity;
  /** True when the exercise involves a live opponent or variable stimulus. */
  withOpponent: boolean;
  /** True when the athlete marks the exercise as completed. */
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}
