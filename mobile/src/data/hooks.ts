import { cycleSeries, dailyRhythm, evaluateCycle, type CycleEvaluation, type CycleSeries, type DailyRhythm, type LedgerTransaction, type LocalDate } from '@tempo/financial-engine';
import { useCallback, useMemo, useState } from 'react';

import { useAccount } from '../auth/AuthProvider';
import { dataErrorKey } from '../auth/errors';
import { t, type MessageKey } from '../i18n';
import { tr } from '../i18n/tr';
import { todayIn } from '../lib/dates';
import { buildCycleContext, cycleRange, type CycleContext } from './cycleInput';
import { fetchDebts, type DebtData } from './debts';
import { fetchAllInRange, fetchCategories, fetchOpenInstallments, fetchPlans, fetchWallets, type Category, type LedgerRow, type Plans, type Wallet } from './finance';
import { fetchGroup, fetchGroups, type GroupDetail, type GroupSummary } from './groups';
import { fetchCategoryLimits, fetchGoals, type CategoryLimit, type SavingsGoal } from './planning';
import { KEYS, useFinance, useResource, type ResourceState } from './store';

export const useWallets = () => useResource<Wallet[]>(KEYS.wallets, fetchWallets);
export const useCategories = () => useResource<Category[]>(KEYS.categories, fetchCategories);
export const usePlans = () => useResource<Plans>(KEYS.plans, fetchPlans);
export const useGoals = () => useResource<SavingsGoal[]>(KEYS.goals, fetchGoals);
export const useCategoryLimits = () => useResource<CategoryLimit[]>(KEYS.limits, fetchCategoryLimits);
export const useDebts = () => useResource<DebtData>(KEYS.debts, fetchDebts);

/** Sistem kategorisinin yerel adı (ADR-023); özel kategoride kullanıcının verdiği ad. */
export function categoryLabel(c: Pick<Category, 'name' | 'systemKey'> | undefined): string {
  if (!c) return t('category.unnamed');
  if (c.name) return c.name;
  const key = `category.${c.systemKey ?? ''}`;
  return key in tr ? t(key as MessageKey) : t('category.unnamed');
}

type Combined<T> = { status: 'loading' | 'ready' | 'error'; data: T | undefined; error: unknown; refreshing: boolean; refresh(): Promise<void> };

/** Birden çok kaynağı tek durumda birleştirir: biri yükleniyorsa yükleniyor, biri hatalıysa hata. */
export function combine<T extends unknown[]>(
  states: { [K in keyof T]: ResourceState<T[K]> & { refresh(): Promise<void> } },
): Combined<T> {
  const list = states as unknown as (ResourceState<unknown> & { refresh(): Promise<void> })[];
  const failed = list.find((s) => s.status === 'error');
  const loading = list.some((s) => s.status === 'loading');
  const data = list.every((s) => s.data !== undefined) ? (list.map((s) => s.data) as T) : undefined;
  return {
    status: failed ? 'error' : loading || !data ? 'loading' : 'ready',
    data,
    error: failed?.error ?? list.find((s) => s.error)?.error ?? null,
    refreshing: list.some((s) => s.refreshing),
    refresh: async () => {
      await Promise.all(list.map((s) => s.refresh()));
    },
  };
}

export interface CycleView {
  /** Değerlendirme günü: içinde bulunulan dönemde bugün, geçmiş dönemde dönemin son günü. */
  today: LocalDate;
  /** İçinde bulunulan dönem mi (geçmiş dönemde bakiye ve kalan bütçe gösterilmez)? */
  isCurrent: boolean;
  currency: string;
  ctx: CycleContext;
  evaluation: CycleEvaluation;
  series: CycleSeries | null;
  /** Dönemin gün gün harcaması ve planı (günlük vuruş şeridi). */
  rhythm: DailyRhythm;
  wallets: Wallet[];
  categories: Category[];
  plans: Plans;
  goals: SavingsGoal[];
  limits: CategoryLimit[];
  debts: DebtData;
  installmentPurchases: LedgerTransaction[];
}

type CycleSources = [Wallet[], Category[], Plans, LedgerRow[], SavingsGoal[], CategoryLimit[], DebtData, LedgerTransaction[]];

/**
 * Bugün, hızlı ekleme ve Analiz: dönem girdisi + motor değerlendirmesi. Dönem
 * ayarı yoksa `null`. `anchor` verilirse o günü içeren geçmiş dönem, son günü
 * "bugün" sayılarak değerlendirilir (Analiz'de önceki dönemler).
 */
export function useCycleView(anchor?: LocalDate | null): Combined<CycleSources> & { view: CycleView | null } {
  const { profile, cycle } = useAccount();
  const realToday = todayIn(profile.timezone);
  const today = anchor ?? realToday;
  const isCurrent = today === realToday;
  const range = cycle ? cycleRange(cycle, today) : null;
  const ledgerKey = range ? `${KEYS.ledger}:${range.fetchFrom}:${range.fetchTo}` : `${KEYS.ledger}:none`;
  const ledgerFetcher = useCallback(
    (client: Parameters<typeof fetchAllInRange>[0]) => (range ? fetchAllInRange(client, range.fetchFrom, range.fetchTo) : Promise.resolve([])),
    [range?.fetchFrom, range?.fetchTo], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const wallets = useWallets();
  const categories = useCategories();
  const plans = usePlans();
  const ledger = useResource(ledgerKey, ledgerFetcher);
  const goals = useGoals();
  const limits = useCategoryLimits();
  const debts = useDebts();
  const from = range?.cycle.start ?? today;
  const installments = useResource(`${KEYS.installments}:${from}`, (client) => fetchOpenInstallments(client, from));
  const combined = combine<CycleSources>([wallets, categories, plans, ledger, goals, limits, debts, installments]);

  const view = useMemo<CycleView | null>(() => {
    if (!cycle || !combined.data) return null;
    const [w, c, p, l, g, b, d, i] = combined.data;
    const ctx = buildCycleContext({
      settings: cycle,
      today,
      currency: profile.currency,
      wallets: w,
      categories: c,
      plans: p,
      ledger: l,
      goals: g,
      limits: b,
      debts: d.debts,
      installmentPurchases: i,
    });
    const evaluation = evaluateCycle(ctx.input);
    const series = isCurrent ? cycleSeries(ctx.input, evaluation) : null;
    const rhythm = dailyRhythm(ctx.input, evaluation);
    return { today, isCurrent, currency: profile.currency, ctx, evaluation, series, rhythm, wallets: w, categories: c, plans: p, goals: g, limits: b, debts: d, installmentPurchases: i };
  }, [combined.data, cycle, today, isCurrent, profile.currency]);

  return { ...combined, view };
}

/** Yazma eylemi: meşgul durumu, Türkçe hata anahtarı ve başarı sonrası geçersiz kılma. */
export function useAction() {
  const { invalidate } = useFinance();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const run = useCallback(
    async (name: string, fn: () => Promise<unknown>, invalidates: readonly string[] = []): Promise<boolean> => {
      setError(null);
      setBusy(name);
      try {
        await fn();
        if (invalidates.length) await invalidate(invalidates);
        return true;
      } catch (e) {
        setError(dataErrorKey(e));
        return false;
      } finally {
        setBusy(null);
      }
    },
    [invalidate],
  );
  return { busy, error, setError, run };
}

export function useGroups() {
  const { userId } = useFinance();
  return useResource<GroupSummary[]>(KEYS.groups, (client) => fetchGroups(client, userId));
}
export function useGroup(id: string) {
  const { userId } = useFinance();
  return useResource<GroupDetail | null>(`${KEYS.group}:${id}`, (client) => fetchGroup(client, userId, id));
}
