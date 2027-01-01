-- =============================================================================
-- Tempo — Faz 4–7: hedef, borç, grup, hesap silme, dışa aktarma (yalnızca ileri)
--
-- Önceki migration dosyaları değiştirilmez. Bu dosya:
--   1. Kalan bütün tutarları güvenli tamsayı aralığına sınırlar.
--   2. Defter kaydı + alan kaydını tek işlemde yazan RPC'ler ekler: borç, borç
--      hareketi, hedef katkısı, kişisel grup payı ve grup ödeşmesi.
--   3. Bağlı kayıtların defterden tek başına düzeltilmesini engeller.
--   4. Grup yönetimi: üye çıkarma, sahiplik devri, davet önizleme, bekleyen
--      ödeşmeyi geri çekme.
--   5. Kötüye kullanım sınırları (davet, grup, üye, gider, ödeşme).
--   6. Yasal metin kabul/okuma kaydı, veri dışa aktarma, hesap silme.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Güvenli tamsayı aralığı
-- -----------------------------------------------------------------------------

alter table public.goals
  add constraint goals_target_safe check (target_amount <= 9007199254740991),
  add constraint goals_monthly_safe check (planned_monthly <= 9007199254740991);
alter table public.goal_contributions
  add constraint goal_contributions_amount_safe check (amount between -9007199254740991 and 9007199254740991);
alter table public.category_budgets add constraint category_budgets_limit_safe check (limit_amount <= 9007199254740991);
alter table public.debts add constraint debts_principal_safe check (principal <= 9007199254740991);
alter table public.debt_installments add constraint debt_installments_amount_safe check (amount <= 9007199254740991);
alter table public.debt_events add constraint debt_events_amount_safe check (amount <= 9007199254740991);
alter table public.groups add constraint groups_budget_safe check (budget_amount <= 9007199254740991);
alter table public.group_members add constraint group_members_budget_safe check (personal_budget <= 9007199254740991);
alter table public.group_expenses
  add constraint group_expenses_total_safe check (total <= 9007199254740991 and total_group <= 9007199254740991);
alter table public.group_settlements add constraint group_settlements_amount_safe check (amount <= 9007199254740991);

-- -----------------------------------------------------------------------------
-- 2. İç yardımcı: bir işlemi aynasıyla sıfırla (zaten sıfırlanmışsa dokunma)
-- -----------------------------------------------------------------------------

create function public._reverse_transaction(p_uid uuid, p_tx_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_original public.transactions;
  v_entries jsonb;
begin
  select * into v_original from public.transactions where id = p_tx_id and user_id = p_uid for update;
  if not found or v_original.reverses_id is not null
     or exists (select 1 from public.transactions r where r.reverses_id = p_tx_id) then
    return;
  end if;
  select jsonb_agg(jsonb_build_object(
           'account_type', e.account_type, 'wallet_id', e.wallet_id, 'category_id', e.category_id,
           'counterparty_id', e.counterparty_id, 'group_id', e.group_id,
           'amount', (-e.amount)::text, 'currency', e.currency::text) order by e.id)
    into v_entries
  from public.transaction_entries e where e.transaction_id = p_tx_id;
  perform public._post_transaction(
    jsonb_build_object('id', gen_random_uuid(), 'kind', v_original.kind, 'occurred_on', v_original.occurred_on,
                       'description', v_original.description, 'reverses_id', v_original.id),
    v_entries, null);
end $$;

-- Borca ya da hedefe bağlı kayıt defterden tek başına düzeltilirse iki kayıt
-- birbirinden ayrılır. Genel düzeltme bu kayıtları reddeder; ilgili ekran düzeltir.
alter function public.correct_transaction(uuid, uuid, jsonb, jsonb) rename to _correct_transaction;

create function public.correct_transaction(
  p_original_id uuid, p_reversal_id uuid, p_replacement_tx jsonb default null, p_replacement_entries jsonb default null
) returns table (reversal_id uuid, replacement_id uuid, duplicate boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
begin
  if exists (
    select 1 from public.transactions t
    where t.id = p_original_id and t.user_id = v_uid
      and (t.debt_id is not null
           or exists (select 1 from public.goal_contributions g where g.transaction_id = t.id))
  ) then
    raise exception 'linked transactions are corrected from their debt or goal' using errcode = '22023';
  end if;
  return query select * from public._correct_transaction(p_original_id, p_reversal_id, p_replacement_tx, p_replacement_entries);
end $$;

-- -----------------------------------------------------------------------------
-- 3. Borçlar
-- -----------------------------------------------------------------------------

-- p_debt: { id, counterparty_id? | counterparty_name, direction, principal, currency,
--           created_on, due_on?, note?, installments?: [{ due_on, amount }],
--           wallet_id?, transaction_id? }
-- wallet_id verilirse para hareketi (lend/borrow) aynı işlemde deftere yazılır.
create function public.create_debt(p_debt jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p_debt ->> 'id')::uuid;
  v_cp uuid := (p_debt ->> 'counterparty_id')::uuid;
  v_name text := nullif(btrim(p_debt ->> 'counterparty_name'), '');
  v_direction text := p_debt ->> 'direction';
  v_principal bigint := (p_debt ->> 'principal')::bigint;
  v_currency text := p_debt ->> 'currency';
  v_wallet uuid := (p_debt ->> 'wallet_id')::uuid;
  v_inst jsonb := coalesce(nullif(p_debt -> 'installments', 'null'::jsonb), '[]'::jsonb);
  v_existing public.debts;
begin
  if v_id is null then
    raise exception 'debt id is required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('debt:' || v_id::text, 0));
  select * into v_existing from public.debts where id = v_id;
  if found then
    if v_existing.user_id <> v_uid or v_existing.principal <> v_principal or v_existing.direction <> v_direction
       or v_existing.currency <> v_currency or v_existing.deleted_at is not null then
      raise exception 'debt id reused with a different payload' using errcode = 'PT409';
    end if;
    return v_id;
  end if;

  if v_cp is null then
    if v_name is null then
      raise exception 'a person is required' using errcode = '22023';
    end if;
    -- Aynı ad yeniden yazılırsa aynı kişiye bağlanır.
    select id into v_cp from public.counterparties
    where user_id = v_uid and archived_at is null and lower(display_name) = lower(v_name)
    order by created_at limit 1;
    if v_cp is null then
      insert into public.counterparties (user_id, display_name) values (v_uid, v_name) returning id into v_cp;
    end if;
  end if;

  insert into public.debts (id, user_id, counterparty_id, direction, principal, currency, created_on, due_on, note)
  values (v_id, v_uid, v_cp, v_direction, v_principal, v_currency, (p_debt ->> 'created_on')::date,
          (p_debt ->> 'due_on')::date, nullif(btrim(p_debt ->> 'note'), ''));

  if jsonb_array_length(v_inst) > 0 then
    insert into public.debt_installments (debt_id, user_id, seq, due_on, amount)
    select v_id, v_uid, i.ord::smallint, (i.item ->> 'due_on')::date, (i.item ->> 'amount')::bigint
    from jsonb_array_elements(v_inst) with ordinality as i(item, ord);
    if (select sum(amount) from public.debt_installments where debt_id = v_id) <> v_principal then
      raise exception 'installments must sum to the principal' using errcode = '22023';
    end if;
  end if;

  if v_wallet is not null then
    perform public._post_transaction(
      jsonb_build_object('id', p_debt ->> 'transaction_id', 'debt_id', v_id, 'occurred_on', p_debt ->> 'created_on',
                         'kind', case v_direction when 'lent' then 'lend' else 'borrow' end),
      jsonb_build_array(
        jsonb_build_object('account_type', 'wallet', 'wallet_id', v_wallet, 'currency', v_currency,
          'amount', (case v_direction when 'lent' then -v_principal else v_principal end)::text),
        jsonb_build_object('account_type', 'counterparty', 'counterparty_id', v_cp, 'currency', v_currency,
          'amount', (case v_direction when 'lent' then v_principal else -v_principal end)::text)
      ), null);
  end if;
  return v_id;
end $$;

-- p_event: { id, debt_id, type, occurred_on, amount?, new_due_on?, wallet_id?, transaction_id? }
create function public.add_debt_event(p_event jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p_event ->> 'id')::uuid;
  v_type text := p_event ->> 'type';
  v_amount bigint := (p_event ->> 'amount')::bigint;
  v_wallet uuid := (p_event ->> 'wallet_id')::uuid;
  v_tx uuid := (p_event ->> 'transaction_id')::uuid;
  v_debt public.debts;
  v_existing public.debt_events;
  v_settled numeric;
begin
  if v_id is null then
    raise exception 'event id is required' using errcode = '22023';
  end if;
  select * into v_debt from public.debts
  where id = (p_event ->> 'debt_id')::uuid and user_id = v_uid and deleted_at is null
  for update;
  if not found then
    raise exception 'debt not found' using errcode = '23503';
  end if;
  select * into v_existing from public.debt_events where id = v_id;
  if found then
    if v_existing.user_id <> v_uid or v_existing.debt_id <> v_debt.id or v_existing.type <> v_type
       or v_existing.amount is distinct from v_amount then
      raise exception 'event id reused with a different payload' using errcode = 'PT409';
    end if;
    return v_id;
  end if;
  if v_type in ('payment', 'forgiveness') then
    select coalesce(sum(amount), 0) into v_settled from public.debt_events
    where debt_id = v_debt.id and type in ('payment', 'forgiveness');
    if v_settled + v_amount > v_debt.principal then
      raise exception 'repayments exceed the principal' using errcode = '22023';
    end if;
  end if;
  if v_wallet is not null and v_type <> 'payment' then
    raise exception 'only a payment moves money' using errcode = '22023';
  end if;

  if v_wallet is not null then
    perform public._post_transaction(
      jsonb_build_object('id', v_tx, 'debt_id', v_debt.id, 'occurred_on', p_event ->> 'occurred_on',
                         'kind', case v_debt.direction when 'lent' then 'repayment_in' else 'repayment_out' end),
      jsonb_build_array(
        jsonb_build_object('account_type', 'wallet', 'wallet_id', v_wallet, 'currency', v_debt.currency,
          'amount', (case v_debt.direction when 'lent' then v_amount else -v_amount end)::text),
        jsonb_build_object('account_type', 'counterparty', 'counterparty_id', v_debt.counterparty_id, 'currency', v_debt.currency,
          'amount', (case v_debt.direction when 'lent' then -v_amount else v_amount end)::text)
      ), null);
  else
    v_tx := null;
  end if;
  insert into public.debt_events (id, debt_id, user_id, type, occurred_on, amount, new_due_on, transaction_id)
  values (v_id, v_debt.id, v_uid, v_type, (p_event ->> 'occurred_on')::date, v_amount, (p_event ->> 'new_due_on')::date, v_tx);
  return v_id;
end $$;

-- Hareketi geri al: bağlı para hareketi ters kayıtla sıfırlanır. Tekrarı zararsızdır.
create function public.remove_debt_event(p_event_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_event public.debt_events;
begin
  delete from public.debt_events where id = p_event_id and user_id = v_uid returning * into v_event;
  if found and v_event.transaction_id is not null then
    perform public._reverse_transaction(v_uid, v_event.transaction_id);
  end if;
end $$;

-- Borcu sil: borca bağlı bütün para hareketleri ters kayıtla sıfırlanır.
create function public.delete_debt(p_debt_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_tx uuid;
begin
  update public.debts set deleted_at = now() where id = p_debt_id and user_id = v_uid and deleted_at is null;
  if not found then
    if exists (select 1 from public.debts where id = p_debt_id and user_id = v_uid) then
      return;
    end if;
    raise exception 'debt not found' using errcode = '23503';
  end if;
  for v_tx in select id from public.transactions where user_id = v_uid and debt_id = p_debt_id and reverses_id is null loop
    perform public._reverse_transaction(v_uid, v_tx);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Hedefler
-- -----------------------------------------------------------------------------

-- Birikmiş para varken hedefin cüzdanı ve para birimi değişmez: ayrılan tutar
-- hangi cüzdanda durduğunu kaybeder.
create function public.trg_goal_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.wallet_id is distinct from old.wallet_id or new.currency is distinct from old.currency)
     and (select coalesce(sum(amount), 0) from public.goal_contributions where goal_id = old.id) <> 0 then
    raise exception 'a funded goal keeps its wallet and currency' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger goals_guard before update of wallet_id, currency on public.goals
for each row execute function public.trg_goal_guard();

-- p: { id, goal_id, amount (işaretli), occurred_on, note?, other_wallet_id?, transaction_id? }
-- other_wallet_id verilirse para gerçekten taşınır: katkıda oradan hedefin
-- cüzdanına, çekimde hedefin cüzdanından oraya. Verilmezse yalnızca ayrılır.
create function public.add_goal_contribution(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p ->> 'id')::uuid;
  v_amount bigint := (p ->> 'amount')::bigint;
  v_other uuid := (p ->> 'other_wallet_id')::uuid;
  v_tx uuid := (p ->> 'transaction_id')::uuid;
  v_goal public.goals;
  v_existing public.goal_contributions;
begin
  if v_id is null or v_amount is null or v_amount = 0 then
    raise exception 'a contribution needs an id and a non-zero amount' using errcode = '22023';
  end if;
  select * into v_goal from public.goals
  where id = (p ->> 'goal_id')::uuid and user_id = v_uid and deleted_at is null
  for update;
  if not found then
    raise exception 'goal not found' using errcode = '23503';
  end if;
  if v_goal.wallet_id is null then
    raise exception 'choose the wallet of the goal first' using errcode = '22023';
  end if;
  select * into v_existing from public.goal_contributions where id = v_id;
  if found then
    if v_existing.user_id <> v_uid or v_existing.goal_id <> v_goal.id or v_existing.amount <> v_amount then
      raise exception 'contribution id reused with a different payload' using errcode = 'PT409';
    end if;
    return v_id;
  end if;
  if (select coalesce(sum(amount), 0) from public.goal_contributions where goal_id = v_goal.id) + v_amount < 0 then
    raise exception 'withdrawals exceed the saved amount' using errcode = '22023';
  end if;
  if v_other is not null then
    perform public._post_transaction(
      jsonb_build_object('id', v_tx, 'kind', 'transfer', 'occurred_on', p ->> 'occurred_on', 'description', v_goal.name),
      jsonb_build_array(
        jsonb_build_object('account_type', 'wallet', 'wallet_id', v_goal.wallet_id, 'amount', v_amount::text, 'currency', v_goal.currency),
        jsonb_build_object('account_type', 'wallet', 'wallet_id', v_other, 'amount', (-v_amount)::text, 'currency', v_goal.currency)
      ), null);
  else
    v_tx := null;
  end if;
  insert into public.goal_contributions (id, goal_id, user_id, amount, occurred_on, note, transaction_id)
  values (v_id, v_goal.id, v_uid, v_amount, (p ->> 'occurred_on')::date, nullif(btrim(p ->> 'note'), ''), v_tx);
  return v_id;
end $$;

create function public.remove_goal_contribution(p_contribution_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_row public.goal_contributions;
begin
  delete from public.goal_contributions where id = p_contribution_id and user_id = v_uid returning * into v_row;
  if not found then
    return;
  end if;
  if (select coalesce(sum(amount), 0) from public.goal_contributions where goal_id = v_row.goal_id) < 0 then
    raise exception 'withdrawals exceed the saved amount' using errcode = '22023';
  end if;
  if v_row.transaction_id is not null then
    perform public._reverse_transaction(v_uid, v_row.transaction_id);
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Taksitli kart alışverişleri (dönem öncesi alışverişin süren taksitleri)
-- -----------------------------------------------------------------------------

create function public.open_installments(p_from date)
returns table (transaction_id uuid, occurred_on date, wallet_id uuid, category_id uuid, currency text, amount text,
               installment_count smallint, installment_first_due date, description text)
language sql stable set search_path = '' as $$
  select t.id, t.occurred_on, w.wallet_id, c.category_id, c.currency::text, c.amount::text,
         t.installment_count, t.installment_first_due, t.description
  from public.transactions t
  join public.transaction_entries c on c.transaction_id = t.id and c.account_type = 'category'
  join public.transaction_entries w on w.transaction_id = t.id and w.account_type = 'wallet'
  where t.user_id = auth.uid() and t.installment_count is not null and t.reverses_id is null
    and not exists (select 1 from public.transactions r where r.reverses_id = t.id)
    and (t.installment_first_due + make_interval(months => t.installment_count))::date >= p_from
  order by t.occurred_on, t.id
$$;

-- -----------------------------------------------------------------------------
-- 6. Gruplar: yönetim
-- -----------------------------------------------------------------------------

-- Daveti kabul etmeden önce hangi gruba girileceği görünür. Geçersiz bağlantı
-- kabul ile aynı hatayı verir (ipucu yok).
create function public.preview_group_invite(p_token text)
returns table (group_id uuid, group_name text, group_kind text, currency text, member_count int, already_member boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_group uuid;
begin
  if p_token ~ '^[0-9a-f]{64}$' then
    select i.group_id into v_group from public.group_invites i
    where i.token_hash = sha256(convert_to(p_token, 'UTF8')) and i.revoked_at is null
      and i.expires_at > now() and i.use_count < i.max_uses;
  end if;
  if v_group is null then
    raise exception 'invite is invalid or expired' using errcode = '22023';
  end if;
  return query
    select g.id, g.name, g.kind, g.currency::text,
           (select count(*)::int from public.group_members m where m.group_id = g.id and m.left_at is null),
           exists (select 1 from public.group_members m where m.group_id = g.id and m.user_id = v_uid and m.left_at is null)
    from public.groups g where g.id = v_group;
end $$;

create function public.remove_group_member(p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.group_members;
begin
  perform public.require_user();
  select * into v_member from public.group_members where id = p_member_id for update;
  if not found or not public.is_group_admin(v_member.group_id) then
    raise exception 'only group admins can remove members' using errcode = '42501';
  end if;
  if v_member.left_at is not null then
    return;
  end if;
  if v_member.role = 'owner' or v_member.user_id = auth.uid() then
    raise exception 'the owner cannot be removed; transfer ownership or leave' using errcode = '22023';
  end if;
  if coalesce((select b.balance from public.group_balances(v_member.group_id) b where b.member_id = p_member_id), 0) <> 0
     or exists (select 1 from public.group_settlements s
                where s.status = 'pending' and p_member_id in (s.from_member, s.to_member)) then
    raise exception 'settle the balance before removing the member' using errcode = 'PT409';
  end if;
  update public.group_members set left_at = now() where id = p_member_id;
  perform public.log_group_event(v_member.group_id, 'member', p_member_id, 'leave', jsonb_build_object('removed', true));
end $$;

create function public.transfer_group_ownership(p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_to public.group_members;
  v_from uuid;
begin
  select * into v_to from public.group_members where id = p_member_id for update;
  select id into v_from from public.group_members
  where group_id = v_to.group_id and user_id = v_uid and role = 'owner' and left_at is null for update;
  if v_from is null then
    raise exception 'only the owner can transfer ownership' using errcode = '42501';
  end if;
  if v_to.left_at is not null or v_to.user_id is null or v_to.id = v_from then
    raise exception 'ownership goes to another active member with an account' using errcode = '22023';
  end if;
  update public.group_members set role = 'admin' where id = v_from;
  update public.group_members set role = 'owner' where id = v_to.id;
  perform public.log_group_event(v_to.group_id, 'member', v_to.id, 'update', jsonb_build_object('role', 'owner'));
end $$;

-- Kaydı oluşturan kişi, yanıtlanmamış ödeşmeyi geri çeker.
create function public.withdraw_settlement(p_settlement_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_s public.group_settlements;
begin
  select * into v_s from public.group_settlements where id = p_settlement_id for update;
  if not found or v_s.created_by is distinct from v_uid or not public.is_group_member(v_s.group_id) then
    raise exception 'only the person who recorded it can withdraw' using errcode = '42501';
  end if;
  if v_s.status <> 'pending' then
    raise exception 'settlement was already answered' using errcode = 'PT409';
  end if;
  update public.group_settlements set status = 'rejected', responded_by = v_uid, responded_at = now() where id = p_settlement_id;
  perform public.log_group_event(v_s.group_id, 'settlement', p_settlement_id, 'delete', null);
end $$;

-- -----------------------------------------------------------------------------
-- 7. Grup → kişisel defter (yalnızca kullanıcının kendi isteğiyle)
-- -----------------------------------------------------------------------------

-- Tutarları istemci göndermez: sunucu giderdeki kendi payını ve ödediğini okur.
-- Gider değiştiyse yeniden çağrılır; eski kişisel kayıt ters kayıtla sıfırlanır.
create function public.book_group_share(p_expense_id uuid, p_tx_id uuid, p_wallet_id uuid, p_category_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_e public.group_expenses;
  v_me uuid;
  v_share bigint;
  v_paid bigint;
  v_old uuid;
  v_entries jsonb := '[]'::jsonb;
begin
  if p_tx_id is null then
    raise exception 'transaction id is required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('gshare:' || v_uid::text || ':' || p_expense_id::text, 0));
  select * into v_e from public.group_expenses where id = p_expense_id for share;
  v_me := public.my_member_id(v_e.group_id);
  if v_me is null then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if exists (select 1 from public.transactions where id = p_tx_id and user_id = v_uid and group_expense_id = p_expense_id) then
    return p_tx_id;
  end if;
  if v_e.deleted_at is not null then
    raise exception 'expense was deleted' using errcode = 'PT409';
  end if;
  select coalesce(sum(amount), 0) into v_share from public.group_expense_shares where expense_id = p_expense_id and member_id = v_me;
  select coalesce(sum(amount), 0) into v_paid from public.group_expense_payers where expense_id = p_expense_id and member_id = v_me;
  if v_share = 0 and v_paid = 0 then
    raise exception 'you are not part of this expense' using errcode = '22023';
  end if;
  if v_paid > 0 and p_wallet_id is null then
    raise exception 'choose the wallet you paid from' using errcode = '22023';
  end if;
  if v_paid > 0 and exists (select 1 from public.wallets where id = p_wallet_id and user_id = v_uid and currency <> v_e.currency) then
    raise exception 'the wallet uses another currency' using errcode = '22023';
  end if;

  for v_old in
    select t.id from public.transactions t
    where t.user_id = v_uid and t.group_expense_id = p_expense_id and t.reverses_id is null
  loop
    perform public._reverse_transaction(v_uid, v_old);
  end loop;

  if v_share > 0 then
    v_entries := v_entries || jsonb_build_object('account_type', 'category', 'category_id', p_category_id, 'amount', v_share::text, 'currency', v_e.currency::text);
  end if;
  if v_paid > 0 then
    v_entries := v_entries || jsonb_build_object('account_type', 'wallet', 'wallet_id', p_wallet_id, 'amount', (-v_paid)::text, 'currency', v_e.currency::text);
  end if;
  if v_paid <> v_share then
    v_entries := v_entries || jsonb_build_object('account_type', 'group', 'group_id', v_e.group_id, 'amount', (v_paid - v_share)::text, 'currency', v_e.currency::text);
  end if;
  perform public._post_transaction(
    jsonb_build_object('id', p_tx_id, 'kind', 'group_share', 'occurred_on', v_e.occurred_on,
                       'description', v_e.description, 'group_expense_id', p_expense_id),
    v_entries, null);
  return p_tx_id;
end $$;

create function public.unbook_group_share(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_old uuid;
begin
  for v_old in
    select t.id from public.transactions t
    where t.user_id = v_uid and t.group_expense_id = p_expense_id and t.reverses_id is null
  loop
    perform public._reverse_transaction(v_uid, v_old);
  end loop;
end $$;

create function public.book_group_settlement(p_settlement_id uuid, p_tx_id uuid, p_wallet_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_s public.group_settlements;
  v_me uuid;
  v_currency text;
  v_sign int;
begin
  if p_tx_id is null or p_wallet_id is null then
    raise exception 'transaction id and wallet are required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('gsettle:' || v_uid::text || ':' || p_settlement_id::text, 0));
  select * into v_s from public.group_settlements where id = p_settlement_id;
  v_me := public.my_member_id(v_s.group_id);
  if v_me is null or v_me not in (v_s.from_member, v_s.to_member) then
    raise exception 'only the parties can book a settlement' using errcode = '42501';
  end if;
  if v_s.status <> 'confirmed' then
    raise exception 'only a confirmed settlement is booked' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.transactions where id = p_tx_id and user_id = v_uid and group_settlement_id = p_settlement_id) then
    return p_tx_id;
  end if;
  if exists (
    select 1 from public.transactions t where t.user_id = v_uid and t.group_settlement_id = p_settlement_id and t.reverses_id is null
      and not exists (select 1 from public.transactions r where r.reverses_id = t.id)
  ) then
    raise exception 'settlement is already booked' using errcode = 'PT409';
  end if;
  select currency into v_currency from public.groups where id = v_s.group_id;
  if exists (select 1 from public.wallets where id = p_wallet_id and user_id = v_uid and currency <> v_currency) then
    raise exception 'the wallet uses another currency' using errcode = '22023';
  end if;
  v_sign := case when v_me = v_s.from_member then 1 else -1 end;
  perform public._post_transaction(
    jsonb_build_object('id', p_tx_id, 'kind', 'group_settlement', 'occurred_on', v_s.occurred_on, 'group_settlement_id', p_settlement_id),
    jsonb_build_array(
      jsonb_build_object('account_type', 'group', 'group_id', v_s.group_id, 'amount', (v_sign * v_s.amount)::text, 'currency', v_currency),
      jsonb_build_object('account_type', 'wallet', 'wallet_id', p_wallet_id, 'amount', (-v_sign * v_s.amount)::text, 'currency', v_currency)
    ), null);
  return p_tx_id;
end $$;

-- Kullanıcının bu gruptan kendi defterine yazdığı geçerli kayıtlar (yalnızca kendisi görür).
create function public.my_group_bookings(p_group_id uuid)
returns table (transaction_id uuid, expense_id uuid, settlement_id uuid, wallet_id uuid, category_id uuid, share text, paid text)
language sql stable set search_path = '' as $$
  select t.id, t.group_expense_id, t.group_settlement_id,
         (select e.wallet_id from public.transaction_entries e where e.transaction_id = t.id and e.account_type = 'wallet'),
         (select e.category_id from public.transaction_entries e where e.transaction_id = t.id and e.account_type = 'category'),
         coalesce((select e.amount from public.transaction_entries e where e.transaction_id = t.id and e.account_type = 'category'), 0)::text,
         coalesce((select -e.amount from public.transaction_entries e where e.transaction_id = t.id and e.account_type = 'wallet'), 0)::text
  from public.transactions t
  left join public.group_expenses x on x.id = t.group_expense_id
  left join public.group_settlements s on s.id = t.group_settlement_id
  where t.user_id = auth.uid() and coalesce(x.group_id, s.group_id) = p_group_id and t.reverses_id is null
    and not exists (select 1 from public.transactions r where r.reverses_id = t.id)
$$;

-- -----------------------------------------------------------------------------
-- 8. Kötüye kullanım sınırları (kullanıcı başına). Kodlar PostgREST'te HTTP 429.
-- -----------------------------------------------------------------------------

create function public.trg_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then
    return new; -- sunucu içi işler (migration, bakım)
  end if;
  execute format('select count(*) from public.%I where created_by = $1 and created_at > now() - $2::interval', tg_table_name)
    into v_count using v_uid, tg_argv[1];
  if v_count >= tg_argv[0]::int then
    raise exception 'too many requests' using errcode = 'PT429';
  end if;
  return new;
end $$;

create trigger groups_rate_limit before insert on public.groups
  for each row execute function public.trg_rate_limit('20', '1 day');
create trigger group_invites_rate_limit before insert on public.group_invites
  for each row execute function public.trg_rate_limit('20', '1 hour');
create trigger group_expenses_rate_limit before insert on public.group_expenses
  for each row execute function public.trg_rate_limit('200', '1 hour');
create trigger group_settlements_rate_limit before insert on public.group_settlements
  for each row execute function public.trg_rate_limit('60', '1 hour');

create function public.trg_group_size() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.groups where id = new.group_id for update;
  if (select count(*) from public.group_members where group_id = new.group_id and left_at is null) >= 50 then
    raise exception 'a group has at most 50 members' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger group_members_size before insert on public.group_members
  for each row execute function public.trg_group_size();

-- -----------------------------------------------------------------------------
-- 9. Yasal metinler: hangi sürüm ne zaman kabul edildi / okundu
-- -----------------------------------------------------------------------------

create table public.legal_acceptances (
  user_id uuid not null references public.profiles (id) on delete cascade,
  document text not null check (document in ('terms', 'privacy_notice')),
  version text not null check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  accepted_at timestamptz not null default now(),
  primary key (user_id, document, version)
);
alter table public.legal_acceptances enable row level security;
revoke all on public.legal_acceptances from anon, authenticated;
create policy legal_acceptances_own_read on public.legal_acceptances for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.legal_acceptances to authenticated;

-- Kayıt ekranındaki onaylar kullanıcı üst verisiyle gelir; zaman damgası sunucunundur.
-- Tetikleyiciler ada göre sırayla çalışır: profil önce oluşur (…_created < …_legal).
create function public.handle_new_user_legal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.legal_acceptances (user_id, document, version)
  select new.id, d.document, d.version
  from (values ('terms', new.raw_user_meta_data ->> 'terms_version'),
               ('privacy_notice', new.raw_user_meta_data ->> 'privacy_notice_version')) as d(document, version)
  where d.version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$';
  return new;
end $$;
create trigger on_auth_user_legal after insert on auth.users
  for each row execute function public.handle_new_user_legal();

-- -----------------------------------------------------------------------------
-- 10. Verilerimi indir (KVKK m.11 başvurusunu beklemeden, uygulama içinden)
-- -----------------------------------------------------------------------------

-- SECURITY INVOKER: RLS dışına çıkamaz. Diğer grup üyelerinin adları ve payları yazılmaz.
create function public.export_my_data() returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_out jsonb := jsonb_build_object('format', 'tempo-export-1', 'exported_at', now());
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

-- -----------------------------------------------------------------------------
-- 11. Hesabımı sil
-- -----------------------------------------------------------------------------

-- Yalnızca son 10 dakika içinde parolayla kanıtlanmış oturumda çalışır: açık
-- kalmış bir telefon hesabı silemez. Kişisel veriler silinir; başkalarının ortak
-- hesabı bozulmasın diye grup payları adsızlaştırılmış üyede kalır.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_proof bigint;
  r record;
  v_heir uuid;
begin
  select max((a ->> 'timestamp')::bigint) into v_proof
  from jsonb_array_elements(coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr', '[]'::jsonb)) a
  where a ->> 'method' = 'password';
  if v_proof is null or to_timestamp(v_proof) < now() - interval '10 minutes' then
    raise exception 'recent sign-in required' using errcode = 'PT403';
  end if;

  -- Defter bağları önce: işlemlere başvuran satırlar, sonra işlemler (kalemler kaskatla).
  delete from public.goal_contributions where user_id = v_uid;
  delete from public.debt_events where user_id = v_uid;
  delete from public.commitment_instances where user_id = v_uid;
  delete from public.transactions where user_id = v_uid;

  for r in select m.id, m.group_id, m.role, m.left_at from public.group_members m where m.user_id = v_uid loop
    -- Etkin başka hesaplı üye yoksa grup kimseye görünmez: silinir (yer tutucu adlarıyla birlikte).
    if not exists (select 1 from public.group_members o where o.group_id = r.group_id and o.id <> r.id
                     and o.user_id is not null and o.user_id <> v_uid and o.left_at is null) then
      -- Eski üyelerin kendi defterindeki kayıtlar gruba başvuruyorsa kabuk kalır, içeriği silinir.
      if exists (select 1 from public.transaction_entries e where e.group_id = r.group_id) then
        delete from public.audit_events where group_id = r.group_id;
        delete from public.group_invites where group_id = r.group_id;
        update public.group_expenses set description = '—' where group_id = r.group_id;
        update public.group_settlements set note = null where group_id = r.group_id;
        update public.group_members set display_name = '—' where group_id = r.group_id;
        update public.groups set name = '—', description = null, archived_at = coalesce(archived_at, now()) where id = r.group_id;
      else
        delete from public.groups where id = r.group_id;
      end if;
      continue;
    end if;
    if r.role = 'owner' and r.left_at is null then
      select o.id into v_heir from public.group_members o
      where o.group_id = r.group_id and o.id <> r.id and o.user_id is not null and o.left_at is null
      order by (o.role = 'owner') desc, (o.role = 'admin') desc, o.joined_at, o.id limit 1;
      update public.group_members set role = 'owner' where id = v_heir;
    end if;
    update public.group_members
    set display_name = 'Eski üye', role = 'member', personal_budget = null, left_at = coalesce(left_at, now())
    where id = r.id;
    update public.audit_events set snapshot = null where group_id = r.group_id and entity = 'member' and entity_id = r.id;
    update public.group_invites set revoked_at = coalesce(revoked_at, now()) where group_id = r.group_id and created_by = v_uid;
  end loop;

  -- Profil, cüzdan, kategori, plan, hedef, borç ve onay kayıtları kaskatla silinir.
  delete from auth.users where id = v_uid;
end $$;

-- -----------------------------------------------------------------------------
-- 12. Yetkiler
-- -----------------------------------------------------------------------------

revoke execute on function
  public._reverse_transaction(uuid, uuid),
  public._correct_transaction(uuid, uuid, jsonb, jsonb),
  public.trg_goal_guard(), public.trg_rate_limit(), public.trg_group_size(), public.handle_new_user_legal()
  from public, anon, authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'correct_transaction(uuid, uuid, jsonb, jsonb)', 'create_debt(jsonb)', 'add_debt_event(jsonb)', 'remove_debt_event(uuid)',
    'delete_debt(uuid)', 'add_goal_contribution(jsonb)', 'remove_goal_contribution(uuid)', 'open_installments(date)',
    'preview_group_invite(text)', 'remove_group_member(uuid)', 'transfer_group_ownership(uuid)', 'withdraw_settlement(uuid)',
    'book_group_share(uuid, uuid, uuid, uuid)', 'unbook_group_share(uuid)', 'book_group_settlement(uuid, uuid, uuid)',
    'my_group_bookings(uuid)', 'export_my_data()', 'delete_my_account()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Üyenin gruba ayırdığı kişisel bütçe kişiseldir: tablo düzeyindeki okuma yetkisi
-- onu bütün üyelere gösteriyordu. Uygulama bu alanı kullanmadığı için kapatılır.
revoke select on public.group_members from authenticated;
grant select (id, group_id, user_id, display_name, role, joined_at, left_at) on public.group_members to authenticated;
revoke update (personal_budget) on public.group_members from authenticated;
