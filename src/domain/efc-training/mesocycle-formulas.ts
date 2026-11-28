/**
 * Domain: EFC Training
 *
 * Pure formula functions for mesocycle planning (HU-MESO-01 to HU-MESO-05).
 * All functions are side-effect free: no I/O, no network calls, no global state.
 *
 * Formulas implemented:
 *   - generateMesocycleDraft         — HU-MESO-01: auto-partition of macrocycle weeks into mesocycles
 *   - computeMesocycleVolume         — HU-MESO-03: V_meso and optional E-stage sub-distribution
 *   - computeMicrocycleVolumeDistribution — HU-MESO-04: V_micro per week via k coefficients
 *   - validateLoadWave               — HU-MESO-04: safety check for consecutive high-load weeks
 *   - computeMesocycleDelta          — HU-MESO-05: Δ% between mesocycle evaluation values
 */

import type {
  EfcPeriod,
  MesocycleType,
  MicrocycleType,
  LoadPeaks,
} from "./shared";
import {
  MESOCYCLE_MICROCYCLE_TEMPLATES,
  MICROCYCLE_LOAD_COEFFICIENTS,
} from "./shared";

// ─── Helper ───────────────────────────────────────────────────────────────────

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ─── Draft mesocycle descriptor ───────────────────────────────────────────────

/**
 * Lightweight descriptor produced by generateMesocycleDraft.
 * Does not carry an id — persistence is handled by the repository.
 */
export interface MesocycleDraftItem {
  period: EfcPeriod;
  mesocycleType: MesocycleType;
  order: number;
  weekStart: number;
  weekEnd: number;
  /** Duration in weeks: weekEnd − weekStart + 1. Always in [2, 6]. */
  durationWeeks: number;
  /**
   * Proportional weight within the period (%).
   * Computed as (durationWeeks / periodWeeks) × 100, rounded to 1 decimal.
   */
  weightPercentage: number;
  /** Suggested microcycle type sequence for this block. */
  suggestedMicrocycleTypes: MicrocycleType[];
  /** Pre-filled objective text; the coach replaces it. */
  objective: string;
}

// ─── HU-MESO-01: Auto-generation of mesocycle draft ──────────────────────────

/**
 * Partitions the weeks of each EFC period into mesocycle blocks of 4 weeks
 * (adjusting the last block per period to stay within [2, 6]).
 *
 * Input comes directly from computeFullMacrocycleDistribution output.
 * Decimal values are rounded to integers before partitioning.
 *
 * Short macrocycle strategy (totalWeeks < 10):
 *   Each period receives at minimum 2 weeks. If the proportional allocation
 *   would give a period fewer than 2 weeks, the shortage is compensated by
 *   trimming the largest period first, then the second largest, ensuring
 *   every period ends up with exactly 1 mesocycle of [2..6] weeks.
 */
export function generateMesocycleDraft(input: {
  estructuraSemanas: number;
  funcionSemanas: number;
  cognicionSemanas: number;
}): MesocycleDraftItem[] {
  const totalWeeks =
    Math.round(input.estructuraSemanas) +
    Math.round(input.funcionSemanas) +
    Math.round(input.cognicionSemanas);

  // Distribute weeks ensuring each period gets at least 2 weeks
  const weeks = redistributeMinimum(
    Math.round(input.estructuraSemanas),
    Math.round(input.funcionSemanas),
    Math.round(input.cognicionSemanas),
    totalWeeks,
  );

  const result: MesocycleDraftItem[] = [];
  let globalOrder = 0;
  let currentWeek = 1;

  const periods: Array<{ period: EfcPeriod; totalWeeks: number }> = [
    { period: "E", totalWeeks: weeks.e },
    { period: "F", totalWeeks: weeks.f },
    { period: "C", totalWeeks: weeks.c },
  ];

  for (const { period, totalWeeks: periodWeeks } of periods) {
    const blocks = partitionIntoBlocks(periodWeeks);
    const blockCount = blocks.length;

    for (let i = 0; i < blockCount; i++) {
      const durationWeeks = blocks[i];
      const weekStart = currentWeek;
      const weekEnd = currentWeek + durationWeeks - 1;
      const weightPercentage = round1((durationWeeks / periodWeeks) * 100);
      const mesocycleType = inferMesocycleType(period, i, blockCount);
      const suggestedMicrocycleTypes = buildSuggestedSequence(
        mesocycleType,
        durationWeeks,
      );

      globalOrder++;
      result.push({
        period,
        mesocycleType,
        order: globalOrder,
        weekStart,
        weekEnd,
        durationWeeks,
        weightPercentage,
        suggestedMicrocycleTypes,
        objective: defaultObjective(period, mesocycleType),
      });

      currentWeek = weekEnd + 1;
    }
  }

  return result;
}

/**
 * Ensures each of the three periods has at least 2 weeks.
 * If a period is short, it steals weeks from the largest period first.
 * The total is kept constant.
 *
 * For very short macrocycles (< 6 total weeks) where 2 weeks × 3 periods
 * is impossible, periods receive 1 week minimum and the surplus goes to E.
 */
function redistributeMinimum(
  e: number,
  f: number,
  c: number,
  total: number,
): { e: number; f: number; c: number } {
  // Minimum per period: 2 weeks if total allows, otherwise 1
  const MIN = total >= 6 ? 2 : 1;

  const result = {
    e: Math.max(e, MIN),
    f: Math.max(f, MIN),
    c: Math.max(c, MIN),
  };

  // After enforcing minimums the sum may exceed total — trim from largest periods
  let excess = result.e + result.f + result.c - total;
  const keys: Array<"e" | "f" | "c"> = ["e", "f", "c"];

  while (excess > 0) {
    // Trim the period with the most weeks (above MIN)
    const donor = keys
      .filter((k) => result[k] > MIN)
      .sort((a, b) => result[b] - result[a])[0];
    if (!donor) break;
    result[donor]--;
    excess--;
  }

  // If sum is still below total (rounding lost weeks), give surplus to E
  const deficit = total - (result.e + result.f + result.c);
  if (deficit > 0) result.e += deficit;

  return result;
}

/**
 * Splits totalWeeks into blocks staying within [1, 6].
 * Default block size is 4; the last block is adjusted to fit.
 * Blocks of 1 are only produced when totalWeeks itself is 1.
 */
function partitionIntoBlocks(totalWeeks: number): number[] {
  const BASE = 4;
  const MIN = 1;
  const MAX = 6;

  if (totalWeeks <= MAX) return [totalWeeks];

  const blocks: number[] = [];
  let remaining = totalWeeks;

  while (remaining > 0) {
    if (remaining <= MAX) {
      if (remaining >= MIN) {
        blocks.push(remaining);
        remaining = 0;
      } else {
        // Merge leftover into previous block if possible
        const prev = blocks[blocks.length - 1];
        if (prev !== undefined && prev + remaining <= MAX) {
          blocks[blocks.length - 1] = prev + remaining;
          remaining = 0;
        } else {
          blocks[blocks.length - 1] = prev - 1;
          remaining += 1;
        }
      }
    } else {
      blocks.push(BASE);
      remaining -= BASE;
    }
  }

  return blocks;
}

/** Infers the mesocycle type from its position within its EFC period. */
function inferMesocycleType(
  period: EfcPeriod,
  index: number,
  total: number,
): MesocycleType {
  const isFirst = index === 0;
  const isLast = index === total - 1;

  if (period === "E") {
    if (total === 1) return "DC";
    if (isFirst) return "IA";
    if (isLast) return "ES";
    return "DC";
  }

  if (period === "F") {
    if (isLast) return "PC";
    return "DC";
  }

  // period === 'C'
  if (total === 1) return "RT";
  if (isLast) return "RT";
  return "CM";
}

/**
 * Builds a suggested microcycle type sequence for a mesocycle.
 * Uses the template for the given type, truncating or repeating the middle
 * pattern to match durationWeeks.
 */
function buildSuggestedSequence(
  type: MesocycleType,
  durationWeeks: number,
): MicrocycleType[] {
  const template = MESOCYCLE_MICROCYCLE_TEMPLATES[type];

  if (durationWeeks === template.length) return [...template];

  if (durationWeeks < template.length) {
    // Keep first (durationWeeks - 1) + last
    return [
      ...template.slice(0, durationWeeks - 1),
      template[template.length - 1],
    ];
  }

  // durationWeeks > template.length: repeat middle elements
  const first = template[0];
  const last = template[template.length - 1];
  const middle = template.slice(1, template.length - 1);
  const middleNeeded = durationWeeks - 2;
  const expanded: MicrocycleType[] = [first];
  for (let i = 0; i < middleNeeded; i++) {
    expanded.push(middle[i % middle.length]);
  }
  expanded.push(last);
  return expanded;
}

/** Returns a default objective string for a given period + mesocycle type. */
function defaultObjective(period: EfcPeriod, type: MesocycleType): string {
  const map: Record<EfcPeriod, Partial<Record<MesocycleType, string>>> = {
    E: {
      IA: "Adaptación anatómica general y establecimiento de bases físicas.",
      DC: "Desarrollo progresivo de capacidades condicionales y coordinativas.",
      ES: "Consolidación de las bases técnicas y tácticas simples.",
    },
    F: {
      DC: "Transferencia funcional al combate de taekwondo.",
      PC: "Puesta a punto precompetitiva y afinamiento técnico-táctico.",
    },
    C: {
      CM: "Rendimiento cognitivo y táctico bajo oposición e incertidumbre.",
      RT: "Regulación de carga y preparación para la transición post-competencia.",
    },
  };
  return map[period]?.[type] ?? "Definir objetivo del mesociclo.";
}

// ─── HU-MESO-03: Mesocycle volume budget ─────────────────────────────────────

/**
 * Computes the volume budget for a single mesocycle.
 *
 * V_meso = V_etapa × (weightPercentage / 100)
 *
 * When period === 'E', also returns the conditional sub-distribution:
 *   Fuerza 40%, Velocidad 30%, Resistencia 20%, Flexibilidad 10%
 */
export function computeMesocycleVolume(input: {
  /** Total minutes of the EFC period this mesocycle belongs to. */
  periodMinutes: number;
  /** Weight of this mesocycle within its period (0–100). */
  weightPercentage: number;
  /** EFC period — required to compute E-stage conditional sub-distribution. */
  period: EfcPeriod;
}): {
  /** Budgeted minutes for this mesocycle. */
  mesocycleMinutes: number;
  /**
   * Conditional sub-distribution (only populated when period === 'E').
   * Keys: fuerza, velocidad, resistencia, flexibilidad.
   */
  conditionalSubdistribution: {
    fuerza: number;
    velocidad: number;
    resistencia: number;
    flexibilidad: number;
  } | null;
} {
  const { periodMinutes, weightPercentage, period } = input;

  if (periodMinutes < 0)
    throw new Error(
      `periodMinutes must be non-negative, received: ${periodMinutes}`,
    );
  if (weightPercentage < 0 || weightPercentage > 100) {
    throw new Error(
      `weightPercentage must be in [0, 100], received: ${weightPercentage}`,
    );
  }

  const mesocycleMinutes = round1(periodMinutes * (weightPercentage / 100));

  if (period !== "E") {
    return { mesocycleMinutes, conditionalSubdistribution: null };
  }

  // E-stage: condicional block = 20% of estructuraMinutes (from F-04).
  // Here we receive the mesocycle slice, so the conditional share = 20% of mesocycleMinutes.
  const conditionalMinutes = round1(mesocycleMinutes * 0.2);
  return {
    mesocycleMinutes,
    conditionalSubdistribution: {
      fuerza: round1(conditionalMinutes * 0.4),
      velocidad: round1(conditionalMinutes * 0.3),
      resistencia: round1(conditionalMinutes * 0.2),
      flexibilidad: round1(conditionalMinutes * 0.1),
    },
  };
}

/**
 * Computes the residual balance of a mesocycle.
 * Δ_meso = V_meso − Σ V_micro (sum of planned microcycle minutes).
 */
export function computeMesocycleBudgetDelta(
  mesocycleMinutes: number,
  plannedMicrocycleMinutes: number[],
): number {
  const totalPlanned = plannedMicrocycleMinutes.reduce((acc, v) => acc + v, 0);
  return round1(mesocycleMinutes - totalPlanned);
}

// ─── HU-MESO-04: Microcycle volume distribution ───────────────────────────────

/**
 * Distributes mesocycle minutes across its microcycles proportionally
 * using the load coefficients (k) for each microcycle type.
 *
 * V_micro_s = V_meso × (k_s / Σ k_j)
 *
 * @returns Array of suggested minutes in the same order as microcycleTypes.
 */
export function computeMicrocycleVolumeDistribution(
  mesocycleMinutes: number,
  microcycleTypes: MicrocycleType[],
): number[] {
  if (microcycleTypes.length === 0) return [];

  const coefficients = microcycleTypes.map(
    (t) => MICROCYCLE_LOAD_COEFFICIENTS[t],
  );
  const kSum = coefficients.reduce((acc, k) => acc + k, 0);

  return coefficients.map((k) => round1(mesocycleMinutes * (k / kSum)));
}

// ─── HU-MESO-04: Load wave safety validation ──────────────────────────────────

export interface LoadWaveWarning {
  weekIndex: number;
  message: string;
}

/**
 * Validates the load wave of a mesocycle microcycle sequence.
 *
 * Rules:
 *   1. Two consecutive microcycles of type 'I' require the next one to be 'R' or 'AJ'.
 *   2. Two consecutive microcycles with loadPeaks === 'adjacent' require the next to be 'R' or 'AJ'.
 *
 * Returns an array of warnings (empty = safe).
 */
export function validateLoadWave(
  sequence: Array<{ type: MicrocycleType; loadPeaks: LoadPeaks }>,
): LoadWaveWarning[] {
  const warnings: LoadWaveWarning[] = [];
  const recoveryTypes: MicrocycleType[] = ["R", "AJ"];

  for (let i = 0; i < sequence.length - 1; i++) {
    const current = sequence[i];
    const next = sequence[i + 1];
    const afterNext = sequence[i + 2];

    const currentIsHigh =
      current.type === "I" || current.loadPeaks === "adjacent";
    const nextIsHigh = next.type === "I" || next.loadPeaks === "adjacent";

    if (currentIsHigh && nextIsHigh) {
      const recoveryFollows =
        afterNext !== undefined && recoveryTypes.includes(afterNext.type);
      if (!recoveryFollows) {
        warnings.push({
          weekIndex: i + 2, // 0-based index of the week that should be recovery
          message: `Semanas ${i + 1} y ${i + 2} son de alta carga consecutiva. Se recomienda que la semana ${i + 3} sea de tipo R o AJ para prevenir fatiga acumulada.`,
        });
      }
    }
  }

  return warnings;
}

// ─── HU-MESO-05: Inter-mesocycle delta ────────────────────────────────────────

/**
 * Computes the percentage variation of a test metric between two mesocycle
 * evaluation points.
 *
 * Δ%_test = ((value_current − value_previous) / value_previous) × 100
 *
 * Returns null when previousValue === 0 (division by zero guard).
 */
export function computeMesocycleDelta(
  currentValue: number,
  previousValue: number,
): number | null {
  if (previousValue === 0) return null;
  return round1(((currentValue - previousValue) / previousValue) * 100);
}

/**
 * Validates that the weight percentages of all mesocycles within a single
 * EFC period sum to exactly 100.
 *
 * Returns the difference from 100 (0 = valid).
 */
export function validatePeriodWeightSum(weightPercentages: number[]): number {
  const sum = weightPercentages.reduce((acc, w) => acc + w, 0);
  return round1(sum - 100);
}
