-- =============================================================================
-- Phase 2.1 — profile preferences and onboarding (ADR-035)
--
-- Forward-only. Adds what the mobile onboarding needs and nothing else:
--   * profiles.region: ISO 3166-1 alpha-2, kept apart from language (ADR-028)
--     so "Turkish, living in Germany, paid in EUR" is expressible.
--   * profiles.onboarded_at: set only by complete_onboarding (server clock).
--   * time zone validation against the server's IANA database; the app
--     computes "today" and cycle days in this zone.
--   * complete_onboarding(): one transaction for preferences + pay cycle, so a
--     dropped connection never leaves a half-configured account.
-- Existing grants, RLS policies and financial invariants are unchanged.
-- =============================================================================

alter table public.profiles
  add column region char(2) not null default 'TR' check (region ~ '^[A-Z]{2}$'),
  add column onboarded_at timestamptz;

comment on column public.profiles.region is 'ISO 3166-1 alpha-2 region; independent of locale and currency.';
comment on column public.profiles.onboarded_at is 'Set once by complete_onboarding(); null until the user finishes onboarding.';

-- -----------------------------------------------------------------------------
-- Time zone: must be a name the server knows (pg_timezone_names). Rows that
-- already exist are not re-checked unless the time zone changes.
-- -----------------------------------------------------------------------------

create function public.trg_validate_profile_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.timezone is not distinct from old.timezone then
    return new;
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new.timezone) then
    raise exception 'unknown time zone %', new.timezone using errcode = '22023';
  end if;
  return new;
end $$;

create trigger profiles_valid_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.trg_validate_profile_timezone();

-- -----------------------------------------------------------------------------
-- complete_onboarding: preferences and monthly pay cycle in one transaction.
-- SECURITY DEFINER only so that onboarded_at stays server-set (no column grant);
-- every statement is limited to the caller's own rows. Table constraints and
-- triggers still validate locale, region, currency, time zone and payday.
-- -----------------------------------------------------------------------------

create function public.complete_onboarding(
  p_locale text,
  p_region text,
  p_timezone text,
  p_currency text,
  p_payday int,
  p_payday_adjust text
) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_user();
  v_at timestamptz;
begin
  update public.profiles
     set locale = p_locale,
         region = p_region,
         timezone = p_timezone,
         default_currency = p_currency,
         onboarded_at = coalesce(onboarded_at, now())
   where id = v_uid
  returning onboarded_at into v_at;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  insert into public.budget_settings (user_id, cycle_type, payday, payday_adjust)
  values (v_uid, 'monthly', p_payday, p_payday_adjust)
  on conflict (user_id) do update
     set cycle_type = 'monthly',
         payday = excluded.payday,
         payday_adjust = excluded.payday_adjust,
         fixed_anchor = null,
         fixed_length_days = null;
  return v_at;
end $$;

-- -----------------------------------------------------------------------------
-- Privileges (Supabase grants new objects to anon/authenticated by default)
-- -----------------------------------------------------------------------------

revoke execute on function public.trg_validate_profile_timezone() from public, anon, authenticated;
revoke execute on function public.complete_onboarding(text, text, text, text, int, text) from public, anon;
grant execute on function public.complete_onboarding(text, text, text, text, int, text) to authenticated;

-- Region is a normal preference: editable from settings like locale and time zone.
grant update (region) on public.profiles to authenticated;
