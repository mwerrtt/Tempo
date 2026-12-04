/**
 * Runs once before the DB suite. Only acts when TEMPO_DB_URL points at an empty
 * Postgres and TEMPO_DB_BOOTSTRAP=plain: applies the Supabase stand-in and the
 * migrations a single time (test files share the server). With the Supabase
 * CLI stack the migrations are already applied, and PGlite needs nothing here.
 */
import pg from 'pg';
import { bootstrapSchema, realDatabaseUrl } from './harness';

export default async function setup(): Promise<void> {
  if (!realDatabaseUrl || process.env.TEMPO_DB_BOOTSTRAP !== 'plain') return;
  const client = new pg.Client({ connectionString: realDatabaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ ready: boolean }>("select to_regclass('public.currencies') is not null as ready");
    if (!rows[0]!.ready) await bootstrapSchema((sql) => client.query(sql));
  } finally {
    await client.end();
  }
}
