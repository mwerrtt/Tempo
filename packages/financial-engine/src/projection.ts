import { isWithin } from './date';
import { sumObligations, type Allowance, type CycleInput, type CyclePlan, type SpendingBreakdown } from './budget';
import { dayOfCycle } from './cycle';
import { add, mulDiv, sub, sumMinor, type Minor } from './money';

/**
 * End-of-cycle projection of FREE cash: money in spendable wallets that is
 * not committed to bills, obligations or savings. Actual and projected values
 * are always reported separately. Receivables are never added to the main
 * figure; they appear only in `ifReceivablesCollected`.
 */
export interface CycleProjection {
  actualCash: Minor;
  /** If the rest of the plan is spent exactly. */
  atPlan: Minor;
  /** If the current average daily judged spending continues. */
  atCurrentPace: Minor;
  /** atCurrentPace plus estimated (unconfirmed) income. */
  withEstimatedIncome: Minor;
  receivablesExpected: Minor;
  ifReceivablesCollected: Minor;
  averageDailySpend: Minor;
  components: {
    confirmedIncomeRemaining: Minor;
    commitmentsRemainingCash: Minor;
    savingsRemaining: Minor;
    obligationsRemaining: Minor;
  };
}

export function projectCycleEnd(
  input: CycleInput,
  plan: CyclePlan,
  breakdown: SpendingBreakdown,
  allowance: Allowance,
): CycleProjection | null {
  if (input.spendableCash === undefined) return null;
  const obligationsRemaining = sumObligations(input);
  const base = sumMinor([
    input.spendableCash, plan.expectedIncomeRemaining, -plan.commitmentsRemainingCash, -plan.savingsRemaining, -obligationsRemaining,
  ]);
  const remainingDiscretionary = Math.max(0, sub(allowance.effectiveRemaining, breakdown.spentToday));
  const elapsed = dayOfCycle(input.cycle, input.today);
  const averageDailySpend = mulDiv(Math.max(0, breakdown.pacedThroughToday), 1, elapsed, 'half_even');
  const atCurrentPace = sub(base, mulDiv(averageDailySpend, allowance.daysAfterToday, 1));
  const receivablesExpected = sumMinor(
    (input.receivables ?? []).filter((r) => isWithin(r.date, input.cycle.start, input.cycle.end)).map((r) => r.amount),
  );
  return {
    actualCash: input.spendableCash,
    atPlan: sub(base, remainingDiscretionary),
    atCurrentPace,
    withEstimatedIncome: add(atCurrentPace, plan.estimatedIncomeRemaining),
    receivablesExpected,
    ifReceivablesCollected: add(atCurrentPace, receivablesExpected),
    averageDailySpend,
    components: {
      confirmedIncomeRemaining: plan.expectedIncomeRemaining,
      commitmentsRemainingCash: plan.commitmentsRemainingCash,
      savingsRemaining: plan.savingsRemaining,
      obligationsRemaining,
    },
  };
}
