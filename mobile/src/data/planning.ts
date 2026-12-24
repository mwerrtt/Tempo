import type { SupabaseClient } from '@supabase/supabase-js';
import type { CurrencyCode, Goal, LocalDate, Minor } from '@tempo/financial-engine';

import { fromWire, toWire } from './money';

/**
 * Birikim hedefleri ve kategori bütçeleri. Katkı, sunucuda para hareketiyle
 * birlikte tek işlemde yazılır (`add_goal_contribution`): para taşınmışsa
 * transfer kaydı oluşur, taşınmamışsa tutar yalnızca cüzdan içinde ayrılır.
 */
type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const amountOrNull = (v: unknown): Minor | null => (v === null || v === undefined ? null : fromWire(v));

export interface GoalContribution {
  id: string;
  goalId: string;
  /** Pozitif katkı, negatif çekim. */
  amount: Minor;
  occurredOn: LocalDate;
  note: string | null;
  transactionId: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: Minor;
  currency: CurrencyCode;
  deadline: LocalDate | null;
  priority: number;
  plannedMonthly: Minor | null;
  walletId: string | null;
  /** Tamamlandı ya da kapatıldı: ayrılan tutar serbest kalır. */
  completedAt: string | null;
  saved: Minor;
  contributions: GoalContribution[];
}

export async function fetchGoals(client: SupabaseClient): Promise<SavingsGoal[]> {
  const [goals, contributions] = await Promise.all([
    client
      .from('goals')
      .select('id, name, target_amount, currency, deadline, priority, planned_monthly, wallet_id, completed_at')
      .is('deleted_at', null)
      .order('priority')
      .order('created_at'),
    client.from('goal_contributions').select('id, goal_id, amount, occurred_on, note, transaction_id').order('occurred_on').order('created_at'),
  ]);
  if (goals.error) throw goals.error;
  if (contributions.error) throw contributions.error;
  const byGoal = new Map<string, GoalContribution[]>();
  for (const r of contributions.data as Row[]) {
    const c: GoalContribution = {
      id: String(r.id),
      goalId: String(r.goal_id),
      amount: fromWire(r.amount),
      occurredOn: String(r.occurred_on),
      note: str(r.note),
      transactionId: str(r.transaction_id),
    };
    byGoal.set(c.goalId, [...(byGoal.get(c.goalId) ?? []), c]);
  }
  return (goals.data as Row[]).map((r) => {
    const list = byGoal.get(String(r.id)) ?? [];
    return {
      id: String(r.id),
      name: String(r.name),
      target: fromWire(r.target_amount),
      currency: String(r.currency).trim(),
      deadline: str(r.deadline),
      priority: Number(r.priority ?? 1),
      plannedMonthly: amountOrNull(r.planned_monthly),
      walletId: str(r.wallet_id),
      completedAt: str(r.completed_at),
      saved: list.reduce((a, c) => a + c.amount, 0),
      contributions: list,
    };
  });
}

/** Motorun hedef değerlendirmesi için girdi. */
export function toEngineGoal(g: SavingsGoal): Goal {
  return {
    id: g.id,
    name: g.name,
    target: g.target,
    saved: Math.max(0, g.saved),
    priority: g.priority,
    ...(g.deadline ? { deadline: g.deadline } : {}),
    ...(g.plannedMonthly !== null ? { plannedMonthly: g.plannedMonthly } : {}),
  };
}

export interface GoalInput {
  name: string;
  target: Minor;
  currency: CurrencyCode;
  deadline: LocalDate | null;
  priority: number;
  plannedMonthly: Minor | null;
  walletId: string;
}

export async function saveGoal(client: SupabaseClient, userId: string, id: string, input: GoalInput, existing: boolean): Promise<void> {
  const values = {
    name: input.name.trim(),
    target_amount: toWire(input.target),
    currency: input.currency,
    deadline: input.deadline,
    priority: input.priority,
    planned_monthly: input.plannedMonthly === null ? null : toWire(input.plannedMonthly),
    wallet_id: input.walletId,
  };
  const { error } = existing
    ? await client.from('goals').update(values).eq('id', id)
    : await client.from('goals').insert({ ...values, id, user_id: userId });
  // Yeni hedefte aynı kimlikle tekrar deneme: ilk istek ulaşmıştır.
  if (error && !(error.code === '23505' && !existing)) throw error;
}

/** Hedefi kapatır/yeniden açar ya da listeden kaldırır; katkı geçmişi ve transferler korunur. */
export async function setGoalState(client: SupabaseClient, id: string, state: 'completed' | 'active' | 'deleted'): Promise<void> {
  const now = new Date().toISOString();
  const values = state === 'deleted' ? { deleted_at: now } : { completed_at: state === 'completed' ? now : null };
  const { error } = await client.from('goals').update(values).eq('id', id);
  if (error) throw error;
}

export interface ContributionInput {
  id: string;
  transactionId: string;
  goalId: string;
  amount: Minor;
  date: LocalDate;
  note?: string;
  /** Verilirse para bu cüzdan ile hedefin cüzdanı arasında taşınır. */
  otherWalletId: string | null;
}

export async function addContribution(client: SupabaseClient, c: ContributionInput): Promise<void> {
  const { error } = await client.rpc('add_goal_contribution', {
    p: {
      id: c.id,
      goal_id: c.goalId,
      amount: toWire(c.amount),
      occurred_on: c.date,
      note: c.note?.trim() || null,
      other_wallet_id: c.otherWalletId,
      transaction_id: c.otherWalletId ? c.transactionId : null,
    },
  });
  if (error) throw error;
}

export async function removeContribution(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('remove_goal_contribution', { p_contribution_id: id });
  if (error) throw error;
}

// --- Kategori bütçeleri ------------------------------------------------------

export interface CategoryLimit {
  categoryId: string;
  limit: Minor;
  currency: CurrencyCode;
  /** Uyarı eşiği, onbinde (8000 = %80). */
  warnAtBp: number;
}

export async function fetchCategoryLimits(client: SupabaseClient): Promise<CategoryLimit[]> {
  const { data, error } = await client.from('category_budgets').select('category_id, limit_amount, currency, warn_at_bp');
  if (error) throw error;
  return (data as Row[]).map((r) => ({
    categoryId: String(r.category_id),
    limit: fromWire(r.limit_amount),
    currency: String(r.currency).trim(),
    warnAtBp: Number(r.warn_at_bp),
  }));
}

export async function saveCategoryLimit(client: SupabaseClient, userId: string, limit: CategoryLimit): Promise<void> {
  const { error } = await client.from('category_budgets').upsert(
    {
      user_id: userId,
      category_id: limit.categoryId,
      limit_amount: toWire(limit.limit),
      currency: limit.currency,
      warn_at_bp: limit.warnAtBp,
    },
    { onConflict: 'user_id,category_id' },
  );
  if (error) throw error;
}

export async function removeCategoryLimit(client: SupabaseClient, categoryId: string): Promise<void> {
  const { error } = await client.from('category_budgets').delete().eq('category_id', categoryId);
  if (error) throw error;
}
