/**
 * Faz 3 uçtan uca (TEST_PLAN §Faz 3, kabul §9): gerçek GoTrue oturumu ve
 * PostgREST üzerinden, mobil uygulamanın kendi veri katmanıyla
 * (mobile/src/data) kayıt → onboarding → cüzdan ve açılış → gelir planı ve
 * fatura → maaş → kira → harcama → düzenleme → Bugün rakamları.
 * Ekrandaki rakamların kaynağı olan dönem girdisi ve motor çıktısı, gerçek
 * defterle karşılaştırılır. Yalnızca TEMPO_API_URL ve TEMPO_ANON_KEY verilince
 * (`npm run test:db:http`) çalışır. Kullanıcılar sentetiktir; service role yok.
 */
import { randomUUID } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

import { evaluateCycle } from '../../packages/financial-engine/src';
import { completeOnboarding, updatePreferences } from '../../mobile/src/data/account';
import { buildCycleContext } from '../../mobile/src/data/cycleInput';
import {
  correctTransaction,
  createWallet,
  fetchAllInRange,
  fetchCategories,
  fetchPlans,
  fetchTransaction,
  fetchWallets,
  postDraft,
  saveCommitment,
  saveIncomeSource,
  type Category,
  type TransactionDraft,
} from '../../mobile/src/data/finance';

const API = process.env.TEMPO_API_URL;
const ANON = process.env.TEMPO_ANON_KEY;
const TL = (major: number) => major * 100;
const settings = { payday: 1, adjust: 'none' as const };
const prefs = { locale: 'tr-TR', region: 'TR', timezone: 'Europe/Istanbul', currency: 'TRY' };

async function newUser(): Promise<{ client: SupabaseClient; userId: string }> {
  const client = createClient(API!, ANON!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await client.auth.signUp({ email: `synthetic-${randomUUID()}@example.test`, password: `Sentetik-${randomUUID()}` });
  if (error || !data.session || !data.user) throw error ?? new Error('oturum yok');
  return { client, userId: data.user.id };
}

describe.skipIf(!API || !ANON)('gerçek Supabase HTTP: Faz 3 kişisel finans, mobil veri katmanıyla', () => {
  let me: { client: SupabaseClient; userId: string };
  let cats: Category[];
  const id = (systemKey: string) => cats.find((c) => c.systemKey === systemKey)!.id;
  const bank = randomUUID();
  const ids = { opening: randomUUID(), salary: randomUUID(), rent: randomUUID(), groceries: randomUUID(), reversal: randomUUID(), replacement: randomUUID() };

  beforeAll(async () => {
    me = await newUser();
    await completeOnboarding(me.client, prefs, settings);
    cats = await fetchCategories(me.client);
  });

  it('30.000 gelir, 12.000 fatura, 3.000 harcama: defter, bakiye ve motor aynı rakamı verir', async () => {
    const { client, userId } = me;
    // Açılış bakiyesi gelir değildir (özsermaye karşılığı).
    await createWallet(
      client,
      { id: bank, name: 'Banka', kind: 'bank', currency: 'TRY', isSpendable: true, creditLimit: null, statementDay: null, paymentDueDay: null },
      { id: ids.opening, amount: TL(5_000), date: '2026-10-31' },
    );
    await saveIncomeSource(client, userId, {
      name: 'Maaş', amount: TL(30_000), currency: 'TRY', certainty: 'confirmed',
      recurrence: { freq: 'monthly', start: '2026-11-01', dayOfMonth: 1 }, walletId: bank, categoryId: id('salary'),
    });
    await saveCommitment(client, userId, {
      name: 'Kira', kind: 'rent', amount: TL(12_000), currency: 'TRY',
      recurrence: { freq: 'monthly', start: '2026-11-01', dayOfMonth: 3 }, walletId: bank, categoryId: id('rent'), reminderDays: null,
    });
    const plans = await fetchPlans(client);
    const incomeId = plans.incomes[0]!.id;
    const rentId = plans.commitments[0]!.id;

    // Planlar nakit değildir: henüz kayıt yokken bakiye yalnızca açılış.
    expect((await fetchWallets(client)).find((w) => w.id === bank)?.balance).toBe(TL(5_000));

    await postDraft(client, { id: ids.salary, type: 'income', amount: TL(30_000), currency: 'TRY', date: '2026-11-01', walletId: bank, categoryId: id('salary'), plan: { incomeSourceId: incomeId, plannedOn: '2026-11-01' } });
    await postDraft(client, { id: ids.rent, type: 'expense', amount: TL(12_000), currency: 'TRY', date: '2026-11-03', walletId: bank, categoryId: id('rent'), plan: { commitmentId: rentId, plannedOn: '2026-11-03' } });
    const groceries: TransactionDraft = { id: ids.groceries, type: 'expense', amount: TL(2_500), currency: 'TRY', date: '2026-11-04', walletId: bank, categoryId: id('groceries'), note: 'Haftalık' };
    expect(await postDraft(client, groceries)).toEqual({ duplicate: false });
    // Zaman aşımı sonrası tekrar: aynı kimlik, çift kayıt yok.
    expect(await postDraft(client, groceries)).toEqual({ duplicate: true });

    // Yarım kalmış düzenleme olmaz: geçersiz yeni kayıtla düzeltme tümden geri alınır.
    await expect(correctTransaction(client, ids.groceries, ids.reversal, { ...groceries, id: ids.replacement, categoryId: id('salary') })).rejects.toBeTruthy();
    const untouched = await fetchTransaction(client, ids.groceries);
    expect(untouched).toMatchObject({ reversedBy: null, replacedBy: null });

    // Düzenleme: 2.500 → 3.000; asıl kayıt geçmişte kalır, ters kayıt aynı güne düşer.
    await correctTransaction(client, ids.groceries, ids.reversal, { ...groceries, id: ids.replacement, amount: TL(3_000) });
    const after = await fetchAllInRange(client, '2026-11-01', '2026-11-30');
    expect(after.find((r) => r.id === ids.groceries)).toMatchObject({ reversedBy: ids.reversal, replacedBy: ids.replacement });
    expect(after.find((r) => r.id === ids.reversal)).toMatchObject({ reversesId: ids.groceries, occurredOn: '2026-11-04' });
    expect(after.find((r) => r.id === ids.replacement)).toMatchObject({ replacesId: ids.groceries, description: 'Haftalık' });

    // Bakiye: 5.000 + 30.000 − 12.000 − 3.000; fatura iki kez düşülmez.
    const wallets = await fetchWallets(client);
    expect(wallets.find((w) => w.id === bank)?.balance).toBe(TL(20_000));

    // Bugün'ün kullandığı girdi ve motor çıktısı (dönem 1–30 Kasım, bugün 10 Kasım).
    const ledger = await fetchAllInRange(client, '2026-10-22', '2026-11-30');
    const ctx = buildCycleContext({ settings, today: '2026-11-10', currency: 'TRY', wallets, categories: cats, plans: await fetchPlans(client), ledger });
    const ev = evaluateCycle(ctx.input);
    expect(ctx.input.spendableCash).toBe(TL(20_000));
    expect(ev.plan.receivedIncome).toBe(TL(30_000));
    expect(ev.plan.expectedIncomeRemaining).toBe(0);
    expect(ev.plan.commitmentsPaid).toBe(TL(12_000));
    expect(ev.plan.commitmentsRemaining).toBe(0);
    expect(ev.plan.discretionaryPool).toBe(TL(18_000));
    expect(ev.breakdown.pacedThroughToday).toBe(TL(3_000));
    expect(ev.breakdown.linkedToCommitments).toBe(TL(12_000));
    // 10–30 Kasım: 21 gün; 15.000 / 21 aşağı yuvarlanır.
    expect(ev.allowance.remainingDays).toBe(21);
    expect(ev.allowance.dailyAllowance).toBe(Math.floor(TL(15_000) / 21));
  });

  it('kart borcu ödemesi gider değildir; kur kaydı tercih değişince de aynı kalır', async () => {
    const { client } = me;
    const card = randomUUID();
    const usd = randomUUID();
    await createWallet(
      client,
      { id: card, name: 'Kart', kind: 'credit_card', currency: 'TRY', isSpendable: true, creditLimit: TL(50_000), statementDay: 1, paymentDueDay: 10 },
      { id: randomUUID(), amount: -TL(4_000), date: '2026-10-31' },
    );
    await createWallet(client, { id: usd, name: 'Dolar', kind: 'bank', currency: 'USD', isSpendable: true, creditLimit: null, statementDay: null, paymentDueDay: null }, null);

    const payment = randomUUID();
    await postDraft(client, { id: payment, type: 'transfer', amount: TL(4_000), currency: 'TRY', date: '2026-11-05', walletId: bank, toWalletId: card });
    const fx = randomUUID();
    const booking = { base: 'USD', quote: 'TRY', rate: '36.5', observedAt: '2026-11-06T09:00:00.000Z', source: 'manual' as const, label: null };
    await postDraft(client, { id: fx, type: 'transfer', amount: TL(3_650), currency: 'TRY', date: '2026-11-06', walletId: bank, toWalletId: usd, fx: { toCurrency: 'USD', toAmount: 10_000, booking } });

    const wallets = await fetchWallets(client);
    expect(wallets.find((w) => w.id === card)?.balance).toBe(0);
    expect(wallets.find((w) => w.id === usd)?.balance).toBe(10_000);
    expect(wallets.find((w) => w.id === bank)?.balance).toBe(TL(20_000 - 4_000 - 3_650));
    // Transfer ve kart ödemesi harcamaya girmez.
    const ledger = await fetchAllInRange(client, '2026-10-22', '2026-11-30');
    const ctx = buildCycleContext({ settings, today: '2026-11-10', currency: 'TRY', wallets, categories: cats, plans: await fetchPlans(client), ledger });
    expect(evaluateCycle(ctx.input).breakdown.pacedThroughToday).toBe(TL(3_000));

    const before = await fetchTransaction(client, fx);
    await updatePreferences(client, me.userId, { ...prefs, currency: 'USD' });
    const afterPref = await fetchTransaction(client, fx);
    expect(afterPref?.fx).toEqual(before?.fx);
    expect(afterPref?.fx).toMatchObject({ base: 'USD', quote: 'TRY', source: 'manual' });
    expect(Number(afterPref?.fx?.rate)).toBe(36.5);
    expect(afterPref?.entries).toEqual(before?.entries);
    await updatePreferences(client, me.userId, prefs);
  });

  it('başka kullanıcı cüzdanı göremez, ona yazamaz ve kaydını düzeltemez', async () => {
    const other = await newUser();
    await completeOnboarding(other.client, prefs, settings);
    expect((await fetchWallets(other.client)).some((w) => w.id === bank)).toBe(false);
    expect(await fetchTransaction(other.client, ids.salary)).toBeNull();
    const otherCats = await fetchCategories(other.client);
    await expect(
      postDraft(other.client, { id: randomUUID(), type: 'expense', amount: TL(1), currency: 'TRY', date: '2026-11-07', walletId: bank, categoryId: otherCats.find((c) => c.systemKey === 'groceries')!.id }),
    ).rejects.toBeTruthy();
    await expect(correctTransaction(other.client, ids.replacement, randomUUID(), null)).rejects.toBeTruthy();
    expect(await fetchTransaction(me.client, ids.replacement)).toMatchObject({ reversedBy: null });
  });
});
