import { dailyRhythm, evaluateCycle, type LedgerTransaction } from '@tempo/financial-engine';

import { buildFinancialCalendar } from '../data/calendarView';
import { buildCycleContext } from '../data/cycleInput';
import type { DebtRecord } from '../data/debts';
import type { LedgerRow, Wallet } from '../data/finance';
import type { CycleView } from '../data/hooks';
import { basePlans, cat, ce, ledgerRow, TL, wallet, we } from '../test-utils/ledgerFixtures';

const settings = { payday: 1, adjust: 'none' as const };
const today = '2026-12-10';
const categories = [cat('salary', 'income'), cat('rent', 'expense', 'fixed'), cat('groceries', 'expense', 'variable')];
const salary = ledgerRow('income', '2026-12-01', [we('bank', TL(30_000)), ce('salary', TL(-30_000))], { incomeSourceId: 'inc', plannedOn: '2026-12-01' });
const rent = ledgerRow('expense', '2026-12-03', [we('bank', TL(-12_000)), ce('rent', TL(12_000))], { commitmentId: 'kira', plannedOn: '2026-12-03' });

const debt = (id: string, direction: 'lent' | 'borrowed', dueOn: string): DebtRecord => ({
  id,
  direction,
  principal: TL(1_500),
  currency: 'TRY',
  createdOn: '2026-12-02',
  dueOn,
  person: 'Kişi 1',
  counterpartyId: 'p1',
  note: null,
  events: [],
});

function calendarOf(ledger: LedgerRow[], wallets: Wallet[], debts: DebtRecord[] = [], purchases: LedgerTransaction[] = []) {
  const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets, categories, plans: basePlans, ledger, debts, installmentPurchases: purchases });
  const evaluation = evaluateCycle(ctx.input);
  const view: CycleView = {
    today,
    isCurrent: true,
    currency: 'TRY',
    ctx,
    evaluation,
    series: null,
    rhythm: dailyRhythm(ctx.input, evaluation),
    wallets,
    categories,
    plans: basePlans,
    goals: [],
    limits: [],
    debts: { debts, people: [] },
    installmentPurchases: purchases,
  };
  return { ...buildFinancialCalendar(view, settings, purchases), atPlan: view.evaluation.projection?.atPlan ?? null };
}
const planned = (c: ReturnType<typeof calendarOf>, date: string) => (c.days.get(date)?.planned ?? []).map((p) => [p.kind, p.amount]);

describe('finansal takvim', () => {
  it('kaydedilmiş maaş ve kira yeniden planlanmaz; sonraki dönemde yalnızca vadeler görünür', () => {
    const c = calendarOf([salary, rent], [wallet('bank', TL(18_000))]);
    expect([c.start, c.cycleEnd, c.end]).toEqual(['2026-12-01', '2027-01-01', '2027-02-01']);
    expect(c.days.size).toBe(62);
    expect(planned(c, '2026-12-01')).toEqual([]);
    expect(c.days.get('2026-12-03')?.actualNet).toBe(TL(-12_000));
    expect(planned(c, '2027-01-01')).toEqual([['payday', TL(30_000)]]);
    expect(planned(c, '2027-01-03')).toEqual([['rent', TL(12_000)]]);
    // Bugün ekranındaki "Planda" tutarıyla kuruşu kuruşuna aynı.
    expect(c.cashAtEnd).toBe(c.atPlan);
    // Sonraki dönem için nakit tahmini yapılmaz.
    expect(c.days.get('2027-01-01')?.projectedCashEnd).toBeNull();
  });

  it('geciken kira bugün beklenir ve nakitten bir kez düşer', () => {
    const paid = calendarOf([salary, rent], [wallet('bank', TL(18_000))]);
    const late = calendarOf([salary], [wallet('bank', TL(30_000))]);
    expect(planned(late, today)).toEqual([['rent', TL(12_000)]]);
    expect(planned(late, '2026-12-03')).toEqual([]);
    expect(late.cashAtEnd).toBe(paid.cashAtEnd);
  });

  it('borç ödemesi nakitten düşer, alacak gösterilir ama nakde katılmaz', () => {
    const wallets = [wallet('bank', TL(18_000))];
    const lent = calendarOf([salary, rent], wallets, [debt('d1', 'lent', '2026-12-20')]);
    expect(planned(lent, '2026-12-20')).toEqual([['receivable', TL(1_500)]]);
    expect(lent.cashAtEnd).toBe(calendarOf([salary, rent], wallets).cashAtEnd);

    const owed = calendarOf([salary, rent], wallets, [debt('d2', 'borrowed', '2026-12-20')]);
    expect(owed.cashAtEnd).toBe(owed.atPlan);
    const cash = (date: string) => owed.days.get(date)?.projectedCashEnd ?? 0;
    const drop = cash('2026-12-19') - cash('2026-12-20') - TL(1_500);
    expect(Math.abs(drop - owed.dailyEstimate)).toBeLessThanOrEqual(1);
  });

  it('kart taksiti vadesinde görünür ama kart borcunda sayıldığı için nakdi ikinci kez düşürmez', () => {
    const buy = ledgerRow('expense', '2026-12-05', [we('card', TL(-900)), ce('groceries', TL(900))]);
    const purchase: LedgerTransaction = {
      id: buy.id,
      date: buy.occurredOn,
      kind: 'expense',
      description: 'Alışveriş',
      entries: buy.entries,
      installmentPlan: { count: 3, firstDueOn: '2026-11-28' },
    };
    const c = calendarOf([salary, rent, buy], [wallet('bank', TL(18_000)), wallet('card', TL(-900), { kind: 'credit_card' })], [], [purchase]);
    expect(planned(c, '2026-12-28')).toEqual([['card_payment', TL(300)]]);
    const cash = (date: string) => c.days.get(date)?.projectedCashEnd ?? 0;
    expect(Math.abs(cash('2026-12-27') - cash('2026-12-28') - c.dailyEstimate)).toBeLessThanOrEqual(1);
    expect(c.cashAtEnd).toBe(c.atPlan);
  });

  it('cüzdan yoksa nakit tahmini uydurulmaz', () => {
    const c = calendarOf([], []);
    expect(c.cashAtEnd).toBeNull();
    expect([...c.days.values()].every((d) => d.projectedCashEnd === null)).toBe(true);
  });
});
