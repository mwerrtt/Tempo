import type { CurrencyCode } from './currency';
import { assertInCycle, daysRemaining, dayOfCycle, type Cycle } from './cycle';
import { compareDates, isWithin, type LocalDate } from './date';
import type { SpendingRecord } from './ledger';
import { assertMinor, mulDiv, sumMinor, type Minor } from './money';
import type { PaceThresholds } from './pace';

export interface IncomeItem {
  id: string;
  date: LocalDate;
  amount: Minor;
  status: 'received' | 'expected';
  /** Estimated income (freelance, irregular) is excluded from the plan by default. */
  certainty?: 'confirmed' | 'estimated';
}

export interface CommitmentItem {
  id: string;
  dueDate: LocalDate;
  /** Planned amount. */
  amount: Minor;
  status: 'upcoming' | 'paid' | 'skipped';
  label?: string;
  /** Used when no linked spending record exists for a paid commitment. */
  paidAmount?: Minor;
  /**
   * false when the cash leaves through another obligation (installments,
   * bills auto-charged to a credit card) so cash projection does not count
   * it twice. Default true.
   */
  cashImpact?: boolean;
}

export interface SavingsPlanItem {
  goalId: string;
  /** Planned contribution for this cycle. */
  planned: Minor;
  /** Contributed so far this cycle. */
  contributed: Minor;
}

/** Cash leaving spendable wallets that is not an expense (card statement, loan repayment). */
export interface CashObligation {
  id: string;
  date: LocalDate;
  amount: Minor;
  label?: string;
}

/** Expected inflow that is NOT counted until it actually arrives (money lent out). */
export interface ExpectedReceivable {
  id: string;
  date: LocalDate;
  amount: Minor;
}

export interface CategoryBudget {
  categoryId: string;
  limit: Minor;
  /** Warning threshold as a ratio, default 0.8. */
  warnAt?: number;
}

export interface CycleInput {
  cycle: Cycle;
  today: LocalDate;
  currency: CurrencyCode;
  incomes: readonly IncomeItem[];
  commitments: readonly CommitmentItem[];
  savings: readonly SavingsPlanItem[];
  spending: readonly SpendingRecord[];
  categoryBudgets?: readonly CategoryBudget[];
  /** Real money in spendable wallets now, minus earmarked savings. Enables the cash check and projection. */
  spendableCash?: Minor;
  cashObligations?: readonly CashObligation[];
  receivables?: readonly ExpectedReceivable[];
  /** Typical daily spending on necessities (from history); used for "fun money". */
  variableDailyBaseline?: Minor;
  includeEstimatedIncome?: boolean;
  paceThresholds?: Partial<PaceThresholds>;
  dayWeights?: readonly number[];
}

export interface CyclePlan {
  receivedIncome: Minor;
  expectedIncomeRemaining: Minor;
  estimatedIncomeRemaining: Minor;
  plannedIncome: Minor;
  commitmentsTotal: Minor;
  commitmentsPaid: Minor;
  /** Unpaid commitments that will still take cash out of spendable wallets. */
  commitmentsRemainingCash: Minor;
  commitmentsRemaining: Minor;
  savingsReserved: Minor;
  savingsRemaining: Minor;
  /** plannedIncome − commitments − savings. Negative = the plan has a deficit. */
  discretionaryPool: Minor;
  isDeficit: boolean;
}

export interface SpendingBreakdown {
  /** Spending linked to commitments (already inside commitmentsTotal). */
  linkedToCommitments: Minor;
  /** Unplanned essentials and pace-exempt spending through today. */
  exemptThroughToday: Minor;
  /** Judged spending through today. */
  pacedThroughToday: Minor;
  variableThroughToday: Minor;
  spentBeforeToday: Minor;
  spentToday: Minor;
  byCategory: Record<string, Minor>;
}

export interface Allowance {
  remainingDays: number;
  daysAfterToday: number;
  remainingPlan: Minor;
  /** Remaining budget for today and the following days after the cash check. */
  effectiveRemaining: Minor;
  dailyAllowance: Minor;
  leftToday: Minor;
  /** What each remaining day gets from tomorrow, after today's spending. */
  dailyFromTomorrow: Minor;
  weeklyAllowance: Minor;
  limitedBy: 'plan' | 'cash';
  cashCapacityAfterToday: Minor | null;
  /** What is left for fun after expected necessities for the remaining days. */
  funMoney: Minor;
}

function inCycleThroughToday(input: CycleInput, date: LocalDate): boolean {
  return isWithin(date, input.cycle.start, input.cycle.end) && compareDates(date, input.today) <= 0;
}

export function buildPlan(input: CycleInput): CyclePlan {
  assertInCycle(input.cycle, input.today);
  const inCycle = (d: LocalDate) => isWithin(d, input.cycle.start, input.cycle.end);

  const incomes = input.incomes.filter((i) => inCycle(i.date));
  incomes.forEach((i) => assertMinor(i.amount, 'income'));
  const receivedIncome = sumMinor(incomes.filter((i) => i.status === 'received').map((i) => i.amount));
  const expectedIncomeRemaining = sumMinor(
    incomes.filter((i) => i.status === 'expected' && i.certainty !== 'estimated').map((i) => i.amount),
  );
  const estimatedIncomeRemaining = sumMinor(
    incomes.filter((i) => i.status === 'expected' && i.certainty === 'estimated').map((i) => i.amount),
  );
  const plannedIncome = receivedIncome + expectedIncomeRemaining + (input.includeEstimatedIncome ? estimatedIncomeRemaining : 0);

  const linked = new Map<string, Minor>();
  for (const s of input.spending) {
    if (s.commitmentId !== undefined && inCycleThroughToday(input, s.date)) {
      linked.set(s.commitmentId, sumMinor([linked.get(s.commitmentId) ?? 0, s.amount]));
    }
  }

  let commitmentsTotal = 0;
  let commitmentsPaid = 0;
  let commitmentsRemaining = 0;
  let commitmentsRemainingCash = 0;
  for (const c of input.commitments) {
    if (!inCycle(c.dueDate)) continue;
    assertMinor(c.amount, 'commitment');
    const linkedAmount = linked.get(c.id) ?? 0;
    if (c.status === 'skipped') continue;
    if (c.status === 'paid') {
      const actual = linkedAmount > 0 ? linkedAmount : c.paidAmount ?? c.amount;
      commitmentsTotal += actual;
      commitmentsPaid += actual;
    } else {
      commitmentsTotal += Math.max(c.amount, linkedAmount);
      commitmentsPaid += linkedAmount;
      const left = Math.max(0, c.amount - linkedAmount);
      commitmentsRemaining += left;
      if (c.cashImpact !== false) commitmentsRemainingCash += left;
    }
  }

  const savingsReserved = sumMinor(input.savings.map((s) => Math.max(assertMinor(s.planned), assertMinor(s.contributed))));
  const savingsRemaining = sumMinor(input.savings.map((s) => Math.max(0, s.planned - s.contributed)));
  const discretionaryPool = plannedIncome - commitmentsTotal - savingsReserved;

  return {
    receivedIncome,
    expectedIncomeRemaining,
    estimatedIncomeRemaining,
    plannedIncome,
    commitmentsTotal,
    commitmentsPaid,
    commitmentsRemaining,
    commitmentsRemainingCash,
    savingsReserved,
    savingsRemaining,
    discretionaryPool,
    isDeficit: discretionaryPool < 0,
  };
}

/**
 * Classifies cycle spending so nothing is deducted twice:
 * - linked to a commitment → already inside the commitment total, ignored here
 * - pace-exempt or unlinked "fixed" spending → reduces the pool, not judged
 * - everything else → judged by the pace indicator
 */
export function classifySpending(input: CycleInput): SpendingBreakdown {
  const breakdown: SpendingBreakdown = {
    linkedToCommitments: 0, exemptThroughToday: 0, pacedThroughToday: 0, variableThroughToday: 0,
    spentBeforeToday: 0, spentToday: 0, byCategory: {},
  };
  for (const s of input.spending) {
    if (!inCycleThroughToday(input, s.date)) continue;
    assertMinor(s.amount, 'spending');
    breakdown.byCategory[s.categoryId] = sumMinor([breakdown.byCategory[s.categoryId] ?? 0, s.amount]);
    if (s.commitmentId !== undefined) {
      breakdown.linkedToCommitments += s.amount;
      continue;
    }
    const exempt = s.paceExempt === true || s.spendingClass === 'fixed';
    if (exempt) breakdown.exemptThroughToday += s.amount;
    else {
      breakdown.pacedThroughToday += s.amount;
      if (s.spendingClass === 'variable') breakdown.variableThroughToday += s.amount;
    }
    if (s.date === input.today) breakdown.spentToday += s.amount;
    else breakdown.spentBeforeToday += s.amount;
  }
  return breakdown;
}

export function sumObligations(input: CycleInput): Minor {
  return sumMinor(
    (input.cashObligations ?? [])
      .filter((o) => isWithin(o.date, input.cycle.start, input.cycle.end) && compareDates(o.date, input.today) >= 0)
      .map((o) => o.amount),
  );
}

/**
 * Daily allowance from the start of today: remaining plan ÷ remaining days
 * (today included), rounded down so the app never promises money that is not
 * there. If real cash (plus confirmed income still to come, minus bills,
 * savings and obligations) cannot fund the plan, the cash figure wins.
 */
export function computeAllowance(input: CycleInput, plan: CyclePlan, breakdown: SpendingBreakdown): Allowance {
  const remainingDays = daysRemaining(input.cycle, input.today);
  const daysAfterToday = remainingDays - 1;
  const remainingPlan = plan.discretionaryPool - breakdown.spentBeforeToday;

  let effectiveRemaining = remainingPlan;
  let limitedBy: Allowance['limitedBy'] = 'plan';
  let cashCapacityAfterToday: Minor | null = null;
  if (input.spendableCash !== undefined) {
    cashCapacityAfterToday =
      assertMinor(input.spendableCash, 'spendableCash') +
      plan.expectedIncomeRemaining -
      plan.commitmentsRemainingCash -
      plan.savingsRemaining -
      sumObligations(input);
    const capacityForToday = cashCapacityAfterToday + breakdown.spentToday;
    if (capacityForToday < effectiveRemaining) {
      effectiveRemaining = capacityForToday;
      limitedBy = 'cash';
    }
  }

  const dailyAllowance = effectiveRemaining > 0 ? mulDiv(effectiveRemaining, 1, remainingDays, 'floor') : 0;
  const remainingAfterToday = effectiveRemaining - breakdown.spentToday;
  const elapsed = dayOfCycle(input.cycle, input.today);
  const baseline = input.variableDailyBaseline ?? mulDiv(Math.max(0, breakdown.variableThroughToday), 1, elapsed, 'floor');

  return {
    remainingDays,
    daysAfterToday,
    remainingPlan,
    effectiveRemaining,
    dailyAllowance,
    leftToday: dailyAllowance - breakdown.spentToday,
    dailyFromTomorrow: daysAfterToday > 0 && remainingAfterToday > 0 ? mulDiv(remainingAfterToday, 1, daysAfterToday, 'floor') : 0,
    weeklyAllowance: dailyAllowance * Math.min(7, remainingDays),
    limitedBy,
    cashCapacityAfterToday,
    funMoney: Math.max(0, remainingAfterToday - baseline * daysAfterToday),
  };
}

export type CategoryBudgetState = 'ok' | 'warning' | 'exceeded';

export interface CategoryBudgetStatus {
  categoryId: string;
  limit: Minor;
  spent: Minor;
  remaining: Minor;
  usedRatio: number;
  state: CategoryBudgetState;
  /** Spending expected by today if the category followed the cycle evenly. */
  expectedByNow: Minor;
}

export function categoryBudgetStatus(input: CycleInput, breakdown: SpendingBreakdown): CategoryBudgetStatus[] {
  const elapsed = dayOfCycle(input.cycle, input.today);
  return (input.categoryBudgets ?? []).map((b) => {
    const limit = assertMinor(b.limit, 'category limit');
    const spent = breakdown.byCategory[b.categoryId] ?? 0;
    const usedRatio = limit > 0 ? spent / limit : spent > 0 ? Infinity : 0;
    const state: CategoryBudgetState = spent > limit ? 'exceeded' : usedRatio >= (b.warnAt ?? 0.8) ? 'warning' : 'ok';
    return {
      categoryId: b.categoryId,
      limit,
      spent,
      remaining: limit - spent,
      usedRatio,
      state,
      expectedByNow: mulDiv(limit, elapsed, input.cycle.lengthDays),
    };
  });
}
