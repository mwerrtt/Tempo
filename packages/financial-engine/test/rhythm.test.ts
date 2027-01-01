import { describe, expect, it } from 'vitest';
import { dailyRhythm, evaluateCycle, sumMinor, weekdayAverages, type CycleInput } from '../src';
import { homeScenario } from './fixtures';

const rhythm = (input: CycleInput) => {
  const e = evaluateCycle(input);
  return { e, r: dailyRhythm(input, e) };
};
const totals = (r: ReturnType<typeof dailyRhythm>) => ({
  judged: sumMinor(r.days.map((d) => d.judged ?? 0)),
  exempt: sumMinor(r.days.map((d) => d.exempt ?? 0)),
  plan: sumMinor(r.days.map((d) => d.plan)),
});

describe('dailyRhythm (day bars)', () => {
  it('adds up to the evaluation it is drawn next to', () => {
    const { e, r } = rhythm(homeScenario());
    expect(r.days).toHaveLength(30);
    expect(totals(r)).toEqual({ judged: e.breakdown.pacedThroughToday, exempt: e.breakdown.exemptThroughToday, plan: e.pace.effectivePool });
    expect(sumMinor(r.days.filter((d) => d.phase !== 'future').map((d) => d.plan))).toBe(e.pace.expectedByNow);
  });

  it('today: limit minus the bar is the headline figure', () => {
    const { e, r } = rhythm(homeScenario());
    const today = r.days.find((d) => d.phase === 'today')!;
    expect(today).toMatchObject({ date: '2026-12-03', day: 12, judged: 18_000, exempt: 0 });
    expect(r.todayLimit - today.judged! - today.exempt!).toBe(e.allowance.leftToday);
    expect(r.fromTomorrow).toBe(e.allowance.dailyFromTomorrow);
  });

  it('places each record on its own day and leaves planned bills out', () => {
    const { r } = rhythm(homeScenario());
    const by = Object.fromEntries(r.days.map((d) => [d.date, d]));
    expect(by['2026-11-23']?.judged).toBe(145_000);
    expect(by['2026-11-25']?.judged).toBe(0); // phone bill is linked to a commitment
    expect(by['2026-12-01']?.judged).toBe(165_000); // rent is linked, shopping is not
    expect(r.days.filter((d) => d.phase === 'future').every((d) => d.judged === null && d.exempt === null)).toBe(true);
    expect(r.max).toBeGreaterThanOrEqual(165_000);
  });

  it('keeps exempt spending apart from judged spending', () => {
    const base = homeScenario();
    const { e, r } = rhythm({
      ...base,
      spending: [...base.spending, { date: '2026-12-03', amount: 30_000, categoryId: 'health', spendingClass: 'variable', paceExempt: true }],
    });
    const today = r.days[11]!;
    expect(today).toMatchObject({ judged: 18_000, exempt: 30_000 });
    expect(r.todayLimit - 48_000).toBe(e.allowance.leftToday);
    expect(totals(r).plan).toBe(e.pace.effectivePool);
  });

  it('follows dayWeights and still sums to the pool', () => {
    const weights = Array.from({ length: 30 }, (_, i) => (i % 7 >= 5 ? 2 : 1));
    const { e, r } = rhythm({ ...homeScenario(), dayWeights: weights });
    expect(totals(r).plan).toBe(e.pace.effectivePool);
    expect(r.days[5]!.plan).toBeGreaterThan(r.days[4]!.plan);
  });

  it('works without a cash figure and with a deficit plan', () => {
    const { spendableCash: _cash, ...noCash } = homeScenario();
    expect(rhythm(noCash).r.days[11]!.judged).toBe(18_000);
    const { r } = rhythm({ ...noCash, incomes: [] });
    expect(r.todayLimit).toBe(0);
    expect(r.days.every((d) => d.plan === 0)).toBe(true);
  });

  it('a refund larger than the day keeps its sign; the scale never drops below zero', () => {
    const base = homeScenario();
    const { r } = rhythm({
      ...base,
      spending: [...base.spending, { date: '2026-12-03', amount: -50_000, categoryId: 'shopping', spendingClass: 'discretionary' }],
    });
    expect(r.days[11]!.judged).toBe(-32_000);
    expect(r.max).toBeGreaterThan(0);
  });
});

describe('weekdayAverages', () => {
  it('averages over every recorded weekday, empty days included', () => {
    // 22 Nov 2026 is a Sunday; days 1–12 hold Sunday to Thursday twice, Friday and Saturday once.
    const { r } = rhythm(homeScenario());
    const averages = weekdayAverages(r);
    expect(averages.map((a) => a.days)).toEqual([2, 2, 2, 2, 1, 1, 2]);
    // Mondays: 23 Nov 1.450,00 and 30 Nov.
    const monday = r.days.filter((d) => d.date === '2026-11-23' || d.date === '2026-11-30').map((d) => d.judged!);
    expect(averages[0]!.average).toBe(Math.round(sumMinor(monday) / 2));
    const { e } = rhythm(homeScenario());
    const rebuilt = averages.reduce((sum, a) => sum + a.average! * a.days, 0);
    expect(Math.abs(rebuilt - e.breakdown.pacedThroughToday)).toBeLessThanOrEqual(7);
  });

  it('has no average for weekdays that have not happened yet', () => {
    const base = homeScenario();
    const { r } = rhythm({ ...base, today: '2026-11-23', spending: base.spending.filter((s) => s.date <= '2026-11-23') });
    expect(weekdayAverages(r).map((a) => a.average === null)).toEqual([false, true, true, true, true, true, false]);
  });
});
