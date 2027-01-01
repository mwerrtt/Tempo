import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Kullanıcının kendi profil ve dönem ayarları. RLS yalnızca kendi satırını
 * döndürür; başka kullanıcıların gelir, bakiye ya da hedefleri burada yoktur.
 */
export type PaydayAdjust = 'none' | 'previous_business_day' | 'next_business_day';
export const PAYDAY_ADJUSTS: readonly PaydayAdjust[] = ['previous_business_day', 'none', 'next_business_day'];

export interface Profile {
  id: string;
  displayName: string | null;
  locale: string;
  region: string;
  timezone: string;
  currency: string;
  onboardedAt: string | null;
}

export interface CycleSettings {
  payday: number;
  adjust: PaydayAdjust;
}

export interface Account {
  profile: Profile;
  /** Aylık dönem yoksa (ör. sabit uzunluk) `null`; Faz 2'de yalnızca aylık dönem seçilebilir. */
  cycle: CycleSettings | null;
}

export interface Preferences {
  locale: string;
  region: string;
  timezone: string;
  currency: string;
}

const isAdjust = (v: unknown): v is PaydayAdjust =>
  v === 'none' || v === 'previous_business_day' || v === 'next_business_day';

function str(row: Record<string, unknown>, key: string): string {
  const v = row[key];
  if (typeof v !== 'string') throw new Error(`profil alanı eksik: ${key}`);
  return v.trim();
}

export function parseProfile(row: Record<string, unknown>): Profile {
  return {
    id: str(row, 'id'),
    displayName: typeof row.display_name === 'string' ? row.display_name : null,
    locale: str(row, 'locale'),
    region: str(row, 'region'),
    timezone: str(row, 'timezone'),
    currency: str(row, 'default_currency'),
    onboardedAt: typeof row.onboarded_at === 'string' ? row.onboarded_at : null,
  };
}

export function parseCycle(row: Record<string, unknown> | null): CycleSettings | null {
  if (!row || row.cycle_type !== 'monthly') return null;
  const payday = Number(row.payday);
  if (!Number.isInteger(payday) || payday < 1 || payday > 31 || !isAdjust(row.payday_adjust)) return null;
  return { payday, adjust: row.payday_adjust };
}

export async function fetchAccount(client: SupabaseClient, userId: string): Promise<Account> {
  const [profile, cycle] = await Promise.all([
    client
      .from('profiles')
      .select('id, display_name, locale, region, timezone, default_currency, onboarded_at')
      .eq('id', userId)
      .single(),
    client.from('budget_settings').select('cycle_type, payday, payday_adjust').eq('user_id', userId).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (cycle.error) throw cycle.error;
  return { profile: parseProfile(profile.data as Record<string, unknown>), cycle: parseCycle(cycle.data as Record<string, unknown> | null) };
}

/** Tercihleri ve aylık dönemi tek işlemde kaydeder; `onboarded_at` sunucuda atanır (ADR-035). */
export async function completeOnboarding(client: SupabaseClient, prefs: Preferences, cycle: CycleSettings): Promise<void> {
  const { error } = await client.rpc('complete_onboarding', {
    p_locale: prefs.locale,
    p_region: prefs.region,
    p_timezone: prefs.timezone,
    p_currency: prefs.currency,
    p_payday: cycle.payday,
    p_payday_adjust: cycle.adjust,
  });
  if (error) throw error;
}

export async function updatePreferences(client: SupabaseClient, userId: string, prefs: Preferences): Promise<void> {
  const { error } = await client
    .from('profiles')
    .update({ locale: prefs.locale, region: prefs.region, timezone: prefs.timezone, default_currency: prefs.currency })
    .eq('id', userId);
  if (error) throw error;
}

export async function updateCycle(client: SupabaseClient, userId: string, cycle: CycleSettings): Promise<void> {
  const { error } = await client
    .from('budget_settings')
    .update({ cycle_type: 'monthly', payday: cycle.payday, payday_adjust: cycle.adjust, fixed_anchor: null, fixed_length_days: null })
    .eq('user_id', userId);
  if (error) throw error;
}

/** ISO 4217'de yürürlükteki para birimleri (sunucudaki `currencies` tablosu). */
export async function fetchActiveCurrencies(client: SupabaseClient): Promise<string[]> {
  const { data, error } = await client.from('currencies').select('code').eq('status', 'active').order('code');
  if (error) throw error;
  return (data as { code: string }[]).map((r) => r.code.trim());
}
