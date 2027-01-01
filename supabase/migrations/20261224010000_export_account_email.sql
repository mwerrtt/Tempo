-- Veri indirme dosyasına hesabın e-posta adresi eklenir. E-posta auth.users
-- tablosundadır; işlev çağıranın yetkisiyle çalıştığı için imzalı oturum
-- belirtecindeki değer okunur, ek yetki verilmez. Kalan içerik değişmedi.
create or replace function public.export_my_data() returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_out jsonb := jsonb_build_object('format', 'tempo-export-1', 'exported_at', now(),
    'account', jsonb_build_object('email', nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'));
  t text;
  v_rows jsonb;
begin
  select v_out || jsonb_build_object('profile', to_jsonb(p)) into v_out from public.profiles p where p.id = v_uid;
  foreach t in array array[
    'budget_settings', 'legal_acceptances', 'wallets', 'categories', 'counterparties', 'income_sources', 'commitments',
    'commitment_instances', 'goals', 'goal_contributions', 'category_budgets', 'debts', 'debt_installments', 'debt_events',
    'transaction_entries'
  ] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x where x.user_id = $1', t) into v_rows using v_uid;
    v_out := v_out || jsonb_build_object(t, v_rows);
  end loop;
  select coalesce(jsonb_agg(to_jsonb(x) - 'request_hash' order by x.occurred_on, x.created_at), '[]'::jsonb) into v_rows
  from public.transactions x where x.user_id = v_uid;
  v_out := v_out || jsonb_build_object('transactions', v_rows);
  select coalesce(jsonb_agg(jsonb_build_object(
    'group', g.name, 'currency', g.currency, 'kind', g.kind, 'my_name', m.display_name, 'my_role', m.role, 'joined_at', m.joined_at,
    'my_shares', (select coalesce(jsonb_agg(jsonb_build_object('description', e.description, 'occurred_on', e.occurred_on,
                          'currency', e.currency, 'share', s.amount)), '[]'::jsonb)
                  from public.group_expense_shares s join public.group_expenses e on e.id = s.expense_id
                  where s.member_id = m.id and e.deleted_at is null),
    'my_payments', (select coalesce(jsonb_agg(jsonb_build_object('description', e.description, 'occurred_on', e.occurred_on,
                          'currency', e.currency, 'paid', p.amount)), '[]'::jsonb)
                  from public.group_expense_payers p join public.group_expenses e on e.id = p.expense_id
                  where p.member_id = m.id and e.deleted_at is null),
    'my_settlements', (select coalesce(jsonb_agg(jsonb_build_object('direction', case when s.from_member = m.id then 'paid' else 'received' end,
                          'amount', s.amount, 'occurred_on', s.occurred_on, 'status', s.status)), '[]'::jsonb)
                  from public.group_settlements s where m.id in (s.from_member, s.to_member))
  )), '[]'::jsonb) into v_rows
  from public.group_members m join public.groups g on g.id = m.group_id
  where m.user_id = v_uid and m.left_at is null;
  return v_out || jsonb_build_object('groups', v_rows);
end $$;
