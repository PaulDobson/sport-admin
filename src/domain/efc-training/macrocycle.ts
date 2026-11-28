/**
 * Domain: EFC Training
 *
 * Core entity types for the EFC periodisation model:
 *   - EfcMacrocycle  — a full training plan from start date to competition
 *   - EfcMesocycle   — an intermediate block grouping 2–6 microcycles
 *   - EfcMicrocycle  — a single weekly block within a mesocycle
 *
 * All date fields are ISO 8601 date strings (YYYY-MM-DD or full ISO timestamp).
 *
 * Note: SessionLoad and SessionSrpe were removed in favour of EfcSession
 * (see session.ts). The operational execution layer lives in that module.
 */

import type {
  EfcPeriod,
  MicrocycleType,
  IntensityScale,
  MesocycleType,
  LoadPeaks,
} from "./shared";

// ─── Macrocycle ───────────────────────────────────────────────────────────────

/**
 * A full EFC periodisation macrocycle.
 * EFC period percentages (ePercentage, fPercentage, cPercentage) must sum to 100.
 */
export interface EfcMacrocycle {
  id: string;
  athleteId: string;
  tenantId: string;
  /** ISO date string — first day of the macrocycle. */
  startDate: string;
  /** ISO date string — target competition date. */
  competitionDate: string;
  /** Planned session duration in hours (0.5–8.0). */
  hoursPerSession: number;
  /** Number of training days per week (1–7). */
  trainingDaysPerWeek: number;
  /** Number of sessions per training day (1–5). */
  sessionsPerDay: number;
  /** Percentage of total time allocated to Estructura period (0–100, default 50). */
  ePercentage: number;
  /** Percentage of total time allocated to Función period (0–100, default 30). */
  fPercentage: number;
  /** Percentage of total time allocated to Cognición period (0–100, default 20). */
  cPercentage: number;
  /** Optional free-text rationale for the macrocycle design. */
  justification: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Mesocycle ────────────────────────────────────────────────────────────────

/**
 * An intermediate planning block within a macrocycle, grouping 2–6 microcycles.
 *
 * - Inherits the methodological focus of its EFC period (E / F / C).
 * - Carries its own operational objective and structural role (mesocycleType).
 * - Tracks volume via weightPercentage within its period (auto or manual).
 * - closedAt marks the evaluation milestone; once set the record is immutable.
 */
export interface EfcMesocycle {
  id: string;
  macrocycleId: string;
  /** EFC period this mesocycle belongs to. */
  period: EfcPeriod;
  mesocycleType: MesocycleType;
  /** Sequential position within the macrocycle (1-based). */
  order: number;
  /** First week of this mesocycle, relative to macrocycle start (1-based). */
  weekStart: number;
  /** Last week of this mesocycle, inclusive. weekEnd − weekStart + 1 must be in [2, 6]. */
  weekEnd: number;
  /** Operational objective defined by the coach for this block. */
  objective: string;
  /**
   * Relative weight of this mesocycle within its EFC period (0–100).
   * Defaults to proportional duration. When edited manually, the sum of all
   * weightPercentage values within the same period must equal 100.
   */
  weightPercentage: number;
  /** True when the coach manually set weightPercentage (disables auto-recalc). */
  isWeightManual: boolean;
  /** ISO timestamp set when the coach closes the mesocycle for evaluation. Null = still open. */
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Microcycle ───────────────────────────────────────────────────────────────

/** A single weekly training block within a mesocycle. */
export interface EfcMicrocycle {
  id: string;
  mesocycleId: string;
  /** Sequential week number within the macrocycle (1–52). */
  weekNumber: number;
  microcycleType: MicrocycleType;
  intensityTarget: IntensityScale;
  /** Peak load pattern for this week. */
  loadPeaks: LoadPeaks;
  /** Short description of the week's training objective. */
  objective: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Load categories ──────────────────────────────────────────────────────────

/**
 * All five training load categories, each with a display label and their
 * ordered list of subcategories.
 *
 * Used to populate block/load entry forms and validate category/subcategory pairs.
 */
export const LOAD_CATEGORIES = {
  cardiovascular: {
    label: "Cardiovascular",
    subcategories: [
      "Cap. Aeróbica",
      "Cap. Anaeróbica",
      "Pot. Aeróbica",
      "Pot. Anaeróbica",
      "Aláctico",
      "Regenerativo",
    ],
  },
  condicionales: {
    label: "Capacidades Condicionales",
    subcategories: [
      "Flexibilidad FNP",
      "Flexibilidad Balística",
      "Flexibilidad Pasiva",
      "Fuerza Máxima",
      "Fuerza Resistencia",
      "Fuerza Rápida",
      "Rest. Fuerza Veloz",
      "Veloc. Desplaz.",
      "Rest. a la Velocidad",
      "Veloc. Frecuencial",
      "Veloc. Reacc. Mov.",
    ],
  },
  coordinativas: {
    label: "Capacidades Coordinativas",
    subcategories: [
      "Cap. Acopl. Mov.",
      "Cap. Diferenciación",
      "Cap. Equilibrio",
      "Cap. Orientación",
      "Cap. Ritmo",
      "Cap. Reacción",
      "Cap. Adap. Variac.",
    ],
  },
  tecnico: {
    label: "Técnico – Patadas",
    subcategories: [
      "TRASERA",
      "DELANTERA",
      "PUESTO",
      "C/SALTO",
      "C/APOYO",
      "GIRO",
      "COMBINADAS",
    ],
  },
  tactico: {
    label: "Táctico",
    subcategories: [
      "Step Fuerza",
      "Step Elástico",
      "Step Reflejo",
      "Man. Ataq.",
      "Man. Def.",
      "Man. Anticipa.",
      "MAN. Combinadas",
      "COMBATE",
    ],
  },
} as const;

/** Union of valid load category keys. */
export type LoadCategoryKey = keyof typeof LOAD_CATEGORIES;
