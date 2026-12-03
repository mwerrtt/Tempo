import {
  addDays, addMonths, clampDay, compareDates, diffDays, isWithin, parseLocalDate,
  type LocalDate,
} from './date';
import { EngineError } from './errors';
import { adjustBusinessDay, type BusinessDayAdjustment } from './recurrence';

/**
 * A budget cycle ("dönem") runs from one payday to the next, not necessarily
 * the calendar month. payday = 1 gives calendar months. fixed_length supports
 * weekly/biweekly earners and people without a regular income.
 */
export type CycleConfig =
  | { type: 'monthly'; payday: number; adjust?: BusinessDayAdjustment }
  | { type: 'fixed_length'; anchor: LocalDate; lengthDays: number };

export interface Cycle {
  start: LocalDate;
  /** Exclusive. */
  end: LocalDate;
  lengthDays: number;
}

export function cycleFor(config: CycleConfig, date: LocalDate, holidays?: ReadonlySet<LocalDate>): Cycle {
  if (config.type === 'fixed_length') {
    const len = config.lengthDays;
    if (!Number.isInteger(len) || len < 1) throw new EngineError('INVALID_INPUT', 'lengthDays must be >= 1');
    const k = Math.floor(diffDays(config.anchor, date) / len);
    const start = addDays(config.anchor, k * len);
    return { start, end: addDays(start, len), lengthDays: len };
  }
  if (!Number.isInteger(config.payday) || config.payday < 1 || config.payday > 31) {
    throw new EngineError('INVALID_INPUT', `payday must be 1..31, got ${config.payday}`);
  }
  const parts = parseLocalDate(date);
  const paydays: LocalDate[] = [];
  for (let offset = -2; offset <= 2; offset++) {
    const ym = addMonths(parts.year, parts.month, offset);
    paydays.push(adjustBusinessDay(clampDay(ym.year, ym.month, config.payday), config.adjust ?? 'none', holidays));
  }
  for (let i = 0; i < paydays.length - 1; i++) {
    const start = paydays[i];
    const end = paydays[i + 1];
    if (start !== undefined && end !== undefined && compareDates(start, date) <= 0 && compareDates(date, end) < 0) {
      return { start, end, lengthDays: diffDays(start, end) };
    }
  }
  throw new EngineError('INVALID_INPUT', `could not resolve a cycle for ${date}`);
}

export function nextCycle(config: CycleConfig, cycle: Cycle, holidays?: ReadonlySet<LocalDate>): Cycle {
  return cycleFor(config, cycle.end, holidays);
}

export function previousCycle(config: CycleConfig, cycle: Cycle, holidays?: ReadonlySet<LocalDate>): Cycle {
  return cycleFor(config, addDays(cycle.start, -1), holidays);
}

/** 1-based day number of `date` inside the cycle. */
export function dayOfCycle(cycle: Cycle, date: LocalDate): number {
  assertInCycle(cycle, date);
  return diffDays(cycle.start, date) + 1;
}

/** Days from `date` (inclusive) to the end of the cycle. */
export function daysRemaining(cycle: Cycle, date: LocalDate): number {
  assertInCycle(cycle, date);
  return diffDays(date, cycle.end);
}

export function assertInCycle(cycle: Cycle, date: LocalDate): void {
  if (!isWithin(date, cycle.start, cycle.end)) {
    throw new EngineError('INVALID_INPUT', `${date} is outside the cycle ${cycle.start}..${cycle.end}`);
  }
}
