import {
  addDays,
  buildCalendar,
  compareDates,
  installmentCommitments,
  maxDate,
  nextCycle,
  occurrenceDetails,
  sumMinor,
  type ActualItem,
  type CalendarDay,
  type LedgerTransaction,
  type LocalDate,
  type Minor,
  type PlannedItem,
  type PlannedKind,
} from '@tempo/financial-engine';

import type { CycleSettings } from './account';
import { openDebtDues } from './cycleInput';
import { walletClass } from './finance';
import type { CycleView } from './hooks';

export interface FinancialCalendar {
  days: Map<LocalDate, CalendarDay>;
  start: LocalDate;
  /** Bu dönemin sonu (hariç); nakit tahmini buraya kadardır. */
  cycleEnd: LocalDate;
  /** Takvimin sonu (hariç): sonraki dönemin sonu. */
  end: LocalDate;
  /** Dönemin son gününde beklenen nakit; cüzdan yoksa `null`. */
  cashAtEnd: Minor | null;
  billsRemaining: Minor;
  /** Yalnızca su düzeyini ölçeklemek için en yüksek günlük nakit. */
  peak: Minor;
  dailyEstimate: Minor;
}

const COMMITMENT_KIND: Record<string, PlannedKind> = { rent: 'rent', subscription: 'subscription', loan: 'debt_payment' };

/**
 * Bu dönem için nakit izdüşümü, sonraki dönem için yalnızca bilinen vadeler.
 * Sonraki dönemin günlük harcaması bilinmediğinden orada tutar tahmin edilmez.
 * Alacak ve tahmini gelir gösterilir ama nakde katılmaz.
 */
export function buildFinancialCalendar(view: CycleView, settings: CycleSettings, installmentPurchases: readonly LedgerTransaction[]): FinancialCalendar {
  const { ctx, currency, today, plans, evaluation, goals, debts, wallets } = view;
  const { cycle } = ctx;
  const next = nextCycle({ type: 'monthly', payday: settings.payday, adjust: settings.adjust }, cycle);
  const soon = (d: LocalDate) => maxDate(d, today);
  const planned: PlannedItem[] = [];

  // Bu dönemin bekleyen oluşumları; vadesi geçen ama kaydedilmeyen bugün beklenir.
  for (const o of ctx.occurrences) {
    if (o.settledBy) continue;
    const kind = o.kind === 'income' ? 'payday' : (COMMITMENT_KIND[plans.commitments.find((c) => c.id === o.planId)?.kind ?? ''] ?? 'bill');
    planned.push({
      id: o.key,
      date: soon(o.dueOn),
      kind,
      label: o.name,
      amount: o.amount,
      direction: o.kind === 'income' ? 'in' : 'out',
      certain: o.kind === 'commitment' || o.certainty === 'confirmed',
      ...(o.cashImpact === false ? { affectsCash: false } : {}),
    });
  }
  // Sonraki dönem: planların kuralları.
  for (const s of plans.incomes) {
    if (!s.recurrence || s.currency !== currency) continue;
    for (const o of occurrenceDetails(s.recurrence, next.start, next.end)) {
      planned.push({ id: `${s.id}:${o.scheduledOn}`, date: o.dueOn, kind: 'payday', label: s.name, amount: s.amount, direction: 'in', certain: s.certainty === 'confirmed' });
    }
  }
  for (const c of plans.commitments) {
    if (c.currency !== currency) continue;
    for (const o of occurrenceDetails(c.recurrence, next.start, next.end)) {
      planned.push({ id: `${c.id}:${o.scheduledOn}`, date: o.dueOn, kind: COMMITMENT_KIND[c.kind] ?? 'bill', label: c.name, amount: c.amount, direction: 'out', certain: true });
    }
  }
  // Kart taksitleri: borç zaten kart bakiyesinde, nakit etkisi ikinci kez sayılmaz.
  for (const i of installmentCommitments(installmentPurchases, { start: today, endExclusive: next.end }, currency)) {
    const label = installmentPurchases.find((p) => p.id === i.transactionId)?.description ?? '';
    planned.push({ id: i.id, date: i.dueDate, kind: 'card_payment', label, amount: i.amount, direction: 'out', certain: true, affectsCash: false });
  }
  for (const d of debts.debts) {
    if (d.currency !== currency) continue;
    for (const due of openDebtDues(d, today)) {
      const lent = d.direction === 'lent';
      planned.push({
        id: `${d.id}:${due.dueOn}`,
        date: soon(due.dueOn),
        kind: lent ? 'receivable' : 'debt_payment',
        label: d.person,
        amount: due.amount,
        direction: lent ? 'in' : 'out',
        certain: !lent,
      });
    }
  }
  // Birikim planının kalan kısmı dönemin son gününe yazılır.
  for (const s of ctx.input.savings) {
    const left = s.planned - s.contributed;
    const goal = goals.find((g) => g.id === s.goalId);
    if (left > 0 && goal) planned.push({ id: `goal:${goal.id}`, date: soon(addDays(cycle.end, -1)), kind: 'savings', label: goal.name, amount: left, direction: 'out', certain: true });
  }

  const cashWallets = new Set(wallets.filter((w) => w.currency === currency && walletClass(w) !== 'restricted').map((w) => w.id));
  const actual: ActualItem[] = ctx.activeRows.map((r) => ({
    id: r.id,
    date: r.occurredOn,
    label: r.description ?? '',
    cashEffect: sumMinor(r.entries.filter((e) => e.account.type === 'wallet' && cashWallets.has(e.account.id)).map((e) => e.amount)),
  }));

  const dailyEstimate = evaluation.allowance.dailyFromTomorrow;
  const projected = buildCalendar({
    from: cycle.start,
    toExclusive: cycle.end,
    today,
    currentCash: ctx.input.spendableCash ?? 0,
    actual,
    planned: planned.filter((p) => compareDates(p.date, cycle.end) < 0),
    dailyDiscretionaryEstimate: Math.max(0, dailyEstimate),
    // Kuruşu kuruşuna: dönem sonu Bugün'deki "Planda" tutarıyla aynı olmalı.
    discretionaryTotal: Math.max(0, evaluation.allowance.effectiveRemaining - evaluation.breakdown.spentToday),
  });
  const later = buildCalendar({ from: next.start, toExclusive: next.end, today, currentCash: 0, actual: [], planned, dailyDiscretionaryEstimate: 0 });
  const hasCash = ctx.input.spendableCash !== undefined;
  const all = [
    ...projected.map((d) => (hasCash ? d : { ...d, projectedCashEnd: null })),
    ...later.map((d) => ({ ...d, projectedCashEnd: null })),
  ];
  return {
    days: new Map(all.map((d) => [d.date, d])),
    start: cycle.start,
    cycleEnd: cycle.end,
    end: next.end,
    cashAtEnd: hasCash ? (projected.at(-1)?.projectedCashEnd ?? null) : null,
    billsRemaining: evaluation.plan.commitmentsRemaining,
    peak: Math.max(1, ...projected.map((d) => d.projectedCashEnd ?? 0)),
    dailyEstimate,
  };
}
