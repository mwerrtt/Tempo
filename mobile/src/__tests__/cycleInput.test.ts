import { cycleSeries, evaluateCycle, type Entry } from '@tempo/financial-engine';

import { buildCycleContext } from '../data/cycleInput';
import type { DebtRecord } from '../data/debts';
import type { Category, LedgerRow, Plans, Wallet } from '../data/finance';
import type { GoalContribution, SavingsGoal } from '../data/planning';

/** Sentetik senaryo (TEST_PLAN Faz 3 kabul): 30.000 TL gelir, 12.000 TL sabit gider, 3.000 TL tüketim. */
const TL = (major: number) => major * 100;

const cat = (id: string, kind: Category['kind'], spendingClass: Category['spendingClass'] = null): Category => ({
  id,
  systemKey: id,
  name: null,
  kind,
  spendingClass,
  paceExempt: false,
  sortOrder: 0,
  archivedAt: null,
});
const categories = [cat('salary', 'income'), cat('rent', 'expense', 'fixed'), cat('groceries', 'expense', 'variable'), cat('dining', 'expense', 'discretionary')];

const wallet = (id: string, balance: number, extra: Partial<Wallet> = {}): Wallet => ({
  id,
  name: id,
  kind: 'bank',
  currency: 'TRY',
  isSpendable: true,
  creditLimit: null,
  statementDay: null,
  paymentDueDay: null,
  sortOrder: 0,
  archivedAt: null,
  balance,
  entryCount: 1,
  ...extra,
});

const w = (id: string, amount: number, currency = 'TRY'): Entry => ({ account: { type: 'wallet', id }, amount, currency });
const c = (id: string, amount: number, currency = 'TRY'): Entry => ({ account: { type: 'category', id }, amount, currency });

let seq = 0;
const row = (kind: LedgerRow['kind'], date: string, entries: Entry[], extra: Partial<LedgerRow> = {}): LedgerRow => ({
  id: `t${++seq}`,
  kind,
  occurredOn: date,
  description: null,
  createdAt: `2026-12-01T00:00:${String(seq).padStart(2, '0')}Z`,
  reversesId: null,
  replacesId: null,
  reversedBy: null,
  replacedBy: null,
  commitmentId: null,
  incomeSourceId: null,
  plannedOn: null,
  unplannedEssential: false,
  installmentCount: null,
  installmentFirstDue: null,
  fx: null,
  reporting: null,
  entries,
  ...extra,
});

const plans: Plans = {
  incomes: [
    {
      id: 'inc',
      name: 'Maaş',
      amount: TL(30_000),
      currency: 'TRY',
      certainty: 'confirmed',
      recurrence: { freq: 'monthly', start: '2026-01-01', dayOfMonth: 1 },
      walletId: 'bank',
      categoryId: 'salary',
    },
  ],
  commitments: [
    {
      id: 'kira',
      name: 'Kira',
      kind: 'rent',
      amount: TL(12_000),
      currency: 'TRY',
      recurrence: { freq: 'monthly', start: '2026-01-03', dayOfMonth: 3 },
      cashImpact: true,
      walletId: 'bank',
      categoryId: 'rent',
      reminderDays: null,
    },
  ],
};

const settings = { payday: 1, adjust: 'none' as const };
const today = '2026-12-05';

function scenario() {
  seq = 0;
  const salary = row('income', '2026-12-01', [w('bank', TL(30_000)), c('salary', -TL(30_000))], { incomeSourceId: 'inc', plannedOn: '2026-12-01' });
  const rent = row('expense', '2026-12-03', [w('bank', -TL(12_000)), c('rent', TL(12_000))], { commitmentId: 'kira', plannedOn: '2026-12-03' });
  const groceries = row('expense', '2026-12-04', [w('bank', -TL(3_000)), c('groceries', TL(3_000))]);
  return { salary, rent, groceries, ledger: [salary, rent, groceries] };
}

describe('dönem girdisi (kabul senaryosu)', () => {
  it('30.000 gelir, 12.000 sabit, 3.000 tüketim: plan ve günlük tutar', () => {
    const { ledger } = scenario();
    const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets: [wallet('bank', TL(15_000))], categories, plans, ledger });
    const ev = evaluateCycle(ctx.input);

    expect(ctx.cycle).toMatchObject({ start: '2026-12-01', end: '2027-01-01', lengthDays: 31 });
    // Maaş planı bağlı işlemle karşılandı: iki kez sayılmaz.
    expect(ev.plan.plannedIncome).toBe(TL(30_000));
    expect(ev.plan.receivedIncome).toBe(TL(30_000));
    expect(ev.plan.expectedIncomeRemaining).toBe(0);
    // Kira bağlı gider: taahhüt ödendi, tempo yargısına girmez.
    expect(ev.plan.commitmentsTotal).toBe(TL(12_000));
    expect(ev.plan.commitmentsRemaining).toBe(0);
    expect(ev.breakdown.linkedToCommitments).toBe(TL(12_000));
    expect(ev.plan.discretionaryPool).toBe(TL(18_000));
    expect(ev.breakdown.pacedThroughToday).toBe(TL(3_000));
    expect(ev.allowance.remainingPlan).toBe(TL(15_000));
    // 5–31 Aralık: 27 gün; 15.000 / 27 = 555,555… → motor aşağı yuvarlar (planı aşırmaz).
    expect(ev.allowance.remainingDays).toBe(27);
    expect(ev.allowance.dailyAllowance).toBe(55_555);
    expect(ev.allowance.leftToday).toBe(55_555);
    expect(ctx.input.spendableCash).toBe(TL(15_000));
    // Grafik aynı girdiden: dönem sonu tahmini rakamlarla aynı.
    const series = cycleSeries(ctx.input, ev);
    expect(series?.points).toHaveLength(31);
    expect(series?.paceEnd).toBe(ev.projection?.atCurrentPace);
  });

  it('bağsız gelir alınmış sayılır; bağsız plan beklenen kalır', () => {
    const { rent, groceries } = scenario();
    const bonus = row('income', '2026-12-02', [w('bank', TL(1_000)), c('salary', -TL(1_000))]);
    const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets: [wallet('bank', TL(-14_000))], categories, plans, ledger: [bonus, rent, groceries] });
    const ev = evaluateCycle(ctx.input);
    expect(ev.plan.receivedIncome).toBe(TL(1_000));
    expect(ev.plan.expectedIncomeRemaining).toBe(TL(30_000));
    expect(ctx.occurrences.find((o) => o.kind === 'income')?.settledBy).toBeNull();
  });

  it('ters kaydı olan işlem ve ters kayıt birlikte çıkarılır; düzeltmenin yenisi sayılır', () => {
    const { salary, rent, groceries } = scenario();
    const reversed = { ...groceries, reversedBy: 'rev', replacedBy: 'new' };
    const reversal = row('expense', groceries.occurredOn, [w('bank', TL(3_000)), c('groceries', -TL(3_000))], { id: 'rev', reversesId: groceries.id });
    const replacement = row('expense', groceries.occurredOn, [w('bank', -TL(2_500)), c('groceries', TL(2_500))], { id: 'new', replacesId: groceries.id });
    const ctx = buildCycleContext({
      settings,
      today,
      currency: 'TRY',
      wallets: [wallet('bank', TL(15_500))],
      categories,
      plans,
      ledger: [salary, rent, reversed, reversal, replacement],
    });
    const ev = evaluateCycle(ctx.input);
    expect(ev.breakdown.pacedThroughToday).toBe(TL(2_500));
    expect(ctx.activeRows.map((r) => r.id)).toEqual(['new', rent.id, salary.id]);
  });

  it('kart borcu nakitten düşer, limit sayılmaz; birikim ve yabancı para katılmaz', () => {
    const { ledger } = scenario();
    const ctx = buildCycleContext({
      settings,
      today,
      currency: 'TRY',
      wallets: [
        wallet('bank', TL(15_000)),
        wallet('card', -TL(2_000), { kind: 'credit_card', creditLimit: TL(50_000) }),
        wallet('save', TL(70_000), { kind: 'savings', isSpendable: false }),
        wallet('usd', 150_000, { currency: 'USD' }),
      ],
      categories,
      plans,
      ledger,
    });
    expect(ctx.input.spendableCash).toBe(TL(13_000));
    expect(ctx.foreignWallets.map((x) => x.id)).toEqual(['usd']);
  });

  it('cüzdan yoksa nakit bilinmiyor: tahmin ve grafik yok, uydurma rakam yok', () => {
    const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets: [], categories, plans, ledger: [] });
    const ev = evaluateCycle(ctx.input);
    expect(ctx.input.spendableCash).toBeUndefined();
    expect(ev.projection).toBeNull();
    expect(cycleSeries(ctx.input, ev)).toBeNull();
  });

  it('başka para birimindeki plan hesaba girmez, sayısı bildirilir', () => {
    const ctx = buildCycleContext({
      settings,
      today,
      currency: 'TRY',
      wallets: [wallet('bank', 0)],
      categories,
      plans: { incomes: [{ ...plans.incomes[0]!, currency: 'EUR' }], commitments: [] },
      ledger: [],
    });
    expect(ctx.foreignPlanCount).toBe(1);
    expect(ctx.input.incomes).toEqual([]);
  });

  it('erken yatan maaş (dönem başından önce) yine planı karşılar, iki kez sayılmaz', () => {
    seq = 0;
    const early = row('income', '2026-11-29', [w('bank', TL(30_000)), c('salary', -TL(30_000))], { incomeSourceId: 'inc', plannedOn: '2026-12-01' });
    const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets: [wallet('bank', TL(30_000))], categories, plans: { ...plans, commitments: [] }, ledger: [early] });
    const ev = evaluateCycle(ctx.input);
    expect(ev.plan.plannedIncome).toBe(TL(30_000));
    expect(ev.plan.expectedIncomeRemaining).toBe(0);
  });

  it('planı sonlandırılmış bağlı kayıtlar kaybolmaz: gelir alınmış, gider bağsız sayılır', () => {
    const { ledger } = scenario();
    const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets: [wallet('bank', TL(15_000))], categories, plans: { incomes: [], commitments: [] }, ledger });
    const ev = evaluateCycle(ctx.input);
    expect(ev.plan.receivedIncome).toBe(TL(30_000));
    expect(ev.breakdown.linkedToCommitments).toBe(0);
    // Kira sabit sınıfta: tempo yargısına girmez ama havuzdan düşer.
    expect(ev.breakdown.exemptThroughToday).toBe(TL(12_000));
    expect(ev.allowance.remainingPlan).toBe(TL(15_000));
  });
});

describe('hedef, bütçe, borç ve taksit (Faz 4–6)', () => {
  const base = { settings, today, currency: 'TRY', categories, plans };
  const contribution = (amount: number, extra: Partial<GoalContribution> = {}): GoalContribution => ({
    id: `k${amount}`,
    goalId: 'g1',
    amount,
    occurredOn: '2026-12-04',
    note: null,
    transactionId: null,
    ...extra,
  });
  const goal = (contributions: GoalContribution[], extra: Partial<SavingsGoal> = {}): SavingsGoal => ({
    id: 'g1',
    name: 'Tatil',
    target: TL(20_000),
    currency: 'TRY',
    deadline: null,
    priority: 1,
    plannedMonthly: TL(2_000),
    walletId: 'birikim',
    completedAt: null,
    saved: contributions.reduce((a, x) => a + x.amount, 0),
    contributions,
    ...extra,
  });
  const savings = (balance: number) => wallet('birikim', balance, { kind: 'savings', isSpendable: false });

  it('planlanan birikim dönemden ayrılır; transferle yapılan katkı ikinci kez düşmez', () => {
    const { ledger } = scenario();
    const before = evaluateCycle(buildCycleContext({ ...base, wallets: [wallet('bank', TL(15_000)), savings(0)], ledger, goals: [goal([])] }).input);
    expect(before.plan.discretionaryPool).toBe(TL(16_000));
    expect(before.allowance.cashCapacityAfterToday).toBe(TL(13_000));

    const move = row('transfer', '2026-12-04', [w('bank', -TL(2_000)), w('birikim', TL(2_000))]);
    const after = evaluateCycle(
      buildCycleContext({
        ...base,
        wallets: [wallet('bank', TL(13_000)), savings(TL(2_000))],
        ledger: [...ledger, move],
        goals: [goal([contribution(TL(2_000), { transactionId: move.id })])],
      }).input,
    );
    expect(after.plan.discretionaryPool).toBe(TL(16_000));
    expect(after.allowance.cashCapacityAfterToday).toBe(TL(13_000));
  });

  it('birikim cüzdanında zaten duran para hedefe bağlanınca planı karşılar, gelirden fazlasını düşmez', () => {
    const { ledger } = scenario();
    const ev = evaluateCycle(
      buildCycleContext({ ...base, wallets: [wallet('bank', TL(15_000)), savings(TL(9_000))], ledger, goals: [goal([contribution(TL(9_000))])] }).input,
    );
    expect(ev.plan.savingsReserved).toBe(TL(2_000));
    expect(ev.plan.savingsRemaining).toBe(0);
  });

  it('harcanabilir cüzdanda hedefe ayrılan tutar nakit sayılmaz; hedef kapanınca serbest kalır', () => {
    const { ledger } = scenario();
    const g = goal([contribution(TL(5_000), { occurredOn: '2026-11-10' })], { walletId: 'bank', plannedMonthly: null });
    const cash = (x: SavingsGoal) => buildCycleContext({ ...base, wallets: [wallet('bank', TL(15_000))], ledger, goals: [x] }).input.spendableCash;
    expect(cash(g)).toBe(TL(10_000));
    expect(cash({ ...g, completedAt: '2026-12-01T00:00:00Z' })).toBe(TL(15_000));
  });

  const debt = (direction: DebtRecord['direction'], dueOn: string): DebtRecord => ({
    id: `d-${direction}`,
    direction,
    principal: TL(1_000),
    currency: 'TRY',
    createdOn: '2026-11-01',
    dueOn,
    person: 'Kişi 1',
    counterpartyId: 'k1',
    note: null,
    events: [],
  });

  it('vadesi bu dönemdeki (ya da geçmiş) borcum nakitten ayrılır; alacağım tahsil edilene dek sayılmaz', () => {
    const { ledger } = scenario();
    const cap = (debts: DebtRecord[]) =>
      evaluateCycle(buildCycleContext({ ...base, wallets: [wallet('bank', TL(15_000))], ledger, debts }).input).allowance.cashCapacityAfterToday;
    expect(cap([])).toBe(TL(15_000));
    expect(cap([debt('borrowed', '2026-12-20')])).toBe(TL(14_000));
    expect(cap([debt('borrowed', '2026-11-20')])).toBe(TL(14_000));
    expect(cap([debt('borrowed', '2027-01-20')])).toBe(TL(15_000));
    expect(cap([debt('lent', '2026-12-20')])).toBe(TL(15_000));
  });

  it('taksitli alışveriş: ilk taksit bu dönemin harcaması, kalanlar vade döneminin sabit gideri; toplam bir kez sayılır', () => {
    const card = (balance: number) => wallet('kart', balance, { kind: 'credit_card' });
    const plan = { installmentCount: 3, installmentFirstDue: '2026-12-15' };
    const buy = row('expense', '2026-12-04', [w('kart', -TL(3_000)), c('dining', TL(3_000))], plan);
    const purchase = { id: buy.id, kind: 'expense' as const, date: buy.occurredOn, entries: buy.entries, installmentPlan: { count: 3, firstDueOn: '2026-12-15' } };
    const { salary, rent } = scenario();
    const now = buildCycleContext({ ...base, wallets: [wallet('bank', TL(18_000)), card(-TL(3_000))], ledger: [salary, rent, buy], installmentPurchases: [purchase] });
    const first = evaluateCycle(now.input);
    expect(first.breakdown.pacedThroughToday).toBe(TL(1_000));
    expect(now.input.spendableCash).toBe(TL(17_000));
    expect(now.installments).toEqual([]);

    // Ocak dönemi: ikinci taksit sabit gider, kart borcunda yalnızca iki taksit kaldı.
    const next = buildCycleContext({
      ...base,
      today: '2027-01-02',
      wallets: [wallet('bank', TL(17_000)), card(-TL(2_000))],
      ledger: [],
      installmentPurchases: [purchase],
    });
    expect(next.installments).toMatchObject([{ dueDate: '2027-01-15', amount: TL(1_000), installmentNumber: 2, installmentCount: 3 }]);
    expect(evaluateCycle(next.input).plan.commitmentsTotal).toBe(TL(13_000));
    expect(next.input.spendableCash).toBe(TL(16_000));
  });

  it('kategori bütçesi yalnızca aynı para biriminde uygulanır', () => {
    const { ledger } = scenario();
    const limit = { categoryId: 'groceries', limit: TL(3_500), warnAtBp: 8_000 };
    const cats = (currency: string) =>
      evaluateCycle(buildCycleContext({ ...base, wallets: [wallet('bank', TL(15_000))], ledger, limits: [{ ...limit, currency }] }).input).categories;
    expect(cats('TRY')).toMatchObject([{ spent: TL(3_000), remaining: TL(500), state: 'warning' }]);
    expect(cats('USD')).toEqual([]);
  });
});
