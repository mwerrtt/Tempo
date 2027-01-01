/**
 * Motor ↔ SQL eşleşmesi (Faz 2 inceleme bulgusu: "bilinen farkların gözden
 * geçirilmesi"). Sunucudaki yuvarlama, bölüşüm ve kur dönüşümü yardımcıları
 * motordaki karşılıklarıyla aynı sonucu vermeli; aksi hâlde istemcinin
 * gösterdiği tutar ile sunucunun kaydettiği tutar ayrışır.
 * Girdiler sabit tohumlu sözde rastgele üreteçten gelir (tekrarlanabilir).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { allocate, convert, divRound } from '../../packages/financial-engine/src';
import { createDb, type Db } from './harness';

let db: Db;

beforeAll(async () => {
  db = await createDb();
});

/** 32-bit LCG (Numerical Recipes); deterministic across runs and machines. */
function rng(seed: number) {
  let state = seed >>> 0;
  return (max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % max;
  };
}

describe('motor ve SQL aynı sonucu verir', () => {
  it('half-even bölme: div_round_half_even = divRound', async () => {
    const next = rng(20261205);
    const cases: [bigint, bigint][] = [[5n, 2n], [15n, 2n], [-5n, 2n], [-15n, 2n], [7n, -2n], [0n, 3n]];
    for (let i = 0; i < 300; i++) {
      const n = BigInt(next(2_000_000_000)) * BigInt(next(5_000)) - 1_000_000_000n;
      const d = BigInt(next(1_000_000) + 1) * (next(2) ? 1n : -1n);
      cases.push([n, d]);
    }
    const { rows } = await db.query<{ r: string }>(
      'select public.div_round_half_even(n, d)::text as r from unnest($1::numeric[], $2::numeric[]) with ordinality as u(n, d, i) order by i',
      [cases.map(([n]) => n.toString()), cases.map(([, d]) => d.toString())],
    );
    expect(rows.map((r) => r.r)).toEqual(cases.map(([n, d]) => divRound(n, d, 'half_even').toString()));
  });

  it('en büyük kalan bölüşümü: allocate_minor = allocate (eşitlikte önceki sıra)', async () => {
    const next = rng(42);
    const cases: { total: number; weights: number[] }[] = [
      { total: 100, weights: [1, 1, 1] },
      { total: -100, weights: [1, 1, 1] },
      { total: 1, weights: [0, 3, 3] },
    ];
    for (let i = 0; i < 120; i++) {
      const count = next(6) + 1;
      const weights = Array.from({ length: count }, () => next(10_000));
      if (!weights.some((w) => w > 0)) weights[0] = 1;
      cases.push({ total: next(50_000_000) - 10_000_000, weights });
    }
    for (const c of cases) {
      const { rows } = await db.query<{ parts: string[] }>(
        'select public.allocate_minor($1::bigint, $2::bigint[])::text[] as parts',
        [c.total, c.weights],
      );
      expect(rows[0]!.parts.map(Number), JSON.stringify(c)).toEqual(allocate(c.total, c.weights));
    }
  });

  it('kur dönüşümü: convert_minor = convert (farklı üsler, 12 haneye kadar kur)', async () => {
    const next = rng(7);
    const pairs: [string, string][] = [['EUR', 'TRY'], ['TRY', 'EUR'], ['JPY', 'TRY'], ['TRY', 'KWD'], ['KWD', 'JPY'], ['USD', 'BHD']];
    const cases: { amount: number; from: string; to: string; rate: string }[] = [];
    for (let i = 0; i < 240; i++) {
      const [from, to] = pairs[i % pairs.length]!;
      const digits = next(13);
      const whole = next(500);
      const frac = digits === 0 ? '' : `.${String(next(10 ** Math.min(digits, 9))).padStart(Math.min(digits, 9), '0')}${'5'.repeat(Math.max(0, digits - 9))}`;
      const rate = `${whole}${frac}`;
      if (Number(rate) === 0) continue;
      cases.push({ amount: next(2_000_000_000) - 500_000_000, from, to, rate });
    }
    const { rows } = await db.query<{ r: string }>(
      `select public.convert_minor(a, f, t, r)::text as r
         from unnest($1::bigint[], $2::text[], $3::text[], $4::numeric[]) with ordinality as u(a, f, t, r, i) order by i`,
      [cases.map((c) => c.amount), cases.map((c) => c.from), cases.map((c) => c.to), cases.map((c) => c.rate)],
    );
    expect(rows.map((r) => Number(r.r))).toEqual(cases.map((c) => convert(c.amount, c.from, c.to, c.rate, 'half_even')));
  });
});
