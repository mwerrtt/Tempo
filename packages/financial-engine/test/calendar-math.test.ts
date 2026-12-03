import { describe, expect, it } from 'vitest';
import {
  EngineError, addDays, addMonthsClamped, adjustBusinessDay, cycleFor, dayOfCycle, daysInMonth, daysRemaining,
  diffDays, isLeapYear, nextOccurrence, occurrences, previousCycle, weekday, nextCycle,
} from '../src';

describe('dates', () => {
  it('handles leap years and month lengths', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
  });

  it('does arithmetic across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(diffDays('2026-12-03', '2027-01-30')).toBe(58);
    expect(addMonthsClamped('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsClamped('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonthsClamped('2027-01-15', -1)).toBe('2026-12-15');
  });

  it('uses Monday as the first weekday', () => {
    expect(weekday('2026-12-03')).toBe(3); // Thursday
    expect(weekday('2026-11-22')).toBe(6); // Sunday
  });

  it('rejects invalid dates', () => {
    expect(() => addDays('2027-02-29', 1)).toThrow(EngineError);
    expect(() => addDays('03.12.2026', 1)).toThrow(EngineError);
  });
});

describe('recurrence', () => {
  it('clamps monthly day 31 to short months', () => {
    expect(occurrences({ freq: 'monthly', start: '2027-01-31' }, '2027-01-01', '2027-05-01')).toEqual([
      '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30',
    ]);
  });

  it('handles yearly Feb 29', () => {
    expect(occurrences({ freq: 'yearly', start: '2024-02-29' }, '2024-01-01', '2029-01-01')).toEqual([
      '2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29',
    ]);
  });

  it('expands weekly rules on chosen weekdays', () => {
    expect(occurrences({ freq: 'weekly', start: '2026-12-01', weekdays: [0, 3] }, '2026-12-01', '2026-12-15')).toEqual([
      '2026-12-03', '2026-12-07', '2026-12-10', '2026-12-14',
    ]);
  });

  it('respects interval, count and until', () => {
    expect(occurrences({ freq: 'daily', start: '2026-12-01', interval: 2, count: 3 }, '2026-12-01', '2027-01-01')).toEqual([
      '2026-12-01', '2026-12-03', '2026-12-05',
    ]);
    expect(occurrences({ freq: 'monthly', start: '2026-12-10', until: '2027-02-10' }, '2026-01-01', '2028-01-01')).toHaveLength(3);
    expect(occurrences({ freq: 'monthly', start: '2026-01-15', interval: 3 }, '2026-01-01', '2027-01-01')).toEqual([
      '2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15',
    ]);
  });

  it('shifts weekend dates to business days', () => {
    expect(adjustBusinessDay('2026-11-22', 'previous_business_day')).toBe('2026-11-20');
    expect(adjustBusinessDay('2026-11-22', 'next_business_day')).toBe('2026-11-23');
    expect(adjustBusinessDay('2026-11-23', 'next_business_day', new Set(['2026-11-23']))).toBe('2026-11-24');
    expect(occurrences({ freq: 'monthly', start: '2026-11-22', adjust: 'previous_business_day' }, '2026-11-01', '2026-12-01')).toEqual([
      '2026-11-20',
    ]);
  });

  it('finds the next occurrence', () => {
    expect(nextOccurrence({ freq: 'monthly', start: '2026-01-05' }, '2026-12-06')).toBe('2027-01-05');
    expect(nextOccurrence({ freq: 'monthly', start: '2026-01-05', count: 2 }, '2026-12-06')).toBeNull();
  });

  it('validates rules', () => {
    expect(() => occurrences({ freq: 'daily', start: '2026-01-01', interval: 0 }, '2026-01-01', '2026-02-01')).toThrow(EngineError);
    expect(() => occurrences({ freq: 'monthly', start: '2026-01-01', dayOfMonth: 32 }, '2026-01-01', '2026-02-01')).toThrow(EngineError);
  });
});

describe('budget cycles', () => {
  it('runs payday to payday', () => {
    const cycle = cycleFor({ type: 'monthly', payday: 22 }, '2026-12-03');
    expect(cycle).toEqual({ start: '2026-11-22', end: '2026-12-22', lengthDays: 30 });
    expect(dayOfCycle(cycle, '2026-12-03')).toBe(12);
    expect(daysRemaining(cycle, '2026-12-03')).toBe(19);
  });

  it('clamps payday 31 in February (28 and 31 day cycles)', () => {
    expect(cycleFor({ type: 'monthly', payday: 31 }, '2027-02-15')).toEqual({ start: '2027-01-31', end: '2027-02-28', lengthDays: 28 });
    expect(cycleFor({ type: 'monthly', payday: 31 }, '2027-02-28')).toEqual({ start: '2027-02-28', end: '2027-03-31', lengthDays: 31 });
  });

  it('supports calendar months, leap years and year transitions', () => {
    expect(cycleFor({ type: 'monthly', payday: 1 }, '2028-02-10').lengthDays).toBe(29);
    const yearEnd = cycleFor({ type: 'monthly', payday: 15 }, '2027-01-03');
    expect(yearEnd).toEqual({ start: '2026-12-15', end: '2027-01-15', lengthDays: 31 });
    expect(nextCycle({ type: 'monthly', payday: 15 }, yearEnd).start).toBe('2027-01-15');
    expect(previousCycle({ type: 'monthly', payday: 15 }, yearEnd).start).toBe('2026-11-15');
  });

  it('moves a weekend payday to the previous business day', () => {
    expect(cycleFor({ type: 'monthly', payday: 22, adjust: 'previous_business_day' }, '2026-11-21')).toEqual({
      start: '2026-11-20', end: '2026-12-22', lengthDays: 32,
    });
  });

  it('supports fixed-length cycles for weekly/biweekly earners', () => {
    expect(cycleFor({ type: 'fixed_length', anchor: '2026-11-02', lengthDays: 14 }, '2026-12-03')).toEqual({
      start: '2026-11-30', end: '2026-12-14', lengthDays: 14,
    });
  });
});
