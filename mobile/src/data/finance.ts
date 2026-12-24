import type { SupabaseClient } from '@supabase/supabase-js';
import {
  expenseTx,
  incomeTx,
  refundTx,
  transferTx,
  type AccountRef,
  type CurrencyCode,
  type Entry,
  type LedgerTransaction,
  type LocalDate,
  type Minor,
  type RecurrenceRule,
  type SpendingClass,
  type TransactionKind,
} from '@tempo/financial-engine';

import { fromWire, toWire } from './money';

/**
 * Kişisel finans verisi: cüzdanlar, kategoriler, planlar ve defter.
 * Tüm okumalar RLS altında yalnızca oturumdaki kullanıcının satırlarını döndürür;
 * yazmalar sunucu RPC'leriyle yapılır (defter tablosuna doğrudan yazma yok).
 * Tutarlar sınırda metindir (ADR-041).
 */

// -----------------------------------------------------------------------------
// Türler
// -----------------------------------------------------------------------------

export type WalletKind = 'cash' | 'bank' | 'savings' | 'digital_wallet' | 'other' | 'credit_card';
export const WALLET_KINDS: readonly WalletKind[] = ['bank', 'cash', 'digital_wallet', 'savings', 'credit_card', 'other'];

/** Harcanabilir, kısıtlı birikim ya da borç (kart): ekranlar ve motor girdisi bu sınıfa göre ayrılır. */
export type WalletClass = 'spendable' | 'restricted' | 'liability';

export interface Wallet {
  id: string;
  name: string;
  kind: WalletKind;
  currency: CurrencyCode;
  isSpendable: boolean;
  creditLimit: Minor | null;
  statementDay: number | null;
  paymentDueDay: number | null;
  sortOrder: number;
  archivedAt: string | null;
  balance: Minor;
  entryCount: number;
}

export function walletClass(w: Pick<Wallet, 'kind' | 'isSpendable'>): WalletClass {
  if (w.kind === 'credit_card') return 'liability';
  return w.isSpendable ? 'spendable' : 'restricted';
}

export interface Category {
  id: string;
  systemKey: string | null;
  name: string | null;
  kind: 'income' | 'expense';
  spendingClass: SpendingClass | null;
  paceExempt: boolean;
  sortOrder: number;
  archivedAt: string | null;
}

export interface IncomeSource {
  id: string;
  name: string;
  amount: Minor;
  currency: CurrencyCode;
  certainty: 'confirmed' | 'estimated';
  recurrence: RecurrenceRule | null;
  walletId: string | null;
  categoryId: string | null;
}

export interface Commitment {
  id: string;
  name: string;
  kind: string;
  amount: Minor;
  currency: CurrencyCode;
  recurrence: RecurrenceRule;
  cashImpact: boolean;
  walletId: string | null;
  categoryId: string | null;
  /** Kaç gün önce hatırlatılacağı; `null` ise hatırlatma yok. */
  reminderDays: number | null;
}

export interface FxBooking {
  base: CurrencyCode;
  quote: CurrencyCode;
  rate: string;
  observedAt: string;
  source: 'manual';
  label: string | null;
}

/** `list_transactions` satırı; tutarlar küçük birim (Minor). */
export interface LedgerRow {
  id: string;
  kind: TransactionKind;
  occurredOn: LocalDate;
  description: string | null;
  createdAt: string;
  reversesId: string | null;
  replacesId: string | null;
  reversedBy: string | null;
  replacedBy: string | null;
  commitmentId: string | null;
  incomeSourceId: string | null;
  plannedOn: LocalDate | null;
  unplannedEssential: boolean;
  installmentCount: number | null;
  installmentFirstDue: LocalDate | null;
  fx: FxBooking | null;
  reporting: { currency: CurrencyCode; amount: Minor } | null;
  entries: Entry[];
}

export interface Cursor {
  occurredOn: LocalDate;
  createdAt: string;
  id: string;
}

export interface TransactionFilter {
  from?: LocalDate;
  to?: LocalDate;
  kinds?: TransactionKind[];
  walletId?: string;
  categoryId?: string;
  search?: string;
  /** Yerel adı aramayla eşleşen kategoriler (sistem kategorilerinin adı sunucuda yok, ADR-023). */
  searchCategoryIds?: string[];
}

// -----------------------------------------------------------------------------
// Ayrıştırma
// -----------------------------------------------------------------------------

type Row = Record<string, unknown>;
const s = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const req = (row: Row, key: string): string => {
  const v = row[key];
  if (typeof v !== 'string') throw new TypeError(`alan eksik: ${key}`);
  return v;
};
const n = (v: unknown): number | null => (typeof v === 'number' ? v : null);

export function parseWallet(row: Row, balance: Row | undefined): Wallet {
  return {
    id: req(row, 'id'),
    name: req(row, 'name'),
    kind: req(row, 'kind') as WalletKind,
    currency: req(row, 'currency').trim(),
    isSpendable: row.is_spendable === true,
    creditLimit: row.credit_limit === null || row.credit_limit === undefined ? null : fromWire(row.credit_limit),
    statementDay: n(row.statement_day),
    paymentDueDay: n(row.payment_due_day),
    sortOrder: n(row.sort_order) ?? 0,
    archivedAt: s(row.archived_at),
    balance: balance ? fromWire(balance.balance) : 0,
    entryCount: balance ? (n(balance.entry_count) ?? 0) : 0,
  };
}

export function parseCategory(row: Row): Category {
  return {
    id: req(row, 'id'),
    systemKey: s(row.system_key),
    name: s(row.name),
    kind: req(row, 'kind') as Category['kind'],
    spendingClass: (s(row.spending_class) as SpendingClass | null) ?? null,
    paceExempt: row.pace_exempt === true,
    sortOrder: n(row.sort_order) ?? 0,
    archivedAt: s(row.archived_at),
  };
}

function parseAccount(e: Row): AccountRef {
  switch (e.account_type) {
    case 'wallet':
      return { type: 'wallet', id: req(e, 'wallet_id') };
    case 'category':
      return { type: 'category', id: req(e, 'category_id') };
    case 'counterparty':
      return { type: 'counterparty', id: req(e, 'counterparty_id') };
    case 'group':
      return { type: 'group', id: req(e, 'group_id') };
    case 'equity':
      return { type: 'equity' };
    case 'fx':
      return { type: 'fx' };
    default:
      throw new TypeError(`bilinmeyen hesap türü: ${String(e.account_type)}`);
  }
}

export function parseLedgerRow(row: Row): LedgerRow {
  const entries = Array.isArray(row.entries) ? (row.entries as Row[]) : [];
  const fxRate = s(row.fx_rate);
  return {
    id: req(row, 'id'),
    kind: req(row, 'kind') as TransactionKind,
    occurredOn: req(row, 'occurred_on'),
    description: s(row.description),
    createdAt: req(row, 'created_at'),
    reversesId: s(row.reverses_id),
    replacesId: s(row.replaces_id),
    reversedBy: s(row.reversed_by),
    replacedBy: s(row.replaced_by),
    commitmentId: s(row.commitment_id),
    incomeSourceId: s(row.income_source_id),
    plannedOn: s(row.planned_on),
    unplannedEssential: row.unplanned_essential === true,
    installmentCount: n(row.installment_count),
    installmentFirstDue: s(row.installment_first_due),
    fx: fxRate
      ? {
          base: req(row, 'fx_base').trim(),
          quote: req(row, 'fx_quote').trim(),
          // Postgres numeric(24,12) sondaki sıfırları yazar; motor bunları kabul eder.
          rate: fxRate,
          observedAt: req(row, 'fx_observed_at'),
          source: 'manual',
          label: s(row.fx_source_label),
        }
      : null,
    reporting: s(row.reporting_currency)
      ? { currency: req(row, 'reporting_currency').trim(), amount: fromWire(row.reporting_amount) }
      : null,
    entries: entries.map((e) => ({ account: parseAccount(e), amount: fromWire(e.amount), currency: req(e, 'currency').trim() })),
  };
}

/** Motor girdisi: ters kayıtlar da defterdedir (aslını netler). */
export function toLedgerTransaction(row: LedgerRow): LedgerTransaction {
  const tx: LedgerTransaction = { id: row.id, kind: row.kind, date: row.occurredOn, entries: row.entries };
  if (row.description) tx.description = row.description;
  if (row.commitmentId) tx.commitmentId = row.commitmentId;
  if (row.unplannedEssential) tx.unplannedEssential = true;
  if (row.reversesId) tx.reversesId = row.reversesId;
  if (row.installmentCount && row.installmentFirstDue) {
    tx.installmentPlan = { count: row.installmentCount, firstDueOn: row.installmentFirstDue };
  }
  return tx;
}

/** Düzeltme durumu: ekranda net değer ve rozet için. */
export type CorrectionStatus = 'active' | 'deleted' | 'edited' | 'reversal' | 'replacement';
export function correctionStatus(row: LedgerRow): CorrectionStatus {
  if (row.reversesId) return 'reversal';
  if (row.replacedBy) return 'edited';
  if (row.reversedBy) return 'deleted';
  if (row.replacesId) return 'replacement';
  return 'active';
}

function parseRule(value: unknown): RecurrenceRule | null {
  if (!value || typeof value !== 'object') return null;
  return value as RecurrenceRule;
}

export function parseIncomeSource(row: Row): IncomeSource {
  return {
    id: req(row, 'id'),
    name: req(row, 'name'),
    amount: fromWire(row.amount),
    currency: req(row, 'currency').trim(),
    certainty: row.certainty === 'estimated' ? 'estimated' : 'confirmed',
    recurrence: parseRule(row.recurrence),
    walletId: s(row.wallet_id),
    categoryId: s(row.category_id),
  };
}

export function parseCommitment(row: Row): Commitment {
  const rule = parseRule(row.recurrence);
  if (!rule) throw new TypeError('taahhüt tekrar kuralı eksik');
  return {
    id: req(row, 'id'),
    name: req(row, 'name'),
    kind: req(row, 'kind'),
    amount: fromWire(row.amount),
    currency: req(row, 'currency').trim(),
    recurrence: rule,
    cashImpact: row.cash_impact !== false,
    walletId: s(row.wallet_id),
    categoryId: s(row.category_id),
    reminderDays: n(row.reminder_days_before),
  };
}

// -----------------------------------------------------------------------------
// Okuma
// -----------------------------------------------------------------------------

const WALLET_COLUMNS = 'id, name, kind, currency, is_spendable, credit_limit, statement_day, payment_due_day, sort_order, archived_at';

export async function fetchWallets(client: SupabaseClient): Promise<Wallet[]> {
  const [wallets, balances] = await Promise.all([
    client.from('wallets').select(WALLET_COLUMNS).order('sort_order').order('created_at'),
    client.rpc('wallet_balances'),
  ]);
  if (wallets.error) throw wallets.error;
  if (balances.error) throw balances.error;
  const byId = new Map((balances.data as Row[]).map((b) => [b.wallet_id as string, b]));
  return (wallets.data as Row[]).map((w) => parseWallet(w, byId.get(w.id as string)));
}

export async function fetchCategories(client: SupabaseClient): Promise<Category[]> {
  const { data, error } = await client
    .from('categories')
    .select('id, system_key, name, kind, spending_class, pace_exempt, sort_order, archived_at')
    .order('sort_order')
    .order('created_at');
  if (error) throw error;
  return (data as Row[]).map(parseCategory);
}

export interface Plans {
  incomes: IncomeSource[];
  commitments: Commitment[];
}

export async function fetchPlans(client: SupabaseClient): Promise<Plans> {
  const [incomes, commitments] = await Promise.all([
    client
      .from('income_sources')
      .select('id, name, amount, currency, certainty, recurrence, wallet_id, category_id')
      .is('deleted_at', null)
      .order('created_at'),
    client
      .from('commitments')
      .select('id, name, kind, amount, currency, recurrence, cash_impact, wallet_id, category_id, reminder_days_before')
      .is('deleted_at', null)
      .order('created_at'),
  ]);
  if (incomes.error) throw incomes.error;
  if (commitments.error) throw commitments.error;
  return { incomes: (incomes.data as Row[]).map(parseIncomeSource), commitments: (commitments.data as Row[]).map(parseCommitment) };
}

export const PAGE_SIZE = 50;

export async function fetchTransactions(
  client: SupabaseClient,
  filter: TransactionFilter = {},
  cursor: Cursor | null = null,
  limit = PAGE_SIZE,
): Promise<{ rows: LedgerRow[]; next: Cursor | null }> {
  const { data, error } = await client.rpc('list_transactions', {
    p_from: filter.from ?? null,
    p_to: filter.to ?? null,
    p_kinds: filter.kinds?.length ? filter.kinds : null,
    p_wallet_id: filter.walletId ?? null,
    p_category_id: filter.categoryId ?? null,
    p_search: filter.search?.trim() || null,
    p_search_category_ids: filter.searchCategoryIds?.length ? filter.searchCategoryIds : null,
    p_cursor_date: cursor?.occurredOn ?? null,
    p_cursor_created: cursor?.createdAt ?? null,
    p_cursor_id: cursor?.id ?? null,
    p_limit: limit,
  });
  if (error) throw error;
  const rows = (data as Row[]).map(parseLedgerRow);
  const last = rows[rows.length - 1];
  return { rows, next: rows.length === limit && last ? { occurredOn: last.occurredOn, createdAt: last.createdAt, id: last.id } : null };
}

/** Bir tarih aralığının tüm kayıtları (dönem hesabı için); 200'lük sayfalarla. */
export async function fetchAllInRange(client: SupabaseClient, from: LocalDate, to: LocalDate): Promise<LedgerRow[]> {
  const all: LedgerRow[] = [];
  let cursor: Cursor | null = null;
  for (let page = 0; page < 100; page++) {
    const result: { rows: LedgerRow[]; next: Cursor | null } = await fetchTransactions(client, { from, to }, cursor, 200);
    all.push(...result.rows);
    if (!result.next) return all;
    cursor = result.next;
  }
  throw new Error('dönem çok fazla kayıt içeriyor');
}

/**
 * Tek kayıt (ayrıntı ve düzenleme). Önce RLS altındaki başlıktan tarihi okur
 * (tutar içermez), sonra o günün kayıtlarını metin tutarlı RPC ile getirir.
 */
export async function fetchTransaction(client: SupabaseClient, id: string): Promise<LedgerRow | null> {
  const head = await client.from('transactions').select('occurred_on').eq('id', id).maybeSingle();
  if (head.error) throw head.error;
  const on = s((head.data as Row | null)?.occurred_on);
  if (!on) return null;
  const rows = await fetchAllInRange(client, on, on);
  return rows.find((r) => r.id === id) ?? null;
}

export interface CategoryTotal {
  categoryId: string;
  currency: CurrencyCode;
  amount: Minor;
  entryCount: number;
}

export async function fetchPeriodTotals(client: SupabaseClient, from: LocalDate, to: LocalDate): Promise<CategoryTotal[]> {
  const { data, error } = await client.rpc('period_totals', { p_from: from, p_to: to });
  if (error) throw error;
  return (data as Row[]).map((r) => ({
    categoryId: req(r, 'category_id'),
    currency: req(r, 'currency').trim(),
    amount: fromWire(r.amount),
    entryCount: n(r.entry_count) ?? 0,
  }));
}

/** Son taksiti `from` ya da sonrasında olan kart alışverişleri; motorun işlem biçiminde. */
export async function fetchOpenInstallments(client: SupabaseClient, from: LocalDate): Promise<LedgerTransaction[]> {
  const { data, error } = await client.rpc('open_installments', { p_from: from });
  if (error) throw error;
  return (data as Row[]).map((r) => {
    const amount = fromWire(r.amount);
    const currency = req(r, 'currency').trim();
    const description = s(r.description);
    return {
      id: req(r, 'transaction_id'),
      kind: 'expense' as const,
      date: req(r, 'occurred_on'),
      entries: [
        { account: { type: 'wallet' as const, id: req(r, 'wallet_id') }, amount: -amount, currency },
        { account: { type: 'category' as const, id: req(r, 'category_id') }, amount, currency },
      ],
      installmentPlan: { count: Number(r.installment_count), firstDueOn: req(r, 'installment_first_due') },
      ...(description ? { description } : {}),
    };
  });
}

// -----------------------------------------------------------------------------
// Yazma
// -----------------------------------------------------------------------------

export interface WalletInput {
  id: string;
  name: string;
  kind: WalletKind;
  currency: CurrencyCode;
  isSpendable: boolean;
  creditLimit: Minor | null;
  statementDay: number | null;
  paymentDueDay: number | null;
}

/** Cüzdan + (sıfır değilse) açılış bakiyesi tek işlemde; kimlikler tekrar denemede aynı kalır. */
export async function createWallet(
  client: SupabaseClient,
  wallet: WalletInput,
  opening: { id: string; amount: Minor; date: LocalDate } | null,
): Promise<void> {
  const card = wallet.kind === 'credit_card';
  const { error } = await client.rpc('create_wallet', {
    p_wallet: {
      id: wallet.id,
      name: wallet.name.trim(),
      kind: wallet.kind,
      currency: wallet.currency,
      is_spendable: wallet.isSpendable,
      credit_limit: card && wallet.creditLimit !== null ? toWire(wallet.creditLimit) : null,
      statement_day: card ? wallet.statementDay : null,
      payment_due_day: card ? wallet.paymentDueDay : null,
    },
    p_opening: opening && opening.amount !== 0 ? { id: opening.id, amount: toWire(opening.amount), occurred_on: opening.date } : null,
  });
  if (error) throw error;
}

export interface WalletPatch {
  name?: string;
  /** Yalnızca kayıt yokken (sunucu tetikleyicisi de denetler). */
  currency?: CurrencyCode;
  isSpendable?: boolean;
  archived?: boolean;
  creditLimit?: Minor | null;
  statementDay?: number | null;
  paymentDueDay?: number | null;
}

export async function updateWallet(client: SupabaseClient, id: string, patch: WalletPatch): Promise<void> {
  const values: Row = {};
  if (patch.name !== undefined) values.name = patch.name.trim();
  if (patch.currency !== undefined) values.currency = patch.currency;
  if (patch.isSpendable !== undefined) values.is_spendable = patch.isSpendable;
  if (patch.archived !== undefined) values.archived_at = patch.archived ? new Date().toISOString() : null;
  if (patch.creditLimit !== undefined) values.credit_limit = patch.creditLimit === null ? null : toWire(patch.creditLimit);
  if (patch.statementDay !== undefined) values.statement_day = patch.statementDay;
  if (patch.paymentDueDay !== undefined) values.payment_due_day = patch.paymentDueDay;
  const { error } = await client.from('wallets').update(values).eq('id', id);
  if (error) throw error;
}

export interface CategoryInput {
  name: string;
  kind: Category['kind'];
  spendingClass: SpendingClass | null;
}

export async function createCategory(client: SupabaseClient, userId: string, input: CategoryInput): Promise<void> {
  const { error } = await client.from('categories').insert({
    user_id: userId,
    name: input.name.trim(),
    kind: input.kind,
    spending_class: input.kind === 'expense' ? input.spendingClass : null,
    sort_order: 1000,
  });
  if (error) throw error;
}

export async function updateCategory(
  client: SupabaseClient,
  id: string,
  patch: { name?: string | null; spendingClass?: SpendingClass; archived?: boolean },
): Promise<void> {
  const values: Row = {};
  if (patch.name !== undefined) values.name = patch.name === null ? null : patch.name.trim();
  if (patch.spendingClass !== undefined) values.spending_class = patch.spendingClass;
  if (patch.archived !== undefined) values.archived_at = patch.archived ? new Date().toISOString() : null;
  const { error } = await client.from('categories').update(values).eq('id', id);
  if (error) throw error;
}

export interface IncomeSourceInput {
  name: string;
  amount: Minor;
  currency: CurrencyCode;
  certainty: 'confirmed' | 'estimated';
  recurrence: RecurrenceRule | null;
  walletId: string | null;
  categoryId: string | null;
}

export async function saveIncomeSource(client: SupabaseClient, userId: string, input: IncomeSourceInput, id?: string): Promise<void> {
  const values = {
    name: input.name.trim(),
    amount: toWire(input.amount),
    currency: input.currency,
    certainty: input.certainty,
    recurrence: input.recurrence,
    wallet_id: input.walletId,
    category_id: input.categoryId,
  };
  const { error } = id
    ? await client.from('income_sources').update(values).eq('id', id)
    : await client.from('income_sources').insert({ ...values, user_id: userId });
  if (error) throw error;
}

export interface CommitmentInput {
  name: string;
  kind: string;
  amount: Minor;
  currency: CurrencyCode;
  recurrence: RecurrenceRule;
  walletId: string | null;
  categoryId: string | null;
  reminderDays: number | null;
}

export async function saveCommitment(client: SupabaseClient, userId: string, input: CommitmentInput, id?: string): Promise<void> {
  const values = {
    name: input.name.trim(),
    kind: input.kind,
    amount: toWire(input.amount),
    currency: input.currency,
    recurrence: input.recurrence,
    wallet_id: input.walletId,
    category_id: input.categoryId,
    reminder_days_before: input.reminderDays,
  };
  const { error } = id
    ? await client.from('commitments').update(values).eq('id', id)
    : await client.from('commitments').insert({ ...values, user_id: userId });
  if (error) throw error;
}

/** Plan silinmez, kapatılır: geçmiş kayıtlar bağını korur. */
export async function endPlan(client: SupabaseClient, table: 'income_sources' | 'commitments', id: string): Promise<void> {
  const { error } = await client.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// --- İşlem taslağı → RPC -----------------------------------------------------

export type DraftType = 'expense' | 'income' | 'transfer' | 'refund';

export interface TransactionDraft {
  id: string;
  type: DraftType;
  amount: Minor;
  currency: CurrencyCode;
  date: LocalDate;
  walletId: string;
  categoryId?: string;
  toWalletId?: string;
  note?: string;
  /** Farklı para birimli transfer: hedef para birimi, hedef tutar (motor kurla hesaplar) ve kur kaydı. */
  fx?: { toCurrency: CurrencyCode; toAmount: Minor; booking: FxBooking };
  plan?: { incomeSourceId?: string; commitmentId?: string; plannedOn: LocalDate };
  unplannedEssential?: boolean;
  /** Kredi kartı taksiti: ilk taksitin tarihi ve taksit sayısı. */
  installments?: { count: number; firstDueOn: LocalDate };
}

/** Taslağı motorun kural denetimli kurucularıyla işleme çevirir (aynı kurallar sunucuda da var). */
export function draftToLedger(draft: TransactionDraft): LedgerTransaction {
  const base = { id: draft.id, date: draft.date, currency: draft.currency, ...(draft.note?.trim() ? { description: draft.note.trim() } : {}) };
  switch (draft.type) {
    case 'expense':
      return expenseTx({
        ...base,
        amount: draft.amount,
        walletId: draft.walletId,
        categoryId: draft.categoryId ?? '',
        ...(draft.plan?.commitmentId ? { commitmentId: draft.plan.commitmentId } : {}),
        ...(draft.unplannedEssential ? { unplannedEssential: true } : {}),
        ...(draft.installments ? { installmentPlan: draft.installments } : {}),
      });
    case 'income':
      return incomeTx({ ...base, amount: draft.amount, walletId: draft.walletId, categoryId: draft.categoryId ?? '' });
    case 'refund':
      return refundTx({ ...base, amount: draft.amount, walletId: draft.walletId, categoryId: draft.categoryId ?? '' });
    case 'transfer':
      return transferTx({
        ...base,
        amount: draft.amount,
        fromWalletId: draft.walletId,
        toWalletId: draft.toWalletId ?? '',
        ...(draft.fx ? { toAmount: draft.fx.toAmount, toCurrency: draft.fx.toCurrency } : {}),
      });
  }
}

export function rpcPayload(tx: LedgerTransaction, draft?: Pick<TransactionDraft, 'fx' | 'plan'>): [Row, Row[]] {
  const payload: Row = {
    id: tx.id,
    kind: tx.kind,
    occurred_on: tx.date,
    description: tx.description ?? null,
    commitment_id: tx.commitmentId ?? null,
    unplanned_essential: tx.unplannedEssential ?? false,
  };
  if (tx.installmentPlan) {
    payload.installment_count = tx.installmentPlan.count;
    payload.installment_first_due = tx.installmentPlan.firstDueOn;
  }
  if (draft?.plan) {
    payload.planned_on = draft.plan.plannedOn;
    if (draft.plan.incomeSourceId) payload.income_source_id = draft.plan.incomeSourceId;
    if (draft.plan.commitmentId) payload.commitment_id = draft.plan.commitmentId;
  }
  if (draft?.fx) {
    const b = draft.fx.booking;
    Object.assign(payload, {
      fx_base: b.base,
      fx_quote: b.quote,
      fx_rate: b.rate,
      fx_observed_at: b.observedAt,
      fx_source: 'manual',
      fx_source_label: b.label,
    });
  }
  const entries = tx.entries.map((e) => ({
    account_type: e.account.type,
    wallet_id: e.account.type === 'wallet' ? e.account.id : null,
    category_id: e.account.type === 'category' ? e.account.id : null,
    counterparty_id: e.account.type === 'counterparty' ? e.account.id : null,
    group_id: e.account.type === 'group' ? e.account.id : null,
    amount: toWire(e.amount),
    currency: e.currency,
  }));
  return [payload, entries];
}

export async function postDraft(client: SupabaseClient, draft: TransactionDraft): Promise<{ duplicate: boolean }> {
  const [p_tx, p_entries] = rpcPayload(draftToLedger(draft), draft);
  const { data, error } = await client.rpc('post_transaction', { p_tx, p_entries });
  if (error) throw error;
  const row = (data as Row[])[0];
  return { duplicate: row?.duplicate === true };
}

/**
 * Düzenleme (yeni taslakla) ya da silme (taslaksız). `reversalId` ve taslak
 * kimliği ekran açıldığında bir kez üretilir; tekrar denemeler aynı kimliklerle
 * gider ve çift kayıt oluşmaz (ADR-040).
 */
export async function correctTransaction(
  client: SupabaseClient,
  originalId: string,
  reversalId: string,
  replacement: TransactionDraft | null,
): Promise<{ duplicate: boolean }> {
  let p_replacement_tx: Row | null = null;
  let p_replacement_entries: Row[] | null = null;
  if (replacement) [p_replacement_tx, p_replacement_entries] = rpcPayload(draftToLedger(replacement), replacement);
  const { data, error } = await client.rpc('correct_transaction', {
    p_original_id: originalId,
    p_reversal_id: reversalId,
    p_replacement_tx,
    p_replacement_entries,
  });
  if (error) throw error;
  const row = (data as Row[])[0];
  return { duplicate: row?.duplicate === true };
}
