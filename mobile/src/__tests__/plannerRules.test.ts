import { DEFAULT_REMINDERS, planReminders } from '../reminders/plan';
import { firstInstallmentDue } from '../data/cardInstallments';
import { buildSplit, parsePercent } from '../data/groupExpenseForm';
import type { DebtRecord } from '../data/debts';
import type { Commitment } from '../data/finance';

describe('ilk taksit vadesi', () => {
  const card = { statementDay: 20, paymentDueDay: 30 };
  it('kesimden önceki ve kesim günündeki alışveriş aynı ekstreye girer', () => {
    expect(firstInstallmentDue('2026-12-10', card)).toBe('2026-12-30');
    expect(firstInstallmentDue('2026-12-20', card)).toBe('2026-12-30');
  });
  it('kesimden sonraki alışveriş sonraki ekstreye; ödeme günü kesimden küçükse sonraki aya', () => {
    expect(firstInstallmentDue('2026-12-21', card)).toBe('2027-01-30');
    expect(firstInstallmentDue('2026-12-21', { statementDay: 25, paymentDueDay: 5 })).toBe('2027-01-05');
  });
  it('kısa ayda ay sonuna sıkışır; kart günleri yoksa bir ay sonrası', () => {
    expect(firstInstallmentDue('2027-02-01', card)).toBe('2027-02-28');
    expect(firstInstallmentDue('2027-01-31', { statementDay: null, paymentDueDay: null })).toBe('2027-02-28');
  });
});

describe('grup gideri bölüşümü', () => {
  const all = new Set(['me', 'm2', 'm3']);
  const order = ['me', 'm2', 'm3'];
  it('yüzde: 33,33 + 33,33 + 33,34 = 100 kabul edilir ve kuruş kaybolmaz', () => {
    const r = buildSplit('percent', 10_000, 'TRY', all, { me: '33,33', m2: '33,33', m3: '33,34' }, order);
    expect(r.ok && [...r.shares.values()].reduce((a, b) => a + b, 0)).toBe(10_000);
    expect(buildSplit('percent', 10_000, 'TRY', all, { me: '50', m2: '40' }, order)).toEqual({ ok: false, key: 'expense.percentMismatch' });
  });
  it('payla: boş alan 1 paydır, 0 yazan katılmaz', () => {
    const r = buildSplit('shares', 9_000, 'TRY', all, { me: '2', m3: '0' }, order);
    expect(r.ok && Object.fromEntries(r.shares)).toEqual({ me: 6_000, m2: 3_000 });
  });
  it('kimse seçilmemişse ve biçim bozuksa anlaşılır hata', () => {
    expect(buildSplit('equal', 100, 'TRY', new Set(), {}, order)).toEqual({ ok: false, key: 'expense.noMembers' });
    expect(parsePercent('100,01')).toBeNull();
    expect(parsePercent('12,345')).toBeNull();
    expect(parsePercent('12.5')).toBe(1_250);
  });
});

describe('hatırlatıcılar', () => {
  const now = new Date(2026, 11, 10, 10, 0);
  const bill = {
    id: 'c1', name: 'İnternet', kind: 'bill', amount: 50_000, currency: 'TRY', reminderDays: 1,
    recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 11 },
  } as unknown as Commitment;
  const debt = {
    id: 'd1', person: 'Kişi A', direction: 'borrowed', principal: 10_000, currency: 'TRY', createdOn: '2026-12-01', dueOn: '2026-12-15', events: [], note: null, counterpartyId: 'k1',
  } as unknown as DebtRecord;
  const on = { ...DEFAULT_REMINDERS, enabled: true, hour: 18 };

  it('kapalıyken hiçbir şey planlamaz', () => {
    expect(planReminders({ commitments: [bill], occurrences: [], debts: [debt] }, DEFAULT_REMINDERS, '2026-12-10', now)).toEqual([]);
  });
  it('seçilen saatte, geçmişe değil; borç bildirimi kişi adını yazmaz', () => {
    const list = planReminders({ commitments: [bill], occurrences: [], debts: [debt] }, on, '2026-12-10', now);
    expect(list.map((r) => r.at.getHours()).every((h) => h === 18)).toBe(true);
    expect(list[0]!.at).toEqual(new Date(2026, 11, 10, 18));
    expect(list.some((r) => `${r.title}${r.body}`.includes('Kişi A'))).toBe(false);
    // Saat geçtiyse o günün bildirimi kurulmaz.
    const early = planReminders({ commitments: [bill], occurrences: [], debts: [] }, { ...on, hour: 9 }, '2026-12-10', now);
    expect(early[0]!.at).toEqual(new Date(2027, 0, 10, 9));
  });
  it('ödenmiş oluşum ve alacak hatırlatılmaz; hatırlatması kapalı gider atlanır', () => {
    const paid = [{ key: 'c1:2026-12-11', settledBy: { id: 'tx' } }] as never;
    const list = planReminders({ commitments: [bill, { ...bill, id: 'c2', reminderDays: null }], occurrences: paid, debts: [{ ...debt, direction: 'lent' }] }, on, '2026-12-10', now);
    expect(list.map((r) => r.id)).toEqual(['c1:2027-01-11', 'c1:2027-02-11']);
  });
});
