-- =============================================================================
-- Tempo — Faz 1 bütünlük düzeltmeleri (forward-only)
--
-- Denetim bulguları ve kanıtları: docs/AUDIT_2026-12.md. Testler:
-- supabase/tests/audit-phase1.test.ts. Bu migration eski satırları silmez veya
-- yeniden yazmaz; yalnızca kural ekler ve RPC'leri sıkılaştırır.
--
--   A1  ISO 4217 para birimi kaydı (public.currencies); kesin üsler; yeni
--       kayıtlar için yalnızca aktif itibari paralar.
--   A2  Defter yalnızca RPC ile yazılır; ters kayıt aslının aynası olmalı;
--       voided_at ile sessiz iptal kapatıldı.
--   A3  Grup gideri payları ve kur dönüşümü sunucuda motorla aynı yöntemle
--       (en büyük kalan, half-even) türetilir ve doğrulanır.
--   A4  İdempotency: aynı kimlik/anahtarla farklı içerik çatışma (PT409);
--       aynı işlemin eşzamanlı tekrarları danışma kilidiyle sıraya girer.
--   A5  Taahhüt örnekleri planlanan tarihle (scheduled_on) anahtarlanır.
--   i18n profiles.locale BCP 47 alt kümesini kabul eder (dil-Yazı-BÖLGE).
--
-- Not: Supabase yeni tablo ve fonksiyonlara varsayılan yetki verebilir; bu
-- dosyadaki her yeni nesnenin yetkisi aşağıda açıkça daraltılır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A1 — Para birimi kaydı
-- Kaynak: ISO 4217 List One, SIX Financial Information, 2026-09-17 yayını.
-- Fonlar, değerli metaller, SDR, test ve "para birimi yok" kodları bilerek
-- dışarıda. Tarihî kodlar (List Three, 2015 sonrası) eski kayıtlar içindir.
-- packages/financial-engine/src/currency.ts ile aynı; bir DB testi eşitliği denetler.
-- -----------------------------------------------------------------------------

create table public.currencies (
  code char(3) primary key check (code ~ '^[A-Z]{3}$'),
  numeric_code char(3) not null check (numeric_code ~ '^[0-9]{3}$'),
  minor_digits smallint not null check (minor_digits between 0 and 4),
  status text not null check (status in ('active', 'historical')),
  withdrawn text check (withdrawn ~ '^[0-9]{4}-[0-9]{2}$'),
  source text not null default 'ISO 4217 List One 2026-09-17 (SIX)',
  check ((status = 'historical') = (withdrawn is not null))
);
-- Numeric codes are reused after withdrawal (ANG 532 → XCG 532).
create unique index currencies_active_numeric_uq on public.currencies (numeric_code) where status = 'active';

insert into public.currencies (code, numeric_code, minor_digits, status, withdrawn) values
  ('AED', '784', 2, 'active', null), ('AFN', '971', 2, 'active', null), ('ALL', '008', 2, 'active', null), ('AMD', '051', 2, 'active', null),
  ('AOA', '973', 2, 'active', null), ('ARS', '032', 2, 'active', null), ('AUD', '036', 2, 'active', null), ('AWG', '533', 2, 'active', null),
  ('AZN', '944', 2, 'active', null), ('BAM', '977', 2, 'active', null), ('BBD', '052', 2, 'active', null), ('BDT', '050', 2, 'active', null),
  ('BHD', '048', 3, 'active', null), ('BIF', '108', 0, 'active', null), ('BMD', '060', 2, 'active', null), ('BND', '096', 2, 'active', null),
  ('BOB', '068', 2, 'active', null), ('BRL', '986', 2, 'active', null), ('BSD', '044', 2, 'active', null), ('BTN', '064', 2, 'active', null),
  ('BWP', '072', 2, 'active', null), ('BYN', '933', 2, 'active', null), ('BZD', '084', 2, 'active', null), ('CAD', '124', 2, 'active', null),
  ('CDF', '976', 2, 'active', null), ('CHF', '756', 2, 'active', null), ('CLP', '152', 0, 'active', null), ('CNY', '156', 2, 'active', null),
  ('COP', '170', 2, 'active', null), ('CRC', '188', 2, 'active', null), ('CUP', '192', 2, 'active', null), ('CVE', '132', 2, 'active', null),
  ('CZK', '203', 2, 'active', null), ('DJF', '262', 0, 'active', null), ('DKK', '208', 2, 'active', null), ('DOP', '214', 2, 'active', null),
  ('DZD', '012', 2, 'active', null), ('EGP', '818', 2, 'active', null), ('ERN', '232', 2, 'active', null), ('ETB', '230', 2, 'active', null),
  ('EUR', '978', 2, 'active', null), ('FJD', '242', 2, 'active', null), ('FKP', '238', 2, 'active', null), ('GBP', '826', 2, 'active', null),
  ('GEL', '981', 2, 'active', null), ('GHS', '936', 2, 'active', null), ('GIP', '292', 2, 'active', null), ('GMD', '270', 2, 'active', null),
  ('GNF', '324', 0, 'active', null), ('GTQ', '320', 2, 'active', null), ('GYD', '328', 2, 'active', null), ('HKD', '344', 2, 'active', null),
  ('HNL', '340', 2, 'active', null), ('HTG', '332', 2, 'active', null), ('HUF', '348', 2, 'active', null), ('IDR', '360', 2, 'active', null),
  ('ILS', '376', 2, 'active', null), ('INR', '356', 2, 'active', null), ('IQD', '368', 3, 'active', null), ('IRR', '364', 2, 'active', null),
  ('ISK', '352', 0, 'active', null), ('JMD', '388', 2, 'active', null), ('JOD', '400', 3, 'active', null), ('JPY', '392', 0, 'active', null),
  ('KES', '404', 2, 'active', null), ('KGS', '417', 2, 'active', null), ('KHR', '116', 2, 'active', null), ('KMF', '174', 0, 'active', null),
  ('KPW', '408', 2, 'active', null), ('KRW', '410', 0, 'active', null), ('KWD', '414', 3, 'active', null), ('KYD', '136', 2, 'active', null),
  ('KZT', '398', 2, 'active', null), ('LAK', '418', 2, 'active', null), ('LBP', '422', 2, 'active', null), ('LKR', '144', 2, 'active', null),
  ('LRD', '430', 2, 'active', null), ('LSL', '426', 2, 'active', null), ('LYD', '434', 3, 'active', null), ('MAD', '504', 2, 'active', null),
  ('MDL', '498', 2, 'active', null), ('MGA', '969', 2, 'active', null), ('MKD', '807', 2, 'active', null), ('MMK', '104', 2, 'active', null),
  ('MNT', '496', 2, 'active', null), ('MOP', '446', 2, 'active', null), ('MRU', '929', 2, 'active', null), ('MUR', '480', 2, 'active', null),
  ('MVR', '462', 2, 'active', null), ('MWK', '454', 2, 'active', null), ('MXN', '484', 2, 'active', null), ('MYR', '458', 2, 'active', null),
  ('MZN', '943', 2, 'active', null), ('NAD', '516', 2, 'active', null), ('NGN', '566', 2, 'active', null), ('NIO', '558', 2, 'active', null),
  ('NOK', '578', 2, 'active', null), ('NPR', '524', 2, 'active', null), ('NZD', '554', 2, 'active', null), ('OMR', '512', 3, 'active', null),
  ('PAB', '590', 2, 'active', null), ('PEN', '604', 2, 'active', null), ('PGK', '598', 2, 'active', null), ('PHP', '608', 2, 'active', null),
  ('PKR', '586', 2, 'active', null), ('PLN', '985', 2, 'active', null), ('PYG', '600', 0, 'active', null), ('QAR', '634', 2, 'active', null),
  ('RON', '946', 2, 'active', null), ('RSD', '941', 2, 'active', null), ('RUB', '643', 2, 'active', null), ('RWF', '646', 0, 'active', null),
  ('SAR', '682', 2, 'active', null), ('SBD', '090', 2, 'active', null), ('SCR', '690', 2, 'active', null), ('SDG', '938', 2, 'active', null),
  ('SEK', '752', 2, 'active', null), ('SGD', '702', 2, 'active', null), ('SHP', '654', 2, 'active', null), ('SLE', '925', 2, 'active', null),
  ('SOS', '706', 2, 'active', null), ('SRD', '968', 2, 'active', null), ('SSP', '728', 2, 'active', null), ('STN', '930', 2, 'active', null),
  ('SVC', '222', 2, 'active', null), ('SYP', '760', 2, 'active', null), ('SZL', '748', 2, 'active', null), ('THB', '764', 2, 'active', null),
  ('TJS', '972', 2, 'active', null), ('TMT', '934', 2, 'active', null), ('TND', '788', 3, 'active', null), ('TOP', '776', 2, 'active', null),
  ('TRY', '949', 2, 'active', null), ('TTD', '780', 2, 'active', null), ('TWD', '901', 2, 'active', null), ('TZS', '834', 2, 'active', null),
  ('UAH', '980', 2, 'active', null), ('UGX', '800', 0, 'active', null), ('USD', '840', 2, 'active', null), ('UYU', '858', 2, 'active', null),
  ('UZS', '860', 2, 'active', null), ('VED', '926', 2, 'active', null), ('VES', '928', 2, 'active', null), ('VND', '704', 0, 'active', null),
  ('VUV', '548', 0, 'active', null), ('WST', '882', 2, 'active', null), ('XAF', '950', 0, 'active', null), ('XCD', '951', 2, 'active', null),
  ('XCG', '532', 2, 'active', null), ('XOF', '952', 0, 'active', null), ('XPF', '953', 0, 'active', null), ('YER', '886', 2, 'active', null),
  ('ZAR', '710', 2, 'active', null), ('ZMW', '967', 2, 'active', null), ('ZWG', '924', 2, 'active', null), ('ANG', '532', 2, 'historical', '2025-03'),
  ('BGN', '975', 2, 'historical', '2026-01'), ('BYR', '974', 0, 'historical', '2017-01'), ('CUC', '931', 2, 'historical', '2021-06'), ('HRK', '191', 2, 'historical', '2023-01'),
  ('MRO', '478', 2, 'historical', '2017-12'), ('SLL', '694', 2, 'historical', '2023-12'), ('STD', '678', 2, 'historical', '2017-12'), ('VEF', '937', 2, 'historical', '2018-08'),
  ('ZWL', '932', 2, 'historical', '2024-09');

alter table public.currencies enable row level security;
create policy currencies_read on public.currencies for select to anon, authenticated using (true);
revoke all on public.currencies from anon, authenticated;
grant select on public.currencies to anon, authenticated;

-- Exact exponent; unknown codes are an error, never a silent 2.
create or replace function public.currency_minor_digits(code text) returns int
language plpgsql stable set search_path = '' as $$
declare
  v_digits int;
begin
  select c.minor_digits into v_digits from public.currencies c where c.code = currency_minor_digits.code;
  if v_digits is null then
    raise exception 'unsupported currency %', currency_minor_digits.code using errcode = '22023';
  end if;
  return v_digits;
end $$;

-- New master data and currency changes need an active fiat currency. Rows that
-- already exist in a withdrawn currency stay valid and editable.
create function public.trg_enforce_selectable_currency() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_column text := tg_argv[0];
  v_new text := to_jsonb(new) ->> v_column;
begin
  if tg_op = 'UPDATE' and v_new is not distinct from (to_jsonb(old) ->> v_column) then
    return new;
  end if;
  if not exists (select 1 from public.currencies c where c.code = v_new and c.status = 'active') then
    raise exception 'currency % is not supported for new records', v_new using errcode = '22023';
  end if;
  return new;
end $$;

do $$
declare
  r record;
begin
  for r in select * from (values
    ('profiles', 'default_currency'), ('wallets', 'currency'), ('groups', 'currency'), ('group_expenses', 'currency'),
    ('commitments', 'currency'), ('income_sources', 'currency'), ('goals', 'currency'), ('category_budgets', 'currency'),
    ('debts', 'currency')
  ) as t(tbl, col) loop
    execute format(
      'alter table public.%I add constraint %I foreign key (%I) references public.currencies (code)',
      r.tbl, r.tbl || '_' || r.col || '_registry_fk', r.col
    );
    execute format(
      'create trigger %I before insert or update of %I on public.%I '
      'for each row execute function public.trg_enforce_selectable_currency(%L)',
      r.tbl || '_' || r.col || '_selectable', r.col, r.tbl, r.col
    );
  end loop;
end $$;

-- Ledger entries may use a withdrawn currency (reversals, converting an old
-- wallet), but only a registered one.
alter table public.transaction_entries
  add constraint transaction_entries_currency_registry_fk foreign key (currency) references public.currencies (code);

-- -----------------------------------------------------------------------------
-- Exact integer arithmetic shared by the group-expense checks.
-- Mirrors divRound/allocate/convert in packages/financial-engine/src/money.ts.
-- -----------------------------------------------------------------------------

-- Integer division rounded half to even (banker's rounding), symmetric for negatives.
create function public.div_round_half_even(p_n numeric, p_d numeric) returns numeric
language plpgsql immutable strict set search_path = '' as $$
declare
  v_n numeric := p_n;
  v_d numeric := p_d;
  v_q numeric;
  v_r numeric;
begin
  if v_d = 0 then
    raise exception 'division by zero' using errcode = '22012';
  end if;
  if trunc(v_n) <> v_n or trunc(v_d) <> v_d then
    raise exception 'div_round_half_even expects integers' using errcode = '22023';
  end if;
  if v_d < 0 then
    v_n := -v_n;
    v_d := -v_d;
  end if;
  v_q := div(abs(v_n), v_d);
  v_r := mod(abs(v_n), v_d);
  if 2 * v_r > v_d or (2 * v_r = v_d and mod(v_q, 2) = 1) then
    v_q := v_q + 1;
  end if;
  return case when v_n < 0 then -v_q else v_q end;
end $$;

create function public.pow10(p_exp int) returns numeric
language sql immutable strict set search_path = '' as $$
  select ('1' || repeat('0', p_exp))::numeric
$$;

-- Largest-remainder split; ties go to the earlier index. Always sums to p_total.
create function public.allocate_minor(p_total bigint, p_weights bigint[]) returns bigint[]
language plpgsql immutable strict set search_path = '' as $$
declare
  v_n int := coalesce(array_length(p_weights, 1), 0);
  v_sum numeric := 0;
  v_abs numeric := abs(p_total::numeric);
  v_sign int := case when p_total < 0 then -1 else 1 end;
  v_parts numeric[] := '{}';
  v_rems numeric[] := '{}';
  v_left numeric;
  v_idx int;
begin
  if v_n = 0 then
    raise exception 'allocate needs at least one weight' using errcode = '22023';
  end if;
  for i in 1 .. v_n loop
    if p_weights[i] is null or p_weights[i] < 0 then
      raise exception 'weights must be non-negative integers' using errcode = '22023';
    end if;
    v_sum := v_sum + p_weights[i];
  end loop;
  if v_sum = 0 then
    raise exception 'weights must not all be zero' using errcode = '22023';
  end if;
  v_left := v_abs;
  for i in 1 .. v_n loop
    v_parts[i] := div(v_abs * p_weights[i], v_sum);
    v_rems[i] := mod(v_abs * p_weights[i], v_sum);
    v_left := v_left - v_parts[i];
  end loop;
  for v_idx in
    select u.ord::int from unnest(v_rems) with ordinality as u(rem, ord) order by u.rem desc, u.ord asc
  loop
    exit when v_left <= 0;
    v_parts[v_idx] := v_parts[v_idx] + 1;
    v_left := v_left - 1;
  end loop;
  return array(select (v_sign * p.part)::bigint from unnest(v_parts) with ordinality as p(part, ord) order by p.ord);
end $$;

-- Converts minor units with a snapshot rate (units of p_to per 1 unit of p_from),
-- rounded once, half to even. Rates carry at most 12 decimals (numeric(24,12)).
create function public.convert_minor(p_amount bigint, p_from text, p_to text, p_rate numeric) returns bigint
language plpgsql stable set search_path = '' as $$
declare
  v_result numeric;
begin
  if p_from = p_to then
    return p_amount;
  end if;
  if p_rate is null or p_rate <= 0 then
    raise exception 'a positive rate is required' using errcode = '22023';
  end if;
  if round(p_rate, 12) <> p_rate then
    raise exception 'rate has more than 12 decimals' using errcode = '22023';
  end if;
  v_result := public.div_round_half_even(
    p_amount::numeric * (p_rate * public.pow10(12)) * public.pow10(public.currency_minor_digits(p_to)),
    public.pow10(12) * public.pow10(public.currency_minor_digits(p_from))
  );
  if abs(v_result) > 9007199254740991 then
    raise exception 'converted amount exceeds the safe integer range' using errcode = '22003';
  end if;
  return v_result::bigint;
end $$;

-- -----------------------------------------------------------------------------
-- A3 — Group expenses: the server derives every converted amount and every
-- non-exact share, in group member order (joined_at, id), exactly like
-- normalizeExpense/computeShares. Clients may omit amount_group/total_group.
-- -----------------------------------------------------------------------------

create function public.group_expense_converted_total(p_expense_id uuid) returns bigint
language plpgsql stable security definer set search_path = '' as $$
declare
  e public.group_expenses;
  v_group_currency text;
begin
  select * into e from public.group_expenses where id = p_expense_id;
  select currency into v_group_currency from public.groups where id = e.group_id;
  if e.currency = v_group_currency then
    return e.total;
  end if;
  return public.convert_minor(e.total, e.currency, v_group_currency, e.rate_to_group);
end $$;

-- Expected stored values for every payer and share row of an expense.
create function public.group_expense_expected(p_expense_id uuid)
returns table (row_kind text, member uuid, expected_amount bigint, expected_amount_group bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  e public.group_expenses;
  v_converted bigint := public.group_expense_converted_total(p_expense_id);
  v_members uuid[];
  v_amounts bigint[];
  v_weights bigint[];
  v_base bigint[];
  v_group bigint[];
begin
  select * into e from public.group_expenses where id = p_expense_id;

  select array_agg(p.member_id order by m.joined_at, m.id), array_agg(p.amount order by m.joined_at, m.id)
  into v_members, v_amounts
  from public.group_expense_payers p join public.group_members m on m.id = p.member_id
  where p.expense_id = p_expense_id;
  if v_members is not null then
    v_group := public.allocate_minor(v_converted, v_amounts);
    for i in 1 .. array_length(v_members, 1) loop
      row_kind := 'payer'; member := v_members[i]; expected_amount := v_amounts[i]; expected_amount_group := v_group[i];
      return next;
    end loop;
  end if;

  select array_agg(s.member_id order by m.joined_at, m.id), array_agg(s.amount order by m.joined_at, m.id),
         array_agg(case e.split_method when 'equal' then 1 when 'exact' then s.amount else s.weight end order by m.joined_at, m.id)
  into v_members, v_amounts, v_weights
  from public.group_expense_shares s join public.group_members m on m.id = s.member_id
  where s.expense_id = p_expense_id;
  if v_members is null then
    return;
  end if;
  if e.split_method in ('percent', 'shares') and exists (select 1 from unnest(v_weights) w where w is null) then
    raise exception 'group expense %: % split needs a weight on every share', e.id, e.split_method using errcode = '22023';
  end if;
  v_base := case when e.split_method = 'exact' then v_amounts else public.allocate_minor(e.total, v_weights) end;
  v_group := public.allocate_minor(v_converted, case when e.split_method = 'exact' then v_amounts else v_weights end);
  for i in 1 .. array_length(v_members, 1) loop
    row_kind := 'share'; member := v_members[i]; expected_amount := v_base[i]; expected_amount_group := v_group[i];
    return next;
  end loop;
end $$;

-- Deferred consistency check (defense in depth; save_group_expense already
-- derives the values). Deleted expenses are no longer validated.
create or replace function public.check_group_expense(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.group_expenses;
  v_group_currency text;
  v_paid bigint;
  v_shared bigint;
  v_weight_sum bigint;
  v_bad int;
begin
  select * into e from public.group_expenses where id = p_expense_id;
  if not found or e.deleted_at is not null then
    return;
  end if;
  select currency into v_group_currency from public.groups where id = e.group_id;
  select coalesce(sum(amount), 0) into v_paid from public.group_expense_payers where expense_id = e.id;
  select coalesce(sum(amount), 0), coalesce(sum(weight), 0) into v_shared, v_weight_sum
  from public.group_expense_shares where expense_id = e.id;
  if v_paid <> e.total then
    raise exception 'group expense %: payers must sum to the total', e.id using errcode = '23514';
  end if;
  if v_shared <> e.total then
    raise exception 'group expense %: shares must sum to the total', e.id using errcode = '23514';
  end if;
  if e.currency = v_group_currency then
    if e.rate_to_group is not null or e.total_group <> e.total then
      raise exception 'group expense %: same-currency expense cannot carry a rate', e.id using errcode = '23514';
    end if;
  elsif e.rate_to_group is null then
    raise exception 'group expense %: a rate to % is required', e.id, v_group_currency using errcode = '23514';
  end if;
  if e.total_group <> public.group_expense_converted_total(e.id) then
    raise exception 'group expense %: converted total does not match the rate', e.id using errcode = '23514';
  end if;
  if e.split_method in ('equal', 'exact') and exists (
    select 1 from public.group_expense_shares where expense_id = e.id and weight is not null
  ) then
    raise exception 'group expense %: % split takes no weights', e.id, e.split_method using errcode = '23514';
  end if;
  if e.split_method = 'percent' and (v_weight_sum <> 10000 or exists (
    select 1 from public.group_expense_shares where expense_id = e.id and (weight is null or weight > 10000)
  )) then
    raise exception 'group expense %: percentages must be basis points summing to 10000', e.id using errcode = '23514';
  end if;
  if e.split_method = 'shares' and exists (
    select 1 from public.group_expense_shares where expense_id = e.id and (weight is null or weight <= 0)
  ) then
    raise exception 'group expense %: shares must be positive integers', e.id using errcode = '23514';
  end if;
  select count(*) into v_bad
  from public.group_expense_expected(e.id) x
  left join public.group_expense_payers p on x.row_kind = 'payer' and p.expense_id = e.id and p.member_id = x.member
  left join public.group_expense_shares s on x.row_kind = 'share' and s.expense_id = e.id and s.member_id = x.member
  where (x.row_kind = 'payer' and p.amount_group <> x.expected_amount_group)
     or (x.row_kind = 'share' and (s.amount <> x.expected_amount or s.amount_group <> x.expected_amount_group));
  if v_bad > 0 then
    raise exception 'group expense %: stored split differs from the server computation', e.id using errcode = '23514';
  end if;
end $$;

alter table public.group_expenses add column request_hash bytea;

-- Creates or edits a group expense. The server derives converted amounts and
-- non-exact shares; client-sent values must match them. A create retried with
-- the same id and identical payload returns the stored version (idempotent).
create or replace function public.save_group_expense(
  p_expense jsonb, p_payers jsonb, p_shares jsonb, p_expected_version int default null
) returns table (expense_id uuid, version int)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_id uuid := coalesce((p_expense ->> 'id')::uuid, gen_random_uuid());
  v_group_id uuid := (p_expense ->> 'group_id')::uuid;
  v_existing public.group_expenses;
  v_version int;
  v_action text;
  v_hash bytea;
  v_group_currency text;
  v_total bigint := (p_expense ->> 'total')::bigint;
  v_currency text := p_expense ->> 'currency';
  v_rate numeric := (p_expense ->> 'rate_to_group')::numeric;
  v_converted bigint;
  v_method text := p_expense ->> 'split_method';
  r record;
  v_client_amount text;
  v_client_group text;
begin
  if v_group_id is null or not public.is_group_member(v_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if jsonb_typeof(p_payers) is distinct from 'array' or jsonb_typeof(p_shares) is distinct from 'array' then
    raise exception 'payers and shares must be arrays' using errcode = '22023';
  end if;
  if exists (select 1 from public.groups where id = v_group_id and archived_at is not null) then
    raise exception 'group is archived' using errcode = 'PT409';
  end if;
  v_hash := sha256(convert_to(jsonb_build_object('expense', p_expense - 'id', 'payers', p_payers, 'shares', p_shares)::text, 'UTF8'));

  select * into v_existing from public.group_expenses where id = v_id for update;
  if found then
    if v_existing.group_id <> v_group_id then
      raise exception 'expense belongs to another group' using errcode = '42501';
    end if;
    if p_expected_version is null and v_existing.version = 1 and v_existing.created_by = v_uid
       and v_existing.deleted_at is null and v_existing.request_hash = v_hash then
      return query select v_id, 1;
      return;
    end if;
    if v_existing.created_by is distinct from v_uid and not public.is_group_admin(v_group_id) then
      raise exception 'only the creator or an admin can edit' using errcode = '42501';
    end if;
    if v_existing.deleted_at is not null then
      raise exception 'expense was deleted' using errcode = 'PT409';
    end if;
    if p_expected_version is null or p_expected_version <> v_existing.version then
      raise exception 'expense changed on another device' using errcode = 'PT409';
    end if;
  end if;

  select currency into v_group_currency from public.groups where id = v_group_id;
  if v_total is null or v_total <= 0 then
    raise exception 'total must be positive' using errcode = '22023';
  end if;
  if v_currency is distinct from v_group_currency and v_rate is null then
    raise exception 'group expense %: a rate to % is required', v_id, v_group_currency using errcode = '22023';
  end if;
  v_converted := public.convert_minor(v_total, v_currency, v_group_currency, v_rate);
  if (p_expense ->> 'total_group') is not null and (p_expense ->> 'total_group')::bigint <> v_converted then
    raise exception 'group expense %: converted total does not match the rate', v_id using errcode = '22023';
  end if;

  if v_existing.id is not null then
    update public.group_expenses set
      description = p_expense ->> 'description',
      occurred_on = (p_expense ->> 'occurred_on')::date,
      total = v_total,
      currency = v_currency,
      rate_to_group = v_rate,
      total_group = v_converted,
      split_method = v_method,
      request_hash = v_hash,
      version = v_existing.version + 1
    where id = v_id
    returning group_expenses.version into v_version;
    delete from public.group_expense_payers where group_expense_payers.expense_id = v_id;
    delete from public.group_expense_shares where group_expense_shares.expense_id = v_id;
    v_action := 'update';
  else
    insert into public.group_expenses (
      id, group_id, created_by, description, occurred_on, total, currency, rate_to_group, total_group, split_method, request_hash
    ) values (
      v_id, v_group_id, v_uid, p_expense ->> 'description', (p_expense ->> 'occurred_on')::date,
      v_total, v_currency, v_rate, v_converted, v_method, v_hash
    )
    returning group_expenses.version into v_version;
    v_action := 'create';
  end if;

  insert into public.group_expense_payers (expense_id, group_id, member_id, amount, amount_group)
  select v_id, v_group_id, (p ->> 'member_id')::uuid, (p ->> 'amount')::bigint, 0
  from jsonb_array_elements(p_payers) as p;

  insert into public.group_expense_shares (expense_id, group_id, member_id, weight, amount, amount_group)
  select v_id, v_group_id, (s ->> 'member_id')::uuid, (s ->> 'weight')::bigint, coalesce((s ->> 'amount')::bigint, 0), 0
  from jsonb_array_elements(p_shares) as s;

  if (select coalesce(sum(amount), 0) from public.group_expense_payers where expense_id = v_id) <> v_total then
    raise exception 'group expense %: payers must sum to the total', v_id using errcode = '22023';
  end if;
  if v_method = 'exact' or exists (select 1 from jsonb_array_elements(p_shares) s where s ? 'amount' and (s ->> 'amount') is not null) then
    if (select coalesce(sum(amount), 0) from public.group_expense_shares where expense_id = v_id) <> v_total then
      raise exception 'group expense %: shares must sum to the total', v_id using errcode = '22023';
    end if;
  end if;

  for r in select * from public.group_expense_expected(v_id) loop
    if r.row_kind = 'payer' then
      select p ->> 'amount_group' into v_client_group
      from jsonb_array_elements(p_payers) p where (p ->> 'member_id')::uuid = r.member;
      if v_client_group is not null and v_client_group::bigint <> r.expected_amount_group then
        raise exception 'group expense %: amount_group does not match the server computation', v_id using errcode = '22023';
      end if;
      update public.group_expense_payers set amount_group = r.expected_amount_group
      where group_expense_payers.expense_id = v_id and group_expense_payers.member_id = r.member;
    else
      select s ->> 'amount', s ->> 'amount_group' into v_client_amount, v_client_group
      from jsonb_array_elements(p_shares) s where (s ->> 'member_id')::uuid = r.member;
      if v_client_amount is not null and v_client_amount::bigint <> r.expected_amount then
        raise exception 'group expense %: share amounts do not match the split method', v_id using errcode = '22023';
      end if;
      if v_client_group is not null and v_client_group::bigint <> r.expected_amount_group then
        raise exception 'group expense %: amount_group does not match the server computation', v_id using errcode = '22023';
      end if;
      update public.group_expense_shares set amount = r.expected_amount, amount_group = r.expected_amount_group
      where group_expense_shares.expense_id = v_id and group_expense_shares.member_id = r.member;
    end if;
  end loop;

  perform public.log_group_event(v_group_id, 'expense', v_id, v_action,
    jsonb_build_object('expense', p_expense, 'payers', p_payers, 'shares', p_shares, 'version', v_version));
  return query select v_id, v_version;
end $$;

-- A4 — a settlement retried with the same id must carry the same content.
create or replace function public.record_settlement(
  p_group_id uuid, p_from_member uuid, p_to_member uuid, p_amount bigint, p_occurred_on date,
  p_note text default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_me uuid := public.my_member_id(p_group_id);
  v_id uuid := coalesce(p_id, gen_random_uuid());
  v_existing public.group_settlements;
begin
  if v_me is null then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if v_me not in (p_from_member, p_to_member) and not public.is_group_admin(p_group_id) then
    raise exception 'only the parties or an admin can record a settlement' using errcode = '42501';
  end if;
  select * into v_existing from public.group_settlements where id = v_id;
  if found then
    if v_existing.group_id = p_group_id and v_existing.from_member = p_from_member and v_existing.to_member = p_to_member
       and v_existing.amount = p_amount and v_existing.occurred_on = p_occurred_on and v_existing.note is not distinct from p_note then
      return v_id;
    end if;
    raise exception 'settlement id reused with a different payload' using errcode = 'PT409';
  end if;
  insert into public.group_settlements (id, group_id, from_member, to_member, amount, occurred_on, note, created_by)
  values (v_id, p_group_id, p_from_member, p_to_member, p_amount, p_occurred_on, p_note, v_uid);
  perform public.log_group_event(p_group_id, 'settlement', v_id, 'create',
    jsonb_build_object('from', p_from_member, 'to', p_to_member, 'amount', p_amount));
  return v_id;
end $$;

-- -----------------------------------------------------------------------------
-- A2 + A4 — Ledger: only post_transaction writes; reversals mirror the
-- original; voided_at is retired; same id/key with another payload conflicts.
-- -----------------------------------------------------------------------------

alter table public.transactions add column request_hash bytea;
-- Corrections are reversal transactions only. NOT VALID keeps any old row.
alter table public.transactions add constraint transactions_never_voided check (voided_at is null) not valid;

revoke insert on public.transactions, public.transaction_entries from authenticated;
revoke update (voided_at) on public.transactions from authenticated;

create or replace function public.post_transaction(p_tx jsonb, p_entries jsonb)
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
begin
  if v_id is null then
    raise exception 'transaction id is required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'entries must be an array' using errcode = '22023';
  end if;
  -- Identity of the request: everything except the client-chosen id and key.
  v_hash := sha256(convert_to((p_tx - 'id' - 'idempotency_key')::text || '|' || p_entries::text, 'UTF8'));

  -- Concurrent retries of one operation queue here instead of racing; id
  -- lock first, then key lock, so two requests can never wait on each other.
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

  -- Group links: only for groups the caller belongs to (FKs alone bypass RLS).
  -- A reversal is checked against its original instead (mirror rule below).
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
  end if;

  insert into public.transactions (
    id, user_id, kind, occurred_on, occurred_time, description, tags, idempotency_key, commitment_id, income_source_id,
    debt_id, group_expense_id, group_settlement_id, unplanned_essential, installment_count,
    installment_first_due, reverses_id, request_hash
  ) values (
    v_id, v_uid, p_tx ->> 'kind', (p_tx ->> 'occurred_on')::date, (p_tx ->> 'occurred_time')::time,
    p_tx ->> 'description',
    coalesce(array(select jsonb_array_elements_text(coalesce(p_tx -> 'tags', '[]'::jsonb))), '{}'), v_key,
    (p_tx ->> 'commitment_id')::uuid, (p_tx ->> 'income_source_id')::uuid, (p_tx ->> 'debt_id')::uuid,
    (p_tx ->> 'group_expense_id')::uuid, (p_tx ->> 'group_settlement_id')::uuid,
    coalesce((p_tx ->> 'unplanned_essential')::boolean, false),
    (p_tx ->> 'installment_count')::smallint, (p_tx ->> 'installment_first_due')::date,
    v_reverses, v_hash
  );

  -- user_id comes from the session; composite FKs (wallet_id, user_id) etc.
  -- reject another user's wallets, categories and counterparties.
  insert into public.transaction_entries (
    transaction_id, user_id, account_type, wallet_id, category_id, counterparty_id, group_id, amount, currency
  )
  select v_id, v_uid, e ->> 'account_type', (e ->> 'wallet_id')::uuid, (e ->> 'category_id')::uuid,
         (e ->> 'counterparty_id')::uuid, (e ->> 'group_id')::uuid, (e ->> 'amount')::bigint, e ->> 'currency'
  from jsonb_array_elements(p_entries) as e;

  return query select v_id, false;
end $$;

-- -----------------------------------------------------------------------------
-- A5 — Commitment instances are identified by the scheduled date. The due date
-- (after the business-day shift) may move when holidays or the policy change,
-- and two scheduled dates may share one due date.
-- -----------------------------------------------------------------------------

alter table public.commitment_instances add column scheduled_on date;
update public.commitment_instances set scheduled_on = due_on;
alter table public.commitment_instances alter column scheduled_on set not null;
alter table public.commitment_instances drop constraint commitment_instances_pkey;
alter table public.commitment_instances add primary key (commitment_id, scheduled_on);
create index commitment_instances_due_idx on public.commitment_instances (commitment_id, due_on);

-- -----------------------------------------------------------------------------
-- i18n — BCP 47 subset: language (2–3 letters), optional Script, optional
-- REGION (2 letters or 3 digits): tr-TR, en, zh-Hans, zh-Hans-CN, es-419.
-- Language, region, time zone and default currency stay separate settings.
-- -----------------------------------------------------------------------------

alter table public.profiles drop constraint profiles_locale_check;
alter table public.profiles add constraint profiles_locale_check
  check (locale ~ '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$');

-- -----------------------------------------------------------------------------
-- Privileges for objects created in this file
-- -----------------------------------------------------------------------------

revoke execute on function
  public.trg_enforce_selectable_currency(),
  public.div_round_half_even(numeric, numeric),
  public.pow10(int),
  public.allocate_minor(bigint, bigint[]),
  public.convert_minor(bigint, text, text, numeric),
  public.group_expense_converted_total(uuid),
  public.group_expense_expected(uuid)
  from public, anon, authenticated;
