import { describe, expect, it } from 'vitest';
import { buildCalendar, createInstallmentPlan, debtTotals, simulatePurchase, summarizeDebt, type Debt } from '../src';
import { homeScenario } from './fixtures';

describe('debts and receivables', () => {
  // Spec §11: lend 2.500 to a friend, promised back on January 30.
  const loan: Debt = { id: 'd1', direction: 'lent', principal: 250_000, currency: 'TRY', createdOn: '2026-12-03', dueOn: '2027-01-30', events: [] };

  it('starts open', () => {
    const s = summarizeDebt(loan, '2026-12-03');
    expect(s).toMatchObject({ status: 'open', outstanding: 250_000, nextDue: { dueOn: '2027-01-30', amount: 250_000 } });
  });

  it('partial repayment, overdue, extension and full repayment', () => {
    const partial = { ...loan, events: [{ type: 'payment' as const, date: '2026-12-20', amount: 100_000 }] };
    expect(summarizeDebt(partial, '2026-12-21')).toMatchObject({ status: 'partially_paid', outstanding: 150_000 });
    expect(summarizeDebt(partial, '2027-02-05')).toMatchObject({ status: 'overdue', overdueDays: 6 });
    const extended = { ...partial, events: [...partial.events, { type: 'extension' as const, date: '2027-01-28', newDueOn: '2027-02-28' }] };
    expect(summarizeDebt(extended, '2027-02-05')).toMatchObject({ status: 'partially_paid', effectiveDueOn: '2027-02-28' });
    const settled = { ...partial, events: [...partial.events, { type: 'payment' as const, date: '2027-01-29', amount: 150_000 }] };
    expect(summarizeDebt(settled, '2027-02-05')).toMatchObject({ status: 'settled', outstanding: 0 });
  });

  it('rejects repayments above the principal', () => {
    expect(() => summarizeDebt({ ...loan, events: [{ type: 'payment', date: '2026-12-20', amount: 300_000 }] }, '2026-12-21')).toThrow(/exceed/);
  });

  it('supports installment debts with FIFO repayment', () => {
    const plan = createInstallmentPlan(1_000_000, 3, '2027-01-31');
    expect(plan).toEqual([
      { dueOn: '2027-01-31', amount: 333_334 },
      { dueOn: '2027-02-28', amount: 333_333 },
      { dueOn: '2027-03-31', amount: 333_333 },
    ]);
    const debt: Debt = {
      id: 'd2', direction: 'borrowed', principal: 1_000_000, currency: 'TRY', createdOn: '2027-01-01', installments: plan,
      events: [{ type: 'payment', date: '2027-01-30', amount: 400_000 }],
    };
    const s = summarizeDebt(debt, '2027-03-01');
    expect(s.status).toBe('overdue');
    expect(s.overdueDays).toBe(1);
    expect(s.nextDue).toEqual({ dueOn: '2027-02-28', amount: 266_667 });
    expect(debtTotals([debt, loan], '2027-03-01', 'TRY')).toEqual({
      receivable: 250_000, payable: 600_000, overdueReceivable: 250_000, overduePayable: 600_000,
    });
  });
});

describe('purchase simulator', () => {
  it('shows the impact of a purchase without touching real records', () => {
    const input = homeScenario();
    const snapshot = JSON.stringify(input);
    const r = simulatePurchase(input, { amount: 800_000 });
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(r.deltaDailyAllowance).toBe(-38_333);
    expect(r.projectedEndBefore).toBe(-100_994);
    expect(r.deltaProjectedEnd).toBe(-800_000);
    expect(r.paceBefore).toBe('above');
    expect(r.paceAfter).toBe('exceeded');
    expect(r.overflowFromSavings).toBe(110_000);
    expect(r.essentialsCovered).toBe(true);
    expect(r.verdict).toBe('not_recommended');
  });

  it('a small purchase stays comfortable', () => {
    const r = simulatePurchase(homeScenario(), { amount: 50_000 });
    expect(r.deltaDailyAllowance).toBe(35_555 - 38_333);
    expect(r.overflowFromSavings).toBe(0);
    expect(r.verdict).toBe('comfortable');
  });

  it('reports goal delays when the purchase eats into savings', () => {
    const goals = [
      { id: 'emergency', target: 4_000_000, saved: 1_850_000, deadline: '2027-06-30', priority: 1 },
      { id: 'motorcycle', target: 12_000_000, saved: 3_200_000, deadline: '2028-06-30', priority: 2 },
    ];
    const r = simulatePurchase(homeScenario(), { amount: 800_000 }, { goals, monthlyCapacity: 500_000 });
    const moto = r.goalImpacts.find((g) => g.goalId === 'motorcycle');
    expect(moto?.delayDays).toBeGreaterThan(0);
    expect(r.goalImpacts.find((g) => g.goalId === 'emergency')?.delayDays).toBe(0);
  });

  it('spreads card installments into future obligations', () => {
    const r = simulatePurchase(homeScenario(), { amount: 1_200_000, method: 'card', installments: 6, cardPaymentDate: '2026-12-18' });
    expect(r.futureInstallments).toHaveLength(5);
    expect(r.futureInstallments[0]).toEqual({ dueOn: '2027-01-18', amount: 200_000 });
    expect(r.deltaProjectedEnd).toBe(-200_000);
  });
});

describe('financial calendar', () => {
  const days = buildCalendar({
    from: '2026-12-01',
    toExclusive: '2026-12-08',
    today: '2026-12-03',
    currentCash: 1_424_000,
    dailyDiscretionaryEstimate: 38_333,
    actual: [{ id: 'rent', date: '2026-12-01', label: 'Kira', cashEffect: -850_000 }],
    planned: [
      { id: 'aidat', date: '2026-12-05', kind: 'bill', label: 'Aidat', amount: 120_000, direction: 'out', certain: true },
      { id: 'loan', date: '2026-12-06', kind: 'receivable', label: 'Alacak', amount: 250_000, direction: 'in', certain: false },
    ],
  });
  const byDate = Object.fromEntries(days.map((d) => [d.date, d]));

  it('shows only actual data for past days', () => {
    expect(byDate['2026-12-01']).toMatchObject({ phase: 'past', actualNet: -850_000, projectedCashEnd: null });
  });

  it('projects future cash from certain items and daily spending', () => {
    expect(byDate['2026-12-03']?.projectedCashEnd).toBe(1_424_000);
    expect(byDate['2026-12-04']?.projectedCashEnd).toBe(1_385_667);
    expect(byDate['2026-12-05']).toMatchObject({ projectedOut: 120_000, projectedCashEnd: 1_227_334, markers: ['bill'] });
  });

  it('spreads an exact discretionary total without losing a kuruş', () => {
    const base = { from: '2026-12-01', currentCash: 100_000, dailyDiscretionaryEstimate: 0, actual: [], planned: [], discretionaryTotal: 10_001 };
    const spread = buildCalendar({ ...base, toExclusive: '2026-12-08', today: '2026-12-04' });
    expect(spread.at(-1)?.projectedCashEnd).toBe(100_000 - 10_001);
    expect(spread.find((d) => d.date === '2026-12-04')?.projectedCashEnd).toBe(100_000);
    // Last day of the range: what is left can only be spent today.
    expect(buildCalendar({ ...base, toExclusive: '2026-12-05', today: '2026-12-04' }).at(-1)?.projectedCashEnd).toBe(89_999);
    expect(() => buildCalendar({ ...base, toExclusive: '2026-12-05', today: '2026-12-04', discretionaryTotal: -1 })).toThrow();
  });

  it('never adds uncertain receivables to the projection', () => {
    expect(byDate['2026-12-06']).toMatchObject({ projectedIn: 0, projectedCashEnd: 1_189_001, markers: ['receivable'] });
  });
});
