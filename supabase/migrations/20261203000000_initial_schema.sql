-- =============================================================================
-- Tempo — initial schema
--
-- Conventions
--   * Money: bigint minor units (kuruş, cent). Never float/numeric for amounts.
--   * Currency: ISO-4217 char(3). Calendar days: `date` in the user's local zone.
--   * Personal data: every row has user_id; RLS = "own rows only".
--   * Group data: visible to active members only (public.is_group_member).
--     Group members never see each other's personal tables.
--   * Ledger: double entry. Entries of a transaction sum to zero per currency
--     (deferred constraint trigger). Entries are immutable; corrections are
--     reversal transactions.
--   * Multi-table writes go through RPCs because PostgREST runs one statement
--     per request; deferred checks run at commit.
--   * Errors: 22023 invalid input (400), 42501 forbidden (403),
--     PT409 conflict (PostgREST maps PTxxx to HTTP xxx), 28000 unauthenticated.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Mirrors packages/financial-engine/src/currency.ts (MINOR_DIGITS).
create function public.currency_minor_digits(code text) returns int
language sql immutable set search_path = '' as $$
  select case
    when code in ('JPY', 'KRW') then 0
    when code in ('KWD', 'BHD', 'OMR', 'JOD', 'TND') then 3
    else 2
  end
$$;

create function public.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return v_uid;
end $$;

-- -----------------------------------------------------------------------------
-- Profiles & settings
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  locale text not null default 'tr-TR' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  default_currency char(3) not null default 'TRY' check (default_currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Europe/Istanbul' check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  cycle_type text not null default 'monthly' check (cycle_type in ('monthly', 'fixed_length')),
  payday smallint default 1 check (payday between 1 and 31),
  payday_adjust text not null default 'none'
    check (payday_adjust in ('none', 'previous_business_day', 'next_business_day')),
  fixed_anchor date,
  fixed_length_days smallint check (fixed_length_days between 7 and 62),
  include_estimated_income boolean not null default false,
  installment_policy text not null default 'spread' check (installment_policy in ('spread', 'upfront')),
  pace_thresholds jsonb not null default '{}'::jsonb check (jsonb_typeof(pace_thresholds) = 'object'),
  updated_at timestamptz not null default now(),
  check (
    (cycle_type = 'monthly' and payday is not null)
    or (cycle_type = 'fixed_length' and fixed_anchor is not null and fixed_length_days is not null)
  )
);

-- -----------------------------------------------------------------------------
-- Personal master data
-- -----------------------------------------------------------------------------

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('cash', 'bank', 'credit_card', 'savings', 'digital_wallet', 'other')),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  is_spendable boolean not null default true,
  -- credit cards only
  credit_limit bigint check (credit_limit > 0),
  statement_day smallint check (statement_day between 1 and 31),
  payment_due_day smallint check (payment_due_day between 1 and 31),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (kind = 'credit_card' or (credit_limit is null and statement_day is null and payment_due_day is null))
);
create index wallets_user_idx on public.wallets (user_id);

-- Default categories carry a system_key and no name: the app renders the
-- localized label (i18n). A user-given name overrides it.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  system_key text check (system_key ~ '^[a-z_]{2,40}$'),
  name text check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('income', 'expense')),
  spending_class text check (spending_class in ('fixed', 'variable', 'discretionary')),
  pace_exempt boolean not null default false,
  icon text check (char_length(icon) <= 40),
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  parent_id uuid,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, system_key),
  foreign key (parent_id, user_id) references public.categories (id, user_id),
  check (name is not null or system_key is not null),
  check ((kind = 'expense') = (spending_class is not null)),
  check (parent_id is distinct from id)
);

-- People the user lends to / borrows from. Private address book: never linked
-- to other accounts.
create table public.counterparties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index counterparties_user_idx on public.counterparties (user_id);

-- -----------------------------------------------------------------------------
-- Groups (shared expenses)
-- -----------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 280),
  kind text not null default 'other'
    check (kind in ('trip', 'home', 'couple', 'family', 'dining', 'purchase', 'event', 'business', 'other')),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  budget_amount bigint check (budget_amount > 0),
  starts_on date,
  ends_on date,
  cover_path text check (char_length(cover_path) <= 200),
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- user_id is null for placeholder members (people without the app) and for
-- members whose account was deleted; balances stay consistent either way.
create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 60),
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  personal_budget bigint check (personal_budget > 0),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, id)
);
create unique index group_members_active_user_uq
  on public.group_members (group_id, user_id) where user_id is not null and left_at is null;
create index group_members_user_idx on public.group_members (user_id) where user_id is not null;

create function public.is_group_member(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = (select auth.uid()) and m.left_at is null
  )
$$;

create function public.is_group_admin(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = (select auth.uid()) and m.left_at is null
      and m.role in ('owner', 'admin')
  )
$$;

create function public.my_member_id(p_group_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.group_members m
  where m.group_id = p_group_id and m.user_id = (select auth.uid()) and m.left_at is null
$$;

-- Invite links: only the sha256 of the token is stored; the token is shown
-- once to the creator. Time-limited, use-limited, revocable.
create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  token_hash bytea not null unique,
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null,
  max_uses int not null default 1 check (max_uses between 1 and 50),
  use_count int not null default 0 check (use_count >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (use_count <= max_uses),
  check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);
create index group_invites_group_idx on public.group_invites (group_id);

create table public.group_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  description text not null check (char_length(description) between 1 and 120),
  occurred_on date not null,
  total bigint not null check (total > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  -- units of group currency per 1 unit of `currency`, snapshotted at entry time
  rate_to_group numeric(24, 12) check (rate_to_group > 0),
  total_group bigint not null check (total_group > 0),
  split_method text not null check (split_method in ('equal', 'exact', 'percent', 'shares')),
  version int not null default 1 check (version >= 1),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, id)
);
create index group_expenses_group_date_idx on public.group_expenses (group_id, occurred_on desc);

-- amount: in the expense currency; amount_group: converted, as computed by the
-- financial engine (allocate) so both sides sum exactly.
create table public.group_expense_payers (
  expense_id uuid not null,
  group_id uuid not null,
  member_id uuid not null,
  amount bigint not null check (amount > 0),
  amount_group bigint not null check (amount_group >= 0),
  primary key (expense_id, member_id),
  foreign key (group_id, expense_id) references public.group_expenses (group_id, id) on delete cascade,
  foreign key (group_id, member_id) references public.group_members (group_id, id)
);
create index group_expense_payers_member_idx on public.group_expense_payers (group_id, member_id);

-- weight: basis points (percent), share count (shares) or null (equal/exact).
create table public.group_expense_shares (
  expense_id uuid not null,
  group_id uuid not null,
  member_id uuid not null,
  weight bigint check (weight >= 0),
  amount bigint not null check (amount >= 0),
  amount_group bigint not null check (amount_group >= 0),
  primary key (expense_id, member_id),
  foreign key (group_id, expense_id) references public.group_expenses (group_id, id) on delete cascade,
  foreign key (group_id, member_id) references public.group_members (group_id, id)
);
create index group_expense_shares_member_idx on public.group_expense_shares (group_id, member_id);

-- Amounts are in the group currency. A settlement affects balances only once
-- the receiving side confirms it.
create table public.group_settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_member uuid not null,
  to_member uuid not null,
  amount bigint not null check (amount > 0),
  occurred_on date not null,
  note text check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  created_by uuid references public.profiles (id) on delete set null,
  responded_by uuid references public.profiles (id) on delete set null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, id),
  foreign key (group_id, from_member) references public.group_members (group_id, id),
  foreign key (group_id, to_member) references public.group_members (group_id, id),
  check (from_member <> to_member),
  check ((status = 'pending') = (responded_at is null))
);
create index group_settlements_group_idx on public.group_settlements (group_id, created_at desc);

create table public.audit_events (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  entity text not null check (entity in ('group', 'member', 'expense', 'settlement', 'invite')),
  entity_id uuid not null,
  action text not null check (action in ('create', 'update', 'delete', 'join', 'leave', 'confirm', 'reject', 'revoke')),
  snapshot jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_group_idx on public.audit_events (group_id, created_at desc);

create function public.log_group_event(
  p_group_id uuid, p_entity text, p_entity_id uuid, p_action text, p_snapshot jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_events (group_id, actor_id, entity, entity_id, action, snapshot)
  values (p_group_id, auth.uid(), p_entity, p_entity_id, p_action, p_snapshot)
$$;

-- -----------------------------------------------------------------------------
-- Planning: commitments, income sources, goals, budgets
-- -----------------------------------------------------------------------------

-- recurrence mirrors the engine's RecurrenceRule (validated by the engine).
create table public.commitments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('rent', 'dues', 'bill', 'subscription', 'loan', 'installment', 'insurance', 'other')),
  category_id uuid,
  wallet_id uuid,
  amount bigint not null check (amount > 0),
  amount_is_estimate boolean not null default false,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  recurrence jsonb not null check (
    jsonb_typeof(recurrence) = 'object'
    and recurrence ->> 'freq' in ('daily', 'weekly', 'monthly', 'yearly')
    and recurrence ? 'start'
  ),
  cash_impact boolean not null default true,
  reminder_days_before smallint check (reminder_days_before between 0 and 14),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id)
);
create index commitments_user_idx on public.commitments (user_id);

create table public.income_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  amount bigint not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  certainty text not null default 'confirmed' check (certainty in ('confirmed', 'estimated')),
  recurrence jsonb check (
    recurrence is null
    or (jsonb_typeof(recurrence) = 'object'
        and recurrence ->> 'freq' in ('daily', 'weekly', 'monthly', 'yearly')
        and recurrence ? 'start')
  ),
  category_id uuid,
  wallet_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id)
);
create index income_sources_user_idx on public.income_sources (user_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target_amount bigint not null check (target_amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  deadline date,
  priority smallint not null default 1 check (priority between 1 and 99),
  planned_monthly bigint check (planned_monthly > 0),
  wallet_id uuid,
  starts_on date,
  icon text check (char_length(icon) <= 40),
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  completed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id)
);
create index goals_user_idx on public.goals (user_id);

create table public.category_budgets (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null,
  limit_amount bigint not null check (limit_amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  warn_at_bp smallint not null default 8000 check (warn_at_bp between 1 and 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  counterparty_id uuid not null,
  direction text not null check (direction in ('lent', 'borrowed')),
  principal bigint not null check (principal > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_on date not null,
  due_on date,
  note text check (char_length(note) <= 200),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (counterparty_id, user_id) references public.counterparties (id, user_id),
  check (due_on is null or due_on >= created_on)
);
create index debts_user_idx on public.debts (user_id);

create table public.debt_installments (
  debt_id uuid not null,
  user_id uuid not null,
  seq smallint not null check (seq between 1 and 120),
  due_on date not null,
  amount bigint not null check (amount > 0),
  primary key (debt_id, seq),
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- Ledger
-- -----------------------------------------------------------------------------

-- id is generated on the device (offline-first); re-posting the same id or
-- idempotency_key is a no-op (see post_transaction).
create table public.transactions (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in (
    'income', 'expense', 'transfer', 'lend', 'borrow', 'repayment_in', 'repayment_out',
    'refund', 'opening_balance', 'adjustment', 'group_share', 'group_settlement'
  )),
  occurred_on date not null,
  occurred_time time,
  description text check (char_length(description) <= 200),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  idempotency_key text check (char_length(idempotency_key) between 8 and 120),
  commitment_id uuid,
  income_source_id uuid,
  debt_id uuid,
  group_expense_id uuid references public.group_expenses (id) on delete set null,
  group_settlement_id uuid references public.group_settlements (id) on delete set null,
  unplanned_essential boolean not null default false,
  installment_count smallint check (installment_count between 2 and 48),
  installment_first_due date,
  reverses_id uuid,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, idempotency_key),
  foreign key (commitment_id, user_id) references public.commitments (id, user_id),
  foreign key (income_source_id, user_id) references public.income_sources (id, user_id),
  foreign key (debt_id, user_id) references public.debts (id, user_id),
  foreign key (reverses_id, user_id) references public.transactions (id, user_id),
  check ((installment_count is null) = (installment_first_due is null)),
  check (installment_count is null or kind = 'expense'),
  check (reverses_id is distinct from id)
);
create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc);
create index transactions_user_updated_idx on public.transactions (user_id, updated_at);
create unique index transactions_single_reversal_uq on public.transactions (reverses_id) where reverses_id is not null;

create table public.transaction_entries (
  id bigint generated always as identity primary key,
  transaction_id uuid not null,
  user_id uuid not null,
  account_type text not null check (account_type in ('wallet', 'category', 'counterparty', 'group', 'equity', 'fx')),
  wallet_id uuid,
  category_id uuid,
  counterparty_id uuid,
  group_id uuid references public.groups (id),
  amount bigint not null check (amount <> 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade,
  foreign key (wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (counterparty_id, user_id) references public.counterparties (id, user_id),
  check ((account_type = 'wallet') = (wallet_id is not null)),
  check ((account_type = 'category') = (category_id is not null)),
  check ((account_type = 'counterparty') = (counterparty_id is not null)),
  check ((account_type = 'group') = (group_id is not null))
);
create index transaction_entries_tx_idx on public.transaction_entries (transaction_id);
create index transaction_entries_wallet_idx on public.transaction_entries (user_id, wallet_id) where wallet_id is not null;
create index transaction_entries_category_idx on public.transaction_entries (user_id, category_id) where category_id is not null;

-- Overrides for single occurrences of a commitment (paid / skipped / amount).
-- Occurrences without a row are "upcoming" at the rule's amount.
create table public.commitment_instances (
  commitment_id uuid not null,
  user_id uuid not null,
  due_on date not null,
  amount bigint not null check (amount > 0),
  status text not null default 'upcoming' check (status in ('upcoming', 'paid', 'skipped')),
  transaction_id uuid,
  updated_at timestamptz not null default now(),
  primary key (commitment_id, due_on),
  foreign key (commitment_id, user_id) references public.commitments (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id),
  check (transaction_id is null or status = 'paid')
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  user_id uuid not null,
  amount bigint not null check (amount <> 0),
  occurred_on date not null,
  note text check (char_length(note) <= 200),
  transaction_id uuid,
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id)
);
create index goal_contributions_goal_idx on public.goal_contributions (goal_id);

create table public.debt_events (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null,
  user_id uuid not null,
  type text not null check (type in ('payment', 'extension', 'forgiveness')),
  occurred_on date not null,
  amount bigint check (amount > 0),
  new_due_on date,
  transaction_id uuid,
  created_at timestamptz not null default now(),
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete cascade,
  foreign key (transaction_id, user_id) references public.transactions (id, user_id),
  check ((type = 'extension') = (new_due_on is not null)),
  check ((type = 'extension') = (amount is null))
);
create index debt_events_debt_idx on public.debt_events (debt_id);

-- -----------------------------------------------------------------------------
-- Integrity triggers
-- -----------------------------------------------------------------------------

-- Ledger: >= 2 entries, balanced per currency, wallet currency respected.
create function public.check_transaction_balance(p_transaction_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
  v_unbalanced text;
  v_wallet_mismatch int;
begin
  if not exists (select 1 from public.transactions where id = p_transaction_id) then
    return;
  end if;
  select count(*) into v_count from public.transaction_entries where transaction_id = p_transaction_id;
  if v_count < 2 then
    raise exception 'transaction % needs at least two entries', p_transaction_id using errcode = '23514';
  end if;
  select string_agg(currency, ',') into v_unbalanced from (
    select currency from public.transaction_entries
    where transaction_id = p_transaction_id
    group by currency having sum(amount) <> 0
  ) s;
  if v_unbalanced is not null then
    raise exception 'transaction % is unbalanced in %', p_transaction_id, v_unbalanced using errcode = '23514';
  end if;
  select count(*) into v_wallet_mismatch
  from public.transaction_entries e join public.wallets w on w.id = e.wallet_id
  where e.transaction_id = p_transaction_id and e.currency <> w.currency;
  if v_wallet_mismatch > 0 then
    raise exception 'transaction % uses a currency different from its wallet', p_transaction_id using errcode = '23514';
  end if;
end $$;

create function public.trg_check_transaction_balance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'transactions' then
    perform public.check_transaction_balance(new.id);
  else
    perform public.check_transaction_balance(new.transaction_id);
  end if;
  return null;
end $$;

create constraint trigger transactions_balanced
  after insert on public.transactions
  deferrable initially deferred
  for each row execute function public.trg_check_transaction_balance();

create constraint trigger transaction_entries_balanced
  after insert on public.transaction_entries
  deferrable initially deferred
  for each row execute function public.trg_check_transaction_balance();

-- Group expense: payers and shares sum to the total in both currencies; the
-- converted total matches the stored rate within one minor unit.
create function public.check_group_expense(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.group_expenses;
  v_group_currency text;
  v_paid bigint;
  v_paid_group bigint;
  v_shared bigint;
  v_shared_group bigint;
  v_expected numeric;
begin
  select * into e from public.group_expenses where id = p_expense_id;
  if not found then
    return;
  end if;
  select currency into v_group_currency from public.groups where id = e.group_id;
  select coalesce(sum(amount), 0), coalesce(sum(amount_group), 0) into v_paid, v_paid_group
  from public.group_expense_payers where expense_id = e.id;
  select coalesce(sum(amount), 0), coalesce(sum(amount_group), 0) into v_shared, v_shared_group
  from public.group_expense_shares where expense_id = e.id;
  if v_paid <> e.total or v_paid_group <> e.total_group then
    raise exception 'group expense %: payers must sum to the total', e.id using errcode = '23514';
  end if;
  if v_shared <> e.total or v_shared_group <> e.total_group then
    raise exception 'group expense %: shares must sum to the total', e.id using errcode = '23514';
  end if;
  if e.currency = v_group_currency then
    if e.rate_to_group is not null or e.total_group <> e.total then
      raise exception 'group expense %: same-currency expense cannot carry a rate', e.id using errcode = '23514';
    end if;
  else
    if e.rate_to_group is null then
      raise exception 'group expense %: a rate to % is required', e.id, v_group_currency using errcode = '23514';
    end if;
    v_expected := e.total * e.rate_to_group
      * power(10::numeric, public.currency_minor_digits(v_group_currency) - public.currency_minor_digits(e.currency));
    if abs(e.total_group - v_expected) > 1 then
      raise exception 'group expense %: converted total does not match the rate', e.id using errcode = '23514';
    end if;
  end if;
end $$;

create function public.trg_check_group_expense() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := coalesce(to_jsonb(new), to_jsonb(old));
begin
  perform public.check_group_expense(
    (v_row ->> case when tg_table_name = 'group_expenses' then 'id' else 'expense_id' end)::uuid
  );
  return null;
end $$;

create constraint trigger group_expenses_consistent
  after insert or update on public.group_expenses
  deferrable initially deferred
  for each row execute function public.trg_check_group_expense();

create constraint trigger group_expense_payers_consistent
  after insert or update or delete on public.group_expense_payers
  deferrable initially deferred
  for each row execute function public.trg_check_group_expense();

create constraint trigger group_expense_shares_consistent
  after insert or update or delete on public.group_expense_shares
  deferrable initially deferred
  for each row execute function public.trg_check_group_expense();

-- Debts: repayments + forgiveness can never exceed the principal.
create function public.trg_check_debt_total() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_principal bigint;
  v_settled bigint;
begin
  select principal into v_principal from public.debts where id = new.debt_id;
  select coalesce(sum(amount), 0) into v_settled from public.debt_events
  where debt_id = new.debt_id and type in ('payment', 'forgiveness');
  if v_settled > v_principal then
    raise exception 'debt %: repayments exceed the principal', new.debt_id using errcode = '23514';
  end if;
  return null;
end $$;

create constraint trigger debt_events_within_principal
  after insert or update on public.debt_events
  deferrable initially deferred
  for each row execute function public.trg_check_debt_total();

-- Goals: withdrawals can never exceed what was saved.
create function public.trg_check_goal_balance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select coalesce(sum(amount), 0) from public.goal_contributions where goal_id = new.goal_id) < 0 then
    raise exception 'goal %: withdrawals exceed the saved amount', new.goal_id using errcode = '23514';
  end if;
  return null;
end $$;

create constraint trigger goal_contributions_non_negative
  after insert or update on public.goal_contributions
  deferrable initially deferred
  for each row execute function public.trg_check_goal_balance();

-- updated_at maintenance
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'budget_settings', 'wallets', 'categories', 'counterparties', 'groups',
    'group_members', 'group_expenses', 'group_settlements', 'commitments', 'income_sources',
    'goals', 'category_budgets', 'debts', 'transactions', 'commitment_instances'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_updated_at', t
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- New users: profile, settings and default categories
-- -----------------------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 60));
  insert into public.budget_settings (user_id) values (new.id);
  insert into public.categories (user_id, system_key, kind, spending_class, pace_exempt, sort_order)
  select new.id, c.key, c.kind, c.class, c.exempt, c.ord
  from (values
    ('rent', 'expense', 'fixed', false, 10),
    ('dues', 'expense', 'fixed', false, 20),
    ('electricity', 'expense', 'fixed', false, 30),
    ('water', 'expense', 'fixed', false, 40),
    ('natural_gas', 'expense', 'fixed', false, 50),
    ('internet', 'expense', 'fixed', false, 60),
    ('phone', 'expense', 'fixed', false, 70),
    ('subscriptions', 'expense', 'fixed', false, 80),
    ('education', 'expense', 'fixed', false, 90),
    ('groceries', 'expense', 'variable', false, 100),
    ('health', 'expense', 'variable', true, 110),
    ('transport', 'expense', 'variable', false, 120),
    ('fuel', 'expense', 'variable', false, 130),
    ('vehicle_maintenance', 'expense', 'variable', true, 140),
    ('pets', 'expense', 'variable', false, 150),
    ('dining', 'expense', 'discretionary', false, 200),
    ('coffee', 'expense', 'discretionary', false, 210),
    ('fitness', 'expense', 'discretionary', false, 220),
    ('entertainment', 'expense', 'discretionary', false, 230),
    ('shopping', 'expense', 'discretionary', false, 240),
    ('clothing', 'expense', 'discretionary', false, 250),
    ('technology', 'expense', 'discretionary', false, 260),
    ('travel', 'expense', 'discretionary', false, 270),
    ('gifts', 'expense', 'discretionary', false, 280),
    ('other_expense', 'expense', 'variable', false, 290),
    ('salary', 'income', null, false, 300),
    ('freelance', 'income', null, false, 310),
    ('side_income', 'income', null, false, 320),
    ('gift_income', 'income', null, false, 330),
    ('other_income', 'income', null, false, 390)
  ) as c(key, kind, class, exempt, ord);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- RPCs
-- -----------------------------------------------------------------------------

-- Posts a balanced transaction atomically. Idempotent by id or idempotency_key.
-- Runs as the caller: RLS and composite FKs enforce ownership.
create function public.post_transaction(p_tx jsonb, p_entries jsonb)
returns table (transaction_id uuid, duplicate boolean)
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := public.require_user();
  v_id uuid := (p_tx ->> 'id')::uuid;
  v_key text := p_tx ->> 'idempotency_key';
  v_existing uuid;
begin
  if v_id is null then
    raise exception 'transaction id is required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'entries must be an array' using errcode = '22023';
  end if;
  select t.id into v_existing from public.transactions t
  where t.user_id = v_uid and (t.id = v_id or (v_key is not null and t.idempotency_key = v_key))
  limit 1;
  if v_existing is not null then
    return query select v_existing, true;
    return;
  end if;

  insert into public.transactions (
    id, user_id, kind, occurred_on, occurred_time, description, tags, idempotency_key, commitment_id, income_source_id,
    debt_id, group_expense_id, group_settlement_id, unplanned_essential, installment_count,
    installment_first_due, reverses_id
  ) values (
    v_id, v_uid, p_tx ->> 'kind', (p_tx ->> 'occurred_on')::date, (p_tx ->> 'occurred_time')::time,
    p_tx ->> 'description',
    coalesce(array(select jsonb_array_elements_text(coalesce(p_tx -> 'tags', '[]'::jsonb))), '{}'), v_key,
    (p_tx ->> 'commitment_id')::uuid, (p_tx ->> 'income_source_id')::uuid, (p_tx ->> 'debt_id')::uuid,
    (p_tx ->> 'group_expense_id')::uuid, (p_tx ->> 'group_settlement_id')::uuid,
    coalesce((p_tx ->> 'unplanned_essential')::boolean, false),
    (p_tx ->> 'installment_count')::smallint, (p_tx ->> 'installment_first_due')::date,
    (p_tx ->> 'reverses_id')::uuid
  );

  insert into public.transaction_entries (
    transaction_id, user_id, account_type, wallet_id, category_id, counterparty_id, group_id, amount, currency
  )
  select v_id, v_uid, e ->> 'account_type', (e ->> 'wallet_id')::uuid, (e ->> 'category_id')::uuid,
         (e ->> 'counterparty_id')::uuid, (e ->> 'group_id')::uuid, (e ->> 'amount')::bigint, e ->> 'currency'
  from jsonb_array_elements(p_entries) as e;

  return query select v_id, false;
end $$;

create function public.create_group(p_name text, p_currency text, p_kind text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_group_id uuid;
  v_name text := coalesce(nullif(trim(p_display_name), ''), (select display_name from public.profiles where id = v_uid));
begin
  if v_name is null then
    raise exception 'display name is required' using errcode = '22023';
  end if;
  insert into public.groups (name, currency, kind, created_by)
  values (trim(p_name), p_currency, coalesce(p_kind, 'other'), v_uid)
  returning id into v_group_id;
  insert into public.group_members (group_id, user_id, display_name, role)
  values (v_group_id, v_uid, left(v_name, 60), 'owner');
  perform public.log_group_event(v_group_id, 'group', v_group_id, 'create',
    jsonb_build_object('name', trim(p_name), 'currency', p_currency));
  return v_group_id;
end $$;

create function public.create_group_invite(p_group_id uuid, p_ttl_hours int default 72, p_max_uses int default 1)
returns table (invite_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_token text;
  v_id uuid;
  v_expires timestamptz;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'only group admins can invite' using errcode = '42501';
  end if;
  if p_ttl_hours is null or p_ttl_hours not between 1 and 720 then
    raise exception 'ttl must be between 1 and 720 hours' using errcode = '22023';
  end if;
  -- 244 random bits from two v4 UUIDs; only the hash is stored.
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_expires := now() + make_interval(hours => p_ttl_hours);
  insert into public.group_invites (group_id, token_hash, created_by, expires_at, max_uses)
  values (p_group_id, sha256(convert_to(v_token, 'UTF8')), v_uid, v_expires, coalesce(p_max_uses, 1))
  returning id into v_id;
  perform public.log_group_event(p_group_id, 'invite', v_id, 'create',
    jsonb_build_object('expires_at', v_expires, 'max_uses', coalesce(p_max_uses, 1)));
  return query select v_id, v_token, v_expires;
end $$;

-- Same error for unknown, expired, revoked and used-up tokens (no oracle).
create function public.accept_group_invite(p_token text, p_display_name text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_invite public.group_invites;
  v_name text;
  v_member_id uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invite is invalid or expired' using errcode = '22023';
  end if;
  select * into v_invite from public.group_invites
  where token_hash = sha256(convert_to(p_token, 'UTF8'))
  for update;
  if not found or v_invite.revoked_at is not null or v_invite.expires_at <= now()
     or v_invite.use_count >= v_invite.max_uses then
    raise exception 'invite is invalid or expired' using errcode = '22023';
  end if;
  if exists (select 1 from public.group_members
             where group_id = v_invite.group_id and user_id = v_uid and left_at is null) then
    return v_invite.group_id;
  end if;
  v_name := coalesce(nullif(trim(p_display_name), ''), (select display_name from public.profiles where id = v_uid));
  if v_name is null then
    raise exception 'display name is required' using errcode = '22023';
  end if;
  insert into public.group_members (group_id, user_id, display_name, role)
  values (v_invite.group_id, v_uid, left(v_name, 60), 'member')
  returning id into v_member_id;
  update public.group_invites set use_count = use_count + 1 where id = v_invite.id;
  perform public.log_group_event(v_invite.group_id, 'member', v_member_id, 'join',
    jsonb_build_object('display_name', left(v_name, 60), 'invite_id', v_invite.id));
  return v_invite.group_id;
end $$;

create function public.revoke_group_invite(p_invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_group_id uuid;
begin
  perform public.require_user();
  select group_id into v_group_id from public.group_invites where id = p_invite_id;
  if v_group_id is null or not public.is_group_admin(v_group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.group_invites set revoked_at = coalesce(revoked_at, now()) where id = p_invite_id;
  perform public.log_group_event(v_group_id, 'invite', p_invite_id, 'revoke', null);
end $$;

-- Creates or edits a group expense with its payers and shares in one
-- transaction. Edits need the expected version (optimistic concurrency) and
-- are allowed for the creator or a group admin.
create function public.save_group_expense(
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

  select * into v_existing from public.group_expenses where id = v_id for update;
  if found then
    if v_existing.group_id <> v_group_id then
      raise exception 'expense belongs to another group' using errcode = '42501';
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
    update public.group_expenses set
      description = p_expense ->> 'description',
      occurred_on = (p_expense ->> 'occurred_on')::date,
      total = (p_expense ->> 'total')::bigint,
      currency = p_expense ->> 'currency',
      rate_to_group = (p_expense ->> 'rate_to_group')::numeric,
      total_group = (p_expense ->> 'total_group')::bigint,
      split_method = p_expense ->> 'split_method',
      version = v_existing.version + 1
    where id = v_id
    returning group_expenses.version into v_version;
    delete from public.group_expense_payers where group_expense_payers.expense_id = v_id;
    delete from public.group_expense_shares where group_expense_shares.expense_id = v_id;
    v_action := 'update';
  else
    insert into public.group_expenses (
      id, group_id, created_by, description, occurred_on, total, currency, rate_to_group, total_group, split_method
    ) values (
      v_id, v_group_id, v_uid, p_expense ->> 'description', (p_expense ->> 'occurred_on')::date,
      (p_expense ->> 'total')::bigint, p_expense ->> 'currency', (p_expense ->> 'rate_to_group')::numeric,
      (p_expense ->> 'total_group')::bigint, p_expense ->> 'split_method'
    )
    returning group_expenses.version into v_version;
    v_action := 'create';
  end if;

  insert into public.group_expense_payers (expense_id, group_id, member_id, amount, amount_group)
  select v_id, v_group_id, (p ->> 'member_id')::uuid, (p ->> 'amount')::bigint, (p ->> 'amount_group')::bigint
  from jsonb_array_elements(p_payers) as p;

  insert into public.group_expense_shares (expense_id, group_id, member_id, weight, amount, amount_group)
  select v_id, v_group_id, (s ->> 'member_id')::uuid, (s ->> 'weight')::bigint, (s ->> 'amount')::bigint,
         (s ->> 'amount_group')::bigint
  from jsonb_array_elements(p_shares) as s;

  perform public.log_group_event(v_group_id, 'expense', v_id, v_action,
    jsonb_build_object('expense', p_expense, 'payers', p_payers, 'shares', p_shares, 'version', v_version));
  return query select v_id, v_version;
end $$;

create function public.delete_group_expense(p_expense_id uuid, p_expected_version int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_existing public.group_expenses;
begin
  select * into v_existing from public.group_expenses where id = p_expense_id for update;
  if not found or not public.is_group_member(v_existing.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_existing.created_by is distinct from v_uid and not public.is_group_admin(v_existing.group_id) then
    raise exception 'only the creator or an admin can delete' using errcode = '42501';
  end if;
  if v_existing.deleted_at is not null then
    return;
  end if;
  if p_expected_version is distinct from v_existing.version then
    raise exception 'expense changed on another device' using errcode = 'PT409';
  end if;
  update public.group_expenses set deleted_at = now(), version = version + 1 where id = p_expense_id;
  perform public.log_group_event(v_existing.group_id, 'expense', p_expense_id, 'delete',
    jsonb_build_object('description', v_existing.description, 'total', v_existing.total, 'currency', v_existing.currency));
end $$;

-- Either party may record a settlement; the receiving member (or an admin when
-- the receiver is a placeholder) confirms it.
create function public.record_settlement(
  p_group_id uuid, p_from_member uuid, p_to_member uuid, p_amount bigint, p_occurred_on date,
  p_note text default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_me uuid := public.my_member_id(p_group_id);
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  if v_me is null then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if v_me not in (p_from_member, p_to_member) and not public.is_group_admin(p_group_id) then
    raise exception 'only the parties or an admin can record a settlement' using errcode = '42501';
  end if;
  if exists (select 1 from public.group_settlements where id = v_id) then
    return v_id;
  end if;
  insert into public.group_settlements (id, group_id, from_member, to_member, amount, occurred_on, note, created_by)
  values (v_id, p_group_id, p_from_member, p_to_member, p_amount, p_occurred_on, p_note, v_uid);
  perform public.log_group_event(p_group_id, 'settlement', v_id, 'create',
    jsonb_build_object('from', p_from_member, 'to', p_to_member, 'amount', p_amount));
  return v_id;
end $$;

create function public.respond_to_settlement(p_settlement_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_s public.group_settlements;
  v_receiver_user uuid;
begin
  select * into v_s from public.group_settlements where id = p_settlement_id for update;
  if not found or not public.is_group_member(v_s.group_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_s.status <> 'pending' then
    raise exception 'settlement was already answered' using errcode = 'PT409';
  end if;
  select user_id into v_receiver_user from public.group_members where id = v_s.to_member;
  if not (
    v_receiver_user = v_uid
    or (v_receiver_user is null and public.is_group_admin(v_s.group_id))
  ) then
    raise exception 'only the receiver can confirm' using errcode = '42501';
  end if;
  update public.group_settlements
  set status = case when p_accept then 'confirmed' else 'rejected' end,
      responded_by = v_uid, responded_at = now()
  where id = p_settlement_id;
  perform public.log_group_event(v_s.group_id, 'settlement', p_settlement_id,
    case when p_accept then 'confirm' else 'reject' end, null);
end $$;

-- Balances in the group currency (positive = is owed). Runs as the caller, so
-- non-members get no rows. Mirrors financial-engine groupBalances().
create function public.group_balances(p_group_id uuid)
returns table (member_id uuid, balance bigint)
language sql stable security invoker set search_path = '' as $$
  with paid as (
    select p.member_id, sum(p.amount_group) as amount
    from public.group_expense_payers p
    join public.group_expenses e on e.id = p.expense_id
    where e.group_id = p_group_id and e.deleted_at is null
    group by p.member_id
  ), owed as (
    select s.member_id, sum(s.amount_group) as amount
    from public.group_expense_shares s
    join public.group_expenses e on e.id = s.expense_id
    where e.group_id = p_group_id and e.deleted_at is null
    group by s.member_id
  ), sent as (
    select from_member as member_id, sum(amount) as amount
    from public.group_settlements
    where group_id = p_group_id and status = 'confirmed'
    group by from_member
  ), received as (
    select to_member as member_id, sum(amount) as amount
    from public.group_settlements
    where group_id = p_group_id and status = 'confirmed'
    group by to_member
  )
  select m.id,
         (coalesce(paid.amount, 0) - coalesce(owed.amount, 0)
          + coalesce(sent.amount, 0) - coalesce(received.amount, 0))::bigint
  from public.group_members m
  left join paid on paid.member_id = m.id
  left join owed on owed.member_id = m.id
  left join sent on sent.member_id = m.id
  left join received on received.member_id = m.id
  where m.group_id = p_group_id
  order by m.joined_at, m.id
$$;

-- Leaving requires a zero balance; the last owner must hand over first.
create function public.leave_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_member public.group_members;
  v_balance bigint;
begin
  select * into v_member from public.group_members
  where group_id = p_group_id and user_id = v_uid and left_at is null
  for update;
  if not found then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  select b.balance into v_balance from public.group_balances(p_group_id) b where b.member_id = v_member.id;
  if coalesce(v_balance, 0) <> 0 then
    raise exception 'settle your balance before leaving' using errcode = 'PT409';
  end if;
  if v_member.role = 'owner' and not exists (
    select 1 from public.group_members
    where group_id = p_group_id and id <> v_member.id and role = 'owner' and left_at is null and user_id is not null
  ) and exists (
    select 1 from public.group_members
    where group_id = p_group_id and id <> v_member.id and left_at is null and user_id is not null
  ) then
    raise exception 'transfer ownership before leaving' using errcode = 'PT409';
  end if;
  update public.group_members set left_at = now() where id = v_member.id;
  perform public.log_group_event(p_group_id, 'member', v_member.id, 'leave', null);
end $$;

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.budget_settings enable row level security;
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.counterparties enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_expenses enable row level security;
alter table public.group_expense_payers enable row level security;
alter table public.group_expense_shares enable row level security;
alter table public.group_settlements enable row level security;
alter table public.audit_events enable row level security;
alter table public.commitments enable row level security;
alter table public.income_sources enable row level security;
alter table public.goals enable row level security;
alter table public.category_budgets enable row level security;
alter table public.debts enable row level security;
alter table public.debt_installments enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_entries enable row level security;
alter table public.commitment_instances enable row level security;
alter table public.goal_contributions enable row level security;
alter table public.debt_events enable row level security;

create policy profiles_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Personal tables: own rows only.
do $$
declare
  t text;
begin
  foreach t in array array[
    'budget_settings', 'wallets', 'categories', 'counterparties', 'commitments', 'income_sources',
    'goals', 'category_budgets', 'debts', 'debt_installments', 'transactions', 'commitment_instances',
    'goal_contributions', 'debt_events'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_own', t
    );
  end loop;
end $$;

-- A group account entry is only allowed for a group the user belongs to.
create policy transaction_entries_own on public.transaction_entries for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (group_id is null or public.is_group_member(group_id)));

-- Group tables: members read; writes go through RPCs (definer, explicit checks)
-- except the few column updates granted below.
create policy groups_member_read on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy groups_admin_update on public.groups for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));

create policy group_members_member_read on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
-- Admins add placeholder members (people without the app).
create policy group_members_admin_add_placeholder on public.group_members for insert to authenticated
  with check (public.is_group_admin(group_id) and user_id is null and role = 'member' and left_at is null);
-- Members edit their own display name / personal budget; admins edit placeholders.
create policy group_members_self_update on public.group_members for update to authenticated
  using (left_at is null and (user_id = (select auth.uid()) or (user_id is null and public.is_group_admin(group_id))))
  with check (left_at is null and (user_id = (select auth.uid()) or (user_id is null and public.is_group_admin(group_id))));

create policy group_invites_admin_read on public.group_invites for select to authenticated
  using (public.is_group_admin(group_id));

create policy group_expenses_member_read on public.group_expenses for select to authenticated
  using (public.is_group_member(group_id));
create policy group_expense_payers_member_read on public.group_expense_payers for select to authenticated
  using (public.is_group_member(group_id));
create policy group_expense_shares_member_read on public.group_expense_shares for select to authenticated
  using (public.is_group_member(group_id));
create policy group_settlements_member_read on public.group_settlements for select to authenticated
  using (public.is_group_member(group_id));
create policy audit_events_member_read on public.audit_events for select to authenticated
  using (public.is_group_member(group_id));

-- -----------------------------------------------------------------------------
-- Privileges (explicit; independent of platform defaults)
-- -----------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update, delete on
  public.wallets, public.categories, public.counterparties, public.commitments, public.income_sources,
  public.goals, public.category_budgets, public.debts, public.debt_installments,
  public.commitment_instances, public.debt_events
  to authenticated;
grant select on public.profiles, public.budget_settings to authenticated;
grant update (display_name, locale, default_currency, timezone) on public.profiles to authenticated;
grant update (cycle_type, payday, payday_adjust, fixed_anchor, fixed_length_days, include_estimated_income,
  installment_policy, pace_thresholds) on public.budget_settings to authenticated;
-- Ledger is append-only: only description/voided_at may change after posting.
grant select, insert on public.transactions, public.transaction_entries to authenticated;
grant update (description, tags, voided_at) on public.transactions to authenticated;
grant select, insert, delete on public.goal_contributions to authenticated;

grant select on
  public.groups, public.group_members, public.group_expenses, public.group_expense_payers,
  public.group_expense_shares, public.group_settlements, public.audit_events
  to authenticated;
grant update (name, description, kind, budget_amount, starts_on, ends_on, cover_path, archived_at) on public.groups to authenticated;
grant insert (group_id, display_name) on public.group_members to authenticated;
grant update (display_name, personal_budget) on public.group_members to authenticated;
grant select (id, group_id, created_by, expires_at, max_uses, use_count, revoked_at, created_at)
  on public.group_invites to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_group_member(uuid), public.is_group_admin(uuid), public.my_member_id(uuid),
  public.currency_minor_digits(text),
  public.post_transaction(jsonb, jsonb),
  public.create_group(text, text, text, text),
  public.create_group_invite(uuid, int, int),
  public.accept_group_invite(text, text),
  public.revoke_group_invite(uuid),
  public.save_group_expense(jsonb, jsonb, jsonb, int),
  public.delete_group_expense(uuid, int),
  public.record_settlement(uuid, uuid, uuid, bigint, date, text, uuid),
  public.respond_to_settlement(uuid, boolean),
  public.group_balances(uuid),
  public.leave_group(uuid)
  to authenticated;
-- require_user is called from invoker RPCs; harmless to expose (returns own id).
grant execute on function public.require_user() to authenticated;
