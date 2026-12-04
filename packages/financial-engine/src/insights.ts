import type { Allowance, CategoryBudgetStatus, CyclePlan, SpendingBreakdown } from './budget';
import { mulDiv, type Minor } from './money';
import type { PaceResult } from './pace';

/**
 * Insights are codes + parameters, never sentences. The app renders them
 * through the active locale (see i18n/tr.ts), which keeps the engine
 * language-neutral and the copy reviewable in one place.
 */
export type InsightCode =
  | 'plan.deficit'
  | 'plan.cash_limited'
  | 'pace.below'
  | 'pace.on_pace'
  | 'pace.above'
  | 'pace.at_risk'
  | 'pace.exceeded'
  | 'spending.unplanned_essential'
  | 'category.warning'
  | 'category.exceeded';

export type InsightTone = 'positive' | 'neutral' | 'caution';

export interface Insight {
  code: InsightCode;
  tone: InsightTone;
  /** Higher = more important. The home screen shows the first one. */
  priority: number;
  params: Readonly<Record<string, Minor | number | string>>;
}

export function buildInsights(
  plan: CyclePlan,
  allowance: Allowance,
  pace: PaceResult,
  breakdown: SpendingBreakdown,
  categories: readonly CategoryBudgetStatus[],
): Insight[] {
  const insights: Insight[] = [];
  if (plan.isDeficit) {
    insights.push({ code: 'plan.deficit', tone: 'caution', priority: 100, params: { deficit: -plan.discretionaryPool } });
  }
  switch (pace.state) {
    case 'exceeded':
      insights.push({ code: 'pace.exceeded', tone: 'caution', priority: 90, params: { over: Math.max(0, pace.actual - pace.effectivePool) } });
      break;
    case 'at_risk':
      insights.push({
        code: 'pace.at_risk', tone: 'caution', priority: 80,
        params: { recoveryDaily: pace.recoveryDaily, overshoot: pace.projectedOvershoot },
      });
      break;
    case 'above':
      insights.push({ code: 'pace.above', tone: 'neutral', priority: 60, params: { recoveryDaily: pace.recoveryDaily } });
      break;
    case 'below':
      insights.push({ code: 'pace.below', tone: 'positive', priority: 40, params: { flex: pace.flex } });
      break;
    case 'on_pace':
      insights.push({ code: 'pace.on_pace', tone: 'positive', priority: 30, params: {} });
      break;
  }
  if (allowance.limitedBy === 'cash') {
    insights.push({ code: 'plan.cash_limited', tone: 'neutral', priority: 70, params: { dailyAllowance: allowance.dailyAllowance } });
  }
  if (breakdown.exemptThroughToday > 0) {
    insights.push({ code: 'spending.unplanned_essential', tone: 'neutral', priority: 50, params: { amount: breakdown.exemptThroughToday } });
  }
  for (const c of categories) {
    if (c.state === 'exceeded') {
      insights.push({ code: 'category.exceeded', tone: 'caution', priority: 55, params: { categoryId: c.categoryId, over: c.spent - c.limit } });
    } else if (c.state === 'warning') {
      insights.push({
        code: 'category.warning', tone: 'neutral', priority: 45,
        // Integer percent, half up (90,5 % → 91 %), same rule the UI uses for budget bars.
        params: { categoryId: c.categoryId, percent: c.limit > 0 ? mulDiv(c.spent, 100, c.limit, 'half_up') : 100, remaining: c.remaining },
      });
    }
  }
  return insights.sort((a, b) => b.priority - a.priority);
}
