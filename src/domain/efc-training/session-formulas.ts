/**
 * Domain: EFC Training
 *
 * Pure formula functions for session-level planning and execution analysis.
 * All functions are side-effect free.
 *
 * HU-SES-01: computeBlockMinutes, computeSessionMinutes
 * HU-SES-02: computeConditionalSubproportions, computeCategoryDeviation
 * HU-SES-03: computeSetDensity, computeRirFromRpe, computeSessionSrpe
 * HU-SES-04: computeWeightFrom1rm
 * HU-SES-05: computeVolumeCompliance, computeVolumeDelta
 */

// ─── Helper ───────��───────────────────────────────────────────────────────────

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ─── HU-SES-01: Volume aggregation ───────────────────────────────────────────

/**
 * Computes the duration of a block in minutes from its sets.
 *
 * For each set, effective duration = workSeconds (or 0 if null).
 * Rest time is excluded from planned minutes — it is structural overhead.
 *
 * Returns total minutes rounded to 1 decimal.
 */
export function computeBlockMinutes(
  sets: Array<{ workSeconds: number | null }>,
): number {
  const totalSeconds = sets.reduce(
    (acc, s) => acc + (s.workSeconds ?? 0),
    0,
  );
  return round1(totalSeconds / 60);
}

/**
 * Computes total session minutes as the sum of all block minutes.
 */
export function computeSessionMinutes(
  blocks: Array<{ minutesBlock: number }>,
): number {
  return round1(blocks.reduce((acc, b) => acc + b.minutesBlock, 0));
}

// ─── HU-SES-02: Conditional sub-proportions (Etapa E) ────────────────────────

/**
 * Reference proportions for the conditional block in Etapa E.
 * Source: EFC methodology (same as mesocycle-level breakdown).
 */
export const CONDITIONAL_E_PROPORTIONS = {
  fuerza:       0.40,
  velocidad:    0.30,
  resistencia:  0.20,
  flexibilidad: 0.10,
} as const;

export type ConditionalSubtype = keyof typeof CONDITIONAL_E_PROPORTIONS;

/**
 * Computes the target minutes for each conditional sub-type given the total
 * conditional minutes of a session/microcycle/mesocycle in Etapa E.
 */
export function computeConditionalTargets(conditionalMinutes: number): Record<ConditionalSubtype, number> {
  return {
    fuerza:       round1(conditionalMinutes * CONDITIONAL_E_PROPORTIONS.fuerza),
    velocidad:    round1(conditionalMinutes * CONDITIONAL_E_PROPORTIONS.velocidad),
    resistencia:  round1(conditionalMinutes * CONDITIONAL_E_PROPORTIONS.resistencia),
    flexibilidad: round1(conditionalMinutes * CONDITIONAL_E_PROPORTIONS.flexibilidad),
  };
}

/**
 * Computes the deviation of each conditional sub-type from its target.
 *
 * Δ_cat = executed_minutes - target_minutes
 * Positive = over target, negative = under target.
 */
export function computeCategoryDeviation(
  executed: Record<ConditionalSubtype, number>,
  targets: Record<ConditionalSubtype, number>,
): Record<ConditionalSubtype, number> {
  return {
    fuerza:       round1(executed.fuerza       - targets.fuerza),
    velocidad:    round1(executed.velocidad     - targets.velocidad),
    resistencia:  round1(executed.resistencia   - targets.resistencia),
    flexibilidad: round1(executed.flexibilidad  - targets.flexibilidad),
  };
}

// ─── HU-SES-03: Density, RIR, sRPE ──────────────────────────────────────────

/**
 * Computes the work-to-rest density ratio of a set.
 *
 * D = workSeconds / restSeconds
 *
 * Returns null when restSeconds is 0 or null (avoids division by zero).
 * Returns the ratio and a formatted string "1:N" for display.
 */
export function computeSetDensity(
  workSeconds: number | null,
  restSeconds: number | null,
): { ratio: number | null; formatted: string | null } {
  if (!workSeconds || !restSeconds || restSeconds === 0) {
    return { ratio: null, formatted: null };
  }
  const ratio = round2(workSeconds / restSeconds);
  // Express as "work:rest" in lowest integer ratio
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(workSeconds, restSeconds);
  const formatted = `${workSeconds / g}:${restSeconds / g}`;
  return { ratio, formatted };
}

/**
 * Estimates RIR from RPE using the linear inverse relationship.
 *
 * RIR = 10 − RPE   (valid for RPE in [0, 10])
 */
export function computeRirFromRpe(rpe: number): number {
  if (rpe < 0 || rpe > 10) {
    throw new Error(`RPE must be between 0 and 10, received: ${rpe}`);
  }
  return round1(10 - rpe);
}

/**
 * Computes the internal session load (sRPE method, Foster).
 *
 * sRPE = effectiveDurationMinutes × sessionRpe
 */
export function computeSessionSrpe(
  effectiveDurationMinutes: number,
  sessionRpe: number,
): number {
  if (effectiveDurationMinutes < 0) {
    throw new Error(`effectiveDurationMinutes must be non-negative, received: ${effectiveDurationMinutes}`);
  }
  if (sessionRpe < 1 || sessionRpe > 10) {
    throw new Error(`sessionRpe must be between 1 and 10, received: ${sessionRpe}`);
  }
  return round1(effectiveDurationMinutes * sessionRpe);
}

// ─── HU-SES-04: 1RM-based load prescription ──────────────────────────────────

/**
 * Computes the suggested load in kg from a known 1RM and a target percentage.
 *
 * weight = 1RM × (percentage / 100)
 * Result rounded to nearest 0.5 kg (standard plate increments).
 */
export function computeWeightFrom1rm(
  oneRm: number,
  percentage: number,
): number {
  if (oneRm <= 0) {
    throw new Error(`oneRm must be positive, received: ${oneRm}`);
  }
  if (percentage <= 0 || percentage > 100) {
    throw new Error(`percentage must be in (0, 100], received: ${percentage}`);
  }
  const raw = oneRm * (percentage / 100);
  // Round to nearest 0.5
  return Math.round(raw * 2) / 2;
}

// ─── HU-SES-05: Planned vs executed compliance ───────────────────────────────

/**
 * Computes the volume compliance percentage.
 *
 * Cumplimiento% = (realMinutes / plannedMinutes) × 100
 *
 * Returns null when plannedMinutes is 0.
 */
export function computeVolumeCompliance(
  realMinutes: number,
  plannedMinutes: number,
): number | null {
  if (plannedMinutes === 0) return null;
  return round1((realMinutes / plannedMinutes) * 100);
}

/**
 * Computes the volume delta between real and planned minutes.
 *
 * Δ_min = realMinutes − plannedMinutes
 * Positive = exceeded plan, negative = under plan.
 */
export function computeVolumeDelta(
  realMinutes: number,
  plannedMinutes: number,
): number {
  return round1(realMinutes - plannedMinutes);
}
