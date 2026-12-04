-- =============================================================================
-- Tempo — Faz 3: kişisel finans (yalnızca ileriye dönük)
--
-- Önceki migration dosyaları değiştirilmez. Bu dosya:
--   1. Tutarları güvenli tamsayı aralığına sınırlar (istemci JSON'da kayıpsız).
--   2. Defter kaydını türe göre anlamsal olarak doğrular (dengeli ama anlamsız
--      kayıtlar artık reddedilir): hesap türleri, işaretler, kategori türü,
--      arşivli cüzdan/kategori, para birimi tutarlılığı, tarih aralığı.
--   3. Düzeltmeyi tek atomik, idempotent RPC yapar: ters kayıt + yenisi.
--      Ters kayıt aslıyla aynı tarihi taşır (düzeltme asıl dönemde netleşir).
--   4. Elle girilen kurla farklı para birimli transferi kaydeder; kur kaydı
--      (yön, kur, zaman, kaynak) ve raporlama tutarı sonradan değişmez.
--      SQL'de ters yön dönüşümü motorla eşleşir (ADR-029).
--   5. Planlanan gelir/taahhüt örneği ile gerçek kaydı bağlar (çift sayım yok).
--   6. Cüzdan oluşturmayı açılış bakiyesiyle atomik yapar; para birimi ve borç
--      türü kayıt varken değişmez.
--   7. Okuma RPC'leri tutarları metin olarak döndürür (bigint toplamları JSON
--      sayısında kayıp yaşamaz); geçmiş sabit sıralı imleçle sayfalanır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Güvenli tamsayı aralığı (±9007199254740991 = Number.MAX_SAFE_INTEGER)
-- -----------------------------------------------------------------------------

alter table public.transaction_entries
  add constraint transaction_entries_amount_safe check (amount between -9007199254740991 and 9007199254740991);
alter table public.wallets
  add constraint wallets_credit_limit_safe check (credit_limit <= 9007199254740991),
  add constraint wallets_card_days_paired check ((statement_day is null) = (payment_due_day is null));
alter table public.income_sources add constraint income_sources_amount_safe check (amount <= 9007199254740991);
alter table public.commitments add constraint commitments_amount_safe check (amount <= 9007199254740991);
alter table public.commitment_instances add constraint commitment_instances_amount_safe check (amount <= 9007199254740991);

-- -----------------------------------------------------------------------------
-- 2. Yeni işlem alanları: plan bağı, düzeltme bağı, kur kaydı, raporlama tutarı
-- -----------------------------------------------------------------------------

alter table public.transactions
  add column planned_on date,
  add column replaces_id uuid,
  add column fx_base char(3),
  add column fx_quote char(3),
  add column fx_rate numeric(24, 12),
  add column fx_observed_at timestamptz,
  add column fx_source text,
  add column fx_source_label text,
  add column reporting_currency char(3),
  add column reporting_amount bigint;

alter table public.transactions
  add constraint transactions_replaces_fk foreign key (replaces_id, user_id) references public.transactions (id, user_id),
  add constraint transactions_replaces_not_self check (replaces_id is distinct from id),
  add constraint transactions_planned_link check (planned_on is null or commitment_id is not null or income_source_id is not null),
  add constraint transactions_single_plan_link check (commitment_id is null or income_source_id is null),
  add constraint transactions_fx_complete check (
    (fx_base is null and fx_quote is null and fx_rate is null and fx_observed_at is null and fx_source is null and fx_source_label is null)
    or (fx_base is not null and fx_quote is not null and fx_base <> fx_quote and fx_rate > 0
        and fx_observed_at is not null and fx_source = 'manual')
  ),
  add constraint transactions_fx_label check (char_length(fx_source_label) <= 80),
  add constraint transactions_reporting_pair check ((reporting_currency is null) = (reporting_amount is null)),
  add constraint transactions_reporting_safe check (reporting_amount between -9007199254740991 and 9007199254740991);

-- Bir işlem en çok bir kez yenisiyle değiştirilir (ters kayıt zaten tektir).
create unique index transactions_one_replacement on public.transactions (replaces_id) where replaces_id is not null;
-- Geçmiş: (tarih, oluşturulma, kimlik) sabit sıralı imleç.
create index transactions_history_p3 on public.transactions (user_id, occurred_on desc, created_at desc, id desc);
create index transaction_entries_wallet_p3 on public.transaction_entries (wallet_id) where wallet_id is not null;
create index transaction_entries_category_p3 on public.transaction_entries (category_id) where category_id is not null;
create index transactions_plan_link_p3 on public.transactions (user_id, coalesce(commitment_id, income_source_id), planned_on)
  where planned_on is not null;

-- Kaydedilmiş alanlar değişmez: kur kaydı, raporlama tutarı, tarih, tür, bağlar.
-- (authenticated zaten yalnızca description/tags güncelleyebilir; bu tetikleyici
-- SECURITY DEFINER yolları için de aynı kuralı uygular.)
create function public.trg_transactions_booked_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id, new.user_id, new.kind, new.occurred_on, new.occurred_time, new.reverses_id, new.replaces_id, new.planned_on,
      new.commitment_id, new.income_source_id, new.fx_base, new.fx_quote, new.fx_rate, new.fx_observed_at, new.fx_source,
      new.fx_source_label, new.reporting_currency, new.reporting_amount, new.request_hash, new.idempotency_key)
     is distinct from
     (old.id, old.user_id, old.kind, old.occurred_on, old.occurred_time, old.reverses_id, old.replaces_id, old.planned_on,
      old.commitment_id, old.income_source_id, old.fx_base, old.fx_quote, old.fx_rate, old.fx_observed_at, old.fx_source,
      old.fx_source_label, old.reporting_currency, old.reporting_amount, old.request_hash, old.idempotency_key) then
    raise exception 'booked transaction fields are immutable; post a correction instead' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger transactions_booked_immutable before update on public.transactions
for each row execute function public.trg_transactions_booked_immutable();

-- -----------------------------------------------------------------------------
-- 3. Cüzdan ve kategori korumaları
-- -----------------------------------------------------------------------------

-- Kayıt varken para birimi ve borç/varlık türü değişmez (geçmişin anlamı bozulur).
create function public.trg_wallet_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.currency is distinct from old.currency
      or (new.kind is distinct from old.kind and 'credit_card' in (new.kind, old.kind)))
     and exists (select 1 from public.transaction_entries e where e.wallet_id = old.id) then
    raise exception 'wallet currency and liability kind cannot change once it has entries' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger wallets_guard before update of currency, kind on public.wallets
for each row execute function public.trg_wallet_guard();

-- Sistem kategorileri silinmez (çeviri anahtarı kararlı kalır; arşivlenebilir).
-- Kullanılmış kategori zaten yabancı anahtarla silinemez. Kayıt varken
-- gelir/gider türü değişmez.
create function public.trg_category_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- Hesap silinirken (profil kaskadı) sistem kategorileri de gider.
    if old.system_key is not null and exists (select 1 from public.profiles p where p.id = old.user_id) then
      raise exception 'system categories can be archived, not deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.kind is distinct from old.kind
     and exists (select 1 from public.transaction_entries e where e.category_id = old.id) then
    raise exception 'category kind cannot change once it has entries' using errcode = '22023';
  end if;
  return new;
end $$;

create trigger categories_guard before update of kind or delete on public.categories
for each row execute function public.trg_category_guard();

-- -----------------------------------------------------------------------------
-- 4. Kur: iki yönlü dönüşüm (motor convertWithSnapshot ile aynı sonuç)
-- -----------------------------------------------------------------------------

-- 1 p_base = p_rate p_quote. Ters yön yuvarlanmış ters kur üretmez: tek bölme,
-- tek yuvarlama (half-even).
create function public.convert_with_rate(
  p_amount bigint, p_from text, p_to text, p_base text, p_quote text, p_rate numeric
) returns bigint
language plpgsql stable set search_path = '' as $$
declare
  v_result numeric;
begin
  if p_from = p_base and p_to = p_quote then
    return public.convert_minor(p_amount, p_from, p_to, p_rate);
  end if;
  if not (p_from = p_quote and p_to = p_base) then
    raise exception 'rate %/% cannot convert % to %', p_base, p_quote, p_from, p_to using errcode = '22023';
  end if;
  if p_rate is null or p_rate <= 0 then
    raise exception 'a positive rate is required' using errcode = '22023';
  end if;
  if round(p_rate, 12) <> p_rate then
    raise exception 'rate has more than 12 decimals' using errcode = '22023';
  end if;
  v_result := public.div_round_half_even(
    p_amount::numeric * public.pow10(12) * public.pow10(public.currency_minor_digits(p_to)),
    (p_rate * public.pow10(12)) * public.pow10(public.currency_minor_digits(p_from))
  );
  if abs(v_result) > 9007199254740991 then
    raise exception 'converted amount exceeds the safe integer range' using errcode = '22003';
  end if;
  return v_result::bigint;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Türe göre anlamsal doğrulama (ters kayıtlar hariç: onlar aslının aynası)
-- -----------------------------------------------------------------------------

create function public._validate_posting(p_uid uuid, p_tx jsonb, p_entries jsonb) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_kind text := p_tx ->> 'kind';
  v_date date := (p_tx ->> 'occurred_on')::date;
  v_today date;
  v_n int;
  v_wallets int; v_w_pos int; v_w_neg int;
  v_cats int; v_c_pos int; v_c_neg int;
  v_cps int; v_cp_pos int; v_cp_neg int;
  v_groups int; v_equity int; v_fx int;
  v_currencies int;
  v_shape boolean;
  v_wallet_ids uuid[];
  v_missing int;
  v_from_cur text; v_to_cur text; v_from_amt bigint; v_to_amt bigint;
  v_has_fx boolean := (p_tx ->> 'fx_rate') is not null or (p_tx ->> 'fx_base') is not null;
  v_plan_currency text;
  v_plan_kind text;
begin
  if jsonb_array_length(p_entries) not between 2 and 4 then
    raise exception 'a transaction has two to four entries' using errcode = '22023';
  end if;
  -- Tutarlar küçük birimde, sıfırdan farklı tamsayı (metin ya da JSON sayısı).
  if exists (select 1 from jsonb_array_elements(p_entries) e where coalesce(e ->> 'amount', '') !~ '^-?[1-9][0-9]{0,15}$') then
    raise exception 'amounts must be non-zero integers in minor units' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_entries) e
    where (e ->> 'amount')::numeric not between -9007199254740991 and 9007199254740991
  ) then
    raise exception 'amount exceeds the safe integer range' using errcode = '22003';
  end if;

  -- Tarih: 1990'dan kullanıcının yerel bugününe (+1 gün saat kayması payı).
  select (now() at time zone p.timezone)::date into v_today from public.profiles p where p.id = p_uid;
  if v_date is null or v_date < date '1990-01-01' or v_date > coalesce(v_today, current_date) + 1 then
    raise exception 'occurred_on is outside the allowed range' using errcode = '22023';
  end if;

  select count(*),
         count(*) filter (where t = 'wallet'), count(*) filter (where t = 'wallet' and a > 0), count(*) filter (where t = 'wallet' and a < 0),
         count(*) filter (where t = 'category'), count(*) filter (where t = 'category' and a > 0), count(*) filter (where t = 'category' and a < 0),
         count(*) filter (where t = 'counterparty'), count(*) filter (where t = 'counterparty' and a > 0), count(*) filter (where t = 'counterparty' and a < 0),
         count(*) filter (where t = 'group'), count(*) filter (where t = 'equity'), count(*) filter (where t = 'fx'),
         count(distinct c)
    into v_n, v_wallets, v_w_pos, v_w_neg, v_cats, v_c_pos, v_c_neg, v_cps, v_cp_pos, v_cp_neg, v_groups, v_equity, v_fx, v_currencies
  from (select e ->> 'account_type' as t, (e ->> 'amount')::bigint as a, e ->> 'currency' as c from jsonb_array_elements(p_entries) e) s;

  v_shape := case v_kind
    when 'income' then v_n = 2 and v_w_pos = 1 and v_c_neg = 1
    when 'expense' then v_n = 2 and v_w_neg = 1 and v_c_pos = 1
    when 'refund' then v_n = 2 and v_w_pos = 1 and v_c_neg = 1
    when 'transfer' then (v_n = 2 and v_w_pos = 1 and v_w_neg = 1) or (v_n = 4 and v_w_pos = 1 and v_w_neg = 1 and v_fx = 2)
    when 'opening_balance' then v_n = 2 and v_wallets = 1 and v_equity = 1
    when 'adjustment' then v_n = 2 and v_wallets = 1 and v_equity = 1
    when 'lend' then v_n = 2 and v_w_neg = 1 and v_cp_pos = 1
    when 'repayment_out' then v_n = 2 and v_w_neg = 1 and v_cp_pos = 1
    when 'borrow' then v_n = 2 and v_w_pos = 1 and v_cp_neg = 1
    when 'repayment_in' then v_n = 2 and v_w_pos = 1 and v_cp_neg = 1
    -- Grup kayıtları Faz 4 akışlarında (save_group_expense) ayrıca doğrulanır.
    when 'group_share' then v_equity = 0 and v_fx = 0 and v_cps = 0 and v_c_neg = 0
    when 'group_settlement' then v_n = 2 and v_wallets = 1 and v_groups = 1
    else false
  end;
  if not coalesce(v_shape, false) then
    raise exception 'entries do not match the shape of a % transaction', v_kind using errcode = '22023';
  end if;

  -- Para birimi: kur kaydı olan transfer dışında tek para birimi.
  if v_fx = 0 and v_currencies <> 1 then
    raise exception 'all entries of a % transaction share one currency', v_kind using errcode = '22023';
  end if;
  if v_fx = 0 and v_has_fx then
    raise exception 'a rate is only booked on a cross-currency transfer' using errcode = '22023';
  end if;
  if v_fx > 0 then
    select e ->> 'currency', -(e ->> 'amount')::bigint into v_from_cur, v_from_amt
    from jsonb_array_elements(p_entries) e where e ->> 'account_type' = 'wallet' and (e ->> 'amount')::bigint < 0;
    select e ->> 'currency', (e ->> 'amount')::bigint into v_to_cur, v_to_amt
    from jsonb_array_elements(p_entries) e where e ->> 'account_type' = 'wallet' and (e ->> 'amount')::bigint > 0;
    if v_currencies <> 2 or v_from_cur = v_to_cur then
      raise exception 'a cross-currency transfer moves between two different currencies' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_entries) e
      where e ->> 'account_type' = 'fx'
        and not ((e ->> 'currency' = v_from_cur and (e ->> 'amount')::bigint = v_from_amt)
              or (e ->> 'currency' = v_to_cur and (e ->> 'amount')::bigint = -v_to_amt))
    ) then
      raise exception 'fx clearing entries must mirror the two wallet legs' using errcode = '22023';
    end if;
    if (p_tx ->> 'fx_rate') is null or (p_tx ->> 'fx_observed_at') is null
       or coalesce(p_tx ->> 'fx_source', '') <> 'manual'
       or not ((p_tx ->> 'fx_base', p_tx ->> 'fx_quote') in ((v_from_cur, v_to_cur), (v_to_cur, v_from_cur))) then
      raise exception 'a cross-currency transfer needs a manual rate for its two currencies' using errcode = '22023';
    end if;
    if public.convert_with_rate(v_from_amt, v_from_cur, v_to_cur, p_tx ->> 'fx_base', p_tx ->> 'fx_quote', (p_tx ->> 'fx_rate')::numeric)
       <> v_to_amt then
      raise exception 'destination amount does not match the booked rate' using errcode = '22023';
    end if;
  end if;

  -- Cüzdanlar: kullanıcının, arşivlenmemiş; transferde iki farklı cüzdan.
  select array_agg((e ->> 'wallet_id')::uuid) into v_wallet_ids
  from jsonb_array_elements(p_entries) e where e ->> 'account_type' = 'wallet';
  if v_wallet_ids is not null then
    select count(*) into v_missing from unnest(v_wallet_ids) w(id)
    where not exists (select 1 from public.wallets x where x.id = w.id and x.user_id = p_uid);
    if v_missing > 0 then
      raise exception 'wallet not found' using errcode = '23503';
    end if;
    if exists (select 1 from public.wallets x where x.id = any (v_wallet_ids) and x.archived_at is not null) then
      raise exception 'archived wallets take no new postings' using errcode = '22023';
    end if;
    if v_kind = 'transfer' and (select count(distinct id) from unnest(v_wallet_ids) w(id)) <> 2 then
      raise exception 'a transfer needs two different wallets' using errcode = '22023';
    end if;
  end if;

  -- Kategoriler: kullanıcının, arşivlenmemiş, türü işlem türüne uygun.
  if exists (
    select 1 from jsonb_array_elements(p_entries) e
    where e ->> 'account_type' = 'category'
      and not exists (select 1 from public.categories c where c.id = (e ->> 'category_id')::uuid and c.user_id = p_uid)
  ) then
    raise exception 'category not found' using errcode = '23503';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_entries) e join public.categories c on c.id = (e ->> 'category_id')::uuid
    where e ->> 'account_type' = 'category' and c.archived_at is not null
  ) then
    raise exception 'archived categories take no new postings' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_entries) e join public.categories c on c.id = (e ->> 'category_id')::uuid
    where e ->> 'account_type' = 'category'
      and c.kind <> case when v_kind = 'income' then 'income' else 'expense' end
  ) then
    raise exception 'category kind does not match a % transaction', v_kind using errcode = '22023';
  end if;

  -- Açılış bakiyesi: cüzdan başına tek geçerli kayıt (değişiklik = düzeltme).
  if v_kind = 'opening_balance' and exists (
    select 1 from public.transactions t join public.transaction_entries e on e.transaction_id = t.id
    where t.user_id = p_uid and t.kind = 'opening_balance' and t.reverses_id is null and e.wallet_id = v_wallet_ids[1]
      and not exists (select 1 from public.transactions r where r.reverses_id = t.id)
  ) then
    raise exception 'wallet already has an opening balance; correct it instead' using errcode = '23505';
  end if;

  -- Plan bağı: gelir planı yalnızca gelire, taahhüt yalnızca gidere bağlanır;
  -- para birimi aynı; bir plan örneği yalnızca bir geçerli kayıtla kapanır.
  if (p_tx ->> 'planned_on') is not null then
    if (p_tx ->> 'income_source_id') is not null then
      select currency, 'income' into v_plan_currency, v_plan_kind from public.income_sources
      where id = (p_tx ->> 'income_source_id')::uuid and user_id = p_uid and deleted_at is null;
    elsif (p_tx ->> 'commitment_id') is not null then
      select currency, 'expense' into v_plan_currency, v_plan_kind from public.commitments
      where id = (p_tx ->> 'commitment_id')::uuid and user_id = p_uid and deleted_at is null;
    end if;
    if v_plan_kind is null then
      raise exception 'planned item not found' using errcode = '23503';
    end if;
    if v_plan_kind <> v_kind then
      raise exception 'a % plan settles only a % transaction', v_plan_kind, v_plan_kind using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_entries) e where e ->> 'currency' <> v_plan_currency) then
      raise exception 'planned item and transaction use different currencies' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.transactions t
      where t.user_id = p_uid and t.reverses_id is null and t.planned_on = (p_tx ->> 'planned_on')::date
        and coalesce(t.commitment_id, t.income_source_id) = coalesce((p_tx ->> 'commitment_id')::uuid, (p_tx ->> 'income_source_id')::uuid)
        and not exists (select 1 from public.transactions r where r.reverses_id = t.id)
    ) then
      raise exception 'this planned occurrence is already settled' using errcode = '23505';
    end if;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Kayıt: post_transaction iç gövdesi (düzeltme bağı yalnızca sunucudan)
-- -----------------------------------------------------------------------------

create function public._post_transaction(p_tx jsonb, p_entries jsonb, p_replaces uuid)
returns table (transaction_id uuid, duplicate boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p_tx ->> 'id')::uuid;
  v_key text := p_tx ->> 'idempotency_key';
  v_reverses uuid := (p_tx ->> 'reverses_id')::uuid;
  v_hash bytea;
  v_existing public.transactions;
  v_original public.transactions;
  v_group_id uuid;
  v_reporting text;
  v_reporting_amount bigint;
begin
  if v_id is null then
    raise exception 'transaction id is required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'entries must be an array' using errcode = '22023';
  end if;
  -- İsteğin kimliği: istemcinin seçtiği kimlik ve anahtar dışındaki her şey.
  v_hash := sha256(convert_to((p_tx - 'id' - 'idempotency_key')::text || '|' || p_entries::text, 'UTF8'));

  -- Aynı işlemin eşzamanlı tekrarları burada sıraya girer (önce kimlik, sonra anahtar).
  perform pg_advisory_xact_lock(hashtextextended('tx:' || v_uid::text || ':' || v_id::text, 0));
  if v_key is not null then
    perform pg_advisory_xact_lock(hashtextextended('txkey:' || v_uid::text || ':' || v_key, 0));
  end if;

  select * into v_existing from public.transactions t
  where t.user_id = v_uid and (t.id = v_id or (v_key is not null and t.idempotency_key = v_key))
  order by (t.id = v_id) desc
  limit 1;
  if found then
    if v_existing.request_hash is not null and v_existing.request_hash <> v_hash then
      raise exception 'transaction id or idempotency key reused with a different payload' using errcode = 'PT409';
    end if;
    return query select v_existing.id, true;
    return;
  end if;

  -- Grup bağları: yalnızca üyesi olunan gruplar (yabancı anahtar RLS'i atlar).
  if v_reverses is null and exists (
    select 1 from jsonb_array_elements(p_entries) e
    where (e ->> 'group_id') is not null and not public.is_group_member((e ->> 'group_id')::uuid)
  ) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if (p_tx ->> 'group_expense_id') is not null then
    select group_id into v_group_id from public.group_expenses where id = (p_tx ->> 'group_expense_id')::uuid;
    if v_group_id is null or not public.is_group_member(v_group_id) then
      raise exception 'not a member of this group' using errcode = '42501';
    end if;
  end if;
  if (p_tx ->> 'group_settlement_id') is not null then
    select group_id into v_group_id from public.group_settlements where id = (p_tx ->> 'group_settlement_id')::uuid;
    if v_group_id is null or not public.is_group_member(v_group_id) then
      raise exception 'not a member of this group' using errcode = '42501';
    end if;
  end if;

  if v_reverses is not null then
    select * into v_original from public.transactions where id = v_reverses and user_id = v_uid;
    if not found then
      raise exception 'transaction to reverse not found' using errcode = '22023';
    end if;
    if v_original.reverses_id is not null then
      raise exception 'a reversal cannot be reversed; post a new transaction instead' using errcode = '22023';
    end if;
    if (p_tx ->> 'kind') is distinct from v_original.kind then
      raise exception 'a reversal keeps the kind of the original' using errcode = '22023';
    end if;
    -- Ters kayıt aslıyla aynı gündedir: hatalı kayıt kendi döneminde netleşir.
    if (p_tx ->> 'occurred_on')::date is distinct from v_original.occurred_on then
      raise exception 'a reversal is dated on the date of the original' using errcode = '22023';
    end if;
    if coalesce(p_tx ->> 'planned_on', p_tx ->> 'fx_rate', p_tx ->> 'commitment_id', p_tx ->> 'income_source_id') is not null then
      raise exception 'a reversal carries no plan link or rate of its own' using errcode = '22023';
    end if;
    if exists (
      (select account_type, wallet_id, category_id, counterparty_id, group_id, -amount, currency::text
       from public.transaction_entries where transaction_entries.transaction_id = v_reverses)
      except all
      (select e ->> 'account_type', (e ->> 'wallet_id')::uuid, (e ->> 'category_id')::uuid, (e ->> 'counterparty_id')::uuid,
              (e ->> 'group_id')::uuid, (e ->> 'amount')::bigint, e ->> 'currency'
       from jsonb_array_elements(p_entries) e)
    ) or exists (
      (select e ->> 'account_type', (e ->> 'wallet_id')::uuid, (e ->> 'category_id')::uuid, (e ->> 'counterparty_id')::uuid,
              (e ->> 'group_id')::uuid, (e ->> 'amount')::bigint, e ->> 'currency'
       from jsonb_array_elements(p_entries) e)
      except all
      (select account_type, wallet_id, category_id, counterparty_id, group_id, -amount, currency::text
       from public.transaction_entries where transaction_entries.transaction_id = v_reverses)
    ) then
      raise exception 'a reversal must mirror the entries of the original' using errcode = '22023';
    end if;
  else
    perform public._validate_posting(v_uid, p_tx, p_entries);
  end if;

  -- Raporlama tutarı: kurlu transferin bir bacağı raporlama para birimindeyse
  -- o bacağın tutarı; değilse boş (ekran "kur eksik" der, uydurmaz).
  if (p_tx ->> 'fx_rate') is not null and v_reverses is null then
    select default_currency into v_reporting from public.profiles where id = v_uid;
    select abs((e ->> 'amount')::bigint) into v_reporting_amount
    from jsonb_array_elements(p_entries) e
    where e ->> 'account_type' = 'wallet' and e ->> 'currency' = v_reporting
    limit 1;
    if v_reporting_amount is null then
      v_reporting := null;
    end if;
  end if;

  insert into public.transactions (
    id, user_id, kind, occurred_on, occurred_time, description, tags, idempotency_key, commitment_id, income_source_id,
    debt_id, group_expense_id, group_settlement_id, unplanned_essential, installment_count,
    installment_first_due, reverses_id, request_hash, planned_on, replaces_id,
    fx_base, fx_quote, fx_rate, fx_observed_at, fx_source, fx_source_label, reporting_currency, reporting_amount
  ) values (
    v_id, v_uid, p_tx ->> 'kind', (p_tx ->> 'occurred_on')::date, (p_tx ->> 'occurred_time')::time,
    nullif(btrim(p_tx ->> 'description'), ''),
    coalesce(array(select jsonb_array_elements_text(coalesce(p_tx -> 'tags', '[]'::jsonb))), '{}'), v_key,
    (p_tx ->> 'commitment_id')::uuid, (p_tx ->> 'income_source_id')::uuid, (p_tx ->> 'debt_id')::uuid,
    (p_tx ->> 'group_expense_id')::uuid, (p_tx ->> 'group_settlement_id')::uuid,
    coalesce((p_tx ->> 'unplanned_essential')::boolean, false),
    (p_tx ->> 'installment_count')::smallint, (p_tx ->> 'installment_first_due')::date,
    v_reverses, v_hash, (p_tx ->> 'planned_on')::date, p_replaces,
    p_tx ->> 'fx_base', p_tx ->> 'fx_quote', (p_tx ->> 'fx_rate')::numeric, (p_tx ->> 'fx_observed_at')::timestamptz,
    p_tx ->> 'fx_source', p_tx ->> 'fx_source_label', v_reporting, v_reporting_amount
  );

  -- user_id oturumdan gelir; bileşik yabancı anahtarlar başka kullanıcının
  -- cüzdanını, kategorisini ve karşı tarafını reddeder.
  insert into public.transaction_entries (
    transaction_id, user_id, account_type, wallet_id, category_id, counterparty_id, group_id, amount, currency
  )
  select v_id, v_uid, e ->> 'account_type', (e ->> 'wallet_id')::uuid, (e ->> 'category_id')::uuid,
         (e ->> 'counterparty_id')::uuid, (e ->> 'group_id')::uuid, (e ->> 'amount')::bigint, e ->> 'currency'
  from jsonb_array_elements(p_entries) as e;

  return query select v_id, false;
end $$;

-- Genel giriş noktası: imza ve izin aynı; düzeltme bağı istemciden alınmaz.
create or replace function public.post_transaction(p_tx jsonb, p_entries jsonb)
returns table (transaction_id uuid, duplicate boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if (p_tx ->> 'replaces_id') is not null then
    raise exception 'replacements are posted with correct_transaction' using errcode = '22023';
  end if;
  return query select * from public._post_transaction(p_tx, p_entries, null);
end $$;

-- -----------------------------------------------------------------------------
-- 7. Düzeltme: ters kayıt + (isteğe bağlı) yenisi, tek atomik ve idempotent işlem
-- -----------------------------------------------------------------------------

-- Silme = yalnızca ters kayıt. Düzenleme = ters kayıt + yeni kayıt (replaces_id).
-- İstemci p_reversal_id'yi ve yeni kaydın kimliğini bir kez üretir; tekrar
-- denemeler aynı kimliklerle gelir ve çift kayıt oluşmaz. Başka bir cihaz aynı
-- işlemi önce düzelttiyse PT409 döner.
create function public.correct_transaction(
  p_original_id uuid, p_reversal_id uuid, p_replacement_tx jsonb default null, p_replacement_entries jsonb default null
) returns table (reversal_id uuid, replacement_id uuid, duplicate boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_original public.transactions;
  v_entries jsonb;
  v_rev_id uuid;
  v_rev_dup boolean;
  v_rep_id uuid;
  v_rep_dup boolean := true;
begin
  if p_reversal_id is null then
    raise exception 'reversal id is required' using errcode = '22023';
  end if;
  if (p_replacement_tx is null) <> (p_replacement_entries is null) then
    raise exception 'a replacement needs both the transaction and its entries' using errcode = '22023';
  end if;
  -- Aynı asla ilgili eşzamanlı düzeltmeler sıraya girer.
  select * into v_original from public.transactions where id = p_original_id and user_id = v_uid for update;
  if not found then
    raise exception 'transaction to correct not found' using errcode = '22023';
  end if;
  if v_original.kind in ('group_share', 'group_settlement') then
    raise exception 'group transactions are corrected inside the group' using errcode = '22023';
  end if;
  if p_replacement_tx is not null and (p_replacement_tx ->> 'reverses_id') is not null then
    raise exception 'a replacement is a new transaction, not a reversal' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object(
           'account_type', e.account_type, 'wallet_id', e.wallet_id, 'category_id', e.category_id,
           'counterparty_id', e.counterparty_id, 'group_id', e.group_id,
           'amount', (-e.amount)::text, 'currency', e.currency::text) order by e.id)
    into v_entries
  from public.transaction_entries e where e.transaction_id = v_original.id;

  begin
    select r.transaction_id, r.duplicate into v_rev_id, v_rev_dup
    from public._post_transaction(
      jsonb_build_object('id', p_reversal_id, 'kind', v_original.kind, 'occurred_on', v_original.occurred_on,
                         'description', v_original.description, 'reverses_id', v_original.id),
      v_entries, null) r;
  exception when unique_violation then
    raise exception 'transaction was already corrected' using errcode = 'PT409';
  end;

  if p_replacement_tx is not null then
    begin
      select r.transaction_id, r.duplicate into v_rep_id, v_rep_dup
      from public._post_transaction(p_replacement_tx, p_replacement_entries, v_original.id) r;
    exception when unique_violation then
      if sqlerrm like '%transactions_one_replacement%' then
        raise exception 'transaction was already replaced' using errcode = 'PT409';
      end if;
      raise;
    end;
    -- Tekrar denemede yeni kayıt aynı asla bağlı olmalı.
    if v_rep_dup and not exists (select 1 from public.transactions where id = v_rep_id and replaces_id = v_original.id) then
      raise exception 'replacement id belongs to another transaction' using errcode = 'PT409';
    end if;
  end if;

  return query select v_rev_id, v_rep_id, v_rev_dup and v_rep_dup;
end $$;

-- -----------------------------------------------------------------------------
-- 8. Cüzdan oluşturma: cüzdan + açılış bakiyesi tek işlemde, idempotent
-- -----------------------------------------------------------------------------

-- p_wallet: { id, name, kind, currency, is_spendable?, credit_limit?, statement_day?, payment_due_day? }
-- p_opening: null ya da { id, amount (küçük birim, sıfır değil), occurred_on }.
-- Sıfır bakiye kayıt üretmez (istemci p_opening göndermez).
create function public.create_wallet(p_wallet jsonb, p_opening jsonb default null)
returns table (wallet_id uuid, duplicate boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p_wallet ->> 'id')::uuid;
  v_existing public.wallets;
  v_kind text := p_wallet ->> 'kind';
  v_currency text := p_wallet ->> 'currency';
  v_amount bigint;
  v_post record;
begin
  if v_id is null then
    raise exception 'wallet id is required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('wallet:' || v_uid::text || ':' || v_id::text, 0));
  select * into v_existing from public.wallets where id = v_id;
  if found then
    if v_existing.user_id <> v_uid then
      raise exception 'wallet id is taken' using errcode = 'PT409';
    end if;
    if v_existing.name <> btrim(p_wallet ->> 'name') or v_existing.kind <> v_kind or v_existing.currency <> v_currency then
      raise exception 'wallet id reused with a different payload' using errcode = 'PT409';
    end if;
  else
    insert into public.wallets (id, user_id, name, kind, currency, is_spendable, credit_limit, statement_day, payment_due_day)
    values (
      v_id, v_uid, btrim(p_wallet ->> 'name'), v_kind, v_currency,
      -- Birikim varsayılan olarak harcanabilir değildir; kart borcu harcanabilir konumdan düşer.
      coalesce((p_wallet ->> 'is_spendable')::boolean, v_kind <> 'savings'),
      (p_wallet ->> 'credit_limit')::bigint, (p_wallet ->> 'statement_day')::smallint, (p_wallet ->> 'payment_due_day')::smallint
    );
  end if;

  if p_opening is not null then
    v_amount := (p_opening ->> 'amount')::bigint;
    if v_amount is null or v_amount = 0 then
      raise exception 'an opening balance is non-zero; omit it for an empty wallet' using errcode = '22023';
    end if;
    select * into v_post from public._post_transaction(
      jsonb_build_object('id', p_opening ->> 'id', 'kind', 'opening_balance', 'occurred_on', p_opening ->> 'occurred_on'),
      jsonb_build_array(
        jsonb_build_object('account_type', 'wallet', 'wallet_id', v_id, 'amount', v_amount::text, 'currency', v_currency),
        jsonb_build_object('account_type', 'equity', 'amount', (-v_amount)::text, 'currency', v_currency)
      ), null);
  end if;

  return query select v_id, v_existing.id is not null;
end $$;

-- -----------------------------------------------------------------------------
-- 9. Okuma RPC'leri (SECURITY INVOKER: RLS geçerli; tutarlar metin)
-- -----------------------------------------------------------------------------

-- Cüzdan bakiyeleri ve kayıt sayısı (para birimi/borç türü kilidi için).
create function public.wallet_balances()
returns table (wallet_id uuid, balance text, entry_count integer)
language sql stable set search_path = '' as $$
  select w.id, coalesce(sum(e.amount), 0)::text, count(e.id)::integer
  from public.wallets w left join public.transaction_entries e on e.wallet_id = w.id
  where w.user_id = auth.uid()
  group by w.id
$$;

-- Dönem toplamları kategori ve para birimi başına; ters kayıtlar dahil (net).
create function public.period_totals(p_from date, p_to date)
returns table (category_id uuid, currency text, amount text, entry_count integer)
language sql stable set search_path = '' as $$
  select e.category_id, e.currency::text, sum(e.amount)::text, count(*)::integer
  from public.transaction_entries e join public.transactions t on t.id = e.transaction_id
  where t.user_id = auth.uid() and e.account_type = 'category' and t.occurred_on between p_from and p_to
  group by e.category_id, e.currency
$$;

-- Geçmiş: süzgeçler ve (tarih, oluşturulma, kimlik) imleciyle sayfalama.
create function public.list_transactions(
  p_from date default null,
  p_to date default null,
  p_kinds text[] default null,
  p_wallet_id uuid default null,
  p_category_id uuid default null,
  p_search text default null,
  p_search_category_ids uuid[] default null,
  p_cursor_date date default null,
  p_cursor_created timestamptz default null,
  p_cursor_id uuid default null,
  p_limit integer default 50
) returns table (
  id uuid, kind text, occurred_on date, occurred_time time, description text, created_at timestamptz,
  reverses_id uuid, replaces_id uuid, reversed_by uuid, replaced_by uuid,
  commitment_id uuid, income_source_id uuid, planned_on date, unplanned_essential boolean,
  installment_count smallint, installment_first_due date,
  fx_base text, fx_quote text, fx_rate text, fx_observed_at timestamptz, fx_source text, fx_source_label text,
  reporting_currency text, reporting_amount text, entries jsonb
)
language sql stable set search_path = '' as $$
  select t.id, t.kind, t.occurred_on, t.occurred_time, t.description, t.created_at,
         t.reverses_id, t.replaces_id,
         (select r.id from public.transactions r where r.reverses_id = t.id),
         (select r.id from public.transactions r where r.replaces_id = t.id),
         t.commitment_id, t.income_source_id, t.planned_on, t.unplanned_essential,
         t.installment_count, t.installment_first_due,
         t.fx_base::text, t.fx_quote::text, t.fx_rate::text, t.fx_observed_at, t.fx_source, t.fx_source_label,
         t.reporting_currency::text, t.reporting_amount::text,
         (select jsonb_agg(jsonb_build_object(
                   'account_type', e.account_type, 'wallet_id', e.wallet_id, 'category_id', e.category_id,
                   'counterparty_id', e.counterparty_id, 'group_id', e.group_id,
                   'amount', e.amount::text, 'currency', e.currency::text) order by e.id)
          from public.transaction_entries e where e.transaction_id = t.id)
  from public.transactions t
  where t.user_id = auth.uid()
    and (p_from is null or t.occurred_on >= p_from)
    and (p_to is null or t.occurred_on <= p_to)
    and (p_kinds is null or t.kind = any (p_kinds))
    and (p_wallet_id is null or exists (
      select 1 from public.transaction_entries e where e.transaction_id = t.id and e.wallet_id = p_wallet_id))
    and (p_category_id is null or exists (
      select 1 from public.transaction_entries e where e.transaction_id = t.id and e.category_id = p_category_id))
    and (coalesce(btrim(p_search), '') = ''
      or t.description ilike '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or exists (
        select 1 from public.transaction_entries e
        where e.transaction_id = t.id and e.category_id = any (coalesce(p_search_category_ids, '{}'))))
    and (p_cursor_date is null
      or (t.occurred_on, t.created_at, t.id) < (p_cursor_date, p_cursor_created, p_cursor_id))
  order by t.occurred_on desc, t.created_at desc, t.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
$$;

-- -----------------------------------------------------------------------------
-- 10. Yetkiler (Supabase yeni nesneleri anon/authenticated'a varsayılan açar)
-- -----------------------------------------------------------------------------

revoke execute on function
  public.trg_transactions_booked_immutable(),
  public.trg_wallet_guard(),
  public.trg_category_guard(),
  public.convert_with_rate(bigint, text, text, text, text, numeric),
  public._validate_posting(uuid, jsonb, jsonb),
  public._post_transaction(jsonb, jsonb, uuid)
  from public, anon, authenticated;

revoke execute on function
  public.correct_transaction(uuid, uuid, jsonb, jsonb),
  public.create_wallet(jsonb, jsonb),
  public.wallet_balances(),
  public.period_totals(date, date),
  public.list_transactions(date, date, text[], uuid, uuid, text, uuid[], date, timestamptz, uuid, integer)
  from public, anon;

grant execute on function
  public.correct_transaction(uuid, uuid, jsonb, jsonb),
  public.create_wallet(jsonb, jsonb),
  public.wallet_balances(),
  public.period_totals(date, date),
  public.list_transactions(date, date, text[], uuid, uuid, text, uuid[], date, timestamptz, uuid, integer)
  to authenticated;
