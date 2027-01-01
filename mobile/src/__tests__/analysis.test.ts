import { allocate, dailyRhythm, evaluateCycle } from '@tempo/financial-engine';

import { analyzePeriod, cashBreakdown, csvAmount, csvFileName, csvText, ledgerCsv, periodAnchor, SHARE_TOTAL_BP, shareText } from '../data/analysis';
import { buildCycleContext } from '../data/cycleInput';
import type { LedgerRow, Wallet } from '../data/finance';
import type { CycleView } from '../data/hooks';
import { basePlans, cat, ce, fxe, ledgerRow, resetSeq, TL, wallet, we } from '../test-utils/ledgerFixtures';

const categories = [
  cat('salary', 'income'),
  cat('rent', 'expense', 'fixed'),
  cat('groceries', 'expense', 'variable'),
  cat('dining', 'expense', 'discretionary'),
  cat('health', 'expense', 'fixed'),
];
const settings = { payday: 1, adjust: 'none' as const };

function viewOf(ledger: LedgerRow[], today: string, isCurrent = true, wallets: Wallet[] = [wallet('bank', TL(14_200))]): CycleView {
  const ctx = buildCycleContext({ settings, today, currency: 'TRY', wallets, categories, plans: basePlans, ledger });
  const evaluation = evaluateCycle(ctx.input);
  return { today, isCurrent, currency: 'TRY', ctx, evaluation, series: null, rhythm: dailyRhythm(ctx.input, evaluation), wallets, categories, plans: basePlans, goals: [], limits: [], debts: { debts: [], people: [] }, installmentPurchases: [] };
}

function scenario() {
  resetSeq();
  const salary = ledgerRow('income', '2026-12-01', [we('bank', TL(30_000)), ce('salary', -TL(30_000))], { incomeSourceId: 'inc', plannedOn: '2026-12-01' });
  const rent = ledgerRow('expense', '2026-12-03', [we('bank', -TL(12_000)), ce('rent', TL(12_000))], { commitmentId: 'kira', plannedOn: '2026-12-03' });
  const groceries = ledgerRow('expense', '2026-12-04', [we('bank', -TL(3_000)), ce('groceries', TL(3_000))]);
  const dining = ledgerRow('expense', '2026-12-06', [we('bank', -TL(1_000)), ce('dining', TL(1_000))]);
  const refund = ledgerRow('refund', '2026-12-07', [we('bank', TL(200)), ce('groceries', -TL(200))]);
  return { salary, rent, groceries, dining, refund, ledger: [salary, rent, groceries, dining, refund] };
}

describe('dönem analizi', () => {
  it('gelir, ödenen fatura, harcama ve elde kalan motorla aynı; fatura iki kez düşülmez', () => {
    const { ledger } = scenario();
    const view = viewOf(ledger, '2026-12-10');
    const a = analyzePeriod(view);
    const { plan, breakdown, allowance } = view.evaluation;

    expect(a).toMatchObject({ start: '2026-12-01', lastDay: '2026-12-31', lengthDays: 31, dayOfCycle: 10, isCurrent: true });
    expect(a.receivedIncome).toBe(TL(30_000));
    expect(a.commitmentsPaid).toBe(TL(12_000));
    expect(a.commitmentsTotal).toBe(TL(12_000));
    // 3.000 market + 1.000 dışarıda yemek − 200 iade; kira faturada sayılır, harcamada değil.
    expect(a.spent).toBe(TL(3_800));
    expect(a.split).toEqual({ variable: TL(2_800), discretionary: TL(1_000), exempt: 0 });
    expect(a.kept).toBe(TL(30_000 - 12_000 - 3_800));
    expect(a.pool).toBe(plan.discretionaryPool);
    expect(a.freeRemaining).toBe(allowance.effectiveRemaining - breakdown.spentToday);
    expect(a.fixed).toEqual([{ categoryId: 'rent', amount: TL(12_000) }]);
  });

  it('kategori payları en büyük kalan yöntemiyle tam %100,00 eder; sıralama tutara göre', () => {
    const { ledger } = scenario();
    const a = analyzePeriod(viewOf(ledger, '2026-12-10'));
    expect(a.categories.map((c) => c.categoryId)).toEqual(['groceries', 'dining']);
    expect(a.categories.map((c) => c.amount)).toEqual([TL(2_800), TL(1_000)]);
    expect(a.categories.map((c) => c.shareBp)).toEqual(allocate(SHARE_TOTAL_BP, [TL(2_800), TL(1_000)]));
    expect(a.categories.reduce((s, c) => s + c.shareBp, 0)).toBe(SHARE_TOTAL_BP);
    expect(a.categoriesTotal).toBe(TL(3_800));
    expect(shareText(a.categories[0]!.shareBp)).toBe('73,68');
    expect(shareText(a.categories[1]!.shareBp)).toBe('26,32');
  });

  it('ileri tarihli ve ters kaydı olan işlemler sayılmaz', () => {
    const { ledger, groceries } = scenario();
    const future = ledgerRow('expense', '2026-12-20', [we('bank', -TL(500)), ce('dining', TL(500))]);
    const reversedRow = { ...groceries, reversedBy: 'rev' };
    const reversal = ledgerRow('expense', groceries.occurredOn, [we('bank', TL(3_000)), ce('groceries', -TL(3_000))], { reversesId: groceries.id });
    const a = analyzePeriod(viewOf([...ledger.filter((r) => r !== groceries), reversedRow, reversal, future], '2026-12-10'));
    expect(a.spent).toBe(TL(1_000 - 200));
    expect(a.categories.map((c) => c.categoryId)).toEqual(['dining']);
    // İadesi harcamasını aşan kategori paya katılmaz, ayrıca bildirilir.
    expect(a.netRefunds).toEqual([{ categoryId: 'groceries', amount: -TL(200) }]);
  });

  it('Bugün dökümü: nakit + beklenen − faturalar − ayrılan + bugünkü harcama tam olarak serbest tutarı verir', () => {
    const { ledger } = scenario();
    // Bugün 6 Aralık: 1.000 dışarıda yemek bugün yapıldı, nakitten düştü.
    const view = viewOf(ledger, '2026-12-06');
    const b = cashBreakdown(view)!;
    const { allowance, breakdown } = view.evaluation;
    expect(b.cash).toBe(TL(14_200));
    expect(b.spentToday).toBe(breakdown.spentToday);
    expect(b.spentToday).toBe(TL(1_000));
    expect(b.free).toBe(allowance.cashCapacityAfterToday! + breakdown.spentToday);
    expect(b.cash + b.expected - b.bills - b.reserved + b.spentToday).toBe(b.free);
    expect(b.reserved).toBe(0);
    // Nakit bilgisi yoksa döküm yok.
    expect(cashBreakdown(viewOf(ledger, '2026-12-06', true, []))).toBeNull();
  });

  it('geçmiş dönem: son gün değerlendirilir, kalan bütçe ve gün sayacı yok', () => {
    expect(periodAnchor(settings, '2026-12-10', 0)).toBe('2026-12-10');
    expect(periodAnchor(settings, '2026-12-10', -1)).toBe('2026-11-30');
    expect(periodAnchor(settings, '2026-12-10', -2)).toBe('2026-10-31');
    expect(periodAnchor({ payday: 15, adjust: 'none' }, '2026-12-10', -1)).toBe('2026-11-14');

    resetSeq();
    const salary = ledgerRow('income', '2026-11-01', [we('bank', TL(30_000)), ce('salary', -TL(30_000))], { incomeSourceId: 'inc', plannedOn: '2026-11-01' });
    const food = ledgerRow('expense', '2026-11-20', [we('bank', -TL(4_000)), ce('groceries', TL(4_000))]);
    const a = analyzePeriod(viewOf([salary, food], '2026-11-30', false));
    expect(a).toMatchObject({ start: '2026-11-01', lastDay: '2026-11-30', dayOfCycle: null, freeRemaining: null, isCurrent: false });
    expect(a.receivedIncome).toBe(TL(30_000));
    // Kira o dönem ödenmemiş: planlanan fatura görünür, ödenen sıfır; harcamada sayılmaz.
    expect(a.commitmentsPaid).toBe(0);
    expect(a.commitmentsTotal).toBe(TL(12_000));
    expect(a.spent).toBe(TL(4_000));
    expect(a.kept).toBe(TL(26_000));
  });
});

describe('CSV', () => {
  it('formül sayılabilecek metinleri etkisizleştirir (OWASP CSV injection)', () => {
    expect(csvText('=HYPERLINK("http://x","tıkla")')).toBe('"\'=HYPERLINK(""http://x"",""tıkla"")"');
    for (const v of ['+1', '-2', '@SUM(A1)', ' =1+1', '\t=1', '\r=1', '＝1']) expect(csvText(v).startsWith('"\'')).toBe(true);
    expect(csvText('Market')).toBe('"Market"');
    expect(csvText('a;b "c"\nd')).toBe('"a;b ""c"" d"');
    expect(csvText(null)).toBe('""');
  });

  it('tutarlar binlik ayırıcısız, virgüllü ondalık ve para biriminin basamağıyla', () => {
    expect(csvAmount(-125_050, 'TRY')).toBe('-1250,50');
    expect(csvAmount(5, 'TRY')).toBe('0,05');
    expect(csvAmount(0, 'TRY')).toBe('0,00');
    expect(csvAmount(1500, 'JPY')).toBe('1500');
    expect(csvAmount(1234, 'KWD')).toBe('1,234');
    expect(csvAmount(900_719_925_474_099, 'TRY')).toBe('9007199254740,99');
  });

  it('yalnızca geçerli kayıtlar; transfer, kur ve düzeltilmiş kayıt doğru sütunlarda', () => {
    resetSeq();
    const wallets = [wallet('bank', 0, { name: 'Banka' }), wallet('usd', 0, { name: 'Dolar', currency: 'USD' })];
    const salary = ledgerRow('income', '2026-12-01', [we('bank', TL(30_000)), ce('salary', -TL(30_000))]);
    const edited = ledgerRow('expense', '2026-12-02', [we('bank', -TL(100)), ce('dining', TL(100))], { replacedBy: 'x', reversedBy: 'y' });
    const reversal = ledgerRow('expense', '2026-12-02', [we('bank', TL(100)), ce('dining', -TL(100))], { reversesId: edited.id });
    const replacement = ledgerRow('expense', '2026-12-02', [we('bank', -TL(150)), ce('dining', TL(150))], { replacesId: edited.id, description: '=cmd|calc' });
    const transfer = ledgerRow(
      'transfer',
      '2026-12-03',
      [we('bank', -TL(3_650)), fxe(TL(3_650), 'TRY'), fxe(-10_000, 'USD'), we('usd', 10_000, 'USD')],
      { fx: { base: 'USD', quote: 'TRY', rate: '36.500000000000', observedAt: '2026-12-03T09:00:00Z', source: 'manual', label: null } },
    );
    const csv = ledgerCsv([transfer, replacement, reversal, edited, salary], wallets, categories);

    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('"Tarih";"Tür";"Açıklama";"Kategori";"Cüzdan";"Hedef cüzdan";"Tutar";"Para birimi";"Hedef tutar";"Hedef para birimi";"Kur";"Durum";"Kayıt kimliği"');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe(`2026-12-01;"Gelir";"";"Maaş";"Banka";"";30000,00;TRY;;;"";"Geçerli";${salary.id}`);
    expect(lines[2]).toBe(`2026-12-02;"Gider";"'=cmd|calc";"Yeme-içme";"Banka";"";-150,00;TRY;;;"";"Düzeltilmiş";${replacement.id}`);
    expect(lines[3]).toBe(`2026-12-03;"Transfer";"";"";"Banka";"Dolar";-3650,00;TRY;100,00;USD;"1 USD = 36,5 TRY";"Geçerli";${transfer.id}`);
    expect(csv).not.toContain(edited.id);
    expect(csv).not.toContain(reversal.id);
    expect(csvFileName('2026-12-01', '2026-12-31')).toBe('tempo-2026-12-01_2026-12-31.csv');
  });
});
