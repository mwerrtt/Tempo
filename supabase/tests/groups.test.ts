import { beforeAll, describe, expect, it } from 'vitest';
import { groupBalances, simplifyDebts, type GroupExpense } from '../../packages/financial-engine/src';
import { asUser, createDb, createUser, groupExpensePayload, pgError, saveGroupExpense, type Db } from './harness';

let db: Db;
let owner: string;
let memberB: string;
let memberC: string;
let outsider: string;
let groupId: string;
let members: string[]; // member ids in group order: A, B, C, D (placeholder)

const rpc = <T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) =>
  asUser(db, user, async (tx) => (await tx.query<T>(sql, params)).rows);

/** Balances of the members under test; former members (e.g. one who joined and left) must be at zero. */
const sqlBalances = async (user: string) => {
  const rows = await rpc<{ member_id: string; balance: string }>(user, 'select * from public.group_balances($1)', [groupId]);
  for (const r of rows) if (!members.includes(r.member_id)) expect(Number(r.balance)).toBe(0);
  return Object.fromEntries(rows.filter((r) => members.includes(r.member_id)).map((r) => [r.member_id, Number(r.balance)]));
};

const engineExpenses = (): GroupExpense[] => {
  const [a, b, c, d] = members as [string, string, string, string];
  return [
    { id: crypto.randomUUID(), total: 400_000, currency: 'TRY', payers: { [a]: 400_000 }, split: { method: 'equal', members: [a, b, c, d] } },
    { id: crypto.randomUUID(), total: 200_000, currency: 'TRY', payers: { [b]: 150_000, [c]: 50_000 }, split: { method: 'equal', members: [b, c, d] } },
    {
      id: crypto.randomUUID(), total: 10_000, currency: 'EUR', rateToGroupCurrency: '41.25', payers: { [a]: 10_000 },
      split: { method: 'equal', members: [a, b, c] },
    },
  ];
};

beforeAll(async () => {
  db = await createDb();
  owner = await createUser(db, 'Kullanıcı A');
  memberB = await createUser(db, 'Kullanıcı B');
  memberC = await createUser(db, 'Kullanıcı C');
  outsider = await createUser(db, 'Dışarıdan');

  groupId = (await rpc<{ id: string }>(owner, "select public.create_group('Ev arkadaşları', 'TRY', 'home', 'A') as id"))[0]!.id;
  const invite = (await rpc<{ token: string }>(owner, 'select * from public.create_group_invite($1, 72, 2)', [groupId]))[0]!;
  await rpc(memberB, "select public.accept_group_invite($1, 'B')", [invite.token]);
  await rpc(memberC, "select public.accept_group_invite($1, 'C')", [invite.token]);
  await rpc(owner, "insert into public.group_members (group_id, display_name) values ($1, 'D (uygulamasız)')", [groupId]);
  members = (await rpc<{ id: string }>(owner, 'select id from public.group_members where group_id = $1 order by joined_at, id', [groupId])).map((r) => r.id);
});

describe('invites', () => {
  it('enforces use limits and never exposes the token hash', async () => {
    const used = await pgError(rpc(outsider, "select public.create_group_invite($1)", [groupId]));
    expect(used.code).toBe('42501');
    expect((await pgError(rpc(owner, 'select token_hash from public.group_invites'))).code).toBe('42501');
    expect(await rpc(owner, 'select use_count, max_uses from public.group_invites')).toEqual([{ use_count: 2, max_uses: 2 }]);
  });

  it('rejects malformed, unknown, used-up, expired and revoked tokens with the same error', async () => {
    const bad = async (token: string) => pgError(rpc(outsider, 'select public.accept_group_invite($1, $2)', [token, 'X']));
    const fresh = async () => (await rpc<{ invite_id: string; token: string }>(owner, 'select * from public.create_group_invite($1, 1, 1)', [groupId]))[0]!;

    const results = [await bad('not-a-token'), await bad('a'.repeat(64))];
    const expired = await fresh();
    await db.query("update public.group_invites set created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' where id = $1", [expired.invite_id]);
    results.push(await bad(expired.token));
    const revoked = await fresh();
    await rpc(owner, 'select public.revoke_group_invite($1)', [revoked.invite_id]);
    results.push(await bad(revoked.token));
    const usedUp = await fresh();
    await rpc(memberB, 'select public.accept_group_invite($1)', [usedUp.token]); // already a member: idempotent, not consumed
    await rpc(outsider, "select public.accept_group_invite($1, 'Dışarıdan')", [usedUp.token]);
    await rpc(outsider, 'select public.leave_group($1)', [groupId]);
    results.push(await bad(usedUp.token));

    for (const r of results) expect(r).toEqual({ code: '22023', message: 'invite is invalid or expired' });
  });

  it('only admins can invite or revoke', async () => {
    expect((await pgError(rpc(memberB, 'select public.create_group_invite($1)', [groupId]))).code).toBe('42501');
  });
});

describe('privacy between members', () => {
  it('outsiders and former members see nothing of the group', async () => {
    for (const table of ['groups', 'group_members', 'group_expenses', 'group_settlements', 'audit_events']) {
      expect(await rpc(outsider, `select id from public.${table}`)).toHaveLength(0);
    }
    expect(await rpc(outsider, 'select * from public.group_balances($1)', [groupId])).toHaveLength(0);
  });

  it('üyenin gruba ayırdığı kişisel bütçe okunamaz ve yazılamaz (sütun yetkisi yok)', async () => {
    await expect(rpc(memberB, 'select personal_budget from public.group_members')).rejects.toThrow(/permission denied/);
    await expect(rpc(memberB, 'update public.group_members set personal_budget = 1 where user_id = $1', [memberB])).rejects.toThrow(/permission denied/);
  });

  it("members never see each other's personal data", async () => {
    await rpc(owner, "insert into public.wallets (user_id, name, kind, currency) values ($1, 'Maaş', 'bank', 'TRY')", [owner]);
    await rpc(owner, "insert into public.goals (user_id, name, target_amount, currency) values ($1, 'Motosiklet', 12000000, 'TRY')", [owner]);
    for (const table of ['wallets', 'goals', 'transactions', 'transaction_entries', 'debts', 'commitments', 'income_sources']) {
      const rows = await rpc(memberB, `select * from public.${table} where user_id = $1`, [owner]);
      expect(rows, table).toHaveLength(0);
    }
    expect(await rpc(memberB, 'select id from public.profiles')).toEqual([{ id: memberB }]);
  });
});

describe('shared expenses', () => {
  let saved: GroupExpense[] = [];

  it('stores engine-computed splits; SQL balances equal engine balances', async () => {
    saved = engineExpenses();
    const creators = [owner, memberB, memberC];
    for (const [i, e] of saved.entries()) {
      const payload = groupExpensePayload(e, groupId, 'TRY', members, { description: `Gider ${i + 1}`, occurredOn: '2026-12-01' });
      const result = await asUser(db, creators[i]!, (tx) => saveGroupExpense(tx, payload));
      expect(result.rows[0]).toEqual({ expense_id: e.id, version: 1 });
    }
    const expected = Object.fromEntries(groupBalances(saved, [], 'TRY', members));
    const actual = await sqlBalances(memberC);
    expect(actual).toEqual(expected);
    expect(Object.values(actual).reduce((a, b) => a + b, 0)).toBe(0);
    expect(simplifyDebts(new Map(Object.entries(actual)), members)).toHaveLength(3);
  });

  it('rejects payloads whose payers, shares or conversion do not add up', async () => {
    const [a, b] = members as [string, string];
    const base: GroupExpense = { id: crypto.randomUUID(), total: 10_000, currency: 'TRY', payers: { [a]: 10_000 }, split: { method: 'equal', members: [a, b] } };
    const payload = groupExpensePayload(base, groupId, 'TRY', members, { description: 'Bozuk', occurredOn: '2026-12-02' });
    const shareOff = structuredClone(payload);
    shareOff.shares[0]!.amount += 1;
    shareOff.shares[0]!.amount_group += 1;
    expect((await pgError(asUser(db, owner, (tx) => saveGroupExpense(tx, shareOff)))).message).toMatch(/shares must sum/);

    const fx: GroupExpense = { ...base, id: crypto.randomUUID(), currency: 'EUR', rateToGroupCurrency: '41.25' };
    const fxPayload = groupExpensePayload(fx, groupId, 'TRY', members, { description: 'Kur', occurredOn: '2026-12-02' });
    fxPayload.expense.total_group += 500;
    fxPayload.payers[0]!.amount_group += 500;
    fxPayload.shares[0]!.amount_group += 500;
    expect((await pgError(asUser(db, owner, (tx) => saveGroupExpense(tx, fxPayload)))).message).toMatch(/does not match the rate/);
  });

  it('rejects outsiders and members of other groups', async () => {
    const [a] = members as [string];
    const e: GroupExpense = { id: crypto.randomUUID(), total: 5_000, currency: 'TRY', payers: { [a]: 5_000 }, split: { method: 'equal', members: [a] } };
    const payload = groupExpensePayload(e, groupId, 'TRY', members, { description: 'Yabancı', occurredOn: '2026-12-02' });
    expect((await pgError(asUser(db, outsider, (tx) => saveGroupExpense(tx, payload)))).code).toBe('42501');

    const otherGroup = (await rpc<{ id: string }>(outsider, "select public.create_group('Başka grup', 'TRY', 'trip', 'X') as id"))[0]!.id;
    const foreignMember = (await rpc<{ id: string }>(outsider, 'select id from public.group_members where group_id = $1', [otherGroup]))[0]!.id;
    const sneaky = groupExpensePayload(
      { ...e, payers: { [foreignMember]: 5_000 }, split: { method: 'equal', members: [foreignMember] } },
      groupId, 'TRY', [...members, foreignMember], { description: 'Sızma', occurredOn: '2026-12-02' },
    );
    expect((await pgError(asUser(db, owner, (tx) => saveGroupExpense(tx, sneaky)))).code).toBe('23503');
  });

  it('detects edit conflicts and limits who can edit', async () => {
    const dinner = saved[1]!; // created by B
    const payload = groupExpensePayload(dinner, groupId, 'TRY', members, { description: 'Akşam yemeği (düzeltildi)', occurredOn: '2026-12-01' });
    expect((await pgError(asUser(db, memberB, (tx) => saveGroupExpense(tx, payload, null)))).code).toBe('PT409');
    expect((await pgError(asUser(db, memberC, (tx) => saveGroupExpense(tx, payload, 1)))).code).toBe('42501');
    const edited = await asUser(db, owner, (tx) => saveGroupExpense(tx, payload, 1)); // admin may edit
    expect(edited.rows[0]).toEqual({ expense_id: dinner.id, version: 2 });
    expect((await pgError(asUser(db, memberB, (tx) => saveGroupExpense(tx, payload, 1)))).code).toBe('PT409');
  });

  it('soft-deletes expenses and leaves an audit trail', async () => {
    const extra: GroupExpense = {
      id: crypto.randomUUID(), total: 30_000, currency: 'TRY', payers: { [members[1]!]: 30_000 }, split: { method: 'equal', members: members.slice(0, 3) },
    };
    await asUser(db, memberB, (tx) => saveGroupExpense(tx, groupExpensePayload(extra, groupId, 'TRY', members, { description: 'Market', occurredOn: '2026-12-03' })));
    const before = await sqlBalances(owner);
    await rpc(memberB, 'select public.delete_group_expense($1, 1)', [extra.id]);
    const after = await sqlBalances(owner);
    expect(after).toEqual(Object.fromEntries(groupBalances(saved, [], 'TRY', members)));
    expect(after).not.toEqual(before);
    const audit = await rpc<{ action: string }>(memberC, "select action from public.audit_events where entity = 'expense' and entity_id = $1 order by id", [extra.id]);
    expect(audit.map((r) => r.action)).toEqual(['create', 'delete']);
  });
});

describe('settlements', () => {
  it('count only after the receiver confirms', async () => {
    const [a, b] = members as [string, string];
    const before = await sqlBalances(owner);
    const owed = -before[b]!;
    expect(owed).toBeGreaterThan(0);
    const id = (await rpc<{ id: string }>(memberB, "select public.record_settlement($1, $2, $3, $4, '2026-12-03') as id", [groupId, b, a, owed]))[0]!.id;
    expect(await sqlBalances(owner)).toEqual(before);
    expect((await pgError(rpc(memberB, 'select public.respond_to_settlement($1, true)', [id]))).code).toBe('42501');
    await rpc(owner, 'select public.respond_to_settlement($1, true)', [id]);
    const after = await sqlBalances(owner);
    expect(after[b]).toBe(0);
    expect(after[a]).toBe(before[a]! - owed);
    expect((await pgError(rpc(owner, 'select public.respond_to_settlement($1, false)', [id]))).code).toBe('PT409');
  });

  it('members can leave only with a zero balance', async () => {
    expect((await pgError(rpc(memberC, 'select public.leave_group($1)', [groupId]))).code).toBe('PT409');
    await rpc(memberB, 'select public.leave_group($1)', [groupId]);
    expect(await rpc(memberB, 'select * from public.group_expenses')).toHaveLength(0);
  });
});

describe('account deletion', () => {
  it('removes personal data but keeps group history consistent', async () => {
    const before = await sqlBalances(owner);
    await rpc(memberC, "insert into public.wallets (user_id, name, kind, currency) values ($1, 'C nakit', 'cash', 'TRY')", [memberC]);
    await db.query('delete from auth.users where id = $1', [memberC]);
    const c = members[2]!;
    expect((await db.query('select count(*)::int as n from public.wallets where user_id = $1', [memberC])).rows[0]).toEqual({ n: 0 });
    expect((await db.query('select user_id from public.group_members where id = $1', [c])).rows[0]).toEqual({ user_id: null });
    expect(await sqlBalances(owner)).toEqual(before);
  });
});
