import { EngineError } from './errors';

/**
 * Calendar date without time or timezone, "YYYY-MM-DD", already resolved in
 * the user's timezone (default Europe/Istanbul) by the caller. All arithmetic
 * goes through epoch-day integers, so DST and device timezones never matter.
 */
export type LocalDate = string;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

function invalid(value: unknown): EngineError {
  return new EngineError('INVALID_DATE', `Invalid date: ${String(value)}`, { value });
}

export function makeDate(year: number, month: number, day: number): LocalDate {
  if (
    !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
    year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)
  ) {
    throw invalid(`${year}-${month}-${day}`);
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseLocalDate(value: LocalDate): DateParts {
  const match = ISO_DATE.exec(value);
  if (!match) throw invalid(value);
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  makeDate(parts.year, parts.month, parts.day); // validates ranges
  return parts;
}

export function toEpochDay(value: LocalDate): number {
  const { year, month, day } = parseLocalDate(value);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

export function fromEpochDay(epochDay: number): LocalDate {
  if (!Number.isInteger(epochDay)) throw invalid(epochDay);
  const d = new Date(epochDay * MS_PER_DAY);
  return makeDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(value: LocalDate, days: number): LocalDate {
  return fromEpochDay(toEpochDay(value) + days);
}

/** Number of days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: LocalDate, to: LocalDate): number {
  return toEpochDay(to) - toEpochDay(from);
}

export function compareDates(a: LocalDate, b: LocalDate): -1 | 0 | 1 {
  const diff = toEpochDay(a) - toEpochDay(b);
  return diff < 0 ? -1 : diff > 0 ? 1 : 0;
}

export function minDate(a: LocalDate, b: LocalDate): LocalDate {
  return compareDates(a, b) <= 0 ? a : b;
}

export function maxDate(a: LocalDate, b: LocalDate): LocalDate {
  return compareDates(a, b) >= 0 ? a : b;
}

/** start <= value < endExclusive */
export function isWithin(value: LocalDate, start: LocalDate, endExclusive: LocalDate): boolean {
  return compareDates(value, start) >= 0 && compareDates(value, endExclusive) < 0;
}

/** 0 = Monday … 6 = Sunday (weeks start on Monday in Türkiye). */
export function weekday(value: LocalDate): number {
  return (new Date(toEpochDay(value) * MS_PER_DAY).getUTCDay() + 6) % 7;
}

export function isWeekend(value: LocalDate): boolean {
  return weekday(value) >= 5;
}

export function startOfWeek(value: LocalDate): LocalDate {
  return addDays(value, -weekday(value));
}

/** Clamps a day-of-month into the month (31 → 28/29/30). */
export function clampDay(year: number, month: number, day: number | 'last'): LocalDate {
  const dim = daysInMonth(year, month);
  return makeDate(year, month, day === 'last' ? dim : Math.min(day, dim));
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

/** Adds months keeping the day, clamped to the target month's length. */
export function addMonthsClamped(value: LocalDate, delta: number, day?: number | 'last'): LocalDate {
  const parts = parseLocalDate(value);
  const target = addMonths(parts.year, parts.month, delta);
  return clampDay(target.year, target.month, day ?? parts.day);
}

export function eachDay(start: LocalDate, endExclusive: LocalDate): LocalDate[] {
  const days: LocalDate[] = [];
  const from = toEpochDay(start);
  const to = toEpochDay(endExclusive);
  for (let d = from; d < to; d++) days.push(fromEpochDay(d));
  return days;
}
