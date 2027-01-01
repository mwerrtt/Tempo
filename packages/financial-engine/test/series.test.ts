import { describe, expect, it } from 'vitest';
import { cycleSeries, evaluateCycle, type CycleInput } from '../src';
import { homeScenario } from './fixtures';

const series = (input: CycleInput) => {
  const s = cycleSeries(input, evaluateCycle(input));
  if (!s) throw new Error('series expected');
  return s;
};

describe('cycleSeries (Today chart)', () => {
  it('meets every headline figure exactly: today, plan end, pace end, expected-by-now', () => {
    const input = homeScenario();
    const e = evaluateCycle(input);
    const s = series(input);
    expect(s.points).toHaveLength(30);
    const today = s.points.find((p) => p.phase === 'today')!;
    expect(today.day).toBe(12);
    expect(today.date).toBe('2026-12-03');
    // Free cash now = projection base = allowance cash capacity.
    expect(today.actual).toBe(e.allowance.cashCapacityAfterToday);
    expect(today.actual).toBe(814_000);
    expect(today.pace).toBe(today.actual);
    // Plan line passes through the pace indicator's expected spending today.
    expect(s.opening - today.plan).toBe(e.pace.expectedByNow);
    expect(s.planEnd).toBe(e.projection!.atPlan);
    expect(s.paceEnd).toBe(e.projection!.atCurrentPace);
    expect(s.points.at(-1)).toMatchObject({ date: '2026-12-21', plan: 124_000, pace: -100_994, actual: null });
  });

  it('replays recorded spending backwards; commitment payments do not move the line', () => {
    const s = series(homeScenario());
    const byDate = Object.fromEntries(s.points.map((p) => [p.date, p]));
    expect(s.opening).toBe(1_424_000);
    expect(byDate['2026-11-22']?.actual).toBe(1_424_000);
    expect(byDate['2026-11-23']?.actual).toBe(1_279_000); // groceries 1.450
    expect(byDate['2026-11-25']?.actual).toBe(1_279_000); // phone bill is linked → reserved
    expect(byDate['2026-12-01']?.actual).toBe(912_000); // rent linked, shopping 1.650 judged
    expect(byDate['2026-12-02']?.actual).toBe(832_000);
    expect(byDate['2026-12-03']?.actual).toBe(814_000);
    // Lines are separate: no actual in the future, no pace before today.
    expect(s.points.filter((p) => p.phase === 'future').every((p) => p.actual === null)).toBe(true);
    expect(s.points.filter((p) => p.phase === 'past').every((p) => p.pace === null)).toBe(true);
  });

  it('pace line is linear only because the engine model is a constant daily average', () => {
    const input = homeScenario();
    const e = evaluateCycle(input);
    const s = series(input);
    const future = s.points.filter((p) => p.pace !== null);
    for (let i = 1; i < future.length; i += 1) {
      expect(future[i - 1]!.pace! - future[i]!.pace!).toBe(e.projection!.averageDailySpend);
    }
    // Crosses zero before the cycle ends: the chart must label negatives.
    expect(s.min).toBe(-100_994);
    expect(future.find((p) => p.pace! < 0)?.date).toBe('2026-12-20');
  });

  it('plan line follows dayWeights exactly like the pace indicator', () => {
    const input = homeScenario();
    // Heavier weekends: Saturdays and Sundays weigh 2.
    input.dayWeights = Array.from({ length: 30 }, (_, i) => ([0, 6].includes(new Date(Date.UTC(2026, 10, 22 + i)).getUTCDay()) ? 2 : 1));
    const e = evaluateCycle(input);
    const s = series(input);
    const today = s.points.find((p) => p.phase === 'today')!;
    expect(s.opening - today.plan).toBe(e.pace.expectedByNow);
    expect(s.planEnd).toBe(e.projection!.atPlan);
    const plain = series(homeScenario());
    expect(today.plan).not.toBe(plain.points[11]!.plan);
  });

  it('exempt spending lowers plan and actual from the day it happened, and the plan still ends at atPlan', () => {
    const input = homeScenario();
    input.spending = [...input.spending, { date: '2026-11-28', amount: 70_000, categoryId: 'health', spendingClass: 'variable', paceExempt: true }];
    input.spendableCash = input.spendableCash! - 70_000;
    const e = evaluateCycle(input);
    const s = series(input);
    expect(e.breakdown.exemptThroughToday).toBe(70_000);
    const before = s.points.find((p) => p.date === '2026-11-27')!;
    const after = s.points.find((p) => p.date === '2026-11-28')!;
    expect(before.actual! - after.actual!).toBe(70_000);
    expect(before.plan - after.plan).toBeGreaterThan(70_000);
    expect(s.planEnd).toBe(e.projection!.atPlan);
    expect(s.paceEnd).toBe(e.projection!.atCurrentPace);
  });

  it('returns null without a spendable cash figure', () => {
    const input = homeScenario();
    delete input.spendableCash;
    expect(cycleSeries(input, evaluateCycle(input))).toBeNull();
  });

  it('first day of a cycle: one actual point, the rest projected', () => {
    const input = homeScenario();
    input.today = '2026-11-22';
    input.spending = input.spending.filter((x) => x.date === '2026-11-22');
    input.commitments = input.commitments.map((c) => ({ ...c, status: 'upcoming' as const }));
    input.savings = input.savings.map((x) => ({ ...x, contributed: 0 }));
    input.spendableCash = 3_124_000;
    const s = series(input);
    expect(s.points.filter((p) => p.actual !== null)).toHaveLength(1);
    expect(s.points[0]).toMatchObject({ phase: 'today', actual: s.opening });
    expect(s.planEnd).toBe(evaluateCycle(input).projection!.atPlan);
  });
});
