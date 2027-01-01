import { describe, expect, it } from 'vitest';
import { cycleFor, evaluateCycle, renderInsightTr, type CycleInput } from '../src';
import { homeScenario } from './fixtures';

const cycle = { start: '2026-11-22', end: '2026-12-22', lengthDays: 30 };

/** Spec §9: income 30.000, essentials 12.000, savings 5.000 → pool 13.000. */
function specExample(overrides: Partial<CycleInput> = {}): CycleInput {
  return {
    cycle,
    today: cycle.start,
    currency: 'TRY',
    incomes: [{ id: 'salary', date: cycle.start, amount: 3_000_000, status: 'received' }],
    commitments: [{ id: 'fixed', dueDate: '2026-12-01', amount: 1_200_000, status: 'upcoming' }],
    savings: [{ goalId: 'goal', planned: 500_000, contributed: 0 }],
    spending: [],
    ...overrides,
  };
}

describe('spec §9 example', () => {
  it('pool 13.000 TL → initial daily allowance ≈ 433,33 TL', () => {
    const e = evaluateCycle(specExample());
    expect(e.plan.discretionaryPool).toBe(1_300_000);
    expect(e.allowance.dailyAllowance).toBe(43_333);
    expect(e.allowance.weeklyAllowance).toBe(43_333 * 7);
  });

  it('recalculates the remaining days after overspending (not income ÷ days)', () => {
    const e = evaluateCycle(specExample({
      today: '2026-12-02', // day 11, 20 days left including today
      spending: [{ date: '2026-11-30', amount: 600_000, categoryId: 'dining', spendingClass: 'discretionary' }],
    }));
    expect(e.allowance.remainingDays).toBe(20);
    expect(e.allowance.dailyAllowance).toBe(35_000); // (13.000 − 6.000) / 20
  });

  it('does not deduct a paid commitment twice', () => {
    const paidRent = specExample({
      today: '2026-12-02',
      commitments: [{ id: 'fixed', dueDate: '2026-12-01', amount: 1_200_000, status: 'paid' }],
      spending: [
        { date: '2026-11-30', amount: 600_000, categoryId: 'dining', spendingClass: 'discretionary' },
        { date: '2026-12-01', amount: 1_200_000, categoryId: 'rent', spendingClass: 'fixed', commitmentId: 'fixed' },
      ],
    });
    const e = evaluateCycle(paidRent);
    expect(e.plan.discretionaryPool).toBe(1_300_000);
    expect(e.breakdown.pacedThroughToday).toBe(600_000);
    expect(e.allowance.dailyAllowance).toBe(35_000);
  });

  it('a commitment paid above plan shrinks the pool by the difference only', () => {
    const e = evaluateCycle(specExample({
      commitments: [{ id: 'fixed', dueDate: '2026-11-22', amount: 1_200_000, status: 'paid' }],
      spending: [{ date: '2026-11-22', amount: 1_250_000, categoryId: 'rent', spendingClass: 'fixed', commitmentId: 'fixed' }],
    }));
    expect(e.plan.discretionaryPool).toBe(1_250_000);
  });

  it('a skipped commitment returns its money to the pool', () => {
    const e = evaluateCycle(specExample({ commitments: [{ id: 'fixed', dueDate: '2026-12-01', amount: 1_200_000, status: 'skipped' }] }));
    expect(e.plan.discretionaryPool).toBe(2_500_000);
  });

  it('savings contributions are not deducted twice; extra savings reduce the pool', () => {
    expect(evaluateCycle(specExample({ savings: [{ goalId: 'goal', planned: 500_000, contributed: 500_000 }] })).plan.discretionaryPool).toBe(1_300_000);
    expect(evaluateCycle(specExample({ savings: [{ goalId: 'goal', planned: 500_000, contributed: 600_000 }] })).plan.discretionaryPool).toBe(1_200_000);
  });
});

describe('special spending', () => {
  it('unplanned essentials reduce the budget but never count against the pace', () => {
    const e = evaluateCycle(specExample({
      today: '2026-12-01', // day 10
      spending: [
        { date: '2026-11-25', amount: 300_000, categoryId: 'health', spendingClass: 'variable', paceExempt: true },
        { date: '2026-11-26', amount: 300_000, categoryId: 'groceries', spendingClass: 'variable' },
      ],
    }));
    expect(e.breakdown.exemptThroughToday).toBe(300_000);
    expect(e.pace.effectivePool).toBe(1_000_000);
    expect(e.pace.expectedByNow).toBe(333_333);
    expect(e.pace.state).toBe('on_pace');
    expect(e.insights.map((i) => i.code)).toContain('spending.unplanned_essential');
  });

  it('unlinked spending in a fixed category is treated as an unplanned essential', () => {
    const e = evaluateCycle(specExample({
      spending: [{ date: cycle.start, amount: 50_000, categoryId: 'repair', spendingClass: 'fixed' }],
    }));
    expect(e.breakdown.exemptThroughToday).toBe(50_000);
    expect(e.breakdown.pacedThroughToday).toBe(0);
  });
});

describe('income types', () => {
  it('excludes estimated (irregular) income unless the user opts in', () => {
    const freelance = specExample({
      incomes: [
        { id: 'invoice-1', date: cycle.start, amount: 1_000_000, status: 'received' },
        { id: 'invoice-2', date: '2026-12-10', amount: 2_000_000, status: 'expected', certainty: 'estimated' },
      ],
      savings: [],
      commitments: [],
    });
    expect(evaluateCycle(freelance).plan.plannedIncome).toBe(1_000_000);
    expect(evaluateCycle({ ...freelance, includeEstimatedIncome: true }).plan.plannedIncome).toBe(3_000_000);
  });

  it('counts confirmed expected income in the plan', () => {
    const e = evaluateCycle(specExample({ incomes: [{ id: 'salary', date: '2026-12-01', amount: 3_000_000, status: 'expected' }] }));
    expect(e.plan.expectedIncomeRemaining).toBe(3_000_000);
    expect(e.plan.discretionaryPool).toBe(1_300_000);
  });
});

describe('cash check', () => {
  it('limits the allowance when real cash cannot fund the plan', () => {
    const e = evaluateCycle(specExample({ spendableCash: 2_000_000 }));
    // 20.000 cash − 12.000 bills − 5.000 savings = 3.000 → 100 TL/day
    expect(e.allowance.limitedBy).toBe('cash');
    expect(e.allowance.dailyAllowance).toBe(10_000);
    expect(e.insights.map((i) => i.code)).toContain('plan.cash_limited');
  });

  it('handles a negative balance without negative allowances', () => {
    const e = evaluateCycle(specExample({ spendableCash: -50_000 }));
    expect(e.allowance.dailyAllowance).toBe(0);
    expect(e.allowance.limitedBy).toBe('cash');
  });

  it('flags a deficit plan first', () => {
    const e = evaluateCycle(specExample({ incomes: [{ id: 's', date: cycle.start, amount: 1_000_000, status: 'received' }], savings: [] }));
    expect(e.plan.isDeficit).toBe(true);
    expect(e.allowance.dailyAllowance).toBe(0);
    expect(e.insights[0]?.code).toBe('plan.deficit');
  });
});

describe('cycle lengths', () => {
  it('uses the real number of days in February', () => {
    const feb = cycleFor({ type: 'monthly', payday: 1 }, '2027-02-01');
    const e = evaluateCycle(specExample({
      cycle: feb, today: feb.start,
      incomes: [{ id: 's', date: feb.start, amount: 3_000_000, status: 'received' }],
      commitments: [{ id: 'fixed', dueDate: '2027-02-05', amount: 1_200_000, status: 'upcoming' }],
    }));
    expect(e.allowance.dailyAllowance).toBe(46_428); // 13.000 / 28
  });

  it('rejects a "today" outside the cycle', () => {
    expect(() => evaluateCycle(specExample({ today: '2026-12-22' }))).toThrow(/outside the cycle/);
  });
});

describe('home scenario (used by the prototypes)', () => {
  const e = evaluateCycle(homeScenario());

  it('builds the plan', () => {
    expect(e.plan).toMatchObject({
      plannedIncome: 3_000_000, commitmentsTotal: 1_200_000, commitmentsPaid: 890_000, commitmentsRemainingCash: 310_000,
      savingsReserved: 500_000, savingsRemaining: 300_000, discretionaryPool: 1_300_000, isDeficit: false,
    });
  });

  it('computes today\'s allowance', () => {
    expect(e.breakdown).toMatchObject({ pacedThroughToday: 610_000, spentBeforeToday: 592_000, spentToday: 18_000, linkedToCommitments: 890_000 });
    expect(e.allowance).toMatchObject({
      remainingDays: 19, dailyAllowance: 37_263, leftToday: 19_263, dailyFromTomorrow: 38_333,
      limitedBy: 'plan', cashCapacityAfterToday: 814_000, funMoney: 172_500,
    });
  });

  it('measures the pace', () => {
    expect(e.pace).toMatchObject({
      state: 'above', expectedByNow: 520_000, actual: 610_000, deviation: 90_000, originalDaily: 43_333,
      recoveryDaily: 38_333, projectedAtCurrentRate: 1_525_000, projectedOvershoot: 225_000,
    });
  });

  it('projects the end of the cycle without counting receivables', () => {
    expect(e.projection).toMatchObject({
      actualCash: 1_424_000, atPlan: 124_000, atCurrentPace: -100_994, receivablesExpected: 250_000, ifReceivablesCollected: 149_006,
    });
  });

  it('reports category budgets and renders Turkish insights', () => {
    expect(e.categories.find((c) => c.categoryId === 'dining')?.state).toBe('warning');
    expect(e.insights[0]?.code).toBe('pace.above');
    expect(renderInsightTr(e.insights[0]!, 'TRY')).toBe('Tempon biraz hızlandı. Yarından itibaren günlük ₺383,33 ile planında kalırsın.');
    const dining = e.insights.find((i) => i.code === 'category.warning')!;
    expect(renderInsightTr(dining, 'TRY', { dining: 'Yeme-içme' })).toBe('Yeme-içme: bütçenin %91 kısmı kullanıldı. Kalan: ₺95.');
  });
});
