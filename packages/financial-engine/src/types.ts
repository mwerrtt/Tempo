/**
 * How a category behaves in the spending plan.
 * - fixed: planned commitments (rent, aidat, bills, subscriptions). Paid via
 *   commitments; unplanned spending here counts as an "unplanned essential".
 * - variable: necessary but variable (groceries, transport, fuel).
 * - discretionary: optional (coffee, dining, entertainment, shopping).
 */
export type SpendingClass = 'fixed' | 'variable' | 'discretionary';

export interface CategoryMeta {
  id: string;
  kind: 'income' | 'expense';
  spendingClass: SpendingClass;
  /**
   * Spending here reduces the budget but is never judged by the pace
   * indicator (healthcare, emergencies).
   */
  paceExempt?: boolean;
}
