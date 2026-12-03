import { daysRemaining, dayOfCycle, type Cycle } from './cycle';
import type { LocalDate } from './date';
import { EngineError } from './errors';
import { assertMinor, mulDiv, sumMinor, type Minor } from './money';

export type PaceState = 'below' | 'on_pace' | 'above' | 'at_risk' | 'exceeded';

/** All thresholds are user-configurable; these are the defaults. */
export interface PaceThresholds {
  /** ratio below this → "below pace" (spending slower than planned). */
  below: number;
  /** ratio up to this → still "on pace". */
  above: number;
  /** ratio above this → "budget at risk". */
  atRisk: number;
  /** Deviations within N days of the original daily allowance are noise. */
  noiseBandDays: number;
  /** Before this many elapsed days "at risk" is softened to "above". */
  minElapsedDays: number;
  /** If the per-day amount left to recover falls below this share of the original daily allowance → at risk. */
  recoveryFloor: number;
}

export const DEFAULT_PACE_THRESHOLDS: Readonly<PaceThresholds> = {
  below: 0.85,
  above: 1.1,
  atRisk: 1.3,
  noiseBandDays: 1,
  minElapsedDays: 3,
  recoveryFloor: 0.5,
};

export interface PaceInput {
  /** Discretionary pool for the cycle (income − commitments − savings). */
  pool: Minor;
  /** Spending that reduces the pool but is not judged (unplanned essentials, health). */
  exemptSpent: Minor;
  /** Judged spending through end of today. */
  pacedSpent: Minor;
  cycle: Cycle;
  today: LocalDate;
  thresholds?: Partial<PaceThresholds>;
  /** Optional per-day weights for the planned curve (e.g. heavier weekends). Length = cycle days. */
  dayWeights?: readonly number[];
}

export interface PaceResult {
  state: PaceState;
  /** actual ÷ expected; null when nothing was expected yet. */
  ratio: number | null;
  elapsedDays: number;
  totalDays: number;
  /** Pool after removing exempt spending — the amount pace is measured against. */
  effectivePool: Minor;
  expectedByNow: Minor;
  actual: Minor;
  /** actual − expected (positive = ahead of plan, i.e. overspending). */
  deviation: Minor;
  originalDaily: Minor;
  /** Per-day amount from tomorrow that brings the cycle back on plan. */
  recoveryDaily: Minor;
  daysAfterToday: number;
  /** Total judged spending at cycle end if the current average continues. */
  projectedAtCurrentRate: Minor;
  projectedOvershoot: Minor;
  /** Amount spent below plan so far ("esneklik"). */
  flex: Minor;
}

export function computePace(input: PaceInput): PaceResult {
  const t: PaceThresholds = { ...DEFAULT_PACE_THRESHOLDS, ...input.thresholds };
  const pool = assertMinor(input.pool, 'pool');
  const exempt = assertMinor(input.exemptSpent, 'exemptSpent');
  const actual = assertMinor(input.pacedSpent, 'pacedSpent');
  const totalDays = input.cycle.lengthDays;
  const elapsedDays = dayOfCycle(input.cycle, input.today);
  const daysAfterToday = daysRemaining(input.cycle, input.today) - 1;
  const effectivePool = pool - exempt;

  let expectedByNow: Minor;
  if (input.dayWeights) {
    if (input.dayWeights.length !== totalDays) throw new EngineError('INVALID_INPUT', 'dayWeights length must equal cycle length');
    const totalWeight = sumMinor(input.dayWeights);
    const elapsedWeight = sumMinor(input.dayWeights.slice(0, elapsedDays));
    expectedByNow = totalWeight > 0 ? mulDiv(Math.max(0, effectivePool), elapsedWeight, totalWeight) : 0;
  } else {
    expectedByNow = mulDiv(Math.max(0, effectivePool), elapsedDays, totalDays);
  }

  const originalDaily = pool > 0 ? mulDiv(pool, 1, totalDays, 'floor') : 0;
  const remaining = effectivePool - actual;
  const recoveryDaily = remaining <= 0 ? 0 : daysAfterToday > 0 ? mulDiv(remaining, 1, daysAfterToday, 'floor') : remaining;
  const projectedAtCurrentRate = mulDiv(actual, totalDays, elapsedDays);
  const projectedOvershoot = Math.max(0, projectedAtCurrentRate - Math.max(0, effectivePool));
  const deviation = actual - expectedByNow;
  const ratio = expectedByNow > 0 ? actual / expectedByNow : null;

  let state: PaceState;
  if (actual > effectivePool) {
    // Also covers a deficit plan (negative pool): there is nothing left to spend.
    state = 'exceeded';
  } else if (effectivePool <= 0) {
    state = 'on_pace';
  } else if (Math.abs(deviation) <= originalDaily * t.noiseBandDays) {
    state = 'on_pace';
  } else if (ratio === null) {
    state = actual > 0 ? 'above' : 'on_pace';
  } else if (ratio < t.below) {
    state = 'below';
  } else if (ratio <= t.above) {
    state = 'on_pace';
  } else if (ratio <= t.atRisk) {
    state = 'above';
  } else {
    state = 'at_risk';
  }

  if ((state === 'on_pace' || state === 'above') && deviation > 0 && recoveryDaily < originalDaily * t.recoveryFloor) {
    state = 'at_risk';
  }
  if (state === 'at_risk' && elapsedDays < t.minElapsedDays) state = 'above';

  return {
    state,
    ratio,
    elapsedDays,
    totalDays,
    effectivePool,
    expectedByNow,
    actual,
    deviation,
    originalDaily,
    recoveryDaily,
    daysAfterToday,
    projectedAtCurrentRate,
    projectedOvershoot,
    flex: Math.max(0, expectedByNow - actual),
  };
}
