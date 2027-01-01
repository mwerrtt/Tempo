import { beforeAll, describe, expect, it } from 'vitest';
import { convertWithSnapshot, expenseTx, incomeTx, lendTx, refundTx, transferTx } from '../../packages/financial-engine/src';
import { asAnon, asUser, createDb, createUser, pgError, postTx, type Db, type Tx } from './harness';

/**
 * Faz 3 defter değişmezleri (migration 20261206000000): türe göre anlamsal
 * doğrulama, atomik düzeltme, açılış bakiyesi, plan bağı, elle kur, metin
 * tutarlı okuma RPC'leri. Yalnızca sentetik veri ve nötr kimlikler.
 */
let db: Db;
let me: string;
let m2: string;

const MAX = 9007199254740991;
const q = async <T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) =>
  (await asUser(db, user, (tx) => tx.query<T>(sql, params))).rows;
/** Tek satır bekleyen sorgu; satır yoksa test açıkça düşer. */
const q1 = async <T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) => {
  const [row] = await q<T>(user, sql, params);
  if (!row) throw new Error(`satır yok: ${sql}`);
  return row;
};
const cat = async (user: string, key: string) =>
  (await q<{ id: string }>(user, 'select id from public.categories where system_key = $1', [key]))[0]!.id;

let seq = 0;
async function wallet(user: string, opts: { currency?: string; kind?: string; opening?: number; name?: string } = {}) {
  const id = crypto.randomUUID();
  const w = { id, name: opts.name ?? `Cüzdan ${++seq}`, kind: opts.kind ?? 'bank', currency: opts.currency ?? 'TRY' };
  const opening = opts.opening ? { id: crypto.randomUUID(), amount: String(opts.opening), occurred_on: '2026-12-01' } : null;
  await asUser(db, user, (tx) => tx.query('select * from public.create_wallet($1, $2)', [JSON.stringify(w), opening && JSON.stringify(opening)]));
  return id;
}

const post = (user: string, p: Record<string, unknown>, entries: Record<string, unknown>[]) =>
  asUser(db, user, (tx) =>
    tx.query<{ transaction_id: string; duplicate: boolean }>('select * from public.post_transaction($1, $2)', [
      JSON.stringify({ id: crypto.randomUUID(), occurred_on: '2026-12-02', ...p }),
      JSON.stringify(entries),
    ]),
  );
const w = (id: string, amount: number | string, currency = 'TRY') => ({ account_type: 'wallet', wallet_id: id, amount, currency });
const c = (id: string, amount: number | string, currency = 'TRY') => ({ account_type: 'category', category_id: id, amount, currency });

const correct = (tx: Tx, original: string, reversal: string, replacement?: { tx: Record<string, unknown>; entries: unknown[] }) =>
  tx.query<{ reversal_id: string; replacement_id: string | null; duplicate: boolean }>(
    'select * from public.correct_transaction($1, $2, $3, $4)',
    [original, reversal, replacement ? JSON.stringify(replacement.tx) : null, replacement ? JSON.stringify(replacement.entries) : null],
  );

const balance = async (user: string, walletId: string) =>
  (await q<{ balance: string }>(user, 'select balance from public.wallet_balances() where wallet_id = $1', [walletId]))[0]!.balance;

let groceries: string;
let salary: string;
let dining: string;

beforeAll(async () => {
  db = await createDb();
  me = await createUser(db, 'Kullanıcı');
  m2 = await createUser(db, 'İkinci');
  groceries = await cat(me, 'groceries');
  salary = await cat(me, 'salary');
  dining = await cat(me, 'dining');
});

describe('türe göre anlamsal doğrulama: dengeli ama anlamsız kayıtlar reddedilir', () => {
  it('gider gelir kategorisine, gelir gider kategorisine yazılamaz; işaretler türe uymalı', async () => {
    const bank = await wallet(me);
    const cases: [string, Record<string, unknown>[]][] = [
      ['expense', [c(salary, 1_000), w(bank, -1_000)]],
      ['income', [w(bank, 1_000), c(groceries, -1_000)]],
      ['expense', [c(groceries, -1_000), w(bank, 1_000)]], // işaretler ters: gider cüzdana para koyamaz
      ['refund', [w(bank, -1_000), c(groceries, 1_000)]],
      ['expense', [w(bank, -1_000), { account_type: 'equity', amount: 1_000, currency: 'TRY' }]],
      ['income', [w(bank, 1_000), { account_type: 'equity', amount: -1_000, currency: 'TRY' }]],
      ['transfer', [w(bank, 1_000), w(bank, -1_000)]], // aynı cüzdana transfer
      ['opening_balance', [w(bank, 1_000), c(salary, -1_000)]],
    ];
    for (const [kind, entries] of cases) {
      const err = await pgError(post(me, { kind }, entries));
      expect(err.code, `${kind} ${JSON.stringify(entries)}`).toBe('22023');
    }
  });

  it('tutar küçük birimde sıfırdan farklı tamsayı ve güvenli aralıkta olmalı', async () => {
    const bank = await wallet(me);
    expect((await pgError(post(me, { kind: 'expense' }, [c(groceries, '10.50'), w(bank, '-10.50')]))).code).toBe('22023');
    expect((await pgError(post(me, { kind: 'expense' }, [c(groceries, '9007199254740992'), w(bank, '-9007199254740992')]))).code).toBe('22003');
    expect((await pgError(post(me, { kind: 'expense' }, [c(groceries, '0'), w(bank, '0')]))).code).toBe('22023');
  });

  it('farklı para birimleri kur kaydı olmadan tek işlemde karışmaz', async () => {
    const tl = await wallet(me);
    const usd = await wallet(me, { currency: 'USD' });
    const err = await pgError(post(me, { kind: 'transfer' }, [w(tl, -1_000), w(usd, 1_000, 'USD')]));
    expect(err.code).toBe('22023');
  });

  it('arşivli cüzdan ve kategori yeni kayıt almaz; geçmiş korunur', async () => {
    const bank = await wallet(me, { opening: 50_000 });
    await q(me, 'update public.wallets set archived_at = now() where id = $1', [bank]);
    expect((await pgError(post(me, { kind: 'expense' }, [c(groceries, 1_000), w(bank, -1_000)]))).message).toMatch(/archived wallets/);
    expect(await balance(me, bank)).toBe('50000');
    await q(me, 'update public.wallets set archived_at = null where id = $1', [bank]);
    const custom = (await q<{ id: string }>(me,
      "insert into public.categories (user_id, name, kind, spending_class) values ($1, 'Hobi', 'expense', 'discretionary') returning id", [me]))[0]!.id;
    await q(me, 'update public.categories set archived_at = now() where id = $1', [custom]);
    expect((await pgError(post(me, { kind: 'expense' }, [c(custom, 1_000), w(bank, -1_000)]))).message).toMatch(/archived categories/);
  });

  it('başka kullanıcının cüzdanı ya da kategorisi kullanılamaz (23503)', async () => {
    const mine = await wallet(me);
    const theirs = await cat(m2, 'groceries');
    expect((await pgError(post(m2, { kind: 'expense' }, [c(theirs, 1_000), w(mine, -1_000)]))).code).toBe('23503');
    expect((await pgError(post(me, { kind: 'expense' }, [c(theirs, 1_000), w(mine, -1_000)]))).code).toBe('23503');
  });

  it('tarih: 1990 öncesi ve kullanıcının yerel bugününden 1 günden fazla sonrası reddedilir', async () => {
    const bank = await wallet(me);
    const { today } = await q1<{ today: string }>(me, "select ((now() at time zone 'Europe/Istanbul')::date)::text as today");
    const plus = (d: number) => new Date(Date.parse(`${today!}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
    expect((await pgError(post(me, { kind: 'expense', occurred_on: '1989-12-31' }, [c(groceries, 1_000), w(bank, -1_000)]))).code).toBe('22023');
    expect((await pgError(post(me, { kind: 'expense', occurred_on: plus(2) }, [c(groceries, 1_000), w(bank, -1_000)]))).code).toBe('22023');
    expect((await post(me, { kind: 'expense', occurred_on: plus(1) }, [c(groceries, 1_000), w(bank, -1_000)])).rows[0]!.duplicate).toBe(false);
  });

  it('borç vermek gider değildir; karşı taraf satırı yalnızca borç türlerinde', async () => {
    const bank = await wallet(me);
    const cp = (await q<{ id: string }>(me, "insert into public.counterparties (user_id, display_name) values ($1, 'Kişi') returning id", [me]))[0]!.id;
    const lend = lendTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 5_000, walletId: bank, counterpartyId: cp });
    await asUser(db, me, (tx) => postTx(tx, lend));
    const asExpense = await pgError(post(me, { kind: 'expense' }, [{ account_type: 'counterparty', counterparty_id: cp, amount: 5_000, currency: 'TRY' }, w(bank, -5_000)]));
    expect(asExpense.code).toBe('22023');
  });
});

describe('büyük tutarlar, negatif bakiye, sıfır ve üç ondalıklı para birimleri', () => {
  it('güvenli tamsayı sınırındaki tutar kaydedilir; toplam bakiye metin olarak kayıpsız okunur', async () => {
    const bank = await wallet(me);
    const income = await cat(me, 'other_income');
    await post(me, { kind: 'income' }, [w(bank, MAX), c(income, -MAX)]);
    await post(me, { kind: 'income' }, [w(bank, MAX), c(income, -MAX)]);
    // 2 × (2^53 − 1) JSON sayısında kesin gösterilemez; RPC metin döndürür.
    expect(await balance(me, bank)).toBe('18014398509481982');
  });

  it('bakiyeyi aşan harcama cüzdanı eksiye düşürür; iade gideri azaltır, gelir sayılmaz', async () => {
    const cash = await wallet(me, { kind: 'cash', opening: 10_000 });
    await asUser(db, me, (tx) => postTx(tx, expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 25_000, walletId: cash, categoryId: dining })));
    expect(await balance(me, cash)).toBe('-15000');
    await asUser(db, me, (tx) => postTx(tx, refundTx({ id: crypto.randomUUID(), date: '2026-12-04', currency: 'TRY', amount: 5_000, walletId: cash, categoryId: dining })));
    expect(await balance(me, cash)).toBe('-10000');
    const totals = await q<{ amount: string }>(me,
      'select amount from public.period_totals($1, $2) where category_id = $3', ['2026-12-03', '2026-12-04', dining]);
    expect(totals).toEqual([{ amount: '20000' }]);
  });

  it('JPY (0 ondalık) ve KWD (3 ondalık) cüzdanları kendi küçük biriminde kayıt alır', async () => {
    const jpy = await wallet(me, { currency: 'JPY', opening: 12_345 });
    const kwd = await wallet(me, { currency: 'KWD', opening: 1_234_567 });
    await post(me, { kind: 'expense' }, [c(groceries, 345, 'JPY'), w(jpy, -345, 'JPY')]);
    await post(me, { kind: 'expense' }, [c(groceries, 567, 'KWD'), w(kwd, -567, 'KWD')]);
    expect(await balance(me, jpy)).toBe('12000');
    expect(await balance(me, kwd)).toBe('1234000');
    // Cüzdan para birimiyle uyuşmayan satır reddedilir.
    expect((await pgError(post(me, { kind: 'expense' }, [c(groceries, 100), w(jpy, -100)]))).code).toBe('23514');
  });
});

describe('cüzdan oluşturma ve açılış bakiyesi', () => {
  it('sıfır bakiye kayıt üretmez; sıfırdan farklı bakiye opening_balance kaydıdır; tekrar deneme idempotenttir', async () => {
    const empty = await wallet(me);
    expect(await q(me, 'select 1 from public.transaction_entries where wallet_id = $1', [empty])).toHaveLength(0);

    const id = crypto.randomUUID();
    const body = JSON.stringify({ id, name: 'Maaş hesabı', kind: 'bank', currency: 'TRY' });
    const opening = JSON.stringify({ id: crypto.randomUUID(), amount: '1250050', occurred_on: '2026-12-01' });
    const first = await asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1, $2)', [body, opening]));
    const again = await asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1, $2)', [body, opening]));
    expect(first.rows[0]).toEqual({ wallet_id: id, duplicate: false });
    expect(again.rows[0]).toEqual({ wallet_id: id, duplicate: true });
    expect(await balance(me, id)).toBe('1250050');
    expect(await q(me, "select kind from public.transactions t join public.transaction_entries e on e.transaction_id = t.id where e.wallet_id = $1", [id]))
      .toEqual([{ kind: 'opening_balance' }]);

    const zero = JSON.stringify({ id: crypto.randomUUID(), amount: '0', occurred_on: '2026-12-01' });
    expect((await pgError(asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1, $2)',
      [JSON.stringify({ id: crypto.randomUUID(), name: 'X', kind: 'cash', currency: 'TRY' }), zero])))).code).toBe('22023');
    const reused = JSON.stringify({ id, name: 'Başka ad', kind: 'bank', currency: 'TRY' });
    expect((await pgError(asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1, null)', [reused])))).code).toBe('PT409');
  });

  it('ikinci açılış bakiyesi reddedilir; değişiklik düzeltmeyle yapılır', async () => {
    const bank = await wallet(me, { opening: 100_000 });
    const err = await pgError(post(me, { kind: 'opening_balance', occurred_on: '2026-12-01' }, [w(bank, 5_000), { account_type: 'equity', amount: -5_000, currency: 'TRY' }]));
    expect(err).toMatchObject({ code: '23505' });
    const [orig] = await q<{ id: string }>(me,
      "select t.id from public.transactions t join public.transaction_entries e on e.transaction_id = t.id where e.wallet_id = $1 and t.kind = 'opening_balance'", [bank]);
    await asUser(db, me, (tx) => correct(tx, orig!.id, crypto.randomUUID(), {
      tx: { id: crypto.randomUUID(), kind: 'opening_balance', occurred_on: '2026-12-01' },
      entries: [w(bank, 120_000), { account_type: 'equity', amount: -120_000, currency: 'TRY' }],
    }));
    expect(await balance(me, bank)).toBe('120000');
  });

  it('kart borcu eksi bakiyedir, limit nakit değildir; ekstre ve son ödeme günü birlikte ve 1–31', async () => {
    const card = await asUser(db, me, async (tx) => {
      const id = crypto.randomUUID();
      await tx.query('select * from public.create_wallet($1, $2)', [
        JSON.stringify({ id, name: 'Kart', kind: 'credit_card', currency: 'TRY', credit_limit: '5000000', statement_day: 10, payment_due_day: 20 }),
        JSON.stringify({ id: crypto.randomUUID(), amount: '-750000', occurred_on: '2026-12-01' }),
      ]);
      return id;
    });
    expect(await balance(me, card)).toBe('-750000');
    const bad = (extra: Record<string, unknown>) => pgError(asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1)', [
      JSON.stringify({ id: crypto.randomUUID(), name: 'K', kind: 'credit_card', currency: 'TRY', ...extra })])));
    expect((await bad({ statement_day: 10 })).code).toBe('23514');
    expect((await bad({ statement_day: 32, payment_due_day: 5 })).code).toBe('23514');
    expect((await bad({ credit_limit: '9007199254740992' })).code).toBe('23514');
    const notCard = await pgError(asUser(db, me, (tx) => tx.query('select * from public.create_wallet($1)', [
      JSON.stringify({ id: crypto.randomUUID(), name: 'N', kind: 'bank', currency: 'TRY', credit_limit: '1000' })])));
    expect(notCard.code).toBe('23514');
  });

  it('kayıt varken para birimi ve borç türü değişmez; boş cüzdanda değişebilir; birikim harcanabilir değildir', async () => {
    const used = await wallet(me, { opening: 1_000 });
    expect((await pgError(q(me, "update public.wallets set currency = 'EUR' where id = $1", [used]))).code).toBe('22023');
    expect((await pgError(q(me, "update public.wallets set kind = 'credit_card' where id = $1", [used]))).code).toBe('22023');
    await q(me, "update public.wallets set kind = 'cash', name = 'Yeni ad' where id = $1", [used]);
    const empty = await wallet(me);
    await q(me, "update public.wallets set currency = 'EUR' where id = $1", [empty]);
    const savings = await wallet(me, { kind: 'savings' });
    expect(await q(me, 'select is_spendable from public.wallets where id = $1', [savings])).toEqual([{ is_spendable: false }]);
  });
});

describe('düzeltme: ters kayıt + yenisi tek atomik, idempotent işlemde', () => {
  it('düzenleme aslını netler, yenisini bağlar; aynı kimliklerle tekrar deneme çift kayıt üretmez', async () => {
    const bank = await wallet(me, { opening: 100_000 });
    const orig = expenseTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 3_000, walletId: bank, categoryId: groceries });
    await asUser(db, me, (tx) => postTx(tx, orig));
    const reversal = crypto.randomUUID();
    const replacement = { tx: { id: crypto.randomUUID(), kind: 'expense', occurred_on: '2026-12-03', description: 'Market' }, entries: [c(dining, 4_500), w(bank, -4_500)] };

    const first = await asUser(db, me, (tx) => correct(tx, orig.id, reversal, replacement));
    expect(first.rows[0]).toEqual({ reversal_id: reversal, replacement_id: replacement.tx.id, duplicate: false });
    const retry = await asUser(db, me, (tx) => correct(tx, orig.id, reversal, replacement));
    expect(retry.rows[0]!.duplicate).toBe(true);
    expect(await balance(me, bank)).toBe('95500');

    const rows = await q<{ id: string; reverses_id: string | null; replaces_id: string | null; occurred_on: string }>(me,
      'select id, reverses_id, replaces_id, occurred_on::text from public.transactions where id in ($1, $2, $3) order by created_at, id',
      [orig.id, reversal, replacement.tx.id]);
    expect(rows.find((r) => r.id === reversal)).toMatchObject({ reverses_id: orig.id, occurred_on: '2026-12-02' });
    expect(rows.find((r) => r.id === replacement.tx.id)).toMatchObject({ replaces_id: orig.id, occurred_on: '2026-12-03' });

    // Başka bir cihaz aynı kaydı farklı kimlikle düzeltmeye çalışır: çakışma.
    const late = await pgError(asUser(db, me, (tx) => correct(tx, orig.id, crypto.randomUUID())));
    expect(late.code).toBe('PT409');
    // Ters kayıt düzeltilemez.
    expect((await pgError(asUser(db, me, (tx) => correct(tx, reversal, crypto.randomUUID())))).code).toBe('22023');
  });

  it('silme yalnızca ters kayıttır; yeni kayıt geçersizse ters kayıt da geri alınır (atomik)', async () => {
    const bank = await wallet(me, { opening: 10_000 });
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 2_000, walletId: bank, categoryId: groceries });
    await asUser(db, me, (tx) => postTx(tx, t));
    const badReplacement = { tx: { id: crypto.randomUUID(), kind: 'expense', occurred_on: '2026-12-02' }, entries: [c(salary, 2_000), w(bank, -2_000)] };
    expect((await pgError(asUser(db, me, (tx) => correct(tx, t.id, crypto.randomUUID(), badReplacement)))).code).toBe('22023');
    expect(await balance(me, bank)).toBe('8000');
    expect(await q(me, 'select 1 from public.transactions where reverses_id = $1', [t.id])).toHaveLength(0);

    await asUser(db, me, (tx) => correct(tx, t.id, crypto.randomUUID()));
    expect(await balance(me, bank)).toBe('10000');
  });

  it('başka kullanıcının işlemi düzeltilemez; replaces_id istemciden alınmaz', async () => {
    const bank = await wallet(me, { opening: 10_000 });
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 1_000, walletId: bank, categoryId: groceries });
    await asUser(db, me, (tx) => postTx(tx, t));
    expect((await pgError(asUser(db, m2, (tx) => correct(tx, t.id, crypto.randomUUID())))).code).toBe('22023');
    expect((await pgError(post(me, { kind: 'expense', replaces_id: t.id }, [c(groceries, 1_000), w(bank, -1_000)]))).code).toBe('22023');
  });

  it('kaydedilmiş alanlar (tarih, kur, bağ) hiçbir yoldan değişmez', async () => {
    const bank = await wallet(me, { opening: 10_000 });
    const { id } = await q1<{ id: string }>(me, 'select transaction_id as id from public.transaction_entries where wallet_id = $1', [bank]);
    // Sahip rolüyle bile (SECURITY DEFINER yolları) tetikleyici engeller.
    const err = await pgError(db.query("update public.transactions set occurred_on = '2026-11-01' where id = $1", [id]));
    expect(err.code).toBe('42501');
    await q(me, "update public.transactions set description = 'Açılış' where id = $1", [id]);
  });
});

describe('plan bağı: gerçek kayıt planlanan örneği kapatır, çift sayım yok', () => {
  it('gelir planı bir kez kapanır; ters kayıttan sonra yeniden bağlanabilir; gider gelir planına bağlanamaz', async () => {
    const bank = await wallet(me);
    const { id: source } = await q1<{ id: string }>(me,
      `insert into public.income_sources (user_id, name, amount, currency, recurrence, wallet_id)
       values ($1, 'Maaş', 3000000, 'TRY', '{"freq":"monthly","start":"2026-12-01","byMonthDay":1}', $2) returning id`, [me, bank]);
    const link = { income_source_id: source, planned_on: '2026-12-01' };
    const t = incomeTx({ id: crypto.randomUUID(), date: '2026-12-01', currency: 'TRY', amount: 3_000_000, walletId: bank, categoryId: salary });
    await asUser(db, me, (tx) => postTx(tx, t, link));
    const twice = incomeTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 3_000_000, walletId: bank, categoryId: salary });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, twice, link)))).code).toBe('23505');
    const asExpense = expenseTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'TRY', amount: 1_000, walletId: bank, categoryId: groceries });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, asExpense, link)))).code).toBe('22023');

    await asUser(db, me, (tx) => correct(tx, t.id, crypto.randomUUID()));
    await asUser(db, me, (tx) => postTx(tx, twice, link));
    const usd = await wallet(me, { currency: 'USD' });
    const usdSalary = incomeTx({ id: crypto.randomUUID(), date: '2026-12-02', currency: 'USD', amount: 100, walletId: usd, categoryId: salary });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, usdSalary, { income_source_id: source, planned_on: '2027-01-01' })))).code).toBe('22023');
  });
});

describe('elle girilen kur: farklı para birimli transfer', () => {
  const rate = { fx_base: 'USD', fx_quote: 'TRY', fx_rate: '34.25', fx_observed_at: '2026-12-04T10:00:00+03:00', fx_source: 'manual', fx_source_label: 'Banka ekranı' };

  it('kur kaydı zorunlu; hedef tutar kurla birebir eşleşmeli; ters yön tek bölmeyle hesaplanır; raporlama tutarı saklanır', async () => {
    const tl = await wallet(me, { opening: 1_000_000 });
    const usd = await wallet(me, { currency: 'USD' });
    // 6.850,00 TRY → 200,00 USD (1 USD = 34,25 TRY, ters yön).
    const t = transferTx({ id: crypto.randomUUID(), date: '2026-12-04', fromWalletId: tl, toWalletId: usd, amount: 685_000, currency: 'TRY', toAmount: 20_000, toCurrency: 'USD' });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, t)))).code).toBe('22023');
    const wrong = { ...t, id: crypto.randomUUID(), entries: t.entries.map((e) => (e.currency === 'USD' ? { ...e, amount: Math.sign(e.amount) * 20_001 } : e)) };
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, wrong, rate)))).message).toMatch(/does not match the booked rate/);
    await asUser(db, me, (tx) => postTx(tx, t, rate));

    expect(await balance(me, tl)).toBe('315000');
    expect(await balance(me, usd)).toBe('20000');
    const [row] = await q(me, 'select fx_base, fx_quote, fx_rate::text, fx_source, reporting_currency, reporting_amount::text from public.list_transactions() where id = $1', [t.id]);
    expect(row).toEqual({ fx_base: 'USD', fx_quote: 'TRY', fx_rate: '34.250000000000', fx_source: 'manual', reporting_currency: 'TRY', reporting_amount: '685000' });
  });

  it('kur kaydı tek para birimli işlemde kabul edilmez; desteklenmeyen kaynak reddedilir', async () => {
    const tl = await wallet(me, { opening: 10_000 });
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-04', currency: 'TRY', amount: 1_000, walletId: tl, categoryId: groceries });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, t, rate)))).code).toBe('22023');
    const usd = await wallet(me, { currency: 'USD' });
    const fx = transferTx({ id: crypto.randomUUID(), date: '2026-12-04', fromWalletId: tl, toWalletId: usd, amount: 3_425, currency: 'TRY', toAmount: 100, toCurrency: 'USD' });
    expect((await pgError(asUser(db, me, (tx) => postTx(tx, fx, { ...rate, fx_source: 'provider' })))).code).toBe('22023');
  });

  it('SQL convert_with_rate motor convertWithSnapshot ile her iki yönde aynı sonucu verir', async () => {
    const pairs: [string, string, string][] = [['USD', 'TRY', '34.25'], ['EUR', 'JPY', '161.123456789012'], ['KWD', 'TRY', '111.7'], ['USD', 'KWD', '0.307512']];
    const amounts = [1, 2, 5, 99, 12_345, 1_000_001, 987_654_321, -12_345];
    for (const [base, quote, r] of pairs) {
      const snap = { base, quote, rate: r, observedAt: '2026-12-04T10:00:00Z', source: 'manual' as const };
      for (const [from, to] of [[base, quote], [quote, base]] as const) {
        for (const amount of amounts) {
          const { v } = (await db.query<{ v: string }>('select public.convert_with_rate($1, $2, $3, $4, $5, $6)::text as v', [amount, from, to, base, quote, r])).rows[0]!;
          expect(Number(v), `${amount} ${from}→${to} @ ${base}/${quote}=${r}`).toBe(convertWithSnapshot(amount, from, to, snap));
        }
      }
    }
  });
});

describe('okuma RPC\'leri: geçmiş, süzgeçler, imleç, dönem toplamları', () => {
  it('aynı tarih ve aynı oluşturulma anındaki kayıtlarda bile sayfalar örtüşmez ve eksik kalmaz', async () => {
    const user = await createUser(db, 'Sayfa');
    const g = await cat(user, 'groceries');
    const id = crypto.randomUUID();
    await asUser(db, user, async (tx) => {
      await tx.query('select * from public.create_wallet($1)', [JSON.stringify({ id, name: 'B', kind: 'bank', currency: 'TRY' })]);
      // Tek veritabanı işleminde: hepsinin created_at değeri aynıdır.
      for (let i = 0; i < 7; i++) {
        await tx.query('select * from public.post_transaction($1, $2)', [
          JSON.stringify({ id: crypto.randomUUID(), kind: 'expense', occurred_on: '2026-12-03', description: `Satır ${i}` }),
          JSON.stringify([c(g, 100 + i), w(id, -(100 + i))]),
        ]);
      }
    });
    const seen: string[] = [];
    let cursor: { occurred_on: string; created_at: string; id: string } | null = null;
    for (let page = 0; page < 5; page++) {
      const rows: { id: string; occurred_on: string; created_at: string }[] = await q(user,
        'select id, occurred_on::text, created_at::text from public.list_transactions(p_cursor_date => $1, p_cursor_created => $2, p_cursor_id => $3, p_limit => 3)',
        [cursor?.occurred_on ?? null, cursor?.created_at ?? null, cursor?.id ?? null]);
      if (rows.length === 0) break;
      seen.push(...rows.map((r) => r.id));
      cursor = rows[rows.length - 1]!;
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
  });

  it('süzgeçler (tür, cüzdan, kategori, arama) çalışır; joker karakterler kaçırılır; tutarlar metindir; düzeltme durumu görünür', async () => {
    const user = await createUser(db, 'Süzgeç');
    const g = await cat(user, 'groceries');
    const d = await cat(user, 'dining');
    const s = await cat(user, 'salary');
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    await asUser(db, user, async (tx) => {
      await tx.query('select * from public.create_wallet($1)', [JSON.stringify({ id: a, name: 'A', kind: 'bank', currency: 'TRY' })]);
      await tx.query('select * from public.create_wallet($1)', [JSON.stringify({ id: b, name: 'B', kind: 'cash', currency: 'TRY' })]);
    });
    const p = (kind: string, desc: string, entries: unknown[]) =>
      asUser(db, user, (tx) => tx.query<{ transaction_id: string }>('select * from public.post_transaction($1, $2)', [
        JSON.stringify({ id: crypto.randomUUID(), kind, occurred_on: '2026-12-02', description: desc }), JSON.stringify(entries)]));
    await p('income', 'Aralık maaşı', [w(a, 3_000_000), c(s, -3_000_000)]);
    const market = (await p('expense', '%50 indirim market', [c(g, 120_000), w(a, -120_000)])).rows[0]!.transaction_id;
    await p('expense', 'Akşam yemeği', [c(d, 45_000), w(b, -45_000)]);
    await asUser(db, user, (tx) => correct(tx, market, crypto.randomUUID()));

    const ids = async (args: string, params: unknown[] = []) =>
      (await q<{ description: string }>(user, `select description from public.list_transactions(${args}) order by description`, params)).map((r) => r.description);
    expect(await ids("p_kinds => array['income']")).toEqual(['Aralık maaşı']);
    expect(await ids('p_wallet_id => $1', [b])).toEqual(['Akşam yemeği']);
    expect(await ids('p_category_id => $1', [g])).toEqual(['%50 indirim market', '%50 indirim market']);
    expect(await ids("p_search => '%50'")).toEqual(['%50 indirim market', '%50 indirim market']);
    expect(await ids("p_search => '%'")).toEqual(['%50 indirim market', '%50 indirim market']);
    expect(await ids("p_search => 'zzz', p_search_category_ids => array[$1::uuid]", [d])).toEqual(['Akşam yemeği']);

    const [orig] = await q<{ reversed_by: string | null; entries: { amount: string }[] }>(user,
      'select reversed_by, entries from public.list_transactions() where id = $1', [market]);
    expect(orig!.reversed_by).toBeTruthy();
    expect(orig!.entries.map((e) => e.amount).sort()).toEqual(['-120000', '120000']);

    const totals = await q<{ category_id: string; amount: string }>(user, "select category_id, amount from public.period_totals('2026-12-01', '2026-12-31') order by amount");
    expect(totals).toEqual([
      { category_id: s, amount: '-3000000' },
      { category_id: g, amount: '0' },
      { category_id: d, amount: '45000' },
    ]);
  });

  it('okuma RPC\'leri yalnızca kendi verisini döndürür; anon çağıramaz', async () => {
    const before = (await q(m2, 'select * from public.list_transactions()')).length;
    expect(before).toBe(0);
    expect(await q(m2, 'select * from public.wallet_balances()')).toEqual([]);
    expect((await pgError(asAnon(db, (tx) => tx.query('select * from public.list_transactions()')))).code).toBe('42501');
  });
});

describe('kategoriler: özel ad, arşiv, kullanılmış kategori silinmez', () => {
  it('sistem kategorisi silinmez ama yeniden adlandırılıp arşivlenebilir; kullanılmış özel kategori silinmez; tür değişmez', async () => {
    const user = await createUser(db, 'Kategori');
    const g = await cat(user, 'groceries');
    expect((await pgError(q(user, 'delete from public.categories where id = $1', [g]))).code).toBe('42501');
    await q(user, "update public.categories set name = 'Mutfak', archived_at = now() where id = $1", [g]);
    await q(user, 'update public.categories set archived_at = null where id = $1', [g]);

    const { id: custom } = await q1<{ id: string }>(user,
      "insert into public.categories (user_id, name, kind, spending_class) values ($1, 'Kitap', 'expense', 'discretionary') returning id", [user]);
    const wid = crypto.randomUUID();
    await asUser(db, user, (tx) => tx.query('select * from public.create_wallet($1)', [JSON.stringify({ id: wid, name: 'C', kind: 'cash', currency: 'TRY' })]));
    await post(user, { kind: 'expense' }, [c(custom, 1_000), w(wid, -1_000)]);
    expect((await pgError(q(user, 'delete from public.categories where id = $1', [custom]))).code).toBe('23503');
    expect((await pgError(q(user, "update public.categories set kind = 'income', spending_class = null where id = $1", [custom]))).code).toBe('22023');

    const { id: unused } = await q1<{ id: string }>(user,
      "insert into public.categories (user_id, name, kind, spending_class) values ($1, 'Geçici', 'expense', 'variable') returning id", [user]);
    await q(user, 'delete from public.categories where id = $1', [unused]);
  });
});
