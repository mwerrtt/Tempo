import { describe, expect, it } from 'vitest';
import { availableToSpend, checkEarmarks, evaluateGoals, goalRequirement } from '../src';

describe('goal requirements', () => {
  it('computes daily/weekly/monthly needs rounded up', () => {
    const r = goalRequirement({ id: 'g', target: 1_500_000, saved: 300_000, deadline: '2028-01-01', priority: 1 }, '2027-01-01');
    expect(r.daysLeft).toBe(365);
    expect(r.perDay).toBe(3_288);
    expect(r.perWeek).toBe(23_014);
    expect(r.perMonth).toBe(100_067);
  });

  it('handles complete, overdue and open-ended goals', () => {
    expect(goalRequirement({ id: 'g', target: 100, saved: 100, priority: 1 }, '2027-01-01').isComplete).toBe(true);
    const overdue = goalRequirement({ id: 'g', target: 1_000, saved: 0, deadline: '2026-12-01', priority: 1 }, '2027-01-01');
    expect(overdue.isOverdue).toBe(true);
    expect(overdue.perMonth).toBe(1_000);
    expect(goalRequirement({ id: 'g', target: 1_000, saved: 0, priority: 1 }, '2027-01-01').perMonth).toBe(0);
  });

  it('never asks for more than the remainder within the last month', () => {
    const r = goalRequirement({ id: 'g', target: 100_000, saved: 0, deadline: '2027-01-11', priority: 1 }, '2027-01-01');
    expect(r.perMonth).toBe(100_000);
  });
});

describe('multiple goals', () => {
  const today = '2027-01-01';
  const goals = [
    { id: 'emergency', target: 4_000_000, saved: 1_000_000, deadline: '2028-01-01', priority: 1 },
    { id: 'motorcycle', target: 12_000_000, saved: 3_200_000, deadline: '2028-01-01', priority: 2 },
    { id: 'holiday', target: 2_500_000, saved: 0, priority: 3, plannedMonthly: 50_000 },
  ];

  it('allocates capacity by priority and reports the shortfall', () => {
    const s = evaluateGoals(goals, 300_000, today);
    const byId = Object.fromEntries(s.goals.map((g) => [g.goalId, g]));
    expect(byId.emergency?.allocatedMonthly).toBe(250_167);
    expect(byId.emergency?.status).toBe('on_track');
    expect(byId.emergency?.delayDays).toBe(0);
    expect(byId.motorcycle?.allocatedMonthly).toBe(49_833);
    expect(byId.motorcycle?.status).toBe('off_track');
    expect(byId.motorcycle?.delayDays).toBeGreaterThan(0);
    expect(byId.motorcycle?.suggestion?.extraMonthlyNeeded).toBe(683_988);
    expect(byId.holiday?.allocatedMonthly).toBe(0);
    expect(byId.holiday?.status).toBe('unscheduled');
    expect(s.totalRequiredMonthly).toBe(983_988);
    expect(s.shortfall).toBe(683_988);
    expect(s.feasible).toBe(false);
  });

  it('never allocates the same capacity to two goals', () => {
    const s = evaluateGoals(goals, 300_000, today);
    const allocated = s.goals.reduce((sum, g) => sum + g.allocatedMonthly, 0);
    expect(allocated).toBeLessThanOrEqual(300_000);
  });

  it('gives leftovers to open-ended goals', () => {
    const s = evaluateGoals(goals, 1_100_000, today);
    expect(s.feasible).toBe(true);
    expect(s.goals.find((g) => g.goalId === 'holiday')?.allocatedMonthly).toBe(50_000);
  });

  it('uses contribution history for the likelihood heuristic', () => {
    const s = evaluateGoals(goals, 300_000, today, { averageMonthlyContribution: { emergency: 125_000 } });
    expect(s.goals.find((g) => g.goalId === 'emergency')?.likelihood).toBeCloseTo(0.4997, 3);
  });
});

describe('earmarks', () => {
  it('detects money promised to goals beyond the wallet balance', () => {
    const earmarks = [
      { goalId: 'a', walletId: 'bank', amount: 600_000 },
      { goalId: 'b', walletId: 'bank', amount: 500_000 },
    ];
    expect(checkEarmarks({ bank: 1_000_000 }, earmarks)).toEqual([{ walletId: 'bank', balance: 1_000_000, earmarked: 1_100_000, excess: 100_000 }]);
    expect(availableToSpend({ bank: 1_000_000, cash: 50_000 }, earmarks)).toBe(50_000);
    expect(availableToSpend({ bank: 1_500_000 }, earmarks)).toBe(400_000);
  });
});
