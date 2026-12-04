import {
  correctionStatus,
  draftToLedger,
  fetchTransactions,
  parseLedgerRow,
  parseWallet,
  rpcPayload,
  walletClass,
  type TransactionDraft,
} from '../data/finance';
import { fromWire, MoneyRangeError, toWire } from '../data/money';

const MAX_SAFE_MINOR = Number.MAX_SAFE_INTEGER;

describe('para sınırı (ADR-041)', () => {
  it('metni küçük birime çevirir: büyük, negatif ve sıfır', () => {
    expect(fromWire('9007199254740991')).toBe(Number.MAX_SAFE_INTEGER);
    expect(fromWire('-9007199254740991')).toBe(-Number.MAX_SAFE_INTEGER);
    expect(fromWire('-120000')).toBe(-120000);
    expect(Object.is(fromWire('-0'), 0)).toBe(true);
    expect(fromWire(42)).toBe(42);
  });

  it('güvenli aralık dışını yuvarlamak yerine reddeder', () => {
    expect(() => fromWire('9007199254740992')).toThrow(MoneyRangeError);
    expect(() => fromWire('-18014398509481982')).toThrow(MoneyRangeError);
    expect(() => fromWire(2 ** 53)).toThrow(MoneyRangeError);
  });

  it('ondalık, boş ya da sayı olmayan değerleri reddeder', () => {
    for (const bad of ['1.5', '', ' 1', '1e3', null, undefined, 1.5, {}]) {
      expect(() => fromWire(bad)).toThrow();
    }
  });

  it('yazarken her zaman metin gönderir', () => {
    expect(toWire(MAX_SAFE_MINOR)).toBe('9007199254740991');
    expect(toWire(-5)).toBe('-5');
    expect(() => toWire(0.5)).toThrow(MoneyRangeError);
  });
});

const entry = (account: Record<string, unknown>, amount: string, currency = 'TRY') => ({
  account_type: 'wallet',
  wallet_id: null,
  category_id: null,
  counterparty_id: null,
  group_id: null,
  ...account,
  amount,
  currency,
});

describe('defter satırı ayrıştırma', () => {
  it('metin tutarları, kuru ve raporlama tutarını okur', () => {
    const row = parseLedgerRow({
      id: 't1',
      kind: 'transfer',
      occurred_on: '2026-12-01',
      description: null,
      created_at: '2026-12-01T10:00:00Z',
      reverses_id: null,
      replaces_id: null,
      reversed_by: null,
      replaced_by: null,
      fx_base: 'EUR',
      fx_quote: 'TRY',
      fx_rate: '36.500000000000',
      fx_observed_at: '2026-12-01T09:00:00+00:00',
      fx_source_label: null,
      reporting_currency: 'TRY',
      reporting_amount: '365000',
      entries: [
        entry({ wallet_id: 'eur' }, '-10000', 'EUR'),
        entry({ account_type: 'fx' }, '10000', 'EUR'),
        entry({ account_type: 'fx' }, '-365000'),
        entry({ wallet_id: 'try' }, '365000'),
      ],
    });
    expect(row.fx).toEqual({
      base: 'EUR',
      quote: 'TRY',
      rate: '36.500000000000',
      observedAt: '2026-12-01T09:00:00+00:00',
      source: 'manual',
      label: null,
    });
    expect(row.reporting).toEqual({ currency: 'TRY', amount: 365000 });
    expect(row.entries.map((e) => e.amount)).toEqual([-10000, 10000, -365000, 365000]);
    expect(row.entries[1]?.account).toEqual({ type: 'fx' });
  });

  it('düzeltme durumunu belirler', () => {
    const base = parseLedgerRow({ id: 'a', kind: 'expense', occurred_on: '2026-12-01', created_at: 'x', entries: [] });
    expect(correctionStatus(base)).toBe('active');
    expect(correctionStatus({ ...base, reversedBy: 'r' })).toBe('deleted');
    expect(correctionStatus({ ...base, reversedBy: 'r', replacedBy: 'n' })).toBe('edited');
    expect(correctionStatus({ ...base, reversesId: 'a0' })).toBe('reversal');
    expect(correctionStatus({ ...base, replacesId: 'a0' })).toBe('replacement');
  });

  it('cüzdan sınıfı: kart borçtur, birikim kısıtlıdır', () => {
    expect(walletClass({ kind: 'credit_card', isSpendable: true })).toBe('liability');
    expect(walletClass({ kind: 'savings', isSpendable: false })).toBe('restricted');
    expect(walletClass({ kind: 'bank', isSpendable: true })).toBe('spendable');
  });

  it('kart limiti ve bakiye metinden okunur; limit nakit sayılmaz', () => {
    const w = parseWallet(
      { id: 'c', name: 'Kart', kind: 'credit_card', currency: 'TRY', is_spendable: true, credit_limit: '5000000', statement_day: 5, payment_due_day: 15, sort_order: 0, archived_at: null },
      { wallet_id: 'c', balance: '-120000', entry_count: 2 },
    );
    expect(w.creditLimit).toBe(5_000_000);
    expect(w.balance).toBe(-120000);
    expect(w.entryCount).toBe(2);
  });
});

describe('taslak → RPC yükü', () => {
  const draft: TransactionDraft = {
    id: 'd1',
    type: 'expense',
    amount: 300_000,
    currency: 'TRY',
    date: '2026-12-03',
    walletId: 'w',
    categoryId: 'c',
    note: '  market ',
  };

  it('gider: tutarlar metin, JSON güvenle serileşir', () => {
    const [tx, entries] = rpcPayload(draftToLedger(draft), draft);
    expect(tx).toMatchObject({ id: 'd1', kind: 'expense', occurred_on: '2026-12-03', description: 'market' });
    expect(entries).toHaveLength(2);
    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ account_type: 'wallet', wallet_id: 'w', amount: '-300000' }),
        expect.objectContaining({ account_type: 'category', category_id: 'c', amount: '300000' }),
      ]),
    );
    expect(() => JSON.stringify([tx, entries])).not.toThrow();
  });

  it('çok büyük tutar da metin olarak gider', () => {
    const [, entries] = rpcPayload(draftToLedger({ ...draft, amount: MAX_SAFE_MINOR }), draft);
    expect(entries.map((e) => e.amount).sort()).toEqual(['-9007199254740991', '9007199254740991']);
  });

  it('0 ve 3 ondalıklı para birimlerinde küçük birim değişmez', () => {
    const jpy = rpcPayload(draftToLedger({ ...draft, currency: 'JPY', amount: 1500 }))[1];
    const kwd = rpcPayload(draftToLedger({ ...draft, currency: 'KWD', amount: 1250 }))[1];
    expect(jpy.map((e) => `${e.amount} ${e.currency}`).sort()).toEqual(['-1500 JPY', '1500 JPY']);
    expect(kwd.map((e) => `${e.amount} ${e.currency}`).sort()).toEqual(['-1250 KWD', '1250 KWD']);
  });

  it('farklı para birimli transfer kur kaydını ve dört bacağı taşır', () => {
    const fx: TransactionDraft = {
      id: 'x',
      type: 'transfer',
      amount: 10_000,
      currency: 'EUR',
      date: '2026-12-01',
      walletId: 'eur',
      toWalletId: 'try',
      fx: {
        toCurrency: 'TRY',
        toAmount: 365_000,
        booking: { base: 'EUR', quote: 'TRY', rate: '36.5', observedAt: '2026-12-01T09:00:00Z', source: 'manual', label: null },
      },
    };
    const [tx, entries] = rpcPayload(draftToLedger(fx), fx);
    expect(tx).toMatchObject({ fx_base: 'EUR', fx_quote: 'TRY', fx_rate: '36.5', fx_source: 'manual' });
    expect(entries).toHaveLength(4);
    expect(entries.map((e) => e.account_type)).toEqual(['wallet', 'fx', 'fx', 'wallet']);
  });

  it('plan bağı yükte gider', () => {
    const [tx] = rpcPayload(draftToLedger({ ...draft, type: 'income' }), {
      plan: { incomeSourceId: 'salary', plannedOn: '2026-12-15' },
    });
    expect(tx).toMatchObject({ kind: 'income', income_source_id: 'salary', planned_on: '2026-12-15' });
  });
});

describe('sayfalama', () => {
  it('sayfa doluysa son satırdan imleç üretir, değilse durur', async () => {
    const calls: Record<string, unknown>[] = [];
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ id: `t${i}`, kind: 'expense', occurred_on: '2026-12-01', created_at: `c${i}`, entries: [] }));
    let next = rows(2);
    const client = {
      rpc: async (_name: string, args: Record<string, unknown>) => {
        calls.push(args);
        return { data: next, error: null };
      },
    } as never;
    const first = await fetchTransactions(client, { search: '  kahve ', kinds: [] }, null, 2);
    expect(first.next).toEqual({ occurredOn: '2026-12-01', createdAt: 'c1', id: 't1' });
    expect(calls[0]).toMatchObject({ p_search: 'kahve', p_kinds: null, p_cursor_id: null, p_limit: 2 });
    next = rows(1);
    const second = await fetchTransactions(client, {}, first.next, 2);
    expect(second.next).toBeNull();
    expect(calls[1]).toMatchObject({ p_cursor_date: '2026-12-01', p_cursor_created: 'c1', p_cursor_id: 't1' });
  });
});
