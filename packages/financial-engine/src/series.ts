import type { CycleInput } from './budget';
import { dayOfCycle } from './cycle';
import { addDays, compareDates, isWithin, type LocalDate } from './date';
import { EngineError } from './errors';
import type { CycleEvaluation } from './evaluate';
import { mulDiv, sub, sumMinor, type Minor } from './money';

/**
 * One point per cycle day: free cash at the END of that day.
 * "Free cash" = spendable cash that is not reserved for unpaid commitments,
 * savings or obligations (the same basis as `projectCycleEnd`).
 */
export interface SeriesPoint {
  date: LocalDate;
  /** 1-based day of the cycle. */
  day: number;
  phase: 'past' | 'today' | 'future';
  /** Recorded value; null for future days. */
  actual: Minor | null;
  /** Reference plan: judged spending follows the plan from the first day. */
  plan: Minor;
  /** Projection if today's average daily judged spending continues; null before today. */
  pace: Minor | null;
}

export interface CycleSeries {
  /** Free cash before the first day's spending. */
  opening: Minor;
  points: SeriesPoint[];
  /** Equals `projection.atPlan` when the allowance is limited by the plan. */
  planEnd: Minor;
  /** Equals `projection.atCurrentPace`. */
  paceEnd: Minor;
  /** Lowest value on any line, for chart scaling and negative labels. */
  min: Minor;
  max: Minor;
}

/**
 * Daily series for the Today chart, computed from the same inputs as
 * `evaluateCycle` so the chart can never disagree with the headline figures.
 * Nothing is interpolated between two endpoints:
 *  - past days replay recorded spending backwards from today's real balance;
 *  - the plan line uses the pace indicator's own expected-by-day curve
 *    (including `dayWeights`), so it meets `pace.expectedByNow` today;
 *  - the pace line applies `projection.averageDailySpend` per future day.
 * Spending linked to a commitment does not move the line: it was reserved.
 * Returns null when spendable cash is unknown (no projection either).
 */
export function cycleSeries(input: CycleInput, evaluation: CycleEvaluation): CycleSeries | null {
  const { projection, pace, breakdown, allowance } = evaluation;
  if (projection === null || allowance.cashCapacityAfterToday === null) return null;
  const { cycle, today } = input;
  const length = cycle.lengthDays;
  const elapsed = dayOfCycle(cycle, today);

  // Free cash after today's recorded spending (the projection's base).
  const freeToday = allowance.cashCapacityAfterToday;

  // Non-linked spending per cycle day through today, split into judged and exempt.
  const judgedByDay = new Array<Minor>(length + 1).fill(0);
  const exemptByDay = new Array<Minor>(length + 1).fill(0);
  for (const s of input.spending) {
    if (!isWithin(s.date, cycle.start, cycle.end) || compareDates(s.date, today) > 0) continue;
    if (s.commitmentId !== undefined) continue;
    const day = dayOfCycle(cycle, s.date);
    const exempt = s.paceExempt === true || s.spendingClass === 'fixed';
    if (exempt) exemptByDay[day] = sumMinor([exemptByDay[day]!, s.amount]);
    else judgedByDay[day] = sumMinor([judgedByDay[day]!, s.amount]);
  }
  const spentThroughToday = sumMinor([breakdown.pacedThroughToday, breakdown.exemptThroughToday]);
  const opening = sumMinor([freeToday, spentThroughToday]);

  const weights = input.dayWeights;
  if (weights && weights.length !== length) throw new EngineError('INVALID_INPUT', 'dayWeights length must equal cycle length');
  const totalWeight = weights ? sumMinor(weights) : length;
  const plannedPool = Math.max(0, pace.effectivePool);
  const expectedThrough = (day: number): Minor => {
    if (totalWeight <= 0) return 0;
    const w = weights ? sumMinor(weights.slice(0, day)) : day;
    return mulDiv(plannedPool, w, totalWeight);
  };

  const points: SeriesPoint[] = [];
  let spent = 0;
  let exemptSoFar = 0;
  for (let day = 1; day <= length; day += 1) {
    const date = addDays(cycle.start, day - 1);
    const phase: SeriesPoint['phase'] = day < elapsed ? 'past' : day === elapsed ? 'today' : 'future';
    if (day <= elapsed) {
      spent = sumMinor([spent, judgedByDay[day]!, exemptByDay[day]!]);
      exemptSoFar = sumMinor([exemptSoFar, exemptByDay[day]!]);
    }
    const actual = day <= elapsed ? sub(opening, spent) : null;
    const plan = sumMinor([opening, -exemptSoFar, -expectedThrough(day)]);
    const paceValue = day < elapsed
      ? null
      : sub(freeToday, mulDiv(projection.averageDailySpend, day - elapsed, 1));
    points.push({ date, day, phase, actual, plan, pace: paceValue });
  }

  const values = points.flatMap((p) => [p.actual, p.plan, p.pace]).filter((v): v is Minor => v !== null);
  values.push(opening);
  const last = points[points.length - 1]!;
  return {
    opening,
    points,
    planEnd: last.plan,
    paceEnd: last.pace ?? freeToday,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}
