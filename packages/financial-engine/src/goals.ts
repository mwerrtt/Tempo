import { addDays, compareDates, diffDays, parseLocalDate, type LocalDate } from './date';
import { EngineError } from './errors';
import { assertMinor, assertNonNegative, mulDiv, sumMinor, type Minor } from './money';

/** 365.2425 / 12 days, expressed as an exact fraction for integer math. */
const MONTH_NUM = 3_652_425;
const MONTH_DEN = 120_000;

export interface Goal {
  id: string;
  name?: string;
  target: Minor;
  /** Amount already set aside (earmarked or transferred) for this goal. */
  saved: Minor;
  deadline?: LocalDate;
  /** 1 = highest priority. */
  priority: number;
  /** Optional fixed monthly plan, mainly for goals without a deadline. */
  plannedMonthly?: Minor;
}

export interface GoalRequirement {
  remaining: Minor;
  daysLeft: number | null;
  perDay: Minor;
  perWeek: Minor;
  perMonth: Minor;
  isComplete: boolean;
  isOverdue: boolean;
}

/** Requirements are rounded UP so following them always reaches the target. */
export function goalRequirement(goal: Goal, today: LocalDate): GoalRequirement {
  const target = assertNonNegative(goal.target, 'target');
  const saved = assertNonNegative(goal.saved, 'saved');
  const remaining = Math.max(0, target - saved);
  if (remaining === 0) {
    return { remaining, daysLeft: goal.deadline ? diffDays(today, goal.deadline) : null, perDay: 0, perWeek: 0, perMonth: 0, isComplete: true, isOverdue: false };
  }
  if (!goal.deadline) {
    return { remaining, daysLeft: null, perDay: 0, perWeek: 0, perMonth: 0, isComplete: false, isOverdue: false };
  }
  const daysLeft = diffDays(today, goal.deadline);
  if (daysLeft <= 0) {
    return { remaining, daysLeft, perDay: remaining, perWeek: remaining, perMonth: remaining, isComplete: false, isOverdue: true };
  }
  return {
    remaining,
    daysLeft,
    perDay: mulDiv(remaining, 1, daysLeft, 'ceil'),
    perWeek: mulDiv(remaining, Math.min(7, daysLeft), daysLeft, 'ceil'),
    // Less than a month left → the whole remainder is due this month.
    perMonth: Math.min(remaining, mulDiv(remaining, MONTH_NUM, BigInt(MONTH_DEN) * BigInt(daysLeft), 'ceil')),
    isComplete: false,
    isOverdue: false,
  };
}

export type GoalStatus = 'complete' | 'on_track' | 'at_risk' | 'off_track' | 'unscheduled';

export interface GoalEvaluation {
  goalId: string;
  requirement: GoalRequirement;
  /** Monthly amount the capacity waterfall can give this goal. */
  allocatedMonthly: Minor;
  projectedCompletion: LocalDate | null;
  /** Days past the deadline at the allocated pace (0 = on time). */
  delayDays: number | null;
  status: GoalStatus;
  /**
   * Deterministic heuristic in [0, 1]: funding ratio (history or allocation
   * vs requirement). Not a statistical probability; labelled as such in UI.
   */
  likelihood: number;
  suggestion: {
    extraMonthlyNeeded: Minor;
    feasibleDeadline: LocalDate | null;
    feasibleTarget: Minor | null;
  } | null;
}

export interface GoalsSummary {
  goals: GoalEvaluation[];
  monthlyCapacity: Minor;
  totalRequiredMonthly: Minor;
  shortfall: Minor;
  feasible: boolean;
}

function completionDate(today: LocalDate, remaining: Minor, monthly: Minor): LocalDate | null {
  if (remaining <= 0) return today;
  if (monthly <= 0) return null;
  const days = mulDiv(remaining, MONTH_NUM, BigInt(monthly) * BigInt(MONTH_DEN), 'ceil');
  return addDays(today, days);
}

function priorityOrder(a: Goal, b: Goal): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  if (a.deadline && b.deadline && a.deadline !== b.deadline) return compareDates(a.deadline, b.deadline);
  if (a.deadline && !b.deadline) return -1;
  if (!a.deadline && b.deadline) return 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Combined evaluation. Monthly savings capacity flows down by priority:
 * goals with deadlines first, then open-ended goals with what is left. One
 * lira of capacity is never given to two goals.
 */
export function evaluateGoals(
  goals: readonly Goal[],
  monthlyCapacity: Minor,
  today: LocalDate,
  options: { averageMonthlyContribution?: Readonly<Record<string, Minor>> } = {},
): GoalsSummary {
  parseLocalDate(today);
  let capacityLeft = Math.max(0, assertMinor(monthlyCapacity, 'monthlyCapacity'));
  const ids = new Set<string>();
  for (const g of goals) {
    if (ids.has(g.id)) throw new EngineError('INVALID_INPUT', `duplicate goal id ${g.id}`);
    ids.add(g.id);
  }
  const sorted = [...goals].sort(priorityOrder);
  const allocation = new Map<string, Minor>();
  const requirements = new Map<string, GoalRequirement>();
  for (const g of sorted) requirements.set(g.id, goalRequirement(g, today));

  for (const g of sorted) {
    const req = requirements.get(g.id)!;
    if (!g.deadline || req.isComplete) continue;
    const give = Math.min(req.perMonth, capacityLeft);
    allocation.set(g.id, give);
    capacityLeft -= give;
  }
  for (const g of sorted) {
    const req = requirements.get(g.id)!;
    if (g.deadline || req.isComplete) continue;
    const wanted = g.plannedMonthly !== undefined ? Math.min(g.plannedMonthly, req.remaining) : req.remaining;
    const give = Math.min(wanted, capacityLeft);
    allocation.set(g.id, give);
    capacityLeft -= give;
  }

  const evaluations: GoalEvaluation[] = sorted.map((g) => {
    const req = requirements.get(g.id)!;
    const allocatedMonthly = allocation.get(g.id) ?? 0;
    const projectedCompletion = req.isComplete ? today : completionDate(today, req.remaining, allocatedMonthly);
    let status: GoalStatus;
    if (req.isComplete) status = 'complete';
    else if (!g.deadline) status = 'unscheduled';
    else if (allocatedMonthly >= req.perMonth) status = 'on_track';
    else if (allocatedMonthly * 4 >= req.perMonth * 3) status = 'at_risk';
    else status = 'off_track';

    const delayDays = g.deadline && projectedCompletion ? Math.max(0, diffDays(g.deadline, projectedCompletion)) : g.deadline && !req.isComplete ? null : 0;
    const history = options.averageMonthlyContribution?.[g.id];
    const basis = history ?? allocatedMonthly;
    const likelihood = req.isComplete ? 1 : req.perMonth > 0 ? Math.min(1, basis / req.perMonth) : basis > 0 ? 1 : 0;

    let suggestion: GoalEvaluation['suggestion'] = null;
    if (status === 'at_risk' || status === 'off_track') {
      const daysLeft = req.daysLeft && req.daysLeft > 0 ? req.daysLeft : 0;
      suggestion = {
        extraMonthlyNeeded: Math.max(0, req.perMonth - allocatedMonthly),
        feasibleDeadline: projectedCompletion,
        // What can realistically be reached by the original deadline.
        feasibleTarget: allocatedMonthly > 0 || g.saved > 0
          ? g.saved + mulDiv(allocatedMonthly, BigInt(daysLeft) * BigInt(MONTH_DEN), MONTH_NUM, 'floor')
          : null,
      };
    }
    return { goalId: g.id, requirement: req, allocatedMonthly, projectedCompletion, delayDays, status, likelihood, suggestion };
  });

  const totalRequiredMonthly = sumMinor(
    sorted.filter((g) => g.deadline).map((g) => requirements.get(g.id)!.perMonth),
  );
  const capacity = Math.max(0, monthlyCapacity);
  return {
    goals: evaluations,
    monthlyCapacity: capacity,
    totalRequiredMonthly,
    shortfall: Math.max(0, totalRequiredMonthly - capacity),
    feasible: totalRequiredMonthly <= capacity,
  };
}

export interface Earmark {
  goalId: string;
  walletId: string;
  amount: Minor;
}

export interface EarmarkProblem {
  walletId: string;
  balance: Minor;
  earmarked: Minor;
  excess: Minor;
}

/** Savings set aside inside a wallet can never exceed the wallet's real balance. */
export function checkEarmarks(walletBalances: Readonly<Record<string, Minor>>, earmarks: readonly Earmark[]): EarmarkProblem[] {
  const byWallet = new Map<string, Minor>();
  for (const e of earmarks) byWallet.set(e.walletId, sumMinor([byWallet.get(e.walletId) ?? 0, assertNonNegative(e.amount, 'earmark')]));
  const problems: EarmarkProblem[] = [];
  for (const [walletId, earmarked] of byWallet) {
    const balance = walletBalances[walletId] ?? 0;
    if (earmarked > balance) problems.push({ walletId, balance, earmarked, excess: earmarked - balance });
  }
  return problems;
}

/** Spendable cash after removing money already promised to goals. */
export function availableToSpend(spendableBalances: Readonly<Record<string, Minor>>, earmarks: readonly Earmark[]): Minor {
  const byWallet = new Map<string, Minor>();
  for (const e of earmarks) byWallet.set(e.walletId, sumMinor([byWallet.get(e.walletId) ?? 0, e.amount]));
  return sumMinor(
    Object.entries(spendableBalances).map(([walletId, balance]) => Math.max(0, balance - (byWallet.get(walletId) ?? 0))),
  );
}
