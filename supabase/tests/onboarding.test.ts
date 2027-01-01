/**
 * Profil tercihleri ve onboarding (ADR-035): dil, bölge, saat dilimi, para
 * birimi ve maaş günü tek işlemde kaydedilir; onboarded_at yalnızca sunucu
 * saatiyle ve yalnızca complete_onboarding() ile yazılır. Kimlikler sentetiktir.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDb, createUser, pgError, type Db, type Tx } from './harness';

let db: Db;
let me: string;
let m2: string;

beforeAll(async () => {
  db = await createDb();
  me = await createUser(db, 'me');
  m2 = await createUser(db, 'm2');
});

const complete = (tx: Tx, args: Partial<Record<'locale' | 'region' | 'timezone' | 'currency' | 'adjust', string>> & { payday?: number } = {}) =>
  tx.query<{ at: string }>('select public.complete_onboarding($1, $2, $3, $4, $5, $6)::text as at', [
    args.locale ?? 'tr-TR',
    args.region ?? 'DE',
    args.timezone ?? 'Europe/Berlin',
    args.currency ?? 'EUR',
    args.payday ?? 15,
    args.adjust ?? 'previous_business_day',
  ]);

describe('yeni kullanıcı', () => {
  it('varsayılan bölge TR, onboarding tamamlanmamış', async () => {
    const rows = await asUser(db, me, async (tx) =>
      (await tx.query('select region, timezone, default_currency, onboarded_at from public.profiles')).rows);
    expect(rows).toEqual([{ region: 'TR', timezone: 'Europe/Istanbul', default_currency: 'TRY', onboarded_at: null }]);
  });
});

describe('complete_onboarding', () => {
  it('tercihleri ve aylık dönemi tek işlemde kaydeder; onboarded_at sunucu saatidir ve değişmez', async () => {
    const first = await asUser(db, me, async (tx) => (await complete(tx)).rows[0]!.at);
    expect(first).toBeTruthy();
    const state = await asUser(db, me, async (tx) => ({
      profile: (await tx.query('select locale, region, timezone, default_currency, onboarded_at::text as at from public.profiles')).rows,
      budget: (await tx.query('select cycle_type, payday, payday_adjust from public.budget_settings')).rows,
    }));
    expect(state.profile).toEqual([{ locale: 'tr-TR', region: 'DE', timezone: 'Europe/Berlin', default_currency: 'EUR', at: first }]);
    expect(state.budget).toEqual([{ cycle_type: 'monthly', payday: 15, payday_adjust: 'previous_business_day' }]);

    // Tekrar çağrı tercihleri günceller ama ilk tamamlanma anını korur.
    const again = await asUser(db, me, async (tx) => (await complete(tx, { payday: 1, adjust: 'none', currency: 'TRY' })).rows[0]!.at);
    expect(again).toBe(first);
  });

  it('başka kullanıcının profiline dokunmaz', async () => {
    const other = await asUser(db, m2, async (tx) =>
      (await tx.query('select region, onboarded_at from public.profiles')).rows);
    expect(other).toEqual([{ region: 'TR', onboarded_at: null }]);
  });

  it('geçersiz değerleri reddeder ve hiçbir şeyi yarım bırakmaz', async () => {
    const cases: [Parameters<typeof complete>[1], string][] = [
      [{ timezone: 'Mars/Olympus' }, '22023'],
      [{ timezone: 'GMT+25' }, '22023'],
      [{ region: 'tr' }, '23514'],
      [{ region: 'TUR' }, '22001'],
      [{ locale: 'turkish' }, '23514'],
      [{ currency: 'XXX' }, '22023'],
      [{ currency: 'HRK' }, '22023'], // tarihî para birimi yeni kayıtta seçilemez
      [{ payday: 0 }, '23514'],
      [{ payday: 32 }, '23514'],
      [{ adjust: 'whenever' }, '23514'],
    ];
    for (const [args, code] of cases) {
      const err = await pgError(asUser(db, m2, (tx) => complete(tx, args)));
      expect(err.code, JSON.stringify(args)).toBe(code);
    }
    const untouched = await asUser(db, m2, async (tx) => ({
      profile: (await tx.query('select region, timezone, default_currency, onboarded_at from public.profiles')).rows,
      budget: (await tx.query('select payday, payday_adjust from public.budget_settings')).rows,
    }));
    expect(untouched).toEqual({
      profile: [{ region: 'TR', timezone: 'Europe/Istanbul', default_currency: 'TRY', onboarded_at: null }],
      budget: [{ payday: 1, payday_adjust: 'none' }],
    });
  });

  it('oturumsuz çağrı reddedilir', async () => {
    expect((await pgError(asAnon(db, (tx) => complete(tx)))).code).toBe('42501');
  });
});

describe('tercih düzenleme (ayarlar)', () => {
  it('kullanıcı bölge, dil, saat dilimi ve para birimini doğrudan güncelleyebilir', async () => {
    await asUser(db, me, (tx) =>
      tx.query("update public.profiles set region = 'NL', timezone = 'Europe/Amsterdam', locale = 'tr-NL', default_currency = 'EUR'"));
    const rows = await asUser(db, me, async (tx) => (await tx.query('select region, timezone, locale from public.profiles')).rows);
    expect(rows).toEqual([{ region: 'NL', timezone: 'Europe/Amsterdam', locale: 'tr-NL' }]);
  });

  it('onboarded_at doğrudan yazılamaz; geçersiz saat dilimi doğrudan güncellemede de reddedilir', async () => {
    expect((await pgError(asUser(db, m2, (tx) => tx.query('update public.profiles set onboarded_at = now()')))).code).toBe('42501');
    expect((await pgError(asUser(db, me, (tx) => tx.query("update public.profiles set timezone = 'Nowhere/City'")))).code).toBe('22023');
  });

  it('başka kullanıcının tercihleri güncellenemez (RLS)', async () => {
    const changed = await asUser(db, me, (tx) => tx.query("update public.profiles set region = 'US' where id = $1", [m2]));
    expect(changed.affectedRows ?? 0).toBe(0);
  });
});
