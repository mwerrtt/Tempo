/**
 * Bellek içi kişisel finans tabloları ve RPC'leri (fakeSupabase için). Sunucu
 * davranışının yalnızca uygulamanın dayandığı kısmını taklit eder: dengeli
 * kayıt, idempotent kimlikler, plan oluşumunun bir kez karşılanması, düzeltme
 * (ters kayıt + yeni kayıt), bakiye ve sayfalı geçmiş. Gerçek kurallar
 * supabase/tests altında PGlite, Postgres 16 ve HTTP üzerinden ayrıca doğrulanır.
 * Sentetik veri ve nötr kimlikler kullanılır.
 */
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
    installment_count: null,
    installment_first_due: null,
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
  function table(name: string, op: 'select' | 'update' | 'insert', values: Row, filters: [string, unknown][]) {
    const rows = (state as unknown as Record<string, Row[]>)[name];
    if (!Array.isArray(rows)) return null;
    const match = (r: Row) => filters.every(([k, v]) => (v === null ? r[k] === null || r[k] === undefined : r[k] === v));
    if (op === 'insert') {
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
    const fn = rpcs[name];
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
