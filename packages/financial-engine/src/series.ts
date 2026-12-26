import type { CycleInput } from './budget';
import { dayOfCycle } from './cycle';
import { addDays, compareDates, isWithin, weekday, type LocalDate } from './date';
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

interface DaySpending {
  /** Judged spending per 1-based cycle day (index 0 unused). */
  judged: Minor[];
  /** Pace-exempt spending per 1-based cycle day (index 0 unused). */
  exempt: Minor[];
}

/** Non-linked spending per cycle day through today, split the same way as `classifySpending`. */
function spendingByDay(input: CycleInput): DaySpending {
  const { cycle, today } = input;
  const judged = new Array<Minor>(cycle.lengthDays + 1).fill(0);
  const exempt = new Array<Minor>(cycle.lengthDays + 1).fill(0);
  for (const s of input.spending) {
    if (!isWithin(s.date, cycle.start, cycle.end) || compareDates(s.date, today) > 0) continue;
    if (s.commitmentId !== undefined) continue;
    const day = dayOfCycle(cycle, s.date);
    const target = s.paceExempt === true || s.spendingClass === 'fixed' ? exempt : judged;
    target[day] = sumMinor([target[day]!, s.amount]);
  }
  return { judged, exempt };
}

/** Cumulative planned judged spending through a cycle day; meets `pace.expectedByNow` today. */
function plannedThrough(input: CycleInput, effectivePool: Minor): (day: number) => Minor {
  const length = input.cycle.lengthDays;
  const weights = input.dayWeights;
  if (weights && weights.length !== length) throw new EngineError('INVALID_INPUT', 'dayWeights length must equal cycle length');
  const totalWeight = weights ? sumMinor(weights) : length;
  const pool = Math.max(0, effectivePool);
  return (day) => {
    if (totalWeight <= 0) return 0;
    return mulDiv(pool, weights ? sumMinor(weights.slice(0, day)) : day, totalWeight);
  };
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

  const { judged: judgedByDay, exempt: exemptByDay } = spendingByDay(input);
  const spentThroughToday = sumMinor([breakdown.pacedThroughToday, breakdown.exemptThroughToday]);
  const opening = sumMinor([freeToday, spentThroughToday]);

  const expectedThrough = plannedThrough(input, pace.effectivePool);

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

/** One cycle day in the rhythm strip: what was spent that day against that day's plan. */
export interface RhythmDay {
  date: LocalDate;
  /** 1-based day of the cycle. */
  day: number;
  phase: 'past' | 'today' | 'future';
  /** Spending the pace indicator judges; null for future days. Negative when refunds exceed spending. */
  judged: Minor | null;
  /** Spending that reduces the money left but is not judged; null for future days. */
  exempt: Minor | null;
  /** This day's share of the plan. All days add up to the plan pool exactly. */
  plan: Minor;
}

export interface DailyRhythm {
  days: RhythmDay[];
  /** Spending room for today as a whole; minus today's spending it equals `allowance.leftToday`. */
  todayLimit: Minor;
  /** Room for each day after today (`allowance.dailyFromTomorrow`). */
  fromTomorrow: Minor;
  /** Largest amount on any bar or plan step, for chart scaling. */
  max: Minor;
}

/**
 * Day-by-day view of the same figures `evaluateCycle` summarises. Judged and
 * exempt amounts add up to the evaluation's own totals through today, and the
 * plan steps are differences of the cumulative plan curve, so rounding never
 * leaks. Unlike `cycleSeries` it needs no cash figure.
 */
export function dailyRhythm(input: CycleInput, evaluation: CycleEvaluation): DailyRhythm {
  const { cycle, today } = input;
  const { allowance, pace } = evaluation;
  const elapsed = dayOfCycle(cycle, today);
  const { judged, exempt } = spendingByDay(input);
  const planned = plannedThrough(input, pace.effectivePool);
  const days: RhythmDay[] = [];
  for (let day = 1; day <= cycle.lengthDays; day += 1) {
    const recorded = day <= elapsed;
    days.push({
      date: addDays(cycle.start, day - 1),
      day,
      phase: day < elapsed ? 'past' : day === elapsed ? 'today' : 'future',
      judged: recorded ? judged[day]! : null,
      exempt: recorded ? exempt[day]! : null,
      plan: sub(planned(day), planned(day - 1)),
    });
  }
  const { dailyAllowance: todayLimit, dailyFromTomorrow: fromTomorrow } = allowance;
  const bars = days.map((d) => (d.judged === null ? 0 : sumMinor([Math.max(0, d.judged), Math.max(0, d.exempt ?? 0)])));
  return { days, todayLimit, fromTomorrow, max: Math.max(todayLimit, fromTomorrow, ...bars, ...days.map((d) => d.plan)) };
}

/** Average judged spending on one weekday within the days recorded so far. */
export interface WeekdayAverage {
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  /** How many of those weekdays have been recorded, today included. */
  days: number;
  /** Judged spending per such day, rounded half-even; null when none is recorded yet. */
  average: Minor | null;
}

/** Days without spending count as zero, so the averages add up to what was really spent. */
export function weekdayAverages(rhythm: DailyRhythm): WeekdayAverage[] {
  return Array.from({ length: 7 }, (_, w) => {
    const recorded = rhythm.days.filter((d) => d.judged !== null && weekday(d.date) === w);
    const total = sumMinor(recorded.map((d) => d.judged!));
    return { weekday: w, days: recorded.length, average: recorded.length > 0 ? mulDiv(total, 1, recorded.length) : null };
  });
}
