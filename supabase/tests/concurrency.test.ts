/**
 * Gerçek eşzamanlılık (AUDIT A4 ve A7). PGlite tek bağlantılıdır ve bunu
 * sınayamaz; bu dosya yalnızca TEMPO_DB_URL verildiğinde (yerel Supabase)
 * çalışır, aksi hâlde atlanır. İki ayrı bağlantı havuzu iki istemci gibi davranır.
 * Veriler sentetiktir.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expenseTx } from '../../packages/financial-engine/src';
import { asUser, createDb, createUser, openPool, postTx, realDatabaseUrl, wrapPool, type Db } from './harness';

describe.skipIf(!realDatabaseUrl)('gerçek Postgres: eşzamanlı idempotency', () => {
  let db: Db;
  let other: Db;
  let closeOther: () => Promise<void>;
  let user: string;
  let walletId: string;
  let categoryId: string;

  beforeAll(async () => {
    db = await createDb();
    const pool = openPool();
    other = wrapPool(pool);
    closeOther = () => pool.end();
    user = await createUser(db, 'Kullanıcı A');
    walletId = await asUser(db, user, async (tx) =>
      (await tx.query<{ id: string }>(
        "insert into public.wallets (user_id, name, kind, currency) values ($1, 'Eşzamanlı', 'bank', 'TRY') returning id", [user],
      )).rows[0]!.id);
    categoryId = await asUser(db, user, async (tx) =>
      (await tx.query<{ id: string }>("select id from public.categories where system_key = 'coffee'")).rows[0]!.id);
  });

  afterAll(async () => {
    await closeOther?.();
  });

  const count = (sql: string, params: unknown[]) =>
    asUser(db, user, async (tx) => (await tx.query<{ n: number }>(sql, params)).rows[0]!.n);

  it('aynı istek iki bağlantıdan aynı anda gelince bir kez uygulanır', async () => {
    const t = expenseTx({
      id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 9_500, walletId, categoryId,
      idempotencyKey: `dev-c:${crypto.randomUUID()}`,
    });
    const results = await Promise.all([asUser(db, user, (tx) => postTx(tx, t)), asUser(other, user, (tx) => postTx(tx, t))]);
    expect(results.map((r) => r.rows[0]!.duplicate).sort()).toEqual([false, true]);
    expect(await count('select count(*)::int as n from public.transactions where id = $1', [t.id])).toBe(1);
    expect(await count('select count(*)::int as n from public.transaction_entries where transaction_id = $1', [t.id])).toBe(2);
  });

  it('aynı anahtarla farklı içerik aynı anda gelince biri kaydedilir, diğeri PT409 alır', async () => {
    const key = `dev-c:${crypto.randomUUID()}`;
    const a = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 9_500, walletId, categoryId, idempotencyKey: key });
    const b = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 19_500, walletId, categoryId, idempotencyKey: key });
    const settled = await Promise.allSettled([asUser(db, user, (tx) => postTx(tx, a)), asUser(other, user, (tx) => postTx(tx, b))]);
    expect(settled.filter((s) => s.status === 'fulfilled')).toHaveLength(1);
    const rejected = settled.find((s): s is PromiseRejectedResult => s.status === 'rejected');
    expect((rejected?.reason as { code?: string } | undefined)?.code).toBe('PT409');
    expect(await count('select count(*)::int as n from public.transactions where idempotency_key = $1', [key])).toBe(1);
  });

  it('on eşzamanlı tekrar: tek kayıt, dokuz "duplicate", hiç 23505 yok', async () => {
    const t = expenseTx({
      id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId, categoryId,
      idempotencyKey: `dev-c:${crypto.randomUUID()}`,
    });
    const settled = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) => asUser(i % 2 === 0 ? db : other, user, (tx) => postTx(tx, t))),
    );
    const errors = settled.flatMap((s) => (s.status === 'rejected' ? [(s.reason as { code?: string }).code] : []));
    expect(errors).toEqual([]);
    const flags = settled.map((s) => (s.status === 'fulfilled' ? s.value.rows[0]!.duplicate : null));
    expect(flags.filter((f) => f === false)).toHaveLength(1);
    expect(flags.filter((f) => f === true)).toHaveLength(9);
    expect(await count('select count(*)::int as n from public.transactions where id = $1', [t.id])).toBe(1);
  });
});
