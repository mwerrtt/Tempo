import {
  buildPlan, categoryBudgetStatus, classifySpending, computeAllowance,
  type Allowance, type CategoryBudgetStatus, type CycleInput, type CyclePlan, type SpendingBreakdown,
} from './budget';
import { buildInsights, type Insight } from './insights';
import { computePace, type PaceResult } from './pace';
import { projectCycleEnd, type CycleProjection } from './projection';

export interface CycleEvaluation {
  plan: CyclePlan;
  breakdown: SpendingBreakdown;
  allowance: Allowance;
  pace: PaceResult;
  projection: CycleProjection | null;
  categories: CategoryBudgetStatus[];
  insights: Insight[];
}

/** Single entry point the home screen calls. Pure: same input → same output. */
export function evaluateCycle(input: CycleInput): CycleEvaluation {
  const plan = buildPlan(input);
  const breakdown = classifySpending(input);
  const allowance = computeAllowance(input, plan, breakdown);
  const paceInput: Parameters<typeof computePace>[0] = {
    pool: plan.discretionaryPool,
    exemptSpent: breakdown.exemptThroughToday,
    pacedSpent: breakdown.pacedThroughToday,
    cycle: input.cycle,
    today: input.today,
  };
  if (input.paceThresholds) paceInput.thresholds = input.paceThresholds;
  if (input.dayWeights) paceInput.dayWeights = input.dayWeights;
  const pace = computePace(paceInput);
  const projection = projectCycleEnd(input, plan, breakdown, allowance);
  const categories = categoryBudgetStatus(input, breakdown);
  const insights = buildInsights(plan, allowance, pace, breakdown, categories);
  return { plan, breakdown, allowance, pace, projection, categories, insights };
}
