import type { CurrencyCode } from './currency';
import { EngineError } from './errors';
import { allocate, assertMinor, assertPositive, convert, sumMinor, type Minor } from './money';

export type MemberId = string;

export type SplitSpec =
  | { method: 'equal'; members: readonly MemberId[] }
  | { method: 'exact'; amounts: Readonly<Record<MemberId, Minor>> }
  /** Basis points, must sum to 10000 (100%). */
  | { method: 'percent'; basisPoints: Readonly<Record<MemberId, number>> }
  /** Positive integer weights (e.g. 2 nights vs 3 nights). */
  | { method: 'shares'; shares: Readonly<Record<MemberId, number>> };

export interface GroupExpense {
  id: string;
  total: Minor;
  currency: CurrencyCode;
  /** One or more payers; must sum to total. */
  payers: Readonly<Record<MemberId, Minor>>;
  split: SplitSpec;
  /** Snapshot rate: units of group currency per 1 unit of expense currency. */
  rateToGroupCurrency?: string;
  deleted?: boolean;
}

export interface GroupSettlement {
  id: string;
  from: MemberId;
  to: MemberId;
  amount: Minor;
  currency: CurrencyCode;
  rateToGroupCurrency?: string;
  /** Only confirmed settlements change balances. Undefined = confirmed. */
  status?: 'pending' | 'confirmed' | 'rejected';
}

export interface Transfer {
  from: MemberId;
  to: MemberId;
  amount: Minor;
}

function orderIndex(memberOrder: readonly MemberId[]): Map<MemberId, number> {
  const index = new Map<MemberId, number>();
  memberOrder.forEach((m, i) => {
    if (index.has(m)) throw new EngineError('INVALID_INPUT', `duplicate member ${m}`);
    index.set(m, i);
  });
  return index;
}

function orderedEntries<T>(record: Readonly<Record<MemberId, T>>, index: Map<MemberId, number>): [MemberId, T][] {
  const entries = Object.entries(record) as [MemberId, T][];
  for (const [m] of entries) {
    if (!index.has(m)) throw new EngineError('INVALID_SPLIT', `unknown member ${m}`);
  }
  return entries.sort((a, b) => (index.get(a[0]) ?? 0) - (index.get(b[0]) ?? 0));
}

/** Each member's share of `total`; always sums exactly to `total`. */
export function computeShares(total: Minor, split: SplitSpec, memberOrder: readonly MemberId[]): Map<MemberId, Minor> {
  assertPositive(total, 'total');
  const index = orderIndex(memberOrder);
  const shares = new Map<MemberId, Minor>();
  switch (split.method) {
    case 'equal': {
      const members = [...new Set(split.members)];
      if (members.length === 0) throw new EngineError('INVALID_SPLIT', 'equal split needs at least one member');
      members.forEach((m) => {
        if (!index.has(m)) throw new EngineError('INVALID_SPLIT', `unknown member ${m}`);
      });
      members.sort((a, b) => (index.get(a) ?? 0) - (index.get(b) ?? 0));
      allocate(total, members.map(() => 1)).forEach((amount, i) => shares.set(members[i]!, amount));
      break;
    }
    case 'exact': {
      const entries = orderedEntries(split.amounts, index);
      entries.forEach(([, a]) => {
        assertMinor(a, 'exact amount');
        if (a < 0) throw new EngineError('INVALID_SPLIT', 'exact amounts must be >= 0');
      });
      const sum = sumMinor(entries.map(([, a]) => a));
      if (sum !== total) throw new EngineError('INVALID_SPLIT', `exact amounts sum to ${sum}, expected ${total}`);
      entries.forEach(([m, a]) => {
        if (a > 0) shares.set(m, a);
      });
      break;
    }
    case 'percent': {
      const entries = orderedEntries(split.basisPoints, index);
      const sum = entries.reduce((s, [, bp]) => s + bp, 0);
      if (entries.some(([, bp]) => !Number.isInteger(bp) || bp < 0) || sum !== 10_000) {
        throw new EngineError('INVALID_SPLIT', `percentages must be whole basis points summing to 10000, got ${sum}`);
      }
      allocate(total, entries.map(([, bp]) => bp)).forEach((a, i) => {
        if (a > 0) shares.set(entries[i]![0], a);
      });
      break;
    }
    case 'shares': {
      const entries = orderedEntries(split.shares, index);
      if (entries.length === 0 || entries.some(([, w]) => !Number.isInteger(w) || w <= 0)) {
        throw new EngineError('INVALID_SPLIT', 'shares must be positive integers');
      }
      allocate(total, entries.map(([, w]) => w)).forEach((a, i) => shares.set(entries[i]![0], a));
      break;
    }
  }
  return shares;
}

export interface NormalizedExpense {
  id: string;
  /** Amounts in group currency. */
  total: Minor;
  paid: Map<MemberId, Minor>;
  shares: Map<MemberId, Minor>;
}

/**
 * Validates payers and converts to group currency. After conversion, paid
 * and share amounts are re-allocated from the converted total so every sum
 * stays exact (no stray kuruş from rounding each line separately).
 */
export function normalizeExpense(expense: GroupExpense, groupCurrency: CurrencyCode, memberOrder: readonly MemberId[]): NormalizedExpense {
  const index = orderIndex(memberOrder);
  const total = assertPositive(expense.total, 'total');
  const payers = orderedEntries(expense.payers, index);
  if (payers.length === 0) throw new EngineError('INVALID_PAYERS', 'at least one payer is required');
  payers.forEach(([, a]) => assertPositive(a, 'payer amount'));
  const paidSum = sumMinor(payers.map(([, a]) => a));
  if (paidSum !== total) throw new EngineError('INVALID_PAYERS', `payers sum to ${paidSum}, expected ${total}`);
  const shares = computeShares(total, expense.split, memberOrder);

  if (expense.currency === groupCurrency) {
    return { id: expense.id, total, paid: new Map(payers), shares };
  }
  if (!expense.rateToGroupCurrency) {
    throw new EngineError('INVALID_RATE', `expense ${expense.id} needs a rate to ${groupCurrency}`);
  }
  const converted = convert(total, expense.currency, groupCurrency, expense.rateToGroupCurrency);
  const paidConverted = allocate(converted, payers.map(([, a]) => a));
  // Ratio-based splits are re-applied to the converted total so an equal split
  // stays equal (otherwise the original currency's leftover cent would be
  // magnified by the rate). Exact amounts are converted proportionally.
  let sharesConverted: Map<MemberId, Minor>;
  if (expense.split.method === 'exact') {
    const shareEntries = [...shares.entries()];
    const allocated = allocate(converted, shareEntries.map(([, a]) => a));
    sharesConverted = new Map(shareEntries.map(([m], i) => [m, allocated[i] ?? 0]));
  } else {
    sharesConverted = computeShares(converted, expense.split, memberOrder);
  }
  return {
    id: expense.id,
    total: converted,
    paid: new Map(payers.map(([m], i) => [m, paidConverted[i] ?? 0])),
    shares: sharesConverted,
  };
}

function settlementAmount(s: GroupSettlement, groupCurrency: CurrencyCode): Minor {
  assertPositive(s.amount, 'settlement amount');
  if (s.currency === groupCurrency) return s.amount;
  if (!s.rateToGroupCurrency) throw new EngineError('INVALID_RATE', `settlement ${s.id} needs a rate to ${groupCurrency}`);
  return convert(s.amount, s.currency, groupCurrency, s.rateToGroupCurrency);
}

/**
 * Net position per member in group currency: paid − consumed, adjusted by
 * confirmed settlements. Positive = the group owes them. Always sums to 0.
 */
export function groupBalances(
  expenses: readonly GroupExpense[],
  settlements: readonly GroupSettlement[],
  groupCurrency: CurrencyCode,
  memberOrder: readonly MemberId[],
): Map<MemberId, Minor> {
  const balances = new Map<MemberId, Minor>(memberOrder.map((m) => [m, 0]));
  const bump = (m: MemberId, delta: Minor) => balances.set(m, sumMinor([balances.get(m) ?? 0, delta]));
  for (const e of expenses) {
    if (e.deleted) continue;
    const n = normalizeExpense(e, groupCurrency, memberOrder);
    n.paid.forEach((a, m) => bump(m, a));
    n.shares.forEach((a, m) => bump(m, -a));
  }
  for (const s of settlements) {
    if (s.status === 'pending' || s.status === 'rejected') continue;
    if (s.from === s.to) throw new EngineError('INVALID_INPUT', 'settlement from and to must differ');
    const amount = settlementAmount(s, groupCurrency);
    bump(s.from, amount);
    bump(s.to, -amount);
  }
  return balances;
}

/**
 * Debt simplification: repeatedly match the largest debtor with the largest
 * creditor. Produces at most n−1 transfers; ties break by member order so the
 * suggestion is stable across devices.
 */
export function simplifyDebts(balances: ReadonlyMap<MemberId, Minor>, memberOrder: readonly MemberId[]): Transfer[] {
  const index = orderIndex(memberOrder);
  const total = sumMinor([...balances.values()]);
  if (total !== 0) throw new EngineError('INVALID_INPUT', `balances must sum to 0, got ${total}`);
  const byOrder = (a: [MemberId, Minor], b: [MemberId, Minor]) => (index.get(a[0]) ?? 0) - (index.get(b[0]) ?? 0);
  const creditors = [...balances].filter(([, v]) => v > 0).sort(byOrder);
  const debtors = [...balances].filter(([, v]) => v < 0).map(([m, v]) => [m, -v] as [MemberId, Minor]).sort(byOrder);
  const transfers: Transfer[] = [];
  const pickLargest = (list: [MemberId, Minor][]) =>
    list.reduce((best, cur, i) => (cur[1] > (list[best]?.[1] ?? 0) ? i : best), 0);
  while (creditors.length > 0 && debtors.length > 0) {
    const ci = pickLargest(creditors);
    const di = pickLargest(debtors);
    const c = creditors[ci]!;
    const d = debtors[di]!;
    const amount = Math.min(c[1], d[1]);
    transfers.push({ from: d[0], to: c[0], amount });
    c[1] -= amount;
    d[1] -= amount;
    if (c[1] === 0) creditors.splice(ci, 1);
    if (d[1] === 0) debtors.splice(di, 1);
  }
  return transfers;
}

/**
 * Who owes whom without simplification: each participant owes each payer
 * in proportion to what that payer covered, netted per pair.
 */
export function pairwiseDebts(
  expenses: readonly GroupExpense[],
  settlements: readonly GroupSettlement[],
  groupCurrency: CurrencyCode,
  memberOrder: readonly MemberId[],
): Transfer[] {
  const owes = new Map<string, Minor>();
  const key = (from: MemberId, to: MemberId) => `${from}\u0000${to}`;
  const add = (from: MemberId, to: MemberId, amount: Minor) => owes.set(key(from, to), sumMinor([owes.get(key(from, to)) ?? 0, amount]));
  for (const e of expenses) {
    if (e.deleted) continue;
    const n = normalizeExpense(e, groupCurrency, memberOrder);
    const payers = [...n.paid.entries()];
    n.shares.forEach((share, debtor) => {
      const parts = allocate(share, payers.map(([, a]) => a));
      payers.forEach(([payer], i) => {
        if (payer !== debtor && (parts[i] ?? 0) > 0) add(debtor, payer, parts[i] ?? 0);
      });
    });
  }
  for (const s of settlements) {
    if (s.status === 'pending' || s.status === 'rejected') continue;
    add(s.from, s.to, -settlementAmount(s, groupCurrency));
  }
  const transfers: Transfer[] = [];
  for (let i = 0; i < memberOrder.length; i++) {
    for (let j = i + 1; j < memberOrder.length; j++) {
      const a = memberOrder[i]!;
      const b = memberOrder[j]!;
      const net = (owes.get(key(a, b)) ?? 0) - (owes.get(key(b, a)) ?? 0);
      if (net > 0) transfers.push({ from: a, to: b, amount: net });
      else if (net < 0) transfers.push({ from: b, to: a, amount: -net });
    }
  }
  return transfers;
}

export interface MemberImpact {
  /** Own consumption → personal expense. */
  share: Minor;
  /** Cash the member put in → leaves their wallet. */
  paid: Minor;
  /** paid − share: positive = receivable from the group, negative = payable. */
  net: Minor;
}

/** The three numbers the spec requires to be tracked separately (§12). */
export function memberImpact(
  expense: GroupExpense,
  member: MemberId,
  groupCurrency: CurrencyCode,
  memberOrder: readonly MemberId[],
): MemberImpact {
  const n = normalizeExpense(expense, groupCurrency, memberOrder);
  const share = n.shares.get(member) ?? 0;
  const paid = n.paid.get(member) ?? 0;
  return { share, paid, net: paid - share };
}

export interface GroupBudgetStatus {
  budget: Minor;
  spent: Minor;
  remaining: Minor;
  perMember: Map<MemberId, { budget: Minor | null; consumed: Minor }>;
}

export function groupBudgetStatus(
  expenses: readonly GroupExpense[],
  groupCurrency: CurrencyCode,
  memberOrder: readonly MemberId[],
  budget: Minor,
  perPersonBudget?: Readonly<Record<MemberId, Minor>>,
): GroupBudgetStatus {
  const consumed = new Map<MemberId, Minor>(memberOrder.map((m) => [m, 0]));
  let spent = 0;
  for (const e of expenses) {
    if (e.deleted) continue;
    const n = normalizeExpense(e, groupCurrency, memberOrder);
    spent = sumMinor([spent, n.total]);
    n.shares.forEach((a, m) => consumed.set(m, sumMinor([consumed.get(m) ?? 0, a])));
  }
  return {
    budget,
    spent,
    remaining: budget - spent,
    perMember: new Map(memberOrder.map((m) => [m, { budget: perPersonBudget?.[m] ?? null, consumed: consumed.get(m) ?? 0 }])),
  };
}
