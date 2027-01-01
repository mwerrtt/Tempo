/**
 * Faz 4–6 uçtan uca: gerçek GoTrue oturumu ve PostgREST üzerinden, mobil
 * uygulamanın kendi veri katmanıyla hedef, borç, bütçe, grup (davet, gider,
 * deftere aktarma, ödeşme), veri indirme ve hesap silme. Silme özellikle
 * burada denenir: `auth.users` satırı ve belirteçteki `amr` alanı gerçektir.
 * `npm run test:db:http` ile çalışır; kullanıcılar sentetiktir, service role yok.
 */
import { randomUUID } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

import { completeOnboarding } from '../../mobile/src/data/account';
import { addDebtEvent, createDebt, fetchDebts, removeDebtEvent } from '../../mobile/src/data/debts';
import { correctTransaction, createWallet, fetchCategories, fetchWallets, type Category } from '../../mobile/src/data/finance';
import * as groups from '../../mobile/src/data/groups';
import { addContribution, fetchCategoryLimits, fetchGoals, removeContribution, saveCategoryLimit, saveGoal } from '../../mobile/src/data/planning';
import { deleteMyAccount, exportMyData } from '../../mobile/src/data/privacy';

const API = process.env.TEMPO_API_URL;
const ANON = process.env.TEMPO_ANON_KEY;
const TL = (major: number) => major * 100;
const DAY = '2026-12-01';

interface User {
  client: SupabaseClient;
  userId: string;
  email: string;
  password: string;
  bank: string;
  cats: Category[];
}

const connect = () => createClient(API!, ANON!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

async function newUser(): Promise<User> {
  const client = connect();
  const email = `synthetic-${randomUUID()}@example.test`;
  const password = `Sentetik-${randomUUID()}`;
  const { data, error } = await client.auth.signUp({ email, password, options: { data: { display_name: 'Sentetik', terms_version: '2026-12-24', privacy_notice_version: '2026-12-24' } } });
  if (error || !data.session || !data.user) throw error ?? new Error('oturum yok');
  await completeOnboarding(client, { locale: 'tr-TR', region: 'TR', timezone: 'Europe/Istanbul', currency: 'TRY' }, { payday: 1, adjust: 'none' });
  const bank = randomUUID();
  await createWallet(
    client,
    { id: bank, name: 'Banka', kind: 'bank', currency: 'TRY', isSpendable: true, creditLimit: null, statementDay: null, paymentDueDay: null },
    { id: randomUUID(), amount: TL(10_000), date: DAY },
  );
  return { client, userId: data.user.id, email, password, bank, cats: await fetchCategories(client) };
}
const balance = async (u: User, id = u.bank) => (await fetchWallets(u.client)).find((w) => w.id === id)!.balance;

describe.skipIf(!API || !ANON)('gerçek Supabase HTTP: hedef, borç, grup, veri hakları', () => {
  let a: User;
  let b: User;
  beforeAll(async () => {
    [a, b] = await Promise.all([newUser(), newUser()]);
  });
  const cat = (u: User, key: string) => u.cats.find((c) => c.systemKey === key)!.id;

  it('hedef katkısı transferdir; bağlı kayıt genel düzeltmeyle bozulamaz, katkıyla birlikte geri alınır', async () => {
    const save = randomUUID();
    await createWallet(a.client, { id: save, name: 'Birikim', kind: 'savings', currency: 'TRY', isSpendable: false, creditLimit: null, statementDay: null, paymentDueDay: null }, null);
    const goal = randomUUID();
    await saveGoal(a.client, a.userId, goal, { name: 'Tatil', target: TL(5_000), currency: 'TRY', walletId: save, plannedMonthly: TL(500), deadline: null, priority: 1 }, false);
    const id = randomUUID();
    const transactionId = randomUUID();
    await addContribution(a.client, { id, transactionId, goalId: goal, amount: TL(750), date: DAY, otherWalletId: a.bank });
    expect(await balance(a)).toBe(TL(9_250));
    expect(await balance(a, save)).toBe(TL(750));
    expect((await fetchGoals(a.client)).find((g) => g.id === goal)?.contributions).toHaveLength(1);
    await expect(
      correctTransaction(a.client, transactionId, randomUUID(), { id: randomUUID(), type: 'expense', amount: 100, currency: 'TRY', date: DAY, walletId: a.bank, categoryId: cat(a, 'groceries') }),
    ).rejects.toMatchObject({ code: '22023' });
    await removeContribution(a.client, id);
    expect(await balance(a)).toBe(TL(10_000));
  });

  it('kategori sınırı kaydedilir ve yalnızca sahibi görür', async () => {
    const limit = { categoryId: cat(a, 'groceries'), limit: TL(3_000), currency: 'TRY', warnAtBp: 8_000 };
    await saveCategoryLimit(a.client, a.userId, limit as never);
    expect(await fetchCategoryLimits(a.client)).toHaveLength(1);
    expect(await fetchCategoryLimits(b.client)).toHaveLength(0);
  });

  it('borç: para cüzdandan çıkar, tahsilat girer, geri alınır; başkası göremez', async () => {
    const id = randomUUID();
    await createDebt(a.client, { id, transactionId: randomUUID(), personId: null, personName: 'Kişi 1', direction: 'lent', principal: TL(1_000), currency: 'TRY', createdOn: DAY, dueOn: '2026-12-31', installments: [], note: '', walletId: a.bank });
    expect(await balance(a)).toBe(TL(9_000));
    const event = randomUUID();
    await addDebtEvent(a.client, { id: event, transactionId: randomUUID(), debtId: id, date: DAY, type: 'payment', amount: TL(400), walletId: a.bank });
    expect(await balance(a)).toBe(TL(9_400));
    await expect(addDebtEvent(a.client, { id: randomUUID(), transactionId: randomUUID(), debtId: id, date: DAY, type: 'payment', amount: TL(601), walletId: a.bank })).rejects.toBeTruthy();
    await removeDebtEvent(a.client, event);
    expect(await balance(a)).toBe(TL(9_000));
    expect((await fetchDebts(b.client)).debts).toHaveLength(0);
  });

  it('grup: davet, gider, kendi payını deftere aktarma, ödeşme; sonra hesap silme grubu bozmaz', async () => {
    const gid = await groups.createGroup(a.client, 'Ev', 'TRY', 'home', 'Üye A');
    const invite = await groups.createInvite(a.client, gid);
    expect(await groups.previewInvite(b.client, invite.token)).toMatchObject({ name: 'Ev', memberCount: 1, alreadyMember: false });
    // Katılmadan grubun içi görünmez.
    expect(await groups.fetchGroup(b.client, b.userId, gid)).toBeNull();
    await groups.acceptInvite(b.client, invite.token, 'Üye B');
    const before = (await groups.fetchGroup(a.client, a.userId, gid))!;
    const ma = before.members.find((m) => m.userId === a.userId)!.id;
    const mb = before.members.find((m) => m.userId === b.userId)!.id;

    const eid = randomUUID();
    await groups.saveExpense(a.client, gid, { id: eid, description: 'Market', occurredOn: DAY, currency: 'TRY', total: TL(100) + 1, payers: { [ma]: TL(100) + 1 }, split: { method: 'equal', members: [ma, mb] } }, null);
    const start = await balance(a);
    await groups.bookShare(a.client, eid, randomUUID(), a.bank, cat(a, 'groceries'));
    expect(await balance(a)).toBe(start - TL(100) - 1);
    const seen = (await groups.fetchGroup(b.client, b.userId, gid))!;
    expect(seen.expenses[0]!.shares.reduce((n, s) => n + s.amount, 0)).toBe(TL(100) + 1);
    // Diğer üye benim defter kaydımı görmez.
    expect(seen.bookings).toHaveLength(0);

    const debt = seen.expenses[0]!.shares.find((s) => s.memberId === mb)!.amount;
    const sid = randomUUID();
    await groups.recordSettlement(b.client, { id: sid, groupId: gid, from: mb, to: ma, amount: debt, date: DAY, note: '' });
    // Alan kişi kendi ekranından kaydederse tek adımda onaylanır; yanıtı kaybolan deneme güvenle yinelenir.
    const receipt = { id: sid, groupId: gid, from: mb, to: ma, amount: debt, date: DAY, note: '' };
    await groups.recordAndConfirmSettlement(a.client, receipt);
    await groups.recordAndConfirmSettlement(a.client, receipt);
    await groups.bookSettlement(b.client, sid, randomUUID(), b.bank);
    expect(await balance(b)).toBe(TL(10_000) - debt);

    // Veri indirme: kendi kayıtları var, diğer üyenin adı ve e-postası yok.
    const exported = await exportMyData(b.client);
    expect(JSON.parse(exported)).toMatchObject({ format: 'tempo-export-1' });
    expect(exported).toContain(b.email);
    expect(exported).not.toContain(a.email);
    expect(exported).not.toContain('Üye A');

    // Yanlış parola silmez; doğru parola kalıcı olarak siler.
    await expect(deleteMyAccount(a.client, a.email, 'yanlis-parola')).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(await fetchWallets(a.client)).not.toHaveLength(0);
    await deleteMyAccount(a.client, a.email, a.password);
    const again = await connect().auth.signInWithPassword({ email: a.email, password: a.password });
    expect(again.error?.code).toBe('invalid_credentials');

    const after = (await groups.fetchGroup(b.client, b.userId, gid))!;
    expect(after.members.find((m) => m.id === ma)).toMatchObject({ name: 'Eski üye', userId: null });
    expect(after.members.find((m) => m.id === mb)).toMatchObject({ role: 'owner' });
    expect(after.expenses[0]!.shares.reduce((n, s) => n + s.amount, 0)).toBe(TL(100) + 1);
    expect(await balance(b)).toBe(TL(10_000) - debt);
  });

  it('kabul edilen metin sürümleri kayıt sırasında saklanır', async () => {
    const { data, error } = await b.client.from('legal_acceptances').select('document, version').order('document');
    expect(error).toBeNull();
    expect(data).toEqual([{ document: 'privacy_notice', version: '2026-12-24' }, { document: 'terms', version: '2026-12-24' }]);
  });
});
