/**
 * Database test harness with two backends:
 *
 *  - default: in-process Postgres (PGlite) with a minimal stand-in for the
 *    parts of Supabase the migrations rely on: the anon/authenticated/
 *    service_role roles, auth.users and auth.uid() reading request.jwt.claims
 *    (as PostgREST sets it). Every test file gets a fresh database.
 *  - TEMPO_DB_URL set: a real Postgres server shared by all test files, so
 *    tests only touch their own users. Two ways to prepare it:
 *      · the local Supabase stack (`supabase start` → `supabase db reset`):
 *        real roles, real auth schema, migrations applied by the CLI;
 *      · an empty Postgres with TEMPO_DB_BOOTSTRAP=plain: global-setup.ts
 *        applies the same stand-in and the migrations once.
 *
 * The stand-in copies Supabase's default privileges (new tables, functions and
 * sequences in public are granted to anon/authenticated/service_role), so a
 * migration that forgets to revoke shows up here, not first in production.
 *
 * All data is synthetic.
 */
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { GroupExpense, LedgerTransaction } from '../../packages/financial-engine/src';
import { computeShares, normalizeExpense } from '../../packages/financial-engine/src';

const MIGRATIONS = fileURLToPath(new URL('../migrations', import.meta.url));

const SUPABASE_STUB = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  -- Supabase grants every new object in public to the API roles; migrations must revoke.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

/** Applies the Supabase stand-in and every migration, in order, to an empty database. */
export async function bootstrapSchema(exec: (sql: string) => Promise<unknown>): Promise<void> {
  await exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }
}

export interface QueryResult<T> {
  rows: T[];
  affectedRows?: number;
}

/** The subset of the PGlite API the tests use; the pg adapter implements the same shape. */
export interface Tx {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query<T = any>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<unknown>;
}

export interface Db extends Tx {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
}

export const realDatabaseUrl = process.env.TEMPO_DB_URL;

// Match PGlite's parsing so assertions hold on both backends.
pg.types.setTypeParser(20, (v) => Number(v)); // int8 → number (amounts are safe integers)
pg.types.setTypeParser(1082, (v) => new Date(`${v}T00:00:00Z`)); // date → UTC midnight

class PgTx implements Tx {
  constructor(private readonly client: pg.PoolClient | pg.Pool) {}

  async query<T>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    const result = await this.client.query(sql, params);
    return { rows: result.rows as T[], affectedRows: result.rowCount ?? 0 };
  }

  exec(sql: string): Promise<unknown> {
    return this.client.query(sql);
  }
}

class PgDb extends PgTx implements Db {
  constructor(private readonly pool: pg.Pool) {
    super(pool);
  }

  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const out = await fn(new PgTx(client));
      await client.query('commit'); // deferred constraint triggers raise here
      return out;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}

let pool: pg.Pool | undefined;

/** A second, independent connection pool for concurrency tests (real backend only). */
export function openPool(): pg.Pool {
  if (!realDatabaseUrl) throw new Error('TEMPO_DB_URL is not set');
  return new pg.Pool({ connectionString: realDatabaseUrl, max: 4, allowExitOnIdle: true });
}

export function wrapPool(p: pg.Pool): Db {
  return new PgDb(p);
}

export async function createDb(): Promise<Db> {
  if (realDatabaseUrl) {
    pool ??= openPool();
    const db = new PgDb(pool);
    // Fail fast if neither the CLI nor global-setup.ts has applied the migrations.
    await db.query('select 1 from public.currencies limit 1');
    return db;
  }
  const db = await PGlite.create();
  await bootstrapSchema((sql) => db.exec(sql));
  return db;
}

export async function createUser(db: Db, displayName: string): Promise<string> {
  const id = crypto.randomUUID();
  // Unique per user: on the shared real database, parallel files and reruns must not collide.
  await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
    id,
    `synthetic-${id}@example.test`,
    JSON.stringify({ display_name: displayName }),
  ]);
  return id;
}

/** Runs `fn` in one transaction as an authenticated user (deferred checks run at commit). */
export function asUser<T>(db: Db, userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId, role: 'authenticated' })]);
    await tx.exec('set local role authenticated');
    return fn(tx);
  });
}

export function asAnon<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon');
    return fn(tx);
  });
}

/** Maps an engine transaction to the post_transaction RPC payload. */
export function toRpc(tx: LedgerTransaction): [Record<string, unknown>, Record<string, unknown>[]] {
  const payload: Record<string, unknown> = {
    id: tx.id,
    kind: tx.kind,
    occurred_on: tx.date,
    description: tx.description ?? null,
    idempotency_key: tx.idempotencyKey ?? null,
    commitment_id: tx.commitmentId ?? null,
    debt_id: tx.debtId ?? null,
    group_expense_id: tx.groupExpenseId ?? null,
    unplanned_essential: tx.unplannedEssential ?? false,
    installment_count: tx.installmentPlan?.count ?? null,
    installment_first_due: tx.installmentPlan?.firstDueOn ?? null,
    reverses_id: tx.reversesId ?? null,
  };
  const entries = tx.entries.map((e) => ({
    account_type: e.account.type,
    wallet_id: e.account.type === 'wallet' ? e.account.id : null,
    category_id: e.account.type === 'category' ? e.account.id : null,
    counterparty_id: e.account.type === 'counterparty' ? e.account.id : null,
    group_id: e.account.type === 'group' ? e.account.id : null,
    amount: e.amount,
    currency: e.currency,
  }));
  return [payload, entries];
}

/** `extra`: Faz 3 alanları (kur kaydı, plan bağı) motor işleminde yoktur; ödemeye eklenir. */
export function postTx(tx: Tx, ledgerTx: LedgerTransaction, extra: Record<string, unknown> = {}) {
  const [p, e] = toRpc(ledgerTx);
  return tx.query<{ transaction_id: string; duplicate: boolean }>('select * from public.post_transaction($1, $2)', [
    JSON.stringify({ ...p, ...extra }),
    JSON.stringify(e),
  ]);
}

/** Builds save_group_expense arguments from an engine expense (amounts computed by the engine). */
export function groupExpensePayload(
  expense: GroupExpense,
  groupId: string,
  groupCurrency: string,
  members: readonly string[],
  extra: { description: string; occurredOn: string },
) {
  const normalized = normalizeExpense(expense, groupCurrency, members);
  const shares = computeShares(expense.total, expense.split, members);
  const weight = (member: string): number | null => {
    if (expense.split.method === 'percent') return expense.split.basisPoints[member] ?? 0;
    if (expense.split.method === 'shares') return expense.split.shares[member] ?? 0;
    return null;
  };
  return {
    expense: {
      id: expense.id,
      group_id: groupId,
      description: extra.description,
      occurred_on: extra.occurredOn,
      total: expense.total,
      currency: expense.currency,
      rate_to_group: expense.rateToGroupCurrency ?? null,
      total_group: normalized.total,
      split_method: expense.split.method,
    },
    payers: Object.entries(expense.payers).map(([member, amount]) => ({
      member_id: member,
      amount,
      amount_group: normalized.paid.get(member) ?? 0,
    })),
    // Every weighted participant gets a row, even when its share rounds to 0:
    // the server re-allocates with the full weight list.
    shares: participants(expense, shares).map(([member, amount]) => ({
      member_id: member,
      weight: weight(member),
      amount,
      amount_group: normalized.shares.get(member) ?? 0,
    })),
  };
}

function participants(expense: GroupExpense, shares: Map<string, number>): [string, number][] {
  const split = expense.split;
  const keys = split.method === 'percent' ? Object.keys(split.basisPoints) : split.method === 'shares' ? Object.keys(split.shares) : [...shares.keys()];
  return keys.map((m) => [m, shares.get(m) ?? 0]);
}

export function saveGroupExpense(tx: Tx, payload: ReturnType<typeof groupExpensePayload>, expectedVersion: number | null = null) {
  return tx.query<{ expense_id: string; version: number }>('select * from public.save_group_expense($1, $2, $3, $4)', [
    JSON.stringify(payload.expense),
    JSON.stringify(payload.payers),
    JSON.stringify(payload.shares),
    expectedVersion,
  ]);
}

/** Resolves to the Postgres error (code + message) or throws if the promise succeeded. */
export async function pgError(promise: Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    return { code: e.code ?? 'unknown', message: e.message ?? String(error) };
  }
  throw new Error('expected the database to reject the operation');
}
