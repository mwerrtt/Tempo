import { describe, expect, it } from 'vitest';
import {
  EngineError, computeShares, groupBalances, groupBudgetStatus, memberImpact, pairwiseDebts, simplifyDebts,
  type GroupExpense,
} from '../src';

const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

describe('spec §12 example', () => {
  const members = ['a', 'b'];
  const trip: GroupExpense = {
    id: 'e1', total: 2_400_000, currency: 'TRY', payers: { a: 1_500_000, b: 900_000 }, split: { method: 'equal', members },
  };

  it('24.000 total, 15.000 / 9.000 paid → second user pays first user 3.000', () => {
    const balances = groupBalances([trip], [], 'TRY', members);
    expect(balances.get('a')).toBe(300_000);
    expect(balances.get('b')).toBe(-300_000);
    expect(simplifyDebts(balances, members)).toEqual([{ from: 'b', to: 'a', amount: 300_000 }]);
  });

  it('tracks paid, own share and receivable separately', () => {
    expect(memberImpact(trip, 'a', 'TRY', members)).toEqual({ share: 1_200_000, paid: 1_500_000, net: 300_000 });
    expect(memberImpact(trip, 'b', 'TRY', members)).toEqual({ share: 1_200_000, paid: 900_000, net: -300_000 });
  });

  it('only confirmed settlements change balances', () => {
    const pending = groupBalances([trip], [{ id: 's', from: 'b', to: 'a', amount: 300_000, currency: 'TRY', status: 'pending' }], 'TRY', members);
    expect(pending.get('b')).toBe(-300_000);
    const confirmed = groupBalances([trip], [{ id: 's', from: 'b', to: 'a', amount: 300_000, currency: 'TRY', status: 'confirmed' }], 'TRY', members);
    expect(confirmed.get('a')).toBe(0);
    expect(confirmed.get('b')).toBe(0);
  });

  it('ignores deleted expenses', () => {
    expect(groupBalances([{ ...trip, deleted: true }], [], 'TRY', members).get('a')).toBe(0);
  });
});

describe('split methods', () => {
  const members = ['a', 'b', 'c'];

  it('equal split distributes the leftover kuruş deterministically', () => {
    const s = computeShares(10_000, { method: 'equal', members }, members);
    expect([...s.values()]).toEqual([3_334, 3_333, 3_333]);
  });

  it('splits among selected members only', () => {
    const s = computeShares(10_000, { method: 'equal', members: ['c', 'a'] }, members);
    expect(Object.fromEntries(s)).toEqual({ a: 5_000, c: 5_000 });
  });

  it('percentage split', () => {
    const s = computeShares(10_001, { method: 'percent', basisPoints: { a: 5_000, b: 3_000, c: 2_000 } }, members);
    expect(Object.fromEntries(s)).toEqual({ a: 5_001, b: 3_000, c: 2_000 });
    expect(() => computeShares(10_000, { method: 'percent', basisPoints: { a: 5_000, b: 4_900 } }, members)).toThrow(/10000/);
  });

  it('custom amount split must match the total', () => {
    expect(Object.fromEntries(computeShares(10_000, { method: 'exact', amounts: { a: 7_000, b: 3_000 } }, members))).toEqual({ a: 7_000, b: 3_000 });
    expect(() => computeShares(10_000, { method: 'exact', amounts: { a: 7_000, b: 2_000 } }, members)).toThrow(EngineError);
  });

  it('share-based split (e.g. nights stayed)', () => {
    expect(Object.fromEntries(computeShares(100_000, { method: 'shares', shares: { a: 2, b: 3 } }, members))).toEqual({ a: 40_000, b: 60_000 });
  });

  it('rejects unknown members and bad payers', () => {
    expect(() => computeShares(100, { method: 'equal', members: ['z'] }, members)).toThrow(EngineError);
    expect(() =>
      groupBalances([{ id: 'x', total: 100, currency: 'TRY', payers: { a: 50 }, split: { method: 'equal', members } }], [], 'TRY', members),
    ).toThrow(/payers sum/);
  });
});

describe('multiple payers and debt simplification', () => {
  const members = ['a', 'b', 'c', 'd'];
  const expenses: GroupExpense[] = [
    { id: 'hotel', total: 400_000, currency: 'TRY', payers: { a: 400_000 }, split: { method: 'equal', members } },
    { id: 'dinner', total: 200_000, currency: 'TRY', payers: { b: 150_000, c: 50_000 }, split: { method: 'equal', members: ['b', 'c', 'd'] } },
  ];

  it('balances always sum to zero', () => {
    const balances = groupBalances(expenses, [], 'TRY', members);
    expect(Object.fromEntries(balances)).toEqual({ a: 300_000, b: -16_667, c: -116_667, d: -166_666 });
    expect(sum(balances)).toBe(0);
  });

  it('simplification needs fewer transfers than pairwise debts', () => {
    const balances = groupBalances(expenses, [], 'TRY', members);
    const simplified = simplifyDebts(balances, members);
    expect(simplified).toEqual([
      { from: 'd', to: 'a', amount: 166_666 },
      { from: 'c', to: 'a', amount: 116_667 },
      { from: 'b', to: 'a', amount: 16_667 },
    ]);
    const pairwise = pairwiseDebts(expenses, [], 'TRY', members);
    expect(pairwise).toHaveLength(6);
    // Both views settle every member to the same net position.
    const net = new Map(members.map((m) => [m, 0]));
    for (const t of pairwise) {
      net.set(t.from, (net.get(t.from) ?? 0) - t.amount);
      net.set(t.to, (net.get(t.to) ?? 0) + t.amount);
    }
    expect(Object.fromEntries(net)).toEqual(Object.fromEntries(balances));
  });
});

describe('multiple currencies', () => {
  it('converts with the stored rate and keeps sums exact', () => {
    const members = ['a', 'b', 'c'];
    const dinner: GroupExpense = {
      id: 'skopje-dinner', total: 10_000, currency: 'EUR', rateToGroupCurrency: '41.25', payers: { a: 10_000 }, split: { method: 'equal', members },
    };
    const balances = groupBalances([dinner], [], 'TRY', members);
    expect(Object.fromEntries(balances)).toEqual({ a: 275_000, b: -137_500, c: -137_500 });
    expect(() => groupBalances([{ ...dinner, rateToGroupCurrency: undefined }], [], 'TRY', members)).toThrow(/rate/);
  });
});

describe('group budget', () => {
  it('tracks group and per-person budgets', () => {
    const members = ['a', 'b'];
    const status = groupBudgetStatus(
      [{ id: 'e', total: 2_400_000, currency: 'TRY', payers: { a: 2_400_000 }, split: { method: 'equal', members } }],
      'TRY', members, 3_000_000, { a: 1_500_000 },
    );
    expect(status.remaining).toBe(600_000);
    expect(status.perMember.get('a')).toEqual({ budget: 1_500_000, consumed: 1_200_000 });
    expect(status.perMember.get('b')).toEqual({ budget: null, consumed: 1_200_000 });
  });
});
