/**
 * Faz 1 denetim bulguları — veritabanı tarafı (PGlite + Supabase taslağı).
 * Bu testler gerçek Supabase'in davranışını kanıtlamaz; dağıtılmış ortam
 * kapısı ayrıca açık tutulur (docs/AUDIT_2026-12.md, A7).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  allRegistryCurrencies, expenseTx, normalizeExpense, reverseTransaction, transferTx, type GroupExpense,
} from '../../packages/financial-engine/src';
import { asUser, createDb, createUser, groupExpensePayload, pgError, postTx, saveGroupExpense, type Db } from './harness';

let db: Db;
let alice: string;
let bob: string;
let groupId: string;
let members: string[];

const q = <T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) =>
  asUser(db, user, async (tx) => (await tx.query<T>(sql, params)).rows);

const wallet = async (user: string, name: string, currency = 'TRY') =>
  (await q<{ id: string }>(user, 'insert into public.wallets (user_id, name, kind, currency) values ($1, $2, $3, $4) returning id', [
    user, name, 'bank', currency,
  ]))[0]!.id;

const category = async (user: string, key: string) =>
  (await q<{ id: string }>(user, 'select id from public.categories where system_key = $1', [key]))[0]!.id;

beforeAll(async () => {
  db = await createDb();
  alice = await createUser(db, 'Kullanıcı A');
  bob = await createUser(db, 'Kullanıcı B');
  groupId = (await q<{ id: string }>(alice, "select public.create_group('Denetim', 'TRY', 'trip', 'A') as id"))[0]!.id;
  const invite = (await q<{ token: string }>(alice, 'select * from public.create_group_invite($1, 24, 1)', [groupId]))[0]!;
  await q(bob, "select public.accept_group_invite($1, 'B')", [invite.token]);
  members = (await q<{ id: string }>(alice, 'select id from public.group_members where group_id = $1 order by joined_at, id', [groupId]))
    .map((r) => r.id);
});

describe('A1 — para birimi kaydı SQL ile motor aynı', () => {
  it('SQL tablosu motor kaydının birebir kopyası', async () => {
    const rows = await q<{ code: string; numeric_code: string; minor_digits: number; status: string; withdrawn: string | null }>(
      alice, 'select code, numeric_code, minor_digits, status, withdrawn from public.currencies order by code',
    );
    expect(rows).toEqual(allRegistryCurrencies().map((c) => ({
      code: c.code, numeric_code: c.numeric, minor_digits: c.minorDigits, status: c.status, withdrawn: c.withdrawn ?? null,
    })));
  });

  it('currency_minor_digits bilinmeyen kodda hata verir, varsayılan 2 dönmez', async () => {
    expect(await q(alice, "select public.currency_minor_digits('ISK') as d, public.currency_minor_digits('KWD') as k"))
      .toEqual([{ d: 0, k: 3 }]);
    expect((await pgError(q(alice, "select public.currency_minor_digits('ABC')"))).code).toBe('22023');
  });

  it('yeni cüzdan, grup, hedef ve profil yalnızca aktif itibari para kabul eder', async () => {
    for (const c of ['ABC', 'XAU', 'XTS', 'CLF', 'HRK']) {
      expect((await pgError(wallet(alice, `Cüzdan ${c}`, c))).code, c).toBe('22023');
      expect((await pgError(q(alice, "select public.create_group('G', $1, 'trip', 'A')", [c]))).code, c).toBe('22023');
      expect((await pgError(q(alice, "insert into public.goals (user_id, name, target_amount, currency) values ($1, 'H', 100, $2)", [alice, c])))
        .code, c).toBe('22023');
      expect((await pgError(q(alice, 'update public.profiles set default_currency = $1', [c]))).code, c).toBe('22023');
    }
    expect(await wallet(alice, 'Yen hesabı', 'JPY')).toMatch(/[0-9a-f-]{36}/);
  });

  it('tarihî para birimindeki eski kayıtlar korunur, dönüştürülebilir ve düzenlenebilir', async () => {
    // Eski veriyi taklit et: HRK cüzdanı avronun gelişinden önce açılmış.
    const legacy = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.exec('set local session_replication_role = replica');
      await tx.query("insert into public.wallets (id, user_id, name, kind, currency) values ($1, $2, 'Eski kuna', 'bank', 'HRK')", [legacy, alice]);
    });
    await q(alice, "update public.wallets set name = 'Eski kuna hesabı' where id = $1", [legacy]);
    const eur = await wallet(alice, 'Avro', 'EUR');
    const fx = transferTx({
      id: crypto.randomUUID(), date: '2026-12-04', fromWalletId: legacy, toWalletId: eur, amount: 753_450, currency: 'HRK',
      toAmount: 100_000, toCurrency: 'EUR',
    });
    // Faz 3: farklı para birimli transfer elle girilen kur kaydını taşır (1 EUR = 7,5345 HRK).
    await asUser(db, alice, (tx) =>
      postTx(tx, fx, { fx_base: 'EUR', fx_quote: 'HRK', fx_rate: '7.5345', fx_observed_at: '2026-12-04T09:00:00Z', fx_source: 'manual' }));
    const balances = await q<{ currency: string; s: string }>(alice,
      'select currency, sum(amount)::text as s from public.transaction_entries where wallet_id in ($1, $2) group by currency order by currency', [legacy, eur]);
    expect(balances).toEqual([{ currency: 'EUR', s: '100000' }, { currency: 'HRK', s: '-753450' }]);
    expect((await pgError(q(alice, "update public.wallets set currency = 'HRK' where id = $1", [eur]))).code).toBe('22023');
  });
});

describe('A2 — defter yalnızca eklenebilir; düzeltmeler RPC ile ve denetlenebilir', () => {
  let wA: string;
  let groceries: string;
  let posted: ReturnType<typeof expenseTx>;

  beforeAll(async () => {
    wA = await wallet(alice, 'A ana');
    groceries = await category(alice, 'groceries');
    posted = expenseTx({ id: crypto.randomUUID(), date: '2026-12-01', currency: 'TRY', amount: 100_000, walletId: wA, categoryId: groceries });
    await asUser(db, alice, (tx) => postTx(tx, posted));
  });

  it('kaydedilmiş işleme sonradan dengeli satır çifti eklenemez', async () => {
    const err = await pgError(q(alice,
      `insert into public.transaction_entries (transaction_id, user_id, account_type, wallet_id, amount, currency)
       values ($1, $2, 'wallet', $3, -50000, 'TRY')`, [posted.id, alice, wA]));
    expect(err.code).toBe('42501');
  });

  it('RPC dışından doğrudan işlem eklenemez', async () => {
    const err = await pgError(q(alice,
      "insert into public.transactions (id, user_id, kind, occurred_on) values ($1, $2, 'expense', '2026-12-02')", [crypto.randomUUID(), alice]));
    expect(err.code).toBe('42501');
  });

  it('ters kayıt, aslının birebir aynası olmalı', async () => {
    const fake = reverseTransaction(posted, crypto.randomUUID(), '2026-12-02');
    const tampered = { ...fake, entries: fake.entries.map((e) => ({ ...e, amount: Math.sign(e.amount) * 10_000 })) };
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, tampered)))).code).toBe('22023');
    const wrongKind = { ...fake, kind: 'income' as const };
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, wrongKind)))).code).toBe('22023');
  });

  it('ters kaydın ters kaydı yapılamaz; ikinci ters kayıt reddedilir', async () => {
    // Faz 3: ters kayıt aslıyla aynı tarihi taşır.
    const fix = reverseTransaction(posted, crypto.randomUUID(), '2026-12-01');
    await asUser(db, alice, (tx) => postTx(tx, fix));
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, reverseTransaction(fix, crypto.randomUUID(), '2026-12-01'))))).code)
      .toBe('22023');
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, reverseTransaction(posted, crypto.randomUUID(), '2026-12-01'))))).code)
      .toBe('23505');
  });

  it('ters kayıt olmadan işlem iptal (voided_at) edilemez; açıklama düzenlenebilir', async () => {
    expect((await pgError(q(alice, 'update public.transactions set voided_at = now() where id = $1', [posted.id]))).code).toBe('42501');
    expect(await q(alice, "update public.transactions set description = 'Market (düzeltildi)' where id = $1 returning description", [posted.id]))
      .toEqual([{ description: 'Market (düzeltildi)' }]);
  });

  it("başkasının grubuna ait gider kimliğiyle işlem bağlanamaz", async () => {
    const outsider = await createUser(db, 'Dışarıdan');
    const wO = await wallet(outsider, 'O');
    const cat = await category(outsider, 'dining');
    const e: GroupExpense = { id: crypto.randomUUID(), total: 2_000, currency: 'TRY', payers: { [members[0]!]: 2_000 }, split: { method: 'equal', members } };
    await asUser(db, alice, (tx) => saveGroupExpense(tx, groupExpensePayload(e, groupId, 'TRY', members, { description: 'Ö', occurredOn: '2026-12-01' })));
    const t = { ...expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId: wO, categoryId: cat }), groupExpenseId: e.id };
    expect((await pgError(asUser(db, outsider, (tx) => postTx(tx, t)))).code).toBe('42501');
  });
});

describe('A4 — idempotency', () => {
  it('aynı anahtarla farklı içerik çatışma döner; aynı içerik tekrar uygulanmaz', async () => {
    const w = await wallet(alice, 'Idem');
    const coffee = await category(alice, 'coffee');
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 9_500, walletId: w, categoryId: coffee, idempotencyKey: 'dev-9:op-1' });
    expect((await asUser(db, alice, (tx) => postTx(tx, t))).rows[0]).toEqual({ transaction_id: t.id, duplicate: false });
    expect((await asUser(db, alice, (tx) => postTx(tx, { ...t, id: crypto.randomUUID() }))).rows[0]).toEqual({ transaction_id: t.id, duplicate: true });
    const divergent = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 19_500, walletId: w, categoryId: coffee, idempotencyKey: 'dev-9:op-1' });
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, divergent)))).code).toBe('PT409');
    const sameIdOtherBody = { ...divergent, id: t.id, idempotencyKey: 'dev-9:op-2' };
    expect((await pgError(asUser(db, alice, (tx) => postTx(tx, sameIdOtherBody)))).code).toBe('PT409');
    const n = await q<{ n: number }>(alice, 'select count(*)::int as n from public.transaction_entries where wallet_id = $1', [w]);
    expect(n).toEqual([{ n: 1 }]);
  });

  it('grup gideri oluşturma isteğinin tekrarı aynı sonucu döner, farklı içerik çatışır', async () => {
    const e: GroupExpense = { id: crypto.randomUUID(), total: 7_000, currency: 'TRY', payers: { [members[1]!]: 7_000 }, split: { method: 'equal', members } };
    const payload = groupExpensePayload(e, groupId, 'TRY', members, { description: 'Taksi', occurredOn: '2026-12-03' });
    expect((await asUser(db, bob, (tx) => saveGroupExpense(tx, payload))).rows[0]).toEqual({ expense_id: e.id, version: 1 });
    expect((await asUser(db, bob, (tx) => saveGroupExpense(tx, payload))).rows[0]).toEqual({ expense_id: e.id, version: 1 });
    const changed = structuredClone(payload);
    changed.expense.description = 'Taksi (farklı)';
    expect((await pgError(asUser(db, bob, (tx) => saveGroupExpense(tx, changed)))).code).toBe('PT409');
  });

  it('aynı kimlikle farklı ödeşme kaydı çatışır', async () => {
    const [a, b] = members as [string, string];
    const id = crypto.randomUUID();
    await q(bob, "select public.record_settlement($1, $2, $3, 1000, '2026-12-03', null, $4)", [groupId, b, a, id]);
    expect(await q(bob, "select public.record_settlement($1, $2, $3, 1000, '2026-12-03', null, $4) as id", [groupId, b, a, id])).toEqual([{ id }]);
    expect((await pgError(q(bob, "select public.record_settlement($1, $2, $3, 9000, '2026-12-03', null, $4)", [groupId, b, a, id]))).code).toBe('PT409');
  });
});

describe('A3 — grup gideri bölüşümü sunucuda doğrulanır', () => {
  const base = (over: Partial<GroupExpense> = {}): GroupExpense => {
    const total = over.total ?? 10_000;
    return { id: crypto.randomUUID(), total, currency: 'TRY', payers: { [members[0]!]: total }, split: { method: 'equal', members }, ...over };
  };

  it('aynı para biriminde amount_group satırlar arasında kaydırılamaz', async () => {
    const p = groupExpensePayload(base(), groupId, 'TRY', members, { description: 'Kaydırma', occurredOn: '2026-12-03' });
    p.shares[0]!.amount_group = 9_000;
    p.shares[1]!.amount_group = 1_000;
    expect((await pgError(asUser(db, alice, (tx) => saveGroupExpense(tx, p)))).code).toBe('22023');
  });

  it('kurlu giderde dönüştürülmüş paylar kaydırılamaz; toplam kurla birebir eşleşmeli', async () => {
    const fx = base({ currency: 'EUR', rateToGroupCurrency: '41.25', total: 10_001 });
    const p = groupExpensePayload(fx, groupId, 'TRY', members, { description: 'Kur', occurredOn: '2026-12-03' });
    p.shares[0]!.amount_group += 1;
    p.shares[1]!.amount_group -= 1;
    expect((await pgError(asUser(db, alice, (tx) => saveGroupExpense(tx, p)))).code).toBe('22023');
    const offByOne = groupExpensePayload(fx, groupId, 'TRY', members, { description: 'Kur', occurredOn: '2026-12-03' });
    offByOne.expense.total_group += 1;
    offByOne.payers[0]!.amount_group += 1;
    offByOne.shares[0]!.amount_group += 1;
    expect((await pgError(asUser(db, alice, (tx) => saveGroupExpense(tx, offByOne)))).code).toBe('22023');
  });

  it('"eşit" yöntemiyle eşit olmayan paylar kabul edilmez', async () => {
    const p = groupExpensePayload(base(), groupId, 'TRY', members, { description: 'Eşit değil', occurredOn: '2026-12-03' });
    p.shares[0]!.amount = 9_000; p.shares[0]!.amount_group = 9_000;
    p.shares[1]!.amount = 1_000; p.shares[1]!.amount_group = 1_000;
    expect((await pgError(asUser(db, alice, (tx) => saveGroupExpense(tx, p)))).code).toBe('22023');
  });

  it('istemci dönüştürülmüş tutarları göndermezse sunucu motorla aynı sonucu üretir', async () => {
    const fx = base({ currency: 'EUR', rateToGroupCurrency: '41.2537', total: 10_003, payers: { [members[0]!]: 6_001, [members[1]!]: 4_002 } });
    const p = groupExpensePayload(fx, groupId, 'TRY', members, { description: 'Sunucu hesaplar', occurredOn: '2026-12-03' });
    const stripped = {
      expense: { ...p.expense, total_group: null },
      payers: p.payers.map((r) => ({ ...r, amount_group: null })),
      shares: p.shares.map((r) => ({ ...r, amount_group: null })),
    };
    await asUser(db, alice, (tx) => saveGroupExpense(tx, stripped as never));
    const n = normalizeExpense(fx, 'TRY', members);
    const stored = await q<{ member_id: string; amount_group: string }>(alice,
      'select member_id, amount_group::text from public.group_expense_shares where expense_id = $1 order by member_id', [fx.id]);
    expect(Object.fromEntries(stored.map((r) => [r.member_id, Number(r.amount_group)]))).toEqual(Object.fromEntries(n.shares));
    const paid = await q<{ member_id: string; amount_group: string }>(alice,
      'select member_id, amount_group::text from public.group_expense_payers where expense_id = $1', [fx.id]);
    expect(Object.fromEntries(paid.map((r) => [r.member_id, Number(r.amount_group)]))).toEqual(Object.fromEntries(n.paid));
    expect(await q(alice, 'select total_group::int as t from public.group_expenses where id = $1', [fx.id])).toEqual([{ t: n.total }]);
  });

  it('yüzde ve pay ağırlıkları motorla aynı en büyük kalan dağılımını verir', async () => {
    const [a, b] = members as [string, string];
    for (const split of [
      { method: 'percent' as const, basisPoints: { [a]: 3_333, [b]: 6_667 } },
      { method: 'shares' as const, shares: { [a]: 1, [b]: 2 } },
    ]) {
      const e = base({ total: 10_001, currency: 'KWD', rateToGroupCurrency: '138.2511', split });
      const p = groupExpensePayload(e, groupId, 'TRY', members, { description: split.method, occurredOn: '2026-12-03' });
      expect((await asUser(db, alice, (tx) => saveGroupExpense(tx, p))).rows[0]).toEqual({ expense_id: e.id, version: 1 });
    }
  });
});

describe('A5 — taahhüt örnekleri planlanan tarihle anahtarlanır', () => {
  it('aynı güne kayan iki ödeme ayrı ayrı onaylanabilir', async () => {
    const w = await wallet(alice, 'Fatura');
    const commitment = (await q<{ id: string }>(alice,
      `insert into public.commitments (user_id, name, kind, amount, currency, wallet_id, recurrence)
       values ($1, 'Hafta sonu kursu', 'subscription', 50000, 'TRY', $2, '{"freq":"weekly","start":"2027-03-06","weekdays":[5,6],"adjust":"previous_business_day"}')
       returning id`, [alice, w]))[0]!.id;
    for (const scheduled of ['2027-03-06', '2027-03-07']) {
      await q(alice,
        `insert into public.commitment_instances (commitment_id, user_id, scheduled_on, due_on, amount, status)
         values ($1, $2, $3, '2027-03-05', 50000, 'paid')`, [commitment, alice, scheduled]);
    }
    expect(await q(alice, 'select count(*)::int as n from public.commitment_instances where commitment_id = $1', [commitment])).toEqual([{ n: 2 }]);
  });
});

describe('i18n hazırlığı — profil yerel ayarı BCP 47', () => {
  it('yazı sistemi ve bölge alt etiketlerini kabul eder, bozuk etiketi reddeder', async () => {
    for (const tag of ['tr-TR', 'en', 'zh-Hans', 'zh-Hans-CN', 'hi-IN', 'es-419', 'ar-EG']) {
      expect(await q(alice, 'update public.profiles set locale = $1 returning locale', [tag]), tag).toEqual([{ locale: tag }]);
    }
    for (const tag of ['tr_TR', 'TR', 'zh-hans', 'english', '']) {
      expect((await pgError(q(alice, 'update public.profiles set locale = $1', [tag]))).code, tag).toBe('23514');
    }
  });
});
