import { resolve } from 'node:path';

import { cycleFor, evaluateCycle, formatMinor, type CycleInput } from '@tempo/financial-engine';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createFakeSupabase, type FakeSupabase } from '../test-utils/fakeSupabase';

/**
 * Faz 3 akışları: kurulum (gelir → sabit gider → cüzdan), cüzdan oluşturma,
 * tekrar deneme ve Bugün ekranının motor rakamları. Sunucu bellek içi taklittir
 * (fakeFinance); aynı kurallar DB testlerinde gerçek Postgres'te doğrulanır.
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

const APP_DIR = resolve(__dirname, '..', 'app');
const session = () => ({ access_token: 'erisim', refresh_token: 'yenileme', user: { id: 'me', email: 'me@example.test' } });
const onboardedFake = () =>
  createFakeSupabase({ session: session(), profile: { onboarded_at: '2026-12-01T08:00:00Z' }, budget: { payday: 1, payday_adjust: 'none' } });
const start = (fake: FakeSupabase, initialUrl = '/') => {
  mockFake = fake;
  return renderRouter(APP_DIR, { initialUrl });
};
const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const tl = (minor: number) => formatMinor(minor, 'TRY');

describe('kurulum ve cüzdanlar', () => {
  it('gelir → sabit gider → cüzdan: geçmiş oluşumlar bakiyeye yansır, plan ve nakit iki kez sayılmaz', async () => {
    const fake = onboardedFake();
    await start(fake);
    await screen.findByTestId('today-setup');
    // Kurulumdan önce hiçbir tutar yok.
    expect(screen.queryByText(/₺/)).toBeNull();
    await press('today-setup-start');

    // 1/3 gelir: maaş günü dönem ayarından gelir; cüzdan yokken "bu dönem" sorulmaz.
    await screen.findByTestId('setup-income');
    expect(screen.getByTestId('setup-step').props.children).toBe('Adım 1/3');
    expect(screen.queryByTestId('setup-income-this-cycle')).toBeNull();
    await type('setup-income-amount', '30.000');
    await press('setup-income-save');

    // 2/3 sabit gider: kira 12.000, ayın 5'i.
    await waitFor(() => expect(screen.getByTestId('setup-step').props.children).toBe('Adım 2/3'));
    await press('setup-commitment-kind-rent');
    await type('setup-commitment-amount', '12000');
    // Gün seçilmeden kaydetme: plana uygun uyarı (önceden onboarding'in "Önce maaş gününü seç." metni çıkıyordu).
    await press('setup-commitment-save');
    expect(await screen.findByTestId('setup-commitment-day-error')).toHaveTextContent('Ayın gününü seç.');
    expect(screen.queryByText('Önce maaş gününü seç.')).toBeNull();
    await press('setup-commitment-day-5');
    await press('setup-commitment-save');
    await screen.findByTestId('setup-commitments-added');
    await press('setup-commitments-next');

    // 3/3 cüzdan: bugünkü bakiye 21.000; 1 Ara maaşı ve 5 Ara kirası bakiyeye yansımış.
    await waitFor(() => expect(screen.getByTestId('setup-step').props.children).toBe('Adım 3/3'));
    await screen.findByTestId('setup-wallet-reconcile');
    await type('setup-wallet-balance', '21000');
    expect(screen.getByTestId('setup-wallet-reconcile-0').props.value).toBe(true);
    expect(screen.getByTestId('setup-wallet-reconcile-1').props.value).toBe(true);
    // Açılış = 21.000 − 30.000 (maaş) + 12.000 (kira) = 3.000
    expect(screen.getByTestId('setup-wallet-opening').props.children).toContain(tl(300_000));
    await press('setup-wallet-submit');

    await screen.findByTestId('today-hero');
    const { state } = fake.finance;
    expect(state.wallets).toHaveLength(1);
    const walletId = state.wallets[0]!.id as string;
    expect(fake.finance.balanceOf(walletId)).toBe(2_100_000n);
    const byKind = (kind: string) => state.transactions.filter((t) => t.kind === kind);
    expect(byKind('opening_balance')).toHaveLength(1);
    expect(byKind('opening_balance')[0]).toMatchObject({ occurred_on: '2026-12-01' });
    expect(byKind('income')[0]).toMatchObject({ occurred_on: '2026-12-01', planned_on: '2026-12-01', income_source_id: state.income_sources[0]!.id });
    expect(byKind('expense')[0]).toMatchObject({ occurred_on: '2026-12-05', planned_on: '2026-12-05', commitment_id: state.commitments[0]!.id });

    // Bugün: motorun aynı girdiyle verdiği rakamlar (gelir alındı, kira ödendi, harcama yok).
    const input: CycleInput = {
      cycle: cycleFor({ type: 'monthly', payday: 1, adjust: 'none' }, mockToday),
      today: mockToday,
      currency: 'TRY',
      incomes: [{ id: 'i', date: '2026-12-01', amount: 3_000_000, status: 'received', certainty: 'confirmed' }],
      commitments: [{ id: 'c', dueDate: '2026-12-05', amount: 1_200_000, status: 'paid', paidAmount: 1_200_000, label: 'Kira' }],
      savings: [],
      spending: [],
      spendableCash: 2_100_000,
    };
    const expected = evaluateCycle(input);
    expect(screen.getByTestId('today-left').props.children).toBe(tl(expected.allowance.leftToday));
    expect(screen.getByTestId('today-heading').props.children).toBe('Maaşa 22 gün');
    expect(screen.getByTestId('today-at-plan')).toBeTruthy();
    expect(screen.queryByTestId('today-no-income')).toBeNull();
    // Karşılanmış geçmiş oluşumlar "yaklaşanlar"da yeniden kaydettirilmez; son kayıtlarda görünür.
    expect(screen.queryByTestId('today-upcoming')).toBeNull();
    expect(screen.getByText('Maaş')).toBeTruthy();
    expect(screen.getByText('Kira')).toBeTruthy();
  });

  it('kurulumun her adımı atlanabilir; atlanınca uydurma tutar gösterilmez', async () => {
    const fake = onboardedFake();
    await start(fake);
    await screen.findByTestId('today-setup');
    await press('today-setup-start');
    await screen.findByTestId('setup-income');
    await press('setup-skip');
    await waitFor(() => expect(screen.getByTestId('setup-step').props.children).toBe('Adım 2/3'));
    await press('setup-skip');
    await waitFor(() => expect(screen.getByTestId('setup-step').props.children).toBe('Adım 3/3'));
    await press('setup-skip');
    await screen.findByTestId('today-setup');
    expect(fake.finance.state.wallets).toHaveLength(0);
    expect(fake.finance.state.income_sources).toHaveLength(0);
    expect(screen.queryByText(/₺/)).toBeNull();
  });

  it('sıfır açılış bakiyesi kayıt üretmez; ağ hatasında tekrar deneme aynı kimlikle tek cüzdan yazar', async () => {
    const fake = onboardedFake();
    await start(fake);
    await screen.findByTestId('today-setup');
    await press('today-add-wallet');
    await screen.findByTestId('wallet-form');
    await press('wallet-form-kind-cash');
    fake.finance.state.failNext = 1;
    await press('wallet-form-submit');
    expect(await screen.findByTestId('wallet-form-error')).toBeTruthy();
    expect(fake.finance.state.wallets).toHaveLength(0);

    await press('wallet-form-submit');
    await waitFor(() => expect(fake.finance.state.wallets).toHaveLength(1));
    expect(fake.finance.state.wallets[0]).toMatchObject({ kind: 'cash', currency: 'TRY', is_spendable: true });
    expect(fake.finance.state.transactions).toHaveLength(0);
    const calls = fake.state.rpcCalls.filter((c) => c.name === 'create_wallet');
    expect(calls).toHaveLength(2);
    expect((calls[0]!.args.p_wallet as { id: string }).id).toBe((calls[1]!.args.p_wallet as { id: string }).id);
    expect(calls[1]!.args.p_opening).toBeNull();
  });

  it('kredi kartı: borç negatif açılıştır, limit nakit değildir; ekstre ve son ödeme günü birlikte istenir', async () => {
    const fake = onboardedFake();
    await start(fake);
    await screen.findByTestId('today-setup');
    await press('today-add-wallet');
    await screen.findByTestId('wallet-form');
    await press('wallet-form-kind-credit_card');
    expect(screen.queryByTestId('wallet-form-spendable')).toBeNull();
    await type('wallet-form-balance', '5000');
    await type('wallet-form-limit', '20000');
    await press('wallet-form-statement');
    await press('wallet-form-day-sheet-option-1');
    await press('wallet-form-submit');
    expect(await screen.findByText('Kesim ve son ödeme gününü birlikte seç ya da ikisini de boş bırak.')).toBeTruthy();
    expect(fake.finance.state.wallets).toHaveLength(0);

    await press('wallet-form-due');
    await press('wallet-form-day-sheet-option-10');
    await press('wallet-form-submit');
    await waitFor(() => expect(fake.finance.state.wallets).toHaveLength(1));
    const card = fake.finance.state.wallets[0]!;
    expect(card).toMatchObject({ kind: 'credit_card', credit_limit: '2000000', statement_day: 1, payment_due_day: 10 });
    // Borç cüzdan bakiyesini eksiye düşürür; karşı bacak özkaynaktır, gider değildir.
    expect(fake.finance.balanceOf(card.id as string)).toBe(-500_000n);
    const opening = fake.finance.state.transactions[0]!;
    expect(opening.kind).toBe('opening_balance');
    expect(opening.entries.map((e) => e.account_type).sort()).toEqual(['equity', 'wallet']);
  });
});
