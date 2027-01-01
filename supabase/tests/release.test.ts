/**
 * Faz 4–7 (20261224000000): borç, hedef, grup yönetimi, kişisel deftere aktarma,
 * kötüye kullanım sınırı, yasal kayıt, dışa aktarma ve hesap silme.
 * Tüm veriler sentetiktir.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createDb, createUser, pgError, type Db, type Tx } from './harness';

let db: Db;
beforeAll(async () => {
  db = await createDb();
});

const uuid = () => crypto.randomUUID();
const DAY = '2026-12-03';

async function wallet(user: string, name: string, opening = 0, currency = 'TRY'): Promise<string> {
  const id = uuid();
  await asUser(db, user, (tx) =>
    tx.query('select public.create_wallet($1, $2)', [
      JSON.stringify({ id, name, kind: 'bank', currency, is_spendable: true }),
      opening ? JSON.stringify({ id: uuid(), amount: String(opening), occurred_on: DAY }) : null,
    ]),
  );
  return id;
}
async function balance(user: string, id: string): Promise<number> {
  return asUser(db, user, async (tx) => Number((await tx.query('select balance from public.wallet_balances() where wallet_id = $1', [id])).rows[0]?.balance ?? 0));
}
async function expenseCategory(user: string): Promise<string> {
  return asUser(db, user, async (tx) => (await tx.query("select id from public.categories where kind = 'expense' order by sort_order limit 1")).rows[0].id);
}
const call = (user: string, fn: string, args: unknown[]) =>
  asUser(db, user, async (tx) => (await tx.query(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as r`, args)).rows[0]?.r);
const json = (v: unknown) => JSON.stringify(v);

async function lent(user: string, w: string, principal = 100_000, extra: Record<string, unknown> = {}) {
  const id = uuid();
  const payload = { id, counterparty_name: 'Kişi 1', direction: 'lent', principal: String(principal), currency: 'TRY', created_on: DAY, due_on: '2027-01-30', wallet_id: w, transaction_id: uuid(), ...extra };
  await call(user, 'create_debt', [json(payload)]);
  return { id, payload };
}

describe('borçlar', () => {
  it('borç ve para hareketi tek işlemde yazılır; tekrar aynı kaydı döndürür', async () => {
    const u = await createUser(db, 'U');
    const w = await wallet(u, 'Banka', 500_000);
    const { id, payload } = await lent(u, w);
    await call(u, 'create_debt', [json(payload)]);
    expect(await balance(u, w)).toBe(400_000);
    expect((await pgError(call(u, 'create_debt', [json({ ...payload, principal: '5' })]))).code).toBe('PT409');
    // Aynı ad aynı kişiye bağlanır.
    await lent(u, w, 1_000, { counterparty_name: 'kişi 1' });
    const people = await asUser(db, u, (tx) => tx.query('select id from public.counterparties'));
    expect(people.rows).toHaveLength(1);
    expect(id).toBe(payload.id);
  });

  it('tahsilat cüzdana girer, geri alınınca ters kayıtla sıfırlanır, fazlası reddedilir', async () => {
    const u = await createUser(db, 'U');
    const w = await wallet(u, 'Banka', 500_000);
    const { id } = await lent(u, w);
    const event = { id: uuid(), debt_id: id, type: 'payment', occurred_on: DAY, amount: '40000', wallet_id: w, transaction_id: uuid() };
    await call(u, 'add_debt_event', [json(event)]);
    await call(u, 'add_debt_event', [json(event)]);
    expect(await balance(u, w)).toBe(440_000);
    const over = await pgError(call(u, 'add_debt_event', [json({ ...event, id: uuid(), transaction_id: uuid(), amount: '60001' })]));
    expect(over.message).toMatch(/exceed the principal/);
    expect(await balance(u, w)).toBe(440_000);
    // Defterden tek başına silinemez: borç hareketi ile para hareketi ayrılmaz.
    expect((await pgError(call(u, 'correct_transaction', [event.transaction_id, uuid(), null, null]))).code).toBe('22023');
    await call(u, 'remove_debt_event', [event.id]);
    await call(u, 'remove_debt_event', [event.id]);
    expect(await balance(u, w)).toBe(400_000);
  });

  it('silinen borcun bütün para hareketleri sıfırlanır', async () => {
    const u = await createUser(db, 'U');
    const w = await wallet(u, 'Banka', 500_000);
    const { id } = await lent(u, w);
    await call(u, 'add_debt_event', [json({ id: uuid(), debt_id: id, type: 'payment', occurred_on: DAY, amount: '40000', wallet_id: w, transaction_id: uuid() })]);
    await call(u, 'delete_debt', [id]);
    await call(u, 'delete_debt', [id]);
    expect(await balance(u, w)).toBe(500_000);
  });

  it('alınan borç ters yönde çalışır; taksit toplamı ana paraya eşit olmalı', async () => {
    const u = await createUser(db, 'U');
    const w = await wallet(u, 'Banka');
    const { id } = await lent(u, w, 90_000, { direction: 'borrowed', installments: [{ due_on: '2027-01-01', amount: '45000' }, { due_on: '2027-02-01', amount: '45000' }] });
    expect(await balance(u, w)).toBe(90_000);
    await call(u, 'add_debt_event', [json({ id: uuid(), debt_id: id, type: 'payment', occurred_on: DAY, amount: '45000', wallet_id: w, transaction_id: uuid() })]);
    expect(await balance(u, w)).toBe(45_000);
    const bad = await pgError(lent(u, w, 90_000, { installments: [{ due_on: '2027-01-01', amount: '1' }] }));
    expect(bad.message).toMatch(/sum to the principal/);
    expect(await balance(u, w)).toBe(45_000);
  });

  it('başkasının borcuna ve hareketine erişilemez', async () => {
    const a = await createUser(db, 'A');
    const b = await createUser(db, 'B');
    const w = await wallet(a, 'Banka', 500_000);
    const { id } = await lent(a, w);
    expect((await pgError(call(b, 'delete_debt', [id]))).code).toBe('23503');
    expect((await pgError(call(b, 'add_debt_event', [json({ id: uuid(), debt_id: id, type: 'payment', occurred_on: DAY, amount: '1' })]))).code).toBe('23503');
  });
});

describe('hedefler', () => {
  async function goal(u: string, w: string | null) {
    return asUser(db, u, async (tx) =>
      (await tx.query("insert into public.goals (user_id, name, target_amount, currency, wallet_id) values ($1, 'Fon', 400000, 'TRY', $2) returning id", [u, w])).rows[0].id as string,
    );
  }

  it('taşınan katkı transferdir, yalnızca ayrılan katkı bakiyeyi değiştirmez; geri alma iki yanı da düzeltir', async () => {
    const u = await createUser(db, 'U');
    const from = await wallet(u, 'Banka', 300_000);
    const save = await wallet(u, 'Birikim');
    const g = await goal(u, save);
    const moved = { id: uuid(), goal_id: g, amount: '50000', occurred_on: DAY, other_wallet_id: from, transaction_id: uuid() };
    await call(u, 'add_goal_contribution', [json(moved)]);
    await call(u, 'add_goal_contribution', [json(moved)]);
    await call(u, 'add_goal_contribution', [json({ id: uuid(), goal_id: g, amount: '1000', occurred_on: DAY })]);
    expect([await balance(u, from), await balance(u, save)]).toEqual([250_000, 50_000]);
    expect((await pgError(call(u, 'correct_transaction', [moved.transaction_id, uuid(), null, null]))).code).toBe('22023');
    const withdraw = { id: uuid(), goal_id: g, amount: '-51000', occurred_on: DAY, other_wallet_id: from, transaction_id: uuid() };
    expect((await pgError(call(u, 'add_goal_contribution', [json({ ...withdraw, amount: '-51001' })]))).message).toMatch(/withdrawals exceed/);
    await call(u, 'add_goal_contribution', [json({ ...withdraw, amount: '-40000' })]);
    // Çekim dururken ilk katkı geri alınamaz: birikim eksiye düşerdi.
    expect((await pgError(call(u, 'remove_goal_contribution', [moved.id]))).message).toMatch(/withdrawals exceed/);
    await call(u, 'remove_goal_contribution', [withdraw.id]);
    await call(u, 'remove_goal_contribution', [moved.id]);
    expect([await balance(u, from), await balance(u, save)]).toEqual([300_000, 0]);
  });

  it('cüzdansız hedefe katkı yapılmaz; birikmiş hedefin cüzdanı değişmez', async () => {
    const u = await createUser(db, 'U');
    const a = await wallet(u, 'A', 1000);
    const b = await wallet(u, 'B', 1000);
    const none = await goal(u, null);
    expect((await pgError(call(u, 'add_goal_contribution', [json({ id: uuid(), goal_id: none, amount: '5', occurred_on: DAY })]))).code).toBe('22023');
    const g = await goal(u, a);
    await call(u, 'add_goal_contribution', [json({ id: uuid(), goal_id: g, amount: '5', occurred_on: DAY })]);
    expect((await pgError(asUser(db, u, (tx) => tx.query('update public.goals set wallet_id = $1 where id = $2', [b, g])))).message).toMatch(/keeps its wallet/);
  });
});

interface Trip { owner: string; member: string; group: string; mOwner: string; mMember: string }
async function trip(): Promise<Trip> {
  const owner = await createUser(db, 'Sahip');
  const member = await createUser(db, 'Üye');
  const { group, token } = await asUser(db, owner, async (tx) => {
    const group = (await tx.query("select public.create_group('Gezi', 'TRY', 'trip', 'Sahip') as id")).rows[0].id;
    const token = (await tx.query('select token from public.create_group_invite($1)', [group])).rows[0].token;
    return { group, token };
  });
  await asUser(db, member, (tx) => tx.query("select public.accept_group_invite($1, 'Üye')", [token]));
  const id = (u: string) => asUser(db, u, async (tx) => (await tx.query('select public.my_member_id($1) as id', [group])).rows[0].id as string);
  return { owner, member, group, mOwner: await id(owner), mMember: await id(member) };
}
const saveExpense = (t: Trip, id: string, total: number, version: number | null = null, payer = t.mOwner) =>
  asUser(db, t.owner, (tx) =>
    tx.query('select * from public.save_group_expense($1, $2, $3, $4)', [
      json({ id, group_id: t.group, description: 'Akşam yemeği', occurred_on: DAY, total, currency: 'TRY', split_method: 'equal' }),
      json([{ member_id: payer, amount: total }]),
      json([{ member_id: t.mOwner }, { member_id: t.mMember }]),
      version,
    ]),
  );

describe('grup yönetimi', () => {
  it('davet önizlemesi grubu gösterir; geçersiz bağlantı kabul ile aynı hatayı verir', async () => {
    const t = await trip();
    const other = await createUser(db, 'Yeni');
    const token = await asUser(db, t.owner, async (tx) => (await tx.query('select token from public.create_group_invite($1)', [t.group])).rows[0].token);
    const seen = await asUser(db, other, (tx) => tx.query('select * from public.preview_group_invite($1)', [token]));
    expect(seen.rows[0]).toMatchObject({ group_name: 'Gezi', member_count: 2, already_member: false });
    const bad = await pgError(asUser(db, other, (tx) => tx.query('select * from public.preview_group_invite($1)', ['0'.repeat(64)])));
    expect(bad).toMatchObject({ code: '22023', message: expect.stringMatching(/invalid or expired/) });
  });

  it('üye yalnızca yönetici tarafından ve hesabı kapalıyken çıkarılır; çıkan üye grubu göremez', async () => {
    const t = await trip();
    const e = uuid();
    await saveExpense(t, e, 10_000);
    expect((await pgError(call(t.member, 'remove_group_member', [t.mOwner]))).code).toBe('42501');
    expect((await pgError(call(t.owner, 'remove_group_member', [t.mMember]))).code).toBe('PT409');
    await asUser(db, t.owner, (tx) => tx.query('select public.delete_group_expense($1, 1)', [e]));
    await call(t.owner, 'remove_group_member', [t.mMember]);
    const left = await asUser(db, t.member, (tx) => tx.query('select id from public.groups where id = $1', [t.group]));
    expect(left.rows).toEqual([]);
  });

  it('sahiplik yalnızca sahibi tarafından, hesaplı etkin üyeye devredilir', async () => {
    const t = await trip();
    expect((await pgError(call(t.member, 'transfer_group_ownership', [t.mMember]))).code).toBe('42501');
    const ghost = await asUser(db, t.owner, async (tx) => (await tx.query("insert into public.group_members (group_id, display_name) values ($1, 'Misafir') returning id", [t.group])).rows[0].id);
    expect((await pgError(call(t.owner, 'transfer_group_ownership', [ghost]))).code).toBe('22023');
    await call(t.owner, 'transfer_group_ownership', [t.mMember]);
    const roles = await asUser(db, t.owner, (tx) => tx.query('select id, role from public.group_members where group_id = $1 and user_id is not null', [t.group]));
    expect(Object.fromEntries(roles.rows.map((r) => [r.id, r.role]))).toEqual({ [t.mOwner]: 'admin', [t.mMember]: 'owner' });
  });

  it('bekleyen ödeşmeyi yalnızca kaydeden geri çeker', async () => {
    const t = await trip();
    await saveExpense(t, uuid(), 10_000);
    const s = uuid();
    await asUser(db, t.member, (tx) => tx.query('select public.record_settlement($1, $2, $3, 5000, $4, null, $5)', [t.group, t.mMember, t.mOwner, DAY, s]));
    expect((await pgError(call(t.owner, 'withdraw_settlement', [s]))).code).toBe('42501');
    await call(t.member, 'withdraw_settlement', [s]);
    expect((await pgError(call(t.member, 'withdraw_settlement', [s]))).code).toBe('PT409');
  });

  it('saatte 20 davetten sonra 429 kodu döner', async () => {
    const t = await trip();
    const invite = () => asUser(db, t.owner, (tx) => tx.query('select 1 from public.create_group_invite($1)', [t.group]));
    for (let i = 0; i < 19; i++) await invite();
    expect((await pgError(invite())).code).toBe('PT429');
  });
});

describe('grup → kişisel defter', () => {
  it('payım gider, ödediğim cüzdandan çıkar; gider değişince eski kayıt sıfırlanıp yenisi yazılır', async () => {
    const t = await trip();
    const w = await wallet(t.owner, 'Banka', 100_000);
    const cat = await expenseCategory(t.owner);
    const e = uuid();
    await saveExpense(t, e, 10_000);
    const tx1 = uuid();
    await call(t.owner, 'book_group_share', [e, tx1, w, cat]);
    await call(t.owner, 'book_group_share', [e, tx1, w, cat]);
    expect(await balance(t.owner, w)).toBe(90_000);
    await saveExpense(t, e, 20_000, 1);
    await call(t.owner, 'book_group_share', [e, uuid(), w, cat]);
    expect(await balance(t.owner, w)).toBe(80_000);
    const booked = await asUser(db, t.owner, (tx) => tx.query('select share, paid from public.my_group_bookings($1)', [t.group]));
    expect(booked.rows).toEqual([{ share: '10000', paid: '20000' }]);
    // Diğer üye bunu göremez.
    const others = await asUser(db, t.member, (tx) => tx.query('select * from public.my_group_bookings($1)', [t.group]));
    expect(others.rows).toEqual([]);
    await call(t.owner, 'unbook_group_share', [e]);
    expect(await balance(t.owner, w)).toBe(100_000);
  });

  it('ödemeyen üye cüzdansız yalnızca payını yazar; grup dışı kişi yazamaz', async () => {
    const t = await trip();
    const stranger = await createUser(db, 'Yabancı');
    const e = uuid();
    await saveExpense(t, e, 10_000);
    await call(t.member, 'book_group_share', [e, uuid(), null, await expenseCategory(t.member)]);
    expect((await pgError(call(stranger, 'book_group_share', [e, uuid(), null, await expenseCategory(stranger)]))).code).toBe('42501');
  });

  it('yalnızca onaylı ödeşme, taraflarca ve bir kez yazılır', async () => {
    const t = await trip();
    const wm = await wallet(t.member, 'Banka', 50_000);
    const wo = await wallet(t.owner, 'Banka');
    await saveExpense(t, uuid(), 10_000);
    const s = uuid();
    await asUser(db, t.member, (tx) => tx.query('select public.record_settlement($1, $2, $3, 5000, $4, null, $5)', [t.group, t.mMember, t.mOwner, DAY, s]));
    expect((await pgError(call(t.member, 'book_group_settlement', [s, uuid(), wm]))).code).toBe('PT409');
    await call(t.owner, 'respond_to_settlement', [s, true]);
    await call(t.member, 'book_group_settlement', [s, uuid(), wm]);
    await call(t.owner, 'book_group_settlement', [s, uuid(), wo]);
    expect([await balance(t.member, wm), await balance(t.owner, wo)]).toEqual([45_000, 5_000]);
    expect((await pgError(call(t.member, 'book_group_settlement', [s, uuid(), wm]))).code).toBe('PT409');
  });
});

describe('yasal kayıt, dışa aktarma, hesap silme', () => {
  it('kayıt sırasında kabul edilen sürümler sunucu saatiyle yazılır; geçersiz sürüm yazılmaz', async () => {
    const id = uuid();
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
      id, `synthetic-${id}@example.test`, json({ display_name: 'U', terms_version: '2026-12-24', privacy_notice_version: 'x' }),
    ]);
    const r = await asUser(db, id, (tx) => tx.query('select document, version from public.legal_acceptances'));
    expect(r.rows).toEqual([{ document: 'terms', version: '2026-12-24' }]);
    expect((await pgError(asUser(db, id, (tx) => tx.query("insert into public.legal_acceptances (user_id, document, version) values ($1, 'terms', '2020-01-01')", [id])))).code).toBe('42501');
  });

  it('dışa aktarma kendi verimi içerir, diğer üyenin adını ve kimliğini içermez', async () => {
    const t = await trip();
    const w = await wallet(t.owner, 'Banka', 100_000);
    await lent(t.owner, w);
    await saveExpense(t, uuid(), 10_000);
    const out = (await call(t.owner, 'export_my_data', [])) as Record<string, unknown>;
    const text = JSON.stringify(out);
    expect(Object.keys(out)).toEqual(expect.arrayContaining(['profile', 'wallets', 'transactions', 'transaction_entries', 'debts', 'goals', 'groups']));
    expect(text).toContain('Akşam yemeği');
    expect(text).not.toContain('Üye');
    expect(text).not.toContain(t.member);
    expect(text).not.toContain(t.mMember);
  });

  const remove = (user: string, amr: { method: string; timestamp: number }[]) =>
    db.transaction(async (tx: Tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [json({ sub: user, role: 'authenticated', amr })]);
      await tx.exec('set local role authenticated');
      await tx.query('select public.delete_my_account()');
    });
  const now = () => Math.floor(Date.now() / 1000);

  it('yakın zamanda parola girilmemişse hesap silinmez', async () => {
    const u = await createUser(db, 'U');
    expect((await pgError(remove(u, []))).code).toBe('PT403');
    expect((await pgError(remove(u, [{ method: 'password', timestamp: now() - 3600 }]))).code).toBe('PT403');
    expect((await pgError(remove(u, [{ method: 'otp', timestamp: now() }]))).code).toBe('PT403');
  });

  it('dolu bir hesap tamamen silinir; diğer üyenin grup bakiyesi ve kendi defteri korunur', async () => {
    const t = await trip();
    const w = await wallet(t.owner, 'Banka', 500_000);
    const wm = await wallet(t.member, 'Üye bankası', 1_000);
    const cat = await expenseCategory(t.owner);
    const { id: debt } = await lent(t.owner, w);
    await call(t.owner, 'add_debt_event', [json({ id: uuid(), debt_id: debt, type: 'payment', occurred_on: DAY, amount: '1000', wallet_id: w, transaction_id: uuid() })]);
    const goalId = await asUser(db, t.owner, async (tx) => (await tx.query("insert into public.goals (user_id, name, target_amount, currency, wallet_id) values ($1, 'Fon', 400000, 'TRY', $2) returning id", [t.owner, w])).rows[0].id);
    await call(t.owner, 'add_goal_contribution', [json({ id: uuid(), goal_id: goalId, amount: '100', occurred_on: DAY })]);
    const e = uuid();
    await saveExpense(t, e, 10_000);
    await call(t.owner, 'book_group_share', [e, uuid(), w, cat]);
    await call(t.member, 'book_group_share', [e, uuid(), null, await expenseCategory(t.member)]);
    const solo = await asUser(db, t.owner, async (tx) => (await tx.query("select public.create_group('Yalnız', 'TRY', 'other', 'Ben') as id")).rows[0].id);

    await remove(t.owner, [{ method: 'password', timestamp: now() }]);

    for (const table of ['profiles', 'auth.users']) {
      const key = table === 'profiles' ? 'public.profiles' : table;
      expect((await db.query(`select 1 from ${key} where id = $1`, [t.owner])).rows).toEqual([]);
    }
    for (const table of ['wallets', 'categories', 'transactions', 'transaction_entries', 'debts', 'debt_events', 'goals', 'goal_contributions', 'counterparties', 'legal_acceptances', 'budget_settings']) {
      expect((await db.query(`select 1 from public.${table} where user_id = $1`, [t.owner])).rows, table).toEqual([]);
    }
    expect((await db.query('select 1 from public.groups where id = $1', [solo])).rows).toEqual([]);

    const view = await asUser(db, t.member, async (tx) => ({
      members: (await tx.query('select id, display_name, role, user_id from public.group_members where group_id = $1', [t.group])).rows,
      balances: (await tx.query('select member_id, balance from public.group_balances($1)', [t.group])).rows,
    }));
    expect(view.members.find((m) => m.id === t.mOwner)).toMatchObject({ display_name: 'Eski üye', user_id: null });
    expect(view.members.find((m) => m.id === t.mMember)).toMatchObject({ role: 'owner' });
    expect(Object.fromEntries(view.balances.map((b) => [b.member_id, Number(b.balance)]))).toEqual({ [t.mOwner]: 5_000, [t.mMember]: -5_000 });
    expect(await balance(t.member, wm)).toBe(1_000);
    // Denetim izinde silinen kişinin adı kalmaz.
    const trail = await db.query('select snapshot::text as s from public.audit_events where group_id = $1', [t.group]);
    expect(trail.rows.map((r) => r.s ?? '').join()).not.toContain('Sahip');
  });
});

describe('taksitli alışveriş', () => {
  it('dönem öncesi alışverişin süren taksitleri listelenir, düzeltilen listelenmez', async () => {
    const u = await createUser(db, 'U');
    const w = await wallet(u, 'Kart');
    const cat = await expenseCategory(u);
    const id = uuid();
    await asUser(db, u, (tx) =>
      tx.query('select * from public.post_transaction($1, $2)', [
        json({ id, kind: 'expense', occurred_on: DAY, installment_count: 3, installment_first_due: '2027-01-05' }),
        json([
          { account_type: 'category', category_id: cat, amount: '9000', currency: 'TRY' },
          { account_type: 'wallet', wallet_id: w, amount: '-9000', currency: 'TRY' },
        ]),
      ]),
    );
    const open = (from: string) => asUser(db, u, async (tx) => (await tx.query('select transaction_id, amount from public.open_installments($1)', [from])).rows);
    expect(await open('2027-02-01')).toEqual([{ transaction_id: id, amount: '9000' }]);
    expect(await open('2027-05-01')).toEqual([]);
    await call(u, 'correct_transaction', [id, uuid(), null, null]);
    expect(await open('2027-02-01')).toEqual([]);
  });
});
