import { resolve } from 'node:path';

import { cycleFor, evaluateCycle, formatMinor, type CycleInput, type SpendingRecord } from '@tempo/financial-engine';
import { fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Alert, type AlertButton } from 'react-native';

import { createFakeSupabase, type FakeSupabase } from '../test-utils/fakeSupabase';

/**
 * Faz 3 kabul senaryoları (mobil katman): hızlı ekleme, düzenleme = ters kayıt
 * + yeni kayıt, silme, tekrar deneme, kart ödemesi, kur, iade, geçmiş ve
 * kategoriler. Sunucu bellek içi taklittir; aynı kurallar gerçek Postgres'te
 * supabase/tests altında doğrulanır. Sentetik veri, nötr kimlikler.
 */
let mockFake: FakeSupabase;
const mockToday = '2026-12-10';
jest.mock('../lib/supabase', () => ({
  get supabase() {
    return mockFake.client;
  },
}));
jest.mock('../config', () => ({
  supabaseConfig: { ok: true, config: { url: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_test', isLocal: true } },
}));
jest.mock('../lib/dates', () => ({ ...jest.requireActual('../lib/dates'), todayIn: () => mockToday }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ regionCode: 'TR', currencyCode: 'TRY', languageTag: 'tr-TR' }],
  getCalendars: () => [{ timeZone: 'Europe/Istanbul' }],
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: jest.fn(async (k: string) => mockKeychain.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychain.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychain.delete(k)),
}));
beforeEach(() => mockKeychain.clear());
// Onay pencereleri: yıkıcı düğmeye basılmış sayılır.
beforeEach(() =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  }),
);
afterEach(() => jest.restoreAllMocks());

const APP_DIR = resolve(__dirname, '..', 'app');
const CYCLE = cycleFor({ type: 'monthly', payday: 1, adjust: 'none' }, mockToday);
const tl = (minor: number) => formatMinor(minor, 'TRY');
const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const keys = async (digits: string) => {
  for (const d of digits) await press(`add-keypad-${d === ',' ? 'comma' : d}`);
};

/**
 * Sentetik başlangıç: TRY banka cüzdanı (açılış 0), 30.000 maaş planı (ayın 1'i)
 * ve 12.000 kira (ayın 5'i); ikisi de bu dönem gerçekleşmiş ve plana bağlı.
 */
function seededFake(options: { card?: boolean; usd?: boolean } = {}) {
  const fake = createFakeSupabase({
    session: { access_token: 'erisim', refresh_token: 'yenileme', user: { id: 'me', email: 'me@example.test' } },
    profile: { onboarded_at: '2026-12-01T08:00:00Z' },
    budget: { payday: 1, payday_adjust: 'none' },
  });
  const f = fake.finance;
  f.rpc('create_wallet', { p_wallet: { id: 'w-bank', name: 'Banka', kind: 'bank', currency: 'TRY' }, p_opening: null });
  f.table('income_sources', 'insert', {
    id: 'p-salary', user_id: 'me', name: 'Maaş', amount: '3000000', currency: 'TRY', certainty: 'confirmed',
    recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 1 }, wallet_id: 'w-bank', category_id: 'cat-salary',
  }, []);
  f.table('commitments', 'insert', {
    id: 'p-rent', user_id: 'me', name: 'Kira', kind: 'rent', amount: '1200000', currency: 'TRY',
    recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 5 }, wallet_id: 'w-bank', category_id: 'cat-rent',
  }, []);
  f.postTransaction(
    { id: 'tx-salary', kind: 'income', occurred_on: '2026-12-01', income_source_id: 'p-salary', planned_on: '2026-12-01' },
    [
      { account_type: 'wallet', wallet_id: 'w-bank', amount: '3000000', currency: 'TRY' },
      { account_type: 'category', category_id: 'cat-salary', amount: '-3000000', currency: 'TRY' },
    ],
    null,
  );
  f.postTransaction(
    { id: 'tx-rent', kind: 'expense', occurred_on: '2026-12-05', commitment_id: 'p-rent', planned_on: '2026-12-05' },
    [
      { account_type: 'wallet', wallet_id: 'w-bank', amount: '-1200000', currency: 'TRY' },
      { account_type: 'category', category_id: 'cat-rent', amount: '1200000', currency: 'TRY' },
    ],
    null,
  );
  if (options.card) {
    f.rpc('create_wallet', {
      p_wallet: { id: 'w-card', name: 'Kart', kind: 'credit_card', currency: 'TRY', is_spendable: true, credit_limit: '5000000', statement_day: 1, payment_due_day: 10 },
      p_opening: { id: 'tx-card-open', amount: '-400000', occurred_on: '2026-12-01' },
    });
  }
  if (options.usd) f.rpc('create_wallet', { p_wallet: { id: 'w-usd', name: 'Dolar', kind: 'bank', currency: 'USD' }, p_opening: null });
  return fake;
}

const start = async (fake: FakeSupabase) => {
  mockFake = fake;
  await renderRouter(APP_DIR, { initialUrl: '/' });
  await screen.findByTestId('today-hero');
};

const baseInput = (spending: SpendingRecord[], spendableCash: number): CycleInput => ({
  cycle: CYCLE,
  today: mockToday,
  currency: 'TRY',
  incomes: [{ id: 'i', date: '2026-12-01', amount: 3_000_000, status: 'received', certainty: 'confirmed' }],
  commitments: [{ id: 'c', dueDate: '2026-12-05', amount: 1_200_000, status: 'paid', paidAmount: 1_200_000, label: 'Kira' }],
  savings: [],
  spending,
  spendableCash,
});

const openQuickAdd = async () => {
  await press('tab-quick-add');
  await screen.findByTestId('add');
};

describe('hızlı ekleme ve düzeltmeler', () => {
  it('30.000 gelir, 12.000 sabit gider, 3.000 harcama: önizleme ve Bugün motorla aynı', async () => {
    const fake = seededFake();
    await start(fake);
    expect(screen.getByTestId('today-left').props.children).toBe(tl(evaluateCycle(baseInput([], 1_800_000)).allowance.leftToday));

    await openQuickAdd();
    expect(screen.getByTestId('add-type-expense').props.accessibilityState).toMatchObject({ selected: true });
    await keys('3000');
    expect(screen.getByTestId('add-amount').props.children).toBe(formatMinor(300_000, 'TRY', { trimZeroFraction: true }));
    await press('add-category-groceries');

    const spend: SpendingRecord = { date: mockToday, amount: 300_000, categoryId: 'cat-groceries', spendingClass: 'variable', transactionId: 'x' };
    const before = evaluateCycle(baseInput([], 1_800_000));
    const after = evaluateCycle(baseInput([spend], 1_500_000));
    expect(screen.getByTestId('add-impact-left').props.accessibilityLabel).toContain(`${tl(before.allowance.leftToday)} → ${tl(after.allowance.leftToday)}`);
    expect(screen.getByTestId('add-impact-daily').props.accessibilityLabel).toContain(tl(after.allowance.dailyFromTomorrow));

    await press('add-save');
    await screen.findByTestId('today-hero');
    await waitFor(() => expect(screen.getByTestId('today-left').props.children).toBe(tl(after.allowance.leftToday)));
    expect(screen.getByTestId('today-daily').props.children).toContain(tl(after.allowance.dailyFromTomorrow));
    expect(fake.finance.balanceOf('w-bank')).toBe(1_500_000n);
    const posted = fake.finance.state.transactions.filter((t) => t.kind === 'expense' && t.entries.some((e) => e.category_id === 'cat-groceries'));
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({ occurred_on: mockToday, commitment_id: null, planned_on: null });
  });

  it('düzenleme eski kaydı ters kayıtla sıfırlar ve yenisini ekler; silme ters kayıttır, iz kalır', async () => {
    const fake = seededFake();
    fake.finance.postTransaction(
      { id: 'tx-coffee', kind: 'expense', occurred_on: mockToday, description: 'Sabah' },
      [
        { account_type: 'wallet', wallet_id: 'w-bank', amount: '-15000', currency: 'TRY' },
        { account_type: 'category', category_id: 'cat-coffee', amount: '15000', currency: 'TRY' },
      ],
      null,
    );
    await start(fake);
    await press('tx-row-tx-coffee');
    await screen.findByTestId('tx-screen');
    expect(screen.getByTestId('tx-amount').props.children).toBe(formatMinor(-15_000, 'TRY', { signDisplay: 'always' }));
    await press('tx-edit');
    await screen.findByTestId('add');
    // Tuş takımı metni biçimsizdir ("150"); ekran tam sayıyı kesirsiz gösterir.
    expect(screen.getByTestId('add-amount').props.children).toBe(formatMinor(15_000, 'TRY', { trimZeroFraction: true }));
    // 150 → 1500
    await keys('0');
    await press('add-save');

    await waitFor(() => expect(fake.finance.state.transactions.filter((t) => t.reverses_id === 'tx-coffee')).toHaveLength(1));
    const replacement = fake.finance.state.transactions.find((t) => t.replaces_id === 'tx-coffee')!;
    expect(replacement.entries.find((e) => e.account_type === 'wallet')!.amount).toBe('-150000');
    expect(replacement.description).toBe('Sabah');
    expect(fake.finance.balanceOf('w-bank')).toBe(1_800_000n - 150_000n);

    // Kaydetme ayrıntıya döner: eski kayıt "Düzenlendi" der ve güncel kayda götürür.
    expect(await screen.findByTestId('tx-edited')).toBeTruthy();
    expect(screen.queryByTestId('tx-edit')).toBeNull();
    await press('tx-open-current');
    await waitFor(() => expect(screen.getByTestId('tx-amount').props.children).toBe(formatMinor(-150_000, 'TRY', { signDisplay: 'always' })));

    // Yeni kaydı sil: onay sonrası ters kayıt; asıl defterde kalır.
    await press('tx-delete');
    await waitFor(() => expect(fake.finance.state.transactions.filter((t) => t.reverses_id === replacement.id)).toHaveLength(1));
    expect(fake.finance.balanceOf('w-bank')).toBe(1_800_000n);
    expect(fake.finance.state.transactions.map((t) => t.id)).toEqual(expect.arrayContaining(['tx-coffee', replacement.id]));
    const reversal = fake.finance.state.transactions.find((t) => t.reverses_id === replacement.id)!;
    expect(reversal.occurred_on).toBe(replacement.occurred_on);

    // Geçmiş: izler varsayılan gizli; açılınca "Silindi" ve "Düzenlendi" görünür.
    await screen.findByTestId('today-hero');
    await press('today-open-history');
    await screen.findByTestId('history-screen');
    await waitFor(() => expect(screen.queryByTestId('tx-row-tx-coffee')).toBeNull());
    await fireEvent(screen.getByTestId('history-corrections'), 'valueChange', true);
    const edited = await screen.findByTestId('tx-row-tx-coffee');
    expect(within(edited).getByText('Düzenlendi')).toBeTruthy();
    expect(within(screen.getByTestId(`tx-row-${replacement.id}`)).getByText('Silindi')).toBeTruthy();
  });

  it('ağ hatasından sonra tekrar deneme aynı kimlikle gider; çift kayıt oluşmaz', async () => {
    const fake = seededFake();
    await start(fake);
    await openQuickAdd();
    await keys('250');
    await press('add-category-transport');
    fake.finance.state.failNext = 1;
    await press('add-save');
    expect(await screen.findByTestId('add-error')).toBeTruthy();
    await press('add-save');
    await screen.findByTestId('today-hero');
    const calls = fake.state.rpcCalls.filter((c) => c.name === 'post_transaction');
    expect(calls).toHaveLength(2);
    expect((calls[0]!.args.p_tx as { id: string }).id).toBe((calls[1]!.args.p_tx as { id: string }).id);
    expect(fake.finance.state.transactions.filter((t) => t.entries.some((e) => e.category_id === 'cat-transport'))).toHaveLength(1);
  });

  it('plan oluşumu kaydedilirken bağlanır; aynı oluşum ikinci kez karşılanamaz', async () => {
    const fake = seededFake();
    fake.finance.table('commitments', 'insert', {
      id: 'p-net', user_id: 'me', name: 'İnternet', kind: 'bill', amount: '50000', currency: 'TRY',
      recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 20 }, wallet_id: null, category_id: 'cat-electricity',
    }, []);
    await start(fake);
    await press('today-plan-p-net:2026-12-20');
    await screen.findByTestId('add');
    expect(screen.getByTestId('add-amount').props.children).toBe(formatMinor(50_000, 'TRY', { trimZeroFraction: true }));
    expect(screen.getByTestId('add-plan-p-net:2026-12-20').props.accessibilityState).toMatchObject({ checked: true });
    await press('add-save');
    await screen.findByTestId('today-hero');
    const linked = fake.finance.state.transactions.find((t) => t.commitment_id === 'p-net')!;
    expect(linked).toMatchObject({ planned_on: '2026-12-20', occurred_on: mockToday });
    // Sunucu aynı oluşumun ikinci kaydını reddeder (23505) ve ekran Türkçe iletir.
    const again = fake.finance.postTransaction(
      { id: 'tx-dup', kind: 'expense', occurred_on: mockToday, commitment_id: 'p-net', planned_on: '2026-12-20' },
      [
        { account_type: 'wallet', wallet_id: 'w-bank', amount: '-50000', currency: 'TRY' },
        { account_type: 'category', category_id: 'cat-electricity', amount: '50000', currency: 'TRY' },
      ],
      null,
    );
    expect(again).toMatchObject({ error: { code: '23505' } });
  });
});

describe('transfer, kart ödemesi, kur ve iade', () => {
  it('kart borcu ödemesi gider değildir: harcanabilir tutar değişmez, borç azalır', async () => {
    const fake = seededFake({ card: true });
    await start(fake);
    const leftBefore = screen.getByTestId('today-left').props.children;
    await openQuickAdd();
    await press('add-type-transfer');
    await keys('4000');
    await press('add-wallet-w-bank');
    await press('add-to-w-card');
    expect(screen.getByTestId('add-card-payment')).toBeTruthy();
    expect(screen.queryByTestId('add-impact')).toBeNull();
    await press('add-save');
    await screen.findByTestId('today-hero');
    expect(fake.finance.balanceOf('w-card')).toBe(0n);
    expect(fake.finance.balanceOf('w-bank')).toBe(1_400_000n);
    await waitFor(() => expect(screen.getByTestId('today-left').props.children).toBe(leftBefore));
    const transfer = fake.finance.state.transactions.find((t) => t.kind === 'transfer')!;
    expect(transfer.entries.every((e) => e.account_type === 'wallet')).toBe(true);
  });

  it('farklı para birimi: kur elle girilir, dönüşüm motorla, kur kaydı değişmez biçimde saklanır', async () => {
    const fake = seededFake({ usd: true });
    await start(fake);
    expect(screen.getByTestId('today-foreign')).toBeTruthy();
    await openQuickAdd();
    await press('add-type-transfer');
    await keys('3650');
    await press('add-to-w-usd');
    expect(screen.getByTestId('add-fx')).toBeTruthy();
    await press('add-save');
    expect(await screen.findByText('Farklı para birimleri arasında transfer için kur gir.')).toBeTruthy();
    expect(fake.state.rpcCalls.some((c) => c.name === 'post_transaction')).toBe(false);

    await type('add-fx-rate', '36,5');
    expect(screen.getByTestId('add-fx-result').props.children).toBe('Giren tutar: ' + formatMinor(10_000, 'USD'));
    await press('add-save');
    await screen.findByTestId('today-hero');
    const tx = fake.finance.state.transactions.find((t) => t.kind === 'transfer')!;
    expect(tx).toMatchObject({ fx_base: 'USD', fx_quote: 'TRY', fx_rate: '36.5' });
    expect(tx.fx_observed_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(fake.finance.balanceOf('w-usd')).toBe(10_000n);
    expect(fake.finance.balanceOf('w-bank')).toBe(1_800_000n - 365_000n);
    expect(tx.entries.filter((e) => e.account_type === 'fx')).toHaveLength(2);
  });

  it('iade kategorideki harcamayı azaltır ve parayı cüzdana koyar', async () => {
    const fake = seededFake();
    await start(fake);
    await openQuickAdd();
    await press('add-type-refund');
    await keys('500');
    await press('add-category-groceries');
    await press('add-save');
    await screen.findByTestId('today-hero');
    const refund = fake.finance.state.transactions.find((t) => t.kind === 'refund')!;
    expect(refund.entries.find((e) => e.account_type === 'category')).toMatchObject({ category_id: 'cat-groceries', amount: '-50000' });
    expect(fake.finance.balanceOf('w-bank')).toBe(1_850_000n);
  });
});

describe('geçmiş ve kategoriler', () => {
  it('kararlı sayfalama, kategori adıyla arama ve tür süzgeci', async () => {
    const fake = seededFake();
    for (let i = 0; i < 55; i++) {
      fake.finance.postTransaction(
        { id: `tx-m-${i}`, kind: 'expense', occurred_on: '2026-12-08', description: i === 7 ? 'Kırtasiye' : null },
        [
          { account_type: 'wallet', wallet_id: 'w-bank', amount: '-1000', currency: 'TRY' },
          { account_type: 'category', category_id: i % 2 ? 'cat-groceries' : 'cat-dining', amount: '1000', currency: 'TRY' },
        ],
        null,
      );
    }
    await start(fake);
    await press('today-open-history');
    await screen.findByTestId('history-more');
    expect(screen.getAllByTestId(/^tx-row-/)).toHaveLength(50);
    await press('history-more');
    await screen.findByTestId('history-end');
    expect(screen.getAllByTestId(/^tx-row-/)).toHaveLength(57);
    expect(new Set(screen.getAllByTestId(/^tx-row-/).map((n) => n.props.testID)).size).toBe(57);

    await type('history-search', 'market');
    await waitFor(() => expect(screen.getAllByTestId(/^tx-row-/)).toHaveLength(27));
    await type('history-search', 'kırtasiye');
    await waitFor(() => expect(screen.getAllByTestId(/^tx-row-/)).toHaveLength(1));
    await type('history-search', '');
    await press('history-kind-income');
    await waitFor(() => expect(screen.getAllByTestId(/^tx-row-/)).toHaveLength(1));
    expect(screen.getByTestId('tx-row-tx-salary')).toBeTruthy();
  });

  it('özel kategori eklenir; arşivlenen kategori yeni kayıtta seçilemez, silinmez', async () => {
    const fake = seededFake();
    await start(fake);
    await press('today-open-categories');
    await screen.findByTestId('categories-screen');
    await press('categories-add');
    await screen.findByTestId('category-form');
    await press('category-form-save');
    expect(await screen.findByText('Kategori adı 1–40 karakter olmalı.')).toBeTruthy();
    await type('category-form-name', 'Hobi');
    await press('category-form-class-discretionary');
    await press('category-form-save');
    await screen.findByTestId('categories-screen');
    const hobby = fake.finance.state.categories.find((c) => c.name === 'Hobi')!;
    expect(hobby).toMatchObject({ kind: 'expense', spending_class: 'discretionary', system_key: null });

    await press(`category-${hobby.id}`);
    await screen.findByTestId('category-form');
    await press('category-form-archive');
    await screen.findByTestId('categories-archived');
    expect(fake.finance.state.categories.find((c) => c.id === hobby.id)!.archived_at).not.toBeNull();
    expect(fake.finance.state.categories).toContainEqual(expect.objectContaining({ id: hobby.id }));
  });
});
