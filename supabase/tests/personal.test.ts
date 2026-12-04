import { beforeAll, describe, expect, it } from 'vitest';
import {
  expenseTx, groupSettlementTx, incomeTx, lendTx, postTransaction, reverseTransaction, walletBalance,
  type LedgerTransaction,
} from '../../packages/financial-engine/src';
import { asAnon, asUser, createDb, createUser, pgError, postTx, type Db } from './harness';

let db: Db;
let userA: string;
let userB: string;

const insertWallet = (user: string, name: string, currency = 'TRY') =>
  asUser(db, user, async (tx) =>
    (await tx.query<{ id: string }>(
      'insert into public.wallets (user_id, name, kind, currency) values ($1, $2, $3, $4) returning id',
      [user, name, 'bank', currency],
    )).rows[0]!.id,
  );

const categoryId = (user: string, key: string) =>
  asUser(db, user, async (tx) =>
    (await tx.query<{ id: string }>('select id from public.categories where system_key = $1', [key])).rows[0]!.id,
  );

beforeAll(async () => {
  db = await createDb();
  userA = await createUser(db, 'Kullanıcı A');
  userB = await createUser(db, 'Kullanıcı B');
});

describe('new user bootstrap', () => {
  it('creates a profile, budget settings and localized-by-key default categories', async () => {
    await asUser(db, userA, async (tx) => {
      expect((await tx.query('select display_name, default_currency from public.profiles')).rows).toEqual([
        { display_name: 'Kullanıcı A', default_currency: 'TRY' },
      ]);
      expect((await tx.query('select cycle_type, payday from public.budget_settings')).rows).toEqual([{ cycle_type: 'monthly', payday: 1 }]);
      const cats = await tx.query<{ n: number; named: number }>(
        "select count(*)::int as n, count(name)::int as named from public.categories",
      );
      expect(cats.rows[0]).toEqual({ n: 30, named: 0 });
      const health = await tx.query("select spending_class, pace_exempt from public.categories where system_key = 'health'");
      expect(health.rows[0]).toEqual({ spending_class: 'variable', pace_exempt: true });
    });
  });
});

describe('row level security on personal data', () => {
  it('users only see and change their own rows', async () => {
    const walletA = await insertWallet(userA, 'Banka A');
    await asUser(db, userB, async (tx) => {
      expect((await tx.query('select * from public.wallets')).rows).toHaveLength(0);
      expect((await tx.query("update public.wallets set name = 'x' where id = $1", [walletA])).affectedRows).toBe(0);
      expect((await tx.query('delete from public.wallets where id = $1', [walletA])).affectedRows).toBe(0);
      expect((await tx.query('select * from public.profiles')).rows).toHaveLength(1);
      expect((await tx.query('select * from public.categories where user_id = $1', [userA])).rows).toHaveLength(0);
    });
    const err = await pgError(
      asUser(db, userB, (tx) =>
        tx.query("insert into public.wallets (user_id, name, kind, currency) values ($1, 'x', 'cash', 'TRY')", [userA]),
      ),
    );
    expect(err.code).toBe('42501');
  });

  it('anonymous visitors have no access at all', async () => {
    expect((await pgError(asAnon(db, (tx) => tx.query('select * from public.wallets')))).code).toBe('42501');
    expect((await pgError(asAnon(db, (tx) => tx.query('select * from public.groups')))).code).toBe('42501');
    expect((await pgError(asAnon(db, (tx) => tx.query("select public.post_transaction('{}', '[]')")))).code).toBe('42501');
  });

  it('profile id and ownership columns cannot be rewritten', async () => {
    const err = await pgError(asUser(db, userA, (tx) => tx.query('update public.profiles set id = $1', [userB])));
    expect(err.code).toBe('42501');
  });
});

describe('ledger', () => {
  it('stores engine transactions so wallet balances match the engine', async () => {
    const wallet = await insertWallet(userA, 'Maaş hesabı');
    const salary = await categoryId(userA, 'salary');
    const groceries = await categoryId(userA, 'groceries');
    const txs = [
      incomeTx({ id: crypto.randomUUID(), date: '2026-11-22', currency: 'TRY', amount: 3_000_000, walletId: wallet, categoryId: salary }),
      expenseTx({ id: crypto.randomUUID(), date: '2026-11-23', currency: 'TRY', amount: 145_000, walletId: wallet, categoryId: groceries }),
    ];
    let ledger: readonly LedgerTransaction[] = [];
    for (const t of txs) ledger = postTransaction(ledger, t).ledger;
    await asUser(db, userA, async (tx) => {
      for (const t of txs) await postTx(tx, t);
    });
    const dbBalance = await asUser(db, userA, async (tx) =>
      Number((await tx.query<{ s: string }>(
        'select sum(amount)::text as s from public.transaction_entries where wallet_id = $1', [wallet],
      )).rows[0]!.s),
    );
    expect(dbBalance).toBe(walletBalance(ledger, wallet, 'TRY'));
    expect(dbBalance).toBe(2_855_000);
  });

  it('rejects unbalanced and single-entry transactions at commit', async () => {
    const wallet = await insertWallet(userA, 'Nakit');
    const dining = await categoryId(userA, 'dining');
    const post = (entries: unknown[]) =>
      asUser(db, userA, (tx) =>
        tx.query('select * from public.post_transaction($1, $2)', [
          JSON.stringify({ id: crypto.randomUUID(), kind: 'expense', occurred_on: '2026-12-01' }),
          JSON.stringify(entries),
        ]),
      );
    const unbalanced = await pgError(post([
      { account_type: 'category', category_id: dining, amount: 10_000, currency: 'TRY' },
      { account_type: 'wallet', wallet_id: wallet, amount: -9_000, currency: 'TRY' },
    ]));
    expect(unbalanced).toMatchObject({ code: '23514' });
    expect(unbalanced.message).toMatch(/unbalanced/);
    // Faz 3: tek satırlı kayıt artık anlamsal doğrulamada, işlem sonuna varmadan reddedilir.
    const single = await pgError(post([{ account_type: 'wallet', wallet_id: wallet, amount: 10_000, currency: 'TRY' }]));
    expect(single).toMatchObject({ code: '22023' });
    expect(single.message).toMatch(/two to four entries/);
  });

  it('is idempotent by id and by idempotency key (offline replays)', async () => {
    const wallet = await insertWallet(userA, 'Kart');
    const coffee = await categoryId(userA, 'coffee');
    const t = expenseTx({
      id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 9_500, walletId: wallet, categoryId: coffee,
      idempotencyKey: 'device-1:op-42',
    });
    const first = await asUser(db, userA, (tx) => postTx(tx, t));
    const replay = await asUser(db, userA, (tx) => postTx(tx, t));
    const sameKey = await asUser(db, userA, (tx) => postTx(tx, { ...t, id: crypto.randomUUID() }));
    expect(first.rows[0]).toEqual({ transaction_id: t.id, duplicate: false });
    expect(replay.rows[0]).toEqual({ transaction_id: t.id, duplicate: true });
    expect(sameKey.rows[0]).toEqual({ transaction_id: t.id, duplicate: true });
  });

  it('keeps entries immutable: corrections are reversals', async () => {
    const wallet = await insertWallet(userA, 'Banka 2');
    const shopping = await categoryId(userA, 'shopping');
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-01', currency: 'TRY', amount: 165_000, walletId: wallet, categoryId: shopping });
    await asUser(db, userA, (tx) => postTx(tx, t));
    for (const sql of [
      'update public.transaction_entries set amount = 1 where transaction_id = $1',
      'delete from public.transaction_entries where transaction_id = $1',
      "update public.transactions set occurred_on = '2026-01-01' where id = $1",
      'delete from public.transactions where id = $1',
    ]) {
      expect((await pgError(asUser(db, userA, (tx) => tx.query(sql, [t.id])))).code).toBe('42501');
    }
    // Faz 3: ters kayıt başka bir tarihe atılamaz; aslının gününde netleşir.
    const lateFix = await pgError(asUser(db, userA, (tx) => postTx(tx, reverseTransaction(t, crypto.randomUUID(), '2026-12-02'))));
    expect(lateFix).toMatchObject({ code: '22023', message: 'a reversal is dated on the date of the original' });
    const fix = reverseTransaction(t, crypto.randomUUID(), '2026-12-01');
    await asUser(db, userA, (tx) => postTx(tx, fix));
    const secondFix = await pgError(asUser(db, userA, (tx) => postTx(tx, reverseTransaction(t, crypto.randomUUID(), '2026-12-01'))));
    expect(secondFix.code).toBe('23505');
    const net = await asUser(db, userA, async (tx) =>
      (await tx.query<{ s: string }>('select sum(amount)::text as s from public.transaction_entries where wallet_id = $1', [wallet])).rows[0]!.s,
    );
    expect(Number(net)).toBe(0);
    // Faz 1 denetimi (A2): ters kayıt dışında iptal yolu yok.
    expect((await pgError(asUser(db, userA, (tx) => tx.query('update public.transactions set voided_at = now() where id = $1', [t.id])))).code)
      .toBe('42501');
  });

  it("cannot post against another user's wallet or category", async () => {
    const walletA = await insertWallet(userA, 'A cüzdan');
    const coffeeB = await categoryId(userB, 'coffee');
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId: walletA, categoryId: coffeeB });
    expect((await pgError(asUser(db, userB, (tx) => postTx(tx, t)))).code).toBe('23503');
  });

  it('enforces the wallet currency', async () => {
    const eur = await insertWallet(userA, 'Euro hesabı', 'EUR');
    const travel = await categoryId(userA, 'travel');
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId: eur, categoryId: travel });
    expect((await pgError(asUser(db, userA, (tx) => postTx(tx, t)))).message).toMatch(/currency different from its wallet/);
  });

  it('allows group account entries only for groups the user belongs to', async () => {
    const groupOfB = await asUser(db, userB, async (tx) =>
      (await tx.query<{ id: string }>("select public.create_group('Ev', 'TRY', 'home', 'B') as id")).rows[0]!.id,
    );
    const wallet = await insertWallet(userA, 'Ödeme');
    const t = groupSettlementTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', groupId: groupOfB, walletId: wallet, amount: 5_000, direction: 'paid' });
    expect((await pgError(asUser(db, userA, (tx) => postTx(tx, t)))).code).toBe('42501');
  });
});

describe('debts and goals integrity', () => {
  it('never lets repayments exceed the principal', async () => {
    const wallet = await insertWallet(userA, 'Borç cüzdanı');
    const { cp, debt } = await asUser(db, userA, async (tx) => {
      const cp = (await tx.query<{ id: string }>(
        "insert into public.counterparties (user_id, display_name) values ($1, 'Arkadaş 1') returning id", [userA],
      )).rows[0]!.id;
      const debt = (await tx.query<{ id: string }>(
        "insert into public.debts (user_id, counterparty_id, direction, principal, currency, created_on, due_on) values ($1, $2, 'lent', 250000, 'TRY', '2026-12-03', '2027-01-30') returning id",
        [userA, cp],
      )).rows[0]!.id;
      return { cp, debt };
    });
    await asUser(db, userA, (tx) =>
      postTx(tx, lendTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 250_000, walletId: wallet, counterpartyId: cp, debtId: debt })),
    );
    const pay = (amount: number) =>
      asUser(db, userA, (tx) =>
        tx.query("insert into public.debt_events (debt_id, user_id, type, occurred_on, amount) values ($1, $2, 'payment', '2026-12-20', $3)", [debt, userA, amount]),
      );
    await pay(100_000);
    expect((await pgError(pay(200_000))).message).toMatch(/exceed the principal/);
    await pay(150_000);
  });

  it('never lets goal withdrawals exceed the saved amount', async () => {
    const goal = await asUser(db, userA, async (tx) =>
      (await tx.query<{ id: string }>(
        "insert into public.goals (user_id, name, target_amount, currency, priority) values ($1, 'Acil durum fonu', 4000000, 'TRY', 1) returning id", [userA],
      )).rows[0]!.id,
    );
    const contribute = (amount: number) =>
      asUser(db, userA, (tx) =>
        tx.query("insert into public.goal_contributions (goal_id, user_id, amount, occurred_on) values ($1, $2, $3, '2026-12-03')", [goal, userA, amount]),
      );
    await contribute(100_000);
    expect((await pgError(contribute(-150_000))).message).toMatch(/withdrawals exceed/);
    await contribute(-100_000);
  });
});

describe('wallet and transaction details', () => {
  it('keeps credit card fields on credit cards only and stores tags with the transaction', async () => {
    const card = await asUser(db, userA, async (tx) =>
      (await tx.query<{ id: string }>(
        "insert into public.wallets (user_id, name, kind, currency, credit_limit, statement_day, payment_due_day) values ($1, 'Kredi kartı', 'credit_card', 'TRY', 5000000, 10, 20) returning id",
        [userA],
      )).rows[0]!.id,
    );
    const cashWithLimit = await pgError(
      asUser(db, userA, (tx) =>
        tx.query("insert into public.wallets (user_id, name, kind, currency, credit_limit) values ($1, 'Nakit', 'cash', 'TRY', 1000)", [userA]),
      ),
    );
    expect(cashWithLimit.code).toBe('23514');
    const clothing = await categoryId(userA, 'clothing');
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 120_000, walletId: card, categoryId: clothing });
    await asUser(db, userA, (tx) =>
      tx.query('select * from public.post_transaction($1, $2)', [
        JSON.stringify({ id: t.id, kind: t.kind, occurred_on: t.date, occurred_time: '18:45', tags: ['kış', 'indirim'] }),
        JSON.stringify(t.entries.map((e) => ({
          account_type: e.account.type,
          wallet_id: e.account.type === 'wallet' ? e.account.id : null,
          category_id: e.account.type === 'category' ? e.account.id : null,
          amount: e.amount,
          currency: e.currency,
        }))),
      ]),
    );
    const row = await asUser(db, userA, async (tx) =>
      (await tx.query('select occurred_time::text as time, tags from public.transactions where id = $1', [t.id])).rows[0],
    );
    expect(row).toEqual({ time: '18:45:00', tags: ['kış', 'indirim'] });
  });
});
