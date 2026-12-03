import { describe, expect, it } from 'vitest';
import { allocate, computeShares, groupBalances, simplifyDebts, type GroupExpense } from '../src';

/** Deterministic PRNG (mulberry32) so failures are reproducible. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1));

describe('invariants (500 random cases each)', () => {
  it('allocate always sums exactly to the total and never deviates more than 1 from the ideal share', () => {
    const r = rng(42);
    for (let i = 0; i < 500; i++) {
      const total = int(r, -10_000_000, 10_000_000);
      const weights = Array.from({ length: int(r, 1, 9) }, () => int(r, 0, 1000));
      if (!weights.some((w) => w > 0)) weights[0] = 1;
      const parts = allocate(total, weights);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      const weightSum = weights.reduce((a, b) => a + b, 0);
      parts.forEach((p, idx) => expect(Math.abs(p - (total * weights[idx]!) / weightSum)).toBeLessThan(1));
    }
  });

  it('group balances always sum to zero and simplified transfers settle everyone', () => {
    const r = rng(7);
    for (let i = 0; i < 500; i++) {
      const members = Array.from({ length: int(r, 2, 7) }, (_, k) => `m${k}`);
      const expenses: GroupExpense[] = Array.from({ length: int(r, 1, 6) }, (_, k) => {
        const total = int(r, 1, 5_000_000);
        const payer = members[int(r, 0, members.length - 1)]!;
        const participants = members.filter(() => r() > 0.3);
        const split = participants.length > 0 ? participants : [payer];
        const foreign = r() > 0.7;
        return {
          id: `e${k}`,
          total,
          currency: foreign ? 'EUR' : 'TRY',
          rateToGroupCurrency: foreign ? `${int(r, 30, 50)}.${int(r, 0, 9999).toString().padStart(4, '0')}` : undefined,
          payers: { [payer]: total },
          split: { method: 'equal', members: split },
        };
      });
      const balances = groupBalances(expenses, [], 'TRY', members);
      expect([...balances.values()].reduce((a, b) => a + b, 0)).toBe(0);
      const transfers = simplifyDebts(balances, members);
      expect(transfers.length).toBeLessThanOrEqual(members.length - 1);
      const after = new Map(balances);
      for (const t of transfers) {
        expect(t.amount).toBeGreaterThan(0);
        after.set(t.from, (after.get(t.from) ?? 0) + t.amount);
        after.set(t.to, (after.get(t.to) ?? 0) - t.amount);
      }
      after.forEach((v) => expect(v).toBe(0));
    }
  });

  it('shares of every split method sum to the total', () => {
    const r = rng(99);
    const members = ['a', 'b', 'c', 'd'];
    for (let i = 0; i < 500; i++) {
      const total = int(r, 1, 9_999_999);
      const a = int(r, 0, 10_000);
      const b = int(r, 0, 10_000 - a);
      const c = 10_000 - a - b;
      const percent = computeShares(total, { method: 'percent', basisPoints: { a, b, c } }, members);
      const shares = computeShares(total, { method: 'shares', shares: { a: int(r, 1, 9), d: int(r, 1, 9) } }, members);
      for (const m of [percent, shares]) expect([...m.values()].reduce((x, y) => x + y, 0)).toBe(total);
    }
  });
});
