import type { CashObligation, CycleInput } from './budget';
import { addMonthsClamped, diffDays, isWithin, type LocalDate } from './date';
import { evaluateCycle, type CycleEvaluation } from './evaluate';
import { evaluateGoals, type Goal } from './goals';
import type { SpendingRecord } from './ledger';
import { allocateEvenly, assertPositive, type Minor } from './money';
import type { PaceState } from './pace';
import type { SpendingClass } from './types';

export interface PurchaseScenario {
  amount: Minor;
  spendingClass?: SpendingClass;
  paceExempt?: boolean;
  categoryId?: string;
  /** cash = leaves a spendable wallet today; card = paid with the next statement. */
  method?: 'cash' | 'card';
  /** Card statement payment date for the (first) installment. */
  cardPaymentDate?: LocalDate;
  /** Taksit count (card only). */
  installments?: number;
}

export interface GoalImpact {
  goalId: string;
  before: LocalDate | null;
  after: LocalDate | null;
  delayDays: number | null;
}

export interface SimulationResult {
  before: CycleEvaluation;
  after: CycleEvaluation;
  /** Change in the per-day allowance from tomorrow. */
  deltaDailyAllowance: Minor;
  projectedEndBefore: Minor | null;
  projectedEndAfter: Minor | null;
  deltaProjectedEnd: Minor | null;
  paceBefore: PaceState;
  paceAfter: PaceState;
  /** null when cash is unknown and the plan alone cannot tell. */
  essentialsCovered: boolean;
  /** Part of the purchase that cannot come from this cycle's discretionary budget. */
  overflowFromSavings: Minor;
  goalImpacts: GoalImpact[];
  futureInstallments: { dueOn: LocalDate; amount: Minor }[];
  verdict: 'comfortable' | 'tight' | 'not_recommended';
}

const PACE_RANK: Record<PaceState, number> = { below: 0, on_pace: 1, above: 2, at_risk: 3, exceeded: 4 };

/**
 * "What happens if I buy this today?" Runs the same pure evaluation on a
 * copy of the input with the purchase added. Real records are never touched.
 */
export function simulatePurchase(
  input: CycleInput,
  scenario: PurchaseScenario,
  goalContext?: { goals: readonly Goal[]; monthlyCapacity: Minor },
): SimulationResult {
  const amount = assertPositive(scenario.amount, 'purchase amount');
  const method = scenario.method ?? 'cash';
  const count = method === 'card' ? Math.max(1, scenario.installments ?? 1) : 1;
  const portions = allocateEvenly(amount, count);
  const thisCycleImpact = portions[0] ?? amount;

  const record: SpendingRecord = {
    date: input.today,
    amount: thisCycleImpact,
    categoryId: scenario.categoryId ?? 'simulation',
    spendingClass: scenario.spendingClass ?? 'discretionary',
    transactionId: 'simulation',
  };
  if (scenario.paceExempt) record.paceExempt = true;

  let spendableCash = input.spendableCash;
  const cashObligations: CashObligation[] = [...(input.cashObligations ?? [])];
  if (method === 'cash') {
    if (spendableCash !== undefined) spendableCash -= amount;
  } else {
    const payDate = scenario.cardPaymentDate ?? input.today;
    if (isWithin(payDate, input.cycle.start, input.cycle.end)) {
      cashObligations.push({ id: 'simulation-card', date: payDate, amount: thisCycleImpact });
    }
  }

  const before = evaluateCycle(input);
  const afterInput: CycleInput = { ...input, spending: [...input.spending, record], cashObligations };
  if (spendableCash !== undefined) afterInput.spendableCash = spendableCash;
  const after = evaluateCycle(afterInput);

  const remainingBefore = Math.max(0, before.allowance.effectiveRemaining - before.breakdown.spentToday);
  const overflowFromSavings = Math.max(0, thisCycleImpact - remainingBefore);

  const essentialsCovered = after.allowance.cashCapacityAfterToday !== null
    ? after.allowance.cashCapacityAfterToday + after.plan.savingsRemaining >= 0
    : after.plan.plannedIncome - after.plan.commitmentsTotal - after.breakdown.pacedThroughToday - after.breakdown.exemptThroughToday >= 0;

  const goalImpacts: GoalImpact[] = [];
  if (goalContext && goalContext.goals.length > 0) {
    const baseline = evaluateGoals(goalContext.goals, goalContext.monthlyCapacity, input.today);
    // The overflow is money that would otherwise have gone to goals: take it
    // from the lowest-priority goals' progress first.
    let toTake = overflowFromSavings;
    const reduced = [...goalContext.goals]
      .sort((a, b) => b.priority - a.priority)
      .map((g) => {
        const take = Math.min(g.saved, toTake);
        toTake -= take;
        return { ...g, saved: g.saved - take };
      });
    const shifted = evaluateGoals(reduced, goalContext.monthlyCapacity, input.today);
    for (const b of baseline.goals) {
      const a = shifted.goals.find((x) => x.goalId === b.goalId);
      const beforeDate = b.projectedCompletion;
      const afterDate = a?.projectedCompletion ?? null;
      goalImpacts.push({
        goalId: b.goalId,
        before: beforeDate,
        after: afterDate,
        delayDays: beforeDate && afterDate ? Math.max(0, diffDays(beforeDate, afterDate)) : null,
      });
    }
  }

  const futureInstallments = portions.slice(1).map((portion, i) => ({
    dueOn: addMonthsClamped(scenario.cardPaymentDate ?? input.today, i + 1),
    amount: portion,
  }));

  // Honest framing: "if you keep living as you do now, the cycle ends this much
  // lower". The one-off is not folded into the daily average.
  const cashImpactThisCycle = method === 'cash'
    ? amount
    : isWithin(scenario.cardPaymentDate ?? input.today, input.cycle.start, input.cycle.end) ? thisCycleImpact : 0;
  const projectedBefore = before.projection?.atCurrentPace ?? null;
  const projectedAfter = projectedBefore !== null ? projectedBefore - cashImpactThisCycle : null;
  const anyDelay = goalImpacts.some((g) => (g.delayDays ?? 0) > 0);
  let verdict: SimulationResult['verdict'] = 'comfortable';
  if (!essentialsCovered || after.pace.state === 'exceeded') verdict = 'not_recommended';
  else if (PACE_RANK[after.pace.state] >= PACE_RANK.at_risk || anyDelay || overflowFromSavings > 0) verdict = 'tight';

  return {
    before,
    after,
    deltaDailyAllowance: after.allowance.dailyFromTomorrow - before.allowance.dailyFromTomorrow,
    projectedEndBefore: projectedBefore,
    projectedEndAfter: projectedAfter,
    deltaProjectedEnd: projectedBefore !== null && projectedAfter !== null ? projectedAfter - projectedBefore : null,
    paceBefore: before.pace.state,
    paceAfter: after.pace.state,
    essentialsCovered,
    overflowFromSavings,
    goalImpacts,
    futureInstallments,
    verdict,
  };
}
