import {
  addDays, addMonths, clampDay, compareDates, isWeekend, isWithin, parseLocalDate, startOfWeek, weekday,
  type LocalDate,
} from './date';
import { EngineError } from './errors';

export type BusinessDayAdjustment = 'none' | 'previous_business_day' | 'next_business_day';

export interface RecurrenceRule {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  /** First possible occurrence and anchor for intervals. */
  start: LocalDate;
  /** Every N periods. Default 1. */
  interval?: number;
  /** Inclusive end date for raw (unadjusted) occurrences. */
  until?: LocalDate;
  /** Maximum number of occurrences counted from `start`. */
  count?: number;
  /** Weekly only: 0 = Monday … 6 = Sunday. Default: weekday of `start`. */
  weekdays?: readonly number[];
  /** Monthly only: 1–31 (clamped to month length) or 'last'. Default: day of `start`. */
  dayOfMonth?: number | 'last';
  /** Shift weekend/holiday occurrences. Default 'none'. */
  adjust?: BusinessDayAdjustment;
}

const MAX_ITERATIONS = 100_000;

function invalidRule(message: string): EngineError {
  return new EngineError('INVALID_RULE', message);
}

function validateRule(rule: RecurrenceRule): void {
  parseLocalDate(rule.start);
  const interval = rule.interval ?? 1;
  if (!Number.isInteger(interval) || interval < 1) throw invalidRule(`interval must be >= 1, got ${interval}`);
  if (rule.count !== undefined && (!Number.isInteger(rule.count) || rule.count < 1)) throw invalidRule('count must be >= 1');
  if (rule.until !== undefined && compareDates(rule.until, rule.start) < 0) throw invalidRule('until must not precede start');
  if (rule.weekdays?.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw invalidRule('weekdays must be 0..6');
  if (rule.weekdays !== undefined && rule.weekdays.length === 0) throw invalidRule('weekdays must not be empty');
  const dom = rule.dayOfMonth;
  if (dom !== undefined && dom !== 'last' && (!Number.isInteger(dom) || dom < 1 || dom > 31)) {
    throw invalidRule('dayOfMonth must be 1..31 or "last"');
  }
}

export function adjustBusinessDay(
  value: LocalDate,
  adjustment: BusinessDayAdjustment = 'none',
  holidays?: ReadonlySet<LocalDate>,
): LocalDate {
  if (adjustment === 'none') return value;
  const step = adjustment === 'previous_business_day' ? -1 : 1;
  let d = value;
  for (let guard = 0; isWeekend(d) || holidays?.has(d); guard++) {
    if (guard > 31) throw invalidRule('no business day found within 31 days');
    d = addDays(d, step);
  }
  return d;
}

function* rawOccurrences(rule: RecurrenceRule): Generator<LocalDate> {
  const interval = rule.interval ?? 1;
  const start = rule.start;
  if (rule.freq === 'daily') {
    for (let k = 0; ; k++) yield addDays(start, k * interval);
  }
  if (rule.freq === 'weekly') {
    const days = [...new Set(rule.weekdays ?? [weekday(start)])].sort((a, b) => a - b);
    const firstWeek = startOfWeek(start);
    for (let w = 0; ; w++) {
      const base = addDays(firstWeek, w * 7 * interval);
      for (const wd of days) {
        const d = addDays(base, wd);
        if (compareDates(d, start) >= 0) yield d;
      }
    }
  }
  const anchor = parseLocalDate(start);
  if (rule.freq === 'monthly') {
    const dom = rule.dayOfMonth ?? anchor.day;
    for (let k = 0; ; k++) {
      const ym = addMonths(anchor.year, anchor.month, k * interval);
      const d = clampDay(ym.year, ym.month, dom);
      if (compareDates(d, start) >= 0) yield d;
    }
  }
  // yearly: Feb 29 falls back to Feb 28 in non-leap years
  for (let k = 0; ; k++) yield clampDay(anchor.year + k * interval, anchor.month, anchor.day);
}

/** Longest shift adjustBusinessDay can apply (its guard allows 32 steps). */
const MAX_ADJUSTMENT_DAYS = 32;

export interface OccurrenceDetail {
  /** Date the rule produces before any business-day shift. Stable identity of the occurrence. */
  scheduledOn: LocalDate;
  /** Date the payment is actually due after the business-day shift. */
  dueOn: LocalDate;
}

/**
 * Occurrences within [rangeStart, rangeEndExclusive) by due date, each with
 * its scheduled date. Two scheduled dates may share a due date (a weekend
 * pair moved to Friday); they stay separate obligations. Store confirmations
 * by `scheduledOn`, never by `dueOn`: the due date moves when the holiday
 * calendar or the adjustment policy changes.
 */
export function occurrenceDetails(
  rule: RecurrenceRule,
  rangeStart: LocalDate,
  rangeEndExclusive: LocalDate,
  holidays?: ReadonlySet<LocalDate>,
): OccurrenceDetail[] {
  validateRule(rule);
  const result: OccurrenceDetail[] = [];
  // A previous-business-day shift can pull an occurrence up to
  // MAX_ADJUSTMENT_DAYS back into the range (e.g. a nine-day holiday).
  const hardStop = addDays(rangeEndExclusive, rule.adjust === 'previous_business_day' ? MAX_ADJUSTMENT_DAYS + 1 : 1);
  let index = 0;
  for (const raw of rawOccurrences(rule)) {
    if (index >= MAX_ITERATIONS) throw invalidRule('recurrence expansion exceeded the iteration limit');
    if (rule.count !== undefined && index >= rule.count) break;
    if (rule.until !== undefined && compareDates(raw, rule.until) > 0) break;
    if (compareDates(raw, hardStop) >= 0) break;
    index++;
    const adjusted = adjustBusinessDay(raw, rule.adjust, holidays);
    if (isWithin(adjusted, rangeStart, rangeEndExclusive)) result.push({ scheduledOn: raw, dueOn: adjusted });
  }
  return result.sort((a, b) => compareDates(a.dueOn, b.dueOn) || compareDates(a.scheduledOn, b.scheduledOn));
}

/** Due dates (after business-day adjustment) within [rangeStart, rangeEndExclusive). */
export function occurrences(
  rule: RecurrenceRule,
  rangeStart: LocalDate,
  rangeEndExclusive: LocalDate,
  holidays?: ReadonlySet<LocalDate>,
): LocalDate[] {
  return occurrenceDetails(rule, rangeStart, rangeEndExclusive, holidays).map((o) => o.dueOn);
}

/** First occurrence on or after `onOrAfter`, or null when the rule has ended. */
export function nextOccurrence(
  rule: RecurrenceRule,
  onOrAfter: LocalDate,
  holidays?: ReadonlySet<LocalDate>,
): LocalDate | null {
  validateRule(rule);
  let index = 0;
  for (const raw of rawOccurrences(rule)) {
    if (index >= MAX_ITERATIONS) throw invalidRule('recurrence expansion exceeded the iteration limit');
    if (rule.count !== undefined && index >= rule.count) return null;
    if (rule.until !== undefined && compareDates(raw, rule.until) > 0) return null;
    index++;
    const adjusted = adjustBusinessDay(raw, rule.adjust, holidays);
    if (compareDates(adjusted, onOrAfter) >= 0) return adjusted;
  }
  return null;
}
