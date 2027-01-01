import { evaluateGoals, type GoalEvaluation, type LocalDate } from '@tempo/financial-engine';

import { toEngineGoal, type SavingsGoal } from './planning';

/**
 * Her hedef kendi aylık planıyla değerlendirilir: kullanıcı bir hedefe ne
 * ayırdığını kendisi yazar, uygulama bir hedefin planını sessizce ötekine
 * kaydırmaz. Toplam planın döneme sığıp sığmadığını dönem hesabı söyler.
 */
export function evaluateGoal(goal: SavingsGoal, today: LocalDate): GoalEvaluation {
  return evaluateGoals([toEngineGoal(goal)], goal.plannedMonthly ?? 0, today).goals[0]!;
}

/** Tam yüzde (aşağı yuvarlanır): hedefe varmadan %100 yazılmaz. */
export function goalPercent(goal: Pick<SavingsGoal, 'saved' | 'target'>): number {
  if (goal.target <= 0) return 0;
  return Math.max(0, Math.min(100, Number((BigInt(Math.max(0, goal.saved)) * 100n) / BigInt(goal.target))));
}
