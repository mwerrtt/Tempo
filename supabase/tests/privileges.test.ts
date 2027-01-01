/**
 * Yetki denetimi (AUDIT A7). Supabase her yeni tabloyu, fonksiyonu ve diziyi
 * anon/authenticated rollerine açar; harness.ts bu varsayılanı taklit eder.
 * Bu dosya, migration'ların bu varsayılanları geri aldığını katalog üzerinden
 * doğrular: bir migration "revoke" unutursa burada kırmızıya döner.
 * PGlite'ta ve gerçek Postgres'te (TEMPO_DB_URL) aynı şekilde çalışır.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from './harness';

let db: Db;

beforeAll(async () => {
  db = await createDb();
});

const rows = async <T>(sql: string): Promise<T[]> => (await db.query<T>(sql)).rows;

describe('katalog: RLS ve rol yetkileri', () => {
  it('public şemasındaki her tabloda RLS açık', async () => {
    const off = await rows<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
      order by 1`);
    expect(off).toEqual([]);
  });

  it('anon yalnızca para birimi listesini okuyabilir; başka hiçbir tablo/kolon yetkisi yok', async () => {
    const grants = await rows<{ relname: string; priv: string }>(`
      select c.relname, p.priv
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) as p(priv)
      where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
        and (has_table_privilege('anon', c.oid, p.priv)
             or (p.priv in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') and has_any_column_privilege('anon', c.oid, p.priv)))
      order by 1, 2`);
    expect(grants).toEqual([{ relname: 'currencies', priv: 'SELECT' }]);
  });

  it('anon public şemasında hiçbir fonksiyonu çalıştıramaz ve hiçbir diziye erişemez', async () => {
    const fns = await rows<{ fn: string }>(`
      select p.oid::regprocedure::text as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE') order by 1`);
    expect(fns).toEqual([]);
    const seqs = await rows<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'S'
        and (has_sequence_privilege('anon', c.oid, 'USAGE') or has_sequence_privilege('anon', c.oid, 'SELECT')
             or has_sequence_privilege('anon', c.oid, 'UPDATE'))`);
    expect(seqs).toEqual([]);
  });

  it('defter yalnızca RPC ile yazılır: authenticated doğrudan ekleyemez, silemez, iptal alanını değiştiremez', async () => {
    const [r] = await rows<Record<string, boolean>>(`
      select
        has_table_privilege('authenticated', 'public.transactions', 'INSERT') as tx_insert,
        has_table_privilege('authenticated', 'public.transactions', 'DELETE') as tx_delete,
        has_column_privilege('authenticated', 'public.transactions', 'voided_at', 'UPDATE') as tx_void,
        has_column_privilege('authenticated', 'public.transactions', 'idempotency_key', 'UPDATE') as tx_key,
        has_table_privilege('authenticated', 'public.transaction_entries', 'INSERT') as entry_insert,
        has_any_column_privilege('authenticated', 'public.transaction_entries', 'UPDATE') as entry_update,
        has_table_privilege('authenticated', 'public.transaction_entries', 'DELETE') as entry_delete,
        has_table_privilege('authenticated', 'public.currencies', 'INSERT') as currency_insert`);
    expect(Object.entries(r!).filter(([, allowed]) => allowed)).toEqual([]);
  });

  it('authenticated yalnızca izin listesindeki RPC\'leri çalıştırabilir; iç yardımcılar kapalı', async () => {
    const fns = (await rows<{ fn: string }>(`
      select p.oid::regprocedure::text as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE')`)).map((r) => r.fn).sort();
    expect(fns).toEqual(
      [
        'accept_group_invite(text,text)',
        'complete_onboarding(text,text,text,text,integer,text)',
        'correct_transaction(uuid,uuid,jsonb,jsonb)',
        'create_wallet(jsonb,jsonb)',
        'list_transactions(date,date,text[],uuid,uuid,text,uuid[],date,timestamp with time zone,uuid,integer)',
        'period_totals(date,date)',
        'wallet_balances()',
        'create_group(text,text,text,text)',
        'create_group_invite(uuid,integer,integer)',
        'currency_minor_digits(text)',
        'delete_group_expense(uuid,integer)',
        'group_balances(uuid)',
        'is_group_admin(uuid)',
        'is_group_member(uuid)',
        'leave_group(uuid)',
        'my_member_id(uuid)',
        'post_transaction(jsonb,jsonb)',
        'record_settlement(uuid,uuid,uuid,bigint,date,text,uuid)',
        'require_user()',
        'respond_to_settlement(uuid,boolean)',
        'revoke_group_invite(uuid)',
        'save_group_expense(jsonb,jsonb,jsonb,integer)',
        // Faz 4–7
        'add_debt_event(jsonb)',
        'add_goal_contribution(jsonb)',
        'book_group_settlement(uuid,uuid,uuid)',
        'book_group_share(uuid,uuid,uuid,uuid)',
        'create_debt(jsonb)',
        'delete_debt(uuid)',
        'delete_my_account()',
        'export_my_data()',
        'my_group_bookings(uuid)',
        'open_installments(date)',
        'preview_group_invite(text)',
        'remove_debt_event(uuid)',
        'remove_goal_contribution(uuid)',
        'remove_group_member(uuid)',
        'transfer_group_ownership(uuid)',
        'unbook_group_share(uuid)',
        'withdraw_settlement(uuid)',
      ].sort(),
    );
  });

  it('her SECURITY DEFINER fonksiyonu search_path değerini sabitler', async () => {
    const loose = await rows<{ fn: string }>(`
      select p.oid::regprocedure::text as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) as c(setting) where c.setting like 'search_path=%')
      order by 1`);
    expect(loose).toEqual([]);
  });
});
