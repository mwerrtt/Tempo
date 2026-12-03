import type { CycleInput, Goal, GroupExpense, PlannedItem } from '../src';

/**
 * Synthetic "home screen" scenario used by tests and the design prototypes.
 * Payday on the 22nd → cycle 2026-11-22 .. 2026-12-22 (30 days), today is
 * day 12. Income 30.000 TL, commitments 12.000 TL, savings plan 5.000 TL
 * (the spec §9 example), so the discretionary pool is 13.000 TL.
 * All names and numbers are fictional.
 */
export function homeScenario(): CycleInput {
  return {
    cycle: { start: '2026-11-22', end: '2026-12-22', lengthDays: 30 },
    today: '2026-12-03',
    currency: 'TRY',
    incomes: [{ id: 'salary', date: '2026-11-22', amount: 3_000_000, status: 'received' }],
    commitments: [
      { id: 'phone', label: 'Telefon', dueDate: '2026-11-25', amount: 40_000, status: 'paid' },
      { id: 'rent', label: 'Kira', dueDate: '2026-12-01', amount: 850_000, status: 'paid' },
      { id: 'aidat', label: 'Aidat', dueDate: '2026-12-05', amount: 120_000, status: 'upcoming' },
      { id: 'electricity', label: 'Elektrik', dueDate: '2026-12-08', amount: 65_000, status: 'upcoming' },
      { id: 'water', label: 'Su', dueDate: '2026-12-10', amount: 25_000, status: 'upcoming' },
      { id: 'gas', label: 'Doğalgaz', dueDate: '2026-12-12', amount: 60_000, status: 'upcoming' },
      { id: 'internet', label: 'İnternet', dueDate: '2026-12-15', amount: 40_000, status: 'upcoming' },
    ],
    savings: [
      { goalId: 'emergency', planned: 300_000, contributed: 200_000 },
      { goalId: 'motorcycle', planned: 200_000, contributed: 0 },
    ],
    spending: [
      { date: '2026-11-25', amount: 40_000, categoryId: 'phone', spendingClass: 'fixed', commitmentId: 'phone' },
      { date: '2026-12-01', amount: 850_000, categoryId: 'rent', spendingClass: 'fixed', commitmentId: 'rent' },
      { date: '2026-11-23', amount: 145_000, categoryId: 'groceries', spendingClass: 'variable' },
      { date: '2026-11-26', amount: 82_000, categoryId: 'dining', spendingClass: 'discretionary' },
      { date: '2026-11-29', amount: 120_000, categoryId: 'fuel', spendingClass: 'variable' },
      { date: '2026-12-01', amount: 165_000, categoryId: 'shopping', spendingClass: 'discretionary' },
      { date: '2026-12-02', amount: 80_000, categoryId: 'groceries', spendingClass: 'variable' },
      { date: '2026-12-03', amount: 9_500, categoryId: 'coffee', spendingClass: 'discretionary' },
      { date: '2026-12-03', amount: 8_500, categoryId: 'dining', spendingClass: 'discretionary' },
    ],
    categoryBudgets: [
      { categoryId: 'coffee', limit: 60_000 },
      { categoryId: 'dining', limit: 100_000 },
    ],
    // 1.240 leftover + 30.000 salary − 8.900 paid bills − 2.000 moved to savings − 6.100 spent
    spendableCash: 1_424_000,
    receivables: [{ id: 'loan-to-friend', date: '2026-12-18', amount: 250_000 }],
  };
}

/**
 * Synthetic four-person trip group shown in the design prototypes.
 * Member ids are neutral; display names live only in the prototypes.
 */
export const tripMembers = ['me', 'm2', 'm3', 'm4'] as const;

export function tripExpenses(): GroupExpense[] {
  const all = [...tripMembers];
  return [
    { id: 'lodging', total: 960_000, currency: 'TRY', payers: { me: 960_000 }, split: { method: 'equal', members: all } },
    { id: 'car', total: 360_000, currency: 'TRY', payers: { m3: 360_000 }, split: { method: 'equal', members: all } },
    { id: 'dinner', total: 284_000, currency: 'TRY', payers: { m2: 284_000 }, split: { method: 'equal', members: all } },
    { id: 'fuel', total: 145_000, currency: 'TRY', payers: { me: 145_000 }, split: { method: 'equal', members: all } },
    { id: 'market', total: 118_000, currency: 'TRY', payers: { m4: 118_000 }, split: { method: 'equal', members: ['me', 'm2', 'm4'] } },
  ];
}

/** Two savings goals continuing the home scenario (5.000 TL/month plan). */
export function prototypeGoals(): Goal[] {
  return [
    { id: 'emergency', target: 4_000_000, saved: 2_200_000, deadline: '2027-06-30', priority: 1 },
    { id: 'motorcycle', target: 9_000_000, saved: 4_800_000, deadline: '2028-03-01', priority: 2 },
  ];
}

/** Planned cash items of the home scenario for the financial calendar. */
export function prototypePlannedItems(): PlannedItem[] {
  return [
    { id: 'aidat', date: '2026-12-05', kind: 'bill', label: 'Aidat', amount: 120_000, direction: 'out', certain: true },
    { id: 'electricity', date: '2026-12-08', kind: 'bill', label: 'Elektrik', amount: 65_000, direction: 'out', certain: true },
    { id: 'water', date: '2026-12-10', kind: 'bill', label: 'Su', amount: 25_000, direction: 'out', certain: true },
    { id: 'gas', date: '2026-12-12', kind: 'bill', label: 'Doğalgaz', amount: 60_000, direction: 'out', certain: true },
    { id: 'internet', date: '2026-12-15', kind: 'subscription', label: 'İnternet', amount: 40_000, direction: 'out', certain: true },
    { id: 'emergency', date: '2026-12-15', kind: 'savings', label: 'Acil durum fonu', amount: 100_000, direction: 'out', certain: true },
    { id: 'loan-to-friend', date: '2026-12-18', kind: 'receivable', label: 'Alacak', amount: 250_000, direction: 'in', certain: false },
    { id: 'motorcycle', date: '2026-12-20', kind: 'savings', label: 'Motosiklet', amount: 200_000, direction: 'out', certain: true },
    { id: 'payday', date: '2026-12-22', kind: 'payday', label: 'Maaş', amount: 3_000_000, direction: 'in', certain: true },
  ];
}
