/**
 * Bellek içi kişisel finans tabloları ve RPC'leri (fakeSupabase için). Sunucu
 * davranışının yalnızca uygulamanın dayandığı kısmını taklit eder: dengeli
 * kayıt, idempotent kimlikler, plan oluşumunun bir kez karşılanması, düzeltme
 * (ters kayıt + yeni kayıt), bakiye ve sayfalı geçmiş. Gerçek kurallar
 * supabase/tests altında PGlite, Postgres 16 ve HTTP üzerinden ayrıca doğrulanır.
 * Sentetik veri ve nötr kimlikler kullanılır.
 */
import { computeShares, groupBalances, type GroupExpense, type SplitSpec } from '@tempo/financial-engine';

type Row = Record<string, unknown>;

export interface FakeEntry {
  account_type: string;
  wallet_id: string | null;
  category_id: string | null;
  counterparty_id: string | null;
  group_id: string | null;
  amount: string;
  currency: string;
}

export interface FakeTx {
  id: string;
  kind: string;
  occurred_on: string;
  description: string | null;
  created_at: string;
  reverses_id: string | null;
  replaces_id: string | null;
  commitment_id: string | null;
  income_source_id: string | null;
  planned_on: string | null;
  unplanned_essential: boolean;
  fx_base: string | null;
  fx_quote: string | null;
  fx_rate: string | null;
  fx_observed_at: string | null;
  fx_source_label: string | null;
  installment_count: number | null;
  installment_first_due: string | null;
  entries: FakeEntry[];
  payload: string;
}

const SYSTEM_CATEGORIES: [string, 'income' | 'expense', string | null, boolean, number][] = [
  ['rent', 'expense', 'fixed', false, 10],
  ['dues', 'expense', 'fixed', false, 20],
  ['electricity', 'expense', 'fixed', false, 30],
  ['subscriptions', 'expense', 'fixed', false, 80],
  ['groceries', 'expense', 'variable', false, 100],
  ['health', 'expense', 'variable', true, 110],
  ['transport', 'expense', 'variable', false, 120],
  ['dining', 'expense', 'discretionary', false, 200],
  ['coffee', 'expense', 'discretionary', false, 210],
  ['other_expense', 'expense', 'variable', false, 290],
  ['salary', 'income', null, false, 300],
  ['other_income', 'income', null, false, 390],
];

const pgError = (code: string, message = code) => ({ code, message, details: null, hint: null });

export function createFakeFinance() {
  let clock = Date.parse('2026-12-04T09:00:00Z');
  const now = () => new Date((clock += 1000)).toISOString();
  let seq = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

  const state = {
    wallets: [] as Row[],
    categories: SYSTEM_CATEGORIES.map(([key, kind, cls, exempt, ord], i) => ({
      id: `cat-${key}`,
      system_key: key,
      name: null,
      kind,
      spending_class: cls,
      pace_exempt: exempt,
      sort_order: ord,
      archived_at: null,
      created_at: new Date(clock - 100000 + i).toISOString(),
    })) as Row[],
    income_sources: [] as Row[],
    commitments: [] as Row[],
    goals: [] as Row[],
    goal_contributions: [] as Row[],
    category_budgets: [] as Row[],
    counterparties: [] as Row[],
    debts: [] as Row[],
    debt_installments: [] as Row[],
    debt_events: [] as Row[],
    groups: [] as Row[],
    group_members: [] as Row[],
    group_invites: [] as Row[],
    group_expenses: [] as Row[],
    group_settlements: [] as Row[],
    group_bookings: [] as Row[],
    audit_events: [] as Row[],
    accountDeleted: false,
    transactions: [] as FakeTx[],
    /** Sıradaki N RPC çağrısını ağ hatasıyla düşürür (tekrar deneme testleri için). */
    failNext: 0,
  };

  const reversedBy = (id: string) => state.transactions.find((t) => t.reverses_id === id)?.id ?? null;
  const replacedBy = (id: string) => state.transactions.find((t) => t.replaces_id === id)?.id ?? null;
  const effective = (t: FakeTx) => !t.reverses_id && !reversedBy(t.id);

  function postTransaction(tx: Row, rawEntries: Row[], replaces: string | null): { error: unknown } | { id: string; duplicate: boolean } {
    const id = String(tx.id ?? '');
    if (!id) return { error: pgError('22023', 'transaction id is required') };
    const entries: FakeEntry[] = rawEntries.map((e) => ({
      account_type: String(e.account_type),
      wallet_id: (e.wallet_id as string | null) ?? null,
      category_id: (e.category_id as string | null) ?? null,
      counterparty_id: (e.counterparty_id as string | null) ?? null,
      group_id: (e.group_id as string | null) ?? null,
      amount: String(e.amount),
      currency: String(e.currency),
    }));
    const payload = JSON.stringify({ tx: { ...tx, id }, entries, replaces });
    const existing = state.transactions.find((t) => t.id === id);
    if (existing) {
      if (existing.payload !== payload) return { error: pgError('PT409', 'transaction id reused with a different payload') };
      return { id, duplicate: true };
    }
    if (entries.length < 2) return { error: pgError('22023', 'a transaction needs at least two entries') };
    const sums = new Map<string, bigint>();
    for (const e of entries) {
      if (!/^-?\d+$/.test(e.amount)) return { error: pgError('22P02', 'invalid amount') };
      const v = BigInt(e.amount);
      if (v === 0n) return { error: pgError('22023', 'zero entry') };
      if (v > BigInt(Number.MAX_SAFE_INTEGER) || -v > BigInt(Number.MAX_SAFE_INTEGER)) return { error: pgError('22003', 'amount out of range') };
      sums.set(e.currency, (sums.get(e.currency) ?? 0n) + v);
      if (e.account_type === 'wallet') {
        const w = state.wallets.find((x) => x.id === e.wallet_id);
        if (!w) return { error: pgError('23503', 'wallet not found') };
        if (w.currency !== e.currency) return { error: pgError('22023', 'wallet currency mismatch') };
        if (w.archived_at && !tx.reverses_id) return { error: pgError('22023', 'wallet is archived') };
      }
      if (e.account_type === 'category' && !state.categories.some((c) => c.id === e.category_id)) {
        return { error: pgError('23503', 'category not found') };
      }
    }
    const fx = Boolean(tx.fx_rate);
    if (!fx && [...sums.values()].some((v) => v !== 0n)) return { error: pgError('22023', 'entries do not balance') };
    const plannedOn = (tx.planned_on as string | null) ?? null;
    const link = (tx.income_source_id as string | null) ?? (tx.commitment_id as string | null) ?? null;
    if (plannedOn && link) {
      const clash = state.transactions.some(
        (t) => effective(t) && t.planned_on === plannedOn && (t.income_source_id === link || t.commitment_id === link) && t.id !== replaces,
      );
      if (clash) return { error: pgError('23505', 'this planned occurrence is already settled') };
    }
    state.transactions.push({
      id,
      kind: String(tx.kind),
      occurred_on: String(tx.occurred_on),
      description: (tx.description as string | null) ?? null,
      created_at: now(),
      reverses_id: (tx.reverses_id as string | null) ?? null,
      replaces_id: replaces,
      commitment_id: (tx.commitment_id as string | null) ?? null,
      income_source_id: (tx.income_source_id as string | null) ?? null,
      planned_on: plannedOn,
      unplanned_essential: tx.unplanned_essential === true,
      fx_base: (tx.fx_base as string | null) ?? null,
      fx_quote: (tx.fx_quote as string | null) ?? null,
      fx_rate: (tx.fx_rate as string | null) ?? null,
      fx_observed_at: (tx.fx_observed_at as string | null) ?? null,
      fx_source_label: (tx.fx_source_label as string | null) ?? null,
      installment_count: (tx.installment_count as number | null) ?? null,
      installment_first_due: (tx.installment_first_due as string | null) ?? null,
      entries,
      payload,
    });
    return { id, duplicate: false };
  }

  const listRow = (t: FakeTx): Row => ({
    id: t.id,
    kind: t.kind,
    occurred_on: t.occurred_on,
    description: t.description,
    created_at: t.created_at,
    reverses_id: t.reverses_id,
    replaces_id: t.replaces_id,
    reversed_by: reversedBy(t.id),
    replaced_by: replacedBy(t.id),
    commitment_id: t.commitment_id,
    income_source_id: t.income_source_id,
    planned_on: t.planned_on,
    unplanned_essential: t.unplanned_essential,
    installment_count: t.installment_count,
    installment_first_due: t.installment_first_due,
    fx_base: t.fx_base,
    fx_quote: t.fx_quote,
    fx_rate: t.fx_rate,
    fx_observed_at: t.fx_observed_at,
    fx_source: t.fx_rate ? 'manual' : null,
    fx_source_label: t.fx_source_label,
    reporting_currency: null,
    reporting_amount: null,
    entries: t.entries,
  });

  const ok = <T>(data: T) => ({ data, error: null });
  const fail = (error: unknown) => ({ data: null, error });

  /** Cüzdan ↔ karşı hesap kaydı (borç, hedef ve grup işlemleri için). */
  const post = (id: unknown, kind: string, on: unknown, legs: [Row, number][], currency: unknown) => {
    const r = postTransaction({ id, kind, occurred_on: on }, legs.map(([account, amount]) => ({ ...account, amount: String(amount), currency })), null);
    return 'error' in r ? r.error : null;
  };
  const wallet = (id: unknown): Row => ({ account_type: 'wallet', wallet_id: id });
  const reverse = (txId: unknown) => {
    const original = state.transactions.find((t) => t.id === txId);
    if (!original || reversedBy(original.id)) return;
    postTransaction(
      { id: uuid(), kind: original.kind, occurred_on: original.occurred_on, reverses_id: original.id },
      original.entries.map((e) => ({ ...e, amount: String(-Number(e.amount)) })),
      null,
    );
  };
  const memberOrder = (groupId: unknown) => state.group_members.filter((m) => m.group_id === groupId).map((m) => String(m.id));
  const engineExpense = (e: Row): GroupExpense => ({
    id: String(e.id),
    total: Number(e.total),
    currency: String(e.currency),
    payers: Object.fromEntries((e.group_expense_payers as Row[]).map((p) => [p.member_id, Number(p.amount)])),
    split: { method: 'exact', amounts: Object.fromEntries((e.group_expense_shares as Row[]).map((s) => [s.member_id, Number(s.amount)])) },
    ...(e.rate_to_group ? { rateToGroupCurrency: String(e.rate_to_group) } : {}),
  });
  const audit = (groupId: unknown, entity: string, action: string) =>
    state.audit_events.unshift({ id: state.audit_events.length + 1, group_id: groupId, actor_id: 'me', entity, action, created_at: now() });

  const plannerRpcs: Record<string, (args: Row) => { data: unknown; error: unknown }> = {
    open_installments: (args) =>
      ok(
        state.transactions
          .filter((t) => t.installment_count && effective(t) && t.occurred_on >= '2000-01-01' && Boolean(args.p_from))
          .map((t) => {
            const cat = t.entries.find((e) => e.account_type === 'category')!;
            return {
              transaction_id: t.id,
              occurred_on: t.occurred_on,
              wallet_id: t.entries.find((e) => e.account_type === 'wallet')!.wallet_id,
              category_id: cat.category_id,
              currency: cat.currency,
              amount: cat.amount,
              installment_count: t.installment_count,
              installment_first_due: t.installment_first_due,
              description: t.description,
            };
          }),
      ),
    add_goal_contribution: (args) => {
      const p = args.p as Row;
      const goal = state.goals.find((g) => g.id === p.goal_id);
      if (!goal) return fail(pgError('22023', 'goal not found'));
      if (state.goal_contributions.some((c) => c.id === p.id)) return ok(p.id);
      const amount = Number(p.amount);
      if (p.other_wallet_id) {
        const error = post(p.transaction_id, 'transfer', p.occurred_on, [[wallet(p.other_wallet_id), -amount], [wallet(goal.wallet_id), amount]], goal.currency);
        if (error) return fail(error);
      }
      state.goal_contributions.push({ id: p.id, goal_id: p.goal_id, amount, occurred_on: p.occurred_on, note: p.note, transaction_id: p.other_wallet_id ? p.transaction_id : null, created_at: now() });
      return ok(p.id);
    },
    remove_goal_contribution: (args) => {
      const i = state.goal_contributions.findIndex((c) => c.id === args.p_contribution_id);
      if (i < 0) return fail(pgError('22023'));
      reverse(state.goal_contributions[i]!.transaction_id);
      state.goal_contributions.splice(i, 1);
      return ok(null);
    },
    create_debt: (args) => {
      const d = args.p_debt as Row;
      if (state.debts.some((x) => x.id === d.id)) return ok(d.id);
      let person = state.counterparties.find((c) => c.id === d.counterparty_id || String(c.display_name).toLocaleLowerCase('tr') === String(d.counterparty_name ?? '').toLocaleLowerCase('tr'));
      if (!person) {
        person = { id: uuid(), display_name: d.counterparty_name, archived_at: null, created_at: now() };
        state.counterparties.push(person);
      }
      const sign = d.direction === 'lent' ? 1 : -1;
      if (d.wallet_id) {
        const error = post(d.transaction_id, d.direction === 'lent' ? 'lend' : 'borrow', d.created_on, [
          [wallet(d.wallet_id), -sign * Number(d.principal)],
          [{ account_type: 'counterparty', counterparty_id: person.id }, sign * Number(d.principal)],
        ], d.currency);
        if (error) return fail(error);
      }
      state.debts.push({ id: d.id, counterparty_id: person.id, direction: d.direction, principal: Number(d.principal), currency: d.currency, created_on: d.created_on, due_on: d.due_on, note: d.note, deleted_at: null, created_at: now() });
      (d.installments as Row[]).forEach((i, seq) => state.debt_installments.push({ debt_id: d.id, seq: seq + 1, due_on: i.due_on, amount: Number(i.amount) }));
      return ok(d.id);
    },
    add_debt_event: (args) => {
      const e = args.p_event as Row;
      const debt = state.debts.find((d) => d.id === e.debt_id);
      if (!debt) return fail(pgError('22023', 'debt not found'));
      if (state.debt_events.some((x) => x.id === e.id)) return ok(e.id);
      if (e.wallet_id) {
        const sign = debt.direction === 'lent' ? 1 : -1;
        const error = post(e.transaction_id, debt.direction === 'lent' ? 'repayment_in' : 'repayment_out', e.occurred_on, [
          [wallet(e.wallet_id), sign * Number(e.amount)],
          [{ account_type: 'counterparty', counterparty_id: debt.counterparty_id }, -sign * Number(e.amount)],
        ], debt.currency);
        if (error) return fail(error);
      }
      state.debt_events.push({ id: e.id, debt_id: e.debt_id, type: e.type, occurred_on: e.occurred_on, amount: e.amount === null ? null : Number(e.amount), new_due_on: e.new_due_on, transaction_id: e.wallet_id ? e.transaction_id : null, created_at: now() });
      return ok(e.id);
    },
    remove_debt_event: (args) => {
      const i = state.debt_events.findIndex((e) => e.id === args.p_event_id);
      if (i >= 0) {
        reverse(state.debt_events[i]!.transaction_id);
        state.debt_events.splice(i, 1);
      }
      return ok(null);
    },
    delete_debt: (args) => {
      const debt = state.debts.find((d) => d.id === args.p_debt_id);
      if (debt) debt.deleted_at = now();
      return ok(null);
    },
    create_group: (args) => {
      const id = uuid();
      state.groups.push({ id, name: args.p_name, kind: args.p_kind, currency: args.p_currency, budget_amount: null, archived_at: null, created_at: now() });
      state.group_members.push({ id: `m-${id}`, group_id: id, user_id: 'me', display_name: args.p_display_name, role: 'owner', left_at: null, created_at: now() });
      audit(id, 'group', 'create');
      return ok(id);
    },
    group_balances: (args) => {
      const g = state.groups.find((x) => x.id === args.p_group_id)!;
      const balances = groupBalances(
        state.group_expenses.filter((e) => e.group_id === g.id && !e.deleted_at).map(engineExpense),
        state.group_settlements
          .filter((s) => s.group_id === g.id)
          .map((s) => ({ id: String(s.id), from: String(s.from_member), to: String(s.to_member), amount: Number(s.amount), currency: String(g.currency), status: s.status as 'pending' })),
        String(g.currency),
        memberOrder(g.id),
      );
      return ok(memberOrder(g.id).map((id) => ({ member_id: id, balance: balances.get(id) ?? 0 })));
    },
    my_group_bookings: (args) =>
      ok(
        state.group_bookings
          .filter((b) => b.group_id === args.p_group_id)
          .map((b) => ({ transaction_id: b.transaction_id, expense_id: b.expense_id, settlement_id: b.settlement_id, share: String(b.share ?? 0), paid: String(b.paid ?? 0) })),
      ),
    book_group_share: (args) => {
      const e = state.group_expenses.find((x) => x.id === args.p_expense_id)!;
      const mine = (key: string) => Number(((e[key] as Row[]).find((x) => state.group_members.some((m) => m.id === x.member_id && m.user_id === 'me')) ?? { amount: 0 }).amount);
      const share = mine('group_expense_shares');
      const paid = mine('group_expense_payers');
      const old = state.group_bookings.findIndex((b) => b.expense_id === e.id);
      if (old >= 0) reverse(state.group_bookings.splice(old, 1)[0]!.transaction_id);
      const legs: [Row, number][] = [
        [{ account_type: 'category', category_id: args.p_category_id }, share],
        [wallet(args.p_wallet_id), -paid],
        [{ account_type: 'group', group_id: e.group_id }, paid - share],
      ];
      const error = post(args.p_tx_id, 'group_share', e.occurred_on, legs.filter(([, a]) => a !== 0), e.currency);
      if (error) return fail(error);
      state.group_bookings.push({ group_id: e.group_id, expense_id: e.id, settlement_id: null, transaction_id: args.p_tx_id, share, paid });
      return ok(args.p_tx_id);
    },
    unbook_group_share: (args) => {
      const i = state.group_bookings.findIndex((b) => b.expense_id === args.p_expense_id);
      if (i >= 0) reverse(state.group_bookings.splice(i, 1)[0]!.transaction_id);
      return ok(null);
    },
    book_group_settlement: (args) => {
      const s = state.group_settlements.find((x) => x.id === args.p_settlement_id)!;
      if (s.status !== 'confirmed') return fail(pgError('22023', 'settlement is not confirmed'));
      const sign = state.group_members.some((m) => m.id === s.from_member && m.user_id === 'me') ? -1 : 1;
      const error = post(args.p_tx_id, 'group_settlement', s.occurred_on, [[wallet(args.p_wallet_id), sign * Number(s.amount)], [{ account_type: 'group', group_id: s.group_id }, -sign * Number(s.amount)]], 'TRY');
      if (error) return fail(error);
      state.group_bookings.push({ group_id: s.group_id, expense_id: null, settlement_id: s.id, transaction_id: args.p_tx_id, share: null, paid: null });
      return ok(args.p_tx_id);
    },
    create_group_invite: (args) => {
      const row = { id: uuid(), group_id: args.p_group_id, expires_at: '2099-01-01T00:00:00Z', use_count: 0, max_uses: args.p_max_uses, revoked_at: null, created_at: now() };
      state.group_invites.push(row);
      return ok([{ invite_id: row.id, token: 'ab'.repeat(32), expires_at: row.expires_at }]);
    },
    revoke_group_invite: (args) => {
      const row = state.group_invites.find((i) => i.id === args.p_invite_id);
      if (row) row.revoked_at = now();
      return ok(null);
    },
    preview_group_invite: (args) =>
      args.p_token === 'cd'.repeat(32)
        ? ok([{ group_id: 'g-other', group_name: 'Kamp', group_kind: 'trip', currency: 'TRY', member_count: 3, already_member: false }])
        : fail(pgError('22023', 'invite is invalid or expired')),
    accept_group_invite: (args) => {
      state.groups.push({ id: 'g-other', name: 'Kamp', kind: 'trip', currency: 'TRY', budget_amount: null, archived_at: null, created_at: now() });
      state.group_members.push({ id: 'm-other', group_id: 'g-other', user_id: 'me', display_name: args.p_display_name, role: 'member', left_at: null, created_at: now() });
      return ok('g-other');
    },
    save_group_expense: (args) => {
      const e = args.p_expense as Row;
      const shares = args.p_shares as Row[];
      const method = e.split_method as SplitSpec['method'];
      const byMember = (k: string) => Object.fromEntries(shares.map((s) => [s.member_id, Number(s[k])]));
      const split: SplitSpec =
        method === 'equal'
          ? { method, members: shares.map((s) => String(s.member_id)) }
          : method === 'exact'
            ? { method, amounts: byMember('amount') }
            : method === 'percent'
              ? { method, basisPoints: byMember('weight') }
              : { method, shares: byMember('weight') };
      const amounts = computeShares(Number(e.total), split, memberOrder(e.group_id));
      const existing = state.group_expenses.find((x) => x.id === e.id);
      if (existing && args.p_expected_version !== existing.version) return fail(pgError('PT409', 'version conflict'));
      const row: Row = {
        ...e,
        total: Number(e.total),
        total_group: Number(e.total),
        version: existing ? Number(existing.version) + 1 : 1,
        deleted_at: null,
        created_at: existing?.created_at ?? now(),
        group_expense_payers: (args.p_payers as Row[]).map((p) => ({ member_id: p.member_id, amount: Number(p.amount), amount_group: Number(p.amount) })),
        group_expense_shares: shares.map((s) => {
          const amount = (amounts instanceof Map ? amounts.get(String(s.member_id)) : (amounts as Record<string, number>)[String(s.member_id)]) ?? 0;
          return { member_id: s.member_id, weight: s.weight ?? null, amount, amount_group: amount };
        }),
      };
      if (existing) Object.assign(existing, row);
      else state.group_expenses.push(row);
      audit(e.group_id, 'expense', existing ? 'update' : 'create');
      return ok([{ expense_id: e.id, version: row.version }]);
    },
    delete_group_expense: (args) => {
      const row = state.group_expenses.find((x) => x.id === args.p_expense_id);
      if (row) row.deleted_at = now();
      return ok(null);
    },
    record_settlement: (args) => {
      if (!state.group_settlements.some((s) => s.id === args.p_id)) {
        state.group_settlements.push({ id: args.p_id, group_id: args.p_group_id, from_member: args.p_from_member, to_member: args.p_to_member, amount: Number(args.p_amount), occurred_on: args.p_occurred_on, status: 'pending', note: args.p_note, created_by: 'me', created_at: now() });
      }
      return ok(args.p_id);
    },
    respond_to_settlement: (args) => {
      const row = state.group_settlements.find((s) => s.id === args.p_settlement_id);
      if (row) row.status = args.p_accept ? 'confirmed' : 'rejected';
      return ok(null);
    },
    export_my_data: () => ok({ format: 'tempo-export-1', wallets: state.wallets }),
    delete_my_account: () => {
      state.accountDeleted = true;
      return ok(null);
    },
  };

  const rpcs: Record<string, (args: Row) => { data: unknown; error: unknown }> = {
    wallet_balances: () =>
      ok(
        state.wallets.map((w) => {
          const entries = state.transactions.flatMap((t) => t.entries).filter((e) => e.wallet_id === w.id);
          return { wallet_id: w.id, balance: entries.reduce((a, e) => a + BigInt(e.amount), 0n).toString(), entry_count: entries.length };
        }),
      ),
    period_totals: (args) => {
      const totals = new Map<string, { category_id: string; currency: string; amount: bigint; entry_count: number }>();
      for (const t of state.transactions) {
        if (t.occurred_on < String(args.p_from) || t.occurred_on > String(args.p_to)) continue;
        for (const e of t.entries) {
          if (e.account_type !== 'category' || !e.category_id) continue;
          const key = `${e.category_id}:${e.currency}`;
          const cur = totals.get(key) ?? { category_id: e.category_id, currency: e.currency, amount: 0n, entry_count: 0 };
          cur.amount += BigInt(e.amount);
          cur.entry_count++;
          totals.set(key, cur);
        }
      }
      return ok([...totals.values()].map((r) => ({ ...r, amount: r.amount.toString() })));
    },
    list_transactions: (args) => {
      const kinds = args.p_kinds as string[] | null;
      const search = typeof args.p_search === 'string' ? args.p_search.trim().toLocaleLowerCase('tr') : '';
      const searchCats = (args.p_search_category_ids as string[] | null) ?? [];
      const cursor = args.p_cursor_date ? [String(args.p_cursor_date), String(args.p_cursor_created), String(args.p_cursor_id)] : null;
      const key = (t: FakeTx) => [t.occurred_on, t.created_at, t.id];
      const less = (a: string[], b: string[]) => {
        for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! < b[i]!;
        return false;
      };
      const rows = state.transactions
        .filter((t) => (!args.p_from || t.occurred_on >= String(args.p_from)) && (!args.p_to || t.occurred_on <= String(args.p_to)))
        .filter((t) => !kinds || kinds.includes(t.kind))
        .filter((t) => !args.p_wallet_id || t.entries.some((e) => e.wallet_id === args.p_wallet_id))
        .filter((t) => !args.p_category_id || t.entries.some((e) => e.category_id === args.p_category_id))
        .filter(
          (t) =>
            !search ||
            (t.description ?? '').toLocaleLowerCase('tr').includes(search) ||
            t.entries.some((e) => e.category_id !== null && searchCats.includes(e.category_id)),
        )
        .filter((t) => !cursor || less(key(t), cursor))
        .sort((a, b) => (less(key(a), key(b)) ? 1 : -1))
        .slice(0, Math.min(Math.max(Number(args.p_limit ?? 50), 1), 200));
      return ok(rows.map(listRow));
    },
    create_wallet: (args) => {
      const w = args.p_wallet as Row;
      const id = String(w.id ?? '');
      const existing = state.wallets.find((x) => x.id === id);
      if (existing) {
        if (existing.name !== String(w.name).trim() || existing.kind !== w.kind || existing.currency !== w.currency) {
          return fail(pgError('PT409', 'wallet id reused with a different payload'));
        }
      } else {
        state.wallets.push({
          id,
          name: String(w.name).trim(),
          kind: w.kind,
          currency: w.currency,
          is_spendable: typeof w.is_spendable === 'boolean' ? w.is_spendable : w.kind !== 'savings',
          credit_limit: w.credit_limit ?? null,
          statement_day: w.statement_day ?? null,
          payment_due_day: w.payment_due_day ?? null,
          sort_order: 0,
          archived_at: null,
          created_at: now(),
        });
      }
      const opening = args.p_opening as Row | null;
      if (opening) {
        const amount = String(opening.amount);
        const neg = amount.startsWith('-') ? amount.slice(1) : `-${amount}`;
        const other = state.transactions.find((t) => t.kind === 'opening_balance' && t.entries.some((e) => e.wallet_id === id) && t.id !== opening.id);
        if (other) return fail(pgError('23505', 'wallet already has an opening balance'));
        const r = postTransaction(
          { id: opening.id, kind: 'opening_balance', occurred_on: opening.occurred_on },
          [
            { account_type: 'wallet', wallet_id: id, amount, currency: w.currency },
            { account_type: 'equity', amount: neg, currency: w.currency },
          ],
          null,
        );
        if ('error' in r) return fail(r.error);
      }
      return ok([{ wallet_id: id, duplicate: Boolean(existing) }]);
    },
    post_transaction: (args) => {
      const r = postTransaction(args.p_tx as Row, args.p_entries as Row[], null);
      return 'error' in r ? fail(r.error) : ok([{ transaction_id: r.id, duplicate: r.duplicate }]);
    },
    correct_transaction: (args) => {
      const original = state.transactions.find((t) => t.id === args.p_original_id);
      if (!original) return fail(pgError('22023', 'transaction to correct not found'));
      const revId = String(args.p_reversal_id);
      const already = reversedBy(original.id);
      if (already && already !== revId) return fail(pgError('PT409', 'transaction was already corrected'));
      const rev = postTransaction(
        { id: revId, kind: original.kind, occurred_on: original.occurred_on, description: original.description, reverses_id: original.id },
        original.entries.map((e) => ({ ...e, amount: e.amount.startsWith('-') ? e.amount.slice(1) : `-${e.amount}` })),
        null,
      );
      if ('error' in rev) return fail(rev.error);
      let repDup = true;
      if (args.p_replacement_tx) {
        const rep = postTransaction(args.p_replacement_tx as Row, args.p_replacement_entries as Row[], original.id);
        if ('error' in rep) return fail(rep.error);
        repDup = rep.duplicate;
      }
      return ok([{ reversal_id: revId, duplicate: rev.duplicate && repDup }]);
    },
  };

  /** Finans tabloları için PostgREST benzeri seçim, ekleme ve güncelleme. */
  function table(name: string, op: 'select' | 'update' | 'insert' | 'upsert' | 'delete', values: Row, filters: [string, unknown][]) {
    const rows = (state as unknown as Record<string, Row[]>)[name];
    if (!Array.isArray(rows)) return null;
    const match = (r: Row) => filters.every(([k, v]) => (v === null ? r[k] === null || r[k] === undefined : r[k] === v));
    if (op === 'delete') {
      const keep = rows.filter((r) => !match(r));
      rows.splice(0, rows.length, ...keep);
      return ok(null);
    }
    if (op === 'upsert') {
      const same = rows.find((r) => (name === 'category_budgets' ? r.category_id === values.category_id : r.id === values.id));
      if (same) Object.assign(same, values);
      else rows.push({ ...values });
      return ok(null);
    }
    if (op === 'insert') {
      if (values.id && rows.some((r) => r.id === values.id)) return fail(pgError('23505', 'duplicate key'));
      const row: Row = { id: uuid(), created_at: now(), deleted_at: null, archived_at: null, ...values };
      if (name === 'categories') row.system_key = null;
      if (name === 'commitments' && row.cash_impact === undefined) row.cash_impact = true;
      if (name === 'income_sources' && row.certainty === undefined) row.certainty = 'confirmed';
      rows.push(row);
      return ok(null);
    }
    if (op === 'update') {
      for (const r of rows.filter(match)) {
        if (name === 'wallets' && 'currency' in values && values.currency !== r.currency) {
          const used = state.transactions.some((t) => t.entries.some((e) => e.wallet_id === r.id));
          if (used) return fail(pgError('22023', 'wallet currency is locked once it has entries'));
        }
        Object.assign(r, values);
      }
      return ok(null);
    }
    const sorted = rows.filter(match).sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));
    return ok(sorted.map((r) => ({ ...r })));
  }

  function rpc(name: string, args: Row) {
    const fn = rpcs[name] ?? plannerRpcs[name];
    if (!fn) return null;
    if (state.failNext > 0) {
      state.failNext--;
      return fail({ message: 'Network request failed' });
    }
    return fn(args);
  }

  /** Bakiye (küçük birim, BigInt) — test doğrulamaları için. */
  const balanceOf = (walletId: string) =>
    state.transactions.flatMap((t) => t.entries).filter((e) => e.wallet_id === walletId).reduce((a, e) => a + BigInt(e.amount), 0n);

  return { state, table, rpc, balanceOf, postTransaction };
}

export type FakeFinance = ReturnType<typeof createFakeFinance>;
