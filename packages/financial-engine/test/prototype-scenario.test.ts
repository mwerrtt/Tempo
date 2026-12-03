import { describe, expect, it } from 'vitest';
import {
  buildCalendar, evaluateCycle, evaluateGoals, groupBalances, groupBudgetStatus, simplifyDebts, simulatePurchase,
} from '../src';
import { homeScenario, prototypeGoals, prototypePlannedItems, tripExpenses, tripMembers } from './fixtures';

/**
 * Every number drawn in the design prototypes (design/DESIGN_DIRECTIONS.md)
 * comes from these synthetic scenarios. If the engine changes, this test
 * fails and the prototypes must be updated with it.
 */
describe('design prototype figures', () => {
  const input = homeScenario();
  const e = evaluateCycle(input);

  it('home: daily allowance, pace and cycle-end projection', () => {
    expect(e.allowance).toMatchObject({ dailyAllowance: 37_263, leftToday: 19_263, dailyFromTomorrow: 38_333, remainingDays: 19 });
    expect(e.pace).toMatchObject({ state: 'above', expectedByNow: 520_000, actual: 610_000, originalDaily: 43_333 });
    expect(e.projection).toMatchObject({ atPlan: 124_000, atCurrentPace: -100_994, receivablesExpected: 250_000 });
    expect(e.categories.find((c) => c.categoryId === 'dining')).toMatchObject({ spent: 90_500, remaining: 9_500, state: 'warning' });
  });

  it('quick add: preview of a 150 TL dining expense', () => {
    const sim = simulatePurchase(input, { amount: 15_000, categoryId: 'dining', spendingClass: 'discretionary' });
    expect(sim.after.allowance.leftToday).toBe(4_263);
    expect(sim.after.allowance.dailyFromTomorrow).toBe(37_500);
    expect(sim.deltaDailyAllowance).toBe(-833);
    expect(sim.after.categories.find((c) => c.categoryId === 'dining')).toMatchObject({ remaining: -5_500, state: 'exceeded' });
  });

  it('group: trip balances and the simplified settle-up plan', () => {
    const members = [...tripMembers];
    const balances = groupBalances(tripExpenses(), [], 'TRY', members);
    expect([...balances]).toEqual([['me', 628_416], ['m2', -192_583], ['m3', -77_250], ['m4', -358_583]]);
    expect(simplifyDebts(balances, members)).toEqual([
      { from: 'm4', to: 'me', amount: 358_583 },
      { from: 'm2', to: 'me', amount: 192_583 },
      { from: 'm3', to: 'me', amount: 77_250 },
    ]);
    const budget = groupBudgetStatus(tripExpenses(), 'TRY', members, 2_000_000);
    expect(budget).toMatchObject({ spent: 1_867_000, remaining: 133_000 });
    expect(budget.perMember.get('me')?.consumed).toBe(476_584);
  });

  it('goals: emergency fund on track, motorcycle at risk', () => {
    const s = evaluateGoals(prototypeGoals(), 500_000, input.today);
    const [emergency, motorcycle] = s.goals;
    expect(emergency).toMatchObject({ goalId: 'emergency', allocatedMonthly: 262_136, status: 'on_track', projectedCompletion: '2027-06-30' });
    expect(motorcycle).toMatchObject({ goalId: 'motorcycle', allocatedMonthly: 237_864, status: 'at_risk', projectedCompletion: '2028-05-24', delayDays: 84 });
    expect(motorcycle?.requirement.perMonth).toBe(281_575);
    expect(motorcycle?.suggestion?.extraMonthlyNeeded).toBe(43_711);
  });

  it('calendar: projected cash reaches the plan figure on the last cycle day', () => {
    const actual = input.spending.map((s, i) => ({ id: `s${i}`, date: s.date, label: s.categoryId, cashEffect: -s.amount }));
    const days = buildCalendar({
      from: '2026-12-01', toExclusive: '2027-01-01', today: input.today, currentCash: input.spendableCash!,
      actual, planned: prototypePlannedItems(), dailyDiscretionaryEstimate: e.allowance.dailyFromTomorrow,
    });
    const byDate = Object.fromEntries(days.map((d) => [d.date, d]));
    expect(byDate['2026-12-01']?.actualNet).toBe(-1_015_000);
    expect(byDate['2026-12-03']?.projectedCashEnd).toBe(1_424_000);
    expect(byDate['2026-12-05']?.projectedCashEnd).toBe(1_227_334);
    expect(byDate['2026-12-08']?.projectedCashEnd).toBe(1_047_335);
    expect(byDate['2026-12-15']?.projectedCashEnd).toBe(554_004);
    // Receivables are shown but never projected.
    expect(byDate['2026-12-18']?.projectedIn).toBe(0);
    expect(byDate['2026-12-21']?.projectedCashEnd).toBe(124_006);
    expect(byDate['2026-12-22']?.markers).toEqual(['payday']);
  });
});
