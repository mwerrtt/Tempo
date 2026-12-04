import { assertCurrency, type CurrencyCode } from './currency';
import { addMonthsClamped, compareDates, isWithin, parseLocalDate, type LocalDate } from './date';
import { EngineError } from './errors';
import { allocateEvenly, assertMinor, assertPositive, negate, sumMinor, type Minor } from './money';
import type { CategoryMeta, SpendingClass } from './types';

/**
 * Balanced ledger (double entry). Every transaction is a set of entries whose
 * amounts sum to zero per currency. Sign convention (debit positive):
 *   wallet (asset)      + = money in        − = money out
 *   wallet (card/loan)  − = more owed       + = paid down
 *   category (expense)  + = spent           − = refund
 *   category (income)   − = earned
 *   counterparty        + = they owe me     − = I owe them
 *   group               + = group owes me   − = I owe the group
 * Because transfers, card payments, loans and repayments never touch a
 * category, they can never be counted as income or expense.
 */
export type AccountRef =
  | { type: 'wallet'; id: string }
  | { type: 'category'; id: string }
  | { type: 'counterparty'; id: string }
  | { type: 'group'; id: string }
  | { type: 'equity' }
  | { type: 'fx' };

export interface Entry {
  account: AccountRef;
  amount: Minor;
  currency: CurrencyCode;
}

export type TransactionKind =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'lend'
  | 'borrow'
  | 'repayment_in'
  | 'repayment_out'
  | 'refund'
  | 'opening_balance'
  | 'adjustment'
  | 'group_share'
  | 'group_settlement';

export interface InstallmentPlan {
  count: number;
  /** Date of the first installment (usually the next card statement). */
  firstDueOn: LocalDate;
}

export interface LedgerTransaction {
  id: string;
  /** Client-generated key; a retry with the same key is ignored. */
  idempotencyKey?: string;
  kind: TransactionKind;
  date: LocalDate;
  entries: readonly Entry[];
  description?: string;
  commitmentId?: string;
  unplannedEssential?: boolean;
  groupExpenseId?: string;
  debtId?: string;
  installmentPlan?: InstallmentPlan;
  /**
   * Set on correction entries created by reverseTransaction. There is no
   * "voided" flag: like the server (append-only ledger, AUDIT A2c), a mistake
   * is corrected by a reversal that nets the original to zero.
   */
  reversesId?: string;
}

export function accountKey(account: AccountRef): string {
  return account.type === 'equity' || account.type === 'fx' ? account.type : `${account.type}:${account.id}`;
}

export function validateTransaction(tx: LedgerTransaction): void {
  parseLocalDate(tx.date);
  if (!tx.id) throw new EngineError('INVALID_TRANSACTION', 'transaction id is required');
  if ('voided' in tx) {
    // Old client data could still carry the flag; ignoring it would silently change totals.
    throw new EngineError('INVALID_TRANSACTION', 'voiding is not supported; post a reversal (reverseTransaction)', { id: tx.id });
  }
  if (tx.entries.length < 2) {
    throw new EngineError('INVALID_TRANSACTION', 'a transaction needs at least two entries', { id: tx.id });
  }
  const sums = new Map<string, number[]>();
  for (const entry of tx.entries) {
    assertCurrency(entry.currency);
    assertMinor(entry.amount, 'entry amount');
    if (entry.amount === 0) throw new EngineError('INVALID_TRANSACTION', 'entry amounts must be non-zero', { id: tx.id });
    const list = sums.get(entry.currency) ?? [];
    list.push(entry.amount);
    sums.set(entry.currency, list);
  }
  for (const [currency, amounts] of sums) {
    const total = sumMinor(amounts);
    if (total !== 0) {
      throw new EngineError('UNBALANCED_TRANSACTION', `entries do not balance in ${currency} (off by ${total})`, {
        id: tx.id, currency, total,
      });
    }
  }
  if (tx.installmentPlan) {
    const { count, firstDueOn } = tx.installmentPlan;
    if (!Number.isInteger(count) || count < 2 || count > 48) {
      throw new EngineError('INVALID_TRANSACTION', 'installment count must be 2..48', { id: tx.id });
    }
    parseLocalDate(firstDueOn);
  }
}

interface BaseInput {
  id: string;
  date: LocalDate;
  currency: CurrencyCode;
  description?: string;
  idempotencyKey?: string;
}

function build(kind: TransactionKind, base: BaseInput, entries: Entry[], extra: Partial<LedgerTransaction> = {}): LedgerTransaction {
  const tx: LedgerTransaction = { ...extra, id: base.id, kind, date: base.date, entries };
  if (base.description !== undefined) tx.description = base.description;
  if (base.idempotencyKey !== undefined) tx.idempotencyKey = base.idempotencyKey;
  validateTransaction(tx);
  return tx;
}

const wallet = (id: string): AccountRef => ({ type: 'wallet', id });
const category = (id: string): AccountRef => ({ type: 'category', id });
const counterparty = (id: string): AccountRef => ({ type: 'counterparty', id });
const entry = (account: AccountRef, amount: Minor, currency: CurrencyCode): Entry => ({ account, amount, currency });

export function incomeTx(p: BaseInput & { amount: Minor; walletId: string; categoryId: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('income', p, [entry(wallet(p.walletId), a, p.currency), entry(category(p.categoryId), -a, p.currency)]);
}

/** Works for any wallet: paying with a credit card makes the card balance more negative. */
export function expenseTx(
  p: BaseInput & {
    amount: Minor;
    walletId: string;
    categoryId: string;
    commitmentId?: string;
    unplannedEssential?: boolean;
    installmentPlan?: InstallmentPlan;
  },
): LedgerTransaction {
  const a = assertPositive(p.amount);
  const extra: Partial<LedgerTransaction> = {};
  if (p.commitmentId !== undefined) extra.commitmentId = p.commitmentId;
  if (p.unplannedEssential !== undefined) extra.unplannedEssential = p.unplannedEssential;
  if (p.installmentPlan !== undefined) extra.installmentPlan = p.installmentPlan;
  return build('expense', p, [entry(category(p.categoryId), a, p.currency), entry(wallet(p.walletId), -a, p.currency)], extra);
}

/**
 * Moves money between own wallets. Paying a credit card bill is a transfer
 * (bank → card), so the purchase is the only expense. Cross-currency transfers
 * balance per currency through the fx clearing account.
 */
export function transferTx(
  p: BaseInput & { amount: Minor; fromWalletId: string; toWalletId: string; toAmount?: Minor; toCurrency?: CurrencyCode },
): LedgerTransaction {
  const a = assertPositive(p.amount);
  if (p.fromWalletId === p.toWalletId) throw new EngineError('INVALID_TRANSACTION', 'cannot transfer to the same wallet');
  if (p.toCurrency === undefined || p.toCurrency === p.currency) {
    return build('transfer', p, [entry(wallet(p.toWalletId), a, p.currency), entry(wallet(p.fromWalletId), -a, p.currency)]);
  }
  const b = assertPositive(p.toAmount ?? 0, 'toAmount');
  const fx: AccountRef = { type: 'fx' };
  return build('transfer', p, [
    entry(wallet(p.fromWalletId), -a, p.currency),
    entry(fx, a, p.currency),
    entry(fx, -b, p.toCurrency),
    entry(wallet(p.toWalletId), b, p.toCurrency),
  ]);
}

/** Money lent leaves the wallet and becomes a receivable — never an expense. */
export function lendTx(p: BaseInput & { amount: Minor; walletId: string; counterpartyId: string; debtId?: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('lend', p, [entry(counterparty(p.counterpartyId), a, p.currency), entry(wallet(p.walletId), -a, p.currency)],
    p.debtId !== undefined ? { debtId: p.debtId } : {});
}

/** Borrowed money enters the wallet as a payable — never income. */
export function borrowTx(p: BaseInput & { amount: Minor; walletId: string; counterpartyId: string; debtId?: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('borrow', p, [entry(wallet(p.walletId), a, p.currency), entry(counterparty(p.counterpartyId), -a, p.currency)],
    p.debtId !== undefined ? { debtId: p.debtId } : {});
}

/** Someone repays me: asset swap (receivable → cash), not income. */
export function repaymentInTx(p: BaseInput & { amount: Minor; walletId: string; counterpartyId: string; debtId?: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('repayment_in', p, [entry(wallet(p.walletId), a, p.currency), entry(counterparty(p.counterpartyId), -a, p.currency)],
    p.debtId !== undefined ? { debtId: p.debtId } : {});
}

/** I repay someone: reduces a payable, not an expense. */
export function repaymentOutTx(p: BaseInput & { amount: Minor; walletId: string; counterpartyId: string; debtId?: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('repayment_out', p, [entry(counterparty(p.counterpartyId), a, p.currency), entry(wallet(p.walletId), -a, p.currency)],
    p.debtId !== undefined ? { debtId: p.debtId } : {});
}

/** A refund reduces spending in the original category; it is not income. */
export function refundTx(p: BaseInput & { amount: Minor; walletId: string; categoryId: string }): LedgerTransaction {
  const a = assertPositive(p.amount);
  return build('refund', p, [entry(wallet(p.walletId), a, p.currency), entry(category(p.categoryId), -a, p.currency)]);
}

/** Starting balance of a wallet (negative for a card with existing debt). */
export function openingBalanceTx(p: BaseInput & { amount: Minor; walletId: string }): LedgerTransaction {
  const a = assertMinor(p.amount);
  return build('opening_balance', p, [entry(wallet(p.walletId), a, p.currency), entry({ type: 'equity' }, negate(a), p.currency)]);
}

/** Reconciles a wallet to its real balance without inventing income/expense. */
export function adjustmentTx(p: BaseInput & { delta: Minor; walletId: string }): LedgerTransaction {
  const a = assertMinor(p.delta);
  return build('adjustment', p, [entry(wallet(p.walletId), a, p.currency), entry({ type: 'equity' }, negate(a), p.currency)]);
}

/**
 * Personal reflection of one group expense for one member:
 *   my consumption (share) → expense category
 *   what I paid           → out of my wallet
 *   paid − share          → group balance (receivable or payable)
 * The full bill is never recorded as my expense.
 */
export function groupShareTx(
  p: BaseInput & { groupId: string; groupExpenseId: string; categoryId: string; share: Minor; paid: Minor; walletId?: string },
): LedgerTransaction {
  const share = assertMinor(p.share, 'share');
  const paid = assertMinor(p.paid, 'paid');
  if (share < 0 || paid < 0) throw new EngineError('INVALID_TRANSACTION', 'share and paid must be >= 0');
  const entries: Entry[] = [];
  if (share > 0) entries.push(entry(category(p.categoryId), share, p.currency));
  if (paid > 0) {
    if (!p.walletId) throw new EngineError('INVALID_TRANSACTION', 'walletId is required when the member paid');
    entries.push(entry(wallet(p.walletId), -paid, p.currency));
  }
  const net = paid - share;
  if (net !== 0) entries.push(entry({ type: 'group', id: p.groupId }, net, p.currency));
  return build('group_share', p, entries, { groupExpenseId: p.groupExpenseId });
}

/** Settling up inside a group moves cash and the group balance; no expense. */
export function groupSettlementTx(
  p: BaseInput & { groupId: string; walletId: string; amount: Minor; direction: 'paid' | 'received' },
): LedgerTransaction {
  const a = assertPositive(p.amount);
  const sign = p.direction === 'paid' ? 1 : -1;
  return build('group_settlement', p, [
    entry({ type: 'group', id: p.groupId }, sign * a, p.currency),
    entry(wallet(p.walletId), -sign * a, p.currency),
  ]);
}

/** Corrections never edit history: they post a mirror transaction. */
export function reverseTransaction(tx: LedgerTransaction, id: string, date: LocalDate): LedgerTransaction {
  const reversed: LedgerTransaction = {
    id,
    kind: tx.kind,
    date,
    entries: tx.entries.map((e) => ({ ...e, amount: negate(e.amount) })),
    reversesId: tx.id,
    description: tx.description ? `Düzeltme: ${tx.description}` : 'Düzeltme',
  };
  validateTransaction(reversed);
  return reversed;
}

export interface PostResult {
  ledger: readonly LedgerTransaction[];
  duplicate: boolean;
}

/**
 * Idempotent append. A retry with the same id or idempotency key (network
 * retry, double tap, offline replay) returns the ledger unchanged.
 */
export function postTransaction(ledger: readonly LedgerTransaction[], tx: LedgerTransaction): PostResult {
  validateTransaction(tx);
  const exists = ledger.some(
    (t) => t.id === tx.id || (tx.idempotencyKey !== undefined && t.idempotencyKey === tx.idempotencyKey),
  );
  if (exists) return { ledger, duplicate: true };
  if (tx.reversesId !== undefined) assertValidReversal(ledger, tx);
  return { ledger: [...ledger, tx], duplicate: false };
}

const entrySignature = (account: AccountRef, amount: Minor, currency: CurrencyCode): string =>
  `${accountKey(account)}|${amount}|${currency}`;

/**
 * Same rules as the server's post_transaction (AUDIT A2b): the original must
 * exist, must not itself be a reversal, may be reversed only once, and the
 * reversal keeps its kind and mirrors every entry with the opposite sign.
 */
function assertValidReversal(ledger: readonly LedgerTransaction[], tx: LedgerTransaction): void {
  const original = ledger.find((t) => t.id === tx.reversesId);
  const details = { id: tx.id, reversesId: tx.reversesId };
  if (!original) throw new EngineError('INVALID_TRANSACTION', 'transaction to reverse not found', details);
  if (original.reversesId !== undefined) {
    throw new EngineError('INVALID_TRANSACTION', 'a reversal cannot be reversed; post a new transaction instead', details);
  }
  if (tx.kind !== original.kind) throw new EngineError('INVALID_TRANSACTION', 'a reversal keeps the kind of the original', details);
  if (ledger.some((t) => t.reversesId === tx.reversesId)) {
    throw new EngineError('INVALID_TRANSACTION', 'this transaction has already been reversed', details);
  }
  const expected = original.entries.map((e) => entrySignature(e.account, negate(e.amount), e.currency)).sort();
  const actual = tx.entries.map((e) => entrySignature(e.account, e.amount, e.currency)).sort();
  if (expected.length !== actual.length || expected.some((sig, i) => sig !== actual[i])) {
    throw new EngineError('INVALID_TRANSACTION', 'a reversal must mirror the entries of the original', details);
  }
}

export type BalanceMap = Map<string, Map<CurrencyCode, Minor>>;

export function computeBalances(
  ledger: readonly LedgerTransaction[],
  options: { until?: LocalDate } = {},
): BalanceMap {
  const balances: BalanceMap = new Map();
  for (const tx of ledger) {
    if (options.until !== undefined && compareDates(tx.date, options.until) > 0) continue;
    for (const e of tx.entries) {
      const key = accountKey(e.account);
      const byCurrency = balances.get(key) ?? new Map<CurrencyCode, Minor>();
      byCurrency.set(e.currency, sumMinor([byCurrency.get(e.currency) ?? 0, e.amount]));
      balances.set(key, byCurrency);
    }
  }
  return balances;
}

export function balanceOf(balances: BalanceMap, account: AccountRef, currency: CurrencyCode): Minor {
  return balances.get(accountKey(account))?.get(currency) ?? 0;
}

export function walletBalance(ledger: readonly LedgerTransaction[], walletId: string, currency: CurrencyCode, until?: LocalDate): Minor {
  return balanceOf(computeBalances(ledger, until !== undefined ? { until } : {}), wallet(walletId), currency);
}

export interface PeriodSummary {
  income: Minor;
  /** Net of refunds. */
  expense: Minor;
  net: Minor;
  byCategory: Record<string, Minor>;
  transfers: Minor;
  lent: Minor;
  borrowed: Minor;
  repaymentsIn: Minor;
  repaymentsOut: Minor;
}

/**
 * Income/expense come only from category entries. Transfers, loans,
 * repayments and settlements are reported separately and never mixed in.
 */
export function summarizePeriod(
  ledger: readonly LedgerTransaction[],
  range: { start: LocalDate; endExclusive: LocalDate },
  currency: CurrencyCode,
  categories: Readonly<Record<string, CategoryMeta>>,
): PeriodSummary {
  const summary: PeriodSummary = {
    income: 0, expense: 0, net: 0, byCategory: {}, transfers: 0, lent: 0, borrowed: 0, repaymentsIn: 0, repaymentsOut: 0,
  };
  for (const tx of ledger) {
    if (!isWithin(tx.date, range.start, range.endExclusive)) continue;
    for (const e of tx.entries) {
      if (e.currency !== currency) continue;
      if (e.account.type === 'category') {
        const meta = categories[e.account.id];
        if (!meta) throw new EngineError('INVALID_INPUT', `unknown category ${e.account.id}`);
        summary.byCategory[e.account.id] = sumMinor([summary.byCategory[e.account.id] ?? 0, e.amount]);
        if (meta.kind === 'income') summary.income = sumMinor([summary.income, -e.amount]);
        else summary.expense = sumMinor([summary.expense, e.amount]);
      } else if (e.account.type === 'wallet' && e.amount > 0) {
        if (tx.kind === 'transfer') summary.transfers = sumMinor([summary.transfers, e.amount]);
        if (tx.kind === 'borrow') summary.borrowed = sumMinor([summary.borrowed, e.amount]);
        if (tx.kind === 'repayment_in') summary.repaymentsIn = sumMinor([summary.repaymentsIn, e.amount]);
      } else if (e.account.type === 'counterparty' && e.amount > 0) {
        if (tx.kind === 'lend') summary.lent = sumMinor([summary.lent, e.amount]);
        if (tx.kind === 'repayment_out') summary.repaymentsOut = sumMinor([summary.repaymentsOut, e.amount]);
      }
    }
  }
  summary.net = summary.income - summary.expense;
  return summary;
}

export interface SpendingRecord {
  date: LocalDate;
  /** Positive = spent, negative = refund. */
  amount: Minor;
  categoryId: string;
  spendingClass: SpendingClass;
  paceExempt?: boolean;
  commitmentId?: string;
  transactionId?: string;
}

/**
 * Turns ledger expense entries into budget spending records. With the
 * 'spread' policy (default, matches how people in Türkiye think about
 * taksit), an installment purchase counts its first installment in the
 * purchase cycle; later installments become fixed commitments of later
 * cycles via installmentCommitments().
 */
export function toSpendingRecords(
  ledger: readonly LedgerTransaction[],
  range: { start: LocalDate; endExclusive: LocalDate },
  currency: CurrencyCode,
  categories: Readonly<Record<string, CategoryMeta>>,
  options: { installmentPolicy?: 'spread' | 'upfront' } = {},
): SpendingRecord[] {
  const policy = options.installmentPolicy ?? 'spread';
  const records: SpendingRecord[] = [];
  for (const tx of ledger) {
    if (!isWithin(tx.date, range.start, range.endExclusive)) continue;
    for (const e of tx.entries) {
      if (e.account.type !== 'category' || e.currency !== currency) continue;
      const meta = categories[e.account.id];
      if (!meta) throw new EngineError('INVALID_INPUT', `unknown category ${e.account.id}`);
      if (meta.kind !== 'expense') continue;
      let amount = e.amount;
      if (policy === 'spread' && tx.installmentPlan && e.amount > 0) {
        amount = allocateEvenly(e.amount, tx.installmentPlan.count)[0] ?? e.amount;
      }
      const record: SpendingRecord = { date: tx.date, amount, categoryId: e.account.id, spendingClass: meta.spendingClass };
      if (meta.paceExempt || tx.unplannedEssential) record.paceExempt = true;
      if (tx.commitmentId !== undefined) record.commitmentId = tx.commitmentId;
      record.transactionId = tx.id;
      records.push(record);
    }
  }
  return records;
}

export interface InstallmentCommitment {
  id: string;
  dueDate: LocalDate;
  amount: Minor;
  transactionId: string;
  installmentNumber: number;
  installmentCount: number;
}

/** Installments 2..n of 'spread' purchases that fall inside the range. */
export function installmentCommitments(
  ledger: readonly LedgerTransaction[],
  range: { start: LocalDate; endExclusive: LocalDate },
  currency: CurrencyCode,
): InstallmentCommitment[] {
  const result: InstallmentCommitment[] = [];
  for (const tx of ledger) {
    if (!tx.installmentPlan) continue;
    const spent = sumMinor(tx.entries.filter((e) => e.account.type === 'category' && e.currency === currency && e.amount > 0).map((e) => e.amount));
    if (spent === 0) continue;
    const parts = allocateEvenly(spent, tx.installmentPlan.count);
    for (let i = 1; i < parts.length; i++) {
      const dueDate = addMonthsClamped(tx.installmentPlan.firstDueOn, i);
      if (!isWithin(dueDate, range.start, range.endExclusive)) continue;
      result.push({
        id: `${tx.id}#${i + 1}`,
        dueDate,
        amount: parts[i] ?? 0,
        transactionId: tx.id,
        installmentNumber: i + 1,
        installmentCount: parts.length,
      });
    }
  }
  return result;
}
