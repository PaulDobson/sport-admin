/**
 * Domain: EFC Training
 *
 * Shared enums, constants and scale types used across the EFC training domain.
 * EFC stands for Estructura / Función / Cognición — the three training periods
 * that make up a macrocycle periodisation model.
 */

// ─── Enumerations ─────────────────────────────────────────────────────────────

/** The three EFC periodisation phases. */
export type EfcPeriod = "E" | "F" | "C";

/** Microcycle classification type. */
export type MicrocycleType = "AJ" | "C" | "I" | "AC" | "CO" | "R";

/** Perceived effort / intensity scale (Borg CR-10), 0–9. */
export type IntensityScale = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/**
 * Mesocycle structural role within a macrocycle.
 * Determines the suggested microcycle sequence and volume weighting pattern.
 */
export type MesocycleType =
  | "IA" // Introductorio / Adaptación
  | "DC" // Desarrollador / Carga
  | "ES" // Estabilizador
  | "PC" // Precompetitivo
  | "CM" // Competitivo
  | "RT"; // Recuperación / Transición

/**
 * Peak load pattern for a microcycle within a mesocycle.
 * Describes how many training peaks and their arrangement.
 */
export type LoadPeaks = 1 | 2 | 3 | "adjacent" | "competition";

// ─── Labels & colours ────────────────────────────────────────────────────────

/** Human-readable labels for each intensity level. */
export const INTENSITY_LABELS: Record<IntensityScale, string> = {
  0: "Reposo",
  1: "Muy muy suave",
  2: "Muy suave",
  3: "Suave",
  4: "Algo duro",
  5: "Duro",
  6: "Más duro",
  7: "Muy duro",
  8: "Muy muy duro",
  9: "Máximo",
};

/** Human-readable labels for each microcycle type. */
export const MICROCYCLE_TYPE_LABELS: Record<MicrocycleType, string> = {
  AJ: "Ajuste",
  C: "Carga",
  I: "Impacto",
  AC: "Activación",
  CO: "Competitivo",
  R: "Recuperación",
};

/** Human-readable labels for each EFC period. */
export const EFC_PERIOD_LABELS: Record<EfcPeriod, string> = {
  E: "Estructura",
  F: "Función",
  C: "Cognición",
};

/** Tailwind colour tokens for each EFC period (used by UI components). */
export const EFC_PERIOD_COLORS: Record<EfcPeriod, string> = {
  E: "blue",
  F: "green",
  C: "amber",
};

/** Human-readable labels for each mesocycle type. */
export const MESOCYCLE_TYPE_LABELS: Record<MesocycleType, string> = {
  IA: "Introductorio / Adaptación",
  DC: "Desarrollador / Carga",
  ES: "Estabilizador",
  PC: "Precompetitivo",
  CM: "Competitivo",
  RT: "Recuperación / Transición",
};

/**
 * Suggested microcycle type sequences for each mesocycle type.
 * These are templates the coach can accept or override week by week.
 */
export const MESOCYCLE_MICROCYCLE_TEMPLATES: Record<
  MesocycleType,
  MicrocycleType[]
> = {
  IA: ["AJ", "AJ", "C", "R"],
  DC: ["AJ", "C", "I", "R"],
  ES: ["C", "AJ", "C", "R"],
  PC: ["C", "I", "AC", "R"],
  CM: ["AC", "CO", "R", "AJ"],
  RT: ["R", "AJ", "AJ", "R"],
};

/**
 * Methodological focus description inherited by each mesocycle from its EFC period.
 * Displayed as read-only context in the mesocycle header.
 */
export const EFC_PERIOD_FOCUS: Record<EfcPeriod, string> = {
  E: "Bases generales: adaptación anatómica, core, movilidad/estabilidad, capacidades condicionales/coordinativas y técnicas/tácticas simples.",
  F: "Transferencia al combate: cargas funcionales, trabajo técnico-físico y táctico-físico específico de taekwondo.",
  C: "Toma de decisiones, percepción, anticipación y regulación cognitiva/emocional bajo oposición e incertidumbre.",
};

/**
 * Volume weighting coefficients by microcycle type.
 * Used to distribute mesocycle minutes across its microcycles proportionally.
 * HU-MESO-04: k values.
 */
export const MICROCYCLE_LOAD_COEFFICIENTS: Record<MicrocycleType, number> = {
  I: 1.25,
  C: 1.1,
  AJ: 0.9,
  AC: 0.75,
  CO: 0.65,
  R: 0.55,
};
