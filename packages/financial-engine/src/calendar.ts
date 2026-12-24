import { compareDates, eachDay, minDate, type LocalDate } from './date';
import { allocateEvenly, assertMinor, assertNonNegative, sumMinor, type Minor } from './money';

export type PlannedKind =
  | 'payday'
  | 'income'
  | 'bill'
  | 'rent'
  | 'subscription'
  | 'card_payment'
  | 'debt_payment'
  | 'receivable'
  | 'savings'
  | 'planned_expense'
  | 'trip';

export interface PlannedItem {
  id: string;
  date: LocalDate;
  kind: PlannedKind;
  label: string;
  /** Positive magnitude. */
  amount: Minor;
  direction: 'in' | 'out' | 'none';
  /** Uncertain inflows (receivables, estimated income) are shown but not projected. */
  certain: boolean;
  /** false when the cash effect is carried by another item (e.g. card payment). Default true. */
  affectsCash?: boolean;
}

export interface ActualItem {
  id: string;
  date: LocalDate;
  label: string;
  /** Signed effect on spendable cash. */
  cashEffect: Minor;
}

export interface CalendarInput {
  from: LocalDate;
  toExclusive: LocalDate;
  today: LocalDate;
  /** Spendable cash right now (after today's recorded transactions). */
  currentCash: Minor;
  actual: readonly ActualItem[];
  planned: readonly PlannedItem[];
  /** Expected discretionary spending per future day (usually the daily allowance). */
  dailyDiscretionaryEstimate: Minor;
  /**
   * Total discretionary spending expected until `toExclusive`. When given it is
   * spread over the future days without losing a minor unit (the daily allowance
   * is floored, so multiplying it back drifts from the cycle-end projection) and
   * replaces `dailyDiscretionaryEstimate`. On the last day it falls on today.
   */
  discretionaryTotal?: Minor;
}

export interface CalendarDay {
  date: LocalDate;
  phase: 'past' | 'today' | 'future';
  actual: ActualItem[];
  planned: PlannedItem[];
  actualNet: Minor;
  projectedIn: Minor;
  projectedOut: Minor;
  /** Projected spendable cash at the end of the day; null for past days. */
  projectedCashEnd: Minor | null;
  markers: PlannedKind[];
}

/**
 * Past days show only what really happened. Today and future days project
 * cash forward from the real balance using certain planned items plus an
 * estimate for daily spending. Actual vs planned are kept in separate lists
 * so the UI can style them differently.
 *
 * A range that starts after today is still projected from today: the days in
 * between apply their planned items and daily estimate before the first
 * returned day, so `planned` must cover [today, toExclusive). All sums are
 * checked against the safe integer range.
 */
export function buildCalendar(input: CalendarInput): CalendarDay[] {
  assertMinor(input.currentCash, 'currentCash');
  assertNonNegative(input.dailyDiscretionaryEstimate, 'dailyDiscretionaryEstimate');
  let cash = input.currentCash;
  const days: CalendarDay[] = [];
  const dates = eachDay(minDate(input.from, input.today), input.toExclusive);
  const estimate = new Map<LocalDate, Minor>();
  const futureDates = dates.filter((d) => compareDates(d, input.today) > 0);
  if (input.discretionaryTotal === undefined) {
    for (const d of futureDates) estimate.set(d, input.dailyDiscretionaryEstimate);
  } else {
    assertNonNegative(input.discretionaryTotal, 'discretionaryTotal');
    const targets = futureDates.length > 0 ? futureDates : [input.today];
    allocateEvenly(input.discretionaryTotal, targets.length).forEach((amount, i) => estimate.set(targets[i]!, amount));
  }
  for (const date of dates) {
    const cmp = compareDates(date, input.today);
    const phase: CalendarDay['phase'] = cmp < 0 ? 'past' : cmp === 0 ? 'today' : 'future';
    const visible = compareDates(date, input.from) >= 0;
    if (!visible && phase === 'past') continue;
    const actual = input.actual.filter((a) => a.date === date);
    const planned = phase === 'past' ? [] : input.planned.filter((p) => p.date === date);
    const counts = (p: PlannedItem) => p.certain && p.affectsCash !== false;
    const projectedIn = sumMinor(planned.filter((p) => p.direction === 'in' && counts(p)).map((p) => p.amount));
    const projectedOut = sumMinor(planned.filter((p) => p.direction === 'out' && counts(p)).map((p) => p.amount));
    let projectedCashEnd: Minor | null = null;
    if (phase !== 'past') {
      cash = sumMinor([cash, projectedIn, -projectedOut, -(estimate.get(date) ?? 0)]);
      projectedCashEnd = cash;
    }
    if (!visible) continue;
    days.push({
      date,
      phase,
      actual,
      planned,
      actualNet: sumMinor(actual.map((a) => a.cashEffect)),
      projectedIn,
      projectedOut,
      projectedCashEnd,
      markers: [...new Set(planned.map((p) => p.kind))],
    });
  }
  return days;
}
